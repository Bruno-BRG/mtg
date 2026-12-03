//! Creatures that enter the battlefield with +1/+1 counters.

use super::super::{Ability, CardDef, Keyword};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "b9afac99-a094-41a8-8323-90dec29691c4",
    "Faithful Watchdog",
    "{G}{W}",
    0,
    0,
    &[Keyword::Vigilance],
    &[Ability::EntersWithCounters(3)],
)];
