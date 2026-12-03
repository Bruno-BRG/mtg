# Batch 8, slice 1 — rules audit (data rows 701–710)

Read-only audit. No application code, ledger row, test or parser was changed. Each section
records what 100% rules support would require for both the human tabletop seat and the bot
seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 701–710 excluding the
  header (batch 8, slice 1). Exactly these ten rows; no neighbouring rows are included.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colours, keywords,
  P/T, rarity and printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human and
  bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- The README's parity rule applies to every item below: the human and bot seats must call
  the same resolver, never two approximations.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 701 | 8 | Pit of Offerings | bc7d3957-b483-4a1f-a244-293c90032f5e | LCI, uncommon |
| 702 | 8 | Reckoner's Bargain | 6338942d-d650-4571-8ec6-4d658792c53e | NEO, common |
| 703 | 8 | Titans' Nest | 75d4e6f3-73cb-4799-bcb9-c1f5bc234a02 | IKO, rare |
| 704 | 8 | Vivi Ornitier | ecc1027a-8c07-44a0-bdde-fa2844cff694 | FIN, mythic |
| 705 | 8 | Guidelight Optimizer | e9fc07dd-05b1-49ed-a3ee-46c31b8e0a3d | DFT, common |
| 706 | 8 | Hallar, the Firefletcher | c896643e-eeef-49a6-a1ca-2577b55af2b0 | DOM, uncommon |
| 707 | 8 | Heartlash Cinder | f1c38e02-5df3-4655-a18f-a7be2c352b7b | EVE, common |
| 708 | 8 | Deadly Rollick | 0e13f735-54fa-42b6-aea4-ced33811d7d4 | CMM, rare |
| 709 | 8 | Yavimaya Barbarian | 8e17377d-4dad-4144-b0ce-c849636096a2 | INV, common |
| 710 | 8 | Soul's Attendant | 3223c0ac-cc22-4886-8919-11273b477cc7 | ROE, common |

## Shared primitive inventory (what exists today)

The slice covers a land, three instants, an enchantment, an artifact creature and four
creatures. It exercises mana abilities, restricted and variable mana, graveyard interaction,
additional and alternative casting costs, cast triggers, enters-the-battlefield triggers,
typed counters, trample, protection and optional triggers. None of those systems is
complete today.

### Existing, reusable as a starting point

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `canPayMana`, `spendMana`: mana-cost
    parsing (with hybrid solving) and payment from a coloured pool. Payment is by total
    mana with a colour check, not a full cost-layer engine.
  - `cardHasKeyword`: text/keyword matcher (not enforcement).
  - `getEffectiveCreaturePower(card, counters)`: printed power plus a **single numeric**
    counter value. Only `+1/+1` is assumed; counters are not typed.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `getTargetingSpec`: destroy/exile/bounce/damage to **battlefield permanents only**;
    one target; no graveyard, no "creature"-only filter, no protection/hexproof check, no
    multi-target.
  - `parsePhaseTriggers`: upkeep/end, limited to draw/life/scry/proliferate; no surveil, no
    intervening-if, no optional triggers.
  - `parseCardEffects`: text tagger (`draw`, `gain_life`, `lose_life`, `scry`, `surveil`,
    `tutor`, `create_token`, `proliferate`, `destroy_or_exile_target`, `counter_spell`,
    `damage`); zone-, target- and condition-blind. It is a tagger, not a resolver.
- `resources/js/lib/cardRules/restricted-mana.ts`: a real restriction unit
  (`ManaRestriction = 'none' | 'legendary-spell-only'`, `ManaUnit` carrying the restriction,
  `canSpendMana(unit, SpellCharacteristics)`). The right shape to generalise, but it only
  knows one restriction string.
- `resources/js/lib/cardRules/chosen-mana.ts`: choosing one colour / a colour set, with
  commander colour identity.
- `resources/js/lib/cardRules/xenagos.ts`: `countDevotionSymbols(manaCost, colors)` counts
  coloured mana symbols in a mana cost, including hybrid symbols split on `/`, on the front
  face only. `devotionToRedAndGreen` sums a single colour set over permanents a player
  controls. Directly reusable as the basis of chroma counting.
- `resources/js/lib/cardRules/trigger-stack.ts`: pending triggers, APNAP ordering and LIFO
  resolution. Its own header states it does **not** model targets, intervening-if rechecks,
  copies, delayed triggers, replacement effects or the mana-ability exemption — all of
  which this slice needs.
- `resources/js/lib/cardRules/battlefield-entries.ts`: the The Great Henge entry-trigger
  pattern (entry view, collect triggers, add counter, draw). A model for one card, not a
  general ETB system.
- `resources/js/lib/cardRules/recursion-power.ts`, `land-search.ts`, `equipment.ts`,
  `mana-activation.ts`: per-card patterns for graveyard return, library search, attachment
  legality/keyword grants, and mana activation transactions.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `stack: StackItem[]`, `pendingTarget`, `commanderUids` (from the command zone),
    `commanderCastCount`, `commanderDamageTaken`.
  - `applyEffectsBatch`: draw, gain/lose life, scry/surveil (both open `ScryModal`, which
    only reorders), tutor, token creation, proliferate, damage. **Damage is applied to the
    first living opponent only** (`findIndex(o => o.life > 0)`), not to each opponent, and
    `destroy_or_exile_target` only logs until a manual target is clicked.
  - `ScryModal` is a reorder-only modal; it has no "put into graveyard" action, so surveil
    is not implemented as a keyword action.
  - `counters` is one numeric field per `CardInstance`, reused as loyalty for
    planeswalkers; no counter type, no `-1/-1`, no annihilation.
  - Combat exists (attack/block/assign/damage/dies), but keyword enforcement is ad hoc:
    flying, first strike, reach, menace, lifelink, trample and protection are not enforced
    by a shared combat rules layer; `getInitialBattlefieldCounters` is
    planeswalker-specific.
  - Targeting is by clicking a battlefield permanent; there is no graveyard targeting, no
    multi-target selection and no legality filter beyond the prompt text.
- `resources/js/lib/botEngine.ts`
  - Per-opponent `library`, `hand`, `graveyard`, `exile`, `command`, `battlefield`; a
    `commanderKey`/`commanderCasts`/`commanderDamage`; a floating-mana pool.
  - **No stack, no priority, no triggered-ability machinery.** Abilities are hard-coded per
    card. `BotPermanent` (and `HumanView.creatures`) carry one numeric `counters` value.
  - Cards are stored by name, so commander identity and "another creature" identity are
    name/keyed approximations; a second copy of the commander shares the key.

### Missing primitives that this slice forces (build once, both seats)

1. **Generic, zone-aware effect resolver.** Replace `parseCardEffects` tag matching with
   typed effects carrying source, targets, controller, amount/last-known-information, and
   the zone each effect reads and writes. Every card below needs this.
2. **Stack + priority + triggered/activated ability integration.** `trigger-stack.ts`
   exists in isolation; it must be wired to both seats, with targets chosen on the stack,
   intervening-if rechecked on resolution, and the mana-ability stack exemption.
3. **Typed counter store.** Distinguish `+1/+1`, `-1/-1`, loyalty and other counters, with
   state-based annihilation, instead of the current single numeric field.
4. **Continuous-effect / layer system.** Power/toughness modification in layer 7c with
   durations ("until end of turn"), keyword grants and protection, evaluated on demand.
5. **Replacement-effect framework.** "Enters tapped", "enters with", commander-to-command-
   zone, and "dies, exile instead" are replacements, not triggers, and must not be modelled
   as ETB triggers.
6. **Additional-cost and alternative-cost casting framework.** Costs paid during casting
   (sacrifice, exile) and "cast without paying its mana cost" as an alternative cost.
7. **Restricted-mana generalisation.** Each mana unit must remember what it may be spent on:
   a spell predicate (e.g. "artifact spell", "one or more colours, no `{X}` in the mana
   cost") and/or "activate an ability", checked at payment time.
8. **Linked abilities.** "Cards exiled with this object" memory per object, cleared when the
   object becomes a new object.
9. **Multi-target, "up to N", cross-graveyard targeting** with per-target legality checks.
10. **Cast-event hook.** "Whenever you cast a spell" / "a noncreature spell", with a
    per-spell `kicked` flag and the distinction between cast and copied.
11. **Combat keyword enforcement.** Trample (lethal-then-overflow assignment) and protection
    (DEBT), shared by human and bot combat.
12. **Keyword actions and events.** Surveil as a real action (look, optionally graveyard),
    distinct from scry; "each opponent" fan-out; optional ("you may") triggers; life-gain
    events; per-object "once each turn" ability tracking.
13. **Colour determination.** Colour of a card, permanent, spell, source and ability, from
    colours/colour indicator/front face, including colourless (Devoid), face-down and
    back-face cases.

---

## 1. Pit of Offerings

- **Name / id:** Pit of Offerings — `bc7d3957-b483-4a1f-a244-293c90032f5e` (LCI, uncommon, #278)
- **Cost / type:** no mana cost (mana value 0); Land — Cave; colourless; colour identity empty
- **Keywords:** none
- **Oracle text:**

  > This land enters tapped.
  > When this land enters, exile up to three target cards from graveyards.
  > {T}: Add {C}.
  > {T}: Add one mana of any of the exiled cards' colors.

### What must be implemented

Characteristics:
- A colourless Land with the Cave subtype. It is not a basic land. No summoning sickness
  for lands, but it enters tapped. The Cave subtype can matter to other cards; keep the
  type line intact and expose subtypes to effects.
- It can be played only as a land drop, at sorcery timing, from hand (normal land rules).
  It has no mana cost and is never cast.

Enters-tapped replacement:
- "This land enters tapped" is a **replacement effect**, applied as it enters, not a
  triggered ability. It does not use the stack and cannot be responded to. It applies to
  every entry (from hand, from graveyard, from exile, from library, blinking, put onto the
  battlefield), unless another effect says it enters untapped.
- The table currently has `entersTappedInfo` for known cards; this card must be added to
  the replacement path, and the bot's land play must set `tapped: true` from the same data.

ETB trigger `When this land enters, exile up to three target cards from graveyards.`:
- Mandatory (no "may"). Only triggers when it actually enters the battlefield. It does not
  trigger if the land is countered (lands are not cast) or if the entry is replaced by
  something that does not put it onto the battlefield.
- Targets: **0 to 3 cards**, each in **any graveyard** (yours and every opponent's), each a
  different object. "Up to" means the controller may choose fewer, including zero. Targets
  are chosen when the trigger is put on the stack, not on resolution.
- On resolution: exile the still-legal targets **simultaneously**. A target that left the
  graveyard before resolution (returned to hand, reanimated, exiled, etc.) is illegal and
  is simply not exiled. If every chosen target is illegal, the trigger does not resolve
  (it fizzles) and exiles nothing.
- The exiled cards are exiled **by this object**, which matters for the linked mana
  ability. If the land leaves the battlefield in response, the trigger still resolves and
  exiles the cards; the land is gone so the mana ability is gone too.
- The trigger is not optional and must be surfaced even when the graveyards are empty (the
  player simply chooses zero targets).

Mana ability `{T}: Add {C}.`:
- Activated mana ability: tap cost, no other cost, resolves without using the stack and
  cannot be responded to. It can be activated whenever its controller has priority,
  including while paying costs. It produces one colourless mana. Standard mana-ability
  timing; the land must be untapped.

Mana ability `{T}: Add one mana of any of the exiled cards' colors.`:
- Activated mana ability, tap cost, **linked** to the ETB ability: "the exiled cards" means
  cards exiled by this object's ETB ability (and still in exile). This is a linked-ability
  memory, not a global scan of exile.
- The legal colour set is the **union of the colours** of those exiled cards. Each exiled
  card contributes every colour it has; a multicoloured card contributes several options, a
  colourless card contributes none. The controller chooses exactly one colour from the
  union and adds one mana of that colour.
- If the union is empty (no cards were exiled, all exiled cards are colourless, or the
  exiled cards have left exile), there is no legal choice: the ability cannot produce mana
  and must be non-activatable (do not offer a "colourless" fallback; `{C}` is not a colour).
- Both `{T}` abilities compete for the same tap. Once tapped for either, the other is
  unavailable until untapped. The land does not tap for the ETB; the ETB does not tap it.
- Face-down cards, double-faced cards and split cards: use the card's colours as they exist
  in exile (front face / colour indicator; Devoid is colourless). Back-face-only colours
  and colour indicators must be handled, not just the front mana cost.

Choices, seats and edge cases:
- **Human seat:** multi-select modal over all graveyards (0–3, distinct cards, illegal
  selections blocked), then a colour-choice prompt for the second mana ability that shows
  only colours actually available. The chosen colour must be validated server-side by the
  same function the bot uses.
- **Bot seat:** pick the best 0–3 graveyard cards (usually the most valuable opposing
  recursion pieces, or its own if it wants a colour), never exceeds three, never targets
  the same card twice; when activating mana, pick a colour it needs from the available
  union, and do not attempt the ability when the union is empty.
- Edges that must be decided and tested:
  - Zero targets chosen: trigger resolves, exiles nothing.
  - A target moves zones before resolution: that target is skipped; the rest still exiled.
  - The land is destroyed in response: cards are still exiled, but no mana ability remains.
  - The land is blinked/bounced and replayed: it is a **new object**; the old exiled cards
    are no longer linked, the new ETB creates a new (possibly different) exile set.
  - Two Pit of Offerings: independent memories; each taps for its own exiled colours.
  - The land is animated into a creature: still a land; can still tap for mana; the tap
    still costs nothing beyond tapping; if it has summoning sickness as a creature it does
    not stop a land's mana ability (mana abilities of lands are not affected by summoning
    sickness).
  - A card exiled is itself a land: contributes no colour.
  - A card with a colour indicator but no mana cost (e.g. a colour-indicator card) still
    contributes its colour.
  - The ETB cannot target a token (tokens are not cards and are not in graveyards).
  - If an effect exiles cards from a graveyard on resolution, the link is to the cards
    exiled by this ETB only.

### Shared primitives needed

- **Existing to reuse:** mana pool with `C`, `parseManaCostDetailed` (not needed for a
  costless land), `isPermanentCard`, zone structures, `entersTappedInfo` (generalise it).
- **Missing:** a generic enters-tapped replacement hook; multi-target "up to N" selection
  across all graveyards with per-target legality; linked-ability memory per object; colour-
  set computation from exiled cards (including face-down/DFC/Devoid); a mana ability with a
  colour choice restricted to a computed set; a "produce no mana → non-activatable" rule.

---

## 2. Reckoner's Bargain

- **Name / id:** Reckoner's Bargain — `6338942d-d650-4571-8ec6-4d658792c53e` (NEO, common, #120)
- **Cost / type:** `{1}{B}` (mana value 2); Instant; black
- **Keywords:** none
- **Oracle text:**

  > As an additional cost to cast this spell, sacrifice an artifact or creature.
  > You gain life equal to the sacrificed permanent's mana value. Draw two cards.

### What must be implemented

Characteristics:
- Black instant, mana value 2 (one black pip, one generic). Cast at instant timing, from
  hand or any zone an effect allows. It can be countered; it has no targets and no modes
  other than the additional cost.

Additional cost — sacrifice an artifact or creature:
- This is an **additional cost paid while casting**, not an effect on resolution. It is
  paid during the cost-payment step (after the spell is on the stack and modes/targets are
  chosen, before the caster receives priority again). Opponents cannot respond to the
  sacrifice separately; by the time they can respond, the permanent is already gone.
- Exactly one permanent must be sacrificed. It must be a permanent the caster controls
  that is an **artifact, a creature, or both**. An artifact creature qualifies once. A
  land, enchantment or planeswalker that is not also an artifact/creature does not.
- If the caster controls no artifact or creature, the spell cannot be cast at all (the
  additional cost is mandatory).
- Sacrifice is a real battlefield→graveyard move (unless a replacement sends it elsewhere):
  it cannot be regenerated or prevented, ignores indestructible, and fires dies/leaves-the-
  battlefield and "whenever you sacrifice" triggers. If a replacement effect exiles the
  permanent instead of putting it into a graveyard, it was still sacrificed but did not
  "die".
- The sacrificed permanent is chosen as part of casting; it cannot be the same object used
  for another cost in the same casting (only one such cost here).
- If the sacrificed permanent is a commander, the commander replacement sends it to the
  command zone instead of the graveyard; the sacrifice still happened.

Life gain on resolution:
- "You gain life equal to the sacrificed permanent's mana value." The amount is fixed from
  the sacrificed permanent's **mana value as it last existed** on the battlefield (it is no
  longer there on resolution). Mana value is determined from the mana cost:
  - A token has mana value 0.
  - A face-down permanent (morph/manifest) has mana value 0.
  - A permanent with `{X}` in its mana cost has X counted as 0 (X is only defined while the
    spell is on the stack; on the battlefield it is 0).
  - A copy uses the copied mana cost (copiable values).
  - A land animated into a creature that is sacrificed has mana value 0.
  - A permanent whose mana cost was not changed (mana costs are not normally modified) uses
    its printed cost.
- The gain happens on resolution and is not a triggered ability, but it is life gain and so
  triggers "whenever you gain life" effects once. If the spell is countered, no life is
  gained and no cards are drawn; the sacrifice is not undone.
- If the source is gone (it is a spell, so it either resolves or is countered), the normal
  spell rules apply.

Draw two cards:
- Two separate draws on resolution. If the library has fewer than two cards, draw what is
  there and then lose as a state-based effect for drawing from an empty library.
- Draw triggers (e.g. "whenever you draw a card") fire per draw. The draws are sequential,
  not simultaneous.

Choices, seats and edge cases:
- **Human seat:** choose the sacrificed permanent from the caster's artifact/creature
  permanents (must be legal), pay `{1}{B}` plus the sacrifice atomically, then resolve life
  and draws. The UI must not let the spell be cast with no legal sacrifice.
- **Bot seat:** evaluate which artifact/creature to sacrifice (worst creature vs. value of
  2 cards + life), never choose a land/enchantment, and refuse to cast when nothing legal
  exists. Use the same life-amount function as the human path.
- Edges:
  - The sacrificed permanent is an artifact creature: qualifies once; life = its mana
    value.
  - The sacrificed permanent is a Treasure token (`{T}, Sacrifice: add one mana`): it is an
    artifact, so it can be sacrificed; mana value 0.
  - A creature with a dies trigger: the trigger goes on the stack above Reckoner's Bargain
    after casting.
  - A permanent that is both an artifact and a land (e.g. an artifact land creature) is
    legal if it is also a creature; a plain artifact land is an artifact and is legal.
  - Sacrificing a creature with a "when this dies, draw" ability interacts with the two
    draws; order of resolution is the dies trigger first (it went on the stack after the
    spell), then the spell.
  - Empty library on the second draw: the game ends by state-based loss, not by a partial
    draw.
  - The spell has no targets, so protection/hexproof are irrelevant to it.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`/`canPayMana`/`spendMana`, zone structures,
  death handling, `isInstantSpeed`.
- **Missing:** a **cast-time additional-cost framework** (sacrifice as a cost, chosen from a
  legality-filtered set, paid atomically with mana); mana-value computation from the card
  including token/face-down/X/copy cases; last-known-information for the sacrificed
  permanent; commander-replacement on sacrifice; a life-gain event; a faithful two-draw
  resolver with empty-library loss.

---

## 3. Titans' Nest

- **Name / id:** Titans' Nest — `75d4e6f3-73cb-4799-bcb9-c1f5bc234a02` (IKO, rare, #212)
- **Cost / type:** `{1}{B}{G}{U}` (mana value 4); Enchantment; black, green, blue
- **Keywords:** Surveil
- **Oracle text:**

  > At the beginning of your upkeep, surveil 1. (Look at the top card of your library. You may put that card into your graveyard.)
  > Exile a card from your graveyard: Add {C}. Spend this mana only to cast a spell that's one or more colors without {X} in its mana cost.

### What must be implemented

Characteristics:
- A noncreature enchantment, mana value 4, colours B/G/U. It is not cast at instant timing;
  it is a permanent. No summoning sickness. It can be destroyed/exiled like any enchantment.

Upkeep trigger `At the beginning of your upkeep, surveil 1.`:
- Triggers only on its controller's turn, at the beginning of that player's upkeep, if the
  enchantment is on the battlefield at that moment. It is mandatory (no "may" on the
  trigger itself; the "may" is inside surveil).
- Surveil 1 is a keyword action, **not** scry: look at the top card of your library, then
  either put it into your graveyard or leave it on top. With surveil 1 there is no
  reordering (that only matters for surveil N > 1). The card is not revealed to opponents.
- The trigger uses the stack; the surveil happens on resolution. If Titans' Nest leaves the
  battlefield before resolution, the trigger still resolves (it is already on the stack) and
  the controller still surveils.
- The current `ScryModal` only reorders and the `surveil` effect merely opens it; a real
  surveil action must be added (put into graveyard as the meaningful choice). This is
  shared with every other surveil card.

Mana ability `Exile a card from your graveyard: Add {C}.`:
- An activated **mana ability** with a non-mana cost: exile a card from your graveyard. It
  uses no tap, no mana, and no other resource, so it can be activated repeatedly as long as
  the graveyard has cards.
- Because it is a mana ability, it does not use the stack, cannot be responded to, and can
  be activated whenever its controller has priority, including while paying costs. The
  exile is part of the cost, so it happens on activation.
- The card exiled may be **any card** in the controller's graveyard: creature, instant,
  sorcery, artifact, enchantment, land, planeswalker, battle. It cannot be a card in another
  player's graveyard. If the graveyard is empty, the ability cannot be activated.
- The produced mana is one **colourless** `{C}`. The table already has a `C` pool field.
- Cost/effect ordering: the exile happens first (cost); the mana is added on resolution of
  the mana ability. There is no window to respond between them.

Restricted mana `Spend this mana only to cast a spell that's one or more colors without {X} in its mana cost.`:
- This is a **spending restriction attached to each produced mana unit**, not to the
  permanent. It must travel with the `{C}` in the pool and be checked at payment time.
- Legal use: casting a spell that (a) has **one or more colours** — i.e. is monocoloured or
  multicoloured, determined by the spell's colours — and (b) has **no `{X}`** anywhere in
  its mana cost. The mana may pay any part of that spell's cost: coloured pips or generic.
- Illegal use:
  - Casting a colourless spell (including a colourless artifact, an Eldrazi with Devoid,
    and any spell with no coloured mana symbols).
  - Casting a coloured spell whose mana cost contains `{X}` (even with X = 0).
  - Activating any ability (this mana may not fund abilities at all).
  - Paying a cost that is not "cast a spell" (e.g. an additional cost of a non-cast action).
- The restriction is on the **spell's mana cost**, not on additional costs: `{X}` appearing
  only in an additional cost does not disqualify a coloured spell. Conversely, an
  alternative/cost-reduced cast still uses the spell's mana cost for this check.
- If the only mana left in the pool is this restricted `{C}` and the spell does not qualify,
  the cast is impossible; the mana is wasted at end of step rather than spent.

Choices, seats and edge cases:
- **Human seat:** a surveil prompt on upkeep with "put into graveyard" / "leave on top"; a
  mana-activation button for each card in the graveyard (or a chooser), with the produced
  mana visibly marked `{C} — only coloured spell without {X}`; payment UI must grey out
  illegal uses.
- **Bot seat:** must use the same restriction predicate when deciding whether a cast is
  payable. It must not treat the `{C}` as generic mana for a colourless artifact or an `{X}`
  spell. It should surveil toward filling its graveyard when it has a use for the mana.
- Edges:
  - Exiling the card that was just surveilled is legal (it is in the graveyard).
  - Multiple activations in one turn: legal, one card per `{C}`; the mana pool accumulates
    restricted `{C}` units.
  - The same card cannot be exiled twice; each activation removes a distinct card.
  - The ability can be activated with an empty hand/library; only the graveyard matters.
  - Mana restriction must survive step/phase changes only until the normal mana-pool
    emptying point.
  - A spell that is coloured only because of a colour indicator, or a colourless spell with
    a coloured additional cost, must be classified by the spell's actual colours, not by its
    additional costs.
  - `{X}` detection must cover `{X}`, `{X}{X}`, `{2}{X}` and phyrexian/hybrid forms — any
    occurrence of an X symbol in the mana-cost string.
  - The permanent's own cost contains no `{X}` and is B/G/U; it does not matter for the
    restriction (the restriction is about the spell being cast, not the source).

### Shared primitives needed

- **Existing to reuse:** `C` mana pool, `parseManaCostDetailed`, `canPayMana`/`spendMana`,
  `restricted-mana.ts`'s `ManaUnit`/`canSpendMana` shape, upkeep hook in
  `parsePhaseTriggers` (must be extended), graveyard zone.
- **Missing:** a real **surveil** action (look + optional graveyard), not the reorder modal;
  an activated mana ability whose cost is "exile a card from your graveyard"; a general
  **spell-predicate** for restricted mana ("one or more colours", "no `{X}` in mana cost");
  restrictions that are checked per mana unit at payment and that block ability costs; a
  shared "is this spell payable with this pool" function used by human and bot.

---

## 4. Vivi Ornitier

- **Name / id:** Vivi Ornitier — `ecc1027a-8c07-44a0-bdde-fa2844cff694` (FIN, mythic, #248)
- **Cost / type:** `{1}{U}{R}` (mana value 3); Legendary Creature — Wizard; 0/3; red, blue
- **Keywords:** none
- **Oracle text:**

  > {0}: Add X mana in any combination of {U} and/or {R}, where X is Vivi Ornitier's power. Activate only during your turn and only once each turn.
  > Whenever you cast a noncreature spell, put a +1/+1 counter on Vivi Ornitier and it deals 1 damage to each opponent.

### What must be implemented

Characteristics:
- Legendary red/blue Wizard, 0/3, mana value 3. Legend rule applies to additional copies.
- No evasion or protection. It can attack and block normally, and its power matters for
  the mana ability (including counters and continuous boosts).
- "Legendary" and "Wizard" matter to other effects; keep them.

Mana ability `{0}: Add X mana in any combination of {U} and/or {R}, where X is Vivi Ornitier's power. Activate only during your turn and only once each turn.`:
- Activated **mana ability** with cost `{0}` (no mana, no tap, no life). It resolves
  immediately without the stack and cannot be countered/responded to.
- X is the **current power at resolution**, not the printed 0: printed power + all `+1/+1`
  counters + all layer-7c boosts − all reductions, with a floor of 0. It must be read from
  the shared power calculator, not from `card.power`.
- The controller chooses **any combination** of `{U}` and `{R}` totalling X. For X = 3:
  3U, 2U+1R, 1U+2R, 0U+3R are all legal; also produce all of one colour. The choice is made
  on activation and stored per activation.
- If X = 0 the ability produces no mana. Decide and document whether activation is allowed
  (it should be allowed as an activation that adds nothing and consumes the once-per-turn);
  the bot should never choose it. The payment path must not treat a zero-mana activation as
  producing a generic mana.
- Timing restriction "Activate only during your turn": legal only on the controller's own
  turn, at any point they have priority (upkeep, draw, main, combat, end). Illegal on any
  opponent's turn, even with priority. This is a restriction on activation, not on the mana.
- "only once each turn": a **per-object** activation limit. Track activations against this
  specific permanent. If it leaves the battlefield and returns it is a new object and the
  limit resets (the new object has not been activated this turn). If it is copied, the copy
  has its own limit. If the source is phased out and back in, it remains the same object,
  so the limit does not reset (phasing does not change zones).
- The mana is unrestricted `{U}`/`{R}` after production. It empties at the normal
  end-of-step/phase point; it does not persist for the turn.

Cast trigger `Whenever you cast a noncreature spell, put a +1/+1 counter on Vivi Ornitier and it deals 1 damage to each opponent.`:
- Triggers on the **cast** event, when the spell is put on the stack (not on resolution).
  It triggers even if the spell is later countered. It triggers once per spell cast.
- Only spells that are **noncreature** at cast time: artifacts, enchantments, instants,
  sorceries, planeswalkers, battles, kindred and any other noncreature spell type. A
  creature spell, including an artifact creature spell, does not trigger it. A spell that
  becomes a creature only after it resolves still was a noncreature spell on the stack.
- It does not trigger for copies of spells (copies are not cast) and not for spells put
  directly onto the stack without being cast.
- It triggers for spells cast without paying their mana cost, and for spells cast from any
  zone an effect allows.
- The source must be on the battlefield at the moment the spell is cast; if Vivi is not on
  the battlefield (e.g. it is the spell being cast), it does not trigger.
- On resolution, in order:
  1. Put one `+1/+1` counter on Vivi. If Vivi has left the battlefield before resolution,
     this part does nothing (a counter cannot be put on a non-permanent), but it is not an
     illegal resolution.
  2. "it deals 1 damage to each opponent": each opponent (all opponents in multiplayer,
     each separately) loses 1 life from 1 damage. If Vivi has left the battlefield, the
     ability still resolves and deals the damage using last-known information about the
     source; the damage is still dealt. The counter part simply fails.
- "each opponent" means every opponent, not "target opponent" and not "the first opponent
  with life > 0". The current `applyEffectsBatch` damage branch hits only the first living
  opponent and must not be reused for this.
- Damage is noncombat damage from a source. It does not cause commander damage even if Vivi
  is a commander (commander damage only counts combat damage). If Vivi has lifelink from
  another effect, the damage gains life; lifelink is a separate static ability evaluated on
  damage.
- The counter is a real `+1/+1` counter and increases Vivi's power, which in turn increases
  the mana ability's X. Other counter types do not count for power.

Choices, seats and edge cases:
- **Human seat:** a split-mana chooser for the activation (X shown from current power,
  `{U}`/`{R}` sliders), a visible "activated this turn" marker, and a timing gate that
  disables the ability on opponents' turns. The cast trigger must be surfaced as a stack
  object, not applied instantly.
- **Bot seat:** activate once per turn for the colours it needs, using the same power and
  once-per-turn state; evaluate the noncreature-cast trigger (always good: counter + 1
  damage to each opponent), and never fan damage to a single opponent.
- Edges:
  - X = current power including the +1/+1 counter just added by an earlier trigger; power
    is dynamic.
  - A `-1/-1` counter or a power reduction can lower X; floor at 0.
  - Two Vivi objects (legend rule normally prevents it, but a copy could exist briefly):
    each has its own once-per-turn limit.
  - Vivi leaves and returns in the same turn: new object, the ability can be activated
    again that turn.
  - The trigger fires for a noncreature spell cast in response to Vivi being destroyed, as
    long as Vivi was on the battlefield when the spell was cast.
  - If the trigger resolves with Vivi gone, only the damage happens.
  - A spell that is both an artifact and a creature (artifact creature) is a creature spell,
    so no trigger.
  - A spell with "cannot be countered" still triggers; a spell that is countered still
    triggered.
  - In a two-player game "each opponent" is one opponent; in four-player it is three
    separate 1-damage events.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` (for the `{0}` cost), `getEffectiveCreaturePower`
  (must become the full power calculator), `U`/`R` pool, `Wizard` type data, legendary
  handling, `commandDamage` (not used here).
- **Missing:** a mana ability with variable X = current power and a split colour choice;
  per-object "once each turn" and "your turn" activation restrictions; a cast-event hook
  with a noncreature filter; `+1/+1` counter addition as an effect; "each opponent" damage
  fan-out (the current batch hits one opponent only); last-known-information damage from a
  source that has left the battlefield.

---

## 5. Guidelight Optimizer

- **Name / id:** Guidelight Optimizer — `e9fc07dd-05b1-49ed-a3ee-46c31b8e0a3d` (DFT, common, #45)
- **Cost / type:** `{1}{U}` (mana value 2); Artifact Creature — Robot; 2/1; blue
- **Keywords:** none
- **Oracle text:**

  > {T}: Add {U}. Spend this mana only to cast an artifact spell or activate an ability.

### What must be implemented

Characteristics:
- Blue artifact creature, 2/1, mana value 2. It is both an artifact and a creature:
  affected by artifact removal and creature removal, counts for both "artifact" and
  "creature" effects, and is a legal target for both.
- No keywords. It is subject to summoning sickness as a creature. It can attack and block
  and can be destroyed by damage/deathtouch.

Mana ability `{T}: Add {U}. Spend this mana only to cast an artifact spell or activate an ability.`:
- Activated mana ability: tap cost only, no mana. Resolves without the stack, cannot be
  responded to, can be activated whenever the controller has priority (including while
  paying costs).
- Summoning sickness applies: a creature's `{T}` ability cannot be activated unless it has
  been controlled continuously since the beginning of the turn or has haste (it has no
  haste). `canActivateTapAbility` / `hasSummoningSickness` must gate it. If it gains haste
  from another effect, it can be used immediately.
- Produces one blue mana with a **spending restriction attached to that mana unit**:
  legal uses are (a) casting an **artifact spell**, or (b) **activating an ability**.
  - "Cast an artifact spell": any spell with the artifact card type on the stack, including
    an artifact creature spell, a coloured artifact spell, an artifact spell with `{X}`, an
    artifact spell cast via an alternative cost, and the artifact portion of any cast. The
    mana may pay coloured or generic parts of that spell and its additional casting costs.
  - "Activate an ability": any **activated ability** of any object the player controls (or
    an ability they are permitted to activate), including mana abilities, sacrifice
    abilities, equip, and abilities of nonartifacts. The mana may pay any part of that
    ability's cost (mana and generic).
  - Illegal uses: casting a nonartifact spell (instant, sorcery, creature that is not an
    artifact, enchantment, planeswalker, battle), and paying any cost that is neither an
    artifact spell cast nor an ability activation.
  - The restriction is checked at payment time; unrestricted generic mana must be spent
    before/alongside it only according to the normal payment rules. If the only available
    mana is this restricted `{U}` and the use is illegal, the cast/activation is impossible
    and the mana is wasted at end of step.
- The mana is `{U}`, so it can satisfy a blue pip or a generic cost of a legal use.

Choices, seats and edge cases:
- **Human seat:** the mana button must be disabled while summoning-sick, and the produced
  mana must be marked "artifact spell or ability only". Payment UI must grey out
  nonartifact spells and non-ability costs.
- **Bot seat:** must call the same predicate before counting this mana as available; it must
  not use it to cast a nonartifact spell or to pay a non-ability cost, and it must respect
  summoning sickness (no activation on the turn it enters unless hasted).
- Edges:
  - Casting an artifact creature spell: legal (it is an artifact spell).
  - Casting a coloured artifact spell: legal (artifact type, not colour, is the test).
  - Casting a colourless nonartifact spell: illegal.
  - Activating an ability of a nonartifact permanent: legal.
  - Activating an equipment's equip ability: legal.
  - Paying an additional cost of an artifact spell: legal.
  - Paying a cost that is not an ability activation (e.g. an additional cost of a
    nonartifact spell, or a special action): illegal.
  - The artifact creature is tapped for the ability and cannot also attack/block that turn
    unless untapped by another effect.
  - If it is also a blue creature, effects that care about artifacts and creatures both see
    it; no special code beyond normal type checks.
  - If it loses the artifact type (e.g. an effect removes types), it is still a creature; the
    mana restriction is a property of the mana already produced and does not change
    retroactively.
  - Mana restriction must not be confused with "artifact spell" = a spell that will become
    an artifact permanent; the check is the spell's types on the stack.

### Shared primitives needed

- **Existing to reuse:** `restricted-mana.ts` (`ManaUnit`, `ManaRestriction`,
  `canSpendMana`, `SpellCharacteristics`) — extend the restriction enum; `U` pool;
  summoning-sickness helpers; `parseManaCostDetailed`.
- **Missing:** a restriction that names a **set of allowed uses** ("artifact spell" OR
  "activate an ability"), carried per mana unit and checked at payment; a shared
  payability predicate for casting and for activating abilities; correct summoning-sickness
  gating on a creature's `{T}` mana ability; the payment UI showing why a use is illegal.

---

## 6. Hallar, the Firefletcher

- **Name / id:** Hallar, the Firefletcher — `c896643e-eeef-49a6-a1ca-2577b55af2b0` (DOM, uncommon, #196)
- **Cost / type:** `{1}{R}{G}` (mana value 3); Legendary Creature — Elf Archer; 3/3; green, red
- **Keywords:** Trample
- **Oracle text:**

  > Trample
  > Whenever you cast a spell, if that spell was kicked, put a +1/+1 counter on Hallar, then Hallar deals damage equal to the number of +1/+1 counters on it to each opponent.

### What must be implemented

Characteristics:
- Legendary green/red Elf Archer, 3/3, mana value 3, with trample. Legend rule applies to
  extra copies. Trample is a static combat ability.

Trample:
- When Hallar attacks and is blocked, it must assign at least lethal damage to each blocker
  before any excess can be assigned to the player/planeswalker it is attacking; excess
  (damage beyond the blockers' lethal) tramples over.
- When unblocked, all its combat damage goes to the player/planeswalker.
- With multiple blockers, the controller orders blockers and assigns damage; lethal must be
  assigned to each in order before trampling over. Deathtouch (if granted) allows 1 damage
  to count as lethal. First/double strike changes when damage is assigned/dealt.
- If a blocker has protection from Hallar's colours, damage to that blocker is prevented,
  but it still must be assigned lethal before trample overflow. Trample damage assignment
  cannot skip a blocker because its damage would be prevented.
- The current combat code has no trample enforcement; it must be shared by the human and
  bot combat resolvers.

Cast trigger `Whenever you cast a spell, if that spell was kicked, ...`:
- Triggers on the **cast** event for any spell the controller casts. Hallar must be on the
  battlefield when the spell is cast; when Hallar itself is cast it is on the stack, not the
  battlefield, so its own cast does not trigger it.
- **Intervening-if** "if that spell was kicked": the condition is checked when the trigger
  would be put on the stack and again when it resolves. Because "was kicked" is a fact about
  how the spell was cast, it does not become false if the spell is countered or otherwise
  leaves the stack; the trigger still resolves. The condition being false at the cast event
  means no trigger at all.
- "Kicked" requires a kicker/multikicker implementation and a per-spell `kicked` flag:
  - A spell is kicked if its kicker cost was paid. For multikicker, it is kicked if the
    multikicker cost was paid one or more times (a single "kicked" boolean is enough for
    this card).
  - Paying kicker is an optional additional cost chosen as the spell is cast; the flag must
    live on the spell object and survive to the trigger's resolution (last-known
    information after the spell leaves the stack).
  - A spell that is copied is not "cast"; copies are not kicked (no trigger, and no cast).
- The trigger is not optional once the kicked spell is cast (no "may").

Resolution, in order:
1. Put one `+1/+1` counter on Hallar. If Hallar has left the battlefield before resolution,
   no counter is put (it is not a permanent), but this is not an illegal resolution.
2. Hallar deals damage equal to **the number of `+1/+1` counters on it** to each opponent.
   The count is taken **after** the counter from step 1 is added, so the new counter counts.
   Only `+1/+1` counters count; `-1/-1` and other types do not.
   - "each opponent" = every opponent, each separately; not a single target and not "the
     first opponent with life > 0". `applyEffectsBatch` currently fans damage to one
     opponent only and must not be reused here.
   - If Hallar has left the battlefield, the damage still happens using the last-known
     number of `+1/+1` counters (the ability resolves; only the counter placement fails).
3. The damage is one source dealing the same amount to each opponent. It is noncombat damage
   (no commander damage even if Hallar is a commander). Lifelink, if granted, applies.

Choices, seats and edge cases:
- **Human seat:** a kicker choice when casting a kicked spell (pay the extra cost); the
  trigger as a stack object with the counter and the per-opponent damage amount shown
  (`+1/+1` counters after the new one). No target selection (it is "each opponent").
- **Bot seat:** must be able to cast kicked spells when worthwhile, set the flag, use the
  same counter count and fan damage to every opponent.
- Edges:
  - Kicked spell is countered: trigger still resolves and deals damage.
  - Kicked spell is cast with Hallar not on the battlefield: no trigger.
  - Hallar is destroyed in response to its own trigger: step 1 fails, step 2 uses LKI.
  - Hallar has extra `+1/+1` counters from other sources: they all count.
  - Hallar has a `-1/-1` counter: it does not reduce the `+1/+1` count except through the
    normal annihilation state-based action.
  - A kicked spell with `{X}` or an alternative cost: "was kicked" is independent of how it
    was paid; the flag controls.
  - Multiple kicked spells cast in one turn: one trigger each; the counter and damage
    amount grow across them.
  - Two Hallars on the battlefield (legend rule usually prevents it, but a copy could
    exist briefly): each triggers independently on the same cast.
  - Trample plus deathtouch/first strike must follow the full combat damage rules.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (trample detection), damage/life structures,
  `+1/+1` counter concept (must become typed), cast/stack structures in the table,
  commander tracking.
- **Missing:** enforced **trample** in the shared combat resolver (lethal-before-overflow,
  multi-blocker ordering, deathtouch/first-strike interaction); a **kicker/multikicker**
  cost and per-spell `kicked` flag; a cast-event hook ("whenever you cast a spell") with an
  intervening-if checked twice; typed `+1/+1` counter counting; "each opponent" damage
  fan-out; last-known-information resolution for a source that has left the battlefield.

---

## 7. Heartlash Cinder

- **Name / id:** Heartlash Cinder — `f1c38e02-5df3-4655-a18f-a7be2c352b7b` (EVE, common, #56)
- **Cost / type:** `{1}{R}` (mana value 2); Creature — Elemental Warrior; 1/1; red
- **Keywords:** Haste, Chroma (the "Chroma —" prefix is an ability word, not a keyword)
- **Oracle text:**

  > Haste
  > Chroma — When this creature enters, it gets +X/+0 until end of turn, where X is the number of red mana symbols in the mana costs of permanents you control.

### What must be implemented

Characteristics:
- Red 1/1 Elemental Warrior, mana value 2, with haste. Haste lets it attack and use `{T}`
  abilities the turn it enters (it has no `{T}` ability of its own).
- "Chroma" is an ability word with no rules meaning; it only groups the ability. Do not
  parse it as a keyword that does anything.

ETB trigger `When this creature enters, it gets +X/+0 until end of turn, ...`:
- Mandatory enters-the-battlefield trigger (no "may"). It triggers only when the creature
  actually enters the battlefield; it is not a cast trigger and does not trigger if the
  creature spell is countered or the permanent is put into a different zone.
- The trigger uses the stack. On resolution it applies a **continuous power modification**,
  not counters: a +X/+0 effect with duration "until end of turn" (layer 7c). It is not a
  `+1/+1` counter and does not interact with counter removal; it stacks with counters and
  with other boosts.
- X is computed **on resolution**: the number of **red mana symbols** in the mana costs of
  **permanents you control** at that moment. The source counts itself, because on
  resolution it is a permanent its controller controls and its cost `{1}{R}` contains one
  red symbol. So the baseline is usually at least 1 (its own `{R}`).
- Counting rules for "red mana symbols":
  - Each `{R}` counts 1; `{R}{R}` counts 2.
  - A hybrid symbol containing red counts as a red mana symbol: `{R/G}`, `{R/U}`,
    `{R/W}`, `{R/B}`, `{2/R}` each count 1 per symbol (a symbol is red if red is one of its
    parts). A hybrid of two non-red colours does not count.
  - A Phyrexian red symbol `{R/P}` counts 1.
  - Generic, `{X}`, `{C}`, snow and non-red coloured symbols do not count.
  - Count every symbol in the mana cost, not the number of red mana spent and not the
    colour identity.
- "Permanents you control": only battlefield permanents controlled by the trigger's
  controller at resolution. Include artifacts, enchantments, lands, planeswalkers, battles
  and creatures; only their mana costs matter, so a land normally contributes 0. Include
  tokens only if their mana cost is nonempty (tokens created by these effects normally have
  no mana cost). Include face-down permanents as having no mana cost (morph/manifest), so
  they contribute 0. Include the back face of a double-faced permanent using its current
  face's mana cost; a transformed back face normally has no mana cost.
  - Control is determined at resolution; a permanent that changed controllers before
    resolution counts for its new controller.
- If the source has left the battlefield before resolution, the trigger fails to apply the
  boost (the permanent is gone); it is not an illegal resolution. The effect is applied to
  the source object, so if it changed zones it cannot receive the boost.
- The boost ends at end of turn in the cleanup step; it does not persist. Multiple copies of
  the trigger (e.g. blinked and re-entered) create separate until-end-of-turn effects that
  add together.
- Power can be reduced to 0 or below by other effects; combat damage uses the modified
  power. Toughness is unchanged (+0).

Choices, seats and edge cases:
- **Human seat:** show the computed X (with a breakdown of which permanents contribute) and
  apply the temporary boost; the card's displayed power must include the boost and any
  counters. No choices are made by the player (no targets, no "may").
- **Bot seat:** must apply the same boost on resolution and use the boosted power for
  combat and for any power-based effects later in the turn. It must not add a counter.
- Edges:
  - Enters, trigger on stack, source destroyed in response: no boost.
  - Enters, trigger resolves, then blocks/attacks: uses the boosted power.
  - Control of the Cinder changes before the trigger resolves: the boost applies to the
    object, but "permanents you control" uses the controller of the trigger (the player who
    controlled it when it triggered). Decide and document: the ability's controller is fixed
    when it triggers; apply the controller's permanents, and the boost to the source object.
  - A permanent with `{R/G}` contributes 1 red symbol; with `{R/G}{R}` contributes 2.
  - A permanent that is a copy of a red card uses the copied mana cost.
  - A permanent with no mana cost (token, face-down, land) contributes 0.
  - The Cinder itself contributes 1 (its `{R}`) while it is on the battlefield.
  - Multiple Heartlash Cinders each count all permanents including the other Cinders.
  - If the source is a commander, the boost does not make damage commander damage by itself;
    only combat damage counts for commander damage.
  - Summoning sickness does not stop the ETB or the boost; haste matters only for attacking
    and `{T}`.

### Shared primitives needed

- **Existing to reuse:** `entersTappedInfo`/ETB trigger patterns, `countDevotionSymbols`
  (it already counts a single colour's symbols including hybrid on the front face) —
  generalise it to "red symbols in each permanent's mana cost"; `getEffectiveCreaturePower`
  (must become a layer-aware power value); duration handling absent.
- **Missing:** a continuous-effect layer for "+X/+0 until end of turn" (not counters); a
  generic ETB trigger system wired to both seats; a **mana-symbol counter for one colour**
  over all permanents a player controls, with explicit face-down/DFC/token/copy rules; a
  shared power/toughness calculator that includes temporary boosts and typed counters; the
  "until end of turn" cleanup.

---

## 8. Deadly Rollick

- **Name / id:** Deadly Rollick — `0e13f735-54fa-42b6-aea4-ced33811d7d4` (CMM, rare)
- **Cost / type:** `{3}{B}` (mana value 4); Instant; black
- **Keywords:** none
- **Oracle text:**

  > If you control a commander, you may cast this spell without paying its mana cost.
  > Exile target creature.

### What must be implemented

Characteristics:
- Black instant, mana value 4 (three generic, one black). Cast at instant timing from hand
  or any zone an effect allows. It has one target and can be countered.

Alternative casting cost `If you control a commander, you may cast this spell without paying its mana cost.`:
- A **conditional alternative cost**. If, at the moment of casting, the caster controls a
  commander **permanent on the battlefield**, they may choose to pay no mana. Otherwise the
  normal cost `{3}{B}` applies.
- "Control a commander" means a permanent they control that is their commander. A commander
  in the command zone, graveyard, exile or library is not controlled. A commander that is
  currently a noncreature permanent (e.g. a commander planeswalker) still counts. In formats
  with no commander, the free cast is unavailable. A token copy of a commander is not a
  commander; only the designated card is.
- The alternative cost replaces the mana cost only: the spell still needs legal targets,
  timing and any additional costs (none here). It is still the same spell with mana value 4
  for effects that care (e.g. "counter target spell with mana value 4 or less", cost
  increases that apply to alternative costs, etc.).
- The choice is made while casting. If the caster controls a commander but chooses to pay
  the normal cost, that is legal. If they do not control one, only the normal cost is
  offered.
- Cost modifiers: if some effect increases the cost of the spell, that applies to the
  alternative cost (the alternative replaces the mana cost, not the total-cost process).
  Commander tax does not apply here because Deadly Rollick is not a commander and is
  normally cast from hand; if an effect lets it be cast from the command zone, the tax is
  not relevant to this card's own rules but the cost system must handle it consistently.
- Losing the commander after casting does not change the already-paid cost.

Effect `Exile target creature.`:
- One required target creature on the battlefield (any controller, including the caster's
  own creatures). If no legal creature exists, the spell cannot be cast.
- Targeting legality must enforce:
  - Hexproof: a creature an opponent controls with hexproof cannot be targeted by this
    spell (it is a spell the caster controls); a creature the caster controls with hexproof
    can be targeted by its controller.
  - Shroud: cannot be targeted at all.
  - **Protection from black**: this spell is black, so a creature with protection from black
    cannot be targeted by it. Protection from other colours/qualities is irrelevant to a
    black spell unless the spell has those qualities.
  - Protection from "everything"/from instants or from spells also applies if present.
- On resolution, exile the target. Exile is not destruction and is not damage: indestructible
  does not stop it, "can't be regenerated" is irrelevant, and "dies" triggers do not fire
  (the permanent left the battlefield by exile). Leaving-the-battlefield triggers do fire.
  If the target is illegal on resolution (e.g. it gained protection from black, gained
  shroud, or left the battlefield), the spell does nothing.
- If the creature is a commander, the owner may choose to put it into the command zone
  instead of exile (commander replacement); the spell still exiled it as far as the game is
  concerned, and the owner's choice is applied.
- A creature with "if this would be exiled, ..." replacement applies.

Choices, seats and edge cases:
- **Human seat:** when casting, offer the free alternative only if the human controls a
  commander permanent; otherwise charge `{3}{B}`. Target selection over all creatures with
  hexproof/shroud/protection legality enforced; the exile must go through the commander
  replacement prompt.
- **Bot seat:** the same commander check and the same free-cost decision; must not free-cast
  with the commander only in the command zone; must target a legal creature and use the
  shared target-legality function.
- Edges:
  - Commander is on the battlefield: free cast; commander is in the command zone: normal
    cost only.
  - The commander is a planeswalker/permanent that is not a creature: still a commander, so
    the free cast is legal.
  - The commander is also a token? A token copy is not a commander; a token that *is* the
    designated commander is impossible under normal rules (the commander card is the
    object), so treat "commander identity" as the card's designation, not the name/key.
    The bot engine's name-keyed commander identity is an approximation that must be fixed
    for this card (a second copy of the name is not a commander).
  - The only legal target is a creature with protection from black: the spell cannot be
    cast (no legal target).
  - The target gains hexproof/shroud/protection in response: the spell does nothing on
    resolution.
  - The target is exiled; its controller gets commander/zone-replacement choices.
  - The spell is cast for free and then countered: no exile; costs already chosen.
  - The spell is not a "commander spell" even if cast by a commander player.

### Shared primitives needed

- **Existing to reuse:** `isInstantSpeed`, `getTargetingSpec` (must become typed),
  `parseManaCostDetailed`/payment, command zone/commander tracking in the table
  (`commanderUids`), bot `commanderKey` (needs a correctness fix), zone/exile structures.
- **Missing:** an **alternative-cost framework** ("without paying its mana cost", conditional
  on a game-state predicate, chosen at cast); a correct "controls a commander" predicate
  (designation, not name); target legality including hexproof, shroud and **protection**
  against the spell's colour; exile with the commander replacement; a shared cast pipeline
  that applies cost modifiers and alternative costs consistently for human and bot.

---

## 9. Yavimaya Barbarian

- **Name / id:** Yavimaya Barbarian — `8e17377d-4dad-4144-b0ce-c849636096a2` (INV, common)
- **Cost / type:** `{R}{G}` (mana value 2); Creature — Elf Barbarian; 2/2; green, red
- **Keywords:** Protection
- **Oracle text:**

  > Protection from blue

### What must be implemented

Characteristics:
- Green/red Elf Barbarian, 2/2, mana value 2. No other abilities. It attacks and blocks
  normally and is affected by summoning sickness until its controller's next turn.

Static ability `Protection from blue`:
- Protection from a quality is a static ability with four separate effects (the DEBT
  mnemonic). All four must be enforced by the shared rules layer, not by ad-hoc combat code:
  1. **Damage (D):** all damage that would be dealt to it by **blue sources** is prevented.
     This applies to combat damage from blue creatures and to noncombat damage from blue
     spells/permanents/abilities. If a blue source would deal damage and another effect
     (e.g. "damage can't be prevented") says otherwise, that other effect wins. Damage from
     colourless or nonblue sources is dealt normally.
  2. **Enchant/Equip (E):** it can't be enchanted or equipped by **blue** Auras/Equipment.
     A blue Aura can't be attached; if one is already attached when protection is gained,
     a state-based action puts the Aura into its owner's graveyard. A blue Equipment
     becomes unattached (the Equipment stays on the battlefield).
  3. **Block (B):** it **can't be blocked by blue creatures**. A blue creature cannot be
     declared as a blocker for it. It can still be blocked by nonblue creatures, and it can
     still block blue creatures (protection does not prevent blocking).
  4. **Target (T):** it **can't be the target of blue spells or abilities**. A blue spell or
     a blue ability cannot choose it as a target. Nonblue spells/abilities can. This must be
     enforced in targeting legality before the target is chosen, and rechecked on
     resolution (a spell that became blue? colours generally don't change; still recheck).
- Determining "blue":
  - A spell is blue if its colour (from its mana cost/colour indicator) includes blue;
    Devoid and colourless spells are not blue.
  - A permanent is blue if its colour includes blue.
  - An ability is blue for targeting purposes when its source is blue; a blue permanent's
    activated/triggered ability is a blue ability. A colourless source's ability is not
    blue. (Document the source-colour rule in the shared function.)
  - A blue spell that is also another colour is still blue; protection from blue stops it.
- What protection does **not** do (must be tested):
  - It does not stop non-targeted effects: "destroy all creatures", "each creature gets
    -1/-1", "sacrifice a creature" (edicts do not target), "exile all", board wipes,
    forced sacrifice, or annihilator-like non-targeted choices.
  - It does not stop being blocked by nonblue creatures, and does not stop it from blocking
    blue creatures (it may block them; their damage to it is prevented by D, but its damage
    to them is dealt normally).
  - It does not stop damage from colourless or nonblue sources.
  - It does not remove it from combat or prevent it from attacking.
  - It does not stop counters being placed, or non-targeted exile.
- Combat interactions that must be correct:
  - A blue creature with trample blocked by Yavimaya: the attacker must still assign lethal
    damage to Yavimaya before trampling over; that damage is then prevented, but the trample
    assignment requirement is unchanged.
  - Yavimaya blocking a blue attacker: the blue attacker's combat damage to Yavimaya is
    prevented; Yavimaya's damage to the blue attacker is dealt (the attacker has no
    protection from green/red unless it does).
  - Double strike: each damage step re-applies prevention.
- Aura/Equipment state-based action details:
  - A blue Aura attached illegally goes to its owner's graveyard.
  - A blue Equipment becomes unattached but remains on the battlefield.
  - A nonblue Aura/Equipment is unaffected.
  - If Yavimaya loses protection (e.g. an effect removes abilities), blue Auras/Equipment
    can attach again.

Choices, seats and edge cases:
- **Human seat:** the targeting UI must reject blue spells/abilities and blue creature
  blockers; the combat UI must not offer blue blockers; damage resolution must show 0
  damage from blue sources; an attached blue Aura must be moved by the state-based cleanup.
- **Bot seat:** the same legality functions must be used when the bot targets, blocks,
  assigns damage and evaluates lethal. The bot must not target Yavimaya with a blue spell or
  ability and must not block it with a blue creature.
- Edges:
  - A blue spell with "can't be countered" is still blue and cannot target it.
  - A colourless spell with a blue additional cost is still colourless (not blue) for
    targeting; use the spell's actual colour.
  - A blue spell that destroys without targeting (not possible for "destroy target", but a
    non-targeted blue wipe) affects it normally.
  - An Aura that enters attached to it via "put onto the battlefield attached to" is
    illegal if blue; the Aura's controller chooses another legal object or the Aura is not
    put onto the battlefield.
  - Equipment attached by an effect (not the equip ability) follows the same blue rule.
  - If it gains protection from blue while already enchanted by a blue Aura, the Aura is
    put into the graveyard as a state-based action.
  - Protection from blue does not grant protection from blue *cards* in other zones; it
    only affects the permanent's interactions.
  - Multiple instances of protection from blue are redundant.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (detect "Protection" but it must not be treated as
  a simple keyword), `equipment.ts`'s attachment and target-legality patterns, the combat
  resolver, colour data (`colors` column).
- **Missing:** a real **protection quality model** (quality + all four DEBT effects) shared
  by targeting, combat blocking, damage prevention, and attachment; a colour/source-colour
  function for spells, permanents and abilities; state-based actions for illegal
  attachments; target legality that consults protection; trample-vs-protection interaction
  in the combat damage assignment.

---

## 10. Soul's Attendant

- **Name / id:** Soul's Attendant — `3223c0ac-cc22-4886-8919-11273b477cc7` (ROE, common)
- **Cost / type:** `{W}` (mana value 1); Creature — Human Cleric; 1/1; white
- **Keywords:** none
- **Oracle text:**

  > Whenever another creature enters, you may gain 1 life.

### What must be implemented

Characteristics:
- White 1/1 Human Cleric, mana value 1. No keywords, no evasion. Attacks and blocks
  normally; summoning sickness applies.

Triggered ability `Whenever another creature enters, you may gain 1 life.`:
- A **battlefield-entry trigger** (the current Oracle wording omits "the battlefield";
  it means enters the battlefield). It is not a cast trigger and not a dies trigger.
- "another creature": the entering permanent must be a creature (at the moment it enters)
  and must be a different object from Soul's Attendant itself. It triggers for creatures
  entering under **any player's control**, including opponents' creatures and the
  controller's own. It does **not** trigger for Soul's Attendant's own entry.
- "enters": any entry onto the battlefield from any zone (hand, library, graveyard, exile,
  command zone), by cast, by effect, by token creation, or face down. It does not trigger
  for a permanent that enters as a noncreature and later becomes a creature, and it does
  not trigger for a permanent that is merely put into another zone.
- Simultaneous entries: if several creatures enter at the same time, the ability triggers
  **once per other creature**. This includes the case where Soul's Attendant enters at the
  same time as other creatures: ETB triggers see all permanents that entered simultaneously,
  so it triggers for each of those other creatures. (It still excludes itself.)
- Multiple Soul's Attendants: each is a separate source and triggers independently for the
  same entering creature. When a second Soul's Attendant enters while the first is on the
  battlefield, the first triggers for the second; the second does not trigger for itself.
  Another copy entering while both are present causes both to trigger.
- The ability is optional: "you may gain 1 life." The controller chooses on resolution
  (or when the trigger resolves) whether to gain. It is not "may" to trigger; the trigger
  always goes on the stack, and the choice is made as it resolves. If the player declines,
  nothing happens. "You" is the controller of Soul's Attendant (the controller of the
  ability), not the controller of the entering creature.
- Gaining 1 life is a life-gain event and triggers "whenever you gain life" effects. It is
  one event of 1 life per resolved trigger.
- The trigger does not require the entering creature to still be on the battlefield when
  the trigger resolves; it triggers on the entry and resolves independently. If Soul's
  Attendant has left the battlefield before resolution, the trigger still resolves and its
  controller may still gain 1 life (the ability is already on the stack; its controller is
  fixed when it triggered).
- If the creature's entry is replaced such that it does not enter the battlefield (e.g. a
  replacement exiles it instead), no trigger occurs. If it enters and immediately leaves,
  the trigger already occurred.
- Token creatures count. A token that enters and then ceases to exist still triggered.
  A face-down 2/2 is a creature and triggers. A copy of a creature triggers as it enters.
- A creature entering with a "enters with counters" replacement still triggers normally.

Choices, seats and edge cases:
- **Human seat:** a "may" prompt for each trigger (or an auto-accept setting) that gains 1
  life; multiple simultaneous entries produce multiple independent prompts/stack objects,
  not one combined gain. The choice must be per trigger, not a single batch yes/no, if the
  rules are to be exact (a player may accept some and decline others).
- **Bot seat:** uses the same trigger collection and resolves each optional trigger with the
  same policy (normally accept: free life). It must trigger for opponents' creatures too,
  and must fire once per simultaneous entrant.
- Edges:
  - Soul's Attendant enters alone: no trigger (it is not "another").
  - Soul's Attendant plus three tokens enter simultaneously: three triggers.
  - An opponent's creature enters: triggers.
  - A creature enters face down: triggers.
  - A noncreature permanent that later becomes a creature: no trigger.
  - A creature put onto the battlefield by a resolving spell: triggers.
  - The entering creature has protection from white or shroud: irrelevant; the trigger does
    not target it.
  - The life gain is optional per trigger; declining one does not prevent others.
  - If a "you can't gain life" effect is active, the gain is replaced/does nothing as
    appropriate; the choice to try is still made.
  - If Soul's Attendant is destroyed in response to the entry trigger, the trigger still
    resolves and the player may gain 1 life.
  - Commander damage/poison etc. are unaffected; this is life gain only.

### Shared primitives needed

- **Existing to reuse:** the battlefield-entry pattern in `battlefield-entries.ts` (entry
  view, collect triggers), `gain_life` effect tag, life total, zone structures, the
  `+1/+1`-free path (no counters here).
- **Missing:** a generic **permanent-entered event** with type filtering, "another"
  (exclude the source object), any-controller scope and simultaneous-entry batching; an
  **optional ("you may") trigger** that surfaces a per-trigger choice to the human and a
  policy to the bot; a shared trigger controller/ownership model that survives the source
  leaving; a life-gain event pipeline. The current `parseCardEffects` cannot express the
  event, and the bot engine has no trigger machinery at all.

---

## Slice-level notes

- All ten rows remain `pending` in `database/card-rules/coverage.csv`; this audit does not
  promote any row. `audited` in the ledger would require the ledger to distinguish an
  audit from implementation; per the README, only implementation plus behavioral tests and
  independent review can reach `verified`.
- The cards in this slice cannot be implemented independently of the shared systems listed
  above. In particular, the current table's `applyEffectsBatch` damage branch (first living
  opponent only), the reorder-only `ScryModal` (no real surveil), the single numeric
  `counters` field (no typed `+1/+1`/`-1/-1`), the `getTargetingSpec` prompt-only targeting
  (battlefield only, one target, no protection/hexproof), and the bot engine's lack of a
  stack or trigger system make full human/bot parity impossible until those primitives are
  built once and shared.
- No application code, parser, test or ledger row was changed by this audit.
