//! Creatures whose rules are an enters-the-battlefield life-gain or draw effect.

use super::super::{Ability, CardDef, Effect, Trigger};

pub static CARDS: &[CardDef] = &[CardDef::creature(
    "b69315cc-c230-4704-9d66-411f624f3e49",
    "Hill Giant Herdgorger",
    "{4}{G}{G}",
    7,
    6,
    &[],
    &[Ability::Triggered {
        when: Trigger::EntersBattlefield,
        effect: &[Effect::GainLife(3)],
    }],
)];
