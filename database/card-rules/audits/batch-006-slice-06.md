# Batch 6, Slice 6 — rules audit

Read-only audit of `database/card-rules/coverage.csv`, data rows 551–560 (1-based, header excluded).
All card characteristics below were read from the local catalog `storage/app/database.sqlite`
(`cards` table, opened read-only with `node:sqlite`). No application code, migrations, or CSV
statuses were changed by this audit.

Catalog columns used: `scryfall_id`, `name`, `mana_cost`, `type_line`, `oracle_text`, `power`,
`toughness`, `loyalty`, `colors`, `color_identity`, `keywords`, `set_code`, `rarity`.

## Slice snapshot

| # | scryfall_id | Name | Cost | Type line | P/T | Set |
|---|-------------|------|------|-----------|-----|-----|
| 1 | b878d1c2-34ce-4cb4-9ea3-8d7cd2028484 | Numai Outcast | {3}{B} | Creature — Human Samurai | 1/1 | CHK |
| 2 | 47754124-37e2-4878-a711-a3e00ae0bc70 | Mountain Goat | {R} | Creature — Goat | 1/1 | 6ED |
| 3 | 1ae41080-0d67-4719-adb2-49bf2a268b6c | Hired Claw | {R} | Creature — Lizard Mercenary | 1/2 | BLB |
| 4 | fb468da0-b72b-4b46-994a-20677206ffb7 | Blood Cultist | {1}{B}{R} | Creature — Human Wizard | 1/1 | ALA |
| 5 | 74729320-f6ee-4176-9463-397d6e477d7a | Karok Wrangler | {4}{G} | Creature — Elf Druid | 3/3 | STX |
| 6 | fa56b15e-d02d-4306-82a6-ced778fee90f | Sangrite Backlash | {B/G}{R} | Enchantment — Aura | — | ARB |
| 7 | 78930a2f-7ccd-4077-804a-486bd03ee09d | Gigantic | (none) | Card | — | FJ22 |
| 8 | 8b16fbd8-fb62-4f75-92b3-a6295d95b327 | Massive Raid | {1}{R}{R} | Instant | — | GTC |
| 9 | 8234090e-9df1-4915-90ef-8a4bc6212655 | Rending Volley | {R} | Instant | — | DTK |
| 10 | b05adb48-980c-49a0-9ce6-7c7f3f20715d | Nori, Teller of Tales | {1}{R/W} | Legendary Creature — Dwarf Bard | 2/2 | HOB |

Primitive IDs (`P-xx`) are defined once in “Shared primitives that do not exist yet” at the end
and referenced from each card. “Existing” means the current app already has a usable foundation;
“missing” means it must be built.

> **Data note for row 7.** `78930a2f-7ccd-4077-804a-486bd03ee09d` is a Jumpstart 2022 **front
> card** (`type_line: "Card"`, empty mana cost, empty colors, oracle text “(Theme color: {G})”).
> It is not a playable Magic card. The only other catalog row containing “Gigantic” is
> `7d6ece3d-8e7a-41ad-974f-3c9748de4825` “Gigantic Big Bear”, a different card. The audit records
> what correct handling must be for the row that is actually in the ledger; it does not silently
> substitute another printing.

---

## 1. Numai Outcast

- **scryfall_id:** `b878d1c2-34ce-4cb4-9ea3-8d7cd2028484`
- **Mana cost:** `{3}{B}`
- **Type line:** Creature — Human Samurai
- **Power/toughness:** 1/1
- **Colors / color identity:** black / black
- **Oracle text (verbatim):**
  > Bushido 2 (Whenever this creature blocks or becomes blocked, it gets +2/+2 until end of turn.)
  > {B}, Pay 5 life: Regenerate this creature.

### What “100% rules support” requires

1. **Bushido 2 is a parameterized triggered ability, not a static bonus.** It triggers whenever the
   creature is declared as a blocker (it “blocks”) or whenever blockers are declared against it (it
   “becomes blocked”). The reminder text is not the rules text; the engine must store `bushido: 2`
   and build the trigger from it.
2. **One trigger per event, not per blocker.** If several creatures block Numai simultaneously,
   “becomes blocked” is a single event and produces exactly one +2/+2 trigger. Conversely, if a
   creature both blocks and is somehow also blocked, or attacks/blocks across multiple combat
   phases, each qualifying event triggers separately and the bonuses stack.
3. **Trigger goes on the stack and is mandatory.** It is not an optional “may” ability. It is put
   on the stack after blockers are declared, with APNAP ordering among all such triggers. If Numai
   has left the battlefield by resolution, the trigger still resolves but its effect cannot apply;
   if it changed controller, the effect still applies to the same permanent (the bonus follows the
   object, not the player).
4. **Bushido can exist in multiple instances or be removed.** “Bushido 1” or “Bushido 3” from other
   sources trigger independently; if the creature loses all abilities, no bushido triggers. The
   bonus is a layer-7c power/toughness modification with duration “until end of turn.”
5. **Regenerate is an activated ability, not a triggered one.** The cost is `{B}` **plus** paying 5
   life. There is no `{T}` in the cost, so it can be activated while Numai is tapped and is
   unaffected by summoning sickness; it can be activated any time its controller has priority.
6. **Paying life as a cost is not damage and is not losing life.** The player must have at least 5
   life to activate (a player cannot pay an amount of life greater than their life total).
   Paying life does not trigger “whenever you lose life” or “whenever you’re dealt damage”
   abilities. If the payment would reduce life to 0 or less, the player loses as a state-based
   action after the ability is activated.
7. **Regeneration is a replacement effect / shield, not a healing trigger.** Activating it creates
   a regeneration shield that lasts until end of turn. The next time the creature would be
   destroyed this turn, instead: remove all damage marked on it, tap it, and remove it from combat.
   The shield is consumed by that replacement. Multiple shields are redundant; only one is consumed
   per destruction event and the remainder persist until used or the turn ends.
8. **Regeneration does not save against every removal.** It replaces only the “destroy” event
   (lethal damage, deathtouch/lethal damage, “destroy” effects). It does **not** prevent:
   sacrifice, exile, bounce, being put into the graveyard for 0-or-less toughness (a state-based
   action, not a destroy), “can’t be regenerated” effects, or losing the game. It also does not
   remove the creature from combat except as part of the replacement.
9. **The shield is set up in advance.** The activation must be legal even if nothing currently
   would destroy Numai. If the ability is countered or Numai is removed before the shield is needed,
   the cost is still paid. The shield does not “wait” for a particular source; it applies to the
   first destruction event this turn.
10. **Both seats.** The human must see whether the 5-life payment is legal and whether the shield
    is active; the bot must use the same activation legality and the same replacement engine, and
    must decide whether to hold up `{B}` and 5 life before combat damage.

### Choices

- Whether to activate the regeneration ability at all, and at what priority/timing.
- Nothing is targeted by either ability. Bushido has no choice; the +2/+2 is automatic.

### Edge cases

- Bushido triggers on being declared a blocker even if the attacker has bushido or is removed from
  combat later; the trigger is already on the stack.
- If Numai blocks a creature with bushido, both bushido triggers go on the stack; ordering (APNAP)
  can matter if either creature would die from damage.
- Regenerating during the first-strike combat damage step taps Numai and removes it from combat, so
  it deals no damage in the later regular damage step (if any); the shield is consumed.
- Lethal damage from a source with deathtouch is still a destroy event and can be regenerated.
- If Numai has indestructible, a regeneration shield is usually irrelevant but can still be
  activated and will remain unused.
- Damage already marked is removed on regeneration even if the damage came from multiple sources.
- A regeneration shield does not stop a “destroy all creatures” effect from destroying Numai if
  the effect says “can’t be regenerated”; otherwise it replaces the destroy for Numai only.
- If the player has exactly 5 life, the cost is legal; the player drops to 0 and loses after the
  activation unless something changes the life total first.

### Shared primitives needed

- `P-01` pay-life-as-cost, `P-02` regeneration replacement/shield, `P-03` parameterized bushido,
  `P-04` until-end-of-turn P/T modification, `P-19` protection/hexproof legality (regeneration is
  not a target, but the same destroy pipeline is shared), `P-25` layer engine, `P-26` SBA engine,
  `P-27` triggered-ability stack, `P-29` activation legality (tap/sickness/costs), `P-32`
  human/bot parity, `P-33` damage/destroy pipeline.

---

## 2. Mountain Goat

- **scryfall_id:** `47754124-37e2-4878-a711-a3e00ae0bc70`
- **Mana cost:** `{R}`
- **Type line:** Creature — Goat
- **Power/toughness:** 1/1
- **Colors / color identity:** red / red
- **Oracle text (verbatim):**
  > Mountainwalk (This creature can't be blocked as long as defending player controls a Mountain.)

### What “100% rules support” requires

1. **Landwalk is a static, continuous evasion ability, not a triggered ability.** It has no stack
   event. The legality of blockers is evaluated when blockers are declared: as long as the
   defending player controls a Mountain at that moment, no creature can be declared as a blocker
   for Mountain Goat.
2. **“Mountain” means the land subtype, not the card name.** Any land with the Mountain subtype
   qualifies: basic Mountain, snow-covered Mountain, nonbasic lands with the Mountain subtype
   (e.g. dual lands printed as “Land — Island Mountain”), a land that is a copy of a Mountain, a
   land whose types were changed to include Mountain, etc. A card named “Mountain” that is not a
   land, or a nonland permanent named Mountain, does not qualify.
3. **The check is per attacking creature and per defending player.** In a multiplayer game,
   “defending player” is the player the creature is attacking, or the controller of the
   planeswalker/battle being attacked. Each attacking Mountain Goat checks the player it is
   attacking, not all opponents. If the creature attacks a planeswalker, check the planeswalker’s
   controller’s lands.
4. **Current state at the moment blockers are declared controls.** If the defending player
   controls a Mountain when blockers are declared, the creature can’t be blocked for that combat,
   even if the Mountain is destroyed later. If the Mountain is not there at declaration, the
   creature can be blocked normally, even if a Mountain enters later.
5. **“Can’t be blocked” is an absolute blocking prohibition.** It is not “can’t be blocked except
   by …”; effects that allow a creature to block “as though” it had no abilities, or that say a
   creature “can block any number of creatures,” do not override it. If Mountain Goat loses
   landwalk (loses all abilities, or has the ability removed), the restriction disappears
   immediately.
6. **It is not evasion against “must be blocked if able.”** A creature that can’t be blocked is not
   a legal choice for “must be blocked if able” requirements; the requirement simply cannot be
   satisfied by it.
7. **Landwalk is a keyword family.** The engine should model `landwalk: Mountain` (or a generic
   land-type parameter), not hard-code the string “Mountainwalk”, so other landwalk variants and
   effects that grant/remove landwalk work through the same primitive.
8. **Both seats.** The human blocker UI must not offer Mountain Goat as a legal blocker when the
   condition holds; the bot’s blocker selection must apply the identical check and must not
   “forget” it when the board changes.

### Choices

- None for the ability itself. The only decisions are the normal attack/block decisions made by
  the players.

### Edge cases

- The defending player controls a Mountain but it is also a creature (e.g., a land animated into a
  creature): it is still a land with the Mountain subtype and still satisfies landwalk.
- The defending player controls a Mountain with hexproof/shroud/indestructible: still counts.
- The defending player controls a land that is a copy of a Mountain but has no Mountain subtype in
  its copiable values? If the copy effect makes it a Mountain, the current subtype counts.
- The attacking creature is blocked by a creature with “can block as though it had no abilities” —
  this does not defeat landwalk because landwalk is not an ability of the blocker; the restriction
  is on the attacker. Model the rule, not a string comparison.
- If Mountain Goat attacks a planeswalker, the “defending player” is the planeswalker’s controller;
  a Mountain controlled by another player does not matter.
- If the defending player controls a Mountain only after blockers are declared, the block already
  happened and is legal.
- Multiple combat phases each re-evaluate from the current board.

### Shared primitives needed

- `P-05` landwalk static evasion, `P-06` land-subtype checking, `P-25` layer engine (for
  adding/removing the keyword), `P-34` combat declaration/evasion engine, `P-32` human/bot parity.
  Existing: basic combat declaration and keyword text lookup can be reused, but landwalk itself is
  absent.

---

## 3. Hired Claw

- **scryfall_id:** `1ae41080-0d67-4719-adb2-49bf2a268b6c`
- **Mana cost:** `{R}`
- **Type line:** Creature — Lizard Mercenary
- **Power/toughness:** 1/2
- **Colors / color identity:** red / red
- **Oracle text (verbatim):**
  > Whenever you attack with one or more Lizards, this creature deals 1 damage to target opponent.
  > {1}{R}: Put a +1/+1 counter on this creature. Activate only if an opponent lost life this turn and only once each turn.

### What “100% rules support” requires

1. **“Whenever you attack with one or more Lizards” is one triggered ability per declare-attackers
   event.** It triggers once if the controller of Hired Claw declares at least one attacking
   creature with the Lizard subtype. It does **not** trigger once per Lizard, and it does not
   require Hired Claw itself to be attacking. A Lizard put onto the battlefield already attacking
   was not “attacked with” and does not cause a trigger.
2. **“You” is the controller of the trigger’s source.** The player who must be attacking is the
   controller of Hired Claw. If Hired Claw is controlled by the defending player while the attacking
   player attacks with Lizards, Hired Claw’s controller did not attack with Lizards, so no trigger.
3. **The Lizard subtype is checked at attacker declaration.** Evaluate the attacking set after all
   attackers are declared; at least one of the attacking creatures controlled by that player must
   have the Lizard subtype then. Tokens, face-down creatures with no subtypes, and creatures whose
   types change later are handled by using the state at declaration.
4. **The trigger requires a target opponent chosen when it is put on the stack.** Any opponent is
   legal, not only the player being attacked. If there are no opponents, the ability has no legal
   target and does not produce an effect. It is a mandatory trigger ('deals 1 damage' has no
   'may').
5. **The damage is from a triggered ability, not combat damage.** It is dealt on resolution, can be
   prevented or replaced, and causes loss of life to the opponent. It is not assigned in combat and
   does not use the combat damage step. It can trigger “whenever an opponent loses life” effects.
6. **The activated ability’s cost is `{1}{R}` with no tap.** It can be activated at instant speed
   while Hired Claw is tapped or summoning-sick (summoning sickness only restricts `{T}`/untap
   symbols in costs); it only needs priority and the mana.
7. **“Activate only if an opponent lost life this turn” is an activation restriction checked at
   activation, not an intervening-if re-checked on resolution.** Any life loss by any opponent
   earlier in the same turn satisfies it: damage, “lose life” effects, and paying life all count.
   Gaining life does not erase the fact of earlier loss. A life total “becomes X” effect is not
   life loss. The condition is not “since Hired Claw entered”; it applies to the whole turn.
8. **“Only once each turn” is a per-object activation limit.** Track the activation count on the
   specific permanent object for the current turn. If Hired Claw leaves the battlefield and returns
   as a new object (blink, reanimate, recast), that is a new permanent and it may be activated
   again that turn; a token copy is a separate object with its own limit; if the ability is copied
   (e.g. by an effect that copies activated abilities), the copy is not an “activation” by the
   permanent and must be handled according to the copying effect.
9. **The counter is put on resolution.** If Hired Claw has left the battlefield by resolution, the
   effect cannot put a counter on it (no creature object); the cost is already paid. The ability
   does not target Hired Claw, so removing it does not make the ability illegal; it simply does
   nothing.
10. **Both seats.** The human must get the “target opponent” selection and the legal/illegal state
    of the activation; the bot must use the same trigger event, the same life-loss tracker, and a
    policy for when to activate (including not wasting the once-per-turn use).

### Choices

- Which opponent to target with the attack trigger (any opponent; human chooses, bot policy
  chooses through the same resolver).
- Whether to activate the counter ability, and when (instant speed, once per turn, conditional).
- No choice of counter type; it is a +1/+1 counter.

### Edge cases

- Two Hired Claws (or a Hired Claw and another Lizard) attack together: the trigger still fires
  once per Hired Claw, and each Hired Claw has its own once-per-turn activation.
- The attack trigger fires even if every Lizard is removed from combat after declaration; the
  trigger is already on the stack.
- Additional combat phases produce additional declare-attackers events and additional triggers.
- The opponent’s life loss can happen after Hired Claw resolves its trigger but before the
  activation; only the state at the moment of activation matters for the restriction.
- If the opponent lost life earlier in the turn and then the turn is a new turn, the restriction
  resets; track per turn for each player.
- Damage from the trigger that is prevented does not cause life loss, so it does not enable the
  second ability by itself.
- If an opponent’s life total is reduced by “their life total becomes X” without life loss, that
  does not satisfy “lost life.”
- If Hired Claw is a token copy, its attack trigger and activation restriction function normally;
  the token’s once-per-turn limit is separate.

### Shared primitives needed

- `P-07` “attack with one or more [subtype]” trigger, `P-08` activation restrictions (once per
  turn + conditional), `P-09` per-turn life-loss tracking, `P-28` +1/+1 counter model, `P-29`
  activation legality, `P-33` damage resolution, `P-35` subtype filtering, `P-36` per-object
  identity across zone changes, `P-32` human/bot parity.

---

## 4. Blood Cultist

- **scryfall_id:** `fb468da0-b72b-4b46-994a-20677206ffb7`
- **Mana cost:** `{1}{B}{R}`
- **Type line:** Creature — Human Wizard
- **Power/toughness:** 1/1
- **Colors / color identity:** black, red / black, red
- **Oracle text (verbatim):**
  > {T}: This creature deals 1 damage to target creature.
  > Whenever a creature dealt damage by this creature this turn dies, put a +1/+1 counter on this creature.

### What “100% rules support” requires

1. **The ping is a tap-activated ability with summoning sickness.** Cost is `{T}` only (no mana).
   It can be activated only if Blood Cultist is untapped, has been under its controller’s control
   continuously since that player’s most recent turn began (or has haste), and the controller has
   priority. It goes on the stack and can be responded to.
2. **Target is any creature, including Blood Cultist itself and creatures controlled by any
   player.** Target legality is checked at activation and again at resolution. The source is both
   black and red, so hexproof (from opponents), shroud, protection from black, protection from red,
   or protection from creatures/from the source can make the target illegal at activation or
   prevent the damage; protection granted after targeting prevents damage on resolution.
3. **The damage is 1, dealt on resolution.** Damage prevention/replacement effects apply; damage
   is marked on the creature, and lethal damage (toughness 1 or less remaining) causes destruction
   as a state-based action. Deathtouch is not relevant to Blood Cultist itself (it does not have
   it), but other effects that modify the damage apply normally.
4. **The second ability is a triggered ability that tracks damage history by source object and
   turn.** It triggers whenever a creature that was dealt damage by **this specific Blood Cultist
   object** during the **current turn** dies. “This turn” resets at the end of the turn. Damage
   from any other source, including another Blood Cultist, does not count.
5. **Track the actual damage recipient and whether damage was actually dealt.** If damage was
   prevented entirely, the creature was not dealt damage and is not tracked. If damage was
   redirected/replaced to a different creature, track the creature that actually received the
   damage. Zero damage is not damage (see the damage engine), so a 0-damage ping (from a replacement
   effect) does not create a tracked creature.
6. **“Dies” means battlefield to graveyard.** A creature that is exiled, bounced, put into the
   command zone, or otherwise leaves the battlefield without going to a graveyard does not trigger
   it. Going to the graveyard from any cause (lethal damage, destroy, sacrifice, 0 toughness,
   legend rule) counts as dying.
7. **The trigger uses last-known information and goes on the stack.** If the damaged creature dies
   at the same time as Blood Cultist (e.g., a sweeper), the trigger still triggers, but if Blood
   Cultist is no longer on the battlefield as the trigger resolves, the “put a +1/+1 counter on
   this creature” effect does nothing. The counter is placed only on resolution.
8. **The source object must still be the same object.** If Blood Cultist leaves the battlefield and
   returns, the returning permanent is a new object; damage dealt by the previous object does not
   count for the new object’s ability. Likewise, a creature that was damaged, then left and
   returned as a new object, is no longer “a creature dealt damage by this creature this turn” for
   the purpose of the new object when it later dies.
9. **Counter is +1/+1 and is visible.** It modifies power and toughness in layer 7d, after layer-7c
   modifiers. Multiple deaths of tracked creatures produce multiple triggers and multiple counters.
10. **Both seats.** The human needs the creature-target picker and the counter indicator; the bot
    must use the same damage-history trigger and target legality, and should weigh whether to ping
    a creature it can kill.

### Choices

- Target creature for the ping (any creature, any controller; may target itself).
- Whether to activate the ping.
- The death trigger has no choices; the counter is mandatory on resolution if the source is still
  on the battlefield.
- No choice for the opponent; the trigger is automatic.

### Edge cases

- Pinging a 1-toughness creature kills it; the death trigger fires and puts a counter on Blood
  Cultist, making it 2/2. If the ping was on Blood Cultist itself and it dies, no counter can be
  put (the source is gone).
- A creature dealt 1 nonlethal damage by Blood Cultist, then killed later in the same turn by an
  unrelated effect, still triggers the ability (it was dealt damage by this creature this turn and
  then died).
- Damage from Blood Cultist’s combat damage (it is a 1/1) also creates tracked creatures.
- If a tracked creature dies and the trigger is countered, no counter.
- If Blood Cultist is destroyed in response to its own ping, the ping still resolves if the source
  left? The ability is already on the stack; it resolves and deals damage even though the source is
  gone (source’s last-known existence is not required for “this creature deals 1 damage”). The
  damage source object is the same object, so the damage history applies, but the death trigger
  could still be on the battlefield? If Blood Cultist left, it cannot trigger the death ability.
- Two Blood Cultists: each tracks its own damage; a creature damaged by both that dies triggers
  both.
- A creature with protection from black or red: can’t be targeted by the ping (source is both).
- A creature with indestructible can be dealt damage and marked, but does not die; if it later
  loses indestructible and dies in the same turn, the trigger applies.
- A token creature that dies triggers normally (it goes to the graveyard, then ceases to exist).
- If a creature is dealt damage by Blood Cultist, then regenerated from lethal damage, it did not
  die, so no trigger; it remains tracked and can still trigger later if it dies in the same turn.

### Shared primitives needed

- `P-10` per-source damage history per turn, `P-11` dies/leaves-battlefield trigger bus, `P-19`
  protection/hexproof targeting checks, `P-25` layer engine, `P-26` SBA, `P-28` +1/+1 counters,
  `P-29` activation legality/summoning sickness, `P-33` damage engine, `P-36` per-object identity,
  `P-32` human/bot parity.

---

## 5. Karok Wrangler

- **scryfall_id:** `74729320-f6ee-4176-9463-397d6e477d7a`
- **Mana cost:** `{4}{G}`
- **Type line:** Creature — Elf Druid
- **Power/toughness:** 3/3
- **Colors / color identity:** green / green
- **Oracle text (verbatim):**
  > Magecraft — Whenever you cast or copy an instant or sorcery spell, put a +1/+1 counter on target creature you control.

### What “100% rules support” requires

1. **“Magecraft” is an ability word with no rules meaning.** The functional text is the triggered
   ability; it must not be modeled as a keyword that does something by itself. Store the trigger
   separately from the flavor label.
2. **Trigger on cast of an instant or sorcery spell by the controller of Karok Wrangler.** The
   trigger fires when the spell is cast (put on the stack), before the spell resolves; the trigger
   is put on the stack above the cast spell and resolves first. Casting from any zone (hand,
   graveyard via flashback/escape, exile, library, command zone) counts if the effect says “cast”.
3. **Trigger on copying an instant or sorcery spell by that player.** “Copy” is a separate event
   from “cast”. A copy of a spell is not cast (unless an effect says to cast the copy), but creating
   the copy is explicitly covered. If the player copies a spell, the copy is controlled by the
   player who created it, so “you copy” refers to that player. An opponent copying a spell does not
   trigger this Karok Wrangler unless the opponent also controls this Karok Wrangler.
4. **The copied/cast object must be an instant or sorcery spell at the time of the event.**
   Copying a card (not a spell) is not copying a spell; casting the copied card later triggers as a
   cast. Copying a permanent spell does not trigger. A spell that is both an instant/sorcery and
   another type? Use the spell’s current types; a spell with the instant or sorcery type qualifies.
5. **One trigger per cast/copy event.** Casting one spell and then copying it produces two
   triggers. If an effect creates multiple copies of one spell at once, each copy is a separate
   copy event and triggers separately (verify the exact copy-event granularity; the engine must
   emit one event per spell copy created). Countering the spell or the copy after the event does
   not remove the trigger.
6. **Target: target creature you control, chosen when the trigger is put on the stack.** “You”
   means the controller of Karok Wrangler at the time the trigger is put on the stack (the same
   player who cast/copied the spell, because the trigger is on that player’s Karok Wrangler). The
   target must be a creature controlled by that player at target selection; if there is no legal
   creature, the ability is not put on the stack / has no effect.
7. **Target legality is re-checked on resolution.** If the target left the battlefield or changed
   controller so it is no longer a creature you control, the trigger does nothing (it has one
   target, so it fails to resolve).
8. **The counter is put on resolution and is a normal +1/+1 counter.** If Karok Wrangler itself has
   left the battlefield by resolution, the trigger still resolves (it is already on the stack) and
   puts the counter on the still-legal target. Multiple triggers can target the same creature and
   each adds a counter.
9. **Both seats.** The human needs a “creature you control” target picker for each trigger; the bot
   must use the same cast/copy event feed and the same target legality, and choose targets
   according to the shared decision framework.

### Choices

- Target creature you control for each trigger (may be the same creature every time).
- No optional “may”; the counter is mandatory if a legal target exists.

### Edge cases

- Casting an instant/sorcery that is countered still triggers (the cast happened).
- Casting a spell with no legal creature you control: no counter; the ability has no legal target.
- If the only creature you control is Karok Wrangler itself, it can target itself.
- Copying a spell multiple times with one effect should produce multiple triggers; confirm with the
  copy engine’s event granularity.
- A copy of an instant/sorcery that is cast? If an effect says “you may cast the copy”, the cast is
  a cast event and triggers; if the copy was created earlier by you, the creation also triggered.
  Distinguish “copy a spell” from “copy a card”.
- Additional costs, alternate costs, and “without paying its mana cost” casts all count as casts.
- If the spell is an instant/sorcery on the stack due to a copy effect but the original was a
  permanent? A copy of a permanent spell is still a permanent spell, not an instant/sorcery; only
  copies of instant/sorcery spells qualify.
- If Karok Wrangler enters after the cast, it does not trigger for that cast.
- If the controller changes (control-changing effect) after the trigger is on the stack, the
  trigger’s “you control” target legality uses the controller at resolution? The trigger’s
  controller is locked when it is put on the stack; the target must be a creature controlled by
  that player at resolution.

### Shared primitives needed

- `P-12` cast-or-copy instant/sorcery trigger (including spell-copy events), `P-19`
  hexproof/protection target checks, `P-25` layer engine, `P-27` triggered-ability stack/APNAP,
  `P-28` +1/+1 counters, `P-32` human/bot parity, `P-35` card-type filtering. Existing:
  `parsePhaseTriggers` only handles upkeep/end, so the cast/copy event bus is missing.

---

## 6. Sangrite Backlash

- **scryfall_id:** `fa56b15e-d02d-4306-82a6-ced778fee90f`
- **Mana cost:** `{B/G}{R}` (hybrid black/green pip plus a red pip)
- **Type line:** Enchantment — Aura
- **Power/toughness:** none
- **Colors / color identity:** black, green, red / black, green, red
- **Oracle text (verbatim):**
  > Enchant creature
  > Enchanted creature gets +3/-3.

### What “100% rules support” requires

1. **It is an Aura spell with a target chosen as it is cast.** `Enchant creature` means the spell
   requires exactly one target: a creature on the battlefield. Any creature is legal (any
   controller), subject to hexproof/shroud/protection and other targeting restrictions. If the
   target is illegal at cast, the spell can’t be cast.
2. **Resolution verifies the target is still a legal creature.** If the target has left the
   battlefield, stopped being a creature, or otherwise become an illegal target, the Aura spell
   does not resolve; it is put into its owner’s graveyard. This is not “being countered.”
3. **On resolution the Aura enters the battlefield attached to the target.** If it enters by any
   other means (not cast as a spell), its controller chooses a legal creature to enchant as it
   enters; if there is no legal creature, the Aura is put into its owner’s graveyard instead of
   entering. Model non-stack Aura entry separately from the cast path.
4. **The continuous effect is a layer-7c power/toughness modification: +3 power, -3 toughness.**
   It applies to the creature the Aura is attached to, from any controller. It is not a counter,
   not damage, and not a one-shot effect. It applies immediately and continuously while attached.
5. **Layer ordering matters.** Within layer 7, the +3/-3 modifying effect (7c) applies before
   +1/+1 and -1/-1 counters (7d). Example: a 3/3 creature with one +1/+1 counter and this Aura
   becomes 3+3+1 = 7 power and 3-3+1 = 1 toughness (it survives); a 3/3 with no counters becomes
   6/0 and dies. The implementation must not simply add the modifier to the printed stats after
   counters.
6. **State-based actions apply after the modification.** If the enchanted creature’s toughness is 0
   or less, it is put into its owner’s graveyard as a state-based action. Indestructible does not
   prevent this (it prevents destruction/damage, not 0 toughness). If damage is marked, the
   modified toughness is compared to marked damage; lethal damage destroys the creature (and
   regeneration may apply).
7. **The Aura’s attachment is continuously legal.** If the enchanted permanent stops being a
   creature, the Aura is attached to an illegal object and is put into its owner’s graveyard as a
   state-based action. If the enchanted permanent leaves the battlefield, the Aura is put into its
   owner’s graveyard. If the creature gains protection from black and/or red (the Aura’s colors),
   the Aura can’t be attached to it and is put into the graveyard; the same applies while the Aura
   is entering (choose a different legal creature or put it into the graveyard).
8. **Color and identity.** The card is black, green, and red; its color identity is black, green,
   red. The `{B/G}` hybrid pip can be paid with black or green mana, and the `{R}` pip with red.
   The Aura’s color matters for protection and effects that care about the Aura’s color.
9. **Both seats.** The human needs an enchant-target picker and correct attachment rendering; the
   bot must use the same target legality, the same layer computation, and the same SBA cleanup.

### Choices

- Which creature to target when casting (any creature, including your own).
- Which creature to attach to if the Aura enters without being cast.
- No other choices; the +3/-3 is mandatory.

### Edge cases

- Enchanting a 3-toughness creature kills it as the spell resolves via state-based action; the Aura
  goes to the graveyard when its attached creature leaves. Triggered abilities that trigger on the
  creature dying or on the Aura entering/leaving must fire in the correct order (Aura enters first,
  then SBA kill the creature, then the Aura’s own leave trigger/graveyard move).
- Enchanting a creature that already has a +1/+1 counter uses layer ordering (see above).
- A creature with protection from black or red cannot be enchanted by this Aura; if it gains
  protection later, the Aura is put into the graveyard as an SBA.
- If the target gains hexproof/shroud before resolution (only relevant if the Aura’s controller is
  an opponent), it becomes an illegal target and the spell fizzles.
- If the target becomes a noncreature (e.g., a Vehicle that stops being a creature), the Aura
  fizzles on resolution or is put into the graveyard as an SBA if it was already attached.
- If the Aura is copied, the copy is an Aura spell (or Aura permanent) and must attach to the same
  target if the copy is a spell copy; handle copy effects through the copy layer.
- If the enchanted creature is a token, the Aura is put into the graveyard when the token leaves.
- Control-changing effects on the creature do not change the Aura’s effect; control-changing
  effects on the Aura do not change which creature it enchants.
- The Aura’s -3 toughness is not damage, so damage prevention, indestructible, and regeneration do
  not interact with the toughness reduction itself; they interact only with the resulting 0
  toughness or lethal damage.

### Shared primitives needed

- `P-13` Aura framework (cast/attach/non-stack entry/unattached SBA), `P-14` continuous P/T
  modifier from an Aura, `P-15` targeted-effect resolution re-check/fizzle, `P-19`
  protection/hexproof, `P-25` layer engine, `P-26` SBA, `P-30` hybrid mana, `P-32` human/bot
  parity. Existing: basic enchantment rendering and target selection can be extended; there is no
  real Aura attachment/SBA model.

---

## 7. Gigantic

- **scryfall_id:** `78930a2f-7ccd-4077-804a-486bd03ee09d`
- **Mana cost:** none (`""`, mana value 0)
- **Type line:** Card (no card types, no supertypes, no subtypes)
- **Power/toughness/loyalty:** none
- **Colors / color identity:** none / none
- **Oracle text (verbatim):**
  > (Theme color: {G})

### What “100% rules support” requires

1. **Recognize this as a non-playable Jumpstart front card, not a game card.** It is the theme
   marker inserted in a Jumpstart 2022 theme booster; it is not part of a deck and has no playable
   characteristics. The correct rules behavior is to exclude it from deck construction, import,
   random deck generation, and any “can this be cast/played?” path.
2. **Typeless, colorless, mana-value-0 object.** If the data is present in a zone (library, hand,
   graveyard, exile, stack), it has no card types, no supertypes, no subtypes, no mana cost, mana
   value 0, no colors, no color identity, no power/toughness/loyalty, and no abilities. Code that
   assumes every card has at least one type (creature/land/etc.) must tolerate this row instead of
   crashing or defaulting to a creature.
3. **The theme color is metadata, not an ability or a color.** “(Theme color: {G})” is reminder
   text identifying the theme’s color; it does not make the card green, does not add a green color
   indicator, and does not grant an ability. The card’s `colors` and `color_identity` are empty;
   any UI that shows the theme color must read it from a separate metadata field or from the
   parenthetical, not from the card’s color.
4. **It cannot be cast.** It has no mana cost and no card types; there is no legal “cast” action.
   If a game-state routine is asked to cast it, it must reject the action rather than create a
   stack object with no types.
5. **Deck/legality guard.** Constructed and limited legality checks must reject the printing (it
   is not legal in any format), and a deck containing it must be flagged rather than silently
   ignored. The audit row remains “pending” until the data/import guard is implemented and tested;
   there are no card abilities to implement.
6. **Do not substitute another printing.** The only other “Gigantic” name in the catalog is
   “Gigantic Big Bear”, a different card; the audit must not treat that card’s rules as this row’s
   rules. If the ledger intended a playable card, that is a data correction outside this read-only
   audit.
7. **Both seats.** Neither human nor bot may be offered the card as playable; the same import/
   playability filter must apply to both.

### Choices

- None. It has no abilities, no targets, no costs, and no decisions. The only “choice” is a data
  policy decision: whether to hide the row from playable card pickers or show it as a non-playable
  theme marker.

### Edge cases

- If the card somehow reaches the battlefield, it is a permanent with no types; it has no abilities
  and no effect, and it is not a creature/land/artifact/enchantment/planeswalker/battle. SBA and
  type-based effects must not treat it as any of those.
- If a copy effect copies it, the copy is a typeless, colorless permanent with mana value 0; copy
  effects should normally not be able to target it as a “creature/permanent” unless the effect can
  copy any permanent.
- If a search/tutor effect can find “a card,” it is a card and could theoretically be found; the
  engine must not crash on its missing types or mana cost.
- If a rummage/discard effect requires a card type, it cannot be chosen for a typed restriction.
- The theme color {G} must not leak into color-based targeting, protection, or devotion.

### Shared primitives needed

- `P-31` non-playable front-card classification, typeless/mana-value-0 handling, and deck/import
  filtering, `P-35` type filtering tolerant of no types, `P-32` human/bot parity. No game-rule
  primitives are needed beyond safe handling of typeless cards.

---

## 8. Massive Raid

- **scryfall_id:** `8b16fbd8-fb62-4f75-92b3-a6295d95b327`
- **Mana cost:** `{1}{R}{R}`
- **Type line:** Instant
- **Power/toughness:** none
- **Colors / color identity:** red / red
- **Oracle text (verbatim):**
  > Massive Raid deals damage to any target equal to the number of creatures you control.

### What “100% rules support” requires

1. **“Any target” is the full modern target class: any creature, player, planeswalker, or battle.**
   The target is chosen as the spell is cast. The engine must not restrict it to “creature or
   player” only. Any controller’s permanent/player is a legal target, including the caster’s own
   creatures and the caster themselves.
2. **Target legality is re-checked on resolution.** If the target has left the battlefield, stopped
   being a legal permanent type, or otherwise become illegal, the spell fails to resolve (it has
   one target, so it does nothing and goes to the graveyard). This is not “being countered.”
3. **Targeting restrictions apply at cast and resolution.** Hexproof/shroud (from the appropriate
   player), protection from red (the spell is red), and ward must be enforced. If the target gains
   protection from red after being targeted, the damage is prevented (protection’s damage-
   prevention part), even though the spell remains targeted.
4. **The damage amount is computed at resolution, not at cast.** Count every creature the spell’s
   controller controls when the spell resolves, including tokens, face-down creatures (they are
   2/2 creatures), copies, creatures with summoning sickness, and creatures that entered after the
   spell was cast. Do not count creatures controlled by other players, creature cards in other
   zones, or permanents that are not creatures.
5. **“You” is the spell’s controller at resolution.** Normally the caster; if an effect changes the
   spell’s controller, use the current controller. If the spell is copied, each copy computes the
   count independently when that copy resolves, under its own controller.
6. **The damage is one event of that size.** It can be prevented or replaced. If the amount is 0,
   the spell still resolves but no damage is dealt (rule: a source that would deal 0 damage deals
   no damage), so “whenever a creature is dealt damage” and similar triggers do not fire and
   lifelink (if granted) gains nothing.
7. **Damage destinations.** Damage to a player causes that player to lose that much life (not
   “damage” to a planeswalker/battle: damage to a planeswalker removes loyalty, damage to a battle
   removes defense). Damage to a creature is marked; lethal damage destroys it via SBA; deathtouch
   or other modifiers on the source apply if the spell gains them, but the spell has none.
8. **The spell is red for color-based effects.** Protection from red, “red spells you cast” cost
   reducers, and similar effects use the spell’s color.
9. **Both seats.** The human must get the full any-target picker (creature/player/planeswalker/
   battle) and see the dynamically computed amount; the bot must use the same count-at-resolution
   function and the same target legality, not a hard-coded number.

### Choices

- Choose any target at cast (creature/player/planeswalker/battle, any controller).
- No other choices; the amount is automatic.

### Edge cases

- Count changes between cast and resolution (creatures enter or leave): use the count at
  resolution.
- If the only legal target is a creature you control, you may damage your own creature.
- If the count is 0, no damage is dealt; the spell still resolves and is put into the graveyard.
- If the target is a planeswalker, damage removes loyalty, and excess damage does not trample over
  to the controller (that is combat-specific).
- If the target is a battle, damage removes defense; if defense reaches 0, the battle is defeated
  and its controller may cast the back face (if any).
- If the target has protection from red gained in response, the damage is prevented; the spell is
  not countered.
- If the target is a creature with indestructible, damage is marked but it is not destroyed.
- If the target is a token creature that dies from the damage, it is put into the graveyard and
  ceases to exist after SBA.
- If an effect doubles or prevents damage, apply it as a replacement/prevention effect; the amount
  counted is still the number of creatures.
- If the spell is copied, each copy counts separately and can choose new targets (as specified by
  the copy effect).

### Shared primitives needed

- `P-15` targeted-effect resolution re-check/fizzle, `P-16` “any target” selection, `P-17`
  dynamic quantity at resolution, `P-19` protection/hexproof/ward, `P-32` human/bot parity,
  `P-33` damage engine (players/planeswalkers/battles, prevention, 0 damage), `P-35` creature
  type filtering.

---

## 9. Rending Volley

- **scryfall_id:** `8234090e-9df1-4915-90ef-8a4bc6212655`
- **Mana cost:** `{R}`
- **Type line:** Instant
- **Power/toughness:** none
- **Colors / color identity:** red / red
- **Oracle text (verbatim):**
  > This spell can't be countered.
  > Rending Volley deals 4 damage to target white or blue creature.

### What “100% rules support” requires

1. **“This spell can’t be countered” is a static ability that functions on the stack.** It prevents
   the spell from being countered by spells and abilities (Counterspell, “counter unless pays,”
   ward’s counter, etc.). It does not prevent the spell from failing to resolve because all its
   targets are illegal, and it does not prevent non-counter removal from the stack (e.g., “exile
   target spell”). Model “counter” as a specific operation that checks this flag; do not model it
   as “cannot leave the stack.”
2. **Copies inherit the ability.** A copy of Rending Volley copies its copiable values, including
   “can’t be countered,” so copies also can’t be countered.
3. **Target: one target white or blue creature.** The color test uses the creature’s current
   colors (including color-changing effects and color indicators), not color identity. A creature
   that is white, blue, or both is legal; a colorless creature, a black/green/red-only creature, or
   a non-creature white/blue permanent is not. The creature may be controlled by any player.
4. **Targeting restrictions apply at cast.** Hexproof/shroud from the appropriate player,
   protection from red (the spell is red), and ward must be enforced. If the target has protection
   from red, it can’t be targeted at all. If it gains protection from red after being targeted,
   the 4 damage is prevented (the spell still resolves); protection’s “can’t be targeted” part does
   not retroactively remove an already-legal target.
5. **Target legality is re-checked at resolution.** If the target has left the battlefield, stopped
   being a creature, or is no longer white or blue (color change), the spell fails to resolve. A
   color change that makes the creature no longer white/blue is a legal change that fizzles the
   spell. A color change that leaves it white or blue (e.g., adds a color) does not.
6. **It deals exactly 4 damage to the target on resolution.** Damage prevention/replacement apply.
   Lethal damage destroys the creature via SBA; indestructible survives marked damage; regeneration
   shields can replace the destruction; deathtouch on the source is irrelevant (it has none) unless
   granted.
7. **Ward interaction.** Ward is a triggered ability that tries to counter the spell unless the
   cost is paid. Because the spell can’t be countered, the counter attempt fails; the spell
   resolves (the player may still choose to pay, but there is no requirement to pay to keep the
   spell). Implement this at the counter operation, not by disabling ward wholesale.
8. **The spell is red.** It is affected by “red spells” cost modifiers and protection from red.
9. **Both seats.** The human needs a target picker restricted to white/blue creatures; the bot must
   use the same color and protection/hexproof legality, and the same “can’t be countered” handling.

### Choices

- Choose the target white or blue creature.
- No other choices.

### Edge cases

- A white-and-blue creature is legal (both colors satisfy “white or blue”).
- A colorless creature that is “white” only by a color indicator? If it has a white color
  indicator, its color is white; legal. Use the actual color, not the frame.
- A creature that is white/blue and has protection from red can’t be targeted; if it gains
  protection in response, the damage is prevented.
- If the target becomes a noncreature before resolution, the spell fizzles.
- If the target is a 4-toughness creature, the damage is lethal and it is destroyed; if it has
  indestructible, it stays with 4 damage marked; if it regenerates, the shield replaces the
  destruction.
- If the target is a token copy of a white/blue creature, it is legal and is dealt damage normally.
- If the spell is copied, the copy can choose a new legal target (per the copy effect) and also
  can’t be countered.
- If an effect says “counter target spell” and the spell can’t be countered, the effect does
  nothing; do not put the card into the graveyard.
- If all targets become illegal, the spell is put into the graveyard without resolving; this is
  not “countered” and can’t be prevented by the can’t-be-countered ability.
- If the creature’s color changes to white/blue after the spell is cast but before resolution, the
  target was illegal at cast, so the spell couldn’t have been cast that way; this case cannot arise
  from a legal cast. Only loss of white/blue matters for fizzling.

### Shared primitives needed

- `P-15` targeted-effect resolution re-check/fizzle, `P-18` color-based target legality, `P-19`
  protection/hexproof/ward, `P-20` “can’t be countered” spell flag, `P-33` damage engine, `P-35`
  card-type/color filtering, `P-32` human/bot parity.

---

## 10. Nori, Teller of Tales

- **scryfall_id:** `b05adb48-980c-49a0-9ce6-7c7f3f20715d`
- **Mana cost:** `{1}{R/W}` (one generic plus one hybrid red/white pip)
- **Type line:** Legendary Creature — Dwarf Bard
- **Power/toughness:** 2/2
- **Colors / color identity:** red, white / red, white
- **Oracle text (verbatim):**
  > Whenever Nori attacks, target attacking creature gains first strike until end of turn.

### What “100% rules support” requires

1. **“Whenever Nori attacks” is a triggered ability that triggers on Nori being declared as an
   attacker.** It triggers once per declare-attackers event. It does not trigger if Nori is put
   onto the battlefield already attacking (that is not “attacks”), and it does not trigger for
   other creatures attacking. It triggers even if Nori is attacking a planeswalker or battle.
2. **The trigger is mandatory and goes on the stack after attackers are declared.** It has one
   target: “target attacking creature.” Choose the target when the trigger is put on the stack;
   any attacking creature is legal, including Nori itself and creatures controlled by any player.
   Since Nori is attacking, there is always at least one legal target (Nori), so the trigger always
   has a target in the normal case.
3. **Target legality is re-checked at resolution.** The target must still be an attacking creature
   then. If it was removed from combat, left the battlefield, or otherwise stopped attacking, the
   target is illegal and the trigger fails to resolve (it has one target). If it merely changed
   controller while still attacking, it remains legal.
4. **“Gains first strike until end of turn” is a continuous ability-granting effect in layer 6 with
   a duration.** It adds the first strike keyword to the target. If the target already has first
   strike, the grant is redundant; if it has double strike, it already has first strike as part of
   double strike. If the target later loses all abilities or the effect ends, first strike goes
   away. Track the effect by source and duration, not as a permanent keyword.
5. **First strike affects the combat damage step structure.** If at least one attacking or blocking
   creature has first strike or double strike as the combat damage step begins, the phase gets a
   first-strike combat damage step and then a regular combat damage step for creatures without
   first strike/double strike. If first strike is granted after the first-strike damage step has
   already begun, it does not create an extra damage step retroactively; timing matters.
6. **The legend rule is a state-based action.** If a player controls two or more legendary
   permanents with the same name (including Nori token copies), that player chooses one to keep
   and the rest are put into their owners’ graveyards. The choice is a special action at SBA
   time, not a triggered ability, and different players may each control one Nori. A copy of Nori
   is legendary and subject to the legend rule.
7. **Hybrid mana `{R/W}`.** The pip can be paid with red or white mana. The card is red and white;
   color identity is red and white. The cost is `{1}` plus one hybrid pip. Cost reducers/increasers
   apply to the generic part; the hybrid pip is chosen at payment.
8. **Both seats.** The human needs an “attacking creature” target picker (including Nori) and a
   first-strike indicator; the bot must use the same attack trigger, the same target legality, and
   the same first-strike combat-step logic. The legend rule must be enforced for both seats.

### Choices

- Choose one target attacking creature when the trigger is put on the stack (may be Nori).
- No optional “may”; the trigger is mandatory.
- If two legendary Noris are controlled by one player, that player chooses which to keep (SBA
  choice, not a stack decision).
- No other choices.

### Edge cases

- Nori attacks alone: it targets itself, gaining first strike; the first-strike damage step applies
  to it.
- Nori attacks alongside another creature: the other creature can be the target instead.
- If Nori leaves the battlefield after the trigger is on the stack, the trigger still resolves and
  can grant first strike to a legal attacking creature.
- If the target is removed from combat before resolution, the trigger fizzles (no legal target).
- If the target is a creature that already has first strike, the grant is redundant.
- If the first strike is granted after the first-strike damage step (e.g., an effect lets the
  trigger resolve late), it does not cause an additional damage step; the creature still has
  first strike for the rest of the turn but the combat damage step structure was already decided.
- If a second Nori enters under the same player’s control, the legend rule applies immediately as
  an SBA; the player chooses one to keep. If the chosen one is a token copy, the token ceases to
  exist after leaving the battlefield.
- If Nori is a copy of another creature (not a Nori copy), it is not legendary by name? A copy
  effect that copies Nori’s copiable values makes the copy legendary named Nori; the legend rule
  applies. A copy of a different creature does not have Nori’s ability.
- If Nori attacks in an additional combat phase, it triggers again.
- If an effect creates a token that’s a copy of Nori and it attacks, it triggers; the token is
  legendary and subject to the legend rule.
- If the target gains first strike and later the effect ends, it loses first strike; if it had its
  own first strike, that remains.

### Shared primitives needed

- `P-21` “whenever this attacks” trigger plus “target attacking creature,” `P-22` ability-granting
  continuous effect until end of turn (layer 6), `P-23` combat damage step/first-strike handling,
  `P-24` legendary supertype and legend rule SBA, `P-25` layer engine, `P-26` SBA, `P-27`
  triggered-ability stack, `P-30` hybrid mana, `P-32` human/bot parity, `P-35` creature type
  filtering.

---

## Shared primitives that do not exist yet

The following primitives are required by this slice. “Existing” notes what can be reused instead
of rebuilt. Each entry names the cards that need it.

| ID | Primitive | Why it is missing / what it must do | Cards |
|----|-----------|--------------------------------------|-------|
| P-01 | **Pay-life-as-cost** | Life is only spent in the shockland prompt and a damage self-cost; there is no general “pay N life” cost with the rule that life cannot be paid below 0 and that paying life is neither damage nor life loss. Needed for activation legality and for tracking whether an opponent “lost life.” | 1 |
| P-02 | **Regeneration replacement effect / shield** | No regeneration anywhere. Needs one-shot shields created by an activated ability, “would be destroyed → instead tap, remove damage, remove from combat,” consumption per destruction event, expiry at end of turn, and non-interaction with sacrifice/exile/0-toughness. | 1 |
| P-03 | **Parameterized bushido** | No bushido. Needs a numeric keyword that builds a triggered ability for “blocks” and “becomes blocked,” one trigger per event, stacking instances, and a P/T bonus until end of turn. | 1 |
| P-04 | **Until-end-of-turn P/T modification** | Current power/toughness is printed value plus a scalar +1/+1 counter count. Needs arbitrary +N/+M modifying effects with durations, in the correct layer. | 1 |
| P-05 | **Landwalk static evasion** | Combat has no landwalk. Needs a continuous “can’t be blocked as long as defending player controls a land of type X” check at blocker declaration, per attacking creature and per defending player. | 2 |
| P-06 | **Land-subtype checking** | No robust land-subtype test. Needs to detect Mountain (and other basic land types) on any land, including nonbasic/snow lands, copies, and type-changing effects; must not match card names. | 2 |
| P-07 | **“Attack with one or more [subtype]” trigger** | No declare-attackers trigger bus with a subtype filter. Needs one trigger per declaration when the controller attacks with ≥1 matching creature, independent of whether the source attacks, and correct “you” = source controller. | 3 |
| P-08 | **Activation restrictions** | No general “activate only once each turn” or conditional activation restrictions. Needs per-object per-turn counters, condition checks at activation only, and correct reset on new turn/new object. | 3 |
| P-09 | **Per-turn life-loss tracking** | No life-loss event log. Needs per-player “lost life this turn” including damage, lose-life effects, and life payments, while excluding life gain and “life total becomes X,” resettable each turn. | 3 |
| P-10 | **Per-source damage history per turn** | No tracking of which creatures a specific source damaged this turn. Needs source-object identity, actual recipient after prevention/replacement, reset at end of turn, and survival across the source’s zone changes only as the same object. | 4 |
| P-11 | **Dies / battlefield-to-graveyard trigger bus** | No generic dies trigger. Needs battlefield→graveyard events with last-known information, APNAP ordering, simultaneous-death handling, and correct exclusion of exile/bounce/command-zone moves. | 4 |
| P-12 | **Cast-or-copy instant/sorcery trigger** | Triggers only cover upkeep/end. Needs a spell-cast event and a spell-copy event, filtered by instant/sorcery and by the player who cast/copied, one event per cast/copy. | 5 |
| P-13 | **Aura framework** | No real Aura model. Needs “enchant creature” targeting, attach on resolution, non-stack entry attachment choice, unattached/illegal-attachment state-based cleanup, and leave-battlefield handling. | 6 |
| P-14 | **Aura continuous P/T modifier** | No attached-permanent continuous effect. Needs +3/-3 applied in layer 7c to the enchanted creature, independent of controller, with correct removal when the Aura leaves. | 6 |
| P-15 | **Targeted-effect resolution re-check / fizzle** | `getTargetingSpec` only supports destroy/exile/bounce/damage and does not model full target legality at resolution. Needs target descriptors, re-check, and “all targets illegal → fizzle, not countered.” | 6, 8, 9 |
| P-16 | **“Any target” selection** | No target class for “any target.” Needs creature/player/planeswalker/battle targeting and the corresponding damage destinations. | 8 |
| P-17 | **Dynamic quantity at resolution** | Amounts are parsed as fixed numbers. Needs “number of creatures you control” evaluated at resolution, with the spell’s current controller and a correct creature filter. | 8 |
| P-18 | **Color-based target legality** | Target specs do not filter by color. Needs “white or blue creature” using the target’s current colors (not color identity), including color-changing effects and color indicators. | 9 |
| P-19 | **Protection / hexproof / ward enforcement** | Targeting and damage do not consistently enforce hexproof, shroud, protection, or ward. Needs per-source color/type checks at target selection and damage, with the “targeted already but protection gained later prevents damage” nuance. | 1, 4, 6, 8, 9 |
| P-20 | **“Can’t be countered” spell flag** | No spell flag. Needs a stack-level ability that blocks the “counter” operation (including ward and “counter unless pays”), while still allowing fizzle from illegal targets and non-counter stack removal. | 9 |
| P-21 | **“Whenever this attacks” + target attacking creature** | No attack trigger and no “attacking creature” target class. Needs the declare-attackers event for the source, “attacking” state at target selection and resolution, and correct fizzle when it stops attacking. | 10 |
| P-22 | **Ability-granting continuous effect with duration** | Keywords are read from printed text. Needs adding a keyword (first strike) to another permanent until end of turn, with correct layer-6 application, redundancy rules, and removal when the duration ends. | 10 |
| P-23 | **First-strike / double-strike combat damage steps** | Combat currently has one damage step. Needs first-strike and double-strike step structure, “as the step begins” evaluation, and no retroactive extra step when first strike is granted late. | 10 |
| P-24 | **Legendary supertype / legend rule** | No supertype or legend-rule handling. Needs legendary detection, per-player duplicate-name state-based cleanup, controller choice of which to keep, and token/copy interaction. | 10 |
| P-25 | **Layer / continuous-effect engine** | Characteristics are computed ad hoc (printed P/T + scalar counters). Needs a layer-aware recomputation (copy, control, type, color, ability add/remove, P/T 7a–7e) so P/T modifiers, counters, granted keywords, and Aura effects compose correctly. | 1, 2, 4, 6, 10 |
| P-26 | **State-based actions engine** | SBA coverage is incomplete. Needs lethal damage, 0-or-less toughness, unattached/illegal Auras, legend rule, life ≤ 0, and simultaneous SBA processing with correct ordering relative to triggers. | 1, 6, 10 |
| P-27 | **Global triggered-ability stack with APNAP/priority** | `parsePhaseTriggers` only covers upkeep/end; no generic stack for attack, block, dies, cast, copy, damage-history triggers. Needs APNAP ordering, target selection at put-on-stack, and resolution. | all |
| P-28 | **+1/+1 counter model (typed)** | The app stores one scalar `counters` (implicitly +1/+1). Needs per-kind counters, visible rendering, and +1/+1 contribution in layer 7d (not before layer 7c). | 3, 4, 5 |
| P-29 | **Activation legality: tap/sickness/costs** | Basic tap and mana payment exist, but activation costs, summoning sickness, restrictions, and “cost paid on activation even if countered” need a shared resolver for both seats. | 1, 3, 4 |
| P-30 | **Hybrid mana parsing/payment** | Hybrid parsing exists for some cards, but the slice needs `{B/G}` and `{R/W}` payment in the shared cost parser, including color-identity computation. | 6, 10 |
| P-31 | **Non-playable front-card classification** | No playability/type guard for typeless rows. Needs a “non-playable / front card” flag, typeless/mana-value-0 tolerance, deck/import rejection, and theme-color metadata separate from color. | 7 |
| P-32 | **Human/bot decision parity** | Bots use ad hoc heuristics. Every new prompt (targets, activation restrictions, life payments, bushido ordering, Aura targets, legend choice, first-strike target) must use the same legality/effect resolvers as the human seat. | all |
| P-33 | **Damage engine (players/planeswalkers/battles, prevention, 0 damage)** | Damage is parsed as fixed amounts and mostly to creatures/players. Needs source identity, prevention/replacement, 0-damage = no damage, planeswalker loyalty/battle defense, and triggers on damage/life loss. | 1, 3, 4, 8, 9 |
| P-34 | **Combat declaration / evasion engine** | Blocker legality is simplistic. Needs landwalk and “can’t be blocked” checks, must-block-if-able interaction, and attack/block event emission for both seats. | 2, 3, 10 |
| P-35 | **Type/subtype filtering utilities** | Text checks are fragile. Needs shared filters for creature, Lizard, Mountain land, instant/sorcery, white/blue colors, and typeless cards. | 3, 5, 7, 8, 9, 10 |
| P-36 | **Per-object identity across zone changes** | State is keyed loosely; “this creature this turn” and “once each turn” require stable object identity so a blink/recast creates a new object with fresh restrictions, while the old object’s history does not leak. | 3, 4 |

### Existing foundations that should be reused instead of rebuilt

- Colored/hybrid mana parsing and payment (`resources/js/lib/mtgRules.ts`) — extend with the
  `{B/G}` and `{R/W}` cases rather than adding a second parser.
- Tap/summoning-sickness legality and basic mana payment — reuse for Numai’s `{B}` activation,
  Hired Claw’s `{1}{R}` activation, and Blood Cultist’s `{T}` ping; add the missing cost types.
- Scalar +1/+1 counter rendering and effective-power helpers (`getEffectiveCreaturePower`) — reuse
  and extend to typed counters and layer ordering.
- Basic target selection and damage prompts from `mtgRules.ts` — extend to the full target
  classes rather than writing per-card target pickers.
- Keyword text checks (`cardHasKeyword`) — reuse for the printed keyword display, but do not rely
  on them for rules enforcement; the rules need the typed primitives above.
- Existing 1-damage/3-damage prompt patterns and bot mana logic — reuse the resolver shape, not the
  hard-coded amounts, for Massive Raid/Rending Volley/Blood Cultist.

### Verification note

No status in `coverage.csv` was changed. These ten rows remain `pending`; the audit documents what
must be implemented and tested before any row can move to `audited`/`implemented`/`verified`. The
most cross-cutting blockers are `P-25` (layer engine), `P-26`/`P-27` (state-based actions and a
real triggered-ability stack), `P-32` (human/bot parity), `P-19`/`P-33` (protection and a damage
engine), and `P-13`/`P-24` (Aura and legend handling), because each changes the shape of the game
state rather than adding a single card-specific module. Row 7 (`Gigantic`) needs only a
non-playable/front-card data guard; it has no playable abilities to implement.
