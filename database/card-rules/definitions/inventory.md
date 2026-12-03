# Card implementability inventory

Source ledger: `database/card-rules/coverage.csv`. Catalog: `storage/app/database.sqlite` (table `cards`, read-only). Audit notes: `database/card-rules/audits/batch-005..011-slice-*.md`.

## Coverage

- Covered rows: **1,100** (the audited snapshot at task start: batches 1–11, 100 rows each; no duplicates).
- Batch range: **1–11**; per-batch snapshot rows: batch 1: 100, batch 2: 100, batch 3: 100, batch 4: 100, batch 5: 100, batch 6: 100, batch 7: 100, batch 8: 100, batch 9: 100, batch 10: 100, batch 11: 100.
- The shared ledger is being updated concurrently. Since the snapshot was taken, **24** of these rows have been promoted to `implemented` by other workers (latest observed ledger totals: 1,076 audited, 24 implemented, 32,970 pending). This inventory is a stable snapshot of the 1,100-row audited set stated in the brief, not a live mirror; re-check `coverage.csv` before promoting a row.
- Batches 1–4 have no slice-note files in the tree; they were classified from Oracle text plus the README guidance. Batches 5–11 have slice notes, whose "Shared primitives needed" sections were read.

## Category definitions

| Category | Definition |
| --- | --- |
| `vanilla` | No rules text and no keyword abilities. |
| `french-vanilla` | Rules text consists only of static keyword abilities (flying, trample, protection, landwalk, etc.). |
| `simple-mana` | Only mana production (lands, mana rocks, mana dorks), including ordinary enters-tapped and restricted-mana text. |
| `simple-spell` | Instant or sorcery with a single one-shot effect and no targets (draw, life, mass damage, destroy-all, tokens, tutors, mill, scry, etc.). |
| `simple-etb` | Exactly one self enters-the-battlefield trigger and no other triggered abilities; the effect uses the simple one-shot vocabulary. |
| `simple-activated` | One or more simple activated abilities (tap abilities, cycling, crew, regeneration, pumps) with no triggered abilities. |
| `needs-targeting` | The core effect requires target selection and legality checks (spell or activated/triggered ability). |
| `needs-counters` | Needs typed counters or loyalty (planeswalker, +1/+1, -1/-1, charge, lore, time, energy, poison, experience, rad, etc.). |
| `needs-triggered-abilities` | Needs a general trigger engine beyond a single self-ETB (upkeep, attack, dies, cast, landfall, combat damage, multiple or compound triggers). |
| `needs-static-effects` | Needs continuous or replacement effects: layers, anthems, keyword grants, restrictions, cost modifiers, prevention, auras, equipment, attachments. |
| `needs-alt-casting` | Needs alternative or additional casting costs, or permission to cast/play from another zone (flashback, escape, rebound, suspend, foretell, plot, dash, bestow, convoke, cascade, additional costs, etc.). |
| `needs-modal` | Needs a modal or voting choice (choose one, choose one or both, escalate, spree, will of the council). |
| `needs-copy-or-control` | Needs copy effects (including copy tokens/spells) or control changes. |
| `needs-multiface` | Needs a multi-face or alternate-state card model (split, MDFC, adventure, transform, meld, prototype, morph/manifest/disguise). |
| `exotic` | Alternate game objects/formats or non-standard mechanics: planes, schemes, vanguards, dungeons, emblems, stickers, attractions, Un-set/playtest cards, augment/host, outside-game effects. |

Categories are assigned by precedence: `exotic` → `needs-multiface` → `needs-copy-or-control` → `needs-modal` → `needs-counters` → `needs-alt-casting` → `needs-triggered-abilities` → `simple-mana` → `needs-static-effects` → `needs-targeting` → `simple-etb` → `simple-activated` → `simple-spell` → `french-vanilla` → `vanilla`. The `primitives` column records every primitive detected, including those below the category.

## Count per category

| Category | Cards |
| --- | ---: |
| `vanilla` | 11 |
| `french-vanilla` | 16 |
| `simple-mana` | 37 |
| `simple-spell` | 64 |
| `simple-etb` | 45 |
| `simple-activated` | 58 |
| `needs-targeting` | 181 |
| `needs-counters` | 126 |
| `needs-triggered-abilities` | 209 |
| `needs-static-effects` | 125 |
| `needs-alt-casting` | 62 |
| `needs-modal` | 29 |
| `needs-copy-or-control` | 30 |
| `needs-multiface` | 25 |
| `exotic` | 82 |
| **Total** | **1,100** |

## Most common missing primitives

Counts are the number of audited cards whose `primitives` list contains the token. Subsystem tokens (the base requirement of a category) and mechanic/effect tokens are shown separately.

| Primitive | Cards |
| --- | ---: |
| `targeting` | 384 |
| `triggered_abilities` | 209 |
| `etb_trigger` | 198 |
| `flying` | 144 |
| `pump` | 143 |
| `keyword_grant` | 136 |
| `counters` | 126 |
| `continuous_effects` | 125 |
| `layers` | 125 |
| `token` | 125 |
| `draw` | 119 |
| `damage` | 116 |
| `+1/+1_counters` | 112 |
| `sacrifice` | 101 |
| `exile` | 93 |
| `exotic` | 82 |
| `life_gain` | 69 |
| `attack_trigger` | 68 |
| `destroy` | 68 |
| `one_shot` | 64 |
| `alt_costs` | 62 |
| `restriction` | 58 |
| `activated` | 58 |
| `cast_trigger` | 55 |
| `attachment` | 54 |
| `dies_trigger` | 52 |
| `trample` | 47 |
| `etb` | 45 |
| `untap` | 45 |
| `haste` | 44 |

Most common effect/mechanic primitives (excluding base subsystem tokens):

| Primitive | Cards |
| --- | ---: |
| `flying` | 144 |
| `pump` | 143 |
| `keyword_grant` | 136 |
| `token` | 125 |
| `draw` | 119 |
| `damage` | 116 |
| `+1/+1_counters` | 112 |
| `sacrifice` | 101 |
| `exile` | 93 |
| `life_gain` | 69 |
| `attack_trigger` | 68 |
| `destroy` | 68 |
| `restriction` | 58 |
| `cast_trigger` | 55 |
| `attachment` | 54 |
| `dies_trigger` | 52 |
| `trample` | 47 |
| `untap` | 45 |
| `haste` | 44 |
| `shuffle` | 44 |
| `conditional_static` | 43 |
| `bounce` | 42 |
| `discard` | 42 |
| `tutor` | 39 |
| `un_set` | 39 |
| `auras` | 35 |
| `tap_ability` | 34 |
| `vigilance` | 33 |
| `combat_damage_trigger` | 32 |
| `end_step_trigger` | 31 |

The largest subsystem gaps are targeting (384 cards), general triggered abilities (209), typed counters (126), continuous/layer effects (125), alternate/additional casting (62), copies/control (30), modal choices (29), and multi-face/alternate states (25).

## Exotic cards

These cards need special handling beyond a small data-driven vocabulary. The first four subsections are the cards whose category is itself a special subsystem; the last subsection lists special mechanics that appear inside otherwise ordinary categories.

### exotic (82)

| Card | Batch | Reason |
| --- | ---: | --- |
| Phyrexian Broodstar | 2 | un_set, unknown_event |
| Spike, Tournament Grinder | 2 | outside_game, un_set |
| The King of Grixis | 2 | un_set, unknown_event |
| Wall of Fortune | 2 | un_set |
| Dairy Cow | 3 | playtest_card |
| Furnace Oriflamme | 3 | un_set, unknown_event |
| Plot Armor | 3 | un_set |
| Surprise! | 3 | playtest_card |
| The Bear Force Pilot | 3 | un_set, unknown_event |
| The Great Aerie | 3 | planechase |
| Box of Free-Range Goblins | 4 | un_set |
| Complaints Clerk | 4 | attraction, un_set |
| Old Way Phyrexian | 4 | un_set, unknown_event |
| Patient Turtle | 4 | playtest_card |
| Sword-Swallowing Seraph | 4 | sticker, un_set |
| What's Yours Is Now Mine | 4 | archenemy |
| You Compleat Me | 4 | playtest_card |
| Aggressive Crag | 5 | playtest_card |
| Heavily Armored | 5 | playtest_card |
| Jasconian Isle | 5 | playtest_card |
| King Tiro of Meletis | 5 | unknown_event |
| Koth of the Hammer Emblem | 5 | emblem |
| Seek Bolas's Counsel | 5 | playtest_card |
| Stop That | 5 | un_set |
| Strixhaven | 5 | planechase |
| Thunderbolts | 5 | playtest_card |
| Titania | 5 | vanguard |
| Coalition Corps | 6 | playtest_card |
| Dark Wings Bring Your Downfall | 6 | archenemy |
| Gigantic | 6 | playtest_card |
| Goblin Cruciverbalist | 6 | un_set |
| Hadran, Naya Sunseeder | 6 | un_set, unknown_event |
| New Magic Game Plus | 6 | un_set, unknown_event |
| Park Bleater | 6 | sticker, un_set |
| Pizza Parlor | 6 | planechase |
| Cardboard Carapace | 7 | outside_game, un_set |
| Everythingamajig | 7 | un_set |
| My Undead Horde Awakens | 7 | archenemy |
| Nature Demands an Offering | 7 | archenemy |
| Polis the Planeshifter | 7 | un_set, unknown_event |
| The Harvester | 7 | hero |
| The Windy City | 7 | planechase |
| Airbending | 8 | playtest_card |
| Efteekay, Flame of the Kav | 8 | un_set, unknown_event |
| Lich's Duel Mastery | 8 | playtest_card |
| Push Your Luck | 8 | attraction, un_set |
| Rod of Spanking | 8 | un_set |
| The Pleasant Taxer | 8 | un_set, unknown_event |
| Work a Double | 8 | contraption, un_set |
| Bursting Beebles | 9 | un_set |
| Celebr-8000 | 9 | un_set |
| Extremely Slow Zombie | 9 | un_set |
| Rat of God | 9 | un_set, unknown_event |
| Scavenger Hunt | 9 | attraction, sticker, un_set |
| Shy Town | 9 | planechase |
| The Pro Tour | 9 | planechase |
| Crow Scarer | 10 | un_set, unknown_event |
| Dance, Pathetic Marionette | 10 | archenemy |
| Every Dream a Nightmare | 10 | archenemy |
| Guild Pact | 10 | un_set, unknown_event |
| Horizon Boughs | 10 | planechase |
| Humming- | 10 | augment_host, un_set |
| Playable Delusionary Hydra | 10 | sticker_sheet |
| Pyromancy 101 | 10 | playtest_card |
| Samut's Training Grounds | 10 | planechase |
| Tezzeret, Betrayer of Flesh Emblem | 10 | emblem |
| The Dogronmaster | 10 | un_set, unknown_event |
| The Superlatorium | 10 | attraction, outside_game, un_set |
| Ulgrotha Charm | 10 | un_set, unknown_event |
| Wicked // Cursed | 10 | token_card |
| Yet Another Night in Vegas | 10 | un_set, unknown_event |
| Azorius Senate | 11 | playtest_card |
| Baldur's Gate Wilderness | 11 | dungeon |
| Bobby, Another Dwarf | 11 | un_set, unknown_event |
| Claire D'Loon, Joy Sculptor | 11 | un_set |
| Counterargument | 11 | playtest_card |
| Cult of Rakdos | 11 | playtest_card |
| Fearless | 11 | playtest_card |
| Notorious Sliver War | 11 | sticker_sheet |
| The Juzam Master | 11 | un_set, unknown_event |
| The Secret Lair | 11 | secret_word |
| TL;DR | 11 | playtest_card |

### needs-copy-or-control (30)

| Card | Batch | Reason |
| --- | ---: | --- |
| Aura Graft | 2 | control change |
| Mindlink Mech | 2 | copy effect/token |
| Mirror Universe Intrusion | 2 | copy effect/token |
| Saheeli's Artistry | 2 | copy effect/token |
| Sauron, the Lidless Eye | 2 | control change |
| Chamber of Manipulation | 3 | control change |
| Hot Pursuit | 3 | control change |
| Minion Reflector | 3 | copy effect/token |
| Cogwork Assembler | 4 | copy effect/token |
| Eye of the Storm | 4 | copy effect/token |
| Uldaros Theorix | 4 | copy effect/token |
| Chain of Plasma | 5 | copy effect/token |
| Cytoplast Manipulator | 5 | control change |
| Mirrorweave | 5 | copy effect/token |
| New Blood | 5 | control change |
| Tamiyo, Compleated Sage | 5 | copy effect/token |
| Karok Wrangler | 6 | copy effect/token |
| Zaffai, Thunder Conductor | 6 | copy effect/token |
| The Mycosynth Gardens | 7 | copy effect/token |
| Unwilling Recruit | 7 | control change |
| Donate | 8 | control change |
| Verrak, Warped Sengir | 8 | copy effect/token |
| Endless Evil | 9 | copy effect/token |
| Goatnap | 10 | control change |
| Nicol Bolas, Planeswalker | 10 | control change |
| Twilight Diviner | 10 | copy effect/token |
| Abstruse Archaic | 11 | copy effect/token |
| Espers to Magicite | 11 | copy effect/token |
| Nexus of Becoming | 11 | copy effect/token |
| Slave of Bolas | 11 | control change |

### needs-modal (29)

| Card | Batch | Reason |
| --- | ---: | --- |
| Jeska's Will | 1 | modal/voting choice |
| Return of the Wildspeaker | 1 | modal/voting choice |
| Road of Return | 2 | modal/voting choice |
| Dawnbringer Cleric | 3 | modal/voting choice |
| Dr. Leonard "Bones" McCoy | 3 | modal/voting choice |
| Eldrazi Confluence | 3 | modal/voting choice |
| Kykar, Zephyr Awakener | 3 | modal/voting choice |
| Unfortunate Accident | 3 | modal/voting choice |
| Doomsday Confluence | 4 | modal/voting choice |
| Taster of Wares | 4 | modal/voting choice |
| Astarion, the Decadent | 6 | modal/voting choice |
| Decoy Ploy | 6 | modal/voting choice |
| Wail of the Forgotten | 6 | modal/voting choice |
| Consuming Sinkhole | 7 | modal/voting choice |
| Drill Too Deep | 7 | modal/voting choice |
| Magister of Worth | 7 | modal/voting choice |
| Party Thrasher | 7 | modal/voting choice |
| Amazing Acrobatics | 8 | modal/voting choice |
| Kargan Intimidator | 8 | modal/voting choice |
| Ready to Rumble | 8 | modal/voting choice |
| Bejeweled Warg | 9 | modal/voting choice |
| Irreverent Revelers | 9 | modal/voting choice |
| Rankle's Prank | 9 | modal/voting choice |
| Círdan the Shipwright | 10 | modal/voting choice |
| Fangkeeper's Familiar | 10 | modal/voting choice |
| Kill! Maim! Burn! | 10 | modal/voting choice |
| Arbalest Engineers | 11 | modal/voting choice |
| Summon: Magus Sisters | 11 | modal/voting choice |
| Trusty Retriever | 11 | modal/voting choice |

### needs-multiface (25)

| Card | Batch | Reason |
| --- | ---: | --- |
| Bala Ged Recovery // Bala Ged Sanctuary | 1 | two_faces |
| Birgi, God of Storytelling // Harnfel, Horn of Bounty | 1 | two_faces |
| Etali, Primal Conqueror // Etali, Primal Sickness | 1 | two_faces, transform |
| Adventurous Eater // Have a Bite | 4 | two_faces |
| Kadena's Silencer | 4 | alternate_state, face_down |
| Gollum, Silent Slinker // Meager Meal | 5 | two_faces, adventure |
| Goring Warplow | 5 | alternate_state, prototype |
| Phyrexian Dragon Engine | 5 | alternate_state, meld |
| Sultai Emissary | 5 | alternate_state, face_down |
| Ulvenwald Captive // Ulvenwald Abomination | 5 | two_faces, transform |
| Azusa's Many Journeys // Likeness of the Seeker | 6 | two_faces, saga, transform |
| Witch Enchanter // Witch-Blessed Meadow | 6 | two_faces |
| Breaking // Entering | 7 | two_faces |
| Heaven // Earth | 7 | two_faces |
| Maelstrom Artisan // Rocket Volley | 7 | two_faces |
| The Emperor of Palamecia // The Lord Master of Hell | 7 | two_faces, transform |
| Fang, Fearless l'Cie | 8 | alternate_state, meld |
| Twice Upon a Time // Unlikely Meeting | 8 | two_faces, adventure |
| Boltbender | 9 | alternate_state, face_down |
| Faerie Guidemother // Gift of the Fae | 9 | two_faces, adventure |
| Fell the Profane // Fell Mire | 9 | two_faces |
| Phyrexian Awakening | 9 | transform |
| Segmented Krotiq | 9 | alternate_state, face_down |
| Westvale Abbey // Ormendahl, Profane Prince | 9 | two_faces, transform |
| Beluna Grandsquall // Seek Thrills | 10 | two_faces, adventure |

### Special mechanics inside other categories

- **Energy counters** (4): Nissa, Worldsoul Speaker, Live Fast, Consulate Surveillance, Aetherstorm Roc.
- **Poison / infect / toxic** (5): Vivisection Evangelist, Contagious Nim, Plague Stinger, Vraska, Betrayal's Sting, Skrelv's Hive.
- **Experience counters** (1): Meren of Clan Nel Toth.
- **Rad counters** (1): Infesting Radroach.
- **Saga / lore counters** (3): Long List of the Ents, Summon: Primal Odin, Nightmares and Daydreams.
- **Dungeons / venture** (1): Dungeon Delver.
- **Extra turns / extra combats** (10): Karlach, Fury of Avernus, Moraug, Fury of Akoum, Scourge of the Throne, Bloodthirster, Port Razer, Anzrag, the Quake-Mole, Gerrard's Hourglass Pendant, World at War, Zariel, Archduke of Avernus, Finest Hour.
- **Text change** (1): Alter Reality.

## First implementation tranche

The tranche is the set of cards in the simple categories whose entire `primitives` list is in a deliberately small base vocabulary: land/mana handling, vanilla/keyword creatures, one-shot draw/life/damage/destroy/exile/bounce/token/tutor/mill/scry effects, a single ETB, and simple activated abilities. It excludes every card needing counters, layers/continuous effects, a general trigger engine, targeting-legality machinery, modal choices, copies/control, alternate casting, multi-face support, or exotic objects.

| Category | Tranche cards |
| --- | ---: |
| `vanilla` | 11 |
| `french-vanilla` | 16 |
| `simple-mana` | 35 |
| `simple-spell` | 48 |
| `simple-etb` | 42 |
| `simple-activated` | 43 |
| **Total** | **195** |

Example tranche cards (30 of 195): Sol Ring, Arcane Signet, Gruul Signet, Talisman of Impulse, Fellwar Stone, Llanowar Elves, Elvish Mystic, Fyndhorn Elves, Birds of Paradise, Bloom Tender, Sakura-Tribe Elder, Wood Elves, Nature's Lore, Three Visits, Farseek, Rampant Growth, Cultivate, Kodama's Reach, Skyshroud Claim, Shamanic Revelation, Worldly Tutor, Command Tower, Rootbound Crag, Rockfall Vale, Spire Garden, Wooded Foothills, Karplusan Forest, Fire-Lit Thicket, Copperline Gorge, Commercial District.

A sensible second step is the subset of `needs-targeting` cards with one simple target and one effect (damage, destroy, exile, bounce, pump): this adds a shared target/legality resolver without needing counters, layers, or a general trigger engine.

## Method and limitations

- Every Oracle text was read from the catalog by `scryfall_id`; ids and names were copied from the ledger/catalog. No Oracle text was invented.
- The engine baseline is `src/game/mod.rs`: basic-land mana, vanilla creatures, stack/priority/all-pass resolution, and per-seat views. Categories are therefore relative to that tiny core, not to the richer tabletop helper under `resources/js`.
- Classification is rule-based over Oracle text, type line, set code, and keywords, with category precedence documented above. It is an audit aid, not a verification: a card can need more than the category name suggests, and the `primitives` column is the authoritative per-card requirement list.
- Audit notes were read for the primitive vocabulary and edge cases. Batches 1–4 have no slice notes in this tree, so their classifications rely on Oracle text and the README.
- The ledger changed during the run (24 snapshot rows were promoted to `implemented` by other workers); see Coverage.
