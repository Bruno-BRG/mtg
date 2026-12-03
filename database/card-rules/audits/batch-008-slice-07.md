# Batch 008 — slice 07 (rows 761–770)

Read-only rules audit. No application code was changed and no coverage status was updated.

- Source rows: `database/card-rules/coverage.csv`, data rows 761–770 (1-based, header excluded; CSV lines 762–771, batch 8).
- Catalog: `storage/app/database.sqlite` (`cards` table), read via `node:sqlite` in read-only mode.
- Card count: 10. All ten rows resolved to exactly one catalog row each (verified with `SELECT COUNT(*) ... WHERE scryfall_id = ?`).
- Oracle text below is copied verbatim from the catalog (including line breaks, em dashes and the catalog's own punctuation defects).
- Goal: every ability, trigger, static effect, choice and edge case needed for 100% rules
  support in both the human seat and the bot seat.

| Row | Name | scryfall_id |
| --- | --- | --- |
| 761 | Fang, Fearless l'Cie | `f73a5cbb-905f-4b99-8d23-9d1b6bd47ee8` |
| 762 | Push Your Luck | `b75a60cc-4561-4f96-9df1-9cbe9545f1dc` |
| 763 | Grixis Grimblade | `9dbcb812-15ad-4878-9968-cfa65a352703` |
| 764 | Fleshgrafter | `01095217-bc33-4d71-bf10-2ead9f8ebd25` |
| 765 | Ecologist's Terrarium | `1d981026-b2df-4d8d-a9b4-296b011d9925` |
| 766 | Elven Farsight | `73d135b2-d2b8-499c-84d9-824370c19ccc` |
| 767 | Bojuka Bog | `55b5b094-9d2d-4d96-b90c-78fecdae725a` |
| 768 | Director Nick Fury | `9a19d4ec-399a-4371-acc3-0956dd4dcb84` |
| 769 | Ranger en-Vec | `4a89e82c-7206-4d74-95c6-ad3627e5a9ce` |
| 770 | Charging Badger | `5d88ad54-43fc-45e0-8e00-db6be0c021ea` |

Primitive status vocabulary used below:

- **EXISTS** — a reusable helper or module already covers this capability.
- **PARTIAL** — a related helper exists, but not the general capability this card needs.
- **MISSING** — no implementation exists.

Existing building blocks inspected: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`,
`resources/js/lib/cardRules/*`, `resources/js/pages/Tables/Show.tsx`,
`resources/js/components/tabletop/ScryModal.tsx`, `resources/js/components/tabletop/LibrarySearchModal.tsx`
and the tabletop state in `resources/js/pages/Tables/Show.tsx`.

Important baseline facts for this slice (checked in the repository):

- `TabletopCardItem` / `CardInstance` stores `{ uid, card, finish, tapped, counters: number,
  summoningSick? }` and `BotPermanent` stores `{ uid, key, tapped, sick, counters: number }`. There is a
  single scalar `counters`; it is reused for +1/+1 counters, planeswalker loyalty and (by
  `proliferate`) any permanent with `counters > 0`. There is no counter kind, no separate damage
  marker and no −1/−1 counter, so charge, +1/+1, −1/−1 and marked damage cannot be distinguished.
- `parseCardEffects(card)` is zone-, trigger-, duration- and target-blind. `castSpell` runs it over
  the whole Oracle text of every permanent as if it were one ETB (`Show.tsx` `castSpell` →
  `applyEffectsBatch`). Lands are handled by a different branch of `playFromHand` that never calls
  `parseCardEffects`, so land ETB triggers never fire at all.
- `getTargetingSpec` only knows destroy/exile/bounce/fixed-damage for instant/sorcery cards. It has
  no player targets, no graveyard targets, no subtype filters and no controller requirements.
  `resolveTopOfStack` applies `PendingTargetState` only for instant/sorcery effects; permanents and
  lands never prompt for a target.
- `cardHasKeyword` reads the printed `keywords` field or matches a keyword only when it starts the
  Oracle text, follows a newline, or follows a comma. A keyword embedded mid-sentence (for example
  "and has deathtouch") is not detected. Nothing grants or removes keywords; `P/T` is computed inline
  as `base + counters` (`getEffectiveCreaturePower` clamps power at 0; `botPower` clamps at 0;
  `botToughness` does not). There is no layers engine, no continuous-effect list, no timestamp or
  dependency ordering and no duration/expiry bookkeeping.
- The bot engine has no stack, triggers, priority, attachments, marked damage, graveyard-leave
  events, card-type characteristics or continuous effects. Its combat is the heuristic
  `defendAgainst`, which checks only block survival, a `deathtouch` substring in Oracle text and a
  `lifelink` flag; it has no blocker declaration, no first strike/reach/menace legality, no trample
  assignment, no damage-step split and no damage-event hooks. Bot `hasKeyword` scans Oracle text
  only, so conditioned/granted keywords are invisible (or falsely always-on).
- Neither seat tracks an owner distinct from controller, a linked-ability designation, a meld pair,
  an Attraction deck, a spell's X value, a cost-reduction list, a regeneration shield or a
  replacement-effect queue.

Concrete misfires for this exact slice under the current parser/resolver:

- **Fang, Fearless l'Cie**: the text "you draw a card and you lose 1 life" matches the unconditional
  `draw` and `lose_life` effect regexes, so casting Fang would immediately draw a card and lose 1
  life as an ETB. The real graveyard-leave trigger, the "one or more cards" batching and the
  once-per-turn restriction are lost. The meld reminder is not an ability but the meld pair is real.
- **Push Your Luck**: it is an Attraction (no mana cost). The human can nevertheless "cast" it for
  `{0}` from hand because `canPlayCardNow` treats an empty cost as `{0}`; `castSpell` then runs the
  Visit text as an ETB and the `create a 2/2 ... Teddy Bear creature token` regex creates a token
  immediately. The reveal-until-stop loop, the total-mana-value check, "claim the prize", the Prize
  ability, self-sacrifice and "open an Attraction" are all lost. The catalog text also lacks the
  sentence break after "claim the prize" ("...claim the prize Shuffle the revealed cards..."), so
  punctuation-based parsing must not be trusted.
- **Grixis Grimblade**: no effect is parsed; it stays a 2/1 vanilla. The conditional +1/+1 is lost,
  and `cardHasKeyword` does not even see the mid-sentence deathtouch, so the human seat never has
  deathtouch; the bot's Oracle-substring `hasKeyword` sees it always, even when the condition is
  false.
- **Fleshgrafter**: no effect is parsed; the discard-an-artifact cost and the until-end-of-turn
  +2/+2 are lost.
- **Ecologist's Terrarium**: the ETB search matches the generic `tutor` regex when the artifact is
  cast, so a tutor modal opens, but the generic modal does not enforce "basic land", does not offer
  "may", does not enforce failure-to-find, and does not fire on non-cast entries. The activated
  `{2}, {T}, Sacrifice ...` ability is not parsed at all.
- **Elven Farsight**: "Scry 3" is parsed, but "draw a card" also matches the unconditional draw
  regex, so the spell always draws one card regardless of the reveal/creature condition. The
  `ScryModal` does not receive the scry count and also allows a graveyard destination (legal for
  surveil, illegal for scry).
- **Bojuka Bog**: `entersTappedInfo` correctly detects the tapped entry and `getTapAbilityMana`
  correctly finds `{T}: Add {B}`, but the land branch of `playFromHand` never runs the ETB, and the
  exile-graveyard text is only matched as a no-op `destroy_or_exile_target` log line. No player is
  targeted and no graveyard is exiled.
- **Director Nick Fury**: no effect is parsed. The cost reduction is not the one wording
  `hasGreatestPowerCostReduction` recognises, and the attack trigger and top-four look are lost.
- **Ranger en-Vec**: the `keywords` field contains "First strike,Regenerate", so
  `cardHasKeyword('First strike')` reports it, but no combat code uses first strike and
  `{G}: Regenerate` is not parsed. Regeneration does not exist anywhere.
- **Charging Badger**: the `keywords` field reports `Trample`, but neither `dealCombatDamage` nor
  `defendAgainst` implements trample or damage assignment.

---

## Primitive catalog (shared across this slice)

The IDs below are referenced by each card's "Primitives needed" section. "Where" names the file(s)
that would own the general capability, not a speculative new folder.

| ID | Primitive | Status | Where / note |
| --- | --- | --- | --- |
| P01 | Zone-change event bus: `enters_battlefield`, `leaves_battlefield`, `dies`, `leaves_graveyard`, `exiled_from_graveyard`, with event identity and simultaneous-event batching ("one or more cards") | **MISSING** | All zone moves are direct `set*` calls in `Show.tsx`; bot moves are direct `sendFromBattlefield`/`drawCards`. No events exist. |
| P02 | Triggered-ability engine: trigger condition, trigger event, APNAP ordering, optional ("may"), once-per-turn ledger, trigger-on-trigger, delayed triggers, source-left independence | **PARTIAL** | `cardRules/trigger-stack.ts` has a generic `putTriggersOnStack`/`resolveTop`/`resolveAll` helper, but it is not wired to cards; `parsePhaseTriggers` handles only upkeep/end-step draw/life/scry. |
| P03 | Continuous-effect/layer engine: layer 5 (color), 6 (abilities), 7c (P/T), 7d (counters), durations ("until end of turn", indefinite), timestamps, dependency ordering | **MISSING** | No layers. P/T is base + scalar counters in both seats. |
| P04 | Shared effective-characteristics resolver: effective P/T, keyword set, color set, type/subtype set, mana value, used by both human and bot | **MISSING** | `getEffectiveCreaturePower` (mtgRules) and `botPower`/`botToughness` (botEngine) are separate ad-hoc functions; neither sees continuous modifiers or granted/removed keywords. |
| P05 | Activated-ability framework: arbitrary costs (mana, tap, sacrifice, discard, life), cost payment on activation, timing restriction ("activate only as a sorcery"), target selection at activation, stack, fizzle | **PARTIAL** | `fixed-mana.ts`, `mana-activation.ts`, `land-search.ts`, `chosen-mana.ts` implement specific cards only. No general cost/ability model; no non-mana costs. |
| P06 | Replacement-effect engine: entering tapped, regeneration shields, "instead" replacements, ordering/choice among applicable replacements | **PARTIAL** | `entersTappedInfo` is a regex used only by land play and bot land play. No general replacement queue; no regeneration. |
| P07 | Combat engine: declare attackers event, declare blockers, damage-assignment order, first-strike and regular damage steps, trample, deathtouch, lifelink, marked damage, regeneration, planeswalker/battle targets, commander damage | **MISSING** | `defendAgainst` is a heuristic used by bot defense; `dealCombatDamage` calls it for the human's attackers. No first strike, trample, marked damage, regeneration or blocker order. |
| P08 | Library operations: search (to hand / battlefield), reveal, private "look at top N", scry, surveil, put rest on bottom in random order, shuffle, optional search and fail-to-find | **PARTIAL** | `land-search.ts` supports only Sakura-Tribe Elder and Wood Elves to battlefield; `ScryModal` supports top/bottom/graveyard; `LibrarySearchModal` is an unfiltered tutor UI. Scry count and scry-vs-surveil legality are not enforced. |
| P09 | Graveyard batch operations: exile every card in a player's graveyard as one event; track owner/controller; fire leaves-graveyard triggers | **MISSING** | Graveyards are plain arrays; no batch operation and no events. |
| P10 | Player targeting and graveyard targeting: "target player", "target player's graveyard", legality and fizzle | **MISSING** | `TargetingSpec` has only permanent actions; no player/graveyard targets. |
| P11 | Cost modification: reductions/increases, subtype filters ("Hero spells"), "you cast", X spells, order of increases then reductions, commander tax | **PARTIAL** | `parseManaCostDetailed` handles hybrid and an extra generic tax; `hasGreatestPowerCostReduction`/`applyGreatestPowerCostReduction` cover one wording. No general reducer list. |
| P12 | Token catalog and creation: named token definitions (Teddy Bear), colors, types, P/T, keywords, token copies, tokens leaving the battlefield | **PARTIAL** | `buildTokenCard` supports only Treasure and a generic 1/1; no Teddy Bear entry. |
| P13 | Meld: pair registry, meld trigger, exile both cards, melded permanent (Ragnarok, Divine Deliverance), melded-object characteristics and summoning sickness | **MISSING** | No meld support; Vanille, Cheerful l'Cie and Ragnarok, Divine Deliverance are in the catalog but unused. |
| P14 | Attraction subsystem: Attraction deck + random order, per-card light numbers, "Open an Attraction", die roll, Visit triggers, claim-the-prize, Prize abilities, sacrifice-and-open | **MISSING** | No Attraction data or deck; `Push Your Luck` is currently just an artifact row. |
| P15 | Structured Oracle parser: ability words ("Visit —", "Prize —"), separate sentences, trigger/effect/condition structure, reminder-text exclusion | **MISSING** | `parseCardEffects` is a flat regex sweep with no ability boundaries. |
| P16 | Bot rules parity: bots use the same trigger/continuous-effect/library/combat resolvers as the human seat, with deterministic choices | **MISSING** | `botEngine.ts` re-implements simplified heuristics (draw/ramp/burn/removal) and has no triggers or continuous effects. |
| P17 | Counter and damage model: counter kinds (+1/+1, −1/−1, loyalty, charge, etc.), marked damage, damage prevention, deathtouch/lethal helpers | **MISSING** | One scalar `counters`; targeted damage is applied ad hoc in `handleTargetOwnPermanent`/`handleTargetOpponentPermanent`. |
| P18 | Sacrifice as cost/effect and dies/leaves-battlefield triggers | **PARTIAL** | `moveCard`/`sacrificeForLandSearch`/`sacrificeTreasureForMana` move cards manually; no dies triggers. |
| P19 | Shared RNG/randomization: shuffle, random bottom order, die rolls, seeded RNG for repeatable tests | **PARTIAL** | `shuffleArray` in `Show.tsx` and `seededRandom` in `botEngine.ts`; no shared utility. |
| P20 | Hidden-information library UI: private look-at-top-N, optional reveal, choose-one, put rest on bottom random | **MISSING** | `ScryModal` is the only top-of-library UI; no look-at/reveal/choose-one flow. |
| P21 | Land mana abilities (`{T}: Add {B}`) | **EXISTS** | `getTapAbilityMana`; used for the human's land taps. |
| P22 | Hybrid mana payment (`{U/R}`) | **EXISTS** | `parseManaCostDetailed` handles hybrid pairs; `spendMana`/`solveHybridExact` pay them. |
| P23 | "Enters tapped" detection | **EXISTS** | `entersTappedInfo` for the human and bot land-play paths. |
| P24 | Type/subtype predicate helpers (Hero, multicolored, basic land, artifact card) | **PARTIAL** | `land-search.ts` has `isBasicLandCard`/`isLandCard`; other predicates are inline string checks. No reusable subtype helper. |
| P25 | Object identity and linked effects: effects end when the source leaves; blinking creates a new object; control changes do not reset shields/effects | **MISSING** | Cards are plain objects; no object identity or linked-effect tracking. |


---

## 1. Fang, Fearless l'Cie

- **Row:** 761
- **scryfall_id:** `f73a5cbb-905f-4b99-8d23-9d1b6bd47ee8`
- **Name:** Fang, Fearless l'Cie
- **Mana cost:** `{2}{B}` (MV 3)
- **Type line:** Legendary Creature — Human Warrior
- **Colors / identity:** `B` / `B`; P/T **2/3**; keywords: none; uncommon, set `FIN`.
- **Oracle text (verbatim):**

```text
Whenever one or more cards leave your graveyard, you draw a card and you lose 1 life. This ability triggers only once each turn.
(Melds with Vanille, Cheerful l'Cie.)
```

### Required behavior

1. **Card body and casting.**
   - `{2}{B}`, MV 3, legendary creature 2/3, black. Cast at sorcery speed (creature). It is a commander-legal legend; commander tax applies when cast from the command zone.
   - No enters-the-battlefield trigger, no static ability, no activated ability. The only rules-bearing ability is the triggered ability in the first sentence.

2. **Trigger event: "Whenever one or more cards leave your graveyard".**
   - This is a **leaves-the-graveyard zone-change trigger**. It watches the graveyard of the player who controls Fang at the moment of the event ("your graveyard"). It does not care who owns the cards: a card owned by another player that is physically in your graveyard counts, and a card you own that is in another player's graveyard does not.
   - It fires on **any** transition out of that graveyard: to hand, library, battlefield, exile, the stack (e.g., casting a card from the graveyard with flashback/escape/aftermath/delve-cost exiling), or the command zone. The cause is irrelevant: own effect, opponent effect, a cost, a replacement effect, a state-based action, or a spell resolving.
   - It fires when the last card leaves an otherwise empty graveyard too, as long as at least one card was there before the event.
   - **Simultaneous batch:** if one event moves several cards at once (for example Bojuka Bog exiling the whole graveyard, or "exile all cards from your graveyard"), the ability triggers **once** for the event, not once per card. The event object must carry the set of cards that left so "one or more" is evaluated against the pre-event graveyard.
   - **Sequential events:** two separate moves (even in the same resolution, if they are separate instructions) are separate events. Each can satisfy the trigger condition, subject to the once-per-turn restriction below.
   - The trigger functions only while Fang is on the battlefield. If Fang is in a graveyard, hand, library, exile, command zone or on the stack, this ability does not exist and cannot observe events. If Fang is a melded component, it is not on the battlefield as Fang.
   - If Fang itself is in your graveyard and moves elsewhere, that does not trigger this ability (the card is not on the battlefield).
   - If Fang changes controller, the "your graveyard" reference follows the **current controller**. Events that happen after the control change are judged against the new controller's graveyard.

3. **Effect: "you draw a card and you lose 1 life".**
   - Both instructions are mandatory and resolve in printed order. The draw is not optional.
   - The draw and the life loss are independent: if the draw is replaced (e.g., "If you would draw a card, exile the top card of your library instead" or a "can't draw" effect), the controller still loses 1 life; if life loss is prevented or replaced, the draw still happens.
   - The life loss is loss of life, not damage: damage prevention, damage triggers and "deals damage" effects do not interact. It is not a payment or a cost.
   - If the controller's library is empty, the draw attempt makes that player lose the game as a state-based action; the 1 life is still lost during resolution, but the game ends either way.
   - Loss of life triggers "whenever you lose life" / "whenever an opponent loses life" abilities, so it must go through the shared life-change event (not a direct `setLife`).
   - If the controller has a replacement effect on drawing (e.g., "you may reveal the top card and put it into your hand instead"), that replacement must be offered at the draw.

4. **Restriction: "This ability triggers only once each turn."**
   - This is a **trigger restriction**, not a resolution restriction. Once the ability has triggered in a turn, later qualifying events in the same turn do not trigger it at all, even if the first trigger was countered, stifled, or its source left the battlefield.
   - "Each turn" means every turn, not only the controller's turn: the trigger can happen during an opponent's turn, and the counter resets at the start of each new turn.
   - Track the restriction **per ability instance**. Two Fang permanents (for example a nonlegendary copy or a "legend rule doesn't apply" situation) each trigger once per turn independently.
   - If Fang leaves the battlefield and returns in the same turn, it is a **new object** with a new ability instance; the new instance has a fresh once-per-turn restriction and can trigger again. This must be tested explicitly, because a naive per-card-name or per-turn ledger would incorrectly suppress it.
   - A copy effect that copies Fang copies the ability and its restriction; the copy's ability instance is independent of the original's.

5. **Meld reminder text (second line).**
   - `(Melds with Vanille, Cheerful l'Cie.)` is **reminder text**, not a rules-bearing ability. It must not be parsed as a trigger or static effect.
   - The actual meld ability is on the catalog's Vanille, Cheerful l'Cie (`91226c1a-63a0-494e-bcf0-77c2d6f49213`): "At the beginning of your first main phase, if you both own and control Vanille and a creature named Fang, Fearless l'Cie, you may pay {3}{B}{G}. If you do, exile them, then meld them into Ragnarok, Divine Deliverance."
   - Full support for the card therefore requires the meld subsystem: recognize Fang as the named component, exile both cards as one action (exiling is not dying), then put the melded permanent `Ragnarok, Divine Deliverance` (`01c5bafe-c995-4cef-90fb-7ccb95858511`, Legendary Creature — Beast Avatar, 7/6, reach/vigilance/menace/trample/haste, dies trigger) onto the battlefield. The melded permanent is a single new object; counters, attachments and damage on the exiled cards are not carried over. If either card cannot be exiled, the meld must fail cleanly and nothing is melded.
   - If Fang is a commander, the melded permanent contains the commander card; commander designation, commander damage and the command-zone replacement need defined behavior (the melded permanent is one object; if it leaves, both cards go to the command zone if they are commanders, otherwise to their owner's graveyard/exile as applicable).

### Human and bot requirements

- **Human seat.**
  - Every graveyard-to-anywhere move must emit a leaves-graveyard event: effect-driven returns (`moveCard` from graveyard), casting from the graveyard, delve/escape exiling costs, Bojuka Bog's mass exile, and future mill/reanimation effects. The current `moveCard` strict-mode guard only allows hand→graveyard at end step, so there is no legal graveyard-exit path for effects yet; a general effect-driven zone-change API is required.
  - Display the trigger in the log, apply `draw 1` and `lose 1 life`, and fire the once-per-turn ledger. Do not silently apply it as an ETB (the current parser does that on cast).
  - If the human controls Fang and an opponent's effect exiles the human's graveyard, the human must still get the trigger (the event is global, not owned by the actor).
  - A meld UI must exist if Vanille is also controlled and owned: at the beginning of the first main phase, offer the optional `{3}{B}{G}` payment, then exile both and replace them with Ragnarok.
- **Bot seat.**
  - The bot's own graveyard changes currently happen in `drawCards` (no), `tryMainAction` (spell to graveyard), `sendFromBattlefield` (battlefield deaths) and `Eternal Witness` return. None emit events. The bot must run the same leaves-graveyard event pipeline and, when it controls Fang, draw 1 and lose 1 life once per turn.
  - When a bot action exiles or moves cards out of the human's graveyard, the human's Fang must trigger; conversely, human actions that empty the bot's graveyard trigger the bot's Fang. This requires a shared event bus, not per-seat heuristics.
  - The bot must not decide this trigger by Oracle substring; it must be produced by the shared trigger resolver.
  - If the bot can meld (Vanille + Fang), it should evaluate the optional meld at the beginning of its first main phase and use the same meld resolver.

### Edge cases

- Multiple cards leaving in one event: exactly one trigger.
- Multiple separate graveyard exits in one turn: only the first triggers; the once-per-turn restriction is consumed even if the trigger is countered or the source is removed.
- Fang blinks/leaves and returns in the same turn: new object, new trigger allowance (test both orders: exit before/after the return).
- Control change of Fang: "your graveyard" follows the new controller.
- A card leaves your graveyard during the resolution of a spell or ability that also destroys Fang: the trigger is already on the stack and resolves independently of Fang's later departure.
- Replacement effects on the draw / on life loss must be applied independently.
- Empty library: draw attempt loses the game; life loss still occurs first in the instruction order (state-based actions are checked after the ability finishes resolving).
- Face-down or melded cards in the graveyard: "cards" includes any card; no type restriction.
- Tokens are never cards in a graveyard (they cease to exist), so they cannot be the leaving card, but a token dying does not trigger this ability.
- If an effect moves a card from your graveyard to your graveyard (no zone change), it does not count.
- If a card is exiled from your graveyard as part of paying a cost while casting a spell, that is a real zone change and triggers.
- If Fang is also the card leaving the graveyard (impossible while it is on the battlefield).
- Meld: exiling the two creatures for meld is not "dying"; leaves-battlefield triggers apply, dies triggers do not. The melded permanent is a new object with no counters/damage. If the meld is interrupted by a replacement effect, define the failure state.

### Primitives needed

- **P01 (MISSING)** — zone-change event bus with pre-event snapshot, simultaneous-event batching and graveyard-source events.
- **P02 (PARTIAL)** — triggered-ability engine with a per-ability-instance once-per-turn ledger, source-left independence and opponent-turn triggers. `trigger-stack.ts` is a starting point but is not wired.
- **P15 (MISSING)** — Oracle parser that separates the trigger sentence from the reminder parenthetical and does not treat the draw/life clause as an ETB.
- **P16 (MISSING)** — bot parity: bots must consume the same events instead of their own heuristics.
- **P25 (MISSING)** — object identity so a blink resets the once-per-turn restriction while a control change does not.
- **P18 (PARTIAL)** — treated as a leaves-graveyard event, distinct from dies; sacrifice/dies helpers must not be reused for this trigger.
- **P13 (MISSING)** — meld pair/registry and melded-permanent support (Vanille → Ragnarok).
- **P17 (MISSING)** — life changes must be events so loss-of-life triggers and prevention work (not a direct `setLife`).

---

## 2. Push Your Luck

- **Row:** 762
- **scryfall_id:** `b75a60cc-4561-4f96-9df1-9cbe9545f1dc`
- **Name:** Push Your Luck
- **Mana cost:** none (`""`); MV 0 (Attractions are not cast; they are opened from the Attraction deck)
- **Type line:** Artifact — Attraction
- **Colors / identity:** colorless / colorless; no P/T; keywords field: `Open an Attraction`; rare, set `UNF`.
- **Oracle text (verbatim; note the catalog's missing sentence break after "prize"):**

```text
Visit — Reveal cards from the top of your library until you decide to stop. If the total mana value of the cards revealed this way is 7 or less, create a 2/2 pink Teddy Bear creature token. If the total is exactly 7, claim the prize Shuffle the revealed cards into your library.
Prize — Put five +1/+1 counters on a Teddy Bear you control. It gains haste. Sacrifice this Attraction and open an Attraction.
```

### Required behavior

1. **Attraction card and its zones.**
   - It is an **Artifact — Attraction**, not a normal castable artifact. It lives in the **Attraction deck** (a separate 10-card deck, randomized) and enters the battlefield only through the keyword action **"Open an Attraction"**. It has no mana cost and cannot be cast from hand; the current "cast for `{0}`" path must reject it.
   - It has **light numbers** (the 1–6 numbers printed on Attraction cards) that determine when its Visit ability triggers. The local `cards` table has no column for lights; the Attraction subsystem needs per-card light data (and the whole Attraction deck) supplied from card metadata.
   - It is colorless, an artifact, and has no P/T. It can be sacrificed, destroyed, exiled, bounced, etc., like any artifact. It is not a creature.
   - `Open an Attraction` (keyword action): **put the top card of the Attraction deck onto the battlefield** under the opener's control. The catalog's own reminder text confirms this exact operation: "(Put the top card of your Attraction deck onto the battlefield.)" The Attraction deck is a separate 10-card deck of Attraction cards in a random order; opening it is not a reveal-until-search. If the Attraction deck is empty, nothing happens. This is a special action that does not use the stack and cannot be responded to as it is performed; the entry itself can trigger ETB/Visit-relevant abilities afterward.

2. **Visit triggered ability.**
   - "Visit —" is an **ability word**, not a keyword; the actual ability is a triggered ability. Under the Unfinity Attraction rules, the controller rolls a six-sided die at the beginning of their **first main phase**; each Attraction they control whose printed light number matches the die result **visits**, and its Visit ability triggers. (The engine must implement the die roll, the per-card light comparison, and triggering only the matching Attractions.)
   - The Visit ability triggers once per matching Attraction per roll. If an Attraction has multiple lights and the roll matches one, it still triggers once.
   - The ability uses the stack; it can be responded to. If the Attraction leaves the battlefield after the trigger is put on the stack, the trigger still resolves (the reveal/token/prize instructions do not require the source to remain).
   - The die roll is random; use the shared RNG (P19) and make it injectable for deterministic tests.

3. **Visit resolution: reveal-until-stop.**
   - The controller reveals cards from the top of their **library one at a time** and decides after each reveal whether to stop. The choice is made by the controller; the player may stop immediately (revealing zero cards) or after any number of reveals.
   - Revealed cards are **revealed**, not moved: they stay on top of the library in the revealed order until the final shuffle. The opponent sees the revealed cards. The player cannot reorder or put any back before the total is computed.
   - The loop must end. If the library empties before the player stops, the player must stop (there are no more cards to reveal); the total is the sum of all cards revealed.
   - Compute the **total mana value** of every card revealed this way. Mana value is the card's mana value (converted mana cost), using the front face for modal double-faced cards, 0 for lands and cards with no mana cost. Sum all revealed cards; do not stop summing at 7 (the check is on the final total).
   - **"If the total ... is 7 or less"**: create a 2/2 pink Teddy Bear creature token. This is a single token, not one per revealed card. The token is created under the controller's control, untapped, and is a creature token with the official Teddy Bear characteristics (see token catalog below). This happens even if the total is exactly 7 (7 is ≤ 7).
   - **"If the total is exactly 7, claim the prize"**: the controller claims the prize of **this** Attraction, which causes this Attraction's **Prize** ability to trigger. The trigger is put on the stack after the Visit ability finishes resolving (triggered abilities wait for the current resolution to complete). The exact catalog text "claim the prize Shuffle..." is missing a period; treat it as "claim the prize. Shuffle..." — do not rely on punctuation to split the sentence.
   - **"Shuffle the revealed cards into your library."** After the token/prize instructions, shuffle all cards revealed this way into the controller's library. Cards that were not revealed (still in the library) are not shuffled by this instruction, but a physical shuffle of the revealed cards into the library randomizes the whole library; implement as "shuffle the library containing the returned revealed cards" (the net effect is a full-library shuffle, as required by the card).
   - If the total is greater than 7, no token and no prize; still shuffle the revealed cards back.

4. **Prize triggered ability.**
   - The Prize ability triggers when the prize is claimed (the Visit instruction above, or any other effect that says "claim the prize" for this Attraction). It is a triggered ability, not an activated one, and it uses the stack.
   - Resolution, in order:
     1. **"Put five +1/+1 counters on a Teddy Bear you control."** Choose a **Teddy Bear you control** on resolution. This is **not a target** (no "target" wording), so hexproof/shroud/protection do not stop it; the choice is made when the ability resolves. Put five +1/+1 counters on that one Teddy Bear (not five separate creatures). If you control no Teddy Bear at resolution, this instruction does nothing (and the rest still happens as far as possible).
     2. **"It gains haste."** The same Teddy Bear gains haste **indefinitely** (no duration). If it is a token created this turn, haste lets it attack and use `{T}` abilities despite summoning sickness. The granted ability is on the object; if it later stops being a creature and becomes one again, the grant persists (it is an ability grant, not tied to being a creature). If the chosen Teddy Bear is not a creature (e.g., it is somehow an artifact only), it still "gains haste" as an ability, which matters only while it is a creature.
     3. **"Sacrifice this Attraction and open an Attraction."** Sacrifice **this** Attraction (the source) if it is still on the battlefield; sacrificing is not a target and cannot be prevented by indestructible. Then **open an Attraction** (the special action above). If the source already left the battlefield, the sacrifice does nothing but "open an Attraction" still happens (do as much as possible). If the Attraction deck is empty, opening does nothing.
   - If the Prize ability resolves but the source is gone, only the "open" part is possible; if the source is still there, both happen.
   - The sacrifice fires leaves-battlefield/dies (artifact, not creature) triggers and can matter for "whenever you sacrifice" effects. The newly opened Attraction enters after the sacrifice.
   - The counters are +1/+1 counters (layer 7d), not a temporary bonus; they persist. The project's single scalar `counters` can represent them for a creature, but a proper counter-kind model (P17) is required; do not let this scalar be read as loyalty for a planeswalker or as charge counters.
   - The Teddy Bear token and the Prize's "a Teddy Bear you control" use the **Teddy Bear** token subtype (not "Bear" or "Friendly Teddy"). The catalog only contains the card `Friendly Teddy` (Artifact Creature — Bear Toy), which is not this token; a token definition must be added.

5. **Token definition.**
   - Create a **2/2 Teddy Bear creature token**. Its color(s) and exact type line must come from the official token definition. The Oracle text says "pink Teddy Bear"; do not invent a nonstandard Magic color from flavor text. Add a token catalog entry (name `Teddy Bear`, type `Token Creature — Teddy Bear`, P/T 2/2, appropriate color per official token data) so both seats and the Prize ability can identify it reliably (P12).

### Human and bot requirements

- **Human seat.**
  - Prevent casting Push Your Luck from hand (it has no mana cost and is not a normal card); it should only appear via the Attraction deck. Add an "Open an Attraction" action/deck UI.
  - Implement the Visit roll at the beginning of the first main phase when the human controls matching Attractions; show the die result and which Attractions visit.
  - Implement a reveal-until-stop modal: show each revealed card one at a time with the running total, a "stop" button, the revealed cards kept visible, then create the token (≤7), claim the prize (==7), and shuffle. The player must be able to stop immediately; the modal must not auto-stop.
  - Implement the prize prompt: choose a Teddy Bear (or none), add five +1/+1 counters, grant haste, then sacrifice the Attraction and open another. Show the opened Attraction entering.
  - Handle the source being destroyed in response to the Prize trigger (open still happens).
- **Bot seat.**
  - The bot must not treat Push Your Luck as a normal castable spell or run its Visit text as an ETB (the current bot has no Attractions anyway, but the shared parser must not misfire).
  - If the bot controls Attractions, it must roll at the beginning of its first main phase, decide when to stop the reveal loop with a deterministic heuristic (for example: stop when the running total reaches 7; otherwise keep revealing while the remaining library can still reach exactly 7 and the risk of exceeding 7 is acceptable; if the library is short, stop at the end; if already >7, stop immediately). It must then create the token, decide whether to claim, choose a Teddy Bear, and sacrifice/open.
  - The bot must use the same token catalog and counter model; no Oracle-substring approximation.
  - The bot must record the prize claim and the new Attraction for later visits.
- **Hidden information.** The revealed library cards are public; the Attraction deck contents are hidden and randomized; the die roll is public. Log only what is public.

### Edge cases

- Stopping immediately: zero cards revealed, total 0 (≤ 7) → create a Teddy Bear; exactly 7 false; shuffle nothing.
- Total exactly 7: both the token and the prize happen (7 ≤ 7), and the Prize can target the just-created Teddy Bear.
- Total > 7: no token, no prize, still shuffle.
- Total computed from all revealed cards, including lands (MV 0), split/MDFC front faces, and cards with `{X}` (MV counts X as 0 in the card's mana value).
- Library empties mid-reveal: stop, compute, resolve, shuffle the revealed cards back (the library becomes the revealed cards; no other cards remain).
- Fewer than the needed cards to reach 7: the player may still stop earlier; no forced over-reveal after the library is empty.
- Prize with no Teddy Bear controlled: counters and haste do nothing; sacrifice + open still happen.
- Prize with multiple Teddy Bears: choose exactly one; the others get nothing.
- Prize source destroyed/exiled in response: no sacrifice possible, but "open an Attraction" still resolves.
- Attraction deck empty on open: nothing enters; the sacrifice still happened.
- The sacrificed Attraction's leaves-battlefield trigger resolves after the sacrifice, before or interleaved with the open action as the rules dictate (sacrifice and open are sequential instructions, not simultaneous).
- The missing period in the catalog ("claim the prize Shuffle") must be normalized by the parser; a regex that requires a period will otherwise fail.
- The token is not `Friendly Teddy`; do not reuse the Bear Toy card or its dies trigger.
- "pink" must not create a new MTG color; use the official token's color characteristics.
- If an effect replaces the token creation or the counter placement, apply the replacement; the rest of the instructions continue.
- If the Visit trigger is copied (e.g., by a copy effect), each copy resolves separately; the prize can be claimed multiple times only if the Attraction is still there (but the first Prize sacrifices it).
- Multiple Attractions visiting on the same roll: each Visit resolves separately; each may claim its own prize.

### Primitives needed

- **P14 (MISSING)** — complete Attraction subsystem: Attraction deck, light numbers, die roll timing, Open an Attraction, Visit triggers, claim-the-prize event, Prize abilities.
- **P08 (PARTIAL)** — reveal-until-stop loop over the library with a running total, reveal (not move), and shuffle-back; the existing `ScryModal`/`LibrarySearchModal` do not model this.
- **P12 (PARTIAL)** — token catalog: add `Teddy Bear`; current `buildTokenCard` only knows Treasure and a generic 1/1.
- **P17 (MISSING)** — five +1/+1 counters and indefinite haste need the counter-kind/continuous-effect model; the scalar `counters` is not sufficient for a general implementation.
- **P19 (PARTIAL)** — shared RNG for the d6 and deterministic bot choices/shuffles.
- **P18 (PARTIAL)** — sacrifice-as-effect with leaves-battlefield triggers (the current manual moves do not fire triggers).
- **P02 (PARTIAL)** — triggered ability engine for Visit and Prize, including triggers created during a resolution and "claim the prize" as an event.
- **P16 (MISSING)** — bot parity and deterministic reveal-loop decision.
- **P15 (MISSING)** — parser that understands ability words and the missing sentence break, and does not parse the Visit/Prize text as an ETB.


---

## 3. Grixis Grimblade

- **Row:** 763
- **scryfall_id:** `9dbcb812-15ad-4878-9968-cfa65a352703`
- **Name:** Grixis Grimblade
- **Mana cost:** `{U/R}{B}` (MV 2)
- **Type line:** Creature — Zombie Warrior
- **Colors / identity:** `B,R,U` / `B,R,U`; P/T **2/1**; keywords: none; common, set `ARB`.
- **Oracle text (verbatim):**

```text
As long as you control another multicolored permanent, this creature gets +1/+1 and has deathtouch. (Any amount of damage it deals to a creature is enough to destroy that creature.)
```

### Required behavior

1. **Casting and cost.**
   - `{U/R}{B}` is a hybrid symbol plus a black symbol: pay `{U}{B}` or `{R}{B}`, never `{U}{R}{B}`. `parseManaCostDetailed` already parses the hybrid pair; the normal `spendMana` solver pays it.
   - MV 2. The card is multicolored: the `{U/R}` hybrid contributes both blue and red, and the card also has black, so its colors are blue, red and black. Its color identity is `B,R,U`. This matters for the card's own multicolored status, for "multicolored" checks elsewhere, and for color-based effects.
   - It is a normal creature with no ETB and no activated ability.

2. **Static conditional ability: "As long as you control another multicolored permanent, this creature gets +1/+1 and has deathtouch."**
   - This is a **continuous static ability**, not a trigger. It uses no stack and involves no choice. It is always "on" while its condition is true and switches off the instant the condition becomes false.
   - **Condition ("you control another multicolored permanent"):**
     - "another" excludes Grixis Grimblade itself. Grixis is multicolored, but it cannot satisfy its own condition. A second copy of Grixis (a token copy, a nonlegendary copy effect, or an opponent's Grixis you control) is another permanent and does count.
     - A "permanent" is any permanent on the battlefield you control: artifact, creature, enchantment, land, planeswalker, battle, token — not just creatures. A multicolored artifact, land or token counts.
     - "multicolored" means the permanent currently has **two or more colors** in layer 5. Evaluate **effective** colors, not printed colors. A face-down permanent is colorless and does not count; a Devoid permanent is colorless and does not count; a colorless or monocolored permanent does not count; a permanent made multicolored by a continuous effect does count; a permanent that loses one of its colors and becomes monocolored stops counting.
     - Control is evaluated continuously. If the other permanent leaves the battlefield, is destroyed, is exiled, phases out (a phased-out permanent is treated as not on the battlefield and stops counting until it phases in), changes controller, or turns face down, the buff turns off or on immediately. If it becomes multicolored again, the buff returns.
     - If the only other multicolored permanent is also being destroyed in the same event, the condition is evaluated from the correct game state after the event; recompute after every zone change and every color/control change.
   - **Effect while true:**
     - **+1/+1** in layer 7c: base 2/1 becomes 3/2. This is a continuous modifier, not a +1/+1 counter. It stacks with counters and other bonuses: a 2/1 with one +1/+1 counter and the buff is 4/3.
     - **Deathtouch** in layer 6: an ability grant. "Any amount of damage this creature deals to a creature is enough to destroy that creature." Concretely, for damage assignment and destruction, any nonzero damage from this creature to a creature counts as lethal; 1 damage is enough even against a 10/10. Deathtouch does not affect damage dealt to players, planeswalkers or battles. It does not override indestructible or protection; it does not prevent regeneration.
     - The two parts are one ability but apply in different layers. If the condition is false, both are gone. If the condition is true, both are present; there is no state where only one applies.
     - Deathtouch is relevant to combat damage, fight effects, and any damage the creature deals ("deals damage equal to its power"). The engine must consult the source's **effective** keyword set at damage time, not the printed Oracle text.
   - **No other abilities.** The parenthetical is reminder text for deathtouch; it must not be parsed as a separate static ability or trigger.

### Human and bot requirements

- **Human seat.**
  - The displayed power/toughness must be 3/2 while the condition is true and 2/1 while false. The current `getEffectiveCreaturePower` only does base + counters and must be replaced by the shared effective-characteristics resolver (P04).
  - The deathtouch badge/behavior must appear only while the condition is true. `cardHasKeyword` currently fails to detect the mid-sentence "has deathtouch" (it requires start-of-text/newline/comma), so the human never sees it; it must be derived from the continuous ability, not from text.
  - Combat and targeted damage must use deathtouch: any nonzero damage kills the creature (subject to indestructible/regeneration/protection). The current `handleTargetOwnPermanent`/`handleTargetOpponentPermanent` compare damage to toughness and would let a 5/5 survive 1 deathtouch damage.
  - The condition needs a visible, recomputed explanation (e.g., a tooltip: "another multicolored permanent: <name>") so the player can understand the state.
- **Bot seat.**
  - `botPower`/`botToughness` must include the +1/+1 and `hasKeyword` must be replaced by the effective keyword set; the current bot's Oracle-substring `hasKeyword('deathtouch')` returns true **always**, even when the condition is false, so the bot over-values Grixis in combat.
  - The bot must compute "another multicolored permanent" over its own battlefield using effective colors and control, including tokens.
  - The bot's combat and blocking heuristics must use deathtouch correctly (blocking/attacking decisions, damage assignment).
  - Bot and human must share the same resolver so a Grixis on either seat behaves identically.

### Edge cases

- Grixis is the only multicolored permanent you control: no buff (it cannot count itself).
- Another multicolored permanent exists but is not a creature (artifact, land, planeswalker, token): buff is on.
- The other permanent is a token copy of Grixis: it is another permanent and multicolored; buff is on.
- The other permanent is face down (colorless): buff off; if it turns face up as multicolored: buff on.
- The other permanent has Devoid (colorless): buff off.
- The other permanent is made multicolored by a continuous effect: buff on; if that effect ends: buff off.
- The other permanent phases out: buff off while phased out; buff on again when it phases in (it is the same object and the continuous ability re-evaluates).
- The other permanent changes controller: buff recalculated for the new controller.
- Grixis itself loses its colors: the condition does not require Grixis to be multicolored, only that another multicolored permanent exists, so Grixis can still get +1/+1 and deathtouch while colorless.
- Grixis stops being a creature (type-changing effect): the +1/+1 has no effect while it is not a creature; the granted deathtouch ability remains on the object; if it becomes a creature again in the same continuous-effect window, the +1/+1 applies again.
- Grixis leaves and returns: new object; recompute the condition (no memory of the old buff).
- Deathtouch damage to a creature with indestructible: damage is marked, no destruction; deathtouch does not override indestructible.
- Deathtouch damage to a creature with protection from one of Grixis's colors: damage is prevented; no lethal damage.
- Deathtouch damage followed by regeneration: the creature would be destroyed by lethal damage, regeneration replaces it (tap/remove from combat/remove damage).
- Deathtouch + trample (if granted later): 1 damage is lethal, so the rest can trample over.
- Deathtouch + first strike (if granted later): the creature deals lethal first and the other creature does not deal regular damage.
- Multiple blockers: deathtouch lets the attacker assign 1 to each blocker and still kill each; excess can trample if applicable.
- Damage assignment and state-based actions must be checked after damage; the buff can turn off between assignment and damage if the other permanent leaves, changing the power/toughness and deathtouch. Use the characteristics at the moment damage is dealt/assigned per the rules.
- If the other multicolored permanent is itself Grixis's only source of a color, its color change can also change the condition; recompute in layer order.

### Primitives needed

- **P03 (MISSING)** — layer 5/6/7c continuous effects for a conditionally applied color-dependent buff and keyword grant.
- **P04 (MISSING)** — shared effective-characteristics resolver (P/T, keyword set, colors, types) for both seats.
- **P24 (PARTIAL)** — reusable color/type/subtype predicates; "multicolored" and effective colors must be general, not inline.
- **P07 (MISSING)** — deathtouch in combat damage assignment and destruction; the current combat ignores effective keywords.
- **P17 (MISSING)** — marked damage/lethal-damage helpers shared by combat and targeted damage.
- **P15 (MISSING)** — parser that recognizes a conditional static ability and its reminder text, rather than the flat effect sweep.
- **P16 (MISSING)** — bot parity: `botPower`/`botToughness`/`hasKeyword` must use the shared resolver.
- **P22 (EXISTS)** — hybrid cost parsing/payment already works.
- **P25 (MISSING)** — object identity for blinking and for effects that modify an object over time.

---

## 4. Fleshgrafter

- **Row:** 764
- **scryfall_id:** `01095217-bc33-4d71-bf10-2ead9f8ebd25`
- **Name:** Fleshgrafter
- **Mana cost:** `{2}{B}` (MV 3)
- **Type line:** Creature — Human Warrior
- **Colors / identity:** `B` / `B`; P/T **2/2**; keywords: none; common, set `5DN`.
- **Oracle text (verbatim):**

```text
Discard an artifact card: This creature gets +2/+2 until end of turn.
```

### Required behavior

1. **Activated ability.**
   - The ability is an **activated ability** with a non-mana cost: **"Discard an artifact card"**. It is not a mana ability and it uses the stack.
   - **Cost:** discard exactly one card of the **artifact card type** from the controller's hand. The card may be any artifact card: an artifact creature, an artifact land, an Equipment, a Vehicle, a Fortification, a colored artifact, a token? (tokens are not cards and cannot be in hand), a modal double-faced card whose front face is an artifact, etc. The artifact type must be on the card's current characteristics in hand (front face for MDFC). A card that merely has artifact-related text but is not an artifact card is not legal.
   - There is no mana cost and no `{T}` cost. The ability can be activated at **instant speed** whenever the controller has priority, including during combat, on an opponent's turn, and multiple times in a turn. It does not tap the creature. It is not restricted to sorcery timing.
   - The cost is paid **on activation**, before the ability is put on the stack. The discarded card goes to its owner's graveyard (or to the replacement destination if a replacement effect applies, e.g., madness exiles it, or an effect replaces the discard). If the ability is later countered or fizzles, the discard is not undone.
   - The discard is a **discard event**: it must fire "whenever you discard a card" triggers, madness, and graveyard-entry events. The discarded card's owner is the player who discards it (normally the controller; if the card was owned by another player and somehow in this hand, it goes to its owner's graveyard).
   - If the controller has no artifact card in hand, the ability cannot be activated. If an effect prohibits discarding, the cost cannot be paid. If the discard is replaced, the cost is still considered paid once the replacement completes.
   - The ability can be activated in response to itself and to other spells/abilities; each activation is independent and each requires its own artifact card.

2. **Effect: "This creature gets +2/+2 until end of turn."**
   - On resolution, create a **continuous effect** in layer 7c giving the source permanent +2/+2 with duration "until end of turn".
   - The effect applies to **the source object**, not to a player. If the source is no longer on the battlefield when the ability resolves (e.g., it was destroyed in response), the effect does nothing. If the source left and returned (a new object), the effect does not apply to the new object.
   - If the source changes controller after resolution, the effect stays on the permanent; the new controller has a bigger creature.
   - Multiple activations each create a separate effect; they stack. Two activations = +4/+4; three = +6/+6. There is no cap.
   - The bonus is **not** a counter: it does not interact with proliferate, counter removal, or "counters on" checks. It stacks with +1/+1 counters and other modifiers.
   - It ends during the **cleanup step of the current turn**, simultaneously with all other "until end of turn" effects. If the creature is not a creature at that time, the effect still ends; if it became a noncreature and later becomes a creature before end of turn, the +2/+2 applies again while the effect lasts (the effect is attached to the object).
   - If the creature's base P/T changes or it becomes a copy, apply the copy effect first (layer 1); the +2/+2 applies after (layer 7c).
   - The effect has no effect on a noncreature permanent's characteristics, but it remains attached to the object until end of turn.
3. **No other abilities.** No ETB, no triggered ability, no static ability.

### Human and bot requirements

- **Human seat.**
  - Provide an activate control for the ability, with a hand picker filtered to legal artifact cards (and a clear "no artifact card" disabled state). Pay the discard atomically, move the card to the graveyard (through the event system), then put the ability on the stack.
  - Show the resulting +2/+2 immediately and keep it until end of turn; allow repeated activations and show the cumulative bonus. The current UI only displays base + counters.
  - The discard must fire discard/graveyard triggers and madness if implemented.
  - If the source is destroyed in response, the ability still resolves but the bonus does nothing; show the correct log.
- **Bot seat.**
  - The bot engine has no non-mana activated abilities. Add a decision hook: when the bot controls Fleshgrafter and holds an artifact card, decide whether to discard it for +2/+2 (for example to enable a lethal attack, to survive combat, or to trade up), using the shared effect/duration model.
  - The bot's combat math (`botPower`/`botToughness`) must include the temporary bonus, and the bonus must expire at end of turn.
  - The bot must use the same discard/graveyard event pipeline so "whenever you discard" effects work.
- **Shared.** Both seats must use one activated-ability resolver with cost validation, target/stack handling and duration bookkeeping; the current code special-cases mana abilities and a few cards.

### Edge cases

- No artifact card in hand: ability illegal; UI disabled and bot does not attempt it.
- Discarding an artifact creature, artifact land, Equipment, Vehicle, colored artifact, or MDFC with an artifact front: all legal.
- Discarding a nonartifact card: illegal.
- Discarding a card with madness: the madness replacement exiles it; the +2/+2 still resolves; the player may cast the madness card later.
- Discarding is replaced by "put it on top of your library instead" (e.g., Library of Leng-style): the cost is paid, the card is not in the graveyard, and the bonus resolves.
- The source is destroyed/exiled in response: the discard is paid, the ability resolves and does nothing (no source object).
- The source is blinked and returns before the ability resolves: the ability's source left and the new object is not the same object; the bonus does nothing.
- Two or more activations in one turn: bonuses stack; all expire at the same cleanup.
- The creature becomes noncreature and then a creature again in the same turn: the bonus applies again while the effect lasts (object-bound).
- Control change after resolution: the bonus follows the permanent.
- End of turn: all bonuses expire simultaneously; if the game has multiple cleanup steps or extra turns, use the current turn's cleanup only.
- If an effect says "you can't discard cards this turn": cost cannot be paid.
- If the discarded card's owner is not the controller (unusual): it goes to its owner's graveyard; the discard still counts as the controller discarding.
- If the creature is a copy of Fleshgrafter, the copy has the ability and can activate it.
- If the creature has summoning sickness, the ability is still usable (no tap cost), unlike a `{T}` ability.

### Primitives needed

- **P05 (PARTIAL)** — general activated abilities with non-mana costs (discard), cost validation, stack, instant timing, repeated activation. The existing mana/land-search modules are card-specific.
- **P03 (MISSING)** — duration-bound continuous P/T effects ("until end of turn") and cleanup expiry.
- **P04 (MISSING)** — shared effective P/T for display, combat and bot decisions.
- **P18 (PARTIAL)** — discard-to-graveyard must be an event; the current manual moves do not fire discard/graveyard triggers.
- **P25 (MISSING)** — object identity so a blink does not inherit the bonus and a control change keeps it.
- **P15 (MISSING)** — parser for an activated ability whose cost is a discard and whose effect is a duration buff; the current parser ignores it entirely.
- **P16 (MISSING)** — bot decision hook and shared resolver.
- **P17 (MISSING)** — the bonus must not be stored as the scalar `counters`; the counter model and temporary-modifier model must be separate.


---

## 5. Ecologist's Terrarium

- **Row:** 765
- **scryfall_id:** `1d981026-b2df-4d8d-a9b4-296b011d9925`
- **Name:** Ecologist's Terrarium
- **Mana cost:** `{2}` (MV 2)
- **Type line:** Artifact
- **Colors / identity:** colorless / colorless; no P/T; keywords: none; common, set `NEO`.
- **Oracle text (verbatim):**

```text
When this artifact enters, you may search your library for a basic land card, reveal it, put it into your hand, then shuffle.
{2}, {T}, Sacrifice this artifact: Put a +1/+1 counter on target creature. Activate only as a sorcery.
```

### Required behavior

1. **Casting and body.**
   - `{2}` artifact, MV 2, colorless. Cast at sorcery timing (main phase, empty stack) because it is not an instant; it is a permanent.
   - No static ability, no other triggers. Two abilities: an enters-the-battlefield trigger and an activated ability.

2. **Enters-the-battlefield trigger: "When this artifact enters, you may search your library for a basic land card, reveal it, put it into your hand, then shuffle."**
   - It is a **triggered ability** that triggers whenever the artifact enters the battlefield from any zone and by any cause: casting it, reanimating it, blinking/flickering it, putting it onto the battlefield from a library/hand/graveyard/exile, or a copy entering. It is **not** limited to being cast. The current `castSpell` runs ETB text only on cast and `moveCard` never runs ETB text, so this must be generalized.
   - The trigger uses the stack. The "you may" is an **effect choice**, not an optional trigger: the ability always triggers; the controller chooses on resolution whether to search.
   - **Declining:** if the controller declines, nothing happens: no search, no reveal, no shuffle.
   - **Searching:** if the controller chooses to search, search their library for a **basic land card**. "Basic land card" means a card with both the `basic` supertype and the `land` type (including Wastes and snow-covered basic lands). Nonbasic lands (even if they produce mana) and basic nonlands do not qualify. The controller may **fail to find** even if a basic land exists (rule 701.19b); if they fail to find, the search still happened and the library is shuffled.
   - **Reveal and hand:** if a card is found, reveal it (all players see it), then put it into the controller's hand. It does not enter the battlefield.
   - **Shuffle:** after the search (whether found or not), shuffle the library. If the controller declined the search, do not shuffle.
   - If an effect prevents searching libraries, the search does nothing; the rest of the resolution (reveal? no card) does nothing. If the library is empty, the search finds nothing and the shuffle is a no-op.
   - The search is not a target; hexproof/shroud do not matter. The ETB is not affected by the artifact being destroyed in response; the trigger still resolves independently.
   - If the artifact enters and its ETB trigger is copied, each copy resolves separately, each can search (and each shuffle), and each can find a basic land if available. (Copying an ETB trigger is possible with effects like "copy target triggered ability".)

3. **Activated ability: "{2}, {T}, Sacrifice this artifact: Put a +1/+1 counter on target creature. Activate only as a sorcery."**
   - **Costs (all paid on activation):**
     - `{2}` generic mana from the controller's mana pool.
     - `{T}`: tap this artifact. It must be untapped. Artifacts are not subject to summoning sickness unless they are also creatures; if it is animated and has summoning sickness (and no haste), the `{T}` cost cannot be paid.
     - **Sacrifice this artifact**: it is put into its owner's graveyard as a cost. Sacrificing is not a target and bypasses indestructible; replacement effects on the sacrifice apply (e.g., "if a permanent would be put into a graveyard, exile it instead"). The sacrifice is not optional once the ability is activated.
   - **Timing restriction: "Activate only as a sorcery."** The controller may activate it only during their own main phase, when the stack is empty and they have priority (sorcery timing). It cannot be activated during combat, during an opponent's turn, in response to a spell/ability, or while another spell/ability is on the stack.
   - **Target:** "target creature" — **any** creature on the battlefield (yours or an opponent's), chosen at activation. The target must be legal at activation; if it is illegal at resolution (left the battlefield, gained protection from the source, etc.), the ability does not resolve and no counter is put. Because targeting is chosen before costs are paid, the artifact could in principle target itself if it is currently a creature (animated); it is then sacrificed as a cost, so the target is gone and the ability fizzles.
   - **Effect:** put one **+1/+1 counter** on the target creature as the ability resolves. The ability is independent of its source; the artifact is already in the graveyard, but the counter still happens if the target is legal. If the target is a token, the token gets the counter. If the target has hexproof/shroud, it could not have been targeted; if it gains hexproof after targeting, the already-chosen target remains legal (hexproof only prevents new targeting). Protection from artifacts (the source is an artifact) prevents targeting if the protection quality matches the source; ward may trigger and counter the ability unless paid.
   - The counter is a counter (layer 7d), not a temporary bonus; it persists.
   - If the ability is countered, the mana, tap and sacrifice are not refunded.
   - Because the artifact is sacrificed, it usually cannot be activated again; if it is somehow returned to the battlefield as the same card, it is a new object and can be activated again.
   - If the controller cannot pay `{2}`, the ability is illegal. If the artifact is tapped, illegal. If there are no creatures, there is no legal target, so it cannot be activated.

4. **No other abilities.**

### Human and bot requirements

- **Human seat.**
  - On **any** entry (cast, blink, reanimate, tutor-to-battlefield, token-copy entry), open an optional ETB prompt: "Search for a basic land?" with Yes/No; if Yes, open a search modal restricted to legal basic land cards, allow "fail to find", reveal the chosen card to the table, put it into hand, then shuffle. If No, do nothing. The current generic tutor modal is unfiltered, always searches, and only supports to-hand/to-battlefield without basic-land enforcement.
  - Implement the activated ability UI: pay `{2}`, tap, sacrifice, choose any creature, add a counter, enforce sorcery timing. The ability must be disabled outside the controller's main phase with an empty stack, when tapped, or with insufficient mana.
  - Sacrificing must fire leaves-battlefield/dies triggers and "whenever you sacrifice" triggers.
- **Bot seat.**
  - The bot needs an ETB search for a **basic land to hand** (the current bot only fetches lands to the battlefield for `Cultivate`/`Kodama's Reach`). It must decide whether to search (almost always yes) and which basic land, reveal it, and shuffle. It must handle fail-to-find and empty library.
  - The bot needs a generic activated-ability decision for the sacrifice: pay `{2}`, tap, sacrifice, choose the best creature (usually its own best attacker or a creature that benefits, or an opposing creature only if the card text allowed it — it does, but sacrificing its own artifact to buff an opponent is normally bad), and add the counter. It must respect sorcery timing.
  - Both seats must use the same search and counter primitives and the same zone-change events.
- **Hidden information.** The search itself is hidden, but the found card is revealed before going to hand. The opponent must learn the revealed card. The library order after the search is hidden and randomized.

### Edge cases

- ETB on cast, blink, reanimate, put-from-library, and token copy: each entry triggers separately and each can search.
- Decline the search: no shuffle.
- Choose to search but fail to find: shuffle.
- Search finds a basic land: reveal it publicly, put it into hand, shuffle. It does not enter tapped or untapped.
- Basic land includes Wastes and snow-covered basics; excludes nonbasic dual lands and basic nonlands.
- Library empty: search finds nothing, shuffle no-op.
- Search prevented by an effect: no search, no reveal, no shuffle.
- ETB source destroyed in response: the trigger still searches.
- Activated ability with no creatures on the battlefield: illegal (no legal target).
- Activated ability outside the controller's main phase or with a nonempty stack: illegal.
- Activated ability while the artifact is tapped: illegal.
- Insufficient mana: illegal.
- Target creature leaves in response: the ability fizzles; the artifact remains sacrificed.
- Target is the animated artifact itself: it is sacrificed as a cost, so the target is gone at resolution and no counter is placed.
- Target gains hexproof after being targeted: still legal (no new targeting). Target gains protection from artifacts before resolution: the target becomes illegal for a source that is an artifact; the ability fizzles.
- Ward on the target: the ward trigger may counter the ability unless paid; the artifact is still sacrificed.
- Sacrifice replaced by exile: the artifact goes to exile; the counter still resolves.
- The ability is copied: the copy has no costs and resolves with the same target; it does not require another sacrifice.
- An effect says "you can't sacrifice permanents": the cost cannot be paid.
- Counters on a creature that already has +1/+1 counters: add one; if it also has −1/−1 counters, they cancel in layer 7d (needs the counter-kind model).
- If the artifact is a token copy, sacrificing it makes the token cease to exist after leaving the battlefield; the counter still resolves.

### Primitives needed

- **P01 (MISSING)** — a real enters-the-battlefield event on every entry path, not just `castSpell`.
- **P02 (PARTIAL)** — triggered ability with an optional effect ("may") and copyable trigger support.
- **P08 (PARTIAL)** — basic-land search **to hand**, reveal, optional search, fail-to-find and shuffle. `land-search.ts` supports only two cards and only to battlefield; the generic tutor modal does not enforce the basic-land restriction.
- **P05 (PARTIAL)** — activated ability with multiple costs (mana + tap + sacrifice), sorcery-only timing, target selection and fizzle.
- **P10 (PARTIAL)** — target any creature, with protection/hexproof/ward legality; there is no general targeting system.
- **P17 (MISSING)** — +1/+1 counters with a counter-kind model (the scalar is insufficient for a general implementation).
- **P18 (PARTIAL)** — sacrifice as a cost with leaves-battlefield triggers.
- **P24 (PARTIAL)** — `isBasicLandCard` exists in `land-search.ts` but is not wired into the generic search UI.
- **P15 (MISSING)** — parser separating the ETB and activated ability and correctly identifying the non-mana costs.
- **P16 (MISSING)** — bot search-to-hand and activated-ability decisions.

---

## 6. Elven Farsight

- **Row:** 766
- **scryfall_id:** `73d135b2-d2b8-499c-84d9-824370c19ccc`
- **Name:** Elven Farsight
- **Mana cost:** `{G}` (MV 1)
- **Type line:** Sorcery
- **Colors / identity:** `G` / `G`; no P/T; keywords: `Scry`; common, set `LTR`.
- **Oracle text (verbatim):**

```text
Scry 3, then you may reveal the top card of your library. If a creature card is revealed this way, draw a card.
```

### Required behavior

1. **Casting and resolution.**
   - `{G}` sorcery, MV 1. Cast only at sorcery timing (the controller's main phase, empty stack), per normal sorcery rules. It has no targets, so it cannot be made illegal for lack of targets. On resolution it performs the instructions in order and then goes to the graveyard (or exile/replacement).
   - If the spell is countered, none of the instructions happen.
   - If the spell is copied, each copy resolves separately and can scry/reveal/draw again.

2. **Scry 3.**
   - **Scry 3** is a keyword action: look at the top three cards of your library (or all of them if fewer than three remain). Put any number of them on top of your library in any order and the rest on the bottom of your library in any order. The controller chooses both the split and the order. This is **private** information.
   - Scry is not a target; opponents cannot respond during the resolution. There is no shuffle.
   - If the library has zero cards, scry looks at nothing; if one or two, look at all of them and choose top/bottom.
   - The existing `ScryModal` supports top/bottom/graveyard and ordering, but:
     - it does not receive the scry count from the spell (its default is 2, not 3);
     - it offers a **graveyard** destination, which is legal for **surveil**, not for **scry** — the modal must disable graveyard for this card;
     - the scry count must be exactly 3 (or all remaining cards).
   - Any replacement/modifier to scry (e.g., "if you would scry, scry that many plus one") must be applied before the look, if such effects exist.

3. **Optional reveal: "then you may reveal the top card of your library."**
   - After the scry is complete, the controller may reveal the **current top card** of their library. This is an optional choice; the controller may decline.
   - If the library is empty, there is no card to reveal; nothing happens and there is no draw.
   - The controller knows the top card from the scry (if it was among the looked-at cards), but still chooses whether to reveal it. The reveal is **public**; all players learn the card.
   - If the controller declines, the card stays hidden on top of the library and the spell finishes with no draw.
   - The revealed card is not moved by the reveal; it stays on top unless the draw moves it.

4. **Conditional draw: "If a creature card is revealed this way, draw a card."**
   - The type check happens at the moment of reveal. A **creature card** is a card whose front face's type line includes the creature type in the library. Modal double-faced cards use the front face; a card with a creature only on its back face is not a creature card in the library. Changeling does not make a noncreature card a creature card. Type-changing continuous effects on the battlefield do not apply to cards in a library.
   - If the revealed card is a creature card, the controller **draws a card**. This is mandatory once the reveal happened and the card is a creature card; it is not a "may".
   - The draw draws the top card of the library, which is the revealed card itself (the reveal did not move it). So the controller draws the revealed creature card. If the draw is replaced (e.g., "if you would draw a card, ..."), the replacement applies; if drawing is prohibited, the draw does nothing.
   - If the revealed card is a noncreature card, no draw and the card stays on top (revealed).
   - If the controller declined to reveal, no draw.
   - If the reveal was impossible (empty library), no draw.
   - The draw can trigger "whenever you draw a card" abilities and can cause a deck-out loss if it is the last card? The revealed card is the only card needed; drawing it is legal. If an effect causes an extra draw, the empty library can matter.
   - The draw is one card, not one per revealed creature (only one card is revealed).

5. **Ordering and priority.** Scry 3 completes, then the optional reveal, then the conditional draw, all as one spell resolution. No player receives priority between these steps. The human UI must enforce the sequence; the bot must make both choices deterministically.

6. **No other abilities.**

### Human and bot requirements

- **Human seat.**
  - Replace the current unconditional draw: `parseCardEffects` currently matches "draw a card" and adds an unconditional draw, so the spell always draws one card. The implementation must instead emit: `scry 3` → optional `reveal top` → conditional `draw 1 if revealed card is a creature card`.
  - Pass the exact scry count (3) to the scry UI and disable the graveyard destination (scry, not surveil).
  - After scry, show an optional reveal prompt (Yes/No) with the top card's identity only to the controller, then reveal it publicly if chosen, check the creature type, and draw if appropriate. Log the reveal and draw (or the lack of a draw) correctly.
  - If the controller declines, do not leak the top card to the opponent.
- **Bot seat.**
  - The bot must perform scry 3 (choose the top/bottom split and order optimally for its plan), then decide whether to reveal. It knows the top card after scry. It should normally reveal and draw if it is a creature card, unless drawing would cause a loss or a specific "don't draw" plan exists.
  - The bot must use the same conditional draw logic, not the bot's generic `drawCards` effect.
  - The bot's decision must be deterministic (seeded) for tests.
- **Hidden information.** Scry is private; the reveal is public; the log must not show the scried cards to the opponent.

### Edge cases

- Library 0: scry does nothing; no reveal; no draw.
- Library 1 or 2: scry all; choose top/bottom; reveal the top; if creature, draw it.
- Player puts a creature on top during scry, reveals it, draws it.
- Player puts a creature on the bottom and reveals a noncreature: no draw.
- Player declines to reveal even a known creature: no draw; the card stays on top.
- Revealed noncreature: no draw; card remains on top and is now public.
- Drawing a creature that was revealed: the draw is the same card; it goes to hand.
- Replacement effect on the draw (e.g., "if you would draw a card, exile the top card of your library instead"): apply the replacement; the revealed card may be exiled instead of drawn.
- "You can't draw cards" effect: the reveal happens, the creature check happens, the draw does nothing.
- Scry modifier effects: apply the modified count; if an effect turns scry into something else, follow that effect.
- Surveil confusion: do not allow the graveyard destination for this scry.
- Modal double-faced card: front face determines whether it is a creature card; a creature back face does not count.
- Changeling or "all creature types" does not make a noncreature card a creature card.
- A card that is a creature in the graveyard/battlefield due to another effect is still just a card in the library; only intrinsic types matter.
- If the top card is a creature card and the library has only that card, the draw is legal; if the draw is replaced by drawing two, the second draw could deck the player.
- If the spell is copied, each copy scries/reveals/draws separately; the library state changes between copies.
- If the player has "look at the top card of your library any time," it does not change the reveal choice.
- If an effect makes the top card of the library change between the scry and the reveal (e.g., an instant-speed shuffle? no player gets priority during resolution; but a replacement effect on scry could reorder), use the top card at the moment of the reveal.
- If the revealed card is a creature card with flash? irrelevant; it is drawn, not cast.
- If the player's library is empty at the reveal but was nonempty at scry? Possible only if scry put all cards on bottom? No: putting all on bottom still leaves cards in the library; the top is one of the scried cards or a remaining card. If the library had exactly the scried cards and all were put on bottom, the top is one of them. So nonempty.
- If the draw is replaced by "put the top card into your hand instead" (a draw replacement), still one card; fine.

### Primitives needed

- **P08 (PARTIAL)** — exact-count scry, no graveyard destination, private information; optional reveal; conditional draw. The current `ScryModal` is close but must be parameterized and the parser must stop adding an unconditional draw.
- **P15 (MISSING)** — parser that separates "Scry 3", the optional reveal, and the conditional draw; the current flat regex makes the draw unconditional.
- **P16 (MISSING)** — bot scry/reveal/draw decisions and deterministic choice.
- **P19 (PARTIAL)** — shared RNG not needed for the card itself, but scry ordering and bot choices need deterministic helpers for tests.
- **P04 (PARTIAL)** — a reusable "is a creature card" predicate for library cards (front-face type line); `land-search.ts` has related type helpers but no general card-type predicate.
- **P02 (PARTIAL)** — if the reveal is modeled as a separate trigger, the trigger engine must handle it; the simplest correct model is a sequential spell-resolution script.


---

## 7. Bojuka Bog

- **Row:** 767
- **scryfall_id:** `55b5b094-9d2d-4d96-b90c-78fecdae725a`
- **Name:** Bojuka Bog
- **Mana cost:** none (`""`); MV 0
- **Type line:** Land
- **Colors / identity:** colorless / `B`; no P/T; keywords: none; common, set `SOC`.
- **Oracle text (verbatim):**

```text
This land enters tapped.
When this land enters, exile target player's graveyard.
{T}: Add {B}.
```

### Required behavior

1. **Land drop and zone entry.**
   - It is a **Land** with no mana cost and MV 0. It is played as a land drop (one per turn, main phase, empty stack under strict rules) or put onto the battlefield by effects (reanimation, "put a land onto the battlefield", blinking, etc.). It is not cast and cannot be countered as a spell; it can be destroyed/exiled like any permanent.
   - It has no basic land type and no subtypes; it is not a basic land and cannot be fetched by "search for a basic land".

2. **"This land enters tapped."**
   - This is a **static replacement effect** that modifies how the land enters the battlefield. It applies from any zone and any entry cause (land drop, put onto battlefield, reanimation, blink return). It is not a triggered ability and does not use the stack.
   - Ordering with other replacement effects: if another effect also modifies the entry (for example "this land enters untapped" or "you may have it enter untapped"), the affected player chooses the order of applicable replacement effects; the final result must be consistent with the rules. A general replacement-effect queue (P06) is required. The current `entersTappedInfo` regex handles only the simple case in the land-play path.
   - If the land enters under a player's control via a "put onto the battlefield" effect, it still enters tapped unless a replacement says otherwise.

3. **Enters-the-battlefield trigger: "When this land enters, exile target player's graveyard."**
   - It is a **triggered ability** (not optional), triggering on **any** entry of the land (land drop, put onto battlefield, blink, reanimation). It uses the stack. It triggers even if the land enters and immediately leaves; the trigger resolves independently.
   - **Target:** "target player" — any player in the game, including the controller, chosen when the trigger is put on the stack (after the land has entered and the controller would receive priority). It is not a target permanent or card. A player who has left the game is not a legal target. In a two-player game there is always at least the controller, so the ability always has a legal target.
   - **Effect:** exile **every card in the target player's graveyard**. This is a **batch zone change**: all cards in that graveyard move to exile simultaneously. The graveyard becomes empty. If the graveyard is already empty, the ability still resolves and does nothing.
   - The cards are exiled, not removed from the game (old wording). Replacement effects that change where an exiled card goes apply (for example "if a card would be exiled, put it into its owner's library instead").
   - The effect exiles all cards in the zone, regardless of who owns them (a card owned by another player but physically in the target player's graveyard is exiled too).
   - **Trigger consequences:** exiling the graveyard is a leaves-graveyard event for every card. Abilities that trigger "whenever one or more cards leave your graveyard" trigger **once** for the batch (see Fang, Fearless l'Cie). Abilities that trigger "whenever a card is exiled from your graveyard" trigger once per card (if worded per card). Abilities that trigger "whenever one or more cards are exiled from your graveyard" trigger once for the batch.
   - If the target player is no longer a legal target at resolution (left the game), the ability fizzles and no cards are exiled.
   - If the trigger is countered, nothing happens.
   - The source's later departure does not stop the trigger; if Bojuka Bog is destroyed in response, the graveyard is still exiled.
   - If the trigger is copied, the copy uses its copied target (or new targets if the copy effect says so); a second resolution may exile nothing if the graveyard is already empty.

4. **Mana ability: "{T}: Add {B}."**
   - This is a **mana ability**: it does not use the stack and cannot be responded to; it can be activated whenever the controller has priority (including while a spell or ability is on the stack, during combat, and on any player's turn) and as part of paying costs. It requires the land to be **untapped**. Lands are not subject to summoning sickness; however, if the land is animated into a creature and has summoning sickness, the `{T}` cost cannot be paid.
   - It produces one black mana. The mana empties from the pool at the end of the current step/phase per the mana rules.
   - Because the land enters tapped, it cannot be tapped for mana until it is untapped (normally its controller's next untap step, or by an untap effect). If it enters untapped due to a replacement, it can be tapped immediately in the same main phase after the land drop.
   - The existing `getTapAbilityMana` handles `{T}: Add {B}`, but it is only used by the human land-tap UI in some paths; the bot's mana logic must also use it.

5. **No other abilities.** It is not a basic land; no land types.

### Human and bot requirements

- **Human seat.**
  - The land play path must apply the enters-tapped replacement and then run the ETB trigger. The current land branch of `playFromHand` sets `tapped` via `entersTappedInfo` but **never calls `parseCardEffects`**, so the ETB never fires.
  - The ETB must open a **player target** selector (the human, each bot, all players), then exile that player's graveyard through the shared graveyard batch operation. The current `getTargetingSpec`/`PendingTargetState` only supports permanent targets for instants/sorceries, so a new player-target flow is required.
  - The exile must fire leaves-graveyard events (Fang), "exiled from graveyard" triggers, and update the correct seat's graveyard (human or bot).
  - The mana ability must be available once untapped; the land enters tapped, so the UI must show it tapped and not offer `{T}` until untapped.
- **Bot seat.**
  - The bot's land play path (`tryMainAction` → `entersTappedInfo`) does not run the ETB; the bot must run it and choose a target player. Heuristic: usually the opponent with the most cards in graveyard or the one whose graveyard is most threatening (recursion, delve, threshold); sometimes the bot's own graveyard if it wants to shrink it (rare). In a two-player game, choose the human unless self-exile is strategically better.
  - The bot must update the human's graveyard (or its own) and fire the human's Fang and other triggers. This requires the shared event bus.
  - The bot's mana logic must include Bojuka Bog's `{T}` ability once untapped (the bot's `getBotLandManaColors` already parses `{T}: Add {X}`).
  - The bot must handle the enters-tapped state from any entry, not only land drop.
- **Hidden information.** Graveyard contents are public; the target choice is public; no hidden-information issue.

### Edge cases

- Enters tapped via land drop and via put-onto-battlefield/reanimation/blink.
- An "enters untapped" replacement overrides the tapped entry; apply replacement order correctly.
- ETB target can be the controller.
- Target player has an empty graveyard: no cards exiled; the trigger still resolves.
- Target player's graveyard contains cards owned by another player: all are exiled.
- Target player leaves the game before resolution: fizzle.
- Bojuka Bog is destroyed/exiled in response: the graveyard is still exiled.
- The trigger is copied: each copy resolves; the second may exile nothing.
- A card in the graveyard has a replacement effect on exile: apply it.
- An effect prevents exiling: no cards move.
- Exiling the graveyard is one event for "one or more cards leave your graveyard" triggers; per-card "whenever a card is exiled" triggers see each card.
- If the target graveyard contains Fang and the controller of Fang is the target player, Fang triggers once (if Fang is on the battlefield under that player's control).
- If the target graveyard is empty, no leaves-graveyard event fires.
- Land bounced and replayed: enters tapped and triggers again.
- A copy of Bojuka Bog has the same abilities and enters tapped (copy effects copy the replacement ability).
- If the land is animated and has summoning sickness, the mana ability cannot be activated.
- If the land is untapped by an effect in the same turn it entered, it can tap for mana immediately.
- If the ETB trigger is countered, no exile, but the land is still on the battlefield.
- If an effect says "players can't exile cards from graveyards", nothing is exiled.
- If the graveyard has cards that are also "cards with madness" etc., they are still exiled; madness only applies when discarded to exile? Madness exiles on discard, not here.
- If the target player's graveyard has a card with "when this card is exiled from your graveyard, ..." trigger, it fires.
- If the land enters under an opponent's control (e.g., "put it onto the battlefield under target player's control"), that player controls the ETB and chooses the target.

### Primitives needed

- **P01 (MISSING)** — a real enters-the-battlefield event on the land-entry path; the current land branch skips all ETB processing.
- **P02 (PARTIAL)** — triggered ability engine for the land ETB and its player target.
- **P06 (PARTIAL)** — general replacement-effect queue for entering tapped; `entersTappedInfo` is a regex used only in limited paths.
- **P09 (MISSING)** — batch exile of an entire player's graveyard as one event, with per-card and batch trigger distinctions.
- **P10 (MISSING)** — player targeting ("target player"), including self, opponents and left-game legality.
- **P18 (PARTIAL)** — graveyard/zone moves must emit events; the current code uses direct array updates.
- **P21 (EXISTS)** — `{T}: Add {B}` is parsed by `getTapAbilityMana`; the bot's land mana parser also handles it.
- **P15 (MISSING)** — parser that separates the static entering-tapped line, the ETB trigger and the mana ability.
- **P16 (MISSING)** — bot target choice and shared event pipeline.
- **P23 (EXISTS)** — `entersTappedInfo` detects the tapped entry, but must be integrated with the general replacement queue.

---

## 8. Director Nick Fury

- **Row:** 768
- **scryfall_id:** `9a19d4ec-399a-4371-acc3-0956dd4dcb84`
- **Name:** Director Nick Fury
- **Mana cost:** `{U}{R}{W}` (MV 3)
- **Type line:** Legendary Creature — Human Spy Hero
- **Colors / identity:** `R,U,W` / `R,U,W`; P/T **2/4**; keywords: none; mythic, set `MSC`.
- **Oracle text (verbatim):**

```text
Hero spells you cast cost {1} less to cast.
Whenever you attack, look at the top four cards of your library. You may reveal a Hero card from among them and put that card into your hand. Put the rest on the bottom of your library in a random order.
```

### Required behavior

1. **Casting and body.**
   - `{U}{R}{W}`, MV 3, legendary creature 2/4, white/blue/red. Cast at sorcery speed. Commander-legal. It has no keyword abilities; it has a static cost-reduction ability and an attack trigger.

2. **Static ability: "Hero spells you cast cost {1} less to cast."**
   - This is a **static cost-modification ability** that functions while the spell is being cast. It applies only to **spells cast by the controller of Director Nick Fury** at the time of casting. It does not apply to spells cast by other players, even if those spells are Hero spells, and it does not apply to activated or triggered abilities.
   - **"Hero spells":** spells whose card has the **Hero subtype** (or the local catalog's Hero type). In this catalog, Hero appears in creature type lines such as `Legendary Creature — Human Spy Hero` and also in noncreature type lines such as `Hero Artifact — Equipment`; the predicate must inspect the type line for the word `Hero` as a subtype/type and apply to **any** spell with it, not only creatures. Some catalog rows have a bare `Hero` type line and no mana cost; they are not normally cast, but the predicate should be data-driven. Use a shared subtype predicate (P24), not a hard-coded list.
   - **Effect:** reduce the spell's cost by **one generic mana**. Colored mana cannot be reduced. Concretely:
     - `{2}{U}` → `{1}{U}` (reduced).
     - `{U}{R}` → `{U}{R}` (no generic; no reduction).
     - `{1}{W}` → `{W}`.
     - `{X}{W}` with X chosen as 3 → pay `{2}{W}`; with X=0 → no reduction.
     - `{0}` or an empty cost → no reduction.
   - **Order of modifications:** start with the base/alternative cost; apply **increases** first (commander tax, "spells cost {1} more", etc.); then apply **reductions** (this ability); then add additional costs. The reduction floors at zero and never removes colored mana. Multiple reductions stack; if there are multiple Nick Furys (e.g., nonlegendary copies or a "legend rule doesn't apply" state), each reduces by 1.
   - It applies to spells cast from **any zone**: hand, command zone (commander tax applied first, then this reduction), graveyard (flashback/escape), exile (cast from exile), library (cast from library), etc. It applies to the controller's own spells only.
   - It is **not optional**: the controller cannot choose to pay the unreduced cost. It applies while Nick Fury is on the battlefield; if Nick Fury leaves before the spell is cast, no reduction; if it enters after the spell is on the stack, no retroactive change.
   - The current `hasGreatestPowerCostReduction`/`applyGreatestPowerCostReduction` handles a different wording and is not reusable; a general cost-modifier list is required (P11).

3. **Triggered ability: "Whenever you attack, look at the top four cards of your library. You may reveal a Hero card from among them and put that card into your hand. Put the rest on the bottom of your library in a random order."**
   - **Trigger event:** "Whenever you attack" triggers **once per combat** when the controller declares one or more attackers during their declare attackers step. It is not "whenever a creature you control attacks" (which would trigger per attacker). It triggers even if Director Nick Fury is **not** among the attackers, as long as it is on the battlefield and its controller attacks with at least one creature. If no creatures attack, no trigger. Extra combat steps produce an additional trigger for each combat. If there are multiple copies of Director Nick Fury (nonlegendary copies), each triggers.
   - The trigger triggers at the declare attackers event and is put on the stack. If the source leaves before the trigger can be put on the stack, the normal trigger rules apply; once on the stack, it resolves independently of the source. If Director Nick Fury is removed in response, the look/choice still resolves.
   - **Effect, step 1 — look:** "look at the top four cards of your library." This is a **private look**, not a reveal. If fewer than four cards remain, look at all of them. The controller sees their own top cards; opponents do not.
   - **Effect, step 2 — may reveal a Hero card:** among the looked-at cards, the controller may choose **at most one** card with the Hero subtype, **reveal it** (public), and put it into their hand. If multiple Hero cards are among the four, choose one; the others remain part of "the rest". If there is no Hero card, choose none. The choice is optional; the controller may decline even if a Hero card is present.
   - **Effect, step 3 — rest to bottom random:** put every looked-at card not put into hand (the other Hero cards and all non-Hero cards) on the **bottom of the library in a random order**. This is not a full-library shuffle; only those cards are randomized and placed on the bottom, preserving the relative order of the rest of the library. If the controller takes no card, all looked-at cards go to the bottom in random order. If the library had fewer than four, put all looked-at cards except the chosen Hero on the bottom.
   - **Hero card predicate:** the same as the cost-reduction predicate: a card with the Hero subtype/type, evaluated on the front face for modal double-faced cards. A card with Hero only on its back face is not a Hero card in the library. A card with Hero in its type line (including noncreature Hero artifacts) qualifies.
   - The chosen Hero card is revealed, so opponents learn it; the rest stay hidden.
   - If an effect replaces the look/reveal/put-into-hand, apply it. If the library is empty, look at nothing and put nothing on the bottom.
   - If the trigger is copied, each copy looks at the top four of the **current** library (after the previous copy's changes), chooses a Hero, and puts the rest on the bottom; the order of resolution matters. Multiple Nick Fury triggers in one combat resolve one at a time.
   - The bottom placement is a hidden-information operation; the random order must be generated with the shared RNG and must not reveal the cards to the opponent.

4. **No other abilities.** No ETB, no other triggers, no activated ability.

### Human and bot requirements

- **Human seat.**
  - Apply the cost reduction in every casting path: `canPlayCardNow`, `playFromHand`, `playFromCommandZone`/commander cast, and any future cast-from-graveyard/exile path. The reduction must apply only to Hero spells the human casts and only while Director Nick Fury is on the battlefield. Show the reduced cost in the UI. The current code only reduces the "greatest power" wording; replace it with a general reducer list.
  - After the human declares attackers, put the attack trigger on the stack and, on resolution, open a private top-four look modal: show the four cards to the controller only; allow selecting zero or one Hero card; reveal the chosen card to the table and put it into hand; randomize the rest to the bottom. If the human declines, put all four on the bottom random.
  - The look must be private; the reveal is public; the bottom order is hidden.
  - Multiple triggers and extra combats must each open the flow.
- **Bot seat.**
  - The bot must apply the reduction when casting Hero spells (the current bot catalog has no Hero cards, but the engine must be general). The bot's `payMana`/`castOptions` use `parseManaCostDetailed`; add the reduction before payment, with the same order of increases then reductions.
  - The bot must trigger the ability once per combat when it declares attackers, look at its top four, choose a Hero card with a deterministic heuristic (take the best Hero card; if none, take none), reveal it, and randomize the rest to the bottom. The current `runCombat` has no trigger hook.
  - The bot must not see the human's library and must not leak its own look to the human.
  - The bot must use the shared bottom-randomization and hidden-information helpers.
- **Hidden information.** The look is private; the chosen Hero is revealed; the rest are hidden and randomized to the bottom.

### Edge cases

- Hero spell with only colored mana: no reduction.
- Hero spell with `{X}`: reduction applies to the generic total after X is chosen.
- Hero spell with commander tax: increase first, then reduce.
- Non-Hero spell: no reduction.
- Another player casts a Hero spell while you control Nick Fury: no reduction (you didn't cast it).
- Nick Fury leaves before the spell is cast: no reduction.
- Multiple reductions: stack, floor at zero, never reduce colored mana.
- Attack with zero creatures: no trigger.
- Attack with Nick Fury not among the attackers: trigger still happens.
- Multiple attackers: one trigger.
- Extra combat step: one trigger per combat.
- Multiple Nick Fury copies: each triggers; each looks at the current top four.
- Library 0-3: look at all; choose at most one Hero; rest to bottom.
- No Hero among the looked-at cards: take none; all to bottom random.
- Multiple Hero cards: choose one; others to bottom.
- Decline to take a Hero: all to bottom random.
- Trigger copied: multiple looks, current library each time.
- Nick Fury destroyed in response to the attack trigger: the trigger still resolves.
- Bottom randomization must not shuffle the rest of the library.
- A Hero card that is also a land or artifact: the subtype predicate counts it; apply the rule as written.
- Modal double-faced cards: front face determines Hero status in the library.
- The look and the bottom placement are not draws; draw-replacement effects do not apply, but effects that trigger on "put into hand" may apply.
- If the library has exactly four and one is taken, three go to the bottom; if fewer, all but the taken card.
- If an effect says the controller can't put cards into their hand, the chosen Hero cannot be put into hand; define do-as-much-as-possible (the rest still go to the bottom).
- If the player has "you may look at the top card of your library any time", it does not change the trigger.

### Primitives needed

- **P11 (PARTIAL)** — general cost modification with subtype filters, "you cast", X, increases-before-reductions, multiple reducers. The existing greatest-power reducer is not reusable.
- **P02 (PARTIAL)** — attack-declaration trigger ("whenever you attack") once per combat, including extra combats and multiple sources; the `trigger-stack.ts` helper is not wired.
- **P08 (PARTIAL)** — private "look at top N", choose one, reveal, put into hand, put the rest on the bottom in a random order; no current UI or resolver supports this.
- **P20 (MISSING)** — hidden-information look/reveal/bottom-random UI for the human and a deterministic equivalent for the bot.
- **P24 (PARTIAL)** — reusable Hero subtype predicate; the current inline type checks are insufficient and would miss noncreature Hero cards.
- **P04 (PARTIAL)** — shared card-type/subtype characteristics for the library and the stack.
- **P19 (PARTIAL)** — shared RNG for the bottom random order and deterministic tests.
- **P15 (MISSING)** — parser that recognizes a static cost-reduction ability and a separate attack trigger, and does not treat the look/reveal text as a draw or ETB.
- **P16 (MISSING)** — bot cost reduction, attack trigger and look/choice parity.


---

## 9. Ranger en-Vec

- **Row:** 769
- **scryfall_id:** `4a89e82c-7206-4d74-95c6-ad3627e5a9ce`
- **Name:** Ranger en-Vec
- **Mana cost:** `{1}{G}{W}` (MV 3)
- **Type line:** Creature — Human Soldier Archer Ranger
- **Colors / identity:** `G,W` / `G,W`; P/T **2/2**; keywords field: `First strike,Regenerate`; uncommon, set `TMP`.
- **Oracle text (verbatim):**

```text
First strike
{G}: Regenerate this creature.
```

### Required behavior

1. **Casting and body.**
   - `{1}{G}{W}`, MV 3, 2/2, green and white. Cast at sorcery speed. It has two rules-bearing parts: the static keyword **first strike** and the activated ability **`{G}: Regenerate this creature`**. The `keywords` field also lists "Regenerate", but that is not a keyword ability; it is the activated ability's effect and must not be treated as a combat keyword.

2. **First strike (static keyword).**
   - First strike is a **static combat ability**. The combat damage step is split into a **first-strike damage step** and a **regular damage step** whenever at least one attacking or blocking creature has first strike or double strike.
   - In the first-strike damage step, creatures with first strike (and double strike) assign and deal combat damage simultaneously. A creature dealt lethal damage in the first-strike step is destroyed by state-based actions **before** the regular damage step, so it does not deal damage in the regular step (unless it has double strike and survived, which it cannot if destroyed).
   - In the regular damage step, creatures without first strike and creatures with double strike assign and deal combat damage simultaneously. Creatures with only first strike do **not** deal damage again.
   - If only one creature has first strike, it deals damage first; if the other survives, it deals damage back in the regular step. If the first-striker deals lethal to the other, the other never deals damage.
   - Damage is marked and persists between the two steps: a creature that took nonlethal first-strike damage still has that damage marked when it deals/takes regular damage. Lethal damage in the regular step destroys it.
   - First strike also applies if the creature is **blocking** (it deals its damage in the first-strike step). First strike does not affect noncombat damage.
   - If the creature has first strike and **trample** (granted later), excess damage in the first-strike step tramples to the player/planeswalker/battle. If it has first strike and **deathtouch** (granted later), 1 damage is lethal in the first-strike step.
   - If the creature gains or loses first strike during combat: it deals first-strike damage if it has first strike when the first-strike damage step begins; it deals regular damage if it has no first strike (or has double strike) when the regular damage step begins. The engine must evaluate the keyword at the start of each damage step.
   - The keyword is detected from the printed keyword field and/or Oracle text; the current `cardHasKeyword` handles this card because "First strike" is at the start of the Oracle text / in the keywords field. It must be part of the shared effective-keyword set (not a separate ad-hoc check), because it can be granted/removed.

3. **Activated ability: "{G}: Regenerate this creature."**
   - It is an **activated ability** with mana cost `{G}`, **no tap cost**, no other cost. It is not a mana ability and it uses the stack. It can be activated at **instant speed** whenever the controller has priority, including during combat, on an opponent's turn, and multiple times per turn. It is not restricted to sorcery timing.
   - **Regeneration is a replacement effect created by the resolution of the ability.** Each activation that resolves creates one **regeneration shield** (a one-shot replacement effect) for this creature, lasting until end of turn or until used.
   - The exact replacement: "The next time this creature would be destroyed this turn, instead tap it, remove it from combat, and remove all damage marked on it." When applied:
     - The creature is **not destroyed**; it stays on the battlefield.
     - It becomes **tapped** (if it was untapped).
     - It is **removed from combat** (it stops being an attacker/blocker; if it was attacking, it is no longer attacking; if it was blocking, it is no longer blocking; it will not deal or receive combat damage later in this combat, and combat damage it already dealt stays).
     - **All damage marked on it is removed** (including damage from the first-strike step).
     - One shield is consumed. Other shields remain for later destruction events.
   - Regeneration can replace:
     - destruction by **lethal damage** (combat or noncombat),
     - destruction by a **"destroy" effect** (including a destroy spell/ability),
     - destruction by **deathtouch damage** (lethal damage).
   - Regeneration **cannot** replace:
     - **sacrifice** (sacrificing is not destruction),
     - **exile**,
     - **toughness 0 or less** (that is a state-based action putting the creature into the graveyard, not destruction),
     - the **legend rule**,
     - being put into the graveyard by an effect that does not say "destroy",
     - destruction by an effect that says **"can't be regenerated"**.
   - If the creature is **indestructible**, destruction does not happen, so no shield is used; the shield remains until end of turn.
   - If the creature is already tapped, regeneration leaves it tapped (it does not untap).
   - Regeneration shields are attached to the **permanent object**. They remain if the creature changes controller. They are lost if the creature leaves the battlefield and returns (new object). They remain through phasing (phasing does not change the object) and still expire at end of turn.
   - The ability can be activated even if the creature is tapped (no tap cost). It can be activated in response to a destruction effect; the shield resolves first, then the destruction is replaced. It cannot be activated after the creature has already left the battlefield (its abilities no longer function in the graveyard).
   - If the ability is countered or the creature is destroyed in response to the activation, no shield is created.
   - If the creature is a token, regeneration works; the token stays on the battlefield (it would only cease to exist if it left the battlefield).
   - If the creature regenerates during the first-strike damage step after dealing first-strike damage, it is removed from combat and will not deal regular damage; the damage it already dealt stays marked on the other creatures.
   - If the creature regenerates as a blocker, the attacker it blocked does not become unblocked; the attacker remains blocked, and with no blockers left it deals no damage to the player unless it has trample (in which case it can deal its full damage to the player). This is a combat edge case for the engine.

4. **No other abilities.**

### Human and bot requirements

- **Human seat.**
  - Implement the two-step combat damage: in the first-strike step, only first-strike/double-strike creatures deal damage; mark damage; run state-based actions (destroy lethal creatures, applying regeneration); then the regular step for the rest. The current combat is one `defendAgainst` call with a single damage event and no first strike.
  - Implement regeneration activation UI: pay `{G}`, create a shield, display the shield count, and consume it automatically when a destruction event would occur. The shield must intercept both combat lethal damage and "destroy" effects (`handleTargetOwnPermanent`, `handleTargetOpponentPermanent`, spells).
  - Damage marking: the current model has one scalar `counters` and no marked damage; add marked damage per permanent (P17).
  - When a regenerating creature is removed from combat, update `attackingUids`/blocker state and any "attacking/blocking" triggers.
  - Regeneration must not save from sacrifice, exile, toughness ≤0, or "can't be regenerated".
- **Bot seat.**
  - The bot's combat (`defendAgainst`, `runCombat`) must implement first strike: a first-striking attacker kills a blocker before the blocker deals damage; a first-striking blocker deals damage before the attacker. The current heuristic has no damage steps.
  - The bot must decide when to hold `{G}` and activate regeneration (for example before combat damage if it would die, or in response to a destroy effect). It must track shields and consume them.
  - The bot must use the shared marked-damage and destruction pipeline; the current `botPower`/`botToughness` base + counters and `sendFromBattlefield` do not model damage.
  - The bot's `hasKeyword` already sees "First strike" via the keyword field, but the keyword must be evaluated in the combat engine.
- **Shared.** Both seats must use the same combat steps and the same destruction/regeneration replacement queue.

### Edge cases

- First strike vs first strike: both deal simultaneously in the first step; survivors (if any) deal in the regular step (but a first-strike-only creature does not deal again).
- First strike vs double strike: the double striker deals in both steps; the first-striker only in the first.
- First strike vs no first strike: first-striker deals first; if lethal, the other never deals damage.
- First strike damage marked persists into the regular step; a surviving creature still has the damage.
- First strike + trample: excess in the first step.
- First strike + deathtouch: lethal in the first step.
- Regenerate with no shield: the creature dies.
- Activate regeneration in response to a destroy effect: the shield resolves first and replaces the destruction.
- Activate regeneration after the creature is already in the graveyard: impossible; the ability no longer functions.
- Multiple shields: each destruction event consumes one; unused shields remain until end of turn.
- Regeneration vs -X/-X or toughness 0: does not save (state-based, not destruction).
- Regeneration vs sacrifice: does not save.
- Regeneration vs exile: does not save.
- Regeneration vs "can't be regenerated": does not save.
- Regeneration vs indestructible: no destruction, no shield consumed.
- Regenerate a tapped creature: stays tapped, removed from combat, damage removed.
- Regenerate an attacker before first-strike damage: removed from combat, deals no damage.
- Regenerate an attacker after first-strike damage: damage already dealt stays; it deals no regular damage.
- Regenerate a blocker: removed from combat; the attacker stays blocked; if the attacker has trample, it can deal to the player, otherwise no damage to the player.
- Shields expire at end of turn even if unused; they do not carry over.
- Control change: shields remain with the permanent.
- Blink: new object, no shields.
- Phasing: shields remain and expire at end of turn.
- If the creature is a commander, regeneration works; commander damage already dealt is not undone (damage marked is removed, but life loss already happened).
- If the creature is destroyed by a spell that says "destroy ... it can't be regenerated": no shield applies.
- If an effect would exile instead of destroy: regeneration does not apply (not destruction).
- If lethal damage is prevented (protection/damage prevention), no destruction, no shield consumed.
- If the creature is a token, regeneration works and the token stays.
- If the creature has first strike and is blocked by a creature with deathtouch, the first-strike damage may kill the blocker first; if not, the deathtouch damage in the regular step can kill the Ranger, which can regenerate (lethal damage).
- If the creature has first strike and blocks a creature with first strike, both deal in the first step.
- If the creature gains first strike after the first-strike step began, it doesn't deal in that step; evaluate at the start of each step.
- If the creature loses first strike before the regular step, it deals in the regular step (it still has its regular damage; first strike does not remove it).
- If an effect gives the creature double strike, it deals in both steps; first strike is redundant.
- If the creature has first strike and is unblocked, it deals to the player/planeswalker/battle in the first step.

### Primitives needed

- **P07 (MISSING)** — full combat engine with two damage steps, first strike/double strike, marked damage, state-based destruction, regeneration and blocker-removal edge cases. The current `defendAgainst` is a heuristic.
- **P06 (PARTIAL)** — regeneration as a one-shot replacement effect, with shields and end-of-turn expiry; no general replacement queue exists.
- **P05 (PARTIAL)** — activated ability with a mana cost and no tap, instant timing, stack and multiple activations.
- **P17 (MISSING)** — marked damage, lethal-damage helpers and the interaction with counters (the current scalar cannot represent damage).
- **P04 (MISSING)** — shared effective-keyword set for first strike (granted/removed), used by both seats.
- **P18 (PARTIAL)** — destruction/sacrifice distinctions; the current `sendFromBattlefield`/`moveCard` paths do not distinguish destroy from sacrifice/exile/toughness 0.
- **P15 (MISSING)** — parser that recognizes the static keyword and the activated regeneration ability, and does not treat "Regenerate" in the keywords field as a combat keyword.
- **P16 (MISSING)** — bot first-strike combat and regeneration decisions.

---

## 10. Charging Badger

- **Row:** 770
- **scryfall_id:** `5d88ad54-43fc-45e0-8e00-db6be0c021ea`
- **Name:** Charging Badger
- **Mana cost:** `{G}` (MV 1)
- **Type line:** Creature — Badger
- **Colors / identity:** `G` / `G`; P/T **1/1**; keywords: `Trample`; common, set `BNG`.
- **Oracle text (verbatim):**

```text
Trample
```

### Required behavior

1. **Casting and body.**
   - `{G}`, MV 1, 1/1 green Badger. Cast at sorcery speed. It has exactly one rules-bearing ability: the static keyword **trample**. No ETB, no activated ability, no other text.

2. **Trample (static keyword).**
   - Trample affects **combat damage assignment** when the creature is **attacking**. It does nothing while the creature is blocking or not in combat.
   - **Unblocked:** all its combat damage is dealt to the player, planeswalker or battle it is attacking; trample has no additional effect.
   - **Blocked:** the attacking creature assigns combat damage to its blockers in a chosen order. It must assign at least **lethal damage** to each blocker in order before assigning damage to the next blocker or to the player/planeswalker/battle. With trample, once every blocker has been assigned lethal damage, any **excess** damage may be assigned to the player, planeswalker or battle the creature is attacking.
   - **Lethal damage** for assignment is damage equal to the blocker's toughness minus damage already marked on it. A blocker with 0 toughness or already-lethal marked damage needs 0 additional lethal; with deathtouch (if granted later), 1 damage is lethal regardless of toughness. Indestructible does **not** change the lethal threshold for assignment (you must still assign lethal before trampling), but the creature will not be destroyed by it.
   - **Multiple blockers:** the attacker chooses a damage assignment order for the blockers (the order is chosen as damage is assigned; the defending player does not choose). It assigns lethal to the first, then lethal to the next, and so on; any remaining damage after all blockers is trample damage to the player/planeswalker/battle. It may assign more than lethal to a blocker (overkill), but that reduces the trample damage; the optimal choice is exactly lethal.
   - **Blocked but all blockers removed before damage:** if the attacking creature is still blocked but all of its blockers have left combat before the combat damage step (destroyed, exiled, regenerated out, etc.), it assigns **no damage to the player** unless it has trample; with trample, it may assign its **full power** to the player/planeswalker/battle (there are no blockers requiring lethal). This is a key trample rule that the engine must implement.
   - **Planeswalker/battle:** if the creature is attacking a planeswalker or battle, excess trample damage goes to that permanent, not to the player (the controller chose the attack target at declaration). If the attacked permanent has left, the damage routing follows the combat rules for a removed attack target (typically no damage to the player; verify with the rules for the specific case).
   - **Prevention/protection:** damage assignment still requires assigning what would be lethal to each blocker in order; if the damage would be prevented (protection, "prevent all damage"), it is still assigned and then prevented. Excess may still trample after the required assignment. The exact interaction with protection must be verified against the comprehensive rules; the engine should implement "assign lethal, then excess" with prevention applied after assignment.
   - **First strike / double strike (if granted later):** a first-striking trampler tramples in the first-strike damage step; a double-striking trampler tramples in both steps. The engine must apply trample in each damage step in which the creature deals damage.
   - **Deathtouch (if granted later):** 1 damage is lethal, so the trampler can assign 1 to each blocker and trample the rest.
   - **Lifelink (if granted later):** all damage dealt (to blockers and to the player/planeswalker/battle) causes life gain.
   - **Power 0:** no damage is dealt; trample is irrelevant.
   - **Noncombat damage:** trample does not apply.
   - **Damage assignment is chosen by the attacker:** the human must be able to choose the blocker order and the damage amounts (or the engine can auto-assign lethal then excess for a simplified UI, but for 100% rules support the choice must exist). The bot must choose optimally/deterministically.
3. **No other abilities.**

### Human and bot requirements

- **Human seat.**
  - Implement trample in the combat damage engine: blocker order, lethal assignment, excess to the player/planeswalker/battle, and the "blocked but all blockers gone" case. The current `dealCombatDamage`/`defendAgainst` has no trample and no damage assignment.
  - If the human controls Charging Badger and it is pumped (counters, bonuses), the trample damage must reflect its effective power, not its base 1.
  - The combat UI should let the human order blockers and confirm damage assignment, or auto-assign lethal then excess when there is only one reasonable choice.
  - Trample damage must be treated as combat damage for lifelink, commander damage, prevention and "whenever deals combat damage" triggers.
- **Bot seat.**
  - The bot's combat must implement trample: when attacking into a blocker, the bot assigns lethal and tramples the excess; when deciding whether to attack, it should value trample (e.g., attacking a 1/1 blocker with a 3/3 trampler deals 2 to the player).
  - The bot must handle the "blocked but all blockers removed" case and the planeswalker/battle routing.
  - The bot's `botPower` must use effective power (base + counters + continuous bonuses), and `hasKeyword` must use the effective keyword set.
  - The bot must make deterministic damage-assignment choices for tests.
- **Shared.** Both seats must use the same combat damage assignment engine and the same effective characteristics.

### Edge cases

- Unblocked: all damage to the player/planeswalker/battle; trample has no extra effect.
- Blocked by a smaller creature: assign lethal, excess to the player.
- Blocked by a larger creature: no excess; all damage to the blocker (up to its toughness; overkill possible but no trample).
- Multiple blockers: assign lethal in order, then excess to the player.
- Blocked but all blockers removed before damage: full power to the player (trample only).
- Blocker with indestructible: must assign lethal (toughness) before excess; the blocker survives.
- Blocker with protection/prevention: assign lethal, then excess; prevention applies to the blocker's damage; verify the protection interaction.
- Blocker with deathtouch: the trampler may die; damage assignment still happens simultaneously.
- Blocker with first strike: the trampler may take damage first; if it survives, it tramples in the regular step.
- First strike granted to the trampler: excess in the first-strike step.
- Double strike granted: excess in both steps.
- Deathtouch granted: 1 damage lethal per blocker, rest tramples.
- Lifelink granted: life gain from all damage.
- Planeswalker: excess goes to the planeswalker, not the player.
- Battle: excess goes to the battle.
- Attacked permanent leaves before damage: routing per combat rules; verify.
- Power 0: no damage.
- Damage prevention (e.g., "prevent all combat damage"): no damage; trample assignment still follows the rules.
- The attacker's power changes after blockers are declared but before damage: use the power at damage assignment/dealing.
- The blocker's toughness changes after blockers are declared: use the toughness at damage assignment; if it has marked damage, lethal is reduced.
- A blocker with 0 toughness: assign 0 lethal to it; excess can trample.
- Multiple attackers/blockers in the same combat: each attacker's trample is independent.
- If the attacker is blocked by a creature that can block multiple attackers, no special trample change.
- If the attacker has trample and is blocked by a creature with "assign damage as though it weren't blocked" effects, follow those effects.
- If the attacker is a token, trample works.
- If the attacker is a commander, trample damage to a player counts as commander damage.
- If the attacker's combat damage is replaced (e.g., "if this creature would deal combat damage, ..."), apply the replacement; trample assignment is based on the damage actually to be dealt.
- If the attacker has "can't be blocked" and is unblocked, trample is irrelevant.
- If the attacker is blocked by a creature with shroud/hexproof, irrelevant (blocking is not targeting).
- If the attacker is blocked by a creature with "prevent all damage that would be dealt to it", the trample assignment still requires lethal; excess tramples.

### Primitives needed

- **P07 (MISSING)** — combat damage assignment engine with trample, blocker order, lethal thresholds, excess routing, the all-blockers-gone case and planeswalker/battle targets. The current `defendAgainst`/`dealCombatDamage` implements none of this.
- **P17 (MISSING)** — marked damage and effective power for lethal/trample calculations; the scalar `counters` is insufficient.
- **P04 (MISSING)** — shared effective characteristics (power, keywords) for trample and for pumped attackers.
- **P15 (MISSING)** — parser that recognizes the trample keyword and does not treat it as a no-op.
- **P16 (MISSING)** — bot trample decisions and deterministic damage assignment.
- **P19 (PARTIAL)** — deterministic choices for tests (shared RNG/ordering helpers).

---

## Cross-slice implementation order

The cards in this slice depend on the same small set of shared primitives. A practical order that
unblocks all ten cards without duplicating per-card logic:

1. **P01 + P02 — zone-change events and triggered abilities.** Needed by Fang, Ecologist's
   Terrarium, Bojuka Bog and Director Nick Fury. Build a single event bus with pre-event snapshots
   (for "one or more cards" batching), trigger registration, APNAP ordering, optional triggers,
   once-per-turn ledgers and source-left independence. Wire both seats to it.
2. **P04 + P03 — effective characteristics and continuous effects.** Needed by Grixis Grimblade,
   Fleshgrafter, Director Nick Fury, Ranger en-Vec and Charging Badger. Build one resolver for
   power/toughness, keywords, colors and types, with duration-bound effects (until end of turn) and
   conditional static abilities. Replace `getEffectiveCreaturePower`, `botPower`, `botToughness` and
   `hasKeyword`.
3. **P07 + P17 — combat and damage.** Needed by Grixis Grimblade (deathtouch), Ranger en-Vec (first
   strike + regeneration), Charging Badger (trample) and every attack trigger. Build damage
   assignment, two damage steps, marked damage, state-based destruction, trample and regeneration
   replacement.
4. **P05 — general activated abilities.** Needed by Fleshgrafter (discard cost) and Ecologist's
   Terrarium (mana + tap + sacrifice, sorcery timing), and by Ranger en-Vec (regeneration). Replace
   the card-specific activation modules with a cost model.
5. **P08 + P20 — library operations and hidden information.** Needed by Ecologist's Terrarium,
   Elven Farsight, Director Nick Fury and Push Your Luck. Support optional search/fail-to-find,
   exact-count scry (no graveyard), look-at-top-N, optional reveal, choose-one and random bottom.
6. **P09 + P10 — graveyard batches and player targets.** Needed by Bojuka Bog and Fang. Exile a
   player's whole graveyard as one event; target any player.
7. **P11 — cost modification.** Needed by Director Nick Fury. General reducers/increases with
   subtype filters, "you cast" and X, applied after increases.
8. **P12 + P13 + P14 — tokens, meld and Attractions.** Needed by Push Your Luck (Teddy Bear,
   Attraction deck/Visit/Prize) and Fang (meld with Vanille into Ragnarok). These are the most
   specialized; build them behind the shared event/trigger/continuous-effect layers.
9. **P16 — bot parity.** For each primitive, the bot must call the same resolver, not a heuristic.
   The bot still needs deterministic choices for the reveal loop, scry, look-at-four, regeneration,
   trample assignment and target selection.

## Suggested behavioral test matrix

| Card | Minimum tests |
| --- | --- |
| Fang, Fearless l'Cie | one trigger per simultaneous graveyard exit; once-per-turn (countered trigger still consumes); opponent-turn trigger; blink resets the ledger; control change changes "your graveyard"; meld into Ragnarok (exile both, new 7/6 object, no counters); draw/life replacement independence. |
| Push Your Luck | open an Attraction; Visit roll matches lights; stop immediately (total 0); total exactly 7 (token + prize); total >7 (no token/prize, shuffle); empty library; Prize with 0/1/multiple Teddy Bears; source destroyed in response (open still); Attraction deck empty; token is Teddy Bear, not Friendly Teddy; missing-period parsing. |
| Grixis Grimblade | buff off with only itself; buff on with another multicolored permanent of each type; face-down/Devoid don't count; phasing/control change; effective 3/2; deathtouch kills a 10/10 with 1 damage; deathtouch off when condition false (human and bot); hybrid payment U/B and R/B. |
| Fleshgrafter | no artifact in hand (illegal); discard artifact creature/land/equipment; +2/+2; two activations +4/+4; source destroyed in response (no bonus); end-of-turn expiry; blink; control change; madness discard. |
| Ecologist's Terrarium | ETB on cast and on blink/reanimate; decline (no shuffle); fail-to-find (shuffle); basic-only restriction; reveal + hand; activated ability pays 2/tap/sacrifice; sorcery-only timing; any-creature target; target leaves (fizzle, artifact already sacrificed); target itself animated (fizzle); ward/protection. |
| Elven Farsight | scry 3 exact count and no graveyard; reveal creature → draw; reveal noncreature → no draw; decline → no draw; library 0/1/2; MDFC front face; replacement on draw; copied spell; no unconditional draw. |
| Bojuka Bog | enters tapped via land drop and via put-onto-battlefield; ETB targets self/opponent; empty graveyard; mass exile one event (Fang once); per-card exile triggers; Bog destroyed in response; target left game; mana ability after untap; animated + summoning sickness; replay. |
| Director Nick Fury | reduction on Hero creature/artifact; no reduction on colored-only or non-Hero; X spell; commander tax order; other player casting; attack trigger once per combat, not per attacker; no attackers; Nick Fury not attacking; extra combat; multiple copies; look 0-4; no Hero; multiple Hero; decline; rest to bottom random without shuffling the rest; reveal public, others hidden. |
| Ranger en-Vec | first-strike step vs no first strike; first strike vs first strike; damage persists; lethal kills before regular damage; regeneration shield creation; regenerate vs destroy; vs sacrifice/exile/toughness 0/can't-regenerate; multiple shields; regenerate attacker/blocker removed from combat; shields expire; control change/blink/phasing; human and bot. |
| Charging Badger | unblocked; blocked by smaller/larger; multiple blockers order; blocked but all blockers gone (full power to player); indestructible blocker; protection/prevention; deathtouch/first strike/lifelink granted; planeswalker/battle routing; power changes; 0 power; commander damage. |

## Notes on coverage ledger

This audit leaves all ten rows at their current status (`pending`). No `coverage.csv` entry was
changed and no application code was edited. The README's promotion rule applies: a row becomes
`audited` once this documentation is recorded, `implemented` only when all abilities are present and
behavioral tests pass, and `verified` only after independent review of both seats.

