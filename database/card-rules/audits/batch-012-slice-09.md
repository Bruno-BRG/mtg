# Batch 12, slice 09 — rules audit (data rows 1181–1190)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1181–1190 excluding
  the header (batch 12, slice 9). Exactly these ten rows, no neighbours. Data row N is
  CSV line N+1.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, color
  identity, P/T, loyalty, rarity, set and keywords were read from that table by
  `scryfall_id`. Every `scryfall_id` below is reproduced verbatim from the CSV/catalog
  row.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target, cost and
  timing gate. A divergence is a rules bug even when it produces plausible play.
- **Status note:** every row in this slice is `pending` in the ledger and remains
  `pending` after this audit. `pending` only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` would not imply it
  is supported.
- **Non-playable / variant rows in this slice:** row 1183 (Marauders) is a product
  front card, not a playable Magic card. Row 1181 (Tarnation) is a Planechase-only
  plane. Row 1189 (Aerial Toastmaster) is an Unstable (silver-bordered/acorn) card.
  Each still gets a full section because the ledger contains it; the correct treatment
  is explicit variant support or an explicit exclusion, never a silent no-op.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1181 | 12 | Tarnation | `6955d29c-0891-44ab-9c6f-2e2abc5729ff` | OUNK 20240615, common |
| 1182 | 12 | Viridian Lorebearers | `85673b93-39b7-44e1-b27d-b716bde42f0b` | 5DN 99, uncommon |
| 1183 | 12 | Marauders | `c7339ce1-9bc8-4c49-bcfb-04ebf791aa6e` | FLTR 4, common |
| 1184 | 12 | Onakke Oathkeeper | `55d0caac-50c0-434e-af77-9ebd2a466415` | CMM 722, rare |
| 1185 | 12 | Great Goblin, Foul-Hearted | `b3075281-fb5e-458b-8956-0d4ce01f710a` | HOC 105, mythic |
| 1186 | 12 | Mist-Syndicate Naga | `65c8f074-e260-4f8e-85d1-1904ca928b51` | MH1 58, rare |
| 1187 | 12 | Wall of Reverence | `f23e6f3f-4776-4015-8ee8-8e679ec7ce02` | TDC 139, rare |
| 1188 | 12 | Subtle Strike | `638a0504-2357-4137-a738-11ff7f11d24f` | J25 491, common |
| 1189 | 12 | Aerial Toastmaster | `b7290b56-22c2-4905-8add-0550a12db082` | UST 2, uncommon |
| 1190 | 12 | Infiltrate | `c549b817-8ad6-44d0-9761-5e4ff9e62c71` | NEM 33, common |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `power`, `toughness`, `loyalty`, `colors`, `color_identity` and
  `keywords`. It has no `layout`, `legalities`, `games` or playability column. It also
  has no per-face data, no planar-deck/plane-controller state, no Contraption deck,
  sprocket or crank metadata, no token-definition table, no Army/amass bookkeeping and
  no "front card" flag.
- **Tarnation** is a **plane** card (`type_line` `Plane — Thunder Junction`, set
  `Black Lotus Unknown Planechase`). It is not a spell or a permanent and cannot be
  cast. Its "commits a crime" and "chaos ensues" triggers only exist inside a
  Planechase variant with a planar deck, a planar controller and a planar die. Outside
  that variant the card is unusable and must be explicitly excluded, not silently
  no-op'd.
- **Marauders** is a **Tales of Middle-earth front card** (`type_line` `Card`, set_name
  `Tales of Middle-earth Front Cards`, collector 4, Oracle text `(Theme color: {R})`).
  It has no playable card type, no mana cost, no color and no abilities. The theme
  color is product metadata, not a mana ability, color indicator or color identity.
- **Aerial Toastmaster** is an **Unstable** card. `Assemble` and Contraptions are
  acorn/silver-bordered rules: a separate Contraption deck, three sprockets, face-up
  assembled Contraptions, and cranking at the beginning of combat. The catalog records
  the `Assemble` keyword but none of the variant state.
- **Great Goblin, Foul-Hearted** uses **amass**, which needs an Army creature choice,
  a 0/0 black Goblin Army token when no Army creature exists, and an indefinite
  subtype-adding effect. The catalog records the `Amass` keyword but no token or Army
  data.
- **Mist-Syndicate Naga** uses **ninjutsu**, an activated ability that functions from
  the hand and has an additional cost returning an unblocked attacker. The catalog
  records the keyword but no hand-ability or "put onto the battlefield attacking"
  path.
- **Wall of Reverence** has `Defender, Flying` in `keywords`; the table and bot
  layers only detect those strings, they do not enforce flying/reach blocking or
  damage assignment.
- **Subtle Strike** is modal ("choose one or both"). The catalog has one flat
  `oracle_text`; `parseCardEffects`/`getTargetingSpec` cannot represent modes,
  per-mode targets or the no-SBA-between-modes timing.
- **Onakke Oathkeeper**'s first ability is an **attack cost**, paid during the
  turn-based action of declaring attackers. The current combat model has no
  planeswalker/battle attack target and no attack-cost step.
- **Viridian Lorebearers** and **Infiltrate** are ordinary cards mechanically, but
  they still depend on X-at-resolution, protection-by-source-color and a real
  blocking restriction model, none of which exists today.
- These cards may be excluded by a format-legality flag, but if they are dealt into a
  game they must behave as described here. A silent no-op is a rules bug.

## Shared primitive inventory (what exists today)

Observed in this tree at the time of this audit. "Existing" means reusable; "Partial"
means a card- or seat-specific approximation; "Missing" must be built once and shared
by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors, `{C}`, hybrid pairs and
    phyrexian symbols. A hybrid pair is solved by `solveHybridExact`. Phyrexian is
    parsed as its colored half (`{B/P}` becomes one `B` in `colored`); there is no
    2-life alternative. `getManaCostTotal`/`formatManaCost` build on it. This is
    sufficient for the printed costs in this slice but not for alternative or
    additional costs.
  - `canPayMana`/`spendMana` (both built on a private `trySpendMana`) spend colorless
    `C` first for generic and require `pool[color]` for a colored pip. They cannot
    announce or pay a life alternative, an additional cost, an attack cost or an X.
  - `cardHasKeyword` is a text/keyword-column matcher. It detects `Flying`, `Trample`,
    `Defender`, `Ninjutsu`, `Amass`, `Assemble`, etc., but does not enforce any of
    them. It does not know that a changeling has every creature type.
  - `isInstantSpeed` returns true for instants and for cards whose `keywords`/Oracle
    lines include Flash. It is a classifier, not a timing engine.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric `counters` field.
    There is no typed counter store, so +1/+1, −1/−1, loyalty, poison, defense and
    other counters cannot coexist unambiguously. The table layer likewise keeps one
    numeric `counters` per permanent and reuses it as loyalty for planeswalkers.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack` (tapped, Defender,
    summoning sickness), `canActivateTapAbility`, `doesAttackTapCard` (vigilance-aware)
    exist. Summoning sickness is applied to creatures only and only to `{T}` abilities.
  - `parsePhaseTriggers` handles only upkeep/end and only `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`; there is no beginning-of-end-step target
    trigger, no attack trigger, no combat-damage trigger and no intervening-if.
  - `parseCardEffects` is a text tagger, not a resolver. It tags `draw`, `gain_life`,
    `lose_life`, `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat
    `damage`, a flat `destroy_or_exile_target`, and `counter_spell`. It is zone-,
    trigger-, target- and mode-blind and has no player targets, no "any target", no
    per-mode targets and no resolution-time choice.
  - `getTargetingSpec(card)` returns a targeting spec only for instant/sorcery cards,
    and only destroy/exile/bounce/damage against **permanents**. It has no player
    targets, no "any target" (player/planeswalker/battle/creature), no creature-only
    target and no activated/triggered-ability targeting.
  - `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTreasure`, `isTokenCard` are
    classifiers only. `isTreasure` checks type/name text, not a rules object.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `equipment` prices an Equip cost and models only "Equipped creature has <keyword>"
    grants; it does not model +N/+M, Auras, control changes while attached, or
    attaching through non-equip effects.
  - `land-search` models a basic-land search and leaves the shuffle to the caller.
  - `trigger-stack` orders pending triggers APNAP but has no targets, intervening-if
    rechecks, ability/spell copies, delayed triggers, replacement effects or
    mana-ability stack exemption.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter
    and draw) with an explicit "no replacement effects" disclaimer.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and
    targeted destroy/exile/bounce/damage. Damage in `applyEffectsBatch` hits the first
    opponent, not a player target. `proliferate` only increments the single numeric
    `counters` field on permanents where `counters > 0`; it cannot proliferate players,
    poison, loyalty or multiple counter kinds.
  - `buildTokenCard` builds only a Treasure and a white 1/1 Spirit Soldier.
  - `adjustCounter` and `adjustLoyalty` are manual sandbox helpers; both return early
    in `strictRules`. There is no loyalty-ability timing gate, no once-per-turn gate
    and no planeswalker SBA.
  - Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent;
    `dealCombatDamage` delegates to the bot's `defendAgainst` heuristic. There is no
    declared-blocker state, no blocking-creature identity, no
    planeswalker/battle attack target, no attack-target reselection, no first-strike
    damage step and no trample enforcement.
  - Poison counters and commander damage are editable numeric fields
    (`adjustOpponentPoison`, `adjustPoison`, `adjustCommanderDamageTaken`) but there is
    no poison-loss SBA, no attack restriction and no replacement pipeline.
  - No layer system, no continuous-effect object, no "until end of turn" duration, no
    Aura/attachment model, no aura entry/legality SBA, no modal-spell selection, no
    token-copy engine and no amass/ninjutsu/assemble actions.
  - `sacrificeTreasureForMana` exists for Treasure tokens; it is a table-side helper,
    not a general mana-ability resolver.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones (`library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield`), a colored `floatingMana` pool, `BotPermanent` with one numeric
    `counters` field and `sick`, and `OpponentState` with `life`, `poison` and
    `commanderDamage`. No typed counters, no prevention shields, no attack-cost step,
    no planeswalker/battle attack target, no hand-zone activated abilities (ninjutsu),
    no modal spells, no token-copy engine, no layers and no Contraption/Planechase
    state.
  - Combat is a heuristic (`defendAgainst`): blockers are chosen one per attacker and
    retained only for the damage calculation, with no declared-blocker identity, no
    trample, no flying/reach block legality, no first strike and no attack trigger.
  - Narrow custom events (`damage_you`, `remove_your_permanent`); no general event bus,
    no triggered-ability machinery, no priority/stack for card abilities and no
    last-known information.
- `src/game/` Rust engine (experimental, not connected to persisted tables or the UI)
  - `src/game/mod.rs` has two players with life, hand/library/battlefield, an untyped
    `Vec<ManaColor>` pool, a stack of spell/trigger entries, and priority/pass
    bookkeeping. Commands are limited to playing a basic land, tapping a basic land for
    mana, casting a supported creature and passing priority. There is no combat, no
    damage event, no targeted removal, no graveyard/exile/command zone, no counter
    store and no continuous-effect layer.
  - `src/game/cards/` is data-driven: `CardDef` entries carry a stable `rules_id`,
    name, printed cost, `Kind` (Land, Creature, Instant, Sorcery, Enchantment,
    Artifact, Planeswalker, Other), a `Keyword` enum (Flying, Trample, FirstStrike,
    DoubleStrike, Vigilance, Haste, Deathtouch, Lifelink, Reach, Menace, Defender,
    Flash, Hexproof, Shroud, Indestructible), `Trigger` (EntersBattlefield, Dies,
    Attacks) and `Effect` (GainLife, Draw).
  - `src/game/cards/library.rs` currently registers only Hill Giant Herdgorger. Any
    other card is `Unsupported` and is rejected rather than approximated. Adding a card
    to the library is explicitly "half the work"; the behavior must be reachable and
    tested.

## Slice-level missing primitives (shared by both seats)

- **Variant substrate: Planechase.** Planar deck, face-up current plane, planar
  controller (the active player), planar die with escalating roll cost, chaos event,
  planeswalk action and plane-card abilities. Needed by Tarnation. Without it, the card
  is excluded from normal play, not silently inert.
- **Variant substrate: Unstable / Contraptions.** A separate Contraption deck per
  player, three sprockets, assemble, face-up assembled Contraptions on the
  battlefield, cranking at the beginning of combat, sprocket stacking order, and
  Contraption abilities. Needed by Aerial Toastmaster.
- **Non-playable-card classification and exclusion.** A positive `layout: front_card`
  / playability signal, plus deck-construction, limited-pool, mulligan and bot-catalog
  rejection. Needed by Marauders.
- **Event bus / trigger engine.** Enters, declared-attacks (distinct from put-onto-the-
  battlefield-attacking), combat damage to a player, beginning of end step, dies,
  sacrifice, crime, chaos, counter placement, and amass. Needs controller-at-trigger
  snapshots, optional "may" choices, APNAP ordering, source-independent resolution,
  last-known information and intervening-if.
- **Typed counters and counter events.** One counter collection per permanent/player
  with +1/+1, −1/−1, loyalty, poison, defense and other kinds; placement
  replacements/triggers; a real proliferate that can choose permanents and players.
- **Continuous-effect / layer engine.** Layer 4 type/subtype changes (amass Goblin,
  no duration), layer 6 ability grants (trample, flying, defender), layer 7c pumps
  (+X/+X, −1/−1, until end of turn), dynamic affected sets, control snapshots and
  recomputation on zone/control/type change. Also a real duration system ("this turn",
  "until end of turn", indefinite).
- **Combat model.** Declared attackers and blockers with identity, attack target
  (player / planeswalker / battle), attack costs paid during declaration, trample,
  flying/reach/defender, "can't be blocked", first-strike step, damage assignment and
  remove-from-combat.
- **Targeting and legality.** "Any target" (player/creature/planeswalker/battle), "any
  creature", "creature you control", protection by the source's color, hexproof,
  shroud, ward, control requirements, recheck at resolution, partial and full fizzle.
- **Zone and cost operations.** Graveyard→battlefield return, hand→battlefield put
  (ninjutsu), exile-as-cost, sacrifice-as-cost, dies/sacrifice events, token
  cease-to-exist and commander replacement.
- **Token engine.** Arbitrary token characteristics, copy tokens using copiable values
  and last-known information, token-creation replacement/doubling, and "enters the
  battlefield" events for tokens.
- **Keyword actions.** Amass (Army choice, 0/0 black Army token, subtype addition),
  ninjutsu (hand-zone activated ability with an additional return-attacker cost and
  put-attacking), assemble (Contraption placement).
- **Modal spells.** "Choose one or both", at least one mode, per-mode targets,
  printed-order resolution, partial fizzle, all-targets-illegal fizzle, and no
  state-based-action check between modes.
- **Static attack-cost restriction.** "Creatures can't attack planeswalkers you
  control unless their controller pays {1} per such creature", paid during the
  declaration turn-based action.

---

## 1181. Tarnation

- **scryfall_id:** `6955d29c-0891-44ab-9c6f-2e2abc5729ff`
- **Name:** Tarnation (OUNK 20240615, common; Black Lotus Unknown Planechase)
- **Cost / CMC:** none / 0 (plane card; `mana_cost` is empty and `cmc` is 0)
- **Type line:** Plane — Thunder Junction
- **Colors / identity:** none / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Whenever a player commits a crime, they may draw a card. (Targeting opponents,
  > anything they control, and/or cards in their graveyards is a crime.)
  > Whenever chaos ensues, Tarnation deals 1 damage to any target.

### What must be implemented

1. **Card class and Planechase substrate.** Tarnation is a **plane** card, not a spell
   and not a permanent. It has no mana cost, cannot be cast, cannot be included in a
   normal constructed deck, cannot be put onto the battlefield as a permanent and
   cannot be targeted as a permanent. In a Planechase game it lives in the **planar
   deck**; the face-up current plane sits in the command zone and its abilities
   function while it is face up.
   - The engine needs a planar deck, a face-up plane slot, the **planar controller**
     (normally the active player), the planar die and the planeswalk action.
   - Outside Planechase the card is unusable: the engine must either refuse to start
     it or explicitly exclude it from normal play. A silent no-op is a rules bug.
   - A plane has no color, no color identity and no mana value for deck purposes.
   - If the plane stops being face up (planeswalk, face-down state), new triggers stop
     but abilities already on the stack still resolve.
2. **Trigger 1: "Whenever a player commits a crime, they may draw a card."**
   - **Crime is a targeting event, checked when the spell or ability is put on the
     stack**, not when it resolves: a player commits a crime as they cast a spell,
     activate an ability, or put a triggered ability on the stack that targets at
     least one opponent, a permanent an opponent controls, a spell or ability an
     opponent controls, or a card in an opponent's graveyard. The card's reminder text
     is a simplification, not the whole definition.
   - One crime per spell/ability, even if it targets several qualifying objects. A
     spell that targets only your own permanents and no opponent object is not a
     crime. Targeting an opponent's graveyard card counts even though the card is not
     a permanent.
   - The trigger fires for **any player's** crime, not only the plane controller's.
     "They may draw" is the crime-committing player's choice and that player draws;
     the trigger's controller is the planar controller for stack ordering.
   - "May" is optional at resolution. Declining draws nothing. Choosing to draw with
     an empty library fails the draw and that player loses as a state-based action.
   - One trigger per crime. Simultaneous crimes by different players produce separate
     triggers ordered APNAP. If several triggered abilities that each target an
     opponent are put on the stack at the same time, each is its own crime and its own
     trigger event.
   - A copy of a spell or ability is not cast, activated or triggered, so it does not
     commit a crime on that basis; verify this against the current crime rule before
     implementing, because a copied spell that targets an opponent is a known corner.
   - The draw is a real draw: apply draw replacements and draw triggers, and the
     empty-library loss check happens after the draw event.
3. **Trigger 2: "Whenever chaos ensues, Tarnation deals 1 damage to any target."**
   - "Chaos ensues" is the event produced when the **planar die** is rolled and the
     chaos symbol is the result, while Tarnation is the face-up plane. The planar die
     is a special action available only to the active player, at sorcery timing (own
     turn, main phase, empty stack); the first roll in a turn costs `{0}`, and each
     subsequent roll in the same turn costs `{1}` more than the previous one. Faces
     are blank, chaos and planeswalk. A planeswalk result turns the current plane face
     down, puts it on the bottom of the planar deck and turns the next plane face up.
   - "Any target" means any **player, creature, planeswalker or battle**. It does not
     mean any permanent: a noncreature artifact, enchantment or land that is not a
     creature/planeswalker/battle is not legal, and a spell is not legal.
   - The target is chosen when the trigger is put on the stack and rechecked on
     resolution. If it is illegal on resolution, no damage is dealt.
   - The damage is dealt by Tarnation, a colorless source controlled by the planar
     controller. Apply damage prevention, protection, damage replacement effects and
     damage triggers. To a player it causes life loss unless prevented; to a
     planeswalker it removes that many loyalty counters; to a battle it removes that
     many defense counters; to a creature it is marked damage and can be lethal.
   - The trigger goes on the stack and can be responded to or countered (for example
     by Stifle). If the plane is planeswalked away in response, the trigger still
     resolves because it is already on the stack.
   - Multiple chaos results in one turn produce one trigger each.
4. **No other abilities.** The reminder text in parentheses is reminder text only; it
   does not create a separate ability, cost or trigger.

### Choices the seats must expose (H / B)

- **H:** whether to include Tarnation in the planar deck and make it the current
  plane; whether to roll the planar die (and pay the escalating cost) with chaos and
  planeswalk outcomes visible; for each crime trigger, whether to draw; for each chaos
  trigger, which legal player/creature/planeswalker/battle takes 1 damage.
- **B:** must use the same planar deck/plane controller/planar die/chaos event, the
  same crime event, the same "may draw" decision for the crime committer, and the same
  any-target damage routing. The bot must not simulate a crime trigger with a
  bot-only "opponent targeted something" heuristic, must not draw without the shared
  draw pipeline, and must not deal the damage to a hard-coded opponent.
- Neither seat may cast Tarnation, treat it as a permanent, or ignore the Planechase
  variant and leave the card inert without an explicit exclusion record.

### Edge cases

- Tarnation is in a normal game with no Planechase mode: explicit exclusion, not a
  silent no-op.
- A spell targets an opponent's creature: crime; the trigger fires once. The same
  spell also targets a card in that opponent's graveyard: still one crime.
- A spell targets only your own creature: no crime.
- A spell targets an opponent but is countered: the crime already happened; the
  trigger still resolves.
- A triggered ability targets an opponent's permanent as it is put on the stack:
  crime; the trigger fires before the ability resolves.
- Two players commit crimes at the same time: two triggers, APNAP order.
- The crime committer declines the draw: no draw, no library interaction.
- The crime committer chooses to draw with an empty library: the draw fails and that
  player loses as an SBA.
- Chaos is rolled while Tarnation is face up: one damage trigger. A blank or
  planeswalk roll produces no chaos trigger.
- Chaos is rolled twice in one turn: two damage triggers, each with its own target.
- The chaos trigger targets a noncreature artifact: illegal target.
- The chaos trigger targets a player with protection from the damage source: the
  damage is prevented; the trigger still resolves.
- The chaos trigger targets a planeswalker with 1 loyalty: it is put into the
  graveyard as an SBA after the damage.
- The chaos trigger targets a battle with 1 defense counter: the battle's defeat rules
  apply.
- The chaos trigger is countered: no damage.
- The plane is planeswalked away in response to the chaos trigger: the trigger still
  resolves.
- The chaos trigger's target becomes illegal before resolution: no damage.
- The planar die roll is a special action that does not use the stack; its escalating
  cost is paid as part of the action, so opponents cannot respond to the roll itself.

### Verification required (both seats)

- H and B: the crime trigger fires for either player's crime and only the crime
  committer may draw.
- H and B: a spell with multiple qualifying targets commits exactly one crime.
- H and B: the chaos trigger fires once per chaos result and routes 1 damage to a
  legal any-target with prevention/protection applied.
- H and B: the plane cannot be cast or treated as a permanent; non-Planechase games
  explicitly exclude it.

### Shared primitives needed

- **[new]** `PLANECHASE_ENGINE`: planar deck, current plane slot, planar controller,
  planar die, escalating roll cost, planeswalk, chaos event.
- **[new]** `CRIME_EVENT`: cast/activate/trigger targeting event with one-crime-per-
  object semantics and opponent/opponent-controlled/opponent-graveyard target checks.
- **[new]** `PER_PLAYER_TRIGGER_OWNER`: a trigger whose "they" is the event player, not
  the source's controller.
- **[new]** `ANY_TARGET_DAMAGE`: player/creature/planeswalker/battle damage routing
  with prevention, protection, replacement and triggers.
- **[new]** Optional "may draw" resolution choice using the shared draw pipeline.
- **[partial]** `parseCardEffects` tags a flat 1 damage; it is zone-, target- and
  source-blind and must not be used. `parsePhaseTriggers` cannot represent either
  trigger. `parseManaCostDetailed` is irrelevant (no mana cost).

---

## 1182. Viridian Lorebearers

- **scryfall_id:** `85673b93-39b7-44e1-b27d-b716bde42f0b`
- **Name:** Viridian Lorebearers (5DN 99, uncommon; Fifth Dawn)
- **Cost / CMC:** `{3}{G}` / 4
- **Type line:** Creature — Elf Shaman
- **Colors / identity:** green / `G`
- **P/T:** 3/3
- **Keywords (catalog):** none
- **Oracle text:**

  > {3}{G}, {T}: Target creature gets +X/+X until end of turn, where X is the number
  > of artifacts your opponents control.

### What must be implemented

1. **Activated ability, not a triggered or static ability.** Cost: `{3}{G}` plus the
   tap symbol. The controller may activate it any time they have priority (no
   sorcery-only restriction), on any turn. It is not a mana ability: it has a target
   and resolves through the stack, so it can be responded to and countered.
2. **`{T}` cost and summoning sickness.** The tap is a cost paid at activation. A
   creature without haste that entered this turn cannot pay `{T}`, so the ability
   cannot be activated on that creature's first turn. If it is already tapped, the
   ability cannot be activated. Vigilance does not change the tap cost; it only
   changes whether attacking taps.
3. **Target.** One target creature, chosen at activation. It may be controlled by any
   player, including the activator and including Viridian Lorebearers itself
   (assuming it is a legal target). The target must be a creature on the battlefield
   at activation and must still be a legal creature target on resolution.
   - If the target is illegal on resolution (left the battlefield, stopped being a
     creature, gained protection from green, gained shroud), the ability does not
     resolve and does nothing. The mana and the tap are already spent.
   - Protection from green matters: an activated ability's color is the color of its
     source, so this green creature's ability cannot target a creature with protection
     from green. Hexproof matters if the target is controlled by an opponent; shroud
     matters regardless of controller. Ward triggers on targeting.
4. **X is computed at resolution, not activation.** X is the number of **artifacts
   your opponents control** at the moment the ability resolves.
   - "Your opponents" means every opponent of the ability's controller (in a
     two-player game, the single opponent; in multiplayer, the sum over all opposing
     seats, not just one chosen opponent).
   - "Artifacts" means artifact **permanents on the battlefield** controlled by those
     opponents. It includes artifact creatures, Equipment, Vehicles, Treasures and
     artifact tokens. It excludes artifacts in libraries, hands, graveyards, exile or
     the command zone, artifacts controlled by the activator, and artifacts
     controlled by a teammate who is not an opponent for this purpose (format-
     dependent).
   - Phased-out artifacts are treated as though they do not exist for this count.
   - Artifacts added or removed between activation and resolution change X. If the
     opponent sacrifices a Treasure in response, X is lower. If an artifact enters in
     response, X is higher.
5. **Effect.** The target gets `+X/+X` until end of turn. This is a continuous layer
   7c modification, not a counter.
   - It is not a +1/+1 counter: it cannot be proliferated, does not trigger
     counter-placement triggers, and does not persist across turns.
   - Multiple activations create separate effects; they stack. Each has its own X
     locked at its own resolution.
   - The effect ends during the cleanup step of the current turn. If X is 0, the
     target still gets `+0/+0` (a legal, visible no-op effect); the ability still
     resolves.
   - If the target changes controller after resolution, the pump stays on the object.
     If the source leaves the battlefield after the ability is on the stack, the
     ability still resolves and pumps the target; source liveness is not required.
6. **No other abilities.** The card has no enters/attacks/dies triggers and no
   alternative or additional costs.

### Choices the seats must expose (H / B)

- **H:** whether and when to activate (before combat, in response to a removal spell,
  at end of turn), and which creature to target (own attacker, own blocker, or an
  opponent's creature for political/niche reasons).
- **B:** must use the same activation timing, the same `{T}` and mana payment, the
  same target legality, and must compute X at resolution from the full opponent set.
  The bot must not cache X at activation, must not count only the first opponent, and
  must not count its own artifacts.
- Neither seat may treat the pump as a counter, activate while tapped or summoning
  sick, or resolve the pump before checking the target's legality.

### Edge cases

- X = 0: legal; target gets +0/+0; tap and mana are spent.
- Opponent controls no artifacts but you control several: X = 0.
- Two opponents each control one artifact: X = 2.
- Opponent sacrifices a Treasure in response: X decreases.
- Opponent creates an artifact token in response: X increases.
- Artifact creature counts as an artifact.
- Equipment attached to a creature counts; the creature does not need to be an
  artifact.
- Your own artifacts do not count.
- Target is Viridian Lorebearers itself (3/3): legal; it gets +X/+X.
- Target is an opponent's creature: legal; the pump helps that opponent. Usually
  strategically wrong but rules-legal.
- Target leaves the battlefield in response: ability fizzles; tap and mana spent.
- Source is destroyed in response: ability still resolves and pumps the target.
- Target gains protection from green in response: illegal target; fizzles.
- Target gains shroud in response: illegal target; fizzles.
- Target is a token: legal.
- Target is a Vehicle that is currently a creature: legal; if it stops being a
  creature before resolution, fizzle.
- Summoning sickness: cannot activate on the turn it entered without haste.
- The ability is activated twice: two separate pumps with separately computed X.
- If a pump raises toughness, marked damage is still compared against the modified
  toughness; lethal damage may stop being lethal.
- If the turn ends before the ability resolves (impossible in normal play unless the
  game ends), the effect would have no duration left; resolve in turn order.

### Verification required (both seats)

- H and B: X is read at resolution and sums all opponents, not one seat and not the
  activator.
- H and B: the pump is a layer 7c effect until end of turn, not a counter.
- H and B: the `{T}` cost respects summoning sickness and tapped state.
- H and B: an illegal target on resolution fizzles the ability after costs are paid.

### Shared primitives needed

- **[existing]** `parseManaCostDetailed` handles `{3}{G}`; `canPayMana`/`spendMana`
  pay it; `canActivateTapAbility` is the right `{T}` gate.
- **[new]** A general activated-ability resolver with a target, mana + tap costs and
  stack timing.
- **[new]** Battlefield count query "artifacts your opponents control" evaluated at
  resolution over the full opponent set.
- **[new]** Layer 7c `+X/+X` until end of turn with a real duration and source-
  independent resolution.
- **[new]** Target legality by protection from the source's color, hexproof, shroud
  and ward, rechecked at resolution.
- **[new]** Multiplayer opponent-set model; the current table has one selected
  opponent and `applyEffectsBatch` collapses effects onto the first opponent.

---

## 1183. Marauders

- **scryfall_id:** `c7339ce1-9bc8-4c49-bcfb-04ebf791aa6e`
- **Name:** Marauders (FLTR 4, common; Tales of Middle-earth Front Cards)
- **Cost / CMC:** none / 0
- **Type line:** Card
- **Colors / identity:** none / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > (Theme color: {R})

### What must be implemented

1. **There are no game abilities.** This is a Tales of Middle-earth **front card**
   (`layout: front_card` in Scryfall; the catalog's `set_name` is `Tales of
   Middle-earth Front Cards`). It is not a playable Magic card. `type_line` is
   `Card`, which is not one of the game's card types; the card cannot be cast, cannot
   be put onto the battlefield, is not a permanent, has no mana cost, no color, no
   color identity, no power/toughness, no loyalty and no keywords.
2. **`(Theme color: {R})` is product metadata, not a rules ability.** It is not a
   mana ability, does not produce red mana, is not a color indicator and does not
   grant red color identity. The engine must not infer `R` from it, must not make the
   card castable, must not treat it as a land or mana source, and must not include it
   in a deck's color identity.
3. **No choices, targets, triggers or costs.** There is nothing to resolve and no
   legal gameplay action that can involve this row.
4. **Correct treatment is exclusion.** The row must be rejected or stripped at deck
   construction, limited-pool generation, random-deck and starter-deck creation,
   mulligan/hand generation and library generation. The bot catalog must never see it
   as a playable card. A catalog UI, if present, should label it non-playable and
   offer no "add to deck" action.
5. **Catalog gap.** The local `cards` table has no `layout`, `legalities`, `games` or
   playability column. `type_line = 'Card'`, an empty mana cost and a set name ending
   in "Front Cards" are usable heuristics, but a positive non-playable flag is the
   correct fix. A name-only exclusion is unsafe because a real card could share the
   name.

### Choices the seats must expose (H / B)

- **H:** none. The only correct behavior is that the card is not playable and never
  appears in a legal deck, hand or library.
- **B:** none. The bot must not treat the row as a 0-cost card, a mana source, a spell
  or a permanent. If the bot's card catalog includes it, that is a parity bug.
- Neither seat may include it in a deck or resolve it as a card. There is no rule
  behavior to diverge on, but there can be a seat-specific inclusion bug, which is
  still a parity bug.

### Edge cases

- Deck construction: reject the card or omit it from the pool; do not count it toward
  deck size.
- Limited/sealed pool: it is not one of the playable cards; strip it.
- Random deck/starter deck: exclude it.
- Forced into a hand by a deck bug: it has no play action; do not crash and do not
  invent a mana cost. The correct fix is to prevent it from entering the game.
- Put into a library by a bug: drawing it must not create a cast/play choice.
- Theme color `R` must not affect deck color identity, mana checks or bot color
  preferences.
- A real card named "Marauders" (if one exists in another set) must not be excluded by
  name alone; use the non-playable signal.
- Catalog browsing: show a non-playable badge, no fake mana cost, no fake color.

### Verification required (both seats)

- H and B: the row is rejected from legal deck, pool, hand and library generation.
- H and B: the theme color is not exposed as mana, color or color identity.
- No gameplay test asserts abilities, because there are none; tests assert exclusion
  from playable surfaces.

### Shared primitives needed

- **[new]** Non-playable/front-card classification (`layout`/playability flag), not a
  name-based hack.
- **[new]** Deck/import/pool rejection by card identity.
- **[new]** Theme metadata kept out of color, identity and mana inference.
- **[new]** Catalog UI non-playable labeling.
- **[partial]** `isPermanentCard` and `cardHasKeyword` would misclassify a front card
  if it were fed into the generic parser; do not route it through them.

---

## 1184. Onakke Oathkeeper

- **scryfall_id:** `55d0caac-50c0-434e-af77-9ebd2a466415`
- **Name:** Onakke Oathkeeper (CMM 722, rare; Commander Masters)
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Creature — Ogre Spirit
- **Colors / identity:** white / `W`
- **P/T:** 0/4
- **Keywords (catalog):** none
- **Oracle text:**

  > Creatures can't attack planeswalkers you control unless their controller pays {1}
  > for each creature they control that's attacking a planeswalker you control.
  > {4}{W}{W}, Exile this card from your graveyard: Return target planeswalker card
  > from your graveyard to the battlefield.

### What must be implemented

1. **Static attack-cost restriction (first ability).** This is a continuous static
   ability that modifies the rules for **declaring attackers** (CR 508.1). It does not
   use the stack and does not target.
   - Affected set: creatures whose controller declares them as attacking a
     planeswalker controlled by Onakke Oathkeeper's controller. The cost is `{1}` per
     such creature, not per planeswalker.
   - The attacking player pays during the turn-based action of declaring attackers.
     No player receives priority during that payment, so only mana abilities can be
     used; the payment cannot wait for a response.
   - If the attacker cannot or will not pay `{1}` for a creature, that creature cannot
     be declared as attacking that planeswalker. The player may instead declare it
     attacking the defending player, a different planeswalker, a battle, or not
     attack with it. There is no partial "attack then fail to pay" state.
   - The cost applies once per creature even if the creature has multiple ways to be
     considered attacking that planeswalker; a creature attacks exactly one player or
     permanent. Multiple Onakke Oathkeepers controlled by the same player each impose
     their own `{1}` (two copies = `{2}` per creature), because each is a separate
     static ability.
   - It applies to all planeswalkers controlled by Onakke's controller, not just one,
     and to planeswalkers that are also creatures/artifacts. It does not apply to
     creatures attacking the player, battles, or another player's planeswalkers.
   - **Creatures put onto the battlefield attacking are not declared attackers**, so
     the cost is not paid for them. This includes ninjutsu, "put onto the battlefield
     tapped and attacking" effects and tokens created attacking. This is a key parity
     case.
   - If the planeswalker leaves the battlefield before the declare attackers step, the
     creature cannot be declared attacking it. If it leaves after declaration, the
     cost was already paid and is not refunded.
   - The payment is generic and can be paid with any mana. In multiplayer, "their
     controller" is the attacking creature's controller; the Oathkeeper's controller
     is the planeswalker's controller.
2. **Graveyard activated ability (second ability).** "{4}{W}{W}, Exile this card from
   your graveyard: Return target planeswalker card from your graveyard to the
   battlefield."
   - The ability functions only while Onakke Oathkeeper is in its owner's graveyard.
     Costs: `{4}{W}{W}` mana plus **exile this card from your graveyard**. Exiling the
     source is a cost paid at activation, not a target and not part of the effect.
   - It is an activated ability, not a cast and not a mana ability. It uses the stack
     and can be responded to; it can be activated any time its controller has
     priority, on any turn (no sorcery-only restriction).
   - Target: one **planeswalker card** in the controller's graveyard. It must be a
     card with the planeswalker card type in that graveyard at activation; it is
     rechecked on resolution. If it is illegal on resolution, the ability does not
     resolve; the exiled source stays exiled and the mana stays spent.
   - "From your graveyard" refers to the ability controller's graveyard. A
     planeswalker card owned by another player but located in your graveyard is still
     a legal target; it is returned to the battlefield under the control of the player
     who puts it there (the ability's controller), not its owner, unless an effect
     says otherwise. Verify this control rule in the shared zone-move resolver.
   - Returning is not casting: no "when you cast" triggers, no alternative costs, no
     timing permission needed. The permanent enters the battlefield, so enters-the-
     battlefield triggers fire. It enters with loyalty counters equal to its printed
     loyalty (subject to entering-with-loyalty replacement effects). It is not a
     token.
   - If the returned planeswalker is a commander, the command-zone replacement does
     not apply here because the move is graveyard→battlefield; the commander simply
     enters the battlefield under the controller. Its owner is unchanged.
   - If the source is exiled from the graveyard by another effect before activation,
     the ability cannot be activated. If it is exiled in response after activation,
     it is already exiled as a cost and the ability can still resolve.
   - If the ability is countered (for example by Stifle), the source remains exiled
     and the target is not returned; the mana is spent.
   - If an effect says cards in graveyards cannot be targeted, the ability cannot be
     activated (no legal target).
   - If the target is a double-faced card whose front face is not a planeswalker, it
     is not a "planeswalker card" in the graveyard; the catalog has no per-face data,
     so this is a catalog gap.
3. **No other abilities.** Onakke Oathkeeper is not legendary. It has no enters,
   attacks, dies or sacrifice triggers, and no alternative costs.

### Choices the seats must expose (H / B)

- **H:** during each declare attackers step, whether to pay the extra `{1}` per
  creature to attack a planeswalker; which planeswalker/player/battle each creature
  attacks; when to activate the graveyard ability and which planeswalker card to
  return.
- **B:** must use the same attack-declaration payment step, the same per-creature
  cost, the same `{1}` stacking for multiple Oathkeepers, and the same graveyard
  target/return pipeline. The bot must not skip the cost, must not pay it only once
  for multiple creatures, and must not use a bot-only "free attack" shortcut.
- If the bot cannot attack planeswalkers at all while the human can, that is already
  a combat-model parity bug; this card makes it visible. Neither seat may put a
  creature onto the battlefield attacking and charge the cost.

### Edge cases

- One creature attacks a planeswalker you control: pay `{1}`.
- Two creatures attack that planeswalker: pay `{2}` total, `{1}` each.
- One creature attacks the player and another attacks the planeswalker: only the
  latter pays `{1}`.
- One creature attacks a different player's planeswalker: no payment to you.
- Two Onakke Oathkeepers you control: `{2}` per creature attacking your planeswalkers.
- Attacker has exactly `{1}` available: can attack the planeswalker or not; cannot
  pay for two creatures with one mana.
- Attacker cannot pay: that creature cannot be declared attacking the planeswalker,
  but can attack the player or a different planeswalker.
- A creature is put onto the battlefield tapped and attacking your planeswalker
  (ninjutsu, token, reanimation effect): no attack cost is paid.
- A planeswalker you control is destroyed before attackers are declared: no attack
  possible against it.
- A planeswalker you control is destroyed in response to the attack declaration: cost
  was paid; no refund; the creature is attacking a nonexistent permanent and deals no
  damage to the player.
- The attacker has protection from white: protection does not stop the attack cost;
  the cost is not targeting and not damage. The creature can still attack and pay.
- The attacker is a token: it pays the cost normally.
- The attacker is a planeswalker that is also a creature: it can attack as a creature
  and pays the cost.
- The attacker is controlled by a player who is also the planeswalker's controller:
  that player cannot attack their own planeswalker, so this case does not arise.
- Graveyard ability: target a planeswalker card; it enters with printed loyalty.
- Graveyard ability with no planeswalker card in your graveyard: cannot activate.
- Graveyard ability targets a card that is exiled in response: fizzle; source stays
  exiled.
- Graveyard ability targets a card owned by another player but in your graveyard:
  legal; it enters under your control (verify).
- Graveyard ability is countered: source stays exiled; no return.
- Returned planeswalker has an enters trigger: it triggers.
- Returned planeswalker is legendary and you already control one with the same name:
  legend rule SBA.
- Returned planeswalker is a commander: it enters normally; no command-zone
  replacement.
- The returned card is a planeswalker on its back face only: not a planeswalker card
  in the graveyard; catalog gap.

### Verification required (both seats)

- H and B: the attack cost is charged per creature during declaration and never for a
  creature put onto the battlefield attacking.
- H and B: multiple Oathkeepers stack; the cost is not charged for attacks on the
  player or on another player's planeswalkers.
- H and B: the graveyard ability exiles the source as a cost, targets a planeswalker
  card in the controller's graveyard, and returns it through the shared zone-move
  path.
- H and B: the ability fizzles with the source still exiled if the target is illegal.

### Shared primitives needed

- **[new]** Planeswalker/battle attack-target model in both seats (the table's combat
  is attack-only against one opponent; the bot has no attack-target concept).
- **[new]** Attack-cost payment during the declare-attackers turn-based action, with
  per-creature accounting and mana-ability-only payment.
- **[new]** "Put onto the battlefield attacking" distinct from "declared as an
  attacker", so the attack cost is not charged.
- **[new]** Graveyard-zone activated ability with an exile-self cost and a
  planeswalker-card target.
- **[new]** Graveyard→battlefield zone move with control-of-put resolution, loyalty
  entry and enters triggers.
- **[partial]** `isPlaneswalker` classifies; `getTargetingSpec` cannot express
  "planeswalker card in your graveyard"; the table's `moveCard` has no
  graveyard→battlefield permission or loyalty reset.

---

## 1185. Great Goblin, Foul-Hearted

- **scryfall_id:** `b3075281-fb5e-458b-8956-0d4ce01f710a`
- **Name:** Great Goblin, Foul-Hearted (HOC 105, mythic; The Hobbit Eternal)
- **Cost / CMC:** `{3}{B}{R}` / 5
- **Type line:** Legendary Creature — Goblin Noble
- **Colors / identity:** black and red / `B,R`
- **P/T:** 3/3
- **Keywords (catalog):** Amass
- **Oracle text:**

  > Whenever Great Goblin enters or attacks, amass Goblins 3. (Put three +1/+1
  > counters on an Army you control. It's also a Goblin. If you don't control an
  > Army, create a 0/0 black Goblin Army creature token first.)
  > Armies you control have trample.

### What must be implemented

1. **Disjunctive triggered ability: "Whenever Great Goblin enters or attacks, amass
   Goblins 3."** This is one ability with two trigger events.
   - **Enters:** triggers on entering the battlefield from any zone (cast, reanimated,
     blinked, put onto the battlefield, token copy), not on being cast. It is an ETB
     trigger and goes on the stack after the permanent is on the battlefield.
   - **Attacks:** triggers only when Great Goblin is **declared as an attacker**
     during the declare attackers step. It does not trigger when it is merely put onto
     the battlefield attacking (ninjutsu, tokens created attacking, "put onto the
     battlefield tapped and attacking"). It does not trigger when it blocks. Extra
     combat phases produce one trigger per declaration.
   - If Great Goblin enters and later attacks in the same turn (haste, or a later
     combat), both triggers happen. If it is put onto the battlefield already
     attacking, only the enters trigger happens, not the attacks trigger.
   - The trigger is controlled by the player who controlled Great Goblin when it
     triggered. If it changes controller or leaves the battlefield before resolution,
     the trigger still resolves and that original player amasses. The source is not
     needed at resolution.
   - The trigger is mandatory; there is no "may". If it is countered (Stifle), no
     amass happens.
2. **Amass Goblins 3, step by step, at resolution.**
   - Check whether the amassing player controls an **Army creature**. If not, create a
     **0/0 black Goblin Army creature token**.
   - Then choose an **Army creature you control** and put three **+1/+1 counters** on
     it. If several Army creatures are controlled, the player chooses one; this is a
     resolution-time choice, not a target.
   - If the chosen creature is not a Goblin, it becomes a Goblin **in addition to its
     other types**. This is a type/subtype-adding continuous effect with no stated
     duration; treat it as lasting while the permanent remains on the battlefield
     (not a counter and not until end of turn). It does not remove other subtypes.
   - The created token is a 0/0 black creature token with the Goblin and Army
     subtypes. It is a token; if it leaves the battlefield it ceases to exist.
   - Amass does not target. Hexproof, shroud and protection do not stop it. A
     replacement effect that forbids counters is the only thing that can prevent the
     counter placement.
   - Counter-placement replacements and triggers apply: a doubling effect ("if you
     would put one or more +1/+1 counters, put twice that many") changes the number;
     "can't put counters" prevents it; counter-placement triggers fire once per
     placement event (three counters placed together is one event).
   - Token-creation replacements and triggers apply to the 0/0 token. If a replacement
     creates more than one token, the player still chooses one Army creature to
     receive the counters after the tokens are created.
   - If the amassing player controls an Army permanent that is not a creature, it
     does not count as an "Army creature"; if no Army creature exists, a token is
     created. The choice is made after that check.
   - The eligibility check ("do I control an Army creature?") and the choice of which
     Army creature receives the counters are made at resolution. Use the battlefield
     state at that moment, not the state when the ability triggered.
3. **Static ability: "Armies you control have trample."**
   - A layer 6 continuous ability grant to Army permanents (Army is a creature type, so
     in practice Army creatures) controlled by Great Goblin's controller. It includes
     Great Goblin itself if it has become an Army; otherwise it does not grant trample
     to Great Goblin.
   - The affected set is dynamic: Army creatures that enter later gain trample; Army
     creatures that leave or change controller lose it (unless the new controller also
     controls a Great Goblin). Multiple Great Goblins are redundant.
   - Trample must be enforced in combat damage assignment, not just as a text flag:
     assign lethal damage to blockers (in the chosen order if multiple), then the
     excess to the player/planeswalker/battle being attacked. If the creature is
     blocked but all blockers are removed before damage, it deals damage to the
     defending player/planeswalker/battle as though unblocked only if trample and the
     rules for the combat step allow it; otherwise no.
   - Great Goblin losing all abilities removes the grant. A layer 6 effect that removes
     abilities from an Army removes trample from that Army even while Great Goblin is
     present.
4. **Legendary.** If a player controls two legendary permanents named Great Goblin,
   Foul-Hearted, that player chooses one to keep and the others go to the graveyard as
   a state-based action. The legend rule can remove one before its enters trigger
   resolves; the trigger still resolves.
5. **No other abilities.** No alternative/additional costs, no activated abilities.

### Choices the seats must expose (H / B)

- **H:** whether to attack with Great Goblin to get the trigger; when multiple Army
  creatures exist, which one gets the three counters; whether to use the newly created
  token or an existing Army.
- **B:** must use the same amass resolver, including creating the 0/0 token when no
  Army creature exists, choosing exactly one Army, adding the Goblin subtype and
  applying counter replacements. The bot must not implement amass as "add three
  counters to a chosen creature" without the token/subtype behavior, must not put
  counters on a non-Army, and must not skip the ETB trigger when Great Goblin is
  reanimated or blinked.
- Neither seat may grant trample to non-Army creatures or apply it as a text-only
  flag that the combat resolver ignores.

### Edge cases

- No Army creature: create the 0/0 black Goblin Army token, then put three +1/+1
  counters on it (it becomes 3/3).
- Existing Army that is not a Goblin: it gets the counters and becomes a Goblin in
  addition to its other types.
- Existing Army that is already a Goblin: no type change.
- Two Army creatures: choose one; the other gets nothing.
- Army creature is a token: legal; counters go on it.
- Army creature is a copy of a non-Army: if it has the Army subtype, legal.
- Great Goblin enters and attacks in the same turn (haste): two amass triggers, six
  counters total if the same Army is chosen twice (and the token is created only once).
- Great Goblin is put onto the battlefield attacking: only the enters trigger, no
  attacks trigger.
- Great Goblin is reanimated, blinked or token-copied: the enters trigger fires each
  time it enters.
- Trigger is countered: no amass.
- Great Goblin is destroyed in response to the trigger: the trigger still resolves
  and amasses.
- Great Goblin changes controller before resolution: the original controller amasses.
- Counter doubling replacement: six counters instead of three.
- "Can't put counters" effect: no counters, but the token is still created and the
  Goblin subtype is still added if an Army is chosen.
- Token creation doubled: two 0/0 tokens; choose one Army for the counters.
- The chosen Army has protection from black/red: amass does not target; legal.
- The chosen Army has shroud/hexproof: legal; amass does not target.
- The Army stops being a creature before the choice: it is not an Army creature; the
  player must choose another Army creature or create a token if none.
- Trample: an Army blocked by a 1/1 assigns 1 lethal and the rest to the player; with
  multiple blockers, assign lethal in order.
- Trample and deathtouch: one point is lethal for deathtouch assignment.
- An Army with first strike and trample: trample assignment happens in the
  first-strike damage step.
- Two Great Goblins: legend rule; the survivor's static grant applies; each enters
  trigger that resolved still amassed.
- Great Goblin itself becomes an Army (e.g., via a type change): it gains trample from
  its own static ability and may be chosen for amass.

### Verification required (both seats)

- H and B: amass creates the 0/0 token when needed, chooses one Army, adds the Goblin
  subtype and applies counter replacements.
- H and B: enters and attacks are separate triggers; put-attacking does not trigger
  the attacks ability.
- H and B: trample is enforced for Army creatures and removed when Great Goblin leaves
  or control changes.
- H and B: the legend rule is applied.

### Shared primitives needed

- **[new]** `AMASS` keyword action: Army creature check, 0/0 black Goblin Army token,
  choose one Army, three +1/+1 counters, indefinite Goblin subtype addition.
- **[new]** Typed +1/+1 counter placement with replacement and trigger support.
- **[new]** Token creation with arbitrary characteristics (0/0 black Goblin Army).
- **[new]** Two-event triggered ability (enters or attacks) with controller-at-trigger
  and source-independent resolution.
- **[new]** Layer 4 subtype addition with no duration.
- **[new]** Layer 6 "Armies you control have trample" dynamic grant with real trample
  combat assignment.
- **[new]** Legend-rule state-based action.
- **[partial]** `cardHasKeyword` sees `Amass`; `parseCardEffects` has no amass branch
  and `parsePhaseTriggers` has no attacks trigger.

---

## 1186. Mist-Syndicate Naga

- **scryfall_id:** `65c8f074-e260-4f8e-85d1-1904ca928b51`
- **Name:** Mist-Syndicate Naga (MH1 58, rare; Modern Horizons)
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Creature — Snake Ninja
- **Colors / identity:** blue / `U`
- **P/T:** 3/1
- **Keywords (catalog):** Ninjutsu
- **Oracle text:**

  > Ninjutsu {2}{U} ({2}{U}, Return an unblocked attacker you control to hand: Put
  > this card onto the battlefield from your hand tapped and attacking.)
  > Whenever this creature deals combat damage to a player, create a token that's a
  > copy of this creature.

### What must be implemented

1. **Ninjutsu `{2}{U}`: an activated ability from the hand.**
   - The ability functions only while Mist-Syndicate Naga is in its owner's hand.
     Cost: `{2}{U}` plus the additional cost **return an unblocked attacker you
     control to its owner's hand**. Effect: put this card onto the battlefield from
     the hand **tapped and attacking**.
   - Timing: the ability is activated during the combat phase, when the controller has
     priority and controls an unblocked attacker. The printed reminder and CR 702.49
     govern the exact step window; the standard window is the declare blockers step
     and the combat damage step, not the declare attackers step. Verify the installed
     rules text before encoding the window.
   - It is not a mana ability and not a cast. It uses the stack. The opponent may
     respond to the activation.
   - The returned creature must be an **unblocked attacker controlled by the
     activator** at activation. A blocked attacker is not legal; a nonattacking
     creature is not legal; an attacker that has been removed from combat is not an
     unblocked attacker. The return is a cost, not a target; protection, hexproof and
     shroud do not stop it.
   - The returned creature goes to its owner's hand, not the graveyard. If it is a
     token, it leaves the battlefield and ceases to exist; the cost is still paid. If
     it is a commander, it goes to hand (the command-zone replacement applies only to
     graveyard/exile). Auras attached to it fall off and are put into the graveyard as
     state-based actions; Equipment becomes unattached; counters cease to exist.
   - The Naga is put onto the battlefield **tapped and attacking**. It is attacking
     the same player, planeswalker or battle the returned creature was attacking. It
     is not "declared as an attacker": it does not trigger "whenever this creature
     attacks" or "whenever a creature attacks", it is not affected by attack
     restrictions/costs that apply only to declaration, and it enters tapped.
   - It does trigger enters-the-battlefield abilities and "whenever a creature
     enters" effects. It can deal combat damage that combat if the timing and blocking
     allow; because it is tapped and was not declared, the defending player normally
     cannot block it if it arrives after blockers are declared.
   - If the ability is countered (Stifle), the Naga stays in hand, the returned
     creature stays in hand, and the mana is spent. The return cost is not undone.
   - If the returned attacker is destroyed or removed in response, the cost was
     already paid; the ability still resolves and puts the Naga onto the battlefield
     tapped and attacking. If the defending player/planeswalker/battle is gone, the
     "attacking the same defender" edge must be handled explicitly, not guessed.
   - If the Naga is put onto the battlefield attacking a planeswalker, its combat
     damage goes to the planeswalker and does not trigger its "to a player" ability.
2. **Combat-damage triggered ability: "Whenever this creature deals combat damage to
   a player, create a token that's a copy of this creature."**
   - Triggers only on **combat damage dealt to a player**. Combat damage to a
     planeswalker or battle does not trigger it. It triggers once per player dealt
     damage in a combat damage step (normally one player in a two-player game).
   - It triggers in each combat damage step in which damage is actually dealt. With
     first strike it can trigger in the first-strike step; with double strike it can
     trigger in both steps.
   - Prevented damage is not dealt, so protection/prevention that stops the damage
     also stops the trigger. Deathtouch, lifelink, trample and infect do not change
     the event; infect still deals combat damage to a player (as poison counters), so
     it still triggers.
   - The trigger goes on the stack after combat damage. If the Naga leaves the
     battlefield or is destroyed before the trigger resolves, the trigger still
     resolves and creates the token using the source's last-known information.
   - If the trigger is countered, no token.
   - **The token is a copy of the creature as it last existed.** It uses the source's
     copiable values: name, mana cost, colors, card types, subtypes, supertypes,
     power/toughness, abilities and keywords. It does not copy counters, marked
     damage, tapped status, Auras, Equipment, temporary pumps, control changes or
     other non-copiable state.
   - The token is created under the trigger controller's control, is not attacking,
     is untapped, has summoning sickness (unless it has haste), and is a token, so it
     ceases to exist if it leaves the battlefield. It is a Snake Ninja 3/1 with
     ninjutsu (which functions only from hand, so it cannot be used) and the same
     combat-damage trigger, so it can create further tokens if it later deals combat
     damage to a player.
   - Token-creation replacements and doublers apply. The token entering triggers
     enters-the-battlefield effects of the copied creature (none on this card).
   - If the source was itself a token, the new token is a token copy of a token; that
     is legal. If the source was a copy of another permanent, copy the current
     copiable values, not the printed card.
3. **No other abilities.** No enters/dies triggers beyond the copy's own abilities, no
   alternative costs.

### Choices the seats must expose (H / B)

- **H:** during combat, whether to activate ninjutsu, which unblocked attacker to
  return, and whether to keep the Naga in hand for a later combat; whether to attack
  into a possible block to try to trigger the token.
- **B:** must use the same ninjutsu window, the same unblocked-attacker cost, the same
  "put onto the battlefield tapped and attacking" path, and the same token-copy
  engine. The bot must not hard-code a 3/1 Snake Ninja token, must not skip returning
  the attacker, and must not treat "put onto the battlefield attacking" as a declared
  attack.
- Neither seat may use a bot-only "unblockable" flag, a bot-only free ninjutsu, or a
  token with stale/copied counters or Auras.

### Edge cases

- Ninjutsu with no unblocked attacker: cannot activate.
- Ninjutsu with a blocked attacker: illegal cost.
- Ninjutsu before blockers are declared: verify the legal window; if allowed, the
  defending player can still block the Naga as normal.
- Ninjutsu after blockers: the Naga enters unblocked and can deal combat damage.
- Return a token attacker: the token ceases to exist; the Naga still enters.
- Return a commander: it goes to hand, not the command zone.
- Returned attacker had counters/Auras/Equipment: counters cease, Auras fall off,
  Equipment unattaches.
- Ninjutsu ability is countered: Naga stays in hand; returned creature stays in hand;
  mana spent.
- Returned attacker is removed in response: cost paid; the Naga still enters (handle
  a gone defender explicitly).
- Naga enters tapped and attacking: no attack trigger; enters triggers do fire.
- Defender is a planeswalker: damage goes to the planeswalker; no token.
- Defender is a battle: damage removes defense counters; no token.
- Blocked with no trample: no combat damage to the player; no token.
- Blocked with trample: lethal to blockers, excess to the player; token triggers.
- Damage prevented: no token.
- First strike: token after the first-strike step; the token is not attacking and
  cannot block that combat.
- Double strike: potentially two tokens, one per damage step.
- Naga dies in the same combat damage step after dealing damage to the player: trigger
  still resolves; token is created from last-known information.
- Trigger is countered: no token.
- Token copy has counters/Auras? No; copiable values only.
- Token copy of a token: legal; the new token copies the token's current copiable
  values.
- Token creation doubled: two tokens.
- Source is a copy of another creature: the token copies the current copiable values.
- Source has temporary +2/+2 until end of turn: the token does not copy the pump.
- Source has a +1/+1 counter: the token does not copy the counter.
- Two Nagas each deal combat damage: two separate triggers and tokens.
- The token copy's ninjutsu cannot be activated because it is not in hand.

### Verification required (both seats)

- H and B: ninjutsu costs `{2}{U}` plus returning a real unblocked attacker, and the
  Naga enters tapped and attacking without being a declared attacker.
- H and B: returning a token/commander and the countered-ability cases behave as
  described.
- H and B: the token is a full copy of the source's copiable values at last-known
  information, not a hard-coded 3/1, without counters/Auras/pumps.
- H and B: combat damage to a planeswalker/battle and prevented damage do not trigger.

### Shared primitives needed

- **[new]** Hand-zone activated ability with an additional cost that returns an
  unblocked attacker; a real combat priority window.
- **[new]** "Put onto the battlefield tapped and attacking" distinct from "declared as
  an attacker", preserving the returned creature's attack target.
- **[new]** Combat-damage-to-a-player event with per-step triggering and last-known
  information.
- **[new]** Token-copy engine using copiable values, with token-creation
  replacement/doubling and enters events.
- **[new]** Zone-change handling for the returned attacker (hand, token cease, Auras,
  Equipment, commander).
- **[partial]** `cardHasKeyword` recognizes `Ninjutsu`; the table's combat has no
  unblocked/blocked state, no planeswalker attack target and no copy-token engine.

---

## 1187. Wall of Reverence

- **scryfall_id:** `f23e6f3f-4776-4015-8ee8-8e679ec7ce02`
- **Name:** Wall of Reverence (TDC 139, rare; Tarkir: Dragonstorm Commander)
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Spirit Wall
- **Colors / identity:** white / `W`
- **P/T:** 1/6
- **Keywords (catalog):** Flying, Defender
- **Oracle text:**

  > Defender, flying
  > At the beginning of your end step, you may gain life equal to the power of target
  > creature you control.

### What must be implemented

1. **Defender.** A static restriction: Wall of Reverence cannot attack. It can block
   normally. The engine must enforce this in attack declaration, not rely on a text
   check in the UI; `canCreatureAttack` already checks the Defender keyword, but the
   shared combat resolver must use it for both seats.
2. **Flying.** A static evasion ability: it can be blocked only by a creature with
   flying or reach, and it can block a creature with flying only if it itself has
   flying or reach. Enforcement belongs to the blocking model for both seats; the
   current table and bot only check keyword text for attack heuristics.
3. **Beginning-of-end-step triggered ability.**
   - "At the beginning of your end step" triggers once at the beginning of the **end
     step of the controller's turn**. It does not trigger on an opponent's end step
     (the "your" is the source's controller at the time the step begins). Extra turns
     create extra end steps, so extra triggers.
   - The trigger goes on the stack after the end step begins. It can be responded to
     and countered. If the end step is skipped, there is no trigger.
   - If Wall of Reverence enters after the beginning of the end step, it does not
     trigger retroactively.
   - If Wall of Reverence changes controller before the end step, "your" follows the
     controller at the beginning of that end step. If it is phased out at that moment,
     it is treated as not on the battlefield and does not trigger.
4. **Target: "target creature you control."**
   - The target is chosen when the trigger is put on the stack, not at resolution. It
     must be a creature controlled by the trigger's controller at that moment.
   - Wall of Reverence itself is normally a legal target (it is a creature you
     control; Defender is irrelevant to being targeted). If the Wall is not a creature
     at that moment and the controller controls no other creature, there is no legal
     target and the ability is not put on the stack.
   - Control is checked again on resolution. If the target leaves the battlefield,
     stops being a creature, changes controller, or gains protection from white or
     shroud, it is an illegal target and the ability does not resolve (no life gained).
   - Hexproof does not stop the controller from targeting their own creature.
     Protection from white does: an ability's color is its source's color, and Wall of
     Reverence is white. Ward triggers on targeting.
5. **Optional life gain equal to the target's power.**
   - "You may" is a resolution-time choice. If the controller declines, nothing
     happens.
   - If they accept, the amount is the target's **power at resolution**, including
     counters, pumps and other continuous effects. It is not locked at trigger time.
   - The life gain is a single life-gain event, not damage and not life loss. Apply
     "you can't gain life", replacement effects ("if you would gain life, gain twice
     that much"; "instead draw that many cards"), and life-gain triggers. A life-gain
     trigger fires once for the single event.
   - If the power is 0, the gain is 0 (the event still happens). If the power is
     negative (for example from −1/−1 counters), the resolver must define the
     behavior explicitly instead of clamping silently; do not invent a positive gain.
   - If the source leaves the battlefield before resolution, the ability still
     resolves if the target is legal, because the effect does not require the source.
   - If the trigger is copied, each copy resolves separately and can gain life for
     its target; if the source is gone, each still resolves.
6. **No other abilities.** No enters or attacks triggers (it cannot attack), no
   activated abilities, no alternative costs.

### Choices the seats must expose (H / B)

- **H:** at the beginning of their end step, whether to gain life, and which creature
  to target (usually the Wall itself for 1, or a larger creature for more).
- **B:** must use the same beginning-of-end-step trigger, the same target legality and
  the same optional life-gain event. The bot must not auto-gain without choosing, must
  not use a bot-only "gain 1" shortcut, and must not target a creature it does not
  control.
- Neither seat may gain life if the target became illegal, use the target's power from
  trigger time, or apply the gain as damage/life loss.

### Edge cases

- No other creature: target Wall of Reverence itself; gain 1 life.
- A larger creature you control: target it; gain its current power.
- Target changes controller in response: it is no longer "a creature you control";
  the ability does not resolve; no life.
- Target leaves the battlefield in response: illegal target; no life.
- Target stops being a creature in response: illegal target; no life.
- Wall of Reverence leaves the battlefield before resolution: if the target is still
  legal, the ability still resolves and gains life.
- Target's power changes between trigger and resolution: use the resolution value.
- Target has a +1/+1 counter: count it.
- Target has a temporary pump: count it at resolution.
- Target has negative power: define the corner explicitly; do not clamp to 0 without a
  recorded policy.
- Two Wall of Reverence permanents: two separate triggers; each can target any
  creature you control (including the other Wall).
- Extra turn: an extra end step means an extra trigger.
- Skipped end step: no trigger.
- "Can't gain life": the player may still make the choice, but no life is gained.
- Life-gain doubling: gain twice the power.
- "If you would gain life, instead draw that many cards": draw power cards instead;
  no life-gain event, so life-gain triggers do not fire.
- The trigger is countered: no life.
- Target is a token: legal.
- Target is a Vehicle that is a creature: legal while it is a creature; if it stops
  being a creature, illegal.
- Target gains shroud in response: illegal; no life.
- Target gains protection from white in response: illegal; no life.
- The Wall is a token copy: it has the same trigger; if it leaves, the trigger still
  resolves if the target is legal.
- The Wall is phased out at the beginning of the end step: no trigger.
- The Wall enters during the end step after the trigger check: no trigger that turn.
- An opponent controls Wall of Reverence and it is their end step: it is "their" end
  step, so it triggers for them, not for you.

### Verification required (both seats)

- H and B: the trigger fires only at the beginning of the controller's end step and
  uses a real target.
- H and B: an illegal target at resolution means no life gained.
- H and B: the amount is the target's power at resolution and goes through the shared
  life-gain/replacement pipeline.
- H and B: Defender and flying are enforced in combat.

### Shared primitives needed

- **[new]** Beginning-of-end-step trigger with a target, chosen when put on the stack.
- **[new]** "Creature you control" control check at targeting and resolution.
- **[new]** Power-at-resolution read, including counters and continuous effects.
- **[new]** Life-gain event with "can't gain life", replacements and life-gain
  triggers.
- **[new]** Target legality by protection from the source's color, shroud and ward.
- **[new]** Flying/reach and Defender enforcement in the shared combat model.
- **[partial]** `cardHasKeyword` detects `Flying`/`Defender`; `parsePhaseTriggers`
  recognizes an end-step trigger only for a fixed effect list with no target;
  `applyEffectsBatch` would apply `gain_life` on the caster with no target or
  replacement pipeline.

---

## 1188. Subtle Strike

- **scryfall_id:** `638a0504-2357-4137-a738-11ff7f11d24f`
- **Name:** Subtle Strike (J25 491, common; Foundations Jumpstart)
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Choose one or both —
  > • Target creature gets -1/-1 until end of turn.
  > • Put a +1/+1 counter on target creature.

### What must be implemented

1. **Modal spell: "Choose one or both."**
   - The modes are chosen as part of casting, before targets. At least one mode must
     be chosen; both may be chosen. Each mode may be chosen at most once (the card does
     not say "you may choose the same mode more than once").
   - A mode that requires a target cannot be chosen unless a legal target for that
     mode exists at cast time. Mode 1 needs a creature; mode 2 needs a creature. Both
     can target the same creature, as two separate target instances.
   - The spell is an instant: cast any time the caster has priority, on any turn. It
     uses the stack and can be countered and copied. A copy keeps the chosen modes and
     targets (unless the copy effect says new targets).
2. **Mode 1: "Target creature gets -1/-1 until end of turn."**
   - Target: any creature, any controller, including the caster's own. It is a
     continuous layer 7c modification, not a counter.
   - It ends during the cleanup step of the current turn. It cannot be proliferated
     and does not trigger counter-placement triggers.
   - If the target's toughness would be 0 or less, it is put into the graveyard as a
     state-based action after the spell finishes resolving (not between modes).
   - Multiple Subtle Strikes stack; each is a separate −1/−1 effect.
3. **Mode 2: "Put a +1/+1 counter on target creature."**
   - Target: any creature, any controller, including the caster's own.
   - It is a real +1/+1 counter: permanent, proliferable, triggers counter-placement
     triggers, and is subject to counter-placement replacement effects ("put twice
     that many", "can't put counters").
   - If the chosen target is not a creature on resolution, the mode does nothing (and
     does not put a counter on a noncreature permanent).
4. **Resolution order and state-based actions.**
   - The chosen modes resolve in the order printed: −1/−1 first, then the +1/+1
     counter.
   - **State-based actions are not checked between the modes.** They are checked after
     the whole spell finishes resolving.
   - Consequence: if both modes target the **same 1-toughness creature**, the
     −1/−1 makes it 0 toughness and the +1/+1 counter then makes it 1 toughness; it
     survives because no SBA is checked in between. If only the −1/−1 mode targets
     that creature, it dies after resolution.
   - If the modes target different creatures, the mode 1 target may die after
     resolution while the mode 2 target still gets its counter.
5. **Target legality and partial fizzle.**
   - Each mode's target is rechecked on resolution. If one mode's target is illegal,
     that mode does nothing; the other modes still resolve. If **all** targets of the
     spell are illegal, the spell does not resolve at all (full fizzle).
   - If only one mode was chosen and its target is illegal, the whole spell fizzles.
   - If both modes target the same creature and it becomes illegal, the spell
     fizzles.
   - If the spell is countered (including by an unpaid ward triggered by one of its
     targets), no modes happen.
6. **Color and targeting.**
   - The spell is black. Protection from black makes a creature an illegal target for
     both modes, because targeting is prevented even though mode 2 is not damage.
   - Hexproof (opponent's creature) and shroud (any creature) make the target illegal.
     Ward triggers on targeting; if unpaid, the spell is countered.
   - A target that stops being a creature (for example, a creature turned into a
     noncreature artifact) is no longer legal for either mode.
7. **No other abilities.** No additional costs, no X, no flashback or alternative
   casting.

### Choices the seats must expose (H / B)

- **H:** choose mode 1, mode 2 or both; choose the target for each chosen mode;
  whether to target the same creature with both (often correct on a 1-toughness
  creature because it survives) or split them.
- **B:** must use the same modal chooser, per-mode target legality, printed-order
  resolution and no-SBA-between-modes timing. The bot must not collapse the spell into
  one mode, must not treat −1/−1 as a counter, and must not kill a 1-toughness
  creature that received both modes.
- Neither seat may choose an empty mode set, choose a mode with no legal target, or
  check state-based actions between modes.

### Edge cases

- Both modes target the same 1/1: it survives (net 0/0) because SBAs wait.
- Mode 1 only on a 1/1: it dies after resolution.
- Mode 2 only: +1/+1 counter.
- Both modes on the same larger creature: it gets −1/−1 until end of turn and a
  +1/+1 counter; net power and toughness may vary with other effects, and the counter
  remains after the −1/−1 ends.
- Both modes on the same creature with an existing +1/+1 counter: it keeps the old
  counter and gains another; the −1/−1 is temporary.
- Both modes on different creatures: the mode 1 target may die; the mode 2 target
  still gets the counter.
- Mode 1 target becomes illegal in response: mode 1 does nothing; mode 2 still
  resolves if its target is legal.
- Mode 2 target becomes illegal in response: mode 2 does nothing; mode 1 still
  resolves.
- Both modes target the same creature and it is destroyed in response: all targets
  illegal; the spell fizzles.
- Target has protection from black: illegal for both modes.
- Target has hexproof and is controlled by an opponent: illegal; if you control it,
  legal.
- Target has shroud: illegal.
- Target has ward: the spell is countered if the ward cost is not paid; no modes.
- Counter-placement doubling: two +1/+1 counters instead of one.
- "Can't put counters" effect: the counter is not placed; the −1/−1 mode still
  applies.
- Mode 1 reduces a creature with marked damage to 0 toughness: it dies after
  resolution.
- Mode 2 puts a counter on a creature at 0 toughness: if the creature already had 0
  toughness before resolution, it would have died as an SBA earlier; the counter
  cannot rescue an already-dead permanent.
- Target is a token: legal.
- Target is a Vehicle that is a creature: legal while it is a creature.
- Target is a planeswalker that is not a creature: illegal.
- Target is a creature with negative toughness from an earlier effect: it would
  already be dead.
- The spell is copied: the copy has the same modes and targets; if a copy effect
  allows new targets, those are chosen.
- The spell is cast with both modes, and one target is a planeswalker-creature that
  stops being a creature in response: that mode fizzles.

### Verification required (both seats)

- H and B: mode selection (one or both), per-mode targets and printed-order
  resolution.
- H and B: the same-target 1-toughness case survives; mode 1 alone kills.
- H and B: −1/−1 is a layer 7c effect, the +1/+1 is a real counter with replacements.
- H and B: one illegal mode target does not stop the other mode; all-illegal fizzles.

### Shared primitives needed

- **[new]** Modal-spell engine: "choose one or both", at least one, each mode once,
  per-mode targets, per-mode legality, printed-order resolution, partial/full fizzle.
- **[new]** No-SBA-between-modes timing and a single SBA check after resolution.
- **[new]** Layer 7c `−1/−1` until end of turn.
- **[new]** Typed +1/+1 counter placement with replacements/triggers.
- **[new]** Targeting by spell color (protection), hexproof, shroud and ward.
- **[partial]** `parseCardEffects` would tag nothing useful for the two bullet modes;
  `getTargetingSpec` returns a flat destroy/damage spec and cannot express modes or a
  counter. Do not approximate this spell with the generic parser.

---

## 1189. Aerial Toastmaster

- **scryfall_id:** `b7290b56-22c2-4905-8add-0550a12db082`
- **Name:** Aerial Toastmaster (UST 2, uncommon; Unstable)
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Artifact Creature — Cyborg Rigger
- **Colors / identity:** white / `W`
- **P/T:** 3/2
- **Keywords (catalog):** Flying, Assemble
- **Oracle text:**

  > Flying
  > {3}{W}, Sacrifice another artifact: This creature assembles a Contraption. (Put
  > the top card of your Contraption deck face up onto one of your sprockets.)

### What must be implemented

1. **Flying.** Static evasion; the shared blocking model must enforce flying/reach.
2. **Activated ability: `{3}{W}, Sacrifice another artifact: This creature assembles a
   Contraption.`**
   - Cost: `{3}{W}` mana plus **sacrifice another artifact**. "Another" means an
     artifact other than Aerial Toastmaster itself; it must be an artifact the
     activator controls and is not a target.
   - The sacrifice is a cost paid at activation, not on resolution. If the ability is
     countered (Stifle) or its effect does nothing, the artifact is still sacrificed
     and the mana is still spent.
   - The ability has no timing restriction: any time the controller has priority, on
     any turn. It is not a mana ability and uses the stack, so opponents can respond.
   - The sacrificed artifact goes to its owner's graveyard. If it is an artifact
     creature, it dies (dies triggers fire); if it is a noncreature artifact, there is
     no death event. Tokens that are sacrificed leave the battlefield and cease to
     exist.
   - If the only artifact the controller controls is Aerial Toastmaster, the ability
     cannot be activated. Artifact creatures, Treasures, Equipment, Vehicles and
     artifact tokens are all legal sacrifices. "Can't be sacrificed" effects prevent
     the choice.
3. **Assemble a Contraption (Unstable variant subsystem).**
   - Assemble is a keyword action resolved during the ability's resolution. It does
     not use the stack and cannot be responded to between the sacrifice and the
     assembly.
   - One assembly means: put the top card of the activator's **Contraption deck** face
     up onto one of the activator's **sprockets**. The activator chooses the sprocket.
     The choice is mandatory while the Contraption deck has cards; the player cannot
     decline an assembly.
   - The assembled Contraption is a face-up card on the chosen sprocket. It is public
     information and is controlled by the activator. Per the Unstable rules used in
     this tree, the assembled Contraption is put onto the battlefield assigned to that
     sprocket; multiple Contraptions may be assembled onto the same sprocket with the
     newest on top. Assemble does not draw, does not shuffle and does not reveal the
     rest of the Contraption deck.
   - The Contraption deck is separate from the library, is never drawn from and is
     never part of the hand/graveyard/exile zones. Contraptions on sprockets can have
     static, triggered and activated abilities; at the beginning of combat on a
     player's turn, that player cranks each Contraption they control, and crank
     triggers go on the stack. A Contraption that leaves the battlefield goes to its
     owner's graveyard (or ceases to exist if it is a token), and the next one down
     on that sprocket becomes the top.
   - If the Contraption deck is empty, the assembly does nothing; the activation is
     still legal and the sacrifice and mana are still spent. If only one card remains,
     this assembly uses it.
   - If the ability is countered, no assembly happens; the artifact is still
     sacrificed.
   - If Aerial Toastmaster leaves the battlefield in response, the ability still
     resolves and assembles, because the assembly does not require the source.
   - In a non-Unstable game there is no Contraption deck or sprocket state. The
     correct policy is an explicit exclusion or a recorded "no Contraption deck
     configured, assemble does nothing" behavior; do not crash and do not move cards
     from another zone. A silent no-op that pretends the Contraption subsystem exists
     is not full support.
4. **Unstable legality.** The card is silver-bordered/acorn. It is not legal in normal
   constructed formats. If it is dealt into a game, it must behave as above. The
   format-legality flag must be explicit and shared by both seats.
5. **No other abilities.** No enters/attacks/dies triggers of its own, no alternative
   costs.

### Choices the seats must expose (H / B)

- **H:** whether to activate, which other artifact to sacrifice, and which sprocket to
  assemble onto; whether to keep an artifact for later instead of assembling.
- **B:** must use the same sacrifice cost (another artifact, not itself), the same
  stack timing, and the same Contraption deck/sprocket/assemble subsystem. The bot
  must not use a bot-only "contraption counter", a free assemble, or a sacrifice of
  Aerial Toastmaster itself.
- Neither seat may assemble if the Contraption deck is empty (nothing happens) or
  treat an assembled Contraption as a card in the library/hand. If the bot cannot
  assemble while the human can, the card is unsupported for B, not a shortcut.

### Edge cases

- No other artifact: cannot activate.
- Sacrifice a Treasure: legal; Treasure goes to the graveyard.
- Sacrifice an Equipment: legal; Equipment goes to the graveyard; any attached
  creature loses its bonuses.
- Sacrifice an artifact creature: it dies; dies triggers fire.
- Sacrifice an artifact token: it leaves the battlefield and ceases to exist.
- Sacrifice an artifact with "can't be sacrificed": illegal.
- Sacrifice Aerial Toastmaster itself: illegal ("another").
- Ability is countered: artifact is gone; no assembly.
- Aerial Toastmaster leaves in response: ability still resolves and assembles.
- Contraption deck empty: no assembly; costs spent.
- Contraption deck has one card: one assembly.
- Sprocket choice: mandatory; the player picks one of the three.
- Assembling onto an occupied sprocket: legal; newest on top.
- Two activations: two sacrifices, two assemblies; they may use the same sprocket.
- The assembled Contraption enters the battlefield: enters events and replacement
  effects apply.
- The assembled Contraption later leaves: next one on the sprocket becomes top.
- Crank at beginning of combat: each Contraption the player controls is cranked;
  crank triggers go on the stack. Aerial Toastmaster itself is not a Contraption.
- Multiple Aerial Toastmasters: each can assemble; the sacrifice must be another
  artifact for each.
- Outside Unstable: explicit exclusion or recorded no-op; do not invent a Contraption
  from the library.
- The ability is activated on an opponent's turn: legal if the controller has
  priority.
- The ability's controller changes after activation: the assembly still happens for
  the original activator (the ability's controller at activation).
- The sacrificed artifact was also the only legal target of another effect: it is
  gone; that effect fizzles if it targeted it.

### Verification required (both seats)

- H and B: the cost requires another artifact and is paid at activation; the source
  can be gone at resolution without stopping the assembly.
- H and B: assemble uses the shared Contraption deck/sprocket/crank subsystem, not a
  counter or a library card.
- H and B: empty Contraption deck and non-Unstable game behavior are explicit.
- H and B: the card is flagged as Unstable-only.

### Shared primitives needed

- **[new]** `CONTRAPTION_SYSTEM`: separate Contraption deck, three sprockets,
  assemble, face-up assembled Contraptions, sprocket stacking, crank at beginning of
  combat.
- **[new]** `VARIANT_UNSTABLE`: explicit variant mode or recorded exclusion, shared by
  both seats.
- **[new]** Activated ability with a sacrifice-another-artifact cost, stack timing and
  source-independent resolution.
- **[new]** Sacrifice event distinct from destroy, with dies for artifact creatures
  and token cease-to-exist.
- **[new]** Flying enforcement in the shared combat model.
- **[partial]** `cardHasKeyword` recognizes `Flying`/`Assemble`; the table has a
  Treasure-sacrifice helper but no general artifact-sacrifice cost, and no Contraption
  state exists anywhere.

---

## 1190. Infiltrate

- **scryfall_id:** `c549b817-8ad6-44d0-9761-5e4ff9e62c71`
- **Name:** Infiltrate (NEM 33, common; Nemesis)
- **Cost / CMC:** `{U}` / 1
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

  > Target creature can't be blocked this turn.

### What must be implemented

1. **Target.** One target creature, chosen at cast. Any creature is legal (any
   controller, including the caster's own and the caster's opponent's). The target is
   rechecked on resolution; if it is illegal, the spell does not resolve.
   - The target must be a creature at cast and at resolution. If it stops being a
     creature (for example, a creature turned into a noncreature artifact), the spell
     fizzles.
   - Protection from blue matters: the spell is blue, and a blue spell cannot target a
     creature with protection from blue. Hexproof matters if the target is controlled
     by an opponent; shroud matters regardless of controller. Ward triggers on
     targeting; if unpaid, the spell is countered.
   - The target may be a token, a commander, a Vehicle that is currently a creature, or
     a creature that is also a planeswalker.
2. **Effect: "can't be blocked this turn."**
   - This is a continuous rule-modifying effect with the duration "this turn" (until
     the cleanup step). It is not an ability grant and not a keyword ability. It does
     not make the creature unblockable by removing it from combat; it makes the act of
     declaring a blocker for it illegal.
   - It applies to blocking declarations for the rest of the turn, including any extra
     combat phases that turn. It does not remove blockers that were already declared.
     If it is cast after blockers are declared, it has no effect on that combat; the
     creature remains blocked (or unblocked) as already determined.
   - It does not affect the creature's ability to block other creatures; it is a
     passive restriction on being blocked, not a restriction on blocking.
   - It does not affect targeting, damage, or noncombat interactions. It does not
     prevent the creature from being targeted by spells/abilities and does not grant
     hexproof/shroud.
   - If the creature changes controller, the effect stays on the object. If it leaves
     the battlefield and returns, it is a new object and no longer has the effect.
   - If the creature is phased out, the effect remains on the object and applies again
     when it phases in during the same turn. If the turn ends, the effect ends.
   - Interaction with "must be blocked if able": a creature that can't be blocked is
     not able to be blocked, so the "must be blocked" requirement cannot be satisfied;
     it just attacks unblocked. Interaction with "can block any number of creatures":
     the "can't be blocked" restriction still wins.
   - Interaction with effects that cause a creature to "become blocked" without
     declaring a blocker is governed by those effects, not by this spell; do not
     silently treat the creature as blockable or unblockable in those cases. Verify
     the specific interaction before implementing.
3. **Timing.** Instant. The meaningful window is after attackers are declared and
   before blockers are declared. It can also be cast in response to spells/abilities,
   but casting it after blockers does not unblock an already-blocked creature.
4. **Copies and redundancy.** A copy of the spell has the same target; if it resolves,
   the same restriction applies. Casting it twice is redundant (still "can't be
   blocked").
5. **No other abilities.** No additional costs, no modes, no X.

### Choices the seats must expose (H / B)

- **H:** which creature to target, and when to cast it (normally after attackers are
  declared, before blockers; or on a later combat's attacker).
- **B:** must use the same target legality and the same blocking restriction in the
  shared combat model. The bot must not set a bot-only "unblockable" boolean that
  bypasses the declare-blockers step, and must not apply the effect after blockers in
  a way that removes existing blockers.
- Neither seat may treat the effect as removing a creature from combat, granting
  hexproof, or making the creature unblockable forever.

### Edge cases

- Cast before blockers: no blocker can be declared for it; it attacks unblocked.
- Cast after blockers are declared: does not remove already-declared blockers; the
  creature stays blocked.
- Creature was already blocked: no effect on that combat.
- Extra combat later in the same turn: the effect persists and applies.
- Target changes controller: effect stays on the object.
- Target leaves and returns: new object; no effect.
- Target gains protection from blue in response: illegal target; spell fizzles.
- Target gains hexproof and is controlled by an opponent: illegal target (if you are
  the caster).
- Target has shroud: illegal.
- Target has ward: the spell is countered if the ward cost is not paid.
- Target stops being a creature in response: illegal target; spell fizzles.
- Target is a token: legal.
- Target is a commander: legal.
- Target is a Vehicle that is a creature: legal while it is a creature.
- Target is a creature that is also a planeswalker: legal.
- The spell is countered: no effect.
- The spell fizzles because the target is illegal: no effect.
- The creature has "must be blocked if able": it is unblockable in practice; no
  blocker is forced.
- An opponent controls a creature with "can block any number of creatures": it still
  cannot block the target.
- The creature is phased out when the spell resolves: the effect applies to the
  object; when it phases in that turn, it still can't be blocked.
- The turn ends (cleanup): the effect ends.
- The creature is attacking a planeswalker/battle: unblockable; combat damage goes to
  that permanent.

### Verification required (both seats)

- H and B: the spell is an instant with a creature target and a this-turn blocking
  restriction.
- H and B: casting before blockers prevents blocking; casting after blockers does not
  remove blockers.
- H and B: protection from blue, hexproof, shroud and ward are enforced.
- H and B: the effect does not grant hexproof, does not remove the creature from
  combat, and does not persist past the turn.

### Shared primitives needed

- **[new]** A real declare-blockers step with per-creature blocking restrictions
  ("can't be blocked", "must be blocked", "can block any number") enforced by both
  seats.
- **[new]** Continuous "this turn" duration on a rule-modifying effect, distinct from
  keyword grants and layer 6/7c.
- **[new]** Target legality by spell color (protection), hexproof, shroud and ward,
  rechecked at resolution.
- **[new]** "Creature" type check at cast and resolution.
- **[partial]** `getTargetingSpec` returns no spec for this Oracle text (no damage/
  destroy/exile/bounce), `parseCardEffects` tags nothing, and the table/bot combat
  models have no blocking state at all.

---

## Cross-cutting notes for this slice

- **Most of this slice cannot be played in the current table layer.** The table's
  combat is attack-only with one selected opponent, no declared blockers, no
  planeswalker/battle attack target and no attack-cost step. Onakke Oathkeeper's
  attack cost, Wall of Reverence's flying/defender, Mist-Syndicate Naga's unblocked
  attacker, Great Goblin's trample and Infiltrate's unblockability all require the
  same blocking/attack-target model. The bot has an even simpler heuristic. Extending
  one seat only would be a parity bug.
- **Variant cards need an explicit policy, not a silent no-op.** Tarnation needs
  Planechase; Aerial Toastmaster needs Unstable Contraptions. The correct outcome for
  a non-variant game is an explicit exclusion record (and no crash), not a card that
  enters play and does nothing. Marauders needs exclusion as a non-playable front
  card.
- **Counters are still one number.** Great Goblin (amass +1/+1), Subtle Strike
  (+1/+1 and −1/−1), and Wall of Reverence (power with counters) all require typed
  counters and placement replacements. The current `proliferate` touches only
  permanents with `counters > 0` and cannot represent −1/−1 or players.
- **The trigger layer is not shared.** Tarnation, Great Goblin, Mist-Syndicate Naga
  and Wall of Reverence all need real trigger dispatch with controller-at-trigger,
  optional "may", last-known information and source-independent resolution. The bot
  has no triggered-ability machinery; a bot-only direct draw, counters, token or life
  shortcut is not acceptable.
- **The layer system is missing.** Viridian Lorebearers (+X/+X until end of turn),
  Great Goblin (Goblin subtype and trample grant), Subtle Strike (−1/−1 and counters)
  and Infiltrate (this-turn blocking restriction) need continuous effects with
  durations and recomputation. A text flag baked into a card object would be wrong.
- **The token and copy engine is missing.** Great Goblin creates a 0/0 black Goblin
  Army token; Mist-Syndicate Naga creates a full copy of itself using copiable
  values. `buildTokenCard` supports only Treasure and a white 1/1 Spirit Soldier.
- **Target legality is a shared gate.** Viridian Lorebearers, Onakke Oathkeeper's
  graveyard ability, Wall of Reverence, Subtle Strike and Infiltrate all require
  protection by the source's color, hexproof/shroud/ward, "creature"/"creature you
  control"/"planeswalker card" target checks and rechecking at resolution. The
  current `getTargetingSpec` is text-hardcoded and permanent-only.
- **The Rust engine is not a fallback.** `src/game/` is an experimental data-driven
  core with a small card library, no combat, no damage events beyond its supported
  effects, no graveyard/exile zones and no layered continuous effects. None of the
  cards in this slice should be routed to it as an approximation; an unsupported card
  is rejected, which is the correct behavior.
- **Audit status.** All ten rows remain `pending`. Nothing in this file promotes a
  row, and no row should be promoted to `verified` until the shared primitives above
  exist and behavioral tests cover both **H** and **B** for the same resolver.

