# Batch 005, slice 02 — read-only rules audit

Rows 411–420 of `database/card-rules/coverage.csv` (1-based data rows, header excluded). That is batch `5`, slice `2` of the 10-card slices.

- Source of Oracle text, type line, mana cost, P/T, color identity, set and keywords: the local catalog at `storage/app/database.sqlite` (read-only, `node:sqlite`, lookup script kept in the session scratchpad at `lookup-batch005-slice02.mjs`).
- Official rulings quoted below were read from Scryfall's ruling endpoints for the same `scryfall_id` values (2025/2026 snapshots). Rulings are used only to disambiguate edge cases; the local catalog remains the source of card text.
- This file is an **audit**, not an implementation. Every row below is still `pending` in `coverage.csv`; this audit does not modify the ledger and does not touch application code. Per `README.md`, a row may be promoted to `audited` only after the mechanics are documented (this file), and to `verified` only after implementation plus behavioural tests for both seats.

## Slice summary

| # | Name | Mana cost | Type line | Color identity | Key rules burden |
|---|------|-----------|-----------|----------------|------------------|
| 1 | Saltcrusted Steppe | — | Land | G,W | Storage counters; charge ability; variable X mana ability with **no tap cost** and per-unit G/W choice |
| 2 | Green Sun's Twilight | {X}{G} | Sorcery | G | X cost and X selection; reveal top X+1; creature/land subset; all-or-nothing battlefield-vs-hand branch at X≥5; random bottom |
| 3 | Tainted Isle | — | Land | B,U | Colourless and conditional U/B mana abilities; "control a Swamp" subtype gate |
| 4 | Gluntch, the Bestower | {1}{G}{W} | Legendary Creature — Jellyfish | G,W | Flying; end-step trigger; three **distinct-player** choices; cross-seat counters/draw/Treasure tokens |
| 5 | Seasoned Pyromancer | {1}{R}{R} | Creature — Human Shaman | R | ETB discard-two-then-draw-two with nonland token count; graveyard activated ability with self-exile cost |
| 6 | Ravenous Gigantotherium | {5}{G}{G} | Creature — Beast | G | Devour 3 as-enters replacement; ETB divided damage locked at trigger; back-damage; multi-target/LKI |
| 7 | Seek Bolas's Counsel | {U}{B}{R} | Sorcery | B,R,U | Random mode; emblems; mass discard; Planechase; free cast from exile; mass destroy with name filter; sideboard cast |
| 8 | Recantation | {3}{U}{U} | Enchantment | U | Optional verse-counter upkeep trigger; sacrifice-self bounce with X from last-known counters |
| 9 | Phyrexian Dragon Engine | {3} | Artifact Creature — Phyrexian Dragon | R | Double strike; "enters from your graveyard" optional discard/draw; unearth; meld pair |
| 10 | Thunderbolts | — | Card | — | Non-playable Jumpstart front card; no rules text; must be excluded from play |

---

## 1. Saltcrusted Steppe

- **scryfall_id:** `f4d757f1-9398-494f-9a24-b01c5c8c6db5`
- **Mana cost:** none
- **Type line:** Land
- **Colour identity:** G,W
- **Set:** TSR
- **Oracle text:**

```text
{T}: Add {C}.
{1}, {T}: Put a storage counter on this land.
{1}, Remove X storage counters from this land: Add X mana in any combination of {G} and/or {W}.
```

### Rules obligations (human and bot)

1. **Ability A — `{T}: Add {C}`.**
   - It is a mana ability: no target, adds mana, not a loyalty ability. It does not use the stack and cannot be responded to.
   - A land is never summoning-sick for a `{T}` ability. It may be activated if untapped while its controller has priority, and it may be activated while paying a cost.
   - Produces exactly one colourless mana (`C`), never green or white.
2. **Ability B — `{1}, {T}: Put a storage counter on this land`.**
   - Activated, non-mana ability: it does not add mana, so it uses the stack, can be responded to, and resolves like any other activated ability. It has no timing restriction, so it may be activated at instant speed whenever its controller has priority.
   - Cost: `{1}` generic plus tapping the land. Both must be payable at activation. A tapped land cannot pay `{T}` unless another effect untaps it.
   - Effect: put exactly one **storage counter** on this land. Storage is a counter type with no inherent rules meaning; it is not a `+1/+1` counter and must not modify power/toughness if the land is animated.
   - If the land leaves the battlefield before resolution, the ability still resolves but the permanent is gone, so no counter is put. If the land loses all abilities, the ability cannot be activated.
3. **Ability C — `{1}, Remove X storage counters from this land: Add X mana in any combination of {G} and/or {W}`.**
   - It is a **mana ability** (no target, adds mana, not a loyalty ability) even though its cost includes mana and removing counters. It does not use the stack.
   - **Critical cost detail:** there is **no `{T}` in the cost**. The land may be tapped and this ability is still legal. This matters after Ability A or B has tapped it, and it allows multiple activations in one turn if counters and `{1}` are available.
   - Chosen on activation: `X` (integer, `0 ≤ X ≤ number of storage counters on the land`) and, independently for each of the `X` mana, either `{G}` or `{W}`. The `{1}` is paid once per activation, not once per counter. The ability adds exactly `X` mana, not `X+1`.
   - `X = 0` is legal but produces no mana; it is only useful for counter-removal interactions. Removing more counters than the land has is illegal. Paying `{1}` with the mana this same activation would produce is impossible; other mana abilities may be activated to pay it, and the ability may be activated while paying a cost.
   - Because it is a mana ability, the X and colour split must be fixed as part of activation, before the mana is added.
4. **Counter behaviour.** Storage counters persist across turns, untaps and control changes. Proliferate adds one additional counter **of each kind already present**, so it adds a storage counter if one is present. Effects that remove counters remove storage counters too. Effects that double counters placed on a permanent apply to Ability B; counter-placement triggers apply to Ability B. Blinking the land, or a new object copy of it, has no storage counters; copying a land copies the printed abilities but not its counters.
5. **Colour identity.** The card is G/W for deck construction. Colourless mana produced by Ability A is legal in a G/W Commander deck; it is not a green or white mana symbol.

### Human-seat requirements

- Offer A whenever the land is untapped; show it as a mana ability with no response window.
- Offer B when the land is untapped and `{1}` is payable; prompt for confirmation, tap the land, spend `{1}`, add one storage counter. Log the counter separately from `+1/+1`.
- Offer C whenever `{1}` is payable and at least one storage counter exists (and optionally at `X=0` with an explicit warning); the land may be tapped or untapped. Prompt for `X` and for a per-mana `G`/`W` split. Spend `{1}`, remove exactly `X` storage counters, add the chosen mana. Show the net result and block `X > counters`.
- Never model storage counters with the existing single integer `counters` field: that field is treated as a `+1/+1` bonus by power/toughness calculations and by proliferate.
- Undo must restore the counter count and tap state atomically.

### Bot-seat requirements

- Treat A as a normal colourless land source (no summoning sickness).
- Decide whether to spend `{1}` and a tap on B. Charging is usually correct on an idle turn, but the bot must not spend its last `{1}` when it needs that mana to cast.
- Exploit the fact that C has no `{T}` cost: after tapping for A or charging with B, the bot can still crack counters with `{1}`. In general, removing all counters in one activation is better than several activations because `{1}` is paid per activation; the bot should evaluate the trade-off and the needed G/W split.
- Choose the G/W split from the bot's hand, commander identity and floating pool. Do not produce colours it cannot use. Do not treat storage counters as power/toughness.

### Edge cases and interactions

- Tapped land plus counters: C is still legal. This is the most commonly missed interaction.
- Two storage counters and `{2}` available: one activation with `X=2` costs `{1}` and gives two mana; two activations with `X=1` each cost `{2}` and give two mana. The single activation dominates unless the bot wants to retain a counter.
- `{1}` is a separate cost: a 3-counter land paying `{1}` to remove 3 yields three mana, not four.
- Counter doublers: an effect that doubles counters put on a permanent doubles the single counter placed by B. Effects that say a permanent "enters with" counters do not apply to B.
- Animated land: storage counters must not increase P/T. If the land is a creature and has `+1/+1` counters from another effect, the two counter types coexist and are tracked independently.
- Copy/blink/phase: a copy of the land has the abilities but zero counters; a blinked land is a new object with zero counters; phasing keeps counters; control changes keep counters.
- Colour identity is G/W; the first ability is colourless, so it does not make the card's identity include `C`.

### Shared primitives

**Can reuse:** `ManaPool` (supports `C`, `G`, `W`); `parseManaCostDetailed` for the `{1}` cost; `canPayMana` / `spendMana`; tap/summoning-sickness helpers with the land exemption; undo/state plumbing.

**Does not exist yet:**
- Typed counters (storage, `+1/+1`, verse, loyalty, etc.) with independent counts per permanent. The current engine has one integer `counters`, interpreted as a `+1/+1` bonus.
- A generic land mana ability (tap for `{C}` or fixed coloured mana) that is not keyed to a hard-coded card name. `fixed-mana.ts` only recognises four named cards and rejects lands.
- A variable-cost mana ability with `X`, a per-unit colour-combination choice, and a counter-removal cost.
- A generic activated-ability model for non-mana abilities with `{1}` + tap + named-counter costs.
- Counter replacement/doubling and proliferate-by-type support.
- Bot policy for storage charging, `{1}` opportunity cost and G/W split.

---

## 2. Green Sun's Twilight

- **scryfall_id:** `184c985d-cb70-41a7-9f66-3506708b7e26`
- **Mana cost:** `{X}{G}`
- **Type line:** Sorcery
- **Colour identity:** G
- **Set:** ONE
- **Oracle text:**

```text
Reveal the top X plus one cards of your library. Choose a creature card and/or a land card from among them. Put those cards into your hand and the rest on the bottom of your library in a random order. If X is 5 or more, instead put the chosen cards onto the battlefield or into your hand and the rest on the bottom of your library in a random order.
```

### Rules obligations (human and bot)

1. **Casting and X.** `X` is chosen as the spell is cast. The mana cost is `{X}{G}`; the catalog mana value is 1 (X = 0), and on the stack the mana value includes the chosen X. `X` itself can be any non-negative integer. Under normal rules the spell is a sorcery: main phase, empty stack, priority. The caster must be able to pay `{X}{G}` at the chosen `X`; the existing cost parser records `hasX` but does not add the chosen `X` to the generic cost, so it currently undercharges.
2. **Reveal.** Reveal the top `X + 1` cards of the library. If the library has fewer, reveal all of them; if the library is empty, reveal none. Revealed cards are public information.
3. **Choose a creature card and/or a land card.** Choose a subset of the revealed cards containing at most one creature card and at most one land card. A single card that is both a creature and a land (for example a creature land) satisfies both aspects and still counts as one card, not two. The wording is not "up to", so the common rules reading is that a choice is mandatory when at least one legal card is revealed; the empty choice is legal only when no revealed card is a creature or a land. No official ruling resolves the decline case; the implementation must pick and document one consistent interpretation, and the bot/human must share it.
4. **X < 5 branch.** Put the chosen cards into their owner's hand (you control the spell, and you own the cards you reveal from your own library). Put all remaining revealed cards on the bottom of your library **in a random order**. The randomisation is real: the controller must not know or choose the bottom order, and future draws must reflect it.
5. **X ≥ 5 branch.** The chosen cards are put **either all onto the battlefield or all into your hand**, never one in each zone (official ruling, 2023-02-04). The choice is made on resolution. "Put onto the battlefield" is not a land play: it does not consume the land drop, and land cards put this way are not "played." Lands with enters-tapped restrictions enter accordingly; creatures enter as new objects and their enters-the-battlefield abilities trigger; as-enters choices (devour, "as this enters, choose") are made. The rest of the revealed cards go to the bottom in a random order.
6. **No cast, no mana.** Putting a chosen card onto the battlefield is not casting it. Cast triggers do not fire; enters triggers do. The card's own mana cost is irrelevant. A card that can only enter with modifications (e.g. enters with counters) applies those. A card that would enter with a replacement effect uses it.
7. **Library edge cases.** If `X + 1` exceeds the library size, reveal all; if the library is empty, there is nothing to choose and nothing to bottom. The "rest" is exactly the revealed cards not chosen; if all revealed cards are chosen, nothing moves to the bottom.
8. **Spell level.** If the spell is countered, no reveal happens. If the caster leaves the game before resolution, the spell leaves the stack. The chosen cards are not targets.

### Human-seat requirements

- At cast time, prompt for `X` (0 or more), show the total cost `{X}{G}`, and charge the full amount. The current `canPlayCardNow` treats `X` as 0 and must not be used unchanged.
- Show the revealed cards face up. Let the player select at most one creature and at most one land, with a clear indication when a card is both. If the "mandatory if able" reading is used, disable confirm while a legal card is unselected.
- If `X ≥ 5`, offer an all-or-nothing destination toggle (battlefield vs hand) for the selected cards, and apply the same destination to all. If `X < 5`, destination is fixed to hand.
- Put the rest on the bottom in a random order the player cannot inspect; log the counts, not the hidden order.
- If a chosen card is put onto the battlefield, run the full entry pipeline (enters tapped, as-enters replacements, ETB triggers) and do not increment the land-play count.

### Bot-seat requirements

- Choose `X` from available mana and from what the deck needs; the bot must pay the chosen `X`, not `X = 0`.
- Score the revealed creature and land; choose the best one of each. If `X ≥ 5`, choose battlefield for creatures/lands that are useful as permanents (or hand for situational cards) using the all-or-nothing rule.
- Never split destinations; never choose more than one creature and one land; handle a creature-land as one card.
- Randomise the bottom honestly; do not peek. If the bot is the opponent of the caster, it sees the revealed cards but not the bottom order.

### Edge cases and interactions

- `X = 0`: reveal one card; choose at most one creature/land from it; `X < 5`, so hand only.
- `X = 5`: threshold is reached exactly; total cost `{5}{G}`; branch is battlefield-or-hand.
- A chosen card that is both creature and land: one card, one destination.
- A chosen card that is a land with "enters tapped": it enters tapped when put onto the battlefield; it does not count as a land play.
- A chosen creature with an ETB: trigger; a chosen creature with devour: make the devour choice as it enters.
- If a chosen card is a modal double-faced card, use its front face as it enters (unless the effect says otherwise).
- If the library has fewer than `X + 1`, reveal all; the spell still resolves normally.
- If a revealed card is a token? Tokens are not in libraries, so not applicable.
- If an effect replaces "put into hand" (e.g. "if a card would be put into your hand, exile it instead"), apply the replacement; the card does not reach hand.
- If the chosen cards are put onto the battlefield and an ETB trigger is put on the stack, the rest of the spell has already finished; the triggers resolve afterwards.

### Shared primitives

**Can reuse:** `parseManaCostDetailed` recognises `{X}` and hybrid/generic; `land-search` has a "put onto the battlefield" and land-target pattern; `isPermanentCard` / `isLandCard` type predicates; `mtgRules` mana payment.

**Does not exist yet:**
- X-value selection at cast time and addition of `X` generic to the cost (the parser only records `hasX`).
- Reveal-top-N for the library, with a public reveal UI and a hidden bottom order.
- Multi-card selection from a revealed set with "at most one creature and at most one land", combined-type handling, and the "and/or" subset semantics.
- An all-or-nothing destination choice (hand vs battlefield) for a group of chosen cards.
- A non-cast "put onto the battlefield" resolution path that runs enters-tapped, as-enters replacements and ETB triggers without consuming a land play.
- Uniform random bottom-of-library insertion (and a randomisation primitive generally).
- Bot policy for X selection, pick scoring and destination choice.

---

## 3. Tainted Isle

- **scryfall_id:** `70e8e7e2-e9ea-4358-805e-c5110c8d8443`
- **Mana cost:** none
- **Type line:** Land
- **Colour identity:** B,U
- **Set:** DSC
- **Oracle text:**

```text
{T}: Add {C}.
{T}: Add {U} or {B}. Activate only if you control a Swamp.
```

### Rules obligations (human and bot)

1. **Ability A — `{T}: Add {C}`.**
   - Mana ability; no target; no stack; cannot be responded to. Lands are never summoning-sick. Produces one colourless mana.
   - Always legal while untapped, regardless of Swamps.
2. **Ability B — `{T}: Add {U} or {B}. Activate only if you control a Swamp`.**
   - Mana ability; no target; no stack; cannot be responded to. Lands are never summoning-sick.
   - Cost: tap. On activation choose `{U}` or `{B}`; add exactly one mana of that colour.
   - **Activation restriction:** at the moment of activation, its controller must control at least one permanent with the **Swamp** land subtype. The restriction is checked only at activation. A tapped Swamp still satisfies it. The restriction is not a target and does not affect resolution.
   - "Swamp" is a subtype, not a card name: any land with the Swamp subtype counts (basic Swamp, and nonbasic lands such as Overgrown Tomb, Watery Grave, Blood Crypt, Underground Sea, etc.). A land made a Swamp by a continuous effect (for example Urborg, Tomb of Yawgmoth) counts; a land that loses the subtype stops counting. A face-down permanent has no subtypes and does not count. A phased-out permanent is treated as not existing and does not count.
   - Tainted Isle itself is not a Swamp by default, so it cannot satisfy its own restriction. If an effect makes all lands Swamps (Urborg), Tainted Isle becomes a Swamp and can satisfy its own restriction.
3. **Both abilities are mana abilities.** They may be activated while paying a cost, do not use the stack, and cannot be responded to. The colour choice for B is fixed on activation.
4. **Deck identity.** The card's colour identity is U/B (the mana symbols in its rules text). The `{C}` ability is colourless.

### Human-seat requirements

- Offer A whenever untapped; show it as a mana ability.
- Offer B only when the Swamp condition is satisfied. If not satisfied, show the ability greyed out with the reason "requires a Swamp." Let the player choose U or B at activation; applying it taps the land and adds the mana with no response window.
- Re-evaluate the condition after every battlefield change (land entered, land destroyed, type-changing effect applied/removed, control change, phasing) so the option appears/disappears correctly.
- Do not require a specific card named "Swamp"; use the subtype.

### Bot-seat requirements

- Use A for colourless when that is what is needed; use B for U/B when a Swamp is controlled and the bot needs the colour.
- Choose U/B based on hand/commander/pool; do not produce a colour the bot cannot use.
- Do not attempt B without a Swamp; fall back to A.
- Treat the condition as satisfied by any controlled Swamp, including nonbasic lands and lands made Swamps by effects.

### Edge cases and interactions

- A tapped Swamp still satisfies the condition; the condition is control, not untapped.
- If the only Swamp is also a creature, it still counts (land subtype).
- A Swamp controlled by another player does not count.
- If the Swamp leaves in response to something, a mana ability has already resolved; no response window exists.
- If an effect removes the Swamp subtype (e.g. "lands lose all land types"), B becomes illegal.
- If an effect turns Tainted Isle into a Swamp, it enables its own B (and, if it is also a creature, it is still a land).
- If the land is copied, the copy has the same abilities and the same restriction.
- If the card enters tapped due to another effect, it cannot use either ability until untapped.

### Shared primitives

**Can reuse:** `ManaPool` (U, B, C); the tap/mana-activation model; `chosen-mana` has the concept of colour choice; `restricted-mana` has the concept of a restriction, but it is hard-coded to Delighted Halfling.

**Does not exist yet:**
- A generic land mana ability (tap for `{C}`; tap for one of two colours) not keyed to a card name.
- A board-state activation gate "control a permanent with subtype X" with a subtype query over current characteristics.
- Continuous type/subtype-changing effects (needed for Urborg-style interactions).
- A two-colour choice on a land mana ability with a condition, and bot policy for choosing the colour.
- UI support for showing a mana ability as unavailable with a reason.

---

## 4. Gluntch, the Bestower

- **scryfall_id:** `3b3e889a-5865-4464-9923-bffa25c50cd2`
- **Mana cost:** `{1}{G}{W}`
- **Type line:** Legendary Creature — Jellyfish
- **Colour identity:** G,W
- **Power/toughness:** 0/5
- **Set:** CLB
- **Oracle text:**

```text
Flying
At the beginning of your end step, choose a player. They put two +1/+1 counters on a creature they control. Choose a second player to draw a card. Then choose a third player to create two Treasure tokens.
```

### Rules obligations (human and bot)

1. **Static — Flying.**
   - Evasion: it can be blocked only by creatures with flying or reach (and by effects that say otherwise). It can block flying creatures. This matters in every combat where Gluntch attacks or blocks.
   - The current combat engine is simplified: flying is consulted when a bot chooses attackers, but defender blocking does not enforce flying/reach. A full implementation needs proper evasion and blocking restrictions for both seats.
2. **Trigger — beginning of your end step.**
   - Triggered ability; it triggers at the beginning of the controller's end step only, goes on the stack, and can be responded to. If Gluntch enters after the beginning of the end step, it does not trigger that turn. If Gluntch leaves the battlefield before the trigger resolves, the ability still resolves (the source is not needed on resolution).
   - If control of Gluntch changes after it triggers, the player who controlled it when it triggered controls the trigger and makes the choices. Future triggers belong to the new controller's end steps.
   - Multiple Gluntches (copies, other players' copies) each trigger separately; the legendary rule prevents one controller from having two non-copy Gluntches, but copies and other players can create multiple triggers.
3. **Resolution choice 1 — choose a player; they put two +1/+1 counters on a creature they control.**
   - You choose any player in the game, including yourself. You may choose a player who controls no creatures (official ruling). You may not choose a player who has left the game.
   - The chosen player, not Gluntch's controller, chooses which creature they control. If they control no creatures, nothing happens. If they control creatures but all are illegal for counters, nothing happens; otherwise they must choose a legal creature.
   - The counters are `+1/+1` counters, both on one creature. They are put (not "enters with"), so counter-placement triggers apply; counter-doubling/replacement effects apply. This is not a target, so hexproof, shroud, protection and similar do not stop it.
4. **Resolution choice 2 — choose a second player to draw a card.**
   - The second player must be different from the first. The player draws one card. Drawing from an empty library causes that player to lose the game (state-based action); handle the loss and the resulting game state.
   - Draw triggers for that player trigger. The choice is made during resolution, after the first choice.
5. **Resolution choice 3 — choose a third player to create two Treasure tokens.**
   - The third player must be different from the first two. Official ruling: "All three players must be different players, although any one of them can be you. If there are only two players in the game, you won't choose a third player, and no one will create Treasure tokens."
   - That player creates two Treasure artifact tokens under their control, untapped. Treasure is the predefined token: artifact — Treasure with `{T}, Sacrifice this artifact: Add one mana of any color.` Token-creation triggers for that player apply. If token creation is prevented, nothing.
6. **Two-player fallback.** In a two-player game, choose one player for the counters and the other for the draw; no third player exists, so no Treasure tokens are created. In a one-player game (solo/goldfish), only the first choice can be made; there is no second distinct player, so no draw and no Treasure. In a three-player game, all three players get one part each; in a four-player game, choose three of the four.
7. **Mandatory ability.** The trigger is not optional. The choices are mandatory, but if there are fewer than three players, choose as many distinct players as exist. The ability resolves as much as possible.
8. **Players leaving during resolution.** If a chosen player loses the game during resolution (for example the second player loses by drawing from an empty library), the remaining choices are made among the remaining players. If fewer than three remain, later parts do not happen. A player who has lost cannot be chosen for a later part.

### Human-seat requirements

- At the controller's end step, put the trigger on the stack and let all players respond. On resolution, prompt the controller for the first player; if the first player is the human seat, prompt that human to choose one of their creatures (the controller and the recipient may be different people).
- Then prompt for the second distinct player; apply the draw to that seat. Then prompt for the third distinct player; create two Treasure tokens on that seat.
- In a two-player game, hide/disable the third choice and explain that no Treasure tokens are created. In a one-player game, only choice one.
- Show the chosen players and the resulting counters/draw/tokens in the log. Apply counters to a recipient's creature, draw to a recipient's library/hand, and tokens to a recipient's battlefield, not only to the human seat.
- Enforce distinctness and enforce that the first player may choose a creature only from the creatures they control.

### Bot-seat requirements

- The bot controlling Gluntch must choose players. In two-player it is trivial; in multiplayer it needs a policy (for example: counters to itself or to an ally, draw to itself or a political ally, Treasures to itself or a player it wants to help/hurt). The policy must be deterministic for tests and must not violate distinctness.
- If the bot is the first chosen player, it must choose which of its creatures gets the counters (prefer a valuable creature; consider counter triggers and the 0/5 body).
- If the bot is the second player, its draw is automatic; handle library-empty loss.
- If the bot is the third player, create Treasure tokens on its battlefield and make them usable by its mana engine. In two-player, no Treasure is created.
- The bot must handle cross-seat prompts: a human may be the first chosen player, and the bot must wait for the human's creature choice.

### Edge cases and interactions

- First player controls no creatures: the choice is still made; the counters part does nothing (official ruling).
- First player controls a creature with "can't have counters placed on it": choose another legal creature; if none, nothing.
- First player's creature has hexproof/shroud/protection: irrelevant; the effect does not target.
- Counter-doubling: put twice as many `+1/+1` counters if a replacement effect applies; the effect says two counters, so a doubler makes four.
- Second player draws from an empty library: that player loses. If the second player is also the Gluntch controller, the controller loses the game; the third part is then chosen among the remaining players (or skipped if fewer than three remain).
- Third player creates Treasure tokens: token-creation triggers; the Treasures are artifacts and can be tapped immediately; they can be sacrificed for any colour.
- If a player has left the game before resolution, they are not a legal choice.
- If Gluntch is a token copy, it has flying and the ability (copy effects copy abilities) and triggers normally. If it is a copy of a different creature, it may not have the ability unless the copy includes it.
- If Gluntch is face down, it has no abilities and does not trigger.
- If Gluntch is controlled by a player who is not the active player, the trigger happens on that controller's end step, not the active player's.

### Shared primitives

**Can reuse:** `cardHasKeyword('Flying')`; `isTreasure`; the Treasure token definition in `buildTokenCard` (human path only); `OpponentState` already has hand, library, battlefield and life; `isOut` for life loss.

**Does not exist yet:**
- Per-seat end-step trigger scheduling for the human and every bot (the current phase trigger parser runs over the human battlefield only).
- A sequential, distinct "choose a player" primitive for 2+ players, including cross-seat prompts and a solo/2-player fallback.
- Cross-seat effect application: put `+1/+1` counters on another player's creature chosen by that player; make another player draw; create tokens under another player's control.
- A token registry with a reusable Treasure definition for every seat (not just the human's `buildTokenCard` path).
- Proper flying/reach evasion and blocking for both seats.
- Loss by drawing from an empty library as a general rule, for any seat.
- Multiplayer bot policy for political choices.
- Typed `+1/+1` counters on another seat's permanent (the current `counters` integer is per-card and used only for the human/bot battlefield; it is also not typed).

---

## 5. Seasoned Pyromancer

- **scryfall_id:** `1427f615-8430-426e-a669-f9fe12033ac4`
- **Mana cost:** `{1}{R}{R}`
- **Type line:** Creature — Human Shaman
- **Colour identity:** R
- **Power/toughness:** 2/2
- **Set:** 2X2
- **Oracle text:**

```text
When this creature enters, discard two cards, then draw two cards. For each nonland card discarded this way, create a 1/1 red Elemental creature token.
{3}{R}{R}, Exile this card from your graveyard: Create two 1/1 red Elemental creature tokens.
```

### Rules obligations (human and bot)

1. **Static.** No static abilities; it is a 2/2 red Human Shaman.
2. **ETB trigger — discard two, draw two, make Elementals.**
   - Triggered ability; it triggers whenever the creature enters the battlefield from any zone (cast from hand, reanimated, blinked, put from library/exile, etc.). It goes on the stack and can be responded to. If the creature leaves before the trigger resolves, the ability still resolves.
   - Resolution order: discard two cards, then draw two cards, then create one token for each nonland card discarded this way. All within one resolution.
   - **Discard choice:** choose two cards from hand and discard them simultaneously. If the hand has fewer than two cards, discard the entire hand (official ruling). The discard is mandatory, not optional. If the hand has zero cards, discard nothing, then draw two. If the hand has one, discard it, then draw two.
   - Discard is a real discard event: replacement effects (for example madness, which exiles the card but still discards it) apply; "whenever you discard" triggers; "can't discard" effects apply. A card that is not actually discarded (because a replacement prevented it) is not counted.
   - **Draw:** draw two cards, one at a time. If the library has fewer than two, draw as many as possible; attempting to draw from an empty library loses the game for that player. The draw is mandatory even if zero/one cards were discarded.
   - **Token count:** count only nonland cards among the cards actually discarded this way. A land card (including artifact lands, creature lands and land cards with other types) does not count. A nonland card with multiple types (artifact creature, enchantment creature, etc.) counts. Use the card's characteristics in hand (front face for modal double-faced cards). Create that many 1/1 red Elemental creature tokens with no abilities, under your control, untapped. Token creation triggers apply. The tokens are created after the draw, as written.
3. **Graveyard ability — `{3}{R}{R}, Exile this card from your graveyard: Create two 1/1 red Elemental creature tokens`.**
   - Activated ability that functions only from your graveyard. It is not a mana ability; it uses the stack and can be responded to.
   - Cost: `{3}{R}{R}` plus exiling this card from your graveyard. The exile is part of the cost, so the card is already exiled when the ability is on the stack. If the card is not in your graveyard, the ability cannot be activated. If the card is removed from the graveyard before activation, it cannot be activated; if it is removed in response to activation, the cost has already been paid and the ability still resolves.
   - No timing restriction: activate any time you have priority, at instant speed.
   - Effect: create two 1/1 red Elemental creature tokens under your control. If the ability is countered, no tokens and the card remains exiled. If you have multiple copies in the graveyard, each can be activated separately.
   - If the card is a commander, the commander replacement effect may send it to the command zone instead of exile; the cost is still considered paid and the ability resolves. Handle the commander exception if the app supports it.
4. **Token definition.** The Elemental token is red, creature type Elemental, 1/1, no abilities. This is distinct from the existing white 1/1 Spirit Soldier token; do not reuse that definition.

### Human-seat requirements

- On ETB, show the discard prompt. If the hand has two or more cards, require exactly two; if fewer, discard all. Show which discarded cards are nonland and how many Elementals will be created.
- After the discard, draw two and create the Elementals. Do not let the player choose the order differently from the card's order.
- On the graveyard ability, offer it whenever the card is in the human graveyard and `{3}{R}{R}` is payable; show the exile cost and the token result. Resolve at instant speed through the stack.
- Display the Elemental token correctly (red 1/1, no abilities). Do not use the generic `buildTokenCard` white 1/1 path.
- Handle counters/tokens and undo atomically.

### Bot-seat requirements

- Choose discards. The bot must compare keeping two cards vs. making Elementals and drawing two; it may discard nonlands to get tokens, or lands to preserve spells. It must respect the "exactly two or all" rule.
- Draw two and create the right number of tokens; count nonlands correctly.
- Decide whether to activate the graveyard ability: mana cost, board state, token value. The bot must see its own graveyard and offer the ability; it must not require the card to be on the battlefield.
- The bot must not use the generic `parseCardEffects` path for this trigger: that parser sees "draw two" and may see a generic token, but it does not model the discard, the exact count, or the graveyard ability.

### Edge cases and interactions

- Hand of zero or one: discard what exists, draw two (official ruling). Hand of zero still draws two.
- Hand of three: discard exactly two, keep one, draw two.
- A discarded land produces no token; a discarded nonland produces one. A card that is both a land and a nonland type is a land, so no token.
- Madness: the card is discarded (exiled instead of graveyard) and still counts as a nonland discarded; the madness trigger can be used.
- Replacement effects that prevent a discard: the card is not discarded, so it does not count; handle the difference between "discarded" and "moved to graveyard."
- Multiple Seasoned Pyromancers entering at once: each triggers; resolve one, then the next. The second may have fewer cards to discard.
- Trigger copying: each copy discards/draws/makes tokens separately.
- If the ETB trigger is countered, no discard/draw/tokens.
- If the creature is killed in response to its own ETB, the trigger still resolves.
- The graveyard ability is not a cast; "whenever you cast" does not trigger. It can be activated in response to something and can be countered.
- If the card is exiled from the graveyard in response to the unearth/activation, the cost for the graveyard ability is already paid when it is activated; the ability resolves.
- Tokens enter with summoning sickness (they are creatures) and no haste.

### Shared primitives

**Can reuse:** `parseManaCostDetailed` for `{3}{R}{R}`; `cardHasKeyword`; `battlefield-entries` is a useful contract template for ETB triggers (but only Henge is implemented); `buildTokenCard` has a token-builder skeleton; `botEngine.drawCards` has a draw helper.

**Does not exist yet:**
- A general ETB trigger pipeline (collection on entry, stack object, resolution after responses) for all permanents, not only The Great Henge.
- A discard action for the human and bots: choose N cards, all-or-partial hand, simultaneous discard, replacement effects, discard triggers.
- Nonland/land card predicates over hand characteristics.
- A token registry with a red 1/1 Elemental (and other predefined tokens); current `buildTokenCard` only knows Treasure and a white 1/1 Spirit Soldier.
- Graveyard activated abilities with self-exile costs and any-priority timing.
- Trigger copying / multiple simultaneous entries; bot policy for discards and graveyard use.

---

## 6. Ravenous Gigantotherium

- **scryfall_id:** `ca260253-40b8-4846-9e41-4e9cfc56d691`
- **Mana cost:** `{5}{G}{G}`
- **Type line:** Creature — Beast
- **Colour identity:** G
- **Power/toughness:** 3/3
- **Set:** C20
- **Oracle text:**

```text
Devour 3 (As this creature enters, you may sacrifice any number of creatures. It enters with three times that many +1/+1 counters on it.)
When this creature enters, it deals X damage divided as you choose among up to X target creatures, where X is its power. Each of those creatures deals damage equal to its power to this creature.
```

### Rules obligations (human and bot)

1. **Static — Devour 3.**
   - Devour is a static ability that generates a replacement effect modifying how the creature enters. It is not an ETB trigger and does not use the stack.
   - As the creature enters, its controller may sacrifice **any number** of creatures they control, including zero. The entering creature itself is not on the battlefield yet and cannot be sacrificed. Creatures entering the battlefield at the same time as it cannot be sacrificed (official ruling).
   - Each creature sacrificed this way causes the entering creature to enter with three `+1/+1` counters. Sacrifice the chosen creatures as part of the entry; their death/sacrifice triggers go on the stack after the creature has entered.
   - The counters are part of "enters with", not "put"; effects that trigger on counters being put do not trigger, while effects that modify entering-with-counters or counter placement apply according to their wording. Track `+1/+1` counters separately from other counter types.
   - If a creature is illegal to sacrifice (for example "can't be sacrificed"), it cannot be chosen. Tokens can be sacrificed (they cease to exist). Creatures with death triggers trigger.
   - If the creature enters from any zone (cast, reanimation, etc.), devour applies. If it enters as a token copy or a copy with the ability, devour applies if the copy has it.
2. **ETB trigger — divided damage.**
   - Triggered ability; it triggers when the creature enters. It goes on the stack after the entry (including devour). It can be responded to. If the source leaves before resolution, the trigger still resolves; use last-known information where needed.
   - **X is locked as the ability is put on the stack** (official ruling): X equals its power at that moment, including devour counters and static power bonuses. Static abilities apply before the trigger is put on the stack. Spells, activated abilities and triggered abilities cannot raise its power in time to change X (no player gets priority between the entry and the trigger going on the stack). If power is 0 or less, X = 0.
   - Choose **up to X target creatures** (any creatures, any player's, including Ravenous Gigantotherium itself). Choose the targets and divide the damage as the ability is put on the stack (official ruling). Each chosen target must receive at least 1 damage; the total assigned must be exactly X; you cannot choose more than X targets and cannot assign 0 to a chosen target. You may choose zero targets; then no damage is dealt and no back-damage occurs (official ruling).
   - **Damage division is locked** at that time. If power changes after the trigger is on the stack, the damage does not change.
   - On resolution: deal the divided damage to the chosen targets. Then each of those creatures deals damage equal to its power to Ravenous Gigantotherium. This is all part of one resolution; state-based actions are checked after, so a creature dealt lethal damage still deals its back-damage (official ruling). The back-damage uses each target's power as it resolves (current power; if it changed, use the new value; if the target is gone/illegal, it deals no damage).
   - If some targets become illegal, the original division still applies but the damage that would have been dealt to the illegal targets is not dealt; those targets do not deal back (they are no longer legal).
   - Damage events use the full damage rules: deathtouch (any damage is lethal), lifelink (controller gains life), infect/wither (`-1/-1` counters), protection/prevention/replacement, indestructible, damage triggers, death triggers. Trample and first/double strike are irrelevant because this is not combat damage.
3. **Targeting.** "Up to X target creatures" is a target restriction; hexproof/shroud/protection affect target selection. The effect does not target players or planeswalkers. The back-damage is not a separate targeting event; it applies to the creatures that were targeted and are still legal.

### Human-seat requirements

- On entry, show the devour modal: select any number of other creatures you control, show `3 × N` counters, and confirm. Do not allow selecting the entering creature or creatures entering simultaneously. Apply the sacrifices and counters before the ETB trigger goes on the stack.
- After entry, build the ETB trigger with X = the creature's power. Prompt for up to X target creatures across all battlefields, then a division UI that enforces each target ≥ 1 and total = X. Allow zero targets.
- Resolve the divided damage and the simultaneous back-damage. Show deathtouch/lifelink/infect/protection/prevention results. Handle deaths and triggers after the resolution.
- If the creature is gone before resolution, apply last-known information for X and handle the missing back-damage recipient.
- Do not use the existing single-target `getTargetingSpec` path; it supports one target, a fixed amount, and no division.

### Bot-seat requirements

- Decide devour: sacrifice low-value creatures/tokens, consider death/sacrifice triggers, counter doublers and the value of a larger body vs. keeping blockers. Never sacrifice key creatures; compute the resulting power and X.
- Choose targets: prefer creatures the bot can kill profitably, consider deathtouch (one point is lethal), indestructible/protection (waste), and return damage. Avoid targeting a huge creature that would kill Gigantotherium unless the trade is good.
- Assign damage: each target ≥ 1, total = X; allocate lethal damage where useful; account for the target's power in the back-damage. Handle zero targets.
- The bot must lock X and the division at trigger time, not at resolution. The bot must not "recompute" X after a power change.
- The bot must use the same damage engine as the human seat; no separate approximation.

### Edge cases and interactions

- Devour zero: enters as a 3/3, X = 3 (or 3 + static bonuses). Devour N: enters with 3N counters; X = 3 + 3N + static bonuses.
- Creatures entering simultaneously with it cannot be devoured; tokens created at the same time cannot be sacrificed.
- Sacrificing a creature with a death trigger: the trigger waits and goes on the stack after the creature enters, alongside the ETB trigger; order is APNAP/controller choice.
- If a counter-doubling effect applies to "enters with" counters, the number of counters may change; the ETB trigger uses the actual power after that.
- X locked at trigger: a Giant Growth after the trigger does not add damage; an anthem static bonus before the trigger does.
- Zero targets: no damage, no back-damage (official ruling).
- Targets illegal at resolution: original division, no damage to illegal targets, no back-damage from them.
- Target is Ravenous Gigantotherium itself: it deals part of X to itself and then deals its own power back to itself as one of "those creatures." This is legal and can kill it.
- Target has protection from the source: damage to it is prevented, but it remains a target and deals back-damage.
- Source has deathtouch/lifelink/infect: apply to the divided damage. Target has those keywords: apply to the back-damage.
- Source leaves before resolution: the trigger still resolves; use LKI for X, but "this creature" is gone for the back-damage. Handle the missing recipient.
- If the source is a token copy, the trigger still resolves after it leaves.

### Shared primitives

**Can reuse:** `getEffectiveCreaturePower` (base power + counters) and `parsePowerValue`; `cardHasKeyword`; `isPermanentCard`; the nascent damage handling in the tabletop is not sufficient.

**Does not exist yet:**
- A replacement-effect framework for "as this enters" choices (devour), with sacrifice selection and counters placed on entry.
- Typed `+1/+1` counters and counter-placement/doubling rules.
- A trigger-to-stack timing model that freezes X at trigger time.
- Multi-target selection with an "up to X" cap and a damage-division UI/validator (each ≥ 1, total = X).
- A damage event pipeline: source, amount, multiple targets, deathtouch/lifelink/infect/wither, prevention/replacement, marked damage, state-based actions, damage/death triggers, and simultaneous back-damage.
- Last-known-information handling for a source/target that leaves before resolution.
- Bot policy for devour sacrifices, target selection and damage division.

---

## 7. Seek Bolas's Counsel

- **scryfall_id:** `edf62ee7-1800-4748-87a8-0432635b4f60`
- **Mana cost:** `{U}{B}{R}`
- **Type line:** Sorcery
- **Colour identity:** B,R,U
- **Set:** CMB2 (Mystery Booster Playtest Cards 2021; set type `funny`)
- **Oracle text:**

```text
Choose one at random —
• You get an emblem with "At the beginning of your upkeep, pay {U}{B}{R}. If you don't, you lose the game."
• Each player discards their hand.
• Planeswalk to Pools of Becoming. (Once there, you can roll the planar die only if you're playing Planechase.)
• For each opponent, exile cards from the top of their library until you exile a nonland card. You may cast those cards without paying their mana costs.
• Destroy all creatures and non-Bolas planeswalkers.
• You get an emblem with "You can cast nonland cards from your sideboard."
```

**Card status.** This is a playtest card from a `funny` set. Scryfall reports `not_legal` in every format and `games: ["paper"]`. If the local app intends only format-legal decks, this card should be treated as non-playable; if the app deliberately supports playtest/casual cards, the six modes below are the full rules burden. The ledger row is not "verified" until either all six modes work for both seats or the card is explicitly excluded as non-playable by a documented policy.

### Rules obligations (human and bot)

1. **Casting and the random mode.**
   - `{U}{B}{R}` sorcery: sorcery timing (main phase, empty stack, priority). The mode is chosen **at random** as the spell is cast, before the spell is put on the stack; the player does not choose the mode. The random choice must be uniform and public.
   - Once the random mode is chosen and the player has begun casting, the player cannot choose to stop unless there is no way to complete the cast (for example, they cannot decline to activate mana abilities to pay; official ruling). If they cannot pay, the cast is not legal.
   - A copy of the spell copies the chosen mode; do not re-roll the random mode for a copy. If the spell is cast without paying its mana cost, the random mode is still chosen. If the spell is countered, no mode resolves.
2. **Mode 1 — upkeep-payment emblem.**
   - Create an emblem under the caster's control with the ability: "At the beginning of your upkeep, pay {U}{B}{R}. If you don't, you lose the game."
   - Emblems are non-permanent objects in the command zone. They cannot be destroyed, exiled, bounced or targeted; they are not permanents and are not affected by "destroy all permanents" or similar. They persist for the rest of the game (or until the player leaves).
   - The emblem's ability is a triggered ability that triggers at the beginning of its controller's upkeep. It goes on the stack and can be responded to. On resolution, the controller may pay `{U}{B}{R}`. They may activate mana abilities to pay. If they do not pay (including if they cannot), they lose the game. The payment is optional in the "if you don't" sense; choosing not to pay loses the game.
   - Multiple emblems trigger separately; each requires its own payment or the controller loses. The trigger is mandatory; the payment is the only choice.
3. **Mode 2 — each player discards their hand.**
   - Each player, including the caster, discards their entire hand simultaneously. A player with an empty hand does nothing. Replacement effects (madness: exile instead but still discard; other "if you would discard" effects) apply; discard triggers apply. The discards are simultaneous; triggered abilities go on the stack after resolution.
   - A player who cannot discard some card (an effect prevents it) keeps that card; handle partial discards. No draw occurs.
4. **Mode 3 — planeswalk to Pools of Becoming.**
   - In a Planechase game: planeswalk from the current plane to the plane card **Pools of Becoming**; do not reveal the top card of the planar deck (official ruling). Each player controls the current plane during their turn. Pools of Becoming has:
     - "At the beginning of your end step, put the cards in your hand on the bottom of your library in any order, then draw that many cards."
     - "Whenever you roll CHAOS, reveal the top three cards of your planar deck. Each of the revealed cards' CHAOS abilities triggers. Then put the revealed cards on the bottom of your planar deck in any order."
   - The planar die may be rolled only if you are playing Planechase; the parenthetical reminder confirms this. If the app does not implement Planechase, mode 3 is a no-op (you "planeswalk" to a plane that is not represented by a plane card, and cannot roll the planar die). For 100% rules support, a Planechase subsystem is required: plane cards, current plane, planar deck, planar die, CHAOS triggers, planeswalk action, and the rule that each player controls the current plane during their turn.
5. **Mode 4 — exile until nonland and free cast.**
   - For each opponent, process that opponent: exile cards from the top of their library one at a time until a nonland card is exiled. The nonland card is included in the exiled set. If the library runs out first, exile all of it; if no nonland is found, no nonland is available to cast. The exiled cards are exiled face up (the effect does not say face down).
   - While the spell resolves, the caster may cast any number of those cards without paying their mana costs. "Those cards" includes all cards exiled for that opponent, but land cards cannot be cast (they are not spells) and the official ruling says you cannot play land cards exiled this way. You may cast zero.
   - Casting rules apply: choose modes/targets; pay additional costs; cannot use alternative costs; if a card has `{X}` in its cost, X = 0; if a mandatory additional cost cannot be paid, that card cannot be cast; card-specific casting restrictions must be respected. The cards are cast during resolution; you cannot wait to cast them later in the turn (official ruling). Handle the timing permission for casting during resolution and the stack ordering of multiple casts (last cast resolves first).
   - If an opponent's library is empty, nothing is exiled for them. If a replacement effect changes exiling, apply it. If a card would be exiled and then cast, it moves from exile to the stack.
6. **Mode 5 — destroy all creatures and non-Bolas planeswalkers.**
   - Destroy all creatures (every player's, including the caster's; tokens included) and all planeswalkers that are **not Bolas planeswalkers**. "Bolas planeswalker" means a planeswalker permanent whose current name includes "Bolas" (for example Nicol Bolas, Dragon-God; Nicol Bolas, God-Pharaoh; Nicol Bolas, the Arisen). Use the current name, including copy/name-changing effects. A permanent that is both a creature and a non-Bolas planeswalker is destroyed by the creature clause; a Bolas planeswalker that is also a creature is destroyed by the creature clause. "Destroy" is not exile: indestructible survives, regeneration shields can replace, "can't be destroyed" survives, and destruction triggers/death triggers apply. The destruction is simultaneous.
7. **Mode 6 — sideboard-cast emblem.**
   - Create an emblem under the caster's control with "You can cast nonland cards from your sideboard." Emblems are non-permanent and cannot be removed.
   - This is a continuous permission: the controller may cast nonland cards from their sideboard, following all normal timing, cost and additional-cost rules. The emblem does not change when they can cast; it only adds the sideboard as a source. Lands cannot be cast (and the emblem excludes lands); they cannot be played from the sideboard. In a Limited event, the sideboard is every card the player opened/drafted that is not in the deck (official ruling); in constructed it is the registered sideboard. If the format has no sideboard (Commander), the emblem has no practical effect.
   - Casting a card from the sideboard removes it from that zone; it goes to the stack and then to its normal destination. Multiple emblems are redundant. The sideboard is not hidden from its owner.
8. **Randomness and mode resolution.** The random mode is rolled once for the spell. If the spell is copied, the copy keeps the mode. If the mode is mode 3 outside Planechase, the spell still resolves and the planeswalk is a no-op; it does not become a different mode.

### Human-seat requirements

- At cast, roll/display the random mode (or log it) before the spell goes on the stack; do not let the player choose. Then execute only that mode.
- Mode 1: create the emblem, show it in a persistent emblem area, and at each upkeep prompt the controller to pay `{U}{B}{R}` or lose. If they cannot pay, resolve the loss.
- Mode 2: prompt every player (human and bots) to discard their hand; apply replacements and discard triggers; no draw.
- Mode 3: if Planechase is supported, move the current plane to Pools of Becoming and expose the planar die/chaos flow; otherwise log that the planeswalk has no represented plane and cannot roll the planar die.
- Mode 4: show each opponent's exiled cards, let the caster choose any nonland cards to cast for free (with additional costs), and resolve those spells during the resolution. Do not allow land plays. Handle empty libraries and zero choices.
- Mode 5: show the mass destruction, keep Bolas-named planeswalkers, apply indestructible/regeneration, resolve deaths/triggers.
- Mode 6: create the emblem and expose the caster's sideboard as a cast source; enforce timing and costs; do not allow lands.

### Bot-seat requirements

- Roll the mode randomly with the same generator as the human; do not choose a favourable mode.
- Mode 1: track the emblem, pay each upkeep if able, otherwise lose. The bot must evaluate the payment against its game plan; it must not forget the trigger.
- Mode 2: discard its hand (all cards); handle discard triggers/replacements. Other bots/humans discard too.
- Mode 3: no-op if Planechase is unsupported; otherwise use the plane/chaos state.
- Mode 4: choose which exiled nonland cards to cast for free, pay additional costs, handle timing and stack order; do not try to play lands. The bot must see opponents' exiled cards.
- Mode 5: apply the mass destruction to all seats; Bolas planeswalkers survive; recalculate its own board.
- Mode 6: cast nonland cards from its sideboard if it has one and the play is useful; respect timing/costs. If the bot has no sideboard, no action.
- The bot must not "optimise" by choosing a mode; the mode is random. Tests should cover every mode.

### Edge cases and interactions

- Random mode during casting: the player cannot back out after the mode is chosen unless the cast is impossible. A counterpell after casting produces no mode effect.
- Mode 1: multiple emblems; each payment separate. If the player has exactly `{U}{B}{R}`, they can pay; if they have no mana, they lose. Paying during resolution can use mana abilities. If the player loses, the game ends (or that player is eliminated in multiplayer).
- Mode 2: a player with madness cards discards them into exile and may cast them; the discard still happened. A player with an empty hand does nothing. Simultaneous discards can trigger multiple "whenever you discard" abilities.
- Mode 3: outside Planechase, the planeswalk is not represented; you cannot roll the planar die. Inside Planechase, Pools of Becoming's end-step hand-bottom-draw and chaos abilities matter. Each player controls the current plane during their turn.
- Mode 4: lands exiled are not playable (official ruling). A spell with `{X}` is cast with X=0. Alternative costs cannot be used. Additional costs can/must be paid. You must cast during resolution. Multiple casts go on the stack; the last cast resolves first. If an opponent's library empties before a nonland, all exiled cards are lands (or the library is empty); nothing castable.
- Mode 5: name-based exception; a copied/renamed Bolas planeswalker survives if its current name includes Bolas. A Bolas planeswalker that is also a creature dies to "all creatures." Indestructible/regeneration apply. Simultaneous destruction.
- Mode 6: sideboard zone must exist in the game, not be skipped. Limited sideboard definition; Commander sideboard may be empty. Casting from sideboard follows normal timing; the emblem does not grant flash.
- The card is not legal in any format; if the app's deck builder filters by legality, the card should not be selectable for legal formats.

### Shared primitives

**Can reuse:** `parseManaCostDetailed` for `{U}{B}{R}` and `{X}`; `spendMana`; `isPlaneswalker`; `cardHasKeyword`; the existing stack overlay and target selection are far too narrow.

**Does not exist yet:**
- Random choice of a spell mode ("choose one at random") at cast time, shared by human and bot, with copy semantics.
- An emblem zone and emblem objects with triggered/static abilities that cannot be removed.
- A "pay or lose the game" resolution effect and a general "you lose the game" condition.
- Per-seat hand discard for all players (mode 2) and cross-seat effects generally.
- A Planechase subsystem: plane cards, current plane, planar deck, planar die, CHAOS triggers, planeswalk action, plane control per turn. Without it, mode 3 cannot be fully supported.
- Exile-until-nonland loops per opponent, and casting cards from exile during resolution without paying mana costs, with additional-cost and X=0 rules.
- A mass-destruction effect with a name-based planeswalker exception and full destroy/indestructible/regeneration semantics.
- A sideboard zone in the game (the table builder currently skips `sideboard`/`maybeboard`) and a continuous "cast nonland cards from your sideboard" permission.
- Card legality/playability metadata and a format filter (the card is not legal anywhere).

---

## 8. Recantation

- **scryfall_id:** `95479839-779e-4dbe-8989-ccf26cc488fe`
- **Mana cost:** `{3}{U}{U}`
- **Type line:** Enchantment
- **Colour identity:** U
- **Set:** USG
- **Oracle text:**

```text
At the beginning of your upkeep, you may put a verse counter on this enchantment.
{U}, Sacrifice this enchantment: Return up to X target permanents to their owners' hands, where X is the number of verse counters on this enchantment.
```

### Rules obligations (human and bot)

1. **Upkeep trigger — optional verse counter.**
   - Triggered ability; triggers at the beginning of the controller's upkeep, goes on the stack and can be responded to. If Recantation leaves the battlefield before resolution, the trigger still resolves but cannot put a counter on a nonexistent permanent.
   - On resolution, the controller chooses whether to put one **verse counter** on Recantation. The choice is optional and made on resolution. If they decline, nothing happens. If they accept, put one verse counter (a typed counter, distinct from `+1/+1` and storage). Counter-placement triggers/replacements apply.
   - Multiple Recantations each trigger separately; each can get a counter. If control changes, the controller at the time the trigger resolves chooses; future triggers belong to the new controller's upkeeps.
   - If the enchantment is phased out or has left, the counter cannot be put. If it is a copy, it has the ability and counters separately.
2. **Activated ability — sacrifice to bounce up to X.**
   - Activated, non-mana ability; no timing restriction, so any time the controller has priority (instant speed). It uses the stack and can be responded to.
   - Cost: `{U}` plus sacrificing Recantation. The sacrifice is part of the cost, so the enchantment is no longer on the battlefield when the ability is on the stack. `X` is the number of verse counters it had when the ability was activated, fixed before the sacrifice is paid; an implementation that reads the count after the permanent has left must use **last known information** for that same value. The official ruling confirms that adding a verse counter is optional and cannot be done retroactively.
   - Choose up to `X` target permanents (any players' permanents) when putting the ability on the stack. Each target must be a permanent; targets must be distinct; you may choose fewer than X, including zero. `X = 0` is legal and lets you sacrifice Recantation for no bounce (useful for sacrifice triggers).
   - On resolution, return each still-legal target to its **owner's** hand (not the controller's hand). If a target is illegal (left the battlefield, gained protection from the effect, etc.), it is not returned; the rest are. If a target is a token, it moves to the hand zone but tokens cease to exist outside the battlefield, so the practical result is that the token ceases to exist. Replacement effects ("if this would leave the battlefield, exile it instead") apply.
   - If the ability is countered, the enchantment remains sacrificed (cost paid) and no permanents are returned.
   - If an effect removes counters from Recantation before activation, X is lower. If an effect doubles counters placed on it, the upkeep trigger may put two.
3. **X is fixed at activation, not resolution.** A response that would add/remove verse counters after the ability is on the stack does not change X. Responses can remove targets but not change the number.
4. **Owner vs controller.** The bounce returns to the owner's hand, which matters for stolen permanents and tokens.

### Human-seat requirements

- At each upkeep, put the optional trigger on the stack and prompt yes/no. On yes, add one verse counter; on no, nothing. Show the counter count separately from `+1/+1`.
- On activation, show X = current verse counters, let the player choose up to X target permanents across all battlefields, pay `{U}`, sacrifice the enchantment, and resolve. Allow X=0 with a clear confirmation.
- Use last-known information for X after the sacrifice; the UI must not read the (now gone) permanent's counters from the battlefield after the sacrifice.
- Return targets to their owners' hands, not the activator's hand; handle tokens and replacement effects.

### Bot-seat requirements

- Decide each upkeep whether to add a verse counter. Usually yes, but the bot may decline if it plans to sacrifice or if a counter trigger would hurt it.
- Decide when to crack: based on X, available `{U}`, board state, and the value of bouncing opposing permanents vs. keeping the enchantment for more counters.
- Choose up to X targets, prioritising the opponent's best permanents; handle owner-vs-controller; handle tokens/replacements. Pay `{U}` and sacrifice; use the pre-sacrifice counter count (LKI).
- The bot must track verse counters per Recantation, not as a generic `counters` integer, and must not treat them as `+1/+1`.

### Edge cases and interactions

- Zero verse counters: you may still activate, X=0, sacrifice, and return nothing. This is legal and can matter for "when this is sacrificed" triggers.
- Sacrificing in response to the upkeep trigger: the trigger still resolves but there is no permanent to put a counter on.
- Multiple Recantations: separate counters and separate activations; sacrificing one does not affect the other.
- Counter removal/doubling: X reflects the counters actually on it at activation; a doubler changes the upkeep trigger's result.
- Target becomes illegal: the rest are still returned. If all targets are illegal, nothing is returned.
- Target is a token: it ceases to exist; no card in hand.
- Target is controlled by another player but owned by you: it returns to your hand.
- The ability is not a mana ability; it can be responded to (counter the ability, remove targets, etc.), but the sacrifice is already paid.
- If Recantation is a commander? It is not legendary; if a commander somehow, the command-zone replacement for the sacrifice? Sacrificing to the graveyard could be replaced by the command zone; handle the commander rule if supported.

### Shared primitives

**Can reuse:** `parseManaCostDetailed` for `{U}`; `battlefield`/graveyard zone helpers; `target` selection architecture (but only single-target currently).

**Does not exist yet:**
- Optional upkeep triggers with a yes/no choice for all seats (the current phase trigger parser has no "may" and no counters).
- Typed counters (verse) and counter display; the current integer `counters` is not typed.
- Activated abilities with a sacrifice-self cost, any-priority timing, and last-known-information X.
- Multi-target selection with an "up to X" cap across all players, and return-to-owner's-hand semantics.
- Token bounce handling and replacement effects for leaving the battlefield.
- Bot policy for counter accrual and when to sacrifice.

---

## 9. Phyrexian Dragon Engine

- **scryfall_id:** `e2b826be-4256-4fd6-ad4d-6c80933ee940`
- **Mana cost:** `{3}`
- **Type line:** Artifact Creature — Phyrexian Dragon
- **Colour identity:** R (mana cost is colourless; identity comes from the unearth cost and meld reminder)
- **Power/toughness:** 2/2
- **Set:** BRO
- **Oracle text:**

```text
Double strike
When this creature enters from your graveyard, you may discard your hand. If you do, draw three cards.
Unearth {3}{R}{R}
(Melds with Mishra, Claimed by Gix.)
```

### Rules obligations (human and bot)

1. **Static — Double strike.**
   - Double strike is a static combat ability. The creature deals combat damage in both the first-strike combat damage step and the regular combat damage step. It needs a proper two-step combat damage system, including interactions with first strike, deathtouch, lifelink, trample, indestructible, protection, and blockers that survive the first step. The current combat engine resolves a single damage event and has no first-strike step (bot combat and the human combat both use one pass).
2. **ETB trigger — enters from your graveyard.**
   - Triggered ability with an origin condition: it triggers only if the creature enters the battlefield **from its controller's graveyard**. It does not trigger when cast from hand, cast from exile, cast from the graveyard (casting moves the card from graveyard to the stack and it enters from the stack), put from hand/library/exile, or created as a token. It does trigger when returned directly from the graveyard to the battlefield (unearth, reanimation, "put target creature card from your graveyard onto the battlefield").
   - "Your graveyard" is controller-relative: if an opponent reanimates this card from your graveyard, the permanent is controlled by the opponent and "your graveyard" for its ability is the opponent's graveyard, which is not where it came from, so the ability does not trigger. This is a subtle but correct reading; document it in the implementation.
   - Trigger goes on the stack and can be responded to. On resolution, the controller chooses whether to discard their hand. If they choose yes, discard the entire hand simultaneously; if they choose no, nothing. If they choose yes with an empty hand, that is a legal discard of zero cards and the "if you do" condition is satisfied, so draw three. (No official ruling contradicts this; the wording is "discard your hand", not "discard one or more cards".)
   - Discard is a real discard event: replacement effects (madness, "exile instead") and discard triggers apply. Draw three cards one at a time; if the library empties, the player loses on the failed draw. If the trigger is copied, each copy resolves separately; after the first copy empties the hand, later copies can still choose to discard an empty hand and draw three under the same reading.
   - If the creature leaves before the trigger resolves, the ability still resolves (discard/draw). If the trigger is countered, nothing.
3. **Unearth `{3}{R}{R}`.**
   - Unearth is an activated ability that functions only from the graveyard: `{3}{R}{R}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step. Activate only as a sorcery.`
   - Timing: sorcery timing only (your main phase, empty stack, priority). The card remains in the graveyard while the ability is on the stack. If the card leaves the graveyard before resolution, the ability does nothing (costs still paid). If the ability is countered, nothing.
   - On resolution: return the card to the battlefield under your control. It gains haste. Create a delayed triggered ability: "Exile it at the beginning of the next end step." Also apply the unearth replacement effect: if the permanent would leave the battlefield for any reason, exile it instead. These are part of the effect, not abilities of the permanent; they function even if the permanent loses all abilities, and they cannot be removed. If the delayed trigger is countered, the permanent stays, but the leave-exile replacement remains.
   - "Next end step": the next end step to begin after the ability resolves. Since unearth is sorcery timing on your main phase, this is usually your end step this turn. If the permanent has already left, the delayed trigger does nothing when it resolves.
   - Haste applies immediately; the creature can attack/tap. It enters as a new object with no counters/attachments from its previous battlefield existence. Unearth is not a cast: "whenever you cast" does not trigger; "enters from your graveyard" does trigger (its own ETB).
   - If the permanent would die, it is exiled instead, so no death triggers. If it would be returned to hand/library, exile instead. If a spell/ability tries to exile it, that succeeds. If it is a commander, the commander replacement effect may apply to the exile (owner's choice); handle the commander variant if supported.
4. **Meld pair (pair interaction).**
   - The reminder text "(Melds with Mishra, Claimed by Gix.)" is not an ability on Phyrexian Dragon Engine. The meld instruction is on **Mishra, Claimed by Gix**: "Whenever you attack, each opponent loses X life and you gain X life, where X is the number of attacking creatures. If Mishra, Claimed by Gix and a creature named Phyrexian Dragon Engine are attacking, and you both own and control them, exile them, then meld them into Mishra, Lost to Phyrexia. It enters tapped and attacking."
   - For 100% support of this card in games where Mishra is present, implement the meld interaction: when the condition is met, exile both cards and meld them into a single permanent represented by both cards, with the characteristics of the combined back face (Mishra, Lost to Phyrexia: legendary artifact creature — Phyrexian Artificer, 9/9, colour indicator B/R, mana value 3 + 4 = 7). The melded permanent is a new object: counters, attachments, Auras, Equipment and effects on either front face do not carry over; it enters tapped and attacking. Its abilities are the back face's abilities. When it leaves the battlefield, both cards go to the graveyard (or the appropriate zone) face up; if put into a library, the owner chooses their relative order.
   - Only two cards of the same meld pair can meld. Tokens, non-meld cards and mismatched pairs cannot be melded; if an effect tries, the cards remain in exile. If you control more than one object with the required name, choose one. While a meld card is in any zone other than the battlefield, it has only its front-face characteristics.
   - For this audit, meld is a dependency on Mishra, Claimed by Gix; the engine cannot claim full support of the reminder/pair interaction without meld support, even though Phyrexian Dragon Engine has no meld ability of its own.
5. **Keywords and colour identity.** Double strike and unearth are keywords. The card's colour identity is red because of the unearth cost; the mana cost is colourless. The meld back face has a colour indicator (B/R) but that does not change the front face's identity for Commander deck construction.

### Human-seat requirements

- Implement first-strike and regular combat damage steps for double strike; handle blocked/unblocked damage assignment in both steps.
- On entry, detect the origin zone. If it entered from the controller's graveyard, put the optional trigger on the stack and prompt "discard your hand?" If yes, discard all and draw three; if no, nothing. Handle an empty hand as a legal yes.
- On unearth, offer the ability only from the human graveyard at sorcery timing and with `{3}{R}{R}` payable. On resolution, put the card onto the battlefield with haste, show the delayed exile at the next end step, and apply the leave-exile replacement. Handle the delayed trigger being countered (the permanent stays but is still exiled if it later leaves).
- If Mishra, Claimed by Gix is present and the meld condition is met, run the meld flow and replace both cards with the melded object.
- Do not treat the card as a normal cast-from-graveyard; unearth is a return, and the ETB-from-graveyard trigger applies.

### Bot-seat requirements

- Use double strike correctly in combat (two damage steps, first-strike blockers, deathtouch/lifelink, etc.). The current single-pass combat undercounts it.
- On entering from the graveyard, decide whether to discard the hand and draw three. This is a strong effect; the bot should usually say yes unless the hand is essential and it cannot afford to lose it (but note the draw is three, so the decision is about the hand's value plus the risk of drawing from an empty library).
- Use unearth when profitable: mana available, sorcery timing, a useful body now, and awareness that it is exiled at the next end step and cannot be reanimated again. The bot must not try to keep it past the end step, and must not plan around it surviving.
- If the bot controls both Mishra and Phyrexian Dragon Engine and attacks with both, implement the meld trigger and use the merged 9/9; handle the new object's abilities. This is likely out of scope until Mishra is implemented.
- Do not use the generic `parseCardEffects` parser: it sees "draw three" but not the origin condition, the optional discard, unearth, or meld.

### Edge cases and interactions

- Enters from graveyard via unearth: ETB triggers; unearth's delayed exile still applies; if it leaves before the end step, it is exiled instead of going to the graveyard.
- Enters from graveyard via reanimation: ETB triggers; no unearth replacement (the reanimation effect's own rules apply).
- Cast from graveyard (e.g., a "you may cast from your graveyard" effect): enters from the stack, not the graveyard, so no trigger.
- Enters from exile/hand/library: no trigger.
- Opponent reanimates it from your graveyard: controller-relative "your graveyard" means no trigger (subtle).
- Empty hand plus "discard your hand": legal; draw three.
- Hand with madness cards: discard into exile, may cast; the discard still happened; draw three.
- Library with fewer than three cards: draw as many as possible; the failed draw causes a loss.
- Trigger copy: each copy discards/draws separately; the hand may be empty for later copies, which still draws three under the empty-hand reading.
- Unearth + commander: the commander replacement may send it to the command zone instead of exile; handle if the variant is supported.
- Unearth + "if it would leave the battlefield, exile it instead": no death triggers; the delayed trigger may be redundant if it is already exiled.
- Delayed trigger countered: the permanent remains, but the leave-exile replacement still applies.
- Meld: the melded permanent is a new object; counters/attachments do not carry; mana value is the sum of front faces; if it leaves, both cards go to the graveyard; if one of the pair is not controlled/owned by you or not attacking, no meld; if one is exiled in response, the ability does as much as possible and the meld may fail.

### Shared primitives

**Can reuse:** `cardHasKeyword` (double strike, unearth); `parseManaCostDetailed` for `{3}{R}{R}`; `recursion-power` has a graveyard-return pattern (Eternal Witness) and power parsing; `battlefield-entries` is a template for origin-sensitive entry triggers; `isPermanentCard`.

**Does not exist yet:**
- First-strike and regular combat damage steps (double strike is not correctly supported by the single-pass combat engine).
- Zone-change origin tracking for "enters from your graveyard" and controller-relative graveyard semantics.
- Optional discard-your-hand triggers with draw, including empty-hand handling.
- Unearth as a mechanic: graveyard activated ability, sorcery timing, return, haste, delayed exile at the next end step, leave-exile replacement, interaction with commander.
- Meld as a mechanic: meld pair data, conditional meld trigger, combined back-face object, new-object rules, counters/attachments not carried, mana-value sum, leaves-battlefield handling.
- Last-known information and replacement-effect handling for the source/affected permanent.
- Bot policies for unearth timing, discard decisions and two-step combat.

---

## 10. Thunderbolts

- **scryfall_id:** `a43e9390-379b-40e8-9e30-88c255d912c9`
- **Mana cost:** none
- **Type line:** Card
- **Colour identity:** none
- **Set:** FMSC — Marvel Super Heroes Jumpstart Front Cards, collector number 39
- **Layout:** `front_card`
- **Oracle text:**

```text
(Theme color: {B})
```

### Rules obligations (human and bot)

1. **Not a playable Magic card.**
   - The card has layout `front_card` and type line `Card`. It is a Jumpstart front card used to label a theme packet, not a card with a card type that can be cast or put onto the battlefield. It has no mana cost, no colour, no colour identity, no power/toughness, no loyalty, no keywords and no abilities.
   - Scryfall reports `not_legal` in every format and `games: ["paper"]`. It should not be selectable for any deck, should not be shuffled into a library, and should never appear in a hand, graveyard, exile, command zone or battlefield.
2. **`(Theme color: {B})` is not a rules ability.**
   - The parenthetical is theme/deck-building information. It does not grant black mana, does not make the card black, does not add `{B}` to its colour identity, and does not give it an activated ability. Do not parse it as rules text.
3. **Correct engine behaviour.**
   - Exclude the card from deck construction, random decks, mulligan/hand generation, library generation, and any playable-card picker. Display it only as a catalog/front-card entry with a "front card" label if the catalog UI shows it.
   - If a malformed deck contains it, reject the deck at validation or omit the card; do not create an unstyled typeless permanent or a castable `{0}` spell.
4. **No human actions, no bot actions.** There is nothing to activate, cast, target or choose. The only "support" is metadata and filtering.

### Human-seat requirements

- Do not offer it in the deck builder or in any playable format's card pool. If the catalog is browsable, show it with a `front card` badge and no "add to deck" action.
- If it somehow reaches a game zone, treat it as an invalid card and remove it rather than resolving it.

### Bot-seat requirements

- Bots must never include it in a deck or library. No bot decision involves it.

### Edge cases and interactions

- Do not infer colour or identity from `(Theme color: {B})`.
- Do not treat `Card` as a permanent type, an artifact, or a spell.
- Do not let it be a commander (no legendary creature type, no card type).
- Do not let it be cast for `{0}` (no mana cost does not mean free; it has no spell type).
- If the app models Jumpstart packets, the front card labels the packet and is not one of the 40 deck cards; it may be displayed in a packet preview, never in the game.
- The local `cards` table has no `layout` or legality column, so the app currently cannot distinguish a front card from a normal card by metadata alone. This is a catalog gap, not a gameplay one.

### Shared primitives

**Can reuse:** none needed for gameplay.

**Does not exist yet:**
- Catalog metadata for `layout` (including `front_card`), format `legalities`, and a `games`/playable flag. The `Card` TypeScript type and the `cards` table currently expose neither.
- Deck-validation and card-pool filtering that excludes non-playable/front cards.
- A catalog UI label for non-playable cards.

---

## Cross-card primitive gap summary

The following capabilities are missing across the slice. "Cards" lists the cards in this slice that need them; some also need them for their edge cases only.

| Missing primitive | Why it is required | Cards |
|---|---|---|
| Catalog layout/faces/legality metadata (`layout`, `all_parts`, `legalities`, `games`, playable flag) | Meld pairs, front cards, playtest card legality, copy/face handling | 7, 9, 10 (and 2 for DFC safety) |
| Typed counters with independent per-type counts (storage, verse, `+1/+1`, loyalty, etc.) | Storage/verse counters must not affect P/T; counters on other players' permanents | 1, 4, 6, 8 |
| Generic land mana abilities (tap for `{C}`/fixed colours, no summoning sickness, not name-keyed) | Both lands; current fixed-mana is name-keyed and rejects lands | 1, 3 |
| Conditional activation gate "control a permanent with subtype X" + subtype/type-changing query | Tainted Isle's Swamp requirement; Urborg-style effects | 3 |
| Variable-X mana ability with per-unit colour combination and non-mana costs (counter removal) | Saltcrusted Steppe's storage ability (and no `{T}` cost) | 1 |
| Generic activated-ability model (mana and non-mana costs: tap, `{1}`, sacrifice, exile self, remove counters) | Storage charge, Recantation sac, Seasoned graveyard, unearth | 1, 5, 8, 9 |
| X-value selection at cast and correct X charging | Green Sun's Twilight; `canPlayCardNow` treats X as 0 | 2 |
| Reveal-top-N and hidden-bottom randomisation with a real random order | Green Sun's Twilight; random mode for Seek Bolas | 2, 7 |
| Multi-card selection with type predicates and "at most one creature and at most one land" / "and/or" semantics | Green Sun's Twilight | 2 |
| All-or-nothing destination choice (hand vs battlefield) for a group | Green Sun's Twilight at X ≥ 5 | 2 |
| Non-cast "put onto the battlefield" path (enters tapped, as-enters replacements, ETB triggers, no land play) | Green Sun's Twilight; reanimation/unearth | 2, 6, 9 |
| General triggered-ability engine (ETB, upkeep/end, attack, dies, leaves graveyard, cast, draw, discard; stack, APNAP, optional, delayed, copies) | Nearly every card in the slice | 2, 4, 5, 6, 8, 9 (and 7's emblems) |
| Replacement-effect framework (as-enters choices, leave-exile, counter doubling, draw/discard replacement, damage prevention) | Devour, unearth, storage/verse counters, madness | 1, 5, 6, 8, 9 |
| Continuous effects / layers (P/T, type/subtype, ability grants/removals, control, copy, name changes) | Flying, Bolas name filter, Swamp subtype, animated lands, meld/copy | 1, 3, 4, 7, 9 |
| Multi-target selection and damage division (up to X, each ≥ 1, total = X) locked at trigger time | Ravenous Gigantotherium; Recantation's up-to-X bounce | 6, 8 |
| Damage event pipeline (source, amount, multiple targets, deathtouch/lifelink/infect/wither, prevention/replacement, marked damage, SBAs, damage/death triggers, simultaneous back-damage) | Ravenous; mass destruction; combat | 4, 6, 7, 9 |
| Last-known-information handling for sources/targets that leave | Recantation X, Ravenous source, unearth | 6, 8, 9 |
| Sequential distinct-player choice primitive, including solo/2-player fallbacks and cross-seat prompts | Gluntch's three distinct players | 4 |
| Cross-seat effect application (counters on another player's creature chosen by them, draw for another, tokens for another, discard for all, exile from opponents' libraries) | Gluntch, Seek Bolas, general multiplayer | 4, 7 |
| Token registry with predefined tokens (red 1/1 Elemental, Treasure, Powerstone, etc.) and creation for any seat | Seasoned Pyromancer, Gluntch, meld result | 4, 5, 9 |
| Hand-discard action (all or N, simultaneous, replacements, triggers, partial hand) | Seasoned Pyromancer, Seek Bolas mode 2, PDE | 5, 7, 9 |
| Graveyard activated abilities with self-exile/sacrifice costs and any-priority timing | Seasoned Pyromancer, unearth | 5, 9 |
| Unearth mechanic (return, haste, delayed exile, leave-exile replacement, sorcery timing) | Phyrexian Dragon Engine | 9 |
| Meld mechanic (pair data, conditional trigger, combined back face, new object, mana value sum) | Phyrexian Dragon Engine + Mishra | 9 |
| Emblem zone and emblem abilities (non-permanent, unremovable, triggered/static) | Seek Bolas modes 1 and 6 | 7 |
| "Pay or lose the game" resolution effect and general loss conditions (including drawing from an empty library) | Seek Bolas mode 1; Gluntch's draw; PDE's draw | 4, 7, 9 |
| Sideboard zone in-game and "cast nonland cards from sideboard" permission | Seek Bolas mode 6 | 7 |
| Random modal selection ("choose one at random") at cast, shared by human and bot | Seek Bolas's Counsel | 7 |
| Exile-until-nonland loop per opponent + free cast from exile during resolution (additional costs, X=0, no alternative costs, no land plays) | Seek Bolas mode 4 | 7 |
| Mass destruction with a name-based planeswalker exception and destroy/indestructible/regeneration semantics | Seek Bolas mode 5 | 7 |
| Planechase subsystem (plane cards, current plane, planar deck, planar die, CHAOS triggers, planeswalk, plane control per turn) | Seek Bolas mode 3 (no-op outside Planechase) | 7 |
| First-strike and regular combat damage steps (double strike) | Phyrexian Dragon Engine | 9 |
| Proper flying/reach evasion and blocking for both seats | Gluntch | 4 |
| Per-seat phase-trigger scheduling (upkeep/end) for every player, not only the human battlefield | Gluntch, Recantation, emblem upkeep | 4, 7, 8 |
| Bot policies for all new choices (storage, X, reveal picks, discard, devour, damage division, player choices, unearth, free casts) | All cards for bot parity | 1–9 |
| Non-playable/front-card filtering in deck building and catalog UI | Thunderbolts | 10 |

## Ledger and verification note

- The ten rows are still `pending` in `database/card-rules/coverage.csv`; this audit does not change the ledger.
- None of these cards has an implementation or behaviour test in this slice. Several pieces of the current engine are partial and must not be mistaken for support:
  - `parseCardEffects` is a generic text parser that can extract "draw two" or "create a token" but does not model triggered abilities, choices, zones, costs or timing. It must not be used as the implementation for these cards.
  - `parsePhaseTriggers` handles only a few fixed upkeep/end effects on the human battlefield, with no `may`, counters, players or cross-seat effects.
  - `canPlayCardNow` records `hasX` but charges X as 0; it cannot validate Green Sun's Twilight's X.
  - `buildTokenCard` knows only Treasure and a white 1/1 Spirit Soldier; the red 1/1 Elemental and Powerstone tokens are not correctly represented.
  - `CardInstance.counters` is a single integer treated as a `+1/+1` bonus; storage, verse and other counter types cannot be represented.
  - Combat is a single damage pass; first strike/double strike and flying/reach blocking are not fully enforced.
  - The table builder skips `sideboard` and `maybeboard`; there is no in-game sideboard for Seek Bolas mode 6.
  - The `Card` type and the `cards` table have no `layout`, `all_parts`, `legalities` or `games` fields, so front cards, meld pairs and playtest legality cannot be detected from the catalog.
- Promotion path: implement each card behind a shared-primitive layer, add behavioural tests for the human resolver and the bot resolver, and only then set `verified`. A partial module or a text-parser match is not verification.
