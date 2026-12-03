# Batch 6 — Slice 4 rules audit (coverage rows 531–540)

- **Scope:** `database/card-rules/coverage.csv`, data rows **531–540** (1-based, header excluded; file lines 532–541). Ten cards, all `batch = 6`.
- **Source of card data:** local catalog `storage/app/database.sqlite` (`cards` table, read via `node:sqlite`, read-only). Oracle text, type line, mana cost, P/T, colors, color identity and keywords below are exactly as stored in that catalog.
- **Method:** rules requirements derived from the printed Oracle text and the Comprehensive Rules. No app code was modified. `coverage.csv` statuses were not changed.
- **Status legend for primitives:**
  - `EXISTING` — a reusable helper is present and shared by the tabletop and/or bot.
  - `PARTIAL` — a helper exists but is name-gated, single-card, not wired to both seats, or missing required rules.
  - `MISSING` — no reusable primitive exists.

Existing reusable modules referenced below: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`, and `resources/js/lib/cardRules/*` (`fixed-mana`, `filtered-mana`, `chosen-mana`, `mana-activation`, `restricted-mana`, `land-search`, `recursion-power`, `equipment`, `battlefield-entries`, `rhonas`, `xenagos`, `bloom-tender`).

---

## 1. Marsh Flitter

- **scryfall_id:** `64da2ec1-fca9-4488-8ac7-78d645a8bf62`
- **Mana cost:** `{3}{B}`
- **Type line:** Creature — Faerie Rogue
- **P/T:** 1/1
- **Colors / identity:** black / black
- **Keywords:** Flying
- **Oracle text:**
  > Flying
  > When this creature enters, create two 1/1 black Goblin Rogue creature tokens.
  > Sacrifice a Goblin: This creature has base power and toughness 3/3 until end of turn.

### Rules that must be implemented

**A. Flying (static evasion keyword).**
- Blocking restriction: Marsh Flitter can be blocked only by a creature with flying or reach.
- Applies whenever it attacks, against every possible blocker.
- A blocker without flying/reach cannot be declared; the illegal block must be rejected by both the human blocker UI and the bot combat AI.
- Flying does not stop targeting, damage or destruction; it only restricts blocking.
- A creature “with flying” includes one granted the keyword by another effect (keyword grants must feed the blocking check). Reach is not flying and does not grant evasion.
- Multiple blockers: only flying/reach creatures are legal; other restrictions (“can’t block”) still apply on top.

**B. Enters-the-battlefield triggered ability (mandatory).**
- Trigger event: this permanent enters the battlefield from any zone or as a token/copy. One trigger per entry event.
- It is a triggered ability (goes on the stack after entry), not a replacement effect.
- On resolution, create **exactly two** `1/1 black Goblin Rogue` creature tokens controlled by Marsh Flitter’s controller.
- Each token is: black, a **creature**, subtypes **Goblin** and **Rogue**, power 1, toughness 1, no abilities, token (not a card; ceases to exist if it leaves the battlefield).
- The tokens enter untapped, not attacking, and are not summoning sick issues for `{T}` costs until their controller’s next turn (they are creatures, so they are summoning sick unless they have haste).
- Creating the tokens is not optional and not conditional; it happens even if there are no other permanents.
- The ability does not target. It resolves even if Marsh Flitter has left the battlefield by then (the trigger is independent of its source).
- Each token entering is its own enters-the-battlefield event: other permanents’ ETB triggers trigger once per token.
- If the effect creating tokens is replaced (e.g., “if you would create a token, create twice that many instead”), apply the replacement.
- If the source is a token or a copy, it has the same ability and makes real tokens.
- If Marsh Flitter enters simultaneously with other permanents, it is on the battlefield when ETB triggers are checked; its own trigger is put on the stack normally.

**C. Activated ability — “Sacrifice a Goblin: this creature has base P/T 3/3 until end of turn”.**
- This is an activated ability with a **cost**, not a triggered or static ability.
- Cost: sacrifice one **Goblin** permanent you control. “Goblin” is a creature subtype, so this normally means a Goblin creature, but any permanent you control with the Goblin subtype qualifies (including Goblin tokens, and a Goblin whose other types changed). It must be controlled by the ability’s controller.
- If the controller controls no Goblin, the ability cannot be activated.
- The sacrifice is paid **as the ability is activated**, before it is put on the stack. Opponents cannot respond between the payment and the ability being on the stack, but they can respond to the ability once it is on the stack (the Goblin is already gone).
- Sacrificing is not destruction: indestructible and protection do not stop it. Sacrificing a token causes the token to cease to exist. A sacrificed creature “dies” (it goes to the graveyard from the battlefield), so dies-triggers fire.
- The ability has no `{T}` in its cost, so summoning sickness does not prevent activation, and it can be activated any number of times per turn (each activation requires another Goblin).
- The ability does not target.
- On resolution, apply a continuous effect to **this creature**: its **base** power and toughness become **3/3** until end of turn. This is a layer 7b “set base P/T” effect, not a +2/+2 or a counter:
  - It overwrites the printed 1/1 base, then +1/+1 counters, anthems and other layer 7c/7d modifications apply on top (e.g., with one +1/+1 counter it is 4/4).
  - Multiple activations each create a separate “set to 3/3” effect; all set it to 3/3, so the result is still 3/3 (latest timestamp, same value).
  - If another effect later sets its base P/T differently, normal layer/timestamp ordering applies.
  - “Until end of turn” effects expire during the cleanup step of the current turn.
- If the source leaves the battlefield before the ability resolves (including the exotic case where it sacrifices itself because it became a Goblin), the effect has no permanent to apply to; nothing changes. If it leaves and returns, it is a new object and the old effect does not apply to the new object.
- If Marsh Flitter’s controller changes, the ability’s “this creature” is unaffected; the new controller can activate it and the base-P/T effect applies to the same object.
- Edge: if the sacrificed Goblin is also Marsh Flitter (only possible if it gained the Goblin subtype), the ability still resolves using last-known information of the source; the object is gone, so the P/T effect does nothing.

**D. Choices and targets.**
- ETB: no choices, no targets.
- Activated ability: choose which Goblin to sacrifice (human picks; bot heuristic). No targets.

### Current code behavior (grounded)
- `parseCardEffects` matches “create two 1/1 black Goblin Rogue creature tokens” and emits `create_token` with `name` derived by `extractTokenName` (→ “Goblin Rogue”), `count: 2`.
- `buildTokenCard` in `resources/js/pages/Tables/Show.tsx` hardcodes every non-Treasure token as a **white** `1/1` with type `Token Creature — <name>` and no abilities. So the tokens are created with the wrong color and the wrong base characteristics; black, Goblin subtype is only approximated by the name string, and the rules-relevant color is wrong.
- `parseCardEffects` is applied to permanents on cast (`castSpell`), so the two tokens appear at roughly the right time (entry), but there is no generic ETB trigger bus and no per-token ETB propagation.
- The activated sacrifice ability is not parsed at all: change-of-base-P/T is unimplemented, `getEffectiveCreaturePower` only adds counters to the printed value, and there is no generic “sacrifice a permanent matching a subtype” action.
- Flying is recognized by `cardHasKeyword` and used by the attack-tap/blocking helpers, but `buildTokenCard` does not grant it, and the human/bot blocking paths only partially enforce it.

### Human path
- On entry, create two black 1/1 Goblin Rogue creature tokens shown with correct colors and subtypes.
- Offer an activated ability on Marsh Flitter whenever the controller has a Goblin: pick the Goblin, move it to the graveyard, then set Marsh Flitter’s displayed base P/T to 3/3 until end of turn.
- Recompute displayed/combat P/T from base plus counters plus continuous effects at all times.
- Enforce flying in the block-legality UI.

### Bot path
- Must attack/block respecting flying (and reach on the opposing side).
- Must evaluate the sacrifice ability: only use it when a Goblin is expendable and the 3/3 body matters (blocks/attacks), never sacrifice the only relevant Goblin for no gain; must use the same sacrifice resolver as the human (dies-triggers, replacement effects).
- Must use the same layer-ordered base-P/T effect, so combat math matches the human.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Token creation with full characteristics (color, types, P/T, keywords) | PARTIAL | `create_token` exists but `buildTokenCard` is hardcoded white 1/1; need a token descriptor supplied by the effect. |
| Generic ETB event bus / triggered-ability framework | PARTIAL | `parseCardEffects` on cast plus `battlefield-entries.ts`; no reusable one-trigger-per-entry bus. |
| Sacrifice-as-cost of a permanent matching a subtype (“a Goblin”) | MISSING | Only hard-coded Treasure and land-search sacrifices exist. |
| Continuous “set base P/T” effect with end-of-turn duration and layer ordering | MISSING | `getEffectiveCreaturePower` handles only printed value + counters. |
| Activated ability without `{T}` (repeatable, instant speed) | MISSING | No generic activated-ability action with a sacrifice cost. |
| Dies-trigger event (creature put into graveyard from battlefield) | MISSING | Needed because the sacrifice can trigger other cards. |
| Subtype query (“is a Goblin”) | PARTIAL | `isTokenCard`/type checks are ad hoc; no reusable subtype query. |
| Flying blocking enforcement (human + bot) | PARTIAL | Keyword read exists; enforcement is split and not shared. |

### Required behavior tests (minimum)
1. ETB creates exactly two tokens, each black, 1/1, creature, Goblin Rogue, controlled by the controller.
2. With two other Goblins, activate twice → base P/T 3/3 both times; with one +1/+1 counter it is 4/4.
3. No Goblin controlled → ability not offered/cannot activate.
4. Sacrificing a Goblin token removes the token and applies 3/3; sacrificing a non-token Goblin sends it to the graveyard.
5. Sacrifice triggers a dies-trigger once.
6. Base-P/T set is not a counter and does not survive a zone change.
7. Flying blocks: non-flying/non-reach blocker is rejected for both human and bot.
8. Human and bot produce identical token and P/T state.

---

## 2. Search for Survivors

- **scryfall_id:** `2f19a1b5-48ba-44a9-b91f-2f628b223ffb`
- **Mana cost:** `{2}{R}`
- **Type line:** Sorcery
- **Colors / identity:** red / red
- **Oracle text:**
  > Reorder your graveyard at random. An opponent chooses a card at random in your graveyard. If it's a creature card, put it onto the battlefield. Otherwise, exile it.

### Rules that must be implemented

**A. Randomly reorder your graveyard (resolution instruction).**
- On resolution, the controller’s graveyard is put into a genuinely random order.
- Graveyards are normally unordered; this effect imposes an order for effects that care. The implementation must store/shuffle the order rather than rely on insertion order.
- The randomization must not be manipulable by the caster and must not leak hidden information (a graveyard is public, so no hidden info is at risk here).
- The reorder happens before the opponent’s choice.

**B. An opponent chooses a card at random in your graveyard.**
- The choice is made by an **opponent**, not by the spell’s controller.
- With more than one opponent, the spell’s controller chooses which opponent makes the choice (a single opponent does it). The chosen opponent then selects a card **uniformly at random** from the caster’s graveyard (the game performs the randomness; the opponent does not get to “pick” strategically).
- Your graveyard is public, so the opponent may see it.
- If your graveyard is empty, there is no card to choose and the rest of the effect does nothing (nothing is put onto the battlefield or exiled). This is not a failed resolution; the spell still resolves.
- If the caster has no opponent (impossible in a normal game), the effect cannot complete; handle gracefully.

**C. Branch on the chosen card’s type (in the graveyard).**
- If the chosen card **is a creature card**, put it onto the battlefield under the caster’s control.
  - “Put onto the battlefield” is not a cast: no cast triggers, no spell; normal ETB triggers fire; the permanent is a new object.
  - It enters with its own replacement effects (e.g., “enters tapped” applies). Summoning sickness applies (creature without haste).
  - Evaluate the card’s types as a card **in the graveyard**: for a double-faced card use the rules-defined front-face/default characteristics; for a split card, a card with a creature half is a creature card (a card in a non-stack zone has the combined characteristics of its halves). Tokens are never in a graveyard and are never cards.
- Otherwise, exile it (lands, instants, sorceries, artifacts, enchantments, planeswalkers, battles, etc.). Exiling is a zone change to exile; the card leaves the graveyard.
- Only the chosen card is affected. All other cards remain in the graveyard **in the randomized order** produced in step A.
- The “if/otherwise” is a single branch; exactly one of put-onto-battlefield or exile happens.
- Replacement effects apply: if putting the card onto the battlefield is replaced or prevented, do that instead; if exiling is replaced, do that instead.
- If the chosen creature card can’t be put onto the battlefield (e.g., a replacement says it enters a different zone), follow the replacement; it is not exiled by this spell.

**D. Timing and fizzling.**
- This is a sorcery: cast only during the caster’s main phase while the stack is empty.
- If the spell is countered, none of the instructions happen (no reorder, no choice).
- The spell has no targets, so there is nothing to become illegal. Even with an empty graveyard it resolves and does nothing.

### Current code behavior (grounded)
- `parseCardEffects` does not recognize any instruction here: “Reorder … at random” is not modeled, “An opponent chooses …” is not modeled, and the only exile pattern requires `target`/`all`/`up to`, so “Otherwise, exile it” does not match. The spell currently resolves with no effects at all.
- There is no graveyard-order concept, no random-choice helper, and no “opponent makes a choice on my graveyard” flow.

### Human path
- On resolution, shuffle the caster’s graveyard display order.
- If the graveyard is nonempty, prompt the caster to choose which opponent makes the random choice (auto-pick if only one), then reveal the randomly chosen card and either move it to the battlefield under the caster (with correct type/entry behavior) or exile it, logging the random result.
- If the graveyard is empty, log that nothing happens.

### Bot path
- The bot must make the same random selection using the shared RNG, never a deterministic “best card” pick.
- The bot must not gain information from the shuffle beyond the public graveyard contents.
- If the bot is the caster, it selects an opponent for the random choice consistently; if it is the chosen opponent, it picks uniformly at random.
- Entry of a chosen creature must use the same battlefield-entry pipeline as the human (ETB triggers, summoning sickness, tapped replacement).

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Graveyard ordering + shuffle | MISSING | Zones are simple arrays; no random-reorder action. |
| Uniform random selection from a zone | MISSING | No shared RNG-based chooser for zones (bots use `seededRandom` only in `botEngine` for decks). |
| “An opponent chooses” routing (controller picks which opponent) | MISSING | No generic opponent-choice flow. |
| Card-type evaluation in a non-stack zone (front face / split-card combined) | MISSING | Type checks are string-based and battlefield-oriented. |
| Put-onto-battlefield-not-cast pipeline with ETB and replacements | PARTIAL | `castSpell` handles cast-path entry; no reusable put-onto-battlefield path. |
| Exile from graveyard | PARTIAL | Zone moves exist in `Show.tsx`; no reusable effect. |
| Empty-zone no-op handling | MISSING | Needs explicit “no card to choose” branch. |

### Required behavior tests (minimum)
1. Graveyard has a creature card and noncreature cards; random choice picks a creature → it enters under the caster’s control, others stay.
2. Random choice picks a noncreature → it is exiled; all others stay.
3. Graveyard empty → spell resolves, no state change.
4. Graveyard reorder actually changes order and is uniformly random across repeated runs.
5. Chosen creature enters via ETB (ETB triggers fire, summoning sick unless haste).
6. Chosen card is a token → impossible (tokens never in graveyards); no crash.
7. Split/DFC type evaluation behaves per rules.
8. Human and bot produce the same distribution and the same entry/exile behavior.

---

## 3. Raze

- **scryfall_id:** `56d51b3c-24e9-41b6-b7cd-c70329e498ca`
- **Mana cost:** `{R}`
- **Type line:** Sorcery
- **Colors / identity:** red / red
- **Oracle text:**
  > As an additional cost to cast this spell, sacrifice a land.
  > Destroy target land.

### Rules that must be implemented

**A. Additional cost — sacrifice a land (paid while casting).**
- The additional cost is paid as part of casting, **before** the spell is put on the stack, alongside the mana cost `{R}`.
- “Sacrifice a land” means sacrifice one **land permanent you control**. It may be any land: basic or nonbasic, a land creature, a land token, or a land with other types. You cannot sacrifice a land you do not control.
- The chosen land is moved to its owner’s graveyard. Sacrificing is not destruction: indestructible/protection do not prevent it. If it is a land creature, it “dies” and dies-triggers fire; “whenever you sacrifice a land” triggers fire.
- If the caster controls no land, the spell cannot be cast.
- The sacrifice is not a target and cannot be responded to; it has already happened when the spell reaches the stack.
- If the spell is countered or fizzles, the sacrificed land is **not** returned.
- Effects that modify the mana cost do not affect this additional cost. If another effect lets the spell be cast “without paying its mana cost,” the additional cost must still be paid (unless that effect explicitly waives additional costs).
- The land sacrificed cannot be the same physical land chosen as the spell’s target, because it is already in the graveyard by the time targets are chosen for the spell on the stack (but the caster may sacrifice one land and target a different land they control).

**B. Target — target land, destroyed on resolution.**
- Targets are chosen when the spell is put on the stack (after the additional cost is paid). The target is any **land permanent** on the battlefield, controlled by any player (including the caster).
- The target must be a land both at target selection and at resolution:
  - If it left the battlefield, was phased out, or stopped being a land before resolution, the target is illegal and the whole spell **fizzles** (does nothing; the sacrificed land stays gone).
  - If the target changed controller but is still a land on the battlefield, it is still a legal target (the spell does not care about control).
- On resolution, **destroy** the target land.
- Destruction replacements apply: indestructible prevents the destruction (the spell resolves but does nothing to it); a regeneration shield replaces destruction with tapping/removing from combat; “if it would be destroyed, exile it instead” replaces the destruction.
- Destroying a land sends it to its owner’s graveyard; dies-triggers fire if it was a creature.
- The spell does not target a player and does not have any other effect.

**C. Casting context.**
- Sorcery timing: caster’s main phase, empty stack.
- The spell’s only target is the land; if there is no legal land to target, it cannot be cast even if the caster can pay the sacrifice.

### Current code behavior (grounded)
- `parseCardEffects` matches “Destroy target land.” and emits `destroy_or_exile_target` (`action: 'destroy'`), so the app currently offers and resolves a land destruction target.
- The additional cost is not parsed or enforced: the caster is never required to sacrifice a land and can cast Raze with only `{R}`.
- There is no generic additional-cost system; sacrifice actions are hardcoded to Treasure and land-search flows in `Show.tsx`.

### Human path
- When casting Raze, require the caster to choose a land they control and sacrifice it before the spell goes on the stack; block the cast if they control no land.
- After the sacrifice, prompt for a target land (any player’s). On resolution, apply destruction with indestructible/regeneration/exile replacements; fizzle if the target is no longer a land.
- Show/log the sacrificed land and the destroyed land separately.

### Bot path
- The bot must only cast Raze if it controls a land it is willing to sacrifice (never the only colored source needed this turn, prefer excess/expendable lands) and there is a worthwhile target.
- It must use the same additional-cost sacrifice resolver and the same destruction replacement logic as the human.
- Fizzle handling must match (the bot does not get the land back if the target becomes illegal).

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Generic additional-cost system (choices paid while casting) | MISSING | No hook between cost determination and putting the spell on the stack. |
| Sacrifice-as-cost of a permanent matching a type filter (land) | MISSING | Hardcoded Treasure/land-search only. |
| Target legality revalidation at resolution (type + zone + phasing) | PARTIAL | Some target flows exist; no shared land-type recheck. |
| Destruction with indestructible/regeneration/“exile instead” replacements | MISSING | `removeOwnPermanent`/bot `sendFromBattlefield` are simple move-to-graveyard/exile. |
| Land type query | PARTIAL | Land detection is string-based in scattered places. |

### Required behavior tests (minimum)
1. No land controlled → Raze cannot be cast.
2. Casting sacrifices exactly one chosen land before resolution.
3. Target is destroyed on resolution and goes to the owner’s graveyard.
4. Target becomes a nonland or leaves the battlefield → spell fizzles; sacrificed land stays gone.
5. Indestructible target → spell resolves, nothing is destroyed.
6. Regeneration shield → destruction replaced.
7. “Exile instead” replacement → target exiled, not destroyed.
8. Countered Raze → sacrifice already paid, no return.
9. Human and bot pay the same additional cost and resolve identically.

---

## 4. Gideon's Intervention

- **scryfall_id:** `6e2524fb-ec90-4f8e-b851-f78034edef3f`
- **Mana cost:** `{2}{W}{W}`
- **Type line:** Enchantment
- **Colors / identity:** white / white
- **Oracle text:**
  > As this enchantment enters, choose a card name.
  > Your opponents can't cast spells with the chosen name.
  > Prevent all damage that would be dealt to you and permanents you control by sources with the chosen name.

### Rules that must be implemented

**A. “As this enchantment enters, choose a card name” (as-enters choice).**
- This is a static ability that generates a choice **as the permanent enters**; it is not a triggered ability and does not use the stack. Opponents cannot respond before the choice is made.
- The choice is made by the player who controls the enchantment as it enters. It happens for **any** entry (cast from hand, put onto the battlefield, token copy, reanimation), not only when cast.
- The chosen name must be a **card name**. Naming a card that is not in the game is legal. Tokens are not cards, but a token can have the same name as the named card for the purpose of the damage-prevention clause.
- Name-choice nuances:
  - Double-faced cards: the card’s name is the front-face name.
  - Split cards: per the appropriate rule, a half may be named (and/or the combined name depending on the card type); the implementation must not crash on either and must match the spell-name check consistently.
  - If the named card has alternate names / “name becomes” effects, use the current name for the checks.
- The choice is a value tied to this permanent. If it leaves and later re-enters, it is a new object and chooses again. A copy of the permanent copies the chosen value where the copy rules say it does; a token copy that “enters” does not get a fresh choice loop that diverges from the copy rules.
- The choice must be recorded and visible to both players (it is public information).

**B. Static restriction: “Your opponents can’t cast spells with the chosen name.”**
- Continuous static ability functioning while the enchantment is on the battlefield.
- Applies to **each opponent** of the enchantment’s controller (multiplayer: every other player).
- It prohibits **casting** spells whose name is the chosen name, from any zone and by any cast method: hand, graveyard (flashback/escape/aftermath), exile (foretell/plot/cascade), library, command zone, etc.
- It does **not** stop:
  - activating abilities of permanents with that name;
  - triggering abilities of permanents with that name;
  - playing a land with that name;
  - putting a permanent with that name onto the battlefield without casting;
  - copying a spell with that name (copies are not cast);
  - casting spells with a different name.
- Face-down spells have no name, so casting a card with the chosen name face down (morph/manifest-cast) is not prevented (a known rules interaction) — implement according to whether the engine exposes a name for face-down spells.
- The restriction applies at the moment of casting. A spell already on the stack when Gideon’s Intervention enters is unaffected.
- If the enchantment leaves the battlefield, the restriction ends immediately. If it changes controller, the set of “opponents” changes accordingly.
- Two Interventions with different names impose both restrictions independently.

**C. Static damage-prevention replacement: “Prevent all damage that would be dealt to you and permanents you control by sources with the chosen name.”**
- This is a continuous prevention effect (a damage-replacement shield) for as long as the enchantment is on the battlefield.
- Protected recipients: **the enchantment’s controller** and **any permanent that controller controls**. This includes creatures, artifacts, enchantments, lands, planeswalkers and battles controlled by that player. It does not protect other players or permanents they control; control is evaluated as damage would be dealt.
- Qualifying sources: any damage source whose **name is the chosen name** at the time damage would be dealt — a permanent, a spell, or any other object that can be a damage source. If a source is a token or a copy with that name, damage is prevented. If a source has no name, or a different name, it is not prevented.
- All damage is prevented, any amount, combat and noncombat, from any player’s source, to the protected recipients.
- The prevention is not “damage can’t be prevented” territory; effects that say damage can’t be prevented override it (per rules, “can’t be prevented” wins over prevention). Implement the interaction.
- If the damage source changes name before damage is dealt, use the name at the moment of damage; if it changes after, no retroactive change.
- If a protected permanent changes controller before damage, it is no longer protected (and a permanent gained is protected once controlled).
- The prevention applies even if the source is also the named card controlled by the protected player (e.g., your own permanent named that would deal damage to you or your permanents — all of it is prevented).
- Multiple Interventions with the same or different names: each independent shield applies; prevention is idempotent (damage prevented once).
- The prevention does not stop loss of life, life payment, or non-damage effects.

**D. Choices and edge cases.**
- Choice: a card name, made once per entry. No targets.
- If the enchantment is destroyed in response to its own cast? It is on the battlefield only after resolution; the choice happens as it enters. Once it enters, the choice is locked.
- If an opponent controls Gideon’s Intervention (e.g., via a copy/control change), “your opponents” means that opponent’s opponents, and “you and permanents you control” means that controller.
- A card named by the Intervention can still be *put* onto the battlefield, can still be a commander, and can still have its abilities used.
- Damage from a source with the chosen name that would be dealt to a planeswalker controlled by the controller is prevented (the planeswalker is a permanent they control).
- If the named card is a copy of another name, use the copy’s current name.

### Current code behavior (grounded)
- No card-name choice system, no cast-restriction static ability, and no damage-prevention layer exist. `parseCardEffects` does not match any sentence here (no “target”, no numeric damage, no recognized instruction), so the card currently does nothing.
- `cardHasKeyword`/`parseCardEffects` are text-pattern based and have no notion of “choose a name” or continuous restrictions.

### Human path
- Present a card-name picker when the enchantment enters (searchable, allows arbitrary card names); store the chosen name on the permanent and display it.
- Enforce the cast restriction in the human cast UI for all opponents: cards with that name are not castable, with an explanatory reason.
- Enforce the damage prevention shield when resolving any damage to the controller or their permanents, from sources with the name.
- Support multiple Interventions and control changes.

### Bot path
- The bot must pick the chosen name using the same picker data (a legal card name), choosing a meaningful name (e.g., a key spell in an opponent’s deck/hand as far as public information allows) rather than a fixed default.
- The bot’s cast logic must obey the same restriction: it cannot cast named spells against the opponent who controls the Intervention.
- The bot’s combat/damage logic must apply the same prevention, so damage totals match the human.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| “Choose a card name” as-enters choice | MISSING | No name choice or stored chosen name on instances. |
| Static cast restriction (“can’t cast spells with name X”) | MISSING | Cast legality has no name-based prohibition. |
| Damage-prevention replacement layer (by source name, by recipient) | MISSING | Combat/burn resolves damage directly; no prevention hooks. |
| Source-name query for damage sources (cards, copies, tokens) | MISSING | No generic “name of a damage source” lookup. |
| Control-relative recipient checks (“you and permanents you control”) | PARTIAL | Scattered ownership/control checks only. |
| Multiplayer opponent set / control-change handling | PARTIAL | `opponents` state exists; no generic opponent-set primitive for statics. |
| Card-name validation / arbitrary name storage | MISSING | No enum or free-form card-name value. |
| Copy/token name semantics | MISSING | `buildTokenCard` sets names; no general copiable-value/name model. |

### Required behavior tests (minimum)
1. Enters → name chosen and locked; opponents cannot cast a spell with that name; the controller still can.
2. Named spell cast from graveyard/exile by an opponent is also blocked.
3. Activating an ability of a permanent with the name is allowed.
4. A copy of the named spell may be cast/created (copies are not cast).
5. Damage from a source with the chosen name to the controller or their permanent is prevented; damage from a different name is not.
6. Damage to a permanent that changed controller is no longer prevented.
7. Two Interventions with different names both apply.
8. Leaving the battlefield ends both effects; re-entering chooses again.
9. “Damage can’t be prevented” overrides the shield.
10. Human and bot agree on cast legality and damage totals.

---

## 5. Hadran, Naya Sunseeder

- **scryfall_id:** `53eca7e9-7e4e-4c9c-9ef1-f71c9a5a171d`
- **Mana cost:** `{1}{R}{G}`
- **Type line:** Legendary Creature — Cat Warrior
- **P/T:** 2/2
- **Colors / identity:** red, green / red, green
- **Keywords:** Rulebreaker (ability word)
- **Oracle text:**
  > Rulebreaker — If Hadran, Naya Sunseeder is your Commander, you may include creature cards of power 4 or greater of any color in your deck regardless of color identity.
  > {T}: Add one mana of any color.
  > Whenever a creature with power 4 or greater enters the battlefield under your control, draw a card.

### Rules that must be implemented

**A. Rulebreaker — commander deck-construction permission (no in-game effect).**
- “Rulebreaker” is an ability word with no rules meaning; the ability is a deck-construction permission.
- Condition: Hadran **is your commander**. If it is not the commander (e.g., in the 99, or in a non-commander format), the permission does not apply.
- Permission: you may include **creature cards** of **power 4 or greater** of **any color** in your deck regardless of color identity.
  - “Creature cards”: only cards whose card type includes creature. Noncreature off-color cards remain illegal.
  - “Power 4 or greater”: use the card’s power as a deck-construction characteristic (printed power; a printed `*` is not a number and does not satisfy “4 or greater” unless a characteristic-defining ability fixes it as a number). Relevant for cards with variable power.
  - “Of any color”: this overrides color-identity restrictions for those specific cards, including cards with off-color mana symbols in their costs.
  - Cards that are power 4+ and off-color but noncreature (e.g., an off-color sorcery) are still illegal.
  - Power 3 or less off-color creature cards remain illegal.
- It does **not** change Hadran’s own color identity (still red/green) for other deck-building or gameplay purposes, does not let you cast off-color spells without producing the mana, and does not change the deck’s legality under other rules (deck size, singleton, banned list, companion restrictions).
- Edge cases:
  - A power-4+ creature with an off-color activated ability is allowed (the card is a creature card with power 4+).
  - A power-4+ colorless creature is already legal and remains legal.
  - A power-4+ artifact creature is allowed regardless of color identity.
  - A card that is a creature on only one face (DFC) — use the rules-defined front-face/combined characteristic for deck building; document the choice.
  - The permission does not allow off-color cards in a non-commander deck even if Hadran is somehow present.

**B. Mana ability `{T}: Add one mana of any color`.**
- This is a **mana ability**: it does not use the stack, cannot be responded to, and resolves immediately. It can be activated while paying costs and during the resolution of spells/abilities when a mana payment is required.
- The `{T}` is a tap cost: the source must be untapped. Because Hadran is a creature, summoning sickness applies: it cannot use `{T}` abilities the turn it enters unless it has haste (or has been under its controller’s control since their most recent turn began).
- It adds one mana of **any of the five colors** (W/U/B/R/G). “Any color” does not include colorless. The choice of color is made when the ability is activated; the mana goes to the controller’s mana pool.
- The mana is unrestricted and can be used to pay any cost, including costs outside Hadran’s color identity.
- If Hadran is tapped, it cannot use the ability. If it is untapped but summoning sick, it cannot.
- The ability is not affected by color-identity rules; only the printed ability matters.
- Edge: if an effect causes Hadran to lose all abilities, the mana ability is gone; if it gains the ability twice, each activation still taps it once (can’t tap twice).

**C. Triggered ability: “Whenever a creature with power 4 or greater enters the battlefield under your control, draw a card.”**
- Trigger event: a **creature** permanent enters the battlefield **under your control** (Hadran’s controller). This includes creatures entering from any zone, tokens, and copies.
- “Power 4 or greater” is evaluated on the entering creature as it is on the battlefield after entry, including counters it enters with and continuous effects already applying. Example: a 2/2 that enters with two +1/+1 counters is a 4/4 and triggers; a 0/0 with no counters does not. A creature whose power is fixed by a characteristic-defining ability uses that value.
- One trigger per creature that enters. If several creatures enter simultaneously (e.g., a mass reanimation), there is one trigger for each qualifying creature; they are put on the stack in an order chosen by the controller.
- The trigger is **mandatory** (no “may”); it always goes on the stack when the condition is met.
- It is not an intervening-if trigger: the condition is checked when the creature enters; if the creature later shrinks or leaves before the trigger resolves, the draw still happens.
- “Under your control” is evaluated at the moment of entry. If the creature enters under your control and then changes controller before the trigger resolves, the trigger still resolves (the player who controlled it at entry controlled the trigger).
- If Hadran left the battlefield (or is no longer controlled by you) before the trigger resolves, the trigger still resolves and the controller of the trigger draws.
- Hadran can trigger for itself if its power is 4+ as it enters (e.g., an anthem already on the battlefield gives it +2/+2). It does not normally trigger for itself (it is 2/2).
- Tokens and copies count. A token that enters as a 5/5 triggers.
- If the entering creature is a 0/0 that would die to state-based actions, trigger checks happen before SBAs; if its power is 4+ at that moment (e.g., 0/0 with four +1/+1 counters is 4/4) it triggers; otherwise not.
- Drawing: normal draw. If the library is empty when the draw happens, the player loses the game (per the rules) — the engine must handle empty-library draws rather than silently doing nothing.
- If the draw is replaced (e.g., “if you would draw a card, ...”), apply the replacement.

**D. Legendary / legend rule.**
- Hadran is legendary. If a player controls two or more legendary permanents named Hadran, Naya Sunseeder, that player chooses one and the rest are put into their owner’s graveyard as a state-based action.
- This is a state-based action, checked whenever a player would receive priority; it does not use the stack.

**E. Choices.**
- Mana ability: choose a color (human; bot picks the needed color).
- No targets anywhere on the card.
- Deck construction: Rulebreaker is a permission applied during deck validation, not an in-game choice.

### Current code behavior (grounded)
- `chosen-mana.ts` already recognizes the `{T}: Add one mana of any color.` pattern (the “Birds of Paradise” pattern), so the mana ability is `EXISTING` for human mana production.
- The Rulebreaker deck-construction permission is not implemented; deck validation uses color identity directly.
- The “creature with power 4 or greater enters under your control” trigger is not implemented: `parseCardEffects` does not understand “enters the battlefield under your control” + power condition, and there is no power-threshold ETB trigger. `parsePhaseTriggers` only handles upkeep/end step sentences.
- `getEffectiveCreaturePower` exists but only reads printed power + counters; continuous anthems are not modeled, which matters for evaluating “power 4 or greater” at entry.
- Legend rule is not implemented as a state-based action.
- No empty-library draw loss handling in the effect pipeline.

### Human path
- Deck builder: when Hadran is the commander, allow off-color creature cards with power 4+ and explain the Rulebreaker exception; reject off-color noncreatures and off-color creatures with power < 4.
- Mana ability: offer `{T}` for one mana of any color, respecting summoning sickness and tapped state.
- ETB trigger: whenever a creature enters under the player’s control, evaluate its current power; if 4+, put a draw trigger on the stack and draw on resolution, including for tokens.
- Legend rule: when a second Hadran is controlled, prompt which to keep.

### Bot path
- Deck builder for the bot must apply the same Rulebreaker permission (if bot decks are validated the same way).
- Mana ability color choice must be driven by the bot’s actual mana needs, using the shared chosen-mana resolver.
- ETB trigger must use the shared power evaluator (including counters) and the shared draw pipeline, so the bot draws in exactly the same situations.
- Legend-rule handling must be shared.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| “Add one mana of any color” mana ability | EXISTING | `chosen-mana.ts` pattern. |
| Summoning-sickness check for `{T}` mana abilities | PARTIAL | Attack/`{T}` checks exist; must be shared with mana abilities. |
| Commander deck-construction exception (Rulebreaker) | MISSING | Deck validation is color-identity-only. |
| Power-threshold ETB trigger event bus | MISSING | No “creature with power N+ enters” event. |
| Current-power evaluation including continuous effects/anthems | PARTIAL | `getEffectiveCreaturePower` = printed + counters only. |
| Draw with empty-library loss | PARTIAL | Draw effects exist; empty-library loss not enforced. |
| Legend rule state-based action | MISSING | Not implemented. |
| Token/copy ETB participation | PARTIAL | `buildTokenCard` + `parseCardEffects`; no generic ETB bus for tokens. |
| Simultaneous-ETB trigger ordering (controller chooses) | MISSING | No multi-trigger ordering. |

### Required behavior tests (minimum)
1. Commander deck with Hadran: off-color creature power 4 allowed; off-color creature power 3 rejected; off-color noncreature rejected.
2. `{T}` adds one mana of any chosen color; blocked while summoning sick or tapped.
3. A 4-power creature entering under your control draws 1; a 3-power creature does not.
4. A creature entering with +1/+1 counters reaching power 4 triggers (e.g., 2/2 with two counters).
5. A token entering as 5/5 triggers a draw.
6. Multiple creatures entering at once produce one trigger each.
7. Creature shrinks/dies before resolution → draw still happens.
8. Hadran at power 4+ as it enters triggers for itself.
9. Empty library draw → loss (not a silent no-op).
10. Two Hadrans → legend rule prompt/graveyard.
11. Human and bot draw identically.

---

## 6. Roadside Blowout

- **scryfall_id:** `d6153a76-56f7-46ee-bba5-b62c0143388a`
- **Mana cost:** `{2}{U}`
- **Type line:** Sorcery
- **Colors / identity:** blue / blue
- **Oracle text:**
  > This spell costs {2} less to cast if it targets a permanent with mana value 1.
  > Return target creature or Vehicle an opponent controls to its owner's hand.
  > Draw a card.

### Rules that must be implemented

**A. Conditional cost reduction based on the chosen target (total-cost ability).**
- This is a static ability that modifies the spell’s **total cost** based on its target; it applies while casting, after targets are chosen and before mana is paid.
- Order for casting: choose the target → determine the total cost (apply increases/reductions) → activate mana abilities/pay.
- Condition: the spell **targets a permanent with mana value 1**. There is exactly one target, so the reduction either applies or not.
- Mana value evaluation:
  - Use the permanent’s current rules-defined mana value. Token permanents have mana value 0 unless they are copies. Lands and permanents with no mana cost have mana value 0.
  - `{1}`, `{W}`, `{U}`, `{B}`, `{R}`, `{G}`, and hybrid symbols each contribute 1 to the mana value. `{2/W}` contributes 2. Phyrexian mana contributes its base value. A transformed double-faced permanent and split-card permanents use the rules-defined values for the face/zone (implement per CR rather than reusing printed cost of the wrong face).
  - X in a mana cost on a permanent is 0 for the permanent’s mana value.
- Reduction: `{2}` less, applied to the **generic** component only. Colored mana is not reduced. For `{2}{U}` → `{U}`. If there is less than `{2}` generic, the generic portion goes to 0; the colored part remains. If other cost modifiers apply, combine per the rules; the total can’t go below `{0}`.
- The reduction is locked at the time the total cost is determined. If the target’s mana value changes later (rare, via copy effects), there is no refund or extra charge; if the target becomes illegal later, the spell fizzles but the paid cost is not refunded.
- If the caster chooses a target with mana value 1, the reduction applies; if the target has mana value not equal to 1 (0 or 2+), it does not.
- The reduction does not make the spell free of the colored `{U}`; the blue mana is still required.

**B. Target: “target creature or Vehicle an opponent controls.”**
- Targets are chosen when the spell is put on the stack.
- The target must be either:
  - a **creature** permanent, or
  - a **Vehicle** permanent (artifact subtype Vehicle; it need not currently be a creature — an uncrewed Vehicle is a legal target), and
  - controlled by an **opponent** of the caster.
- A permanent that is both (a crewed Vehicle that is a creature) satisfies either condition.
- Control is checked at target selection and again at resolution. If the target is no longer controlled by an opponent at resolution (e.g., control moved to the caster), the target is illegal and the whole spell fizzles. If control moves to a different opponent, it is still controlled by an opponent and remains legal.
- The target must still be a creature or Vehicle at resolution. If it stops being either (e.g., a Vehicle that is somehow no longer a Vehicle, or a creature that becomes a noncreature permanent), the target is illegal → fizzle. (An uncrewed Vehicle is still a Vehicle, so it stays legal.)
- If the target left the battlefield or phased out, it is illegal → fizzle.
- The spell has no other targets.

**C. Effect: return to owner’s hand, then draw.**
- On resolution (with a legal target), return the target to its **owner’s hand** — owner, not controller. If the target changed controller, it still goes to the owner’s hand.
- The return is a zone change to hand:
  - A token that leaves the battlefield ceases to exist; it cannot exist in a hand, so it is simply gone (still counts as having left the battlefield for triggers).
  - A card returned to hand is a new object if it later enters again (new ETB, summoning sickness, counters reset).
  - If a replacement effect changes where it goes (“if it would be returned to hand, exile it instead”), apply the replacement; the spell still resolves.
  - If the target can’t be returned to hand (e.g., “can’t be returned to its owner’s hand”), it stays on the battlefield; the spell still resolves and the draw still happens.
- Then **draw a card**. The draw is part of the same resolution and happens after the return. If the target is still legal but the return was prevented, the draw still happens.
- The entire spell fizzles (including the draw) only if the target is illegal at resolution. A spell that resolves with a legal target does as much as possible even if part of the instruction can’t be performed.
- Empty-library draw loses the game.
- Draw triggers/replacements apply.

**D. Timing.**
- Sorcery: caster’s main phase, empty stack. Illegal if no legal target.

### Current code behavior (grounded)
- The conditional cost reduction is not implemented. `hasGreatestPowerCostReduction`/`applyGreatestPowerCostReduction` handle only the “greatest power among creatures you control” reduction; there is no target-mana-value-based reduction. The spell will currently cost `{2}{U}` regardless of target.
- The return is parsed by `parseCardEffects` (the `return ... to its owner's hand` pattern) as `destroy_or_exile_target` with `action: 'bounce'`, but the target filter (“creature or Vehicle an opponent controls”) and the owner-vs-controller routing are not modeled, and the “Draw a card.” is parsed as an unconditional draw effect.
- No mana-value query for permanents exists, and no payer/owner distinction for bounce.

### Human path
- When casting, the target picker must restrict choices to creatures/Vehicles controlled by opponents; after choosing, show the reduced cost if the target’s mana value is 1, and charge `{U}` accordingly.
- On resolution, move the target to its owner’s hand (token vanishes), then draw 1.
- Fizzle if the target is no longer a legal creature/Vehicle controlled by an opponent.

### Bot path
- The bot must use the same target legality filter and the same cost calculation (it should prefer a mana-value-1 target when the discount matters).
- It must use the same owner-routing and draw pipeline, and the same fizzle behavior.
- The bot’s mana planning must account for the discount so it doesn’t overpay or decline a cast it can afford.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Target-conditional cost reduction (mana value of target) | MISSING | Only greatest-power reduction exists. |
| Mana-value query for battlefield permanents (tokens, copies, DFC, X) | MISSING | No `manaValue(permanent)` helper. |
| Target filter: creature **or** Vehicle controlled by an opponent | PARTIAL | Some target filters exist; no Vehicle subtype or owner/controller filter. |
| Owner-vs-controller routing for bounce | PARTIAL | Zone moves use `owner` in places; no general owner routing. |
| Token vanishing on leaving the battlefield | PARTIAL | Tokens are handled ad hoc. |
| Draw as a resolution step after another effect | PARTIAL | `applyEffectsBatch` orders effects loosely; need explicit sequencing. |
| Bounce effect with owner destination | PARTIAL | `bounce` action exists, destination/owner not enforced. |

### Required behavior tests (minimum)
1. Target MV 1 → cost is `{U}`; target MV 0 or 2+ → `{2}{U}`.
2. Target must be a creature or Vehicle controlled by an opponent; own permanents and non-Vehicle artifacts are not selectable.
3. Uncrewed Vehicle is a legal target.
4. Returning a card goes to the owner’s hand even after a control change.
5. Returning a token makes it cease to exist and draws 1.
6. Target leaves the battlefield / control moves to caster at resolution → fizzle, no draw.
7. Return prevented → draw still happens.
8. Empty library draw → loss.
9. Human and bot charge/resolve identically.

---

## 7. Smolder Initiate

- **scryfall_id:** `16ecbed3-3a41-4823-8cd2-498daaaa0d4f`
- **Mana cost:** `{B}`
- **Type line:** Creature — Elemental Shaman
- **P/T:** 1/1
- **Colors / identity:** black / black
- **Oracle text:**
  > Whenever a player casts a black spell, you may pay {1}. If you do, target player loses 1 life.

### Rules that must be implemented

**A. Triggered ability — “Whenever a player casts a black spell”.**
- Trigger event: **any player** (including the controller and all opponents) **casts** a spell that is **black**.
- A spell is black if its color includes black, determined from its mana cost/color indicator as it is cast. A multicolored spell that includes black is black. A colorless spell is not.
- “Casts” means the spell is put on the stack by being cast, from any zone and by any method (hand, graveyard flashback/escape, exile cascade/foretell, command zone, “without paying its mana cost”). It does not include copying a spell (copies are not cast), nor putting a permanent onto the battlefield without casting.
- Trigger checks happen as the spell is cast. The triggered ability goes on the stack **above** the spell and resolves before it (absent other responses).
- The trigger condition is not an intervening-if; it fires on the cast event. If the spell is countered, the trigger still resolves.
- One trigger per black spell cast. A spell cast with multiple colors but including black triggers once.

**B. Triggered ability resolution — “you may pay {1}. If you do, target player loses 1 life.”**
- When the trigger is put on the stack, its controller chooses a **target player** (“target player loses 1 life”). Targets are chosen at announcement, even though the life loss is conditional on the payment.
  - There must be a legal player target; in a normal game there is at least one. You may target yourself.
  - If the only legal target leaves the game before resolution, the ability’s only target is illegal and the ability does not resolve (fizzle, no payment, no life loss).
- “You may pay {1}” is a choice made **as the ability resolves**, by the controller of the trigger (Smolder Initiate’s controller), not by the caster of the black spell. This is not an additional cost and not paid at trigger time.
  - The controller may activate mana abilities just before paying (this is a payment during resolution).
  - If they pay `{1}`, the target player loses 1 life. If they decline or cannot pay, nothing happens.
  - `{1}` is generic mana from any source; it can be paid from the mana pool or by activating mana abilities.
- Payment and life loss are sequential: pay, then the target loses 1 life. The life loss is **loss of life**, not damage: damage prevention does not stop it; “if you would lose life” replacement effects do apply.
- If the ability is countered (e.g., Stifle), nothing happens and no payment is made.
- If Smolder Initiate leaves the battlefield before the trigger resolves, the ability still resolves (it does not need the source). If it left before the black spell was cast, it wasn’t on the battlefield to trigger.
- If Smolder Initiate’s controller changes between the cast and resolution, the new controller controls the trigger and makes the payment choice.
- Multiple black spells in a turn produce multiple independent triggers, each with its own target and payment.
- The trigger always triggers; only the payment is optional. Declining payment does not remove the trigger from the stack and does not change the already-chosen target.

**C. Choices and edge cases.**
- Target player announced at trigger time; payment choice at resolution.
- If the target player has lost the game, target illegal → fizzle.
- If the controller has no mana and can’t activate any, payment impossible → no life loss.
- A black spell cast by the controller also triggers their own Smolder Initiate.
- A spell that starts black and changes color? Color is evaluated as the spell is cast; use that.
- Face-down spells (morph) have no color and are not black, so they do not trigger.
- Casting a black spell via an effect that says “you may cast … without paying its mana cost” still counts as casting → trigger.
- If the black spell is a copy created on the stack (not cast), no trigger.

### Current code behavior (grounded)
- `parseCardEffects` does not model any “whenever a player casts” trigger, and there is no cast-event bus. The card currently does nothing.
- There is no optional-payment-at-resolution primitive and no “target player loses 1 life” conditional effect. `lose_life` effects are unconditional numeric effects in `applyEffectsBatch`/`parsePhaseTriggers`.
- `cardHasKeyword` handles keywords only; no cast-color trigger.

### Human path
- On any player casting a black spell, put a trigger on the stack controlled by Smolder Initiate’s controller; prompt for a target player at that time.
- On resolution, offer to pay `{1}` (with mana payment), and if paid, reduce the target player’s life by 1.
- Enforce target legality and fizzle if the player left.
- Show the trigger and payment in the log.

### Bot path
- The bot must trigger the same way for its own and opponents’ black spells.
- At resolution it must decide whether paying `{1}` is worth 1 life against the chosen target (e.g., lethal pressure, or not worth the mana), using the same mana-payment system.
- It must choose a target at trigger time using the same rules (any player, including itself only if strategically sane).
- Human and bot must produce identical trigger counts and payment outcomes given the same state.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Cast-event trigger bus with spell color | MISSING | No “spell cast” event subscription. |
| Triggered-ability framework with a target chosen at announcement | PARTIAL | Some triggers exist; no generic announcement/targeting. |
| Optional payment at resolution (“may pay {N}”) | MISSING | No resolution-time payment choice. |
| “Target player loses 1 life” conditional effect | MISSING | `lose_life` is unconditional and untargeted. |
| Mana payment / mana-ability activation during resolution | PARTIAL | Mana pool + `chosen-mana`/activation exist; not a generic payment prompt. |
| Player-target legality and fizzle | PARTIAL | Some player targets exist in opponent flows. |
| Spell color evaluation (multicolor, face-down, copies) | MISSING | No spell-color query on the stack. |

### Required behavior tests (minimum)
1. Any player casts a black spell → one trigger; white/green spell → no trigger.
2. Multicolored black spell → one trigger.
3. Trigger targets a player at announcement; declining payment causes no life loss.
4. Paying `{1}` causes exactly 1 life loss to the target, not damage.
5. Target player left the game → fizzle, no payment.
6. Black spell countered → trigger still resolves.
7. Two black spells → two triggers, each independently payable.
8. Copy of a black spell (not cast) → no trigger.
9. Face-down colorless spell → no trigger.
10. Human and bot trigger/pay identically.

---

## 8. Makeshift Mauler

- **scryfall_id:** `404c6bb8-4c64-458f-a4aa-98beb2c6a77c`
- **Mana cost:** `{3}{U}`
- **Type line:** Creature — Zombie Horror
- **P/T:** 4/5
- **Colors / identity:** blue / blue
- **Oracle text:**
  > As an additional cost to cast this spell, exile a creature card from your graveyard.

### Rules that must be implemented

**A. Additional cost — exile a creature card from your graveyard (paid while casting).**
- The additional cost is paid as part of casting, before the spell is put on the stack, in addition to `{3}{U}`.
- “Exile a creature card from your graveyard” means the caster chooses one **creature card** in their own graveyard and exiles it.
  - A “card” is never a token. Tokens are not in graveyards.
  - “Creature card” is evaluated using the card’s characteristics in the graveyard: front face for double-faced cards; for split cards, a card with a creature half is a creature card (combined characteristics in a non-stack zone). A land/instant/sorcery/artifact/enchantment/planeswalker/battle card is not a creature card.
  - The card must be in the **caster’s** graveyard; other players’ graveyards are irrelevant.
- If the caster has no creature card in their graveyard, the spell cannot be cast.
- The chosen card is exiled as a **cost**, not as an effect:
  - It happens before the spell is on the stack; opponents cannot respond.
  - It is not a target.
  - If the spell is countered or fizzles, the card remains exiled (no refund).
- Replacement effects for exiling a card from a graveyard apply (“if a card would be exiled from your graveyard, … instead”).
- The mana cost `{3}{U}` is also required.
- If another effect lets the caster cast the spell without paying its mana cost, the additional cost must still be paid unless that effect explicitly waives additional costs.
- The cost can be paid if the only creature card is the card itself? The card being cast is on the stack, not in the graveyard, so it cannot exile itself.

**B. Card characteristics and context.**
- The spell is a creature spell; on resolution it becomes a 4/5 Zombie Horror with no abilities.
- It has no enter-the-battlefield ability, no triggered ability, no activated ability, no keyword.
- It can be cast only at sorcery timing (a creature spell, normally main phase with empty stack) — but note the additional cost gate.

**C. Choices.**
- Choose which creature card in your graveyard to exile. Human picks; bot heuristic (prefer least useful creature card; never exile a card needed for recursion/escape if avoidable).
- No targets.

### Current code behavior (grounded)
- The additional cost is not parsed or enforced. `parseCardEffects` finds no effect sentence here (the card has an additional-cost line, not an effect), so the card is cast for `{3}{U}` with no graveyard exile and no gate.
- There is no generic “exile a card from your graveyard as a cost” primitive; graveyard moves exist in the UI but not as casting costs.

### Human path
- When casting, require the caster to choose a creature card in their graveyard and exile it; block the cast if none exists.
- Show the exiled card and log it. No other effect.
- Ensure a countered/fizzled cast does not return the exiled card.

### Bot path
- The bot must only consider casting Makeshift Mauler when it has a creature card in the graveyard and the exile is acceptable (prefer expendable/unneeded creature cards; avoid exiling recursion targets).
- It must use the same exile-as-cost resolver.
- It must not get a refund if the spell is countered.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Generic additional-cost system (exile a card matching a type from a zone) | MISSING | No additional-cost hook. |
| Creature-card query in graveyard with DFC/split handling | MISSING | Graveyard arrays + string type checks only. |
| Exile-from-graveyard as a cost | MISSING | Zone moves exist; no cost semantics. |
| Cast gate when the cost can’t be paid | MISSING | Cast legality has no additional-cost check. |
| No-refund semantics for costs on counter/fizzle | MISSING | Costs are not modeled at all. |

### Required behavior tests (minimum)
1. Graveyard has a creature card → cast offered; casting exiles exactly that card.
2. Graveyard has only noncreature cards → cast blocked.
3. Graveyard empty → cast blocked.
4. Countered Makeshift Mauler → card remains exiled.
5. Fizzled/illegal-target cast (none here, but generic) → card remains exiled.
6. Exiling can’t accidentally target the card being cast (it is on the stack).
7. Split/DFC creature-card evaluation behaves per rules.
8. Human and bot exile the same kind of card and both respect the gate.

---

## 9. Dark Wings Bring Your Downfall

- **scryfall_id:** `60d9e943-5475-41de-95fa-65555257268b`
- **Mana cost:** none (`""`)
- **Type line:** Ongoing Scheme
- **Colors / identity:** colorless / colorless
- **Oracle text:**
  > (An ongoing scheme remains face up until it's abandoned.)
  > Whenever you attack, create a 5/5 black Demon creature token with flying that's tapped and attacking.
  > At the beginning of each end step, if two or more creatures died under your control this turn, abandon this scheme.

### Rules that must be implemented

**A. Archenemy scheme framework (variant support — prerequisite for the whole card).**
- Scheme cards are not in a normal deck. The archenemy has a separate **scheme deck** and puts the top scheme into motion at the beginning of their first main phase each turn (revealing it face up in the command zone).
- An **ongoing** scheme stays face up in the command zone and its abilities function from there until it is abandoned.
- “Abandon this scheme” puts it on the bottom of the scheme deck (it leaves the command zone and stops being ongoing). It is not destroyed/exiled by normal means.
- “You” on a scheme’s abilities refers to the scheme’s controller (the archenemy), not the hero(es).
- Archenemy is a multiplayer variant: the archenemy is a distinct player (higher starting life; per the variant) against one or more heroes. The engine needs the archenemy role, the scheme deck/zone, set-in-motion, ongoing tracking, and abandon.
- Scheme cards have no mana cost and mana value 0. They are not cast and have no card type beyond Scheme.

**B. Triggered ability — “Whenever you attack, create a 5/5 black Demon creature token with flying that’s tapped and attacking.”**
- Trigger event: the scheme’s controller **declares attackers** (“you attack”). It triggers **once per combat** in which the controller declares one or more attackers, not once per attacking creature. Extra combat steps each trigger separately.
- The trigger goes on the stack when attackers are declared. It resolves after blocks are declared? No — “whenever you attack” triggers go on the stack during the declare-attackers step and resolve before the declare-blockers step, so the token is on the battlefield and attacking before blockers are declared.
- On resolution:
  - Create **one** token: a 5/5 **black Demon** creature with **flying**, controlled by the archenemy.
  - It is put onto the battlefield **tapped and attacking**.
  - The controller chooses which defending player (hero) or planeswalker it is attacking. In Archenemy, the archenemy attacks the heroes (and their planeswalkers). The token must be assigned to a legal defender; if multiple heroes, choose one.
  - Because it is put onto the battlefield attacking rather than declared, it does not trigger “whenever a creature attacks” for itself, does not count as having been declared as an attacker for effects that care about declaration, but **is** an attacking creature for blocking, combat damage, and “attacking” queries. Attack restrictions that apply to declared attackers (“can’t attack”) are handled by the rules for putting a creature onto the battlefield attacking; implement consistently.
  - The token is a real creature permanent: it has summoning sickness only relevant for its own `{T}`/attack next turn (it is already attacking), it can block next turn, and it ceases to exist if it leaves the battlefield.
  - It is black and has flying; it is not a card.
- The trigger is mandatory and does not target.
- If the scheme has left the command zone (abandoned) before the trigger resolves, the ability on the stack still resolves (it is independent of the source).
- If the token creation is replaced, apply the replacement.
- Multiple attack triggers in one combat? No — one per “you attack” event.

**C. Triggered ability — “At the beginning of each end step, if two or more creatures died under your control this turn, abandon this scheme.”**
- Trigger event: the beginning of **each end step** — every player’s end step in the multiplayer game (the archenemy’s and each hero’s), so it can be checked multiple times per round.
- Intervening-if condition: “two or more creatures died under your control this turn.” This is checked both when the trigger would be put on the stack and again as it resolves. If the condition is false at trigger time, no trigger.
- Count **creature permanents that died** (were put into a graveyard from the battlefield) **while controlled by the scheme’s controller (the archenemy)** during the current turn.
  - “Died” = put into a graveyard from the battlefield. It includes being destroyed, sacrificed, killed by lethal damage, dying to 0 toughness, legend-rule deaths, etc.
  - Tokens count: they were creatures and died (they then cease to exist in the graveyard).
  - A creature that would die but is instead exiled/returned/bounced did not die. A commander put into the command zone instead of the graveyard did **not** die.
  - Control is evaluated at the moment of death. A creature the archenemy controlled when it died counts; if control had already changed away, it does not.
  - The count is for the whole turn, not just since the last check. If two creatures died earlier in the turn under the archenemy’s control, every end-step check this turn sees 2+ and triggers.
  - If 2+ creatures died and then the turn ends, the trigger fires at the end step(s) and abandons the scheme the first time it resolves (subsequent end-step checks in the same turn find the scheme already abandoned, so no further trigger for this scheme).
- On resolution, if the condition still holds, **abandon this scheme**: put it on the bottom of the scheme deck. It is no longer ongoing and its abilities stop functioning.
- Edge: if the scheme is already abandoned (e.g., by another effect) before this trigger resolves, nothing further happens.
- Edge: a creature dying during the end step itself (after the trigger is put on the stack, before resolution) can make the condition true at resolution even if it was false at trigger announcement — but the intervening-if was false at announcement, so no trigger was put on the stack. If it was true at announcement, it stays true.
- “This turn” is the current turn, not “this round.” On a hero’s end step, count deaths from that turn (the hero’s turn) under the archenemy’s control. The archenemy may have lost creatures during a hero’s turn due to removal/combat; those count.

**D. Choices and edge cases.**
- Attack trigger: choose the defender (hero/planeswalker) for the token; no other choices.
- End-step trigger: none; automatic abandon.
- The scheme is face up and public.
- Scheme abilities function from the command zone, not the battlefield; effects that interact with battlefield permanents do not affect it.
- Ongoing scheme isn’t a permanent; it can’t be targeted or destroyed by normal removal.

### Current code behavior (grounded)
- There is no Archenemy/scheme variant support at all: the `cards` schema has no scheme zone, the game table has no archenemy role or scheme deck, and `parseCardEffects`/`parsePhaseTriggers` have no scheme concepts.
- “Whenever you attack” is not a modeled trigger. “create a 5/5 black Demon … with flying that’s tapped and attacking” would partially match the token regex (`creates? … tokens?`), but the app only applies `parseCardEffects` for permanents/spells on the regular cast path, and `buildTokenCard` hardcodes a white 1/1 with no flying; “tapped and attacking” is not supported.
- “Abandon this scheme” and “creatures died under your control this turn” are unimplemented. There is no per-turn death counter or scheme zone.

### Human path
- Implement Archenemy mode: archenemy role, scheme deck, set-in-motion at first main phase, face-up ongoing scheme with its abilities shown in the command zone.
- On declare-attackers, put the attack trigger on the stack; on resolution, create a black 5/5 flying Demon token tapped and attacking, prompting for the defender.
- Track creature deaths under the archenemy’s control per turn; at each end step, if 2+, put the abandon trigger on the stack and, on resolution, move the scheme to the bottom of the scheme deck.
- Display the current death count and the ongoing scheme.

### Bot path
- The bot (as archenemy or hero) must use the same scheme zone and triggers.
- On attack, the bot must create the Demon token with the same characteristics and choose a sensible defender.
- The bot must track its own creature deaths and abandon correctly; humans and bots must share the death counter so both seats agree.
- Token combat math must include flying and the tapped/attacking state.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Archenemy variant: role, scheme deck, scheme zone | MISSING | No scheme zone/role anywhere. |
| “Set scheme in motion” / “ongoing” / “abandon scheme” | MISSING | No scheme lifecycle. |
| Declare-attackers trigger (“whenever you attack”, once per combat) | MISSING | No attack-event bus; combat is UI-driven. |
| Token with full characteristics + “tapped and attacking” + chosen defender | PARTIAL | `create_token` exists but tokens are white 1/1, untapped, non-attacking. |
| Per-turn creature-death counter by controller | MISSING | No death tracking. |
| “Died under your control this turn” query | MISSING | No death/control history. |
| Intervening-if trigger checks (announce + resolution) | MISSING | No conditional trigger framework. |
| End-step trigger for each player’s end step | PARTIAL | `parsePhaseTriggers` has an end-step hook for simple effects only. |
| Flying on tokens | MISSING | Not granted by `buildTokenCard`. |
| Abandon-to-scheme-deck zone move | MISSING | No scheme deck. |

### Required behavior tests (minimum)
1. Archenemy sets the scheme in motion; it stays face up until abandoned.
2. Declaring one attacker → one 5/5 black Demon flying token, tapped and attacking, assigned to a chosen defender.
3. Declaring multiple attackers → still one token. Two combats → two tokens.
4. Token is black, 5/5, Demon, flying, tapped, attacking; can be blocked as a flyer.
5. Two creatures dying under the archenemy’s control in a turn → end-step abandon trigger; scheme goes to the bottom.
6. One creature dying → no abandon.
7. A commander that went to the command zone did not “die” and does not count.
8. A token that died counts.
9. Deaths during a hero’s turn are counted on that turn’s end step.
10. Abandoned scheme’s abilities stop; later attack triggers no longer fire.
11. Human and bot share the same death count and token state.

---

## 10. Astarion, the Decadent

- **scryfall_id:** `64d932b9-5682-4427-a871-7d452a488674`
- **Mana cost:** `{4}{W}{B}`
- **Type line:** Legendary Creature — Vampire Elf Rogue
- **P/T:** 4/4
- **Colors / identity:** white, black / white, black
- **Keywords:** Deathtouch, Lifelink
- **Oracle text:**
  > Deathtouch, lifelink
  > At the beginning of your end step, choose one —
  > • Feed — Target opponent loses life equal to the amount of life they lost this turn.
  > • Friends — You gain life equal to the amount of life you gained this turn.

### Rules that must be implemented

**A. Deathtouch (static keyword).**
- Any nonzero damage dealt by Astarion to a **creature** is lethal damage: that much is enough to destroy it, regardless of toughness.
- Applies to all damage Astarion deals to creatures, not just combat: fight, “deals damage equal to,” etc.
- For combat with multiple blockers, if Astarion assigns at least 1 damage to a creature, that damage is lethal; remaining damage can be assigned to other blockers/players. Damage assignment must respect deathtouch (1 is lethal) for both the human attacker UI and the bot combat AI.
- As a blocker, Astarion destroys an attacking creature with any nonzero damage even if its power is less than the attacker’s toughness.
- Deathtouch does not affect damage to players or planeswalkers, and does not stop prevention/replacement effects.
- If damage is prevented, no deathtouch lethal effect occurs (no damage dealt).
- If Astarion loses deathtouch before damage, the rule does not apply; if it gains it, it does.

**B. Lifelink (static keyword).**
- Damage dealt by Astarion causes **its controller** to gain that much life **simultaneously** as the damage is dealt. It is not a triggered ability and does not use the stack.
- Applies to all damage Astarion deals (combat and noncombat) to any recipient (creature, player, planeswalker, battle).
- If Astarion is controlled by another player when it deals damage, that controller gains the life.
- If Astarion has left the battlefield but damage it dealt is still being processed? Damage is dealt by the object at the time; if it left in response, it deals no damage. Lifelink applies to damage actually dealt.
- Lifelink life gain is life gain for “life gained this turn” tracking (relevant to Friends).
- If lifelink damage is prevented, no life is gained.
- Multiple instances of lifelink don’t stack (redundant).

**C. End-step modal triggered ability.**
- Trigger: “At the beginning of your end step” — the **controller’s** end step, once. If Astarion changes controller during the turn, the player who controls it at the beginning of the end step controls the trigger. If Astarion has left the battlefield before the beginning of the end step, no trigger.
- The trigger is mandatory (not “may”); a mode must be chosen.
- **Mode selection is made when the trigger is put on the stack**, not at resolution. The chosen mode is public. Targets for the chosen mode are also chosen at that time.
- The ability has two modes; exactly one is chosen. If the chosen mode requires a target and no legal target exists, that mode cannot be chosen; choose the other (if it is legal). If neither mode has a legal target (only possible in a degenerate game), the trigger resolves doing nothing.
- The trigger resolves even if Astarion has left the battlefield after triggering (it does not need the source).

**D. Mode “Feed — Target opponent loses life equal to the amount of life they lost this turn.”**
- Target: one opponent, chosen when the trigger is put on the stack (mode chosen). The target is a **player**; it must be an opponent at announcement and resolution. If the target has left the game, the target is illegal and the ability does not resolve (the whole modal ability fizzles; the other mode is not retroactively chosen).
- Amount: the total life that target opponent has **lost this turn**, cumulative, determined at resolution.
  - “Life lost” includes life total decreases caused by damage and by effects that say “loses life.”
  - It does **not** include life paid as a cost (“pay life” is not life loss), life total changes by “life total becomes,” or gaining life (it is gross loss, not net).
  - Track per player per turn; reset at the start of each turn.
  - The amount can be 0; the target loses 0 life (the effect still happens).
  - The life loss is life loss, not damage: damage prevention does not apply; “if you would lose life” replacement effects apply.
- The amount is not locked at trigger time; use the value at resolution (e.g., the opponent may lose more life after the trigger is on the stack, including in response). This is a dynamic “this turn” total at resolution.
- If the opponent is at a life total where losing that much would be lethal, they lose the game as a state-based action.

**E. Mode “Friends — You gain life equal to the amount of life you gained this turn.”**
- No target.
- “You” is the player who controls the trigger (the controller of Astarion at trigger time).
- Amount: the total life that player has **gained this turn**, cumulative, determined at resolution.
  - Includes lifelink life gain, spells/abilities that gain life, etc.
  - Does not include life total “becomes” effects or paying life (negative).
  - Reset at the start of each turn.
  - Can be 0; you gain 0.
  - Life gain can be replaced (“if you would gain life, … instead”).
- Determined at resolution, not trigger time.

**F. Legendary / legend rule.**
- Astarion is legendary. Controlling two or more copies forces the legend rule: choose one, the rest go to the owner’s graveyard as a state-based action.

**G. Choices and edge cases.**
- Mode chosen at trigger announcement; Feed target chosen then.
- If Feed’s target is illegal at resolution, the ability fizzles entirely (do not fall back to Friends).
- If both Astarions trigger (e.g., a copy), each triggers separately; each chooses a mode; life-gain/loss bookkeeping includes the effects of earlier triggers as they resolve.
- Order of multiple end-step triggers is chosen by the affected player (APNAP); since all are the controller’s, the controller stacks them.
- If the controller has gained no life and lost none, both modes are available; choose freely.
- Deathtouch/lifelink apply whenever Astarion is on the battlefield; if it is removed mid-combat after damage assignment, damage already dealt/life already gained stand.

### Current code behavior (grounded)
- `cardHasKeyword` reads Deathtouch and Lifelink. Lifelink is wired for the human attacker path (`dealCombatDamage` computes `lifelinkGain` and adds life) and for the bot. Deathtouch is used in `botEngine` blocking (`hasKeyword(blocker.key, 'deathtouch')`), but the human attacker path passes only power/toughness/lifelink/commander and does not apply deathtouch to the human’s attacking creature, so the human path is `PARTIAL`.
- `parsePhaseTriggers` handles only simple upkeep/end effects (proliferate/draw/gain_life/lose_life/scry) parsed from numeric sentences. It cannot parse “choose one —” modal text, “loses life equal to the amount … this turn,” or “gain life equal to … this turn,” so the end-step ability currently does nothing.
- There is no modal-choice primitive, no per-player per-turn life-lost/life-gained accounting, and no dynamic-amount effect. Life totals are single numbers in state.
- There is no legend-rule state-based action.

### Human path
- Stack the end-step trigger; prompt for one of the two modes.
- If Feed: require choosing an opponent target; on resolution compute that opponent’s cumulative life lost this turn and subtract it.
- If Friends: on resolution add the controller’s cumulative life gained this turn.
- Track life lost/life gained per player per turn, distinguishing loss from payment and from life-total-setting.
- Apply deathtouch to the human’s attacking/blocking creature in combat damage, and keep lifelink gain.

### Bot path
- The bot must choose the mode that maximizes value (e.g., Feed when an opponent lost a lot and is at risk; Friends when the bot gained a lot, or to stabilize), using the same per-turn accounting.
- Feed target selection must obey the same legality and fizzle rules.
- The bot’s combat AI must apply deathtouch for its own and opposing creatures consistently, and lifelink gain must feed the life-gained tracker.
- Human and bot must produce identical life totals given the same history.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Deathtouch in damage assignment (human + bot) | PARTIAL | Bot blocking honors it; human attacker path does not. |
| Lifelink life gain | EXISTING | Human combat and bot compute `lifelinkGain`. |
| Modal triggered ability (“choose one —”) with mode locked at announcement | MISSING | No modal framework. |
| Per-player per-turn “life lost” tracker (excluding pay life) | MISSING | Only scalar life totals exist. |
| Per-player per-turn “life gained” tracker | MISSING | Same. |
| Dynamic “equal to the amount … this turn” effect at resolution | MISSING | Effects use fixed numeric amounts. |
| Target opponent chosen at trigger announcement + fizzle | PARTIAL | Some opponent targeting; no announcement-time modal targets. |
| Legend rule state-based action | MISSING | Not implemented. |

### Required behavior tests (minimum)
1. Astarion deals combat damage → controller gains that much life (lifelink) and deathtouch destroys any damaged creature.
2. Human attacker path applies deathtouch (currently missing) identically to the bot.
3. End step → mode prompt; Feed targets an opponent and subtracts their cumulative life lost this turn.
4. Life lost counts damage and “loses life,” excludes paid life and life-total-set.
5. Friends gains the controller’s cumulative life gained this turn, including earlier lifelink.
6. Amounts are computed at resolution and include life changes made in response.
7. Feed target leaves the game → ability fizzles, no gain.
8. Both modes available when 0 lost/0 gained; choosing either works.
9. Two Astarions each trigger; the second sees life changes caused by the first.
10. Legend rule handles a second Astarion.
11. Human and bot life totals match.

---

## Consolidated missing shared primitives

The following primitives are required across this slice and **do not exist yet** (partial ad-hoc helpers noted above):

1. **Generic event/trigger bus** — spell-cast (with color), enters-the-battlefield (with power/controller filters), declared-attackers (“whenever you attack”), dies/died-this-turn, and end-step-per-player events, with per-event subscriptions and simultaneous-event batching.
2. **Triggered-ability framework** — mandatory and optional triggers, announce-time mode/target selection, resolution-time payment (“may pay {N}”), intervening-if checks at announcement and resolution, independence from the source after it leaves.
3. **Modal abilities** — “choose one —” with the mode locked at announcement, per-mode targets, and no fallback to another mode if the chosen mode fizzles.
4. **Additional-cost system** — choices paid while casting (sacrifice a land, exile a creature card from a graveyard), cast gates, no-refund on counter/fizzle, and interaction with “without paying its mana cost.”
5. **Cost-modification system** — target-conditional reductions based on a target permanent’s mana value, generic-vs-colored reduction, and combination with other modifiers.
6. **Mana-value and card-type queries** — battlefield permanent mana value (tokens, copies, DFC/X), creature-card-in-graveyard (DFC/split), Vehicle subtype, Goblin subtype, and land type, all rules-correct.
7. **Token model with full characteristics and state** — color, types/subtypes, P/T, keywords (flying), tapped, attacking with a chosen defender, and correct cease-to-exist behavior; `buildTokenCard`’s hardcoded white 1/1 must be replaced.
8. **Continuous-effect / layer engine** — “set base P/T” (layer 7b) with end-of-turn duration, power evaluation including anthems and counters, and keyword grants.
9. **Damage pipeline** — prevention/replacement layer keyed by source name and recipient/controller, deathtouch lethal assignment for both seats, lifelink plumbing, and “damage can’t be prevented” interaction.
10. **Static cast restrictions** — “opponents can’t cast spells with name X,” checked in cast legality for every opponent and every cast zone.
11. **Card-name choice** — “choose a card name” as an as-enters value, storage on the instance, public display, and name matching for cards/copies/tokens.
12. **Random utilities** — graveyard reorder and uniform random selection from a zone, shared by human and bot, with no information manipulation.
13. **Opponent-choice routing** — “an opponent chooses” (controller selects which opponent) and hidden/public information handling.
14. **Zone and ownership model** — graveyard ordering, exile-from-graveyard as a cost, owner-vs-controller routing for bounce, token vanishing, and phased-out treatment.
15. **Per-turn per-player accounting** — life lost (excluding payment), life gained, and creatures died under a controller, reset each turn.
16. **Archenemy variant** — role, scheme deck, scheme zone, set-in-motion, ongoing tracking, abandon-to-bottom, and scheme abilities functioning from the command zone.
17. **Legend rule** as a state-based action, and empty-library draw loss.
18. **Multiplayer opponent set and control-change handling** for statics (“your opponents,” “you and permanents you control”) and triggers.

---

## Row coverage record

| Data row | scryfall_id | Name | Audit status |
|---|---|---|---|
| 531 | `64da2ec1-fca9-4488-8ac7-78d645a8bf62` | Marsh Flitter | audited (this file) |
| 532 | `2f19a1b5-48ba-44a9-b91f-2f628b223ffb` | Search for Survivors | audited (this file) |
| 533 | `56d51b3c-24e9-41b6-b7cd-c70329e498ca` | Raze | audited (this file) |
| 534 | `6e2524fb-ec90-4f8e-b851-f78034edef3f` | Gideon's Intervention | audited (this file) |
| 535 | `53eca7e9-7e4e-4c9c-9ef1-f71c9a5a171d` | Hadran, Naya Sunseeder | audited (this file) |
| 536 | `d6153a76-56f7-46ee-bba5-b62c0143388a` | Roadside Blowout | audited (this file) |
| 537 | `16ecbed3-3a41-4823-8cd2-498daaaa0d4f` | Smolder Initiate | audited (this file) |
| 538 | `404c6bb8-4c64-458f-a4aa-98beb2c6a77c` | Makeshift Mauler | audited (this file) |
| 539 | `60d9e943-5475-41de-95fa-65555257268b` | Dark Wings Bring Your Downfall | audited (this file) |
| 540 | `64d932b9-5682-4427-a871-7d452a488674` | Astarion, the Decadent | audited (this file) |
