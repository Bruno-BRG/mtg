# Batch 008, slice 06 — rules audit (data rows 751–760)

Read-only audit. No application code, ledger row, test or parser was changed by this
pass. Each section records what 100% rules support would require for both the human
tabletop seat and the bot seat; an audit is not an implementation and must not be
counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 751–760 excluding
  the header (CSV lines 752–761), batch 8, slice 6. Exactly these ten rows; no
  neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` through a scratch script. Name, mana cost, MV, type line, Oracle text,
  P/T, loyalty, colors, identity, keywords and printing were read from that table by the
  full `scryfall_id`.
- **Card count:** 10. Each of the ten `scryfall_id` values resolved to exactly one
  catalog row, and the names matched `coverage.csv` exactly.
- **Oracle text** below is copied verbatim from the catalog, including line breaks,
  reminder text and the `−` (U+2212) minus signs on Huatli's loyalty costs.
- **Ledger:** all ten rows remain `pending`. This audit records requirements only; it
  does not promote any row to `audited`, `implemented` or `verified`.
- **Goal:** every ability, trigger, static effect, replacement effect, choice and edge
  case needed for 100% rules support in both the human seat and the bot seat, plus the
  shared primitives that must back them.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected for this slice: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/*` (notably
`land-search.ts`, `trigger-stack.ts`, `battlefield-entries.ts`, `equipment.ts`,
`mana-activation.ts`), `resources/js/components/tabletop/ScryModal.tsx`,
`resources/js/components/tabletop/LibrarySearchModal.tsx`, `resources/js/types/mtg.ts`
and the tabletop state in `resources/js/pages/Tables/Show.tsx`. Primitive IDs that also
appear in the sibling slice audits keep the same name.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 751 | 8 | Courier of Comestibles | `53f5f704-2265-42bb-bff5-fd9d85bc2bfb` | TMT, uncommon |
| 752 | 8 | Gridlock | `b4f5c126-3df9-4771-9e74-4ca33161ac08` | GTC, uncommon |
| 753 | 8 | Zanam Djinn | `57a3c1d5-0ca8-443b-ae7a-66e0363e377b` | INV, uncommon |
| 754 | 8 | Nutrient Block | `a26064bb-c568-4ed6-86db-3aab69b050db` | EOE, common |
| 755 | 8 | Airbending | `1fdd555c-2380-41c1-beac-1ef2bf852d6c` | JTLA, common |
| 756 | 8 | Deadly Visit | `462fe190-5264-42d8-bd27-23c5aa0c641f` | GRN, common |
| 757 | 8 | The Pleasant Taxer | `b1d48f3c-cdd6-44db-a71d-627a5aee77f4` | UNK, special |
| 758 | 8 | Lich's Duel Mastery | `c20bc090-26ae-4c7e-90ae-157228917c65` | MB2, rare |
| 759 | 8 | Fungal Infection | `a3f6baa5-666d-40b0-82e8-b0df10ff3cdd` | DOM, common |
| 760 | 8 | Huatli, Dinosaur Knight | `6a5a6f7b-149d-46d3-9814-d38a302db17c` | XLN, mythic |

Two rows in this slice need a callout before the sections:

- **Airbending (755)** is a Jumpstart **front card**, not a playable Magic card. The
  catalog type line is `Card`, it has no mana cost, no card types and no abilities, and
  the only text is `(Theme color: {W})`. It is a product/theme marker. It cannot be
  cast, cannot be a permanent, and must be excluded from decks and from bot libraries.
  Its section documents the classification primitives, not an effect engine.
- **The Pleasant Taxer (757)** is an Unknown Event (`UNK`) card. Its "doing the chosen
  action costs players {1} more" wording is a playtest-style action tax. The section
  gives the strictest reasonable interpretation and flags where the wording is not
  formalised by the Comprehensive Rules, so implementers can make an explicit decision
  rather than silently guessing.

---

## Slice primitive catalog (shared across these ten cards)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Event-driven triggered abilities: collect triggers from game events, put them on the stack, APNAP ordering, intervening-if rechecks, source-independence and last-known information | PARTIAL | `cardRules/trigger-stack.ts` is a pure APNAP/LIFO stack core with tests, but it is not wired to game events: nothing collects enters/dies/leaves triggers, no targets are attached, no intervening-if rechecks, no replacement layer. `parsePhaseTriggers` remains display-only. |
| `TRIGGER_SELF_ETB` | "When this permanent enters, ..." for any card, fired on every entry path (cast, reanimate, token copy, blink), source-independent once on the stack | PARTIAL | Only `battlefield-entries.ts` (The Great Henge) has a narrow entry helper; it is name-gated and wired to some paths only. No general ETB trigger. |
| `ZONE_TO_GRAVEYARD_TRIGGER` | "When this permanent is put into a graveyard from the battlefield" for any permanent type, with last-known controller | MISSING | Removal paths are ad-hoc state edits; no battlefield→graveyard event is emitted, so a noncreature artifact cannot trigger on sacrifice. |
| `OPTIONAL_EFFECT_CHOICE` | A resolution-time "you may" choice with both branches, surfaced to the human and decided by the bot | MISSING | Effects resolve unconditionally in `applyEffectsBatch`; no optional branch. |
| `SEARCH_LIBRARY` | Search a hidden zone for cards matching an arbitrary filter, reveal, move to hand/battlefield, then shuffle; fail-to-find is legal in a hidden zone; shuffle even when nothing is found | PARTIAL | `land-search.ts` is name-gated to Sakura-Tribe Elder and Wood Elves, searches only the controller's own library for `basic_land`/`forest_card`, moves to battlefield and requires the caller to shuffle. No Food filter, no move-to-hand, no arbitrary variant. |
| `CARD_FILTER_BY_SUBTYPE` | Evaluate a card filter against current/printed characteristics (subtype equality, not substring; front face for split/MDFC), usable by human UI and bot | PARTIAL | `SUBTYPE_QUERY` is ad-hoc `.includes(...)`; `land-search.ts` has a Forest-specific predicate. No general subtype filter for `Food`. |
| `REVEAL_FROM_LIBRARY` | Reveal a specific card from a hidden zone to all players as a public action, then continue | MISSING | Library search and scry are private; no reveal action or reveal log. |
| `SHUFFLE_LIBRARY` | Shuffle a library and keep the top-first representation valid | EXISTS | `shuffleArray` is used after land searches and on tutor-to-battlefield. |
| `TOKEN_DEFINITION` | Create an arbitrary token: name, colors, supertypes, types, subtypes, P/T, keywords, abilities, controller, tapped/attacking state; token ceases to exist outside the battlefield | PARTIAL | `buildTokenCard` builds only Treasure and a white 1/1 Spirit Soldier; `create_token` carries only `name`/`count`/`isTreasure`; `type_line` is built from the name. No Food token and no token with an activated ability. |
| `TOKEN_ACTIVATED_ABILITY` | A token that carries its own working activated ability (Food: `{2}, {T}, Sacrifice this token: You gain 3 life`) | MISSING | Tokens are static objects; only Treasure has a hardcoded sacrifice-for-mana path in the page. |
| `CONDITIONAL_REFLEXIVE_EFFECT` | "If [you did / did not do X this way], [effect]" evaluated immediately after the preceding instruction within the same resolution | MISSING | Effects are a flat list resolved independently; no "this way" tracking or reflexive branch. |
| `VARIABLE_X` | Choose and announce X as part of casting, pay `{X}` as generic mana, reuse the same X in targets and effect; X = 0 is legal where printed | MISSING | `parseManaCostDetailed` records `hasX` and drops the symbol; casting never asks for X and never spends for it. |
| `MULTI_TARGET_SELECTION` | Choose exactly N distinct targets matching a filter, with cross-seat battlefields, legality filters and a live count/preview | MISSING | `getTargetingSpec` supports one target only; the table has one pending-target path. |
| `TARGET_SELECTOR` | General target selection and legality for creatures, nonland permanents, planeswalkers, players, spells and cards in other zones, with controller filters and shroud/hexproof/protection | PARTIAL | `getTargetingSpec` handles instant/sorcery destroy/exile/bounce/damage, one permanent, no controller filter, no nonland filter, no protection, no spell/player/card targets. `equipment.ts` has shroud/hexproof only for equip targeting. |
| `TARGET_LEGALITY_RECHECK` | On resolution, recheck every target against current state, including gained shroud/hexproof/protection and control/type changes; all illegal = no resolution, some illegal = resolve for the rest | MISSING | Resolution applies effects without revalidating targets. |
| `TAP_EFFECT` | Tap one or more target permanents as a one-shot effect; already-tapped is legal and a no-op; "can't be tapped" is honoured; tapping does not remove from combat | MISSING | `toggleTap` is a manual UI toggle, not an effect; no effect path taps another permanent. |
| `NONLAND_PERMANENT_FILTER` | A permanent is nonland based on current types (artifact lands and land creatures are lands); includes creatures, artifacts, enchantments, planeswalkers, battles and tokens | PARTIAL | `isPermanentCard` exists for cards; there is no current-type "nonland permanent" predicate. |
| `COLOR_CENSUS` | Count each color among all permanents on all battlefields, using current (layer-5) colors; multicolored counts in each; colorless counts in none; recompute on every zone/color change | MISSING | No battlefield-wide color count; combat and P/T use printed values only. |
| `CONTINUOUS_LAYERS` | Layer-aware continuous effects (4 type, 5 color, 6 ability, 7b setting, 7c modification, 7d counters, 7e switch) with timestamps, dependencies and durations | MISSING | P/T is inline `printed + scalar counters`; keywords and colors come from the printed strings. |
| `CONDITIONAL_SELF_PT` | "This creature gets -2/-2 as long as [condition]" — a layer-7c self-modifier re-evaluated continuously, with no trigger and no stack use | MISSING | No conditional static abilities; no source of P/T other than counters. |
| `EFFECTIVE_PT` | Effective power/toughness through all modifiers, for combat, damage, SBA, targeting and bot evaluation | PARTIAL | `getEffectiveCreaturePower` adds one scalar counter value; no 7c effects. |
| `KEYWORD_FLYING` | Current flying status (printed or granted) honoured for attack/block legality in both seats | PARTIAL | `cardHasKeyword` can read `Flying`; the human combat path does not enforce evasion, the bot only uses a heuristic. |
| `INDESTRUCTIBLE` | Static "can't be destroyed": destroy events are replaced, damage is still marked, sacrifice/exile/toughness-0 are unaffected | MISSING | `Destroy` always succeeds; no replacement. |
| `DESTROY_REPLACEMENT` | The destroy event with indestructible, regeneration shields and "can't be destroyed", and the resulting graveyard move and dies trigger | MISSING | Destroy paths filter the battlefield and move objects unconditionally. |
| `ACTIVATED_ABILITY_ENGINE` | General activated abilities with arbitrary costs, instant-speed priority, and per-activation legality | PARTIAL | Only named mana abilities (`fixed-mana`, `filtered-mana`, `chosen-mana`, `mana-activation`), a sacrifice-for-land-search module and a Treasure shortcut exist. No generic non-mana activation. |
| `ACTIVATION_COSTS_COMPOSITE` | A cost made of several parts paid simultaneously: mana + `{T}` + sacrifice the source, or mana + return N lands | MISSING | Costs are hard-coded per named module; no composable cost list. |
| `SACRIFICE_AS_COST` | Sacrifice the source or another permanent as an activation cost; simultaneous, not destruction, triggers dies events | PARTIAL | `land-search.ts` sacrifices its own source; no general sacrifice cost and no dies event. |
| `LIFE_GAIN` | "You gain N life" as a resolution effect, applied to the correct player, replaceable | PARTIAL | Human path has `gain_life`; the bot engine has no life-gain effect path for arbitrary cards. |
| `CARD_DRAW` | Draw N cards for the correct player, from the top, with empty-library behaviour | PARTIAL | Human path slices the library; bot draw paths exist but not a shared effect primitive, and no per-turn draw counter. |
| `SBA_ENGINE` | State-based actions loop: lethal damage, toughness 0 or less, planeswalker 0 loyalty, legend rule, Aura legality, draw from empty library, life 0 | MISSING | Death is approximated per damage handler; no SBA pass, so 0-toughness and legend-rule interactions are not automatic. |
| `FRONT_CARD_CLASSIFICATION` | Recognise non-playable product/front cards (`type_line: "Card"`, front-card sets, no mana cost) and exclude them from decks, libraries, bot catalogs, curve and bracket analysis | MISSING | Catalog rows are treated as playable cards; no non-playable classification. |
| `DECK_LEGALITY_FILTER` | Reject a non-playable card from any deck, limited pool or commander deck, by card identity rather than by name substring | PARTIAL | Deck and commander panels exist, but there is no non-playable-card rejection. |
| `SURVEIL` | Look at the top N, put any number into the graveyard, put the rest back on top in any order; separate from scry (no bottom option) | PARTIAL | `ScryModal` offers top/bottom/graveyard and is reused for surveil; `parseCardEffects` emits a `surveil` effect but the modal semantics are scry's. |
| `LOOK_TOP_N` | Look privately at the top N and partition them without the scry/surveil destination model | PARTIAL | The scry modal is the only look-at-top UI. |
| `COST_MODIFIER_PIPELINE` | Ordered total-cost computation: base + additional costs + increases − reductions, generic floor at `{0}`, with alternative costs and X | PARTIAL | Only the commander tax is applied (`commanderCastCount * commanderTaxStep`); no general increases/reductions. |
| `ACTION_TAX_ALL_PLAYERS` | A static tax on an action class for every player: casting creature spells, casting noncreature spells, searching libraries, drawing beyond the first each turn, activating non-mana abilities | MISSING | No action-level cost hooks; cost changes exist only for commander tax. |
| `AS_ENTERS_CHOICE` | "As this permanent enters the battlefield, choose ..." made during entry, not a trigger, not respondable, remembered as part of the permanent | MISSING | No as-enters choice model; no remembered mode on a permanent. |
| `PERMANENT_CHOICE_MEMORY` | Store a choice on a permanent instance and expose it to static abilities and to both seats | MISSING | `TabletopCardItem` has no choice/mode field. |
| `DRAW_COUNT_PER_TURN` | Track cards drawn by each player in the current turn, reset at turn start, used by draw taxes and "second draw" effects | MISSING | No per-turn draw counter. |
| `HEXPROOF` | Opponents cannot target the permanent with spells or abilities; controller still can; non-targeted effects still work | PARTIAL | `equipment.ts` computes hexproof only for equip targeting; spell/ability targeting ignores it. |
| `LINKED_FACE_DOWN_EXILE` | Exile cards face down as a linked set attached to a source/instance, hidden from all players, with a count and a way to move one anonymously | MISSING | Exile is a flat `CardInstance[]` with no face-down flag and no link to a source. |
| `REPLACEMENT_LIFE_LOSS` | Replace each "you would lose life" event entirely (one shield per event, regardless of amount), including damage-caused loss but not paying life and not "lose the game" | MISSING | Life loss is a direct `life -= n` in `applyEffectsBatch`; no replacement pipeline. |
| `LOSE_THE_GAME_EFFECT` | An effect that makes a player lose the game, distinct from 0 life, 21 commander damage, 10 poison and empty-library draw | MISSING | No lose-the-game effect; elimination is only life/poison/commander aggregates in the bot. |
| `COMMANDER_DAMAGE_TRACKING` | Per-source commander damage and the 21-damage loss, unaffected by life-loss replacement | PARTIAL | `OpponentState.commanderDamage` exists for bots; the human seat and the interaction with replacement are not modelled. |
| `PLANESWALKER_SUPPORT` | Planeswalker permanents with loyalty counters, loyalty abilities, sorcery-speed/once-per-turn restriction, damage-to-loyalty removal, 0-loyalty SBA and combat targeting | PARTIAL | `isPlaneswalker` plus a scalar `counters` field treated as loyalty in one damage handler; no separate loyalty counters, no ability timing, no bot planeswalker. |
| `LOYALTY_ABILITY_TIMING` | Loyalty abilities activate only as a sorcery, at most one per planeswalker per turn, and can be activated the turn it enters | MISSING | The human has manual +/− counter buttons; no timing or once-per-turn restriction. |
| `TYPED_COUNTERS` | Independent +1/+1, −1/−1, loyalty and other counters on the same permanent, with correct layer 7d application and removal on leave | MISSING | One scalar `counters` is overloaded as +1/+1 and loyalty. |
| `PT_MODIFY_EOT` | A resolved layer-7c P/T modification with an end-of-turn duration and a set locked at resolution | MISSING | No layer effect; counters are the only P/T modifier. |
| `PROTECTION` | Protection DEBT: damage prevented, can't be enchanted/equipped, can't be blocked, can't be targeted by matching sources; also makes an already-targeted permanent an illegal target at resolution | MISSING | No protection model. |
| `POWER_LOOKUP` | Current power of a permanent (or last-known power if it left the battlefield) for "damage equal to its power" | PARTIAL | Inline `printed + counters` lookups exist in combat; no shared LKI-aware power lookup. |
| `DAMAGE_EFFECT_WITH_SOURCE` | One-shot damage with an explicit source, amount possibly derived, honouring deathtouch/lifelink/infect and the source's last-known characteristics | PARTIAL | Damage is applied as a scalar to a player or permanent; the source is only a name, and keywords on the source do not apply. |
| `LAST_KNOWN_INFORMATION` | Use an object's last-known characteristics after it leaves the battlefield, for power, controller and keywords | MISSING | Characteristics are read from the current object only. |
| `LEGEND_RULE_SBA` | Legendary permanents: if a player controls two with the same name, that player chooses one to keep and the rest are put into the graveyard (not destroyed) | MISSING | No legend-rule SBA. |
| `BOT_PLANESWALKER_AND_TRIGGER_MODEL` | Bot battlefield representation for planeswalkers, loyalty, typed counters, ETB/dies triggers and library-search policy | MISSING | `BotPermanent` has only `tapped`, `sick` and a scalar `counters`; bots resolve combat and mana abstractions with no trigger stack. |

---

## 751. Courier of Comestibles

- **scryfall_id:** `53f5f704-2265-42bb-bff5-fd9d85bc2bfb`
- **Catalog:** `{1}{G}`, MV 2, Creature — Human Citizen, colors `G`, identity `G`, uncommon, TMT (Teenage Mutant Ninja Turtles), 112, 1/2, catalog `keywords` is the string `Food` (product metadata, not a keyword so do not use it for type tests).
- **Oracle text (verbatim):**

```text
When this creature enters, you may search your library for a Food card, reveal it, put it into your hand, then shuffle. If you don't put a card into your hand this way, create a Food token. (It's an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")
```

### Required behavior

1. **Entering trigger.**
   - "When this creature enters" is a triggered ability. It triggers on every battlefield
     entry, no matter how the creature entered: cast, reanimated, blinked, put onto the
     battlefield by an effect, or a token copy. It also triggers if it enters during
     another player's turn.
   - The trigger is put on the stack and can be responded to (remove the creature, counter
     the trigger). Once on the stack it is independent of its source: if the creature
     leaves before resolution, the trigger still resolves and its controller is the
     player who controlled the creature when it entered (the trigger's controller), not
     the current controller of the source.
   - Multiple Couriers entering at the same time create one trigger each; if they are
     controlled by the same player, that player orders them; different controllers use
     APNAP order.

2. **Optional search (resolution choice).**
   - At resolution the controller chooses whether to search. "You may" makes the whole
     search optional; declining is legal even if the library contains a Food card.
   - If the controller searches, the search is restricted to **that player's own
     library**. Graveyard, hand, exile, sideboard and opponents' libraries are not
     searched.
   - The filter is "a Food card": a card whose type line has the **Food subtype**. It is
     not a name match (`Food Chain` is not a Food card) and it is not a keyword match.
     In the local catalog there are 38 rows whose type line contains `Food`, including
     `Nutrient Block` (row 754); all are artifacts with the Food subtype. Tokens are not
     cards in a library and cannot be found.
   - A library is a hidden zone, so the searching player **may fail to find** even when a
     Food card exists. Failing to find still shuffles (see below).
   - If the player searches, they reveal the found card (public information), put it into
     their hand, then shuffle their library. "Reveal" must be a public action visible to
     all seats, not a private look.
   - If the player searches and finds nothing, they still shuffle. If the player declines
     the search, no search happens and no shuffle happens (the shuffle is part of the
     search instruction, not a separate sentence).

3. **Reflexive conditional.**
   - "If you don't put a card into your hand this way" is checked immediately after the
     search-and-hand sequence, inside the same resolution. It is true when the player
     declined the search, failed to find, found nothing because the library is empty, or
     the found card was not actually put into their hand (for example a replacement
     effect moved it elsewhere). It is false only when a card found by this search was
     actually put into that player's hand.
   - A card put into hand by some other effect (a draw, another tutor) does not count;
     "this way" tracks the search action of this trigger.
   - When true, create one Food token controlled by the trigger's controller.

4. **Food token.**
   - Token definition: colorless artifact token with subtype Food and the ability
     `{2}, {T}, Sacrifice this token: You gain 3 life`. It is not a creature, has no P/T,
     and is not legendary.
   - The token's activated ability is a real non-mana activated ability: pay `{2}`, tap the
     token (it must be untapped; artifacts have no summoning sickness), sacrifice the
     token as part of the cost, then gain 3 life. The sacrifice is a cost paid at
     activation, so the token is already gone when the ability resolves and the life gain
     can be replaced or prevented independently.
   - The token ceases to exist when it leaves the battlefield; it cannot go to a hand,
     library or graveyard as a card.
   - The token is created only in the "did not put a card into hand" branch; it is not
     created alongside a found card.

5. **Choices and information.**
   - Human choices: search or not; which Food card (or fail to find); which shields are
     revealed (the only legal reveal is the chosen card); when to use the Food token's
     ability.
   - Bot choices: whether searching is worth it versus taking the token. The bot must be
     able to search, reveal, move to hand and shuffle; it must also be able to decline
     and create the token. The policy must be explicit, because "may fail to find" means
     the token is always an available alternative.

### Human and bot requirements

- **Human seat:** prompt after entry; if the player accepts, open the library search UI
  filtered by the Food subtype (not by name), allow "fail to find", show the chosen card
  revealed to the table, move it to hand, shuffle, and log both the reveal and the
  shuffle; in the other branch, create a Food token with a working activated ability.
  The UI must show that declining is legal and must not auto-search.
- **Bot seat:** the bot needs a library-search implementation that filters by subtype and
  moves to hand (the current `land-search.ts` is name-gated and moves to the
  battlefield), a shuffle, a reveal log, and a policy for search-versus-token. The bot's
  library must be shuffled after a search, including a failed one. The bot must create
  the Food token on its own battlefield with the same activated ability the human token
  has; if the bot can activate it, it must be able to pay `{2}`, tap, sacrifice and gain
  3 life.

### Edge cases

- Empty library: the search finds nothing and the shuffle is a no-op; the token is
  created.
- Declining the search: no shuffle and a token is created. This is legal even with a Food
  card available.
- Searching and failing to find: shuffle happens, and a token is created.
- The only Food card is the one being searched for and it is also a card the player wants
  in hand: choosing it avoids the token; the player cannot get both.
- Two Couriers entering together: each triggers separately; the first search may take the
  only Food card, so the second can only create a token (or fail to find).
- The trigger resolves after the Courier has left the battlefield: it still resolves, and
  the controller is the player who controlled it when it entered.
- A replacement effect that exiles a card instead of putting it into hand: no card was
  put into hand "this way", so the token is created.
- The found card is revealed; the other library cards are not revealed by the search.
- The Food token's own sacrifice triggers any "when an artifact is put into a graveyard"
  or "when you sacrifice" effects, and its life gain is not a draw.
- The catalog `keywords` field says `Food`; a parser that reads keywords as types will
  wrongly conclude the creature is a Food card. Use `type_line` only.

### Parser hazards and current state

`parseCardEffects` has no "search ... reveal ... put into hand" pattern; the existing
`tutor` effect is land-only. `getTargetingSpec` is irrelevant (no targets). `applyEffectsBatch`
has no optional branch and no reflexive conditional. `buildTokenCard` cannot build a Food
token and tokens have no working activated abilities. `land-search.ts` proves the
search/shuffle pattern but is name-gated and battlefield-destination only.

### Primitives

- **MISSING:** `TRIGGER_SELF_ETB` (general), `OPTIONAL_EFFECT_CHOICE`,
  `REVEAL_FROM_LIBRARY`, `CONDITIONAL_REFLEXIVE_EFFECT`, `TOKEN_ACTIVATED_ABILITY`,
  `TRIGGER_ENGINE` wiring.
- **PARTIAL:** `SEARCH_LIBRARY`, `CARD_FILTER_BY_SUBTYPE`, `TOKEN_DEFINITION`,
  `SHUFFLE_LIBRARY` (EXISTS as a helper but not as a search step).
- **EXISTS:** shuffle helper, library/hand arrays, life gain scalar.

### Required tests

- Accept the search with a Food card in the library: card revealed, moved to hand,
  library shuffled, no token.
- Decline the search: no shuffle, one Food token.
- Accept the search with no Food card: shuffle, one Food token.
- Accept the search but fail to find: shuffle, one Food token.
- Empty library: one Food token.
- Two triggers from two entering Couriers resolve independently.
- Trigger resolves after the source left the battlefield and still uses the original
  controller.
- Food token's ability: `{2}` + tap + sacrifice ⇒ 3 life; cannot activate while tapped.
- Token ceases to exist if it leaves the battlefield.
- The reveal is visible to the opponent; the rest of the library is not.

---

## 752. Gridlock

- **scryfall_id:** `b4f5c126-3df9-4771-9e74-4ca33161ac08`
- **Catalog:** `{X}{U}`, MV 1, Instant, colors `U`, identity `U`, uncommon, GTC
  (Gatecrash), 36.
- **Oracle text (verbatim):**

```text
Tap X target nonland permanents.
```

### Required behavior

1. **Casting with X.**
   - X is chosen as part of casting, before targets are chosen and before the total cost
     is paid. X must be a non-negative integer. The cost is `{X}` generic plus `{U}`;
     the `{U}` must be paid with blue mana.
   - X is not a target count that can be reduced after announcing: the caster must choose
     X and then choose exactly X legal targets. If the table has fewer than X legal
     nonland permanents, the spell cannot be cast with that X (the caster may choose a
     smaller X instead, including 0).
   - X = 0 is legal: the spell has no targets, is cast for `{U}`, and resolves doing
     nothing other than being put into the graveyard.

2. **Targets.**
   - Exactly X **distinct** nonland permanents. The same permanent cannot be chosen twice.
   - Any controller's permanents are legal, including the caster's own, any opponent's and
     any other seat's. Tokens are permanents and are legal.
   - "Nonland" is evaluated on current types (layer 4). A permanent that is a land and
     another type (artifact land, land creature, enchantment land) is a land and is
     illegal. A permanent that stops being a land only after targeting does not become
     legal retroactively; see the resolution recheck.
   - Legal permanent types include creatures, artifacts, enchantments, planeswalkers,
     battles and any other permanent. Cards in other zones are not targets.
   - Phased-out permanents are not legal targets.
   - Targeting restrictions apply even though the effect only taps: a permanent with
     shroud cannot be targeted by this spell; a permanent with hexproof cannot be
     targeted by an opponent's copy of this spell; a permanent with protection from blue
     cannot be targeted by this blue spell. The effect being "tap" does not bypass these.

3. **Resolution.**
   - Recheck every target: it must still be on the battlefield, still be a nonland
     permanent, and still satisfy shroud/hexproof/protection. A permanent that gained
     protection or hexproof after being targeted becomes an illegal target at resolution.
   - If every target is illegal, the spell does not resolve and no permanent is tapped.
   - If some targets are legal, tap each remaining legal target. The tapping is
     simultaneous.
   - Tapping an already-tapped permanent is legal and does nothing. Tapping a permanent
     with a "can't be tapped" effect is prevented, but the target is still legal.
   - Tapping does not remove a permanent from combat: an attacking creature stays
     attacking and still deals damage; a blocking creature stays blocking. Tapping before
     the declare-blockers step prevents it from being declared as a blocker.
   - Tapping a planeswalker or battle is meaningful: they become tapped and their
     untap-step state changes, even though they have no tap abilities.

4. **Choices and information.**
   - Human: choose X, see a live legal-target count per X, then multi-select exactly X
     nonland permanents across seats, with already-tapped ones visibly marked but still
     selectable.
   - Bot: choose X, then pick targets. The bot should value tapping untapped blockers or
     attackers; it must not choose X larger than the number of legal targets and must not
     overpay when the effect is marginal. The bot's combat model must treat tapped
     creatures as unable to block (and unable to attack if it is their turn later).

### Edge cases

- X = 0: no target selection, no tap, spell resolves.
- Fewer legal targets than the announced X: the cast is illegal; offer a lower X.
- A target is already tapped: still a legal target; no visible change.
- A target becomes a land (type change) in response: illegal at resolution, skipped.
- All targets leave the battlefield in response: spell fizzles, no tap.
- One of several targets leaves: the rest are tapped, no fizzle.
- Target with shroud/hexproof/protection at cast: cannot be chosen.
- Target gains protection from blue after being targeted: illegal at resolution.
- Tapping an attacking creature does not stop its combat damage.
- Tapping a creature that has "doesn't untap during its controller's untap step" still
  taps it normally.
- A permanent that is already tapped and has a "when this becomes tapped" trigger: no
  trigger because it did not become tapped.
- If a cost increase applies (see The Pleasant Taxer), the increase is added to the total
  cost; X itself is unchanged.

### Parser hazards and current state

`parseManaCostDetailed` records `hasX` but drops the X value and prices it as 0;
`canPlayCardNow` never asks for X. `getTargetingSpec` has no tap action, no nonland
filter, no multi-target and no controller filter. `applyEffectsBatch` has no tap effect.
`getTargetingSpec` is also limited to instants/sorceries (this one is an instant, so
that part is fine).

### Primitives

- **MISSING:** `VARIABLE_X`, `MULTI_TARGET_SELECTION`, `TAP_EFFECT`,
  `TARGET_LEGALITY_RECHECK`, `BOT_COMBAT_TAPPED_STATE`.
- **PARTIAL:** `TARGET_SELECTOR` (no nonland filter, no multi-target, no
  shroud/hexproof/protection), `NONLAND_PERMANENT_FILTER`, `COST_MODIFIER_PIPELINE` (no
  X pricing).
- **EXISTS:** mana payment, instant timing, permanent arrays.

### Required tests

- X = 3 with three untapped nonland permanents: all three tapped.
- X = 0: resolves, nothing tapped.
- X = 3 with only two legal nonland permanents: cast rejected; X = 2 accepted.
- Target already tapped: legal, no change.
- One target bounces in response: the other X−1 are tapped.
- All targets removed: fizzle.
- Artifact land / land creature cannot be targeted.
- Token permanent can be targeted and tapped.
- Shroud/hexproof/protection blocks targeting.
- Protection gained after targeting makes that target illegal at resolution.
- Tapping an attacker does not remove it from combat.
- Bot chooses X and targets without exceeding legal targets; tapped bot creatures cannot
  block.

---

## 753. Zanam Djinn

- **scryfall_id:** `57a3c1d5-0ca8-443b-ae7a-66e0363e377b`
- **Catalog:** `{5}{U}`, MV 6, Creature — Djinn, colors `U`, identity `U`, uncommon, INV
  (Invasion), 90, 5/6, keyword `Flying`.
- **Oracle text (verbatim):**

```text
Flying
This creature gets -2/-2 as long as blue is the most common color among all permanents or is tied for most common.
```

### Required behavior

1. **Flying.** Current flying for attack/block legality in both seats: it can be blocked
   only by creatures with flying or reach, and can block only creatures with flying
   unless the other creature is a flyer or Zanam has reach. Flying can be granted or lost
   by layer-6 effects.

2. **Static conditional P/T ability.**
   - "This creature gets -2/-2 as long as ..." is a static ability that creates a
     continuous effect in layer 7c (P/T modification). It is not a triggered ability, uses
     no stack, cannot be responded to, and is re-evaluated continuously.
   - The effect applies only while Zanam is on the battlefield (a static ability of a
     permanent functions only there). If it is in a graveyard, exile or hand, the ability
     does nothing.
   - If the condition is true, effective power and toughness are each 2 less. With base
     5/6 this is normally 3/4. Counters are applied in layer 7d after this effect, so
     +1/+1 counters are added on top of the 3/4 and −1/−1 counters are subtracted after.
     Other 7c modifiers combine additively; layer 7b setting effects overwrite, then 7c is
     applied.
   - If the condition becomes false and then true again (a permanent enters, leaves or
     changes color), the −2/−2 appears and disappears immediately with no trigger and no
     "becomes" event. Any resulting 0-or-less toughness is handled by SBA after the
     current event finishes.
   - The ability is self-referential but not characteristic-defining; do not use it to set
     base P/T and do not bake it into the catalog values.

3. **The condition.**
   - Count each color among **all permanents on all battlefields**, controlled by every
     player. This includes creatures, artifacts, enchantments, lands, planeswalkers,
     battles and tokens. It is not limited to creatures.
   - A multicolored permanent adds 1 to each of its colors. A colorless permanent adds
     nothing. Use current colors (layer 5), so color-changing effects and animated
     permanents are included correctly. Face-down permanents are colorless and add
     nothing.
   - Let `u` be the count of blue permanents and `m` the maximum count among the five
     colors. The condition is `u == m` (blue is strictly the most common, or tied for
     most common). Blue being second or lower makes it false.
   - While Zanam is on the battlefield applying this ability it is itself a blue
     permanent, so `u >= 1` whenever the condition is evaluated; the empty-board
     all-zero case cannot arise from this object's own ability. If the ability were
     copied onto a colorless permanent, the all-zero case would need an explicit ruling;
     for this card it is unreachable.
   - The count uses permanents, not mana symbols, not cards in other zones and not
     color identity.

4. **Choices and information.** No choices. Both seats must display the current effective
   P/T and, for the human, the condition state (for example "blue is tied for most
   common: 3/4") so combat math is understandable.

### Human and bot requirements

- **Human seat:** recompute the color census after every zone change, token creation,
  color change and phase; show 3/4 or 5/6 accordingly; use the effective toughness for
  damage and SBA, and the effective power for combat damage and for effects that read
  power.
- **Bot seat:** the bot currently uses aggregate power/toughness. It must compute the
  same census across the human battlefield, its own battlefield and other bots, and apply
  the modifier to Zanam whether Zanam is a bot permanent or a human permanent being
  evaluated during defense. The bot must also avoid treating the modifier as permanent:
  it changes as the board changes between phases.

### Edge cases

- Only blue permanents on the board: `u = m`, condition true, 3/4.
- Blue tied with white at the maximum: condition true, 3/4.
- Blue behind green: condition false, 5/6.
- A multicolored blue-white permanent adds to both counts.
- A colorless artifact or land adds nothing, so a board of many colorless permanents does
  not change the relative blue count.
- An animated land that is blue counts as a blue permanent; a non-animated blue land
  counts too.
- A face-down permanent is colorless and does not count.
- Zanam's own color is changed (for example to red) by a layer-5 effect: it stops
  contributing to blue and may itself stop qualifying; recompute.
- A token copy of Zanam: the copy has the ability; both count as blue permanents.
- The modifier dropping toughness to 0 or less because of other effects: SBA puts it into
  the graveyard; indestructible would not prevent a 0-toughness SBA.
- Flying plus the P/T change: if toughness becomes 4, damage of 4 is lethal in the same
  turn; lethal damage is checked with the modified toughness.

### Parser hazards and current state

`cardHasKeyword` finds `Flying`. There is no parser for "gets -2/-2 as long as ..." and no
battlefield color census. `getEffectiveCreaturePower` only adds `counters`. Bot
`botPower`/`botToughness` add `counters` only and have no access to a global census.

### Primitives

- **MISSING:** `COLOR_CENSUS`, `CONDITIONAL_SELF_PT`, `CONTINUOUS_LAYERS`, `SBA_ENGINE`
  (for 0 toughness), `LAST_KNOWN_INFORMATION` (for combat after it leaves).
- **PARTIAL:** `EFFECTIVE_PT`, `KEYWORD_FLYING`, `BATTLEFIELD_CENSUS` (ad-hoc loops only).
- **EXISTS:** printed P/T and counters, combat damage application.

### Required tests

- Mono-blue board: Zanam is 3/4.
- Blue tied with another color at the top: 3/4.
- Blue behind another color: 5/6.
- Add a green permanent that makes green strictly most common: Zanam returns to 5/6.
- Multicolored blue-white permanent: both counts increase and the comparison is correct.
- Colorless permanents do not change the counts.
- Face-down permanent does not count.
- A token entering can flip the condition.
- +1/+1 counters apply after the −2/−2 (base 5/6, condition true, one counter ⇒ 4/5).
- Effective toughness 0 or less from combined effects triggers SBA.
- Bot and human compute the same P/T for the same board.

---

## 754. Nutrient Block

- **scryfall_id:** `a26064bb-c568-4ed6-86db-3aab69b050db`
- **Catalog:** `{1}`, MV 1, Artifact — Food, colorless, identity none, common, EOE (Edge of
  Eternities), 243, keyword `Indestructible`.
- **Oracle text (verbatim):**

```text
Indestructible (Effects that say "destroy" don't destroy this artifact.)
{2}, {T}, Sacrifice this artifact: You gain 3 life.
When this artifact is put into a graveyard from the battlefield, draw a card.
```

### Required behavior

1. **Indestructible (static).**
   - Indestructible is a static ability. Any effect that would **destroy** this artifact
     does nothing: "destroy target artifact", "destroy all artifacts", "destroy target
     permanent" and similar all fail to destroy it. It is not a regeneration shield and
     does not tap it.
   - Destroy is not the only way to the graveyard. Sacrifice (including its own cost),
     exile, "put into its owner's graveyard" effects that are not destroy, and (if it is
     animated into a creature) a toughness of 0 or less all still work. Indestructible does
     not stop a player from sacrificing it.
   - If the artifact loses all abilities, it also loses indestructible and can then be
     destroyed.
   - Damage to a noncreature artifact does nothing. If it is animated into a creature,
     damage is marked but lethal damage does not destroy it while indestructible; −X/−X
     effects can still reduce toughness to 0 and the SBA puts it into the graveyard.
   - Indestructible does not prevent the legend rule or an Aura/Equipment attachment SBA;
     neither applies here normally.

2. **Activated ability: `{2}, {T}, Sacrifice this artifact: You gain 3 life.`**
   - It is a non-mana activated ability with a composite cost: pay `{2}` (any colors or
     colorless), tap the artifact, and sacrifice it. The sacrifice is part of the cost, so
     the artifact leaves the battlefield as the ability is activated and cannot be
     responded to before it leaves.
   - It can be activated only if the artifact is untapped and the player can pay `{2}`.
     Artifacts have no summoning sickness, so it can be activated the turn it enters.
   - Timing: any time the activating player has priority, including during combat and on
     an opponent's turn. There is no "activate only as a sorcery" restriction.
   - When the ability resolves, its controller gains 3 life. Life gain can be replaced or
     prevented by other effects and is not a draw.
   - If the ability is countered or otherwise removed from the stack after activation, the
     artifact is still sacrificed (cost already paid) and the life is not gained.
   - If an effect says the player can't sacrifice permanents, the cost can't be paid and
     the ability can't be activated.

3. **Graveyard trigger: "When this artifact is put into a graveyard from the battlefield, draw a card."**
   - This is a triggered ability watching the specific object's battlefield→graveyard
     zone change. It is the "dies" event generalised to any permanent, not just
     creatures. It triggers on sacrifice, on destruction (if indestructible is lost), on a
     "put into its owner's graveyard" effect that is not a destroy, and on a 0-toughness
     SBA if it is animated. It does not trigger if it goes to exile, hand, library or the
     command zone.
   - It triggers once per zone change. Two Nutrient Blocks put into a graveyard at the same
     time create two triggers, each drawing one card for its controller.
   - The controller of the trigger is the player who controlled the artifact when it left
     the battlefield (last-known controller), even if the artifact then changes zones
     again.
   - Ordering: when the trigger is caused by sacrificing the artifact as a cost, the
     activated ability is put on the stack first and the dies trigger is put on the stack
     above it, so the draw trigger resolves before the "gain 3 life" ability.
   - Drawing from an empty library: the draw does nothing, then the player loses the game
     as an SBA for attempting to draw from an empty library.

4. **Choices and information.**
   - Human: choose to activate; pay `{2}`, tap and sacrifice; gain 3; then resolve the
     draw trigger. The UI must not allow activation while tapped or without `{2}`.
   - Bot: evaluate using it for life/defensive value; pay from its mana pool; sacrifice;
     gain 3; draw from its own library. The bot's combat model must treat the artifact as
     indestructible (it is not a creature normally, but animated copies and board wipes
     matter).

### Edge cases

- "Destroy target artifact" targeting it: no effect, it stays on the battlefield, no draw
  trigger.
- "Destroy all artifacts": it survives; other artifacts are destroyed.
- "Exile target artifact": it is exiled; no graveyard trigger.
- Activate at 1 life with `{2}` available: sacrifice, gain 3; the draw trigger resolves
  first, so if the library is empty the player loses before gaining the 3 life.
- Activate while tapped: illegal.
- Activate without `{2}`: illegal.
- Two blocks sacrificed in one turn: two separate draw triggers.
- Animated by "target artifact becomes a 4/4 creature until end of turn": it is a creature
  with indestructible; damage does not destroy it; −4/−4 can kill it and the death is a
  battlefield→graveyard move that triggers the draw.
- The artifact is a Food card by subtype, so `Courier of Comestibles` (row 751) can find
  it and "sacrifice a Food" costs can use it.
- If a player controls two and both are sacrificed by one effect, both triggers go on the
  stack in APNAP/controller order.
- The source's `keywords` field contains `Indestructible`; a parser can read the keyword,
  but the engine must still implement the replacement, not just display the word.

### Parser hazards and current state

`parseCardEffects` has no activated-ability pattern for `{2}, {T}, Sacrifice ...: You gain
3 life`, and no graveyard trigger. `Destroy` paths ignore indestructible. `SBA_ENGINE` does
not exist, so animated 0-toughness cases are not handled. `buildTokenCard` is irrelevant.
The catalog keyword `Indestructible` can be read but has no effect.

### Primitives

- **MISSING:** `INDESTRUCTIBLE`, `DESTROY_REPLACEMENT`, `ZONE_TO_GRAVEYARD_TRIGGER`,
  `ACTIVATION_COSTS_COMPOSITE`, `SBA_ENGINE`, `TRIGGER_ENGINE` wiring.
- **PARTIAL:** `ACTIVATED_ABILITY_ENGINE`, `SACRIFICE_AS_COST`, `LIFE_GAIN`,
  `CARD_DRAW`.
- **EXISTS:** mana payment, graveyard array, life total, draw from top.

### Required tests

- Indestructible vs "destroy target artifact": survives, no draw.
- Indestructible vs "destroy all artifacts": survives.
- Exile: leaves, no draw trigger.
- Activate untapped with `{2}`: sacrifice, gain 3, draw 1.
- Activate while tapped or without `{2}`: rejected.
- Draw trigger resolves before the life gain (empty library loses before gaining).
- Two simultaneous sacrifices produce two draws.
- Animated creature with lethal damage survives; with 0 toughness it dies and draws.
- Aura/Equipment attachment is irrelevant (no attachments here) but the artifact's own
  subtype must still be Food for searches.

---

## 755. Airbending

- **scryfall_id:** `1fdd555c-2380-41c1-beac-1ef2bf852d6c`
- **Catalog:** mana cost empty, MV 0, type line `Card`, colors none, identity none, common,
  JTLA (Avatar: The Last Airbender Jumpstart Front Cards), 2. Set name in the catalog is
  verbatim `Avatar: The Last Airbender Jumpstart Front Cards`.
- **Oracle text (verbatim):**

```text
(Theme color: {W})
```

### Required behavior

1. **Classification, not an effect.**
   - This row is a **Jumpstart front card** (a theme marker included with a Jumpstart
     product), not a playable Magic card. It has no card types, no mana cost, no power or
     toughness, no loyalty, no keywords and no rules text. The parenthetical
     `(Theme color: {W})` is product metadata, not an ability.
   - It cannot be cast (no card type and no mana cost), cannot be a permanent (no
     permanent type), cannot be a spell on the stack and has no abilities to implement.
   - The only rules-relevant requirement is correct classification and exclusion. There is
     no Oracle ability, trigger, static effect or choice to implement.

2. **Deck and zone legality.**
   - Reject it from any deck, limited pool, commander deck and sideboard. It is not a legal
     card in any format.
   - It must never be put into a library, hand, graveyard or battlefield by normal play,
     bots or deck construction. If a saved deck or imported list contains it, the deck
     validator must report the card as not playable and exclude it from the deck count.
   - It must not affect deck analytics: mana curve, color distribution, bracket goal,
     average MV, land count and card-type counts must ignore it. Its `cmc` is 0 and its
     colors are empty, so including it would silently skew statistics.
   - It must not be used as a commander and must not contribute color identity. The theme
     color `{W}` in the parenthetical is not the card's color identity; the catalog
     correctly has colors and identity empty.

3. **Display.**
   - If the card is shown in a collection view, present it as a front/theme card, not as a
     0-cost colorless card. The parenthetical may be shown as a theme label but must not
     be parsed as an effect, mana ability or color.
   - Do not render it as a permanent or offer cast/play actions.

4. **Bot behavior.**
   - Bots must never draw, cast, search for, copy or target it. If a bot's catalog-driven
     deck contains it, the bot must skip it when building its library.
   - If a bot is asked to evaluate a card pool for a theme, this card can identify the
     theme but must not enter the 20-card deck.

### Edge cases

- Name collision: `Airbending Lesson` (TLA, instant — Lesson) and `Aang, Airbending
  Master` (TLE) contain the string "Airbending" but are real playable cards. The filter
  must use card identity/set/type, never a name substring.
- Other front cards in the same product (`Aang`, `Alliance`, `Firebending`, and the other
  JTLA rows) share `type_line: "Card"` and a parenthetical theme color; the same
  classification applies.
- Scryfall-style `type_line: "Card"` is the discriminator; other front-card sets (FJ25,
  FJMP, FSC, etc.) also use it, so the rule should be general, not JTLA-specific.
- A user manually dragging it onto the battlefield in sandbox mode should be rejected
  because it is not a permanent.
- A deck that is only front cards must fail validation rather than become an empty legal
  deck.
- Its presence in `coverage.csv` does not make it a rules-bearing card; the audit records
  classification, not effects.

### Parser hazards and current state

There is no non-playable classification. `isPermanentCard` returns false for `Card` (no
permanent type), which is accidentally correct, but nothing prevents deck inclusion or
catalog-driven bot use. Deck analytics read the raw catalog row. No `front card` or
`non-playable` flag exists on `Card`.

### Primitives

- **MISSING:** `FRONT_CARD_CLASSIFICATION`, `NON_PLAYABLE_CARD_FILTER`.
- **PARTIAL:** `DECK_LEGALITY_FILTER` (deck validation exists but not this rule),
  `BOT_DECK_BUILDING` (no exclusion).
- **EXISTS:** catalog display, deck storage.

### Required tests

- Deck validation rejects `Airbending` by `scryfall_id` and by `type_line: "Card"`.
- Deck analytics ignore front cards (curve, colors, types, counts).
- Bot deck construction skips front cards.
- `Airbending Lesson` and `Aang, Airbending Master` are not rejected by the filter.
- Sandbox move of a `Card` to the battlefield is rejected.
- The theme color is displayed but not parsed as a color identity.

---

## 756. Deadly Visit

- **scryfall_id:** `462fe190-5264-42d8-bd27-23c5aa0c641f`
- **Catalog:** `{3}{B}{B}`, MV 5, Sorcery, colors `B`, identity `B`, common, GRN (Guilds of
  Ravnica), 68, keyword `Surveil`.
- **Oracle text (verbatim):**

```text
Destroy target creature.
Surveil 2. (Look at the top two cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)
```

### Required behavior

1. **Casting.**
   - Sorcery timing: only during the caster's main phase, with an empty stack, and only on
     that player's own turn.
   - Choose one target creature as the spell is cast: any creature on any battlefield, any
     controller, including the caster's own. Tokens are legal. Creatures with shroud,
     hexproof (from an opponent) or protection from black cannot be targeted. Phased-out
     creatures are not legal.
   - A planeswalker, battle, land, artifact without the creature type or a card in another
     zone is not a legal target.

2. **Resolution order.**
   - The spell resolves as one object: destroy the target first, then surveil 2. There is
     no priority window between the two effects; both happen during resolution.
   - Target recheck: if the target is no longer a creature, has left the battlefield, or
     has gained shroud/hexproof/protection from black, it is an illegal target. If the
     spell's only target is illegal, the **whole spell** does not resolve: no destroy and
     no surveil. This is the all-or-nothing rule for a single-target spell.
   - If the spell is countered, neither effect happens.

3. **Destroy.**
   - The destroy effect is a destruction event, not a sacrifice and not "put into
     graveyard" directly. Indestructible and "can't be destroyed" replace it. Regeneration
     shields replace it (tap the creature, remove it from combat, remove all damage from
     it, it stays on the battlefield).
   - A destroyed creature goes to its owner's graveyard and triggers dies/"put into a
     graveyard from the battlefield" abilities. A commander may be put into the command
     zone instead of the graveyard by its owner; if it does, it did not die and dies
     triggers do not fire.
   - A token destroyed this way leaves the battlefield and ceases to exist; it does not
     go to a graveyard as a card.
   - If the creature has a regeneration shield, the destroy is replaced and the creature
     survives; the surveil still happens because the spell resolved.
   - If the creature is indestructible, the destroy does nothing; the surveil still
     happens.

4. **Surveil 2.**
   - Look at the top two cards of the caster's library (or fewer if the library has fewer).
     This is a private look; the cards are not revealed.
   - Put any number of the looked-at cards (0, 1 or 2) into the caster's graveyard; the
     rest go back on top of the library in any order the caster chooses.
   - Cards put into the graveyard become public there. Cards left on top stay hidden.
   - Surveil does not target, does not draw, and does not count as a zone change from the
     battlefield.
   - The caster chooses the number and the top order. The bot needs a deterministic policy
     (for example keep useful cards on top and put unusable ones into the graveyard) and
     must handle a library with 0 or 1 cards.
   - Surveil triggers "whenever you surveil" abilities, if any exist in the pool.

5. **Choices and information.**
   - Human: choose the target creature; on resolution choose which of the two looked-at
     cards go to the graveyard and the order of the rest on top.
   - Bot: choose a target worth destroying; then run the surveil policy. The bot's
     targeting must reject its own creatures when a better opponent target exists, but
     targeting its own is legal.

### Edge cases

- Target has indestructible: survives, surveil still happens.
- Target has a regeneration shield: survives (tapped, damage removed), surveil happens.
- Target is a commander: owner may choose command zone; if so no dies trigger.
- Target is a token: destroyed and ceases to exist.
- Target gains hexproof/protection from black in response: illegal at resolution, the
  spell fizzles, no surveil.
- Target is sacrificed in response: it left the battlefield, so the target is illegal and
  the spell fizzles. The sacrifice's dies trigger still happens.
- Target stops being a creature (for example an animation ends): illegal, fizzle, no
  surveil.
- Library has one card: surveil looks at one, may bin it or keep it on top.
- Library has zero cards: surveil looks at nothing and does nothing; the player does not
  lose for surveilling.
- Both looked-at cards go to the graveyard: the top of the library is unchanged below
  them.
- Both stay on top: the caster chooses their relative order.
- If the target is destroyed but a replacement effect would exile it instead, the creature
  is exiled, not destroyed; the surveil still happens.
- If the spell is copied, the copy destroys its own target and surveils again.

### Parser hazards and current state

`getTargetingSpec` recognizes `\bdestroy\s+target\b` and returns a generic "destroy target
permanent" spec, which is too broad: it does not restrict to creatures and has no
controller/zone filters. `resolveTopOfStack` applies `parseCardEffects` after moving the
spell to the graveyard; `parseCardEffects` emits a `surveil` effect, but `applyEffectsBatch`
opens the shared `ScryModal`, which allows a bottom destination that surveil does not
have. There is no target recheck or all-or-nothing fizzle. `DESTROY_REPLACEMENT` is absent.

### Primitives

- **MISSING:** `TARGET_LEGALITY_RECHECK`, `DESTROY_REPLACEMENT`, `SURVEIL` semantics
  (separate from scry), `TRIGGER_DIES` (for the destroyed creature), `PROTECTION`.
- **PARTIAL:** `TARGET_SELECTOR` (creature filter, protection), `SURVEIL`,
  `LOOK_TOP_N`, `CARD_DRAW` (not used here), `SBA_ENGINE` (for post-destroy state).
- **EXISTS:** sorcery timing, destroy path (unconditional), graveyard array, scry modal.

### Required tests

- Destroy a normal creature: it goes to the graveyard, surveil 2 runs.
- Indestructible target: survives, surveil still runs.
- Regeneration shield: survives tapped with damage removed, surveil runs.
- Target sacrificed in response: fizzle, no surveil.
- Target gains hexproof/protection in response: fizzle, no surveil.
- Target stops being a creature: fizzle.
- Destroy a commander with command-zone replacement: no dies trigger.
- Surveil with two cards: any number to graveyard, rest on top in chosen order.
- Surveil with one and zero cards.
- Surveil binning both cards leaves the rest of the library intact.
- Token target ceases to exist.
- Copied spell surveils again.

---

## 757. The Pleasant Taxer

- **scryfall_id:** `b1d48f3c-cdd6-44db-a71d-627a5aee77f4`
- **Catalog:** `{1}{W}`, MV 2, Legendary Creature — Human Wizard, colors `W`, identity `W`,
  special, UNK (Unknown Event), 20240604, 2/2.
- **Oracle text (verbatim):**

```text
As The Pleasant Taxer enters the battlefield, choose casting creature spells, casting noncreature spells, searching libraries, drawing a card beyond the first each turn, or activating abilities other than mana abilities.
Doing the chosen action costs players {1} more.
```

### Required behavior

1. **As-enters choice (not a trigger).**
   - "As The Pleasant Taxer enters the battlefield, choose ..." is a replacement-style
     choice made during the event that puts it onto the battlefield. It is not a triggered
     ability, does not use the stack and cannot be responded to. Opponents cannot respond
     before the choice is made.
   - The choice is made even if the creature enters without being cast (reanimation,
     blink, token copy, put onto the battlefield). The entering player (the controller at
     that moment) chooses.
   - The choice is remembered on that permanent instance for as long as it remains on the
     battlefield. If it leaves and later returns, it is a new object and chooses again.
   - Exactly one of the five modes is chosen. The choice is public to all players and must
     be displayed and logged. It cannot be changed later.
   - The five modes are:
     1. casting creature spells;
     2. casting noncreature spells;
     3. searching libraries;
     4. drawing a card beyond the first each turn;
     5. activating abilities other than mana abilities.

2. **Static tax.**
   - "Doing the chosen action costs players {1} more." is a static ability that applies
     while The Pleasant Taxer is on the battlefield. It affects **every player**, including
     its controller.
   - The `{1}` is generic mana and is an increase to the total cost of the action. It is
     mandatory and stacks with other increases and reductions. Multiple copies of The
     Pleasant Taxer each add `{1}` for their own chosen mode.
   - If a player cannot pay the `{1}` for the action, that player cannot perform the action
     (cannot cast the spell, cannot search, does not draw, cannot activate the ability).
   - If The Pleasant Taxer leaves the battlefield, the tax stops immediately. If it changes
     controller, the tax continues, still keyed to the permanent's remembered choice and
     still applying to all players.

3. **Mode 1 — casting creature spells.**
   - Every creature spell costs `{1}` more to cast, for every player, from any zone and via
     any permission. A spell is a creature spell if it has the creature card type on the
     stack (artifact creature spells included; a spell that is not a creature spell is
     unaffected).
   - Apply the increase in the total-cost calculation after choosing targets and modes,
     before payment. It applies to alternative costs (including "without paying its mana
     cost": the mana cost portion is `{0}` but the increase is still paid).
   - The creature itself entering is not a cast, so its own as-enters choice can never tax
     its own cast.

4. **Mode 2 — casting noncreature spells.**
   - Every noncreature spell costs `{1}` more. A spell that is not a creature spell at the
     time of casting (instant, sorcery, artifact, enchantment, planeswalker, battle;
     including artifact creature? no, that is a creature spell) is taxed. A spell cannot
     be both creature and noncreature, so this mode and mode 1 are mutually exclusive for
     any given spell.
   - Same total-cost timing and alternative-cost rules as mode 1.

5. **Mode 3 — searching libraries.**
   - Every time any player would search any library, that search costs `{1}` more. The cost
     is paid as the search action is performed, which for a spell or ability that says
     "search your library" is during that spell or ability's resolution, not at cast.
   - Applies to searches of the searching player's own library and of another player's
     library ("search target opponent's library"). Does not apply to looking at the top N,
     revealing cards until a condition, or putting a card from a library into a hand
     without the word "search".
   - If the player cannot pay `{1}`, the search does not happen. The rest of the
     instruction resolves as much as possible (for example, a spell that says "search your
     library, then shuffle" performs no search and, under the strict interpretation, no
     shuffle because the search action did not occur).
   - A mandatory search that cannot be paid for is simply not performed; it is not a
     reason to counter the spell.
   - The search tax is an action cost, not a mana cost of the spell, so it is paid from
     mana available at resolution.

6. **Mode 4 — drawing a card beyond the first each turn.**
   - Track, for each player and each turn, how many cards that player has drawn this turn.
     Reset at the start of each turn (every player's count resets on every turn, not only
     their own).
   - The first card a player draws in a turn is free. Every subsequent card draw that turn
     costs `{1}` more; if the player cannot pay, that card is not drawn.
   - This applies to every draw: the draw step, "draw a card" effects, replacement draws,
     and draws during any player's turn. A "draw two cards" instruction with no prior draw
     that turn draws the first for free and taxes the second.
   - Draws are separate actions; if a player can pay for the first taxed draw but not the
     next, perform as many as payable in order.
   - Interaction with "draw from an empty library": if the draw is not performed because
     the tax cannot be paid, there is no attempt to draw and no empty-library loss. If it
     is performed and the library is empty, the normal empty-library SBA applies.
   - If a draw would be replaced by another effect, resolve the replacement and the tax
     ordering explicitly: the recommended reading is that the tax applies to the draw
     action; if the action is replaced, no draw occurs and no tax is paid. Flag this as an
     open ruling because the wording is not formalised.

7. **Mode 5 — activating abilities other than mana abilities.**
   - Every activated ability that is not a mana ability costs `{1}` more to activate, for
     every player. This includes equip, crew, saddle, cycling, level up, channel, {T}
     abilities, sacrifice abilities and loyalty abilities.
   - Mana abilities are exempt. A mana ability is an activated ability that could add mana
     to a mana pool, does not target and is not a loyalty ability (including sacrifice-for-
     mana abilities such as Treasure and Lotus Petal).
   - Triggered abilities are not taxed. Special actions (playing a land, turning a
     face-down permanent face up, suspend, foretell, plot, companion) are not activated
     abilities and are not taxed.
   - The increase is added to the ability's total cost, so an ability that costs only
     `{T}` becomes `{T}` plus `{1}`; a loyalty ability becomes its loyalty cost plus `{1}`.
     If the player cannot pay, the ability cannot be activated.

8. **Choices and information.**
   - Human: choose one of the five modes as it enters; see the choice on the permanent and
     in the log; see the tax reflected in cost displays for spells/abilities and receive a
     prompt/notice for search and draw taxes.
   - Bot: choose a mode (policy should consider its deck and the opponent's likely plays);
     then apply the same tax to its own casts, searches, draws and activations. The bot
     must also account for a human-controlled Taxer taxing its actions, and a bot-
     controlled Taxer taxing the human's actions.

### Edge cases

- The creature entering is not a cast, so its own mode never taxes its own entry.
- Modal double-faced or split cards: use the front face / the face being cast to decide
  creature vs noncreature.
- A spell cast without paying its mana cost: the `{1}` increase still applies.
- A spell with an alternative cost (flashback, evoke, suspend cast): the increase still
  applies to the total cost.
- A spell that is both an artifact and a creature: it is a creature spell, so mode 1
  applies and mode 2 does not.
- Copying a spell is not casting it; the copy is not taxed (no mana is paid for a copy).
- Searching a graveyard, hand or exile is not "searching a library" and is not taxed.
- "Look at the top N" and "reveal until" are not searches and are not taxed.
- A search that finds nothing still costs `{1}` if it is performed.
- The draw-step draw is the first draw of the turn only if the player has not drawn
  earlier that turn; an upkeep draw taxes the draw-step draw.
- Commander damage, poison and "you lose the game" are not draws or searches and are not
  taxed.
- Loyalty abilities are activated abilities and are taxed `{1}` in addition to loyalty.
- If the Taxer is removed in response to a spell being cast, the tax was already included
  in the total cost; the cost is not refunded.
- If the Taxer enters after a spell is on the stack, that spell is not retroactively
  taxed.
- Two Taxers: each taxes its own chosen mode; if both choose the same mode, the increases
  stack.

### Parser hazards and current state

`parseCardEffects` has no pattern for "as ~ enters, choose ..." and no remembered choice.
`canPlayCardNow`/`castSpell` only apply the commander tax; there is no general cost
increase. `applyEffectsBatch` has no search or draw tax hook. The bot has no action-level
cost model. `TabletopCardItem` has no field for a chosen mode.

### Primitives

- **MISSING:** `AS_ENTERS_CHOICE`, `PERMANENT_CHOICE_MEMORY`, `ACTION_TAX_ALL_PLAYERS`,
  `DRAW_COUNT_PER_TURN`, `ABILITY_TAX_HOOK`, `COST_MODIFIER_PIPELINE` (general increases).
- **PARTIAL:** `COST_MODIFIER_PIPELINE` (commander tax only), `SEARCH_LIBRARY` (no tax
  hook), `CARD_DRAW` (no per-turn count), `ACTIVATED_ABILITY_ENGINE` (no cost hook),
  `BOT_COST_MODEL`.
- **EXISTS:** printed mana cost, total-cost comparison, mana payment.

### Required tests

- Choose mode 1: creature spells cost `{1}` more for both seats; noncreature spells are
  unaffected.
- Choose mode 2: noncreature spells cost `{1}` more; creature spells unaffected.
- Choose mode 3: a "search your library" effect requires `{1}` at resolution; without it
  the search does not happen.
- Choose mode 4: first draw free, second taxed; draw step after an upkeep draw is taxed;
  reset on each turn.
- Choose mode 5: equip/cycling/{T} abilities cost `{1}` more; mana abilities are exempt.
- The controller is taxed too, not only opponents.
- Cannot pay ⇒ action not performed (spell not cast, search skipped, draw skipped,
  ability not activated).
- Two Taxers stack.
- Leaving the battlefield ends the tax immediately.
- Alternative/free casts still pay the increase.
- The choice is public, fixed and re-made if the permanent leaves and returns.
- Copy of a spell is not taxed.

---

## 758. Lich's Duel Mastery

- **scryfall_id:** `c20bc090-26ae-4c7e-90ae-157228917c65`
- **Catalog:** `{3}{B}{B}{B}`, MV 6, Legendary Enchantment, colors `B`, identity `B`, rare,
  MB2 (Mystery Booster 2), 546, keyword `Hexproof`.
- **Oracle text (verbatim):**

```text
Hexproof
When Lich's Duel Mastery enters the battlefield, exile the top five cards of your library face down as shields.
If you would lose life, instead put one of your shields into your hand. If you can't, sacrifice Lich's Duel Mastery.
When Lich's Duel Mastery leaves the battlefield, you lose the game.
```

### Required behavior

1. **Hexproof (static).**
   - Opponents cannot target this enchantment with spells or abilities. Its controller can
     still target it. Non-targeted effects still affect it: "destroy all enchantments",
     "each player sacrifices an enchantment", "exile all nonland permanents", board
     wipes, and forced sacrifice all work.
   - Hexproof does not stop a spell that was already cast and targeting it before hexproof
     applied? For this card hexproof is printed, so it is present from entry. If hexproof
     is lost (ability removal), it can be targeted by anyone.

2. **Entering trigger.**
   - "When Lich's Duel Mastery enters the battlefield, exile the top five cards of your
     library face down as shields." is a triggered ability; it goes on the stack and can be
     responded to. It triggers on any entry path.
   - On resolution, exile the top five cards of the controller's library face down. If
     fewer than five remain, exile all remaining cards. If the library is empty, exile
     nothing.
   - The exiled cards become "shields": a linked set tied to this permanent instance
     (and to the player who controlled the trigger). They are exiled face down, so their
     identities are hidden from **all** players, including their owner (no effect grants
     permission to look at them). Only the count is public.
   - If the trigger resolves after the source has left the battlefield, it still exiles the
     cards; the linked shields exist but the replacement ability is gone because the
     permanent is gone.
   - The link must survive the permanent being tapped/untapped or changing controller; the
     cards remain exiled face down.

3. **Life-loss replacement.**
   - "If you would lose life, instead put one of your shields into your hand. If you can't,
     sacrifice Lich's Duel Mastery." is a mandatory replacement effect on each life-loss
     event of the permanent's controller.
   - It replaces the **entire event** with putting exactly one shield into hand, no matter
     how much life would be lost. Losing 1 life and losing 10 life both cost exactly one
     shield.
   - If there is at least one shield, the player chooses one shield and puts it into hand.
     Because the shields are face down, the choice is blind: the player knows only the
     count, not the identities. The implementation must not reveal the card face to the
     player or the opponent while it is being chosen; it should move an anonymous shield
     (for example one from the hidden pile) into hand. The opponent never learns which card
     it was until it is played or otherwise revealed.
   - If there are no shields, the replacement instead sacrifices Lich's Duel Mastery. That
     sacrifice triggers the leaves-the-battlefield ability, so the player will lose the
     game when that trigger resolves (unless it is countered or the player already left).
     No life is lost in this branch.
   - The replacement is mandatory, not optional. There is no "may".
   - "You would lose life" covers: damage dealt to the controller (damage causes life
     loss), "you lose N life" effects, "each opponent loses N life", and any other effect
     that causes life loss. It does **not** cover paying life as a cost (paying life is not
     losing life), losing the game, poison counters, commander damage (the damage is still
     dealt and commander damage still accumulates, and 21 commander damage causes a loss
     that is not life loss), or being at 0 life (the SBA for 0 life still applies).
   - Damage replaced this way is still dealt: effects that trigger on being dealt damage
     still trigger; infect/wither still apply their counter results; only the life-loss
     consequence is replaced.
   - If the permanent is not on the battlefield (already gone, phased out, or the ability
     removed), the replacement does not apply and life is lost normally.
   - If multiple replacement effects could apply to the same life-loss event (for example
     two Lich's Duel Mastery instances under different control, or another "instead" effect),
     the affected player chooses which to apply; an event is replaced once.
   - If several life-loss events happen simultaneously, the replacement applies to each
     event separately, consuming one shield each. If shields run out mid-way, the remaining
     events are replaced by the sacrifice.

4. **Leaves-the-battlefield trigger.**
   - "When Lich's Duel Mastery leaves the battlefield, you lose the game." is a triggered
     ability. It triggers on any battlefield exit: destroy, sacrifice, exile, bounce,
     tuck into library, put into command zone, or any other zone change from the
     battlefield. Phasing out is not leaving the battlefield and does not trigger it.
   - The controller of the trigger is the player who controlled the permanent when it left
     (last-known controller). If control changed before it left, the new controller loses.
   - The trigger goes on the stack and can be responded to; it can be countered (for
     example by a "counter target triggered ability" effect). If it resolves, that player
     loses the game immediately as an effect, which is not prevented by having life or by
     the shield replacement.
   - If the sacrifice from the life-loss replacement caused the leave, both the sacrifice
     and the leave trigger happen; the player loses when the leave trigger resolves.
   - The lose-the-game effect does not fire if the permanent is a token that ceases to
     exist? A token leaving the battlefield still "leaves the battlefield", so it triggers;
     the token then ceases to exist, but the trigger still resolves and its controller
     loses. This is an edge for token copies.

5. **Choices and information.**
   - Human: track the shield count and show it; on life loss, move one anonymous shield to
     hand without revealing it; if none, sacrifice and resolve the leave trigger. The
     leave trigger must be shown on the stack and be respondable.
   - Bot: track its own shields and the human's; apply the same replacement to its own life
     loss; if the bot controls it and it leaves, the bot loses. The bot must not look at the
     face-down shield identities when choosing.

### Edge cases

- One shield and 10 damage: one shield to hand, no life lost, 10 damage still dealt (damage
  triggers still happen).
- Zero shields and any life loss: sacrifice, then lose the game via the leave trigger. If
  the leave trigger is countered, the player survives with no life lost and no permanent.
- Paying life as a cost: not replaced; life is paid normally.
- Commander damage: still accumulates; the life loss from the damage is replaced, but the
  21-damage loss condition is not life loss and is not replaced.
- Poison: not life loss; ten poison still loses.
- Empty library draw: not life loss; the player loses normally.
- "You lose the game" from another effect: not life loss; not replaced.
- Life loss at 0 life: the 0-life SBA still applies; the replacement does not save a player
  already at 0 or less.
- The permanent is destroyed by a non-targeted "destroy all enchantments": it leaves, the
  lose-the-game trigger fires.
- The permanent is exiled: it leaves, same trigger.
- It is bounced: it leaves, same trigger, and the player loses unless the trigger is
  countered.
- It is phased out: it does not leave; no trigger; the shields remain but no replacement
  while phased out (phased-out permanents are treated as not on the battlefield).
- Control change: the new controller is the "you" for both the replacement and the lose-
  the-game trigger.
- Legend rule with a second copy: the legend-rule sacrifice is a leave, so the player who
  keeps one controls it; the other's leave trigger fires for its controller (the same
  player in a two-copy case, so that player loses).
- The ETB trigger is countered (for example by a "counter target triggered ability"): no
  shields are created, but the replacement is still active with zero shields, so the first
  life loss sacrifices it and loses the game.
- The ETB trigger resolves after the permanent left: cards are exiled face down but the
  replacement is gone; the leave trigger already fired.
- Multiple simultaneous life-loss events: one shield per event; if fewer shields than
  events, the last event sacrifices it and attempts to lose the game.
- Shield-to-hand is not a draw; draw triggers and the draw-step count do not increment.
- The shield's identity is hidden; an effect that reveals exiled cards reveals it.

### Parser hazards and current state

`cardHasKeyword` can read `Hexproof` but spell targeting ignores it. There is no
face-down or linked exile; `exile` is a plain `CardInstance[]`. `applyEffectsBatch` reduces
life inline with `curLife -= effect.amount`, with no replacement hook. There is no
lose-the-game effect. `parseCardEffects` has no pattern for "exile the top five ... face
down as shields" or for the replacement sentence. `isPlaneswalker` is irrelevant.

### Primitives

- **MISSING:** `HEXPROOF` (spell/ability targeting), `LINKED_FACE_DOWN_EXILE`,
  `REPLACEMENT_LIFE_LOSS`, `LOSE_THE_GAME_EFFECT`, `TRIGGER_SELF_ETB` (general),
  `TRIGGER_ENGINE` wiring, `LAST_KNOWN_CONTROLLER`.
- **PARTIAL:** `HEXPROOF` (equipment only), `COMMANDER_DAMAGE_TRACKING`, `EXILE_ZONE`
  (flat, no face-down/link), `SBA_ENGINE` (0 life).
- **EXISTS:** exiling cards from the top (as a plain move), life total, graveyard/exile
  arrays.

### Required tests

- ETB exiles five face down; library with 3 exiles 3; empty library exiles 0.
- Faces are hidden from both seats; only the count is public.
- Lose 3 life with 2 shields: one shield to hand, no life lost.
- Lose 10 life with 1 shield: one shield to hand, no life lost; damage triggers still fire.
- Lose life with 0 shields: sacrifice, leave trigger, lose the game.
- Paying life as a cost: not replaced.
- Commander damage still tracked and 21 still loses.
- Poison 10 still loses.
- Destroy by non-targeted wipe: leave trigger, lose the game.
- Exile/bounce: leave trigger.
- Phase out: no trigger.
- Control change: new controller loses.
- ETB trigger countered: 0 shields, first life loss sacrifices and loses.
- Leave trigger countered: survive, no life lost.
- Two simultaneous life-loss events with one shield: one replaced, one sacrifices.
- Shield to hand does not count as a draw.

---

## 759. Fungal Infection

- **scryfall_id:** `a3f6baa5-666d-40b0-82e8-b0df10ff3cdd`
- **Catalog:** `{B}`, MV 1, Instant, colors `B`, identity `B`, common, DOM (Dominaria),
  94.
- **Oracle text (verbatim):**

```text
Target creature gets -1/-1 until end of turn. Create a 1/1 green Saproling creature token.
```

### Required behavior

1. **Casting.**
   - Instant timing: any time the caster has priority.
   - One target creature on any battlefield, any controller, including the caster's own.
     Tokens are legal. Shroud/hexproof (opponents) and protection from black prevent
     targeting. Phased-out creatures are not legal.

2. **Resolution.**
   - Apply the -1/-1 until end of turn as a layer-7c continuous effect with an end-of-turn
     duration. The effect is not a -1/-1 counter and does not interact with counter
     annihilation; it reduces effective toughness (and power) by 1.
   - The effect applies immediately and lasts until the cleanup step of the current turn,
     then is removed. If the creature's toughness becomes 0 or less, the SBA puts it into
     the graveyard (not destroyed; indestructible does not save it). If the creature has
     1 toughness and no other modifiers, it dies.
   - After (or as part of the same resolution) create one 1/1 green Saproling creature
     token controlled by the caster. The token is a creature with subtype Saproling, color
     green, P/T 1/1, no abilities. It has summoning sickness (cannot attack or use {T}
     abilities this turn unless it has haste; it can block).
   - Order within the resolution: apply the -1/-1 first, then create the token. SBA are
     checked after the whole spell resolves, so a target that dies does so after the token
     appears; a dies trigger from the target goes on the stack after the spell finishes.
   - Target recheck: if the target is illegal at resolution (left the battlefield, stopped
     being a creature, gained shroud/hexproof/protection from black), the **whole spell**
     does not resolve: no -1/-1 and no Saproling. This is the single-target all-or-nothing
     rule.
   - If the spell is copied, each copy applies -1/-1 and creates a token.

3. **Choices and information.**
   - Human: choose the target; the token is automatic.
   - Bot: choose a target (its own creature to protect? no, it only reduces, so target an
     opponent's creature or one that dies), then create the token.

### Edge cases

- Target with 1 toughness: dies after resolution; token is still created.
- Target with indestructible and toughness 1: -1/-1 makes toughness 0; the SBA puts it into
  the graveyard despite indestructible (indestructible prevents destroy, not 0 toughness).
- Target with a +1/+1 counter and 1 base toughness: effective toughness 1 or 2; calculate
  layer 7c effect then 7d counters.
- Target with a -1/-1 counter already: both apply; if toughness reaches 0 it dies.
- Target gains protection from black in response: illegal at resolution, fizzle, no token.
- Target is sacrificed in response: illegal, fizzle, no token.
- Target stops being a creature: illegal, fizzle.
- Target is a token: it can be targeted and killed; the Saproling is still created.
- Two copies: two tokens, -2/-2 total (two separate effects).
- The Saproling enters with summoning sickness; it can block immediately.
- The token ceases to exist if it leaves the battlefield.
- The -1/-1 effect ends at cleanup even if the creature leaves and returns (new object, no
  effect).

### Parser hazards and current state

`parseCardEffects` has no "-1/-1 until end of turn" pattern and no generic create-token
for a green Saproling (the token builder hardcodes a white 1/1 Spirit Soldier). `getTargetingSpec`
does not recognize this wording (no destroy/exile/bounce/damage), so it would return null
and no target prompt would appear. `applyEffectsBatch` has no P/T effect. `SBA_ENGINE` is
absent, so 0-toughness death is not automatic.

### Primitives

- **MISSING:** `PT_MODIFY_EOT`, `TARGET_LEGALITY_RECHECK`, `PROTECTION`, `SBA_ENGINE`,
  `TOKEN_DEFINITION` (green Saproling).
- **PARTIAL:** `TARGET_SELECTOR` (creature filter, protection), `TOKEN_DEFINITION`
  (generic builder only), `EFFECTIVE_PT`, `CONTINUOUS_LAYERS`.
- **EXISTS:** instant timing, token creation path, battlefield arrays.

### Required tests

- Target 2/2: becomes 1/1 until end of turn, then reverts at cleanup.
- Target 1/1: dies, Saproling is created.
- Target indestructible 1/1: dies to 0 toughness; Saproling created.
- Target with a +1/+1 counter: correct net P/T.
- Target sacrificed/protected in response: fizzle, no token.
- Token is 1/1 green Saproling with no abilities; it can block, cannot attack this turn.
- Two copies: two Saprolings and -2/-2.
- The -1/-1 expires at end of turn.
- Target is a token: it dies and ceases to exist; Saproling still created.

---

## 760. Huatli, Dinosaur Knight

- **scryfall_id:** `6a5a6f7b-149d-46d3-9814-d38a302db17c`
- **Catalog:** `{4}{R}{W}`, MV 6, Legendary Planeswalker — Huatli, colors `R,W`, identity
  `R,W`, mythic, XLN (Ixalan), 285, loyalty 4.
- **Oracle text (verbatim):**

```text
+2: Put two +1/+1 counters on up to one target Dinosaur you control.
−3: Target Dinosaur you control deals damage equal to its power to target creature you don't control.
−7: Dinosaurs you control get +4/+4 until end of turn.
```

### Required behavior

1. **Planeswalker core.**
   - Huatli enters with four loyalty counters (printed loyalty 4). Loyalty is a counter
     type distinct from +1/+1 and must be tracked separately.
   - Loyalty abilities are activated abilities with a loyalty cost. They can be activated
     only as a sorcery: during the controller's main phase, with an empty stack, and only
     on that player's own turn. Unlike creatures, a planeswalker can use a loyalty ability
     the turn it enters (no summoning sickness).
   - At most one loyalty ability of a given planeswalker may be activated each turn, and
     only if no loyalty ability of that permanent has been activated that turn. Activating
     one is not affected by other planeswalkers.
   - Paying a loyalty cost adds or removes that many loyalty counters. A cost that would
     take loyalty below 0 cannot be paid, so the ability cannot be activated (for −3 the
     planeswalker needs at least 3 loyalty; for −7 at least 7).
   - If paying a loyalty cost leaves 0 loyalty, the planeswalker is put into its owner's
     graveyard by an SBA **before the ability resolves** (SBA are checked before a player
     receives priority). The ability is already on the stack and still resolves
     independently, using last-known information where needed. This matters for −3 at
     exactly 3 loyalty and −7 at exactly 7.
   - Damage to Huatli removes that many loyalty counters (combat damage to a planeswalker,
     "deal N damage to target planeswalker", etc.). At 0 loyalty it is put into the
     graveyard by SBA. Damage is not life loss and is not prevented by loyalty.
   - Huatli is legendary; if a player controls two permanents named Huatli, Dinosaur Knight,
     the legend rule SBA makes that player choose one and put the rest into the graveyard
     (not destroyed).
   - Huatli can be attacked in combat; unblocked attackers can assign damage to it,
     removing loyalty. It is not a creature and does not attack or block itself.

2. **+2: Put two +1/+1 counters on up to one target Dinosaur you control.**
   - "Up to one" means zero or one target. With no Dinosaur, the ability can still be
     activated: pay +2 loyalty, resolve with no target and do nothing else.
   - The target must be a Dinosaur you control (subtype Dinosaur, controller = the
     activating player) at the time targets are chosen. A Dinosaur that is also another
     type is fine. A non-Dinosaur is not a legal target.
   - Paying +2 loyalty happens at activation and is a cost: even if the ability later
     fizzles (the target became illegal), the loyalty is still gained.
   - On resolution, put two +1/+1 counters on the target. If a target was chosen and is
     illegal at resolution (left the battlefield, changed controller, stopped being a
     Dinosaur), the ability is countered by game rules (its only target is illegal) and no
     counters are put; the loyalty cost stays paid. If no target was chosen, the ability
     resolves and does nothing.
   - +1/+1 counters are layer 7d; they combine with the −2/−2-style effects and with
     other counters. Two counters go on one target, not one counter on two targets.

3. **−3: Target Dinosaur you control deals damage equal to its power to target creature you don't control.**
   - Two targets: first, a Dinosaur you control; second, a creature you don't control
     (any other player's creature, including another opponent's in multiplayer). Both are
     chosen at activation. They must be distinct objects? They are already distinct by
     controller (you control one, you don't control the other), so they cannot be the same
     creature.
   - Pay −3 loyalty (requires at least 3 loyalty). At exactly 3 loyalty, Huatli goes to the
     graveyard by SBA before the ability resolves, but the ability still resolves.
   - On resolution, recheck both targets. If **all** targets are illegal, the ability is
     countered and nothing happens. If at least one target is legal, the ability resolves
     as much as possible. For damage to be dealt, both must be legal: the source Dinosaur
     must still be a Dinosaur you control and the recipient must still be a creature you
     don't control.
   - If the source Dinosaur is still legal, the damage amount is its current power,
     computed through all layers and counters. If the source has left the battlefield but
     the recipient is still legal, use the source's **last-known power**; if the source
     changed controller it no longer matches "you control" and is an illegal target.
   - The damage is dealt by the Dinosaur, so the Dinosaur's characteristics apply: deathtouch
     makes any amount lethal, lifelink gains its controller that much life, infect/wither
     changes the damage to -1/-1 counters on a creature, and damage prevention/protection
     applies against the Dinosaur's color/source. The damage is marked damage, not a
     destroy effect; a creature with lethal marked damage is put into the graveyard by SBA.
   - The recipient is a creature, not a planeswalker; the ability cannot damage a
     planeswalker directly. "You don't control" is rechecked at resolution.
   - If the recipient has protection from the Dinosaur's color or from creatures, the
     damage is prevented (the target is still legal; the damage does nothing). If the
     recipient has shroud/hexproof, it could not have been targeted in the first place.
   - If the source Dinosaur has 0 or negative power, the damage is 0 (negative power deals
     no damage; use 0, not a negative amount).

4. **−7: Dinosaurs you control get +4/+4 until end of turn.**
   - Pay −7 loyalty (requires at least 7 loyalty; at exactly 7, Huatli dies to the 0-loyalty
     SBA before the ability resolves, but the ability still resolves).
   - The effect is a layer-7c P/T modification with an end-of-turn duration. The set of
     affected objects is fixed at resolution: creatures you control that are Dinosaurs at
     that moment. Dinosaurs that enter later that turn do not get the bonus. A creature
     that was a Dinosaur at resolution keeps the +4/+4 even if it later stops being a
     Dinosaur (the effect is not conditional after it is applied). If an affected creature
     changes controller, it keeps the bonus (the set was locked); a strict reading of
     "Dinosaurs you control" with a fixed set.
   - The effect lasts until the cleanup step of the current turn, then ends. Multiple −7
     activations (from different Huatli cards or copies) stack as separate effects.
   - The bonus does not affect Huatli (a planeswalker), non-Dinosaur creatures, or
     noncreature permanents.

5. **Choices and information.**
   - Human: choose which loyalty ability (subject to timing and once-per-turn); choose the
     targets for +2 (optional) and −3 (two targets); see loyalty change and the stack.
   - Bot: evaluate loyalty abilities; use +2 to grow a Dinosaur, −3 to remove an opponent
     creature, −7 when it has 7+ loyalty and enough Dinosaurs; respect the sorcery-speed
     and once-per-turn restriction; handle the planeswalker dying to its own loyalty cost
     before resolution; use last-known power for −3.

### Edge cases

- −3 at exactly 3 loyalty: Huatli is put into the graveyard before the ability resolves;
  the damage still happens.
- −7 at exactly 7 loyalty: Huatli dies before resolution; the +4/+4 still applies.
- +2 with no Dinosaur: legal, loyalty gained, nothing else.
- +2 with a Dinosaur that leaves in response: ability fizzles (only target illegal), no
  counters, loyalty already gained.
- −3 with one target illegal and the other legal: the ability resolves, but no damage if
  the source or recipient is the illegal one.
- −3 source leaves in response: use last-known power if the recipient is still legal, and
  the damage is still dealt by the (now gone) source; characteristics use LKI.
- −3 recipient changes controller to you: illegal at resolution, no damage.
- −3 recipient gains protection from the Dinosaur's color: legal target, damage prevented.
- −3 source has deathtouch: any damage ≥ 1 is lethal.
- −3 source has lifelink: Huatli's controller gains life equal to the damage.
- −3 source has 0 or negative power: 0 damage.
- −7: new Dinosaurs entering after resolution do not get the bonus.
- −7: an affected Dinosaur that stops being a Dinosaur keeps +4/+4.
- −7: an affected Dinosaur that changes controller keeps +4/+4.
- Legend rule with a second Huatli: one is put into the graveyard by SBA, not destroyed.
- Damage to Huatli removes loyalty; at 0 it is put into the graveyard.
- Proliferate adding a loyalty counter is legal (loyalty is a counter type).
- The table's scalar `counters` cannot represent loyalty and +1/+1 at the same time; if
  both are applied to the same object the engine must use typed counters.

### Parser hazards and current state

`isPlaneswalker` identifies the card; `getInitialBattlefieldCounters` seeds `counters`
from printed loyalty. `handleTargetOwnPermanent` subtracts damage from `counters` for
planeswalkers, conflating loyalty with +1/+1. `parseCardEffects` has no loyalty-ability
parser; the human uses manual +/− buttons. There is no loyalty timing, no once-per-turn
restriction, no SBA for 0 loyalty before resolution, and no target selector for
"Dinosaur you control" or "creature you don't control". The bot has no planeswalker
representation.

### Primitives

- **MISSING:** `PLANESWALKER_SUPPORT` (full), `LOYALTY_ABILITY_TIMING`, `TYPED_COUNTERS`,
  `PT_MODIFY_EOT` (fixed-set version), `POWER_LOOKUP` (LKI-aware), `DAMAGE_EFFECT_WITH_SOURCE`,
  `LAST_KNOWN_INFORMATION`, `LEGEND_RULE_SBA`, `TARGET_LEGALITY_RECHECK`,
  `BOT_PLANESWALKER_TRIGGER_MODEL`, `SBA_ENGINE`.
- **PARTIAL:** `PLANESWALKER_SUPPORT` (scalar loyalty only), `TARGET_SELECTOR` (no
  controller/subtype filters), `EFFECTIVE_PT`, `DAMAGE_EFFECT_WITH_SOURCE`,
  `CONTINUOUS_LAYERS`.
- **EXISTS:** planeswalker detection, base loyalty seeding, manual counter buttons,
  combat damage application to `counters`.

### Required tests

- Enters with 4 loyalty.
- +2: two +1/+1 counters on a Dinosaur you control; loyalty 6.
- +2 with no Dinosaur: loyalty 6, no counters.
- +2 target becomes illegal: no counters, loyalty stays gained.
- −3: target Dinosaur deals its power to an opponent's creature; loyalty 1.
- −3 at exactly 3 loyalty: Huatli dies before resolution, damage still dealt.
- −3 with deathtouch/lifelink/infect source: effects apply.
- −3 source with 0/negative power: 0 damage.
- −3 recipient changes controller: illegal, no damage.
- −3 recipient protection: damage prevented.
- −7 at 7+ loyalty: all current Dinosaurs get +4/+4 until end of turn; later Dinosaurs do
  not.
- −7 at exactly 7 loyalty: Huatli dies, bonus still applies.
- Loyalty abilities only at sorcery speed and once per turn.
- Damage to Huatli removes loyalty; 0 loyalty goes to the graveyard.
- Legend rule with a second Huatli.
- +1/+1 counters and loyalty are tracked separately on the same object.

---

## Slice coverage summary

| Row | Card | Mechanics that must be implemented | Shared primitives |
| --- | --- | --- | --- |
| 751 | Courier of Comestibles | Optional ETB search for a Food card, reveal, to hand, shuffle; reflexive "if you don't" Food token; Food token's activated ability | `TRIGGER_SELF_ETB`, `OPTIONAL_EFFECT_CHOICE`, `SEARCH_LIBRARY`, `CARD_FILTER_BY_SUBTYPE`, `REVEAL_FROM_LIBRARY`, `CONDITIONAL_REFLEXIVE_EFFECT`, `TOKEN_DEFINITION`, `TOKEN_ACTIVATED_ABILITY` |
| 752 | Gridlock | X chosen at cast; exactly X distinct nonland permanent targets; simultaneous tap; partial fizzle; shroud/hexproof/protection | `VARIABLE_X`, `MULTI_TARGET_SELECTION`, `TAP_EFFECT`, `NONLAND_PERMANENT_FILTER`, `TARGET_LEGALITY_RECHECK` |
| 753 | Zanam Djinn | Flying; continuous layer-7c self −2/−2 conditioned on a battlefield-wide color census with ties | `COLOR_CENSUS`, `CONDITIONAL_SELF_PT`, `CONTINUOUS_LAYERS`, `EFFECTIVE_PT`, `KEYWORD_FLYING` |
| 754 | Nutrient Block | Indestructible; composite {2}+tap+sacrifice activated ability; battlefield→graveyard draw trigger; ordering | `INDESTRUCTIBLE`, `DESTROY_REPLACEMENT`, `ACTIVATION_COSTS_COMPOSITE`, `SACRIFICE_AS_COST`, `ZONE_TO_GRAVEYARD_TRIGGER`, `LIFE_GAIN`, `CARD_DRAW` |
| 755 | Airbending | Not a playable card; front/theme card classification, deck/bot exclusion, analytics exclusion | `FRONT_CARD_CLASSIFICATION`, `NON_PLAYABLE_CARD_FILTER`, `DECK_LEGALITY_FILTER` |
| 756 | Deadly Visit | Destroy target creature with replacement effects and target recheck; Surveil 2; all-or-nothing resolution | `TARGET_SELECTOR`, `TARGET_LEGALITY_RECHECK`, `DESTROY_REPLACEMENT`, `PROTECTION`, `SURVEIL`, `LOOK_TOP_N` |
| 757 | The Pleasant Taxer | As-enters choice of five modes; +{1} tax on all players for the chosen action class; action gates for cast/search/draw/activate | `AS_ENTERS_CHOICE`, `PERMANENT_CHOICE_MEMORY`, `ACTION_TAX_ALL_PLAYERS`, `DRAW_COUNT_PER_TURN`, `COST_MODIFIER_PIPELINE`, `ABILITY_TAX_HOOK` |
| 758 | Lich's Duel Mastery | Hexproof; ETB face-down linked shields; mandatory life-loss replacement; sacrifice fallback; leave-the-battlefield lose-the-game | `HEXPROOF`, `LINKED_FACE_DOWN_EXILE`, `REPLACEMENT_LIFE_LOSS`, `LOSE_THE_GAME_EFFECT`, `COMMANDER_DAMAGE_TRACKING` |
| 759 | Fungal Infection | -1/-1 until end of turn (layer 7c) with 0-toughness SBA; 1/1 green Saproling token; target recheck | `PT_MODIFY_EOT`, `TARGET_SELECTOR`, `TARGET_LEGALITY_RECHECK`, `TOKEN_DEFINITION`, `SBA_ENGINE` |
| 760 | Huatli, Dinosaur Knight | Planeswalker loyalty 4; three loyalty abilities; sorcery-speed once-per-turn; 0-loyalty SBA before resolution; LKI power damage; fixed-set +4/+4 | `PLANESWALKER_SUPPORT`, `LOYALTY_ABILITY_TIMING`, `TYPED_COUNTERS`, `PT_MODIFY_EOT`, `POWER_LOOKUP`, `LAST_KNOWN_INFORMATION`, `LEGEND_RULE_SBA`, `DAMAGE_EFFECT_WITH_SOURCE` |

Cross-cutting observations for this slice:

- Four cards (751, 754, 756, 758) depend on real triggered-ability dispatch. The
  `trigger-stack.ts` core is a start but is not wired to game events; `TRIGGER_ENGINE`
  remains PARTIAL, and `ZONE_TO_GRAVEYARD_TRIGGER` and general `TRIGGER_SELF_ETB` are
  still missing.
- Four cards (752, 756, 759, 760) need target rechecks on resolution, including gained
  protection/hexproof making a target illegal. Without `TARGET_LEGALITY_RECHECK`, every
  one of these cards will behave incorrectly in response to interaction.
- Two cards (753, 760) need layer-aware P/T, and 760 additionally needs typed counters so
  loyalty and +1/+1 do not share one scalar.
- One card (755) is a product marker and must be removed from playable-card handling;
  otherwise it pollutes deck analytics and bot deck construction.
- One card (757) needs action-level cost hooks (cast, search, draw, activate), which do
  not exist anywhere in the engine today.
- One card (758) needs a replacement-effect pipeline and a lose-the-game effect; both are
  entirely absent.
- No row in this slice is promoted. All ten remain `pending`; implementation and
  independent verification are still required.
