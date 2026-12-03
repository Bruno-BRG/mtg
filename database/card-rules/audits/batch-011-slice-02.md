# Batch 11 — Slice 02 audit (data rows 1011–1020)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and the
bot seat (**B**). An audit is not an implementation and must never be counted as one.
Every card below must be resolved by the same shared engine for **H** and **B**; a
bot-only shortcut is a rules bug even when it looks plausible.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1011–1020 excluding
  the header (batch 11, slice 2). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, loyalty, rarity, set and keywords were read from that table by `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 1011 | Dreadlight Monstrosity | `16345278-7565-406b-a958-835081082bc8` | VOW 57, common |
| 1012 | Radiant Destiny | `d1d03bfb-c3bf-4837-b4df-e6339997dedb` | LCC 135, rare |
| 1013 | Malamet Brawler | `47d2fb65-cc3d-4664-bee0-8cf1cba5d8fa` | LCI 199, common |
| 1014 | Workshop Warchief | `27851834-688f-4929-967d-dfa015194f7f` | SNC 165, rare |
| 1015 | Warped Researcher | `5df94a4e-1371-4b75-a557-eeb83c23cf9d` | LGN 56, uncommon |
| 1016 | Shivan Hellkite | `d33cfe2d-150d-4ab7-990a-c8b0b6ff4d37` | AFC 139, rare |
| 1017 | Bobby, Another Dwarf | `0f9e1500-3d0a-4f8d-90ee-5cb9d569d01f` | UNK 20260701, rare |
| 1018 | Indomitable Might | `063b156b-7e05-4b49-a40a-54d713004ebf` | AFC 40, rare |
| 1019 | Beast Hunt | `46465b5f-26fa-4a07-9dc9-55486edee31a` | ZEN 158, common |
| 1020 | Avacyn's Pilgrim | `a390a7df-b8da-41aa-93e5-2c0db938a27e` | MIC 132, common |

## Shared primitive inventory (what exists today)

Observed in this tree at audit time; "Existing" is reusable, "Partial" is a card- or
seat-specific approximation, "Missing" must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `canPayMana`/`spendMana`, `getManaCostTotal` handle printed
    fixed costs and spend colored/generic mana. **Missing:** alternative costs and
    additional costs (blitz, sneak), costs paid with a permanent ("return an unblocked
    attacker"), and payments made during resolution.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric counter value. The
    table stores one numeric `counters` field per permanent reused as loyalty/+1/+1
    (`TabletopCardItem` has no counter-type map and no owner). **Missing:** a typed
    counter store so +1/+1, -1/-1, supply, loyalty, defense and named counters can
    coexist; counters on non-battlefield objects (exiled cards); and, critically for
    this slice, a "put counters" event that records **who put them**, how many, of what
    kind, on which object, and whether it came from an entry replacement, a spell, an
    activated ability, a cost, or proliferate.
  - `cardHasKeyword` matches strings in the Oracle text/keyword column (Flying,
    Deathtouch, Lifelink, Infect, Devoid, Vigilance, Haste, ...). It detects strings but
    never enforces keyword behavior and has no notion of a granted keyword with a
    duration. `keywords` here is `Ward`, `Ascend`, `Blitz,Trample`, `Enchant,Flash`,
    `Flying`; Ward, Ascend, Blitz, Enchant and Flash have no behavior.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`, `isInstantSpeed`, `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTokenCard`. `entersTappedInfo` is a text
    heuristic, not a replacement-effect pipeline. There is no declare-attackers or
    declare-blockers step, no block assignment, and no "enters tapped **and attacking**".
  - `getTargetingSpec` only recognizes destroy/exile/bounce/damage to permanents by
    regex over Oracle text. **Missing:** "any target" (creature/player/planeswalker/
    battle), "target attacking creature" with no controller restriction, protection/
    ward/hexproof/shroud legality gates, and non-targeted choices ("attach it to a
    creature you control").
  - `parsePhaseTriggers` covers upkeep/end only (draw/life/scry/proliferate). There is no
    beginning-of-combat hook, no "next end step" delayed-trigger queue, and no
    intervening-if machinery.
  - `parseCardEffects` is a text tagger, not a resolver; it has draw/gain_life/lose_life/
    scry/surveil/tutor/create_token/proliferate/destroy_or_exile_target/counter_spell/
    damage, with no source attribution, no conditional branches and no optional choices.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  `equipment` covers attach/grants/timing only. `trigger-stack` models APNAP ordering
  of pending triggers but not targeting, intervening-if rechecks, copies or a delayed
  end-step queue.
- Table layer `resources/js/pages/Tables/Show.tsx` — both seats have `library`, `hand`,
  `graveyard`, `exile` and battlefield arrays, but no ownership field on any card; a
  counter is one numeric field per permanent reused as loyalty/+1/+1; combat is the
  single `combat` phase with `attackingUids` and one damage resolution — no declare
  blockers, no block assignment, no "assign damage as though it weren't blocked", no
  first-strike step. There is no city's-blessing flag, no chosen-creature-type field,
  no ward, no blitz, no sneak, no "put counters" event bus, no dies-event bus with
  last-known information, no Aura layer beyond attach/detach, and no reveal-top-N
  pipeline.
- `resources/js/lib/botEngine.ts` — per-opponent zones including `exile`, a colored
  pool, narrow custom events, keyword checks through `hasKeyword` heuristics, no block
  step, no ward, no once-per-turn activation accounting, no "own a card in exile"
  check (ownership is not tracked), no reveal-top-N, no alternative costs, no delayed
  end-step sacrifice, and no "sneaks in" event.

Cross-slice gaps that block this slice: a typed counter store plus a "counters put"
event carrying the actor; a city's-blessing player designation with continuous checks;
a chosen-creature-type copiable characteristic; Ward as a real triggered ability on
both seats; activation restrictions of the form "Activate only if you own a card in
exile" (requires ownership on `CardInstance`); "can't be blocked" as a continuous,
duration-limited effect; a declare-attackers step with attack triggers; a
declare-blockers step with block assignment and the "unblocked" status; a dies-event
bus with last-known information; alternative-cost casting (blitz, sneak) with
additional costs and granted abilities; a delayed "beginning of the next end step"
queue; a "sneak in" entry event; attaching without targeting; Aura flash and the
"assign combat damage as though it weren't blocked" permission; and a reveal-top-N,
partition, move-to-hand/graveyard resolver with replacement effects.

---

## 1011. Dreadlight Monstrosity

- **scryfall_id:** `16345278-7565-406b-a958-835081082bc8`
- **Printing:** VOW 57, common
- **Cost / CMC:** `{4}{U}{U}` / 6
- **Type line:** Creature — Crab Horror
- **Colors / identity:** blue / `U`
- **Oracle text:**

> Ward {2} (Whenever this creature becomes the target of a spell or ability an opponent controls, counter it unless that player pays {2}.)
> {3}{U}{U}: This creature can't be blocked this turn. Activate only if you own a card in exile.

### Abilities, triggers, statics and choices

1. **Body.** 5/5 blue Crab Horror creature. It has no enters-tapped or other static
   body ability. It can attack/block normally, is subject to summoning sickness, and is
   a creature for all type-based effects.
2. **Ward {2} — a triggered ability, not a targeting restriction.** Whenever this
   creature becomes the target of a spell **or ability** controlled by an opponent,
   ward triggers. Details:
   - **Who:** only spells/abilities controlled by a player other than the permanent's
     controller. Your own spells/abilities never trigger your own ward. In multiplayer,
     any non-controller's spell/ability triggers it.
   - **What counts:** activated and triggered abilities (not just spells), including
     abilities that target as part of resolution only if they target on the stack.
     Static abilities do not target.
   - **Once per spell/ability:** if one spell or ability targets this creature multiple
     times, ward triggers only once for that spell/ability. If one spell targets this
     creature and another warded permanent, each permanent's ward triggers separately.
     If two separate spells/abilities target it, ward triggers twice.
   - **Resolution:** the ward trigger goes on the stack above the spell/ability and
     resolves first. On resolution, the controller of that spell/ability may pay `{2}`
     (generic, from their own mana). If they do, nothing happens. If they do not or
     cannot, **counter that spell or ability** — the whole spell/ability, even if it had
     other legal targets. Paying is optional.
   - **Counter protection:** if the spell/ability can't be countered, the countering
     attempt fails (it is not countered); ward still forces the pay-or-attempt. If the
     ward trigger itself is countered/stifled, the spell/ability is not countered and no
     payment is made.
   - Ward is not a targeting restriction: the spell/ability is legally cast/targeted
     first, then ward checks. Hexproof/shroud are separate.
   - Ward's controller is the controller of this permanent at trigger time. If the
     creature leaves the battlefield before the ward trigger resolves, the trigger still
     resolves (it counters the spell/ability unless paid); the spell/ability may also be
     countered by game rules for an illegal target.
3. **Activated ability — "{3}{U}{U}: This creature can't be blocked this turn."**
   - Cost: `{3}{U}{U}`. No tap symbol, no sacrifice, so it can be activated while the
     creature is tapped, while summoning sick, and repeatedly.
   - It does **not** target, so hexproof/shroud/protection/wall do not stop it and no
     player can respond by making it an illegal target. It uses the stack (not a mana
     ability) and can be responded to, countered or stifled.
   - **Effect:** a continuous effect granting "this creature can't be blocked" until end
     of turn. "Can't be blocked" means no creature can be declared as a blocker for it
     and blocking is impossible; effects that "must be blocked if able" cannot be
     satisfied. It is not "can't be blocked except by..."; nothing can block it.
   - Repeated activations create redundant continuous effects (legal, wasteful). The
     effect is tied to the object: if the creature leaves the battlefield and returns it
     is a new object and the effect no longer applies; if it changes controllers the
     effect still applies; if it is copied the copy does not inherit the effect.
   - The effect ends during the cleanup step ("until end of turn").
4. **Activation restriction — "Activate only if you own a card in exile."**
   - Checked at **activation time**, not resolution. It is a restriction, not a cost; it
     is not affected by responses. Once activated legally, the effect resolves even if
     the card leaves exile before resolution.
   - "Own" is ownership, not control. A card you own that is in exile because of any
     effect (yours or an opponent's, face up or face down) satisfies it. A card you
     control but do not own does not. A **token** in exile is not a card and does not
     satisfy it. A card in the command zone, graveyard, hand or library does not
     satisfy it.
   - If you own no card in exile, the ability cannot be activated at all.
5. **Choices.** Ward gives the opponent a pay/don't-pay choice at trigger resolution.
   The activated ability has no choices (no target, fixed cost). There are no modes, no
   X, no kicker.

### Edge cases

- An opponent targets it with a spell and a separate triggered ability → two ward
  triggers; they must pay `{2}` twice or lose both.
- You target it with your own spell → no ward trigger.
- An opponent's spell targets it twice → ward triggers once; one `{2}`.
- An opponent's spell targets it and another warded creature → two ward triggers, one
  per permanent.
- The opponent has only `{1}` → cannot pay, the spell/ability is countered.
- A "can't be countered" spell is targeted → ward triggers, the opponent may pay; if
  they don't, the counter attempt fails and the spell resolves anyway.
- The creature is destroyed in response to the ward trigger → the ward trigger still
  resolves and counters the spell unless paid.
- Activating the "can't be blocked" ability with no owned card in exile → illegal; with
  an owned face-down exiled card → legal.
- You control an opponent's exiled card that you do not own → does not enable it.
- You own a card exiled face down by an opponent's effect → enables it (you still own
  it).
- Activated after blockers are declared → the effect is too late to stop blocks already
  declared that turn; it applies only to future blocking (there is no re-block).
- Activated twice in one turn → both effects redundant.
- The creature leaves and returns after activation → the effect does not follow it.

### Shared primitives needed

- Ward as a first-class triggered ability shared by both seats: detect "becomes the
  target of a spell or ability controlled by an opponent", once per spell/ability per
  permanent, pay-or-counter resolution, and correctness for can't-be-countered and
  ward-trigger countering.
- Ownership on every card instance (also needed by row 1017's "return to hand" and this
  row's "own a card in exile").
- A global exile-zone query "cards owned by player P in exile" (tokens excluded).
- Conditional activation restrictions ("activate only if ..."), evaluated at activation.
- Instant-speed, repeatable activated abilities with no tap cost, plus a continuous
  "can't be blocked" effect with an end-of-turn duration tied to the object identity.
- Block-declaration engine that consults "can't be blocked" (and "must be blocked")
  instead of a text heuristic.

---

## 1012. Radiant Destiny

- **scryfall_id:** `d1d03bfb-c3bf-4837-b4df-e6339997dedb`
- **Printing:** LCC 135, rare
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Enchantment
- **Colors / identity:** white / `W`
- **Oracle text:**

> Ascend (If you control ten or more permanents, you get the city's blessing for the rest of the game.)
> As this enchantment enters, choose a creature type.
> Creatures you control of the chosen type get +1/+1. As long as you have the city's blessing, they also have vigilance.

### Abilities, triggers, statics and choices

1. **Ascend — a static ability, not a trigger, not an ETB.** While this enchantment is
   on the battlefield, its controller continuously checks whether they control ten or
   more permanents. The moment that is true, that player gets **the city's blessing
   for the rest of the game**. The blessing is a player designation, not an ability of
   the enchantment and not tied to it: destroying Radiant Destiny does not remove the
   blessing. It cannot be lost once gained (only a new game resets it).
   - Permanents counted: every permanent on the battlefield controlled by the player
     (creatures, lands, artifacts, enchantments, planeswalkers, battles, tokens). This
     enchantment itself counts once it is on the battlefield. Cards in any other zone
     do not count.
   - The check is continuous, not a state-based action and not a trigger; it also
     applies if the player reaches ten permanents at instant speed / mid-combat / during
     another player's turn.
   - The blessing is checked while the Ascend permanent is on the battlefield. Once
     gained it persists even if the enchantment leaves. If the player reached ten
     permanents only while they did not control any Ascend permanent, they do not get
     the blessing from this card until they control it and (again) have ten.
2. **"As this enchantment enters, choose a creature type."** This is a choice made
   **as it enters**, before it is on the battlefield; it does not use the stack and
   cannot be responded to. It is mandatory: the controller must choose one creature
   type (any subtype that is a creature type, including one with no creatures on the
   battlefield or in the game). It cannot choose a card type, supertype or non-creature
   subtype (e.g. "Artifact" and "Legendary" are illegal; "Cat", "Warrior", "Wall" are
   legal).
   - The chosen type is a characteristic of this permanent. If it leaves and re-enters,
     it is a new object and chooses again. If it is blinked, it chooses again.
   - Copy effects and token copies copy the chosen creature type (the choice is a
     copiable value of the permanent); verify this against the framework's copy-layer
     docs before implementation.
3. **Static ability — "Creatures you control of the chosen type get +1/+1."**
   - Continuous effect in the power/toughness layer (layer 7c). It applies to every
     creature the controller controls that has the chosen creature type at any given
     moment, including tokens, animated permanents that are creatures, changelings
     (which have every creature type), and creatures whose types change dynamically.
   - A permanent that is not a creature (e.g. an uncrewed Vehicle, a non-creature
     artifact) is not affected even if it has the chosen subtype as a non-creature
     subtype. A permanent that is a creature and also another card type is affected if
     it has the chosen subtype.
   - Dies/leaves → effect ends for that object. Control change → the new controller's
     set is used.
   - Multiple Radiant Destinies with the same chosen type each grant +1/+1 (they stack).
     With different chosen types, a creature of both types gets +2/+2.
4. **Conditional static ability — "As long as you have the city's blessing, they also
   have vigilance."**
   - This is an ability-granting continuous effect (layer 6) conditioned on the
     controller having the city's blessing. The "they" is the same set: creatures you
     control of the chosen type.
   - Vigilance means attacking doesn't cause the creature to tap. It does not grant
     vigilance to non-creatures or to creatures of other types.
   - The condition is re-evaluated continuously: before the blessing it grants nothing;
     the instant the blessing is gained it applies (including to creatures already
     declared as attackers? Vigilance only matters at the moment of declaring attackers,
     so a creature that already attacked and tapped this turn will not untap; the
     vigilance grant does not retroactively untap it).
   - If the player somehow loses the blessing (not possible under normal rules), the
     vigilance would end.
5. **Choices and timing.** The only choice is the creature type on entry. No targets,
   no modes, no activation. The +1/+1 and vigilance are static and use no stack.

### Edge cases

- Radiant Destiny enters as the player's tenth permanent (counting itself) → the player
  has the city's blessing immediately, and creatures of the chosen type have vigilance.
- The player controls nine permanents and this enters as the tenth, then a permanent is
  destroyed → the blessing remains for the rest of the game.
- Chosen type "Cat" with no Cats → no bonus now; future Cats get it.
- A creature gains/loses the chosen type (e.g. a type-changing effect) → the bonus
  applies/ends dynamically.
- A changeling creature has the chosen type → gets +1/+1 and vigilance.
- Two Radiant Destinies, same type → +2/+2 and vigilance (redundant vigilance).
- Two Radiant Destinies, different types, a creature of both → +2/+2 and vigilance.
- The enchantment is destroyed → the blessing remains but the bonuses end.
- The enchantment is blinked → its controller chooses a new creature type; the blessing
  (a player designation) remains.
- The enchantment's controller changes → the new controller's creatures are affected;
  the previous controller keeps the blessing (they gained it).
- A token copy of Radiant Destiny enters → its controller chooses a type; copies copy
  the choice only when copying a specific permanent, not when a token is created from
  scratch.

### Shared primitives needed

- A per-player `cityBlessing` flag with continuous "control ten or more permanents"
  checks from every Ascend permanent, including the permanent itself, and permanent
  count changes from all zones/battlefield events.
- A chosen-creature-type field on permanent instances, set by an "as enters" choice,
  included in copiable values, and re-chosen on a new object.
- Continuous effect engine with:
  - layer 7c P/T modification filtered by "controller = X AND has creature type T",
  - layer 6 keyword granting filtered the same way, conditioned on `cityBlessing`.
- Creature-type/subtype checking (not substring matching) on the type line.
- Vigilance behavior in the attack/declare-attackers flow (attacking does not tap).

---

## 1013. Malamet Brawler

- **scryfall_id:** `47d2fb65-cc3d-4664-bee0-8cf1cba5d8fa`
- **Printing:** LCI 199, common
- **Cost / CMC:** `{1}{G}` / 2
- **Type line:** Creature — Cat Warrior
- **Colors / identity:** green / `G`
- **Oracle text:**

> Whenever this creature attacks, target attacking creature gains trample until end of turn.

### Abilities, triggers, statics and choices

1. **Body.** 2/2 green Cat Warrior. No static body ability. Normal summoning sickness
   and combat rules.
2. **Attack trigger.** "Whenever this creature attacks" triggers when Malamet Brawler is
   **declared as an attacker** during the declare-attackers step. Details:
   - It triggers after attackers are declared (the trigger is put on the stack during
     the declare-attackers step, after the declaration is complete).
   - It triggers **once per declaration**. Multiple combat phases (extra combats) mean
     one trigger per combat in which it is declared an attacker.
   - It does **not** trigger if the creature is put onto the battlefield attacking, or
     enters attacking, because that is not "declared as an attacker" (e.g. a "put onto
     the battlefield tapped and attacking" effect, or a sneak entry — see row 1017).
     It does not trigger from being blinked in attacking.
   - It triggers if it is declared an attacker and later removed from combat; the
     trigger is already on the stack.
   - It triggers if it changes controllers after being declared an attacker (it was
     still declared).
3. **Target — "target attacking creature" (mandatory).** Target is chosen as the
   trigger is put on the stack, not on resolution.
   - The set is **all attacking creatures in the game**, with **no controller
     restriction**. It includes Malamet Brawler itself and, in multiplayer, attacking
     creatures controlled by other players (even creatures attacking a third player).
   - It cannot target a non-attacking creature, a planeswalker, a player or a battle.
   - A creature that is attacking a planeswalker or battle is still an attacking
     creature and is legal.
   - At least one legal target almost always exists (the Brawler itself, unless it has
     shroud or another effect prevents it). If no legal target exists, the trigger is
     removed from the stack without resolving.
   - Hexproof/shroud/"can't be targeted" stop the relevant target. Ward triggers if an
     opponent's warded attacking creature is targeted by this ability: that player pays
     or the ability is countered.
4. **Effect — trample until end of turn.** The targeted creature gains trample. If it is
   still a creature on resolution it gets trample even if it is no longer attacking; if
   it left the battlefield or is no longer a creature, the ability does nothing (and if
   it was the only target, the ability is countered on resolution for an illegal
   target).
   - Trample: when assigning combat damage, lethal damage must be assigned to all
     blockers and the excess may be assigned to the player/planeswalker/battle being
     attacked.
   - If the creature already has trample, redundant.
   - Multiple triggers in one combat (only if multiple Brawlers or multiple combats) are
     redundant when on the same creature.
5. **Choices.** The only choice is which legal attacking creature to target; targeting
   is mandatory, not a "may". No modes, no X, no optional cost.

### Edge cases

- Brawler attacks alone → it must target itself (the only legal attacking creature) and
  gains trample.
- Brawler attacks and a second attacker is controlled by an opponent (multiplayer) →
  the opponent's attacking creature can be targeted, including one attacking a
  different player.
- The target gains hexproof/shroud in response → the ability is countered (no trample).
- The target is removed from combat but stays a creature → it still gains trample (the
  grant doesn't require it to still be attacking).
- The target leaves the battlefield in response → the ability fizzles (if the only
  target) and no trample is granted.
- Brawler enters the battlefield attacking via an effect → no trigger (not declared).
- Extra combat phase → another trigger when declared again.
- Two Brawlers attack → each triggers; each may target any attacking creature (possibly
  the same one).
- Brawler attacks, the trigger targets itself, then Brawler is destroyed in response →
  the trigger's only target is illegal; it does nothing.

### Shared primitives needed

- A real declare-attackers step that emits an "attacks" event per declared attacker and
  distinguishes "declared as attacker" from "entered attacking"/"put onto the
  battlefield attacking".
- Targeted triggered abilities with target selection on the stack and revalidation on
  resolution.
- A target filter for "attacking creature" with no controller restriction, usable by
  both seats.
- Keyword granting with an end-of-turn duration (trample) and combat-damage assignment
  that honors trample (currently the table's combat resolver only sums power).

---

## 1014. Workshop Warchief

- **scryfall_id:** `27851834-688f-4929-967d-dfa015194f7f`
- **Printing:** SNC 165, rare
- **Cost / CMC:** `{3}{G}{G}` / 5
- **Type line:** Creature — Rhino Warrior
- **Colors / identity:** green / `G`
- **Oracle text:**

> Trample
> When this creature enters, you gain 3 life.
> When this creature dies, create a 4/4 green Rhino Warrior creature token.
> Blitz {4}{G}{G} (If you cast this spell for its blitz cost, it gains haste and "When this creature dies, draw a card." Sacrifice it at the beginning of the next end step.)

### Abilities, triggers, statics and choices

1. **Body and Trample.** 5/3 green Rhino Warrior. Trample is a static keyword: when it
   assigns combat damage, lethal damage must be assigned to each blocker before excess
   damage may be assigned to the player/planeswalker/battle being attacked. No other
   static ability.
2. **ETB trigger — "When this creature enters, you gain 3 life."**
   - Triggers on entering the battlefield from anywhere (cast, reanimation, blink,
     token copy, "put onto the battlefield"), under the control of the player who
     controls it as it enters. The controller gains 3 life.
   - It is a triggered ability: goes on the stack, can be responded to, and can be
     countered/stifled (no life if countered). It resolves even if the creature leaves
     the battlefield in response (the trigger is already on the stack).
   - If the creature enters and immediately dies (e.g. to a state-based action), the
     trigger still resolves and the player still gains 3 life.
   - If the permanent enters under an opponent's control (e.g. via a control-changing
     entry effect), that opponent gains the life.
   - It triggers once per entry; a blink or re-entry triggers again.
3. **Dies trigger — "When this creature dies, create a 4/4 green Rhino Warrior creature
   token."**
   - "Dies" means put into a graveyard from the battlefield. Triggers once, controlled
     by the player who controlled the creature at the moment it died. That player
     creates the token on resolution.
   - It does **not** trigger if the creature is exiled, bounced, put into the command
     zone, or otherwise leaves the battlefield without going to a graveyard, nor if the
     graveyard move is replaced (e.g. "if it would die, exile it instead").
   - It is a leaves-the-battlefield trigger using last-known information; it triggers
     even if the creature is destroyed simultaneously with other permanents.
   - The token is a 4/4 green Rhino Warrior creature token with no abilities and no
     types beyond Creature — Rhino Warrior. It is not legendary.
   - The token is created on resolution; if the trigger is countered/stifled, no token.
     If the token-creation is replaced (e.g. a token-doubling effect), apply the
     replacement.
   - If the creature dies after control changed, the player who controlled it at death
     gets the token.
4. **Blitz `{4}{G}{G}` — an alternative casting cost with granted abilities and a
   delayed sacrifice.**
   - **Alternative cost.** The controller may cast this card by paying `{4}{G}{G}`
     instead of its mana cost `{3}{G}{G}`. It is an alternative cost: choose either the
     normal cost or the blitz cost, not both. Cost modifiers that apply to the total
     cost apply to the blitz cost. Blitz does **not** change when the spell can be cast
     (no flash); absent another permission it is still a sorcery-speed creature spell.
   - **Granted abilities.** If the blitz cost was paid, the resulting permanent gains
     **haste** and **"When this creature dies, draw a card."** These are abilities of
     the permanent (on top of its printed abilities). They can be lost if the permanent
     loses abilities; they are not copiable from a card that was not cast for blitz.
     Haste lets it attack (and use `{T}` abilities) the turn it enters.
   - **Delayed sacrifice.** If the blitz cost was paid, a delayed triggered ability is
     created (controlled by the caster) that makes that player sacrifice the permanent
     at the beginning of the **next end step**. "Next end step" is the next end step to
     begin after the spell resolves; if it was cast during a turn's end step after that
     step began, the next end step is the following turn's end step. The sacrifice is
     mandatory.
     - If the permanent has left the battlefield before the end step, the delayed
       trigger does nothing on resolution.
     - If the permanent changed controllers, the player who is instructed to sacrifice
       cannot sacrifice a permanent they no longer control; the current controller keeps
       it (the trigger does nothing). Model this by requiring the sacrificing player to
       control the permanent.
     - If the permanent is phased out at the end step, it cannot be sacrificed (nothing
       happens).
   - **Both dies triggers.** If a blitz-cast Warchief dies, the printed dies trigger
     (create a 4/4 Rhino Warrior) and the granted dies trigger (draw a card) both
     trigger. They are controlled by the same player, so that player chooses their
     relative order on the stack. Both resolve independently.
   - Casting a card for blitz from a zone other than hand (e.g. via a "cast from
     graveyard/exile" permission) uses the same alternative cost if the card is being
     cast and blitz is available; verify against the framework's cast-permission rules.
5. **Choices.** The caster chooses whether to pay the normal cost or the blitz cost.
   There are no targets, modes or X. The dies triggers and the ETB are mandatory; the
   token is mandatory. The only ordering choice is the relative order of simultaneous
   triggers controlled by the same player.

### Edge cases

- Cast normally → no haste, no draw-on-death, still gains 3 life on entry and creates a
  token on death.
- Cast for blitz → haste, draw-on-death, and sacrifice at the next end step; if it dies
  before then, both dies triggers fire (token + draw).
- Blitz, attack immediately (haste), then die in combat → 4/4 token plus a card.
- Blitz, survive to end step → sacrifice at the beginning of the end step; both dies
  triggers fire → token plus a card.
- Blitz cast during the end step after the beginning → sacrifice at the next turn's end
  step, not this one.
- The permanent is exiled instead of dying → no dies triggers.
- The permanent is bounced → no dies trigger.
- The creature dies under an opponent's control → that opponent gets the token (and the
  draw if it was blitz-cast and that opponent controls the granted ability? The granted
  ability is part of the permanent, so its controller at death is the opponent; that
  opponent draws).
- The dies trigger is stifled → no token/draw.
- The end-step sacrifice trigger is stifled → the creature survives.
- Multiple Warchiefs → each has its own triggers; each blitz cast creates its own
  delayed trigger.
- A token copy of Warchief dies → the printed dies trigger applies (tokens have the
  printed abilities); the blitz-granted abilities only exist if it was actually cast
  for blitz, which a token copy is not.

### Shared primitives needed

- Alternative casting costs (normal vs. blitz) with cost-modifier application and
  cast-permission checks.
- A "cast with alternative cost" flag stored on the permanent so granted abilities and
  the delayed trigger can be attached.
- Grouped granted abilities: haste (static) and a dies-triggered "draw a card".
- A delayed trigger queue keyed to "beginning of the next end step", with the "next"
  rollover rule when cast during the end step, and controller-at-resolution checking.
- Dies-event bus with last-known information, per-permanent triggers, and simultaneous
  same-controller ordering.
- Token creation (4/4 green Rhino Warrior) with replacement effects.
- Triggers on entering the battlefield and life gain.
- Trample in the combat damage assignment engine.

---

## 1015. Warped Researcher

- **scryfall_id:** `5df94a4e-1371-4b75-a557-eeb83c23cf9d`
- **Printing:** LGN 56, uncommon
- **Cost / CMC:** `{4}{U}` / 5
- **Type line:** Creature — Human Wizard Mutant
- **Colors / identity:** blue / `U`
- **Oracle text:**

> Whenever a player cycles a card, this creature gains flying and shroud until end of turn. (It can't be the target of spells or abilities.)

### Abilities, triggers, statics and choices

1. **Body.** 3/4 blue Human Wizard Mutant. No static ability other than the trigger.
2. **Trigger condition — "Whenever a player cycles a card."**
   - **"a player"** is any player, not just the controller. In multiplayer, any
     opponent's cycling triggers it too. The trigger is controlled by Warped
     Researcher's controller and affects this creature.
   - **"cycles a card"** means a player activates a cycling ability (the keyword
     action). This includes basic cycling and every variant that counts as cycling
     (typecycling such as forestcycling, landcycling, etc.), and cycling granted to a
     card by another effect. It does not include merely discarding a card, milling, or
     putting a card into a graveyard.
   - The event is the **activation** of the cycling ability, not its resolution. The
     trigger fires even if the cycling ability is later countered or stifled; the card
     was still cycled (its discard cost was paid).
   - If one player cycles several cards in sequence, one trigger per activation. If
     multiple players cycle, one trigger per activation each.
   - The trigger only exists while Warped Researcher is on the battlefield. Cycling
     while it is in the graveyard/hand/exile does not trigger it.
3. **Triggered ability, mandatory.** It goes on the stack and resolves normally. On
   resolution this creature gains **flying** and **shroud** until end of turn.
   - Flying: it can be blocked only by creatures with flying or reach, and it can block
     only flying/reach? (Flying only restricts what can block it; it can block
     non-flying creatures normally unless another restriction applies.)
   - Shroud: it can't be the target of spells or abilities **by any player, including
     its controller**. It does not prevent non-targeted effects, board wipes, combat
     damage, or being chosen by non-targeted choices (e.g. "attach", "sacrifice").
   - Gaining shroud does not counter spells/abilities that already targeted it; it only
     stops new targeting. It does not cause existing Auras/Equipment to fall off.
   - Repeated triggers are redundant. The "until end of turn" duration is tracked per
     effect; if multiple effects grant shroud, the creature keeps shroud while any
     persists.
   - If this creature leaves the battlefield in response, the trigger resolves and does
     nothing (the object is gone).
   - If the trigger is countered/stifled, no flying/shroud.
4. **Choices.** None. The trigger is mandatory and has no targets; the grants are fixed.

### Edge cases

- An opponent cycles a card → your Warped Researcher gains flying and shroud.
- You cycle a card → it also triggers (any player).
- A player cycles a card, then the cycling ability is countered → the trigger already
  fired; it still resolves and grants flying/shroud.
- A player discards a card without cycling → no trigger.
- A player uses a typecycling/landcycling ability → it counts as cycling and triggers.
- The Researcher is destroyed in response to the trigger → the trigger does nothing.
- The Researcher gains shroud, then you try to target it with your own spell → illegal
  (shroud stops its controller too).
- The Researcher already has flying/shroud → redundant.
- Cycling happens while Warped Researcher is not on the battlefield → no trigger.
- Two cycling activations by two players → two triggers; both resolve; redundant.
- The effect ends at cleanup; if a cycling happens after cleanup in the same turn? No
  turn remains; ends.

### Shared primitives needed

- A real "cycling" event emitted on activation of any cycling/typecycling/landcycling
  ability, from any player, carrying the cycling player and the card.
- Triggered ability that listens to global player events, not just the controller's.
- Keyword granting with an end-of-turn duration (flying, shroud).
- Shroud enforcement in the targeting legality gate (for all players) and flying
  enforcement in the block-declaration engine.
- Duration cleanup at end of turn that removes only the effects that expire.

---

## 1016. Shivan Hellkite

- **scryfall_id:** `d33cfe2d-150d-4ab7-990a-c8b0b6ff4d37`
- **Printing:** AFC 139, rare
- **Cost / CMC:** `{5}{R}{R}` / 7
- **Type line:** Creature — Dragon
- **Colors / identity:** red / `R`
- **Oracle text:**

> Flying (This creature can't be blocked except by creatures with flying or reach.)
> {1}{R}: This creature deals 1 damage to any target.

### Abilities, triggers, statics and choices

1. **Body and Flying.** 5/5 red Dragon. Flying is a static keyword: it can be blocked
   only by creatures with flying or reach, and it can block creatures with flying (and,
   under the standard rules, non-flying creatures too unless another restriction says
   otherwise).
2. **Activated ability — "{1}{R}: This creature deals 1 damage to any target."**
   - Cost: `{1}{R}`. No tap symbol, no sacrifice: it can be activated while the creature
     is tapped, while summoning sick, and repeatedly as long as mana is available.
   - It is an activated ability, not a mana ability: it uses the stack, can be
     responded to, and can be countered/stifled.
   - **"any target"** means any legal damage target: any player, any creature, any
     planeswalker, or any battle. It cannot target a noncreature, non-planeswalker,
     non-battle permanent (artifact, enchantment, land) or a spell on the stack.
   - Target is chosen on activation. If all targets are illegal on resolution, the
     ability is countered/fizzles.
   - **Source attribution:** the damage is dealt by **Shivan Hellkite**, not by the
     ability. Therefore:
     - Deathtouch (if granted): 1 damage is lethal to a creature.
     - Lifelink (if granted): its controller gains 1 life.
     - Infect (if granted): damage to a creature is dealt as a -1/-1 counter; damage to
       a player is dealt as a poison counter; damage to a planeswalker is normal loyalty
       damage.
     - Wither (if granted): damage to a creature is dealt as -1/-1 counters.
     - "Whenever this creature deals damage" and "whenever a source you control deals
       damage" abilities of the Hellkite trigger.
     - The Hellkite's colors/types/abilities are the source properties for protection
       and prevention; the ability itself is red because its source is red.
   - **Target legality:** hexproof (opponents only), shroud (all players), "can't be
     targeted", protection from red / from creatures / from Dragons / from the
     Hellkite's other qualities, and Ward (pay `{2}`-style cost or the ability is
     countered) all apply. If a target gains protection in response, it becomes illegal
     on resolution; if the Hellkite changes color/type in response, protection is
     rechecked against the current characteristics for the damage.
   - **Resolution independence:** if Shivan Hellkite leaves the battlefield in response,
     the ability still resolves and deals 1 damage (the ability is already on the
     stack).
   - **Damage consequences:**
     - Creature: mark 1 damage; if lethal (toughness ≤ 0 or damage ≥ toughness) it is
       destroyed by state-based actions unless indestructible; deathtouch makes 1
       damage lethal.
     - Player: loses 1 life (damage event).
     - Planeswalker: remove 1 loyalty counter; if loyalty reaches 0, it is put into its
       owner's graveyard by state-based actions.
     - Battle: remove 1 defense counter; if defense reaches 0, it is put into its
       owner's graveyard/exile per battle rules.
   - **Prevention/replacement:** damage prevention shields, "prevent all damage",
     "if damage would be dealt, ..." replacement effects, and protection/defense apply.
     A source that leaves before the damage is dealt still deals the damage (the ability
     is on the stack).
3. **Choices.** The only choices are the target (any legal target) and whether/when to
   activate, repeatedly. No modes, no X, no optional cost. The ability is not optional
   in the sense that once activated it must resolve with its target; the activation
   itself is a choice.

### Edge cases

- Activate three times in one turn → three separate damage events; three separate
  "deals damage" triggers; three separate lifelink gains if it has lifelink.
- Target a 1-toughness creature with deathtouch granted → destroyed.
- Target a player with infect granted → 1 poison counter.
- Target a planeswalker with infect → 1 loyalty counter removed (not a -1/-1 counter).
- Target an artifact or enchantment → illegal (not a legal damage target).
- Target a spell → illegal.
- Target a creature with protection from red → illegal; if it gains protection after
  targeting, damage is prevented/illegal.
- Target an opponent's creature with ward → ward triggers; they pay or the ability is
  countered.
- Kill Shivan Hellkite in response → the damage still happens.
- Target a battle → remove a defense counter.
- Activate while tapped and summoning sick → legal (no tap, no summoning-sickness
  restriction).
- The ability is copied (e.g. by an effect that copies activated abilities) → the copy
  deals 1 damage too, with the same source properties.
- Damage is prevented by a shield → no damage event/triggers for the prevented portion.

### Shared primitives needed

- "Any target" targeting (player/creature/planeswalker/battle) with a legality gate
  covering hexproof, shroud, protection, "can't be targeted" and ward, shared by both
  seats.
- A damage event carrying its source object and the source's current characteristics
  (color, types, abilities) so deathtouch/lifelink/infect/wither, protection and
  prevention apply.
- Player life loss, creature damage marking, planeswalker loyalty removal, and battle
  defense removal in one damage resolver.
- Repeatable instant-speed activated abilities with fixed costs and no tap restriction.
- Flying in the block-declaration engine.

---

## 1017. Bobby, Another Dwarf

- **scryfall_id:** `0f9e1500-3d0a-4f8d-90ee-5cb9d569d01f`
- **Printing:** UNK 20260701, rare (Unknown Event; non-standard `sneak` mechanic — the
  card's own reminder text is the rules text to implement)
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Legendary Creature — Dwarf Warrior
- **Colors / identity:** white / `W`
- **Oracle text:**

> Dwarf creature cards, legendary creature cards, and Equipment cards in your hand have sneak {2}. (You may cast a spell for its sneak cost if you also return an unblocked attacker you control to hand during the declare blockers step. Creatures with sneak enter tapped and attacking.)
> When an Equipment you control sneaks in, attach it to a creature you control.

### Abilities, triggers, statics and choices

1. **Body.** 3/3 white legendary Dwarf Warrior. Legend rule applies to the name
   "Bobby, Another Dwarf". No other static body ability.
2. **Static ability — grants sneak `{2}` to cards in the controller's hand.**
   - Functions only while Bobby is on the battlefield. It is a continuous ability (not
     a trigger, not an activation) applying to cards in the hand of **Bobby's
     controller**.
   - Set of cards: the union of (a) **Dwarf creature cards** (creature cards with the
     Dwarf subtype), (b) **legendary creature cards** (creature cards with the
     legendary supertype), and (c) **Equipment cards** (artifact cards with the
     Equipment subtype, including artifact creatures with the Equipment subtype). A
     card can satisfy several at once. A non-creature card with the Dwarf subtype
     (kindred/tribal) is not a "Dwarf creature card"; it could only qualify as an
     Equipment card if it is also one.
   - Each qualifying card in hand gains the **sneak** keyword ability with cost `{2}`.
     If a card already has sneak with a different cost, it has an additional sneak
     ability and the caster chooses which to use. If two Bobbys are on the battlefield,
     the grant is redundant (multiple identical sneak `{2}` instances; choose one).
   - The grant ends the moment Bobby leaves the battlefield or the card leaves the hand.
     If a spell was already cast for its sneak cost, the cast is unaffected by Bobby
     leaving afterward.
   - This is not an alternative cost applied to Bobby; it modifies cards in hand.
3. **Sneak `{2}` — alternative cast with an additional return cost and a special entry.**
   Per the card's reminder text:
   - **When:** the spell may be cast for its sneak cost only during the **declare
     blockers step** (after blockers are declared, while the caster has priority). This
     is a special timing permission on top of normal timing; the spell need not be an
     instant.
   - **Alternative cost:** pay `{2}` instead of the spell's mana cost.
   - **Additional cost:** return an **unblocked attacker you control** to its owner's
     hand. The returned creature must, at the moment of casting, be (i) attacking,
     (ii) controlled by the caster, (iii) unblocked — i.e. no creature was declared as
     blocking it. "Unblocked" is determined by the declare-blockers state; a creature
     that was blocked and whose blocker later left is still blocked and is not
     unblocked. The return is a cost: it happens as part of casting, it is not
     refunded if the spell is countered, and it uses the returned card's **owner's**
     hand (not necessarily the caster's).
   - **Timing details:** because it is cast during the declare blockers step, the
     resulting permanent enters during that step. It can attack, and it can still deal
     combat damage in the combat damage step. It cannot be blocked (blockers have
     already been declared), so it is an unblocked attacker for damage.
   - **Entry:** "Creatures with sneak enter tapped and attacking." If the spell becomes
     a creature permanent, it enters **tapped and attacking**. Because it was not
     declared as an attacker, "whenever this creature attacks" abilities do **not**
     trigger (including Bobby's own? Bobby has no attack trigger, but other cards do).
     The defending player/planeswalker/battle it is attacking should be the same one the
     returned attacker was attacking (the standard correspondence for this class of
     effect); confirm this open point against the final rules text before
     implementation.
   - If the spell is a **noncreature** spell (an Equipment card), it does not enter
     tapped-and-attacking (it is not a creature); it enters normally (untapped,
     unattached) and resolves as an artifact. This is the case Bobby's second ability is
     designed for.
   - **Summoning sickness** does not prevent attacking because the creature enters
     attacking (it is not being declared). Haste is irrelevant.
   - Sneak is an alternative cost: choose either the normal cost or the sneak cost; it
     cannot be combined with another alternative cost (e.g. blitz) on a card that has
     both. Cost modifiers apply to the sneak cost.
   - Because the returned attacker is now in hand, it will not deal or receive combat
     damage this combat. The sneak creature replaces it as an attacker.
   - Tokens can be returned to hand as the cost (they cease to exist as a state-based
     action once in hand/leaving the battlefield); the cost is still paid.
4. **Triggered ability — "When an Equipment you control sneaks in, attach it to a
   creature you control."**
   - **"sneaks in"** is a custom entry event: the permanent entered the battlefield as
     the result of a spell cast for its **sneak** cost. Not any other entry, not a
     normal cast, not a put-onto-battlefield effect, not a token creation.
   - The trigger fires when an **Equipment** controlled by Bobby's controller enters
     this way. "You control" is checked as it enters. It fires once per such Equipment.
     If two Bobbys are controlled, each triggers (two attach triggers).
   - It is a triggered ability: goes on the stack, can be responded to, can be
     countered/stifled. It does **not target** (there is no "target" in the text):
     the creature to attach to is chosen on resolution. Therefore hexproof, shroud and
     "can't be targeted" do not stop it. Protection from artifacts does prevent a
     creature from being **equipped/attached** (protection stops attaching), so choose
     a legal creature.
   - On resolution, attach the Equipment to a creature you control. If the Equipment
     has left the battlefield, nothing. If you control no legal creature, nothing (it
     remains unattached). If the Equipment is itself a creature (artifact creature
     Equipment) and you control it, it can be chosen (a permanent can be attached to
     itself if it is both the Equipment and a creature).
   - Attaching moves it from its current attachment (if any) to the chosen creature.
   - If the Equipment is no longer an Equipment at resolution (type change), it cannot
     be attached.
   - The trigger is mandatory ("When", no "may"); you must attach if able.
5. **Choices.** Casting for sneak requires choosing: to use the alternative cost at all,
   which unblocked attacker to return, and which player/planeswalker/battle the sneak
   creature attacks (inherited from the returned attacker). The attach trigger has a
   choice of creature on resolution (not a target). No modes, no X.

### Edge cases

- Sneak an Equipment with Bobby on the battlefield → it enters normally, then Bobby's
  trigger attaches it to a creature you control.
- Sneak a Dwarf/legendary creature (including a second Bobby) → it enters tapped and
  attacking; legend rule applies if you already control a Bobby.
- No unblocked attacker → the sneak cost cannot be paid; the spell cannot be cast that
  way (normal cost still available if timing permits).
- All your attackers are blocked → no unblocked attacker → no sneak.
- The returned attacker was blocked earlier and its blocker died → it is still blocked,
  so it is not an unblocked attacker.
- Return a token attacker → it moves to hand and ceases to exist; cost paid.
- The returned attacker is owned by another player → it goes to that player's hand.
- Sneak during declare blockers, then the sneak creature is destroyed before combat
  damage → it deals no damage (it entered after blockers; no damage if gone).
- The sneak creature has an "attacks" trigger → it does not trigger (not declared).
- The sneak creature has an ETB trigger → it triggers (it did enter).
- Counter the sneak spell → the returned attacker stays in hand; no permanent enters;
  no "sneaks in" event.
- Counter Bobby's attach trigger → the Equipment stays where it was.
- Bobby leaves after the Equipment sneaks in, with the trigger on the stack → the
  trigger still resolves and attaches.
- Two Bobbys → two attach triggers; they can attach to different creatures (last
  resolution wins for the attachment, but both resolve).
- The Equipment sneaks in but you control no creature → the trigger resolves and does
  nothing.
- Sneak a non-Equipment noncreature? The grant only covers Dwarf creatures, legendary
  creatures and Equipment, so no other noncreature type is sneakable via Bobby.
- A card already has sneak with another cost → it gains an additional sneak `{2}`;
  choose one.

### Shared primitives needed

- Ownership on card instances (return to owner's hand) and a real hand-return zone move
  with token handling.
- A declare-blockers step with the "unblocked" status per attacker and a
  "return an unblocked attacker you control" additional-cost picker shared by **H** and
  **B**.
- Alternative-cost casting framework that supports a timing window (declare blockers),
  an additional non-mana cost, and a per-cast tag ("sneaked") stored on the resulting
  permanent.
- "Enter tapped and attacking" entry mode that does not count as "declared attacker"
  and inherits the attacked defender, plus the special interaction with the return cost.
- A custom "sneaks in" entry event, consumed by Bobby's trigger.
- Attach without targeting (choose on resolution) with the equip/attach legality rules
  (protection from artifacts, Equipment type check, self-attach).
- Continuous grant of a keyword ability to cards in a player's hand, with dynamic
  add/remove while Bobby is on the battlefield.

---

## 1018. Indomitable Might

- **scryfall_id:** `063b156b-7e05-4b49-a40a-54d713004ebf`
- **Printing:** AFC 40, rare
- **Cost / CMC:** `{3}{G}` / 4
- **Type line:** Enchantment — Aura
- **Colors / identity:** green / `G`
- **Oracle text:**

> Flash
> Enchant creature
> Enchanted creature gets +3/+3.
> Enchanted creature's controller may have it assign its combat damage as though it weren't blocked.

### Abilities, triggers, statics and choices

1. **Flash.** The Aura can be cast any time its controller could cast an instant,
   including during combat (e.g. after blockers are declared) and on another player's
   turn. Flash does not remove the Aura's targeting requirement; a legal creature must
   exist and be targetable at cast time.
2. **Enchant creature.** As it is cast, it targets a creature on the battlefield. It
   enters attached to that creature.
   - If the target is illegal at resolution (left the battlefield, gained protection
     from green, gained shroud/hexproof from the caster's perspective, became a
     non-creature, etc.), the Aura does not enter and is put into its owner's graveyard
     (the spell is countered by game rules, not by a spell counter). If it is cast
     with multiple? Aura has one target.
   - Ward on the target triggers if an opponent controls it: they pay or the Aura is
     countered.
   - If the Aura is put onto the battlefield rather than cast, a legal creature must be
     chosen or it is put into the graveyard.
   - If the enchanted permanent stops being a creature or gains protection from the
     Aura, the Aura is put into the graveyard as a state-based action.
3. **Static ability — "Enchanted creature gets +3/+3."** Continuous P/T modification
   (layer 7c) while attached. Multiple copies each add +3/+3. Ends when the Aura leaves
   or is no longer attached.
4. **Static permission — "Enchanted creature's controller may have it assign its combat
   damage as though it weren't blocked."**
   - This is a static ability granting a permission, not an activated or triggered
     ability; it uses no stack.
   - The choice belongs to the **controller of the enchanted creature** at the moment
     combat damage is assigned, even if that player is not the Aura's controller. (The
     Aura can legally enchant an opponent's creature, in which case that opponent gets
     both the +3/+3 and the permission.)
   - **Effect:** during the combat damage step, when the enchanted creature is blocked,
     its controller may choose to have it assign its combat damage **as though it
     weren't blocked** — all of that creature's combat damage is assigned to the
     player/planeswalker/battle it is attacking. The blockers still assign their combat
     damage to the creature (it remains blocked and still takes their damage).
   - It is an all-or-nothing choice for that creature's damage: either normal blocked
     assignment (to blockers, with trample excess if it has trample) or as-though-
     unblocked (all to the defender). It does not let the creature split damage between
     blockers and the player.
   - It does not grant trample; trample is a separate assignment rule. If the creature
     has trample, the controller may choose either mode.
   - It applies in each combat damage step for which the creature assigns damage
     (first-strike/double-strike steps included), and to unblocked creatures it is
     irrelevant.
   - It does not remove the creature from combat and does not change "blocked" status
     for triggers ("whenever ~ becomes blocked" already happened; "whenever ~ deals
     combat damage to a player" still triggers if the damage goes to the player).
   - If the Aura leaves or becomes unattached before the choice, the permission is gone.
   - If the creature's controller changes, the new controller makes the choice.
5. **Choices.** The Aura's controller chooses the target creature on cast. The enchanted
   creature's controller chooses at combat damage assignment whether to assign as
   though unblocked. No modes, no X, no optional cost.

### Edge cases

- Cast with flash after blockers are declared on an attacking creature → +3/+3 applies
  before damage; the controller may assign as though unblocked that same combat.
- Cast on an opponent's creature → that opponent's creature gets +3/+3 and that opponent
  gets the assign-as-unblocked permission (not you).
- The target gains protection from green in response → the Aura is countered and goes to
  the graveyard.
- The target becomes a non-creature → the Aura is put into the graveyard as a
  state-based action.
- The creature is blocked but all blockers leave before damage → normally it would deal
  no combat damage; with the permission it can assign as though unblocked and deal
  damage to the defender.
- The creature has trample and is blocked → choose either normal trample assignment or
  all damage to the defender as though unblocked.
- The creature is blocked by multiple blockers → as-though-unblocked sends all damage to
  the defender; normal assignment hits blockers.
- The creature attacks a planeswalker → as-though-unblocked damage goes to that
  planeswalker.
- The Aura is destroyed before the combat damage step → no permission.
- The enchanted creature gains first strike → the choice applies in the first-strike
  damage step too.
- Multiple copies → +6/+6 and a redundant permission.
- The creature is blocked by a creature with protection from it → still blocked; the
  permission still lets it assign to the defender.

### Shared primitives needed

- Aura/attachment model with flash, enchant-restriction, attach/detach, and
  state-based graveyard when the enchanted permanent is illegal.
- Continuous P/T modification (layer 7c) while attached.
- Combat damage assignment engine supporting three modes: normal blocked assignment,
  trample assignment, and "assign as though unblocked", with a per-creature,
  per-damage-step choice by the creature's controller, used by both **H** and **B**.
- Blocked/unblocked status that persists after blockers leave or are removed.
- Protection/hexproof/ward legality checks for Aura targeting.

---

## 1019. Beast Hunt

- **scryfall_id:** `46465b5f-26fa-4a07-9dc9-55486edee31a`
- **Printing:** ZEN 158, common
- **Cost / CMC:** `{3}{G}` / 4
- **Type line:** Sorcery
- **Colors / identity:** green / `G`
- **Oracle text:**

> Reveal the top three cards of your library. Put all creature cards revealed this way into your hand and the rest into your graveyard.

### Abilities, triggers, statics and choices

1. **Sorcery timing.** Cast only during its controller's main phase while that player
   has priority and the stack is empty (or when an effect explicitly allows
   sorcery-speed casting). Not during combat, not in response, not on another player's
   turn without such a permission.
2. **No targets, no modes, no X, no optional choices.** The effect is mandatory and
   resolves entirely.
3. **Reveal the top three cards.** On resolution, reveal the top three cards of the
   caster's library **to all players**.
   - If the library has fewer than three cards, reveal all cards it has (0, 1 or 2).
     Having fewer than three does not lose the game; only drawing from an empty library
     does, and this card does not draw.
   - The reveal is one event for all revealed cards. Effects that trigger on revealing
     cards see it.
4. **Partition by card type.** After revealing, each revealed card is classified as a
   **creature card** or not.
   - Use the card's front-face characteristics while it is in the library. For
     transforming/modal double-faced cards, use the front face (the face that is up in
     the library). A card whose front face is not a creature is not a creature card even
     if its back face is.
   - For split cards, a card has the characteristics of both halves while not on the
     stack; it is a creature card if at least one half is a creature (verify against the
     framework's split-card rules).
   - Creature cards include artifact creatures, enchantment creatures, land creatures
     (e.g. Dryad Arbor), and any card whose front face has the creature card type.
     Kindred/tribal cards with creature subtypes are **not** creature cards unless they
     also have the creature type. A land that can become a creature (e.g. Mutavault) is
     not a creature card in the library.
5. **Move the cards.** All creature cards revealed this way go to the caster's hand;
   all other revealed cards go to the caster's graveyard.
   - This is a single, simultaneous instruction, not "draw" and not a series of
     choices. "Put into hand" is not a draw: draw triggers, "can't draw" effects and
     draw replacement effects do not apply. "Put into graveyard" triggers
     graveyard-from-library effects.
   - Replacement effects apply to each move (e.g. "if a card would be put into your
     graveyard from your library, exile it instead"; "if a card would be put into your
     hand, ...").
   - If a card is both a creature and something else, it is a creature card and goes to
     hand. If a card is a noncreature permanent (artifact, enchantment, land,
     planeswalker, battle), it goes to the graveyard.
   - Cards put into the graveyard this way are revealed already, so the table should
     show them publicly; cards in hand become hidden.
   - The order of the cards in the graveyard is not specified by the card; the
     framework may choose an order (usually the order they were revealed, but verify).
6. **No other effects.** The spell itself is green and can be countered by effects that
   counter green spells or spells generally. If countered, no reveal and no moves.

### Edge cases

- Library has 0 cards → reveal nothing, move nothing; the spell resolves, no loss.
- Library has 1 card, a creature → it goes to hand.
- Library has 1 card, a land → it goes to graveyard.
- Top three contain a Dryad Arbor → it is a land creature card → hand.
- Top three contain Mutavault → land card, not a creature card → graveyard.
- Top three contain an artifact creature → hand.
- Top three contain a kindred card with a creature subtype but no creature type →
  graveyard.
- Top three contain a transforming card with a noncreature front and creature back →
  graveyard (front face governs in the library).
- Top three contain a split card with one creature half → hand (per split-card rules;
  verify).
- A "put into graveyard from library" replacement (e.g. exile instead) applies to the
  noncreature cards.
- An effect that says "you can't draw cards" does not stop "put into hand" (it is not a
  draw).
- The spell is countered → nothing happens.
- The caster's library is shuffled? No; the top three are removed from the top and the
  rest of the library keeps its order.

### Shared primitives needed

- A reveal-top-N pipeline that reveals to all players and returns the revealed card
  objects in order.
- Card-type classification using front-face characteristics in the library (creature
  card vs. not), including DFC/split/kindred handling.
- A simultaneous multi-zone move partition: creature cards → hand, others → graveyard,
  with replacement effects applied per card and correct hidden/public visibility.
- A graveyard-from-library event for triggers, and a hand-put event (not a draw) kept
  distinct from draw.
- Sorcery timing enforcement shared by both seats.

---

## 1020. Avacyn's Pilgrim

- **scryfall_id:** `a390a7df-b8da-41aa-93e5-2c0db938a27e`
- **Printing:** MIC 132, common
- **Cost / CMC:** `{G}` / 1
- **Type line:** Creature — Human Monk
- **Colors / identity:** green / `G,W` (the card is green; the white mana symbol adds `W`
  to its color identity, which matters for deck construction, not in-match rules)
- **Oracle text:**

> {T}: Add {W}.

### Abilities, triggers, statics and choices

1. **Body.** 1/1 green Human Monk creature with no static abilities, no ETB and no
   triggered abilities. Normal summoning sickness, combat and type rules.
2. **Mana ability — "{T}: Add {W}."**
   - It is a **mana ability**: an activated ability that adds mana, does not target, and
     is not a loyalty ability. It therefore **does not use the stack**, cannot be
     responded to, cannot be countered, and resolves atomically (the mana is produced
     as the ability is activated). It can be activated during the process of casting a
     spell or activating another ability, including while paying costs, and any time the
     controller has priority.
   - **Cost:** `{T}` — tap this creature. The creature must be untapped at activation.
     It cannot be activated if it is already tapped.
   - **Summoning sickness:** a creature's `{T}` ability cannot be activated unless the
     creature has been under its controller's control continuously since that player's
     most recent turn began, or it has haste. A freshly cast Avacyn's Pilgrim cannot tap
     for mana that turn (and neither can a non-hasty token/returned copy that just
     entered). This is summoning-sickness enforcement on a `{T}` ability, not a mana
     restriction.
   - **Effect:** add one white mana (`{W}`) to the controller's mana pool. The mana is
     colorless? No — it is white mana, usable to pay white or generic costs, and it
     empties at the end of the current step/phase (there is no mana burn).
   - If the creature leaves the battlefield after the ability is activated, the mana has
     already been produced and remains in the pool (no response window exists for a mana
     ability).
   - Repeated activations are possible after untapping the creature; the ability has no
     once-per-turn limit beyond the tap.
3. **Choices.** None. The ability has no targets, no modes and no optional costs; the
   only decisions are whether/when to activate and what to spend the mana on.

### Edge cases

- Cast Avacyn's Pilgrim and immediately try to tap for mana → illegal (summoning
  sickness) unless it has haste.
- Give it haste → it can tap for mana the turn it enters.
- It attacks (non-vigilance) → it becomes tapped and cannot tap for mana until it
  untaps.
- It attacks with vigilance → it stays untapped and can still tap for mana afterward.
- It is already tapped for another cost → cannot activate.
- Activate during the casting of a spell → legal, and the mana can pay for that spell
  (mana abilities may be activated during the casting process).
- The opponent tries to respond to the mana ability → they cannot; mana abilities do
  not use the stack. They may respond to the spell/ability the mana is used for.
- Unused white mana empties at end of step/phase.
- A token copy has the same mana ability (copiable), subject to summoning sickness.
- If an effect says the creature's abilities can't be activated (e.g. a "can't activate
  abilities" effect that applies to it), the ability is off.
- Color identity `G,W` affects Commander deck legality only; the permanent's color is
  green, so effects that care about the creature's color see green.

### Shared primitives needed

- Mana abilities in the shared activation engine: no stack use, atomic mana production,
  activation during cost payment, no response window, and correct pool color/emptying.
- Summoning-sickness enforcement for `{T}` activated abilities (existing
  `hasSummoningSickness`/`canActivateTapAbility` are partial and must be authoritative),
  including haste and vigilance interactions.
- Tapped-state gating and untap handling.
- A single mana-activation path shared by **H** and **B** (the bots already use
  `mana-activation.ts` for some sources; Avacyn's Pilgrim must not be a bot-only or
  human-only special case).
