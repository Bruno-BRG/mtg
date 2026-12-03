# Batch 9 — Slice 01 audit (data rows 801–810)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 801–810 excluding
  the header (batch 9, slice 1). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, loyalty, rarity, set and keywords were read from that table by `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Catalog gap (recorded, not worked around):** the single `cards` row for a
  double-faced card stores one merged `type_line` and `oracle_text` (faces separated by
  `—`) and only the front face's `power`/`toughness`/`colors`. For `Westvale Abbey //
  Ormendahl, Profane Prince` and `Faerie Guidemother // Gift of the Fae`, the back
  face's power/toughness, color indicator and per-face mana value are **not** in the
  local catalog and cannot be derived from these columns. The catalog as stored cannot
  support these cards; a face-aware card model is required (see sections 804 and 807).

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 801 | Absorb Vis | `e319956e-982b-4bba-829a-67bf4ef79d74` | CN2 126, common |
| 802 | Scapegoat | `20454d36-d98d-4421-b3aa-d2dd4b368d84` | STH 14, uncommon |
| 803 | Strongarm Tactics | `57dcf434-5c67-440a-8b67-2df7307e92bd` | ONS 173, rare |
| 804 | Westvale Abbey // Ormendahl, Profane Prince | `5fbc6091-a161-45b0-9932-543b569caaee` | INR 287, rare |
| 805 | Chaos Maw | `8094908b-1d3a-42df-bc27-8456fbb98e65` | HOU 87, rare |
| 806 | Jiang Yanggu, Wildcrafter | `651de9ad-c6e1-4ae3-8fa5-b694e1bfcd1d` | J25 677, uncommon |
| 807 | Faerie Guidemother // Gift of the Fae | `e8bbece8-9620-44d9-b991-350fe952538a` | ELD 11, common |
| 808 | Wildfire Howl | `7392d397-9836-4df2-944d-c930c9566811` | BLB 162, uncommon |
| 809 | Slayer's Plate | `c0810651-0301-46d4-b9d7-c2283ef4031a` | SOI 264, rare |
| 810 | Oracle of Bones | `ddb1931e-c282-47a7-9382-608de6ec8efa` | BNG 103, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors and `{C}` (as
    `colored.C`); `canPayMana`/`spendMana`/`trySpendMana` spend colorless `{C}` first
    for generic and require `pool.C` for a `{C}` pip. Hybrid and phyrexian are handled.
    This covers printed card costs, not arbitrary activated-ability or additional
    costs.
  - `cardHasKeyword` is a text/keyword-column matcher; it detects strings such as
    Flying, Deathtouch, Lifelink, Haste, Infect, Devoid but does not enforce them.
  - `getEffectiveCreaturePower(card, counters)` adds a single numeric `counters` field.
    There is no typed counter store, so +1/+1, -1/-1, loyalty, charge and poison cannot
    coexist on one object without ambiguity. The table layer likewise keeps one numeric
    `counters` field per permanent and reuses it as loyalty for planeswalkers.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` exist; `entersTappedInfo` is a text
    heuristic, not a replacement-effect pipeline, and the summoning-sickness helpers
    are not applied to granted abilities or to costs generally.
  - `parsePhaseTriggers` (upkeep/end; draw/life/scry/etc. only) and `parseCardEffects`
    (a text tagger, not a resolver). `getTargetingSpec` is destroy/exile/bounce/damage
    to **permanents only**; there are no player targets, no graveyard-card targets, no
    "any target" (player/planeswalker/battle/creature) and no "any number" multi-target
    selection.
  - `isPermanentCard`, `isPlaneswalker`, `isEquipment`, `isTokenCard`, `isInstantSpeed`
    are classifiers only.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`,
  `trigger-stack`.
  - `equipment` prices an Equip cost and models only "Equipped creature has <keyword>"
    grants (haste/shroud/hexproof) plus equip timing/target checks. It deliberately
    does not model +N/+M stat modification, dies triggers, protection/ward, control
    changes while attached, or attaching through non-equip effects.
  - `land-search` models a basic-land search and leaves the shuffle to the caller; it
    has no cycling/landcycling activation, no discard-as-cost, and no reveal step.
  - `trigger-stack` orders pending triggers APNAP but has no targeting, intervening-if
    rechecks, or ability/spell copies.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter
    and draw), with an explicit "no replacement effects" disclaimer.
- Table layer `resources/js/pages/Tables/Show.tsx` — zones, `applyEffectsBatch`,
  `ScryModal` (reorder only), `LibrarySearchModal`, a combat resolver that reads
  `lifelink`/`deathtouch` textually. Counters are one numeric field per permanent.
  There is no typed counter store, no replacement-effect layer, no transform/DFC model,
  no adventure/split model, no gift/tribute state, no cast-during-resolution path, no
  planeswalker loyalty-ability timing gate, and no general "deal N damage to each
  permanent/player/planeswalker" resolver.
- `resources/js/lib/botEngine.ts` — per-opponent zones, colored pool, narrow custom
  events, one numeric counter field, combat heuristics. It has no cycling, landcycling,
  tribute, gift, adventure, transform, equipment stat bonus, dies-trigger or
  cast-from-hand-during-resolution support, and no shared discard event.


## 801. Absorb Vis

- **scryfall_id:** `e319956e-982b-4bba-829a-67bf4ef79d74`
- **Cost / CMC:** `{6}{B}` / 7
- **Type line:** Sorcery
- **Colors / identity:** black / `B`
- **Keywords (catalog):** Landcycling, Basic landcycling, Typecycling, Cycling
- **Oracle text:**

> Target player loses 4 life and you gain 4 life.
> Basic landcycling {1}{B} ({1}{B}, Discard this card: Search your library for a basic land card, reveal it, put it into your hand, then shuffle.)

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Cast only during the controller's main phase, on
   their turn, with an empty stack (unless another effect grants flash). It is put on
   the stack, can be countered, and resolves once.
2. **Single target chosen at cast (CR 601.2c, 115.1).** "Target player" is any player,
   including the spell's controller. In a two-player game both players are legal
   targets. The target is fixed when the spell is cast; it cannot be changed later.
3. **Life loss and life gain are two independent, simultaneous non-damage events.**
   - The target loses 4 life (CR 701.20). Life loss is not damage: it cannot be
     prevented by damage prevention, is not dealt by a source, and does not trigger
     damage/lifelink/deathtouch/infect. It does trigger "whenever a player loses life"
     and is affected by "can't lose life" / "your life total can't change" effects.
   - The controller gains 4 life (CR 701.21). Life gain is separate from the loss and
     is affected by "can't gain life" and life-gain replacements.
   - The two halves are not linked: if the loss is prevented or replaced, the
     controller still gains 4. If the gain is prevented, the target still loses 4.
4. **Target legality is checked on resolution (CR 608.2b).** If the target is no longer
   a legal target (left the game, gained protection from black, etc.), the spell fails
   to resolve: no life is lost and the controller does **not** gain 4 life.
5. **Self-targeting is legal and is not a no-op for triggers.** If the controller
   targets themself, they lose 4 and gain 4. State-based actions are checked only after
   the spell finishes resolving, so a controller at 3 life who targets themself ends at
   3 life (−4 then +4) and does not lose; both the life-loss and life-gain events
   occurred for trigger purposes.
6. **Basic landcycling is a cycling variant and an activated ability (CR 702.29,
   702.30).**
   - It reads exactly: "`{1}{B}`, Discard this card: Search your library for a basic
     land card, reveal it, put it into your hand, then shuffle."
   - It functions only while Absorb Vis is in its **owner's hand**; it is not usable
     from the graveyard, exile, stack or battlefield. Only the owner can activate it
     (the cost is discarding the card, and a player can't discard a card from another
     player's hand as this cost).
   - It is an activated ability, **not** a mana ability: it uses the stack, can be
     responded to, and can be activated any time its controller has priority on any
     turn (instant speed, including during combat and on an opponent's turn).
   - Costs, paid at activation: `{1}` generic + one black mana, **and discard this
     card**. The discard is a cost, not an effect: it happens immediately, cannot be
     responded to, cannot be prevented except by a replacement effect on the discard,
     and is not undone if the ability is countered. If `{1}{B}` cannot be paid or the
     card is not in hand, it cannot be cycled.
   - Resolution: search the controller's library for **a basic land card** (a land
     card with the Basic supertype: any Plains/Island/Swamp/Mountain/Forest, Wastes,
     or any other card with the Basic supertype, including snow basics). The search is
     of a hidden zone for a stated quality, so the player may fail to find even if such
     a card exists (CR 701.23b). If a card is found, reveal it (public), put it into
     the controller's hand (not onto the battlefield), then shuffle. If nothing is
     found, no card is revealed and the library is still shuffled. The search, reveal
     and shuffle happen only if the ability resolves; a countered cycling ability
     still discarded the card but draws/searches nothing.
   - Cycling is a discard for all purposes: it triggers "whenever you cycle or
     discard" and "whenever you discard" abilities (once per activation, not twice),
     and it is an activated non-mana ability for "whenever you activate an ability"
     triggers.
   - The cycling keyword's own reminder text is not additional rules text; the engine
     must implement the keyword behavior. `Landcycling`/`Typecycling` in the catalog
     `keywords` column are Scryfall tags for the same family; the printed ability here
     is Basic landcycling, which differs from "Forestcycling" (the latter searches for
     any card with the Forest subtype, which may be nonbasic).
   - If a replacement effect would change the discard (e.g., "if you would discard this
     card, exile it instead"), the cost is paid as modified and the ability still
     resolves; no discard event of the normal kind occurs, so discard triggers do not
     fire unless the replacement still counts as a discard.
7. **No other choices.** No modes, no X, no optional additional costs beyond the
   cycling activation itself.

### Edge cases

- Target opponent at 4 or less life: loses 4 (to 0 or below), loses the game as a
  state-based action after resolution; the controller still gains 4 life.
- Target is the controller at 3 life: −4/+4 during one resolution ends at 3; no loss.
- "Can't gain life" on the controller: the target still loses 4; the controller gains
  nothing.
- "Can't lose life" on the target: the loss is prevented; the controller still gains 4.
- Target gains protection from black in response: target illegal, spell fizzles, no
  life gain.
- Target leaves the game in response: spell fizzles.
- Life loss is not damage; a damage-prevention shield does not stop it, and
  deathtouch/lifelink/infect are irrelevant.
- Cycling with no basic land in the library: legal; fail to find, shuffle.
- Cycling with exactly one basic land: may find it (reveal, hand) or fail to find.
- Cycling while an opponent controls an effect that replaces searching (e.g., "search
  reveals the top card / exiles instead"): apply the replacement to the search.
- Cycling while the library is empty: legal; search finds nothing, shuffle empty.
- Cycling is responded to with the card already in the graveyard; countering the
  cycling ability does not return it to hand.
- A second copy in hand may be cycled while the first is on the stack.
- Casting Absorb Vis and then cycling a second copy in the same turn is legal.
- Discarding for cycling triggers "whenever you discard a card" and any "when you
  cycle" trigger; resolve those triggers after the cycling ability is put on the stack.
- If the discard is replaced by exile, the cycling ability still resolves but the
  discard-based triggers that require an actual discard do not fire.

### Shared primitives needed

- **[partial]** `parseManaCostDetailed`/`canPayMana` handle `{6}{B}`; a general
  activated-ability/additional-cost path shared by both seats is still needed.
- **[new]** player targeting, including the controller, with a resolution target-
  legality gate; `getTargetingSpec` only targets permanents.
- **[new]** life loss and life gain as separate non-damage events with independent
  "can't lose/gain life" and replacement handling, feeding life-change triggers.
- **[new]** cycling/basic-landcycling: an activated ability that functions from hand,
  with a discard-this-card cost and instant-speed timing.
- **[new]** discard-as-cost event bus (shared with sections 803 and 807).
- **[partial]** `land-search` performs a basic-land search; it needs to be wrapped in
  the cycling activation, add the reveal step, and coordinate the shuffle.
- **[new]** face/zone-aware card model so the same card can be a hand object for
  cycling and a spell on the stack.

---

## 802. Scapegoat

- **scryfall_id:** `20454d36-d98d-4421-b3aa-d2dd4b368d84`
- **Cost / CMC:** `{W}` / 1
- **Type line:** Instant
- **Colors / identity:** white / `W`
- **Keywords:** none
- **Oracle text:**

> As an additional cost to cast this spell, sacrifice a creature.
> Return any number of target creatures you control to their owner's hand.

### Abilities, triggers, statics and choices

1. **Instant timing (CR 304.1).** Can be cast any time the controller has priority,
   on any turn, including during combat and in response to other spells/abilities. It
   is put on the stack, can be countered, and resolves once.
2. **Mandatory additional cost: sacrifice exactly one creature you control.**
   - The creature is chosen and sacrificed as part of casting the spell, before the
     spell resolves. Sacrificing is a cost, not an effect: it cannot be responded to,
     cannot be prevented by indestructible or regeneration, and is not undone if the
     spell is countered.
   - "Sacrifice a creature" is exactly one creature. It may be any creature the caster
     controls, including a token. It is not optional. If the caster controls no
     creature, or an effect forbids sacrificing creatures to cast spells (or forbids
     the sacrifice), the spell cannot be cast.
   - Sacrificing a creature puts it into its owner's graveyard, so it "dies" and
     triggers dies/leaves-the-battlefield and "whenever a creature is sacrificed"
     abilities. Those triggers go on the stack above Scapegoat after it is cast and
     resolve before Scapegoat.
   - A replacement effect on the sacrifice (e.g., "if a creature would be sacrificed,
     exile it instead") modifies where the creature goes; the cost is still paid and
     the permanent still leaves the battlefield.
3. **Targets are chosen at cast, before the sacrifice cost is paid (CR 601.2c vs
   601.2h).** "Return any number of target creatures you control to their owner's
   hand."
   - "Any number" includes **zero**. Choosing zero targets is legal; the spell still
     requires the sacrifice and resolves doing nothing.
   - Each target must be a creature the caster controls at the time targets are
     chosen. The caster may choose any subset (including all) of their creatures.
   - Because targets are locked before the sacrifice, the caster may target the very
     creature they are about to sacrifice. That target will be illegal on resolution
     (it is in the graveyard) and is simply skipped.
4. **Resolution (CR 608.2b).** Each target that is still a legal "creature you
   control" is returned to **its owner's** hand. Targets that are no longer creatures
   the caster controls (died, were bounced, changed controller, stopped being a
   creature) are illegal and are not returned.
   - If **all** of the spell's targets are illegal, the spell fails to resolve. Costs
     were already paid. With zero targets, the spell has no targets and resolves
     normally, doing nothing.
   - If at least one target is still legal, the spell resolves and returns only the
     legal targets; illegal ones are ignored.
5. **Owner vs controller (CR 400.3).** A returned stolen creature goes to its owner's
   hand, not the controller's hand. This matters for control-change effects.
6. **Return to hand is not "dies" (CR 700.4).** It is a battlefield-to-hand zone
   change: it triggers leaves-the-battlefield abilities but not dies abilities. It is
   not a sacrifice, destruction, or exile, and it does not involve damage.
7. **Tokens cannot go to hand.** A token creature that is returned to hand leaves the
   battlefield and ceases to exist as a state-based action; no card is put into hand.
   Model it as removed from the game, and do not create a hand object for a token.
8. **No other choices.** No modes, no X. The only choices are the sacrificed creature
   and the target set (including zero).

### Edge cases

- Sacrifice the only creature and target only it: its only target is illegal on
  resolution, so the spell fizzles; the creature stays in the graveyard.
- Sacrifice one creature and target it plus another: the other is returned; the
  sacrificed one is not returned from the graveyard.
- Target a creature, then lose control of it (e.g., a control-change effect ends or an
  opponent gains control): it is no longer "a creature you control" and is skipped.
- Target a creature, then it dies before resolution: skipped.
- Target a token: it ceases to exist; no card enters hand.
- Target a stolen creature: it goes to its owner's hand.
- Sacrifice an indestructible creature: legal; sacrifice is not destruction.
- "You can't sacrifice creatures" / an effect forbidding sacrifice as a cost: the
  spell cannot be cast.
- The sacrifice's dies triggers resolve before Scapegoat and can change which targets
  are legal (e.g., a dies trigger that destroys another targeted creature).
- Cast Scapegoat with zero targets: legal, must still sacrifice a creature.
- Countering Scapegoat: the sacrifice is not refunded.
- If the sacrifice is replaced by exile: the creature is exiled, the cost is paid, and
  dies triggers do not fire (it did not die).
- If a target stops being a creature (e.g., an animation ends): it is illegal.
- If the caster controls one creature and targets zero: legal; sacrifices it and
  returns nothing.
- Multiple Scapegoats: each requires its own sacrifice; each resolves separately.

### Shared primitives needed

- **[new]** mandatory additional cost at cast time: sacrifice exactly one creature
  you control, with "cannot cast if unpayable" and no refund on counter.
- **[new]** multi-target "any number" selection (including zero) over a filtered set
  ("creatures you control").
- **[new]** group return-to-owner's-hand effect with token-ceases-to-exist and
  owner-vs-controller handling, shared by both seats.
- **[partial]** `isTokenCard` and zone moves exist in the table layer; there is no
  shared bounce resolver.
- **[new]** sacrifice event and dies/leaves-the-battlefield trigger wiring for a cost.

---

## 803. Strongarm Tactics

- **scryfall_id:** `57dcf434-5c67-440a-8b67-2df7307e92bd`
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Sorcery
- **Colors / identity:** black / `B`
- **Keywords:** none
- **Oracle text:**

> Each player discards a card. Then each player who didn't discard a creature card this way loses 4 life.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Cast only during the controller's main phase, on
   their turn, with an empty stack, unless an effect grants flash. The spell can be
   countered and resolves once.
2. **Resolution step 1 — each player discards a card (simultaneously).**
   - "Each player" includes the spell's controller and every other player still in the
     game (in a two-player game, both players). In multiplayer, all players.
   - Each player chooses one card from their own hand and discards it. This is an
     **effect**, not a cost: it happens on resolution, not at cast, and is not tied to
     the controller's choices. The discard happens simultaneously for all players.
   - A player with no cards in hand cannot discard; they simply discard nothing. (They
     are not penalized by an impossibility rule; the "didn't discard a creature card"
     check below handles them.)
   - A player who has cards must discard exactly one. They choose which; the spell
     does not require the choice to be a creature.
   - Discarding is a zone change hand → graveyard; it triggers "whenever you discard a
     card" and "whenever you cycle or discard" abilities, but those triggers are put on
     the stack after the whole spell finishes resolving (see point 4).
   - Replacement effects can change the discard (e.g., "if you would discard a card,
     exile it instead") or prevent it. If a player's discard is prevented entirely,
     that player did not discard a card this way.
3. **Resolution step 2 — each player who didn't discard a creature card this way loses
   4 life.**
   - The check is per player, using the card that player discarded in step 1 (the
     spell stores the discarded card/its characteristics for this check). A player who
     discarded a card whose type line includes **Creature** does not lose life. A
     player who discarded a noncreature card, or discarded nothing (empty hand, or a
     prevented discard), loses 4 life.
   - "Creature card" is a card-type check on the card **as it was discarded** (it is
     now in the graveyard; its type line is the same, barring an effect that changed
     its types while in hand, which is rare). A card that is a creature on its front
     face but a noncreature on a back face is a creature card in hand; use the front
     face, the only face that exists in hand for an adventure/DFC card.
   - A card that is both an artifact and a creature (artifact creature) is a creature
     card, so no life loss. A card with changeling is a creature card only if it has
     the Creature type; changeling changes creature types, not card types.
   - "Loses 4 life" is not damage: it cannot be prevented by damage prevention, does
     not involve a source, and is affected by "can't lose life" / "your life total
     can't change" and triggers "whenever a player loses life."
   - The life loss happens after all discards, as a separate step ("Then"). If a
     player loses the game from the life loss, that happens as a state-based action
     after the spell finishes resolving (unless another effect changes timing).
   - Replacement effects on the life loss (e.g., "if you would lose life, lose twice
     that much") apply per player.
4. **Trigger timing.** Discard triggers from step 1 trigger during resolution. They
   are put on the stack after the spell has finished resolving, then ordered APNAP
   (active player first, then nonactive players); each player orders their own
   simultaneous triggers. The life loss in step 2 is not a trigger; it happens inside
   the same resolution.
5. **No targets.** The spell targets nothing, so it cannot be made illegal by losing a
   target. If it is countered, no discards and no life loss occur.
6. **Choices.** Each player chooses their own discarded card; the caster makes no
   choice for other players. The caster also discards and may lose life. The bot must
   make a strategic choice (normally discard a creature card when possible to avoid
   the 4-life loss, subject to its evaluation), using the same per-player discard
   primitive as the human.

### Edge cases

- Player with an empty hand: discards nothing, then loses 4 life.
- Player with exactly one creature card: discards it, no life loss.
- Player with exactly one noncreature card: discards it, loses 4 life.
- Player has both a creature and a noncreature card and chooses the noncreature: loses
  4 life (the choice matters).
- Player discards an artifact creature: it is a creature card, no loss.
- Player discards a land: loses 4 life.
- Player's discard is replaced by exile: no discard occurred, so they didn't discard a
  creature card and lose 4 life (verify the replacement still counts as a discard only
  if it says so).
- Player's discard is prevented ("can't discard"): they discard nothing and lose 4.
- A player at 4 or less life who didn't discard a creature: loses 4 and loses the game
  as a state-based action after resolution.
- "Can't lose life" on a player: their 4-life loss is prevented; other players are
  unaffected.
- In multiplayer, each player independently passes or fails the creature-card check;
  one player's creature discard does not save another.
- The controller of the spell also discards; there is no exemption.
- Discard triggers (e.g., "whenever you discard a card, draw") are put on the stack
  after the spell resolves; they do not change the step-2 result (which already used
  the discarded cards).
- If a discarded card's type is modified by a continuous effect that functions in the
  graveyard (rare), use the card's characteristics as it was discarded; normal type
  lines apply.
- If the spell is copied, the copy makes each player discard again and repeats the
  check independently.
- If a player has cards but an effect says they can't discard more than one, still one.

### Shared primitives needed

- **[new]** simultaneous "each player discards a card" effect with a per-player
  choice made by that player (H prompt, B policy), shared by both seats.
- **[new]** per-event result tracking: remember what each player discarded "this way"
  so the conditional life loss can be evaluated per player.
- **[new]** creature-card classification at discard time (front face in hand), usable
  by the shared discard pipeline.
- **[new]** life-loss (non-damage) event per player with independent replacement and
  "can't lose life" handling.
- **[new]** discard event bus (also required by sections 801 and 807).
- **[partial]** the bot has no discard-choice policy for this card; it needs a shared
  strategic evaluation, not a separate approximation.

---

## 804. Westvale Abbey // Ormendahl, Profane Prince

- **scryfall_id:** `5fbc6091-a161-45b0-9932-543b569caaee`
- **Cost / CMC:** none / 0 (land; it is not cast)
- **Type line:** Land // Legendary Creature — Demon
- **Colors / identity:** colorless front / `B` (back face has a black color indicator)
- **P/T:** front none; back **9/7** (not stored in the local catalog — see the catalog
  gap above)
- **Keywords (catalog):** Flying, Lifelink, Indestructible, Transform, Haste
- **Oracle text (catalog, both faces merged with `—`):**

> {T}: Add {C}.
> {5}, {T}, Pay 1 life: Create a 1/1 white and black Human Cleric creature token.
> {5}, {T}, Sacrifice five creatures: Transform this land, then untap it.
> —
> Flying, lifelink, indestructible, haste

### Abilities, triggers, statics and choices

**Double-faced card model first.** Westvale Abbey is a transform DFC with a front land
face and a back creature face. In every zone except the battlefield it has only the
front face's characteristics: it is a colorless land card with mana value 0, no basic
land types, and the two front-face activated abilities. On the battlefield it starts on
the front face; a transform instruction flips the same permanent to the back face
without a zone change. The back face is a legendary black Demon creature (color
indicator black), 9/7, with flying, lifelink, indestructible and haste, and no mana
abilities. The local catalog lacks the back face's P/T and color, so the implementation
must read those from a face-aware data source, not from the `cards` row.

1. **Front face is a land. It is played as a land drop, not cast.** It has no mana
   cost and cannot be cast as a spell. It enters untapped (no enter-tapped text) and
   has no basic land types, so it cannot be found by "search for a basic land card" or
   by a subtype search (Forest/Island/...). It has no enters-the-battlefield trigger.
2. **Mana ability `{T}: Add {C}` (CR 605).** A mana ability: it does not use the
   stack, cannot be responded to, and resolves immediately. It produces exactly one
   colorless mana. It requires the land to be untapped. Lands have no summoning
   sickness, so it is usable the turn it enters. Once transformed, the back face has no
   mana ability and cannot produce mana.
3. **Activated ability `{5}, {T}, Pay 1 life: Create a 1/1 white and black Human
   Cleric creature token.`**
   - It is an activated ability, **not** a mana ability: it uses the stack, can be
     responded to, and can be activated any time the controller has priority on any
     turn (instant speed).
   - Costs paid at activation: `{5}` generic mana, tap Westvale Abbey (it must be
     untapped), **and pay 1 life**. Paying life is a cost, not damage: it cannot be
     prevented or redirected and does not trigger damage abilities. A player may pay
     life only if their life total is at least the amount, so this requires life ≥ 1;
     paying the last life can leave the player at 0 and lose the game as a state-based
     action before the ability resolves (the cost is still paid).
   - No targets. If the source leaves the battlefield after activation, the ability
     still resolves and the token is still created.
   - Token: a 1/1 **white and black** Human Cleric creature token. It has both colors
     (not a choice), the creature types Human and Cleric, and no abilities. It enters
     the battlefield under the ability's controller's control, is a token, and has
     summoning sickness unless something grants haste. It is a normal creature for all
     purposes (can be sacrificed to the second ability, blocks, dies, etc.).
4. **Activated ability `{5}, {T}, Sacrifice five creatures: Transform this land, then
   untap it.`**
   - An activated ability, not a mana ability; instant speed; uses the stack and can be
     countered.
   - Costs at activation: `{5}` generic mana, tap Westvale Abbey, and sacrifice
     **exactly five creatures you control**, all chosen as part of the cost. The five
     must be distinct creatures the activator controls at activation; tokens count. If
     the activator controls fewer than five creatures, the ability cannot be activated.
     The sacrifices are a cost: they cannot be responded to, ignore indestructible, and
     are not refunded if the ability is countered.
   - On resolution: if the source is still a front-face transforming double-faced
     permanent on the battlefield, transform it, then untap it. If the source has left
     the battlefield (e.g., it was also sacrificed because it was animated into a
     creature, or it was destroyed in response), the transform does nothing and there
     is nothing to untap; the ability still resolves and the costs remain paid.
   - **Transform (CR 701.28, 712).** Transform is not a zone change: the permanent
     keeps its identity, controller, counters (loyalty/+1/+1/etc.), attachments,
     tapped/untapped status and "under its controller's control since" history. It does
     not trigger enters-the-battlefield or leaves-the-battlefield abilities and does not
     cause "dies." It does produce a transform event for effects that care. The back
     face's characteristics (name, types, colors, P/T, abilities, color indicator) apply
     immediately.
   - **"Then untap it."** After transforming, untap the permanent. Because the tap was
     a cost, this normally leaves Ormendahl untapped. Transforming does not itself
     cause summoning sickness; the permanent's control history is unchanged, and the
     back face has haste anyway.
   - **Legend rule (CR 704.5j).** Ormendahl is legendary. If the controller controls
     another legendary permanent named Ormendahl, Profane Prince, the legend rule
     applies as a state-based action and that player chooses one to keep.
5. **Back-face static keywords, all rules-enforced.**
   - Flying (CR 702.9): can be blocked only by flying/reach and can block only
     flying/reach (unless it also has reach; it does not).
   - Lifelink (CR 702.15): damage it deals causes its controller to gain that much life
     simultaneously; it applies to combat and noncombat damage.
   - Indestructible (CR 702.12): it can't be destroyed by damage or "destroy" effects.
     It can still be sacrificed, exiled, bounced, or put into its owner's graveyard by a
     state-based action such as toughness ≤ 0 (for example from -1/-1 counters);
     indestructible does not prevent the toughness-0 SBA.
   - Haste (CR 702.10): it can attack and use `{T}` abilities immediately.
6. **No other choices.** The controller chooses which ability to activate, the five
   creatures to sacrifice, and the timing. There are no targets in any ability. The
   back face has no activated or triggered abilities.

### Edge cases

- Activate the token ability at 1 life: pay 1 → life 0; the player loses as a
  state-based action before the ability resolves, so no token is created (unless
  another effect keeps them alive).
- Activate the token ability with exactly 5 mana and an untapped Abbey: legal; the
  token is created on resolution.
- Activate the transform ability with exactly five creatures: legal; all five are
  sacrificed even if the ability is later countered.
- The five sacrificed creatures may include the Human Cleric tokens; they die and their
  dies triggers fire (and can resolve before the transform ability).
- Fewer than five creatures: cannot activate.
- Destroy the Abbey in response to the transform activation: the ability resolves,
  transform does nothing, nothing untaps; the five creatures are gone.
- Counter the transform ability: costs paid, no transform, no untap.
- Transform while the Abbey is animated into a creature: the transform ability's own
  `{T}` cost could be paid, and the animated Abbey could be one of the five sacrificed
  creatures; if it is, the source leaves before resolution, so the transform does
  nothing (and there is no permanent to untap). Model this instead of assuming the
  source is always present.
- A copy of the transform ability resolving after the permanent already transformed:
  the transform instruction operates on the current permanent; a transformed
  double-faced permanent can transform again, so the copy may flip it back. Verify the
  engine's transform semantics rather than hard-coding "front only."
- Transform does not cause the permanent to "enter"; enters triggers do not fire. It
  also does not "die" or leave.
- Counters and attachments on the front face carry over to the back face (e.g., a +1/+1
  counter on an animated Abbey, or an Equipment attached while animated).
- The back face is black, not colorless: color-based effects use black. The front face
  is colorless.
- The back face is a Demon creature, not a land: landwalk/land-type effects and
  "destroy target land" no longer apply; "destroy target creature" does.
- Two Westvale Abbeys can both transform; then the legend rule applies to the two
  Ormendahls. The player keeps one.
- A token copy of Westvale Abbey is a token with the front face only; it cannot
  transform (it is not a transforming double-faced card), so the transform instruction
  does nothing, though the token can still make mana and tokens if it has those
  abilities.
- If the card is returned to hand from the battlefield, it returns as the front-face
  land card with both front abilities again.
- If the card is in the graveyard or exile, it is a colorless land card (front face);
  effects that care about creature cards/black cards do not see Ormendahl there.
- The front face has no mana cost, so its mana value is 0; the back face's mana value is
  also 0 (it has no mana cost). Do not infer a cost from its P/T.
- Color identity is `B` for deck construction only; the front face is colorless in
  play.
- Indestructible Ormendahl with toughness reduced to 0 by -1/-1 counters is still put
  into the graveyard by the toughness-0 state-based action.
- Ormendahl at 1 loyalty? It has no loyalty; loyalty counters are not involved. Damage
  to it is normal creature damage.

### Shared primitives needed

- **[new]** double-faced/transform permanent model: front and back faces, per-zone
  characteristics, transform event, color indicator, and the same permanent identity
  across the flip.
- **[new]** face-aware catalog data for the back face's P/T and colors; the current
  `cards` row cannot supply them.
- **[partial]** mana abilities exist for fixed land sources (`fixed-mana` and the table
  land path); `{T}: Add {C}` can reuse them, but transformation must remove the mana
  ability from the back face.
- **[new]** activated ability with compound costs: `{5}` + `{T}` + pay 1 life, and
  `{5}` + `{T}` + sacrifice exactly five creatures, on the stack.
- **[new]** pay-life cost with a life-total gate and correct state-based loss.
- **[new]** token creation (1/1 white-and-black Human Cleric) shared by both seats.
- **[new]** rules-level enforcement of flying, lifelink, indestructible and haste on a
  transformed permanent.
- **[new]** legendary permanent / legend-rule state-based action.

---

## 805. Chaos Maw

- **scryfall_id:** `8094908b-1d3a-42df-bc27-8456fbb98e65`
- **Cost / CMC:** `{5}{R}{R}` / 7
- **Type line:** Creature — Hellion
- **Colors / identity:** red / `R`
- **P/T:** 6/6
- **Keywords:** none
- **Oracle text:**

> When this creature enters, it deals 3 damage to each other creature.

### Abilities, triggers, statics and choices

1. **Creature spell, enters the battlefield normally.** It resolves from the stack as a
   permanent; it has no entry replacement and no other static ability.
2. **Enters-the-battlefield trigger (CR 603.6a).** "When this creature enters, it deals
   3 damage to each other creature."
   - It is a triggered ability (not a replacement, not optional). It triggers once for
     this object's entry, from any entry path: cast, reanimation, blink, "put onto the
     battlefield," a token copy, etc.
   - It goes on the stack after the entry event completes, so players may respond
     (e.g., remove creatures, pump toughness, grant indestructible) before it resolves.
     If multiple permanents enter simultaneously, all their entry triggers are put on
     the stack and ordered APNAP, and each player orders their own.
   - The ability has no targets. It is not countered by hexproof, shroud or protection
     (those affect targeting; protection still applies to the damage itself, see
     below).
   - "Each other creature" means every creature on the battlefield controlled by any
     player, **excluding Chaos Maw itself**. It includes the controller's other
     creatures and all opponents' creatures.
3. **Resolution.** Chaos Maw deals 3 damage simultaneously to each creature in the set
   determined at resolution (all creatures other than the source). The set is not chosen
   at trigger time and is not targeted; creatures that entered after the trigger was put
   on the stack but before it resolves are included if they are creatures at resolution.
   Creatures that left, died, stopped being creatures, or gained protection from the
   source's quality are handled individually.
   - If Chaos Maw has left the battlefield before resolution, the trigger still
     resolves. "Other creature" is relative to the source; with the source no longer a
     creature on the battlefield, every creature on the battlefield is an "other
     creature" and is dealt 3. The ability does not fizzle merely because its source
     left.
   - Damage is dealt by Chaos Maw as the source. Source-based keywords apply: if Chaos
     Maw has deathtouch (from an effect), 3 damage is lethal anyway; if it has lifelink,
     its controller gains 3 life per creature dealt damage; if it has infect/wither, the
     damage becomes -1/-1 counters instead of marked damage. Protection from red (the
     source is red) prevents the damage to that creature. Damage prevention/replacement
     is applied per recipient.
   - Damage is marked on each creature simultaneously; then state-based actions are
     checked. Creatures with toughness ≤ damage marked (and no indestructible) are
     destroyed as a group; indestructible creatures keep the marked damage but are not
     destroyed. Damage triggers (enrage, "whenever a creature is dealt damage," etc.)
     trigger per creature and are put on the stack after the ability resolves, ordered
     APNAP.
   - The damage is not combat damage; it does not interact with combat damage
     assignment, trample, first strike or blockers.
4. **No choices, no targets, no modes.** The trigger is mandatory ("When," not "may").

### Edge cases

- Chaos Maw enters with other creatures on both sides: every other creature takes 3,
  including the controller's own creatures.
- An opponent responds by destroying a small creature: it is no longer there and takes
  no damage; the trigger still resolves for the rest.
- An opponent responds by granting a creature protection from red: that creature takes
  no damage.
- An opponent responds by pumping a creature's toughness above its marked damage: it
  survives.
- A creature with 3 or less toughness and no indestructible dies as a state-based
  action after the trigger resolves.
- A creature with indestructible and 3 toughness takes 3 marked damage and survives; if
  it loses indestructible before cleanup, the still-marked lethal damage can cause it to
  be destroyed at that later state-based check (implement marked damage correctly).
- Damage prevention (fog-style shield) prevents the damage per creature.
- -1/-1 counter sources (if Chaos Maw somehow has infect/wither) replace the marked
  damage; creatures with toughness reduced to 0 die.
- Two Chaos Maws enter simultaneously (e.g., mass reanimation): each triggers. Each
  trigger damages every creature other than its own source, so each Maw takes 3 from
  the other's trigger, and other creatures take 6 total. If one Maw dies from the first
  trigger, the second trigger (already on the stack) still resolves and hits all
  remaining creatures.
- Chaos Maw is blinked: it leaves and re-enters as a new object; the new entry triggers
  again.
- Chaos Maw enters and is destroyed in response: the trigger still resolves and damages
  all other creatures; Chaos Maw itself is gone and takes no part.
- Chaos Maw enters while it is the only creature: the trigger resolves and deals no
  damage (no other creatures).
- A creature enters after the trigger resolves: it is not damaged.
- Chaos Maw itself is never dealt damage by its own trigger, even if its toughness is
  reduced below 3 by an effect (it is excluded as "other").
- If the trigger is countered (e.g., Stifle), no damage is dealt.
- If Chaos Maw enters face down or as a copy with this ability, the trigger belongs to
  the permanent that entered and uses its current characteristics as the source.
- Lifelink on Chaos Maw: 3 life per creature actually dealt damage (not per point of
  prevented damage).
- The damage is dealt even if Chaos Maw is no longer red at resolution? The source's
  current characteristics determine protection interactions; use the source as it
  exists/tracks last-known information consistently.

### Shared primitives needed

- **[new]** enters-the-battlefield trigger with a non-targeted, board-wide effect.
- **[new]** "deal N damage to each other creature" resolver: source-relative exclusion,
  simultaneous per-recipient damage, prevention, protection, indestructible, and
  source keywords (lifelink/deathtouch/infect).
- **[partial]** combat damage exists in `Show.tsx`/`botEngine.ts`; there is no general
  spell/ability damage resolver for arbitrary sets or for noncombat damage to players
  and planeswalkers.
- **[new]** state-based-action loop for lethal damage, destruction and death triggers,
  shared by both seats.
- **[new]** simultaneous-entry trigger queue with APNAP ordering and source identity
  that survives the source leaving.

---

## 806. Jiang Yanggu, Wildcrafter

- **scryfall_id:** `651de9ad-c6e1-4ae3-8fa5-b694e1bfcd1d`
- **Cost / CMC:** `{2}{G}` / 3
- **Type line:** Legendary Planeswalker — Yanggu
- **Colors / identity:** green / `G`
- **Loyalty:** 3
- **Keywords:** none
- **Oracle text:**

> Each creature you control with a +1/+1 counter on it has "{T}: Add one mana of any color."
> −1: Put a +1/+1 counter on target creature.

### Abilities, triggers, statics and choices

1. **Planeswalker entry with loyalty counters (CR 306.5b).** As Jiang Yanggu enters the
   battlefield, it enters with loyalty counters equal to its printed loyalty, 3. This is
   an entry replacement, not a triggered ability. Effects that add counters on entry or
   double counters apply. It is a **legendary** planeswalker, so the legend rule is a
   state-based action.
2. **Static ability — continuous ability granting (CR 604, layer 6).** "Each creature
   you control with a +1/+1 counter on it has '{T}: Add one mana of any color.'"
   - The condition is evaluated continuously: a creature is affected only while it is
     both (a) a creature controlled by Jiang Yanggu's controller and (b) has at least
     one +1/+1 counter on it. Gaining or losing the last counter adds or removes the
     granted ability immediately. Losing control of the creature or of Jiang Yanggu
     removes it immediately.
   - The granted ability is the creature's own activated **mana ability**: no target,
     adds mana, does not use the stack, cannot be responded to or countered, and
     resolves immediately. It taps the creature as its cost (`{T}`).
   - **Summoning sickness applies.** A creature's activated ability with `{T}` in its
     cost cannot be activated unless that creature has been under its controller's
     control continuously since that player's most recent turn began or has haste
     (CR 302.6). This is true even though the ability was granted; a summoning-sick
     creature with a +1/+1 counter cannot use it.
   - **"Add one mana of any color."** On activation the player chooses one of the five
     colors (white, blue, black, red, green) and adds one mana of that color. It cannot
     produce colorless mana. The choice is made on activation; unused mana empties at
     the end of the current step/phase. Multiple activations (one per untapped
     qualifying creature) each choose independently.
   - Multiple +1/+1 counters do not multiply the ability; one ability per creature.
   - The ability is added in layer 6, so it can be affected by ability-removing effects
     and by timestamp/order relative to other layer-6 effects; it is not a printed
     ability of the creature and does not survive if Jiang Yanggu leaves the battlefield.
   - The condition uses a **+1/+1 counter** specifically; loyalty counters, -1/-1
     counters, charge counters or poison counters do not satisfy it. A +1/+1 and a
     -1/-1 counter annihilate as a state-based action, which can remove the condition.
3. **Loyalty ability `−1: Put a +1/+1 counter on target creature.`**
   - It is a loyalty ability (CR 606). It can be activated only during the controller's
     main phase, when the stack is empty, on the controller's turn ("any time you could
     cast a sorcery"), and only if **none of that permanent's loyalty abilities have
     been activated that turn** (one loyalty ability per planeswalker per turn, not one
     per ability). It cannot be activated in response to a spell or on an opponent's
     turn.
   - Cost: remove one loyalty counter from Jiang Yanggu (the `−1`). It can be activated
     only while Jiang has at least 1 loyalty; a planeswalker with 0 loyalty is put into
     its owner's graveyard by a state-based action before it could be activated.
   - Target: **target creature**, controlled by any player (including Jiang's
     controller, an opponent, or a third player). Chosen at activation. The target is
     subject to normal targeting restrictions (hexproof, shroud, protection from
     green, etc.); a creature with protection from green cannot be targeted by this
     green planeswalker's ability.
   - On resolution: put one +1/+1 counter on the target if it is still a legal target.
     If the target left the battlefield or stopped being a creature, the ability fails
     to resolve (loyalty cost already paid). The counter is a typed +1/+1 counter; it
     annihilates with -1/-1 counters and is affected by counter-doubling replacements.
   - If the target is a creature the controller controls, it immediately qualifies for
     the static ability (if it did not already), gaining the granted mana ability.
4. **Planeswalker combat/removal rules.** Damage dealt to Jiang Yanggu removes that many
   loyalty counters; when loyalty reaches 0, it is put into its owner's graveyard as a
   state-based action. It is not a creature and cannot attack or block (unless another
   effect animates it). It cannot be targeted by "destroy target creature" (it is not a
   creature), but can be attacked and damaged as a planeswalker.
5. **No other choices.** The static ability has the mana-color choice on each
   activation. The `−1` has the target choice. No modes, no X.

### Edge cases

- A summoning-sick creature with a +1/+1 counter cannot use the granted `{T}` mana
  ability; once it has been controlled since the turn began (or gains haste), it can.
- A creature gains a +1/+1 counter at instant speed during combat: it immediately gains
  the granted ability (subject to summoning sickness).
- A creature loses its last +1/+1 counter (e.g., -1/-1 annihilation): it immediately
  loses the granted ability; any mana already produced stays in the pool.
- Jiang Yanggu leaves the battlefield: all granted abilities vanish immediately; mana
  already produced stays.
- `−1` targeting an opponent's creature: legal; the counter is placed there, but the
  creature does not gain Jiang's granted ability (it is not controlled by Jiang's
  controller).
- `−1` targeting a creature that then leaves: the ability fizzles; the loyalty counter
  is still removed.
- `−1` targeting a creature with protection from green: illegal target.
- `−1` targeting an opponent's creature with hexproof: illegal (Jiang's controller is
  not that creature's controller).
- Activating `−1` with Jiang at 1 loyalty: legal; Jiang drops to 0 and is put into the
  graveyard as a state-based action after the ability is activated (the ability is
  already on the stack and still resolves, even though its source is gone).
- Activating a loyalty ability with a nonempty stack, outside the main phase, or on an
  opponent's turn: illegal.
- Activating two loyalty abilities of the same Jiang in one turn: illegal (only one
  total). Two different planeswalkers can each be activated.
- Proliferate adds a loyalty counter, enabling another `−1` on a later turn (and
  potentially the same turn only if timing still permits one activation).
- The `−1` counter on a creature with an existing +1/+1 counter: counters accumulate;
  the static condition remains true.
- A counter-doubling replacement on the `−1`: two +1/+1 counters are placed; the
  creature still has the granted ability.
- A creature with "can't have counters put on it": the `−1` resolves but no counter is
  placed.
- Jiang animated into a creature and given +1/+1 counters could qualify for its own
  static ability if it is a creature you control with a +1/+1 counter; loyalty counters
  alone do not qualify.
- The granted ability is a mana ability, so it cannot be countered and does not use the
  stack; it can be activated while paying for a spell or ability.
- Mana of the chosen color empties at end of step/phase; the choice is not restricted.
- If a "lose all abilities" effect applies to the creature, layer/timestamp ordering
  decides whether the granted ability is removed; do not hard-code it as permanent.

### Shared primitives needed

- **[new]** planeswalker permanent model: loyalty counters, enters-with-loyalty
  replacement, loyalty-ability timing (sorcery speed, one per turn per planeswalker),
  damage-to-loyalty and the 0-loyalty state-based action.
- **[new]** continuous ability-granting static effect conditioned on a **typed**
  +1/+1 counter, in layer 6, with dynamic add/remove as counters and control change.
- **[new]** typed counter store for +1/+1/-1/-1/loyalty/charge, replacing the single
  numeric `counters` field.
- **[new]** granted mana ability "{T}: Add one mana of any color" with a per-activation
  color choice and the summoning-sickness gate on the creature.
- **[partial]** `canActivateTapAbility`, `hasSummoningSickness`, `cardHasKeyword` exist;
  they must be applied to granted abilities and to both seats, not just heuristics.
- **[new]** general targeting of any creature (any controller) with hexproof/shroud/
  protection checks; `getTargetingSpec` targets permanents only and lacks these gates.
- **[new]** counter placement with replacement effects and +1/+1 vs -1/-1 annihilation.

---

## 807. Faerie Guidemother // Gift of the Fae

- **scryfall_id:** `e8bbece8-9620-44d9-b991-350fe952538a`
- **Cost / CMC:** `{W}` (creature face) // `{1}{W}` (adventure face) / CMC 1 as stored
  for the front face
- **Type line:** Creature — Faerie // Sorcery — Adventure
- **Colors / identity:** white / `W`
- **P/T:** 1/1 (front face)
- **Keywords:** Flying
- **Oracle text (catalog, both faces merged with `—`):**

> Flying
> —
> Target creature gets +2/+1 and gains flying until end of turn. (Then exile this card. You may cast the creature later from exile.)

### Abilities, triggers, statics and choices

**Adventure card model first.** This is a double-faced card with an Adventure: the front
face is the creature **Faerie Guidemother** and the other face is the Adventure spell
**Gift of the Fae**. Both faces live on one card. In the hand, its owner may cast either
face (paying that face's cost): the creature face for `{W}`, or the Adventure face for
`{1}{W}`. In every zone except the stack, the card has only the front face's
characteristics (a white 1/1 Faerie creature card with flying and mana value 1). On the
stack, an Adventure spell has the Adventure face's characteristics (a white Sorcery —
Adventure with mana value 2). The catalog's merged `mana_cost`/`type_line`/`oracle_text`
do not by themselves give the per-face costs or the face-aware mana value; a face-aware
card model is required (see the catalog gap above).

1. **Creature face — Faerie Guidemother.** A `{W}` 1/1 white Faerie creature with
   flying. Cast at sorcery timing (creature spells normally), resolves onto the
   battlefield as a normal creature.
2. **Flying (CR 702.9).** Rules-level evasion: it can be blocked only by creatures with
   flying or reach and can block only flying/reach.
3. **Adventure face — Gift of the Fae.** A `{1}{W}` white Sorcery — Adventure.
   - It is cast from the owner's hand at **sorcery timing** (unless an effect grants
     flash). It goes on the stack as a Sorcery — Adventure spell with mana value 2.
   - It targets **target creature** (any player's creature; any creature on the
     battlefield). Target chosen at cast; it can be the controller's own creature or an
     opponent's creature.
   - On resolution: the target gets **+2/+1 and gains flying until end of turn**. The
     +2/+1 is a layer-7c continuous modification; flying is a layer-6 ability grant. Both
     end during cleanup. Multiple instances stack. If the target is no longer a legal
     target (left the battlefield, stopped being a creature, gained protection from
     white, gained hexproof/shroud relative to the caster), the spell fails to resolve
     and its effect does not happen.
   - The +2/+1 can matter for state-based actions: it can save a creature from lethal
     marked damage or raise a low toughness; it can also enable lethal combat damage.
   - The flying grant can be removed by later effects; it is not a counter.
4. **Adventure resolution and exile (CR 715).** When the Adventure spell **resolves**,
   instead of being put into its owner's graveyard, the card is **exiled**. The player
   may then cast the creature face from exile later by paying its creature cost `{W}`.
   - This is a special replacement on a resolving Adventure spell, not a general
     "exile instead of graveyard" rule. If the Adventure spell is **countered** or fails
     to resolve (all targets illegal), it goes to its owner's graveyard and is **not**
     exiled; there is no cast-from-exile permission.
   - The cast-from-exile permission belongs to that specific exiled card (the adventure
     resolution). It does not apply to the card if it was exiled by some other effect,
     and it does not apply while the card is in the graveyard or hand.
   - Casting the creature face from exile follows normal casting rules for a creature
     spell (sorcery timing normally, unless an effect grants flash); the creature face's
     cost `{W}` is paid normally. Once cast, the card is a creature spell; if it resolves
     it becomes a creature permanent, and if it is countered or later dies it goes to its
     owner's graveyard (not back to exile). It cannot be recast as the Adventure from the
     graveyard.
   - If the card leaves exile by another effect (e.g., returned to hand), it is no
     longer the adventure-exiled card; if it later returns to hand, both faces are
     available again from hand.
   - The exiled Adventure card is visible to its owner (it is that player's card); the
     cast permission is tied to the card, and only its owner may use it (a player cannot
     cast another player's exiled Adventure card merely because it was exiled).
5. **Zone/face characteristics.**
   - In hand, graveyard, library and exile, the card is the front face: a white 1/1
     Faerie creature card with flying, mana value 1. It is **not** a sorcery card in
     those zones, even though it can be cast as the Adventure from hand.
   - On the battlefield it is always the creature face (an Adventure card does not
     transform); it has no Adventure ability while on the battlefield, and the Adventure
     cannot be cast from the battlefield.
   - On the stack as the Adventure it is a Sorcery — Adventure with mana value 2; on the
     stack as the creature it is a creature spell with mana value 1. Effects that check
     mana value or card type use the face currently on the stack.
   - A token copy of Faerie Guidemother is a token with the front face only and no
     Adventure card to cast; do not give token copies a cast-from-exile adventure.
6. **Choices.** Which face to cast from hand; the Adventure's target (any creature); the
   timing of the later creature cast from exile. No modes, no X.

### Edge cases

- Cast Gift of the Fae and the target dies in response: the spell's only target is
  illegal, so it does not resolve; the card goes to the graveyard, not exile, and cannot
  be cast from exile.
- Gift of the Fae is countered: graveyard, no exile, no later creature cast.
- Gift of the Fae resolves: the card is exiled; the owner may cast Faerie Guidemother
  from exile for `{W}` later (same turn or a later turn), at creature timing.
- The +2/+1 and flying are applied before the card is exiled; the target keeps them
  until end of turn even after the card leaves the stack.
- Target an opponent's creature with Gift: legal; that creature gets +2/+1 and flying.
- Target a creature with protection from white: illegal target.
- Target a creature with hexproof/shroud if the caster does not control it: illegal.
- The creature face cast from exile is countered: it goes to the graveyard; the card is
  no longer in exile and cannot be cast as the Adventure.
- The creature face cast from exile resolves and later dies: graveyard; no Adventure
  recast.
- The Adventure is cast, exiled, then the creature is cast and returned to hand: the
  card is back in hand and both faces are castable again.
- The Adventure is cast and the card is exiled by the Adventure, then an effect exiles
  it from exile (e.g., "exile target card from exile"): the permission is lost with the
  card; if it later returns to hand, both faces are available.
- If the Adventure is copied, the copy is not a card; it resolves and ceases to exist;
  only the original card can be exiled by its own resolution and cast later.
- The card is exiled by some other effect while in hand/graveyard (not the Adventure):
  it cannot be cast as the creature from exile on the strength of the Adventure.
- A "cast from graveyard" effect that can cast sorcery cards cannot cast this card's
  Adventure from the graveyard because in the graveyard the card is a creature card
  (front face).
- A "cast from exile" effect on the exiled Adventure card: the Adventure permission
  already allows the creature face; other effects may add options, but the base
  permission is only the creature face.
- The creature face's flying is static and does not expire; the granted flying from the
  Adventure expires at cleanup.
- If the same creature is targeted by Gift twice (e.g., two copies), it gets +4/+2 and
  flying (redundant) until end of turn.
- The +2/+1 does not remove -1/-1 counters; it applies on top of counters. A 1/1 with a
  -1/-1 counter (0/0, would die as an SBA) cannot be targeted while it is already 0
  toughness; if the boost is applied before the SBA (it cannot be, because the creature
  dies first), timing matters; resolve SBA before targeting.
- If an effect changes the creature's base P/T, apply layers: base-setting (7b) then the
  +2/+1 (7c).
- Mana value checks: the Adventure on the stack is mana value 2, the creature is 1, and
  the card in the graveyard/hand is 1.
- Color identity is `W` for deck construction in both faces.

### Shared primitives needed

- **[new]** Adventure card model: two faces on one card, per-face costs/types/mana
  values, zone-dependent characteristics, castable either face from hand, and
  front-face-only on the battlefield.
- **[new]** "exile this card instead of putting it into the graveyard as the Adventure
  resolves" plus a card-instance cast-from-exile permission (and loss of the permission
  if the card leaves exile or is countered/fizzles).
- **[new]** temporary +N/+M and keyword grant until end of turn (layers 6/7c) with
  cleanup, shared by both seats.
- **[new]** general target-any-creature pump with protection/hexproof/shroud checks.
- **[partial]** `cardHasKeyword` detects flying; flying must be rules-enforced in the
  shared combat resolver.
- **[new]** face-aware card/type/mana-value model in the shared card pipeline; the local
  catalog row alone is insufficient.

---

## 808. Wildfire Howl

- **scryfall_id:** `7392d397-9836-4df2-944d-c930c9566811`
- **Cost / CMC:** `{1}{R}{R}` / 3
- **Type line:** Sorcery
- **Colors / identity:** red / `R`
- **Keywords:** Gift
- **Oracle text:**

> Gift a card (You may promise an opponent a gift as you cast this spell. If you do, they draw a card before its other effects.)
> Wildfire Howl deals 2 damage to each creature. If the gift was promised, instead Wildfire Howl deals 1 damage to any target and 2 damage to each creature.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Cast only during the controller's main phase, on
   their turn, with an empty stack (unless an effect grants flash). It goes on the
   stack and can be countered.
2. **Gift keyword.** "Gift a card" is an optional additional casting
   choice, not a mana cost and not a resource cost.
   - **As part of casting**, the caster chooses whether to promise a gift, and if so
     chooses **one opponent** to receive it. "An opponent" cannot be the caster; in a
     two-player game it is the only opponent, in multiplayer any one opponent. If there
     is no opponent, the gift cannot be promised.
   - The choice is locked at cast. If the gift is promised, the spell has the alternate
     effect below; if not, the base effect applies.
   - **On resolution, before its other effects**, the chosen opponent draws a card. The
     draw happens only if the spell actually resolves; a countered spell or a spell
     that fails to resolve gives no gift and no draw.
   - The draw is a normal card draw: it triggers "whenever an opponent draws a card"
     and other draw triggers (those triggers go on the stack after the spell finishes
     resolving). If the chosen opponent's library is empty and they would draw, that
     player loses the game; handle the draw event and the loss correctly.
   - If the chosen opponent has left the game before resolution, the draw cannot be
     given; the spell still resolves and the promised alternate mode still applies.
   - The gift is not "paying" anything, so effects that prevent paying costs do not
     stop it. It is an optional additional-cost-like choice, so effects that forbid
     "additional costs" or "promising gifts" can stop it (verify wording).
3. **Base effect (gift not promised): "Wildfire Howl deals 2 damage to each creature."**
   - No targets and no modes. It deals 2 damage simultaneously to **each creature on
     the battlefield**, controlled by any player, including the caster's own creatures.
     It does not hit players, planeswalkers or battles (they are not creatures).
   - Damage is dealt by the spell as the source; protection from red prevents the damage
     per creature, prevention/replacement applies, and indestructible creatures take
     the marked damage but are not destroyed. State-based actions are checked after the
     spell finishes resolving; creatures with toughness ≤ 2 (and no indestructible) die.
4. **Alternate effect (gift promised): "instead Wildfire Howl deals 1 damage to any
   target and 2 damage to each creature."**
   - **"Instead" replaces the whole base effect.** The spell now has a target: "any
     target" (a creature, player, planeswalker, or battle; CR 115.4). Because the mode
     is known at cast, the target is chosen at cast time. The spell is a targeted spell
     and can be affected by targeting restrictions (hexproof, shroud, protection from
     red on a creature/player, "can't be targeted," etc.) and by "counter target spell
     that targets ..." effects.
   - "Any target" includes the caster and any player, so there is normally always at
     least one legal target; if every possible target is illegal, the spell cannot be
     cast with the gift (the caster could cast it without the gift instead, at base
     mode, with no targets).
   - On resolution, the spell deals **1 damage to the target and 2 damage to each
     creature**, simultaneously. If the target is itself a creature, it is also one of
     "each creature," so it receives **both** instructions: 1 + 2 = **3 damage total**.
     Other creatures receive 2. If the target is a player, the player loses 1 life (as
     damage), planeswalker loses 1 loyalty, battle loses 1 defense; each creature still
     takes 2.
   - Damage to a player is damage (life loss from damage), not "loses life": it can be
     prevented by damage prevention and interacts with protection from red (a player
     with protection from red cannot be targeted or damaged by this red spell).
   - All damage is dealt in one resolution; state-based actions are checked afterward.
   - If the target becomes illegal on resolution (left the battlefield, gained
     protection, etc.) and it is the spell's only target, the spell fails to resolve:
     **no gift draw and no damage**. If the spell somehow has other legal targets, it
     resolves and affects the legal ones (here there is one target).
5. **Order within resolution with the gift.** The chosen opponent draws **first**, then
   the damage is dealt. The draw is not a triggered ability and cannot be responded to
   during resolution; any triggers it causes wait until the spell finishes resolving.
6. **Choices.** Whether to promise the gift; which opponent (if promised); the "any
   target" (if promised); nothing else. No X, no modes beyond the gift's instead
   clause.

### Edge cases

- Gift not promised: every creature takes 2; the spell has no targets and cannot be
  countered by a target-specific counter; no card is drawn.
- Gift promised, target a creature: that creature takes 1 (target) + 2 (each creature)
  = 3; every other creature takes 2.
- Gift promised, target a player: that player takes 1 damage; every creature takes 2.
- Gift promised, target a planeswalker: it loses 1 loyalty; every creature takes 2.
- Gift promised, target a battle: it loses 1 defense; every creature takes 2.
- Gift promised, the chosen opponent's library is empty: they lose to the draw; resolve
  the loss correctly (the game may end before or with the damage, but the draw event
  happened first).
- Gift promised, the chosen opponent has left the game: no draw, alternate mode still
  applies.
- Gift promised, target dies/leaves in response: the only target is illegal → no draw,
  no damage.
- Gift promised, target gains protection from red in response: illegal target → no
  draw, no damage.
- Gift promised, all creatures have protection from red: the 2-to-each is prevented,
  but the 1 to a legal player target still applies.
- Gift promised, target a creature with indestructible: it takes 3 marked damage and
  survives; other creatures take 2.
- Gift promised, target a 2-toughness creature: 1 + 2 = 3 is lethal (unless
  indestructible/prevented).
- Gift not promised, a creature with 2 toughness dies; a 3-toughness creature survives
  with 2 marked damage.
- If the spell is countered, no gift draw and no damage.
- If the gift draw is replaced or prevented ("if you would draw, instead ..."), the
  alternate mode still applies; the gift was promised.
- If the gift is promised but the spell's target is the caster, the caster takes 1
  damage; the opponent still drew.
- Copying the spell: a copy is not cast, so it does not pay costs; the rules for
  copying a spell's casting choices (including whether a gift was promised and the
  chosen opponent/mode) must be verified and implemented consistently rather than
  assumed. Whatever the engine decides, both seats must use the same rule.
- If "can't cast spells" or "can't cast sorceries" applies, the spell cannot be cast.
- If an effect forbids promising gifts or paying additional costs, the caster must cast
  it without the gift (base mode).
- The damage is not combat damage; it does not interact with blockers, trample or
  first strike.
- Lifelink/deathtouch on the source? The spell is the source; unless an effect grants
  those to the spell, they do not apply.
- The spell does not target in base mode, so hexproof/shroud on creatures does not stop
  the 2-to-each; only protection/prevention reduces that damage.
- If a creature has "prevent all damage that would be dealt to it," the 2 (and the 1 if
  targeted) is prevented.

### Shared primitives needed

- **[new]** Gift keyword: optional promise made at cast to one opponent, chosen
  opponent stored on the spell, draw-before-other-effects on resolution, and selection
  of the "instead" mode.
- **[new]** mode/target coupling: a spell that has no target in one mode and an "any
  target" in the other, with the target chosen at cast only when that mode applies.
- **[new]** "any target" targeting (creature, player, planeswalker, battle) with
  protection/hexproof/shroud and legal-target checks; `getTargetingSpec` supports
  permanents only.
- **[new]** combined damage effect: 1 to any target plus 2 to each creature, simultaneous
  and per-recipient, with the targeted creature hit by both instructions.
- **[partial]** combat damage exists in `Show.tsx`/`botEngine.ts`; a general source-based
  damage-to-any-recipient resolver for spells is missing.
- **[new]** draw effect for an opponent with empty-library loss and replacement handling.
- **[new]** state-based-action loop for lethal damage and player loss.

---

## 809. Slayer's Plate

- **scryfall_id:** `c0810651-0301-46d4-b9d7-c2283ef4031a`
- **Cost / CMC:** `{3}` / 3
- **Type line:** Artifact — Equipment
- **Colors / identity:** colorless / colorless
- **Keywords:** Equip
- **Oracle text:**

> Equipped creature gets +4/+2.
> Whenever equipped creature dies, if it was a Human, create a 1/1 white Spirit creature token with flying.
> Equip {3}

### Abilities, triggers, statics and choices

1. **Artifact — Equipment permanent.** It is cast for `{3}` as an artifact spell and
   enters the battlefield. It has no enters-the-battlefield trigger. It is colorless.
2. **Static ability — equipped creature gets +4/+2.** A continuous effect in layer 7c
   that applies only while Slayer's Plate is attached to a creature. It is not a
   counter and does not use the stack.
   - If the Equipment is unattached, or attached to a permanent that is not a creature,
     the bonus does not apply. If the attached creature stops being a creature, the
     Equipment becomes unattached (state-based action for an Equipment attached to a
     noncreature permanent) and the bonus ends.
   - The bonus applies on top of base power/toughness and counters, after base-setting
     effects (layer 7b). Multiple Slayer's Plates each add +4/+2.
   - Lethal-damage and toughness-0 state-based actions use the modified P/T.
3. **Equip `{3}` (CR 702.6).** "Equip `{3}`" is an activated ability of the Equipment:
   "`{3}`: Attach this Equipment to target creature you control. Activate only as a
   sorcery."
   - **Timing:** only during the controller's main phase, on their turn, with an empty
     stack. It cannot be activated in response to a spell or during combat (except
     during a main phase before/after combat).
   - **Cost:** `{3}` mana, paid at activation. No `{T}` and no life. The Equipment
     does not need to be untapped (tapping is irrelevant to equip) and summoning
     sickness does not apply to the Equipment.
   - **Target:** target creature **you control**. It cannot target an opponent's
     creature. The target is chosen at activation; if it is illegal on resolution, the
     equip does nothing and the mana is still spent. You may equip to a creature the
     Equipment is already attached to (legal, no-op, cost paid), and you may move it
     from one of your creatures to another.
   - Attaching via equip does not target the Equipment; it targets the creature. If the
     creature has protection from artifacts or "can't be equipped," it is an illegal
     target (protection from artifacts prevents being equipped by an artifact
     permanent). If a creature gains protection from artifacts while already equipped,
     the Equipment becomes unattached as a state-based action; verify the exact
     unattach rule and implement it once for all Equipment.
   - If the Equipment is also a creature (animated), it can be a target only if it is a
     creature you control, but it cannot attach to itself; the engine must reject
     self-attachment.
4. **Triggered ability — "Whenever equipped creature dies, if it was a Human, create a
   1/1 white Spirit creature token with flying."**
   - **Event:** the creature Slayer's Plate is attached to is put into its owner's
     graveyard from the battlefield ("dies"). It does not trigger for exile, bounce,
     tuck, or a commander moving to the command zone instead of the graveyard. It does
     trigger for a token creature dying (tokens do die).
   - **"Equipped creature" is evaluated at the moment of death.** If the Equipment was
     moved off the creature, or was already unattached, before it died, no trigger. If
     the Equipment and the equipped creature die simultaneously (e.g., a mass destroy),
     the creature was equipped at the time of the event, so the trigger fires even though
     the Equipment is also gone.
   - **Intervening-if: "if it was a Human" (CR 603.4).** Checked when the trigger would
     be put on the stack and again on resolution, using the dead creature's last known
     information from the battlefield. The creature must have had the Human creature
     type at death. Changeling (all creature types) counts as Human. A creature that
     was not a Human does not trigger, even if its graveyard card text or another face
     says Human. Type-changing effects that ended as it left use last known
     information.
   - **Controller:** the triggered ability is controlled by the player who controlled
     Slayer's Plate when it triggered, not necessarily the controller of the dead
     creature (possible if the equipped creature changed controllers while the Equipment
     stayed with its controller). That player creates the token.
   - **Effect:** create one 1/1 **white Spirit** creature token with **flying**,
     under the trigger controller's control. Token creation replacements (e.g., "create
     twice as many tokens") apply. The token enters the battlefield, is a creature, and
     has summoning sickness unless something grants haste.
   - If the trigger is countered, no token. If Slayer's Plate left the battlefield after
     the trigger was put on the stack, the trigger still resolves and creates the token;
     the source need not be present.
5. **No other choices.** The only choices are the equip target/timing and the equip
   decisions; the trigger is mandatory once its conditions are met.

### Edge cases

- Equipped creature is a Human and dies: create the Spirit token.
- Equipped creature is not a Human (Elf, Spirit, Zombie, etc.): no trigger.
- Equipped creature is a changeling (all creature types, including Human): trigger.
- Equipped creature is a Human token: it dies, trigger, Spirit token created.
- Equipped creature is a Human but is exiled instead of dying (replacement): no dies
  event, no trigger.
- Equipped creature is a Human commander moved to the command zone instead of the
  graveyard: no dies event, no trigger.
- Slayer's Plate is moved off the creature before it dies (another equip, or the
  creature gains protection from artifacts): not equipped at death, no trigger.
- Slayer's Plate leaves the battlefield before the creature dies: no trigger.
- Slayer's Plate leaves after the creature dies but before the trigger resolves: the
  trigger still resolves and creates the token.
- Slayer's Plate and the equipped Human die simultaneously: the trigger fires (equipped
  at the event) and creates the token.
- The equipped creature dies from -1/-1 counters / toughness 0: still dies, trigger if
  Human.
- The equipped creature is sacrificed: it dies, trigger if Human.
- Two Slayer's Plates attached to the same Human: each triggers separately, creating
  two Spirits.
- The equipped creature's controller differs from the Equipment's controller: the
  Equipment's controller controls the trigger and gets the Spirit.
- Equip at sorcery timing only; it cannot be activated in response to removal or during
  combat damage.
- Equip target leaves in response: the ability resolves, nothing is attached, mana
  spent.
- Equip to the same creature: legal no-op, mana spent.
- Equip to an opponent's creature: illegal target (must control it).
- Equip to a creature with protection from artifacts: illegal target; if already
  equipped and it gains protection, it becomes unattached.
- Equip to a noncreature permanent (e.g., an animated artifact that stopped being a
  creature): illegal.
- Animated Slayer's Plate trying to equip itself: illegal (an object cannot be attached
  to itself).
- The +4/+2 can make a creature survive damage it otherwise would not, or can be lethal
  in combat; use modified P/T for state-based actions.
- A "base power and toughness" setting effect (layer 7b) is applied before the +4/+2
  (layer 7c); do not simply add to the printed value if a layer-7b effect exists.
- If the equipped creature has infect/deathtouch/lifelink, the +4/+2 modifies its
  power/toughness; combat damage and keywords still use the modified values.
- If the token creation is replaced/prevented, no token; the trigger still resolved.
- The Spirit token is white and has flying; it is not a Human.

### Shared primitives needed

- **[partial]** `resources/js/lib/cardRules/equipment.ts` prices Equip and models only
  "Equipped creature has <keyword>" grants (haste/shroud/hexproof) plus equip timing
  and target checks. It explicitly does not model +N/+M, dies triggers,
  protection/ward, or control changes while attached.
- **[new]** continuous +4/+2 stat modification in layer 7c while attached, using the
  shared layer/P-T model.
- **[new]** equipment attachment state (attachedTo) with attach/move/unattach rules,
  self-attachment rejection, noncreature-detach state-based action, and
  protection/ward/control-change handling.
- **[new]** "dies" event with last-known-information type check (Human) as an
  intervening-if, controlled by the source's controller.
- **[new]** token creation (1/1 white Spirit with flying) shared by both seats.
- **[partial]** `isEquipment`, `isTokenCard`, `cardHasKeyword` classifiers exist;
  rules-level enforcement is missing.
- **[new]** equip timing (sorcery-speed activated ability) wired into the shared
  activated-ability stack.

---

## 810. Oracle of Bones

- **scryfall_id:** `ddb1931e-c282-47a7-9382-608de6ec8efa`
- **Cost / CMC:** `{2}{R}{R}` / 4
- **Type line:** Creature — Minotaur Shaman
- **Colors / identity:** red / `R`
- **P/T:** 3/1
- **Keywords:** Haste, Tribute
- **Oracle text:**

> Haste
> Tribute 2 (As this creature enters, an opponent of your choice may put two +1/+1 counters on it.)
> When this creature enters, if tribute wasn't paid, you may cast an instant or sorcery spell from your hand without paying its mana cost.

### Abilities, triggers, statics and choices

1. **Haste (CR 702.10).** Oracle of Bones can attack and use `{T}` abilities
   immediately, regardless of how long it has been under its controller's control.
2. **Tribute 2 is a replacement effect on entering, not a trigger.**
   - "Tribute 2" means: "As this creature enters, an opponent of your choice may put
     two +1/+1 counters on it." The choice of **which opponent** is made by the
     controller of the entering creature (the controller chooses an opponent; in a
     two-player game, the only opponent; in multiplayer, any one opponent). That chosen
     opponent then chooses whether to put the two +1/+1 counters on it.
   - The opponent's decision is made **as the creature enters**, before any
     enters-the-battlefield abilities are put on the stack. If the counters are put,
     "tribute was paid"; if the opponent declines, "tribute wasn't paid." The
     counters, if paid, are on the creature from the moment it is on the battlefield,
     so it is a 5/3 (3/1 plus two +1/+1 counters) as it enters.
   - The counters are typed +1/+1 counters. Counter-doubling or "enters with an
     additional counter" replacements apply; as long as the tribute counters are
     actually put, tribute is paid.
   - If a replacement effect prevents putting counters on the creature, tribute is not
     paid (the counters were not put) — verify this against the engine's counter
     replacement semantics and apply it consistently for both seats.
   - Tribute applies from every entry path: cast, reanimation, blink, "put onto the
     battlefield," token copy. The controller of the entering permanent chooses the
     opponent each time.
   - The chosen opponent may pay the tribute even if it is disadvantageous; the choice
     is theirs, not the controller's. The controller cannot force or forbid the choice.
3. **Enters-the-battlefield trigger: "When this creature enters, if tribute wasn't
   paid, you may cast an instant or sorcery spell from your hand without paying its
   mana cost."**
   - It is a triggered ability with an **intervening-if** condition ("if tribute wasn't
     paid"), checked when it would trigger and again on resolution. If tribute was paid,
     the trigger does not go on the stack at all. If tribute wasn't paid, it triggers.
   - Trigger controller: the player who controlled the creature when it entered (and
     thus when it triggered). The trigger resolves even if Oracle of Bones has left the
     battlefield; it does not need the source.
   - On resolution, the controller **may** cast one instant or sorcery spell from their
     hand. The "may" is genuine: they can decline, and nothing else happens.
   - **Cast-during-resolution:** the spell is cast while the trigger is resolving. It is
     put on the stack above the trigger and resolves after the trigger finishes
     resolving. Normal timing restrictions for the spell's type are ignored by this
     permission (a sorcery can be cast even outside the main phase/with a nonempty
     stack), but other restrictions still apply (e.g., "can't cast spells this turn,"
     "can't cast instant or sorcery spells," no legal targets, mandatory additional
     costs). This is the same class of permission as cascade.
   - **"Without paying its mana cost"** is an alternative cost of `{0}`: the mana cost
     is not paid, but additional costs (mandatory or optional) still apply. X in the
     spell's cost is 0; the controller does not get to pay extra for X. Alternative
     costs are not combined with it.
   - The card must be an **instant or sorcery card** in hand at resolution. Creature,
     land, artifact, enchantment and planeswalker cards are not castable this way. For
     an Adventure card in hand, its characteristics are the front face (a creature
     card), so it is not an instant/sorcery card and cannot be cast through this
     trigger; a split card with an instant/sorcery half is an instant/sorcery card and
     can be cast (choose a half) if the engine's split-card model supports it.
   - Targets and modes are chosen when the spell is cast; the spell must have at least
     one legal target if it requires targets. If no instant/sorcery card in hand can be
     legally cast, the controller simply declines or cannot cast.
   - If the spell is countered, it goes to the graveyard; the trigger has already
     resolved. The spell's cast triggers "whenever you cast a spell" and go on the stack
     after the trigger finishes resolving.
   - If tribute wasn't paid but the controller has no instant or sorcery in hand at
     resolution, nothing happens.
4. **No other choices.** The controller chooses whether to cast and which card; the
   chosen opponent chooses tribute; the controller chooses which opponent receives the
   tribute choice. No X, no modes.

### Edge cases

- Opponent pays tribute: Oracle of Bones enters as a 5/3 hasty creature; the enters
  trigger does not fire; no free spell.
- Opponent declines tribute: it enters as a 3/1 hasty creature; the trigger fires; the
  controller may cast an instant/sorcery for free.
- Tribute paid with a counter-doubling effect: four +1/+1 counters, still "paid"; no
  trigger.
- Tribute intended but counters prevented: treat as not paid; the trigger fires
  (verify with the shared counter replacement rule).
- Multiple opponents: the controller picks which opponent decides; only that opponent's
  choice matters. The other opponents do not act.
- The opponent may decline even if paying would be better for them; the choice is
  theirs.
- Tribute on a reanimated/blinked Oracle: the choice happens again on each entry.
- Tribute on a token copy: the token's controller chooses an opponent; the token copies
  the ability.
- Only a creature card in hand: cannot cast it; nothing happens.
- Only an Adventure card (front face creature) in hand: cannot cast it (front face is a
  creature card).
- Only a split instant/sorcery card in hand: can cast a half if the shared model
  supports split cards.
- The free spell has an additional cost (e.g., "as an additional cost, sacrifice a
  creature"): the controller must pay it or decline; if unpayable, cannot cast.
- The free spell has X: X is 0.
- The free spell requires a target and no legal target exists: cannot cast it.
- The free spell is a sorcery: cast during resolution, timing ignored.
- The free spell is cast, then countered: it goes to the graveyard; no further effect.
- Oracle of Bones dies in response to its own trigger: the trigger still resolves and
  the controller may still cast (the effect does not depend on the creature).
- Oracle of Bones changes controller before the trigger resolves: the trigger was
  controlled by the player who controlled it at trigger time; that player still casts.
- The trigger is countered (e.g., Stifle): no free spell.
- If "you can't cast spells" applies at resolution, the controller cannot cast the free
  spell.
- Casting the free spell triggers "whenever you cast a spell" and similar; those
  triggers go on the stack after the current trigger finishes resolving.
- The free spell is not "cascade"; it does not cascade further unless the spell itself
  has cascade.
- If tribute is paid, the creature's two +1/+1 counters and -1/-1 counters annihilate
  normally; if both are present (e.g., an effect adds -1/-1 counters as it enters), use
  the typed-counter rules.

### Shared primitives needed

- **[new]** Tribute keyword: an entry replacement in which the controller selects an
  opponent and that opponent chooses to put N typed +1/+1 counters; store the "tribute
  paid" state on the permanent and expose it to the entering trigger.
- **[new]** opponent-choice prompt during entry (human prompt and bot policy) that
  completes before enters-the-battlefield triggers are put on the stack.
- **[new]** enters trigger with an intervening-if on the stored tribute state, checked
  at trigger and resolution.
- **[new]** cast-from-hand-during-resolution path: instant/sorcery filter, no-mana-cost
  alternative, additional costs, X = 0, type-timing waiver, target legality, decline,
  and cast triggers.
- **[partial]** `hasSummoningSickness`/`canCreatureAttack` detect haste; haste must be
  enforced in the shared combat resolver.
- **[new]** typed +1/+1 counters (shared with sections 804, 806, 809).
- **[new]** hand/spell casting pipeline usable by both seats; `applyEffectsBatch` and
  the bot have no general cast-during-resolution path.

---

## Slice summary

None of the ten can be promoted to `verified` today. The slice needs six families of
missing primitives, all shared by **H** and **B**:

1. **Face-aware, multi-face card model.** Westvale Abbey // Ormendahl and Faerie
   Guidemother // Gift of the Fae need per-face characteristics, transform/adventure
   zone rules, back-face P/T and colors, and per-face mana value. The current `cards`
   row stores one merged row and cannot supply the back face. Westvale also needs a
   transform event and legendary back face; Faerie needs the adventure exile and
   cast-from-exile permission.
2. **Typed counters and counter replacement.** Jiang Yanggu (+1/+1 condition and
   loyalty), Westvale token ability, Oracle of Bones tribute, Slayer's Plate's modified
   P/T and the various token/ability grants all need typed counters (loyalty, +1/+1,
   -1/-1, charge) rather than the single numeric `counters` field, plus the
   +1/+1 vs -1/-1 annihilation state-based action.
3. **Activated abilities as first-class stack objects with compound costs.** Absorb
   Vis's landcycling, Scapegoat's sacrifice addition, Westvale's `{5}+{T}+pay-life` and
   `{5}+{T}+sacrifice-five`, Jiang's loyalty ability, Slayer's Plate's Equip, and Oracle
   of Bones's free cast all need a shared activated-ability engine: costs (mana, tap,
   life, sacrifice, discard), sorcery/instant timing, targeting, and resolution
   legality. `trigger-stack` handles only triggered abilities; `equipment` handles only
   a narrow equip path.
4. **Zone-flow and discard events.** Absorb Vis (discard-as-cost/cycling), Strongarm
   Tactics (each-player discard, per-player result tracking), and Scapegoat (return to
   owner's hand) need a shared discard/zone-change event bus, token-ceases-to-exist
   handling, and owner-vs-controller resolution.
5. **Non-targeted board effects and non-permanent targets.** Chaos Maw and Wildfire
   Howl need "deal N damage to each creature" with simultaneous per-recipient
   prevention/protection/indestructible and source keywords; Wildfire Howl also needs
   "any target" (player/planeswalker/battle/creature) and the Gift promise; Absorb Vis
   needs player targets and non-damage life loss/gain. `getTargetingSpec` covers only
   permanents.
6. **Special entry/replacement and cast-during-resolution mechanics.** Oracle of Bones
   needs Tribute as an entry replacement with an opponent choice and a stored state,
   plus cast-from-hand during resolution; Wildfire Howl needs the Gift promise/alternate
   mode; Westvale needs transform; Faerie needs adventure exile and cast-from-exile;
   Jiang Yanggu needs planeswalker loyalty timing and enters-with-loyalty. None of these
   are modeled in `Show.tsx` or `botEngine.ts`.

Flying, lifelink, indestructible, haste, deathtouch, infect and protection must be
enforced by the shared combat/damage resolver rather than text heuristics, and the bot
must call the same resolvers as the human seat for every card above.

