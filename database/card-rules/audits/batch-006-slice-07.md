# Batch 006 — slice 07 (rows 561–570)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 561–570 (1-based, header excluded; CSV lines 562–571, batch 6).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog (including line breaks).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`,
`resources/js/lib/cardRules/*` and the tabletop state in `resources/js/pages/Tables/Show.tsx`.
Important context for every card below:

- `TabletopCardItem` (`resources/js/components/tabletop/ScryModal.tsx`) and `BotPermanent`
  (`resources/js/lib/botEngine.ts`) store a single scalar `counters: number`. There is no counter
  kind, so charge, lore, −1/−1 and +1/+1 counters are indistinguishable.
- The text parser (`parseCardEffects`) is zone-, trigger-, duration- and target-blind. When a
  permanent is cast it is run over the whole Oracle text as if every clause were an ETB effect
  (`Show.tsx` `castSpell` → `applyEffectsBatch`), so several cards in this slice would misfire:
  - Haunted Dead's token line is parsed, but the token is built by `buildTokenCard` as a 1/1 white
    creature with no flying (flying is only added when the name is exactly `Spirit Soldier`).
  - Caustic Hound's dies trigger ``each player loses 4 life`` is parsed as an ETB and applied only
    to the caster's life (`applyEffectsBatch` `lose_life` mutates `curLife` only).
  - Summon: Primal Odin's chapter III (`draw two`, `each player loses 2 life`) and chapter I
    (`Destroy target ...`) are parsed as one ETB, while lore counters and chapters are ignored.
  - Gnawing Crescendo's delayed token line is parsed as an immediate token creation; the real
    delayed trigger, the "nontoken", "dies", "this turn" and "can't block" pieces are all lost.
  - Wedgelight Rammer's token is created as a 1/1 white nonartifact creature, not a 2/2 colorless
    Robot artifact creature, and Station is not parsed at all.
- Lands played in strict mode only run `entersTappedInfo` and get no ETB handling at all
  (`playFromHand`, `Show.tsx` ~1205–1225), so Kazandu Refuge would gain no life; in non-strict mode
  it enters untapped and gains no life either. `handleTutorToBattlefield` never consults
  `entersTappedInfo`.
- The bot engine has no stack, triggers, priority, attachments, marked damage or layers. Its combat
  is the heuristic `defendAgainst`, which knows only `flying` (attacker selection) and `lifelink`,
  never trample, first strike, reach, block legality or a damage-assignment step.

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Generic triggered abilities: event subscription, trigger-to-stack, APNAP ordering, intervening-if check on trigger and on resolution, source-on-battlefield check, last-known information | MISSING | Only one-off helpers exist (`battlefield-entries`, `recursion-power`, `xenagos`, `rhonas`, `land-search`) plus display-only `parsePhaseTriggers`. No event bus and no general trigger stack. |
| `TRIGGER_SELF_ETB` | "When this permanent enters" as a real trigger, separate from the permanent's cast resolution, firing on every entry path | MISSING | ETB text is applied inline in `castSpell`/`applyEffectsBatch`; land entries skip effects entirely. There is no trigger object, so nothing can be responded to and re-entry paths differ. |
| `TRIGGER_DIES` | "When this creature dies" (battlefield → graveyard from any cause), with last-known controller and source | MISSING | Destruction is an ad-hoc state edit (`removeOwnPermanent`, `sendFromBattlefield`, `moveCard`); no event is emitted. |
| `TRIGGER_DELAYED` | "… this turn" delayed/lingering triggered abilities created by a resolving spell, with expiry at end of turn | MISSING | Per-turn state is limited to `landsPlayedThisTurn` / `commanderCastCount`; no delayed trigger registry. |
| `EVENTS_ZONE_CHANGE` | Enters / leaves / dies / sacrifice / discard / exile events with source identity and origin zone | PARTIAL | The page and bot move cards explicitly (`moveCard`, `sendFromBattlefield`, `sacrificeForLandSearch`, `counterStackItem`); nothing publishes zone-change events. |
| `EVENTS_COMBAT_DAMAGE` | Per-source combat-damage events with the damaged player identity | MISSING | `defendAgainst` computes a single aggregate number and applies it; no per-creature damage event. |
| `TOKEN_CREATE_TYPED` | Create a token with full printed characteristics (color, artifact/creature/enchantment types, subtypes, P/T, keywords/token abilities) and a distinct token identity | PARTIAL | `parseCardEffects` has a `create_token` regex and `buildTokenCard` builds a hardcoded 1/1 white `Spirit Soldier` (flying only for that exact name) or a Treasure. Color, artifact type, P/T and token abilities from the clause are ignored. |
| `COUNTER_TYPED` | Per-permanent counters stored by kind (charge, lore, +1/+1, −1/−1, stun, …) with counts and characteristic derivation | MISSING | One scalar `counters` used as +1/+1, loyalty or damage depending on context (`getInitialBattlefieldCounters`, `adjustCounter`, `adjustLoyalty`). |
| `COUNTER_THRESHOLD_CDA` | Continuous "at N+ charge counters it is/gets X" characteristic-defining abilities keyed to a counter kind | MISSING | No counter kinds and no continuous re-evaluation. |
| `SBA_ENGINE` | State-based actions: toughness ≤ 0, lethal marked damage, legend rule, counter annihilation, attached-aura legality, Saga sacrifice | MISSING | No SBA pass; death is decided inline per effect. |
| `CONTINUOUS_LAYERS` | Continuous-effect engine with CR 613 layers, timestamps, dependencies and durations | MISSING | P/T is computed inline as `base + counters`; abilities are read only from printed text. |
| `PT_MOD_UNTIL_EOT` | "+N/+0 until end of turn" applied to a resolving, locked-in set of creatures, expiring in cleanup | MISSING | No temporary P/T modifiers, no locked set, no cleanup-step expiry. |
| `KEYWORD_GRANT_STATIC` | Continuous ability granting a keyword to other permanents ("other creatures you control have trample"), dynamic with control/entry/leaving | MISSING | `cardHasKeyword` reads only the card's own `keywords`/Oracle text; nothing grants abilities across permanents. |
| `ABILITY_GRANT` | Granting a triggered ability to a permanent ("gains 'Whenever …'") with the grant lasting while the permanent is on the battlefield | MISSING | No granted abilities; only printed abilities are read. |
| `TYPES_ANIMATE` | Continuous type change / animation ("it's an artifact creature at 9+") in addition to existing types, with P/T | MISSING | Type line is static catalog data. |
| `COMBAT_KEYWORDS` | Combat keyword behavior: flying/reach, first strike/double strike steps, trample, deathtouch, menace, vigilance | PARTIAL | Only `lifelink` and a `flying` attacker heuristic exist in `defendAgainst`; no first-strike damage step, no evasion legality, no menace. |
| `COMBAT_BLOCKS` | Blocker declaration, attacker↔blocker pairs, blocking order, "is blocked" status, remove-from-combat | MISSING | The human seat has no blocker declaration; `defendAgainst` is a bot-only heuristic that discards pairings. |
| `TRAMPLE_ASSIGN` | Assign lethal damage to each blocker in order, then excess to the attacked player/planeswalker/battle | MISSING | `defendAgainst` ignores excess; no damage assignment. |
| `ACTIVATION_COSTS_COMPOSITE` | Atomic multi-part costs: mana + `{T}` + pay life + sacrifice + discard + tap-another, with player choices and ordering | PARTIAL | `canActivateTapAbility` + `getTapAbilityMana` cover mana + `{T}` for simple tap abilities; `sacrificeForLandSearch` hardcodes one sacrifice flow. No general cost pipeline. |
| `COST_PAY_LIFE` | Pay N life as an activation/additional cost, including life floor and losing at 0 | MISSING | Life change exists only as a resolution effect (Talisman's `lose-life`) in `filtered-mana.ts`; not a cost primitive. |
| `COST_SACRIFICE_SELF` | Sacrifice the source as a cost, moving it to the graveyard before the ability resolves | PARTIAL | Only the Sakura-Tribe Elder flow in `land-search.ts` / `sacrificeForLandSearch`. |
| `COST_DISCARD_N` | Discard N chosen cards as a cost, with multi-select and per-card discard events | MISSING | No discard-as-cost; `moveCard` is a manual one-card move restricted to the end step in strict mode. |
| `COST_CHOOSE_CREATURE_OR_EXILED` | Additional-cost choice of a creature you control or a warped creature card you own in exile | MISSING | No additional-cost choice, no exile-card chooser, no warp marker. |
| `GRAVEYARD_ACTIVATED_ABILITY` | Activated abilities that function only from the graveyard, with graveyard-source legality and re-entry | MISSING | `recursion-power.ts` only returns a card to hand; the graveyard is a passive list in both seats. |
| `MADNESS` | Discard replacement (exile instead of graveyard) plus a madness trigger allowing a cast for the madness cost or a graveyard move | MISSING | No alternative costs, no cast-from-exile, no discard replacement. |
| `WARP` | Warp alternative cost from hand, delayed exile at the next end step, a persistent "warped" marker in exile, and later casting from exile | MISSING | No alternative costs, no delayed exile, no exile provenance marker. |
| `FLASH_PRIORITY` | Cast at instant speed in response, with a real priority/response window | PARTIAL | `isInstantSpeed` treats Flash as instant speed, but the table has no priority window and strict casting only checks whose turn it is. |
| `SPELL_TARGET_REDIRECT` | Change the target of a spell on the stack, including "targets only a single creature" filtering and new-target legality | MISSING | `StackItem` holds only `item` + parsed `effects`; it has no target list, so nothing can be retargeted. |
| `STACK_TARGETS` | Explicit target objects on stack entries, chosen on cast, re-checked on resolution, fizzle on illegal targets | MISSING | `getTargetingSpec` is a spell-only heuristic resolved through `pendingTarget` after the stack item has already been popped. |
| `SAGA_ENGINE` | Lore counters, "as this enters"/precombat-main counter addition, chapter triggers (including multi-chapter triggers from multiple counters), and self-sacrifice after the final chapter | MISSING | No lore counters, chapters, or Saga type handling anywhere. |
| `LOSE_GAME_EFFECT` | "That player loses the game" as an effect distinct from damage and life loss | MISSING | Players are removed only by empty library, commander damage or 0 life in the bot engine. |
| `EACH_PLAYER_LIFE_LOSS` | "Each player loses N life" applied simultaneously to every living seat | MISSING | `applyEffectsBatch` `lose_life` decrements only the caster's `curLife`; opponent life is a separate field it never touches. |
| `DAMAGE_DYNAMIC_POWER` | Deal damage equal to a creature/card's power, evaluated at resolution (or last-known if it left) | PARTIAL | `getTargetingSpec` matches only fixed-number damage; `TargetingSpec.amount` is a constant. |
| `DAMAGE_MARKED` | Marked damage on permanents, lethal-damage SBA, deathtouch, damage prevention and regeneration interaction | MISSING | Damage either reduces life or instantly destroys in the target handlers; no marked damage. |
| `LKI` | Last-known information for permanents that left the battlefield (power, toughness, controller, creature-ness) | MISSING | Objects are removed from the arrays; nothing snapshots characteristics. |
| `POWER_LOOKUP` | Current effective power (counters, pumps, CDAs, `*`) for a battlefield permanent | PARTIAL | `getEffectiveCreaturePower(card, counters)` is base + scalar counters; no continuous modifiers and no `*`. |
| `FETCH_BASIC_LAND` | Search own library for a basic land card, put it onto the battlefield (optionally tapped), then shuffle; support fail-to-find | PARTIAL | `land-search.ts` supports only exact names `Sakura-Tribe Elder` (basic, tapped, sacrifice) and `Wood Elves` (Forest, untapped); Prismatic Vista is rejected. |
| `LIBRARY_SHUFFLE` | Shuffle after a search | EXISTS | `shuffleArray` in `Show.tsx`; `finishLandSearch` and the tutor close handler both shuffle. |
| `ENTERS_TAPPED_REPLACEMENT` | "This permanent enters tapped" as a replacement effect on every entry path | PARTIAL | `entersTappedInfo` text heuristic; honoured in `playFromHand` (strict) and bot land play, ignored in non-strict mode and in `handleTutorToBattlefield`. |
| `MANA_CHOICE_OUTPUT` | A mana ability that produces one of several colors, with the choice made by the activating player | PARTIAL | `getTapAbilityMana` keeps the first color of an "or" and never asks; `chosen-mana.ts` / `mana-activation.ts` only support a fixed named list (Arcane Signet, Fellwar Stone, Birds of Paradise, Gruul Signet, Talisman of Impulse). |
| `TARGET_SELECTOR` | Target legality for creatures/permanents/players with "an opponent controls", hexproof, shroud, protection and illegal-target rechecks | PARTIAL | `TargetingSpec` supports destroy/exile/bounce/fixed damage; it does not encode "an opponent controls" (a destroy target can be pointed at the caster's own permanent), and hexproof/protection are not enforced for spells. |

---

## 1. Haunted Dead

- **scryfall_id:** `49fae417-c4f4-478c-86c4-83094306b8d4`
- **Catalog:** `{3}{B}`, MV 4, Creature — Zombie, 2/2, colors `B`, identity `B`, uncommon, INR.
- **Oracle text (verbatim):**

```text
When this creature enters, create a 1/1 white Spirit creature token with flying.
{1}{B}, Discard two cards: Return this card from your graveyard to the battlefield tapped.
```

### Required behavior

1. **ETB triggered ability (a trigger, not a replacement).**
   - "When this creature enters" uses the stack and can be responded to. It triggers on every
     battlefield-entry path: cast, reanimation, blink, and the card's own graveyard ability.
   - If Haunted Dead is countered, it never enters and never triggers. If it enters and is removed
     in response to the trigger, the token is still created.
   - The token is a **1/1 white Spirit creature token with flying**. It is white, its only creature
     subtype is Spirit, and flying is an intrinsic static ability of the token. It is not an
     artifact, not black, and has no other abilities.
   - The token enters under the control of the player who controls Haunted Dead as it enters. If
     that player leaves the game, the token is exiled.
   - Token creation can be replaced or doubled (e.g., token doublers); the engine must route it
     through the token-creation primitive, not append a hardcoded card.
2. **Graveyard activated ability.**
   - Text: `{1}{B}, Discard two cards: Return this card from your graveyard to the battlefield tapped.`
   - This ability **functions only while Haunted Dead is in its owner's graveyard**. It is not
     available from hand, battlefield, exile or the stack. It is an activated ability that uses the
     stack (not a mana ability) and may be activated any time its controller has priority, including
     during an opponent's turn.
   - **Cost:** `{1}{B}` (one generic plus one black) **and** discard two cards. The two discarded
     cards are chosen by the activating player, may be any cards in that player's hand, and are
     discarded as part of the cost before the ability is put on the stack. Discarding is one cost
     payment but each discarded card is a separate discard event for other triggers.
   - The player must have at least two other cards in hand; Haunted Dead itself is in the graveyard
     and cannot be one of the discarded cards.
   - The generic part may be paid with any colors; the black pip requires black (or a legal
     substitute such as generic-restricted sources only if a real effect allows it — none here).
   - **Effect on resolution:** if Haunted Dead is still in the graveyard, return it to the
     battlefield **tapped**, under its owner's control. If the card left the graveyard before
     resolution (e.g., an opponent exiles it in response), the ability does nothing.
   - Returning it to the battlefield is an entry, so its ETB trigger fires again and creates another
     Spirit token.
   - It enters tapped, and as a creature with no haste it is summoning sick (cannot attack or use a
     `{T}` ability that turn).
   - Costs are paid even if the ability fizzles; the discarded cards stay in the graveyard.
3. **Static characteristics.** 2/2 black Zombie, no other abilities. It is a normal creature for
   blocking, targeting, and type/color effects.

### Human and bot requirements

- Human: show a graveyard-zone action on the card; open a multi-select of the hand requiring exactly
  two cards; enforce `{1}{B}`; pay and move the cards; put Haunted Dead onto the battlefield tapped;
  then run its ETB trigger (token with flying) and handle responses before resolution.
- Bot: decide whether the recursion is worth two cards plus mana; choose the two least valuable
  cards; pay the cost; return it tapped; run the ETB token. The bot must not offer the ability while
  the card is in hand/battlefield and must not "cheat" it in from the graveyard.

### Edge cases

- Activating at instant speed during an opponent's turn is legal.
- If Haunted Dead is exiled from the graveyard in response, the ability resolves with no effect
  (costs already paid).
- Discarding two cards triggers "whenever you discard a card" abilities twice.
- The Spirit token's flying matters for evasion and for "creatures with flying" effects; the existing
  `buildTokenCard` would create a white 1/1 Spirit **without** flying (only `Spirit Soldier` gets
  flying), so a real token descriptor is required.
- Two Haunted Deads in the graveyard are independent; each has its own activation.
- If the return-to-battlefield is replaced (e.g., "enters tapped" is already true), it still enters
  tapped; if an effect would exile it instead of allowing it to enter, the replacement applies.
- If the player has exactly two cards and one is needed for something else, the choice matters.

### Primitives needed

`TRIGGER_SELF_ETB`, `TOKEN_CREATE_TYPED`, `GRAVEYARD_ACTIVATED_ABILITY`,
`ACTIVATION_COSTS_COMPOSITE`, `COST_DISCARD_N`, `EVENTS_ZONE_CHANGE`, `TRIGGER_ENGINE`,
`POWER_LOOKUP` (not for this card), `SBA_ENGINE` (summoning/tapped state).

---

## 2. Wedgelight Rammer

- **scryfall_id:** `2cb0984f-dc8b-4bb3-a4fd-8d6d4ae20198`
- **Catalog:** `{3}{W}`, MV 4, Artifact — Spacecraft, 3/4 printed, colors `W`, identity `W`, uncommon, EOE, keyword `Station`.
- **Oracle text (verbatim):**

```text
When this Spacecraft enters, create a 2/2 colorless Robot artifact creature token.
Station (Tap another creature you control: Put charge counters equal to its power on this Spacecraft. Station only as a sorcery. It's an artifact creature at 9+.)
9+ | Flying, first strike
```

### Required behavior

1. **ETB trigger — token.**
   - Create a **2/2 colorless Robot artifact creature token**. It is colorless (not white), an
     artifact **and** a creature, subtype Robot, 2/2, with no abilities. It can attack/block, be
     tapped for Station, and is affected by artifact and creature removal.
   - The token is created by a triggered ability that uses the stack and can be responded to. If the
     Rammer is removed in response, the token is still created. It triggers on every entry path.
   - The token enables Station on later turns (it is "another creature you control").
2. **Station (intrinsic activated ability).**
   - `Tap another creature you control: Put charge counters equal to its power on this Spacecraft.`
   - **Cost:** tap an untapped creature you control **other than this Spacecraft**. "Another" excludes
     the Rammer itself even after it becomes a creature. The creature must be untapped; if it is
     already tapped, the activation is illegal. Tapping a summoning-sick creature as a cost is legal
     (summoning sickness only restricts that creature's own `{T}` abilities and attacking), so a
     Robot token created this turn can be tapped immediately.
   - **Effect:** put **charge counters** (a specific counter kind) equal to the tapped creature's
     **current power** on the Rammer. Current power includes +1/+1 counters and continuous pumps. If
     the power is negative, put zero counters (a negative count is zero). If the creature left the
     battlefield before resolution (it was only a cost, not a target), use its last known power.
   - Counters are put on resolution; the ability uses the stack. Opponents may respond to the
     activation (e.g., remove the creature) and the counters still use last-known power.
   - **Timing restriction:** "Station only as a sorcery" means activate only during the controller's
     main phase, when the stack is empty (an empty-stack, own-turn timing window). It is not an
     instant-speed ability, and it cannot be activated in response to a spell.
   - Charge counters accumulate across activations and turns with no cap. Only charge counters count
     toward the 9+ threshold; +1/+1, stun or other counters do not.
3. **Animation and threshold static ability.**
   - While the Rammer has **9 or more charge counters**, it is an **artifact creature** in addition to
     its artifact type, with its printed **3/4** P/T, and it has **flying** and **first strike**.
   - Below 9 charge counters it is a **noncreature artifact**: it cannot attack or block, is not a
     legal "creature" target, and has no P/T for combat. It can still be the source of Station.
   - The check is continuous, not a one-time trigger: adding the 9th counter animates it; removing
     counters below 9 de-animates it and removes flying/first strike. If it was a creature with
     marked damage and de-animates, the damage remains marked; if it re-animates with lethal marked
     damage, state-based actions apply then.
   - Summoning sickness: if it animates on the turn it entered, it is a creature that entered this
     turn and cannot attack. If it entered on an earlier turn and animates later, it can attack that
     turn (it has been under its controller's control since their turn began).
   - Being a colored (white) artifact is normal; the color is from its mana cost and persists when
     it is not a creature.
4. **Static type line.** Artifact — Spacecraft; the Spacecraft subtype has no inherent rules beyond
   the Station/threshold text on the card.

### Human and bot requirements

- Human: show charge counters separately from +1/+1 counters and loyalty; offer Station only in the
  main phase with an empty stack; require choosing another untapped creature you control; compute
  its current power; show the 9+ threshold and animate/de-animate live; expose flying/first strike in
  combat. Tokens (including the Robot) must be legal Station fodder.
- Bot: on its main phases, evaluate Station (tap the lowest-value creature, prefer a token) to reach
  or exceed 9, then attack/block with the animated 3/4 flying first-strike body. The bot must not
  Station at instant speed or tap itself, and must recompute the threshold when counters change.

### Edge cases

- Station on the turn the Rammer enters is legal (it is an artifact, not summoning sick as an
  artifact), and it can reach 9+ that same turn; if it animates that turn it still cannot attack.
- Tapping a creature with 0 power adds zero charge counters; tapping a creature with negative power
  adds none.
- If the tapped creature is removed in response (e.g., sacrificed for mana), the counters use its
  last known power.
- A creature with "can't be tapped" or already tapped is not a legal cost.
- Multiple Spacecrafts each track their own charge counters and thresholds.
- Proliferate should add charge counters to a permanent with charge counters, but the current
  `proliferate` increments one scalar on every permanent with `counters > 0` and would also
  proliferate unrelated counters; it must become counter-kind aware.
- Removing counters below 9 while it has lethal marked damage and is a creature: the de-animation
  removes the creature type, but if it re-animates the damage is still marked.
- The threshold row is `9+ | Flying, first strike`; it is part of the card's rules text and must be
  parsed as a conditional static ability, not flavor.

### Primitives needed

`TRIGGER_SELF_ETB`, `TOKEN_CREATE_TYPED`, `COUNTER_TYPED`, `COUNTER_THRESHOLD_CDA`,
`TYPES_ANIMATE`, `KEYWORD_GRANT_STATIC` (conditional), `ACTIVATION_COSTS_COMPOSITE` (tap-another),
`COMBAT_KEYWORDS` (flying, first strike), `SBA_ENGINE`, `CONTINUOUS_LAYERS`, `POWER_LOOKUP`,
`LKI`.

---

## 3. Muck Drubb

- **scryfall_id:** `cb2aaec8-43a0-4639-8190-3ce1273a2711`
- **Catalog:** `{3}{B}{B}`, MV 5, Creature — Beast, 3/3, colors `B`, identity `B`, uncommon, TSR, keywords `Madness, Flash`.
- **Oracle text (verbatim):**

```text
Flash
When this creature enters, change the target of target spell that targets only a single creature to this creature.
Madness {2}{B} (If you discard this card, discard it into exile. When you do, cast it for its madness cost or put it into your graveyard.)
```

### Required behavior

1. **Flash.**
   - Muck Drubb may be cast any time its controller has priority, including during an opponent's
     turn and in response to a spell or ability. This requires a real priority/response window and a
     stack, not just "instants only on other turns".
2. **ETB triggered ability — redirect a spell.**
   - "When this creature enters, change the target of target spell that targets only a single
     creature to this creature."
   - **Target:** choose a **spell on the stack** that (a) targets exactly one object, (b) that object
     is a creature, and (c) has no other targets. A spell that targets two creatures, or a creature
     plus a player/permanent, does not qualify. An Aura spell that targets a single creature does
     qualify. A spell with zero targets does not.
   - The target spell's controller can respond to the trigger (e.g., counter the trigger or the
     creature). The trigger resolves before the targeted spell if it was put on top of it.
   - **Effect:** change that spell's target to **Muck Drubb** (the mandatory new target). The change
     happens only if Muck Drubb is a **legal target** for that spell at the time the change is made.
     If Muck Drubb is not legal (e.g., the spell says "target creature an opponent controls" and
     Muck Drubb is controlled by that spell's controller's opponent, or hexproof/protection applies),
     the change is not made and the original target remains.
   - The trigger is mandatory; if there is at least one legal spell target it must be chosen. If all
     candidates leave the stack, the trigger (with no legal target) is removed and does nothing.
   - Retargeting an Aura spell changes what the Aura will enchant; enchant legality is re-checked.
   - If the spell already targets only Muck Drubb, the change is a no-op (still legal to choose it).
3. **Madness {2}{B}.**
   - If Muck Drubb is **discarded** (from hand by any effect or cost, at any time), the discard is
     replaced: the card is **exiled instead of put into the graveyard**.
   - This raises a madness triggered ability controlled by the discarding player. When it resolves,
     that player may **cast Muck Drubb for its madness cost {2}{B}** or put it into its owner's
     graveyard. Casting via madness happens as the trigger resolves, so it does not need to be the
     player's turn or a main phase; the card then goes on the stack as a spell.
   - If cast, Muck Drubb resolves as normal (enters the battlefield, Flash is irrelevant once on the
     stack via madness, ETB trigger fires). If not cast, it goes to the graveyard.
   - If the madness cost cannot be paid, the player must put it into the graveyard.
   - The madness trigger must be created even when the discard is part of another cost or another
     spell's resolution (e.g., "discard two cards").
   - The exiled card must be tracked with a madness marker so it is not confused with other exile
     copes and so it cannot be cast later if the madness trigger is declined.
4. **Static characteristics.** 3/3 black Beast; flash and madness are the only abilities.

### Human and bot requirements

- Human: allow Flash during opponents' turns and in response; when it enters, present legal "spell
  targeting only a single creature" candidates and retarget to Muck Drubb with a legality check;
  provide a Madness prompt whenever the card is discarded (pay {2}{B} or graveyard).
- Bot: use Flash to ambush a removal spell aimed at a key creature; evaluate the retarget; handle its
  own Madness when it discards (e.g., to costs) and decide whether to pay.

### Edge cases

- A spell targeting a single creature that has since become illegal can still be retargeted to Muck
  Drubb if Muck Drubb is legal; this can "save" the spell from being countered on resolution.
- Hexproof/shroud/protection and "can't be targeted" on Muck Drubb make the redirect illegal.
- A spell with one creature target plus an additional non-target mode still qualifies if it has only
  one target. A spell with one target that is a planeswalker does not.
- If Muck Drubb is cast via Flash in response to a spell, its ETB trigger is placed above that spell;
  if the opponent counters Muck Drubb itself (the creature spell) in response, it never enters and
  the trigger never happens.
- If the original target leaves before Muck Drubb's trigger resolves, the spell is still "targeting"
  that object (targets are checked at resolution), and the redirect is legal if Muck Drubb is legal.
- Madness: discarding from hand by cleanup (hand size) also triggers madness; the card is exiled and
  can be cast. If the player is at 0 life or the game ends, no cast.
- Madness cost is `{2}{B}`: generic 2 plus one black.

### Primitives needed

`FLASH_PRIORITY`, `STACK_TARGETS`, `SPELL_TARGET_REDIRECT`, `TARGET_SELECTOR` (legality),
`TRIGGER_SELF_ETB`, `TRIGGER_ENGINE`, `MADNESS`, `EVENTS_ZONE_CHANGE` (discard), `COST_DISCARD_N`
(interaction), `LKI` (spell's original target status).

---

## 4. Aggressive Mammoth

- **scryfall_id:** `7724b978-999b-4654-96f3-58e28aa7cb34`
- **Catalog:** `{3}{G}{G}{G}`, MV 6, Creature — Elephant, 8/8, colors `G`, identity `G`, rare, FDN, keyword `Trample`.
- **Oracle text (verbatim):**

```text
Trample (This creature can deal excess combat damage to the player or planeswalker it's attacking.)
Other creatures you control have trample.
```

### Required behavior

1. **Trample on itself.**
   - When Aggressive Mammoth assigns combat damage, it assigns lethal damage to each creature
     blocking it (in blocking order) and may assign any excess to the player/planeswalker/battle it is
     attacking. "Lethal" accounts for deathtouch (1 damage is lethal for a deathtouch source) and for
     damage already marked.
   - If it is blocked but all blockers leave before combat damage, it is still blocked; with trample
     it assigns its damage to the attacked player/planeswalker/battle (no blockers to assign lethal
     to). Without trample it would assign nothing. This distinction must be implemented.
   - Trample is irrelevant when the creature is blocking.
2. **Static ability — grant trample to others.**
   - "Other creatures you control have trample" is a continuous ability-granting effect (layer 6). It
     applies to **every other creature its controller controls**, including tokens, creatures that
     enter after it, creatures that become creatures later, and creatures that change control to
     that player. It does not apply to Aggressive Mammoth itself (it already has printed trample) and
     does not apply to opponents' creatures.
   - It is dynamic: if the Mammoth leaves the battlefield, other creatures lose trample unless another
     source grants it. If a creature changes control, it gains/loses the grant based on its current
     controller.
   - Multiple Mammoths are redundant for trample (multiple instances of trample do not stack), but if
     one leaves and another remains the grant persists.
   - The printed trample on the Mammoth itself is a separate ability and is unaffected by the grant.
3. **Static characteristics.** 8/8 green Elephant; trample.

### Human and bot requirements

- Human: show trample on the Mammoth and all other creatures you control (including tokens and
  later entries); in combat, declare blockers and assign damage with blocking order and excess to the
  player/planeswalker. Removing the Mammoth must immediately remove trample from the others.
- Bot: include trample for every other creature it controls in its combat heuristic; assign excess
  damage to the player instead of discarding it (the current `defendAgainst` throws the excess away).

### Edge cases

- Creature enters after the Mammoth: it has trample immediately.
- Creature changes control: grant follows the current controller.
- Mammoth dies mid-combat (e.g., to a removal spell before damage): other creatures lose trample for
  the damage step, so excess no longer tramples.
- A blocker with protection from the attacker, or damage prevention, affects lethal-damage
  assignment; trample excess is computed after prevention.
- Deathtouch plus trample: one damage is lethal per blocker, so more excess reaches the player.
- Blocked-with-no-blockers case described above.
- Trample damage can be assigned to a planeswalker/battle being attacked, not just a player.
- Two Mammoths: each grants the other (already printed) and all others; no stacking numerical effect.

### Primitives needed

`COMBAT_BLOCKS`, `TRAMPLE_ASSIGN`, `COMBAT_KEYWORDS`, `KEYWORD_GRANT_STATIC`, `CONTINUOUS_LAYERS`,
`POWER_LOOKUP`, `DAMAGE_MARKED`.

---

## 5. Prismatic Vista

- **scryfall_id:** `e37da81e-be12-45a2-9128-376f1ad7b3e8`
- **Catalog:** no mana cost, MV 0, Land, colors ``, identity ``, rare, MH1.
- **Oracle text (verbatim):**

```text
{T}, Pay 1 life, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield, then shuffle.
```

### Required behavior

1. **Composite activated ability.**
   - Text: `{T}, Pay 1 life, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield, then shuffle.`
   - It is an **activated ability that uses the stack** (it is not a mana ability — it searches and
     puts a permanent onto the battlefield).
   - **Costs, all paid on activation before the ability is on the stack:**
     - `{T}`: the land must be untapped; as a land it is not subject to summoning sickness (unless it
       has been animated into a creature, in which case `{T}` requires control since the turn began).
     - **Pay 1 life**: the controller's life total decreases by 1 immediately. Paying life is not
       damage and cannot be prevented by damage prevention. A player at 0 life cannot pay; a player
       at 1 life may pay (dropping to 0) and then loses as a state-based action before the ability
       resolves.
     - **Sacrifice this land**: the land moves from the battlefield to its owner's graveyard
       immediately as a cost. The ability still resolves even though the source is gone.
   - Timing: any time the controller has priority; it is not restricted to sorcery timing.
2. **Resolution — search and put onto the battlefield.**
   - Search the controller's library for a **basic land card** (a card with the basic supertype:
     Plains, Island, Swamp, Mountain, Forest, Wastes; not merely a card with a basic land type, and
     not a nonbasic land even if it is a "Forest"). The search is private and the player may **fail to
     find** even if a legal card exists.
   - Put the found card **onto the battlefield** under the controller's control, **untapped** unless a
     replacement effect says otherwise. This is not a land drop and does not use the one-land-per-turn
     allowance, and it is not a cast.
   - **Shuffle** afterwards, mandatory, even if the player failed to find.
   - The found land entering is a normal entry: "enters tapped" replacements apply to it, landfall and
     other "when a land enters" triggers fire, and it can be tapped for mana immediately if untapped.
3. **Static characteristics.** A nonbasic Land with no land subtypes and no color; it produces no mana
   itself. It is colorless (lands have no color).

### Human and bot requirements

- Human: expose the ability with all three costs, enforce untapped + 1 life + sacrifice, open the
  library search filtered to basic land cards, allow fail-to-find, put the chosen basic onto the
  battlefield untapped, and shuffle. The sacrifice must happen even if the search is declined.
- Bot: decide whether fetching a basic is worth 1 life and the land; pay life only when safe; search
  its library for a basic land; put it onto the battlefield untapped; the seeded shuffle/fail-to-find
  behavior must be modeled. It must not treat the fetch as a land drop.

### Edge cases

- Activating at 1 life is legal but loses the game (unless a "you don't lose at 0 life" effect);
  activating at 0 life is illegal.
- The ability is not a mana ability, so opponents may respond; if it is countered, the land is still
  sacrificed and 1 life is still paid.
- Sacrifice is a cost, so it cannot be prevented or replaced; the land is in the graveyard when the
  search resolves.
- The found land may enter tapped because of its own replacement or another effect; Prismatic Vista
  says only "onto the battlefield", not "tapped".
- "Basic land card" includes Wastes and any basic; it excludes nonbasic lands with basic land types
  and cards like Dryad Arbor.
- If the library has no basic land, fail-to-find and shuffle anyway.
- If an effect makes the player skip the search (e.g., "can't search libraries"), the ability is
  still activated; the player pays costs and shuffles. (Search prohibition is a separate effect.)
- Multiple Vistas are independent; each sacrifices itself.

### Primitives needed

`ACTIVATION_COSTS_COMPOSITE`, `COST_PAY_LIFE`, `COST_SACRIFICE_SELF`, `FETCH_BASIC_LAND`,
`LIBRARY_SHUFFLE`, `ENTERS_TAPPED_REPLACEMENT`, `EVENTS_ZONE_CHANGE`, `STACK_TARGETS` (no targets,
but stack entry), `TRIGGER_ENGINE` (landfall on the fetched land).

---

## 6. Caustic Hound

- **scryfall_id:** `2a54115f-150a-4ae2-a5c7-20e2ba884dd1`
- **Catalog:** `{5}{B}`, MV 6, Creature — Phyrexian Dog, 4/4, colors `B`, identity `B`, common, MBS.
- **Oracle text (verbatim):**

```text
When this creature dies, each player loses 4 life.
```

### Required behavior

1. **Dies triggered ability.**
   - "Dies" means the creature is put into its owner's graveyard from the battlefield. It triggers for
     **any** cause: lethal combat damage, damage from a spell/ability, deathtouch, destruction,
     sacrifice (as a cost or effect), toughness 0 or less from -1/-1 counters or pumps, the legend
     rule, and any other state-based death.
   - It does **not** trigger if Caustic Hound is exiled, returned to hand/library, phased out, or
     otherwise leaves the battlefield without going to a graveyard, and it does not trigger if a
     replacement effect (e.g., "if it would die, exile it instead") changes the destination.
   - It triggers for a **token copy** of Caustic Hound dying as well.
   - The trigger uses the stack and is controlled by the player who controlled Caustic Hound at the
     time it died (last known controller). It can be responded to.
   - If Caustic Hound dies simultaneously with other permanents, all dies triggers are put on the
     stack after state-based actions, in APNAP order.
   - The source is in the graveyard while the ability is on the stack; it does not need to remain on
     the battlefield.
2. **Effect — each player loses 4 life.**
   - Every player still in the game loses 4 life **simultaneously**: the controller, every opponent,
     and (in a multiplayer game) every other seat. This is life **loss**, not damage: it is not
     prevented by damage prevention, does not trigger lifelink or "when dealt damage", and is affected
     by "can't lose life" effects.
   - After the life loss, state-based actions check: any player at 0 or less life loses the game. If
     all remaining players reach 0 or less simultaneously, the game is a draw.
   - In the app's two-seat/bot configuration, "each player" means the human seat and all living bot
     seats, including any bot that is currently at low life. Eliminated players are not affected.
3. **Static characteristics.** 4/4 black Phyrexian Dog; no other abilities.

### Human and bot requirements

- Human: fire the trigger on any death path; apply −4 to the human and every living opponent
  simultaneously; run eliminations; log each life change.
- Bot: the same global effect must be applied when a bot's Caustic Hound dies; the current
  `applyEffectsBatch` would only reduce its own `curLife`, so the engine needs a multi-seat life-loss
  primitive. Bots must also account for the death trigger when deciding to block/sacrifice it.

### Edge cases

- Sacrificing Caustic Hound as a cost (e.g., to another ability) triggers the dies ability.
- If Caustic Hound is destroyed by a spell that also exiles it instead, no trigger.
- If it dies from -1/-1 counters reducing toughness to 0, it still "dies" (it is put into the
  graveyard); indestructible does not save it.
- If a player at 4 or fewer life is hit, they lose; multiple simultaneous losses can draw the game.
- If Caustic Hound's controller leaves the game before the trigger resolves, the trigger is removed
  with them and does not affect the remaining players.
- If the death is replaced by returning it to the command zone (not applicable here), it does not
  die. For a token copy, it ceases to exist after leaving, but the dies trigger still happened.
- "Loses 4 life" is one event; "whenever a player loses life" triggers once per player.

### Primitives needed

`TRIGGER_DIES`, `TRIGGER_ENGINE`, `EVENTS_ZONE_CHANGE`, `EACH_PLAYER_LIFE_LOSS`, `SBA_ENGINE`,
`LKI`.

---

## 7. Summon: Primal Odin

- **scryfall_id:** `8b1b5f06-e34d-44a3-976e-5157c4b7a0f4`
- **Catalog:** `{4}{B}{B}`, MV 6, Enchantment Creature — Saga Knight, 5/3, colors `B`, identity `B`, rare, FIN.
- **Oracle text (verbatim):**

```text
(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)
I — Gungnir — Destroy target creature an opponent controls.
II — Zantetsuken — This creature gains "Whenever this creature deals combat damage to a player, that player loses the game."
III — Hall of Sorrow — Draw two cards. Each player loses 2 life.
```

### Required behavior

1. **Saga type rules.**
   - It is an **Enchantment Creature — Saga Knight**: it is both a Saga and a creature. It has 5/3,
     can attack and block (subject to summoning sickness), and is affected by enchantment and creature
     removal and by the Saga rules.
   - **Lore counters:** "As this Saga enters and after your draw step, add a lore counter."
     - As it enters the battlefield, its controller puts a lore counter on it. This is a replacement
       effect, not a triggered ability. The first chapter ability then triggers.
     - After its controller's draw step (i.e., at the beginning of their precombat main phase), that
       player puts a lore counter on each Saga they control; chapter abilities trigger.
     - If multiple lore counters are added at once (e.g., a doubling replacement), each chapter up to
       the new count triggers. If counters are added beyond III, no chapter triggers for IV+.
     - The chapter abilities are triggered abilities that go on the stack, are controlled by the
       Saga's controller, and can be responded to. If several chapters trigger at once, their
       controller orders them on the stack.
   - **Self-sacrifice:** once the final chapter (III) ability has left the stack and the Saga still
     has lore counters equal to or greater than 3, it is **sacrificed** as a state-based action. This
     is a sacrifice, not destruction: it triggers dies/leaves-the-battlefield/sacrifice triggers, and
     indestructible does not prevent it. It does not happen while chapter III is still on the stack.
   - If the Saga leaves the battlefield before that point, there is no sacrifice.
   - If lore counters are removed before the final chapter resolves, the chapter III trigger still
     resolves (it already triggered); the sacrifice check uses the lore count at the time the final
     chapter ability leaves the stack, so if the count is below 3 it is not sacrificed (it remains a
     Saga with the abilities it has).
2. **Chapter I — Gungnir.** `Destroy target creature an opponent controls.`
   - Triggered ability with a target: when it is put on the stack, choose a creature controlled by an
     **opponent** of the Saga's controller.
   - If there is no legal target at the time the chapter trigger would be put on the stack, the
     ability is removed and does not resolve. If the target becomes illegal (leaves the battlefield,
     gains protection/hexproof from the source, "can't be targeted"), the ability fizzles.
   - **Destroy** = destruction: regeneration shields can replace it; indestructible prevents it; it is
     not exile or sacrifice.
   - "An opponent controls" excludes the controller's own creatures, including the Saga itself.
   - In multiplayer, any opponent is a legal target; "target creature an opponent controls" is relative
     to the Saga's controller.
3. **Chapter II — Zantetsuken.** `This creature gains "Whenever this creature deals combat damage to a player, that player loses the game."`
   - This permanently grants a **triggered ability** to the Saga (the creature) for as long as it is on
     the battlefield. There is no duration clause, so it does not expire at end of turn; it lasts until
     the object leaves the battlefield or loses abilities.
   - The granted trigger fires when **this creature deals combat damage to a player** (not to a
     planeswalker or battle). The trigger goes on the stack owned by the Saga's controller; when it
     resolves, **that player loses the game** immediately. This is not damage or life loss; it cannot
     be prevented by damage prevention or "can't lose life", only by "you can't lose the game"
     effects.
   - If the damage is fully prevented or the player has protection from the creature, no combat
     damage is dealt and the trigger does not fire. If at least 1 damage is dealt, it fires.
   - In a multiplayer game, if the creature somehow deals combat damage to multiple players
     simultaneously, each dealt player is "that player" for a separate trigger.
   - If the Saga leaves the battlefield after dealing damage but before the trigger resolves, the
     trigger still resolves (it does not require the source).
   - If the ability is granted twice (e.g., chapter II resolved twice through counter manipulation),
     there are two instances of the triggered ability and each triggers separately.
   - If the Saga loses all abilities or the grant is removed, the trigger is gone.
4. **Chapter III — Hall of Sorrow.** `Draw two cards. Each player loses 2 life.`
   - The controller draws two cards (drawing fewer if the library is short, then losing for drawing
     from an empty library as a state-based action).
   - Then **each player loses 2 life simultaneously** (the controller and all opponents). Life loss,
     not damage. Players at 2 or less life lose after state-based actions; simultaneous losses can
     draw the game.
   - After this ability leaves the stack, the Saga is sacrificed (lore ≥ 3).
5. **Static characteristics.** 5/3 black Enchantment Creature — Saga Knight. It can attack/block; it
   is a Saga for the lore/chapter rules and a Knight for subtype effects.

### Human and bot requirements

- Human: track lore counters visually and separately from +1/+1 counters; add a lore counter on entry
  and at the beginning of the precombat main phase; put chapter triggers on the stack with correct
  order; require a target for chapter I; apply chapter II's granted trigger on combat damage; draw
  two and apply −2 to every seat for chapter III; then sacrifice the Saga and run dies/leaves
  triggers. The creature must be usable in combat.
- Bot: same life cycle; must choose a chapter I target (opponent's best creature), resolve chapter
  II before combat on the turn it is available, and handle the self-sacrifice. It must not treat the
  Saga as a vanilla 5/3 or ignore the lore counters.

### Edge cases

- Entering with extra lore counters from a replacement (doubling) triggers multiple chapters at once;
  the controller orders the chapter abilities on the stack.
- Lore counters removed before chapter III: the sacrifice check happens only after the final chapter
  ability leaves the stack, using the count at that moment.
- If chapter I has no legal target, it does not go on the stack (no "target" chosen).
- Chapter II's grant is permanent, not until end of turn; the window to use it is normally the one
  combat between chapter II and chapter III on the next turn.
- The Saga is a creature: it can be killed in combat or by removal before chapter III; then it is not
  sacrificed (it is already gone) and later chapters never trigger.
- The chapter III draw can deck the player; drawing from an empty library loses at SBA.
- "Each player loses 2 life" includes the controller.
- If the Saga is blinked/reanimated, it is a new object: lore counters reset and chapters start over.
- If the Saga is copied, the copy is a Saga with its own lore counters and chapters.
- The reminder text "Sacrifice after III" is rules-relevant (final chapter number 3).
- A player losing from chapter II is not life loss; effects that prevent life loss do not help.
- Combat damage to a player must be actual damage (prevented damage does not trigger).

### Primitives needed

`SAGA_ENGINE`, `COUNTER_TYPED` (lore), `TRIGGER_ENGINE`, `TRIGGER_SELF_ETB`,
`ABILITY_GRANT`, `TRIGGER_DIES` (granted combat-damage trigger), `EVENTS_COMBAT_DAMAGE`,
`LOSE_GAME_EFFECT`, `EACH_PLAYER_LIFE_LOSS`, `TARGET_SELECTOR`, `DAMAGE_DYNAMIC_POWER` (not this
card, but combat), `SBA_ENGINE`, `CONTINUOUS_LAYERS`, `TYPES_ANIMATE` (not; it is already a creature).

---

## 8. Close Encounter

- **scryfall_id:** `a8a77351-9115-470f-8141-222c1916b337`
- **Catalog:** `{1}{G}`, MV 2, Instant, colors `G`, identity `G`, uncommon, EOE.
- **Oracle text (verbatim):**

```text
As an additional cost to cast this spell, choose a creature you control or a warped creature card you own in exile.
Close Encounter deals damage equal to the power of the chosen creature or card to target creature.
```

### Required behavior

1. **Additional cost — choose one object.**
   - When casting Close Encounter, before it is put on the stack, its controller must choose exactly one
     of:
     - **a creature they control** on the battlefield (including a token; "you control" is evaluated
       at casting time); or
     - **a warped creature card they own in exile** — a creature card in exile owned by the caster
       that carries the "warped" marker created by the Warp mechanic.
   - This is a **choice, not a target**. Hexproof, shroud, protection and "can't be targeted" do not
     restrict the choice. The creature does not need to be untapped or non-summoning-sick.
   - If the player controls no creatures and owns no warped creature card in exile, the additional
     cost cannot be paid and the spell cannot be cast.
   - The chosen object is fixed at casting; it is not re-chosen on resolution.
2. **Warp interaction (predicate only).**
   - Warp (Edge of Eternities) reads: "Warp {cost} (You may cast this card from your hand for its warp
     cost. Exile this creature at the beginning of the next end step, then you may cast it from exile
     on a later turn.)"
   - A card is "warped" in exile when it was cast for its warp cost and then exiled by that delayed
     trigger. The engine must retain a per-card exile provenance/marker so Close Encounter can
     identify "a warped creature card you own in exile". The card must be a **creature card** and
     **owned** by the caster (not merely controlled; exile cards keep an owner).
   - A warped card in exile contributes its own power as a card (printed power, with any
     characteristic-defining ability); it has no counters or continuous modifiers while in exile.
3. **Target and damage.**
   - The spell targets **target creature** of any controller, chosen as part of casting (after the
     additional cost). The target must be legal: check hexproof/shroud, protection from the spell's
     color/characteristics, "can't be targeted", and phasing (a phased-out permanent is not a legal
     target).
   - On resolution, the spell **deals damage equal to the power of the chosen creature or card** to
     the target.
     - If the chosen creature is still on the battlefield, use its **current** power (counters and
       continuous pumps/depumps, including ones added after the spell was cast, because the power is
       read on resolution).
     - If the chosen creature left the battlefield, use its **last known power** from just before it
       left.
     - For a warped card in exile, use the card's power.
     - A power of 0 (or a negative power, treated as 0) deals 0 damage; 0 damage means no damage is
       dealt, so no damage triggers occur.
   - Damage is damage, not life loss: it can be prevented, it triggers "when dealt damage" abilities,
     and it marks damage on the creature. Lethal damage (≥ toughness) destroys the creature via
     state-based actions; regeneration can replace the destruction. The spell's color (green) matters
     for protection.
   - If the target becomes illegal before resolution, the whole spell is removed and no damage is
     dealt (it does not pick a new target).
   - The chosen creature need not be the target; they can be the same creature (damage to itself).

### Human and bot requirements

- Human: present the two-mode additional-cost choice (creature you control / warped card in exile)
  with legal candidates; require it before casting; then choose the target creature; at resolution
  compute power (current or last-known); prevent/apply damage correctly. A warped card must be
  selectable only if it is a creature card the player owns and marked warped.
- Bot: evaluate the best damage (pick its highest-power creature or best warped card), pick the
  target (opponent's key creature or to finish one), and handle last-known information if the chosen
  creature dies in response. It must not cast without a legal choice.

### Edge cases

- Both modes may be available; exactly one is chosen.
- Chosen creature is pumped or shrunk in response: the power is read at resolution, so the newer value
  applies.
- Chosen creature dies in response: last-known power from before it left still deals damage.
- Target dies in response: the spell fizzles (no damage).
- Chosen creature has power `*` or `1+*`: evaluate the characteristic-defining power at the relevant
  time (battlefield for a creature, or printed/CDA for an exiled card).
- Chosen creature is a token: legal; if it ceases to exist on leaving, use its last known power.
- Warped card is owned by the caster but controlled by nobody (exile), so ownership is the test; a
  card owned by an opponent is not selectable.
- A warped card that is a noncreature card (e.g., a warped enchantment) is not selectable.
- If the only creature the player controls is also the target, damage is dealt to it.
- Protection from green on the target makes the spell illegal; hexproof on an opponent's creature
  prevents targeting.
- Additional costs are paid even if the spell is countered.
- If the chosen card is a double-faced/modular card, use its front face's power as the card exists.

### Primitives needed

`COST_CHOOSE_CREATURE_OR_EXILED`, `WARP`, `TARGET_SELECTOR`, `STACK_TARGETS`,
`DAMAGE_DYNAMIC_POWER`, `POWER_LOOKUP`, `LKI`, `DAMAGE_MARKED`, `SBA_ENGINE` (destruction),
`EVENTS_ZONE_CHANGE` (chosen creature leaving), `TRIGGER_ENGINE` (damage triggers).

---

## 9. Gnawing Crescendo

- **scryfall_id:** `254fc64a-9734-44a6-8869-ab03512f1a99`
- **Catalog:** `{2}{R}`, MV 3, Instant, colors `R`, identity `R`, common, WOE.
- **Oracle text (verbatim):**

```text
Creatures you control get +2/+0 until end of turn. Whenever a nontoken creature you control dies this turn, create a 1/1 black Rat creature token with "This token can't block."
```

### Required behavior

1. **Continuous pump — locked-in set.**
   - "Creatures you control get +2/+0 until end of turn" is a continuous effect (layer 7c) created on
     resolution. The affected set is the creatures the caster controls **as the spell resolves**:
     - Creatures that enter later this turn do **not** get the bonus (no "creatures you control" re-
       evaluation for later entrants).
     - Tokens that exist at resolution do get the bonus.
     - The bonus lasts until end of turn (removed in the cleanup step).
   - Multiple resolutions stack (+4/+0, etc.).
   - If an affected creature changes control or leaves the battlefield, the effect follows the object
     while it is on the battlefield; a creature that leaves and returns is a new object and does not
     get the bonus unless it was in the set and the effect is still active? (The set was fixed; a
     returning object is a new object and was not in the set, so it does not get the bonus.)
   - The pump is power only, no toughness change.
2. **Delayed triggered ability — Rat tokens.**
   - "Whenever a nontoken creature you control dies this turn, create a 1/1 black Rat creature token
     with 'This token can't block.'"
   - Resolving the spell creates a **delayed triggered ability** that watches for the event for the
     rest of the turn. It exists independently of the spell card (which goes to the graveyard) and is
     controlled by the player who cast the spell. It expires at end of turn.
   - **Event:** a **nontoken creature** controlled by that player **dies** (battlefield → graveyard
     from any cause) this turn.
     - Token creatures dying do **not** trigger it.
     - Nontoken creature tokens? Tokens are tokens, so no. A nontoken creature that became a copy of a
       token still counts as nontoken (token-ness is a property of the object).
     - Control is evaluated when the creature dies (who controlled it then). If it changed control
       away from the caster, it does not trigger; if it came under the caster's control and then
       died, it does.
     - "Dies" excludes exile, return to hand/library, and phase-out; a replacement that exiles instead
       of dying prevents it.
   - **Effect:** create a **1/1 black Rat creature token** with the static ability "This token can't
     block." It is black (not colorless), creature subtype Rat, 1/1, has the can't-block restriction,
     and can attack. It is created by a triggered ability that uses the stack.
   - Each qualifying death triggers once; multiple Gnawing Crescendos set up multiple independent
     delayed abilities, so one death can create several Rats.
   - Because the Rat tokens enter after the pump resolved, they do not get +2/+0.
3. **Static characteristics.** Instant; the two effects above; no other.

### Human and bot requirements

- Human: on resolution, apply +2/+0 to the current creature set only, then register a turn-scoped
  delayed trigger; on each qualifying death during the turn, put a Rat token trigger on the stack and
  create a black 1/1 Rat with can't-block. Expire the pump and the delayed trigger at end of turn.
  Show the cannot-block restriction on the token.
- Bot: same; the bot must value attacking with pumped creatures (to trade/kill and make Rats) and must
  not grant the pump to tokens/creatures that enter later. The existing parser would create one Rat
  immediately and skip the death trigger.

### Edge cases

- A creature that enters after resolution (including a Rat token) does not get +2/+0.
- A creature controlled at resolution that later changes control keeps the +2/+0 (the set is fixed),
  but it no longer counts for the death trigger if it dies under the new controller.
- A token creature dying does not make a Rat; a nontoken creature dying does, even if it was not one
  of the pumped creatures.
- Multiple deaths in one turn each trigger; a board wipe creates one Rat per nontoken creature
  controlled by the caster that dies (in APNAP/trigger order).
- If the spell is countered, neither effect happens.
- If the turn ends, both effects end; a creature dying during cleanup? Cleanup happens after end of
  turn; the delayed trigger has expired.
- The Rat token's "can't block" is a static ability and must be enforced for the human and the bot
  (it can still block? No — it can't block at all).
- The Rat is black; color matters for effects.
- If the caster loses the game, their delayed triggers are removed.
- If the same creature dies twice (it cannot without returning as a new object), each death is a
  separate event.
- The pump applies to creatures that are also artifacts/tokens/types; no type restriction.

### Primitives needed

`PT_MOD_UNTIL_EOT`, `CONTINUOUS_LAYERS` (locked set), `TRIGGER_DELAYED`, `TRIGGER_DIES`,
`EVENTS_ZONE_CHANGE`, `TOKEN_CREATE_TYPED`, `TRIGGER_ENGINE`, `SBA_ENGINE`, `POWER_LOOKUP`
(for combat value).

---

## 10. Kazandu Refuge

- **scryfall_id:** `6ca097f1-eef0-4e18-ab5d-49bb4aeb74e2`
- **Catalog:** no mana cost, MV 0, Land, colors ``, identity `G,R`, uncommon, C19.
- **Oracle text (verbatim):**

```text
This land enters tapped.
When this land enters, you gain 1 life.
{T}: Add {R} or {G}.
```

### Required behavior

1. **"This land enters tapped" — replacement effect.**
   - Every entry of this land onto the battlefield is replaced so it enters **tapped**, on **every**
     path: playing it as a land drop, being put onto the battlefield by a search effect (including
     Prismatic Vista or a tutor), reanimation, blink, etc.
   - It is a replacement effect, not a triggered ability: it applies as the land enters, before any
     "when this land enters" trigger. It can interact with other entry replacements ("enters
     untapped" / "you may have it enter untapped"); the applicable replacement effects are ordered by
     the affected player.
   - Because it enters tapped, it cannot be tapped for mana on the turn it enters unless untapped by
     another effect.
2. **ETB triggered ability — gain 1 life.**
   - "When this land enters, you gain 1 life." It uses the stack, is controlled by the controller of
     the land, and triggers on every entry path (played, fetched, reanimated, blinked).
   - The controller gains 1 life. If the land leaves before the trigger resolves, the life is still
     gained.
   - In multiplayer, "you" is the land's controller at the time the trigger is put on the stack.
   - Multiple entries (blink) trigger multiple times.
3. **Mana ability — `{T}: Add {R} or {G}`.**
   - It is a **mana ability**: it has no target, produces mana, and resolves immediately without using
     the stack (so it cannot be responded to). It can be activated any time the player could pay a
     cost, including while casting a spell or activating an ability.
   - **Cost:** `{T}` — the land must be untapped. As a land it is not subject to summoning sickness;
     if it has been animated into a creature, `{T}` requires it to have been under its controller's
     control since their turn began.
   - **Effect:** add exactly **one mana of the chosen color**, either {R} or {G}, chosen by the
     activating player at activation. It cannot produce both, and it cannot produce colorless or
     other colors. The mana goes to the player's mana pool and empties at the end of the current
     step/phase.
4. **Static characteristics.** A nonbasic Land with no land subtypes (no Mountain/Forest type) and no
   color; color identity R/G. Being nonbasic means "search for a Forest card" does not find it.

### Human and bot requirements

- Human: make it enter tapped on every entry path (including tutor-to-battlefield and reanimation);
  trigger "you gain 1 life"; offer the `{T}` ability with an R/G choice and add the chosen mana. The
  current page only applies `entersTappedInfo` when a land is played from hand in strict mode, and
  lands get no ETB handling, so both are missing.
- Bot: play it tapped, gain 1 life, and choose the needed color when tapping; the bot's land play
  already uses `entersTappedInfo` but it has no ETB life gain and its mana model keeps the first
  color of an "or" (`getTapAbilityMana`), so the choice is not real.

### Edge cases

- It enters tapped when put onto the battlefield by Prismatic Vista, a tutor, or a blink — not only
  when played as a land drop; `handleTutorToBattlefield` currently ignores `entersTappedInfo`.
- The ETB life gain triggers even though it enters tapped, and even if the land is destroyed in
  response.
- Animating it into a creature (e.g., "lands you control become 2/2 creatures") makes `{T}` subject to
  summoning sickness for the turn it came under control; the mana ability still works as a mana
  ability.
- Choice of R or G is made on each activation; the same land can produce different colors on different
  turns.
- It has no basic land types, so effects that search for a "Forest card" or count "Forests" do not
  find/count it (it is a land with no subtypes).
- If an effect puts it onto the battlefield "tapped and attacking" (no such effect for lands), the
  replacement still applies.
- If a replacement would have it enter untapped (e.g., "lands you control enter untapped"), the
  controller orders the replacements; the "enters tapped" replacement can be overridden only by an
  effect that says it enters untapped or that the player may have it enter untapped (e.g., a
  "you may have this land enter untapped" effect on the land itself — none here).
- Multiple copies each gain 1 life on entry and each tap for one mana.
- Tapping for mana during the resolution of a spell is allowed (mana ability); the choice is final.

### Primitives needed

`ENTERS_TAPPED_REPLACEMENT`, `TRIGGER_SELF_ETB`, `TRIGGER_ENGINE`, `MANA_CHOICE_OUTPUT`,
`ACTIVATION_COSTS_COMPOSITE` (`{T}`), `CONTINUOUS_LAYERS` (animated land), `TYPES_ANIMATE`
(land animation), `EVENTS_ZONE_CHANGE`.

---

## Slice summary

- All ten rows resolved to exactly one catalog row each; no row was missing and no scryfall_id was
  duplicated.
- The slice needs six capabilities that do not exist in any form: typed counters, a Saga engine,
  Madness, Warp, graveyard-activated abilities with discard costs, and a spell-target redirect on the
  stack. Station (Wedgelight Rammer) additionally needs conditional animation plus a counter-kind
  threshold.
- Existing helpers cover only fragments: `entersTappedInfo` (Kazandu Refuge), `land-search.ts`
  / `shuffleArray` (Prismatic Vista's search shape, but not its cost or basic-land allowance),
  `getTapAbilityMana` (Kazandu's color choice, but it silently keeps the first color), and
  `buildTokenCard`/`create_token` (token shape only, with hardcoded characteristics).
- Every card in this slice requires both seats to share the same resolver; the current bot engine
  (`defendAgainst`, no stack) and the current parser (`parseCardEffects`, zone/trigger blind) cannot
  provide 100% support individually.
