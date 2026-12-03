//! Wave 02 cards added by a delegated batch.

use super::super::{CardDef, Keyword};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "b62c740d-260d-4dfa-b6b3-9a1527538f89",
        "Swooping Lookout",
        "{W}",
        1,
        2,
        &[Keyword::Flying, Keyword::Vigilance],
        &[],
    ),
    CardDef::creature(
        "28ff52a2-4223-4551-b388-b4dd21cc1437",
        "Blood Glutton",
        "{4}{B}",
        4,
        3,
        &[Keyword::Lifelink],
        &[],
    ),
];
