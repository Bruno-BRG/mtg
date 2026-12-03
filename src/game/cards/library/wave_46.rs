//! Wave 46 cards added by a delegated batch.

use super::super::{Ability, CardDef, Keyword};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "7724b978-999b-4654-96f3-58e28aa7cb34",
    "Aggressive Mammoth",
    "{3}{G}{G}{G}",
    8,
    8,
    &[Keyword::Trample],
    &[Ability::Static {
        anthem: None,
        keywords: &[Keyword::Trample],
        include_self: false,
    }],
)];
