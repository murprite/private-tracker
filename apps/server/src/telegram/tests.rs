use super::{
    api::Message,
    conversation::{answer, authorized, parse},
    scan::decode,
};
use infrastructure::Database;
use serde_json::json;

#[test]
fn reads_ean13_from_jpeg() {
    let bits = concat!(
        "101", "0001101", "0100111", "0101111", "0111101", "0001001", "0110011", "01010",
        "1000010", "1000010", "1000010", "1110100", "1000010", "1100110", "101"
    );
    let image = image::GrayImage::from_fn(480, 240, |x, y| {
        let black = (20..220).contains(&y)
            && x >= 48
            && bits.as_bytes().get(((x - 48) / 4) as usize) == Some(&b'1');
        image::Luma([if black { 0 } else { 255 }])
    });
    let mut buffer = std::io::Cursor::new(Vec::new());
    image
        .write_to(&mut buffer, image::ImageFormat::Jpeg)
        .unwrap();
    assert_eq!(
        decode(buffer.into_inner()).as_deref(),
        Some("4006381333931")
    );
    assert_eq!(decode(vec![0, 1, 2]), None);
}

#[test]
fn validates_fields() {
    for s in [
        "Название",
        "100 1 2 3",
        "Товар 12 0 -0.01 4",
        "Товар NaN 0 0 0",
        "Товар 1 0 0 abc",
    ] {
        assert!(parse(s, "abc").is_none())
    }
    let p = parse("Творог 5% 123 12,01 5 0", "abc").unwrap();
    assert_eq!(p.name, "Творог 5%");
    assert_eq!(p.nutrition.protein, 12.1);
}

#[test]
fn portions_from_photo_captions() {
    use super::conversation::caption_quantity;
    for s in ["250.5", "250,5 г", "250,5Г", "250.5 гр"] {
        assert_eq!(caption_quantity(s, false), Some(250.5));
    }
    assert_eq!(caption_quantity("2 шт.", true), Some(2.));
    assert_eq!(caption_quantity("250 г", true), None);
    for s in ["0", "-5", "NaN", "1000001", "abc", "2 шт."] {
        assert_eq!(caption_quantity(s, false), None);
    }
    let p = parse("Творог 5 98 11 4,5 3", "abc").unwrap();
    assert_eq!(p.name, "Творог 5");
    assert_eq!(p.nutrition.carbs, 3.);
}

#[tokio::test]
async fn private_catalog_flow() {
    let dir = tempfile::tempdir().unwrap();
    let db = Database::open(&dir.path().join("test.sqlite"))
        .await
        .unwrap();
    db.configure_bot("secret", "test_bot", "pair")
        .await
        .unwrap();
    let mut bot = db.bot().await.unwrap().unwrap();
    let message = |id: i64, text: &str| -> Message {
        serde_json::from_value(json!({"chat":{"id":id,"type":"private"},"text":text})).unwrap()
    };
    use infrastructure::BotResult;
    let day = "2026-12-24";
    assert!(!authorized(&bot, &message(1, "/start")));
    let start = message(1, "/start pair");
    assert!(authorized(&bot, &start));
    answer(&db, &mut bot, &start, None, day, "10:00")
        .await
        .unwrap();
    assert!(!authorized(&bot, &message(2, "/start pair")));
    let mut photo: Message = serde_json::from_value(
        json!({"chat":{"id":1,"type":"private"},"photo":[{"file_id":"id"}],"caption":"250 г"}),
    )
    .unwrap();
    answer(&db, &mut bot, &photo, Some("123".into()), day, "10:01")
        .await
        .unwrap();
    assert!(matches!(
        db.advance_bot(&bot, 5, day, None).await.unwrap(),
        BotResult::Processed
    ));
    let mut bot = db.bot().await.unwrap().unwrap();
    assert!(
        answer(&db, &mut bot, &message(1, "invalid"), None, day, "10:02")
            .await
            .unwrap()
            .1
            .is_none()
    );
    assert_eq!(bot.pending.as_deref(), Some("123"));
    assert_eq!(bot.pending_quantity, Some(250.));
    let (_, product) = answer(
        &db,
        &mut bot,
        &message(1, "Сыр мягкий 150 10 5 0"),
        None,
        day,
        "10:03",
    )
    .await
    .unwrap();
    let result = db.advance_bot(&bot, 6, day, product).await.unwrap();
    assert!(
        super::conversation::receipt(result, String::new(), day)
            .unwrap()
            .contains("250 г")
    );
    let first = db.day(day).await.unwrap();
    assert_eq!(first.total.kcal, 375.);
    assert_eq!(first.entries[0].quantity, 250.);
    assert_eq!(db.products().await.unwrap()[0].basis, 100.);
    assert_eq!(first.entries[0].time.as_deref(), Some("10:03"));
    assert!(first.entries[0].product.id.is_some());
    let mut bot = db.bot().await.unwrap().unwrap();
    assert_eq!(bot.pending_quantity, None);
    photo.caption = Some("80".into());
    let (_, change) = answer(&db, &mut bot, &photo, Some("123".into()), day, "10:05")
        .await
        .unwrap();
    assert!(matches!(
        db.advance_bot(&bot, 7, day, change).await.unwrap(),
        BotResult::Added(_)
    ));
    let (_, duplicate) = answer(&db, &mut bot, &photo, Some("123".into()), day, "10:05")
        .await
        .unwrap();
    assert!(matches!(
        db.advance_bot(&bot, 7, day, duplicate).await.unwrap(),
        BotResult::Stale
    ));
    assert_eq!(db.day(day).await.unwrap().total.kcal, 495.);
    let mut settings = db.settings().await.unwrap();
    settings.limits.kcal = 550.;
    db.save_settings(settings).await.unwrap();
    let mut bot = db.bot().await.unwrap().unwrap();
    photo.caption = None;
    let (_, change) = answer(&db, &mut bot, &photo, Some("123".into()), day, "10:06")
        .await
        .unwrap();
    assert!(matches!(
        db.advance_bot(&bot, 8, day, change).await.unwrap(),
        BotResult::Limit(_)
    ));
    assert_eq!(db.day(day).await.unwrap().total.kcal, 495.);
    let mut bot = db.bot().await.unwrap().unwrap();
    let mut expired = db.bot().await.unwrap().unwrap();
    let confirm = message(1, "/confirm");
    assert!(
        answer(&db, &mut expired, &confirm, None, "2026-12-25", "00:01")
            .await
            .unwrap()
            .1
            .is_none()
    );
    let (_, change) = answer(&db, &mut bot, &confirm, None, day, "10:07")
        .await
        .unwrap();
    assert!(matches!(
        db.advance_bot(&bot, 9, day, change).await.unwrap(),
        BotResult::Added(_)
    ));
    assert_eq!(db.day(day).await.unwrap().total.kcal, 645.);
    assert!(db.bot().await.unwrap().unwrap().confirmation.is_none());
    assert_eq!(db.products().await.unwrap().len(), 1);
    let status = super::status(axum::extract::State(db.clone()))
        .await
        .unwrap()
        .0;
    assert_eq!(
        serde_json::to_value(status).unwrap(),
        json!({"username":"test_bot","pairing":null,"issue":null})
    );
    db.disconnect_bot().await.unwrap();
    assert!(db.bot().await.unwrap().is_none());
    assert!(matches!(
        db.advance_bot(&bot, 10, day, None).await.unwrap(),
        BotResult::Stale
    ));
    db.close().await;
}
