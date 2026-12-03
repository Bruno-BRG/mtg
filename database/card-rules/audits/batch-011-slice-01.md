# Batch 11 — Slice 01 audit (data rows 1001–1010)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human tabletop seat
(**H**) and the bot seat (**B**). An audit is not an implementation and must never be
counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1001–1010 excluding
  the header (batch 11, slice 1). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, rarity, set, collector number and keywords were read from that table by
  `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Partial" means a narrow or text-heuristic approximation. "Missing" means it
  does not exist and must be built once, shared by both seats.
- **Ledger:** all ten rows are `pending` before this audit and remain `pending` after it.
  Documenting required behavior is not verification.
- **Non-playable rows:** rows 1002 and 1006 are product front cards (`layout:
  front_card`), not playable Magic cards. They still get a full audit section because
  the ledger contains them; the correct treatment is exclusion from play, not a rules
  engine for the theme note.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1001 | 11 | Regisaur Alpha | `2a3c6780-8ac2-489c-a347-19dbe977df43` | LCC 286, rare |
| 1002 | 11 | Fearless | `2e368fae-cbe8-4da5-91ef-679e7f130cae` | FMSC 42, common |
| 1003 | 11 | Urborg Panther | `edc9ff0f-adec-4d39-b281-98c5862f506b` | MIR 150, common |
| 1004 | 11 | Akawalli, the Seething Tower | `3ee62dd1-97d0-4e5d-8937-26c9e51e9414` | LCI 220, uncommon |
| 1005 | 11 | Master Apothecary | `f9ff6624-ed0e-43d0-9519-112979b165f5` | ODY 32, rare |
| 1006 | 11 | Cult of Rakdos | `18c6caae-ef28-4b6b-a800-c98a432d5f3e` | FCLU 5, common |
| 1007 | 11 | Towering Gibbon | `b14a22aa-0f79-4497-a7ff-08d92d14bc0f` | J22 46, uncommon |
| 1008 | 11 | Mezzio Mugger | `768e84a3-41b9-4f54-ae29-e5c7ae109e9a` | NCC 49, rare |
| 1009 | 11 | Sacrifice | `652bd781-1a48-42c1-9aff-f9050a9285d6` | SUM 126, uncommon |
| 1010 | 11 | Stocking the Pantry | `50e95c7b-f0b2-4276-8c5e-4191b7ba35d1` | BLB 194, uncommon |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `formatManaCost`, `canPayMana`,
    `spendMana` / `trySpendMana` — printed mana costs from a colored pool, including
    hybrid solving and colorless `{C}`; not alternative or additional costs.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. It detects strings such as Reach, Haste, Trample, Blitz but does not enforce
    any of them.
  - `getEffectiveCreaturePower(card, counters)` — numeric printed power plus one numeric
    counter value. A `power` of `"*"` parses to 0, so characteristic-defining power does
    not work. `getGreatestCreaturePower` is built on it.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` — text/heuristic summoning-sickness
    gates for tap-symbol abilities only.
  - `canPlayCardNow`, `isInstantSpeed`, `isPermanentCard`, `isEquipment`,
    `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` — upkeep/end only, with `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`. No attack, enters, dies, counter-placement, combat or
    graveyard-count triggers.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**, hard-coded
    for a few names and text patterns. It cannot express "any target" (player /
    planeswalker / battle), "target creature blocking it", or a target chosen as part
    of a non-mana cost.
  - `parseCardEffects` — a text tagger, not a resolver. Its `create_token` branch builds
    only a Treasure or a white 1/1 Spirit Soldier; its `damage` branch is applied to one
    opponent; it has no prevention, no typed counters, no play-from-exile permission and
    no cost/trigger wiring.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  - `land-search` searches basic lands only, leaves the shuffle to the caller, and has no
    named-card search.
  - `battlefield-entries` is The Great Henge-specific (nontoken entry → +1/+1 counter and
    draw); it is a template, not a general "enters with counters" or ETB resolver.
  - `equipment` models only attachment and "equipped creature has <keyword>" grants; it
    is not a general attachment or ability-granting layer.
  - `trigger-stack` orders pending triggers APNAP but has no targeting, intervening-if
    checks, delayed triggers, or ability copies.
- Table layer `resources/js/pages/Tables/Show.tsx` — zones (`library`, `hand`,
  `battlefield`, `graveyard`, `exile`, `commandZone`), `applyEffectsBatch`, `ScryModal`,
  `LibrarySearchModal`, and a combat resolver. Permanents carry one numeric `counters`
  field per permanent (reused as loyalty for planeswalkers) and a boolean `summoningSick`.
  There is no typed counter store, no replacement/prevention layer, no alternative or
  additional-cost pipeline, no play-from-exile permission, no continuous ability/P-T/CDA
  layer, no token characteristic model, no graveyard-count static condition and no
  block-restriction or reach/flying enforcement beyond text checks.
- `resources/js/lib/botEngine.ts` — per-opponent zones, a colored `floatingMana` pool,
  narrow custom events, one numeric `counters` field per `BotPermanent`, and combat
  heuristics (`defendAgainst`). It has no typed counters, no prevention shields, no
  alternative/additional costs, no cast/play-from-exile permission, no continuous
  P-T/CDA evaluation, no "attacks" trigger pipeline for arbitrary cards and no block
  restrictions.

## 1001. Regisaur Alpha

- **scryfall_id:** `2a3c6780-8ac2-489c-a347-19dbe977df43`
- **Name:** Regisaur Alpha
- **Printing:** LCC 286 — The Lost Caverns of Ixalan Commander, rare
- **Cost / CMC:** `{3}{R}{G}` / 5
- **Type line:** Creature — Dinosaur
- **Colors / identity:** green, red / `G,R`
- **P/T:** 4/4
- **Keywords (catalog):** none
- **Oracle text:**

> Other Dinosaurs you control have haste.
> When this creature enters, create a 3/3 green Dinosaur creature token with trample.

### Abilities, statics and choices

1. **Static ability-adding effect (CR 613.1f, layer 6): "Other Dinosaurs you control have
   haste."**
   - Affected set: creatures with the Dinosaur subtype controlled by Regisaur Alpha's
     controller, excluding the source object itself ("Other"). The subtype test is
     applied after layer-4 type/subtype changes, so a creature that becomes a Dinosaur
     gains haste and one that stops being a Dinosaur loses it.
   - Grants the haste keyword. Haste lets the creature attack and activate its own
     `{T}`/`{Q}` abilities despite summoning sickness (CR 702.10b, 702.10c, 302.6).
     Multiple instances of haste are redundant (702.10d). Haste has no effect on
     blocking.
   - The ability is continuous, uses no stack, makes no choices and is re-evaluated
     whenever control, types, abilities or zone change. It functions only while Regisaur
     Alpha is on the battlefield, not phased out, and has not lost all abilities. Control
     is checked at the moment the hasted creature tries to attack or activate.
   - Regisaur Alpha does **not** grant haste to itself. A second Regisaur Alpha is an
     "other Dinosaur" relative to the first, so two copies grant haste to each other.
2. **Enter-the-battlefield triggered ability: "When this creature enters, create a 3/3
   green Dinosaur creature token with trample."**
   - Triggers on entering the battlefield from any zone (cast, reanimation, blink,
     put onto the battlefield), not on being cast. It goes on the stack after the
     permanent is on the battlefield and can be responded to.
   - The ability's controller is the player who controlled Regisaur Alpha when it
     triggered. If Regisaur Alpha changes controllers or leaves the battlefield before
     resolution, the token is still created under that original controller.
   - Token characteristics: name "Dinosaur", green, creature, subtype Dinosaur, power 3,
     toughness 3, trample, mana value 0 (CR 111). Trample modifies combat damage
     assignment (702.19). The token is not a card; if it leaves the battlefield it ceases
     to exist.
   - The token has haste while Regisaur Alpha is still on the battlefield, because it is
     an "other Dinosaur you control". This is not intrinsic to the token; if Regisaur
     Alpha leaves before or after the token is created, remove that grant.
   - Token creation is subject to replacement effects, including token-doubling effects
     ("if an effect would create one or more tokens, it creates twice that many instead")
     and "can't create tokens" effects (CR 614.16). Copying the trigger (e.g. a
     trigger-copying effect) creates another token per copy.
   - The ability is mandatory; there are no targets, modes or optional choices. The
     printed mana cost is paid normally and the spell can be countered.
3. **No other abilities.** No alternative or additional costs, no activated abilities, no
   keyword abilities printed on the card itself, no choices at cast or resolution beyond
   choosing to cast it.

### Edge cases and rules interactions

- **Self-haste:** Regisaur Alpha has summoning sickness the turn it enters and cannot
  attack on that turn unless another effect gives it haste; its own ability says "Other".
- **Trigger survives removal:** if Regisaur Alpha is destroyed in response to its ETB
  trigger, the trigger still resolves and creates the token. The token will not have
  haste from Regisaur Alpha (which is gone), but it still has trample.
- **Two simultaneous entries:** if two Regisaur Alphas enter at the same time (mass
  reanimation), each enters with the other's static ability already applying, so both
  are hasted by the other; each ETB trigger creates its own token. Each trigger sees the
  other's presence for the static grant at the time the token is created.
- **Layer interaction:** type-changing effects that make a non-Dinosaur into a Dinosaur
  in layer 4 cause the layer-6 grant to apply; effects that remove abilities from
  Regisaur Alpha (layer 6) remove the grant; effects that remove abilities from a
  Dinosaur do not remove haste if the grant is still active (the grant is a separate
  continuous effect adding the ability).
- **Control change:** the affected set is "you control" from the source's controller's
  perspective. If Regisaur Alpha changes controllers, the grant immediately applies to
  the new controller's other Dinosaurs and stops applying to the old controller's.
- **Token doubling and replacement:** the created token is not fixed by name; apply the
  full token characteristics after replacement effects. If a replacement effect changes
  the token's characteristics, honor it.
- **Combat timing:** the token can attack that turn only if combat has not already
  passed (it needs to be declared as an attacker during the declare attackers step).
  Haste does not grant an extra combat.
- **Token death:** a 3/3 Dinosaur token that dies is put into the graveyard and then
  ceases to exist; it is not a card for graveyard-count or "permanent card" effects.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Layer-6 continuous ability grant with "other `<subtype>` you control" filter | MISSING | Needed for haste; must be shared by H and B and re-evaluated after layer-4 type changes and control changes. |
| Haste enforcement in attack and `{T}`/`{Q}` activation | PARTIAL | `cardHasKeyword` detects the text, and `canCreatureAttack`/`canActivateTapAbility` exist, but they do not consult a continuous-grant layer. |
| Full token creation with types, colors, P/T and keywords | PARTIAL | `parseCardEffects` names a token but drops 3/3, green and trample; it only builds Treasure or a white 1/1 Spirit Soldier. |
| Token-doubling / replacement effects | MISSING | No replacement or token-doubling layer in either seat. |
| ETB trigger pipeline with ability-controller capture | PARTIAL | Only The Great Henge's narrow entry path exists; no general enters trigger. |
| Trample combat damage assignment | MISSING | Combat resolver does not implement trample assignment. |
| Zone/control/type re-evaluation cache for continuous effects | MISSING | Continuous grants must update without a stack. |

### Verification required (both seats)

- H and B: entering trigger creates exactly one 3/3 green Dinosaur token with trample.
- H and B: token has haste while Regisaur Alpha is present and loses it when Regisaur
  Alpha leaves; Regisaur Alpha itself is not hasted by its own ability.
- H and B: two Regisaur Alphas grant haste to each other and make two tokens.
- H and B: trigger still creates a token if Regisaur Alpha is removed in response.
- H and B: token doubling creates two tokens; replacement effects apply.
- H and B: a non-Dinosaur that becomes a Dinosaur gains haste; a Dinosaur that loses the
  subtype loses it.

## 1002. Fearless

- **scryfall_id:** `2e368fae-cbe8-4da5-91ef-679e7f130cae`
- **Name:** Fearless
- **Printing:** FMSC 42 — Marvel Super Heroes Jumpstart Front Cards, common
- **Cost / CMC:** none / 0
- **Type line:** Card
- **Colors / identity:** none / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

> (Theme color: {R})

### Abilities, statics and choices

1. **There are no game abilities.** This is a Jumpstart **front card** (`layout:
   front_card`), not a playable Magic card. It has no card type that can be cast or put
   onto the battlefield, no mana cost, no color, no color identity, no power/toughness,
   no loyalty and no keywords.
2. **`(Theme color: {R})` is product metadata, not a rules ability.** It is not a mana
   ability, not an ability that produces red mana, not a color indicator and not a color
   identity. The engine must not infer `R` from it and must not make the card castable,
   playable, or deck-legal because of it.
3. **No choices, targets, triggers or costs.** There is nothing to resolve.

### Edge cases and rules interactions

- **Deck construction:** exclude the card from legal decks, limited pools, commander
  decks, random decks, mulligan/hand generation and library generation. It is not one of
  the 40 cards of a Jumpstart packet.
- **Bot catalog:** the bot must never see this row as a playable card, a mana source, a
  spell, a permanent or a deck entry.
- **Catalog UI:** if the catalog is browsable, show a "front card" / non-playable badge
  and no "add to deck" action. Do not show a fake mana cost or color.
- **Catalog gap:** the local `cards` table has no `layout`, `legalities`, `games` or
  playability column. `type_line = 'Card'` with an empty mana cost and a set name ending
  in "Front Cards" is a usable heuristic, but a positive `layout: front_card` /
  non-playable flag is the correct fix. A name-only exclusion is unsafe because real
  cards can share a name.
- **No rules behavior tests:** tests should assert exclusion from playable surfaces, not
  simulate gameplay.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Non-playable/front-card classification | MISSING | No `layout`, legality or playability flag in the catalog or models. |
| Deck/import/pool rejection by card identity | MISSING | No non-playable-card rejection path. |
| Theme metadata kept out of color/identity/mana | MISSING | The Oracle note must be ignored by color and mana inference. |
| Catalog UI non-playable labeling | MISSING | No front-card badge or disabled add action. |

## 1003. Urborg Panther

- **scryfall_id:** `edc9ff0f-adec-4d39-b281-98c5862f506b`
- **Name:** Urborg Panther
- **Printing:** MIR 150 — Mirage, common
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Creature — Nightstalker Cat
- **Colors / identity:** black / `B`
- **P/T:** 2/2
- **Keywords (catalog):** none
- **Oracle text:**

> {B}, Sacrifice this creature: Destroy target creature blocking it.
> Sacrifice a creature named Feral Shadow, a creature named Breathstealer, and this creature: Search your library for a card named Spirit of the Night, put that card onto the battlefield, then shuffle.

### Abilities, statics and choices

1. **Activated ability (first line): `{B}, Sacrifice this creature: Destroy target
   creature blocking it.`**
   - It is an activated ability, not a mana ability: it uses the stack, can be responded
     to and can be activated any time its controller has priority.
   - Costs, paid on activation: one black mana and the sacrifice of Urborg Panther
     itself. The sacrifice is a cost, not part of the effect: it happens before the
     ability is on the stack as a resolvable object, cannot be responded to separately,
     cannot be prevented except by a replacement effect on the sacrifice, and is not
     refunded if the ability is countered or fails to resolve.
   - Target: a **creature that is blocking Urborg Panther**. Legal only while Urborg
     Panther is an attacking creature that has been blocked and the target is a creature
     currently recorded as its blocker. It is not legal if Urborg Panther is unblocked,
     not attacking, has left combat, or the candidate is not blocking it. The ability can
     be activated after blockers are declared, during the combat damage step before or
     after damage, and during the end-of-combat step while both permanents remain in
     combat (a blocking creature remains blocking until it is removed from combat or the
     combat phase ends; CR 509.1g, 506.4).
   - Target choice happens before costs are paid (CR 602.2b). Because the source is
     sacrificed as a cost, it is no longer on the battlefield when the ability resolves.
     CR 608.2b explicitly says that if the source of an ability has left its zone, its
     last known information is used during the target-legality check. The target is
     therefore still legal because LKI shows it was blocking Urborg Panther. **A naive
     implementation that checks "is the Panther still on the battlefield?" would
     incorrectly fizzle the ability.**
   - On resolution, check the target against the current game state and the source's
     LKI. If the target is still the same creature in the same zone and is still recorded
     as blocking the Panther, destroy it. If the target left the battlefield, changed
     controller in a way that removes it from combat, was removed from combat, gained
     protection/shroud/hexproof from the ability, or otherwise became illegal, the
     ability does not resolve and nothing is destroyed.
   - "Destroy" is destruction, not exile or sacrifice: indestructible prevents it;
     regeneration shields replace it (tap, remove from combat, remove damage); "can't be
     regenerated" is not present.
   - If the target regenerates, it is removed from combat and the destruction is
     replaced; this does not undo the already-paid sacrifice.
2. **Activated ability (second line): `Sacrifice a creature named Feral Shadow, a
   creature named Breathstealer, and this creature: Search your library for a card named
   Spirit of the Night, put that card onto the battlefield, then shuffle.`**
   - It is an activated ability with **no mana cost and no targets**: it uses the stack
     and can be activated any time its controller has priority.
   - Cost: sacrifice three permanents you control at activation: one creature named
     **Feral Shadow**, one creature named **Breathstealer**, and the source Urborg Panther
     ("this creature"). All three must be on the battlefield under your control and
     sacrificable. The three are chosen at activation and sacrificed simultaneously as
     the cost. You cannot activate with fewer than three, cannot substitute another name,
     and cannot sacrifice a permanent you do not control or one that is not a creature
     even if its name matches. If you control multiple copies with a matching name, choose
     which one of that name to sacrifice; "this creature" is the specific source object.
   - Name matching uses the Oracle card name exactly (case-insensitive in the engine). A
     token or copy with the copied name (e.g. a token copy of Feral Shadow) has that name
     and can be sacrificed. A permanent that is both a creature and another card type
     still counts if its name matches.
   - Resolution: search your library for a card named Spirit of the Night. Because the
     search is of a hidden zone for a described card, the player may fail to find even if
     such a card is present (CR 701.23b). If found, put it onto the battlefield under your
     control; it is not revealed to opponents as a separate step and is not put into your
     hand. Then shuffle your library, whether or not a card was found. The card entering
     the battlefield is a normal zone change and is subject to enter-the-battlefield
     replacement effects and the legend rule (a second Spirit of the Night is put into its
     owner's graveyard as a state-based action).
   - If the ability is countered, the three creatures stay sacrificed and no search
     happens. If nothing is found, the cost is still paid and the library is still
     shuffled.
   - The ability has no targets, so it is not stopped by an empty library or by the
     absence of Spirit of the Night; the only gate is paying the three-creature cost.
   - The source is sacrificed as part of the cost, so it has left the battlefield before
     the ability resolves; the search does not depend on it and the ability still
     resolves.

### Edge cases and rules interactions

- **First ability target timing:** the target must be blocking at activation. If the
  blocker is removed from combat or leaves before resolution, the ability fails. If only
  the Panther left (it always does), the target stays legal via CR 608.2b LKI.
- **First ability after damage:** still legal during the combat damage step and the
  end-of-combat step while the blocker remains a blocking creature; activating it after
  damage destroys the blocker but does not undo damage already dealt.
- **Protection/hexproof/shroud:** the ability targets, so a target with protection from
  the relevant quality, hexproof (against an opponent's ability) or shroud is illegal.
  The engine must model target restrictions for activated abilities, not just spells.
- **Indestructible/regeneration:** destruction is replaced or prevented as above.
- **Sacrifice costs:** "can't be sacrificed" on any of the three named creatures prevents
  the second ability; a replacement effect that changes where a sacrificed permanent goes
  still counts as the sacrifice being paid.
- **Library contents:** the search is exact-name; a card with a different name, even a
  functionally identical one, is not found. The player may choose to find nothing.
- **Multiple copies:** if you control two Urborg Panthers, the second ability of one
  sacrifices that one ("this creature"), not the other; the other remains.
- **Spirit of the Night:** putting it onto the battlefield is not casting; it enters
  untapped and face up unless a replacement says otherwise.
- **Copies of the ability:** an ability copy resolves independently; for the first
  ability it copies the target and uses the original source's LKI.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Non-mana activated-ability costs (sacrifice source, sacrifice named permanents, mana + sacrifice) | MISSING | No general cost engine; `getTapAbilityMana` handles only `{T}` mana abilities. |
| Combat-relative targeting: "creature blocking it" with blocker→attacker map | MISSING | `getTargetingSpec` only handles permanent classes; no combat relation. |
| Last-known-information target legality (CR 608.2b) | MISSING | No LKI or source-left-zone handling. |
| Destruction with indestructible/regeneration | PARTIAL | Combat resolver has textual destroy/deathtouch, but no regeneration shields or indestructible. |
| Name-based search to battlefield and "may fail to find" | MISSING | `land-search` is basic-land only and does not search by name. |
| Multi-permanent sacrifice cost and simultaneous cost payment | MISSING | No sacrifice cost pipeline. |
| "This creature" source identity in costs | MISSING | Costs must bind to the specific source object, not just a name. |
| Legend rule after tutoring | MISSING | No state-based legend-rule check outside a narrow path. |

### Verification required (both seats)

- H and B: first ability is legal only while the Panther is attacking and blocked; not
  legal when unblocked or not in combat.
- H and B: sacrificing the Panther as a cost does not fizzle the ability; it destroys the
  blocker via LKI (CR 608.2b).
- H and B: the ability fizzles if the blocker left combat/left the battlefield, and
  respects hexproof/shroud/protection.
- H and B: regeneration and indestructible interact correctly.
- H and B: second ability requires all three exact-name creatures, sacrifices them
  simultaneously, finds Spirit of the Night (or fails to find), puts it onto the
  battlefield and shuffles.
- H and B: token copies with the right names can be sacrificed; wrong names cannot.

## 1004. Akawalli, the Seething Tower

- **scryfall_id:** `3ee62dd1-97d0-4e5d-8937-26c9e51e9414`
- **Name:** Akawalli, the Seething Tower
- **Printing:** LCI 220 — The Lost Caverns of Ixalan, uncommon
- **Cost / CMC:** `{1}{B}{G}` / 3
- **Type line:** Legendary Creature — Fungus
- **Colors / identity:** black, green / `B,G`
- **P/T:** 3/3
- **Keywords (catalog):** Descend
- **Oracle text:**

> Descend 4 — As long as there are four or more permanent cards in your graveyard, Akawalli gets +2/+2 and has trample.
> Descend 8 — As long as there are eight or more permanent cards in your graveyard, Akawalli gets an additional +2/+2 and can't be blocked by more than one creature.

### Abilities, statics and choices

1. **Ability word "Descend 4" / "Descend 8" has no rules meaning (CR 207.2c).** It is a
   label that groups these static abilities; the catalog's `keywords` field contains
   "Descend" and must **not** be treated as an enforced keyword. The actual rules text is
   the "As long as ..." static ability that follows.
2. **Static ability 1: "As long as there are four or more permanent cards in your
   graveyard, Akawalli gets +2/+2 and has trample."**
   - The condition is a continuously checked count of **permanent cards in your
     graveyard**. A permanent card is an artifact, battle, creature, enchantment, land or
     planeswalker card (CR 110.4a). Instant and sorcery cards do not count. A
     double-faced card in a graveyard is evaluated by its front face; a melded permanent
     is a single permanent card. Tokens are not cards and never count. The card type is
     evaluated in the graveyard, so a card that was a creature on the battlefield but is
     an instant/sorcery card by type (e.g. an adventure or split card's non-permanent
     half) is not a permanent card if the front/whole card is not a permanent type.
   - If the condition is true, apply two continuous effects: +2/+2 (layer 7c) and trample
     (layer 6, ability-adding). Both apply simultaneously from the same static ability.
   - It is **not** a trigger and does not use the stack. It is re-evaluated whenever the
     graveyard contents change, Akawalli changes controller, or effects change its
     abilities. If the count drops below 4, the bonuses immediately cease.
3. **Static ability 2: "As long as there are eight or more permanent cards in your
   graveyard, Akawalli gets an additional +2/+2 and can't be blocked by more than one
   creature."**
   - At 8+, the "additional +2/+2" stacks with ability 1's +2/+2: the total static bonus
     is +4/+4 (Akawalli is 7/7 with no other effects) and it has trample. Implement as
     two separate layer-7c bonuses or one +4/+4; both must be conditional on 8+.
   - "Can't be blocked by more than one creature" is a static blocking restriction, not
     a keyword. It must be enforced when the defending player declares blockers (CR
     509.1b): declaring two or more creatures to block Akawalli is an illegal declaration
     unless the restriction no longer applies at that moment. A single blocker is legal.
     The restriction does not remove or alter an already-legal single block if the count
     later drops below 8.
   - Both abilities exist on Akawalli itself only while it is on the battlefield. They
     are not characteristic-defining abilities (the values are conditional), so they do
     not function in the graveyard, hand, library or exile. Akawalli itself, when in the
     graveyard, is a permanent card and counts toward another copy's condition.
4. **No choices, targets, triggers or costs.** The two abilities are mandatory and
   continuous. The card has no activated or triggered abilities.

### Edge cases and rules interactions

- **Thresholds are counts, not "descended this turn".** Do not use CR 700.11's
  "descended this turn" event. The card checks the current number of permanent cards in
  the graveyard, including cards put there in earlier turns.
- **8+ implies 4+.** At 8+ both static abilities apply; at 4–7 only the first; at 0–3
  neither. The total P/T is 3/3, 5/5 or 7/7 before other effects.
- **Graveyard contents change mid-combat:** the blocking restriction is checked when
  blockers are declared. If the graveyard has 8+ at declaration, two blockers are
  illegal. If the count drops to 7 after a single blocker is declared, the block stands;
  if the count rises to 8 after two blockers were legally declared (while it was below
  8), the existing block is not undone. An effect that causes additional creatures to
  block later must still respect the restriction for that event.
- **Control change:** "your graveyard" means the graveyard of Akawalli's current
  controller. A control-change effect can switch the bonus on or off immediately.
- **Ability removal:** "lose all abilities" removes both static abilities (layer 6), and
  the P/T bonuses and trample/restriction cease. The layer order matters: ability removal
  and ability granting in layer 6, then P/T in layer 7c.
- **Type/control changes:** if Akawalli stops being a creature (e.g. an effect removes
  its creature type), the P/T and blocking restriction no longer matter while it is
  not a creature; the static abilities still exist but have no creature to modify.
- **Double-faced and split cards:** compute "permanent card" from the card's graveyard
  characteristics. A card with a permanent front face counts; a pure instant/sorcery
  does not. Do not count non-card objects.
- **Copies:** a copy of Akawalli has the same static abilities and uses its controller's
  graveyard. A token copy is not a card and cannot be counted in a graveyard (it ceases
  to exist).
- **Multiple Akawallis:** if you control two, each independently checks your graveyard;
  a dead Akawalli in your graveyard counts for the surviving one.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Graveyard permanent-card count (CR 110.4a) and continuous re-evaluation | PARTIAL | `isPermanentCard` can classify, but no consumer and no continuous effect. |
| Conditional static layer-6/7c effects on the same object | MISSING | No continuous ability/P-T layer. |
| Trample enforcement | MISSING | No combat damage assignment support. |
| Block restriction "can't be blocked by more than one creature" | MISSING | No restriction checks at blocker declaration in H or B. |
| Control-change-aware continuous effects | MISSING | Counts must use the current controller's graveyard. |
| Ability removal / dependency handling | MISSING | No layer interaction pipeline. |
| Graveyard data model that preserves card types | PARTIAL | `graveyard: CardInstance[]` / `BotCardRef[]` exist; classification is possible but not wired. |

### Verification required (both seats)

- H and B: at 0–3 permanent cards it is a 3/3 with no trample and no block restriction.
- H and B: at 4–7 it is 5/5 with trample and may be multi-blocked.
- H and B: at 8+ it is 7/7 with trample and exactly one creature may block it.
- H and B: instant/sorcery cards in the graveyard do not count; artifact, battle,
  creature, enchantment, land and planeswalker cards do.
- H and B: control change switches to the new controller's graveyard; a dropped count
  removes the bonus immediately.
- H and B: a single legal block is not undone if the count later drops below 8.
- H and B: `Descend` in the keywords column is not treated as an enforceable keyword.

## 1005. Master Apothecary

- **scryfall_id:** `f9ff6624-ed0e-43d0-9519-112979b165f5`
- **Name:** Master Apothecary
- **Printing:** ODY 32 — Odyssey, rare
- **Cost / CMC:** `{W}{W}{W}` / 3
- **Type line:** Creature — Human Cleric
- **Colors / identity:** white / `W`
- **P/T:** 2/2
- **Keywords (catalog):** none
- **Oracle text:**

> Tap an untapped Cleric you control: Prevent the next 2 damage that would be dealt to any target this turn.

### Abilities, statics and choices

1. **Activated ability: `Tap an untapped Cleric you control: Prevent the next 2 damage
   that would be dealt to any target this turn.`**
   - It is an activated ability, not a mana ability: it uses the stack, can be responded
     to, and can be activated any time its controller has priority (including during
     combat and on an opponent's turn).
   - Cost: tap one untapped Cleric you control. The Cleric is chosen as part of the cost,
     not as a target. It may be Master Apothecary itself (it is a Cleric you control) or
     any other Cleric you control. The cost does not use the `{T}` symbol, so the
     summoning-sickness rule of CR 302.6 does **not** apply: a Cleric that entered this
     turn (including Master Apothecary itself) can be tapped to pay. Tapping is a cost and
     cannot be responded to separately.
   - Master Apothecary does not need to be untapped to activate the ability; if it is
     tapped, you may still activate it by tapping another untapped Cleric you control. If
     there is no untapped Cleric you control (and Master Apothecary is tapped or absent),
     the ability cannot be activated.
   - Tapping a Cleric as a cost is a "becomes tapped" event and a "you tap a creature"
     event for other triggers; the engine must emit it to the shared trigger system.
   - Target: **any target** under the modern definition, i.e. a creature, a player, a
     planeswalker or a battle (CR 115.4). It cannot target a noncreature artifact,
     enchantment, land or a spell. The target is chosen at activation and fixed.
   - If the target becomes illegal before resolution (leaves the battlefield, gains
     protection/shroud/hexproof from the ability, the player leaves the game, etc.), the
     ability does not resolve and no shield is created. If the source (Master Apothecary)
     leaves the battlefield, the ability still resolves; it does not need the source.
   - Resolution creates a **prevention shield** on the target: the next 2 damage that
     would be dealt to that target this turn is prevented. This is a prevention effect,
     not a replacement effect (CR 615.1–615.7). Each 1 damage prevented reduces the
     shield by 1; once it reaches 0, further damage is dealt normally. It prevents damage
     from any source and any number of sources/events; only the amount matters.
   - If multiple shields protect the same target, they stack. When one damage event would
     be modified by two or more prevention/replacement effects, the affected player or
     the controller of the affected object chooses the order (CR 616.1). Example: a
     3-damage event and two 2-point shields — apply one (2 prevented, 1 left), then the
     other (1 prevented, 0 left).
   - If the damage "can't be prevented", the shield prevents nothing, is not reduced and
     the damage is dealt (CR 615.12, 615.12a).
   - Duration: until the end of the current turn (cleanup), or until used up. The shield
     protects the specific object or player it was put on. If the object leaves the
     battlefield and later returns, it is a new object and the old shield does not protect
     it. A player's shield remains on the player.
2. **No other abilities.** No static or triggered abilities, no alternative or
   additional costs, no modes. Mana cost `{W}{W}{W}` is paid normally.
3. **Choices:** choice of which Cleric to tap (cost), choice of target, and choice of
   ordering when multiple prevention effects apply to one event.

### Edge cases and rules interactions

- **Summoning sickness trap:** because the cost is "tap an untapped Cleric" and not
  `{T}`, a just-entered Master Apothecary can tap itself to activate the ability on the
  turn it enters. A naive `{T}` gate would wrongly block this.
- **Tapped source:** Master Apothecary can activate while tapped if another untapped
  Cleric is available; the ability does not require the source to tap.
- **Target scope:** "any target" is creature/player/planeswalker/battle (CR 115.4), not
  "any permanent". Do not allow noncreature artifacts/enchantments/lands.
- **Protection:** protection from white (if the engine models the ability's source color)
  and hexproof/shroud are targeting restrictions; the ability is white because its source
  is white, but the engine should at minimum honor protection/hexproof/shroud as target
  filters.
- **Shield timing:** the ability must resolve before the damage event. Activating it in
  response to a damage spell is fine; activating it after damage has been dealt is too
  late (CR 615.4).
- **Simultaneous damage:** a shield applies to the total damage dealt to the target in
  one event; if multiple sources deal damage simultaneously, the affected player/object
  controller chooses which source's damage the shield prevents (CR 615.7).
- **Object identity:** if the shielded creature changes zones and returns, the shield does
  not follow it. If it changes characteristics while staying in the same zone, the shield
  still applies to that object.
- **Unpreventable damage:** the shield is not consumed and prevents nothing (CR 615.12).
- **Source leaving:** counters/removal on Master Apothecary in response does not stop the
  shield once the ability has been activated (source not needed on resolution).
- **Copying the ability:** a copy creates another shield and can target independently.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Non-`{T}` tap-as-cost (tap any Cleric) and cost event emission | MISSING | `canActivateTapAbility` / `getTapAbilityMana` only handle the source's `{T}`. |
| "Any target" targeting (creature/player/planeswalker/battle) | MISSING | `getTargetingSpec` is permanent-only and hard-coded. |
| Damage prevention shields per target, per turn, stacking | MISSING | No prevention layer in H or B. |
| Prevention ordering (CR 616.1) and unpreventable damage (CR 615.12) | MISSING | No replacement/prevention interaction manager. |
| Shield-to-object identity across zone changes | MISSING | Needs object identity tracking. |
| Target restriction checks on activated abilities (protection/hexproof/shroud) | PARTIAL | Targeting exists only for a few spell patterns. |
| Triggered events for tapping a creature as a cost | MISSING | No general "becomes tapped" event bus. |
| Source color for protection targeting | MISSING | No ability-source color model. |

### Verification required (both seats)

- H and B: the ability can be activated by tapping Master Apothecary itself on the turn
  it enters (no `{T}` symbol).
- H and B: cannot be activated with no untapped Cleric; can be activated while Master
  Apothecary is tapped if another Cleric is untapped.
- H and B: targets are limited to creature/player/planeswalker/battle; noncreature
  artifacts/enchantments/lands are rejected.
- H and B: a 2-point shield prevents the next 2 damage from any source this turn, is
  reduced by 1 per damage, and expires at end of turn.
- H and B: two shields stack and the affected player/controller chooses order; a
  3-damage event with two shields is fully prevented with 1 left on the second.
- H and B: unpreventable damage is not prevented and does not consume the shield.
- H and B: an illegal target at resolution means no shield; the source leaving does not
  stop a legal shield.

## 1006. Cult of Rakdos

- **scryfall_id:** `18c6caae-ef28-4b6b-a800-c98a432d5f3e`
- **Name:** Cult of Rakdos
- **Printing:** FCLU 5 — Ravnica: Clue Edition Front Cards, common
- **Cost / CMC:** none / 0
- **Type line:** Card
- **Colors / identity:** none / none
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

> (Theme colors: {B}{R})

### Abilities, statics and choices

1. **There are no game abilities.** This is a Ravnica: Clue Edition **front card**
   (`layout: front_card`), not a playable Magic card. It has no castable card type, no
   mana cost, no color, no color identity, no power/toughness and no keywords.
2. **`(Theme colors: {B}{R})` is product metadata, not a rules ability.** It is not a
   mana ability, not a color indicator, not an additional cost and not a color identity.
   The engine must not infer black or red from it and must not make the card playable or
   deck-legal.
3. **No choices, targets, triggers or costs.**

### Edge cases and rules interactions

- **Deck construction and bots:** exclude from every deck, pool, random deck, mulligan,
  hand/library generation and bot catalog. It is not one of the packet's deck cards.
- **Catalog UI:** if browsable, label as a non-playable front card and omit the add
  action; do not show a fake mana cost or color identity.
- **Catalog gap:** the local `cards` table has no `layout`/legality/playability column.
  `type_line = 'Card'`, empty mana cost and set name "…Front Cards" are usable
  heuristics, but a positive front-card flag is required to avoid name false positives.
- **Multiple colors:** the theme note mentions two colors; neither is a color identity.
  Do not build a `{B}{R}` identity or add it to black/red card pools.
- **No gameplay tests:** tests should assert exclusion and absence of abilities.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Non-playable/front-card classification | MISSING | Same gap as row 1002. |
| Deck/import/pool rejection by card identity | MISSING | Same gap as row 1002. |
| Theme metadata kept out of color/identity/mana | MISSING | Ignore the parenthetical theme note. |
| Catalog UI non-playable labeling | MISSING | Front-card badge / disabled action. |

## 1007. Towering Gibbon

- **scryfall_id:** `b14a22aa-0f79-4497-a7ff-08d92d14bc0f`
- **Name:** Towering Gibbon
- **Printing:** J22 46 — Jumpstart 2022, uncommon
- **Cost / CMC:** `{3}{G}` / 4
- **Type line:** Creature — Ape
- **Colors / identity:** green / `G`
- **P/T:** `*`/4
- **Keywords (catalog):** Reach
- **Oracle text:**

> Reach
> Towering Gibbon's power is equal to the greatest mana value among creatures you control.

### Abilities, statics and choices

1. **Reach (static keyword).** Reach is a static ability (CR 702.17). It lets the
   creature block a creature with flying; a creature with flying can't be blocked except
   by creatures with flying and/or reach (CR 702.17b). It must be enforced in the declare
   blockers step for both seats. Multiple instances of reach are redundant.
2. **Characteristic-defining ability (CR 604.3): "Towering Gibbon's power is equal to
   the greatest mana value among creatures you control."**
   - It defines the creature's power, is printed on the card, does not affect other
     objects, is not an ability it grants to itself and has no condition, so it is a CDA
     (CR 604.3a). It functions in all zones, but the set "creatures you control" is only
     meaningful while Towering Gibbon is on the battlefield.
   - Compute the greatest **mana value** (CR 202.3) among all creatures you control,
     including Towering Gibbon itself. Its own mana value is 4 (`{3}{G}`), so even if it
     is the only creature you control its power is 4. If you control a creature with a
     higher mana value, its power becomes that value.
   - Mana value is determined from the object's mana cost, not its power or color: a
     token normally has mana value 0; a token that is a copy of a card uses the copied
     mana cost; a face-down permanent has no mana cost and mana value 0; a transforming
     double-faced permanent uses its front face; a melded permanent uses the combined
     front-face costs; a split card uses the combined halves when not on the stack.
     Effects that change mana value or a copy's mana cost must be honored.
   - The value is continuously recalculated: creatures entering, leaving, changing
     control, becoming/stopping being creatures or changing mana value update the power
     immediately, with no stack and no trigger.
   - Other P/T effects interact by layer: this CDA sets the base power in layer 7a (or is
     applied as the printed characteristic), +X/+X effects in 7c, counters in 7d, and
     setting-power effects in 7b override it. The engine must apply the CDA before
     additive bonuses and counters.
   - Effects that copy Towering Gibbon copy the CDA; the copy computes from its own
     controller's creatures. A copy of a token/copy follows the copiable values.
   - If Towering Gibbon stops being a creature, the power characteristic is irrelevant
     while it is not a creature, but the CDA still exists; if it becomes a creature again,
     the value is recomputed.
   - If an effect says "base power" or "power is equal to", respect the layer ordering;
     do not simply add to `card.power` (`*` must never be parsed as 0).
3. **No triggers, no activated abilities, no choices, no alternative/additional costs.**
   The printed cost is paid normally.

### Edge cases and rules interactions

- **Self-inclusion:** its own mana value 4 counts. It is never a 0-power creature solely
  because it is the only creature you control.
- **Empty board impossible while it exists:** as long as Towering Gibbon is on the
  battlefield and a creature, it is itself a creature you control (MV 4), so the greatest
  is at least 4.
- **Token creatures:** a non-copy token has mana value 0 and will not raise the power
  above 4; a token copy of a 7-drop raises it to 7.
- **Face-down creatures:** mana value 0.
- **Split/DFC/meld:** use CR 202.3a–d.
- **Control change:** "you control" uses the current controller; changing control of the
  biggest creature can change the power immediately.
- **Reach vs flying:** a flyer can be blocked by a reach creature; reach does not let
  Towering Gibbon block an unblockable creature or bypass "can't be blocked" effects.
- **Power interactions:** a -X/-X effect and counters apply after the CDA; a "base power
  becomes 0" effect overrides the CDA in layer 7b.
- **Combat:** the computed power is used for combat damage and for effects that check
  power (ferocious, greatest power, etc.). The existing `getEffectiveCreaturePower`
  returns 0 for `"*"`, which is wrong here.
- **Copies:** a copy of Towering Gibbon does not copy the current computed power; it
  copies the CDA and recomputes.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Characteristic-defining ability evaluation (power `*` from a live set) | MISSING | `getEffectiveCreaturePower` parses `"*"` as 0 and only adds one numeric counter. |
| Mana-value computation per object (tokens, copies, face-down, DFC, meld, split) | PARTIAL | `cmc` exists in the catalog but not a live per-object MV model; copies/tokens/face-down are not modeled. |
| Layer-ordered P/T pipeline (7a–7d) | MISSING | No layer engine. |
| Reach/flying enforcement in both seats | MISSING | `cardHasKeyword` detects Reach, but no blocker legality check uses it. |
| Copiable values for CDAs/copies | MISSING | No copy model in H or B. |
| Continuous recomputation on zone/control/type change | MISSING | No continuous-effect recalculation pipeline. |

### Verification required (both seats)

- H and B: with only itself, power is 4 (not 0).
- H and B: controlling a 7-mana-value creature makes its power 7; the biggest creature
  leaving drops it back.
- H and B: a non-copy token does not raise it; a token copy of a 7-drop does.
- H and B: after a control change of the biggest creature, both seats recompute.
- H and B: reach allows blocking a flyer; no reach does not.
- H and B: `"*"` power is never treated as 0 by the combat resolver.
- H and B: +1/+1 counters and +X/+X effects add after the CDA; a set-base-power effect
  overrides it.

## 1008. Mezzio Mugger

- **scryfall_id:** `768e84a3-41b9-4f54-ae29-e5c7ae109e9a`
- **Name:** Mezzio Mugger
- **Printing:** NCC 49 — New Capenna Commander, rare
- **Cost / CMC:** `{4}{R}` / 5
- **Type line:** Creature — Lizard Rogue
- **Colors / identity:** red / `R`
- **P/T:** 3/3
- **Keywords (catalog):** Blitz
- **Oracle text:**

> Whenever this creature attacks, exile the top card of each player's library. You may play those cards this turn, and you may spend mana as though it were mana of any color to cast those spells.
> Blitz {2}{R} (If you cast this spell for its blitz cost, it gains haste and "When this creature dies, draw a card." Sacrifice it at the beginning of the next end step.)

### Abilities, statics and choices

1. **Attack triggered ability: "Whenever this creature attacks, exile the top card of
   each player's library. You may play those cards this turn, and you may spend mana as
   though it were mana of any color to cast those spells."**
   - Triggers when Mezzio Mugger is **declared as an attacker** (declare attackers
     step). It does not trigger when a permanent is merely put onto the battlefield
     attacking without being declared. It triggers once per attack declaration; multiple
     combat phases mean multiple triggers. It goes on the stack and can be responded to.
   - The ability's controller is the player who controlled Mezzio Mugger when it
     triggered. If Mezzio Mugger leaves the battlefield or changes controllers before
     resolution, the ability still resolves under that controller, and the permission it
     creates remains with that player.
   - Resolution: exile the top card of **each player's** library, including the
     controller's, simultaneously. If a player's library is empty, that player exiles
     nothing; this is not drawing and does not cause a loss for an empty library. The
     cards are exiled face up (no "face down" wording) and become new objects in exile.
   - "You may play those cards this turn": creates a permission for the ability's
     controller to play the specific exiled cards until the end of the current turn.
     "Play" means play a land as a land or cast it as a spell, whichever is appropriate
     (CR 701.14b). Normal rules still apply: land drops are limited to one per turn,
     sorceries need the controller's main phase with an empty stack, creatures need
     sorcery timing unless they have flash, and so on (this is exactly the Gatherer
     ruling for this card). The permission does not let the player ignore timing or the
     land-drop limit.
   - Cards owned by opponents may be played by the controller of the trigger; when cast,
     the spell is controlled by that player and, if it resolves as a permanent, it enters
     under that player's control. When it leaves, it goes to its owner's graveyard (or
     the appropriate owner zone). If a card is not played by end of turn, it remains
     exiled and the permission expires.
   - "You may spend mana as though it were mana of any color to cast those spells": a
     mana-spending permission (CR 609.4b, 118.14). For the exiled spells only, the
     controller may spend any colored mana as though it were any color to pay the spell's
     costs; it does not change the spell's cost or the mana actually spent. It applies to
     the whole cost of casting that spell, including additional costs paid with mana, but
     not to playing the exiled cards as lands and not to activated abilities of other
     permanents. "Any color" covers the five colors; it does not by itself let colored
     mana pay a `{C}` requirement (that would need "any type", not "any color").
   - If a card is exiled by this trigger and the same card could also be played because
     of another permission, both permissions apply independently.
   - Copying the trigger creates a separate set of exiled cards and a separate permission;
     each copy exiles the current top card(s) at its own resolution.
   - No targets; the exiling is mandatory and happens even if the controller does not
     want the cards.
2. **Blitz `{2}{R}` (CR 702.152).** Blitz represents three abilities:
   - **Alternative cost:** you may cast Mezzio Mugger for `{2}{R}` instead of `{4}{R}`
     (CR 702.152a, 601.2b, 601.2f–h). This is still casting the spell: it goes on the
     stack, can be responded to and countered, and follows normal timing (sorcery speed
     for a creature). The spell's mana value remains 5 (the printed cost); blitz does not
     change its mana value. You cannot combine blitz with another alternative cost, and
     you cannot pay both.
   - **If the blitz cost was paid:** the permanent gains **haste** and gains **"When
     this permanent is put into a graveyard from the battlefield, draw a card."** while
     it is on the battlefield. These are static abilities (702.152a). The dies-draw
     triggers on death for **any** reason (combat, destroy, sacrifice, state-based
     action), not only the blitz sacrifice. It is a leaves-the-battlefield trigger using
     LKI; if the permanent had lost the granted ability before dying, it does not
     trigger.
   - **Sacrifice at the beginning of the next end step:** if the blitz cost was paid, a
     delayed triggered ability is created as the permanent is put onto the battlefield
     (CR 608.3g, 702.152a). At the beginning of the next end step it goes on the stack;
     its controller is the player who cast the spell. On resolution, that player
     sacrifices the permanent **only if it is still on the battlefield**. If it died,
     was exiled, was bounced or otherwise left the battlefield, nothing happens (the
     ruling says it stays where it is). If the permanent changed controllers, the
     delayed trigger's controller no longer controls it and cannot sacrifice it; the
     instruction does nothing. If the permanent was blinked, the original object is gone
     and the delayed trigger does nothing to the new object (CR 603.7c).
   - **"The next end step":** normally the end step of the turn it was cast. If it is
     cast during an end step after that step's beginning (e.g. with flash), the next end
     step is the following turn's. Extra end steps from extra turns are the next ones to
     occur.
   - **Copies:** if a creature enters as a copy of, or becomes a copy of, a creature whose
     blitz cost was paid, the copy does **not** have haste, is **not** sacrificed and its
     controller does **not** draw when it dies. This is because the copy did not pay the
     blitz cost; the granted abilities depend on that payment, which is not a copiable
     value. The engine must not carry the "blitz paid" flag onto copies.
   - **Countered spell:** if the blitz spell is countered, no permanent enters, no
     delayed sacrifice trigger is created, and no haste/dies-draw exists.
   - **Multiple blitz instances:** only one blitz alternative may be used; each instance
     refers only to the payment made for it.
3. **Choices:** whether to cast normally or for blitz; which exiled cards to play; whether
   to use the any-color mana permission; when to attack so the trigger happens. No
   targets.

### Edge cases and rules interactions

- **Empty library:** exiling from an empty library does nothing; no loss, no draw.
- **Lands among exiled cards:** may be played only during your main phase with an empty
  stack and only if you have not played a land this turn; the any-color clause does not
  apply to playing lands.
- **Sorceries/instants:** the exiled cards still obey their own timing; instant-speed
  cards can be cast whenever you have priority, sorceries only in your main phase with an
  empty stack.
- **Opponent's card ownership:** casting an opponent's card puts the spell under your
  control; the card's owner's graveyard receives it when it leaves. A permanent that
  becomes a commander or goes to a command zone follows normal rules.
- **Permission expiry:** unplayed cards stay exiled after the turn; the permission does
  not carry over.
- **Any-color mana:** applies only to casting those spells, not to lands, not to
  abilities, and not to `{C}` (unless the effect says "any type").
- **Attack trigger vs. put-onto-battlefield-attacking:** only a declared attack triggers.
- **Blitz sacrifice:** if the permanent is sacrificed by another effect before the end
  step, the delayed trigger later does nothing; the dies-draw still triggers on that
  death.
- **Blitz control change:** the delayed trigger's controller cannot sacrifice a permanent
  they don't control.
- **Blitz and blink:** the delayed trigger does nothing to the new object.
- **Blitz copy:** no haste/dies-draw/sacrifice on copies.
- **Dies-draw and LKI:** the trigger is a leaves-the-battlefield ability; use the state
  immediately before the permanent left.
- **Haste timing:** a blitzed permanent can attack the turn it enters (if combat remains)
  and can use `{T}` abilities despite summoning sickness.
- **Multiple Mezzio Muggers:** each attack trigger creates its own exiled set and
  permission; all sets are playable.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Attack-declared trigger pipeline | MISSING | `parsePhaseTriggers` has no combat triggers; bots have no generic attack trigger event. |
| Exile top card of each library simultaneously | MISSING | No "each player" library exile; both seats need empty-library tolerance. |
| Play/cast-from-exile permission with a set of objects and turn expiry | MISSING | No permission model in H or B. |
| "Spend mana as though any color" permission scoped to those spells | MISSING | Mana payment is color-exact; no spending permission. |
| Alternative cost (blitz) with `cast` path for both seats | MISSING | No alternative-cost pipeline; `canPlayCardNow`/casts use the printed cost only. |
| Granted haste + granted dies-draw tied to "blitz paid" | MISSING | No per-object cast-payment flags or granted abilities. |
| Delayed triggered ability at the next end step | MISSING | `trigger-stack` has no delayed triggers and no end-step scheduling per permanent. |
| Leaves-the-battlefield/dies trigger with LKI | MISSING | No general dies trigger; only narrow combat death handling. |
| Copy semantics that exclude non-copiable cast flags | MISSING | No copy model. |
| "Next end step" scheduling across turns/extra turns | MISSING | Phase scheduler is a simple enum with no delayed queue. |

### Verification required (both seats)

- H and B: attacking exiles exactly one top card of each player's library, face up, and
  an empty library exiles nothing without a loss.
- H and B: only the attacking player may play those cards, only this turn, and normal
  timing/land-drop rules apply.
- H and B: any-color mana can be spent to cast those spells but not to play lands and not
  for `{C}`.
- H and B: blitz is offered as an alternative cost, remains castable/counterable, keeps
  mana value 5, and grants haste + dies-draw.
- H and B: the delayed sacrifice trigger fires at the next end step and does nothing if
  the permanent left the battlefield or changed controllers.
- H and B: dies-draw triggers on any death, not only the blitz sacrifice.
- H and B: a copy of a blitzed creature has no haste, no dies-draw and no sacrifice.
- H and B: a countered blitz spell creates no permanent and no delayed trigger.
- H and B: multiple attackers/attack triggers each create independent exiled sets and
  permissions.

## 1009. Sacrifice

- **scryfall_id:** `652bd781-1a48-42c1-9aff-f9050a9285d6`
- **Name:** Sacrifice
- **Printing:** SUM 126 — Summer Magic / Edgar, uncommon
- **Cost / CMC:** `{B}` / 1
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

> As an additional cost to cast this spell, sacrifice a creature.
> Add an amount of {B} equal to the sacrificed creature's mana value.

### Abilities, statics and choices

1. **Instant timing.** Cast only any time the controller has priority (any turn, any
   phase, including during combat and on an opponent's turn), with the normal stack
   rules. It is a spell: it goes on the stack, can be responded to and countered, and
   resolves once.
2. **Additional cost: "As an additional cost to cast this spell, sacrifice a
   creature."**
   - The sacrifice is mandatory and is paid as part of casting (CR 601.2f, 601.2h). The
     player must control a creature and sacrifice exactly one; they cannot cast without
     sacrificing and cannot sacrifice more than one (the card's ruling states this
     explicitly).
   - The creature is chosen as the cost is paid, not as a target. Any creature the
     controller controls is eligible, including a tapped, summoning-sick or token
     creature. A creature the player doesn't control can't be sacrificed. A permanent
     with "can't be sacrificed" can't be used; if no other creature is available, the
     spell can't be cast.
   - The sacrifice happens before the spell is fully cast; opponents get priority only
     after the spell is on the stack with all costs paid. They cannot respond to the
     sacrifice to prevent the cast. If the spell is countered, the sacrifice is not
     refunded. Sacrificing triggers "whenever you sacrifice" abilities; those triggers are
     put on the stack after the spell is cast.
   - Because it is an additional cost, cost increases/reductions and other cost effects
     apply to the mana portion in the normal way; the sacrifice itself is not a mana
     cost and is not reduced.
3. **Resolution: "Add an amount of {B} equal to the sacrificed creature's mana
   value."**
   - Uses the sacrificed creature's **mana value** (CR 202.3) as it last existed on the
     battlefield (last known information; the creature is already gone as a cost). Mana
     value comes from its mana cost, not its power or color. A non-copy token has mana
     value 0 and adds nothing; a token that is a copy of a card uses the copied mana
     cost; a face-down permanent has no mana cost and adds 0; an animated land with no
     mana cost adds 0 (the Gatherer ruling for this card explicitly notes the animated
     land case); a transforming double-faced permanent uses its front face; a melded
     permanent uses the combined front faces; a split card uses the combined halves when
     not on the stack.
   - The player adds that many black mana to **their own mana pool** (CR 106.4). If the
     mana value is 0, nothing is added. The mana can be used immediately after the spell
     resolves; unspent mana empties at the end of the current step or phase (CR 106.4).
   - The mana addition is part of the spell's resolution. If the spell is countered or
     otherwise doesn't resolve, no mana is added. If a replacement effect modifies the
     mana added (e.g. an effect that changes mana production), apply it.
   - The spell has no targets, so there is no target-legality check. It can be cast with
     an empty stack or in response to anything.
   - The caster is the player who gets the mana; the sacrificed creature's owner may be
     different (e.g. a stolen creature), but the mana goes to the caster.
4. **Choices:** which creature to sacrifice. No target, no mode, no alternative cost.

### Edge cases and rules interactions

- **Exactly one:** cannot cast with zero creatures and cannot sacrifice two; the ruling
  is explicit.
- **Mana value of special objects:** token (0 unless a copy of a card), face-down (0),
  animated land with no mana cost (0), DFC (front face), meld (combined), split (combined
  halves off the stack). {X} in a mana cost is 0 for a permanent's mana value.
- **LKI:** the mana value is read from the sacrificed creature's last battlefield state;
  the creature is already in the graveyard.
- **Cost timing:** the sacrifice is a cost; opponents cannot kill the creature in
  response to stop the cast. They can respond to the spell after it is cast.
- **Triggers:** sacrificing triggers "whenever you sacrifice a creature" and "whenever a
  creature dies" (if the sacrifice moves it to the graveyard) before the spell resolves.
- **Countered:** sacrifice stays; no mana.
- **Mana pool:** black mana only; it does not become any color and empties at the end of
  the step/phase.
- **Stolen creature:** the owner's creature can be sacrificed if you control it; the
  mana goes to you.
- **Replacement effects on the sacrifice:** if a replacement changes where the sacrificed
  creature goes, it still counts as sacrificed for the cost; its mana value is still read
  via LKI.
- **Cannot be prevented?** The mana addition is not damage/life; normal mana rules apply.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Additional-cost pipeline (sacrifice a creature) shared by H and B | MISSING | `canPlayCardNow` and bots price only the printed mana cost. |
| Mana-value computation from LKI (tokens, copies, face-down, DFC, meld, split) | PARTIAL | `cmc` exists for catalog cards; no live LKI MV model for tokens/copies/face-down. |
| Sacrifice-as-cost event and triggers | MISSING | No sacrifice cost engine or generic "you sacrifice" trigger bus. |
| Mana added to a player's pool from a resolving spell | PARTIAL | Mana pool objects exist, but no resolver effect "add N black" from an arbitrary spell. |
| No-target spell resolution | Existing | Normal spell resolution path exists, but the effect is not implemented. |
| Token/copy identity for mana value | MISSING | No token/copy model in either seat. |

### Verification required (both seats)

- H and B: cannot cast without a creature; exactly one is sacrificed; no second
  sacrifice.
- H and B: mana added equals the sacrificed creature's mana value, read after the
  creature is gone (LKI).
- H and B: non-copy token and animated land with no mana cost add 0; a token copy of a
  5-drop adds 5; a face-down creature adds 0.
- H and B: the black mana is added to the caster's pool and empties at end of
  step/phase.
- H and B: a countered spell leaves the creature sacrificed and adds no mana.
- H and B: sacrifice triggers fire; opponents cannot respond to the cost before the
  spell is cast.

## 1010. Stocking the Pantry

- **scryfall_id:** `50e95c7b-f0b2-4276-8c5e-4191b7ba35d1`
- **Name:** Stocking the Pantry
- **Printing:** BLB 194 — Bloomburrow, uncommon
- **Cost / CMC:** `{G}` / 1
- **Type line:** Enchantment
- **Colors / identity:** green / `G`
- **P/T:** none
- **Keywords (catalog):** none
- **Oracle text:**

> Whenever you put one or more +1/+1 counters on a creature you control, put a supply counter on this enchantment.
> {2}, Remove a supply counter from this enchantment: Draw a card.

### Abilities, statics and choices

1. **Triggered ability: "Whenever you put one or more +1/+1 counters on a creature you
   control, put a supply counter on this enchantment."**
   - Trigger event: the controller of Stocking the Pantry ("you") puts one or more +1/+1
     counters on a creature they control. It triggers once per creature that receives one
     or more +1/+1 counters in a single event; a single instruction that puts multiple
     +1/+1 counters on one creature is one event and triggers once, while a single
     instruction that puts counters on two creatures at once produces two occurrences and
     therefore two triggers (CR 603.2c: an ability can trigger repeatedly if one event
     contains multiple occurrences). This is the same class as "Whenever one or more
     +1/+1 counters are put on a creature you control" (cf. Simic Ascendancy).
   - "You put" is the player performing the counter placement, not merely the controller
     of the creature. If an opponent's effect puts counters on your creature, it does not
     trigger (that opponent put them). If your own spell/ability puts counters on an
     opponent's creature, it does not trigger (the creature is not one you control). A
     replacement effect that adds counters to an event (e.g. Hardened Scales or Doubling
     Season) does not change who is putting them; the original event's player still is,
     so the trigger count is unchanged by the extra counters.
   - A creature that enters the battlefield with +1/+1 counters counts: the object's
     controller puts those counters on it as it enters (CR 122.6, 122.6a), so the trigger
     fires. This is confirmed by the analogous Simic Ascendancy ruling.
   - The trigger fires for +1/+1 counters put on any creature you control, including a
     creature that is also Stocking the Pantry if it has become a creature (e.g. an
     animation effect). It does not fire for -1/-1 counters, loyalty counters, supply
     counters, keyword counters or other counter types.
   - It goes on the stack and resolves: put one supply counter on Stocking the Pantry. A
     supply counter is a named counter with no inherent rules meaning (CR 122.1); it is
     not a +1/+1 counter and does not alter P/T. If Stocking the Pantry is no longer on
     the battlefield when the trigger resolves, the instruction can't be performed and
     nothing happens. If it is still on the battlefield (including phased-in), add one
     supply counter, subject to counter-placement replacement effects (e.g. Doubling
     Season doubles the supply counters; Hardened Scales does not, because the counters
     are not +1/+1 counters on a creature).
   - Multiple copies of Stocking the Pantry each trigger separately for the same
     counter-placement event. Multiple triggers from one event are put on the stack in
     APNAP order and resolve one at a time.
   - If the trigger is countered (e.g. Stifle), no supply counter is put on.
   - If the source leaves the battlefield before the trigger resolves, the trigger still
     resolves but cannot put a counter on the now-nonexistent permanent; it does nothing.
2. **Activated ability: "{2}, Remove a supply counter from this enchantment: Draw a
   card."**
   - It is an activated ability, not a mana ability: it uses the stack, can be responded
     to, and can be activated any time its controller has priority.
   - Cost: `{2}` generic mana and remove one supply counter from Stocking the Pantry. It
     can be activated only if Stocking already has at least one supply counter. Removing
     the counter is a cost; it happens at activation, cannot be responded to separately,
     and is not refunded if the ability is countered.
   - Resolution: draw one card. The effect does not depend on the source, so if Stocking
     the Pantry leaves the battlefield before resolution, the player still draws (the
     ability is already on the stack).
   - The supply counters are a separate counter kind from +1/+1 counters. If Stocking is
     also a creature with +1/+1 counters, "remove a supply counter" must specifically
     remove a supply counter, never a +1/+1 counter. If it somehow has multiple counter
     kinds, the cost removes one supply counter by name.
   - If an effect removes all counters or all supply counters from it, the ability can no
     longer be activated (no supply counter to remove).
   - If an effect would prevent counters from being removed or would replace the removal,
     pay attention; the cost must still be paid as specified.
3. **Choices:** which +1/+1 counter event to respond to is automatic; the only choices are
   whether to activate the second ability and when. No targets, no modes.

### Edge cases and rules interactions

- **Enters with counters:** a creature that enters with +1/+1 counters causes the trigger
  (controller puts the counters; CR 122.6a).
- **Multiple creatures at once:** "put a +1/+1 counter on each creature you control"
  creates one trigger per creature (multiple occurrences in one event; 603.2c). "Put
  three +1/+1 counters on target creature" creates one trigger.
- **Opponent puts counters on your creature:** no trigger, because "you" did not put
  them.
- **You put counters on an opponent's creature:** no trigger, because it isn't a
  creature you control.
- **Replacement/doubling:** a replacement effect that increases the number of +1/+1
  counters does not add extra triggers; the event is still one counter-placement event.
  A replacement effect that increases the supply counter placement does add extra supply
  counters.
- **Counter type isolation:** supply counters are not +1/+1 counters for effects that
  care about +1/+1 counters and vice versa. The current single numeric `counters` field
  cannot represent this.
- **Source leaving:** the trigger and the activated ability resolve independently of the
  source; the trigger can't add a counter if the source is gone, but the activated
  ability still draws if it was activated and then the source left.
- **Phasing:** a phased-out Stocking is treated as though it doesn't exist for some
  effects; the engine must decide whether a counter can be put on it at trigger
  resolution. The safe model is to require the source to be a currently-existing
  permanent on the battlefield.
- **Copy/token:** a token copy of Stocking has the same abilities; supply counters on a
  token permanent cease to exist when the token leaves.
- **Multiple Stockings:** each triggers on the same event; each has its own supply
  counters.
- **Counter removal as a cost:** if the ability is countered, the supply counter is still
  removed. If the draw is replaced (e.g. an effect replaces drawing), the replacement
  applies.
- **Empty library:** drawing from an empty library loses the game as a state-based action
  (and the draw attempt happens); no special handling for this card beyond normal draw.

### Shared primitives needed

| Capability | State | Notes |
| --- | --- | --- |
| Typed counter store per permanent (supply vs. +1/+1 vs. loyalty) | MISSING | Table and bot each keep one numeric `counters` field, reused as loyalty. |
| Counter-placement event with "player who put" and object identity | MISSING | No shared counter event bus. |
| "Whenever you put one or more +1/+1 counters on a creature you control" trigger, once per occurrence | MISSING | No such trigger; `parsePhaseTriggers` is upkeep/end only. |
| Counter-removal cost for an activated ability | MISSING | No typed counter cost. |
| Counter-placement replacement/doubling effects | MISSING | No replacement layer. |
| Source-on-battlefield check at trigger resolution | PARTIAL | Some trigger paths exist, but no general check. |
| Activated ability with mana + counter-removal cost | MISSING | Only fixed mana/tap abilities exist. |
| Draw effect from an activated ability, source-independent | PARTIAL | Draw is parsed but not wired to arbitrary activated abilities. |

### Verification required (both seats)

- H and B: one trigger per creature receiving +1/+1 counters in one event; one trigger
  for multiple +1/+1 counters on one creature.
- H and B: a creature entering with +1/+1 counters triggers.
- H and B: counters put by an opponent or on an opponent's creature do not trigger.
- H and B: a supply counter is added to Stocking, not a +1/+1 counter; supply and +1/+1
  counters are separately tracked.
- H and B: `{2}` + remove one supply counter draws a card; it cannot be activated with
  zero supply counters; the counter is gone even if the ability is countered.
- H and B: the draw still happens if Stocking leaves after the ability is activated.
- H and B: multiple Stockings each trigger; Doubling Season doubles supply counters;
  Hardened Scales does not apply to supply counters.
- H and B: if Stocking is gone at trigger resolution, no supply counter is added.

## Consolidated shared-primitive map

The identifiers are for the implementation plan; one shared module per primitive is
expected, used by both seats.

| ID | Primitive | Rows | State |
| --- | --- | --- | --- |
| P-01 | Typed counter store and counter events (kind, count, who put them, object identity) | 1004, 1010 | MISSING |
| P-02 | Trigger pipeline for enters, attacks, dies, counter placement and zone changes, with ability-controller capture | 1001, 1005, 1007, 1008, 1010 | MISSING (only narrow paths) |
| P-03 | Continuous ability layer (grant/remove keywords and abilities, layer 6) with type/subtype/control filters | 1001, 1004, 1007, 1008 | MISSING |
| P-04 | Layer-ordered P/T engine, including CDAs (`*`, greatest mana value) and counters | 1004, 1007 | MISSING |
| P-05 | Token creation with full characteristics and token-doubling/replacement effects | 1001 | PARTIAL |
| P-06 | Combat model: blockers declared, blocker→attacker map, flying/reach/trample, block restrictions | 1001, 1003, 1004, 1007 | PARTIAL |
| P-07 | Activated-ability cost engine: mana + tap any `<subtype>`, sacrifice source, sacrifice named permanents, remove typed counter | 1003, 1005, 1010 | MISSING |
| P-08 | Target engine: "any target" (creature/player/planeswalker/battle), combat-relative targets, protection/hexproof/shroud | 1003, 1005 | PARTIAL |
| P-09 | Last-known information and source-left-zone resolution | 1003, 1009 | MISSING |
| P-10 | Damage prevention shields (per target, per turn, stacking, ordering, unpreventable) | 1005 | MISSING |
| P-11 | Alternative and additional casting costs (blitz; sacrifice a creature) and payment events | 1008, 1009 | MISSING |
| P-12 | Play/cast-from-exile permission with per-object set, turn expiry and any-color mana | 1008 | MISSING |
| P-13 | Exile top card of each player's library, simultaneous and empty-library safe | 1008 | MISSING |
| P-14 | Graveyard permanent-card count as a continuous condition (not "descended this turn") | 1004 | PARTIAL |
| P-15 | Delayed triggered abilities ("at the beginning of the next end step") and phase scheduling | 1008 | MISSING |
| P-16 | Mana-value calculation from LKI and special objects (token, copy, face-down, DFC, meld, split) | 1007, 1009 | PARTIAL |
| P-17 | Mana added to a player's pool from a resolving effect | 1009 | PARTIAL |
| P-18 | Exact-name search from library to battlefield with "may fail to find" | 1003 | MISSING |
| P-19 | Copy semantics and non-copiable cast/payment flags | 1007, 1008, 1010 | MISSING |
| P-20 | Non-playable/front-card classification and deck/import rejection | 1002, 1006 | MISSING |

## Why these cards cannot be promoted from this audit

- Row 1001 needs a continuous layer-6 grant, token characteristics and trample
  enforcement that do not exist.
- Rows 1002 and 1006 are not playable cards; they need a classification/exclusion
  primitive, not a rules implementation.
- Row 1003 needs combat-relative targeting, LKI resolution, sacrifice costs and an
  exact-name tutor; none exist.
- Row 1004 needs continuous graveyard-count bonuses, trample and a block restriction in
  both seats.
- Row 1005 needs non-`{T}` tap-as-cost, "any target" and prevention shields.
- Row 1007 needs CDA power and reach/flying enforcement.
- Row 1008 needs attack triggers, exile-play permissions, any-color mana and blitz with
  delayed sacrifice.
- Row 1009 needs an additional-cost sacrifice and LKI mana value.
- Row 1010 needs typed counters, a counter-placement trigger and a counter-removal cost.

All ten rows stay `pending` until the shared primitives exist and behavioral tests for
both the human and bot seats cover the abilities, choices, timing and edge cases above.
