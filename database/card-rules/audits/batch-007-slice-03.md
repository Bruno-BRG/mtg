# Batch 7, slice 3 — rules audit (data rows 621–630)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 621–630 excluding
  the header (batch 7, slice 3).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
  Two rows in this slice (`Borderland Minotaur`, `Barbtooth Wurm`) are vanilla creatures
  with empty Oracle text; their "ability" requirement is combat and zone correctness
  only.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 621 | 7 | Borderland Minotaur | 8b8c80ea-7b29-4335-ba7b-3e51a5a104a9 | JMP, common |
| 622 | 7 | Barbtooth Wurm | e85fbc25-412a-4367-8209-258ff638dcc6 | S99, common |
| 623 | 7 | Sanguine Spy | 2d52ea1e-5b66-47c7-9a6d-95f5996565d8 | SNC, rare |
| 624 | 7 | Mindful Biomancer | 2c3a6eb8-ce0c-4dc8-9ed6-d2a9223eef53 | SOS, common |
| 625 | 7 | Spider-Punk | 0bd41879-fcd4-4211-9b98-47e7cdba5399 | SPM, rare |
| 626 | 7 | Appa, Steadfast Guardian | 829d91e9-4878-4e55-a262-ac0d55b65d4e | TLA, mythic |
| 627 | 7 | Terisiare's Devastation | 494a9b67-cfd8-44cd-adbb-8e8a9eeca0d4 | BRC, rare |
| 628 | 7 | Baffling End | 208c6f51-3c00-4fc6-8579-8f57444d0e97 | RIX, uncommon |
| 629 | 7 | Heroic Sacrifice | ec7bd155-1dd6-4fc3-870f-e0905f8c6d42 | MSC, rare |
| 630 | 7 | Hulkling, Burgeoning Bruiser | 9018477f-a67b-4fa4-8661-11ab91fae863 | MSH, uncommon |

## Shared primitive inventory (what exists today)

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (with hybrid solving via `solveHybridExact`),
    `getManaCostTotal`, `canPayMana`, `spendMana` — mana parsing/payment.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword
    lines; usable for Menace, Lifelink, Vigilance, Flying, Flash, Riot.
  - `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `canPlayCardNow` (sorcery/instant timing), `getTargetingSpec` (instant/sorcery
    destroy/exile/bounce/damage to **permanents only**, hard-coded to a few names and a
    generic `exile target` / `destroy target` / `deal N damage` pattern).
  - `parsePhaseTriggers` (upkeep/end; draw/life/proliferate/scry only; no intervening-if,
    no optional costs, no graveyard conditions).
  - `parseCardEffects` — a text matcher producing `ParsedCardEffect[]`; **not a
    resolver**. It can already tag `surveil`, `create_token`, `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`,
    `counter_spell`. It is zone-, trigger-, target- and condition-blind.
- `resources/js/lib/cardRules/` — mana activation modules (`fixed-mana`,
  `filtered-mana`, `mana-activation`, `chosen-mana`, `restricted-mana`), `land-search`,
  `battlefield-entries` (single The Great Henge helper), and narrow card helpers
  (`recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`).
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones (`library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`),
    `applyEffectsBatch`, `buildTokenCard` (Treasure and a white 1/1 Spirit Soldier
    only), Scry/Surveil modal (reorder only), `LibrarySearchModal`.
  - Counters are a single numeric `counters` field per permanent (used as +1/+1 and as
    loyalty). There is no typed counter model and no separate -1/-1 layer.
  - Combat exists (attack/block/damage/dies-to-graveyard) but is keyword-light; keyword
    enforcement is not centralized.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a combat model with `lifelink` on
    `IncomingAttacker`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). No stack, no priority, no triggered-ability machinery, no
    graveyard-as-resource model, no counter types.

Nothing below may be implemented as a second, bot-only approximation. The human and
bot seats must call the same resolver (the README's parity rule).

---

## 1. Borderland Minotaur

- **Name / id:** Borderland Minotaur — `8b8c80ea-7b29-4335-ba7b-3e51a5a104a9` (JMP, common)
- **Cost / type:** `{2}{R}{R}`; Creature — Minotaur Warrior; 4/3; red
- **Keywords:** none (Oracle text is empty)
- **Oracle text:**

  > *(no rules text)*

### What must be implemented

Characteristics and combat:
- Red 4/3 Minotaur Warrior. No abilities, no keywords, no mana ability.
- Must be castable only at sorcery timing (creature, not flash) for `{2}{R}{R}`, needing
  two red pips; generic `{2}` can be any color/colorless. Mana paid at cast, before it
  resolves.
- Enters the battlefield under its caster's control, untapped (no enters-tapped text),
  with summoning sickness (no haste). It cannot attack or use `{T}` abilities the turn
  it enters unless it gains haste.
- As an attacker it may be blocked by any creature; as a blocker it may block any
  attacker. It has no evasion, protection, or restrictions. It can be targeted,
  destroyed, exiled, bounced, and its toughness can be reduced to 0 (dies).
- It deals/takes combat damage normally; damage marked on it is cleared at end of turn;
  lethal damage or deathtouch sends it to the graveyard and fires dies/leaves triggers.
- No static or triggered abilities: nothing to resolve.

Choices, seats and edge cases:
- Human: normal cast/attack/block UI. Bot: must value and play a vanilla 4/3 for four
  mana with the correct colored pips; no special-case code.
- Copy/token considerations are generic: a copy is a 4/3 Minotaur Warrior; a token
  copy has no mana cost.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` / `canPayMana` / `spendMana`, the zone
  structures, creature combat and `isPermanentCard`.
- **Missing:** nothing card-specific. It is a regression check that vanilla creatures
  are fully playable by both seats (cast, summoning sickness, combat, death).

---

## 2. Barbtooth Wurm

- **Name / id:** Barbtooth Wurm — `e85fbc25-412a-4367-8209-258ff638dcc6` (S99, common)
- **Cost / type:** `{5}{G}`; Creature — Wurm; 6/4; green
- **Keywords:** none (Oracle text is empty)
- **Oracle text:**

  > *(no rules text)*

### What must be implemented

Characteristics and combat:
- Green 6/4 Wurm. No abilities or keywords.
- Castable at sorcery timing for `{5}{G}` (one green pip, five generic). Enters
  untapped with summoning sickness; no haste, so it cannot attack on the turn it enters.
- Attacker/blocker with no evasion and no restrictions; can be blocked by any creature
  and can block any attacker. Normal targeting, damage, death, zone-change behavior.
- Six power means it can block/kill most early creatures; four toughness means it dies
  to 4+ damage or deathtouch; both seats must apply damage and lethal-damage rules, not
  a display-only stat.

Choices, seats and edge cases:
- Human: normal cast/attack/block. Bot: must value a 6/4 body and pay `{5}{G}`, including
  the single green source. No choices or triggers.
- Copy/token copies are generic 6/4 Wurms; token copies have no mana cost and are not
  cast.

### Shared primitives needed

- **Existing to reuse:** mana parser/payer, zones, combat, `isPermanentCard`.
- **Missing:** nothing card-specific. Same vanilla-creature regression requirement as
  Borderland Minotaur.

---

## 3. Sanguine Spy

- **Name / id:** Sanguine Spy — `2d52ea1e-5b66-47c7-9a6d-95f5996565d8` (SNC, rare)
- **Cost / type:** `{2}{B}`; Creature — Vampire Rogue; 2/3; black
- **Keywords:** Menace, Lifelink (and the reminder word "Surveil")
- **Oracle text:**

  > Menace, lifelink
  > `{1}`, Sacrifice another creature: Surveil 1. (Look at the top card of your library. You may put that card into your graveyard.)
  > At the beginning of your end step, if there are five or more mana values among cards in your graveyard, you may pay 2 life. If you do, draw a card.

### What must be implemented

Characteristics and keywords:
- Black 2/3 Vampire Rogue; cast at sorcery timing for `{2}{B}`.
- **Menace** is a blocking restriction, not a display flag: it can be blocked only by
  two or more creatures at once. A single blocker is illegal; two or more legal
  blockers may block it. Menace does not restrict what it may block, and does not apply
  while it is a blocker. Effects that say "can block only one creature" or "can't be
  blocked by more than one" interact/conflict with menace and must be resolved by the
  same blocking-legality engine.
- **Lifelink** is a static damage-result ability, not a trigger: damage dealt by Sanguine
  Spy causes its controller to gain that much life simultaneously with the damage. It
  applies to all damage it deals (combat here; also any future damage source). If the
  damage is prevented, no life is gained (unless a card also says otherwise). Multiple
  instances of lifelink are redundant.

Activated ability `{1}, Sacrifice another creature: Surveil 1.`:
- It is an activated ability, not a mana ability: it uses the stack, can be responded
  to, and can be activated any time its controller has priority (instant speed), on any
  turn, any number of times while the cost can be paid.
- **Costs, paid at activation:** `{1}` (any color/colorless) and **sacrifice another
  creature**.
  - "Another creature" means a creature its controller controls other than Sanguine Spy
    itself. Sanguine Spy cannot be the sacrificed creature.
  - Sacrificing is a cost and a real zone change from battlefield to graveyard: it
    cannot be responded to, cannot be prevented by indestructible, and it fires the
    sacrificed creature's dies/leaves-the-battlefield triggers plus any "whenever a
    creature dies/sacrificed" triggers.
  - If the controller has no other creature, the ability cannot be activated. The chosen
    sacrifice is made as part of activation; if it is somehow no longer legal, the
    activation is illegal.
- **On resolution: Surveil 1.** Look at the top card of your library; you may put it
  into your graveyard. Surveil is not mill and not a draw; the choice is made on
  resolution by the ability's controller. If the library is empty, nothing happens. The
  surveil decision uses the existing reorder/surveil modal, but must be reachable from
  an activated-ability path (today it is only reachable from spell/effect parsing).
- If Sanguine Spy leaves the battlefield after the cost is paid, the ability still
  resolves and surveils (it does not need the source).

End-step trigger:
- "At the beginning of your end step, if there are five or more mana values among cards
  in your graveyard, you may pay 2 life. If you do, draw a card."
- Triggers once on its controller's end step. The "if there are five or more mana values
  among cards in your graveyard" is an **intervening-if condition**: check it when the
  trigger would be put on the stack, and again when it resolves. It counts the number of
  **distinct mana values (converted mana costs)** among cards in **that player's**
  graveyard; duplicates of the same mana value count once. A card with `{X}` has X = 0
  in the graveyard; the front face of a modal/DFC card is used. Noncreature/nonland cards
  all count.
- When it resolves and the condition is true, the player **may pay 2 life**. Paying life
  is not damage and cannot be prevented; it may bring the player to 0 or below, in which
  case that player loses as the next state-based action (the choice is still legal).
- "If you do, draw a card." If the player pays, draw one card through the real draw
  pipeline (draw replacements, "whenever you draw" triggers, empty-library loss). If the
  player declines, no draw. If the condition became false by resolution, the ability
  does nothing (not even the option to pay).
- The draw happens on the trigger's resolution, not at end-step declaration.

Choices, seats and edge cases:
- Human: choose whether to activate the sacrifice ability (and which creature), resolve
  surveil; at end step choose whether to pay 2 life and draw.
- Bot: must track its own graveyard's distinct mana values, must be willing/able to
  sacrifice a creature for surveil (a real cost decision), and must decide whether to
  pay 2 life to draw — including refusing at low life. The bot engine currently has no
  graveyard model or sacrifice action, so this is a true gap.
- Multiple end-step triggers? Only one instance of the ability per Sanguine Spy; if two
  Spies are controlled, each triggers separately.
- If Sanguine Spy leaves before the end step, no trigger. If it leaves after triggering,
  the trigger still resolves.
- If a card is put into the graveyard in response to the trigger, the condition is
  re-checked at resolution, so the set of mana values can change.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (Menace/Lifelink), mana payment, zone
  structures, Scry/Surveil modal, `applyEffectsBatch`'s `surveil`/`draw`/`lose_life`.
- **Missing:**
  - A general **activated-ability framework** (costs including sacrifice, activation
    timing/priority, stack, source-leaves behavior) wired to both seats.
  - **Sacrifice as a cost** primitive: choose a permanent you control subject to "another
    creature", move it to the graveyard, fire dies/sacrifice triggers, distinct from
    destroy.
  - A **typed/global graveyard model** with mana-value (CMC) computation and distinct
    mana-value counting; the bot needs a graveyard at all.
  - **Intervening-if** support in trigger handling (check at trigger and resolution).
  - An optional **"may pay N life"** effect with the correct life-total interaction.
  - Menace enforcement in the shared blocking-legality engine, and lifelink applied to
    the shared damage pipeline (not just the bot's `IncomingAttacker`).

---

## 4. Mindful Biomancer

- **Name / id:** Mindful Biomancer — `2c3a6eb8-ce0c-4dc8-9ed6-d2a9223eef53` (SOS, common)
- **Cost / type:** `{1}{G}`; Creature — Dryad Druid; 2/2; green
- **Keywords:** none
- **Oracle text:**

  > When this creature enters, you gain 1 life.
  > `{2}{G}`: This creature gets +2/+2 until end of turn. Activate only once each turn.

### What must be implemented

Characteristics and combat:
- Green 2/2 Dryad Druid; cast at sorcery timing for `{1}{G}`.
- Normal creature: summoning sickness, attack/block, targeting, damage, death. No
  keywords.

ETB trigger:
- "When this creature enters, you gain 1 life." A triggered ability that goes on the
  stack after the creature is on the battlefield; it can be responded to.
- It triggers on entering the battlefield by **any** means — cast, reanimation, a token
  copy, blink — not just being cast. It fires even if the creature dies immediately
  afterwards that same turn (the trigger is independent of the source still being on the
  battlefield).
- On resolution its controller gains exactly 1 life (not a may; not damage prevention;
  life gain, so "whenever you gain life" triggers fire).
- If the creature enters as a copy of something (copy effects do not copy triggers? A
  copy of a creature copies its abilities, so the copy has this trigger), handle
  consistently.

Activated ability `{2}{G}: This creature gets +2/+2 until end of turn. Activate only
once each turn.`:
- Activated ability (not mana): uses the stack, instant-speed, any turn, while its
  controller has priority.
- Cost `{2}{G}` paid at activation; generic plus one green pip.
- **"Activate only once each turn"** is an activation restriction tracked per permanent
  object: that specific object's ability may be activated at most one time during a
  turn. It resets each turn. If the permanent leaves and re-enters it is a **new
  object**, so the restriction resets (it may be activated once again that turn). Two
  separate Mindful Biomancers each have their own limit.
- On resolution, "This creature gets +2/+2 until end of turn" is a continuous
  power/toughness modification with an end-of-turn duration. It applies in the P/T
  layer, is not a +1/+1 counter, and stacks with counters/anthems/other pumps. If the
  creature leaves and returns it becomes a new object and loses the pump (the pump is
  tied to the object it was applied to).
- If the ability's source leaves the battlefield before resolution, "This creature"
  refers to the object that left; the pump does nothing to any other object. The
  activation still happened (cost paid).
- Pump ends during the cleanup step at end of turn, before the next turn.

Choices, seats and edge cases:
- Human: choose when to spend `{2}{G}`; the UI must show the activation only when legal
  (once-per-turn not yet used and mana available) and apply the pump for the turn.
- Bot: must track the per-turn use flag for each permanent, spend mana, and value the
  pump (2→4/4) for combat. The bot engine has no per-permanent ability-use counters and
  no until-end-of-turn pump layer.
- Multiple pumps from separate copies on the same creature are separate continuous
  effects and both apply.
- The +2/+2 does not grant a keyword; it does not make the creature tapped or untap it.
- A 0-toughness creature pumped to 0 or less still dies; +2/+2 can save a creature from
  -1/-1 effects only within the layer ordering.

### Shared primitives needed

- **Existing to reuse:** mana payment, zone structures, `applyEffectsBatch`'s
  `gain_life`, `getEffectiveCreaturePower` (counters only), combat.
- **Missing:**
  - A **continuous P/T modification layer** with "until end of turn" duration, separate
    from the single `counters` number (needed for the pump and for negative modifiers
    used by Terisiare's Devastation and by +1/+1 counters elsewhere).
  - A **per-permanent per-turn activation limiter** ("activate only once each turn"),
    reset at turn start and on new object identity.
  - An ETB-trigger pipeline shared by both seats (the human table has ad-hoc entry
    handling; the bot has none).
  - A shared **activated-ability** framework.

---

## 5. Spider-Punk

- **Name / id:** Spider-Punk — `0bd41879-fcd4-4211-9b98-47e7cdba5399` (SPM, rare)
- **Cost / type:** `{1}{R}`; Legendary Creature — Spider Human Hero; 2/1; red
- **Keywords:** Riot
- **Oracle text:**

  > Riot (This creature enters with your choice of a +1/+1 counter or haste.)
  > Other Spiders you control have riot.
  > Spells and abilities can't be countered.
  > Damage can't be prevented.

### What must be implemented

Characteristics and riot:
- Red legendary 2/1 Spider Human Hero; cast at sorcery timing for `{1}{R}`.
- **Riot** is a static ability that functions as the permanent enters (a replacement-like
  entry choice, not a triggered ability). Its controller chooses **one** of:
  - the creature enters with an additional +1/+1 counter, or
  - the creature enters with haste.
  The choice is made as it enters and cannot be responded to; the creature is already on
  the battlefield with the chosen result. It does not use the stack.
  - If the creature would also enter with counters from another effect, both apply; riot
    adds its own +1/+1 counter.
  - Riot does not let a creature with summoning sickness attack: haste is the only way
    riot bypasses summoning sickness, and only if haste is chosen.
  - If a creature has multiple instances of riot, they are redundant (still one choice:
    one +1/+1 counter or haste). Implement as idempotent.
- "Other Spiders you control have riot." Static continuous ability granting riot to
  **other** Spider creatures its controller controls (excludes Spider-Punk itself; it
  already has riot). It is a characteristic-granting effect applied as those creatures
  enter: a Spider that enters while Spider-Punk is on the battlefield makes the riot
  choice; a Spider that entered before Spider-Punk gained this ability does **not**
  retroactively get a choice (it already entered). If Spider-Punk leaves, Spiders stop
  having riot (no effect on already-entered creatures). Applies to tokens too.
- "Spells and abilities can't be countered." A **global continuous effect** (all
  players, all spells and abilities): no spell or ability can be countered while
  Spider-Punk is on the battlefield. This must be enforced in the shared stack/counter
  logic:
  - A "counter target spell/ability" effect that resolves does nothing; the targeted
    spell/ability is not countered.
  - Ward's "counter it unless its controller pays" cannot counter; effects that would
    counter on resolution are nullified.
  - It does **not** stop a spell or ability from failing to resolve because all its
    targets are illegal (that is not "countering"), and it does not stop a spell from
    being removed for other reasons.
  - It applies to the controller's own spells/abilities as well as opponents'.
- "Damage can't be prevented." A **global replacement effect**: any effect that would
  prevent damage (fog-like "prevent all damage", damage-prevention shields, "prevent the
  next N damage") fails to prevent it; the damage is dealt normally. It does not stop
  damage redirection (redirected damage is still dealt to the new recipient). Life loss,
  sacrificing, and counters are unaffected. Enforced centrally in the damage pipeline.

Choices, seats and edge cases:
- Human: on entry, a modal choice (+1/+1 counter or haste); the chosen result must be
  reflected in P/T or in whether it can attack/use `{T}` immediately.
- Bot: must make the riot choice (policy: +1/+1 counter vs haste based on whether it can
  attack this turn), and must respect the global counter/damage-prevention rules.
- If multiple Spiders enter simultaneously (e.g., a token effect), each makes its own
  riot choice independently; ordering/choice is per permanent.
- "Other Spiders" means subtype Spider specifically; changeling creatures are Spiders.
- The counter global effects must be checked at the moment a counter would occur, not
  only at cast. If Spider-Punk leaves in response to a counterspell, the counterspell
  can counter the spell again (the effect is no longer present).

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (Riot), mana payment, combat, the single
  `counters` field for +1/+1.
- **Missing:**
  - A **riot entry-choice** primitive (choose +1/+1 counter or haste as part of entry),
    shareable for any riot creature and for the "other Spiders have riot" grant.
  - **Continuous ability granting** with a subtype filter and "other" exclusion, applied
    at the entry event.
  - A **shared stack/priority** model at all (the human table lacks a real stack and the
    bot lacks one entirely) plus a global "can't be countered" rule.
  - A **damage pipeline with prevention and replacement hooks** supporting a global
    "damage can't be prevented" rule (the current damage path does not support
    prevention at all).
  - Haste handling that correctly affects summoning-sickness legality.

---

## 6. Appa, Steadfast Guardian

- **Name / id:** Appa, Steadfast Guardian — `829d91e9-4878-4e55-a262-ac0d55b65d4e` (TLA, mythic)
- **Cost / type:** `{2}{W}{W}`; Legendary Creature — Bison Ally; 3/4; white
- **Keywords:** Flash, Flying, Airbend (keyword action; reminder "Airbend")
- **Oracle text:**

  > Flash
  > Flying
  > When Appa enters, airbend any number of other target nonland permanents you control. (Exile them. While each one is exiled, its owner may cast it for {2} rather than its mana cost.)
  > Whenever you cast a spell from exile, create a 1/1 white Ally creature token.

### What must be implemented

Characteristics and keywords:
- White legendary 3/4 Bison Ally; **Flash** means it may be cast at instant timing
  (any time its controller has priority, including during another player's turn and in
  response to spells/abilities), paying `{2}{W}{W}`.
- **Flying**: can be blocked only by creatures with flying or reach; may block any
  attacker. Enforced in combat.
- Legendary: the legend rule applies — if its controller controls two+ legendary
  permanents with the same name, that player chooses one and the rest go to the
  graveyard as a state-based action.

ETB trigger — airbend:
- "When Appa enters, airbend any number of other target nonland permanents you control."
  A triggered ability that goes on the stack; it **targets**, so targets are chosen as
  the trigger is put on the stack (not at resolution) and can be responded to.
- Target restrictions, each checked at target selection and again at resolution:
  - each target must be a **nonland permanent** (artifact, creature, enchantment,
    planeswalker, battle — not a land),
  - controlled by Appa's controller,
  - **other** than Appa itself.
  - "any number" includes zero; the player may choose 0..N legal targets. If the
    controller has no other nonland permanents, the trigger does nothing.
- On resolution, **airbend** each still-legal target:
  - Exile each. Exiling is not destruction; "dies" triggers do not fire, but
    leaves-the-battlefield triggers on the exiled permanents do fire (battlefield →
    exile is a zone change).
  - For each exiled **card**, create an indefinite permission: "While each one is
    exiled, its owner may cast it for {2} rather than its mana cost."
    - The permission belongs to the card's **owner**, not the Appa controller (these can
      differ). If the owner is an opponent, that opponent may cast it.
    - The permission lasts as long as the card remains exiled (no end-of-turn limit). If
      it leaves exile, the permission ends; if it returns to exile later it is a new
      object with no airbend permission.
    - It is an **alternative cost** ({2}) that replaces only the mana cost. Normal
      timing still applies (a permanent card without flash can only be cast in its
      owner's main phase with an empty stack; an instant can be cast at instant timing).
      Additional costs still apply; X, if any, is 0. The cast still uses the normal
      procedure (goes on the stack, can be responded to, can be countered unless
      Spider-Punk's rule applies).
    - It does not require paying the printed mana cost; the owner may decline.
  - A target that is a **token**: exiled tokens cease to exist as a state-based action
    immediately after moving to exile, so no card exists and no cast permission persists.
  - If a target became illegal (left the battlefield, changed controller, became a land)
    before resolution, it is not exiled and no permission is created.
  - Airbend is a keyword action and should be a shared primitive reusable by other TLA
    cards.

Second trigger — cast from exile:
- "Whenever you cast a spell from exile, create a 1/1 white Ally creature token."
  - A triggered ability controlled by Appa's controller. It triggers on the **cast**
    event, before the spell resolves, so the token trigger goes on the stack above the
    spell. It triggers only for spells **cast** (not copies created on the stack, not
    cards put onto the battlefield, not lands played), and only when the spell's origin
    zone was **exile** (airbend, rebound, foretell, etc.).
  - On resolution create one 1/1 white **Ally** creature token under that player's
    control. Type line "Token Creature — Ally", colors white, no keyword, no P/T
    abilities, enters with summoning sickness, is a creature (tokens are not cards).
  - The trigger resolves even if Appa has left the battlefield by then (it doesn't need
    the source). It does not trigger for spells cast by other players.
  - If the cast spell is itself countered, the token trigger still resolves (the cast
    happened).
  - Casting Appa from exile (e.g., via its own airbend, though it cannot target itself)
    would also trigger this.

Choices, seats and edge cases:
- Human: choose any number of legal other nonland permanents you control as airbend
  targets; choose whether the exiled cards' owner casts them later for {2}.
- Bot: must evaluate airbending its own permanents (which is a real cost: they leave the
  battlefield and can be recast for {2}), track the exile cast permissions, and create
  the Ally token on cast-from-exile. The bot has no exile zone, no alt-cost permission
  and no cast-origin tracking.
- If multiple permanents are airbent, each gets its own permission; they are independent.
- If Appa leaves, the exiled cards remain exiled with their permissions; only the
  permission is tied to exile, not to Appa.
- Airbend + instant-speed flash means Appa can be cast in response to something; the ETB
  trigger then targets and resolves normally.
- Flying must be enforced; Flash must be honored by both cast-timing checks.

### Shared primitives needed

- **Existing to reuse:** mana payment, `isInstantSpeed`/`cardHasKeyword` (Flash/Flying),
  zone structures, `buildTokenCard` shape (insufficient: it only knows Treasure and a
  white Spirit Soldier; a 1/1 white Ally needs the generalized token definition).
- **Missing:**
  - A **multi-target "any number" targeting** primitive with repeated legality checks at
    resolution (current `getTargetingSpec` is single-target and permanent-only).
  - A reusable **airbend(keyword action)** primitive: exile + per-card alternative-cost
    cast permission with an owner-based, exile-duration lifespan.
  - An **alternative-cost casting** system (`{2}` instead of mana cost) honoring normal
    timing and additional costs.
  - A real **exile-as-castable-zone** model and **cast-origin-zone tracking** for
    triggers.
  - A **generalized token-definition engine** (arbitrary type line, colors, P/T,
    keywords, controller/owner).
  - **Flash cast timing** in the shared `canPlayCardNow` path for both seats.
  - Flying enforcement in the shared combat legality engine, and general ETB triggers.

---

## 7. Terisiare's Devastation

- **Name / id:** Terisiare's Devastation — `494a9b67-cfd8-44cd-adbb-8e8a9eeca0d4` (BRC, rare)
- **Cost / type:** `{X}{2}{B}{B}`; Sorcery; black
- **Keywords:** none
- **Oracle text:**

  > You lose X life and create X tapped Powerstone tokens. Then all creatures get -1/-1 until end of turn for each artifact you control. (The tokens are artifacts with "{T}: Add {C}. This mana can't be spent to cast a nonartifact spell.")

### What must be implemented

Casting:
- Sorcery: cast only during its controller's main phase, with the stack empty, on its
  own turn. Cost `{X}{2}{B}{B}`; X is chosen as part of casting and is 0 or more; it is
  paid with mana (generic X plus `{2}` and two black pips).
- If X is 0, `{X}` adds no generic cost; the spell still resolves all its instructions.
- It uses the stack and can be responded to and countered (unless Spider-Punk's rule is
  present).
- The spell has no targets.

Resolution, in order:
1. **"You lose X life."** The caster loses X life. This is life loss, not damage and not
   a cost, so it cannot be prevented and does not trigger lifelink; it can bring the
   caster to 0 or below, and that player loses as the next state-based action. This
   instruction happens first; the rest still resolves even if the caster's life would go
   to 0 (the loss happens simultaneously with the rest of the spell's resolution, then
   SBA apply).
2. **"Create X tapped Powerstone tokens."** Create X tokens controlled (and owned) by
   the caster, each **tapped** on entry.
   - **Powerstone token characteristics:** colorless artifact, type line
     `Token Artifact — Powerstone`, no colors, no creature types, no power/toughness.
     Its ability is `{T}: Add {C}. This mana can't be spent to cast a nonartifact
     spell.` — artifact, not a Treasure (does not sacrifice, produces colorless `{C}`
     not any color).
   - Because it enters **tapped**, it cannot produce mana until it untaps (unless
     another effect untaps it). It is still an artifact immediately, and counts for
     artifact-count effects (see step 3).
   - The tokens are artifacts and are not cast; token creation is replaceable/doubleable
     by "if you would create tokens, create twice as many" effects.
3. **"Then all creatures get -1/-1 until end of turn for each artifact you control."**
   - The number of artifacts is counted **as the spell resolves, after the Powerstones
     were created** (and including any other artifacts the caster controls). Call it N.
     It is a single fixed value for the whole effect; it does not update later if the
     artifact count changes during the turn.
   - Apply a continuous effect to **all creatures in play** (all players' creatures,
     including the caster's own) granting -N/-N until end of turn. This is a P/T
     modification in the continuous layer, not damage and not counters. It can reduce
     toughness to 0 or less, causing those creatures to die as a state-based action; it
     can also reduce power to 0/negative, affecting damage dealt.
   - "Until end of turn" ends during cleanup. The effect applies immediately to creatures
     already on the battlefield and (because it is a layer effect for the turn) to
     creatures that enter later that turn as well? Careful: the wording "all creatures get
     -1/-1 until end of turn" is a continuous effect with a duration that applies to
     creatures as they exist; creatures entering later in the same turn are also affected
     while the effect lasts (it is not a one-shot "each creature gets" locked snapshot).
     The **magnitude N** is fixed, but the set of affected creatures updates while the
     effect lasts.
   - The -1/-1 is separate from and stacks with +1/+1 counters (net to 0 if equal) and with
     other anthems.
   - If N = 0 (no artifacts, e.g., X = 0 and no other artifacts), no creatures get -0/-0
     (no effect).

Choices, seats and edge cases:
- Human: choose X; resolve life loss, create the tapped Powerstones, then the debuff.
  The Powerstone tokens' restricted mana must be usable correctly (see below).
- Bot: must choose X with a real cost model (life cost vs. tokens vs. sweeper), create the
  artifacts, count them for the debuff, and must be able to use Powerstone mana only to
  cast artifact spells (not nonartifact spells).
- Powerstone mana restriction: the `{C}` produced "can't be spent to cast a nonartifact
  spell"; it can still pay for artifact spells and for activated abilities. Mixed with
  other mana, the restricted portion must be spent only on artifact spells; the shared
  mana-payment solver must respect per-source restrictions (the existing
  `restricted-mana.ts` is the nearest module but does not model this restriction).
- Multiple resolutions/copies apply their own life loss, tokens, and debuffs; the
  debuffs stack (two -N/-N effects).
- If the spell is copied, the copy is not cast, so it has the same X? A copy of a spell
  copies X; it resolves with the same value. It creates its own tokens and debuff.
- If an opponent controls artifacts, the count is only "artifact **you** control" — the
  caster's artifacts, not the opponent's.
- Token Powerstones are artifacts, so they count for later Terisiare's Devastations and
  for other artifact-matters effects.

### Shared primitives needed

- **Existing to reuse:** mana parsing (including X support in
  `parseManaCostDetailed`/`canPlayCardNow`), `create_token` shape, `lose_life`,
  `restricted-mana.ts` (nearest, insufficient), combat/damage.
- **Missing:**
  - Correct **X-cost** selection/payment in the shared cast path (X chosen at cast,
    stored on the stack object, paid).
  - A **Powerstone token definition** (colorless artifact, no P/T, the restricted `{T}`
    mana ability), plus token entry as tapped.
  - **Restricted mana** enforcement for "can't be spent to cast a nonartifact spell",
    including use for artifact spells and activated abilities.
  - A **fixed-magnitude, creature-set-dynamic continuous P/T effect** with "until end of
    turn" duration (the layer is needed generally; the single `counters` field cannot
    express -N/-N).
  - An **artifact count** query for the caster at resolution.
  - Both seats need real artifact tracking and the effect in the shared resolver.

---

## 8. Baffling End

- **Name / id:** Baffling End — `208c6f51-3c00-4fc6-8579-8f57444d0e97` (RIX, uncommon)
- **Cost / type:** `{1}{W}`; Enchantment; white
- **Keywords:** none
- **Oracle text:**

  > When this enchantment enters, exile target creature an opponent controls with mana value 3 or less.
  > When this enchantment leaves the battlefield, target opponent creates a 3/3 green Dinosaur creature token with trample.

### What must be implemented

Casting and characteristics:
- White enchantment; cast at sorcery timing for `{1}{W}`. No creature, so it does not
  attack/block; it can be targeted by enchantment removal and can be destroyed/exiled/
  bounced/sacrificed. It has no continuous effect of its own besides its triggers.

ETB trigger:
- "When this enchantment enters, exile target creature an opponent controls with mana
  value 3 or less."
  - Triggered ability that targets. The target is chosen as the trigger is put on the
    stack, and must satisfy all of:
    - a **creature** (not a noncreature permanent),
    - controlled by an **opponent** of the enchantment's controller (in a two-player game,
      the single opponent),
    - with **mana value (converted mana cost) 3 or less**, where mana value is the card's
      CMC (front face for DFC/split; `{X}` = 0 in all zones).
  - Legality is checked again at resolution. If the target is illegal then (left the
    battlefield, changed controller, no longer a creature, or its mana value no longer
    qualifies), the ability does nothing (no exile).
  - On resolution, exile the target. Exile is not destroy: an indestructible creature can
    be exiled; "dies"/"when a creature is put into a graveyard" triggers do not fire, but
    leaves-the-battlefield triggers on that creature do fire (battlefield → exile).
  - The enchantment does **not** link to the exiled creature. There is no "until this
    leaves" clause, so the creature stays exiled permanently; if Baffling End later
    leaves, the creature is not returned.
  - If the target is a token, it ceases to exist once exiled (state-based action); the
    exile still happens.
  - If the target has ward/shroud/protection, targeting rules still apply; target
    legality must include hexproof/shroud/protection from white as applicable (the
    shared targeting engine must consult these).

Leaves-the-battlefield trigger:
- "When this enchantment leaves the battlefield, target opponent creates a 3/3 green
  Dinosaur creature token with trample."
  - Triggered ability that triggers on leaving the battlefield for **any** reason:
    destroyed, exiled, put into a graveyard, returned to hand/library, sacrificed,
    controller leaves the game, etc. Phasing out is **not** leaving the battlefield and
    does not trigger it; a copy ceasing to exist is not a battlefield leave of a
    permanent with this ability.
  - It **targets** an opponent. The target is chosen when the trigger is put on the
    stack. In a two-player game the single opponent is the target; in multiplayer any
    opponent. If no legal opponent exists, the ability is removed/does not resolve.
  - On resolution, the **targeted opponent** (not the enchantment's controller) creates
    a 3/3 green Dinosaur creature token with trample, under that opponent's control.
    - Token characteristics: green, creature, type line `Token Creature — Dinosaur`,
      3/3, keyword trample; enters untapped with summoning sickness.
    - Trample: excess combat damage beyond what is needed to destroy blockers is dealt
      to the defending player/planeswalker; must be enforced in combat.
  - The trigger is independent of the exiled creature: even if the exiled creature has
    already left exile or the ETB trigger was countered, the leaves trigger still fires.
  - If Baffling End leaves as part of the same event that would remove it and a copy
    exists, handle per object (each copy has its own trigger). A token copy of Baffling
    End is not a card but can exist as a token enchantment; its triggers behave the same.
  - The trigger resolves even if the enchantment is already in the graveyard/exile; it
    does not need the source.

Choices, seats and edge cases:
- Human: choose the ETB target among legal opponent creatures with MV ≤ 3; when the
  enchantment leaves, choose an opponent target and create the Dinosaur there.
- Bot: must understand this is an opposing-creature removal enchantment, target correctly
  (opponent's creature, MV ≤ 3), and on removal it must give the Dinosaur to the correct
  opponent (in a two-player game, the human). The bot has no exile targeting, no
  leaves-battlefield trigger, and no opponent token creation.
- Mana value 3 or less includes 0, 1, 2, 3; a 4-CMC creature is not a legal target even if
  its power/toughness were reduced.
- If the exiled creature was the only opponent creature, no interaction with the ETB.
- If the enchantment is blinked (exiled and returned), it is a new object: it triggers
  ETB again (exiling a new creature) and the old instance's leave trigger fired when it
  was exiled (giving a Dinosaur). This is correct and must be modeled.

### Shared primitives needed

- **Existing to reuse:** `applyEffectsBatch`'s `destroy_or_exile_target` (text-only),
  `parseCardEffects`, mana payment, zones, the existing Scry/combat scaffolding.
- **Missing:**
  - A real **single-target exile with a mana-value and controller restriction**, checked
    at selection and resolution (current `getTargetingSpec` is name/pattern based and
    permanent-only, and does not know "opponent" or CMC ≤ 3).
  - **Leaves-the-battlefield triggers** as a shared zone-change event, with target
    selection at trigger time.
  - **Target-opponent** selection and **token creation under another player's control**.
  - A **generalized token definition** (3/3 green Dinosaur with trample) and trample in
    the combat engine.
  - Mana-value (CMC) computation from `cards.cmc` and its use in targeting.

---

## 9. Heroic Sacrifice

- **Name / id:** Heroic Sacrifice — `ec7bd155-1dd6-4fc3-870f-e0905f8c6d42` (MSC, rare)
- **Cost / type:** `{1}{W}`; Instant; white
- **Keywords:** none
- **Oracle text:**

  > Choose target creature you control. Until end of turn, all damage that would be dealt to you and creatures you control is dealt to the chosen creature instead (if it's still on the battlefield). When that creature dies this turn, put its counters on up to one target creature you control and draw a card.

### What must be implemented

Casting and targeting:
- White instant; cast at instant timing for `{1}{W}`, any turn, in response to anything.
- "Choose target creature you control." The target is a creature its controller controls;
  chosen at cast. If the target is illegal at resolution, the spell does not resolve (all
  its effects are skipped). Note the first effect is a continuous effect, not a
  resolution-time action, but the spell still needs a legal target to resolve.

Continuous damage-redirection replacement effect:
- "Until end of turn, all damage that would be dealt to you and creatures you control is
  dealt to the chosen creature instead (if it's still on the battlefield)."
  - This creates a **replacement effect** lasting until end of turn: any damage event
    whose recipient is the spell's controller or a creature that player controls is
    modified so the chosen creature is dealt that damage instead.
  - "all damage" includes combat damage and noncombat damage, from any source, both
    damage the player would take and damage their creatures would take. It does **not**
    cover damage to planeswalkers/battles the player controls (the wording is "you and
    creatures you control"), and it does not cover damage to other players or their
    creatures.
  - The parenthetical "(if it's still on the battlefield)" is a condition on the
    replacement: if the chosen creature has left the battlefield (or is not a permanent
    on the battlefield) at the time a damage event occurs, no redirection — the original
    recipient takes the damage.
  - The redirection is **not** prevention: the damage is still dealt (to the chosen
    creature), so lifelink on the source still applies based on the damage dealt and
    "when damage is dealt" triggers fire. It replaces the recipient only.
  - If the chosen creature is itself a creature the controller controls, damage to it is
    "redirected" to itself, which is a no-op; the engine must not double-apply.
  - Multiple redirection effects: the controller of the affected object/player chooses
    the order in which applicable replacement effects apply (self-replacement ordering).
  - The effect ends at end of turn (cleanup). It is not tied to the source spell remaining
    anywhere.
  - If the chosen creature leaves and later a **new** object with the same name enters, it
    is not the chosen creature; no redirection.

Delayed "when that creature dies this turn" trigger:
- The resolving spell also creates a **delayed triggered ability** tied to the chosen
  creature: "When that creature dies this turn, put its counters on up to one target
  creature you control and draw a card."
  - "That creature" = the chosen creature (same object). It triggers if that object is
    put into a graveyard from the battlefield **this turn**, for any reason (combat
    damage, destruction, sacrifice, state-based lethal damage, -1/-1 to 0 toughness, etc.).
    - If it leaves the battlefield without dying (exiled, bounced, returned to
      command), the trigger does not fire.
    - If it dies after the turn ends, the delayed trigger has expired and does not fire.
    - If it dies in the same turn but the delayed ability was somehow removed, no trigger.
  - When it triggers and resolves, it has **up to one target** creature the spell's
    controller controls ("up to one" allows zero or one). The target is chosen when the
    trigger is put on the stack (at the time of death).
    - If zero targets are chosen, the ability still resolves and draws a card.
    - If one target is chosen and it is illegal/absent at resolution (it left the
      battlefield or changed controller), the entire ability fails to resolve: **no
      counters are put and no card is drawn** (a targeted ability with all targets
      illegal is removed from the stack / countered on resolution).
  - "put its counters on" the targeted creature: move all counters (every kind and
    amount) that the dead creature **had as it died** onto the target. Because counters
    cease to exist when a permanent leaves the battlefield, this must use the dead
    creature's **last known information** to determine which counters and how many. Put
    them of the same kind on the target (e.g., two +1/+1 counters → two +1/+1 counters).
    - If the dead creature had no counters, nothing is moved.
    - The target cannot be the dead creature (it is in the graveyard and not on the
      battlefield).
  - "and draw a card": a real draw through the shared draw pipeline (replacements,
    "whenever you draw" triggers, empty-library loss). The draw happens as part of the
    same trigger resolution, after the counters are placed.
  - If the dead creature dies while this delayed trigger is already on the stack, handle
    normally (the trigger is tied to one death).
  - The delayed trigger's controller is the spell's controller, even if that player
    later loses control of relevant permanents; "creatures you control" and the target
    are evaluated for that player.
  - If the first effect's chosen creature and the delayed trigger's "that creature" are
    the same object, the death that fires the trigger is also the death that ends the
    redirection (the redirection no longer applies once it has left).

Choices, seats and edge cases:
- Human: choose the target creature at cast; choose the up-to-one target at death; decide
  whether to target at all (draw-only is legal).
- Bot: must understand a damage-redirection combat trick, apply it to incoming damage,
  track the chosen creature's death, move counters with LKI, and draw. The bot has no
  replacement effects, no delayed triggers, and no LKI.
- If the chosen creature dies to redirected damage, the delayed trigger fires and the
  counters (including the +1/+1 counters it had) move to the new target.
- If the chosen creature is indestructible, lethal damage does not kill it; no death
  trigger.
- If the chosen creature has -1/-1 counters reducing toughness to 0, it dies; the
  counters (including those -1/-1) move to the target — putting -1/-1 counters on the new
  target can kill it too (state-based action after resolution).
- Damage to the player from an opponent's spell is redirected to the chosen creature;
  the opponent's lifelink (if any) still gains life because damage was dealt.
- If the source deals damage to multiple recipients simultaneously, each recipient's
  damage is redirected separately, all to the chosen creature (the chosen creature takes
  the sum).
- The spell's target must remain legal at resolution; if it left before resolution, the
  spell does nothing (no delayed trigger is created).

### Shared primitives needed

- **Existing to reuse:** mana payment, `isInstantSpeed`, zones, graveyard, the single
  `counters` field (insufficient: needs typed counters + LKI).
- **Missing:**
  - A **damage replacement/redirection engine** in the shared damage pipeline (hook that
    can change the recipient before damage is dealt), with a "while on battlefield"
    condition and end-of-turn duration.
  - A **delayed triggered ability** system ("when X dies this turn, ...") tied to an
    object identity and lasting only for the turn.
  - **Last-known-information** for counters on a permanent that has left the battlefield.
  - A **typed counter model** (all counter kinds and amounts) and a "move/put counters"
    effect.
  - **"Up to one target"** optional targeting with correct all-targets-illegal behavior.
  - A shared draw pipeline with empty-library loss and draw triggers.
  - Both seats must share the same resolver; the bot cannot approximate.

---

## 10. Hulkling, Burgeoning Bruiser

- **Name / id:** Hulkling, Burgeoning Bruiser — `9018477f-a67b-4fa4-8661-11ab91fae863` (MSH, uncommon)
- **Cost / type:** `{2}{G}`; Legendary Creature — Kree Skrull Hero; 2/3; green
- **Keywords:** Vigilance
- **Oracle text:**

  > Vigilance
  > Whenever another creature you control enters, if it has greater power or toughness than Hulkling, put a +1/+1 counter on Hulkling.

### What must be implemented

Characteristics and keywords:
- Green legendary 2/3 Kree Skrull Hero; cast at sorcery timing for `{2}{G}`. Legend rule
  applies.
- **Vigilance**: attacking does not cause it to tap. It must be enforced so that
  attacking with Hulkling leaves it untapped and able to block (and to use any future
  `{T}` ability). A vigilante attacker is still tapped by other effects that tap it
  (e.g., "becomes tapped" from an ability), and vigilance does not remove summoning
  sickness.

Triggered ability:
- "Whenever another creature you control enters, if it has greater power or toughness
  than Hulkling, put a +1/+1 counter on Hulkling."
  - Triggers whenever a creature **other than Hulkling** enters the battlefield under
    Hulkling's controller's control. "Another" excludes Hulkling itself; if Hulkling and
    other creatures enter simultaneously, each other creature is a separate trigger
    (Hulkling's own entry does not trigger its own ability). Tokens count as creatures
    entering and trigger this.
  - The "if it has greater power or toughness than Hulkling" is an **intervening-if
    condition**: evaluate when the trigger would be put on the stack and **again** when
    it resolves.
    - Compare the entering creature to Hulkling: condition is true if the entering
      creature's current **power > Hulkling's current power** OR its current
      **toughness > Hulkling's current toughness**. It need not have both greater.
    - Use **current** characteristics, including counters, +N/+N pumps, -N/-N effects,
      anthems, and any characteristic-defining abilities (`*` power uses the current
      calculated value; undefined/none → 0 for comparison). The entering creature's
      counters it enters with (e.g., riot's +1/+1, or "enters with a +1/+1 counter")
      are included because they are already on it as it enters.
    - If the entering creature left the battlefield before the condition is checked at
      resolution, use its **last known information** for the power/toughness comparison.
      If Hulkling itself left, the "put a +1/+1 counter on Hulkling" can't happen to the
      absent object; the ability does nothing (or fails to find it).
    - A creature with power/toughness equal is not "greater"; only strictly greater.
  - On resolution, if the condition still holds, put one **+1/+1 counter** on Hulkling
    (not on the entering creature). This increases Hulkling's P/T, which can change the
    threshold for future triggers. Multiple triggers can stack multiple +1/+1 counters
    (e.g., a 3/3, then a 4/4, each triggers separately), and the counters accumulate.
    - If the condition became false by resolution (e.g., Hulkling was pumped above the
      entering creature), no counter.
    - If the entering creature is gone but LKI still shows greater P/T, the counter is
      still put on Hulkling (if Hulkling is still on the battlefield).
  - The trigger doesn't require the entering creature to remain; it doesn't sacrifice or
    affect it.
  - If multiple creatures enter simultaneously, the controller orders the triggers; each
    is evaluated and resolved in that order, and Hulkling's growing P/T can affect later
    triggers in the same batch (e.g., a 3/3 and a 4/4 enter together: after resolving the
    3/3's trigger Hulkling becomes 3/4, so the 4/4's toughness 4 is not greater than
    Hulkling's new toughness 4, but its power 4 > 3 still makes it trigger; order matters
    and is chosen by the controller — the implementation must evaluate per resolution
    with current values).
  - If the entering creature's controller is not Hulkling's controller, it does not
    trigger (only "creature you control").
  - The trigger is not a "may"; the counter is mandatory when the condition is true.

Choices, seats and edge cases:
- Human: the trigger is mandatory; the only choice is trigger ordering when multiple
  creatures enter at once.
- Bot: must evaluate power/toughness comparisons for every creature it puts onto the
  battlefield (including its own token/creature spells), apply +1/+1 counters, and use
  vigilance in combat. The bot engine has counters but no ETB-other trigger, no
  intervening-if, and does not apply vigilance to attacking.
- Hulkling's own entering does not trigger; but if another creature enters simultaneously
  it does.
- A creature entering with 0 or negative power/toughness (from an entry replacement) is
  not greater; if it enters with 0 toughness it dies as a state-based action, but the
  comparison happens on entry (LKI retained if it dies before resolution).
- Counters are +1/+1 and remain; they are not removed at end of turn.
- A copy of Hulkling is legendary and triggers its own ability independently (each copy
  has its own triggers and counters; the legend rule may then remove one).

### Shared primitives needed

- **Existing to reuse:** mana payment, `cardHasKeyword` (Vigilance), `getEffectiveCreaturePower`
  (counters only), combat, the single `counters` field for +1/+1.
- **Missing:**
  - A **shared ETB-other trigger** pipeline for both seats (the bot has none; the human
    path is ad hoc).
  - **Intervening-if** conditions evaluated at trigger and at resolution, with current
    and last-known characteristics.
  - A **characteristics/P-T evaluation** function that includes counters, continuous
    modifiers, pumps, anthems and CDAs, and handles `*`.
  - **Simultaneous-entry trigger ordering** chosen by the controller.
  - **Vigilance** enforcement in the shared combat engine (attacking does not tap).
  - A **typed +1/+1 counter** application shared by both seats.
  - The bot needs battlefield-entry detection for creatures it casts and for tokens.

---

## Cross-cutting gaps observed in this slice

The following primitives are required by multiple cards above and are all missing; they
should be built once in the shared rules layer, not per card or per seat:

1. **Real stack + priority** (Sanguine Spy, Spider-Punk, Appa, Baffling End, Heroic
   Sacrifice) — there is no stack in either seat today.
2. **Typed counters** (+1/+1, -1/-1, and "all counters" moves) rather than one numeric
   field (Mindful Biomancer, Spider-Punk, Heroic Sacrifice, Hulkling, Terisiare's
   Devastation).
3. **Continuous P/T layer with durations** (pump, -N/-N, anthems) (Mindful Biomancer,
   Terisiare's Devastation, Hulkling).
4. **Triggered-ability engine with intervening-if and delayed triggers**, shared by both
   seats (Sanguine Spy, Mindful Biomancer, Appa, Baffling End, Heroic Sacrifice,
   Hulkling).
5. **Targeting engine** supporting multiple/any-number/up-to-one targets, opponent
   restrictions, mana-value and type restrictions, checked at selection and resolution
   (Appa, Baffling End, Heroic Sacrifice).
6. **Damage pipeline with prevention and replacement/redirection hooks**
   (Spider-Punk, Heroic Sacrifice).
7. **Global continuous rules** ("can't be countered", "damage can't be prevented") that
   both seats consult (Spider-Punk).
8. **Alternative-cost casting, cast origin tracking and exile-as-castable-zone**
   (Appa airbend).
9. **Generalized token definitions** (Powerstone, 3/3 Dinosaur, 1/1 Ally, arbitrary
   P/T/type/keyword) (Sanguine Spy? no; Appa, Terisiare's Devastation, Baffling End).
10. **Restricted mana** ("can't be spent to cast a nonartifact spell") (Terisiare's
    Devastation).
11. **Sacrifice-as-cost** and a real graveyard/mana-value model for both seats
    (Sanguine Spy).
12. **Per-permanent per-turn activation limits** (Mindful Biomancer).
13. **Entry choices** (riot) and **continuous ability granting** by subtype (Spider-Punk).
14. **Combat keywords** enforced centrally: flying, vigilance, menace, trample,
    lifelink (Borderland Minotaur, Barbtooth Wurm, Sanguine Spy, Spider-Punk, Appa,
    Baffling End, Hulkling).
