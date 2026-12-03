# Batch 12, slice 08 — rules audit (data rows 1171–1180)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1171–1180 excluding
  the header (batch 12, slice 8). Data row N is CSV line N+1. Exactly these ten rows,
  no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set and keywords were read from that table by
  `scryfall_id`. Every `scryfall_id` below is reproduced verbatim from the CSV/catalog
  row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target and timing
  gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` does not imply it
  is supported. No row is promoted by this file.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1171 | 12 | Avatar of Growth | `f524a232-7158-4f85-880e-fede2f9d35d1` | GNT 5, mythic |
| 1172 | 12 | Sab-Sunen, Luxa Embodied | `2ef555b1-666d-4386-8983-0e88f9b6cdec` | DFT 221, mythic |
| 1173 | 12 | Acquisitions Expert | `281336c7-ca7c-4c91-bdfb-d253a965cb7c` | ZNR 89, uncommon |
| 1174 | 12 | Squirrel-Powered Scheme | `f6f735f1-2528-424d-8454-e94746a2b58f` | UST 70, uncommon |
| 1175 | 12 | Ill-Tempered Cyclops | `7590def9-1b7d-4dae-845b-d544752360eb` | CN2 166, common |
| 1176 | 12 | Chief Montgomery Scott | `9e26096a-88a1-4086-9fa7-7be932b2885c` | TRC 88, rare |
| 1177 | 12 | Mirkwood Spider | `ad961ba1-c74f-4a44-87fe-b30e2b63e378` | LTR 178, common |
| 1178 | 12 | Torch Gauntlet | `dfcf9a88-c5f8-4c26-a2ee-d2827e9a31d8` | KLD 237, common |
| 1179 | 12 | Ghost of Ramirez DePietro | `15e649e1-dcb3-41d9-8055-cf3c98e25b1e` | LCC 157, uncommon |
| 1180 | 12 | Desecrated Tomb | `458ce930-c100-4ef5-b75a-a18051282f8c` | M19 230, rare |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has **no** fields for layout, per-face data, counters (typed or total),
  zone-change provenance, the "monstrous" status, the "Spacecraft" card type, token
  definitions, mana-pool/cost-modifier state, party membership, die-roll state,
  attachment state, blocking state or attack targets.
- **Squirrel-Powered Scheme** is an **Unstable** silver-bordered card. Die rolling and
  "increase the result of each die you roll" are not Comprehensive Rules mechanics; they
  are defined by the Unstable rules and card reminder text. The catalog `keywords`
  column is empty and there is no die-roll data anywhere in the catalog. A
  format-legality flag may keep the card out of ordinary games, but if it is dealt into
  a game the die-roll rules above still apply. A silent no-op is a rules bug.
- **Chief Montgomery Scott** is from **Star Trek Commander** and refers to **Spacecraft**
  cards. The catalog has only `type_line`; there is no Spacecraft type/subtype flag and
  no per-set data. "Strange new worlds" is an **ability word** recorded in `keywords`;
  it has no rules meaning and must not be treated as a keyword ability.
- **Avatar of Growth** is a **Game Night** multiplayer card. "This spell costs {1} less
  to cast for each opponent you have" depends on the number of opponents, so the same
  printed cost is different in a duel, a three-player game and a four-player game. The
  engine must compute it from the live player count, not from the card text alone.
- **Ghost of Ramirez DePietro** has **Partner**, a deck-construction rule, and its
  trigger depends on **turn-scoped graveyard provenance** ("discarded or put there from
  a library this turn"). The catalog records neither the provenance nor the command-zone
  arrangement.
- **Acquisitions Expert** uses the **party** mechanic (a derived, max-matching query
  over Cleric/Rogue/Warrior/Wizard) and a reveal-from-hand plus discard choice. None of
  that exists in the catalog or the current rules layers.
- **Ill-Tempered Cyclops** uses **Monstrosity** and the **monstrous** status. Neither is
  a catalog column; `keywords` merely lists the word.
- **Torch Gauntlet** is the first Equipment in this slice whose rules text is a P/T
  bonus. The existing `equipment.ts` explicitly does not model `+N/+M`; it prices the
  Equip ability only.
- **Desecrated Tomb** creates a **1/1 black Bat creature token with flying**. The
  existing `buildTokenCard` can build only a Treasure and a white 1/1 Spirit Soldier, so
  the token cannot be produced correctly today.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
"Existing" means reusable, "Partial" means a card- or seat-specific approximation,
"Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, hybrid pairs and
    phyrexian symbols. It accepts an `extraGeneric` addend (commander tax) but has no
    **cost-reduction** input and no general cost-modifier pipeline. `getManaCostTotal`
    sums the parsed cost.
  - `canPayMana`/`spendMana`/`trySpendMana` spend colorless `C` first for generic and
    require `pool[color]` for a colored pip. They cannot pay a life alternative, an
    additional cost, or an X, and they do not apply a "costs {N} less" reduction.
  - `cardHasKeyword` is a text/keyword-column matcher; it can detect `Trample`,
    `Reach`, `Indestructible`, `Deathtouch`, `Partner`, `Equip` and the word
    `Monstrosity`, but it does not enforce any of them. It also does not know that
    changeling grants every creature type.
  - `isInstantSpeed` classifies instants and cards with Flash. `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTreasure` are classifiers only.
  - `getEffectiveCreaturePower(card, counters)` adds **one numeric** `counters` field.
    There is no typed counter store, so +1/+1, −1/−1, charge, loyalty, poison and other
    counters cannot coexist unambiguously. The table layer likewise keeps one numeric
    `counters` per permanent and reuses it as loyalty for planeswalkers.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (vigilance-aware) exist.
    `canCreatureAttack` checks tapped/summoning sickness only; it has no
    "can't attack unless ..." hook and no parity check.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`. It does not know "beginning of your first main
    phase", attack triggers, dies triggers, combat-damage triggers, graveyard-leave
    triggers or intervening conditions.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat
    `damage`, a flat `destroy_or_exile_target`, and `counter_spell`. It is zone-,
    trigger-, target- and mode-blind, has no player targets, no "any target", no
    per-mode targets, no discard, no counter placement and no die roll.
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only destroy/exile/bounce/damage against **permanents**. It has no player
    targets and no triggered/activated-ability targeting.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `equipment` prices an Equip cost (`parseEquipCost`, generic plus basic colored pips
    only), checks equip timing (`isEquipTimingLegal`: own turn, main1/main2, empty
    stack) and control/target legality (creature you control, shroud, hexproof), and
    models only "Equipped creature has <keyword>" grants for haste/shroud/hexproof. It
    deliberately does not model `+N/+M`, Auras, attaching through non-equip effects,
    protection, ward or layers.
  - `land-search` models a **single** basic-land or Forest search for one player and
    leaves the shuffle to the caller. It has no "each player", no "up to two", no
    simultaneous multi-land entry.
  - `trigger-stack` orders pending triggers APNAP but has no targets, intervening-if
    rechecks, ability/spell copies, delayed triggers, replacement effects or
    mana-ability stack exemption.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter
    and draw) with an explicit "no replacement effects" disclaimer.
  - `recursion-power` contains a narrow generic-only cost reduction (Goreclaw) and a
    narrow "until end of turn" pump/trample helper; both are card-name gated.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - A real LIFO `stack` array with `resolveTopOfStack`/`resolveAllStack`; the only
    triggered ability it can put on the stack is The Great Henge's. There is no general
    trigger emitter, no priority model and no trigger targets.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. Damage in `applyEffectsBatch` hits the first opponent,
    not a player target. `proliferate` only increments the single numeric `counters`
    field on permanents where `counters > 0`; it cannot proliferate players, poison,
    loyalty or multiple counter kinds.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier; a Bat token
    would come out white, without flying, with type `Token Creature — Bat`.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early
    in `strictRules`. There is no loyalty-ability timing gate, no once-per-turn gate,
    no counter-type store and no planeswalker SBA.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent.
    There is **no declared-blocker state**, no blocking-creature identity, no
    planeswalker/battle attack target, no blocking restriction hook, no first-strike
    damage step and no trample enforcement. `equippedMap`/`cleanEquippedMap` track
    Equipment attachment only as equip-uid → target-uid pairs.
  - There is a cosmetic d20 button (`d20Value`, `rollingDice`, `setD20Value`) that logs
    a number; it is not a die-roll event, has no replacement/modifier hook and is not
    shared with the bot.
  - No layer system, no continuous-effect objects, no "until end of turn" duration, no
    Aura model, no typed counters, no cost-reduction pipeline, no party, no
    monstrosity/monstrous flag, no graveyard provenance, no "differently named lands"
    query, no Spacecraft predicate and no modal-spell selection.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, `BotPermanent` with one numeric
    `counters` field, a simplified combat model with `lifelink` on `IncomingAttacker`
    and a `hasKeyword(..., 'deathtouch')` check for blockers, plus narrow custom events
    (`damage_you`, `remove_your_permanent`). Blocking is a heuristic (`defendAgainst`)
    with no blocking-creature identity retained. No stack, no priority, no
    triggered-ability machinery, no typed counters, no token creation, no attachments,
    no cost reduction, no party, no die roll, no graveyard provenance, no
    legendary/Spacecraft query, no two-commander support.
- `src/game/mod.rs` (the new Rust engine)
  - Experimental and disconnected from tables/UI. `CardDefinition` supports only
    `BasicLand` and `VanillaCreature`; anything else is `Unsupported` and rejected.
    `Command` is limited to `PlayLand`, `TapLand`, `CastCreature`, `PassPriority`. It
    has no triggered abilities, targets, counters, combat, layers or tokens. All ten
    cards in this slice would arrive as `Unsupported` there.

## Slice-level missing primitives (shared by both seats)

- **Typed counter store.** One counter collection per permanent/player with counter
  kinds (`+1/+1`, `−1/−1`, charge, loyalty, poison, etc.) and counts. Needed by
  Sab-Sunen (parity over **all** counters), Ill-Tempered Cyclops (+1/+1 counters and a
  monstrous flag) and Chief Montgomery Scott (charge counters). The single numeric
  `counters` field cannot represent any of these, and any bot-side arithmetic on it is
  a parity bug.
- **Status flags not derived from characteristics.** "Monstrous" (Cyclops), "is a
  Spacecraft" (Chief), "discarded this turn"/"put here from a library this turn"
  (Ghost), and "attached/equipped" (Torch Gauntlet). None is a copiable value and none
  can be inferred from the card text at resolution.
- **Continuous-effect / layer system.** Source, affected objects, layer, duration,
  timestamp and dependency handling, recomputed when control, types, attachments or the
  battlefield change. Needed by Torch Gauntlet (layer 7c `+2/+0`), Mirkwood Spider
  (layer 6 deathtouch until end of turn) and Sab-Sunen/Cyclops keywords.
- **Triggered-ability engine with events, targets and conditions.** ETB, attack,
  combat-damage-to-player, beginning of first main phase, and graveyard-leave events;
  per-event batching; target legality per target; up-to-one/up-to-two targets;
  intervening conditions; source-liveness rules. Needed by every non-vanilla card in
  this slice.
- **Zone-change / event bus with provenance.** Battlefield→graveyard ("dies"),
  graveyard→elsewhere (with the card's type in the graveyard), and turn-stamped
  provenance (`discarded`, `put from a library`) that survives while the card remains in
  the graveyard. Needed by Ghost of Ramirez DePietro and Desecrated Tomb.
- **Cost-modification pipeline.** A general "this spell costs {N} less" reduction with
  the reduction order relative to additional costs, taxes and other reductions, plus a
  live opponent count. Needed by Avatar of Growth. `parseManaCostDetailed`'s
  `extraGeneric` is not a substitute.
- **Party query.** Max-matching of distinct creatures to the Cleric/Rogue/Warrior/Wizard
  roles (one role per creature, one creature per role, changelings can fill any one,
  tokens count) with a value from 0 to 4. Needed by Acquisitions Expert.
- **Die-roll subsystem.** A first-class die-roll event with sides, a numeric result, a
  replacement/modifier pipeline and a per-player static-effect check. Needed by
  Squirrel-Powered Scheme.
- **Multi-card library search for every player.** "Each player searches their own
  library for up to two basic land cards, puts them onto the battlefield, then
  shuffles", with per-player private choices, simultaneous multi-land entry and
  shuffle-even-on-failure. Needed by Avatar of Growth. `land-search` handles one player
  and one card.
- **Put-from-hand onto the battlefield (not cast).** An effect that moves a chosen
  card from hand to the battlefield without paying its mana cost or applying cast
  timing/triggers, plus an entry-with-additional-counters replacement. Needed by Chief
  Montgomery Scott.
- **Token factory with full token definitions.** Name, colors, types/subtypes, P/T,
  keywords and token-ness supplied per token, not a two-template builder. Needed by
  Desecrated Tomb's black flying Bat.
- **Combat model.** Declared attackers and blockers, blocking identity, blocking
  restrictions (e.g., "can't be blocked by creatures with toughness 3 or greater"),
  deathtouch and trample enforcement, real attack targets (player/planeswalker/battle),
  and damage assignment. Needed by Avatar of Growth, Sab-Sunen, Ill-Tempered Cyclops,
  Mirkwood Spider, Torch Gauntlet and Ghost of Ramirez DePietro.
- **Legendary/type queries and the legend rule.** "Legendary creature you control"
  (Mirkwood Spider), "differently named lands you control" (Chief), Spacecraft
  (Chief), and the legend rule for Sab-Sunen, Chief and Ghost.

---

## 1171. Avatar of Growth

- **scryfall_id:** `f524a232-7158-4f85-880e-fede2f9d35d1`
- **Name:** Avatar of Growth (GNT 5, mythic; Game Night)
- **Cost / CMC:** `{4}{G}{G}` / 6
- **Type line:** Creature — Elemental Avatar
- **Colors / identity:** green / `G`
- **P/T:** 4/4
- **Keywords (catalog):** Trample
- **Oracle text:**

  > This spell costs {1} less to cast for each opponent you have.
  > Trample
  > When this creature enters, each player searches their library for up to two basic land cards, puts them onto the battlefield, then shuffles.

### What must be implemented

1. **Cost reduction while casting.** The spell has a static self-reduction: it costs
   `{1}` less for each opponent its caster has. Compute the number of opponents at the
   time the cost is determined (the caster's opposing players still in the game; an
   eliminated player is no longer an opponent). Reduce the **generic** portion only;
   colored pips are never reduced and the generic reduction floors at zero.
   - In a two-player game there is one opponent, so the cost is `{3}{G}{G}`.
   - In a three-player game it is `{2}{G}{G}`; in a four-player game `{1}{G}{G}`; with
     four or more opponents the generic portion reaches `{0}` and no further reduction
     applies.
   - The reduction must combine in the standard cost order with additional costs,
     commander tax (if it were a commander) and other reductions/increases. The engine
     needs a general cost pipeline; a hard-coded "one opponent" rule is wrong in
     multiplayer.
2. **Trample.** Layer 6 keyword, enforced by combat damage assignment: assign lethal
   damage to each blocker first, then excess to the player/planeswalker/battle being
   attacked. Requires a real blocking model; a text flag is not enough.
3. **ETB trigger from every entry path.** It triggers on cast, reanimation, blink, token
   copy and any other entry, and goes on the stack after entry. It does not trigger on
   entering a non-battlefield zone.
4. **"Each player" search.** On resolution, **every player**, including the trigger's
   controller, searches **their own** library for **up to two** basic land cards. Each
   player makes their own private choice; "up to two" means 0, 1 or 2 and may be
   declined even when basic lands are available.
   - "Basic land card" means a card with the Basic supertype and the Land type (basic
     snow lands and Wastes qualify; a nonbasic land with a basic land type, such as a
     dual land with the Forest subtype, does not).
   - Each player puts the chosen lands onto the battlefield **untapped**, then shuffles.
     Shuffle even if zero cards were found.
   - The lands enter as a group per player; multiple simultaneous land entries produce
     one landfall trigger per land. They are put onto the battlefield, not cast, so no
     cast triggers occur but enter-the-battlefield triggers do.
   - The searches are performed in turn order (APNAP). The effect does not target, so
     hexproof/shroud/protection and player hexproof are irrelevant.
5. **Control and source liveness.** If Avatar of Growth enters under another player's
   control, that player controls the trigger and each player still searches their own
   library. If Avatar leaves the battlefield before the trigger resolves, the trigger
   still resolves and every player still searches.
6. **Token/copy entries.** A token copy of Avatar of Growth triggers the same ability;
   the token's controller controls the trigger and every player searches.

### Choices the seats must expose (H / B)

- **H:** whether to cast it (given the opponent count and the cost); for the human's own
  library, which 0–2 basic lands to find (if any). When another player's Avatar triggers,
  the human chooses their own search.
- **B:** must compute the same opponent count and the same reduced cost, and must use the
  same optional up-to-two basic-land search for its own library. The bot must not
  auto-fetch a fixed pair, must not skip the shuffle, must not search another player's
  library and must not choose the human's lands for them.
- A bot-only "costs one less" or "always fetch two" rule is a parity bug.

### Edge cases

- Opponent count changes during the game (a player is eliminated): the reduction uses
  the live count at casting, not the printed text or a fixed game size.
- Cost reduction larger than the generic portion: the excess does nothing; `{G}{G}` is
  still owed.
- The spell is countered: no entry, no ETB; any life/mana spent is still spent.
- The Avatar enters from a graveyard or exile, is blinked, or is a token copy: the ETB
  triggers every time.
- A player's library has zero or one basic land: find zero or one, then shuffle.
- A player has only nonbasic lands or nonbasic lands with basic land types: those are
  not legal finds; they may find zero.
- Two lands entering at once for one player: two landfall triggers, both lands
  untapped.
- The trigger is countered (e.g., Stifle): no searches.
- Avatar leaves before the trigger resolves: the searches still happen.
- Avatar enters under an opponent's control: that opponent controls the trigger; every
  player still searches their own library.
- A player's library is empty: searching an empty library is legal; they find nothing
  and shuffle (the draw-loss rule does not apply to searching).
- Replacement effects that change where a found land enters apply to that land; the
  default is the battlefield, untapped.
- Trample with multiple blockers: lethal to each in order, excess to the defending
  player/planeswalker/battle; deathtouch changes what "lethal" means.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` prices `{4}{G}{G}`; `cardHasKeyword` sees
  Trample; `parseCardEffects` tags the search as a single-player `tutor`; `land-search`
  handles one basic land for one player.
- **[new]** General cost-reduction pipeline with a live opponent count.
- **[new]** "Each player searches their own library for up to two" with private
  choices, simultaneous multi-land entry and shuffle.
- **[new]** Real blocking/trample damage assignment.
- **[new]** ETB trigger with a multi-player resolution and a control snapshot.

---

## 1172. Sab-Sunen, Luxa Embodied

- **scryfall_id:** `2ef555b1-666d-4386-8983-0e88f9b6cdec`
- **Name:** Sab-Sunen, Luxa Embodied (DFT 221, mythic; Aetherdrift)
- **Cost / CMC:** `{3}{G}{U}` / 5
- **Type line:** Legendary Creature — God
- **Colors / identity:** green and blue / `G,U`
- **P/T:** 6/6
- **Keywords (catalog):** Reach, Indestructible, Trample
- **Oracle text:**

  > Reach, trample, indestructible
  > Sab-Sunen can't attack or block unless it has an even number of counters on it. (Zero is even.)
  > At the beginning of your first main phase, put a +1/+1 counter on Sab-Sunen. Then if it has an odd number of counters on it, draw two cards.

### What must be implemented

1. **Keywords.** Reach (blocking), trample (damage assignment) and indestructible
   (destroy/damage state-based actions). Indestructible is not "can't be destroyed" as a
   text flag; the destroy and lethal-damage resolvers must consult it.
2. **Attack/block restriction.** Sab-Sunen can't be declared as an attacker or blocker
   unless the **total number of counters of every kind** on it is even. Zero is even.
   - The check is at declaration: during declare attackers/declare blockers. Once
     declared, later counter changes do not remove it from combat and do not make the
     declaration retroactively illegal.
   - This is an additional legality gate on top of tapped/summoning sickness. It must be
     part of `canCreatureAttack` (and the block-declaration check), not a cosmetic
     warning.
   - The count is of **counters**, not +1/+1 counters: +1/+1, −1/−1, charge, and any
     other counter kind each count as one counter. Two +1/+1 and two −1/−1 is four
     counters (even).
3. **Beginning-of-first-main-phase trigger.** At the beginning of **your** first main
   phase (the controller's precombat main phase), put one +1/+1 counter on Sab-Sunen.
   Then, if it has an **odd** number of counters, draw two cards.
   - The "then" check is made after the counter is placed and after any counter-placement
     replacement effects, using the resulting total number of counters of all kinds.
   - The counter is a real +1/+1 counter: it persists, can be proliferated, and is
     affected by counter-placement replacements and triggers.
   - "Your" is the controller of the permanent at the time the turn's first main phase
     begins. It triggers once per controller's turn.
   - The trigger triggers even if Sab-Sunen is tapped, summoning-sick or not currently a
     creature (the ability is on the permanent); it does not trigger if it has lost the
     ability.
   - Draw two is a normal draw: draw replacements apply; an empty library loses the game
     as a state-based action after the ability finishes resolving.
4. **Legend rule.** Sab-Sunen is legendary. If a player controls two legendary
   permanents named Sab-Sunen, that player chooses one to keep and the others go to the
   graveyard as a state-based action.
5. **Counter interactions.** Proliferate, counter doubling, "put two +1/+1 counters
   instead", counter removal and −1/−1 counters all change the parity and therefore the
   attack/block legality and the "then" draw. Counters are not copiable values.

### Choices the seats must expose (H / B)

- **H:** combat decisions based on the current parity (attack/block or hold back), and any
  choices from other effects that add or remove counters. The main-phase trigger itself
  has no optional choice.
- **B:** must compute parity from the **same typed-counter total**, must honor the
  attack/block restriction at declaration, and must use the same main-phase trigger and
  the same post-placement parity check. The bot must not assume it is always even, must
  not count only +1/+1 counters, and must not skip the draw.
- A bot-only "attacks anyway" or "always draws" shortcut is a parity bug.

### Edge cases

- Zero counters at the start of combat: it may attack/block (zero is even). The first
  main-phase trigger then makes it 1 (odd), draws two, and it can no longer attack that
  combat.
- One counter before the first main phase: the trigger makes it 2 (even), the "then"
  check fails, no draw, and it may attack that combat.
- Mixed counters: one +1/+1 and one −1/−1 is two counters (even) and may attack; the
  main-phase trigger adds a +1/+1, making three (odd) and drawing two.
- A counter-placement replacement puts two counters instead of one: the parity check
  uses the actual resulting total (0 → 2 is even, no draw).
- Counter placement is prevented: no counter; the "then" check uses the unchanged total.
- Proliferate before combat changes parity and may switch attack legality.
- The trigger is countered (Stifle): no counter, no draw.
- Sab-Sunen leaves the battlefield before the trigger resolves: no counter can be put
  and the "then" state cannot be evaluated; no draw.
- Sab-Sunen changes controller before the trigger resolves: the player who controlled it
  at trigger time puts the counter on the same permanent and draws; the counter stays on
  the permanent now controlled by the other player.
- It is not a creature at the trigger (e.g., a type-changing effect): the ability still
  triggers and a +1/+1 counter can be put on a noncreature permanent.
- It has lost all abilities: no trigger.
- Two copies/legend rule: the legend rule applies; the extra is put into the graveyard
  as a state-based action, not destroyed.
- Indestructible does not prevent the 0-loyalty/0-toughness/legend-rule state-based
  actions that are not destruction; it only prevents destroy and lethal damage.

### Shared primitives needed

- **[new]** Typed counter store with a total count across kinds.
- **[new]** Layer 6 keyword enforcement (reach, trample, indestructible).
- **[new]** Attack/block legality hook for "can't attack/block unless ...".
- **[new]** Beginning-of-first-main-phase trigger with a post-placement conditional.
- **[new]** Legend rule for legendary permanents.
- **[partial]** `cardHasKeyword` sees the keywords; `parseCardEffects` tags "draw two"
  but not the counter or the condition; `parsePhaseTriggers` does not know first main.

---

## 1173. Acquisitions Expert

- **scryfall_id:** `281336c7-ca7c-4c91-bdfb-d253a965cb7c`
- **Name:** Acquisitions Expert (ZNR 89, uncommon; Zendikar Rising)
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Human Rogue
- **Colors / identity:** black / `B`
- **P/T:** 1/2
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, target opponent reveals a number of cards from their hand equal to the number of creatures in your party. You choose one of those cards. That player discards that card. (Your party consists of up to one each of Cleric, Rogue, Warrior, and Wizard.)

### What must be implemented

1. **ETB trigger with a player target.** It triggers on any entry path and goes on the
   stack. It targets one opponent; the target is chosen when the trigger is put on the
   stack and rechecked on resolution. Player hexproof ("you have hexproof") makes an
   opponent an illegal target. The trigger is put on the stack even if the party size is
   zero (the target is still required).
2. **Party size.** Compute the number of creatures in the trigger controller's party:
   a maximum matching of distinct creatures they control to the roles Cleric, Rogue,
   Warrior and Wizard, at most one creature per role and at most one role per creature.
   - A creature with two party types (e.g., a Cleric Rogue) fills exactly one role, not
     both.
   - A changeling can fill any one role.
   - Token creatures count. The controller's other creatures, including Acquisitions
     Expert itself (a Rogue), count while on the battlefield.
   - The result is 0–4 and is computed at resolution, so it can shrink if a party
     creature leaves in response to the trigger. "Your" is the controller of the
     trigger.
3. **Reveal.** The target opponent reveals N cards from their hand, where N is the party
   size at resolution.
   - N = 0: the opponent reveals no cards; there is no card to choose and nothing is
     discarded.
   - The opponent chooses which cards to reveal (the effect does not say "at random");
     if their hand has fewer than N cards, they reveal their whole hand.
   - The reveal is private information to the ability's controller and the opponent, not
     to the whole table beyond what the rules require.
4. **Choose and discard.** The ability's controller chooses one of the revealed cards;
   the target opponent discards that card. The discard is from hand to graveyard and is a
   real discard (it feeds discard triggers and the "discarded this turn" provenance used
   by other cards). If nothing was revealed, no choice is made and no discard happens.
5. **No other effects.** The creature is a 1/2 Human Rogue; the trigger has no mana cost
   beyond casting the creature and no additional choices.

### Choices the seats must expose (H / B)

- **H:** which opponent to target; if the human is the triggering controller, which
  revealed card to discard; if the human is the targeted opponent, which cards to reveal.
- **B:** must use the same party computation, the same target legality, the same
  reveal-then-choose flow and the same discard. The bot must not reveal for the human,
  must not pick a random card to discard, must not discard when the party size is zero,
  and must not target an opponent with player hexproof.
- A bot-only "target the opponent with the most cards and take the best card" flow that
  skips the human's reveal choice is a parity bug.

### Edge cases

- Party size 0: the trigger still targets an opponent, reveals zero, and discards
  nothing.
- The target opponent has no cards: reveal zero, no discard.
- The target opponent has fewer cards than the party size: reveal all of them; the
  controller still chooses one.
- Party with overlapping types: a Cleric Rogue counts once; the maximum matching is used,
  not the sum of type occurrences.
- Party includes a changeling: it can fill any one role.
- Party creature leaves in response: the party size and the reveal count are computed at
  resolution and can drop.
- Acquisitions Expert is removed in response to its own trigger: its Rogue body no
  longer contributes to the party at resolution, but the trigger still resolves.
- The target becomes illegal (leaves the game, gains player hexproof): the trigger does
  not resolve.
- The trigger is countered: no reveal, no discard.
- The discarded card triggers the opponent's "whenever you discard" abilities; the
  controller of Acquisitions Expert does not discard.
- The discarded card's turn-stamped provenance must be recorded for other cards that
  care about cards discarded this turn.

### Shared primitives needed

- **[new]** Party max-matching query (four roles, one per creature).
- **[new]** Player-targeted triggered ability.
- **[new]** Reveal-from-hand choice, then controller-chosen discard.
- **[new]** Discard event with graveyard provenance.
- **[partial]** ETB trigger precedent in `battlefield-entries.ts` (The Great Henge only);
  `parseCardEffects` has no discard tag and no party tag.

---

## 1174. Squirrel-Powered Scheme

- **scryfall_id:** `f6f735f1-2528-424d-8454-e94746a2b58f`
- **Name:** Squirrel-Powered Scheme (UST 70, uncommon; Unstable)
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Enchantment
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Increase the result of each die you roll by 2.

### What must be implemented

1. **A static replacement effect on die rolls.** While Squirrel-Powered Scheme is on the
   battlefield under a player's control, each die that **that player** rolls has its
   result increased by 2. It is not a triggered ability and does not use the stack.
   - It applies to each die separately, including multiple dice rolled at once by one
     spell or ability.
   - It applies to every die the controller rolls, in any context: a spell, an activated
     or triggered ability, a cost, or a special action. It does not apply to dice rolled
     by other players.
   - Multiple copies each apply their own +2 (two copies is +4).
2. **Result, not face.** The effect increases the **result** of the roll. The result may
   exceed the die's highest face: a six-sided die can produce a result of 8. It does not
   reroll, add dice or change the die's sides.
   - Any effect that compares the result (for example "if the result is 6 or higher")
     uses the increased number.
   - The engine must distinguish the physical face from the result. Any "natural N"
     check must be defined explicitly. The card modifies the result; it must not be
     applied after a face-based check, and it must not be silently ignored for
     result-based checks.
3. **Control.** "You" is the controller of the enchantment, not the player who owns the
   spell or ability that caused the roll. If control changes, future rolls by the new
   controller get +2. A roll is modified as it happens; if the enchantment is not on the
   battlefield under that player's control at that moment, no bonus.
4. **Ordering with other roll modifiers.** The die-roll subsystem needs a replacement/
   modifier order (increase by 2, double the result, "instead roll...", etc.). The
   order must be defined once and shared; two modifiers may not be applied in seat-
   specific orders.
5. **Non-numeric dice.** A die with non-numeric results (for example a planar die) has no
   numeric result to increase; the die-roll subsystem must define this explicitly rather
   than crashing or coercing a symbol to a number. Silver-bordered edge case.
6. **Format note.** Unstable is a silver-bordered set. If the table excludes it, the
   exclusion must be an explicit format-legality decision, not a silent no-op. If the
   card is in a game, the dice rules above apply.

### Choices the seats must expose (H / B)

- **H:** whether to roll (when an effect offers a roll), what to do with the result, and
  any choices the roll's source provides. The +2 itself is automatic.
- **B:** must use the same die-roll event and the same +2 modifier. The bot must not
  hardcode "+2 to whatever I roll" outside a real roller, must not reroll to get a
  better result, and must not apply the bonus to an opponent's roll.
- A bot-only flat bonus without a die-roll event is a parity bug and hides the missing
  subsystem.

### Edge cases

- Two copies: +4 to each die.
- One effect rolls two dice: +2 to each die's result, then the effect's comparison or
  selection applies to the modified results.
- d6 result 6 becomes 8; a "6 or higher" check is true; an "exactly 6" check is false
  because the result is 8.
- A roll is replaced by a fixed number ("instead of rolling, use 4"): no die was rolled,
  so no bonus.
- A roll is prevented/skipped: no bonus.
- The controller rolls during an opponent's turn: the bonus applies (it is not tied to
  whose turn it is).
- An opponent rolls: no bonus from this player's enchantment.
- The enchantment leaves the battlefield before a roll: no bonus for later rolls.
- The enchantment leaves after a roll but before the result is used: the result is
  already modified and stays modified.
- A die with non-numeric results: define no numeric increase.
- Simultaneous dice from one instruction: each is increased individually.

### Shared primitives needed

- **[new]** First-class die-roll event with sides, face, numeric result and result
  consumers.
- **[new]** Replacement/modifier pipeline for die rolls with a defined order and a
  per-player static-effect check.
- **[new]** Explicit pre-modifier "face" versus post-modifier "result" distinction.
- **[partial]** A cosmetic d20 button in `Show.tsx` (`d20Value`) that logs a number; it
  is not a die-roll event, has no modifier hook and is not shared with the bot.

---

## 1175. Ill-Tempered Cyclops

- **scryfall_id:** `7590def9-1b7d-4dae-845b-d544752360eb`
- **Name:** Ill-Tempered Cyclops (CN2 166, common; Conspiracy: Take the Crown)
- **Cost / CMC:** `{3}{R}` / 4
- **Type line:** Creature — Cyclops
- **Colors / identity:** red / `R`
- **P/T:** 3/3
- **Keywords (catalog):** Trample, Monstrosity
- **Oracle text:**

  > Trample
  > {5}{R}: Monstrosity 3. (If this creature isn't monstrous, put three +1/+1 counters on it and it becomes monstrous.)

### What must be implemented

1. **Trample.** Layer 6 keyword enforced by combat damage assignment: lethal damage to
   blockers first, excess to the defending player/planeswalker/battle. Requires a real
   blocking model.
2. **Activated ability.** `{5}{R}: Monstrosity 3` is an activated ability. Pay `{5}{R}`
   on activation; it goes on the stack and can be responded to. It is not a mana ability.
   The card prints no sorcery-only restriction, so the controller may activate it
   whenever they have priority, including during combat and in response to other spells
   and abilities. The engine must not silently force sorcery timing; if its ability
   model is narrower, that model must be extended for this card rather than special-
   cased.
3. **Monstrosity keyword action.** On resolution, check whether this permanent is
   monstrous. If it is not, put three +1/+1 counters on it and it becomes monstrous. The
   check is a resolution-time condition on a status flag, not on the counters:
   - If it is already monstrous, the ability resolves and does nothing (no counters).
     The player may still have paid the cost to activate it.
   - The +1/+1 counters are real counters: they persist, can be proliferated, are
     affected by counter-placement replacements and trigger counter-placement triggers.
   - If more than one source grants monstrosity to the same permanent, they all check
     the same "monstrous" flag; only the first to resolve puts counters.
4. **Monstrous status.** The monstrous designation is a per-object status:
   - It persists even if all the +1/+1 counters are later removed.
   - It is not a copiable value. A copy of a monstrous creature is not monstrous, and a
     token copy does not inherit the flag.
   - Leaving the battlefield and returning makes a new object that is not monstrous.
   - Changing controller does not change the flag.
5. **Combat interactions.** The +1/+1 counters and trample apply to power/toughness and
   damage assignment immediately after the ability resolves. If it becomes monstrous
   before blockers, the larger body and trample are used that combat; if after damage,
   they do not retroactively change the damage already dealt.

### Choices the seats must expose (H / B)

- **H:** whether to activate, when (instant speed matters: after blockers, after a
  blocker is declared, in response to removal), and whether it is worth `{5}{R}`.
- **B:** must use the same activation timing, the same cost, the same "isn't monstrous"
  check and the same counter placement. The bot must not treat the ability as sorcery-
  only, must not put counters when already monstrous, and must not skip the +1/+1
  counters in its power/toughness calculations.
- A bot-only "becomes a 6/6" flag that ignores counters, replacements or the monstrous
  check is a parity bug.

### Edge cases

- Activate twice: the second activation is legal; it costs `{5}{R}` and resolves doing
  nothing because the creature is already monstrous.
- Activation is countered (Stifle): no counters, and the creature does not become
  monstrous, even though the cost was paid.
- The creature is destroyed in response: no counters and it never becomes monstrous.
  If it later returns, it is a new object and is not monstrous.
- Counters are removed later (e.g., −1/−1 or a counter-removal effect): the creature
  remains monstrous.
- Counter-doubling replacement: it gets six +1/+1 counters instead of three, and still
  becomes monstrous once.
- Proliferate the +1/+1 counters: allowed; it does not change the monstrous flag.
- A copy of the monstrous creature: not monstrous (the flag is not copiable); copying
  it and activating its own monstrosity works normally.
- Two monstrosity abilities resolve: the first sets the flag and counters; the second
  does nothing.
- Trample with deathtouch (if granted): assign at least 1 damage to each blocker as
  lethal and excess to the player/planeswalker/battle.
- It is blocked by multiple creatures: damage assignment order and lethal threshold
  apply; the engine needs declared blockers.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` prices `{3}{R}` and `{5}{R}`;
  `cardHasKeyword` sees Trample/Monstrosity; `canActivateTapAbility` is for `{T}`
  abilities, not this mana cost.
- **[new]** Activated-ability resolver with mana costs, stack use and the correct timing
  window.
- **[new]** Monstrosity keyword action and a per-object "monstrous" status flag.
- **[new]** Typed +1/+1 counters with replacements/triggers.
- **[new]** Real blocking/trample damage assignment.

---

## 1176. Chief Montgomery Scott

- **scryfall_id:** `9e26096a-88a1-4086-9fa7-7be932b2885c`
- **Name:** Chief Montgomery Scott (TRC 88, rare; Star Trek Commander)
- **Cost / CMC:** `{2}{G}{U}` / 4
- **Type line:** Legendary Creature — Human Artificer
- **Colors / identity:** green and blue / `G,U`
- **P/T:** 3/3
- **Keywords (catalog):** Strange new worlds (ability word)
- **Oracle text:**

  > Strange new worlds — {6}, {T}: You may put a creature or Spacecraft card from your hand onto the battlefield. It enters with X additional +1/+1 counters on it if it's a creature and X additional charge counters on it if it's a Spacecraft, where X is the number of differently named lands you control.

### What must be implemented

1. **"Strange new worlds" is an ability word.** It has no rules meaning. The actual
   ability is the activated ability `{6}, {T}: ...`. The catalog puts the phrase in
   `keywords`; that must not create a keyword ability, a cost reduction or a trigger.
2. **Activated ability.** Costs `{6}` mana and `{T}` (tap Chief). It uses the stack and
   can be responded to; it is not a mana ability. There is no printed sorcery-only
   restriction, so it can be activated whenever the controller has priority.
   - Summoning sickness applies to the `{T}` cost while Chief is a creature and lacks
     haste: it must have been under its controller's control since their most recent
     turn began, or have haste. `canActivateTapAbility` is the right gate once it is
     applied to non-mana `{T}` abilities.
   - If Chief is tapped or summoning-sick, the ability cannot be activated.
3. **Put a card from hand onto the battlefield, not cast.** On resolution, the controller
   may choose a **creature or Spacecraft card** in their hand and put it onto the
   battlefield. It is not cast: no mana cost is paid, no cast triggers occur, and
   type-based timing restrictions do not apply. Enter-the-battlefield triggers do fire,
   and the permanent is a new object.
   - The choice is optional ("may"); declining puts nothing onto the battlefield.
   - The chosen card must still be in hand at resolution. If it was discarded, exiled or
     otherwise moved in response, it is not a legal choice; choose another legal card or
     decline.
   - If Chief leaves the battlefield before resolution, the ability still resolves; the
     controller's hand and lands are still used.
4. **Type checks.** "Creature" and "Spacecraft" are card-type/subtype checks on the
   card in hand (use the front face for a modal double-faced card unless the rules for
   that layout say otherwise). The catalog has no Spacecraft flag, so the type line must
   be parsed as a real type test. A name heuristic is not acceptable. A card that is both
   a creature and a Spacecraft gets **both** counter sets, because the two sentences are
   independent.
5. **X = number of differently named lands you control.**
   - Count **distinct land names** among lands controlled by the ability's controller,
     not land types and not the number of lands. Two Forests are one differently named
     land; a Forest and a Breeding Pool are two.
   - Count at the moment the chosen permanent enters, as part of the entry replacement.
     The entering permanent is not yet on the battlefield, so it does not count itself.
   - X is fixed as the permanent enters. Later land changes do not retroactively change
     its counters.
6. **Entry with additional counters.** The permanent enters with X additional +1/+1
   counters if it is a creature and X additional charge counters if it is a Spacecraft.
   "Additional" means it stacks with any counters the card would enter with from its own
   abilities or other replacement effects. Counter-placement replacements apply. Charge
   counters are a typed counter kind.

### Choices the seats must expose (H / B)

- **H:** whether to activate; which creature or Spacecraft card (if any) to put onto the
  battlefield; nothing else is optional once the card is chosen.
- **B:** must use the same optional choice, the same type check, the same
  "differently named lands" count and the same counter placement. The bot must not
  auto-pick the largest creature, must not ignore Spacecraft cards, must not treat the
  card as cast (no mana, no cast triggers), and must not treat "Strange new worlds" as a
  keyword.
- A bot-only "put the best card and add counters" shortcut is a parity bug.

### Edge cases

- No creature or Spacecraft card in hand: the ability can still be activated and
  resolves doing nothing.
- The chosen card is discarded/exiled in response: it is no longer a legal choice;
  choose another or decline.
- X = 0 (no lands, or only nonland permanents): the permanent enters with no additional
  counters (but keeps any counters from its own abilities).
- Duplicate land names: count once.
- Different basic land names: each name counts once.
- Nonbasic lands: they are lands and count by name; "differently named" is not "basic".
- Lands that are also creatures (e.g., a land creature): they are lands you control and
  count by name.
- The put permanent is itself a land creature: X is counted before it enters, so it does
  not add itself.
- A creature-and-Spacecraft card: gets both X +1/+1 counters and X charge counters.
- The put permanent has its own "enters with a +1/+1 counter" ability: both apply; the X
  counters are additional.
- Counter-doubling replacement: the X counters can be doubled per replacement.
- Chief changes controller after activation: the ability's controller (the activator)
  still uses their own hand and lands; the effect does not switch to the new
  controller.
- Chief is destroyed/tapped after activation: tapping was already paid; destruction does
  not stop the resolution.
- Legend rule: Chief is legendary; two copies under one player, that player keeps one.
- The ability is countered: nothing is put onto the battlefield.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed` prices `{2}{G}{U}` and `{6}`;
  `canActivateTapAbility` is a starting point; `cardHasKeyword` would see "Strange new
  worlds" but must not give it rules meaning.
- **[new]** Activated ability with a `{T}` cost, summoning-sickness gate and priority
  timing.
- **[new]** Put-from-hand onto the battlefield without casting.
- **[new]** Spacecraft card-type predicate and a creature/Spacecraft type test in hand.
- **[new]** "Differently named lands you control" count.
- **[new]** Entry replacement adding typed +1/+1 and charge counters.
- **[new]** Legend rule.

---

## 1177. Mirkwood Spider

- **scryfall_id:** `ad961ba1-c74f-4a44-87fe-b30e2b63e378`
- **Name:** Mirkwood Spider (LTR 178, common; The Lord of the Rings: Tales of Middle-earth)
- **Cost / CMC:** `{G}` / 1
- **Type line:** Creature — Spider
- **Colors / identity:** green / `G`
- **P/T:** 1/1
- **Keywords (catalog):** Deathtouch
- **Oracle text:**

  > Deathtouch
  > Whenever this creature attacks, target legendary creature you control gains deathtouch until end of turn.

### What must be implemented

1. **Deathtouch.** A static keyword that must be enforced in damage assignment: any
   amount of damage from a source with deathtouch is lethal to a creature. This applies
   to combat damage and to noncombat damage from the creature. A 0-power deathtouch
   creature deals no damage and kills nothing.
2. **Attack trigger.** "Whenever this creature attacks" triggers when Mirkwood Spider is
   declared as an attacker during the declare attackers step. It does not trigger when it
   is put onto the battlefield attacking, and it does not trigger when it blocks. It
   triggers once per attack declaration; extra combat phases produce extra triggers. The
   trigger goes on the stack after attackers are declared.
3. **Target.** On triggering, choose one target **legendary creature you control**.
   - The target may be any legendary creature controlled by the attacking player,
     including one that is not attacking. Mirkwood Spider itself is not legendary, so it
     cannot target itself.
   - "Legendary" is the supertype and "creature" is the card type at the time of
     targeting. A legendary Vehicle that is not currently a creature is not a legal
     target; a legendary creature that is also another type is legal.
   - The target is chosen when the trigger is put on the stack. If no legal target
     exists at that time, the trigger is not put on the stack at all.
   - The target is rechecked on resolution. If it is illegal (left the battlefield,
     stopped being a creature or legendary, or changed controller), the ability does not
     resolve. It is a single-target ability, so there is no partial resolution.
4. **The grant.** The target gains deathtouch until end of turn.
   - It is a layer 6 ability grant with a duration, not a counter and not a permanent
     keyword. It ends at the cleanup step of the current turn.
   - If the target already has deathtouch, the grant is redundant but still exists.
   - The grant is tied to the target permanent; it does not move if the target changes
     controller (control is part of target legality at resolution, so a controller
     change makes the target illegal).
   - If the target loses all abilities after the grant (layer 6, timestamp order), the
     grant can be removed; the engine must apply layers, not a special case.
5. **Source liveness.** If Mirkwood Spider leaves the battlefield before the trigger
   resolves, the trigger still resolves and the target still gains deathtouch (the
   effect does not require the source).

### Choices the seats must expose (H / B)

- **H:** declare attackers; if the trigger has legal targets, choose which legendary
  creature to give deathtouch (often a larger attacker or a creature that will block).
- **B:** must use the same trigger, the same "legendary creature you control" target set
  and the same layer-6 grant. The bot must not target a nonlegendary creature, must not
  target itself, must not skip the trigger when a legal target exists, and must not
  apply deathtouch as a permanent keyword without a duration.
- A bot-only "give my biggest creature deathtouch" rule that ignores the legendary
  requirement is a parity bug.

### Edge cases

- No legendary creature you control: the trigger is not put on the stack; no effect.
- The target leaves in response: the ability does not resolve.
- The target stops being legendary or stops being a creature: illegal on resolution;
  no grant.
- The target changes controller: it is no longer "you control", so it is illegal on
  resolution; no grant.
- The target has shroud: shroud prevents targeting by any spell or ability, so it is not
  a legal target.
- The target has protection from green: Mirkwood Spider is green, so protection prevents
  targeting; not a legal target. Ward on your own creature does not trigger for your own
  ability (ward checks opponents' spells/abilities).
- The target already has deathtouch: redundant; the grant still exists until end of
  turn.
- Mirkwood Spider leaves before resolution: the target still gains deathtouch.
- The trigger is countered (Stifle): no grant.
- Extra combat phases: one trigger per attack declaration; multiple grants are
  redundant.
- Deathtouch plus trample (if granted): assign at least 1 damage to each blocker and
  excess to the player/planeswalker/battle; deathtouch changes the lethal threshold.
- Deathtouch on a 0-power creature: no damage, nothing dies.
- A copy of Mirkwood Spider attacks: its own trigger applies; it is a separate object.

### Shared primitives needed

- **[partial]** `cardHasKeyword` detects Deathtouch; the bot's `defendAgainst` already
  treats a blocker's deathtouch as lethal, but there is no attacker-side or granted-
  deathtouch enforcement.
- **[new]** Attack trigger with a target and target recheck.
- **[new]** Legendary-supertype + creature type query with control.
- **[new]** Layer 6 deathtouch grant with an until-end-of-turn duration.
- **[new]** Deathtouch enforcement in combat damage assignment.
- **[new]** Real blocking.

---

## 1178. Torch Gauntlet

- **scryfall_id:** `dfcf9a88-c5f8-4c26-a2ee-d2827e9a31d8`
- **Name:** Torch Gauntlet (KLD 237, common; Kaladesh)
- **Cost / CMC:** `{2}` / 2
- **Type line:** Artifact — Equipment
- **Colors / identity:** colorless / none
- **P/T:** none
- **Keywords (catalog):** Equip
- **Oracle text:**

  > Equipped creature gets +2/+0.
  > Equip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)

### What must be implemented

1. **Equipment and Equip.** Cast as an artifact (colorless, `{2}`). It enters the
   battlefield **unattached**. `Equip {2}` is an activated ability:
   - Cost `{2}`; target creature **you control**; attach Torch Gauntlet to it.
   - Equip only as a sorcery: the activator's turn, a main phase, empty stack, priority.
     `equipment.ts` already implements this timing and the cost.
   - Re-equipping to another creature moves the Equipment: it unattaches from the old
     creature and attaches to the new one. Only one creature can be equipped at a time.
   - Equip does not care about the target creature's summoning sickness; a creature that
     entered this turn can be equipped.
   - Shroud makes the target illegal; hexproof from an opponent makes it illegal for an
     opponent's equip; the Equipment's controller can target their own hexproof creature.
2. **Static +2/+0.** "Equipped creature gets +2/+0" is a continuous layer 7c P/T
   modification tied to the attachment:
   - It applies only while Torch Gauntlet is attached to that creature.
   - It is not a counter and cannot be proliferated; it does not trigger counter
     placement.
   - It raises power only. It does not raise toughness, so it cannot save a creature
     whose toughness is 0 or whose marked damage already equals its toughness.
   - Multiple Equipment bonuses stack; two Torch Gauntlets give +4/+0.
   - The bonus applies regardless of who controls the Equipment or the creature, and it
     ends immediately if the Equipment leaves the battlefield or becomes attached to
     something else.
3. **Attachment state and legality.** The engine needs a real attachment record, not a
   text flag.
   - If the equipped creature leaves the battlefield, Torch Gauntlet remains on the
     battlefield, becomes unattached, and can be equipped again.
   - If the equipped creature stops being a creature (for example, a type-changing
     effect turns it into a noncreature artifact), Torch Gauntlet becomes **unattached**
     as a state-based action and remains on the battlefield. This is different from an
     Aura, which would be put into the graveyard.
   - If the equipped creature gains protection from artifacts, Torch Gauntlet (a
     colorless artifact) becomes unattached as a state-based action and cannot be
     re-equipped to that creature.
   - If the Equipment is destroyed/exiled, the bonus ends immediately; marked damage is
     compared against the reduced toughness.
   - If the equipped creature phases out, the Equipment phases out with it; the bonus
     resumes when it phases in.
4. **Combat and damage.** The +2 power applies to combat damage, fight effects and any
   other damage the creature deals. The +0 toughness does not change lethal-damage
   thresholds or save the creature.

### Choices the seats must expose (H / B)

- **H:** when to cast and equip, which creature to equip (own creatures only), and
  whether to move it to a different creature.
- **B:** must use the same Equip cost, sorcery timing, control/target legality and
  layer-7c bonus. The bot must not apply the bonus as a counter, must not apply it
  globally to all creatures, must not equip an opponent's creature, and must not equip
  at instant speed.
- A bot-only "best creature gets +2/+0" static flag is a parity bug.

### Edge cases

- Equip at instant speed: illegal; equip is sorcery-speed only.
- Equip to a second creature: moves the Equipment; the first creature loses the bonus.
- Equipped creature dies: Torch Gauntlet stays on the battlefield, unattached, and can
  be re-equipped.
- Equipped creature stops being a creature: Torch Gauntlet becomes unattached but
  remains on the battlefield.
- Equipped creature gains protection from artifacts: Torch Gauntlet becomes unattached
  and cannot re-equip to it.
- Torch Gauntlet is destroyed: +2/+0 ends immediately; a creature with lethal damage
  marked and no other toughness bonus dies as a state-based action.
- Two Torch Gauntlets on one creature: +4/+0.
- Equipped creature has deathtouch: the +2 power matters for damage, and any nonzero
  damage is lethal.
- Equipped creature is a token: legal; if it leaves, the Equipment remains.
- Equipped creature is a Vehicle that is currently a creature: legal; if it stops being
  a creature, the Equipment unattaches.
- Equipped creature phases out: the Equipment phases out with it; no bonus until it
  phases in.
- Torch Gauntlet itself is a token copy: it is still an Equipment and works normally.
- Equip cost increases/reductions: apply the shared cost pipeline; the printed equip
  cost is `{2}`.

### Shared primitives needed

- **[existing]** `equipment.ts`: `parseEquipCost`, `getEquipmentProfile`,
  `isEquipTimingLegal`, `canPayEquipCost`, `getTargetLegality` and the control/shroud/
  hexproof checks; `Show.tsx` has an `equippedMap`/`cleanEquippedMap` pair.
- **[new]** Layer 7c `+2/+0` continuous effect tied to attachment.
- **[new]** Equipment attachment state-based action (unattach when the creature stops
  being a creature or gains protection from artifacts), distinct from Aura destruction.
- **[new]** P/T modification in combat and damage resolution for both seats.
- **[new]** Bot-side attachment model (the bot has none).

---

## 1179. Ghost of Ramirez DePietro

- **scryfall_id:** `15e649e1-dcb3-41d9-8055-cf3c98e25b1e`
- **Name:** Ghost of Ramirez DePietro (LCC 157, uncommon; The Lost Caverns of Ixalan Commander)
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Legendary Creature — Spirit Pirate
- **Colors / identity:** blue / `U`
- **P/T:** 2/3
- **Keywords (catalog):** Partner
- **Oracle text:**

  > Ghost of Ramirez DePietro can't be blocked by creatures with toughness 3 or greater.
  > Whenever Ghost of Ramirez DePietro deals combat damage to a player, choose up to one target card in a graveyard that was discarded or put there from a library this turn. Put that card into its owner's hand.
  > Partner (You can have two commanders if both have partner.)

### What must be implemented

1. **Evasion restriction.** "Can't be blocked by creatures with toughness 3 or greater"
   is a blocking restriction evaluated when blockers are declared:
   - A creature whose toughness is 3 or greater at declaration cannot be declared as a
     blocker for Ghost. A creature with toughness 2 or less can.
   - If a blocker's toughness changes after it is declared, it remains blocking; the
     restriction is not rechecked continuously.
   - This is not "unblockable": a small creature can still block. If every available
     blocker has toughness 3 or greater, Ghost is effectively unblocked, but the engine
     must model the reason, not a hard-coded unblockable flag.
   - Requires a real declared-blocker model with blocking-creature identity.
2. **Combat-damage-to-player trigger.** The ability triggers when Ghost deals **combat
   damage to a player**. It does not trigger for:
   - combat damage to a planeswalker or battle,
   - noncombat damage from any source,
   - damage that is prevented (no damage is dealt),
   - being blocked with no damage to the player.
   It triggers once per combat damage event; extra combat phases produce extra triggers.
   It goes on the stack after damage is dealt and can be responded to. If Ghost leaves
   the battlefield before the trigger resolves, the trigger still resolves.
3. **"Choose up to one target card in a graveyard."**
   - The target may be a card in **any** graveyard, including an opponent's.
   - "Up to one" means 0 or 1 target; the trigger can be put on the stack with no target
     and resolves doing nothing. If there is no legal target, it is still put on the
     stack with zero targets (unlike a mandatory one-target trigger).
   - The target is chosen when the trigger is put on the stack and rechecked on
     resolution. If it left the graveyard, it is illegal; if the only target is illegal,
     the ability does not resolve (no card is returned). With zero targets it simply
     resolves doing nothing.
4. **Provenance condition.** The card must have been **discarded this turn** or **put
   into that graveyard from a library this turn**.
   - "Discarded" means moved from hand to graveyard by a discard instruction (a cost or
     an effect). A card put from hand into a graveyard by a non-discard instruction is
     not "discarded".
   - "Put there from a library" covers milling and any other library→graveyard move this
     turn.
   - It does **not** cover cards destroyed/sacrificed from the battlefield, countered
     from the stack, put from exile, or put from hand by a non-discard effect.
   - The provenance is turn-scoped: the qualifying event must have happened during the
     current turn. It is not enough that the card is in the graveyard.
   - The engine must record, per card currently in a graveyard, the zone-change event and
     the turn, and whether that event was a discard or a library→graveyard move. If a
     card leaves and later re-enters a graveyard, the current entry is a new event; the
     engine must decide explicitly whether earlier this-turn provenance for the same
     physical card survives (the safe reading is to evaluate the current entry's event,
     and the rule must be written down once, not per seat).
5. **Return to owner's hand.** "Put that card into its owner's hand": the card goes to
   its **owner's** hand, not the trigger controller's. It is not a draw and does not
   trigger draw replacements. A token is not a card in a graveyard, so it cannot be
   targeted.
6. **Partner.** Partner is a deck-construction rule: a player may have two commanders if
   both have partner. The command zone/commander layer must support two commanders, each
   with its own commander tax and commander-damage tracking. Partner has no in-game
   triggered or static effect.
7. **Legendary.** Legend rule applies to Ghost and any other legendary permanent named
   Ghost of Ramirez DePietro.

### Choices the seats must expose (H / B)

- **H:** attack declarations; when the trigger fires, choose up to one legal card (or
  none); choose whether the best use is a card discarded/milled this turn.
- **B:** must use the same provenance set, the same "up to one" target choice and the
  same owner-return. The bot must not return a card destroyed this turn, must not ignore
  the "this turn" window, must not choose from a hand or library, and must not return
  the card to the wrong hand.
- A bot-only "return the best card from the graveyard" shortcut that bypasses provenance
  is a parity bug.

### Edge cases

- No legal target: the trigger is put on the stack with zero targets and does nothing.
- A card discarded by either player this turn: legal target (any graveyard).
- A card milled this turn: legal target.
- A card destroyed or sacrificed this turn: not legal.
- A card put from hand to graveyard by a non-discard effect: not legal.
- A card that was discarded this turn but has since left the graveyard: not a legal
  target (it is not in a graveyard) or, if it returned, evaluate the current entry.
- The target is exiled in response: illegal on resolution; no return.
- Ghost leaves before the trigger resolves: the trigger still resolves; the card is
  returned.
- Ghost deals combat damage to a planeswalker: no trigger.
- Ghost deals noncombat damage (e.g., a fight): no trigger.
- Damage is prevented: no combat damage dealt, no trigger.
- Multiple combat phases: one trigger per combat damage event.
- Ghost is blocked by a creature with toughness 2: legal block, damage happens; if Ghost
  survives and deals no damage to the player (blocked), no trigger unless trample
  (Ghost has none).
- A creature with toughness 3+ tries to block: illegal declaration; it cannot block.
- A blocker's toughness is 3+ only because of a temporary bonus: check at declaration;
  if it is 3+ then, it cannot block.
- The trigger is countered: no return.
- Partner: a two-commander deck with another partner; each commander has its own tax and
  damage; this is deck construction, not an in-game effect.
- Legend rule: two copies under one player; one is put into the graveyard as a
  state-based action.

### Shared primitives needed

- **[new]** Declared-blocker model with per-blocker identity and toughness-based blocking
  restrictions.
- **[new]** Combat-damage-to-player trigger.
- **[new]** Graveyard provenance with a turn stamp for "discarded" and "put from a
  library".
- **[new]** "Up to one target" with a legal zero-target mode and target recheck.
- **[new]** Put a card from a graveyard into its owner's hand.
- **[new]** Two-commander command zone / partner support.
- **[partial]** `cardHasKeyword` sees Partner; the bot has a graveyard array but records
  no provenance.

---

## 1180. Desecrated Tomb

- **scryfall_id:** `458ce930-c100-4ef5-b75a-a18051282f8c`
- **Name:** Desecrated Tomb (M19 230, rare; Core Set 2019)
- **Cost / CMC:** `{3}` / 3
- **Type line:** Artifact
- **Colors / identity:** colorless / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever one or more creature cards leave your graveyard, create a 1/1 black Bat creature token with flying.

### What must be implemented

1. **Graveyard-leave trigger with batching.** The ability triggers whenever **one or
   more** creature cards leave **your** graveyard.
   - "Leave your graveyard" means a card moves from that graveyard to any other zone:
     hand, library, battlefield (reanimation), exile, or another graveyard. It does not
     trigger when a card is put **into** your graveyard.
   - "One or more" batches a single event: if several cards leave simultaneously, the
     ability triggers **once**, not once per card. If cards leave in separate events,
     each event produces its own trigger.
   - At least one of the cards that left in the event must be a **creature card** at the
     time it was in the graveyard (use the card's types, not its Oracle text as a
     battlefield permanent). If only noncreature cards leave, no trigger.
   - "Your" is the controller of Desecrated Tomb at the time of the event. If it changes
     controller, later events use the new controller's graveyard; a trigger already on
     the stack is controlled by the player who controlled the source when it triggered.
2. **Event bus semantics.** The trigger is a zone-change trigger, not a dies trigger. It
   must be emitted by the shared graveyard event bus for both seats, with:
   - the source graveyard and its controller,
   - the set of cards that left in that event and their types in the graveyard,
   - the destination zone (not relevant to the trigger, but needed for other effects),
   - simultaneity (one trigger per event, not per card).
   The trigger goes on the stack after the event and can be responded to. If Desecrated
   Tomb has left the battlefield by the time the trigger would resolve, the trigger still
   resolves and creates the token; the source is not needed.
3. **Token.** Create a **1/1 black Bat creature token with flying**:
   - name Bat, color black, type Creature — Bat, power 1, toughness 1, flying.
   - It is a token, not a card. If it leaves the battlefield it ceases to exist.
   - It is created under the control of the trigger's controller.
   - The catalog and `buildTokenCard` cannot build this token correctly today; the engine
     needs a token definition object with all characteristics.
4. **No targets, no choices.** The ability has no targets and no optional choice. It is
   mandatory. Hexproof/shroud/protection are irrelevant.
5. **Artifact.** Desecrated Tomb is a colorless artifact; it is not a creature and has no
   P/T. It can be destroyed/exiled like any artifact; the trigger it already put on the
   stack still resolves.

### Choices the seats must expose (H / B)

- **H:** none for the trigger itself; the relevant choices are which graveyard cards to
  move with other effects (reanimate, exile, return to hand) and whether to keep the
  Tomb.
- **B:** must use the same graveyard event bus, the same one-trigger-per-event batching,
  the same creature-card type check and the same token definition. The bot must not
  create a token per card when several leave at once, must not miss reanimation, exile
  or hand/library returns, and must not create a wrong-colored or nonflying token.
- A bot-only "create a 1/1 white Spirit" or a per-card token is a parity bug.

### Edge cases

- One creature card leaves your graveyard: one Bat.
- Three creature cards leave simultaneously (e.g., mass exile): one Bat, not three.
- A creature card and a noncreature card leave simultaneously: one Bat (at least one
  creature card).
- Only noncreature cards leave: no trigger.
- Two separate leave events in the same turn: two triggers, two Bats.
- A creature card leaves your graveyard to your hand: trigger.
- A creature card is reanimated onto the battlefield: trigger.
- A creature card is exiled from your graveyard: trigger.
- A card leaves an opponent's graveyard: no trigger (wrong graveyard).
- A card is put into your graveyard: no trigger.
- A card that is both a creature and another type: it is a creature card; trigger.
- A token in your graveyard: tokens cease to exist when they leave the battlefield and
  do not become cards in a graveyard, so they cannot be the leaving card.
- The Tomb leaves the battlefield in the same event: it was on the battlefield at the
  event, so the trigger fires and resolves, creating the Bat.
- The Tomb changes controller before the trigger resolves: the trigger's controller is
  the player who controlled it when it triggered; the Bat is created under that player's
  control.
- The trigger is countered (Stifle): no token.
- Two Desecrated Tombs: each triggers for the same event; two Bats.
- A replacement effect exiles a card instead of putting it into the graveyard: it never
  entered the graveyard, so it did not leave it; no trigger from that event.
- A card leaves your graveyard during the resolution of a spell: the trigger waits until
  the spell finishes resolving.
- The Bat has flying: it can block/be blocked only by flying/reach creatures; it is
  black for color-based effects.

### Shared primitives needed

- **[new]** Graveyard-leave event bus with simultaneity batching and a graveyard-time
  type check.
- **[new]** Token definition object and token factory with name, colors, types, P/T and
  keywords (black flying Bat).
- **[new]** Trigger that resolves after its source has left the battlefield, with a
  control snapshot.
- **[partial]** `parseCardEffects` recognizes the "create ... token" wording and would
  name a Bat, but `buildTokenCard` produces a white token without flying; the bot has no
  token creation at all.

---

## Cross-cutting notes for this slice

- **Typed counters are the largest single gap.** Sab-Sunen needs the total number of
  counters of every kind for both its attack/block restriction and its main-phase draw;
  Ill-Tempered Cyclops needs +1/+1 counters plus a separate "monstrous" flag; Chief
  Montgomery Scott needs charge counters. The single numeric `counters` field cannot
  represent any of them, and bot-side arithmetic on that field is a parity bug.
- **Status flags are not characteristics.** "Monstrous", "Spacecraft", "discarded this
  turn / put here from a library this turn" and "attached" must be stored per object (or
  per graveyard entry) and shared. None can be inferred from Oracle text at resolution.
- **One event bus for both seats.** Ghost of Ramirez DePietro and Desecrated Tomb both
  depend on graveyard history: turn-stamped provenance for the former and batched
  leave events for the latter. The human table has a `graveyard` array and the bot has a
  `graveyard` array, but neither records why or when a card arrived. A bot-only
  "return a card" or "make a token" shortcut without the shared bus is not acceptable.
- **Party is a derived query, not a keyword.** Acquisitions Expert needs the same
  max-matching over Cleric/Rogue/Warrior/Wizard for both seats, plus a two-stage hidden-
  information choice (the opponent reveals, the controller chooses the discard). The bot
  must not collapse this into one choice.
- **Dice are a subsystem, not a button.** Squirrel-Powered Scheme is Unstable and needs a
  real die-roll event, a result-versus-face distinction and a per-player modifier check.
  The existing d20 UI is cosmetic and is not shared with the bot.
- **Monstrosity is instant-speed in practice.** Ill-Tempered Cyclops prints no
  sorcery-only restriction, so the ability model must allow activation whenever the
  controller has priority. If the engine only has sorcery-speed activations, that is a
  missing timing primitive, not a reason to change the card.
- **Cost modification is generic and live.** Avatar of Growth's reduction depends on the
  opponent count at casting, and Chief Montgomery Scott's X depends on the distinct land
  names at entry. Neither can be derived from the printed cost or a fixed game size.
- **Equipment is not an Aura.** Torch Gauntlet's +2/+0 must be a layer-7c attachment
  effect with an unattach state-based action when the creature stops being a creature or
  gains protection from artifacts. `equipment.ts` deliberately stops at equip cost and
  keyword grants; it must not be extended by pretending +2/+0 is a keyword.
- **Spacecraft has no catalog support.** Chief Montgomery Scott's type test must be a
  real type-line parse, and "Strange new worlds" must remain an ability word with no
  rules meaning.
- **Combat is still the blocker for most of the slice.** Avatar of Growth, Sab-Sunen,
  Ill-Tempered Cyclops, Mirkwood Spider, Torch Gauntlet and Ghost of Ramirez DePietro all
  need declared blockers, blocking identity, blocking restrictions, deathtouch and/or
  trample enforcement. `Show.tsx` is attack-only with one selected opponent, and the bot
  uses a heuristic `defendAgainst` with no blocking identity.
- **The new Rust engine cannot represent any of this.** `src/game/mod.rs` supports only
  `BasicLand` and `VanillaCreature`, with `PlayLand`, `TapLand`, `CastCreature` and
  `PassPriority`; all ten cards would be `Unsupported`. This audit does not count as
  implementation, and none of these rows should be promoted to `verified` until the
  shared primitives above exist and behavioral tests cover both seats.
