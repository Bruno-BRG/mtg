# Batch 007 — slice 07 (rows 661–670)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 661–670 (1-based, header excluded; CSV lines 662–671, batch 7).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog (including line breaks).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

| Row | Name |
| --- | --- |
| 661 | Rootborn Defenses |
| 662 | Marketback Walker |
| 663 | Mourning Thrull |
| 664 | Vulture, Scheming Scavenger |
| 665 | Nethergoyf |
| 666 | My Undead Horde Awakens |
| 667 | Lore Weaver |
| 668 | Gravitational Shift |
| 669 | Brighthearth Banneret |
| 670 | Drill Too Deep |

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`,
`resources/js/lib/cardRules/*` and the tabletop state in `resources/js/pages/Tables/Show.tsx`.

Important baseline facts for this slice (checked in the repository):

- `TabletopCardItem` / `CardInstance` stores `{ uid, card, finish, tapped, counters: number,
  summoningSick? }` and `BotPermanent` stores `{ key, tapped, sick, counters: number }`. There is a
  single scalar `counters`; it is reused for +1/+1 counters, planeswalker loyalty and (by
  `proliferate`) any permanent with `counters > 0`. There is no counter kind, so charge, +1/+1 and
  −1/−1 counters cannot be distinguished.
- `parseCardEffects(card)` is zone-, trigger-, duration- and target-blind. `castSpell` runs it over
  the whole Oracle text of every permanent as if it were one ETB (`Show.tsx` `castSpell` →
  `applyEffectsBatch`). Concrete misfires in this slice:
  - **Rootborn Defenses**: the reminder text `create a token that's a copy of a creature token you
    control` matches the `create_token` regex, so casting it would create one bogus token named from
    `extractTokenName("that's a copy of a creature")`; the real populate choice and the
    indestructible grant are lost.
  - **Marketback Walker**: `draw a card for each +1/+1 counter on it` matches the `draw` regex, so
    the dies trigger would be applied as an ETB drawing exactly 1, and the real X counters are never
    set.
  - **Lore Weaver**: `Target player draws two cards` matches the `draw` regex, so casting the
    creature would draw two cards immediately for the caster; the real activated ability, target
    player and Partner-with trigger are lost.
  - **Drill Too Deep**: `Destroy target artifact` matches the destroy branch of
    `parseCardEffects`, so the spell would always act as mode 2 (and `getTargetingSpec` does not
    filter to artifacts); the charge-counter mode and the "choose one" are lost.
  - **Brighthearth Banneret**: neither the subtype cost reduction nor Reinforce is parsed; the
    reminder text `Put a +1/+1 counter on target creature` is not a recognised effect. The card
    would be a vanilla 1/1.
  - **Gravitational Shift**, **Vulture**, **Mourning Thrull**, **Nethergoyf** and **My Undead Horde
    Awakens** produce no parsed effects, so they currently do nothing at all.
- `getTargetingSpec` only knows destroy/exile/bounce/fixed-damage for instant/sorcery cards. It has
  no player targets, no subtype filters ("Spacecraft or Planet you control", "artifact"), no
  graveyard targets, no controller requirements and no "may"/optional targeting.
- Keyword handling is text-based (`cardHasKeyword` reads the printed `keywords` field or Oracle
  text). Nothing grants or removes keywords; `P/T` is computed inline as `base + counters`
  (`getEffectiveCreaturePower` clamps power at 0; `botPower`/`botToughness` use base + counters).
  There is no layers engine, no continuous-effect list, no timestamp/dependency ordering and no
  duration/expiry bookkeeping.
- The bot engine has no stack, triggers, priority, attachments, marked damage, graveyard
  characteristics or card types. Its combat is the heuristic `defendAgainst`, which knows only a
  `flying` attacker-selection check and a `lifelink` flag; it has no blocker declaration, no first
  strike/reach/menace legality, no trample assignment and no damage-event hooks. Bot `hasKeyword`
  scans Oracle text only, so granted flying is invisible to it.
- Neither seat tracks an owner distinct from controller, a linked-ability designation, a scheme
  zone/deck, a partner pairing, an escape/madness marker or a spell's X value.

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Generic triggered abilities: event subscription, trigger-to-stack, APNAP ordering, intervening-if checks on trigger and resolution, source-on-battlefield check, last-known information | MISSING | Only one-off helpers (`battlefield-entries`, `recursion-power`, `xenagos`, `rhonas`, `land-search`) and display-only `parsePhaseTriggers`. No event bus and no general trigger stack. |
| `TRIGGER_SELF_ETB` | "When this permanent enters" as a real trigger, separate from cast resolution, firing on every entry path (cast, blink, reanimate, populate) | MISSING | ETB text is applied inline in `castSpell`/`applyEffectsBatch`; land entries skip effects entirely. Nothing can be responded to. |
| `TRIGGER_DIES` | "When this creature dies" (battlefield → graveyard from any cause), with last-known controller and source | MISSING | Removal is an ad-hoc state edit (`removeOwnPermanent`, `sendFromBattlefield`, `moveCard`); no death event is emitted. |
| `TRIGGER_END_STEP` | "At the beginning of your end step" as a real trigger that uses the stack | PARTIAL | `parsePhaseTriggers` recognises upkeep/end-step sentences but only extracts fixed draw/life/scry/proliferate; its result is display-only and never put on the stack. |
| `ATTACK_TRIGGER` | "Whenever this creature attacks" fired from the declare-attackers step, independent of combat damage/blocking | MISSING | Attacks are a bot heuristic; the human seat records attackers but emits no attack event. |
| `TRIGGER_DAMAGE` | "Whenever this source deals damage" fired once per damage event, for combat and noncombat damage, with the amount dealt | MISSING | `defendAgainst` computes aggregate damage; no per-source damage event exists. |
| `CONTINUOUS_LAYERS` | Continuous-effect engine with CR 613 layers, timestamps, dependencies and durations | MISSING | P/T is `base + counters`; abilities are read only from printed text. No effect list at all. |
| `SBA_ENGINE` | State-based actions: 0-or-less toughness, lethal marked damage, legend rule, counter annihilation, Aura legality, Saga, indestructible interaction | MISSING | Death is decided inline per effect; no SBA pass. |
| `LKI` | Last-known information for objects that left the battlefield (power, toughness, counters, controller, types) | MISSING | Objects are removed from arrays; nothing snapshots characteristics. |
| `COUNTER_TYPED` | Per-permanent counters stored by kind (charge, +1/+1, −1/−1, lore, …) with counts and characteristic derivation | MISSING | One scalar `counters`. Charge counters in particular cannot be represented. |
| `COUNTER_ANNIHILATE` | +1/+1 and −1/−1 counter pairing removal as a state-based action | MISSING | No counter kinds, so no annihilation. |
| `ETB_WITH_COUNTERS` | "This creature enters with X +1/+1 counters" as an as-enters replacement, with X from the cast | PARTIAL | `getInitialBattlefieldCounters` only seeds planeswalker loyalty and a Great Henge bonus; no X and no +1/+1 seed. |
| `VARIABLE_X` | Choosing X at cast, paying `{X}` costs, and remembering X for ETB/effects | PARTIAL | `parseManaCostDetailed` only sets a `hasX` flag; casting never asks for X and never spends for it. |
| `POPULATE` | Populate keyword action: choose a creature token you control, then create a token that is a copy of it | MISSING | No populate, no token-copy creation; `create_token` invents a hardcoded 1/1 white `Spirit Soldier`/Treasure. |
| `TOKEN_CREATE_TYPED` | Create a token with full printed characteristics (color, supertypes, types, subtypes, P/T, keywords, abilities) and a distinct token identity | PARTIAL | `buildTokenCard` hardcodes white 1/1 `Spirit Soldier` (flying only for that exact name) or Treasure; all other descriptors are ignored. |
| `COPY_VALUES` | Copiable values (name, mana cost, color, types, subtypes, rules text, P/T, loyalty) and copying a permanent/token, excluding counters/status/attachments | MISSING | No copy effect anywhere. |
| `INDESTRUCTIBLE` | Indestructible keyword: prevent destruction by damage and by "destroy" effects; still dies to sacrifice, exile, 0 toughness, legend rule | MISSING | Not modelled; destruction just removes the permanent. |
| `KEYWORD_GRANT_EOT` | Grant a keyword to a resolved, locked-in set of permanents until end of turn, expiring in cleanup | MISSING | No temporary ability grants; `cardHasKeyword` reads printed text only. |
| `HYBRID_MANA` | Color/color hybrid mana payable with either half | EXISTS | `parseManaCostDetailed` builds `hybrid` pairs and `solveHybridExact` pays them. |
| `KEYWORD_FLYING` | Flying as an evasion ability (attacker can only be blocked by flying/reach; can block flyers) | PARTIAL | `cardHasKeyword` detects it; only `defendAgainst`'s attacker selection uses it. No block legality. |
| `COMBAT_EVASION` | Combat evasion legality: flying/reach pairing, menace, protection, "can't block", "can't be blocked" | PARTIAL | Bot heuristic only; the human seat has no blocker declaration. |
| `COMBAT_BLOCKS` | Blocker declaration, attacker↔blocker pairs, blocking order, "is blocked" status | MISSING | Only the bot's aggregate `defendAgainst`; no pairs and no human blocking. |
| `DAMAGE_EVENTS` | Per-source, per-recipient damage events with amount actually dealt (after prevention/replacement) | MISSING | Damage is an aggregate life subtraction or immediate destroy. |
| `SUBTYPE_QUERY` | Read supertypes/types/subtypes from `type_line` and answer "is a Villain", "is a Spacecraft/Planet", "is an artifact" | PARTIAL | Only `type_line.toLowerCase().includes('creature'/'land')`; no parsed subtype set. |
| `PT_CHARACTERISTIC_DEFINING` | Characteristic-defining P/T (`*`, `1+*`, "equal to the number of …") recomputed continuously in layer 7a | MISSING | `getEffectiveCreaturePower` parses the printed integer and adds counters; `*` becomes 0. |
| `TYPES_COUNT` | Number of distinct card types among cards in a graveyard (CR 300 card types) | MISSING | No card-type extraction and no distinct counting. |
| `GRAVEYARD_CARD_FILTER` | Filter/target cards in a graveyard by type, name, controller and count | PARTIAL | `recursion-power.ts` returns one chosen graveyard card to hand; `graveyard` is otherwise a passive list. |
| `CAST_FROM_GRAVEYARD_ALT` | Escape: cast a card from its owner's graveyard for an alternative cost, with an additional exile-from-graveyard cost and timing rules | MISSING | No alternative costs and no cast-from-graveyard path. |
| `ADDITIONAL_COST_EXILE_ANY_NUMBER` | Additional cost: exile any number of other cards from your graveyard, with a threshold on the set (four or more card types) | MISSING | No additional-cost chooser and no graveyard multi-select. |
| `ZONE_EVENTS` | Enters/leaves/dies/sacrifice/discard/exile events with source identity and origin zone | PARTIAL | Cards are moved explicitly (`moveCard`, `sendFromBattlefield`, `sacrificeForLandSearch`, `counterStackItem`); no event publication. |
| `SCHEME_ENGINE` | Archenemy scheme deck and scheme zone: set in motion, face-up ongoing scheme, abandon (= turn face down, bottom of scheme deck) | MISSING | There is no scheme deck, scheme zone or Archenemy mode anywhere. |
| `LINKED_ABILITY` | Linked abilities/designations ("a creature put onto the battlefield with this scheme") that survive across zones | MISSING | No object identity/link tracking; objects are plain cards in arrays. |
| `TARGET_GRAVEYARD_CARD` | Choose a card in a graveyard as a target, with owner/controller and type filters | PARTIAL | `recursion-power.ts` has a card-specific graveyard return; no general graveyard targeting. |
| `PARTNER_WITH` | Partner with [name]: deck/commander pairing and an ETB trigger that lets a target player search their library for the named card, reveal it, put it into hand, then shuffle | MISSING | `chosen-mana.ts` only mentions passing partner identities as a unioned string; no pairing validation and no named search trigger. |
| `COMMANDER_PAIR` | Two commanders in the command zone under the partner rule, with per-commander tax and identity union | PARTIAL | Commander cast count exists, but no legal-pair validation and no partner-specific command-zone handling. |
| `TARGET_PLAYER` | Choose a player (any player, an opponent, "target player") as a target, with legality and multiplayer seats | MISSING | `TargetingSpec` has no player target; effects act on the caster. |
| `LIBRARY_SEARCH_BY_NAME` | Search a chosen player's library for a card by exact name, reveal it, put it into hand, then shuffle; support fail-to-find | PARTIAL | `land-search.ts` searches only for exact hardcoded land names; the tutor dialog handles generic land search. No name search. |
| `LIBRARY_SHUFFLE` | Shuffle a library after a search | EXISTS | `shuffleArray` in `Show.tsx`; `finishLandSearch` and the tutor close handler both shuffle. |
| `COST_REDUCTION_CONDITIONAL` | Reduce the generic part of a spell's total cost by {1} when the spell has an Elemental or Warrior subtype and its caster controls the source | MISSING | Only a greatest-power reduction helper (`applyGreatestPowerCostReduction`) for one card. |
| `COST_MODIFIER_PIPELINE` | Ordered total-cost computation: base + increases + reductions (generic only, floor 0), additional costs, alternative costs | MISSING | `canPlayCardNow` compares total mana to the printed cost; no modifier stage. |
| `ACTIVATED_ABILITY_ENGINE` | Non-mana activated abilities on the battlefield and in other zones (hand/graveyard), with costs, targets, timing and priority | PARTIAL | `canActivateTapAbility` + `getTapAbilityMana` cover simple mana+`{T}` battlefield tap abilities only. |
| `COST_DISCARD_SELF` | Discard the source card as an activation cost from hand | MISSING | Only `COST_DISCARD_N`-style manual moves; no discard-self activated cost. |
| `MODAL_SPELL` | "Choose one —" modal spells: choose exactly one mode on cast, lock the mode, validate/choose targets per mode, copy the chosen mode | MISSING | No mode parsing or mode chooser; `parseCardEffects` merges all bullets into one effect list. |
| `STACK_TARGETS` | Explicit target objects on stack entries, chosen on cast, re-checked on resolution, fizzle on all-illegal targets | MISSING | `StackItem` holds only `item` + parsed `effects`; `pendingTarget` is a post-pop heuristic. |
| `TARGET_SELECTOR` | Target legality for permanents/players with subtype filters, controller requirements, hexproof/shroud/protection and illegal-target rechecks | PARTIAL | `TargetingSpec` supports destroy/exile/bounce/fixed damage only; no subtype/controller/player filters. |
| `DESTROY_INDESTRUCTIBLE_REGENERATION` | Destruction effects interacting with indestructible and regeneration shields | MISSING | Destroy removes the permanent unconditionally. |
| `SPELL_COPY` | Copy a spell, copying its mode and targets | MISSING | No spell copying. |
| `POWER_LOOKUP` | Current effective power for any permanent (base, CDAs, counters, continuous modifiers, negative values) | PARTIAL | `getEffectiveCreaturePower(card, counters)` = printed integer + scalar counters, floored at 0; no CDAs/layers. |
| `EFFECTIVE_PT` | Current effective power/toughness used by combat, SBAs and "greatest power" queries | PARTIAL | Same inline computation; the bot recomputes `base + counters` separately, so seats can diverge. |
| `DRAW` | Draw N cards, one at a time, with empty-library loss | EXISTS | `applyEffectsBatch` slices the library into hand; it does not implement the loss for drawing from an empty library. |
| `MULTIPLAYER_OPPONENTS` | Multiple opponent seats with independent life, graveyards and battlefields | PARTIAL | `OpponentState[]` and `HumanView` exist; most effects still mutate only the caster's state. |
| `STACK_PRIORITY` | Priority windows, responses, instant-speed interaction and trigger ordering | MISSING | A manual stack list exists, but no priority/response loop. |

---

## 1. Rootborn Defenses

- **scryfall_id:** `50f1b7ba-7888-4f0d-a515-23dcf96bf87e`
- **Catalog:** `{2}{W}`, MV 3, Instant, colors `W`, identity `W`, common, PLST, keyword `Populate`.
- **Oracle text (verbatim):**

```text
Populate. Creatures you control gain indestructible until end of turn. (To populate, create a token that's a copy of a creature token you control.)
```

### Required behavior

1. **Casting the instant.**
   - Cost `{2}{W}` (two generic, one white). It is an instant, so it may be cast any time its
     controller has priority, including in response and during an opponent's turn. Strict mode must
     use instant timing, not the caster's main phase.
   - It has no targets, so it is never illegal for lack of targets and never fizzles for target
     reasons. If it resolves, both instructions happen in the order printed.
2. **Populate (CR 701.32).**
   - To populate, its controller **chooses a creature token they control** and **creates a token
     that is a copy of that token**. This is a choice made **on resolution**, not on cast, and it is
     **not a target** (hexproof, shroud, protection and "can't be targeted" are irrelevant; the
     source token can even be a token with shroud).
   - If the controller controls **no creature tokens** at resolution, populate does nothing. It does
     not create a token from nothing, and it cannot copy a nontoken creature.
   - "Creature token" is checked at resolution: a token permanent that is currently a creature
     qualifies (including one animated that turn); a token that is currently not a creature does not.
   - The chosen token must be a **token** (not a card that became a token) and must be a
     **creature** at the moment of choice.
   - The new token copies the chosen token's **copiable values**: name, mana cost, color, supertypes,
     card types, subtypes, rules text, power, toughness and loyalty, plus any copy effects already
     applied to the chosen token (a token that is itself a copy of something copies what it currently
     is). It does **not** copy counters, tapped/untapped status, marked damage, attachments
     (Auras/Equipment/Fortifications), control, or other non-copiable status.
   - The token enters the battlefield under the **populating player's** control, untapped (unless
     the copied token has an "enters tapped" characteristic, which is a copiable static ability), and
     it is a **token**, so it ceases to exist when it leaves the battlefield.
   - If the copied token is **legendary**, the new copy is legendary and the legend rule applies
     immediately as a state-based action; the controller chooses one to keep.
   - Populate is a keyword action performed once; it is not "create a token that's a copy of **each**
     creature token". Exactly one new token.

3. **"Creatures you control gain indestructible until end of turn."**
   - This is a **one-shot continuous effect**, not a trigger. It applies as the spell resolves (after
     the populate instruction, because instructions resolve in printed order).
   - The affected set is the creatures **you control at the time this effect is applied**. In
     practice: every creature the caster controls when this instruction resolves, **including the
     token just created by the populate instruction earlier in the same resolution**. Creatures that
     enter later in the turn do not gain indestructible from this effect.
   - It grants the **indestructible** keyword (layer 6, ability-adding) with duration "until end of
     turn" — it expires during that turn's cleanup step. If a creature was a creature at that moment,
     later stops being a creature, and later becomes a creature again in the same turn, the same
     object still has the granted ability (the effect is attached to the object), so it is
     indestructible again.
   - Indestructible behavior: the permanent **can't be destroyed by damage** (lethal damage is still
     marked but does not destroy it) and **can't be destroyed by effects that say "destroy"**. It
     can still be **sacrificed**, **exiled**, put into the graveyard by the **legend rule**, or put
     into the graveyard for **toughness 0 or less** (that is not destruction). Deathtouch damage is
     still prevented from destroying it. If an effect says "destroy" and the permanent is
     indestructible, the destroy does nothing; if it says "sacrifice", it still happens.
   - The effect affects each creature individually. A creature that gains/loses creature-ness during
     the turn keeps the granted ability as an object property, as above.
   - In multiplayer, "you" is the spell's controller. If the spell is copied, the copy's controller
     populates and grants to their own creatures.
4. **No other abilities.** It is a normal instant; it has no alternative costs, no additional costs
   and no flashback.

### Human and bot requirements

- Human: on resolution, if the player controls one or more creature tokens, open a choice of which
  token to copy (show its current characteristics); create a full token copy. Then apply
  indestructible to every creature the player controls, including the new token, with a visible
  "until end of turn" marker. If no creature tokens exist, skip the populate choice and still grant
  indestructible.
- Bot: choose a token to copy using the same shared resolver (prefer the highest-value token, e.g.
  the one with the best P/T or abilities); create the copy; apply the same indestructible grant to
  its own creatures. The bot must not treat this as a hardcoded Spirit token, must not copy a
  nontoken, and must recompute its creature set at resolution (not at cast).

### Edge cases

- Cast with zero creature tokens: populate does nothing; indestructible still applies to
  non-token creatures you control.
- The populated token is created before the indestructible instruction, so it is included in the
  grant; ordering matters and must not be reversed.
- Copying a token that is a copy of a card copies the current copiable values, not the original
  card's printed values and not any counters on it.
- Copying a legendary token creates a second legendary permanent; the legend rule immediately makes
  the controller choose one to sacrifice (and the sacrificed one can be the new token).
- A copied token with an "enters tapped" ability enters tapped; otherwise it enters untapped.
- Indestructible does **not** stop: sacrifice (including the legend rule's sacrifice), exile,
  bounce, −X/−X to toughness 0, or "put into graveyard" effects. It **does** stop: damage-based
  destruction and "destroy" effects.
- If the spell is countered, neither populate nor the grant happens.
- If the spell is copied, the copy resolves separately with its own populate choice and grant.
- The reminder text must not be parsed as a token-creation clause (the current parser would create a
  bogus token from "create a token that's a copy of a creature token").
- Indestructible creatures with lethal marked damage: damage stays marked; if the grant expires at
  end of turn while the damage is still marked, state-based actions then destroy the creature.

### Primitives needed

`POPULATE`, `COPY_VALUES`, `TOKEN_CREATE_TYPED`, `INDESTRUCTIBLE`, `KEYWORD_GRANT_EOT`,
`CONTINUOUS_LAYERS` (layer 6 + duration), `SBA_ENGINE` (legend rule, lethal damage, indestructible),
`STACK_TARGETS` (none, but resolution ordering), `SPELL_COPY` (for copies), `STACK_PRIORITY`.

---

## 2. Marketback Walker

- **scryfall_id:** `c2152030-6007-493f-a616-545723a00249`
- **Catalog:** `{X}{X}`, MV 0, Artifact Creature — Construct, printed 0/0, colors none, identity
  none, rare, DFT, no keywords.
- **Oracle text (verbatim):**

```text
This creature enters with X +1/+1 counters on it.
{4}: Put a +1/+1 counter on this creature.
When this creature dies, draw a card for each +1/+1 counter on it.
```

### Required behavior

1. **Variable X.**
   - `{X}{X}` uses one chosen value of X; the total generic cost is `2X`. X may be **0**. The player
     chooses X as part of casting; the choice is locked in when the spell is put on the stack.
   - The card's **mana value is 0** in all zones and on the stack (X is treated as 0 for mana value),
     even though the amount actually paid is `2X`. This matters for effects that care about mana
     value.
   - The mana must actually be paid; the game must not allow X to be chosen larger than the player
     can pay. If the spell is countered, no permanent enters and no X is remembered.
2. **"This creature enters with X +1/+1 counters on it."**
   - This is an **as-enters replacement**, not a triggered ability. The counters are put on as the
     permanent enters; opponents cannot respond between entering and the counters. It is not an ETB
     trigger and does not use the stack.
   - X is the value chosen when the spell was cast. If Marketback Walker enters the battlefield
     **without being cast** (reanimation, blink, "put onto the battlefield", token copy, etc.), no X
     was chosen, so **X is 0** and it enters with zero +1/+1 counters.
   - The counters are **+1/+1 counters** (a specific kind). They modify P/T in layer 7d (counters),
     after base P/T and continuous 7a–7c effects.
   - Because it is printed **0/0**, a Walker that enters with no counters has toughness 0 and dies
     by state-based action immediately. That death still triggers its dies ability, which draws for
     zero +1/+1 counters (i.e., draws nothing).
   - An "enters with twice that many" or "enters with an additional" replacement can modify the
     number; the engine must apply these as a replacement chain, not as a trigger.
3. **"{4}: Put a +1/+1 counter on this creature."**
   - An **activated ability** with cost `{4}` (four generic mana) and **no tap symbol** and **no
     timing restriction**. It may be activated any time its controller has priority, including
     during combat, in response to spells/abilities and on an opponent's turn, as long as Marketback
     Walker is on the battlefield.
   - It uses the **stack** (it is not a mana ability). The counter is put on resolution; if the
     Walker has left the battlefield by then, the ability does nothing. Costs are paid even if the
     ability later does nothing. It is repeatable any number of times as long as the controller can
     pay `{4}`.
   - It puts exactly **one +1/+1 counter** each activation; +1/+1 counters accumulate with no cap.
4. **"When this creature dies, draw a card for each +1/+1 counter on it."**
   - A **dies trigger**: fires when Marketback Walker moves from the battlefield to its owner's
     graveyard for any reason (lethal damage, 0 toughness, destroy, sacrifice, legend rule, etc.).
     It does **not** fire if it is exiled, returned to hand, or otherwise leaves without going to a
     graveyard.
   - The number of counters is read using **last-known information** — the number of **+1/+1**
     counters it had as it last existed on the battlefield. Other counter kinds do not count; a
     −1/−1 counter is not a +1/+1 counter. If +1/+1 and −1/−1 counters were both present, pairs are
     removed by the state-based counter-annihilation action before death, so the post-annihilation
     count is used.
   - The trigger uses the stack and can be responded to. Drawing happens on resolution. If the
     trigger is countered, no draw. If the Walker left and the count was locked, later counter
     changes (e.g., an effect that removes counters from a graveyard card) do not change the number.
   - "Draw a card for each" means draw N cards, one at a time. Each individual draw is a separate
     draw event for "whenever you draw" abilities. If the library has fewer than N cards, the player
     draws what remains and loses the game on the draw from an empty library.
   - If it had 0 +1/+1 counters (including a 0/0 that died immediately with X=0), the trigger draws 0
     cards.

### Human and bot requirements

- Human: prompt for X when casting `{X}{X}` and charge `2X`; show the X value on the stack. On
  entry, place exactly X +1/+1 counters as an as-enters effect (not a trigger). Offer the `{4}`
  activation at instant speed on the battlefield and stack it. On death, put the draw trigger on the
  stack and draw one card per last-known +1/+1 counter. The human must be able to let a 0/0 die
  without an error prompt.
- Bot: choose X from available mana with a plan (usually enough to survive with at least 1 counter,
  or a larger body); pay `2X`; add the counters; use `{4}` when profitable; on death, draw the right
  number using the same shared resolver. The bot must not auto-draw 1 on entry (current parser
  misfire) and must not ignore the 0-toughness death.

### Edge cases

- X=0: the Walker is a 0/0 and dies immediately; the dies trigger draws 0.
- X≥1: it survives with X +1/+1 counters and is an X/X artifact creature.
- Entering without being cast (blink/reanimate/populate copy of a Walker token): X=0, so 0 counters,
  and a fresh 0/0 dies immediately.
- Getting a +1/+1 counter from the `{4}` ability on the same turn it entered does not remove summoning
  sickness; it still cannot attack or use a `{T}` ability that turn (it has no `{T}` ability anyway).
- If the Walker dies while its `{4}` activation is on the stack, the activation does nothing (the
  permanent is gone); the dies trigger still fires with its final counter count.
- If an effect removes all +1/+1 counters from it in response to the dies trigger, the count is
  locked and does not shrink (last-known information).
- If a −1/−1 counter and +1/+1 counters are present, counter annihilation happens first; the count is
  the reduced value.
- If the Walker has 0 toughness for another reason but still has counters, it dies and draws for
  those counters.
- An effect that says "enters with twice that many +1/+1 counters" replaces the X; the engine must
  apply the replacement.
- Copying the Walker (a token copy) does not copy counters, so the copy enters with 0 unless its own
  entering replacement applies (X is 0 for a noncast copy).

### Primitives needed

`VARIABLE_X`, `ETB_WITH_COUNTERS`, `COUNTER_TYPED` (+1/+1), `COUNTER_ANNIHILATE`,
`ACTIVATED_ABILITY_ENGINE`, `TRIGGER_DIES`, `LKI`, `DRAW`, `SBA_ENGINE` (0/0, annihilation),
`CONTINUOUS_LAYERS` (counters P/T), `COST_MODIFIER_PIPELINE` (generic payment),
`SPELL_COPY`/`COPY_VALUES` (copy edge cases).

---

## 3. Mourning Thrull

- **scryfall_id:** `0e8be7f3-9d4f-4928-8e26-2856b2881697`
- **Catalog:** `{1}{W/B}`, MV 2, Creature — Thrull, 1/1, colors `B,W`, identity `B,W`, common, RVR,
  keyword `Flying`.
- **Oracle text (verbatim):**

```text
({W/B} can be paid with either {W} or {B}.)
Flying
Whenever this creature deals damage, you gain that much life.
```

### Required behavior

1. **Hybrid mana.**
   - `{1}{W/B}`: one generic plus one mana that may be **white or black**. The hybrid half can be
     paid with either color; the generic can be any color. The reminder text line is explanatory and
     must not be parsed as an ability or effect.
   - If the controller has only white or only black, the spell is still payable with the matching
     half. Hybrid payment is already supported by `parseManaCostDetailed`/`solveHybridExact` and
     must be used by both seats.
2. **Flying.**
   - Static evasion keyword. As an attacker, it can be blocked only by creatures with **flying** or
     **reach**. As a blocker, it can block any attacker (flying or not).
   - Flying must be enforced for both seats: the human blocker declaration must reject illegal
     blocks, and the bot's blocker selection must respect flying/reach. It also matters for "creatures
     with flying" effects (e.g., Gravitational Shift in this same slice).
3. **"Whenever this creature deals damage, you gain that much life."**
   - This is a **triggered ability**, not the lifelink keyword. It triggers whenever Mourning Thrull
     **deals damage** — combat damage to a player, planeswalker or battle, combat damage to a
     creature, and noncombat damage from any effect (e.g., a fight, "deals damage equal to its
     power", a ping). It does not trigger if damage is **prevented** or **replaced with no damage**
     (no damage was dealt).
   - It triggers **once per damage event**, and the amount gained is the total damage Mourning Thrull
     dealt in that event (e.g., combat damage to a blocker and, via trample or an effect, to a player
     simultaneously — one event, gain the total). If an effect has it deal damage to multiple
     recipients as one event, gain the total; if separate events, trigger separately.
   - The ability is controlled by Mourning Thrull's controller. It goes on the stack after the damage
     event; it can be responded to and countered. The life gain happens on resolution, not at the
     moment of damage. If Mourning Thrull has left the battlefield by then, the trigger still
     resolves and the controller still gains the life (the ability exists independently once
     triggered; last-known information identifies the controller).
   - "That much life" is the amount of damage **actually dealt** after prevention, replacement and
     damage-changing effects. Damage dealt to a planeswalker is still damage dealt; the controller
     gains that much. Damage dealt to a player is damage dealt; gain that much.
   - Unlike lifelink, this is not simultaneous with the damage: a player at 1 life who takes lethal
     damage loses before the trigger resolves; the gain does not save them. The two abilities must
     not be conflated.
   - There is no "may": the controller must gain the life.
4. **No other abilities.** 1/1 black-and-white Thrull; flying and the damage trigger are the only
   abilities. It is not a Vampire and has no other subtype.

### Human and bot requirements

- Human: pay the hybrid correctly; enforce flying in blocking; after each damage event involving
  Mourning Thrull, put the trigger on the stack and gain the dealt amount on resolution. Show the
  trigger so an opponent can respond.
- Bot: pay hybrid; treat its flying for attack/block; after combat (and after any noncombat damage
  the engine models), create the trigger and gain life through the shared resolver. The bot must not
  use its current `lifelink` flag path (which grants life immediately and uses the printed keyword),
  because this card has no lifelink.

### Edge cases

- It blocks or is blocked and dies in the same combat damage event: the trigger still fires and the
  controller gains life (triggered ability, unlike lifelink's source requirement).
- Damage is prevented (e.g., Fog-like effect or protection): no damage dealt, no trigger, no life.
- Trample over a blocker to a player in one combat damage event: one trigger for the total damage.
- Deathtouch is irrelevant here (it has none), but if it gains deathtouch, damage is still dealt and
  the trigger fires.
- If it deals damage to a planeswalker and to a player in the same event (possible with some
  effects), the total is gained once.
- The trigger is not optional; the controller cannot decline the life gain.
- If the trigger is countered, no life is gained.
- In multiplayer, the controller of Mourning Thrull at the time it dealt damage gains the life; if
  control changed before damage, the new controller is the ability's controller.
- If it deals damage and then the game state would cause it to leave, last-known information still
  gives the trigger a controller.
- The reminder line `({W/B} can be paid with either {W} or {B}.)` must be ignored by the effect
  parser (it contains no effect today, but a future parser must not treat it as a mana ability).

### Primitives needed

`HYBRID_MANA`, `KEYWORD_FLYING`, `COMBAT_EVASION`, `COMBAT_BLOCKS` (human blocking),
`DAMAGE_EVENTS`, `TRIGGER_DAMAGE`, `LIFE_GAIN`, `LKI`, `STACK_PRIORITY`, `MULTIPLAYER_OPPONENTS`.

---

## 4. Vulture, Scheming Scavenger

- **scryfall_id:** `e29281be-e722-4149-93a0-6dd3f0f64253`
- **Catalog:** `{5}{U/B}`, MV 6, Legendary Creature — Human Artificer Villain, 4/6, colors `B,U`,
  identity `B,U`, uncommon, SPM, keyword `Flying`.
- **Oracle text (verbatim):**

```text
Flying
Whenever Vulture attacks, other Villains you control gain flying until end of turn.
```

### Required behavior

1. **Hybrid mana.**
   - `{5}{U/B}`: five generic plus one blue-or-black. Payable with either `{U}` or `{B}`. The hybrid
     parser must be used; the card is both blue and black in identity (for deck construction), even
     though only one half is paid.
2. **Flying.**
   - Intrinsic flying on Vulture; evasion and blocking as in the Flying rules above.
3. **"Whenever Vulture attacks" — attack trigger.**
   - Triggers when Vulture is **declared as an attacker** in the declare-attackers step, once per
     combat. It does not require that Vulture connect or survive. It also triggers if Vulture is put
     onto the battlefield **attacking** (some effects do this) and if it attacks in an extra combat
     phase.
   - It does not trigger when Vulture blocks, when it deals damage, or when another creature attacks.
   - The trigger uses the stack; it goes on the stack after attackers are declared and before
     blockers are declared. Opponents can respond to it. If Vulture leaves the battlefield before
     the trigger resolves, the trigger still resolves (the ability is independent of its source once
     on the stack).
4. **"Other Villains you control gain flying until end of turn."**
   - "Other" **excludes Vulture itself**. Even though Vulture already has flying, the grant is not
     applied to it (this matters if Vulture somehow lost flying; this ability would not re-grant it
     to itself).
   - "Villains" means permanents with the **Villain** creature subtype. A creature with **changeling**
     is all creature types and therefore a Villain. The granted set is the **other Villains you
     control at the time the trigger resolves** (control is checked on resolution). A Villain that
     enters after the trigger resolves is **not** affected; the effect's set is fixed when it
     resolves.
   - The grant is a **layer-6 ability-adding continuous effect** with duration **until end of turn**
     (expires in that turn's cleanup). It grants the **flying** keyword; a noncreature Villain (if any
     existed) would also gain flying but flying is irrelevant unless it is a creature. If a granted
     permanent later loses the Villain subtype, the already-applied grant stays on that object; the
     effect is not continuously re-filtered.
   - Because the trigger resolves before blockers are declared, the newly granted flyers matter for
     blocking. The effect is invisible to `cardHasKeyword`, which reads printed text; combat must use
     effective abilities from the continuous-effect layer.
   - In multiplayer, "you" is Vulture's controller at resolution. If Vulture changed controllers
     before the trigger resolves, the new controller is the ability's controller (the trigger's
     controller is determined when it triggers).
5. **No other abilities.** Legendary; the legend rule applies if a second Vulture is controlled.

### Human and bot requirements

- Human: pay hybrid; enforce flying; on attack, put the trigger on the stack and, on resolution,
  grant flying to each other Villain the player controls (locked set) until end of turn. Provide a
  visible marker and use it in blocker legality. There is no choice to make.
- Bot: when Vulture attacks, grant flying to its other Villains and use the granted flying in the
  defender's blocking decision. The bot's `hasKeyword` reads printed Oracle text, so it cannot see
  the grant; a shared effective-abilities lookup is required. The bot must not grant flying to
  Vulture itself and must not grant to Villains that enter later.

### Edge cases

- Vulture attacks, then is removed before the trigger resolves: the trigger still resolves and
  grants flying.
- A Villain that enters after the trigger resolves does not gain flying.
- A creature that was a Villain at resolution but loses the subtype later this turn keeps the
  granted flying (the effect already affected it); a creature that was not a Villain at resolution
  and becomes one later does not gain it.
- A changeling creature is a Villain and is affected.
- Vulture itself is not affected by "other", even if it lost flying.
- Two Vultures attacking produce two triggers; each grants flying to the other Villains (each
  trigger's set is computed separately; Vulture A's trigger includes Vulture B if B is a Villain and
  controlled by the same player, and vice versa).
- If a Villain has flying already, the grant is redundant.
- The grant lasts until end of turn even if Vulture leaves or is destroyed.
- If the attack trigger is countered, no grant.
- Extra combat phases each trigger the ability again.
- The legend rule applies if a second Vulture is controlled; the surviving one keeps any already
  granted flying.

### Primitives needed

`HYBRID_MANA`, `KEYWORD_FLYING`, `ATTACK_TRIGGER`, `SUBTYPE_QUERY` (Villain, changeling),
`KEYWORD_GRANT_EOT`, `CONTINUOUS_LAYERS` (layer 6, fixed set), `COMBAT_EVASION`, `COMBAT_BLOCKS`,
`CONTROL_AT_TRIGGER`, `LKI`, `SBA_ENGINE` (legend rule).

---

## 5. Nethergoyf

- **scryfall_id:** `3ee3945e-5089-4751-b7b3-5961c39d2a33`
- **Catalog:** `{B}`, MV 1, Creature — Lhurgoyf, power `*`, toughness `1+*`, colors `B`, identity
  `B`, mythic, MH3, keyword `Escape`.
- **Oracle text (verbatim):**

```text
Nethergoyf's power is equal to the number of card types among cards in your graveyard and its toughness is equal to that number plus 1.
Escape—{2}{B}, Exile any number of other cards from your graveyard with four or more card types among them. (You may cast this card from your graveyard for its escape cost.)
```

### Required behavior

1. **Characteristic-defining P/T.**
   - Power = **the number of distinct card types among cards in your graveyard**. Toughness = that
     number **+ 1**. "Your graveyard" is the graveyard of Nethergoyf's **controller** (the ability's
     controller); if control changes, the new controller's graveyard is used.
   - **Card types** are the CR 300 card types: artifact, battle, conspiracy, creature, enchantment,
     instant, kindred (tribal), land, planeswalker, sorcery (and the special-game types the format
     uses). Count **distinct types**, not cards: one creature card and one instant card = 2; two
     creature cards and one land = 2 (creature, land). A card with multiple types (e.g., an artifact
     creature) contributes all of its types to the distinct set. A double-faced/split card in the
     graveyard contributes its current characteristics (a split card's halves combine in non-stack
     zones; a double-faced card uses its front face while in the graveyard).
   - The count is **continuous** and recalculated whenever a card enters or leaves the graveyard
     (mill, discard, removal, escape cost, etc.).
   - This is a **layer 7a characteristic-defining ability**, applied before counters (7d) and other
     P/T modifiers (7c). With an empty graveyard it is 0/1; with five distinct types it is 5/6. `*`
     and `1+*` notation must be handled, and negative/zero values are possible only if the count is
     0 (power 0, toughness 1).
   - The ability exists in all zones, but the P/T values matter on the battlefield; an effect that
     queries the P/T of a Nethergoyf card in the graveyard or library still uses these values.
   - If Nethergoyf's abilities are removed (e.g., a "loses all abilities" effect), the CDA is gone
     and it uses its printed `*`/`1+*`, which need a fallback (0/1 or an error) — rules-wise a card
     with `*` and no CDA has undefined P/T; the engine must not crash and should treat it as 0/1.
2. **Escape `{2}{B}`.**
   - Escape is a **static ability that functions in the graveyard** and grants an alternative way to
     cast the card: "You may cast this card from its owner's graveyard for its escape cost." Only
     the **owner** may cast it (a card goes to its owner's graveyard); an opponent cannot cast it
     from your graveyard.
   - **Timing:** escape does not change timing. Nethergoyf is a creature with no flash, so it can be
     cast this way only during its controller's main phase with an empty stack, at sorcery speed.
   - **Cost:** alternative cost `{2}{B}` (two generic, one black) instead of the printed `{B}`; the
     printed cost is not also paid. Normal cost modifiers (increases/reductions) apply to the
     alternative cost, and additional costs are added.
   - **Additional cost — exile any number of other cards from your graveyard with four or more card
     types among them.** As part of casting, choose a set of **other** cards in your graveyard
     (Nethergoyf itself is in the graveyard but is excluded by "other") and exile them. "Any
     number" may be zero or more, but the chosen set must collectively have **four or more distinct
     card types**; otherwise the cast is illegal. You may exile more cards than the minimum, and you
     may include cards whose types duplicate, as long as the distinct count reaches 4.
   - The type check is on the **chosen set as it is at payment time**. If the set has fewer than four
     distinct types, the game must not allow the cast. If no legal set exists, the card cannot be
     escaped.
   - The exiled cards are paid as a cost (before the spell is on the stack); each is a zone change
     event and can trigger discard/exile/leaves-graveyard abilities. The escape card itself moves
     from the graveyard to the stack as part of casting.
   - Escape does **not** have a built-in "if this card would leave your graveyard, exile it instead"
     clause (unlike some escape cards). If the escaped Nethergoyf is countered or later dies, it goes
     to the graveyard normally and can be escaped again if a legal set exists.
   - Because the additional cost exiles graveyard cards, the graveyard's distinct-type count usually
     drops, so the escaped Nethergoyf enters smaller (its CDA recalculates with the reduced
     graveyard). This is a real and important interaction.
   - The creature spell resolves normally; it is not a token and has no other enters abilities.
3. **No other abilities.** 1-mana black Lhurgoyf; escape and the CDA are the only abilities.

### Human and bot requirements

- Human: show the CDA P/T live as the graveyard changes. In the graveyard, offer the escape action
  only when a legal additional-cost set (four or more distinct types) exists; open a multi-select of
  graveyard cards showing their types and the running distinct-type count, require ≥4, enforce
  "other" (exclude Nethergoyf), pay `{2}{B}`, move the exiles, and cast at sorcery timing. After
  the cost, recompute the CDA (smaller body).
- Bot: compute P/T from its own graveyard's distinct types for combat and for "greatest power"
  queries; decide whether to escape, choose a legal minimal/optimal exile set (mind which types it
  keeps), pay, and recast at sorcery timing. The bot's `botPower`/`botToughness` must not read the
  printed `*`/`1+*` as 0.

### Edge cases

- Empty graveyard: 0/1. Five distinct types: 5/6. Nine possible types in a Commander graveyard:
  power 9, toughness 10.
- Multiple cards of the same type count once; an artifact creature counts both artifact and
  creature.
- Split cards in the graveyard combine both halves' types; double-faced cards use the front face.
- An opponent's graveyard is irrelevant; only the controller's own graveyard counts.
- If Nethergoyf changes controller, the new controller's graveyard is used immediately.
- Escape with exactly four distinct types: legal. With three: illegal; the UI must prevent it and
  the bot must not attempt it.
- Escaping exiles cards first, then the CDA recalculates: the entering Nethergoyf is usually smaller
  than it was while sitting in the graveyard (its own card is also removed from the graveyard when
  cast, further reducing the count).
- Nethergoyf's own card is in the graveyard for the CDA before casting; once it moves to the stack
  it is no longer in the graveyard, so the count drops by its type (creature) if that was the only
  creature card.
- If the escaped spell is countered, it goes to the graveyard; the exiled cost cards stay exiled.
- If the additional-cost set is illegal, the cast is not allowed (no partial payment).
- If an effect exiles Nethergoyf from the graveyard in response to the escape attempt, the spell is
  already on the stack once cast; there is no window to do so before it moves.
- A "loses all abilities" effect removes the CDA; the engine needs a defined fallback.
- If a card's type changes while in the graveyard (e.g., a type-changing effect), recompute.

### Primitives needed

`PT_CHARACTERISTIC_DEFINING` (`*`, `1+*`), `TYPES_COUNT` (distinct CR 300 types),
`GRAVEYARD_CARD_FILTER`, `ZONE_EVENTS` (recompute on graveyard change),
`CAST_FROM_GRAVEYARD_ALT`, `ADDITIONAL_COST_EXILE_ANY_NUMBER`, `COST_MODIFIER_PIPELINE`,
`SUBTYPE_QUERY`, `POWER_LOOKUP`, `EFFECTIVE_PT`,
`STACK_PRIORITY`, `SBA_ENGINE`.

---

## 6. My Undead Horde Awakens

- **scryfall_id:** `1812bb11-0643-4559-81d0-74731b2a25fb`
- **Catalog:** no mana cost, MV 0, **Ongoing Scheme**, colors none, identity none, common, OARC, no
  keywords.
- **Oracle text (verbatim):**

```text
(An ongoing scheme remains face up until it's abandoned.)
At the beginning of your end step, you may put target creature card from an opponent's graveyard onto the battlefield under your control.
When a creature put onto the battlefield with this scheme dies, abandon this scheme.
```

### Required behavior

1. **Archenemy scheme card and scheme zone.**
   - This is a **scheme** card used only in the **Archenemy** variant, not a card for a normal
     Commander/1v1 deck. It has no mana cost and cannot be cast. Supporting it at 100% requires an
     Archenemy mode: a separate **scheme deck**, a **scheme zone** (the archenemy's scheme area), and
     the scheme-deck procedures (set the top scheme in motion at the start of the archenemy's turn,
     resolve it, etc.).
   - It is an **ongoing scheme**. An ongoing scheme remains **face up** in the scheme zone after it
     resolves and does not go to a graveyard; it stays active until it is **abandoned**. "Abandon"
     means: **turn it face down and put it on the bottom of its owner's scheme deck** (it does not
     go to the graveyard or exile). The engine must not treat it as a permanent, an enchantment or a
     card in a normal zone.
   - The card has no P/T, no loyalty and no other abilities; it is colorless. It cannot be targeted
     as a permanent on the battlefield, cannot be destroyed, and is not affected by creature or
     artifact removal. Only scheme-specific effects and the abandon instruction interact with it.
   - Because it is not legal in Commander, a normal game must either exclude it from decks or mark
     it unsupported; the 100% rules target is the Archenemy mode.
2. **"At the beginning of your end step, you may put target creature card from an opponent's
   graveyard onto the battlefield under your control."**
   - A **triggered ability** that triggers at the beginning of the **archenemy's (your) end step**,
     once each turn. It uses the stack. It is **optional** ("you may"): on resolution the controller
     chooses whether to do it.
   - **Target:** a **creature card** in **an opponent's graveyard**. The target is chosen when the
     trigger is put on the stack (targets are chosen on announcement). It can be any opponent's
     graveyard in a multiplayer Archenemy game. If there is no legal creature card in any opponent's
     graveyard, the trigger has no legal target and is not put on the stack / is removed; it does
     nothing.
   - If the target card leaves the graveyard before resolution (e.g., an opponent exiles it in
     response), the ability has an illegal target and **does nothing** (it does not get to choose a
     new target). The "may" does not let it retarget.
   - **Effect:** put the card **onto the battlefield under your control** — it is not cast, no mana is
     paid, and it is not a token. It is owned by the opponent but controlled by the archenemy. It
     enters the battlefield as a new object; its own enters-the-battlefield triggers fire, and it is
     summoning-sick (it cannot attack or use a `{T}` ability that turn unless it has haste). If it is
     a double-faced card, it enters front face up. If it is a commander in an opponent's graveyard,
     its owner may choose to move it to the command zone instead (commander replacement), depending
     on the game's commander rules; the engine must handle that replacement.
   - The ability repeats every end step; the archenemy may reanimate one creature each turn.
3. **"When a creature put onto the battlefield with this scheme dies, abandon this scheme."**
   - A **linked triggered ability**. The scheme's reanimation effect creates a **link** to each
     creature it puts onto the battlefield. Whenever any of those linked creatures **dies**
     (battlefield → graveyard), the trigger fires and, on resolution, the scheme is **abandoned**
     (turned face down and put on the bottom of its owner's scheme deck).
   - The link is to the **object** that was put onto the battlefield. If that creature leaves the
     battlefield without dying (returned to hand, exiled, tucked), the linked ability does not
     trigger for it. If the same card later returns as a **new object**, it is not linked unless this
     scheme reanimates it again.
   - If a linked creature is exiled instead of dying, no trigger (it did not die). If it dies as a
     token? A card reanimated this way is not a token; but if it becomes a token somehow, "dies"
     still means battlefield → graveyard, and a token that dies does trigger (then ceases to exist).
   - The trigger uses the stack; opponents can respond. Multiple linked creatures dying at once
     produce multiple triggers. Once the first resolves and the scheme is abandoned, the scheme is
     no longer active; later triggers from the same scheme do nothing (or have no source).
   - "Dies" is a leaves-the-battlefield trigger; it uses last-known information and fires even if the
     creature was sacrificed or destroyed. It does not fire for exile, bounce, or being put into the
     command zone.
   - If the scheme is abandoned by this trigger, the reanimation trigger no longer exists and the
     card stops functioning.
4. **No other abilities.** It is not a permanent and does not grant anything else.

### Human and bot requirements

- Human (Archenemy mode): display the scheme face up in the scheme zone with its ongoing status;
  at the beginning of the end step, put the optional trigger on the stack and, if accepted, choose a
  target creature card in an opponent's graveyard; on resolution put it under the archenemy's
  control; mark the new object as "linked to this scheme"; when it dies, put the abandon trigger on
  the stack and, on resolution, move the scheme face down to the bottom of the scheme deck. Handle
  the no-legal-target case and the target-removed case.
- Bot (archenemy seat): decide whether to reanimate (usually yes, best creature), choose the best
  target among opponents' graveyards, put it under its control, track the link, and abandon the
  scheme when a linked creature dies. The bot must not cast it, must not treat it as a battlefield
  permanent, and must not fire the abandon trigger for exile/bounce.
- In a non-Archenemy game, both seats must reject the card (not legal) rather than silently dropping
  it into a normal zone.

### Edge cases

- No creature card in any opponent's graveyard at the trigger: no legal target; the trigger does
  nothing (do not prompt for a target).
- Target exiled in response: the ability does nothing; the archenemy does not get a replacement
  target.
- Declining the "may": no reanimation; the scheme stays.
- Reanimating a creature that is a commander: its owner may move it to the command zone instead;
  the engine must offer the replacement and not link a card that went to the command zone.
- A reanimated creature dies: abandon the scheme (bottom of scheme deck, face down). It does not go
  to the graveyard.
- The reanimated creature is exiled or bounced: no abandon trigger.
- The same card is reanimated twice by this scheme (died, then reanimated again): the second
  reanimation creates a new link; dying again triggers abandon again (but the scheme may already be
  abandoned).
- Multiple linked creatures die simultaneously: multiple abandon triggers; after the first
  resolves the scheme is gone, the rest do nothing.
- The scheme is removed from the scheme zone by another effect: the link and its trigger cease.
- In a two-player game there is still an "opponent"; in Archenemy the archenemy has multiple
  opponents.
- Summoning sickness applies to the reanimated creature; it cannot attack that turn without haste.
- The card enters with its own enters-the-battlefield abilities; those trigger normally (they are
  separate from this scheme).

### Primitives needed

`SCHEME_ENGINE` (scheme deck, scheme zone, set in motion, ongoing, abandon),
`TRIGGER_END_STEP`, `TRIGGER_ENGINE`, `TARGET_GRAVEYARD_CARD`, `CONTROL_AT_RESOLUTION` /
control change, `ZONE_MOVES` (put onto battlefield, not cast), `LINKED_ABILITY`,
`TRIGGER_DIES`, `MULTIPLAYER_OPPONENTS`, `LKI`, `SBA_ENGINE` (summoning sickness),
`COMMANDER_PERMISSION`.

---

## 7. Lore Weaver

- **scryfall_id:** `f3366998-5ea0-4dcd-bf2a-f654b1c68e93`
- **Catalog:** `{3}{U}`, MV 4, Creature — Human Wizard, 2/2, colors `U`, identity `U`, uncommon,
  BBD, keywords `Partner with, Partner`.
- **Oracle text (verbatim):**

```text
Partner with Ley Weaver (When this creature enters, target player may put Ley Weaver into their hand from their library, then shuffle.)
{5}{U}{U}: Target player draws two cards.
```

### Required behavior

1. **Partner with Ley Weaver — pairing ability.**
   - "Partner with [name]" is a keyword ability with two parts. Part one is the **partner** deck-
     construction/commander rule: if both this card and the named card are commanders, they may be
     paired as the deck's two commanders. For "partner with", the pairing is **restricted to that
     exact named card** (Lore Weaver may pair only with Ley Weaver), unlike generic "Partner" which
     pairs with any other generic-partner commander.
   - The app must validate pairs when building a deck/starting a game: Lore Weaver + Ley Weaver is
     legal as two commanders; Lore Weaver + any other partner is not (and a lone Lore Weaver cannot
     produce a second commander). Both cards' color identities are unioned for deck construction
     and for the command zone. Commander tax is tracked per commander (each commander's casts), and
     either may be cast from the command zone.
   - The command zone holds both cards; if one is in the command zone it is not in the library, which
     matters for the ETB search below.
2. **Partner-with ETB trigger.**
   - "When this creature enters, target player may put Ley Weaver into their hand from their
     library, then shuffle." This is a **triggered ability** that triggers on **every** battlefield
     entry of Lore Weaver (cast, blink, reanimate, put onto the battlefield), not just when cast. It
     uses the stack.
   - **Target player** is chosen when the trigger is put on the stack. It may be **any player**
     (the controller, an opponent, a teammate), not just the controller. The target player makes the
     "may" decision on resolution.
   - On resolution, the **target player may search their library for a card named Ley Weaver, reveal
     it, put it into their hand, then shuffle their library** (the Oracle reminder text condenses
     this to "put Ley Weaver into their hand from their library, then shuffle"; the full keyword
     behavior includes searching and revealing). The player may decline; they may also search and
     fail to find (if no card named Ley Weaver is in that library), then shuffle.
   - The searched card goes to the **target player's** hand, not the trigger controller's. If the
     target is an opponent and they accept, the opponent gets Ley Weaver. This is a real choice.
   - "Reveal it" means the card is shown to all players before going to hand. Searching is a
     library search; the library is shuffled afterwards even on a failed search. Searching does not
     count as drawing.
   - If Ley Weaver is a commander in the command zone, it is not in the library, so the search finds
     nothing (unless another copy is in the library). If Ley Weaver is already in that player's
     hand/graveyard/exile, the search finds nothing in the library.
   - If the target player leaves the game before the trigger resolves, the ability has an illegal
     target and does nothing (fizzles); no search.
   - The trigger is controlled by Lore Weaver's controller, but the target player performs the search
     and choice. If the target is the controller, they choose for themselves.
3. **"{5}{U}{U}: Target player draws two cards."**
   - An **activated ability** with cost `{5}{U}{U}` (five generic, two blue). It has **no tap symbol**,
     so summoning sickness does not restrict it; it may be activated any time Lore Weaver's
     controller has priority, including during an opponent's turn, as long as Lore Weaver is on the
     battlefield.
   - **Target player** is chosen when the ability is activated (any player, including an opponent).
     On resolution, that player draws two cards. The ability uses the stack and can be responded to.
     If Lore Weaver leaves the battlefield in response, the ability still resolves (source
     independence).
   - If the targeted player is no longer in the game at resolution, the ability has an illegal target
     and does nothing.
   - "Draws two cards" means two separate draw events, one card at a time. If the player's library
     has one card, they draw it and then attempt to draw from an empty library and lose the game; if
     the library is empty, they lose without drawing.
   - The controller may target themselves, an opponent (helping them), or a teammate. There is no
     "you" restriction.
4. **No other abilities.** A 2/2 Human Wizard; partner-with and the activated draw are its only
   abilities.

### Human and bot requirements

- Human: deck/commander validation for the partner-with pair; on ETB, choose a target player (any
  seat), then let that player decide and, if accepted, search their library by name with a reveal and
  shuffle; on activation, choose a target player, pay `{5}{U}{U}`, and have that player draw two.
  The `target player` choice must be a real player picker, not the caster by default.
- Bot: understand the partner pair for deck legality; on ETB, decide which player to target (usually
  itself, unless helping an opponent is somehow useful) and whether to search; on activation, decide
  whether to target itself (draw) or an opponent (usually not). The bot must use the shared
  search/shuffle and draw resolvers.

### Edge cases

- The ETB trigger fires on every entry, including blink loops; each entry is a new trigger.
- The target player may decline; no search, no shuffle.
- The target player may search and fail to find; the library is still shuffled.
- The card is revealed before going to hand.
- Searching an opponent's library and putting the card into **their** hand is not a "you get it"
  effect; the opponent benefits.
- If the target player is the controller and Ley Weaver is their commander in the command zone, the
  search finds nothing.
- If Lore Weaver and Ley Weaver are both commanders, the ETB search can never find Ley Weaver (it is
  in the command zone), so the trigger is effectively blank unless another copy exists in the
  library.
- If the ETB trigger is countered or the target seat has left, nothing happens.
- The activated ability can target any player, including one at low life; drawing two from an empty
  library loses that player the game.
- The activated ability can be used at instant speed (no tap symbol) and repeatedly if mana allows.
- The activated ability's draw happens for the targeted player even if Lore Weaver is removed in
  response.
- If an effect changes Lore Weaver's controller after the trigger is put on the stack, the trigger's
  controller (who controls the ability) does not change; only the target matters.
- Partner-with pairing is not the same as generic Partner: Lore Weaver cannot pair with an unrelated
  partner commander.

### Primitives needed

`PARTNER_WITH`, `COMMANDER_PAIR`, `TRIGGER_SELF_ETB`, `TARGET_PLAYER`, `OPTIONAL_EFFECT` (may),
`LIBRARY_SEARCH_BY_NAME`, `REVEAL`, `LIBRARY_SHUFFLE`, `ACTIVATED_ABILITY_ENGINE`,
`TARGET_PLAYER`/`TARGET_ANY`, `DRAW`, `MULTIPLAYER_OPPONENTS`, `STACK_PRIORITY`,
`COMMANDER_PERMISSION`.

---

## 8. Gravitational Shift

- **scryfall_id:** `bad32b9f-0aa4-4036-90e6-c087cffd52e7`
- **Catalog:** `{3}{U}{U}`, MV 5, Enchantment, colors `U`, identity `U`, rare, ROE, no keywords.
- **Oracle text (verbatim):**

```text
Creatures with flying get +2/+0.
Creatures without flying get -2/-0.
```

### Required behavior

1. **Two static continuous abilities on an enchantment.**
   - While Gravitational Shift is on the battlefield, it applies a continuous effect to **all
     creatures on the battlefield**, regardless of controller (including its own controller's and
     all opponents'). It is global, not "you control".
   - It does not affect noncreature permanents. If a permanent becomes a creature, it is affected; if
     a creature stops being a creature, it stops being affected.
   - The effect ends immediately when Gravitational Shift leaves the battlefield (destroyed, exiled,
     bounced, sacrificed). It is not a trigger and cannot be responded to; it applies as soon as the
     enchantment enters.
2. **Layer 7c P/T modification with a flying condition.**
   - Both clauses are **power/toughness modifying continuous effects** (layer 7c). They modify only
     power: `+2/+0` for creatures **with flying**, `-2/-0` for creatures **without flying**.
   - The condition "with flying"/"without flying" is evaluated using the creature's **effective**
     abilities at the time the layer-7c effect applies. Flying may be intrinsic or granted by a
     layer-6 effect (e.g., Vulture's attack trigger, an Aura, an Equipment, a lord, a changeling
     grant). A creature with **reach but no flying** is "without flying" and gets `-2/-0`. A creature
     that gains flying becomes `+2/+0`; if it loses flying, it becomes `-2/-0`. This is a
     **dependency**: abilities must be computed (layer 6) before the P/T condition is evaluated
     (layer 7c).
   - Ordering relative to other P/T effects: base P/T and CDAs first (7a), then other continuous
     modifiers (7b–7c, timestamp/dependency order), then counters (7d), then switching (7e). This
     card applies in 7c after CDAs but before +1/+1 counters. Two copies of Gravitational Shift
     stack: flyers `+4/+0`, nonflyers `-4/-0`.
   - Power may become **negative** (e.g., a 1/1 without flying becomes `-1/1`); toughness is unchanged,
     so the creature does not die from this alone. In combat, a creature with power 0 or less deals
     **0 damage** (negative power is treated as 0 for damage). The displayed power should show the
     negative value or a clamped 0 consistently; the rules value is negative, damage is 0.
   - If a creature has 0 or less toughness for other reasons, SBAs apply; this card does not change
     toughness, so it never kills by itself.
   - The enchantment itself is not a creature, so it is not affected. If it becomes a creature
     (animation), it applies to itself: no flying → `-2/-0` (its own power drops, possibly to
     negative; its toughness is unchanged), and it still functions.
3. **No other abilities.** It is a normal enchantment; it can be destroyed like any enchantment, and
   its effect ends when it leaves.

### Human and bot requirements

- Human: display effective P/T for every creature with the modifier applied (including negative
  power); recompute when flying is granted/lost (Vulture, Equipment, Auras) and when the enchantment
  enters/leaves; use the modified P/T for combat damage, blocking, "greatest power", and any
  power/toughness thresholds. Do not apply it to noncreatures.
- Bot: compute `botPower`/`botToughness` through the shared continuous-effect resolver, including
  granted flying, so its combat and threat evaluation match the human seat. The current
  `base + counters` computation is wrong here for every creature.

### Edge cases

- A creature with flying and reach gets `+2/+0` (flying wins; reach is irrelevant).
- A creature with reach but no flying gets `-2/-0`.
- A creature that gains flying from Vulture's trigger during the same combat becomes `+2/+0`
  immediately; blockers see the modified power.
- A creature that loses flying (e.g., loses all abilities) flips from `+2/+0` to `-2/-0`.
- Multiple Gravitational Shifts stack; each applies its own `+2/+0` or `-2/-0`.
- A 1/1 without flying becomes `-1/1`; it deals 0 damage and does not die.
- A 0/1 without flying becomes `-2/1`; still alive, deals 0.
- The effect applies to opponents' creatures as well; it is symmetric.
- If the enchantment leaves, all modifiers are removed immediately; toughness is unaffected, so no
  death from the removal itself.
- An animated Gravitational Shift (a creature itself) is affected by its own ability if it lacks
  flying.
- Relevant condition checks: "creatures with flying" includes creatures with flying from any source;
  "creatures without flying" includes creatures with reach, protection from flying, etc.
- If a creature is both a creature and another type, it is still affected.
- Counters are applied after this effect; a flying 2/2 with a +1/+1 counter is 5/3 (`2+2+1` / `2+0+1`).
- The static ability does not target and does not use the stack.

### Primitives needed

`CONTINUOUS_LAYERS` (layer 7c, dependency ordering), `KEYWORD_FLYING` / `FLYING_STATUS`,
`CONDITIONAL_STATIC_PT`, `EFFECTIVE_PT`, `POWER_LOOKUP`, `STATIC_PLAYER_EFFECTS`,
`PT_MOD`/`PT_MOD_UNTIL_EOT` (permanent-duration variant), `SUBTYPE_QUERY`, `SBA_ENGINE`,
`COMBAT_KEYWORDS` (power 0 damage).

---

## 9. Brighthearth Banneret

- **scryfall_id:** `cb44df5b-6c89-46ae-b068-5056b8c4c189`
- **Catalog:** `{1}{R}`, MV 2, Creature — Elemental Warrior, 1/1, colors `R`, identity `R`, common,
  MOR, keyword `Reinforce`.
- **Oracle text (verbatim):**

```text
Elemental spells and Warrior spells you cast cost {1} less to cast.
Reinforce 1—{1}{R} ({1}{R}, Discard this card: Put a +1/+1 counter on target creature.)
```

### Required behavior

1. **Subtype-specific cost reduction (static).**
   - While Brighthearth Banneret is on the battlefield, **Elemental spells and Warrior spells you
     cast cost `{1}` less to cast**. It applies only to **spells** cast by the Banneret's
     **controller** (the caster); spells cast by opponents are unaffected even if the opponent's
     spell is an Elemental/Warrior spell.
   - "Elemental spells and Warrior spells" are spells (on the stack) with the **Elemental** or
     **Warrior** subtype. A creature spell with either subtype qualifies; a Kindred/Tribal or other
     spell with those subtypes also qualifies. A spell with **both** subtypes still gets only
     **`{1}`** total from this one ability (the clause is one reduction, not one per matching word).
   - The reduction applies to the **generic part of the total cost**, not to colored pips. It cannot
     reduce a colored requirement. If the spell's total cost has no generic component (e.g., `{R}`),
     the reduction does nothing (generic cannot go below 0). Examples: `{2}{R}` Elemental → `{1}{R}`;
     `{R}` Elemental → `{R}` (no change); `{4}{R}{R}` Warrior → `{3}{R}{R}`.
   - The reduction applies to the **total cost** after increases and additional costs are added, and
     before payment. For an `{X}` spell, X is chosen, then the total is computed, then the reduction
     lowers the generic part (not below 0). Multiple Bannerets stack: two give `{2}` off; three give
     `{3}` off, subject to the generic floor.
   - It applies to **alternative costs** too (e.g., an escape or flashback cost) when the cast spell
     has the matching subtype and is cast by the controller. It does **not** apply to activated
     abilities (including Reinforce), triggered abilities, or copies of spells (copies are not cast).
   - The ability is a static ability that functions only while Banneret is on the battlefield; if it
     leaves before the spell is cast, no reduction. The reduction is locked in at the moment of
     casting (cost is determined then).
   - It does not reduce the Banneret's own cost if it is not on the battlefield yet (it is on the
     battlefield only after it resolves); a second Banneret already on the battlefield does reduce
     the cost of casting another one.
2. **Reinforce 1 — `{1}{R}`.**
   - Reinforce is a **static ability that allows an activated ability from the hand**: "`{1}{R}`,
     Discard this card: Put a +1/+1 counter on target creature." (Reinforce N puts N +1/+1 counters;
     here N=1, so exactly one +1/+1 counter.)
   - **Zone:** functions only while Brighthearth Banneret is in its **owner's hand**. It cannot be
     activated from the battlefield, graveyard, exile, stack or library.
   - **Timing:** it is an activated ability, not a sorcery; it may be activated any time its
     controller has priority, including during an opponent's turn and in response to spells/abilities.
     It is not a mana ability.
   - **Cost:** `{1}{R}` (one generic, one red) **and** discard this card. The discard is part of the
     cost: the card moves from hand to its owner's graveyard (or exile if a replacement like madness
     applies — this card has none) before the ability resolves. Costs are paid even if the ability
     later does nothing.
   - **Target:** target creature — **any** creature (yours or an opponent's), on the battlefield. The
     target is chosen on activation. On resolution, if the target is still a legal creature, put
     exactly one **+1/+1 counter** on it. If the target is gone or illegal, the ability does nothing
     (costs already paid).
   - The ability can target the same creature multiple times across separate activations (from
     multiple Bannerets or if returned to hand). It cannot target a creature that has left the
     battlefield or is not a creature.
   - The source card need not remain in hand during resolution; it is already in the graveyard from
     the cost, and the ability still resolves.
3. **No other abilities.** 1/1 Elemental Warrior; the cost reduction and Reinforce are its only
   abilities.

### Human and bot requirements

- Human: show the reduced cost on Elemental/Warrior spells in hand and in the cast dialog (generic
  only, floor 0, stacking with other reductions); in hand, offer the Reinforce activation at instant
  speed, require paying `{1}{R}` and discarding the card, and let the player choose any target
  creature. Apply one +1/+1 counter on resolution.
- Bot: compute its castable Elemental/Warrior spells with the discount, and decide whether to use
  Reinforce from hand (spend `{1}{R}` + the card for a +1/+1 counter, usually on its best creature).
  The bot must not apply the discount to opponents' spells, to non-matching spells, to colored pips,
  to Reinforce, or to copies, and must not "cast" Reinforce as a spell.

### Edge cases

- A spell with both Elemental and Warrior subtypes gets only `{1}` off.
- A spell with no generic component is unaffected by the reduction.
- Two Bannerets reduce by `{2}` (generic floor 0).
- The discount does not pay colored pips; a `{R}` Elemental still costs `{R}`.
- The discount applies once per Banneret; it is not a per-subtype multiplier.
- It applies to an `{X}` Elemental spell after X is chosen; the generic part is reduced, not X
  itself (the reduction is visible as a lower total).
- It applies to alternative costs of matching spells, but not to Reinforce.
- Reinforce from hand is instant-speed and can be used in response; discarding the card is a cost, so
  the card is in the graveyard when the ability resolves.
- Reinforce can target an opponent's creature (e.g., political or to trigger "when counters are put").
- If the target is removed in response, the counter is not put (the card is still discarded).
- The Banneret's own Reinforce ability cannot be used once it is on the battlefield (not in hand).
- If the Banneret is discarded by another effect, Reinforce is no longer available.
- If a spell's subtype changes while on the stack (rare), the cost is locked at cast time.
- The reduction does not apply to the commander tax as a separate cost? Commander tax is an
  additional cost for casting from the command zone; the reduction applies to the total cost, so it
  can reduce generic including tax's generic, subject to the floor (the exact interaction should be
  covered by the cost pipeline).
- If a spell is copied, the copy has no cost and gets no reduction (copies aren't cast).

### Primitives needed

`COST_REDUCTION_CONDITIONAL` (subtype-filtered, generic-only, controller-scoped),
`COST_MODIFIER_PIPELINE`, `SUBTYPE_QUERY`, `MANA_VALUE_QUERY`, `ACTIVATED_ABILITY_ENGINE` (from
hand), `COST_DISCARD_SELF`, `COUNTER_TYPED` (+1/+1), `TARGET_SELECTOR` (any creature),
`STACK_PRIORITY`, `SPELL_COPY` (negative case).

---

## 10. Drill Too Deep

- **scryfall_id:** `b9d3b6e8-47c8-49e3-b204-8b659e127bde`
- **Catalog:** `{1}{R}`, MV 2, Instant, colors `R`, identity `R`, common, EOE, no keywords.
- **Oracle text (verbatim):**

```text
Choose one —
• Put five charge counters on target Spacecraft or Planet you control.
• Destroy target artifact.
```

### Required behavior

1. **Modal spell — "Choose one —".**
   - The spell has **two modes**. As part of **casting** it, the controller chooses **exactly one**
     mode; the choice is locked in and is not changed later. The unchosen mode is not used at all.
   - **Targets for the chosen mode are chosen on cast**, when the spell is put on the stack. The
     spell is an **instant** and may be cast any time its controller has priority (including in
     response and on an opponent's turn).
   - A mode can be chosen only if it has at least one legal target (for these modes, the mode's
     target). If neither mode has a legal target, the spell cannot be cast. Because both modes
     require a target, the controller must pick a mode with a legal target; if the chosen mode's
     target becomes illegal before resolution, the spell **does nothing** (it does not fall back to
     the other mode).
   - If the spell is **copied**, the copy has the **same chosen mode and the same target** (copies
     copy the mode and targets); the copy resolves independently. It is not re-choosable.
   - The mode choice and target choice are part of casting; they are not a separate trigger. Counters
     or spell-copy effects that copy "the spell" copy the chosen mode.
2. **Mode 1 — "Put five charge counters on target Spacecraft or Planet you control."**
   - **Target:** a **permanent you control** that has the **Spacecraft** subtype or the **Planet**
     subtype. "Spacecraft or Planet" is an either/or subtype requirement; the target must have at
     least one of those subtypes. It must be a permanent on the battlefield (not a card in another
     zone). "You control" is checked when choosing the target; if control changes before resolution,
     the spell still resolves (control is a targeting-time condition), but the permanent must still
     be a legal target with the required subtype/existence at resolution.
   - **Effect:** put **five charge counters** on that permanent. Charge counters are a **specific
     counter kind**, distinct from +1/+1, −1/−1, loyalty, lore, etc. They accumulate with existing
     charge counters and with other effects. On a **Spacecraft with Station**, charge counters count
     toward the "9+ charge counters" threshold (animate, flying, first strike), so this mode can
     animate a Station permanent.
   - Counters are put on resolution. If the target has left the battlefield or lost the required
     subtype, the mode does nothing (and since it is the chosen mode, the whole spell does nothing).
     If a replacement/effect prevents counters, apply it.
   - "Spacecraft" and "Planet" are subtypes; the engine must parse subtypes rather than substring-
     match the type line, and must support nonartifact permanents with those subtypes.
   - Putting counters is not damage and is not targeting a creature unless the permanent is also a
     creature; it is unaffected by hexproof/shroud (the target is a permanent you control and the
     spell targets it, so normal targeting rules apply — hexproof/shroud/protection from red could
     make it illegal).
3. **Mode 2 — "Destroy target artifact."**
   - **Target:** any **artifact** permanent on the battlefield, regardless of controller (it does not
     say "you control" and does not say "opponent controls"). It can be a noncreature artifact or an
     artifact creature.
   - **Effect:** destroy the target artifact. This is a **destruction** effect: it interacts with
     **indestructible** (destroy does nothing to an indestructible permanent) and **regeneration**
     (a regeneration shield replaces the destruction and taps/removes from combat instead). If the
     target is no longer an artifact at resolution (type change) or has left the battlefield, the
     spell does nothing.
   - If the artifact is a token, it is destroyed and then ceases to exist.
   - It does not exile, so death/“dies” triggers for artifact creatures do fire (they go to the
     graveyard).
4. **Resolution and fizzling.**
   - Modal spells with a single target: if that target is illegal at resolution, the spell does not
     resolve (it is removed from the stack with no effect). It does not choose the other mode.
   - If the spell is countered, neither mode happens.
   - If the chosen mode's target is legal but an effect replaces the effect (e.g., "if a counter
     would be put, put twice that many"), apply the replacement.
   - Cost `{1}{R}`; normal cost modifiers apply; it is an instant for timing and for "cast an
     instant" triggers.
5. **No other abilities.** A normal modal instant; no flashback, no alternative cost.

### Human and bot requirements

- Human: on cast, present a **mode picker** (exactly one) and filter legal targets per mode: mode 1
  shows only permanents you control with Spacecraft or Planet; mode 2 shows all artifacts (both
  seats). Disable a mode with no legal target; disable casting if neither has one. Resolve the
  chosen mode only. Show charge counters as a distinct kind and use them for Station's 9+ check.
- Bot: choose a mode by board context (charge counters to enable/advance a Station permanent vs.
  destroying a key artifact), pick a legal target for that mode, pay `{1}{R}`, and resolve only that
  mode. The bot must not treat the spell as "always destroy" (current parser behavior) and must not
  put charge counters into the scalar +1/+1 counter.

### Edge cases

- Only a Spacecraft/Planet you control exists, no artifacts: mode 1 is the only legal choice.
- Only an artifact exists, no Spacecraft/Planet you control: mode 2 is the only legal choice.
- No legal target for either mode: the spell cannot be cast; the UI/bot must prevent it.
- The chosen target is removed in response: the spell fizzles; the other mode is not used.
- Control of the Spacecraft/Planet changes in response: the spell still resolves on it (control is a
  targeting-time condition), provided it still has the subtype and is on the battlefield.
- The Spacecraft/Planet loses the subtype before resolution: the mode fizzles.
- The artifact becomes indestructible before resolution: destroy does nothing; it stays.
- The artifact is regenerated: the shield replaces destruction (tap, remove from combat, remove
  damage); it is not destroyed.
- The artifact is a token: it is destroyed and ceases to exist; dies triggers see it die.
- Five charge counters on a Station permanent: if this reaches 9+, the Station animation and
  flying/first strike apply immediately; if it was a creature with summoning sickness, it still
  cannot attack that turn.
- Charge counters are not +1/+1 counters: they do not modify P/T and are not affected by
  "counter annihilation"; proliferate must add charge counters, not increment a scalar.
- If the spell is copied, the copy repeats the same mode and target; if the target is now illegal,
  the copy fizzles.
- If the chosen mode's target has hexproof/shroud/protection from red, it is not a legal target (the
  spell targets), so that mode may be unavailable or the spell illegal.
- The spell is an instant: it can be cast in response and on an opponent's turn; strict mode must
  allow instant timing.
- Cost reduction/increase effects apply to `{1}{R}`; the mode choice does not change the cost.
- The bullets must not be parsed as two simultaneous effects; only the chosen mode resolves.

### Primitives needed

`MODAL_SPELL` (choose one, lock mode, copy mode), `STACK_TARGETS`, `TARGET_SELECTOR`
(subtype "Spacecraft or Planet you control"; "artifact"), `COUNTER_TYPED` (charge counters),
`COUNTER_THRESHOLD_CDA` (Station 9+ synergy), `DESTROY_INDESTRUCTIBLE_REGENERATION`,
`INDESTRUCTIBLE`, `REGENERATION_SHIELD`, `CONTINUOUS_LAYERS` (subtype/type checks),
`SPELL_COPY`, `STACK_PRIORITY`, `SBA_ENGINE`.
