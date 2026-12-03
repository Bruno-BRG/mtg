# Batch 8 — Slice 04 audit (data rows 731–740)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 731–740 excluding
  the header (batch 8, slice 4). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, rarity, set and keywords were read from that table by `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 731 | Simic Growth Chamber | `212d97c5-c144-483b-b42e-00623477e928` | DSC 298, uncommon |
| 732 | Spurnmage Advocate | `9c014b89-895c-432f-94f5-cda2dfac57e4` | CMD 33, uncommon |
| 733 | Bog Humbugs | `8527dc1a-57f9-4328-98d3-a83874069b8b` | HHO 18, mythic |
| 734 | Slaughter Drone | `275b1185-49aa-45ae-8e2d-12aa469a7d77` | OGW 79, common |
| 735 | Plague Stinger | `aae856bc-f65f-42ba-9344-1a30b356c041` | SOM 75, common |
| 736 | Tumble Magnet | `74baa632-d046-401a-9172-1ab6284240bc` | 2XM 304, common |
| 737 | Verrak, Warped Sengir | `8ca7f49a-ab5a-49de-b07b-96c803daaf7d` | DMC 16, rare |
| 738 | Curator of Mysteries | `98b959ad-8920-4b28-a954-f733bf36bde8` | AFC 81, rare |
| 739 | Specter of the Fens | `73e3cfbc-7177-4bbc-89c4-560c9c2f97db` | STX 87, common |
| 740 | Unexpected Results | `65e10a22-6070-48d7-99ab-45f770f16fd1` | GTC 203, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors and `{C}` (as
    `colored.C`); `canPayMana`/`spendMana`/`trySpendMana` spend colorless `{C}` first
    for generic and require `pool.C` for a `{C}` pip. Hybrid and phyrexian are handled.
    This covers static mana costs but **not** arbitrary activated-ability costs.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Deathtouch, Lifelink,
    Infect, Devoid are detectable as strings). It does not enforce them.
  - `getEffectiveCreaturePower(card, counters)` adds a single numeric `counters` field.
    There is no typed counter store, so +1/+1, -1/-1, charge and poison cannot coexist
    on one object without ambiguity.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` exist; `entersTappedInfo` is a text
    heuristic, not a replacement-effect pipeline.
  - `parsePhaseTriggers` (upkeep/end; draw/life/scry/etc. only) and `parseCardEffects`
    (text tagger, not a resolver). `getTargetingSpec` is destroy/exile/bounce/damage to
    permanents only; no graveyard targets, no player targets, no "attacking" filter.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`,
  `trigger-stack`. `trigger-stack` models APNAP ordering of pending triggers but not
  targeting, intervening-if rechecks or copies.
- Table layer `resources/js/pages/Tables/Show.tsx` — zones, `applyEffectsBatch`,
  `ScryModal` (reorder only), `LibrarySearchModal`, a combat resolver that reads
  `lifelink`/deathtouch textually. Counters are one numeric field per permanent reused
  as loyalty/+1/+1. There is a `poison` seat stat and 10-poison loss in
  `botEngine.ts` (`opp.poison >= 10`). No typed counters, no -1/-1 counters, no
  replacement-effect layer, no stack copy object, no "activated ability" event bus,
  no discard/cycling event, no cast-during-resolution path.
- `resources/js/lib/botEngine.ts` — per-opponent zones, colored pool, narrow custom
  events, no keywords enforcement beyond heuristics, no cycling, no charge counters.

---

## 731. Simic Growth Chamber

- **scryfall_id:** `212d97c5-c144-483b-b42e-00623477e928`
- **Cost / CMC:** none / 0
- **Type line:** Land (nonbasic; no basic land types)
- **Colors / identity:** colorless / `G,U`
- **Oracle text:**

> This land enters tapped.
> When this land enters, return a land you control to its owner's hand.
> {T}: Add {G}{U}.

### Abilities, triggers, statics and choices

1. **"This land enters tapped" — replacement effect, not a trigger (CR 614).** It is
   applied as the permanent enters, before any enters-the-battlefield trigger is put
   on the stack. It applies from every entry path (played as a land drop, put from
   hand/library/graveyard/exile, cast via an effect). Another "enters untapped"
   effect creates a replacement dependency resolved by timestamp/order; the engine
   must not simply hard-code "land from this name is tapped."
2. **Enters trigger — mandatory, targeted (CR 603.2, 603.6).** "When this land enters,
   return a land you control to its owner's hand." The controller must choose one
   **target land they control** as the trigger is put on the stack. It is not optional
   and not a "may."
3. **It may target itself.** The Chamber is itself "a land you control," so when the
   controller has no other land it must target the Chamber itself, and on resolution
   the Chamber returns to its owner's hand (it was already on the battlefield). This
   must be allowed, not rejected as a self-reference.
4. **Ownership vs control (CR 400.3).** The land goes to its **owner's** hand, which may
   differ from the controller if the land was stolen. A token land is not returned:
   it leaves the battlefield and ceases to exist as a state-based action.
5. **Target legality is checked on resolution.** If the target is no longer "a land you
   control" (lost control, stopped being a land, left the battlefield), the trigger
   does nothing. If the target is legal, the return is a battlefield→hand zone change
   (fires leaves-the-battlefield triggers, not "dies"). No replacement of the return
   is specified by this card, but a general "if a permanent would be returned to hand"
   replacement must be able to intercept it.
6. **Mana ability `{T}: Add {G}{U}` (CR 605).** A mana ability: it does not use the
   stack, cannot be responded to, and resolves immediately. It produces **two mana at
   once** (one green and one blue) in a single activation; it is not "add one of."
   Requires the land to be untapped. Lands have no summoning sickness, so it is usable
   the turn it enters — except that this land enters tapped, so it needs an untap
   first.
7. **Both colors are added.** If only green or only blue is needed, the other is still
   added and floats until the step/phase ends. Effects that replace or add to mana
   production must apply to both symbols. `restricted-mana` and unused-mana emptying
   must handle two outputs from one activation.
8. **No other choices.** No X, no modes, no optional costs, no alternative costs.

### Edge cases

- Only land in play: must bounce itself; net effect is the land returns to hand.
- Target bounced in response (e.g., another bounce): the trigger fizzles; nothing else.
- Target is a token land: it ceases to exist, not "returned to hand."
- Control of the target changes before resolution: target becomes illegal (the
  description includes "you control"), trigger fizzles.
- Stolen permanent: returns to owner, not controller.
- Entering via "put onto the battlefield" during another resolution: the enters
  trigger waits and is put on the stack after the current spell/ability finishes.
- Two Chambers entering simultaneously (e.g., a mass reanimation): each triggers; the
  controller orders their own triggers; each can target any legal land, including each
  other or themselves.
- Tapping for `{G}{U}` then the land is bounced: mana already produced stays in pool.
- The land's own enters-tapped replacement must run before the trigger; an effect that
  untaps it (Amulet of Vigor) creates a triggered untap that resolves after it entered.
- Color identity is `G,U` for deck legality only; the card is colorless on the stack
  and battlefield (a land with no colored mana cost).

### Shared primitives needed

- **[partial]** enters-tapped handling exists as `entersTappedInfo` text matching;
  needs a real entry replacement pipeline so it composes with "enters untapped."
- **[new]** targeted enters-the-battlefield trigger with a "you control" target filter
  and a resolution legality gate.
- **[new]** bounce-to-owner's-hand effect shared by H and B, with token-ceases-to-exist
  and owner-vs-controller resolution.
- **[partial]** mana abilities exist for a few fixed sources; needs a general
  two-symbol, single-activation mana ability (`{G}{U}`) whose output feeds the same
  pool for both seats and empties at phase end.

---

## 732. Spurnmage Advocate

- **scryfall_id:** `9c014b89-895c-432f-94f5-cda2dfac57e4`
- **Cost / CMC:** `{W}` / 1
- **Type line:** Creature — Human Nomad
- **Colors / identity:** white / `W`
- **P/T:** 1/1
- **Oracle text:**

> {T}: Return two target cards from an opponent's graveyard to their hand. Destroy target attacking creature.

### Abilities, triggers, statics and choices

1. **Activated ability, not a mana ability.** It uses the stack and resolves last-in,
   first-out. It can be activated any time its controller has priority, on any turn
   (instant speed), not only at sorcery timing.
2. **Cost is `{T}` only.** No mana. Because it is a creature's `{T}` ability, it cannot
   be activated unless the Advocate has been under its controller's control
   continuously since that player's most recent turn began, or has haste (CR 302.6).
   Being untapped is required.
3. **Three targets, chosen at activation (CR 601.2c / 115).**
   - Two target **cards in a single opponent's graveyard**. The phrase "an opponent's
     graveyard" denotes one opponent's graveyard: both cards must be in the same
     opponent's graveyard. They cannot be split across two opponents, and cannot come
     from the controller's own graveyard.
   - One target **attacking creature** — any attacking creature, including one the
     Advocate's controller attacked with, an opponent's attacker, or a third player's
     attacker.
   - The two graveyard cards must be distinct objects.
4. **Activation legality.** The ability cannot be activated unless (a) the Advocate is
   untapped and not summoning-sick, (b) a single opponent's graveyard contains at least
   two cards, and (c) there is at least one attacking creature. The controller chooses
   all three targets; they may be different objects and are independent.
5. **All-or-nothing resolution (CR 608.2b).** If **any** of the three targets is
   illegal when the ability would resolve, the whole ability fails to resolve: no cards
   are returned and no creature is destroyed. The tap cost is still paid.
6. **Return to hand.** The two cards are put into **their owner's** hand, which is the
   opponent whose graveyard they were in (cards in a graveyard are owned by that
   player). This is not a draw; it triggers nothing related to drawing. Moving cards
   out of the graveyard can trigger "leaves your graveyard"/"is put into a hand"
   abilities and changes graveyard counts immediately.
7. **Destroy, not sacrifice.** "Destroy target attacking creature" destroys (CR 701.7).
   Regeneration replaces the destruction; indestructible prevents it. It is not a
   sacrifice and ignores "can't be sacrificed." Destroying the creature may trigger
   dies/leaves-the-battlefield abilities. The creature need not be dealt damage and
   toughness is irrelevant.
8. **Timing/combat interaction.** The target must still be attacking on resolution. If
   the creature left combat (removed from combat, phase ended, died, or was bounced)
   it is illegal. Tapping or otherwise removing it from combat in response makes the
   whole ability fizzle.
9. **Multiple activations.** Any number of times per turn if it can be untapped and the
   costs/targets are legal each time.

### Edge cases

- Opponent's graveyard has exactly two cards and one is exiled in response: the ability
  fizzles entirely, so the attacking creature is **not** destroyed.
- The attacking creature is destroyed in response: the ability fizzles, and the two
  graveyard cards are **not** returned.
- The attacking creature stops attacking (e.g., combat phase ends before resolution):
  target illegal → full fizzle.
- The target creature gains indestructible/regeneration shield: destruction is
  replaced/prevented; the two graveyard cards are still returned (targets were legal
  and the ability resolved).
- The two graveyard cards are owned by the graveyard's player; returning them can make
  that player's hand exceed seven only at cleanup.
- The Advocate is tapped in response: the cost was already paid; the ability still
  resolves.
- The Advocate is destroyed in response: the ability still resolves; it does not depend
  on the source being present.
- The Advocate itself attacks (it can), then a second one activates: the target may be
  any attacker, including the Advocate.
- An opponent has zero or one card in their graveyard, even if another opponent has
  many: cannot activate.
- Copies of this ability (e.g., from an effect that copies activated abilities) are not
  activated, so no `{T}` is paid for the copy; targets may be reselected.
- If a returned card is a token? Tokens are not cards and cannot be in a graveyard
  (they cease to exist), so token cards cannot be targeted; the target filter is
  "card."

### Shared primitives needed

- **[new]** activated ability with a `{T}` cost, a summoning-sickness gate, and a
  three-target declaration resolved through the stack.
- **[new]** graveyard targeting (cards in a specific opponent's graveyard) with a
  same-graveyard constraint and a "return to owner's hand" effect.
- **[new]** "target attacking creature" targeting filter plus destroy-with-
  regeneration/indestructible handling.
- **[new]** all-targets-legal resolution gate (fizzle if any target illegal).
- **[partial]** a stack exists (`trigger-stack`) but not for activated abilities with
  multiple targets; enemy-graveyard zone state exists in the table layer but has no
  targeting/filtering API.

---

## 733. Bog Humbugs

- **scryfall_id:** `8527dc1a-57f9-4328-98d3-a83874069b8b`
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Insect
- **Colors / identity:** black / `B`
- **P/T:** 1/1
- **Keywords:** Flying
- **Oracle text:**

> Flying
> Whenever Bog Humbugs deals combat damage, hum that many notes of a festive song. If you can, put a +1/+1 counter on Bog Humbugs.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** It can be blocked only by creatures with flying or reach, and
   only creatures with flying or reach can be declared as its blockers. It may attack
   a player or a planeswalker/battle as normal. Damage assignment and evasion must be
   rules-enforced, not heuristic.
2. **Combat-damage trigger (CR 510, 603.2).** "Whenever Bog Humbugs deals combat
   damage" triggers once per **combat damage event** in which it deals at least 1
   damage, regardless of how many recipients receive that damage (trample or multiple
   blockers still produce one trigger per damage step). If its power is 0 (e.g., a
   -1/-1 counter reduces it to 0), it deals no damage and does not trigger.
3. **First/double strike.** With first strike or double strike it has two separate
   combat damage steps; a damage event in each step triggers separately, so two
   counters across the turn. A single damage step deals damage to multiple objects
   simultaneously but is one "deals combat damage" event.
4. **"Hum that many notes of a festive song" — silver-bordered flavor action.** This is
   a physical action with **no rules meaning**; it does not use the stack, is not a
   cost, and cannot be countered or responded to. The number of notes equals the
   damage dealt. A digital implementation cannot verify humming; it must be treated as
   flavor (optionally surfaced as a UI/acknowledgment prompt) and must **not** gate the
   mechanical effect on it.
5. **"If you can, put a +1/+1 counter on Bog Humbugs."** The mechanical effect of the
   trigger: put one +1/+1 counter on the source (CR 608). "If you can" is a
   self-referential conditional; since nothing prevents placing a +1/+1 counter, the
   counter is applied whenever the trigger resolves. If a replacement effect prevents
   +1/+1 counters, nothing happens (no counter, no infinite loop). If Bog Humbugs has
   left the battlefield by resolution, the effect does nothing (the permanent is gone).
6. **The trigger is mandatory.** No "may." The counter is one per trigger, not one per
   point of damage; damage amount only affects the (flavor) humming count.
7. **Counter replacement/last-known information.** The counter goes on the same object
   that dealt damage. If that object changed zones, it is a new object and the original
   cannot receive counters; the trigger resolves doing nothing.

### Edge cases

- Deals combat damage to a player and a planeswalker simultaneously (trample/assign):
  one trigger, one counter.
- Deals 0 damage (power reduced to 0 by -1/-1 counters or an effect): no trigger.
- First strike damage then regular damage (double strike): two triggers, two counters.
- Bog Humbugs dies during the same combat (e.g., blocked by a larger creature) after
  dealing damage: the trigger is already on the stack and still resolves. The counter
  instruction points at a dead object, so nothing happens.
- Damage is prevented (e.g., fog/prevention shield): no damage dealt → no trigger.
- Damage is dealt as -1/-1 counters or poison counters to the recipient: the source
  still "deals combat damage," so it triggers normally.
- The counter is placed after damage; it does not retroactively increase that damage.
- If a replacement effect (e.g., Hardened Scales-style) modifies the counter, apply the
  replacement; the card itself only asks for "a +1/+1 counter."
- The "hum" must not be modeled as a required player action that can fail.
- In a normal (non-silver-bordered) game this card is not legal; support is nonetheless
  requested because the catalog includes it. No special legality should be invented
  beyond the printing.

### Shared primitives needed

- **[partial]** flying exists textually and in bot heuristics; needs rules-level
  evasion (flying/reach) in the shared combat resolver.
- **[new]** combat-damage trigger event with per-damage-step grouping and a
  source-object identity that survives to resolution.
- **[new]** typed +1/+1 counter placement on the source (the numeric `counters` field
  cannot distinguish counter types, which matters once -1/-1 and charge counters are in
  play).
- **[new]** explicit "flavor action" no-op handling so un-card text never blocks the
  mechanical effect.

---

## 734. Slaughter Drone

- **scryfall_id:** `275b1185-49aa-45ae-8e2d-12aa469a7d77`
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Eldrazi Drone
- **Colors / identity:** colorless / `B`
- **P/T:** 2/2
- **Keywords:** Devoid
- **Oracle text:**

> Devoid (This card has no color.)
> {C}: This creature gains deathtouch until end of turn. (Any amount of damage it deals to a creature is enough to destroy it. {C} represents colorless mana.)

### Abilities, triggers, statics and choices

1. **Devoid is a characteristic-defining ability (CR 702.118, 604.3).** Slaughter Drone
   is **colorless in every zone** — hand, stack, battlefield, graveyard, exile. The
   `{B}` in its mana cost does **not** make it black. It cannot be targeted by "target
   black creature," is unaffected by "protection from black," does not count as black
   for color-matters effects, and is a legal target for "target colorless creature."
   Its color identity is `B` for deck construction only; the engine must not treat
   color identity as in-game color.
2. **The mana cost still requires `{B}`.** Devoid changes color, not cost. Casting it
   costs `{1}` generic + one black mana. It can be cast only if black mana is
   available.
3. **`{C}` in an activation cost means colorless mana specifically (CR 107.4c).** It
   cannot be paid with generic mana or with colored mana. The engine's pool already
   tracks a `C` component; the activation must debit `pool.C`, not generic. A source
   that produces only colored mana cannot pay this cost.
4. **Activated ability `{C}: gains deathtouch until end of turn`.**
   - It is an activated ability, **not** a mana ability: it uses the stack and can be
     responded to. It can be activated any time the controller has priority, on any
     turn, as many times as the cost can be paid.
   - There is **no `{T}`** in the cost, so it may be activated while tapped, and it is
     unaffected by summoning sickness.
   - On resolution it grants the deathtouch ability to the source (layer 6,
     ability-adding) with duration "until end of turn."
   - Multiple activations are legal and redundant; no stacking benefit.
5. **Deathtouch effect (CR 702.2).** Any nonzero damage this creature deals to a
   creature is lethal, regardless of the creature's toughness. It applies to combat
   damage and to noncombat damage (fight, bite, "deals damage equal to"). It does not
   change damage to players/planeswalkers. Damage assignment with multiple blockers
   only needs 1 damage per blocker to be lethal; with trample (none here) the
   remaining can trample — but deathtouch plus trample is not on this card.
6. **Duration/identity.** "Until end of turn" is removed during cleanup. If the
   creature leaves and returns it is a new object without the granted ability. If the
   ability is removed (e.g., lose-all-abilities), deathtouch is lost. If it somehow
   gains deathtouch again, the effects coexist redundantly.
7. **Eldrazi Drone subtype.** Creature type Eldrazi/Drone matters to tribal/type
   effects; it does not imply any color or special rule.
8. **No other choices.** No targets, no modes.

### Edge cases

- Devoid card is not black even though `{B}` is in the cost; verify color filters and
  protections use in-game color, not color identity.
- `{C}` activation with only `{B}`/generic mana available: illegal.
- `{C}` activation with generic+colored floating: the generic pool cannot substitute
  for `{C}`; only actual colorless mana does.
- Activate twice in one turn: legal, still just deathtouch.
- Activate, then the Drone is blocked by a 10/10: 1 damage (or 2) is lethal; the 10/10
  dies from deathtouch damage (assuming no indestructible/prevention).
- Deathtouch damage to a player does nothing extra (player loses life normally).
- Deathtouch + damage prevention: if all damage is prevented, no lethal damage.
- Activate during combat after blockers are declared: legal (instant speed) and
  affects damage in that same step if the step has not ended.
- Activate, then the Drone is destroyed in response: ability still resolves, but the
  permanent is gone so the grant has no object.
- The granted ability ends at cleanup even if the Drone is tapped/attacking.
- If an effect makes the Drone black (e.g., an aura setting its color), the actual
  rule interaction depends on layers and whether the effect is a CDA; devoid's CDA
  still applies unless a later effect sets color. Do not hard-code colorless beyond
  the CDA.

### Shared primitives needed

- **[partial]** `{C}` parsing/payment exists in `parseManaCostDetailed`/`trySpendMana`;
  needs a general activated-ability cost parser so an ability cost `{C}` uses the same
  reso level as a card cost.
- **[new]** color characteristics separated from color identity; the card must read as
  colorless in all zones despite a colored mana cost.
- **[new]** activated ability on the stack with an ability-granting continuous effect
  and "until end of turn" duration tracking in layer 6.
- **[new]** rules-level deathtouch in the shared damage resolver for both seats, not a
  text heuristic.

---

## 735. Plague Stinger

- **scryfall_id:** `aae856bc-f65f-42ba-9344-1a30b356c041`
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Phyrexian Insect Horror
- **Colors / identity:** black / `B`
- **P/T:** 1/1
- **Keywords:** Flying, Infect
- **Oracle text:**

> Flying
> Infect (This creature deals damage to creatures in the form of -1/-1 counters and to players in the form of poison counters.)

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Evasion; only flying/reach can block it and it can't be
   blocked by non-flying non-reach. Applies to attack and block legality in the shared
   combat resolver.
2. **Infect is a static replacement effect on damage (CR 702.90).** Damage this
   creature would deal is modified:
   - **To a creature:** the damage is dealt in the form of that many **-1/-1
     counters** instead of marked damage. The counters are permanent and reduce the
     creature's toughness; a creature with toughness ≤ 0 is put into its owner's
     graveyard as a state-based action. The damage is still "damage dealt" for
     triggers and lifelink, but the damage is not marked on the creature.
   - **To a player:** the player gets that many **poison counters** instead of losing
     life. Poison counters are separate from life and are not removed by normal
     means; a player with 10 or more poison counters loses the game as a state-based
     action. Life total is unchanged.
   - **To a planeswalker or battle:** damage is dealt normally (loyalty/defense
     counters); infect does not replace damage to noncreature, nonplayer permanents.
3. **Damage prevention happens first.** If damage is prevented (fog, prevention
   shield), no counters are created. If only part is prevented, the remainder becomes
   that many counters.
4. **Infect does not affect the amount of damage.** Only its form. A 1/1 with infect
   deals 1 (as one -1/-1 counter to a creature, or one poison counter to a player).
5. **Lifelink interaction (none on this card).** If a creature with infect and lifelink
   deals damage, its controller still gains life equal to the damage dealt (the damage
   is dealt, just represented as counters); it is not "prevented." This must hold once
   lifelink is rules-enforced.
6. **Poison accumulation.** Multiple infect sources stack poison counters; the 10+
   threshold ends the game. Poison counters persist across turns and are not removed at
   cleanup. This slice's existing seat state already has a poison counter and 10-loss
   in `botEngine.ts`; the human seat also has a `poison` state in the table layer.
7. **-1/-1 counters coexist with +1/+1 (CR 122.3).** If a creature receives both,
   they annihilate pairwise as a state-based action. The current single numeric
   `counters` field cannot represent both; a typed counter store is required.
8. **No choices.** No targets, no modes, no optional costs.

### Edge cases

- Infect damage to a player: no life loss; do not run lifelink/heal from it unless the
  source also has lifelink; "opponent loses life" triggers do not fire.
- Infect creature blocks/attacks a creature: the creature gets -1/-1 counters even if
  it survives; toughness reduction is permanent for the game.
- Double strike/first strike infect: separate damage steps each add counters.
- Trample + infect (not on this card): assign 1 damage as a -1/-1 counter per blocker as
  lethal, rest to player as poison.
- Deathtouch + infect (not on this card): 1 damage is lethal and becomes one -1/-1
  counter; to a player it is one poison counter plus lethal irrelevant.
- Damage to a planeswalker: normal loyalty loss, not poison/-1/-1.
- Damage to a battle: normal defense counters.
- Prevention: no counters created.
- The 10-poison check is a state-based action after each event; it can end the game in
  the middle of combat.
- A player at 1 life takes infect damage: life unchanged, poison added; they survive if
  poison < 10.
- -1/-1 counters from infect reduce toughness; a 0-toughness creature dies before
  further damage/triggers resolve in the correct SBA loop.
- The `keywords` column already stores `Flying,Infect`; do not rely on the reminder
  text only.

### Shared primitives needed

- **[partial]** poison counters and 10-loss exist per seat; must be unified so H and B
  use the same poison model and SBA loop.
- **[new]** typed counters with -1/-1 and +1/+1 annihilation; replace the single
  numeric `counters` field.
- **[new]** damage-form replacement (infect/wither) applied inside the shared damage
  resolver before life/poison/counter assignment.
- **[new]** state-based-action loop for toughness ≤ 0 and 10+ poison.
- **[partial]** flying detection exists; needs rules-level evasion in the common
  combat resolver.

---

## 736. Tumble Magnet

- **scryfall_id:** `74baa632-d046-401a-9172-1ab6284240bc`
- **Cost / CMC:** `{3}` / 3
- **Type line:** Artifact
- **Colors / identity:** colorless / colorless
- **Oracle text:**

> This artifact enters with three charge counters on it.
> {T}, Remove a charge counter from this artifact: Tap target artifact or creature.

### Abilities, triggers, statics and choices

1. **"Enters with three charge counters" — replacement effect (CR 614.1c).** It is not a
   trigger. The counters are placed as the artifact enters, in every entry path
   (cast, put onto the battlefield, token copy). Other enters-with-counter replacements
   (counter doubling, "enters with an additional") compose. If the artifact would enter
   and the replacement can't apply (e.g., it enters face down? not applicable), handle
   normally. A token or copy of Tumble Magnet that has this ability enters with three
   charge counters.
2. **Charge counters are a named counter type (CR 122.1).** They must be stored
   separately from +1/+1, -1/-1, loyalty and poison. The current single numeric
   `counters` field would conflate them; a typed counter store is required.
3. **Activated ability `{T}, Remove a charge counter: Tap target artifact or
   creature.`**
   - It is an activated ability, **not** a mana ability: it uses the stack and can be
     responded to. Instant speed, any turn, whenever the controller has priority.
   - Costs paid at activation: tap Tumble Magnet (it must be untapped) **and** remove
     one charge counter from it. If it has zero charge counters after the removal
     cannot be paid, so the ability is illegal. Both costs are paid even if the
     ability later fizzles or is countered.
   - Artifacts do not have summoning sickness, so the `{T}` is usable the turn it
     enters. (If it is also a creature via animation, summoning sickness still does not
     restrict a non-`{T}` cost, but the `{T}` cost would be restricted until the
     creature has been controlled since the turn began or has haste; model the
     creature case correctly.)
   - Target: **any artifact or creature**, controlled by any player. It can target an
     already-tapped permanent (legal; it just remains tapped), a noncreature artifact,
     or Tumble Magnet itself.
4. **Resolution.** On resolution, tap the target (CR 701.26). Tapping an already-tapped
   permanent is a no-op but legal. Tapping an attacking or blocking creature does not
   remove it from combat. Tapping a creature prevents future `{T}` costs but does not
   affect static abilities or triggered abilities.
5. **Target legality (CR 608.2b).** If the target is no longer an artifact or creature
   at resolution (e.g., it was destroyed, exiled, or stopped being a creature), the
   ability fails to resolve: nothing is tapped. The counter and tap costs are still
   paid.
6. **Source leaving.** If Tumble Magnet leaves the battlefield before resolution, the
   ability still resolves and taps the target; it does not need its source.
7. **Multiple activations.** Once per charge counter, up to three times (fewer if
   counters are removed by other effects). Tapping it and untapping it again does not
   restore counters.

### Edge cases

- Zero charge counters: cannot activate.
- Tap cost paid, then the target becomes illegal: ability fizzles; counter still spent.
- Target already tapped: legal, no additional effect.
- Target is Tumble Magnet itself: it is tapped by the cost already, so the effect is a
  no-op; still legal.
- Target is a noncreature artifact: legal (any artifact).
- Target is a creature with summoning sickness: tapping it is legal; it can still
  attack if it has haste etc.; tapping does not prevent attacking on a later turn.
- Target is an attacking creature: tapping it does not remove it from combat and does
  not change its damage.
- Counter-doubling replacement on entry: enters with six counters, usable six times.
- Removing counters by another effect reduces the number of activations.
- If an effect makes Tumble Magnet a creature, the `{T}` ability is subject to
  summoning sickness; an already-tapped animated Tumble Magnet cannot pay `{T}`.
- The ability can be activated with the artifact tapped? No — `{T}` requires untapped.
- The counter removal is a cost, not an effect; it cannot be responded to and happens
  before resolution.

### Shared primitives needed

- **[new]** enters-with-N-counters replacement effect, composed with other counter
  replacements.
- **[new]** typed named counters (charge) in a per-permanent counter store.
- **[new]** general activated ability with a compound cost (`{T}` + remove a typed
  counter) and stack resolution.
- **[new]** tap-target effect shared by both seats, including already-tapped targets,
  any controller, and noncreature artifacts.
- **[partial]** tap/summoning-sickness helpers exist; need to apply them to activated
  costs generally.

---

## 737. Verrak, Warped Sengir

- **scryfall_id:** `8ca7f49a-ab5a-49de-b07b-96c803daaf7d`
- **Cost / CMC:** `{1}{W}{B}` / 3
- **Type line:** Legendary Creature — Vampire
- **Colors / identity:** black, white / `B,W`
- **P/T:** 2/2
- **Keywords:** Flying, Deathtouch, Lifelink
- **Oracle text:**

> Flying, deathtouch, lifelink
> Whenever you activate an ability that isn't a mana ability, if life was paid to activate it, you may pay that much life again. If you do, copy that ability. You may choose new targets for the copy.

### Abilities, triggers, statics and choices

1. **Static keywords.** Flying (evasion), deathtouch (any nonzero damage to a creature
   is lethal), lifelink (damage dealt causes its controller to gain that much life
   simultaneously). All three must be rules-enforced, and deathtouch + lifelink
   combine: 2 damage is lethal to a creature and gains 2 life. Legendary: the legend
   rule is a state-based action; only one Verrak under a player's control.
2. **Trigger event: "Whenever you activate an ability."** The trigger fires when the
   controller of Verrak activates an ability. "You" is Verrak's controller; an ability
   activated by another player does not trigger. The trigger is put on the stack **after**
   the activated ability is put on the stack, so it resolves **before** that ability
   (it sits above it).
3. **Exclusion: mana abilities.** Abilities that are mana abilities (CR 605: no target,
   could add mana, not a loyalty ability) do not trigger, even if life was paid. This
   includes mana abilities with a life component.
4. **Intervening-if: "if life was paid to activate it" (CR 603.4).** The trigger
   condition includes whether life was paid as part of the activation cost. If no life
   was paid, the ability does not trigger at all (and would do nothing if it somehow
   did). "That much life" is the total amount of life actually paid to activate the
   original ability, including any life paid via an X or a per-object cost, and after
   any payment-modifying replacement effects.
   - Life paid as an **additional cost of a spell** is not an activated ability cost and
     does not satisfy this.
   - Life paid for a **loyalty** ability? Loyalty costs are not life; no trigger.
   - Life paid for something else during the same turn is irrelevant; only the
     activation's own cost counts.
5. **Optional payment on resolution: "you may pay that much life again."** This is an
   optional additional cost of the triggered ability's resolution, not of putting it on
   the stack. The player may decline. Paying life is not damage and cannot be prevented
   or redirected; a player may pay life down to 1 (paying to 0 or below causes a
   state-based loss). A player who cannot or chooses not to pay gets no copy.
6. **Copy the ability (CR 707.10).** If the player pays, the triggered ability creates a
   **copy of the activated ability** and puts it on the stack. Key properties:
   - A copy of an ability is **not activated** (and not cast); its costs are not paid.
   - Its controller is the player who controls the trigger (Verrak's controller).
   - The copy has the same source (the original ability's source) and the same modes,
     X value, and choices, except targets may be changed.
   - "You may choose new targets for the copy": each target of the copy may be changed
     to any legal target, or left the same. New targets are chosen as the copy is put
     on the stack.
   - Because the copy is not activated, it does **not** trigger Verrak again (no
     infinite loop from copying itself), nor any other "whenever you activate" ability.
   - The copy resolves independently of the original. If the original is countered or
     its source leaves, the copy still resolves using normal rules (last-known
     information where needed).
7. **Ordering.** Original activated ability goes on the stack, then the trigger goes on
   top and resolves first; if the player pays, the copy goes on top of the original and
   resolves before it. So the copy resolves, then the original.
8. **Multiple Verraks.** Each Verrak triggers separately on the same activation; each
   can independently be paid for a copy, producing multiple copies. Each copy is
   separate.

### Edge cases

- Activating an ability with no life cost (e.g., a normal `{T}` ability): no trigger.
- Activating a mana ability with a life cost: no trigger (mana abilities excluded).
- Paying life as an additional cost of a spell: no trigger (not an activated ability).
- Two activations in one turn each with life: two separate triggers; each can be paid.
- Copying an ability that targets: new targets may be chosen, including targets that
  were not legal for the original? No — new targets must be legal for the copy at the
  time targets are chosen, using the normal target rules.
- Copying a modal ability: the mode is copied; targets may change.
- Copying an ability with X: the copy has the same X value (X is not re-chosen);
  targets may change.
- Copying an ability whose source has left the battlefield: the copy still resolves;
  effects that need the source use last-known information or do nothing per the
  effect.
- Paying life to copy when at 2 life: the player may pay 2 and drop to 0, losing the
  game as a state-based action (usually declined). Paying life is not "damage."
- The trigger's controller is Verrak's controller even if the activated ability's
  source is controlled by that player (they are the same player by the trigger's
  wording). If a player activates an ability while controlling Verrak, it triggers.
- If Verrak is not on the battlefield at the time of activation, no trigger; if it
  leaves before the trigger resolves, the trigger still resolves (source left, but a
  triggered ability on the stack resolves).
- If the original ability's life payment is replaced (e.g., "if you would pay life,
  pay twice as much"), "that much life" is the amount actually paid.
- Copying an activated ability with a `{T}` cost does not tap anything again (costs of
  copies are not paid).
- Lifelink/deathtouch/flying in combat: 2 damage is lethal and gains 2; flying evasion;
  deathtouch does not affect players.

### Shared primitives needed

- **[new]** global "activated ability" event with controller, source, cost breakdown
  and the actual life paid, feeding a triggered-ability queue.
- **[new]** ability-copy objects on the stack (not spell copies), with mode/X/source
  copying and target reselection, and no cost payment.
- **[new]** optional life-payment prompt at resolution shared by H and B, with correct
  state-based loss handling.
- **[new]** life-paid tracking through payment-modifying replacements.
- **[partial]** flying/deathtouch/lifelink are text/heuristics; need rules-level
  enforcement in the shared combat/damage resolver.
- **[partial]** `trigger-stack` orders triggers but does not support copies or
  intervening-if rechecks.

---

## 738. Curator of Mysteries

- **scryfall_id:** `98b959ad-8920-4b28-a954-f733bf36bde8`
- **Cost / CMC:** `{2}{U}{U}` / 4
- **Type line:** Creature — Sphinx
- **Colors / identity:** blue / `U`
- **P/T:** 4/4
- **Keywords:** Flying, Cycling
- **Oracle text:**

> Flying
> Whenever you cycle or discard another card, scry 1.
> Cycling {U} ({U}, Discard this card: Draw a card.)

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Evasion in the shared combat resolver.
2. **Cycling is an activated ability that functions from hand (CR 702.29).**
   - `Cycling {U}` means "{U}, Discard this card: Draw a card."
   - It can be activated only while the card is in its owner's hand, only by that
     card's owner (you can't cycle a card you don't own even if you control it in hand
     — in practice hands hold owned cards).
   - It is an activated ability, not a mana ability; it uses the stack and can be
     responded to. It can be activated any time the controller has priority, on any
     turn (instant speed), including during combat and on an opponent's turn.
   - Costs: pay `{U}` and discard this card. Discarding is a cost; it happens on
     activation, before resolution, and cannot be responded to or prevented. If the
     `{U}` can't be paid or the card isn't in hand, it can't be cycled.
   - On resolution: draw a card. If the card left the stack somehow (cycling ability
     countered), no draw, but the card is already discarded.
   - Cycling while Curator is on the battlefield is impossible (it is not in hand). A
     second copy in hand can be cycled.
3. **Triggered ability: "Whenever you cycle or discard another card, scry 1."**
   - The ability functions only while Curator of Mysteries is on the battlefield; it
     cannot trigger from the hand/graveyard.
   - "Another card" means a card other than the source permanent (the battlefield
     Curator). Cycling or discarding the source's own card is not "another card," but
     discarding a **different** Curator of Mysteries card (e.g., a second copy in hand)
     **is** "another card" relative to the battlefield one and triggers.
   - Triggers on two events: (a) you cycle a card (other than the source) — cycling a
     card discards it as a cost, so this is technically a discard too, but the ability
     triggers once, not twice; (b) you discard a card (other than the source) for any
     reason — as a cost (cycling, "discard a card: ..."), as an effect ("discard two
     cards"), or during cleanup.
   - "Whenever you ..." requires the discarding/cycling player to be the controller of
     Curator. Another player's discard does not trigger.
   - **Multiple cards discarded simultaneously:** each card discarded is an event that
     triggers this ability, so discarding two cards at once produces two triggers (two
     separate scry 1s), unless the source itself is one of them (then one fewer). The
     engine must group simultaneous discards per card for this trigger.
   - The trigger is mandatory ("Whenever"), not "may."
   - Scry 1 (CR 701.22): look at the top card of your library, then put it on top or on
     the bottom. Scry does not draw. Multiple scry 1 triggers resolve separately and in
     order; the controller resolves each fully before the next.
   - If the discard/cycle happens while Curator is not on the battlefield (e.g.,
     Curator was destroyed in response, or the discard is part of cleanup after it
     left), no trigger.
4. **Timing/stack.** For an activated ability with a discard cost (cycling or a
   "discard: effect" ability), the Curator trigger is put on the stack after the
   activated ability, so it resolves first. For a spell with discard as an additional
   cost, the trigger goes above the spell. For cleanup discard, the triggers are put on
   the stack after cleanup completes.
5. **No other choices** besides the scry decision (top/bottom) and the cycling
   activation.

### Edge cases

- Cycle Curator itself from hand while no Curator is on the battlefield: no scry from
  this card; the cycle draws one card.
- Cycle a different card while a Curator is on the battlefield: one trigger → scry 1,
  then the cycling ability resolves and draws.
- Discard two cards at once with a Curator on the battlefield: two triggers, two scry 1
  (each resolved separately).
- One of the discarded cards is the source Curator (e.g., it is somehow discarded while
  on the battlefield? impossible; if it is in hand it is not the battlefield source):
  the source's own card is not "another card."
- Discard during cleanup: triggers still fire; resolve them, then the turn proceeds.
- Curator is destroyed in response to the discard and before the trigger resolves: the
  trigger was already put on the stack when the discard happened and still resolves
  (source left, but triggered abilities resolve).
- Curator enters after a discard: no retroactive trigger.
- Multiple Curators: each triggers on the same discard, giving multiple scry 1.
- Cycling during an opponent's turn: legal (activated ability), and it can trigger
  Curator.
- Cycling is not a mana ability; an opponent may respond (e.g., counter the cycling
  ability).
- If the discard is replaced/prevented (e.g., "if you would discard, exile instead"),
  there is no discard event and no trigger.
- The scry happens even if the drawn card from cycling is the one being scried/ordered.

### Shared primitives needed

- **[new]** cycling: an activated ability that functions from hand, with a discard-this-
  card cost and a draw effect, usable at instant speed by both seats.
- **[new]** discard event bus (per card, with simultaneous-discard grouping and cause:
  cost/effect/cleanup) feeding triggers.
- **[new]** "another card" source-relative filter for discard/cycle triggers.
- **[partial]** scry exists (`ScryModal`, `applyEffectsBatch`, `parsePhaseTriggers`);
  needs to run as a triggered-ability resolution for both seats.
- **[partial]** flying detection exists; needs rules-level evasion.

---

## 739. Specter of the Fens

- **scryfall_id:** `73e3cfbc-7177-4bbc-89c4-560c9c2f97db`
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Specter
- **Colors / identity:** black / `B`
- **P/T:** 2/3
- **Keywords:** Flying
- **Oracle text:**

> Flying
> {5}{B}: Target opponent loses 2 life and you gain 2 life.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Evasion in the shared combat resolver.
2. **Activated ability `{5}{B}: Target opponent loses 2 life and you gain 2 life.`**
   - It is an activated ability, **not** a mana ability: it uses the stack, can be
     responded to, and can be activated any time the controller has priority, on any
     turn (instant speed).
   - Cost: `{5}` generic + `{B}` (one black), paid at activation. Six mana total. No
     `{T}`, so it can be activated while tapped and multiple times per turn as long as
     mana is available.
   - One target: **target opponent**. It cannot target the controller, a teammate (in
     team formats, unless "opponent"), or a player who is not an opponent. In a
     two-player game, the single opponent. In multiplayer, any one opponent.
   - Effect on resolution: that opponent loses 2 life (life loss, not damage), and the
     controller gains 2 life. Both happen as the ability resolves.
3. **Life loss is not damage (CR 118.2 / 701.20).** It cannot be prevented by damage
   prevention, does not involve a source dealing damage, does not trigger
   damage-related abilities, and is not affected by deathtouch/lifelink/infect. It
   triggers "whenever a player loses life" abilities and is affected by "can't lose
   life" / "your life total can't change" effects.
4. **Life gain is not damage.** The controller gains 2 life; this is separate from the
   opponent's loss. Effects that replace life gain apply. If the opponent's life loss is
   prevented or replaced, the controller still gains 2 (both halves are independent
   unless the ability fizzles for illegal targets).
5. **Target legality (CR 608.2b).** If the target opponent is no longer a legal target
   at resolution (e.g., they left the game), the ability fails to resolve and the
   controller does **not** gain 2 life. If the target is still legal, both effects
   happen even if the 2 life loss is prevented.
6. **Lethal interaction.** If the loss reduces the opponent to 0 or below, they lose the
   game as a state-based action; the controller still gains 2 life from the resolution
   (the gain happens as part of the same resolution). The gain does not save the
   opponent.
7. **Source leaving.** If Specter of the Fens leaves the battlefield after activation,
   the ability still resolves; it does not need the source.
8. **No other choices.** Single target only; no X, no modes.

### Edge cases

- Opponent has "can't lose life" (e.g., a "your life total can't change" effect): the
  2 life loss is prevented, but the controller still gains 2 life (target was legal).
- Opponent is at 1 life: loses 2 → -1, loses the game; controller gains 2.
- Opponent is at 2 life and an effect would prevent the controller's life gain: the
  opponent still loses 2 and loses the game; no life gain for the controller.
- Target opponent concedes/leaves before resolution: ability fizzles; no life gain.
- Life loss cannot be replaced by damage prevention; do not route it through the damage
  resolver.
- The controller is at 1 life and activates: the gain happens on resolution; if the
  opponent's loss somehow kills the controller first? It doesn't; the controller gains
  life. Order within one resolution is simultaneous enough that the controller does not
  lose from the opponent's loss.
- Multiple activations on the same opponent stack life loss; poison/other counters are
  unrelated.
- In a multiplayer game, "target opponent" chooses one opponent; it is not each
  opponent.
- If the ability is copied, the copy has the same target unless new targets are chosen;
  copies don't pay `{5}{B}`.
- If the target has protection from black? Protection applies to permanents/players
  from sources; a player can have protection (e.g., from an effect) that prevents being
  targeted by a black source. Specter is black; "target opponent" with protection from
  black would be an illegal target. Model target legality with protection if player
  protection effects exist.

### Shared primitives needed

- **[new]** activated ability with a mana cost and a player target, on the stack, with a
  resolution target-legality gate.
- **[new]** life-loss effect (distinct from damage) shared by both seats, with
  "can't lose life"/replacement handling and life-loss triggers.
- **[new]** life-gain effect coupled to the same resolution but independent of the
  loss's replacement.
- **[partial]** `{5}{B}` is parseable by `parseManaCostDetailed`; needs a general
  ability-cost path for both seats.
- **[partial]** flying detection exists; needs rules-level evasion.
- **[new]** player-target selection (opponents only) in the targeting API, which today
  only targets permanents.

---

## 740. Unexpected Results

- **scryfall_id:** `65e10a22-6070-48d7-99ab-45f770f16fd1`
- **Cost / CMC:** `{2}{G}{U}` / 4
- **Type line:** Sorcery
- **Colors / identity:** green, blue / `G,U`
- **Oracle text:**

> Shuffle your library, then reveal the top card. If it's a nonland card, you may cast it without paying its mana cost. If it's a land card, you may put it onto the battlefield and return Unexpected Results to its owner's hand.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Can be cast only during the controller's main phase,
   on their turn, with an empty stack (unless another effect grants flash). It goes on
   the stack, can be countered, and resolves once.
2. **Resolution step 1 — shuffle your library (CR 701.19).** Mandatory. The
   controller shuffles their own library. If the library is empty, the shuffle is a
   no-op but still attempted. If the library has a known top (from scry), the shuffle
   randomizes it. Shuffling is not drawing and triggers nothing related to draws.
3. **Resolution step 2 — reveal the top card.** If the library is empty, no card is
   revealed and the spell finishes resolving (no further effect). Revealing does not
   move the card; it stays on top unless a branch moves it.
4. **Nonland branch (a card that is not a land card): "you may cast it without paying
   its mana cost."**
   - Optional. If the controller declines, the revealed card remains on top of the
     library and Unexpected Results goes to the graveyard as normal.
   - If the controller accepts, the card is **cast during the resolution** of
     Unexpected Results. It is put on the stack above Unexpected Results and resolves
     after Unexpected Results finishes resolving.
   - "Without paying its mana cost" is an alternative cost of `{0}`: the mana cost is
     not paid, but additional costs (mandatory or optional) still apply, and X in the
     cost is 0 unless otherwise specified. Alternative costs are not combined with it.
   - Timing restrictions based on the card's type are ignored for a cast-during-
     resolution effect (so an instant/sorcery can be cast even outside its normal
     timing), but other restrictions (e.g., "cast only during combat," "can't cast
     spells this turn," no legal targets) still apply. If the card cannot legally be
     cast, the controller may decline instead.
   - If the revealed card is a permanent, the cast permanent spell resolves later and
     enters the battlefield normally, applying its own entry replacements.
   - The card is revealed; if cast, it becomes a spell and its owner/controller
     follows normal cast rules (targets chosen, modes chosen). If it has a "you may
     cast it only if ..." restriction, apply it.
   - After this, Unexpected Results goes to the graveyard (it is not returned).
5. **Land branch (a land card): "you may put it onto the battlefield and return
   Unexpected Results to its owner's hand."**
   - Optional and a single choice: if the controller puts the land onto the
     battlefield, *and* Unexpected Results is returned to its owner's hand. If the
     controller declines, the land remains on top of the library and Unexpected Results
     goes to the graveyard.
   - Putting a land onto the battlefield is **not** a land play: it does not count
     toward the one-land-per-turn limit and cannot be responded to (it happens during
     resolution). The land enters the battlefield, applying its own "enters tapped" and
     other entry replacement effects (it is not automatically tapped unless the land
     says so).
   - Returning Unexpected Results to its owner's hand is a stack→hand move during
     resolution; it does **not** go to the graveyard. "Owner's hand" matters if the
     spell was cast by a player who does not own it (e.g., via an effect allowing
     casting from another player's zone).
   - If Unexpected Results is a **copy** (not a card), the copy cannot be returned to
     a hand; a copy that leaves the stack ceases to exist, so it simply ceases to
     exist instead. The land is still put onto the battlefield if chosen? The copy's
     instruction "return Unexpected Results to its owner's hand" cannot be performed;
     the copy ceases to exist, and the rest of the resolution (putting the land) still
     happens. Model copy-vs-card identity.
6. **No targets.** The spell targets nothing; the choices are made on resolution
   (whether to cast / put the revealed card).
7. **Branch determination.** "Nonland card" vs "land card" is determined by the card's
   type while revealed (use the card's front face / type line as the catalog defines;
   for modal DFCs, follow the engine's card model consistently for both seats).
8. **Reveal information.** The revealed card is public to all players; it is not a
   private choice.

### Edge cases

- Empty library after shuffle: nothing revealed; spell finishes.
- Revealed nonland with no legal targets / uncastable: must be allowed to decline;
  card stays on top of library.
- Revealed nonland cast: it resolves after Unexpected Results; Unexpected Results goes
  to the graveyard. If the cast spell is countered, the card goes to its owner's
  graveyard (normal); Unexpected Results already in graveyard.
- Revealed nonland is an instant/sorcery: cast-during-resolution ignores type timing;
  if it has an additional cost (e.g., "as an additional cost, sacrifice a creature"),
  the controller must pay it or decline to cast.
- Revealed nonland with X in its cost: X is 0 because no mana cost is paid.
- Revealed land: put onto the battlefield (untapped unless its own text says
  otherwise, e.g., a guildgate enters tapped) and Unexpected Results returns to hand,
  so it can be cast again later. If instead the controller declines, the land stays on
  top.
- Revealed land is a token? Impossible (library cards are cards, not tokens).
- Revealed land's entry is replaced (e.g., "enters tapped" or "enters with counters"):
  apply the land's own replacements.
- Shuffle happens even if the library is empty or the controller has no library.
- If the revealed nonland is a land on its back face (MDFC), decide by the engine's
  card model consistently; the type check must match the catalog fields used to build
  the card.
- Unexpected Results returned to hand is not a "dies"/graveyard event and does not
  count as being put into a graveyard.
- If the spell is countered before resolution, none of the resolution steps happen
  (no shuffle, no reveal).
- If a replacement effect modifies "shuffle your library" (e.g., a card that prevents
  shuffling), apply it; the rest of the resolution continues.
- If a replacement effect moves the revealed land's entry, still return Unexpected
  Results to hand once the put happens.
- Casting without paying does not allow paying an alternative cost instead; it is a
  fixed "without paying its mana cost" permission.

### Shared primitives needed

- **[new]** resolution-time random reveal from the top of the library after a shuffle,
  with per-seat hidden-zone consistency.
- **[new]** "cast a revealed card without paying its mana cost during resolution"
  path, including type-timing waiver, additional costs, X = 0, and decline handling.
- **[new]** "put a land from the top of the library onto the battlefield" (not a land
  play) with entry replacements, plus "return this spell to its owner's hand" as a
  stack→hand move; copy-vs-card identity.
- **[partial]** shuffle exists conceptually for land search (`land-search` leaves the
  shuffle to the caller); needs a shared library-shuffle primitive.
- **[new]** nonland/land classification for the revealed card in the card model.

---

## Slice summary

None of the ten can be promoted to `verified` today. The slice needs five families of
missing primitives, all shared by **H** and **B**:

1. **Typed counters and replacement effects.** Tumble Magnet (charge counters,
   enters-with-N), Plague Stinger (-1/-1 vs +1/+1 annihilation, poison), Bog Humbugs
   (+1/+1), Slaughter Drone (ability-granting continuous effect). The single numeric
   `counters` field and the absent replacement layer block all four.
2. **Activated abilities as first-class stack objects.** Spurnmage Advocate (three
   targets, all-or-nothing), Tumble Magnet (compound tap/counter cost), Verrak
   (activation event, life-paid tracking, ability copies), Specter of the Fens
   (player target, life loss vs damage). Today only `trigger-stack` exists, and it
   handles triggered abilities, not targeted activated abilities or copies.
3. **Non-permanent targets and non-damage life changes.** Graveyard cards and players
   are not targetable through `getTargetingSpec`; life loss must be modeled separately
   from damage.
4. **Hand/zone-flow events.** Curator of Mysteries needs cycling (activated from hand)
   and a per-card discard event bus with simultaneous-discard grouping; Simic Growth
   Chamber needs a composed entry replacement plus a bounce-to-owner effect.
5. **Cast/reveal-during-resolution.** Unexpected Results needs shuffle + reveal +
   cast-without-paying + put-land-onto-battlefield + return-self-to-hand, none of which
   the current `applyEffectsBatch` models.

Colour/keyword characteristics also need to be separated from color identity
(Slaughter Drone is colorless despite `{B}`), and flying/deathtouch/lifelink/infect
must be enforced by the shared combat/damage resolver rather than text heuristics.
