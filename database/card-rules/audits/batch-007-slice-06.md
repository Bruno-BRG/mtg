# Batch 007, slice 06 — rules audit (data rows 651–660)

Read-only audit. No application code, ledger row, test, or `coverage.csv` status was
changed. Each section records what 100% rules support would require for **both** the
human tabletop seat (H) and the bot seat (B); an audit is not an implementation and
must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 651–660 excluding
  the header. Batch 7, slice 6 by the README formula: `(7-1)*100 + (6-1)*10 + 1 = 651`.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, color identity,
  keywords and printing below were read from that table by `scryfall_id`.
- **Ledger semantics:** `pending` means only that no complete verification is recorded;
  it does not mean "unsupported". `audited` here likewise does not mean "supported".
- **Parser caveat:** the current line parsers (`parseCardEffects`, `parsePhaseTriggers`,
  `getTargetingSpec`, `getTapAbilityMana`, `getTapAbilityLifeGain` in
  `resources/js/lib/mtgRules.ts`) are zone-, trigger- and target-blind. Several cards
  below would produce *false positives* if wired through those helpers. A text match is
  not support and must not be used as the implementation shortcut.
- **Terminology:** **[existing]** = a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today. **[partial]** =
  only a narrow, card-specific or text-matching approximation exists. **[new]** = the
  capability is absent and must be built once and shared by both seats.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 651 | 7 | Vito's Inquisitor | 9030048a-b866-4a89-8d4a-aa55411463e4 | LCI, common |
| 652 | 7 | Mesmeric Orb | e24fbdbb-f2ae-4823-9d2a-4c505332aa5b | 2XM, rare |
| 653 | 7 | Territorial Bruntar | dbb25585-6048-4a85-828e-675bf0da6508 | EOE, uncommon |
| 654 | 7 | Autumn's Veil | b911fee0-c30b-4d68-a9e2-61c40ece68b0 | M12, uncommon |
| 655 | 7 | The Mycosynth Gardens | 0a6f0408-6758-495f-9d6c-7686a1542fbd | EOC, rare |
| 656 | 7 | Meteor Storm | 36489b24-f8a8-46b6-b879-0a5ce400a6dc | INV, rare |
| 657 | 7 | Rage Reflection | b767e176-1df5-4adc-bf6b-418d71b4dbbe | 2XM, rare |
| 658 | 7 | Consuming Sinkhole | 82a42b28-3d1b-4432-b8c9-2d42e4d0e1c5 | OGW, common |
| 659 | 7 | Miren, the Moaning Well | 53d414f0-15ae-446b-a8d7-56c1b502740c | SOK, rare |
| 660 | 7 | Nightmares and Daydreams | 1c2e1d6d-e7c3-4dd4-b8e1-cd89c28afa3a | TLE, rare |

---

## Shared primitive inventory (what exists today)

Checked in this tree, not inferred from Laravel/PHP.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (generic, colored, color/color hybrid, `{C}`, `X`),
    `getManaCostTotal`, `canPayMana`, `spendMana` — mana parsing and payment.
  - `cardHasKeyword` (matches the `keywords` field, then a full-word Oracle scan),
    `isInstantSpeed`, `isPermanentCard`, `isEquipment`, `isPlaneswalker`,
    `isTreasure`.
  - `getEffectiveCreaturePower` counts the single integer `counters` as +1/+1.
  - `entersTappedInfo` (only "enters tapped" and a shockland "pay 2 life" pattern),
    `hasSummoningSickness`, `canCreatureAttack`, `canActivateTapAbility`,
    `doesAttackTapCard` (only Vigilance).
  - `canPlayCardNow` (sorcery/instant timing), `getTargetingSpec` (instants/sorceries
    only; destroy/exile/bounce/damage; **permanent** targets only, no players,
    planeswalkers, "land creature", or modes).
  - `parsePhaseTriggers` (only `at the beginning of your/each upkeep|end step`; draw,
    life, proliferate, scry).
  - `parseCardEffects` (a line matcher, not a resolver: draw, gain/lose life, scry,
    surveil, land tutor, create_token, proliferate, destroy/exile/bounce target,
    counter_spell, damage).
  - `getTapAbilityMana` (only lines that start with `{T}:` and contain `Add`; resolves
    an "or" choice by taking the first option), `getTapAbilityLifeGain` (only lines that
    start with `{T}:` and contain a numeric `you gain N life`).
- `resources/js/lib/cardRules/`
  - `fixed-mana.ts`, `filtered-mana.ts`, `mana-activation.ts`, `chosen-mana.ts`,
    `restricted-mana.ts` — named-card mana abilities, any-color choice, restricted
    mana. Fixed mana explicitly excludes land mana abilities, costed mana abilities,
    and "any color".
  - `land-search.ts` — library search for lands only.
  - `battlefield-entries.ts` — one card-specific ETB helper (The Great Henge).
  - `recursion-power.ts`, `equipment.ts`, `rhonas.ts`, `xenagos.ts`, `bloom-tender.ts`
    — narrow card-specific helpers. Equipment grants only haste/shroud/hexproof and
    carries no +P/+T or other keyword.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `TabletopCardItem` = `{ uid, card, finish, tapped, counters: number,
    summoningSick? }`. `counters` is a single undifferentiated integer and is reused
    for +1/+1 counters and planeswalker loyalty (see `getInitialBattlefieldCounters`,
    `adjustLoyalty`). There is no counter-type map, owner/controller field, lore
    counter, zone-change history, attachment state (Equipment keeps a side map), or
    continuous-effect registry.
  - `applyEffectsBatch` applies parsed effects to zones; `buildTokenCard` builds only
    a Treasure and a 1/1 white Spirit Soldier (with Flying only for that name);
    `StackOverlay`/`StackItem` hold **spell** casts only; `counterStackItem` manually
    counters an entry; `ScryModal` reorders top cards; `LibrarySearchModal` finds
    lands; `moveCard` performs manual sandbox moves; strict mode gates timing.
  - Combat: the human attacking bots delegates to `defendAgainst`; bots attacking
    humans use `runCombat` + events. Both use power/toughness + `counters` the same
    way. There is no first-strike/double-strike step split, no flying/reach/menace
    blocking model, and no planeswalker/battle attack target.
  - Untap: `startHumanTurn` sets every battlefield permanent `tapped: false`; the
    non-strict `untapAll` does the same. Neither emits an "became untapped" event.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones (`library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield`), `BotPermanent { tapped, sick, counters }`, a fixed `SPELLS` table
    plus `CATALOG`, colored `payMana`/`availableMana`, and land mana via
    `getBotLandManaColors` (a `{T}: Add ...` regex).
  - Combat `defendAgainst`/`runCombat`; events only `damage_you` and
    `remove_your_permanent`; no stack, priority, cast-trigger bus, mill, lore counters,
    non-mana activated abilities, sacrifice cost, or continuous effects.

Nothing below may be implemented as a second, bot-only approximation. H and B must call
the same resolver (the README's parity rule).

---

## 651. Vito's Inquisitor

- **Name / id:** Vito's Inquisitor — `9030048a-b866-4a89-8d4a-aa55411463e4` (LCI, common)
- **Cost / type:** `{3}{B}`; Creature — Vampire Knight; black; 3/3; no keywords.
- **Oracle text:**

  > `{B}, Sacrifice another creature or artifact: Put a +1/+1 counter on this creature. It gains menace until end of turn.`

### What 100% support requires

Characteristics and zone rules:
- A black 3/3 Vampire Knight with no printed keyword. Normal creature rules:
  summoning sickness, can attack/block, can be targeted, dies, enters from any zone.
- Its P/T is 3/3 plus +1/+1 counters; it is not a token and has no alternate face.

Activated ability (not a mana ability):
- It is an activated ability that **uses the stack**. It may be activated any time its
  controller has priority, on any turn, at instant speed, as many times as the costs can
  be paid. It is not restricted by summoning sickness (there is no `{T}` cost).
- Cost bundle: pay `{B}` **and** sacrifice exactly one permanent that is "another
  creature or artifact". Costs are paid at activation, before the ability is on the
  stack. There is no target; the sacrificed permanent is chosen at activation and cannot
  be changed later.
- "Another" excludes Vito's Inquisitor itself. "Creature or artifact" is a union: a
  creature, an artifact, or an artifact creature all qualify once. The sacrificed
  permanent must be **controlled by the activating player** (to sacrifice a permanent is
  to move a permanent you control to its owner's graveyard). Any other creature or
  artifact you control qualifies, including a token, a tapped permanent, a
  summoning-sick creature, and a Treasure/noncreature artifact. Lands, enchantments,
  planeswalkers, and nonartifact creatures that are also not creatures do not.
- If the player cannot both pay `{B}` and identify a legal permanent, the ability is not
  offered/legal. A permanent with "can't be sacrificed" is not legal.
- Sacrifice is not destroy and not an "enters"/"dies"-target event. If a replacement
  effect changes where the sacrificed permanent goes (e.g. exile instead of graveyard),
  it is still sacrificed; "dies" triggers do not fire if the replacement sends it to
  exile, but "sacrificed" triggers do. The sacrificed token ceases to exist after
  leaving the battlefield.

Resolution:
- Put exactly one +1/+1 counter on **this creature** (the source permanent), then it
  gains menace until end of turn. If Vito's Inquisitor is no longer on the battlefield
  when the ability resolves, both instructions do nothing (the ability still resolves,
  but "this creature" no longer exists). The sacrificed permanent being gone is
  irrelevant.
- The counter is a real +1/+1 counter: it raises power and toughness by 1/1 each and
  stacks across activations; it is not a temporary pump. It is affected by proliferate,
  "remove a counter" effects, and the 0-toughness state-based action.
- Menace is a continuous keyword grant with duration "until end of turn" (it ends in the
  cleanup step). Multiple grants are redundant, not cumulative. Menace means "can't be
  blocked except by two or more creatures"; it must be enforced for both seats, as
  attacker and as blocker restriction, not shown as a label.

Choices and seats:
- H: pick the sacrifice (among legal creatures/artifacts, excluding the source), pay
  `{B}` from the pool, put the counter on the right permanent, and have the combat model
  reject single-blocker assignments against a menaced creature.
- B: must be able to value sacrificing a spare artifact/creature, spend `{B}`, place the
  counter, and use/respect menace in combat and threat evaluation.
- Edge: with no other creature/artifact, the ability is dead. With only one legal
  permanent and enough mana, repeat activations each require a fresh sacrifice. An
  artifact creature is only one sacrifice, never two.

### Shared primitives needed

- **[existing]** mana parsing/payment (`parseManaCostDetailed`, `canPayMana`,
  `spendMana`); the single integer `counters` field; `proliferate`; zone move to
  graveyard; `cardHasKeyword` detection.
- **[partial]** `counters` is undifferentiated and can only be incremented by manual
  actions or proliferate; there is no "put a +1/+1 counter on this source" effect node.
- **[new]** generic activated-ability framework (stack, priority, instant timing, repeat
  activation) — today only spells go on the stack and only mana abilities are offered.
- **[new]** cost bundle of mana + "sacrifice another creature or artifact", with
  controller filter, "another" exclusion, union type check, and "can't be sacrificed"
  handling; a sacrifice event distinct from destroy/dies.
- **[new]** temporary keyword grant until end of turn, and a shared keyword evaluator
  used by combat in both seats.
- **[new]** menace enforcement (blocker-count restriction) in `defendAgainst`/
  `runCombat` and in the human blocker UI.
- **[new]** bot policy for evaluating card-for-counter/menace trades.

---

## 652. Mesmeric Orb

- **Name / id:** Mesmeric Orb — `e24fbdbb-f2ae-4823-9d2a-4c505332aa5b` (2XM, rare)
- **Cost / type:** `{2}`; Artifact; colorless; cmc 2; no P/T.
- **Keywords field:** `Mill` (a Scryfall ability word, not a rules keyword line — do not
  treat it as a static keyword).
- **Oracle text:**

  > Whenever a permanent becomes untapped, that permanent's controller mills a card.

### What 100% support requires

The trigger:
- A triggered ability with no activation cost and no target. It triggers for **any
  permanent** (artifact, creature, land, enchantment, planeswalker, token, including
  Mesmeric Orb itself) that changes state from tapped to untapped, for any player.
- "Becomes untapped" is a state change event, not "is untapped". A permanent that
  enters untapped, or is already untapped and gets another "untap" instruction, does not
  become untapped. A permanent must have been tapped and then become untapped.
- Sources of the event that must all fire it: the untap step; "untap target permanent"
  effects; "untap all ..." effects; untapping as part of another card's effect; a
  permanent untapping itself; a permanent untapping because it was granted
  "untap during your untap step" after being tapped. Phasing in/out does **not** untap
  and must not trigger. An untap that is skipped or replaced does not trigger.
- The ability is controlled by **that permanent's controller at the time it became
  untapped**, regardless of who controls Mesmeric Orb. If the permanent changes
  controller before the trigger resolves, the original player still controls the trigger
  and still mills (control of the trigger is fixed when it is put on the stack).
- Each untapping permanent creates its own trigger. Simultaneous untaps (the untap step)
  create multiple triggers that go on the stack together; the active player (or the
  relevant player) orders their own; each resolves separately and mills one card.
- The trigger uses the stack and can be responded to (e.g. destroying Mesmeric Orb does
  not stop an already-triggered mill). The resolution does not need the Orb or the
  permanent to still exist.

Mill:
- "Mills a card" is the mill action (CR 701.13): the top card of that player's library
  is put into that player's graveyard. It is not a draw and not a discard.
- Milling an empty library does nothing and does not lose the game; only drawing from an
  empty library loses. Milling a card can trigger "whenever a card is put into your
  graveyard" and is subject to graveyard replacement effects ("if a card would be put
  into a graveyard, exile it instead").
- Milling is public in the sense that the graveyard is public; the opponent sees the
  milled card in the graveyard.

Interactions and edge cases:
- Mesmeric Orb untapping during its controller's untap step triggers its own ability, so
  its controller mills a card.
- A permanent that untaps, is tapped again, and untaps again triggers once per untap.
- The untap step normally untaps all the active player's permanents simultaneously;
  "doesn't untap during your untap step" means no event, hence no trigger.
- If a permanent is untapped by an effect controlled by an opponent, the event still
  belongs to the permanent's controller; that controller mills.
- Multiple Mesmeric Orbs multiply the triggers (each Orb's ability triggers separately).
- Cross-seat: a human permanent untapping and a bot permanent untapping must both
  produce mill events routed to the correct library. The current separation of human
  state (`Show.tsx`) and bot state (`OpponentState`) must share one event.

Choices and seats:
- H: every untap must mill the correct player; the human untap step in `startHumanTurn`
  currently sets `tapped: false` directly, without an event — it must emit untap events.
- B: `runBotStep`/untap logic must emit untap events and mill from the bot's `library`
  into its `graveyard`; the bot has no mill primitive today (only `drawCards`).
- Neither seat may silently skip the trigger for its own permanents.

### Shared primitives needed

- **[existing]** graveyard as a zone; library ordering; life totals; `cardHasKeyword`
  (not useful here); bot `library`/`graveyard` arrays.
- **[partial]** `untapAll`/`startHumanTurn` untap mechanics exist but are silent
  (no event).
- **[new]** "permanent became untapped" event bus with the permanent's controller
  captured at event time, fired from every untap path (untap step and untap effects).
- **[new]** shared mill N primitive (top of library → owner's graveyard), with
  empty-library no-op and graveyard replacement hook.
- **[new]** cross-seat trigger routing and ordering for simultaneous untaps.
- **[new]** a replacement-effect hook for "would be put into a graveyard" (Rest in
  Peace-style) to make mill fully correct.
- **[new]** bot turn/untap integration so bot untaps emit events.

---

## 653. Territorial Bruntar

- **Name / id:** Territorial Bruntar — `dbb25585-6048-4a85-828e-675bf0da6508` (EOE, uncommon)
- **Cost / type:** `{4}{R}{R}`; Creature — Beast; red; 6/6; keywords `Reach`, `Landfall`.
- **Oracle text:**

  > Reach
  > Landfall — Whenever a land you control enters, exile cards from the top of your library until you exile a nonland card. You may cast that card this turn.

### What 100% support requires

Characteristics and combat:
- Red 6/6 Beast with Reach. Reach is a static keyword: it may block creatures with
  flying. It does not let it attack flyers; it is a blocking-permission rule. It must be
  enforced in both seats (the human attacking/blocking model and `runCombat`/
  `defendAgainst`), not merely displayed.
- Normal creature rules otherwise (summoning sickness, dies, targeting, etc.).

Landfall trigger:
- "Landfall" is an ability word with no rules meaning; the rules text is the trigger
  "Whenever a land you control enters". It triggers when **any land enters the
  battlefield under the controller's control**, from any source: the land drop, a land
  put onto the battlefield by a ramp spell/effect, a fetchland's land, a token land, a
  land returned/reanimated, etc. Not just one land per turn.
- "you control" is evaluated at the moment the land enters, relative to Bruntar's
  controller. A land entering under an opponent's control does not trigger. If Bruntar
  enters after the land, the land entering happened before the trigger condition
  existed, so no trigger. If Bruntar changes controller, the new controller's lands are
  the relevant ones.
- If multiple lands enter simultaneously, each land entering is a separate event and
  produces a separate trigger (each exiles until a nonland). If one land enters twice
  (leaves and returns), each entering triggers.
- The trigger uses the stack, targets nothing, and resolves even if Bruntar has left the
  battlefield (it does not need the source). Its controller is Bruntar's controller at
  trigger time.

Resolution:
- Exile cards from the top of the controller's library **one at a time** until a
  nonland card is exiled. All cards exiled (lands plus the final nonland) stay in exile.
  This is an exile event per card; "when a card is exiled" triggers and exile
  replacement effects apply.
- "Nonland card" is judged by the card's type as it exists in the library: a land card
  (including artifact lands, creature lands, and a DFC/split card whose front face is a
  land) is a land; a spell-front DFC is nonland; a card with a land back and a nonland
  front is nonland. Continue until the first nonland; do not exile beyond it.
- The cards exiled before the nonland are **not** castable; only "that card" — the
  nonland card — gains the permission.
- "You may cast that card this turn" grants a one-shot permission with duration "this
  turn" (until end of turn). It is not a draw, not a hand move, and not a free cast: the
  card is cast from exile with its normal mana cost and normal timing (a sorcery only
  when the controller could cast a sorcery; an instant at instant speed). The
  permission does not require Bruntar to remain on the battlefield, and it does not
  expire if Bruntar leaves. If the card is not cast, it remains exiled permanently.
- The permission is tied to the specific card object; if that card leaves exile by
  another effect before being cast, the permission is irrelevant. If it is cast and
  countered, it goes to the graveyard normally; the permission is used.
- If the library runs out before a nonland card is exiled, the whole library is exiled
  and there is nothing to cast. This does not lose the game (exiling a library is not
  drawing); the next draw attempt on an empty library does.

Choices and seats:
- H: an "exile from top until nonland" reveal sequence, then a cast-from-exile prompt
  with normal cost/timing, plus Reach in the block/attack UI.
- B: must exile from its library, track the "may cast this turn" permission, pay the
  normal cost, and choose whether/when to cast. Bots currently only cast from `hand` and
  `command`; there is no exile permission or cast-trigger timing.
- Edge: the final nonland could be a modal/multi-face card; resolve the castable face
  by normal rules. The trigger must not fire on lands entering before Bruntar.

### Shared primitives needed

- **[existing]** library/graveyard/exile zones; mana parsing/payment; instant/sorcery
  timing check.
- **[partial]** `parseCardEffects` does not parse "exile cards from the top ... until";
  its generic exile regex requires a target/all/up-to phrase and would miss this text.
- **[new]** Landfall event ("a land enters under controller X"), separate from generic
  ETB, with simultaneous-lands handling.
- **[new]** exile-from-top-until-a-type predicate with per-card exile events and
  library-empty handling.
- **[new]** cast-from-exile permission with a turn duration, tracked per card object and
  shared by both seats (the bot needs it too).
- **[new]** Reach in the shared blocking model (`defendAgainst` currently allows any
  untapped creature to block, with no flying/reach).
- **[new]** trigger bus independent of source; bot policy for impulse casts.

---

## 654. Autumn's Veil

- **Name / id:** Autumn's Veil — `b911fee0-c30b-4d68-a9e2-61c40ece68b0` (M12, uncommon)
- **Cost / type:** `{G}`; Instant; green; cmc 1.
- **Oracle text:**

  > Spells you control can't be countered by blue or black spells this turn, and creatures you control can't be the targets of blue or black spells this turn.

### What 100% support requires

Casting:
- A green instant with no targets, cast at instant speed whenever the controller has
  priority. It goes on the stack and resolves normally; its effect is created on
  resolution and lasts until end of turn.

Two continuous effects with duration "this turn":
1. **Counter restriction:** "Spells you control can't be countered by blue or black
   spells this turn."
   - Applies to spells controlled by the caster of Autumn's Veil. "You" is fixed to the
     player who resolved Autumn's Veil.
   - The relevant color is the **color of the countering spell**, not the color identity
     or the source's color. A monoblue counter, a black counter, or a multicolor spell
     that is blue and/or black cannot counter those spells. A colorless spell (including
     a Devoid spell that has a blue color identity but no color — see Consuming
     Sinkhole) is not a "blue or black spell" and can still counter.
   - A non-spell counter source (an activated or triggered ability) is unaffected: the
     effect only restricts "spells". Such an ability could still counter.
   - The restriction does not prevent the counterspell from being cast or from resolving;
     it only prevents the countering. Other effects of that spell still happen.
   - Duration is until end of turn; it applies to spells cast after it resolves. A
     counterspell already on the stack targeting the protected spell will fail to
     counter when it resolves while the effect is active.
2. **Targeting restriction:** "creatures you control can't be the targets of blue or
   black spells this turn."
   - Blue or black spells (spell color, again not color identity) cannot choose a
     creature controlled by Autumn's Veil's caster as a target. This applies to new
     target choices, including modes, additional targets, and re-targeting effects.
   - It does not affect abilities (only spells), and does not affect colorless spells or
     spells that are neither blue nor black.
   - "Creatures you control" is evaluated continuously: creatures that enter later or
     come under the player's control are protected; creatures that leave control are not.
   - A spell that already targeted such a creature before Autumn's Veil resolved keeps
     its legally chosen target; the restriction does not retroactively make an existing
     target illegal. (If that spell must later choose new targets, it cannot choose the
     protected creature.)

Interaction and edge cases:
- Both effects are separate; a spell can be both a counterspell and a targeted removal
  spell, and each clause is evaluated independently.
- The effect is controlled by the resolving player and ends at end of turn even if
  Autumn's Veil's controller changes (players can't change; the effect exists
  independently of the card after resolution).
- Multiple Autumn's Veils are redundant.
- Because the restriction is about the color of the spell on the stack, effects that
  change a spell's color (e.g. "target spell becomes red") must be reflected.
- Devoid/colorless is a real distinction: a colorless counterspell still works.

Choices and seats:
- H: the cast/target UI must grey out illegal blue/black targets for creatures you
  control; the counter path must check the countering spell's color.
- B: needs to be able to cast Autumn's Veil (the bot has no reactive instant casting or
  stack), and its removal/counter choices must respect the restriction. 100% requires a
  shared legality check, not a human-only UI filter.
- Edge: a blue/black spell with legal non-protected targets may still be cast.

### Shared primitives needed

- **[existing]** instant casting/stack (`StackItem`), `counterStackItem` (manual),
  `counter_spell` effect node, life/targeting flows.
- **[partial]** `restricted-mana.ts` models an "uncounterable" rider for one named card
  (Delighted Halfling) but it is mana-specific and not wired into a general counter
  check.
- **[new]** continuous-effect registry with an until-end-of-turn duration, scoped to a
  controller and to card classes ("spells you control", "creatures you control").
- **[new]** spell color evaluation from the stack object (actual colors; Devoid =
  colorless), used by counter and target legality.
- **[new]** counter legality hook that consults continuous effects and distinguishes a
  countering spell from a countering ability.
- **[new]** target legality hook by spell color for both seats, including re-targeting.
- **[new]** bot casting of a reactive/passive instant and a litmus for "is this counter
  legal".

---

## 655. The Mycosynth Gardens

- **Name / id:** The Mycosynth Gardens — `0a6f0408-6758-495f-9d6c-7686a1542fbd` (EOC, rare)
- **Cost / type:** Land — Sphere; colorless; cmc 0.
- **Oracle text:**

  > `{T}: Add {C}.`
  > `{1}, {T}: Add one mana of any color.`
  > `{X}, {T}: This land becomes a copy of target nontoken artifact you control with mana value X.`

### What 100% support requires

Characteristics:
- A land with the Sphere subtype (no rules meaning). Not legendary. It has no mana cost
  and mana value 0. It is a permanent that can be tapped, and it can be destroyed by
  "destroy target land" while it is a land.

Mana abilities:
1. `{T}: Add {C}.` — a mana ability. Tapping is the only cost; produces one colorless
   mana. It does not use the stack and can be activated while paying costs, whenever the
   controller has priority. Summoning sickness does not apply (it is not a creature).
2. `{1}, {T}: Add one mana of any color.` — a mana ability with a mana cost (`{1}`) plus
   the tap cost. It produces exactly one mana of one of the five colors (not colorless),
   chosen on activation. It is not a "produce two" ability. The `{1}` must be payable
   from the current pool/other sources; the ability cannot fund its own `{1}` because
   costs are paid before production. It is legal while the land is untapped and the
   player can pay `{1}`. It is still a mana ability (no stack).

Copy ability:
- Activated ability, **not** a mana ability (it produces no mana and targets). It uses
  the stack, can be responded to, is activated at instant speed whenever the controller
  has priority, and has no "only as a sorcery" restriction.
- Cost: choose X (X ≥ 0, X is an integer), pay `{X}` generic, tap this land. Target a
  permanent that is all of: an artifact, nontoken, controlled by the activating player,
  and has mana value exactly X. X is both the cost and the target filter. If no artifact
  you control has that mana value, the ability cannot be activated for that X. X = 0 is
  legal and free (but still taps) for an artifact with mana value 0 (e.g. Ornithopter).
- "Nontoken" excludes artifact tokens (Treasure, Clue, Food, Blood, token copies of
  artifacts). It includes artifact creatures and any other nontoken artifact.
- Mana value on the battlefield uses the permanent's mana cost with X counted as 0; a
  DFC/split card uses the face that is up/front; hybrid symbols count their full value.
  This must be a shared mana-value function, not a text parse.
- On resolution, if the target is still legal (still an artifact you control with mana
  value X), this land becomes a copy of it. If the target is gone or no longer legal,
  the ability does nothing (fizzles); the tap and mana were already paid.
- The copy is a **copy effect with no duration** (it lasts as long as the permanent
  remains on the battlefield). The permanent's copiable values (name, mana cost, colors,
  supertypes/types/subtypes, abilities, power/toughness, loyalty) become the target's
  copiable values. It does not copy tapped status, counters, control, or token status.
  It keeps its own controller and any counters already on it.
- Consequences: the permanent loses the Land type unless the copied artifact is also a
  land; it loses the Mycosynth Gardens abilities (including this copy ability) and gains
  the artifact's abilities. If it becomes a creature, it can attack/block; summoning
  sickness is based on how long the permanent has been under its controller's control,
  not on when it became a creature, so a land that has been controlled since the turn
  began is not summoning sick. If it copies a legendary permanent, the legend rule
  applies. If it copies a Vehicle, it is a noncreature Vehicle until crewed. If it
  copies an artifact land, it is a land again.
- Later copy effects / type changes layer over this copy. The copy is one-shot (a new
  activation can copy something else only if it still has the ability; normally it does
  not after the first copy).
- "Target nontoken artifact you control" cannot target itself while it is only a land
  (not an artifact). If a prior effect made it an artifact, self-targeting is legal if
  the other criteria hold.

Choices and seats:
- H: a mana UI that offers both the `{C}` and the `{1}, any color` ability (choosing the
  color), and a copy UI to choose X and a legal artifact, then transform the permanent
  (types/abilities/P-T/name) and update combat/board state.
- B: must be able to use both mana abilities (the bot's land-mana regex only recognizes
  a literal `{T}: Add {...}` line and would miss the costed one), and must at minimum
  model the copy correctly if a bot plays the card. 100% requires the bot to evaluate
  and activate the copy, or at least keep a correct board model after a human copy.
- Edge: X=0; artifact with mana value 0; a target destroyed in response; control change;
  copying a legendary artifact; copying a creature (sickness); the land loses the Land
  type; the ability disappears after copying.

### Shared primitives needed

- **[existing]** mana parsing/payment; tap/mana ability plumbing; `getTapAbilityMana`
  only partially (it handles the `{T}: Add {C}` line and ignores the costed line).
- **[partial]** `getManaForPermanent` recognizes "any color" for some names but is a
  name/text approximation; `fixed-mana` explicitly excludes land mana abilities and
  costed mana abilities; the bot's land mana regex handles `{T}: Add ...` but not the
  `{1}, {T}: Add one mana of any color` line.
- **[new]** general land mana ability with a mana cost and a color choice, shared by H
  and B.
- **[new]** continuous copy effect ("becomes a copy of") with copiable-value
  replacement, no duration, type/ability replacement, legend-rule interaction, and
  correct summoning-sickness evaluation when a noncreature becomes a creature.
- **[new]** target filter nontoken/artifact/controller/mana-value-equals-X and an X
  selection UI for both seats.
- **[new]** shared mana-value function for permanents (X = 0, hybrid, DFC face).
- **[new]** bot board model that supports transformed permanents and copy values.

---

## 656. Meteor Storm

- **Name / id:** Meteor Storm — `36489b24-f8a8-46b6-b879-0a5ce400a6dc` (INV, rare)
- **Cost / type:** `{R}{G}`; Enchantment; red and green; cmc 2.
- **Oracle text:**

  > `{2}{R}{G}, Discard two cards at random: This enchantment deals 4 damage to any target.`

### What 100% support requires

Activated ability (not a mana ability):
- Uses the stack, can be responded to, activated at instant speed when the controller
  has priority, and repeated while costs can be paid.
- Cost bundle: pay `{2}{R}{G}` (generic 2 plus one red plus one green) and discard
  **exactly two cards at random** from the activating player's hand. Costs are paid at
  activation, before the ability is on the stack.
- "Discard two at random" requires at least two cards in hand at activation. Random
  means the engine selects the cards uniformly (seeded RNG for reproducibility), not the
  player choosing. The discarded cards are put into the graveyard (public), through the
  normal discard pipeline: madness applies ("if you discard this card, discard it into
  exile ..."), and other discard replacement/modification effects apply. A discard is
  not a sacrifice, not a mill, and not a "dies" event for a card. Discarding a card can
  trigger "whenever you discard" abilities.
- If only one card (or zero) is in hand, the ability is illegal. If two or more, exactly
  two are discarded; if exactly two, both.

Target and damage:
- "Any target" is not "any permanent": it means any target legal to be dealt damage — a
  player (the human or any bot), a creature, a planeswalker, or a battle (CR 115.4). It
  cannot target an enchantment, artifact (noncreature, nonplaneswalker), land, or a card
  in a graveyard, and it cannot target a spell.
- The target is chosen at activation. If it becomes illegal before resolution (creature
  gone, planeswalker gone, player left the game), the ability fails to resolve
  ("fizzles"); the mana and discarded cards are already spent.
- On resolution the enchantment deals 4 damage to the target: to a player (life loss),
  to a planeswalker (remove that many loyalty counters; 0 → graveyard as a state-based
  action), to a battle (remove defense counters), to a creature (mark damage; lethal
  damage destroys it as an SBA). Damage is preventable/replaceable and triggers
  "whenever damage is dealt" abilities. The source is the ability (last-known
  information of Meteor Storm); the damage is still dealt even if the enchantment left
  the battlefield after activation. The source is an enchantment, so no lifelink or
  deathtouch applies.
- It may target the activating player or that player's own permanents.
- The ability's controller at activation controls it; if the enchantment changes
  controller mid-stack, the ability remains controlled by the original controller.

Choices and seats:
- H: random selection of two cards (engine-chosen), then any-target selection covering
  players and permanents; 4 damage applied through the shared damage pipeline.
- B: must evaluate spending two cards + `{2}{R}{G}` for 4 damage and choose a target.
  The bot has no activated non-mana abilities and its `burn` always hits the lowest-life
  player; it cannot represent this card today.
- Edge: planeswalker targeting; own-player/own-creature targeting; fizzle; madness;
  "can't discard" effects; empty hand.

### Shared primitives needed

- **[existing]** mana parsing/payment; a `damage` effect node; `getTargetingSpec` can
  recognize "deals N damage to any target" **but only for instants/sorceries**, and only
  produces a permanent-only prompt; `applyEffectsBatch` damage always hits the first
  opponent (wrong here).
- **[partial]** `parseCardEffects` would add a `damage` effect by text match even though
  this is an activated ability — a false positive, not support.
- **[new]** generic activated non-mana ability on the stack (permanent source).
- **[new]** compound cost: mana + random discard N from hand, with legality, seeded RNG,
  and the normal discard pipeline (madness/replacements/triggers).
- **[new]** "any target" selection: any player seat, creature, planeswalker, battle;
  legality re-check on resolution; own/opponent targets.
- **[new]** shared damage pipeline with source metadata, prevention/replacement,
  planeswalker loyalty and battle defense handling, and damage triggers.
- **[new]** bot policy and card model for activated abilities and any-target damage.

---

## 657. Rage Reflection

- **Name / id:** Rage Reflection — `b767e176-1df5-4adc-bf6b-418d71b4dbbe` (2XM, rare)
- **Cost / type:** `{4}{R}{R}`; Enchantment; red; cmc 6.
- **Oracle text:**

  > Creatures you control have double strike.

### What 100% support requires

Static continuous effect:
- As long as Rage Reflection is on the battlefield, all creatures its controller
  controls have double strike. "You" is the controller of Rage Reflection.
- Applies to every creature controlled at any moment: creatures already present,
  creatures that enter later, tokens, animated lands, crewed Vehicles, face-down
  creatures (a face-down 2/2 is a creature you control and gains double strike), copies,
  and creatures whose control changes. It does not apply to opponents' creatures. If the
  enchantment leaves the battlefield or changes controller, the grant changes
  immediately.
- It is a layer-6 ability-adding continuous effect. Multiple copies are redundant
  (double strike is not cumulative). A creature that already has double strike is
  unaffected. Granting double strike is not targeting and does not care about
  protection/hexproof.

Double strike semantics (CR 702.4):
- A creature with double strike assigns and deals combat damage in **both** the
  first-strike combat damage step and the regular combat damage step.
- The first-strike damage step exists only if, as the combat damage step begins, at
  least one attacking or blocking creature has first strike or double strike. If no
  creature has either at that moment, there is only the regular step. A creature that
  gains double strike after the first-strike step began does not deal in that step.
- In the first step, only creatures with first strike or double strike deal damage. In
  the regular step, creatures that did not deal in the first step and creatures with
  double strike deal damage. State-based actions are checked after each damage step, so
  a creature killed by first-strike damage does not deal regular damage.
- Blocking: a double-striking blocker deals damage in both steps; a blocked
  double-striker deals to its blocker in both steps. If the blocker dies in the first
  step, the double-striker has no blocker in the regular step (unless trample).
- First strike vs double strike: the first-striker deals only in the first step; the
  double-striker deals in both.
- Double strike vs no relevant keyword: the double-striker deals first; if that damage
  is lethal, the other creature is dead before it can deal.
- Lifelink, deathtouch, trample, wither/infect (if implemented), and "whenever deals
  combat damage" triggers happen per damage step. Planeswalker/battle damage is dealt in
  each step (loyalty/defense can be removed twice).
- If a creature loses double strike between the two steps, it does not deal again in the
  regular step (it already dealt as a double-striker in the first). If it gains double
  strike between steps (after the first step began), it deals only in the regular step.

Choices and seats:
- H: combat must run two damage steps and apply state-based actions between them; the
  human attacking bots and blocking are both affected. Damage previews must reflect two
  hits.
- B: `runCombat`, `defendAgainst`, `botPower`/`botToughness`, threat evaluation, and the
  "safe blocker" heuristic must all account for double strike on both sides; the bot
  must not assume a single damage exchange.
- Edge: the effect ends the instant the enchantment leaves; a creature that gained
  double strike mid-combat follows the step rules above. Tokens and face-down creatures
  are affected.

### Shared primitives needed

- **[existing]** keyword detection (`cardHasKeyword`) for reading printed keywords;
  the attachment-scoped keyword grants in `equipment.ts`; damage/life/combat state.
- **[partial]** `equipment.ts` grants only haste/shroud/hexproof and only to the equipped
  creature; there is no controller-wide continuous effect.
- **[new]** continuous-effect system (layer 6 ability granting) scoped by controller and
  creature type, re-evaluated dynamically as permanents enter/leave/change control.
- **[new]** double strike in the combat model: two damage steps, first-strike-step
  creation condition, per-step damage assignment, SBAs between steps, and
  keyword-removal-between-steps handling.
- **[new]** shared keyword evaluator for a permanent (printed + granted + temporary),
  used by H and B instead of substring checks on Oracle text.
- **[new]** planeswalker/battle combat damage handling for each step (relevant if the
  app adds attack targets).
- **[new]** bot threat/defense heuristics updated for double strike.

---

## 658. Consuming Sinkhole

- **Name / id:** Consuming Sinkhole — `82a42b28-3d1b-4432-b8c9-2d42e4d0e1c5` (OGW, common)
- **Cost / type:** `{3}{R}`; Instant; colorless due to Devoid (color identity red); cmc 4; keyword `Devoid`.
- **Oracle text:**

  > Devoid (This card has no color.)
  > Choose one —
  > • Exile target land creature.
  > • Consuming Sinkhole deals 4 damage to target player or planeswalker.

### What 100% support requires

Characteristics:
- An instant with Devoid. Devoid is a characteristic-defining ability: the card has
  **no color**. Its color identity is red (for Commander/deck construction), but every
  in-game color check must see it as colorless. It is not red for "protection from
  red", "destroy target red permanent", "can't be countered by blue or black spells"
  interactions, etc. The catalog already stores `colors = ''`; the engine must use that
  field and must not substitute `color_identity`.
- Cast at instant speed; cmc 4 for mana value; the spell on the stack is colorless.

Modal spell ("Choose one —", exactly one):
- The mode is chosen **as part of casting**, not on resolution. The spell has two
  mutually exclusive modes; "Choose one" means exactly one mode, never both.
- The chosen mode determines the target(s) required at casting. A mode with an illegal
  or unavailable target cannot be chosen. If neither mode has a legal target, the spell
  cannot be cast.
- The mode is locked at casting and is public; the spell on the stack remembers it. A
  copy of the spell copies the chosen mode. The mode choice cannot be changed in
  response or on resolution.
- Costs (`{3}{R}`) are the same for both modes.

Mode 1 — "Exile target land creature.":
- Target must be a **single permanent that is both a land and a creature** (the
  intersection, not a union). Examples: Dryad Arbor, a land animated by an effect, a
  land creature token. It may be controlled by any player. It cannot target a noncreature
  land or a nonland creature.
- On resolution, if the target is still a land creature, exile it. If it stopped being a
  land or stopped being a creature (or left the battlefield), the target is illegal and
  the spell does not resolve (fizzles). Exile is a zone change; "when this is exiled"
  and leaves-the-battlefield triggers apply.
- Hexproof/shroud/ward/protection from the spell's color apply at target selection;
  since the spell is colorless due to Devoid, protection from red does not stop it.

Mode 2 — "Consuming Sinkhole deals 4 damage to target player or planeswalker.":
- Target is a **player or a planeswalker** (union of those two classes). It cannot
  target a creature (unless that creature is also a planeswalker), an artifact,
  enchantment, land, or spell.
- The spell deals 4 damage on resolution: to a player (life loss), or to a planeswalker
  (remove 4 loyalty counters; if 0, it is put into its owner's graveyard as an SBA).
  Damage is preventable/replaced, triggers damage events, and uses last-known
  information if the spell's source is gone (it is a spell, so it resolves normally).
  Protection/hexproof applies to the player (e.g. "you have hexproof") or planeswalker.
- If the target is no longer legal at resolution (planeswalker left, player lost), the
  spell fizzles.

Casting and edge cases:
- The mode must be selected before targets; an illegal mode (no legal target) is not
  selectable. If the chosen mode's target becomes illegal, the whole spell fizzles; the
  other mode is **not** performed.
- If the spell is countered, neither mode happens.
- Devoid does not make the spell colorless for color identity rules but does for all
  in-game color checks.
- The spell can target the caster for mode 2 (any player).

Choices and seats:
- H: a two-option mode prompt at cast time; mode 1 target picker restricted to land
  creatures; mode 2 target picker restricted to players/planeswalkers; damage applied via
  the shared damage pipeline.
- B: the bot's `SPELLS` table has no such card; it needs a modal-spell model and both
  target classes. 100% requires the bot to cast it and choose a legal mode/target.
- Edge: fizzle when the target stops matching its class; planeswalker loyalty; colorless
  spell vs color-based protection.

### Shared primitives needed

- **[existing]** instant stack (`StackItem`), `counterStackItem`, mana payment, life
  totals, planeswalker loyalty tracked through the single `counters` field.
- **[partial]** `getTargetingSpec` would match "exile target ..." first and return a
  permanent-only exile prompt, ignoring the modes and the "land creature"/player/
  planeswalker restrictions. `parseCardEffects` would emit both an exile effect and a
  damage effect — a false positive, not support. `applyEffectsBatch` damage hits only
  the first opponent.
- **[new]** modal-spell framework ("Choose one —" bullet modes), mode chosen at cast,
  per-mode legality and targets, no fallback to the other mode on fizzle, mode copying.
- **[new]** target class "land creature" (type intersection) and "player or
  planeswalker" (player seats ∪ planeswalker permanents), with resolution re-check.
- **[new]** colorless/Devoid handling: a color predicate separate from color identity,
  used by every color-based legality check.
- **[new]** shared damage-to-plane-walker/player resolver (loyalty removal, life loss,
  prevention, damage triggers) used by both seats.
- **[new]** bot card model and policy for modal instants.

---

## 659. Miren, the Moaning Well

- **Name / id:** Miren, the Moaning Well — `53d414f0-15ae-446b-a8d7-56c1b502740c` (SOK, rare)
- **Cost / type:** Legendary Land; colorless; cmc 0.
- **Oracle text:**

  > `{T}: Add {C}.`
  > `{3}, {T}, Sacrifice a creature: You gain life equal to the sacrificed creature's toughness.`

### What 100% support requires

Legendary:
- Legendary supertype. The legend rule applies as a state-based action: if a player
  controls two or more legendary permanents with the same name, that player chooses one
  to keep and puts the rest into their graveyard. This applies to copies and to a
  second Miren; two different players may each control one. The choice is a real
  decision for H and needs a deterministic legal policy for B.
- The land has no mana cost and mana value 0. It is a land (destructible by land
  removal) and taps normally.

First ability — `{T}: Add {C}`:
- A mana ability: tap only, produces one colorless mana, no stack, can be used while
  paying costs. Summoning sickness does not apply (not a creature).

Second ability — `{3}, {T}, Sacrifice a creature: You gain life equal to the sacrificed
creature's toughness`:
- Activated ability, **not** a mana ability (it gains life, not mana). Uses the stack,
  instant timing, repeatable while costs can be paid. No targets.
- Cost: pay `{3}` generic, tap Miren, and sacrifice exactly one creature the activating
  player controls. The creature is chosen at activation (not targeted). It may be
  tapped, summoning sick, a token, or a creature with counters. It cannot be an
  opponent's creature, a noncreature permanent, or a creature with "can't be
  sacrificed".
- If Miren is itself a creature (e.g. animated), it can be the sacrificed creature; the
  tap and sacrifice are both parts of the cost, and the ability still resolves. Normally
  it is a land, so "a creature" must be another permanent.
- On resolution, the controller gains life equal to the **sacrificed creature's
  toughness as it last existed on the battlefield** (last-known information), including
  +1/+1 counters, anthems, and temporary pumps, even though the creature is already in
  the graveyard. A token uses its last-known toughness; a 0-toughness value is 0. Life
  gain is replaceable ("if you would gain life, gain twice that much instead") and
  triggers "whenever you gain life".
- If Miren leaves the battlefield before resolution, the ability still resolves and the
  player still gains the life (the cost was paid; the amount is LKI). If the sacrificed
  creature's toughness was modified by an effect that ended when it left, the
  last-known value from the moment it left is used.
- If a replacement effect redirects the sacrificed creature's destination (exile instead
  of graveyard), it is still sacrificed; use its LKI toughness. If it had madness or an
  equivalent (creatures don't), irrelevant.
- Repeated activation requires a new creature and Miren untapped each time.

Choices and seats:
- H: offer the ability only with `{3}` available, Miren untapped, and at least one legal
  creature; sacrifice picker; compute LKI toughness; apply life gain through the shared
  life-gain path; offer the `{C}` mana ability separately.
- B: needs the `{C}` land mana (the bot's land regex recognizes the literal line) and the
  sacrifice/life activated ability (absent today), with a policy for trading a creature
  for life. 100% requires both seats to resolve through the same sacrifice/LKI code.
- Edge: activating with exactly `{3}` and one creature; sacrificing a token; an animated
  Miren sacrificing itself; legend-rule conflicts; a "can't gain life" effect.

### Shared primitives needed

- **[existing]** land permanents; `getTapAbilityMana` parses the `{T}: Add {C}` line;
  life total and life-gain application in `applyEffectsBatch`; counters; manual
  sacrifice-to-graveyard for Treasure/land search; `getEffectiveCreaturePower` (not
  toughness).
- **[partial]** `getTapAbilityLifeGain` requires a line that starts with `{T}:` and a
  numeric "you gain N life"; it does not match `{3}, {T}, Sacrifice ...`, so the second
  ability is invisible to it. There is no toughness-with-counters helper analogous to
  `getEffectiveCreaturePower`.
- **[new]** legendary supertype and the legend-rule state-based action (choose one, move
  the rest to graveyard; handle copies and multiple players).
- **[new]** activated ability with `{3}` + `{T}` + sacrifice-a-creature cost, with
  legality and a sacrifice chooser for H and a policy for B.
- **[new]** last-known-information snapshot of a permanent's characteristics at the
  moment it leaves the battlefield (toughness including counters/anthems).
- **[new]** dynamic "gain life equal to" amount sourced from LKI, through the shared
  life-gain replacement/trigger path.
- **[new]** land mana ability support for Miren shared with the bot mana pool (the bot
  already parses the literal line; the human path uses `getTapAbilityMana`).
- **[new]** bot activated-ability policy and life-gain event.

---

## 660. Nightmares and Daydreams

- **Name / id:** Nightmares and Daydreams — `1c2e1d6d-e7c3-4dd4-b8e1-cd89c28afa3a` (TLE, rare)
- **Cost / type:** `{2}{U}`; Enchantment — Saga; blue; cmc 3.
- **Keywords field:** `Mill` (ability word, not a static keyword).
- **Oracle text:**

  > (As this Saga enters and after your draw step, add a lore counter. Sacrifice after IV.)
  > I, II, III — Until your next turn, whenever you cast an instant or sorcery spell, target player mills cards equal to that spell's mana value.
  > IV — Draw a card. If a graveyard has twenty or more cards in it, draw three cards instead.

### What 100% support requires

Saga structure (CR 714):
- It is an enchantment permanent with the Saga subtype. It enters the battlefield with
  **one lore counter** ("As this Saga enters ... add a lore counter"), which immediately
  triggers the chapter I ability. This is true whether it was cast, reanimated, blinked,
  or put onto the battlefield by any effect.
- "After your draw step, add a lore counter": this is a turn-based action in the
  controller's precombat main phase (after the draw step). It adds one lore counter to
  each Saga the player controls, every one of that player's turns. It is not optional.
- Adding a lore counter triggers any chapter ability whose chapter number equals the new
  lore-counter count. Chapters I, II, III each have the same text; chapter IV is
  separate. Each is a separate triggered ability that uses the stack and can be
  responded to.
- Lore counters are a distinct counter type. Proliferate can add a lore counter to a
  Saga (it is a counter on a permanent); that addition triggers the corresponding
  chapter if it reaches a chapter number. Other "remove a counter" effects interact.
- "Sacrifice after IV": once the Saga has four or more lore counters and is not the
  source of a chapter ability that has triggered but not yet left the stack, its
  controller sacrifices it as a state-based action. So it is sacrificed after the
  chapter IV ability resolves (or after a chapter trigger is countered/leaves the stack)
  — not the moment the fourth counter is added, while the IV trigger is still pending.
  If the Saga is destroyed before that, it is simply gone; if it is sacrificed by
  another effect, no double sacrifice.
- If the Saga somehow gets a fifth counter, no chapter V triggers; the sacrifice SBA
  applies once no chapter trigger is pending.
- Chapter abilities still resolve if the Saga left the battlefield in response (they are
  on the stack, independent of the source).

Chapters I, II, III — "Until your next turn, whenever you cast an instant or sorcery
spell, target player mills cards equal to that spell's mana value":
- Each of the three chapter abilities, on resolution, creates a **delayed triggered
  ability / continuous effect** with two parts: a duration ("until your next turn") and a
  trigger ("whenever you cast an instant or sorcery spell"). Each chapter creates its
  own separate effect; they stack, so after chapters I and II have resolved, a single
  instant/sorcery cast produces two separate mill triggers (one per effect), and after
  all three, three.
- "Until your next turn" is relative to the controller of the Saga: the effect lasts
  from resolution through the rest of the current turn (even if it is an opponent's
  turn) until the beginning of the controller's next turn, then expires. It is
  independent of the Saga: it survives the Saga being sacrificed after chapter IV. It
  does not apply on the controller's next turn itself.
- "Whenever you cast an instant or sorcery spell" triggers on **cast**, not on
  resolution, and only for the player who controls the effect ("you"). The spell must be
  an instant or sorcery on the stack (use the spell's card types/face being cast). A
  copy of a spell is not cast and does not trigger. Casting via flashback, jump-start,
  an alternative cost, or from exile still triggers. A spell without a mana cost still
  has mana value 0.
- The trigger has a target: "target player". The target is chosen when the trigger is put
  on the stack (any player, including the controller). On resolution that player mills a
  number of cards equal to **the triggering spell's mana value** as it was on the stack
  (X counts; the printed mana cost is used, not the alternative cost actually paid). If
  the mana value is 0, the player mills 0 cards (the trigger still happens, targets, and
  resolves with no cards moved). If the target player is no longer in the game, the
  trigger has no legal target; if the trigger was already on the stack with that target,
  it fails to resolve.
- Milling uses the shared mill action (top of library to graveyard), not discard/draw;
  empty library is a no-op; graveyard replacement effects apply. Multiple mill triggers
  from one cast resolve one at a time and can be ordered.
- If the mana value changes? Mana value is fixed by the mana cost; X is fixed on the
  stack in this app, so read it at trigger time.
- If the effect is created but the player never casts an instant/sorcery before their
  next turn, it simply expires.

Chapter IV — "Draw a card. If a graveyard has twenty or more cards in it, draw three
cards instead.":
- On resolution, check every graveyard in the game (all players). If **any one**
  graveyard has twenty or more cards in it, draw three cards **instead of** one;
  otherwise draw one. The check happens at resolution, so cards milled by earlier
  chapter effects or by the cast triggers count.
- "Instead" replaces the draw-one instruction with a draw-three instruction; it is not
  "draw one, then draw two more". The result is a single conditional instruction: draw 3
  (three separate draw events) or draw 1. Each draw is a real draw that can be replaced
  and triggers draw events; drawing from an empty library loses the game.
- The graveyard condition is not re-checked per card; the branch is chosen once when
  chapter IV resolves. If the graveyard had 20+ at that moment, draw 3 even if some
  graveyard later drops below (it cannot during the draw itself).
- After chapter IV resolves, the Saga is sacrificed by the state-based action described
  above.

Choices and seats:
- H: lore-counter display and automatic additions; chapter prompts; a delayed-effect
  tracker showing active "whenever you cast" effects; target-player choice for each mill
  trigger; mill application; the conditional draw; automatic Saga sacrifice.
- B: needs lore counters on the Saga, automatic chapter triggers (the bot has no trigger
  bus), delayed cast-trigger effects (the bot casts spells but has no "on cast"
  dispatch), a mill primitive, target selection, and the conditional draw. The bot's
  card model must carry Saga state; otherwise a bot playing this card is not 100%
  supported even if the human side works.
- Edge: proliferate triggering a chapter; the Saga sacrificed while a chapter trigger is
  on the stack (trigger still resolves); the delayed effects surviving the Saga's
  sacrifice; multiple active delayed effects; a graveyard exactly at 20; the controller
  targeting themselves to mill; the fourth counter added during an opponent's turn via
  proliferate (chapter IV resolves, then the Saga is sacrificed); the Saga entering from
  a non-cast zone.

### Shared primitives needed

- **[existing]** enchantment permanents; the single integer `counters` field (currently
  used for +1/+1 and loyalty); `parseCardEffects` draw/scry (text matcher);
  `applyEffectsBatch` draw; `counterStackItem`; `cardHasKeyword`.
- **[partial]** `parsePhaseTriggers` handles only upkeep/end-step triggers; it cannot
  express "after your draw step" or chapter triggers. `parseCardEffects` would emit a
  draw 1 and a draw 3 from chapter IV by text match (wrong: the second is an alternative,
  and the first is conditional) — a false positive, not support. The `counters` field is
  undifferentiated, so lore counters cannot share it safely.
- **[new]** Saga framework: lore counter type, chapter definitions (shared I/II/III and
  a IV), lore-counter addition on ETB and in the controller's post-draw-step turn-based
  action, chapter-trigger dispatch by count, proliferate integration, and the
  final-chapter sacrifice SBA with the pending-trigger exception.
- **[new]** delayed triggered ability / continuous effect with "until your next turn"
  duration, per-instance tracking, and a cast-trigger bus for instant/sorcery spells
  (H and B) carrying the spell's mana value.
- **[new]** shared mill N primitive (also needed by Mesmeric Orb), with empty-library
  no-op and graveyard replacement hooks.
- **[new]** "any graveyard has N or more cards" condition and a conditional
  "draw three instead of one" instruction, evaluated at resolution.
- **[new]** mana-value read for a spell on the stack (X included; alternative cost
  ignored; DFC/split face).
- **[new]** real draw pipeline with draw triggers and empty-library loss (currently draws
  are array slices).
- **[new]** target-player selection for triggered abilities, including self-targeting.
- **[new]** bot Saga state, trigger dispatch, mill, and delayed-effect tracking.
