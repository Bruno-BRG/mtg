# Batch 011 — slice 08 audit (data rows 1071–1080)

Read-only rules audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human tabletop seat (**H**)
and the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1071–1080 excluding
  the header (batch 11, slice 8; CSV lines 1072–1081). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 11` and `status = pending` at audit time and
  remain `pending` after it.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` (`DatabaseSync`, `readOnly: true`) by a scratchpad script. Name, mana
  cost, CMC, type line, Oracle text, colors, color identity, P/T, loyalty, rarity, set,
  collector number and keywords were read from that table by `scryfall_id`. All ten
  resolved to exactly one catalog row each (`SELECT COUNT(*) … WHERE scryfall_id = ?`
  returned 1 for every id); no duplicates, no misses.
- **Oracle text** below is copied verbatim from the catalog, including line breaks, em
  dashes and the catalog's own punctuation defects. Reminder text is marked as such.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolvers; a divergence means the card is not verified.
- **Terminology:** **Existing** = a reusable capability is present in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). **Partial** = a narrow or text-heuristic approximation. **Missing** = it does
  not exist and must be built once, shared by both seats.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1071 | 11 | Espers to Magicite | `6cb18871-dd23-4ce8-a535-16adefae63c0` | FIC 43, rare |
| 1072 | 11 | Notorious Sliver War | `5feced69-a138-4a56-85f2-7c2cbdde5fa6` | SUNF 41, common |
| 1073 | 11 | Awaken the Erstwhile | `ea166114-2f9b-4ca6-b573-1f49f7485580` | RNA 61, rare |
| 1074 | 11 | Maelstrom Colossus | `d7e724d7-05e7-4717-b4d9-dc7a5cf00e3b` | J25 754, common |
| 1075 | 11 | Lumengrid Drake | `f44e9820-2209-40a2-bc4f-46b440c05e9d` | SOM 36, common |
| 1076 | 11 | Claire D'Loon, Joy Sculptor | `0ecc9331-0f35-4921-bb27-58a22d3980a7` | UNF 165, rare |
| 1077 | 11 | Goblin Lyre | `951114fb-5ae5-4eb0-8e03-6e39b0b634b5` | ICE 319, rare |
| 1078 | 11 | Eager Glyphmage | `bf736de9-9bc4-49df-ae60-672ed4f83f32` | SOS 11, common |
| 1079 | 11 | Youthful Scholar | `43ae8147-bf25-44f9-b75f-837b81ebe0de` | DTK 84, uncommon |
| 1080 | 11 | Kudo, King Among Bears | `585e4e02-4873-4a65-a9ad-30cf0d5b6f79` | MH3 192, rare |

One row is **not a playable card**: 1072 is a sticker sheet (`type_line: Stickers`). It is
audited fully because the ledger contains it, but the correct digital treatment is
exclusion from decks/hands plus membership in the sticker-sheet pool, not a spell or
permanent. Row 1071 is an instant; rows 1073–1080 are normal cards.

## Shared primitive inventory (observed in this tree)

The IDs below are referenced by each card's "Shared primitives required" section. "Where"
names the file(s) that would own the general capability, not a speculative new folder.

| ID | Primitive | Status | Where / note |
| --- | --- | --- | --- |
| P01 | Zone-change event bus: `enters_battlefield`, `leaves_battlefield`, `dies`, `leaves_graveyard`, `exiled`, `discarded`, with event identity, pre-event snapshots, simultaneous batching and last-known information | **MISSING** | Zone moves are direct `set*` / `sendFromBattlefield` calls in `Show.tsx` and `botEngine.ts`; no events exist. Dies/leaves-graveyard triggers cannot be produced. |
| P02 | Triggered-ability engine: trigger condition, event binding, APNAP ordering, optional ("may"), intervening-if recheck, reflexive ("when you do") triggers, trigger copying, once-per-turn ledger, source-left independence | **PARTIAL** | `cardRules/trigger-stack.ts` has pure `putTriggersOnStack` / `resolveTop` / `resolveAll`; it has no condition, targeting, intervening-if, reflexive or delayed triggers and is not wired to cards. `parsePhaseTriggers` handles only upkeep/end draw/life/scry. |
| P03 | Stack and priority: spells and activated/triggered abilities on one stack, responses, instant-speed timing, fizzle when all targets become illegal, cast/trigger ordering | **PARTIAL** | `Show.tsx` has a spell `stack`, but no ability stack for triggered/activated abilities and no real priority pass. |
| P04 | Continuous-effect / layer engine: layer 4 (types), 6 (abilities), 7b (base P/T setting), 7c (modifiers/counters), 7d (switching); durations, timestamps, dependency, game-scoped ("for the rest of the game") effects | **MISSING** | No layers. Base P/T is printed value; one scalar `counters` is added ad hoc. |
| P05 | Shared effective-characteristics resolver: effective P/T, keyword set, color set, type/subtype set, mana value, used by both seats | **MISSING** | `getEffectiveCreaturePower` (mtgRules) and `botPower`/`botToughness` (botEngine) are separate ad-hoc functions; neither sees continuous effects, granted keywords or added subtypes. |
| P06 | Replacement-effect engine: entering tapped, regeneration shields, "instead" replacements, token doubling, commander command-zone choice, damage prevention, coin-flip replacement | **PARTIAL** | `entersTappedInfo` is a regex used only by land play; no replacement queue. |
| P07 | Activated-ability framework: arbitrary costs (mana, tap, sacrifice, discard, life), cost payment on activation, timing restrictions, target selection at activation, stack, fizzle | **PARTIAL** | `fixed-mana.ts`, `mana-activation.ts`, `land-search.ts`, `chosen-mana.ts` implement specific cards only. There is no general cost/ability model and no non-mana costs. |
| P08 | Mana-cost parsing/spending from a colored pool, including generic, hybrid and colorless | **EXISTS** | `parseManaCostDetailed`, `canPayMana`, `spendMana`/`trySpendMana` in `mtgRules.ts`; `{X}` is detected but never chosen or spent. |
| P09 | Target model: permanents, players, planeswalkers, cards in exile; "opponent or planeswalker"; legality/fizzle; hexproof, shroud, ward, protection | **PARTIAL** | `getTargetingSpec` only knows destroy/exile/bounce/fixed-damage for instants/sorceries; no player, planeswalker, exile-card or disjunctive targets, and no hexproof/ward/protection. |
| P10 | Token model: arbitrary named tokens with colors, types/subtypes, P/T, keywords; token ownership; token copies; tokens leaving the battlefield | **PARTIAL** | `buildTokenCard` supports only Treasure and a white 1/1 Spirit Soldier; it drops colors, P/T and keywords for other names. Tokens always cease to exist off the battlefield. |
| P11 | Copy-effect engine: copiable values, "except" exceptions, type replacement, X = 0, copies of non-permanent cards, token copies | **PARTIAL** | `cardRules/rhonas.ts` has an Eternalize-specific copy; not a general copier. |
| P12 | Library operations: reveal, private look, exile-until-condition, random bottom in a specified set, search, shuffle, fail-to-find | **PARTIAL** | `land-search.ts` searches basic lands; `ScryModal` and `LibrarySearchModal` exist. No exile-until or random-bottom-of-subset primitive. |
| P13 | Cascade keyword primitive: cast trigger, mana-value filter, exile-until, cast-without-paying, additional costs, X = 0, random bottom, stack ordering | **MISSING** | `cardHasKeyword('Cascade')` only detects text; nothing implements it. |
| P14 | Graveyard/exile mass operations and per-player graveyard ownership: exile every card in a graveyard as one event; owner vs controller; linked "exiled this way" sets | **MISSING** | Graveyards are plain arrays; no batch operation and no linked ability data. |
| P15 | Player resources beyond life: typed player counters (tickets, poison, energy), persistence, serialization, proliferate interaction | **MISSING** | Only `life` is tracked per player. |
| P16 | Sticker subsystem: sticker sheets/inventory, ticket costs, sticker kinds (name/art/ability/P-T), placement only when instructed, public-zone persistence, removal on hand/library, reuse, layer-6/7b integration, non-copiable | **MISSING** | No sticker, sheet or ticket state anywhere. |
| P17 | Coin-flip / random primitive: shared seeded RNG, coin result, die roll, replacement/extra-flip effects, public result | **PARTIAL** | `botEngine.ts` has a private `seededRandom`; `Show.tsx` has `shuffleArray`/`Math.random`. No shared, serializable, auditable RNG or coin-flip model. |
| P18 | Discard engine: discard all cards in hand, simultaneous per-player discard, per-card and "one or more" triggers, madness and other replacements, commander replacement | **PARTIAL** | Bot cleanup discards to hand size; no general discard, no human discard-all, no discard events. |
| P19 | Combat and damage: flying/reach enforcement, declared blockers, damage assignment, first strike, deathtouch, trample, lifelink, marked damage, planeswalker loyalty, dual-type handling | **PARTIAL** | `defendAgainst` is a heuristic; `dealCombatDamage` uses it. Flying is detected but not enforced for blocking; no marked-damage model for the human seat beyond lethal checks. |
| P20 | Protection implementation for characteristic-based qualities ("protection from creatures with two or more creature types") and for color/source-based qualities | **MISSING** | No protection model at all. |
| P21 | Type/subtype predicates and creature-type counting, after layer-4 changes | **PARTIAL** | Inline `includes('creature')` checks; `land-search.ts` has basic-land helpers. No "creature type count" helper. |
| P22 | "Dies" trigger semantics: battlefield→graveyard destination, last-known controller, tokens, replacement effects that redirect the zone | **MISSING** | No died event; no graveyard destination tracking. |
| P23 | Game-scoped rules modifications ("for the rest of the game", "tokens become cards"): persistent, source-independent, serializable, applicable to objects that exist later | **MISSING** | No persistent effect registry. |
| P24 | Hidden-information and choice UI used by both seats: target pickers, "up to one", optional may, choose-a-card-from-exile/hand/graveyard, sticker placement, coin-flip display | **PARTIAL** | `ScryModal`, `LibrarySearchModal`, target overlays for instants exist; no exile-card, player/planeswalker, sticker or coin UI. |
| P25 | Bot parity: bots consume the same events/resolvers and make deterministic choices; no Oracle-substring shortcuts | **MISSING** | `botEngine.ts` re-implements simplified heuristics and scans Oracle text for keywords (`hasKeyword`). |
| P26 | Mana-value computation for split, modal double-faced and adventure cards and for `{X}` cards off the stack | **PARTIAL** | The catalog `cmc` column is used directly; no stack/off-stack distinction and no split/adventure handling. |

Important baseline facts that affect this slice (checked in the tree):

- `TabletopCardItem` / `CardInstance` is `{ uid, card, finish, tapped, counters: number,
  summoningSick? }`; `BotPermanent` is `{ uid, key, tapped, sick, counters: number }`.
  There is one scalar `counters`; it is reused as +1/+1, loyalty (by `getInitialBattlefieldCounters`)
  and any proliferate target. There is no typed counter store, no marked damage and no
  per-permanent sticker list.
- `parseCardEffects(card)` is a flat regex sweep over the whole Oracle text. It has no
  ability boundaries, no trigger/condition awareness and no zone awareness, and
  `castSpell` applies it to every permanent's Oracle text as if it were one ETB.
  Notably it will fire a "draw two cards" dies trigger on cast (Youthful Scholar) and
  will create a wrong token for a token-making ETB (Eager Glyphmage).
- `applyEffectsBatch` handles `destroy_or_exile_target` by logging only; permanents and
  lands never prompt for a target. `getTargetingSpec` is instant/sorcery-only.
- `castSpell` for a permanent runs `parseCardEffects` immediately on cast; the land
  branch of `playFromHand` never runs effects at all. There is no general ETB, dies or
  leaves-the-battlefield trigger path.
- `botEngine.ts` has no stack, no triggers, no ETB/dies events, no continuous effects and
  no token catalogue. Its `hasKeyword` is a plain `oracle_text.toLowerCase().includes`
  scan, so conditional or sticker-granted keywords are invisible or always-on.
- Neither seat tracks owner distinct from controller, a token's "is a card" status, a
  sticker, a ticket counter, a coin flip, a linked-ability set or a "for the rest of the
  game" effect.

Concrete misfires for this exact slice under the current engine:

- **Espers to Magicite**: no effect is parsed at all (`exile each opponent's graveyard`
  needs `target|all|up to`; `create a token that's a copy …` does not match the token
  regex), so casting it is a no-op. There is no reflexive trigger, no exile set, no
  copy token and no target.
- **Notorious Sliver War**: `isPermanentCard` returns false and `canPlayCardNow` accepts
  an empty cost as `{0}`, so the human can "cast" this non-permanent spell from hand; it
  does nothing. Its catalog `keywords` field is `Protection` only because a sticker line
  contains the word, so `cardHasKeyword('Protection')` wrongly reports protection if it
  is ever on the battlefield.
- **Awaken the Erstwhile**: no discard and no token. `"creates that many … tokens"` does
  not match the quantity pattern, and discard is not parsed.
- **Maelstrom Colossus**: `cardHasKeyword('Cascade')` sees the keyword, but there is no
  cascade trigger, no exile-until, no free cast and no random bottom.
- **Lumengrid Drake**: the bounce sentence matches the generic bounce tag, but the
  permanent path only logs `Return target creature to its owner's hand.` — no target is
  chosen, nothing is bounced, the metalcraft condition is ignored and flying is not
  enforced in blocking.
- **Claire D'Loon**: nothing is parsed; there is no token persistence, no token-card
  model and no activated ability.
- **Goblin Lyre**: `deals damage … equal to` does not match the fixed-damage regex; the
  sacrifice-cost ability, coin flip and dynamic damage are all absent.
- **Eager Glyphmage**: the token regex fires on cast and builds a white 1/1 Inkling with
  no flying (wrong color set, missing flying); the bot gets nothing.
- **Youthful Scholar**: `draw two cards` matches the generic draw tag, so the human draws
  two on **cast** (a false ETB) and never on death; the bot gets nothing.
- **Kudo, King Among Bears**: no continuous effect; other creatures keep printed P/T and
  do not become Bears in either seat.

---

## 1. Espers to Magicite

- **scryfall_id:** `6cb18871-dd23-4ce8-a535-16adefae63c0`
- **Name:** Espers to Magicite
- **Printing:** FIC 43 — Final Fantasy Commander, rare
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **P/T / loyalty:** — / —
- **Keywords (catalog):** none
- **Oracle text:**

> Exile each opponent's graveyard. When you do, choose up to one target creature card exiled this way. Create a token that's a copy of that card, except it's an artifact and it loses all other card types.

### Abilities, triggers, statics and choices

1. **Card body and casting.**
   - `{3}{B}`, mana value 4, black instant. Cast at instant speed, at any time its
     controller has priority. It has no targets as it is cast; it can be countered and
     copied like any instant. It is not a permanent and never enters the battlefield.
   - The spell's color is black for color-based effects. It has no alternative or
     additional cost and no X.

2. **First instruction — "Exile each opponent's graveyard."**
   - In a two-player game, exile every card in the controller's single opponent's
     graveyard. In multiplayer, exile every card in **each** opponent's graveyard
     (teammates' graveyards are not opponents' graveyards).
   - The graveyard is identified by which player's graveyard zone the cards are in, not
     by ownership. A card owned by the caster but physically in an opponent's graveyard
     is exiled; a card owned by an opponent but physically in the caster's graveyard is
     not.
   - Every card in each affected graveyard is exiled simultaneously as one instruction.
     The graveyards become empty. This is one zone-change event per graveyard for trigger
     purposes:
     - "Whenever one or more cards leave your graveyard" triggers once for the event on
       the graveyard's owner, and "one or more" is evaluated against the pre-event
       graveyard, not per card.
     - "Whenever a card is put into exile" triggers per card if the wording is per-card,
       or once if the wording is "one or more".
     - It does **not** trigger "dies": no permanent moved to a graveyard.
     - It triggers leaves-graveyard effects on the **owner of the graveyard**, not the
       spell's controller.
   - Tokens are not normally in a graveyard, but with a token-card effect (Claire D'Loon)
     a token that is a card can be in a graveyard; it is a card in that zone and is
     exiled by this instruction. It is still a token.
   - Replacement effects that modify exiling from a graveyard apply ("If a card would be
     exiled from a graveyard, … instead"). The spell does as much as possible.
   - If an opponent's graveyard is already empty, the instruction is still performed
     (nothing happens for that graveyard).

3. **Reflexive trigger — "When you do, …" (CR 603.12).**
   - This is a **reflexive triggered ability**, not a second instruction of the spell and
     not a target chosen at cast. It triggers when the "exile each opponent's graveyard"
     action has been performed during the spell's resolution. It is put on the stack
     after the spell finishes resolving, controlled by the spell's controller; all
     players receive priority and may respond to it normally (official ruling).
   - Because the action "exile each opponent's graveyard" is performed even if the
     graveyards are empty, the reflexive ability triggers in any game with at least one
     opponent regardless of whether any card was actually exiled. In a two-player game
     there is always an opponent, so it always triggers.
   - If the spell is countered, it never resolves, the action is not performed, and the
     reflexive ability never triggers. If the spell is copied, each copy resolves
     separately and each copy's reflexive ability has its own linked exiled set.
   - The reflexive ability is a triggered ability and can itself be countered (e.g.,
     Stifle); if it is, no target is chosen and no token is created.

4. **Reflexive target — "choose up to one target creature card exiled this way."**
   - The target is chosen as the reflexive ability is put on the stack, after the spell
     resolved. It is a **linked ability**: "exiled this way" restricts legal choices to
     the exact set of cards exiled by that resolution of that spell (or that copy). Cards
     exiled by other effects, or by another copy, are not legal.
   - "Up to one" means zero or one. The controller may choose no target even when legal
     creature cards exist; choosing none creates no token. If a target is chosen, it must
     be a **creature card** in exile (card type creature).
   - Characteristic check uses the card's characteristics in exile. For a modal
     double-faced card the front face is used while it is in exile; for a split card the
     card has both halves' characteristics and is a creature card if at least one half is
     a creature; for an adventure card the creature characteristics are on the main face.
     Tokens that are cards use their current token characteristics.
   - The target can be a card owned by any player (including the caster) as long as it
     was exiled this way and is a creature card.
   - If the target leaves exile before the reflexive ability resolves (effects exist that
     process or move cards from exile), it is an illegal target and the ability does not
     resolve: no token is created. If the target is still in exile but no longer a
     creature card (via characteristic-changing effects on exiled cards), it is illegal.
   - The target is public; the exiled set is public (exile is a public zone).

5. **Effect — "Create a token that's a copy of that card, except it's an artifact and it
   loses all other card types."**
   - The token is created under the spell controller's control and enters the
     battlefield. It is a token and a permanent.
   - **Copiable values:** the token copies exactly what was printed on the exiled card
     and nothing else — it does not copy any information about any object that card may
     have been before it was exiled (official ruling). It copies printed name, mana cost,
     color(s), type line, P/T (if any), loyalty/defense, rules text, keywords and other
     printed characteristics.
   - **Type exception:** the token is an artifact **instead of its other card types**.
     Its card types become just artifact; it is not a creature, enchantment, instant,
     sorcery, land, planeswalker or battle even if the copied card was one. The
     replacement is itself a copiable value of the token (official ruling). Creature
     subtypes (e.g., Human, Warrior) are subtypes, not card types, and remain on the
     token unless another effect removes them; they are inert while the token is not a
     creature. A copied Vehicle (an artifact already) remains an artifact Vehicle with
     its P/T and crew ability; a copied Equipment remains an Equipment artifact and
     enters unattached; a copied Aura loses the enchantment card type, so it is no longer
     an Aura permanent despite the Aura subtype.
   - **Mana value / X:** the token's mana value is the copied card's mana value. If the
     copied card has `{X}` in its mana cost, X is 0 (official ruling). Color is copied;
     the token is not made colorless by becoming an artifact.
   - **Abilities:** the token has the copied card's abilities. Any "when this permanent
     enters" ability the copied card has will trigger when the token is created; any "as
     this permanent enters" or "this permanent enters with …" ability works as well
     (official ruling). Static abilities function if their conditions can be met even
     though the token is not a creature (e.g., an anthem ability, a mana ability, an
     activated ability).
   - The token is legendary if the copied card is legendary; the legend rule applies as a
     state-based action.
   - Token creation is subject to replacement effects, including token doubling and
     "can't create tokens". The artifact override makes the token a legal battlefield
     permanent even when the copied card is an instant or sorcery.
   - The token is not a card (except under a Claire D'Loon effect, which can make tokens
     the player owns into cards); normally if it leaves the battlefield it ceases to
     exist.

6. **Copying and multiple resolutions.**
   - If the spell is copied, the copy is not cast and its own resolution exiles graveyards
     again (possibly empty) and creates its own reflexive trigger with its own linked set.
     A token created by a copy copies the card chosen by that copy only.
   - If the reflexive ability is copied (trigger-copy effect), each copy has the same
     target unless the effect allows new targets; each creates its own token copy.
   - If the spell's controller changes (e.g., via a spell-stealing effect), the reflexive
     ability is controlled by the controller of the spell at resolution; "opponent" and
     "your" are relative to that controller.

### Human (H) requirements

- Cast at instant speed from hand with correct `{3}{B}` payment; put it on the stack; let
  opponents respond; resolve the mass exile.
- Show the exiled cards grouped by graveyard and, when the reflexive trigger is put on
  the stack, present an **optional target picker** filtered to creature cards in the
  linked exiled set, with an explicit "choose none" option. Do not allow cards exiled by
  other effects or by other copies.
- Handle responses to the reflexive trigger: if the target is moved out of exile, the
  ability fizzles with no token.
- Render the token with the artifact type override, copied characteristics, copied
  abilities, legend status and correct mana value (X = 0). Fire the token's own ETB/as-
  enters abilities. Apply token-doubling/replacement.
- Log the mass exile, the reflexive trigger, the chosen target and the token creation.
- Do not let the current parser treat the "create a token" clause as a generic ETB; it
  must not fire on cast without a chosen target.

### Bot (B) requirements

- Cast at instant speed when the bot decides it is worth it (reverse-hosing graveyards or
  making a copy token).
- Use the same mass-exile and reflexive-trigger resolver. The bot must choose zero or one
  creature card from the linked exiled set using its policy, and must be able to decline.
- The exiled cards are public, so the bot may use them; it must not see anything else.
- Create the same artifact-copy token through the shared token/copy engine, with the same
  type override, abilities, ETB triggers and legend rule.
- If the bot casts it and an opponent responds by moving the chosen card out of exile,
  the token must not be created.

### Edge cases

- Opponent's graveyard empty → reflexive trigger still goes on the stack; choose none; no
  token.
- Two opponents (multiplayer) → one linked set containing cards from both graveyards; the
  target may come from either.
- A card owned by the caster in an opponent's graveyard is exiled; a card owned by an
  opponent in the caster's graveyard is not.
- Fang-style "one or more cards leave your graveyard" triggers once per graveyard event,
  not once per card; per-card "whenever a card leaves" effects trigger per card.
- The target is chosen after the spell resolves, so players can respond to it; Stifle on
  the reflexive trigger means no token.
- The chosen creature card leaves exile in response → illegal target, no token.
- The copied card is a legendary creature → token is a legendary artifact; legend rule can
  kill either the token or an existing legend with the same name.
- The copied card has an ETB that targets ("When this enters, destroy target …") → the
  token's ETB triggers and its controller chooses targets.
- The copied card has an "as this enters, choose a color" ability → choose on token entry.
- The copied card has `{X}` in its cost → X = 0 for the token's mana cost and any
  "enters with X counters" ability.
- The copied card is a Vehicle → artifact Vehicle token; it can be crewed; while crewed
  its P/T apply.
- The copied card is an Aura → artifact with the Aura subtype but not an enchantment; it
  is not an Aura and does not attach.
- The copied card is an Equipment → artifact Equipment; it enters unattached.
- The copied card is a planeswalker → the token is an artifact, not a planeswalker; its
  loyalty ability cannot be activated because it is not a planeswalker (unless another
  effect makes it one). Its printed loyalty is copied but inert.
- The copied card is an instant/sorcery → the token is an artifact, so it can exist; the
  instant/sorcery text is copied but does not make it a spell.
- Token doubling creates two tokens; each is an independent copy of the same card.
- If the token is later made a creature, its copied P/T and creature subtypes apply; if
  it is a copy of a card with a CDA, the CDA works according to the layers.
- If the copied card has a name-based ability referring to its printed name, the token has
  that name and the ability refers to it correctly.
- A face-down card in a graveyard is a normal card and is evaluated by its front face.
- The token copy's type override is copiable; a later copy of the token is an artifact.

### Shared primitives required

- **P01 (MISSING)** — mass graveyard leaves/exile events with pre-event snapshots and
  per-card vs "one or more" batching.
- **P02 (PARTIAL)** — reflexive "when you do" trigger, linked ability set, and target
  chosen when the trigger goes on the stack.
- **P03 (PARTIAL)** — ability stack and responses to the reflexive trigger.
- **P09 (PARTIAL)** — target a creature **card in exile** from a linked set, with fizzle.
- **P10/P11 (PARTIAL/MISSING)** — arbitrary token copy with printed-value copying, type
  override, copied abilities, legend status and ETB/as-enters hooks.
- **P14 (MISSING)** — exile every card in one or more graveyards as a batch, with
  owner/controller distinction.
- **P05/P26 (MISSING/PARTIAL)** — shared mana value and characteristics for the copied
  token, including X = 0.
- **P24/P25 (PARTIAL/MISSING)** — optional linked-set target UI and the same resolver for
  the bot.

---

## 2. Notorious Sliver War

- **scryfall_id:** `5feced69-a138-4a56-85f2-7c2cbdde5fa6`
- **Name:** Notorious Sliver War
- **Printing:** SUNF 41 — Unfinity Sticker Sheets, common
- **Cost / CMC:** none / 0
- **Type line:** Stickers
- **Colors / identity:** none / none
- **P/T / loyalty:** — / —
- **Keywords (catalog):** `Protection` (data artifact from the sticker text; see below)
- **Oracle text (verbatim; four sticker definitions):**

```text
{TK}{TK} — {5}: Creatures you control get +1/+1 until end of turn.
{TK}{TK}{TK} — Protection from creatures with two or more creature types
{TK}{TK} — 3/3
{TK}{TK}{TK}{TK}{TK} — 9/6
```

### Abilities, triggers, statics and choices

1. **This is a sticker sheet, not a playable card.**
   - Its type line is `Stickers`. It is not an artifact, creature, enchantment, land,
     planeswalker, battle, instant or sorcery. It is never cast, never put on the stack,
     never enters the battlefield and is not a permanent. It has no mana cost and mana
     value 0.
   - It is kept in the **sticker-sheet pool**, not in a deck, hand, library, graveyard or
     exile. Each game a player has access to at most **three sticker sheets**: in
     Constructed a minimum of ten unique sheets are registered and three are chosen at
     random before the game; in Sealed/Draft the player chooses up to three from the
     sheets they opened. The subsystem must model this pool and the per-game choice
     (including randomness in Constructed).
   - The ledger row must therefore be **excluded from castable/playable card lists**, not
     treated as a zero-cost spell or a blank permanent. The current engine's
     `isPermanentCard` returns false and `canPlayCardNow` accepts an empty cost as `{0}`,
     so the human can currently "cast" it from hand as a no-op spell; that is wrong.
   - The catalog `keywords` field is `Protection` only because one sticker line contains
     the word. It is not a printed keyword of a permanent and must never make
     `cardHasKeyword(card, 'Protection')` true for any object.

2. **Sticker/ticket model (CR 123 and the Unfinity release notes).**
   - A **sticker** is a marker placed on an object that modifies its characteristics.
     Stickers are placed **only when an effect specifically instructs a player to place
     a sticker**; there is no free "stick a sticker" action. The effect instructs the
     player during its resolution, and placement happens as part of that resolution.
   - **Tickets** are a kind of counter that players get, denoted `{TK}`. A sticker's
     printed `{TK}` symbols are its **sticker cost**: as the sticker is placed, the
     player must pay that many **ticket counters** from their own ticket count. A sticker
     with no `{TK}` (name/art stickers) is free. Tickets are a per-player resource,
     persist for the game and can be added by other effects ("you get {TK}{TK}").
   - A player can never place a sticker on a card (or other object) they do not own, even
     if an effect appears to allow it.
   - You must take an available sticker from one of your accessible sticker sheets; a
     sticker already stuck to a card is not available. After a sticker is removed it
     returns to its sheet and can be stuck again.
   - Stickers remain on a card in any **public zone** (battlefield, graveyard, exile,
     stack, command zone). They are removed if the card is put into a player's **hand or
     library** (and go back to the sheet). Stickers are removed from a token if the token
     leaves the battlefield and ceases to exist. The effects of stickers apply only while
     the object is on the battlefield.
   - Stickers are **not copiable**: a copy of a stickered card does not get the stickers
     (Unfinity release notes, copy-effect ruling).
   - Sticker kinds: name (adds to the name; text-changing effect), art (cosmetic in
     non-acorn play, but the object counts as "stickered"), ability (adds abilities in
     layer 6; never removes abilities or text), power/toughness (sets **base** P/T in
     layer 7b). A permanent may have multiple stickers; multiple P/T stickers are
     allowed and the most recent P/T sticker applies.

3. **Sticker 1 — ability sticker, cost `{TK}{TK}` (2 ticket counters).**
   - Text: `{5}: Creatures you control get +1/+1 until end of turn.`
   - It grants the permanent the activated ability `{5}: Creatures you control get +1/+1
     until end of turn.` The ability belongs to the stickered permanent and is controlled
     by that permanent's controller.
   - The ability is a normal activated ability: it uses the stack, can be activated at any
     time its controller has priority (no timing restriction), can be activated repeatedly,
     and can be responded to. `{5}` is generic mana paid from the controller's pool. It
     does not tap the permanent.
   - On resolution it creates a continuous effect in layer 7c: each creature controlled
     by the ability's controller (the "you" is fixed at resolution) gets +1/+1 until end
     of turn. The effect applies to creatures that player controls for the rest of the
     turn, including creatures that enter later. Multiple activations create multiple
     +1/+1 effects. If the source leaves the battlefield or the sticker is removed after
     the ability resolves, the already-created effect continues until end of turn; the
     ability itself can no longer be activated.
   - If the permanent is not a creature, it can still have and activate this ability; the
     ability does not require the source to be a creature.

4. **Sticker 2 — ability sticker, cost `{TK}{TK}{TK}` (3 ticket counters).**
   - Text: `Protection from creatures with two or more creature types.`
   - It grants the protection keyword ability in layer 6. Protection from a quality means
     the protected object/player (CR 702.16):
     - can't be damaged by sources with that quality;
     - can't be enchanted or equipped by attachments with that quality;
     - can't be blocked by creatures with that quality;
     - can't be targeted by spells or abilities from sources with that quality.
   - The quality is **"creatures with two or more creature types"**, not a color. It is a
     characteristic-based quality that must be re-evaluated continuously after layer-4
     type changes: count the creature's current creature subtypes. A creature with
     changeling has every creature type and therefore two or more (unless an effect
     removes types); a face-down creature with no creature subtypes has fewer than two.
     An object that is not a creature is not a "creature with two or more creature
     types".
   - The protection is on the stickered permanent, which need not be a creature; the
     targeting/damage/enchant/equip parts apply to it, and the blocking part applies only
     if it is a creature.
   - This sticker interacts directly with Kudo, King Among Bears (row 1080), which adds
     the Bear subtype to other creatures and can push a creature from one to two or more
     creature types.

5. **Sticker 3 — power/toughness sticker, cost `{TK}{TK}` (2 ticket counters).**
   - Text: `3/3`. It sets the permanent's **base power and toughness** to 3/3 in layer
     7b. It overwrites the printed P/T and earlier base-P/T-setting effects. Counters
     (layer 7c), +X/+X and other modifiers, and P/T switching (layer 7d) apply after it.
     A later base-P/T-setting effect (including a later P/T sticker or a later animation
     effect that sets P/T) overwrites it; when that later effect ends, the creature
     reverts to the sticker's 3/3.
   - On a noncreature permanent the sticker does nothing immediately, but it applies if
     the permanent later becomes a creature (e.g., a Vehicle that is crewed uses the
     sticker's base P/T; crew does not itself set P/T).
   - A star (`*`) P/T with a characteristic-defining ability is overwritten by the
     sticker.

6. **Sticker 4 — power/toughness sticker, cost `{TK}{TK}{TK}{TK}{TK}` (5 ticket counters).**
   - Text: `9/6`. Same rules as sticker 3, setting base P/T to 9/6. If both sticker 3 and
     sticker 4 are on the same permanent, the most recent one applies (the other still
     counts as a sticker for effects that count stickers, but has no effect on P/T).

7. **The sheet has no independent trigger, static effect or activated ability.**
   - Nothing happens merely because the sheet is in the player's sticker-sheet pool. Its
     lines are definitions used only when another effect instructs the player to place a
     sticker. The "abilities" above are what the placed stickers grant, not abilities of
     the sheet.

### Human (H) requirements

- Never show this row as a castable card or put it in a deck/hand. Maintain it in the
  sticker-sheet pool with its four sticker definitions, costs and kinds.
- Implement the sticker placement flow used by other cards: choose a sticker from an
  accessible sheet, verify ownership of the target permanent, choose the target, pay the
  ticket cost, confirm the sticker, and record it on the permanent.
- Render ticket counters per player; show remaining stickers per sheet.
- Apply ability stickers in layer 6 and P/T stickers in layer 7b, with correct timestamp
  ordering against Kudo-style setting effects and P/T modifiers.
- Implement protection from "creatures with two or more creature types" for targeting,
  blocking, damage, enchanting and equipping.
- On zone change to hand/library, remove the stickers and return them to the sheet; keep
  them in public zones; remove them when a normal token ceases to exist.
- Prevent placing a sticker on a permanent the player does not own.

### Bot (B) requirements

- The bot must have its own sticker-sheet pool and ticket counters, and must use the same
  placement/validation resolver as the human. It may not ignore ticket costs or place a
  sticker on an opponent's permanent.
- When an effect offers a sticker, the bot must choose a legal sticker and a legal
  permanent through the shared policy (deterministic, seeded where random selection is
  required), pay tickets, and apply the same layer effects.
- The bot must not treat the sheet as a card or try to cast it.

### Edge cases

- Two P/T stickers on one creature: most recent sets base P/T; both count for sticker
  counting; when the most recent is removed, the earlier one becomes active again.
- A P/T sticker on a Vehicle: base P/T applies when crewed; uncrewed it is a noncreature
  artifact.
- A P/T sticker on a noncreature that later becomes a creature via an effect that also
  sets P/T (e.g., an animation): the animation's P/T applies (later layer-7b effect).
- Kudo's base-P/T setting and a P/T sticker: the later timestamp wins (if Kudo entered
  after the sticker, Kudo overrides it; if the sticker is placed after Kudo, the sticker
  overrides Kudo for that creature).
- Kudo adds Bear, which can make a creature have two or more creature types and thus be a
  legal "creatures with two or more creature types" source for the protection sticker.
- Protection from creatures with two or more creature types does not stop a spell or
  ability from a noncreature source, even if the spell/ability would create or affect
  creatures.
- A sticker placed on a permanent that then changes zones: the sticker follows the card
  to public zones but has no effect there; if the card goes to hand/library the sticker
  is removed and can be reused.
- A normal token leaves the battlefield and ceases to exist → its stickers are removed.
  A token under Claire D'Loon that becomes a card and goes to a public zone does not
  cease to exist, so its stickers remain (treat as public-zone persistence).
- A copy of a stickered permanent does not copy the stickers.
- A name sticker changes only the name, not creature types; an ability sticker cannot be
  used to change a name.
- Ability stickers add abilities even if placed over other text; they never remove text.
- If a sticker's ability refers to "you", it is the controller of the permanent when the
  ability resolves.
- If the player has no tickets, they cannot place an ability/P-T sticker; free stickers
  can still be placed.
- If the sheet has no remaining copy of the chosen sticker, it is not available.
- Format legality: sticker sheets and Attractions are Unfinity/acorn content; if the
  format excludes them, exclude the sheet and the whole sticker system from that game
  rather than leaving a no-op card in the deck.

### Shared primitives required

- **P15 (MISSING)** — typed per-player ticket counters with persistence/serialization and
  proliferate interaction.
- **P16 (MISSING)** — complete sticker subsystem: sheets, inventory, kinds, ticket
  costs, placement-only-when-instructed, ownership, public-zone persistence, removal on
  hand/library, reuse, non-copiability.
- **P04/P05 (MISSING)** — layer-6 ability grant and layer-7b base-P/T setting with
  timestamps, plus a shared effective-characteristics resolver.
- **P20 (MISSING)** — protection for a characteristic-based quality, including creature-
  type counting.
- **P21 (PARTIAL)** — creature-type counting after layer-4 changes.
- **P24/P25 (PARTIAL/MISSING)** — sticker placement UI and bot policy.

---

## 3. Awaken the Erstwhile

- **scryfall_id:** `ea166114-2f9b-4ca6-b573-1f49f7485580`
- **Name:** Awaken the Erstwhile
- **Printing:** RNA 61 — Ravnica Allegiance, rare
- **Cost / CMC:** `{3}{B}{B}` / 5
- **Type line:** Sorcery
- **Colors / identity:** black / `B`
- **P/T / loyalty:** — / —
- **Keywords (catalog):** none
- **Oracle text:**

> Each player discards all the cards in their hand, then creates that many 2/2 black Zombie creature tokens.

### Abilities, triggers, statics and choices

1. **Card body and casting.** `{3}{B}{B}`, mana value 5, black sorcery. Cast at sorcery
   speed (own main phase, empty stack). It has no targets. It can be countered and
   copied. It is not a permanent.

2. **Instruction 1 — "Each player discards all the cards in their hand."**
   - All players discard **simultaneously**: the caster, every opponent, and in
     multiplayer every other player. No player may respond between individual discards;
     the spell resolves as one action.
   - Each player discards **every card currently in their hand**, regardless of type,
     including lands, creatures, instants and cards with special discard behavior.
   - If a player's hand is empty, that player discards nothing and later creates zero
     tokens.
   - This is a real discard, not "put into graveyard": effects that trigger "whenever you
     discard" and "whenever an opponent discards" apply, and replacement effects that
     modify discarding apply. Each discarded card is a discard event for per-card
     triggers; "one or more cards" triggers fire once per player who discarded at least
     one card.
   - **Madness** (and similar): the discard is replaced by exiling the card and the player
     may cast it for its madness cost. The card still counts as discarded for the token
     count and for discard triggers.
   - **Commander**: if a commander is discarded, its owner may put it into the command
     zone instead of the graveyard (CR 903.9, a replacement effect). The choice is offered
     as the discard happens; the card still counts as discarded.
   - A "can't discard" effect means that player discards nothing; a replacement such as
     "if you would discard a card, discard two instead" changes what is actually
     discarded and therefore the count.
   - The discards are simultaneous across players, but the game still records each
     player's own count for the next instruction.

3. **Instruction 2 — "… then creates that many 2/2 black Zombie creature tokens."**
   - "that many" is per player: each player creates one token for **each card that player
     discarded**, not the total discarded by all players (official ruling). A player who
     discarded 4 cards creates 4 tokens; a player who discarded 0 creates 0.
   - Each player creates tokens under **their own control**; the caster does not create
     tokens for other players.
   - Token characteristics: name "Zombie", type `Token Creature — Zombie`, color black,
   power 2, toughness 2, no abilities, mana value 0.
   - The token creation happens after all discards complete. It is one token-creation
     event per player producing that player's count; "whenever you create one or more
     tokens" triggers once per player (per batch), not once per token. Each token enters
     separately for ETB-based triggers ("whenever a creature enters" fires per token).
   - Token creation is subject to replacement/doubling per player. The number of
     *attempted* tokens is fixed by the discard count; replacements may change the final
     number.
   - If a player's tokens can't be created (e.g., "can't create tokens"), that player
     creates none; the other players are unaffected.
   - The tokens are creatures, so they have summoning sickness on the turn they enter
     (unless an effect grants haste). They can be created during any player's turn (the
     sorcery is cast by its controller, so normally during that controller's main phase).

4. **Ordering and triggers.**
   - The spell's resolution is: all discards, then all token creation. Triggered abilities
     caused by the discards wait until a player would receive priority, which is after the
     whole spell has resolved. So discard triggers are put on the stack only after the
     Zombie tokens have already been created.
   - The spell has no choices beyond casting it: no targets, no modes, no X. "Each
     player" is mandatory.

5. **Copies and control.**
   - A copy of the spell resolves with the same instructions; each player discards again.
   - If the spell's controller changes, "each player" is unchanged (all players), and each
     player creates tokens under their own control.

### Human (H) requirements

- Resolve a simultaneous discard-all for every seat. The human's hand is emptied; the
  bot/opponent hands must be emptied in their own state. Record each player's discarded
  count atomically.
- Offer commander-to-command-zone replacement choices for any commander discarded, and
  offer madness casts/replacements where applicable.
- After all discards, create the correct number of 2/2 black Zombie tokens for each
  player under that player's control, using the shared token factory.
- Put discard triggers on the stack only after the spell finishes; never interleave them
  before the tokens.
- Display the per-player discard counts and token counts in the log.
- Do not draw, mill or otherwise alter hands other than discarding.

### Bot (B) requirements

- Empty the bot's own hand and create its own tokens through the same resolver. The bot
  must also cause the human's hand to be discarded and the human's tokens to be created
  (the effect is global, not caster-only).
- Handle the bot's madness/commander/discard replacements with the shared rules; do not
  hardcode "discard hand" as a client-only action.
- The bot must not gain hidden information: it may count the human's hand (hand size is
  public) but must not see the human's card identities before they are discarded.
- Put discard triggers on the stack after the spell, in APNAP order.

### Edge cases

- A player with 0 cards in hand discards nothing and creates 0 tokens; the other players
  still discard and create.
- In a two-player game both players discard and both create tokens equal to their own
  hand sizes — the caster can end up with more or fewer tokens than the opponent.
- Discarding a card with madness: it is exiled instead of put into the graveyard, still
  counts as discarded, and can be cast; the token count includes it.
- Discarding a commander: owner may move it to the command zone; it still counts as
  discarded; no dies trigger (it was not on the battlefield).
- A "can't discard" effect: that player discards 0 and creates 0.
- A replacement that discards additional cards changes that player's count.
- A card that triggers on discard ("whenever you discard a card, draw a card") resolves
  only after the whole spell; it cannot change the token count (the count was already
  fixed in the same resolution).
- If a player loses the game from a discard trigger after the spell resolves, tokens
  already created remain (unless the player leaving removes them).
- Token doubling: each player's batch is doubled per replacement; "that many" is the
  pre-replacement count.
- Tokens are not cards; if they leave the battlefield they cease to exist (unless Claire
  D'Loon applies to their owner).
- If an effect says "each player discards their hand" and a player has replacement "if
  you would discard a card, exile it instead", it is still discarded.
- The tokens have no mana cost and no abilities; they are not Zombies with any keyword.

### Shared primitives required

- **P18 (PARTIAL)** — simultaneous discard-all across all seats, per-card and batch
  events, madness/commander/replacement handling.
- **P01 (MISSING)** — discard events and ETB events for the created tokens.
- **P02 (PARTIAL)** — triggered abilities from discards ordered after the spell.
- **P10 (PARTIAL)** — a correct 2/2 black Zombie token definition (currently only
  Treasure and a white 1/1 Spirit Soldier exist).
- **P15 (MISSING)** — per-player state must include hand and token creation counts;
  commander/replacement state.
- **P06 (PARTIAL)** — discard and token replacements, including token doubling.
- **P24/P25 (PARTIAL/MISSING)** — hidden-hand handling and the same global resolver for
  the bot.

---

## 4. Maelstrom Colossus

- **scryfall_id:** `d7e724d7-05e7-4717-b4d9-dc7a5cf00e3b`
- **Name:** Maelstrom Colossus
- **Printing:** J25 754 — Foundations Jumpstart, common
- **Cost / CMC:** `{8}` / 8
- **Type line:** Artifact Creature — Golem
- **Colors / identity:** colorless / none
- **P/T:** 7/7
- **Keywords (catalog):** `Cascade`
- **Oracle text:**

> Cascade (When you cast this spell, exile cards from the top of your library until you exile a nonland card that costs less. You may cast it without paying its mana cost. Put the exiled cards on the bottom in a random order.)

### Abilities, triggers, statics and choices

1. **Card body and casting.** Colorless artifact creature Golem, 7/7, `{8}`, mana value 8.
   Cast at sorcery speed (creature). No ETB, no activated ability, no other printed
   ability. The only rules-bearing ability is **cascade**; the parenthetical is reminder
   text.

2. **Cascade is a triggered ability (CR 702.85).**
   - Cascade triggers **when you cast the spell** (when the spell is put on the stack).
     It goes on the stack above the cascade spell and resolves **before** it. It is not an
     ETB and not part of the spell's resolution.
   - Because it is a cast trigger, it resolves even if the cascade spell is later
     countered, and it does not trigger if the spell is merely copied without being cast.
   - If a spell somehow has cascade more than once, each instance triggers separately and
     resolves separately.
   - The cascade trigger can itself be countered (e.g., Stifle); then no cards are exiled
     and nothing is cast.
   - The trigger is mandatory: when it resolves, you **must** exile cards. The only
     optional part is whether you cast the last card exiled (official ruling).

3. **Exile until a qualifying card.**
   - Exile cards from the top of your library one at a time until you exile a **nonland
     card** whose **mana value is less than** the cascade spell's mana value. For Maelstrom
     Colossus that threshold is 8, so any nonland card with mana value 7 or less qualifies.
   - "Costs less" means mana value, not mana paid. A spell's mana value is determined only
     by its mana cost; ignore alternative costs, additional costs, cost increases and cost
     reductions (official ruling).
   - **Split cards:** mana value is the combined mana value of both halves. A split card
     whose combined mana value is less than 8 qualifies; if cast, you may cast either half
     but not both (official ruling).
   - **Modal double-faced cards:** the card's mana value is the front face's mana value;
     if cast, the resulting spell's mana value must still be less than 8 (2021 rules
     change).
   - **Adventure cards:** the card's mana value is the creature's mana value; the cast
     Adventure half's resulting spell must have mana value less than 8 (2021 change).
   - **`{X}` cards:** a card with `{X}` in its cost has mana value 0 in the library,
     which is less than 8, so it qualifies; if cast without paying, X must be 0 (official
     ruling).
   - Lands are skipped and exiled (they just do not stop the loop). If the library runs
     out before a qualifying nonland card is found, exile all remaining cards; no card is
     cast and all exiled cards go to the bottom in a random order.
   - The cards are exiled **face up**; all players see them (official ruling).

4. **Optional free cast.**
   - You may cast the qualifying nonland card **without paying its mana cost**, provided
     the resulting spell's mana value is also less than the cascade spell's mana value.
     The 2021 change added the "resulting spell" check for split/MDFC/adventure cases
     (official ruling).
   - You may decline. Declining is a choice; the card then goes to the bottom with the
     rest.
   - Casting during the cascade trigger's resolution ignores normal timing restrictions:
     you may cast a sorcery or creature at instant timing as part of the cascade
     resolution.
   - You cannot choose an alternative cost. You must pay any **additional** costs; if a
     mandatory additional cost cannot be paid, you cannot cast the card (official ruling).
   - `{X}` must be 0.
   - If you cast the card, it goes on the stack **above** the cascade spell. When it
     resolves, it resolves before Maelstrom Colossus.
   - The cast card is a real spell: it can be countered, it triggers cast triggers and
     magecraft, and its own cascade triggers if it has cascade.
   - If the cast spell is countered, it was still cast; it is **not** returned to the
     bottom.

5. **Bottom of library.**
   - After the optional cast, put all cards exiled this way that were **not cast** on the
     bottom of your library in a **random order**. This includes the qualifying card if
     you declined. It does not include a card you cast (even if that spell was countered).
   - The random order is over the exiled set only; do not shuffle the whole library or the
     other bottom cards.
   - If the cast card leaves the stack for exile or graveyard, it is still "cast" and is
     not put on the bottom.
   - The shuffle/randomization must be shared and auditable (seeded for tests), not a
     client-only shuffle.

6. **No other choices.** The controller chooses whether to cast the exiled card (and, for
   split/MDFC/adventure, which half/face) and, for an `{X}` card, X = 0 is forced. There
   are no targets in cascade itself.

### Human (H) requirements

- On cast, put a cascade trigger on the stack above the spell, before the creature
  resolves. Exile from the top card by card, face up, showing each card to all players.
- Compute mana value correctly for split, modal DFC, adventure and `{X}` cards, using the
  shared mana-value resolver (not the catalog `cmc` blindly for DFC/split).
- Stop at the first nonland card with mana value < 8. Offer the optional cast with the
  card's actual costs (additional costs required, alternative costs disallowed, X = 0).
- If the player casts it, put it on the stack above Maelstrom Colossus and let priority
  proceed; if declined, put the exiled non-cast cards on the bottom in random order.
- Apply the same random bottom ordering to the decline and library-empty paths.
- Do not confuse the reminder text with the spell's own resolution; the spell itself has
  no effect.

### Bot (B) requirements

- The bot must use the same cascade resolver: cast trigger, exile-until, mana-value
  comparison, free-cast decision, additional costs, X = 0, and random bottom.
- The bot's decision to cast the exiled card must be part of the shared policy; it must
  actually cast and resolve through the stack, not just log it.
- The bot must see the exiled cards (public) and must not get a private library order.
- Random bottom order must come from the shared RNG and be reproducible in tests.

### Edge cases

- Library empties before finding a qualifying nonland card: exile all, cast nothing, put
  them all on the bottom in random order.
- The first qualifying card is a land? Lands are skipped; keep exiling.
- The qualifying card is a split card with combined MV < 8: you may cast either half; the
  resulting half's MV must also be < 8.
- The qualifying card is a modal DFC: use the front face MV for the check; the chosen
  face's resulting spell MV must be < 8.
- The qualifying card is an adventure card: use the creature MV for the check; casting
  the Adventure requires the Adventure's MV < 8.
- The qualifying card has `{X}`: X = 0 when cast free.
- The qualifying card has a mandatory additional cost (e.g., "As an additional cost to
  cast, sacrifice a creature"): you must pay it or you cannot cast; if you cannot, it goes
  to the bottom.
- You decline the cast: the card goes to the bottom with the rest.
- You cast it and it is countered: it stays out of the bottom (it was cast).
- Maelstrom Colossus is countered after casting: the cascade trigger still resolves
  (cascade triggers on cast).
- Cascade trigger is countered: no exile, no cast, no bottom.
- The cast card has cascade: its cascade triggers and resolves before it.
- Two cascade instances: two separate exile-until loops and two separate bottom batches;
  order them as the triggers are put on the stack.
- A card exiled this way is a token? Tokens are not in libraries; irrelevant.
- Face-down cards in a library are not face down (only battlefield/stack); evaluate front
  faces.
- The mana value of a spell is fixed by its mana cost even if it was cast for an
  alternative cost, so cost reductions/increases do not change the threshold.
- If a card's mana value is not a number (e.g., `{X}` off the stack = 0), treat 0.

### Shared primitives required

- **P13 (MISSING)** — full cascade primitive: cast trigger, exile-until, mana-value
  filter, optional free cast, additional costs, X = 0, random bottom, stack ordering.
- **P12 (PARTIAL)** — exile-until-condition from the top of the library, face up, with a
  shared RNG for the bottom order.
- **P26 (PARTIAL)** — correct mana value for split, modal DFC, adventure and `{X}` cards;
  the catalog `cmc` is not sufficient.
- **P03 (PARTIAL)** — cast trigger on the stack above the spell, free cast during
  resolution and priority afterwards.
- **P06 (PARTIAL)** — additional-cost payment and replacement effects on casting.
- **P17 (PARTIAL)** — shared, serializable random order for the bottom.
- **P24/P25 (PARTIAL/MISSING)** — reveal/exile UI and the same cascade resolver for the
  bot.

---

## 5. Lumengrid Drake

- **scryfall_id:** `f44e9820-2209-40a2-bc4f-46b440c05e9d`
- **Name:** Lumengrid Drake
- **Printing:** SOM 36 — Scars of Mirrodin, common
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Drake
- **Colors / identity:** blue / `U`
- **P/T:** 2/2
- **Keywords (catalog):** `Flying`, `Metalcraft`
- **Oracle text:**

> Flying
> Metalcraft — When this creature enters, if you control three or more artifacts, return target creature to its owner's hand.

### Abilities, triggers, statics and choices

1. **Card body and casting.** `{3}{U}`, mana value 4, blue creature, 2/2. Cast at sorcery
   speed. It has no activated ability.

2. **Flying (CR 702.9).**
   - It can't be blocked except by creatures with flying or reach. It can block creatures
     without flying. Flying does not affect noncombat movement or targeting.
   - Summoning sickness does not prevent blocking; only attacking and `{T}`/`{Q}`
     activation.

3. **Metalcraft is an ability word with no rules meaning.** It labels the intervening-if
   condition; it is not a keyword ability and must not be parsed as one.

4. **ETB triggered ability with an intervening-if.**
   - "When this creature enters, if you control three or more artifacts, return target
     creature to its owner's hand."
   - Triggers on entering the battlefield from **any** zone (cast, reanimation, blink,
     "put onto the battlefield"), not on being cast. It goes on the stack after the
     permanent is on the battlefield and can be responded to.
   - **Intervening-if (CR 603.4):** the condition "you control three or more artifacts" is
     checked in two places:
     - when the trigger would be put on the stack — if false, the ability does not
       trigger at all; if it becomes true later in the same turn/step, it does not
       retroactively trigger;
     - when the ability resolves — if false then, the ability is removed from the stack
       and does nothing (no bounce).
   - "you" is the controller of the ability, fixed when it triggered (the player who
     controlled the Drake at that moment). If the Drake changes controllers before
     resolution, the condition still checks the original player's artifacts. If the Drake
     leaves the battlefield, the ability still resolves (source-left independence) and
     checks the original controller's artifacts.
   - **Artifact count:** count every permanent that player controls with the artifact
     card type, after layer-4 type changes: artifact creatures, Treasures, Equipment,
     Vehicles (even uncrewed), artifact lands, artifact tokens, etc. The Drake itself is a
     creature and not an artifact, so it does not count itself. The count is a
     "three or more" threshold.
   - Simultaneous entries: if the Drake and other artifacts enter at the same time (mass
     reanimation), the count is taken after all of them are on the battlefield, so the
     new artifacts can satisfy the condition.
   - **Target:** exactly one "target creature", any player's creature, chosen as the
     ability is put on the stack. Because the ability is put on the stack only when the
     condition is true, and the Drake itself is a creature on the battlefield, there is
     always at least one legal target; if there are no other creatures, the Drake must
     target itself (official ruling). The ability is mandatory and has no "up to".
   - Target legality is checked at resolution: it must still be a creature. If it left the
     battlefield, phased out, or stopped being a creature, the ability does not resolve
     (no bounce). Hexproof, shroud, ward and protection apply: the source is the blue
     creature Lumengrid Drake, so protection from blue or protection from creatures (and
     similar source-based protection) can make the target illegal; ward triggers when the
     caster targets an opponent's permanent.
   - **Effect:** return the target creature to its **owner's** hand (not its controller's
     hand). This is not a cast, not an ETB, and not a death:
     - It triggers leaves-the-battlefield abilities, not "dies".
     - If the creature is a token, returning it to hand makes it leave the battlefield;
       normally a token then ceases to exist (CR 111.7), so it does not actually go to
       hand. Under Claire D'Loon, a token that is a card can go to hand instead.
     - If the creature is a commander, its owner may put it into the command zone instead
       of their hand (CR 903.9, a replacement effect); offer the choice.
     - If the creature is an Aura or Equipment attached to something, it becomes
       unattached as it leaves.
     - Control changes do not matter: owner's hand, not controller's.

5. **No other abilities.** No alternative/additional costs, no activated abilities, no
   choices beyond the target (and the mandatory cast/entry decision). It is a normal
   creature for combat and removal.

### Human (H) requirements

- On every entry (cast, reanimation, blink, put-onto-battlefield), check the artifact
  count at trigger time. If 3+, put the trigger on the stack and require a creature
  target (including the Drake itself). If fewer than 3, do not put it on the stack.
- Recheck the artifact count on resolution; if it is now fewer than 3, remove the ability
  and do not bounce.
- Enforce target legality at resolution and honor hexproof/shroud/ward/protection.
- Return the creature to its owner's hand, with token-ceases-to-exist and commander
  command-zone replacement handling.
- Enforce flying in blocking (not just detect the keyword).
- Do not let the current parser log a fake bounce at cast without a target; the bounce
  must be a real targeted trigger.

### Bot (B) requirements

- Use the same ETB/intervening-if resolver; the bot must count its own artifacts at
  trigger and resolution, choose a legal target (including its own Drake), and bounce.
- When the human's Drake triggers on the bot's artifacts or vice versa, the same global
  events must apply; the bot must not approximate.
- Enforce flying for the bot's attackers/blockers through the shared combat resolver, not
  through a text substring.
- Handle the bot's own token/commander targets correctly (token ceases to exist; commander
  replacement).

### Edge cases

- The Drake enters with exactly two other artifacts → no trigger; a third artifact
  entering later that turn does not trigger it.
- The Drake enters with 3+ artifacts, then one is destroyed before resolution → the
  ability fizzles (no bounce).
- The Drake enters with 3+ artifacts, then the Drake is destroyed in response → the
  ability still resolves and bounces the target if the original controller still has 3+
  artifacts (the source's departure does not matter).
- The Drake changes controllers before resolution → "you" is still the original
  controller; count that player's artifacts.
- No other creatures: the Drake must target itself, then bounce itself to its owner's
  hand.
- The target is a token: it ceases to exist instead of going to hand (unless Claire
  applies).
- The target is a commander: owner may choose command zone instead of hand.
- The target has protection from blue or protection from creatures → illegal target;
  ward applies.
- The target is an artifact creature: still a creature; it can be bounced; bouncing it
  changes the artifact count for other triggers.
- Multiple Drakes enter simultaneously with 3+ artifacts: each triggers and each requires
  a target; each rechecks independently.
- The Drake is killed by the bounce if it targets itself? Bouncing to hand is not dying;
  no dies trigger.
- The target is a creature with "can't be returned to its owner's hand" (e.g., "cannot
  leave the battlefield") → the instruction does nothing for that creature; the ability
  still resolves.
- The target is a face-down creature → it is a creature; bounce it; it is revealed? A
  face-down permanent returned to hand is a card in hand, face down only on the
  battlefield; the card is revealed to its owner but not to others (it was already known
  as a face-down permanent? The card identity is hidden; returning to hand does not
  reveal it).

### Shared primitives required

- **P01 (MISSING)** — a general "enters the battlefield" event for all entry paths, not
  just cast.
- **P02 (PARTIAL)** — triggered ability with an intervening-if rechecked at trigger and
  resolution, and source-left independence.
- **P05 (PARTIAL)** — an artifact-count query after layer-4 type changes, shared by both
  seats.
- **P09 (PARTIAL)** — target a creature with hexproof/shroud/ward/protection and fizzle.
- **P10 (PARTIAL)** — token leaving the battlefield ceases to exist.
- **P06 (PARTIAL)** — commander command-zone replacement.
- **P19 (PARTIAL)** — flying/reach enforcement in combat.
- **P24/P25 (PARTIAL/MISSING)** — mandatory target picker and the same resolver for the
  bot.

---

## 6. Claire D'Loon, Joy Sculptor

- **scryfall_id:** `0ecc9331-0f35-4921-bb27-58a22d3980a7`
- **Name:** Claire D'Loon, Joy Sculptor
- **Printing:** UNF 165 — Unfinity, rare
- **Cost / CMC:** `{W}{U}` / 2
- **Type line:** Legendary Creature — Human Performer
- **Colors / identity:** white, blue / `W,U`
- **P/T:** 2/3
- **Keywords (catalog):** none
- **Oracle text:**

> When Claire D'Loon, Joy Sculptor enters, for the rest of the game, tokens you own become cards that are still tokens. (They continue to exist after they leave the battlefield.)
> {1}{W}{U}, {T}: You may put a token from your graveyard or hand onto the battlefield.

### Abilities, triggers, statics and choices

1. **Card body and casting.** `{W}{U}`, mana value 2, legendary white/blue Human Performer
   creature, 2/3. Cast at sorcery speed. Legendary; the legend rule applies. No other
   keyword abilities.

2. **ETB trigger — "for the rest of the game, tokens you own become cards that are still
   tokens."**
   - Trigger on entering the battlefield. It goes on the stack after Claire is on the
     battlefield; if Claire leaves in response, the trigger still resolves (source-left
     independence) and creates the effect.
   - The effect is a **game-scoped continuous rules modification**. It begins when the
     trigger resolves and lasts for the rest of the game; it is independent of Claire
     afterwards (she may leave, be exiled or change zones). It is controlled by the player
     who controlled the ability when it triggered/resolved; if that player later leaves
     the game, the interaction with "leaves the game" must be defined (see edge cases).
   - It applies to **tokens that player owns**: all such tokens on the battlefield when
     the trigger resolves, all tokens that player creates for the rest of the game, and
     tokens the player comes to own later. Ownership, not control: a token the player
     owns that is controlled by an opponent is included.
   - "Become cards that are still tokens" removes the usual rule that a token ceases to
     exist when it leaves the battlefield. Such a token:
     - can exist in any zone it is moved to (graveyard, hand, library, exile; stack if a
       copy spell? tokens are usually not cast, but a token that's a card could be put on
       the stack via a copy/effect);
     - is still a token for effects that count or care about tokens ("token you own",
       "nontoken", "whenever you create a token");
     - is also a card for effects that care about cards in a zone, and can be moved by
       effects that move cards;
     - can be cast if it has a mana cost and the player has permission to cast it from
       that zone. A token copy of a card with a mana cost keeps that mana cost and can be
       cast normally from hand (release ruling). Most ordinary tokens have no mana cost,
       so they cannot be cast unless an effect says "without paying its mana cost".
   - When such a token leaves the battlefield, it goes to the zone its characteristics
     and the effect dictate (a dying creature to the graveyard, an exiled permanent to
     exile, a returned permanent to hand, a card put into a library to the library). It
     no longer ceases to exist.
   - **Copy tracking:** a token that was **created as a copy** of another object keeps
     those copied characteristics after it leaves the battlefield; a token that **became**
     a copy of something after it was already on the battlefield loses that copy effect
     when it leaves (release ruling). The implementation must store which copy
     application created the token versus a later copy effect.
   - Tokens in hand or library must be indistinguishable from other cards in that zone
     (hidden-information handling), but the engine may store their identity privately.
   - Multiple Claire triggers (blink, two Claires) are redundant; each is a separate
     game-scoped effect; they do not stack in any additional way.
   - The effect is a rules modification, not a replacement that can be declined; it is
     mandatory and has no choices.

3. **Activated ability — `{1}{W}{U}, {T}: You may put a token from your graveyard or hand
   onto the battlefield.`**
   - Cost: `{1}{W}{U}` mana plus the tap symbol. The tap symbol requires Claire to be
     untapped and to have been under its controller's control continuously since that
     player's most recent turn began (or have haste); summoning sickness applies to the
     `{T}` cost. It is a normal activated ability, usable at any time its controller has
     priority (instant speed), not restricted to sorcery timing. It uses the stack and can
     be responded to.
   - Effect is **optional** ("may") and has **no targets**. The choice is made on
     resolution: choose a token card in your graveyard or a token card in your hand and
     put it onto the battlefield under your control. You may decline and do nothing.
   - The token enters the battlefield; it is **not cast**. It enters untapped (no
     "tapped" instruction), and its ETB/as-enters abilities apply:
     - a copy of a planeswalker token enters with loyalty counters equal to its printed
       loyalty;
     - a copy of a battle enters with defense counters;
     - a copy of a permanent with "enters with N +1/+1 counters" gets them;
     - an "as this enters, choose …" choice is made;
     - the legend rule applies as a state-based action if a same-named legend is already
       controlled;
     - an Aura token entering without a legal permanent to enchant cannot be put onto the
       battlefield (or is put into the graveyard as a state-based action, depending on the
       exact rule for "put onto the battlefield"; the implementation must define it);
       an Equipment enters unattached.
   - A card that is not a permanent card (an instant or sorcery card, including a token
     that is a card of that type) cannot be put onto the battlefield; the action does
     nothing for that card (the card remains in its zone).
   - The token is still a token; it is a card only because of Claire's effect. It can be
     chosen again later if it returns to hand/graveyard.
   - The ability can be activated repeatedly if Claire is untapped each time.
   - Since the token is chosen on resolution and is not targeted, hexproof/shroud are
     irrelevant; the only restriction is that it is a token in your graveyard or hand.

4. **No other abilities.** Claire has no keyword abilities, no other static effects and no
   alternative costs. The two abilities above are the entire card.

### Human (H) requirements

- On ETB, install a persistent, serializable game-scoped effect owned by the triggering
  player. It must survive Claire leaving, zone changes, and subsequent turns. Apply it to
  existing and future owned tokens.
- Track per-token: owner, controller, "is a token", "is a card" (granted by this effect),
  how it was created (copy vs. later copy), and its current zone.
- When an owned token leaves the battlefield, move it to the correct zone and keep it
  there instead of removing it. Render tokens in hand/library/graveyard/exile.
- Let a token card in hand be cast if it has a mana cost and is otherwise legal, and let
  it be discarded/milled/moved like a card. Keep it a token for token-counting effects.
- Implement the activated ability: pay `{1}{W}{U}` and tap Claire; offer an optional
  choice of a token from graveyard or hand; put it onto the battlefield with full ETB/as-
  enters handling; do nothing if declined or if the chosen card cannot be a permanent.
- Log the token's movement and the ability resolution.

### Bot (B) requirements

- The bot must receive the same game-scoped effect for its own tokens and must persist
  tokens it owns in all zones. It must not hardcode "tokens vanish".
- The bot must use the same activated ability, paying the same cost and choosing from its
  own graveyard/hand through the shared resolver. Its token cards in hand must be tracked.
- The bot must handle token copies' copy-wearing-off rule when they leave the battlefield.
- The bot must count tokens-vs-cards correctly (a token that is a card is still a token).
- The bot must not read the human's hidden hand/library token identities; only public
  information.

### Edge cases

- Claire leaves the battlefield after the ETB trigger is on the stack → the effect still
  begins and lasts for the rest of the game.
- Claire is countered → no ETB, no effect.
- The ETB trigger is countered (Stifle) → no effect.
- A token is on the battlefield when the effect resolves and later dies → it goes to the
  graveyard and stays; it can be returned by Claire's ability or other effects.
- A token created after the effect resolves → included.
- A token owned by the player but controlled by an opponent → included; when it leaves, it
  remains in the appropriate zone.
- A token owned by another player → not included; it still ceases to exist normally.
- A token that was created as a copy of a card with a mana cost ends up in hand → it can
  be cast normally from hand (it has that mana cost); if it has no mana cost, it cannot be
  cast without an alternative permission.
- A token that became a copy after creation and then leaves → the copy effect wears off,
  so it is its base token in the new zone.
- A token copy of an instant/sorcery → it is a card but not a permanent card; it can't be
  put onto the battlefield by the activated ability; it can be cast from hand if it has a
  mana cost and casting is otherwise legal (a token card of an instant/sorcery can be
  cast? It is a card with the instant type and a mana cost; yes, if it is in hand and the
  player has permission — the release ruling says token copies with a mana cost can be
  cast as normal; confirm the specific zone/timing).
- A token copy of a planeswalker put onto the battlefield by the ability → loyalty
  counters as printed.
- A token Aura with no legal enchant target → cannot be put onto the battlefield.
- A legendary token token → legend rule.
- Two Claires → two redundant game-scoped effects; no extra behavior.
- Claire's controller leaves the game → define whether the game-scoped effect continues
  (it was "for the rest of the game"); the likely rule is that effects controlled by a
  player who leaves end, but "for the rest of the game" effects are a special duration.
  This must be decided and tested rather than left implicit.
- The token is in the library when the player shuffles → it shuffles as a card.
- The token is exiled from the graveyard → it goes to exile and remains.
- A token that is a card is discarded/put into a graveyard → discard/graveyard triggers
  see a card; token triggers see a token.
- If a token is put into the command zone (unusual), define behavior; tokens are not
  commanders.
- If the token is a copy of a card with "if this would leave the battlefield, exile it
  instead", that replacement applies.

### Shared primitives required

- **P23 (MISSING)** — game-scoped, source-independent, serializable rules modifications
  ("for the rest of the game", "tokens become cards").
- **P10 (PARTIAL)** — token model with owner/controller, persistence, copy provenance and
  token-as-card status.
- **P01 (MISSING)** — zone changes for tokens that no longer cease to exist, and ETB
  events for put-onto-battlefield.
- **P07 (PARTIAL)** — activated ability with mana + tap cost, optional resolution choice
  and no target.
- **P05/P11 (PARTIAL)** — shared characteristics and copy-effect tracking (created-as-copy
  vs later copy).
- **P06 (PARTIAL)** — commander/zone replacements, legend rule, Aura/Equipment entry.
- **P15 (MISSING)** — hand/library hidden-information state for token cards.
- **P24/P25 (PARTIAL/MISSING)** — optional choose-a-token UI and the same resolver for
  the bot.

---

## 7. Goblin Lyre

- **scryfall_id:** `951114fb-5ae5-4eb0-8e03-6e39b0b634b5`
- **Name:** Goblin Lyre
- **Printing:** ICE 319 — Ice Age, rare
- **Cost / CMC:** `{3}` / 3
- **Type line:** Artifact
- **Colors / identity:** colorless / none
- **P/T / loyalty:** — / —
- **Keywords (catalog):** none
- **Oracle text:**

> Sacrifice this artifact: Flip a coin. If you win the flip, this artifact deals damage to target opponent or planeswalker equal to the number of creatures you control. If you lose the flip, this artifact deals damage to you equal to the number of creatures that opponent or that planeswalker's controller controls.

### Abilities, triggers, statics and choices

1. **Card body.** Colorless artifact, `{3}`, mana value 3, no P/T, no static ability, no
   keyword. It is a normal artifact permanent and can be destroyed, exiled, sacrificed,
   etc.

2. **Activated ability and its cost.**
   - "Sacrifice this artifact:" is the entire cost: no mana and no tap. It is a normal
     activated ability, usable at any time its controller has priority (instant speed),
     on the stack and respondable.
   - The sacrifice is paid on activation, before the ability resolves. If the ability is
     countered or its source removed, the artifact remains sacrificed (the cost was paid).
   - Sacrificing it triggers "whenever you sacrifice a permanent", "whenever an artifact
     is sacrificed", dies triggers and leaves-the-battlefield triggers. It goes to the
     graveyard (or its owner's command zone if it is a commander and the owner chooses
     the replacement; or exile if a replacement says so), but the ability still resolves.
   - You cannot activate it unless Goblin Lyre is on the battlefield and can be
     sacrificed. You cannot activate the same permanent twice.
   - The ability is not a mana ability.

3. **Target — "target opponent or planeswalker."**
   - One target, chosen when the ability is activated. It can be:
     - any opponent (a player who is not you); or
     - any planeswalker, controlled by any player, including a planeswalker you control.
   - It is a single disjunctive target requirement, not a choice of two separate targets.
     A target that is both an opponent and a planeswalker (impossible for a player object)
     is still one target.
   - Hexproof/shroud/ward and protection apply. The source is the artifact Goblin Lyre;
     protection from artifacts (or from colorless sources, if the implementation treats
     the artifact as such) prevents targeting and damage. Ward triggers if the caster
     targets an opponent's permanent (the artifact is the source).
   - If there are no legal targets, the ability cannot be activated.

4. **Resolution — target legality, then coin flip.**
   - Check the target on resolution. If it is illegal (the opponent left the game, the
     planeswalker left the battlefield or stopped being a planeswalker), the ability does
     not resolve: **no coin flip and no damage**.
   - Flip a coin: a 50/50 random event. "Win the flip" = heads, "lose the flip" = tails.
     The flip is a real random event, shared and auditable; replacement/extra-flip
     effects apply (e.g., "if you would flip a coin, instead flip two coins and ignore
     one"). If the ability is copied, each copy flips separately.
   - The coin flip happens during resolution, after the target check.

5. **Win branch — "this artifact deals damage to target opponent or planeswalker equal to
   the number of creatures you control."**
   - Count creatures **you** control (the controller of the ability, fixed at
     activation/resolution) at resolution, including tokens and creatures of any type;
     the sacrificed Goblin Lyre is not on the battlefield and is not counted (it is not a
     creature anyway unless animated). Count after continuous effects.
   - Deal that much damage to the target.
     - To a player: damage causes loss of life (not "lose life"), triggers damage events
       and damage prevention/replacement.
     - To a planeswalker: remove that many loyalty counters; at 0 loyalty it is put into
       its owner's graveyard as a state-based action. If the permanent is both a creature
       and a planeswalker, use the shared dual-type damage handling (do not pick one
       branch).
     - The damage source is Goblin Lyre, an artifact. Damage prevention ("prevent damage
       from artifacts"), protection, and damage-replacement effects apply. The source is
       no longer on the battlefield (it was sacrificed), but it is still the source of
       the damage; use last-known information where needed.
   - If you control 0 creatures, it deals 0 damage; the flip still happened and the
     target was still chosen.

6. **Lose branch — "this artifact deals damage to you equal to the number of creatures
   that opponent or that planeswalker's controller controls."**
   - Count the creatures controlled by:
     - the chosen opponent, if the target was a player; or
     - the chosen planeswalker's controller at resolution, if the target was a
       planeswalker.
   - Deal that much damage to **you** (the controller of the ability). This is damage,
   not loss of life; prevention, protection from artifacts and replacements apply.
   - If the target planeswalker changed controllers before resolution, use its current
     controller; if it was a player, use that opponent.
   - If you control the targeted planeswalker (legal), its controller is you, so you count
     your own creatures and damage yourself.
   - If the target is an opponent with 0 creatures, you take 0 damage.
   - The damaged player is the ability's controller; "you" is fixed at activation even if
     control of the ability changes (unusual).

7. **No other abilities.** No ETB, no static effect, no other choices beyond activation,
   the target and the coin result. The coin flip and branch are mandatory once the
   ability resolves with a legal target.

### Human (H) requirements

- Offer the sacrifice activation at instant speed, paying the sacrifice cost and moving
  Goblin Lyre to the graveyard (with dies/commander handling).
- Require one target that is an opponent or a planeswalker; enforce hexproof/shroud/ward/
  protection and legality at resolution.
- Flip a coin from the shared RNG; show the result publicly and log it. Apply coin-flip
  replacements/extra flips.
- Count creatures at resolution for the correct player (you on a win; the target
  opponent/planeswalker controller on a loss), not at activation.
- Apply damage through the shared damage resolver: player life loss, planeswalker loyalty,
  prevention, protection, damage triggers, dual-type permanents.
- If the target is illegal at resolution, do not flip and do not deal damage.

### Bot (B) requirements

- Decide whether to activate (it may be a removal/burn effect for the bot) and choose a
  legal opponent/planeswalker target through the shared targeting rules.
- Pay the sacrifice cost, flip through the shared RNG (deterministic under a seeded test),
  and use the same creature-count and damage resolvers as the human.
- Handle the bot damaging itself on a loss, including lethal self-damage.
- Never approximate dynamic damage as a fixed number and never skip the coin flip.

### Edge cases

- You control 0 creatures and win → 0 damage; the target is still dealt 0.
- You lose and the target opponent controls 0 creatures → 0 damage to you.
- The target planeswalker is destroyed in response to activation → illegal at resolution
  → no flip and no damage.
- The target opponent leaves the game in response → illegal → no flip.
- The target is a planeswalker you control and you lose → you count your creatures and
  damage yourself.
- The target planeswalker changes controllers before resolution → use its controller at
  resolution for the loss count.
- Protection from artifacts on the target → illegal target (or prevented damage,
  depending on the exact protection wording); define both targeting and damage.
- The artifact is a commander and the owner chooses the command zone instead of the
  graveyard as it is sacrificed → the cost is still paid and the ability still resolves;
  the damage source is the commander card.
- The sacrifice is replaced by exile ("if this would be sacrificed, exile it instead") →
  the cost is paid and the ability resolves.
- The ability is copied → each copy flips separately; copies keep the same target unless
  the copy effect allows new targets.
- Krark's Thumb-style "flip two coins and ignore one" → implement the replacement and the
  resulting win/lose determination.
- Damage to a player with protection from artifacts (if such protection can apply to a
  player) → prevent the damage.
- Damage to a planeswalker with protection from artifacts → prevent.
- Damage is dealt by an artifact even though it is in the graveyard; effects that care
  about the source's last-known characteristics use them.
- If a damage trigger would trigger from the damage, it resolves after the ability.

### Shared primitives required

- **P07 (PARTIAL)** — activated ability with a sacrifice cost, stack and responses.
- **P09 (PARTIAL)** — "opponent or planeswalker" targeting, hexproof/shroud/ward/
  protection, and resolution legality.
- **P17 (PARTIAL)** — shared, serializable coin flip with replacement/extra-flip support.
- **P06 (PARTIAL)** — sacrifice/dies events, commander replacement, damage prevention and
  replacement.
- **P19 (PARTIAL)** — shared damage resolver for players, planeswalkers and dual-type
  permanents.
- **P05 (PARTIAL)** — creature counts at resolution.
- **P24/P25 (PARTIAL/MISSING)** — target picker, coin UI and the same resolver for the bot.

---

## 8. Eager Glyphmage

- **scryfall_id:** `bf736de9-9bc4-49df-ae60-672ed4f83f32`
- **Name:** Eager Glyphmage
- **Printing:** SOS 11 — Secrets of Strixhaven, common
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Cat Cleric
- **Colors / identity:** white / `W`
- **P/T:** 3/3
- **Keywords (catalog):** none
- **Oracle text:**

> When this creature enters, create a 1/1 white and black Inkling creature token with flying.

### Abilities, triggers, statics and choices

1. **Card body and casting.** `{3}{W}`, mana value 4, white Cat Cleric creature, 3/3. Cast
   at sorcery speed. No activated ability, no other keyword.

2. **ETB trigger.** "When this creature enters, create a 1/1 white and black Inkling
   creature token with flying."
   - Triggers on entering the battlefield from **any** zone (cast, reanimation, blink,
     put onto the battlefield), not on being cast. It goes on the stack after the
     permanent is on the battlefield; it can be responded to.
   - The ability is mandatory and has no targets.
   - It is independent of the source: if Eager Glyphmage leaves the battlefield before the
     trigger resolves, the token is still created; the ability's controller is the player
     who controlled it when it triggered.
   - Multiple Glyphmages entering (including simultaneously) each trigger and each create
     a token.
   - Copying the trigger (trigger-copy effect) creates another token per copy.

3. **Token characteristics.**
   - Name: **Inkling**.
   - Type: `Token Creature — Inkling`.
   - Colors: **white and black** (both colors; it is not colorless and not "white or
     black"). Effects that care about white and about black both see it; effects that
     require a multicolored object see both colors (it is two-colored).
   - Power/toughness: **1/1**.
   - Keyword: **flying** (only). No other abilities.
   - Mana value: 0. It is not an artifact and not a card.
   - It enters the battlefield under the trigger controller's control, untapped, with
     summoning sickness (it is a creature).

4. **Token creation.** Subject to replacement effects: token doubling ("if you would
   create one or more tokens, create twice that many instead"), "can't create tokens",
   and other token replacements. The token's colors/P-T/keywords are part of the token
   definition, not parsed from the Oracle text at runtime. If the token leaves the
   battlefield it ceases to exist (unless Claire D'Loon applies to its owner).

5. **No other abilities.** No ETB beyond the token, no static effect, no choices.

### Human (H) requirements

- On every entry, put the ETB trigger on the stack and create one Inkling token with the
  exact characteristics: white and black, 1/1, creature, Inkling, flying, no other
  abilities.
- Use the shared token factory, not the current `buildTokenCard`, which would create a
  white-only 1/1 without flying.
- Apply token-doubling/replacement and fire the token's ETB/entry events.
- Do not fire the trigger on cast only; reanimation/blink/put-onto-battlefield must work.
- If the source leaves in response, still create the token.

### Bot (B) requirements

- The bot must run the same ETB trigger and create the same Inkling on every entry path.
  It must not skip the token or use a wrong color/keyword.
- The bot must apply token-doubling/replacement and use the shared flying-aware combat
  model for the token.
- Determine the token's controller as the bot when the bot controlled the source at
  trigger time, even if the source leaves.

### Edge cases

- Eager Glyphmage is countered → it never enters; no trigger and no token.
- It enters via reanimation/blink/put-onto-battlefield → trigger and token.
- It leaves the battlefield in response to its ETB → token is still created.
- Two Glyphmages enter simultaneously → two triggers, two tokens; both tokens have flying.
- Token doubling → two Inklings.
- "Can't create tokens" → no token; the trigger still resolves.
- The token is white and black; effects that give +1/+1 to white creatures and effects
  that give +1/+1 to black creatures both apply; effects that say "nonblack" exclude it.
- The token has flying only; it is not an artifact, not a Cleric, not a Cat.
- The token is not a card; it ceases to exist if it leaves the battlefield (unless Claire
  D'Loon applies).
- If an effect copies the token, the copy is also white and black with flying.
- If the ETB trigger is copied, another token is created.
- If a replacement changes the token's characteristics, honor it.
- If the source is a token copy of Eager Glyphmage, its ETB triggers on entry and makes an
  Inkling.

### Shared primitives required

- **P01 (MISSING)** — general ETB event for all entry paths.
- **P02 (PARTIAL)** — triggered ability with source-left independence.
- **P10 (PARTIAL)** — token factory that supports named tokens with two colors, subtype,
  P/T and keywords; the current factory drops these.
- **P06 (PARTIAL)** — token-doubling and token-creation replacement.
- **P19 (PARTIAL)** — flying-aware combat for the token.
- **P24/P25 (PARTIAL/MISSING)** — token display and the same resolver for the bot.

---

## 9. Youthful Scholar

- **scryfall_id:** `43ae8147-bf25-44f9-b75f-837b81ebe0de`
- **Name:** Youthful Scholar
- **Printing:** DTK 84 — Dragons of Tarkir, uncommon
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Human Wizard
- **Colors / identity:** blue / `U`
- **P/T:** 2/2
- **Keywords (catalog):** none
- **Oracle text:**

> When this creature dies, draw two cards.

### Abilities, triggers, statics and choices

1. **Card body and casting.** `{3}{U}`, mana value 4, blue Human Wizard creature, 2/2.
   Cast at sorcery speed. No activated ability, no keyword, no static effect.

2. **Dies trigger.**
   - "When this creature dies" means "when this creature is put into a graveyard from the
     battlefield" (CR 700.4). It is a leaves-the-battlefield ability that uses last-known
     information.
   - It triggers on the creature being put into **a graveyard** from the battlefield,
     regardless of the cause:
     - lethal damage (combat or noncombat) marked on it;
     - destruction ("destroy target creature");
     - sacrifice;
     - toughness 0 or less as a state-based action;
     - the legend rule putting it into the graveyard;
     - being put into the graveyard by any other effect.
   - It does **not** trigger if the creature:
     - is exiled from the battlefield instead of going to the graveyard (including "if
       this would die, exile it instead" replacements);
     - is returned to hand, put into the library, or put into the command zone (a
       commander's owner may choose the command zone instead of the graveyard, so it did
       not die);
     - is phased out or removed from the game in a way that does not put it into a
       graveyard.
   - The trigger fires for a token that dies: a token going to the graveyard is "put into
     a graveyard", so it dies and the trigger fires (the token then ceases to exist, but
     the trigger is already on the stack). Under Claire D'Loon, the token remains a card
     in the graveyard; the dying trigger still fires.
   - The ability's controller is the player who controlled the creature at the moment it
     died (last-known information). If it changed controllers before dying, the new
     controller gets the cards. If the controller leaves the game simultaneously, the
     trigger still resolves for that player if they are still in the game; otherwise it
     is removed.
   - The trigger is independent of the source: once on the stack, exiling the graveyard,
     returning the card, or any other change does not stop it.
   - If several creatures die simultaneously, all dies triggers trigger at once; put them
     on the stack in APNAP order. Youthful Scholar's own trigger is one of them.
   - If the creature dies during the cleanup step (e.g., lethal damage marked earlier), the
     trigger still triggers and goes on the stack.

3. **Effect — "draw two cards."**
   - Draw two cards on resolution, in order (one then the other). Each draw is a separate
     draw event for "whenever you draw a card" triggers.
   - If the library has fewer than two cards, draw as many as possible; attempting to draw
     from an empty library causes that player to lose the game as a state-based action.
   - The draw is not optional and has no replacement choice unless a draw replacement
     effect applies ("if you would draw a card, … instead"). Apply each replacement.
   - Drawing two is a single instruction producing two draws; effects that replace "would
     draw one or more cards" apply once per draw or per batch according to their wording.

4. **No other abilities.** No ETB, no activated ability, no choices.

### Human (H) requirements

- On death, put the trigger on the stack with the last-known controller; draw two through
  the shared draw engine (draw events, replacement effects, empty-library loss).
- Detect death for all causes, including lethal damage, destroy, sacrifice, 0 toughness,
  legend rule and "put into graveyard" effects.
- Do **not** trigger if the creature is exiled, bounced, put into a library or put into
  the command zone instead.
- Do not draw on cast. The current `parseCardEffects` path draws two on cast (false ETB);
  that must be removed or the card must be routed through a real dies trigger.
- Handle simultaneous deaths and APNAP ordering.

### Bot (B) requirements

- The bot must have a real dies event and draw two with the same draw engine. The bot's
  `sendFromBattlefield` currently moves cards with no event; it must emit dies.
- The bot must get the draw when its own Youthful Scholar dies, and the human must get the
  draw when the human's dies, regardless of who caused the death.
- The bot must not draw on cast and must not approximate the trigger with a text scan.
- Handle the bot's empty library / draw replacement correctly.

### Edge cases

- The creature is destroyed and then its graveyard is exiled before the trigger resolves →
  the trigger still resolves and draws two.
- The creature is a commander and its owner chooses the command zone instead of the
  graveyard → it did not die; no trigger.
- A replacement effect exiles it instead of putting it into the graveyard → no trigger.
- The creature is bounced or put into the library → no trigger.
- The creature has 0 toughness as a state-based action → it dies; trigger.
- The creature dies from lethal damage marked earlier in the turn → trigger.
- The legend rule puts it into the graveyard → trigger.
- The creature is a token that dies → trigger; the token ceases to exist normally (or
  remains a card under Claire).
- The creature is sacrificed as a cost → it dies; trigger.
- Multiple copies die simultaneously → each triggers; two draws each.
- The controller of the creature changed before death → the new controller draws.
- The creature is face down and dies → it is a creature; trigger; the card is revealed?
  A face-down creature's owner/controller is known; it dies and the trigger fires.
- The trigger is copied → draw two more per copy.
- The draw is replaced by "reveal the top card and put it into your hand instead" → apply
  to each draw.
- If the player has an effect "you can't draw cards", the draw does nothing; the trigger
  still resolves.
- If the player loses the game from an empty library during the draw, the game ends.

### Shared primitives required

- **P01/P22 (MISSING)** — a real dies event with last-known controller and graveyard
  destination, covering all death causes, tokens and simultaneous deaths.
- **P02 (PARTIAL)** — triggered ability, APNAP ordering and source independence.
- **P12 (PARTIAL)** — a shared draw engine with draw events, replacements and empty-
  library loss (currently `applyEffectsBatch` slices the library directly).
- **P06 (PARTIAL)** — commander command-zone and other zone replacements.
- **P24/P25 (PARTIAL/MISSING)** — same trigger/draw resolver for the bot.

---

## 10. Kudo, King Among Bears

- **scryfall_id:** `585e4e02-4873-4a65-a9ad-30cf0d5b6f79`
- **Name:** Kudo, King Among Bears
- **Printing:** MH3 192 — Modern Horizons 3, rare
- **Cost / CMC:** `{G}{W}` / 2
- **Type line:** Legendary Creature — Bear
- **Colors / identity:** green, white / `G,W`
- **P/T:** 2/2
- **Keywords (catalog):** none
- **Oracle text:**

> Other creatures have base power and toughness 2/2 and are Bears in addition to their other types.

### Abilities, triggers, statics and choices

1. **Card body and casting.** `{G}{W}`, mana value 2, legendary green/white Bear creature,
   2/2. Cast at sorcery speed. Legendary; the legend rule applies. No activated ability,
   no keyword, no trigger.

2. **One static ability with two continuous effects.**
   - **Effect A (layer 4, type-changing):** each other creature is a **Bear in addition to
     its other types**. Add the Bear creature subtype; keep all existing types/subtypes.
   - **Effect B (layer 7b, base-P/T setting):** each other creature has **base power and
     toughness 2/2**. Set the base P/T to 2/2; do not add or subtract.
   - Both effects are continuous, use no stack, make no choices and are re-evaluated
     whenever the battlefield, control, types or abilities change.

3. **Affected set — "Other creatures."**
   - All creatures on the battlefield controlled by **any** player, including opponents'
     creatures, except Kudo itself ("Other"). This is a global effect, not "you control".
   - Kudo is not affected by its own ability. A second Kudo (or a nonlegendary copy) is an
     "other creature" relative to the first, so they affect each other; both are Bears
     already and both have base 2/2.
   - The effect functions only while Kudo is on the battlefield, not phased out, and has
     not lost all abilities. If Kudo is face down, it has no abilities and the effect does
     not apply.
   - If Kudo's controller changes, the affected set does not change (it was already all
     creatures); no "you control" filter.
   - If Kudo loses all abilities (layer 6), the effect stops; if it regains abilities
     later, it resumes.

4. **Layer 4 — adding Bear.**
   - The Bear subtype is added in addition to the creature's other types. A creature with
     changeling already has all creature types including Bear; adding Bear is redundant.
   - The added subtype matters for type-count effects, tribal effects, "creatures with
     two or more creature types" (interacts with the Notorious Sliver War protection
     sticker), and effects that care about Bears.
   - An effect that says a creature "can't have its types changed" prevents the addition.
   - The filter is "creatures"; a noncreature permanent is not affected, even if it later
     becomes a creature (it becomes affected at that point). A creature that stops being a
     creature stops being affected.

5. **Layer 7b — setting base P/T to 2/2.**
   - This is a **base-P/T-setting** effect, not a +X/+X modifier. It overwrites printed P/T
     and any earlier base-P/T-setting effect (by timestamp within layer 7b). It applies
     before layer 7c (counters and other +X/+X effects) and layer 7d (switching).
   - **Counters and pumps still apply:** a creature with a 3/3 printed P/T and two +1/+1
     counters becomes 4/4; an anthem +1/+1 makes it 3/3; a +2/+0 pump makes it 4/2; a
     switch effect (layer 7d) then swaps the final values.
   - **Characteristic-defining abilities (layer 7a)** that set P/T are applied before this
     effect and are overwritten. A `*` P/T with a CDA becomes 2/2.
   - **Later base-P/T-setting effects win:** if another effect sets base P/T and applies
     after Kudo entered (later timestamp), it overwrites Kudo's 2/2. When that later
     effect ends, the creature reverts to Kudo's 2/2 (if Kudo is still present). Official
     ruling: Kudo overwrites any effects that set P/T; any existing effects or counters
     that raise, lower or switch continue to apply to the newly set P/T; any P/T-setting
     effects that start to apply after Kudo enters overwrite Kudo's effect.
   - **Animation effects:** if an effect causes a noncreature permanent to become a
     creature and sets its P/T as it does so, that creature has that P/T, not 2/2 (the
     animation's P/T-setting effect applies later). Crewing a Vehicle does **not** set
     P/T, so a crewed Vehicle affected by Kudo is a 2/2 creature (official ruling).
   - **Damage remains marked:** damage stays on a creature until end of turn. If Kudo
     enters or leaves and changes a creature's toughness, previously nonlethal damage can
     become lethal (or stop being lethal); state-based actions are rechecked after the
     change. Official ruling.
   - The effect sets base P/T to exactly 2/2; it does not set power or toughness
     separately, and it is not a "+1/+1" counter or a keyword.

6. **No other abilities.** No ETB, no activated ability, no trigger, no choices. The
   effect is mandatory and continuous.

### Human (H) requirements

- Implement a layer engine with at least layers 4, 6, 7a, 7b, 7c and 7d, with timestamps
  and dependency, and a shared effective-characteristics resolver used by display,
  combat, damage and targeting.
- Apply Kudo's Bear addition in layer 4 to every other creature (all players').
- Apply Kudo's base-P/T 2/2 in layer 7b, then counters/pumps in 7c and switches in 7d;
  handle timestamps against other base-P/T-setting effects.
- Re-evaluate when Kudo enters/leaves, when creatures enter/leave, when types/abilities
  change and when layers change; recheck state-based actions (damage lethality).
- Do not apply the effect to Kudo itself; do apply it to a second Kudo/copy.
- Stop the effect if Kudo loses all abilities or phases out.

### Bot (B) requirements

- The bot must compute effective P/T and types through the same layer resolver, not
  `botPower`/`botToughness` on printed values.
- The bot's combat, blocking and removal decisions must see Bear subtypes and 2/2 base
  P/T for all creatures, including its own and the human's.
- The bot must apply the timestamp rules against other base-P/T-setting effects and
  recheck marked damage when Kudo enters/leaves.

### Edge cases

- Kudo itself: not affected; remains printed 2/2 Bear.
- A second Kudo or a copy: each is an "other creature" for the other; both are 2/2 Bears.
- A 5/5 creature with two +1/+1 counters: 2/2 base + two counters = 4/4.
- A 5/5 creature with a +3/+3 pump: 2/2 + 3/3 = 5/5.
- A `*/*` creature with a CDA (layer 7a): overwritten to 2/2.
- A creature with a later base-P/T-setting effect (e.g., "base P/T is 4/4" applied after
  Kudo): that effect wins; when it ends, Kudo's 2/2 returns.
- A creature animated by an effect that sets P/T after Kudo: the animation's P/T wins; a
  crewed Vehicle without a P/T-setting effect is 2/2.
- A creature with damage marked: if Kudo enters and lowers toughness, the damage may
  become lethal and the creature dies as a state-based action; if Kudo leaves and raises
  toughness, the creature survives.
- A noncreature permanent: not affected; if it becomes a creature later, it becomes a Bear
  2/2 (subject to later P/T-setting effects).
- A creature that stops being a creature: no longer affected.
- A creature with "can't have its types changed": does not become a Bear, but the P/T
  effect still applies (the P/T effect is separate).
- A face-down creature: it is a creature; Kudo adds Bear and sets base P/T 2/2 (already
  2/2); when turned face up, it is affected normally. If Kudo is face down, its ability
  does not apply.
- Kudo phased out: its static ability does not apply while phased out.
- Kudo loses all abilities: the effect stops; it resumes if abilities return.
- An opponent's creatures are affected; this can help or hurt them.
- A creature with protection from green/white? Protection does not stop continuous
  effects; Kudo's effect still applies.
- A creature with hexproof/shroud: irrelevant; continuous effects do not target.
- Legend rule for multiple Kudus: the legend rule applies before/independently of the
  continuous effect; each copy still affects other creatures while it is on the
  battlefield.
- If Kudo is a commander, command-zone handling is normal; its effect is only on the
  battlefield.
- A Vehicle that is crewed: base P/T set to 2/2 by Kudo because crew does not set P/T.
- A creature that is also a land: becomes a Bear 2/2 and remains a land.
- If another effect adds a creature type in layer 4 with a later timestamp, the Bear and
  the other type coexist (both additive).

### Shared primitives required

- **P04 (MISSING)** — layers 4, 6, 7a, 7b, 7c, 7d with timestamps and dependency, and
  rechecking state-based actions when characteristics change.
- **P05 (MISSING)** — one shared effective-characteristics resolver for P/T, types and
  subtypes used by both seats.
- **P21 (PARTIAL)** — type/subtype queries and creature detection after layer-4 changes.
- **P19 (PARTIAL)** — combat and damage using effective P/T and marked damage.
- **P06 (PARTIAL)** — state-based actions (lethal damage, legend rule) after layer
  changes.
- **P24/P25 (PARTIAL/MISSING)** — display of effective characteristics and the same layer
  resolver for the bot.

---

## Consolidated shared-primitive map

| Primitive | Cards that need it | Status |
| --- | --- | --- |
| P01 zone-change event bus (ETB, dies, leaves graveyard, exile, discard) | 1071, 1073, 1075, 1076, 1078, 1079 | MISSING |
| P02 triggered abilities (APNAP, intervening-if, reflexive, optional, source independence) | 1071, 1073, 1075, 1076, 1078, 1079 | PARTIAL |
| P03 stack/priority for triggered and activated abilities | 1071, 1074, 1075, 1076, 1077 | PARTIAL |
| P04 layers 4/6/7b/7c/7d, timestamps, durations | 1072, 1076, 1080 | MISSING |
| P05 shared effective characteristics | 1071, 1072, 1074, 1075, 1077, 1078, 1080 | MISSING |
| P06 replacements (discard, tokens, commander, damage, sacrifice) | 1073, 1075, 1076, 1077, 1078, 1079, 1080 | PARTIAL |
| P07 activated abilities with arbitrary costs | 1076, 1077 | PARTIAL |
| P08 mana payment | 1076, 1077 | EXISTS |
| P09 targeting (players, planeswalkers, exile cards, protection, fizzle) | 1071, 1075, 1077 | PARTIAL |
| P10 token model (colors, types, P/T, keywords, persistence, copies) | 1071, 1073, 1076, 1078 | PARTIAL |
| P11 copy effects (copiable values, exceptions, X = 0) | 1071, 1076 | PARTIAL |
| P12 library (exile-until, random bottom, draw, hidden info) | 1074, 1079 | PARTIAL |
| P13 cascade | 1074 | MISSING |
| P14 mass graveyard exile / linked exiled set | 1071 | MISSING |
| P15 player counters (tickets) and per-player resources | 1072 | MISSING |
| P16 sticker subsystem | 1072 | MISSING |
| P17 shared RNG / coin flip | 1074, 1077 | PARTIAL |
| P18 discard engine | 1073 | PARTIAL |
| P19 combat and damage (flying, marked damage, planeswalker, dual type) | 1075, 1077, 1078, 1080 | PARTIAL |
| P20 protection (characteristic-based quality) | 1072, 1075, 1077 | MISSING |
| P21 type/subtype counting | 1072, 1080 | PARTIAL |
| P22 dies semantics | 1079 | MISSING |
| P23 game-scoped rules modifications ("for the rest of the game") | 1076 | MISSING |
| P24 hidden-info/choice UI | all | PARTIAL |
| P25 bot parity through the same resolvers | all | MISSING |
| P26 mana value for split/DFC/adventure/X | 1074 | PARTIAL |

The three cards with the smallest implementation surface are Eager Glyphmage (1078) and
Youthful Scholar (1079) once P01/P02/P10/P22 exist, and Lumengrid Drake (1075) once
P01/P02/P05/P09/P19 exist — but none of them can be verified on the current engine.

The three heaviest are Notorious Sliver War (1072: the entire sticker/ticket subsystem),
Claire D'Loon (1076: token persistence/game-scoped rules plus copy provenance) and Kudo
(1080: a real layer engine). Espers to Magicite (1071) is heavy because it needs the
reflexive trigger, mass graveyard exile, linked sets and a full token-copy engine.

## Why these cards cannot be promoted from this audit

- This document only records the Oracle text and the required behavior. No parser,
  resolver, UI or test was changed, and no coverage row was updated. All ten rows remain
  `pending`.
- **1072 (Notorious Sliver War)** is not a playable card at all. Even a perfect spell
  implementation would be wrong; it must be handled by the sticker subsystem and excluded
  from castable lists. Its catalog `keywords: "Protection"` is a data artifact and must
  not leak into `cardHasKeyword`.
- **1071, 1073, 1076, 1077, 1079** need engine features (reflexive triggers, mass exile,
  global discard, token persistence, coin flips, dies triggers) that do not exist in
  either seat. A card-specific parser patch would create a false positive.
- **1074, 1075, 1078, 1080** are individually smaller but still require the shared ETB/
  dies/layer/combat primitives. A bot-only approximation (Oracle substring or hardcoded
  P/T) is explicitly disallowed by the parity rule.
- Verification requires behavior tests on both **H** and **B** for every ability, choice
  and edge case listed above; an audit or a partial parser match is not implementation
  and must never be counted as one.
