# Batch 008 — slice 05 (rows 741–750)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 741–750 (1-based, header excluded).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog (including line breaks).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Batch 8, slice 5 = rows 741–750:

| Row | Name | scryfall_id |
| --- | --- | --- |
| 741 | Atomic Microsizer | `3554f0c7-ea73-43e9-a061-bbb8ef6abce1` |
| 742 | Zodiac Rabbit | `ab4211d0-deef-4113-84e0-47ce0df7a5c6` |
| 743 | Venser's Diffusion | `fbedfc40-7c2f-4a6e-8157-219cafca3548` |
| 744 | Hulking Cyclops | `dc1a5428-9bb4-4e2b-ba94-fccd321ce537` |
| 745 | Sepulcher Ghoul | `5b302bc8-683f-4a26-ab86-87eaa19dce4d` |
| 746 | Demonlord of Ashmouth | `785da9a3-09af-45aa-bc04-4ab69cfb2ba4` |
| 747 | Spidersilk Net | `9561b47c-b863-463a-8a10-56fede2cb42c` |
| 748 | Foundry of the Consuls | `09d83c1d-6916-48e7-8a0d-b5abadc34b2a` |
| 749 | Donate | `7f6d8ce9-f8c8-45ad-b74c-97fba0e2982e` |
| 750 | Deglamer | `985b43aa-58f0-42fc-9ef0-a7925727d58f` |

`storage/app/database.sqlite` was opened read-only. All IDs resolved with no ambiguity; no
neighbour rows were audited.

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `SHUFFLE_LIBRARY` | Effect-driven shuffle of a player's library (randomize order, trigger "whenever you shuffle") for any seat | PARTIAL | `shuffleArray` in `Show.tsx` and the seeded `buildLibrary` shuffle exist, but no card-effect path can demand a shuffle; `parseCardEffects` has no `shuffle` kind. |
| `SHUFFLE_INTO_LIBRARY` | Move a permanent to its owner's library and shuffle it in (random position), not to the top | MISSING | `moveCard` supports only hand/battlefield/graveyard/exile/command; library is never a destination. |
| `ZONE_MOVE_TO_LIBRARY` | Owner-aware zone change thing→library with leave-battlefield events and library-count updates | MISSING | No `library` destination in `moveCard`; `library` is a separate `CardInstance[]` with no insertion helper. |
| `TYPE_LINE_QUERY` | Composable check of card/permanent types and subtypes across zones and faces (`nonland`, `land`, `artifact`, `enchantment`, `creature`, `Equipment`, `Forest`, `Thopter`) | PARTIAL | Ad-hoc `.includes(...)` in `mtgRules.ts`; `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure` are not composable, and there is no `nonland` or `artifact or enchantment` helper. |
| `EQUIP_ENGINE` | Full Equipment model: equip cost, sorcery timing, attach/detach, "equipped creature" grants, SBA when the holder stops being a creature | PARTIAL | `cardRules/equipment.ts` parses equip cost and grants only `haste`/`shroud`/`hexproof`; `Show.tsx` keeps `equippedMap` and calls `handleEquip` directly. |
| `GRANT_ABILITY_STATIC` | Layer-6 grant of a keyword/ability to the equipped creature | MISSING | `equipment.ts` hard-codes three keywords and has no reach or generic grant. |
| `CONTINUOUS_LAYERS` | Layer system (4 type, 6 ability, 7a CDA, 7b base P/T, 7c P/T modification) with timestamps and dependencies | MISSING | P/T is computed inline as `printed + scalar counters`; keywords are read from the printed catalog string only. |
| `LAYER_7B_BASE_PT` | A "base power and toughness become N/M" effect that overwrites layer 7a CDAs and is applied before 7c | MISSING | No layer; base P/T is immutable printed text. |
| `LAYER_7C_PT_MOD` | P/T modification (+N/+M, -N/-M) applied after base P/T, with a duration | MISSING | Only scalar `counters` add to P/T; there is no separate modification. |
| `CONTINUOUS_DURATION_EOT` | "Until end of turn" duration on a continuous effect, cleared at cleanup | MISSING | No continuous-effect registry; `counters` persist. |
| `UNBLOCKABLE` | "Target creature can't be blocked this turn" as a continuous blocking restriction | MISSING | No blocking-restriction model, and the human never declares blockers. |
| `KEYWORD_FLYING` / `FLYING_STATUS` | Current flying status (printed, granted, lost) for blocking and for "without flying" filters | PARTIAL | `cardHasKeyword(card,'Flying')` reads the printed string only; granted/lost flying and reach are not modeled. |
| `KEYWORD_REACH` | Reach: can block creatures with flying | MISSING | No reach handling anywhere; `hasKeyword(key,'flying')` is the only evasion logic in `botEngine`. |
| `ATTACK_TRIGGER` | "Whenever [a permanent] attacks" triggered ability with source identity and a controller | PARTIAL | `recursion-power.ts` resolves a Goreclaw attack bonus, but it is a named card, not a general trigger. |
| `TRIGGER_ENGINE` | Triggered abilities on the stack with APNAP ordering, intervening-if, source-independence and last-known information | MISSING | `trigger-stack.ts` provides an ordered stack container but nothing recognises events or produces triggers. |
| `TARGET_SELECTOR` | General target selection (type filters, controller filters, zones, players), shared by human UI and bot | PARTIAL | `getTargetingSpec` only handles instants/sorceries, one permanent target, and a static amount; no "nonland permanent", "permanent you control", "player", "suspended card", "artifact or enchantment" or "up to one" filters. |
| `UP_TO_ONE_TARGET` | Optional target ("up to one") legal with 0 or 1 chosen object | MISSING | Targeting requires exactly one permanent once a spec exists. |
| `STACK_TARGETS` | Targets chosen as a spell is cast, stored on the stack object, and rechecked on resolution (all-illegal ⇒ no resolution) | MISSING | `StackItem` carries only `uid`, `item`, `source`, `effects`; targets are chosen after resolution through `pendingTarget`. |
| `SUSPEND_MODEL` | Cards exiled with suspend and time counters, "suspended card" predicate, and return-to-hand from exile | MISSING | No suspend; `exile` is a flat `CardInstance[]` / `BotCardRef[]` with no counters or suspended flag. |
| `TIME_COUNTERS` | Time counters on a suspended card, decremented at upkeep, last removed ⇒ cast | MISSING | No counter kinds; the scalar `counters` is a battlefield P/T counter. |
| `EXILE_ZONE_QUERY` | Targetable/queryable cards in the exile zone (per owner), for "suspended card" targets | MISSING | `exile` arrays are display-only; no targeting or predicate beyond `CardInstance`. |
| `TYPED_COUNTERS` | Per-permanent counters stored by kind (`+1/+1`, `-1/-1`, loyalty, time, stun) | MISSING | One scalar `counters` per permanent; `+1/+1` and loyalty share it. |
| `ACTIVATED_ABILITY_ENGINE` | General activated abilities with arbitrary costs and instant-speed priority | PARTIAL | Only named mana abilities exist (`fixed-mana`, `filtered-mana`, `chosen-mana`, `mana-activation`). |
| `ACTIVATION_COSTS_COMPOSITE` | A cost made of several parts paid simultaneously: mana + `{T}` + sacrifice this permanent, or sacrifice another creature | MISSING | Costs are hard-coded per named module. |
| `SACRIFICE_AS_COST` | Sacrifice a creature you control (other than the source), chosen on activation, not a target, not destruction | MISSING | Only fixed single-sacrifice costs in named modules. |
| `SACRIFICE_AS_EFFECT` | Sacrifice a permanent as part of a resolving effect (the "unless you sacrifice" clause) | MISSING | No effect kind for sacrifice. |
| `ACTIVATION_LIMIT_PER_TURN` | "Activate only once each turn" tracked per permanent per turn | MISSING | No activation history; `canActivateTapAbility` only checks tap state and summoning sickness. |
| `MANA_ABILITY` | Mana abilities that do not use the stack, including `{C}` production | PARTIAL | `getTapAbilityMana`, `fixed-mana` and `getBotLandManaColors` cover common lands; `ManaPool` includes `C`. |
| `COLORLESS_MANA` | `{C}` as a distinct mana type usable for generic costs | PARTIAL | `ManaColor` and `EMPTY_MANA_POOL` include `C`; `{C}` parsing exists but generic payment semantics are only partially modelled. |
| `ETB_TRIGGER` | "When this permanent enters" as a triggered ability, including entries that were not casts and reanimation | MISSING | Entering permanents run `parseCardEffects` inline in `castSpell`; no trigger object. |
| `DIES_TRIGGER` | "When this permanent dies" trigger, with the permanent's last-known state | MISSING | `removeOwnPermanent`/`sendFromBattlefield` move the card with no death event. |
| `UNDYING` | Undying: dies with no `+1/+1` counters ⇒ return under owner's control with a `+1/+1` counter | MISSING | No keyword implementation; `cardHasKeyword('Undying')` only matches text. |
| `INTERVENING_IF` | Condition checked when the trigger would fire and again on resolution | MISSING | No trigger system. |
| `OWNER_VS_CONTROLLER` | Separate owner and controller on every permanent/card, with owner used for zone destinations | MISSING | `CardInstance` and `BotPermanent` have no `ownerId`/`controllerId`; control is implicit in which array holds the object. |
| `ZONE_RETURN_TO_BATTLEFIELD` | Return a card from a graveyard to the battlefield under its owner's control with a counter | MISSING | `moveCard` can move to battlefield manually but has no owner, no counter-on-entry and no new-object semantics. |
| `CONTROL_CHANGE` | "Target player gains control of target permanent": an indefinite control transfer with no zone change | MISSING | Control is array membership; there is no transfer operation across `battlefield` and `OpponentState.battlefield`. |
| `TARGET_PLAYER` | "Target player" selection (any seat, including the caster) | MISSING | Targeting selects permanents only; players are implicit opponents. |
| `CROSS_SEAT_TRANSFER` | Move a battlefield object between the human `CardInstance[]` and a bot `BotPermanent[]` | MISSING | The two states use different shapes (`card` vs `key`), with no conversion. |
| `SUMMONING_SICKNESS_CONTROL_CHANGE` | A creature that changes controllers cannot attack or use `{T}` until the new controller's next turn | PARTIAL | `summoningSick`/`sick` exist but only for entry; control changes do not reset them. |
| `SBA_ENGINE` | State-based actions: lethal damage, toughness ≤ 0, legend rule, Aura/Equipment attachment legality, token cease-to-exist | MISSING | Destructions are inlined per handler; no SBA pass. |
| `TOKEN_CREATE_TYPED` | Create a typed token (color, P/T, subtype, type line, tapped, keywords) | PARTIAL | `buildTokenCard` builds a white 1/1 Spirit Soldier or a Treasure only; the type line is `Token Creature — ${name}` and flying is granted only for the exact name `Spirit Soldier`. |
| `TOKEN_ARTIFACT_CREATURE` | A colorless artifact creature token (Thopter) with flying | MISSING | No artifact-creature token constructor. |
| `TOKEN_CEASE` | A token that leaves the battlefield ceases to exist instead of changing zones | MISSING | `removeOwnPermanent`/`sendFromBattlefield` treat tokens like cards (they enter graveyard/exile/hand). |
| `COMMANDER_REPLACEMENT` | Owner may move a commander to the command zone instead of hand/library | PARTIAL | `removeOwnPermanent` redirects a destroyed/exiled commander to `commandZone`, but hand/library paths do not. |
| `PRIORITY` | Priority windows and instant-speed responses on every seat | PARTIAL | `canPlayCardNow`/`isInstantSpeed` gate human casts; the bot has no response windows. |
| `BLOCKER_SELECTION` | Declare-blockers step with legal blocker filtering (flying/reach, can't block, landwalk, unblockable) and shared human/bot logic | MISSING | The bot blocks in `defendAgainst` with a flat toughness check; the human never declares blockers. |
| `DEFENDING_PLAYER_QUERY` | The player being attacked by a given attacker (player or planeswalker's controller) | MISSING | Combat targets are single-seat only; no per-attacker defending-player object. |
| `PROTECTION_WARD` | Protection from a quality and ward as targeting/attachment restrictions for "target artifact or enchantment" | PARTIAL | `equipment.ts` models shroud/hexproof for equip targets only; no protection and no ward. |
| `CONDITIONAL_EFFECT` | "If [condition], [effect]" / "unless" branch evaluated at resolution | MISSING | `parseCardEffects` concatenates sentences and resolves each one unconditionally. |

---

## 741. Atomic Microsizer

- **scryfall_id:** `3554f0c7-ea73-43e9-a061-bbb8ef6abce1`
- **Catalog:** `{U}`, MV 1, Artifact — Equipment, colors `U`, identity `U`, uncommon, EOE (Edge of Eternities), #47, keyword `Equip`.
- **Oracle text (verbatim):**

```text
Equipped creature gets +1/+0.
Whenever equipped creature attacks, choose up to one target creature. That creature can't be blocked this turn and has base power and toughness 1/1 until end of turn.
Equip {2}
```

### Required behavior

1. **Static +1/+0 (layer 7c).**
   - While the Equipment is attached to a creature, that creature gets +1/+0. This is a P/T
     modification applied in layer 7c, after base P/T (layer 7b/7a) and in timestamp order among
     other 7c effects. It is not a counter and does not interact with +1/+1 counters except by
     adding.
   - If the Equipment becomes unattached, the bonus ends. If the equipped permanent stops being a
     creature, the Equipment becomes unattached by SBA and the bonus ends.
   - Multiple Equipment each apply their own bonus additively.

2. **Triggered ability — "Whenever equipped creature attacks".**
   - Trigger event: the equipped creature is declared as an attacker during the declare-attackers
     step. It triggers once per combat for that creature. If the Equipment is attached after
     attackers are declared, it does not trigger retroactively. If the Equipment is unattached at
     the moment attackers are declared, it does not trigger.
   - The ability's controller is the controller of the Equipment (the source), which need not be the
     controller of the equipped creature if control changed.
   - The trigger is put on the stack after attackers are declared, before blockers. All players get
     priority to respond.
   - Targets: "choose up to one target creature" — zero or one target, chosen as the trigger is put
     on the stack. Any creature on any battlefield is legal (any controller, including the equipped
     attacker, another attacker, a blocker, or a nonattacking creature). Noncreature permanents,
     cards in other zones, and players are not legal.
   - If the trigger is put on the stack, the target is locked; if it becomes illegal on resolution,
     the effect does nothing for that target.

3. **Resolution.**
   - On the chosen target, create one linked continuous effect with two parts, both lasting "until
     end of turn":
     - **Can't be blocked this turn.** A continuous blocking restriction on that creature. It
       applies for the rest of the turn, including later combats (e.g. an extra combat step) and even
       if the creature is not currently attacking. It does not grant "can't be blocked except by …";
       no creature may block it at all.
     - **Base power and toughness 1/1 until end of turn.** A layer-7b effect that sets the
       creature's base P/T to 1/1. It overwrites layer-7a characteristic-defining abilities (a `*/*`
       creature becomes 1/1) and applies before all layer-7c modifications. Consequently:
       - If the target is the equipped creature, it is 1/1 base, then +1/+0 ⇒ 2/1.
       - `+1/+1` and `-1/-1` counters and other 7c pumps are added after the base is set.
       - Another "base P/T" effect applied later in the same turn wins by timestamp.
   - If no target was chosen, the trigger resolves with no effect.
   - If the source leaves the battlefield before resolution, the trigger still resolves (the effect
     is independent of the source once on the stack).

4. **Equip {2}.**
   - Activated ability: `{2}: Attach this Equipment to target creature you control. Activate only as
     a sorcery.` Sorcery timing: the activator's main phase, own turn, empty stack.
   - Target: a creature controlled by the activator at activation and resolution.
   - Paying `{2}` and attaching happen on resolution. If the target is illegal on resolution, the
     ability does not resolve and no mana is spent (the ability was countered by game rules).
   - Re-equipping to the already-equipped creature is legal and does nothing.

5. **Type and properties.**
   - Artifact — Equipment, MV 1, blue, not a creature. It can be targeted by artifact removal,
     counterspelled while on the stack, and destroyed while attached (which detaches it).

### Human and bot requirements

- Human: declare the trigger when the equipped creature is declared as an attacker, open an
  "up to one target creature" selector that includes both battlefields and permits confirming with
  zero targets, then apply the unblockable flag and the layer-7b base P/T override with an
  end-of-turn duration. Render the base-P/T override so the displayed P/T reflects layer order.
  Equip must use the existing `equippedMap`/`handleEquip` path with sorcery-timing checks.
- Bot: the bot must trigger its own Equipment when its equipped creature attacks and choose a
  target (e.g. its own best attacker or a key blocker). When the human's Equipment triggers, the
  bot's combat must respect "can't be blocked" (currently the human's attackers are resolved by
  `defendAgainst`, which ignores such restrictions). The bot's `BotPermanent` has no base-P/T layer
  and no equipment state, so both seats need a shared layer and equipment model.
- `defendAgainst` must skip a blocker for an unblockable attacker and must apply the base-P/T
  override when computing power/toughness.

### Edge cases

- Trigger with zero targets: legal; no effect.
- Trigger target is a creature controlled by either player, or the equipped attacker itself.
- Equipped creature attacks; Equipment destroyed before the trigger resolves ⇒ trigger still
  resolves.
- Equipped creature attacks; Equipment is unattached in response ⇒ trigger already triggered,
  resolves normally.
- Two Atomic Microsizers attached to the same creature: two separate attack triggers, each with its
  own optional target; both may target the same or different creatures. The +1/+0 bonuses stack
  (two separate 7c effects).
- Target is a `*/*` creature: base becomes 1/1.
- Target has counters: base 1/1 plus counters plus other pumps.
- Target gains "can't be blocked" from another source: redundant.
- Target later gains flying/other evasion: redundant with unblockable.
- Target is a noncreature that is not a legal target; if it becomes a creature after targeting, the
  effect still applies to the permanent (the base-P/T and unblockable are characteristics of the
  object).
- If the same effect is applied to the equipped attacker, order matters: 1/1 base then +1/+0.
- Extra combat step in the same turn: still unblockable and still 1/1 base.
- Equip target dies before resolution ⇒ equip ability is countered, mana not spent.
- Equipping a creature controlled by another player is illegal (target must be one you control).

### Parser hazard

`getTargetingSpec` returns `null` because the card is an artifact. `parseCardEffects` matches
nothing ("gets +1/+0" and "has base power and toughness" have no pattern). `cardHasKeyword` finds
`Equip` from the keywords field; `equipment.ts` `parseEquipCost` parses `Equip {2}`. Equipment
attachment exists only as `equippedMap` in `Show.tsx` and `equipment.ts` grants only
haste/shroud/hexproof, so the +1/+0, the attack trigger, the unblockable restriction and the 7b base
P/T are all unimplemented.

### Primitives

- **MISSING:** `LAYER_7B_BASE_PT`, `LAYER_7C_PT_MOD`, `CONTINUOUS_LAYERS`,
  `CONTINUOUS_DURATION_EOT`, `UNBLOCKABLE`, `ATTACK_TRIGGER` (general), `TRIGGER_ENGINE`,
  `UP_TO_ONE_TARGET`, `STACK_TARGETS`, `GRANT_ABILITY_STATIC` (for the 7c part, engine-level).
- **PARTIAL:** `EQUIP_ENGINE`, `TARGET_SELECTOR`, `BLOCKER_SELECTION`, `ZONE_MOVE`.
- **EXISTS:** equip cost parsing, `equippedMap` attach/detach, mana payment, sorcery-timing gate.

### Required tests

- Attack with the equipped creature ⇒ trigger appears on the stack with the option of 0 or 1 target.
- Target the equipped attacker ⇒ after resolution it is 2/1 (1/1 base + 1/0) and unblockable.
- Target another creature ⇒ it is 1/1 base, plus its own pumps/counters, and unblockable.
- No target ⇒ trigger resolves with no effect.
- Target `*/*` creature ⇒ 1/1 base.
- Target the equipped creature, then blocks/attacks: unblockable blocks are rejected by the bot.
- Equipment destroyed before the trigger resolves ⇒ effect still applies.
- Extra combat in the same turn ⇒ target still unblockable and still base 1/1.
- Two copies ⇒ two triggers and stacked +1/+0.
- Equip at sorcery timing only; equipping an opponent's creature is rejected.
- Equip target removed in response ⇒ no mana spent, no attach.

---

## 742. Zodiac Rabbit

- **scryfall_id:** `ab4211d0-deef-4113-84e0-47ce0df7a5c6`
- **Catalog:** `{G}`, MV 1, Creature — Rabbit, colors `G`, identity `G`, common, PTK (Portal Three Kingdoms), #162, 1/1, keywords `Landwalk,Forestwalk`.
- **Oracle text (verbatim):**

```text
Forestwalk (This creature can't be blocked as long as defending player controls a Forest.)
```

### Required behavior

1. **Creature body.**
   - 1/1 green Rabbit, MV 1. No other abilities. Summoning sickness applies normally for attacking
     and `{T}` abilities (it has none).

2. **Forestwalk (landwalk) — static evasion.**
   - Forestwalk is a static ability. It does not use the stack, is never a trigger, and cannot be
     responded to. It applies at the declare-blockers step.
   - Meaning: "This creature can't be blocked as long as defending player controls a Forest."
   - **Defending player:** for each attacking creature, the player it is attacking. In a two-player
     game that is the opponent. If the creature attacks a planeswalker, the defending player is that
     planeswalker's controller. Each attacker has its own defending player in multiplayer.
   - **Controls a Forest:** the defending player controls at least one permanent on the battlefield
     with the Forest subtype (any land with the Forest basic land type, including nonbasic lands
     such as Breeding Pool or a Forest token; also a land creature such as Dryad Arbor that has the
     Forest subtype). A card named "Forest" that is not a land on the battlefield, or a Forest in a
     graveyard/library, does not count.
   - If the condition is true when blockers are declared, no creature may be declared as a blocker
     for this attacker. This is a hard "can't be blocked" restriction, not "can't be blocked except
     by …"; it is independent of the blockers' flying/reach.
   - If the condition is false, the creature can be blocked normally.
   - The ability is continuous and condition-checked at the moment blockers are declared; adding or
     removing a Forest (including in response to the declare-attackers step) changes the outcome.
   - The printed `keywords` field carries `Landwalk` and `Forestwalk`; the parenthetical is reminder
     text only.

3. **Choices/costs.**
   - None. The ability is automatic. There is no target and no cost.

### Human and bot requirements

- Human: while attacking a bot, if that bot (the defending seat) controls a Forest, block
  declaration must be impossible for that attacker. The human currently never declares blockers,
  but the human is the attacker here, so the bot's `defendAgainst` must refuse to block this
  attacker when the bot has a Forest.
- Bot: when the bot attacks the human, if the human controls a Forest, the attack is unblockable.
  The human's blocking is not modeled at all today, so the practical rule is that the bot's
  `defendAgainst` and the human's defense path must both consult a shared `isUnblockable(attacker,
  defendingPlayer)` that includes landwalk. The bot's `runCombat` uses `hasKeyword(p.key,'flying')`
  to decide attacks and ignores landwalk.
- Both seats need a `DEFENDING_PLAYER_QUERY` and a `BATTLEFIELD_CENSUS` for the Forest subtype, in
  current characteristics (a land animated into a creature that also has the Forest subtype still
  counts as a Forest controlled by its controller).

### Edge cases

- Defending player controls a Forest only via a Forest token (e.g. a token land) ⇒ unblockable.
- Defending player controls a nonbasic land with the Forest subtype (e.g. Breeding Pool, Temple
  Garden with Forest? any land with Forest) ⇒ unblockable.
- Defending player controls a creature with the Forest subtype (Dryad Arbor, or a land animated and
  granted Forest) ⇒ unblockable.
- Defending player controls no Forest ⇒ normal blocking.
- Forest is destroyed in response to attackers being declared, before blockers ⇒ the attacker is
  blockable.
- A Forest is created after attackers are declared ⇒ the attacker becomes unblockable.
- Attacking a planeswalker: the planeswalker's controller controls a Forest ⇒ unblockable.
- Multiple defending players: each attacker's landwalk checks its own defending player.
- The creature is blocked by a creature with "can block any number of creatures" or "can block as
  though it had flying" ⇒ still cannot block a forestwalker when the condition holds.
- Forestwalk does not prevent the creature from being targeted by removal, only from being blocked.
- Forestwalk on a nonattacking creature has no effect.
- If forestwalk is lost (layer 6) before blockers are declared, blocking is normal.

### Parser hazard

`cardHasKeyword(card,'Forestwalk')` matches the catalog `keywords` and the Oracle word, but no code
reads `Forestwalk`/`Landwalk` for combat. `getTargetingSpec` returns `null` (creature). The bot's
combat only special-cases `flying`. The human is never the defender, so the bot's attacks never
consult the human's Forests at all.

### Primitives

- **MISSING:** `LANDWALK`, `DEFENDING_PLAYER_QUERY`, `BLOCKER_SELECTION` (restriction-aware),
  `BATTLEFIELD_CENSUS` (general), `CONTINUOUS_LAYERS` (for gained/lost landwalk).
- **PARTIAL:** `TYPE_LINE_QUERY`, `KEYWORD_FLYING` (pattern for reading keywords exists),
  `ATTACKING_STATE`, `STATIC_ABILITY_ENGINE` (absent generally).
- **EXISTS:** `cardHasKeyword`, creature attack legality, human attack targeting of a bot seat.

### Required tests

- Bot defends against Zodiac Rabbit while controlling a Forest ⇒ no blocker may be declared, damage
  goes through.
- Bot defends while controlling no Forest ⇒ it may block and the Rabbit dies if the blocker wins.
- Human controls a Forest and the bot attacks with the Rabbit ⇒ the attack is unblockable on the
  human's side.
- Nonbasic land with Forest subtype counts.
- Forest destroyed in response to attackers ⇒ block becomes legal.
- Forest created after attackers ⇒ block becomes illegal.
- Attack a planeswalker whose controller controls a Forest ⇒ unblockable.
- Multiplayer: one defending player has a Forest, another does not ⇒ only the first attacker is
  unblockable.

---

## 743. Venser's Diffusion

- **scryfall_id:** `fbedfc40-7c2f-4a6e-8157-219cafca3548`
- **Catalog:** `{2}{U}`, MV 3, Instant, colors `U`, identity `U`, common, FUT (Future Sight), #47.
- **Oracle text (verbatim):**

```text
Return target nonland permanent or suspended card to its owner's hand.
```

### Required behavior

1. **Casting and timing.**
   - Instant: castable any time its controller has priority, including on an opponent's turn and in
     response to spells/abilities. Cost `{2}{U}`, no X, no additional cost.
   - Exactly one target, chosen as part of casting and stored on the stack with the spell.

2. **Target legality — two disjoint classes.**
   - **(a) A nonland permanent.** Any permanent on any battlefield that is not a land. It may be a
     creature, artifact, enchantment, planeswalker, battle, or any combination that is not a land.
     A permanent that is both a land and another type (artifact land, animated land, land creature)
     is a land and therefore illegal. Current characteristics are used; a permanent that becomes a
     land in response becomes illegal.
   - **(b) A suspended card.** A card in the exile zone that is suspended: exiled with suspend and
     having at least one time counter on it. "Suspended" is defined by state, not by the card's
     printed abilities; a card exiled without time counters is not suspended. Any player's exile is
     legal. A card that has lost its last time counter is no longer suspended and is not a legal
     target.
   - Illegal: lands, non-suspended exiled cards, cards in hand/graveyard/library/command, spells on
     the stack, phased-out permanents, and players.

3. **Resolution.**
   - Recheck the single target. If it is illegal (permanent left the battlefield or became a land;
     suspended card left exile or lost its last time counter), the spell does not resolve: it moves
     from the stack to its owner's graveyard with no effect (the only target is illegal).
   - If legal:
     - **Permanent:** it moves from the battlefield to its owner's hand. It is a zone change, so
       "leaves the battlefield" triggers fire and attachments detach. It is not destroyed and not
       sacrificed. A token permanent ceases to exist instead of reaching a hand (SBA).
     - **Suspended card:** it moves from exile to its owner's hand. No time counters matter after
       the move; the suspend ability does not trigger because the last-time-counter condition is
       never met. Any "cards in exile" tracking must remove it.
   - **Commander:** if the permanent/card is a commander, its owner may apply the commander
     replacement effect and put it into the command zone instead of their hand.
   - The spell itself goes to the graveyard after resolving.

4. **Choices.**
   - One target from the union of the two classes. No modes, no X, no additional costs.

### Human and bot requirements

- Human: targeting must accept nonland permanents on every battlefield **and** suspended cards in
  every exile zone. Today the exile zone is a flat `CardInstance[]` view with no "suspended" marker
  and no time counters, and `getTargetingSpec`'s bounce branch matches this card but produces a
  generic "Return target permanent" prompt with no land filter and no exile option.
- Bot: the bot needs a suspend representation in its `exile: BotCardRef[]` (a suspended flag plus
  time counters) and the human's `exile` needs the same. The bot's target selector must include the
  human's nonland permanents and suspended cards, and exclude lands.
- Both seats must recheck target legality on resolution: a permanent that became a land, left the
  battlefield, or a suspended card whose counters changed must fizzle the spell.

### Edge cases

- Target is an artifact land or animated land ⇒ illegal (land).
- Target is a permanent that becomes a land in response ⇒ illegal on resolution ⇒ fizzle.
- Target is a token permanent ⇒ it moves to hand and then ceases to exist (no card remains).
- Target is a commander ⇒ owner may redirect to the command zone.
- Target is a suspended card with 1 time counter; in response the last time counter is removed ⇒ it
  is no longer suspended ⇒ illegal ⇒ fizzle.
- Target is a card in exile with no time counters ⇒ never legal.
- Target is a suspended card owned by an opponent ⇒ goes to that opponent's hand.
- Target has hexproof/shroud from the caster ⇒ cannot be targeted (if granted before targeting).
- Target gains hexproof after targeting ⇒ still resolves (hexproof prevents targeting, not
  resolution).
- Target is a permanent that phases out in response ⇒ illegal (phased-out permanents can't be
  targeted/are treated as nonexistent) ⇒ fizzle.
- Target is a battle ⇒ legal (nonland permanent); it goes to its owner's hand.
- A permanent with "when this leaves the battlefield" triggers fires.
- An Aura returned to hand detaches from its enchanted permanent; an Equipment returned detaches.
- If the target is a nonland permanent that is also a spell? impossible (permanents are not spells).
- "Suspended card" is a single object, so returning it does not need to remove counters first.

### Parser hazard

`getTargetingSpec` matches the bounce regex `\breturn\s+target\b…to its owner's hand\b` and returns
`{action:'bounce'}` with the prompt "Return target permanent to your hand" — no land filter, no
"suspended card" class. `parseCardEffects` emits a `destroy_or_exile_target` bounce effect.
`applyEffectsBatch` only logs it when deferring targeting. `handleTargetOwnPermanent` /
`handleTargetOpponentPermanent` bounce paths only search battlefields, never exile, and never check
"suspended". `removeOwnPermanent` handles commander redirect for destroy/exile but not for hand.

### Primitives

- **MISSING:** `SUSPEND_MODEL`, `TIME_COUNTERS`, `EXILE_ZONE_QUERY`, `TARGET_SELECTOR`
  (nonland-permanent-or-suspended-card), `STACK_TARGETS`, `COMMANDER_REPLACEMENT` (hand path),
  `SBA_ENGINE` (token cease-to-exist).
- **PARTIAL:** `ZONE_MOVE`, `TARGET_SELECTOR`, `TYPE_LINE_QUERY` (`nonland` missing).
- **EXISTS:** instant timing, stack, graveyard, `exile` arrays.

### Required tests

- Bounce an opponent's nonland creature and a noncreature nonland permanent.
- Bounce a land ⇒ rejected by targeting.
- Bounce a permanent that became a land in response ⇒ fizzle.
- Bounce a token permanent ⇒ it disappears (ceases to exist) and no card is in hand.
- Bounce the human's and the bot's nonland permanents.
- Bounce a suspended card from either player's exile ⇒ goes to its owner's hand.
- Suspended card loses its last time counter in response ⇒ fizzle.
- Card in exile without time counters ⇒ not targetable.
- Commander bounced ⇒ command-zone replacement offered.
- Left-the-battlefield triggers fire.
- Hexproof granted before targeting blocks the cast; granted after does not.

---

## 744. Hulking Cyclops

- **scryfall_id:** `dc1a5428-9bb4-4e2b-ba94-fccd321ce537`
- **Catalog:** `{3}{R}{R}`, MV 5, Creature — Cyclops, colors `R`, identity `R`, uncommon, 8ED (Eighth Edition), #195, 5/5.
- **Oracle text (verbatim):**

```text
This creature can't block.
```

### Required behavior

1. **Creature body.**
   - 5/5 red Cyclops, MV 5. It can attack normally (subject to summoning sickness), be blocked,
     be targeted, and be destroyed. No other abilities.

2. **Static ability — can't block.**
   - A continuous static restriction: this creature can never be declared as a blocker.
   - It does not use the stack, cannot be responded to, and does not prevent the creature from
     attacking or from being declared as an attacker.
   - "Can't" beats "can": effects that say "can block an additional creature", "may block as though
     it had flying", "can block any number of creatures", or "may block" do not override it. An
     effect that would force it to block ("must block if able") simply has no legal blocker to
     choose; such effects use as much as possible.
   - The restriction is on the creature as it exists on the battlefield; it is a layer-6 ability in
     the sense that it can be lost if the creature loses all abilities or the text is removed by a
     copy/control effect. If the ability is removed, it can block normally.
   - The ability is checked when blockers are declared; if the creature has lost the ability by then
     through a continuous effect, it can block.

3. **Choices/costs.**
   - None. The restriction is automatic.

### Human and bot requirements

- Human: the declare-blockers UI must exclude this creature from the legal blocker set. Since the
  human is currently never the defender, the immediate requirement is that the model exposes a
  `canBlock` predicate so a future human blocker step and the bot share it.
- Bot: `defendAgainst` currently picks a blocker with
  `next.battlefield.filter((p) => isCreature(p.key) && !p.tapped && !usedBlockers.has(p.uid))` and
  never checks "can't block". A bot-controlled Hulking Cyclops must be excluded. The human's
  creature with this text must also be excluded when computing `defenderBlockers` in `runCombat`
  (which currently uses only power and tapped state).
- Both seats need the same `canBlock(permanent)` query that combines type, tapped state, "can't
  block", flying/reach, and "must block" effects.

### Edge cases

- Hulking Cyclops is the bot's only untapped creature and the human attacks ⇒ no block, damage goes
  through.
- Hulking Cyclops is the human's only untapped creature and a bot attacks ⇒ the human has no legal
  blocker; damage goes through.
- An effect grants it "can block" ⇒ it still can't block (can't beats can).
- An effect removes all its abilities ⇒ it can block.
- It is a copy of another creature or is turned into a copy ⇒ use the copied text (if the copy has
  no "can't block", it can block).
- An effect says "target creature must block" ⇒ it is not a legal choice; the effect does nothing
  for it.
- Blocking restrictions (flying, landwalk) are irrelevant while the cannot-block restriction holds.
- It can still be declared as an attacker even if it attacked previously and untapped normally.
- Summoning sickness never prevents blocking; the creature can block the turn it enters unless
  another effect says otherwise.

### Parser hazard

No parser consumes the ability. `parseCardEffects` matches nothing; `parsePhaseTriggers` matches
nothing; `cardHasKeyword` matches no listed keyword. `botEngine`'s `defendAgainst` and `runCombat`
have no "can't block" concept. The card currently behaves as a normal 5/5 that can block.

### Primitives

- **MISSING:** `CANT_BLOCK` (block restriction), `BLOCKER_SELECTION` (restriction-aware),
  `STATIC_ABILITY_ENGINE`, `CONTINUOUS_LAYERS` (layer 6).
- **PARTIAL:** `BATTLEFIELD_CENSUS`, `TYPE_LINE_QUERY`, `ATTACKING_STATE`.
- **EXISTS:** creature attack legality, both-seat battlefield arrays.

### Required tests

- Bot controls Hulking Cyclops and is attacked ⇒ it is never chosen as a blocker; unblocked damage.
- Human controls it and a bot attacks ⇒ the human's blocker set excludes it.
- Removal of all abilities via a continuous effect ⇒ it can block.
- Granting "can block" does not override it.
- It can still attack and be blocked normally.
- Multiplayer: it cannot block for any defending seat.

---

## 745. Sepulcher Ghoul

- **scryfall_id:** `5b302bc8-683f-4a26-ab86-87eaa19dce4d`
- **Catalog:** `{1}{B}`, MV 2, Creature — Zombie, colors `B`, identity `B`, common, AFR (Adventures in the Forgotten Realms), #118, 2/1.
- **Oracle text (verbatim):**

```text
Sacrifice another creature: This creature gets +2/+2 until end of turn. Activate only once each turn.
```

### Required behavior

1. **Creature body.**
   - 2/1 black Zombie, MV 2. It can attack and block normally.

2. **Activated ability.**
   - **Cost:** "Sacrifice another creature." Choose one creature you control other than this
     creature and sacrifice it. The sacrifice is a cost: it happens on activation, before the
     ability resolves, and cannot be responded to by removing the chosen creature. It is not a
     target; hexproof/shroud/ward do not apply. "Another" excludes the source itself even if it
     somehow changed type.
   - The sacrificed creature can be any creature you control (including one that entered this turn,
     a token, or a land creature). It may not be an opponent's creature. If you control no other
     creature, the ability cannot be activated.
   - The sacrifice triggers "when this dies" abilities of the sacrificed creature and its own
     leaves-the-battlefield triggers; tokens cease to exist. A death from sacrifice is not
     destruction and ignores indestructible.
   - **Effect:** this creature gets +2/+2 until end of turn. This is a layer-7c P/T modification on
     the source with an end-of-turn duration. It applies at the moment of resolution and remains
     until cleanup; it ends early if the source leaves the battlefield (and does not follow it to
     another zone). It does not add counters, so it is not affected by effects that remove counters
     or by "if it had no +1/+1 counters" checks.
   - Multiple activations in the same turn would stack, but the once-per-turn limit prevents more
     than one.
   - **Timing:** it is a normal activated ability, not a mana ability. It can be activated any time
     the controller has priority, including in response to spells and during combat, because the
     cost has no `{T}` and there is no "activate only as a sorcery" text. Summoning sickness is
     irrelevant (no `{T}`/untap cost).
   - **"Activate only once each turn":** the ability of this permanent can be activated at most once
     in each turn, regardless of who controls it. The count resets at the beginning of each turn and
     is tracked per permanent (object). If the permanent leaves and returns as a new object (blink,
     reanimate), the new object has a fresh count. If control changes mid-turn, the activations
     already made that turn still count against the limit. Multiple Sepulcher Ghouls each have their
     own limit.

3. **Choices.**
   - Choose which other creature to sacrifice on activation. No target, no X, no modes.
   - Choosing whether to activate at all.

### Human and bot requirements

- Human: an activation button that enforces (a) at least one other creature you control, (b) a
  once-per-turn counter, (c) instant-speed priority; open a sacrifice picker excluding the source,
  pay the sacrifice, then apply a visible +2/+2 until end of turn. The displayed P/T must include
  the effect without converting it to counters.
- Bot: the bot needs a general activated-ability path (it currently has none for this card), a
  sacrifice chooser (prefer a low-value creature/token), per-permanent per-turn activation
  bookkeeping, and a 7c P/T effect with EOT duration. `BotPermanent.counters` is a scalar and
  conflates `+1/+1` with this pump, so it cannot represent the temporary modification correctly.
- Both seats share the sacrifice legality and the once-per-turn counter.

### Edge cases

- Controls only Sepulcher Ghoul ⇒ ability cannot be activated.
- Controls one other creature ⇒ must sacrifice it; +2/+2 applies.
- The sacrificed creature is a token ⇒ it ceases to exist; the Ghoul gets +2/+2.
- The sacrificed creature has a dies trigger ⇒ it triggers and resolves after the ability.
- The sacrificed creature is indestructible ⇒ sacrifice still happens (indestructible doesn't stop
  sacrifice).
- The source is destroyed in response to the activation (after the cost was paid) ⇒ the cost is
  paid, and the effect does nothing because the source is no longer on the battlefield.
- The source changes controllers in response ⇒ the effect still applies to the object; the new
  controller keeps the +2/+2 until end of turn, but the activation limit for this turn still holds.
- Activated once, then the Ghoul is blinked and returns ⇒ new object, can be activated again that
  turn.
- Two Ghouls ⇒ one activation each per turn.
- The +2/+2 does not persist across turns and does not combine with itself in one turn.
- Sacrificing a creature that is also a land (Dryad Arbor) is legal (it is a creature).
- If the ability is countered (e.g. by a "counter target activated ability" effect), the sacrifice
  cost is still paid.
- Summoning sickness does not stop activation.

### Parser hazard

`parseCardEffects` matches nothing (no draw/damage/token/etc.; "+2/+2" is not a damage or counter
pattern). `getTargetingSpec` is null (creature). `cardHasKeyword` matches nothing. No activated
ability engine reads the cost line, and `BotPermanent.counters` is the only P/T modifier.

### Primitives

- **MISSING:** `ACTIVATED_ABILITY_ENGINE` (general), `SACRIFICE_AS_COST`,
  `ACTIVATION_LIMIT_PER_TURN`, `LAYER_7C_PT_MOD`, `CONTINUOUS_DURATION_EOT`,
  `CONTINUOUS_LAYERS`, `SBA_ENGINE` (token cease), `DIES_TRIGGER` (for the sacrificed creature).
- **PARTIAL:** `PRIORITY`, `BATTLEFIELD_CENSUS`, `TYPE_LINE_QUERY`, `TYPED_COUNTERS` (absent).
- **EXISTS:** mana/cost primitives for named modules, creature battlefield state.

### Required tests

- Activate with one other creature ⇒ it is sacrificed, Ghoul is 4/3 until end of turn.
- Activate with no other creature ⇒ rejected.
- Sacrifice a token ⇒ token gone, Ghoul pumped.
- Sacrifice a creature with a dies trigger ⇒ trigger resolves.
- Attempt a second activation the same turn ⇒ rejected.
- New turn ⇒ activation allowed again.
- Blink and return after one activation ⇒ new object can activate again that turn.
- Two Ghouls ⇒ each can activate once.
- Destroy the Ghoul in response after the cost ⇒ no pump.
- P/T reverts at cleanup.
- Pump does not appear as a counter and is not removed by counter removal.

---

## 746. Demonlord of Ashmouth

- **scryfall_id:** `785da9a3-09af-45aa-bc04-4ab69cfb2ba4`
- **Catalog:** `{2}{B}{B}`, MV 4, Creature — Demon, colors `B`, identity `B`, rare, AVR (Avacyn Restored), #96, 5/4, keywords `Flying,Undying`.
- **Oracle text (verbatim):**

```text
Flying
When this creature enters, exile it unless you sacrifice another creature.
Undying (When this creature dies, if it had no +1/+1 counters on it, return it to the battlefield under its owner's control with a +1/+1 counter on it.)
```

### Required behavior

1. **Flying.**
   - Static evasion: can't be blocked except by creatures with flying or reach. It can block any
     attacking creature (flying or not). Flying is current characteristics (granted/lost via layers).

2. **Enters-the-battlefield trigger.**
   - "When this creature enters, exile it unless you sacrifice another creature." A triggered
     ability. It triggers whenever the permanent enters the battlefield, including entries from
     reanimation, blink, undying's return, or being cast; not only when cast.
   - The controller of the trigger is the player who controls the Demonlord as it enters (the
     player under whose control it entered). If it entered under another player's control, that
     player makes the choice.
   - On resolution, the controller chooses one of:
     - **Sacrifice another creature.** Choose any creature they control other than the Demonlord;
       sacrifice it. This is part of the effect, not a cost: it is chosen on resolution, is not a
       target, and can't be responded to by removing the Demonlord (the choice is made as the
       trigger resolves). If they do, the Demonlord remains on the battlefield; the trigger does
       nothing else.
     - **Decline (or be unable).** If the controller does not sacrifice another creature (including
       when they control no other creature), exile the Demonlord. It moves from the battlefield to
       exile.
   - "Unless" forces a binary outcome: the controller cannot choose neither. If a legal creature
     exists, the controller may still choose to exile the Demonlord rather than sacrifice.
   - The sacrificed creature's leaves-the-battlefield/dies triggers fire. The exile of the Demonlord
     is not a death and does not trigger undying.
   - If the Demonlord left the battlefield before the trigger resolves, the effect does nothing (the
     "it" no longer refers to a battlefield permanent; there is no card to exile from the
     battlefield).
   - Multiple Demonlords entering at once each trigger separately; each resolution can sacrifice
     the other, a different creature, or exile its own source. "Another creature" includes another
     Demonlord.

3. **Undying.**
   - "When this creature dies, if it had no +1/+1 counters on it, return it to the battlefield under
     its owner's control with a +1/+1 counter on it."
   - Trigger event: the permanent moves from the battlefield to the graveyard ("dies"). Exile,
     bounce, or tucking does not trigger it.
   - Intervening-if: "if it had no +1/+1 counters on it" is checked when the trigger would fire and
     again when it resolves. If the permanent had at least one `+1/+1` counter when it died, the
     trigger does not fire. `-1/-1` counters do not satisfy the condition but also do not matter if
     there are zero `+1/+1` counters (the creature can die with `-1/-1` counters and still have no
     `+1/+1` counters, so undying triggers — subject to the actual P/T that killed it).
   - On resolution: return the card from the graveyard to the battlefield under its **owner's**
     control (not the controller who had it). It enters as a new object with a `+1/+1` counter
     placed as it enters. All enters-the-battlefield triggers fire, including its own ETB trigger
     (which will again demand a sacrifice or exile). The returned permanent is not the same object;
     its `+1/+1` counter is present.
   - If the card left the graveyard in response, the trigger does nothing.
   - A token copy that dies ceases to exist and cannot be returned.
   - Undying is a triggered ability and uses the stack.
   - If it returns with a `+1/+1` counter and dies again, it had a `+1/+1` counter when it died, so
     undying does not trigger again (unless the counter was removed before death).
   - The ETB trigger from the undying return is a separate trigger; if the controller has no other
     creature, it must exile the Demonlord (ending the loop).

4. **Body and types.**
   - 5/4 Demon, MV 4, black. It is a creature permanent; summoning sickness applies.

### Human and bot requirements

- Human: implement the ETB trigger as a selectable sacrifice-or-exile choice (with the "no other
  creature ⇒ exile" case), and the undying trigger with `+1/+1` counter tracking, returning under
  the owner's control and applying the new ETB trigger. The return must be a new object (summoning
  sickness, fresh activation counts). The exile path must go to the exile zone.
- Bot: `BotPermanent.counters` is a scalar; the bot cannot distinguish `+1/+1` from other counters,
  and `sendFromBattlefield` has no death event. The bot needs a trigger pipeline for ETB-on-entry
  (including the bot's generic creature casts, which currently only apply `parseCardEffects`), a
  sacrifice effect, and undying. When the human's Demonlord dies, the human side must run the same
  pipeline; when the bot's dies, the bot side must.
- Both seats must use owner vs controller for the return and must fire the re-entry ETB.

### Edge cases

- Enters with no other creature ⇒ must exile itself.
- Enters with another creature ⇒ may sacrifice it or exile itself.
- Enters under an opponent's control (e.g. via an effect) ⇒ that opponent decides.
- Dies with zero `+1/+1` counters ⇒ undying triggers, returns under owner's control with a `+1/+1`
  counter, ETB triggers again.
- Dies with one `+1/+1` counter ⇒ no undying.
- Dies with `-1/-1` counters only and zero `+1/+1` ⇒ undying triggers (if the death happened).
- Counter removed before the die trigger resolves ⇒ the intervening-if sees zero `+1/+1` ⇒ returns.
- Exiled (not died) ⇒ no undying.
- Token copy dies ⇒ no return.
- Return with a `+1/+1` counter and no other creature ⇒ ETB exiles it, ending the recursion.
- Two Demonlords: each ETB can sacrifice the other; resolves in APNAP order.
- The undying return is a new object ⇒ "enters" triggers fire again; it can attack next turn
  (summoning sickness), not the turn it returns.
- If the Demonlord's controller changes while it is on the battlefield, the ETB trigger's controller
  is whoever controlled it on entry (already resolved), and undying's owner is always the card's
  owner.
- If the card is a commander, undying returns it from the graveyard under its owner's control; the
  commander replacement does not apply to a return from the graveyard because it is not going to a
  hand/library.
- A `+1/+1`-counter-removal effect can enable a second undying.

### Parser hazard

`parseCardEffects` matches nothing for this card: "exile it unless …" has no `target|all|up to`
after "exile", and the Undying reminder's "return it to the battlefield" has no "target". `castSpell`
treats it as a permanent and runs the empty effect list as an ETB, so the sacrifice-or-exile choice
never happens. `removeOwnPermanent` moves it to the graveyard/command zone with no dies event, so
undying never fires. `cardHasKeyword` matches `Flying` and `Undying` but nothing acts on Undying.
The bot's `BotPermanent` cannot distinguish `+1/+1` counters.

### Primitives

- **MISSING:** `ETB_TRIGGER`, `DIES_TRIGGER`, `UNDYING`, `INTERVENING_IF`,
  `SACRIFICE_AS_EFFECT`, `OWNER_VS_CONTROLLER`, `ZONE_RETURN_TO_BATTLEFIELD`, `TYPED_COUNTERS`,
  `TRIGGER_ENGINE`, `SBA_ENGINE` (token cease), `KEYWORD_FLYING` (granted/lost), `CONTINUOUS_LAYERS`.
- **PARTIAL:** `ZONE_MOVE`, `BATTLEFIELD_CENSUS`, `COMMANDER_REPLACEMENT`.
- **EXISTS:** creature entry, graveyard/exile arrays, `cardHasKeyword`, human/bot battlefield state.

### Required tests

- Cast with no other creature ⇒ ETB exiles it.
- Cast with another creature ⇒ choose sacrifice, it stays; choose decline, it is exiled.
- Reanimate it ⇒ ETB still triggers.
- Kill it with zero `+1/+1` counters ⇒ undying returns it under its owner's control with a `+1/+1`
  counter; ETB triggers again.
- Kill it with a `+1/+1` counter ⇒ no undying.
- Exile it ⇒ no undying.
- Token copy dies ⇒ no return.
- Returned Demonlord with no other creature ⇒ ETB exiles it.
- Two Demonlords entering together ⇒ both triggers resolve in APNAP order.
- Bot's Demonlord dies and returns; human's Demonlord dies and returns.
- `-1/-1` counters only ⇒ undying still triggers.

---

## 747. Spidersilk Net

- **scryfall_id:** `9561b47c-b863-463a-8a10-56fede2cb42c`
- **Catalog:** `{0}`, MV 0, Artifact — Equipment, colorless, identity empty, common, DTK (Dragons of Tarkir), #244, keyword `Equip`.
- **Oracle text (verbatim):**

```text
Equipped creature gets +0/+2 and has reach. (It can block creatures with flying.)
Equip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)
```

### Required behavior

1. **Casting and type.**
   - Artifact — Equipment, mana cost `{0}`, colorless. Castable for zero mana at sorcery timing as
     a normal artifact spell; it can be countered. It is not a creature.

2. **Static ability — equipped creature gets +0/+2 and has reach.**
   - While attached, the equipped creature gets +0/+2 (layer 7c P/T modification) and has reach
     (layer 6 ability grant). Both apply only while attached and only while the holder is a
     creature.
   - **Reach:** the creature can block creatures with flying. Reach does not grant flying, does not
     let the creature be blocked by fliers differently, and does not allow it to block a creature
     that "can't be blocked" (landwalk, unblockable, protection, etc.). A creature with both flying
     and reach is redundant.
   - Reach is current characteristics: if the Equipment is removed, reach is lost immediately.
   - Multiple reaches do not stack; +0/+2 from multiple copies does stack additively.
   - If the holder stops being a creature, the Equipment becomes unattached by SBA and the bonuses
     end.

3. **Equip {2}.**
   - `{2}: Attach this Equipment to target creature you control. Activate only as a sorcery.`
   - Sorcery timing (controller's main phase, own turn, empty stack). Target must be a creature the
     activator controls at activation and resolution. Pay `{2}` on resolution; if the target is
     illegal on resolution, the ability is countered and no mana is spent.
   - Re-equipping to the current holder is legal and does nothing.

4. **No other abilities.**
   - No triggers, no choices beyond equip.

### Human and bot requirements

- Human: the equipment model must grant reach and +0/+2, not just haste/shroud/hexproof. The
  blocker-legality UI must allow this creature to block fliers. The displayed toughness must
  include +2 without turning it into counters.
- Bot: `botToughness` must include equipment bonuses when the bot blocks or is attacked, and the
  bot's blocker selection must treat reach as "can block flying". The bot currently has no
  equipment state on `BotPermanent` at all. When the human's equipment is involved, the human's
  attacking/blocking side must use the same shared model.
- Both seats need `canBlock(attacker, blocker)` to combine flying/reach, unblockable, can't block and
  landwalk.

### Edge cases

- Equipped creature already has flying ⇒ reach is redundant; it can block fliers either way.
- Equipped creature attacks; the defender has only non-flying/non-reach creatures ⇒ they cannot
  block a flier (flying restriction), and the Equipment's reach does not help the defender.
- Equipment attached to a creature with "can't block" ⇒ reach does not override the restriction.
- Equipped creature is the only blocker and a flier attacks ⇒ reach lets it block.
- Equipment destroyed while attached ⇒ +0/+2 and reach are lost; blocked creatures are unaffected
  retroactively.
- Holder stops being a creature (e.g. a Vehicle that stops being crewed) ⇒ Equipment becomes
  unattached; bonuses end.
- Two Spidersilk Nets ⇒ +0/+4 and reach (one reach, redundant).
- Attaching to a token creature is legal.
- Equipping an opponent's creature is illegal.
- The +0/+2 is not a counter and is not removed by counter removal; it ends when unattached or at
  the end of the game.
- If the holder has `*/*` base P/T, the +0/+2 applies on top of the defined base.

### Parser hazard

`getTargetingSpec` is null (artifact). `parseCardEffects` matches nothing. `cardHasKeyword` finds
`Equip`. `equipment.ts` `parseEquipCost` parses `Equip {2}` and `getEquipmentProfile` computes only
`haste`/`shroud`/`hexproof` from the "Equipped creature has …" wording; it does not parse
"+0/+2" or `reach`. `getGrantsForCreature` and `getEquippedGrants` therefore lose both effects.
`Show.tsx` stores attachments in `equippedMap` and does not add equipment P/T.

### Primitives

- **MISSING:** `KEYWORD_REACH`, `GRANT_ABILITY_STATIC`, `LAYER_7C_PT_MOD`, `CONTINUOUS_LAYERS`,
  `BLOCKER_SELECTION` (reach-aware), `STATIC_ABILITY_ENGINE`.
- **PARTIAL:** `EQUIP_ENGINE`, `KEYWORD_FLYING`, `BATTLEFIELD_CENSUS`.
- **EXISTS:** equip cost parsing, `equippedMap` attach/detach, `handleEquip`, sorcery-timing helper.

### Required tests

- Equip to a creature ⇒ it is +0/+2 and can block a flier.
- A non-reach creature cannot block the same flier.
- Destroy the Equipment ⇒ the +0/+2 and reach disappear.
- Holder stops being a creature ⇒ Equipment detaches, bonuses end.
- Two Nets ⇒ +0/+4, one reach.
- Equip at sorcery timing only.
- Equip to an opponent's creature is rejected.
- Equip target removed in response ⇒ no mana spent, no attach.
- Reach does not let it block an unblockable/landwalker attacker.
- Toughness is reflected correctly in lethal-damage and SBA checks.

---

## 748. Foundry of the Consuls

- **scryfall_id:** `09d83c1d-6916-48e7-8a0d-b5abadc34b2a`
- **Catalog:** no mana cost, MV 0, Land, colorless, identity empty, uncommon, C18 (Commander 2018), #248.
- **Oracle text (verbatim):**

```text
{T}: Add {C}.
{5}, {T}, Sacrifice this land: Create two 1/1 colorless Thopter artifact creature tokens with flying.
```

### Required behavior

1. **Land play.**
   - A land with no mana cost. It is played as the turn's land drop (one per turn), not cast. It
     enters the battlefield untapped (no entry replacement). It is not a spell and cannot be
     countered.
   - It has no basic land type; it produces only colorless mana, so it cannot be fetched by "search
     for a Forest"-style effects (it is a land, but not a basic/typed land). It can be found by
     "search your library for a land" and by "search for a colorless land" style effects only if
     the filter matches.

2. **Mana ability — `{T}: Add {C}`.**
   - A mana ability: it does not use the stack, cannot be responded to, and resolves immediately.
   - Produces exactly one colorless mana (`{C}`). Colorless mana can pay generic costs and `{C}`
     costs, but cannot pay colored symbols. It is distinct from generic mana in effects that care
     about colorless mana (e.g. "spend only colorless mana").
   - Lands have no summoning sickness. If the land becomes a creature (animated), the `{T}` cost of
     this mana ability becomes subject to summoning sickness under the general rule for creatures'
     `{T}` abilities; the land cannot tap for mana the turn it becomes a creature without haste.

3. **Activated ability — `{5}, {T}, Sacrifice this land: Create two 1/1 colorless Thopter artifact creature tokens with flying.`**
   - Cost is composite and paid simultaneously on activation: `{5}` mana, tap this land (`{T}`),
     and sacrifice this land. Because the land sacrifices itself, the ability can be activated at most
     once per copy.
   - It is not a mana ability: it uses the stack, can be responded to, and can be countered. If it is
     countered, the costs (including the sacrificed land) are already paid and are not refunded.
   - Timing: any time the controller has priority (instant speed), because it has no "activate only
     as a sorcery" text. The `{T}` cost means the land must be untapped; the `{5}` must be payable.
   - Effect: create two tokens simultaneously. Each token is:
     - a **colorless** artifact creature,
     - subtype **Thopter**,
     - **1/1**,
     - with **flying**,
     - owned/controlled by the ability's controller,
     - entering the battlefield untapped (no entry replacement specified), with summoning sickness
       (they are creatures without haste, so they cannot attack or use `{T}` abilities this turn
       unless another effect grants haste).
   - The tokens are artifacts and creatures at the same time: they are affected by artifact removal,
     creature removal, "artifact creature" filters, and count for both "artifacts you control" and
     "creatures you control". Their color is colorless (not white).
   - Tokens cease to exist when they leave the battlefield.

4. **Choices/costs.**
   - The only choice is whether to activate the second ability (and when); no targets, no X.

### Human and bot requirements

- Human: the land must be playable as a land drop, tap for `{C}` through the mana-ability path, and
  offer the sacrifice ability with a composite cost ({5} + tap + sacrifice self) at instant speed.
  Token creation must build a colorless 1/1 Thopter artifact creature with flying (not the generic
  white Spirit Soldier). The land must be moved to the graveyard as part of the cost before the
  ability resolves.
- Bot: `getBotLandManaColors` already reads `{T}: Add {C}` via regex and `ManaPool` has `C`, so the
  mana ability works. The bot needs the composite activated ability (mana + tap + sacrifice) and a
  typed token constructor. `BotPermanent` can hold tokens but has no color/type/subtype/flying
  fields; `botCard(key)` resolves tokens only if added to `CATALOG`, so a dedicated token key is
  needed.
- Both seats need `TOKEN_ARTIFACT_CREATURE` and `ACTIVATION_COSTS_COMPOSITE`; the human's
  `buildTokenCard` and the bot's token model must agree.

### Edge cases

- Activate with exactly `{5}` available and the land untapped ⇒ two Thopters, land to graveyard.
- Activate with insufficient mana or the land tapped ⇒ illegal.
- Activate, then the ability is countered ⇒ land is still sacrificed, no tokens.
- Activate while the land is animated and summoning-sick ⇒ the `{T}` cost may be illegal (creature
  `{T}` ability + summoning sickness); if tapped anyway by another effect, still legal? The cost
  requires tapping an untapped permanent; a creature's `{T}` activation is barred by 302.6 only for
  creatures the controller hasn't controlled since turn start, so the animated land cannot activate
  it.
- Activate, then an effect replaces the sacrifice (e.g. "if a permanent would be sacrificed, exile
  it instead") ⇒ the land is exiled instead of graveyard; tokens still created.
- Indestructible on the land does not prevent sacrificing it.
- The tokens enter with summoning sickness; they cannot attack the turn they are made.
- The tokens are colorless ⇒ they are not white, not black, etc.; they are artifacts and creatures.
- The tokens have flying ⇒ they can block/be blocked only by flying/reach; they can be blocked by
  reach.
- Two tokens are created as one event; effects that care about "one or more tokens" see two, and
  "whenever a creature enters" triggers fire twice.
- If the ability is activated with the land as the only land, the controller may be unable to cast
  further spells that turn.
- The land's mana ability can be used the turn it is played (lands are not summoning-sick).
- If the land is destroyed in response to the activation, the cost was already paid (it was
  sacrificed), so the ability still resolves and creates tokens.

### Parser hazard

`parseCardEffects` matches the token sentence:
`\bcreates?\s+(two)\s+(1/1 colorless Thopter artifact creature)\s+tokens?\b` ⇒ `{kind:'create_token',
name:'Thopter', count:2, isTreasure:false}`. `applyEffectsBatch` calls `buildTokenCard('Thopter',
false)`, which produces a **white** `Token Creature — Thopter` 1/1 with **no flying** (flying is
granted only when the name is exactly `Spirit Soldier`). The mana ability is handled by
`getBotLandManaColors`/land mana logic, but the `{5},{T},Sacrifice` ability is not parsed as an
activation at all, so the card currently does nothing beyond tapping for `{C}`. The land's
`isLand` path in `Show.tsx` handles playing it.

### Primitives

- **MISSING:** `ACTIVATION_COSTS_COMPOSITE`, `SACRIFICE_SELF_AS_COST`, `TOKEN_ARTIFACT_CREATURE`,
  `ACTIVATED_ABILITY_ENGINE` (general), `SBA_ENGINE` (token cease), `COLOR_QUERY` (colorless).
- **PARTIAL:** `TOKEN_CREATE_TYPED` (currently white Spirit/Treasure only), `MANA_ABILITY`,
  `COLORLESS_MANA`, `BATTLEFIELD_CENSUS`.
- **EXISTS:** land play, land mana colors, `ManaPool.C`, token battlefield state, mana payment.

### Required tests

- Play it as the land drop; tap for `{C}` immediately.
- Activate `{5},{T},Sacrifice` ⇒ land to graveyard, two 1/1 colorless Thopter artifact creatures with
  flying, untapped, summoning sick.
- Tokens are colorless artifacts and creatures, with flying (block/be-blocked rules apply).
- Counter the ability ⇒ no tokens; land still sacrificed.
- Insufficient mana or tapped land ⇒ rejected.
- Token creation triggers two separate "creature enters" events.
- Tokens cease to exist when destroyed/exiled.
- Animated land has summoning sickness for the `{T}` cost.
- `{C}` cannot pay colored costs; it can pay `{5}`.

---

## 749. Donate

- **scryfall_id:** `7f6d8ce9-f8c8-45ad-b74c-97fba0e2982e`
- **Catalog:** `{2}{U}`, MV 3, Sorcery, colors `U`, identity `U`, rare, UDS (Urza's Destiny), #31.
- **Oracle text (verbatim):**

```text
Target player gains control of target permanent you control.
```

### Required behavior

1. **Casting and timing.**
   - Sorcery: only during its controller's main phase, on their own turn, with an empty stack.
   - Cost `{2}{U}`. Two targets chosen as part of casting and stored on the stack:
     - **Target player** — any player, including the caster. In a two-player game, either seat. In
       multiplayer, any living player.
     - **Target permanent you control** — any permanent on the battlefield that the caster controls
       at the time of targeting, of any type (creature, artifact, enchantment, land, planeswalker,
       battle). It may be a permanent the caster controls but does not own (e.g. one stolen
       earlier). It may not be a spell, a card in another zone, or a permanent the caster does not
       control.

2. **Resolution.**
   - Recheck both targets:
     - If the player target is illegal (the player has left the game), the spell does not resolve
       (it has no legal player target); it goes to the graveyard.
     - If the permanent target is illegal (it left the battlefield, phased out, or the caster no
       longer controls it), the spell still resolves (the player target is legal) but does nothing:
       no control changes.
     - If both are illegal, the spell does not resolve.
   - If both are legal: the target player gains control of the target permanent.
     - This is a **control change with no zone change**. The permanent stays on the battlefield; it
       does not leave or enter, so no enters/leaves-the-battlefield triggers fire. It does not become
       a new object. Continuous effects on it continue. Counters and damage remain.
     - Ownership does not change. The permanent is still owned by its owner; only the controller
       changes. Future "return to owner's hand", "owner's graveyard", undying, etc. use the owner.
     - If the target player is already the controller, nothing changes (legal no-op).
   - **Commander:** control of a commander can change this way; the commander stays on the
     battlefield under the new controller, and commander damage is tracked by the commander's
     identity/owner, not by its current controller.

3. **Summoning sickness after the change.**
   - A creature that changes controllers is treated as not having been under the new controller's
     control since their most recent turn began. Therefore, if the new controller gains it during
     their own turn, it cannot attack or use `{T}`/`{Q}` abilities until their next turn begins
     (unless it has haste). If gained during an opponent's turn, it can attack/use `{T}` on the new
     controller's next turn.
   - If the target is a land or noncreature, no summoning-sickness issue; the new controller can use
     its abilities (including mana abilities) immediately.
   - If the target is a planeswalker, the new controller may activate its loyalty abilities on their
     own turn (loyalty abilities are sorcery-speed and once per turn per planeswalker).

4. **Attachments and control.**
   - If the permanent is a creature with an Aura/Equipment attached, the attachments stay attached.
     Control of the attachments does not change unless the effect says so. The Equipment's controller
     remains whoever controlled it; the equipped-creature bonus still applies (the Equipment's static
     ability cares about the equipped creature, not who controls the Equipment). The Equipment's
     equip ability can only be activated by its own controller.
   - If the target is an Aura, control changes but it stays attached to the same object; the Aura's
     controller controls its triggered abilities.
   - If the target is an Equipment, the new controller can activate its equip ability.

5. **Triggers from control change.**
   - "When you lose control of …" / "When a player gains control of …" triggers fire. No
     enters/leaves triggers. "Whenever a permanent becomes tapped" etc. do not fire.

6. **Choices.**
   - Two targets only. No X, no modes, no additional costs.

### Human and bot requirements

- Human: a two-stage target selection — first a player (including self and each bot), then a
  permanent you control (any type). Implement a `CONTROL_CHANGE` that transfers the object across
  the human `battlefield` and the selected bot's `OpponentState.battlefield`, preserving owner,
  counters, tapped state, attachments, and applying the summoning-sickness reset for creatures.
- Bot: the bot must cast Donate (choose a player and one of its own permanents), and must handle
  gaining control of a human permanent and giving one to the human. `BotPermanent`/`CardInstance`
  have no owner/controller fields, so a cross-seat transfer needs a shared object model or an
  explicit conversion with an owner map.
- Both seats: a control change during a turn must set the "controlled since" marker so the gaining
  controller's creatures cannot attack or tap that turn; must keep commander identity; and must
  keep attachments consistent.
- If the bot's AI decides whom to donate to, it needs a heuristic (e.g. donate a land or a
  detrimental permanent to the opponent, or donate to itself as a no-op).

### Edge cases

- Target player is the caster ⇒ legal no-op.
- Target player is the permanent's current controller (the caster) ⇒ no-op.
- Target permanent leaves the battlefield in response ⇒ spell resolves but does nothing.
- The caster loses control of the permanent in response (e.g. it is stolen) ⇒ the permanent target
  is illegal (not "you control") ⇒ the spell resolves but does nothing.
- Player target leaves the game in response ⇒ no legal player target ⇒ spell fizzles.
- Donate a creature ⇒ it cannot attack or use `{T}` until the new controller's next turn.
- Donate a land ⇒ the new controller can tap it immediately.
- Donate a planeswalker ⇒ loyalty stays; new controller can use loyalty on their turn.
- Donate a creature with an attached Equipment ⇒ Equipment stays attached; the Equipment's
  controller is unchanged.
- Donate a token ⇒ control changes; the token still ceases to exist if it leaves.
- Donate a commander ⇒ control changes; commander damage is still tracked against the damaged
  player by the commander's owner/identity.
- Donate a permanent owned by another player (previously stolen) ⇒ the new controller controls it;
  owner unchanged.
- Two Donates in a row ⇒ control changes twice; each resets summoning sickness for the gaining
  controller.
- Donate a permanent with a "when you gain control" trigger ⇒ trigger fires.
- If the permanent is a battle, control changes and the new controller protects it.
- If the target permanent is phased out, it can't be targeted.

### Parser hazard

`getTargetingSpec` returns `null` (no destroy/exile/bounce/damage pattern; "gains control" is not
parsed). `parseCardEffects` matches nothing. `castSpell` for a sorcery creates a stack entry with an
empty effect list and `resolveTopOfStack` moves it to the graveyard, so Donate currently does
nothing. There is no `TARGET_PLAYER`, no `CONTROL_CHANGE`, and no owner/controller field on either
seat's objects.

### Primitives

- **MISSING:** `TARGET_PLAYER`, `CONTROL_CHANGE`, `OWNER_VS_CONTROLLER`, `CROSS_SEAT_TRANSFER`,
  `SUMMONING_SICKNESS_CONTROL_CHANGE`, `TARGET_SELECTOR` (permanent-you-control + player),
  `STACK_TARGETS`, `TRIGGER_ENGINE` (control-change triggers), `SBA_ENGINE` (attachment/token
  interactions).
- **PARTIAL:** `TARGET_SELECTOR`, `ZONE_MOVE`, `COMMANDER_REPLACEMENT`.
- **EXISTS:** sorcery timing, mana payment, both-seat battlefield arrays, attacker tap logic.

### Required tests

- Donate a human creature to a bot ⇒ it appears on the bot's battlefield with the same counters,
  owner, and attachments; it cannot attack/tap until the bot's next turn.
- Donate a bot permanent to the human ⇒ same in reverse.
- Donate a land ⇒ new controller can tap it immediately.
- Donate to self ⇒ no change.
- Donate a planeswalker ⇒ loyalty preserved; loyalty usable by the new controller next turn.
- Permanent leaves in response ⇒ spell resolves with no effect.
- Caster loses control in response ⇒ no effect.
- Player target leaves the game ⇒ spell fizzles.
- Donate a commander ⇒ control changes and commander damage is still tracked correctly.
- Control-change trigger fires; enters/leaves triggers do not.
- Multiple donations reset summoning sickness each time.

---

## 750. Deglamer

- **scryfall_id:** `985b43aa-58f0-42fc-9ef0-a7925727d58f`
- **Catalog:** `{1}{G}`, MV 2, Instant, colors `G`, identity `G`, common, MOR (Morningtide), #118.
- **Oracle text (verbatim):**

```text
Choose target artifact or enchantment. Its owner shuffles it into their library.
```

### Required behavior

1. **Casting and timing.**
   - Instant: castable any time its controller has priority, including on an opponent's turn and in
     response to spells/abilities. Cost `{1}{G}`, no X, no additional cost.
   - Exactly one target, chosen as part of casting and stored on the stack with the spell.
   - Because the spell is green, a target with protection from green cannot be targeted; a target
     with ward (mana cost) triggers ward and can be countered by it.

2. **Target legality.**
   - Exactly one target: an **artifact or enchantment** permanent on any battlefield, controlled by
     any player (including the caster). Both types are legal, including:
     - artifact creatures and colored artifacts (`artifact`),
     - Equipment, Vehicles, Treasures and other artifact noncreatures,
     - Auras, Sagas, backgrounds and other enchantments,
     - permanents that are both artifact and enchantment,
     - artifact lands and enchantment creatures.
   - Illegal: nonartifact, nonenchantment permanents (plain creatures, lands, planeswalkers without
     an artifact/enchantment type, battles), cards in any non-battlefield zone, spells on the stack,
     and players.
   - "Choose target" is a targeting requirement; the target must be legal at casting and rechecked
     on resolution.

3. **Resolution.**
   - Recheck the target. If it has left the battlefield, phased out, or is no longer an artifact
     and/or enchantment (e.g. it lost the type in response), the spell does not resolve and goes to
     its owner's graveyard with no effect.
   - If legal: **its owner shuffles it into their library.** Notes:
     - The destination library is the **owner's**, not the controller's. If control changed, the
       card still goes to the owner's library.
     - The card is placed into the library and the library is then shuffled; the position is
       random. This is not "put on top"; any effect that cares about the top card or about library
       order sees a randomized library.
     - The shuffle is a real shuffle for the owner: it triggers "whenever you shuffle your
       library" and "whenever an opponent shuffles their library" abilities.
     - The permanent is removed from the battlefield: "leaves the battlefield" triggers fire; any
       Aura/Equipment attached to it becomes unattached; counters/damage on it are irrelevant
       because it leaves.
     - The card remains the same card in the new zone; it can be drawn or tutored later.
   - **Commander:** if the artifact/enchantment is a commander, its owner may apply the commander
     replacement effect and put it into the command zone instead of their library (the owner still
     chooses; if they choose the command zone, no shuffle-into-library happens for that card).
   - **Token:** a token permanent cannot be a card in a library. It leaves the battlefield and ceases
     to exist; treat it as a token removal, not as adding a card to the library. (If a token copy of
     an artifact/enchantment is targeted, it still ceases to exist.)
   - The spell itself goes to its owner's graveyard.

4. **Choices.**
   - One target only. No modes, no X, no additional costs. The owner does not choose the library
     position (the shuffle randomizes).

### Human and bot requirements

- Human: targeting must accept artifact or enchantment permanents on every battlefield, including
  artifact creatures, Equipment, Auras, Sagas and enchantment creatures, and exclude other types.
  Resolution must move the card from the battlefield to its **owner's** library (not the controller's
  hand/graveyard), then shuffle that library; the human's `battlefield`/`library` arrays and the
  bot's `OpponentState.battlefield`/`library` must both be updated. Commander redirect to the
  command zone must be offered. `getTargetingSpec` does not know this pattern.
- Bot: the bot needs an "artifact or enchantment" target filter, an owner-aware library insertion
  and shuffle on its own library, and the ability to target the human's artifacts/enchantments
  (moving a human `CardInstance` into the human `library` and shuffling). It must also handle a bot
  artifact being shuffled by the human into the bot's library.
- Both seats share the "shuffle into owner's library" operation and the leave-the-battlefield event.

### Edge cases

- Target an artifact creature ⇒ shuffled into its owner's library.
- Target an enchantment creature (e.g. an enchantment creature) ⇒ legal; shuffled in.
- Target an artifact land ⇒ legal (artifact) ⇒ shuffled in.
- Target a plain creature / land / planeswalker ⇒ rejected.
- Target an Aura attached to a creature ⇒ the Aura leaves, the enchanted creature stays; the Aura
  goes to its owner's library.
- Target an Equipment attached to a creature ⇒ it detaches, the creature stays.
- Target an artifact/enchantment controlled by an opponent but owned by the caster ⇒ goes to the
  caster's library (owner).
- Target a token artifact/enchantment ⇒ it ceases to exist; no card in the library.
- Target leaves the battlefield in response ⇒ fizzle.
- Target loses its artifact/enchantment type in response (e.g. a type-changing effect) ⇒ fizzle.
- Target is a commander ⇒ owner may choose the command zone instead.
- Protection from green (or from the spell's color) ⇒ cannot be targeted.
- Ward triggers when targeted; the controller may counter unless they pay.
- The owner's shuffle triggers shuffle-related abilities.
- If the owner's library is empty, the card becomes the only card and is shuffled (a one-card
  shuffle is still a shuffle for triggers).
- If an effect prevents shuffling, the card still moves to the library; the shuffle is replaced or
  skipped as applicable.
- A card put into a library from the battlefield does not trigger "when a card is put into a
  graveyard" effects.
- "Its owner shuffles it into their library" is one event; the owner does not choose placement.

### Parser hazard

`getTargetingSpec` returns `null`: the card is an instant, but none of the destroy/exile/bounce/
damage regexes match ("shuffles it into their library" is not "return … to hand"). `parseCardEffects`
matches nothing: there is no `shuffle` effect kind and no "artifact or enchantment" pattern. A
stack entry with an empty effect list resolves and the card goes to the graveyard; the target is
never touched. There is no owner-aware library insertion and no shuffle-in primitive.

### Primitives

- **MISSING:** `SHUFFLE_INTO_LIBRARY`, `ZONE_MOVE_TO_LIBRARY`, `OWNER_VS_CONTROLLER`,
  `TARGET_SELECTOR` (artifact-or-enchantment), `STACK_TARGETS`, `COMMANDER_REPLACEMENT`
  (library path), `TOKEN_CEASE`, `PROTECTION_WARD`, `SHUFFLE_LIBRARY` (effect-driven).
- **PARTIAL:** `TYPE_LINE_QUERY` (artifact/enchantment predicates), `ZONE_MOVE`, `PRIORITY`,
  `COMMANDER_REPLACEMENT` (destroy/exile path exists).
- **EXISTS:** instant timing, mana payment, stack, library arrays for both seats, graveyard.

### Required tests

- Target an artifact creature ⇒ shuffled into its owner's library; leave triggers fire.
- Target an enchantment (Aura) ⇒ the Aura detaches, enchanted creature stays, Aura in owner's
  library.
- Target an artifact land or artifact enchantment ⇒ legal.
- Target a plain creature/land/planeswalker ⇒ rejected by targeting.
- Target controlled by an opponent but owned by the caster ⇒ goes to the caster's library.
- Target a token artifact/enchantment ⇒ ceases to exist; no card added to any library.
- Target leaves the battlefield in response ⇒ fizzle.
- Target loses its types in response ⇒ fizzle.
- Target is a commander ⇒ command-zone replacement offered.
- Protection from green blocks targeting; ward triggers.
- The owner's shuffle triggers "whenever you shuffle" abilities.
- The card's position in the library is randomized (not top).
- Both seats can target across the table and update the correct owner's library.
