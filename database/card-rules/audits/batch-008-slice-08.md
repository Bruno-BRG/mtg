# Batch 008 — slice 08 (rows 771–780)

Read-only rules audit. No application code was changed and no `coverage.csv`
status was edited. Every row below was `pending` before and after this audit;
`pending` means "no complete verification recorded", not "unsupported".

- Source rows: `database/card-rules/coverage.csv`, data rows 771–780
  (1-based, header excluded; CSV lines 772–781, all batch 8).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via
  `node:sqlite` in read-only mode, matched on the full `scryfall_id`.
- Card count: 10. All ten rows resolved to exactly one catalog row each.
- Oracle text below is copied verbatim from the catalog.
- Goal: every ability, trigger, static effect, choice and edge case needed for
  100% rules support in both the human seat and the bot seat.

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this
  card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`,
`resources/js/lib/botEngine.ts`, `resources/js/lib/cardRules/*`
(`equipment.ts`, `fixed-mana.ts`, `chosen-mana.ts`, `filtered-mana.ts`,
`restricted-mana.ts`, `mana-activation.ts`, `land-search.ts`,
`battlefield-entries.ts`, `trigger-stack.ts`, `recursion-power.ts`,
`rhonas.ts`, `xenagos.ts`, `bloom-tender.ts`), `resources/js/types/mtg.ts`,
`resources/js/components/tabletop/ScryModal.tsx`, and the tabletop state in
`resources/js/pages/Tables/Show.tsx`.

Current engine shape (relevant to every card below):

- Zones are flat arrays (`library`, `hand`, `battlefield`, `graveyard`, `exile`,
  `commandZone`). Moves are ad-hoc `setState` calls, not event objects.
- `TabletopCardItem` is `{ uid, card, finish, tapped, counters, summoningSick? }`.
  There is **no owner/controller field**, no named-counter map, no attachment
  record, no energy or player-counter store, and `counters` is overloaded as
  +1/+1 counters and as planeswalker loyalty.
- `trigger-stack.ts` supplies APNAP ordering and LIFO resolution for an explicit
  pending-trigger list, and `battlefield-entries.ts` supplies exactly one ETB
  primitive (The Great Henge). There is no event bus, no automatic trigger
  collection from game events, and `parsePhaseTriggers` is display-only for
  upkeep/end.
- `equipment.ts` has generic equip-cost parsing and attach legality, but only
  models fixed Lightning Greaves / Swiftfoot Boots grants (haste, shroud,
  hexproof). It does not model living weapon, dynamic P/T, or arbitrary
  "Equipped creature gets ..." text.
- `getTargetingSpec` is spell-only, permanent-only, one mandatory target, and
  knows only destroy/exile/bounce/damage; "destroy target land" is treated as
  "destroy target permanent".
- `parseCardEffects` is a text scan, not trigger-aware: it will pull "draw a
  card", "create a token", or "destroy all creatures" out of triggered abilities
  as if they were immediate effects. `draw X cards` does not match its quantity
  pattern at all.
- `buildTokenCard` supports exactly a Treasure and one 1/1 white "Spirit
  Soldier"; it cannot describe a 0/0 black Phylactery/Germ token or a 1/1 white
  Human Soldier token generically.
- The bot is a heuristic (`defendAgainst`, `runCombat`) over aggregate
  power/toughness. It does not model block pairs, first strike, trample,
  protection, flying enforcement on blocks, trigger stacks, equipment, energy,
  mill, suspend, cycling or Contraptions. Its card catalog is a small hardcoded
  blueprint set, so none of these ten cards are currently castable by a bot.
- Mana abilities are covered only as fixed/chosen/filtered/restricted modules;
  there is no general activated-ability engine and no "add three mana of one
  color" resolver.
- There is no Unstable (`UST`) variant support of any kind: no Contraption deck,
  no sprockets, no crank step.

---

## Shared primitive catalog (this slice)

| ID | Primitive | Status | Current state |
| --- | --- | --- | --- |
| `TRIGGER_ENGINE` | Event subscription and dispatch for enters/attacks/dies/upkeep/last-counter/crank; trigger-to-stack; APNAP; intervening-if checked at trigger and resolution; source-independent resolution; last-known information | PARTIAL | `trigger-stack.ts` orders an explicit trigger list (APNAP + LIFO); `battlefield-entries.ts` covers only The Great Henge's ETB. No event bus and no collection for attacks, dies, upkeep, crank, or time counters. |
| `INTERVENING_IF` | "…, if [condition], …" recheck at trigger and at resolution | MISSING | No condition object; text scanning cannot distinguish an intervening-if from a resolution instruction. |
| `STACK_PRIORITY` | Priority passing, responses, triggered/activated abilities on the stack, copying and countering | PARTIAL | A manual `stack` array with resolve/counter buttons; the human resolves by hand; bots never use it. |
| `ACTIVATED_ABILITY_ENGINE` | Arbitrary activated abilities: mana + tap, tap + sacrifice, discard-as-cost, repeatable activation, legality and resolution | PARTIAL | Fixed/chosen/filtered/restricted mana and land-search are narrow modules; no general engine. |
| `SPECIAL_ACTION` | Non-stack actions taken with priority (suspend, play land) | MISSING | No special-action path. |
| `CHOICE_ENGINE` | Non-targeted choices made at resolution, "choose exactly N", ordered choices, per-choice UI for both seats | MISSING | No choice objects; the human UI is ad hoc and bots have no resolver. |
| `PLAYER_TARGETING` | "Target player" selection and legality (self, opponent, multiplayer) | MISSING | `getTargetingSpec` targets permanents only. |
| `CONTINUOUS_LAYERS` | Layers (CR 613): type, color, ability, P/T, timestamps, dependencies, durations | MISSING | Abilities/types are read from printed data only. |
| `EFFECTIVE_PT` | Effective power/toughness through all layers, counters, conditional and dynamic bonuses, negative values | PARTIAL | `getEffectiveCreaturePower` adds one scalar counter value only. |
| `DYNAMIC_PT_COUNT` | "Gets +1/+1 for each artifact and/or enchantment you control" — live distinct-permanent count, union of two types | MISSING | No count-based continuous effect. |
| `KEYWORD_GRANT` | Layer-6 grant of an arbitrary keyword to a set of permanents, continuously re-evaluated and duration-tracked | PARTIAL | `equipment.ts` grants only haste/shroud/hexproof from fixed wording. |
| `KEYWORD_FLYING` | Flying evasion in attack/block legality for both seats | PARTIAL | Bot attack heuristic only; human block path does not enforce it. |
| `KEYWORD_DEATHTOUCH` | Any damage from a source with deathtouch is lethal in every damage path | PARTIAL | `defendAgainst` heuristic only; human path lacks it. |
| `KEYWORD_TRAMPLE` | Functional trample: lethal assignment, excess to player/planeswalker, deathtouch interaction, multi-blocker order | MISSING | Keyword string only. |
| `TYPED_COUNTERS` | Named counters on permanents and on exiled cards (time counters), removal, LKI | MISSING | One scalar `counters` number, overloaded. |
| `ENERGY_COUNTERS` | Per-player energy counters (`{E}`), gain, spend, persist across turns, replacement/modifier effects | MISSING | No player-counter store and no `{E}` cost handling. |
| `MILL` | Mill N: top N cards of a player's library to graveyard, one action, partial library, no loss | MISSING | No mill path. |
| `CYCLING` | Cycling as a hand activated ability: pay cost, discard as cost, draw on resolution, any-time timing | MISSING | Not parsed or implemented. |
| `SUSPEND` | Suspend N—cost: hand special action, exile with N time counters, owner upkeep removal trigger, last-counter free-cast trigger, suspended state | MISSING | Not parsed or implemented. |
| `FREE_CAST` | Cast a spell without paying its mana cost from exile, at the timing the granting effect permits | MISSING | No cast-from-exile path. |
| `TOKEN_DEFINITION` | Create an arbitrary defined token (types, colors, P/T, abilities) | PARTIAL | `buildTokenCard` supports Treasure and one Spirit Soldier only. |
| `LIVING_WEAPON` | Triggered ETB: create a 0/0 black Phyrexian Germ token, then attach this Equipment to it | MISSING | Not modeled; `equipment.ts` has no enter trigger or attach-on-enter. |
| `EQUIPMENT_ATTACH` | Live attach/detach, one-attachment limit, unattach when the creature leaves, control-follows | PARTIAL | `equipment.ts` has pure legality/cost decisions and `attachedTo`, but no live state machine and no dynamic bonus. |
| `SBA_ENGINE` | State-based actions with priority: 0/negative toughness, lethal damage, unattach Equipment, legend rule, empty-library draw, life ≤ 0 | MISSING | Death is approximated per damage handler; no SBA pass. |
| `ZONE_EVENTS` | Enters/leaves/dies/exiles/discards/mills with source identity and origin zone | PARTIAL | Zones are arrays mutated ad hoc. |
| `OWNER_CONTROLLER` | Owner vs. controller on every card/permanent; control changes; CR 400.3 owner-zone redirect | MISSING | `TabletopCardItem` has no owner/controller field. |
| `DESTROY_SEMANTICS` | Destroy vs. sacrifice, indestructible, regeneration, replacement, "dies" triggers | PARTIAL | Unconditional single-permanent removal; no indestructible/regeneration. |
| `TARGET_LEGALITY` | Protection, hexproof, shroud, ward, phased-out, control requirements at targeting and resolution | MISSING | Only a bare action prompt. |
| `LAND_TARGETING` | Restrict a destroy/exile target to lands | MISSING | `getTargetingSpec` treats "destroy target land" as any permanent. |
| `DRAW_ENGINE` | Draw one card at a time, per-draw replacement, draw triggers, empty-library loss | PARTIAL | `drawCards` moves N cards; no per-draw replacement and no explicit empty-library loss. |
| `LOSE_LIFE` | Life loss (not damage), replacement/modification effects, SBA at ≤ 0 | PARTIAL | Life totals exist; no replacement pipeline. |
| `ATTACK_HISTORY` | Per-player "attacked this turn" (declared an attacker), reset each turn, survives creature removal | MISSING | No turn-history store. |
| `COMBAT_BLOCKS` | Declared attackers/blockers, block pairs, per-blocker events, remove-from-combat | PARTIAL | Bot blocking heuristic only; no persistent pairs. |
| `CONTRAPTION_SYSTEM` | Contraption deck, three sprockets, assemble, crank at beginning of combat, sprocket identity and stack order, Contraption permanents | MISSING | No Unstable variant support. |
| `VARIANT_UNSTABLE` | Unstable rules support (Contraption deck construction, sprockets, cranking) or an explicit recorded exclusion | MISSING | No variant mode. |
| `MULTIPLAYER_PLAYERS` | "each player"/"target player"/turn order/per-player histories | PARTIAL | `opponents` is an array; effects do not use a player set. |

---

## 1. Work a Double

- **scryfall_id:** `c0b4cf5c-ac9e-45d4-ae4e-ce0162e9f5bb`
- **Catalog:** `{2}{R}{R}`, MV 4, Sorcery, colors `R`, identity `R`, common,
  UST #100, Unstable.
- **Oracle text (verbatim):**

```text
Assemble two Contraptions. (Put the top card of your Contraption deck face up onto one of your sprockets. Then repeat this process.)
```

### Required behavior

1. **Casting.**
   - Ordinary sorcery: only during its controller's main phase, on that
     player's turn, with an empty stack. It has no targets.
   - Costs `{2}{R}{R}`; normal mana payment. It can be copied; a copy is not
     cast and makes its own assembly choices.
2. **Resolution instruction: assemble two Contraptions.**
   - "Assemble" is a keyword action, not a cast and not a triggered ability.
     It happens during resolution and does not use the stack; no player can
     respond between the two assemblies.
   - One assembly means: put the top card of **your** Contraption deck face up
     onto one of **your** sprockets. The player chooses the sprocket for each
     assembly. The choice is mandatory; the player cannot decline an assembly
     while the Contraption deck has cards.
   - "Assemble two" means assemble, then assemble again. The two assemblies are
     separate choices: they may use the same sprocket (stacking, newest on top)
     or different sprockets.
   - If the Contraption deck is empty, the assembly does nothing (no card is
     put anywhere). If only one card remains, the first assembly uses it and the
     second does nothing.
   - Assembling does not draw, does not shuffle, and does not reveal the rest of
     the Contraption deck. The assembled card is face up on the sprocket and is
     public information.
3. **Contraption subsystem this card depends on.**
   - Each player in an Unstable game has a separate, shuffled **Contraption
     deck**. Deck construction (minimum size, allowed duplicates) must follow
     the Unstable rules; record the exact app policy. The Contraption deck is
     never part of the library and is never drawn from.
   - Each player has **three sprockets**. A sprocket is not a zone; it is a
     designation for a stack of Contraption permanents on the battlefield.
     Multiple Contraptions may be assembled onto the same sprocket; the newest
     is on top.
   - Assemble puts the Contraption onto the battlefield (so "enters the
     battlefield" events and any relevant replacement effects apply), assigned
     to the chosen sprocket. It is controlled by the assembling player.
   - At the beginning of combat on a player's turn, that player **cranks each
     Contraption they control**. Cranking is a keyword action that causes each
     "When you crank ~" ability to trigger. Those triggers go on the stack and
     resolve normally. Cranking itself does not use the stack.
   - Contraptions can have static, triggered and activated abilities, may care
     about which sprocket they occupy or about the Contraption on top of a
     sprocket, and can leave the battlefield (to the graveyard or exile). When
     one leaves a sprocket, the next one down becomes the top of that sprocket.
   - A Contraption that is a token ceases to exist when it leaves the
     battlefield. A Contraption card that leaves the battlefield goes to its
     owner's graveyard unless an effect says otherwise.
   - Because the rest of the Contraption subsystem is what makes the assembled
     cards do anything, Work a Double cannot be considered rules-complete while
     assembly is a no-op that leaves inert cards.
4. **Choices.** Two sprocket choices (one per assembly). No targets, no X, no
   mode selection.
5. **Edge cases.**
   - No Contraption deck configured (a normal constructed game): the spell
     resolves and does nothing. The engine needs an explicit policy: support
     Unstable or record an exclusion; in either case, do not crash and do not
     move cards from another zone.
   - One-card Contraption deck: one assembly.
   - Assemble both onto the same sprocket: legal stacking, top card is the
     second one.
   - Assemble onto different sprockets: independent stacks.
   - A replacement effect that would modify "put onto the battlefield": apply it
     to each assembly separately.
   - The spell is countered: no assembly.
   - The spell is copied: the copy assembles two more, with fresh choices.
   - A "when you crank" ability triggers on the next beginning of combat even
     if the Contraption was assembled after the current combat.
   - Contraption deck empty and the player controls zero Contraptions: the
     spell is still a legal cast and resolves.
6. **Human and bot requirements.**
   - **Human:** a hand cast path for the sorcery; a two-step sprocket picker
     that shows the Contraption deck count, the card being assembled, and the
     current three sprockets; assembling updates the sprocket stacks; a crank
     phase at beginning of combat; crank triggers visible on the stack; a
     Contraption-deck view (count and top card, not the whole order).
   - **Bot:** if Unstable is supported, the bot must hold and shuffle a
     Contraption deck, choose a sprocket for each assembly (a stable heuristic
     is acceptable), maintain stacks, crank at combat, and resolve crank
     triggers. If Unstable is excluded, the bot must still cast the card as a
     legal no-op, not skip priority or stall.
   - **Both:** the same assemble and crank resolvers, never a human-only UI
     shortcut.

### Primitives needed

- **MISSING:** `CONTRAPTION_SYSTEM` (deck, sprockets, assemble, crank,
  sprocket identity/stack order), `VARIANT_UNSTABLE`, `TRIGGER_ENGINE` for
  crank, `CHOICE_ENGINE` (sprocket choice), `STACK_PRIORITY`,
  `ZONE_EVENTS` for assembled permanents.
- **PARTIAL:** none material; basic sorcery casting and cost payment exist.
- **EXISTS:** mana cost parsing/payment, basic spell resolution path.

### Required tests

- Assemble twice: two cards leave the Contraption deck, one per chosen
  sprocket; deck count decreases by two.
- Same sprocket twice: stack order is correct; different sprockets: separate
  stacks.
- Empty deck: no card moves, spell resolves.
- One-card deck: exactly one assembly.
- Countered spell: no assembly.
- Copied spell: two additional assemblies with independent choices.
- Crank at beginning of combat triggers each assembled Contraption's "When you
  crank" ability and the triggers resolve.
- Assembled Contraption destroyed: it leaves its sprocket and the stack
  reorders.
- No Contraption deck (excluded variant): legal no-op, no crash, no cards
  moved from library.

---

## 2. Flesh Burrower

- **scryfall_id:** `60499c90-a512-4abb-98eb-0735a7138421`
- **Catalog:** `{1}{G}`, MV 2, Creature — Insect, colors `G`, identity `G`,
  common, DSK #178, 2/2.
- **Oracle text (verbatim):**

```text
Deathtouch
Whenever this creature attacks, another target creature you control gains deathtouch until end of turn.
```

### Required behavior

1. **Deathtouch (printed keyword).**
   - Static ability. Any amount of damage (1 or more) dealt by this creature to
     another creature is lethal damage, regardless of the creature's toughness.
   - Applies to combat damage and to noncombat damage from this creature.
   - Does not affect damage dealt to players, planeswalkers or battles; it only
     changes whether damage to a creature is lethal.
   - With trample, assign only 1 damage to each blocker as lethal, then excess
     to the player/planeswalker.
   - A 0-power deathtouch source deals 0 damage; 0 damage is not damage and does
     not destroy anything.
   - Multiple instances are redundant.
2. **Attack trigger.**
   - Triggers when this creature is **declared as an attacker** during the
     declare attackers step. It does not trigger when it is put onto the
     battlefield attacking, and it does not trigger merely by being in combat.
   - Triggers once per attack declaration. Each additional combat phase and
     each extra attack declaration triggers it again.
   - Target: **another target creature you control**. "Another" excludes Flesh
     Burrower itself. The target may be attacking, blocking, tapped or untapped,
     and does not need to be in combat.
   - If its controller controls no other creature at the moment attackers are
     declared, the trigger has no legal target; it is not put on the stack and
     no prompt appears. It is not a "you may" ability and the target is
     mandatory when at least one other creature exists.
   - Targets are chosen when the trigger is put on the stack. Opponents may
     respond.
   - On resolution, the target gains deathtouch until end of turn (layer 6
     ability grant). The effect follows the creature, not control.
   - The ability is source-independent: if Flesh Burrower leaves the
     battlefield after triggering, the ability still resolves and grants
     deathtouch.
   - If the target is illegal at resolution (it left the battlefield or is no
     longer controlled by the player who chose it), the ability does not
     resolve.
   - If Flesh Burrower changes controllers after triggering, the ability is
     controlled by the player who controlled it when it triggered; that player
     chose "a creature you control", and the resolution does not re-evaluate
     control beyond target legality.
   - Granting deathtouch to a creature that already has it is redundant.
   - The grant ends during the cleanup step (end of turn). It does not expire
     earlier if Flesh Burrower leaves.
3. **Choices.** Which other creature to target. The trigger itself is
   mandatory.
4. **Edge cases.**
   - No other creature: no trigger at all (not a fizzle, because it never goes
     on the stack).
   - Target removed in response: fizzle; no deathtouch granted.
   - Flesh Burrower removed in response: grant still happens.
   - Two Flesh Burrowers attack: two triggers; each may target the same creature
     (redundant) or different creatures.
   - Target changes controllers before resolution: the target is no longer
     "a creature you control"; fizzle.
   - Target gains deathtouch, then deals 1 damage to a 5/5: the 5/5 is destroyed.
   - Target has trample: 1 damage to each blocker is lethal.
   - Target has 0 power: deathtouch does nothing.
   - The granted deathtouch expires at end of turn even if the source is gone.
   - Flesh Burrower itself deals 1 damage to a creature: lethal via its own
     printed deathtouch.
   - A token copy of Flesh Burrower has the same attack trigger.
5. **Human and bot requirements.**
   - **Human:** a target prompt on attack with a legal-target filter (creatures
     you control other than the source); hide the trigger entirely when no legal
     target exists; show the duration.
   - **Bot:** when it attacks with Flesh Burrower, choose the best other
     creature for deathtouch (e.g., a big blocker or a first-striker), and
     respect the no-target case. In combat, the bot must treat any positive
     damage from a deathtouch creature as lethal for both attacking and
     blocking, including the trample interaction.
   - **Both:** one layer-6 grant path and one combat-damage path.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` for "attacks" (declared attacker),
  `KEYWORD_GRANT` for deathtouch, `CONTINUOUS_LAYERS`/duration cleanup,
  `INTERVENING_IF` (not needed here, but the same condition system), target
  legality at resolution.
- **PARTIAL:** `KEYWORD_DEATHTOUCH` (bot heuristic only; human combat path does
  not enforce it), `COMBAT_BLOCKS`/`COMBAT_DAMAGE_EVENTS`, `COMBAT_TRAMPLE`
  (missing), `STACK_PRIORITY`.
- **EXISTS:** printed keyword matching (`keywords` includes Deathtouch), basic
  attack declaration in the human table, basic target prompt for spells.

### Required tests

- Attack with another creature present: target gains deathtouch until end of
  turn.
- Attack with no other creature: no trigger, no prompt, no log entry claiming a
  trigger.
- Target removed in response: fizzle.
- Source removed in response: grant still applies.
- 1 damage from a deathtouch creature kills a 5/5 in both seats.
- Deathtouch + trample assigns 1 per blocker and excess to the player.
- Two triggers, same target: redundant, no error.
- Grant expires at cleanup.
- Target changes controllers: fizzle.

---

## 3. Nettlecyst

- **scryfall_id:** `0a7cb0f8-2946-4b00-a192-0b31c8e1ec5c`
- **Catalog:** `{3}`, MV 3, Artifact — Equipment, colors `` (colorless),
  identity `` (colorless), rare, MKC #233.
- **Oracle text (verbatim):**

```text
Living weapon (When this Equipment enters, create a 0/0 black Phyrexian Germ creature token, then attach this to it.)
Equipped creature gets +1/+1 for each artifact and/or enchantment you control.
Equip {2}
```

### Required behavior

1. **Living weapon (triggered ETB).**
   - Triggers when Nettlecyst enters the battlefield from anywhere: cast,
     reanimated, put onto the battlefield by an effect, or a token copy entering
     the battlefield (token copies have the ability and trigger).
   - On resolution: create a **0/0 black Phyrexian Germ creature token** under
     the controller's control, then attach Nettlecyst to that token. Both
     actions are part of the same trigger resolution.
   - The Germ token is a creature with no abilities; colors black; creature
     types Phyrexian Germ; base power/toughness 0/0. It is **not** an artifact
     and not an enchantment by default.
   - The attachment happens before state-based actions are checked, so
     Nettlecyst's own static bonus (Nettlecyst is an artifact its controller
     controls) gives the Germ at least +1/+1 and it survives. If Nettlecyst's
     bonus were absent or the attachment failed, the 0/0 Germ would die as an
     SBA.
   - Living weapon is not optional. It triggers automatically.
   - If the token creation is prevented or replaced, the "then attach" step has
     nothing to attach to; Nettlecyst remains unattached. It does not attach to
     some other creature.
   - If an effect causes more than one Germ token to be created, the controller
     chooses which of the created tokens Nettlecyst attaches to (record the
     chosen behavior; the attach step still attaches to one of them).
   - If Nettlecyst enters as a copy of a card that is not an Equipment, it does
     not have living weapon and does not trigger. If the copy is an Equipment
     with living weapon, it triggers.
   - If the enter-the-battlefield event is replaced (e.g., "enters tapped" is
     irrelevant; "enters as a copy" changes the object), use the resulting
     object's abilities.
2. **Static bonus: "Equipped creature gets +1/+1 for each artifact and/or
   enchantment you control."**
   - Continuous effect in layer 7c. It applies only while Nettlecyst is
     attached to a creature; if unattached, no creature gets the bonus.
   - The count is the number of **distinct permanents** its controller controls
     that are an artifact, an enchantment, or both. A permanent that is both is
     counted once ("and/or" is a union, not a double count).
   - "You" is the controller of Nettlecyst (the source of the ability), not
     necessarily the controller of the equipped creature. Normally they are the
     same player; if they differ, use Nettlecyst's controller's permanents.
   - Nettlecyst counts itself (it is an artifact its controller controls). A
     non-artifact, non-enchantment equipped creature does not count itself.
   - The count is dynamic: it is recalculated continuously as artifacts and
     enchantments enter, leave, change types, or change control, and as
     Nettlecyst changes controllers or attachment.
   - The bonus is +X/+X, not counters. It stacks with other bonuses, counters,
     and multiple Nettlecysts.
   - If the equipped creature is also an artifact and/or enchantment, it counts
     itself, so it gets an extra +1/+1 from itself.
   - The effect applies in the P/T layer after characteristic-defining P/T and
     before/with other continuous effects according to layer and timestamp
     rules; the app needs a stable, deterministic order.
3. **Equip {2}.**
   - Activated ability: pay `{2}` and attach Nettlecyst to target creature you
     control.
   - Timing: sorcery speed — the controller's main phase, on their turn, with an
     empty stack. Equip does not use `{T}` and is unaffected by summoning
     sickness.
   - The target must be a creature controlled by the player activating the
     ability. A creature that is also an artifact/enchantment is still a legal
     target. The current equipped creature is a legal target (paying `{2}` to
     reattach to the same creature is legal but pointless).
   - Equip uses the stack and can be responded to; if the target becomes
     illegal, the ability does not resolve and Nettlecyst stays where it was.
   - An Equipment can be attached to at most one creature. Equipping to a new
     creature detaches it from the old one.
   - If Nettlecyst is animated into a creature, its own equip ability's target
     restrictions and self-attachment must be checked against the comprehensive
     rules rather than assumed; record the decision.
4. **Zone, control and state.**
   - If the equipped creature leaves the battlefield, Nettlecyst becomes
     unattached as a state-based action. If it was the Germ, the Germ is gone.
   - If Nettlecyst leaves the battlefield, the equipped creature loses the
     bonus immediately.
   - If Nettlecyst changes controllers, it remains attached; the bonus now
     counts the new controller's artifacts/enchantments. The new controller
     activates its equip ability.
   - If the equipped creature changes controllers, Nettlecyst remains attached;
     the bonus still applies to that creature and still uses Nettlecyst's
     controller's count. The equip ability can move it only to a creature its
     controller controls.
   - If Nettlecyst is destroyed while attached to a 0/0 Germ with no other
     bonus, the Germ dies as an SBA.
   - Copying Nettlecyst produces another Equipment with living weapon and its
     own bonus; two copies each grant.
5. **Choices.** Whether to equip; which creature to equip; which token to attach
   to if multiple Germs are created; whether to keep the current attachment.
6. **Human and bot requirements.**
   - **Human:** living weapon creates and attaches the Germ automatically and
     visibly; the inspector shows the Germ's live P/T with the bonus; equip UI
     filters to creatures you control, charges `{2}`, enforces sorcery timing,
     and moves the attachment; the bonus updates immediately as artifacts and
     enchantments change; the 0/0 SBA is not applied while attached.
   - **Bot:** when it casts Nettlecyst, create the Germ and attach; recompute the
     bonus whenever the board changes; use equip to move Nettlecyst to a better
     creature when profitable; keep the Germ alive; treat the Germ as a 1/1 (or
     larger) creature for combat; handle the 0/0 death if the Equipment is
     removed.
   - **Both:** the same living-weapon trigger, attachment state machine, and
     dynamic-count continuous effect.

### Primitives needed

- **MISSING:** `LIVING_WEAPON`, Germ token definition in `TOKEN_DEFINITION`,
  `DYNAMIC_PT_COUNT`, `CONTINUOUS_LAYERS` (layer 7c with timestamps/duration),
  live `EQUIPMENT_ATTACH` state machine, `OWNER_CONTROLLER`, `SBA_ENGINE` for
  the 0/0 Germ and unattach, `TRIGGER_ENGINE` (ETB).
- **PARTIAL:** `EQUIPMENT_ATTACH` — `equipment.ts` has generic equip-cost
  parsing (`{2}` is parsed) and attach legality, but only fixed grants and no
  living weapon/dynamic P/T; `TOKEN_DEFINITION` — only Treasure and Spirit
  Soldier; `ZONE_EVENTS`.
- **EXISTS:** `isEquipment`, `parseEquipCost`, `getEquipLegality`, mana cost
  parsing and payment.

### Required tests

- Cast Nettlecyst: a 0/0 black Phyrexian Germ token is created and Nettlecyst is
  attached to it; the Germ is 1/1 (Nettlecyst's own artifact counts).
- Add another artifact: Germ grows to 2/2. Add an enchantment: 3/3. Remove one:
  drops by one.
- A permanent that is both artifact and enchantment counts once.
- Nettlecyst itself always counts.
- Equip `{2}` moves Nettlecyst to another creature; the old creature loses the
  bonus, the new one gains it.
- Equip to a creature you do not control: rejected.
- Equip at instant speed / opponent's turn / nonempty stack: rejected.
- Equip target removed in response: Nettlecyst stays attached to the old
  creature.
- Destroy Nettlecyst while it equips a 0/0 Germ: the Germ dies.
- Equip Nettlecyst to a nonartifact creature with one other artifact: bonus is
  +2/+2 (Nettlecyst + other artifact).
- Control change of Nettlecyst: the count switches to the new controller's
  permanents.
- Two Nettlecysts: each triggers, each creates a Germ, bonuses stack.
- Token-doubling: two Germs, Nettlecyst attaches to one, record the choice.
- If token creation is prevented: Nettlecyst remains unattached.

---

## 4. Muse Drake

- **scryfall_id:** `78d9d317-c429-4a63-bfae-d0dd7cab4b46`
- **Catalog:** `{3}{U}`, MV 4, Creature — Drake, colors `U`, identity `U`,
  common, J25 #330, 1/3.
- **Oracle text (verbatim):**

```text
Flying
When this creature enters, draw a card.
```

### Required behavior

1. **Flying (printed keyword).**
   - Evasion: can't be blocked except by creatures with flying or reach. Can
     block only creatures with flying or reach.
   - Enforced at block declaration for both seats. A creature with "can block as
     though it had flying" or "can block creatures as though they didn't have
     abilities" is handled by the effect layer.
   - If Muse Drake loses flying after blockers are declared, the already-declared
     block remains legal (legality is checked when blocks are declared).
   - If a non-flying creature is somehow declared as a blocker illegally, the
     engine must reject it before the block exists.
   - Flying does not affect targeting or damage; it is only a blocking
     restriction/evasion ability.
2. **ETB trigger: draw a card.**
   - Triggers when Muse Drake enters the battlefield from any zone (cast,
     reanimated, flickered, token copy).
   - Mandatory, no target, no choice. On resolution its controller draws one
     card.
   - The trigger uses the stack and is source-independent: if Muse Drake leaves
     the battlefield before resolution, the draw still happens.
   - If it enters during the resolution of another spell or ability, the trigger
     waits and is put on the stack after that resolution completes, in APNAP
     order with other simultaneous triggers.
   - If several permanents enter simultaneously (e.g., a mass reanimation),
     each Muse Drake triggers separately; order them APNAP.
   - The draw is a normal card draw: apply per-draw replacement effects, count
     toward "whenever you draw" triggers, and if the library is empty the player
     loses the game as a state-based action.
   - If the controller has an effect that prevents drawing cards, the draw is
     skipped; the trigger still resolves.
   - If Muse Drake enters under another player's control, that player draws.
3. **Choices.** None.
4. **Edge cases.**
   - Empty library on resolution: the controller loses.
   - Draw replaced (e.g., "if you would draw a card, draw two instead"): draw
     two.
   - Muse Drake removed in response to its own ETB: still draws.
   - Flicker: leaves and re-enters; the new object triggers again.
   - Token copy entering: triggers.
   - Two Muse Drakes entering together: two draws, APNAP order.
   - Blocking: a 1/1 ground creature cannot block it; a reach creature can.
   - Attacking into a flying blocker: legal; into a non-flying blocker: illegal.
5. **Human and bot requirements.**
   - **Human:** automatic ETB draw with a log entry; block UI enforces flying on
     both sides; no manual draw needed.
   - **Bot:** draws on entry; uses flying for attack evasion (already a heuristic)
     and, importantly, enforces flying when blocking and when the human attacks;
     handles deck-out.
6. **Both:** one draw path with replacement and empty-library loss.

### Primitives needed

- **MISSING:** `TRIGGER_ENGINE` general ETB (only Great Henge exists),
  `DRAW_ENGINE` per-draw replacement/empty-library loss, `COMBAT_EVASION`
  enforcement for the human block path.
- **PARTIAL:** `KEYWORD_FLYING` (bot heuristic only), `STACK_PRIORITY`,
  `ZONE_EVENTS`, `SBA_ENGINE` (empty-library loss).
- **EXISTS:** printed keyword matching, basic draw helper, basic ETB cost-free
  trigger shape from `battlefield-entries.ts`.

### Required tests

- Enter from hand: draw one.
- Enter in response to removal: still draw.
- Empty library: loss.
- Flicker: draw again.
- Token copy: triggers.
- Two simultaneous entries: two draws in APNAP order.
- Flying: ground creature cannot block; reach/flying can; Muse Drake cannot
  block a ground attacker.
- Draw replacement applies.

---

## 5. Vedalken Entrancer

- **scryfall_id:** `559bdfd6-8baf-430d-a4c4-5acf81e58b62`
- **Catalog:** `{3}{U}`, MV 4, Creature — Vedalken Wizard, colors `U`, identity
  `U`, common, JMP #188, 1/4.
- **Oracle text (verbatim):**

```text
{U}, {T}: Target player mills two cards.
```

### Required behavior

1. **Activated ability.**
   - Cost: `{U}` plus `{T}`. Both are paid at activation. The tap is part of the
     cost; the permanent must be untapped.
   - Creature with a `{T}` ability: summoning sickness applies. It can be
     activated only if the creature has been controlled continuously since the
     turn began or has haste/does not have summoning sickness. (A creature
     without haste that entered this turn cannot activate it.)
   - The ability uses the stack, can be responded to, and can be countered by
     "counter target activated ability". It is not a mana ability.
   - Timing: any time its controller has priority, including an opponent's turn,
     in any phase, with a nonempty stack.
   - Target: **target player**. Any player still in the game, including the
     controller. Choose the target when activating.
   - If the target player is no longer in the game at resolution, the ability
     does not resolve. (In a two-player game the target cannot leave mid-stack
     without ending the game.)
   - Source independence: if Vedalken Entrancer leaves the battlefield, is
     tapped, or loses the ability in response, the ability still resolves
     because costs were paid and the ability is already on the stack.
   - If the ability is countered, the mana is spent and the creature stays
     tapped.
   - If the controller cannot pay `{U}` or the creature is tapped, the
     activation is illegal and must not be offered.
2. **Mill two.**
   - Put the top two cards of the target player's library into their graveyard
     as one mill action. If the library has only one card, mill one; if it is
     empty, mill nothing.
   - Milling from an empty library is **not** a loss. This is the key difference
     from drawing.
   - The milled cards go to the graveyard face up (public). They are not
     revealed first as a separate action, but the graveyard is public.
   - Apply replacement effects that change where milled cards go (e.g., "if a
     card would be put into a graveyard from your library, exile it instead").
   - "Mill two" is two cards in one action, but effects that trigger "whenever a
     card is put into a graveyard from anywhere" or "whenever you mill" see the
     mill; decide whether the implementation emits one event or one per card,
     consistently for both seats. The prior engine has no event model.
   - If an effect says "if you would mill, mill one more" or similar, apply it.
3. **Choices.** Target player (self, one opponent, or a specific player in
   multiplayer); whether to activate.
4. **Edge cases.**
   - Target self: legal; mills own library; no life loss.
   - Target opponent with 1 card: mill 1, library empty, no loss.
   - Target opponent with 0 cards: mill 0, no loss.
   - Tapped: cannot activate.
   - Summoning sick without haste: cannot activate.
   - Already used this turn: tapped; cannot activate again until untapped.
   - `{U}` unpaid: cannot activate.
   - Source destroyed in response: mill still happens.
   - Ability countered: mana spent, source tapped, no mill.
   - Target player left the game: no mill; ability removed/fizzles.
   - Two Vedalken Entrancers: two separate activations, each tapping its own
     source.
   - Milling a card with a "when this card is put into a graveyard" trigger:
     trigger.
5. **Human and bot requirements.**
   - **Human:** activation button shows cost and legality (tap + `{U}` +
     untapped/not sick), then a player picker; mill animation/log; no draw-loss
     on empty.
   - **Bot:** uses it to mill opponents (deck-out plan), or itself only for a
     graveyard plan; tracks tap/summoning sickness; activates at instant speed
     when it has spare `{U}`; never treats milling an empty library as a loss.
   - **Both:** one mill resolver and one activated-ability legality check.

### Primitives needed

- **MISSING:** `ACTIVATED_ABILITY_ENGINE` general (mana + tap cost, instant
  timing), `PLAYER_TARGETING`, `MILL`, per-card graveyard events (or a decided
  single mill event), target legality at resolution.
- **PARTIAL:** `STACK_PRIORITY`, `ZONE_EVENTS`, `MULTIPLAYER_PLAYERS`,
  `SBA_ENGINE` (not relevant to mill but needed around the game).
- **EXISTS:** `canActivateTapAbility` / summoning-sickness checks, mana parsing
  and colored payment, `cardHasKeyword` for haste.

### Required tests

- Activate with `{U}`: target mills two; both go to graveyard; library shrinks.
- Target has one card: mill one.
- Target has zero: mill zero, no loss.
- Target self: legal.
- Summoning sick: activation rejected.
- Already tapped: activation rejected.
- No `{U}`: activation rejected.
- Source destroyed in response: mill still resolves.
- Ability countered: source tapped, no mill.
- Target player left: no mill.
- Milled card's graveyard trigger fires.

---

## 6. Spry and Mighty

- **scryfall_id:** `152b7374-e991-443f-b6ca-914415635c4a`
- **Catalog:** `{4}{G}`, MV 5, Sorcery, colors `G`, identity `G`, rare,
  ECL #195.
- **Oracle text (verbatim):**

```text
Choose exactly two creatures you control. You draw X cards and the chosen creatures get +X/+X and gain trample until end of turn, where X is the difference between the chosen creatures' powers.
```

### Required behavior

1. **Casting.**
   - Ordinary sorcery: the caster's main phase, on their turn, empty stack.
   - No targets. The two creatures are **chosen**, not targeted, so hexproof,
     shroud, protection and ward do not stop the effect, and the choice is made
     after the spell resolves (opponents cannot respond to the choice itself,
     only to the spell before resolution).
2. **Resolution: choose exactly two creatures you control.**
   - The choice is made during resolution, from the creatures the caster
     controls at that moment. The two must be distinct; the same creature cannot
     be chosen twice.
   - If the caster controls two or more creatures, they must choose exactly two.
     The choice is mandatory.
   - If the caster controls fewer than two creatures at resolution, the
     instruction cannot be completed; no creatures are chosen and the rest of
     the spell has no effect (no X, no draw, no buff). Record this behavior and
     verify it against the card's rulings; do not silently choose one creature
     or choose the same creature twice.
   - Tokens, face-down creatures and animated permanents that are creatures
     count. Phased-out permanents do not count (they are not on the
     battlefield). A creature that entered this turn counts.
3. **Compute X.**
   - `X` is the **difference between the chosen creatures' powers**: the larger
     power minus the smaller power, a non-negative integer. If the powers are
     equal, X = 0.
   - Use each chosen creature's **effective power at resolution**, including
     counters, continuous effects and characteristic-defining P/T. A negative
     power is possible; e.g., powers −1 and 2 give X = 3.
   - X is computed once, after the choice and before applying the +X/+X. Do not
     recompute X after the buff is applied or after the draw.
   - If either chosen creature has power `*`, use its current effective value.
4. **Draw X cards.**
   - Draw X cards one at a time, applying per-draw replacements. If X = 0, draw
     nothing.
   - If the library runs out while drawing, the player loses as a state-based
     action (after the spell finishes resolving); the remaining effects do not
     matter.
   - Draw triggers wait until the spell finishes resolving and then go on the
     stack in APNAP order.
   - If an effect replaces or modifies draws, apply it per card.
5. **Apply +X/+X and trample until end of turn.**
   - Both chosen creatures get +X/+X (the same X) and gain trample until end of
     turn. This is a layer 7c P/T effect plus a layer 6 keyword grant, both with
     an end-of-turn duration.
   - If X = 0, both still get +0/+0 and gain trample.
   - The bonus is not counters. It stacks with counters, other pumps and multiple
     castings. It applies after characteristic-defining P/T.
   - Trample is functional: assign lethal damage to each blocker in order, then
     the excess to the player/planeswalker. With deathtouch, 1 damage is lethal.
   - The grant follows the creature; it doesn't expire early if the source
     leaves (the spell is already off the stack). It expires in cleanup.
6. **Choices.** Which two creatures (from the creatures the caster controls),
   made at resolution; then no further choices except damage assignment later
   in combat.
7. **Edge cases.**
   - Two creatures, powers 2 and 5: X = 3, draw three, both get +3/+3 and
     trample.
   - Equal powers: X = 0, draw zero, both still gain trample.
   - One creature or zero: no effect (per the "exactly two" wording).
   - Same creature twice: illegal; the UI/resolver must reject it.
   - Negative power: X is still the non-negative difference.
   - Power 0 and power 4: X = 4.
   - X exceeds library size: draw as much as possible and lose.
   - A chosen creature is removed in response to the spell: it is not there to
     choose; the caster chooses from the remaining creatures.
   - A chosen creature has protection from green: the spell does not target, so
     the buff still applies.
   - A chosen creature has hexproof/shroud: irrelevant, no targeting.
   - A chosen creature changes controllers before resolution: it is not a
     creature the caster controls at resolution and cannot be chosen.
   - The spell is copied: the copy chooses independently and recomputes X.
   - The spell is countered: no choice, no effect.
   - An effect doubles draws: each of the X draws is doubled.
   - An effect modifies P/T after the buff: applies separately.
8. **Human and bot requirements.**
   - **Human:** a resolution modal that requires exactly two distinct creatures
     and disables confirmation otherwise; a live X preview from current powers;
     then draw and buff both; reject one or zero; show trample.
   - **Bot:** choose two creatures maximizing value (e.g., two big attackers with
     different powers, or a large power gap for cards), compute X, draw, apply
     the pump/trample, and use trample in combat. It must handle the fewer-than-
     two case as a no-op and never crash.
   - **Both:** the same effective-power computation and the same layer-7c/trample
     application.

### Primitives needed

- **MISSING:** `CHOICE_ENGINE` ("choose exactly N", at resolution, distinct),
  `DYNAMIC_PT_COUNT`-style dynamic bonus but for an absolute power difference,
  `DRAW_ENGINE` for X with empty-library loss, `KEYWORD_TRAMPLE`,
  `KEYWORD_GRANT` for trample, `CONTINUOUS_LAYERS` with until-end-of-turn
  duration, `INTERVENING_IF`-adjacent condition handling (fewer than two).
- **PARTIAL:** `EFFECTIVE_PT` (base + scalar counters only; no continuous
  layers), `STACK_PRIORITY`, `COMBAT_DAMAGE_EVENTS` (none), `SBA_ENGINE`.
- **EXISTS:** cost parsing and sorcery casting, `getEffectiveCreaturePower`
  basics, basic draw.

### Required tests

- Powers 2 and 5: X = 3; draw three; both +3/+3 and trample.
- Equal powers: X = 0; draw zero; both trample.
- One/zero creatures: no effect.
- Reject choosing the same creature twice.
- Negative power: correct non-negative difference.
- Draw more than library: loss.
- Protection from green: buff still applies.
- Copied spell: independent choices and X.
- Countered: no effect.
- End-of-turn expiry of P/T and trample.
- Trample damage assignment through a blocker.
- Chosen creature removed before resolution: not eligible.

---

## 7. Lay Waste

- **scryfall_id:** `22061b5e-81d3-4c7f-ab39-7ee719c13cef`
- **Catalog:** `{3}{R}`, MV 4, Sorcery, colors `R`, identity `R`, common,
  ONS #216.
- **Oracle text (verbatim):**

```text
Destroy target land.
Cycling {2} ({2}, Discard this card: Draw a card.)
```

### Required behavior

1. **Casting.**
   - Ordinary sorcery: caster's main phase, on their turn, empty stack.
   - Requires a legal target to be cast. The target is chosen as part of
     casting; if no land can be targeted, the spell cannot be cast.
   - Target: a **land** permanent. Any player's land, including the caster's
     own, basic or nonbasic, artifact land, or a land that is also a creature.
     Not a nonland permanent, not a player, not a card in a non-battlefield
     zone.
   - If the target becomes illegal before resolution, the spell does not
     resolve.
2. **Destroy target land.**
   - "Destroy" moves the permanent from the battlefield to its owner's
     graveyard. It is not a sacrifice.
   - Indestructible lands are not destroyed (the spell resolves, the land stays).
   - Regeneration shields can replace destruction (a land that is a creature can
     regenerate; a noncreature land normally cannot regenerate).
   - If the land is also a creature, it dies and normal "dies" triggers fire.
   - If the land is a token, it ceases to exist after leaving the battlefield.
   - Replacement effects (e.g., "if a land would be put into a graveyard, exile
     it instead") apply.
   - Protection/hexproof/shroud/ward: the spell is red and targets. A land with
     protection from red cannot be targeted if the caster is not its controller
     (protection) and is an illegal target; hexproof prevents opponents from
     targeting it; shroud prevents all targeting; ward triggers on targeting if
     the land has ward. These must be checked at targeting and again at
     resolution.
   - A land that is phased out is not on the battlefield and cannot be targeted
     (or becomes an illegal target if it phases out in response).
   - Destroying a land does not empty mana already in pools; it can strand a
     player's future mana.
   - If the land is indestructible, the spell still resolves; it simply does
     nothing to that land.
3. **Cycling {2}.**
   - Cycling is an activated ability of the card **while it is in its owner's
     hand**: pay `{2}` and discard Lay Waste as a cost, then draw a card on
     resolution.
   - Cost: `{2}` (generic) and the discard. The discard is part of the cost and
     happens at activation; it cannot be responded to. If the card cannot be
     discarded (an effect prohibits it), the ability cannot be activated.
   - Timing: any time the player has priority, at instant speed, including an
     opponent's turn and with a nonempty stack. It is not a spell; it doesn't
     use normal sorcery timing.
   - The ability uses the stack and can be countered by "counter target
     activated ability"; the card is already discarded and stays in the
     graveyard.
   - On resolution, draw a card. Apply per-draw replacement; if the library is
     empty, the player loses.
   - Cycling is not casting Lay Waste. It does not trigger "whenever you cast"
     effects. It does trigger "whenever you cycle" effects if such effects exist
     (none on this card, but the engine should distinguish).
   - The card can be cycled only from hand. Exile/graveyard/library copies cannot
     be cycled unless an effect says so.
   - If a replacement effect changes the discard destination (e.g., exile
     instead), the cost is still paid and the card may be exiled; the ability
     still draws on resolution.
   - If the cycle ability is copied, the copy does nothing meaningful (the
     discard already happened); record the behavior, but do not allow a copy to
     draw twice from one discard unless the rules say so.
4. **Choices.** Whether to cast or cycle; which land to target; when to cycle.
5. **Edge cases.**
   - Target a nonland: rejected before casting.
   - No lands on the battlefield: cannot cast.
   - Target an indestructible land: spell resolves, land survives.
   - Target a land with protection from red (opponent's): illegal target.
   - Target a land that phases out in response: fizzle.
   - Target a land-creature: it dies; "dies" triggers.
   - Target own land: legal.
   - Cycling with exactly `{2}` available: legal.
   - Cycling with no `{2}`: rejected.
   - Cycling on an opponent's turn: legal.
   - Cycling with an empty library: draw attempt loses.
   - Cycle ability countered: card remains discarded; no draw.
   - Discard prohibited: cannot cycle.
   - Discard replaced with exile: still a paid cost; draw still happens.
   - Cast normally, then later cycle a second copy: independent.
6. **Human and bot requirements.**
   - **Human:** a land-only target picker (both sides' lands, with protection/
     hexproof/ward filtering); destroy resolution; a "Cycle" action in hand
     that charges `{2}`, discards, and draws; instant-speed availability.
   - **Bot:** uses cycling to dig for lands/answers when it has spare `{2}`;
     destroys key lands (e.g., a color source, a utility land, a man-land). It
     must never target a protected/hexproof land and must respect indestructible.
   - **Both:** one destroy resolver with indestructible/regeneration and one
     cycling ability.

### Primitives needed

- **MISSING:** `CYCLING` (hand activated ability, discard-as-cost, draw),
  `LAND_TARGETING` restriction, `DESTROY_SEMANTICS` (indestructible,
  regeneration), `TARGET_LEGALITY` (protection/hexproof/shroud/ward/phasing),
  `ACTIVATED_ABILITY_ENGINE` general.
- **PARTIAL:** `getTargetingSpec` (destroy target permanent but not
  land-restricted), `STACK_PRIORITY`, `ZONE_EVENTS`, `DRAW_ENGINE`.
- **EXISTS:** mana cost parsing/payment, `isPermanentCard`, basic destroy
  handler.

### Required tests

- Destroy a land: it goes to its owner's graveyard.
- Target a nonland: rejected.
- No land: cannot cast.
- Indestructible land: survives.
- Protection from red / hexproof target: rejected/fizzle.
- Land-creature: dies with "dies" trigger.
- Cycle: pay `{2}`, discard, draw.
- Cycle on an opponent's turn and with a nonempty stack.
- Cycle without `{2}`: rejected.
- Cycle ability countered: no draw, card stays in graveyard.
- Empty library on the cycle draw: loss.
- Discard replacement to exile: cost paid, draw happens.
- Cast normally: destroy effect.

---

## 8. Lotus Bloom

- **scryfall_id:** `db89ae4d-1cc2-41d8-a4de-a54b958c4429`
- **Catalog:** no mana cost (``), MV 0, Artifact, colors `` (colorless),
  identity `` (colorless), rare, TSR #270.
- **Oracle text (verbatim):**

```text
Suspend 3—{0} (Rather than cast this card from your hand, pay {0} and exile it with three time counters on it. At the beginning of your upkeep, remove a time counter. When the last is removed, you may cast it without paying its mana cost.)
{T}, Sacrifice this artifact: Add three mana of any one color.
```

### Required behavior

1. **No mana cost / casting.**
   - Lotus Bloom has no mana cost. It cannot be cast normally from hand; its
     mana value is 0.
   - The normal route to the battlefield is suspend, plus any effect that lets a
     player cast a card without paying its mana cost or from exile.
   - It is colorless and has no color identity; it is an artifact.
2. **Suspend 3—{0}.**
   - Suspend is a keyword ability with three parts (CR 702.62).
   - **Part 1 — special action from hand.** Its owner may pay `{0}` and exile it
     with **three time counters** on it. This is a special action that does not
     use the stack; it is not a cast, cannot be countered, and does not trigger
     "whenever you cast" abilities. It is taken when the player has priority
     (special actions per CR 116.2; confirm the exact timing the app will
     enforce, and record it). The time counters are placed on the exiled card.
   - **Part 2 — upkeep removal trigger.** While the card is suspended (exiled
     with a time counter and has suspend), its owner's upkeep triggers: remove
     a time counter from it. This is a triggered ability that uses the stack. It
     triggers at the beginning of the **owner's** upkeep, not the controller's
     (an exiled card has no controller).
   - **Part 3 — last-counter free-cast trigger.** When the last time counter is
     removed from the suspended card, if it is still exiled, its owner may cast
     it without paying its mana cost. This is a triggered ability. The cast
     happens during the resolution of that trigger; it ignores normal timing
     (a suspended sorcery can be cast during the upkeep). If the owner declines,
     the card remains exiled with no time counters and is not cast later by
     this ability. (Verify the one-shot behavior against the card's rulings; do
     not grant a lingering permission.)
   - Time counters can be removed by the upkeep trigger or by other effects
     (e.g., "remove all time counters"). "When the last time counter is
     removed" triggers regardless of what removed it. If several counters are
     removed at once, the last removal triggers part 3 once.
   - If the card leaves exile before the last-counter trigger resolves, no cast.
   - If part 3 is countered by an effect that counters triggered abilities, the
     card remains exiled with no counters and is not cast.
   - The card is copied? A token copy on the battlefield has no suspend path; a
     token that leaves the battlefield ceases to exist, so it cannot sit in
     exile with time counters.
   - If the card is returned from exile to hand, it can be suspended again; the
     old counters are gone with the zone change.
   - If the suspend special action is taken, the card is face up in exile;
     opponents can see it and its counters.
3. **Mana ability: `{T}, Sacrifice this artifact: Add three mana of any one
   color.`**
   - It is a **mana ability**: no target, adds mana, so it resolves immediately
     without using the stack and cannot be responded to. It can be activated
     whenever the player has priority or is paying a cost.
   - Cost: `{T}` (the artifact must be untapped) and sacrifice Lotus Bloom (it
     goes to the graveyard). As an artifact it has no summoning sickness; if it
     is animated into a creature, summoning sickness would apply to `{T}`
     unless it has haste.
   - Effect: choose one of the five colors (`W`, `U`, `B`, `R`, `G`); add
     **three mana of that one color** to the controller's mana pool. It cannot
     add colorless, and it cannot split the three mana among colors. This is a
     single color choice for all three.
   - The mana is normal mana subject to the usual pool-emptying rules; it can
     pay costs during the current step/phase.
   - If the artifact cannot be sacrificed or tapped, the ability cannot be
     activated. If the player has no legal choice (impossible; all five colors
     always legal), it still requires a choice.
   - The ability is not a spell and cannot be countered by "counter target
     spell"; only effects that counter activated abilities could interact, but
     mana abilities can't be targeted by normal counters.
4. **Choices.** When to suspend; which color for the mana ability; whether to
   cast when the last counter is removed.
5. **Edge cases.**
   - Suspend for `{0}` on turn 1: legal; three time counters.
   - Three upkeeps: remove one per upkeep; the third removal triggers the free
     cast.
   - Decline the free cast: stays exiled with zero counters, never cast by
     suspend.
   - Remove the last counter early with another effect: part 3 triggers
     immediately.
   - Remove multiple counters at once: part 3 triggers once.
   - Counter the part-3 trigger: no cast.
   - Card leaves exile: no cast.
   - Counter the cast spell: goes to graveyard; no re-suspend.
   - Returned to hand: can suspend again.
   - Mana ability: exactly three mana of one color; choice mandatory.
   - Activated while the artifact is tapped: illegal.
   - Animated creature with summoning sickness: `{T}` illegal.
   - Mana ability with a "can't be sacrificed" effect: illegal.
   - Two Lotus Blooms suspended: independent counters and triggers.
   - Token copy: cannot be suspended; if it leaves the battlefield it ceases to
     exist instead of going to exile.
6. **Human and bot requirements.**
   - **Human:** suspend action in hand (pay `{0}`, exile, place three time
     counters); an exile view showing suspended cards and their time counters;
     automatic upkeep removal with a log; a "cast without paying" prompt on the
     last counter; a color picker for the mana ability that adds three of one
     color.
   - **Bot:** suspends Lotus Bloom early (turn 1) when it has no better use;
     tracks time counters; casts it when the last counter is removed (or
     declines only if it has a reason); uses the mana ability with a color
     choice that fits its hand; respects the tap/sacrifice cost.
   - **Both:** the same suspend state machine, time-counter removal, free-cast
     prompt, and three-of-one-color mana ability.

### Primitives needed

- **MISSING:** `SUSPEND` (special action, suspended state, time counters,
  owner-upkeep trigger, last-counter free-cast trigger), `TYPED_COUNTERS` on
  exiled cards, `SPECIAL_ACTION`, `FREE_CAST`, `TRIGGER_ENGINE` (upkeep and
  last-counter), `MANA_ABILITY` for "three mana of any one color",
  `ZONE_EVENTS` for exile/counter changes.
- **PARTIAL:** mana pool and colored mana payment (`fixed-mana.ts`,
  `chosen-mana.ts`, `filtered-mana.ts`), `ACTIVATED_ABILITY_ENGINE`,
  `STACK_PRIORITY`.
- **EXISTS:** cost parsing (including `{0}`), `isPermanentCard`, basic
  activated mana abilities, basic exile zone array.

### Required tests

- Suspend for `{0}`: card exiled with three time counters; not castable
  normally.
- Each owner upkeep removes one counter.
- Third removal: free cast prompt; casting puts it on the battlefield.
- Decline: stays exiled with zero counters; no later free cast.
- Remove last counter with another effect: part 3 triggers.
- Remove multiple counters at once: one trigger.
- Counter part 3: no cast.
- Counter the cast spell: graveyard.
- Mana ability: adds three of the chosen color; cannot split; cannot choose
  colorless.
- Tapped artifact: mana ability rejected.
- Animated summoning-sick creature: `{T}` rejected.
- Multiple blooms independent.
- Returned to hand: can suspend again.

---

## 9. Nightsquad Commando

- **scryfall_id:** `80306d10-0da7-4ee7-b975-ef6c9b535a2a`
- **Catalog:** `{2}{B}`, MV 3, Creature — Human Soldier, colors `B`, identity
  `B`, common, IKO #98, 2/3.
- **Oracle text (verbatim):**

```text
When this creature enters, if you attacked this turn, create a 1/1 white Human Soldier creature token.
```

### Required behavior

1. **ETB trigger with intervening-if.**
   - Triggers when Nightsquad Commando enters the battlefield from any zone
     (cast, reanimated, flickered, token copy).
   - The clause "if you attacked this turn" is an **intervening-if** condition
     (CR 603.4): it is checked when the trigger would be put on the stack and
     again when it resolves. If it is false at trigger time, the ability does not
     trigger. If it becomes false before resolution (rare), it does nothing.
   - "You" is the player who controls Nightsquad Commando when it enters (the
     trigger's controller). If it enters under another player's control, that
     player's attack history is checked and that player gets the token.
2. **"Attacked this turn".**
   - True if that player has **declared at least one creature as an attacker**
     during the current turn. It does not require the creature to still be
     attacking, to still be on the battlefield, or to still be controlled by
     that player.
   - A creature that was put onto the battlefield attacking was not declared as
     an attacker, so it does not make the player "attacked this turn" by
     itself.
   - Attacks in any combat phase of the current turn count, including additional
     combat phases.
   - The history is per player and is reset at the start of each turn (each new
     turn begins with "has not attacked yet"). Within the turn it never reverts,
     even if all attackers leave combat or die.
   - On an opponent's turn, the player normally has not attacked this turn; the
     check is against the current turn, not "their last turn".
   - In a multiplayer/team game, define "you attacked" per player (or per team
     in a two-headed-giant mode) consistently for both seats.
3. **Token.**
   - Create a **1/1 white Human Soldier creature token** under the controller's
     control. White, creature type Human Soldier, no abilities, base P/T 1/1.
   - It is a normal token: token-doubling and token-replacement effects apply;
     it enters the battlefield (so its own ETB triggers, if any, would apply —
     it has none); it can be sacrificed, blocked, etc.
   - The token is not a copy of Nightsquad Commando.
4. **Resolution.**
   - The trigger is mandatory; no target.
   - It uses the stack and is source-independent: if Nightsquad Commando leaves
     the battlefield before resolution, the token is still created (provided the
     intervening-if is still true).
   - If the turn changed before resolution (extremely unlikely; e.g., an extra
     turn begins), "this turn" is evaluated at resolution against the current
     turn; use the resolution-time check.
5. **Choices.** None.
6. **Edge cases.**
   - Enters before the declare attackers step: no token (the player has not
     attacked yet), even if they attack later.
   - Enters after attackers are declared: token.
   - Enters in the second main phase after attacking: token.
   - Enters on a later turn: no token (history reset).
   - Attacked with a creature that died: token.
   - Attacked only with a creature put onto the battlefield attacking: no token
     (not declared).
   - Attacked with a token: token.
   - Flicker/reanimate on the same turn after attacking: token.
   - Multiple Commandos: multiple tokens.
   - Enters under an opponent's control after that opponent attacked: they get
     the token.
   - Token creation replaced/prevented: follow the replacement.
   - The trigger is copied: the copy creates another token if the condition is
     true.
   - Enters during combat after attackers but before blockers: token.
7. **Human and bot requirements.**
   - **Human:** automatic trigger with an attack-history check; no prompt when
     the player has not attacked; a token appears in the correct phase.
   - **Bot:** track its own "attacked this turn" flag when it declares attackers;
     when it casts or reanimates Nightsquad Commando after attacking, create the
     token; when it enters before combat, do not. Do not count creatures put onto
     the battlefield attacking.
   - **Both:** one per-player turn-history store and one intervening-if evaluator.

### Primitives needed

- **MISSING:** `ATTACK_HISTORY` (per-player "attacked this turn", reset each
  turn), `INTERVENING_IF`, Human Soldier token in `TOKEN_DEFINITION`, general
  `TRIGGER_ENGINE` for ETB, `TOKEN_DEFINITION` for arbitrary tokens.
- **PARTIAL:** `battlefield-entries.ts` (single ETB primitive), `ZONE_EVENTS`,
  `STACK_PRIORITY`, `MULTIPLAYER_PLAYERS`.
- **EXISTS:** basic token creation path (`buildTokenCard` can be extended),
  creature type matching by type line.

### Required tests

- Cast after attacking: 1/1 white Human Soldier token.
- Cast before attacking: no token.
- Attack with a creature that dies: token.
- Put a creature onto the battlefield attacking: no token.
- Enters in second main: token.
- Next turn: no token.
- Multiple Commandos: multiple tokens.
- Flicker after attacking: token.
- Enters under opponent's control after that opponent attacked: token for them.
- Trigger copied: another token.
- Token is 1/1 white Human Soldier with no abilities.
- Token creation replaced: follow replacement.

---

## 10. Live Fast

- **scryfall_id:** `ad0bb8da-ad05-43d9-aba3-d917744168fe`
- **Catalog:** `{2}{B}`, MV 3, Sorcery, colors `B`, identity `B`, common,
  KLD #87.
- **Oracle text (verbatim):**

```text
You draw two cards, lose 2 life, and get {E}{E} (two energy counters).
```

### Required behavior

1. **Casting.** Ordinary sorcery: the caster's main phase, on their turn, empty
   stack. No targets. Can be copied; a copy is not cast and repeats the whole
   effect.
2. **Resolution, in order.**
   - **Draw two cards.** Draw a card twice (two separate draw events). Apply
     per-draw replacement effects ("if you would draw a card, ...") and count
     "whenever you draw a card" triggers.
   - If the library has one card, draw it and then attempt the second draw; the
     player loses the game as a state-based action. If the library is empty,
     the first draw attempt loses the game.
   - **Lose 2 life.** This is life loss, not damage; it is not prevented by
     damage prevention. Apply replacement/modification effects for life loss
     (e.g., "if you would lose life, you lose that much life minus 1"). If the
     player's life total is 2 or less, they lose as a state-based action after
     the spell resolves.
   - **Get `{E}{E}`.** Put two energy counters on the player. Energy counters
     are per-player counters, not permanents; they persist across turns, have no
     upper limit, and are spent only on `{E}` costs. Apply effects that modify
     how much energy is gained.
   - All three effects happen during one resolution; no player receives priority
     between them. Triggers caused by the draw, life loss or energy gain are put
     on the stack after the spell finishes resolving, in APNAP order among
     simultaneous triggers.
   - If the player loses the game mid-resolution (empty library), the game ends;
     remaining effects are irrelevant.
3. **Energy counters.**
   - `{E}` is an energy counter. A player can have any number. Gaining `{E}{E}`
     adds two.
   - Energy can be spent only to pay costs containing `{E}`; it is not mana and
     cannot be used as mana.
   - Energy persists between steps, phases and turns; it does not empty like a
     mana pool.
   - Effects that say "you get {E}" and "pay {E}" must use the same per-player
     store for both seats.
4. **Choices.** None.
5. **Edge cases.**
   - Library with 2+ cards: draw two, lose 2, gain 2 energy.
   - Library with 1 card: draw one, then lose the game (empty-library draw).
   - Library with 0: lose on the first draw.
   - Life total 2: after the spell, the player loses.
   - Life total 1: loses.
   - "You can't lose life this turn": the 2 life loss is prevented; draws and
     energy still happen.
   - Life-loss replacement: apply it.
   - Draw replacement: apply per card.
   - Energy-gain replacement/modifier: apply.
   - Triggered abilities from the draws/life loss/energy: go on the stack after
     resolution.
   - Copy of the spell: draws two, loses two, gains two energy again.
   - Countered: no effect.
   - Multiple Live Fasts: energy accumulates.
   - Milling not involved; no graveyard interaction.
6. **Human and bot requirements.**
   - **Human:** automatic draw two, life loss, and energy counter display;
     deck-out loss; no prompts (no choices).
   - **Bot:** casts it for card advantage, accounts for the 2 life (don't cast at
     low life if it would lose), tracks and spends energy, and detects
     empty-library loss. The bot's life/energy state must be per bot seat.
   - **Both:** one draw-with-empty-loss path, one life-loss path, one energy
     store.

### Primitives needed

- **MISSING:** `ENERGY_COUNTERS` (per-player store, gain/spend, modifiers),
  `DRAW_ENGINE` per-draw replacement and explicit empty-library loss,
  `LOSE_LIFE` replacement/modifier pipeline, ordered spell-resolution events.
- **PARTIAL:** basic draw (`drawCards`), basic life totals, `STACK_PRIORITY`,
  `TRIGGER_ENGINE`, `SBA_ENGINE`.
- **EXISTS:** cost parsing/payment, sorcery casting path.

### Required tests

- Draw two, lose two, gain two energy.
- Energy persists across turns and can be spent on an `{E}` cost.
- Library with one card: lose on the second draw.
- Empty library: lose on the first draw.
- Life 2 or less after resolution: lose.
- "Can't lose life": draws and energy still happen.
- Life-loss replacement applies.
- Draw replacement applies per card.
- Copied spell repeats the effect.
- Countered: no effect.
- Two castings: four energy total.
- Triggered abilities from the draws/energy go on the stack after resolution.

---

## Cross-slice primitive summary

The ten cards together require these shared primitives (built once and used by
both seats, never as human-only or bot-only approximations):

1. **Event bus and trigger dispatch**: enters, declared attacker, upkeep,
   "when the last time counter is removed", "when you crank", plus dies and
   draw/life/energy events. Triggered abilities need controller at trigger time,
   last-known information, intervening-if at trigger and resolution,
   source-independent resolution, and stack/copy support. `trigger-stack.ts`
   only orders an explicit list; there is no event collection.
2. **Choice engine at resolution**: sprocket choices, "choose exactly two
   creatures you control", target player, color choice, which token to attach
   to, and whether to cast a suspended card. No target-based approximation may
   be used for "choose" wording, because hexproof/protection must not interfere.
3. **Continuous effects and layers**: layer-6 keyword grants (deathtouch,
   trample), dynamic layer-7c bonuses (Nettlecyst's artifact/enchantment count,
   Spry and Mighty's power difference), until-end-of-turn durations, timestamps,
   and control-follow.
4. **Counter model**: +1/+1 counters, time counters on exiled cards, and
   per-player energy counters kept separate from the overloaded scalar
   `counters` field.
5. **Combat engine (shared)**: attacker/blocker declaration, flying/reach,
   deathtouch, trample, damage events, and first-strike where relevant.
6. **Equipment and attachment engine**: living weapon's create-then-attach,
   one-attachment limit, unattach on leaving, control-follows, dynamic bonus,
   equip timing and cost, and the 0/0 Germ state-based action.
7. **Zone and ownership model**: owner vs. controller, enters/dies/leaves,
   battlefield→graveyard destruction, library→graveyard mill, and card→exile
   with counters. `TabletopCardItem` needs owner/controller identity and a
   named-counter map.
8. **Draw and life pipeline**: per-card draw replacement, empty-library loss,
   life loss (not damage) with replacement, and ordered resolution.
9. **Activated-ability engine**: `{U}` + tap, `{T}` + sacrifice, discard-as-cost
   cycling, equip `{2}`, and the suspend special action.
10. **Mill and cycling**: mill N with partial/empty library and no loss;
    cycling from hand with discard-as-cost and a draw.
11. **Suspend**: special action, time counters, owner-upkeep removal, and the
    last-counter free-cast trigger.
12. **Energy**: per-player energy counters gained and spent by both seats.
13. **Attack history**: per-player "attacked this turn" (declared attacker),
    reset each turn, surviving creature removal.
14. **Contraption subsystem and Unstable variant**: Contraption deck, three
    sprockets, assemble, crank at beginning of combat, sprocket identity and
    stack order, or an explicit recorded exclusion for Work a Double.
15. **Target legality**: land-only targeting, protection/hexproof/shroud/ward,
    phasing, and re-check at resolution for Lay Waste and Flesh Burrower.

## Verification note

For each card, `verified` requires behavioral tests for both seats covering the
abilities, choices, timing, and edge cases listed above, not merely a parser
match or this audit. In particular:

- **Work a Double** cannot be verified without the Contraption subsystem
  (Contraption deck, sprockets, assemble, crank, sprocket identity). If the app
  will not support Unstable, record an explicit exclusion; even then the card
  must be a legal no-op, not a crash or a library effect.
- **Nettlecyst** cannot be verified while `equipment.ts` only models fixed
  Lightning Greaves / Swiftfoot Boots grants and while tokens are limited to
  Treasure and Spirit Soldier. It needs living weapon, a Germ token, a live
  attachment state machine, the dynamic artifact/enchantment count in layer 7c,
  and the 0/0 SBA.
- **Lotus Bloom** cannot be verified without suspend, time counters on exiled
  cards, and a free-cast-from-exile path; its mana ability also needs a
  "three mana of any one color" resolver.
- **Spry and Mighty** cannot be verified without a resolution-time "choose
  exactly two" choice and the absolute power difference; `parseCardEffects`
  does not even match "draw X cards".
- **Lay Waste** cannot be verified while "destroy target land" is treated as
  "destroy target permanent" and while cycling does not exist.
- **Live Fast** cannot be verified without per-player energy counters and
  explicit empty-library draw loss.
- **Vedalken Entrancer** cannot be verified without a general activated
  ability, player targeting, and mill.
- **Nightsquad Commando** cannot be verified without per-player attack history
  and an intervening-if evaluator.
- **Muse Drake** and **Flesh Burrower** need the shared ETB/attack trigger
  engine, flying/deathtouch enforcement in both seats, and the layer-6 grant
  path.

Until those primitives exist and both seats use the same resolvers, the rows
stay `pending` (this audit does not change the ledger).
