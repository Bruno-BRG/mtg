//! Server-side bracket estimate for deck lists. Mirrors the scoring and bracket
//! rules of `resources/js/lib/deckAnalytics.ts`; keep the two in step.

use std::collections::BTreeSet;

use serde::Serialize;

use crate::models::Card;

const GAME_CHANGERS: &[&str] = &[
    "Rhystic Study",
    "Cyclonic Rift",
    "Demonic Tutor",
    "Vampiric Tutor",
    "Imperial Seal",
    "Mystical Tutor",
    "Enlightened Tutor",
    "Worldly Tutor",
    "Fierce Guardianship",
    "Deflecting Swat",
    "Deadly Rollick",
    "Force of Will",
    "Force of Negation",
    "Smothering Tithe",
    "The One Ring",
    "Ancient Tomb",
    "Gaea's Cradle",
    "Mana Vault",
    "Grim Monolith",
    "Chrome Mox",
    "Mox Diamond",
    "Jeska's Will",
    "Bolas's Citadel",
    "Teferi's Protection",
    "Thassa's Oracle",
    "Ad Nauseam",
    "Underworld Breach",
    "Esper Sentinel",
    "Trouble in Pairs",
    "Drannith Magistrate",
    "Opposition Agent",
    "Notion Thief",
    "Expropriate",
    "Vorinclex, Voice of Hunger",
    "Jin-Gitaxias, Core Augur",
    "Survival of the Fittest",
    "Demonic Consultation",
    "Tainted Pact",
    "Necropotence",
    "Grand Arbiter Augustin IV",
    "Tergrid, God of Fright",
    "Armageddon",
    "Ravages of War",
    "Winter Orb",
    "Static Orb",
    "Stasis",
];

const FAST_MANA: &[&str] = &[
    "Sol Ring",
    "Mana Vault",
    "Chrome Mox",
    "Mox Diamond",
    "Grim Monolith",
    "Lotus Petal",
    "Ancient Tomb",
    "Dark Ritual",
    "Cabal Ritual",
    "Jeska's Will",
    "Simian Spirit Guide",
    "Elvish Spirit Guide",
    "Gaea's Cradle",
];

const MASS_LAND_DENIAL: &[&str] = &[
    "Armageddon",
    "Ravages of War",
    "Winter Orb",
    "Static Orb",
    "Stasis",
    "Blood Moon",
    "Ruination",
    "Obliterate",
    "Jokulhaups",
    "Sunder",
    "Cataclysm",
    "Destructive Force",
];

const EXTRA_TURNS: &[&str] = &[
    "Expropriate",
    "Time Warp",
    "Time Stretch",
    "Temporal Manipulation",
    "Capture of Jingzhou",
    "Nexus of Fate",
    "Temporal Trespass",
    "Alrund's Epiphany",
    "Walk the Aeons",
    "Karn's Temporal Sundering",
];

const COMBOS: &[[&str; 2]] = &[
    ["Thassa's Oracle", "Demonic Consultation"],
    ["Thassa's Oracle", "Tainted Pact"],
    ["Exquisite Blood", "Sanguine Bond"],
    ["Vito, Thorn of the Dusk Rose", "Exquisite Blood"],
    ["Heliod, Sun-Crowned", "Walking Ballista"],
    ["Dramatic Reversal", "Isochron Scepter"],
    ["Kiki-Jiki, Mirror Breaker", "Zealous Conscripts"],
    ["Mikaeus, the Unhallowed", "Triskelion"],
    ["Niv-Mizzet, Parun", "Curiosity"],
    ["Splinter Twin", "Pestermite"],
    ["Kinnan, Bonder Prodigy", "Basalt Monolith"],
    ["Underworld Breach", "Lion's Eye Diamond"],
];

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct DeckPower {
    pub bracket: u8,
    pub label: &'static str,
    pub score: u32,
    pub game_changers: usize,
    pub combos: usize,
}

impl DeckPower {
    /// `cards` holds every deck entry as (card, quantity, zone).
    pub fn estimate<'a>(cards: impl IntoIterator<Item = (&'a Card, i32, &'a str)>) -> Self {
        let mut total = 0_i64;
        let mut tutors = 0_i64;
        let mut non_land = 0_i64;
        let mut non_land_cmc = 0.0_f64;
        let mut present = BTreeSet::new();
        let mut game_changers = BTreeSet::new();
        let mut fast_mana = BTreeSet::new();
        let mut mld = BTreeSet::new();
        let mut extra_turns = BTreeSet::new();

        for (card, quantity, zone) in cards {
            if zone == "sideboard" || zone == "maybeboard" {
                continue;
            }
            let quantity = i64::from(quantity);
            total += quantity;

            let oracle = card.oracle_text.to_lowercase();
            let is_land = card.type_line.to_lowercase().contains("land");
            if !is_land {
                non_land += quantity;
                non_land_cmc += card.cmc * quantity as f64;
                if is_tutor(&oracle) {
                    tutors += quantity;
                }
            }

            let names = base_names(&card.name);
            present.extend(names.iter().cloned());
            let listed = |list: &[&str]| list.iter().any(|n| names.contains(&n.to_lowercase()));

            if listed(GAME_CHANGERS) {
                game_changers.insert(card.name.clone());
            }
            if listed(FAST_MANA) {
                fast_mana.insert(card.name.clone());
            }
            if listed(MASS_LAND_DENIAL)
                || ["destroy all lands", "lands don't untap", "players skip their untap"]
                    .iter()
                    .any(|p| oracle.contains(p))
            {
                mld.insert(card.name.clone());
            }
            if listed(EXTRA_TURNS) || oracle.contains("take an extra turn") {
                extra_turns.insert(card.name.clone());
            }
        }

        let missing = |combo: &[&str; 2]| combo.iter().filter(|c| !present.contains(&c.to_lowercase())).count();
        let combos = COMBOS.iter().filter(|c| missing(c) == 0).count();
        let near_combos = COMBOS.iter().filter(|c| missing(c) == 1).count();

        let gc = game_changers.len();
        let fast = fast_mana.len();
        let avg_cmc = if non_land > 0 {
            non_land_cmc / non_land as f64
        } else {
            0.0
        };

        let mut score = 18.0
            + (gc as f64 * 8.0).min(36.0)
            + (fast as f64 * 4.0).min(18.0)
            + (tutors as f64 * 3.5).min(15.0)
            + (combos as f64 * 14.0).min(20.0)
            + (near_combos as f64 * 2.0).min(6.0)
            + (mld.len() as f64 * 6.0).min(10.0)
            + (extra_turns.len() as f64 * 4.0).min(8.0);
        if non_land > 0 {
            score += match avg_cmc {
                c if c <= 2.1 => 12.0,
                c if c <= 2.6 => 7.0,
                c if c <= 3.1 => 3.0,
                c if c >= 3.9 => -6.0,
                _ => 0.0,
            };
        }
        let score = if total == 0 {
            0
        } else {
            score.round().clamp(5.0, 100.0) as u32
        };

        let bracket = if (gc >= 6 && fast >= 4 && tutors >= 3 && avg_cmc <= 2.6)
            || (score >= 84 && combos >= 1 && fast >= 3)
        {
            5
        } else if gc >= 4 || !mld.is_empty() || (combos >= 1 && (tutors >= 2 || fast >= 3)) || score >= 64 {
            4
        } else if gc >= 1 || combos >= 1 || tutors >= 2 || fast >= 2 || extra_turns.len() >= 2 || score >= 42 {
            3
        } else if total > 0 && gc == 0 && fast == 0 && tutors == 0 && combos == 0 && (avg_cmc >= 3.4 || score <= 22) {
            1
        } else {
            2
        };

        Self {
            bracket,
            label: match bracket {
                1 => "Exhibition",
                2 => "Core",
                3 => "Upgraded",
                4 => "Optimized",
                _ => "cEDH",
            },
            score,
            game_changers: gc,
            combos,
        }
    }
}

/// The full name plus each face of a split or double-faced card, lowercased.
fn base_names(name: &str) -> Vec<String> {
    let trimmed = name.trim();
    std::iter::once(trimmed)
        .chain(trimmed.split("//"))
        .map(|n| n.trim().to_lowercase())
        .collect()
}

/// A search for any card, not just a basic land fetch.
fn is_tutor(oracle: &str) -> bool {
    const SEARCH: &str = "search your library for ";
    let searches: Vec<&str> = oracle
        .match_indices(SEARCH)
        .map(|(i, _)| &oracle[i + SEARCH.len()..])
        .collect();
    let any_card = searches
        .iter()
        .any(|rest| ["a ", "an ", "up to "].iter().any(|p| rest.starts_with(p)));
    any_card && !searches.iter().any(|rest| fetches_land(rest))
}

fn fetches_land(rest: &str) -> bool {
    let mut rest = rest;
    if let Some((count, tail)) = rest.strip_prefix("up to ").and_then(|a| a.split_once(' '))
        && (["one", "two", "three"].contains(&count) || count.chars().all(|c| c.is_ascii_digit()))
    {
        rest = tail;
    }
    rest = rest
        .strip_prefix("a ")
        .or_else(|| rest.strip_prefix("an "))
        .unwrap_or(rest);
    rest = rest.strip_prefix("basic ").unwrap_or(rest);
    ["land", "plains", "island", "swamp", "mountain", "forest"]
        .iter()
        .any(|l| rest.starts_with(l))
}
