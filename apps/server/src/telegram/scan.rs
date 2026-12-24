use image::ImageReader;
use rxing::{RXingResultMetadataType, RXingResultMetadataValue};
use std::io::Cursor;

pub fn decode(bytes: Vec<u8>) -> Option<String> {
    let mut reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .ok()?;
    let mut limits = image::Limits::default();
    limits.max_image_width = Some(4096);
    limits.max_image_height = Some(4096);
    limits.max_alloc = Some(96 * 1024 * 1024);
    reader.limits(limits);
    let gray = reader.decode().ok()?.into_luma8();
    let (w, h) = gray.dimensions();
    let result = rxing::helpers::detect_in_luma(gray.into_raw(), w, h, None).ok()?;
    let text = result.getText().trim();
    let gs1 = matches!(result.getRXingResultMetadata().get(&RXingResultMetadataType::SYMBOLOGY_IDENTIFIER),
        Some(RXingResultMetadataValue::SymbologyIdentifier(id)) if id=="]d2");
    if gs1
        && let Some(gtin) = text.strip_prefix("01").and_then(|s| s.get(..14))
        && gtin.bytes().all(|b| b.is_ascii_digit())
    {
        return Some(gtin.to_owned());
    }
    (!text.is_empty() && text.len() <= 4096).then(|| text.to_owned())
}
