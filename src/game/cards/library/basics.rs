//! Basic lands. Their only ability is the intrinsic mana ability the engine already has.

use super::super::CardDef;

pub static CARDS: &[CardDef] = &[
    CardDef::land("2e781bfd-f8cb-4d20-b977-4359f3a21311", "Forest"),
    CardDef::land("85177bd7-6c50-48da-b692-ae5fe7bd357c", "Mountain"),
    CardDef::land("baf8f4f2-9f25-4cd2-8d78-1041e134aeac", "Wastes"),
];
