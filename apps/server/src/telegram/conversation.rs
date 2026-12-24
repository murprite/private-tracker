use super::api::Message;
use domain::{Change, Entry, Mode, Nutrition, Product, Warning};
use infrastructure::BotResult;
use infrastructure::{Bot, Database, StorageError};

const HELP: &str = "Пришлите фото одного штрихкода, QR или Data Matrix. В подписи укажите вес порции, например 250 г. Для штучных товаров укажите количество, например 2 шт. Для нового товара запрошу КБЖУ на 100 г.";
const PROMPT: &str = "Введите название и КБЖУ на 100 г: «название к б ж у». Например: Творог мягкий 98 11 4,5 3. Для отмены отправьте /cancel.";

pub fn authorized(bot: &Bot, message: &Message) -> bool {
    message.chat.r#type == "private"
        && match bot.chat {
            Some(id) => id == message.chat.id,
            None => message.text.as_deref() == Some(&format!("/start {}", bot.session)),
        }
}

pub(super) fn caption_quantity(caption: &str, pieces: bool) -> Option<f64> {
    let value = caption.trim().to_lowercase();
    let suffixes = if pieces {
        ["шт.", "шт"]
    } else {
        ["гр", "г"]
    };
    let number = suffixes
        .iter()
        .find_map(|suffix| value.strip_suffix(suffix))
        .unwrap_or(&value)
        .trim();
    let amount = number.replace(',', ".").parse::<f64>().ok()?;
    domain::valid_quantity(amount).then_some(amount)
}

pub(super) fn parse(text: &str, code: &str) -> Option<Product> {
    let mut parts = text.split_whitespace().collect::<Vec<_>>();
    let mut number = || parts.pop()?.replace(',', ".").parse::<f64>().ok();
    let carbs = number()?;
    let fat = number()?;
    let protein = number()?;
    let kcal = number()?;
    let nutrition = Nutrition {
        kcal,
        protein,
        fat,
        carbs,
    };
    let product = Product {
        id: None,
        code: code.into(),
        name: parts.join(" "),
        mode: Mode::Hundred,
        basis: 100.,
        nutrition: nutrition.rounded_up(),
        preview: None,
    };
    (nutrition.valid() && product.valid()).then_some(product)
}

pub async fn answer(
    db: &Database,
    bot: &mut Bot,
    message: &Message,
    code: Option<String>,
    day: &str,
    time: &str,
) -> Result<(String, Option<Change>), StorageError> {
    let text = message.text.as_deref().unwrap_or("").trim();
    if bot.chat.is_none() {
        bot.chat = Some(message.chat.id);
        return Ok((format!("Чат привязан. {HELP}"), None));
    }
    if text == "/cancel" {
        bot.pending = None;
        bot.pending_quantity = None;
        bot.confirmation = None;
        return Ok(("Добавление отменено.".into(), None));
    }
    if message.photo.is_some() || message.document.is_some() {
        bot.pending = None;
        bot.pending_quantity = None;
        bot.confirmation = None;
        let Some(code) = code else {
            return Ok(("Не удалось прочитать код. Пришлите чёткое фото крупным планом без бликов, JPEG или PNG до 8 МБ.".into(),None));
        };
        let product = db.product_by_code(&code).await?;
        let pieces = product.as_ref().is_some_and(|p| p.mode == Mode::Unit);
        let caption = message.caption.as_deref().unwrap_or("").trim();
        let quantity = if caption.is_empty() {
            product.as_ref().map_or(100., |p| p.basis)
        } else if let Some(q) = caption_quantity(caption, pieces) {
            q
        } else {
            let example = if pieces { "2 шт." } else { "250 г" };
            return Ok((
                format!(
                    "Не удалось определить порцию. Отправьте фото ещё раз с положительным числом в подписи, например {example}."
                ),
                None,
            ));
        };
        if let Some(p) = product {
            return Ok(portion(p, quantity, time));
        }
        bot.pending = Some(code);
        bot.pending_quantity = Some(quantity);
        return Ok((
            format!("Товар не найден. Порция {quantity} г. {PROMPT}"),
            None,
        ));
    }
    if let Some(raw) = &bot.confirmation {
        if text != "/confirm" {
            return Ok((
                "Для добавления сверх лимита отправьте /confirm, для отмены /cancel.".into(),
                None,
            ));
        }
        let (date, entry, warning): (String, Entry, Warning) = serde_json::from_str(raw)?;
        bot.confirmation = None;
        if day != date {
            return Ok((
                "День сменился. Пришлите фото ещё раз для записи на сегодня.".into(),
                None,
            ));
        }
        return Ok((
            String::new(),
            Some(Change {
                entry,
                confirmed: Some(warning),
            }),
        ));
    }
    if text.starts_with('/') || bot.pending.is_none() {
        return Ok((HELP.into(), None));
    }
    if let Some(code) = &bot.pending
        && let Some(product) = parse(text, code)
    {
        bot.pending = None;
        let quantity = bot.pending_quantity.take().unwrap_or(100.);
        return Ok(portion(product, quantity, time));
    }
    Ok((
        format!("Проверьте название и четыре значения КБЖУ. {PROMPT}"),
        None,
    ))
}

fn portion(product: Product, quantity: f64, time: &str) -> (String, Option<Change>) {
    let entry = Entry {
        id: None,
        quantity,
        product,
        time: Some(time.into()),
    };
    (
        String::new(),
        Some(Change {
            entry,
            confirmed: None,
        }),
    )
}

pub fn receipt(result: BotResult, text: String, day: &str) -> Option<String> {
    match result {
        BotResult::Stale => None,
        BotResult::Processed => Some(text),
        BotResult::Added(entry) => {
            let unit = if entry.product.mode == Mode::Unit {
                "шт."
            } else {
                "г"
            };
            let n = entry.nutrition();
            Some(format!(
                "В дневнике за {day}: {} — {} {unit}.\n{} ккал, белки {} г, жиры {} г, углеводы {} г.",
                entry.product.name, entry.quantity, n.kcal, n.protein, n.fat, n.carbs
            ))
        }
        BotResult::Limit(w) => {
            let n = w.total;
            let l = w.limits;
            let mut lines =
                vec!["Порция пока не добавлена. Превышение дневных лимитов:".to_owned()];
            for (name, total, limit, unit) in [
                ("Калории", n.kcal, l.kcal, "ккал"),
                ("Белки", n.protein, l.protein, "г"),
                ("Жиры", n.fat, l.fat, "г"),
                ("Углеводы", n.carbs, l.carbs, "г"),
            ] {
                if limit > 0. && total > limit {
                    lines.push(format!("{name}: {total} из {limit} {unit}"));
                }
            }
            lines.push("Добавить всё равно — /confirm. Отменить — /cancel.".into());
            Some(lines.join("\n"))
        }
    }
}
