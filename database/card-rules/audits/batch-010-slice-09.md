# Batch 10 — Slice 09 audit (data rows 981–990)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 981–990 excluding
  the header (batch 10, slice 9). Exactly these ten rows, no neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, CMC, type line, Oracle text, colors, color identity,
  P/T, keywords, rarity, set and collector number were read from that table by
  `scryfall_id`. All ten rows resolve; none is missing from the catalog.
- **Resolved rows:** 981 `bdb4fa32-18dd-4530-a529-5477e45413dd` through 990
  `299b4f97-c38b-467a-8c82-013d8cc3532c` (see table below).
- **Format caveat:** four rows are not ordinary constructed-legal cards. Row 981 is an
  **emblem**, row 985 is a **plane** (Planechase), row 987 is a **scheme**
  (Archenemy), and row 990 is an **Unknown Event** card whose Oracle text is shorthand
  referencing three older cards. A two-player-constructed-only engine cannot support
  these correctly; 100% support requires the corresponding non-permanent object model
  and format subsystem, or an explicit format gate that prevents the card from
  appearing outside it.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Ledger caveat:** `pending` in `coverage.csv` only means no complete verification is
  recorded. It does not imply the card is unsupported, and `audited` here does not
  imply it is supported. None of these ten should be marked `verified` by this audit.

Rows covered:

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 981 | Tezzeret, Betrayer of Flesh Emblem | `bdb4fa32-18dd-4530-a529-5477e45413dd` | TNEO 19, common |
| 982 | Stalactite Dagger | `6954df09-95f3-46cf-9ba8-2a1aea653d8f` | ECL 261, common |
| 983 | Rewards of Diversity | `04116b38-8fb1-47c6-b68d-060d0fc4a60d` | INV 32, uncommon |
| 984 | Infesting Radroach | `5b51b691-e226-44c9-b7cb-26f19c060597` | PIP 46, uncommon |
| 985 | Horizon Boughs | `61471ab4-749a-40e4-b06b-153edec80daa` | OPCA 37, common |
| 986 | Sky Tether | `ec7b4430-95c0-424b-a365-4ae467bb303d` | JMP 133, uncommon |
| 987 | Dance, Pathetic Marionette | `d65edf9e-a859-4314-9e04-0c1d15f1dd39` | OARC 6★, common |
| 988 | Kotori, Pilot Prodigy | `fea6c1c8-eff9-4b66-b96d-e23016f0bb62` | NEC 2, mythic |
| 989 | Blood Glutton | `28ff52a2-4223-4551-b388-b4dd21cc1437` | M21 90, common |
| 990 | Ulgrotha Charm | `299b4f97-c38b-467a-8c82-013d8cc3532c` | UNK 20230512, uncommon |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared by both seats.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` parses generic, the five colors and `{C}`; `canPayMana` /
    `spendMana` spend from a six-color pool. Printed costs only; no additional or
    activated-ability costs.
  - `cardHasKeyword` is a text/keyword-column matcher (Flying, Deathtouch, Lifelink,
    Haste, Shroud, …); it detects strings but does not enforce them.
  - `getEffectiveCreaturePower(card, counters)` adds a single numeric `counters` field.
    No typed counter store, no layer pipeline, no conditional static P/T.
  - `parsePhaseTriggers` matches only "at the beginning of your/each upkeep|end step".
    There is **no** cast / ETB / attack / becomes-tapped / becomes-target / dies /
    cycle / mill / combat-damage trigger bus.
  - `parseCardEffects` is a text tagger, not a resolver. It emits draw, life, scry,
    surveil, land-only tutor, token, proliferate, destroy/exile/bounce text,
    counter-spell and damage. It has no modal choice, no search-and-reveal, no
    counter-to-library, no discard, no token characteristics beyond name/count/treasure,
    and no continuous or replacement effects.
  - `getTargetingSpec` runs only for instants/sorceries and knows destroy / exile /
    bounce / damage to **permanents only**; no spell targets, player targets, keyword,
    controller or zone filters.
  - Classifiers only: `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTokenCard`,
    `isInstantSpeed`.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`: mana production for a fixed card list.
  - `land-search`: basic/forest search for Sakura-Tribe Elder and Wood Elves; leaves
    the shuffle to the caller; no instant search, no reveal, no up-to-three, no
    put-onto-the-battlefield-tapped.
  - `equipment`: prices an Equip cost and models "Equipped creature has <keyword>"
    grants (haste/shroud/hexproof) plus equip timing and target legality. It
    deliberately has **no** +N/+M modification, no type-changing, no changeling, no
    dies trigger, and **no Aura model**.
  - `recursion-power`: Eternal Witness return-one-card plus a Goreclaw cost reducer;
    single-target, card-specific.
  - `rhonas`: zone-aware eternalize shape, card-specific.
  - `battlefield-entries`: The Great Henge only, with an explicit "no replacement
    effects" disclaimer.
  - `trigger-stack`: `apnapOrder` / `putTriggersOnStack` / `resolveTop` order pending
    triggers but have **no** event source, no targeting and no intervening-if recheck.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones are plain arrays: `library` (index 0 = top, append = bottom), `hand`,
    `battlefield`, `graveyard`, `exile`, `commandZone`, `stack`.
  - `ScryModal` inspects the top up to five and assigns each to top/bottom/graveyard;
    it cannot put an inspected card into hand. Surveil currently routes into this same
    modal, so surveillance is only an approximation of surveil.
  - `LibrarySearchModal` moves a searched card to hand or battlefield; it is a search,
    not a "look at a fixed top-N set" and not a "reveal until" loop.
  - `equippedMap: Record<equipUid, creatureUid>` models Equipment attachment only.
  - `buildTokenCard` can make a Treasure or a 1/1 white Spirit Soldier; it cannot
    express a colorless 1/1 Shapeshifter with changeling, a full type line, or arbitrary
    characteristics.
  - There is no Aura, no dies trigger, no layer pipeline, no typed counter store, no
    Vehicle/crew state, no emblem/plane/scheme object, no rad counter on a player and
    no library-top destination for a countered spell.
- `resources/js/lib/botEngine.ts`
  - Per-opponent `library`, `hand`, `graveyard`, `exile`, `commandZone`, `battlefield`;
    a colored pool; a narrow custom effect union; one numeric counter field.
  - Combat is a heuristic; it recognises flying only when attacking and treats
    lifelink as a post-combat boolean heal. It has no reach, first strike, trample,
    vigilance, defender, deathtouch, dies/attack/ETB/becomes-tapped triggers,
    equipment stat bonus, Aura, crew, Vehicle, rad counter, emblem, plane or scheme.
- Cross-cutting primitives this slice needs (none of these exist end-to-end today):
  - a typed event bus (cast, enters/leaves, becomes tapped, combat damage, mill per
    card, discard, draw, zone change) with APNAP trigger collection and intervening-if
    recheck;
  - a continuous-effect layer system (layer 4 types, layer 6 abilities, layer 7c P/T)
    with timestamps, dependency, attachment and durations;
  - a replacement-effect registry (entering tapped, token creation, damage, life gain,
    draw, discard, zone-change destination) with affected-player ordering;
  - a typed counter store (permanent counters plus player counters, including rad);
  - ownership/control tracking across every zone change, plus a command-zone model for
    non-permanent objects (emblems, planes, schemes);
  - an Aura/Equipment attachment model with state-based legality;
  - a Vehicle/crew subsystem;
  - format gates and state for Archenemy (scheme deck, set in motion) and Planechase
    (planar deck, planar controller, planar die, chaos, planeswalk);
  - a hidden-information boundary so a bot cannot use information it is not entitled to.

---

## 981. Tezzeret, Betrayer of Flesh Emblem

- **scryfall_id:** `bdb4fa32-18dd-4530-a529-5477e45413dd`
- **Cost / CMC:** none / 0
- **Type line:** Emblem
- **Colors / identity:** colorless / none
- **Keywords:** none
- **Printing:** TNEO 19, common (Kamigawa: Neon Dynasty Tokens)
- **Oracle text:**

> Whenever an artifact you control becomes tapped, draw a card.

### Abilities, triggers, statics and choices

1. **This row is an emblem, never a card you cast.** An emblem is a non-card,
   non-permanent object in the command zone. It is owned and controlled by the player
   who created it, has no card types (it is not an artifact or enchantment even though
   its text cares about artifacts), no mana cost, no P/T, no loyalty and no color. It
   cannot be targeted, destroyed, exiled, sacrificed, bounced, phased out or removed
   by any effect, and it does not enter or leave the battlefield. It is not a permanent
   and does not trigger "enters the battlefield" or "leaves the battlefield" abilities.
2. **Creation path.** The row can only appear through the ultimate ability of
   Tezzeret, Betrayer of Flesh: “−7: You get an emblem with ‘Whenever an artifact you
   control becomes tapped, draw a card.’” 100% support therefore also requires that
   planeswalker's loyalty abilities, its −7, emblem creation, and a command-zone
   display for emblems. Without the parent card this row is unreachable.
3. **Trigger event.** “Whenever an artifact you control becomes tapped” triggers on the
   event *an artifact permanent controlled by the emblem's controller changes from
   untapped to tapped*. The trigger uses the stack, is controlled by the emblem's
   controller, and can itself be countered by a Stifle-style effect. There is no
   “your turn”, “once each turn” or “may” restriction; the trigger is mandatory.
4. **What counts as the event.** Any artifact permanent the controller controls:
   artifact creatures, artifact lands, Equipment, Vehicles, artifact tokens, Treasures,
   and so on. It becomes tapped by any cause: a `{T}` mana ability, an activation cost,
   an effect that taps it, being declared as an attacker (artifact creature without
   vigilance), being tapped to pay a crew cost (the tapped creatures, not the Vehicle),
   a cost of a spell or ability, a “tap all artifacts” effect, and so on. Only the
   moment of transition matters.
5. **Entering tapped is not becoming tapped.** A permanent that enters the battlefield
   already tapped never transitions from untapped to tapped on the battlefield, so the
   emblem does **not** trigger for it. Untapping is not becoming tapped either. The
   engine must not emit a “becomes tapped” event for “enters tapped” or for the untap
   step.
6. **Multiplicity.** If several artifacts become tapped simultaneously (for example
   “tap all artifacts you control”), that is one event containing several occurrences;
   the emblem triggers once per artifact. The controller orders the resulting triggers.
   If one artifact becomes tapped, untaps and becomes tapped again in the same turn,
   each transition triggers separately. Two emblems (from two ultimates) each trigger
   separately.
7. **No intervening-if.** There is no “if” clause, so on resolution the controller draws
   regardless of whether the artifact is still on the battlefield, still tapped, or
   still controlled by that player. Control is checked only when the event happens.
   If the emblem's controller leaves the game, the emblem leaves and any of its
   triggers still on the stack are removed with that player.
8. **Draw.** One card per resolution. This is a real draw: draw replacement effects
   apply, “whenever you draw” abilities trigger, and drawing from an empty library
   loses the game. It is not a may; the controller must draw.
9. **Choices.** The controller has no choice except normal priority and trigger
   ordering. There are no targets, no modes, no X and no additional cost.

### Edge cases

- An artifact creature attacks: it becomes tapped during the declare-attackers
  turn-based action (unless it has vigilance), the trigger goes on the stack after
  attackers are declared, and the draw resolves before combat damage.
- An artifact creature with vigilance attacks: it never becomes tapped, so no trigger.
- A Vehicle is crewed: crewing does not tap the Vehicle, so the Vehicle does not
  trigger. The creatures tapped to pay the crew cost do trigger if they are artifacts.
- Tapping a Treasure or an artifact mana source for mana triggers.
- Tapping an already-tapped artifact does nothing and triggers nothing.
- An artifact entering tapped (including via a replacement effect) does not trigger.
- An artifact becoming tapped during an opponent's turn still triggers (there is no
  turn restriction).
- An opponent's artifact becoming tapped does not trigger; “you control” is relative
  to the emblem's controller.
- If the artifact changes controller or leaves the battlefield before the trigger
  resolves, the draw still happens.
- A phased-out artifact is treated as nonexistent and cannot be tapped; no event.
- Tapping an artifact as a cost still triggers even if the spell or ability is later
  countered; the cost was paid.
- A permanent that becomes an artifact only after it was tapped does not trigger (it
  wasn't an artifact at the event); a permanent that stops being an artifact before the
  event does not trigger either. Use the characteristics at the moment of the tap.
- Cross-card in this slice: Stalactite Dagger is an artifact. If an effect taps it, the
  emblem triggers; it normally has no tap ability of its own.

### Human/bot parity

- **H:** show the emblem in the command zone as an untargetable marker; surface the
  trigger whenever one of the human's artifacts becomes tapped; use the shared draw
  resolver (including empty-library loss).
- **B:** the bot must receive “becomes tapped” events for its own artifacts from every
  source (mana, crew, attack, costs, effects), draw through the same resolver, and must
  not trigger on entering tapped, on untapping, or for opponents' artifacts. It must
  handle one trigger per simultaneous occurrence and order them correctly.

### Shared primitives needed

- **[missing]** non-permanent command-zone object model for emblems (no card types, no
  P/T, untargetable, unremovable).
- **[missing]** “permanent becomes tapped” event with controller-at-event payload and
  per-occurrence trigger expansion; explicitly exclude “enters tapped”.
- **[missing]** parent Tezzeret, Betrayer of Flesh loyalty/ultimate and emblem creation.
- **[existing, partial]** trigger-stack ordering; **[existing, partial]** draw effect,
  but no draw replacement/empty-library handling.
- **[missing]** `TNEO` token/emblem catalog handling (the row exists but is not a
  castable card).

---

## 982. Stalactite Dagger

- **scryfall_id:** `6954df09-95f3-46cf-9ba8-2a1aea653d8f`
- **Cost / CMC:** `{2}` / 2
- **Type line:** Artifact — Equipment
- **Colors / identity:** colorless / none
- **Keywords:** Equip
- **Printing:** ECL 261, common
- **Oracle text:**

> When this Equipment enters, create a 1/1 colorless Shapeshifter creature token with changeling. (It's every creature type.)
> Equipped creature gets +1/+1 and is all creature types.
> Equip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)

### Abilities, triggers, statics and choices

1. **Enter-the-battlefield trigger.** “When this Equipment enters, create a 1/1
   colorless Shapeshifter creature token with changeling” triggers on the Equipment
   entering the battlefield by any means (cast, put onto the battlefield, reanimated,
   token copy, copy effect), not on casting. It uses the stack and can be countered.
   If the Equipment leaves the battlefield before the trigger resolves, the trigger
   still resolves (the ability is independent). The token is created by the player who
   controlled the Equipment when it entered and who controls the trigger; if control
   changed before resolution, the original controller still creates it.
2. **Token characteristics.** The token's name is Shapeshifter; it is a 1/1 colorless
   creature with type line “Creature — Shapeshifter”; it has changeling; it is not an
   artifact; it has no other abilities; it enters untapped and is subject to summoning
   sickness. Tokens cease to exist when they leave the battlefield. Token creation is a
   token-creation event, so replacement effects (doubling, “can't create tokens”,
   “create that many plus one”) apply. If the trigger is countered or the Equipment
   never enters, no token.
3. **Changeling.** Changeling is a characteristic-defining ability: “This object is
   every creature type.” It functions in all zones (relevant for the token while it
   exists), and it is not a keyword that needs to be “activated”. It makes the token
   every creature type for tribal checks, “choose a creature type”, blocking/attacking
   restrictions that care about type, and so on. If an effect causes the token to lose
   all abilities, it remains every creature type because changeling's type-defining
   effect applies before the ability-removal effect. If a later effect sets a new
   creature type (without “in addition”), that later effect can overwrite the
   all-types characteristic (layer/timestamp dependent).
4. **Static bonus while equipped.** “Equipped creature gets +1/+1 and is all creature
   types.”
   - `+1/+1` is a layer 7c continuous effect; multiple Stalactite Daggers each add
     +1/+1 (they stack), and multiple instances of “is all creature types” are
     redundant.
   - “is all creature types” is a layer 4 type-changing effect; it changes the
     creature's creature subtypes to every creature type but does not change its card
     types, supertypes or colors. A later type-setting effect can overwrite it; an
     earlier one is overwritten by it (timestamp order).
   - The bonus applies only while this Equipment is attached to that permanent and only
     while the permanent is a creature. Equipment may remain attached to a permanent
     that stops being a creature (unlike an Aura, it does not fall off); in that state
     the “equipped creature” clause has no effect, and it applies again if the
     permanent becomes a creature again.
   - If the Equipment becomes unattached, leaves the battlefield or is destroyed, the
     bonus ends immediately. If the equipped creature leaves the battlefield, the
     Equipment becomes unattached and stays on the battlefield.
5. **Equip {2}.** This is an activated ability, not a mana ability. It can be activated
   only as a sorcery: on the controller's turn, during a main phase, with an empty
   stack (unless another effect grants a different timing). It targets a creature the
   Equipment's controller controls. Paying `{2}` and attaching both happen on
   resolution after the ability is put on the stack; targets are chosen on activation.
   If the target is illegal on activation, the ability can't be activated; if it
   becomes illegal before resolution, the ability doesn't resolve and the Equipment
   remains where it was. If the Equipment is already attached to the target, the
   ability can still be activated (it resolves and leaves it attached). If the
   Equipment leaves the battlefield before resolution, there is nothing to attach.
6. **Equip targeting restrictions.** Shroud prevents targeting by anyone; hexproof
   prevents opponents from targeting (the Equipment's controller may still target
   their own hexproof creature); protection from artifacts prevents targeting and
   attaching by this artifact Equipment; “can't be equipped” prevents attachment. If
   the creature gains protection from artifacts after attachment, the Equipment
   becomes illegally attached and becomes unattached (the Equipment stays on the
   battlefield; unlike an illegal Aura it is not put into the graveyard). If it gains
   shroud or hexproof after attachment, the Equipment stays attached because those
   only restrict targeting.
7. **Choices.** The ETB token is mandatory. Equip is optional and chooses a target
   creature; there are no other choices, modes or X. The Equipment's static ability is
   mandatory.

### Edge cases

- The Equipment is countered as a spell: it never enters; no token.
- The Equipment enters and is destroyed in response to its ETB trigger: the trigger
  still resolves and creates the token.
- Two Stalactite Daggers enter simultaneously: each triggers, creating two tokens.
- The token is colorless and not an artifact: artifact removal does not hit it;
  creature removal does.
- The token is every creature type, including Shapeshifter; it can be chosen by any
  “choose a creature type” effect.
- Equipping the token: it becomes 2/2 and remains every creature type (the type grant
  is redundant with changeling); the +1/+1 still applies.
- Equipping a creature that already has every creature type: +1/+1 still applies.
- Equipping a Vehicle that is not currently a creature is illegal; a crewed Vehicle is
  an artifact creature and is legal. If the Vehicle stops being a creature at end of
  turn, the Equipment stays attached but the bonus is dormant until it becomes a
  creature again.
- Equipping a creature that later gains protection from artifacts: the Equipment
  becomes unattached and stays on the battlefield.
- Equipping a creature that later gains shroud/hexproof: stays attached.
- If the equipped creature is a token and ceases to exist, the Equipment stays on the
  battlefield, unattached.
- If the token creation is replaced with “create twice that many”, two tokens are
  created; each is an independent 1/1.
- If an effect says the player can't create tokens, the ETB trigger resolves and
  creates nothing.
- A token copy of Stalactite Dagger entering the battlefield has the same ETB trigger
  and creates another token; a token copy is itself an Equipment and can equip. If it
  leaves the battlefield it ceases to exist.
- If Stalactite Dagger enters as a copy of a non-Equipment permanent (copy effect),
  its Oracle text/type are the copied ones; the ETB trigger only exists if the copied
  card has it.
- The all-creature-types grant and changeling interact with “loses all abilities”
  effects differently: changeling applies before ability removal; the Equipment's
  grant is an ability of the Equipment, not of the creature, so a “loses all abilities”
  effect on the creature does not remove the Equipment's grant.

### Human/bot parity

- **H:** show the token with its real characteristics (colorless, 1/1, Shapeshifter,
  changeling/all types); provide an equip action with sorcery timing, legal-target
  filtering, `{2}` payment, attach/detach and the +1/+1 display; apply the type grant
  in type checks.
- **B:** the bot must create the token on ETB, use the same equip resolver (timing,
  target legality, payment), apply +1/+1 and all-creature-types in combat/blocking and
  tribal checks, and must not approximate the token as a generic 1/1 white creature or
  the bonus as a single numeric counter that survives detachment.

### Shared primitives needed

- **[existing, partial]** `equipment.ts` attach model, equip cost/timing/target
  legality; it grants only haste/shroud/hexproof and has no +P/T or type-changing.
- **[missing]** token factory carrying full characteristics (color, type line, P/T,
  keywords and characteristic-defining abilities). `buildTokenCard` currently makes
  only Treasures and 1/1 white Spirit Soldiers.
- **[missing]** changeling/“all creature types” and layer 4 type-changing with
  timestamps.
- **[missing]** layer 7c +P/T from attachments and attachment-dependent continuous
  effects.
- **[missing]** generic ETB trigger collection (the existing `battlefield-entries` is
  Henge-specific).
- **[missing]** token-creation replacement effects and protection/“can't be equipped”
  attachment legality.
- **[existing]** `parseManaCostDetailed` / `canPayMana` for `{2}`.

---

## 983. Rewards of Diversity

- **scryfall_id:** `04116b38-8fb1-47c6-b68d-060d0fc4a60d`
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Enchantment
- **Colors / identity:** white / `W`
- **Keywords:** none
- **Printing:** INV 32, uncommon
- **Oracle text:**

> Whenever an opponent casts a multicolored spell, you gain 4 life.

### Abilities, triggers, statics and choices

1. **Triggered ability.** “Whenever an opponent casts a multicolored spell, you gain 4
   life” is a triggered ability, not a static replacement. It uses the stack, is
   controlled by the player who controls Rewards of Diversity when it triggers, and can
   be countered. It has no “your turn” restriction, no “once each turn” restriction and
   no “may”.
2. **“Opponent” relation.** “An opponent” is any player who is not the enchantment's
   controller. In a two-player game that is the other player; in multiplayer it is each
   other player independently. The controller's own spells do not trigger it. If
   multiple players control Rewards of Diversity, each triggers for spells cast by
   players who are opponents of that particular controller.
3. **Cast event.** The trigger cares about an actual cast. A spell that is copied is
   not cast and does not trigger; a copy that is itself cast (an effect that says
   “cast a copy”) is cast and can trigger. Casting without paying its mana cost counts.
   A spell that is later countered was still cast, so the trigger still resolves (it is
   put on the stack above the spell and normally resolves before the spell). A spell
   that is countered by game rules for having no legal targets was still cast.
4. **Multicolored predicate.** A spell is multicolored if it has two or more colors
   (CR 202.2). Determine its colors from its characteristics as it is cast: the colored
   mana symbols in its mana cost (including hybrid symbols, which are both of their
   colors, and phyrexian symbols, which are their color), any color indicator, and any
   continuous effects that apply to the spell as it is cast. Colorless is not
   multicolored (`{C}` and generic-only costs are colorless). Devoid makes a card
   colorless even if its cost has colored symbols, so a devoid spell is not
   multicolored merely because of its cost. A spell that becomes multicolored only
   after the cast event has already happened does not retroactively trigger this
   ability; the event's characteristics are what matter.
5. **Life gain.** “You gain 4 life” is one life-gain event of 4, controlled by the
   player who controlled the enchantment when it triggered. It is not damage and not
   life loss. Life-gain replacement effects (doubling, prevention, “can't gain life”)
   apply. “Whenever you gain life” triggers once for the event, not four times. If the
   enchantment leaves the battlefield or changes controller before the trigger
   resolves, the original controller still gains 4 life, because the ability is
   already on the stack.
6. **Choices and targets.** None. No mode, no target, no X, no additional cost.

### Edge cases

- The opponent casts a multicolored spell and then counters it: the life gain trigger
  is already on the stack; it still resolves and gains 4 life (unless the trigger
  itself is countered).
- The opponent casts a multicolored spell on the controller's turn (for example with
  flash): the trigger still fires.
- The opponent casts a spell that is not multicolored at cast but is made multicolored
  later by an effect: no trigger, because the cast event already happened with the
  original colors.
- A hybrid `{W/U}` spell is multicolored and triggers.
- A phyrexian `{W/P}` spell is white; it needs a second color to be multicolored.
- A colorless spell with a colored mana symbol and devoid is colorless and does not
  trigger.
- A spell with a two-color color indicator and no mana cost is multicolored and
  triggers.
- Rewards of Diversity is destroyed in response to the trigger: the trigger still
  resolves and gains 4 life.
- Rewards of Diversity changes controller after triggering: the player who controlled
  it at trigger time gains the life.
- Two Rewards of Diversity controlled by the same player both trigger for one
  opponent's multicolored spell: the controller gains 8 total (two separate events).
- Rewards of Diversity is phased out when the spell is cast: its abilities are treated
  as nonexistent, so it does not trigger; phasing in later does not retroactively
  trigger.
- A multicolored spell cast by a player who is not an opponent (the controller
  themselves) does not trigger.
- A multicolored spell that is a copy but not cast does not trigger; a multicolored
  spell that is a cast copy does.

### Human/bot parity

- **H:** automatic trigger with a life-gain animation/log; no choice.
- **B:** the bot must observe the same cast events and use the same multicolor
  predicate (mana symbols, hybrid, phyrexian, color indicator, devoid, all-colors
  effects), then gain 4 through the shared life-gain resolver. It must not approximate
  “multicolored” as “the card's color identity has two colors” or as “the card's
  colors column has a comma”.

### Shared primitives needed

- **[missing]** cast-event bus carrying the spell's characteristics at cast time
  (colors, types, controller, owner) and supporting cast copies.
- **[missing]** per-player opponent relation.
- **[missing]** color determination from mana cost (hybrid/phyrexian), color indicator,
  devoid and continuous all-colors effects. The current catalog has only static
  `colors`/`color_identity` strings.
- **[existing, partial]** `gain_life` parsed effect; needs a life-gain event with
  replacement effects and “whenever you gain life” triggers.
- **[existing, partial]** trigger-stack ordering.

---

## 984. Infesting Radroach

- **scryfall_id:** `5b51b691-e226-44c9-b7cb-26f19c060597`
- **Cost / CMC:** `{2}{B}` / 3
- **Type line:** Creature — Insect Mutant
- **Colors / identity:** black / `B`
- **P/T:** 2/2
- **Keywords:** Flying, Mill (catalog metadata; see note)
- **Printing:** PIP 46, uncommon
- **Oracle text:**

> Flying
> This creature can't block.
> Whenever this creature deals combat damage to a player, they get that many rad counters.
> Whenever an opponent mills a nonland card, if this creature is in your graveyard, you may return it to your hand.

**Catalog note:** the `keywords` column contains “Mill”, but the card has no mill
ability. “Mill” is Scryfall keyword metadata for the card's interaction; it must not be
implemented as an activated or triggered mill on this creature.

### Abilities, triggers, statics and choices

1. **Flying.** Standard evasion: it can be blocked only by creatures with flying or
   reach; it can block creatures with flying or without; it can be blocked by reach.
   If it loses flying, the evasion and its ability to block flyers change accordingly.
2. **“This creature can't block.”** A static prohibition. It can never be declared as
   a blocker, even if it has flying or reach, and even if another effect says it “can
   block as though it had flying” (that only ignores flying restrictions, not an
   absolute “can't block”). It can still attack and use abilities. Effects that
   specifically grant permission to block can override only if the rules text says so;
   the default is a hard prohibition.
3. **Combat-damage trigger.** “Whenever this creature deals combat damage to a player,
   they get that many rad counters.”
   - It triggers only for **combat** damage, not noncombat damage.
   - It triggers only when the damage is dealt to a **player** (not a planeswalker, a
     battle or a creature). It can be any player it can deal combat damage to; normally
     the defending player, but the engine must use the actual recipient.
   - “That many” is the amount of combat damage actually dealt to that player by this
     creature in that event. If damage is prevented or replaced, use the amount
     actually dealt; if zero damage is dealt, the trigger does not fire.
   - The damaged player gets that many **rad counters**. Rad counters are counters on
     a player, not on a permanent; they persist through steps, phases and turns. The
     trigger's controller is the creature's controller; the counters go on the damaged
     player. If the creature has double strike (from another effect), each combat
     damage step is a separate trigger. If it somehow deals combat damage to more than
     one player in one event, resolve the trigger for each damaged player.
   - Rad counters can be proliferated and interacted with by any effect that interacts
     with counters a player gets, has or loses.
4. **Inherent rad-counter rule.** A player with rad counters has an inherent triggered
   ability (no source, controlled by the active player): “At the beginning of the
   precombat main phase of a player with rad counters, that player mills cards equal to
   the number of rad counters they have. For each nonland card milled this way, that
   player loses 1 life and removes one rad counter from themselves.”
   - It triggers at the beginning of a player's precombat main phase, for that player,
     if they have rad counters. In a shared-team turn (Archenemy, Two-Headed Giant) it
     triggers once for each player on the active team who has rad counters, each
     instance controlled by one of those players.
   - The mill is performed all at once for the purpose of “one or more nonland cards
     are milled” abilities, but the per-card life loss/removal is per nonland card.
   - If the player has fewer cards in their library than rad counters, they mill as
     many as they can.
   - For each nonland card milled this way, they lose 1 life and remove one rad
     counter. The life loss is not damage. Replacement effects that exile the milled
     cards instead of putting them into the graveyard do not stop the life loss or the
     counter removal, because the cards were still milled.
   - If the inherent trigger is countered (e.g., Stifle), no mill, life loss or
     removal happens.
   - Rad counters are not removed at end of turn; only the rad rule or an effect that
     explicitly removes them does so.
5. **Graveyard trigger.** “Whenever an opponent mills a nonland card, if this creature
   is in your graveyard, you may return it to your hand.”
   - This is a triggered ability that functions while the card is in its owner's
     graveyard. Its controller is the card's owner (you).
   - Event: an **opponent** mills a **nonland card**. Your own mill does not trigger.
     A land card does not trigger; a card with the land type (including a land
     creature such as Dryad Arbor) is a land card and does not trigger. A modal
     double-faced card is evaluated by its front face in the library; if the front face
     is a land, it is a land card, and if the front face is nonland, it is a nonland
     card.
   - One trigger per nonland card milled, even when several are milled simultaneously.
     If the Radroach itself is milled at the same time an opponent mills a nonland
     card, the Radroach is in the graveyard by the time triggers are checked and its
     ability triggers.
   - “If this creature is in your graveyard” is an intervening-if: checked when the
     ability would trigger and again on resolution (CR 603.4). If the card left the
     graveyard (exiled, returned, shuffled in) before resolution, the ability does
     nothing.
   - “You may return it to your hand” is optional on resolution. If you choose yes and
     the card is still in your graveyard, move that card from the graveyard to your
     hand. This is not a draw; draw triggers do not fire.
   - Multiple copies in the graveyard each have their own trigger; each may return
     itself. If a first trigger returns the card, a second trigger for the same card
     (if somehow duplicated) would fail its intervening-if.
   - The trigger is not a mill ability itself and does not use the stack until it
     triggers; once on the stack it can be responded to and countered.
6. **Choices.** The combat-damage trigger has no choice (the damaged player gets the
   counters). The graveyard trigger has a yes/no choice on resolution. No targets, no
   modes, no X.

### Edge cases

- The creature deals 2 combat damage to a player: that player gets 2 rad counters. If
  its power is raised to 3, they get 3. If the damage is prevented, no trigger.
- It deals combat damage to a planeswalker: no rad trigger (not a player).
- It deals combat damage to a player with double strike: two triggers (one per damage
  step), each for the damage dealt in that step.
- It is blocked and deals damage only to a blocker: no rad trigger (not a player).
- An opponent mills three cards, two of which are nonlands: two graveyard triggers;
  the controller may return the Radroach on the first and the second then fails its
  intervening-if if the card is no longer in the graveyard.
- An opponent mills one land and one nonland simultaneously: one trigger (for the
  nonland), not two.
- An opponent mills the Radroach along with a nonland card: the Radroach's ability
  triggers (official ruling).
- An opponent mills a nonland card while the Radroach is in your graveyard, then
  exiles the Radroach before the trigger resolves: the intervening-if fails; no
  return.
- An opponent mills a nonland card while the Radroach is in your graveyard but you
  already returned it to your hand with another trigger: the later trigger fails.
- You mill a nonland card yourself: no trigger.
- An opponent puts cards from their library into their graveyard without “milling”
  (for example Dance, Pathetic Marionette's “put all other cards … into their owners'
  graveyards”): no trigger, because it is not a mill.
- An opponent discards a nonland card: no trigger.
- An opponent mills a nonland card and a replacement effect exiles it (Rest in Peace):
  it was still milled; the trigger applies. The rad-counter rule likewise still applies
  to the count of cards milled.
- A player with 3 rad counters mills 3 cards, 2 nonlands: they lose 2 life and remove
  2 rad counters, leaving 1.
- A player with 5 rad counters has only 2 cards in library: they mill 2, lose life and
  remove counters for the nonlands among those 2; the remaining rad counters stay.
- Rad counters are on a player who leaves the game: they leave with that player.
- The rad-counter inherent trigger is controlled by the active player and has no
  source; it can be countered; it is not a mill ability of this creature.
- If the Radroach is in the graveyard and an opponent mills a nonland card during a
  turn in which the Radroach's owner is not the active player, the trigger still
  works.

### Human/bot parity

- **H:** enforce flying and “can't block”; track rad counters per player and show the
  precombat-main rad trigger; present the graveyard trigger as a yes/no return prompt
  and move the card correctly.
- **B:** use the same combat-damage event, rad-counter store and graveyard trigger.
  The bot must track rad counters on every player, mill/resolve the inherent rad
  ability, not block with this creature, and use per-card mill events for its
  graveyard trigger. It must not treat “put into graveyard” as mill and must not use
  hidden library information incorrectly.

### Shared primitives needed

- **[missing]** player-counter store and rad counters, including the inherent
  precombat-main triggered ability, mill-all-at-once semantics, per-nonland life loss
  and counter removal, and proliferate interaction.
- **[missing]** combat-damage event carrying source, recipient (player/planeswalker/
  battle/creature) and amount; separate from noncombat damage.
- **[missing]** per-card mill event with miller, card, and nonland predicate, distinct
  from “put into graveyard” and “discard”; simultaneous mill support.
- **[missing]** triggered abilities that function from the graveyard, with
  intervening-if recheck and may-return-to-hand.
- **[existing, partial]** `recursion-power` has a card-specific return-to-hand; it
  must be generalized, not reused as a card-specific hack.
- **[existing, partial]** keyword matcher detects flying; there is no “can't block”
  enforcement.
- **[missing]** life-loss event and replacement effects for mill/life loss/counters.
- **[existing, partial]** trigger-stack ordering.

---

## 985. Horizon Boughs

- **scryfall_id:** `61471ab4-749a-40e4-b06b-153edec80daa`
- **Cost / CMC:** none / 0
- **Type line:** Plane — Pyrulea
- **Colors / identity:** colorless / none
- **Keywords:** none
- **Printing:** OPCA 37, common (Planechase Anthology Planes)
- **Oracle text:**

> All permanents untap during each player's untap step.
> Whenever chaos ensues, you may search your library for up to three basic land cards, put them onto the battlefield tapped, then shuffle.

### Abilities, triggers, statics and choices

1. **Plane object model.** A plane is a Planechase card, not a permanent and not a card
   you cast. It lives in a planar deck and, while face up, in the command zone. It has
   the Plane card type and a subtype (here Pyrulea), no mana cost, no color, no P/T and
   no loyalty. It cannot be targeted, destroyed, exiled, sacrificed or otherwise
   removed by normal permanent interaction. Only one plane is face up at a time, and
   it is controlled by the planar controller. 100% support requires the Planechase
   subsystem: planar deck construction (at least ten planes), the face-up plane, the
   planar controller, the planar die, chaos and planeswalk.
2. **Static ability: global untap.** “All permanents untap during each player's untap
   step.” This modifies the untap step's turn-based action. During **every** player's
   untap step, untap **all** permanents controlled by **all** players, not only the
   active player's. It applies to every permanent type (creatures, artifacts, lands,
   enchantments, planeswalkers, battles) that is on the battlefield and phased in. It
   does not untap cards in other zones.
   - A permanent tapped on one player's turn untaps during each other player's untap
     step as well, because the plane says all permanents untap during each player's
     untap step. This is the card's main rules consequence and must be implemented as
     a global untap-step replacement/modifier, not as an “untap your permanents” bonus.
   - A “doesn't untap during its controller's untap step” restriction only prevents
     untapping during that controller's untap step; the plane can still untap that
     permanent during another player's untap step. A “doesn't untap” effect that is
     worded more broadly must be honored as written.
   - Phased-out permanents are treated as nonexistent and are not untapped; phasing in
     does not untap them. Phased-out permanents also do not count as permanents for
     this ability while phased out.
   - If the plane stops being face up (planeswalk, replacement), the static ability
     ends immediately; it does not retroactively untap or re-tap anything.
   - The untap step has no priority. Triggered abilities that trigger during it wait
     until the next time a player would receive priority (normally the beginning of the
     upkeep); the plane's ability is static, not a trigger.
3. **Chaos trigger.** “Whenever chaos ensues, you may search your library for up to
   three basic land cards, put them onto the battlefield tapped, then shuffle.”
   - Chaos ensues when the chaos face is rolled on the planar die while this plane is
     face up. The trigger is controlled by the planar controller (the controller of the
     face-up plane), uses the stack, can be responded to and can be countered.
   - “You” is the planar controller at the time the ability triggers. If the planar
     controller changes after the trigger, the original controller still performs the
     search.
   - “You may” makes the whole search optional. If you decline, no search and no
     shuffle. If you accept, search for up to three basic land cards (0, 1, 2 or 3),
     put them onto the battlefield tapped, then shuffle. You may fail to find fewer
     than are present; “up to three” always permits choosing fewer (including zero).
   - “Basic land cards” means cards with the basic supertype and the land card type:
     Plains, Island, Swamp, Mountain, Forest, Wastes and other basic lands. Nonbasic
     lands do not qualify. The search is hidden; there is no reveal instruction, but
     the lands entering the battlefield are public. The lands enter under the
     searching player's control. They enter tapped (entering-tapped replacement effects
     apply); entering the battlefield tapped does not itself count as “becoming
     tapped” for “whenever becomes tapped” abilities. If multiple lands are put, they
     enter as one event for “one or more permanents enter” triggers, with an ETB
     trigger for each permanent as appropriate.
   - The shuffle is mandatory after an accepted search, even if zero cards were found.
     If the library is empty, search finds nothing and the shuffle still happens.
4. **Planar die / chaos / planeswalk.** For 100% support the engine must implement:
   rolling the planar die only on your turn, any time you have priority with an empty
   stack; the first roll each turn costs `{3}`, and each subsequent roll that turn
   costs `{1}` more; the six faces (four blank, one chaos, one planeswalk); chaos
   triggering only the face-up plane's “whenever chaos ensues” abilities; and
   planeswalking (the current plane goes to the bottom of its owner's planar deck, the
   planar controller reveals a new plane, and the planar controller changes to the
   player who rolled planeswalk). The plane's static ability applies only while it is
   the face-up plane.
5. **Choices.** The chaos trigger's only choice is whether to search and which up to
   three basic lands to find (or fewer). There are no targets, no modes and no X. The
   static ability has no choice.

### Edge cases

- A creature tapped during your turn untaps during each opponent's untap step, not
  just your next one. This is the intended global untap.
- A permanent with “doesn't untap during your untap step” still untaps during an
  opponent's untap step because that is not its controller's untap step; a broadly
  worded “doesn't untap” restriction must be honored separately.
- A permanent that entered tapped and is still tapped at the next untap step untaps
  (the ability untaps all permanents; it is not limited to the active player's).
- A phased-out permanent is not untapped and does not phase in untapped as a result of
  this ability.
- If the plane is face down in the planar deck, neither ability applies.
- If the planar controller changes, the static ability continues to apply to all
  permanents, and future chaos triggers are controlled by the new planar controller.
- The chaos trigger is optional; choosing zero lands still requires the shuffle after
  an accepted search.
- A basic land that is also a creature (if one exists) is a basic land card and can be
  found; it enters tapped and is subject to summoning sickness.
- If a replacement effect says lands enter untapped, it applies to the lands put onto
  the battlefield tapped.
- If an effect says a player can't put lands onto the battlefield, the put is replaced
  or does nothing as appropriate; the search and shuffle still happen if accepted.
- If the chaos trigger is countered, no search and no shuffle.
- Multiple chaos rolls in one turn (each costing more mana) produce multiple triggers.
- If the library has fewer than three basics, find all that are present (or fewer).
- If the search is declined, no shuffle.

### Human/bot parity

- **H:** show the plane in the command zone, the planar die and its escalating cost,
  the chaos prompt, the up-to-three basic-land search with put-tapped and shuffle, and
  the global untap behavior on every untap step.
- **B:** the bot must share the plane subsystem and untap rule, must not untap only its
  own permanents, must resolve the chaos search with the same hidden-information
  boundary and shuffle, and must be gated out of non-Planechase games. Bot policy for
  when to roll the planar die is a policy, not a rules divergence.

### Shared primitives needed

- **[missing]** Planechase subsystem: planar deck, face-up plane, planar controller,
  planar die, chaos and planeswalk, command-zone plane object.
- **[missing]** global untap-step modifier/replacement that untaps all permanents on
  every untap step, including “doesn't untap” and phasing interactions.
- **[existing, partial]** `land-search` handles basic/forest search for two specific
  cards; it must be generalized to “up to N basic lands”, put-tapped and shuffle.
- **[missing]** shuffle and search-with-reveal-or-not; **[missing]** simultaneous
  multi-permanent entry and ETB trigger fan-out.
- **[existing, partial]** trigger-stack ordering; **[missing]** chaos event.
- **[missing]** format/state gate for Planechase.

---

## 986. Sky Tether

- **scryfall_id:** `ec7b4430-95c0-424b-a365-4ae467bb303d`
- **Cost / CMC:** `{W}` / 1
- **Type line:** Enchantment — Aura
- **Colors / identity:** white / `W`
- **Keywords:** Enchant
- **Printing:** JMP 133, uncommon
- **Oracle text:**

> Enchant creature
> Enchanted creature has defender and loses flying.

### Abilities, triggers, statics and choices

1. **Aura spell.** Sky Tether is an Aura enchantment. “Enchant creature” is a targeting
   requirement: as a spell it targets a creature; it can target any creature,
   including an opponent's. It is cast at sorcery speed (an enchantment with no flash),
   put on the stack, can be countered, and resolves once. If the target is illegal when
   it would resolve, the Aura spell is countered by game rules and the card goes to its
   owner's graveyard. If it resolves, it enters the battlefield attached to that
   creature.
2. **Aura permanent and state-based legality.** While on the battlefield an Aura must be
   attached to a legal object. If the enchanted creature leaves the battlefield, phases
   out, stops being a creature, gains protection from white (Sky Tether is white), gains
   “can't be enchanted”, or otherwise stops being a legal object for “enchant
   creature”, the Aura is put into its owner's graveyard as a state-based action
   (CR 704.5m). If the Aura itself leaves the battlefield or is destroyed, its effects
   end. If the Aura enters without being cast (reanimation, “put onto the battlefield”),
   its controller chooses a legal creature to attach it to as it enters; if no legal
   creature exists, the Aura remains in its current zone and isn't put onto the
   battlefield. It doesn't target on this path, so shroud/hexproof don't prevent the
   choice, but protection or “can't be enchanted” still does.
3. **Static ability: add defender and remove flying.** “Enchanted creature has defender
   and loses flying” is one static ability with two continuous effects, both applied
   while the Aura is attached:
   - **Defender** is added in layer 6. Defender is a static ability meaning “This
     creature can't attack.” It can still block. If the creature already has defender,
     the grant is redundant. Effects that say the creature “can attack as though it
     didn't have defender” (or a global effect to that end) override the restriction.
   - **Loses flying** is an ability-removing effect in layer 6. It removes the flying
     ability from the enchanted creature. Flying is what allows it to be blocked only
     by flying/reach and to block flying creatures; losing flying changes both.
     Losing flying does not remove reach; a creature with reach can still block flying
     creatures after losing flying. If the creature has multiple instances of flying,
     the ability is removed; a later effect can grant flying again (timestamp order).
   - Both effects apply regardless of who controls the Aura and regardless of who
     controls the creature (the ability is on the Aura, not on the creature). If the
     Aura's controller or the creature's controller changes, the effects continue while
     attached.
4. **Layer/timestamp interactions.** Ability-adding and ability-removing effects in
   layer 6 apply in timestamp order. A “loses all abilities” effect and Sky Tether
   interact by timestamp: a later “loses all abilities” can remove the granted defender
   and would remove the creature's flying before Sky Tether's removal; a later Sky
   Tether can re-add defender and remove flying again. A later “gains flying” effect
   can grant flying after Sky Tether's removal; an earlier “gains flying” is removed by
   Sky Tether. A type-changing effect in layer 4 (e.g., “becomes a Wall”) does not
   change these layer 6 results.
5. **Copy effects.** A token copy or ordinary copy of Sky Tether enters as an Aura and
   must attach to a legal creature; if none exists, it is put into its owner's
   graveyard. Copy effects apply in layer 1, then the Aura's layer 6 effects apply. If
   the enchanted creature becomes a copy of another creature (layer 1), the Aura stays
   attached and applies to the new characteristics; if the copy has flying, Sky Tether
   removes it by timestamp.
6. **Choices and targets.** The only target is the creature chosen as the Aura spell is
   cast (or the legal creature chosen when the Aura is put onto the battlefield without
   being cast). There are no modes, no X and no additional cost. The effects are
   mandatory; the creature cannot decline defender.

### Edge cases

- Sky Tether can enchant a creature that never had flying; it simply has no flying to
  lose, and it gains defender.
- The enchanted creature can later gain flying from another effect. Whether it keeps
  flying depends on layer 6 timestamp order: a later grant wins over Sky Tether's
  earlier removal; Sky Tether resolving after an earlier grant removes that flying.
- If the creature has flying from a static ability of another permanent, and that
  permanent entered before Sky Tether, Sky Tether removes flying; if that permanent
  enters after Sky Tether, its later grant applies and the creature has flying.
- If the creature has flying and reach, losing flying does not remove reach; it can
  still block flying creatures.
- If the creature is an Aura's enchanted creature and stops being a creature (for
  example a Vehicle that stops being a creature at end of turn), Sky Tether is put into
  its owner's graveyard as a state-based action; it does not wait to reapply.
- If the creature leaves the battlefield or is a token that ceases to exist, Sky Tether
  goes to its owner's graveyard.
- If the creature gains protection from white after Sky Tether is attached (Sky Tether
  is white), Sky Tether becomes illegally attached and is put into its owner's
  graveyard. The same is true for protection from enchantments or “can't be
  enchanted”.
- If the creature gains shroud or hexproof after attachment, Sky Tether stays attached;
  those abilities only restrict targeting, not attachment.
- If the Aura spell's target gains shroud/hexproof/protection before the spell
  resolves, the spell is countered by game rules and the card goes to the graveyard.
- If the Aura is cast targeting a creature with a “whenever this becomes the target of
  a spell” ability, that ability triggers.
- If the Aura itself is destroyed, the creature immediately stops having defender
  (unless from another source) and gets flying back if it had flying from another
  source.
- If the creature phases out, Sky Tether phases out with it; while phased out neither
  exists and the effects do not apply. When they phase in, the attachment and effects
  resume.
- If Sky Tether phases out alone (an effect phases only it), its effects end while it
  is phased out and resume when it phases in; it remains attached.
- If the creature becomes a noncreature permanent and then a creature again, Sky
  Tether has already been put into the graveyard when it stopped being a creature; it
  does not come back.
- A token copy of Sky Tether can exist; if it leaves the battlefield it ceases to
  exist. If it would enter without a legal creature to enchant, it isn't put onto the
  battlefield (and a token copy isn't created); it is not automatically put into the
  graveyard.
- If the enchanted creature is a double-faced card that transforms, Sky Tether stays
  attached and applies to the back face; if the back face has flying, it loses it.

### Human/bot parity

- **H:** implement Aura casting/attachment, target legality, the state-based fall-off,
  layer 6 add/remove with timestamps, and defender/flying enforcement in combat.
- **B:** use the same Aura and layer-6 resolver; the bot must not attack with a
  defender, must not use flying evasion after losing flying, must handle later flying
  grants by timestamp, and must apply the same fall-off when the creature stops being a
  legal object. No bot-only “defender = skip attacker” or “flying = ignore” shortcut
  outside the shared resolver.

### Shared primitives needed

- **[missing]** Aura model: cast/target/attach, “enchant creature” legality,
  state-based fall-off, entering without cast, token copies. `equipment.ts` is
  Equipment-only and must not be stretched to cover Auras.
- **[missing]** layer 6 ability-adding/removing with timestamps and dependency, plus
  layer 4/7c for related cards.
- **[missing]** protection/“can't be enchanted” legality and shroud/hexproof targeting
  for Auras.
- **[existing, partial]** keyword matcher detects flying; there is no defender
  enforcement and no ability-removal.
- **[missing]** “can attack as though it didn't have defender” override.
- **[existing, partial]** `parseManaCostDetailed` for `{W}`; **[missing]** Aura
  spell-target legality in `getTargetingSpec` (it currently handles only
  destroy/exile/bounce/damage to permanents).

---

## 987. Dance, Pathetic Marionette

- **scryfall_id:** `d65edf9e-a859-4314-9e04-0c1d15f1dd39`
- **Cost / CMC:** none / 0
- **Type line:** Scheme
- **Colors / identity:** colorless / none
- **Keywords:** none
- **Printing:** OARC 6★, common (Archenemy Schemes)
- **Oracle text:**

> When you set this scheme in motion, each opponent reveals cards from the top of their library until they reveal a creature card. Choose one of the revealed creature cards and put it onto the battlefield under your control. Put all other cards revealed this way into their owners' graveyards.

### Abilities, triggers, statics and choices

1. **Scheme object model.** A scheme is an Archenemy card, not a permanent and not a
   card you cast. It lives in the archenemy's scheme deck and, while being resolved,
   face up in the command zone. It has the Scheme card type, no mana cost, no color, no
   P/T and no loyalty. It cannot be targeted or removed like a permanent. 100% support
   requires the Archenemy subsystem: a scheme deck, the archenemy, the “set a scheme in
   motion” turn-based action at the beginning of the archenemy's precombat main phase,
   ongoing vs non-ongoing schemes, and scheme-deck recycling.
2. **Setting in motion and the trigger.** “When you set this scheme in motion” is a
   triggered ability. Setting a scheme in motion is a turn-based action that does not
   use the stack; the scheme is turned face up and then its triggered ability is put on
   the stack. The ability can be countered; the scheme card itself is not a spell and
   cannot be countered as a spell. Dance, Pathetic Marionette is not an ongoing scheme,
   so after its triggered abilities have resolved or been countered, the scheme is
   turned face down and put on the bottom of its owner's scheme deck as a state-based
   action at the next time a player would receive priority. If the trigger is
   countered, the scheme still goes to the bottom.
3. **“Each opponent reveals … until they reveal a creature card.”** Each opponent of
   the scheme's controller (in multiplayer, all other players) performs this reveal
   independently. Starting from the top of their library, they reveal cards one at a
   time; the process stops as soon as a creature card is revealed. The revealed
   creature card is included in the revealed set. If the library runs out before a
   creature card is found, that player reveals their entire library (there is no
   creature card from that player). If their library is empty, they reveal nothing.
   The revealed cards are public information. This is a reveal, not a search, a draw or
   a mill; it does not shuffle and does not trigger mill/draw abilities.
4. **The choice.** “Choose one of the revealed creature cards and put it onto the
   battlefield under your control.” After all opponents have revealed, if at least one
   creature card was revealed by any opponent, the scheme's controller chooses exactly
   one of those revealed creature cards. The choice is mandatory (not “may”) if a
   creature card exists. If no creature card was revealed by any opponent, there is no
   choice and nothing is put onto the battlefield. The choice is made on resolution;
   the effect does not target.
5. **Putting the chosen card onto the battlefield.** The chosen card is put onto the
   battlefield under the scheme controller's control. Its owner is the opponent whose
   library it came from; ownership and control are different. It is not cast, so no
   cast triggers occur. It enters as a new permanent: entering replacement effects
   (enters tapped, enters with counters, “as this enters choose …”) apply, its own ETB
   abilities trigger, “whenever a creature enters” triggers fire, and summoning
   sickness applies (it can't attack or use `{T}` unless it has haste or has been under
   that player's control since their most recent turn began; it can block). The legend
   rule applies if the controller already controls another legendary permanent with the
   same name. If the card is a modal double-faced card, the controller chooses which
   face is up as it enters; a transforming double-faced card enters front face up. If
   the card is an Aura, its controller chooses a legal object to enchant as it enters;
   if no legal object exists, the Aura isn't put onto the battlefield and remains in
   its owner's library (it was the chosen card, so it is not one of the “other cards”
   put into a graveyard). If the chosen card is a token? Cards in a library are not
   tokens.
6. **“Put all other cards revealed this way into their owners' graveyards.”** All
   revealed cards that were not chosen — every noncreature card and every other
   revealed creature card, from every opponent — are put into their **owners'**
   graveyards. This is a zone change from library to graveyard, not a mill and not a
   discard: “whenever an opponent mills” does not trigger, and “whenever a player
   discards” does not trigger. “When a card is put into a graveyard from anywhere”
   triggers do trigger. Replacement effects that change the graveyard destination
   apply. There is no shuffle. The chosen card is removed from its library; the
   revealed noncreature cards and unchosen creature cards are removed from their
   libraries; the unrevealed remainder of each library keeps its relative order.
7. **Choices and targets.** The only choice is which one revealed creature card to put
   onto the battlefield (mandatory if any exists). There are no targets, no modes, no X
   and no additional cost.

### Edge cases

- Opponent A reveals a creature; opponent B has no creature cards and reveals their
  entire library: B's whole library goes to B's graveyard, and the controller still
  chooses A's creature (official ruling).
- Opponent A reveals no creature; opponent B reveals one: choose B's.
- No opponent reveals a creature: no card is put onto the battlefield; all revealed
  cards go to their owners' graveyards.
- An opponent's library is empty: that opponent reveals nothing.
- Each opponent can reveal at most one creature card, because the process stops at the
  first creature card. The controller chooses among the one creature card revealed by
  each opponent (or fewer).
- The controller chooses one; all other revealed creature cards go to their owners'
  graveyards, as do all noncreature cards.
- The chosen creature is owned by an opponent but controlled by the scheme's
  controller. If it later leaves the battlefield, it goes to its owner's graveyard,
  hand, exile or library as appropriate, not the controller's.
- The chosen creature enters under the controller's control and has summoning
  sickness unless it has haste or was already under that player's control; it can
  block but not attack this turn.
- The chosen creature's ETB triggers; if it has “when this enters, target …”, targets
  are chosen as normal; if it has an “as this enters” choice, apply it.
- If the chosen creature is legendary and the controller already controls a legendary
  permanent with the same name, the legend rule applies and the controller chooses one
  to keep; the other goes to its owner's graveyard.
- If the chosen card is a modal double-faced card, choose the face; if it is a
  transforming double-faced card, it enters front face up.
- If the chosen card is an Aura, it enters as an Aura and must attach to a legal
  object; if none exists, it isn't put onto the battlefield and remains in its owner's
  library (it is the chosen card, not an “other card” put into a graveyard).
- If the chosen card has “enters tapped”, it enters tapped; “enters with counters”
  applies; “enters the battlefield” triggers fire.
- If a revealed card would be put into a graveyard and a replacement effect exiles it
  instead (Rest in Peace), apply it; the card goes to exile, not the graveyard.
- If an opponent mills cards as part of the reveal? No: the reveal is not a mill. The
  cards go to the graveyard by the effect's instruction, so Infesting Radroach's
  “whenever an opponent mills a nonland card” does not trigger from this scheme.
- No library is shuffled. The unrevealed cards remain in order; the revealed cards are
  removed, and the chosen card is removed, so the library is smaller but not randomized.
- If the scheme trigger is copied, the copy performs a new reveal/choice with the
  libraries as they then are; the original and copy can produce different results.
- If the scheme is abandoned or the archenemy leaves the game, the scheme leaves with
  that player. A non-ongoing scheme goes to the bottom after its trigger resolves.
- If the scheme trigger is countered, no reveal occurs and the scheme goes to the
  bottom.

### Human/bot parity

- **H:** implement the Archenemy scheme flow (set in motion, trigger, non-ongoing
  bottom), reveal-until-creature for each opponent, a choice UI over all revealed
  creature cards, put-under-your-control with owner/control separation, and
  graveyard destinations with no shuffle.
- **B:** the bot must use the same scheme, reveal, choice and zone-change resolvers; it
  must make the mandatory choice if a creature exists, must not use hidden library
  information beyond the revealed cards, must respect owner vs controller, and must be
  gated out of non-Archenemy games. It must not implement the reveal as a mill or the
  graveyard move as a mill.

### Shared primitives needed

- **[missing]** Archenemy subsystem: scheme deck, archenemy, set-in-motion turn-based
  action, ongoing/non-ongoing lifecycle, bottom-of-deck recycling, multiplayer
  opponents.
- **[missing]** “reveal cards from the top until a predicate” per player, with public
  reveal and library-exhaustion handling.
- **[missing]** choose-one-of-revealed-cards (no target) and put-from-library-to-
  battlefield under a different controller with owner/control separation.
- **[missing]** zone-change events and replacement effects for library→battlefield and
  library→graveyard; no-shuffle semantics.
- **[missing]** modal double-faced face choice on entry; **[existing, partial]**
  battlefield-entry/ETB pattern is Henge-specific.
- **[existing, partial]** trigger-stack ordering; **[missing]** scheme/command-zone
  object model.
- **[missing]** format gate for Archenemy.

---

## 988. Kotori, Pilot Prodigy

- **scryfall_id:** `fea6c1c8-eff9-4b66-b96d-e23016f0bb62`
- **Cost / CMC:** `{1}{W}{U}` / 3
- **Type line:** Legendary Creature — Moonfolk Pilot
- **Colors / identity:** blue, white / `U,W`
- **P/T:** 2/4
- **Keywords:** none
- **Printing:** NEC 2, mythic
- **Oracle text:**

> Vehicles you control have crew 2.
> At the beginning of combat on your turn, target artifact creature you control gains lifelink and vigilance until end of turn.

### Abilities, triggers, statics and choices

1. **Static: “Vehicles you control have crew 2.”** This is a continuous ability-granting
   effect in layer 6. It applies to every Vehicle permanent the controller controls (not
   Vehicle cards in other zones). Each such Vehicle gains an **additional** crew 2
   activated ability. If a Vehicle already has a printed crew N, it now has both crew N
   and crew 2; both are separate activated abilities and either can be activated. If it
   already had crew 2, the grant is redundant but still an additional ability. If Kotori
   leaves the battlefield or changes controller, the grant ends; printed crew abilities
   remain. If the Vehicle loses all abilities, timestamp order decides whether the
   granted crew 2 is also removed: a later “loses all abilities” removes it; a later
   Kotori grant re-adds it. Copy effects apply in layer 1 before this layer 6 grant.
2. **Crew 2 rules.** “Crew N” means “Tap any number of other untapped creatures you
   control with total power N or greater: This permanent becomes an artifact creature
   until end of turn.”
   - Crew is an activated ability, not a mana ability, and it can be activated at
     **instant speed** (any time the controller has priority), not only as a sorcery.
     It can be used in combat: before blockers to make a Vehicle able to block, or
     after attackers are declared but before blockers; once blockers are declared, the
     window to crew a blocker has passed.
   - The cost taps any number of **other** untapped creatures the controller controls
     with total power 2 or greater. The Vehicle itself is excluded even if it is
     currently a creature. Tapping is the cost; the creatures must be untapped; they
     may be summoning-sick because crew does not use the `{T}` symbol; 0-power
     creatures can be tapped and contribute 0; the total power is summed from actual
     power (after continuous effects) at activation. If the total is less than 2, the
     ability can't be activated.
   - On resolution the Vehicle becomes an artifact creature until end of turn. It keeps
     its other types and subtypes (including Vehicle) and uses its printed P/T. It does
     not become a Vehicle-creature with a different name. If it was already a creature,
     it remains one; multiple crew/animation effects with different durations all
     apply, and the object stays a creature while at least one applies.
   - Summoning sickness: a permanent that became a creature can't attack or use `{T}`
     abilities unless it has been under its controller's control continuously since the
     start of that player's most recent turn, or has haste. A Vehicle played this turn
     and crewed this turn cannot attack (unless haste), but it can block. Crewing does
     not tap the Vehicle itself; it can attack later if otherwise able, and it taps as
     an attacker unless it has vigilance.
   - If the ability is countered or the Vehicle leaves the battlefield before
     resolution, the creatures tapped as the cost remain tapped and the Vehicle gets no
     animation (or is gone).
3. **Beginning-of-combat trigger.** “At the beginning of combat on your turn, target
   artifact creature you control gains lifelink and vigilance until end of turn.”
   - It triggers at the beginning of the controller's combat phase, before attackers
     are declared. It uses the stack. The target is chosen when the ability is put on
     the stack. If there is no legal artifact creature the controller controls at that
     moment, the ability has no legal target and is removed; crewing a Vehicle later in
     response cannot retroactively give it a target. To target a Vehicle that is not
     currently a creature, it must be crewed/animated before the beginning of combat
     step.
   - The target must be an artifact creature the controller controls. It can be a
     crewed Vehicle, an artifact creature token, or any other artifact creature. It
     cannot be a noncreature Vehicle, a nonartifact creature, or an opponent's
     permanent. If there is at least one legal target, the controller must choose one
     (the trigger is not “may”).
   - Target legality is rechecked on resolution. If the target has left the
     battlefield, changed controller, stopped being an artifact, stopped being a
     creature, phased out, gained shroud, or gained protection from the ability's
     source (Kotori is white and blue; protection from white/blue or from Kotori can
     make it illegal), the ability does not resolve. Hexproof from opponents does not
     stop the controller from targeting their own creature, but “hexproof from white”
     or “hexproof from blue” can, because Kotori is those colors.
4. **Granted lifelink and vigilance.** Both are layer 6 continuous effects with the
   duration “until end of turn”.
   - Lifelink: damage dealt by the creature causes its controller (or owner if it has no
     controller) to gain that much life simultaneously with the damage; it is a static
     ability, not a trigger; multiple instances are redundant. It applies to combat and
     noncombat damage the creature deals, to any recipient, and uses the actual damage
     dealt after prevention/replacement.
   - Vigilance: attacking doesn't cause the creature to tap. It does not untap a
     creature that is already tapped; it only prevents the tap from attacking. It has
     no effect on blocking or on `{T}` costs.
   - If the creature already has either ability, the grant is redundant. If it loses
     abilities later, timestamp order decides. If it leaves the battlefield and returns,
     it is a new object and does not have the granted abilities.
5. **Legendary and combat.** Kotori is a legendary 2/4 creature; the legend rule applies.
   It can attack and block; it has no evasion or other keywords. Its own colors are
   white and blue for protection and color-matters effects.
6. **Choices.** The target choice at beginning of combat is mandatory if a legal target
   exists. Crew activations are optional and each chooses which creatures to tap and
   which crew ability to use. No other choices.

### Edge cases

- No artifact creatures at beginning of combat: the trigger has no legal target and is
  removed; no effect.
- A Vehicle is not a creature at beginning of combat: it can't be targeted. Crew it
  before the beginning of combat step (for example in the precombat main) to make it a
  legal target; crewing in response to the trigger is too late to add a target.
- A crewed Vehicle is an artifact creature and can be targeted; it gains lifelink and
  vigilance. If it attacks with vigilance, it stays untapped; if it has lifelink, its
  damage gains life.
- A Vehicle that is crewed only after attackers are declared can still block if crewed
  before the declare-blockers step; if crewed after blockers, too late.
- Crewing a Vehicle that entered this turn: it can block but cannot attack; the
  summoning-sickness rule applies to the permanent, not to the crew cost.
- Crewing creatures can be summoning-sick; they are tapped as a cost and can't also
  block with the Vehicle if they are tapped before blockers.
- The Vehicle itself can't be one of the creatures tapped to crew itself (“other”
  creatures).
- Total power is checked after continuous effects; if a creature's power is reduced
  below 2 in total, the crew 2 activation is illegal.
- A 0-power creature can be tapped for crew 2 but contributes 0; it can't pay the
  whole cost alone.
- If a crew ability is countered, the creatures remain tapped and the Vehicle is not
  animated.
- If the Vehicle leaves before crew resolves, the creatures remain tapped.
- If Kotori leaves after the beginning-of-combat trigger is on the stack, the trigger
  still resolves and grants lifelink/vigilance; the static crew 2 grant ends, but the
  animation from an earlier crew continues until end of turn.
- If Kotori leaves before the beginning of combat, no trigger.
- If the target changes controller before resolution, it is no longer “you control”
  and the ability does not resolve.
- If the target stops being an artifact or creature before resolution, the ability
  does not resolve.
- If the target gains protection from white/blue before resolution, the ability does
  not resolve (Kotori is those colors).
- If the target gains shroud after targeting, it becomes illegal and the ability does
  not resolve; if all artifact creatures the controller controls have shroud at
  beginning of combat, the trigger has no legal target.
- If the target is a Vehicle that is an artifact creature only because of a crew
  effect that ends before resolution (very unusual), it becomes illegal.
- If the target is a token artifact creature, it is legal.
- If Kotori itself becomes an artifact creature (via an effect), it can target itself.
- If there are multiple Kotori (e.g., Mirror Gallery), each grants crew 2 (redundant
  additional abilities) and each triggers at beginning of combat; the controller orders
  the triggers and may target the same or different artifact creatures.
- If another beginning-of-combat trigger exists, all trigger simultaneously; APNAP
  order.
- If the target has vigilance and is already tapped, the grant does not untap it; it
  remains tapped and can't attack anyway.
- If the target has lifelink and deals damage to multiple recipients simultaneously,
  the controller gains the total life.

### Human/bot parity

- **H:** show Vehicle/crew state, allow instant-speed crew with a total-power payment
  picker that excludes the Vehicle itself, animate the Vehicle, enforce summoning
  sickness for attacking/`{T}`, offer the beginning-of-combat target, and enforce
  lifelink/vigilance in combat.
- **B:** the bot must use the same crew and layer-6 resolvers: instant-speed timing,
  “other untapped creatures”, total power, animation until end of turn, summoning
  sickness, attack/block legality; and the same beginning-of-combat target and
  lifelink/vigilance effects. It must not approximate crew as a sorcery, tap the
  Vehicle itself, ignore summoning sickness for a newly animated Vehicle, or treat
  lifelink as a post-combat heal.

### Shared primitives needed

- **[missing]** Vehicle/crew subsystem: Vehicle type, multiple crew abilities,
  instant-speed activation, tap-any-number-total-power cost excluding the Vehicle,
  become artifact creature until end of turn, summoning sickness for newly animated
  permanents, block/attack integration.
- **[missing]** layer 6 ability-granting with timestamps/durations, including
  “loses all abilities” interactions.
- **[missing]** beginning-of-combat targeted trigger with target legality recheck.
- **[existing, partial]** lifelink is a bot boolean only; vigilance is not enforced;
  keyword enforcement is incomplete.
- **[missing]** multiple crew abilities and cost-summing with negative/zero powers.
- **[existing, partial]** mana parser for `{1}{W}{U}` (crew itself is not a mana cost).

---

## 989. Blood Glutton

- **scryfall_id:** `28ff52a2-4223-4551-b388-b4dd21cc1437`
- **Cost / CMC:** `{4}{B}` / 5
- **Type line:** Creature — Vampire
- **Colors / identity:** black / `B`
- **P/T:** 4/3
- **Keywords:** Lifelink
- **Printing:** M21 90, common
- **Oracle text:**

> Lifelink (Damage dealt by this creature also causes you to gain that much life.)

### Abilities, triggers, statics and choices

1. **Lifelink is a static ability, not a trigger.** Damage dealt by this creature causes
   its controller (or its owner if it has no controller) to gain that much life
   simultaneously with the damage, in addition to any other results of the damage
   (CR 702.15). It does not use the stack, cannot be responded to, and cannot be
   Stifled. The life gain happens at the same time as the damage.
2. **All damage the creature deals.** Lifelink applies to combat damage and noncombat
   damage the creature deals, to any recipient: players, planeswalkers, battles,
   creatures and the creature itself if it somehow damages itself. If the creature
   deals damage to multiple recipients simultaneously (for example trample over a
   blocker to a player, or an effect that has it deal damage to each creature), the
   controller gains life equal to the total damage actually dealt. If damage is
   prevented or replaced, only the damage actually dealt counts. If the creature deals
   0 damage, no life is gained.
3. **Controller vs owner.** The controller at the time the damage is dealt gains the
   life, even if that player is not the card's owner. If the source has no controller,
   its owner gains. If the controller has an effect that says they can't gain life, the
   gain is prevented. If the controller leaves the game, the creature leaves and can't
   deal damage afterward.
4. **Multiple instances and timing.** Multiple instances of lifelink are redundant; the
   controller gains the life once, not once per instance. If the creature loses
   lifelink before the damage is dealt, it gains nothing for that damage. If it gains
   lifelink after the damage, there is no retroactive gain. If it has lifelink and
   deals damage in multiple damage steps (double strike), it gains life in each step.
5. **Combat and other keywords.** Blood Glutton is a 4/3 Vampire with no evasion. It can
   attack and block; it deals damage as a normal creature. If it gains first strike,
   double strike, trample, deathtouch, wither or infect from another effect, the damage
   rules for those abilities apply, and lifelink still gains life equal to the damage
   actually dealt. With infect, damage to a player is poison counters and damage to a
   creature is -1/-1 counters, but lifelink still gains life equal to the damage dealt.
6. **Choices.** None. Lifelink has no target, mode, X, cost or optional choice.

### Edge cases

- Damage is prevented by a prevention shield: no life for the prevented damage.
- Damage is replaced by an effect that puts counters on the recipient instead: lifelink
  gains life equal to the damage actually dealt (zero if fully replaced/prevented).
- The creature deals lethal damage to a player while its controller is at 1 life: the
  damage and the life gain are simultaneous; the controller's life total increases at
  the same time, so state-based actions see the post-gain total. A post-combat heal is
  not rules-equivalent.
- The creature deals damage to a creature and dies to the simultaneous damage: the
  controller still gains life for the damage Blood Glutton dealt.
- The creature deals damage to a planeswalker or battle: the controller gains life.
- The creature deals damage to multiple creatures at once: gain the total.
- The creature has double strike: gain in each damage step.
- The creature has two instances of lifelink: gain once, not twice.
- The creature loses lifelink before damage: no gain. It gains lifelink after damage:
  no retroactive gain.
- The creature is controlled by a player other than its owner: that controller gains.
- The controller has “you can't gain life”: no gain, but the damage still happens.
- The controller has “if you would gain life, gain twice that much”: the gain is
  doubled.
- The recipient has protection from black (Blood Glutton is black): damage from this
  creature is prevented, so no life for that damage. If a player can have protection,
  the same applies.
- The creature is blocked and deals no damage (for example the blocker has protection
  or the damage is prevented): no life.
- The creature is phased out: it can't deal or receive damage, so no lifelink.
- The creature leaves the battlefield before damage is dealt: it can't deal damage, so
  no gain. If it leaves after damage is dealt, the gain already happened.
- The creature is a token copy: lifelink works the same.
- The creature's power changes before damage: use the actual damage dealt.
- The creature deals combat damage to a player with a replacement effect that exiles
  the top cards instead of damage? Apply the replacement; lifelink uses actual damage.

### Human/bot parity

- **H:** integrate lifelink into the shared damage pipeline so life gain is
  simultaneous with damage; show the life total change; apply prevention/replacement
  and “can't gain life”.
- **B:** the bot must not use the current post-combat boolean heal. It must gain life
  at the same moment as damage, for all damage types, with the correct controller, and
  must handle prevention/replacement, multiple recipients, double strike, and multiple
  lifelink instances (no double gain). It must also handle noncombat damage if the
  creature deals it.

### Shared primitives needed

- **[existing, partial]** damage pipeline and bot combat; lifelink is a boolean that is
  added after combat. Needs a real damage event with source, amount and recipients, and
  a simultaneous life-gain event.
- **[existing, partial]** `gain_life` parsed effect; needs replacement effects and
  “whenever you gain life” triggers.
- **[missing]** damage prevention/replacement registry.
- **[missing]** controller/owner resolution for life gain and “can't gain life”.
- **[missing]** noncombat damage support for creatures.
- **[existing, partial]** keyword matcher detects lifelink; it is not enforced in the
  shared damage resolver.
- **[existing]** mana parser for `{4}{B}`.

---

## 990. Ulgrotha Charm

- **scryfall_id:** `299b4f97-c38b-467a-8c82-013d8cc3532c`
- **Cost / CMC:** `{2}{U}` / 3
- **Type line:** Instant
- **Colors / identity:** blue / `U`
- **Keywords:** none
- **Printing:** UNK 20230512, uncommon (Unknown Event)
- **Oracle text:**

> Choose one —
> • Merchant Scroll (Search for a blue instant.)
> • Memory Lapse (Counter a spell and put it on top of its owner's library.)
> • Forget (Target player discards 2, then draws that many.)

**Catalog note:** this is an Unknown Event card whose Oracle text is shorthand. The
parenthetical names and phrases are reminders for the three classic effects, not flavor
text and not separate abilities. The engine must implement the full effects below; it
must not parse “Search for a blue instant” as a literal instruction without the
search/reveal/hand/shuffle steps, and it must not treat “Counter a spell and put it on
top of its owner's library” or “Target player discards 2, then draws that many” as
incomplete. If the project does not support Unknown Event cards, this row must be
format-gated rather than silently implemented as a no-op.

### Abilities, triggers, statics and choices

1. **Modal instant.** Ulgrotha Charm is an instant with “Choose one —”. Exactly one of
   the three modes is chosen as part of casting the spell; the choice is not made on
   resolution. The chosen mode's targets are chosen as part of casting. If the chosen
   mode requires a target and no legal target exists, that mode can't be chosen; if all
   modes were somehow unavailable the spell couldn't be cast. The spell can be copied;
   the copy has the same chosen mode and targets. The spell can be countered; if all of
   its targets are illegal on resolution, it doesn't resolve. It is cast at instant
   speed (any time the controller has priority), costs `{2}{U}`, and is blue.
2. **Mode A — Merchant Scroll.** “Search your library for a blue instant card, reveal
   that card, put it into your hand, then shuffle.”
   - The search is hidden and may find a card that is both an instant and blue. “Blue”
     means the card's color includes blue (multicolored with blue qualifies; a colorless
     card with blue in its color identity does not; a devoid blue instant is colorless
     and does not qualify). “Instant” means the instant card type, evaluated in the
     library by the card's front face / combined split-card characteristics as
     appropriate. A card with “instant” only in its rules text does not qualify.
   - The player may fail to find even if a qualifying card exists (search for a stated
     quality). If a card is found, it is revealed (public), put into the player's hand
     (this is a “put into hand”, not a draw, so draw triggers and draw replacement
     effects do not apply; “when a card is put into your hand” triggers do apply), then
     the library is shuffled. If no card is found, the library is still shuffled after
     an accepted search. The search/reveal/hand/shuffle all happen on resolution.
   - A split card with a blue instant half is handled by the engine's split-card
     characteristics rules; a modal double-faced card in the library is evaluated by
     its front face.
3. **Mode B — Memory Lapse.** “Counter target spell. If that spell is countered this
   way, put it on top of its owner's library instead of into its owner's graveyard.”
   - Target: one spell on the stack, controlled by any player. The spell can target
     another spell; the standard restriction that a spell can't target itself applies.
     If there are no spells on the stack, this mode can't be chosen.
   - On resolution, if the target is still a legal spell on the stack, counter it. The
     normal result is that the spell card is put into its owner's graveyard; this
     ability replaces that destination with the top of its owner's library. The card
     goes on top of its owner's library, not the controller's. It is not a draw and does
     not trigger draw abilities. If the spell is a copy (not a card), it ceases to
     exist when countered and cannot be put into a library; the replacement doesn't
     create a card.
   - If the spell can't be countered (e.g., “can't be countered”), it isn't countered
     and nothing is put on top. If the spell is countered by another effect in response,
     the target is no longer on the stack and this ability doesn't resolve. If the spell
     has a replacement effect that would exile it instead of putting it into a
     graveyard, both replacement effects can apply; the affected player orders them, so
     the engine must support replacement ordering. If the spell's card is owned by a
     different player than its controller, use the owner's library.
   - A permanent spell that is countered this way goes to the top of its owner's
     library, not onto the battlefield, so its ETB abilities do not trigger. A spell
     cast from exile/graveyard still goes to the owner's library.
4. **Mode C — Forget.** “Target player discards two cards, then draws that many cards.”
   - Target: any player, including the controller. Player-targeting restrictions apply
     (for example “you have hexproof” or “you can't be targeted” effects). If no legal
     player exists, the mode can't be chosen; normally the controller themself is legal.
   - On resolution, the target player discards two cards, then draws cards equal to the
     number actually discarded. If they have two or more cards, they discard two and
     draw two. If they have one, they discard one and draw one. If they have zero, they
     discard zero and draw zero. The discard and draw are sequential within the
     resolution; discard triggers and draw triggers wait until the resolution
     completes. Discard replacement effects and draw replacement effects apply. If the
     player can't discard, the number discarded is zero. If the player can't draw, the
     draw is skipped. If the player would draw from an empty library, they lose the game
     as normal.
   - The count for “that many” is the number of cards actually discarded. If a
     replacement effect changes a discard into an exile or another action, the engine
     must count according to the actual discard event, not the attempted number; this
     is a rules-sensitive replacement interaction. If the target is an opponent, the
     opponent discards and draws; the spell's controller does not draw.
   - The mode has one target (a player), no X and no additional cost.
5. **No other abilities.** The card has no flash, no split second, no additional costs
   and no alternative costs printed. If another effect grants it flashback, retrace,
   etc., the spell is cast with that effect and the modes resolve normally; any
   replacement that exiles it after resolution applies after the mode resolves.
6. **Unknown Event / format.** The card is from the `UNK` “Unknown Event” set and has
   no normal constructed legality. The engine must decide whether `UNK` cards are
   legal in the formats it offers; if not, the card must be excluded or gated, not
   half-implemented. The audit does not assume it is tournament-legal.

### Edge cases

- Mode A with no blue instant in the library: search finds nothing, shuffle, no card
  in hand.
- Mode A with a blue instant present: the player may still fail to find; if they find
  it, it is revealed and put into hand, then shuffle.
- Mode A with a multicolored blue instant: legal. With a colorless blue-identity
  instant: not legal. With a blue sorcery: not legal. With a blue instant that has
  devoid: not blue, so not legal.
- Mode A with a split card that has a blue instant half: handle according to split-card
  characteristics; the engine must not simply look at the front face.
- Mode A with a modal double-faced card whose front face is a blue instant: legal by the
  front face.
- Mode A with an empty library: search finds nothing, shuffle.
- Mode A's card entering hand is not a draw; “whenever you draw” does not trigger.
- Mode B with no spells on the stack: mode illegal.
- Mode B targeting a spell that is then countered by another effect: this spell's
  target is gone; it doesn't resolve.
- Mode B targeting an uncounterable spell: no counter, no top-of-library move.
- Mode B targeting a copy: the copy ceases to exist; no card on top.
- Mode B targeting a permanent spell: the card goes on top of the owner's library; the
  permanent never enters.
- Mode B on a spell owned by a different player: top of the owner's library.
- Mode B with a spell that would be exiled instead of graveyard: replacement ordering
  is chosen by the affected player; the engine must apply the correct one.
- Mode B with a spell card that has a “when this card is put on top of a library”
  trigger: trigger appropriately.
- Mode C targeting a player with two or more cards: discard two, draw two.
- Mode C targeting a player with one card: discard one, draw one.
- Mode C targeting a player with zero cards: discard zero, draw zero (no draw from empty
  library).
- Mode C targeting a player who can't discard: discard zero, draw zero (or as the
  replacement dictates).
- Mode C targeting a player who can't draw: discard, but no draw.
- Mode C targeting a player whose library has fewer cards than the draw count: they
  draw until the library is empty and then lose on the next draw.
- Mode C targeting yourself: you discard and draw; legal.
- Mode C targeting an opponent with “you have hexproof” (e.g., Leyline of Sanctity):
  illegal target; choose another legal player or another mode.
- Mode C with a discard replacement that exiles the cards: the actual discard count and
  draw count must follow the replacement; do not draw the attempted two if no cards
  were discarded.
- The spell is copied: the copy has the chosen mode and targets; a copy of Mode A
  performs a new search/shuffle, a copy of Mode B counters (and puts on top), and a copy
  of Mode C makes the target discard/draw again. The copy is not cast (unless the copy
  effect says “cast the copy”), so cast triggers observe only the original cast.
- The spell is countered: no mode resolves.
- The spell's only target becomes illegal: the spell doesn't resolve.
- The spell is cast with an effect that says “cast without paying its mana cost”: the
  modal choice and targets are still chosen normally.

### Human/bot parity

- **H:** present a three-mode choice with the correct targets for each mode; implement
  the full Merchant Scroll search/reveal/hand/shuffle, the Memory Lapse counter-to-top
  with replacement ordering, and the Forget discard-then-draw count; enforce instant
  timing and target legality.
- **B:** use the same modal, search, counter and discard/draw resolvers. The bot must
  choose a legal mode and legal targets, must not parse the reminder text as a no-op or
  partial effect, and must not use hidden library information beyond the search it is
  entitled to. If `UNK` is not a supported format, both seats must be gated from using
  the card.

### Shared primitives needed

- **[missing]** modal-spell engine (choose exactly one mode at cast, mode-specific
  targets, copy preserves the mode and targets).
- **[missing]** search-and-reveal-to-hand with shuffle for a typed/colored card; the
  existing `land-search` is land-specific and leaves the shuffle to the caller.
- **[existing, partial]** `counter_spell` parsed effect; it has no “counter and put on
  top of owner's library instead of graveyard” replacement, no copy handling and no
  replacement ordering.
- **[missing]** discard resolver (count actual discards, replacement-aware) and
  target-player/player-hexproof handling.
- **[existing, partial]** `draw` and `gain_life` parsed effects; draw needs
  replacement/empty-library handling; discard/draw sequence needs a single resolution
  context.
- **[missing]** search library, reveal, put into hand, shuffle, and “fail to find”.
- **[missing]** Unknown Event (`UNK`) catalog/format policy.
- **[existing, partial]** mana parser for `{2}{U}`; **[existing, partial]**
  trigger-stack ordering.

---

## Slice summary

Ten rows were read from the catalog and audited against their Oracle text. None is
implemented or verified by this audit. The six ordinary cards need, at minimum, a
typed event bus, a layer/timestamp system, a replacement-effect registry and a real
damage/life/zone-change pipeline; Stalactite Dagger and Sky Tether additionally need a
full token/characteristic model and an Aura model; Kotori needs a Vehicle/crew
subsystem; Infesting Radroach needs player rad counters and graveyard-zone triggers;
and the slice also contains one emblem, one plane, one scheme and one Unknown Event
card; the first three need a non-permanent command-zone object model and a format
subsystem (Tezzeret's parent planeswalker, Planechase, Archenemy), and the Unknown
Event card needs an explicit parse/format policy, before those rows can be supported
at all.
