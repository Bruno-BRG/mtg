//! Spells that return a card from your graveyard to your hand.

use super::super::{Ability, CardDef, Effect, Kind, TargetKind};

pub static CARDS: &[CardDef] = &[
    CardDef::spell(
        "672f94ad-65d6-4c7d-925d-165ef264626f",
        "Auroral Procession",
        "{G}{U}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "6666b95e-80de-4bf7-bae6-8a7e991b38ad",
        "Nature's Spiral",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardPermanentCard,
            }],
        }],
    ),
    CardDef::spell(
        "f127214f-3e91-4988-b593-1568d0ae1718",
        "Recollect",
        "{2}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "713a93a1-4442-4d5b-ad7a-136b87b5f7ab",
        "Wildwood Rebirth",
        "{1}{G}",
        Kind::Instant,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "73142844-de7c-4427-8183-c2281bde6449",
        "Ritual of Restoration",
        "{W}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardArtifactCard,
            }],
        }],
    ),
    CardDef::spell(
        "10d3d239-1e16-4a23-9098-ee67d32e0208",
        "Elven Cache",
        "{2}{G}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
    CardDef::spell(
        "4950c3c2-80c1-4447-ac38-cf40f76b9545",
        "Raise Dead",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "1841e615-fdcd-4187-bd69-d07abde0e1ae",
        "Return to Battle",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "7debd8f7-2f34-4fdd-8eb6-fa8f9d2a60e8",
        "Disentomb",
        "{B}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCreatureCard,
            }],
        }],
    ),
    CardDef::spell(
        "d771fc5d-b9a1-4637-8241-3f54616b64af",
        "Regrowth",
        "{1}{G}",
        Kind::Sorcery,
        &[Ability::Spell {
            effect: &[Effect::ReturnFromGraveyard {
                target: TargetKind::GraveyardCard,
            }],
        }],
    ),
];
