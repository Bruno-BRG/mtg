//! Wave 01 cards added by a delegated batch.

use super::super::{CardDef, Keyword};

pub static CARDS: &[CardDef] = &[
    CardDef::creature(
        "036ef8c9-72ac-46ce-af07-83b79d736538",
        "Storm Crow",
        "{1}{U}",
        1,
        2,
        &[Keyword::Flying],
        &[],
    ),
    CardDef::creature(
        "5d88ad54-43fc-45e0-8e00-db6be0c021ea",
        "Charging Badger",
        "{G}",
        1,
        1,
        &[Keyword::Trample],
        &[],
    ),
];
