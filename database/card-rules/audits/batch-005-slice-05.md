# Batch 005 — slice 05 (rows 441–450)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 441–450 (1-based, header excluded).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog (including line breaks).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/*` and the tabletop state in
`resources/js/pages/Tables/Show.tsx`. Primitive IDs that also appear in the sibling slice
audits keep the same name (`CONTINUOUS_LAYERS`, `DAMAGE_MARKED`, `SBA_ENGINE`,
`TARGET_SELECTOR`, `TRIGGER_ENGINE`, `ATTACH_AURA`, `COST_MODIFIER_PIPELINE`,
`LAND_SEARCH`, `MANA_CHOICE_OUTPUT`, `TYPES_COUNT`, `TYPES_CHANGE`, `COUNTER_TYPED`).

Batch 5, slice 5 = rows 441–450:

| Row | Name |
| --- | --- |
| 441 | Armed Response |
| 442 | Fire Covenant |
| 443 | Winota, Joiner of Forces |
| 444 | Gran-Gran |
| 445 | Nature's Rhythm |
| 446 | Nomadic Elf |
| 447 | King Tiro of Meletis |
| 448 | Spearbreaker Behemoth |
| 449 | Ensoul Artifact |
| 450 | Skred |

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `VARIABLE_X` | Choose and announce X, pay X as generic mana, reuse the same X in the effect; X=0 legal where printed | MISSING | `parseManaCostDetailed` only records `hasX` and drops the X symbol. `canPayMana` treats X as 0, so X is never chosen or priced. |
| `ADDITIONAL_COST_LIFE` | Pay X life as an additional cost during casting, with a life-total limit; paid even if the spell is countered | MISSING | No additional-cost pipeline; `lose_life` is an effect, not a cost. |
| `DIVIDED_DAMAGE` | Choose any number of distinct creature targets, divide a fixed total damage with at least 1 per target, lock the division at cast, and skip only the illegal targets at resolution | MISSING | `getTargetingSpec` supports one target and a fixed numeric amount only. |
| `DYNAMIC_AMOUNT` | Effect/damage amount computed from a board census at resolution (Equipment you control, snow permanents you control) | MISSING | `ParsedCardEffect.damage` and `TargetingSpec.amount` are static numbers parsed from the text. |
| `TARGET_SELECTOR` | General target selection and legality for creatures, artifacts, attacking creatures and power-threshold creatures, shared by the human UI and bot | PARTIAL | `TargetingSpec` only models destroy/exile/bounce/damage on permanents for spells; no filters, no attacking state, no power threshold. |
| `ATTACKING_STATE` | Per-creature attacking status for every seat, from declare attackers through end of combat; includes "put onto the battlefield attacking" and remove-from-combat | MISSING | The human seat keeps a `attackingUids` list for its own attackers only; the bot seat resolves attacks abstractly as damage events and has no individual attacking permanents. |
| `DAMAGE_MARKED` | Marked damage on permanents, lethal-damage SBA, end-of-turn damage clearing, and interaction with indestructible/deathtouch/prevention | MISSING | Damage is applied directly to life in `applyEffectsBatch`; one page path uses `counters` as if it were damage. No marked-damage state. |
| `INDESTRUCTIBLE` | Replacement "if this permanent would be destroyed, instead it isn't"; static keyword and granted instances; sacrifice, exile and toughness ≤ 0 are not destruction | MISSING | `cardHasKeyword` recognizes the word "Indestructible", but every destroy path (`handleTarget*`, `sendFromBattlefield`, `defendAgainst`) destroys unconditionally. |
| `GRANT_KEYWORD_TEMP` | Grant a keyword/ability until end of turn with object identity, stacking, cleanup expiry and layer-aware loss of abilities | MISSING | No temporary keyword grants; keywords are read from the printed card only. |
| `CONTINUOUS_LAYERS` | Continuous-effect engine with layers (4 type, 6 ability, 7b base P/T setting, 7c P/T modification), timestamps, dependencies and duration | MISSING | P/T is computed inline as `printed + scalar counters`; type lines are static catalog strings. |
| `TYPES_CHANGE` | Continuous type/subtype change, including "in addition to its other types" and losing a type for Aura legality | MISSING | Type line is immutable card data. |
| `ATTACH_AURA` | Aura attachment tracking for any controller, "enchanted" predicate, enchant restriction, state-based unattach, and Aura leaving/dying | MISSING | Only an equipment map (`equippedMap`) exists; no Aura casting or attachment. |
| `SBA_ENGINE` | State-based actions: toughness ≤ 0, lethal marked damage, legend rule, Aura legality, counter annihilation | MISSING | No SBA pass. |
| `CONTROL_HISTORY` | Track which player has controlled each permanent continuously since their most recent turn began, for attack legality of permanents that become creatures and for `{T}` costs | MISSING | `summoningSick` is stored only at entry for creatures; non-creatures that later become creatures have no control-since-turn state. |
| `BECOMES_TAPPED_TRIGGER` | Detect each untapped→tapped transition (attack tap, activation cost, crew, convoke, effect), once per transition, and not when a permanent enters tapped | MISSING | Tapping is a boolean mutation in the page/bot; no event. |
| `DISCARD_CHOICE` | Draw-then-discard ("loot") with the affected player choosing the card; usable by both seats; empty-library and empty-hand handling | MISSING | Only the end-of-turn hand-size cleanup discards, and it auto-picks; no chosen discard effect. |
| `GRAVEYARD_SUBTYPE_COUNT` | Continuously count cards with a given subtype in a specific player's graveyard (Lesson), across all owners and front faces | MISSING | No graveyard census; the graveyard is a flat `CardInstance[]`. |
| `COST_MODIFIER_PIPELINE` | Stackable cost increases/reductions with player ordering, generic-vs-colored application, floor at `{0}`, and interaction with X/additional/alternative costs | PARTIAL | `applyGoreclawCostReduction` / `applyGreatestPowerCostReduction` are standalone, unconditional and single-purpose. |
| `COST_REDUCTION_CONDITIONAL` | Static "as long as" cost reduction, source on battlefield, condition reevaluated when the total cost is determined, stacking per source, noncreature-spell filter | MISSING | No conditional static cost modifier. |
| `LOOK_TOP_N` | Look privately at the top N cards, optionally select one matching a filter, and put the rest on the bottom in a random order; partial libraries and repeated look triggers | MISSING | Scry/surveil exist, but "look at top N" as a private partition and bottom-random placement does not. |
| `PUT_ATTACKING` | Put a card/permanent onto the battlefield tapped and attacking during the declare-attackers step, choose its defender, and mark it as attacking without it "attacking" | MISSING | Only `attackingUids` for already-controlled creatures; no entry-while-attacking path. |
| `ATTACK_TRIGGER` | "Whenever a [filter] creature you control attacks" event per qualifying attacker, with a board snapshot and source-independent resolution | PARTIAL | `recursion-power` has a single Goreclaw helper; `xenagos` has a beginning-of-combat helper. No general per-attacker dispatch. |
| `TRIGGER_ENGINE` | Triggered abilities on the stack with APNAP ordering, intervening-if, target requirement at trigger time, doubling/removal and last-known information | MISSING | Only one-off trigger helpers and `parsePhaseTriggers` display parsing. |
| `COMMANDER_PAIR` | Named commander pairing ("you may have this as your commander alongside <name>"), multiple commanders, deck validation, per-commander tax/damage/command-zone state, union color identity | MISSING | Both seats assume one commander: `commanderUids` is a set but `OpponentState` has one `commanderKey`, and deck/commander identity is single-card. |
| `MULTIPLAYER_SEARCH` | One trigger makes the controller and a targeted opponent each search their own library for a basic land, put it onto the battlefield tapped under that player's control, then shuffle that player's library; per-player bot search; fizzle when the target is gone | MISSING | `land-search.ts` resolves one player's library with a fixed spec; no opponent/bot search and no targeted-player trigger. |
| `LAND_SEARCH` | Search a library for a basic land, put it onto the battlefield tapped, then shuffle; "may fail to find" supported | PARTIAL | `cardRules/land-search.ts` handles one controller's library for two named cards. Basic-land detection (including snow basics) is reusable. |
| `SNOW_SUPERTYPE` | Parse and count permanents with the Snow supertype under a given controller | MISSING | No supertype parsing; one land-search test mentions `Basic Snow Land`, but no snow census. |
| `MANA_ABILITY_MANA_COST` | Repeatable activated mana ability whose cost is mana (no `{T}`), with a chosen color output and priority/summoning-sickness rules | MISSING | Fixed/filtered/chosen mana modules assume tapping; non-mana activated abilities have no engine at all. |
| `MANA_CHOICE_OUTPUT` | A mana ability that produces one chosen color, with the choice made by the activating player | PARTIAL | `chosen-mana.ts` handles "add one mana of any color" for three named cards, but only via a tap activation; `getTapAbilityMana` keeps the first option for "or". |
| `CAST_FROM_GRAVEYARD_ALT` | Permission plus alternative cost to cast a card from the graveyard, preserving timing restrictions, X and optional additional costs | MISSING | No graveyard casting; `moveCard` only moves zones manually. |
| `SELF_EXILE_RESOLUTION` | "Then exile this spell" self-replacement on resolution (countered spells still go to the graveyard) | MISSING | Spells always go to the graveyard in `resolveTopOfStack`. |
| `TAP_CREATURE_COST_REDUCTION` | Optional additional cost: tap one untapped creature you control, reducing generic mana by its current power; excess reduction wasted; no summoning-sickness restriction | MISSING | No optional additional costs and no power-scaled cost reduction. |
| `SUBTYPE_QUERY` | Robust type/subtype/supertype parsing across zones and card faces (Human, non-Human, Lesson, Equipment, Snow, changeling) | PARTIAL | Ad-hoc `.includes('creature')` / regex checks; no shared parser and no changeling handling. |
| `COUNTER_TYPED` | Per-permanent counters stored by kind (+1/+1, −1/−1, loyalty, etc.) with P/T derivation | PARTIAL | One scalar `counters: number` is used as +1/+1 or loyalty; no kind. Relevant to power-threshold checks and animated artifacts. |
| `PT_BASE_SET` | Layer 7b base power/toughness setting ("base power and toughness 5/5"), with counters and later modifiers applied afterwards | MISSING | No layer pipeline; `getEffectiveCreaturePower` adds a scalar counter to printed power. |
| `TYPES_COUNT` | Count permanents by type/subtype/supertype and controller, including changed types | PARTIAL | Name/subtype string checks exist in mana modules; no general battlefield census. |

---

## 441. Armed Response

- **scryfall_id:** `7029fac9-ef8a-499f-aa42-c145b6b528ae`
- **Catalog:** `{2}{W}`, MV 3, Instant, colors `W`, identity `W`, common, 5DN.
- **Oracle text (verbatim):**

```text
Armed Response deals damage to target attacking creature equal to the number of Equipment you control.
```

### Required behavior

1. **Casting and timing.**
   - It is an instant: it can be cast any time its controller has priority, including during an
     opponent's turn and during combat.
   - It requires a legal target on announcement. There is no legal target when no creature is
     attacking, so the spell cannot be cast then; the human UI must disable it and the bot must not
     choose it.

2. **Target: "target attacking creature".**
   - "Attacking creature" is a current combat status, not a card property. The target must be a
     creature that is currently attacking, controlled by any player, and attacking any player,
     planeswalker or battle. Any number of attackers is not involved: exactly one target.
   - The status persists from the declare-attackers step through the end of the combat phase
     (including the declare-blockers, combat-damage and end-of-combat steps), so the spell is still
     legal after combat damage. It becomes illegal if the creature leaves the battlefield, stops
     being a creature, leaves combat, or if the combat phase ends before resolution.
   - If the target is illegal on resolution, the whole spell is removed from the stack and does
     nothing (no damage, no partial effect).
   - Targeting restrictions apply: shroud (no one may target), hexproof (opponents of the
     creature's controller may not target), protection from white (the spell is white), "can't be
     targeted by spells/abilities", and player/controller-relative effects. The engine has an
     equipment-targeting legality helper but no general spell-target legality for these.

3. **Damage amount: number of Equipment you control.**
   - "You" is the spell's controller at resolution, not the caster at announcement if control of the
     spell changed.
   - Count every permanent on the battlefield with the **Equipment** subtype controlled by that
     player, whether attached or unattached, including Equipment tokens and permanents that are
     Equipment plus another type (for example an animated Equipment artifact creature). Phased-out
     permanents are treated as nonexistent and do not count.
   - The count is taken at resolution, not at casting. Equipment that enters or leaves between
     casting and resolution changes the amount. If the count is 0, the spell still resolves and
     deals 0 damage.
   - The amount is not "attached Equipment" and is not limited to Equipment attached to the target.

4. **Resolution: damage to one creature.**
   - Deal that much damage to the target creature. Damage is marked on the creature and interacts
     with existing marked damage; if total marked damage is at least its toughness, the creature is
     destroyed as a state-based action unless it is indestructible.
   - Indestructible prevents destruction but does not prevent the damage from being marked.
     Deathtouch does not apply (the spell has no deathtouch), but other effects that modify damage
     (prevention, replacement, "damage can't be prevented", source-based bonuses) must be honored.
   - If the creature is a token, the damage and destruction rules are the same; a destroyed token
     ceases to exist.

5. **Choices.**
   - The controller chooses the single target. There is no X and no division.
   - The human must see which creatures are attacking (including opponents' attackers) and which
     are legal. The bot must evaluate the expected damage from its own Equipment count and choose a
     target whose destruction is worth the card, without ever targeting a non-attacker.

### Human and bot requirements

- Human: surface legal attacking creatures on every seat; show the live Equipment count in the
  spell preview; apply damage to marked damage, not directly to life; honor indestructible.
- Bot: attack-state-aware targeting and a policy that values the actual current Equipment count;
  the same damage resolver as the human path. The current bot combat abstraction produces damage
  events without individual attackers, so the bot cannot currently be targeted by this spell and
  cannot itself use it correctly.

### Edge cases

- Casting with zero Equipment is legal and deals 0; it still targets and resolves.
- Equipment that is attached to a creature controlled by another player still counts if the
  spell's controller controls the Equipment.
- An Equipment that is also a creature (for example via Ensoul Artifact) counts once.
- If the target stops attacking (effect ends combat, creature is removed from combat) the spell
  fizzles even if it is still on the battlefield.
- If the target is a creature with protection from white, it cannot be targeted; if it gains
  protection after being targeted, the spell fizzles on resolution.
- A Vehicle that is not a creature cannot be targeted; a crewed Vehicle that is attacking can.
- If the Equipment count changes because an Equipment is destroyed in response, use the count at
  resolution.

### Parser hazard

`getTargetingSpec` returns `null` for this wording: the damage regex requires a numeric or word
quantity before "damage", and the text has "damage ... equal to the number of Equipment". It also
has no attacking-creature filter. `parseCardEffects` likewise emits no damage effect. The result
today is a spell that can be cast for `{2}{W}` and silently does nothing. Dedicated handling is
required; do not extend the generic numeric regex to guess this amount.

### Primitives

- **MISSING:** `DYNAMIC_AMOUNT`, `ATTACKING_STATE`, `DAMAGE_MARKED`, `INDESTRUCTIBLE`,
  `TARGET_SELECTOR` (attacking-creature legality), `SBA_ENGINE`.
- **PARTIAL:** `TYPES_COUNT` (Equipment census by controller), `SUBTYPE_QUERY` (Equipment subtype).
- **EXISTS:** `isEquipment`/`isEquipmentCard`; mana payment; stack and graveyard movement.

### Required tests

- No attackers ⇒ cannot cast.
- Target an attacking creature on each seat; damage equals the controller's Equipment count.
- Count includes unattached and attached Equipment and an animated Equipment, excludes phased-out.
- Count is re-evaluated at resolution after an Equipment is destroyed in response.
- Target leaves combat/leaves play ⇒ fizzle, no damage.
- Indestructible target takes marked damage but is not destroyed.
- Zero Equipment ⇒ 0 damage, still resolves.

---

## 442. Fire Covenant

- **scryfall_id:** `1a13437b-e0c7-4ca9-a0e2-b8cb1b5813ec`
- **Catalog:** `{1}{B}{R}`, MV 3, Instant, colors `B,R`, identity `B,R`, uncommon, ECC.
- **Oracle text (verbatim):**

```text
As an additional cost to cast this spell, pay X life.
Fire Covenant deals X damage divided as you choose among any number of target creatures.
```

### Required behavior

1. **Cast-time choice of X.**
   - X is chosen as part of casting, before targets and before costs are paid. X may be 0; there is
     no printed upper bound except the player's ability to pay life.
   - The same X is used for the additional life cost and the damage. There is no separate value.
   - X must be captured on the stack object so that resolution uses the chosen value even if the
     player's life total changes later.

2. **Additional cost: pay X life.**
   - This is an additional cost, not damage and not a life-loss effect. It is paid during casting;
     if the spell is countered or fizzles, the life is still paid.
   - A player cannot pay more life than their life total. If X is greater than the current life
     total, the cast is illegal. If X equals the life total, the player pays down to 0 and loses as
     a state-based action (before the spell resolves, unless losing is prevented), so the normal
     human UI should warn and the bot must not choose it. Paying life does not trigger "lose life"
     or "damage" triggers.
   - The cost can be paid with X=0 (pay 0 life) and the spell can still be cast.

3. **Targets: "any number of target creatures".**
   - Choose any number of distinct creatures on the battlefield, controlled by any players,
     including the caster's own creatures. "Any number" includes zero; with X=0 the only legal
     choice is zero targets, because each target must be assigned at least 1 damage.
   - With X greater than 0, the caster chooses the target set and the damage division at cast time.
     Each chosen target must receive at least 1, and the full X is divided among the chosen
     targets; therefore the number of targets cannot exceed X. There is no requirement to use all X
     across a minimum number of targets; for example X=5 with two targets can be 1 and 4, and X=5
     with one target deals 5.
   - The division is locked at casting. If some targets become illegal before resolution, the
     division is not redistributed; damage assigned to illegal targets is simply not dealt, and the
     remaining legal targets still receive their assigned amounts. If all targets are illegal, the
     spell fizzles and deals no damage.
   - Targeting legality is checked again on resolution. A target that left the battlefield or
     stopped being a creature is illegal. Protection from black and/or red (the spell has both
     colors), shroud, hexproof relative to the caster, and "can't be targeted" effects all apply.

4. **Resolution: divided damage.**
   - Deal each target its assigned amount. Damage is dealt simultaneously as one event from the
     spell. Marked damage accumulates; a creature with lethal damage is destroyed as an SBA unless
     indestructible. Prevention/replacement effects apply per target; damage assigned to a target
     whose damage is prevented is not reassigned.
   - Damage is not combat damage and does not involve the spell's controller's creatures; deathtouch
     and lifelink of a creature are irrelevant unless another effect grants them to the spell.

5. **Human and bot choices.**
   - Human: prompt for X (bounded by current life total), then up to X creature targets across all
     seats, then a legal division with at least 1 per target; show the assigned numbers.
   - Bot: choose X based on the life it is willing to spend and the creatures it can remove; choose
     a target set and division that maximizes value; never exceed the life total; understand that
     paying X equal to its life total loses the game. Both seats must use the same X/division
     legality checker.

### Edge cases

- X=0 with zero targets: the spell resolves and does nothing (life paid: 0).
- X greater than 0 with zero targets: "any number" allows choosing zero, but no damage is dealt;
  the implementation must not crash or invent targets. Normal play chooses at least one target.
- If the caster's life total drops below X in response (for example due to another cost or effect),
  the cost was already paid at casting; the spell still uses the chosen X. If the caster had
  insufficient life at casting, the cast was illegal.
- If a target becomes illegal, the other targets receive exactly their assigned damage; no
  reallocation.
- If a target has protection from black or red, it cannot be targeted at all (the spell is both
  colors); if it gains protection after targeting, it becomes illegal at resolution.
- If a target is indestructible, damage is marked but the creature survives; if it later loses
  indestructible while lethal damage is marked, it is destroyed by the next SBA.
- If the spell is copied, the copy uses the same X (copies copy X) and its controller may choose
  new targets and a new division; no life is paid for the copy.
- Damage prevention, redirection and "damage can't be prevented" effects must be honored per
  target.

### Parser hazard

Today `parseManaCostDetailed` sees `{X}` and only sets `hasX`, so the spell is priced as
`{1}{B}{R}` with X=0. `parseCardEffects` does not parse "pay X life" and does not parse "deals X
damage" because the quantity is not numeric. `getTargetingSpec` returns `null`. The card can
therefore be cast with no targets and no effect. This is a wrong-behavior hazard; it needs a
dedicated cast pipeline, not a regex extension.

### Primitives

- **MISSING:** `VARIABLE_X`, `ADDITIONAL_COST_LIFE`, `DIVIDED_DAMAGE`, `TARGET_SELECTOR`
  (multi-target creatures plus assignment), `DAMAGE_MARKED`, `INDESTRUCTIBLE`, `SBA_ENGINE`.
- **EXISTS:** mana cost parsing/payment for the printed non-X part; stack and graveyard movement.

### Required tests

- X=0, no targets, no life paid, no effect.
- X=3, one target: 3 damage; two targets: legal divisions 1/2 or 2/1; three targets: 1/1/1.
- X=3 with four targets rejected; X=3 with a zero assignment rejected.
- Life payment is paid at cast and remains paid if the spell is countered.
- X greater than life total rejected; X equal to life total loses the game before resolution.
- One target removed in response: remaining targets get their exact assigned damage.
- All targets removed: fizzle, no damage.
- Protection, indestructible and damage prevention cases.

---

## 443. Winota, Joiner of Forces

- **scryfall_id:** `5dd13a6c-23d3-44ce-a628-cb1c19d777c4`
- **Catalog:** `{2}{R}{W}`, MV 4, Legendary Creature — Human Warrior, 4/4, colors `R,W`,
  identity `R,W`, mythic, IKO.
- **Oracle text (verbatim):**

```text
Whenever a non-Human creature you control attacks, look at the top six cards of your library. You may put a Human creature card from among them onto the battlefield tapped and attacking. It gains indestructible until end of turn. Put the rest of the cards on the bottom of your library in a random order.
```

### Required behavior

1. **Trigger event: "Whenever a non-Human creature you control attacks".**
   - This is an attack-declaration trigger, not a combat-damage trigger. It fires once for each
     creature that satisfies all of: it is a creature, its controller is Winota's controller, it is
     attacking, and it does **not** have the Human creature subtype.
   - The filter is evaluated when attackers are declared. A creature that gains or loses Human
     after declaration does not retroactively trigger or untrigger. "Non-Human" means the creature
     does not have the Human subtype; a creature with Changeling has every creature type, including
     Human, so it is Human and does not trigger. A creature that is a copy of a Human is Human.
   - If several non-Human creatures attack, the ability triggers once per attacker. All triggers
     go on the stack after attackers are declared; the controller orders their own simultaneous
     triggers, and each resolves separately, looking at the library at its own resolution.
   - Winota being on the battlefield at trigger time is required for the ability to trigger. Once
     the trigger is on the stack, it resolves even if Winota leaves the battlefield. If Winota
     changes controllers, the trigger remains controlled by the player who controlled Winota when
     it triggered.
   - "Attacks" includes attacking a planeswalker or battle; it is not restricted to attacking a
     player.

2. **Look at the top six.**
   - Look at the top six cards of the controller's library, or all of them if fewer than six
     remain; if the library is empty, look at nothing and continue.
   - This is "look", not "reveal": only the ability's controller sees the cards. The opponent sees
     nothing, and the human UI must not leak the looked-at cards when the controller is the bot.
   - The looked-at cards stay in the library (they are not drawn or exiled) until the ability
     finishes.

3. **Optional choice: put one Human creature card from among them onto the battlefield tapped and attacking.**
   - "You may" means the controller can decline. If they decline, no card is put onto the
     battlefield, and all looked-at cards go to the bottom.
   - If they accept, choose exactly one card among the looked-at cards that is both a creature card
     and has the Human subtype. "Card" excludes tokens. For a double-faced card, use its front
     face's characteristics in the library (a card with Human only on its back face is not a Human
     creature card; a modal double-faced card with a Human creature front face is). A Changeling
     card is all creature types, so it qualifies as Human.
   - Put it onto the battlefield under the ability controller's control, tapped and attacking. The
     controller chooses which opponent (or planeswalker/battle that opponent controls) it is
     attacking; it does not have to be the same defender as the triggering attacker. It is
     attacking but was never declared as an attacker, so abilities that trigger "whenever this
     creature attacks" or "whenever a creature attacks" do not trigger for it, and it is not
     subject to "can't attack" declaration restrictions (verify against CR 508.4). It can be
     blocked, deals and receives combat damage, and is tapped.
   - It has not been under its controller's control since the turn began, so it cannot activate
     `{T}` abilities, but it is already attacking and does not need to pay an attack cost.
   - It gains indestructible until end of turn. The grant is tied to that permanent object: if it
     leaves and later returns, the new object does not have indestructible. If it is already
     indestructible, the grant is redundant. It does not prevent sacrifice, exile or toughness ≤ 0.
   - The card leaves the library, so it is no longer among "the rest".
   - If the chosen card is legendary and its controller already controls another copy, the legend
     rule applies as a state-based action after the ability resolves; indestructible does not stop
     the legend rule. If the card has enters-the-battlefield triggers, they trigger; if it has
     "enters tapped" or "enters with counters" effects, apply them.

4. **Rest to the bottom in a random order.**
   - All looked-at cards not put onto the battlefield go to the bottom of the library in a random
     order. If no card was put, all looked-at cards go to the bottom, randomized.
   - "Random order" means the final bottom stack order is uniformly random; it is not a free
     reorder by the player. If fewer than six cards were looked at, all of them are affected.
   - The rest go to the bottom after the chosen card is removed; if the library had other cards
     below the looked-at window, those cards stay above the bottomed cards.

5. **Human and bot.**
   - Human: see the six looked-at cards, choose a legal Human creature card or decline, choose the
     defender for the put creature, and see the rest go to the bottom randomly.
   - Bot: same library state and legality; it must evaluate the Human creatures, choose one (or
     decline) using a policy, choose a defender, and not leak hidden information. Both seats must
     use the same subtype filter and random-bottom routine.

### Edge cases

- Multiple non-Human attackers: multiple triggers; each looks at the current top six after the
  previous trigger's cards have been put on the bottom, so later triggers can see different cards.
- Winota attacks as a Human, so she does not trigger her own ability. A non-Human copy of Winota
  (if it loses Human) could.
- A Changeling creature is Human for the trigger filter and can be put by the ability if it is a
  creature card.
- Put creature is tapped and attacking but not declared; it does not trigger "whenever attacks"
  abilities, but it does count as an attacking creature for effects and can be blocked.
- If the chosen Human is legendary and a copy is already controlled, legend rule applies
  immediately as an SBA; the indestructible grant does not save it from the legend rule.
- If the library has fewer than six cards, look at all; if it has none, do nothing.
- If the ability is copied, the copy looks at the current top six separately; each copy can put a
  Human and bottom the rest.
- If a card put onto the battlefield is a Human with an enters trigger that draws/causes a shuffle,
  the remaining looked-at cards still go to the bottom of the library as instructed by Winota's
  ability (resolve the ability's instructions in order; the shuffle from another effect may change
  the library but not the set of looked-at cards).
- If Winota leaves the battlefield after triggering, the trigger still resolves.

### Parser hazard

No generic parser recognizes this ability: it is not an "at the beginning of" phase trigger, and
the word "look" is not handled. The card would be a vanilla 4/4 today. Any implementation must
also avoid the generic `parseCardEffects` path picking up unrelated words; this text has no
draw/damage/tutor patterns, so there is no false positive, but there is also no behavior.

### Primitives

- **MISSING:** `TRIGGER_ENGINE` (attack trigger, per-attacker, stack ordering), `ATTACK_TRIGGER`
  (non-Human filter), `LOOK_TOP_N`, `PUT_ATTACKING`, `GRANT_KEYWORD_TEMP` (indestructible until
  end of turn), `ATTACKING_STATE` (for the put creature), `SBA_ENGINE` (legend rule),
  `SUBTYPE_QUERY` (Human/non-Human, including Changeling), `TYPES_CHANGE` not needed.
- **PARTIAL:** `TARGET_SELECTOR` (choosing the defender), `COUNTER_TYPED` not needed.
- **EXISTS:** mana cost/payment; card subtype string data; `recursion-power` attack-trigger helper
  as a design pattern only.

### Required tests

- One non-Human attacker triggers once; a Human attacker does not; Winota herself does not.
- Three non-Human attackers produce three separate triggers and three separate look windows.
- Look at six; decline ⇒ all six bottom-random; choose ⇒ one Human creature card enters tapped and
  attacking, the other five bottom-random.
- Non-Human creature card, noncreature Human card, Human land, artifact, and token are not legal
  choices; Changeling creature card is legal.
- Put creature gains indestructible; destroying it fails that turn; it loses the grant at cleanup
  or on zone change.
- Defender choice for the put creature is independent of the triggering attacker.
- Hidden information is not leaked when the bot looks.
- Legend rule with an existing copy; ETB triggers of the put creature still happen.

---

## 444. Gran-Gran

- **scryfall_id:** `fa434b41-e5f7-4989-865a-95db67b05cb1`
- **Catalog:** `{U}`, MV 1, Legendary Creature — Human Peasant Ally, 1/2, colors `U`,
  identity `U`, uncommon, TLA.
- **Oracle text (verbatim):**

```text
Whenever Gran-Gran becomes tapped, draw a card, then discard a card.
Noncreature spells you cast cost {1} less to cast as long as there are three or more Lesson cards in your graveyard.
```

### Required behavior

1. **Trigger: "Whenever Gran-Gran becomes tapped".**
   - This is a tap-event trigger, not an activated ability. It fires exactly once each time
     Gran-Gran transitions from untapped to tapped, regardless of the cause: being declared as an
     attacker (the turn-based tap), paying a `{T}` cost of another ability, crew/convoke/improvise
     or another tap-as-a-cost, an opponent's tap effect, or "tap all creatures" if it was untapped.
   - It does not fire if Gran-Gran is already tapped and an effect tries to tap it again. It does
     not fire when Gran-Gran enters the battlefield tapped: entering tapped is not a
     becomes-tapped event. It fires again after Gran-Gran untaps and is tapped a second time.
   - The trigger goes on the stack after the tap event. It resolves even if Gran-Gran leaves the
     battlefield in response. Multiple tap events in one turn produce multiple triggers.
   - If Gran-Gran is tapped as part of declaring attackers, the trigger is put on the stack after
     attackers are declared, and it resolves during combat unless something removes it.

2. **Effect: draw a card, then discard a card.**
   - Resolve in order: draw one card, then the controller chooses and discards one card from their
     hand. The discard is mandatory if the hand has at least one card after the draw; the player
     chooses which card. It can be the card just drawn.
   - If the draw is replaced or the library is empty, handle the empty-library rule (drawing from
     an empty library loses the game) and then discard as much as possible; if the hand is empty,
     no discard happens. "Discard a card" with an empty hand is simply not performed.
   - The draw and discard are one triggered ability; if the trigger is copied, perform the whole
     sequence again.

3. **Static ability: noncreature spells cost {1} less.**
   - This is a continuous static ability that functions only while Gran-Gran is on the battlefield
     under the player's control. It does not function from the command zone, graveyard, hand or
     exile, and it does not function while Gran-Gran is phased out.
   - It applies to noncreature spells that player casts. A creature spell does not qualify. An
     artifact creature is a creature spell and does not qualify. A noncreature artifact,
     enchantment, instant, sorcery, planeswalker or battle spell qualifies. For a modal
     double-faced card, use the face being cast; for a split card, use the combined
     characteristics to determine whether it is a creature spell.
   - The condition "as long as there are three or more Lesson cards in your graveyard" is a
     continuous condition reevaluated when the spell's total cost is determined. Count cards with
     the Lesson subtype in that player's graveyard; count all owners' cards that are in that
     graveyard, and count front-face characteristics for double-faced cards in the graveyard. A
     card being cast has already left the graveyard and is on the stack, so it does not count
     itself; a Lesson discarded as part of paying a cost is not yet in the graveyard when the total
     cost is determined.
   - The reduction is exactly `{1}` generic, applied to the generic portion of the total cost. It
     never reduces colored, hybrid or Phyrexian mana, and the generic portion floors at 0. It
     applies to additional costs (including commander tax) to the extent they are generic. It
     applies after X is chosen, so it can reduce the generic `{X}` portion of an X spell.
   - Multiple Gran-Grans (possible via copies or control changes; the legend rule normally leaves
     one) each contribute their own `{1}` reduction. All applicable reductions are combined by the
     shared cost pipeline; the player may order their own applicable cost-modifying effects. The
     reduction is not optional while the condition is true.
   - The ability is not a mana ability and does not produce mana; it modifies the cost of spells
     the player casts, not activated abilities and not spells cast by other players.

4. **Choices and both seats.**
   - Human: choose the discard card after the draw; see the reduction in the cost preview and the
     Lesson count; understand that tapping Gran-Gran for any reason (including attacking) triggers
     the loot.
   - Bot: use the same tap-event dispatch, draw/discard policy choosing the least useful card,
     evaluate the Lesson count for its own cast planning, and apply the reduction through the shared
     cost pipeline. The bot must not get the draw without the discard.

### Edge cases

- Gran-Gran enters tapped ⇒ no trigger. It untaps and is tapped later ⇒ one trigger.
- An effect taps Gran-Gran while it is already tapped ⇒ no trigger.
- Tapping Gran-Gran to attack triggers the loot in the declare-attackers step; it can be responded
  to before combat damage.
- If Gran-Gran is tapped and destroyed in response to its own trigger, the trigger still resolves.
- If the draw causes the library to be empty, the player loses the game as the draw is attempted;
  the discard is irrelevant.
- If the hand is empty after a replaced draw, discard nothing.
- If there are exactly two Lesson cards at cost determination, no reduction; if a third Lesson is
  put into the graveyard later in the turn, later spells get the reduction.
- The reduction does not apply to a noncreature spell cast by another player, even if Gran-Gran is
  on the battlefield.
- Casting a noncreature spell from the graveyard (if another effect allows it) still gets the
  reduction if the condition is true and the spell is noncreature; the spell has already moved to
  the stack.
- If Gran-Gran leaves the battlefield in response to a spell being cast but before the total cost
  is determined, the reduction is gone; if the cost was already determined, the spell keeps the
  reduced cost.

### Parser hazard

`parseCardEffects` matches "draw a card, then discard a card" as an unconditional `draw 1`, and
`castSpell` runs `parseCardEffects` on every permanent as if it were an enters-the-battlefield
effect. Gran-Gran is a creature, so the current generic path would make it draw a card when it
enters the battlefield, which is wrong: the draw is a becomes-tapped trigger and the discard is
missing. Any implementation must exclude Gran-Gran from the generic ETB parser or add a dedicated
card rule. `parsePhaseTriggers` does not handle "becomes tapped".

### Primitives

- **MISSING:** `BECOMES_TAPPED_TRIGGER`, `DISCARD_CHOICE` (loot), `GRAVEYARD_SUBTYPE_COUNT`,
  `COST_REDUCTION_CONDITIONAL`, `COST_MODIFIER_PIPELINE` (conditional static instance),
  `SUBTYPE_QUERY` (Lesson), `TRIGGER_ENGINE`.
- **PARTIAL:** `COST_MODIFIER_PIPELINE` (only unconditional standalone reducers exist).
- **EXISTS:** draw effect; generic cost parsing/payment; `cardHasKeyword`; mana pool.

### Required tests

- Tap by attack, tap by an effect, tap by a cost: each triggers exactly once.
- Entering tapped does not trigger; tapping an already-tapped Gran-Gran does not trigger;
  untap-then-tap triggers again.
- Trigger survives Gran-Gran leaving/dying in response.
- Draw then discard: the player chooses; hand empty after a replaced draw ⇒ no discard; empty
  library ⇒ loss.
- Lesson count 0/1/2 ⇒ no reduction; 3+ ⇒ `{1}` generic reduction; 4+ still only `{1}` per
  Gran-Gran.
- Reduction applies to noncreature spells and not creature spells; not to another player's spells;
  floors at 0; applies to X and additional generic costs.
- Multiple Gran-Grans stack.
- The spell being cast is not counted as a Lesson in the graveyard.

---

## 445. Nature's Rhythm

- **scryfall_id:** `1397d904-c51d-451e-8505-7f3118acc1f6`
- **Catalog:** `{X}{G}{G}`, MV 2, Sorcery, colors `G`, identity `G`, rare, TDM, keyword
  `Harmonize`.
- **Oracle text (verbatim):**

```text
Search your library for a creature card with mana value X or less, put it onto the battlefield, then shuffle.
Harmonize {X}{G}{G}{G}{G} (You may cast this card from your graveyard for its harmonize cost. You may tap a creature you control to reduce that cost by an amount of generic mana equal to its power. Then exile this spell.)
```

### Required behavior

1. **Normal cast from hand.**
   - Choose X as part of casting. X is generic and may be 0. Pay `{X}{G}{G}`; the same X is the
     search bound.
   - Sorcery timing: cast only during the controller's main phase with an empty stack, and only on
     the controller's own turn, unless another effect allows otherwise. This timing restriction
     also applies when casting from the graveyard via harmonize.
   - It can be countered; if countered, it goes to the graveyard as normal and no search happens.

2. **Search with a mana-value bound.**
   - Search the controller's library for a creature card with mana value X or less. The search is
     optional to find: the player may fail to find even if a legal card exists. "Creature card"
     means a card with the creature type in the library (front face for double-faced cards; use
     the card's current mana value as defined for the library: X counts as 0, split cards use the
     combined mana value, modal double-faced cards use the front face).
   - Put the found card onto the battlefield under the controller's control, not tapped, then
     shuffle the library. If no card is found, still shuffle. If the library is empty, search does
     nothing and shuffle does nothing.
   - The creature enters the battlefield: enters triggers apply, it is not cast, it gets summoning
     sickness unless it has haste, and the legend rule applies if it is legendary and a copy is
     already controlled.
   - The card's mana value is checked at search time; if no card qualifies, the search can find
     nothing.

3. **Harmonize alternative cast from the graveyard.**
   - Harmonize is a keyword ability that grants permission to cast this card from the graveyard
     for its harmonize cost `{X}{G}{G}{G}{G}`. It does not allow casting from any other zone and
     does not change the sorcery timing restriction.
   - Choose X for the harmonize cost. The same X is used for the search bound (the card has only
     one X in the effect). Pay the colored `{G}{G}{G}{G}` plus the generic `{X}` after applying
     the optional tap reduction.
   - The card is moved from the graveyard to the stack as part of casting; it is a spell, can be
     targeted by counterspells, and its controller can be changed by effects.

4. **Optional tap-creature reduction.**
   - When casting for harmonize, the player may tap one untapped creature they control to reduce
     the harmonize cost by generic mana equal to that creature's current power. The choice is made
     as part of casting, before the cost is paid; it is an optional additional cost.
   - "A creature" means exactly one; the player cannot tap multiple creatures for this card. The
     creature must be untapped and controlled by the caster at the time of the choice. It may be
     summoning sick; this is not a `{T}` ability, so summoning sickness does not restrict it. A
     creature that is already tapped cannot be tapped for the cost.
   - Use current power, including counters and continuous effects; power 0 gives a 0 reduction but
     is a legal choice (wasteful). Negative power is treated as 0 for reduction.
   - The reduction applies only to generic mana. If power exceeds the generic portion (X), the excess
     is wasted; it never reduces the four green symbols. If other cost reducers apply (for example
     Gran-Gran), combine all reductions in the shared cost pipeline with a floor of `{0}` and let
     the caster order their own modifiers.
   - The tap happens as a cost, so it cannot be responded to and the creature is tapped even if the
     spell is later countered.

5. **Resolution and exile.**
   - Resolution performs the search/put/shuffle, then exiles this spell instead of putting it into
     its owner's graveyard ("Then exile this spell"). The exile is part of resolution, not a
     replacement that applies if the spell is countered: a countered Nature's Rhythm goes to the
     graveyard, not exile.
   - If the spell is copied, the copy also performs the search and is exiled (a copy ceases to
     exist when it leaves the stack); the original's controller and the copy's controller each
     search their own library? Copies of a spell are controlled by the copy's controller, so the
     copy's controller searches their own library and puts the creature under their control. Verify
     copy semantics; the copy is not "cast", so it does not pay costs or use harmonize.
   - If the spell leaves the stack without resolving, it goes to the zone the effect sends it to;
     the self-exile instruction does not apply.

6. **Human and bot.**
   - Human: choose X, choose cast mode (hand vs harmonize if in graveyard), choose whether to tap a
     creature and which one, see the reduction preview, search and choose a legal creature or fail
     to find, then shuffle and observe the exile.
   - Bot: choose X and harmonize/regular mode, evaluate whether tapping a creature is worth the
     generic reduction, search its library with the mana-value filter, put the creature onto the
     battlefield, shuffle, and exile the spell. The bot must not treat X as 0 and must not use the
     generic unfiltered tutor modal that allows putting an arbitrary card into hand.

### Edge cases

- X=0 can find a creature card with mana value 0; if none, fail to find; shuffle.
- Mana value uses the card's mana value, not its current cost; `{X}` in a library card's cost is 0.
- Split cards use the combined mana value; modal double-faced cards use only the front face; a
  transforming double-faced card uses its front face in the library.
- The search may fail to find even when a legal card exists; still shuffle.
- If the found creature is a legendary copy already controlled, the legend rule applies after it
  enters.
- Tapping a creature with power greater than X wastes the excess; the four green pips are never
  reduced.
- Tapping a summoning-sick creature is allowed (not a `{T}` ability); tapping an already-tapped
  creature is not.
- If the cast is countered after harmonize, the card goes to the graveyard, not exile, and can be
  harmonized again later when legal.
- If the spell resolves, it is exiled, so it cannot be harmonized again.
- If the library is empty, the search finds nothing and the shuffle is a no-op.
- If an effect replaces the exile ("would be exiled, instead..."), apply the replacement; the
  effect is a self-exile instruction.

### Parser hazard

`parseManaCostDetailed` drops `{X}`, so the generic path would price this as `{G}{G}` with X=0.
`parseCardEffects` matches "search your library for a creature card..." and emits a generic
`tutor` (landOnly false, toBattlefieldTapped false), which opens the tutor modal with hand or
battlefield choices and ignores the mana-value bound and the "put onto the battlefield" wording.
That is wrong for this card. The harmonize ability is not parsed at all. Dedicated handling is
required.

### Primitives

- **MISSING:** `VARIABLE_X`, `CAST_FROM_GRAVEYARD_ALT`, `TAP_CREATURE_COST_REDUCTION`,
  `SELF_EXILE_RESOLUTION`, `COST_MODIFIER_PIPELINE` (combine reductions), `TARGET_SELECTOR` not
  needed (library search selector), `SUBTYPE_QUERY`/mana-value query, `TRIGGER_ENGINE` not needed.
- **PARTIAL:** `LAND_SEARCH` (search/put/shuffle helpers exist, but only land specs and one player),
  `COST_MODIFIER_PIPELINE`.
- **EXISTS:** mana cost parsing/payment, shuffle helper, library search UI, stack/graveyard moves,
  enters-the-battlefield creature handling.

### Required tests

- X=0 with no MV-0 creature ⇒ fail to find, shuffle; X=2 finds a MV-2 creature, enters untapped.
- MV filter rejects a creature with MV greater than X; split/MDFC/mana-value corner cases.
- Search may fail to find even with a legal card; shuffle always happens.
- Harmonize from graveyard: choose X, pay `{X}{G}{G}{G}{G}`, tap one creature to reduce generic by
  its power; excess wasted; colored pips unchanged; floor at 0; other reducers combine.
- Tapping a summoning-sick creature allowed; tapping an already-tapped creature rejected.
- Resolved harmonize spell is exiled; countered harmonize spell goes to the graveyard.
- Sorcery timing enforced for both cast modes.
- Copy behavior if copies are supported.

---

## 446. Nomadic Elf

- **scryfall_id:** `fc4a26f7-36df-4018-8dab-a1294c36b0f0`
- **Catalog:** `{1}{G}`, MV 2, Creature — Elf Nomad, 2/2, colors `G`, identity `G`, common, DDE.
- **Oracle text (verbatim):**

```text
{1}{G}: Add one mana of any color.
```

### Required behavior

1. **Mana ability with a mana cost, no tap symbol.**
   - This is an activated mana ability. Its cost is `{1}{G}`: one generic mana and one green mana.
     There is no `{T}` in the cost, so activating it does not tap Nomadic Elf and does not require
     it to be untapped.
   - It can be activated any time its controller has priority, including during an opponent's turn,
     while a spell or ability is on the stack, and as part of paying a cost. It is a mana ability:
     it does not use the stack and cannot be responded to.
   - It can be activated repeatedly as long as the player can pay `{1}{G}` each time. It is not
     restricted to once per turn. With exactly `{G}{G}`, the player can pay one green as the
     color requirement and the other green as generic, producing one mana of any color (a net
     loss of one mana, but it fixes colors).
   - Summoning sickness does not apply because there is no `{T}` cost. Nomadic Elf can use the
     ability on the turn it enters. Being tapped does not prevent activation.
   - The ability cannot be activated if the player cannot pay both the generic and the green
     requirement; the produced mana cannot pay for its own cost.

2. **Output: one mana of any color.**
   - The controller chooses one of the five colors (white, blue, black, red, green) on each
     activation. "Any color" excludes colorless; it does not produce `{C}`.
   - The produced mana is added to the controller's mana pool. It is not restricted by the
     commander's color identity; a green-identity deck may produce white, blue, black or red mana.
   - If an effect modifies mana production (for example, an effect that adds additional mana or
     changes the type), apply it to this activation like any other mana ability.

3. **Mana ability integration.**
   - The activation must be usable during the casting of a spell or the activation of another
     ability, and the produced mana must be usable immediately for that payment.
   - The human UI must offer the five color choices and show the cost; the bot must plan which
     color to produce for the spell it is casting, not just pick arbitrarily.
   - The engine's current mana-ability modules are tap-based or name-specific; none models a
     repeatable mana ability that costs mana and produces a chosen color.

### Edge cases

- Nomadic Elf is tapped, attacking, summoning sick, or has summoning sickness: the ability is
  still legal because it has no `{T}` cost.
- With one green and one colorless mana, pay `{1}` with the colorless and `{G}` with the green.
  With two green mana, pay one as the green requirement and one as generic.
- Producing a color that is not in the deck's identity is legal.
- The ability can be activated in response to nothing (mana abilities do not use the stack); it
  cannot be "responded to" but it can be activated during the process of casting.
- Multiple activations with a finite pool are finite because each activation consumes two mana and
  produces one; there is no infinite loop.
- If an effect says the player cannot activate abilities or cannot cast spells, respect that; if
  an effect says mana abilities can't be activated, respect that.
- If the mana pool is emptied at end of step/phase, unused produced mana is lost normally.

### Parser hazard

The generic parser does not recognize `{1}{G}: Add one mana of any color.` as a mana ability:
`getTapAbilityMana` only matches `{T}:`, and `findChosenManaSource` only knows three named cards.
The card would currently have no mana ability. The engine's `chosen-mana.ts` already models the
"any color" output and color choice, but its `activateChosenMana` takes only a tapped state and
has no mana cost, so it is a partial building block, not a fit.

### Primitives

- **MISSING:** `MANA_ABILITY_MANA_COST` (repeatable, non-tap, mana cost), mana-ability priority
  integration for a mana-cost activation.
- **PARTIAL:** `MANA_CHOICE_OUTPUT` (any-color choice exists for three tap-based cards),
  `ACTIVATION_COSTS_COMPOSITE` (mana + tap costs, but no non-tap mana ability).
- **EXISTS:** mana cost parsing/payment; mana pool; `chosen-mana.ts` any-color choice list;
  `canActivateTapAbility` for tap abilities (not applicable here).

### Required tests

- Activate on the turn it enters (no summoning sickness) and while tapped.
- Pay `{1}{G}`; produce each of the five colors; no colorless option.
- Cannot activate without the green or without the generic component.
- Repeat activations consume mana each time; no tap state change.
- Activation during a spell payment adds mana usable for that spell.
- Color identity does not restrict the produced color.
- Human and bot both see the same legal activation and color choice.

---

## 447. King Tiro of Meletis

- **scryfall_id:** `6c581263-d659-434c-8e61-92b23697730e`
- **Catalog:** `{G}{U}`, MV 2, Legendary Creature — Human Soldier, 1/3, colors `G,U`,
  identity `G,U`, rare, PUNK, keywords `Vigilance`, `Slayers of Agnomakhos`.
- **Oracle text (verbatim):**

```text
Slayers of Agnomakhos — You may have Tiro as your commander alongside Kynaios.
Vigilance
At the beginning of your end step, you and target opponent each search your library for a basic land card, put it onto the battlefield tapped, then shuffle.
```

### Required behavior

1. **Commander pairing (deck/command-zone ability).**
   - "Slayers of Agnomakhos" is an ability word, not a keyword. The actual ability is the static
     permission: if King Tiro of Meletis is your commander, you may also have King Kynaios of
     Meletis as a commander (the reciprocal card has the same wording). The pair is specifically
     Tiro + Kynaios; it does not grant generic partner.
   - This is a Commander-format deck-construction and command-zone rule. It has no effect in a
     non-commander game. In Commander, the deck may have two commanders, both start in the command
     zone, and either may be cast.
   - Track per commander: command-zone location, times cast from the command zone, commander tax
     (each commander has its own tax), commander damage (21 from the same commander is lethal; each
     commander tracks separately), and commander identity. The deck's color identity is the union
     of both commanders' identities (Tiro `{G}{U}` + Kynaios `{R}{W}` = `{R}{G}{W}{U}`), and deck
     construction must enforce it. The 100-card deck includes both commanders.
   - If only Tiro is designated, the pairing permission is simply unused; you cannot pair Tiro with
     an unrelated commander. If Kynaios is designated without Tiro, Kynaios's own reciprocal
     permission applies. If both are designated, both permissions are satisfied.
   - If the card is not your commander (for example it is in the 99), the permission does nothing.

2. **Vigilance.**
   - Attacking with Tiro does not tap it. The human damage path already consults
     `doesAttackTapCard`/`cardHasKeyword('Vigilance')`; the bot combat path currently taps every
     attacker unconditionally, so the bot must be corrected to leave vigilance attackers untapped.
     Vigilance does not prevent Tiro from being tapped by costs or effects.

3. **End-step trigger.**
   - "At the beginning of your end step" triggers once on the controller's end step, not on other
     players' end steps. It is a normal triggered ability and goes on the stack.
   - The ability requires a target opponent. The target is chosen when the trigger is put on the
     stack. If there is no legal opponent (for example a two-player game where the only opponent
     has left, or a player with a targeting restriction such as hexproof/player protection where
     applicable), the trigger is not put on the stack at all. If the target becomes illegal before
     resolution, the whole ability does not resolve and no one searches.
   - On resolution: the controller and the target opponent **each** search their own library for a
     basic land card, put it onto the battlefield tapped under that player's control, then shuffle
     that player's library. "Basic land card" means a land card with the Basic supertype; basic
     snow lands (for example Snow-Covered Forest) qualify, as do Wastes. Nonbasic lands, including
     lands with basic land subtypes but no Basic supertype, do not.
   - A search may fail to find even if a basic land exists; the player is not forced to find. Each
     searching player shuffles their own library regardless of whether they found a card. If a
     library is empty, the search finds nothing and the shuffle is a no-op.
   - The lands enter tapped. Apply enters-the-battlefield replacement effects and triggers; if an
     effect would make the land enter untapped (or with counters), it applies as normal. The
     "put onto the battlefield tapped" instruction is not an "enters tapped" ability of the land;
     it is the effect's instruction.
   - The searches are independent: the controller searches their library, the target opponent
     searches theirs. Neither player can look at or choose from the other's library. The target
     opponent may be a bot; the bot must make its own legal selection (or fail to find) and shuffle.
   - If the ability is copied, each copy targets an opponent and each copy repeats both searches;
     in a multiplayer game the copy's controller controls the copy and is the "you".

4. **Human and bot.**
   - Human: choose the target opponent (multiplayer), search own library for a basic land (or
     decline), put it tapped, shuffle; see the opponent do the same (or the bot does it internally).
   - Bot: when the bot controls Tiro, target a legal opponent, choose and put a basic land tapped
     from its own library, shuffle; when the human controls Tiro and targets the bot, the bot must
     perform its own search, put a tapped basic land, and shuffle. The bot's library, hand and
     battlefield zones must support this. The bot must not use the human's library or reveal
     hidden information.

### Edge cases

- In a two-player game, the only opponent is the target; if that opponent has left, the trigger is
  not put on the stack.
- If the target opponent leaves in response, the whole trigger fizzles; the controller does not
  search either.
- Each player shuffles only their own library; the controller does not shuffle the opponent's
  library and vice versa.
- A player may fail to find even with a basic land available; still shuffle.
- Basic snow lands and Wastes qualify; a nonbasic land with the Forest subtype does not.
- The land enters tapped under the searching player's control, even if the searched card is owned
  by another player (a card in your library is normally owned by you; use controller=searcher for
  the put).
- If the land has an enters-tapped replacement or an "enters untapped" effect, apply replacement
  effects correctly; the default is tapped.
- If Tiro is not the controller's commander, the pairing paragraph is inert; the end-step trigger
  still works in any format.
- If Tiro is not on the battlefield at the beginning of the end step, no trigger.
- If multiple Tiro triggers exist (copies; legend rule normally prevents two), each triggers and
  targets separately.
- Vigilance: Tiro does not tap when attacking; the bot must not tap it.

### Parser hazard

`parseCardEffects` would match the end-step search phrase on the creature and, because
`castSpell` runs `parseCardEffects` for every permanent as an ETB effect, would open a
single-player land tutor when Tiro enters the battlefield. That is wrong: the search is an
end-step triggered ability, targets an opponent, and is performed by two players. The generic
tutor modal also allows choosing an arbitrary card and does not implement the per-player search.
The commander-pairing line is not parsed at all.

### Primitives

- **MISSING:** `COMMANDER_PAIR`, `MULTIPLAYER_SEARCH`, `TRIGGER_ENGINE` (targeted end-step
  trigger), `TRIGGER` target-required-at-announcement behavior, `LAND_SEARCH` generalization to
  any player's library, `SUBTYPE_QUERY` (Basic supertype, including snow basics), `SBA_ENGINE`
  not needed here.
- **PARTIAL:** `LAND_SEARCH` (single-player, two named cards, basic-land detection reusable),
  `TRIGGER_ENGINE` (phase parsing only), `COMBAT` vigilance (human path works; bot path ignores
  vigilance).
- **EXISTS:** `parsePhaseTriggers` recognizes "at the beginning of your end step" but has no
  branch for this effect; `isBasicLandCard` handles basic lands (including snow basics);
  mana/creature/combat basics.

### Required tests

- Commander pairing: Tiro + Kynaios allowed as two commanders; Tiro + unrelated commander rejected;
  union color identity; per-commander tax and commander damage tracked separately.
- Pairing is inert when Tiro is not a commander.
- End-step trigger on own end step only; no trigger on other end steps.
- Target opponent required; no opponent ⇒ no trigger; target removed in response ⇒ whole ability
  fizzles and neither player searches.
- Both players search their own libraries, put a tapped basic land, and shuffle; each may fail to
  find; basic snow lands and Wastes qualify; nonbasic Forest does not.
- Opponent is a bot: the bot searches its own library and shuffles without leaking information.
- Land enters under the searching player's control, tapped.
- Vigilance: human and bot attacks do not tap Tiro.

---

## 448. Spearbreaker Behemoth

- **scryfall_id:** `d7f5cae6-5f1d-4537-9cc5-46d727d1beb1`
- **Catalog:** `{5}{G}{G}`, MV 7, Creature — Beast, 5/5, colors `G`, identity `G`, rare, NEC,
  keyword `Indestructible`.
- **Oracle text (verbatim):**

```text
Indestructible
{1}: Target creature with power 5 or greater gains indestructible until end of turn.
```

### Required behavior

1. **Static Indestructible.**
   - Indestructible is a keyword ability with a replacement effect: if this permanent would be
     destroyed, instead it isn't. It applies to destruction from lethal damage (combat or
     noncombat), "destroy" effects, and any other "destroy" instruction.
   - It does not prevent sacrifice (a sacrifice is not destruction), exile, being put into a
     graveyard for toughness 0 or less (a state-based action, not destruction), the legend rule,
     or being removed from the battlefield by any non-destroy effect.
   - Damage is still marked on an indestructible creature. If it later loses indestructible while
     it has lethal damage marked (including deathtouch damage), the next state-based action puts it
     into the graveyard.
   - In combat, an indestructible attacker/blocker still deals and receives damage; lethal damage
     is assigned normally, trample assignment uses toughness, and the creature simply isn't
     destroyed. Regeneration-style shields are not involved.
   - The current engine destroys unconditionally in `handleTargetOwnPermanent`,
     `handleTargetOpponentPermanent`, `dealCombatDamage` (via `removeOwnPermanent`) and
     `botEngine.defendAgainst`/`sendFromBattlefield`. All destruction paths must consult the same
     indestructible check, including granted indestructible.

2. **Activated ability `{1}: target creature with power 5 or greater gains indestructible until end of turn`.**
   - It is a non-tap activated ability: cost `{1}` generic; no tap and no other cost. It can be
     activated any time the controller has priority (instant speed), repeatedly, even while
     Spearbreaker is tapped or summoning sick, and even if it entered this turn.
   - It uses the stack and can be responded to. If it is countered, nothing is granted. If the
     target becomes illegal before resolution, the ability fizzles. If Spearbreaker leaves the
     battlefield after activating, the ability still resolves (it is already on the stack).
   - Target: any creature on the battlefield, controlled by any player, including Spearbreaker
     itself and the controller's or an opponent's creatures. The target must have power 5 or
     greater at the time targets are chosen and again at resolution; if its power drops below 5
     before resolution, the target is illegal and the ability fizzles.
   - Power is the current effective power: printed power plus +1/+1 counters, minus −1/−1 counters,
     plus continuous power modifiers (anthems, Equipment/Aura boosts, temporary pumps, Ensoul
     Artifact's base 5/5, characteristic-defining power, etc.). The scalar `counters` field is not
     enough to model −1/−1 counters; `COUNTER_TYPED` and `CONTINUOUS_LAYERS` are needed.
   - Targeting legality: shroud prevents any targeting; hexproof prevents opponents from targeting
     a creature they don't control (you may target your own hexproof creature); protection from a
     color does not apply because the ability is colorless; "can't be targeted by abilities" does
     apply.
   - On resolution, the target gains indestructible until end of turn. The grant is tied to that
     permanent object; if it leaves and returns, the new object does not have it. Multiple grants
     are redundant, but each lasts until end of turn. If the creature loses all abilities after the
     grant, layer rules determine whether the granted indestructible is removed (the grant is an
     ability-granting effect; a later "loses all abilities" effect can remove it, and the cleanup
     expiration still applies to the original grant). Use the layer/timestamp engine.
   - If the target is already indestructible, the ability is legal and does nothing new; it still
     resolves.
   - If the target is a token, it can gain indestructible; it still ceases to exist if it leaves
     the battlefield or is sacrificed, and still dies to toughness 0.
   - The ability is not a mana ability; it can be activated only when the controller has priority,
     not during the resolution of another spell/ability.

3. **Human and bot.**
   - Human: target picker filtered to creatures with current power ≥ 5 across all seats; mana
     payment; show the granted indestructible; correct handling in response to removal and in
     combat; allow targeting own/opponent creatures.
   - Bot: enumerate legal targets with current power ≥ 5, pay `{1}`, choose protective targets for
     its own creatures (or political targets), and use the same legality/grant code. The bot must
     not ignore indestructible in its damage/combat logic.

### Edge cases

- Indestructible creature with toughness reduced to 0 or less by −X/−X: put into the graveyard by
  the toughness SBA; indestructible does not save it.
- Indestructible creature with lethal damage marked loses indestructible (for example, "loses all
  abilities"): the next SBA destroys it from the marked damage if it is still lethal.
- Deathtouch damage to an indestructible creature: damage is lethal but destruction is replaced;
  the creature survives until it loses indestructible, then the deathtouch lethal damage destroys
  it.
- Sacrifice (for example, an edict or a cost) ignores indestructible.
- Exile and bounce ignore indestructible.
- Trample: assign lethal damage based on toughness; excess can trample to the player; the
  indestructible blocker survives.
- The ability can target an opponent's creature to protect it; that is legal.
- The ability can be activated multiple times targeting the same or different creatures; redundant
  grants are fine.
- The power threshold is rechecked on resolution; a creature pumped to 5 for the activation but
  reduced to 4 before resolution makes the ability fizzle.
- If the target is a creature with a characteristic-defining power that changes, use its current
  power at each check.
- The +1/+1/−1/−1 counter model must be able to represent a 5/5 with a −1/−1 counter as power 4,
  which fails the threshold.

### Parser hazard

`cardHasKeyword` finds "Indestructible" in the keywords/oracle text, but no destruction path uses
it. `parseCardEffects` does not parse the activated ability, so it is completely inert today.
The generic parser also has no notion of a targeted activated ability, a power filter, or a
temporary keyword grant.

### Primitives

- **MISSING:** `INDESTRUCTIBLE` (replacement in all destroy paths), `GRANT_KEYWORD_TEMP`,
  `ATTACKING_STATE`/combat integration for indestructible, `DAMAGE_MARKED`, `SBA_ENGINE`,
  `TARGET_SELECTOR` (creature with power ≥ 5, any controller), `CONTINUOUS_LAYERS` (current
  power), `COUNTER_TYPED` (−1/−1 and +1/+1), `ACTIVATION_COSTS_COMPOSITE` (mana-only non-tap
  activated ability).
- **PARTIAL:** `cardHasKeyword` recognizes the word; `getEffectiveCreaturePower` handles printed +
  scalar counters only.
- **EXISTS:** mana payment; creature/type-line checks; combat attack/defense basics.

### Required tests

- Static indestructible: lethal combat damage, "destroy" effect, board wipe, deathtouch ⇒ not
  destroyed; sacrifice/exile/toughness 0 ⇒ still leaves.
- Loses indestructible with lethal damage marked ⇒ dies on the next SBA.
- Activated ability: pay `{1}`, target power 5/4 rejected, power 5/6 accepted; target any seat;
  self-target legal.
- Power threshold rechecked at resolution; power drops below 5 ⇒ fizzle.
- Grant lasts until end of turn; cleanup removes it; zone change loses it.
- Multiple activations/grants; redundant.
- Bot and human destruction paths both honor granted and printed indestructible.
- Trample/deathtouch edge cases.

---

## 449. Ensoul Artifact

- **scryfall_id:** `8351efc5-a392-4ec8-877f-15d5b3dc0929`
- **Catalog:** `{1}{U}`, MV 2, Enchantment — Aura, colors `U`, identity `U`, uncommon, M15,
  keyword `Enchant`.
- **Oracle text (verbatim):**

```text
Enchant artifact
Enchanted artifact is a creature with base power and toughness 5/5 in addition to its other types.
```

### Required behavior

1. **Aura spell and enchant restriction.**
   - It is an Aura enchantment spell. Casting it requires choosing a target artifact permanent on
     the battlefield (any controller). "Enchant artifact" is a targeting restriction and an
     attachment restriction; it cannot target a non-artifact permanent, a card in a graveyard, or a
     player.
   - Target legality: artifact permanents, including artifact creatures, artifact lands, Vehicles,
     Equipment and artifact tokens. Shroud prevents targeting; hexproof prevents opponents from
     targeting a permanent they don't control; protection from blue (the Aura is blue) prevents
     targeting; "can't be enchanted" effects apply.
   - If the target is illegal on resolution, the Aura spell is countered by the game rules and goes
     to the graveyard; it does not enter the battlefield unattached. If it is put onto the
     battlefield by another effect without being cast, its controller chooses an artifact it can
     enchant; if none, it cannot be put onto the battlefield and stays in its previous zone /
     isn't moved (implement the Aura entry replacement).
   - If the enchanted permanent leaves the battlefield or stops being an artifact, the Aura is put
     into its owner's graveyard as a state-based action (it does not automatically reattach).
     Losing the artifact type can happen via type-changing effects.

2. **Continuous effect: add the creature type.**
   - The enchanted artifact is a creature in addition to its other types (layer 4 type-changing).
     It keeps all printed types and subtypes, including artifact, Equipment, Vehicle, land, etc.
   - It does not gain any creature subtype and does not gain a color; its color is unchanged.
   - It can be targeted and affected as a creature (creature removal, "target creature", blocking,
     attacking), and it is still an artifact for artifact-targeting effects.
   - If another effect says the permanent isn't a creature (a type-changing effect), apply layer 4
     timestamp/dependency rules; the most recent applicable effect wins. If the artifact becomes a
     non-artifact via a type-changing effect, the Aura's enchant restriction fails as an SBA and
     the Aura goes to the graveyard.
   - If the artifact is a Vehicle, it becomes a creature even without being crewed; its crew
     ability can still be activated (it may already be a creature). If it has defender or "can't
     attack", those apply once it is a creature.

3. **Base power and toughness 5/5 (layer 7b).**
   - The artifact's base power and toughness are set to 5/5. This is a layer 7b setting effect, not
     a +5/+5 bonus and not a replacement of the permanent's other characteristics.
   - Apply the layer order: copy effects first, then type-changing (layer 4), then ability
     add/remove (layer 6), then base P/T setting (7b), then P/T modification (7c: +1/+1 counters,
     anthems, Equipment/Aura bonuses, temporary pumps), then switching (7d) and characteristic-
     defining P/T as applicable. A 5/5 with two +1/+1 counters is 7/7. A 5/5 with a −1/−1 counter is
     4/4. Other P/T-setting effects in 7b use timestamp order; the most recently applied setting
     wins.
   - If the artifact had a characteristic-defining P/T (for example `*/*`), the base setting in 7b
     overrides the CDA's base value for the purpose of the base P/T; verify the exact layer
     interaction (CDAs are applied in 7a, setting in 7b).
   - The effect ends when the Aura leaves the battlefield or is no longer attached/legal. The
     artifact then reverts to its previous base P/T; counters and other modifiers remain, and marked
     damage remains. If the reverted toughness is less than or equal to marked damage, the creature
     is destroyed by the next SBA (unless indestructible). This is a key edge case: an animated
     0/1 with 1 damage survives as a 5/5 while Ensoul is attached and dies when Ensoul leaves.
   - If multiple Ensoul Artifacts (or other base-P/T-setting effects) apply, each sets base 5/5;
     the result is 5/5 and the effects are redundant unless another setting effect has a later
     timestamp. If one Aura leaves, the other still applies.

4. **Combat and summoning sickness of the animated artifact.**
   - Once it is a creature, it can attack only if its controller has controlled it continuously
     since their most recent turn began (CR 302.6), and only if it is untapped and has no
     "can't attack"/defender restriction. It does not matter that it was not a creature at the
     beginning of the turn, only that the same player has controlled the permanent continuously
     since then.
   - An artifact that entered this turn, or that this player gained control of this turn, cannot
     attack (no haste) even if Ensoul resolves in the main phase. It can block if untapped (blocking
     does not require control since turn began). It cannot use `{T}` abilities unless it has been
     controlled since the turn began (or has haste), but it can use non-tap abilities.
   - If Ensoul is cast on an opponent's artifact, that opponent controls the creature; it may attack
     on their turn if they have controlled it since their turn began. The Aura's controller does
     not control the creature.
   - If the artifact gains haste (for example an Equipment grant), it can attack the turn it
     becomes a creature even if control began this turn.

5. **Human and bot.**
   - Human: cast as an Aura with an artifact target picker on any seat; show the 5/5 base and
     counters/modifiers; enforce the enchant restriction and SBA unattach; handle attack legality
     of a permanent that was not a creature at the start of the turn; show the reversion/damage
     consequences when the Aura leaves.
   - Bot: choose a legal artifact (own or opponent's, depending on policy), attach, and recompute
     P/T and creature status for combat/blocking/removal valuation; understand the Aura is a
     permanent that can be destroyed and that the animated artifact can be removed as a creature.
     Both seats must share the layer calculation and SBA pass.

### Edge cases

- Artifact lands, Equipment, Vehicles, artifact tokens and artifact creatures are all legal
  targets.
- An Equipment that becomes a 5/5 creature remains Equipment and can be attached to another
  creature; it can attack as a creature while attached (verify layer/combat interactions).
- A Vehicle becomes a creature without crew; crew can still be activated; defender/other
  restrictions apply.
- The artifact is still an artifact, so artifact removal and "destroy target artifact" work; it is
  also a creature, so creature removal works.
- If the enchanted artifact loses the artifact type, the Aura is put into the graveyard as an SBA;
  the creature type may also be lost, reverting P/T.
- If the Aura is destroyed/exiled, the effect ends immediately; marked damage and counters remain;
  reversion can kill the artifact.
- If the artifact has protection from blue, it can't be targeted; if it gains protection after
  attachment, the Aura stays (protection doesn't unattach an already-attached Aura).
- If the artifact gains shroud/hexproof after attachment, the Aura stays.
- Legend rule: if the animated artifact is legendary and a copy is controlled, the legend rule
  applies (the permanent is legendary independently of Ensoul).
- If the artifact is a token, it is a token creature 5/5; if it dies, the Aura goes to the
  graveyard.
- Damage marked before Ensoul: damage stays marked; as a 5/5 it may survive; when Ensoul leaves,
  the marked damage can kill it.
- If Ensoul is cast on an artifact that is already a creature, it just sets base P/T to 5/5 (plus
  other effects).

### Parser hazard

`isPermanentCard` treats enchantments as permanents, and `castSpell` puts a permanent directly
onto the battlefield without a target for non-permanent-versus-permanent handling. Today Ensoul
would enter the battlefield unattached, and its "enchanted artifact..." text would do nothing. The
generic parser has no Aura logic and no layer system. It needs a dedicated Aura path plus the
continuous-effect engine.

### Primitives

- **MISSING:** `ATTACH_AURA`, `CONTINUOUS_LAYERS` (layer 4 type add, layer 7b base P/T set),
  `TYPES_CHANGE`, `PT_BASE_SET`, `SBA_ENGINE` (Aura legality, damage/toughness check, legend rule),
  `CONTROL_HISTORY` (attack legality of a newly animated non-creature), `DAMAGE_MARKED`.
- **PARTIAL:** `TARGET_SELECTOR` (artifact target, any controller, spell targeting restrictions),
  `TYPES_COUNT` not needed.
- **EXISTS:** `isPermanentCard`/`isEquipment`/type-line checks; mana payment; attachment map for
  Equipment as a partial pattern; combat P/T calculation (needs layers).

### Required tests

- Cast targeting an artifact on each seat; Aura enters attached; non-artifact targets rejected.
- Illegal target at resolution ⇒ Aura spell countered to graveyard, not on battlefield.
- Enchanted artifact is a creature 5/5; counters and other modifiers apply after the base set.
- A 5/5 with two +1/+1 counters is 7/7; with a −1/−1 counter is 4/4.
- The artifact remains an artifact and keeps other types/subtypes.
- Animated artifact can attack only if controlled since turn began; can block if untapped; no
  summoning sickness from becoming a creature itself.
- Aura leaves/dies ⇒ base P/T reverts, marked damage can kill the creature.
- Enchanted artifact loses artifact type ⇒ Aura SBA to graveyard.
- Multiple Ensouls; timestamp with another base-setting effect.
- Equipment/Vehicle/artifact land edge cases.
- Opponent-controlled animated artifact: Aura controller does not control the creature.

---

## 450. Skred

- **scryfall_id:** `b3d6d42a-7607-4361-acc4-7f3cb956bfc9`
- **Catalog:** `{R}`, MV 1, Instant, colors `R`, identity `R`, common, CSP.
- **Oracle text (verbatim):**

```text
Skred deals damage to target creature equal to the number of snow permanents you control.
```

### Required behavior

1. **Casting and timing.**
   - Instant: cast any time its controller has priority, including on an opponent's turn and during
     combat. It requires a legal creature target; if no creature is on the battlefield, it cannot be
     cast.

2. **Target: any creature.**
   - Target any creature on the battlefield, controlled by any player, including the caster's own
     creatures. It can target a snow creature, an artifact creature, a token, etc. It cannot target
     a player, planeswalker, battle or non-creature permanent.
   - The target is chosen on announcement; if it leaves the battlefield, stops being a creature, or
     otherwise becomes illegal before resolution, the spell fizzles and deals no damage.
   - Targeting restrictions apply: shroud, hexproof relative to the caster, protection from red
     (the spell is red), and "can't be targeted" effects.

3. **Amount: number of snow permanents you control.**
   - Count every permanent on the battlefield with the **Snow** supertype controlled by the spell's
     controller at resolution. Snow is a supertype, not a type or subtype. This includes snow lands
     (for example Snow-Covered Forest, snow dual lands), snow creatures, snow artifacts, snow
     enchantments and snow planeswalkers, and any permanent whose types were changed to include
     Snow by an effect. Snow tokens count if they have the supertype.
   - Phased-out permanents are treated as nonexistent and do not count. Permanents controlled by
     other players do not count even if they are snow.
   - The count is taken at resolution, not at casting. If the count is 0, Skred deals 0 damage and
     still resolves. If the count changes in response, use the resolution count.
   - The count is a count of permanents, not snow mana symbols and not snow cards in other zones.

4. **Resolution: damage to one creature.**
   - Deal that much damage to the target. Damage is marked; lethal damage destroys as an SBA unless
     indestructible. Skred itself has no deathtouch or lifelink; other effects that modify the
     spell's damage apply. Prevention/replacement effects apply; if the damage is prevented, it is
     not dealt and no state-based destruction from it occurs.
   - Damage amount can be large; there is no cap.

5. **Human and bot.**
   - Human: show the live snow-permanent count in the spell preview, allow targeting any creature,
     and apply marked damage/indestructible correctly.
   - Bot: count its own snow permanents at resolution, evaluate targets with that amount, and use
     the same damage resolver. The bot must not confuse snow permanents with snow mana or count
     opponents' snow permanents.

### Edge cases

- Zero snow permanents ⇒ 0 damage; the spell still targets and resolves.
- Snow-Covered basics and other snow lands count; a non-snow land with the same name pattern does
  not.
- A snow permanent that is also a creature and the target of Skred counts (it is controlled by the
  caster at resolution before damage).
- If the target is a snow creature controlled by the caster, it counts for the amount before the
  damage is dealt; if it dies from the damage, it was still counted.
- If the caster gains or loses control of snow permanents in response, the count changes at
  resolution.
- Protection from red, shroud/hexproof, damage prevention and replacement all apply.
- Indestructible target takes marked damage but survives; losing indestructible later can kill it
  from the marked lethal damage.
- If a snow permanent is phased out, it does not count.
- If the spell is copied, the copy's controller counts their own snow permanents (the copy's
  controller), not the original caster's.
- If the target changes controllers, it is still the same target (creature target legality is
  unaffected by control); protection/hexproof is evaluated relative to the spell's controller.
- Damage to a creature with wither/infect or other replacement effects uses the shared damage
  resolver; Skred itself does not grant those.

### Parser hazard

`getTargetingSpec` and `parseCardEffects` require a numeric or word quantity before "damage". The
text has "damage ... equal to the number of snow permanents", so both return null and the card
silently does nothing today. No supertype parsing exists either. Dedicated handling is required;
do not extend the numeric regex to guess.

### Primitives

- **MISSING:** `SNOW_SUPERTYPE`, `DYNAMIC_AMOUNT`, `TARGET_SELECTOR` (any creature, spell targeting
  restrictions), `DAMAGE_MARKED`, `INDESTRUCTIBLE`, `SBA_ENGINE`, `TYPES_COUNT` for supertype
  census.
- **PARTIAL:** `TYPES_COUNT` (no supertype census), `SUBTYPE_QUERY` (no Snow supertype parsing).
- **EXISTS:** mana payment; instant/stack flow; creature targeting basics; damage-to-life paths
  (need marked damage for creatures).

### Required tests

- Zero snow ⇒ 0 damage; still resolves.
- Count includes snow lands, snow creatures, snow artifacts, snow enchantments and snow tokens
  controlled by the caster; excludes opponents' snow permanents and phased-out permanents.
- Count re-evaluated at resolution after a snow permanent enters/leaves in response.
- Target leaves/stopped being a creature ⇒ fizzle.
- Protection/hexproof/shroud and damage prevention cases.
- Indestructible target: damage marked, not destroyed; later loses indestructible ⇒ dies.
- Copy counts the copy controller's snow permanents.
- Snow land with an effect that removes the Snow supertype stops counting.

---

## Cross-card summary of missing primitives

The following primitives are absent or only approximated today and are needed by this slice.
Primitive IDs match the catalog above; "partial" means a narrower or single-card helper exists but
the general capability does not.

### Cost and casting

1. `VARIABLE_X` — choose X, price X as generic, reuse X in the effect (Fire Covenant,
   Nature's Rhythm).
2. `ADDITIONAL_COST_LIFE` — pay X life as an additional cost, life-total cap, paid if countered
   (Fire Covenant).
3. `DIVIDED_DAMAGE` — multi-target division with at least 1 per target and no reallocation
   (Fire Covenant).
4. `CAST_FROM_GRAVEYARD_ALT` — permission plus alternative cost from the graveyard with normal
   timing (Nature's Rhythm).
5. `TAP_CREATURE_COST_REDUCTION` — optional additional tap-creature cost reducing generic by current
   power, excess wasted (Nature's Rhythm).
6. `SELF_EXILE_RESOLUTION` — "then exile this spell" on resolution; countered spells still go to the
   graveyard (Nature's Rhythm).
7. `COST_MODIFIER_PIPELINE` (partial) — stackable modifiers, generic/colored split, floor at 0,
   interaction with X/additional/alternative costs (Gran-Gran, Nature's Rhythm).
8. `COST_REDUCTION_CONDITIONAL` — "as long as" static reduction, source on battlefield, condition
   reevaluated at cost determination, noncreature filter, stacking (Gran-Gran).

### Mana abilities

9. `MANA_ABILITY_MANA_COST` — repeatable non-tap mana ability whose cost is mana, with a chosen
   color output and priority/summoning-sickness rules (Nomadic Elf).
10. `MANA_CHOICE_OUTPUT` (partial) — chosen-color mana output for a mana-cost activation
    (Nomadic Elf).

### Targets, damage and combat

11. `DYNAMIC_AMOUNT` — effect/damage amount from a board census at resolution (Armed Response,
    Skred).
12. `ATTACKING_STATE` — per-creature attacking status for every seat, including put-attacking and
    remove-from-combat (Armed Response, Winota).
13. `TARGET_SELECTOR` (partial) — general target legality/filters for attacking creatures,
    power-threshold creatures, artifacts and any-seat creatures (Armed Response, Fire Covenant,
    Spearbreaker, Ensoul, Skred).
14. `DAMAGE_MARKED` — marked damage, lethal-damage SBA and end-of-turn clearing (Armed Response,
    Fire Covenant, Spearbreaker, Ensoul, Skred).
15. `INDESTRUCTIBLE` — destruction replacement in every destroy path, static and granted
    (Armed Response, Fire Covenant, Spearbreaker, Skred, Winota grant).
16. `SBA_ENGINE` — toughness ≤ 0, lethal damage, legend rule, Aura legality (Ensoul, Winota,
    Spearbreaker, Skred).

### Continuous effects and types

17. `CONTINUOUS_LAYERS` — layers 4/6/7b/7c with timestamps, dependencies and duration
    (Ensoul, Gran-Gran cost source, Spearbreaker power checks).
18. `TYPES_CHANGE` — add creature type "in addition to its other types"; lose artifact type for
    Aura legality (Ensoul).
19. `PT_BASE_SET` — layer 7b base P/T setting 5/5, with counters and later modifiers applied after
    (Ensoul).
20. `ATTACH_AURA` — Aura enchant restriction, attachment, SBA unattach, Aura leaves
    (Ensoul).
21. `GRANT_KEYWORD_TEMP` — until-end-of-turn keyword grant with object identity and cleanup
    (Winota, Spearbreaker).
22. `CONTROL_HISTORY` — control-since-turn-began tracking for attack legality of animated
    permanents and for `{T}` costs (Ensoul).
23. `COUNTER_TYPED` (partial) — typed +1/+1 and −1/−1 counters for power-threshold and P/T checks
    (Spearbreaker, Ensoul).

### Triggers and library

24. `BECOMES_TAPPED_TRIGGER` — tap-event detection from attacks, costs and effects, once per
    transition, not on entering tapped (Gran-Gran).
25. `DISCARD_CHOICE` — draw-then-discard with a player-chosen discard, shared by both seats
    (Gran-Gran).
26. `GRAVEYARD_SUBTYPE_COUNT` — continuous count of Lesson cards in a player's graveyard
    (Gran-Gran).
27. `LOOK_TOP_N` — private look at top N, optional matching selection, rest to bottom randomly
    (Winota).
28. `PUT_ATTACKING` — put a card onto the battlefield tapped and attacking during declare attackers,
    with a chosen defender (Winota).
29. `ATTACK_TRIGGER` (partial) — per-attacker "whenever a [filter] creature you control attacks"
    event (Winota; existing helpers are single-card).
30. `TRIGGER_ENGINE` — generic trigger stack, APNAP ordering, target requirement at trigger time,
    intervening-if, source-independent resolution (all triggered cards here).

### Zones, commander and types

31. `COMMANDER_PAIR` — named commander pairing, two commanders, per-commander tax/damage/zone and
    union identity (King Tiro).
32. `MULTIPLAYER_SEARCH` — one trigger makes the controller and a targeted opponent each search
    their own library, put a basic land tapped and shuffle (King Tiro).
33. `LAND_SEARCH` (partial) — generalize the existing single-player basic-land search to any
    player's library and to a targeted opponent's bot search (King Tiro).
34. `SNOW_SUPERTYPE` — parse and count Snow supertype permanents (Skred).
35. `SUBTYPE_QUERY` (partial) — shared parsing for Human/non-Human, Lesson, Equipment and Snow,
    including Changeling and front-face rules (Winota, Gran-Gran, Armed Response, Skred).
36. `TYPES_COUNT` (partial) — general battlefield census by type/subtype/supertype and controller
    (Armed Response Equipment, Skred snow).

### Parser hazards found while auditing

- `parseManaCostDetailed` drops `{X}`, so Fire Covenant and Nature's Rhythm are priced with X=0.
- `parseCardEffects` emits an unconditional `draw 1` for Gran-Gran's "draw a card, then discard a
  card" and `castSpell` runs it as an ETB effect, producing a wrong draw on entry and no discard.
- `parseCardEffects` emits an unfiltered `tutor` for Nature's Rhythm and for King Tiro's end-step
  text; on King Tiro it runs as an ETB effect, which is doubly wrong.
- `getTargetingSpec` returns null for Armed Response, Fire Covenant and Skred because their damage
  amounts are not numeric, so those spells silently do nothing today.
- `cardHasKeyword` recognizes "Indestructible" and "Vigilance" but no destruction/combat path acts
  on indestructible, and `botEngine.runCombat` taps vigilance attackers.
- The single scalar `counters` field cannot represent −1/−1 counters, so power-threshold checks and
  Ensoul's base P/T interaction cannot be correct without `COUNTER_TYPED`.

Ledger status was not changed by this audit; the ten rows remain as they were in `coverage.csv`.
