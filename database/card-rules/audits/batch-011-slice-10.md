# Batch 011 — slice 10 audit (data rows 1091–1100)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human tabletop seat
(**H**) and the bot seat (**B**). An audit is not an implementation and must never be
counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1091–1100 excluding
  the header (batch 11, slice 10; CSV lines 1092–1101). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 11` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a scratchpad script. Name, mana cost, CMC, type line, Oracle text,
  colors, color identity, P/T, rarity, set, collector number and keywords were read from
  that table by `scryfall_id`. All ten resolved to exactly one row; no duplicates, no
  misses.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Verification discipline:** an `audited` row only records that the Oracle text was
  read and the required mechanics were written down. It does not mean any of it exists.
  All ten rows stay `pending` after this file.

Rows covered (verified with `sed -n '1092,1101p' database/card-rules/coverage.csv`):

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 1091 | TL;DR | `e6f78f7f-a5cb-4cc8-a23d-efb085cdd3c6` | MB2 553, rare |
| 1092 | Sporoloth Ancient | `57a96041-1b20-464e-9119-93c19675ac46` | TSR 232, common |
| 1093 | Rocco, Street Chef | `cdb53ce7-845c-4c62-98a9-4fc33c67a07b` | MAT 44, rare |
| 1094 | Pack's Favor | `0f88c3aa-63e1-4617-bf1f-48f44988e7d6` | GRN 139, common |
| 1095 | Yoked Plowbeast | `ddbbc7dc-efdf-46e8-bf19-0daa4034f6ec` | ALA 31, common |
| 1096 | Ian the Reckless | `4cd46b6a-eb20-4ffa-94e0-47d1d2d46087` | PIP 59, uncommon |
| 1097 | Abstruse Archaic | `1fc2871b-c685-4951-b8e2-7370b9668f7e` | CMM 712, rare |
| 1098 | Hard Evidence | `501599d6-1072-4124-b05d-01f96de153f3` | MH2 46, common |
| 1099 | Costume Closet | `23a623f0-2b7b-4e9b-84e3-9e7406b569c8` | MSC 770, uncommon |
| 1100 | Pest Control | `e7a56859-1946-47bc-8316-07ab7d0554ec` | TRC 477, mythic |

## Shared primitive inventory (observed in this tree)

“Existing” is reusable, “Partial” is a card- or seat-specific approximation, “Missing”
must be built once and shared by both seats. The inventory below is what this slice was
checked against; every claim was read from the current tree, not assumed.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` splits on `//`, parses the front face, and handles generic,
    the five colors, `{C}`, `{X}` (sets `hasX` but never chooses or spends X), ordinary
    hybrid `{W/U}`, two-brid (`{2/W}` folded into generic) and Phyrexian (`{W/P}` counted
    as one colored pip). There is no alternative cost, no additional cost, no chosen X
    payment and no convoke/cycling payment hook.
  - `canPayMana` / `spendMana` / `trySpendMana` spend a parsed printed cost from a
    `ManaPool` by totals/colors. They do not model tapping creatures, discarding cards,
    sacrificing permanents, removing counters or paying life as costs.
  - `cardHasKeyword` is a case-insensitive text/keyword-column matcher. It can answer
    “does the text mention this word”, not “is this permanent’s current ability set made
    only of keyword abilities”, and it has no keyword taxonomy.
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no typed counter store, no
    layer system, no continuous “until end of turn” modifier list and no LKI.
  - `isInstantSpeed` / `isPermanentCard` / `isEquipment` / `isPlaneswalker` split on
    `//` and use the front face.
  - `getTargetingSpec` expresses only destroy/exile/bounce/fixed-damage for instants and
    sorceries. It cannot express “any target”, “target creature you control”, “target
    activated or triggered ability”, “all nonland permanents with mana value ≤ N”, or a
    conditional target.
  - `parsePhaseTriggers` recognises upkeep/end-step sentences and extracts only fixed
    draw/life/scry/proliferate. It is display-only, is never put on the stack, and does
    not extract “put a spore counter”, “exile the top card” or “may play”.
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell. It
    is zone-, trigger-, duration-, mode- and source-blind and scans the whole Oracle
    text. It will tag several cards in this slice wrongly (detailed per card).
  - `canCreatureAttack` handles tapped, Defender and summoning sickness; it has no
    attack-requirement or modified-attacker concept.
- `resources/js/pages/Tables/Show.tsx`
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty. There is no
    counter kind and no way to keep a spore counter distinct from a +1/+1 counter.
  - `getInitialBattlefieldCounters` only initialises planeswalker loyalty; it ignores
    “enters with N +1/+1 counters” text, so Costume Closet would enter with zero counters
    today.
  - `buildTokenCard(name, isTreasureToken, uid)` hardcodes either a Treasure artifact or
    a white 1/1 Spirit Soldier. Every other descriptor (0/3 blue Crab, green Saproling,
    Food, Clue, token abilities) is discarded or turned into a white 1/1.
  - `castSpell` applies `parseCardEffects` to a permanent as one inline ETB; there is no
    trigger object and nothing can be responded to. Non-permanents go on a manual stack
    and `applyEffectsBatch` runs the tagged list on resolution. Inside that batch
    `destroy_or_exile_target` only logs and `damage` subtracts life from the first
    opponent; a separate `pendingTarget` UI then applies one manually chosen permanent
    for the narrow `getTargetingSpec` actions. That path is single-target and
    unmatched to mass destruction, “any target”, typed replacement effects, triggers or
    LKI.
  - No state-based-action pass, no owner-vs-controller tracking, no continuous-effect
    list, no durations, no layered P/T, no counter kinds, no counter movement, no
    keyword grants, no delayed triggers, no phase-trigger engine, no Aura attachment
    model, no cycling, no convoke, no investigate, no modified predicate, no ability
    objects on the stack, no copy effects and no play-from-exile permission.
- `resources/js/lib/botEngine.ts`
  - `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`,
    `floatingMana`. `botPower`/`botToughness` = parsed integer + scalar counters.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
    spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only). There is no trigger stack, no
    tokens, no keyword actions, no typed counters, no layers, no alternate/convoke/
    cycling costs, no modified predicate, no play-from-exile and no delayed triggers.
- `resources/js/lib/cardRules/*` — narrow, card-specific modules (`battlefield-entries`,
  `bloom-tender`, `chosen-mana`, `equipment`, `filtered-mana`, `fixed-mana`,
  `land-search`, `mana-activation`, `recursion-power`, `restricted-mana`, `rhonas`,
  `trigger-stack`, `xenagos`). `trigger-stack.ts` models `PendingTrigger`/`StackEntry`/
  `apnapOrder`/`putTriggersOnStack` for triggered abilities only, explicitly does not
  model targets, intervening-if, copies, delayed triggers or replacement effects, and is
  not wired into either seat.

### Keyword/ability taxonomy needed by this slice

TL;DR asks a question the engine cannot answer today: *which of a permanent’s current
abilities are keyword abilities?* That requires a data-driven taxonomy, not a regex:

- **Keyword abilities** (CR 702): the whole curated list and its variants, including
  flying, protection (with any quality), partner/partner with, choose a Background,
  friends forever, ward, vigilance, cycling and the rest. A permanent whose ability set
  is a subset of this list (or is empty) has “no abilities other than keywords”.
- **Ability words** (CR 207.2c): landfall, threshold, metalcraft, delirium, etc. They
  have no rules meaning by themselves, but the printed triggered/activated/static
  ability they label is a real non-keyword ability. A creature with landfall therefore
  *has* a non-keyword ability.
- **Keyword actions** (CR 701): scry, surveil, investigate, destroy, exile, create,
  proliferate, amass, explore, connive, etc. They are instructions inside abilities, not
  abilities and not keywords. An ability that performs a keyword action is still a
  non-keyword ability.
- **Other abilities**: static, activated and triggered. Any one of them makes TL;DR’s
  condition true.
- The classification must use the permanent’s **current** ability set (printed text plus
  continuous grants, minus continuous removals), not the catalog text alone.

---

## 1091. TL;DR

- **scryfall_id:** `e6f78f7f-a5cb-4cc8-a23d-efb085cdd3c6`
- **Cost / CMC:** `{B}{B}` / 2
- **Type line:** Instant
- **Colors / identity:** black / `B`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** rare / Mystery Booster 2 (MB2 553)
- **Oracle text:**

> Exile target creature if it has any abilities other than keywords. (Flying, protection, and partner are all keywords. See rule 702 for details. Landfall and scry aren't keywords; they're an ability word and a keyword action respectively. Yes, there's a difference.)

### Abilities, triggers, statics and choices

1. **Targeting and timing.** TL;DR is an instant with a single target: “target
   creature”. The target may be any player’s creature (including the caster’s own). It
   is chosen as the spell is cast and checked again as it resolves. Protection from
   black (the spell is black) and shroud/hexproof as applicable prevent targeting; if
   the target gains protection or otherwise becomes illegal before resolution, the
   spell does not resolve at all (it is removed from the stack and does nothing).

2. **The “if” is a resolution-time condition, not a targeting restriction.** The spell
   can legally target a creature that has no non-keyword abilities, or no abilities at
   all. On resolution it checks the condition and only then exiles the creature if the
   condition is true. If the condition is false, the spell resolves and does nothing
   (the target is not exiled). This is unlike “target creature that has …”, which would
   restrict targeting.

3. **“Any abilities other than keywords” is an ability-set test.** Evaluate the
   creature’s *current* abilities at resolution (CR 113.1 and the continuous-effect
   layers). The condition is true if the creature has at least one ability that is not
   a keyword ability. Consequences:
   - A vanilla creature, or a creature with only keyword abilities (e.g. flying and
     vigilance), has no non-keyword abilities: **not exiled**.
   - A creature with any static, activated or triggered ability that is not a keyword:
     **exiled**. This includes a lord’s pump, “{T}: Add {G}”, “When this enters …”,
     “This creature can’t block”, “This creature attacks each combat if able”.
   - An **ability word** (landfall, threshold, metalcraft, …) is not a keyword. The
     ability it labels is a real non-keyword ability, so a landfall creature is exiled.
   - A **keyword action** (scry, surveil, investigate, destroy, create, …) is not a
     keyword either. An ability whose effect is a keyword action is a non-keyword
     ability, so such a creature is exiled.
   - Keyword abilities count as keywords even in variant form: protection from any
     quality, ward, partner/partner with, choose a Background, friends forever, hexproof
     from a quality, cycling/typecycling, equip, enchant, bestow, mutate, companion,
     devoid, changeling, etc. (CR 702).
   - Reminder text (including this card’s own parenthetical) is not an ability and must
     not be scanned.
   - Characteristic-defining abilities count as abilities. A keyword CDA (changeling,
     devoid) is a keyword; a non-keyword CDA (for example “This creature’s power and
     toughness are each equal to …”) is a non-keyword ability and makes the condition
     true.
   - Abilities granted by continuous effects count; abilities removed by continuous
     effects do not. The abilities of attached Auras/Equipment are not the creature’s
     own abilities, but abilities those attachments *grant* to it are.
   - A face-down permanent (morph/manifest) has no abilities: not exiled.
   - A copy uses the copied object’s copiable abilities plus current continuous grants.

4. **Legal-target and fizzle edge cases.** If the creature is illegal at resolution
   (left the battlefield, phased out, gained protection from black, gained shroud,
   stopped being a creature, etc.) the spell is removed from the stack and does nothing;
   the condition is never evaluated. If the creature is still legal, evaluate the
   condition using the object as it currently exists. A creature that leaves and returns
   is a new object and the original target is illegal.

5. **Zone-change consequences.** Exiling is a leaves-the-battlefield event: dies/leaves
   triggers, “exiled this way” links, and any play-from-exile permission apply. If the
   creature was a token it ceases to exist after the exile. If it was a commander, the
   commander replacement applies (owner may put it in the command zone instead of
   exile). If the creature is indestructible, that is irrelevant: exile is not
   destruction.

6. **No other modes or choices.** TL;DR has no kicker, no optional additional cost, no
   “may”, no X and no second mode. The only choices are the target and the implicit
   “cast it or not”.

### Human (H) requirements

- On cast, offer every legal creature target, including creatures with only keywords
  and vanilla creatures; do not pre-filter by the condition.
- On resolution, display the creature’s current ability classification (keyword /
  ability word / keyword action / other) and state whether the exile condition is true;
  apply the exile or the no-op atomically.
- Handle protection-from-black/hexproof/shroud at targeting and re-check legality at
  resolution. If the target is gone, show the fizzle.
- The exile must run through the real zone-change pipeline so dies/leaves and
  commander-replacement behavior are correct.

### Bot (B) requirements

- The bot must use the same ability-set classifier and the same conditional resolver.
  It must not infer “vanilla” from name/type/text heuristics.
- Target selection is a value choice: prefer an opposing creature with a non-keyword
  ability (a real threat) over a vanilla or keyword-only creature, but still must be
  able to target any legal creature and must evaluate the condition at resolution.
- If the bot is the caster and its own creature would be the only legal target, it must
  still be able to decline to cast; if it casts, the condition is evaluated normally.
- The bot must not receive hidden information; the classifier reads only the public
  current ability set.

### Shared primitives required

- **Ability taxonomy and current-ability resolver**: a curated CR 702 keyword list
  (with variants), a set of ability words and keyword actions, and a per-permanent
  current ability set that includes continuous grants/removals.
- **Conditional one-shot resolver** with a resolution-time predicate and fizzle-on-
  illegal-target semantics.
- **Targeting** for “target creature” with protection/hexproof/shroud checks, plus
  re-check at resolution.
- **Exile zone-change** with leaves-the-battlefield triggers and commander replacement.

---

## 1092. Sporoloth Ancient

- **scryfall_id:** `57a96041-1b20-464e-9119-93c19675ac46`
- **Cost / CMC:** `{3}{G}{G}` / 5
- **Type line:** Creature — Fungus
- **Colors / identity:** green / `G`
- **Power / toughness / loyalty:** 4 / 4
- **Keywords (catalog):** none
- **Rarity / set:** common / Time Spiral Remastered (TSR 232)
- **Oracle text:**

> At the beginning of your upkeep, put a spore counter on this creature.
> Creatures you control have "Remove two spore counters from this creature: Create a 1/1 green Saproling creature token."

### Abilities, triggers, statics and choices

1. **Upkeep triggered ability.** At the beginning of the controller’s upkeep, the
   ability triggers and goes on the stack (it uses the stack; it can be responded to).
   On resolution it puts **one spore counter** on Sporoloth Ancient. “Your upkeep” means
   the upkeep of the player who currently controls Sporoloth Ancient (not its owner). If
   the source has left the battlefield by resolution, nothing happens; if it is still
   there, the counter is put. Multiple Ancients each trigger separately. Extra turns and
   extra upkeep steps each trigger it. It does not trigger if the Ancient enters after
   the upkeep has begun, or while it is phased out.

2. **Spore counters are a typed counter, not +1/+1.** “Spore counter” is a kind of
   counter with no inherent P/T effect; it must be stored separately from +1/+1 and
   from loyalty. Counter-putting replacement effects (e.g. an effect that doubles
   counters put on a permanent) apply to the upkeep event. The Ancient can accumulate
   any number of spore counters.

3. **Static ability granting an activated ability to each creature you control.**
   “Creatures you control have ‘Remove two spore counters from this creature: Create a
   1/1 green Saproling creature token.’” This is a continuous ability-adding effect
   (CR 613, layer 6). Each creature you control, including Sporoloth Ancient itself,
   gains a separate instance of the quoted activated ability. The binding is crucial:
   in the granted text, **“this creature” refers to the creature that has the ability**,
   not to Sporoloth Ancient. A creature with no spore counters cannot pay the cost; a
   creature with spore counters can remove them from itself.

4. **The granted activated ability.**
   - Cost: remove **two** spore counters **from this creature**. The counters are
     removed as a cost, so the creature must already have at least two spore counters
     to activate, and the removal happens before anything can respond. The cost is not
     “up to two”; it is exactly two.
   - Effect: create a 1/1 green Saproling creature token, controlled by the ability’s
     controller.
   - Timing: it has no timing restriction, so it can be activated any time its
     controller has priority (instant speed), as many times as the counters allow.
   - It is not a mana ability and it uses the stack. It does not target anything, so it
     resolves even if the creature that had the ability leaves the battlefield after
     activation; the token is still created. If the ability is countered/stifled, the
     counters remain removed and no token is created.
   - Removing counters is an event that can trigger “whenever a counter is removed”
     effects. Creating the token is a token-creation event.

5. **Control and layer interactions.** The grant applies only while the recipient is a
   creature you control. If a creature changes controllers, it loses this granted
   ability (and the new controller does not have it unless another effect grants it). If
   Sporoloth Ancient leaves the battlefield, all creatures lose the grant, but abilities
   already on the stack still resolve. If an effect removes all abilities from a
   creature (or from Sporoloth Ancient), the grant disappears. If two Ancients are on
   the battlefield under your control, each grants the ability; a creature then has two
   separate instances and can activate each (each activation removes two counters).

6. **Token characteristics.** The Saproling is a green creature token with 1/1, subtype
   Saproling, no abilities and no mana cost. It is not an artifact and is not the white
   1/1 Spirit Soldier the current token factory would build. Token creation can be
   replaced/doubled and triggers enters-the-battlefield effects.

7. **No other choices.** There is no “may” on the upkeep trigger and no target on the
   granted ability. The only choices are whether/when to activate the granted ability
   and which counters (only spore counters are legal).

### Human (H) requirements

- Automatic upkeep trigger with a visible spore-counter count that is distinct from
  +1/+1 and loyalty.
- On every creature you control, show the granted activated ability whenever that
  creature has at least two spore counters; activation must remove exactly two spore
  counters and then create the token on resolution.
- The ability must be instant-speed, stack-using, and must not be offered when the
  creature has fewer than two spore counters or is not a creature you control.
- Show the correct green 1/1 Saproling token (not the hardcoded Spirit Soldier).
- Handle control changes and Sporoloth leaving without corrupting the stack.

### Bot (B) requirements

- The bot must run the upkeep trigger and maintain typed spore counters; its current
  scalar `counters` cannot do this.
- The bot must evaluate the granted ability on each of its creatures (including the
  Ancient) and create Saprolings when profitable. It must use the same cost/effect
  resolver as H, not a separate heuristic.
- The bot must be able to activate at instant speed in response to appropriate events
  and must not activate with fewer than two spore counters.
- Token creation and counter removal must flow through the shared primitives so H and B
  cannot diverge.

### Shared primitives required

- **Typed counters** (spore, +1/+1, loyalty, …) and counter add/remove events.
- **Continuous ability granting with a “this creature” recipient binding**, plus a
  per-permanent current ability set.
- **Activated abilities with non-mana costs**: remove counters as a cost, validation
  before activation, cost paid before resolution.
- **Token factory** with arbitrary descriptors (name, types/subtypes, colors, P/T,
  abilities) for the green 1/1 Saproling.
- **Upkeep trigger engine** with source existence and control checks.

---

## 1093. Rocco, Street Chef

- **scryfall_id:** `cdb53ce7-845c-4c62-98a9-4fc33c67a07b`
- **Cost / CMC:** `{R}{G}{W}` / 3
- **Type line:** Legendary Creature — Elf Druid
- **Colors / identity:** green, red, white / `G,R,W`
- **Power / toughness / loyalty:** 2 / 4
- **Keywords (catalog):** Food
- **Rarity / set:** rare / March of the Machine: The Aftermath (MAT 44)
- **Oracle text:**

> At the beginning of your end step, each player exiles the top card of their library. Until your next end step, each player may play the card they exiled this way.
> Whenever a player plays a land from exile or casts a spell from exile, you put a +1/+1 counter on target creature and create a Food token. (It's an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")

### Abilities, triggers, statics and choices

1. **End-step trigger, one card per player.** At the beginning of the controller’s end
   step, the first ability triggers and goes on the stack. On resolution **each player**
   (the controller and every opponent) exiles the top card of **their own** library.
   The exiles are simultaneous for practical purposes and each player exiles at most one
   card. A player with an empty library exiles nothing and does not lose the game
   (exiling from an empty library is not drawing). The exiling player is the card’s
   owner (their own library), and the exiled card is linked to this specific resolution
   (“the card they exiled this way”).

2. **Linked permission with a duration.** For each card exiled this way, its owner gets
   a continuous permission: “Until your next end step, each player may play the card
   they exiled this way.” Details:
   - “Your” is the player who controlled Rocco when the ability resolved (the ability’s
     controller), not necessarily Rocco’s owner. The permission lasts until the
     beginning of that player’s next end step; effects that last “until [a step]” expire
     as that step begins.
   - “Play” means play a land or cast a spell, following all normal timing, costs and
     restrictions. It does not waive the land drop limit, sorcery timing, additional
     costs, color requirements or “can’t cast” effects; it only opens the exile zone
     for that specific card.
   - Each player may play only the card **they** exiled this way (their own linked
     card), not another player’s.
   - The permission ends if the card leaves exile (it is no longer the exiled card); a
     card that later returns to exile is a new object and is not covered.
   - The permission survives Rocco leaving the battlefield; it was created by the
     resolved trigger. Only the *trigger* for the second ability depends on Rocco being
     on the battlefield.
   - If Rocco changes controllers after the end-step ability has triggered but before it
     resolves, the ability is still controlled by the player who controlled Rocco when it
     triggered, and that player is the “you” for the duration. If Rocco leaves and
     returns, it is a new object; old permissions persist.
   - Modal/split/adventure cards are played using the normal face/part rules. A land
     face may be played as a land drop; a spell face is cast normally.
   - If the exiled card is a land and the player has already used their land drop, it
     cannot be played. If it is a sorcery, it can only be cast in a main phase with an
     empty stack on that player’s turn. If it has flash, it can be cast at instant
     timing. Alternative costs are usable only where the rules allow them from exile;
     the permission does not create a new alternative cost.

3. **Second trigger: play/cast from exile.** “Whenever a player plays a land from exile
   or casts a spell from exile, you put a +1/+1 counter on target creature and create a
   Food token.”
   - Trigger condition: an actual **land play** from exile or an actual **spell cast**
     from exile, by any player (including opponents). A land put onto the battlefield by
     an effect (not “played”) does not trigger. A spell copied (not cast) does not
     trigger. The trigger fires when the spell is cast, even if it is later countered;
     for a land, it fires after the land play completes.
   - “You” is Rocco’s controller at the time the ability triggers. If a player other
     than Rocco’s controller plays the card, Rocco’s controller still gets the counter
     and the Food.
   - The ability has one target: “target creature”, any creature (yours or an
     opponent’s). The target is chosen when the trigger is put on the stack. If there
     are no legal creature targets, the trigger is not put on the stack and no Food is
     created.
   - On resolution, the counter and the Food are created. If the target is illegal at
     resolution, the whole ability fails: no counter and **no Food**. It is not a
     split effect that partially resolves.
   - The +1/+1 counter is put by Rocco’s controller (the “you”), even onto an
     opponent’s creature. Counter-putting replacement effects apply.
   - The Food token is a colorless artifact token named Food with subtype Food and the
     activated ability “{2}, {T}, Sacrifice this token: You gain 3 life.” It is not a
     creature, has no mana cost, and is separate from any other Food.
   - If a player both plays a land from exile and casts a spell from exile, the ability
     triggers once for each event.
   - The trigger requires Rocco on the battlefield when the event happens. If Rocco is
     not there (including while phased out), no trigger. If Rocco leaves later, the
     trigger still resolves normally.

4. **Multiplayer and ownership details.** Every player exiles from their own library and
   gets their own permission. Rocco’s controller is the only player who gets the
   counter/Food, regardless of who triggered it. If an opponent controls a Rocco, that
   opponent gets their own triggers. In a two-player game the opponent is the only other
   player; in multiplayer all players are included. Trigger ownership (who controls the
   trigger) is determined by who controlled Rocco when it triggered, so a later control
   change does not move an already-triggered ability.

5. **Choices.** End-step ability: none (all players exile automatically). Second
   ability: the target creature and whether to put the counter (mandatory once the
   ability resolves; there is no “may”). The Food is mandatory. The play permission is
   optional for each player.

### Human (H) requirements

- End-step flow: prompt/execute each player’s exile, track the linked exiled card per
  player, and show the permission with its expiry at the correct player’s next end step.
- Provide a play-from-exile action for the linked card that reuses the normal
  play/cast pipeline (land drop, timing, costs, face choice).
- On a land play or spell cast from exile, create the trigger, prompt for a target
  creature (any creature), and on resolution apply the counter and Food atomically,
  including the fizzle case (no target → no counter/Food).
- Build a real Food token with its sacrifice ability, not a hardcoded Treasure or
  Spirit Soldier.
- Reveal the exiled cards to all players as required by the effect (they are exiled
  face up; no hidden information for H).

### Bot (B) requirements

- The bot needs a per-seat exile zone (it has one), a linked-card permission, and a
  play-from-exile capability. Its current `SpellEffect` reduction has no zone
  permissions and cannot play exiled lands.
- Each bot seat must run its own end-step exile and hold its own permission; the bot
  must decide whether to play the exiled land/spell using the shared timing/cost rules.
- The bot must use the same trigger/ownership rules: when any seat plays/casts from
  exile, the controller of Rocco gets the trigger, chooses a target creature, and gets
  the Food.
- The bot must value the self-damage-free token/counter and must not receive
  information about other players’ exiled cards beyond what the rules reveal.
- No bot-only approximation of the permission; the same resolver must be used.

### Shared primitives required

- **Linked abilities / exile-linked objects**: identify the exact card exiled by a
  specific resolution and keep the link across zones.
- **Continuous play permission with a duration** (“until [player]’s next end step”), with
  normal play/cast rules and land-drop/timing enforcement.
- **Event triggers carrying the from-zone** (“plays a land from exile”, “casts a spell
  from exile”), fired for every player.
- **Trigger ownership** by the controller of the source at trigger time, separate from
  current control.
- **Targeted triggered abilities** with the “no legal target → not put on stack” and
  “illegal target → whole ability does nothing” rules.
- **Typed +1/+1 counters** and a **Food token** (artifact token with an activated
  sacrifice ability).
- **Multiplayer seat model** for simultaneous exiles and per-player permissions.

---

## 1094. Pack's Favor

- **scryfall_id:** `0f88c3aa-63e1-4617-bf1f-48f44988e7d6`
- **Cost / CMC:** `{2}{G}` / 3
- **Type line:** Instant
- **Colors / identity:** green / `G`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Convoke
- **Rarity / set:** common / Guilds of Ravnica (GRN 139)
- **Oracle text:**

> Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)
> Target creature gets +3/+3 until end of turn.

### Abilities, triggers, statics and choices

1. **Convoke is a static ability that functions during casting (CR 702.51).** It is not
   an alternative cost and it does not change the spell’s mana value. While paying the
   spell’s costs, the caster may tap any number of untapped creatures they control;
   each tapped creature pays for `{1}` or one mana of that creature’s color. Convoke is
   optional and can be combined with mana from any source. The total payment must
   exactly cover the (already modified) cost; convoke produces no leftover mana.

2. **Which creatures can be tapped.** Only untapped creatures the caster controls.
   Summoning sickness is irrelevant because this is not an activated ability. A creature
   can be tapped for convoke even if it is attacking or blocking (if untapped), though
   sorcery-timing spells restrict when that can happen. A creature that is already
   tapped cannot be used. Color is the creature’s current color(s):
   - A monocolored creature pays one mana of that color, or `{1}`.
   - A multicolored creature pays one mana of one of its colors (the caster chooses
     which), or `{1}`.
   - A colorless creature (including a devoid creature) pays only `{1}`; colorless is
     not a color, so it cannot pay a colored pip and cannot pay `{C}` via the `{1}`
     mode.
   - A creature whose color was changed by a continuous effect uses its current color.

3. **Cost interactions.** Apply cost increases/reductions first, then pay with any mix
   of mana and convoke. Convoke can pay generic, colored, hybrid and two-brid portions
   where the tapped creature’s color qualifies; it cannot pay a `{C}` requirement with
   the `{1}` mode, cannot pay Phyrexian life, and cannot pay non-mana additional costs.
   For `{W/U}` a white or blue creature qualifies; for `{2/W}` either two `{1}` payments
   or one white payment works; for `{W/P}` a white creature can pay the white part but
   life payment is not convoke.

4. **Costs are paid even if the cast fails.** The creatures become tapped during
   casting. If the spell is countered, has no legal targets, or the cast is otherwise
   unsuccessful, the creatures stay tapped and the mana is spent. Tapping a creature for
   convoke is a “becomes tapped” event and can trigger appropriate abilities.

5. **The effect: target creature gets +3/+3 until end of turn.** One target creature,
   any player’s, chosen as the spell is cast. Protection from green prevents targeting
   (the spell is green); hexproof/shroud apply normally. On resolution, if the target is
   illegal the spell does nothing. The bonus is a continuous P/T effect with duration
   “until end of turn”; multiple copies/instances stack. It ends during the cleanup step
   at the same time marked damage is removed (so a boosted creature that took lethal
   damage relative to its printed toughness survives the cleanup). It does not grant
   abilities.

6. **No other choices.** Besides the convoke payment plan and the target, there are no
   modes, no kicker, no X and no “may”.

### Human (H) requirements

- A casting payment UI that lets the player tap untapped creatures they control and
  assign each to `{1}` or a legal color, alongside mana payment, with exact-cover
  validation and no over-tap.
- Show the correct legal creatures (untapped, controlled by the caster), enforce current
  colors, and update tapped state when the cast completes (including failed casts).
- Target any creature with protection/hexproof/shroud checks and apply a real
  “until end of turn” P/T modifier that interacts with damage and cleanup correctly.

### Bot (B) requirements

- The bot must evaluate convoke as part of casting, using the same payment resolver:
  tap its own untapped creatures to cover colored/generic portions, and keep enough
  mana/creatures for other plays. It currently pays by total mana only and has no
  tap-creature-for-cost concept.
- It must choose a sensible target (usually its own best attacker/blocker or a creature
  it wants to save) and use the shared P/T modifier.
- Failed casts must still tap the creatures in the bot seat, matching H.

### Shared primitives required

- **Convoke payment** integrated into the shared cost-payment pipeline: tap untapped
  controlled creatures, per-creature `{1}`/color choice, hybrid/two-brid/Phyrexian
  handling, exact-cover validation, “becomes tapped” events.
- **Continuous P/T modifier list with “until end of turn”** and correct cleanup-step
  timing.
- **Targeting** with protection/hexproof/shroud and resolution-time legality.

---

## 1095. Yoked Plowbeast

- **scryfall_id:** `ddbbc7dc-efdf-46e8-bf19-0daa4034f6ec`
- **Cost / CMC:** `{5}{W}{W}` / 7 (cycling `{2}`)
- **Type line:** Creature — Beast
- **Colors / identity:** white / `W`
- **Power / toughness / loyalty:** 5 / 5
- **Keywords (catalog):** Cycling
- **Rarity / set:** common / Shards of Alara (ALA 31)
- **Oracle text:**

> Cycling {2} ({2}, Discard this card: Draw a card.)

### Abilities, triggers, statics and choices

1. **Vanilla body plus cycling.** The creature is a 5/5 Beast with no other abilities
   on the battlefield. The only rules text is the cycling ability, which functions only
   while the card is in its owner’s hand.

2. **Cycling is an activated ability that functions in hand (CR 702.29).** It is not a
   mana ability and it uses the stack. Cost: pay `{2}` and discard this card from hand.
   Effect: draw a card.
   - It can be activated any time its owner has priority (instant speed); there is no
     “activate only as a sorcery” restriction.
   - It can be activated even when the creature could not be cast (wrong colors, not
     enough mana for the creature, etc.).
   - The discard is a cost: the card moves from hand to graveyard before the ability can
     be responded to. If the ability is countered (e.g. by a Stifle effect), the card
     stays discarded and no card is drawn.
   - The draw happens on resolution and is a real draw: an empty library causes the
     player to lose the game when the draw is attempted.
   - If the discard is replaced (e.g. “if you would discard, exile instead”), the card
     goes to the replacement zone and the ability still resolves and draws.
   - If the card is a commander, the commander replacement applies to the discard: the
     owner may put it into the command zone instead of the graveyard, and the ability
     still resolves and draws.
   - Removing/discarding the card from hand by other means does not activate cycling.

3. **No other abilities or choices.** There is no cycling trigger, no “when you cycle”
   effect on this card, and no alternative use of the card. The only choice is whether
   to cycle and when.

### Human (H) requirements

- Offer the cycling ability from hand at instant speed, with `{2}` and the discard-as-
  cost payment, and draw on resolution.
- Handle empty-library loss, commander replacement, and discard replacement effects.
- Do not offer cycling from any zone other than hand.

### Bot (B) requirements

- The bot must be able to cycle cards it does not need, using the same cost/draw
  resolver; its current catalog spells have no hand-activated abilities.
- Bot cycling must respect instant timing, mana availability, empty-library loss,
  commander replacement and discard replacement exactly as H.

### Shared primitives required

- **Hand-zone activated abilities** with discard-as-cost.
- **Draw with empty-library loss** and draw replacement.
- **Cycling** keyword parsing/execution, shared by both seats.
- **Commander replacement** on discard.

---

## 1096. Ian the Reckless

- **scryfall_id:** `4cd46b6a-eb20-4ffa-94e0-47d1d2d46087`
- **Cost / CMC:** `{1}{R}` / 2
- **Type line:** Legendary Creature — Human Warrior
- **Colors / identity:** red / `R`
- **Power / toughness / loyalty:** 2 / 1
- **Keywords (catalog):** none
- **Rarity / set:** uncommon / Fallout (PIP 59)
- **Oracle text:**

> Whenever Ian the Reckless attacks, if it's modified, you may have it deal damage equal to its power to you and any target. (Equipment, Auras you control, and counters are modifications.)

### Abilities, triggers, statics and choices

1. **Attack trigger with an intervening-if.** The ability triggers when Ian is declared
   as an attacker (declare-attackers step), not when it deals combat damage. It goes on
   the stack after attackers are declared, before blockers. “If it’s modified” is an
   **intervening if**: it is checked both when the trigger would trigger and again when
   it resolves. If Ian is not modified at trigger time, the ability does not trigger at
   all. If it was modified at trigger time but is not modified at resolution, the
   ability does nothing. The trigger is mandatory; only the damage is optional (“you
   may”).

2. **The modified predicate (CR 700.9).** A permanent is modified if it has one or more
   counters on it, or if it has an Aura or Equipment attached to it. For a full rules
   implementation:
   - Any kind of counter counts (+1/+1, -1/-1, spore, stun, shield, keyword counters,
     loyalty counters on a creature that is also a planeswalker, etc.); it is not limited
     to +1/+1. A +1/+1 and a -1/-1 counter that annihilate as a state-based action leave
     no counters, so the permanent is no longer modified by counters.
   - Any attached Aura or Equipment counts. The card’s reminder says “Auras you
     control”; reminder text is not rules text. CR 700.9 makes attachment sufficient;
     an Aura/Equipment controlled by another player that is attached still makes the
     permanent modified. Implement CR 700.9 (attachment alone) and record the reminder
     wording for verification/review.
   - Counters on the permanent in other zones do not count; only the permanent on the
     battlefield is evaluated. Face-down permanents and copies use their current
     characteristics.
   - The predicate is checked with the current state at trigger time and again at
     resolution; gaining or losing a counter/Aura/Equipment in response changes the
     result.

3. **The optional effect.** On resolution, if Ian is still modified, its controller
   chooses whether to have Ian deal damage equal to its power to **you** and to **any
   target**. The target is chosen when the trigger is put on the stack; the “may” is
   chosen on resolution. If the controller declines, nothing happens.
   - “You” is the controller of the triggered ability (the player who controlled Ian
     when it triggered), not necessarily the current controller of Ian. If Ian changes
     controllers before resolution, the original controller still controls the trigger
     and is still “you”.
   - “Any target” (CR 115.4) means any creature, player, planeswalker or battle. Any
     controller’s permanent/player is legal, including the controller themself. The
     damage to “you” is not a target; it is automatic.
   - The damage to you and the damage to the chosen target are one event with two
     recipients; they are dealt simultaneously. If both recipients are the same player,
     that player is dealt damage twice as two components of the event.
   - “Equal to its power”: use Ian’s power as it resolves. If Ian has left the
     battlefield, use last known information for its power. Power includes counters,
     pumps and other continuous effects. If the power is 0 or negative, the damage is 0
     (a negative amount is treated as 0); 0 damage is not “damage dealt” for triggers.
   - The damage is dealt **by Ian**, so source properties apply: deathtouch makes any
     nonzero damage lethal; lifelink causes Ian’s controller to gain life equal to the
     damage dealt (including damage dealt to that same controller); infect changes
     damage to players into poison counters and to creatures into -1/-1 counters;
     wither uses -1/-1 counters; protection/“prevent damage” effects can prevent the
     damage; damage-doubling/replacement effects apply. Trample is irrelevant.
   - If the target is illegal at resolution, the entire ability is removed from the
     stack and does nothing: **no damage to you either**. If the target is legal but the
     damage to it is prevented, the ability still resolves and the damage to you is
     still dealt. If the target remains legal but the source would deal 0 damage, no
     damage is dealt to either recipient for trigger purposes.
   - If the trigger has no legal target when it would be put on the stack (e.g. every
     possible target is untargetable), it is not put on the stack at all; no damage.

4. **Timing notes.** The trigger resolves before blockers, so the damage is not combat
   damage and does not use the combat-damage step. It happens once per combat in which
   Ian is declared as an attacker (including extra combats). It does not trigger on
   entering, blocking, or becoming modified. If Ian attacks but is removed before the
   trigger resolves, the trigger still resolves (using LKI for power) as long as its
   target is legal.

5. **Choices.** Target selection (any target) at trigger placement; the “may” for the
   damage at resolution. There are no modes, no X and no additional costs.

### Human (H) requirements

- Show Ian’s modified status in the combat UI, recomputed after every counter/Aura/
  Equipment change, and suppress the trigger entirely when not modified at trigger
  time.
- On resolution, re-check modified, prompt “deal damage?” and, if yes, require an “any
  target” choice (creature, player, planeswalker, battle; any controller), then apply
  both damage components atomically through the real damage pipeline (deathtouch,
  lifelink, infect, wither, prevention, replacement).
- Handle the fizzle case where the target is illegal (no self-damage), the 0/negative
  power case, and LKI when Ian has left.
- Track ability controller separately from current Ian controller.

### Bot (B) requirements

- The bot must evaluate modified with the same predicate, including typed counters and
  Auras/Equipment, and must use the same trigger and damage resolvers.
- Target choice is a value decision: usually an opponent’s creature/planeswalker or the
  opponent’s face, while accounting for the self-damage (the bot must not kill itself
  carelessly); it must be able to target itself/its own permanents when that is correct.
- The bot must re-check modified at resolution and handle the fizzle/0-power cases; no
  bot-only approximation of “modified” or of the self-damage.

### Shared primitives required

- **Modified predicate** (counters of any kind, attached Auras/Equipment) evaluated on
  current state and LKI.
- **Attack-trigger engine** with intervening-if rechecks, trigger ownership by the
  controller at trigger time, and target selection at placement.
- **“Any target” targeting** (creature/player/planeswalker/battle) with legality checks.
- **Damage event pipeline** carrying the source and its properties (deathtouch,
  lifelink, infect, wither, prevention, replacement) and supporting multiple recipients
  in one event, including damage to the controller.
- **LKI** for the source’s power.

---

## 1097. Abstruse Archaic

- **scryfall_id:** `1fc2871b-c685-4951-b8e2-7370b9668f7e`
- **Cost / CMC:** `{4}` / 4
- **Type line:** Creature — Avatar
- **Colors / identity:** colorless / colorless (empty)
- **Power / toughness / loyalty:** 3 / 4
- **Keywords (catalog):** Vigilance
- **Rarity / set:** rare / Commander Masters (CMM 712)
- **Oracle text:**

> Vigilance
> {1}, {T}: Copy target activated or triggered ability you control from a colorless source. You may choose new targets for the copy. (Mana abilities can't be targeted.)

### Abilities, triggers, statics and choices

1. **Vigilance must be enforced.** Attacking does not tap Abstruse Archaic. It can attack
   and remain untapped. It is still subject to the normal rules for attacking and
   blocking (it cannot block in a combat in which it attacked, because it is an
   attacker, even though it is untapped).

2. **The copy ability is an activated ability.** Cost: `{1}` mana and `{T}` (tap
   Abstruse Archaic). It uses the stack and is not a mana ability. It can be activated
   any time its controller has priority. Because the `{T}` cost is on a creature,
   summoning sickness applies: Abstruse Archaic must have been under its controller’s
   control continuously since that player’s most recent turn began, or have haste. It
   does not have haste. Tapping as a cost means it cannot be activated while already
   tapped, and the tap happens before responses.

3. **Target: an ability on the stack you control from a colorless source.**
   - The target must be an **activated or triggered ability** that is currently on the
     stack. It is not a spell (even a spell’s cast trigger is an ability, but the spell
     itself is not), not a static ability, and not a special action (playing a land,
     turning a face-down creature face up).
   - The ability must be **controlled by you**. For a triggered ability, that is the
     player who controlled its source when it triggered; for an activated ability, that
     is the activator. A control change after the ability is on the stack does not move
     control of the ability.
   - The ability must be **from a colorless source**. “Colorless” means the source object
     has no colors (not that it has `{C}` in its cost). Evaluate the source’s current
     color characteristic at targeting time: a permanent’s current colors (including
     color-changing effects), a card’s colors in a non-battlefield zone (e.g. a cycling
     ability from hand), or a spell’s colors for a trigger whose source is a spell. A
     colored artifact, a white creature, an Aura that made the source colored, etc. do
     not qualify; a colorless artifact/land/creature/spell does.
   - **Mana abilities cannot be targeted.** Mana abilities do not use the stack, so they
     are never legal targets; the reminder states the exemption explicitly. Triggered
     abilities that are mana abilities (per CR 605) are likewise not on the stack.
   - The ability must still be on the stack when the copy ability resolves. If it
     resolved or was countered first, the only target is illegal and the copy ability
     does not resolve (no copy).
   - The source may have left the battlefield after the ability was put on the stack;
     the ability is still on the stack and can still be targeted. If the source’s color
     changes after targeting, the already-chosen target is not re-checked for the
     targeting restriction (only the target ability’s existence matters at resolution).

4. **Effect: copy the ability.** On resolution, create a copy of the targeted ability on
   the stack, controlled by the player who controlled the original ability (you). The
   copy is put on top of the original and resolves before it. It is not cast and does not
   trigger “when you cast” effects.
   - The copy has the same source object as the original. Effects that refer to “this
     creature”/“this permanent” in the copied ability refer to the original source, not
     to Abstruse Archaic. If the source is gone, LKI applies.
   - The copy copies all choices already made for the original, including modes and the
     chosen value of X (and any chosen targets, subject to the re-targeting below). It
     does not require paying the original ability’s costs again.
   - The copy is not an “activated ability” in the sense of being activated again; it is
     a copy of the original type (activated or triggered) and can itself be targeted by
     another copy effect (another Abstruse Archaic) because it is an ability on the stack
     you control from the same colorless source.
   - Copying an ability is an event that can trigger “whenever you copy an ability”
     effects (Magecraft-style, if present).
   - If an effect says the ability “can’t be copied”, the copy fails.

5. **“You may choose new targets for the copy.”** As the copy is created (while the
   copy effect resolves), its controller may change any number of the copied ability’s
   targets to other legal targets for that ability, or leave them unchanged. The new
   targets must be legal for the copy, including control restrictions such as “target
   creature you control” (the copy is controlled by you, so “you” is you), hexproof,
   protection and shroud. If a target is illegal when the copy resolves, normal
   spell/ability target rules apply (if all targets are illegal, the copy does nothing).
   An ability with no targets offers no re-target choice.

6. **Interactions and edge cases.**
   - Split second: while a spell with split second is on the stack, players cannot cast
     spells or activate non-mana abilities; this ability cannot be activated.
   - The ability cannot target itself while it is being activated (it is not on the
     stack yet). It can target another instance’s copy ability, or another Abstruse
     Archaic’s ability.
   - Mana abilities, special actions and static abilities are never legal targets.
   - An ability from a colored source is not legal even if the ability text is
     colorless. Color is a property of the source, not the ability.
   - If the source is a face-down permanent (colorless, no abilities), it has no
     abilities to target.
   - If the original ability’s source changes zones before the copy resolves, the copy
     still uses the original source/LKI for “this …” references.
   - The copy does not change the original’s targets; only the copy’s targets may be
     changed.

7. **Choices.** Whether to activate (and which ability to target), whether to change
   targets for the copy, and which new targets to choose.

### Human (H) requirements

- A real stack UI that shows ability objects (not just spells), including their
  controller, source, type (activated/triggered) and source color, and highlights only
  legal targets: abilities you control from a colorless source, excluding mana
  abilities.
- Activation with `{1}` and tap cost, with summoning-sickness enforcement; on
  resolution, create a visible copy on the stack and offer per-target re-targeting with
  legality checks.
- Show the copy’s source and text accurately (including “this creature” references and
  copied modes/X).
- Handle the target-gone fizzle and split-second restrictions.

### Bot (B) requirements

- The bot needs an ability-object stack with controller/source/color/type metadata. It
  currently has no ability stack at all.
- It must use the same eligibility predicate (you control, colorless source, activated/
  triggered, not mana) and the same copy/re-target resolver. It must be able to value
  copying its own triggered/activated abilities and choose new targets legally.
- No bot-only copy approximation; both seats must resolve the same copied ability
  object with LKI and source semantics.

### Shared primitives required

- **Ability objects on the stack** with id, type, controller, source object, source
  color, modes and chosen X.
- **Activated abilities with tap+mana costs** and summoning-sickness enforcement.
- **Copy-ability effect** that duplicates an ability object, preserves source/choices,
  supports optional re-targeting and handles “can’t be copied”.
- **Source color evaluation** in all zones and LKI.
- **Stack ordering and priority** with ability resolution.
- **Mana-ability exemption** for targeting.

---

## 1098. Hard Evidence

- **scryfall_id:** `501599d6-1072-4124-b05d-01f96de153f3`
- **Cost / CMC:** `{U}` / 1
- **Type line:** Sorcery
- **Colors / identity:** blue / `U`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Investigate
- **Rarity / set:** common / Modern Horizons 2 (MH2 46)
- **Oracle text:**

> Create a 0/3 blue Crab creature token.
> Investigate. (Create a Clue token. It's an artifact with "{2}, Sacrifice this token: Draw a card.")

### Abilities, triggers, statics and choices

1. **Sorcery timing.** Hard Evidence can be cast only during its controller’s main
   phase, when the stack is empty, on that player’s turn (unless an effect allows
   otherwise). It is not an instant.

2. **First effect: create a 0/3 blue Crab creature token.** The token is a creature
   token with:
   - name Crab (a token name; the subtype is Crab),
   - color blue,
   - power 0, toughness 3,
   - no abilities,
   - no mana cost (mana value 0).
   It is created under the spell controller’s control. Token creation is not targeted
   and can be replaced or doubled by replacement effects. The token enters the
   battlefield, so enters-the-battlefield triggers apply, and it is a creature for all
   purposes (it can attack/block if it has toughness 3; 0 power deals no combat damage).

3. **Second effect: Investigate.** Investigate is a **keyword action** (CR 701), not a
   keyword ability and not a triggered ability. On resolution it creates one Clue token
   under the controller’s control:
   - colorless artifact token named Clue, subtype Clue,
   - no mana cost (mana value 0),
   - ability: “{2}, Sacrifice this token: Draw a card.” This is an activated ability of
     the token; it is not a mana ability and uses the stack. `{2}` and sacrificing the
     token are costs; the draw is the effect. It can be activated any time its
     controller has priority. If the draw is attempted from an empty library, the player
     loses the game. If the ability is countered after the sacrifice, the token stays
     sacrificed and no card is drawn. If the token is destroyed in response, the
     sacrifice already happened, so the draw still resolves (the effect does not depend
     on the token still existing).
   - Investigate can be replaced by effects that modify investigating; each investigate
     instruction creates one Clue unless replaced.

4. **Order and interaction.** The spell’s instructions resolve in order: create the
   Crab, then investigate. Both are mandatory. If the Crab creation is replaced/doubled/
   prevented, the investigate still happens. If the spell is copied, the copy performs
   both instructions again (creating another Crab and another Clue). If the spell is
   countered, neither happens. The Crab and Clue are separate objects; the Clue is not a
   creature and the Crab has no Clue ability.

5. **No other choices.** No targets, no modes, no X, no additional costs. The only
   post-resolution choices involve activating the Clue’s ability later.

### Human (H) requirements

- Token factory must build a 0/3 blue Crab (name/subtype, color, P/T, no abilities) and
  a colorless Clue artifact with its real sacrifice-draw ability, not the hardcoded
  white 1/1 Spirit Soldier or Treasure.
- Resolve both instructions in order; handle token-creation replacement/doubling and
  investigate replacement; make the Clue ability activatable from the battlefield with
  `{2}` + sacrifice and a real draw (including empty-library loss).
- Enforce sorcery timing for the spell itself.

### Bot (B) requirements

- The bot needs real token creation and investigate; its current engine has no tokens
  and no keyword actions.
- It must create the correct Crab and Clue and be able to activate Clue later with the
  shared draw/cost resolver, valuing the card draw.
- It must not substitute a Spirit Soldier/Treasure or a flat “draw a card” for the
  actual token behavior.

### Shared primitives required

- **Token factory** with arbitrary descriptors: name, types/subtypes, colors, P/T,
  abilities, artifact/creature, mana value 0.
- **Investigate keyword action** and the **Clue token** definition (including its
  activated sacrifice-draw ability).
- **Activated abilities with sacrifice-as-cost** and **draw with empty-library loss**.
- **Replacement effects** for token creation and investigate.
- **Sorcery timing** enforcement.

---

## 1099. Costume Closet

- **scryfall_id:** `23a623f0-2b7b-4e9b-84e3-9e7406b569c8`
- **Cost / CMC:** `{1}{W}` / 2
- **Type line:** Artifact
- **Colors / identity:** white / `W` (it is a colored artifact; the `{W}` in its cost
  makes it white)
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** uncommon / Marvel Super Heroes Commander (MSC 770)
- **Oracle text:**

> This artifact enters with two +1/+1 counters on it.
> {T}: Move a +1/+1 counter from this artifact onto target creature you control. Activate only as a sorcery.
> Whenever a modified creature you control leaves the battlefield, put a +1/+1 counter on this artifact. (Equipment, Auras you control, and counters are modifications.)

### Abilities, triggers, statics and choices

1. **Color and type.** Costume Closet is a white artifact (colored because of the `{W}`
   in its mana cost). It is not a creature. Its +1/+1 counters do not give it P/T, but
   they are real +1/+1 counters that can be moved and that make it “have counters” for
   modified checks if it ever becomes a creature. Its color matters for effects that
   care about white permanents or protection from white.

2. **“Enters with two +1/+1 counters” is a replacement effect.** This is a
   self-replacement effect applied as the artifact enters the battlefield (CR 614.1c),
   not a triggered ability. It applies from any zone and under any controller. It
   combines with other enters-with-counters effects (additional counters add; doubling
   effects double; “enters with no counters”/“instead” replacements can replace it). A
   token copy of Costume Closet copies the copiable ability and enters with two
   counters. If Costume Closet is itself a copy of another permanent, it uses the copied
   object’s copiable values (and loses this ability unless the copied object has it).

3. **`{T}` activated ability: move one +1/+1 counter.**
   - Cost: `{T}` (tap this artifact). Since it is an artifact, not a creature,
     summoning sickness does not apply; it can be activated the turn it enters if
     untapped.
   - Timing: “Activate only as a sorcery” means only during the controller’s main
     phase, when the stack is empty, on that player’s turn. It cannot be activated in
     response to a spell/ability, during combat, or on another player’s turn.
   - Target: “target creature you control.” Exactly one creature controlled by the
     ability’s controller, chosen at activation. Shroud prevents targeting; hexproof
     does not prevent the controller from targeting their own creature. If the creature
     is no longer a creature you control at resolution, the target is illegal and the
     ability does not resolve (the counter stays on the artifact).
   - Effect: **move** one +1/+1 counter from Costume Closet onto the target. Moving is a
     single instruction: remove one +1/+1 counter from the artifact and put one +1/+1
     counter on the target. If the artifact has no +1/+1 counters when the ability
     resolves, nothing happens (the ability still resolved; it just cannot move a
     counter). Because the counter is not a cost, the ability can legally be activated
     with zero counters; it simply does nothing. If the artifact gained counters between
     activation and resolution, one is moved. If the artifact has left the battlefield
     (or is phased out/treated as not existing) at resolution, there is no counter to
     move and nothing happens.
   - Moving a counter is an event: effects that trigger on a counter being removed from
     the artifact and on a counter being put on the creature apply; counter-putting
     replacement effects (doubling, “can’t have counters”, etc.) apply to the
     destination. The move is not a “may”; if the target is legal and a counter is
     available, the counter must move.
   - Each activation moves only one counter, and the tap cost means one activation per
     untap. Untapping effects can allow more.

4. **Leaves-the-battlefield trigger for modified creatures.**
   - Trigger event: a creature you control that is **modified** leaves the battlefield.
     “Leaves the battlefield” covers every battlefield-to-other-zone change (dies,
     exile, bounce, tuck, sacrifice, replacement exile, etc.). Phasing out does not
     leave the battlefield and does not trigger.
   - Modified uses CR 700.9: one or more counters of any kind, or an attached Aura or
     Equipment. Evaluate the creature’s state as it last existed on the battlefield
     (last known information) at the moment it left. If it was modified and controlled
     by you then, the trigger fires. If it was not modified or not controlled by you at
     that moment, it does not.
   - Control is checked at the leave event. A creature that changed controllers and then
     left is evaluated under its controller at leave; a simultaneous control change and
     leave uses LKI.
   - The trigger is mandatory and goes on the stack after the leave event. It triggers
     once per modified creature; a board wipe that removes several modified creatures
     you control creates several separate triggers. All are controlled by you, so you
     choose their relative order when putting them on the stack.
   - On resolution, put one +1/+1 counter on Costume Closet. If Costume Closet is no
     longer on the battlefield (or is phased out/treated as not existing), nothing
     happens; the trigger still resolves but cannot find the permanent. If Costume
     Closet is still there, put the counter (replacement effects apply).
   - Costume Closet itself is normally an artifact, not a creature, so it is not
     normally a “modified creature.” If an effect animates it and it is modified (it
     already has +1/+1 counters, which makes it modified), its own leave event can
     trigger this ability, but on resolution it is gone, so no counter is put unless
     another effect keeps it around. Multiple Costume Closets each trigger separately.
   - Tokens that leave still trigger (they cease to exist after leaving). If a modified
     creature is exiled instead of dying, it still left and triggers. If a modified
     creature is put into the command zone via commander replacement, it still left.
   - The trigger does not target and does not care how the creature left.

5. **Choices.** The move ability’s target. The trigger has no choices and is mandatory.
   There is no “may” anywhere.

### Human (H) requirements

- Implement enters-with-counters as a replacement, so the Closet starts with two
  +1/+1 counters (the current `getInitialBattlefieldCounters` only handles planeswalker
  loyalty, so it currently starts at zero).
- Display the artifact’s +1/+1 counters separately from other counters; offer the
  move ability only at sorcery timing, with a legal “creature you control” target, and
  move exactly one counter on resolution (including the zero-counter no-op).
- Track the modified predicate for every creature you control and fire the
  leaves-the-battlefield trigger from LKI, one trigger per modified creature, with
  correct stacking and the “Closet gone at resolution → no counter” case.
- Respect counter-putting/removal replacement effects and the colored-artifact status.

### Bot (B) requirements

- The bot needs typed +1/+1 counters, counter movement and enters-with-counters on
  artifacts; its scalar `counters` and current casting path cannot do this.
- It must activate the move ability at sorcery timing to grow its best creature (or
  keep counters on the Closet), using the shared resolver.
- It must run the modified-creature LTB trigger for its own creatures and put counters
  on the Closet, with the same LKI/controller checks as H.
- No bot-only tracking of “modified” or counter movement.

### Shared primitives required

- **Typed counters** (+1/+1) and **counter movement** as a remove+put event, with
  replacement effects on both sides.
- **Enters-with-counters replacement effects** (self-replacement, additive, doubling,
  “instead” replacements).
- **Modified predicate** using current state and LKI.
- **Leaves-the-battlefield triggers** with per-object events, LKI, controller checks,
  and source-existence checks at resolution.
- **“Activate only as a sorcery”** timing restriction on activated abilities.
- Colored-artifact handling (color from colored mana cost).

---

## 1100. Pest Control

- **scryfall_id:** `e7a56859-1946-47bc-8316-07ab7d0554ec`
- **Cost / CMC:** `{W}{B}` / 2 (cycling `{2}`)
- **Type line:** Sorcery
- **Colors / identity:** black, white / `B,W`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Cycling
- **Rarity / set:** mythic / Star Trek Commander (TRC 477)
- **Oracle text:**

> Destroy all nonland permanents with mana value 1 or less.
> Cycling {2} ({2}, Discard this card: Draw a card.)

### Abilities, triggers, statics and choices

1. **Sorcery timing.** Pest Control can be cast only during its controller’s main
   phase, when the stack is empty, on that player’s turn (unless an effect allows
   otherwise).

2. **Mass destruction, no targets.** “Destroy all nonland permanents with mana value 1
   or less” affects every permanent that matches at resolution. It does not target, so
   hexproof, shroud and protection do not stop it (protection prevents damage,
   enchanting/equipping/fortifying and targeting, not a non-targeted destroy). It can
   destroy the caster’s own permanents as well as opponents’. Permanents that enter
   after resolution are not affected. The spell itself is not a permanent and is not
   affected.
   - “Nonland permanent”: a permanent that is not a land. A permanent that is both a land
     and another type (artifact land, land creature) is a land and is **excluded**.
   - “Mana value 1 or less”: mana value 0 and 1 qualify. Mana value is computed from the
     permanent’s mana cost (X counts as 0 on a permanent; cost reductions do not change
     printed mana value). Tokens with no mana cost are 0. Face-down permanents
     (morph/manifest) have no mana cost and are 0 unless a rule says otherwise.
   - Double-faced cards: a transforming double-faced permanent uses its front face’s
     mana value even when transformed (CR 202.3b); a modal double-faced permanent uses
     the face that is up. A face with no mana cost is 0 (tokens, face-down permanents,
     and modal faces with no cost; a transforming DFC is the 202.3b exception). Copies
     use the copied object’s copiable mana value (a copy of a token with no mana cost is
     0). Split cards on the battlefield are not a normal case, but the engine must
     compute the correct
     characteristic for every supported card shape.
   - A permanent whose mana cost is `{0}` or has only generic/colored symbols totalling
     0 or 1 qualifies; a permanent with an empty mana cost qualifies as 0.
   - Mana value is a characteristic and is not changed by what was actually paid or by
     cost modifiers.

3. **Destruction is a simultaneous event with replacements.** All matching permanents
   are destroyed simultaneously. Per permanent:
   - **Indestructible** is a keyword ability with a replacement effect: an indestructible
     permanent is not destroyed; it stays on the battlefield and is not “destroyed” for
     triggers.
   - **Regeneration** shields replace the destruction (tap, remove from combat, remove
     damage) and the permanent is not destroyed. The shield is used up.
   - **Shield counters** replace the destruction by removing a shield counter, and
     **totem armor** on an Aura replaces the destruction of the enchanted permanent by
     destroying the Aura. Neither is “destroyed” for trigger purposes.
   - Other “if it would die/be destroyed, exile/return/etc. instead” replacement effects
     apply.
   - The event is one destruction event; replacement effects are chosen/ordered
     correctly per permanent.
   - After the destruction, leaves-the-battlefield/dies triggers fire for each permanent
     that actually left, with APNAP ordering and LKI. “When this is destroyed” triggers
     fire only for permanents actually destroyed, not for indestructible/regenerated
     ones.
   - If a permanent is a token, it ceases to exist after leaving; dies triggers still
     see it.

4. **Cycling {2}.** As on Yoked Plowbeast: an activated ability that functions only in
   the owner’s hand, cost `{2}` plus discarding this card, effect draw a card, instant
   speed, uses the stack, not a mana ability. The empty-library loss, commander
   replacement and discard replacement rules all apply. There is no “when you cycle”
   trigger on this card.

5. **Choices.** None for the destruction effect (no targets, no modes, no “may”). The
   only choice is whether to cast the spell or cycle the card.

### Human (H) requirements

- Enforce sorcery timing. On resolution, compute the matching set (nonland permanents
  with mana value ≤ 1) across all seats, then destroy them simultaneously through the
  real destruction pipeline with indestructible/regeneration/replacement handling.
- Compute mana value correctly for tokens, face-down permanents, copies and
  double-faced cards; exclude lands even when they have other types.
- Fire dies/leaves triggers after the event with correct APNAP ordering.
- Offer cycling from hand at instant speed with `{2}` + discard and a real draw.

### Bot (B) requirements

- The bot needs real mass removal, not its current single-target `removal` effect. It
  must destroy all matching permanents in every seat, including its own, using the
  shared destruction resolver.
- It must compute mana value with the same rules (tokens, face-down, copies, DFCs) and
  must not approximate “cheap permanents” by CMC alone from the catalog.
- It must be able to cycle Pest Control when the mass removal is not useful, using the
  shared cycling resolver.
- No bot-only mass-removal heuristic that diverges from H.

### Shared primitives required

- **Mana value computation** for every card shape (printed cost, X=0, tokens, face-down,
  copies, transforming/modal DFCs, split/adventure).
- **Mass destruction event** with simultaneous per-permanent replacement handling
  (indestructible, regeneration, “instead” effects) and post-event leave/dies triggers.
- **Type filtering** (“nonland permanent”) across all types and multi-type permanents.
- **Cycling** (hand activated ability, discard cost, draw) shared by both seats.
- **Sorcery timing** enforcement.

---

## Cross-cutting gaps exposed by this slice

These ten cards are small individually but together require a large share of the engine
that does not exist yet. None may be implemented as a bot-only approximation.

1. **Ability taxonomy and current ability sets.** TL;DR needs a curated CR 702 keyword
   list (with variants), the ability-word and keyword-action lists, and a per-permanent
   *current* ability set built from printed text plus continuous grants/removals. A
   regex over Oracle text cannot answer “has any abilities other than keywords”.

2. **Typed counters and counter events.** Sporoloth Ancient (spore), Costume Closet
   (+1/+1 movement and enters-with replacement), and Ian (any counter makes modified)
   need a counter store keyed by kind, counter add/remove/move events, and replacement
   effects. The current single scalar `counters` conflates +1/+1 with loyalty and cannot
   represent spore counters at all.

3. **Token factory with arbitrary descriptors.** Saproling (1/1 green), Food (artifact
   with an activated sacrifice ability), Crab (0/3 blue), and Clue (artifact with a
   sacrifice-draw ability) are all destroyed by `buildTokenCard`, which hardcodes a
   white 1/1 Spirit Soldier or a Treasure. A descriptor-driven factory (name,
   types/subtypes, colors, P/T, abilities, mana value 0, tapped) is required, shared by
   both seats.

4. **Ability objects on the stack and copy effects.** Abstruse Archaic needs abilities
   as first-class stack objects with controller, source, source color, type, modes and
   chosen X, plus a copy effect with optional re-targeting. `trigger-stack.ts` is an
   unwired triggered-only skeleton with no targets/copies/replacement support.

5. **Triggered-ability engine, real.** Upkeep (Sporoloth), end step (Rocco), attack with
   intervening-if (Ian), and leaves-the-battlefield with LKI (Costume Closet) all need a
   real trigger engine with APNAP ordering, trigger ownership by the controller at
   trigger time, intervening-if rechecks, target selection at placement, optional
   payments and LKI. `parsePhaseTriggers` is display-only and extracts none of these.

6. **Linked abilities and play-from-exile permissions.** Rocco’s end-step trigger links
   a specific exiled card to a specific player and grants a timed permission to play it,
   plus a trigger on playing/casting from exile. This needs exile-linked objects,
   durations tied to a player’s next end step, normal play/cast rules from exile, land
   drops, timing, alternative costs, and multi-player per-seat permissions. Nothing in
   the tree supports it.

7. **Cost payment beyond printed mana.** Pack’s Favor’s convoke (tap creatures, `{1}` or
   a color, hybrid/two-brid/Phyrexian interactions), Yoked Plowbeast/Pest Control’s
   cycling (`{2}` + discard), Hard Evidence’s investigate (no cost but a keyword
   action), and the Clue/Food sacrifice abilities all need one shared cost pipeline that
   separates cost from effect, supports non-mana costs (tap, discard, sacrifice, remove
   counters) and validates before activation.

8. **Modified predicate and LKI.** Ian the Reckless and Costume Closet need CR 700.9’s
   modified test (any counters, attached Auras/Equipment) on current state and on last
   known information. There is no `modified` helper today.

9. **Damage as a first-class event.** Ian needs “any target”, damage dealt by a specific
   source with its properties (deathtouch, lifelink, infect, wither, prevention,
   replacement), multiple recipients in one event, and LKI for power. The current
   `damage` tag only subtracts life from the first opponent and cannot target a chosen
   creature/planeswalker/battle or apply source properties.

10. **Mana value and mass destruction.** Pest Control needs mana value across every card
    shape and a simultaneous mass-destroy event with indestructible/regeneration/
    replacement and post-event triggers. The current `destroy_or_exile_target` tag logs
    in the effect batch, and the separate single-target UI cannot express a simultaneous
    mass event.

11. **Continuous effects, layers and durations.** Pack’s Favor’s +3/+3 until end of turn,
    Sporoloth’s ability grant, Costume Closet’s enters-with counters, and keyword
    enforcement (vigilance, cycling, convoke) all need CR 613 layers, ability grants,
    duration cleanup and source-linked effects. The current model is printed values plus
    a scalar counter bonus.

12. **Multiplayer seat parity.** Rocco’s “each player” exiles, per-player permissions,
    and trigger ownership require the human and every bot seat to share the same
    zone/permission/trigger model. The bot’s reduced `SpellEffect` catalog cannot
    express any of it.

## Verification

- Rows were read with `sed -n '1092,1101p' database/card-rules/coverage.csv` (data rows
  1091–1100; header excluded), confirming exactly the ten names/scryfall_ids in the
  table above with no neighbours. All ten have `batch = 11` and `status = pending`.
- Each scryfall_id was resolved in `storage/app/database.sqlite` (table `cards`) via a
  read-only `node:sqlite` script; all ten resolved to exactly one row.
- Oracle text, type lines, costs, CMC, colors, color identity, P/T, rarity, set and
  collector number quoted above are copied verbatim from those catalog rows.
- This file is audit-only. No application code, ledger row, parser or test was changed.
