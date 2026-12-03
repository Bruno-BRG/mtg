# Batch 10 — Slice 04 audit (data rows 931–940)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one. Every card below must be resolved by the same shared engine for **H** and **B**;
a bot-only shortcut is a rules bug even when it looks plausible.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 931–940 excluding
  the header (batch 10, slice 4). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, loyalty, rarity, set and keywords were read from that table by `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 931 | Hard-Hitting Question | `8ad807c2-14a7-4464-bf57-c323fb3c0bd0` | MKM 164, uncommon |
| 932 | Mind Raker | `a4d07fea-e16a-45e3-a172-9d726cd42769` | BFZ 95, common |
| 933 | Karn, Scion of Urza | `07a3d9e8-8597-498b-869c-cff79e0df516` | DOM 1, mythic |
| 934 | Dawnhart Wardens | `7eb2f0a7-f3a6-4487-b847-4ef26ad5ecad` | MID 216, uncommon |
| 935 | Awaken the Sky Tyrant | `5c3d57d1-1031-45e0-97d1-8e8e3e6ab516` | C15 24, rare |
| 936 | Weatherlight Compleated | `976fd9d9-a9b5-40b6-ad38-4b3b263e1ebc` | DMU 242, mythic |
| 937 | Unstable Obelisk | `94eba26e-7c9e-46f3-ad13-aa684f3365cb` | CMM 416, common |
| 938 | Surging Aether | `bfba9fc2-8746-4693-bb75-01b5d78f7fee` | CSP 47, common |
| 939 | Fiend Binder | `0cf7800a-ff70-4308-b3a2-1ea48e53a1f8` | GN2 7, common |
| 940 | Mukotai Soulripper | `166775be-c3b7-4a17-9376-aa4229b147f9` | NEO 113, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `canPayMana`/`spendMana`, `getManaCostTotal` handle printed
    fixed costs and spend colored/generic mana. They do not model arbitrary activated
    ability costs, sacrifice costs, alternative "without paying its mana cost" costs,
    or payments made during resolution.
  - `getEffectiveCreaturePower(card, counters)` adds one numeric counter value. There is
    no typed counter store, so +1/+1, -1/-1, loyalty, phyresis, silver (on exiled
    cards), charge, poison and time counters cannot coexist on one object without
    ambiguity. Counter objects outside the battlefield do not exist.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Deathtouch, Lifelink,
    Infect, Devoid, Vigilance, Haste, ...). It detects strings but never enforces
    keyword behavior. It has no notion of a granted keyword with a duration.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`, `isInstantSpeed`, `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTokenCard`. `entersTappedInfo` is a text
    heuristic, not a replacement-effect pipeline; no entry-replacement pipeline exists.
    No Vehicle model, no Crew, no Menace, no "defending player", no attack/declare-
    attackers hook.
  - `getTargetingSpec` only recognizes destroy/exile/bounce/damage to permanents by
    regex over Oracle text; no "creature you control", no "you don't control", no
    "defending player controls", no planeswalker-only, no source-color tag, no
    protection/ward/hexproof legality gate, no non-targeted choices.
  - `parsePhaseTriggers` covers upkeep/end only (draw/life/scry/proliferate). There is
    no beginning-of-combat hook and no intervening-if machinery.
  - `parseCardEffects` is a text tagger, not a resolver; it has draw/gain_life/lose_life/
    scry/surveil/tutor/create_token/proliferate/destroy_or_exile_target/counter_spell/
    damage, with no source attribution, no conditional branches and no optional choices.
- `resources/js/lib/cardRules/` — `fixed-mana`, `filtered-mana`, `chosen-mana`,
  `restricted-mana`, `mana-activation`, `land-search`, `battlefield-entries`,
  `recursion-power`, `equipment`, `rhonas`, `xenagos`, `bloom-tender`, `trigger-stack`.
  `equipment` covers attach/grants/timing only. `trigger-stack` models APNAP ordering
  of pending triggers but not targeting, intervening-if rechecks or copies.
- Table layer `resources/js/pages/Tables/Show.tsx` — zones, `applyEffectsBatch`,
  `ScryModal` (reorder only), `LibrarySearchModal`, a combat resolver that reads
  `lifelink`/`deathtouch` textually. Counters are one numeric field per permanent reused
  as loyalty/+1/+1. There is a `poison` seat stat and 10-poison loss in `botEngine.ts`.
  No typed counters, no -1/-1 counters, no counters on exiled cards, no replacement-
  effect layer, no stack copy object, no activated-ability event bus, no continuous-
  effect duration/timestamp store, no text-change layer, no zone-face model, no non-
  combat damage event bus, no "source dealt damage to player" event, no attack trigger
  pipeline, no death-event pipeline, no Crew/Vehicle actions, no "cast from library".
- `resources/js/lib/botEngine.ts` — per-opponent zones, colored pool, narrow custom
  events, keyword checks through `hasKeyword` heuristics, no ward, no vanish, no time
  counters, no once-per-turn activation accounting, no "gained life this turn" tracker,
  no name-based conditions, no battle/defending-player tracking, no planeswalker
  loyalty-ability timing, no sacrifice choices.

Cross-slice gaps that block this slice: typed counters on permanents **and on exiled
cards** (silver, phyresis); continuous effects with "until end of turn" duration and a
locked object set; a replacement-effect layer; a non-combat damage event carrying its
source object and the source's controller; a "creature you control dies" event;
declare-attackers and declare-blockers steps; Vehicles and Crew; menace enforcement; a
planeswalker loyalty-ability engine; "an opponent chooses" multiplayer selection;
casting spells from the library (Ripple) and recursive cast triggers; "without paying
its mana cost"; sacrifice as a cost and sacrifice on resolution; destroy with
indestructible/regeneration; protection/ward/hexproof legality; tokens with intrinsic
static abilities; last-known information; and multiplayer "each opponent"/"defending
player"/"an opponent" resolution.

---

## 931. Hard-Hitting Question

- **scryfall_id:** `8ad807c2-14a7-4464-bf57-c323fb3c0bd0`
- **Printing:** MKM 164, uncommon
- **Cost / CMC:** `{G}` / 1
- **Type line:** Sorcery
- **Colors / identity:** green / `G`
- **Oracle text:**

> Target creature you control deals damage equal to its power to target creature or planeswalker you don't control.

### Abilities, triggers, statics and choices

1. **Sorcery timing.** Cast only during its controller's main phase while that player
   has priority and the stack is empty (or when an effect explicitly allows sorcery-
   speed casting). Not during combat, not in response, not on another player's turn
   without such a permission.
2. **Two mandatory targets, chosen when the spell is cast.** Target slot A is "target
   creature you control"; target slot B is "target creature or planeswalker you don't
   control." Both must be chosen and both must be legal at cast time; the spell cannot
   be cast with only one legal target.
   - Slot A: any creature controlled by the spell's controller. It can be the caster's
     own token, a creature that is also an artifact/enchantment, or a creature that is
     also a planeswalker (it is still a creature). It cannot be a non-creature permanent
     or a creature controlled by anyone else.
   - Slot B: any permanent that is a creature or a planeswalker and is **not**
     controlled by the caster. This includes another player's creature, another player's
     planeswalker, a creature that is also a planeswalker, and (in multiplayer) a
     permanent controlled by any non-caster player. It cannot be a battle, a land, a
     non-creature artifact/enchantment, or a player.
   - Slots A and B may be the same object only if that object is simultaneously "a
     creature you control" and "a creature or planeswalker you don't control" — impossible.
     They must be distinct objects in practice.
3. **Targeting legality.** Hexproof/shroud and "can't be targeted" block the relevant
   slot. Ward triggers whenever the spell targets a warded permanent an opponent
   controls; the caster pays or the spell is countered. Protection matters twice:
   - The spell is **green**, so protection from green on slot B prevents the spell from
     targeting it (and makes an already-targeted permanent illegal if gained later).
   - The damage is dealt by the creature in slot A, so protection of slot B from the
     **creature's** colors/types also prevents the damage when the creature deals it
     (see item 7).
4. **Resolution order.** The spell resolves as one effect: it has the creature in slot A
   deal damage equal to its power to the object in slot B. The power is read **at
   resolution**, after all applicable continuous effects, counters and power-setting
   effects. It is not the power at cast time.
5. **Damage amount is dynamic.** If slot A's creature is a `*`/`*` or otherwise variable
   power, use its current power. Powers are never negative; treat a nominal negative as
   zero. If the power is 0, the creature deals 0 damage, which is **not** a damage event:
   abilities that trigger on damage are not triggered, and prevention/replacement
   effects that would alter the damage have no event to replace (CR 120.8).
6. **Source attribution.** The damage is dealt by the **creature** in slot A, not by the
   spell. Consequences:
   - Deathtouch: if the creature has deathtouch, any damage greater than 0 is lethal to
     a creature and is enough to destroy it; it does not apply to planeswalker damage.
   - Lifelink: the creature's controller (the caster, since slot A must still be a
     creature the caster controls at resolution) gains that much life as part of the
     damage event.
   - Infect/wither: damage to a creature is dealt as -1/-1 counters; damage to a
     planeswalker is dealt normally (infect/wither do not turn planeswalker damage into
     counters); damage to a player would be poison, but this card never damages players.
   - "Whenever this creature deals damage" and "whenever a source you control deals
     damage" abilities of the creature trigger.
   - The creature's color, types and abilities are the source properties used for
     protection and prevention, not the spell's green.
7. **Planeswalker damage.** If slot B is a planeswalker, the damage removes that many
   loyalty counters from it; if its loyalty reaches 0, state-based actions put it into
   its owner's graveyard. If slot B is a creature that is also a planeswalker, both the
   creature and loyalty damage rules apply coherently to the one permanent.
8. **Multiple-targets resolution rule.** Because the spell has two targets, it resolves
   if **at least one** target is still legal (CR 608.2b). If both are illegal, it does
   nothing and is removed from the stack. If slot A is illegal, there is no source and
   no damage. If slot B is illegal, there is no recipient and no damage. Either way the
   spell does not "fizzle" in the single-target sense; it resolves and does as much as
   it can, which here is nothing.
9. **Choices.** Only the two target selections. No modes, no X, no kicker, no optional
   additional cost, no "may". (The "you control"/"you don't control" wording is a
   targeting restriction, not a choice made at resolution.)
10. **Color/countering.** It is a green sorcery. Effects that counter green spells,
    trigger on casting a green spell, or count green spells in a graveyard see it. It can
    be countered normally; if countered, no damage.

### Edge cases

- Slot A's creature has power 0 → no damage event; no "deals damage" triggers; no
  lifelink life; no deathtouch kill.
- Slot A's creature has power 1 and deathtouch, slot B is a 10/10 → the 1 damage is
  lethal; the 10/10 is destroyed (unless indestructible).
- Slot A's creature has infect, slot B is a planeswalker → damage is normal loyalty
  damage, not -1/-1 counters.
- Slot A's creature is red, slot B has protection from red → the damage is prevented
  even though the spell itself (green) legally targeted it. Conversely, protection from
  green on slot B stops the spell at targeting.
- Slot B is a creature with ward → ward triggers on the spell and must be paid.
- Slot B gains protection from green after being targeted → illegal at resolution; if
  slot A is still legal the spell resolves doing nothing.
- Slot A changes controller before resolution → it is no longer "a creature you
  control"; if slot B is still legal the spell resolves but does nothing (no source).
- Slot A leaves the battlefield before resolution → illegal target; no damage.
- Slot B leaves the battlefield before resolution → illegal target; no damage.
- Slot B is a planeswalker with 3 loyalty and the creature has power 4 → loyalty to 0,
  state-based action puts it into the graveyard.
- Slot B is indestructible → damage is still marked (or loyalty is still removed);
  destruction by lethal damage does not happen for a creature.
- Damage prevention ("prevent the next 2 damage") and damage-doubling replacements
  apply to the creature's damage as usual.
- The creature's damage is not combat damage; "whenever this creature deals combat
  damage" does not trigger.
- A copy of the spell copies its targets (the copy is not cast; ward does not re-trigger
  for the copy because the copy is not cast? Ward triggers on becoming the target of a
  spell, and a copy is a spell; handle per the ward primitive).

### Shared primitives needed

- **[new]** Two-slot target selection with per-slot controller-relative filters
  ("creature you control", "creature or planeswalker you don't control") and per-slot
  resolution legality, including the multiple-targets "resolve if any legal" rule.
- **[new]** Power-based dynamic damage amount read at resolution, with the 0-power
  "no damage event" rule.
- **[new/partial]** Source-attributed damage pipeline: the damage event must carry the
  creature (not the spell) as source, its controller, its color/types and keywords
  (deathtouch, lifelink, infect, wither), and feed a shared damage-event bus used by
  both seats. Combat currently reads keywords textually; spells have no general damage
  pipeline.
- **[new]** Planeswalker loyalty-damage and state-based destruction; protection/ward/
  hexproof targeting and resolution gates; protection-from-source-color damage
  prevention.
- **[partial]** Sorcery-speed enforcement exists as `isInstantSpeed` only; needs a
  shared cast-time legality gate for both seats.

---

## 932. Mind Raker

- **scryfall_id:** `a4d07fea-e16a-45e3-a172-9d726cd42769`
- **Printing:** BFZ 95, common
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Eldrazi Processor
- **Colors / identity:** colorless (Devoid) / `B`
- **P/T:** 3/3
- **Keywords:** Devoid
- **Oracle text:**

> Devoid (This card has no color.)
> When this creature enters, you may put a card an opponent owns from exile into that player's graveyard. If you do, each opponent discards a card.

### Abilities, triggers, statics and choices

1. **Devoid (CR 702.114).** A static characteristic-defining ability: the card is
   **colorless** in every zone, even though its mana cost contains `{B}`. It is still
   black for color identity (deck construction). Color-based checks (protection from
   black, "whenever you cast a black spell", "black creatures you control") do not see
   it as black; cost checks still require black mana. A card can be colorless and still
   have a colored mana symbol.
2. **Enter-the-battlefield trigger.** "When this creature enters" is a triggered
   ability controlled by the creature's controller. It triggers on **any** entry to the
   battlefield (cast, reanimation, blink, token copy, put onto the battlefield), not on
   cast. If the creature is cast and countered, it never enters and never triggers. It
   uses the stack and can be responded to.
3. **Optional non-targeted action.** On resolution the controller **may** put **a card
   an opponent owns** from **exile** into **that player's graveyard**. This neither
   targets nor uses "target"; hexproof/shroud on the owner are irrelevant. The controller
   chooses:
   - whether to use the "may" at all;
   - which opponent (in multiplayer, any opponent that owns a card in exile);
   - which specific exiled card owned by that opponent.
4. **Ownership filter, not control.** Cards in exile have an owner but no controller.
   The card must be **owned** by an opponent of Mind Raker's controller. A card owned by
   the controller cannot be chosen even if it was exiled from an opponent's library by
   some other effect. Face-down exiled cards whose owner is not public are a corner case
   the engine must decide (normally only known/face-up cards can be meaningfully
   chosen); the audit target is: choose among exiled cards the acting player can
   identify as opponent-owned.
5. **Exile → graveyard zone change.** The chosen card moves to its owner's graveyard.
   This is a zone change from exile; it is not a discard and not a sacrifice. It fires
   "when a card is put into a graveyard from anywhere" and "leaves exile" style triggers
   from the card, and it can be altered by replacement effects that change where a card
   goes.
6. **"If you do" gate.** The discard half happens **only if** a card was actually put
   into a graveyard. If the controller declines, if there is no opponent-owned card in
   exile, or if a replacement effect sends the card somewhere other than a graveyard,
   the second half does not happen.
7. **Each opponent discards a card.** "Each opponent" is every opponent of Mind Raker's
   controller, not just the owner of the exiled card. In two-player it is the one
   opponent. Each such opponent chooses and discards one card from their own hand; a
   player with no cards in hand discards nothing (no penalty). This is not a targeted
   effect, so hexproof/shroud/protection do not apply; discard-replacement effects
   (madness, "if you would discard, ...") apply to each opponent independently.
8. **Sequencing.** The card move happens first, then the discard, in the same
   resolution. The discard is caused by the ability, not by the moved card.
9. **Choices.** May/decline; which opponent; which exiled card; each opponent's own
   discard choice. No targets anywhere.

### Edge cases

- No opponent owns any card in exile → the "may" has no legal action; nothing happens;
  no discard.
- The controller declines even though a card is available → no card moves, no discard.
- The only opponent-owned exiled card is a token → tokens are not cards and cannot be
  in exile (they cease to exist); it is not a legal choice.
- The moved card is a creature card and the opponent has a "when a creature card is put
  into your graveyard" trigger → that trigger fires.
- A replacement effect would exile the card instead of putting it into a graveyard →
  it is not put into a graveyard, so "if you do" fails and no one discards.
- Multiple opponents: choose one opponent's card; **all** opponents discard.
- An opponent has one card; they discard it. An opponent has an effect that prevents
  discarding; they do not discard (the ability resolves as much as possible).
- Mind Raker is colorless, so "protection from black" does not stop its combat damage,
  and Devoid does not change its color identity for deck construction.
- If Mind Raker enters and immediately leaves before the trigger resolves, the trigger
  still resolves (it does not need the source on the battlefield); the "may" and discard
  still work.
- Copying Mind Raker (e.g., a token copy that enters) creates another instance of the
  trigger.

### Shared primitives needed

- **[new]** Devoid/colorless characteristic-defining static with color identity kept
  separate from in-game color.
- **[new]** ETB trigger pipeline with optional, non-targeted object selection filtered by
  **ownership** across the exile zone, plus an "if you do" gate.
- **[new]** Exile→graveyard zone change with ownership-targeted graveyard destination and
  graveyard-trigger events; replacement hooks.
- **[new]** Multiplayer "each opponent discards a card" with per-player discard choice
  and discard-replacement support.
- **[partial]** Triggered-ability stack exists conceptually (`trigger-stack`) but has no
  optional non-targeted choices or ownership filters.

---

## 933. Karn, Scion of Urza

- **scryfall_id:** `07a3d9e8-8597-498b-869c-cff79e0df516`
- **Printing:** DOM 1, mythic
- **Cost / CMC:** `{4}` / 4
- **Type line:** Legendary Planeswalker — Karn
- **Colors / identity:** colorless / colorless
- **Loyalty:** 5
- **Oracle text:**

> +1: Reveal the top two cards of your library. An opponent chooses one of them. Put that card into your hand and exile the other with a silver counter on it.
> −1: Put a card you own with a silver counter on it from exile into your hand.
> −2: Create a 0/0 colorless Construct artifact creature token with "This token gets +1/+1 for each artifact you control."

### Abilities, triggers, statics and choices

1. **Planeswalker engine.** Karn enters the battlefield with **5 loyalty counters**
   (printed starting loyalty). He is a legendary planeswalker, not a creature. He can be
   attacked; combat damage dealt to him removes that many loyalty counters; at 0 loyalty
   he is put into his owner's graveyard as a state-based action. The legend rule applies
   (two legendary permanents named "Karn, Scion of Urza" under one controller → one is
   put into its owner's graveyard as a state-based action).
2. **Loyalty-ability timing and cost.** Each loyalty ability is an activated ability:
   - Activate only at sorcery timing (controller's main phase, stack empty), and only
     once per turn **per planeswalker permanent** ("this planeswalker hasn't had a
     loyalty ability activated this turn").
   - The +1 adds one loyalty counter; −1 removes one; −2 removes two.
   - A loyalty ability cannot be activated if its cost would reduce loyalty below 0, so
     −2 is illegal at loyalty 0 or 1; −1 is illegal at loyalty 0.
   - The cost is paid on activation even if the effect does nothing.
3. **+1 — reveal and opponent choice.** On resolution:
   - Reveal the top **two** cards of the controller's library (as many as exist if the
     library has fewer than two; if the library is empty, reveal nothing).
   - **An opponent chooses one** of the revealed cards. In multiplayer the controller of
     the ability chooses which opponent makes the choice (the effect says "an opponent",
     not "target opponent"); in two-player it is the single opponent. This is a choice,
     not a target.
   - The chosen card is put into the **controller's** hand (the revealer's hand, i.e.,
     Karn's controller), and the other revealed card, if any, is exiled **with a silver
     counter on it**.
   - If exactly one card was revealed, the opponent "chooses" it, it goes to hand, and
     there is no "other" to exile. If zero cards were revealed, nothing happens.
   - Revealing is mandatory and public; the opponent's choice is mandatory.
4. **Silver counters on exiled cards.** A silver counter is a counter placed on a card in
   the exile zone. This requires a counter store keyed to non-battlefield objects. The
   counter is on the specific card object; if that card changes zones, the counter is
   removed (counters do not persist across zone changes). Multiple Karn +1s across the
   game can leave multiple silver-countered cards in exile.
5. **−1 — retrieval.** On resolution, the controller puts **a card they own** that has a
   silver counter on it from exile into their hand. This is not targeted and not a
   "may": if one or more such cards exist, the controller chooses one and it must be
   returned; if none exist, the ability resolves doing nothing (the loyalty cost is still
   paid). Ownership is checked (a card in exile has no controller). The card leaves
   exile; its silver counter ceases to exist. Note the card may have been exiled by a
   different Karn's +1 — the filter is "a card you own with a silver counter", not "exiled
   by this Karn".
6. **−2 — token with an intrinsic static.** Create **one** token that is:
   - colorless;
   - an artifact creature;
   - subtype Construct;
   - base power/toughness **0/0**;
   - with the static ability "This token gets +1/+1 for each artifact you control."
   The token is itself an artifact you control, so it counts **itself**: alone it is
   1/1, with N total artifacts it is N/N. The bonus is dynamic (recomputed as artifacts
   enter/leave/change control). The token is a real artifact creature: it can attack,
   block, be destroyed, be sacrificed, etc. The static ability is part of the token's
   copiable values (a copy of the token copies the ability). Base P/T is 0/0; if the
   count could ever be 0 the token would die to state-based actions, which cannot happen
   while it is an artifact itself, but the engine must still compute layers correctly.
7. **Choices.** +1: which opponent chooses (multiplayer) and the opponent's card choice.
   −1: which silver-countered card to return. −2: none. No targets on any ability.
8. **Continuous/layer interaction.** The token's bonus is a layer-7 continuous effect
   from a static ability; it must compose with counters, lords, "each creature gets
   +X/+X", and animated artifacts. The static exists only while the token exists (or a
   copy of it exists).

### Edge cases

- +1 with an empty library: reveal nothing, opponent chooses nothing, nothing is put
  into hand, nothing is exiled.
- +1 with one card in library: the one card goes to hand; nothing is exiled with a
  silver counter.
- +1 with two cards: opponent picks one for hand; the other is exiled with a silver
  counter.
- The opponent cannot decline; it must choose one of the revealed cards.
- The chosen card goes to the **controller's** hand, not the choosing opponent's hand.
- −1 with no silver-countered card: legal activation, loyalty decreases, no card returns.
- −1 with multiple silver-countered cards: controller chooses exactly one (mandatory).
- A silver-countered card is moved out of exile by another effect (e.g., a "return target
  exiled card" effect): it is no longer available and loses the counter.
- If Karn leaves the battlefield, the exiled silver-countered cards remain; a later
  Karn's −1 can retrieve them.
- −2 token alone: 1/1 (counts itself). With two other artifacts: 3/3. If an artifact
  leaves, it shrinks; if all other artifacts leave, it is 1/1, not 0/0.
- The token is colorless, so it is not black/white/etc. for protection or "color of
  creatures you control" checks.
- The token is an artifact creature, so it counts for "for each artifact you control",
  for artifact-sacrifice costs, and for artifact-count conditions.
- Activating a loyalty ability at sorcery timing while another loyalty ability of the
  same Karn was already activated this turn is illegal.
- −2 at loyalty 1 is illegal (would go to −1); −2 at loyalty 2 goes to 0 and Karn is put
  into the graveyard as a state-based action after the ability is activated and resolves
  (the token is created first).
- Combat damage to Karn removes loyalty counters; if it reaches 0, he dies.
- Legend rule: a second Karn under the same controller causes one to be put into the
  graveyard as a state-based action; choose which.

### Shared primitives needed

- **[new]** Full planeswalker model: loyalty counters, starting loyalty, sorcery-speed
  once-per-turn loyalty abilities, "can't pay below 0", combat damage → loyalty, legend
  rule, attackable planeswalker.
- **[new]** "Reveal top N, an opponent chooses" with multiplayer opponent selection and
  short-library handling.
- **[new]** Counters on cards in **exile** (silver) and ownership-filtered retrieval; a
  counter store that is removed on zone change.
- **[new]** Token creation with intrinsic static abilities and dynamic P/T ("+1/+1 for
  each artifact you control", self-counting), plus the layer-7 continuous-effect engine.
- **[new/partial]** "An opponent chooses" multiplayer choice plumbing shared by both
  seats.

---
## 934. Dawnhart Wardens

- **scryfall_id:** `7eb2f0a7-f3a6-4487-b847-4ef26ad5ecad`
- **Printing:** MID 216, uncommon
- **Cost / CMC:** `{1}{G}{W}` / 3
- **Type line:** Creature — Human Warlock
- **Colors / identity:** green, white / `G,W`
- **P/T:** 3/3
- **Keywords:** Vigilance, Coven (ability word)
- **Oracle text:**

> Vigilance
> Coven — At the beginning of combat on your turn, if you control three or more creatures with different powers, creatures you control get +1/+0 until end of turn.

### Abilities, triggers, statics and choices

1. **Vigilance (CR 702.20).** A static evasion-free combat ability: this creature does not
   tap when it attacks. It can still block normally, and it can be tapped by other
   effects. Vigilance must be rules-enforced (attacking leaves it untapped) and must be
   removable/grantable dynamically; it is not merely a text flag.
2. **Coven is an ability word, not a keyword.** It has no rules meaning by itself; the
   relevant text is the whole triggered ability. Do not implement "coven" as a generic
   keyword; implement this specific trigger.
3. **Beginning-of-combat trigger (on your turn).** "At the beginning of combat on your
   turn" triggers once at the start of the beginning-of-combat step of each combat on
   Dawnhart Wardens' controller's turn. If there are additional combat phases in the
   turn, it triggers again in each one. It does not trigger on opponents' turns. It uses
   the stack, is controlled by Dawnhart Wardens' controller, and can be responded to
   (including by removing the Wardens).
4. **Intervening-if condition (checked twice).** "…if you control three or more creatures
   with different powers":
   - At trigger time: if the condition is false, the ability does **not** trigger at all.
   - At resolution: if the condition is false then, the ability resolves and does
     nothing (no bonus).
   - If the condition becomes true only after the trigger check, no trigger exists and
     no bonus can be gained.
   - This is a classic intervening-if clause; both checks are mandatory and use current
     power values (layer 7, after counters and continuous effects).
5. **"Three or more creatures with different powers."** There must exist at least three
   creatures the controller controls whose powers are pairwise different; equivalently,
   at least three distinct power values among creatures controlled at that moment. Examples:
   - powers 1, 2, 3 → true (three distinct).
   - powers 1, 1, 2, 3 → true (choose the 1, 2 and 3; three distinct values).
   - powers 1, 1, 2, 2 → false (only two distinct values).
   - powers 0, 1, 2 → true (0 is a valid power).
   - tokens count; animated artifacts count if they are creatures; power `*` uses its
     current computed value.
6. **Effect on resolution.** If the condition holds, all **creatures you control** get
   **+1/+0 until end of turn**. Details:
   - The set of affected creatures is determined when the continuous effect is created
     (at resolution) and is then locked: creatures that enter or come under the
     controller's control later that turn do not get the bonus, and creatures that were
     affected keep the bonus until end of turn even if they change controller (CR
     611.2c). A creature that leaves the battlefield and returns is a new object and does
     not keep the bonus.
   - The bonus is +1 to power only, no toughness. It stacks with other bonuses and with
     multiple Dawnhart Wardens triggers (two triggers → +2/+0).
   - Duration ends at cleanup of the current turn.
   - It applies to the Wardens itself and to tokens.
7. **No targets, no choices.** The only "choice" is the mandatory check; the controller
   does not choose creatures. If true, all current creatures you control are affected.
8. **Source independence.** Once the trigger is on the stack, destroying Dawnhart Wardens
   does not stop it from resolving; the bonus still applies if the intervening-if is true
   at resolution.

### Edge cases

- Condition true at trigger, then a creature dies leaving only two distinct powers →
  ability resolves and grants nothing.
- Condition false at trigger, then a creature enters making three distinct powers before
  the trigger would have resolved → no trigger occurred; no bonus.
- Two Wardens: each triggers separately; if both conditions hold, creatures get +2/+0.
- Additional combat phases: triggers again at each beginning of combat; bonuses stack.
- A creature with power 0, a 1/1 and a 2/2 → three distinct powers → trigger.
- Powers 2, 2, 2 → one distinct value → no trigger.
- Powers 1, 2, 2 → two distinct values → no trigger.
- A creature with vigilance is unaffected by the bonus's tap interaction; vigilance only
  matters to its own attack tap.
- The bonus is applied before attackers are declared, so it can change which creatures
  can profitably attack and can alter powers for later checks (but not this trigger's
  check, which happened before the effect was created).
- If a creature is both the target of another effect and receives the bonus, normal
  layer ordering applies; +1/+0 is a layer-7c modifier.
- If the Wardens is removed in response, the trigger still resolves and can still grant
  the bonus.
- If the controller has three creatures with distinct powers but one is phased out, the
  phased-out creature is treated as nonexistent and does not count.
- If a creature's power is reduced below 0, treat it as 0 for the distinct-power count.

### Shared primitives needed

- **[new]** Beginning-of-combat step hook for both seats (today only upkeep/end exist).
- **[new]** Intervening-if support: condition evaluated at trigger and again at
  resolution.
- **[new]** "Distinct powers among creatures you control" predicate using dynamic layer-7
  power values.
- **[new]** Continuous effect with "until end of turn" duration and a locked object set,
  applying +1/+0 to each affected creature; stacking multiple instances.
- **[partial]** Vigilance is detected textually by `cardHasKeyword`; it must become an
  enforced combat rule (attack does not tap).

---

## 935. Awaken the Sky Tyrant

- **scryfall_id:** `5c3d57d1-1031-45e0-97d1-8e8e3e6ab516`
- **Printing:** C15 24, rare
- **Cost / CMC:** `{3}{R}` / 4
- **Type line:** Enchantment
- **Colors / identity:** red / `R`
- **Oracle text:**

> When a source an opponent controls deals damage to you, sacrifice this enchantment. If you do, create a 5/5 red Dragon creature token with flying.

### Abilities, triggers, statics and choices

1. **Trigger event: "a source an opponent controls deals damage to you."** This is a
   triggered ability (not a replacement, not a static) that triggers whenever **any**
   source controlled by an **opponent** of the enchantment's controller deals damage to
   that controller (the player, not a permanent).
   - "Source" includes creatures (combat damage), spells (an opponent's spell dealing
     damage), artifacts/enchantments/lands/permanents with triggered or activated
     abilities, and planeswalkers (their abilities' source).
   - "An opponent controls" is evaluated for the source at the time the damage is dealt.
     A source controlled by the controller of the enchantment (even if it damages them)
     does not trigger. A source controlled by a non-opponent (teammate) does not trigger.
   - The damage must be dealt **to you** (the enchantment's controller). Damage to a
     planeswalker you control, to a creature you control, or to another player does not
     trigger.
   - If fail to deal damage (prevention makes it 0) there is no damage event and no
     trigger. If the amount is 0, no damage event.
2. **Per-source, per-event granularity.** Each damage event from an opponent-controlled
   source to you triggers once. Multiple simultaneous sources (e.g., several attacking
   creatures) produce separate events/triggers for each source. Multiple damage events
   from one source over the turn trigger each time.
3. **Mandatory sacrifice on resolution.** On resolution the controller **sacrifices this
   enchantment**. There is no "may". The sacrifice is part of the effect (not a cost), so:
   - The trigger can be responded to; if the enchantment is destroyed/exiled first, the
     resolution cannot sacrifice it.
   - "If you do" means the token is created only if the sacrifice actually happened. If
     the enchantment is no longer on the battlefield, or an effect prevents sacrificing
     it, no token is created.
4. **Token.** If the sacrifice happens, create **one 5/5 red Dragon creature token with
   flying**, under the control of the ability's controller (the player who controlled the
   enchantment/ability). The token is a real creature: it can attack/block, is red, has
   flying, and is affected by summoning sickness the turn it is created.
5. **Multiple triggers.** If several damage events trigger this ability, all triggers go
   on the stack; the first to resolve sacrifices the enchantment and creates a token; any
   later triggers resolve with the enchantment gone, fail "if you do", and create no
   token. (The controller chooses the order of their own simultaneous triggers, but the
   result is one token at most unless the enchantment somehow returns between
   resolutions.)
6. **Control changes.** The controller of the triggered ability is the player who
   controlled the source (the enchantment) when it triggered. If the enchantment changes
   controller before resolution, the ability's controller is still the original player,
   who can no longer sacrifice a permanent controlled by someone else; the sacrifice
   fails and no token is created.
7. **No targets, no choices beyond APNAP ordering.** The trigger does not target the
   source, the damage or anything else, so hexproof/protection/ward are irrelevant.

### Edge cases

- Combat damage from an opponent's creature → triggers.
- Noncombat damage from an opponent's spell → triggers (the spell is controlled by the
  opponent who cast it).
- Damage from an opponent's permanent's activated/triggered ability → triggers.
- Your own spell or permanent damaging you → no trigger.
- An opponent's source damaging a planeswalker you control → no trigger (not damage to
  you).
- An opponent's source damaging a teammate → no trigger.
- Damage fully prevented → no damage event → no trigger.
- Two attackers deal combat damage to you simultaneously → two triggers; only the first
  resolution sacrifices and makes a token; the second finds nothing to sacrifice → no
  token.
- The enchantment is destroyed in response to its trigger → sacrifice impossible → no
  token.
- An effect prevents you from sacrificing permanents → no sacrifice → no token.
- The enchantment is phased out when the damage happens → its abilities do not function
  and it cannot trigger; no token. If it phases in later, no retroactive trigger.
- The token enters after combat damage, so it cannot attack or block that combat.
- The token has flying; it is red and a Dragon.
- If the source is an opponent's creature with deathtouch/lifelink, the damage event
  still triggers; the keywords affect the damage, not the trigger.
- If the damage is redirected from another player/permanent to you by an opponent's
  source, the source still dealt damage to you → trigger.
- If an opponent's spell deals damage to you and to other players, the trigger fires for
  the damage to you.

### Shared primitives needed

- **[new]** A general "source deals damage to a player" event carrying the source object
  and the source's controller, with per-source event granularity for simultaneous combat
  damage and for spells/permanents.
- **[new]** Triggered ability that sacrifices its own source on resolution with an "if you
  do" gate, including failure when the source has left or control changed.
- **[new]** Token creation (5/5 red Dragon with flying) wired to both seats.
- **[partial]** Damage prevention/0-damage rule must exist so no fake trigger fires.
- **[new]** Phasing awareness for triggered abilities of phased-out permanents.

---

## 936. Weatherlight Compleated

- **scryfall_id:** `976fd9d9-a9b5-40b6-ad38-4b3b263e1ebc`
- **Printing:** DMU 242, mythic
- **Cost / CMC:** `{2}` / 2
- **Type line:** Legendary Artifact — Vehicle
- **Colors / identity:** colorless / colorless
- **P/T:** 5/5 (printed Vehicle P/T)
- **Keywords:** Flying, Scry (in Oracle text), no Crew ability printed
- **Oracle text:**

> Flying
> As long as Weatherlight Compleated has four or more phyresis counters on it, it's a Phyrexian creature in addition to its other types.
> Whenever a creature you control dies, put a phyresis counter on Weatherlight Compleated. Then draw a card if it has seven or more phyresis counters on it. If it doesn't, scry 1.

### Abilities, triggers, statics and choices

1. **Vehicle, not a creature by default.** It is a legendary artifact with subtype
   Vehicle and printed P/T 5/5. It has **no Crew ability**, so it cannot be crewed. Its
   only route to being a creature is the phyresis-counter static below. It can be
   destroyed/removed as an artifact; while not a creature it cannot attack, block, or be
   affected by creature-only effects.
2. **Flying (CR 702.9).** It has flying at all times; while it is a creature, it can be
   blocked only by creatures with flying/reach and can block any attacker (flying as a
   blocker has no restriction). While it is not a creature, flying is inert but present
   (it matters if it becomes a creature and for copy effects/removal of abilities).
3. **Type-changing static with an intervening condition.** "As long as Weatherlight
   Compleated has four or more phyresis counters on it, it's a Phyrexian creature in
   addition to its other types." This is a continuous static ability:
   - At **4 or more** phyresis counters it becomes a **creature** in addition to being an
     artifact and a Vehicle, and gains the **Phyrexian** creature type (in addition to
     its existing types).
   - At 3 or fewer it is not a creature (it is still an artifact/Vehicle).
   - Checked continuously; no stack, no trigger. If counters drop below 4 while it is
     attacking or blocking, it stops being a creature and is removed from combat.
   - Type-changing is layer 4 (and the Phyrexian subtype addition is also a type change).
   - It does not gain or lose flying through this ability; it already has flying.
   - It does not gain haste. If it entered this turn and crosses to 4+ counters, it is
     still summoning-sick and cannot attack or use {T} abilities until your next turn.
   - Its creature P/T is its printed 5/5, modified by counters/continuous effects. The
     phyresis counters themselves do not add P/T (they are not +1/+1 counters).
4. **Death trigger: "Whenever a creature you control dies."**
   - Triggers when a **creature** permanent controlled by Weatherlight's controller is
     put into a graveyard **from the battlefield** ("dies"). It does not trigger for a
     non-creature artifact (including Weatherlight when it is not a creature), nor for a
     card put into a graveyard from hand/library, nor for exile/bounce.
   - Tokens that die trigger (they cease to exist after the death event).
   - Weatherlight itself triggers this if it is a creature (4+ counters) and dies.
   - Triggers once per creature that dies; simultaneous deaths produce one trigger each.
   - The trigger works even while Weatherlight is **not** a creature (fewer than 4
     counters); the ability is on the artifact and does not require being a creature.
   - It uses the stack and can be responded to (including by removing counters or
     destroying Weatherlight).
5. **Counter placement on resolution.** "Put a phyresis counter on Weatherlight
   Compleated." A phyresis counter is a **typed** counter (not +1/+1, not poison). It is
   placed on the permanent if it is still on the battlefield. If Weatherlight has left the
   battlefield, there is no permanent to receive it; the counter is not placed.
6. **Draw-or-scry branch.** "Then draw a card if it has seven or more phyresis counters on
   it. If it doesn't, scry 1." The check happens **after** the counter placement in the
   same resolution, using the current phyresis counter total:
   - total ≥ 7 → the controller draws one card;
   - total < 7 → the controller scrys 1.
   - These are mutually exclusive. If the draw is replaced/prevented (e.g., "you can't
     draw"), the small branch does not retroactively become a scry; the choice of branch
     was made from the counter count.
   - "Scry 1": look at the top card of the library and put it on top or on the bottom.
   - Drawing from an empty library causes that player to lose the game.
7. **Resolution when the source has left.** If Weatherlight is no longer on the battlefield
   when the death trigger resolves, the counter cannot be placed; the branch then sees no
   seven phyresis counters on the (now graveyard/exile) card and performs **scry 1**. The
   engine must define this via last-known information/current-zone characteristics; the
   intended result is: no counter, then scry.
8. **Choices.** The death trigger is mandatory and has no targets. The only choices are
   the scry decision; the branch itself is automatic.
9. **Counters and zones.** Phyresis counters exist only while Weatherlight is on the
   battlefield; if it leaves and later returns (blink/reanimate), it is a new object with
   zero counters. Copy effects copy the current counter-independent characteristics; a
   copy does not copy counters.

### Edge cases

- Weatherlight at 3 counters: artifact/Vehicle only, cannot attack/block.
- Fourth counter placed → it becomes a Phyrexian creature immediately; it can attack on
  your next turn (or this turn only if it has been under your control since the turn
  began and no summoning sickness).
- Counters fall from 4 to 3 while attacking → it is removed from combat.
- Weatherlight itself dies at 4+ counters → its own death trigger triggers, but the
  counter cannot be placed (it is gone); the trigger scries 1.
- A board wipe kills several creatures plus Weatherlight → Weatherlight's and the other
  triggers each resolve; with Weatherlight gone, every trigger that tries to put a
  counter fails and each performs scry 1 (per the intended last-known/current-zone
  semantics). This corner must be tested explicitly.
- 6 counters, one creature dies → 7 counters → draw (not scry).
- 7+ counters, creature dies → 8+ → draw.
- 0 counters, creature dies → 1 counter → scry 1.
- Multiple deaths: counters accumulate; each trigger independently checks 7+.
- The death trigger is countered (Stifle) → no counter, no draw/scry.
- A replacement effect prevents the counter → count unchanged; branch still checked.
- "You can't draw" effect when branch is draw → draw replaced; no scry.
- Empty library at draw branch → the controller loses the game.
- Weatherlight is not a creature when destroyed → it is an artifact going to the
  graveyard, not a "creature dies", so it does not trigger its own ability.
- A creature you control dies while Weatherlight is phased out → no trigger (phased-out
  permanents do not function).
- Legend rule: a second Weatherlight Compleated under the same controller is put into the
  graveyard as a state-based action; if the surviving one is a creature, the other's
  death can trigger it only if the dying one was a creature you control (it is not a
  creature if it had <4 counters).
- If Weatherlight changes controller, "creature you control" uses the controller at the
  time of the death event; the trigger's controller and the counter recipient follow the
  permanent's controller at trigger time.

### Shared primitives needed

- **[new]** Typed counters (phyresis) coexisting with other counter types on one
  permanent, with threshold reads.
- **[new]** Type-changing continuous static ("as long as … it's a [type] creature in
  addition to its other types") in layer 4, including removal from combat when creature
  status is lost, and summoning-sickness interaction.
- **[new]** Vehicle model without Crew: printed P/T, attack/block gated on creature
  status.
- **[new]** "Creature you control dies" event pipeline (per-creature, from-battlefield
  only, token-aware, LKI-aware) feeding triggers for both seats.
- **[new]** Draw/scry conditional branch with library-empty loss and draw replacement.
- **[partial]** Flying and scry exist textually; scry UI is reorder-only and must be
  wired to both seats.

---
## 937. Unstable Obelisk

- **scryfall_id:** `94eba26e-7c9e-46f3-ad13-aa684f3365cb`
- **Printing:** CMM 416, common
- **Cost / CMC:** `{3}` / 3
- **Type line:** Artifact
- **Colors / identity:** colorless / colorless
- **Oracle text:**

> {T}: Add {C}.
> {7}, {T}, Sacrifice this artifact: Destroy target permanent.

### Abilities, triggers, statics and choices

1. **Mana ability `{T}: Add {C}`.** An activated mana ability: it uses no stack, cannot
   be responded to, and resolves immediately. It produces one **colorless** mana (`{C}`),
   which can pay generic or `{C}` costs but not colored costs. It is usable while the
   artifact is untapped. A non-creature artifact has no summoning sickness, so it can be
   used the turn it enters; if the artifact is somehow a creature (animated) and has
   summoning sickness, its `{T}` abilities cannot be activated.
2. **Activated ability `{7}, {T}, Sacrifice this artifact: Destroy target permanent.`**
   - Costs: pay seven mana of any colors/types, tap the artifact, and **sacrifice** it.
     All three are costs, paid at activation. The sacrifice is not optional and must be
     legal (an effect that forbids sacrificing prevents activation; the artifact must be
     on the battlefield and untapped).
   - The ability is **not** a mana ability (it has a target); it uses the stack and can be
     responded to or countered (e.g., Stifle). Costs are not refunded if it is countered.
   - Target: **any one permanent** on any battlefield (artifact, creature, enchantment,
     land, planeswalker, battle, etc.). It may target the controller's own permanents or
     another player's. It cannot target a player or a card in another zone.
   - Target selection happens before costs are paid. At that moment the Obelisk is still on
     the battlefield; it is technically possible to choose the Obelisk itself, but paying
     the sacrifice cost removes it, making the target illegal at resolution (the ability
     then does nothing). Choosing it is never useful but must not crash.
3. **Resolution: destroy.** Destroy is CR 701.7: the permanent is put into its owner's
   graveyard. Indestructible prevents it; regeneration replaces it; "can't be destroyed"
   prevents it. It fires leaves-the-battlefield/dies triggers. It is not exile and not
   sacrifice.
4. **Targeting legality.** Hexproof/shroud prevent being targeted by opponents' spells
   and abilities (the ability is controlled by the Obelisk's controller, so an opponent's
   hexproof permanent is illegal; the controller's own hexproof permanent is legal).
   Ward triggers when the warded permanent is targeted by this ability; the controller
   pays the ward cost or the ability is countered. Protection is checked against the
   source: the ability's source is the colorless artifact, so protection from artifacts/
   colorless can prevent targeting, and protection gained after targeting makes the target
   illegal at resolution.
5. **Source is gone at resolution.** Because the artifact is sacrificed as a cost, the
   ability resolves with no source on the battlefield. It still resolves normally and
   destroys the target; the source's absence does not stop it.
6. **No choices beyond the target.** No modes, no X, no optional additional cost, no
   "may". The sacrifice is mandatory.

### Edge cases

- The Obelisk's own `{C}` cannot fund its own destroy ability: tapping it for `{C}` taps
  it, and the destroy ability also requires `{T}`. You need seven mana from other sources
  (and an untapped Obelisk) to activate it, unless you can untap it in between.
- `{C}` is colorless; it cannot pay a colored requirement.
- The artifact must be untapped to activate either ability. Being tapped by another effect
  blocks both.
- If the artifact is animated into a creature and is summoning-sick, its `{T}` abilities
  cannot be activated (summoning sickness covers tap/untap abilities).
- Activating with exactly seven mana: all seven are spent, the artifact is tapped and
  sacrificed, then the target is destroyed.
- The ability can target itself; the target becomes illegal when it is sacrificed, so the
  ability resolves doing nothing (no crash, no re-destroy).
- The target gains protection from the artifact/colorless (or from the source) after
  being targeted → illegal; ability does nothing.
- The target has hexproof and is controlled by an opponent → cannot be targeted.
- The target has ward → ward triggers and must be paid or the ability is countered; the
  Obelisk is already sacrificed.
- The target is indestructible → the ability resolves and does not destroy; regeneration
  shields replace destruction.
- The target is a token → destroyed and ceases to exist.
- The target leaves the battlefield in response (sacrificed/bounced) → illegal at
  resolution; the ability does nothing.
- The ability is countered after costs are paid → no destruction; the Obelisk remains
  sacrificed.
- An effect prevents sacrificing the artifact → the whole ability cannot be activated.
- An effect increases the cost → pay more; a cost reduction → pay less (still legal if
  the reduced cost can be paid).
- The mana ability can be used the turn the artifact enters (non-creature, no sickness).
- The ability can be activated at instant speed (no sorcery timing restriction).
- If the target is a land, artifact, enchantment, planeswalker or battle, it is destroyed
  normally; "destroy target permanent" has no type restriction.

### Shared primitives needed

- **[new]** Activated ability with combined mana + tap + sacrifice costs, target chosen
  before costs, and resolution with the source already gone.
- **[new]** Destroy-any-permanent resolver with indestructible/regeneration/replacement,
  protection-from-source, hexproof/shroud and ward.
- **[new]** Sacrifice cost and "can't sacrifice" prevention shared by both seats.
- **[partial]** Fixed colorless mana production exists in `fixed-mana`; needs a colorless
  `{C}` source and color-aware spending wired for both seats.
- **[partial]** Tap-ability legality exists (`canActivateTapAbility`) but only as a
  creature/equipment heuristic; needs the general "artifact tap ability, creature
  summoning-sickness only when animated" rule.

---

## 938. Surging Aether

- **scryfall_id:** `bfba9fc2-8746-4693-bb75-01b5d78f7fee`
- **Printing:** CSP 47, common
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **Keywords:** Ripple 4
- **Oracle text:**

> Ripple 4 (When you cast this spell, you may reveal the top four cards of your library. You may cast spells with the same name as this spell from among those cards without paying their mana costs. Put the rest on the bottom of your library.)
> Return target permanent to its owner's hand.

### Abilities, triggers, statics and choices

1. **Instant timing.** Cast any time the caster has priority, including in response to
   another spell or ability, on any player's turn.
2. **Ripple 4 is a cast trigger.** "Ripple 4" means a triggered ability that triggers
   **when you cast this spell** (not when it resolves). The trigger is put on the stack
   above the spell and resolves before the spell. It is controlled by the spell's
   controller and can be responded to/countered (Stifle).
3. **Ripple resolution, optional reveal.** On resolution the controller **may** reveal
   the top **four** cards of their library (or as many as remain if fewer than four; if
   the library is empty, reveal nothing). If the controller declines to reveal, the
   ability ends with no cards revealed, no cards cast and no cards bottomed. Once the
   reveal happens, the rest of the ability applies.
4. **Cast same-named spells from among the revealed cards, without paying mana costs.**
   - The revealed cards are in the library; Ripple grants permission to **cast** those
     that are spells with the **same name as this spell** ("Surging Aether"). Because
     Surging Aether is an instant, same-named cards are instants. The controller may cast
     **any number** of them, in any order, including zero.
   - "Without paying their mana costs" is an alternative cost: no mana is paid, no
     colored/colorless payment. Any additional costs still apply (Surging Aether has
     none). The cards are cast **from the library** (not from hand), so "cast from your
     hand" effects do not see them; "cast from your library" effects do.
   - Each such cast is a real spell: it goes on the stack, needs its own target (see
     item 8), can be countered, and **its own Ripple 4 triggers again** because Ripple
     triggers on cast. This recursion must be supported; a chain of same-named cards can
     cascade (each nested Ripple resolves before its spell).
   - Casting happens during the resolution of the Ripple trigger. Nested Ripple triggers
     go on top of the stack above the newly cast spell and resolve first.
5. **Bottom the rest.** After casting (or choosing not to cast), the controller puts all
   revealed cards that were **not cast** on the **bottom of their library** in any order
   they choose. Cards that were cast are no longer in the library and are not bottomed.
   If all four were cast, nothing is bottomed.
6. **Triggers and ordering.** Ripple's trigger is independent of whether the original
   spell later resolves. If the original Surging Aether is countered while its Ripple
   trigger is on the stack, the Ripple trigger still resolves (it only required the cast).
   If the Ripple trigger is countered, no reveal occurs.
7. **Main spell: "Return target permanent to its owner's hand."**
   - One target: any permanent on any battlefield (artifact, creature, enchantment,
     land, planeswalker, battle). Any controller's permanent, including the caster's own.
   - On resolution, return it to its **owner's** hand, not its controller's. A permanent
     controlled by the caster but owned by an opponent goes to that opponent's hand.
   - A token that is returned to a hand ceases to exist instead (tokens cannot exist in a
     hand).
   - Returning a permanent triggers leaves-the-battlefield/"when ~ leaves the
     battlefield" abilities and unattaches Auras/Equipment appropriately (an Aura whose
     permanent leaves goes to the graveyard as a state-based action).
   - Protection from blue prevents targeting (the spell is blue); if gained after
     targeting, the target is illegal at resolution. Hexproof/shroud and ward apply.
   - If the target left the battlefield before resolution, the spell does nothing (single
     target → fizzles).
   - If an effect says the permanent "can't be returned to its owner's hand", the
     replacement applies.
8. **Choices.** Whether to reveal under Ripple; which same-named spells to cast and in
   what order; the target for each cast Surging Aether; the order of the cards bottomed.
   No modes, no X, no kicker.

### Edge cases

- Library has 0 cards: Ripple reveals nothing; no casts, nothing bottomed; the spell
  still resolves and bounces its target if legal.
- Library has 1–3 cards: reveal all; cast any same-named ones; bottom the rest.
- Ripple reveals another Surging Aether (or several): each may be cast; each cast triggers
  its own Ripple 4, which reveals the next four. This can chain until the library is
  exhausted or no more same-named cards appear.
- The controller declines to reveal: nothing happens even if the top cards are Surging
  Aethers.
- The controller reveals but casts zero: all revealed cards go to the bottom in the
  chosen order.
- Casting a same-named card from the library means it leaves the library; the "rest"
  excludes it.
- A nested Ripple-cast Surging Aether must choose its own target; if no legal permanent
  exists, that cast is still legal? No — a spell that requires a target cannot be cast
  with no legal target, so it cannot be cast. If there are legal permanents, it must
  target one.
- The original spell is countered after Ripple is on the stack: Ripple still resolves.
- The Ripple trigger is countered (Stifle): no reveal, no casts.
- A revealed same-named card can itself be countered; its own Ripple still triggers.
- "Without paying its mana cost" does not pay additional costs, but Surging Aether has
  none; if a future same-named variant had an additional cost, the caster must pay it.
- Effects that prevent casting spells (Rule of Law, "can't cast spells") stop the
  Ripple casts.
- Effects that care about casting from a library trigger; effects that care about
  casting from hand do not.
- The bounce target can be the caster's own permanent; it goes to its owner's hand.
- Bouncing a token: the token ceases to exist; it does not go to a hand.
- Bouncing an Aura: the Aura goes to hand; if the enchanted permanent is bounced instead,
  the Aura is put into its owner's graveyard as a state-based action.
- Bouncing a planeswalker: loyalty counters are removed as it leaves; it goes to hand.
- If the target gains protection from blue after targeting → illegal; spell does nothing.
- If the target is phased out → not a legal target.
- If a shuffle effect resolves between the reveal and the bottoming (from a cast trigger),
  the timing is unusual; the engine must resolve the reveal/cast/bottom as a sequence and
  handle any intervening shuffle without losing cards.

### Shared primitives needed

- **[new]** Ripple keyword engine: cast trigger, optional reveal of top N, permission to
  cast same-named spells from the library without paying mana, recursive cast triggers,
  bottom-the-rest ordering.
- **[new]** Casting spells from the library (zone-permission model) and "without paying
  its mana cost" alternative cost, shared by both seats.
- **[new]** Permanent bounce-to-**owner's** hand (distinct from controller), token
  ceasing, Aura/Equipment unattach handling, and bounce replacement.
- **[partial]** `getTargetingSpec` recognizes "return target … to its owner's hand" but
  only as a text tag with no seat-independent resolution or protection gate.
- **[new]** Countering triggered abilities and nested-resolution stack handling.

---

## 939. Fiend Binder

- **scryfall_id:** `0cf7800a-ff70-4308-b3a2-1ea48e53a1f8`
- **Printing:** GN2 7, common
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Human Soldier
- **Colors / identity:** white / `W`
- **P/T:** 3/2
- **Oracle text:**

> Whenever this creature attacks, tap target creature defending player controls.

### Abilities, triggers, statics and choices

1. **Attack trigger.** "Whenever this creature attacks" triggers during the declare
   attackers step, after Fiend Binder is declared as an attacker. It triggers once per
   combat in which it attacks (including additional combat phases). It uses the stack,
   is controlled by the attacking player, and resolves after attackers are declared but
   before the declare blockers step.
2. **Target: "target creature defending player controls."**
   - The **defending player** is the player being attacked. In a two-player game it is
     the opponent. If Fiend Binder attacks a planeswalker or battle, the defending player
     is that permanent's controller/protector. In multiplayer with multiple defending
     players (an attacker attacking several players), the ability's controller chooses
     which defending player's creature to target (the wording is singular "defending
     player"); this must be defined and shared.
   - The target must be a **creature** controlled by the defending player. It cannot be a
     non-creature permanent, nor a creature controlled by a third player or by the
     attacker.
3. **Legal-target requirement.** If the defending player controls no creature that can be
   legally targeted, the trigger has no legal target and is **not put on the stack at
   all** (no effect). If a creature exists but cannot be targeted (hexproof/shroud from
   the attacker's perspective, protection from white, "can't be targeted"), it is not a
   legal target; if none are legal, no trigger.
4. **Targeting legality details.** The ability is controlled by the attacker, which is
   the opponent of the defending player, so the defending player's hexproof/shroud block
   it. Ward triggers on the warded creature and must be paid or the ability is countered.
   Protection from white matters because the source (Fiend Binder) is a white creature;
   protection from white prevents targeting and, if gained after targeting, makes the
   target illegal at resolution.
5. **Resolution: tap the target.** The creature becomes tapped. Details:
   - Tapping an already-tapped creature does nothing further.
   - Tapping does not remove a creature from combat by itself; however, this resolves
     before blockers are declared, so a tapped creature cannot be declared as a blocker.
   - "Can't be tapped" effects prevent the tap; "doesn't untap" effects are irrelevant.
   - If the target left the battlefield or became an illegal target (protection gained),
     the ability does nothing (single target → fizzles).
6. **Source independence.** If Fiend Binder is removed from combat or leaves the
   battlefield after attacking but before the trigger resolves, the trigger still
   resolves (its effect does not need the source on the battlefield).
7. **No "may".** If a legal target exists, the trigger is mandatory; the controller must
   choose a legal target and tap it.
8. **No other choices.** Only the target selection.

### Edge cases

- Defending player controls no creatures → no trigger (not put on the stack).
- The only defending creature has hexproof/shroud/protection from white → no legal
  target → no trigger.
- The defending player's only creature is already tapped → legal target; tapping again is
  a no-op (this does not untap or otherwise change it).
- The tapped creature could not block, which is the card's main use.
- The target gains protection from white after being targeted → illegal at resolution;
  no tap.
- The target has ward → ward triggers; attacker pays or the ability is countered.
- The target is a token → it taps normally.
- Multiple attackers trigger separately; each can tap a different defending creature.
- Fiend Binder attacks a planeswalker → defending player is the planeswalker's
  controller; target a creature that player controls.
- Fiend Binder attacks a battle → the battle's protector is the defending player; target
  a creature the protector controls.
- In multiplayer, attacking multiple players creates the "which defending player" choice;
  the engine must define it consistently for both seats.
- Fiend Binder is destroyed in response → the trigger still resolves and taps the target.
- The target is phased out → not a legal target.
- If an effect gives the target "can't be tapped", the tap does nothing.
- The trigger fires even if Fiend Binder's attack is later undone (e.g., removed from
  combat); it already attacked.

### Shared primitives needed

- **[new]** Declare-attackers trigger pipeline and "attacking creature" event, shared by
  both seats.
- **[new]** Defending-player identification for players, planeswalkers and battles, and a
  multiplayer choice of which defending player is referenced.
- **[new]** Target filter "creature defending player controls" with hexproof/shroud/
  protection-from-source-color/ward legality, plus "not put on the stack if no legal
  target".
- **[new]** Tap effect with already-tapped no-op and "can't be tapped" prevention.
- **[partial]** Protection/ward/hexproof are absent from the current targeting model.

---

## 940. Mukotai Soulripper

- **scryfall_id:** `166775be-c3b7-4a17-9376-aa4229b147f9`
- **Printing:** NEO 113, rare
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Artifact — Vehicle
- **Colors / identity:** black / `B`
- **P/T:** 4/3
- **Keywords:** Crew
- **Oracle text:**

> Whenever this Vehicle attacks, you may sacrifice another artifact or creature. If you do, put a +1/+1 counter on this Vehicle and it gains menace until end of turn.
> Crew 2 (Tap any number of creatures you control with total power 2 or more: This Vehicle becomes an artifact creature until end of turn.)

### Abilities, triggers, statics and choices

1. **Colored artifact.** It is a black artifact (colored artifacts derive their color from
   the colored mana symbol in the cost). It is a Vehicle with printed P/T 4/3; it is not
   a creature unless crewed (or otherwise animated). It can be destroyed/exiled as an
   artifact. Color matters for protection and "black" effects.
2. **Crew 2 (CR 702.122).** An activated ability:
   - Cost: tap **any number** of creatures you control with **total power 2 or more**
     (sum of current powers ≥ 2). You choose the creatures; you may tap more than the
     minimum; their powers are summed as the cost is paid.
   - The creatures must be untapped and controlled by you. **Summoning-sick creatures can
     be tapped to crew**: the tap is a cost of the Vehicle's ability, not the creature's
     own tap ability, so summoning sickness does not restrict it. Haste is not required.
     A creature with power 0 contributes 0; tapping it alone cannot meet the cost.
   - Crew has **no sorcery-speed restriction**: it can be activated any time you have
     priority, including during combat (e.g., after attackers are declared to block, or
     before attackers to attack). It uses the stack; it can be responded to and countered.
   - On resolution, the Vehicle **becomes an artifact creature until end of turn** (it
     keeps Vehicle and its other types). Multiple crews create multiple "until end of
     turn" effects; it remains a creature as long as at least one applies, and all end at
     cleanup.
   - Crewing does not grant haste. A Vehicle that entered this turn is still summoning-
     sick after being crewed and cannot attack or use `{T}` abilities that turn.
   - If the Vehicle is destroyed in response, the crew ability resolves doing nothing
     (the creatures remain tapped; costs are not refunded).
   - You can crew a Vehicle that is already a creature (redundant but legal), and can even
     tap it as one of the crew creatures if it is a creature and untapped.
3. **Attack trigger.** "Whenever this Vehicle attacks, you may sacrifice another artifact
   or creature."
   - Triggers during the declare attackers step when Mukotai Soulripper is declared as an
     attacker (so it must already be a creature, i.e., crewed or animated). Once per
     combat/attack. Uses the stack; controlled by the attacking player; can be responded
     to.
   - On resolution the controller **may** sacrifice **another** artifact or creature:
     - "Another" excludes the Soulripper itself.
     - The permanent must be controlled by the sacrificing player and must be an artifact,
       a creature, or both (an artifact creature counts once; an artifact land and a
       creature land also qualify by type). It cannot be a non-artifact, non-creature
       permanent.
     - This is a choice made on resolution, not a target and not a cost. The sacrificed
       permanent is not targeted, so hexproof/protection/ward are irrelevant.
     - If no other artifact/creature is available, the controller cannot perform it and
       the "may" simply does nothing.
   - **If you do**, put a **+1/+1 counter** on this Vehicle and it **gains menace until
     end of turn**:
     - The counter is a typed +1/+1 counter and persists (it is not removed at end of
       turn); it modifies P/T in layer 7.
     - Menace (CR 702.111) is a static evasion ability: this creature can't be blocked
       except by two or more creatures. It is granted until cleanup.
     - Both happen together; you cannot get one without the other.
     - If the Soulripper has left the battlefield by resolution, the counter cannot be
       placed and menace cannot be granted; the effect does nothing (the "may sacrifice"
       is pointless). If the sacrifice itself is replaced (e.g., "if a permanent would be
       sacrificed, exile it instead"), the permanent is not sacrificed, so "if you do"
       fails and no counter/menace is granted.
   - Sacrificing a permanent with a dies trigger fires it; sacrificing a token causes it
     to cease to exist.
4. **Menace enforcement.** Whenever the Soulripper is a creature and has menace, blocking
   it requires at least two creatures; a single blocker is illegal. This must be enforced
   in the declare-blockers step for both seats.
5. **Choices.** Crew: which creatures to tap (and how many). Attack trigger: whether to
   sacrifice and which qualifying permanent (on resolution). No targets anywhere.

### Edge cases

- Crew with a summoning-sick creature → legal (crew does not care about summoning
  sickness of the tapped creatures).
- Crew with total power < 2 → illegal.
- Crew with creatures whose powers total 2 (e.g., two 1/1s) → legal; both tapped.
- Crew with one 2-power creature → legal.
- Crew at instant speed during the declare blockers step to block → legal.
- Vehicle entered this turn, crewed, then declared as attacker → illegal (summoning
  sickness); it can attack only from the next turn.
- Crew is countered (Stifle) → Vehicle does not become a creature; tapped creatures stay
  tapped.
- Vehicle destroyed in response to crew → ability resolves doing nothing.
- Crew a second time in the same turn → still a creature until end of turn; no extra
  effect beyond a second duration instance.
- The attack trigger only fires if the Soulripper is a creature and actually attacks.
- If it is destroyed in response to its attack trigger, the trigger still resolves; the
  sacrifice may still be made but the counter/menace cannot apply (no permanent).
- If you have no other artifact or creature, you cannot sacrifice; no counter/menace.
- If you control another artifact creature, sacrificing it counts as one permanent.
- You may sacrifice a mana rock, an Equipment, a Treasure, another Vehicle (artifact), or
  any creature; you may not sacrifice a plain land or a non-artifact enchantment.
- The sacrificed permanent can be one of the creatures that crewed the Vehicle earlier
  that turn.
- Menace plus the crew: the Vehicle is already a creature and has menace, so it can only
  be blocked by two or more creatures; a single blocker is illegal.
- Menace expires at end of turn; the +1/+1 counter remains.
- Multiple attack triggers (extra combats/phases) each may sacrifice and stack counters
  and re-grant menace.
- If the sacrifice is replaced, "if you do" fails (no counter/menace).
- If an effect prevents sacrificing, the "may" cannot be used.
- If the counter placement is replaced/prevented, the menace is still granted only if the
  sacrifice happened (the "if you do" was satisfied); the counter is just not added.
- If the Soulripper gains menace from another source, the grant is redundant.
- If the Soulripper is no longer a creature when menace is granted (edge: crew effect
  ended), menace is inert until it becomes a creature again (but it is normally still a
  creature because it attacked).
- Black artifact: protection from black applies; colorless-only effects do not.

### Shared primitives needed

- **[new]** Vehicle model and Crew keyword: activated ability tapping any creatures with
  total power ≥ N (instant speed, summoning-sick creatures allowed), becoming an artifact
  creature until end of turn, and summoning-sickness handling for the Vehicle itself.
- **[new]** Attack trigger with optional sacrifice of **another** artifact or creature on
  resolution ("if you do" gate), plus typed +1/+1 counters and a menacing keyword grant
  with "until end of turn" duration.
- **[new]** Menace enforcement in the declare-blockers step for both seats.
- **[new]** Sacrifice choice/filter ("another artifact or creature you control"), sacrifice
  replacement, and dies triggers.
- **[partial]** `cardHasKeyword` detects Menace only textually; it must become an enforced
  blocking restriction. Typed counters do not exist today (one numeric field reused).
- **[new]** Colored artifacts: color from mana cost while remaining artifacts.

---

## Slice summary

All ten rows are `pending` in the ledger and remain so; this audit is not
implementation or verification. The slice is dominated by four engine-blocking
primitives that must be built once and shared by both seats:

1. **Typed counters** (phyresis, silver-on-exiled-cards, +1/+1) and counters on
   non-battlefield objects.
2. **Triggered-ability event bus** with source objects: noncombat and combat damage to a
   player, declare-attackers, creature-death, and beginning-of-combat, plus intervening-if
   rechecks.
3. **Continuous effects with duration and locked sets** (anthems, +1/+0, menace, type
   changes, token intrinsics) and a layer-aware P/T engine.
4. **Vehicles/Crew**, planeswalker loyalty, Ripple/cast-from-library, and a real
   destroy/bounce/targeting model with protection, ward, hexproof and indestructible.

Until those exist, none of these cards can be promoted beyond `audited`.
