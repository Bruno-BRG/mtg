# Batch 007, slice 04 — rows 631–640

Audit only. This file records what 100% rules support would require for the ten
printings in `database/card-rules/coverage.csv` data rows **631–640** (batch `7`,
slice `4`; 1-based, header excluded; file lines 632–641). It does not change the
ledger (`coverage.csv` statuses were not touched) and it does not implement
anything in app code.

Card data (Oracle text, type line, mana cost, power/toughness, loyalty, colors,
color identity, keywords, set and collector number) was read from the local catalog
`storage/app/database.sqlite`, table `cards`, by `scryfall_id`, with a read-only
Node script using `node:sqlite`. The text below is exactly the catalog text.

`pending` in the ledger only means "no complete verification recorded". It does not
mean the card is unsupported today. An audit is not an implementation, and not
verification.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 631 | 7 | Party Thrasher | `b7f8bb8d-c46a-4531-9525-6981a222b468` | MH3 #129, rare |
| 632 | 7 | Coral Commando | `889cc2a0-d9a6-4368-92e0-055a7d7bf9d1` | RNA #36, common |
| 633 | 7 | Bonds of Quicksilver | `f01c9fe7-35a4-4f64-b527-5311872b13fd` | CN2 #102, common |
| 634 | 7 | Parker Luck | `e375bcf0-7fcb-4fe4-a7e8-a4cbf9b23e3c` | SPM #60, rare |
| 635 | 7 | Stenn, Paranoid Partisan | `07177a8e-5ded-4084-a22f-2d8fe933de7a` | DMU #221, rare |
| 636 | 7 | Freed from the Real | `c47ee6f6-50c1-4f56-b9ce-4c309bfb92ca` | A25 #58, uncommon |
| 637 | 7 | Everythingamajig | `b3ab7126-4191-4632-be2b-3e972a96bc30` | UST #147b, rare |
| 638 | 7 | Heaven // Earth | `b0bd107d-3915-4177-aa02-9106f3abbd86` | OTC #230, rare |
| 639 | 7 | Jace, the Perfected Mind | `64e6a8d1-ae75-45bd-af62-9a622620cb5c` | ONE #57, mythic |
| 640 | 7 | Drumbellower | `c19e0ebf-ca94-4684-8b2c-68e592b65a24` | SOC #143, rare |

Two cards in this slice need special care at the catalog/printing level:

- **Everythingamajig** is the Unstable `147b` variant. Other Unstable printings with
  the same name have different ability sets; the implementation and its tests must be
  tied to this printing's Oracle text, not to the name.
- **Heaven // Earth** is a split card with aftermath. The catalog stores it as one row
  with combined `name`, combined `mana_cost`, combined `type_line` and combined Oracle
  text (`—` separator). The game layer must split it into faces.

## Shared primitive inventory (what exists today)

Useful, reusable pieces already in the tree:

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` / `getManaCostTotal` / `formatManaCost` — mana cost parsing.
    **Current limits:** it reads only the front face (`mana_cost.split('//')[0]`), it
    has no alternative / additional / convoke / sacrifice costs, it models `{U/P}` as
    plain blue (`inner … right === 'P'` adds `colored[left]`), and it ignores `{X}`
    when totalling.
  - `canPayMana` / `spendMana` — colored, generic and hybrid pool payment. No life
    payment, no convoke, no cost modifiers other than the greatest-power helper.
  - `cardHasKeyword`, `isInstantSpeed` (front-face instant or Flash), `isPermanentCard`
    (front face only), `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`.
  - `canPlayCardNow` — strict-mode timing: land/main-phase/stack checks, commander tax,
    greatest-power reduction, pool payment. **No split-half selection, no aftermath,
    no phyrexian life, no convoke, no chosen-type reduction, no "activate only if"
    checks on spells.**
  - `getTargetingSpec` — instant/sorcery only, and only destroy/exile/bounce/damage of
    **permanents**. No player targets, no multi-target, no "up to", no planeswalker
    abilities, no non-spell abilities.
  - `parsePhaseTriggers` — only `upkeep`/`end`, and only
    proliferate/draw/gain_life/lose_life/scry. No first main phase, no mill, no reveal,
    no custom effects.
  - `parseCardEffects` — draw/life/scry/surveil/land-tutor/create-token/proliferate/
    destroy/exile/bounce/counter/damage, all unconditional and mostly keyword-regex
    based.
- `resources/js/lib/cardRules/`
  - `fixed-mana.ts` — `{T}` mana sources, tapped + summoning-sickness legality.
  - `filtered-mana.ts` / `mana-activation.ts` — multi-mode mana abilities, color choice,
    one output per activation, damage costs.
  - `chosen-mana.ts` — "any color" / commander-identity / opponent-land color choice.
  - `restricted-mana.ts` — mana spending restrictions.
  - `land-search.ts` — library search restricted to lands.
  - `recursion-power.ts` — card-specific Eternal Witness / Goreclaw behavior and a
    power-based cost reduction.
  - `equipment.ts` — attachment, granted keywords, equip timing, hexproof/shroud
    target checks. Equipment only; no Aura/enchant support.
  - `battlefield-entries.ts`, `rhonas.ts`, `xenagos.ts`, `bloom-tender.ts` — card-
    specific ETB, eternalize/ferocious, devotion/beginning-of-combat, and
    color-derived mana.
- Table layer `resources/js/pages/Tables/Show.tsx`: zones
  (`library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`),
  `applyEffectsBatch`, `buildTokenCard` (only Treasure and a white Spirit Soldier),
  `StackOverlay`, `ScryModal`, `LibrarySearchModal`, an inspected-card loyalty
  display, and a narrow "damage to planeswalker reduces loyalty" path.
- `resources/js/lib/botEngine.ts`: per-opponent zones, fixed/colored mana payment, a
  combat model, and two narrow events (`damage_you`, `remove_your_permanent`).

Nothing below may be built as a second, parallel approximation for the bot. Both the
human seat and the bot must call the same resolver, or the audit is not satisfied.

---

## 1. Party Thrasher

- **scryfall_id:** `b7f8bb8d-c46a-4531-9525-6981a222b468` (MH3 #129, rare)
- **Mana cost:** `{1}{R}`
- **Type line:** Creature — Lizard Wizard
- **P/T:** 1/4
- **Colors / identity:** red / red
- **Keywords:** none
- **Oracle text:**
  > Noncreature spells you cast from exile have convoke. (Each creature you tap while casting a noncreature spell from exile pays for {1} or one mana of that creature's color.)
  > At the beginning of your first main phase, you may discard a card. If you do, exile the top two cards of your library, then choose one of them. You may play that card this turn.

### What must be implemented

**A. Static ability — grant convoke to a filtered set of spells.**

- The grant applies only while Party Thrasher is on the battlefield under the
  controller's control (the "you" is the controller of the permanent at the time the
  spell is cast). If control changes, the new controller's spells get the grant.
- The spell must satisfy all of: (a) it is a **noncreature** spell, (b) its controller
  is the same player, and (c) it was **cast from exile** (the card's zone immediately
  before being put on the stack was exile). The last point is provenance, not the
  card's printed text: a card exiled by any effect and then cast (for example by this
  card's own permission) gets convoke; a noncreature spell cast from hand does not.
- The grant is a static ability that adds the convoke keyword to the spell while it is
  being cast. It must be evaluated during the casting process, before costs are paid.
  If two Party Thrashers grant it, convoke is redundant, not doubled.
- Convoke itself must be a real payment method: as an additional cost the caster may
  tap **any number of untapped creatures they control**; each creature tapped pays
  either `{1}` or one mana of that creature's color.
  - The taps are cost payments, not `{T}` activations: summoning sickness does **not**
    restrict them; entering this turn is fine.
  - Only untapped, controlled creatures may be tapped. Already-tapped creatures
    (including attacking creatures) cannot; tokens can; a creature that "can't be
    tapped" cannot.
  - A multicolored creature may pay one mana of any one of its colors (choose one).
  - Convoke can pay generic and colored parts of the mana cost (each tapped creature
    covers `{1}`, or one mana of its color for a colored requirement). It cannot pay
    non-mana additional costs, life (including the 2-life alternative of a phyrexian
    symbol), or "sacrifice" costs.
  - Convoke is applied after cost increases/reductions; the net cost cannot go below
    zero.
  - If the spell is cast "without paying its mana cost", convoke does nothing useful and
    must not consume creatures.
- Because the spell is noncreature, a creature spell cast from exile (including Party
  Thrasher itself) does not get convoke.

**B. Triggered ability — beginning of your first main phase.**

- Trigger point: the beginning of **your first main phase** (the precombat main phase
  of your turn). It is a triggered ability and uses the stack; it triggers even if the
  main phase is otherwise empty, and it does not trigger on your postcombat main phase
  or on an opponent's main phase. If the first main phase is skipped, the trigger does
  not happen. If extra main phases exist, only the first main phase that actually
  begins on your turn counts.
- The trigger is mandatory; only the discard is optional ("you may discard a card").
  Choosing not to discard ends the effect. If the controller has no cards in hand, no
  discard is possible and nothing else happens.
- Resolution order, all in one resolution:
  1. The controller discards exactly one card of their choice (hand → graveyard).
     Discard is not sacrifice or destroy. Madness and other discard replacement effects
     apply. "Whenever you discard" triggers go on the stack after this ability finishes
     resolving, so they do not change the library before step 2. The card is chosen by
     the affected player (the controller).
  2. Exile the top two cards of the controller's library. If fewer than two remain,
     exile what exists; if the library is empty, exile nothing. Exile is face-up and
     public.
  3. Choose one of the exiled cards. If two were exiled the choice is mandatory; if one
     was exiled it is chosen automatically; if none were exiled there is no choice. The
     unchosen card(s) stay exiled indefinitely.
  4. Grant "you may play that card this turn" — a permission tied to that specific card
     object, lasting until end of turn. "Play" means cast it as a spell (paying all
     normal costs and following normal timing) or play it as a land (using the normal
     land drop, main phase, empty stack). It is **not** "cast without paying" and it
     does not waive timing. If the card leaves exile before being played, the permission
     no longer applies.
- The permission survives Party Thrasher leaving the battlefield; it was created by the
  resolution and does not depend on the source. If the source is destroyed in response
  to the trigger, the trigger still resolves (it is already on the stack) and the
  controller at trigger time is the "you".
- If Party Thrasher enters during the first main phase, it does not trigger (the
  beginning already passed).

### Choices and edge cases

- Human: discard chooser (only when the trigger resolves and the hand is nonempty);
  then a chooser over the two exiled cards; the chosen card is surfaced as playable
  from exile until end of turn, with normal timing and cost checks.
- Bot: policy for whether to discard, which card to discard, and which exiled card to
  keep. The bot must not see the top of the library before exiling, but may see both
  exiled cards (exile is public) when choosing. If the chosen card is a land, the bot
  must respect the land-drop limit; if a spell, timing and mana.
- Edge cases to test: empty hand; one-card hand; empty library and one-card library;
  discarding a card with madness; discarding the last card into an empty library;
  choosing a card that cannot legally be played; the permission expiring at end of
  turn; two Party Thrashers; Party Thrasher dying before the trigger resolves; control
  change between trigger and resolution; a noncreature spell cast from exile by another
  effect getting convoke; a creature spell cast from exile not getting it; convoke with
  multicolored and entering-this-turn creatures; convoke unable to pay colored costs
  without matching creatures.

### Shared primitives needed

Existing to reuse: mana parsing/payment, `isPermanentCard`, zone model, graveyard and
exile zones, summoning-sickness helper (to prove convoke does not use it).

Missing:
- Static keyword grant to a filtered set of spells, evaluated during casting.
- Convoke payment engine (choose untapped controlled creatures; `{1}` or one colored
  mana each; no summoning-sickness restriction; tokens; can't-tap; multicolor choice),
  wired into the single cost-payment resolver used by both seats.
- "Cast from exile" provenance on the cast (where the card was before the stack).
- Beginning-of-first-main-phase trigger dispatch in the phase model (current
  `parsePhaseTriggers` cannot express it).
- Optional discard-from-hand-on-resolution with the affected player as chooser, plus a
  discard event that "when you discard" triggers can hook.
- "Exile top N, choose one, leave the rest exiled" with a private/public information
  model (exile is public) and the "choose one" prompt.
- "Play this card this turn" permission object tied to a card object and an expiration,
  exposed to both seats and integrated with normal timing, land drops and costs.
- Card-identity tracking across zones so the permission and the exiled object remain
  linked.

---

## 2. Coral Commando

- **scryfall_id:** `889cc2a0-d9a6-4368-92e0-055a7d7bf9d1` (RNA #36, common)
- **Mana cost:** `{2}{U}`
- **Type line:** Creature — Merfolk Warrior
- **P/T:** 3/2
- **Colors / identity:** blue / blue
- **Keywords:** none
- **Oracle text:** *(none)*

### What must be implemented

This is a vanilla creature. For 100% rules support it needs only the baseline creature
model to be correct, with no abilities, triggers or choices:

- Blue creature spell, cast at sorcery timing from hand (or from any zone that grants a
  cast permission), paying `{2}{U}`.
- Correct printed characteristics: name, 3/2, colors blue, type line
  Creature — Merfolk Warrior, color identity blue, no keywords.
- Summoning sickness: it cannot attack or use `{T}` abilities until it has been under
  its controller's control since that controller's most recent turn began, unless it
  gains haste. It can block the turn it enters.
- Combat: it attacks and blocks as a 3/2; it can be blocked and can block normally
  (no evasion); combat damage is dealt and marked; it dies to lethal damage and to
  destroy effects; it can be sacrificed, exiled, bounced, tucked, etc.
- It can be targeted by any legal spell or ability, copied, token-copied, and moved
  between zones. No special interaction.
- Nothing in the Oracle-text parsers should match this card. It must not accidentally
  gain a keyword from its type line or name.

### Choices and edge cases

- Human/bot: no choices. The only potential edge case is that the baseline creature
  path must not invent an ability (the current regex parsers key on Oracle text; an
  empty Oracle text must yield no effects and no triggers).
- Copies and tokens of Coral Commando copy its printed characteristics; a token copy is
  a 3/2 blue Merfolk Warrior with no abilities.

### Shared primitives needed

Existing: the whole baseline creature/combat/zone model. No new primitive is required.
This row is useful as a control: it verifies the vanilla path once the rest of the slice
is implemented. The only "missing" item is a guarantee that empty Oracle text produces
no parsed effects/triggers (a parser guard), not a rules feature.

---

## 3. Bonds of Quicksilver

- **scryfall_id:** `f01c9fe7-35a4-4f64-b527-5311872b13fd` (CN2 #102, common)
- **Mana cost:** `{3}{U}`
- **Type line:** Enchantment — Aura
- **Colors / identity:** blue / blue
- **Keywords:** Flash, Enchant
- **Oracle text:**
  > Flash (You may cast this spell any time you could cast an instant.)
  > Enchant creature
  > Enchanted creature doesn't untap during its controller's untap step.

### What must be implemented

**A. Casting and targeting.**

- Blue Aura spell with Flash: it may be cast any time its controller has priority, on
  any turn, exactly like an instant. `isInstantSpeed` already recognizes the Flash
  keyword; `canPlayCardNow` must honour it (it does today for the front face, but the
  full cast path must still allow the Aura).
- "Enchant creature" is both a targeting restriction and an attachment rule. When cast,
  it must target one creature on the battlefield. The target may be controlled by any
  player, including an opponent. It cannot target a noncreature permanent or a player.
- Target legality must include hexproof, shroud and protection:
  - Shroud: cannot be targeted at all.
  - Hexproof: cannot be targeted by an opponent's spell/ability. An opponent's Bonds of
    Quicksilver cannot target it; its controller's own copy can.
  - Protection from blue: a blue Aura cannot target the creature.
- If the target is illegal when the Aura would resolve, the spell does not resolve and
  is put into its owner's graveyard (it does not enter the battlefield unattached).
- On resolution with a legal target, the Aura enters the battlefield attached to that
  creature. If an effect puts an Aura onto the battlefield without casting it, its
  controller must choose a legal permanent to attach it to; if none exists, the Aura is
  put into its owner's graveyard.

**B. Continuous ability — the enchanted creature does not untap.**

- While the Aura is on the battlefield and attached, the enchanted creature does not
  untap during **its controller's** untap step. The restriction is tied to the current
  controller of the enchanted creature, not to the Aura's controller or the creature's
  owner. If control of the creature changes, the restriction applies on the new
  controller's untap step and not the old one's.
- This restricts only the untap step's turn-based untap action. It does **not** prevent
  untapping from other effects: "untap target creature", "untap all creatures you
  control", or a static ability such as Drumbellower's (which untaps during other
  players' untap steps) all still untap it. In particular, a creature enchanted by
  Bonds untaps normally during an opponent's untap step if an effect untaps it there.
- If the Aura is unattached, the creature leaves the battlefield, or the Aura leaves the
  battlefield, the restriction ends. An Aura attached to a permanent that left the
  battlefield is put into its owner's graveyard as a state-based action.
- Multiple "doesn't untap" effects are redundant; they don't stack into anything more.

### Choices and edge cases

- Human: choose the creature to enchant (any player's creature, legal under hexproof/
  shroud/protection); Flash lets this be done in response to an attack, at end of turn,
  etc.
- Bot: same target choice by policy; the bot must enforce hexproof/protection and must
  not target an illegal permanent.
- Edge cases: target removed in response (spell fizzles, no unattached Aura); creature
  gains protection from blue in response or while enchanted (target becomes illegal /
  Aura is put into graveyard as a state-based action because a blue Aura can't enchant
  it); creature control changes (restriction follows the new controller's untap step);
  Aura control changes (the Aura survives; the restriction is unchanged); the creature
  is tapped or untapped at attach time (no change); two Bonds on different creatures;
  the enchanted creature also has an "untap during each other player's untap step"
  effect (it untaps then); the enchanted creature is a token; the Aura is copied by an
  Aura-copy effect (the copy must attach or go to the graveyard).

### Shared primitives needed

Existing to reuse: `cardHasKeyword` / `isInstantSpeed` for Flash, mana payment, zone
model, graveyard, the generic attachment concepts in `equipment.ts` (but not its
enchant logic).

Missing:
- Aura card model: `enchant <quality>` targeting, attachment, and Aura state-based
  actions (unattached → graveyard; attached to an illegal host → graveyard).
- Enchant targeting legality including hexproof/shroud/protection; reusing the
  equipment hexproof/shroud check is possible but must be generalized from "equipment"
  to "Aura".
- Flash-aware casting for non-instant cards through the shared cast path (the timing
  helper exists; the cast pipeline must use it).
- Continuous "doesn't untap during its controller's untap step" restriction, applied in
  the untap step for the creature's current controller, distinct from absolute
  "can't untap" and from other untap effects.
- Control-change semantics for Auras (Aura control independent of enchanted permanent
  control) and for the untap restriction's controller.
- Protection/hexproof state-based cleanup for attachments.

---

## 4. Parker Luck

- **scryfall_id:** `e375bcf0-7fcb-4fe4-a7e8-a4cbf9b23e3c` (SPM #60, rare)
- **Mana cost:** `{2}{B}`
- **Type line:** Enchantment
- **Colors / identity:** black / black
- **Keywords:** none
- **Oracle text:**
  > At the beginning of your end step, two target players each reveal the top card of their library. They each lose life equal to the mana value of the card revealed by the other player. Then they each put the card they revealed into their hand.

### What must be implemented

**A. Triggered ability.**

- Trigger point: the beginning of **your** end step (not each end step). It is a
  triggered ability; it goes on the stack. It does not trigger on opponents' end steps.
- The trigger is mandatory. It targets **two players**; the two targets must be
  distinct (one instance of the word "target" cannot choose the same player twice). In a
  two-player game both players are necessarily the targets. In a multiplayer game the
  controller chooses any two distinct players, including themselves.
- Targets are chosen when the ability is put on the stack, not at resolution. If a
  targeted player leaves the game before resolution, standard multi-target rules apply
  (see edge cases).
- The ability resolves independently of the enchantment: if Parker Luck is destroyed in
  response, the trigger still resolves.

**B. Resolution.**

1. Each of the two targeted players reveals the top card of their library. The reveals
   are public and simultaneous. A player with an empty library reveals nothing (this is
   not a draw; no loss for an empty library).
2. Each player loses life equal to the **mana value of the card revealed by the other
   player**. This is life loss, not damage (damage prevention does not apply; "whenever
   you lose life" and "whenever an opponent loses life" triggers apply). Both losses are
   simultaneous. The amount is computed from the revealed card's mana value: `{X}` counts
   as 0 when the card is not on the stack, and for a split card the mana value is the sum
   of its halves; for a double-faced card use the front face. A player who revealed no
   card (empty library) loses 0, and the other player still loses the value of the card
   the first player would have revealed (nothing).
3. Then each player puts the card they revealed into their hand. This is **not a draw**:
   draw triggers do not fire, and "if you would draw" replacements do not apply. It is a
   library → hand move and can be affected by effects that replace "put into hand".
   A player who revealed no card puts nothing.
- The whole reveal → life loss → hand sequence is one resolution. Life totals and state-
  based actions are checked after the resolution. If both players reach 0 or less life
  simultaneously, the state-based actions are simultaneous (in a two-player game this can
  be a draw).
- The controller of the ability is the controller of Parker Luck at trigger time; "you"
  in the card text is that player.

### Choices and edge cases

- Human: in multiplayer, choose two distinct players. In a two-player game the targets
  are fixed. No other choice.
- Bot: choose two distinct players by policy. Note that the effect is symmetric: the
  controller also reveals and loses life based on the other player's card, so with three
  or more players a controller may prefer to choose two opponents; with exactly two
  players there is no choice. The bot must not see library tops before revealing.
- Edge cases: empty library for one or both players (no loss, reveal nothing, no draw);
  a revealed split card (combined mana value) and a revealed `{X}` card (X = 0);
  a card that is both a permanent and has a high mana value; simultaneous life loss
  bringing both players to 0; "whenever you lose life" triggers from both players;
  the enchantment destroyed in response; the enchantment blinked (only the new object's
  triggers); two Parker Lucks (two separate triggers, each with its own two targets);
  a targeted player leaving the game before resolution (standard multi-target handling
  must be documented; the effect is symmetric and cannot be half-applied, so this needs
  an explicit rules decision and test).
- An important ordering note: the trigger is put on the stack at the beginning of the
  end step; players may respond before the reveal.

### Shared primitives needed

Existing to reuse: `parsePhaseTriggers` recognizes "At the beginning of your end step"
(but only for its small effect set), the zone model and hand/graveyard, life totals.

Missing:
- Player targeting for non-permanent effects (one or multiple distinct players), with
  target legality and the correct multi-target fizzle/partial behavior.
- Beginning-of-end-step dispatch into a custom effect (the current phase-trigger parser
  only emits draw/life/scry/proliferate-ish effects).
- Simultaneous top-card reveal for multiple players, with public reveal and private hand
  afterward.
- Mana-value computation from a card (including X = 0, split cards, DFCs and adventures),
  shared with any other "mana value of a card" use.
- Simultaneous life loss for multiple players, with life-loss triggers and SBA/draw
  handling, distinct from damage.
- Library → hand "put" move that is not a draw and does not fire draw triggers.
- Empty-library handling for reveal (no loss) and a general "reveal nothing" path.
- Information-visibility logging for reveal (public) and hand (private).

---

## 5. Stenn, Paranoid Partisan

- **scryfall_id:** `07177a8e-5ded-4084-a22f-2d8fe933de7a` (DMU #221, rare)
- **Mana cost:** `{W}{U}`
- **Type line:** Legendary Creature — Human Wizard
- **P/T:** 2/2
- **Colors / identity:** white, blue / white, blue
- **Keywords:** none
- **Oracle text:**
  > As Stenn enters, choose a card type other than creature or land.
  > Spells you cast of the chosen type cost {1} less to cast.
  > {1}{W}{U}: Exile Stenn. Return it to the battlefield under its owner's control at the beginning of the next end step.

### What must be implemented

**A. "As Stenn enters, choose a card type other than creature or land."**

- This is a replacement effect (an "as enters" choice), not a triggered ability. It does
  not use the stack and cannot be responded to. It happens as the permanent enters,
  before it is on the battlefield, and the choice is stored on that permanent instance.
- The choice is mandatory. Legal card types are all card types except creature and land
  (for example artifact, battle, enchantment, instant, kindred/tribal, planeswalker,
  sorcery; the game should offer the legal types it supports and record the choice; it
  must not be limited to types present in the deck).
- The choice is made for every entry path: cast, reanimated, blinked, returned from
  exile, put onto the battlefield, and for a token or copy that enters as Stenn. A copy
  of Stenn made by a copy effect that enters as Stenn also chooses.
- If Stenn leaves and returns, it is a new object and chooses again (this is the point of
  its activated ability). If control of Stenn changes, the chosen type stays with the
  permanent.
- The choice must be shown in the UI for the human and made by policy for the bot.

**B. Static cost reduction.**

- "Spells you cast of the chosen type cost {1} less to cast."
  - Applies to spells cast by the controller of Stenn (the permanent's controller). If
    control changes, the new controller gets the reduction.
  - The spell must have the chosen card type. A spell with multiple types (for example an
    artifact creature spell) qualifies if it has the chosen type. On the stack only the
    cast half/front face's types count (split card: the half being cast; DFC: the front
    face).
  - It reduces the total cost by `{1}` of generic mana. It cannot reduce colored
    requirements. If the generic portion is less than `{1}`, it reduces only to zero; it
    never makes mana.
  - It applies to spells cast from any zone (hand, exile, graveyard via permission,
    command zone with an appropriate permission, etc.). It applies to additional costs
    and alternative costs as part of the total-cost calculation.
  - Cost increases and reductions are applied in the caster's chosen order; multiple
    reductions stack; this reduction must be combined with other cost modifiers (for
    example, the greatest-power helper) rather than replacing them.
  - If Stenn is not on the battlefield, no reduction. If the chosen type is, say,
    enchantment, enchantment spells (including this slice's Auras) get the reduction.

**C. Activated ability — blink Stenn.**

- `{1}{W}{U}: Exile Stenn. Return it to the battlefield under its owner's control at the
  beginning of the next end step.`
- It is an activated ability with no `{T}` cost, so it may be activated any time the
  controller has priority (instant timing), including the turn Stenn enters and while
  Stenn is tapped. It can be activated only if its controller can pay `{1}{W}{U}`.
- Resolution: exile Stenn. Exiling a token makes it cease to exist (the delayed return
  does nothing for it). Exiling a commander is not replaced by the command zone (the
  command-zone replacement applies to graveyard/hand/library, not exile).
- The resolution creates a **delayed triggered ability**: "return it to the battlefield
  under its owner's control at the beginning of the next end step."
  - "The next end step" is the next end step to begin, regardless of whose turn it is.
    If the ability is activated during the controller's own main phase or combat, that is
    the controller's own end step later in the same turn. If it is activated during an
    end step after that step has begun, the delayed trigger waits for the following end
    step (in a two-player game, the opponent's end step). Multiplayer simply uses the
    next end step in turn order.
  - When it resolves, the exiled card returns to the battlefield **under its owner's
    control** (which may differ from the player who activated the ability, if control
    had changed) and is a **new object**: it enters untapped, with summoning sickness,
    firing ETB triggers, and it repeats "As Stenn enters, choose a card type" (the
    returning permanent's controller, i.e. its owner, chooses).
  - If the exiled card changed zones before the delayed trigger resolves (returned by
    another effect, put into a graveyard from exile, etc.), the return does nothing. If
    it is already on the battlefield, nothing happens.
  - If the activated ability itself is countered or stifled, it never resolves, so Stenn
    is never exiled and no delayed trigger is created. If only the delayed triggered
    ability is countered/stifled, Stenn stays exiled.
- If the permanent was a copy (for example a Clone copying Stenn), the exiled card is the
  actual card; when it returns, it returns as its own printed self and applies its own
  "as enters" behavior. If it was a token copy, the token ceases in exile and does not
  return.

### Choices and edge cases

- Human: card-type chooser on every entry; then normal cast/activate prompts.
- Bot: choose a type by policy (for example the most common noncreature, nonland type in
  its hand/deck); choose when to use the blink.
- Edge cases: entering from reanimation/blink (still chooses); copy/token entries;
  control change (chosen type stays; reduction follows controller; blink returns to
  owner); two Stenns (legend rule; each permanent's chosen type and reduction apply to
  its own controller — a second copy under the same controller would stack reductions);
  activating the blink in response to removal; activating during an end step; the
  delayed return countered or the card moved; Stenn as a commander; the chosen type is a
  type with no spells in the deck; the chosen type is a split/DFC spell's off-stack
  combined type (must be evaluated on the cast half/front face); cost reduction combined
  with convoke, phyrexian mana, additional costs, and commander tax.

### Shared primitives needed

Existing to reuse: creature/legendary rules, zone model, mana payment, exile zone,
`isPlaneswalker`, `isPermanentCard`, `cardHasKeyword`.

Missing:
- "As enters, choose a card type" replacement effect with per-permanent-instance storage,
  all legal card types except creature/land, applied on every entry path and for
  copies/tokens.
- A general chosen-type static cost-reduction engine for spells (generic `{1}` reduction,
  any zone, additional/alternative costs, stacking with other modifiers). The current
  reduction helper is name-gated to greatest power.
- Ephemeral/instant-timing activated ability with no tap cost (the activation model must
  allow it while tapped and on the entry turn).
- Linked delayed triggered ability "at the beginning of the next end step" (return to the
  battlefield), with object identity, token cessation, owner control, new-object
  semantics and the "as enters" choice on return.
- Card-type classification of a spell on the stack (cast half / front face) versus the
  combined card in other zones.
- Control-change handling for static abilities and for owner-controlled returns.

---

## 6. Freed from the Real

- **scryfall_id:** `c47ee6f6-50c1-4f56-b9ce-4c309bfb92ca` (A25 #58, uncommon)
- **Mana cost:** `{2}{U}`
- **Type line:** Enchantment — Aura
- **Colors / identity:** blue / blue
- **Keywords:** Enchant
- **Oracle text:**
  > Enchant creature
  > {U}: Tap enchanted creature.
  > {U}: Untap enchanted creature.

### What must be implemented

**A. Casting and attachment.**

- Blue Aura, no Flash: cast at sorcery timing (main phase, empty stack, own turn) unless
  another effect grants Flash.
- "Enchant creature": must target a creature, any player's. Follow the same targeting
  legality as Bonds of Quicksilver (hexproof/shroud/protection from blue), the same
  resolution fizzle if the target is illegal, and the same Aura attachment/state-based
  rules (unattached Aura → graveyard; Aura put onto the battlefield without a legal host
  → graveyard).

**B. Two activated abilities of the Aura.**

- `{U}: Tap enchanted creature.` and `{U}: Untap enchanted creature.`
- The source of both abilities is the Aura, and the controller is the Aura's controller.
  They have no `{T}` cost, so they can be activated any number of times (limited only by
  available mana), any time the controller has priority (instant timing, on any turn,
  including during combat). They may be activated while the Aura is tapped (Auras are not
  normally tapped) and even on the turn the Aura enters.
- The effect does **not target** the creature: it says "enchanted creature", determined
  by the Aura's attachment at resolution. Therefore hexproof, shroud and protection do
  not stop it, and the Aura's controller may tap or untap an opponent's creature if the
  Aura is attached to that opponent's creature.
- Tap/untap semantics:
  - Tapping an already-tapped creature does nothing; untapping an untapped creature does
    nothing. The ability still resolves and the mana is still spent.
  - A creature that "can't be tapped" cannot be tapped by the tap ability. A creature
    that "can't untap" is not untapped by the untap ability. A restriction that only says
    "doesn't untap during its controller's untap step" (Bonds of Quicksilver) does **not**
    stop this untap ability, because it is not the untap step.
  - Tapping/untapping does not add or remove summoning sickness; untapping does not grant
    haste and does not let a creature attack if it is still summoning sick.
- If the Aura leaves the battlefield before the ability resolves, there is no "enchanted
  creature" and the ability does nothing (the source is gone; the ability still resolves).
  If the enchanted creature leaves, the Aura is put into the graveyard as a state-based
  action before the ability resolves, so the ability also does nothing. If the ability is
  still on the stack and the Aura is somehow still attached, the effect follows the
  current attached creature.
- If the Aura's controller uses the abilities on their own creature, the classic use is
  to untap a creature with a `{T}` ability (for example a mana creature) repeatedly, so
  the loop engine must allow unlimited activations and the same creature to be
  tapped/untapped and activated again.
- If the enchanted creature gains protection from blue, the Aura (blue) is put into the
  graveyard as a state-based action (it can't enchant it), so the abilities are lost.

### Choices and edge cases

- Human: choose the creature to enchant; choose when to tap/untap and which of the two
  abilities to use.
- Bot: same, using the shared activation enumerator. The bot must be able to tap an
  opponent's creature (to remove a blocker) or untap its own (to reuse an ability).
- Edge cases: Aura attached to an opponent's creature and controlled by a different
  player; Aura control change; creature control change (Aura stays attached); tapping an
  already-tapped creature; untapping an untapped one; "can't be tapped"/"can't untap"
  effects; source leaves in response; creature leaves in response; protection from blue
  gained while enchanted; the same creature targeted by multiple Freed from the Reals
  (each Aura has its own abilities, so each can tap/untap it — useful for loops); copying
  an Aura; attaching to a token; Aura entering without a legal host.

### Shared primitives needed

Existing to reuse: mana payment, `isInstantSpeed` (for the no-Flash case), zone model,
graveyard, equipment attachment concepts.

Missing:
- The Aura model from Bonds of Quicksilver (enchant targeting, attachment, state-based
  cleanup, protection/hexproof checks).
- Aura-hosted activated abilities that affect the enchanted permanent without targeting
  it, available at instant timing and repeatable.
- Tap/untap effect primitives with "already tapped/untapped is a no-op", "can't be
  tapped", and "can't untap" restrictions, and an untap event for triggers.
- Correct "source left the battlefield / enchanted creature left" resolution behavior for
  an Aura's abilities.
- Control separation between an Aura and its host, and control-change handling.
- Infinite-activation loop support (mana and tap/untap) for both seats.

---

## 7. Everythingamajig

- **scryfall_id:** `b3ab7126-4191-4632-be2b-3e972a96bc30` (UST #147b, rare)
- **Mana cost:** `{5}`
- **Type line:** Artifact
- **Colors / identity:** colorless / colorless
- **Keywords:** none
- **Oracle text:**
  > {2}, {T}: Draw a card. Activate only if you have no cards in hand.
  > {8}, {T}: You gain 10 life.
  > {4}, {T}, Sacrifice this artifact: You may put a silver-bordered or acorn permanent card from your hand onto the battlefield.

### What must be implemented

**A. Card pool and printing.**

- Unstable (`UST`) is a silver-bordered set; the card is not legal in normal constructed
  or Commander play. The deck/card-pool layer must classify it (and offer an explicit
  "un-rules" mode if the product supports one) rather than silently allowing it.
- This is the `147b` printing. Other Unstable printings named Everythingamajig have
  different ability sets. Implementation and tests must key to this Oracle text; a
  name-based shortcut would give the wrong abilities for the other printings.

**B. Three activated abilities.**

1. `{2}, {T}: Draw a card. Activate only if you have no cards in hand.`
   - Cost `{2}` generic plus tap. The permanent is an artifact, so it has no summoning
     sickness unless it is also a creature; if it is a creature at activation time,
     summoning sickness applies to the `{T}` cost (unless it has haste).
   - "Activate only if you have no cards in hand" is an activation legality check on the
     controller's hand at the moment of activation. It is not re-checked at resolution;
     responding to the ability (for example by making the controller draw) does not
     counter it. The controller is the activator.
   - Draw a card: normal draw from the top of the controller's library, with draw
     triggers and draw replacement effects. If the library is empty, the draw attempt
     makes the player lose the game as a state-based action (handle this, do not silently
     draw zero).
   - Tapping the artifact is a real cost; it must be untapped and, if it is a creature,
     not summoning sick.
2. `{8}, {T}: You gain 10 life.`
   - Cost `{8}` generic plus tap. No activation restriction. Gain 10 life: life-gain
     triggers and "if you would gain life" replacement effects apply. Tapping follows the
     same artifact/creature rules.
3. `{4}, {T}, Sacrifice this artifact: You may put a silver-bordered or acorn permanent card from your hand onto the battlefield.`
   - Cost `{4}` generic, tap, and sacrifice this artifact. The sacrifice is a cost, so the
     artifact is put into its owner's graveyard as the ability is activated; it is gone
     before responses and before resolution. Opponents may respond to the ability, and
     the ability still resolves even though its source is gone (the effect does not
     depend on the source).
   - The effect is optional: the controller may decline even with a legal card. If they
     accept, they choose a card in their hand that is a **permanent card** (a card with a
     permanent type: artifact, battle, creature, enchantment, land, planeswalker) **and**
     is **silver-bordered or acorn**. "Silver-bordered" covers the older Un-sets
     (Unglued, Unhinged, Unstable, and silver-bordered reprints); "acorn" covers Unfinity
     cards with the acorn security stamp. This is physical-card metadata the current
     catalog does not store; it needs a supplemental field or an explicit classification.
     Do not approximate by set alone for Unfinity (Unfinity contains both acorn and
     non-acorn cards).
   - The chosen card is **put onto the battlefield**, not cast: no mana, no additional
     costs, no timing restriction, and no "when you cast" triggers. It enters under the
     controller's control as a new object, fires "enters the battlefield" triggers, and
     applies all "as it enters" choices:
     - an Aura must attach to a legal permanent, or it is put into its owner's graveyard;
     - a land enters (it does **not** use the land drop; you can still play a land);
     - a planeswalker enters with its printed loyalty (no compleated reduction, since it
       was not cast);
     - a battle enters with its defense counters;
     - a creature enters with summoning sickness and any "enters tapped" clause applies;
     - copy/Clone-style "you may have this enter as a copy" and "as enters, choose"
       effects apply.
   - If the card is an instant or sorcery card, it is not a permanent card and cannot be
     chosen.
   - If the ability is countered, the artifact is still sacrificed (cost paid). If the
     artifact was a token, it ceases to exist in the graveyard normally.

**C. General.**

- The artifact is colorless; costs are colorless/generic. The artifact can be tapped and
  untapped.
- If it becomes a creature, its `{T}` abilities are subject to summoning sickness.
- The card has no other abilities in this printing.

### Choices and edge cases

- Human: choose among the three abilities; the first is offered only when the hand is
  empty; the third opens an optional hand chooser filtered to silver-bordered/acorn
  permanent cards.
- Bot: policy for which ability to use and whether to use the third (and which card). The
  bot must respect the empty-hand condition and the sacrifice cost, and must not use the
  first ability with a nonempty hand.
- Edge cases: empty library on the draw ability (loss); hand empty vs. one card; drawing
  in response to the first ability (legal, no retroactive counter); activating the third
  and then the artifact being destroyed in response (already sacrificed; ability still
  resolves); no legal card in hand for the third (may decline); the chosen card is an
  Aura with no legal host (graveyard); a land (no land drop used); a planeswalker (printed
  loyalty); a battle (defense counters); a Clone/Stenn-style "as enters" choice; the
  artifact animated into a creature and summoning sick; "can't sacrifice" effects; the
  artifact controlled by a non-owner (sacrifice goes to owner's graveyard); the `147b`
  variant versus other Everythingamajig printings.

### Shared primitives needed

Existing to reuse: mana payment, `isPermanentCard`, artifact/creature model, tap/untap,
sacrifice as a cost concept, zone model, graveyard/exile.

Missing:
- "Activate only if [condition]" activation restrictions (hand size here), checked at
  activation.
- Draw and gain-life with triggers/replacements and the empty-library loss for draws.
- Putting a card from hand onto the battlefield (not cast), with Aura attachment, land
  entry (no land drop used), planeswalker loyalty, battle defense, "enters tapped",
  copy/"as enters" choices, and ETB triggers.
- Card metadata/classification for silver-bordered and acorn, plus a normal-format
  card-pool classifier that refuses Un-set cards (or an explicit un-rules mode).
- A "permanent card" predicate that is correct for split cards and DFCs.
- Optional hand-card selection with a metadata filter, for both seats.
- Abilities resolving after their source has been sacrificed (generally should already
  be true, but must be verified for the table and bot).

---

## 8. Heaven // Earth

- **scryfall_id:** `b0bd107d-3915-4177-aa02-9106f3abbd86` (OTC #230, rare)
- **Mana cost:** `{X}{G} // {X}{R}{R}`
- **Type line:** Instant // Sorcery
- **Colors / identity:** green, red / green, red
- **Keywords:** Aftermath
- **Oracle text:**
  > Heaven deals X damage to each creature with flying.
  > —
  > Aftermath (Cast this spell only from your graveyard. Then exile it.)
  > Earth deals X damage to each creature without flying.

### What must be implemented

**A. Split-card model.**

- The card has two faces: **Heaven** (Instant, `{X}{G}`, green) and **Earth** (Sorcery,
  `{X}{R}{R}`, red, with aftermath). The catalog stores one row; the rules layer must
  split `name` on `//`, `mana_cost` on `//`, `type_line` on `//`, and the Oracle text into
  the two faces.
- Characteristics depend on zone:
  - **Not on the stack** (hand, library, graveyard, exile, command): the card has the
    combined characteristics of both halves. It is both an instant and a sorcery; it is
    both green and red; its mana value is the **sum** of its halves' mana values with
    `{X}` = 0 (here 1 + 2 = 3, matching the catalog `cmc`). This matters for effects that
    look at a card's types, colors or mana value in those zones (for example Parker Luck's
    mana-value reveal, Stenn's chosen card type, "reveal a sorcery" effects).
  - **On the stack**: only the cast half's characteristics exist. Heaven is a green
    instant with mana value 1 + X; Earth is a red sorcery with mana value 2 + X; the spell
    has the cast half's name. The other half is ignored for targeting, color, type,
    counters and cost.
- Casting: choose a half and pay that half's cost; choose X for that half (X may be 0).
  The other half's X is irrelevant.
- If the spell is copied, the copy has the cast half's characteristics. A copy that
  resolves with Earth's effect does not exile a card (a copy is not a card; it ceases to
  exist when it leaves the stack).

**B. Heaven.**

- Green instant: normal instant timing, from hand (or any zone with a permission). No
  targets. `X` is chosen at cast time and may be 0.
- Resolution: deal X damage to **each creature with flying** (all players' creatures; not
  a target). The set is evaluated as the spell resolves. Damage is simultaneous.
  - Protection from green prevents the damage (the source is green). Other damage
    prevention/replacement applies.
  - Indestructible creatures still take damage but are not destroyed.
  - Damage triggers fire per creature (for example "whenever a creature is dealt damage").
  - If X = 0, no damage is dealt (0 damage is not damage), so no damage triggers.
  - Lethal damage is destroyed by state-based actions after the spell resolves.
  - Phased-out creatures are not affected; tokens are affected normally.
- The spell has no targets, so it can be cast even with no flying creatures (it does
  nothing).

**C. Earth and aftermath.**

- Earth is a red **sorcery**: it can only be cast at sorcery timing (main phase, empty
  stack, controller's turn).
- Aftermath: Earth may be cast **only from the caster's graveyard** ("your graveyard";
  normally this is the owner's graveyard because a player's cards go to their own
  graveyard). The permission does not let it be cast from hand, exile, library or command
  zone, and other cast-from-zone permissions do not override "only from your graveyard."
- If Earth resolves, it is exiled (**not** put into the graveyard). If Earth is countered,
  it was not resolved, so it goes to the graveyard; because aftermath only restricts the
  zone and does not say "once", it could be cast again from the graveyard later if the
  controller has the mana — this is an unusual edge case that must be decided and tested
  against the current rules.
- Resolution: deal X damage to **each creature without flying** (all players' creatures;
  not a target). Same damage rules as Heaven, but the source is red, so protection from
  red prevents it.
- The typical line is: cast Heaven from hand, it resolves and the card goes to the
  graveyard (split card), then cast Earth from the graveyard; Earth resolves and the card
  is exiled.
- If the card is moved out of the graveyard before Earth is cast, it cannot be cast. If
  an effect lets the controller cast an instant/sorcery from the graveyard, that is not
  needed for Earth (aftermath already does it) and does not let Heaven be cast from the
  graveyard unless a separate permission exists.

### Choices and edge cases

- Human: choose the half when casting; choose X; for Earth the UI must only offer it from
  the graveyard and only at sorcery timing.
- Bot: choose the half by board state (for example Heaven against fliers, Earth against
  ground creatures), choose X by available mana and board, and know that Earth is only
  available from the graveyard at sorcery timing.
- Edge cases: X = 0; no creatures with/without flying; creatures gaining or losing flying
  before resolution; protection from green/red; indestructible; damage triggers; a
  creature with deathtouch irrelevant; two creatures with one at lethal; the spell
  countered (Earth returns to graveyard, Heaven returns to graveyard); Earth exiled on
  resolution; Earth copied; the card's combined mana value in the graveyard for Parker
  Luck; Stenn choosing "instant" or "sorcery" and how it applies to the cast half; a
  "reveal a sorcery card" effect seeing the card in hand as both instant and sorcery;
  aftermath on a non-graveyard cast attempt; a cast-from-exile permission conflicting
  with aftermath.

### Shared primitives needed

Existing to reuse: mana payment, damage effect, zone model, graveyard/exile, `isInstantSpeed`
(but see the hazard: it reads the front face only, so it would treat the whole card as an
instant).

Missing:
- A split-card model with per-face name/cost/type/color/oracle and zone-dependent
  combined-versus-single-face characteristics.
- Half selection during casting and per-half cost/X payment, integrated with the shared
  cast/timing/cost pipeline.
- Aftermath: cast-from-graveyard permission restricted to the Earth half, sorcery timing,
  and exile-on-resolution (but graveyard on counter), with the recast edge case decided.
- Damage-to-a-filtered-set (each creature with/without flying), not targeting, evaluated
  at resolution, simultaneous, with 0-damage nonevent, protection, indestructible,
  damage triggers, and lethal-damage SBA.
- Mana-value computation for split cards in non-stack zones (sum) versus on the stack
  (cast half), and type/color queries in both modes.
- Copy handling for split spells (copy resolves, "exile it" does nothing to a nonexistent
  card).
- Correct front-face/combined behavior in `parseManaCostDetailed`, `getManaCostTotal`,
  `isInstantSpeed`, `isPermanentCard`, `canPlayCardNow` and any "mana value of a card"
  helper.

---

## 9. Jace, the Perfected Mind

- **scryfall_id:** `64e6a8d1-ae75-45bd-af62-9a622620cb5c` (ONE #57, mythic)
- **Mana cost:** `{2}{U}{U/P}`
- **Type line:** Legendary Planeswalker — Jace
- **Loyalty:** 5
- **Colors / identity:** blue / blue
- **Keywords:** Mill, Compleated
- **Oracle text:**
  > Compleated ({U/P} can be paid with {U} or 2 life. If life was paid, this planeswalker enters with two fewer loyalty counters.)
  > +1: Until your next turn, up to one target creature gets -3/-0.
  > −2: Target player mills three cards. Then if a graveyard has twenty or more cards in it, you draw three cards. Otherwise, you draw a card.
  > −X: Target player mills three times X cards.

### What must be implemented

**A. Casting and compleated.**

- Jace is a blue planeswalker spell. Cast at sorcery timing, paying `{2}{U}{U/P}`.
- `{U/P}` (phyrexian blue) is paid either with one blue mana or with 2 life. The choice is
  made per phyrexian symbol while casting. The player must have the life to pay it (you
  can't pay more life than your life total); paying life can put the player at 0, which
  causes a loss by state-based action after the spell is cast.
- Compleated is a static ability of the spell: if the controller paid life (rather than
  mana) for **at least one** `{U/P}` in the cost, the planeswalker enters the battlefield
  with **two fewer** loyalty counters (a flat −2, not per symbol; this card has one
  symbol). Paying `{U}` enters with 5; paying 2 life enters with 3.
- The reduction applies only to a cast spell where life was actually paid during that
  cast. If Jace enters without being cast (reanimation, blink, "put onto the battlefield",
  a copy token of a planeswalker spell), no life was paid and it enters with the printed
  loyalty (5). A Clone-style copy of Jace enters with the copied card's printed loyalty.
- Cost modifiers (for example Stenn choosing planeswalker) reduce the generic/colored
  parts, not the phyrexian symbol; the compleated choice still applies.
- Planeswalker entry: loyalty counters equal to the adjusted loyalty; applies any
  "enters with additional/ double loyalty counters" effects.

**B. Planeswalker rules.**

- Loyalty abilities are activated only as a sorcery: the controller's main phase, empty
  stack, the controller has priority, and only one loyalty ability of that permanent per
  turn (per permanent object).
- Loyalty costs modify loyalty counters as a cost. A −X cost can't be paid with more
  loyalty than Jace has. If paying the cost takes loyalty to 0, Jace is put into the
  graveyard by state-based action, but the ability is already on the stack and still
  resolves (for example, a −2 from 2 loyalty still mills/draws).
- Damage dealt to Jace removes loyalty counters (combat damage from attackers attacking
  Jace, and spells/abilities that damage a planeswalker). At 0 loyalty, Jace is put into
  the graveyard. Jace can be attacked; the defending player may block; combat damage to
  Jace is not life loss. "When Jace dies/leaves" triggers apply.

**C. +1 ability.**

- `+1: Until your next turn, up to one target creature gets -3/-0.`
- Adding one loyalty counter is the cost. Target is **up to one** creature: the controller
  may choose zero or one legal creature (any player's). If one is chosen, it must be a
  creature when the ability is put on the stack; if it is illegal at resolution, the
  ability resolves but does nothing (no re-target).
- Effect: the creature gets -3 power and -0 toughness until the controller's next turn
  (the effect ends as that turn begins). It is a continuous power/toughness modification;
  power can't go below 0; toughness is unchanged, so this alone does not kill a creature.
  It does not remove abilities. The effect persists even if Jace leaves the battlefield.
  Multiple +1 activations on later turns do not overlap because the previous effect ends
  at the start of the next turn; an extra turn or a copied ability is the only way to
  stack them.
- The "until your next turn" duration must be tracked to the start of the controller's
  next turn, not to the end of the current turn.

**D. −2 ability.**

- `−2: Target player mills three cards. Then if a graveyard has twenty or more cards in it, you draw three cards. Otherwise, you draw a card.`
- Removing two loyalty counters is the cost. Target one player (any player; the controller
  may target themselves or an opponent). If the target is illegal at resolution, the
  ability does not resolve (no mill, no draw).
- Mill three: put the top three cards of the targeted player's library into their
  graveyard. If fewer than three remain, mill all; if the library is empty, mill zero (no
  draw-from-empty loss, because this is mill, not draw). Mill replacement effects apply
  (for example "if you would mill, mill twice as many"). Mill events/triggers fire per
  card, and "whenever you mill" triggers fire.
- Then check whether **any** graveyard has twenty or more cards (all players' graveyards,
  after the mill). If yes, the controller draws three cards; otherwise the controller
  draws one. The draw is the controller's, not the targeted player's. Draw triggers and
  draw replacements apply; drawing from an empty library loses the game by state-based
  action.
- The check is a one-time conditional inside the resolution, not a separate trigger. The
  milled player's own graveyard can satisfy the condition.

**E. −X ability.**

- `−X: Target player mills three times X cards.`
- X is chosen as the ability is activated. X must be a nonnegative integer no greater than
  Jace's current loyalty (you can't pay more loyalty than it has). Under the general X
  rules X = 0 is permitted unless the rules text says otherwise; if X = 0 the ability still
  targets and resolves, milling zero. (Confirm against the current CR and record the
  decision.)
- Removing X loyalty counters is the cost. Target one player. If illegal at resolution,
  the ability does not resolve.
- Mill 3X cards as one mill action: for X = 2, mill six cards; for X = 0, mill none. If
  fewer remain, mill all. Mill replacements, per-card triggers and "whenever you mill"
  triggers apply. No draw-from-empty loss.
- If the cost reduces loyalty to 0, Jace dies after activation but the mill still
  resolves.

### Choices and edge cases

- Human: during casting choose `{U}` or 2 life for the phyrexian symbol; choose loyalty
  ability each turn; choose the +1 target (or none); choose the −2/−X target player;
  choose X.
- Bot: must choose the compleated payment (do not pay life if it would lose or leave the
  bot too low), choose a loyalty ability and targets by policy, choose X, and avoid
  illegal targets.
- Edge cases: paying life at 2 life (legal but fatal); reanimation/blink/copy entries (5
  loyalty, no compleated); Clone enters with printed loyalty; −2 or −X at exactly enough
  loyalty (Jace dies, ability resolves); damage to Jace reducing loyalty; attacking Jace
  and blocking; +1 with zero targets; +1 target removed in response; -3/-0 on a creature
  with power 0 or less (power floor 0); "until your next turn" expiring at turn start;
  multiple planeswalkers and the once-per-turn-per-permanent rule; an extra turn;
  mill replacement effects; a graveyard reaching 20 because of the mill itself; two
  graveyards, one of them 20+; empty library on the draw; the targeted player leaving the
  game; Stenn type reduction and Party Thrasher convoke interacting with the cost;
  phyrexian symbol and cost changes; a copy of the spell (copy token) not paying life.

### Shared primitives needed

Existing to reuse: `isPlaneswalker`, loyalty display, the narrow "damage to planeswalker
reduces loyalty" path, mana payment, `parsePhaseTriggers` (not used here), zone model.

Missing:
- A full planeswalker model: loyalty counters, entering loyalty, loyalty abilities,
  once-per-turn-per-permanent and sorcery-timing restrictions, damage-to-planeswalker,
  attacking/blocking planeswalkers, SBA at 0 loyalty, "dies/leaves" triggers.
- Phyrexian mana payment ({U} or 2 life per symbol), with the life-payment event, the
  "can't pay more life than you have" check, and the compleated static modifier
  (flat −2 loyalty when any life was paid).
- Cost-reduction interaction with phyrexian symbols.
- Continuous power/toughness modification with a duration ("until your next turn"),
  power-only, layering, power floor, and expiration at the start of the controller's next
  turn.
- "Up to one target creature" optional targeting for abilities.
- Mill engine (mill N from a player's library, replacement effects, per-card triggers,
  empty-library no-loss, "whenever you mill") shared with Parker Luck-style effects.
- Multi-graveyard size query ("a graveyard has 20+ cards") evaluated at resolution.
- Draw N with triggers/replacements and empty-library loss handled by the shared draw
  primitive, not a silent slice.
- −X activation with X chosen, loyalty-cost validation, and X = 0 handling.
- Conditional ("Then if …") within a single resolution.

---

## 10. Drumbellower

- **scryfall_id:** `c19e0ebf-ca94-4684-8b2c-68e592b65a24` (SOC #143, rare)
- **Mana cost:** `{2}{W}`
- **Type line:** Creature — Spirit
- **P/T:** 2/1
- **Colors / identity:** white / white
- **Keywords:** Flying
- **Oracle text:**
  > Flying
  > Untap all creatures you control during each other player's untap step.

### What must be implemented

**A. Flying.**

- Evasion: Drumbellower can be blocked only by a creature with flying or reach; it can
  block a creature with flying (and can block a creature without flying). Flying matters
  for combat legality and block declaration. `cardHasKeyword` already detects it; the
  combat model must apply it to both seats.
- Flying does not otherwise affect the untap ability.

**B. Static ability — untap during each other player's untap step.**

- "Untap all creatures you control during each other player's untap step" is a **static
  ability**, not a triggered ability. It does not use the stack and cannot be responded
  to. It applies during the untap step of every player other than Drumbellower's
  controller.
- During that opponent's untap step, all creatures controlled by Drumbellower's
  controller untap, at the same time as the untap step's normal turn-based untap action
  (no player receives priority during the untap step; an effect that would trigger during
  the untap step waits until the next priority).
- It untaps **creatures only**, including Drumbellower itself and tokens, and including
  creatures that entered tapped. It does **not** untap noncreature permanents (lands,
  artifacts, enchantments, planeswalkers).
- It untaps creatures controlled by Drumbellower's controller, regardless of who owns
  them. If Drumbellower's control changes, the new controller benefits.
- In multiplayer, it untaps the controller's creatures during each opponent's untap step
  (so multiple times per round), but not during the controller's own untap step. In a
  two-player game, it untaps the controller's creatures during the opponent's untap step.
- Multiple Drumbellowers controlled by the same player are redundant; controlled by
  different players, each untaps its own controller's creatures during the other
  players' untap steps.
- Untap restrictions:
  - A creature with an absolute "can't untap" is not untapped.
  - A creature that only "doesn't untap during its controller's untap step" (for example
    one enchanted by Bonds of Quicksilver) **is** untapped by Drumbellower during another
    player's untap step, because that restriction only applies to its own controller's
    untap step.
  - Phased-out permanents are not on the battlefield and are not untapped.
  - Summoning sickness is unaffected: untapping does not grant haste; a creature that
    entered this turn still can't attack.
- If the untap step is skipped, the ability does not apply (no step). If only the
  controller's own untap action is skipped, this is still the other player's step and the
  ability still untaps the controller's creatures.
- If Drumbellower leaves the battlefield, the ability stops immediately; no untap occurs
  in later steps. It works while Drumbellower is tapped.

### Choices and edge cases

- Human/bot: no choices; the untap is automatic. But both seats' engines must run the
  human's and the bot's untap steps and apply the opponent's Drumbellower at the correct
  time. The bot turn model must not skip the human's untap step (and vice versa).
- Edge cases: Drumbellower itself tapped (still untaps itself and others); creatures
  entering tapped; tokens; creatures with Bonds of Quicksilver; absolute "can't untap";
  phased-out creatures; multiple Drumbellowers; control change; Drumbellower destroyed
  before the opponent's untap step; untap step skipped; noncreature permanents not
  untapping; summoning sickness after untapping; a creature that is both Drumbellower and
  another permanent type.
- Because it is static, do not implement it as an "at the beginning of" trigger; doing so
  would incorrectly use the stack, require priority during the untap step, and be
  counterable.

### Shared primitives needed

Existing to reuse: `cardHasKeyword` (Flying), the combat model, creature/tap state,
zone model.

Missing:
- A real untap step in the turn engine for both seats, with the turn-based untap action,
  "no priority during untap step", skipped-step handling, and phasing.
- A static "untap creatures during each other player's untap step" effect, evaluated from
  the source's controller, not implemented as a trigger.
- Untap restriction layers distinguishing the step-scoped "doesn't untap during its
  controller's untap step" from absolute "can't untap".
- Correct "control" queries for static effects (source controller), including control
  changes.
- Redundancy handling for multiple instances of the same static untap effect.
- Cross-seat turn simulation so the opponent's static untap is applied when the other
  seat's untap step runs.

---

## Cross-card summary: primitives that do not exist yet

The following are absent from the current shared layer and are required by at least one
card in this slice. Several are required by multiple cards, so build them once in a
shared resolver used by both the human and bot seats — never as per-card workarounds.

1. **Aura / enchant model**: `enchant <quality>` targeting (any player's creature), Aura
   attachment, unattached-Aura state-based action, Aura-without-legal-host handling,
   protection/hexproof/shroud targeting and attachment cleanup. (Bonds of Quicksilver,
   Freed from the Real; also Everythingamajig for Aura cards put from hand.)
2. **Flash-aware cast pipeline** for non-instant cards (the timing helper exists; the
   cast path must use it). (Bonds of Quicksilver.)
3. **Continuous "doesn't untap during its controller's untap step"** restriction, distinct
   from absolute "can't untap", applied for the creature's current controller. (Bonds of
   Quicksilver; interacts with Drumbellower.)
4. **Aura-hosted activated abilities** that affect the enchanted permanent without
   targeting, no `{T}` cost, repeatable at instant timing, with correct source/creature-
   left behavior. (Freed from the Real.)
5. **Tap/untap effect primitives** with already-tapped/untapped no-ops, "can't be tapped",
   "can't untap", and an untap event for triggers. (Freed from the Real, Drumbellower.)
6. **Static keyword grant to a filtered set of spells**, evaluated during casting.
   (Party Thrasher.)
7. **Convoke payment engine**: choose untapped controlled creatures; each pays `{1}` or
   one mana of its color; no summoning-sickness restriction; tokens; multicolor choice;
   shared with the cost-payment resolver. (Party Thrasher.)
8. **"Cast from exile" provenance** on a cast. (Party Thrasher.)
9. **Beginning-of-first-main-phase trigger dispatch**, and a general phase model with
   first main versus postcombat main, skipped phases, and extra phases. (Party Thrasher.)
10. **Beginning-of-end-step custom-effect dispatch** (the current parser only recognises
    the trigger, and only for a few effects). (Parker Luck, Stenn delayed return.)
11. **Optional discard-from-hand on resolution** with the affected player as chooser, and
    a discard event for triggers. (Party Thrasher.)
12. **Exile top N, choose one, leave the rest exiled**, with public-exile semantics and a
    choice prompt. (Party Thrasher.)
13. **"Play this card this turn" permission object** tied to a card identity and an
    expiration, integrated with normal timing, land drops and costs, for both seats.
    (Party Thrasher.)
14. **Player targeting for non-permanent effects** (single, multiple distinct players,
    "up to"), with target legality and multi-target fizzle/partial rules. (Parker Luck,
    Jace.)
15. **Simultaneous top-card reveal** for multiple players, public reveal, private hand
    afterward, and empty-library reveal (no loss). (Parker Luck.)
16. **Mana-value computation from a card** (X = 0, split cards sum, DFCs, adventures),
    shared by reveal/life-loss and any "mana value" check. (Parker Luck, Heaven // Earth,
    Stenn.)
17. **Simultaneous life loss for multiple players**, with life-loss triggers, SBA/draw
    handling, distinct from damage. (Parker Luck.)
18. **Library → hand "put" move that is not a draw** (no draw triggers/replacements).
    (Parker Luck.)
19. **"As enters, choose a card type"** replacement effect, per instance, all legal card
    types except creature/land, on every entry path and for copies/tokens. (Stenn.)
20. **General chosen-type static cost-reduction engine** for spells (generic `{1}`,
    any zone, additional/alternative costs, stacking with other modifiers). (Stenn;
    interacts with phyrexian Jace and split Heaven // Earth.)
21. **Linked delayed triggered ability "at the beginning of the next end step"** with
    object identity, token cessation, owner control, new-object semantics, and the
    "as enters" choice on return. (Stenn.)
22. **Split-card model** with per-face characteristics, zone-dependent combined versus
    single-face characteristics, half selection at cast time, and per-half cost/X.
    (Heaven // Earth.)
23. **Aftermath** cast-from-graveyard permission restricted to the Earth half, sorcery
    timing, exile on resolution, graveyard on counter, and the recast edge case.
    (Heaven // Earth.)
24. **Damage to a filtered set of creatures** ("each creature with/without flying"), not
    targeting, evaluated at resolution, simultaneous, 0-damage nonevent, protection,
    indestructible, damage triggers, lethal-damage SBA. (Heaven // Earth.)
25. **Copy handling for split spells** (a copy resolves; "exile it" does nothing to a
    nonexistent card). (Heaven // Earth.)
26. **"Activate only if [condition]" activation restrictions** (hand size). (Everythingamajig.)
27. **Put a card from hand onto the battlefield (not cast)**, with Aura attachment, land
    entry without a land drop, planeswalker loyalty, battle defense, "enters tapped",
    copy/"as enters" choices and ETB triggers. (Everythingamajig.)
28. **Silver-bordered / acorn metadata and card-pool classification**, plus a normal-format
    refusal or explicit un-rules mode, and a "permanent card" predicate correct for split
    cards/DFCs. (Everythingamajig.)
29. **Full planeswalker model**: loyalty counters and entry, loyalty abilities and
    once-per-turn-per-permanent at sorcery timing, damage-to-planeswalker,
    attacking/blocking planeswalkers, SBA at 0 loyalty, dies/leaves triggers. (Jace.)
30. **Phyrexian mana payment and compleated**: `{U}` or 2 life per symbol, life-payment
    event, "can't pay more life than you have", flat −2 loyalty when life was paid, and
    cost-reduction interaction. (Jace.)
31. **Continuous power/toughness modification with a duration** ("until your next turn"),
    power-only, layering, power floor, expiration at turn start. (Jace.)
32. **Mill engine**: mill N from a player's library, replacement effects, per-card triggers,
    empty-library no-loss, "whenever you mill"; shared. (Jace; also useful for Parker
    Luck-style effects and future cards.)
33. **Multi-graveyard size query** ("a graveyard has 20+ cards") at resolution. (Jace.)
34. **−X activation** with X chosen, loyalty validation, X = 0 handling. (Jace.)
35. **Real untap step for both seats** with static untap effects, no priority during the
    step, skipped-step handling, phasing, and untap restriction layers. (Drumbellower;
    also Bonds of Quicksilver.)
36. **Static "untap during each other player's untap step"** effect, controller-based, not
    a triggered ability, with redundancy and control-change handling. (Drumbellower.)
37. **Draw N with triggers/replacements and empty-library loss** in the shared draw
    primitive (the current `applyEffectsBatch` draw silently slices the library).
    (Everythingamajig, Jace.)

## Notes on parser hazards found while auditing

The current regex parsers would produce wrong or missing behavior if these cards reached
the generic paths:

- `parsePhaseTriggers` has no "first main phase" branch, so Party Thrasher's trigger is
  invisible; it recognizes Parker Luck's end-step trigger but has no branch for the reveal
  effect, so it emits nothing (safer but incomplete).
- `parseCardEffects` would match "draw a card" in Everythingamajig's `{2}, {T}` ability as
  an **unconditional** draw, ignoring the `{T}`/`{2}` cost and the "no cards in hand"
  restriction; it would match "you gain 10 life" unconditionally; it would not parse the
  third ability's "put … onto the battlefield."
- `parseCardEffects` would match "exile the top two cards" in Party Thrasher? It does not
  have an "exile top N" effect kind, so it emits nothing — incomplete, but not wrong. It
  would not parse "you may play that card."
- `getTargetingSpec` returns null for every card in this slice that needs a target:
  Parker Luck (enchantment), Party Thrasher (creature), Stenn (creature), Freed from the
  Real (Aura abilities), Everythingamajig (artifact abilities) and Jace (planeswalker).
  It would also return null for Heaven (the damage regex requires a numeric amount, and
  the damage is to "each creature", not "any/target"), so no false target is produced —
  but also no correct resolution.
- `isInstantSpeed` reads only the front face of `Heaven // Earth`, so the whole card is
  treated as an instant; Earth must be sorcery-speed. `parseManaCostDetailed` also reads
  only the front face (`{X}{G}`), so Earth's `{X}{R}{R}` and the combined mana value are
  wrong for any non-front-face use.
- `parseManaCostDetailed` models `{U/P}` as plain blue (`colored['U'] += 1`), so Jace
  offers no life alternative and `getManaCostTotal` reports the wrong total for compleated
  purposes.
- `buildTokenCard` supports only Treasure and a white Spirit Soldier; it cannot build the
  cards this slice might put onto the battlefield or copy.
- `applyEffectsBatch`'s draw case slices the library without the empty-library loss, and
  its life case is single-player; it has no mill, reveal, simultaneous multi-player life
  loss, "put into hand", or "put onto battlefield" cases.
- The table's loyalty path only reduces loyalty when damage is applied; it does not model
  attacking a planeswalker, loyalty ability timing, or the once-per-turn rule.

## Ledger

No status in `coverage.csv` was changed by this audit. All ten rows remain as they were
(`pending` in the file read for this slice); an audit is not implementation and not
verification.
