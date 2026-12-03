# Batch 10, slice 10 — rules audit (data rows 991–1000)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 991–1000 excluding
  the header (batch 10, slice 10).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, keywords,
  P/T and printing were read from that table by `scryfall_id`. Every `scryfall_id` below
  is reproduced verbatim from the CSV/catalog row.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing | status |
| --- | --- | --- | --- | --- | --- |
| 991 | 10 | Playable Delusionary Hydra | c27dffce-908c-45cf-bfe5-67af12467321 | SUNF, common, #30 | pending |
| 992 | 10 | Rhuk, Hexgold Nabber | d7c25806-1da6-4789-a17e-d2440184ec40 | ONE, rare, #407 | pending |
| 993 | 10 | Wicked // Cursed | 6929750f-cf08-4e3e-83b0-076e1f6fa8e0 | PLST, common, #TWOE-17 | pending |
| 994 | 10 | Anya, Merciless Angel | 0526277f-538b-42d0-8c75-c390f599b94e | MKC, mythic, #199 | pending |
| 995 | 10 | Rapid Hybridization | ccda5bda-5afd-4548-bd48-12c780bfa68b | SOC, uncommon, #198 | pending |
| 996 | 10 | Lashwrithe | de21d433-5c2c-49c0-80d1-bf6e8471f9d4 | C14, rare, #245 | pending |
| 997 | 10 | Cabal Stronghold | 0bda51ef-ee3e-48d4-92e2-c9083bbe0f80 | DOM, rare, #238 | pending |
| 998 | 10 | Battered Golem | f69add35-c529-4b30-8e64-f09b8308432f | 5DN, common, #106 | pending |
| 999 | 10 | Tattered Mummy | 4c006ad5-db2b-42c6-8018-660e08f18f50 | GN2, common, #34 | pending |
| 1000 | 10 | Copper Longlegs | f8855fbf-4f1e-4c44-9653-bbbfc3f2fafd | ONE, common, #165 | pending |

## Shared primitive inventory (what exists today)

Observed in this tree. These are the only reusable pieces the cards below may build on,
and several of them are narrower than their names suggest.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` / `canPayMana` / `spendMana` — colored, colorless, generic
    and two-color hybrid payment from a fixed pool. **Phyrexian symbols are collapsed to
    their colored half** (`if (isManaColor(left) && right === 'P') colored[left] += 1`),
    so `{B/P}` is currently priced as a hard `{B}` and the 2-life alternative is lost.
    There is no X announcement and no "pay life instead" cost pipeline.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus **one unsigned
    numeric counter value**. That number is reused as loyalty for planeswalkers. There is
    no typed counter store, no separate +1/+1 vs -1/-1 layer, no counter-kind selection,
    and no base-power/toughness setting.
  - `cardHasKeyword(card, keyword)` — a text/keyword-column matcher. It is not an
    enforcement engine: it cannot restrict blockers (flying/reach), schedule a first
    strike step, or apply indestructible/trample.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`, `isInstantSpeed`, `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` — upkeep/end step only, and only for `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`. It has no attack trigger, death trigger,
    "artifact enters" trigger, graveyard trigger or intervening-if support.
  - `parseCardEffects` / `ParsedCardEffect` — a **text matcher**, not a resolver. It tags
    `draw`, `gain_life`, `lose_life`, `scry`, `surveil`, `tutor`, `create_token`,
    `proliferate`, `destroy_or_exile_target`, `counter_spell`, `damage`. It is
    zone-, trigger-, target- and condition-blind. Critically, `castSpell` in `Show.tsx`
    runs `parseCardEffects` on every **permanent** card and treats the result as
    enters-the-battlefield effects, so a trigger sentence such as Tattered Mummy's
    "each opponent loses 2 life" or Copper Longlegs' "Proliferate" is currently applied
    on cast. That is a false positive, not support.
  - `getTargetingSpec(card)` — only for instant/sorcery, and only destroy/exile/bounce
    of a **permanent** or damage. It has no "target creature" filter (so it would let
    Rapid Hybridization target a noncreature permanent) and no activated-ability
    targeting.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`, `mana-activation`,
    `land-search` (Sakura-Tribe Elder / Wood Elves only), `battlefield-entries`,
    `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `equipment.ts` — a pure equipment model, but explicitly limited: generic and basic
    colored **Equip** costs only (it rejects hybrid/Phyrexian/X), grants only
    haste/shroud/hexproof static keywords, and models no living weapon, no dynamic
    "+1/+1 for each ..." bonus, no attach-by-effect, no control-change handling.
  - `trigger-stack.ts` — a real triggered-ability core (`PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`). It does not model
    targets on triggers, intervening-if rechecks, delayed triggers, copies, replacement
    effects, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (caster and opponents),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. There is no life-loss event bus, no "each player"
    primitive for effects, no typed counters, no attachments, no layers.
  - `buildTokenCard` builds only a colorless Treasure and a white 1/1 Spirit Soldier.
    It ignores the parsed token's size, color and type beyond the name, so every
    `create_token` result becomes a 1/1 white Spirit-like token.
  - Proliferate is implemented as "increment the single `counters` number on every
    permanent that has `counters > 0`" — it is not a choose-any-number action, does not
    include players, and has no counter kinds.
  - Counters are one numeric `counters` field per permanent, reused as loyalty and as
    +1/+1. No `-1/-1`, no poison/experience/energy on players, no counter-kind UI.
  - `equippedMap` is a `{ equipmentUid: creatureUid }` UI map. `equipment.ts` is not
    wired into resolution: equip is a free manual "Equip" button (no cost, no timing,
    no bonus application), and no code applies the equipped creature's bonuses.
  - `untapAll` untaps every permanent at the untap step. There is no per-permanent
    untap-step predicate and no untap-step hook.
  - Combat is attack-only on the human side: no declared blockers, no blocking
    creature identity, no flying/reach/first strike enforcement, no trample.
  - Opponents (`OpponentState` in `botEngine.ts`) carry `life`, `poison`,
    `commanderDamage` and a per-opponent battlefield, but **not each player's starting
    life total**. Commander pods create three opponents; other formats create one.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simplified combat model with
    `lifelink` on `IncomingAttacker`, a heuristic blocker (`defendAgainst`, no retained
    blocker identity, no flying/reach/trample), and two narrow custom events
    (`damage_you`, `remove_your_permanent`). No stack, no priority, no triggered-ability
    machinery, no typed counters, no additional/alternative costs, no Phyrexian mana, no
    X costs, no dice, no attachments, no layers, no stickers/tickets, no Role tokens, no
    proliferate on players.

Missing across both seats (required by at least one card in this slice):

- A **layer / continuous-effect system** with a source, affected objects, a layer and a
  duration, recomputed when control, types or the battlefield change. Needed by Wicked
  (layer 7c), Cursed (layer 7b), Lashwrithe (layer 7c, dynamic count) and Playable
  Delusionary Hydra's P/T stickers (a P/T-setting effect, timestamp ordered).
- **Typed counters**: per-kind counts on permanents and on players (poison, experience,
  energy), loyalty vs +1/+1 vs -1/-1 separation, and a choose-any-number proliferate
  resolver. Needed by Copper Longlegs, and by Lashwrithe/Anya/stickers through P/T.
- A **real attachment model** shared by rules and UI: Equipment and Auras have an
  attached-to object identity, legality (creature / enchant creature), attach-by-effect
  (no target, no equip cost), unattach on zone change, control changes, and "equipped"
  predicates. Needed by Rhuk, Lashwrithe and Wicked // Cursed.
- **Triggered abilities beyond upkeep/end**: attack triggers, dies triggers,
  battlefield→graveyard triggers, "an artifact enters" triggers, and optional "you may"
  triggers, with correct APNAP ordering and last-known-information capture. Needed by
  Rhuk, Wicked, Battered Golem and Tattered Mummy.
- **Keyword enforcement as rules, not text**: trample damage assignment, haste,
  flying/reach blocking restrictions, indestructible, and "can't be regenerated".
  Needed by Rhuk, Anya, Copper Longlegs and Rapid Hybridization.
- **Token infrastructure**: typed token definitions (Frog Lizard 3/3 green; Phyrexian
  Germ 0/0 black; Role Aura tokens with two faces), creation attached to a target,
  token LKI, and token zone-change (cease to exist) semantics.
- **An outside-the-game sticker layer**: sticker sheets, per-player ticket resource,
  "put a sticker" action, ability stickers that join the ability/trigger systems, P/T
  P/T-setting sticker effects (timestamp ordered, counters apply after), and the
  sticker uniqueness/zone rules. Needed by Playable
  Delusionary Hydra.
- **Mana-model extensions**: Phyrexian mana paid with either the color or 2 life (per
  symbol, as a cost), colorless `{C}` production, and "basic Swamp" counting for
  Cabal Stronghold and Lashwrithe.
- **Player life model extensions**: per-player starting life total, strict fractional
  "less than half", opponent enumeration, life-loss events, and "each opponent loses N".
  Needed by Anya, Tattered Mummy, Wicked and Cabal Stronghold's opponents.
- **State-based actions / replacement effects**: lethal damage, toughness 0, Aura on an
  illegal permanent, Role uniqueness, indestructible, regeneration shields, and
  "would be destroyed → exile instead". Needed by Wicked, Rapid Hybridization and Anya.

---

## 1. Playable Delusionary Hydra

- **Name / id:** Playable Delusionary Hydra — `c27dffce-908c-45cf-bfe5-67af12467321`
  (SUNF, common, #30; set name "Unfinity Sticker Sheets")
- **Cost / type:** no mana cost; type line `Stickers`; no colors, no color identity,
  mana value 0, no P/T, no keywords
- **Oracle text:**

  > {TK}{TK} — {T}: Draw a card, then discard a card.
  > {TK}{TK}{TK}{TK} — Whenever this creature attacks, you gain 3 life and draw a card.
  > {TK}{TK} — 1/5
  > {TK}{TK}{TK} — 4/4

### Characteristics

This row is a **sticker sheet**, not a playable card. Scryfall catalogs sticker sheets
as cards of type `Stickers` so they can be referenced by Unfinity effects, but a sheet
has no mana cost, no card types, no P/T and is never cast, never a spell, never a
permanent, and never in a library, hand, graveyard, exile or command zone. It lives
outside the game and is chosen when a "put a sticker" instruction is applied. The Oracle
text is a list of four sticker options, each with a ticket cost (`{TK}` symbols) and an
effect. Two options are **ability stickers** (costs 2 and 4 tickets); two are
**power/toughness stickers** (costs 2 and 3 tickets). No name sticker or art sticker is
present on this sheet.

### What must be implemented

**Sticker-sheet object and outside-the-game zone**
- A sheet object with a stable identity, owner and an ordered list of sticker lines.
  Each line must carry: line id, sticker kind (`ability` / `power_toughness` / `name` /
  `art`), ticket cost, and payload (rules text for ability stickers; power/toughness for
  P/T stickers; name/art text for the others).
- The sheet must exist in a dedicated outside-the-game/sideboard collection per player.
  It must not be shuffled into a library, drawn, discarded, milled, counted by "cards in
  your library/hand/graveyard", or be a legal target for "destroy target permanent".
- `{TK}` is a **ticket symbol**, not mana and not generic mana. `parseManaCostDetailed`
  must never be applied to these lines, and the sheet must be excluded from mana-value
  and castability checks. (The current `canPlayCardNow` path must not treat a
  `Stickers` type as castable just because its cost string happens to parse.)
- The four lines must parse deterministically: 2-ticket tap-draw-discard ability;
  4-ticket attack life-and-draw ability; 2-ticket 1/5; 3-ticket 4/4.

**Ticket resource**
- A per-player ticket pool. The **object's owner** must pay the sticker's ticket cost
  shown as a number in a `{TK}` symbol. The player told to put the sticker chooses the
  sticker, but the owner pays; if the owner lacks enough tickets, the sticker cannot be
  placed. Tickets are not counters on a permanent and are not life or mana.
- The format/game setup must define the starting ticket amount and every way tickets are
  gained (the sticker rules themselves do not define a starting pool; Unfinity card
  effects grant tickets). That rule must be one shared constant/resolver used by both
  seats.

**"Put a sticker" action**
- One shared action: the player chooses a sticker they can access that is not already on
  an object they own, chooses an object **they own**, pays the ticket cost (by the
  object's owner), and applies the sticker. The action must be usable from any effect
  that says "put a sticker on"; the sheet choice, line choice, payment and placement
  must be the same transaction for human and bot.
- The sticker rules restrict placement by **ownership only**; they do not restrict by
  object type or land-ness. Any "target nonland permanent you own" style restriction in
  this application comes from the specific effect that instructs the sticker placement,
  and must be enforced by that effect. Do not hard-code "nonland permanent" into the
  sticker primitive.
- Each sticker is a unique item (two stickers are never the same even with identical
  text); a sticker can be on only one of the player's objects at a time. Moving an
  already-applied sticker to another object does not repay its ticket cost; removing and
  re-placing it requires a new payment.
- A sticker cannot be moved once applied except by an effect that says so; re-applying
  is a new placement.

**Ability stickers (general)**
- The stickered object **gains the printed ability** (an ability-adding effect). Bind
  "this creature" to the object the sticker is on. Stickers are retained in public
  zones and apply there, so a card in a graveyard or exile with an ability sticker has
  that ability for effects that inspect those zones; stickers are not retained in hidden
  zones, so a card moved to hand or library loses them.
- Special rule 123.7a: an effect that refers to the stickered ability still applies to
  the object even if the object lacks the ability because of another effect (e.g., "if
  this creature has <that ability>"). This must be encoded; it is not ordinary
  ability-removal behavior.
- Stickers are not copiable, so a copy of the object does not gain the sticker's
  abilities or P/T (see the copy edge case).

**Ability sticker — `{T}: Draw a card, then discard a card.`**
- It is a normal activated ability (not a mana ability): tap as the cost, instant speed,
  and subject to the `{T}` timing rules — a creature cannot use a `{T}` ability unless it
  has been controlled continuously since its controller's most recent turn began (or has
  haste). A noncreature permanent is not subject to summoning sickness. Summoning
  sickness must be enforced by the shared activated-ability resolver, not the sticker
  code.
- Resolution is sequential: draw one card, then discard one card. The draw is mandatory;
  the discard is mandatory. If the library is empty when the draw is attempted, the
  player loses the game during the next state-based-action check, so the discard is not
  performed. If the player has no cards in hand after drawing, the discard is a no-op.

**Ability sticker — `Whenever this creature attacks, you gain 3 life and draw a card.`**
- Grant a triggered ability to the object. It triggers only if the object is a creature
  and is declared as an attacker; the trigger goes on the stack after attackers are
  declared. It is not an enters-the-battlefield effect and must not fire when the
  sticker is applied.
- On resolution, the controller gains 3 life and draws a card. Both effects happen; life
  gain is not damage and cannot be prevented as damage. If the library is empty on the
  draw, the player loses. If the permanent has left the battlefield or is no longer a
  creature by resolution, the trigger still resolves (it only needed to be an attacking
  creature at trigger time) and the controller still gains life and draws.
- Multiple attack triggers from multiple stickers/abilities are separate triggers and
  resolve independently.

**P/T sticker — `1/5` and `4/4`**
- A P/T sticker **sets** the object's power and toughness to the printed values (5 and
  1, or 4 and 4). It is a P/T-setting effect (layer 7b), not a counter and not a
  pump/delta. It applies to a creature, and to a creature or Vehicle card outside the
  battlefield; on a noncreature permanent that is not such a card it has no effect until
  the object becomes a creature (or is a Vehicle card outside the battlefield).
- Counters and other modifiers apply after the setting effect (layer 7c): a `4/4` sticker
  plus one +1/+1 counter and a +0/+1 anthem is 5/5. Multiple P/T stickers on the same
  object are applied in **timestamp order** within layer 7b, so the most recently
  applied one sets the values; do not add them and do not silently keep both.
- The sticker must store power and toughness separately (5/1 or 4/4), not a single
  delta.
- Toughness from a P/T sticker is used for lethal-damage and toughness-0 state-based
  actions, after all applicable effects.
- A P/T sticker plus a Cursed Role (which sets base P/T to 1/1) are both P/T-setting
  effects; the official timestamp/sublayer order decides which value applies. Do not
  assume the Role or the sticker always wins.

### Choices the seats must expose

- Human: when an effect lets them put a sticker on, choose the sheet, the line and the
  legal target object they own (subject to the effect's own target restriction — usually
  "target nonland permanent you own"); choose whether to spend tickets on the tap-draw
  ability versus the attack trigger versus P/T. Which line is worth it is contextual.
- Bot: value tickets against the board; prefer the attack trigger on an evasive creature
  or the P/T sticker on a creature that will attack/block; never spend tickets it does
  not have; never treat the sheet as a castable card.
- Both seats need the same sheet/line/target prompts. The human UI cannot be the only
  place stickers exist.

### Edge cases

- The sheet is dealt into a hand or put into a library by a bug or a sandbox action →
  it must not be castable, must not be a permanent, and must not be counted as a card.
- A sticker is applied to a noncreature permanent: the ability sticker still functions
  (a noncreature artifact can use `{T}: Draw...`), the attack trigger simply never fires
  unless it becomes a creature and attacks, and the P/T sticker is inert until it is a
  creature.
- A sticker is applied to a permanent that already has a sticker of the same kind →
  ability stickers stack (each grants its own ability); P/T stickers are timestamp
  ordered (the newest sets the values). The engine must be explicit per kind.
- A sticker is applied to an object the player does **not** own → illegal; the portion
  of the effect has no result. The object's owner, not the acting player, pays tickets.
- A sticker is already on one of the player's objects and the player tries to place the
  same sticker on another of their objects → illegal; each sticker can be on only one
  owned object at a time.
- The object with an ability sticker loses all abilities → the granted ability is lost
  (it is an ability-adding effect); special rule 123.7a still lets effects that refer to
  that ability apply. Regaining abilities does not re-grant the sticker ability unless
  the sticker effect is still present.
- The object becomes a copy of another creature → stickers are not copiable, so the copy
  does not gain the sticker's granted ability or P/T; the original object's stickers are
  overwritten/covered by the copy effect per the copy rules.
- The object moves to a **public** zone (graveyard, exile, command) → stickers are
  retained and apply to the object in that zone: an ability sticker still grants its
  ability, a name sticker still changes the name, and a creature/Vehicle card's P/T
  sticker still sets its P/T. The object moving to a **hidden** zone (hand, library) →
  stickers are not retained and the card has none when it later becomes public again.
- A melded or merged permanent with stickers leaves to a public zone → stickers go to
  the melded/merged permanent and, when it leaves, its owner chooses which one of the
  resulting objects retains them.
- A player has fewer tickets than the line's cost → the action is illegal; no partial
  payment and no sticker.
- The `{T}` sticker ability is used on a summoning-sick creature without haste → illegal.
- The draw from the `{T}` ability empties the library → the player loses before the
  discard; do not show a discard prompt.
- The attack trigger fires, then the creature is destroyed before the trigger resolves →
  the controller still gains 3 life and draws (the trigger was already on the stack).
- Two attack triggers from the same creature (two stickers) → both resolve; life gain
  and draws are separate.
- A `4/4` sticker on a 0/1 with one damage marked → P/T becomes 4/4, damage is still
  marked, it survives. A `1/5` sticker on a 6/6 with 5 damage marked → P/T becomes 1/5,
  five damage is lethal → it dies; state-based actions use the new toughness.
- A P/T sticker plus a Cursed Role (base 1/1) → both are P/T-setting effects; the
  official timestamp/sublayer order decides which value applies. The resolver must use
  timestamps, not list order of cards.
- A P/T sticker plus a +1/+1 counter → set first, then the counter modifies: `1/5` plus
  one counter is 2/6; `4/4` plus one counter is 5/5.
- A noncreature permanent with a P/T sticker becomes a creature later → the P/T sticker
  now sets its P/T; if the sticker was on a noncreature artifact that animates, use the
  stored 5/1 or 4/4.

### Shared primitives needed

- **Existing to reuse:** `trigger-stack.ts` for the attack trigger; `isPermanentCard`,
  `cardHasKeyword` only as hints; the zone model (to prove the sheet is not in a zone).
- **Missing:**
  - Sticker-sheet objects and an outside-the-game collection per player.
  - A ticket pool and a shared "pay tickets to put a sticker" transaction.
  - Sticker parsing into typed lines (ability vs P/T vs name/art).
  - Ability stickers integrated into the shared activated-ability and trigger systems,
    including `{T}` timing and summoning sickness.
  - A P/T-setting sticker effect (sets P/T, timestamp order, counters apply after),
    with separate power and toughness.
  - The multiple-sticker and zone-change rules, shared by both seats.
  - Copy-effect handling for stickers.

---

## 2. Rhuk, Hexgold Nabber

- **Name / id:** Rhuk, Hexgold Nabber — `d7c25806-1da6-4789-a17e-d2440184ec40`
  (ONE, rare, #407)
- **Cost / type:** `{2}{R}`; Legendary Creature — Goblin Rebel; red; 2/2; mana value 3
- **Keywords:** Trample, Haste
- **Oracle text:**

  > Trample, haste
  > Whenever an equipped creature you control other than Rhuk attacks or dies, you may attach all Equipment attached to that creature to Rhuk.

### Characteristics

A 2/2 legendary red Goblin Rebel with trample and haste. It is a normal creature in
combat and can be equipped. Both keywords are abilities that must actually be enforced,
and its single triggered ability is a dual-event trigger (attacks or dies) with an
optional effect and an attachment move that does not target and does not pay equip costs.

### What must be implemented

**Trample**
- A combat damage assignment rule: after assigning lethal damage to all declared
  blockers, the excess is dealt to the defending player (or planeswalker/battle being
  attacked). With multiple blockers, lethal must be assigned to each in order before
  excess. With no blockers, all damage goes to the defender.
- Trample interacts with deathtouch (one damage is lethal), damage prevention, and
  protection (a blocker with protection from the attacker still must be assigned at
  least 1 damage, which is prevented, before the excess can trample over; the exact rule
  must be implemented).
- The current model has no blocking and no trample, so this must be built first.

**Haste**
- Rhuk can attack and use `{T}` abilities on the turn it enters. Summoning sickness must
  consult the keyword through the shared keyword-enforcement layer, not a text match in
  one seat.

**Triggered ability — "Whenever an equipped creature you control other than Rhuk attacks or dies, you may attach all Equipment attached to that creature to Rhuk."**
- The trigger has two event types: (a) an equipped creature the ability's controller
  controls is **declared as an attacker**; (b) such a creature **dies** (is put into a
  graveyard from the battlefield). It is one ability with an "or", not two cards.
- "Equipped creature" means a creature with at least one Equipment attached to it at the
  time of the event. An Equipment attached to a permanent that is not a creature does
  not make it an equipped creature; an Equipment that is on the battlefield but
  unattached does not count.
- "you control" is evaluated for the trigger's controller (the controller of Rhuk at the
  time of the event). If the equipped creature changes controller before the event, it
  may no longer satisfy "you control". If Rhuk changes controller, the controller of the
  trigger is whoever controlled Rhuk when it triggered.
- "other than Rhuk" excludes Rhuk itself. If Rhuk is equipped and attacks or dies, this
  ability does not trigger from that event. If Rhuk and another equipped creature die
  simultaneously, the other creature's death still triggers the ability (see edge cases
  for the case where Rhuk is already gone).
- "you may" — the choice is made on resolution. Declining is legal.
- Effect: attach **all Equipment attached to that creature** to Rhuk. This is
  attach-by-effect: it does not target, does not use the equip ability, does not pay an
  equip cost, does not require sorcery timing, and does not care whether Rhuk is tapped,
  attacking, blocking or summoning sick. The Equipment simply move from the other
  creature to Rhuk.
- The choice is **all or none**: if the creature has more than one Equipment attached,
  the player must attach all of them or decline the whole effect. Do not offer a
  per-Equipment pick. (A legality failure that prevents one Equipment from being
  attached is separate from the voluntary choice; see below.)
- The set of Equipment must be captured correctly for both events:
  - **Attack case:** at resolution the attacking creature is normally still on the
    battlefield; the resolver attaches the Equipment currently attached to it (which may
    be fewer than at trigger time if an Equipment was moved in response). Equipment that
    are no longer attached to it are not moved.
  - **Dies case:** when the creature leaves the battlefield, its Equipment immediately
    become unattached. A naive "what is attached right now" lookup at resolution finds
    nothing and silently does nothing. The engine must use **last known information**
    (the set attached to the creature immediately before it left the battlefield) and
    attach every such Equipment that is still on the battlefield to Rhuk. This is the
    central implementation trap on the card.
- Legal attachment targets: Equipment can be attached only to a creature. If Rhuk has
  stopped being a creature, or has protection from artifacts, or has "can't be
  equipped", or the Equipment has "can't be attached to Rhuk", that Equipment stays
  where it is. A legality failure on one Equipment does not stop the others from
  attaching (this is distinct from the voluntary all-or-none choice above).
- If Rhuk is no longer on the battlefield when the ability resolves, nothing is attached
  (the Equipment stay on the battlefield, unattached).
- Each Equipment's own "becomes attached/unattached" triggers must fire normally as the
  attachment state changes.

### Choices the seats must expose

- Human: whether to use the "may" (usually yes, but declining can matter if the
  Equipment's controller or bonuses are unfavorable), and which of multiple simultaneous
  triggers to resolve first when ordering matters.
- Bot: evaluate whether moving the Equipment to Rhuk improves its attack/defense now;
  account for the attacking creature losing bonuses before combat damage; do not move
  Equipment onto a Rhuk that has left or can't be equipped.
- Both seats must see the same "attach all" result, with the same legality checks; the
  human UI may not hand-place the Equipment for free.

### Edge cases

- Rhuk itself is the equipped creature that attacks or dies → no trigger.
- The equipped creature attacks, then is destroyed before the trigger resolves → the
  attack trigger still resolves, but the Equipment are already unattached; only
  Equipment still attached to it move (normally none), so the trigger does nothing. The
  dies trigger may also have triggered from the same destruction, with LKI, and can move
  the Equipment then.
- Rhuk and the equipped creature die simultaneously → the other creature's dies trigger
  still triggers. Rhuk is no longer on the battlefield, so "attach to Rhuk" is
  impossible and the ability does nothing. The Equipment remain on the battlefield
  unattached (they do not follow the dead creature to the graveyard).
- The equipped creature dies and one of its Equipment is also destroyed in the same
  event → only Equipment still on the battlefield can be attached.
- The equipped creature changes controller in response to its own attack trigger → "you
  control" was true at trigger time; the trigger is already on the stack and resolves
  for the original controller. At resolution the Equipment attached to that creature
  move to Rhuk (which may be controlled by a different player than the creature's new
  controller).
- Rhuk changes controller before the trigger resolves → the ability's controller is
  unchanged (determined at trigger time); it still attaches to Rhuk.
- The attacking equipped creature has multiple Equipment → all are attached to Rhuk.
- An Equipment has "can't be attached to Rhuk" / Rhuk has protection from artifacts or
  "can't be equipped" → those Equipment stay.
- Rhuk has left the battlefield, is a noncreature permanent, or is phased out →
  attachment fails; nothing moves.
- The Equipment is a token (Equipment tokens exist) → it can be attached and later
  ceases to exist when it leaves; normal token rules.
- The equipped creature is a token → it can be equipped and can die; LKI still works.
- Rhuk is itself equipped with multiple Equipment → it can hold any number, one per
  Equipment; no per-creature Equipment limit.
- An Equipment has an attached-state trigger ("when this becomes attached, ...") → it
  triggers as the effect attaches it.
- The equipped creature's "dies" event is replaced by exile (e.g., "if it would die,
  exile it instead") → it did not die, so the dies trigger does not fire. If it is
  destroyed and sent to the command zone instead (commander), it did not go to the
  graveyard, so no dies trigger.
- Trample: Rhuk attacks and is blocked by a 1/2 → assign 1 lethal, 1 tramples to the
  player; with deathtouch, 1 damage is lethal and the rest tramples. If the blocker has
  protection from red, damage to it is prevented; the exact trample assignment must use
  the CR rule.
- Haste: Rhuk attacks the turn it enters; if it gains summoning sickness some other way
  (it can't, but an effect could remove haste), it cannot attack.

### Shared primitives needed

- **Existing to reuse:** `equipment.ts` is the closest model, but only for static equip
  costs and keywords; `trigger-stack.ts`; the `equippedMap` concept.
- **Missing:**
  - Attachment as a rules object (attached-to identity, legality, unattach on zone
    change, control-change handling), wired into both seats.
  - **Attach-by-effect** (no target, no cost, no timing) and "attach all" batch with
    per-Equipment legality.
  - **Last-known-information** capture for the dies case.
  - Attack-declaration and dies events exposed to the trigger system.
  - Optional ("you may") triggers and APNAP ordering.
  - Trample and haste enforcement in the combat engine (human and bot).
  - A real blocking model on the human side before trample/flying can be exercised.

---

## 3. Wicked // Cursed

- **Name / id:** Wicked // Cursed — `6929750f-cf08-4e3e-83b0-076e1f6fa8e0`
  (PLST, common, #TWOE-17; set name "The List")
- **Cost / type:** no mana cost; type line
  `Token Enchantment — Aura Role // Token Enchantment — Aura Role`; colorless, no color
  identity, mana value 0, no P/T
- **Keywords:** Enchant (from the catalog keyword column)
- **Oracle text (both faces, as cataloged):**

  > Enchant creature
  > Enchanted creature gets +1/+1.
  > When this Aura is put into a graveyard from the battlefield, each opponent loses 1 life.
  > —
  > Enchant creature
  > Enchanted creature has base power and toughness 1/1.

### Characteristics

This row is a **double-faced Role token card**, not a castable card. The front face is
**Wicked**, the back face is **Cursed**. Each face is an Aura Role enchantment token with
"Enchant creature". Wicked gives +1/+1 and has a battlefield→graveyard trigger; Cursed
sets base power and toughness to 1/1. The two faces are used by different Role-creating
effects; a token's back face is only used when an effect creates that named Role. Token
cards are created directly onto the battlefield (attached), never cast, and cease to
exist when they leave the battlefield.

### What must be implemented

**Token-card / two-face model**
- A token definition with two faces and separate names, type lines, Oracle text and
  characteristics. Creating a "Wicked Role" uses the front face; creating a "Cursed
  Role" uses the back face. The engine must not merge the two faces or treat the row as
  one permanent with both abilities.
- The tokens are colorless enchantment Aura tokens with the Role subtype. They are
  tokens: they are not cards, are not in a deck, and cease to exist when they leave the
  battlefield (after the zone-change event, which the trigger can still use).
- The token is created **attached** to a target creature (the creating effect says
  "attached to target creature you control"). The creation path must support an
  attached-to value and must target; if the target is illegal on resolution, no token is
  created. The token's controller is the player who created it; its owner is that player
  as well (tokens have no card owner, but the controller/owner for zone moves is the
  creating player).

**Aura attachment and legality**
- "Enchant creature" restricts what the Aura can be attached to: a creature on the
  battlefield, controlled by any player unless the creating effect restricts it. Aura
  attachment via a spell/ability targets; attachment as a token is created attached.
- If the enchanted permanent stops being a creature, the Aura is put into its owner's
  graveyard as a state-based action. That is a battlefield→graveyard move and **triggers
  Wicked's graveyard ability** (an important interaction).
- If the enchanted creature leaves the battlefield, the Aura is put into its owner's
  graveyard (not exiled), triggering Wicked.
- Protection from enchantments / "can't be enchanted" / shroud-like effects can prevent
  the Aura from being attached or cause it to fall off; the exact legality checks must
  be shared. If the permanent can't legally be enchanted by the Role at the time the
  creating effect resolves, **no token is created** (the creation checks legality before
  making the token). Hexproof and shroud do not stop an attachment that doesn't target
  (a Role token created already attached), but protection from enchantments does stop
  the Aura from being attached.
- If an Aura is attached to an illegal permanent for any other reason, it is put into
  the graveyard by state-based actions.

**Role uniqueness (shared special rule)**
- The limit is **per controller, not per permanent**: a permanent may have one Role
  controlled by each player, and Roles controlled by different players may coexist on the
  same permanent. Do not enforce a one-Role-per-creature cap.
- If a permanent has more than one Role controlled by the **same player**, a state-based
  action is applied after the event: all but the one with the most recent timestamp are
  put into their owners' graveyards. If two or more Roles from that player became
  attached simultaneously (same timestamp), that player chooses which one to keep. The
  removed Role's battlefield→graveyard trigger (Wicked) fires.
- The rule applies to **all** Roles, not just these two; the engine needs a general Role
  subtype check plus a per-controller grouping and timestamp comparison.
- Consequence for this card: a Wicked Role controlled by player A and a Cursed Role
  controlled by player B can both be attached to the same creature and both apply. Only
  a second Role from the *same* player displaces the first.

**Wicked front — `Enchanted creature gets +1/+1.`**
- A layer 7c continuous effect from the Aura, applying to the enchanted creature. It
  applies regardless of who controls the Aura or the creature, persists as long as the
  Aura is attached to a creature, and ends immediately if the Aura unattaches or leaves.
- Multiple Wicked Roles controlled by the same player cannot coexist on one permanent
  because of the Role rule, but Wicked Roles controlled by different players, and a
  Wicked Role plus other non-Role Auras, can coexist and their bonuses stack.
- The +1/+1 is a 7c modifier, not a counter and not base P/T; it applies after layer 7b
  (Cursed, base P/T setting) and before layer 7d (switching).

**Wicked front — `When this Aura is put into a graveyard from the battlefield, each opponent loses 1 life.`**
- A triggered ability on a leaves-the-battlefield event restricted to the graveyard
  destination. It triggers for destroy, sacrifice, state-based unattachment (creature
  stopped being a creature, Aura became illegal), and the Role-uniqueness replacement.
  It does **not** trigger if the Aura is exiled, returned to hand, or otherwise leaves
  the battlefield for a non-graveyard zone.
- The trigger's controller is the player who controlled the Aura when it was put into the
  graveyard. "Each opponent" is relative to that player, not the creature's controller.
- Life loss, not damage: it cannot be prevented by damage prevention; "you can't lose
  life"/"your life total can't change" effects stop it; it triggers "whenever a player
  loses life" effects.
- If the Aura is a token, it ceases to exist after the zone change, but the trigger is
  already on the stack and resolves using the last known information (controller).
- Multiple Wicked Roles dying at once produce multiple triggers, each draining each
  opponent 1.

**Cursed back — `Enchanted creature has base power and toughness 1/1.`**
- A layer 7b continuous effect that **sets** the enchanted creature's base power and
  toughness to 1/1. Counters and other modifiers apply after it: a 4/4 with Cursed and a
  +1/+1 counter is 2/2; with an anthem +1/+1 it is 2/2; with a P/T-setting sticker the
  timestamp order between the two P/T-setting effects decides.
- It does not set the creature's types or abilities; it only changes base P/T. It does
  not remove counters. It does not prevent the creature from being a copy of something;
  layer order and timestamps handle that.
- If the creature's base P/T is referenced by another effect, it sees 1/1.
- The effect ends when the Aura unattaches/leaves; the creature reverts to its other
  base P/T.

### Choices the seats must expose

- Human: when multiple Roles from the same player become attached at the same time, that
  player chooses which one to keep (the others go to the graveyard and may drain); when
  a newer Role displaces an older one, the timestamp rule is automatic and there is no
  choice. Roles from different players coexist without a choice. When creating a Role,
  choose the target creature; no other optional choices on these faces.
- Bot: when a simultaneous same-player Role event requires a choice, choose the Role
  that maximizes its position, weighing Wicked's +1/+1 and death drain versus Cursed's
  base-P/T reduction; do not treat a different player's Role as a duplicate.
- Both seats must be able to create the correct face for a "Wicked Role" or "Cursed
  Role" instruction; the token catalog must be shared.

### Edge cases

- The enchanted creature stops being a creature (e.g., a Vehicle that stops being
  crewed, an animated permanent that stops being a creature) → the Aura is put into the
  graveyard and Wicked triggers.
- The enchanted creature leaves the battlefield → Aura to graveyard + Wicked trigger.
- The enchanted creature phases out → the Aura phases out with it. Phasing is not a zone
  change, so the Aura is not put into a graveyard and Wicked does not trigger.
- The Aura is destroyed and a replacement effect exiles it instead → no trigger.
- The Aura is returned to hand by a bounce → no trigger.
- The creature gains protection from enchantments after the Aura is attached → the Aura
  falls off (state-based) → trigger.
- A second Role from the same player is created attached to the same creature → the
  newer timestamp stays and the older Role goes to its owner's graveyard (automatic); if
  the two became attached simultaneously, that player chooses. If the removed Role was
  Wicked, each opponent loses 1.
- Wicked and Cursed Role tokens are both Roles; if the **same player** controls both on
  one permanent, the uniqueness rule removes the older one, but if they are controlled
  by different players both stay and both apply.
- A Cursed Role on a creature with a +1/+1 counter → base 1/1, then counter → 2/2. On a
  creature with a -1/-1 counter → base 1/1, then -1/-1 → 0/0 → dies.
- A Cursed Role on a 0/0 token with a +1/+1 counter → base 1/1 then counter → 2/2
  (survives).
- A Cursed Role plus a "set base P/T to X" effect → timestamps decide; the last one
  applied wins.
- Wicked's trigger when the Aura is put into the graveyard because its own controller
  sacrifices it → each opponent of that controller loses 1.
- Wicked's controller has changed (e.g., control of the Aura changed) → the new
  controller is the trigger's controller and "each opponent" is relative to them.
- A player at 1 life loses 1 → loses the game at the next state-based-action check.
- A token Aura's owner/controller leaves the game → the trigger is removed with that
  player; no life loss.
- Creating a Role attached to a creature that already has a Role from the same player →
  the newly created Role has the newer timestamp and stays; the existing older Role is
  put into its owner's graveyard and may trigger (Wicked). If the creation is
  simultaneous with another Role from that player, the player chooses which to keep.
  Roles from different players are unaffected.
- Creating a Role attached to a creature that can't legally be enchanted (e.g.,
  protection from enchantments) → no token is created (the creation is checked before
  the token is made).
- The Role token's back face is never used unless an effect names the Cursed Role; do not
  randomly expose the back face.

### Shared primitives needed

- **Existing to reuse:** `trigger-stack.ts`; the zone model; `lose_life` handling for
  opponents in `applyEffectsBatch` (but it must become a real trigger, not a cast
  effect).
- **Missing:**
  - Token definitions with two faces and a per-creation face selection.
  - Token creation attached to a targeted creature.
  - A real Aura/attachment model with "enchant creature" legality and state-based
    unattachment.
  - Role subtype **per-controller** uniqueness as a shared state-based action: group by
    controller, keep the most recent timestamp, and give the player a choice only when
    same-controller Roles attach simultaneously.
  - Layer 7c (+1/+1) and layer 7b (base P/T setting) continuous effects.
  - A battlefield→graveyard trigger with token last-known information.
  - "Each opponent loses N life" as a trigger effect.
  - Typed `-1/-1` vs `+1/+1` counters and state-based annihilation (for the P/T edge
    cases).

---

## 4. Anya, Merciless Angel

- **Name / id:** Anya, Merciless Angel — `0526277f-538b-42d0-8c75-c390f599b94e`
  (MKC, mythic, #199)
- **Cost / type:** `{3}{R}{W}`; Legendary Creature — Angel; red and white; 4/4; mana
  value 5
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > Anya gets +3/+3 for each opponent whose life total is less than half their starting life total.
  > As long as an opponent's life total is less than half their starting life total, Anya has indestructible.

### Characteristics

A 4/4 legendary red-white Angel with flying. It has one static dynamic P/T ability with a
per-opponent count, and one static conditional keyword ability (indestructible) that is
on while at least one opponent is below half their starting life. Both are continuous
and recompute as life totals, control and players-in-game change; neither uses the stack.

### What must be implemented

**Flying**
- Blocker restriction: only creatures with flying or reach can block it. The human
  table currently has no blocking at all, so this cannot be exercised until declared
  blockers exist. The bot's heuristic must not treat flying as a free "can't be blocked"
  shortcut; it must use the same blocker-legality predicate as the human seat.

**Dynamic P/T — "gets +3/+3 for each opponent whose life total is less than half their starting life total"**
- Store each player's **starting life total** at game setup, after any "you start the
  game with X life" effects. Do not derive it from the current life total, the format's
  default, or half of a player's current life. Commander is 40, two-player casual is 20,
  Brawl/other formats may differ, and effects can modify it.
- Count opponents relative to Anya's controller: each opponent (not teammates, not
  eliminated players) whose life total is **strictly less than half** their starting
  life total. Use an exact comparison (`life * 2 < startingLife`) to handle odd starting
  totals and avoid floating-point rounding. "Exactly half" does not count.
- Negative life totals count as less than half; a player who is at 0 or below but has not
  lost (e.g., "you don't lose the game") still counts while they remain an opponent.
- The bonus is a layer 7c continuous effect equal to `3 × count`. It is a single effect
  whose value changes, not a stack of separate triggers. Multiple Anyas (in a game with
  clones, not the legend rule) each apply their own.
- Recompute immediately when: any life total changes, an opponent leaves the game, Anya
  changes controller, a player's starting life total changes (rare), or the set of
  opponents changes.
- Layer ordering: apply after layer 7b base-P/T setting and before layer 7d switching.
  Anya's printed 4/4 is the starting point; a Cursed Role (base 1/1) would set base to
  1/1 and then Anya adds +3/+3 per qualifying opponent.
- The bonus applies to Anya as a creature; if Anya stops being a creature (unusual), the
  P/T is inert until it is a creature again.

**Conditional indestructible — "As long as an opponent's life total is less than half their starting life total, Anya has indestructible."**
- A static ability that is on exactly while at least one opponent satisfies the same
  strict "less than half" condition. It is not a triggered ability and has no duration;
  it turns on and off immediately as life changes.
- Indestructible must be enforced by the destroy/damage layer: destroy effects and lethal
  damage do nothing to Anya while it is on. It does **not** stop:
  - exile ("exile target creature"),
  - sacrifice ("sacrifice a creature"),
  - -X/-X until toughness 0 (state-based action, not destruction),
  - "return to hand"/"put on top of library",
  - "lose all abilities" (which would remove indestructible and the +3/+3 if it removes
    Anya's abilities).
- Indestructible is **not damage prevention**: lethal damage is still marked on Anya (and
  can matter if indestructible later turns off), but it does not destroy the creature.
  This works even against a source that says "damage can't be prevented". The engine must
  implement "lethal damage doesn't destroy an indestructible creature" separately from
  damage prevention.
- If Anya loses indestructible while lethal damage is marked, state-based actions
  destroy it at the next check (if the condition is off and damage is lethal). The
  condition is re-evaluated continuously, so a life-total change can turn indestructible
  off while damage is marked.
- If Anya has indestructible from another source, losing this ability does not remove
  that other source.

### Choices the seats must expose

- Human: combat and life-total decisions only; no activated or optional choices on the
  card itself. The human must see the computed +N/+N and whether indestructible is on.
- Bot: evaluate attacks/blocks with the dynamic P/T and indestructible; do not treat
  Anya as a fixed 4/4; do not block/attack into a losing position because it assumed
  indestructible is always on. The bot must recompute after every life change.
- Both seats must use the same starting-life and opponent-enumeration resolver.

### Edge cases

- Exactly half starting life (e.g., 20 of 40, 10 of 20) → no bonus and no indestructible.
- Starting life modified by an effect (e.g., "you start with 30 life") → half is 15, not
  the format default's half.
- Odd starting life (e.g., 25) → half is 12.5; life 12 qualifies, life 13 does not. Use
  `life * 2 < starting`.
- Negative life → qualifies.
- Opponent eliminated/left the game → removed from the count and from the indestructible
  check. If they were the only qualifying opponent, Anya loses the bonus and
  indestructible.
- Anya changes controller → "opponent" is recomputed from the new controller; the bonus
  and indestructible can change instantly.
- Two Anyas (via clone effects) → each computes its own count and indestructible; the
  legend rule may send one to the graveyard, which is a separate state-based action.
- Anya is destroyed while the condition is true → indestructible prevents it; if the
  condition is false at the moment the destroy resolves, it is destroyed.
- Anya has lethal damage marked and the last qualifying opponent's life rises to half or
  above → indestructible turns off; state-based actions destroy Anya at the next check.
- Anya is at 0 toughness due to -X/-X → dies even with indestructible (toughness 0 is
  not destruction).
- Anya is sacrificed → indestructible does not prevent sacrifice.
- Anya is exiled → indestructible does not prevent exile.
- Anya is dealt damage by a source with deathtouch → deathtouch's lethal damage still
  doesn't destroy an indestructible creature; the damage is marked but not lethal in the
  destroy sense.
- Anya is a commander and would go to the command zone instead of the graveyard → that
  replacement only applies if it would be destroyed/die; indestructible prevents the
  destroy first.
- A player's life total can't change → their starting life and current life are equal;
  if that is below half (impossible if they started at the same value) they don't
  qualify; other opponents still count.
- An opponent is at 0 but the game has not ended (e.g., a "you don't lose" effect) →
  qualifies.

### Shared primitives needed

- **Existing to reuse:** `getFormatRules(...).startingLife` is a format default, but it
  is not stored per player; the table's `life` and `OpponentState.life` provide current
  totals. The opponent list exists (1 or 3).
- **Missing:**
  - Per-player **starting life total** storage and a shared "opponents of X" enumeration.
  - A dynamic layer-7c continuous effect whose count depends on player life totals.
  - A conditional static keyword grant (indestructible) with continuous recomputation.
  - Indestructible enforcement in the destroy and damage/state-based-action layers.
  - Flying/reach blocker legality and a real blocking model for the human seat.
  - Life-change events that re-run continuous-effect recomputation in both seats.

---

## 5. Rapid Hybridization

- **Name / id:** Rapid Hybridization — `ccda5bda-5afd-4548-bd48-12c780bfa68b`
  (SOC, uncommon, #198)
- **Cost / type:** `{U}`; Instant; blue; mana value 1
- **Keywords:** none
- **Oracle text:**

  > Destroy target creature. It can't be regenerated. That creature's controller creates a 3/3 green Frog Lizard creature token.

### Characteristics

A one-mana blue instant, not a permanent. It targets one creature, destroys it with
regeneration prohibited, then the creature's controller creates a 3/3 green Frog Lizard
token. It is a single spell with two sequential instructions and one target.

### What must be implemented

**Targeting**
- Exactly one target: a **creature** on the battlefield, under any player's control.
  Noncreature permanents, players, spells and cards in other zones are not legal targets.
  The current `getTargetingSpec` returns a generic "destroy target permanent" for any
  instant with "destroy target", so it must not be used as-is; it would allow targeting
  a noncreature permanent.
- The target is chosen on cast and rechecked on resolution. If the target is illegal at
  resolution (it left the battlefield, stopped being a creature, or gained an
  untargetability that applies — see below), the spell does not resolve and **no token
  is created**.
- Protection: a creature with protection from blue cannot be targeted by this blue
  spell. If it gains protection from blue after being targeted, the spell still resolves
  and destroys it (protection does not retroactively fizzle an already-legal target);
  damage prevention is irrelevant because this is destroy, not damage.
- Hexproof/shroud: a creature with hexproof can't be targeted by opponents' spells; a
  creature with shroud can't be targeted at all. Ward triggers on targeting and may
  counter the spell; if countered, no destroy and no token.

**Destroy, "It can't be regenerated"**
- Perform a real destroy: it can be replaced by an effect ("if it would be destroyed,
  exile it instead"), and it is prevented by indestructible. It is not "remove from the
  battlefield".
- Regeneration shields cannot be used. This is not the same as removing the
  regeneration ability; it simply means the shield does not apply. A regeneration
  replacement effect ("the next time this would be destroyed this turn, instead ...")
  is a regeneration effect and is prohibited; other replacement effects still apply.
- If the creature is indestructible, it is not destroyed, **but the rest of the spell
  still resolves**: "that creature's controller creates a 3/3 ... token." The creature
  is still on the battlefield, so its controller is known and creates the token. This is
  a common misimplementation; do not early-return on "not destroyed".
- If a replacement effect replaces the destruction (e.g., exile instead), the creature
  still left the battlefield; its controller still creates the token (the instruction
  refers to the creature's controller, determined from the game state / last known
  information). The token is created even though the creature was exiled instead of
  destroyed.
- If the creature's controller changes between cast and resolution, the controller at
  resolution creates the token. If the creature left the battlefield before resolution
  (target illegal), no token.
- If the creature is a token, it is destroyed, ceases to exist, and its controller
  (last known / current controller) creates the Frog Lizard.
- If the creature is a commander, the command-zone replacement may send it to the
  command zone instead of the graveyard; the spell still destroys it for the purposes of
  the rest of the instruction (the creature's controller still creates the token).

**Token creation**
- Create a 3/3 **green** Frog Lizard creature token. Its type line must be
  `Token Creature — Frog Lizard`, color green, power 3, toughness 3, no abilities. It is
  a normal creature token with summoning sickness (it can't attack or use `{T}`
  abilities the turn it is created unless it has haste, which it does not).
- The `create_token` parser currently extracts the name and count but `buildTokenCard`
  ignores the parsed power/toughness/color and produces a white 1/1 Spirit-like token.
  That must be replaced by a typed token definition; a text-derived token is not
  sufficient for this card.
- The token is created by the creature's controller (the instruction says "that
  creature's controller creates"); the spell's controller does not control it. Tokens
  have no owner, only a controller. This matters for "you create" vs "target player
  creates" and for who controls the token.
- If the creature's controller is an opponent, that opponent gets the token; the caster
  does not.

### Choices the seats must expose

- Human: choose the target creature; no other choices. The human must see that the
  token goes to the target's controller, not to the caster.
- Bot: evaluate the trade (removal versus giving the opponent a 3/3); do not target its
  own creature by mistake; do not assume the token is its own; account for
  indestructible/regeneration.
- Both seats must use the same targeting predicate (creature only) and the same token
  definition.

### Edge cases

- Target is indestructible → creature survives, its controller still gets a 3/3 Frog
  Lizard.
- Target has a regeneration shield → "can't be regenerated" means the shield is not
  used; the creature dies and the controller gets the token.
- Target is destroyed and a replacement effect exiles it instead → it leaves the
  battlefield; controller gets the token.
- Target is sacrificed in response → it is no longer on the battlefield; the spell
  fizzles, no token.
- Target is bounced in response → fizzles, no token.
- Target stops being a creature in response (e.g., a Vehicle loses crew) → fizzles, no
  token.
- Target gains hexproof/shroud after being targeted → the spell still resolves (target
  already chosen); hexproof/shroud only prevent targeting. Ward, however, triggers on
  being targeted and can counter the spell.
- Target is a token → destroyed and ceases; controller gets the Frog Lizard.
- Target is a commander → command-zone replacement; controller gets the token.
- Target is a melded/merged permanent → the whole permanent is destroyed; controller
  gets one token.
- Target is a creature that is also a land/artifact/enchantment → legal; destroy; token.
- Target is a creature with "can't be destroyed" (e.g., "this creature can't be
  destroyed") → not destroyed, token still created.
- Target is a 0/0 with a +1/+1 counter → destroyed; token.
- The caster is the creature's controller → the caster gets the token.
- The creature's controller changes in response → the new controller gets the token.
- The creature's controller has an effect "if a creature you control dies, ..." → it
  triggers; the token creation is separate.
- The token's controller is an opponent who is about to lose → the token is still
  created; state-based actions apply afterward.
- Multiple replacement effects for the destroy → apply the appropriate one (the creature
  still leaves the battlefield; the token is still created).
- The library/deck has no relevance.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`spendMana` for `{U}`;
  `isInstantSpeed`; the stack; destroy/exile/bounce handling in `applyEffectsBatch` (but
  it must be upgraded to a real destroy with replacement effects).
- **Missing:**
  - A creature-only targeting predicate for spells (not the generic permanent spec).
  - Real destroy semantics: indestructible, "can't be regenerated", replacement effects
    (exile instead), and "destroy happened" versus "left the battlefield".
  - A typed token catalog (3/3 green Frog Lizard) and a token creation path that uses
    the correct controller.
  - Correct resolution order: destroy, then create the token, with the indestructible
    case not skipping the token.
  - Target recheck on resolution and protection/ward/hexproof/shroud legality.

---

## 6. Lashwrithe

- **Name / id:** Lashwrithe — `de21d433-5c2c-49c0-80d1-bf6e8471f9d4`
  (C14, rare, #245)
- **Cost / type:** `{4}`; Artifact — Equipment; colorless, color identity black; mana
  value 4; no P/T
- **Keywords:** Equip, Living weapon
- **Oracle text:**

  > Living weapon (When this Equipment enters, create a 0/0 black Phyrexian Germ creature token, then attach this to it.)
  > Equipped creature gets +1/+1 for each Swamp you control.
  > Equip {B/P}{B/P} ({B/P} can be paid with either {B} or 2 life.)

### Characteristics

A four-mana colorless Equipment with the living weapon keyword, a dynamic
"+1/+1 for each Swamp you control" bonus, and a Phyrexian equip cost of two hybrid
black-or-2-life symbols. It is a normal artifact permanent; it is not a creature, so it
has no P/T and no summoning sickness. It can be attached to exactly one creature at a
time (or to none).

### What must be implemented

**Living weapon**
- Living weapon is an **enters-the-battlefield triggered ability**: when Lashwrithe
  enters, the trigger is put on the stack. On resolution, create a 0/0 **black**
  Phyrexian Germ creature token, then attach Lashwrithe to it. It must function for every
  entry path: cast, put onto the battlefield, blink, reanimate, token copy, etc.
- Because it is a trigger, players can respond before it resolves. If Lashwrithe leaves
  the battlefield before the trigger resolves, the ability still resolves (the source
  having left does not stop it): the Germ token is still created, but "attach this
  Equipment" fails because Lashwrithe is no longer a permanent. The 0/0 Germ then dies
  for lack of the bonus unless something else raises its toughness. If the trigger is
  countered/stifled, no Germ and no attachment.
- The Germ token: type line `Token Creature — Phyrexian Germ`, color black, power 0,
  toughness 0, no abilities. It is a creature token with summoning sickness.
- Attach after the token is created. The attachment is legal because the Germ is a
  creature. If the token's creation is prevented (e.g., an effect says the token can't be
  created), no attachment happens; if the attachment is prevented, the token is still
  created. The exact replacement interaction must be defined.
- The 0/0 Germ is subject to state-based actions. With **zero Swamps** controlled by
  Lashwrithe's controller, the equipped creature gets +0/+0, so the Germ is 0/0 and dies
  immediately; Lashwrithe becomes unattached and remains on the battlefield. This is a
  critical edge case and must not be skipped by assuming the Germ always survives.
- With at least one Swamp, the Germ is at least 1/1 and survives (until the Equipment
  leaves or the bonus changes).
- If Lashwrithe enters already attached to a creature (via an "attached to target
  creature" effect), the living weapon trigger still resolves: it creates the Germ and
  moves Lashwrithe from the original creature to the Germ (the attach happens after the
  token is created).
- If an effect creates two or more Germs for the living weapon trigger (e.g., Doubling
  Season), Lashwrithe is attached to one of them; the others die if they remain 0/0.
- If Lashwrithe enters under a player's control and that player controls no Swamps, the
  Germ dies; the Equipment remains.
- If multiple living-weapon Equipment enter, each creates its own Germ.

**Dynamic bonus — "Equipped creature gets +1/+1 for each Swamp you control."**
- A layer 7c continuous effect from Lashwrithe. "You" is the controller of **Lashwrithe**,
  not the controller of the equipped creature. If Lashwrithe's controller changes, the
  count changes to the new controller's Swamps.
- "Swamp you control" means each land permanent controlled by that player with the
  **Swamp** land subtype, basic or nonbasic. It is not "basic Swamp" (that is Cabal
  Stronghold's wording); Watery Grave, Godless Shrine, and any land with the Swamp
  subtype count. It does not count Swamp cards in other zones, phased-out permanents, or
  Swamps controlled by other players.
- It counts the number of Swamp permanents, not mana symbols or basic supertype. A
  Swamp that is also a creature still counts while it is a land. A land that becomes a
  Swamp via a type-changing effect counts; a nonland permanent that is somehow a Swamp?
  Only lands have land types, but effects can make a nonland permanent a land/Swamp —
  count it if it is a land with the Swamp subtype.
- The bonus applies only while Lashwrithe is attached to a **creature**. If the attached
  permanent stops being a creature, the Equipment becomes unattached (Equipment can't
  stay attached to a noncreature) and the bonus ends.
- Recompute on: Swamps entering/leaving/changing control/being destroyed, Lashwrithe
  attaching/unattaching, Lashwrithe's controller changing, the equipped creature
  becoming/ceasing to be a creature, and layer changes. Layer 7c applies after 7b base
  P/T setting and before 7d switching; multiple +1/+1 effects stack.
- If the equipped creature is controlled by an opponent, it still gets the bonus based
  on Lashwrithe's controller's Swamps.

**Equip — `{B/P}{B/P}`**
- Equip is an activated ability: cost = the equip cost, target = a creature you control,
  timing = sorcery speed (your turn, a main phase, empty stack), only the controller of
  the Equipment may activate it. It is not a mana ability and uses the stack? Equip is
  an activated ability that does not use the stack? Actually equip is an activated
  ability; it uses the stack like other activated abilities, but because it can only be
  activated at sorcery timing, it is usually uncontested. The exact stack behavior must
  be consistent with other activated abilities.
- Phyrexian mana: each `{B/P}` symbol may be paid with `{B}` or 2 life. Each symbol is
  chosen independently, so the legal payments are `{B}{B}`, `{B}` + 2 life, or 4 life.
  The choice must be a real prompt for the human and a real decision for the bot.
  - The life payment is a cost paid on activation. A player may pay life down to 0 (and
    lose at the next state-based-action check); they cannot pay more life than they
    have. "You can pay life only if your life total is at least the amount paid."
  - The black mana payment requires actual black mana; colorless/generic mana cannot
    satisfy `{B/P}`.
  - Both symbols can be paid in different ways in the same activation.
- The current `equipment.ts` parser rejects Phyrexian equip costs, and
  `parseManaCostDetailed` collapses `{B/P}` to a hard `{B}`. Both must be fixed; neither
  is support for this card.
- Equip can target the creature it is already attached to; the cost is still paid and
  the attachment is unchanged. Equip can target a different creature you control; the
  Equipment moves.
- If the target becomes illegal before the ability resolves, the ability does not
  resolve (the Equipment stays where it is), but the cost is already paid. If the
  Equipment leaves the battlefield before resolution, nothing happens.
- Equip does not target if the effect is a non-equip "attach" (e.g., Rhuk), but this
  card's own Equip is a targeted activated ability.
- Equipping does not give the creature the Equipment's bonuses until the attachment
  resolves; apply the layer effect immediately after.

### Choices the seats must expose

- Human: choose the equip target (a creature you control), and for each `{B/P}` symbol
  choose `{B}` or 2 life; see the Germ die if no Swamps; decide whether to equip at all.
- Bot: choose the best creature to equip, prefer mana over life when life is low, and
  never pay life it cannot afford; account for the 0/0 Germ dying with no Swamps; do not
  treat the equip cost as generic or as a hard black cost.
- Both seats must use the same Phyrexian payment resolver and the same Swamp counter.

### Edge cases

- Zero Swamps → the 0/0 Germ dies immediately; Lashwrithe is unattached; the card is
  still on the battlefield.
- One Swamp → the Germ is 1/1 and survives; the equip bonus is +1/+1.
- The Germ dies for any reason → Lashwrithe becomes unattached and can be equipped
  again; the bonus ends.
- Lashwrithe leaves the battlefield → the Germ loses the bonus and may become 0/0 and
  die; Lashwrithe is no longer available.
- Lashwrithe's controller changes → the bonus recomputes from the new controller's
  Swamps, possibly shrinking the Germ to lethal.
- A Swamp is destroyed/leaves/changes control → the bonus shrinks; the equipped creature
  (or Germ) may die from toughness 0 or lethal damage at the next state-based-action
  check.
- A Swamp is phased out → it is not on the battlefield, so it does not count.
- The equipped creature is a Vehicle that stops being a creature → the Equipment
  unattaches; the bonus ends.
- The equipped creature is controlled by an opponent → it still gets the bonus from
  Lashwrithe's controller's Swamps. (Normally the equip ability can only target a
  creature you control, but control can change afterward or another effect can attach
  it.)
- Equip at 1 life with two `{B/P}` symbols → 4 life is not payable; the player can pay
  `{B}` + 2 life only if they have at least 2 life, or `{B}{B}`.
- Equip with one `{B}` and 2 life → legal if the player has black mana and at least 2
  life.
- Equip paid entirely with life at exactly 4 life → the player goes to 0 and loses at
  the next state-based-action check; the equip still happened.
- Equip targeting a creature with shroud/hexproof → illegal (the target is chosen);
  ward triggers and may counter.
- Equip targeting the same creature it is already attached to → legal; cost paid; no
  change.
- The equip ability is countered (Stifle/Disallow) → the cost is paid, no attachment.
- Living weapon with an effect that prevents the token from being created → the
  Equipment enters unattached (define the exact replacement interaction).
- Living weapon when Lashwrithe enters under a player who controls a "can't be
  equipped" effect on the Germ → the token is created but the attach fails; the
  Equipment is unattached.
- Two Lashwrithes on one creature → both bonuses apply (each Equipment's own bonus), so
  +2/+2 per Swamp total.
- The +1/+1 is not a counter; effects that remove counters do not remove it; effects
  that prevent counters do not stop it.
- A Swamp that is also an artifact/creature still counts; a nonbasic land with the
  Swamp subtype counts; a basic land that is not a Swamp does not.

### Shared primitives needed

- **Existing to reuse:** `equipment.ts` for the basic equip shape and control rules;
  `isEquipment`; the zone/battlefield model; `spendMana` for the black part.
- **Missing:**
  - Living weapon and the Phyrexian Germ token definition.
  - A Phyrexian mana cost model that allows 2 life per symbol, per-symbol choices, and
    correct life-payment limits. (`parseManaCostDetailed` and `equipment.ts` both need
    this; neither currently supports it.)
  - A dynamic layer-7c effect that counts a land subtype controlled by the Equipment's
    controller.
  - A real attachment model wired into resolution (the current `equippedMap` is a free
    UI map).
  - State-based actions for 0/0 creatures and for the Germ dying when the bonus shrinks.
  - A shared equip resolver with timing, target legality and cost payment for both
    seats.

---

## 7. Cabal Stronghold

- **Name / id:** Cabal Stronghold — `0bda51ef-ee3e-48d4-92e2-c9083bbe0f80`
  (DOM, rare, #238)
- **Cost / type:** no mana cost; Land; colorless, color identity black; mana value 0;
  no P/T
- **Keywords:** none
- **Oracle text:**

  > {T}: Add {C}.
  > {3}, {T}: Add {B} for each basic Swamp you control.

### Characteristics

A nonbasic land. It has no enters-tapped restriction, so it enters untapped. It has two
mana abilities: a simple colorless tap ability, and a colored ritual-like ability that
costs `{3}` plus the tap and produces one black mana per basic Swamp its controller
controls. Lands do not have summoning sickness, so it can use either ability the turn it
enters.

### What must be implemented

**`{T}: Add {C}`**
- A mana ability: no target, no stack, resolves immediately, cannot be responded to,
  cannot be countered by ordinary counterspells. It adds one colorless mana (`{C}`) to
  the controller's mana pool.
- Colorless mana can pay generic costs and `{C}` costs; it cannot pay a colored symbol
  such as `{B}`, `{R}`, etc. The mana pool must distinguish `{C}` from generic/colored.
- The land is tapped as the cost. It untaps normally in its controller's untap step
  (no restriction), and can be untapped by effects to reuse it.
- A land can use a `{T}` mana ability on the turn it enters because summoning sickness
  applies only to creatures. If the land is animated into a creature and has not been
  controlled since the turn began, the `{T}` ability is restricted by summoning
  sickness at that point.

**`{3}, {T}: Add {B} for each basic Swamp you control`**
- A mana ability with a mana cost. It is still a mana ability: no target, no stack,
  cannot be responded to, and it can be activated while casting a spell or activating
  another ability. The cost is `{3}` generic plus tapping the land; both are paid on
  activation.
- The `{3}` may be paid with any combination of colored and colorless mana (generic cost).
  It cannot be paid with the land's own `{C}` from the first ability in the same
  activation, because tapping the land for `{C}` taps it; but the `{3}` can be funded by
  other sources, and the land can tap for `{C}` in a separate prior activation only if it
  is untapped again.
- "Basic Swamp you control": each land permanent controlled by the ability's controller
  that has the **basic supertype** and the **Swamp** land subtype. This includes basic
  Swamps, Snow-Covered Swamps, and a basic land whose type has been changed to Swamp by
  a type-changing effect. It does **not** include nonbasic Swamps (Watery Grave, Godless
  Shrine, etc.), lands that are only "Swamp" without the basic supertype, or basic lands
  of other types.
- Count is evaluated on resolution; produce that many `{B}`. If the count is zero, the
  ability still activates and produces no mana (the `{3}` and tap are still paid). The
  engine must allow a zero-output mana ability (or the bot must avoid it) and must not
  treat it as an illegal activation.
- The mana is black and must be tracked per color; it empties as normal at the end of a
  step/phase.
- Mana abilities don't use the stack, so the ability cannot be countered by a normal
  counterspell; effects that counter activated abilities generally cannot target a mana
  ability because it never goes on the stack. The engine must treat it as a mana ability
  for timing and for "can't be responded to".
- Multiple activations are possible if the land is untapped (e.g., by an untap effect).
- If the land is destroyed in response — impossible for a mana ability because there is
  no response window — but an effect that destroys it before activation stops it.
- If the land is tapped, the `{T}` cost cannot be paid; it cannot be activated.
- If the land is a creature (animated), its `{T}` abilities are subject to summoning
  sickness only if it is a creature that has not been under its controller's control
  since the turn began; as a land it is not summoning sick.

### Choices the seats must expose

- Human: which mana ability to use and when; the game must show the basic-Swamp count
  and the resulting `{B}` before confirming; if the count is zero, the choice is legal
  but useless and should be clearly marked.
- Bot: use the `{C}` ability for generic costs, use the black ritual only when it has at
  least one basic Swamp and actually needs black; never activate the ritual with zero
  basic Swamps unless there is a reason; account for the `{3}` cost and for the land
  being tapped.
- Both seats must use the same basic-Swamp classifier and the same mana-ability timing.

### Edge cases

- Zero basic Swamps → activation is legal, produces no mana, taps the land, and spends
  `{3}`. The engine must not crash or silently skip; the human prompt must be explicit.
- One basic Swamp → produces `{B}` (one). Two → `{B}{B}`.
- A nonbasic land with the Swamp subtype (Watery Grave, etc.) → does not count.
- A basic land of another type (Forest, Island) → does not count.
- Snow-Covered Swamp → basic + Swamp → counts.
- A basic land made into a Swamp by a type-changing effect → basic + Swamp → counts if
  the type change actually gives it the Swamp subtype and it retains the basic supertype.
- A basic Swamp that is also a creature → counts while it is a land.
- A basic Swamp that is phased out → does not count.
- A basic Swamp controlled by an opponent → does not count.
- A basic Swamp that is a token copy → if it has the basic supertype and Swamp subtype,
  count it; define copy semantics.
- The land is animated into a creature and is summoning sick → its `{T}` abilities are
  restricted (even mana abilities with `{T}` are restricted by summoning sickness).
- The land enters this turn → lands are not summoning sick; both abilities work.
- The `{3}` is paid with `{C}` from other sources → legal; `{C}` can pay generic.
- The `{3}` is paid with black mana → legal; generic cost accepts colored mana.
- The mana is used to cast a spell with `{B}` → legal; the produced mana is black.
- The mana is used for a `{C}` cost → black mana cannot pay `{C}`; `{C}` from the first
  ability must be used.
- The land is destroyed after activation but before the mana is spent → the mana is
  already in the pool; it remains until the pool empties; destroying the land does not
  remove it.
- An effect says "lands you control don't untap" → the land doesn't untap; no
  interaction with the abilities.
- An effect copies the land (e.g., a copy becomes a Cabal Stronghold) → the copy has the
  same abilities and counts its controller's basic Swamps independently.

### Shared primitives needed

- **Existing to reuse:** `isLand`, `activateFixedMana`/`getBotLandManaColors` for simple
  `{T}: Add ...` lands; the mana pool and `spendMana`; `entersTappedInfo`.
- **Missing:**
  - A general **basic/nonbasic** classifier and a **land-subtype** predicate (basic
    Swamp vs any Swamp). `land-search.isBasicLandCard` is not a general classifier.
  - Mana abilities with a mana cost (`{3}, {T}`) and zero-output mana abilities.
  - Correct distinction between `{C}` and generic/colored mana in payment and bot
    planning.
  - A shared "count basic Swamps you control" resolver used by both seats.
  - Mana-ability timing (no stack, no response) in the shared resolver.

---

## 8. Battered Golem

- **Name / id:** Battered Golem — `f69add35-c529-4b30-8e64-f09b8308432f`
  (5DN, common, #106)
- **Cost / type:** `{3}`; Artifact Creature — Golem; colorless; 3/2; mana value 3
- **Keywords:** none
- **Oracle text:**

  > This creature doesn't untap during your untap step.
  > Whenever an artifact enters, you may untap this creature.

### Characteristics

A 3/2 colorless artifact creature. It has a static untap-step restriction and an
optional triggered ability that untaps it whenever any artifact enters the battlefield.
It is itself an artifact, so its own entry triggers the ability. It is a normal creature
otherwise.

### What must be implemented

**Static — "This creature doesn't untap during your untap step."**
- The untap step must consult a per-permanent predicate instead of the current blanket
  `untapAll`. Battered Golem is skipped during its controller's untap step; every other
  permanent untaps normally.
- The restriction applies only to the **untap step** of the controller whose untap step
  it is. It does not stop untap effects, untap costs, or the triggered ability below. It
  does not stop the creature from untapping during another player's untap step? The
  untap step only untaps the active player's permanents; if Battered Golem is controlled
  by the active player, it is skipped; if controlled by a non-active player, it is not
  untapped by that step anyway. The practical effect: it never untaps in an untap step.
- If control changes, the new controller's untap step applies the restriction.
- If Battered Golem is a token copy, same.
- If an effect says "untap all creatures you control" or "untap target creature", it
  untaps; the restriction is only about the untap step.
- If an effect says "this creature doesn't untap during its controller's untap step" from
  another source, the restrictions stack (redundant).

**Triggered — "Whenever an artifact enters, you may untap this creature."**
- The trigger event is **any artifact entering the battlefield**, under any player's
  control, from any zone and by any method (cast, token creation, reanimation, blink,
  put onto the battlefield). It includes artifact creatures, Equipment, Vehicles,
  Treasure tokens, artifact lands, and Battered Golem itself.
- It is not "an artifact you control"; an opponent's artifact entering triggers it too.
- The trigger condition is checked when the artifact enters. A permanent that enters as a
  nonartifact and later becomes an artifact does not trigger it. A permanent that enters
  as an artifact and later stops being one still triggered.
- If multiple artifacts enter simultaneously, the ability triggers once per artifact
  (multiple triggers). Each resolves separately; the first untaps Battered Golem, the
  rest are no-ops if it is already untapped but still go on the stack and resolve.
- "you may" — optional on resolution. Declining is legal; untapping an already-untapped
  creature is a no-op but still a legal choice.
- The controller of the trigger is the player who controlled Battered Golem when it
  triggered. If Battered Golem changes controllers before resolution, the original
  controller still controls the trigger; "untap this creature" untaps Battered Golem
  regardless of who now controls it (the effect does not say "you control"). This is a
  subtle edge; implement it faithfully.
- The trigger uses the stack and can be responded to: an opponent can tap Battered Golem
  or destroy it in response. If it is destroyed, the ability does nothing. If it is
  tapped in response, the ability untaps it.
- Untapping removes the tapped state but **does not remove summoning sickness**. A
  Battered Golem that entered this turn still cannot attack or use `{T}` abilities (it
  has no `{T}` abilities of its own, but the distinction matters for granted abilities).
  It can block if it is untapped and it is the defending player's turn (blocking does
  not require summoning-sickness clearance).
- Untapping before the declare-blockers step lets it block; untapping after blockers are
  declared does not let it block that combat.
- Untapping lets it use any granted `{T}` ability or attack (if it has been controlled
  since the turn began).
- If Battered Golem is phased out, it is not on the battlefield; the trigger doesn't
  affect it (phased-out permanents are treated as not existing); when it phases in, it
  is the same object and untaps normally only via effects.
- If an artifact enters during the untap step (unusual), the trigger waits and resolves
  after the step (no priority during untap step); it can still untap the Golem.

### Choices the seats must expose

- Human: on each artifact entry, choose whether to untap; usually yes. The prompt must
  appear even if the creature is already untapped (the choice is legal), though it can
  be auto-skipped with a clear log.
- Bot: untap when it enables a block or an attack (summoning sickness permitting) or a
  granted tap ability; otherwise it can decline to reduce log noise. The bot must use the
  same trigger and untap primitive.
- Both seats must see every artifact entry from every player, not just their own.

### Edge cases

- Battered Golem enters → its own trigger triggers; it enters untapped, so the untap is a
  no-op.
- An opponent's artifact enters → triggers; Battered Golem's controller may untap it.
- Two artifacts enter at once → two triggers; the first untaps, the second no-ops.
- An artifact token (Treasure) is created → triggers.
- An artifact creature with 0 toughness enters and dies immediately → it still entered,
  so the trigger triggers; the trigger resolves even though the artifact is gone.
- Battered Golem is tapped and an artifact enters during combat before blockers → it can
  untap and block if it is the defending player and blockers are not yet declared.
- The artifact enters after blockers are declared → untapping does not allow blocking
  that combat.
- An opponent taps Battered Golem in response to the trigger → the trigger untaps it.
- An opponent destroys Battered Golem in response → the trigger does nothing.
- Battered Golem changes controllers after the trigger is put on the stack → the original
  controller controls the trigger and untaps it (even though they no longer control it).
- Battered Golem is a token copy and an artifact enters → its own trigger applies.
- An effect says "Battered Golem doesn't untap during its controller's untap step" from
  another source → redundant.
- An effect says "Battered Golem can't become untapped" → the trigger's untap is
  prevented; this is different from the untap-step restriction.
- The untap step is skipped → no untap from the step; the trigger still works.
- Battered Golem is attacking when an artifact enters → the trigger untaps it; being
  untapped while attacking does not remove it from combat.
- Battered Golem is blocking when an artifact enters → untapping does not remove it from
  combat; it remains a blocking creature.

### Shared primitives needed

- **Existing to reuse:** `untapAll` is the current blanket untap; it must be replaced.
  `cardHasKeyword` only as a hint; `trigger-stack.ts` for the trigger.
- **Missing:**
  - A per-permanent **untap-step predicate** and an untap-step hook that skips it.
  - A global "permanent entered" event for artifacts (any controller), exposed to
    triggers.
  - Optional triggers and per-artifact multiple triggers.
  - Correct controller-of-trigger versus current-controller semantics for `this creature`.
  - Untap as a rules primitive distinct from the untap step (does not clear summoning
    sickness).
  - A real blocking model for the human seat (to exercise the combat timing).

---

## 9. Tattered Mummy

- **Name / id:** Tattered Mummy — `4c006ad5-db2b-42c6-8018-660e08f18f50`
  (GN2, common, #34)
- **Cost / type:** `{1}{B}`; Creature — Zombie Jackal; black; 1/2; mana value 2
- **Keywords:** none
- **Oracle text:**

  > When this creature dies, each opponent loses 2 life.

### Characteristics

A 1/2 black Zombie Jackal. Its only ability is a dies trigger that causes each opponent
of its controller to lose 2 life. It is a normal creature; the ability is not an
enters-the-battlefield effect (but see the current parser note below).

### What must be implemented

**Dies trigger**
- "Dies" means "is put into a graveyard from the battlefield." The trigger fires only on
  a battlefield→graveyard move. It does **not** fire if the creature is exiled, returned
  to hand, put on top of the library, put into the command zone instead, or otherwise
  leaves for a non-graveyard zone.
- If a replacement effect would send it to exile instead of the graveyard, it did not
  die; no trigger.
- If a regeneration effect replaces the destruction (tapping and removing from combat,
  no graveyard move), it did not die; no trigger.
- The trigger's controller is the player who controlled Tattered Mummy when it died.
  "Each opponent" is relative to that controller, not the card's owner. If the Mummy was
  stolen, the thief is the trigger's controller and the thief's opponents (including the
  original owner) lose life.
- The trigger goes on the stack after state-based actions, and it resolves even if the
  Mummy's card has already left the graveyard (e.g., it was exiled in response to the
  trigger, or a "when a creature dies" effect moves it).
- Life loss, not damage: it cannot be prevented by damage prevention or protection
  (protection has no interaction with life loss), and it does not trigger "whenever a
  creature is dealt damage" effects. It does trigger "whenever a player loses life"
  effects and is stopped by "you can't lose life" / "your life total can't change".
- Each opponent loses 2 as a single trigger; all opponents lose simultaneously. In a
  two-player game the single opponent loses 2; in a Commander pod all other opponents
  lose 2.
- If the controller has no opponents (not a real game state), the trigger does nothing.
- If the trigger's controller leaves the game before it resolves, the trigger is removed
  from the stack (in multiplayer); no life loss from that trigger.
- If the Mummy dies during the cleanup step or as part of a state-based action, the
  trigger still goes on the stack after the event.

**Current parser note**
- `parseCardEffects` sees "loses 2 life" in the Oracle text and tags a `lose_life`
  effect. `castSpell` applies parsed effects to permanent cards as if they were
  enters-the-battlefield effects. That means the current table would make each opponent
  lose 2 when Tattered Mummy is **cast**, which is wrong. This must be removed for this
  card (and for the other permanents in this slice) before any implementation; a text
  match is not support.

### Choices the seats must expose

- Human: no choices. The trigger is mandatory and symmetric.
- Bot: evaluate the game after a Mummy death (e.g., whether the 2 life closes a race);
  no choice on resolution.
- Both seats must use the same "each opponent loses N" resolver and the same
  dies-trigger detection.

### Edge cases

- Tattered Mummy is destroyed → dies trigger; each opponent loses 2.
- Tattered Mummy is sacrificed → dies trigger.
- Tattered Mummy is destroyed and regenerates → no dies trigger.
- Tattered Mummy is exiled by a replacement effect → no dies trigger.
- Tattered Mummy is returned to hand → no dies trigger.
- Tattered Mummy is put into the command zone instead (not applicable to this card, but
  a token copy could be a commander in a custom setup) → no dies trigger.
- Tattered Mummy is a token copy → dies trigger; the token ceases to exist after the
  zone change, but the trigger still resolves.
- Tattered Mummy is controlled by an opponent when it dies → that opponent's opponents
  lose 2, including the original owner.
- Tattered Mummy's controller changes in response to the death → the controller at the
  time it died controls the trigger; a control change after the death does not change
  it.
- An opponent has protection from black → protection does not stop life loss; they lose
  2.
- An opponent has "you can't lose life" → no loss.
- An opponent has "your life total can't change" → no loss.
- An opponent is at 1 → loses 2, goes to -1, loses at the next state-based-action check.
- Multiple Mummies die at once → each triggers; each opponent loses 2 per Mummy.
- The Mummy dies at the same time as the last opponent's life total would reach 0 →
  state-based actions and triggers are ordered correctly; the game may end in a draw if
  all players lose simultaneously.
- The Mummy is exiled in response to its own dies trigger → the trigger still resolves
  (it is already on the stack; the source is no longer in the graveyard, but that does
  not stop the trigger).
- The Mummy dies during the untap step? No priority; the trigger waits and resolves
  when a player would get priority.
- The Mummy is a copy of another creature with a different name → the ability is copied;
  the card's own name is irrelevant.
- The Mummy's death is caused by -X/-X to toughness 0 → it dies to a state-based action;
  the trigger fires.
- The Mummy's death is caused by lethal damage from a source with deathtouch → dies;
  trigger.

### Shared primitives needed

- **Existing to reuse:** `trigger-stack.ts`; the `lose_life` effect shape (but it must be
  a real trigger, not a cast effect); opponent enumeration.
- **Missing:**
  - A reliable **dies / battlefield→graveyard** event with zone-destination checking.
  - A trigger mechanism for permanents (the current parser only handles upkeep/end).
  - "Each opponent loses N life" as a shared effect, with life-loss events and
    "can't lose life"/"life total can't change" checks.
  - Removal of the false ETB application of `parseCardEffects` to permanent cards.
  - A shared trigger-controller resolution (controller at the time of the event).

---

## 10. Copper Longlegs

- **Name / id:** Copper Longlegs — `f8855fbf-4f1e-4c44-9653-bbbfc3f2fafd`
  (ONE, common, #165)
- **Cost / type:** `{1}{G}`; Creature — Phyrexian Spider; green; 1/3; mana value 2
- **Keywords:** Reach, Proliferate
- **Oracle text:**

  > Reach
  > {1}{G}, Sacrifice this creature: Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)

### Characteristics

A 1/3 green Phyrexian Spider with reach. It has one activated ability that costs mana
and sacrifices itself, producing the proliferate keyword action. It is a normal
creature; the ability is not a mana ability and can be activated at instant speed.

### What must be implemented

**Reach**
- Blocking restriction: it can block creatures with flying and can block ground
  creatures normally. Reach does not grant flying and does not let it attack as though
  it had flying; it only affects blocking. The human table has no blocking model, so
  reach cannot be exercised there until declared blockers exist. The bot's blocker
  heuristic must use the same flying/reach legality predicate, not a special case.

**Activated ability — `{1}{G}, Sacrifice this creature: Proliferate.`**
- Cost: `{1}{G}` plus **sacrifice Copper Longlegs**. Both are paid on activation. The
  creature is put into its owner's graveyard before the ability is put on the stack; the
  ability is then controlled by the player who activated it. It is an activated ability,
  not a mana ability, and it uses the stack.
- Timing: no tap symbol and no sorcery restriction, so it can be activated any time its
  controller has priority — during combat, in response to spells/abilities, on any
  player's turn. Summoning sickness is irrelevant because there is no `{T}` cost.
- Only the controller of Copper Longlegs may activate it. It cannot be activated if
  Copper Longlegs is not on the battlefield, is phased out, or is affected by "can't be
  sacrificed" (the sacrifice is a cost).
- Sacrificing as a cost means the ability cannot be stopped by destroying the creature in
  response; the creature is already gone. It also means Copper Longlegs' own counters
  (if any) have already left with it and cannot be chosen for proliferate.
- If the ability is countered (Stifle/Disallow), the creature is still sacrificed and the
  mana still spent; no proliferate.
- The creature's death from the sacrifice triggers any dies triggers (including its own
  or others'), in addition to the proliferate ability.

**Proliferate (the keyword action)**
- On resolution, choose **any number** of permanents and/or players that have at least
  one counter on them, then for each chosen object give it one additional counter of each
  kind already on it. Choosing zero is legal. This is a choice made on resolution; it
  does not target, so protection, hexproof, shroud and ward are irrelevant.
- "permanents and/or players": the choice set can include the activator's permanents,
  opponents' permanents, the activator, and opponents. A player can be chosen if they
  have a counter (poison, experience, energy, etc.); a permanent can be chosen if it has
  any counter kind.
- "of each kind already there": if a permanent has two +1/+1 counters, it gets one more
  +1/+1 (not two). If it has +1/+1 and a loyalty counter (unusual but possible on a
  permanent that is both), it gets one of each kind. If it has charge counters and
  +1/+1 counters, one of each.
- The engine must model **typed counters** on permanents (+1/+1, -1/-1, loyalty, charge,
  stun, oil, etc.) and on players (poison, experience, energy, ticket if applicable) so
  that "each kind" is meaningful. A single numeric `counters` field cannot represent
  this. If a permanent has both +1/+1 and -1/-1 counters, state-based actions normally
  remove pairs; if both are somehow present at resolution, proliferate adds one of each
  before the next state-based-action check.
- Planeswalkers: proliferate adds one loyalty counter, increasing loyalty. This is a
  normal use and must work.
- Players: poison counters (10 lose), experience counters, energy counters; proliferate
  adds one of each kind already there. If a player has no counters, they cannot be
  chosen.
- Proliferate does not remove counters and does not add a kind the object does not
  already have. It does not target. It does not "choose" per counter; you choose the
  objects once.
- The choice is made when the ability resolves; there is no window to respond between
  the choice and the counters being added. If a chosen permanent has left the battlefield
  by resolution (impossible if chosen at resolution) — the choice is at resolution, so
  this cannot happen; but if the ability is a triggered ability that chose earlier, the
  implementation must recheck. For this card, the choice is at resolution.
- If there are no counters anywhere, the ability still resolves; choose zero; nothing
  happens.
- The current implementation proliferates **every** permanent with `counters > 0`
  automatically and increments its single counter; that is not proliferate and must be
  replaced by the choose-any-number typed-counter resolver.

### Choices the seats must expose

- Human: choose which permanents and players to proliferate (multi-select); the choice
  can include opponents' permanents and players; confirm the set before applying. The
  human must see each object's counter kinds.
- Bot: choose the set that maximizes value (own +1/+1 creatures, own planeswalker
  loyalty, opponent poison if it is racing, etc.); never include objects with no
  counters; do not proliferate an opponent's planeswalker loyalty unless it is somehow
  beneficial.
- Both seats must use the same proliferate resolver and the same typed-counter store.

### Edge cases

- Copper Longlegs is sacrificed as the cost → it is in the graveyard; it cannot be chosen
  for proliferate, and its own counters are gone.
- The ability is activated with zero counters anywhere → legal; choose zero.
- The ability is activated in response to a removal spell → Copper Longlegs is
  sacrificed; the removal spell fizzles if it targeted the creature; proliferate still
  resolves.
- The ability is countered → no proliferate; the creature is still sacrificed and mana
  spent.
- A chosen permanent has two +1/+1 counters → gets one more, not two.
- A chosen permanent has a +1/+1 and a -1/-1 counter → gets one of each; state-based
  actions then apply.
- A chosen planeswalker → gains one loyalty counter.
- A chosen player with poison counters → gains one poison counter; at 10 they lose.
- A chosen player with energy counters → gains one energy counter.
- A chosen player with experience counters → gains one experience counter.
- A chosen opponent's permanent with a counter → it gets the counter; proliferate does
  not require control.
- A permanent with a counter that is also a player? No.
- A permanent with a counter type that is removed before resolution → it was chosen at
  resolution, so it has the counter now; no issue.
- A permanent that gains hexproof/shroud/protection before resolution → irrelevant;
  proliferate does not target.
- An opponent's permanent with a "can't have counters put on it" effect (e.g., "can't
  have counters placed on it") → the counter is not added to that object; the rest of
  the chosen objects still get counters. The engine must apply per-object restrictions.
- A player with "you can't get counters" (rare) → no counter.
- The ability is activated during combat after blockers are declared → it still resolves
  (no timing restriction).
- Copper Longlegs is a token copy → it can be sacrificed; the ability works.
- Copper Longlegs is controlled by an opponent? Only its controller can activate; if it
  changes controllers, the new controller can activate.
- The mana cost `{1}{G}` is paid with a green source and a generic source; if only
  colorless mana is available, it cannot be paid (needs green).
- Reach: it can block a flyer; it cannot block a creature with "can't be blocked" or
  protection from green? Protection doesn't stop blocking unless the creature has
  protection from the blocker's quality; the exact rule applies.

### Shared primitives needed

- **Existing to reuse:** `trigger-stack.ts`; `parseManaCostDetailed`/`spendMana` for
  `{1}{G}`; the ability to sacrifice a permanent as a cost (not currently a real cost
  pipeline); `isInstantSpeed`.
- **Missing:**
  - A real **typed-counter store** with counter kinds on permanents and players.
  - A shared **proliferate resolver**: choose any number of permanents/players with
    counters, then add one of each kind; per-object restrictions.
  - Player counters (poison, experience, energy) and their win/loss conditions.
  - A sacrifice-as-cost pipeline for activated abilities, with the stack window and
    state-based-action checks.
  - Activated abilities with non-mana costs and no tap restriction, usable at instant
    speed on any turn.
  - Reach/flying blocker legality and a real blocking model for the human seat.
  - Removal of the false ETB application of the text matcher (it currently tags
    "Proliferate" on cast).

---

## Cross-cutting notes for this slice

- **Typed counters are the central blocker.** Copper Longlegs needs a choose-any-number
  proliferate over typed counters on permanents and players; Lashwrithe, Anya, Wicked and
  Cursed need P/T layers; the sticker sheet needs P/T stickers. The current single
  numeric `counters` field cannot be stretched to cover any of these without producing
  wrong results.
- **Attachments are a rules object, not a UI map.** Rhuk, Lashwrithe and Wicked all need
  real attached-to identity, legality, attach-by-effect, unattach-on-zone-change and
  control-change handling. `equippedMap` is only a display map today, and `equipment.ts`
  is not wired into resolution.
- **Layers.** Four cards in this slice need a real layer system: Wicked (7c), Cursed
  (7b), Lashwrithe (7c dynamic), P/T stickers (a P/T-setting effect in timestamp order).
  A single "power + counters" helper is not enough.
- **Triggers.** Rhuk (attack and dies, optional), Wicked (battlefield→graveyard),
  Battered Golem (artifact enters, optional), Tattered Mummy (dies), and the sticker
  attack trigger all need trigger events the current parser does not produce. The
  human table's `parseCardEffects` currently applies trigger text as ETB effects for
  several of these cards; that is a false positive and must be removed, not extended.
- **Tokens.** Rapid Hybridization (3/3 green Frog Lizard), Lashwrithe (0/0 black
  Phyrexian Germ) and Wicked // Cursed (two-faced Aura Role) all need typed token
  definitions. `buildTokenCard` currently produces only a Treasure and a 1/1 white
  Spirit and ignores parsed size/color.
- **Mana.** Lashwrithe needs true Phyrexian mana (color or 2 life per symbol);
  Cabal Stronghold needs colorless vs generic distinction, mana abilities with mana
  costs, zero-output mana abilities, and a "basic Swamp" classifier. Neither
  `parseManaCostDetailed` nor `equipment.ts` supports these correctly today.
- **Player life.** Anya needs per-player starting life and a strict "less than half"
  comparison; Tattered Mummy and Wicked need "each opponent loses N" as a trigger;
  Cabal Stronghold needs an opponent-independent basic-Swamp count. The opponent model
  has current life but no stored starting life.
- **State-based actions and replacement effects.** Indestructible (Anya), "can't be
  regenerated" (Rapid Hybridization), per-controller Role uniqueness (Wicked // Cursed),
  Aura legality
  (Wicked), 0/0 Germ death (Lashwrithe), and lethal damage/toughness 0 (all creatures)
  require a real state-based-action and replacement-effect layer, not ad-hoc removal.
- **Combat.** Trample (Rhuk), flying (Anya), reach (Copper Longlegs) and haste (Rhuk)
  cannot be exercised until the human table has declared blockers and a real combat
  damage step. The bot's heuristic blocker is not an enforcement engine and must be
  replaced or shared.
- **Sticker sheets are not cards.** Playable Delusionary Hydra must be modeled as an
  outside-the-game sticker sheet with tickets and sticker application, not as a castable
  `Stickers` card. If the engine cannot support stickers, the row stays `pending` or
  `audited`, never `verified`, and the sheet must not be silently dealt into a game.
- **Both seats share every primitive above**: layers, counters, attachments, triggers,
  targeting, tokens, mana, life and state-based actions. A bot-only shortcut is a rules
  bug even when it produces plausible play.
