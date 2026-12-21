use serde::{Deserialize, Serialize};

pub fn valid_day(day: &str) -> bool {
    day.len() == 10
        && day
            .parse::<chrono::NaiveDate>()
            .is_ok_and(|date| date.to_string() == day)
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize, PartialEq)]
pub struct Nutrition {
    pub kcal: f64,
    pub protein: f64,
    pub fat: f64,
    pub carbs: f64,
}

// Ignore floating-point noise at exact tenths without rounding small positive values to zero.
fn ceil_tenth(value: f64) -> f64 {
    let scaled = value * 10.0;
    let nearest = scaled.round();
    let tolerance = scaled.abs() * f64::EPSILON * 4.0;
    if (scaled - nearest).abs() <= tolerance {
        nearest / 10.0
    } else {
        scaled.ceil() / 10.0
    }
}

impl Nutrition {
    pub fn rounded_up(self) -> Self {
        Self {
            kcal: ceil_tenth(self.kcal),
            protein: ceil_tenth(self.protein),
            fat: ceil_tenth(self.fat),
            carbs: ceil_tenth(self.carbs),
        }
    }
    pub fn valid(self) -> bool {
        [self.kcal, self.protein, self.fat, self.carbs]
            .into_iter()
            .all(|n| (0.0..=1_000_000.).contains(&n))
    }
    pub fn scaled(self, factor: f64) -> Self {
        Self {
            kcal: self.kcal * factor,
            protein: self.protein * factor,
            fat: self.fat * factor,
            carbs: self.carbs * factor,
        }
    }
    pub fn exceeds(self, limits: Self) -> bool {
        let over = |value: f64, limit: f64| limit > 0. && value > limit + 1e-8;
        over(self.kcal, limits.kcal)
            || over(self.protein, limits.protein)
            || over(self.fat, limits.fat)
            || over(self.carbs, limits.carbs)
    }
}

impl std::ops::Add for Nutrition {
    type Output = Self;
    fn add(self, rhs: Self) -> Self {
        // Sum portions in whole tenths to avoid cumulative drift.
        let sum = |a: f64, b: f64| ((a * 10.0).round() + (b * 10.0).round()) / 10.0;
        Self {
            kcal: sum(self.kcal, rhs.kcal),
            protein: sum(self.protein, rhs.protein),
            fat: sum(self.fat, rhs.fat),
            carbs: sum(self.carbs, rhs.carbs),
        }
    }
}

#[derive(Debug, Default, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Manual,
    #[default]
    Hundred,
    Unit,
}

#[derive(Debug, Default, Deserialize, Serialize)]
pub struct Settings {
    pub mode: Mode,
    pub limits: Nutrition,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Product {
    pub id: Option<i64>,
    pub name: String,
    pub code: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview: Option<String>,
    pub mode: Mode,
    pub basis: f64,
    pub nutrition: Nutrition,
}

pub fn valid_quantity(n: f64) -> bool {
    (0.001..=1_000_000.).contains(&n)
}

const MAX_PREVIEW_BYTES: usize = 64 * 1024;
fn valid_preview(value: &str) -> bool {
    value.len() <= MAX_PREVIEW_BYTES
        && value
            .strip_prefix("data:image/jpeg;base64,")
            .is_some_and(|encoded| {
                encoded.starts_with("/9j/")
                    && encoded.len().is_multiple_of(4)
                    && encoded
                        .bytes()
                        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'='))
            })
}

impl Product {
    pub fn valid(&self) -> bool {
        !self.name.trim().is_empty()
            && self.name.chars().count() <= 120
            && self.code.len() <= 4096
            && self.preview.as_deref().is_none_or(valid_preview)
            && self.nutrition.valid()
            && match self.mode {
                Mode::Manual => valid_quantity(self.basis),
                Mode::Hundred => self.basis == 100.,
                Mode::Unit => self.basis == 1.,
            }
    }
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Entry {
    pub id: Option<i64>,
    pub product: Product,
    pub quantity: f64,
    pub time: Option<String>,
}

impl Entry {
    pub fn valid(&self) -> bool {
        self.product.valid()
            && valid_quantity(self.quantity)
            && self.time.as_deref().is_none_or(|value| {
                value.len() == 5
                    && chrono::NaiveTime::parse_from_str(value, "%H:%M")
                        .is_ok_and(|time| time.to_string() == format!("{value}:00"))
            })
    }
    pub fn nutrition(&self) -> Nutrition {
        self.product
            .nutrition
            .scaled(self.quantity / self.product.basis)
            .rounded_up()
    }
}

#[derive(Serialize)]
pub struct Day {
    pub entries: Vec<Entry>,
    pub total: Nutrition,
}
impl Day {
    pub fn new(entries: Vec<Entry>) -> Self {
        let total = entries
            .iter()
            .fold(Nutrition::default(), |acc, e| acc + e.nutrition());
        Self { entries, total }
    }
}

#[derive(Debug, Serialize, Deserialize, PartialEq)]
pub struct Warning {
    pub total: Nutrition,
    pub limits: Nutrition,
}

#[derive(Deserialize)]
pub struct Change {
    pub entry: Entry,
    pub confirmed: Option<Warning>,
}
