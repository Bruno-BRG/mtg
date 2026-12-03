# Batch 011 — slice 03 audit (data rows 1021–1030)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and the
bot seat (**B**). An audit is not an implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1021–1030 excluding
  the header (batch 11, slice 3; CSV lines 1022–1031). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 11` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a scratchpad script. Name, mana cost, CMC, type line, Oracle text,
  colors, color identity, P/T, loyalty, rarity, set and keywords were read from that
  table by `scryfall_id`. All ten resolved to exactly one row; no duplicates, no misses.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Verification discipline:** an `audited` row only records that the Oracle text was
  read and the required mechanics were written down. It does not mean any of it exists.

Rows covered (verified with `sed -n '1022,1031p' database/card-rules/coverage.csv`):

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 1021 | Lantern Flare | `dfd59300-7b5c-4263-a7fd-775c9fcb05ad` | VOW 23, rare |
| 1022 | Trusty Retriever | `e3433832-028d-41d7-9d69-0dc68b8e2479` | J25 274, common |
| 1023 | Leering Onlooker | `dc687588-9c57-411d-b666-b9699949d48f` | MKM 91, uncommon |
| 1024 | Bloodrock Cyclops | `128f37ff-eb63-4417-87c2-96a3a026fcf4` | JMP 297, common |
| 1025 | Crystal Carapace | `e1888c61-dc2d-4a33-9ba4-439d97f490be` | MOM 183, common |
| 1026 | Ravenous Intruder | `289d6da8-9cfe-4c1b-90c9-477a743f6d62` | 2XM 141, uncommon |
| 1027 | Thoughtcutter Agent | `8c9af048-43c2-44ff-9ca0-2a81609a4e91` | ALA 201, uncommon |
| 1028 | Knacksaw Clique | `22353590-f248-460e-a1a5-0b7431a4c82d` | SHM 42, rare |
| 1029 | Tithe Drinker | `35e22f03-55f1-449a-b8c1-6ad9f92c55ed` | C17 200, common |
| 1030 | Prying Eyes | `eb58d7ba-ba86-433e-8f1e-3f492c380796` | CMR 86, common |

## Shared primitive inventory (observed in this tree)

"Existing" is reusable, "Partial" is a card- or seat-specific approximation, "Missing"
must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` splits on `//`, parses front faces only, and handles
    generic, the five colors, `{C}`, `{X}` (sets `hasX` but never chooses or spends X),
    ordinary hybrid `{W/U}`, two-brid (`{2/W}` folded into generic) and Phyrexian
    (`{W/P}` counted as one colored pip). It has no representation for an alternative
    cost, a chosen X value, or a hybrid *payment* decision at cast/activation time.
  - `canPayMana` / `spendMana` / `trySpendMana` spend a parsed printed cost from a
    `ManaPool`. They do not model alternative costs, additional costs, or optional
    payments.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Trample, Haste, Exalted,
    Dash, Defender, …). It does not enforce any keyword.
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no layer system, no typed
    counter store, and no "until end of turn" modifier list.
  - `isInstantSpeed` / `isPermanentCard` split on `//` and use the front face.
  - `getTargetingSpec` covers only destroy/exile/bounce/fixed-damage for instants and
    sorceries. It cannot express "target creature or planeswalker", "target artifact or
    enchantment card in your graveyard", "target player", "target opponent", dynamic-X
    damage, or optional/modal targets.
  - `parsePhaseTriggers` recognises upkeep/end-step sentences and only extracts fixed
    draw/life/scry/proliferate; it is display-only and never put on the stack.
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell.
    It is zone-, trigger-, duration-, mode- and source-blind and scans the whole Oracle
    text. It will tag parts of several cards in this slice incorrectly (see each card).
- `resources/js/pages/Tables/Show.tsx`
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty.
  - `castSpell` applies `parseCardEffects` to a permanent as one inline ETB; there is no
    trigger object and nothing can be responded to. Non-permanents go on a manual stack
    and `applyEffectsBatch` runs the tagged list on resolution.
  - `buildTokenCard` hardcodes a white 1/1 Spirit Soldier (or a Treasure); every other
    token descriptor (two black 1/1 flying Bats, tapped) is ignored.
  - No state-based-action pass, no owner-vs-controller tracking, no continuous-effect
    list, no durations, no layered P/T, no counter kinds, no keyword grants, no delayed
    triggers, no phase-trigger engine, no Aura attachment model, no cycling, no ward, no
    cleave, no extort, no lifelink enforcement, no must-attack enforcement.
- `resources/js/lib/botEngine.ts`
  - `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`,
    `floatingMana`. `botPower`/`botToughness` = parsed integer + scalar counters.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
    spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only). There is no trigger stack, no
    tokens, no keyword actions, no typed counters, no layers, no alternate costs, no
    optional payments and no delayed triggers.
- `resources/js/lib/cardRules/*` — narrow, card-specific modules (`battlefield-entries`,
  `bloom-tender`, `chosen-mana`, `equipment`, `filtered-mana`, `fixed-mana`,
  `land-search`, `mana-activation`, `recursion-power`, `restricted-mana`, `rhonas`,
  `trigger-stack`, `xenagos`). `trigger-stack.ts` models `PendingTrigger`/`StackEntry`/
  `apnapOrder`/`putTriggersOnStack` for *triggered* abilities only and is not wired into
  either seat.

The cross-cutting gaps this slice exposes are collected at the end of this file.

---

## 1021. Lantern Flare

- **scryfall_id:** `dfd59300-7b5c-4263-a7fd-775c9fcb05ad`
- **Cost / CMC:** `{1}{W}` / 2 (cleave cost `{X}{R}{W}`)
- **Type line:** Instant
- **Colors / identity:** white / `R,W`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Cleave
- **Rarity / set:** rare / Innistrad: Crimson Vow (VOW 23)
- **Oracle text:**

> Cleave {X}{R}{W} (You may cast this spell for its cleave cost. If you do, remove the words in square brackets.)
> Lantern Flare deals X damage to target creature or planeswalker and you gain X life. [X is the number of creatures you control.]

### Abilities, triggers, statics and choices

1. **Cleave is an alternative cost plus a rules-text edit (CR 702, Cleave).** As the
   spell is cast its controller chooses **one** of two ways to pay: the printed cost
   `{1}{W}` or the cleave cost `{X}{R}{W}` with a declared `X`. Both are choices made
   before the spell goes on the stack. If cleave is chosen, the words in square brackets
   are removed for that cast, so the spell's text becomes
   "Lantern Flare deals X damage to target creature or planeswalker and you gain X life."
   The alternative cost does **not** change the card's color: the spell is white for
   protection, targeting and color-based effects, even though red mana is used to pay
   the cleave cost. Color identity stays `R,W` only for deck construction.

2. **X has two completely different sources.**
   - Normal cast (`{1}{W}`): X is defined by the spell's remaining text, "X is the
     number of creatures you control." It is **not** a cost and is not locked at cast;
     it is recalculated **when the spell resolves**, using the number of creatures the
     spell's controller controls at that moment. Creatures that entered or left in
     response change X. (A token, a face-down creature and a creature controlled by the
     caster all count if controlled at resolution.)
   - Cleave cast (`{X}{R}{W}`): the bracket sentence is removed, so X is fixed by the
     value chosen and paid for at cast time. Mana value is `X + 2`; X may be 0. X is
     locked; later creature-count changes are irrelevant.

3. **Target.** Exactly one target, chosen at cast: "target creature or planeswalker."
   - It can be any player's creature or planeswalker, including the caster's own.
   - Target legality is checked at cast and again at resolution. If the target is
     illegal then (hexproof/protection/shroud gained, no longer a creature or
     planeswalker, phased out, etc.), the spell does not resolve: **no damage and no
     life gain**. If there are no legal targets available, the spell cannot be cast.
   - Protection from white makes a permanent an illegal target (the spell is white);
     protection from red does not, despite the red cleave payment.
   - Ward on the target triggers if the caster is an opponent of the target's
     controller; the caster must pay the ward cost or the spell is countered. Ward does
     not trigger when the caster targets their own permanent.
   - Hexproof/shroud block targeting from the appropriate players; they do not make the
     spell fizzle after it is legally cast unless the target gains the ability later.

4. **Damage.** On resolution the spell deals X damage to the target as a single damage
   event from a white instant source.
   - To a creature: damage is marked on it. This is ordinary damage (no deathtouch, no
     lifelink on the spell), so it participates in the shared indestructible,
     damage-prevention, damage-replacement, -X/-X and state-based-action handling. A
     creature with toughness reduced to 0 or lethal marked damage dies (unless
     indestructible) as an SBA.
   - To a planeswalker: damage removes that many loyalty counters. If loyalty reaches 0,
     the planeswalker is put into its owner's graveyard as an SBA. Damage to a
     planeswalker does not affect its controller's life. A permanent that is both a
     creature and a planeswalker needs the shared damage resolver to handle the dual
     type correctly rather than picking one branch.
   - If the damage is prevented or replaced, the life gain below still happens (it is a
     separate instruction, not a rider on damage dealt).

5. **Life gain.** The caster gains X life. This is life gain, not lifelink and not
   damage-based: it happens even if the damage is prevented, overkills, or is dealt to a
   planeswalker. It is a separate simultaneous instruction in the same resolution; life
   gain replacement effects ("if you would gain life, instead…") apply.

6. **Amounts of 0.** Normal cast while controlling no creatures, or a cleave with
   `X = 0`, are both legal: the spell still requires a legal target, deals 0 damage and
   gains 0 life. The target is still targeted and ward still triggers.

7. **Copies and cast-trigger interactions.** A copy of the spell copies the cast mode
   (normal vs cleave) and, for cleave, the chosen X. Casting the spell triggers "whenever
   you cast a spell" abilities, extort (see 1029) and storm-style counts; none of that is
   modeled today. Being an instant, it can be cast in response and its own trigger
   ordering matters.

### Human (H) requirements

- Present the **cast-mode choice** (normal vs cleave) and, for cleave, an X picker that
  shows the resulting mana cost (`{X}{R}{W}`, mana value X+2). Disable cleave if the
  player cannot produce `{R}{W}` plus X.
- For normal cast, show the live X = current creature count and make clear it can
  change before resolution; for cleave, show the locked X.
- Require one target that is a creature or planeswalker on any battlefield, honor
  hexproof/shroud/protection, run ward triggers, and handle "target became illegal →
  fizzle (no damage, no life)".
- Apply damage with the shared damage resolver (marked damage, indestructible,
  planeswalker loyalty, prevention/replacement) and apply life gain separately even if
  damage is prevented.
- Offer the spell legally at instant speed and record which mode/cost was actually paid.

### Bot (B) requirements

- Decide normal vs cleave and, for cleave, choose X as part of casting; pay from the
  shared colored mana pool (red and white are required for cleave; generic X).
- Choose a target with the same legality rules as the human path, including not
  targeting through hexproof/protection, and evaluate ward cost versus value.
- Compute X correctly: read the board for normal casts at resolution, not at cast; use
  the paid value for cleave. Never approximate "number of creatures you control" as the
  bot's own fixed list if tokens/other players' permanents exist.
- Use the same damage and life-gain resolver as **H**; do not hardcode "burn spell
  deals fixed damage to face."

### Shared primitives required

- Alternative cost with **rules-text bracket removal** and a cast-mode record on the
  stack object (also needed by cleave-style cards generally).
- Chosen-X-at-cast plumbing (`X` value, cost calculation `X + generic + colored`) on top
  of the existing `hasX` flag; dynamic text-defined X evaluated at resolution.
- Targeting that can be "creature **or** planeswalker" with per-type damage handling.
- Ward trigger handling (shared with 1025), damage prevention/replacement, life gain,
  planeswalker loyalty loss, and a single damage/life resolver used by both seats.

---

## 1022. Trusty Retriever

- **scryfall_id:** `e3433832-028d-41d7-9d69-0dc68b8e2479`
- **Cost / CMC:** `{3}{W}` / 4
- **Type line:** Creature — Dog
- **Colors / identity:** white / `W`
- **Power / toughness:** 2 / 3
- **Keywords (catalog):** none
- **Rarity / set:** common / Foundations Jumpstart (J25 274)
- **Oracle text:**

> When this creature enters, choose one —
> • Put a +1/+1 counter on this creature.
> • Return target artifact or enchantment card from your graveyard to your hand.

### Abilities, triggers, statics and choices

1. **Enter-the-battlefield triggered ability.** It triggers whenever Trusty Retriever
   enters the battlefield from any zone (hand, graveyard, exile, library, command zone)
   and whenever a token copy of it enters. It is put on the stack after the permanent is
   on the battlefield, so both players get priority and can respond. If the Retriever
   leaves the battlefield before the trigger resolves, the trigger still resolves (it is
   already on the stack).

2. **Modal choice.** "Choose one —" is a mode choice made as the trigger is put on the
   stack, by the player who controls the trigger (normally the Retriever's controller at
   the time it entered; if it entered under another player's control, that player
   chooses). Exactly one of the two modes is chosen per instance. If the trigger is
   copied, the copy's controller chooses its own mode. Multiple Retrievers each trigger
   and choose independently.

3. **Mode 1 — +1/+1 counter.** Put a +1/+1 counter on "this creature" (the source
   object). This is not a target; the counter goes on the source even if another player
   controls it. If the source has left the battlefield by resolution, nothing happens
   (there is no object to put the counter on). The counter is a typed +1/+1 counter, not
   a generic scalar; it interacts with proliferate, "counters on" checks and P/T layers.
   If the source is no longer a creature (e.g., an effect removed its creature type), the
   counter is still put on it; P/T only applies while it is a creature.

4. **Mode 2 — return an artifact or enchantment card from your graveyard to your hand.**
   - **Target:** exactly one card in the graveyard of the player who controls the
     trigger ("your graveyard"), chosen when the trigger goes on the stack. The card must
     be an artifact card, an enchantment card, or both (artifact creature, enchantment
     creature, Aura, Equipment, Vehicle, etc.). It is a **card**, not a permanent, and
     it must be in that graveyard at target selection.
   - **Legality at resolution:** if the target has left the graveyard (exiled, returned
     to hand, shuffled in) or is otherwise no longer an artifact/enchantment card in that
     graveyard, the ability does not resolve: nothing is returned. If the graveyard holds
     no artifact/enchantment card, this mode cannot be chosen (a mode that requires
     targets cannot be selected with zero legal targets).
   - **Effect:** move the card from the graveyard to its owner's hand. It is a zone
     change to hand, so "when a card is put into your hand" / "whenever a card leaves
     your graveyard" triggers apply.
   - The ability does **not** depend on the Retriever remaining on the battlefield; mode
     2 still returns the card if the Retriever died in response, because the target is in
     the graveyard and the ability is independent of its source after triggering.

5. **Mode/target coupling edge cases.** A mode with a target may not be chosen if there
   is no legal target at the moment modes are chosen. Since mode 1 never needs a target,
   the ability can always be put on the stack; if the graveyard has no artifact or
   enchantment card, only mode 1 is legal. If mode 2 is chosen and the target becomes
   illegal, the whole ability does nothing (it does not fall back to mode 1).

6. **Owner vs controller.** "Your graveyard" means the graveyard of the controller of
   the ability (the player who controls the Retriever when it enters). If a Retriever
   enters under an opponent's control (e.g., reanimated by them), that opponent chooses
   the mode and returns a card from *their* graveyard.

### Human (H) requirements

- On entry, open a modal prompt with both modes, disabling mode 2 when no artifact or
  enchantment card exists in the controller's graveyard.
- For mode 2, show only legal graveyard cards and require a target; apply the
  "target left the graveyard → fizzle" rule.
- For mode 1, put a real +1/+1 counter on the source (typed counter), and do nothing if
  the source has left the battlefield.
- Let the opponent respond between the trigger and resolution.

### Bot (B) requirements

- Choose a mode with the same legality gate. Heuristic: prefer mode 2 when a valuable
  artifact/enchantment is in its graveyard and the +1/+1 is not needed for a block/race;
  otherwise mode 1. The choice must be explicit and logged.
- Track its own graveyard as legal targets and use the same zone-move code as **H**.
- Never assume "artifact or enchantment" means only noncreature artifacts; artifact
  creatures and Auras are legal.

### Shared primitives required

- Generic **ETB trigger** object with modal mode selection and a per-mode target spec.
- Typed +1/+1 counters (replacing the single scalar `counters`).
- Graveyard card targeting with a type filter and resolution-time revalidation.
- Zone move graveyard → hand shared by both seats.

---

## 1023. Leering Onlooker

- **scryfall_id:** `dc687588-9c57-411d-b666-b9699949d48f`
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Vampire
- **Colors / identity:** black / `B`
- **Power / toughness:** 1 / 3
- **Keywords (catalog):** Flying
- **Rarity / set:** uncommon / Murders at Karlov Manor (MKM 91)
- **Oracle text:**

> Flying
> {2}{B}{B}, Exile this card from your graveyard: Create two tapped 1/1 black Bat creature tokens with flying.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** On the battlefield, Leering Onlooker can't be blocked except
   by creatures with flying or reach, and can block a creature with flying. Enforcement
   must be in the shared combat-legality resolver, not a text scan.

2. **Activated ability that functions from the graveyard.** The ability's source is the
   card while it is in a graveyard. It is not a triggered ability and not an ETB; it is
   activated any time its controller has priority, at instant speed, on any player's
   turn.
   - Only the card's owner can activate it (it is in their graveyard; "you" is that
     player). It cannot be activated from any other zone. If the card is not in a
     graveyard, the ability is unavailable.
   - It goes on the stack and can be responded to/countered like any activated ability.
     Last-known information is used if the source is exiled as a cost.

3. **Costs (paid on activation, before the ability resolves).**
   - `{2}{B}{B}`: two generic plus two black. Must be paid from the activator's mana
     pool; no alternative or reduction is printed.
   - **Exile this card from your graveyard**: moving the card from the graveyard to
     exile is part of the cost. It happens immediately; opponents cannot respond by
     removing the card from the graveyard first (priority passes only after costs are
     paid). Because the source leaves the graveyard as a cost, the ability cannot be
     "undone": if the ability is countered (e.g., Stifle-style), the card stays exiled
     and no tokens are created.
   - The ability has no `{T}` cost, so summoning sickness is irrelevant; the card is not
     a permanent at activation time.

4. **Effect on resolution.** Create **two** tokens that are each:
   - 1/1 black creature tokens with subtype **Bat**,
   - **flying**, and
   - **tapped** as they enter the battlefield.
   Tokens are created simultaneously under the activator's control. They are separate
   objects with their own identities, so each has its own flying, can be targeted/
   sacrificed/blocked independently, and each enters tapped (they cannot attack or use
   `{T}` abilities that turn absent haste). Token copies are not cards; if they leave the
   battlefield they cease to exist. Creating them must use the real token descriptor; the
   current `buildTokenCard` hardcodes a white Spirit Soldier or Treasure and would make
   the wrong tokens.

5. **Edge cases.**
   - If the ability is countered, no tokens and the card remains exiled (cost already
     paid).
   - If an effect prevents token creation, nothing is created.
   - If a replacement effect modifies the tokens (e.g., "tokens enter with an additional
     +1/+1 counter"), it applies to each.
   - The tokens are black, so effects keyed to color/creature type see Bat and black.
   - Multiple copies of Leering Onlooker in the graveyard are independent abilities; each
     exiles its own card.
   - The card can be activated at instant speed, including during combat and in response
     to something.

### Human (H) requirements

- Surface the ability in the graveyard view, with the exact cost (`{2}{B}{B}` plus exile
  this card) and a confirmation; pay mana and exile the card atomically as costs.
- Create two distinct tapped black 1/1 Bat tokens with flying, and show them correctly
  (tapped, flying).
- Allow the opponent to respond after activation; if the ability is countered, keep the
  card exiled and create nothing.
- Disable activation if the mana or the graveyard card is unavailable.

### Bot (B) requirements

- Evaluate graveyard activations (not just battlefield ones) and pay `{2}{B}{B}` from the
  shared colored pool.
- Exile the source card as part of the cost and create the same two tokens through the
  shared token factory.
- Understand that the tokens enter tapped and have flying (for later combat/blocking).

### Shared primitives required

- **Graveyard-zone activated abilities** (source lookup + activation UI for both seats).
- Exile-self-from-graveyard as a cost, with cost payment separated from resolution.
- A **token factory** driven by a descriptor (count, name, colors, types, P/T, keywords,
  tapped), replacing the hardcoded Spirit Soldier/Treasure builder.
- Flying enforcement in the shared combat resolver.

---

## 1024. Bloodrock Cyclops

- **scryfall_id:** `128f37ff-eb63-4417-87c2-96a3a026fcf4`
- **Cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Cyclops
- **Colors / identity:** red / `R`
- **Power / toughness:** 3 / 3
- **Keywords (catalog):** none
- **Rarity / set:** common / Jumpstart (JMP 297)
- **Oracle text:**

> This creature attacks each combat if able.

### Abilities, triggers, statics and choices

1. **Static attack requirement, not a trigger.** "This creature attacks each combat if
   able" is a static ability that imposes a **requirement** on the declare-attackers
   step (cf. CR 508.1d). It never uses the stack and cannot be responded to. The active
   player must include it in the set of attackers if it is able to attack; the choice of
   *which* opponent/planeswalker to attack is still free (any legal attack satisfies the
   requirement). It applies in **every** combat, including extra combat phases, and on
   each of its controller's turns.

2. **"If able" is a legality test, re-evaluated at each declare-attackers step.** The
   creature is able only if it could legally be declared as an attacker:
   - it is on the battlefield under that player's control and is a creature;
   - it is **untapped** (a tapped creature can't be declared as an attacker);
   - it is not summoning sick (unless it has haste) — it must have been under its
     controller's control continuously since that player's most recent turn began;
   - no effect says it can't attack (e.g., "can't attack", Defender, pacifism-style
     "can't attack or block", "can't attack alone" while it is the only potential
     attacker, "can't attack unless [cost]" with the cost unpayable, etc.);
   - there is at least one legal attack (a player or planeswalker it may attack). In a
     two-player game the opponent is always available unless an effect prevents
     attacking that player.
   If it is not able, it simply doesn't attack and there is no penalty.

3. **Requirement vs restriction.** Requirements ("attacks if able") and restrictions
   ("can't attack", "can't attack alone", "can't be blocked") combine; a restriction that
   removes all legal attacks makes it not able. Goad and similar "must attack" effects
   are separate requirements that can coexist; all must be satisfied if possible. The
   engine must not treat this as an optional prompt that the player may decline when able.

4. **Timing and state.** The requirement is checked once, during the declare-attackers
   step, after the active player chooses attackers. Tapping it before that step (e.g.,
   with an Icy Manipulator-style effect) makes it unable that combat. Giving it vigilance
   lets it attack and stay untapped; it still must attack. If it enters after declare
   attackers, it does nothing until the next combat.

5. **No other abilities.** It has no triggered or activated abilities. Its only rules
   text is the attack requirement, so `parseCardEffects` has nothing to tag and the card
   is purely a combat-legality concern.

### Human (H) requirements

- In the declare-attackers UI, auto-select/include it whenever it is able, and block
  "confirm attackers" while it is able but excluded (or require an explicit, impossible
  confirmation). Show why it is forced.
- Compute "able" from the real board state: tapped state, summoning sickness/haste,
  attack restrictions, and available legal attacks. Do not rely on the Oracle text scan.
- Do not prompt for a "may attack" choice; it is mandatory when able.

### Bot (B) requirements

- The bot's attack-declaration heuristic must include Bloodrock Cyclops whenever it is
  able, even if its damage heuristic would rather hold back. The bot must evaluate
  ability exactly like **H** (shared helper), then choose a legal attack target.
- If the bot cannot attack with it (tapped/sick/restricted), it may hold it back.
- No separate bot-only rule; the same `mustAttack` predicate and enforcement must run in
  both seats.

### Shared primitives required

- An **attack requirement** flag/parse (separate from restrictions) and a shared
  `canCreatureAttack`/declare-attackers legality helper that already exists partially in
  `mtgRules.ts` (`canCreatureAttack` handles Defender and summoning sickness but has no
  requirement concept).
- A declare-attackers validation pass used by both the human UI and the bot so "must
  attack if able" is enforced identically.

---

## 1025. Crystal Carapace

- **scryfall_id:** `e1888c61-dc2d-4a33-9ba4-439d97f490be`
- **Cost / CMC:** `{3}{G}` / 4 (cycling `{2}`)
- **Type line:** Enchantment — Aura
- **Colors / identity:** green / `G`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** Enchant, Cycling
- **Rarity / set:** common / March of the Machine (MOM 183)
- **Oracle text:**

> Enchant creature
> Enchanted creature gets +3/+3 and has ward {2}.
> Cycling {2} ({2}, Discard this card: Draw a card.)

### Abilities, triggers, statics and choices

1. **Aura spell and attachment.** "Enchant creature" restricts what the Aura can enchant.
   - As a spell it targets one creature (any controller's). The target must be a legal
     creature and must not have protection from green (protection includes "can't be
     enchanted/equipped by Auras of that color" and "can't be targeted by green
     spells"), hexproof/shroud as applicable. If the target is illegal when the Aura
     spell would resolve, the spell doesn't resolve and the card is put into its owner's
     graveyard.
   - On resolution it enters the battlefield attached to that creature. The Aura's
     controller is the player who cast it; the enchanted creature may be controlled by
     anyone.
   - If the enchanted creature leaves the battlefield or stops being a creature, the Aura
     is put into its owner's graveyard as a state-based action (it is attached to an
     illegal object). The same SBA handles an Aura that is on the battlefield but
     unattached. If an effect puts the Aura onto the battlefield without casting it, its
     controller chooses a legal creature to attach it to as it enters; if there is none,
     it is not put onto the battlefield (or is put into the graveyard, per the effect).

2. **Continuous +3/+3 (layer 7c).** The enchanted creature gets +3/+3. This is a
   continuous effect from the Aura, not a counter and not a pump until end of turn. It
   applies in the P/T layer and must combine with counters, other Auras, -X/-X effects
   and layer ordering. If the Aura leaves, the bonus is removed immediately. If the
   creature's controller changes, the bonus stays with the creature (the Aura is still
   attached).

3. **Granted ward {2} (layer 6, ability grant + triggered ability).**
   - "Ward {2}" means: whenever the enchanted permanent becomes the target of a spell or
     ability an **opponent** of that permanent's controller controls, counter that spell
     or ability unless that player pays `{2}` (CR 702.21).
   - The keyword is granted by a continuous effect (layer 6). If the creature already has
     ward, it has multiple instances and each triggers separately; each requires its own
     payment.
   - Ward triggers on **becoming a target**, once per spell/ability that targets the
     creature (not once per target if a spell targets it multiple times). It triggers
     even if the spell/ability can't be countered (the payment is still requested; the
     countering just fails if the spell can't be countered).
   - The payment is optional and is made by the controller of the spell/ability, who may
     decline and let it be countered. `{2}` is generic.
   - Ward does not trigger when the creature's own controller targets it. It does trigger
     when an opponent casts an Aura (including another Crystal Carapace) on it, or
     targets it with any spell/ability.
   - The ward is on the **creature**, not on the Aura: targeting the Aura itself does not
     trigger the creature's ward.
   - If the Aura is removed, the granted ward disappears with it (unless another source
     grants ward).

4. **Cycling {2} (CR 702.29).** An activated ability of the card while it is in its
   owner's hand: `{2}, Discard this card: Draw a card.`
   - Timing: any time the player has priority, at instant speed (including during combat
     and on an opponent's turn). It is not casting the spell and cannot be countered as a
     spell; it can be responded to as an activated ability, and a Stifle-style effect can
     counter the draw while the discard (cost) has already happened.
   - Costs: pay `{2}` and discard this card (move it from hand to graveyard) as costs.
     The discard happens even if the draw is countered or replaced.
   - Effect: draw one card on resolution. All draw replacement effects and the "draw from
     empty library → lose" rule apply.
   - Cycling can't be used from any zone other than hand (not from the graveyard, not
     while on the battlefield). If the card is discarded to something else first, cycling
     is no longer available.

5. **Interactions.** The Aura is green for color-based effects. Protection from green on
   the creature prevents both the initial enchant and any later re-attachment by this
   Aura. The +3/+3 can save a creature from lethal damage only by changing its toughness
   before damage; if the Aura is destroyed in response, the creature may die. Ward is not
   hexproof: the spell can target and then be taxed/countered.

### Human (H) requirements

- Cast the Aura with a creature target, enforce the enchant restriction and protection/
  hexproof/shroud, and handle "target illegal → Aura spell countered, card to graveyard."
- Model attachment and the SBA that sends the Aura to the graveyard when the creature
  leaves/stops being a creature or the Aura becomes unattached.
- Apply +3/+3 in the P/T layer (not as a counter) and surface it in the displayed P/T.
- Grant ward {2} and prompt the *opponent* to pay `{2}` when they target the creature;
  counter the spell/ability if they decline. Handle multiple ward instances.
- Expose cycling from hand with the `{2}` + discard cost, then draw; allow responses and
  handle a countered/replaced draw.

### Bot (B) requirements

- Evaluate casting the Aura (buff its own creature, or enchant an opponent's creature
  only if strategically sensible) and pay `{3}{G}`.
- When its spells/abilities target a warded creature, decide whether to pay `{2}` or let
  the spell be countered; use the same ward resolver as **H**.
- Track the +3/+3 as a continuous effect, not a counter, in combat math.
- Consider cycling as an option from hand (pay `{2}`, discard, draw) and use the shared
  draw code.
- Do not use a bot-only approximation of Aura attachment or ward.

### Shared primitives required

- **Aura model**: enchant restriction, attachment, controller vs enchanted-creature
  controller, and the SBA for illegal/unattached Auras.
- **Continuous-effect layer system** for +3/+3 (layer 7c) and granted abilities (layer
  6), with source-linked cleanup.
- **Ward** trigger with an optional generic payment and "counter that spell/ability"
  (shared with 1021's targeting and with 1029's optional payment machinery).
- **Cycling** (discard-as-cost activated ability from hand + draw) shared by both seats.
- Ability-granting bookkeeping so ward disappears when the Aura leaves.

---

## 1026. Ravenous Intruder

- **scryfall_id:** `289d6da8-9cfe-4c1b-90c9-477a743f6d62`
- **Cost / CMC:** `{1}{R}` / 2
- **Type line:** Creature — Gremlin
- **Colors / identity:** red / `R`
- **Power / toughness:** 1 / 2
- **Keywords (catalog):** none
- **Rarity / set:** uncommon / Double Masters (2XM 141)
- **Oracle text:**

> Sacrifice an artifact: This creature gets +2/+2 until end of turn.

### Abilities, triggers, statics and choices

1. **Activated ability with a sacrifice cost.** The ability is activated any time its
   controller has priority, at instant speed, on any player's turn. It has no `{T}` or
   `{Q}` cost, so summoning sickness does not restrict it; it can be activated the turn
   the Intruder enters (provided an artifact is available).

2. **Cost: sacrifice an artifact.** "An artifact" means exactly one artifact permanent
   the activator controls, chosen on activation. It must be an artifact on the
   battlefield at that moment.
   - Any artifact qualifies: artifact creatures, Equipment, Vehicles, Treasures, artifact
     tokens, etc. The sacrificed permanent is chosen by the activator.
   - The Intruder itself is a Creature — Gremlin, **not** an artifact, so it cannot
     normally sacrifice itself. If an effect makes it an artifact, it could be chosen;
     the ability would then still resolve but the pump would have no permanent to affect
     (the source is gone), so it would effectively do nothing.
   - Sacrificing is a cost paid immediately; opponents cannot respond by removing the
     artifact first. If the ability is countered (Stifle), the artifact stays sacrificed
     and no pump is applied.
   - Indestructible does not prevent sacrifice; "can't be sacrificed" effects do prevent
     choosing that artifact. Sacrificing is not destruction, so it does not trigger
     "destroyed" events, but it does trigger "dies"/"leaves the battlefield" and
     "sacrificed" triggers.
   - If no artifact is controlled, the ability cannot be activated.

3. **Effect: +2/+2 until end of turn.** On resolution the Intruder gets a continuous
   +2/+2 modifier (layer 7c) that expires during the cleanup step of the current turn.
   - It is not a +1/+1 counter and does not interact with proliferate or "counters on"
     checks.
   - Multiple activations stack: each resolved activation adds another +2/+2, so three
     activations give +6/+6 (each as a separate continuous effect). If one effect is
     ended/removed, the others remain.
   - The modifier is tied to the specific permanent object. If the Intruder leaves the
     battlefield and returns, it is a new object and the modifier no longer applies (the
     old effect can't find it). If it's flickered, the pump is lost.
   - It applies immediately on resolution; the opponent may respond to the activation,
     but once it resolves the P/T changes.

4. **Edge cases.** The sacrificed artifact could be one that has a "when this is
   sacrificed" trigger; that trigger goes on the stack after the activation costs are
   paid and resolves independently. If the Intruder is destroyed in response to the
   activation, the ability still resolves but does nothing (source gone). If the only
   artifact is also the Intruder due to a type-changing effect, see above. The pump can
   make the Intruder lethal in combat or survive damage; recalculate P/T with the layer
   system, not by mutating its base P/T.

### Human (H) requirements

- Offer the ability whenever the Intruder is on the battlefield and the player controls
  an artifact; prompt the player to choose which artifact to sacrifice.
- Pay the sacrifice atomically (move to graveyard / token ceases to exist), then apply a
  +2/+2 until-end-of-turn continuous effect; support repeated activations and display
  the resulting P/T.
- Handle a countered ability (artifact still gone) and the Intruder leaving/returning
  (pump lost).
- Remove the modifier at cleanup.

### Bot (B) requirements

- Evaluate sacrificing artifacts for pump (e.g., spare Treasures/tokens) and avoid
  sacrificing key artifacts. Choose the sacrifice target with the same legality rules.
- Apply the pump via the shared continuous-effect layer, stacking multiple activations.
- Use the same until-end-of-turn expiry as **H**; no bot-only P/T shortcut.

### Shared primitives required

- **Sacrifice-as-cost** with an artifact filter.
- **Temporary continuous effect** (+2/+2 until end of turn) in the layer system with
  cleanup expiry, stacking, and object-identity tracking.
- Activation timing independent of summoning sickness for non-`{T}`/`{Q}` abilities
  (already partly true) shared by both seats.

---

## 1027. Thoughtcutter Agent

- **scryfall_id:** `8c9af048-43c2-44ff-9ca0-2a81609a4e91`
- **Cost / CMC:** `{U}{B}` / 2
- **Type line:** Artifact Creature — Human Rogue
- **Colors / identity:** black, blue / `B,U`
- **Power / toughness:** 1 / 1
- **Keywords (catalog):** none
- **Rarity / set:** uncommon / Shards of Alara (ALA 201)
- **Oracle text:**

> {U}{B}, {T}: Target player loses 1 life and reveals their hand.

### Abilities, triggers, statics and choices

1. **Activated ability with a tap cost.** `{U}{B}, {T}:` — pay one blue and one black
   and tap this creature.
   - The `{T}` cost requires the creature to be untapped and to have been under its
     controller's control continuously since that player's most recent turn began
     (summoning sickness), unless it has haste. This is the standard `{T}` restriction
     (CR 302.6); it is not limited to mana abilities.
   - Because tapping is a cost, the creature is tapped as the ability is activated,
     before opponents can respond. If the ability is countered or the creature is
     destroyed in response, it stays tapped and the ability still resolves (the effect
     does not depend on the source).
   - It can be activated at instant speed on any player's turn, any time the controller
     has priority.

2. **Target: target player.** Exactly one player target, chosen at activation. It can be
   any player, including the controller. "Target player" is not restricted by hexproof
   (players don't have hexproof); it can target an opponent or the controller. If the
   target leaves the game before resolution (multiplayer), the ability doesn't resolve;
   in a two-player game the game is already over. If the target is illegal for any
   reason, the ability does not resolve.

3. **Effect: target loses 1 life and reveals their hand.** Both instructions happen on
   resolution, in order:
   - **Lose 1 life.** This is life loss, not damage: damage prevention, protection,
     indestructible and "prevent the next N damage" do not apply. "Can't lose life"
     effects (e.g., "your life total can't change" / "you can't lose life") prevent it.
     Life-loss triggers ("whenever a player loses life", "whenever an opponent loses
     life") fire. The controller of the ability does not gain life (unlike extort).
   - **Reveal their hand.** The target reveals every card currently in their hand to all
     players. It is a one-time reveal of the current hand; it does not keep the hand
     revealed afterwards, and cards drawn later are not revealed by this effect. If the
     hand is empty, nothing is revealed but the life loss still happens. The reveal is
     public information for the rest of the game (players are allowed to remember it),
     and the implementation must expose the revealed identities to both seats.
   - Both instructions are independent: even if life loss is prevented, the hand is still
     revealed; even if the hand is empty/hidden, the life loss still happens.

4. **Edge cases.**
   - Multiple activations require untapping the creature between activations (e.g.,
     untap effects); each activation taps it again.
   - The ability can target the controller, causing self life loss and self reveal.
   - Because it is an artifact creature, it dies to both artifact and creature removal,
     and it is affected by artifact-specific effects. It is 1/1, so combat math matters.
   - If the creature is tapped before activation (e.g., attacked or tapped by an
     opponent), the ability is unavailable until it untaps (or gains an untap effect).
   - If the target has a replacement effect for losing life, apply it; the reveal still
     happens.

### Human (H) requirements

- Offer the ability only when untapped and not summoning sick (or hasted); pay `{U}{B}`
  and tap as costs.
- Prompt for a player target (any player, including self). On resolution apply life loss
  and reveal the target's hand; visually reveal the cards and keep the information
  available/logged.
- Handle responses (kill the creature) without undoing the activation; the ability still
  resolves.
- Apply "can't lose life" and life-loss replacement effects; reveal regardless.

### Bot (B) requirements

- Evaluate using the ability for reach/information; target the opponent (or itself only
  if strategically justified). Pay `{U}{B}` from the shared colored pool and tap.
- After resolution, incorporate the revealed hand into its known-information model (the
  same information the human sees).
- Use the shared life-loss code (not damage) and respect "can't lose life."

### Shared primitives required

- `{T}`-cost activation legality (partially exists via `canActivateTapAbility`) shared
  by both seats.
- **Player targeting** ("target player") and **hand reveal** as an information event
  visible to both seats, without a lasting "revealed" state.
- Life-loss event separate from damage, with replacement/prevention and triggers.

---

## 1028. Knacksaw Clique

- **scryfall_id:** `22353590-f248-460e-a1a5-0b7431a4c82d`
- **Cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Faerie Rogue
- **Colors / identity:** blue / `U`
- **Power / toughness:** 1 / 4
- **Keywords (catalog):** Flying
- **Rarity / set:** rare / Shadowmoor (SHM 42)
- **Oracle text:**

> Flying
> {1}{U}, {Q}: Target opponent exiles the top card of their library. Until end of turn, you may play that card. ({Q} is the untap symbol.)

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Enforced by the shared combat resolver.

2. **Activated ability with the untap symbol `{Q}`.** `{1}{U}, {Q}:` — pay one generic
   and one blue, and **untap this permanent** as a cost.
   - `{Q}` means "untap this permanent." It can be paid only if the permanent is
     **tapped**; if the Clique is already untapped, the ability cannot be activated.
   - Paying `{Q}` untaps it immediately as a cost; after activation it is untapped, so
     to activate again the controller must tap it again through some other means (attack,
     another tap ability, an opponent's tap effect, etc.).
   - Summoning sickness applies to `{Q}` abilities exactly as it does to `{T}` abilities
     (CR 302.6): the creature must have been under its controller's control continuously
     since that player's most recent turn began, unless it has haste. (It is a common
     error to think `{Q}` escapes summoning sickness; it does not.)
   - The ability is instant-speed and can be activated on any player's turn when the
     controller has priority. It uses the stack and can be responded to/countered; if
     countered, the creature remains untapped (cost paid) and nothing is exiled.

3. **Target: target opponent.** Exactly one opponent of the ability's controller, chosen
   at activation. It cannot target the controller or a teammate. In a two-player game it
   is the only opponent. If the target is no longer an opponent/legal at resolution (e.g.,
   left the game in multiplayer), the ability does not resolve. There is no "up to."

4. **Effect part 1: that opponent exiles the top card of their library.** The targeted
   opponent performs the exile. The card is exiled **face up** (no "face down" is
   specified), so all players can see it. If the opponent's library is empty, no card is
   exiled; this does not cause that player to lose (loss only happens from attempting to
   *draw* from an empty library). Exiling the top card can trigger "whenever a card is
   exiled" and "whenever a card leaves your library" effects.

5. **Effect part 2: "Until end of turn, you may play that card."** The ability's
   controller gains a permission tied to the specific exiled card object.
   - "Play" means cast it if it is a spell, or play it if it is a land, following all
     normal timing and cost rules. You still pay its costs and obey its restrictions
     (e.g., a sorcery only when you could cast a sorcery; an instant any time you have
     priority). You may use any mana.
   - The permission lasts until end of turn (it expires during cleanup). The card stays
     exiled if unplayed.
   - Playing a land this way counts as your land play for the turn (one per turn unless
     another effect allows more), so you cannot use it as an extra land drop.
   - The permission is attached to the card object (CR 400.7). If that card moves to
     another zone before you play it (e.g., it is somehow moved from exile, or a new
     object is created), the permission no longer applies. If you cast a permanent spell
     this way, it resolves normally; if it's a card with an additional/alternative cost,
     you may use it.
   - The permission is not "you may cast" only: it also lets you play a land. It does not
     let you play the card without paying costs, and it does not change the card's timing
     restrictions.
   - The activated ability can be used repeatedly if the Clique can be tapped and untapped
     again; each use exiles a new top card and grants a separate permission.

6. **Edge cases.**
   - If the top card is a land and the controller has already played a land this turn, it
     cannot be played (the permission is wasted unless a land drop is available).
   - If the top card is an instant, it can be cast during any player's turn while the
     permission lasts, subject to normal instant timing.
   - If the opponent's library is empty, the ability still resolves with no card and no
     permission.
   - If the Clique is tapped in response to the activation, the ability still resolves
     (cost paid, source independent); if it is destroyed, likewise.
   - The exiled card is public for the rest of the game, even after the permission
     expires.

### Human (H) requirements

- Offer the ability only while the Clique is tapped (and past summoning sickness or
  hasted), pay `{1}{U}` and untap as costs.
- Prompt for an opponent target; exile the top card face up and display it.
- Grant a until-end-of-turn "play that card" permission in the UI: allow casting/playing
  that specific exiled card with normal timing/cost rules, respect the land-drop limit,
  and remove the permission at cleanup.
- Handle responses (destroy the Clique) without undoing the activation.

### Bot (B) requirements

- Evaluate activating the ability repeatedly (it needs a way to re-tap the Clique), pay
  `{1}{U}`, untap, and target an opponent.
- Track the exiled card and the "may play until end of turn" permission; decide whether
  to cast/play it using normal legality and mana. Handle the land-drop rule.
- Use the same permission/zone logic as **H**; do not simply add the card to the bot's
  hand or a private pool.

### Shared primitives required

- **`{Q}` untap-symbol cost**: requires the permanent to be tapped, untaps as cost, and
  obeys summoning sickness like `{T}` (so the existing `canActivateTapAbility` needs a
  sibling for `{Q}`).
- **Exile-top-of-library** effect with face-up visibility.
- **Play-from-exile permission** with an end-of-turn duration, normal timing/costs,
  land-drop accounting, and object-identity tracking.
- Flying enforcement (shared).

---

## 1029. Tithe Drinker

- **scryfall_id:** `35e22f03-55f1-449a-b8c1-6ad9f92c55ed`
- **Cost / CMC:** `{W}{B}` / 2
- **Type line:** Creature — Vampire
- **Colors / identity:** black, white / `B,W`
- **Power / toughness:** 2 / 1
- **Keywords (catalog):** Lifelink, Extort
- **Rarity / set:** common / Commander 2017 (C17 200)
- **Oracle text:**

> Lifelink (Damage dealt by this creature also causes you to gain that much life.)
> Extort (Whenever you cast a spell, you may pay {W/B}. If you do, each opponent loses 1 life and you gain that much life.)

### Abilities, triggers, statics and choices

1. **Lifelink (CR 702.15).** A static ability, not a trigger.
   - Damage dealt by Tithe Drinker causes its controller to gain that much life **as
     part of the damage event** (simultaneously), in addition to the damage's other
     results. It is not a triggered ability and cannot be responded to.
   - It applies to all damage the creature deals (normally combat damage). If it gains
     trample, lifelink applies to the full damage dealt, including damage to the player
     beyond lethal. If its power is modified, use the actual damage dealt.
   - If the damage is prevented, no life is gained (there was no damage). If the creature
     has deathtouch, lifelink still gains the damage dealt.
   - Lifelink life gain can be replaced/modified by "if you would gain life" effects.

2. **Extort (CR 702.100) — a triggered ability.** "Whenever you cast a spell, you may
   pay `{W/B}`. If you do, each opponent loses 1 life and you gain that much life."
   - **Trigger event:** the controller of Tithe Drinker casts a spell. It triggers for
     every spell that player casts (creature, instant, sorcery, artifact, etc.; not
     lands, not copies — copying a spell is not casting). It triggers even if the spell
     is later countered, because the cast happened. It triggers once per spell, not per
     permanent; if you control two extort permanents, each triggers separately for the
     same spell.
   - **Source must be on the battlefield at cast time.** Tithe Drinker's own cast does
     not trigger its own extort (it isn't on the battlefield yet). If it enters after a
     spell is cast, no trigger. If it changes controller, its new controller's spells
     trigger it.
   - **Timing:** the trigger is put on the stack after the spell is cast (above it, so it
     resolves before the spell). Both players can respond. If Tithe Drinker leaves the
     battlefield before the trigger resolves, the trigger still resolves (last-known
     information; "you" refers to the player who controlled the trigger).
   - **Optional payment:** on resolution, the controller may pay `{W/B}`. This is a
     hybrid cost: pay `{W}` or `{B}` (one mana that is one of those colors; a hybrid
     source may produce either). It is not generic and cannot be paid with colorless or
     other colors. The choice is made on resolution; declining means no effect.
   - **Effect if paid:** each opponent loses 1 life, and the controller gains life equal
     to the **total** life lost this way. In a two-player game that is 1 life gained; in
     multiplayer it is N (one per opponent). If an opponent can't lose life or the loss
     is replaced/prevented, the controller gains only the amount actually lost.
   - The life loss is life loss (not damage) and the life gain is separate; both happen
     on resolution. The controller gains life even if some opponents are unaffected, to
     the extent of actual loss.
   - Multiple extort instances: each trigger is independent; you may pay each one
     separately, and each drains each opponent by 1. Paying one does not pay another.
   - Extort is not a mana ability and does not use the stack without the trigger; the
     trigger itself does.

3. **Combined behavior.** Lifelink and extort are independent. A creature with both
   deals lifelink damage in combat and also drains when its controller casts spells. The
   drain from extort is not damage and is not affected by the creature's power or
   lifelink; conversely, lifelink does not affect extort.

4. **Edge cases.**
   - Casting a spell with no mana available still triggers extort; the player may decline
     or pay if able. If the player has no `{W}` or `{B}` mana, they cannot pay.
   - If a spell is cast during the resolution of another spell/effect, extort still
     triggers (the cast event happened); the trigger waits and goes on the stack after
     the current resolution completes.
   - If a player controls multiple Tithe Drinkers, each triggers and each can be paid
     separately.
   - If the controller's life gain is prevented (e.g., "you can't gain life"), the drain
     still causes opponents to lose life but the controller gains nothing.
   - The `{W/B}` payment can be paid with either color; the engine must not require both
     or force generic.

### Human (H) requirements

- Enforce lifelink in combat/damage: gain life simultaneously with damage, not as a
  separate triggered step, and apply gain replacement effects.
- On each spell cast, put an extort trigger on the stack for each extort permanent,
  prompt the controller to pay `{W/B}` (offering `{W}` or `{B}`), then apply the drain to
  each opponent and the life gain equal to total loss.
- Handle multiple extort instances and their independent payments; allow responses and
  resolve even if the source has left.
- Respect "can't lose life"/"can't gain life" effects and life-loss/gain triggers.

### Bot (B) requirements

- Pay for extort using the shared hybrid payment logic; decide based on available mana
  and whether the drain/life swing is worth it (usually yes, but never break a needed
  color).
- Include extort triggers for every spell it casts when it controls Tithe Drinker; do not
  only trigger for "burn" spells.
- Enforce lifelink on its own combat damage and account for it in combat math (it
  already does aggregate lifelink in `defendAgainst`, but must use the shared resolver
  and support granted/modified power).
- Use the same trigger/payment code as **H**; no bot-only extort shortcut.

### Shared primitives required

- **Lifelink** in the shared damage resolver (simultaneous life gain, prevention-aware),
  including combat and any future damage sources.
- **"Whenever you cast a spell" trigger** that can exist multiple times and goes on the
  stack above the cast spell.
- **Optional hybrid payment** `{W/B}` at trigger resolution, with `{W}` or `{B}` choice
  (the mana parser recognizes hybrid, but there is no payment-decision path).
- Multi-opponent drain and life-gain-equal-to-total-loss accounting shared by both seats.

---

## 1030. Prying Eyes

- **scryfall_id:** `eb58d7ba-ba86-433e-8f1e-3f492c380796`
- **Cost / CMC:** `{4}{U}{U}` / 6
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **Power / toughness / loyalty:** — / — / —
- **Keywords (catalog):** none
- **Rarity / set:** common / Commander Legends (CMR 86)
- **Oracle text:**

> Draw four cards, then discard two cards.

### Abilities, triggers, statics and choices

1. **Casting and timing.** An instant costing `{4}{U}{U}`; cast any time the controller
   has priority, on any player's turn. It uses the stack and can be countered normally;
   if countered, no draw and no discard.

2. **Draw four.** On resolution the spell's controller draws four cards, one at a time
   as four separate draw events.
   - Each draw is a separate event: "whenever you draw a card" triggers once per card
     (four times), and each is subject to draw replacement effects ("if you would draw a
     card, instead…"). The triggers wait until the spell finishes resolving and then go
     on the stack.
   - **Empty library:** if a draw is attempted with no cards in the library, that player
     loses the game (state-based action). If the library has fewer than four cards, the
     draws proceed until the empty attempt; the game ends at that point. The implementation
     must check per draw, not "draw min(4, library)" silently.
   - Effects that prevent drawing ("you can't draw cards") replace the draws; the spell
     still continues to the discard instruction.

3. **Then discard two cards.** After all four draws, the same player discards two cards
   from their hand.
   - The player chooses which two cards; the choice is made during resolution, when the
     spell resolves. There is no priority window between the draw and the discard and no
     way for opponents to respond in between (they can respond to the spell before it
     resolves).
   - The two cards are chosen and discarded as a single discard event (simultaneous
     discard of two cards), so "whenever you discard a card" triggers fire once per card
     but all after the spell finishes resolving.
   - If the player has fewer than two cards in hand at that point (possible only through
     replacement effects that skip draws, or if some cards left the hand during
     resolution), they discard as many as possible, per the "discard more than you have"
     rule.
   - Discarding is not a cost: it cannot be responded to, and it is not prevented by
     "can't pay costs" effects. Madness-style replacement effects on discard apply, and
     the discarded cards go to the graveyard (or wherever the replacement sends them).
   - The hand-size maximum is checked later, at cleanup, not here.

4. **Ordering matters.** "Then" means the draw fully resolves before the discard. Draw
   triggers ("whenever you draw") are put on the stack only after the entire spell
   resolves, i.e., after the discard has been chosen, so those triggers see the post-
   discard state when they resolve. This ordering must be preserved; a tagger that runs
   "draw" and "discard" as unordered effects is wrong.

5. **Edge cases.**
   - Four draws with a replacement such as "draw two cards instead" must apply the
     replacement per draw, not once for the whole instruction.
   - If the caster's hand is empty after draws (e.g., all draws replaced by "exile instead
     of drawing"), the discard does nothing.
   - If the caster loses the game to an empty library during the draws, the discard never
     happens.
   - If a draw trigger would cause something before the discard, it still waits until the
     spell finishes resolving; the discard happens first.
   - The spell can be cast with an empty hand; it draws and then discards from the drawn
     cards.

### Human (H) requirements

- Resolve four separate draws with the shared draw code (per-draw triggers, replacement,
  empty-library loss check).
- After the draws, prompt the same player to choose exactly two cards from hand and
  discard them as one event; handle fewer-than-two by discarding all.
- Do not open a response window between draw and discard; put draw/discard triggers on the
  stack only after the spell finishes resolving.
- Update hand/graveyard and fire discard triggers.

### Bot (B) requirements

- Use the shared draw code (including per-draw empty-library loss and replacement) and
  then choose two cards to discard with a real heuristic (keep bombs/answers, dump
  surplus lands), rather than discarding the first two cards.
- Trigger its own draw/discard payoffs correctly and in the same order as **H**.
- No bot-only shortcut such as "draw 2 net"; it must model four draws and two discards.

### Shared primitives required

- **Multi-draw instruction** executing separate draw events with per-draw replacement and
  empty-library loss.
- **Discard-N choice** as a resolution-time selection, simultaneous, with "discard as many
  as possible" fallback and discard triggers.
- Correct **"then" ordering** and trigger-stack deferral until the spell finishes
  resolving.
- A real hand-choice UI for **H** and a value heuristic for **B**, both calling the same
  discard primitive.

---

## Cross-cutting gaps exposed by this slice

The ten cards are individually small, but together they require a large share of the
engine that does not exist yet. None may be implemented as a bot-only approximation.

1. **Alternative and optional costs.** Lantern Flare's cleave (alternative cost + bracket
   text removal + chosen X), Crystal Carapace's cycling (`{2}` + discard), Leering
   Onlooker's graveyard activation with exile-as-cost, Ravenous Intruder's sacrifice-as-
   cost, and Tithe Drinker's optional `{W/B}` payment all need one shared cost pipeline:
   alternative costs, additional costs, optional payments, chosen X, and cost payment
   separated from resolution. `parseManaCostDetailed` only parses a printed front-face
   cost today.

2. **Triggered-ability engine.** Trusty Retriever (modal ETB), Crystal Carapace (ward),
   and Tithe Drinker (extort, multiple instances) need real triggered abilities with
   APNAP ordering, priority, optional payments, "intervening if" checks and last-known
   information. `trigger-stack.ts` is a start but is unwired and triggered-only.

3. **Layers and continuous effects.** Crystal Carapace's +3/+3 and granted ward,
   Ravenous Intruder's +2/+2 until end of turn, and lifelink enforcement all need CR 613
   layers, ability grants, source-linked cleanup and object-identity tracking. The
   current `parsedPrintedPower + scalar counters` model cannot represent any of it.

4. **Zone and permission model.** Graveyard-activated abilities (Leering Onlooker),
   graveyard card targeting (Trusty Retriever), Aura attachment/SBA (Crystal Carapace),
   and exile-and-play-until-end-of-turn (Knacksaw Clique) need owner-vs-controller
   tracking, per-object identity, zone-change triggers, and a real "may play that card"
   permission with timing and land-drop rules. There is no such model today.

5. **Keyword enforcement.** Flying (Leering Onlooker, Knacksaw Clique) and lifelink
   (Tithe Drinker) must be enforced in the shared combat/damage resolvers; "attacks each
   combat if able" (Bloodrock Cyclops) must be a shared declare-attackers requirement for
   both seats; ward, cycling, cleave and extort have no implementation at all.

6. **Targeting breadth.** This slice alone needs "target creature or planeswalker"
   (Lantern Flare), "target artifact or enchantment card in your graveyard" (Trusty
   Retriever), "target player" (Thoughtcutter Agent), "target opponent" (Knacksaw
   Clique), plus ward/protection/hexproof interaction and fizzle-on-illegal-target.
   `getTargetingSpec` can express none of these.

7. **Information events.** "Reveals their hand" (Thoughtcutter Agent) and face-up
   exile-top (Knacksaw Clique) require a shared information layer that both the human UI
   and the bot read from; the bot must not be given hidden information or denied revealed
   information.

8. **Token factory.** Leering Onlooker's two tapped black 1/1 flying Bats cannot be
   produced by the hardcoded `buildTokenCard`; a descriptor-driven factory (count,
   subtype, color, P/T, keywords, tapped, controller) is required.

## Verification

- Rows were read with `sed -n '1022,1031p' database/card-rules/coverage.csv` (data rows
  1021–1030; header excluded), confirming exactly the ten names/scryfall_ids in the table
  above with no neighbours. All ten have `batch = 11` and `status = pending`.
- Each scryfall_id was resolved in `storage/app/database.sqlite` (table `cards`) via a
  read-only `node:sqlite` script; all ten resolved to exactly one row.
- Oracle text, type lines, costs, CMC, colors, color identity, P/T and keywords quoted
  above are copied verbatim from those catalog rows.
- This file is audit-only. No application code, ledger row, parser or test was changed.
