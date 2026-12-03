# Batch 9, slice 2 — rules audit (data rows 811–820)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 811–820 excluding
  the header (batch 9, slice 2). Exactly these ten rows; no neighbouring rows are
  included.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, keywords,
  P/T and printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 811 | 9 | Bishop of Rebirth | 3d654bec-4eb2-4df6-b71e-ce59a718f903 | XLN, rare |
| 812 | 9 | Akoum Hellhound | 3a5ad1c8-3d70-43ed-9539-2aa6289c5c4a | ZNR, common |
| 813 | 9 | Phyrexian Warhorse | f42167ef-7858-4c66-b1bc-41c3288a8ee8 | DMU, common |
| 814 | 9 | Treasure Hunt | 76a2cb0e-3630-4307-ac80-bd850c1c256f | C18, common |
| 815 | 9 | Outbreak | f43c30d9-23a5-4872-925d-3427f5f57995 | PCY, uncommon |
| 816 | 9 | Karfell Harbinger | 4911016c-b92a-47cc-9553-b424d7be196a | KHM, common |
| 817 | 9 | Waterspout Djinn | 0c4d3ffe-3e4d-496f-98d7-60f3b1757b67 | JVC, uncommon |
| 818 | 9 | Up the Beanstalk | 2d5e991f-23b2-4db0-a452-7755125b1fd2 | WOE, uncommon |
| 819 | 9 | Endless Evil | 804b3378-b330-45d2-9e2c-602ec080f285 | CLB, rare |
| 820 | 9 | Peace and Quiet | 5d73accc-8f19-44d4-8216-c1acdbef3856 | ULG, uncommon |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving), `getManaCostTotal`, `canPayMana`,
    `spendMana` — mana parsing and payment from a colored pool. Payment is by total mana
    with a colour check, not a full cost-layer engine, and `spendMana` does not carry
    per-unit spending restrictions.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines. It is a text matcher, not an enforcement engine.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a **single numeric**
    counter value. Only `+1/+1` is assumed; counters are not typed and no separate
    continuous modifier is modelled.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` (upkeep/end only; draw/life/scry/proliferate only; no
    intervening-if, no optional/unless costs, no graveyard conditions, no "beginning of
    upkeep" sacrifice/return choices).
  - `parseCardEffects` — text tagger producing `ParsedCardEffect[]`; **not a resolver.**
    It tags `draw`, `gain_life`, `lose_life`, `scry`, `surveil`, `tutor`,
    `create_token`, `proliferate`, `destroy_or_exile_target`, `counter_spell`, `damage`;
    it is zone-, trigger-, target- and condition-blind.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **battlefield permanents only**,
    one target, no "enchantment" filter, no "creature card in a graveyard" filter, no
    multi-target, no protection/hexproof/ward check.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`, `land-search`, `battlefield-entries`, `recursion-power`,
    `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `restricted-mana.ts` — a real restriction unit (`ManaRestriction = 'none' |
    'legendary-spell-only'`, a `ManaUnit` carrying a restriction, and
    `canSpendMana(unit, SpellCharacteristics)`). Correct shape to generalise, but it
    only knows one restriction string and only spell payment, not special actions.
  - `mana-activation.ts` — one activation becomes one transaction; a model for mana
    abilities that do not use the stack, but not a general summoning-sickness-aware
    mana-ability engine.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It explicitly does
    **not** model targets, intervening-if rechecks, copies, delayed triggers,
    replacement effects, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` — draw, gain/lose life, scry/surveil, tutor, token creation,
    proliferate, damage. Damage is applied to the first living opponent only. Scry/surveil
    share a reorder modal; it is a scry modal, not a full surveil action.
  - `buildTokenCard` supports only a Treasure and a white 1/1 Spirit Soldier
    (`'Spirit Soldier'`, non-Treasure). There is no arbitrary token-copy engine.
  - Counters are one numeric `counters` field per `CardInstance`, reused as loyalty for
    planeswalkers. There is no typed counter store, no separate `-1/-1`, and no
    continuous modifier separate from counters.
  - Combat exists (attack/block/assign/damage/dies), but keyword enforcement is ad hoc:
    flying, first strike, reach, menace, lifelink, trample and protection are not
    enforced by a shared combat rules layer.
  - Targeting is one battlefield permanent; no graveyard/card targeting, no multi-target
    selection, no legality filter beyond the prompt text.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones and a floating-mana pool. **No stack, no priority, no
    triggered-ability machinery.** Abilities are hard-coded per card.
  - Cards are stored by name, so object identity, "another creature", copy identity and
    per-spell kicker/paid flags are name/keyed approximations.

Missing across both seats (required by at least one card in this slice):

1. **Layer/continuous-effect system with durations.** Layer 7c P/T modification
   ("until end of turn"), base-P/T setting for token copies, keyword grants, and
   "affects creatures of the chosen type" including creatures that enter or change type
   later in the turn.
2. **Typed counters and separate continuous modifiers.** `-1/-1` from Outbreak,
   `+2/+2` from landfall, `+2/+1` from an activation, and `+1/+1` counters must be
   distinct inputs to power/toughness, with state-based annihilation of `+1/+1` and
   `-1/-1` counters only.
3. **Cast/trigger event hooks.** "Whenever you cast a spell" with a per-spell mana value,
   cast-vs-copy distinction, and casting without paying a cost.
4. **Cost machinery.** Optional additional cost with a retained **kicked** flag
   (Phyrexian Warhorse), alternative cost that discards a card of a subtype (Outbreak),
   and mana-value independence from what was paid.
5. **Restricted mana generalisation.** Per-unit predicates beyond one hard-coded string,
   able to allow (a) a special action (foretell) and (b) a spell class (instant/sorcery),
   checked at payment time and never silently spent on another cost.
6. **Foretell.** The special action (pay `{2}`, exile a card with foretell from hand face
   down), the face-down exile provenance and the later foretell-cost cast.
7. **Token-copy engine with copiable values and overrides.** Arbitrary token copies of a
   creature (Endless Evil), including "except 1/1", copy-of-a-copy, DFC faces, static
   P/T abilities that still apply, and the legend rule.
8. **Aura support.** Enchant restriction ("creature you control"), target legality at
   cast and resolution, attach, unattached-Aura state-based action, Aura move, and Aura
   off/on control changes.
9. **Dies triggers with last-known information (LKI) and intervening-if.** "When
   enchanted creature dies, if that creature was a Horror" (Endless Evil), and
   simultaneous destruction handling.
10. **Multi-target spells with exactly N targets and per-target legality rechecks.**
    Peace and Quiet, including all-targets-illegal resolution and protection/hexproof/
    ward at targeting time.
11. **Destroy with regeneration and indestructible.** Peace and Quiet must use the same
    destruction pipeline as creature combat removal.
12. **Land-enters event.** Akoum Hellhound's landfall trigger, once per land permanent,
    with control at the time of entry.
13. **Upkeep "unless" choice with a non-targeted return-to-hand.** Waterspout Djinn,
    including untapped-Island subtype check and owner-vs-controller return.
14. **Combat keyword enforcement.** Flying and vigilance for Bishop of Rebirth and
    Waterspout Djinn, shared by both seats.
15. **Creature-type choice.** Outbreak must offer a real creature-type choice (including
    changeling interactions and types no creature currently has) to both seats.
16. **Library reveal loop and decking.** Treasure Hunt reveals until a nonland; drawing
    from an empty library is a loss (Up the Beanstalk).
17. **Sacrifice as a cost and as an effect.** Phyrexian Warhorse's "sacrifice another
    creature" and Waterspout Djinn's "sacrifice this creature unless...".

---

## 1. Bishop of Rebirth

- **Name / id:** Bishop of Rebirth — `3d654bec-4eb2-4df6-b71e-ce59a718f903` (XLN, rare, #5)
- **Cost / type:** `{3}{W}{W}` (mana value 5); Creature — Vampire Cleric; white; 3/4
- **Keywords:** Vigilance
- **Oracle text:**

  > Vigilance
  > Whenever this creature attacks, you may return target creature card with mana value 3 or less from your graveyard to the battlefield.

### What must be implemented

Characteristics:
- White creature, mana value 5, power 3, toughness 4. It is a Vampire Cleric. Nothing in
  this slice depends on those subtypes, but they must remain readable to type-based
  effects and the copy engine.
- Cast only as a creature spell at sorcery timing (normal timing; no flash).

Vigilance:
- "Vigilance" is a static keyword ability: attacking doesn't tap the creature, and it can
  still block. It is enforced at the moment attackers are declared (`doesAttackTapCard`
  already exists for the "does attacking tap it" question) and must not be modelled as a
  triggered ability.
- Losing vigilance after attackers are declared does not tap it retroactively; gaining
  vigilance after attackers are declared does not untap it. The keyword matters only for
  future declarations.
- A creature that enters the battlefield attacking (not declared) was never "declared as
  an attacker"; this matters for the attack trigger below, not for vigilance.

Attack trigger — `Whenever this creature attacks, you may return target creature card with mana value 3 or less from your graveyard to the battlefield.`
- It is a **triggered ability**, not a static or replacement effect. It triggers once for
  each time the Bishop is declared as an attacker, including in each extra combat phase
  and including when it is a declared attacker in a two-headed-giant-style multi-defender
  situation (one declaration, one trigger).
- It does not trigger when the Bishop is put onto the battlefield attacking (for example
  by a "put onto the battlefield attacking" effect). Such a permanent is attacking but
  was never declared as an attacker, so "attacks" triggers do not fire.
- It does not trigger for attacking a planeswalker specifically; declaring it as an
  attacker for any attack is enough.
- Trigger condition is checked at declaration. Removing the Bishop from combat, tapping
  it, or destroying it after the trigger is on the stack does not remove the trigger; the
  ability remains on the stack and resolves independently (the source is only needed for
  the effect's "your graveyard", which is the controller at trigger time).

Target and "you may":
- The ability **targets** one "creature card ... from your graveyard". The target is a
  card in its controller's graveyard, not a battlefield permanent. Target choice happens
  when the trigger is put on the stack.
- If there is no legal target in the controller's graveyard, the trigger cannot be put on
  the stack and is simply removed; the "you may" does not let it trigger with no target.
- "You may" is resolved at resolution: after the target has been chosen, the controller
  chooses whether to return it. If the target has become illegal by then (for example it
  left the graveyard, or its mana value is no longer 3 or less because of an effect that
  modifies cards in a graveyard), the ability does nothing; the "may" choice is moot.
- "Your graveyard" means the graveyard of the player who controlled the Bishop when the
  ability triggered. If control of the Bishop changes after the trigger but before
  resolution, the ability's controller is still the player who controlled it at trigger
  time, and the effect reads that player's graveyard.
- Target legality:
  - It must be a **creature card** in the graveyard. A noncreature card (including an
    Aura or an artifact) is illegal. A card that is a creature on its front face but has
    another card type (for example an artifact creature card) is legal.
  - Mana value must be **3 or less**. Mana value is computed from the card's mana cost
    as it exists in the graveyard: `{X}` counts as 0 outside the stack; a modal
    double-faced card uses the front face's mana value; a split card uses the combined
    mana value of both halves (rule 202.3). A card with mana value 0 is legal.
  - The target must be a card, not a token. Tokens cease to exist when they leave the
    battlefield and are never cards in a graveyard.
  - The target's owner does not have to be the Bishop's controller, but in practice a
    card in your graveyard is owned by you (cards go to their owner's graveyard). The
    return puts it onto the battlefield under its **owner's** control, not necessarily
    the trigger controller's control.

Return-to-battlefield effect:
- This is a zone change from graveyard to battlefield, not a cast and not a resurrection
  spell. It does not pay any cost, does not use the stack separately, and cannot be
  responded to between the choice and the return.
- The returned permanent is a new object. It enters untapped unless a replacement effect
  says otherwise, enters with any "enters with" counters/replacements, and triggers all
  enters-the-battlefield abilities. It has summoning sickness unless it has haste.
- If the returned card is an Aura, it cannot be a target here because the target must be
  a creature card; a creature card that becomes an Aura in the graveyard is still checked
  as a card, so use its current card types in the graveyard.
- If the returned card is a commander, returning it from the graveyard to the battlefield
  is allowed; the commander replacement applies only to battlefield-to-graveyard or
  battlefield-to-exile moves, so it does not interfere.
- If an effect replaces the return (for example "if a card would be put onto the
  battlefield, exile it instead"), the replacement applies.
- If the returned creature has a "when this creature enters" trigger, that trigger goes
  on the stack after the return and resolves normally.
- The ability does not require the Bishop to still be on the battlefield at resolution.
  If the Bishop dies in combat after the trigger, the return still happens.

Choices the seats must expose:
- Human: on attack, choose a legal graveyard creature card (or decline the "may" at
  resolution); the UI must show only creature cards with mana value 3 or less and must
  let the player decline.
- Bot: decide whether returning a creature is worth it; choose the best legal target by
  board impact, not by the first card in the graveyard; never return a card that is
  simply the highest mana value if it is irrelevant; do not assume the human path is
  different.

Edge cases:
- No legal graveyard card at trigger: the ability never goes on the stack; no log entry
  pretending it did.
- Target leaves the graveyard in response: the ability resolves and does nothing.
- Target's mana value is exactly 3: legal.
- Target is a card with `{X}` in its cost: mana value 0 in the graveyard, legal.
- Target is a split card whose combined mana value is 4: illegal even if one half is 2.
- Bishop attacks, trigger is put on the stack, Bishop is destroyed before resolution:
  the return still resolves (the effect does not need the source).
- Bishop is put onto the battlefield attacking: no trigger.
- Two Bishops attack: two separate triggers, each with its own target and "may" choice.
- The returned creature enters under its owner's control; if somehow the card's owner is
  an opponent (a card can be put into your graveyard only by an effect that overrides the
  owner rule, but if it happens), the opponent gets the permanent.

### Shared primitives needed

- **Existing to reuse:** mana payment and creature casting; `cardHasKeyword('Vigilance')`
  as a text check (but not enforcement); the zone structures; `trigger-stack.ts` for
  putting a triggered ability on the stack.
- **Missing:**
  - Attack-declaration event wired to both seats, with "was declared as an attacker"
    distinct from "is attacking".
  - Graveyard-card targeting with a mana-value predicate and mana-value computation in
    non-stack zones (`{X}` = 0, split/MDFC rules).
  - Optional ("you may") triggered abilities with target chosen on the stack and the
    choice made on resolution.
  - Return-from-graveyard-to-battlefield zone change with owner control, new-object
    semantics, enters replacements/triggers, and commander handling.
  - Vigilance enforcement in the shared combat layer (attack does not tap; still blocks).
  - Per-object "/your graveyard" controller identity at trigger time.

---

## 2. Akoum Hellhound

- **Name / id:** Akoum Hellhound — `3a5ad1c8-3d70-43ed-9539-2aa6289c5c4a` (ZNR, common, #133)
- **Cost / type:** `{R}` (mana value 1); Creature — Elemental Dog; red; 0/1
- **Keywords:** Landfall (ability word; no rules meaning)
- **Oracle text:**

  > Landfall — Whenever a land you control enters, this creature gets +2/+2 until end of turn.

### What must be implemented

Characteristics:
- Red creature, mana value 1, base power 0, toughness 1. It dies to any effect that gives
  it -1 toughness or deals 1 damage. It is an Elemental Dog; the subtypes matter only to
  type-based effects and the copy engine.
- Cast only as a creature spell at sorcery timing; it has no flash.

Landfall trigger:
- "Landfall" is an ability word and has no rules meaning. The actual ability is the
  triggered ability "Whenever a land you control enters, this creature gets +2/+2 until
  end of turn."
- **Event:** a land permanent enters the battlefield under the controller's control. This
  includes:
  - the normal land drop for the turn;
  - a land put onto the battlefield by an effect (Rampant Growth, Crop Rotation,
    Scapeshift, etc.);
  - a land entering from a graveyard, exile, library or command zone;
  - a token land entering (for example a token that is a copy of a land);
  - a land entering under the controller's control because an opponent's effect put it
    there (control at the time of entry is what matters).
- It does **not** trigger when:
  - a land enters under another player's control;
  - a permanent that is not a land enters;
  - a permanent becomes a land while already on the battlefield (no entry event);
  - a land is played but the entry is replaced by something that does not put it onto the
    battlefield.
- **Once per land permanent.** If multiple lands enter simultaneously, the ability
  triggers once for each land permanent that enters (each entering permanent is a
  separate event for "whenever a land enters" purposes). The triggers are put on the
  stack in APNAP order and resolve one at a time.
- The trigger checks that the Hellhound is on the battlefield at the time the land
  enters. If the land and the Hellhound enter simultaneously, the game state after the
  event includes the Hellhound, so it sees the land enter and triggers (enters triggers
  use the game state immediately after the event). If the Hellhound is not on the
  battlefield (in hand, graveyard, exiled, phased out, or face down as a non-Hellhound),
  no trigger.
- The trigger is mandatory. It goes on the stack and can be responded to (including
  killing the Hellhound; the ability still resolves, but if the Hellhound is gone the
  +2/+2 applies to a creature that no longer exists and does nothing). If the trigger is
  countered (for example by a "counter target triggered ability" effect), no pump.
- The source of the ability must be a permanent with the ability. A token copy of Akoum
  Hellhound has the ability and triggers; a face-down card that is not Akoum Hellhound
  does not.

Continuous effect — +2/+2 until end of turn:
- This is a **continuous effect**, not counters. It is applied in layer 7c (power and
  toughness modification), with the duration "until end of turn". It is not a `+1/+1`
  counter and must not be stored in the single numeric counters field.
- Multiple landfall triggers in the same turn create multiple separate effects; they
  accumulate. Three lands means +6/+6.
- The effect is attached to the specific Hellhound object. If the Hellhound leaves the
  battlefield and later returns in the same turn, it is a new object; the old effect does
  not apply to the new object, and only landfall triggers after the return pump it.
- If the Hellhound changes controller, the effect stays on the permanent (it does not
  depend on control).
- If the Hellhound stops being a creature (for example a type-changing effect), the
  power/toughness modification does not apply while it is not a creature; if it becomes a
  creature again during the same turn, the still-active effect applies again. Continuous
  effects that modify P/T only affect creatures.
- If the Hellhound is copied, the copy does not inherit the pump effect (copy effects do
  not copy continuous effects); a token copy has its own triggers.
- Damage and counters:
  - The effect does not remove damage already marked. A 0/1 with 1 damage marked and one
    landfall becomes 2/3 with 1 damage, and survives.
  - The effect can save a creature from lethal damage if it applies before state-based
    actions are checked (for example the land enters and the trigger resolves before
    damage is checked). If lethal damage was already marked and the effect arrives later,
    state-based actions would already have killed it.
  - At end of turn the effect expires in the cleanup step; if the creature has lethal
    damage marked or toughness 0 at that point, it dies when state-based actions are next
    checked.
- If the same trigger is copied (for example a trigger-copying effect), each copy creates
  another +2/+2 effect.
- If the land entry is during an opponent's turn, the trigger still fires and the pump
  lasts until the end of the current turn (the opponent's turn).

Choices the seats must expose:
- Human: none beyond playing lands and choosing responses; the trigger is mandatory. The
  UI must show the pump on the creature and the expiry at end of turn.
- Bot: must value landfall when choosing land drops and land-fetch effects; must resolve
  the trigger (no optional decline); must not model the pump as a counter that survives
  turn end.

Edge cases:
- Two lands enter simultaneously: two triggers, +4/+4 total (not one trigger).
- Land enters while Hellhound is phased out: no trigger.
- Land enters and Hellhound is destroyed in response to the trigger: the trigger resolves,
  but there is no Hellhound to pump; no effect.
- Land enters, then Hellhound is blinked and returns: the new object does not have the
  old pump.
- Land is a Dryad Arbor-like land creature: it is a land, so it triggers.
- A permanent that is a land only due to a continuous effect does not trigger on entry
  unless it is a land as it enters.
- A land entering under your control via an opponent's effect triggers.
- A land entering face down (manifested as a land? not normally) is not a land unless its
  characteristics say so.

### Shared primitives needed

- **Existing to reuse:** mana payment; `isPermanentCard`; the zone structures;
  `trigger-stack.ts` for stacking multiple simultaneous triggers.
- **Missing:**
  - A land-enters event that both seats emit for every zone-change entry, with control at
    entry time, and that can fire multiple triggers for simultaneous entries.
  - A duration-based continuous-effect store (layer 7c) separate from counters, with
    object identity and "until end of turn" expiry in cleanup.
  - P/T evaluation that combines printed P/T, typed counters, and all active continuous
    effects, and that only applies P/T to creatures.
  - Trigger-copying support if the effect is copied (shared with the broader trigger
    system).

---

## 3. Phyrexian Warhorse

- **Name / id:** Phyrexian Warhorse — `f42167ef-7858-4c66-b1bc-41c3288a8ee8` (DMU, common, #101)
- **Cost / type:** `{3}{B}` (mana value 4); Creature — Phyrexian Horse; black; 3/3
- **Keywords:** Kicker
- **Oracle text:**

  > Kicker {W} (You may pay an additional {W} as you cast this spell.)
  > When this creature enters, if it was kicked, create a 1/1 white Soldier creature token.
  > {1}, Sacrifice another creature: This creature gets +2/+1 until end of turn.

### What must be implemented

Characteristics:
- Black creature, mana value 4, power 3, toughness 3. Colour identity is black and white
  (because of the `{W}` kicker cost); the card is black.
- Cast only as a creature spell at sorcery timing.
- Kicker is an additional cost, not an alternative cost. The spell's mana value remains 4
  regardless of whether it was kicked; what was paid does not change mana value.

Kicker:
- "Kicker {W}" means: as part of casting the spell, the caster may pay an additional
  `{W}`. The choice is made while casting (before the spell is put on the stack), and the
  additional cost is paid together with the base cost. It is optional and paid at most
  once (there is no multikicker here).
- If the caster cannot pay `{W}` (no white mana available), the kicked mode is
  unavailable.
- If the spell is kicked, the **spell object** is "kicked". That flag must travel with the
  spell and be readable by the resulting permanent's enters trigger. It is a cast-time
  property, not a property of the card and not something the permanent can re-derive from
  its current state.
- A **copy** of a kicked spell is not kicked unless the copy effect says so. Copies are
  not cast and no additional cost was paid, so they do not have the flag.
- If a spell is cast **without paying its mana cost** (for example an effect that lets you
  cast it for free), the caster may still pay the kicker additional cost, because
  additional costs are still paid unless the effect says otherwise. If the caster chooses
  not to, the spell is not kicked.
- The kicked flag is not a copiable characteristic. If a permanent becomes a copy of a
  kicked Phyrexian Warhorse (Clone, token copy), the copy is not kicked.
- If the spell is countered, no permanent enters and no token is created; the kicker cost
  is still spent (costs are not refunded).

Enters trigger — `When this creature enters, if it was kicked, create a 1/1 white Soldier creature token.`
- This is a triggered ability with an **intervening-if** clause ("if it was kicked"). The
  condition is checked when the trigger would be put on the stack and again when it
  resolves. If the permanent was not kicked (entered by reanimation, blink, a "put onto
  the battlefield" effect, or as a copy), the ability does not trigger at all.
- It triggers only when the permanent actually enters the battlefield. If the spell is
  countered, no entry and no trigger.
- If the spell was kicked and the permanent enters, the trigger goes on the stack and
  resolves; it is not optional.
- Token created: a 1/1 **white Soldier** creature token. Type line "Creature — Soldier";
  color white; no abilities; a token; enters untapped; enters under the controller of the
  trigger; it is not cast; its enters triggers (if any) would fire, but it has none.
  Tokens cease to exist if they leave the battlefield, and they are not cards.
- If the trigger is copied (trigger-copying effect), each copy creates another token.
- If the permanent entered as a kicked spell but the trigger is countered, no token.
- If the permanent enters and then immediately leaves before the trigger resolves, the
  trigger still resolves and creates the token (the effect does not need the source).

Activated ability — `{1}, Sacrifice another creature: This creature gets +2/+1 until end of turn.`
- It is an **activated ability**, not a triggered ability. Its cost is `{1}` mana plus
  sacrificing another creature. The sacrifice is a cost paid on activation, not a target
  and not an effect. It cannot be responded to between choosing the creature and the
  sacrifice; the cost is paid immediately.
- "Another creature" means a creature other than this Phyrexian Warhorse. It must be a
  creature on the battlefield controlled by the player activating the ability. It can be
  a token. It can be a creature owned by another player if that player's card is under
  your control (you sacrifice it; it goes to its owner's graveyard). It cannot be the
  Warhorse itself, and it cannot be a noncreature permanent.
- If the player controls only the Warhorse, the ability cannot be activated (no other
  creature to sacrifice).
- The ability has no tap symbol and no timing restriction: it can be activated at any
  time the player has priority, including during combat, and even if the Warhorse is
  summoning sick (summoning sickness only restricts attacking and `{T}`/`{Q}` abilities).
- It can be activated multiple times in a turn as long as mana and other creatures are
  available. Each activation creates a separate +2/+1 effect until end of turn; they
  accumulate.
- The ability is not a mana ability; it uses the stack and can be responded to. If the
  Warhorse is destroyed in response, the ability still resolves, but the effect refers to
  "this creature"; the source is no longer on the battlefield, so there is no permanent to
  pump and the effect does nothing (the costs were already paid).
- The pump is a continuous effect in layer 7c, not counters. It lasts until end of turn.
  It applies to the specific Warhorse object; if the Warhorse changes zones and returns,
  the new object is not pumped. If it changes controller, the effect stays on the
  permanent.
- If the Warhorse stops being a creature, the pump does not apply while it is not a
  creature; it applies again if it becomes a creature during the same turn.
- If the sacrificed creature has dies/leaves-the-battlefield triggers, those trigger
  normally. If it has "can't be sacrificed" (for example an effect that says it can't be
  sacrificed), the cost can't be paid and the ability can't be activated. Sacrifice is not
  destruction, so indestructible does not prevent it; a regeneration shield does not help
  against a sacrifice cost.
- If the sacrifice is replaced (for example "if a creature would be sacrificed, exile it
  instead"), the modified event happens and the cost is still considered paid.

Choices the seats must expose:
- Human: choose whether to kick on cast (with `{W}` affordability); choose which other
  creature to sacrifice on each activation; choose how many activations.
- Bot: evaluate kicker (is the 1/1 token worth `{W}` and the tempo?), choose the least
  valuable other creature to sacrifice, and only activate when the pump matters. The bot
  must carry the kicked flag on the spell, not guess from the permanent.

Edge cases:
- Cast unkicked: no token on entry.
- Cast kicked but the spell is countered: no permanent, no token.
- Reanimated or blinked: not kicked, so no token (the ability does not trigger).
- A token copy or Clone of a kicked Warhorse: not kicked, no token.
- Cast for free but pay the kicker: kicked, token.
- Cast kicked, Warhorse enters, trigger is Stifled: no token.
- Activate the pump with exactly one other creature: legal; that creature is sacrificed.
- Activate the pump with the Warhorse as the only creature: illegal.
- Activate the pump, then the Warhorse is destroyed in response: ability resolves with no
  effect; the creature was still sacrificed.
- Multiple activations: each +2/+1 until end of turn accumulates; each sacrifice is a
  separate cost.
- Kill the Warhorse at end of turn after pumping: the pump expires in cleanup; the
  creature's P/T returns to printed values before state-based actions are checked.

### Shared primitives needed

- **Existing to reuse:** mana payment; `trigger-stack.ts`; token creation scaffolding
  (but `buildTokenCard` does not yet build a white 1/1 Soldier, so it must be generalised
  or a Soldier definition added once).
- **Missing:**
  - Optional **additional cost** paid during casting, with the paid flag retained on the
    spell object and carried to the permanent.
  - Intervening-if triggered abilities ("if it was kicked") checked at trigger and at
    resolution.
  - Cast-vs-copy and cast-without-paying-cost handling for additional costs.
  - A general token factory producing arbitrary token characteristics (white 1/1 Soldier)
    shared by both seats.
  - Activated abilities with a mana cost plus a sacrifice cost, paid atomically.
  - Duration-based layer 7c pumping separate from counters.
  - Sacrifice cost/effect handling with "another" and control constraints.

---

## 4. Treasure Hunt

- **Name / id:** Treasure Hunt — `76a2cb0e-3630-4307-ac80-bd850c1c256f` (C18, common, #109)
- **Cost / type:** `{1}{U}` (mana value 2); Sorcery; blue
- **Keywords:** none
- **Oracle text:**

  > Reveal cards from the top of your library until you reveal a nonland card, then put all cards revealed this way into your hand.

### What must be implemented

Characteristics:
- Blue sorcery, mana value 2. Cast only during the controller's main phase while the
  stack is empty. It is not a permanent; after resolution it goes to its owner's
  graveyard.
- It does not target. It affects only its controller's library and hand.

Reveal-until loop:
- On resolution, the controller reveals cards from the top of their library **one at a
  time** until a nonland card is revealed. The revealing is mandatory; the player cannot
  stop early and cannot choose how many to reveal.
- If the top card is a nonland card, exactly one card is revealed.
- If the first nonland card is at position N, exactly N cards are revealed, including that
  nonland card.
- If the library contains no nonland cards, every remaining card is a land and all of
  them are revealed; the library becomes empty.
- If the library is empty at resolution, the loop reveals nothing and puts nothing into
  hand. This is not an attempt to draw, so it does not cause a decking loss.
- "Until you reveal a nonland card" is a single effect; the reveals are public and happen
  during resolution. No player can respond between the reveals.
- The revealed cards are not drawn: effects that trigger on drawing (or replacement
  effects for draws) do not apply. The cards move from library to hand as a single
  "put into hand" action after the loop.
- If the reveal reveals a card with a triggered ability that triggers "when this card is
  revealed" (none in this slice, but the engine must not assume), that trigger goes on the
  stack after the current spell finishes resolving.
- Land determination:
  - Use the card's characteristics in the library. For a modal double-faced card, only the
    front face is considered; a card with a land front is a land, a card with a nonland
    front is a nonland even if its back is a land. For a transforming double-faced card,
    the front face is used in the library. For a split card, use the combined card types
    as required by the rules for split cards; a split card that includes the land type on
    a half is a land card in the library (the engine must use the correct multi-face
    rule, not a naive `type_line.includes('Land')` on a concatenated string).
  - A card with the land type but no land subtypes is still a land.
  - A token cannot be in a library.
  - A card that is only a land due to a continuous effect (an effect applying in the
    library) should use the modified characteristics; such effects are rare but the
    engine should not hard-code the printed type line.
- Putting the cards into hand:
  - "then put all cards revealed this way into your hand" moves every revealed card,
    including the final nonland card, from the library to the controller's hand.
  - This is not a choice; the player must take all of them. There is no "you may".
  - The cards go to hand simultaneously; hand order is not a rules object. The reveal
    log must still show the order revealed for both seats.
  - If a replacement effect replaces moving a card to hand (for example "if a card would
    be put into your hand, exile it instead"), apply it per card. The reveal loop already
    happened; the replacement does not change which cards were revealed.
  - If the player's hand-size limit matters, it is checked at cleanup, not during this
    resolution.
- The library is not shuffled. No card is put on the bottom.
- If the library changes during resolution (it normally cannot, because no player gets
  priority), the engine must still continue from the current top; no special-case.

Choices the seats must expose:
- Human: no choices during resolution; the UI must reveal the cards in order, show which
  card stopped the loop, and move all revealed cards to hand.
- Bot: no choices; must perform the same reveal loop and take all cards, not "draw one
  nonland". The bot's hidden-information bookkeeping must record the newly known cards
  consistently with the human reveal.

Edge cases:
- Empty library: no cards revealed, no hand change, no loss.
- All lands: reveal the entire library and take all of them; library empty.
- Top card nonland: reveal and take exactly one.
- A land card with a nonland back (MDFC): it is a land in the library, so the loop
  continues.
- A nonland card with a land back (MDFC): it is a nonland; the loop stops and it is taken.
- A split card involving a land type: use the combined type rule; do not stop/continue
  based on the front half only.
- A card that is a land and an artifact/enchantment: still a land.
- If a card is revealed and then a replacement effect exiles it instead of hand, it is
  still "revealed this way" and the loop already ended on it; it does not continue.
- No draw triggers, no "whenever you draw" triggers, no decking loss.

### Shared primitives needed

- **Existing to reuse:** sorcery timing (`isInstantSpeed`/`canPlayCardNow`); zone
  structures; the library order.
- **Missing:**
  - A library **reveal-until** loop with a public reveal log for both seats.
  - A correct land-card predicate for single-faced, transforming, modal double-faced and
    split cards in the library.
  - A bulk move from library to hand that is not a draw, with per-card replacement hooks.
  - Handling of an empty library that is not a draw attempt.
  - Shared known-information bookkeeping so the bot's knowledge matches the human's
    revealed cards.

---

## 5. Outbreak

- **Name / id:** Outbreak — `f43c30d9-23a5-4872-925d-3427f5f57995` (PCY, uncommon, #71)
- **Cost / type:** `{3}{B}` (mana value 4); Sorcery; black
- **Keywords:** none
- **Oracle text:**

  > You may discard a Swamp card rather than pay this spell's mana cost.
  > Choose a creature type. All creatures of that type get -1/-1 until end of turn.

### What must be implemented

Characteristics:
- Black sorcery, mana value 4. Cast only during the controller's main phase while the
  stack is empty. It is not a permanent; after resolution it goes to its owner's
  graveyard.
- Its colour is black and its colour identity is black because of the printed mana cost.
  Paying the alternative cost does not change its colour, colour identity or mana value.

Alternative cost — `You may discard a Swamp card rather than pay this spell's mana cost.`
- This is an **alternative cost**, not an additional cost. The caster chooses one of two
  modes while casting:
  1. pay `{3}{B}` normally; or
  2. discard one card with the **Swamp subtype** from hand instead of paying the mana
     cost.
- "Swamp card" means a card whose type line includes the land subtype Swamp. It can be:
  - a basic Swamp;
  - a Snow-Covered Swamp;
  - any nonbasic land with the Swamp subtype (for example a shock land or a dual with
    Swamp in its type line);
  - any other card that currently has the Swamp subtype due to an effect that applies in
    hand (rare, but use current characteristics, not only the printed name).
  A card named "Swamp" that is not a land with the Swamp subtype does not qualify; a card
  with "Swamp" in its name but no Swamp subtype does not qualify. A token is not a card
  and cannot be in hand.
- The discarded card must be in the caster's hand at the time costs are paid. The spell
  itself is on the stack (or in the process of being cast) and is not in hand, so it
  cannot be discarded to pay its own alternative cost.
- Discarding is a cost: it happens before the spell is put on the stack, cannot be
  responded to, cannot be prevented, and triggers leaves-the-hand/graveyard events
  normally. The discarded card goes to its owner's graveyard.
- The caster may use the alternative cost even if they have enough mana; it is a choice.
  The two modes cannot be combined (you do not pay part mana and part discard).
- Additional costs, if any were added by other effects, are still paid in addition to the
  alternative cost; the alternative cost replaces only the spell's mana cost.
- If the spell is copied, the copy was not cast and paid no alternative cost. It still
  resolves its effect with its own controller making the creature-type choice. The copy's
  mana value is 4.
- The spell's mana value remains 4 on the stack even when the alternative cost was paid;
  cost paid does not change mana value.

Primary effect — `Choose a creature type. All creatures of that type get -1/-1 until end of turn.`
- The creature-type choice is made **on resolution** as part of the effect, not at
  casting and not as a target. No player can respond between the choice and the effect.
- The choice must be a **creature type** (a subtype that can be a creature type), not a
  card type ("creature", "artifact") and not a supertype. The legal choices include every
  creature type in the game, including types no creature currently has. In paper the
  player may name any creature type; the digital implementation must therefore offer a
  canonical creature-type list (or an equivalent free choice constrained to legal types),
  not only the types present on the battlefield. "Choose a creature type" also allows
  "Wall", "Shapeshifter", "Eldrazi", "Horror", "Dinosaur", etc.
- The choice is made even if there are no creatures of that type. If the spell is copied,
  each copy's controller makes an independent choice.
- The effect is **symmetric**: it applies to all creatures of the chosen type controlled
  by every player, including the caster's creatures and the caster's opponents' creatures.
- "All creatures of that type get -1/-1 until end of turn" is a continuous effect with a
  duration:
  - It applies in layer 7c (power/toughness modification), not as `-1/-1` counters.
  - It applies to the creatures of that type that are on the battlefield as it resolves
    **and** to creatures of that type that enter the battlefield later in the same turn,
    and to creatures whose types change to include the chosen type later in the same
    turn. The chosen type is fixed; the set of affected creatures is not snapshotted.
  - It does not apply to noncreature permanents that have a creature subtype (for example
    a Kindred enchantment).
  - It applies in addition to counters and other modifiers. A `+1/+1` counter and this
    `-1/-1` modifier do not annihilate each other; only `+1/+1` and `-1/-1` counters
    annihilate each other in the state-based-action counter rule.
  - Multiple Outbreaks (or a copied Outbreak) create multiple modifiers; they stack.
  - If a creature's toughness becomes 0 or less, it is put into its owner's graveyard as a
    state-based action. Indestructible does **not** save it from 0 toughness (indestructible
    ignores destroy and lethal damage, not the toughness-0 state-based action). A
    regeneration shield does not save it either (0 toughness is not destruction).
  - At end of turn, the modifier expires in cleanup. If the creature has lethal damage
    marked or toughness 0 at that point, it dies when state-based actions are next
    checked.
- Changeling: a creature with changeling has every creature type, so it is affected by
  any chosen creature type. The effect must see changeling through the type system, not
  through a printed subtype list.
- Type-changing effects: apply layers correctly. If a creature becomes the chosen type
  after the effect resolves (layer 3/4 type-changing effect), the still-active modifier
  applies to it. If a creature loses the chosen type, it stops being affected (subject to
  layer ordering).
- Protection does not stop this effect: the spell is black, but the effect does not
  target and does not deal damage, so a creature with protection from black is still
  affected (protection prevents targeting, damage, enchanting/equipping and blocking, not
  a global P/T modifier).
- If the spell is countered, no choice and no effect.

Choices the seats must expose:
- Human: choose whether to pay `{3}{B}` or discard a legal Swamp card (showing only legal
  cards, including nonbasic lands with the Swamp subtype); on resolution, choose a
  creature type from the full legal list; the UI should warn that the effect is symmetric.
- Bot: evaluate the alternative cost (is a Swamp card in hand expendable?), and choose a
  creature type that maximises net benefit: usually the type with the most useful
  opposing creatures, while accounting for the bot's own creatures of that type. The bot
  must not pick only from types on the battlefield if the engine supports a broader
  choice, and must use the same type enum as the human.

Edge cases:
- Only card with Swamp subtype is the Outbreak itself: it is on the stack, not in hand, so
  the alternative cost is unavailable.
- The Swamp card is also a spell being cast? No, costs are paid before the spell is on the
  stack; other cards in hand only.
- A nonbasic land with the Swamp subtype is legal even if its name is not "Swamp".
- A card named "Swamp" without the Swamp subtype is not legal.
- The alternative cost is chosen, then the spell is countered: the discarded card stays in
  the graveyard; no refund.
- The chosen type has no creatures: nothing happens, but the choice was still made.
- The chosen type is "Horror" and a creature becomes a Horror later this turn: it gets
  -1/-1.
- A creature with toughness 1 dies immediately after the effect; a creature with
  toughness 2 and a `+1/+1` counter has effective toughness 2 and survives.
- A creature with protection from black is still affected.
- A changeling creature is affected by every possible choice.
- Copying the spell: each copy chooses independently; the copy does not pay the
  alternative cost.
- If the spell is cast with the alternative cost, its mana value is still 4 for effects
  that care (for example "mana value 4 or greater").

### Shared primitives needed

- **Existing to reuse:** sorcery timing; mana payment (for the normal mode); the
  `restricted-mana`/cost patterns are not sufficient for a discard alternative cost.
- **Missing:**
  - **Alternative cost** framework: choose a mode during casting, replace the mana cost
    with a non-mana cost, keep mana value/colour independent, and record what was paid.
  - A subtype-based card predicate in hand ("Swamp card"), including nonbasic lands and
    type-changing effects.
  - A **creature-type choice** enum and UI shared by both seats, including types not on
    the battlefield.
  - A duration-based layer 7c modifier that applies to a dynamically evaluated set
    ("creatures of the chosen type"), including future entries and type changes.
  - Correct type layers and changeling support.
  - SBA handling for toughness 0 and interactions with indestructible/regeneration.
  - Typed counters plus separate continuous modifiers.

---

## 6. Karfell Harbinger

- **Name / id:** Karfell Harbinger — `4911016c-b92a-47cc-9553-b424d7be196a` (KHM, common, #65)
- **Cost / type:** `{1}{U}` (mana value 2); Creature — Zombie Wizard; blue; 1/3
- **Keywords:** none
- **Oracle text:**

  > {T}: Add {U}. Spend this mana only to foretell a card from your hand or cast an instant or sorcery spell.

### What must be implemented

Characteristics:
- Blue creature, mana value 2, power 1, toughness 3. Colour identity blue.
- Cast only as a creature spell at sorcery timing.

Mana ability — `{T}: Add {U}.`
- It is a **mana ability**: it does not use the stack, cannot be responded to, and
  resolves immediately. It may be activated while casting a spell or activating another
  ability, as part of paying costs.
- It has a `{T}` cost. Summoning sickness applies: the creature cannot activate a `{T}`
  ability unless it has been under its controller's control continuously since the
  beginning of that player's most recent turn (or it has haste). This applies even though
  it is a mana ability. A creature that entered this turn (without haste) cannot tap for
  mana.
- The creature must be untapped to pay `{T}`. If it is already tapped, the ability cannot
  be activated. If it has an effect that says it doesn't untap, it stays tapped and can't
  be used.
- Produces one blue mana. Multiple activations (after untaps) produce multiple units.

Restriction on the produced mana — `Spend this mana only to foretell a card from your hand or cast an instant or sorcery spell.`
- Each unit of mana produced by this ability is a **restricted mana unit**. The
  restriction travels with that unit in the mana pool; it is not a property of the source
  and does not disappear if the source leaves the battlefield.
- The unit may be spent on exactly these purposes:
  1. **Foretell a card from your hand.** This is the foretell special action: during your
     turn, at a time you have priority, pay `{2}` and exile a card with the foretell
     ability from your hand face down. The restricted mana may pay part or all of that
     `{2}`. It may **not** be used to cast the foretold card later unless that card is
     also an instant or sorcery spell (see below). It may not be used to foretell a card
     that does not have the foretell ability (that is not a legal foretell action).
  2. **Cast an instant or sorcery spell.** It may pay any part of the total cost of an
     instant or sorcery spell being cast, including additional costs of that spell, as
     long as the colours work. It may not pay for a creature, artifact, enchantment,
     planeswalker, battle or land spell, even if the spell has an instant-like effect.
- It may **not** be spent on:
  - activating an ability (including another mana ability or an activated ability of an
    instant/sorcery card);
  - a triggered ability's cost;
  - a creature or other non-instant/sorcery spell;
  - a special action other than foretell;
  - any cost that is not "foretell a card from your hand" or "cast an instant or sorcery
    spell".
- A spell that is an instant or sorcery **as it is cast** qualifies. If a card's type
  changes while on the stack (rare), use the spell's characteristics at the time the cost
  is paid.
- The restriction does not restrict the colour; the unit is blue and can pay blue or
  generic parts of a qualifying cost. It cannot pay a green part of a multicoloured
  instant unless the mana is actually blue? Blue mana can pay generic or blue; it cannot
  pay a green symbol.
- The payment engine must choose legal units. If a player has only restricted blue mana
  from Karfell Harbinger and tries to cast a creature spell, the cast is illegal and must
  not silently use the mana. If the player has both restricted and unrestricted blue mana,
  the engine should choose units consistently and never strand the player in an illegal
  payment; the same algorithm must be used by the bot and the human.
- If the restricted mana is unspent at the end of the current step or phase, it empties
  with the rest of the mana pool. It does not carry over. The restriction does not cause
  it to stay longer.
- The mana ability itself does not target; no protection/hexproof interaction.
- If the source leaves the battlefield after producing the mana, the mana unit remains
  restricted and remains in the pool until spent or emptied.

Foretell support (needed by the restriction):
- Foretell is a special action, not a spell or ability: during your turn, you may pay
  `{2}` and exile a card with foretell from your hand face down. It does not use the
  stack and no player can respond. The card becomes "foretold" (exiled face down); its
  owner may cast it on a later turn for its foretell cost.
- The engine must track the foretold card, its face-down status, and the foretell cost.
- The restricted mana can pay the `{2}` of this action. It cannot pay the later foretell
  cost of a non-instant/non-sorcery card.
- The bot must know the foretell action exists and when this mana can be used for it.

Choices the seats must expose:
- Human: tap for blue mana (with summoning-sickness check); when paying, show the
  restricted mana and permit it only for a legal foretell action or instant/sorcery
  cast; prevent illegal use.
- Bot: track mana units with their restrictions, use restricted blue for a qualifying
  instant/sorcery or foretell, and never use it for a creature/artifact spell. The bot
  must not treat the mana as generic blue.

Edge cases:
- Karfell Harbinger enters this turn: it cannot tap for mana (summoning sickness), even
  though the ability is a mana ability.
- It is tapped: cannot activate again without an untap.
- Two units from two activations: each is separately restricted; both can be spent on one
  qualifying spell.
- Mana left over at end of the step empties; the restriction does not persist across
  steps.
- Casting a creature with only this mana: illegal; the UI must refuse and the bot must not
  attempt it.
- Foretelling a card without foretell: illegal.
- Paying the foretell cost of a foretold creature later: the mana cannot be used for that
  (unless the creature is somehow also an instant/sorcery, which it is not).
- Casting an instant/sorcery with an additional cost (for example kicker): the restricted
  mana may pay any part of the total cost.
- The source dies after producing mana: the mana remains restricted.
- The source is copied: the copy has the same ability and produces restricted mana; the
  restriction is not per-card-name, it is the ability's text.

### Shared primitives needed

- **Existing to reuse:** `restricted-mana.ts` is the right starting shape; mana payment;
  `mana-activation.ts`; `hasSummoningSickness`/`canActivateTapAbility`.
- **Missing:**
  - Generalised **restricted mana predicates** that can encode "foretell a card from hand"
    (a special action) **or** "cast an instant or sorcery spell" (a spell class), with
    legal-unit selection at payment time.
  - Payment integration for special actions (foretell) as well as spells.
  - Foretell itself: the `{2}` special action, face-down exile, foretell-cost cast.
  - Mana-ability activation that observes summoning sickness and does not use the stack,
    shared by both seats.
  - Mana pool bookkeeping that preserves per-unit restrictions across the step/phase and
    empties correctly.

---

## 7. Waterspout Djinn

- **Name / id:** Waterspout Djinn — `0c4d3ffe-3e4d-496f-98d7-60f3b1757b67` (JVC, uncommon, #11)
- **Cost / type:** `{2}{U}{U}` (mana value 4); Creature — Djinn; blue; 4/4
- **Keywords:** Flying
- **Oracle text:**

  > Flying
  > At the beginning of your upkeep, sacrifice this creature unless you return an untapped Island you control to its owner's hand.

### What must be implemented

Characteristics:
- Blue creature, mana value 4, power 4, toughness 4. Colour identity blue.
- Cast only as a creature spell at sorcery timing.

Flying:
- Flying is a static evasion ability. It must be enforced by the shared combat layer for
  both seats:
  - A creature with flying can't be blocked except by creatures with flying and/or reach.
  - Blocking legality is checked when blockers are declared. If the Djinn gains flying
    after blockers are declared, the existing block remains legal; if it loses flying
    after blockers are declared, the block remains legal. If it gains flying before
    blockers, only flying/reach creatures may block.
  - A flying creature can block nonflying attackers; flying restricts being blocked, not
    blocking. Reach affects whether a creature can block a flyer.
  - Multiple instances of flying are redundant.
- If the Djinn is a token copy or a copy, the keyword is copied and enforced the same way.
- Flying does not affect noncombat movement, targeting or damage.

Upkeep trigger — `At the beginning of your upkeep, sacrifice this creature unless you return an untapped Island you control to its owner's hand.`
- It is a **triggered ability** that triggers at the beginning of the controller's upkeep
  (only that player's upkeep, not every player's upkeep). It goes on the stack; players
  can respond.
- It triggers only if the Djinn is on the battlefield at the moment the upkeep begins. A
  Djinn that enters after the beginning-of-upkeep trigger has been put on the stack does
  not trigger this turn. A Djinn that enters before the upkeep begins triggers normally.
- If there are multiple extra upkeeps in a turn (for example from extra turns or additional
  phases), it triggers in each of its controller's upkeeps.
- The ability does not target. "Unless you return an untapped Island you control" is a
  choice made during resolution, not a target and not an additional cost. No player can
  respond between the choice and the sacrifice/return.
- Resolution:
  - The controller of the ability (the player who controlled the Djinn when it triggered)
    chooses whether to return an untapped Island they control to its owner's hand.
  - If they do, the sacrifice does not happen.
  - If they do not (or cannot), the Djinn is sacrificed. Sacrificing is mandatory if the
    alternative was not taken and the Djinn is still on the battlefield.
  - Returning an Island is optional even if the controller could sacrifice the Djinn; the
    player may choose either branch (for example to save an Island and let the Djinn die).
- The Island:
  - It must be a **land with the Island subtype** (basic Island, Snow-Covered Island, or a
    nonbasic land whose type line includes Island) controlled by the ability's controller.
  - It must be **untapped** at the time the choice is made. A tapped Island is not a legal
    choice. If the only Islands are tapped, the controller must sacrifice the Djinn.
  - It is returned to its **owner's** hand, not necessarily the controller's hand. If the
    controller controls an Island owned by another player (for example a stolen land), it
    goes to that other player's hand.
  - Returning is a zone change; it does not target. It can return a token land? A token
    land is a permanent with the Island subtype; "return ... to its owner's hand" would
    move it to hand? Tokens that leave the battlefield cease to exist instead of going to
    hand (rule 111.7: a token that leaves the battlefield ceases to exist). So a token
    Island is not a useful return and the engine should treat it correctly: it can be
    chosen, but it ceases to exist rather than going to hand. (If the engine disallows
    it, that is a rules difference; the correct behavior is to allow the choice and have
    the token cease to exist.)
  - An Island that is also a creature (for example an animated land) is still a land with
    the Island subtype and can be returned.
- Sacrifice:
  - Sacrifice is not destruction. Indestructible does not prevent it; regeneration shields
    do not prevent it. Replacement effects that replace a sacrifice (for example "if a
    permanent would be sacrificed, exile it instead") apply.
  - If the Djinn has left the battlefield by the time the ability resolves, there is
    nothing to sacrifice. The controller may still choose to return an Island, but the
    effect does nothing useful; the rules do not force the return when the sacrifice is
    impossible. The ability resolves and does as much as possible.
  - If the Djinn changed controller after the trigger but before resolution, the ability's
    controller is still the player who controlled it at trigger time. That player chooses
    whether to return their own Island. "Sacrifice this creature" refers to the Djinn; if
    the current controller is a different player, the ability's controller cannot
    sacrifice a permanent they don't control, so the sacrifice fails and the Djinn
    survives. The correct corner is: the effect asks the ability's controller to sacrifice
    the Djinn; if they no longer control it, they can't, and the effect does nothing on
    that branch.
- If the ability is copied (for example by a trigger-copying effect), each copy resolves
  separately. The controller must return an Island or sacrifice the Djinn for each copy;
  once the Djinn is sacrificed, later copies have nothing to sacrifice, but the controller
  may still return Islands if they choose (normally they would not).
- The ability is not optional in the sense that if the controller cannot or will not
  return an Island, the Djinn must be sacrificed. The "unless" is a choice, but the
  default branch is mandatory.

Choices the seats must expose:
- Human: at upkeep, choose between returning an untapped Island (show only untapped
  Islands controlled by the player, and make clear it goes to the owner's hand) and
  sacrificing the Djinn; enforce the choice.
- Bot: evaluate whether an Island is worth more than the Djinn; usually return an Island
  to keep a 4/4 flyer, but not if the Island is critical and the Djinn is about to die
  anyway. The bot must use the same choice resolver and must not silently skip the
  trigger.

Edge cases:
- No untapped Island: the Djinn must be sacrificed.
- Only tapped Islands: sacrifice.
- An Island owned by an opponent but controlled by the player: it returns to the
  opponent's hand.
- A token Island: legal choice, but the token ceases to exist.
- The Djinn is destroyed in response: the ability resolves; no sacrifice; the player is
  not forced to return an Island.
- The Djinn leaves and returns before upkeep: the new object triggers in its new
  controller's upkeep only.
- Multiple Djinns: each triggers separately; each requires its own Island return (or its
  own sacrifice). Returning one Island does not satisfy two triggers.
- The Djinn is tapped: still triggers; tapping does not matter.
- The Djinn is phased out at upkeep: it is not on the battlefield, so no trigger (phased-
  out permanents are treated as not existing).
- Extra turn/upkeep: triggers again.

### Shared primitives needed

- **Existing to reuse:** `parsePhaseTriggers` has an upkeep window but only handles
  draw/life/scry/proliferate and has no unless/choice; `trigger-stack.ts`.
- **Missing:**
  - A beginning-of-upkeep trigger with a **resolution-time choice** ("return X unless
    sacrifice") that is not a target and not an additional cost.
  - A land subtype check (Island) plus untapped-state check, for both seats.
  - Return-to-owner's-hand zone change with token-ceases-to-exist handling and stolen-
    permanent owner semantics.
  - Sacrifice effect handling with control-change corners.
  - Flying enforcement in the shared combat layer (blocking legality, reach, change of
    keywords after declaration).
  - Phased-out state treated as absent for triggers.

---

## 8. Up the Beanstalk

- **Name / id:** Up the Beanstalk — `2d5e991f-23b2-4db0-a452-7755125b1fd2` (WOE, uncommon, #195)
- **Cost / type:** `{1}{G}` (mana value 2); Enchantment; green
- **Keywords:** none
- **Oracle text:**

  > When this enchantment enters and whenever you cast a spell with mana value 5 or greater, draw a card.

### What must be implemented

Characteristics:
- Green enchantment, mana value 2. It is a permanent and is not cast at instant timing.
- It is not a creature and has no P/T; type-based effects and the copy engine must keep
  its type line.

First trigger — `When this enchantment enters, ... draw a card.`
- It is a triggered ability that triggers whenever the enchantment enters the battlefield,
  from any zone and by any means: cast from hand, put onto the battlefield by an effect,
  returned from graveyard, blinked, or entered as a token copy.
- If it enters as a **token copy** of Up the Beanstalk, the token has the ability and its
  enters trigger fires (the copy engine applies copy effects before the entry, so the
  permanent has the ability as it enters).
- If it enters as a copy created by a copy-enchantment effect, the copied enters ability
  triggers.
- It is mandatory. If the library is empty when the draw resolves, the player loses the
  game (rule 704.5b: attempting to draw from an empty library is a state-based loss), not
  merely "draws nothing". The draw can be replaced by a draw-replacement effect.
- If the trigger is countered, no draw.

Second trigger — `... and whenever you cast a spell with mana value 5 or greater, draw a card.`
- It is a separate triggered ability on the same permanent. "You" is the controller of Up
  the Beanstalk at the time the spell is cast. If an opponent controls the enchantment,
  your cast does not trigger it; their casts do.
- Trigger event: a spell is **cast** by that player. It does not trigger for:
  - copying a spell (a copy is not cast);
  - putting a spell directly on the stack without casting;
  - an ability (only spells);
  - a permanent being put onto the battlefield (only spells cast).
- It does trigger for:
  - a spell cast from hand, graveyard, exile, library, command zone or anywhere else, if
    the effect allows it;
  - a spell cast without paying its mana cost;
  - a spell cast with an alternative cost;
  - a spell cast during any player's turn (as long as it is the controller's cast);
  - a spell that is later countered (the trigger already happened).
- Mana value:
  - Use the spell's mana value on the stack. For `{X}` spells, X is the chosen value while
    the spell is on the stack, so the mana value includes X.
  - Cost reductions and increases do not change mana value; alternative costs do not
    change mana value; what was actually paid does not change mana value.
  - Hybrid and Phyrexian mana symbols contribute their proper mana value (a hybrid symbol
    contributes the appropriate value, not zero; Phyrexian symbols contribute 1).
  - Split cards use the mana value of the half being cast while on the stack. Modal
    double-faced cards use the face being cast. Transforming double-faced cards use the
    front face unless the spell is the back face (for example a transform spell).
  - The spell must have mana value **5 or greater**; 5 is included, 4 is not.
- The trigger is put on the stack above the spell that was cast, so it resolves before
  that spell. The draw happens even if the spell is later countered.
- If multiple spells are cast (one at a time), each qualifying cast triggers separately.
  If a single effect lets a player cast multiple spells, each is a separate cast event.
- If there are multiple Up the Beanstalks, each triggers for each qualifying cast.
- If the enchantment leaves the battlefield after the trigger is put on the stack, the
  trigger still resolves and draws (the effect does not need the source).
- If the enchantment enters after the spell was cast, it does not trigger for that cast.
- If the spell's mana value is 5 only because of an effect that changes its mana value
  while on the stack, the trigger checks the mana value as the spell is cast/trigger
  condition is evaluated; the engine should use the spell's mana value at that moment.
- The ability does not target the spell.

Draw:
- "Draw a card" is a card draw: it uses the draw rules, can be replaced by replacement
  effects, triggers "whenever you draw" abilities, and causes a loss if the library is
  empty.
- Drawing is not optional.

Choices the seats must expose:
- Human: none beyond casting spells; the draws are automatic. The UI must log both the
  enters draw and each qualifying cast draw.
- Bot: must evaluate the enchantment as a card-advantage engine and cast 5+ spells
  accordingly; must use the same mana-value computation and cast-event hook as the human.

Edge cases:
- Cast a spell with mana value 4: no trigger.
- Cast a spell with mana value 5: trigger, draw, even if the spell is countered.
- Cast a spell with `{X}` where X makes the mana value 5: trigger.
- Cast a spell for free or with an alternative cost: still trigger if its mana value is
  5+.
- Copy a spell: no cast trigger.
- Cast a spell while Up the Beanstalk is not on the battlefield: no trigger.
- Up the Beanstalk enters as a token copy: its enters trigger draws.
- Up the Beanstalk enters and then the draw is replaced (for example by an effect that
  exiles the top card instead): apply the replacement.
- Empty library on either draw: the player loses.
- Two Up the Beanstalks: two draws per qualifying cast.
- Opponent controls Up the Beanstalk and you cast a 5-drop: no trigger for them.
- The spell is cast on an opponent's turn: still triggers for its controller.

### Shared primitives needed

- **Existing to reuse:** `parseCardEffects` tags `draw` but is not a resolver; the zone
  structures; `trigger-stack.ts`.
- **Missing:**
  - A **cast-event hook** emitted by both seats with the caster, the spell object and its
    mana value, and a cast-vs-copy distinction.
  - Correct spell mana-value computation on the stack (X, hybrid, Phyrexian, split, MDFC,
    adventure, cost modifiers).
  - Enters-the-battlefield triggers for enchantments, including token copies.
  - A real draw action with replacement effects and empty-library loss, shared by both
    seats.
  - A trigger that fires from a permanent's ability even if the source leaves before
    resolution.

---

## 9. Endless Evil

- **Name / id:** Endless Evil — `804b3378-b330-45d2-9e2c-602ec080f285` (CLB, rare, #665)
- **Cost / type:** `{2}{U}` (mana value 3); Enchantment — Aura; blue
- **Keywords:** Enchant
- **Oracle text:**

  > Enchant creature you control
  > At the beginning of your upkeep, create a token that's a copy of enchanted creature, except the token is 1/1.
  > When enchanted creature dies, if that creature was a Horror, return this card to its owner's hand.

### What must be implemented

Characteristics:
- Blue Aura enchantment, mana value 3. It is not a creature. Colour identity blue.
- "Enchant creature you control" is a static ability that defines what the Aura can
  enchant; the target restriction is "creature you control".

Casting and attaching:
- As an Aura spell, it **targets** a creature the caster controls. If there is no legal
  target (no creature you control), it cannot be cast.
- The target must be legal both when chosen and when the Aura spell resolves. If the
  target leaves the battlefield or stops being a creature you control before resolution,
  the Aura spell does not resolve; it is put into its owner's graveyard (it does not
  enter the battlefield and no enters trigger occurs).
- On resolution, the Aura enters the battlefield attached to the target.
- If the Aura is put onto the battlefield without being cast (for example by Replenish or
  a "return all Auras" effect), its controller chooses a legal creature they control to
  attach it to. If there is no legal permanent, the Aura does not enter the battlefield;
  it remains in the zone it came from (it is not put onto the battlefield unattached).
- While on the battlefield, an Aura must be attached to a legal permanent. If the
  enchanted creature leaves the battlefield, the Aura is put into its owner's graveyard as
  a **state-based action** (it is not destroyed, and this is not a triggered ability). The
  dies trigger below can still trigger from the creature's death.
- If the enchanted creature stops being a creature (for example due to a type-changing
  effect), the Aura is put into the graveyard as a state-based action because it is
  attached to an illegal permanent, unless another effect allows it to enchant a
  noncreature permanent (this card does not).
- If the Aura's controller changes, the Aura stays attached; the new controller gets the
  upkeep trigger. If the enchanted creature's controller changes, the Aura stays attached;
  "creature you control" was only a casting restriction.
- Protection: if the enchanted creature gains protection from blue (the Aura is blue), the
  Aura is put into the graveyard as a state-based action (an Aura can't be attached to a
  permanent with protection from it). The dies trigger does not apply because the creature
  did not die.
- If an effect moves the Aura to another legal creature, it becomes attached to that
  creature; "enchanted creature" for the abilities refers to the current attached
  creature.

Upkeep trigger — `At the beginning of your upkeep, create a token that's a copy of enchanted creature, except the token is 1/1.`
- It is a triggered ability that triggers at the beginning of the Aura controller's
  upkeep. It goes on the stack and can be responded to.
- It triggers only if the Aura is on the battlefield at the beginning of upkeep (and thus
  attached to a legal creature). If the Aura entered after upkeep began, it does not
  trigger this turn.
- On resolution, "enchanted creature" is the creature the Aura is attached to **at
  resolution**. If the Aura moved to another creature in response, the new creature is
  copied. If the Aura left the battlefield in response, there is no enchanted creature and
  the ability does nothing (the trigger still resolves).
- If the enchanted creature is no longer a legal permanent for the Aura at resolution,
  the Aura would have been put into the graveyard by state-based actions before the
  trigger resolves, so there is no enchanted creature; no token.
- Create a token that is a **copy** of the enchanted creature, with the exception that the
  token is **1/1**. This requires a real token-copy engine:
  - **Copiable values** copied: name, mana cost, mana value, colours, colour identity,
    type line (supertypes, card types, subtypes), abilities (including keywords, static,
    triggered and activated abilities), and the printed/base power and toughness (then
    overridden to 1/1 by the exception).
  - **Not copied:** counters (including `+1/+1`), damage, tapped/untapped status,
    attachments (Auras, Equipment, Fortifications), control changes, continuous effects
    (pumps, type changes, animation), and "until end of turn" effects. The token enters
    untapped and, unless it has haste, summoning sick.
  - If the enchanted creature is itself a token, the copy is a token (it does not become a
    card). If it is a copy of another creature (for example a Clone), the token copies the
    creature's current copiable values, which include the copy effect's result.
  - If the enchanted creature is a double-faced permanent, the copy engine must use the
    correct face. For a transforming double-faced card, the copiable values are those of
    the current face; the token copy's copied characteristics and any transform ability
    must be handled consistently. For a modal double-faced card, use the face that is on
    the battlefield. This is an exotic case but must not be silently wrong.
  - If the enchanted creature has a characteristic-defining ability that sets P/T (for
    example `*/*`), the "except the token is 1/1" exception overrides the base P/T; the
    token is 1/1. However, other static abilities of the copied creature that modify P/T
    (for example "This creature gets +1/+1 for each artifact you control") are copied and
    still apply, so the token can end up larger or smaller than 1/1 after those abilities.
  - If the enchanted creature has an "as this creature enters" or "you may have this
    creature enter as a copy" ability (Clone-like), the token has that ability and its
    controller makes the choice as the token enters. The copy engine must support
    copy-of-a-copy with enters choices.
  - The token is created under the trigger controller's control (the Aura's controller),
    regardless of who controls the enchanted creature.
  - The token enters the battlefield, so its own enters-the-battlefield abilities trigger
    (for example a copied creature with "when this creature enters, draw a card").
  - The token's mana value is the copied mana value (the 1/1 exception does not change
    it).
  - If the copied creature is legendary, the token is legendary and the legend rule
    applies as a state-based action: the controller chooses one legendary permanent with
    that name to keep and puts the rest into the graveyard. This can kill the original or
    the token immediately.
  - If the copied creature is a planeswalker? It cannot be, because the Aura enchants a
    creature. If the creature is also a planeswalker (for example an animated
    planeswalker), the copy keeps both types and its loyalty? Copy effects copy loyalty;
    the 1/1 exception applies to power/toughness, not loyalty. This is exotic; the engine
    should not lose the loyalty characteristic.
  - Tokens cease to exist if they leave the battlefield; they are not cards and do not go
    to graveyards/hands as cards.
- Multiple upkeep triggers (extra upkeeps) create multiple tokens, each a separate copy
  at its own resolution. If the original changes in between, the later token copies the
  newer copiable values.

Dies trigger — `When enchanted creature dies, if that creature was a Horror, return this card to its owner's hand.`
- It is a triggered ability that triggers when the **enchanted creature** is put into a
  graveyard from the battlefield ("dies"). It does not trigger if the creature is exiled,
  returned to hand, put into the command zone, or otherwise leaves without dying.
- The Aura must be attached to that creature at the time it dies. If the Aura was moved to
  another creature, the death of the former creature does not trigger this Aura.
- If the creature dies and the Aura is simultaneously put into the graveyard as a
  state-based action (because it became unattached), the trigger still triggers: the Aura
  was attached at the moment of death, and the trigger is put on the stack after the
  event. This includes a sweeper that destroys both the creature and the Aura; the dies
  trigger still happens.
- Intervening-if `if that creature was a Horror`:
  - "Horror" is a creature subtype. Use **last-known information** (LKI) from the moment
    the creature died. If the creature was a Horror then (including because it had
    changeling, or because a type-changing effect made it a Horror), the condition is
    true. If it had lost Horror before dying, the condition is false.
  - The condition is checked when the trigger would be put on the stack and again on
    resolution. If it was a Horror at death, the trigger is put on the stack; the recheck
    on resolution uses the same LKI, so it remains true unless something changed the
    card's characteristics (it is in the graveyard; its types in the graveyard are the
    card's types, which could differ from the LKI if an effect modifies cards in
    graveyards; use the LKI for "was a Horror").
  - If the creature was not a Horror, the ability does not trigger (no log entry that
    pretends it did).
- Effect: return **this card** to its **owner's** hand. "This card" is the Endless Evil
  card (the Aura). It is normally in the graveyard because it became unattached. Return
  it from the graveyard to its owner's hand. If the Aura is a token copy, a token is not a
  card and cannot be returned; it ceases to exist (the correct behavior for a token Aura
  is engine-specific, but "return this card" cannot return a token).
- If the Aura was exiled in response to the trigger (for example an effect exiles it from
  the graveyard), it is no longer in the graveyard; the return effect cannot find the card
  there and does nothing. The same applies if the Aura was moved to another zone before
  the trigger resolves. (The effect is a graveyard return, not a "from anywhere" return.)
- If the Aura is already in its owner's hand (for example bounced in response), the return
  does nothing; the card stays in hand.
- If the Aura's controller is not its owner, the card still returns to its **owner's**
  hand, not the controller's.
- The return is mandatory if the creature was a Horror and the card is in the graveyard.
  It is not a "may".
- If the trigger is copied (for example by a trigger-copying effect), each copy tries to
  return the card; the first returns it, the later copies find it no longer in the
  graveyard and do nothing.

Choices the seats must expose:
- Human: choose the legal creature you control to enchant; choose whether to respond to
  the upkeep trigger; the token copy is automatic. The UI must display the token as a
  full copy with 1/1 P/T and all copied abilities.
- Bot: choose the best creature to enchant (a creature with a strong ETB or aggressive
  body), evaluate the upkeep token copy each turn, and handle the legend rule. The bot's
  token must use the same copy engine, not a hard-coded approximation.

Edge cases:
- Cast with no creature you control: illegal.
- Target leaves before resolution: Aura spell is put into the graveyard, no attach, no
  upkeep trigger.
- Enchanted creature dies and the Aura is destroyed simultaneously: dies trigger still
  triggers; if the creature was a Horror, return the Aura from the graveyard.
- Enchanted creature is exiled instead of dying: no dies trigger; the Aura is put into the
  graveyard as a state-based action and stays there.
- Enchanted creature is not a Horror: no trigger; Aura stays in graveyard.
- Enchanted creature is a changeling: it has every creature type, so it was a Horror;
  return the Aura.
- Enchanted creature was a Horror only at death due to LKI but its graveyard card is not a
  Horror: use LKI; return.
- An effect exiles the Aura in response: the return fails; the card stays exiled.
- Token copy of a legendary creature: legend rule applies immediately; choose one to keep.
- Token copy of a creature with a printed `*/*`: token is 1/1, but its copied static P/T
  ability may still apply.
- Token copy of a creature with an enters trigger: the token's enters trigger fires.
- Token copy of a creature with +1/+1 counters: counters are not copied; token is 1/1.
- The token copy itself is enchanted by a separate Aura? no special interaction.
- If the enchanted creature has protection from blue, the Aura is put into the graveyard as
  an SBA; no dies trigger (the creature did not die).
- If the Aura is returned to hand by its own trigger, it can be cast again later; the new
  cast is a new object and its upkeep trigger works normally.

### Shared primitives needed

- **Existing to reuse:** the zone structures; `trigger-stack.ts`; the token creation path
  (but `buildTokenCard` cannot build arbitrary copies); `cards`/`Card` shape and the
  copy helpers in `rhonas.ts` are a starting point for copy overrides.
- **Missing:**
  - Full **Aura** support: enchant restriction, target legality at cast and resolution,
    attach, unattached-Aura SBA, Aura move, protection interaction, enters-without-cast
    attach choice.
  - A **token-copy engine** with copiable values, copy-of-a-copy, DFC face handling,
    static P/T abilities that still apply, the 1/1 base-P/T override, and enters choices.
  - The **legend rule** as a state-based action.
  - Dies triggers with **last-known information** and intervening-if rechecks.
  - Return-from-graveyard-to-owner's-hand with owner-vs-controller semantics and
    "can't find the card" handling.
  - Correct handling of simultaneous death/destruction of a creature and its Aura.
  - Upkeep triggers linked to the Aura's current attachment.

---

## 10. Peace and Quiet

- **Name / id:** Peace and Quiet — `5d73accc-8f19-44d4-8216-c1acdbef3856` (ULG, uncommon, #17)
- **Cost / type:** `{1}{W}` (mana value 2); Instant; white
- **Keywords:** none
- **Oracle text:**

  > Destroy two target enchantments.

### What must be implemented

Characteristics:
- White instant, mana value 2. Cast at instant timing (any time the caster has priority).
- It is not a permanent; after resolution it goes to its owner's graveyard.

Targeting:
- "two target enchantments" requires exactly **two targets** when the spell is cast. Both
  must be enchantment permanents on the battlefield (any controller, including the caster).
- The two targets must be **different objects**. "Two target X" is one instance of the
  word "target" with two slots; the same permanent cannot be chosen for both slots (rule
  115.3). The UI and bot must enforce distinctness.
- If there are fewer than two legal enchantments on the battlefield, the spell cannot be
  cast (there is no "up to").
- Legal targets include:
  - Aura enchantments (attached); destroying an Aura does not destroy the creature it was
    attached to, it just removes the Aura.
  - Enchantment creatures (for example Nyxborn creatures, or a creature animated by an
    enchantment effect) if they are enchantments.
  - Artifact enchantments, enchantment lands (if any), and any other permanent with the
    enchantment card type.
  - A permanent controlled by any player, including the caster.
- Illegal targets:
  - nonenchantment permanents (creatures, artifacts, lands, planeswalkers, battles);
  - cards in graveyards/hands/libraries;
  - phased-out permanents (they cannot be targeted and are treated as not existing);
  - permanents with hexproof if the caster is their opponent (see below);
  - permanents with protection from white (see below);
  - a permanent that stops being an enchantment before resolution (checked again at
    resolution);
  - a permanent that has left the battlefield.
- Hexproof/shroud/ward:
  - Hexproof means "can't be targeted by spells or abilities an opponent controls". The
    caster can target their own enchantment with hexproof (the "opponent controls" clause
    does not apply); they cannot target an opponent's enchantment with hexproof. Shroud
    prevents all targeting. The engine must evaluate the targeting restriction at cast
    time, not just look at the type line.
  - Ward is a triggered ability that triggers when the permanent becomes the target of a
    spell or ability an opponent controls. The caster must pay the ward cost or the spell
    is countered. With two targets, both ward triggers go on the stack; if either is not
    paid, the spell is countered (ward's effect counters the spell). The engine must
    support ward costs (including mana/life costs) or, at minimum, not ignore ward.
  - Protection from white prevents the caster from targeting a white spell at that
    permanent. If both potential targets have protection from white, the spell cannot be
    cast. Gaining protection after the spell has targeted does not retroactively make the
    target illegal (targeting already happened); protection does not prevent destruction
    by a non-damage effect, so the spell still destroys it. The engine must model this
    distinction: protection is checked at targeting, not continuously for destruction.
- If one target becomes illegal before resolution (for example it leaves the battlefield,
  is phased out, loses the enchantment type, or gains shroud? shroud after targeting does
  not remove it; use the same "targeting already happened" rule), the spell still resolves
  and destroys the remaining legal target(s). It does not fizzle unless **all** targets
  are illegal.
- If all targets are illegal at resolution, the spell does not resolve; it is countered by
  the game rules and put into its owner's graveyard. No destroy events occur.
- If the spell is copied, the copy's controller chooses two new targets. The copy can keep
  the original targets if they are still legal, or choose different ones; it must still
  choose two different legal enchantments. If there are fewer than two legal targets, the
  copy cannot be created with legal targets; handle per the spell-copy rules.

Effect — destroy two target enchantments:
- Both legal targets are destroyed **simultaneously** as one event. All dies/leaves-the-
  battlefield triggers from both see the same event and are ordered APNAP.
- Destruction is not damage and not sacrifice:
  - Indestructible permanents are not destroyed (destroy does nothing to them).
  - Regeneration shields replace the destruction: the permanent is tapped, removed from
    combat, all damage is removed, and it remains on the battlefield. A regeneration
    shield used this way is consumed. If both targets regenerate, neither is destroyed.
  - "Can't be destroyed" effects prevent destruction.
  - Sacrifice is different; this spell does not sacrifice.
- Commanders: a commander that would be destroyed and put into the graveyard may be put
  into the command zone instead (replacement effect). It did not die, so dies triggers do
  not fire for it.
- Tokens: a token enchantment that is destroyed ceases to exist after the event; its
  leaves-the-battlefield triggers still fire.
- Auras: destroying an Aura removes it; the permanent it was attached to is unaffected
  (except for any "when this Aura leaves" triggers). If the other target is the creature
  the Aura was attached to, both are destroyed simultaneously; the Aura's destruction does
  not prevent the creature's destruction.
- If a target is an enchantment creature with a regeneration shield, regenerate it; if it
  has indestructible, nothing happens to it.
- The spell does not target players and does not deal damage.

Choices the seats must expose:
- Human: choose exactly two different legal enchantment permanents; the UI must show only
  enchantments, enforce distinctness and hexproof/shroud/protection/ward restrictions, and
  handle one target becoming illegal.
- Bot: choose the two most valuable opposing enchantments (or a combination that removes
  key Auras), never choose the same permanent twice, and handle regeneration/indestructible
  in its evaluation. The bot must use the same multi-target resolver as the human.

Edge cases:
- Only one enchantment on the battlefield: cannot cast.
- Two targets, one becomes illegal: destroy the other.
- Both targets become illegal: spell does nothing (countered by game rules).
- Target is an Aura attached to a creature: Aura is destroyed; creature remains.
- Both targets are Auras attached to the same creature: both destroyed; creature remains
  (unless another effect).
- Target is an enchantment creature with indestructible: not destroyed.
- Target has a regeneration shield: regenerate.
- Target has protection from white: cannot be targeted at cast time.
- Target gains protection from white after targeting: it was already targeted; the spell
  still destroys it (protection does not prevent destruction).
- Target gains hexproof/shroud after targeting: the spell keeps its target; it still
  resolves (hexproof/shroud only prevent targeting).
- Target is phased out: illegal target; if the other is legal, destroy it.
- Target is a token enchantment: destroyed and ceases to exist.
- Target is a commander: may go to command zone instead of graveyard.
- One target is also the source of a trigger that triggers on destruction: all triggers go
  on the stack after the simultaneous destruction.
- Copying the spell: choose two new legal targets; each copy resolves independently.
- The spell is countered before resolution: no destruction.

### Shared primitives needed

- **Existing to reuse:** mana payment; instant timing; `getTargetingSpec` is not
  sufficient (it is one-target, battlefield, no enchantment filter); `parseCardEffects`
  tags `destroy_or_exile_target` but is not a resolver.
- **Missing:**
  - **Multi-target** spells with exactly N targets, distinct-object enforcement, and
    per-target legality checks at cast and resolution.
  - An enchantment type filter and a full targeting-legality check including hexproof,
    shroud, protection and ward.
  - A shared **destroy** resolver with indestructible, regeneration shields, "can't be
    destroyed", commander replacement, token handling, and simultaneous dies triggers.
  - All-targets-illegal resolution handling (spell countered by game rules).
  - Ward support (trigger on becoming targeted; pay or counter).
  - Spell copying with new targets.

---

## Slice summary

Ten cards, ten distinct rules areas beyond the current table/bot approximations:

- **Attack and combat keywords:** attack-declaration trigger (Bishop of Rebirth),
  vigilance, and flying enforcement (Waterspout Djinn).
- **Duration-based continuous effects in layer 7c:** landfall +2/+2 (Akoum Hellhound),
  activated +2/+1 (Phyrexian Warhorse), global -1/-1 (Outbreak), all separate from the
  single numeric counter field.
- **Cost machinery:** optional additional kicker with a retained kicked flag (Phyrexian
  Warhorse), discard-a-Swamp alternative cost (Outbreak), and mana value independent of
  what was paid.
- **Restricted mana and a special action:** Karfell Harbinger requires per-unit
  restrictions that include foretell and instant/sorcery casts, plus summoning-sickness
  enforcement on a mana ability.
- **Graveyard interaction and card targeting:** a creature card in the graveyard with a
  mana-value predicate and return-to-battlefield (Bishop of Rebirth).
- **Library reveal and draw:** reveal-until-nonland and bulk move-to-hand (Treasure Hunt),
  and a real draw with empty-library loss (Up the Beanstalk).
- **Cast-event hook:** "whenever you cast a spell with mana value 5 or greater", with
  correct stack mana value, X, hybrid/Phyrexian/split/MDFC cases (Up the Beanstalk).
- **Aura and token-copy engine:** enchant creature you control, unattached-Aura SBA, token
  copies with copiable values and a 1/1 override, dies triggers with LKI and
  intervening-if, legend rule (Endless Evil).
- **Multi-target destruction:** exactly two distinct enchantment targets, per-target
  legality, protection/hexproof/ward, simultaneous destruction with regeneration and
  indestructible (Peace and Quiet).
- **Upkeep "unless" choice:** non-targeted return of an untapped Island to its owner's
  hand or sacrifice the source, with control-change and token-land corners (Waterspout
  Djinn).

No implementation was written; this file is the audit only.
