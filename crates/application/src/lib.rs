use domain::{Change, Entry, Nutrition, Warning};

/// Evaluate a replacement without counting the previous portion twice.
/// A confirmation only applies to the totals and limits shown to the user.
pub fn pending_warning(entries: &[Entry], change: &Change, limits: Nutrition) -> Option<Warning> {
    let total = entries
        .iter()
        .filter(|e| e.id != change.entry.id)
        .fold(change.entry.nutrition(), |sum, e| sum + e.nutrition());
    let warning = Warning { total, limits };
    (total.exceeds(limits)
        && !change
            .confirmed
            .as_ref()
            .is_some_and(|w| w.limits == limits && close(w.total, total)))
    .then_some(warning)
}

fn close(a: Nutrition, b: Nutrition) -> bool {
    [
        (a.kcal, b.kcal),
        (a.protein, b.protein),
        (a.fat, b.fat),
        (a.carbs, b.carbs),
    ]
    .into_iter()
    .all(|(x, y)| (x - y).abs() < 1e-8)
}
