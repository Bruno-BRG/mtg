# Batch 005 — slice 08 (rows 471–480)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 471–480 (1-based, header excluded; CSV lines 472–481, batch 5).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog. The catalog stores split-card faces joined in one row (`mana_cost` uses `" // "`, `type_line` uses `" // "`, and `oracle_text` separates the faces with a line containing only `—`).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`,
`resources/js/lib/cardRules/*`, and the tabletop state in `resources/js/pages/Tables/Show.tsx`.
The existing parsers (`parseManaCostDetailed`, `parseCardEffects`, `parsePhaseTriggers`, `getTargetingSpec`)
are regex helpers over a single card face. They are zone-, trigger-, layer- and target-blind and must not be
treated as rules support for these cards. In particular:

- `parseCardEffects` scans the whole `oracle_text` of a split card, so it would read the adventure's text as if
  it belonged to Gollum's creature face (and vice versa).
- `getTargetingSpec` only knows destroy/exile/bounce and one permanent-damage target. It does not target players,
  planeswalkers, battles, "up to one" targets, or enforce hexproof/shroud/protection.
- `canPlayCardNow` hardcodes one land per turn and has no notion of "additional land" permissions.
- `botEngine` has no stack/priority and its combat is a heuristic (`defendAgainst`), not a rules engine.

---

## Primitive catalog (shared across this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Generic triggered abilities: event subscription, trigger-to-stack, APNAP ordering, intervening-if checked on trigger and resolution, source-on-battlefield check, last-known information | MISSING | Only one-off helpers exist (`battlefield-entries`, `recursion-power`, `xenagos`, `rhonas`) and a display-only `parsePhaseTriggers`. No event bus. |
| `EVENTS_ZONE_CHANGE` | Enters / leaves / dies / sacrifices / discarded / cast / damage events usable by triggers, with source identity and the zone it came from | PARTIAL | The page and bot move cards between zones ad hoc (`sendFromBattlefield`); no event objects or subscriptions. |
| `CONTINUOUS_LAYERS` | Continuous-effect engine with layers (CR 613): type, color, ability (6), P/T (7c), timestamps, dependencies, durations ("until end of turn"), and correct **locked-in vs. dynamically reapplied** set semantics | MISSING | P/T is computed inline as base + one scalar counter. No layer system. |
| `STATIC_PLAYER_EFFECTS` | Static abilities that modify players/permissions: "you have shroud", extra land drops, "may play", cast permissions | MISSING | No player-level continuous abilities. |
| `TARGET_SELECTOR` | General target selection and legality for players, creatures, planeswalkers, battles and other permanents, with shroud/hexproof/protection and illegal-target rechecks | PARTIAL | `getTargetingSpec` is spell-only and permanent-only; `equipment.ts` has permanent shroud/hexproof checks for equip/target. No player targets. |
| `TARGET_OPTIONAL` | "up to one target", zero-target choices, multi-target spells and partial fizzling when only some targets are illegal | MISSING | `PendingTargetState` assumes one mandatory target. |
| `TARGET_ANY` | "any target" definition: a player, creature, planeswalker or battle only (CR 115.4); noncreature permanents and spells are not legal | MISSING | No player/planeswalker/battle targeting path for damage spells. |
| `ACTIVATION_COSTS_COMPOSITE` | Activated abilities whose cost is mana + tap + sacrifice/discard, with cost-time candidate selection, cost validation and last-known information | MISSING | Only simple mana/tap mana abilities exist. No sacrifice-as-cost. |
| `LKI_TOUGHNESS` | Read a sacrificed/leaving permanent's last-known toughness (including negative toughness and counters/continuous modifiers) | MISSING | Power/toughness is read from current card data + counters only. |
| `COMBAT_STEPS` | First-strike and regular combat damage steps; double strike deals damage in both | MISSING | One damage pass. `defendAgainst` is heuristic and handles neither first nor double strike. |
| `COMBAT_DAMAGE_EVENTS` | One event object per combat damage step containing recipient (player vs permanent), amount > 0, source, source type snapshot and combat flag, batched for triggers | MISSING | Combat is resolved as aggregate damage numbers in `defendAgainst`; no per-damage records. |
| `COMBAT_BLOCKS` | Block declarations, pairings, "creatures it blocked this combat", remove-from-combat, end-of-combat, combat-phase death detection | PARTIAL | Bot blocking is a heuristic; no persistent block pairs or combat-phase flag. |
| `COMBAT_EVASION` | Menace, "must be blocked if able", "can't be blocked by more than one", flying/reach, protection-based blocking, multiple-blocker rules | PARTIAL | Only a flying heuristic in bot attack selection; no enforcement. |
| `SPELL_COPY` | Copy a spell on the stack (copy object, controller, optional new targets, copy ceases to exist when it leaves the stack), including copy chains | MISSING | The stack holds cards only; no copy objects. |
| `CHOICE_AFFECTED_PLAYER` | Resolution-time choices owned by the damaged player / a permanent's controller, not the spell's controller | MISSING | Effect resolution always uses the caster's choices; the bot has no opponent decision path. |
| `ADVENTURE_FACES` | Split/adventure card model with per-face name, mana cost, type line, oracle text and face selection at cast time | MISSING | One flat `Card` per catalog row; no face model. `parseManaCostDetailed` silently takes the front face. |
| `ADVENTURE_EXILE` | Adventure resolution: exile the card instead of the graveyard, track the "on an adventure" permission, allow the creature face to be cast from exile (same turn allowed), stop when the card changes zones | MISSING | No adventure state or cast-from-exile permission. |
| `FORETELL` | Foretell special action from hand, face-down exile, "foretold" designation, alternate foretell cost, "on a later turn" restriction, reveal on cast | MISSING | No foretell/face-down state. |
| `FACE_DOWN_EXILE` | Face-down exiled card representation with owner-only identity and hidden information | MISSING | Exile is a flat visible array. |
| `PHYREXIAN_MANA` | Phyrexian symbols (`{W/P}` etc.): pay the colored mana or 2 life, chosen as a cost, color remains the printed color | PARTIAL | `parseManaCostDetailed` treats `{W/P}` as one colored `W`; no life alternative. |
| `TOKEN_DEFINITION` | Create tokens with arbitrary name, colors, types/subtypes, P/T, keywords and controller; tokens cease to exist in other zones | PARTIAL | `buildTokenCard` only supports a Treasure or a white 1/1 Spirit Soldier; `create_token` carries only name/count/isTreasure. |
| `SBA_ENGINE` | State-based actions loop with priority: toughness ≤ 0, lethal marked damage, legend rule, draw from empty library, life ≤ 0, commander damage | MISSING | No SBA pass; combat death is approximated. |
| `DAMAGE_PREVENTION` | Damage prevention/replacement, protection (DEBT), indestructible, "can't be dealt damage" | MISSING | No damage prevention model. |
| `DAMAGE_PLANESWALKER_BATTLE` | Damage to planeswalkers (loyalty) and battles (defense counters) | PARTIAL | The human target handler reduces a planeswalker's scalar `counters` as loyalty; battles are absent. |
| `DISTINCT_NAME_COUNT` | Count "differently named" permanents under a controller | MISSING | No name-uniqueness census. |
| `LANDFALL_EVENT` | "Whenever a land you control enters" event, one trigger per entering land, control at entry | MISSING | Land plays and land-search are handled procedurally with no event. |
| `LAND_PLAY_LIMIT` | Dynamic per-turn land-drop limit with stackable "additional land" permissions | PARTIAL | `canPlayCardNow` hardcodes `landsPlayedThisTurn >= 1`. |
| `KEYWORD_GRANT_EOT` | Grant arbitrary keywords to a creature until end of turn (vigilance, hexproof, haste) and integrate them with combat/targeting/tapping | PARTIAL | Equipment has a fixed grant profile; no general timed grant. |
| `SUBTYPE_DESERT` | Query the `Desert` land subtype from a type line (including changes) | MISSING | No subtype query beyond string checks in mana helpers. |
| `LEGEND_RULE` | Legend-rule state-based action for same-named legendary permanents | MISSING | No legend check. |
| `COPY_VALUES` | Copiable values / token copies / copy-effect interaction for "exile it" and foretell edges | MISSING | No copy layer. |

---

## 1. Ivory Mask

- **scryfall_id:** `b02422f7-728b-481b-9eb1-34d17c696ce6`
- **Catalog:** `{2}{W}{W}`, MV 4, Enchantment, colors `W`, identity `W`, rare, 9ED.
- **Oracle text (verbatim):**

```text
You have shroud. (You can't be the target of spells or abilities.)
```

### Required behavior

1. **Static ability — controller has shroud.**
   - While Ivory Mask is on the battlefield, its controller ("you") has shroud.
   - Shroud is a targeting restriction on the player: no player may choose that player as a target for a spell or ability, including the player themselves. It does not stop non-targeted effects ("each player discards", "you draw", "each opponent loses 1 life"), attacking, combat damage, or choices that do not use the word "target" ("choose a player").
   - The ability is a continuous static ability; it never uses the stack and cannot be responded to. It ends immediately when Ivory Mask leaves the battlefield or its controller changes (the new controller has shroud, the old one does not).
   - Multiple Ivory Masks are redundant. The effect is tied to the controller of the permanent, not its owner.
   - Ivory Mask itself has no shroud; it can be targeted and destroyed normally.
2. **No choices, no costs, no targets.** The card has no activated or triggered ability.
3. **Layers.** This is an ability-granting continuous effect (CR 613 layer 6) on a player. It must be recomputed from the current controller whenever control changes.

### Human and bot requirements

- **Human:** player-targeting prompts and the target picker must omit shrouded players (including the human if they control Ivory Mask). If the only legal target for a mandatory "target player/opponent" spell is shrouded, the spell cannot be cast and the UI must say why. Non-targeted effects must still work.
- **Bot:** target selection for every spell/ability must run through the same shroud check. The bot must not cast a "target player" spell when all legal targets are shrouded. The bot must not accidentally treat its own Ivory Mask as making opponents untargetable; shroud applies only to the controller.
- **Both:** control-change handling (e.g., an Aura/effect that changes control of Ivory Mask) must move the shroud immediately. Player shroud must be visible in the UI/log.

### Edge cases

- The controller may not target themselves with their own spells/abilities while they have shroud.
- An effect that says "target opponent" is illegal against a shrouded opponent; an effect that says "each opponent" is unaffected.
- A spell with multiple targets where one is a shrouded player is illegal as cast; if a player gains shroud after being targeted, the target becomes illegal and the spell is countered on resolution if it has no legal targets remaining.
- Shroud does not prevent an opponent from attacking the player, from damaging them with non-targeted effects, or from choosing them for a non-targeted effect.
- If Ivory Mask is controlled by a player who is not its owner, the controller has shroud. If it is destroyed in response to a spell, the spell's target was legal when chosen and remains legal (targets are not rechecked for shroud at resolution unless the target actually gained/lost the ability).
- Two Ivory Masks controlled by different players give each controller shroud independently.
- Player shroud does not stop an Aura that is put onto the battlefield attached to a player (no such Auras in the catalog) or "choose a player" effects.

### Primitives needed

- **EXISTS:** continuous permanent control/state tracking, destruction/zone moves, basic spell/target UI.
- **MISSING:** `STATIC_PLAYER_EFFECTS` (player-level shroud granted by a permanent, control-sensitive), `TARGET_SELECTOR` player-target legality with shroud, and a target-vs-affect distinction used by all spells/abilities.
- **PARTIAL:** `equipment.ts` has permanent shroud/hexproof legality; that logic must be generalized to players and to every targeting path.

### Required tests

- Cast a "target player" spell at a player controlling Ivory Mask: rejected; at a non-shrouded player: allowed.
- The Ivory Mask controller cannot target themselves; they can still be attacked and hit by "each opponent" effects.
- Destroy Ivory Mask in response to a player-targeting spell: the original target was legal; the spell resolves normally.
- Change control of Ivory Mask: shroud moves to the new controller immediately.
- Two players each control an Ivory Mask: each is shrouded only for their own Mask; "target opponent" fails against both.

---

## 2. The Destruction of Praxis

- **scryfall_id:** `3d33ac2a-73a9-4804-bf9f-c8cf4eea1c76`
- **Catalog:** `{3}{B}{B}`, MV 5, Sorcery, colors `B`, identity `B`, rare, TRK.
- **Oracle text (verbatim):**

```text
Strange new worlds — All creatures get -X/-X until end of turn, where X is the number of differently named lands you control. If X is 6 or more, create two 2/1 red Klingon Warrior creature tokens with haste.
```

### Required behavior

1. **Casting restrictions.** Sorcery: only during the controller's main phase with an empty stack. No targets. Can be countered; if countered, nothing below happens.
2. **Ability word.** "Strange new worlds" is an ability word with no rules meaning. It must not be parsed as a keyword or a trigger.
3. **Compute X on resolution.**
   - X = the number of **differently named** lands the spell's controller controls at the moment the spell resolves.
   - Count unique land **names**, not land types. Two lands both named `Plains` count once; `Plains` and `Snow-Covered Plains` are different names. Nonbasic lands with the same name count once. Token lands count by their name. A land that is a copy of another land uses its current (copied) name.
   - X is locked at resolution. Later land drops/removals do not change the -X/-X or the token check.
4. **Continuous effect — all creatures get -X/-X until end of turn.**
   - This is a layer 7c P/T continuous effect with a duration, but its set is **locked in at resolution**: only creatures on the battlefield when the spell resolves are affected. Creatures that enter the battlefield later in the turn are **not** affected. This is the official Toxic Deluge ruling for the identical wording: "All creatures on the battlefield when [it] resolves are affected. Ones that enter the battlefield or become creatures later in the turn are not."
   - It applies to every controller's creatures on the battlefield at resolution, including the caster's and opponents' creatures and any tokens already present.
   - The effect is created even if X = 0 (a -0/-0 effect; no visible change).
   - Creatures whose toughness becomes ≤ 0 are put into their owner's graveyard by state-based actions after resolution (and after any subsequent priority/SBA pass). Indestructible does not prevent the 0-toughness SBA. Damage prevention is irrelevant.
5. **Conditional token creation.**
   - If X ≥ 6, create two 2/1 red Klingon Warrior creature tokens with haste under the caster's control.
   - Token characteristics: color red; type Creature — Klingon Warrior; power/toughness 2/1; keyword haste; controller = caster. They are creatures and can attack immediately because of haste.
   - If X ≤ 5, no tokens.
6. **Order of operations.** The spell's instructions are followed in order: create the -X/-X effect (locking its set to the creatures on the battlefield at that moment), then check X and create tokens. Because the tokens enter after the effect's set was locked, **the tokens are not affected by the -X/-X**; they stay 2/1 red Klingon Warriors with haste and can attack that turn. Do not re-apply the effect to them; the haste clause is meaningful precisely because they survive.
7. **Copies.** If the spell is copied, each copy's controller computes their own X from their own lands and applies a separate -X/-X effect and separate token condition. Each copy's set is locked at that copy's resolution. The effects stack (each instance applies).

### Human and bot requirements

- **Human:** show X and the unique land names counted before/after resolution; show the -X/-X effect and its expiry; run the SBA pass that kills 0-toughness creatures; if tokens are created, show them with correct red/Klingon Warrior/2-1/haste and do not apply the locked-in -X/-X to them.
- **Bot:** the same resolver must be used for the bot's casts and for copies controlled by the bot; the bot must count unique names, not lands; the bot must let the 2/1 haste tokens survive at X ≥ 6 and use them (they can attack immediately).
- **Both:** the effect must expire cleanly at end of turn (cleanup) and must not leak into the next turn.

### Edge cases

- X counts names at resolution, after the spell is cast; lands that entered after casting but before resolution count.
- A land destroyed in response to the spell reduces X.
- Duplicate basic lands do not increase X.
- Nonland permanents with the same name as lands do not count; only lands.
- Lands that are also creatures (e.g. animated lands) still count as lands and are also affected by -X/-X if they were creatures at resolution; a land that becomes a creature later in the turn is not affected.
- Creatures that enter after resolution are not affected; a 1/1 entering later survives (locked-in set).
- The two tokens at X ≥ 6 are created after the effect is locked, so they survive as 2/1 haste creatures; an implementation that re-applies the effect to them is wrong.
- If a creature is indestructible and its toughness ≤ 0, it still dies.
- If the spell is countered, no X, no effect, no tokens.
- If an effect replaces the token creation, no tokens; the -X/-X still happens.
- If a creature has protection from black, the -X/-X is not damage and not targeting, so protection does not stop it.
- If a player controls no lands, X = 0; all creatures get -0/-0 and no tokens.

### Primitives needed

- **EXISTS:** sorcery timing (`canPlayCardNow` when strict), mana payment, basic token creation (insufficient characteristics), life/zone state, end-of-turn phase.
- **MISSING:** `CONTINUOUS_LAYERS` (layer 7c, duration, and `locked-in` set semantics for spell-created "all creatures get -X/-X until end of turn"), `SBA_ENGINE` (0/negative toughness), `DISTINCT_NAME_COUNT`, `TOKEN_DEFINITION` (red, Klingon Warrior, 2/1, haste), and copy-aware resolution.
- **PARTIAL:** `parseCardEffects` can see a `create_token` and a life effect but cannot compute X or apply a P/T effect; it must not be used here.

### Required tests

- X = 0: no change, no tokens.
- X = 5: creatures on the battlefield get -5/-5; no tokens; a 4/4 dies; a 6/6 survives at 1/1.
- X = 6: creatures on the battlefield get -6/-6; two red 2/1 Klingon Warrior tokens with haste are created and **survive** (the effect is locked to the pre-token set).
- Duplicate land names count once; 6 lands with only 5 names gives X = 5.
- A creature entering after resolution is **not** affected (locked-in set).
- A land that becomes a creature later in the turn is not affected.
- End-of-turn cleanup removes the effect but does not resurrect dead creatures.

---

## 3. Mindblade Render

- **scryfall_id:** `27e43b25-9a9e-4bfc-9589-77d1f53a3c4b`
- **Catalog:** `{1}{B}`, MV 2, Creature — Azra Warrior, 1/3, colors `B`, identity `B`, rare, TDC.
- **Oracle text (verbatim):**

```text
Whenever your opponents are dealt combat damage, if any of that damage was dealt by a Warrior, you draw a card and you lose 1 life.
```

### Required behavior

1. **Trigger event: combat damage dealt to one or more of your opponents.**
   - "Your opponents" means every opponent of the controller (multiplayer), not just one. One trigger per combat damage event in which at least one opponent is dealt combat damage; if several opponents are dealt combat damage in the same event, it is still one trigger.
   - Only **combat** damage to the **player** counts. Combat damage dealt to a planeswalker or battle that an opponent controls is dealt to that permanent, not to the opponent; it does not satisfy the trigger. Noncombat damage does not count.
   - Combat damage is dealt in one simultaneous event per combat damage step. With first strike/double strike there can be two events in a combat, so up to two triggers per combat (one per step that meets the condition).
   - The source of the damage can be any creature, controlled by anyone: the controller's Warrior, another opponent's Warrior, or a non-Warrior. The trigger checks the damage event, not who controls the source.
   - The source must be a Warrior **at the time the damage is dealt**. Record the source's creature types (including changeling) as part of the damage event; do not re-read current types later.
   - The trigger requires damage > 0. A 0-power Warrior (or damage fully prevented/replaced with no damage) does not trigger.
2. **Intervening if: "if any of that damage was dealt by a Warrior."**
   - Checked when the trigger would be put on the stack and again when it resolves. The condition is a fact about the recorded damage event; changing the source's types after the event does not change it. Use the event snapshot.
   - If false, no trigger at all (not a trigger that does nothing).
3. **Effect: you draw a card and you lose 1 life.**
   - "You" is the controller of Mindblade Render at the time the trigger resolves (control-change after triggering matters for who draws/loses).
   - Draw first, then lose 1 life. Drawing from an empty library is an attempted draw; the life loss still happens; the draw-from-empty SBA then applies. Life loss is not damage and cannot be prevented by damage prevention.
   - Multiple Mindblade Renders (or copies of the trigger) each trigger separately and each causes a separate draw + 1 life loss.
4. **Source independence.** The Render must be on the battlefield when the combat damage event happens. If it leaves after triggering, the ability still resolves. If it enters after the damage event, no retroactive trigger.
5. **No target.** The ability targets nothing.

### Human and bot requirements

- **Human:** after each combat damage step, automatically create one trigger per qualifying event; show the event (which opponents, which sources were Warriors) and resolve draw + life loss. If the human controls the Render and an opponent's Warrior damages another opponent, the human still draws/loses.
- **Bot:** the bot combat resolver must emit the same damage-event records (including source types and recipient identity) so the bot's Render triggers; bot must apply draw + 1 life loss to itself; bot must not trigger on damage to planeswalkers/battles or on noncombat damage.
- **Both:** APNAP ordering when multiple triggers (including other players' triggers) go on the stack; the bot has no priority model, so the shared resolver must still order them.

### Edge cases

- A Warrior deals combat damage to two opponents in the same event: one trigger, one draw, one life loss (not two).
- First strike and regular damage: two separate events → up to two triggers.
- A Warrior deals combat damage to a planeswalker: no trigger for the planeswalker's controller (the player was not dealt damage).
- An opponent's Warrior damages your other opponent: your Render triggers (damage was dealt to your opponent by a Warrior).
- The damage source is no longer a Warrior at resolution: the recorded event still qualifies.
- The source is a changeling (all creature types): it is a Warrior.
- Damage is prevented in full: no damage event → no trigger.
- Damage is replaced (e.g. doubled): still damage dealt by a Warrior → trigger.
- Mindblade Render itself is a Warrior and can satisfy its own condition when it damages an opponent.
- If the Render leaves the battlefield after triggering, the trigger still resolves; "you" is its controller at resolution.
- If a trigger is copied, the copy also draws and loses 1 life for its controller.
- If the controller has 1 life and the trigger resolves, they lose 1 and the SBA applies after resolution.

### Primitives needed

- **EXISTS:** draw, life loss, creature type string checks (`Azra Warrior`), combat attack/block flow, card keywords.
- **MISSING:** `TRIGGER_ENGINE`, `COMBAT_DAMAGE_EVENTS` (per-step event with source-type snapshot and recipient identity), `COMBAT_STEPS` (first/double strike), and an APNAP/priority pass.
- **PARTIAL:** `defendAgainst` aggregates damage and loses source types; `parseCardEffects` would read "draw a card" and "lose 1 life" but would apply them unconditionally at cast, which is wrong.

### Required tests

- One Warrior deals combat damage to one opponent: one trigger, draw + lose 1.
- Two Warriors damage two opponents in the same step: one trigger, not two.
- First-strike Warrior and regular damage in two steps: two triggers.
- Warrior damages a planeswalker: no trigger.
- Non-Warrior damages an opponent: no trigger.
- Opponent's Warrior damages another opponent: your Render triggers.
- Damage prevented: no trigger.
- Render leaves after triggering: ability still resolves for its controller at resolution.
- Source changes type before resolution: event still qualifies.

---

## 4. Glademuse

- **scryfall_id:** `89a40dc1-3bd8-4c7e-9446-5abc8c1f6995`
- **Catalog:** `{2}{G}`, MV 3, Creature — Beast, 2/4, colors `G`, identity `G`, rare, C20.
- **Oracle text (verbatim):**

```text
Whenever a player casts a spell, if it's not their turn, that player draws a card.
```

### Required behavior

1. **Trigger event: a player casts a spell.**
   - Any player (controller, opponent, all multiplayer players) casting any spell: creature, instant, sorcery, artifact, enchantment, planeswalker, battle, commander, spell cast from hand/graveyard/exile/command zone, spell cast without paying its mana cost, adventure/foretell cast, spell cast during the resolution of another spell/ability.
   - Copies of spells are **not cast** and do not trigger. Putting a permanent onto the battlefield is not casting. Playing a land is not casting. Activating an ability is not casting.
   - A spell that is later countered still triggered on cast.
2. **Intervening if: "if it's not their turn."**
   - "Their" = the player who cast the spell. The condition is true when the caster is not the active player.
   - Checked when the trigger would be put on the stack and again at resolution. If the turn changes before resolution (rare, e.g. extra turns/effects), re-evaluate against the caster.
   - If the caster is the active player, no trigger at all.
3. **Effect: that player draws a card.**
   - The **caster** draws, not the controller of Glademuse. In multiplayer, an opponent who casts an instant on someone else's turn draws.
   - If the caster cannot draw (empty library), the draw is attempted and the draw-from-empty SBA applies after resolution.
   - Multiple Glademuses: each triggers on the same cast. Each trigger makes the caster draw one card, regardless of who controls that Glademuse. So N Glademuses → the caster draws N cards (N triggers; APNAP order for who puts them on the stack, but all draw for the caster).
4. **Source independence.** Glademuse must be on the battlefield at cast time. If it leaves after triggering, the trigger still resolves. If it enters after the cast, no trigger.
5. **No target.** The ability targets nothing.

### Human and bot requirements

- **Human:** when any player casts a spell, if that player is not the active player and this player controls a Glademuse, prompt/automatically draw for the caster. The human may be the caster (draw for themselves) or an opponent (the opponent draws). Show the trigger on the stack before the spell resolves.
- **Bot:** the bot must draw for itself when it casts on another player's turn, and must handle the human/other bot drawing when they cast on another player's turn. The bot must not trigger on its own turn, and must not trigger for copies/land plays/activations.
- **Both:** shared cast event must carry caster, active player, spell object and source zone so all Glademuses (any controller) can trigger.

### Edge cases

- Active player casts on their own turn: no trigger, even if an opponent controls Glademuse.
- Non-active player casts an instant on the active player's turn: every Glademuse triggers; the caster draws one per Glademuse.
- Two Glademuses controlled by different players: both trigger on the same cast; the caster draws two.
- Copying a spell does not trigger; casting a spell via "you may cast it without paying its mana cost" does.
- Casting a commander from the command zone triggers.
- Casting an adventure or foretold card triggers.
- A spell cast during the resolution of another spell triggers, but the trigger waits until a player would receive priority (it does not interrupt the current resolution).
- A land play, a token creation, a mana ability activation, or an ability activation does not trigger.
- If the caster loses the game before the trigger resolves, the trigger is removed (the player left); the draw does not happen.
- If the active player changes (extra turn) before resolution, re-check the intervening if.

### Primitives needed

- **EXISTS:** draw, life/zone state, spell casting/stack for the human, basic turn/phase tracking.
- **MISSING:** `TRIGGER_ENGINE` with cast events and intervening-if; per-player draw for an arbitrary player; multi-controller trigger collection; APNAP; cast-during-resolution timing.
- **PARTIAL:** `applyEffectsBatch` draws only for the human state; the bot has its own draw; there is no shared "draw for player X" primitive.

### Required tests

- Non-active player casts an instant: caster draws one.
- Active player casts a sorcery on their turn: no trigger.
- Two Glademuses, one per player, non-active player casts: caster draws two.
- Copy of a spell: no trigger.
- Cast during resolution: trigger resolves after the current effect.
- Glademuse leaves after triggering: trigger still resolves.
- Empty library: draw attempt and loss handled.

---

## 5. Dross Crocodile

- **scryfall_id:** `efd5c07e-4ece-4c8b-93c8-6abd7dd3a39a`
- **Catalog:** `{3}{B}`, MV 4, Creature — Zombie Crocodile, 5/1, colors `B`, identity `B`, common, 10E.
- **Oracle text (verbatim):** *(none — the catalog stores an empty `oracle_text`)*

### Required behavior

1. **Vanilla creature.** No abilities, no triggers, no static effects, no choices.
   - Correct base characteristics: 5/1, black, Creature — Zombie Crocodile, MV 4, cost `{3}{B}`.
   - Normal creature rules: enters untapped, has summoning sickness until its controller's next turn, taps to attack (unless it gains vigilance), can block, can be blocked, deals/receives combat damage, dies to 1 or more damage, can be targeted by creature removal, can be countered as a spell.
   - Its Zombie and Crocodile subtypes matter for type-based effects; its color matters for color-based effects.
2. **No parser debt.** Empty `oracle_text` must not produce phantom effects/triggers. `parseCardEffects` and `parsePhaseTriggers` already return `[]`; verify no other code assumes non-empty text.
3. **No new primitives.** This card is a control case for casting, combat, blocking, damage, summoning sickness and type/color queries.

### Human and bot requirements

- **Human:** cast/attack/block/target normally; show 5/1; apply counters and continuous modifiers; no special prompt.
- **Bot:** treat as an ordinary 5/1 attacker/blocker; its low toughness means it dies to any 1 damage; the bot's heuristic must not give it abilities it does not have.
- **Both:** verify that a card with no oracle text is not skipped by deck/parse logic.

### Edge cases

- Counters and anthems change its P/T normally (base 5/1 + counters/modifiers).
- Deathtouch damage of 1 kills it; indestructible (if granted) prevents destruction but not damage.
- It can block a 1/1 and survive (5 toughness vs 1 damage); it can be blocked and killed by any 1-power blocker.
- It has no evasion; menace/flying/etc. only from external effects.
- It is a Zombie and a Crocodile for tribal effects; it is black for color effects.
- If a continuous effect removes its creature type, it stops being a creature (type-changing edge).

### Primitives needed

- **EXISTS:** base card data, creature combat, casting, summoning sickness, type/color checks, counter P/T.
- **MISSING:** none specific to this card.
- **PARTIAL:** generic combat/SBA still need the shared engine for full rules parity, but no card-specific primitive is required.

### Required tests

- Cast for `{3}{B}`, enters untapped with summoning sickness.
- Attack for 5, block and trade correctly.
- Dies to 1 damage; survives 4 damage.
- Empty oracle text produces no effects/triggers.

---

## 6. Gollum, Silent Slinker // Meager Meal

- **scryfall_id:** `6cfaa182-3fec-4907-8814-b4d29c33cec3`
- **Catalog:** `{3}{B} // {B}`, MV 4 (creature face), `Legendary Creature — Halfling Horror // Sorcery — Adventure`, 4/3, colors `B`, identity `B`, common, HOB; `keywords` = `Menace`.
- **Oracle text (verbatim):**

```text
Menace (This creature can't be blocked except by two or more creatures.)
—
Put a +1/+1 counter on up to one target creature. Target player gains 2 life. (Then exile this card. You may cast the creature later from exile.)
```

### Required behavior

1. **Split/adventure card model.**
   - Two faces: front **Gollum, Silent Slinker** (Legendary Creature — Halfling Horror, `{3}{B}`, 4/3, menace) and back **Meager Meal** (Sorcery — Adventure, `{B}`).
   - From hand, the owner may cast either face, paying that face's cost, subject to normal timing (creature = sorcery speed; adventure = sorcery speed).
   - Per-face name, type line, mana cost, oracle text, color and CMC. The card's color identity is `B`; when cast as the adventure it is a black sorcery; when cast as the creature it is a black creature.
   - The existing flat `Card` row and `parseManaCostDetailed`'s front-face split are insufficient: they cannot select the adventure face, its cost, or its text.
2. **Creature face.**
   - 4/3 Legendary Halfling Horror with **menace**. Menace is a blocking restriction: the creature can't be blocked except by two or more creatures. Zero blockers is legal; exactly one blocker is illegal; two or more is legal.
   - Legendary: the legend rule applies (a player can't control two same-named legendary permanents; SBA chooses one to keep). Token copies matter.
   - No other abilities; normal combat.
3. **Adventure face (Meager Meal).**
   - Cast as a sorcery (main phase, empty stack, controller's turn) for `{B}`.
   - Targets chosen at cast: **up to one target creature** (0 or 1; optional) and **target player** (exactly one; mandatory). Both may be any legal creature/player, including the caster and their own creatures.
   - On resolution:
     a. If the creature target is still legal, put a +1/+1 counter on it. If it is illegal/absent, that part does nothing.
     b. The target player gains 2 life if still legal.
     c. Then exile this card instead of putting it into its owner's graveyard. The card is exiled face up. If the spell was countered, it goes to the graveyard and is not exiled.
   - Partial fizzling: if only the player target is illegal and the creature target is legal, the spell still resolves and buffs the creature; if only the creature target is illegal, the player still gains 2; if all targets are illegal, the spell is countered and not exiled.
   - "Up to one target creature" must allow choosing zero; the UI must not force a creature target.
4. **Adventure exile permission.**
   - While the card is exiled after resolving the adventure, its **owner** may cast the creature face from exile. This permission is tied to that exiled card and does not expire.
   - The creature may be cast later **in the same turn** (unlike foretell) or on a later turn, subject to normal creature timing and cost `{3}{B}`.
   - When cast from exile, it is a normal creature spell; if it resolves, it enters the battlefield and the "on an adventure" state ends. If it is countered or dies, it goes to the graveyard.
   - If the card moves to any other zone (hand, library, graveyard, etc.), the permission is lost; a new object in exile does not regain it.
   - If the adventure is copied, the copy is not a card and its "exile this card" does nothing; the original card still resolves and is exiled normally.
   - If the card is exiled by some other effect while on an adventure, the new exile is not the adventure exile; the permission is lost unless the effect explicitly grants it.
5. **Timing/priority.** Adventure and creature casts use the stack and normal priority. Menace is enforced during blocker declaration. The legend rule is an SBA.

### Human and bot requirements

- **Human:** face-selection UI on the card in hand (cast Gollum vs cast Meager Meal); multi-target UI with an optional creature and a mandatory player; correct mana per face; after resolution, show the card in exile with an "on an adventure" marker and a cast-creature action available to the owner only; enforce menace in blocker declaration; apply the legend rule.
- **Bot:** choose a face with the same rules; pick legal targets (including the option of zero creature targets); track the adventure-exile permission and cast the creature later; enforce menace when the bot blocks (needs two blockers or no block); obey the legend rule for its own copies.
- **Both:** the adventure must be cast only at sorcery timing; the creature from exile only at creature timing; no same-face text leakage.

### Edge cases

- Casting the adventure with zero creature targets is legal; only the player target is mandatory.
- The adventure's player target can be the caster or an opponent; the life gain follows the chosen player.
- If the creature target has hexproof and is controlled by an opponent, it is not a legal target for the caster (hexproof); shroud blocks all. Player targets can be shrouded (Ivory Mask).
- If the player target becomes illegal and the creature target is legal, the spell still resolves for the creature.
- If the creature target becomes illegal and the player target is legal, the spell still resolves for the player.
- If both become illegal, the spell is countered and is not exiled.
- Countering the adventure sends it to the graveyard, not exile; no cast-from-exile permission.
- Exiling the adventure card with another effect after resolution removes the adventure permission (new object).
- Casting the creature from exile the same turn is allowed; the creature can attack only if it has haste or was under control since the turn began (it does not have haste).
- Menace: if the defender has exactly one creature able to block, it cannot block; if it has two or more, it must declare at least two or can decline to block entirely (menace does not force blocking).
- Menace plus "must be blocked if able" / "can block any number" interactions: menace is an additional restriction; two or more blockers are required if the defender chooses to block.
- Legend rule: if a player controls Gollum and a token copy, choose one; the other goes to the graveyard.
- If the creature face is cast from exile and countered, the card goes to the graveyard; it cannot be cast again from exile.
- If the card is returned to hand while on an adventure, it can be cast normally from hand as either face; the old permission is gone.

### Primitives needed

- **EXISTS:** mana payment, sorcery/creature timing, +1/+1 counters (scalar), life gain, exile/hand/graveyard zones, legend-adjacent commander code (not the legend rule), basic targeting UI.
- **MISSING:** `ADVENTURE_FACES` (per-face model and face selection), `ADVENTURE_EXILE` (exile-instead-of-graveyard and cast-creature-from-exile permission, same-turn allowed), `TARGET_OPTIONAL` ("up to one"), `TARGET_SELECTOR` player targets and hexproof/shroud, `COMBAT_EVASION` menace enforcement, `LEGEND_RULE` SBA, and `TOKEN_DEFINITION`/`COPY_VALUES` for token-copy legend edges.
- **PARTIAL:** `parseCardEffects` would read the adventure text on the creature face and the menace line as effects; do not use it for split cards.

### Required tests

- Cast the creature face; cast the adventure face; verify per-face costs and timing.
- Adventure with zero creature targets and one player target.
- Adventure with one creature target and one player target; both effects apply.
- Partial fizzle: player target illegal; creature target legal (and vice versa).
- Countered adventure goes to graveyard; no exile permission.
- Resolved adventure exiles the card; owner can cast the creature from exile the same turn or later; opponent cannot.
- Return the exiled card to hand; permission is gone.
- Menace: zero blockers legal, one blocker illegal, two blockers legal.
- Legend rule with a token copy.
- Copy the adventure spell: copy does nothing when it resolves; original still exiles.

---

## 7. Cathedral Membrane

- **scryfall_id:** `07592731-68be-4218-bb2c-c2523c5a27f1`
- **Catalog:** `{1}{W/P}`, MV 2, Artifact Creature — Phyrexian Wall, 0/3, colors `W`, identity `W`, uncommon, NPH; `keywords` = `Defender`.
- **Oracle text (verbatim):**

```text
({W/P} can be paid with either {W} or 2 life.)
Defender
When this creature dies during combat, it deals 6 damage to each creature it blocked this combat.
```

### Required behavior

1. **Phyrexian mana payment.**
   - `{1}{W/P}`: the `{1}` is generic; the `{W/P}` may be paid with one white mana **or** 2 life, chosen by the player as a cost while casting.
   - The choice is made per cast. It is not a mana ability and does not use the stack. Paying 2 life is a cost payment, not damage; it can't be prevented. The spell is still white.
   - Legal only if the chosen payment is available: white mana available, or life total sufficient to pay 2 (if the engine requires life ≥ 2; verify the exact life-payment rule). If neither is available, the spell can't be cast.
   - If both are available, the player chooses; the bot needs a policy (prefer white unless life is low/white is needed for something else). Human UI must offer both.
   - The reminder text is not a rules text duplicate; the mana symbol itself carries the rule.
2. **Defender.** It can't attack; it can block normally (summoning sickness is irrelevant for blocking). `canCreatureAttack` already handles the "can't attack" part; blocking must remain legal.
3. **Triggered ability: dies during combat → 6 damage to each creature it blocked this combat.**
   - **Dies** = put into its owner's graveyard from the battlefield. Exile, bounce, tuck, or control change are not dying. If a replacement effect exiles it instead, it did not die and does not trigger.
   - **During combat** = anywhere in the combat phase: beginning of combat, declare attackers, declare blockers, first-strike combat damage, regular combat damage, end of combat. Dying in main phase 1 or main phase 2 does not trigger.
   - **"each creature it blocked this combat"** = the set of attackers this creature was declared as blocking during the current combat. Normally one; effects that let it block additional creatures can make it more. Track the block pairs persistently for the whole combat, not just the current step.
   - At resolution, deal 6 damage simultaneously to each creature in that set that is still a creature on the battlefield. Use object identity: a blocked creature that left and returned as a new object is not the one it blocked and takes no damage. A blocked token that ceased to exist takes no damage. A blocked creature that left combat but is still on the battlefield is still a creature it blocked this combat and takes the damage (the block happened).
   - The damage is dealt by Cathedral Membrane (last-known source if it is in the graveyard); it is not combat damage and does not target, so hexproof/shroud do not stop it. Protection from the source's qualities, damage prevention and indestructible still apply to the damage.
   - If it blocked nothing, the trigger still triggers on death during combat and does nothing.
   - The trigger goes on the stack after the death event/SBA. In the first-strike damage step it can resolve before the regular damage step; in the regular step it resolves after combat damage. Players get priority.
   - If the ability is countered, no damage. If it leaves the graveyard before resolution, the ability still resolves (it is independent once triggered).
4. **Legend/type/color.** Artifact creature, Wall, Phyrexian Wall, white, 0/3, defender. It deals 0 combat damage; its combat relevance is blocking and the death trigger.

### Human and bot requirements

- **Human:** offer both payment modes at cast; enforce defender; track block pairs; when it dies during combat, automatically put the trigger on the stack, show the blocked creatures, deal 6 to each and run SBAs; handle first-strike timing; show last-known source.
- **Bot:** evaluate both payments; block with it when profitable; the bot's combat resolver must track which attacker(s) it blocked and fire the trigger on death during combat, including the first-strike step; the bot must not fire the trigger outside combat; the bot must apply 6 damage to the correct blocker victims and handle protection/prevention.
- **Both:** the same block-pair and combat-phase state must be used by human and bot; no separate approximation.

### Edge cases

- Dies in main phase: no trigger. Dies in end of combat step: trigger.
- Dies during combat without blocking: trigger, empty set, no damage.
- Dies during combat after blocking: 6 damage to each blocked creature still on the battlefield.
- Blocked creature left the battlefield: no damage to it (not a creature); last-known identity check.
- Blocked creature left and returned as a new object: no damage.
- Blocked creature changed controllers: still the same object; take 6 damage (control is irrelevant).
- Blocked creature removed from combat but still on battlefield: still "blocked this combat"; takes 6.
- Dies in first-strike damage step: trigger can resolve before regular damage, possibly killing the attacker before it deals regular damage.
- Dies to a sacrifice/removal during combat: trigger.
- Exiled instead of dying (replacement): no trigger.
- Trigger countered: no damage.
- Blocked creature has protection from artifacts/white (the source is both): damage prevented.
- Blocked creature is indestructible: 6 damage marked, not destroyed.
- Blocked creature has "prevent all damage": no damage.
- Source is a token copy: the trigger works; damage source is the token's last-known characteristics; tokens cease to exist after leaving.
- Multiple blocked creatures (via an effect): all take 6.
- 0-power source: it deals 0 combat damage but the trigger deals 6 ability damage.
- If the creature is destroyed by damage simultaneously, the trigger still goes on the stack; the blocked creature may already be dead, in which case no damage to it.
- If the trigger's damage kills a creature, that creature's own death triggers happen.

### Primitives needed

- **EXISTS:** defender attack check, basic combat/block flow, damage application to a single creature, graveyard moves, counters (not needed), color/type data.
- **MISSING:** `PHYREXIAN_MANA`, `TRIGGER_ENGINE` (dies-during-combat with condition), `COMBAT_BLOCKS` (persistent blocked pairs and combat-phase flag), `DAMAGE_PREVENTION` (protection/indestructible), `COMBAT_STEPS` (first strike timing), and a simultaneous multi-creature damage primitive.
- **PARTIAL:** `defendAgainst` is a heuristic and does not record block pairs or death timing; `applyEffectsBatch` damage is single-target and card-damage only.

### Required tests

- Pay `{1}{W}`; pay `{1}` + 2 life; neither available: can't cast.
- Defender can't attack; can block.
- Dies during combat after blocking one creature: 6 damage to it.
- Dies during combat without blocking: trigger, no damage.
- Dies in main phase: no trigger.
- Blocked creature already dead at trigger resolution: no damage.
- Blocked creature returned as a new object: no damage.
- Dies in first-strike step: trigger resolves before regular damage.
- Blocked creature has protection from white/artifacts: damage prevented.
- Two blocked creatures (via effect): both take 6.

---

## 8. Chain of Plasma

- **scryfall_id:** `f94aa774-9036-4016-8880-4bde2710cb90`
- **Catalog:** `{1}{R}`, MV 2, Instant, colors `R`, identity `R`, uncommon, ONS.
- **Oracle text (verbatim):**

```text
Chain of Plasma deals 3 damage to any target. Then that player or that permanent's controller may discard a card. If the player does, they may copy this spell and may choose a new target for that copy.
```

### Required behavior

1. **Instant.** Cast any time the controller has priority, including on an opponent's turn and in response to other spells/abilities. Uses the stack.
2. **Target: "any target".**
   - Per CR 115.4, "any target" for a damage spell means a **player, creature, planeswalker or battle**. Noncreature permanents (artifacts, enchantments, lands) and spells are **not** legal targets. (Confirm the current battle wording against the installed rules snapshot; battles were added after the older mirror.)
   - The target is chosen as the spell is cast. It must be legal then and at resolution. Hexproof (opponents' spells), shroud, and protection from red are targeting restrictions; an illegal target counters the spell on resolution if no legal targets remain.
3. **Resolve: deal 3 damage.**
   - Player: loses 3 life (damage). Planeswalker: remove 3 loyalty; 0 → graveyard SBA. Battle: remove 3 defense counters; 0 → graveyard SBA. Creature: mark 3 damage; lethal → destroyed SBA.
   - Damage is dealt by Chain of Plasma (red source). Damage prevention/replacement and protection apply. If the damage is fully prevented, no damage is dealt, but the "then" clause still refers to the target (see below).
4. **"Then that player or that permanent's controller may discard a card."**
   - The chooser is:
     - the player who was targeted, if the target was a player ("that player"); or
     - the controller of the targeted permanent at resolution ("that permanent's controller"), using last-known information if the permanent left the battlefield (e.g., it died from the 3 damage) — the last controller still gets the choice.
   - The discard is optional, from hand. If the player has no cards in hand, they can't discard. It is an effect, not a cost, and uses no stack. It can be done by the spell's controller or by an opponent (the targeted player/controller makes the choice).
   - If the target was a permanent that has left the battlefield and has no controller/last-known controller, the clause does nothing.
   - If the target was a player who left the game, the clause does nothing.
   - If the target was a permanent whose controller changed, the current controller chooses.
5. **"If the player does, they may copy this spell and may choose a new target for that copy."**
   - Both the copy and the retarget are optional. If the player discards, they may decline to copy. If they copy, they may keep the original target or choose a new legal "any target".
   - The copy is put on the stack by the player who discarded and is controlled by that player. It is a copy of Chain of Plasma (same text/cost/color), not cast. It can be countered; it ceases to exist when it leaves the stack (not put into a graveyard).
   - If the player chooses a new target, it must be legal. If they keep the original target and it is now illegal, the copy is countered on resolution (no damage, no discard/copy). If they choose a new legal target, the copy resolves normally.
   - The copy has its own "then that player…" clause; the chain can continue indefinitely as long as players keep discarding and copying. The bot needs a loop cap/termination policy; the rules allow an unbounded loop, but tournament shortcuts and practical caps apply.
   - If the original target is a permanent that left the battlefield (e.g., it died to the 3 damage), the copy retains that target only if the player does not choose a new one; that target is illegal and the copy is countered on resolution. The player should be prompted to choose a new target.
6. **Choice ownership.** The discard/copy decision belongs to the damaged player or the permanent's controller, not to Chain of Plasma's controller. In a human-vs-bot game, the bot may be the chooser when the human casts Chain of Plasma at a bot's permanent/player, and vice versa.

### Human and bot requirements

- **Human:** target picker restricted to players/creatures/planeswalkers/battles; enforce hexproof/shroud/protection; after damage, prompt the correct player (human or opponent) to discard; if they discard, prompt for optional copy and optional new target; put the copy on the stack with the chosen target; show copy objects.
- **Bot:** choose a legal target; after damage, the bot (if it is the damaged player/controller) decides whether to discard and copy; choose a new target; handle being the caster and having the opponent decide; cap the chain; the bot must not treat the copy as a cast (Glademuse/Mindblade triggers do not fire for copies).
- **Both:** copy object lifecycle, last-known controller for a dead permanent, illegal-target recheck, and damage to planeswalkers/battles.

### Edge cases

- Target creature dies from the 3 damage: its last-known controller may still discard (and copy).
- Target permanent is exiled: last-known controller may still discard.
- Target permanent changes controllers: the new controller chooses.
- Target player has no hand: no discard, no copy.
- Target player discards but declines to copy: no copy.
- Copy with no new target and the original target is now illegal: copy countered.
- Copy with a new target: legal if the new target is legal.
- Copy chain: each copy can target a new player/creature; the chain can loop.
- Target has hexproof from the caster (opponent's creature): illegal.
- Target has shroud: illegal for everyone.
- Target has protection from red: illegal; if gained after targeting, it becomes illegal and the spell is countered.
- Damage prevented: the discard/copy clause still refers to the target; confirm the interaction (the card does not condition the clause on damage being dealt).
- Target is an enchantment/artifact/land: illegal for "any target" (CR 115.4).
- Target is a spell: illegal for damage.
- Target is a battle: legal; damage removes defense counters; its controller chooses.
- Target is a planeswalker: legal; damage removes loyalty; its controller chooses; if it dies, last-known controller chooses.
- The caster targets themselves: they make the discard/copy choice.
- The caster targets their own creature: the caster chooses.
- If the target is a token creature that dies, last-known controller (if the rules use LKI for a token that ceased to exist) — verify; if no LKI, no choice.
- If the copied spell's target is the same as the original and both resolve, the damage is dealt twice.
- If the player who may copy is not the controller of the copy? The copier controls the copy.

### Primitives needed

- **EXISTS:** instant timing, mana payment, basic damage to a permanent/player path in the human UI, stack for cards, countering, life loss, planeswalker loyalty (scalar), basic discard state.
- **MISSING:** `TARGET_ANY` (player/creature/planeswalker/battle only), `TARGET_SELECTOR` with hexproof/shroud/protection, `SPELL_COPY` (copy object + optional new targets + lifecycle), `CHOICE_AFFECTED_PLAYER` (optional discard/copy by the damaged player/controller), `LKI`/last-known controller for a dead permanent, `DAMAGE_PLANESWALKER_BATTLE` (battle support; planeswalker partial), `DAMAGE_PREVENTION`, and a bot chain-termination policy.
- **PARTIAL:** `getTargetingSpec`/`PendingTargetState` only handle one permanent/player damage target and do not support copy or optional discard.

### Required tests

- Damage to a player: 3 life lost; that player may discard; if they do, they may copy with a new target.
- Damage to a creature that dies: last-known controller may discard/copy.
- Damage to a planeswalker that dies: last-known controller may discard/copy.
- Damage to a battle: defense counters; controller may discard.
- Target gains protection/hexproof after targeting: spell countered.
- Copy with no new target and dead original: countered.
- Copy with a new target: resolves.
- Chain of 3+ copies: all damage/choices resolve correctly; bot terminates.
- No hand: no discard, no copy.
- Declines copy after discarding: no copy.

---

## 9. Chani, Blade of Sietch Tabr

- **scryfall_id:** `6eb17c62-1ba0-4d5f-8947-ff04e09f0b84`
- **Catalog:** `{3}{R}{G}`, MV 5, Legendary Creature — Human Warrior, 3/3, colors `G,R`, identity `G,R`, mythic, SLD; `keywords` = `Double strike`, `Landfall`.
- **Oracle text (verbatim):**

```text
Double strike
You may play an additional land on each of your turns.
Landfall — Whenever a land you control enters, put a +1/+1 counter on target creature. If that land is a Desert, that creature gains vigilance, hexproof, and haste until end of turn.
```

### Required behavior

1. **Double strike.**
   - Chani deals combat damage in both the first-strike combat damage step and the regular combat damage step.
   - If it is blocked, damage assignment is repeated in each step; blocked-creature tracking and damage events must be per step.
   - If it dies in the first-strike step, it does not deal regular damage. If it gains/loses double strike mid-combat, apply at the time of each damage step.
   - Its combat damage triggers (for other cards) fire in each step.
2. **Static: "You may play an additional land on each of your turns."**
   - While Chani is on the battlefield, its controller may make one additional land drop on each of their own turns. This is optional; they may play 0, 1, or 2 lands (base 1 + 1 additional).
   - Only on that controller's turns; it does not allow land drops on opponents' turns.
   - It applies from the moment Chani is on the battlefield. If Chani enters after the controller has already played a land this turn, they may still play the additional land (the new limit is 2). If Chani leaves after they have played lands, the lands stay; the limit for future play that turn drops back.
   - Multiple additional-land effects stack (e.g. Chani + Exploration = 3).
   - This is a static permission, not a triggered ability; no stack.
3. **Landfall trigger.**
   - Event: a land enters the battlefield under the controller's control ("a land you control enters"). Any zone of origin (hand land drop, library, graveyard, exile, command, token creation). One trigger per entering land; if multiple lands enter simultaneously, one trigger per land.
   - If a land enters under another player's control, no trigger, even if control later changes. If a land enters under your control and control changes later, it already triggered.
   - Chani must be on the battlefield when the land enters. If Chani enters simultaneously with lands, the trigger-checking order for simultaneous entries must be handled correctly (do not drop the trigger).
   - The trigger goes on the stack; target is chosen when the trigger is put on the stack, **not** when the land enters. "Target creature" is mandatory and can be any creature (yours or an opponent's, including Chani itself).
   - If there are no creatures on the battlefield when the trigger would be put on the stack, the ability is removed and does not resolve. If the target is illegal at resolution, the ability does not resolve (fizzle); the Desert bonus also does not happen.
   - On resolution:
     a. Put a +1/+1 counter on the target creature if it is still a legal creature.
     b. If the land that caused the trigger is a **Desert** (land subtype; use current characteristics at resolution, or last-known if the land left), the same target creature gains vigilance, hexproof, and haste until end of turn.
   - "If that land is a Desert" is an effect condition evaluated at resolution, not an intervening-if (it is not at the start of the ability). If the land gained/lost the Desert subtype before resolution, use its characteristics at resolution; if it left the battlefield, use last-known information.
   - The keyword grants are layer 6 continuous effects with a duration until end of turn. They apply to the target creature (even if it changes controllers). Haste makes it able to attack/use {T} despite summoning sickness; vigilance means attacking doesn't tap it; hexproof means opponents can't target it with spells/abilities (its controller still can).
   - If the target already has those keywords, redundant. If it loses them later, only the grants are removed.
   - Landfall is an ability word with no rules meaning; the trigger is the actual ability.
4. **Legendary.** The legend rule applies. Token copies and multiple Chandis are SBAs.
5. **Combat/timing.** Double strike interacts with the landfall grants: if a land enters before combat and Chani/another creature gains haste, it can attack; vigilance prevents the attack tap; hexproof protects from removal. All are until end of turn.

### Human and bot requirements

- **Human:** show the extra land drop on the human's turn (limit 2 while Chani is out, stacking); auto-create the landfall trigger on every land entry under the human's control, prompt for a mandatory creature target, apply the counter and (if Desert) the three keywords until end of turn; show the keywords in combat/targeting; double strike in combat.
- **Bot:** the bot's land-drop logic must use the dynamic limit (play up to 2 on its turn when it controls Chani); the bot must fire landfall on its own land entries (including land-search/ramp), choose a legal creature target, apply counter + Desert bonuses, and use the granted keywords in combat/targeting; the bot must handle double strike in both damage steps.
- **Both:** the landfall trigger is shared by all lands entering under the controller's control, not just land drops; the extra-land permission is per controller and per turn; the Desert check is a subtype check.

### Edge cases

- Chani enters after the land drop: the controller can still play the additional land that turn.
- Chani leaves after the controller played two lands: no reversal; the limit drops to 1 for the rest of the turn.
- Multiple additional-land effects stack.
- Land enters on an opponent's turn under your control (e.g. an effect puts a land onto the battlefield under your control during their turn): landfall triggers; the extra land play permission only applies on your turns, but the land entry still triggers.
- Multiple lands enter simultaneously: one trigger per land, each with its own target choice; they can target the same or different creatures.
- Land enters under your control but is not a Desert: counter only.
- Land is a Desert: counter + vigilance/hexproof/haste on the same target.
- The land leaves before resolution: use last-known Desert status.
- The land changes subtype before resolution: use current characteristics (verify).
- No creatures at trigger time: no trigger/removed; no effect.
- Target becomes illegal (leaves/dies/ceases to be a creature): fizzle; no counter, no keywords.
- Target changes controllers: keywords stay on the creature; hexproof protects from its controller's opponents, not its controller.
- Target is an opponent's creature: legal; it gets the counter and keywords; hexproof then protects it from you (its controller's opponents) — a real drawback.
- Chani itself can be the target; if the land is a Desert, Chani gains vigilance/hexproof/haste until end of turn.
- Chani is legendary: a second Chani (or token copy) triggers the legend rule.
- Double strike and first-strike removal: if Chani dies in the first-strike step, no regular damage.
- Haste from the landfall grant lets a summoning-sick creature attack that turn; vigilance means it doesn't tap; hexproof does not stop non-targeted effects.
- The keyword grants expire at end of turn even if Chani leaves.

### Primitives needed

- **EXISTS:** +1/+1 counters (scalar), life/zone state, basic land play, basic combat, keyword string checks (double strike is in `keywords` but not implemented in combat), land-search/ETB handling for lands, commander/legend scaffolding (not the legend rule).
- **MISSING:** `COMBAT_STEPS` (double strike), `LAND_PLAY_LIMIT` (dynamic extra land drop), `LANDFALL_EVENT` (land-you-control-enters event, one per land), `TRIGGER_ENGINE` (trigger with a target chosen on the stack), `KEYWORD_GRANT_EOT` (vigilance/hexproof/haste until end of turn), `SUBTYPE_DESERT`, `LEGEND_RULE`, `TARGET_SELECTOR` (creature targets, hexproof/shroud for the grant), and `CONTINUOUS_LAYERS` (layer 6 grants with duration).
- **PARTIAL:** `cardHasKeyword` reads the `keywords` field but no engine uses double strike; `canPlayCardNow` hardcodes one land; `entersTappedInfo`/land search do not emit landfall events.

### Required tests

- Chani on battlefield: controller may play 2 lands on their turn; 3 with a second extra-land effect; 1 on opponents' turns.
- Chani enters after the first land: second land still playable.
- Chani leaves after 2 lands: no rollback; future limit 1.
- Land drop under control triggers landfall; land entering from library/graveyard/exile triggers.
- Land entering under an opponent's control does not trigger.
- Multiple lands entering at once: multiple triggers.
- No creatures: trigger removed; no effect.
- Target illegal at resolution: fizzle.
- Desert land: target gets +1/+1 counter and vigilance/hexproof/haste until end of turn; non-Desert: counter only.
- The granted keywords expire at end of turn; hexproof blocks opponent targeting; vigilance prevents attack tap; haste lets a summoning-sick creature attack.
- Double strike: damage in both steps; death in first-strike step prevents regular damage.
- Legend rule with a token copy.

---

## 10. The Foretold Soldier

- **scryfall_id:** `93391c14-a22c-4223-a980-5f98350c6a99`
- **Catalog:** `{2}{G}{G}`, MV 4, Creature — Alien Zombie Soldier, 6/6, colors `G`, identity `G`, rare, WHO; `keywords` = `Foretell`.
- **Oracle text (verbatim):**

```text
This creature must be blocked if able.
This creature can't be blocked by more than one creature.
Whenever this creature deals damage, exile it face down. It becomes foretold.
Foretell {1}{G} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)
```

### Required behavior

1. **Static: "This creature must be blocked if able."**
   - A blocking requirement on the defending player: if the defending player controls at least one creature that could legally block this creature, they must declare at least one blocker for it. "If able" means if a legal block exists considering tapped/untapped, "can't block", flying/reach, protection (protection from a quality includes "can't be blocked by creatures with that quality"), and other restrictions.
   - It does not force a specific blocker; the defender chooses among legal blockers. If the defender has no legal blocker, no requirement. If blocking would be suicidal, they still must block if able (the requirement is mandatory, not optional).
   - Combined with the next ability, if able, exactly one creature must block it (at least one by the requirement, at most one by the restriction).
   - Multiple "must be blocked if able" attackers and other blocking requirements can conflict; the defender must satisfy as many requirements as possible (CR 509.1c). This card alone requires one.
2. **Static: "This creature can't be blocked by more than one creature."**
   - A blocking restriction: no more than one creature may be declared as blocking it. Declaring two or more is illegal. Effects that allow a creature to block additional creatures or any number still cannot exceed one for this creature.
   - Zero blockers is legal unless the "must be blocked if able" requirement applies (then at least one).
   - Menace-like wording but not menace: it is a maximum, not a minimum of two.
3. **Triggered: "Whenever this creature deals damage, exile it face down. It becomes foretold."**
   - Event: this creature deals damage — combat damage or noncombat damage from any source/effect that causes it to deal damage (fight, "deals damage equal to its power", etc.). It triggers once per damage event in which it deals damage; if it deals damage to multiple recipients simultaneously, one trigger; if it deals damage in two separate steps (first strike/double strike if granted), two events/triggers.
   - Damage must actually be dealt (> 0) after prevention/replacement; if fully prevented, no trigger.
   - The trigger goes on the stack. On resolution, if the source permanent is still on the battlefield, exile it face down. If it has left the battlefield (e.g., it died from simultaneous combat damage), the ability does nothing: "exile it" cannot find the source permanent, and the card in the graveyard is a new object. Do not exile it from the graveyard.
   - The exiled card is **face down**; its owner may look at it, opponents may not. It has no characteristics while face down in exile.
   - "It becomes foretold." The exiled card gains the foretold designation, which enables casting it for its foretell cost. This is a special designation, not a keyword on the battlefield.
   - If the source is a token copy, "exile it" exiles the token; the token ceases to exist and cannot become foretold or be cast (it is not a card).
   - If the source is a copy of a card (not the actual card), the copy's face-down exile/foretell behavior depends on copiable values; the physical card in exile is not The Foretold Soldier and may not have foretell. Handle with the copy-values model; do not grant a foretell cost to a card that does not have it.
   - If the trigger is countered, no exile.
4. **Foretell.**
   - Foretell is a keyword ability with two parts:
     a. **Special action from hand:** during the controller's turn, they may pay `{2}` and exile the card from their hand face down. This is a special action (no stack, any time they have priority on their turn). The card becomes foretold. (This is the normal foretell path; the Soldier's trigger is another way to become foretold.)
     b. **Cast later:** on a **later turn** than the turn it became foretold, the card's owner may cast it from exile for its foretell cost `{1}{G}`. It is revealed as it is cast. A creature spell so cast uses normal creature timing (sorcery speed) and the stack. "Later turn" means a turn after the turn it became foretold; it cannot be cast on the same turn it became foretold.
   - Once cast, the card leaves exile and is a normal creature spell; if it resolves, it enters the battlefield face up; if countered/dies, it goes to the graveyard.
   - If the card moves to another zone, the foretold designation and the cast permission are lost (new object). A face-down exiled card that is returned to hand can be cast normally or foretold again.
   - The foretell cost is an alternative cost; the card's printed cost `{2}{G}{G}` is not paid when cast via foretell. There is no other permission to cast it from exile.
   - Face-down exile and hidden information: opponents must not see the card's identity or be able to target it as a known card; the owner sees it and gets the cast action on later turns.
5. **Combat.** 6/6 with no evasion keywords of its own; must-be-blocked/max-one are the only combat abilities. Normal summoning sickness, attack tap, blocking, damage.

### Human and bot requirements

- **Human:** enforce the blocking requirement in the declare-blockers UI (if a legal blocker exists, require one; if none, allow no block) and the max-one restriction (reject two). On damage, show the trigger, exile the card face down, mark it foretold; hide the identity from opponents; on later turns, offer the foretell cast to the owner only; cast for `{1}{G}` at creature timing; reveal on cast.
- **Bot:** when defending, the bot must block this attacker with exactly one legal blocker if able (not zero); if it has multiple legal blockers, choose one by policy; if none, no block. The bot must not declare two. When the bot controls the Soldier, it must handle the damage trigger, face-down exile/foretold tracking, and later foretell cast. The bot must not foretell-cast on the same turn it became foretold.
- **Both:** object identity for "exile it" (do nothing if it left the battlefield), face-down hidden information, foretold turn tracking, and the foretell alternate cost. The same block requirement/restriction must apply to human and bot.

### Edge cases

- The Soldier dies from simultaneous combat damage: the damage trigger goes on the stack, but at resolution it is in the graveyard, so "exile it" does nothing; it stays in the graveyard.
- The Soldier deals damage and survives: it is exiled face down and foretold; it is no longer on the battlefield (attachments fall off; combat ends for it).
- The Soldier deals noncombat damage (fight/effect): same trigger.
- Damage fully prevented: no trigger.
- Damage dealt to a player/creature/planeswalker/battle: all trigger; the trigger does not care about the recipient.
- Multiple damage events in one turn: multiple triggers; the first to resolve exiles it; later triggers can't find it.
- The trigger is countered: it stays on the battlefield.
- The Soldier is exiled face down, then the game returns it to hand: the foretold permission is lost; it can be cast normally or foretold from hand.
- The Soldier is exiled face down and the owner leaves the game: the card leaves with them; no cast.
- The Soldier is a token copy: it is exiled and ceases to exist; no foretold/cast.
- The Soldier is a copy of a card: check copiable values/foretell; do not give the physical card a foretell cost it doesn't have.
- Face-down exiled cards: opponents can't see or target them as known cards; effects that exile face-down cards/move them apply.
- Foretell same-turn: illegal; later turn only.
- Foretell cast is a creature spell: sorcery timing; can be countered; if it resolves, it is a new object with summoning sickness (unless it has haste, which it doesn't).
- The Soldier's own mana cost/cost is `{2}{G}{G}`; foretell cost is `{1}{G}`; both are paid only in their respective paths.
- Must-be-blocked: if the only legal blocker is tapped or has "can't block", the requirement is off. If the defender has a creature with flying/reach and the Soldier has no flying, only flying/reach can block; if none, no requirement.
- Max-one: a creature with "can block any number of creatures" still can't make two blockers for this creature; two blockers are illegal.
- Multiple must-be-blocked attackers: satisfy as many as possible; the engine must not force an impossible double block.
- The Soldier can be blocked by one creature; it cannot be blocked by two, even if the defender wants to chump with two.
- If the Soldier gains menace or "can't be blocked", the abilities combine with these restrictions; resolve restrictions/requirements in the declare-blockers step.

### Primitives needed

- **EXISTS:** base creature/combat/casting/summoning sickness, `cardHasKeyword` for `Foretell` (display only), basic exile/hand/graveyard zones, mana payment.
- **MISSING:** `COMBAT_EVASION` (must-be-blocked requirement + max-one restriction + conflict resolution with other requirements), `TRIGGER_ENGINE` (deals-damage event, source-on-battlefield check, LKI), `FACE_DOWN_EXILE` (hidden information), `FORETELL` (special action, foretold designation, alternate cost, later-turn restriction, cast-from-exile), `COPY_VALUES` (token/copy edges), `SBA_ENGINE` (legend/lethal), and `DAMAGE_PREVENTION` (prevented damage → no trigger).
- **PARTIAL:** `getTargetingSpec`/effects do not model damage events or face-down cards; `botEngine` has no block-requirement enforcement.

### Required tests

- Must-be-blocked: defender with a legal blocker must block; without one, may decline; exactly one blocker (two is illegal).
- Max-one: two blockers rejected; one accepted; zero accepted when no requirement applies.
- Damage trigger: combat damage, noncombat damage, multiple recipients, first-strike/double-strike two events.
- Soldier dies from the same damage: trigger does nothing; stays in graveyard.
- Soldier survives: exiled face down, foretold; not on battlefield.
- Prevented damage: no trigger.
- Trigger countered: no exile.
- Foretell same turn: rejected; later turn: allowed for `{1}{G}`; reveal on cast.
- Return the foretold card to hand: permission lost.
- Token copy: no foretold/cast.
- Face-down information: opponent cannot see/identify.
- Copy/copiable-values edge: no illegal foretell cost.

---

## Cross-card summary of missing primitives

The following must be built as shared primitives (one implementation used by both the human table and the bot seats) before any of these ten cards can be promoted beyond `audited`. IDs match the catalog above; the cards that need each are noted.

1. **`TRIGGER_ENGINE`** — generic triggered-ability framework: event registration, trigger-to-stack, APNAP ordering, intervening-if at trigger and resolution, source-on-battlefield check, last-known information, one-shot/delayed triggers. (Ivory Mask not; Destruction no; **Mindblade Render, Glademuse, Cathedral Membrane, Chani, The Foretold Soldier** yes.)
2. **`EVENTS_ZONE_CHANGE`** — general enters/leaves/dies/sacrifice/discard/cast events with source identity and origin zone. (Mindblade Render, Glademuse, Cathedral Membrane, Chani, The Foretold Soldier.)
3. **`CONTINUOUS_LAYERS`** — CR 613 layer engine: layer 6 ability grants, layer 7c P/T, timestamps/dependencies, durations, and correct **locked-in vs. dynamically reapplied** set semantics (e.g. The Destruction of Praxis's -X/-X does not affect tokens created by the same resolution). (The Destruction of Praxis, Ivory Mask, Chani.)
4. **`STATIC_PLAYER_EFFECTS`** — player-level continuous abilities and permissions (player shroud, additional land drops, cast permissions). (Ivory Mask, Chani.)
5. **`TARGET_SELECTOR`** — general target selection/legality for players, creatures, planeswalkers, battles and other permanents, with shroud/hexproof/protection and resolution rechecks. (Ivory Mask, Gollum, Chain of Plasma, Chani.)
6. **`TARGET_OPTIONAL`** — "up to one target", zero-target choices, multi-target spells, partial fizzling. (Gollum.)
7. **`TARGET_ANY`** — "any target" = player, creature, planeswalker or battle only (CR 115.4); excludes noncreature permanents and spells. (Chain of Plasma.)
8. **`ACTIVATION_COSTS_COMPOSITE`** — mana + tap + sacrifice/discard cost activation with candidate choice, cost-time payment and LKI. (No card in this slice uses an activated ability; required by the shared engine for parity with adjacent slices; flag as shared infrastructure.)
9. **`LKI_TOUGHNESS`** — last-known toughness for sacrificed/leaving permanents, including negative toughness and counters. (No card in this slice; shared infrastructure.)
10. **`COMBAT_STEPS`** — first-strike and regular damage steps, double strike. (Mindblade Render, Chani, Cathedral Membrane timing.)
11. **`COMBAT_DAMAGE_EVENTS`** — per-step damage event with recipient (player vs permanent), amount > 0, source, source type snapshot and combat flag. (Mindblade Render, Chani.)
12. **`COMBAT_BLOCKS`** — persistent block pairs, "creatures it blocked this combat", combat-phase death detection, remove-from-combat, end-of-combat. (Cathedral Membrane, Chani, The Foretold Soldier.)
13. **`COMBAT_EVASION`** — menace, must-be-blocked-if-able, can't-be-blocked-by-more-than-one, flying/reach, protection-based blocking, requirement conflict resolution. (Gollum, The Foretold Soldier; Cathedral Membrane blocking.)
14. **`SPELL_COPY`** — copy a spell on the stack, controller, optional new targets, copy ceases to exist, copy chains. (Chain of Plasma.)
15. **`CHOICE_AFFECTED_PLAYER`** — resolution-time choices owned by the damaged player/permanent controller, not the spell's controller. (Chain of Plasma.)
16. **`ADVENTURE_FACES`** — split/adventure face model with per-face name/cost/type/oracle and cast-face selection. (Gollum.)
17. **`ADVENTURE_EXILE`** — exile-instead-of-graveyard, "on an adventure" permission, cast the creature from exile (same turn allowed), permission loss on zone change. (Gollum.)
18. **`FORETELL`** — foretell special action, face-down exile, foretold designation, alternate cost, later-turn restriction, reveal on cast. (The Foretold Soldier.)
19. **`FACE_DOWN_EXILE`** — face-down exiled card with owner-only identity/hidden information. (The Foretold Soldier.)
20. **`PHYREXIAN_MANA`** — pay the colored mana or 2 life for `{W/P}`-style symbols. (Cathedral Membrane.)
21. **`TOKEN_DEFINITION`** — arbitrary token name, colors, types/subtypes, P/T, keywords, controller; tokens cease to exist. (The Destruction of Praxis; Gollum legend-copy edge.)
22. **`SBA_ENGINE`** — toughness ≤ 0, lethal marked damage, legend rule, draw from empty library, life ≤ 0, commander damage, with priority. (The Destruction of Praxis, Gollum, Chani, The Foretold Soldier.)
23. **`DAMAGE_PREVENTION`** — prevention/replacement, protection (DEBT), indestructible, "can't be dealt damage". (Cathedral Membrane, Chain of Plasma, The Foretold Soldier, The Destruction of Praxis SBA.)
24. **`DAMAGE_PLANESWALKER_BATTLE`** — damage to planeswalkers (loyalty) and battles (defense counters), including last-known controller for the discard clause. (Chain of Plasma.)
25. **`DISTINCT_NAME_COUNT`** — count differently named permanents under a controller. (The Destruction of Praxis.)
26. **`LANDFALL_EVENT`** — "a land you control enters", one trigger per land, control at entry, simultaneous-entry handling. (Chani.)
27. **`LAND_PLAY_LIMIT`** — dynamic per-turn land drops with stackable additional-land permissions. (Chani.)
28. **`KEYWORD_GRANT_EOT`** — grant vigilance/hexproof/haste to a creature until end of turn and integrate with combat/targeting/tapping. (Chani.)
29. **`SUBTYPE_DESERT`** — `Desert` land-subtype query, including changes and last-known information. (Chani.)
30. **`LEGEND_RULE`** — same-named legendary permanents SBA. (Gollum, Chani, The Foretold Soldier.)
31. **`COPY_VALUES`** — copiable values/token copies for "exile it" and foretell edges. (The Foretold Soldier; Gollum legend-copy.)

Implementation order suggested by dependencies: SBA/counters and layers → trigger engine + zone-change/damage/landfall events →
combat steps/blocks/evasion/damage events → targeting (players/any/optional) → spell copy/affected-player choices →
adventure and foretell/face-down → phyrexian mana and token definition.

---

## Coverage of this slice

| # | Name | scryfall_id | Audit result |
|---|------|-------------|--------------|
| 1 | Ivory Mask | `b02422f7-728b-481b-9eb1-34d17c696ce6` | audited (not implemented) |
| 2 | The Destruction of Praxis | `3d33ac2a-73a9-4804-bf9f-c8cf4eea1c76` | audited (not implemented) |
| 3 | Mindblade Render | `27e43b25-9a9e-4bfc-9589-77d1f53a3c4b` | audited (not implemented) |
| 4 | Glademuse | `89a40dc1-3bd8-4c7e-9446-5abc8c1f6995` | audited (not implemented) |
| 5 | Dross Crocodile | `efd5c07e-4ece-4c8b-93c8-6abd7dd3a39a` | audited (not implemented) |
| 6 | Gollum, Silent Slinker // Meager Meal | `6cfaa182-3fec-4907-8814-b4d29c33cec3` | audited (not implemented) |
| 7 | Cathedral Membrane | `07592731-68be-4218-bb2c-c2523c5a27f1` | audited (not implemented) |
| 8 | Chain of Plasma | `f94aa774-9036-4016-8880-4bde2710cb90` | audited (not implemented) |
| 9 | Chani, Blade of Sietch Tabr | `6eb17c62-1ba0-4d5f-8947-ff04e09f0b84` | audited (not implemented) |
| 10 | The Foretold Soldier | `93391c14-a22c-4223-a980-5f98350c6a99` | audited (not implemented) |
