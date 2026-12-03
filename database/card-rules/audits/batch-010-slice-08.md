# Batch 10, slice 8 — rules audit (data rows 971–980)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 971–980 excluding the
  header (batch 10, slice 8).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, keywords,
  P/T, loyalty, rarity and printing were read from that table by `scryfall_id`. Every
  `scryfall_id` below is reproduced verbatim from the CSV/catalog row.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.
- Scryfall rulings were consulted only to disambiguate wording that the local Oracle
  text leaves open; the local catalog row remains the authority for characteristics.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 971 | 10 | Soul Burn | 70515cd2-97d5-4491-a758-bc7188fdc6dc | INV, common |
| 972 | 10 | Foot Headquarters | 45e68113-3f05-4547-947d-4cb9ebfa73c7 | TMT, common |
| 973 | 10 | Círdan the Shipwright | c4f23d68-d0de-4b57-b0f9-9c0ca770c3c1 | LTC, rare |
| 974 | 10 | Soulsworn Jury | 668c4e40-0035-44e0-8401-dd17fa11ecd4 | DIS, common |
| 975 | 10 | Kasmina, Enigma Sage | 178bf300-38cf-4ab2-9e66-6fcaa112b649 | STX, mythic |
| 976 | 10 | Crow Scarer | 744ad472-6605-4703-82bd-979c91b4e64b | UNK, uncommon |
| 977 | 10 | Sharp-Eyed Rookie | 3d5d4788-a970-4e09-89a1-740eca9331d9 | MKM, rare |
| 978 | 10 | Guardian of Tazeem | 5b55cf5e-4499-4e3a-9748-7b1568286b5a | BFZ, rare |
| 979 | 10 | Puppet Conjurer | cc6ee904-95ca-4ec3-ad7d-ee084aa0c00f | ALA, uncommon |
| 980 | 10 | H.E.R.B.I.E., Lovable Robot | 5e2f9f4c-dbdd-4da6-b08f-1f4d3fcb1328 | MSC, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` (X is only flagged with `hasX`; its amount is never
    announced, priced, carried or paid), `getManaCostTotal`, `formatManaCost`,
    `canPayMana`, `spendMana` — a colored pool with `W/U/B/R/G/C`, hybrid solving, and
    colorless spent before colored for generic. No mana-spend *provenance* is retained
    (nothing records which colors paid a particular component, which Soul Burn needs).
  - `cardHasKeyword(card, keyword)` — a text matcher over the `keywords` column and
    standalone Oracle keyword lines. It is a **detection hint, not an enforcement
    engine**: it knows a card "has flying/vigilance/defender" but does not restrict
    blockers, does not stop vigilance attacks from tapping (that is
    `doesAttackTapCard`), and knows nothing of protection or of static attack/block
    restrictions.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus a single numeric
    counter value. **Only one numeric counter field is modelled**; there is no typed
    counter store, no counter *count* distinct from total P/T, and no loyalty counter
    model.
  - `entersTappedInfo` — regex "enters tapped" (plus shockland detection). It reports a
    replacement-style fact but does not itself perform zone entry.
  - `hasSummoningSickness`, `canCreatureAttack` (tapped / Defender / summoning
    sickness only; it does not consult arbitrary "can't attack" static restrictions),
    `canActivateTapAbility`, `doesAttackTapCard` (Vigilance-aware), `isInstantSpeed`,
    `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` — upkeep/end-step text matcher only; supports
    draw/life/proliferate/scry. It has **no beginning-of-combat step**, no ETB, attack,
    landfall, sacrifice, intervening-if or per-turn cast-history handling.
  - `parseCardEffects` — a text matcher producing tagged `ParsedCardEffect[]`; **not a
    resolver**. It tags `surveil`, `create_token`, `proliferate`, `draw`, `gain_life`,
    `lose_life`, `scry`, `tutor`, `damage`, `destroy_or_exile_target`,
    `counter_spell`. It is zone-, trigger-, target- and condition-blind; it does not
    handle "each player", investigate/Clue, sacrifice, "any target", or X.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**; no "any
    target" (player/planeswalker/battle), no spells, no opponent-controlled filter.
- `resources/js/lib/cardRules/`
  - `fixed-mana` (Sol Ring, Llanowar Elves, Elvish Mystic, Fyndhorn Elves only; no
    "any color", no "or" choice, no land mana abilities, no colored/artifact creature
    sources), `filtered-mana` (Talisman/Signet-style "Add {C}" plus an "or" line),
    `chosen-mana` (Arcane Signet commander-identity, Fellwar Stone, Birds of Paradise
    "add one mana of any color"; requires the exact supported wording and has no mana
    cost on the ability), `restricted-mana` (Delighted Halfling; its only restriction is
    "legendary-spell-only", **not** "spend only black and/or red on X"), `mana-activation`
    (wraps `filtered-mana`), `land-search` (Sakura-Tribe Elder / Wood Elves only),
    `battlefield-entries` (The Great Henge only), `recursion-power`, `equipment`,
    `rhonas`, `xenagos`, `bloom-tender`.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `topOfStack`, `resolveTop`, `resolveAll`. It does
    **not** model targets, intervening-if rechecks, copies, delayed triggers, replacement
    effects, or the mana-ability stack exemption; callers layer those on `StackEntry.data`.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch`, `buildTokenCard` (**Treasure and a white 1/1 Spirit Soldier
    only**), one Scry/Surveil modal.
  - Counters are **one numeric `counters` field per permanent**, reused as loyalty for
    planeswalkers and as +1/+1 for creatures. No typed counters, no loyalty-ability
    activation rules, no separate -1/-1 layer, no notion of "two +1/+1 counters" as two
    objects.
  - Combat exists (attack/block/damage/dies) but keyword enforcement is ad hoc: flying,
    first strike, reach, menace, lifelink are not centrally enforced and are not consulted
    by the combat resolver as a rules engine. There is **no second (first-strike) damage
    step**, no double strike, and no last-strike step.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simple combat model with `lifelink`
    on `IncomingAttacker`, `drawCards`, and two narrow custom events (`damage_you`,
    `remove_your_permanent`). No stack, no priority, no triggered-ability machinery, no
    token creation, no typed counters, no loyalty/planeswalker model
    (`loyalty: null`), no additional/alternative costs, no X costs, no scry/surveil, no
    protection, no voting, no per-turn cast history.

Missing across both seats (required by at least one card in this slice):

- An **X-cost pipeline**: announce X, pay X with the card's restriction, carry the
  announced X and the *color provenance* of the X payment on the spell through
  resolution and through copies. Soul Burn needs "spend only black and/or red mana on X"
  and "the amount of {B} spent on X".
- **"Any target"** selection (creature, player, planeswalker, battle) with per-type
  damage semantics, target-legality rechecks, and per-type life-gain caps.
- A **generic token factory** (arbitrary name, colors, card types, subtypes, P/T,
  keywords, and granted activated abilities): 1/1 black Bird with flying, 0/1 blue
  Homunculus artifact creature, 0/0 green-blue Fractal creature, and the Clue artifact
  with "{2}, Sacrifice this token: Draw a card."
- **Investigate** and Clue token handling, including "whenever you sacrifice a Clue".
- **Typed counters** with per-type counts (loyalty counters; +1/+1 counters as separate
  objects), counters put at entry, and dynamic P/T recomputation.
- A **planeswalker engine**: loyalty counters, one loyalty ability per planeswalker per
  turn, main-phase/empty-stack timing, damage-to-planeswalker, 0-loyalty state-based
  action, and **ability granting to other planeswalkers** (layer 6) with "this
  planeswalker" resolved per recipient.
- A **layer/continuous-effect system** with durations, timestamps, dependency, layer 4
  type-changing (Birds become Cowards), layer 6 ability granting (Kasmina), and layer 7c
  P/T modification.
- **Keyword and combat enforcement** as rules, not text: flying (block restriction),
  vigilance (attack without tapping), defender (can't attack), and **static attack/block
  restrictions** ("Cowards can't attack or block creatures you control") consulted by
  the combat declaration resolver for both seats.
- A **multi-step combat damage engine** (first strike / normal / last strike) is not
  needed by these ten cards, but the combat resolver still needs the keyword and
  restriction checks above.
- **Event-driven triggered abilities**: ETB (for any permanent, including "each player"),
  attacks, landfall, beginning of combat, and upkeep, with intervening-if checks at
  trigger time and at resolution, last-known-information (LKI) for departed objects,
  APNAP ordering, source-left-on-stack resolution, and trigger copies.
- **Activated abilities with composite costs** (tap + mana; sacrifice + mana), at instant
  timing with priority, on the stack; **targeting spells on the stack** and **countering
  a spell** (including "can't be countered").
- **Secret simultaneous voting** with hidden information, per-player vote counts,
  reveal, no abstention, turn-order resolution, and "whenever players finish voting"
  events.
- **Search/tutor** for an arbitrary card quality (color-sharing instant/sorcery), fail to
  find, exile, shuffle, and **cast without paying its mana cost during resolution**.
- **Mana abilities**: explicit "Add {W} or {B}" choice, "{T}: Add {C}", and
  "{1}, {T}: Add one mana of any color" (a mana ability that itself costs mana), all
  with summoning sickness for creature sources and correct timing/pool handling.
- A **"doesn't untap during its controller's next untap step"** effect tracked on the
  object (control-change aware) plus a first-class **tap target creature** effect.
- **Per-turn cast history** ("cast a noncreature spell this turn") and a real
  **beginning-of-combat step**.
- **Multiplayer plumbing**: "each player", opponent sets, eliminated players, turn order,
  and simultaneous per-player choices.
- **Life/damage/sacrifice/draw events** consumed by triggers without double counting.
- **Land play** and entry replacement (enters tapped) exist in part; the audit assumes
  they are generalized rather than card-specific.

---

## 1. Soul Burn

- **Name / id:** Soul Burn — `70515cd2-97d5-4491-a758-bc7188fdc6dc` (INV, common)
- **Cost / type:** `{X}{2}{B}`; Sorcery; black; mana value 3
- **Keywords:** none
- **Oracle text:**

  > Spend only black and/or red mana on X.
  > Soul Burn deals X damage to any target. You gain life equal to the damage dealt, but
  > not more than the amount of {B} spent on X, the player's life total before the damage
  > was dealt, the planeswalker's loyalty before the damage was dealt, or the creature's
  > toughness.

### Characteristics

- Black sorcery, mana value 3 (the printed `{X}` does not add to mana value). Not a
  permanent. It is cast at sorcery timing and uses the stack. After resolution it goes to
  its owner's graveyard unless something exiles it.

### What must be implemented

Cost and X:
- X is announced as part of casting. X may be **0** (the spell is still cast and still
  requires a legal target). The total cost is `{2}{B}` plus X.
- The **X component must be paid only with black and/or red mana**. The base `{2}{B}`
  is paid normally (the `{2}` may be paid with any mana, including colorless; the base
  `{B}` must be black as usual). This is a restricted-payment rule on the X component,
  not on the whole cost.
- The engine must record the **color composition of the X payment**: Soul Burn's life
  gain uses "the amount of {B} spent on X". Red mana spent on X is damage but not life.
  Black mana spent on the base `{B}` is not "spent on X" and does not count.
- X is carried on the spell object and is copied if the spell is copied; a copy's life
  gain must use the same recorded black-on-X value (the copy is not cast, so the engine
  must copy the provenance).
- Announcement must reject a payment that uses a nonblack, nonred mana for any part of
  X, including colorless `{C}` and generic mana produced by any source; the engine must
  validate the *restricted* portion, not merely the total.

Targeting ("any target"):
- Target may be a **creature, player, planeswalker, or battle**; "any target" includes
  every legal target type. The target is chosen as part of casting; if there is no legal
  target, the spell cannot be cast.
- Target legality is rechecked at resolution (protection, shroud/hexproof, "can't be
  targeted", control changes where relevant, leaving the battlefield). If the only
  target is illegal, the spell is countered by game rules and does nothing (no damage, no
  life).
- Protection from black matters: Soul Burn is a **black spell** (its color is black,
  regardless of red mana spent). A creature with protection from black cannot be
  targeted by it and cannot be dealt its damage. Protection from red is irrelevant.
  Hexproof/shroud ("can't be targeted") applies normally.

Damage:
- On resolution deal X damage to the target as a single damage event. X may be 0; the
  spell still resolves and no damage is dealt.
- Damage is subject to prevention, replacement and redirection. "Damage dealt" means
  damage actually dealt after all applicable prevention/replacement. If all damage is
  prevented, the life gain is 0.
- Damage to a player causes loss of life; damage to a planeswalker removes that many
  loyalty counters; damage to a creature is marked; damage to a battle removes that many
  defense counters. The engine must route "any target" damage through the same damage
  event used by combat and other spells.

Life gain:
- After damage, the caster gains life equal to the damage dealt, capped by **all** of:
  1. the amount of `{B}` spent on X;
  2. if the target is a player, that player's life total **before** the damage was dealt;
  3. if the target is a planeswalker, that planeswalker's loyalty **before** the damage
     was dealt;
  4. if the target is a creature, that creature's toughness (current toughness at the
     time damage is dealt).
- For a **battle** the printed wording lists no battle cap; the gain is capped by the
  damage actually dealt and by the black-on-X amount only. For a **creature**, use the
  recipient's toughness even if the damage exceeds it.
- The life gain is one event (one "you gain life" occurrence) with the computed total; it
  is not a triggered ability. It can trigger "whenever you gain life" abilities once for
  the total.
- The cap uses the target/recipient's values *before* the damage. If damage is
  redirected to a different object, the engine must compute damage actually dealt to the
  final recipient and apply the cap using the recipient's relevant characteristic; this
  must be decided explicitly by the engine rather than guessed from the printed target.
- If the caster targets themselves, the damage and the life gain both happen during the
  same resolution: life can go to 0 or below from the damage and then be restored by the
  gain before state-based actions are checked. Example: caster at 3 life, X=5, five black
  on X → takes 5 (to -2), gains min(5 damage, 3 life before, 5 black) = 3 → 1 life and
  survives the state-based check. If the gain is capped below the deficit, the caster
  loses.
- If the target player's life total before damage is 0 or negative (possible under
  "you don't lose the game" effects), the cap is that value; life gain cannot be
  negative, so the gain is 0 in that case.
- If the target is a planeswalker whose loyalty before damage is 0, it would already be
  in the graveyard; the engine should not normally reach resolution with such a target,
  but the cap is 0 if it does.
- A planeswalker with loyalty 4 hit for X=6 with 3 black on X gains 3 (caps: 6 damage,
  3 black, 4 loyalty). A creature with toughness 2 hit for X=5 with 5 black gains 2. A
  player at 3 life hit for X=5 with 2 black gains 2.

Timing and state:
- Sorcery timing: only during the caster's main phase with an empty stack, and only if
  the caster has priority. It uses the stack and can be responded to.
- If the spell is copied, each copy has the same X and the same recorded black-on-X
  value; each copy resolves separately (separate damage and separate life gain).
- If a copy is made after the original resolves, the original's recorded value is still
  the source for the copy's cap.

### Choices the seats must expose

- Human: choose target type and target (creature/player/planeswalker/battle); announce X;
  choose which black/red mana pays X and which mana pays `{2}{B}`; see the projected
  life gain before committing; the target may be the caster, an opponent, or any
  permanent.
- Bot: choose X from available black/red mana (not merely total mana), weigh the target's
  life/loyalty/toughness cap and the black-on-X cap, and treat a self-target as a
  potential "gain life before state-based actions" line. The bot must not assume "X =
  all available mana" because red-only X yields zero life.
- Neither seat may pay X with colorless or nonblack/nonred mana, and neither may compute
  life gain from total mana spent.

### Edge cases

- X=0: legal; no damage; no life.
- X paid entirely with red: damage still dealt, life gain 0.
- X paid with black and red: only the black portion caps the gain.
- Base `{B}` paid with a black source while X is red: the base black does not count for
  the cap.
- Target gains protection from black in response: spell fizzles (target illegal), no
  damage, no life; if the protection is from red only, the black spell still resolves.
- Target leaves the battlefield / is exiled / phases out / stops being a legal target in
  response: fizzle, no damage, no life.
- Damage prevented entirely: 0 life.
- Damage partially prevented: gain is based on the unprevented amount, further capped.
- Target is a creature with deathtouch? irrelevant; the spell's damage is not from a
  creature, and deathtouch does not apply to spells.
- Target is a creature with infect? only creatures deal damage with infect; this spell is
  not a creature source.
- Target is a player with a replacement effect ("prevent all damage"): 0 life.
- Target is a player at 1 life, X=10, ten black: gain 1 (life before cap).
- Target is a battle: no battle-specific cap; gain is min(unprevented damage, black on
  X).
- Target is a planeswalker with fewer loyalty than damage: gain capped by loyalty before
  damage.
- The spell is countered (e.g., by a counterspell): no damage, no life, card to
  graveyard.
- If the caster's life total is affected by the damage before the gain, the gain still
  happens in the same resolution; state-based actions are checked afterward.
- If the target is a creature with protection from black, targeting is illegal, so the
  spell cannot even be cast at it; if protection is granted only to the damage (e.g., a
  damage-prevention effect, not protection), the spell resolves but the damage is
  prevented and life gain is 0.
- If the target's toughness changes between target selection and resolution, use the
  toughness at the time damage is dealt (and LKI if it left; if it left, the target is
  illegal anyway).

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` (detects `hasX`), `canPayMana` /
  `spendMana` (colored pool), stack/target plumbing for a targeted sorcery, zone
  structures.
- **Missing:**
  - X announcement, X payment and X provenance (black-on-X) carried on the spell and on
    copies.
  - A restricted-mana payment rule that can say "only black and/or red may pay this
    component" and validates the component, not the total.
  - "Any target" (creature/player/planeswalker/battle) selection and per-type damage
    routing, with target recheck.
  - A damage-result value (damage actually dealt after prevention/replacement) returned
    to the resolution code.
  - Per-type life-gain caps and a single "gain life" event that fires triggers once.
  - LKI for the target's relevant characteristic if it left between selection and
    resolution (though an illegal target fizzles, redirection/prevention still needs
    recipient-aware caps).
  - Bot engine support for X costs, restricted payment, any-target damage, and life gain
    that happens before state-based loss checks.

---

## 2. Foot Headquarters

- **Name / id:** Foot Headquarters — `45e68113-3f05-4547-947d-4cb9ebfa73c7` (TMT, common)
- **Cost / type:** no mana cost; Land; colorless card, color identity `{W}{B}`; mana value 0
- **Keywords:** none
- **Oracle text:**

  > This land enters tapped.
  > When this land enters, you gain 1 life.
  > {T}: Add {W} or {B}.

### Characteristics

- A land with **no basic land types**. It is colorless (lands have no color) but its
  color identity is white/black for deck construction. It is not a spell; it is played as
  a land drop using the special land-play action.
- It has one static replacement-style clause (enters tapped), one enters-the-battlefield
  triggered ability (gain 1 life), and one mana ability.

### What must be implemented

Land play:
- Playing this land is a special action, not casting a spell: only during the controller's
  main phase, only while the stack is empty, only while that player has priority, and
  only if that player has not already used their land drop for the turn. It does not use
  the stack and cannot be responded to.
- The land enters the battlefield as a permanent; it does not become a spell and does not
  trigger "whenever you cast" abilities.
- Because it has no basic land type, it can be found by "search your library for a land
  card" but not by "search for a Forest/Island/Swamp/Mountain/Plains" or "basic land"
  effects.

Enters tapped:
- "This land enters tapped" is a **replacement effect**, not a triggered ability: it
  modifies how the land enters the battlefield from any zone (hand via land drop,
  library via ramp, graveyard via recursion, exile, command zone, etc.). It applies only
  if the land actually enters the battlefield; it does not apply if the card is put into
  a different zone.
- If another effect also modifies how it enters ("enters untapped"), the affected
  player/controller chooses the order of applicable replacement effects; the engine must
  not hard-code one. The default for this card alone is tapped.
- It enters with the replacement applied before any ETB triggers; the ETB trigger sees it
  already tapped.

ETB trigger:
- "When this land enters, you gain 1 life" triggers whenever the land enters the
  battlefield under any player's control (the trigger's controller is the land's
  controller). It triggers once per entry event; if the land enters, leaves and re-enters,
  it triggers again for the new object.
- The trigger uses the stack and can be responded to. It does not target. If the land is
  destroyed/exiled/bounced in response, the trigger still resolves and its controller
  gains 1 life (the source need not still exist).
- If the land enters on an opponent's turn (e.g., via an effect that puts it onto the
  battlefield under that player's control), that player controls the trigger and gains
  the life.
- The life gain is one event; it can trigger "whenever you gain life" abilities once.
- If multiple permanents enter simultaneously, all ETB triggers are collected and put on
  the stack in APNAP/controller order after the entry event completes.

Mana ability:
- "{T}: Add {W} or {B}" is a **mana ability**: it does not use the stack, cannot be
  responded to, and can be activated whenever the controller has priority, including
  while casting a spell or activating another ability. The color choice is made on
  activation, not on resolution.
- The cost is tapping this land. Summoning sickness does not apply to lands, so it can be
  tapped the turn it enters **if it is untapped**. It enters tapped by its own
  replacement, so normally it cannot be tapped for mana until it untaps (unless the
  enters-tapped replacement was replaced).
- It produces exactly one mana of the chosen color (`{W}` or `{B}`); it does not produce
  colorless and does not produce both.
- If the land is tapped for mana and then destroyed, the mana already in the pool
  remains until the pool empties at the end of the step/phase.
- If the land is tapped/untapped by other effects, the mana ability's only requirement is
  that it be untapped at activation.

Timing/state:
- The land is a permanent; it can be destroyed, exiled, bounced, phased out, etc. Its
  mana ability can only be activated while it is on the battlefield and untapped.
- If the land is a copy of another permanent (copy effects), the copy's own text applies;
  this audit covers the printed card.

### Choices the seats must expose

- Human: when to play the land (main phase, empty stack, land drop available); choose
  `{W}` or `{B}` each time it is tapped for mana; decide whether to hold it for a future
  turn or play it now (it enters tapped and gains 1 life immediately).
- Bot: value the 1 life and the color fixing; do not tap it for the wrong color; remember
  it enters tapped this turn, so it cannot pay for a spell in the same main phase unless
  it is untapped by another effect.
- Both seats must use the same land-drop legality and the same mana-ability resolver.

### Edge cases

- The land enters tapped even if it is put onto the battlefield by an opponent's effect;
  the controller at entry gains the life (the land's controller controls the trigger).
- The land is destroyed in response to its ETB trigger: the trigger still resolves and
  the controller gains 1 life.
- The land is bounced before the trigger resolves: same (trigger resolves, gain 1).
- The land enters and immediately leaves before the trigger is put on the stack: the
  trigger was already triggered by the entry event and still resolves; if the game state
  makes the controller unclear, use the controller at the time of entry.
- Two copies entering at once: two separate ETB triggers, each gaining 1 life.
- The land is put onto the battlefield under a player's control during another player's
  turn: that player gains the life; the active player does not.
- The land is tapped for mana while the stack is nonempty: legal (mana ability).
- The land is tapped for mana and then the color choice is somehow changed? The choice is
  locked at activation; it cannot be changed on resolution.
- The land is tapped for mana with an effect that says "you can't gain life": the mana is
  still produced; the ETB life gain is replaced/does nothing.
- If an effect says the land "enters untapped", the replacement effects are ordered by
  the affected player; the engine must support both outcomes.
- If the land is a token copy, it still enters tapped and gains life; tokens cease to
  exist if they leave the battlefield.
- If the land is returned to hand and replayed, it is a new object: enters tapped again,
  gains 1 life again.

### Shared primitives needed

- **Existing to reuse:** `entersTappedInfo` (detects the clause), land-drop/zone
  structures, `canPlayCardNow`-style timing, mana pool, `parseCardEffects` (would tag
  `gain_life` 1 but is not trigger-aware).
- **Missing:**
  - A generic **entry replacement** engine that applies "enters tapped" before ETB
    triggers and can be combined/ordered with other entry replacements.
  - A generic **ETB trigger** collected from any permanent (not just The Great Henge),
    with APNAP ordering and source-independent resolution.
  - A generic **"you gain N life"** effect that fires the life-gain event exactly once and
    works for the land's controller, not a hard-coded seat.
  - A **dual-choice mana ability** ("Add {W} or {B}") with activation-time choice; the
    closest existing patterns are `filtered-mana` (an "or" line with `{C}`) and
    `chosen-mana` ("any color"), neither of which matches this exact wording.
  - Land-drop bookkeeping (one per turn) shared by human and bot.

---

## 3. Círdan the Shipwright

- **Name / id:** Círdan the Shipwright — `c4f23d68-d0de-4b57-b0f9-9c0ca770c3c1` (LTC, rare)
- **Cost / type:** `{3}{G}{U}`; Legendary Creature — Elf Noble; green/blue; 3/4; mana value 5
- **Keywords:** Vigilance, Secret council
- **Oracle text:**

  > Vigilance
  > Secret council — Whenever Círdan the Shipwright enters or attacks, each player secretly
  > votes for a player, then those votes are revealed. Each player draws a card for each
  > vote they received. Each player who received no votes may put a permanent card from
  > their hand onto the battlefield.

### Characteristics

- Green-blue legendary creature, 3/4. "Secret council" is an **ability word** (italic) with
  no rules meaning; the actual rules are the triggered ability that follows. "Vigilance"
  is a real static keyword ability.

### What must be implemented

Vigilance:
- Círdan attacking does not cause it to become tapped. The combat resolver must consult
  vigilance when tapping attackers (`doesAttackTapCard` exists) and must do so for the bot
  seat too. Vigilance does not affect blocking or the untap step.

Triggered ability — events:
- The ability triggers on **two events**: (a) Círdan enters the battlefield, and (b) Círdan
  is declared as an attacker. It triggers once per event. If Círdan enters and later
  attacks in the same turn (possible with haste from another effect), both triggers occur.
- The trigger goes on the stack after the event (after the permanent entry event or after
  attackers are declared). It can be responded to. If Círdan leaves the battlefield before
  the trigger resolves, the ability still resolves (it does not require the source to
  remain; the vote/draw/put instructions do not target).
- If the trigger is countered (e.g., Stifle), nothing happens: no vote, no draw, no put.
- If Círdan is a token copy, it still triggers.

Voting ("secret council"):
- The ability's controller is the player who controlled Círdan when it triggered. **Each
  player** in the game participates: every player still in the game, including the
  controller and all opponents, votes exactly once. A player **cannot abstain**; they must
  vote for one of the available options, and the available options are the players still
  in the game (a vote is "for a player", not for a permanent or a choice of mode).
- Votes are **secret and simultaneous**: each player writes down a player without
  revealing it; all votes are revealed simultaneously. Before reveal, players may
  announce intentions and may lie. Responses to the ability must be made without knowing
  the votes. No player votes until the ability resolves.
- After reveal, the votes are counted per player. The count is public. The engine must
  expose per-player vote counts and handle multiplayer/hotseat hidden information (the
  human UI must not leak other players' votes; the bot must choose without seeing them).
- "Whenever players finish voting" abilities trigger once all votes are revealed, but they
  do not go on the stack until the current ability finishes resolving; the engine must
  queue them accordingly.

Draw:
- Each player draws a card **for each vote they received**. A player who received N votes
  draws N cards (N may be 0). The draws are ordered: the active player (the player whose
  turn it is) draws for their received votes first, then each other player in turn order.
- Each draw is a separate draw event for triggers ("whenever you draw"); multiple cards are
  drawn one at a time. If a player's library is empty when they would draw, that player
  loses the game (the loss is handled by state-based actions after the current resolution;
  the engine must not silently skip the draw).
- A player who received votes draws even if they are the controller or an opponent.

Put onto the battlefield:
- After all draws, each player who received **zero votes** may put **one permanent card**
  from their hand onto the battlefield. This is optional ("may"). The card may be any
  permanent card (artifact, battle, creature, enchantment, land, planeswalker; not an
  instant or sorcery). It is not cast: it is put onto the battlefield, so it does not use
  the stack, cannot be countered as a spell, and enters untapped unless the card itself
  says otherwise. ETB abilities trigger.
- The order is the same as the draws: first the active player if they received no votes,
  then each other player in turn order. Each such player chooses independently and may
  decline. A player with no permanent card in hand cannot put one.
- The chosen permanent enters under that player's control. If it is a modal double-faced
  card, the front face enters; if it is a card with an "as it enters" choice, that choice
  is made.
- The put happens during the resolution of the ability, after all draws. Triggers caused
  by the draws or by the entries are collected and put on the stack after the ability
  finishes resolving (including "whenever players finish voting" triggers).

Timing/state:
- The ETB trigger's controller is the player who controlled Círdan as it entered; the
  attack trigger's controller is the player who controlled Círdan when it was declared as
  an attacker. If control changes after the trigger, the original controller still
  controls the trigger.
- In a two-player game both players vote; common outcomes: both vote for the same player
  (that player draws 2; the other received 0 and may put a permanent), each votes for
  themselves (each draws 1; no one may put), or one votes for the other (the voted-for
  player draws 2; the voter received 0 and may put).
- In multiplayer, a player may vote for any player still in the game, including
  themselves; eliminated players neither vote nor can be voted for.

### Choices the seats must expose

- Human: a secret vote UI per player, hidden until all votes are submitted; reveal screen
  with counts; then a per-player "may put a permanent card from your hand onto the
  battlefield" choice (with a "decline" option) for each zero-vote player, in turn order.
  The human must be able to vote for themselves or any opponent.
- Bot: choose a vote strategically without seeing others' votes (drawing cards for itself
  vs. giving an opponent draws vs. denying/earning the free permanent). The bot must model
  that a vote for itself can draw cards but may cost it the free permanent (if it receives
  votes, it cannot put one); a vote for an opponent can keep the bot at zero votes and
  let it put a permanent. The bot must also evaluate the free permanent it can put.
- Both seats must agree on the vote count and on which players received zero votes; no
  seat may see hidden votes early.

### Edge cases

- Círdan enters and then leaves before the trigger resolves: the vote still happens; the
  ability's controller is unchanged.
- Círdan attacks and is destroyed before the trigger resolves: the vote still happens.
- The trigger is copied (e.g., by a copy effect): each copy runs a **new** secret vote
  independently; votes from the original do not carry over. Each copy draws/puts based on
  its own vote.
- Two Círdans (e.g., token copies) each trigger separately on entry/attack; each runs its
  own vote.
- A player receives all the votes: they draw that many; every other player received zero
  and may put a permanent.
- A player receives some votes but not zero: they draw but do not put.
- A zero-vote player has no permanent card: they simply cannot put one.
- A zero-vote player chooses a permanent card and puts it; the card's own ETB triggers
  occur and go on the stack after the ability finishes.
- A player with an empty library is instructed to draw: they lose (state-based action)
  after the resolution; the engine must still perform the draw instruction and not skip
  it.
- A player leaves the game during the vote (e.g., due to another effect): they no longer
  vote or draw; the engine needs a stable player list for the resolution.
- A player is voted for but has left the game: the vote is for a player still in the game
  at the time of voting; if a player leaves after votes are revealed, the counts still
  govern draws/puts for the remaining players, and the departed player cannot draw/put.
- "Whenever players finish voting" triggers: they wait until the ability finishes
  resolving, then go on the stack.
- The ability is not a target; shroud/hexproof/protection do not affect votes or the
  free permanent.
- If a player is under an effect that says they can't draw, the draw is replaced; votes
  still count, and they still received votes (so they don't get the free permanent).

### Shared primitives needed

- **Existing to reuse:** `doesAttackTapCard` (vigilance), `trigger-stack` core for
  collecting/resolving triggers, zone structures, draw/life plumbing.
- **Missing:**
  - A **secret simultaneous vote** subsystem: hidden per-player choices, simultaneous
    reveal, per-player counts, no abstention, multiplayer/hotseat privacy, and
    "whenever players finish voting" events.
  - Generic **"each player draws N"** (ordered by active player then turn order) with
    per-draw triggers and library-empty loss.
  - **"Each player who received no votes may put a permanent card from their hand onto the
    battlefield"**: hand filtering by permanent card, per-player optional choice,
    put-onto-battlefield (not cast), ETB triggers, turn-order resolution.
  - Generic **ETB** and **attacks** trigger events for the same source, with source-left
    resolution and trigger copies.
  - Turn-order iteration and active-player identity for multiplayer.
  - Bot-side hidden-information policy and free-permanent evaluation.

---

## 4. Soulsworn Jury

- **Name / id:** Soulsworn Jury — `668c4e40-0035-44e0-8401-dd17fa11ecd4` (DIS, common)
- **Cost / type:** `{2}{W}`; Creature — Spirit; white; 1/4; mana value 3
- **Keywords:** Defender
- **Oracle text:**

  > Defender (This creature can't attack.)
  > {1}{U}, Sacrifice this creature: Counter target creature spell.

### Characteristics

- White creature, 1/4. Defender is a static keyword ability. It has one activated
  ability with a composite cost (mana + sacrifice) whose effect counters a spell.

### What must be implemented

Defender:
- The creature can't be declared as an attacker. `canCreatureAttack` already refuses
  Defender. It can block normally, can be tapped/untapped, and its activated ability is
  unaffected.
- "Can't attack" overrides "must attack" effects: if an effect would force it to attack,
  it still can't.
- If it somehow loses Defender (e.g., an effect), it can attack normally.

Activated ability:
- Cost: pay `{1}` generic plus `{U}` blue and **sacrifice this creature**. The sacrifice is
  a cost: it happens as part of activation, before the ability is put on the stack, and
  cannot be responded to. The ability then resolves from the stack even though its source
  is already in the graveyard.
- Timing: it is an activated ability, not a mana ability. It can be activated any time
  the controller has priority (instant timing), including in response to a creature spell
  being cast. It uses the stack.
- The source must be on the battlefield, untapped? No tap is in the cost, so being tapped
  does not matter. It must be untapped only if a cost says so; here it may be tapped or
  untapped. Summoning sickness does not prevent it (no `{T}` cost), so it can be used the
  turn it enters.
- If the creature is phased out, it is not on the battlefield and cannot be sacrificed;
  the ability can't be activated.
- If the creature is controlled by another player (control change), that player can
  activate it and sacrifices it to its owner's graveyard.
- Sacrificing as a cost triggers "whenever a creature dies"/"whenever you sacrifice"
  abilities; those triggers are put on the stack after the activated ability is activated
  (above it), so they resolve before the counter ability.

Targeting and countering:
- Target: **a creature spell on the stack**, controlled by any player (including the
  activator). A "creature spell" is a spell that is a creature while on the stack: a
  creature card cast as a spell, an artifact creature spell, an enchantment creature
  spell, a face-down morph/manifest? (a face-down creature spell), a copy of a creature
  spell, etc. A permanent that is a creature only on the battlefield is not a creature
  spell. Noncreature spells (instants, sorceries, artifacts, enchantments, planeswalkers,
  battles) are illegal targets.
- If there is no creature spell on the stack, the ability cannot be activated (no legal
  target).
- Target legality is rechecked at resolution. If the target has left the stack (resolved
  or was already countered), or is no longer a creature spell, the ability does nothing;
  the creature remains sacrificed and the mana remains spent.
- On resolution, counter the target spell: remove it from the stack and put it into its
  owner's graveyard. If the spell **can't be countered**, the effect does nothing and the
  spell continues to resolve. A spell with "can't be countered" is still a legal target
  (the ability can be activated), it just has no effect.
- A copy of a spell can be countered; the original is unaffected. A spell that is a copy
  and has "can't be countered" is protected accordingly.
- The ability itself can be countered (e.g., by a counterspell targeting the activated
  ability); if so, the creature is still sacrificed (cost already paid).
- Color nuance: the ability is not a spell; for effects that care about the color of an
  ability, an ability that isn't a mana ability follows its source's color (white). The
  `{U}` in the cost does not make the ability blue. Verify with the engine's ability-color
  model before relying on this for "can't be countered by blue" effects.

Timing/state:
- The creature is sacrificed even if the target becomes illegal or the ability is
  countered; costs are not refunded.
- The counter effect is not a triggered ability; it happens on resolution.
- If the creature spell is an "uncounterable" spell, the counter fails; the spell resolves
  normally.

### Choices the seats must expose

- Human: choose whether to sacrifice the Jury and which creature spell to target (own or
  opponent's); the UI must show the cost (mana + sacrifice) and the target's legality
  before confirmation.
- Bot: evaluate whether the creature spell is worth the 3 mana and the body; the bot must
  know it can target its own spell, that the sacrifice is unavoidable once activated, and
  that "can't be countered" spells make the activation a pure loss.
- Both seats must use the same stack target list and the same counter resolution.

### Edge cases

- No creature spell on the stack: cannot activate.
- Target creature spell resolves before the ability resolves (e.g., in response): no
  counter; Jury stays sacrificed.
- Target spell is countered by another effect first: the Jury's ability has no legal
  target at resolution; no additional counter; Jury stays sacrificed.
- Target spell has "can't be countered": ability resolves, does nothing; Jury stays
  sacrificed.
- Target is a copy of a creature spell: legal; the copy is countered, original unaffected.
- Target is a face-down creature spell: legal (it is a creature spell).
- Target is a noncreature spell that becomes a creature only on the battlefield: illegal.
- Target is a spell that is a creature only due to a continuous effect on the stack:
  legal if it is a creature spell at target selection and at resolution.
- The Jury is destroyed in response to its own activation: the ability still resolves
  (source left; costs paid), and the target is countered.
- The Jury is sacrificed for another cost/effect: can't activate again; if it was already
  sacrificed as the cost, the ability is on the stack.
- The Jury is tapped: still can be sacrificed (no tap cost).
- The Jury entered this turn: can activate (no `{T}` cost, summoning sickness irrelevant).
- The Jury is phased out: cannot activate.
- Control changes: the new controller activates and sacrifices it; the counter still
  works.
- An effect prevents sacrificing (e.g., "can't be sacrificed"): the ability can't be
  activated because the cost can't be paid.
- If the cost payer has `{1}{U}` but the creature is also required, the engine must pay
  both atomically; if either is impossible, no activation.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword`/`canCreatureAttack` (Defender), mana parser and
  `spendMana` for `{1}{U}`, stack/zone structures, `parseCardEffects` tags
  `counter_spell` but is not a resolver.
- **Missing:**
  - Activated abilities with **composite costs** (mana + sacrifice; tap + mana) paid
    atomically on activation, at instant timing with priority.
  - **Targeting a spell on the stack** (and filtering by card type "creature spell"), with
    target rechecks.
  - A **counter-spell resolution** primitive that handles "can't be countered" and puts
    the spell into its owner's graveyard.
  - Sacrifice-as-cost and the associated dies/sacrifice trigger events.
  - The same stack and priority model for the bot seat (currently none).
  - Ability-color model (source color vs. cost colors) for future color-sensitive
    counter effects.

---

## 5. Kasmina, Enigma Sage

- **Name / id:** Kasmina, Enigma Sage — `178bf300-38cf-4ab2-9e66-6fcaa112b649` (STX, mythic)
- **Cost / type:** `{1}{G}{U}`; Legendary Planeswalker — Kasmina; green/blue; loyalty 2;
  mana value 3
- **Keywords:** Scry
- **Oracle text:**

  > Each other planeswalker you control has the loyalty abilities of Kasmina.
  > +2: Scry 1.
  > −X: Create a 0/0 green and blue Fractal creature token. Put X +1/+1 counters on it.
  > −8: Search your library for an instant or sorcery card that shares a color with this
  > planeswalker, exile that card, then shuffle. You may cast that card without paying its
  > mana cost.

### Characteristics

- Legendary green-blue planeswalker, enters with 2 loyalty counters. It has one static
  ability (granting its loyalty abilities to other planeswalkers you control) and three
  loyalty abilities. It is a permanent, not a creature; it can be attacked and damaged.

### What must be implemented

Planeswalker core:
- Enters the battlefield with loyalty counters equal to its printed loyalty (2). Loyalty
  counters are counters; effects that add/remove counters (including proliferate) can
  affect them.
- A planeswalker is not a creature. It can be attacked by creatures; combat damage to it
  removes that many loyalty counters. Noncombat damage can target it only if the spell or
  ability says "any target", "target planeswalker", or otherwise includes it.
- If a planeswalker has 0 loyalty, it is put into its owner's graveyard as a state-based
  action. Damage in excess of its loyalty still counts as damage dealt for triggers, but
  the walker dies.
- Legendary planeswalker: if a player controls two or more legendary permanents named
  Kasmina, the legend rule applies (that player chooses one; the rest go to the graveyard).

Loyalty ability rules:
- A loyalty ability is an activated ability with a loyalty cost (`+N` or `−N`). It can be
  activated only during the controller's main phase, only while the stack is empty, and
  only if that player has not already activated a loyalty ability of that permanent this
  turn. **Only one loyalty ability of a given planeswalker may be activated per turn**,
  even though it has three; the restriction is per permanent, not per ability.
- `+N`: put N loyalty counters on the planeswalker, then resolve the effect. `−N`: remove
  N loyalty counters from the planeswalker, then resolve; the walker must have at least N
  loyalty to activate. The ability resolves even if the walker would drop to 0; state-based
  actions are checked after resolution.
- A `−X` ability chooses X as part of activation; X may be 0 if the ability's cost permits
  it. The walker must have at least X loyalty. Removing 0 is a legal cost (the ability
  still counts as that planeswalker's loyalty ability for the turn).
- Summoning sickness does not apply to loyalty abilities; a planeswalker that entered this
  turn can activate a loyalty ability that turn (during the main phase with an empty
  stack), subject to the once-per-turn rule.

Static ability — granting loyalty abilities:
- "Each other planeswalker you control has the loyalty abilities of Kasmina" is a
  **continuous ability-granting effect** (layer 6). It applies to every other planeswalker
  controlled by Kasmina's controller at any moment, in addition to that planeswalker's
  own abilities. It does not grant Kasmina's static ability or itself.
- The granted abilities are the three loyalty abilities, including their loyalty costs and
  their exact text. The recipient uses **its own loyalty counters** to pay the costs, and
  the once-per-turn restriction applies to the recipient permanently (it may activate only
  one loyalty ability that turn, whether its own or a granted one).
- Self-references in the granted abilities resolve to the **recipient**, not Kasmina:
  - `−X`: "this planeswalker" is the recipient; the token and counters are created by the
    recipient's controller.
  - `−8`: "shares a color with this planeswalker" uses the **recipient's** colors, not
    Kasmina's. If the recipient is colorless, no card shares a color (a colorless card
    cannot be found even if the recipient is colorless).
- The grant is continuous and control-dependent: if Kasmina leaves the battlefield or
  changes controller, the set of recipients changes immediately. If a recipient is no
  longer a planeswalker or no longer controlled by Kasmina's controller, it loses the
  granted abilities. An ability already activated and on the stack still resolves.
- Layer 6 ordering with other ability-granting/removing effects matters; the engine must
  support it.

`+2: Scry 1.`
- Add 2 loyalty counters to the walker, then scry 1: look at the top card of the
  controller's library; that player may put it into their graveyard; if they don't, it
  stays on top. Scry is not a draw. The scry is mandatory in the sense that the player
  must look and choose; the choice is "graveyard or top".

`−X: Create a 0/0 green and blue Fractal creature token. Put X +1/+1 counters on it.`
- Remove X loyalty, then create one 0/0 green-and-blue Fractal **creature** token (it is
  green and blue, subtype Fractal; not an artifact). Then put X +1/+1 counters on it.
- The token enters the battlefield, then the counters are put on it during the same
  resolution. With X ≥ 1 it is an X/X and survives; with X = 0 it is a 0/0 and dies as a
  state-based action after the ability resolves (the ability still resolved; any
  "when a creature enters" triggers happened before it died).
- If the token can't be created (replacement effect), the counters can't be put on a
  nonexistent token; the ability still resolves.
- The counters are typed +1/+1 counters; they must be separate objects (so effects that
  care about the number of counters see X).
- If the token leaves before the counters are put on (not normally possible within the
  same resolution), the counters can't be placed.
- The token's controller is the ability's controller (the player who controls the walker).

`−8: Search your library for an instant or sorcery card that shares a color with this
planeswalker, exile that card, then shuffle. You may cast that card without paying its
mana cost.`
- Requires at least 8 loyalty on the walker. Remove 8, then search.
- Search the controller's library for an **instant or sorcery card** that shares at least
  one **color** with the planeswalker whose ability is being activated. Use the card's
  colors, not color identity. A colorless card shares no color and cannot be found, even
  if the planeswalker is colorless. A multicolor card qualifies if it shares any one
  color.
- The player may fail to find even if a legal card exists (searching a hidden zone for a
  stated quality); if they find one, it is exiled face up. Then shuffle regardless. The
  card is not revealed to opponents beyond being exiled (it is exiled face up by default).
- Then the player **may cast** the exiled card without paying its mana cost. This is an
  optional cast during the resolution of the ability; it is a "cast during resolution"
  permission (like cascade), so the engine must allow it at that moment, apply the card's
  normal casting steps (modes, targets, additional costs, alternative costs), and set its
  mana cost to 0 (X in its mana cost is 0 unless the card has an alternative way to pay
  X; additional costs are still paid if chosen/required).
- If the player declines or can't cast it, the card remains exiled. It is not returned to
  the library or hand. There is no later window to cast it.
- If the card has a restriction ("can't be cast", "cast only during..."), the permission
  does not override that restriction; if it can't legally be cast, it stays exiled.
- If the exiled card is a modal double-faced card, use its front face's characteristics;
  if it's a split card, its colors are the combination of its halves for the color check,
  and you cast one half normally.
- If the library is empty, the search finds nothing, the shuffle still happens, and there
  is no cast.
- The search, exile and shuffle all happen during resolution; "shuffle your library"
  effects/triggers are handled normally.

Timing/state:
- All three abilities are loyalty abilities: main phase, empty stack, once per turn per
  planeswalker.
- If the walker is destroyed in response to a loyalty ability, the ability still resolves
  (the source need not exist); effects that need the walker's characteristics use LKI
  where required. The loyalty counters were already added/removed as a cost.
- If Kasmina leaves after granting abilities, recipients lose the granted abilities, but
  an already-activated granted ability still resolves.
- If a recipient's colors change before `−8` resolves, use its colors at resolution (LKI
  if it left).

### Choices the seats must expose

- Human: which loyalty ability to use (once per walker per turn), the value of X for
  `−X` (0 up to available loyalty), the scry choice, the search choice (including "fail to
  find"), and whether to cast the exiled card. When using a granted ability on another
  planeswalker, the UI must show the recipient's loyalty and colors.
- Bot: evaluate loyalty arithmetic (including using the last loyalty and dying), the
  value of an X/X Fractal versus keeping loyalty, the scry, and the `−8` tutor/cast. The
  bot must know the once-per-turn rule and the recipient-color rule, and must handle
  "cast without paying" correctly (including optional decline).
- Both seats must use the same grant/recipient resolution and the same loyalty cost
  payment.

### Edge cases

- Kasmina enters with 2 loyalty; `+2` can be used immediately on the turn it enters (main
  phase, empty stack), reaching 4.
- `−X` with X equal to current loyalty: the walker goes to 0 and dies after the ability
  resolves; the token and counters are still created.
- `−X` with X=0: legal; a 0/0 token is created and dies; the ability counts as the
  walker's loyalty ability for the turn.
- `−X` with X greater than loyalty: illegal; cannot activate.
- `−8` with exactly 8 loyalty: legal; the walker goes to 0 and dies after the ability
  resolves; the search/exile/cast still happen.
- A recipient planeswalker with its own loyalty abilities gains Kasmina's in addition; it
  can still activate only one loyalty ability that turn total.
- A recipient that is colorless cannot find any card with `−8` (colorless shares no
  color); it can still use `+2` and `−X`.
- A recipient that is monored can find red instants/sorceries and multicolor cards that
  include red; it cannot find blue/green-only cards.
- The granted `−8` uses the recipient's colors, not Kasmina's.
- If Kasmina leaves in response to a granted ability activation, the granted ability still
  resolves; if a recipient loses the ability before activation, it can't activate.
- If the walker is dealt lethal damage in response to its own `+2`, the counters are added
  as a cost, then damage removes them; state-based actions may kill it. The `+2` effect
  (scry) still resolves if the walker dies? The ability is on the stack; it resolves
  independently; the scry happens even if the source is gone.
- If the `−8` exiled card is a sorcery, the cast-during-resolution permission lets it be
  cast now (mirror cascade); the engine must not reject it for sorcery timing.
- If the exiled card has an additional cost that can't be paid, the optional cast can't
  happen; the card stays exiled.
- If the exiled card is countered, it goes to the graveyard; it was cast, so "whenever you
  cast" triggers fire.
- If the search finds a card but the player declines to cast it, it remains exiled face up;
  it does not return to the library.
- If a replacement effect prevents searching (e.g., "you can't search your library"), the
  ability can't search; the rest (shuffle/cast) has nothing to act on.
- If the walker's controller changes after activation, the ability's controller is the
  player who activated it; the search/cast uses that player's library.
- Proliferate can add a loyalty counter to a planeswalker (it has loyalty counters), which
  can enable a larger `−X` or `−8`.

### Shared primitives needed

- **Existing to reuse:** `isPlaneswalker`, `parseCardEffects` tags `scry` and
  `create_token` but is not a resolver, mana parser for `{1}{G}{U}`, zones, one Scry modal.
- **Missing:**
  - A full **planeswalker engine**: loyalty counters (typed), loyalty ability activation
    (once per permanent per turn, main phase, empty stack), +/− loyalty costs, damage to
    planeswalkers, 0-loyalty SBA, legend rule.
  - **Layer 6 ability granting** to other planeswalkers with per-recipient self-reference
    resolution and control-dependence.
  - A **generic token factory** for the 0/0 green-blue Fractal and **typed +1/+1
    counters** with counts.
  - Scry as a real choice/effect (the Show modal is a start; it must be shared with the
    bot).
  - **Tutor with color-sharing filter**, fail-to-find, exile, shuffle, and
    **cast-without-paying-mana-cost during resolution** (cascade-like), including optional
    decline and additional-cost handling.
  - `−X` cost with X announcement and both seats' valuation.

---

## 6. Crow Scarer

- **Name / id:** Crow Scarer — `744ad472-6605-4703-82bd-979c91b4e64b` (UNK, uncommon)
- **Cost / type:** `{4}`; Creature — Scarecrow; colorless; 2/4; mana value 4
- **Keywords:** none
- **Oracle text:**

  > When this creature enters, each player creates two 1/1 black Bird creature tokens with
  > flying.
  > Birds are Cowards in addition to their other types.
  > Cowards can't attack or block creatures you control.

### Characteristics

- Colorless creature (not an artifact), 2/4, mana value 4. One ETB triggered ability and
  two static continuous abilities. The card is from an "Unknown Event" printing, so the
  exact wording is unusual and must be implemented literally.

### What must be implemented

ETB trigger:
- "When this creature enters, each player creates two 1/1 black Bird creature tokens with
  flying." The trigger fires when Crow Scarer enters the battlefield under any player's
  control; its controller is Crow Scarer's controller. It does not target.
- **Each player** still in the game creates **two** tokens. In a two-player game both
  players get two; in multiplayer every player does. Tokens enter under each player's
  control. If a player can't create tokens (replacement effect), they create none; the
  others are unaffected.
- Tokens: 1/1, black, creature type Bird, keyword flying, no other types or abilities.
  They are not artifacts.
- The tokens are created simultaneously as part of the resolution; ETB triggers from the
  tokens are collected and put on the stack after the ability finishes resolving, in
  APNAP order. Token creation doubling/replacement effects apply per player's creation.
- The trigger resolves even if Crow Scarer has left the battlefield by then (source-left
  resolution).

Static — "Birds are Cowards in addition to their other types.":
- This is a **layer 4 type-changing continuous effect**. It applies to every permanent on
  the battlefield that is a Bird (any controller), adding the creature type Coward in
  addition to its existing types. It applies to the Bird tokens created above and to any
  other Bird permanent (including noncreature Birds, if any; subtypes are added regardless
  of card type).
- It is not a triggered ability and does not use the stack. It functions as soon as Crow
  Scarer is on the battlefield. If Crow Scarer leaves, Birds lose the added Coward type
  (unless another effect grants it); if a new permanent becomes a Bird while Crow Scarer is
  present, it also becomes a Coward; if a permanent stops being a Bird, it loses the added
  Coward type (unless it is independently a Coward).
- Layer ordering with other type-changing effects follows timestamps/dependencies; the
  engine must support layer 4 and not just rewrite type lines.

Static — "Cowards can't attack or block creatures you control.":
- This is a **static restriction ability** applying to all Coward creatures on the
  battlefield, regardless of controller. "You" is the controller of the source of the
  ability (Crow Scarer's controller).
- Rules-literal reading (the catalog text is authoritative): the restriction has two
  parts:
  1. **Cowards can't attack.** "Attack" is intransitive in Magic (you attack players,
     planeswalkers or battles, never a creature), so the object "creatures you control"
     attaches to "block".
  2. **Cowards can't block creatures controlled by Crow Scarer's controller.** A Coward may
     still block creatures controlled by other players (including, in multiplayer, another
     opponent's creatures); it cannot be declared as a blocker for a creature controlled by
     the ability's controller.
- Both parts are checked at the relevant declaration: part 1 when attackers are declared,
  part 2 when blockers are declared. "Can't" overrides "must": a Coward that is forced to
  attack still can't; a Coward that is forced to block still can't block the protected
  creatures.
- The restriction follows control of the source: if Crow Scarer changes controller, "you"
  changes and the set of creatures that Cowards can't block changes. If Crow Scarer leaves,
  the restriction ends.
- Because the type-changing ability makes all Birds Cowards, the Bird tokens (including
  opponents' tokens) can't attack, and they can't block Crow Scarer's controller's
  creatures. Non-Bird Cowards are also restricted. Creatures that are not Cowards are
  unaffected.
- If a creature is a Coward only because of another effect and also a Bird, the same
  restriction applies.
- Note for the implementer: if the intended wording were "Cowards you control can't attack
  or block creatures you control," the behavior would differ; the catalog text lacks "you
  control" after "Cowards", so implement the literal all-Cowards restriction and record the
  interpretation in the rules notes. (An Unknown Event card may need an explicit ruling;
  the engine should keep the interpretation in one place.)

Timing/state:
- The static abilities function immediately while Crow Scarer is on the battlefield. The
  ETB trigger resolves after entry; the tokens enter after resolution and are immediately
  affected by the static abilities (they become Cowards and are subject to the
  restrictions).
- If Crow Scarer leaves before the ETB trigger resolves, the tokens are still created, but
  the static abilities are gone when they enter (they are not Cowards unless another
  source applies).
- If Crow Scarer enters and the ETB trigger is countered, no tokens; the static abilities
  still function.
- Multiple Crow Scarers: each ETB creates two tokens per player; the "Birds are Cowards"
  effects are redundant; each "Cowards can't attack or block creatures you control" applies
  for its own controller (if different controllers, Cowards can't block either player's
  creatures and still can't attack).

### Choices the seats must expose

- Human: no choice for the ETB (mandatory); the token creation is automatic. The static
  restrictions must be visible in the combat UI (which attackers/blockers are legal) for
  both the human and the bot.
- Bot: must know its Bird/Coward tokens can't attack, and that its Cowards can't block the
  Crow Scarer controller's creatures; it must still use them to block other players'
  creatures where legal. When the bot controls Crow Scarer, its own Cowards also can't
  attack (so the tokens are defensive), and opponents' Cowards can't block its creatures.
- Both seats must use the same restriction checker; no bot-only approximation.

### Edge cases

- Each player gets two tokens, including the controller; in a two-player game that is four
  tokens total.
- A player with a token-doubling effect gets four; the other players are unaffected unless
  they also have one.
- A player who can't create tokens gets none; the trigger still resolves for others.
- Crow Scarer leaves before the trigger resolves: tokens are created; they are not Cowards
  (the static abilities are gone).
- Crow Scarer is destroyed in response to its own ETB trigger: same as above.
- A Bird token created by another source while Crow Scarer is present becomes a Coward and
  is restricted.
- A Bird that stops being a Bird (e.g., type-changing effect) loses the added Coward type
  unless independently a Coward.
- A non-Bird Coward is restricted even though it wasn't created by Crow Scarer.
- A Coward with "can block any number of creatures" still can't block the protected
  creatures; the restriction wins.
- A Coward that is forced to attack ("attacks this turn if able") can't attack; the
  "can't" wins.
- A Coward that is forced to block can still block a non-protected creature; it cannot
  block a protected one.
- If Crow Scarer's controller changes, the protected set changes immediately (the new
  controller's creatures are protected).
- If two players each control a Crow Scarer, a Coward can't block either player's
  creatures (each restriction applies) and still can't attack.
- If the Bird token is also an artifact or has other types, it is still a Bird and a
  Coward.
- The tokens have flying; the combat resolver must enforce flying for blocking (a
  non-flying, non-reach creature can't block them), in addition to the Coward restrictions.
- If a Bird token is animated/changed, the static effects apply to its current types.
- If a permanent is a Bird only in a non-battlefield zone, the continuous effect doesn't
  apply (continuous effects affect battlefield permanents unless stated).

### Shared primitives needed

- **Existing to reuse:** zone structures, combat structures, `cardHasKeyword` (flying
  detection only), `parseCardEffects` would tag "creates two ... Bird ... tokens" but is
  not a resolver.
- **Missing:**
  - A **generic token factory** for the 1/1 black Bird with flying (and arbitrary colors,
    types, keywords).
  - A **generic ETB trigger for "each player"** with per-player token creation and
    simultaneous entry.
  - A **layer 4 type-changing continuous effect** adding a subtype to all permanents
    matching a filter, with control-independence and timestamp/dependency handling.
  - **Static attack/block restriction** enforcement, including "can't attack" and "can't
    block creatures controlled by [player]", consulted by the combat declaration resolver
    for human and bot.
  - Flying enforcement in the same combat resolver.
  - Multiplayer player enumeration.
  - A single, documented interpretation of the unusual "attack or block creatures you
    control" wording.

---

## 7. Sharp-Eyed Rookie

- **Name / id:** Sharp-Eyed Rookie — `3d5d4788-a970-4e09-89a1-740eca9331d9` (MKM, rare)
- **Cost / type:** `{1}{G}`; Creature — Human Detective; green; 2/2; mana value 2
- **Keywords:** Investigate, Vigilance
- **Oracle text:**

  > Vigilance
  > Whenever a creature you control enters, if its power is greater than this creature's
  > power or its toughness is greater than this creature's toughness, put a +1/+1 counter
  > on this creature and investigate. (Create a Clue token. It's an artifact with "{2},
  > Sacrifice this token: Draw a card.")

### Characteristics

- Green 2/2 Human Detective with vigilance. One triggered ability with an intervening-if
  condition, a +1/+1 counter, and investigate (Clue token).

### What must be implemented

Vigilance:
- Attacking doesn't tap it. The combat resolver must apply this for both seats.

Triggered ability — event:
- Event: **a creature enters the battlefield under your control**. This includes tokens,
  face-down creatures, copies, and Sharp-Eyed Rookie itself (but see the condition: itself
  never satisfies it because the comparison is the same object against itself).
- It triggers once per entering creature. If multiple creatures enter simultaneously, it
  triggers once for each, and each trigger's intervening-if is evaluated separately.
- The trigger's controller is the player who controls Sharp-Eyed Rookie when the creature
  enters (and who controls the entering creature? "a creature you control" uses the same
  "you" — the controller of the trigger/source; the entering creature must be controlled by
  that player at the moment it enters). If the creature enters under your control and then
  changes controller before the trigger resolves, the trigger is still yours.
- If the entering creature is not a creature at the moment it enters (e.g., a permanent
  that becomes a creature later), the event "a creature enters" did not happen; no trigger.
  If it enters as a creature and immediately ceases to be one, the event happened.

Intervening-if condition:
- "if its power is greater than this creature's power or its toughness is greater than
  this creature's toughness" — for the entering creature ("its") vs. Sharp-Eyed Rookie
  ("this creature"), compare power-to-power and toughness-to-toughness; true if **either**
  is strictly greater.
- Checked **twice**: when the trigger would trigger, and again when it resolves. If false
  at trigger time, the ability doesn't trigger at all (no stack object). If true at trigger
  time but false at resolution, the ability is removed/does nothing (no counter, no
  investigate).
- Use the entering creature's characteristics as they are on the battlefield at trigger
  time, including +1/+1 counters it entered with and continuous effects. If it left the
  battlefield before the resolution check, use its **last known information** for the
  comparison.
- Use Sharp-Eyed Rookie's current power/toughness at each check (counters/anthems
  included). The comparison can switch which stat is greater between trigger and
  resolution; if either is greater at resolution, the ability still resolves.
- Examples: Rookie 2/2; a 1/1 enters → false (no trigger). A 3/1 enters → power true. A
  1/3 enters → toughness true. A 2/2 enters → false. A 1/1 that enters with two +1/+1
  counters (3/3) → true. A 0/0 that dies immediately → use LKI (0/0) → false (unless the
  comparison uses pre-entry characteristics; the ruling says use power/toughness as it
  last existed).
- Rookie itself entering: its power/toughness vs. its own power/toughness is never
  strictly greater, so it does not trigger on itself (even if it enters with counters or
  anthems, the same object's stats are equal to themselves).

Effect:
- If the condition holds at resolution: put **one +1/+1 counter** on Sharp-Eyed Rookie and
  **investigate** (create one Clue token). Both are mandatory; neither is optional.
- Investigate creates an artifact token named Clue with subtype Clue and the ability
  "{2}, Sacrifice this token: Draw a card." The Clue is colorless, not a creature. It can be
  sacrificed to draw; the draw uses the stack (the Clue's ability is an activated ability,
  not a mana ability).
- If Sharp-Eyed Rookie has left the battlefield by resolution, the +1/+1 counter can't be
  put on it (the object no longer exists); investigate still happens for the trigger's
  controller. If Rookie changed controller, the counter goes on the same object (now
  controlled by another player) while the investigate goes to the trigger's controller.
- If the condition is false at resolution, neither the counter nor the investigate happens.
- The counter and investigate happen in the order written; both are part of the same
  resolution. The counter can affect Rookie's P/T for subsequent triggers.
- If the Clue can't be created (replacement), investigate creates nothing; the counter is
  still put (the instructions are independent).

Multiple simultaneous entries:
- Example from the rulings: Rookie 2/2 and two 3/3 creatures enter simultaneously. The
  ability triggers twice (both 3/3s satisfy the condition initially). The first trigger
  resolves: Rookie becomes 3/3, investigate. The second trigger rechecks: the other 3/3 is
  not greater than Rookie's 3/3 (power 3 vs. 3, toughness 3 vs. 3) → false, so it does
  nothing. The engine must resolve the triggers one at a time and recompute Rookie's P/T.
- If two creatures with different stats enter, each trigger rechecks independently; one may
  resolve and the other not, depending on the order and the counters applied.
- The controller chooses the order of their own simultaneous triggers (APNAP rules).

Investigate/Clue details:
- Clue is an **artifact type**, never a creature/land type. Any Clue artifact (token or
  card) counts as a Clue.
- You can't sacrifice one Clue to pay two costs. Each Clue is a separate permanent.
- "Whenever you sacrifice a Clue" triggers for any reason, not only for the Clue's own
  ability.
- If an effect replaces token creation, the Clue may not be created.
- The Clue ability's draw is a normal draw (can trigger draw triggers; library-empty loss
  applies).

Timing/state:
- The trigger is mandatory and automatic; no choice except the (future) Clue activation.
- If the trigger is copied, each copy rechecks the condition and can add another counter
  and investigate.
- If Rookie is destroyed in response, the ability still resolves; no counter (source gone)
  but investigate happens.
- If the entering creature is destroyed in response, the resolution check uses its LKI.

### Choices the seats must expose

- Human: no choice for the trigger itself; the engine must show the trigger and the
  condition result. Later, the human may activate Clue abilities to draw.
- Bot: must evaluate the trigger automatically (it is mandatory) and use Clues to draw at
  a sensible time; the bot must apply the recheck and LKI correctly and must not
  double-count multiple simultaneous entries.
- Both seats must use the same P/T comparison, counter placement, investigate, and Clue
  ability.

### Edge cases

- Rookie itself enters: no trigger (same-object comparison).
- A 2/2 enters while Rookie is 2/2: false; no trigger.
- A 1/3 enters: toughness greater; trigger.
- A 3/1 enters: power greater; trigger.
- A creature enters with +1/+1 counters: count them.
- A creature enters and dies immediately (0 toughness): use LKI for the comparison;
  if it was greater, the trigger can still resolve (counter + investigate) even though
  the creature is gone.
- The entering creature leaves before resolution: use LKI for the comparison; the counter
  and investigate still happen if the condition held.
- The entering creature's stats change between trigger and resolution (pump, shrink):
  recheck with current/LKI stats; if either stat is greater, resolve.
- Two 3/3s enter simultaneously: first resolves, second does nothing after Rookie grows
  (ruling example).
- Rookie is pumped between trigger and resolution (e.g., +2/+2): the condition may become
  false; no effect.
- Rookie is shrunk: the condition may become true at resolution but was false at trigger →
  no trigger.
- Rookie leaves before resolution: no counter; investigate still happens.
- Rookie changes controller: counter on Rookie, investigate to the original controller.
- The Clue is created even if Rookie is gone (investigate is independent).
- A replacement effect prevents the counter (e.g., "can't put counters"): the counter
  instruction does nothing; investigate still happens.
- A replacement effect prevents token creation: no Clue; counter still happens.
- Multiple Rookies: each triggers separately and compares with its own P/T.
- A face-down 2/2 enters: power/toughness 2/2; compare; if Rookie is 2/2, false.
- A */* creature enters: use its current P/T.
- A creature with negative power enters: compare numerically (e.g., -1/2 vs. 2/2: power
  false, toughness false unless > 2).
- Library empty when the Clue's draw resolves: the drawing player loses (state-based).
- Clue tokens are artifacts; artifact removal can destroy them; they can block? They are
  not creatures, so they can't block or attack.

### Shared primitives needed

- **Existing to reuse:** `doesAttackTapCard` (vigilance), `trigger-stack` core,
  `parseCardEffects` tags `surveil`/`create_token` but does not understand investigate,
  Clue, or intervening-if.
- **Missing:**
  - A generic **"whenever a creature you control enters"** event with per-entry triggers
    and simultaneous-entry handling.
  - **Intervening-if** evaluation at trigger time and resolution, with **LKI** for a
    departed entering creature and a recheck that can flip from power to toughness.
  - **Typed +1/+1 counters** placed on the source (current counter model is a single
    number).
  - **Investigate** and **Clue** tokens with the "{2}, Sacrifice this token: Draw a card"
    ability, plus Clue sacrifice triggers.
  - A generic **token factory** (Clue is an artifact token with an ability).
  - Control-change handling for "this creature" vs. the ability's controller.
  - Trigger copies and APNAP ordering for multiple simultaneous entries.
  - Bot support for these triggers and for Clue activation.

---

## 8. Guardian of Tazeem

- **Name / id:** Guardian of Tazeem — `5b55cf5e-4499-4e3a-9748-7b1568286b5a` (BFZ, rare)
- **Cost / type:** `{3}{U}{U}`; Creature — Sphinx; blue; 4/5; mana value 5
- **Keywords:** Flying, Landfall
- **Oracle text:**

  > Flying
  > Landfall — Whenever a land you control enters, tap target creature an opponent controls.
  > If that land is an Island, that creature doesn't untap during its controller's next
  > untap step.

### Characteristics

- Blue 4/5 Sphinx with flying. "Landfall" is an ability word with no rules meaning; the
  actual ability is the triggered ability that follows.

### What must be implemented

Flying:
- The creature can be blocked only by creatures with flying or reach. The combat resolver
  must enforce this for both seats (and for the bot's combat model). Flying also matters
  for other evasions and for blocking; the engine must centralize it.

Landfall trigger:
- Event: **a land enters the battlefield under your control**, for any reason (playing a
  land, a spell/ability putting a land onto the battlefield, a land token, etc.). It does
  not trigger if a permanent already on the battlefield becomes a land. It does not trigger
  for lands entering under another player's control.
- Each land that enters triggers the ability once. If multiple lands enter simultaneously,
  the ability triggers once per land; each trigger has its own "that land". Each landfall
  ability of each permanent you control triggers; the controller orders their own
  simultaneous triggers.
- The trigger's controller is Guardian of Tazeem's controller at the time the land enters.
  If Guardian leaves before resolution, the ability still resolves.
- If the trigger is copied, the copy refers to the same "that land" (the copy has the same
  information).

Targeting:
- "Tap target creature an opponent controls." The target must be a creature controlled by
  an **opponent** of the ability's controller (not by the controller). It may be tapped or
  untapped; tapping an already-tapped creature is legal. It may be a token, a face-down
  creature, etc.
- Target chosen when the trigger is put on the stack. If there is no legal target (no
  opponent's creatures), the trigger is not put on the stack (it is removed/does nothing);
  it does not wait.
- Target legality is rechecked at resolution: if the creature has left the battlefield,
  changed controller to the ability's controller (or to a non-opponent), gained
  protection/shroud/hexproof from the ability's source color, phased out, etc., the ability
  does not resolve. Note the ability's source is blue, so protection from blue and
  hexproof from blue (or an effect that says the creature can't be targeted by blue
  abilities) can make the target illegal; the engine must define ability color
  consistently (source color for a non-mana ability).
- If there are multiple legal targets, the controller chooses; the choice can be different
  for each simultaneous trigger.

Effect:
- Tap the target creature (a tap effect, not a cost). If it is already tapped, nothing
  changes. If it "can't be tapped", the tap does nothing; the "doesn't untap" rider (if
  applicable) still applies to the target? The engine should treat the tap and the rider
  as independent instructions on the same target; the rider is tied to "that creature"
  even if the tap had no effect.
- Then, "If that land is an Island, that creature doesn't untap during its controller's
  next untap step."
  - "that land" is the land whose entry triggered this particular ability. Check whether
    it has the **Island** land subtype at resolution (not whether it produces blue). Basic
    Island, dual lands with the Island subtype, and lands that are copies of an Island
    qualify; a land that merely taps for blue does not.
  - If the land has left the battlefield, use its last known information to decide whether
    it was an Island.
  - The "doesn't untap" effect is a **one-shot continuous effect tied to the creature**
    (not to its controller). It applies during the creature's controller's next untap step
    after the effect is created. Ruling: it tracks the creature, not its controller; if the
    creature changes controllers before the first controller's next untap step, it won't
    untap during its **new** controller's next untap step.
  - The effect expires after that untap step has been skipped. If the creature is tapped
    before that untap step, it stays tapped through it; if it is untapped at that step, it
    remains untapped (no visible change) and the effect expires.
  - If the creature leaves the battlefield and returns, it is a new object; the effect does
    not apply to the new object.
  - Multiple "doesn't untap" effects: if two or more are active during the same untap step,
    the creature doesn't untap that step and all such effects that applied to that step
    expire; effects created later apply to the next untap step. The engine must track each
    effect's "next untap step" independently rather than collapsing them into a single
    boolean.
- The tap and the rider happen on resolution, in the order written. If the target is
  illegal at resolution, neither happens.

Timing/state:
- The trigger is mandatory. If a legal target exists, the controller must choose one; if
  none, the trigger is not put on the stack.
- The trigger goes on the stack and can be responded to. If the land that triggered it is
  destroyed in response, the "Island" check uses LKI.
- If Guardian of Tazeem leaves, the resolved "doesn't untap" effect persists (it is
  independent of the source).
- If the target changes controller before resolution, it may become illegal (if it is now
  controlled by the ability's controller or a non-opponent); if it remains an opponent's
  creature, it is still legal.

### Choices the seats must expose

- Human: choose which opponent's creature to tap (and whether the Island rider applies);
  the UI must show which lands are Islands and which creatures are legal targets. The
  human must be able to target already-tapped creatures for the rider.
- Bot: choose the best target (tap a potential attacker/blocker, or apply the untap lock
  with an Island land); evaluate whether to play an Island before combat to lock a key
  creature; know that a non-Island land only taps. The bot must use the same target
  legality and the same "doesn't untap" tracking.
- Both seats must agree on target legality, Island detection, and the untap-skip effect.

### Edge cases

- A land enters under your control from any zone → trigger. A permanent that becomes a land
  without entering → no trigger.
- A land enters under an opponent's control → no trigger for Guardian (it says "you
  control").
- Multiple lands enter at once → multiple triggers; each can target the same or different
  creatures; each checks its own land for Island.
- One land is an Island and another is not, entering simultaneously: only the trigger from
  the Island applies the untap lock; the other only taps.
- No opponent creatures → the trigger is not put on the stack; nothing happens.
- Target is already tapped: legal; tapping does nothing; if the land is an Island, the
  creature still won't untap next untap step.
- Target leaves/phase out before resolution → ability does nothing (illegal target).
- Target changes controller to the ability's controller → illegal at resolution (no longer
  an opponent's creature); no tap, no rider.
- Target gains protection from blue / hexproof from blue → illegal (if the ability is blue
  by source); no effect.
- The Island land is destroyed in response → use LKI: it was an Island, so the rider
  applies.
- The land was an Island at entry but loses the subtype before resolution → check at
  resolution; if it is no longer an Island (and still on the battlefield), no rider.
- The creature changes controllers before its untap step → it doesn't untap during the new
  controller's next untap step (ruling).
- The creature is untapped at the untap step → no observable effect; the effect expires.
- The creature leaves and returns → new object; no untap lock.
- Two Guardian triggers apply the lock to the same creature in the same turn → it skips one
  untap step (both effects apply to that step and expire after it); a third effect created
  later applies to the next untap step. Track per effect.
- The target has "doesn't untap during your untap step" already → redundant for that step.
- The target is a token → fine; if it ceases to exist, no untap step.
- The target is a creature with "can't be tapped" → tap does nothing; the rider still
  applies (unless the engine decides otherwise; document).
- The trigger is copied → the copy uses the same "that land" and can tap/lock the same or
  another target.
- If Guardian is destroyed in response, the trigger still resolves (source-left).
- If the land is a token land, it is a land; trigger. If it has the Island subtype, rider.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (flying detection), `trigger-stack` core, zones,
  `parseCardEffects` (not trigger-aware; it does not parse "tap target creature").
- **Missing:**
  - **Flying enforcement** in the combat resolver (human and bot).
  - A generic **landfall** event ("a land you control enters") with per-land triggers and
    simultaneous-entry ordering.
  - **Target selection filtered to "creature an opponent controls"** (the existing
    `getTargetingSpec` is permanents-only, no controller filter).
  - A first-class **tap target creature** effect.
  - **Island subtype detection** (and LKI when the land has left).
  - A **"doesn't untap during its controller's next untap step"** effect tracked per
    object, per effect, control-change aware, expiring at the correct untap step.
  - Trigger copies and source-left resolution.
  - Multiplayer opponent set.
  - The same target/effect logic in the bot seat.

---

## 9. Puppet Conjurer

- **Name / id:** Puppet Conjurer — `cc6ee904-95ca-4ec3-ad7d-ee084aa0c00f` (ALA, uncommon)
- **Cost / type:** `{1}{B}`; Artifact Creature — Human Wizard; black; 1/2; mana value 2
- **Keywords:** none
- **Oracle text:**

  > {U}, {T}: Create a 0/1 blue Homunculus artifact creature token.
  > At the beginning of your upkeep, sacrifice a Homunculus.

### Characteristics

- Black artifact creature, 1/2, mana value 2. It is a **colored artifact** (black), so it
  has a color in all zones and interacts with color-matters effects. It has one activated
  ability with a tap + mana cost and one upkeep triggered ability.

### What must be implemented

Activated ability:
- Cost: `{U}` blue mana and tap this creature. The tap is a cost; the creature must be
  untapped. It is an activated ability, not a mana ability; it uses the stack.
- Summoning sickness applies because it is a creature with a `{T}` cost: it cannot be
  activated on the turn it enters unless it has been under its controller's control
  continuously since that player's most recent turn began (or it has haste). This is the
  same rule as any creature tap ability. (Artifact creatures are creatures; being an
  artifact does not exempt them.)
- Effect: create one 0/1 blue **Homunculus artifact creature** token. The token is blue,
  an artifact and a creature, subtype Homunculus, P/T 0/1. It has no other abilities. It
  enters the battlefield, triggering ETB abilities.
- The ability can be activated at instant timing (any time the controller has priority) as
  long as the cost can be paid. If the source is destroyed in response, the token is still
  created (the ability is on the stack).
- If the ability is copied, each copy creates a token.
- Tapping is part of the cost: if the creature is tapped, it can't be activated; if it is
  untapped but summoning-sick, it can't be activated; both conditions must be false.

Upkeep trigger:
- "At the beginning of your upkeep, sacrifice a Homunculus." Triggers at the beginning of
  the upkeep step of the controller's turn ("your" = controller of Puppet Conjurer). If
  Puppet Conjurer changes controller, the new controller's upkeep triggers.
- The trigger uses the stack and can be responded to. If Puppet Conjurer leaves the
  battlefield before resolution, the trigger still resolves (source-left); its controller
  is the player who controlled it when it triggered (the player whose upkeep it is).
- On resolution, the controller sacrifices **a Homunculus** they control. "A Homunculus"
  means any permanent with the Homunculus subtype, not only the tokens created by this
  card (a Homunculus card or another Homunculus token also counts). The choice is made on
  resolution; the ability does **not target**, so shroud/hexproof/protection do not prevent
  the sacrifice. The sacrifice is mandatory if a Homunculus is available.
- If the controller controls no Homunculus at resolution, nothing happens; there is no
  penalty and no "sacrifice if able" failure.
- If the controller controls multiple Homunculi, they choose one; sacrificing is not
  optional while at least one exists.
- The sacrifice happens on resolution, not as a cost. If the Homunculus leaves in response,
  the controller chooses another or none (as applicable).
- Sacrificing triggers "whenever a creature dies" / "whenever you sacrifice" abilities.
- If the trigger is copied, each copy requires its own sacrifice (in order; if not enough
  Homunculi, later copies do nothing).

Timing/state:
- The activated ability's token is a permanent; it can be sacrificed by the upkeep trigger
  in a later upkeep. The draw engine must let the player accumulate tokens but the upkeep
  forces a sacrifice each turn, so the token count tends to stay low.
- The upkeep trigger fires every upkeep of the controller, even if there are no Homunculi
  (it just does nothing).
- If Puppet Conjurer enters during the controller's upkeep after the "beginning of upkeep"
  step has passed, the trigger does not fire that turn (it triggers only at the beginning).
- If an effect gives an extra upkeep step, the trigger fires in each upkeep step.

### Choices the seats must expose

- Human: when to activate (instant speed; before/after combat; during an opponent's turn),
  and which Homunculus to sacrifice each upkeep (including non-token Homunculi). The UI
  must show the tap/summoning-sickness legality and the available Homunculi.
- Bot: manage token count (keep a token to sacrifice, or sacrifice the least valuable
  Homunculus), use the ability at instant speed, and remember summoning sickness. The bot
  must not treat the upkeep sacrifice as optional when a Homunculus exists.
- Both seats must use the same sacrifice choice and the same token factory.

### Edge cases

- Ability used on the turn Puppet Conjurer enters: illegal due to summoning sickness (no
  haste).
- Ability used after it has been under control since the turn began: legal if untapped.
- Puppet Conjurer is tapped: can't activate; untap it first.
- Puppet Conjurer is destroyed in response to the activation: token still created.
- Upkeep trigger with no Homunculus: nothing happens.
- Upkeep trigger with one Homunculus: must sacrifice it (not optional).
- Upkeep trigger with multiple: choose one.
- The only Homunculus is a non-token Homunculus: still must be sacrificed (any Homunculus).
- The Homunculus is indestructible: sacrifice still works (sacrifice isn't destruction).
- The Homunculus is phased out: not a permanent the controller controls for sacrifice; not
  available.
- The Homunculus leaves in response: choose another or none.
- Puppet Conjurer leaves before the upkeep trigger resolves: the trigger still resolves and
  the controller (at trigger time) sacrifices.
- Puppet Conjurer changes controller before the upkeep trigger: the new controller's upkeep
  triggers (if it's their turn) and they sacrifice; if it changes after the trigger, the
  original controller sacrifices.
- Two Puppet Conjurers: each has its own upkeep trigger; resolve them one at a time; if
  there are not enough Homunculi, the later ones do nothing.
- The token is blue and an artifact creature; effects that care about blue/artifact/
  creature apply. It has 0 power; it can block and deal 0 damage; it dies to 1 damage.
- A token-doubling effect makes two tokens per activation.
- A replacement effect prevents token creation: no token; the ability still resolves.
- If the upkeep trigger is countered, no sacrifice.
- If the controller has a Homunculus but it can't be sacrificed (e.g., "can't be
  sacrificed"), the trigger does nothing for that permanent; if another is available,
  choose it.
- The upkeep trigger is not a target; it can sacrifice a Hexproof/Shroud Homunculus.

### Shared primitives needed

- **Existing to reuse:** `canActivateTapAbility`, `hasSummoningSickness` (summoning
  sickness for `{T}`), mana parser/`spendMana` for `{U}`, `parsePhaseTriggers` recognizes
  "at the beginning of your upkeep" but does not model sacrifice.
- **Missing:**
  - **Activated abilities with tap + mana costs** and full summoning-sickness/untap
    legality shared by both seats.
  - A **generic token factory** for the 0/1 blue Homunculus artifact creature.
  - A generic **upkeep trigger** with "your upkeep" scoping (controller-relative) and
    source-left resolution.
  - **Sacrifice-a-subtype** choice on resolution (any Homunculus, not only tokens), with
    no-target semantics and "do nothing if none" behavior.
  - Dies/sacrifice trigger events.
  - Bot support for activated abilities, token creation, and upkeep sacrifices.

---

## 10. H.E.R.B.I.E., Lovable Robot

- **Name / id:** H.E.R.B.I.E., Lovable Robot — `5e2f9f4c-dbdd-4da6-b08f-1f4d3fcb1328` (MSC, rare)
- **Cost / type:** `{2}`; Legendary Artifact Creature — Robot Scout; colorless; 1/1;
  mana value 2
- **Keywords:** Flying, Surveil
- **Oracle text:**

  > Flying
  > At the beginning of combat on your turn, if you've cast a noncreature spell this turn,
  > surveil 1.
  > {T}: Add {C}.
  > {1}, {T}: Add one mana of any color.

### Characteristics

- Colorless legendary artifact creature, 1/1. One triggered ability with an
  intervening-if, two mana abilities, and flying. It is a creature, so summoning sickness
  applies to its `{T}` abilities.

### What must be implemented

Flying:
- Enforced in combat for both seats: only flying/reach can block it.

Triggered ability:
- Event: **beginning of combat on your turn** (the controller's turn), i.e., the beginning
  of the beginning-of-combat step, before attackers are declared. It triggers once for each
  beginning-of-combat step on the controller's turn (including extra combat phases).
- Intervening-if: "if you've cast a noncreature spell this turn" — checked when the trigger
  would trigger and again at resolution. "You" is the controller of H.E.R.B.I.E. (the
  active player). Count spells that player has **cast** this turn, from any zone. A spell
  counts once cast even if it was later countered or didn't resolve. Copies are not cast
  and don't count. A spell that is a creature spell (including artifact creature spells)
  is not a noncreature spell; a spell that is noncreature at the time it was cast counts.
- Because the condition is monotonic (once true, it stays true for the turn), the
  resolution recheck matters mainly for correctness: if it was false at trigger time, the
  ability doesn't trigger at all, even if the player casts an instant in response. If it
  was true at trigger time, it stays true.
- On resolution, **surveil 1**: look at the top card of the controller's library; that
  player may put it into their graveyard; if they don't, it stays on top. Surveil is not
  scry (graveyard vs. bottom) and is not a draw.
- If H.E.R.B.I.E. leaves before resolution, the ability still resolves (source-left).
- If the trigger is copied, each copy surveils 1 separately (the copies have the same
  condition already satisfied).
- If the beginning-of-combat step is skipped, no trigger. If the turn has no combat phase,
  no beginning-of-combat step.

Mana abilities:
- `{T}: Add {C}.` — a mana ability. Cost: tap this creature. It produces one colorless
  mana. It does not use the stack. Summoning sickness applies because this is a creature:
  it cannot be activated the turn H.E.R.B.I.E. enters unless it has been under its
  controller's control continuously since that player's most recent turn began (or has
  haste).
- `{1}, {T}: Add one mana of any color.` — a mana ability with a mana cost plus tap. It
  produces one mana of **any of the five colors** (not colorless). The color is chosen on
  activation. It does not use the stack. Summoning sickness applies. The `{1}` can be paid
  with any mana (including colorless) before or as part of activation; the ability is a
  net color filter (spend 1 generic, get 1 colored).
- Only one `{T}` ability can be used per tap; once tapped, the other can't be used until
  untapped. Mana abilities can be activated while casting spells/activating abilities,
  including during the resolution of a spell? Mana abilities can be activated whenever the
  player has priority or is instructed to pay a cost; the exact timing model must match the
  engine's mana-ability rules.
- The colorless ability and the any-color ability are separate activated abilities; the
  engine must not merge them into one "tap for any color" (the colorless one cannot make
  colored mana; the any-color one cannot make colorless).
- If H.E.R.B.I.E. is tapped, neither mana ability can be used. If it is untapped but
  summoning-sick, neither can be used. If it has haste, both are available.
- If H.E.R.B.I.E. is not a creature at the moment (due to an effect), summoning sickness
  does not apply; the engine should check the permanent's current creature status for the
  summoning-sickness rule.

Legendary/state:
- Legendary: if a player controls two or more legendary permanents named H.E.R.B.I.E.,
  that player chooses one and the rest go to the graveyard (legend rule). Different players
  may each control one.
- Colorless card with no color identity; it can go in any Commander deck.
- If it leaves the battlefield, its mana abilities and trigger stop; effects already on the
  stack resolve.

### Choices the seats must expose

- Human: decide whether to cast a noncreature spell before combat to enable surveil; choose
  which mana ability to use (colorless vs. any color) and which color; choose the surveil
  placement (graveyard or top).
- Bot: track "cast a noncreature spell this turn" and decide whether to enable the surveil;
  use the correct mana ability for the needed color (and not expect colorless from the
  any-color ability or a color from the colorless ability); respect summoning sickness.
- Both seats must use the same per-turn cast history and the same beginning-of-combat
  trigger.

### Edge cases

- H.E.R.B.I.E. enters after the beginning of combat: no trigger that turn (unless another
  combat).
- Cast a noncreature spell in the first main phase: condition true at beginning of combat;
  surveil 1.
- Cast no noncreature spell by beginning of combat: no trigger; casting an instant in
  response to the (nonexistent) trigger does not help.
- Cast a noncreature spell that is countered: still counts (cast happened).
- Cast a creature spell only: condition false; no trigger.
- Cast an artifact creature spell: it is a creature spell; does not count as noncreature.
- Cast a noncreature artifact/enchantment/planeswalker/battle/sorcery/instant: counts.
- Extra combat phases: each beginning-of-combat step triggers; condition is already true;
  multiple surveils.
- Beginning-of-combat step skipped: no trigger.
- H.E.R.B.I.E. is destroyed in response to the trigger: the trigger still resolves; the
  controller surveils.
- Trigger copied: multiple surveils.
- Surveil 1 with an empty library: no card to look at; the player does not lose (surveil
  doesn't draw). If the library is empty, surveil does nothing.
- Surveil choice: putting the card into the graveyard can enable graveyard strategies; the
  bot must evaluate.
- Mana ability used on the turn it enters without haste: illegal (summoning sickness).
- Mana ability used while tapped: illegal.
- `{1}, {T}: Add one mana of any color` with only colorless mana available: legal (pay
  `{1}` with colorless, get a colored mana); it is a filter.
- `{T}: Add {C}` cannot produce a colored mana; the any-color ability cannot produce
  colorless.
- If an effect says "you can't cast noncreature spells this turn", the condition can't
  become true (subject to the effect).
- If a spell is cast face down (morph) as a creature spell: it is a creature spell, not
  noncreature.
- If a spell is copied, the copy isn't cast; it doesn't change the history.
- If H.E.R.B.I.E. changes controller, the "your turn"/"you've cast" refers to its current
  controller? The trigger is "on your turn" and "you've cast"; the ability's controller is
  the player who controls H.E.R.B.I.E. at the beginning of combat. If control changes
  before that, the new controller's turn/history applies; if after the trigger, the
  original controller surveils.
- Legend rule with a token copy: the legend rule applies to legendary permanents; a player
  controlling two named H.E.R.B.I.E. (including a token copy) chooses one.
- If H.E.R.B.I.E. is somehow not legendary (copy effect), the legend rule doesn't apply.

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword` (flying detection), `parseCardEffects` tags
  `surveil` and the Show Scry/Surveil modal, `parsePhaseTriggers` (not beginning of
  combat), mana pool and parser (`{2}`, `{C}`, any-color), `chosen-mana`/`filtered-mana`
  patterns for any-color/colorless (but not this exact "{1}, {T}" combination).
- **Missing:**
  - A real **beginning-of-combat step** and trigger event.
  - **Per-turn cast history** ("cast a noncreature spell this turn") with intervening-if.
  - **Surveil** as a shared effect (human and bot), including empty-library behavior.
  - **Mana abilities** on a creature with `{T}` and summoning sickness: "{T}: Add {C}" and
    "{1}, {T}: Add one mana of any color" (the latter is a mana ability with a mana cost).
  - Correct **colorless vs. colored** mana production separation; the bot's fixed colored
    pool needs a colorless/any-color model.
  - **Flying enforcement** in the combat resolver.
  - Legend-rule handling for legendary permanents (including token copies).
  - The same trigger/mana logic in the bot seat.

---

## Cross-slice notes (not additional rows)

These ten cards stress the same missing core repeatedly: X-cost provenance, any-target
damage with caps, a generic token factory (Bird, Homunculus, Fractal, Clue), typed
counters, planeswalker/ability-granting, layer-based continuous effects, event-driven
triggers with intervening-if and LKI, activated abilities with composite costs at instant
speed, secret voting, search-and-cast, and mana abilities. Implementing any one card in
isolation by name would create a second rules path; the shared primitives above are the
only acceptable route for both the human and bot seats.
