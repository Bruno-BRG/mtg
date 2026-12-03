# Batch 11, slice 6 — rules audit (data rows 1051–1060)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1051–1060 excluding
  the header (batch 11, slice 6).
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, keywords,
  P/T and printing were read from that table by `scryfall_id`. Every `scryfall_id` below
  is reproduced verbatim from the CSV/catalog row.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today (as observed in this
  tree). "Missing" means it does not exist and must be built once, shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing | status |
| --- | --- | --- | --- | --- | --- |
| 1051 | 11 | Consulate Surveillance | 72c92238-7765-48ee-a799-9e8b68ec118d | KLD, uncommon, #10 | pending |
| 1052 | 11 | Deadly Wanderings | 23bb5d9f-9b12-482a-91b4-6786e8310805 | DTK, uncommon, #94 | pending |
| 1053 | 11 | Pharika's Cure | c0efc963-5848-44eb-a654-c08b5bd4501d | THS, common, #100 | pending |
| 1054 | 11 | Goblin Artillery | 674bd59d-9d6d-434d-974f-3aa1cbd770b5 | M10, uncommon, #138 | pending |
| 1055 | 11 | Into Thin Air | d0f31ff9-f403-4082-88f8-65807c0af812 | 5DN, common, #33 | pending |
| 1056 | 11 | Dwarven Lieutenant | ea9a38b1-4676-425a-b40d-4fb478966024 | FEM, uncommon, #52 | pending |
| 1057 | 11 | Tempt with Immortality | c87ff489-2d9c-4f04-a169-9eafb046dd7e | C13, rare, #95 | pending |
| 1058 | 11 | Azorius Senate | d4578c92-019a-4a13-ada0-380d63cd9294 | FCLU, common, #1 | pending |
| 1059 | 11 | Void Snare | 94efe426-0fb2-4a24-9b50-914e48105b57 | M15, common, #82 | pending |
| 1060 | 11 | Pulsemage Advocate | 0dce0e8f-9ad6-42b6-af61-c883613efc97 | JUD, rare, #19 | pending |

## Shared primitive inventory (what exists today)

Observed in this tree. These are the only reusable pieces the cards below may build on,
and several are narrower than their names suggest.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` / `canPayMana` / `spendMana` — colored, colorless, generic
    and two-color hybrid payment from a fixed pool. **Phyrexian symbols are collapsed to
    their colored half**, so `{B/P}` is priced as a hard `{B}` and the 2-life alternative
    is lost. There is no X announcement, no energy payment and no general cost-modifier
    pipeline. The only reduction helper is Henge-specific:
    `hasGreatestPowerCostReduction` / `applyGreatestPowerCostReduction`, which subtracts
    from `generic` only and does not model affinity or any other per-permanent count.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus **one unsigned
    numeric counter value**. That number is reused as loyalty for planeswalkers. There is
    no typed counter store, no separate +1/+1 vs -1/-1 layer, no counter-kind selection,
    and no base-power/toughness setting.
  - `cardHasKeyword(card, keyword)` — a text/keyword-column matcher. It is not an
    enforcement engine: it cannot restrict blockers (flying/reach), schedule a first
    strike step, make deathtouch damage lethal, apply lifelink life gain, or apply
    indestructible/trample.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard`, `isInstantSpeed`, `isPermanentCard`,
    `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `parsePhaseTriggers` — upkeep/end step only, and only for `proliferate`, `draw`,
    `gain_life`, `lose_life`, `scry`. It has no attack trigger, death trigger,
    "artifact enters" trigger, graveyard trigger or intervening-if support.
  - `parseCardEffects` / `ParsedCardEffect` — a **text matcher**, not a resolver. It tags
    `draw`, `gain_life`, `lose_life`, `scry`, `surveil`, `tutor`, `create_token`,
    `proliferate`, `destroy_or_exile_target`, `counter_spell`, `damage`. It is
    zone-, trigger-, target- and condition-blind. Critically, `castSpell` in `Show.tsx`
    runs `parseCardEffects` on every **permanent** card and treats the result as
    enters-the-battlefield effects, so a static/activated sentence can be applied on
    cast. That is a false positive, not support.
  - `getTargetingSpec(card)` — only for instant/sorcery, and only destroy/exile/bounce
    of a **permanent** or damage with a bare amount. It has no "target creature" filter
    (so it would let a damage spell target a noncreature permanent), no "nonland"
    filter, no "target Dwarf" subtype filter, no "any target" (player/planeswalker/
    battle), no activated-ability targeting and no multi-target set.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`, `mana-activation`,
    `land-search`, `battlefield-entries`, `recursion-power`, `equipment`, `rhonas`,
    `xenagos`, `bloom-tender`.
  - `equipment.ts` — a pure equipment model, but explicitly limited: generic and basic
    colored **Equip** costs only (it rejects hybrid/Phyrexian/X), grants only
    haste/shroud/hexproof static keywords, and models no living weapon, no dynamic
    bonus, no attach-by-effect, no control-change handling.
  - `trigger-stack.ts` — a real triggered-ability core (`PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`). It does not model
    targets on triggers, intervening-if rechecks, delayed triggers, copies, replacement
    effects, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch` handles `draw`, `gain_life`, `lose_life` (caster and opponents),
    `scry`/`surveil`, a generic `tutor` flag, `create_token`, `proliferate` and targeted
    destroy/exile/bounce/damage. There is no life-loss event bus, no "each player"
    primitive for effects, no typed counters, no attachments, no layers, and no graveyard
    to battlefield reanimation.
  - `buildTokenCard` builds only a colorless Treasure and a white 1/1 Spirit Soldier. It
    ignores the parsed token's size, color and type beyond the name.
  - Proliferate is implemented as "increment the single `counters` number on every
    permanent that has `counters > 0`" — it is not a choose-any-number action, does not
    include players, and has no counter kinds.
  - Counters are one numeric `counters` field per permanent, reused as loyalty and as
    +1/+1. No `-1/-1`, no poison/experience/energy on players, no counter-kind UI.
  - The pending-target resolver for instants/sorceries handles destroy/exile/bounce/
    damage against a chosen battlefield permanent. Bounce puts the object into the
    **activating player's** hand (not the owner's), including tokens; damage compares
    toughness and destroys, but does not track marked damage, prevention, indestructible
    or deathtouch/lifelink.
  - `equippedMap` is a `{ equipmentUid: creatureUid }` UI map. `equipment.ts` is not
    wired into resolution: equip is a free manual "Equip" button (no cost, no timing, no
    bonus application).
  - `untapAll` untaps every permanent at the untap step. There is no per-permanent
    untap-step predicate and no untap-step hook.
  - Combat is attack-only on the human side: no declared blockers, no blocking creature
    identity, no flying/reach/first strike enforcement, no trample and no deathtouch/
    lifelink enforcement beyond a combat summary.
  - Opponents (`OpponentState` in `botEngine.ts`) carry `life`, `poison`,
    `commanderDamage` and a per-opponent battlefield, but **not each player's starting
    life total** and not an energy pool. Commander pods create three opponents; other
    formats create one.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed colored-mana pool, a simplified combat model with
    `lifelink` on `IncomingAttacker`, a heuristic blocker (`defendAgainst`, no retained
    blocker identity, no flying/reach/trample), and two narrow custom events
    (`damage_you`, `remove_your_permanent`). No stack, no priority, no triggered-ability
    machinery, no typed counters, no additional/alternative costs, no Phyrexian mana, no
    X costs, no energy, no damage prevention, no attachments, no layers, no
    graveyard-to-battlefield reanimation, no multi-target abilities.
  - Bot combat uses `hasKeyword(key, 'deathtouch' | 'lifelink')` as text hints; those
    hints are not a shared rules engine and never apply to noncombat damage.

Missing across both seats (required by at least one card in this slice):

- **Player energy counters**: a per-player energy pool, `{E}` not being mana, "you get
  {E}{E}{E}{E}" as a counter-adding effect, and paying `{E}` as a cost. Needed by
  Consulate Surveillance.
- **Damage prevention / replacement layer**: damage events carrying a source object
  identity and a recipient, prevention shields with a source filter, recipient filter and
  "this turn" duration, and a "damage can't be prevented" override. Needed by Consulate
  Surveillance and interacted with by Goblin Artillery, Pharika's Cure and Dwarven
  Lieutenant.
- **Continuous effects and layers**: effects with a source, affected objects, a layer, a
  condition and a duration; layer 6 ability granting (deathtouch/lifelink) and layer 7c
  power/toughness pumps; live condition recomputation when creatures enter/leave, control
  changes or types change. Needed by Deadly Wanderings and Dwarven Lieutenant.
- **Keyword enforcement as rules, not text**: deathtouch lethal damage and lifelink life
  gain for combat and noncombat damage, plus the combat pieces those imply. Needed by
  Deadly Wanderings, Goblin Artillery and Pharika's Cure.
- **A generic activated-ability engine**: parse and resolve arbitrary activated abilities
  with mana costs and/or `{T}` costs, priority timing, summoning-sickness checks, tap as
  a cost (paid even when the ability is countered or fizzles), and targets in
  battlefield and graveyard zones. Needed by Goblin Artillery, Dwarven Lieutenant and
  Pulsemage Advocate.
- **A general cost-modifier pipeline**: affinity for artifacts (count artifacts you
  control, reduce generic only, floor at the colored requirement) composable with other
  increases/reductions in the CR order. Needed by Into Thin Air.
- **Owner vs controller model**: a stable owner identity on every card instance,
  distinct from the controller, plus correct "return to its owner's hand" and
  "enters under its owner's control" behavior. Needed by Into Thin Air, Void Snare and
  Pulsemage Advocate.
- **Token zone-change semantics**: a token that leaves the battlefield ceases to exist;
  "return to hand" must not actually deposit it in hand. Needed by Into Thin Air and
  Void Snare.
- **Graveyard-to-battlefield reanimation** (not a cast) with owner-controlled entry,
  current-characteristics entry, and an ETB trigger queue that fires after the resolving
  spell/ability finishes. Needed by Tempt with Immortality and Pulsemage Advocate.
- **A multiplayer "each opponent may" decision engine**: per-opponent choices made in
  APNAP/turn order during resolution, with no priority windows in between, and a
  conditional extra effect for each accepting opponent. Needed by Tempt with
  Immortality.
- **Multi-target activated abilities and per-target legality**: abilities whose targets
  span two zones and require a same-opponent graveyard group; partial resolution when
  some but not all targets become illegal. Needed by Pulsemage Advocate.
- **Target filters**: "nonland permanent", "creature", "artifact", "Dwarf creature",
  "any target" (player/creature/planeswalker/battle), and protection/hexproof/shroud
  enforcement. Needed by most cards below.
- **A non-playable card classification**: theme/front cards of type `Card` must be
  excluded from play and deck legality rather than treated as castable for zero mana.
  Needed by Azorius Senate.
- **State-based actions and marked damage**: damage marked on creatures, lethal-damage
  destruction using the current toughness after all layers, and indestructible. Needed
  by Pharika's Cure, Goblin Artillery and the layer cards.

---

## 1. Consulate Surveillance

- **Name / id:** Consulate Surveillance — `72c92238-7765-48ee-a799-9e8b68ec118d`
  (KLD, uncommon, #10; set name "Kaladesh")
- **Cost / type:** `{3}{W}`; type line `Enchantment`; white; mana value 4; no P/T; no
  keywords
- **Oracle text:**

  > When this enchantment enters, you get {E}{E}{E}{E} (four energy counters).
  > Pay {E}{E}: Prevent all damage that would be dealt to you this turn by a source of
  > your choice.

### Characteristics

A white enchantment with one enters-the-battlefield triggered ability and one activated
ability whose entire cost is two energy counters. Energy is a **player counter**, not
mana: `{E}` never appears in a mana cost, is never produced by a land, and cannot be
spent as generic/colored mana. The prevention ability is not a targeting ability (the
Oracle text does not say "target"), so hexproof, shroud, ward and protection do not stop
the source choice. The prevention is a one-turn shield, not a permanent enchantment
effect.

### What must be implemented

**Energy counters on players**
- A per-player energy counter pool that persists across phases and turns and is separate
  from life, poison, experience and mana. It must be part of the shared player state used
  by the human seat and every bot/opponent seat.
- "You get {E}{E}{E}{E}" is a counter-adding instruction: add four energy counters to the
  player who controls the resolving trigger. It is not life gain, not mana, not damage
  and not a substitute for any cost type.
- Paying `{E}{E}` is a cost: two counters are removed when the ability is activated, not
  when it resolves. If the player has fewer than two energy, the ability is illegal and
  must not be offered. There is no partial payment and no "pay later".
- The energy pool must survive the enchantment leaving the battlefield; losing the
  source does not remove counters.
- Add an energy display to both seats (human counter row and opponent seats), and make
  the bot's valuation understand that unspent energy is a real resource.

**Enters-the-battlefield trigger**
- "When this enchantment enters" is a triggered ability that goes on the stack after the
  enchantment has entered the battlefield, not an effect applied as the spell is cast.
  It must fire for every battlefield entry path (cast, reanimation, blink/flicker,
  copy-enters, token copy, put onto the battlefield), exactly once per entry.
- The trigger's controller is the player who controls the enchantment as it enters. That
  player gets the four energy counters when the trigger resolves. If control changes
  while the trigger is on the stack, the player who controlled the trigger when it was
  put on the stack remains its controller (the trigger is not retargeted or re-owned).
- The trigger must not fire on cast or on being put into a non-battlefield zone. It must
  not double-fire when the same permanent is cast and also has an "enters" replacement
  path.
- If the enchantment enters under an opponent's control (e.g., a "put onto the
  battlefield under target player's control" effect), that opponent gets the energy.

**Activated prevention ability**
- Cost: pay `{E}{E}` (two energy). No tap, no mana; the enchantment does not tap. The
  ability can be activated any time its controller has priority, at instant speed,
  including in response to a spell or ability, during combat, and on an opponent's turn.
- Choice: "a source of your choice" is a choice made when the ability is activated. It
  is **not a target** and must not be represented as one: it ignores hexproof/shroud/
  ward/protection and cannot be made illegal by giving the source protection. The choice
  must be deterministic and recorded on the stack entry.
- Legal source set: every object that can be a source of damage. In this game that means
  every permanent on the battlefield and every spell/ability on the stack whose source
  object is known. Define the set explicitly in one shared helper. A player is not a
  source; a card in a graveyard is not a source until it becomes a permanent or a spell.
  If a source is a permanent that later leaves the battlefield, the shield stays attached
  to that object identity (a new object with the same name is not the chosen source).
- The ability creates a **damage prevention effect** with:
  - recipient = the ability's controller ("you"), i.e. the player who activated it;
  - source = the chosen object identity;
  - scope = all damage, combat and noncombat, any amount, any number of instances;
  - duration = until end of turn (removed in the cleanup step).
  The effect is not tied to the enchantment staying on the battlefield. Once it resolves,
  destroying Consulate Surveillance does not remove the shield.
- The shield prevents damage that would be dealt to the controller, and only to the
  controller. Damage from the chosen source to the controller's creatures,
  planeswalkers or battles is not prevented (that damage is dealt to those permanents,
  not "to you"). Damage from the chosen source to another player is not prevented.
- If several shields apply to the same damage event, all of them prevent; the damage is
  still prevented once. Ordering with "double damage" or "damage can't be prevented"
  must be defined (see edge cases).

**Damage pipeline**
- Introduce a first-class damage event: `{ source: objectId, recipient: playerId |
  permanentId, amount, combat: boolean, canBePrevented: boolean }`, passed through
  replacement/prevention effects before life loss or marked damage is applied.
- Prevented damage is not dealt: it does not reduce life, does not mark damage, does not
  trigger "whenever ~ is dealt damage", does not cause lifelink life gain, does not count
  as commander damage and does not cause deathtouch lethal checks. This distinction must
  be implemented, not faked by subtracting zero.
- The `canBePrevented` flag must be set by effects such as "damage can't be prevented";
  when false, this shield (and every other prevention effect) is bypassed.
- Loss of life is not damage and must not be prevented by this shield.
- Damage from a source that has left the battlefield is still identified by the source
  object identity (and last-known information); define and use one LKI convention.

### Choices the seats must expose

- Human: when to activate (which priority window), and which source to choose. The source
  picker must list battlefield permanents and stack spells/abilities, and should show
  enough information to identify the object. The human may choose their own source; this
  is a legitimate line (e.g., to negate a self-damage ability).
- Bot: value the shield against incoming damage. If it has at least two energy, choose
  the source that represents the largest expected damage to the bot this turn (an
  attacking creature, a burn spell on the stack, or a damage-dealing ability), otherwise
  hold the energy. It must be able to spend energy even if no damage is currently on the
  stack when a known source remains a threat. It must never pay energy it does not have.
- Both seats must use the same source list and the same activation transaction (pay two
  energy, then create the shield). The human picker cannot be the only place sources
  exist.

### Edge cases

- The enchantment is cast and immediately removed before the ETB trigger resolves: the
  trigger is already on the stack and still gives its controller four energy.
- The controller has one energy and tries to activate: illegal; no shield, no counters
  removed.
- The controller has exactly two energy: both are removed and the shield is created.
- Two activations choose two different sources: two independent shields, each only for
  its source; both last until end of turn.
- Two activations choose the same source: two redundant shields; both exist and both are
  removed at end of turn.
- The chosen source is a creature that later dies; the shield remains but can no longer
  apply. No energy is refunded.
- The chosen source is a spell that is countered: the shield remains and does nothing.
- The source deals damage to the controller and to one of their creatures in the same
  event (e.g., a sweeper-like effect or a spell that deals damage to a player and their
  creatures): only the part to the player is prevented.
- The chosen source deals combat damage with trample and assigns part to the controller:
  the part assigned to the player is prevented; the part assigned to the blocking
  creature is not.
- The chosen source is a commander and its combat damage would be commander damage to
  the controller: prevented damage is not dealt, so no commander damage is recorded.
- A "damage can't be prevented" effect applies (e.g., a spell with that rider): the
  shield is bypassed and the damage is dealt.
- A "double all damage" effect applies: the damage is doubled and then prevented (or
  prevented after doubling); define the ordering and use one resolver.
- The controller loses life (not damage) from the chosen source's "each opponent loses N
  life" ability: not prevented.
- The chosen source is an opponent's creature with deathtouch and it deals 1 to the
  controller: prevented entirely, so neither life loss nor any damage trigger occurs.
- The controller changes (e.g., the enchantment is stolen) after activation: the shield
  belongs to the player who activated the ability and still protects that player.
- The enchantment leaves the battlefield before the shield is used: the shield still
  applies until end of turn.
- The game ends mid-turn: the shield is irrelevant but must not leak into the next game
  state.
- The player has energy but the ability is activated with no legal source choice
  available (e.g., the implementation cannot enumerate sources): the activation is
  illegal until a source can be chosen; it must not silently create a no-source shield.
- The source object is a token that ceases to exist; the shield can no longer match it.
- If damage from the chosen source is dealt to the controller of the shield through a
  redirect effect, the redirect happens first; the shield applies to the final recipient
  identity and source. Define redirect/prevention ordering once.

### Shared primitives needed

- **Existing to reuse:** `isPermanentCard`, `cardHasKeyword` (only as hints),
  `trigger-stack.ts` for putting the ETB trigger on the stack, the zone model, and the
  opponent/player state as the place to add an energy pool.
- **Missing:**
  - A per-player energy counter pool and an energy-cost payment function.
  - An ETB trigger path for arbitrary permanents (today `parsePhaseTriggers` is
    upkeep/end only and `castSpell` applies parsed permanent effects as if they were
    ETB, which is a false positive).
  - A damage event object with source identity, recipient, amount and a
    `canBePrevented` flag.
  - A prevention-effect layer with source/recipient filters and a "this turn" duration,
    plus cleanup at end of turn.
  - A shared source-choice helper and picker for both seats.
  - A `can't be prevented` override and a defined ordering with damage doubling and
    redirection.

---

## 2. Deadly Wanderings

- **Name / id:** Deadly Wanderings — `23bb5d9f-9b12-482a-91b4-6786e8310805`
  (DTK, uncommon, #94; set name "Dragons of Tarkir")
- **Cost / type:** `{3}{B}{B}`; type line `Enchantment`; black; mana value 5; no P/T; no
  keywords
- **Oracle text:**

  > As long as you control exactly one creature, that creature gets +2/+0 and has
  > deathtouch and lifelink.

### Characteristics

A static ability that creates a **condition-dependent continuous effect**. It is not a
trigger, has no targets and never goes on the stack. The condition ("you control exactly
one creature") is evaluated continuously, so the effect can turn on and off as creatures
enter, leave, change control or change type. It modifies power in layer 7c and grants two
keywords in layer 6. "You" means the controller of Deadly Wanderings. The effect bonus is
based on the single creature currently controlled; it is not locked to the creature that
was present when the enchantment entered.

### What must be implemented

**Conditional continuous effect**
- A static ability registers a continuous effect with:
  - source = this enchantment (and its controller);
  - condition = "the controller controls exactly one creature";
  - affected set = that single creature;
  - modifications = layer 7c `+2/+0`, layer 6 add `deathtouch`, layer 6 add `lifelink`;
  - duration = as long as the source is on the battlefield and the condition holds.
- The condition must be re-evaluated after every state change that can affect it:
  creature enters/leaves, token created/destroyed, control change, type change
  (animate/vehicle crew), phasing in/out, the enchantment entering/leaving, and the
  enchantment itself becoming/ceasing to be a creature. There must be one recompute
  pass, not scattered special cases.
- Count only creatures controlled by the enchantment's controller. Tokens count.
  Face-down creatures count. A permanent that is a creature only because of a continuous
  effect counts. Artifact creatures, enchantment creatures, creature lands and Vehicles
  that are currently creatures count. A phased-out permanent is treated as though it does
  not exist for this count (define this explicitly and apply it consistently).
- If the count is exactly one, the effect applies to that creature. If the count is zero
  or two or more, the effect applies to nothing. If the identity of the single creature
  changes (one leaves and a different one remains, or a second enters and then one
  leaves), the effect follows the currently-single creature on the next recompute.
- The +2/+0 must be a power bonus only; toughness is unchanged. Base power/toughness
  setting (layer 7a/7b), counters and other 7c pumps apply in the correct order. The
  bonus stacks with other instances and with anthems; a creature with two Deadly
  Wanderings active gets +4/+0 and two redundant keyword grants.
- The keyword grants are layer 6 ability additions. If the creature already has
  deathtouch/lifelink, the extra instance is redundant for rules purposes (it does not
  double lifelink or make deathtouch "more lethal"). If an effect removes abilities in
  layer 6 with a later timestamp than this grant, the keywords are removed; the +2/+0
  remains because it is a different layer. If the effect removes abilities with an
  earlier timestamp, this grant applies afterward and the keywords are present. The
  layer/timestamp system must decide this, not a hardcoded card check.
- If the creature gains "all creatures lose all abilities" or a similar effect, resolve
  by layer/timestamp; do not special-case the card name.
- If Deadly Wanderings itself becomes a creature (e.g., a global animation effect), it is
  included in the count of creatures its controller controls. If it is the only one, it
  grants itself +2/+0, deathtouch and lifelink; this must terminate and must not create a
  recompute loop. Evaluate the count once per state-change pass.

**Keyword enforcement (shared, not card-specific)**
- Deathtouch: any damage greater than 0 dealt by a source with deathtouch is lethal. This
  affects combat damage assignment (the attacker may assign 1 damage to each blocker in
  order and still consider it lethal, preserving trample overflow) and state-based
  destruction after noncombat damage (e.g., a fight or an activated damage ability). Zero
  damage is not lethal.
- Lifelink: damage dealt by a source with lifelink causes that source's controller to gain
  that much life at the same time the damage is dealt. It applies to combat and
  noncombat damage, to any recipient (player, creature, planeswalker, battle) and to
  damage dealt by a source that has since left the battlefield (use the last-known
  controller). Prevented damage causes no life gain. The life gain is one event per
  damage event and can be replaced by "can't gain life" effects.
- Both keywords must function through the shared damage pipeline described in the
  Consulate Surveillance section, not through bot-only combat heuristics.

### Choices the seats must expose

- No player choice is made for this card. The effect is automatic. The engine must not
  prompt the human or bot to "activate" or "accept" it. The only decisions are ordinary
  play decisions (whether to keep exactly one creature, whether to play more creatures).
- Both seats must have the bonus applied automatically to their own single creature and
  to an opponent's single creature, because the enchantment can be controlled by either
  seat.

### Edge cases

- Controller controls zero creatures: no bonus.
- Controller controls two or more creatures: no bonus on any of them.
- Controller controls exactly one creature and a second enters: the bonus immediately
  stops applying to the first; both are unbuffed.
- Controller controls two creatures and one leaves: the remaining creature immediately
  gets +2/+0, deathtouch and lifelink.
- The single creature leaves the battlefield: the effect ends; if another creature
  remains, the condition is now exactly one and that creature gets the bonus.
- The single creature changes controller to an opponent: the original controller now
  controls zero, so the effect ends for them; the new controller's own Deadly Wanderings,
  if any, may apply to the creature it now controls.
- The single creature is a token: it gets the bonus and keywords normally.
- The single creature is a 0/0 base: +2/+0 makes it 2/0, which is lethal to state-based
  actions if no toughness bonus exists; it dies. The controller then controls zero
  creatures.
- The single creature has a +1/+1 counter: a 2/2 base with one counter and the bonus is
  5/3 (2 + 1 + 2 power, 2 + 1 + 0 toughness).
- The single creature is also a land or artifact: it still counts and still gets the
  bonus.
- The single creature has protection from black: the continuous effect does not target
  and is not damage, so protection does not stop it. (Protection does not prevent
  continuous effects.)
- The single creature is a face-down creature: it counts and gets the bonus. Its
  characteristics are those of the face-down permanent; deathtouch/lifelink are added
  and function while it is face down.
- Two opponents each control exactly one creature and each controls a Deadly Wanderings:
  each enchantment applies to its own controller's single creature, not to both.
- The enchantment is destroyed: the bonus ends immediately; recompute.
- The enchantment is blinked: it is a new object; its static ability re-registers and the
  condition is re-evaluated.
- A phased-out creature: per the chosen phasing convention it is not counted; if the
  single remaining creature phases out, the count becomes zero and the bonus ends. If a
  second creature phases in, the count becomes two and the bonus ends. Be explicit and
  consistent with the rest of the engine.
- A creature with deathtouch deals 1 damage to a creature with indestructible: the damage
  is lethal but indestructible prevents destruction; the damage stays marked.
- A creature with lifelink deals damage to a player who is at 1 life: the controller gains
  the life even though the player loses the game.
- Deathtouch and trample: assign 1 lethal damage to each blocker in order, then trample
  the rest; the engine must not require assigning full toughness.
- Deathtouch on a 0-power creature that deals 0 damage: no lethal effect.
- Lifelink on prevented damage: no life gain.
- Lifelink on damage dealt to a planeswalker: the controller of the source gains life.
- First strike/double strike plus deathtouch and lifelink: resolve each damage step
  separately, with life gain and lethal checks in each step.
- The single creature also has "can't have abilities" (layer 6): timestamp decides
  whether the granted keywords survive; the +2/+0 is independent and remains.

### Shared primitives needed

- **Existing to reuse:** `getEffectiveCreaturePower` (base + one counter only; not
  sufficient), `cardHasKeyword` (text hint only), the battlefield/zone model, and
  `trigger-stack.ts` is not needed because this is static.
- **Missing:**
  - A continuous-effect system with source, condition, affected set, layer and duration.
  - Layer 6 ability granting and layer 7c power/toughness pumping, with timestamp/
    dependency ordering and a recompute pass on state changes.
  - Live condition evaluation including phasing and type/control changes.
  - Shared deathtouch and lifelink enforcement in the damage pipeline (combat and
    noncombat), including last-known information and life-gain replacement.
  - A real combat model with blockers and damage assignment so deathtouch/trample can be
    exercised by both seats.

---

## 3. Pharika's Cure

- **Name / id:** Pharika's Cure — `c0efc963-5848-44eb-a654-c08b5bd4501d`
  (THS, common, #100; set name "Theros")
- **Cost / type:** `{B}{B}`; type line `Instant`; black; mana value 2; no P/T; no
  keywords
- **Oracle text:**

  > Pharika's Cure deals 2 damage to target creature and you gain 2 life.

### Characteristics

A black instant with one target (any creature on the battlefield, including the
controller's own) and two effects: 2 damage to that creature and 2 life to the spell's
controller. The life gain is not contingent on the damage being dealt, but it is
contingent on the spell resolving at all. If the target is illegal when the spell would
resolve, the spell does not resolve and the controller gains no life. The damage is dealt
by the spell, so its source is a black spell and protection from black matters.

### What must be implemented

**Casting and target**
- Instant timing (any priority window; the card is not a sorcery).
- Exactly one target: "target creature". The target must be a creature on the battlefield
  controlled by any player, including the caster. It may not be a noncreature permanent,
  a player, a planeswalker (unless that permanent is also a creature), or a card in a
  non-battlefield zone.
- Targeting restrictions: hexproof (opponents' spells), shroud (all spells), protection
  from black (the spell is black), and any "can't be targeted" effect. If no legal
  target exists, the spell cannot be cast.
- The spell is black and has mana value 2; cost payment goes through the shared mana
  engine.
- The target is chosen on cast and locked; it is not changed later.

**Resolution**
- If the target is still a legal creature when the spell resolves, deal 2 damage to it,
  then (as part of the same resolution) the spell's controller gains 2 life. The two
  effects resolve in order but neither depends on the other: even if the damage is
  prevented or replaced, the life gain still happens; even if the creature has
  indestructible, the life gain still happens.
- If the target is no longer legal (it left the battlefield, stopped being a creature,
  gained protection from black, or is otherwise an illegal target), the spell does not
  resolve at all because its only target is illegal. No damage and no life gain.
- Life gain is not damage; it cannot be prevented by a damage-prevention shield and it
  can be replaced by "you can't gain life" effects. It fires "whenever you gain life"
  triggers.
- Damage uses the shared damage event pipeline: apply prevention, replacement and
  source keywords. The source is the spell (a black source). The spell normally has no
  deathtouch/lifelink, but if an effect grants the spell such a keyword, the shared
  pipeline must honor it (deathtouch makes 2 damage lethal regardless of toughness;
  lifelink makes the controller gain 2 life from the damage, in addition to the printed
  2 life).
- The 2 damage is marked on the creature and state-based actions are checked after the
  spell finishes resolving. If the creature's current toughness (after counters and all
  continuous effects) is less than or equal to the total damage marked on it, it is
  destroyed. Indestructible prevents destruction but the damage stays marked until end of
  turn. A creature that loses indestructible later in the turn with lethal damage marked
  dies at the next state-based action check.
- If the creature is also a planeswalker (a creature-planeswalker), apply damage according
  to the permanent's types and loyalty; the engine must define how damage to a permanent
  that is both a creature and a planeswalker is handled. This is exotic but must not
  silently pick one.

### Choices the seats must expose

- Human: choose the target creature. The target can be the human's own creature, an
  opponent's creature, or a creature controlled by a third player. The picker must show
  current P/T and apply protection/hexproof/shroud filters.
- Bot: choose the highest-value legal target. Prefer a creature it can kill (current
  toughness ≤ 2 or already-damaged), otherwise a key threat to weaken; never target a
  creature with protection from black or hexproof. Because the life gain is small, the
  damage is the primary value. The bot may target its own creature only in a deliberate
  edge case (e.g., to trigger an enrage-like "when dealt damage" ability); otherwise it
  should not.
- Both seats must use the same legal-target set and the same damage/life resolver.

### Edge cases

- The target has protection from black: illegal target; the spell cannot be cast on it.
- The target has hexproof and is controlled by an opponent: illegal.
- The target has shroud: illegal.
- The target is bounced, blinked, destroyed or sacrificed in response: it is a new object
  or no longer on the battlefield, so the spell does not resolve; no life gain.
- The target stops being a creature in response (e.g., an animation ends): the target is
  illegal; the spell does not resolve; no life gain.
- The target gains protection from black in response: illegal; no resolution.
- The target has 1 toughness: it dies after the spell resolves.
- The target has 2 toughness: it dies (2 damage is lethal).
- The target has 3 toughness: it survives with 2 damage marked; a second Pharika's Cure
  in the same turn kills it.
- The target had 1 damage already marked and 3 toughness: 2 more damage is lethal; it
  dies.
- The target has indestructible: it survives with 2 damage marked; the controller still
  gains 2 life.
- The target is a token: damage works; if it dies, it ceases to exist; the controller
  still gains life.
- The controller can't gain life: the damage is still dealt; the life gain is replaced.
- The controller has a "whenever you gain life" trigger: it triggers once for the 2 life.
- The damage is prevented by a shield on the creature: no damage is dealt; the controller
  still gains 2 life (the printed life gain is independent).
- The spell is countered: no damage, no life.
- The spell is copied: each copy has its own target and its own life gain for its
  controller. If the copies target the same creature and the first kills it, the later
  copies' targets are illegal and those copies do not resolve (no life gain for them).
- The target is a creature with a "when this creature is dealt damage" trigger: it
  triggers if damage is actually dealt; prevented damage does not trigger it.
- The source is a black spell; a creature with "protection from black" cannot be targeted
  even if it has no other protection. A creature with protection from instants cannot be
  targeted either.
- The target is a commander: noncombat damage from the spell does not count as commander
  damage (only combat damage does).
- The target is a planeswalker that is also a creature: define and test the interaction
  rather than assuming creature-only damage.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` / `canPayMana` / `spendMana`,
  `isInstantSpeed`, `getTargetingSpec` (it matches "deals 2 damage to target" as a
  `damage` spec), `parseCardEffects` (it tags `gain_life`), and the pending-target
  resolver's creature-damage branch.
- **Missing:**
  - A real target filter for "creature" (the current spec does not enforce it) and
    protection/hexproof/shroud checks.
  - A damage event pipeline with marked damage, prevention, replacement, source keywords
    and state-based actions; the current handler compares toughness and destroys without
    tracking marked damage.
  - Correct coupling of the spell's resolution: the life gain must be applied only if the
    spell actually resolves, and the current `applyEffectsBatch` damage branch applies
    damage to an opponent's life total rather than the chosen creature.
  - A "can't gain life" replacement and a life-gain event for triggers.

---

## 4. Goblin Artillery

- **Name / id:** Goblin Artillery — `674bd59d-9d6d-434d-974f-3aa1cbd770b5`
  (M10, uncommon, #138; set name "Magic 2010")
- **Cost / type:** `{1}{R}{R}`; type line `Creature — Goblin Warrior`; red; mana value 3;
  power/toughness 1/3; no keywords
- **Oracle text:**

  > {T}: This creature deals 2 damage to any target and 3 damage to you.

### Characteristics

A red Goblin Warrior creature with one activated ability. The ability costs only `{T}`
and deals two separate damage amounts: 2 damage to a chosen target and 3 damage to you
(the ability's controller). "Any target" is the broadest target class: a player, a
creature, a planeswalker or a battle. The 3 damage to you is part of the ability's
resolution, not a cost, so it is preventable and can be skipped if the ability fizzles
because all of its targets are illegal. The source of both damage amounts is the creature.

### What must be implemented

**Activated ability and tap cost**
- Parse the ability line `{T}: This creature deals 2 damage to any target and 3 damage to
  you.` into an activated ability with cost `{T}` and a two-recipient damage effect.
- `{T}` is a tap cost: the creature must be untapped to activate, and the tap happens as
  the cost is paid. The creature then stays tapped even if the ability is countered or
  fizzles.
- Summoning sickness: a creature cannot use a `{T}` ability unless it has been controlled
  continuously since its controller's most recent turn began, or it has haste. This is
  the same predicate as `hasSummoningSickness`; it must be applied to the shared
  activated-ability path, not only to attack declaration.
- The ability is not a mana ability. It uses the stack, can be responded to, and can be
  activated any time the controller has priority at instant speed (not only in a main
  phase).
- The ability can be activated only if there is at least one legal target. "Any target"
  includes any player (including the ability's controller), any creature, any planeswalker
  and any battle. The target is chosen on activation and must remain legal through
  resolution.

**Resolution and damage**
- If the target is still legal at resolution, the creature deals 2 damage to it and 3
  damage to the ability's controller ("you"). Both damage amounts are dealt by the
  creature as the source.
- "You" is the controller of the ability, i.e. the player who activated it. If the
  creature changes controllers after activation, the ability's controller remains the
  activating player, and the 3 damage still goes to that player. Do not re-resolve "you"
  against the creature's current controller.
- If the target is illegal at resolution and the ability has no other targets, the ability
  does not resolve at all. The 3 damage to you is **not** dealt. This is important: the
  downside can be avoided by removing the target in response.
- The two damage amounts are part of one resolution. Apply the shared damage pipeline to
  each: source = the creature, recipient = the target or the controller, amount = 2 or 3.
  Damage is dealt to a player as life loss, to a creature as marked damage, to a
  planeswalker as loyalty loss, to a battle as defense loss. The engine must not assume
  "target" means a creature.
- Damage prevention and replacement apply separately to each recipient. A shield that
  prevents damage "to you" from the creature prevents the 3 but not the 2 to the target;
  a shield on the target prevents the 2 but not the 3. "Can't be prevented" flags apply
  per event.
- Source keywords: the shared pipeline must use the creature's current (or last-known)
  deathtouch/lifelink. If the creature has deathtouch, the 2 damage to a creature is
  lethal. If it has lifelink, its controller gains life equal to the total damage dealt
  by the source (2 to the target plus 3 to the controller = 5), simultaneously with the
  damage; the controller loses 3 and gains 5, for a net +2. This must be computed by the
  shared pipeline, not a card-specific rule.
- If the creature has an effect such as infect/wither, the damage to creatures is in
  -1/-1 counters and damage to players is in poison counters; the pipeline must apply the
  same source-modifier logic rather than hardcoding "damage = life loss/marked damage".
  (The card does not print these keywords, but the audit must not foreclose granting
  them.)

**State-based actions and life**
- After the ability resolves, check state-based actions: a creature with lethal damage is
  destroyed; a player at 0 or less life loses; a planeswalker at 0 loyalty is put into
  its owner's graveyard; a battle at 0 defense is put into its owner's graveyard.
- If the 3 damage puts the controller at 0 or less, the controller loses the game. The 2
  damage to the target still happened first; if both create state-based actions, they are
  processed together.
- Noncombat damage from this ability is not commander damage, even if the Goblin
  Artillery is a commander. Commander damage is only combat damage dealt by a commander.

### Choices the seats must expose

- Human: choose the "any target" (own or opponent player, creature, planeswalker, battle)
  and choose when to activate. Targeting oneself or one's own creature is legal. The UI
  must present players, creatures, planeswalkers and battles in one target picker.
- Bot: value the 2 damage against the 3 self-damage. Prefer a target that finishes a
  creature or a planeswalker, or face damage that wins the game; avoid activating when
  the 3 self-damage would kill the bot unless the activation also wins. The bot must also
  consider that the target can be removed in response only if the engine gives it that
  window; in the deterministic bot model, evaluate the current state.
- Both seats must use the same target list and the same resolution function. The self-
  damage must not be a separate bot-only event; it must be the same damage event the
  human path uses.

### Edge cases

- No legal target: the ability cannot be activated (2 damage to "any target" requires a
  target).
- All targets become illegal in response (the target creature leaves the battlefield or
  gains protection from red, or the targeted player leaves the game): the ability does not
  resolve and the controller takes no 3 damage.
- The target is a creature with protection from red: the source is a red creature, so the
  target is illegal; the ability cannot be activated on it (and if it gains protection in
  response, the ability fizzles).
- The target has hexproof/shroud: illegal.
- The target is a creature with 2 or less toughness and the Artillery has no deathtouch:
  it dies from 2 damage anyway.
- The target is a creature with 2 or less toughness and the Artillery has deathtouch: same
  result; deathtouch matters for higher-toughness creatures, where 2 damage becomes
  lethal.
- The target is a 6/6 and the Artillery has deathtouch: the 6/6 is destroyed by lethal
  deathtouch damage even though only 2 damage is marked.
- The Artillery has lifelink and targets an opponent: the controller gains 5 life and
  loses 3, net +2.
- The Artillery has lifelink and targets itself? It can target itself as "any target" (a
  creature). It deals 2 to itself and 3 to you; lifelink gains 5. The 2 damage to the 1/3
  Artillery is not lethal (1/3 with 2 damage survives at 1 toughness remaining), but the
  damage stays marked. Define whether self-targeting is a sane bot line; rules-wise it is
  legal.
- The target is the controller: the controller takes 2 + 3 = 5 damage from the source (two
  damage events). If the controller has a shield against the source, both are prevented.
- The target is a planeswalker with 2 loyalty: it dies. With 3+ loyalty: it loses 2.
- The target is a battle with 2 defense: it is put into its owner's graveyard; with more,
  it loses 2.
- The controller is at 3 life: activating deals 3 to the controller; the controller loses
  the game after resolution, even if the 2 damage to the target also did something. The
  bot must not take this line unless it wins.
- The controller has a damage-prevention shield naming the Artillery as the source: the 3
  to the controller is prevented, but the 2 to the target is not (unless the shield also
  covers that recipient).
- The target has a prevention shield: the 2 is prevented; the 3 to the controller still
  happens.
- A "damage can't be prevented" effect applies: the shield is bypassed for the relevant
  event.
- The creature is tapped in response (e.g., another player taps it): it was already tapped
  as the cost when activated; tapping it again does nothing, and the ability still
  resolves.
- The creature leaves the battlefield before resolution: the ability is already on the
  stack and still resolves; the source is the creature as it last existed. Use last-known
  information for its characteristics (including deathtouch/lifelink) and its controller.
- The creature stops being a creature (type change) before resolution: the ability still
  resolves; use the source object's last-known/current characteristics consistently.
- The ability is countered: no damage and no self-damage; the creature stays tapped.
- The target is a token creature: damage works; if it dies, it ceases to exist.
- The target creature has "whenever this creature is dealt damage" triggers: they fire
  only for damage actually dealt.
- The 3 damage to you is not a cost, so effects that counter the ability or make it
  fizzle prevent it; effects that only counter the damage (prevention) also prevent it.
- The ability can be activated during the combat damage step; the player receives
  priority and can use it as a combat trick.
- The 2 damage is not "damage equal to its power", so power changes do not affect the
  amount; deathtouch/lifelink still apply to the fixed 2.
- If the creature has trample, trample does not apply to this noncombat damage.
- If the target is a player with protection from red? Players can have protection; the
  spell/ability targeting a player with protection from red is illegal. Define and
  enforce.
- If the controller has an effect "if a source would deal damage to you, it deals double
  that damage instead", the 3 becomes 6; apply before prevention.
- If the controller has an effect "prevent all damage that would be dealt to you", the 3
  is prevented; the ability still deals 2 to the target.

### Shared primitives needed

- **Existing to reuse:** `canActivateTapAbility`, `hasSummoningSickness`,
  `doesAttackTapCard`, `cardHasKeyword` (hints), `getTapAbilityMana` /
  `getTapAbilityLifeGain` (only mana/life, not arbitrary tap abilities), and the
  `damage_you` bot event as a placeholder.
- **Missing:**
  - A generic activated-ability parser and resolver (cost symbols including `{T}`, effect
    text, timing, stack, priority).
  - "Any target" targeting across players, creatures, planeswalkers and battles, plus
    protection checks for players.
  - A damage event pipeline with source identity, per-recipient events, prevention,
    replacement, marked damage and source keywords.
  - Self-damage as a normal damage event shared by both seats (not the bot-only
    `damage_you` event).
  - State-based actions, planeswalker loyalty loss and battle defense loss.
  - Last-known-information handling for a source that has left the battlefield.
  - The 3-damage-not-a-cost semantics (fizzle avoidance) and tap-cost persistence.

---

## 5. Into Thin Air

- **Name / id:** Into Thin Air — `d0f31ff9-f403-4082-88f8-65807c0af812`
  (5DN, common, #33; set name "Fifth Dawn")
- **Cost / type:** `{5}{U}`; type line `Instant`; blue; mana value 6; no P/T; keyword
  `Affinity`
- **Oracle text:**

  > Affinity for artifacts (This spell costs {1} less to cast for each artifact you
  > control.)
  > Return target artifact to its owner's hand.

### Characteristics

A blue instant with the Affinity for artifacts keyword and a single target: any artifact
permanent. Affinity is a static cost-modifying ability that functions while the spell is
on the stack; it reduces only the generic mana component, by one per artifact its
controller controls. The spell never costs less than its colored requirement `{U}`. The
target is returned to its **owner's** hand, which may differ from its controller's hand,
and a token artifact simply ceases to exist instead of reaching a hand.

### What must be implemented

**Affinity for artifacts cost modifier**
- A shared cost-modifier pipeline that, when a spell with affinity for artifacts is cast,
  counts the artifacts its controller controls at the moment the total cost is determined
  (during casting, CR 601.2f) and reduces the generic component by that count.
- Count every artifact the controller controls: artifact creatures, Equipment, Vehicles
  (even uncrewed), artifact lands, Treasure tokens, and any permanent with the artifact
  type from any source. Do not count artifacts controlled by other players, artifacts in
  non-battlefield zones, or artifact cards that are not permanents.
- Apply reductions to `generic` only; never reduce `{U}`. If the count exceeds the generic
  amount, the excess is lost: `{5}{U}` with five or more artifacts becomes `{U}`, never
  less.
- Compose with other cost increases and reductions in the correct order. The shared
  pipeline should start from the printed cost, apply increases, then reductions (with the
  colored requirement as a floor), and clamp any component at zero.
- The count is fixed when the cost is paid. If artifacts enter or leave while the spell is
  on the stack, the already-paid cost does not change.
- Make the discounted cost visible to the human UI and used by the bot's mana payment.
  The bot must not pay `{5}{U}` when the shared modifier says `{U}`.
- Affinity is a keyword ability, not an additional or alternative cost. It must not be
  modeled as "sacrifice artifacts" or as a mana ability.

**Casting and target**
- Instant timing.
- Exactly one target: "target artifact". Any artifact permanent on the battlefield,
  controlled by any player. Artifact lands are artifacts and are legal targets (the card
  does not say "nonland"). A nonartifact permanent is not legal.
- Targeting restrictions: hexproof (opponents' spells), shroud, protection from blue, and
  any "can't be targeted" effect. If no legal artifact exists, the spell cannot be cast.
- The spell is blue; its color matters for protection and color-based effects.

**Resolution**
- If the target is still a legal artifact at resolution, return it to its **owner's**
  hand. Use the owner identity, not the controller: an artifact you control but do not own
  goes to its owner's hand; an artifact an opponent controls but you own goes to your
  hand.
- If the target is a token, it leaves the battlefield and ceases to exist; it does not go
  to any hand. Do not create a hand entry for a token.
- If the target is no longer an artifact, has left the battlefield, or is otherwise
  illegal (e.g., gained protection from blue), the spell does not resolve; with only one
  target, it fizzles.
- The permanent leaving the battlefield triggers leaves-the-battlefield abilities and
  unattaches any Equipment/Aura/attachment. It is not destroyed, so "when ~ dies" does
  not trigger.
- If the permanent is a melded/mutated permanent with multiple cards, return every card
  that makes it up to its owner's hand (each card to its owner, if the owners differ).
  Define and implement per the CR for multi-card permanents rather than treating it as a
  normal single card.
- If the permanent is a double-faced card, define the face it has when it is returned to
  hand and keep it consistent with the rest of the engine; this is not the card's central
  rule but it must not corrupt state.

**Owner model**
- Add an explicit `ownerId` to every card instance, set when the card enters the game and
  never changed by control effects. The current `CardInstance` has no owner field and the
  bounce handler returns objects to the acting player's hand; that is insufficient for
  this card and for Void Snare.

### Choices the seats must expose

- Human: choose the artifact to return and decide whether to cast at the discounted cost.
  The target picker must list artifacts only, across all players.
- Bot: value the tempo of bouncing an opponent's key artifact (mana rock, Equipment,
  blocker, combo piece) against saving the card. Compute the cost with the shared affinity
  helper (artifact count), not a fixed `{5}{U}`. Use the same target legality checks.
- Both seats must display the reduced cost and use the same target list.

### Edge cases

- Controller controls zero artifacts: the spell costs `{5}{U}`.
- One to four artifacts: the generic cost is reduced by that many.
- Five or more artifacts: the spell costs `{U}`; further artifacts do nothing.
- The artifact being targeted is controlled by the caster and counts toward affinity: yes,
  it is counted before the spell resolves.
- The artifact count changes in response to the cast: the cost is already paid; the count
  is not re-evaluated.
- A cost increase (e.g., an opponent's tax) applies before affinity; the colored
  requirement is never reduced.
- Cast without paying its mana cost (alternative cost): define whether affinity applies;
  if the alternative cost is "without paying its mana cost", there is no cost to reduce.
  If a cost is still paid, affinity applies to that cost as the rules dictate.
- Target is an artifact land: legal; returns to hand.
- Target is a nonartifact permanent: illegal; the spell cannot be cast on it.
- Target is a token artifact: it ceases to exist, not returned to hand.
- Target leaves the battlefield in response: the spell fizzles.
- Target stops being an artifact in response (type change): illegal; fizzles.
- Target gains protection from blue in response: illegal; fizzles.
- Target is controlled by an opponent but owned by the caster: returns to the caster's
  hand.
- Target is controlled by the caster but owned by an opponent: returns to the opponent's
  hand (this is a real drawback to model).
- Target is an artifact creature with a "dies" trigger: it does not die; the trigger does
  not fire. A "leaves the battlefield" trigger does fire.
- Target is an Equipment attached to a creature: it becomes unattached and returns to
  hand; the creature loses the bonuses.
- Target is a Vehicle: it returns to hand; if it was crewed, the crewed state ends.
- Target is a Treasure token: it ceases to exist; no mana is produced by leaving.
- Target is a copy token of an artifact: same as any token.
- Multiple players control artifacts: only the caster's artifacts count for affinity.
- The spell is copied: the copy is not cast and has no mana cost; affinity is irrelevant
  to the copy. Each copy resolves on its own target; if the first bounces the target, the
  second copy's target is gone and that copy fizzles.
- The target is a permanent with hexproof controlled by an opponent: cannot be targeted.
- The target is a permanent with shroud: cannot be targeted.
- The target is the only artifact and the caster has no other artifacts: affinity reduces
  by one; the target still exists while the cost is paid.
- The target is a battle? A battle is not an artifact, so illegal.
- The target is a planeswalker that is somehow an artifact (e.g., artifact planeswalker):
  legal as an artifact; returns to hand and its loyalty counters cease to exist.
- The controller has an effect "artifacts you control enter the battlefield tapped" or
  similar: irrelevant to counting.
- The controller has an effect that changes an artifact's types: count current types at
  cost determination.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed`, `canPayMana`, `spendMana`,
  `isInstantSpeed`, `applyGreatestPowerCostReduction` (as a model for generic-only
  reduction, but it is Henge-specific), `getTargetingSpec` (matches "return target ...
  to its owner's hand" as bounce) and `parseCardEffects` (tags bounce).
- **Missing:**
  - A general cost-modifier pipeline with affinity for artifacts and a shared artifact
    counter.
  - An `ownerId` on card instances and owner-vs-controller handling in every zone change.
  - A real "artifact" target filter with protection/hexproof/shroud enforcement (the
    current spec accepts any permanent).
  - Correct bounce destination (owner's hand, not the activator's) and token cessation.
  - Attachment/Vehicle unattachment on leaving the battlefield.
  - Multi-card permanent handling.

---

## 6. Dwarven Lieutenant

- **Name / id:** Dwarven Lieutenant — `ea9a38b1-4676-425a-b40d-4fb478966024`
  (FEM, uncommon, #52; set name "Fallen Empires")
- **Cost / type:** `{R}{R}`; type line `Creature — Dwarf Soldier`; red; mana value 2;
  power/toughness 1/2; no keywords
- **Oracle text:**

  > {1}{R}: Target Dwarf creature gets +1/+0 until end of turn.

### Characteristics

A red Dwarf Soldier creature with one activated ability. The ability costs `{1}{R}` mana
and does not tap the creature, so it is not restricted by summoning sickness and can be
activated repeatedly whenever the controller has priority. The target is any Dwarf
creature (any controller), and the effect is a layer 7c +1/+0 pump that lasts until end of
turn. Multiple activations create multiple independent pumps. The Lieutenant is itself a
Dwarf and can target itself.

### What must be implemented

**Activated ability**
- Parse the line `{1}{R}: Target Dwarf creature gets +1/+0 until end of turn.` into an
  activated ability with a mana cost `{1}{R}`, no tap symbol, and a pump effect.
- The ability uses the stack and can be activated any time its controller has priority,
  including during combat and on an opponent's turn. It is not a mana ability (it does not
  add mana), so it cannot be activated while a spell or ability that could be a mana
  ability would be resolving in an unusual way; it follows normal priority.
- There is no `{T}` or `{Q}` cost, so summoning sickness does not restrict it. The
  creature may be tapped, attacking, blocking or summoning sick and still activate it.
- Mana cost payment goes through the shared mana engine; the ability can be activated as
  many times as the controller can pay.
- The ability requires at least one legal target; if no Dwarf creature exists, it cannot
  be activated.

**Targeting**
- "Target Dwarf creature": the target must be a creature and have the Dwarf creature
  subtype at the time targets are chosen. Any controller is allowed, including the
  Lieutenant itself and opponents' Dwarves.
- A changeling is every creature type, so it is a Dwarf and is a legal target.
- A Vehicle that is not a creature is not a "Dwarf creature" even if it has the Dwarf
  subtype, unless it is currently a creature. A Vehicle that is a creature and has the
  Dwarf subtype is legal.
- A permanent that is a Dwarf but not a creature (e.g., an animated noncreature that lost
  the creature type) is not legal.
- Targeting restrictions: protection from red (the source is a red creature; define
  whether the ability counts as a red source for protection — it does), hexproof (for
  opponents), shroud, and "can't be targeted" effects. The Lieutenant can target itself,
  subject to those restrictions.

**Resolution**
- If the target is still a legal Dwarf creature at resolution, it gets +1/+0 until end of
  turn. This is a continuous effect (layer 7c) with the duration "until end of turn".
- If the target is no longer a legal Dwarf creature (it left the battlefield, stopped
  being a creature, lost the Dwarf subtype, gained protection from red, or is otherwise
  illegal), the ability does not resolve; no pump is applied.
- Once the ability resolves, the +1/+0 remains even if the creature later stops being a
  Dwarf or stops being a creature (the effect does not re-check the subtype after it has
  resolved). It applies to the object until end of turn; if the object leaves the
  battlefield and returns, it is a new object and the pump does not follow it.
- Multiple activations create multiple +1/+0 effects. Each is independent; if one
  activation is countered or fizzles, the others remain. They stack with counters, base
  P/T setting and other pumps.
- The +1/+0 is applied to power only; toughness is unchanged.
- "Until end of turn" effects are removed in the cleanup step of the current turn. If the
  game has extra turns or additional phases, the effect still ends at the cleanup of the
  turn in which it was created, not at the end of the game.

**Priority and combat**
- The ability can be used as a combat trick: after blockers are declared, before combat
  damage, to make a blocker or attacker lethal. The engine must expose the correct
  priority windows on both seats.
- Because it does not tap, it can be used repeatedly in the same turn and even after the
  Lieutenant attacks or blocks.

### Choices the seats must expose

- Human: choose the Dwarf creature and how many times to activate (each activation costs
  `{1}{R}`). Timing matters for combat. The UI must show the current and projected P/T.
- Bot: buff its best attacker or blocker, or a Dwarf that can win combat; spend mana only
  when the pump changes an outcome, and never target an opponent's Dwarf unless it is
  deliberately helping (unusual). The bot must be able to activate repeatedly if mana
  allows and must use the shared mana engine.
- Both seats: same target filter and same pump/duration resolver.

### Edge cases

- No Dwarf creature on the battlefield: the ability cannot be activated.
- The only Dwarf is the Lieutenant itself: legal; it can pump itself.
- The target loses the Dwarf subtype in response: illegal; the ability fizzles.
- The target stops being a creature in response: illegal; fizzles.
- The target leaves the battlefield in response: illegal; fizzles.
- The target gains protection from red in response: illegal; fizzles.
- The target is a changeling: legal.
- The target is a Dwarf Vehicle that is not currently a creature: illegal.
- The target has shroud: illegal. Hexproof from an opponent: illegal.
- Multiple activations: each adds +1/+0; a 1/2 Dwarf after three activations is 4/2.
- A 0/0 base creature with +1/+0 pumps is still a 1/0 after one pump and dies to
  state-based actions (toughness 0) unless another toughness bonus applies.
- A 0/1 base creature with one pump is 1/1; it survives.
- Counters and pumps: a 2/2 with a +1/+1 counter and two activations is 5/3.
- Layer ordering: base-setting effects (7a/7b), then counters and 7c pumps; the engine
  must apply the pump after setting base P/T. If a later 7c effect sets power/toughness
  to a fixed value, timestamp/dependency decides.
- The Lieutenant leaves the battlefield after activation: the ability still resolves; the
  pump is not tied to the source's presence.
- The ability is countered: no pump.
- The turn ends: the pump is removed at cleanup; the creature returns to its prior
  P/T (accounting for other effects).
- The target is also a creature with deathtouch: the +1/+0 makes its combat damage
  larger but deathtouch already made any positive damage lethal.
- The target has "can't be the target of abilities": illegal.
- The target is a copy of a Dwarf: it has the subtype and is legal.
- The target is a face-down creature with the Dwarf subtype? Face-down permanents normally
  have no creature types; if a specific face-down state grants the subtype, use current
  characteristics. Define the engine's face-down type model.
- The target is an opponent's Dwarf with an "enrage"-style "whenever this creature is
  dealt damage" ability: the pump does not deal damage, so nothing triggers.
- The controller has an effect that increases the cost of activated abilities: apply it
  through the shared cost pipeline.
- The controller has an effect that copies the activated ability: each copy resolves
  separately, each needing legal targets at its own resolution; the original target may
  have left, causing copies to fizzle.
- The target has protection from red because it is red? Protection from red does not stop
  red sources from targeting a red creature unless the protection is specifically from
  red; a red creature with protection from red is still protected. Define protection
  correctly (quality matters, not the target's own color).

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` / `canPayMana` / `spendMana`,
  `cardHasKeyword` (not a subtype matcher), `getEffectiveCreaturePower` (base + one
  counter; not enough for pumps), and the mana/priority hooks used by mana abilities.
- **Missing:**
  - A generic activated-ability engine for non-mana abilities with mana costs, stack,
    priority and repeated activation.
  - A creature-subtype target filter ("Dwarf creature") with current-type evaluation.
  - Layer 7c continuous pumps with an "until end of turn" duration and cleanup.
  - Protection/hexproof/shroud enforcement for creature targets.
  - A projected-P/T computation and a shared pump resolver.
  - Correct priority windows (combat tricks) on both seats.

---

## 7. Tempt with Immortality

- **Name / id:** Tempt with Immortality — `c87ff489-2d9c-4f04-a169-9eafb046dd7e`
  (C13, rare, #95; set name "Commander 2013")
- **Cost / type:** `{4}{B}`; type line `Sorcery`; black; mana value 5; no P/T; keyword
  `Tempting offer`
- **Oracle text:**

  > Tempting offer — Return a creature card from your graveyard to the battlefield. Each
  > opponent may return a creature card from their graveyard to the battlefield. For each
  > opponent who does, return a creature card from your graveyard to the battlefield.

### Characteristics

A black sorcery with no targets. Its whole effect happens on resolution and is driven by
player choices made during resolution. "Tempting offer" is an ability word with no rules
meaning; the text after it is the actual instruction. The spell first reanimates one
creature for its controller (mandatory if possible), then each opponent may reanimate
one from their own graveyard, and then the controller gets one extra reanimation for each
opponent who accepted. The choices are public (graveyards are public) and are made in
turn order during resolution, with no priority windows between them. The spell can
resolve even if all graveyards are empty (it does nothing).

### What must be implemented

**Cast**
- Sorcery timing: the controller's main phase, on their turn, with an empty stack. Cost
  `{4}{B}` through the shared mana engine.
- No targets are chosen on cast. The spell has no target and therefore cannot fizzle from
  a target becoming illegal. Counterspells can still counter it.

**Resolution sequence**
1. The spell's controller chooses a creature card in their graveyard, if any, and returns
   it to the battlefield. This is a mandatory instruction: if the controller has at least
   one creature card in their graveyard, they must return one. If they have none, nothing
   happens for this step. They choose which card.
2. Each opponent, in turn order (APNAP order, active player first), chooses whether to
   return a creature card from their own graveyard to the battlefield ("may"). An opponent
   who chooses to do so also chooses which creature card. An opponent with no creature
   card in their graveyard cannot return one. Each opponent's choice is independent and
   made in turn order; an opponent who declines gives the controller nothing extra.
3. For each opponent who returned a creature card this way, the controller returns another
   creature card from their graveyard to the battlefield. This is one extra return per
   accepting opponent, in addition to the initial return. The controller chooses which
   card for each extra return; the returns happen after all opponents have decided. If the
   controller runs out of creature cards, do as many as possible and the rest do nothing.
- Implement the exact ordering: initial return → opponents decide in turn order → N extra
  returns. Do not interleave an opponent's return with an immediate extra return for the
  controller; the wording "For each opponent who does" is one instruction that follows the
  set of opponent choices. If the official rules text/errata requires a different
  interleaving, use the version in the installed Oracle text and document it once; the
  same resolver must drive both seats.
- All returns happen during the spell's resolution. No player receives priority between
  the choices or the returns, so no instant-speed responses can be made to the choices
  themselves. Players can respond before the spell resolves (e.g., to empty a graveyard
  with a spell or ability).

**Zone-change semantics for the returns**
- Each returned card is moved from the graveyard to the battlefield as a new object. It is
  not cast; no mana is paid, no flash timing is required, and it enters with its current
  printed characteristics (apply any "enters tapped", "enters with counters" and
  replacement effects that apply to entering the battlefield).
- A returned card enters under its **owner's** control. Normally the card in your
  graveyard is owned by you; if an effect placed an opponent's card in your graveyard, it
  enters under that opponent's control. Apply this on both the controller's returns and
  the opponents' returns.
- A "creature card" means the card has the creature type in the graveyard (use the card's
  current/front-face characteristics as appropriate). Tokens are not cards and cannot be
  returned. A land creature card (e.g., Dryad Arbor) is a creature card and can be
  returned. A double-faced card is a creature card only if the characteristics it has in
  the graveyard include creature; define the face rule and use it consistently.
- ETB abilities of all returned creatures trigger. Because the returns happen during
  resolution, the triggers wait until the spell finishes resolving, then go on the stack
  in APNAP order. Targets for those triggers are chosen when the triggers are put on the
  stack. This is the normal trigger queue, not an immediate effect during resolution.

**Multiplayer decisions**
- A shared "each opponent may" engine: for each opponent in turn order, present the
  choice (accept/decline plus a card choice) and record it. The engine must work for one
  opponent (two-player) and for three or more opponents (Commander pods).
- The human seat and every bot seat must use the same choice contract. In a game with a
  human opponent, the human must be prompted; a bot opponent uses a deterministic
  heuristic. Do not hardcode "the bot always declines" or "the bot always accepts".
- The controller's own card choices are also made during resolution (initial and each
  extra), with the same prompt/selection model.

**Choices and incentives**
- Controller: which creature to return initially, and which for each extra return. Usually
  the best creature, but consider ETB effects, available mana/board state and whether the
  creature will survive.
- Opponent: accept or decline, and which creature to return. Accepting improves the
  opponent's board but gives the controller an extra reanimation; the decision depends on
  relative value. Declining denies the controller an extra creature.
- Bot heuristic: estimate the value of the opponent's best/available creature versus the
  value of the controller's next-best graveyard creature. Accept when the opponent's
  return is worth more than the controller's extra; decline otherwise. In multiplayer,
  each opponent evaluates from its own perspective; collusion between bots is not
  required, but the engine must not assume they act as a bloc.
- The controller's bot should choose the strongest legal creature for the initial return
  and for each extra return, subject to ETB/board considerations and the fact that each
  extra return is only available if an opponent accepted.

### Edge cases

- Controller has no creature card in their graveyard at resolution: the initial return
  does nothing. Opponents may still return creatures, but the controller still has no
  creature card, so the extra returns also do nothing (unless some effect put a creature
  card into the graveyard during resolution, which cannot normally happen because no
  priority is received).
- An opponent has no creature card: that opponent cannot accept; it contributes no extra
  return.
- All opponents decline: the controller gets only the initial return.
- One opponent accepts: the controller gets exactly one extra return.
- Multiple opponents accept: the controller gets one extra per accepting opponent; return
  them one at a time and choose each card.
- The controller's graveyard has fewer creature cards than the number of accepting
  opponents: return as many as possible; the remaining extras do nothing.
- An opponent accepts but their chosen card is a token? Graveyards contain no tokens;
  impossible.
- A returned card has "enters the battlefield tapped": it enters tapped.
- A returned card has an ETB that requires a target: choose the target when the trigger is
  put on the stack, after the spell resolves; the board includes all returned creatures at
  that point.
- A returned card has an ETB that destroys creatures: it resolves after all returns are
  complete, so it can destroy creatures that were just returned.
- A returned card is a commander: it is still a commander; returning it from the graveyard
  to the battlefield does not use the command zone or commander tax.
- A returned card would be put into the command zone instead of the graveyard by a
  replacement effect: it is not in the graveyard to return.
- A creature card is returned while a "can't enter the battlefield" effect applies:
  follow the replacement effect; if it can't enter, it stays in the graveyard.
- A player's graveyard is affected by a replacement effect that exiles cards instead of
  putting them there: those cards are not returnable.
- The spell is countered: nothing happens.
- The spell is copied: each copy resolves separately, and each copy's controller performs
  the sequence (initial return, opponents' choices, extra returns). Multiple copies can
  reanimate multiple creatures.
- The spell resolves with an empty graveyard for everyone: it does nothing and is not
  countered.
- An opponent chooses to return a creature and the controller also returns that same
  card? Impossible: different graveyards, and each card is only in one graveyard.
- A card in a graveyard is owned by a different player than the graveyard's controller:
  it goes to the battlefield under its owner's control, not the graveyard controller's.
- An opponent's graveyard choice is made in turn order; there is no priority window, so
  the controller cannot respond between choices with an instant.
- A "when a creature enters the battlefield under your control" trigger controlled by the
  opponent fires for that opponent's returned creature; a "when a creature enters under an
  opponent's control" trigger fires appropriately; resolve all after the spell.
- A returned creature has "when this creature dies" and is destroyed later in the turn:
  the trigger works normally.
- A returned creature has a static ability that affects the board immediately as it
  enters; continuous effects apply as soon as it is on the battlefield, before the spell
  finishes resolving. Static abilities are active while the creature is on the battlefield,
  so yes, they apply as soon as it enters; triggers wait. Define continuous-effect timing
  consistently.
- A player has a "you can't return creature cards from your graveyard to the battlefield"
  effect: apply it; the corresponding return does nothing.
- The controller is at 0 life or would lose the game during resolution: the game ends;
  do not continue making choices.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` / `canPayMana` / `spendMana`, the
  graveyard zone model on both seats, `trigger-stack.ts` for the ETB trigger queue, and
  the opponent turn-order/seat model.
- **Missing:**
  - Graveyard-to-battlefield reanimation for the human and bot seats (not a cast),
    including owner-controlled entry and current-characteristics entry.
  - A multiplayer "each opponent may" decision engine with APNAP ordering and no priority
    windows during resolution.
  - Per-opponent choice UI/prompts and bot heuristics.
  - A "creature card" filter based on graveyard characteristics.
  - An ETB trigger queue that fires after the resolving spell, in APNAP order.
  - Copy-resolution support for a spell with resolution-time choices.
  - Replacement effects affecting entry and graveyard placement.

---

## 8. Azorius Senate

- **Name / id:** Azorius Senate — `d4578c92-019a-4a13-ada0-380d63cd9294`
  (FCLU, common, #1; set name "Ravnica: Clue Edition Front Cards")
- **Cost / type:** no mana cost (`""`); type line `Card`; colors empty; color identity
  empty; mana value 0; no P/T; no keywords
- **Oracle text:**

  > (Theme colors: {W}{U})

### Characteristics

This is **not a playable Magic card**. It is a "theme card" / front card from the
Ravnica: Clue Edition boxed product (`FCLU`). It has no card types (the type line is
literally `Card`), no mana cost, no colors, no color identity, no power/toughness and no
abilities. The Oracle text is a parenthetical style note about the guild's colors, not an
ability and not a cost. It is never in a deck, library, hand, battlefield, graveyard,
exile or command zone during a legal game, is not legal in any constructed or limited
format, and cannot be a commander. Scryfall catalogs it so the product's contents can be
enumerated; that does not make it a legal card.

### What must be implemented (for 100% rules support)

There are no abilities, triggers, static effects or choices to implement. Correct rules
support is an explicit **exclusion / non-playable classification**:

- The card model must represent a card with no card types and no mana cost without
  assigning it a default type, color or creature status.
- The play/castability path (`canPlayCardNow` and the cast UI) must never offer it as a
  spell, even though its mana cost is empty. An empty cost must not be interpreted as
  "free to cast".
- Deck construction/import and format validation must reject or flag it as not legal. It
  must not count toward a deck's card count, color identity or legality.
- If a saved or imported game state contains it, it must be inert: it is not a permanent,
  not a spell, not a legal target for effects that require a permanent/spell/card type,
  not counted by "creatures/artifacts/enchantments/lands you control", and it cannot be
  cast or used as a commander.
- The keyword/mana/combat parsers must not infer `{W}{U}` from the parenthetical text, and
  the absence of a mana cost must not produce a `{0}` cost.
- The coverage ledger entry should be recorded as **not applicable / excluded** (with a
  test that the engine rejects or skips it), not promoted to `verified` through gameplay
  tests, because there is no gameplay behavior to verify.
- No choices exist for either seat.

### Choices the seats must expose

None. The human and bot must never be asked to cast, target, activate or choose anything
for this card. If it is encountered in data, the only behavior is a clear rejection or an
inert skip.

### Edge cases

- A deck import includes Azorius Senate: reject it with a clear "not a legal card" message;
  do not silently drop it and do not count it.
- A "reveal cards until you reveal a card" effect reveals it: it is a card and can be
  revealed, but it is not a spell and cannot be cast. It can be put into a graveyard or
  exiled by effects that operate on cards, but it has no types for type-based filters.
- A "draw cards" effect draws it: if it is somehow in a library, it can be drawn as a card,
  but it still cannot be cast. The engine must not crash on its missing types/cost.
- A generic "cast any card in your hand without paying its mana cost" effect: it is not a
  card with a card type that can be cast; it must not become castable. (Even if it were
  cast, it has no card types and no effect.)
- A copy effect targets it: it has no relevant copiable abilities; do not create a
  playable creature/spell from it.
- It is proposed as a commander: reject it (no legendary creature type, no creature type).
- It is placed on the battlefield by a sandbox/manual action: it is inert; it is not a
  permanent with types, cannot attack/block, cannot tap for mana, and cannot be a target
  for "destroy target permanent" (it has no permanent types; the effect's target filter
  should reject it, or the engine should treat the manual placement as illegal).
- It is included in a "cards in your graveyard" count: if it has been put there, count it
  as a card (it is a card physically), but do not treat it as a creature/artifact/etc.
- The Oracle text contains `{W}{U}`: neither symbol is a cost or an ability; the mana
  parser must not see a cost. Color identity remains empty.
- The set is a front-card set: do not infer the card's colors from the guild name in the
  card name.

### Shared primitives needed

- **Existing to reuse:** `canPlayCardNow`, `isPermanentCard`, `parseManaCostDetailed`
  (must handle an empty cost safely), and the deck/import validation path.
- **Missing:**
  - An explicit non-playable / theme-card classification and exclusion set.
  - Deck legality validation and a clear user-facing rejection.
  - A coverage-ledger "not applicable / excluded" status path (distinct from `verified`).
  - A regression test that the engine never offers this card for play and never treats it
    as a typed permanent.

---

## 9. Void Snare

- **Name / id:** Void Snare — `94efe426-0fb2-4a24-9b50-914e48105b57`
  (M15, common, #82; set name "Magic 2015")
- **Cost / type:** `{U}`; type line `Sorcery`; blue; mana value 1; no P/T; no keywords
- **Oracle text:**

  > Return target nonland permanent to its owner's hand.

### Characteristics

A cheap blue sorcery with one target: any nonland permanent. It returns the permanent to
its **owner's** hand, which may differ from its controller's hand. A token that is
returned ceases to exist instead of reaching a hand. The "nonland" filter is a current-
characteristics filter: a permanent that is a land (including artifact lands and land
creatures) is not a legal target, and a permanent that becomes a land before resolution
makes the target illegal.

### What must be implemented

**Casting and target**
- Sorcery timing: the controller's main phase, on their turn, with an empty stack. Cost
  `{U}` through the shared mana engine.
- Exactly one target: "target nonland permanent". A permanent is any object on the
  battlefield. The target must not have the land type among its current types. Nonland
  permanents include creatures, artifacts, enchantments, planeswalkers, battles and any
  combination of those types that does not include land.
- Excluded: lands, artifact lands (e.g., Seat of the Synod), land creatures (e.g., Dryad
  Arbor, animated lands) and any permanent that is currently a land. A permanent that has
  lost the land type (e.g., due to a type-changing effect) is not a land and is legal.
- Targeting restrictions: hexproof (opponents' spells), shroud, protection from blue, and
  "can't be targeted" effects. Phased-out permanents are treated as nonexistent and cannot
  be targeted.
- If no legal nonland permanent exists, the spell cannot be cast.
- The target is chosen on cast and locked.

**Resolution**
- If the target is still a legal nonland permanent, return it to its **owner's** hand.
  Use the owner identity, not the controller: if you control an opponent's permanent, it
  goes to the opponent's hand; if an opponent controls your permanent, it goes to your
  hand.
- If the target is a token, it leaves the battlefield and ceases to exist; it does not go
  to any hand. Do not create a hand entry for a token.
- If the target is no longer a nonland permanent at resolution (it became a land, left the
  battlefield, stopped being a permanent, or gained protection from blue), the spell does
  not resolve; with only one target, it fizzles.
- The permanent leaves the battlefield; leaves-the-battlefield triggers fire and any
  attachments (Equipment/Aura) become unattached. The permanent is not destroyed, so
  "when ~ dies" does not trigger.
- If the permanent is a planeswalker, it returns to hand; its loyalty counters cease to
  exist. If it is a battle, it returns to hand; its defense counters cease to exist.
- If the permanent is a melded/mutated permanent with multiple cards, return every card to
  its owner's hand (each card to its owner, if the owners differ). Define and implement
  per the CR for multi-card permanents.
- If the permanent is a double-faced card, define the face it has when returned to hand
  and keep it consistent with the rest of the engine.

**Owner model**
- As with Into Thin Air, an explicit `ownerId` on every card instance is required. The
  current bounce handler returns the object to the acting player's hand and would put a
  token in hand; both are wrong for this card.

### Choices the seats must expose

- Human: choose the nonland permanent. The picker must exclude lands and enforce
  protection/hexproof/shroud. The target may be the human's own permanent (e.g., to
  re-trigger an ETB or save a creature from removal).
- Bot: choose the best tempo target: an opponent's key nonland permanent, a blocker, a
  planeswalker, or a creature with a strong ETB; or bounce its own creature to re-use an
  ETB when that is better. The bot must use the same nonland filter and owner model.
- Both seats: same target list and same resolution/destination logic.

### Edge cases

- The target is a land: illegal; the spell cannot be cast on it.
- The target is an artifact land: it is a land, so illegal.
- The target is a land creature: it is a land, so illegal.
- The target becomes a land before resolution: illegal; the spell fizzles.
- The target loses the land type before resolution (e.g., a type-changing effect): it is a
  nonland permanent and legal (if it was legal when targeted). The target must be legal
  both when chosen and when resolved; if it was a land at cast, it could not be chosen.
- The target leaves the battlefield in response: illegal; fizzles.
- The target gains protection from blue in response: illegal; fizzles.
- The target is a token: it ceases to exist; no hand entry.
- The target is controlled by the caster but owned by an opponent: returns to the
  opponent's hand.
- The target is controlled by an opponent but owned by the caster: returns to the caster's
  hand.
- The target is a planeswalker: returns to hand; its loyalty counters cease.
- The target is a battle: returns to hand; its defense counters cease.
- The target is an enchantment creature: legal; returns to hand.
- The target is a permanent with no owner? Every card has an owner; a token is owned by
  the player who created it, but it ceases to exist anyway.
- The spell is copied: each copy resolves separately. If the first copy returns the
  target, later copies targeting the same object fizzle (the target is gone).
- The target is a permanent that is also a card with a modal back face that is a land:
  use the current face/characteristics at targeting and resolution.
- The target is face down: a face-down permanent normally has no land type, so it is a
  nonland permanent and legal; define the engine's face-down type model.
- The target is a permanent with protection from blue because it is blue? Protection is
  about the quality; a blue permanent with protection from blue is protected from blue
  spells. Apply protection based on the quality, not the target's color.
- The target is phased out: it is treated as nonexistent and cannot be targeted. If it
  phases in before resolution after being targeted (impossible if it was phased out when
  targeted), define; normally it cannot be targeted while phased out.
- The target is a permanent that becomes a land and then a nonland again before
  resolution: use the characteristics at resolution; if it is a nonland permanent then,
  the target is legal.
- The target is a "nonland permanent" that is also an emblem? Emblems are not permanents;
  illegal.
- The target is a card in a graveyard or exile: not a permanent; illegal.
- The spell's controller changes (e.g., via a copy or a control-change effect on the
  spell): the controller of the copy returns the target to its owner's hand; the return
  destination does not depend on who controls the spell.
- A replacement effect changes where the permanent goes ("if a permanent would be returned
  to a hand, exile it instead"): apply the replacement; the card goes to exile, not hand.
  This is a real interaction and must go through the shared zone-change pipeline.
- A "can't be returned to hand" effect applies to the target: the instruction does nothing
  for that card, but the spell still resolved; define whether the permanent stays on the
  battlefield.
- The target has indestructible: irrelevant; returning to hand is not destruction.
- The target is a commander: returning it to hand is allowed; it is not moved to the
  command zone (that only happens when it would go to graveyard/exile/library, or as a
  commander-specific replacement; returning to hand is normal).
- The target is a creature with "when ~ leaves the battlefield" triggers: they fire.
- The spell is cast with an alternative cost: the target and effect are unchanged.

### Shared primitives needed

- **Existing to reuse:** `parseManaCostDetailed` / `canPayMana` / `spendMana`,
  `isInstantSpeed` (the card is a sorcery), `getTargetingSpec` (matches "return target
  ... to its owner's hand" as bounce), `parseCardEffects` (tags bounce), and the
  pending-target bounce branch.
- **Missing:**
  - An owner-vs-controller model and correct owner's-hand destination.
  - A "nonland permanent" current-type filter.
  - Token cessation on leaving the battlefield (never put a token in hand).
  - Protection/hexproof/shroud and phasing enforcement.
  - Multi-card permanent and double-faced-card handling.
  - A shared zone-change pipeline that can be replaced ("return to hand → exile instead").
  - Attachment unattachment on leaving the battlefield.

---

## 10. Pulsemage Advocate

- **Name / id:** Pulsemage Advocate — `0dce0e8f-9ad6-42b6-af61-c883613efc97`
  (JUD, rare, #19; set name "Judgment")
- **Cost / type:** `{2}{W}`; type line `Creature — Human Cleric`; white; mana value 3;
  power/toughness 1/3; no keywords
- **Oracle text:**

  > {T}: Return three target cards from an opponent's graveyard to their hand. Return
  > target creature card from your graveyard to the battlefield.

### Characteristics

A white Human Cleric with one activated ability that has four targets: three distinct
cards in a single opponent's graveyard and one creature card in the controller's
graveyard. The cost is `{T}`, so it is subject to tap and summoning-sickness rules. The
first effect returns the three cards to their owner's hand (normally the chosen
opponent); the second reanimates the controller's creature card to the battlefield under
its owner's control. The ability is not a mana ability and uses the stack. The "three
target cards" must all come from the same opponent's graveyard; they cannot be split
across multiple opponents. Because the ability has multiple targets in two zones, it can
resolve partially if some targets become illegal.

### What must be implemented

**Activated ability and cost**
- Parse the ability line `{T}: Return three target cards from an opponent's graveyard to
  their hand. Return target creature card from your graveyard to the battlefield.` into
  an activated ability with cost `{T}` and a multi-target, two-zone effect.
- `{T}` is a tap cost: the Advocate must be untapped to activate, and it becomes tapped
  as the cost is paid. It stays tapped even if the ability is countered or all targets
  become illegal.
- Summoning sickness: the Advocate cannot use the `{T}` ability unless it has been
  controlled continuously since its controller's most recent turn began, or it has haste.
- The ability uses the stack and can be activated any time the controller has priority at
  instant speed.
- The ability requires all four targets to be choosable when it is activated. If no
  opponent has at least three cards in their graveyard, or the controller has no creature
  card in their graveyard, the ability cannot be activated (there is no legal target set).

**Targeting**
- Three target cards from **one** opponent's graveyard:
  - Choose one opponent. All three targets must be in that same opponent's graveyard.
  - The three cards must be distinct. They may be any cards in that graveyard (creatures,
    lands, instants, etc.); the ability does not require them to be creatures.
  - "Their hand" means the hand of the owner of those cards (normally the chosen
    opponent). If a card in that graveyard is owned by a different player, it goes to its
    owner's hand; use the owner, not the graveyard's controller.
  - If the chosen opponent has fewer than three cards in their graveyard, that opponent
    cannot be the choice; if no opponent has at least three, the ability cannot be
    activated.
- One target creature card from **your** graveyard:
  - The card must be a creature card (its characteristics in the graveyard include
    creature).
  - It is a separate target from the three; zones differ, so it cannot duplicate one of
    them.
- Target legality for graveyard cards: normally no hexproof/shroud/protection applies to
  cards in graveyards; apply any specific "can't be targeted" effect that names cards in
  graveyards. The engine must not apply permanent protection rules to graveyard cards.
- All four targets are chosen on activation. The ability cannot be activated with fewer
  than three opponent-graveyard targets and one own-graveyard target.

**Resolution and partial resolution**
- This is a multi-target ability. At resolution, check each target for legality:
  - If **all** targets (across both target instances) are illegal, the ability does not
    resolve at all.
  - If at least one target is still legal, the ability resolves and does as much as
    possible:
    - Return the still-legal cards among the three from the opponent's graveyard to their
      hand (the ones that remain in that graveyard). If one left the graveyard, return the
      other two (or fewer).
    - If the creature card is still in your graveyard, return it to the battlefield under
      its owner's control. If it is no longer there, that part does nothing, but the first
      part still happens if legal.
  - Per-target legality must be tracked, not a single all-or-nothing flag, except for the
    rule that if every target is illegal the whole ability fizzles.
- The three cards go to hand; they are not cast. The creature card goes to the battlefield;
  it is not cast, no mana is paid, and it enters with its current printed characteristics,
  applying any "enters tapped", counters and replacement effects.
- The reanimated creature enters under its **owner's** control. Normally that is the
  controller of the ability, but if the creature card is owned by another player (e.g., an
  effect put it into your graveyard), it enters under that owner's control. This is a real
  rules consequence and must be modeled.
- ETB abilities of the reanimated creature (and any "when a card is returned to hand"
  triggers) are queued and resolve after the ability finishes resolving, in APNAP order.
- The ability does not target the opponent player; it targets cards.

**Choices the seats must expose**
- Human: choose the opponent whose graveyard to use, choose exactly three cards from that
  graveyard, and choose one creature card from their own graveyard. Decide whether to
  activate at all, given the drawback of giving an opponent three cards.
- Bot: weigh the value of reanimating its best (or a chosen) creature against giving the
  opponent three cards. Choose the opponent with the least valuable graveyard in
  multiplayer, and choose the three cards that hurt least to return (usually the least
  impactful cards, though the opponent will get to use them). If no opponent has three
  cards or the bot has no creature card, do not activate. The bot must use the same
  four-target transaction as the human.
- Both seats: the same "choose one opponent, then three cards from that graveyard, then
  one creature card from your graveyard" flow, with legality filters and a clear cost
  warning.

### Edge cases

- No opponent has three cards in their graveyard: the ability cannot be activated.
- The controller has no creature card in their graveyard: the ability cannot be
  activated.
- The chosen opponent's graveyard has exactly three cards: all three must be targeted
  (they are the only legal choices); the controller still chooses which opponent.
- The three targets must be distinct; the engine must not allow the same card twice.
- The three targets are split across two opponents' graveyards: illegal; the engine must
  enforce a single graveyard. If it allowed per-target "any opponent's graveyard", it
  would be wrong.
- One of the three cards leaves the opponent's graveyard in response (exiled, returned by
  another effect): that target is illegal at resolution. If the other targets are still
  legal, the ability still resolves and returns the remaining legal cards; if all targets
  are illegal, it fizzles.
- The creature card leaves your graveyard in response: that target is illegal. If the
  three opponent cards are still legal, the ability still resolves and returns them; the
  reanimation does not happen.
- The three opponent cards all leave but the creature card remains: at least one target
  (the creature) is legal, so the ability resolves and reanimates the creature; the first
  part does nothing.
- The creature card leaves and all three opponent cards leave: all targets are illegal;
  the ability fizzles; the Advocate stays tapped.
- The reanimated creature is a commander: it enters the battlefield; it is still a
  commander; no commander tax is paid.
- The reanimated creature is a token? Graveyards contain no tokens; impossible.
- The reanimated creature is a creature card in your graveyard owned by an opponent: it
  enters under that opponent's control, not yours. This can be a significant rules
  outcome.
- The returned three cards include a card owned by a different player than the graveyard's
  controller: it goes to its owner's hand.
- The opponent's hand is full (more than seven cards): returning cards to hand is legal;
  the discard happens later in that opponent's cleanup.
- One of the returned cards has a "when this card is returned to your hand" trigger: it
  triggers and resolves after the ability.
- The reanimated creature has an ETB that requires a target: choose the target when the
  trigger is put on the stack, after the ability resolves.
- The reanimated creature has an ETB that destroys or exiles the Advocate: the Advocate is
  already tapped and the ability already resolved; the trigger resolves separately.
- The Advocate leaves the battlefield before resolution: the ability still resolves (the
  source's last-known information is not needed for the effect).
- The Advocate is tapped in response (e.g., another player taps it): the tap cost was
  already paid; tapping it again has no additional effect; the ability still resolves.
- The ability is countered: no cards change zones; the Advocate stays tapped.
- The ability resolves with some targets illegal and some legal: partial resolution as
  above; do not abort the whole effect unless all targets are illegal.
- A graveyard card has a replacement effect preventing it from leaving the graveyard: it
  stays; the ability does as much as possible.
- A "cards in graveyards can't be targeted" effect applies: the corresponding targets are
  illegal; if all are illegal, the ability cannot be activated or (if it becomes illegal
  later) fizzles.
- The player has a "you can't return cards from graveyards to hands/battlefields" effect:
  apply it; the corresponding returns do nothing.
- The opponent is eliminated or has left the game but still has a graveyard: define
  whether their graveyard is a legal target source (normally an eliminated player's
  objects are removed); use the engine's multiplayer elimination rules consistently.
- The reanimated creature would enter under the control of a player who has lost the
  game: apply the game's control/elimination rules; do not crash.
- The three cards include a creature card that the opponent would rather keep in the
  graveyard: the controller chooses; the opponent has no say in which three cards are
  targeted (the controller of the ability chooses all targets). This is a key asymmetry:
  the opponent does not get to protect a specific card.
- The ability's controller is not the owner of the Advocate (control-change effect): "your
  graveyard" is the graveyard of the ability's controller, not the card's owner. Use the
  controller of the ability.
- The ability is copied: each copy has its own four targets and resolves separately; the
  copy's controller controls the effect and uses their own graveyard for the creature
  card. A copy can fizzle partially/fully per the same rules.
- The controller has an effect that gives the Advocate deathtouch/lifelink: irrelevant to
  this ability; it does not deal damage.
- The target creature card in your graveyard is a double-faced card whose front face is
  not a creature: it is not a "creature card" (use graveyard characteristics); it cannot
  be targeted.
- The reanimated creature is a land creature (e.g., Dryad Arbor): it enters as a land
  creature; it is a creature card and legal.
- The reanimated creature has "enters the battlefield with X +1/+1 counters": apply.
- The reanimated creature has a static ability that immediately affects the board:
  continuous effects apply as soon as it is on the battlefield; triggers wait.

### Shared primitives needed

- **Existing to reuse:** `canActivateTapAbility`, `hasSummoningSickness`,
  `parseManaCostDetailed` (the cost is `{T}`, no mana), the graveyard zones on both
  seats, the opponent/turn-order model, and `trigger-stack.ts` for the ETB queue.
- **Missing:**
  - A generic activated-ability engine with multiple targets spanning battlefield and
    graveyard zones.
  - A "same opponent's graveyard" target-group filter.
  - Graveyard card targeting UI and bot selection.
  - Per-target legality tracking and partial resolution for a multi-target ability.
  - Graveyard-to-battlefield reanimation with owner-controlled entry (not a cast).
  - A tap cost that persists through fizzle/counter and summoning-sickness enforcement on
    the shared activated-ability path.
  - An owner identity on card instances and owner-based "to their hand"/"under owner's
    control" behavior.
  - An ETB/return-trigger queue after resolution.
  - Copy support for multi-target activated abilities.
