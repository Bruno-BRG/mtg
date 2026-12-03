# Batch 9 — Slice 09 audit (data rows 881–890)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 881–890 excluding
  the header (batch 9, slice 9). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, keywords, rarity, set and collector number were read from that table by
  `scryfall_id`. All ten rows resolve; none is missing from the catalog.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Ledger caveat:** `pending` in `coverage.csv` only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` here does not
  imply it is supported. None of these ten should be marked `verified` by this audit.

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 881 | Sleight of Hand | `80dea5c0-ada3-488a-9f2b-f895b92c762f` | WOE 67, common |
| 882 | Clear a Path | `3738b0d1-06c0-4d6d-a307-478d994ff36e` | M15 136, common |
| 883 | Infernal Rebirth | `a09895d1-b41f-4dc6-aefa-774795d28e56` | MSC 537, common |
| 884 | Fallow Earth | `44b02b12-415c-49f4-9f60-fa53beb4216f` | 6ED 227, uncommon |
| 885 | Darksteel Mutation | `6e776a1e-266d-4b30-83da-be4721a55ed2` | SOC 142, uncommon |
| 886 | Utvara Hellkite | `df459109-d6ab-4b1d-9570-c7677ff4a014` | RVR 129, mythic |
| 887 | Tar Pit Warrior | `e1283190-094e-4a9f-bf67-f9fd05778744` | VIS 70, common |
| 888 | Irreverent Revelers | `55405dca-3555-45ff-be1c-e276fe1a0c2e` | THB 143, common |
| 889 | Deathrender | `ea48de8d-edcd-414e-b630-473af2d95abe` | CNS 197, rare |
| 890 | Isleback Spawn | `e769b1b2-c2a9-4db1-bf1f-01863aa2cd0b` | SHM 40, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors and `{C}`; `canPayMana` /
    `spendMana` spend from a six-color pool. It covers printed costs only, not
    activated-ability or additional costs.
  - `cardHasKeyword` is a text/keyword-column matcher; it detects strings such as
    Flying, Deathtouch, Lifelink, Haste, Shroud but does not enforce them.
  - `getEffectiveCreaturePower(card, counters)` adds a single numeric `counters` field.
    There is no typed counter store, no layer pipeline, and no static conditional P/T.
  - `parsePhaseTriggers` matches only "at the beginning of your/each upkeep|end step".
    There is **no** cast / ETB / attack / becomes-target / dies / cycle trigger bus.
  - `parseCardEffects` is a text tagger, not a resolver. It emits only draw, life,
    scry, surveil, land-only tutor, token (name/count/isTreasure), proliferate,
    destroy/exile/bounce text, counter-spell and damage. It has no destroy resolver
    with type/keyword filters, no return-from-graveyard, no put-on-top-of-library, no
    modal choice and no continuous effects.
  - `getTargetingSpec` runs only for instants/sorceries and knows destroy / exile /
    bounce / damage to **permanents only**; there are no keyword, controller or zone
    filters.
  - Classifiers only: `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTokenCard`,
    `isInstantSpeed`.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`: mana production for a fixed card list.
  - `land-search`: basic/forest search for Sakura-Tribe Elder and Wood Elves; leaves
    the shuffle to the caller, has no cycling/landcycling activation, no discard cost,
    no reveal step.
  - `equipment`: prices an Equip cost and models only "Equipped creature has
    <keyword>" grants (haste/shroud/hexproof) plus equip timing and target legality.
    It deliberately has **no** +N/+M stat modification, no dies trigger, no attach
    through a non-equip effect, and no Aura model.
  - `recursion-power`: Eternal Witness return-one-card-from-graveyard-to-hand plus a
    Goreclaw cost reducer. Single-target, card-specific.
  - `rhonas`: a useful zone-aware activation shape (eternalize exiles from graveyard),
    but card-specific.
  - `battlefield-entries`: The Great Henge only, with an explicit "no replacement
    effects" disclaimer.
  - `trigger-stack`: `apnapOrder` / `putTriggersOnStack` / `resolveTop` order pending
    triggers but have **no** event source, no targeting, no intervening-if recheck.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones are plain arrays: `library` (index 0 = top, append = bottom), `hand`,
    `battlefield`, `graveyard`, `exile`, `commandZone`, `stack`.
  - `ScryModal` inspects the top up to five and assigns each to top/bottom/graveyard;
    it cannot put an inspected card into hand.
  - `LibrarySearchModal` moves a searched card to hand or battlefield; it is a search,
    not a "look at a fixed top-N set".
  - `equippedMap: Record<equipUid, creatureUid>` models Equipment attachment only.
  - There is no Aura, no dies trigger, no +N/+M equipment bonus, no layer pipeline,
    no token with full characteristics, no library-top destination, and no shroud /
    hexproof / indestructible enforcement outside `equipment.ts`.
- `resources/js/lib/botEngine.ts`
  - Per-opponent `library`, `hand`, `graveyard`, `exile`, `commandZone`, `battlefield`;
    a colored pool; narrow custom effect union; one numeric counter field.
  - Combat is a heuristic; it recognises flying only when attacking and has no reach,
    first strike, trample, shroud/hexproof/indestructible, defender, dies trigger,
    attack trigger, ETB trigger, equipment stat bonus, cycling or landcycling.

---

## 881. Sleight of Hand

- **scryfall_id:** `80dea5c0-ada3-488a-9f2b-f895b92c762f`
- **Cost / CMC:** `{U}` / 1
- **Type line:** Sorcery
- **Colors / identity:** blue / `U`
- **Keywords:** none
- **Oracle text:**

> Look at the top two cards of your library. Put one of them into your hand and the other on the bottom of your library.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Cast only during the controller's main phase, on
   their turn, with an empty stack unless another effect grants flash. It is put on
   the stack, can be countered, and resolves once.
2. **"Look at the top two cards" is private information, resolved on resolution.** The
   controller—not the opponent—sees the cards. This is a *look*, not a *reveal*: no
   card is shown publicly. If the library has fewer than two cards, look at as many as
   there are. If it is empty, look at nothing. Nothing happens until the spell
   resolves; if it is countered, no look occurs.
3. **Mandatory single choice: one card to hand, the other to the bottom.** The spell
   does not offer "may"; with two cards looked at, exactly one goes to hand and the
   other to the bottom. With one card, that card goes to hand and there is no "other".
   With zero, no action.
4. **The hand destination is a "put into hand" zone change, not a draw.** It must not
   feed "whenever you draw a card" triggers, must not count as drawing, and is not
   modified by draw replacement effects. It *is* subject to replacement effects that
   replace cards being put into a hand (e.g. "if a card would be put into your hand,
   exile it instead").
5. **The bottom destination puts the card under every other card of the library.** In
   this card there is only one card to place, so relative bottom order is irrelevant;
   a replacement effect that changes the put-into-library action still applies.
6. **No other choices and no targets.** There is no target, no mode, no X, and no
   additional cost. The only player decision is which of the two looked-at cards goes
   to hand.
7. **Copy/stack interaction.** If the spell is copied, each copy resolves separately
   and looks at the top of the library *at its own resolution*; the second copy sees
   the top two remaining after the first copy resolved.

### Edge cases

- Library has exactly 2 cards: one to hand, one to bottom.
- Library has exactly 1 card: it goes to hand; no card is put on the bottom.
- Library is empty: the spell resolves and does nothing.
- The two cards looked at are never revealed to the opponent; a bot must not use
  information from the look to pick its own line if it is not the controller.
- The chosen card may have a "when this card is put into your hand" trigger; it
  triggers.
- A replacement effect that replaces the hand destination (exile instead) still
  leaves the other card to be put on the bottom.
- If the spell is countered, no card is looked at or moved.
- If an effect shuffles or otherwise changes the library while the spell is on the
  stack, resolution looks at the library's current top two.
- Putting one card on the bottom while the library has only the two looked-at cards
  leaves the chosen card on top of the single remaining card.

### Shared primitives needed

- **[partial]** `ScryModal` already inspects the top up to five and can send cards to
  top/bottom/graveyard. It cannot send a looked-at card to hand; a shared
  "look at top N, choose one to hand, rest bottom" resolver must be added and used by
  **H** and **B**.
- **[new]** private-information boundary: only the controller's seat may see the
  looked-at cards; the bot must not learn them when it is not the controller.
- **[new]** "put into hand" as a zone change distinct from drawing, so draw triggers
  and draw replacement effects do not fire.
- **[existing]** library array with index 0 = top and append = bottom, and `setHand`.
- **[new]** shared bot policy for choosing the better of the two cards (value, curve,
  color fixing); **H** picks explicitly.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{U}`.

---

## 882. Clear a Path

- **scryfall_id:** `3738b0d1-06c0-4d6d-a307-478d994ff36e`
- **Cost / CMC:** `{R}` / 1
- **Type line:** Sorcery
- **Colors / identity:** red / `R`
- **Keywords:** none
- **Oracle text:**

> Destroy target creature with defender.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Main phase, own turn, empty stack unless granted
   flash; put on the stack, can be countered, resolves once.
2. **Exactly one target, chosen at cast (CR 601.2c).** "Target creature with defender"
   may be controlled by any player, including the caster.
3. **"With defender" is a targeting restriction only (CR 702.3, 115.1).** Defender is
   a static ability meaning "This creature can't attack". It is checked when targets
   are chosen. A creature that "can attack as though it didn't have defender" still
   has defender and remains a legal target.
4. **On resolution the target is destroyed if it is still a legal target.** Because the
   restriction was a targeting requirement, losing defender after being targeted does
   **not** stop the destruction; the creature is still destroyed. If the target has
   left the battlefield, become phased out, gained protection from red, or otherwise
   become an illegal target, the spell fails to resolve.
5. **"Destroy" is a specific action, not damage and not sacrifice (CR 701.7).** It can
   be replaced by regeneration or prevented by indestructible / "can't be destroyed".
   An indestructible creature with defender is a legal target but is not destroyed.
6. **Protection from red in response makes the target illegal.** Clear a Path is a red
   spell; if the target gains protection from red before resolution, it can no longer
   be targeted by it and the spell fizzles.
7. **No modes, no X, no additional costs, no choice to decline.** The caster must
   choose a legal target to cast.

### Edge cases

- Target is an indestructible defender: legal target, destroy does nothing, creature
  survives.
- Target loses defender after being targeted but stays on the battlefield: still
  destroyed.
- Target is sacrificed or bounced in response: illegal target, spell fizzles.
- Target gains protection from red in response: illegal target, spell fizzles.
- Target is a creature token with defender: destroyed; the token ceases to exist.
- Target is a face-down 2/2 with no defender: not a legal target.
- Target is an animated land or animated artifact with defender: it is a creature and
  can be targeted.
- Two Clear a Paths target the same defender: the first resolves and destroys it; the
  second fizzles.
- A creature that "can attack as though it didn't have defender" is still a legal
  target.
- A defender with hexproof/shroud cannot be targeted by the spell at all.

### Shared primitives needed

- **[new]** keyword-filtered permanent targeting. `getTargetingSpec` is type-blind and
  has no defender/keyword filter.
- **[partial]** `parseCardEffects` emits a `destroy_or_exile_target` node with a
  description, but it has no keyword filter, no controller filter and no destroy
  resolver.
- **[new]** shared destroy resolver: indestructible, regeneration / "can't be
  destroyed" replacement, and illegal-target handling on resolution.
- **[new]** protection (including protection from a color) as a targeting and
  resolution gate for both seats.
- **[new]** shared **H**/**B** target legality and bot target policy for defenders.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{R}`.

---

## 883. Infernal Rebirth

- **scryfall_id:** `a09895d1-b41f-4dc6-aefa-774795d28e56`
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **Keywords (catalog):** Landcycling, Basic landcycling, Typecycling, Cycling
- **Oracle text:**

> Return one or two target creature cards from your graveyard to your hand.
> Basic landcycling {2} ({2}, Discard this card: Search your library for a basic land card, reveal it, put it into your hand, then shuffle.)

### Abilities, triggers, statics and choices

1. **Instant timing (CR 304.1).** Cast any time the controller has priority, on any
   turn, including during combat and in response to other spells/abilities; put on the
   stack, can be countered, resolves once.
2. **"One or two target creature cards" — the number is chosen at cast.** The caster
   selects one or two targets, each of which must be a **creature card** in the
   **caster's own graveyard** at the moment targets are chosen. The same card cannot be
   chosen twice. The caster cannot target an opponent's graveyard, a noncreature card,
   or a card in another zone.
3. **"Creature card" uses the card's characteristics in the graveyard.** A card whose
   front face is a creature is a creature card there; a card that is only a creature
   while on the battlefield (e.g. a noncreature permanent that became a creature) is
   not a creature card in the graveyard. Face/split handling must use the card's
   graveyard-facing characteristics (the catalog stores one merged row per
   `scryfall_id`; see the catalog-gap note in the batch-009 slice-01 audit).
4. **Resolution returns the chosen cards to hand.** This is a zone change from
   graveyard to hand, not a draw: it does not trigger "whenever you draw" effects and
   is not subject to draw replacement effects, but it is subject to "if a card would be
   put into your hand" replacements.
5. **Multi-target resolution uses "as much as possible" (CR 608.2b).** If one of the
   two targets is no longer legal at resolution (e.g. exiled in response), the spell
   still resolves and returns the remaining legal target(s). If **all** targets are
   illegal, the spell fails to resolve.
6. **Basic landcycling is a cycling variant and an activated ability (CR 702.29,
   702.30).** It functions only while Infernal Rebirth is in its **owner's hand**:
   - Cost, paid on activation: `{2}` generic, **and discard this card**. The discard
     is a cost, happens immediately, cannot be responded to, and is not undone if the
     ability is countered.
   - It is an activated non-mana ability: uses the stack, can be responded to and
     countered, and may be activated any time its controller has priority on any turn.
   - Resolution: search the controller's library for a **basic land card** (any card
     with the Basic supertype), reveal it, put it into hand, then shuffle. The player
     may fail to find even if a basic land exists. If nothing is found, no card is
     revealed but the library is still shuffled.
   - The discard is a real discard for "whenever you cycle or discard" triggers and
     "whenever you activate an ability" triggers.
7. **No X, no modes, no additional costs** beyond the cycling activation.

### Edge cases

- Only one creature card in the graveyard: the caster may target it once ("one or
  two") and gets it back.
- Two targets, one exiled in response: the other is still returned.
- Two targets, both exiled in response: the spell fizzles.
- Target chosen, then moved from graveyard to hand by another effect in response:
  illegal on resolution; the spell returns only remaining legal targets.
- Cannot target a noncreature card, even one that was a creature on the battlefield.
- Cannot target the same card twice.
- Returning a card to hand does not trigger draw triggers.
- Cycling with no basic land in library: legal, fail to find, shuffle.
- Cycling while the library is empty: legal, search finds nothing, shuffle.
- Cycling is responded to with the card already discarded; countering the ability does
  not return it to hand.
- If a replacement effect exiles the card instead of discarding it, the cycling
  ability still resolves but discard-based triggers that require a real discard do not
  fire.
- Casting Infernal Rebirth and later cycling a second copy is legal.
- If the spell is copied, the copy keeps the same targets; it returns still-legal
  targets independently.

### Shared primitives needed

- **[new]** graveyard-card targeting with an owner filter ("your graveyard") and a
  card-type filter ("creature card"), plus "one or two" target-count selection.
  `getTargetingSpec` has no graveyard targets.
- **[partial]** `recursion-power` already returns one card from a graveyard to hand
  (Eternal Witness). Generalize it to 1–2 targets, an owner filter, and
  as-much-as-possible multi-target resolution shared by **H** and **B**.
- **[new]** multi-target resolution that survives partial illegality.
- **[new]** basic landcycling: an activated ability from hand with a `{2}` +
  discard-this-card cost, instant-speed timing, stack interaction, reveal step and
  shuffle. Share it with the other basic-landcycling cards in this batch family.
- **[partial]** `land-search` performs the basic-land search but needs the cycling
  wrapper, reveal step and shuffle coordination.
- **[new]** discard-as-cost event bus (cycling triggers "discard" and "cycle").
- **[new]** typed card-characteristic check in the graveyard (creature card), face-aware.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{3}{B}` and `{2}`.

---

## 884. Fallow Earth

- **scryfall_id:** `44b02b12-415c-49f4-9f60-fa53beb4216f`
- **Cost / CMC:** `{2}{G}` / 3
- **Type line:** Sorcery
- **Colors / identity:** green / `G`
- **Keywords:** none
- **Oracle text:**

> Put target land on top of its owner's library.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Main phase, own turn, empty stack unless granted
   flash; put on the stack, can be countered, resolves once.
2. **Exactly one target land, chosen at cast.** "Target land" may be any land
   permanent controlled by any player, including the caster's own lands.
3. **Target legality at resolution.** If the land is no longer a land permanent (left
   the battlefield, phased out, gained protection from green, became an illegal
   target), the spell fails to resolve.
4. **The effect is a zone change, not destruction (CR 400.7, 701.7).** "Put ... on top
   of its owner's library" moves the permanent from the battlefield to the library.
   Indestructible does not prevent it, regeneration does not replace it, and
   "can't be destroyed" does not stop it. It is not damage and not sacrifice.
5. **"Its owner's library", not its controller's.** If the land has changed controller
   (e.g. a stolen land), the card goes to its **owner's** library. Owner is a
   characteristic of the card; controller is who currently controls the permanent.
6. **A land token does not go to the library.** A token that leaves the battlefield
   ceases to exist (CR 111.7), so a token land is removed rather than placed on top of
   a library, but its leaves-the-battlefield triggers still fire.
7. **The moved card becomes the new top card of that library.** Ordering is absolute:
   it is above all other cards. A replacement effect on "put into a library" applies.
8. **Leaving the battlefield triggers apply.** The land leaving the battlefield
   triggers any "when this land leaves the battlefield" abilities.
9. **No modes, no X, no additional costs, no optional choice.**

### Edge cases

- Target an opponent's land: it goes on top of that opponent's library.
- Target your own land (e.g. to replay it or to deny a draw): legal; the land goes on
  top of your library.
- Target an animated land that is also a creature: still a land, legal; it is moved.
- Target a land token: it ceases to exist instead of entering a library.
- Target a land with hexproof/shroud: cannot be targeted by the spell.
- Target is sacrificed or destroyed in response: illegal at resolution, fizzles.
- A second Fallow Earth targeting the same land after the first resolved: the land is
  no longer on the battlefield, so the second fizzles.
- Replacement effect "if a land would be put into a library, ..." applies.
- The card on top can be drawn next, which may matter for "draw" effects.
- In multiplayer, if the owner has left the game, the card is removed from the game
  rather than placed in a library (state-based cleanup).
- Indestructible land: still moved; indestructible is irrelevant.

### Shared primitives needed

- **[new]** land targeting for any controller with hexproof/shroud/protection checks;
  `getTargetingSpec` has no type/controller filters.
- **[new]** move-permanent-to-owner's-library-top action, distinct from destroy/return
  to hand, with replacement effects and leaves-the-battlefield triggers.
- **[new]** token-ceases-to-exist handling when a token leaves the battlefield for a
  hidden zone.
- **[new]** explicit owner vs controller tracking on permanents and zone changes.
- **[existing]** `library` array; prepending the card models "top".
- **[new]** shared **H**/**B** target policy (deny a land drop / strand a top deck vs
  self-bounce).
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{2}{G}`.

---

## 885. Darksteel Mutation

- **scryfall_id:** `6e776a1e-266d-4b30-83da-be4721a55ed2`
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Enchantment — Aura
- **Colors / identity:** white / `W`
- **Keywords (catalog):** Enchant
- **Oracle text:**

> Enchant creature
> Enchanted creature is an Insect artifact creature with base power and toughness 0/1 and has indestructible, and it loses all other abilities, card types, and creature types.

### Abilities, triggers, statics and choices

1. **Aura spell and "Enchant creature" (CR 303.4).** The spell targets a creature on
   cast. If all its targets are illegal at resolution, it does not resolve. If it
   resolves, it enters the battlefield attached to that creature. If the enchanted
   permanent stops being a creature, the Aura is put into its owner's graveyard as a
   state-based action (CR 704.5m).
2. **Layer 4 — type-changing continuous effect.** The enchanted creature's card types
   become **artifact** and **creature**, and its creature type becomes **Insect**; it
   loses all other card types and creature types. Per the printed wording, it does not
   remove supertypes (e.g. legendary) or non-creature subtypes; those must be handled
   by the layer engine rather than assumed removed.
3. **Color is unchanged.** The effect does not set or remove color. A green creature
   becomes a green Insect artifact creature, still affected by color-based effects.
4. **Layer 6 — ability removal plus indestructible grant.** The creature loses all
   other abilities (activated, triggered and static), and the Aura grants
   **indestructible**. Because both happen in layer 6, timestamp ordering decides the
   result; the intended outcome is that the Aura's grant survives, so the creature is
   indestructible.
5. **Layer 7b — base power and toughness 0/1.** This sets the *base* P/T. It does not
   erase counters or other modifiers; those apply afterward in layer 7c. A creature
   with two +1/+1 counters is a 2/3; an anthem +1/+1 makes it 1/2; -1/-1 counters can
   still reduce it to 0 toughness and kill it as a state-based action.
6. **Indestructible (CR 702.12).** The creature cannot be destroyed by "destroy"
   effects and is not destroyed by lethal damage. It can still be sacrificed, exiled,
   returned to hand, put on top of a library, have its toughness reduced to 0 or less,
   or be affected by "dies" only if it actually reaches the graveyard.
7. **The Aura is itself a permanent.** Destroying/exiling the Aura ends every effect:
   the creature reverts to its printed types, abilities and P/T, and loses
   indestructible if the Aura was the only source.
8. **No choices and no additional costs.** The only decision is the creature targeted
   when casting.

### Edge cases

- A creature with a dies trigger loses that ability while enchanted; if it dies while
  still enchanted (e.g. sacrificed), the removed dies trigger does not fire.
- A lord/static ability is removed, so other creatures lose the bonus it granted.
- An activated ability is removed; it cannot be activated while enchanted.
- +1/+1 and -1/-1 counters continue to apply on top of the 0/1 base.
- An anthem or other +N/+N effect continues to apply on top of the base.
- Multiple Darksteel Mutations attached: each layer-4 effect sets the same types and
  each layer-7b effect sets base 0/1; the result remains an Insect artifact creature
  0/1 with indestructible. Timestamp order matters for other effects.
- If a later effect re-grants an ability, layer/timestamp order decides whether the
  creature has it; do not hard-code "no abilities" permanently.
- A legendary creature keeps the legendary supertype (supertypes are not removed by
  the printed text), so the legend rule still applies.
- A creature that becomes an artifact creature can now be hit by artifact removal and
  "destroy all artifacts", and it is an Insect for tribal effects.
- If the creature gains protection from white while enchanted, the white Aura becomes
  an illegal attachment and is put into the graveyard as a state-based action.
- A token creature becomes an indestructible 0/1 Insect artifact token; it is still a
  token.
- A Vehicle that is currently a creature becomes an artifact creature Insect; the
  layer engine must distinguish card types, creature types, other subtypes and
  supertypes.
- If the creature is a planeswalker animated into a creature (e.g. Gideon), the layer-4
  effect sets card types to artifact creature, removing the planeswalker card type;
  loyalty counters remain but are inert.
- A "destroy all creatures" (non-targeting) effect still cannot destroy it because of
  indestructible; an "exile all creatures" effect removes it.
- If the Aura enters attached to a creature that is already indestructible, the grant
  is redundant but harmless.

### Shared primitives needed

- **[new]** Aura model: an enchantment permanent with an `attachedTo` link, an
  enchant-creature targeting restriction, and the illegal-attachment state-based
  action. `equipment.ts` has an attach shape for Equipment but no Aura semantics.
- **[new]** a real layer/continuous-effect pipeline: layer 4 (types/subtypes), layer 6
  (ability add/remove), layer 7b (base P/T setting), layer 7c (P/T modifiers), with
  timestamp ordering.
- **[new]** indestructible enforcement in every destroy and lethal-damage path for
  both seats.
- **[new]** continuous-effect recomputation when the Aura attaches, leaves, or the
  board changes; both **H** display and **B** combat/characteristic queries must read
  the same computed characteristics.
- **[partial]** `equipment.ts` provides equip timing and shroud/hexproof target checks
  but only keyword grants; reuse its attachment shape, not its layer-less profile.
- **[new]** supertype vs card type vs creature type vs other subtype distinction.
- **[new]** shared **H**/**B** aura rendering and choice of the creature to enchant.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{1}{W}`.

---

## 886. Utvara Hellkite

- **scryfall_id:** `df459109-d6ab-4b1d-9570-c7677ff4a014`
- **Cost / CMC:** `{6}{R}{R}` / 8
- **Type line:** Creature — Dragon
- **Power/toughness:** 6/6
- **Colors / identity:** red / `R`
- **Keywords:** Flying
- **Oracle text:**

> Flying
> Whenever a Dragon you control attacks, create a 6/6 red Dragon creature token with flying.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Static evasion: it can be blocked only by a creature with
   flying or reach, or by an effect that says it can block as though it had flying.
   Flying does not affect targeting, damage or blocking by non-flying creatures that
   are not declared as blockers.
2. **Body.** A 6/6 red Dragon creature; it can attack, block, be targeted and die
   normally.
3. **Attack-declaration trigger (CR 508.1, 603.2).** "Whenever a Dragon you control
   attacks" triggers when one or more Dragons you control are **declared as
   attackers**. It triggers **once per attacking Dragon**, not once per combat.
   Utvara itself is a Dragon you control, so attacking with it triggers the ability.
4. **Trigger ownership.** The ability is controlled by the player who controls Utvara
   when it triggers. The "you" in "you control" refers to that player at trigger time.
   The trigger resolves even if Utvara leaves the battlefield or changes controller
   after being put on the stack; it does not reference Utvara for the token.
5. **Resolution creates one token per trigger.** The token is a **6/6 red Dragon
   creature token with flying** (creature types: Dragon; no other abilities, no mana
   cost). It is created after attackers are declared, so it is **not attacking** and
   is not part of this combat. It has summoning sickness (it was not under its
   controller's control since their turn began), so it cannot attack this turn and
   cannot use `{T}` abilities, but it can block.
6. **Multiple Dragons, multiple triggers.** If two Dragons you control attack, the
   ability triggers twice and creates two tokens. Each trigger is independent and can
   be responded to individually.
7. **No choices for the controller.** There is no target, no mode, no X; the trigger
   is mandatory and always creates the token.
8. **Copies.** A token copy of Utvara is still a Dragon and triggers its own copy of
   the ability; the tokens it creates are ordinary Dragon tokens.

### Edge cases

- Utvara attacks alone: one token.
- Utvara and another Dragon attack: two tokens.
- A Dragon token that attacks also satisfies "a Dragon you control attacks" and
  triggers the ability.
- A Dragon that was declared as an attacker but is later removed from combat still
  caused the trigger (it was already on the stack).
- If Utvara leaves the battlefield after triggering, the token is still created.
- If the trigger is countered by a "counter target triggered ability" effect, no token
  is created.
- Tokens created by the trigger are not attackers and cannot attack this combat.
- A Dragon that enters after attackers are declared does not trigger.
- If Utvara changes controller mid-combat, triggers it created earlier still belonged
  to the old controller; new attack triggers belong to the new controller for Dragons
  that player controls.
- The token enters untapped and can block later in the same combat if it has not been
  declared as an attacker.
- If multiple players control Dragons and attack different opponents, each Utvara
  triggers only for Dragons its own controller controls.
- Flying matters for blocking; reach does not exist in the current combat resolver.

### Shared primitives needed

- **[new]** attack-declaration event bus with a subtype filter ("Dragon") and a
  controller filter ("you control"), emitting one trigger per attacking permanent.
  `parsePhaseTriggers` has no attack trigger.
- **[new]** token creation with full characteristics (name/type Creature — Dragon,
  color red, 6/6, flying). `parseCardEffects` `create_token` stores only name, count
  and `isTreasure`.
- **[existing]** `trigger-stack` can order the resulting triggers APNAP once they
  exist; it still needs an event source.
- **[new]** flying and reach enforcement in the combat resolver for both seats; the bot
  currently recognises flying only as an attacker shortcut and has no reach.
- **[new]** shared **H**/**B** attack-trigger and token placement, including "not an
  attacker" and summoning-sickness flags on the token.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{6}{R}{R}`.

---

## 887. Tar Pit Warrior

- **scryfall_id:** `e1283190-094e-4a9f-bf67-f9fd05778744`
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Creature — Cyclops Warrior
- **Power/toughness:** 3/4
- **Colors / identity:** black / `B`
- **Keywords:** none
- **Oracle text:**

> When this creature becomes the target of a spell or ability, sacrifice it.

### Abilities, triggers, statics and choices

1. **Body.** A 3/4 black Cyclops Warrior; it can attack, block, be targeted and die
   normally.
2. **"Becomes the target" triggered ability (CR 603.2, 115.1).** It triggers the
   moment the creature becomes the target of a **spell or ability**. This includes
   spells, activated abilities and triggered abilities. It does not trigger for
   non-targeting effects (e.g. "destroy all creatures"), for being chosen by an effect
   that does not use the word "target", or for a player simply attacking/blocking with
   it.
3. **Trigger timing and stack position.** The trigger is put on the stack above the
   spell or ability that targeted it, so it **resolves first**. The creature is
   sacrificed before the original spell or ability resolves, which then has an illegal
   target and fizzles unless it has other legal targets.
4. **Sacrifice is mandatory, not a "may" (CR 701.21).** The controller cannot decline.
   Sacrifice cannot be prevented by indestructible or regeneration; it can be modified
   only by a replacement effect that replaces the sacrifice (e.g. "if a creature would
   be sacrificed, exile it instead"). The creature moving to the graveyard counts as
   dying and triggers dies abilities.
5. **One trigger per spell/ability that targets it.** If it is targeted by two
   different spells/abilities, it triggers twice. The first sacrifice trigger to
   resolve removes it; later sacrifice triggers resolve with no permanent and do
   nothing (they are not countered; they simply have no effect).
6. **The source of the targeting effect is irrelevant.** It triggers whether the
   spell/ability is controlled by an opponent or by its own controller; targeting your
   own Tar Pit Warrior with your own spell still sacrifices it.
7. **No choices for the controller.** There is no mode, target, X or optional cost.
   The trigger itself has no targets.

### Edge cases

- Targeted by an opponent's removal: it is sacrificed, the removal fizzles.
- Targeted by its controller's own pump/ability: it is still sacrificed.
- Targeted by a spell with multiple targets: it triggers for that spell; it is
  sacrificed and the spell resolves on its other legal targets.
- Targeted by two spells at once: two triggers; the first resolves and sacrifices it,
  the second does nothing.
- The targeting spell is countered after the trigger is on the stack: the sacrifice
  trigger still resolves and the creature is still sacrificed.
- The creature is destroyed in response to the trigger: the trigger resolves but the
  creature is already gone, so it does nothing.
- If Tar Pit Warrior has shroud or hexproof, it cannot be targeted, so the trigger
  never happens.
- If it is a token, the sacrifice works and the token ceases to exist.
- If a replacement effect exiles it instead of putting it into the graveyard, it does
  not "die" in the graveyard sense; dies triggers that require a graveyard put do not
  fire.
- A "counter target triggered ability" effect can counter the sacrifice trigger.
- If the targeting spell is a copy, the copy is a spell and the trigger fires.
- If the targeting ability is a mana ability: mana abilities cannot target, so this
  cannot arise.
- If the targeting spell targets it twice via two separate target clauses, rules on
  multi-targeting govern the number of "becomes the target" events; the engine must
  follow CR 115.3 rather than counting raw target slots.

### Shared primitives needed

- **[new]** "becomes the target of a spell or ability" event, fed by the targeting
  system at the moment a target is chosen, for both seats.
- **[new]** sacrifice action (mandatory, not prevented by indestructible/regeneration,
  replacement-aware, triggers dies).
- **[new]** trigger insertion above the spell/ability that caused it, with correct
  stack ordering; `trigger-stack` orders pending triggers but has no event source or
  targeting events.
- **[new]** shared **H**/**B** policy: the bot must not target its own Tar Pit Warrior
  with its own spells/abilities, and must value losing it when targeting an opponent's.
- **[new]** interaction with counter-spell and counter-trigger effects.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{2}{B}`.

---

## 888. Irreverent Revelers

- **scryfall_id:** `55405dca-3555-45ff-be1c-e276fe1a0c2e`
- **Cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Satyr
- **Power/toughness:** 2/2
- **Colors / identity:** red / `R`
- **Keywords:** none
- **Oracle text:**

> When this creature enters, choose one —
> • Destroy target artifact.
> • This creature gains haste until end of turn.

### Abilities, triggers, statics and choices

1. **Body.** A 2/2 red Satyr; it can attack, block, be targeted and die normally.
2. **ETB triggered ability (CR 603.2).** "When this creature enters" triggers when the
   Revelers enter the battlefield from any zone (cast, reanimated, flickered, token
   copied, etc.). It is controlled by the controller of the Revelers at trigger time.
3. **Modal triggered ability — the mode is chosen as the trigger is put on the stack.**
   The controller chooses one of the two modes and, for mode 1, its artifact target at
   the moment the trigger is put on the stack. Mode 1 requires a legal artifact
   target; if there is no artifact on the battlefield, mode 1 cannot be chosen.
4. **Mode 1: "Destroy target artifact."** One target artifact controlled by any
   player. This is a destroy action: indestructible artifacts are not destroyed,
   regeneration / "can't be destroyed" replacements apply, and the target is checked
   for legality on resolution (if it leaves or gains protection, mode 1 fizzles).
5. **Mode 2: "This creature gains haste until end of turn."** Grants haste to the
   Revelers itself until the end of the current turn. Haste allows it to attack and to
   use `{T}` abilities the turn it entered. The effect ends at end of turn (cleanup);
   it does not persist if the creature changes zones and returns (a new object).
6. **No other choices.** There is no "both", no "up to one", no X, and no additional
   cost. The controller cannot choose both modes.
7. **If the creature is gone at resolution,** mode 1 still resolves against its
   target; mode 2 does nothing because the creature is no longer on the battlefield.

### Edge cases

- No artifacts on the battlefield: the controller must choose mode 2.
- The only artifact is the controller's own: it may still choose mode 1 and destroy
  it (usually not optimal).
- Artifact has indestructible: mode 1 resolves but the artifact survives.
- Artifact is sacrificed or bounced in response: mode 1 fizzles.
- Mode 2 chosen, then the Revelers dies before the trigger resolves: the grant does
  nothing.
- Mode 2 chosen and the Revelers is already hasty (e.g. granted by another effect):
  redundant but legal.
- The Revelers enters during combat (via a flashed-in effect): mode 2 haste does not
  let it attack in a combat that already had attackers declared; it can still use tap
  abilities if otherwise legal.
- Two Revelers enter simultaneously: each triggers separately; the controller chooses
  a mode for each independently.
- If the trigger is countered, no mode effect happens.
- If the Revelers enters under an opponent's control, that opponent chooses the mode.
- Mode 2 is not a continuous "target"; hexproof/shroud are irrelevant to it.
- If an effect "counter target triggered ability" counters the ETB trigger, mode 1's
  target is unaffected and mode 2 is not granted.

### Shared primitives needed

- **[new]** enters-the-battlefield trigger bus for any permanent, not just The Great
  Henge. `battlefield-entries` is Henge-specific; `parsePhaseTriggers` has no ETB.
- **[new]** modal triggered ability where the mode and targets are chosen on the
  stack, with mode-legality checking (mode 1 illegal with no artifact).
- **[partial]** the destroy node exists as a text tag; it needs an artifact type filter
  and a full destroy resolver (indestructible/regeneration).
- **[new]** grant-haste-until-end-of-turn as a temporary continuous effect, and
  summoning-sickness/attack legality that consults granted haste for both seats.
- **[new]** shared **H**/**B** mode and target policy (destroy the better artifact vs
  take haste when no artifact or when attacking matters).
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{2}{R}`.

---

## 889. Deathrender

- **scryfall_id:** `ea48de8d-edcd-414e-b630-473af2d95abe`
- **Cost / CMC:** `{4}` / 4
- **Type line:** Artifact — Equipment
- **Colors / identity:** colorless / none
- **Keywords (catalog):** Equip
- **Oracle text:**

> Equipped creature gets +2/+2.
> Whenever equipped creature dies, you may put a creature card from your hand onto the battlefield and attach this Equipment to it.
> Equip {2}

### Abilities, triggers, statics and choices

1. **Equipment permanent.** It enters the battlefield unattached. It is attached only
   via its own Equip ability or another effect that attaches it.
2. **Static +2/+2.** While attached, the equipped creature gets +2/+2 (layer 7c
   continuous effect). It ends when the Equipment becomes unattached or leaves the
   battlefield.
3. **Equip `{2}` (CR 702.6).** An activated ability with sorcery timing:
   - Cost: `{2}` generic; the target is a creature **you control** (equip targets, so
     shroud/hexproof/protection can make a creature an illegal equip target).
   - It may be activated any time its controller could cast a sorcery (own main phase,
     empty stack), not during combat or on an opponent's turn, unless another effect
     allows it.
   - If the Equipment is already attached to another creature, equipping moves it; the
     old creature loses +2/+2.
4. **Dies trigger (CR 603.6c, 700.4).** "Whenever equipped creature dies" triggers when
   the creature the Equipment is attached to is put into a graveyard from the
   battlefield. It does **not** trigger if that creature is exiled, returned to hand,
   put on top of a library, or otherwise leaves the battlefield without dying. It
   triggers using last-known information even if Deathrender leaves the battlefield at
   the same time (e.g. a sweeper that destroys both).
5. **Trigger controller.** The ability belongs to Deathrender, so it is controlled by
   Deathrender's controller, and "you" refers to that player. If the equipped creature
   changed controller, the Equipment's controller still controls the trigger.
6. **Optional resolution: "you may put a creature card from your hand onto the
   battlefield and attach this Equipment to it."**
   - The controller chooses whether to do it and, if so, which creature card in hand.
   - Putting the card onto the battlefield is **not casting**: no mana is paid, no
     timing restriction applies, "when you cast" triggers do not fire, but
     enters-the-battlefield triggers do.
   - The card must be a creature card in the controller's hand. If there is none, the
     action cannot be performed.
   - Then attach Deathrender to the new creature. Attaching via a resolving effect
     does **not** target, so hexproof/shroud/protection do not prevent it. If
     Deathrender has left the battlefield by resolution, the creature can still be put
     onto the battlefield but the attach cannot happen.
   - The put-onto-battlefield and attach happen during the trigger's resolution; the
     new creature's ETB triggers are put on the stack only after the trigger finishes
     resolving, so the attach happens before those ETB triggers resolve.
7. **No other choices and no other modes.**

### Edge cases

- Equipped creature dies and the controller has no creature card in hand: the "may"
  action cannot be used.
- Equipped creature is exiled instead of dying: no trigger.
- Equipped creature dies from a sweeper that also destroys Deathrender: the trigger
  still triggers; the controller may put a creature onto the battlefield but cannot
  attach the now-gone Equipment.
- Equipped creature is a token: it dies and triggers; the replacement must be a real
  creature card from hand.
- Equipped creature dies and the controller declines: nothing happens.
- A creature card put onto the battlefield has an ETB that destroys Deathrender: the
  attach already happened during resolution, so the ETB interacts with the new
  attachment afterwards.
- If Deathrender is attached to a creature controlled by an opponent (via control
  change), the trigger's controller is Deathrender's controller, and "from your hand"
  means that controller's hand.
- Multiple equipped-creature deaths at once: only one creature can be equipped, so at
  most one trigger.
- Equip to a creature with shroud/hexproof: illegal equip target.
- Equipping to a new creature moves the Equipment; the old creature's +2/+2 ends.
- If the new creature is legendary and another same-named permanent exists, the legend
  rule applies after the trigger resolves.
- The +2/+2 applies in layer 7c, after base-P/T-setting effects; a 0/1 base creature
  becomes 2/3 while equipped.
- If Deathrender is destroyed while attached but before the creature dies, the +2/+2
  ends; a later death of that (now unequipped) creature does not trigger Deathrender.

### Shared primitives needed

- **[new]** dies trigger bus for an equipped permanent, with last-known-information
  handling when the Equipment and creature leave together.
- **[new]** equipment stat bonus (+2/+2) as a layer-7c continuous effect. `equipment.ts`
  only grants haste/shroud/hexproof and has no stat modification.
- **[new]** an optional "put a creature card from your hand onto the battlefield"
  action, not a cast, with ETB triggers; `recursion-power` only returns to hand.
- **[partial]** `equipment.ts` provides equip cost/timing/target legality and an
  `attachedTo` shape; `Show.tsx` keeps `equippedMap` (equipUid → creatureUid). Extend
  these to stat bonuses and dies triggers.
- **[new]** attach-via-effect (non-targeting) distinct from equip (targeting).
- **[new]** shared **H**/**B** decision: whether to use the may and which creature card
  to return, plus deterministic bot policy.
- **[new]** ordering: attach resolves before the replacement creature's ETB triggers.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{4}` and the `{2}` equip
  cost.

---

## 890. Isleback Spawn

- **scryfall_id:** `e769b1b2-c2a9-4db1-bf1f-01863aa2cd0b`
- **Cost / CMC:** `{5}{U}{U}` / 7
- **Type line:** Creature — Kraken
- **Power/toughness:** 4/8
- **Colors / identity:** blue / `U`
- **Keywords:** Shroud
- **Oracle text:**

> Shroud (This creature can't be the target of spells or abilities.)
> This creature gets +4/+8 as long as a library has twenty or fewer cards in it.

### Abilities, triggers, statics and choices

1. **Shroud (CR 702.18).** Isleback Spawn cannot be the target of any spell or ability,
   including its controller's. It can still attack, block, deal and receive damage,
   and be affected by non-targeting effects ("destroy all creatures", "each player
   sacrifices ..."). Shroud does not prevent being enchanted by an Aura that entered
   attached without targeting? It does prevent new Aura spells from targeting it.
2. **Conditional static P/T (layer 7c).** "This creature gets +4/+8 as long as a library
   has twenty or fewer cards in it." This is a continuous static ability, not a
   trigger and not a CDA: the printed base is 4/8; while the condition is true it is
   8/16. It does not use the stack.
3. **"A library" is any player's library.** The bonus applies if **any** library in the
   game has twenty or fewer cards, including an opponent's. In a two-player game, if
   either player's library is at 20 or fewer, the bonus is on.
4. **The condition is checked continuously.** It is recomputed as libraries change:
   draw, mill, exile from library, shuffle graveyard into library, etc. The
   characteristic and the combat math must read the current count, not a cached value.
5. **Modifiers stack on top.** +1/+1 counters and other P/T effects apply after the
   base and the +4/+8, per the layer order. A "base power and toughness becomes X"
   effect (layer 7b) applies before the +4/+8 (layer 7c), so the bonus is added on top
   of that setting when the condition is true.
6. **No choices and no targets.** There is no mode, X, optional cost, or decision.

### Edge cases

- Your library at 21: no bonus (4/8). At 20: bonus (8/16).
- Opponent's library at 20 while yours is large: bonus applies.
- Both libraries above 20: no bonus.
- Library count changes between declare blockers and combat damage: use the P/T at
  the moment damage is dealt; recompute rather than snapshot at the start of combat.
- Two +1/+1 counters with the bonus: 10/18.
- A layer-7b "base P/T becomes 2/2" effect plus the bonus: 6/10 while the condition is
  true.
- Shroud means it cannot be equipped, pumped by targeted spells, or targeted by
  removal; it can still be hit by "destroy all" and "sacrifice" effects.
- An Aura cannot be cast targeting it because of shroud; an Aura put onto the
  battlefield attached without targeting is a different, unusual case.
- It can block and be blocked normally; flying/reach are irrelevant to it.
- If a player has no cards in library, that player loses as a state-based action after
  the draw that emptied it; the "twenty or fewer" condition still counts 0.
- If an effect shuffles a graveyard into a library, crossing 20 turns the bonus on or
  off immediately.
- If the creature is a token copy, shroud and the conditional bonus apply the same.

### Shared primitives needed

- **[new]** shroud enforcement in the targeting system for both seats, including
  equip, pump, Aura and removal targeting. `equipment.ts` has a target-legality check
  for shroud on equip; it is not a general targeting gate.
- **[new]** conditional continuous P/T (layer 7c) with a predicate over "any library
  has ≤ 20 cards", recomputed dynamically.
- **[new]** a shared library-size query used by **H** display and **B** combat.
- **[partial]** `getEffectiveCreaturePower(card, counters)` adds counters but has no
  static conditional P/T or other modifiers; extend or replace it with the layer
  computation.
- **[new]** both seats must use effective P/T for combat damage, blocking and
  power-threshold checks.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{5}{U}{U}`.

---

## Cross-slice notes

- None of these ten cards is supported by the current parsers, and several would be
  actively mis-handled if the text taggers were trusted: `parseCardEffects` would tag
  Infernal Rebirth's "return ... to your hand" as a bounce of a permanent rather than a
  graveyard return, would tag Clear a Path's destroy with no defender filter, and would
  ignore Fallow Earth, Darksteel Mutation, Tar Pit Warrior, Deathrender and Isleback
  Spawn entirely. `parsePhaseTriggers` cannot see any of the ETB, attack, becomes-target
  or dies triggers here.
- Cards exercise, in order: a private top-of-library look with a hand/bottom split
  (Sleight of Hand); keyword-filtered destruction (Clear a Path); 1–2 graveyard-card
  targeting plus basic landcycling (Infernal Rebirth); moving a permanent to its
  owner's library top with token/owner semantics (Fallow Earth); an Aura with a full
  type/ability/P-T layer effect and indestructible (Darksteel Mutation); an
  attack-declaration subtype trigger creating a full-characteristic token (Utvara
  Hellkite); a becomes-target sacrifice trigger (Tar Pit Warrior); a modal ETB trigger
  (Irreverent Revelers); an Equipment with a stat bonus, equip, and a dies trigger that
  puts a creature from hand onto the battlefield (Deathrender); and shroud plus a
  conditional static P/T over any library's size (Isleback Spawn).
- The single largest shared dependencies are: (1) a layer/continuous-effect engine
  covering type changes, ability add/remove, base-P/T setting and P/T modifiers;
  (2) a real event/trigger bus with ETB, attack declaration, becomes-target and dies
  sources (plus cycling), ordered by the existing `trigger-stack` helpers; (3) a zone
  model that distinguishes owner from controller and supports library-top placement,
  graveyard targeting and tokens ceasing to exist; (4) a targeting gate with keyword,
  type, controller and zone filters plus shroud/hexproof/protection; and (5) one shared
  **H**/**B** resolver for targets, modes, optional choices, tokens and card
  selection.
