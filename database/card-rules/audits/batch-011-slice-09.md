# Batch 011 — slice 09 audit (data rows 1081–1090)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and the
bot seat (**B**). An audit is not an implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1081–1090 excluding
  the header (batch 11, slice 9; CSV lines 1082–1091). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 11` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a scratchpad script. Name, mana cost, CMC, type line, Oracle text,
  colors, color identity, P/T, loyalty, rarity, set and keywords were read from that
  table by `scryfall_id`. All ten resolved to exactly one row; no duplicates, no misses.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Verification discipline:** an `audited` row only records that the Oracle text was
  read and the required mechanics were written down. It does not mean any of it exists.

Rows covered (verified with `sed -n '1082,1091p' database/card-rules/coverage.csv`):

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 1081 | Sick and Tired | `8736f8a2-ee8d-49d2-883f-b22cbe3f3645` | ULG 66, common |
| 1082 | Profound Journey | `fd2dcfe8-ced4-44f2-8268-68035a4d4d58` | DTK 30, rare |
| 1083 | Nexus of Becoming | `b0f61742-522c-4b36-97db-41d0c412a072` | BIG 25, mythic |
| 1084 | Rakdos Drake | `75f619f3-37aa-4f37-9df6-f455c0800f87` | IMA 103, common |
| 1085 | Nanoform Sentinel | `3eeae8c3-7939-4c79-92f0-fbdb9c1b71d3` | EOE 71, common |
| 1086 | Overload | `c91fca91-7296-422e-b251-d571b710ff71` | INV 157, common |
| 1087 | Peppersmoke | `57f45251-e71e-4601-9b51-dbc08ab036c2` | MMA 92, common |
| 1088 | Sideswipe | `6bd611b7-7bd3-4a76-bd69-34a7235965ae` | CHK 187, uncommon |
| 1089 | Sunrise Cavalier | `3d0081b1-40fd-44ad-b154-efe2f27fed6b` | MID 244, uncommon |
| 1090 | Slave of Bolas | `b3947ce7-0a14-41d0-9b8f-ee6d62c460fa` | E01 86, uncommon |

## Shared primitive inventory (observed in this tree)

"Existing" is reusable, "Partial" is a card- or seat-specific approximation, "Missing"
must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` splits on `//`, parses front faces only, and handles
    generic, the five colors, `{C}`, `{X}` (sets `hasX` but never chooses or spends X),
    ordinary hybrid `{W/U}`, two-brid (`{2/W}` folded into generic) and Phyrexian
    (`{W/P}` counted as one colored pip). It has no representation for an alternative
    cost, an additional cost, a kicked flag, or a hybrid *payment* decision at
    cast/activation time. `{U/R}` in Slave of Bolas (1090) is parsed as an ordinary
    hybrid pip, which is enough for cost totals but not for recording which half was
    paid.
  - `canPayMana` / `spendMana` / `trySpendMana` spend a parsed printed cost from a
    `ManaPool`. They do not model alternative costs, additional costs, optional
    payments, or paying a hybrid pip one way rather than another.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Trample, Haste, Exalted,
    Dash, Defender, …). It does not enforce any keyword.
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no layer system, no typed
    counter store (so +1/+1 vs -1/-1 cannot coexist correctly), and no "until end of
    turn" modifier list.
  - `isInstantSpeed` / `isPermanentCard` split on `//` and use the front face.
  - `getTargetingSpec` covers only destroy/exile/bounce/fixed-damage for instants and
    sorceries. It cannot express "two target creatures", "target Artifact spell",
    "target permanent card in your graveyard", "target artifact with a mana-value
    condition", "another target permanent", or "target creature you control".
  - `parsePhaseTriggers` recognises upkeep/end-step sentences and only extracts fixed
    draw/life/scry/proliferate; it is display-only and never put on the stack. It does
    not know "beginning of combat" or "day becomes night".
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell.
    It is zone-, trigger-, duration-, mode- and source-blind and scans the whole Oracle
    text. It will tag parts of several cards in this slice incorrectly (see each card).
- `resources/js/pages/Tables/Show.tsx`
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty.
  - `castSpell` applies `parseCardEffects` to a permanent as one inline ETB; there is no
    trigger object and nothing can be responded to. Non-permanents go on a manual stack
    and `applyEffectsBatch` runs the tagged list on resolution.
  - `buildTokenCard` hardcodes a white 1/1 Spirit Soldier (or a Treasure); it cannot
    build a copy token or a Golem copy with type/P/T exceptions.
  - No state-based-action pass, no owner-vs-controller tracking beyond a simple flag, no
    continuous-effect list, no durations, no layered P/T, no counter kinds, no keyword
    grants, no delayed triggers, no phase-trigger engine, no Aura attachment model, no
    "becomes tapped" event bus, no day/night designation, no target-changing effect.
- `resources/js/lib/botEngine.ts`
  - `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`,
    `floatingMana`. `botPower`/`botToughness` = parsed integer + scalar counters.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
    spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only). There is no trigger stack, no
    tokens, no keyword actions, no typed counters, no layers, no alternate costs, no
    optional payments, no delayed triggers, no graveyard-to-battlefield recursion, no
    control-changing effects and no copy tokens.
- `resources/js/lib/cardRules/*` — narrow, card-specific modules (`battlefield-entries`,
  `bloom-tender`, `chosen-mana`, `equipment`, `filtered-mana`, `fixed-mana`,
  `land-search`, `mana-activation`, `recursion-power`, `restricted-mana`, `rhonas`,
  `trigger-stack`, `xenagos`). `trigger-stack.ts` models `PendingTrigger`/`StackEntry`/
  `apnapOrder`/`putTriggersOnStack` for *triggered* abilities only and is not wired into
  either seat. `recursion-power.ts` models graveyard return and eternalize-style copy
  exceptions but is card-scoped, not a general return/reanimation engine.

The cross-cutting gaps this slice exposes are collected at the end of this file.

---

## 1081. Sick and Tired

- **scryfall_id:** `8736f8a2-ee8d-49d2-883f-b22cbe3f3645`
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** common / Urza's Legacy (ULG 66)
- **Oracle text:**

> Two target creatures each get -1/-1 until end of turn.

### Abilities, triggers, statics and choices

1. **Two targets, both mandatory and distinct.** The spell requires exactly two target
   creatures at cast time. The same permanent cannot be chosen for both target slots
   (CR 115.3 / 601.2c), so this is not a "-2/-2 to one creature" spell and not "up to
   two". If fewer than two legal creatures exist when the player wants to cast it, the
   spell cannot be cast. The targets can be controlled by any combination of players,
   including both by the caster, both by an opponent, or one each.

2. **Each target is affected independently.** "Each get -1/-1" produces two separate
   continuous effects, one per target, each lasting until end of turn. They are not a
   single linked effect. If one target becomes illegal before resolution (gains
   hexproof/protection, leaves the battlefield, stops being a creature, phases out),
   the spell still resolves and applies the other -1/-1; it does not fizzle wholesale.
   This is the multi-target resolution rule (CR 608.2b): do as much as possible to the
   remaining legal targets. Only if **all** targets are illegal does the spell fail to
   resolve.

3. **Targeting restrictions are normal targeting.** Each target must be a creature
   (artifact creatures, enchantment creatures, token creatures and creature
   planeswalkers all qualify by their creature type). Hexproof and shroud block the
   appropriate players; protection from black makes a permanent an illegal target
   because the spell is black; ward on a chosen target triggers and must be paid or the
   spell is countered. These checks happen at cast and again at resolution.

4. **-1/-1 until end of turn is a layer-7b continuous effect, not damage and not a
   counter.** It subtracts from power and toughness in the power/toughness-modifying
   layer, after counter layers and after +/+ effects. Consequences that must be right:
   - It can reduce a creature's toughness to 0 or less; the creature is put into its
     owner's graveyard by a state-based action (unless something else, such as an
     indestructible/“can't be sacrificed” style effect that only blocks destruction or
     sacrifice, applies — note indestructible does **not** save a 0-toughness creature
     from the toughness SBA).
   - It does not remove +1/+1 counters and does not remove marked damage. A 3/3 with
     two damage marked and a -1/-1 is a 2/2 with two damage marked and dies.
   - `+1/+1` and `-1/-1` counters annihilate as a state-based action; a temporary
     -1/-1 from this spell is a continuous effect, not a counter, so it never annihilates
     counters.
   - Multiple applications (two copies, or this plus Peppersmoke) stack additively.
   - The effect ends during the cleanup step of the current turn; the cleanup discard
     and "until end of turn" expirations happen together, and the game re-checks SBAs
     afterward.

5. **Copy and cast interactions.** A copy of the spell copies the two targets it was
   given (a copy isn't cast, so no new targets and no ward on the copy). Casting it
   triggers "whenever you cast an instant/sorcery" abilities and increments storm-style
   counts. It is an instant, so it can be cast in response to anything, including combat
   tricks and other removal.

6. **No choice beyond targets.** There is no mode, no X, no optional payment, no
   additional cost. The only decisions are which two distinct creatures to target.

### Human (H) requirements

- Present a two-slot target picker, enforce that the slots are distinct creatures on
  some battlefield, and block casting until both legal targets exist.
- For each slot, honor hexproof/shroud/protection, run ward triggers, and let either
  slot go illegal independently; on resolution apply each surviving -1/-1 separately.
- Apply the modifiers through the shared layer-7b P/T pipeline and shared SBA pass, and
  remove them at end of turn. Do not mutate the printed P/T, the counter scalar, or
  marked damage.

### Bot (B) requirements

- The bot must select two distinct legal targets from the real board (not from its
  fixed `CATALOG`), using the same legality helper as **H**. It must not "double up" on
  one creature.
- It must evaluate the effect as two independent -1/-1s (e.g. killing one 1/1 and
  shrinking a second creature, or killing two 1/1s). It must use the shared P/T/SBA
  resolver so a creature at 0 toughness dies for the bot too.

### Shared primitives required

- Multi-target spells with **distinct mandatory target slots** and per-target
  resolution.
- A real **-1/-1 until end of turn** continuous modifier in the P/T layer, source-linked
  and cleaned up at end of turn (shared with 1087 and 1089 counters).
- The shared state-based-action pass, hexproof/shroud/protection legality and ward.

---

## 1082. Profound Journey

- **scryfall_id:** `fd2dcfe8-ced4-44f2-8268-68035a4d4d58`
- **Cost / CMC:** `{5}{W}{W}` / 7
- **Type line:** Sorcery
- **Colors / identity:** white / `W`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Rebound
- **Rarity / set:** rare / Dragons of Tarkir (DTK 30)
- **Oracle text:**

> Return target permanent card from your graveyard to the battlefield.
> Rebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)

### Abilities, triggers, statics and choices

1. **Target is a permanent *card* in *your* graveyard.** "Permanent card" means a card
   whose front face has at least one permanent card type (artifact, battle, creature,
   enchantment, land, planeswalker). Instant and sorcery cards — and cards whose only
   types are non-permanent — are illegal targets. The card must be in the caster's
   graveyard, not an opponent's, and must be a card (a token that died is not a card and
   isn't there). Targeted from the graveyard, so the target's characteristics are read
   as a card in the graveyard (a double-faced card is judged by its front face unless it
   can be cast/played transformed, which it can't here).

2. **Legality is checked twice.** At cast and again at resolution. If the target card
   leaves the graveyard in response (exiled, returned to hand, reanimated by another
   effect, or the graveyard is emptied), the only target is illegal and the spell does
   not resolve. If it is still there but no longer a permanent card (unusual
   characteristic changes while in the graveyard), same result.

3. **Return to the battlefield under its owner's control.** "Return … to the
   battlefield" uses the card's owner, so the permanent enters under the owner's
   control (normally the caster, since it was in the caster's graveyard, but ownership
   is what matters, not who cast the spell). It is a **new object** with no memory of
   its graveyard existence: it enters untapped unless it says otherwise, summoning
   sickness applies to a creature unless it has haste, and all enters-the-battlefield
   triggers fire and go on the stack. Auras need a legal recipient chosen as they
   enter; if none exists they are put into their owner's graveyard as a state-based
   action. Modal double-faced cards enter front face up.

4. **Rebound — cast-origin gate.** Rebound is a static ability of the card that creates a
   replacement effect on the spell's resolution, plus a delayed triggered ability.
   - It applies **only if the spell was cast from the caster's hand.** If it was cast
     from the graveyard, exile, library, command zone or anywhere else (e.g. via another
     "you may cast" effect), rebound does nothing and the card goes to the graveyard as
     normal when it resolves.
   - Copies of the spell were not cast and did not come from a hand — no rebound.
   - If the spell is **countered**, it did not resolve, so it is never exiled by rebound
     and no delayed trigger is created; it goes to the graveyard.
   - If the spell resolves and is cast from hand, it is **exiled instead of being put
     into its owner's graveyard** as it resolves. A replacement effect that would
     prevent/delay that exile (e.g. an effect that replaces "would be exiled") can stop
     it; in that case no rebound delayed trigger is created. The engine must track
     whether the exile actually happened.

5. **Rebound — the delayed trigger.** When the spell resolves from hand and is exiled,
   the game creates a delayed triggered ability controlled by the spell's caster. It
   triggers **at the beginning of that player's next upkeep** — one specific upkeep, not
   every upkeep. At that trigger's resolution the player **may cast this card from
   exile without paying its mana cost**.
   - "May": the player can decline; the card then simply remains exiled (rebound does
     not return it anywhere).
   - "Without paying its mana cost": the mana cost is not paid; any **additional**
     costs (there are none on this card) would still apply, and alternative/additional
     cost choices are still governed by the card. The normal timing restriction is
     overridden by the permission, so a sorcery may be cast during that upkeep.
   - The recast is a new spell with **new targets chosen as it is cast**; the original
     target is gone. If there is no legal target at that time, the player may decline
     or cannot make the choice; the card stays exiled.
   - Because the rebound cast is **not from hand**, its own rebound does not exile it;
     after it resolves it goes to the graveyard.
   - The delayed trigger exists only if the physical card is still in exile when the
     upkeep begins. If the card left exile before then (moved to hand/graveyard/etc. by
     another effect), the ability has nothing to cast and does nothing.
   - The trigger is put on the stack at the beginning of the upkeep and can be
     responded to (e.g. the card can be exiled from exile, or the upkeep trigger
     countered/stifled). If the trigger is countered or the player declines, no cast.

6. **No other choices.** No modes, no X, no kicker. The only decisions are the target
   and, at the rebound upkeep, whether to recast and with which new target.

### Human (H) requirements

- Present the graveyard as the target zone, filter to permanent **cards**, and allow
  only the caster's own graveyard. Revalidate at resolution and fizzle if the card is
  gone.
- Return the card to the battlefield under its owner's control through the shared
  reanimation path (new object, ETB triggers, Aura handling, summoning sickness).
- Track that this cast came from hand. On resolution from hand, exile the card and
  schedule a single "next upkeep" delayed trigger for the caster. At that upkeep, prompt
  "cast without paying its mana cost?" with new target selection; if declined, leave it
  exiled and remove the pending trigger. Do not allow it to re-rebound.

### Bot (B) requirements

- The bot must target a real graveyard card (own graveyard only) using the same
  permanent-card filter as **H**, not a hardcoded recursion list. It must choose a
  sensible permanent from its real graveyard and revalidate at resolution.
- The bot must honor the same hand-origin gate and the same one-shot "next upkeep"
  permission; if it declines or has no legal target, the card stays exiled. It must not
  treat rebound as "return to hand" or "cast every upkeep".

### Shared primitives required

- Graveyard **card** targeting with a permanent-card type predicate, revalidated at
  resolution.
- A shared **return-to-battlefield** engine (owner control, new-object identity, ETB
  triggers, Aura/SBA handling, summoning sickness) — related to but more general than
  `recursion-power.ts`.
- A **delayed triggered ability** scheduler with a single "next upkeep" wake-up,
  controlled by the casting player, plus cast-origin tracking (hand vs other zone).
- **Cast without paying mana cost** in the cost pipeline (distinct from alternative
  cost), combined with normal additional-cost handling.

---

## 1083. Nexus of Becoming

- **scryfall_id:** `b0f61742-522c-4b36-97db-41d0c412a072`
- **Cost / CMC:** `{6}` / 6
- **Type line:** Artifact
- **Colors / identity:** colorless / colorless (`""`)
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** mythic / The Big Score (BIG 25)
- **Oracle text:**

> At the beginning of combat on your turn, draw a card. Then you may exile an artifact or creature card from your hand. If you do, create a token that's a copy of the exiled card, except it's a 3/3 Golem artifact creature in addition to its other types.

### Abilities, triggers, statics and choices

1. **Beginning-of-combat triggered ability.** It triggers at the beginning of the
   **beginning of combat step** of its controller's turn — every combat, including extra
   combat phases and combats created by additional phases. It triggers once per combat
   step. It goes on the stack and can be responded to. The controller of the trigger is
   the player who controlled Nexus of Becoming at the moment it triggered (last known
   information / controller at trigger time); if Nexus leaves the battlefield before
   resolution, the ability still resolves (it doesn't target Nexus). If it changes
   controller before the trigger is put on the stack, the new controller controls the
   trigger (the ability's controller is determined when it is put on the stack).

2. **Draw is mandatory.** On resolution the controller draws one card. This is a normal
   draw (replacement effects like "if you would draw a card, instead…" apply; decking
   out is handled by the draw rule). The draw happens before the optional exile, so the
   player sees the new card and may choose to exile a card just drawn.

3. **Optional exile from hand.** "Then you may exile an artifact or creature card from
   your hand." This is a choice made during resolution:
   - It is optional; the player may decline and nothing more happens (no token).
   - The card must be **in that player's hand**, and it must be an **artifact card or a
     creature card** (checked by the card's front face / current characteristics in
     hand). Kindred, land, instant, sorcery, enchantment, battle and planeswalker cards
     are not eligible unless they are also artifact/creature.
   - It is a card, not a permanent and not a token.
   - Exiling is not a cost and cannot be responded to in the middle: the entire
     resolution (draw, choose, exile, create token) happens as one resolution; no player
     receives priority between the exile and the token creation.
   - If the chosen card somehow can't be exiled (replacement effect), the "If you do"
     condition fails and no token is created.

4. **"If you do" links the exile to the token.** The token is created only if a card was
   actually exiled this way. The token is created **as a copy of the exiled card** and
   enters the battlefield under the ability controller's control.

5. **Copy effect and its exceptions.** The token copies the exiled card's copiable
   values — name, mana cost and mana value, color, card types, subtypes, supertypes,
   rules text, power/toughness (if any), loyalty (if any), and any copiable
   characteristics — then applies the stated exception:
   - Base power/toughness is **3/3**. The exception sets the token's P/T to 3/3; this
     overrides the copied printed P/T. For a card with a characteristic-defining power/
     toughness ability (e.g. `*/*`), the exception still makes the token 3/3 (the
     exception is applied as part of the copy effect); implementers should verify the
     interaction against CR 707.9 when coding, but the token is a 3/3.
   - It gains the **Golem** subtype and is **an artifact creature in addition to its
     other types**. So an exiled creature card yields a creature that is also an
     artifact; an exiled artifact card yields an artifact creature 3/3 Golem in
     addition to its other types (e.g. an exiled Vehicle becomes a 3/3 Golem artifact
     creature that is still a Vehicle).
   - It keeps the copied color(s). A black creature card yields a black 3/3 Golem
     artifact creature; a colorless artifact yields a colorless 3/3 Golem artifact
     creature.
   - It keeps the copied mana cost and mana value; the exception does not set the cost.
   - It keeps the copied rules text and abilities, including enters-the-battlefield
     triggers, activated abilities, keyword abilities and any characteristic-defining
     abilities not overridden by the 3/3 exception.
   - It is a **token**, not a card. If it leaves the battlefield it ceases to exist;
     it is not a card in any zone.
   - If the copied card is **legendary**, the token is legendary; the legend rule
     applies immediately after it enters (state-based action), which can force a
     sacrifice of the token or the other legendary with the same name.
   - If the copied card is an **Aura**, the token is an Aura and must choose a legal
     recipient as it enters; if none, it is put into the graveyard as an SBA.
   - If the copied card has **daybound/nightbound**, the token enters with that
     characteristic and interacts with the day/night designation.
   - A double-faced card in hand is copied by its front face (it is not being cast
     transformed).

6. **Timing / visibility.** The token enters during the resolution of the trigger; its
   own ETB triggers wait until the next time a player would receive priority, then go on
   the stack above the Nexus trigger as it finishes resolving (APNAP). The token is not
   cast, so "whenever you cast" triggers do not fire for it and kicker/alt-cost choices
   are not made.

7. **No targets.** The ability has no targets, so it cannot be countered by targeting
   it with "counter target ability" only by countering the ability itself; it resolves
   even if every other permanent is gone.

### Human (H) requirements

- Add a beginning-of-combat trigger on the correct step of the controller's turn, put it
  on the stack, and resolve it with priority.
- On resolution, draw, then show the hand filtered to artifact/creature **cards** and
  allow "decline". Only if a card is exiled, build the copy token through the shared
  copy-token factory with the P/T 3/3 and Golem/artifact/creature exception and put it
  onto the battlefield under the controller's control.
- Handle token identity (ceases to exist when it leaves), legendary/Aura/daybound SBAs,
  and ETB triggers with correct APNAP ordering.

### Bot (B) requirements

- The bot must evaluate the same trigger on the same step, draw from its real library
  (not its fixed catalog), and choose whether to exile a real artifact or creature card
  from its real hand. It must not be given a hidden-information advantage: it may only
  use its own hand and the visible game state.
- If it exiles, it must build the same copy token through the same factory; it must not
  substitute a fixed "Golem token" or hardcode the third point. It must use the shared
  comprehensive rules for token identity, legendary rule and ETB triggers.

### Shared primitives required

- A **beginning-of-combat** phase trigger hook (shared phase-trigger engine; currently
  `parsePhaseTriggers` only knows upkeep/end step and is display-only).
- A **draw** action and optional **hand selection/exile** during resolution.
- A general **copy-token factory** that copies full copiable values and applies
  type/P/T/subtype exceptions (the current `buildTokenCard` is hardcoded and cannot do
  this).
- Token identity/SBA handling (legend rule, Aura attachment, daybound/nightbound,
  "ceases to exist") and ETB trigger placement shared by both seats.

---

## 1084. Rakdos Drake

- **scryfall_id:** `75f619f3-37aa-4f37-9df6-f455c0800f87`
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Creature — Drake
- **Colors / identity:** black / `B`
- **Power / toughness / loyalty:** 1 / 2
- **Keywords (catalog):** Flying, Unleash
- **Rarity / set:** common / Iconic Masters (IMA 103)
- **Oracle text:**

> Flying
> Unleash (You may have this creature enter with a +1/+1 counter on it. It can't block as long as it has a +1/+1 counter on it.)

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** It can be blocked only by creatures with flying or reach, and
   it can block only creatures with flying or reach. This must be enforced in the shared
   combat/block-legality resolver for both seats, not approximated by a single
   `cardHasKeyword` check at display time. Flying also matters to any "can block"
   computation (e.g. a ground creature cannot block it) and to effects that grant/remove
   flying (layers).

2. **Unleash (CR 702.101) — an "as it enters" choice, not a trigger.** "You may have this
   creature enter with a +1/+1 counter on it" is a static ability that applies a
   self-replacement effect as the creature enters the battlefield. The choice is made
   **as the permanent enters** (before it is on the battlefield, as part of the entry
   event), not when it is cast and not as a triggered ability. Consequences:
   - It applies on **any** entry from any zone (hand, graveyard, exile, library, command
     zone) and to token copies that enter. It is not tied to casting.
   - If chosen, the creature enters with **one** +1/+1 counter. It is a real counter
     (layer 7d), so it adds +1/+1 and interacts with counter removal and the
     +1/+1/-1/-1 annihilation SBA.
   - If an effect adds counters to it as it enters (e.g. "enters with an additional
     +1/+1 counter"), both apply; the unleash choice is independent of other
     counter-adding replacement effects.
   - If declined, it enters with no counter (unless another effect adds one).

3. **"It can't block as long as it has a +1/+1 counter on it" is a static restriction.**
   It is a continuous ability that checks the creature's current counters:
   - While it has **at least one** +1/+1 counter (from unleash or any other source), the
     creature cannot be declared as a blocker. It can still attack, and it can still be
     blocked normally (subject to flying).
   - If all +1/+1 counters are removed, the restriction turns off and it can block
     again. The restriction is evaluated at declare-blockers time and at any point
     blocking legality is checked; it is not a one-time flag set at entry.
   - The restriction is a "can't block" restriction, not a requirement; it combines with
     other restrictions (e.g. "can't block alone") and with requirements (e.g. "must
     block if able") — restrictions win over requirements, so it cannot be forced to
     block while it has a counter.
   - It does not stop it from being declared as a blocker by an effect that says
     "blocks this turn if able" only if a restriction prevents it; restrictions are
     applied after requirements.

4. **No triggered or activated abilities.** Its rules text is purely keyword statics.
   `parseCardEffects` has nothing to tag; the card is a combat-legality and entry-
   replacement concern.

### Human (H) requirements

- On entry, prompt the controller "enter with a +1/+1 counter?" (including token copies
  and reanimation), apply the choice through the real counter store.
- In the declare-blockers UI, make the creature unselectable as a blocker whenever it has
  one or more +1/+1 counters, recomputed live (removing the last counter re-enables
  blocking). Enforce flying in both attack and block legality.

### Bot (B) requirements

- The bot must make the same unleash choice when the creature enters (an entry event,
  not card-cast), using the same entry-replacement helper as **H**. It should choose
  based on its heuristic but must be able to decline.
- The bot's block-declaration legality must call the same "can block" predicate, which
  reads the real counter store, so it never blocks with a countered Drake and can block
  again if counters are removed. Flying can-block/can-be-blocked must be the same
  shared check.

### Shared primitives required

- A typed **+1/+1 counter store** (not the single scalar `counters`) with the
  +1/+1/-1/-1 annihilation SBA.
- An **"as it enters" / self-replacement choice** hook applied to every entry event,
  including tokens and reanimation (shared with 1083 copy tokens and 1089 counters).
- Shared **flying** and **"can't block" restriction** enforcement in the combat-legality
  resolver used by both seats.

---

## 1085. Nanoform Sentinel

- **scryfall_id:** `3eeae8c3-7939-4c79-92f0-fbdb9c1b71d3`
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Artifact Creature — Robot
- **Colors / identity:** blue / `U`
- **Power / toughness / loyalty:** 3 / 2
- **Keywords (catalog):** none
- **Rarity / set:** common / Edge of Eternities (EOE 71)
- **Oracle text:**

> Whenever this creature becomes tapped, untap another target permanent. This ability triggers only once each turn.

### Abilities, triggers, statics and choices

1. **"Becomes tapped" is an event trigger, not a state check.** The ability triggers when
   the creature transitions from untapped to tapped. It does **not** trigger:
   - when the creature is already tapped and an effect tries to tap it again (it does not
     "become" tapped again);
   - when the creature enters the battlefield tapped (entering tapped is not "becoming
     tapped");
   - when it is untapped and nothing taps it.
   It triggers regardless of **who** causes the tap and **why**: declaring it as an
   attacker (no vigilance), activating a `{T}` ability, paying a tap cost (crew,
   convoke, "tap an untapped creature you control" costs), an opponent's tap effect, an
   effect that taps it as part of resolution, etc.

2. **Once each turn.** "This ability triggers only once each turn" is a restriction on
   the triggered ability. It can trigger at most once per **game turn** (the current
   turn, whoever's turn it is); the count resets at the beginning of each turn. If the
   creature becomes tapped a second time in the same turn, no second trigger. Important
   details:
   - It counts **triggers**, not resolutions. If the first trigger is countered,
     stifled, or has no legal target and is removed from the stack, the ability has
     still triggered once that turn and cannot trigger again.
   - It triggers once per turn even if it becomes tapped, is untapped, and becomes tapped
     again in the same turn.
   - Across two turns it can trigger once in each.

3. **Mandatory trigger with a target.** It is not optional ("whenever", not "you may").
   As the trigger is put on the stack, its controller chooses **another target
   permanent**:
   - "Another" means a permanent other than Nanoform Sentinel itself. It can be any
     permanent type (artifact, creature, enchantment, land, planeswalker, battle) on any
     player's battlefield.
   - It may already be untapped; "untap target permanent" is still legal and simply
     does nothing if it is already untapped.
   - It can be the permanent that caused the tap, but not Nanoform Sentinel.
   - If there is no other permanent on the battlefield, the trigger has no legal target.
     It has still "triggered" for the once-per-turn count, but it is removed from the
     stack and does nothing (CR 603.3b / 603.6). It cannot be made to target itself.
   - The target is chosen when the trigger goes on the stack, and target legality is
     checked again at resolution. If the target becomes illegal (leaves the
     battlefield, phases out, gains protection from the ability if it somehow has a
     color/source — the ability is from an artifact creature with no color of its own
     for protection purposes unless the source has a color; use the source's actual
     characteristics), the ability does not resolve and nothing is untapped.

4. **Trigger timing and stack.** The tap event happens; the trigger is put on the stack
   the next time a player would receive priority. For an attacking creature, it becomes
   tapped as part of declaring attackers, and the trigger is put on the stack in the
   declare-attackers step, so the controller (or an opponent with a response) can untap
   a potential blocker before blockers are declared. If the tap happens during the
   resolution of a spell/ability, the trigger waits until that resolution finishes. The
   trigger can be responded to (e.g. removing the target, countering the ability), and
   it can untap things like lands or other creatures.

5. **Untap is not optional once the target is chosen.** On resolution, untap the target
   permanent. Untapping does not cause "becomes untapped" triggers by itself unless a
   card has such a trigger (none here), and it does not remove summoning sickness.

6. **Controller and source.** The ability's controller is the controller of Nanoform
   Sentinel when the trigger is created/put on the stack. If it changes controller
   between the tap event and the trigger being put on the stack, the new controller
   controls the trigger (CR 603.3a). The once-per-turn counter is per permanent? The
   card says "This ability triggers only once each turn", so it is tied to that
   permanent's ability; if the same card changes zones and becomes a new object, it is a
   new permanent with a fresh "once each turn" restriction (permanent identity matters).

### Human (H) requirements

- Wire a real "becomes tapped" event to every tap source (attack, activation, cost,
  opponent effects), not just to the attack button. Gate it with a per-permanent
  once-per-turn counter that counts triggers, resets each turn.
- On each trigger, require "another target permanent" (exclude Nanoform Sentinel), allow
  untapped targets, and untap the chosen permanent on resolution. Handle no-legal-target
  by removing the trigger while still consuming the once-per-turn count.

### Bot (B) requirements

- The bot must receive the same "becomes tapped" event whenever its Nanoform Sentinel is
  tapped (attacking or otherwise) and must use the same once-per-turn gate. It must
  choose a legal "another target permanent" from the real board and untap it with the
  shared untap operation.
- It must not fire only on attack; tapping to attack, to crew, or via an opponent's
  effect must all count. It must not fire twice in a turn even if tapped twice, and it
  must not consume the trigger on an illegal/no-target attempt differently from **H**.

### Shared primitives required

- A real **"becomes tapped" event bus** emitted from all tap sources (attack,
  activation, costs, effects), plus **"becomes untapped"** for symmetry, shared by both
  seats.
- A **once-each-turn trigger limiter** keyed to permanent identity, counting triggers
  and resetting each turn.
- **"Another target permanent"** targeting and a shared **untap** operation, plus
  triggered-ability stack placement and APNAP ordering (extend `trigger-stack.ts`).

---

## 1086. Overload

- **scryfall_id:** `c91fca91-7296-422e-b251-d571b710ff71`
- **Cost / CMC:** `{R}` / 1 (kicker `{2}`)
- **Type line:** Instant
- **Colors / identity:** red / `R`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Kicker
- **Rarity / set:** common / Invasion (INV 157)
- **Oracle text:**

> Kicker {2} (You may pay an additional {2} as you cast this spell.)
> Destroy target artifact if its mana value is 2 or less. If this spell was kicked, destroy that artifact if its mana value is 5 or less instead.

### Abilities, triggers, statics and choices

1. **Kicker is an optional additional cost chosen at cast (CR 702.33).** As the spell is
   cast, its controller chooses whether to pay the additional `{2}`. Kicker is not a
   triggered ability and does not use the stack; it is part of the cost/payment process
   of casting. The resulting "kicked" status is recorded on the spell object and
   travels with it to resolution.
   - The additional cost is paid in full in addition to `{R}`. If the controller cannot
     pay (or chooses not to), the spell is cast unkicked.
   - Kicker does not change the spell's mana cost or mana value (the mana value is still
     1); it is an additional cost.
   - Once the choice is made and the spell is cast, the kicked status is locked. It can
     be affected only by effects that explicitly say the spell was kicked/copied
     kicked.

2. **Exactly one target artifact.** The spell requires one target artifact, chosen at
   cast, on any player's battlefield. This is a targeting requirement independent of
   the mana-value condition: mana value is **not** a targeting restriction. The player
   may legally target an artifact with mana value greater than the applicable threshold;
   the spell resolves and simply does nothing to it if the condition fails. Target
   legality (hexproof/shroud/protection from red, ward) is checked at cast and again at
   resolution; if the target is illegal at resolution the spell does not resolve (no
   destroy).

3. **Conditional destroy on resolution.** The effect is a single conditional instruction:
   - **Unkicked:** destroy that artifact if its mana value is **2 or less**.
   - **Kicked:** destroy that artifact if its mana value is **5 or less instead.** The
     word "instead" replaces the unkicked threshold; it is still an "if" condition, not
     "destroy it, then check".
   - If the artifact's mana value is above the applicable threshold, nothing happens.
     The spell still resolved and the target was still targeted.
   - Mana value is read **on resolution**, from the artifact's current characteristics.
     (Mana value is normally derived from the mana cost and does not change, but read it
     at resolution for correctness; effects like copying don't change the target's MV.
     For split/DFC artifacts use the mana value rules for the face that's on the
     battlefield.)
   - "Destroy" is the standard keyword action. The shared destroy resolver applies:
     indestructible prevents it, regeneration/replacement/prevention effects apply,
     "dies" triggers fire for the artifact creature/other permanent, and if the target is
     an artifact creature it goes to the graveyard when destroyed. Destroying one
     permanent is one event for "whenever a permanent is destroyed" style triggers.

4. **Kicked status and copies.** A copy of the spell is not kicked (a copy is not cast,
   so no kicker was paid); unless the copy effect says otherwise, its "if this spell was
   kicked" is false and it uses the 2-or-less branch. The kicked status must be a
   property of the stack object, not of the card.

5. **Cast interactions.** Casting the spell (kicked or not) triggers "whenever you cast an
   instant/sorcery", magecraft, storm counts and "whenever you cast a kicked spell"
   style effects. Instant timing allows it in response to artifact activations,
   combat, etc.

6. **No other choices.** Besides kicked and the one target, there is no mode or X.

### Human (H) requirements

- Offer the kicker choice at cast with the actual additional `{2}` cost in the mana
  payment UI; record the kicked flag on the stack object. Disallow kicking if `{2}`
  cannot be paid.
- Require one target artifact (not filtered by mana value), honor targeting legality and
  ward. On resolution, read the target's mana value and apply the correct threshold
  (2 unkicked / 5 kicked) through the shared destroy resolver. Do nothing if the
  condition fails.
- Handle fizzle if the target is illegal at resolution.

### Bot (B) requirements

- The bot must make the same kicker decision and pay the real additional cost from its
  real mana pool; it must record the kicked flag on its stack object.
- It must choose a real artifact target from the real board, not filtered to only cheap
  artifacts (it may target any artifact and waste the spell), and apply the same
  threshold at resolution through the shared destroy check. It must not hardcode "destroy
  any artifact" or "destroy artifact MV ≤ 5" regardless of the kick decision.
- A copy of the spell on the bot's stack must be treated as unkicked.

### Shared primitives required

- **Kicker: optional additional cost + a kicked flag** on the stack object (also needed
  for any other kicker cards), integrated into the cost pipeline.
- **Conditional destroy keyed on mana value** at resolution, using the shared destroy
  and mana-value helpers.
- Target-artifact targeting with normal legality and ward; stack-object property
  plumbing for "was kicked".

---

## 1087. Peppersmoke

- **scryfall_id:** `57f45251-e71e-4601-9b51-dbc08ab036c2`
- **Cost / CMC:** `{B}` / 1
- **Type line:** Kindred Instant — Faerie
- **Colors / identity:** black / `B`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** common / Modern Masters (MMA 92)
- **Oracle text:**

> Target creature gets -1/-1 until end of turn. If you control a Faerie, draw a card.

### Abilities, triggers, statics and choices

1. **Kindred card type and Faerie subtype (CR 308).** "Kindred Instant — Faerie" means
   the card is a Kindred instant with the Faerie creature subtype. This matters:
   - The card itself is a Faerie card (for effects that care about creature types in
     other zones, e.g. "search your library for a Faerie card", "spells you cast that
     share a creature type", etc.).
   - "If you control a Faerie" on resolution checks **permanents you control with the
     Faerie subtype** — normally Faerie creatures (including Faerie tokens), but any
     permanent with the Faerie subtype counts. A changeling permanent is every creature
     type and therefore a Faerie. Kindred non-permanents are not on the battlefield and
     don't count.
   - Being a Kindred spell also means it is not a creature spell and is not a permanent;
     it is an instant for timing and for instant/sorcery triggers.

2. **One target creature.** Choose one target creature (any player's, including the
   caster's) at cast. It must be a creature on the battlefield; legality is checked at
   cast and again at resolution. Hexproof/shroud/protection from black apply (the spell
   is black); ward triggers and must be paid or the spell is countered. If the target is
   illegal at resolution, the spell does not resolve and the whole effect — including the
   conditional draw — does not happen.

3. **-1/-1 until end of turn.** This is the same layer-7b continuous modifier as 1081:
   it subtracts 1 from power and toughness, does not remove counters or marked damage,
   can reduce a creature to 0 toughness and kill it via the toughness SBA (indestructible
   does not prevent the toughness-0 SBA), and expires in the cleanup step. It is applied
   before the Faerie check below (the effect resolves in order).

4. **"If you control a Faerie, draw a card" is a resolution check, not a trigger.**
   - It is checked **during the resolution of the spell, after the -1/-1 has been
     applied**. It is not an intervening-if triggered ability and does not use the stack.
   - If the controller controls at least one Faerie permanent at that moment, they draw
     one card; otherwise they don't.
   - Subtle ordering: state-based actions are **not** checked in the middle of a
     spell's resolution. So if the targeted creature is the controller's only Faerie and
     the -1/-1 reduces its toughness to 0, the controller **still controls that Faerie**
     at the moment the draw check is made (it is a 0-toughness permanent that is about to
     die). The controller therefore draws the card; the creature then dies to the SBA
     when the game next checks. Implementers must not apply the -1/-1, run SBAs, and then
     check for a Faerie — that would wrongly deny the draw.
   - If the controller controls a different Faerie that survives, the draw is
     unconditional on the target's fate.
   - The draw is a normal draw (replacement effects and decking apply). If the draw is
     replaced, the replacement applies.
   - "you" refers to the spell's controller (the caster). If the spell is copied, the
     copy's controller is the copy's controller and checks their own Faeries.

5. **No other choices.** One target; the Faerie condition is automatic (no "may").

### Human (H) requirements

- Target one creature; apply the -1/-1 through the shared layer-7b pipeline. After
  applying the modifier, evaluate "control a Faerie" against the real board state
  **before** running SBAs, then draw if true. Do not gate the draw on the target
  surviving.
- Handle fizzle if the target is illegal at resolution (no -1/-1 and no draw).
- Treat changelings and any Faerie-subtype permanent correctly; include Faerie tokens.

### Bot (B) requirements

- The bot must target a real creature and use the same -1/-1 modifier and draw check as
  **H**. It must count its own real Faerie permanents (including tokens and changelings)
  at the correct point, not a hardcoded list, and it must draw from its real library.
- It must not skip the draw when its own only Faerie is the target and dies, and must not
  draw when it controls no Faerie. Same resolution-order semantics as **H**.

### Shared primitives required

- **Kindred** card type/subtype representation and subtype-based board queries
  (including changeling).
- A real **-1/-1 until end of turn** continuous modifier (shared with 1081).
- Resolution-order-correct **"if you control …" checks** and a **draw** action, with the
  SBA check sequence (apply effect → check condition → then SBAs) exposed as one shared
  resolution step.

---

## 1088. Sideswipe

- **scryfall_id:** `6bd611b7-7bd3-4a76-bd69-34a7235965ae`
- **Cost / CMC:** `{1}{R}` / 2
- **Type line:** Instant
- **Colors / identity:** red / `R`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** uncommon / Champions of Kamigawa (CHK 187)
- **Oracle text:**

> You may change any targets of target Arcane spell.

### Abilities, triggers, statics and choices

1. **Targets a spell on the stack, not a permanent.** "Target Arcane spell" means a
   spell object currently on the stack with the **Arcane** subtype. Arcane is a spell
   subtype (CR 206.3 / the Kamigawa Arcane subtype); only instants and sorceries normally
   have it, but any spell with the Arcane subtype qualifies, including a copy or a spell
   controlled by either player. Sideswipe itself has no Arcane subtype, so it cannot
   target itself. The target must be on the stack at cast and still be there at
   resolution; if it has left the stack (resolved, countered, exiled, ceased to be a
   spell) by resolution, Sideswipe fails to resolve.

2. **The effect is a target-change, not a copy or a retarget of the whole spell.**
   "You may change any targets of target Arcane spell" applies CR 115.7 (effects that
   change targets):
   - For **each** target of the chosen spell, the controller of Sideswipe may choose a
     new target that is legal for that spell/ability, or leave it unchanged. "Any
     targets" means any subset, including none.
   - The number of targets, and which target slots exist, cannot change. You cannot add
     a target to a spell that had none and cannot remove one; you can only replace an
     existing target with another legal one.
   - If the Arcane spell has no targets (e.g. a non-targeting Arcane spell), Sideswipe is
     still a legal cast (the Arcane spell is a legal target) and simply does nothing.
   - The **new target is chosen by Sideswipe's controller**, not by the Arcane spell's
     controller. This is why the card can redirect an opponent's spell.
   - The new target must be legal for the Arcane spell: correct card/permanent/player
     type, still meets any targeting restrictions, hexproof/shroud relative to the
     Arcane spell's controller, protection, "target opponent"/"target creature you
     control" ownership constraints, etc. An illegal new target is not a legal choice.
   - Multi-target spells: each slot is handled independently; you can change one and
     leave another.

3. **Ward and "becomes the target" interactions.** Changing a target can make a permanent
   become the target of a spell. Ward ("whenever this permanent becomes the target of a
   spell or ability an opponent controls") triggers for the new target if the Arcane
   spell is controlled by an opponent of that permanent's controller; the Arcane spell's
   controller must pay or the Arcane spell is countered. The retarget itself is an
   effect of Sideswipe, but the resulting "becomes the target" event is real and must be
   emitted. Protection/hexproof are checked as part of choosing a legal new target, and
   "protection" does not by itself remove an already-chosen target here — it prevents
   choosing it.

4. **Ordering with other target-change effects.** Multiple target-changing effects apply
   in the order they resolve; the last one applied determines the target (CR 115.7b).
   Sideswipe changes the target from its current value; it does not "remember" the
   original. If another effect changes targets after Sideswipe, that later change wins.

5. **Timing and priority.** Sideswipe is an instant; it is cast while the Arcane spell is
   on the stack and resolves before it (stack). It requires priority and a legal Arcane
   spell target. It cannot be cast before the Arcane spell is cast. If the Arcane spell
   is copied, the copy is a separate spell and can be targeted separately.

6. **No other choices.** The only decisions are the Arcane spell target and, for each of
   that spell's targets, whether/how to change it.

### Human (H) requirements

- Allow targeting only spells on the stack that have the Arcane subtype, from either
  player. On resolution, present the chosen spell's current target slots and let the
  player optionally replace each with a legal target; validate every new target against
  the Arcane spell's own targeting requirements and the current board (hexproof,
  protection, controller constraints).
- Emit "becomes the target" (ward) for changed targets; handle the Arcane spell being
  illegal at resolution (Sideswipe does nothing). Do not change the number of targets or
  the spell's modes.

### Bot (B) requirements

- The bot must be able to target the same stack spells (its own or an opponent's Arcane
  spell) and perform the same per-slot retarget with legality revalidation, using the
  same target-change helper as **H**. It must evaluate whether redirecting an opponent's
  Arcane spell is worthwhile and must not be limited to a fixed list.
- Ward triggers from retargeting must be handled for the bot and by the bot
  (deciding whether to pay), and the bot must handle its Arcane spell being retargeted by
  an opponent's Sideswipe through the shared stack/target model.

### Shared primitives required

- **Spell-on-stack targeting** with subtype (Arcane) filtering, including copies and
  opponent-controlled spells.
- A **target-change effect (CR 115.7)**: per-slot replacement, legality revalidation
  against the target spell's requirements, "becomes the target" event emission (ward),
  and correct ordering with other target-change effects.
- Shared stack-object target storage; both seats must mutate the same representation.

---

## 1089. Sunrise Cavalier

- **scryfall_id:** `3d0081b1-40fd-44ad-b154-efe2f27fed6b`
- **Cost / CMC:** `{1}{R}{W}` / 3
- **Type line:** Creature — Human Knight
- **Colors / identity:** red, white / `R,W`
- **Power / toughness / loyalty:** 3 / 3
- **Keywords (catalog):** Haste, Trample
- **Rarity / set:** uncommon / Innistrad: Midnight Hunt (MID 244)
- **Oracle text:**

> Trample, haste
> If it's neither day nor night, it becomes day as this creature enters.
> Whenever day becomes night or night becomes day, put a +1/+1 counter on target creature you control.

### Abilities, triggers, statics and choices

1. **Haste (CR 702.10).** It ignores summoning sickness: it can attack and use `{T}`
   abilities the turn it comes under its controller's control. Haste is an ability that
   can be removed by effects (layer 6); if removed before the turn it would be able to
   attack normally, summoning sickness applies. Enforce in the shared can-attack/
   can-activate check, not by a UI-only flag.

2. **Trample (CR 702.19).** When assigning combat damage from a blocked creature with
   trample, it must assign lethal damage to each blocker (accounting for deathtouch,
   damage already marked, and protection/indestructible — lethal is "would be destroyed
   by the damage", and for indestructible a large enough amount is still required for
   trample to overassign), then may assign the excess damage to the player/planeswalker
   it is attacking. The excess-damage assignment is a choice made in the combat damage
   step; it must be enforced by the shared combat-damage assignment engine for both
   seats, not approximated in the bot's aggregate `defendAgainst` heuristic.

3. **"If it's neither day nor night, it becomes day as this creature enters" is a
   replacement/static entry effect (CR 731).** As Sunrise Cavalier enters the
   battlefield:
   - If the game currently has **neither** the day designation nor the night
     designation, the day/night state becomes **day**.
   - If the game is already **day** or already **night**, nothing changes (it does not
     flip).
   - This is not a triggered ability and does not use the stack; it happens as the
     creature enters.
   - It applies on **any** entry (cast, reanimation, token copy) because it is "as this
     creature enters", not "when you cast it".
   - Setting day from "neither" is **not** a "day becomes night or night becomes day"
     event, so it does **not** trigger the card's own third ability.
   - The day/night designation is game-global and shared with daybound/nightbound
     cards; exactly one designation can be active.

4. **The day/night state machine (CR 731).** For 100% support the engine must implement
   the global designation and its transitions, because the third ability triggers on
   them:
   - While it is **day**, it becomes **night** under the turn-based transition condition
     (the previous turn's active player cast no spells); while it is **night**, it
     becomes **day** under the complementary condition (the previous turn's active
     player cast two or more spells). The designation can change at most once per turn.
     The engine must track spells cast per turn and check at the beginning of each turn
     (verify the exact wording of CR 731.2 when implementing).
   - Daybound/nightbound permanents also establish and transform with the designation;
     those transformations are separate but coupled. Sunrise Cavalier is neither
     daybound nor nightbound, so its own card does not transform.
   - The designation is not a property of a permanent; it is game state, and it persists
     even if all day/night-related permanents leave.

5. **"Whenever day becomes night or night becomes day" triggered ability.** It triggers on
   each designation **change** in either direction:
   - It triggers only if Sunrise Cavalier is **on the battlefield** at the moment the
     designation changes (it is a triggered ability of the permanent). If it is not on
     the battlefield then, no trigger. A change that happens before it enters (including
     the day-setting from "neither" on entry) does not trigger it.
   - Both directions are covered by the single ability; it triggers once per change, not
     twice.
   - The change is a turn-based action at the beginning of a turn; the trigger is put on
     the stack when a player next receives priority and can be responded to.
   - Multiple Sunrise Cavaliers each trigger separately.
   - Controller: the player who controls the Cavalier when the ability triggers controls
     the trigger.

6. **Target and effect of the trigger.** "Put a +1/+1 counter on target creature you
   control."
   - Target is chosen as the trigger is put on the stack: a creature controlled by the
     trigger's controller ("you"). It can be Sunrise Cavalier itself.
   - If the controller controls no creature at that moment, the trigger has no legal
     target and is removed from the stack (it still triggered).
   - Target legality is checked again at resolution; if the target has left the
     battlefield or changed controller, the ability does not put a counter.
   - It is a real +1/+1 counter (layer 7d), with counter interactions and the
     +1/+1/-1/-1 annihilation SBA. It is not a temporary pump and does not expire at end
     of turn.

7. **No other choices.** Besides the trigger's target, there is no mode or optional
   payment.

### Human (H) requirements

- Implement haste and trample in the shared legality/damage engines (not as display
  text).
- Maintain the global day/night designation with per-turn spell counts and the once-per-
  turn transition; on entry, set day only if neither. Show the current designation to
  the player.
- On each day↔night change, if the Cavalier is on the battlefield, put the trigger on the
  stack, require a target creature you control, and put a real +1/+1 counter on
  resolution (removing the trigger if no legal target).

### Bot (B) requirements

- The bot must know and use the same global day/night state; its entry of a Cavalier must
  set day only from "neither". It must receive the same transition events (including
  transitions caused by its own or the opponent's spells cast per turn).
- It must trigger once per change when it controls a Cavalier, choose a real creature it
  controls, and add a real +1/+1 counter through the shared counter store. It must not
  approximate day/night as a per-card flag or ignore opponent-caused transitions.

### Shared primitives required

- A **global day/night state machine** (CR 731): designation, per-turn spell tracking,
  once-per-turn transition, and a **designation-change event** that triggers abilities.
- An **"as this enters" static/replacement hook** for setting the designation from
  "neither" (shared with other day/night cards).
- A typed **+1/+1 counter** store and layer-7d handling (shared with 1084/1083).
- Shared **haste** and **trample** enforcement in combat legality/damage assignment.

---

## 1090. Slave of Bolas

- **scryfall_id:** `b3947ce7-0a14-41d0-9b8f-ee6d62c460fa`
- **Cost / CMC:** `{3}{U/R}{B}` / 5
- **Type line:** Sorcery
- **Colors / identity:** black, red, blue / `B,R,U`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** uncommon / Archenemy: Nicol Bolas (E01 86)
- **Oracle text:**

> Gain control of target creature. Untap that creature. It gains haste until end of turn. Sacrifice it at the beginning of the next end step.

### Abilities, triggers, statics and choices

1. **Cost `{3}{U/R}{B}`.** The `{U/R}` is an ordinary hybrid mana symbol: it can be paid
   with one blue **or** one red mana. The card's colors are black, red and blue (all
   colors of the symbols); its color identity is `B,R,U`. Mana value is 5. Implementers
   must record which half of `{U/R}` was paid only if some other effect cares; the spell
   itself does not.

2. **One target creature.** Choose one target creature (any player's, including the
   caster's) at cast. It must be a creature; legality is checked at cast and again at
   resolution. Hexproof/shroud/protection apply — the spell is black, red and blue, so
   protection from any of those colors makes the target illegal; ward triggers and must
   be paid or the spell is countered. Sorcery timing applies (main phase, empty stack,
   your turn), unless another effect grants flash; if cast at instant timing through
   such an effect, it still resolves normally. If the target is illegal at resolution,
   the spell does not resolve: no control change, no untap, no haste, no delayed
   sacrifice trigger.

3. **Gain control — an indefinite control-changing continuous effect (CR 613 layer 2).**
   On resolution the caster gains control of the target creature. This is **not** "until
   end of turn"; the caster keeps control indefinitely (until another control-change
   effect or the creature leaves the battlefield). Details:
   - Control and **ownership are different**: the creature still has its owner (the
     player who started with the card). If it dies or is sacrificed, it goes to its
     **owner's** graveyard, not the caster's.
   - The control change applies in layer 2 and can be overridden by a later control
     effect (the most recent control effect wins) and interacts with "you control"
     checks immediately.
   - Gaining control does **not** grant summoning sickness by itself, but the normal
     rule applies: a creature can't attack or use `{T}` abilities unless it has been
     under its controller's control continuously since that player's most recent turn
     began, or it has haste. Because this creature just changed controllers, it would
     normally be unable to attack/activate until the caster's next turn — which is why
     the next instruction grants haste.
   - Control change is not a zone change; the same object continues to exist, so
     counters, marked damage, Auras/Equipment and other attached permanents, and "until
     end of turn" effects on it persist. Auras/Equipment controlled by the old
     controller stay attached (attachment is independent of control).
   - If the creature is legendary and the caster already controls a legendary permanent
     with the same name, the legend rule applies as a state-based action immediately
     after the control change; the caster chooses one to keep.
   - The control change does not copy the creature; if the target is a token, the caster
     gains control of that token.

4. **Untap that creature (part of resolution).** Untap it as part of the same
   resolution. If it is already untapped, nothing happens. Untapping does not remove
   summoning sickness. This is a one-time untap at resolution; it is not a continuous
   "untaps during untap step" effect.

5. **"It gains haste until end of turn."** Grant haste to the creature until end of turn
   (layer 6, ability-granting continuous effect). This is what lets the stolen creature
   attack or use `{T}` abilities this turn despite the control change. If the creature
   already has haste, redundant. The grant expires in the cleanup step. If the creature
   leaves and returns, it is a new object and does not retain the granted haste (the
   grant was tied to the old object; no "until end of turn" effect follows it to a new
   object).

6. **Delayed triggered ability: "Sacrifice it at the beginning of the next end step."**
   On resolution the spell creates a delayed triggered ability controlled by the spell's
   controller. It triggers at the beginning of the **next end step** (the first end step
   to begin after the ability is created) and, on resolution, its controller sacrifices
   that creature.
   - The trigger uses the stack and can be responded to (the creature can be sacrificed
     or removed in response, or the trigger countered/stifled).
   - "Sacrifice it" requires the ability's controller to sacrifice the creature **as it
     exists at that time**. If the creature has left the battlefield, there is nothing to
     sacrifice and the trigger does nothing. If it has changed controllers again, the
     ability's controller cannot sacrifice a permanent they don't control; the
     instruction does nothing (it does not force another player to sacrifice). If a
     replacement/“can't be sacrificed” effect (e.g. "you can't sacrifice permanents")
     applies, the sacrifice is prevented.
   - It is a **sacrifice**, not a destroy: indestructible does not prevent it,
     regeneration does not replace it, and "whenever a creature is sacrificed"/"dies"
     triggers fire. The permanent goes to its **owner's** graveyard (owner, not the
     controller who sacrifices it).
   - If the creature is a token, sacrificing it moves it to the graveyard (then it
     ceases to exist as an SBA).
   - "The next end step" is the next end step of the current turn if the spell resolves
     before it (typical, since it is a sorcery cast in a main phase); if the spell
     resolves during an end step (only possible via an effect allowing instant/sorcery
     timing), the current end step's beginning may already have passed, so the next end
     step is the following turn's. The engine must schedule the first end step that
     begins after the delayed ability is created.
   - If the spell is countered, no delayed ability is created.
   - If the spell is copied, the copy's controller gets their own control change and
     their own delayed sacrifice; the effects are independent (the copy can target the
     same or another creature).

7. **No other choices.** Besides the target, there is no mode, X, or optional payment.

### Human (H) requirements

- Target one creature, then on resolution change control to the caster (layer 2,
  owner-vs-controller tracked separately), untap it, and grant haste until end of turn.
- Create a single delayed trigger for "the next end step" that, on resolution, asks the
  spell's controller to sacrifice the creature; handle the creature having left the
  battlefield, changed controllers, or being protected from sacrifice. Use the shared
  sacrifice action (owner's graveyard, sacrifice triggers). Apply the legend rule if
  relevant.

### Bot (B) requirements

- The bot must target a real creature and receive the same control change (moving it into
  its own battlefield state with the correct owner recorded), untap, and haste grant.
  It must not treat the control change as "until end of turn" and must not change
  ownership.
- The bot must schedule the same "next end step" delayed sacrifice and execute it
  through the shared sacrifice action, respecting control/zone changes and "can't be
  sacrificed" effects. If an opponent casts Slave of Bolas on a bot creature, the bot
  must lose control correctly and the delayed trigger must sacrifice the creature.

### Shared primitives required

- A real **control-change continuous effect** (layer 2) with **owner vs controller**
  tracked separately and identity preserved across the change (shared with any theft
  effects); legend-rule/SBA integration.
- **Untap** and **haste-until-end-of-turn** (layer 6 grant) primitives with cleanup.
- A **delayed triggered ability** scheduler keyed to "next end step" (shared with 1082's
  next upkeep delayed trigger), plus the shared **sacrifice** action (owner's graveyard,
  "can't be sacrificed", sacrifice/dies triggers).
- Hybrid **payment** choice `{U/R}` recorded in the cost pipeline (only if another card
  needs it; the cost total already parses).

---

## Cross-cutting gaps exposed by this slice

The ten cards are individually small, but together they require a large share of the
engine that does not exist yet. None may be implemented as a bot-only approximation.

1. **Multi-target and per-slot resolution.** Sick and Tired needs two distinct mandatory
   target slots whose effects resolve independently (one illegal target does not fizzle
   the other), and Sideswipe needs per-slot target replacement on a spell on the stack.
   `getTargetingSpec` can express none of this.

2. **Real target-changing effects.** Sideswipe requires CR 115.7 retargeting: choose a new
   legal target per slot, revalidate against the Arcane spell's own requirements, emit
   "becomes the target" (ward), and order correctly with other target-change effects.
   There is no target-change model today.

3. **Typed counters and layering.** Rakdos Drake's +1/+1 counter and can't-block
   restriction, Sunrise Cavalier's +1/+1 trigger and trample, and the -1/-1 modifiers
   from Sick and Tired and Peppersmoke all need a real counter store and layer-7b/7d
   continuous effects with end-of-turn cleanup. The scalar `counters` plus
   `getEffectiveCreaturePower` model cannot represent counters vs counters or temporary
   P/T.

4. **Triggered-ability engine and event bus.** "Becomes tapped" (Nanoform Sentinel),
   beginning of combat (Nexus of Becoming), day/night change (Sunrise Cavalier), and
   delayed "next upkeep"/"next end step" (Profound Journey, Slave of Bolas) all need one
   shared trigger engine with APNAP ordering, once-per-turn limiters, event emission,
   and delayed-trigger scheduling. `trigger-stack.ts` is a start but is unwired, has no
   event bus and no delayed triggers.

5. **Zone-change and entry events.** Profound Journey returns a card from the graveyard
   to the battlefield (new object, ETB triggers, Aura handling); Nexus of Becoming exiles
   from hand and copies a card; Rakdos Drake's unleash and Sunrise Cavalier's day-setting
   are "as it enters" effects. A real zone-change event and entry-replacement hook is
   required, plus cast-origin tracking (hand vs other zone) for rebound.

6. **Copy-token factory.** Nexus of Becoming creates a token copy of an exiled card with
   type and P/T exceptions (3/3 Golem artifact creature in addition to other types). The
   hardcoded `buildTokenCard` cannot copy arbitrary cards, apply exceptions, copy rules
   text/keywords/P-T/loyalty, or produce tokens with correct identity.

7. **Global game state: day/night.** Sunrise Cavalier requires the CR 731 day/night
   designation with per-turn spell counting, once-per-turn transitions, and shared
   daybound/nightbound coupling. No day/night state exists.

8. **Control changes and ownership.** Slave of Bolas requires a layer-2 control change
   with owner tracked separately from controller, an indefinite (not end-of-turn)
   duration, untap, a haste grant, and a delayed sacrifice to the owner's graveyard.
   There is no control-change effect model.

9. **Optional/additional/alternative costs.** Overload's kicker (optional additional cost
   + kicked flag) and the hybrid `{U/R}` payment on Slave of Bolas need one cost
   pipeline that separates cost payment from resolution and records cast-mode decisions.
   `parseManaCostDetailed` only parses a printed front-face cost.

10. **Keyword enforcement.** Flying (Rakdos Drake), haste and trample (Sunrise
    Cavalier, Slave of Bolas grant), and the can't-block restriction (Rakdos Drake) must
    be enforced in the shared combat/damage/activation resolvers, not by `cardHasKeyword`
    alone.

11. **Resolution-order-sensitive conditions.** Peppersmoke's "if you control a Faerie"
    draw must be evaluated during resolution **before** SBAs (so a self-killed lone Faerie
    still draws), and Overload's mana-value condition must be evaluated at resolution.
    The engine needs an explicit resolution order and an SBA checkpoint boundary.

## Verification

- Rows were read with `sed -n '1082,1091p' database/card-rules/coverage.csv` (data rows
  1081–1090; header excluded), confirming exactly the ten names/scryfall_ids in the table
  above with no neighbours. All ten have `batch = 11` and `status = pending`.
- Each scryfall_id was resolved in `storage/app/database.sqlite` (table `cards`) via a
  read-only `node:sqlite` script; all ten resolved to exactly one row.
- Oracle text, type lines, costs, CMC, colors, color identity, P/T and keywords quoted
  above are copied verbatim from those catalog rows.
- This file is audit-only. No application code, ledger row, parser or test was changed.
