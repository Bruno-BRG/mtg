# Batch 5, slice 9 — rules audit

- Source rows: `database/card-rules/coverage.csv`, 1-based data rows 481–490 (excluding header), batch 5.
- Catalog: `storage/app/database.sqlite`, read with `node:sqlite` in read-only mode.
- Scope: read-only audit. No application code was changed. Each section documents the complete Oracle behavior required for 100% rules support for **both** the human tabletop seat and the bot engine. An audit is not an implementation and must not be counted as one.
- The existing text parser (`parseCardEffects`/`parseCardTriggers` in `resources/js/lib/mtgRules.ts`) is not a substitute for these requirements: it is zone-, trigger- and target-blind and would mis-handle several of these cards (examples called out per card).
- Primitive names used below are defined in the consolidated list at the end. "Existing" means the capability already exists somewhere in `resources/js/lib` or `resources/js/pages/Tables/Show.tsx`; "missing" means it does not.

## Card 1 — Ruthless Sniper

- **scryfall_id:** `d916306a-5cb3-4a38-9038-a433525c5b7b`
- **Mana cost / type / P/T:** `{B}` · Creature — Human Archer · 1/2 · black
- **Oracle text:**

> Whenever you cycle or discard a card, you may pay {1}. If you do, put a -1/-1 counter on target creature.

### Abilities, triggers, choices

1. **Triggered ability — event: "you cycle a card".**
   - Implement Cycling as the real activated ability: `{Cycling cost}, Discard this card: Draw a card.` Cycling is activated from hand, uses the stack (so opponents may respond to the cycling ability), discards as a cost, and draws on resolution.
   - A card being cycled is also discarded, but "whenever you cycle **or** discard a card" is one compound event: cycling a card must produce **one** trigger, not two. A separate "whenever you discard a card" permanent (not this card) still sees the same discard.
2. **Triggered ability — event: "you discard a card", from every discard source.**
   - Discard as a cost (cycling, rummage/loot, "discard a card:" costs), discard from an effect ("discard your hand", "discard at random", "each player discards"), and the cleanup-step hand-size discard must all raise the event. Milling or putting a card from hand into a graveyard is **not** discarding and must not trigger.
   - "You" is the controller of this Sniper at the time of the discard. An opponent's discard does not trigger your Sniper; your discard does trigger an opponent's Sniper, and that opponent chooses whether to pay.
3. **Optional payment at resolution: "you may pay {1}".**
   - The trigger goes on the stack with a target chosen as it is put on the stack (targets are announced before the payment).
   - The payment is a resolution-time choice by the Sniper's controller. It is not an additional cost and not paid on announcement. If the player declines (or cannot produce {1}), the ability resolves with no effect.
   - {1} is generic mana: any color/colorless in the mana pool can pay it. Mana must still be floating at resolution (pool empties at end of step/phase).
   - If the trigger's only target is illegal at resolution, the ability is removed/countered on resolution and the payment choice is never offered.
4. **Target: "target creature" — any creature, any seat.**
   - Can target the Sniper itself, another creature its controller controls, or an opponent's creature. Must check protection (the ability's source is black; protection from black prevents targeting), shroud, hexproof (opponents only), "can't be targeted", and phasing (a phased-out permanent cannot be targeted).
   - Target legality is re-checked at resolution; if the creature left the battlefield or phased out, no counter is put (and no payment is made).
5. **Effect: put a -1/-1 counter on the target.**
   - This is a counter, not damage. It does not trigger damage prevention, lifelink, deathtouch or "when dealt damage" abilities.
   - -1/-1 counters must be a distinct counter kind from +1/+1. Layer 7d applies -1/-1 to toughness (and power). State-based actions:
     - If a permanent has both +1/+1 and -1/-1 counters, remove N of each where N is the smaller count (CR 704.5r).
     - A creature with toughness 0 or less is put into its owner's graveyard (CR 704.5f). This is not destruction, so indestructible does **not** save it.
   - The counter stays after the Sniper leaves the battlefield.

### Choices and bot/human parity

- Human: target prompt at trigger announcement, then a "pay {1}?" prompt at resolution; decline is explicit.
- Bot: must evaluate whether paying {1} and which creature to shrink is worth it (its own creature is a legal target but usually bad; killing a small creature is good). The bot must not silently skip the trigger, and must not pay after the target becomes illegal.
- If no legal creature exists, the trigger is never put on the stack (nothing to target); the Sniper's controller cannot "pay for nothing".

### Edge cases

- Multiple Snipers controlled by the same player each trigger separately on one discard; each has its own optional payment and its own target. Paying for one does not pay for another.
- Trigger resolves even if the Sniper has left the battlefield in response; the source's last known information is used for color and controller.
- Triggering on the cleanup-step discard still puts the trigger on the stack (after cleanup); handle the cleanup-step trigger timing correctly.
- If the discard itself is replaced (e.g., "if you would discard, exile instead"), the event is still a discard unless the replacement removes the discard; follow the replacement effect.
- A -1/-1 counter can kill a 1-toughness creature even if it is indestructible; verify the SBA engine.

### Shared primitives needed

- **Existing to reuse:** mana-pool parsing/payment (`parseManaCostDetailed`, `canPayMana`, `spendMana`), colored/generic payment helpers, basic +1/+1 counter storage (`counters` on permanents), `cardHasKeyword` for keyword text.
- **Missing:**
  - Generic triggered-ability framework (event registration, APNAP ordering, trigger-to-stack, resolution, LKI).
  - Event sources: `cycle`, `discard` (all sources), and cleanup-step trigger handling.
  - Cycling activation primitive (discard as cost, draw on resolution).
  - Optional-payment trigger template ("you may pay [cost]. If you do, …") for generic and colored costs, with human prompt and bot policy hook.
  - -1/-1 counter kind, counter-kind model, +1/+1 vs -1/-1 annihilation SBA, 0-toughness SBA.
  - Counter-placement targeting that respects protection and reaches all seats.
  - Protection-aware targeting (protection from black in this case).

## Card 2 — Blink Dog

- **scryfall_id:** `cc040492-7fb7-4fdb-aafe-8179e5f2b28c`
- **Mana cost / type / P/T:** `{2}{W}` · Creature — Dog · 1/1 · white
- **Oracle text:**

> Double strike
> Teleport — {3}{W}: This creature phases out. (Treat it and anything attached to it as though they don't exist until your next turn.)

### Abilities, statics, choices

1. **Static keyword: Double strike.**
   - Combat must have two damage steps: a first-strike damage step, then a regular damage step. Double strike deals damage in both; first strike only in the first; normal creatures only in the second.
   - Apply the full combat-damage rules in both steps: attacker/blocker assignment, simultaneous damage, lethal-damage ordering, deathtouch, trample, lifelink, and damage prevention.
   - Blocking must remain correct: a double-strike attacker that kills its blocker in the first-strike step deals no regular damage to that blocker (blocker already left), but still deals regular damage to the player if it was unblocked, and to other blockers per assignment.
2. **Activated ability (ability word "Teleport" has no independent rules meaning): `{3}{W}: This creature phases out.`**
   - Cost: {3} generic + {W} white, paid from the pool; no tap cost, no "sorcery only" restriction. It is an activated ability that uses the stack and can be activated any time its controller has priority.
   - It can be activated repeatedly if the player can pay each time, but once Blink Dog is phased out it is not a permanent and cannot be activated again.
   - Source LKI: if Blink Dog leaves the battlefield in response, the ability still resolves but the creature is not there to phase out.
3. **Phasing — complete rules.**
   - The creature and **everything attached to it** (Auras, Equipment, Fortifications) phase out together and stay attached. Counters, marked damage, and continuous effects remain on it.
   - A phased-out permanent is treated as though it does not exist: it cannot be targeted by anything (including its own controller), cannot be damaged, cannot be sacrificed/destroyed/exiled/bounced, is not a creature for devotion/counts/"each creature" effects, its static and triggered abilities don't function, and it doesn't deal or receive combat damage.
   - Phasing out is **not** leaving the battlefield: no "leaves the battlefield", no "dies", no zone-change triggers, and Auras do not fall off. A token that phases out remains a token and does not cease to exist.
   - A phased-out attacking/blocking creature is removed from combat (CR 506.4); it was still declared as an attacker/blocker for "attacked this turn" tracking if applicable.
   - It phases in at the beginning of its controller's next untap step, before that player untaps; it then untaps with the other permanents. Phasing in does not cause "enters the battlefield" triggers and does not reset summoning sickness (it is the same object, so it can attack that turn if it has been controlled since the turn began).
   - "Until your next turn" is the reminder for the normal phasing duration; implement the actual rules, not the reminder text.
   - If it phases out while tapped, it phases back in still tapped and then untaps in that untap step.
   - Continuous effects with durations continue to elapse while it is phased out; when it phases in, only effects whose durations have not expired still apply.
4. **Choices / parity.**
   - Human: expose the activation at instant speed; show that it phases out the creature and attachments.
   - Bot: needs a defensive policy (phase out to dodge removal/lethal combat), plus correct double-strike evaluation. The bot must not treat a phased-out Dog as a creature for its own board evaluation.

### Edge cases

- Attachments controlled by another player phase out too, but they remain attached and phase back in with Blink Dog.
- If an Aura attached to Blink Dog would be illegal (e.g., the Dog stopped being a creature) at the moment of phasing, normal attachment SBAs still apply before/after.
- If Blink Dog is a copy or token, phasing works the same; tokens do not cease to exist.
- If Blink Dog changes controller while phased out is not normally possible (it cannot be targeted); if an effect does change control of a phased-out permanent, the phase-in happens at the untap step of the player who controlled it when it phased out.
- If the game ends or the player loses while it is phased out, the permanent is removed with the player.
- Double strike plus first-strike-only blockers: the regular damage step still happens for the double striker even if all blockers died, but only if it is still attacking and has a legal recipient (player/planeswalker).
- "Teleport" must not be parsed as a keyword with rules meaning.

### Shared primitives needed

- **Existing to reuse:** mana payment, `canCreatureAttack`, tap/untap state, basic keyword text detection.
- **Missing:**
  - Phasing (status, attached-set phasing, treated-as-nonexistent queries, untap-step phase-in, combat removal, no zone-change triggers, no summoning-sickness reset).
  - Double strike / multi-step combat damage (two damage steps) in both the human table and the bot engine.
  - Full combat blocking/damage-assignment engine (flying/reach, deathtouch, trample, lifelink, prevention) shared by both seats.
  - General activated-ability framework for non-mana abilities at instant timing.
  - Attachment/attached-set primitive (needed to phase attachments together), even though this card does not create attachments itself.

## Card 3 — Coils of the Medusa

- **scryfall_id:** `502bfb38-4a37-4053-af20-d5606ffc67c8`
- **Mana cost / type:** `{1}{B}` · Enchantment — Aura · black
- **Oracle text:**

> Enchant creature
> Enchanted creature gets +1/-1.
> Sacrifice this Aura: Destroy all non-Wall creatures blocking enchanted creature.

### Abilities, statics, choices

1. **Aura spell and attachment.**
   - Cast as an Aura spell targeting a creature ("enchant creature"). Enforce target legality at cast: any creature on the battlefield (yours or an opponent's), respecting hexproof (opponents only), shroud, protection from black (the Aura is black), "can't be enchanted", and phasing.
   - On resolution, if the target is illegal, the Aura spell does not resolve and is put into its owner's graveyard (it never enters the battlefield).
   - On resolution with a legal target, it enters the battlefield attached to that creature. If an effect puts it onto the battlefield without casting, it must attach to a legal creature or be put into its owner's graveyard.
   - Attachment state is a relationship; it persists until the Aura leaves the battlefield. If the enchanted creature leaves the battlefield, stops being a creature, gains protection from black, or otherwise becomes an illegal attachment, the Aura is put into its owner's graveyard as a state-based action (CR 704.5m). When the Aura leaves, the relationship ends.
2. **Static continuous effect: enchanted creature gets +1/-1.**
   - Layer 7c power/toughness modification, applied continuously while attached.
   - Apply after counter/layer effects in the correct order; use effective power/toughness for combat, targeting restrictions, and SBAs.
   - If this reduces toughness to 0 or less, the creature is put into its owner's graveyard by SBA; the Aura then becomes unattached and goes to the graveyard.
   - The -1 toughness is not damage and does not trigger damage-related abilities.
3. **Activated ability: "Sacrifice this Aura: Destroy all non-Wall creatures blocking enchanted creature."**
   - Cost: sacrifice the Aura itself. Only the Aura's controller can activate it (normally the caster; control of an Aura can change via effects, in which case the new controller can activate it). It is an activated ability that uses the stack, usable any time the controller has priority.
   - Paying the cost removes the Aura from the battlefield, so the +1/-1 stops immediately and the Aura is no longer attached. The ability still resolves using last known information to identify which creature it was attached to.
   - At resolution:
     - Find the creature the Aura was attached to as it last existed. If that creature is no longer on the battlefield (or is phased out), there are no creatures blocking it; the ability resolves with no effect.
     - If it is still on the battlefield, find all creatures currently **blocking** it (the combat blocking relationship, not "was blocked"), and destroy every such creature that is **not a Wall**. Wall is a creature subtype on the current type line; use current types after continuous effects. A non-Wall that became a Wall survives; a Wall that lost the subtype is destroyed.
     - "Destroy" (not sacrifice/exile): indestructible creatures survive; regeneration shields replace destruction; destruction triggers ("when this dies") fire; tokens are destroyed and then cease to exist.
     - The ability does not target the blockers, so protection does not prevent the destruction and hexproof/shroud are irrelevant.
   - Timing: normally activated after blockers are declared, while the enchanted creature is still attacking and blocked. If activated outside combat, it resolves with no effect.
4. **Choices / parity.**
   - Human: choose the enchant target at cast; expose the sacrifice activation during combat and show which blockers would be destroyed.
   - Bot: must decide whether to cast the Aura (it is a -1 toughness effect, often removal on a 1-toughness creature or a combat trick) and whether/when to sacrifice it. The bot's combat model must know the blocking relationship; the current bot combat is a single damage heuristic with no blocker declarations, so this ability cannot be implemented there without the shared combat model.

### Edge cases

- Sacrificing the Aura as the cost means the ability resolves with the source gone. Do **not** treat the source leaving as countering the ability; use LKI for the attachment.
- If the enchanted creature is destroyed in response to the activation (before resolution), no blockers are destroyed (the creature is gone).
- If the enchanted creature phases out before resolution, it is not on the battlefield for this purpose; no blockers are destroyed.
- If a blocker leaves combat (destroyed, blinked, phased out) before resolution, it is not "blocking" at resolution and is not destroyed.
- If multiple Auras are attached (e.g., two Coils), each has its own sacrifice ability; sacrificing one does not sacrifice the other.
- If the Aura is attached to a creature an opponent controls, its controller (you) can still sacrifice it; the creature gets the +1/-1 and later loses it.
- If the Aura itself is a creature at the time (due to an animation effect), "sacrifice this Aura" still works.
- The text parser currently matches "Destroy all non-Wall creatures blocking …" as a generic destroy effect; it does **not** model the blocking relationship, Wall filter, sacrifice cost, or LKI. Do not wire that parse result in.
- If the enchanted creature is blocked by a Wall and a non-Wall, only the non-Wall is destroyed.
- If the enchanted creature has trample and is blocked, the ability still only destroys blockers.

### Shared primitives needed

- **Existing to reuse:** basic aura/equipment attachment concept (`equipment.ts` has attach/equip legality and keyword granting, but not Auras), `cardHasKeyword`, mana payment.
- **Missing:**
  - Aura subsystem: "enchant [quality]" targeting, Aura spell resolution, attach-on-enter from any zone, detach, illegal-attachment SBA, attached-set queries, Aura colors.
  - Layer engine: continuous +1/-1 (layer 7c) and effective P/T.
  - Sacrifice-as-cost activation and source-leaves-as-cost handling with LKI.
  - Combat blocking relationship tracking plus a "creatures blocking X" query.
  - Creature subtype/type system (Wall) and current-type evaluation.
  - Destruction pipeline: indestructible, regeneration replacement, simultaneous "destroy all", destruction triggers.
  - General activated-ability framework.

## Card 4 — World at War

- **scryfall_id:** `a16cc7c1-733c-479a-83d7-67152191ca8b`
- **Mana cost / type:** `{3}{R}{R}` · Sorcery · red
- **Oracle text:**

> After the second main phase this turn, there's an additional combat phase followed by an additional main phase. At the beginning of that combat, untap all creatures that attacked this turn.
> Rebound (If you cast this spell from your hand, exile it as it resolves. At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost.)

### Abilities, effects, choices

1. **Casting and resolution.**
   - Sorcery timing: cast only during the caster's main phase, while the stack is empty, on the caster's turn.
   - On resolution, create a scheduled additional combat phase followed by an additional main phase, inserted according to the current phase:
     - Cast during the first main phase: the normal combat and second main phase happen first; then the additional combat, then the additional main phase.
     - Cast during the second main phase: the additional combat happens immediately after that main phase, followed by the additional main phase.
     - Cast during an additional main phase (e.g., from a prior copy or another extra-phase effect): the additional combat happens after that phase, followed by another main phase. Treat this insertion as "after the current main phase" once the named second main phase has already passed; verify against the turn-structure engine.
   - Multiple resolutions each add their own combat + main pair. Each pair has its own beginning-of-combat trigger (below).
   - The additional main phase is a postcombat main phase (it counts as a main phase for sorcery timing and for effects that care about "your postcombat main phase").
2. **Delayed triggered ability: "At the beginning of that combat, untap all creatures that attacked this turn."**
   - Created only if the spell resolves. It is a one-shot delayed trigger tied to the specific additional combat phase.
   - At the beginning of that combat, the trigger goes on the stack with other beginning-of-combat triggers (APNAP order); when it resolves, untap every creature on the battlefield that "attacked this turn".
   - "Attacked this turn" is per-object tracking: a creature that was declared as an attacker earlier this turn (in the normal combat or any earlier additional combat), regardless of whether it is currently tapped, and regardless of who controls it now. Creatures that left the battlefield cannot be untapped. A creature that left and returned as a new object did not "attack this turn" as the new object.
   - The untap is not a cost and cannot be declined; it is mandatory on resolution. It untaps creatures even if they are already untapped (no effect).
   - If the additional combat is skipped or the turn ends before it, the trigger never happens.
3. **Rebound.**
   - Rebound is a static ability with a self-replacement on resolution and a delayed trigger.
   - **Only if cast from hand:** as the spell resolves, exile it instead of putting it into its owner's graveyard. If it was cast from any other zone (graveyard, exile, library, command zone), rebound does not apply and it goes to the graveyard normally.
   - If the spell is countered or otherwise fails to resolve, it goes to the graveyard; it is not exiled and no rebound trigger is created.
   - When it is exiled this way, create a delayed triggered ability: "At the beginning of your next upkeep, you may cast this card from exile without paying its mana cost."
   - At that upkeep, if the card is still in exile and owned by that player, that player may cast it. Casting it during the upkeep is an explicit timing exception (it is a sorcery but rebound allows the cast). If the player declines, the card remains exiled indefinitely; there is no second chance.
   - If the card left exile before the upkeep (returned to hand, shuffled, etc.), the trigger does nothing.
   - The rebound cast is **not** from hand, so it does not rebound again.
   - "Without paying its mana cost" is an alternative cost of {0}; additional costs must still be paid, and cost-increasing effects still apply. If the player cannot pay those additional/increased costs, the cast is illegal.
   - If the player has multiple rebound cards, each has its own delayed trigger; order them and let the player cast in any order (mana permitting).
4. **Choices / parity.**
   - Human: cast at sorcery speed; after resolution, the phase bar must show the extra combat and extra main; at the extra combat's beginning, resolve the untap trigger; at the next upkeep, offer the rebound cast.
   - Bot: must value an extra combat (attacking again with untapped attackers), decide whether to cast World at War, and decide whether to recast it via rebound. Both seats must use the same phase scheduler and the same "attacked this turn" ledger.

### Edge cases

- Extra combat phases must re-run the full combat step: declare attackers, declare blockers, first-strike damage step, regular damage step, end of combat. "Whenever attacks" triggers fire again in the extra combat.
- The untap trigger untaps creatures that attacked in earlier combats, enabling them to attack again in the extra combat (subject to summoning sickness not applying — they are not new objects).
- If a creature attacked this turn and then was destroyed and reanimated as a new object, the new object did not attack this turn and is not untapped by this effect unless it attacked again.
- If an opponent's creature somehow attacked this turn (multiplayer/extra phases), it is also untapped by "all creatures".
- If an effect ends the turn or skips the extra combat, the delayed trigger never resolves.
- If the extra combat is created while the stack is non-empty? The spell resolves with the stack empty (sorcery), but other effects can respond before resolution; the phases are scheduled on resolution.
- Rebound and "cast from hand" tracking: a copy of the spell is not "cast from hand"; a spell cast via an effect that lets you cast from hand still counts if it was actually from hand. Track the zone of the cast.
- If the card is exiled by rebound and the player loses the game, the card leaves the game with them; the delayed trigger is gone.
- If a replacement effect would exile the card from the graveyard anyway, rebound's exile happens as it resolves; handle the replacement ordering.
- The current `PHASES` array in `Show.tsx` is fixed (`untap`, `upkeep`, `draw`, `main1`, `combat`, `main2`, `end`) and the bot's `PhaseId` is identical; both need a dynamic phase queue to support this card.

### Shared primitives needed

- **Existing to reuse:** mana payment, `parseManaCostDetailed`, sorcery casting checks (`canPlayCardNow`), basic phase/priority UI, draw/zone movement helpers.
- **Missing:**
  - Additional phases / dynamic turn structure: extra combat + extra main phase, phase queue, priority and triggers inside added phases, "second main phase" insertion semantics, multiple instances.
  - Delayed triggered abilities keyed to a future step/turn ("beginning of that combat", "beginning of your next upkeep"), one-shot and source-independent.
  - "Attacked this turn" per-object ledger with zone-change identity reset.
  - Rebound keyword (exile-on-resolution if cast from hand, delayed cast from exile at next upkeep).
  - Alternative "without paying its mana cost" cost path and interaction with additional/increased costs.
  - Cast-from-zone tracking (hand vs exile vs other) on the stack object.
  - Triggered-ability framework and priority/stack for both seats (the bot engine has no stack).

## Card 5 — Friendly Teddy

- **scryfall_id:** `82b142be-4586-487a-8dd8-a55eff776458`
- **Mana cost / type / P/T:** `{2}` · Artifact Creature — Bear Toy · 2/2 · colorless
- **Oracle text:**

> When this creature dies, each player draws a card.

### Abilities, triggers, choices

1. **"Dies" trigger.**
   - "Dies" means "is put into its owner's graveyard from the battlefield". Trigger only for battlefield → graveyard. Do not trigger for exile, bounce, tuck into library, command zone, or phasing (phasing is not leaving the battlefield).
   - Any cause of death triggers it: lethal damage, deathtouch damage, destroy effects, sacrifice, the legend rule, 0-toughness SBA, and being put into the graveyard by an effect (if the effect says "put into the graveyard", that is still dying).
   - If a replacement effect changes the destination (e.g., "if it would die, exile it instead"), the permanent never reaches the graveyard and this trigger does not fire.
   - The trigger uses last known information; it still triggers if the source is a token (the token dies, triggers, then ceases to exist).
   - If Friendly Teddy stopped being a creature before it was put into the graveyard, "when this creature dies" still triggers on the permanent's battlefield→graveyard move; do not suppress it just because its current type line changed. (If it was never a permanent, no.)
2. **Effect: each player draws a card.**
   - This is a global mass action: every player still in the game, including the controller and all opponents, draws one card. Eliminated players are not players and do not draw.
   - Resolve the draws simultaneously (or in APNAP order with the same result); apply each player's draw replacements ("if you would draw a card, …"), "you can't draw cards" effects, and empty-library loss. If multiple players would lose simultaneously, apply the normal state-based loss handling.
   - Drawing from an empty library loses the game; if the draw is replaced, it may not.
3. **Trigger ordering and simultaneity.**
   - If Friendly Teddy and other permanents die at the same time, all dies triggers are put on the stack after SBAs, in APNAP order. Each Teddy triggers separately.
   - If multiple Teddies die, each creates its own "each player draws" trigger; every player draws once per Teddy trigger. If one player controls multiple Teddies, that player still gets one trigger per Teddy.
   - If a Teddy dies and its trigger is on the stack, an opponent may respond (e.g., remove a card from the library); the draw happens on resolution.
4. **Choices / parity.**
   - There is no choice for the Teddy's controller; the trigger is mandatory and the draw is mandatory.
   - Human and bot must both draw; the bot engine must implement draw for all opponent seats and for the human seat, not just the active seat.
   - The bot must not skip the draw for eliminated seats, and must handle decking.

### Edge cases

- A token copy of Friendly Teddy that dies triggers; the token then ceases to exist after the trigger is put on the stack (LKI still works).
- If two players each control a Teddy and both die, each player draws twice total (one per trigger).
- If a player has "if you would draw a card, instead …" the replacement applies per draw.
- If a player has no library, the draw attempt loses the game; resolve after the trigger, not during the death event.
- The current text parser matches "draws a card" inside this triggered ability and would treat it as an immediate spell effect if applied naively. Do not use that parse; the draw is trigger-gated on death.

### Shared primitives needed

- **Existing to reuse:** draw helper (`drawCards` in the bot, draw in `applyEffectsBatch`), zone movement/graveyard handling, eliminated-player flags.
- **Missing:**
  - Dies / leaves-the-battlefield event with destination, LKI, token handling, and simultaneous-death ordering.
  - Generic triggered-ability framework.
  - "Each player" mass action primitive (draw) across all seats, including eliminated players, draw replacement and library-empty loss.
  - Trigger-aware handling (the parser's text-level draw must not fire on cast).

## Card 6 — Strength of Lunacy

- **scryfall_id:** `afda26e7-4fdd-45e1-bcd1-f0abf91979aa`
- **Mana cost / type:** `{1}{B}` · Enchantment — Aura · black
- **Oracle text:**

> Enchant creature
> Enchanted creature gets +2/+1 and has protection from white.
> Madness {B} (If you discard this card, discard it into exile. When you do, cast it for its madness cost or put it into your graveyard.)

### Abilities, statics, choices

1. **Aura spell and attachment.**
   - Same Aura rules as Coils of the Medusa: target any creature, enforce hexproof/shroud/protection (this Aura is black), resolution fizzle if the target is illegal, attach on resolution, illegal-attachment SBA, detach/goto graveyard when the enchanted creature leaves or stops being a legal enchant target.
   - If the enchanted creature has protection from black, this black Aura cannot target it; if it gains protection from black later, the Aura becomes illegally attached and is put into its owner's graveyard by SBA.
2. **Static continuous effect: enchanted creature gets +2/+1 and has protection from white.**
   - +2/+1 is layer 7c; protection is a granted static ability (layer 6). The ability grant ends when the Aura leaves or the creature stops being enchanted.
   - Protection from white is the full DEBT package:
     - **D**amage from white sources is prevented (including combat damage from white creatures; deathtouch/infect/lifelink interactions follow prevention).
     - **E**nchant/equip: it can't be enchanted or equipped by white Auras/Equipment. If a white Aura/Equipment is already attached when it gains protection, normal attachment legality applies: the white Aura is put into its owner's graveyard by SBA; the white Equipment becomes unattached (CR 704.5m/n).
     - **T**argeting: it can't be targeted by white spells or abilities.
     - **B**locking: it can't be blocked by white creatures.
   - Protection does **not** prevent:
     - destruction by a non-targeted white spell (e.g., "destroy all creatures"),
     - being sacrificed by a white source (e.g., "each player sacrifices a creature"),
     - -X/-X from a white source (not damage),
     - static abilities of white permanents that don't target/damage/attach/block.
   - The color check is the source's current color (and the Aura/Equipment's current color), not color identity.
3. **Madness {B} — full keyword.**
   - The static replacement: if this card would be discarded, it is discarded into exile instead of the graveyard. This applies to discard from hand only (discard costs, effects, cleanup); milling/"put into graveyard from hand" is not discarding.
   - The discard event still counts as a discard for other triggers (e.g., Ruthless Sniper), even though the card goes to exile.
   - The second ability is a triggered ability created when the card is exiled this way: its **owner** may cast it for its madness cost {B} or put it into its owner's graveyard.
   - The choice is made on resolution of that trigger. Casting it for madness:
     - happens during resolution of the trigger, so it ignores normal sorcery timing (it can be cast during an opponent's turn/upkeep/cleanup),
     - is a cast from exile,
     - uses the madness cost {B} instead of the mana cost; additional costs/increases still apply,
     - must choose a legal "enchant creature" target at cast time; if there is no legal target, the player cannot choose to cast it, so it is put into the graveyard,
     - if the spell is later countered, it goes to the graveyard.
   - If the player declines, the card is put into its owner's graveyard.
   - If the player who discards is not the owner, the owner gets the trigger and makes the choice; the owner needs the mana.
   - Multiple cards discarded at once (e.g., "discard your hand"): each is exiled and each gets its own madness trigger; the owner orders them and may cast any that are legal (mana permitting).
   - Cleanup-step discard (hand size): the madness trigger goes on the stack during cleanup; if the player casts it, the cleanup step repeats after the trigger resolves (CR 514.3a).
4. **Choices / parity.**
   - Human: choose enchant target; when discarded, prompt "cast for {B} or graveyard?" with a legal-target check; if cast, prompt for the enchant target.
   - Bot: must evaluate casting the Aura (a +2/+1 protection trick) and must decide whether to madness-cast when discarded; the bot's discard paths must route through the madness replacement, not straight to the graveyard.

### Edge cases

- If the Aura is discarded as a cost of an ability/spell, it is exiled and the madness trigger resolves even if the original ability/spell is countered (the cost was already paid).
- If a replacement effect would exile the discarded card anyway, madness's replacement and the other replacement must be ordered; the card still gets a madness opportunity only if it was discarded into exile by madness (follow the actual replacement chosen).
- If the card is cast via madness during cleanup, the cleanup repeat can cause another cleanup discard; handle loops.
- If the enchanted creature has protection from white and is also white, that is fine; protection from white does not stop its own white spells/abilities targeting itself? Protection is from white sources; the creature's own controller's white spell still can't target it if it's white? Protection from white prevents being targeted by white spells/abilities regardless of controller. A white spell controlled by the same player cannot target it.
- If the Aura grants protection from white and the creature already has protection from white, redundant.
- If a white Equipment is attached when protection is granted, it becomes unattached but stays on the battlefield; re-equipping requires a legal equip (protection prevents equipping by white Equipment).
- If the creature gains protection from white while a white Aura is attached, the Aura is put into the graveyard by SBA (it is not destroyed; indestructible Auras don't matter; it's an SBA).
- The text parser does not model protection, madness, or the static P/T grant; it would ignore all three. Do not use it.

### Shared primitives needed

- **Existing to reuse:** Aura/equipment attachment concept (`equipment.ts`), mana payment, `cardHasKeyword` for the `Madness` keyword text, basic discard handling in the bot hand-size path (but not evented).
- **Missing:**
  - Aura subsystem (same as Coils).
  - Layer engine: +2/+1 and ability-granting (protection) with duration/attachment-based lifetimes.
  - Full protection (DEBT), including re-evaluating existing attachments when protection is granted, source/attachment color checks, damage prevention, targeting, blocking.
  - Madness keyword: discard→exile replacement, triggered cast-for-madness-cost during resolution, put-into-graveyard if declined, cleanup-step handling.
  - Discard-event pipeline and cast-from-exile handling.
  - General triggered-ability framework and priority/stack.

## Card 7 — Order of the Golden Cricket

- **scryfall_id:** `5d1c2f16-5661-4c17-8265-f4b88ff1e833`
- **Mana cost / type / P/T:** `{1}{W}` · Creature — Kithkin Knight · 2/2 · white
- **Oracle text:**

> Whenever this creature attacks, you may pay {W}. If you do, it gains flying until end of turn.

### Abilities, triggers, choices

1. **"Whenever this creature attacks" trigger.**
   - Triggers when this creature is **declared as an attacker** during the declare-attackers step. It fires once per attack declaration, including in extra combat phases.
   - It does **not** trigger if the creature is put onto the battlefield attacking (that creature is attacking but never "attacked"; CR 508.4). It does trigger if the creature is declared as an attacker and later leaves the battlefield; the trigger still resolves.
   - The trigger goes on the stack after attackers are declared; the player may respond before it resolves.
2. **Optional payment at resolution: "you may pay {W}".**
   - Resolution-time choice by the Cricket's controller. Not an additional cost and not paid on announcement.
   - {W} is a white mana cost: it must be paid with white mana (not generic, not colorless). Spend from the pool at resolution; restricted mana restrictions apply.
   - If the player declines or cannot pay, no flying is granted.
   - If the source has left the battlefield or phased out by resolution, the payment is still legal but "it gains flying" has no permanent to affect (or the phased-out permanent is treated as nonexistent; the grant should not apply until it phases in? A continuous effect can exist on a phased-out permanent; it is treated as nonexistent, and when it phases in, an unexpired "until end of turn" effect would apply. Handle with the duration/layer engine). If the creature left the battlefield, the effect does nothing.
3. **Effect: gains flying until end of turn.**
   - Layer 6 ability grant with a duration that ends during the cleanup step of the current turn.
   - If the creature already has flying, granting again is redundant.
   - Flying affects blocking: it can be blocked only by creatures with flying or reach; it can block flying creatures. The full evasion/blocking rules must be shared by human and bot combat (the bot currently treats flying only as a heuristic).
   - If the creature stops being a creature, the granted flying still exists on the permanent and applies if it becomes a creature again before end of turn.
   - Multiple attacks in the same turn (extra combats) can grant flying multiple times; the effect is redundant but each trigger is separate and each payment is separate.
4. **Choices / parity.**
   - Human: prompt "pay {W} for flying?" at resolution; show flying for the rest of the turn.
   - Bot: must decide whether to pay, based on whether flying improves attacks/blocks; the bot must have real flying/reach blocking, not just an attack heuristic.

### Edge cases

- If the Cricket is destroyed in response to the attack trigger, the trigger still resolves; the controller may pay, but there is no creature to gain flying (no effect).
- If the Cricket phases out in response, it is treated as nonexistent; the grant's duration ticks and it may apply on phase-in if still this turn. Since it cannot attack while phased out, this is only reachable via other effects.
- If the attack is prevented ("can't attack"), it was never declared, so no trigger.
- If the Cricket is put onto the battlefield attacking, no trigger; if it is declared as an attacker in an extra combat, yes.
- The trigger's controller is the Cricket's controller at trigger time; if control changes before resolution, the new controller? The ability is controlled by the player who controlled the source when it triggered; that player makes the choice. Use trigger-time controller.
- Protection/hexproof are irrelevant to the grant (it affects itself, not targeting).

### Shared primitives needed

- **Existing to reuse:** mana payment (including colored payment), `cardHasKeyword`, `canCreatureAttack`, basic combat UI.
- **Missing:**
  - Attack-trigger event ("declared as attacker") with per-trigger instance, trigger-time controller, LKI, and extra-combat repeat.
  - Optional colored-payment trigger template ("you may pay [cost]. If you do, …") with human prompt and bot policy.
  - Layer engine: keyword granting (flying, layer 6) with "until end of turn" duration and cleanup.
  - Full flying/reach blocking legality shared by human and bot.
  - General triggered-ability framework and priority/stack.

## Card 8 — Ent-Draught Basin

- **scryfall_id:** `1500126f-fbe4-4c39-bb06-1a36e2c4682f`
- **Mana cost / type:** `{2}` · Artifact · colorless
- **Oracle text:**

> {X}, {T}: Put a +1/+1 counter on target creature with power X. Activate only as a sorcery.

### Abilities, choices

1. **Activated ability with X: `{X}, {T}: …`**
   - Announce X as part of activation (X is a non-negative integer). Pay X generic mana plus tap the artifact as costs. X = 0 is legal and costs {0} (no mana) plus the tap.
   - Mana payment: X generic from any colors/colorless; restricted mana restrictions apply. If X cannot be paid, no activation.
   - Tapping is a cost: if the artifact is tapped, it can't be activated. If it becomes a creature (animation), summoning sickness applies to its {T} ability unless it has haste.
   - It is an activated ability that uses the stack; opponents can respond. If the artifact leaves the battlefield in response, the ability still resolves (source LKI).
2. **"Activate only as a sorcery" restriction.**
   - The ability may be activated only during the controller's main phase, while the stack is empty, on the controller's turn. This is an activation-timing restriction, distinct from spell timing; effects that let you cast sorceries as though they had flash do not automatically lift "activate only as a sorcery" (verify against the CR interaction; keep the restriction separate from `isInstantSpeed`).
   - It cannot be activated in response to a spell/ability, during combat, or on an opponent's turn.
3. **Target: "target creature with power X".**
   - At activation, after X is announced, choose a target creature whose **current effective power equals X exactly**. Use the layer engine: base power, +1/+1 and -1/-1 counters, continuous effects, characteristic-defining power (`*`), and type changes. Noncreatures are not legal targets (a Vehicle that is not crewed is not a creature).
   - Any creature, any seat. Enforce protection from artifacts (the source is an artifact) / from the source's current color (colorless), shroud, hexproof (opponents only), phasing, and "can't be targeted".
   - A creature with power 0 is a legal target for X=0 (including a 0/1). Negative power never equals X (X ≥ 0).
   - If no creature currently has power X, the player cannot activate with that X; the player announces X first and may choose a different X. If no X yields a legal target, the ability can't be activated.
   - **Resolution check:** targeting restrictions are re-checked at resolution (CR 608.2b "no longer matches the description"). If the target's power is no longer X, or it is no longer a creature, or it left the battlefield/phased out, the ability is countered on resolution and no counter is placed. This means power changes between activation and resolution can fizzle the ability; implement it explicitly and test it. (Protection gained after targeting does not retroactively counter the ability; protection only prevents targeting at the time targets are chosen. Do not conflate the two checks.)
4. **Effect: put a +1/+1 counter on the target.**
   - Use the shared +1/+1 counter model (existing `counters` field and layer 7d). The counter increases power/toughness and can affect future power-based targeting.
   - The counter is placed even if the source leaves; the ability is independent once on the stack.
   - If the target has a replacement effect for counters ("if you would put a counter, put two instead"), apply it.
5. **Choices / parity.**
   - Human: choose X, then show only creatures whose current power equals X; pay mana and tap; resolution check with a clear "fizzled" result if power changed.
   - Bot: choose an X it can pay, find a legal target (ideally its own creature, but the text allows any creature; targeting an opponent's creature is usually bad), and respect the sorcery-speed window. The bot must not activate with X if no legal target exists.

### Edge cases

- X=0 with a 0-power creature is legal and common; do not require X ≥ 1.
- If the target's power changes because of the +1/+1 counter? The counter is placed on resolution, after the check; no self-fizzle.
- If the target is a creature with `*` power, evaluate the characteristic-defining ability before choosing X and again at resolution.
- If the target has power X at activation and another player responds by shrinking/growing it, the ability fizzles; this is a real rules outcome, not a bug.
- If the artifact is untapped by an effect, it can be activated again in the same turn (multiple counters across activations).
- If the artifact is destroyed in response, the ability still resolves (no source needed).
- If the target gains protection from artifacts after being targeted, the ability still resolves (no retroactive targeting check); if it had protection at activation, it could not be targeted.
- The text parser does not model X costs, power restrictions, sorcery-speed activation, or counters; it ignores this ability. Do not use it.

### Shared primitives needed

- **Existing to reuse:** mana payment/`parseManaCostDetailed` (has `hasX` but not a full X-cost activation), `counters` field and `getEffectiveCreaturePower` (counters only), `canPlayCardNow` for spell timing (not reuse for ability timing).
- **Missing:**
  - X-cost activated ability (announce X, pay X generic, X=0) with human UI and bot policy.
  - Target restriction "power equals X" evaluated with effective power at activation and at resolution.
  - Sorcery-speed activation restriction.
  - Layer engine for effective P/T (counters + continuous effects + `*`), shared by both seats.
  - Protection-aware targeting (protection from artifacts) and counter-placement targeting.
  - General activated-ability framework and stack.

## Card 9 — Funeral Pyre

- **scryfall_id:** `4d8542f6-ee34-42c6-acd5-07b0c7cc2f63`
- **Mana cost / type:** `{W}` · Instant · white
- **Oracle text:**

> Exile target card from a graveyard. Its owner creates a 1/1 white Spirit creature token with flying.

### Abilities, targets, choices

1. **Instant spell.**
   - Cast any time the caster has priority, including in response; uses the stack. If countered, no effect.
   - "Target card from a graveyard" means a card in **any** graveyard (the caster's or any opponent's). Tokens are not cards and are never in a graveyard. Cards in exile/hand/library are not legal.
   - If there are no cards in any graveyard, there is no legal target and the spell cannot be cast.
   - Enforce targeting legality at cast and at resolution. If the target card leaves the graveyard before resolution (exiled by another effect, returned to hand, etc.), the target is illegal; the spell does not resolve (all targets illegal) and no token is created.
2. **Effect: exile the target card.**
   - Move the card from its graveyard to exile. This is a zone change, not destruction; no dies/leaves triggers (it was not a permanent). Apply replacement effects on leaving the graveyard (e.g., "if a card would leave your graveyard, exile it instead" still results in exile).
   - If the card's owner has a replacement effect for exiling, apply it.
3. **Effect: its owner creates a 1/1 white Spirit creature token with flying.**
   - The token's controller is the **owner of the exiled card**, which may be an opponent. This is the key rules point: targeting an opponent's graveyard card gives that opponent the token.
   - Token characteristics: creature, 1/1, white, subtype Spirit, keyword flying. It has no other abilities. (The catalog's `buildTokenCard` currently only gives flying to a token named "Spirit Soldier"; a "Spirit" token gets no flying and no proper type/color definition — this must be fixed in a shared token-definition engine, not by name special-casing.)
   - The token enters the battlefield under the owner's control, with summoning sickness, and triggers ETB effects and "when a token is created" effects. It is a token: if it leaves the battlefield, it ceases to exist; if it dies, dies triggers fire.
   - Token creation is not optional. Apply token-creation replacements ("if you would create a token, …") and "tokens can't be created" effects.
   - If the owner has left the game, their cards have left the game, so the card cannot be in the graveyard to target; if an effect still produces this situation, no token.
4. **Choices / parity.**
   - Human: show all graveyard cards across all players as targets; the preview must state which player will get the Spirit.
   - Bot: choose a target; targeting an opponent's card gives that opponent a 1/1 flyer, so the bot must weigh exiling a key card vs. giving the opponent a token. The bot must also know ownership, which is not currently modeled for graveyard cards.

### Edge cases

- If the exiled card is a permanent card, it is exiled from the graveyard; no "dies" (it was never on the battlefield).
- If the target card is a token? Tokens are not cards; illegal.
- If the target card is a double-faced/split card, it is still one card.
- If the target card leaves the graveyard in response, the spell fizzles entirely; no token for anyone.
- If the spell is copied, the copy exiles another card (or the same if still there) and gives that card's owner a token.
- If the caster targets their own card, the caster gets the token.
- If a player controls the exiled card but does not own it, the **owner** gets the token.
- If the owner's library/board state triggers on token creation, those triggers fire.
- The current text parser matches "Exile target card from a graveyard" and would attempt to exile a permanent (wrong zone), and matches "creates a 1/1 white Spirit creature token with flying" as a token named Spirit with no flying. Do not use it.

### Shared primitives needed

- **Existing to reuse:** instant casting checks, basic graveyard/exile zone movement, draw/zone helpers.
- **Missing:**
  - Cross-graveyard card targeting (all players' graveyards) with card ownership metadata.
  - Resolution-time target legality check for graveyard cards.
  - Token-definition engine: arbitrary P/T, colors, types/subtypes, keywords, per-owner/controller creation, ETB/summoning sickness, tokens cease to exist.
  - "Each player"/owner-scoped token creation and ownership-driven control.
  - Zone-change/replacement engine for graveyard→exile.
  - Instant/sorcery stack casting with real targets (the current `TargetingSpec` covers only destroy/exile/bounce/damage and has no graveyard-card target).

## Card 10 — Kiora of Fire and Ashes

- **scryfall_id:** `08657053-86f9-4c52-abf0-d9cdd443ae3b`
- **Mana cost / type / P/T:** `{4}{R}{R}` · Legendary Creature — Merfolk Noble · 2/2 · red
- **Oracle text:**

> When Kiora enters, create a 5/5 red Dragon creature token with flying.
> {8}: Create a 5/5 red Dragon creature token with flying.

### Abilities, triggers, choices

1. **ETB trigger: "When Kiora enters, create a 5/5 red Dragon creature token with flying."**
   - Triggers on Kiora entering the battlefield from any zone (cast, reanimation, blink, etc.). It uses the stack; players may respond before it resolves.
   - It resolves independently of Kiora: if Kiora is destroyed/exiled in response, the trigger still creates the token. If Kiora entered and was then killed by an SBA (e.g., 0 toughness), the trigger still resolves.
   - If Kiora never enters the battlefield because an entry replacement exiles it (or it's countered), no trigger.
   - The trigger is not optional; create exactly one token.
2. **Activated ability: `{8}: Create a 5/5 red Dragon creature token with flying.`**
   - Cost: 8 generic mana, no tap cost. Any colors/colorless; restricted mana restrictions apply. It can be activated any time the controller has priority; uses the stack; opponents may respond.
   - Repeatable: as long as the player can pay {8}, they can activate it multiple times in a turn (no tap, no once-per-turn).
   - If Kiora leaves the battlefield in response, the ability still resolves and creates the token (source LKI not needed).
   - If the ability is countered, no token.
   - Mana must be floating at activation; the pool empties at end of step/phase.
3. **Token: 5/5 red Dragon creature token with flying.**
   - Characteristics: creature, power 5, toughness 5, color red, subtype Dragon, keyword flying. No other abilities.
   - It enters under Kiora's controller's control, with summoning sickness; it triggers ETB effects and "when a token is created" effects; it can attack/block (flying). It is a token and ceases to exist if it leaves the battlefield; if it dies, dies triggers fire.
   - Token creation is not optional and applies token-creation replacements/doublers.
   - The current `buildTokenCard` would create a token named "Dragon" but with P/T 1/1, no red color, and no flying; it must be replaced by the shared token-definition engine.
4. **Legendary supertype.**
   - Only one permanent named "Kiora of Fire and Ashes" may be controlled by the same player. If a second enters, the legend rule SBA puts one into its owner's graveyard (controller chooses which). The entering Kiora's ETB trigger still resolves even if that Kiora is the one put into the graveyard.
   - If both enter simultaneously (e.g., a copy effect), both ETB triggers go on the stack, then the legend rule is applied; the triggers still resolve.
5. **Choices / parity.**
   - Human: ETB token is automatic; the {8} ability is exposed at instant speed with a mana check; repeated activations allowed.
   - Bot: must value the {8} activation (it is a mana sink) and must actually create the token with correct characteristics; the bot must also apply the legend rule.

### Edge cases

- If Kiora is a commander (not in this catalog context), commander tax/replacement applies; not part of this card's text but the shared engine must not special-case it.
- If Kiora enters and an effect says "when a creature enters, …" those triggers also fire alongside Kiora's own ETB.
- If Kiora enters with a counter or is modified, the token is unaffected.
- If a replacement effect prevents tokens from being created, no token; the ability/trigger still resolves.
- If the token is created and then a "when you create a token" trigger copies it, follow the copy rules.
- If Kiora is put onto the battlefield attacking (e.g., a reanimation effect), it still entered and triggers; it is also attacking.
- If Kiora is cast and the spell is countered, no ETB.
- If Kiora is exiled and returns as a new object, it enters again and triggers again.
- The text parser matches both "create a 5/5 red Dragon creature token with flying" lines as create_token; if applied naively it would create both tokens on cast (wrong: only one on ETB, one on activation) and with wrong characteristics. Do not use it.

### Shared primitives needed

- **Existing to reuse:** mana payment/generic cost, basic token creation (`create_token`/`buildTokenCard`, but insufficient), ETB trigger concept (`battlefield-entries.ts` is Great Henge-specific), legend/commander scaffolding in `botEngine`/`Show.tsx` (partial).
- **Missing:**
  - General ETB trigger event (not card-specific) with stack/LKI.
  - Token-definition engine with arbitrary P/T, colors, types/subtypes, keywords, owner/controller, ETB/summoning sickness, tokens cease to exist.
  - General activated-ability framework (repeatable, instant timing, no tap) with stack.
  - Legend rule SBA.
  - Triggered-ability framework and priority/stack for both seats.
  - Token-creation replacement/doubling hooks (for full rules interaction).

## Consolidated list of primitives that do not exist yet

The following must be built as shared primitives (one implementation used by both the human table and the bot seats) before any of these ten cards can be promoted beyond `audited`:

1. **Generic triggered-ability framework** — event registration, APNAP ordering, trigger-to-stack, resolution, last-known information, one-shot and delayed triggers. (Only card-specific helpers exist today.)
2. **Event sources** — ETB (general), dies/leaves-the-battlefield with destination, attacks/declared-attacker, cycle, discard (all sources), beginning of combat, next-upkeep.
3. **Optional-payment trigger template** — "you may pay [cost]. If you do, …" for generic and colored costs, resolution-time choice, human prompt + bot policy.
4. **Priority/stack for both seats** — the bot engine has no stack/priority at all; the human stack is a simplified spell overlay.
5. **Delayed triggered abilities** — keyed to a future combat/upkeep, source-independent, one-shot.
6. **Layer/continuous-effect engine** — layer 7c P/T modifiers (+1/-1, +2/+1), layer 6 ability/keyword granting, type/subtype/color changes, timestamps, durations ("until end of turn"), and effective-characteristics queries.
7. **-1/-1 counters** — distinct counter kinds, +1/+1 vs -1/-1 annihilation SBA (704.5r), 0-toughness SBA (704.5f), counter-placement targeting.
8. **Full protection (DEBT)** — damage prevention, targeting, enchant/equip legality (and re-evaluating existing attachments when protection is granted), blocking, source/attachment color checks.
9. **Legend rule SBA.**
10. **Aura subsystem** — "enchant [quality]" targeting, Aura spell resolution/fizzle, attach-on-enter from any zone, detach, illegal-attachment SBA, attached-set queries.
11. **Phasing** — status, attached permanents phase together, treated-as-nonexistent queries, phase-in at untap step, combat removal, no zone-change triggers, no summoning-sickness reset.
12. **Full combat engine** — double strike / two damage steps, blocking relationships, damage assignment, flying/reach, deathtouch, trample, lifelink, damage prevention, and "creatures blocking X" queries.
13. **Sacrifice-as-cost activation** and source-leaves-as-cost handling with LKI.
14. **Destruction pipeline** — indestructible, regeneration replacement, simultaneous "destroy all", destruction/dies triggers.
15. **Zone-change/replacement engine** — exile-on-death, exile-on-resolution (rebound), graveyard→exile, token cease-to-exist, cast-from-zone tracking.
16. **Cross-graveyard card targeting + ownership metadata** — target any player's graveyard, owner-driven token creation.
17. **X-cost activated abilities** — announce X, pay X generic, X=0, target restriction "power equals X" checked at activation and resolution.
18. **Sorcery-speed activation restriction** — separate from spell timing.
19. **Alternative cost path** — "without paying its mana cost" plus additional/increased cost interaction.
20. **Rebound keyword** — exile on resolution if cast from hand; delayed cast from exile at next upkeep.
21. **Madness keyword** — discard→exile replacement; triggered cast for madness cost during resolution; put into graveyard if declined; cleanup-step handling.
22. **Cycling activation/event** — discard as cost, draw on resolution, single trigger for the compound "cycle or discard" event.
23. **Token-definition engine** — arbitrary P/T, colors, types/subtypes, keywords, per-owner/controller creation, ETB/summoning sickness, tokens cease to exist, replacement/doubling hooks.
24. **"Each player" mass-action primitive** — draw (and similar) for all remaining players, including eliminated-player semantics, draw replacement, and library-empty loss.

## Coverage of this slice

| # | Name | scryfall_id | Audit result |
|---|------|-------------|--------------|
| 1 | Ruthless Sniper | `d916306a-5cb3-4a38-9038-a433525c5b7b` | audited (not implemented) |
| 2 | Blink Dog | `cc040492-7fb7-4fdb-aafe-8179e5f2b28c` | audited (not implemented) |
| 3 | Coils of the Medusa | `502bfb38-4a37-4053-af20-d5606ffc67c8` | audited (not implemented) |
| 4 | World at War | `a16cc7c1-733c-479a-83d7-67152191ca8b` | audited (not implemented) |
| 5 | Friendly Teddy | `82b142be-4586-487a-8dd8-a55eff776458` | audited (not implemented) |
| 6 | Strength of Lunacy | `afda26e7-4fdd-45e1-bcd1-f0abf91979aa` | audited (not implemented) |
| 7 | Order of the Golden Cricket | `5d1c2f16-5661-4c17-8265-f4b88ff1e833` | audited (not implemented) |
| 8 | Ent-Draught Basin | `1500126f-fbe4-4c39-bb06-1a36e2c4682f` | audited (not implemented) |
| 9 | Funeral Pyre | `4d8542f6-ee34-42c6-acd5-07b0c7cc2f63` | audited (not implemented) |
| 10 | Kiora of Fire and Ashes | `08657053-86f9-4c52-abf0-d9cdd443ae3b` | audited (not implemented) |
