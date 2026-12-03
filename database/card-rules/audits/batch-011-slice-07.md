# Batch 011 — slice 07 audit (data rows 1061–1070)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and the
bot seat (**B**). An audit is not an implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1061–1070 excluding
  the header (batch 11, slice 7; CSV lines 1062–1071). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 11` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a scratchpad script. Name, mana cost, CMC, type line, Oracle text,
  colors, color identity, P/T, loyalty, rarity, set and keywords were read from that
  table by `scryfall_id`. All ten resolved to exactly one row; no duplicates, no misses.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Verification discipline:** an `audited` row only records that the Oracle text was
  read and the required mechanics were written down. It does not mean any of it exists.

Rows covered (verified with `sed -n '1062,1071p' database/card-rules/coverage.csv`):

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 1061 | Storm, Windrider | `e90196a9-5a76-42f8-9b40-097d02b47f33` | MSH 230, rare |
| 1062 | Sultai Ascendancy | `3314d77a-039f-43e4-a457-6ceba20c0ffe` | KTK 203, rare |
| 1063 | Thought Courier | `1c9d2542-501d-4dfe-8642-962d0299ca45` | 9ED 104, uncommon |
| 1064 | Corpse Augur | `14fc0dfb-663a-4713-902e-96dbecc404b7` | CMM 145, uncommon |
| 1065 | The Secret Lair | `60522839-bcf5-4da9-bab5-ff436269c4a1` | PH20 3, mythic |
| 1066 | Wave Goodbye | `8fb141d9-addd-47ad-bfc1-b5b376d4c950` | TMC 46, rare |
| 1067 | Aetherstorm Roc | `79fb7541-7a27-40a5-aabd-fce26df03485` | KLD 3, rare |
| 1068 | Summon: Magus Sisters | `76a8cae7-e6ea-45eb-be8d-0e6a29b98aa6` | FIC 71, rare |
| 1069 | Genesis Ultimatum | `556dfe7a-43e8-4801-ad79-89ab2148eca6` | IKO 189, rare |
| 1070 | MJ, Rising Star | `55428059-6222-470b-8d01-d398d763ffdb` | MSC 773, uncommon |

## Shared primitive inventory (observed in this tree)

"Existing" is reusable, "Partial" is a card- or seat-specific approximation, "Missing"
must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` splits on `//`, parses front faces only, and handles generic,
    the five colors, `{C}`, `{X}` (sets `hasX` but never chooses or spends X), ordinary
    hybrid and two-brid. It has no representation for an energy cost `{E}`.
  - `canPayMana` / `spendMana` spend a parsed printed cost from a `ManaPool`. They do not
    model, and must not be stretched to model, energy counters, alternative costs,
    additional costs, or optional payments.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Trample, Haste, …). It does
    not enforce any keyword and cannot express a *granted*, temporary instance.
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no layer system, no typed counter
    store (lore, shield, energy, +1/+1, -1/-1) and no "until end of turn" modifier list.
  - `isInstantSpeed` / `isPermanentCard` split on `//` and use the front face.
  - `getTargetingSpec` covers only destroy/exile/bounce/fixed-damage for instants and
    sorceries. It cannot express "three target cards in one opponent's graveyard",
    "target player", "target creature defending player controls", "up to one target",
    "this creature fights", or a graveyard-to-battlefield return.
  - `parsePhaseTriggers` recognises upkeep/end-step sentences and only extracts fixed
    draw/life/scry/proliferate; it is display-only and never put on the stack.
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell.
    It is zone-, trigger-, duration-, mode- and source-blind and scans the whole Oracle
    text. It will mis-tag several cards in this slice (see each card).
  - `canActivateTapAbility` / `hasSummoningSickness` already gate {T} abilities, and
    `canCreatureAttack` handles Defender and summoning sickness, but neither models
    attack/block *restrictions* imposed by another permanent (Storm, Windrider).
- `resources/js/pages/Tables/Show.tsx`
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty. There is no
    typed counter store, so lore counters, shield counters and +1/+1 counters cannot
    coexist or be distinguished.
  - `castSpell` applies `parseCardEffects` to a permanent as one inline ETB; there is no
    trigger object and nothing can be responded to. Non-permanents go on a manual stack
    and `applyEffectsBatch` runs the tagged list on resolution.
  - `buildTokenCard` hardcodes a white 1/1 Spirit Soldier (or a Treasure); every other
    token descriptor is ignored.
  - No state-based-action pass, no owner-vs-controller tracking, no continuous-effect
    list, no durations, no layered P/T, no counter kinds, no keyword grants, no delayed
    triggers, no Sagas, no energy, no special-action costs, no legend rule, no
    sacrifice-vs-destroy distinction, no "all targets illegal → fizzle" rule.
- `resources/js/lib/botEngine.ts`
  - `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`,
    `floatingMana`. No per-player energy counter store.
  - `botPower`/`botToughness` = parsed integer + scalar counters.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
    spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only). There is no trigger stack, no
    tokens, no keyword actions, no typed counters, no layers, no alternate costs, no
    optional payments, no graveyard recursion, no random-mode resolver, no Sagas and no
    energy.
- `resources/js/lib/cardRules/*` — narrow, card-specific modules
  (`battlefield-entries`, `bloom-tender`, `chosen-mana`, `equipment`, `filtered-mana`,
  `fixed-mana`, `land-search`, `mana-activation`, `recursion-power`, `restricted-mana`,
  `rhonas`, `trigger-stack`, `xenagos`). `trigger-stack.ts` models
  `PendingTrigger`/`StackEntry`/`apnapOrder`/`putTriggersOnStack`/`resolveTop` for
  *triggered* abilities only and is not wired into either seat. `recursion-power.ts`
  covers Eternal Witness/Goreclaw only. `mana-activation.ts` covers filtered mana only.

The cross-cutting gaps this slice exposes are collected at the end of this file.

---

## 1061. Storm, Windrider

- **scryfall_id:** `e90196a9-5a76-42f8-9b40-097d02b47f33`
- **Cost / CMC:** `{1}{G}{W}{W}` / 4
- **Type line:** Legendary Creature — Mutant Hero
- **Colors / identity:** green, white / `G,W`
- **Power / toughness / loyalty:** 4 / 4 / —
- **Keywords (catalog):** Flying
- **Rarity / set:** rare / Marvel Super Heroes (MSH 230)
- **Oracle text:**

> Flying
> Creatures with flying can't attack you or block creatures you control.
> Whenever you cast a spell that targets one or more creatures, those creatures gain flying until end of turn.

### Abilities, triggers, statics and choices

1. **Flying (keyword, layer 6 / combat evasion).** Storm, Windrider can be blocked only by
   creatures with flying or reach, can block creatures with flying, and its flying must be
   enforced by the shared combat engine (not just displayed). If it loses flying, the
   normal rules apply.

2. **Static ability, part one: "Creatures with flying can't attack you."**
   - This is a continuous restriction generated by Storm while it is on the battlefield.
     It applies to **every** creature with flying (all controllers), not only opponents'
     creatures.
   - "You" is the controller of Storm, Windrider at the moment combat declarations are
     made. If Storm changes controller, the restriction moves with it.
   - It prevents a flying creature from being declared as an attacker that attacks that
     player. It does **not** prevent attacking a planeswalker or battle that player
     controls/protects: those attacks are not attacks on the player (a creature attacking
     a planeswalker is not attacking that planeswalker's controller).
   - It does not remove flying, does not stop a non-flying creature, and does not affect a
     creature that was already attacking. It is checked at declare attackers; a creature
     that gains flying after being declared as an attacker stays attacking, and a creature
     that loses flying after being declared is unaffected.
   - Multiple Storms controlled by the same player are redundant. In a team format where a
     team rather than a player is attacked, the engine must define "attack you" explicitly;
     for a free-for-all, only the player is protected.

3. **Static ability, part two: "Creatures with flying can't block creatures you control."**
   - A continuous restriction applying to every creature with flying (all controllers).
   - "Creatures you control" means creatures controlled by Storm's controller. The
     restriction is checked at declare blockers: a flying creature cannot be declared as a
     blocker for any attacking creature controlled by Storm's controller, whichever player
     is being attacked.
   - It does not stop non-flying creatures from blocking, does not remove flying, and does
     not stop a flying creature from blocking creatures controlled by other players.
   - Timing: checked when blockers are declared. A flyer declared before gaining flying
     stays a blocker; a flyer that loses flying after being declared stays a blocker.
   - Because the restriction is a "can't block" ability, a "must be blocked if able" effect
     cannot force a flying creature to block these creatures.
   - Both static parts are one continuous ability; they apply from the moment Storm is on
     the battlefield and stop immediately when it leaves. They need no targets and do not
     use the stack.

4. **Triggered ability: "Whenever you cast a spell that targets one or more creatures,
   those creatures gain flying until end of turn."**
   - Trigger event: the controller of Storm, Windrider casts a spell (from any zone, with
     any cost) that targets one or more creatures. It must be **cast**: copies created by
     other effects are not cast and do not trigger. Abilities (activated or triggered) are
     not spells and do not trigger it. Putting a permanent onto the battlefield is not
     casting.
   - The creature targets are evaluated as the spell is cast, after targets are chosen.
     A spell that targets only noncreatures/players does not trigger. A spell that targets a
     creature plus other things triggers.
   - "Up to one target creature" with zero targets chosen does not trigger.
   - The trigger goes on the stack above the cast spell and resolves **before** the spell.
     It does not target again, so hexproof/shroud/ward/protection do not stop the grant; it
     simply grants flying to the referenced creatures.
   - "Those creatures" are the creature targets of the spell. At trigger resolution, each
     target that is still a creature on the battlefield gains flying. A target that left the
     battlefield gains nothing. Targets that remain are all granted flying, regardless of
     controller. If a redirection effect changes the spell's target before the trigger
     resolves, the engine should use the spell's current target set at trigger resolution;
     the snapshot-vs-current decision must be identical for H and B and logged.
   - The grant is a continuous effect with duration "until end of turn"; it applies
     immediately, stacks without effect (flying is redundant), and expires in cleanup. It
     persists if Storm leaves the battlefield (the grant is independent of its source).
   - A spell with multiple creature targets grants flying to all of them with one trigger.
     Targeting the same creature twice still produces one trigger.
   - The trigger fires even if the spell is later countered; the grant already happened.
     If the spell is an Aura that targets a creature, it triggers.
   - "You" is Storm's controller. If a player controls two Storms, each triggers separately
     and grants flying (redundant).
   - Interaction worth noting: granting flying to an **opponent's** creature makes that
     creature subject to part one, so it can no longer attack Storm's controller until end
     of turn. This is a defensive use of the trigger.

5. **Legendary.** The legend rule applies: if a player controls two permanents named
   "Storm, Windrider", that player chooses one and puts the other into the graveyard as a
   state-based action.

6. **Edge cases.**
   - Casting a spell on an opponent's turn grants flying until the end of that turn.
   - Casting a spell that targets a creature and a player triggers; the creature gains
     flying.
   - Casting a spell that targets a creature that is also a planeswalker/artifact/etc.
     still triggers.
   - An effect that copies the spell does not trigger; an effect that lets the player
     *cast* a copy does.
   - If the spell targets a creature that is illegal at trigger resolution, only that
     creature fails to gain flying; the others still do.
   - If Storm is removed in response to the trigger, the trigger still resolves.
   - The static abilities are not keyword grants and must not be folded into "flying" as a
     display-only tag; they are combat legality rules.

### Human (H) requirements

- Enforce flying in combat (blockers restricted to flying/reach; Storm can block flyers).
- At declare attackers, forbid flying creatures from attacking Storm's controller (but
  allow attacks on that player's planeswalkers/battles).
- At declare blockers, forbid flying creatures from blocking any creature Storm's
  controller controls.
- When the player casts a spell that targets creatures, put the trigger on the stack above
  the spell, show the affected creatures, and grant flying until end of turn.
- Handle control changes of Storm (restrictions follow the current controller).

### Bot (B) requirements

- Use the same attack/block legality functions; never attack the Storm controller with a
  flyer, and never block that controller's creatures with a flyer.
- When the bot casts a spell targeting creatures, use the same target-set capture and
  grant resolver as **H**.
- Evaluate that granting an opponent's creature flying can neutralize it as an attacker
  against the Storm controller.
- Do not treat the static restrictions as a bot-only combat heuristic.

### Shared primitives required

- A continuous-restriction layer for combat: attack restrictions per defending player,
  block restrictions per attacking creature, evaluated at declaration time, with source
  and controller tracking.
- A granted-keyword continuous effect with "until end of turn", independent of its source,
  separate from the printed keyword column.
- A cast trigger that reads a spell's creature-target set, put on the stack above the
  spell, with a defined snapshot/redirect policy.
- Full flying enforcement (already only text-matched) and the legend-rule SBA.

---

## 1062. Sultai Ascendancy

- **scryfall_id:** `3314d77a-039f-43e4-a457-6ceba20c0ffe`
- **Cost / CMC:** `{B}{G}{U}` / 3
- **Type line:** Enchantment
- **Colors / identity:** black, green, blue / `B,G,U`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Surveil
- **Rarity / set:** rare / Khans of Tarkir (KTK 203)
- **Oracle text:**

> At the beginning of your upkeep, surveil 2. (Look at the top two cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)

### Abilities, triggers, statics and choices

1. **Upkeep triggered ability with a controller-relative trigger.**
   - "At the beginning of your upkeep" triggers at the start of each upkeep of the
     enchantment's controller, while Sultai Ascendancy is on the battlefield. It does not
     trigger on opponents' upkeeps.
   - If it enters the battlefield during an upkeep after the beginning-of-upkeep moment, it
     does not trigger that turn. If it is already on the battlefield when the upkeep begins,
     it triggers.
   - The trigger goes on the stack at the beginning of the upkeep, before the draw step, and
     can be responded to. If the enchantment is destroyed in response, the ability still
     resolves (source-independent).
   - If control changes before the upkeep begins, the new controller gets the trigger. If
     control changes after the trigger is on the stack, the trigger is controlled by the
     player who controlled the enchantment when it triggered.
   - Multiple copies (or multiple instances from copy effects) each trigger separately, so
     the controller surveils 2 for each.

2. **Surveil 2 (keyword action, CR 701.42).**
   - The controller looks at the top two cards of their library. "Look at" is private
     information: only the controller sees them; opponents (and the other seat) must not be
     shown the cards.
   - The controller then chooses, for each looked-at card, whether to put it into their
     graveyard. Any number (0, 1, or 2) may be put into the graveyard. The remaining cards
     are put back on top of the library in any order the controller chooses.
   - The whole surveil is one resolution with no priority in between. The order of the two
     kept cards is a real decision.
   - If the library has one card, look at it and choose graveyard or top. If the library has
     zero cards, surveil 2 looks at nothing; it does **not** draw and does not cause a loss.
   - Surveil is not mill and not draw. Putting cards into the graveyard can trigger "whenever
     a card is put into your graveyard" and "whenever you surveil" abilities; those triggers
     go on the stack after the surveil finishes resolving. A single "surveil 2" is one
     surveil event, not two.
   - Replacement effects that change where a card would go when put into a graveyard, or that
     replace a card being put on top of the library, apply. If a card is exiled instead of
     put into the graveyard, it still leaves the top of the library.
   - The two cards are taken from the top; the new top of the library is whatever was below
     them, with the kept cards placed above it in the chosen order.

3. **Mandatory.** There is no "may" on the trigger; the controller must surveil 2 (which can
   legally choose to keep both cards on top).

4. **Type and permanence.** It is a noncreature enchantment with no P/T and no loyalty. It
   can be targeted as an enchantment and has no combat relevance.

5. **Edge cases.**
   - Empty or one-card library: no loss, no draw; partial surveil.
   - Kept cards can be ordered either way; the second card chosen to stay on top can be
     placed above the first.
   - Cards put into the graveyard are not "discarded", so discard triggers and madness do not
     apply.
   - If the controller has an effect that prevents cards from being put into their graveyard,
     the affected card stays on top instead (apply the replacement).
   - If the trigger is countered (e.g., Stifle-style), no surveil happens.
   - If the controller loses the game before resolution, the trigger is removed.

### Human (H) requirements

- Schedule the trigger at the beginning of the controller's upkeep, put it on the stack, and
  let it resolve with a surveil modal that shows the top two cards privately, lets the player
  mark any number for the graveyard, and orders the remainder on top.
- Never reveal the looked-at cards to the opponent.
- Handle 0/1-card libraries, replacements, and "whenever you surveil" triggers.
- Handle control changes and multiple instances.

### Bot (B) requirements

- Trigger the same ability on its own upkeep only.
- Choose which cards to graveyard using the same private information (it sees its own top
  cards; the opponent does not).
- Use the same surveil resolver, including replacement effects and the "any number" choice;
  do not auto-mill a fixed count.
- Order the kept cards optimally for its next draw.

### Shared primitives required

- A real upkeep trigger scheduler wired to the turn structure (the existing
  `parsePhaseTriggers` is display-only) with APNAP ordering and controller-relative triggers.
- A surveil resolver: private top-N look, any-number-to-graveyard selection, arbitrary
  reordering of the remainder, partial libraries, replacement hooks.
- A hidden-information boundary shared by both seats (the bot must not see the human's top
  cards and vice versa).

---

## 1063. Thought Courier

- **scryfall_id:** `1c9d2542-501d-4dfe-8642-962d0299ca45`
- **Cost / CMC:** `{1}{U}` / 2
- **Type line:** Creature — Human Wizard
- **Colors / identity:** blue / `U`
- **Power / toughness / loyalty:** 1 / 1 / —
- **Keywords (catalog):** —
- **Rarity / set:** uncommon / Ninth Edition (9ED 104)
- **Oracle text:**

> {T}: Draw a card, then discard a card.

### Abilities, triggers, statics and choices

1. **Activated ability with a {T} cost and no mana cost.**
   - Can be activated any time its controller has priority, at instant speed. It uses the
     stack and can be responded to.
   - Summoning sickness applies: it cannot be activated on the turn Thought Courier enters
     (no haste). Tap is a cost, so it stays tapped even if the ability or its effects are
     responded to.
   - The ability does not target. It does not require the controller to have a card to
     discard in hand before activating; the draw happens first.

2. **Resolution step 1: draw a card.**
   - This is a draw event. Apply per-draw replacement effects and count "whenever you draw a
     card" triggers (they are put on the stack only after the whole ability finishes
     resolving, so they resolve after the discard).
   - If the library is empty, the controller loses the game (CR 121.5 / SBA checked after the
     attempt). In practice the game ends; the discard is moot. If the library has one card, that
     card is drawn and the discard proceeds normally; there is no empty-library loss.

3. **Resolution step 2: discard a card.**
   - The controller chooses one card in their hand and discards it. This is mandatory: it is
     "discard a card", not "you may discard a card". If the hand is empty (only possible if
     the draw was replaced by something that did not put a card in hand), there is nothing to
     discard and the instruction does nothing.
   - Discarding moves the card to the graveyard by default. Apply discard replacements
     (madness exiles instead and permits a cast; "if you would discard, …" effects; Library of
     Leng-style replacements). Fire discard triggers ("whenever you discard a card", "whenever
     a card is put into your graveyard from your hand", madness). These triggers go on the
     stack after the ability finishes resolving, in APNAP order with the draw triggers.
   - If madness applies, the card is exiled and the controller may cast it while the ability
     is resolving (madness's special timing permission). That cast is a real cast and can
     trigger other abilities.

4. **Ordering and information.** Draw then discard happen in one resolution; no player
   receives priority between them. The drawn card is in hand before the discard choice, so
   the player may discard the card just drawn.

5. **Edge cases.**
   - Library with 0 cards: lose on the draw; no meaningful discard.
   - Hand with exactly one card after the draw: that card is the only discard option (or the
     player may discard the drawn card).
   - Draw replacement that yields no card: then a possibly empty hand makes the discard a
     no-op.
   - Discarding a card with madness: it is exiled, not put in the graveyard, and may be cast.
   - If the ability is copied, each copy draws and discards separately.
   - Removing or tapping Thought Courier in response does not stop the ability.
   - The draw triggers are deferred until after the discard, so an ability that triggers "when
     you draw" sees the post-discard state when it resolves.

### Human (H) requirements

- Offer the ability only when Thought Courier is untapped and not summoning-sick.
- Resolve draw then a mandatory discard prompt showing the current hand (including the drawn
  card), with madness/replacement handling.
- Handle empty/short libraries and the draw-loss condition; queue draw/discard triggers after
  resolution.
- Never let the player skip the discard while they have a card in hand.

### Bot (B) requirements

- Evaluate the ability as card filtering: draw then discard the worst card (or keep the best
  new card).
- Use the same draw/discard resolver and the same madness/replacement hooks as **H**; do not
  hardcode "loot one" without triggers or loss checks.
- Avoid activating when an empty library would lose the game.

### Shared primitives required

- General {T} activated ability wired to summoning sickness and the stack.
- Draw engine with per-card replacement and empty-library loss.
- Discard keyword action with replacement (madness), triggers, and mandatory choice; distinct
  from "put into graveyard" and from milling.
- Deferred trigger queue so draw triggers wait until the ability finishes resolving.

---

## 1064. Corpse Augur

- **scryfall_id:** `14fc0dfb-663a-4713-902e-96dbecc404b7`
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Zombie Wizard
- **Colors / identity:** black / `B`
- **Power / toughness / loyalty:** 4 / 2 / —
- **Keywords (catalog):** —
- **Rarity / set:** uncommon / Commander Masters (CMM 145)
- **Oracle text:**

> When this creature dies, you draw X cards and you lose X life, where X is the number of creature cards in target player's graveyard.

### Abilities, triggers, statics and choices

1. **Dies trigger (leaves-the-battlefield trigger with a destination of graveyard).**
   - "Dies" means "is put into a graveyard from the battlefield". It triggers only on that
     zone change, not on exile, bounce, return to hand/library, or being phased out.
   - If a replacement effect would change the death (e.g., exile instead), the creature did
     not die and the trigger does not fire. If it does die and the card is later moved out of
     the graveyard, the trigger still resolves.
   - The trigger is controlled by the player who controlled Corpse Augur when it died, even if
     control changed later. It is put on the stack after state-based actions have moved the
     card to the graveyard, so the Augur itself is already in the graveyard when the trigger
     is put on the stack.
   - If Corpse Augur dies at the same time as other creatures (board wipe), all of those
     creatures are already in their graveyards when the trigger is put on the stack; a target
     player's graveyard count at resolution includes them.

2. **Target: "target player's graveyard".**
   - A target player is chosen when the trigger is put on the stack. Any player in the game is
     legal, including the controller and any opponent; a player with an empty graveyard is
     still a legal target.
   - If the target player leaves the game before the trigger resolves, the trigger is removed
     from the stack and does nothing. If the target player is still in the game, the trigger
     resolves even if their graveyard is empty (X = 0).
   - The target player only supplies X; the controller (the player who controlled Corpse
     Augur) is the one who draws and loses life.

3. **X is computed at resolution, not at trigger time.**
   - X = the number of **creature cards** in the target player's graveyard when the ability
     resolves. Cards added or removed in response change X. Use the current graveyard and the
     current card characteristics; cards that are not creature cards (lands, instants,
     Vehicles, animated permanents that are not creature cards in the graveyard, tokens that
     no longer exist) do not count.
   - If X is 0, the ability still resolves: draw 0 cards and lose 0 life (no draw or life-loss
     events).
   - The Augur itself counts if the target is its controller, because it is in the graveyard
     when the trigger is put on the stack and still there at resolution (unless removed).

4. **"You draw X cards and you lose X life."**
   - These are two separate instructions that both use the same X, in the order written: draw
     X cards, then lose X life.
   - Drawing X cards is X individual draw events. Apply per-draw replacement effects; if the
     library runs out, the player loses the game. If the loss occurs, the later life loss is
     moot. Draw triggers are queued and go on the stack after the ability resolves.
   - Losing X life is life loss, not damage: damage prevention does not apply; "you can't lose
     life" and life-loss replacement/modification effects do. If the controller's life reaches
     0 or less, they lose after state-based actions. Losing 0 life is not a life-loss event.
   - Both effects are mandatory; there is no "may".

5. **Choices and edge cases.**
   - The only choice is the target player. Choose opponents with large creature graveyards
     only if the extra cards outweigh the life loss.
   - X can be large; targeting yourself can turn the Augur's own death into a big draw and a
     big life loss (it counts itself).
   - If the target player's graveyard has creature cards that are also other types, they count
     (they are creature cards).
   - If a card is a double-faced card, evaluate its creature-card status using the
     characteristics it has in the graveyard (normally the front face).
   - A copy of the ability (e.g., Strionic Resonator) copies the target and computes X
     independently at its own resolution; the copy resolves first if put on top.
   - If the ability is countered, no draw and no life loss.

### Human (H) requirements

- Put a dies trigger on the stack when Corpse Augur goes to the graveyard, prompt for a target
  player (all players legal), then compute X on resolution from that player's graveyard.
- Draw X with the shared draw engine (per-card, empty-library loss) and apply X life loss with
  the shared life-loss pipeline; queue triggers.
- Show the count and target clearly; handle a target player leaving the game.

### Bot (B) requirements

- Evaluate the best target player by counting creature cards in each graveyard at resolution
  time, accounting for its own life total and decking risk.
- Use the same count/X, draw and life-loss code as **H**; do not approximate X from the state
  at death time.
- Recognize that targeting itself counts Corpse Augur and any other creatures that died
  simultaneously.

### Shared primitives required

- Dies/leaves-the-battlefield trigger with last-known information and correct ordering after
  SBAs.
- Triggered ability targeting a player, with removal if the player leaves the game.
- Dynamic X computed on resolution from a graveyard census filtered by card type, shared with
  other "number of … cards in a graveyard" cards.
- Draw engine and life-loss pipeline used by both seats.

---

## 1065. The Secret Lair

- **scryfall_id:** `60522839-bcf5-4da9-bab5-ff436269c4a1`
- **Cost / CMC:** none / 0
- **Type line:** Legendary Land — Lair
- **Colors / identity:** colorless / colorless
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Scry
- **Rarity / set:** mythic / 2020 Heroes of the Realm (PH20 3)
- **Oracle text:**

> {T}: Add {C}.
> {T}, Say the secret word: Add one mana of any color. Scry 1. You gain 1 life.

### Abilities, triggers, statics and choices

1. **Land play and type.**
   - It is a land with no mana cost. It is played (not cast) as a land drop: a special action,
     once per turn, during the controller's main phase with an empty stack (or as otherwise
     permitted). It does not use the stack and cannot be countered; "enters the battlefield"
     triggers apply.
   - "Lair" is a land subtype with no intrinsic rules. It is not a basic land type, so it has
     no inherent mana ability; only the printed abilities produce mana.
   - It is **Legendary**. If a player controls two permanents named "The Secret Lair", that
     player chooses one and puts the other into their graveyard as a state-based action (the
     legend rule). This is not destruction; indestructible does not save it.
   - Color identity is colorless, so it can go in any deck.

2. **Ability 1: "{T}: Add {C}."**
   - This is a mana ability: it has no targets, could add mana when it resolves, and is not a
     loyalty ability, so it does not use the stack and cannot be responded to or countered. It
     resolves immediately.
   - Cost: tap this land. Effect: add one colorless mana `{C}` to the controller's mana pool.
     The mana pool empties at the end of the current step/phase as usual.
   - It can be activated whenever the player has priority or is asked to pay mana, including
     while casting a spell or activating another ability.

3. **Ability 2: "{T}, Say the secret word: Add one mana of any color. Scry 1. You gain 1
   life."**
   - **Costs:** tap this land **and** perform the special action "say the secret word". The
     "say the secret word" cost is outside the normal game actions defined by the
     Comprehensive Rules; the Oracle text does not define a particular word. The engine must
     model it as an explicit player declaration: the human types/utters a word in a required
     input; the bot supplies a word automatically. It is paid at activation. The app must log
     the declaration. If the app has a documented policy excluding non-tournament promo cards
     (this is a Heroes of the Realm card, not legal in sanctioned formats), that policy must
     be explicit; for 100% rules support the text below is the full burden.
   - **It is still a mana ability.** It has no targets and could add mana when it resolves,
     so it does not use the stack, cannot be responded to, and cannot be countered, even
     though it also scrys and gains life. It can be activated at mana-ability timing,
     including during the casting of another spell or the payment of a cost. The scry and life
     gain happen immediately as part of that resolution.
   - **Add one mana of any color.** The controller chooses one of white, blue, black, red or
     green at activation; that mana is added to the mana pool. "Any color" does not include
     colorless (`{C}`); the first ability is the colorless source.
   - **Scry 1.** Look at the top card of the controller's library (private), then put it back on
     top or on the bottom of the library. If the library is empty, nothing happens (no draw,
     no loss). Scry triggers ("whenever you scry") go on the stack after the ability resolves.
   - **You gain 1 life.** Life gain, not lifelink and not damage; life-gain replacement and
     "you can't gain life" effects apply. "Whenever you gain life" triggers go on the stack
     after resolution.
   - No targets, so hexproof/protection/ward are irrelevant and there is no legality issue. The
     ability is mandatory in its effects once activated (there is no optional part besides
     choosing the color).

4. **Only one activation per untap.** Both abilities cost `{T}`, so without an untap effect
   only one of them can be used per turn cycle. The choice between `{C}` and colored mana is a
   real decision; the colored ability also scrys 1 and gains 1 life.

5. **Edge cases.**
   - The land can be played and tapped for mana the turn it enters (lands have no summoning
     sickness).
   - If the land is somehow tapped before activation, neither ability can be paid.
   - A replacement effect on mana production (e.g., "if you would add mana, add that much plus
     one") applies to both abilities.
   - If life gain is prevented, the mana and scry still happen.
   - If the scry is replaced or the library is empty, the rest still happens.
   - Because ability 2 is a mana ability, an opponent cannot respond to it; but the scry/life
     triggers it causes still use the stack afterward.
   - The legend rule can remove one copy without any player getting priority in between.

### Human (H) requirements

- Allow the land to be played as a land drop and tapped for `{C}` or for one colored mana,
  with a required "say the secret word" input for the second ability (any non-empty word; log
  it).
- Resolve the second ability as a stack-free mana ability: choose a color, add the mana, run a
  private scry 1 (top or bottom), gain 1 life, and queue scry/life triggers.
- Enforce the tap cost, the legend rule, and mana-ability timing (usable while paying costs).
- If the app excludes non-legal promos, hide the card with an explicit policy rather than
  approximating it.

### Bot (B) requirements

- Treat the land as a mana source; choose `{C}` vs colored mana based on its mana needs, and
  use the colored mode when the scry/life is worth more.
- Satisfy the "say the secret word" cost automatically (the bot is allowed to say a word);
  never require human input for the bot seat.
- Use the same mana-ability, scry and life-gain resolvers as **H**.

### Shared primitives required

- Land play as a special action (not a cast) and a mana-ability resolver that bypasses the
  stack, with colored/colorless choice.
- A special-action cost ("say the secret word") with an explicit human declaration and a bot
  default; a policy flag for non-tournament promo cards.
- Scry 1 resolver (top/bottom choice), life-gain pipeline, and post-resolution trigger queue.
- Legend-rule state-based action.

---

## 1066. Wave Goodbye

- **scryfall_id:** `8fb141d9-addd-47ad-bfc1-b5b376d4c950`
- **Cost / CMC:** `{2}{U}{U}` / 4
- **Type line:** Sorcery
- **Colors / identity:** blue / `U`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** —
- **Rarity / set:** rare / Teenage Mutant Ninja Turtles Eternal (TMC 46)
- **Oracle text:**

> Return each creature without a +1/+1 counter on it to its owner's hand.

### Abilities, triggers, statics and choices

1. **Sorcery timing.** It can be cast only during its controller's main phase with an empty
   stack (unless an effect grants flash). It can be copied; a copy resolves the same way.

2. **No targets; a global, simultaneous effect.**
   - The spell does not target, so hexproof, shroud, protection, ward and "can't be targeted"
     are irrelevant. Protection from blue does not stop it: protection prevents targeting and
     damage, neither of which is involved.
   - At resolution, evaluate every creature on every battlefield (all players, including the
     caster) and return each one that does **not** have a +1/+1 counter on it to its owner's
     hand, simultaneously.
   - "Without a +1/+1 counter on it" is checked exactly: a creature with one or more +1/+1
     counters is unaffected, regardless of any other counters. A creature with only -1/-1,
     shield, lore, flying or other counters is affected. +1/+1 and -1/-1 counters do not cancel
     for this check; a creature with both still has a +1/+1 counter and survives.
   - The check is made at resolution, not at cast. Adding a +1/+1 counter in response saves a
     creature; removing one causes it to be returned. Creatures that enter before resolution
     are evaluated; creatures that leave before resolution are not.
   - A permanent that is not a creature at resolution (an uncrewed Vehicle, an unanimated land,
     a noncreature artifact) is unaffected. A permanent that is a creature at resolution is
     affected even if its creature type is temporary.

3. **Return to owner, not controller.**
   - Each affected creature's **card** goes to its owner's hand, even if it is controlled by a
     different player (e.g., a stolen creature).
   - Tokens are not cards: a token without a +1/+1 counter is "returned to hand" but cannot
     exist in a hand, so it ceases to exist as a state-based action. It still left the
     battlefield; this is not "dies" (it did not go to a graveyard), so dies triggers do not
     fire, but "leaves the battlefield" triggers do.
   - Auras attached to returned creatures are put into their owners' graveyards as state-based
     actions (they are attached to an illegal object). Equipment becomes unattached and stays on
     the battlefield.

4. **Triggers and ordering.**
   - All returns happen simultaneously. "When a creature leaves the battlefield" / "when a
     creature is returned to hand" triggers are put on the stack after resolution in APNAP
     order, controlled by the appropriate players.
   - The spell itself is put into its owner's graveyard after resolution (it does not exile
     itself).

5. **Edge cases.**
   - Empty board or every creature has a +1/+1 counter: the spell resolves and does nothing; it
     is still cast and counted for storm/magecraft-style effects.
   - A creature with a +1/+1 counter that is also a token survives; a token without one ceases
     to exist.
   - Phased-out creatures are not on the battlefield and are unaffected.
   - Face-down creatures are creatures; counters on them count normally, and the card returns
     to hand (revealed to its owner as a card).
   - If a creature is both a creature and a planeswalker, the return applies to the permanent
     as a whole (it is a creature without a +1/+1 counter → returned to hand).
   - If an effect prevents a creature from being returned to its owner's hand, that creature
     stays; apply the replacement.
   - Indestructible does not matter; "destroy" is not involved.
   - Multiple copies resolve separately; after the first, survivors still have their +1/+1
     counters, so the second usually does nothing new.

### Human (H) requirements

- Cast at sorcery timing, then show every creature on all battlefields that has no +1/+1
  counter and return them simultaneously to owners' hands.
- Use the typed counter store to test +1/+1 specifically; do not treat the single scalar
  counter as "+1/+1".
- Handle tokens ceasing to exist, Auras/Equipment detachment, owner-vs-controller, and
  leaves-the-battlefield triggers.

### Bot (B) requirements

- Evaluate the mass bounce against both boards; use the same +1/+1 counter test and owner
  return as **H**.
- Account for its own creatures being bounced, and for tokens disappearing.
- Do not implement it as "bounce opponents' creatures only" or "destroy".

### Shared primitives required

- Global (non-targeted) mass-zone-change effect with simultaneous processing.
- Typed counter store and a specific "+1/+1 counter present" predicate, independent of P/T.
- Owner-vs-controller tracking for return-to-hand, token-ceases-to-exist handling, and
  Aura/Equipment attachment cleanup.
- Batch leaves-the-battlefield trigger queue.

---

## 1067. Aetherstorm Roc

- **scryfall_id:** `79fb7541-7a27-40a5-aabd-fce26df03485`
- **Cost / CMC:** `{2}{W}{W}` / 4
- **Type line:** Creature — Bird
- **Colors / identity:** white / `W`
- **Power / toughness / loyalty:** 3 / 3 / —
- **Keywords (catalog):** Flying
- **Rarity / set:** rare / Kaladesh (KLD 3)
- **Oracle text:**

> Flying
> Whenever this creature or another creature you control enters, you get {E} (an energy counter).
> Whenever this creature attacks, you may pay {E}{E}. If you do, put a +1/+1 counter on it and tap up to one target creature defending player controls.

### Abilities, triggers, statics and choices

1. **Flying (keyword).** Enforced evasion: can be blocked only by flying/reach and can block
   flyers. Use the shared combat engine, not a display tag.

2. **First trigger: "Whenever this creature or another creature you control enters, you get
   {E}."**
   - Trigger event: Aetherstorm Roc enters the battlefield, or any other creature enters the
     battlefield under its controller's control. It triggers on the Roc itself entering.
   - It does not trigger for a creature entering under another player's control. It does
     trigger for a creature entering under this player's control even if that creature is
     owned by another player.
   - The permanent must be a creature as it enters. A permanent that enters as a noncreature
     and later becomes a creature does not trigger; one that enters as a creature triggers even
     if it stops being a creature later.
   - One trigger per entering creature. If several creatures enter simultaneously, one trigger
     per creature (e.g., two creatures → two triggers → two energy). The controller orders the
     simultaneous triggers.
   - The trigger has no target. On resolution, its controller gets one energy counter. If the
     Roc has left the battlefield by then, the trigger still resolves (the effect is not tied to
     the source).
   - Energy counters are a per-player resource: they persist across steps, phases, turns and
     for the rest of the game, have no maximum, and are spent only on `{E}` costs. They are not
     mana and are never in a mana pool.

3. **Second trigger: "Whenever this creature attacks, you may pay {E}{E}. If you do, put a
   +1/+1 counter on it and tap up to one target creature defending player controls."**
   - Trigger event: Aetherstorm Roc is **declared as an attacker** during the declare attackers
     step. It goes on the stack after attackers are declared. A creature put onto the
     battlefield already attacking was not declared as an attacker and does not trigger this.
   - "Defending player" is the player the Roc is attacking, or the controller/protector of the
     planeswalker/battle it is attacking. It is fixed for that attack.
   - The ability has a target: "up to one target creature defending player controls". The
     target (zero or one) is chosen when the trigger is put on the stack. Zero is legal; one
     must be a creature controlled by the defending player at that time.
   - Ward: the Roc's controller is an opponent of the defending player, so ward triggers on the
     chosen target. If the ward cost is not paid, the trigger is countered and no energy
     payment or effect happens. Hexproof/shroud/protection from white also restrict targeting.
   - The optional payment is decided when the trigger **resolves**: the controller may remove
     two energy counters from their own energy total. If they have fewer than two, they cannot
     pay. If they decline, nothing happens (the chosen target is not tapped).
   - If the payment is made: put a +1/+1 counter on Aetherstorm Roc and tap the chosen target
     (if one was chosen and is still legal). Tapping an already-tapped creature is harmless.
   - **All-targets-illegal rule:** if a target was chosen and it is illegal at resolution (it
     left, changed controller, gained protection/hexproof/shroud, etc.), then all of the
     ability's targets are illegal and the ability does **not resolve at all** (608.2b). In that
     case the controller never gets to pay, and no counter is placed. If zero targets were
     chosen, the ability resolves normally and the payment can still produce the counter.
   - If the Roc has left the battlefield but the ability resolves with a legal target (or zero
     targets), the payment still happens and the target is tapped; "put a +1/+1 counter on it"
     does nothing because the Roc is no longer a permanent.
   - If the Roc is removed from combat after being declared, the trigger still resolves; the
     defending player remains the one it attacked.
   - Multiple Rocs each trigger and each may pay separately.
   - The counter is a +1/+1 counter; it can be removed later and is not a keyword grant.

4. **Interaction and edge cases.**
   - The first trigger can bank energy for later attack triggers; the second spends it.
   - If the Roc enters and another creature enters at the same time, it gets multiple energy.
   - Energy gain/spend must use the same per-player store for H and B; gaining energy is an
     effect, not a triggered ability of the Roc.
   - If the defending player has no creatures, the attack trigger can be put on the stack with
     zero targets and the controller may still pay for the +1/+1 counter.
   - If the chosen target is a creature with ward, the ward payment is separate from `{E}{E}`;
     declining ward counters the trigger entirely.
   - A target with protection from white cannot be chosen (the Roc is white and its ability is
     white).
   - If the player pays and the target is legal, both effects happen; the tap can remove a
     potential blocker before the declare blockers step.

### Human (H) requirements

- Enforce flying.
- Fire the enters trigger for the Roc and every other creature the player controls, one per
  entering creature, and add energy; show the energy total.
- On attack, put the trigger on the stack, offer zero or one legal defending-player creature
  target, run ward, and on resolution ask whether to pay two energy; apply the counter and tap
  exactly as the rules require, including the all-targets-illegal fizzle.
- Never let the player pay energy they do not have.

### Bot (B) requirements

- Track and spend energy on the same per-player store as **H**.
- Fire the enters trigger for every creature it controls and accumulate energy.
- On attack, choose a target (or none) and decide whether paying two energy is worth the
  +1/+1 counter plus tap; use the same ward, target-legality and fizzle logic.
- Do not hardcode a fixed damage/removal effect; use the shared resolver.

### Shared primitives required

- Per-player **energy counters** (`{E}` get/spend), persistent, with no mana-pool interaction,
  shared by both seats (prior audits mark `ENERGY_COUNTERS` as MISSING).
- Enter-the-battlefield trigger keyed to "this or another creature you control", one per
  entering creature, with simultaneous ordering.
- Attack trigger with an optional energy payment, "up to one target" defending-player
  creature filtering, ward integration, and the 608.2b all-targets-illegal rule.
- Typed +1/+1 counter placement and a tap effect.
- Flying enforcement.

---

## 1068. Summon: Magus Sisters

- **scryfall_id:** `76a8cae7-e6ea-45eb-be8d-0e6a29b98aa6`
- **Cost / CMC:** `{4}{G}` / 5
- **Type line:** Enchantment Creature — Saga Faerie
- **Colors / identity:** green / `G`
- **Power / toughness / loyalty:** 5 / 5 / —
- **Keywords (catalog):** Combine Powers!, Haste, Fight, Defense! (the catalog picked up the
  three mode labels as keywords; only **Haste** is a real keyword here — "Fight" is a keyword
  action and "Combine Powers!"/"Defense!" are the mode names)
- **Rarity / set:** rare / Final Fantasy Commander (FIC 71)
- **Oracle text:**

> (As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)
> I, II, III — Choose one at random —
> • Combine Powers! — Put three +1/+1 counters on target creature.
> • Defense! — Put a shield counter on target creature. You gain 3 life.
> • Fight! — This creature fights up to one target creature an opponent controls.
> Haste

### Abilities, triggers, statics and choices

1. **Type and characteristics.**
   - It is both an **Enchantment** and a **Creature** and a **Saga**. It is a 5/5 green Faerie
     with Haste, so it can attack and block immediately, is affected by both enchantment and
     creature removal, and is subject to the Saga rules.
   - It is not a token. A token copy is a Saga creature token and follows the same rules;
     when it would leave the battlefield it ceases to exist instead.

2. **Lore counters and chapters (Saga rules, CR 714).**
   - "As this Saga enters … add a lore counter" is a static/replacement-style instruction
     applied as the permanent enters; it is not a triggered ability and cannot be responded
     to. The Saga enters with one lore counter, which then triggers chapter I.
   - "After your draw step, add a lore counter" is the Saga turn-based action: at the beginning
     of its controller's precombat main phase, that player adds a lore counter to each Saga
     they control; chapter abilities trigger. It is not a triggered ability and does not use the
     stack. It happens only on that controller's turns, not on opponents' turns.
   - **Chapter triggers:** when one or more lore counters are added, a chapter N ability triggers
     if the number of lore counters on the Saga was less than N and became at least N. Normal
     progression: chapter I on entry; chapter II at the beginning of a later precombat main
     phase (normally the controller's next turn if the Saga entered during a main phase,
     because that phase's beginning has already passed); chapter III on the following one. A
     Saga that enters before the beginning of a precombat main phase can get the next counter
     in the same turn. If multiple counters are added at once (e.g., a proliferate effect), each
     chapter up to the new count triggers (e.g., 1→3 triggers II and III). No chapter triggers
     for IV+ (there are only I–III).
   - If several chapters trigger at once, the Saga's controller chooses the order they are put
     on the stack; they resolve last-in-first-out.
   - **Sacrifice after III:** once the final chapter ability (III) has resolved and left the
     stack, if the Saga still has three or more lore counters it is **sacrificed** as a
     state-based action. This is a sacrifice, not destruction: it triggers dies/leaves-the-
     battlefield/sacrifice triggers, indestructible does not prevent it, and a shield counter
     does **not** prevent it. If the Saga has left the battlefield first, no sacrifice. If lore
     counters were removed below three before the final chapter ability left the stack, it is
     not sacrificed and remains a Saga with whatever counters it has. If chapter III is
     countered, it left the stack, so the sacrifice still happens.
   - A Saga that is also a creature can be destroyed/exiled by creature or enchantment removal;
     if it leaves before the final chapter, no sacrifice is needed.

3. **Chapter abilities: "Choose one at random".**
   - Each of the three chapter abilities is a separate triggered ability with three modes, and
     the mode is chosen **uniformly at random** — the player does not choose, and the result is
     public/logged. This is not a decision for H or B.
   - The random mode is determined as the chapter ability is put on the stack (analogous to
     choosing a mode when casting/activating); targets for that mode are then chosen. Because
     the Saga itself is a creature, "target creature" modes always have at least one legal
     target, and "Fight!" is "up to one", so every random result is always a legal ability —
     there is no "no legal targets → can't put on stack" case in normal play.
   - If the chapter ability is copied, the copy keeps the chosen mode and targets; it does not
     re-roll. If the chapter triggers again (extra lore counters, blink, etc.), a new random
     choice is made.
   - The ability's controller is the player who controlled the Saga when the chapter trigger
     triggered. If control changes before resolution, the trigger keeps its controller. "You
     gain 3 life" in Defense! goes to that controller. If the Saga leaves the battlefield after
     triggering, the chapter ability still resolves (with its targets rechecked).

4. **Mode A — Combine Powers!: "Put three +1/+1 counters on target creature."**
   - One target: any creature on any battlefield, including Summon: Magus Sisters itself and
     opponents' creatures. Chosen when the ability is put on the stack.
   - On resolution, put three +1/+1 counters simultaneously on that creature. Apply counter
     replacements/modifiers, and the usual P/T layers. If the target is illegal at resolution
     (left, gained protection/shroud/hexproof from the source, etc.), the ability does not
     resolve (its only target is illegal) — no counters.
   - The three counters are three separate counters (one creature may have any number).
   - Because the mode is random, the player cannot aim this at a specific creature by choice.

5. **Mode B — Defense!: "Put a shield counter on target creature. You gain 3 life."**
   - One target: any creature. On resolution, put one **shield counter** on it, then the
     ability's controller gains 3 life (in that order; both in one resolution).
   - Shield counter (a counter type, not +1/+1): if the permanent with a shield counter would
     be dealt damage or destroyed, remove a shield counter from it instead (a replacement
     effect). One shield counter is consumed per damage/destruction event; it does not prevent
     sacrifice, exile, -X/-X to 0 toughness, the legend rule, or "return to hand". Multiple
     shield counters absorb multiple events. Simultaneous damage from multiple sources is one
     damage event, so one shield counter replaces the whole event; the engine must centralize
     this rather than consuming one counter per source.
   - If the target is illegal at resolution, the ability does not resolve (the controller does
     not gain 3 life) because its only target is illegal.
   - Shield counters are distinct from +1/+1 for Wave Goodbye-style checks and for this Saga's
     own sacrifice.
   - If life gain is prevented/replaced, the shield counter is still placed.

6. **Mode C — Fight!: "This creature fights up to one target creature an opponent controls."**
   - Zero or one target: a creature controlled by an opponent of the Saga's controller, chosen
     when the ability is put on the stack. "Up to one" allows zero.
   - On resolution, if a target was chosen and both creatures are still on the battlefield,
     they fight: each deals damage equal to its power to the other simultaneously. This is not
     combat damage. Deathtouch, lifelink, infect and damage prevention/replacement apply;
     "this creature" is Summon: Magus Sisters (power 5, modified by counters/effects). If the
     Saga has left the battlefield, it cannot deal or receive fight damage; if the target left,
     nothing fights. If one creature has protection from the other, that source's damage is
     prevented while the other direction still happens.
   - Fight damage triggers "deals damage" and "deals combat damage" is **not** satisfied (it is
     not combat damage), so combat-damage triggers do not fire.
   - If the only chosen target is illegal at resolution, the ability does not resolve at all
     (608.2b), so no fight damage happens. With zero targets chosen, the ability resolves and
     does nothing (fight with no opponent creature).
   - The mode is random, so the player cannot choose to fight only when favorable.

7. **Haste.** The Saga is unaffected by summoning sickness: it can attack and use any {T}
   ability (it has none) on the turn it enters. It can be declared as an attacker/blocker.

8. **Other edge cases.**
   - Blinking the Saga (exile then return) creates a new object with zero lore counters, adds
     one on entry, and chapter I triggers again.
   - If the Saga is sacrificed after III, it is gone; its own chapter III Fight! may have
     already resolved (the chapter ability resolves before the sacrifice check).
   - If an effect adds lore counters beyond III, no additional chapter triggers; the sacrifice
     check uses ≥3.
   - If the Saga is a token copy, its chapter III still resolves; then the Saga is sacrificed
     (if still present) and/or the token ceases to exist when it leaves the battlefield.
   - If a chapter ability's target becomes illegal, that chapter fizzles (all targets illegal);
     the Saga's other chapters and the sacrifice still proceed.
   - If the controller changes, the new controller adds lore counters on their turn and
     controls the resulting chapter triggers; earlier triggers keep their original controller.
   - The catalog's "Combine Powers!", "Fight", "Defense!" keyword strings must not drive keyword
     behavior; only Haste is a keyword.

### Human (H) requirements

- Track lore counters as a distinct counter type; add one on entry; at the beginning of the
  precombat main phase add one; trigger chapters I–III with correct multi-counter behavior;
  order simultaneous chapter triggers; sacrifice after III as a state-based action.
- For each chapter, roll the mode uniformly at random, display/log it, then prompt for the
  mode's target (mandatory for A/B, zero-or-one for C), and resolve with the shared counter,
  shield, life, and fight code.
- Enforce Haste, the shield-vs-sacrifice distinction, and the all-targets-illegal fizzle.

### Bot (B) requirements

- Use the same Saga engine and the same random-mode generator (uniform, seeded/logged) as
  **H**; the bot does not get to pick a favorable mode.
- Choose targets for the randomly selected mode exactly as a human would (best creature for
  +1/+1, shield decision, fight target), using the shared resolvers.
- Track lore counters, Haste, and the sacrifice-after-III state; do not approximate the Saga as
  a vanilla creature.

### Shared primitives required

- **SAGA_ENGINE**: lore counters as a typed counter, "as it enters" first counter, precombat-
  main turn-based counter addition, chapter triggers with multi-counter jumps, chapter trigger
  ordering, and sacrifice-after-final-chapter SBA (prior audits mark this MISSING).
- Typed counter store that can hold lore, +1/+1 and shield counters simultaneously.
- **Shield counters**: replacement effect for damage/destruction, distinct from +1/+1, not
  stopping sacrifice/exile/-X/-X.
- A uniform random modal resolver for triggered abilities (reusable by H and B, logged; the
  prior random-mode primitive was for spells).
- Fight resolver (power-based, simultaneous, non-combat damage, deathtouch/lifelink/
  prevention) and a life-gain pipeline.
- The 608.2b all-targets-illegal fizzle and typed-counter placement.

---

## 1069. Genesis Ultimatum

- **scryfall_id:** `556dfe7a-43e8-4801-ad79-89ab2148eca6`
- **Cost / CMC:** `{G}{G}{U}{U}{U}{R}{R}` / 7
- **Type line:** Sorcery
- **Colors / identity:** green, blue, red / `G,R,U`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** —
- **Rarity / set:** rare / Ikoria: Lair of Behemoths (IKO 189)
- **Oracle text:**

> Look at the top five cards of your library. Put any number of permanent cards from among them onto the battlefield and the rest into your hand. Exile Genesis Ultimatum.

### Abilities, triggers, statics and choices

1. **Casting.** Ordinary sorcery: its controller's main phase with an empty stack (unless an
   effect grants flash). It has no targets, so it can be cast with any board. It can be copied;
   a copy repeats the whole effect.

2. **Look at the top five (private).**
   - The controller looks at the top five cards of their library. "Look at" is private: only
     that player sees them. The opponent must not be shown the cards; a card becomes known only
     when it is put onto the battlefield (or otherwise revealed).
   - If the library has fewer than five cards, look at all of them. If it has zero, there is
     nothing to look at and the rest of the instruction does nothing (no draw, no loss).
   - The looked-at cards are removed from the top; the new top of the library is the card below
     them.

3. **Partition: any number of permanent cards → battlefield; the rest → hand.**
   - A card is a permanent card if it has at least one permanent type (artifact, battle,
     creature, enchantment, land, planeswalker) in the zone it is in (the library). Instants
     and sorceries (and nonpermanent card types generally) are never permanent cards.
   - The controller chooses **any number** of the permanent cards among the looked-at cards
     (zero through all of them) and puts them onto the battlefield **simultaneously**, under
     their control (the player who puts them is the spell's controller). Lands may be put onto
     the battlefield this way; this is not a land play, so it ignores the one-land-per-turn
     limit and does not trigger "when you play a land" (landfall triggers on entering do fire).
   - The chosen permanents are **not cast**: no cast triggers, not "spells". They enter
     untapped unless their own rules say otherwise, with their "as this enters" choices and
     entering replacements (e.g., planeswalkers enter with loyalty counters; "enters with a
     counter" effects apply). Enter-the-battlefield triggers fire after the spell finishes
     resolving, in APNAP order; all chosen permanents enter simultaneously, so they see each
     other enter.
   - **All remaining looked-at cards go to the controller's hand**: every nonpermanent card and
     every permanent card not chosen for the battlefield. The hand move is not a draw, so no
     draw triggers or empty-library loss.
   - Choices are made during resolution; the controller must put all looked-at cards somewhere
     (battlefield or hand), and "any number" is the only real choice.

4. **Entering complications.**
   - **Auras:** if an Aura card is chosen, its controller must choose a legal object/player for
     it to enchant as it enters (CR 303.4g). If no legal choice exists, it cannot enter; it
     remains in its current zone (the library) and, being among the cards not put onto the
     battlefield, must be routed to hand with the rest. The engine must surface the enchant
     choice rather than putting an unattached Aura onto the battlefield.
   - **Battles:** a Battle entering requires a protector (an opponent) chosen as it enters; with
     an opponent available, choose one. If no opponent exists (not a normal game), it cannot
     enter and goes to hand.
   - **Legend/world/unique:** if two legendary permanents with the same name (or a World
     enchantment, etc.) are put onto the battlefield simultaneously, the appropriate
     state-based actions apply after entry; the controller chooses which to keep for the legend
     rule.
   - A permanent card that is also a land entering this way does not count as a land play for
     the turn.

5. **"Exile Genesis Ultimatum."**
   - After the rest of the effect resolves, the spell exiles **itself** from the stack instead
     of being put into its owner's graveyard. This is part of its resolution.
   - If the spell is countered or otherwise does not resolve, it is not exiled by this
     instruction; it goes wherever the counter/effect sends it (normally the graveyard).
   - A copy of the spell is not a card; it ceases to exist, and the "exile" instruction is a
     no-op for the copy. If the spell was cast from a zone (e.g., flashback) and resolves, the
     self-exile still applies.
   - Replacement effects that alter where a resolving spell goes apply as usual.

6. **Edge cases.**
   - Library has 0–4 cards: look at what exists; choose permanents; the rest go to hand.
   - All five are nonpermanent cards: choose zero permanents, all five go to hand.
   - All five are permanents and all are chosen: all enter, hand gets nothing.
   - A permanent chosen but unable to enter (Aura with no target, Battle with no protector):
     leave it out of the battlefield and put it into hand with the rest.
   - Cards that enter with "you may pay" choices prompt during resolution; payments happen
     during the spell's resolution and cannot be deferred.
   - Enter triggers from the new permanents, including each other's, use the stack after the
     spell resolves; they are not part of the spell.
   - If the controller's library is shuffled or a replacement moves cards during resolution,
     apply replacements consistently; the looked-at set is fixed at the moment of looking.
   - The spell is exiled, so it cannot be re-bought from the graveyard by ordinary recursion.
   - If an effect prevents a card from entering the battlefield, apply the replacement; the
     card goes to hand if it remains in the looked-at set.
   - The spell's color identity for deck construction is `G,R,U`; its colors for effects are
     green, blue and red.

### Human (H) requirements

- Cast at sorcery timing; show the top five privately to the caster only.
- Let the caster choose any subset of permanent cards for the battlefield and route all others
  to hand; show the partition before confirming.
- Put the chosen permanents onto the battlefield simultaneously, resolve entering choices
  (Aura enchant target, Battle protector, legend/world SBAs, entering replacements) and then
  queue ETB triggers.
- Exile the spell instead of putting it into the graveyard; handle a countered spell and copies
  correctly.
- Never reveal the looked-at cards to the opponent.

### Bot (B) requirements

- Use the same private look and the same "permanent card" predicate; the bot may not see the
  opponent's library and the human may not see the bot's.
- Choose the subset of permanents to put onto the battlefield optimally (lands, ramp, threats,
  answers), with all others to hand; use the same entering-choice resolver as **H**.
- Do not implement it as "reveal top five and put all permanents into play" or "draw five".
- Exile the spell and handle counters/copies with the shared resolver.

### Shared primitives required

- Private top-N look with a permanent-card filter and an any-subset partition (battlefield vs
  hand), including partial libraries.
- Simultaneous "put onto the battlefield" batch with entering choices (Aura enchant target,
  Battle protector, as-enters replacements), legend/world SBAs, and ETB trigger queue.
- "Put onto the battlefield" semantics distinct from casting and from land plays.
- Self-exile-on-resolution replacement for the resolving spell, with counter/copy handling.
- Hidden-information boundary shared by both seats.

---

---

## 1070. MJ, Rising Star

- **scryfall_id:** `55428059-6222-470b-8d01-d398d763ffdb`
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Legendary Creature — Human Performer
- **Colors / identity:** white / `W`
- **Power / toughness / loyalty:** 2 / 3 / —
- **Keywords (catalog):** Vigilance
- **Rarity / set:** uncommon / Marvel Super Heroes Commander (MSC 773)
- **Oracle text:**

> Vigilance (Attacking doesn't cause this creature to tap.)
> Whenever you gain life, put a +1/+1 counter on MJ.

### Abilities, triggers, statics and choices

1. **Vigilance (keyword).**
   - MJ does not tap when it is declared as an attacker. It remains untapped while attacking,
     so it can still use a {T} ability after attacking (it has none) and it is untapped for its
     controller's next turn.
   - Vigilance does not let it block while it is attacking (a creature cannot both attack and
     block in the same combat), does not remove summoning sickness (it still cannot attack on
     the turn it enters unless haste), and does not prevent other effects from tapping it.
   - If MJ loses vigilance, attacking taps it as normal.

2. **Triggered ability: "Whenever you gain life, put a +1/+1 counter on MJ."**
   - Trigger event: MJ's controller gains life. It triggers once per life-gain event, not once
     per point. "You gain 3 life" is one event → one trigger. Two separate "gain 1 life"
     instructions → two events → two triggers.
   - "You" is the controller of MJ at the time of the life gain. If control changes, subsequent
     life gain triggers for the new controller; a trigger already on the stack keeps its
     controller.
   - Each source that causes life gain is a separate event: if two creatures with lifelink deal
     combat damage simultaneously, that is two life-gain events (one per source), so two
     triggers. A single source gaining N life is one event.
   - Life gain that is fully prevented or replaced with no gain (e.g., "you can't gain life",
     or "instead you gain 0 life") is not a life-gain event and does not trigger. A replacement
     that changes the amount but still gains at least 1 life is a life-gain event and triggers
     once. If a replacement turns the gain into life loss, no trigger.
   - Gaining 0 life is not a life-gain event and does not trigger.
   - The trigger has no targets and is mandatory. It goes on the stack after the life-gain
     event finishes resolving. On resolution, put one +1/+1 counter on MJ.
   - If MJ has left the battlefield by the time the trigger resolves, no counter is placed (the
     trigger still resolves but cannot find the permanent). If MJ is no longer a creature but is
     still on the battlefield, it can still receive the +1/+1 counter (it is a permanent; the
     counter is placed).
   - Multiple simultaneous life-gain events produce multiple triggers; the controller orders
     them.
   - Multiple permanents named MJ (e.g., a token copy despite the legend rule, or before the
     legend rule applies) each trigger on the same life gain; each places a counter on itself.
   - If the trigger is countered, no counter.

3. **Legendary.** The legend rule applies: if a player controls two permanents named
   "MJ, Rising Star", that player chooses one and puts the other into their graveyard as a
   state-based action.

4. **Characteristics and combat.** 2/3 white Human Performer. It can attack (without tapping)
   and block normally; the +1/+1 counters raise its power and toughness in the P/T layer and are
   removed normally. It has no other abilities.

5. **Edge cases.**
   - MJ entering after a life gain does not retroactively trigger.
   - MJ leaving and returning is a new object; triggers only while it is on the battlefield.
   - Lifelink granted to MJ (or to another creature its controller controls) causes life gain
     and therefore triggers; each lifelink source is its own event.
   - Life gain from an opponent's effect still triggers (the controller gains life).
   - If the life gain happens during a spell's resolution, the trigger waits until that
     resolution completes.
   - If a life-gain event is replaced by "gain that much life plus 1", it is still one event and
     one trigger.
   - If the +1/+1 counter is placed while MJ is also affected by -1/-1 counters or P/T effects,
     use the normal layer/counter rules.

### Human (H) requirements

- Enforce vigilance: attacking does not tap MJ; still enforce summoning sickness and the
  attack/block rules.
- Detect every life-gain event for the controller (amount > 0, not prevented/replaced to zero),
  trigger once per event (per source for lifelink), and put a +1/+1 counter on MJ with the
  shared counter/P-T code.
- Handle MJ leaving before resolution, multiple instances, and the legend rule.

### Bot (B) requirements

- Use the same vigilance enforcement and the same life-gain event detector as **H**.
- Fire the trigger for its own life gain, one per event/source, and place the +1/+1 counter; do
  not hardcode a fixed buff.
- Track the legend rule and MJ's current P/T after counters.

### Shared primitives required

- Vigilance enforcement (attack without tapping) in the shared combat declaration code.
- A life-gain event pipeline that distinguishes "gained N > 0" from 0/prevented/replaced-to-
  nothing and reports per-source lifelink events.
- A life-gain trigger with +1/+1 counter placement and P/T layers.
- Legend-rule SBA (shared with 1061 and 1065).

---

## Cross-slice primitive summary (missing or partial, required by both seats)

Grouped by capability; each item must be one shared implementation used by **H** and **B**.

1. **Typed counter store.** Separate lore, +1/+1, -1/-1, shield and other counters per
   permanent; the current single scalar `counters` cannot express 1068's lore + shield + +1/+1
   simultaneously, 1066's "+1/+1 only" test, 1067's +1/+1 counter or 1070's +1/+1 trigger.
   Needed by 1066, 1067, 1068 and 1070.
2. **SAGA_ENGINE.** Lore counters, first counter on entry, precombat-main turn-based addition,
   chapter triggers (including multi-counter jumps and simultaneous ordering), sacrifice after
   the final chapter as an SBA (not destruction). Missing everywhere; 1068 requires it.
3. **Shield counters.** Replacement effect for damage/destruction, one per event, distinct
   from +1/+1, not stopping sacrifice/exile/-X/-X. Missing; 1068 requires it.
4. **Energy counters.** Per-player persistent `{E}` store, get/spend, shared by both seats.
   Missing; 1067 requires it.
5. **Random mode resolver.** Uniform, public/logged random mode selection for modal spells and
   triggered abilities, with copies retaining the chosen mode. Partially specified by prior
   audits (spell-only); 1068 needs it for triggered chapter abilities.
6. **Trigger engine actually wired to the turn structure.** Upkeep triggers (1062), dies
   triggers with LKI (1064), creature-enters triggers (1067), attack triggers (1067), cast
   triggers (1061), and life-gain triggers (1070). `cardRules/trigger-stack.ts` exists but is
   not wired; `parsePhaseTriggers` is display-only.
7. **Combat restriction layer.** Attack restrictions per defending player and block
   restrictions per attacking creature, checked at declaration, with source/controller
   tracking; vigilance (1070) and flying enforcement. 1061 requires both static parts, not a
   heuristic.
8. **Targeting engine.** Target-player selection (1064), "up to one" targeting with
   defending-player filtering (1067), "target creature" / "opponent controls" (1068), and
   608.2b all-targets-illegal fizzle. `getTargetingSpec` is far too narrow.
9. **Graveyard census.** Count the creature cards in a chosen player's graveyard at
   resolution using current card characteristics (1064). No graveyard recursion is required by
   the corrected slice.
10. **Draw / discard / life pipeline.** Per-card draw replacements and empty-library loss
    (1063, 1064), mandatory discard with madness/replacements (1063), life gain and life loss
    (1064, 1065, 1068, 1070). The current `parseCardEffects` tagger is zone-blind.
11. **Surveil / scry resolvers.** Private look, any-number-to-graveyard, arbitrary top order for
    surveil 2 (1062); top/bottom for scry 1 (1065). Prior audits mark these partial.
12. **Top-N private look and partition.** Look at top N, select any subset of a filtered class
    for the battlefield, rest to hand, partial libraries (1069). Prior audits mark `LOOK_TOP_N`
    missing.
13. **Mana abilities and special actions.** Stack-free mana abilities (1065), any-color and
    colorless choice, and a special-action cost ("say the secret word") with a human input and
    a bot default. The existing mana modules cover only filtered mana.
14. **Mass non-targeted zone changes.** Simultaneous return-to-owner's-hand with token ceasing,
    Aura/Equipment cleanup, and batch leave triggers (1066).
15. **Legend and world rules.** Legend-rule SBA for Storm (1061) and The Secret Lair (1065),
    plus world/unique handling for 1069's simultaneous entries.
16. **Self-exile on resolution.** Resolving spell exiles itself instead of going to the
    graveyard, with counter and copy handling (1069).
17. **Hidden-information boundary.** Both seats must use the same private-look/surveil/top-N
    model; the bot must never see the human's hidden cards and vice versa (1062, 1065, 1069).
