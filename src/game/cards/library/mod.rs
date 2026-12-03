//! The cards the engine can execute today, grouped by the mechanic that taught them.
//!
//! Entries are keyed by the printing's Scryfall id until a shared rules identity exists.
//! Adding a card here is only half the work: its behavior must be reachable through the
//! engine and covered by a test. Anything the engine cannot resolve stays out.

pub mod basics;
pub mod etb;
pub mod mana;
pub mod vanilla;
pub mod wave_01;
pub mod wave_02;
pub mod wave_03;
pub mod wave_04;
pub mod wave_05;
pub mod wave_06;
pub mod wave_07;
pub mod wave_08;
pub mod wave_09;
pub mod wave_10;
pub mod wave_101;
pub mod wave_102;
pub mod wave_103;
pub mod wave_104;
pub mod wave_105;
pub mod wave_106;
pub mod wave_107;
pub mod wave_108;
pub mod wave_109;
pub mod wave_11;
pub mod wave_110;
pub mod wave_111;
pub mod wave_112;
pub mod wave_113;
pub mod wave_114;
pub mod wave_115;
pub mod wave_116;
pub mod wave_117;
pub mod wave_118;
pub mod wave_119;
pub mod wave_12;
pub mod wave_120;
pub mod wave_121;
pub mod wave_122;
pub mod wave_123;
pub mod wave_124;
pub mod wave_125;
pub mod wave_126;
pub mod wave_127;
pub mod wave_129;
pub mod wave_13;
pub mod wave_130;
pub mod wave_131;
pub mod wave_132;
pub mod wave_133;
pub mod wave_134;
pub mod wave_135;
pub mod wave_136;
pub mod wave_137;
pub mod wave_138;
pub mod wave_139;
pub mod wave_14;
pub mod wave_140;
pub mod wave_141;
pub mod wave_142;
pub mod wave_143;
pub mod wave_144;
pub mod wave_145;
pub mod wave_146;
pub mod wave_147;
pub mod wave_148;
pub mod wave_149;
pub mod wave_15;
pub mod wave_150;
pub mod wave_151;
pub mod wave_152;
pub mod wave_153;
pub mod wave_154;
pub mod wave_155;
pub mod wave_156;
pub mod wave_157;
pub mod wave_158;
pub mod wave_159;
pub mod wave_16;
pub mod wave_160;
pub mod wave_161;
pub mod wave_162;
pub mod wave_163;
pub mod wave_164;
pub mod wave_165;
pub mod wave_166;
pub mod wave_167;
pub mod wave_168;
pub mod wave_169;
pub mod wave_17;
pub mod wave_170;
pub mod wave_18;
pub mod wave_19;
pub mod wave_20;
pub mod wave_21;
pub mod wave_22;
pub mod wave_23;
pub mod wave_24;
pub mod wave_25;
pub mod wave_26;
pub mod wave_27;
pub mod wave_28;
pub mod wave_29;
pub mod wave_30;
pub mod wave_31;
pub mod wave_32;
pub mod wave_33;
pub mod wave_34;
pub mod wave_35;
pub mod wave_36;
pub mod wave_37;
pub mod wave_38;
pub mod wave_39;
pub mod wave_40;
pub mod wave_41;
pub mod wave_42;
pub mod wave_43;
pub mod wave_44;
pub mod wave_45;
pub mod wave_46;
pub mod wave_47;
pub mod wave_48;
pub mod wave_49;
pub mod wave_50;
pub mod wave_51;
pub mod wave_52;
pub mod wave_53;
pub mod wave_54;
pub mod wave_55;
pub mod wave_56;
pub mod wave_57;
pub mod wave_58;
pub mod wave_59;
pub mod wave_60;
pub mod wave_61;
pub mod wave_62;
pub mod wave_63;
pub mod wave_64;
pub mod wave_65;
pub mod wave_66;
pub mod wave_67;
pub mod wave_68;
pub mod wave_69;
pub mod wave_70;

use std::collections::HashMap;
use std::sync::LazyLock;

use super::CardDef;

/// Every library entry. Each group file is owned by one tranche of work.
pub fn all() -> impl Iterator<Item = &'static CardDef> {
    [
        mana::CARDS,
        etb::CARDS,
        basics::CARDS,
        vanilla::CARDS,
        wave_01::CARDS,
        wave_02::CARDS,
        wave_03::CARDS,
        wave_04::CARDS,
        wave_05::CARDS,
        wave_06::CARDS,
        wave_07::CARDS,
        wave_08::CARDS,
        wave_09::CARDS,
        wave_10::CARDS,
        wave_11::CARDS,
        wave_12::CARDS,
        wave_13::CARDS,
        wave_14::CARDS,
        wave_15::CARDS,
        wave_16::CARDS,
        wave_17::CARDS,
        wave_18::CARDS,
        wave_19::CARDS,
        wave_20::CARDS,
        wave_21::CARDS,
        wave_22::CARDS,
        wave_23::CARDS,
        wave_24::CARDS,
        wave_25::CARDS,
        wave_26::CARDS,
        wave_27::CARDS,
        wave_28::CARDS,
        wave_29::CARDS,
        wave_30::CARDS,
        wave_31::CARDS,
        wave_32::CARDS,
        wave_33::CARDS,
        wave_34::CARDS,
        wave_35::CARDS,
        wave_36::CARDS,
        wave_37::CARDS,
        wave_38::CARDS,
        wave_39::CARDS,
        wave_40::CARDS,
        wave_41::CARDS,
        wave_42::CARDS,
        wave_43::CARDS,
        wave_44::CARDS,
        wave_45::CARDS,
        wave_46::CARDS,
        wave_47::CARDS,
        wave_48::CARDS,
        wave_49::CARDS,
        wave_50::CARDS,
        wave_51::CARDS,
        wave_52::CARDS,
        wave_53::CARDS,
        wave_54::CARDS,
        wave_55::CARDS,
        wave_56::CARDS,
        wave_57::CARDS,
        wave_58::CARDS,
        wave_59::CARDS,
        wave_60::CARDS,
        wave_61::CARDS,
        wave_62::CARDS,
        wave_63::CARDS,
        wave_64::CARDS,
        wave_65::CARDS,
        wave_66::CARDS,
        wave_67::CARDS,
        wave_68::CARDS,
        wave_69::CARDS,
        wave_70::CARDS,
        wave_101::CARDS,
        wave_102::CARDS,
        wave_103::CARDS,
        wave_104::CARDS,
        wave_105::CARDS,
        wave_106::CARDS,
        wave_107::CARDS,
        wave_108::CARDS,
        wave_109::CARDS,
        wave_110::CARDS,
        wave_111::CARDS,
        wave_112::CARDS,
        wave_113::CARDS,
        wave_114::CARDS,
        wave_115::CARDS,
        wave_116::CARDS,
        wave_117::CARDS,
        wave_118::CARDS,
        wave_119::CARDS,
        wave_120::CARDS,
        wave_121::CARDS,
        wave_122::CARDS,
        wave_123::CARDS,
        wave_124::CARDS,
        wave_125::CARDS,
        wave_126::CARDS,
        wave_127::CARDS,
        wave_129::CARDS,
        wave_130::CARDS,
        wave_131::CARDS,
        wave_132::CARDS,
        wave_133::CARDS,
        wave_134::CARDS,
        wave_135::CARDS,
        wave_136::CARDS,
        wave_137::CARDS,
        wave_138::CARDS,
        wave_139::CARDS,
        wave_140::CARDS,
        wave_141::CARDS,
        wave_142::CARDS,
        wave_143::CARDS,
        wave_144::CARDS,
        wave_145::CARDS,
        wave_146::CARDS,
        wave_147::CARDS,
        wave_148::CARDS,
        wave_149::CARDS,
        wave_150::CARDS,
        wave_151::CARDS,
        wave_152::CARDS,
        wave_153::CARDS,
        wave_154::CARDS,
        wave_155::CARDS,
        wave_156::CARDS,
        wave_157::CARDS,
        wave_158::CARDS,
        wave_159::CARDS,
        wave_160::CARDS,
        wave_161::CARDS,
        wave_162::CARDS,
        wave_163::CARDS,
        wave_164::CARDS,
        wave_165::CARDS,
        wave_166::CARDS,
        wave_167::CARDS,
        wave_168::CARDS,
        wave_169::CARDS,
        wave_170::CARDS,
    ]
    .into_iter()
    .flatten()
}

static INDEX: LazyLock<HashMap<&'static str, &'static CardDef>> =
    LazyLock::new(|| all().map(|card| (card.rules_id, card)).collect());

pub fn find(rules_id: &str) -> Option<&'static CardDef> {
    INDEX.get(rules_id).copied()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cards_are_found_by_their_stable_id() {
        let card = find("b69315cc-c230-4704-9d66-411f624f3e49").unwrap();
        assert_eq!(card.name, "Hill Giant Herdgorger");
        assert!(find("not-a-card").is_none());
    }

    #[test]
    fn every_library_card_is_executable() {
        for card in all() {
            assert!(
                card.runtime().is_some(),
                "{} is in the library but the engine cannot execute it",
                card.name
            );
        }
    }
}
