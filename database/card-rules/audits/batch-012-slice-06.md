# Batch 12 — slice 06 audit (data rows 1151–1160)

Read-only audit. No application code, ledger row, parser or test was changed. The only
artifact produced is this file. Each section records what 100% rules support would
require for the human tabletop seat (**H**) and the bot seat (**B**). An audit is not an
implementation and must never be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1151–1160 excluding
  the header (batch 12, slice 6; CSV lines 1152–1161). Exactly these ten rows, no
  neighbours. All ten rows carry `batch = 12` and `status = pending` at audit time.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from the project root. Name, mana cost, CMC, type line, Oracle text,
  colors, color identity, P/T, loyalty, rarity, set, collector number and keywords were
  read from that table by `scryfall_id`. All ten resolved to exactly one row; no
  duplicates, no misses.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver for every ability, choice, target and timing
  gate. A divergence is a rules bug even when it produces plausible play.
- **Verification discipline:** an `audited` row only records that the Oracle text was
  read and the required mechanics were written down. It does not mean any of it exists.
  All ten rows stay `pending` after this file; nothing here promotes a row.
- **Status note:** `pending` in the ledger only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` does not imply it
  is supported.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 1151 | 12 | Choco-Comet | `8d8d3903-a7f4-4cd8-8d29-b4a173e4fbb2` | FIN 132, uncommon |
| 1152 | 12 | Mutagen Connoisseur | `4a84b6d7-3944-4223-ac16-aa5e59ac84cb` | MOM 248, uncommon |
| 1153 | 12 | Summoner's Bond | `c4f16145-1ace-48a9-bd98-b0aea3e4bf62` | CN2 11, uncommon |
| 1154 | 12 | Corridor Monitor | `df3f6598-18a7-472d-8d05-715203379089` | 2XM 46, common |
| 1155 | 12 | Kolaghan Forerunners | `2c56a8de-8ae8-4672-8119-9e6a1f4cf5cd` | DTK 144, uncommon |
| 1156 | 12 | Frilled Oculus | `d9f3a08f-403e-4d6c-87c7-add8170bde8b` | GTC 35, common |
| 1157 | 12 | Lace with Moonglove | `753434b3-8a58-4b4b-94f8-1b33c0ce92bf` | CN2 184, common |
| 1158 | 12 | Devastating Mastery | `3b6be019-29b9-4c81-9899-aefeaf9cc977` | STX 14, rare |
| 1159 | 12 | Dauthi Horror | `7c41afe6-7eed-4cf5-9bbb-ccc9f82cb4fa` | CLB 748, common |
| 1160 | 12 | Dream Spoilers | `4efd1963-fe71-42c1-8ad7-53fd80145ca6` | WOE 85, uncommon |

## Catalog gaps and special-format caveats (recorded, not worked around)

- The `cards` table stores one row per printing with a single `oracle_text`,
  `type_line`, `mana_cost`, `power`, `toughness`, `loyalty`, `colors`, `color_identity`
  and `keywords`. It has **no** fields for layout or faces, transformed/face-down status,
  token definitions or token ability text, alternative costs, X values, ability objects,
  once-per-turn activation history, chosen card names, hidden/secret choices, or
  per-permanent status. Everything below that needs one of those is called out.
- **Mutagen Connoisseur's keywords include `Transform`, but the row stores only the front
  face** (`Creature — Vedalken Mutant`, 0/5, front Oracle text). There is no back-face
  type line, P/T or text anywhere in the catalog row. If this printing is a transforming
  double-faced card, a transform cannot be executed from the catalog alone; the engine
  must either receive the back face or treat the transform as unsupported. Do not infer
  the back face from the front-face string.
- **Summoner's Bond is a Conspiracy card** (`type_line` = `Conspiracy`, no mana cost,
  CMC 0). It is not cast; it starts the game face down in the command zone and uses the
  **double agenda** mechanic (two secret card names). The catalog has no storage for
  conspiracies, face-down/secret state or chosen names. Conspiracies are not legal in
  ordinary constructed play, but if one is dealt into a game it must behave as described
  here; a silent no-op is a rules bug.
- **Choco-Comet's token has its own triggered ability** (“Whenever a land you control
  enters, this token gets +1/+0 until end of turn.”) embedded in the parent card's Oracle
  text. The catalog has no token template for a 2/2 green Bird with that ability, and
  `buildTokenCard` cannot build it.
- **Devastating Mastery's alternative cost** (`{2}{W}{W}`) lives only in the Oracle text;
  `mana_cost` is the full cost `{2}{W}{W}{W}{W}` and `cmc` is 6. The engine must parse
  and offer the alternative cost separately and carry a “was the alternative cost paid”
  flag from casting to resolution.
- **Kolaghan Forerunners' power is `*`** in the catalog. `getEffectiveCreaturePower`
  parses `*` as 0, so today the card is a 0/3, not a characteristic-defining power.
- **Dauthi Horror and Lace with Moonglove need keyword enforcement**, not labels:
  shadow, deathtouch, flying, vigilance, trample and dash exist only as text/keyword
  matches. No combat step, blocking model, damage assignment or keyword grant enforces
  them.
- **Several rows come from nonstandard products.** Summoner's Bond is a Conspiracy
  draft card; Dauthi Horror is a Commander Legends reprint; the rest are ordinary
  printings. A format-legality flag may exclude some of them, but if they are dealt into
  a game the rules above remain the target.

## Shared primitive inventory (observed in this tree)

“Existing” is reusable, “Partial” is a card- or seat-specific approximation, “Missing”
must be built once and shared by both seats. Every claim below was read from the current
tree, not assumed.

### `resources/js/lib/mtgRules.ts` (901 lines)

- `parseManaCostDetailed` splits on `//`, parses the front face, and handles generic,
  the five colors, `{C}`, `{X}` (sets `hasX` but never chooses or spends X), ordinary
  hybrid `{W/U}`, two-brid (`{2/W}` folded into generic) and Phyrexian (`{W/P}` counted
  as one colored pip). There is no alternative cost, no additional cost, no chosen X
  payment, and no “pay 2 life” option.
- `getManaCostTotal` counts the parsed cost; X contributes 0. `canPayMana` / `spendMana`
  / `trySpendMana` spend a parsed printed cost from a `ManaPool` by totals and colors.
  They do not tap creatures, sacrifice permanents, discard cards or pay life as costs.
- `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
  `counters`, floored at 0. `*` parses to 0. There is no typed counter store, no layer
  system, no characteristic-defining power and no continuous “until end of turn”
  modifier list.
- `cardHasKeyword` is a case-insensitive text/keyword-column matcher. It answers “does
  the text mention this word”, not “is this permanent's current ability set …” and it
  enforces nothing.
- `isInstantSpeed` / `isPermanentCard` / `isEquipment` / `isPlaneswalker` /
  `isTreasure` / `isTokenCard` are classifiers that split on `//` and use the front
  face. They do not model transformed, face-down or copied status.
- `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
  `canActivateTapAbility` and `doesAttackTapCard` model tapped/sick/Defender at a
  coarse level; they are not a combat engine and do not know flying, vigilance, shadow
  or trample.
- `getTargetingSpec` expresses only destroy/exile/bounce/fixed-damage for instant and
  sorcery cards, against permanents. It cannot express “any target”, “target artifact or
  creature you control”, “up to one target creature an opponent controls”, a mass effect
  or an opponent-chosen effect.
- `parsePhaseTriggers` recognises upkeep/end-step sentences and extracts only fixed
  draw/life/scry/proliferate. It is display-only, is never put on the stack and does not
  extract ETB, cast, landfall, attack or delayed triggers.
- `parseCardEffects` is a text tagger, not a resolver: `draw`, `gain_life`, `lose_life`,
  `scry`, `surveil`, `tutor`, `create_token`, `proliferate`, a flat `damage`, a flat
  `destroy_or_exile_target` and `counter_spell`. It is zone-, trigger-, duration-,
  mode- and source-blind. It will mis-tag several cards in this slice (detailed per
  card).

### `resources/js/lib/cardRules/*`

Narrow, card-specific modules: `battlefield-entries`, `bloom-tender`, `chosen-mana`,
`equipment`, `filtered-mana`, `fixed-mana`, `land-search`, `mana-activation`,
`recursion-power`, `restricted-mana`, `rhonas`, `trigger-stack`, `xenagos` (plus
co-located tests).

- `trigger-stack` models `PendingTrigger`/`StackEntry`/`apnapOrder`/`putTriggersOnStack`
  for triggered abilities only. It explicitly does not model targets, intervening-if,
  copies, delayed triggers or replacement effects, and it is not wired into either seat.
- `equipment` prices an Equip cost and grants only equipped-creature keywords; it does
  not model P/T modification or other attachments.
- `land-search` models a basic-land search and leaves the shuffle to the caller. There is
  no general “search for a named creature card, reveal, shuffle” flow.
- `mana-activation`, `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana` are
  mana-source helpers, not a general activated-ability or cost engine.

### `resources/js/pages/Tables/Show.tsx` (3862 lines)

- `TabletopCardItem` (imported from `ScryModal.tsx`) is `{ uid, card, finish, tapped,
  counters, summoningSick? }`. The one scalar `counters` is reused for +1/+1 counters
  and planeswalker loyalty. There is no counter kind and no per-permanent status such as
  transformed.
- Zones exist: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`,
  plus a manual `stack`. `commandZone` is a plain card list with no conspiracy or
  face-down semantics.
- `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (on the caster only),
  `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate`, and logged
  destroy/exile/bounce/damage. Damage subtracts from the first living opponent, not a
  chosen player target. `destroy_or_exile_target` only logs unless the separate
  single-target UI is used. There is no untap effect, no mass destroy, no return-to-hand,
  no opponent choice, no alternative cost, no X choice and no cast-time flag.
- `buildTokenCard(name, isTreasureToken, uid)` hardcodes either a Treasure artifact or a
  white 1/1 Spirit Soldier. Every other descriptor (including a 2/2 green Bird with a
  landfall trigger) is discarded or turned into a white 1/1.
- `create_token` sets `summoningSick` on the new permanent when `strictRules`; token
  abilities are never created.
- There is no state-based-action pass, no owner-vs-controller tracking, no continuous
  effect list, no durations, no layered P/T, no counter kinds, no keyword grants, no
  delayed triggers, no phase-trigger engine, no attachment model, no transform action
  and no library-search reveal/shuffle flow.
- Combat is attack-only: `attackingUids` plus one `selectedCombatTarget` opponent. There
  is no declared-blocker state, no blocking-creature identity, no damage step, no
  first-strike step and no enforcement of flying, trample, shadow or deathtouch.
  `untapAll` is a sandbox helper that returns early in `strictRules`.

### `resources/js/lib/botEngine.ts` (1270 lines)

- `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
  `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`, `poison`,
  `floatingMana`, commander data and elimination. `botPower`/`botToughness` = parsed
  integer + scalar counters.
- The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows; its
  spells are reduced to `draw | ramp | removal | burn`. It has no cast triggers, no
  triggered-ability stack, no priority, no tokens with abilities, no keyword grants, no
  typed counters, no layers, no alternative or dash costs, no X choice, no
  transformed/face-down status, no secret choices and no library search.
- Combat is the aggregate `defendAgainst` heuristic (flying + lifelink + deathtouch on
  the blocker check). There is no real declare-blockers step, shadow, vigilance,
  trample or damage assignment; a blocking creature's identity is not retained.

### `src/game/mod.rs` (473 lines)

- An experimental Rust rules core, explicitly “not yet connected to persisted tables or
  the user interface”. `CardDefinition` has only `BasicLand`, `VanillaCreature` and
  `Unsupported`; `Command` has only `PlayLand`, `TapLand`, `CastCreature`,
  `PassPriority`. There are no effects, keywords, triggered abilities, tokens or
  alternative costs. None of this slice is supported by it, and it does not share a
  resolver with either JS seat.

## Slice-level missing primitives (shared by both seats)

- **X-cost choice and payment.** A cast-time X (0 allowed) tied to the mana payment,
  carried to resolution; `cmc` must stay the printed value. Needed by Choco-Comet.
- **“Any target” target set and damage routing.** Player (life loss), creature (marked
  damage), planeswalker (loyalty), battle (defense), with prevention, protection,
  hexproof/shroud/ward, lifelink and infect on the source. Needed by Choco-Comet.
- **Layer system with durations.** Layer 7a characteristic-defining power, layer 7c
  P/T modifiers, layer 6 ability grants, timestamps, “until end of turn” cleanup, and
  recomputation on control/zone/type/attachment changes. Needed by Mutagen
  Connoisseur, Kolaghan Forerunners, Frilled Oculus, Lace with Moonglove and Dream
  Spoilers.
- **Triggered-ability engine with targets, conditions and source liveness.** ETB, cast,
  landfall, delayed return, “whenever you cast a spell during an opponent's turn”, up-to
  targets, per-target legality, control snapshots and “does the source still exist”
  checks. Needed by Choco-Comet, Summoner's Bond, Corridor Monitor, Kolaghan
  Forerunners and Dream Spoilers.
- **Activated-ability engine with costs and a once-per-turn-per-object gate.** A real
  stack object, cost payment, response window and a per-object activation record that
  resets each turn. Needed by Frilled Oculus.
- **Untap-as-effect.** A tap-state write that is not a cost, with prevention and a
  “becomes untapped” event. Needed by Corridor Monitor.
- **Alternative costs with cast-time flags.** Dash and Devastating Mastery's
  `{2}{W}{W}`; record which cost was paid, keep mana value unchanged, and expose the
  choice to both seats. Needed by Kolaghan Forerunners and Devastating Mastery.
- **Keyword-enforcing combat.** Real declare-blockers, shadow, flying/reach, vigilance,
  trample, deathtouch, first/double strike and damage assignment. Needed by Mutagen
  Connoisseur, Kolaghan Forerunners, Lace with Moonglove and Dauthi Horror.
- **Per-permanent transformed status.** A status independent of “has a back face”,
  changed only by a transform action, readable by continuous effects. Needed by Mutagen
  Connoisseur.
- **Token templates with abilities.** A 2/2 green Bird with a landfall trigger. Needed by
  Choco-Comet.
- **Secret-choice and face-down state, with command-zone conspiracies.** Two hidden card
  names per conspiracy, reveal as a special action, and hidden information that the bot
  must not read. Needed by Summoner's Bond.
- **Library search with reveal, shuffle and fail-to-find.** Generic named-card search,
  not just basic lands. Needed by Summoner's Bond.
- **Mass destroy and return-to-owner's-hand, with an opponent choice.** Needed by
  Devastating Mastery.
- **Multiplayer “an opponent chooses” flow.** The caster selects an opponent; that
  opponent makes the choice; the other seat must be the one deciding. Needed by
  Devastating Mastery.

---

## 1151. Choco-Comet

- **scryfall_id:** `8d8d3903-a7f4-4cd8-8d29-b4a173e4fbb2`
- **Name:** Choco-Comet (FIN 132, uncommon; Final Fantasy)
- **Cost / CMC:** `{X}{R}{R}` / 2 (X is not part of the printed mana value)
- **Type line:** Sorcery
- **Colors / identity:** red / `R`
- **P/T / loyalty:** — / —
- **Keywords (catalog):** none
- **Oracle text:**

  > Choco-Comet deals X damage to any target.
  > Create a 2/2 green Bird creature token with “Whenever a land you control enters, this token gets +1/+0 until end of turn.”

### What must be implemented

1. **X is chosen and paid at cast time.** The controller announces X (0 or more) while
   casting, before targets, and pays `{X}` plus `{R}{R}`. X is not a mana value: the
   spell's mana value stays 2 and its color stays red. X can be 0; the spell is still
   cast, still requires a legal target and still resolves (dealing 0). If the cost cannot
   be paid for the chosen X, the cast is illegal; the engine must not pick X for the
   player or default it to a fixed number.
2. **“Any target” damage.** A single target chosen at cast, rechecked at resolution:
   any player (including the caster), any creature, any planeswalker or any battle. A
   noncreature, non-planeswalker, non-battle permanent is not a legal target, and a
   spell is not a target. Protection from red prevents the damage but does not make the
   target illegal; hexproof/shroud/ward apply to targeting as usual. The damage is dealt
   by the spell, so damage prevention, “damage can't be prevented”, lifelink/infect on
   the spell (if granted) and damage triggers apply. Routing: a player loses life; a
   creature gets marked damage (deathtouch if granted makes any positive amount lethal);
   a planeswalker loses that many loyalty counters; a battle loses defense counters.
3. **The target is not dependent on X.** With X = 0 the spell still targets and resolves,
   dealing 0. If the target is illegal at resolution, the whole spell fails to resolve
   (CR 608.2b): no damage and **no token**.
4. **Create the Bird token after the damage.** On resolution, if the spell still
   resolves, create one 2/2 green Bird creature token controlled by the spell's
   controller, then shuffle nothing (no library interaction). The token is a creature
   with exactly the printed characteristics: green, 2/2, type Bird, and the granted
   triggered ability. It is not a Treasure and not a Spirit Soldier; the current
   `buildTokenCard` cannot build it.
5. **The token's own triggered ability.** “Whenever a land you control enters, this
   token gets +1/+0 until end of turn.”
   - It triggers once per land that enters the battlefield under the token controller's
     control, from any entry path (played land, ramp, blink, token land). Lands entering
     under another player's control do not trigger it.
   - Multiple lands entering simultaneously produce one trigger per land, not one
     trigger for the group.
   - The trigger goes on the stack with no targets and can be responded to. It resolves
     even if the token has left the battlefield, but the pump can only apply while the
     token is still on the battlefield.
   - The pump is `+1/+0` in layer 7c, not a counter; it cannot be proliferated and does
     not trigger counter-placement effects. Multiple triggers stack. It ends at cleanup
     of the current turn.
   - “You” is the token's controller at the time the trigger resolves; if the token
     changes controller, the new controller's lands are the ones that count from then on,
     and the trigger's controller is the token's controller when it triggered.
6. **Copies.** A copy of the spell copies the chosen X and the target (unless the copy
   effect says otherwise), deals X damage and creates its own Bird token. A copy is not
   cast; it never pays a cost.

### Choices the seats must expose (H / B)

- **H:** the value of X; the single “any target”; whether to point the damage at a
  player, creature, planeswalker or battle; whether to pay a large X or a small one.
- **B:** must choose X through the same cost gate, choose the same any-target set, and
  create the same token. The bot must not assume a fixed X, must not skip the token, and
  must not apply damage to the first opponent as a shortcut. It must later use the same
  landfall trigger for the token, not a bot-only “grows over time” heuristic.
- Neither seat may deal damage without choosing/paying X, treat the token pump as a
  counter, or trigger the token on a land entering under the wrong controller.

### Edge cases

- X = 0: still cast, still targets, 0 damage, token still created.
- Target becomes illegal in response: spell fizzles; no damage and no token.
- Target is a player at X or less life: that player loses after resolution; the token is
  still created first (the game ends only after state-based actions).
- Target is a planeswalker: loyalty counters are removed; if it reaches 0 it is put into
  the graveyard as an SBA; the token is still created.
- Target is a battle: defense counters are removed; defeat rules apply; token created.
- Damage is prevented: target is still legal; token is still created.
- Target is a creature with protection from red: targeting is legal (protection does not
  prevent targeting), damage is prevented; token created.
- Token created, then a land enters later the same turn: trigger, +1/+0.
- Two lands enter at once: two triggers, +2/+0.
- A land enters under an opponent: no trigger for this token.
- The token dies before its landfall trigger resolves: no pump (source gone).
- The token changes controller before a land enters: the new controller's lands count.
- Two Bird tokens: each has its own trigger; two lands entering give each +1/+0 (four
  triggers total, two per token).
- Copy of the spell: separate token and separate damage; X is copied.
- The spell is countered: no damage, no token.
- The token is a token: it ceases to exist if it leaves the battlefield; its pump does
  not persist across zones.

### Shared primitives needed

- **[new]** Cast-time X choice tied to mana payment, carried to resolution, with mana
  value unchanged.
- **[new]** “Any target” target set and damage routing (player/creature/planeswalker/
  battle) with prevention, protection, hexproof/shroud/ward and damage triggers.
- **[new]** Token template for a 2/2 green Bird with a landfall triggered ability.
- **[new]** Landfall trigger (“a land you control enters”, one per land), trigger stack,
  control snapshot at resolution, and source liveness.
- **[new]** Layer 7c `+1/+0` until end of turn with a real cleanup duration.
- **[partial]** `parseManaCostDetailed` sets `hasX` but never chooses or spends X;
  `parseCardEffects` tags the flat damage but not X or the token's ability;
  `buildTokenCard` supports only Treasure and a white 1/1 Spirit Soldier.

---

## 1152. Mutagen Connoisseur

- **scryfall_id:** `4a84b6d7-3944-4223-ac16-aa5e59ac84cb`
- **Name:** Mutagen Connoisseur (MOM 248, uncommon; March of the Machine)
- **Cost / CMC:** `{1}{G}{U}` / 3
- **Type line:** Creature — Vedalken Mutant
- **Colors / identity:** green and blue / `G,U`
- **P/T / loyalty:** 0/5 / —
- **Keywords (catalog):** Flying, Vigilance, Transform
- **Oracle text:**

  > Flying, vigilance
  > This creature gets +1/+0 for each transformed permanent you control.

### What must be implemented

1. **Flying and vigilance are enforced abilities.** Flying restricts blocking: only a
   creature with flying or reach may block it, and it may block only creatures with
   flying or reach (absent other effects). Vigilance means attacking does not tap it;
   the declare-attackers step must not tap it, and it can still block later in the same
   turn.
2. **The static bonus is a dynamic layer 7c effect, not counters.** Power = 0 + one for
   each **transformed permanent you control**; toughness stays 5. It is recomputed
   continuously as permanents transform, enter, leave, change control or lose
   transformed status. It is not a +1/+0 counter, cannot be proliferated, and does not
   trigger counter placement. Multiple bonus sources stack; P/T-setting effects in layer
   7b override it; counters apply after it.
3. **“Transformed permanent” is a status, not “has a back face”.** A permanent is
   transformed if it is a double-faced permanent with its back face up. Modal
   double-faced permanents and melded permanents are **never** transformed, no matter
   which faces are up. A face-down permanent is face down, not transformed; a permanent
   that transformed and later transformed back is no longer transformed. The engine needs
   a per-permanent status derived from the face actually up, not a guess from the layout.
4. **“You control” is evaluated continuously.** The count uses the controller of Mutagen
   Connoisseur at the time the characteristic is needed. If it changes controller, the
   bonus is recomputed from the new controller's transformed permanents. If Mutagen
   Connoisseur itself is transformed, it counts itself.
5. **The count includes any permanent type.** A transformed artifact, enchantment,
   planeswalker, battle or land counts; it need not be a creature. Tokens cannot
   transform in the ordinary sense; a token copy of a transforming double-faced card
   must not be counted as transformed unless the engine explicitly grants it that
   status.
6. **Front-face-only catalog data.** The catalog row has `keywords` including
   `Transform` but only the front-face type line, P/T and text. A transform action for
   this printing needs back-face data that is not in the catalog. If the engine cannot
   supply it, transforming this card must be an explicit unsupported action, not a
   guessed merge.
7. **No triggers, no targets.** The ability is static; it never goes on the stack and
   cannot be responded to. Its value can change mid-combat as permanents transform or
   die.

### Choices the seats must expose (H / B)

- **H:** whether to attack or block with it (flying/vigilance); whether to transform it
  if a legal transform action exists; how to sequence transforms and other permanents
  that affect the count.
- **B:** must use the same transformed status and the same dynamic count, including its
  own transformed status and the controller's permanents. The bot must not compute “one
  per double-faced card in play”, must not count opponents' transformed permanents, and
  must not treat the bonus as a counter.
- Neither seat may apply the bonus before transforms resolve, ignore vigilance when
  attacking, or block/be blocked as if flying were not present.

### Edge cases

- No transformed permanents: 0/5.
- Mutagen Connoisseur itself transformed: it counts, so at least 1 power (plus others).
- One transformed permanent that changes controller: the bonus recomputes for both
  players.
- A transformed permanent leaves the battlefield: the count drops immediately.
- A permanent transforms back: it stops counting.
- A modal double-faced permanent with its back face up: **never** transformed; do not
  count it.
- A face-down permanent: not transformed.
- A token copy of a transforming double-faced card: not a transformed permanent unless
  explicitly given that status.
- Count includes a transformed noncreature permanent (artifact/enchantment/land).
- A -1/-1 counter or a layer 7c shrink applies after the dynamic power; it can reduce
  power below the count.
- A layer 7b effect that sets power overrides the dynamic power; counters then apply.
- The creature loses all abilities (e.g., Vraska's −2): the static ability is gone and
  the creature's power is 0.
- Marked damage: toughness remains 5; damage does not reduce the count.
- Flying + vigilance: attacking does not tap it, so it can block later.
- A blocker with reach but no flying can block it; a blocker with flying can block it.
- It can block a creature with flying or reach; it cannot block a ground creature.
- Two Mutagen Connoisseurs: each counts the same transformed permanents independently.
- The back-face data is unavailable: transforming must not silently produce a guessed
  permanent.

### Shared primitives needed

- **[new]** Per-permanent transformed status derived from the face actually up; modal
  double-faced and melded permanents never count.
- **[new]** Layer 7a/7c continuous P/T with a dynamic count recomputed on zone, control
  and status changes.
- **[new]** Flying/reach and vigilance enforcement in the combat step.
- **[new]** Back-face data for transforming double-faced printings, or an explicit
  unsupported-transform path.
- **[partial]** `cardHasKeyword` can find `Flying`, `Vigilance` and `Transform` in the
  text/keyword column but enforces none; `getEffectiveCreaturePower` cannot compute a
  dynamic count; `parseCardEffects` has nothing for this static ability.

---

## 1153. Summoner's Bond

- **scryfall_id:** `c4f16145-1ace-48a9-bd98-b0aea3e4bf62`
- **Name:** Summoner's Bond (CN2 11, uncommon; Conspiracy: Take the Crown)
- **Cost / CMC:** none / 0 (a Conspiracy card; it is never cast)
- **Type line:** Conspiracy
- **Colors / identity:** colorless / — (empty)
- **P/T / loyalty:** — / —
- **Keywords (catalog):** Hidden agenda, Double agenda
- **Oracle text:**

  > Double agenda (Start the game with this conspiracy face down in the command zone and secretly choose two different card names. You may turn this conspiracy face up any time and reveal those names.)
  > Whenever you cast a creature spell with one of the chosen names, you may search your library for a creature card with the other chosen name, reveal it, put it into your hand, then shuffle.

### What must be implemented

1. **Conspiracy object in the command zone.** Summoner's Bond is a conspiracy: it is
   never put into a deck and cannot be cast. As the game begins the owner puts any number
   of conspiracies from their card pool into the command zone; this is the only moment
   they can do so. The card is colorless, has no mana cost, and starts face down because
   it has hidden/double agenda. It is not a permanent on the battlefield and never enters
   through normal play.
2. **Double agenda: two secret, different card names.** The owner secretly names two
   **different** card names **as the game begins**, while putting the conspiracy into the
   command zone — not when it is turned face up. Each name must be a Magic card; a token
   name is illegal. The choice is hidden from opponents. Both seats need a secret
   per-object choice store, and a bot must not be able to read the human seat's chosen
   names; a bot that peeks is an information-parity bug, not a convenience. Choosing the
   same name twice is illegal.
3. **Face down, face up, and the ability gate.** The conspiracy starts face down with its
   names secret. A conspiracy's static and triggered abilities function only while it is
   **face up** in the command zone. Turning it face up is a special action the owner may
   take any time they have priority; it does not use the stack and cannot be responded
   to. Once face up, both chosen names become public. Critically, the conspiracy must
   already be face up when the trigger condition is met; turning it face up afterward
   does not create a trigger. Revealing is not a sacrifice, discard or zone change. At
   the end of the game any still-face-down conspiracies must be revealed.
4. **The cast trigger.** “Whenever you cast a creature spell with one of the chosen
   names, …” triggers when the face-up conspiracy's controller casts a creature spell
   whose name is one of the two chosen names. It triggers on casting, goes on the stack
   above the spell, and **resolves before the creature spell that caused it to trigger**.
   It still happens even if the creature spell is later countered. Any cast counts (from
   hand, from exile or graveyard with permission, etc.); a copy of a spell is not cast and
   does not trigger it. The trigger knows which chosen name matched, and the other name
   is the search target.
5. **The search is optional and hidden-zone.** On resolution the controller may search
   their library for a creature card with the **other** chosen name, reveal it, put it
   into their hand, then shuffle. “You may” means the controller can decline entirely.
   If they search, they may fail to find even if such a card exists; a search is still
   followed by a shuffle (unless the ability is replaced). The found card is revealed,
   so it becomes public, then goes to hand. If the library is empty, the search fails and
   the shuffle is a no-op.
6. **The searched card must be a creature card with the other name.** Its current type
   in the library must be a creature card; a noncreature card with that name is not
   findable. The two chosen names cannot be the same, so “one chosen name” and “the other
   chosen name” are always distinct.
7. **Multiple conspiracies.** If a player has more than one copy of Summoner's Bond,
   each has its own two chosen names and each triggers independently on the same cast if
   its own names match.

### Choices the seats must expose (H / B)

- **H:** the two secret different names at game start; when to turn the conspiracy face
  up and reveal them (it must be face up before the matching creature spell is cast);
  on each trigger, whether to search and which legal card to take (or to fail to find).
- **B:** must make the same secret choice without seeing the human's names, must turn the
  conspiracy face up before the matching cast if it wants the trigger, use the same
  “other name” pairing, and use the same optional-search/fail-to-find rules. The bot must
  not choose its names based on the human's hidden choices and must not search for cards
  it is not allowed to see.
- Neither seat may trigger while the conspiracy is face down, choose the same name twice,
  search for the matched name instead of the other, reveal a card and then leave it in the
  library, or skip the shuffle after a search.

### Edge cases

- The same name chosen twice: illegal; the choice must be rejected.
- A named token instead of a card: illegal; the choice must be rejected.
- A chosen name is not in the deck: the trigger still fires; the search fails; shuffle
  happens if the controller chose to search.
- The controller casts a creature spell with chosen name A: search for name B; casting
  a spell with name B searches for name A.
- The spell is countered: the trigger still happened and still resolves.
- The spell is a copy (not cast): no trigger.
- The controller casts a noncreature spell with a chosen name: no trigger (“creature
  spell”).
- An opponent casts a creature spell with a chosen name: no trigger (“you cast”).
- The conspiracy is still face down when the matching creature spell is cast: no trigger;
  turning it face up afterward does not create one.
- The conspiracy is turned face up before the matching cast: the trigger works and
  resolves before the creature spell.
- The conspiracy is turned face up after the trigger would have happened: too late; no
  trigger.
- The controller controls no library or an empty library: search fails; shuffle no-op.
- The controller declines the search: no reveal, no shuffle from this ability.
- The controller searches and fails to find: still shuffles.
- The found card is revealed, then goes to hand; the reveal is public information.
- Two Summoner's Bonds with overlapping names: each trigger that matches resolves
  separately; each searches for its own “other” name.
- A card changes zones (e.g., a creature card in the library is exiled in response): the
  search sees the library at resolution.
- A conspiracy cannot be moved out of the command zone by normal play; if an effect
  moves it, its face-up status and ability gate must be re-evaluated.
- At the end of the game, still-face-down conspiracies are revealed to all players.
- Conspiracy cards are not legal in ordinary constructed; if excluded by a format flag,
  that exclusion must be explicit, not a silent no-op.

### Shared primitives needed

- **[new]** Conspiracy/command-zone object model: never in a deck, put into the command
  zone as the game begins, never cast, starts face down, and abilities function only
  while face up; reveal is a special action.
- **[new]** Hidden per-object choices (two different card names) with a hard separation
  between the two seats; the bot policy must receive only its own choice.
- **[new]** Cast-trigger engine with name matching, “you cast”, and a spell object that
  remembers it was cast (copies do not).
- **[new]** Generic library search: named creature card, reveal, put into hand, shuffle,
  optional search, fail-to-find, and hidden-zone filtering.
- **[partial]** `land-search` is a basic-land-specific search; `Show.tsx` has a
  `commandZone` card list and a generic `tutor` flag but no conspiracy or secret state;
  `parseCardEffects` would tag the search as a generic tutor and knows nothing about the
  agenda names.

---

## 1154. Corridor Monitor

- **scryfall_id:** `df3f6598-18a7-472d-8d05-715203379089`
- **Name:** Corridor Monitor (2XM 46, common; Double Masters)
- **Cost / CMC:** `{1}{U}` / 2
- **Type line:** Artifact Creature — Construct
- **Colors / identity:** blue / `U`
- **P/T / loyalty:** 1/4 / —
- **Keywords (catalog):** none
- **Oracle text:**

  > When this creature enters, untap target artifact or creature you control.

### What must be implemented

1. **ETB trigger from every entry path.** The ability triggers whenever Corridor
   Monitor enters the battlefield — cast, reanimated, blinked, token copy, put onto the
   battlefield — not when it is cast. It goes on the stack after entry and can be
   responded to or countered (e.g., Stifle).
2. **Single target with a control restriction.** The target must be an **artifact or
   creature you control** (the trigger controller's). The union is intentional: an
   artifact creature qualifies once, an artifact noncreature qualifies, a nonartifact
   creature qualifies. The target is chosen when the trigger is put on the stack and
   must be legal then. If there is no legal target, the trigger is not put on the stack
   at all.
3. **Resolution-time legality.** The target is rechecked on resolution. If it has left
   the battlefield, stopped being an artifact or creature, or changed controller so it
   is no longer “you control”, the ability does nothing (single target, no partial
   resolution). If it is still legal, untap it.
4. **Untap is an effect, not a cost.** It is not a targeting cost and not a tap-cost
   payment. An already-untapped permanent is a legal target and the untap is a no-op.
   “Can't become untapped” effects prevent it. Untapping does not grant haste and does
   not remove summoning sickness; a creature that entered this turn is still summoning
   sick after being untapped. Untapping does not remove an attacking or blocking creature
   from combat. It does fire “when this becomes untapped” triggers.
5. **It can target itself.** Corridor Monitor is an artifact creature, so if it entered
   tapped (e.g., via an “enters tapped” effect) it can untap itself. If it entered
   untapped, targeting itself is legal but the untap does nothing.
6. **No other effects.** The card has no static bonus and no other triggered or
   activated ability. Its 1/4 body is otherwise vanilla for this audit.

### Choices the seats must expose (H / B)

- **H:** which artifact or creature they control to untap (including Corridor Monitor
  itself); the target must be chosen if any legal target exists, and the choice can be
  made with the board state after responses.
- **B:** must use the same target legality and the same untap effect. The bot must not
  untap a permanent for free without the trigger, must not untap an opponent's permanent,
  and must not treat the untap as granting haste.
- Neither seat may skip the trigger on a non-cast entry, untap a permanent it does not
  control, or remove an attacker from combat by untapping it.

### Edge cases

- No artifact or creature you control at trigger time: the trigger is not put on the
  stack.
- Target becomes illegal in response: the ability resolves and does nothing.
- Target changes controller in response: it is no longer “you control”; no untap.
- Corridor Monitor enters tapped: it can target itself and untap.
- Corridor Monitor enters untapped: targeting itself is a legal no-op.
- Target is already untapped: legal; nothing changes.
- Target is a summoning-sick creature: untapping does not let it attack or use `{T}`.
- Target is an attacking creature: untapping it does not remove it from combat or
  change its attacking status.
- Target is a blocking creature: untapping it does not remove it from combat.
- “Can't become untapped” effect: the untap does not happen; the ability still resolved.
- “Whenever this becomes untapped” trigger: it fires when the untap actually happens.
- Target is an artifact noncreature (mana rock): legal; untapping lets it be used again.
- Target is a token artifact or token creature: legal.
- Two Corridor Monitors enter: two triggers, each with its own target.
- The ETB trigger is countered: no untap.
- Reanimated/blinked Corridor Monitor: the trigger still fires.

### Shared primitives needed

- **[new]** ETB trigger object with a single target, target selection at trigger time
  and resolution-time recheck.
- **[new]** Untap-as-effect with prevention, a “becomes untapped” event and no
  summoning-sickness/haste side effects.
- **[new]** “Artifact or creature you control” union target with a control check at
  resolution.
- **[partial]** `Show.tsx` tracks `tapped` and can render it, but has no untap effect and
  `untapAll` is a sandbox helper that returns early in `strictRules`; `getTargetingSpec`
  only handles instant/sorcery permanent targets and cannot express this ETB target;
  `parseCardEffects` has no untap tag.

---

## 1155. Kolaghan Forerunners

- **scryfall_id:** `2c56a8de-8ae8-4672-8119-9e6a1f4cf5cd`
- **Name:** Kolaghan Forerunners (DTK 144, uncommon; Dragons of Tarkir)
- **Cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Human Berserker
- **Colors / identity:** red / `R`
- **P/T / loyalty:** `*`/3 / —
- **Keywords (catalog):** Trample, Dash
- **Oracle text:**

  > Trample
  > Kolaghan Forerunners's power is equal to the number of creatures you control.
  > Dash {2}{R} (You may cast this spell for its dash cost. If you do, it gains haste, and it's returned from the battlefield to its owner's hand at the beginning of the next end step.)

### What must be implemented

1. **Characteristic-defining power.** The printed power is `*`; the card's power is
   continuously equal to the number of creatures the controller controls. This is a
   characteristic-defining ability (layer 7a), not a counter and not a triggered bonus.
   - The count includes Kolaghan Forerunners itself while it is a creature on the
     battlefield, so its power is at least 1 there.
   - It counts all creatures the controller controls, including tokens and other
     players'? No — only creatures that player controls.
   - It recomputes whenever a creature enters, leaves, changes control, stops being a
     creature, or the controller changes.
   - The ability functions in **all zones**, not only the battlefield. Outside the
     battlefield it still counts the creatures that player controls on the battlefield;
     it does not count itself there because it is not a battlefield permanent. The engine
     must evaluate the count in the current zone, not cache a battlefield count.
   - Layer order matters: a layer 7b effect that sets power overrides the
     characteristic-defining power; +1/+1 and −1/−1 counters apply after it. A layer 7c
     modifier applies after the base power is determined.
2. **Trample.** Combat damage assignment must be enforced: assign lethal damage to the
   blocking creature(s), then the excess to the player, planeswalker or battle being
   attacked. With power 0, no damage is assigned. Trample does not make the creature
   unblockable.
3. **Dash is an alternative cost, chosen at cast.** The controller may pay `{2}{R}`
   instead of the normal `{2}{R}` (the same amount here, but it is a distinct alternative
   cost and must be offered as a choice). Dash does **not** grant flash and does not
   change timing: the spell is still cast at sorcery timing. Mana value stays 3.
4. **Dash's rider.** If the dash cost was paid, the creature gains haste and a delayed
   triggered ability is created that returns it to its **owner's** hand at the beginning
   of the next end step.
   - Haste applies while the permanent is on the battlefield; it can attack and use
     `{T}` abilities the turn it enters.
   - The delayed trigger fires once, at the beginning of the first end step after the
     dash spell resolves. If the permanent has already left the battlefield, the trigger
     resolves doing nothing. If it changed controller, it still returns to its owner's
     hand. If it left and returned as a new object, the delayed trigger cannot find the
     original object.
   - If the game skips that end step, the delayed trigger does not fire unless the
     engine defines the skipped-step behavior; the audit requires an explicit ruling.
   - If the delayed trigger is countered (e.g., Stifle), the creature stays.
5. **Copies.** A copy of the spell is not cast and did not pay the dash cost; it must not
   gain the dash rider (haste/return). A creature that enters the battlefield as a copy
   of, or later becomes a copy of, a creature whose dash cost was paid also does not gain
   haste and is not returned by the delayed trigger. The dash rider is tied to the actual
   card's cast, not to copied characteristics.
6. **Combat use.** The common line is to dash it in, attack with a large board, and get
   it back at end of turn. The engine must support the attack and the delayed return in
   the same turn.

### Choices the seats must expose (H / B)

- **H:** cast normally or for the dash cost; whether to attack; how to assign trample
  damage; whether to keep mana open for responses.
- **B:** must make the same dash/normal choice, use the same dynamic power count, the
  same trample assignment, and the same end-step return. The bot must not treat dash as
  flash, must not keep the dashed creature permanently, and must not compute power from a
  stale count.
- Neither seat may apply the dash rider when the normal cost was paid, return the
  creature to the controller's hand instead of its owner's, or skip the end-step trigger.

### Edge cases

- Power when alone on the battlefield: 1 (it counts itself).
- Two creatures you control: power 2; tokens count.
- An opponent's creatures do not count.
- A creature leaves or changes control: power recomputes immediately, including during
  combat damage assignment timing.
- It loses all abilities: the characteristic-defining ability is gone; power is 0.
- A layer 7b power-setting effect overrides `*`; counters then apply.
- −1/−1 counters or a layer 7c shrink can reduce its power below the creature count.
- Trample, blocked by one blocker: assign lethal, excess to the player/planeswalker/
  battle.
- Trample, multiple blockers: assign lethal in order, excess to the defending object.
- Trample, unblocked: all damage to the defending object.
- Trample with deathtouch (if granted): 1 damage is lethal to each blocker, excess
  tramples over.
- Dash paid: haste; attacks the turn it enters; returns at the beginning of the next end
  step.
- Dash permanent dies before the end step: the delayed trigger does nothing.
- Dash permanent is returned to hand earlier: the delayed trigger does nothing.
- Dash permanent changes controller: it returns to its owner's hand, not the new
  controller's.
- Dash permanent is blinked: the new object is not the original; the delayed trigger does
  nothing on the old object.
- The delayed trigger is stifled: the creature stays.
- The end step is skipped: define the behavior explicitly; do not silently return it.
- Normal cost paid: no haste, no return.
- Copy of the dash spell: no dash rider; no return.
- A creature that enters as, or becomes, a copy of the dashed creature: no haste and no
  return from the original delayed trigger.
- It is a Human: it is not a legal choice for effects that require non-Human.

### Shared primitives needed

- **[new]** Characteristic-defining power in layer 7a with a dynamic creature count and
  recomputation on zone/control/type changes.
- **[new]** Trample damage assignment in a real declare-blockers/combat-damage engine.
- **[new]** Alternative-cost choice with a cast-time flag and a delayed return trigger.
- **[new]** Haste grant and a delayed triggered ability with object identity, owner
  destination and end-step timing.
- **[partial]** `cardHasKeyword` finds `Trample`/`Dash` but enforces neither;
  `getEffectiveCreaturePower` parses `*` as 0, so today it is a 0/3; `parseManaCostDetailed`
  handles the mana but has no alternative-cost path; `parseCardEffects` has no dash,
  haste or delayed trigger.

---

## 1156. Frilled Oculus

- **scryfall_id:** `d9f3a08f-403e-4d6c-87c7-add8170bde8b`
- **Name:** Frilled Oculus (GTC 35, common; Gatecrash)
- **Cost / CMC:** `{1}{U}` / 2
- **Type line:** Creature — Homunculus
- **Colors / identity:** blue / `G,U` (color identity includes the green activation)
- **P/T / loyalty:** 1/3 / —
- **Keywords (catalog):** none
- **Oracle text:**

  > {1}{G}: This creature gets +2/+2 until end of turn. Activate only once each turn.

### What must be implemented

1. **Activated ability, not a mana ability.** `{1}{G}` is the cost; the ability uses the
   stack and can be responded to. It has no timing restriction beyond priority, so it may
   be activated any time its controller has priority, on any turn, including during
   combat and on an opponent's turn.
2. **Cost payment.** Pay one generic mana and one green mana. The creature is blue, but
   the activation requires green; this is why its color identity is `G,U`. The engine
   must not substitute blue for green.
3. **“Activate only once each turn” is a per-object, per-turn gate.** A record is kept on
   the permanent object and reset at the start of each turn. Because the ability has no
   “only as a sorcery” restriction, it can be activated once during **each** turn — the
   controller's turn and each opponent's turn — not merely once per turn cycle. The gate
   is consumed when the ability is activated, even if the ability is later countered or
   fizzles; a countered activation does not allow a second activation that turn.
4. **Leaving and returning resets the object.** If Frilled Oculus leaves the battlefield
   and returns, it is a new object with a fresh gate, so it can be activated again in the
   same turn. Blinking works the same way. This is object identity, not a name-based
   counter.
5. **The bonus is a layer 7c modifier, not a counter.** `+2/+2 until end of turn` is a
   continuous effect that ends at cleanup of the current turn. It is not a +1/+1 counter,
   cannot be proliferated, does not trigger counter placement, and does not persist
   across turns. Multiple activations in the same turn are normally impossible for one
   object, but if the object leaves and returns, the new object can add a separate
   `+2/+2`; the effects stack. A layer 7b P/T-setting effect overrides the base, then the
   `+2/+2` applies; counters also apply.
6. **No summoning sickness restriction.** The ability is not `{T}` or `{Q}`, so it can be
   activated the turn the creature enters. It can be activated while tapped or untapped;
   tapping state is irrelevant.
7. **If the creature loses all abilities**, the activated ability is gone and cannot be
   activated. If it stops being a creature but keeps abilities, the ability remains on
   the object (the audit must not assume “creature only”).

### Choices the seats must expose (H / B)

- **H:** when to activate (before or after blocks, in response to removal, on an
  opponent's turn), and whether to hold `{1}{G}`.
- **B:** must use the same per-object, per-turn gate, the same green mana requirement and
  the same until-end-of-turn duration. The bot must not pre-apply a permanent buff, must
  not activate twice in one turn, and must not reuse the ability after the object leaves
  and returns without a new object.
- Neither seat may ignore the “once each turn” restriction, treat the bonus as a counter,
  or let the buff persist past cleanup.

### Edge cases

- Activate twice in the same turn: illegal (unless the object left and returned as a new
  object).
- Activate on the controller's turn and again on an opponent's turn: legal, once in each
  turn.
- Activate, then the object is blinked and returns: new object; it can activate again
  that turn.
- The activation is countered (Stifle): cost paid, gate consumed, no bonus; no second
  activation that turn.
- The bonus ends at cleanup: at the start of the next turn it is gone.
- Marked damage: the +2/+2 raises toughness, which can keep it alive; when the bonus
  ends, state-based actions check again.
- The creature is tapped: the ability can still be activated; the bonus applies.
- The creature is summoning sick: the ability can still be activated.
- The creature loses all abilities: no activation.
- The creature becomes a noncreature permanent but keeps abilities: the ability remains,
  subject to the same gate.
- Two Frilled Oculuses: each has its own gate; each can activate once per turn.
- A copy of Frilled Oculus: the copy is its own object with its own gate.
- The green mana is unavailable: the ability cannot be activated; a generic-only pool is
  not enough.
- The bonus is applied to a 1/3: it becomes 3/5 until end of turn (before counters and
  other modifiers).

### Shared primitives needed

- **[new]** Activated-ability object on the stack, with cost payment and a response
  window.
- **[new]** Once-per-turn-per-object activation record, reset at the start of each turn
  and tied to object identity (not card name).
- **[new]** Layer 7c `+2/+2` until end of turn with cleanup duration and stacking on a new
  object.
- **[existing/partial]** `parseManaCostDetailed`, `canPayMana` and `spendMana` cover the
  `{1}{G}` cost; `parseCardEffects` has no activated-ability or pump tag; `Show.tsx` has
  no activation gate or duration list.

---

## 1157. Lace with Moonglove

- **scryfall_id:** `753434b3-8a58-4b4b-94f8-1b33c0ce92bf`
- **Name:** Lace with Moonglove (CN2 184, common; Conspiracy: Take the Crown)
- **Cost / CMC:** `{2}{G}` / 3
- **Type line:** Instant
- **Colors / identity:** green / `G`
- **P/T / loyalty:** — / —
- **Keywords (catalog):** none
- **Oracle text:**

  > Target creature gains deathtouch until end of turn. (Any amount of damage it deals to a creature is enough to destroy that creature.)
  > Draw a card.

### What must be implemented

1. **Instant with a single creature target.** The target may be any creature, any
   controller, including the caster's own. It is chosen at cast and rechecked at
   resolution. Protection from green (the spell is green), shroud, hexproof and unpaid
   ward make the target illegal; if the target is illegal at resolution, the **whole
   spell** fails to resolve: no deathtouch and **no draw**.
2. **Grant deathtouch until end of turn.** This is a layer 6 ability grant with a
   duration ending at cleanup of the current turn. It is not a counter and not a
   permanent keyword. If the creature already has deathtouch, the grant is redundant; the
   draw still happens.
3. **Deathtouch is enforced by the damage rules, not a flag.** Any positive damage the
   creature deals to a creature is lethal. It applies to combat damage and to noncombat
   damage from the creature's own abilities (e.g., a fight or ping ability on the
   creature). It does not make damage to a player, planeswalker or battle lethal in any
   special way; those destinations still lose the normal amount. Deathtouch interacts
   with trample (assign 1 lethal to each blocker, then excess), first/double strike,
   damage prevention, indestructible (deathtouch does not bypass indestructible) and
   regeneration.
4. **Draw after the grant.** After the deathtouch grant resolves, the spell's controller
   draws one card. Apply draw replacements; if the library is empty, the draw fails and
   the player loses as a state-based action after the spell finishes resolving. Triggers
   caused by the draw wait until the spell has finished resolving.
5. **Control and object identity.** The grant is attached to the creature permanent; if
   the creature changes controller, the deathtouch remains with the permanent. If the
   creature leaves the battlefield, the effect ends; if it returns, it is a new object
   with no deathtouch. If the creature stops being a creature but remains the same
   permanent, the grant can remain on the object but has no effect until it becomes a
   creature again (the engine must follow the layer/ability rules, not special-case it).
6. **Copies.** A copy of the spell has the same target (unless the copy effect allows new
   targets), grants deathtouch and draws one card for the copy's controller.

### Choices the seats must expose (H / B)

- **H:** which creature to grant deathtouch to (own or opponent's), and when to cast it
  (a combat trick before damage, or to enable a trade).
- **B:** must use the same target legality, the same layer 6 grant and the same draw. The
  bot must not treat deathtouch as a text flag that ignores the damage rules, must not
  draw when the target is illegal, and must not grant deathtouch to a target it cannot
  legally choose.
- Neither seat may apply deathtouch before resolution, skip the draw on a legal
  resolution, or draw after a fizzled spell.

### Edge cases

- Target becomes illegal in response: spell fizzles; no grant, no draw.
- Target leaves the battlefield or stops being a creature: fizzle; no draw.
- Target gains protection from green: illegal; fizzle; no draw.
- Target has shroud, or hexproof and is controlled by an opponent: cannot be targeted.
- Ward on the target is unpaid: the spell is countered; no grant, no draw.
- Target already has deathtouch: redundant; draw still happens.
- Deathtouch + trample: 1 damage lethal to each blocker, excess tramples over.
- Deathtouch + first strike: the creature deals lethal first-strike damage; the blocker
  may die before the regular damage step.
- Deathtouch + indestructible blocker: damage is lethal but indestructible prevents
  destruction; the blocker survives with damage marked.
- Deathtouch damage is prevented: no lethal damage, no destruction.
- Target is a token: legal; the grant works; if it leaves, it ceases to exist.
- Target changes controller: the deathtouch remains on the permanent.
- The creature is blinked and returns: new object; no deathtouch.
- The grant is removed by a later layer 6 effect: the ability can be lost before damage;
  the engine must use timestamps.
- The draw is replaced: apply the replacement.
- The library is empty: the draw fails; the player loses after the spell resolves.
- Two Laces on one creature: deathtouch redundant; draw two cards.
- Copy of the spell: its own target and its own draw.

### Shared primitives needed

- **[new]** Layer 6 ability grant with an until-end-of-turn duration and timestamp
  ordering.
- **[new]** Deathtouch-aware damage and combat damage assignment (with trample,
  first/double strike, prevention, indestructible and regeneration).
- **[new]** Instant target legality with protection-from-color, hexproof/shroud/ward
  and a whole-spell fizzle when the single target is illegal.
- **[new]** Draw-one resolution with replacements and empty-library handling.
- **[existing/partial]** `parseManaCostDetailed` handles `{2}{G}`; `parseCardEffects` tags
  the draw but has no deathtouch or grant; `cardHasKeyword` can see the word deathtouch
  on a card but enforces nothing.

---

## 1158. Devastating Mastery

- **scryfall_id:** `3b6be019-29b9-4c81-9899-aefeaf9cc977`
- **Name:** Devastating Mastery (STX 14, rare; Strixhaven: School of Mages)
- **Cost / CMC:** `{2}{W}{W}{W}{W}` / 6 (alternative cost `{2}{W}{W}`)
- **Type line:** Sorcery
- **Colors / identity:** white / `W`
- **P/T / loyalty:** — / —
- **Keywords (catalog):** none
- **Oracle text:**

  > You may pay {2}{W}{W} rather than pay this spell's mana cost.
  > If the {2}{W}{W} cost was paid, an opponent chooses up to two nonland permanents they control and returns them to their owner's hand.
  > Destroy all nonland permanents.

### What must be implemented

1. **Alternative cost, chosen at cast.** The controller may pay `{2}{W}{W}` instead of
   `{2}{W}{W}{W}{W}`. This is an alternative cost, not an additional cost and not a
   kicked/optional extra. The choice is made as part of casting, before the spell is put
   on the stack; both options must be offered. The mana value remains 6 and the spell
   remains white. If the alternative cost is chosen but cannot be paid, the cast is
   illegal; the engine must not silently fall back to the full cost.
2. **Sorcery timing.** Cast only during the controller's main phase, on their turn, with
   an empty stack (absent other effects). It uses the stack and can be countered.
3. **Carry the paid-cost flag to resolution.** Store on the spell whether the `{2}{W}{W}`
   alternative cost was paid. On resolution, the flag controls whether the opponent's
   return step happens. The official ruling is that if you copy a “Mastery” spell and the
   alternative cost was paid, the copy resolves as though the cost was paid, so the copy
   **does** get the return step; the engine must copy the flag, not assume copies never
   paid. A copy of a spell cast for the full cost resolves without the return step.
4. **The return step (only if the alternative cost was paid).** An opponent chooses up
   to two **nonland permanents they control** and returns them to their owner's hand.
   - The caster chooses which opponent **as the spell resolves** (official ruling); in a
     two-player game, the only opponent. That opponent is the one who makes the
     permanents choice. The caster must not choose the permanents for them.
   - “Up to two” means zero, one or two; the opponent may choose none.
   - The permanents must be controlled by that opponent and must be nonland permanents:
     creatures, artifacts, enchantments, planeswalkers and battles qualify; lands do not.
   - This is not targeting and not a spell or ability with targets; the opponent makes
     the choice on resolution. The permanents return to their **owner's** hand, not
     necessarily the controller's (relevant for stolen permanents).
   - If a chosen permanent has already left the battlefield or changed controller before
     the choice (if the engine orders it within resolution), the choice must follow the
     actual state; the audit requires resolution-time selection.
5. **Then destroy all nonland permanents.** After the return step (or immediately if the
   full cost was paid), destroy every nonland permanent controlled by all players,
   including the caster's own. This is a mass effect, not a targeted one.
   - “Destroy” respects indestructible, “can't be destroyed”, regeneration and
     replacement effects (exile instead, etc.). Protection from white does **not** save a
     permanent from a non-targeting “destroy all”; protection only prevents damage,
     targeting, enchanting/equipping and blocking.
   - Tokens are destroyed and then cease to exist. Commanders may be moved to the command
     zone instead of the graveyard; if so they do not die and dies-triggers do not fire.
   - Auras attached to destroyed creatures go to the graveyard as state-based actions;
     Equipment becomes unattached and stays.
   - Dies-triggers and leaves-the-battlefield triggers fire for every permanent destroyed.
6. **Returned permanents survive.** Because the opponent's chosen permanents leave the
   battlefield before the mass destroy, they are not destroyed. The opponent's remaining
   nonland permanents, and all of the caster's nonland permanents, are destroyed.
7. **Multiplayer.** The caster chooses “an opponent” as the spell resolves; only that
   opponent chooses and only that opponent's permanents can be returned. The mass destroy
   still hits everyone.
8. **If the spell is countered or fails to resolve**: no return, no destroy.

### Choices the seats must expose (H / B)

- **H (as caster):** whether to pay the alternative `{2}{W}{W}` or the full
  `{2}{W}{W}{W}{W}`; in multiplayer, which opponent makes the return choice, chosen as the
  spell resolves.
- **H (as the chosen opponent):** which up to two nonland permanents to return to hand.
- **B (as caster):** must offer/choose the same alternative cost, must let the human
  opponent make the return choice (not choose for them), and must use the same
  printed-order resolution.
- **B (as the chosen opponent):** must use the same “up to two own nonland permanents”
  save choice. A bot-only “auto-save the best permanent” or a “skip the return” shortcut
  is a parity bug.
- Neither seat may apply the return step when the full cost was paid, let the caster pick
  the opponent's saved permanents, return lands, or resolve the destroy before the
  return.

### Edge cases

- Alternative cost paid, opponent controls 0 nonland permanents: no return; mass destroy.
- Alternative cost paid, opponent controls 1: may return it (or not); then destroy the
  rest.
- Alternative cost paid, opponent controls 2+: choose up to two; those two survive; the
  rest are destroyed.
- Alternative cost paid, but the opponent chooses zero: nothing returned; everything
  nonland is destroyed.
- Full cost paid: no opponent choice and no return; destroy all nonland permanents.
- The opponent's chosen permanent is an artifact creature: returned; not destroyed.
- The opponent's chosen permanent is a planeswalker: returned; not destroyed.
- The opponent's chosen permanent is a battle: returned; not destroyed.
- The opponent's chosen permanent is a token: it leaves the battlefield and ceases to
  exist; it is not in hand.
- The opponent chooses a permanent they control but no longer control by resolution:
  define resolution-time control; the effect must not return a permanent the opponent no
  longer controls.
- An indestructible nonland permanent: survives the destroy (unless a replacement
  changes that).
- A nonland permanent with protection from white: the mass destroy still destroys it;
  protection does not stop a non-targeting destroy.
- A nonland permanent with regeneration: the destroy is replaced (tap, remove damage,
  remove from combat); it survives if it has a shield.
- A “if it would be destroyed, exile it instead” permanent: exiled instead; not a death.
- A commander destroyed: its owner may move it to the command zone; no dies-trigger if
  so.
- A token nonland permanent: destroyed, then ceases to exist.
- The caster's own nonland permanents are destroyed too, including creatures and
  planeswalkers.
- The spell is countered: nothing happens.
- The spell is copied: if the alternative cost was paid, the copy resolves as though the
  cost was paid, so it also gets the return step; if the full cost was paid, the copy
  does not. The paid-cost flag is copiable.
- Multiple opponents: the caster chooses the opponent as the spell resolves; only that
  opponent returns permanents; the destroy hits all.
- The chosen opponent has only lands: nothing can be returned.
- A permanent that “can't leave the battlefield” or a replacement on return-to-hand:
  apply the replacement; the audit requires the return to be a real zone change.

### Shared primitives needed

- **[new]** Alternative cost with a cast-time flag carried to resolution and copied to
  copies (a copy of a spell cast for the alternative cost resolves as though it was
  paid).
- **[new]** “An opponent chooses” flow: caster selects the opponent; that seat's policy
  makes the choice; the choice is public and resolution-time.
- **[new]** Return-to-owner's-hand effect (not controller's), with token cease-to-exist
  and replacement handling.
- **[new]** Mass destroy of all nonland permanents with indestructible, regeneration,
  replacement-to-exile, protection-is-irrelevant, commander replacement and dies-trigger
  handling.
- **[new]** Printed-order resolution of “return first, then destroy”.
- **[partial]** `parseManaCostDetailed` handles both printed costs but has no alternative
  cost path; `parseCardEffects` would tag the destroy-all and the return as flat effects
  with no cost flag, no opponent choice and no ordering; `Show.tsx` has no mass destroy
  and no return-to-hand.

---

## 1159. Dauthi Horror

- **scryfall_id:** `7c41afe6-7eed-4cf5-9bbb-ccc9f82cb4fa`
- **Name:** Dauthi Horror (CLB 748, common; Commander Legends: Battle for Baldur's Gate)
- **Cost / CMC:** `{1}{B}` / 2
- **Type line:** Creature — Dauthi Horror
- **Colors / identity:** black / `B`
- **P/T / loyalty:** 2/1 / —
- **Keywords (catalog):** Shadow
- **Oracle text:**

  > Shadow (This creature can block or be blocked by only creatures with shadow.)
  > This creature can't be blocked by white creatures.

### What must be implemented

1. **Shadow is a hard blocking restriction.** A creature with shadow can block or be
   blocked **only** by creatures with shadow. So Dauthi Horror can block only attacking
   creatures with shadow, and it can be blocked only by blocking creatures with shadow.
   Shadow is not flying, reach or menace; the intersection with other evasion is handled
   separately (a blocker needs shadow and any other required quality).
2. **“Can't be blocked by white creatures” is an additional restriction.** Even a white
   creature that has shadow cannot block Dauthi Horror. A nonwhite creature with shadow
   can. A nonwhite creature without shadow cannot (shadow). This restriction applies to
   blocking Dauthi Horror; it does not stop Dauthi Horror from blocking a white creature.
3. **Block legality is evaluated at declare blockers.** A creature is either legally
   declared as a blocker or it is not. Once a legal block is declared, a later color or
   shadow change does not remove the creature from combat or “unblock” it. If Dauthi
   Horror gains or loses shadow, the new state applies to future declare-blockers steps.
4. **It can block shadow attackers.** Dauthi Horror can block any attacking creature
   with shadow, including a white one; the white restriction only protects Dauthi Horror
   as an attacker.
5. **Combat damage normally.** Unblocked, it deals 2 damage to the defending player,
   planeswalker or battle. Blocked, it deals and receives combat damage in the normal
   damage step (first strike if granted, trample if granted, etc.).
6. **No triggers.** Shadow and the white restriction are static abilities; nothing goes
   on the stack.

### Choices the seats must expose (H / B)

- **H:** whether to attack with it and at what; whether to block with it; which shadow
  attacker to block.
- **B:** must enforce the same shadow and white-blocker restrictions in the declare
  blockers step. The bot must not treat shadow as flying, must not allow a non-shadow
  blocker, and must not allow a white shadow blocker.
- Neither seat may let a nonwhite non-shadow creature block it, let a white shadow
  creature block it, or prevent it from blocking a white shadow attacker.

### Edge cases

- Attacker is Dauthi Horror; blocker is nonwhite and has shadow: legal block.
- Blocker is white and has shadow: illegal block.
- Blocker is nonwhite and has no shadow: illegal block (shadow).
- Blocker is white and has no shadow: illegal block (both restrictions).
- Dauthi Horror blocks a white creature with shadow: legal.
- Dauthi Horror blocks a white creature without shadow: illegal (shadow on the attacker
  is required too).
- Dauthi Horror blocks a nonwhite creature without shadow: illegal (shadow).
- Dauthi Horror loses shadow: it can then be blocked by any creature except white ones,
  and it can block non-shadow attackers.
- Dauthi Horror gains/loses shadow after blockers are declared: the declared block
  stands; no retroactive unblock.
- A blocker becomes white after being declared: the block stands.
- A blocker with protection from black: Dauthi Horror is black; protection from black
  prevents it from being blocked by black creatures, so it cannot block Dauthi Horror
  (and Dauthi Horror's damage to that creature is prevented). The interaction is a
  protection rule, not shadow.
- Dauthi Horror is blocked by a shadow creature with deathtouch: normal combat damage;
  deathtouch kills it with any positive damage.
- Multiple instances of shadow on the same creature are redundant; the restriction is the
  same.
- Multiple attackers/blockers: the engine must assign blocks per creature, not
  aggregate.
- Tokens with shadow: legal blockers if nonwhite.
- A Vehicle that is a creature with shadow: follows the same rules while it is a
  creature.

### Shared primitives needed

- **[new]** Real declare-blockers step with per-attacker block sets and block legality
  checked at declaration.
- **[new]** Shadow enforcement (attacker and blocker sides) and a color-based
  “can't be blocked by white creatures” restriction.
- **[new]** Intersection of evasion abilities (shadow + flying/reach/other) and
  protection-from-color blocking restrictions.
- **[existing/partial]** `cardHasKeyword` can see `Shadow` but enforces nothing;
  `Show.tsx` combat is attack-only with no blockers; `botEngine.defendAgainst` is a
  heuristic that does not know shadow or color restrictions.

---

## 1160. Dream Spoilers

- **scryfall_id:** `4efd1963-fe71-42c1-8ad7-53fd80145ca6`
- **Name:** Dream Spoilers (WOE 85, uncommon; Wilds of Eldraine)
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Faerie Warlock
- **Colors / identity:** black / `B`
- **P/T / loyalty:** 2/2 / —
- **Keywords (catalog):** Flying
- **Oracle text:**

  > Flying
  > Whenever you cast a spell during an opponent's turn, up to one target creature an opponent controls gets -1/-1 until end of turn.

### What must be implemented

1. **Flying is enforced.** It can be blocked only by creatures with flying or reach, and
   it can block only creatures with flying or reach (absent other effects).
2. **Cast trigger with a turn-owner condition.** “Whenever you cast a spell during an
   opponent's turn …” triggers on casting a spell, at the moment the spell is put on the
   stack, before it resolves.
   - The “you” is the controller of Dream Spoilers at the time the spell is cast. The
     source must already be on the battlefield when the spell is cast; its own cast
     cannot trigger it (it is not on the battlefield yet, and it has no flash anyway).
   - “An opponent's turn” means the current turn belongs to an opponent of that
     controller. In multiplayer, any opponent's turn counts; a teammate's turn does not.
   - Any spell type counts (creature, instant, sorcery, artifact, etc.). A copy of a
     spell is not cast and does not trigger it.
   - The trigger fires even if the cast spell is later countered. Multiple spells cast in
     the same turn produce multiple triggers.
   - The trigger is put on the stack above the cast spell and resolves before it (unless
     other effects intervene).
3. **“Up to one target creature an opponent controls.”** The target is chosen when the
   trigger is put on the stack: zero or one creature controlled by an opponent of the
   trigger's controller. The trigger is still put on the stack with zero targets and does
   nothing. The target is rechecked at resolution; if it is no longer controlled by an
   opponent of the trigger's controller, or otherwise illegal, the single-target effect
   does nothing.
4. **Targeting restrictions.** Hexproof (an opponent's creature, relative to the
   trigger's controller), shroud and ward apply. Protection from black prevents targeting
   by an ability whose source is black (Dream Spoilers is black); the `-1/-1` is not
   damage, so protection's damage clause is irrelevant, but the targeting clause is not.
5. **The effect is `-1/-1` until end of turn in layer 7c.** It is not a counter and not
   damage. Multiple triggers stack. It ends at cleanup of the current turn. If the
   creature's toughness becomes 0 or less, it is put into the graveyard as a state-based
   action (indestructible does not prevent this). The effect does not remove marked
   damage and does not affect loyalty.
6. **Source liveness and control.** If Dream Spoilers leaves the battlefield before the
   trigger resolves, the trigger still resolves. The trigger's controller is the player
   who controlled Dream Spoilers when it triggered; the “opponent” reference is relative
   to that player. If Dream Spoilers changes controller before the trigger resolves, the
   original controller still controls the trigger.
7. **No other abilities.** The card has flying and this triggered ability only.

### Choices the seats must expose (H / B)

- **H:** whether to cast spells during an opponent's turn to trigger it; which up-to-one
  opponent creature to shrink, or none; how to sequence multiple triggers.
- **B:** must use the same trigger condition (own cast, opponent's turn), the same up-to
  target and control check, and the same layer 7c effect. The bot must not trigger on its
  own turn, on an opponent's cast, or on a copy, and must not auto-shrink the biggest
  creature as a shortcut.
- Neither seat may treat the effect as a counter or damage, retarget after resolution, or
  apply it permanently.

### Edge cases

- Cast a spell on the controller's own turn: no trigger.
- Cast a spell on an opponent's turn: trigger; target up to one opponent creature.
- Cast multiple spells in one opponent's turn: one trigger per spell.
- Cast a spell with no legal opponent creature: trigger with zero targets; nothing
  happens.
- The cast spell is countered: the trigger still happened and still resolves.
- The cast spell is a copy (not cast): no trigger.
- An opponent casts a spell: no trigger (“you cast”).
- Dream Spoilers is cast during an opponent's turn (only possible with flash or another
  effect): it was not on the battlefield when cast, so it does not trigger for its own
  cast.
- Dream Spoilers leaves the battlefield before the trigger resolves: the trigger still
  resolves.
- Dream Spoilers changes controller before resolution: the original controller's trigger
  still resolves; the target's “opponent” relation is evaluated for that player.
- The target changes controller to the trigger's controller before resolution: it is no
  longer “an opponent's” creature; the effect does nothing.
- The target gains hexproof or shroud: targeting was already legal or not; if it gains
  protection from black after being targeted, the ability's target becomes illegal and
  the effect does nothing.
- The target is a token: legal; -1/-1 can kill it.
- The target has 1 toughness: -1/-1 kills it; dies-triggers fire.
- Two triggers on the same 2/2: -2/-2; it dies.
- The target has a +1/+1 counter: counters and the -1/-1 apply in the same layer 7c;
  net them correctly.
- The target has an indestructible ability and reaches 0 toughness: it still dies (SBA,
  not destruction).
- The target is a planeswalker? No: the ability targets a creature only.
- The turn ends before the trigger resolves: the trigger still resolves; the -1/-1 lasts
  until end of the turn (which may already be the cleanup step; define ordering).
- The trigger is countered (Stifle): no -1/-1.
- Two Dream Spoilers: each triggers on the same cast independently.
- A spell cast during an opponent's turn that is also an opponent's turn for another
  player: the condition is relative to each controller.

### Shared primitives needed

- **[new]** Cast-trigger engine with a turn-owner condition, “you cast” control snapshot
  and copy exclusion.
- **[new]** Up-to-one target with resolution-time control/legality recheck.
- **[new]** Layer 7c `-1/-1` until end of turn with a cleanup duration and correct
  interaction with counters and other modifiers.
- **[new]** Source-color protection targeting (the ability's source is black) and
  hexproof/shroud/ward.
- **[existing/partial]** `cardHasKeyword` can see `Flying` but enforces nothing;
  `parseCardEffects` has no `-1/-1` or cast trigger; `parsePhaseTriggers` is upkeep/end
  only; `Show.tsx` has no cast trigger, no layer effect and no real combat.

---

## Cross-cutting notes for this slice

- **The human table cannot legally exercise most of this slice yet.** `Show.tsx` combat
  is attack-only, with one selected opponent and no declared blockers or damage step.
  Dauthi Horror's shadow/white restriction, Kolaghan Forerunners' trample, Mutagen
  Connoisseur's flying/vigilance and Lace with Moonglove's deathtouch all need a real
  declare-blockers and combat-damage engine before they can be played, let alone
  verified.
- **Triggers are still not shared.** The human table resolves a flat effect batch and
  the bot has no triggered-ability stack. Choco-Comet's landfall token, Summoner's
  Bond's cast trigger, Corridor Monitor's ETB, Kolaghan Forerunners' delayed return and
  Dream Spoilers' cast trigger all require the same trigger resolver for both seats; a
  bot-only direct life/pump/counter shortcut is a parity bug.
- **The layer system is absent.** Mutagen Connoisseur (dynamic 7c), Kolaghan Forerunners
  (7a CDA), Frilled Oculus (7c pump), Lace with Moonglove (layer 6 grant) and Dream
  Spoilers (7c shrink) cannot be implemented as flat stat or text tags.
- **Tokens still cannot carry abilities.** `buildTokenCard` builds only a Treasure and a
  white 1/1 Spirit Soldier. Choco-Comet's 2/2 green Bird with its own landfall trigger is
  a new template.
- **Alternative and X costs are missing.** Choco-Comet needs X, Kolaghan Forerunners needs
  dash, and Devastating Mastery needs the `{2}{W}{W}` alternative cost plus a cast-time
  flag carried to resolution.
- **Transformed status and hidden information are new axes.** Mutagen Connoisseur needs a
  per-permanent transformed status; Summoner's Bond needs conspiracies, face-down secret
  names and a bot that cannot read the human's choices.
- **Special-format cards.** Summoner's Bond (Conspiracy) is not legal in ordinary
  constructed; a format flag may keep it out of ordinary games, but the rules above are
  still the target if it is dealt in. The audit does not count as implementation, and
  none of these rows should be promoted to `verified` until the shared primitives exist
  and behavioral tests cover both seats.
