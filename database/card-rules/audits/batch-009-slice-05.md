# Batch 9, slice 5 — rules audit (data rows 841–850)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 841–850 excluding
  the header (batch 9, slice 5, file lines 842–851). Exactly these ten rows, no
  neighbours.
- **Catalog:** `storage/app/database.sqlite`, table `cards`, opened read-only with
  `node:sqlite`. Name, mana cost, mana value, type line, Oracle text, colors, colour
  identity, P/T, loyalty, rarity, set and keywords were read by `scryfall_id`.
- **Scope of "existing":** a capability counts as existing only if it is present
  somewhere in `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` in this tree
  (observed 2026-12-03). "Missing" means it does not exist and must be built once and
  shared by the human and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 841 | 9 | Afterlife Insurance | 2fa47810-ba83-4a6e-9940-7315ee7e44a5 | CLU, uncommon |
| 842 | 9 | The Pro Tour | 8f3d801a-d021-40bf-8c88-adb0cc431756 | OUNK, common |
| 843 | 9 | Anim Pakal, Thousandth Moon | 868856b7-8875-43c1-8249-0f8fb2c8319b | LCI, rare |
| 844 | 9 | Distract the Hydra | 263da86e-6e10-40fb-bbf0-5a577c63fc0a | TFTH, common |
| 845 | 9 | Boltbender | f0a18bd1-1741-4231-a312-aed1373a96dd | MKC, rare |
| 846 | 9 | Perimeter Captain | 4e532309-5cf9-4d12-b673-f9baad30b800 | WWK, uncommon |
| 847 | 9 | Sengir Autocrat | 83fa8a17-ff86-465e-9092-0968081f4e28 | EMA, uncommon |
| 848 | 9 | Phyrexian Awakening | 6b9ed068-b6bb-4c9e-a8c9-56aa9b62037a | MOM, uncommon |
| 849 | 9 | Stingerfling Spider | 18f45424-2c26-43fa-9afe-eeb22ce772e1 | CMR, uncommon |
| 850 | 9 | Finest Hour | ad89ace6-b872-4a56-8128-795119ceb972 | C18, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; these are the only reusable pieces the cards below may build on.
They are text matchers or narrow helpers, not a rules engine.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `canPayMana`, `spendMana` — parse and
    pay mana from a coloured pool. `parseManaCostDetailed` understands hybrid pips as
    `hybrid: Array<[ManaColor, ManaColor]>`; the card's own colour/colour identity is
    **not** derived or modelled as a rules concept.
  - `cardHasKeyword(card, keyword)` — matches the `keywords` column and standalone
    Oracle keyword lines. It is a text matcher: it does **not** enforce anything and
    does not distinguish keyword abilities (Exalted, Afterlife, Ward, Vigilance,
    Reach, Defender) from flavour text.
  - `getEffectiveCreaturePower(card, counters)` — printed power plus **one untyped
    numeric** counter value. There is no typed counter store; +1/+1, -1/-1, loyalty
    and every other counter share the single `counters: number` field.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`,
    `canActivateTapAbility`, `doesAttackTapCard` (returns `!cardHasKeyword(card,
    'Vigilance')`), `isInstantSpeed`, `isPermanentCard`, `isEquipment`,
    `isPlaneswalker`, `isTreasure`, `canPlayCardNow`.
  - `getTargetingSpec` — destroy/exile/bounce/damage to **permanents only**, hard-coded
    for a few names and generic patterns; no flying-only filter, no source colour for
    protection, no retargeting.
  - `parsePhaseTriggers` (upkeep/end draw/life/proliferate/scry only) and
    `parseCardEffects` — text matchers producing a flat `ParsedCardEffect[]`
    (`draw`, `gain_life`, `lose_life`, `scry`, `surveil`, `tutor`, `create_token`,
    `proliferate`, `destroy_or_exile_target`, `counter_spell`, `damage`). They are
    zone-, controller-, trigger- and condition-blind; `create_token` knows only
    Treasure and a single white 1/1 Spirit Soldier; there is no attacking-token,
    typed-token, double-faced-token or `incubate` output.
- `resources/js/lib/cardRules/`
  - `fixed-mana`, `filtered-mana`, `chosen-mana`, `restricted-mana`,
    `mana-activation`, `land-search`, `battlefield-entries`, `recursion-power`,
    `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `battlefield-entries.ts` — a narrow The Great Henge "whenever a nontoken creature
    enters" primitive (one counter + one draw). It is the only entry-trigger module.
  - `equipment.ts` — grants and checks shroud/hexproof for equipped creatures; it
    explicitly does not model protection or ward.
  - `trigger-stack.ts` — a real triggered-ability core: `PendingTrigger`, `StackEntry`,
    `apnapOrder`, `putTriggersOnStack`, `resolveTop`, `resolveAll`. It explicitly does
    **not** model targets, intervening-if rechecks, copies, delayed triggers,
    replacement effects, or the mana-ability stack exemption.
- Table layer `resources/js/pages/Tables/Show.tsx`
  - Zones: `library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`.
  - `applyEffectsBatch`; `buildTokenCard` builds **only** a Treasure and a white 1/1
    Spirit Soldier; `TabletopCardItem` has `uid`, `card`, `finish`, `tapped`,
    `counters: number`, `summoningSick`.
  - Combat: a single `combat` phase in `PHASES`; player attacks by toggling
    `attackingUids`; one damage step via `defendAgainst`; no declared-blocker step for
    the human seat, no attack triggers, no "attacks alone" tracking, no second combat
    phase, no first-strike/double-strike step, no reach/flying enforcement in the
    human attacker flow.
  - Counters are the single numeric `counters` field per permanent, reused as loyalty
    for planeswalkers and as +1/+1 for creatures. No typed counters, no keyword
    counters, no separate -1/-1 layer.
  - `equippedMap: Record<string,string>` only.
  - Mana pool is fractional/coloured per player with phase-end emptying.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a fixed coloured-mana pool, a simple attack/block model
    (`IncomingAttacker`, `defendAgainst`) with lifelink and deathtouch text checks, and
    two narrow custom events (`damage_you`, `remove_your_permanent`). No stack, no
    priority, no triggered-ability machinery, no typed counters, no additional costs,
    no spell/ability retargeting, no face-down permanents, no planes/planar deck, no
    draft/booster, no "each player chooses" pipeline.

### Missing across both seats (required by at least one card in this slice)

- **Continuous-effect / layer system** with durations ("until end of turn", "as long as
  you control ~"), timestamp ordering, and source-existence/control dependence. Every
  card here except the vanilla bodies depends on it.
- **Keyword abilities as rules objects**, not text: Afterlife N, Exalted, Ward N,
  Vigilance, Reach, Defender, Disguise. Today keywords are matched as strings only.
- **Triggered-ability engine wired to real events**: "enters", "leaves the
  battlefield", "dies", "is turned face up", "blocks", "you attack with one or more
  …", "attacks alone", "chaos ensues", "you planeswalk here". `trigger-stack.ts`
  orders triggers but nothing produces them from game events.
- **Typed counters** (+1/+1 vs -1/-1 vs loyalty vs named), with annihilation and
  removal-on-zone-change semantics.
- **Token system**: arbitrary name/subtype/colour(s)/P/T/abilities; artifact;
  double-faced tokens (front/back, transform action); "tapped and attacking" entry;
  token-vs-card distinction; global token-subtype filters ("all Serf tokens").
- **Face-down permanents / morph-disguise**: face-down cast for {3} as a 2/2 colourless
  creature with ward {2}, no name/types/mana cost/abilities, hidden identity, the
  turn-face-up special action and its alternate cost, and "turned face up" triggers.
- **Ward N** and **"becomes the target"** events, with the payer's choice.
- **Retargeting** of spells and abilities on the stack (change any subset of targets,
  each new target legal).
- **Alternate / additional costs** and a cast-time flag carried by the spell object.
- **Additional combat phases** and a per-turn combat-phase counter; a blocking
  declaration model on the human seat.
- **Per-player choice pipeline** for "each player may sacrifice / chooses / draws"
  effects, with "this way" provenance.
- **Planechase subsystem**: planar deck, current plane in the command zone, planar
  die, planeswalk and chaos events, and plane control/ownership.
- **Booster pack generation and a draft pick**, plus face-down exile with owner-only
  visibility and a persistent "may play this card for as long as it remains exiled"
  permission with "spend any type of mana this way".
- **Standard legality data** (per card) for the chaos count.
- **Destroy resolution** honouring indestructible, regeneration shields, protection,
  and the commander command-zone replacement, with legal-target rechecks (flying lost
  → fizzle).

---

## 1. Afterlife Insurance

- **Name / id:** Afterlife Insurance — `2fa47810-ba83-4a6e-9940-7315ee7e44a5` (CLU,
  uncommon)
- **Cost / type:** `{1}{W/B}`; Instant; colours white **and** black (hybrid pip);
  colour identity B,W; mana value 2.
- **Keywords:** none (grants the Afterlife keyword ability).
- **Oracle text:**

  > Creatures you control gain afterlife 1 until end of turn. Draw a card. (When a
  > creature with afterlife 1 dies, create a 1/1 white and black Spirit creature token
  > with flying.)

### Characteristics and timing

- White/black instant, mana value 2. Castable any time the caster has priority. Never a
  permanent; after resolving it goes to its owner's graveyard.
- The `{W/B}` hybrid pip may be paid with one white **or** one black mana; it is one
  mana, not two. A spell with a hybrid symbol is both of its colours (white and black)
  for effects that care about a spell's colour while it is on the stack.
- No targets. Resolution is a single event: create a continuous granting effect, then
  draw.

### Ability 1 — grant afterlife 1 until end of turn

- "Creatures you control gain afterlife 1 until end of turn" is a continuous effect
  (ability-granting) with a duration. It applies to **the set of creatures the caster
  controls**, evaluated continuously:
  - creatures the caster controls when the spell resolves get it;
  - creatures that come under the caster's control later this turn get it;
  - creatures the caster loses control of stop having it (the set is "you control");
  - a permanent that leaves and returns is a new object and, if it is a creature the
    caster controls, gets it again.
- Afterlife N is a keyword ability with rules text: "When this permanent dies, if it
  wasn't a token, create N 1/1 white and black Spirit creature tokens with flying."
  - The **"if it wasn't a token"** clause is part of the ability even though this
    printing's reminder text omits it. A token creature that has afterlife 1 and dies
    creates nothing.
  - The creature must **die** (move from battlefield to graveyard). Exile, bounce,
    tuck, phasing out, or a replacement that sends it to the command zone does not
    trigger afterlife.
  - The Spirit tokens are created by the **controller of the dying permanent at the
    moment it died** (i.e., the controller of the afterlife trigger, which is the
    controller of the permanent when it left). Tokens are **white and black**,
    colour identity W,B, creature type Spirit, 1/1, with flying.
  - Multiple afterlife instances stack: a creature that already has afterlife N and
    gains afterlife 1 has two separate triggered abilities, and when it dies both
    trigger (creating N then 1, or interleaved by controller's ordering).
- Order inside the resolution: the granting effect exists, then the caster draws. No
  player receives priority between granting and drawing, so no creature can die "in
  between" to exploit the grant.
- The effect is independent of the source after resolution: the instant is already in
  the graveyard and the grant still lasts to end of turn.

### Choice and edge cases

- **No creatures controlled:** the spell still resolves and draws a card.
- **Tokens:** token creatures controlled by the caster also "gain afterlife 1", but
  because the ability's trigger is conditioned on "wasn't a token", nothing is created
  when they die. They do not gain a useless trigger that creates Spirits.
- **Face-down creatures** the caster controls are creatures; a granting effect can add
  afterlife to them. When such a face-down permanent dies, the "wasn't a token"
  condition still applies; it is a card, not a token, so it can trigger.
- **Sweepers / simultaneous deaths:** if several afterlife creatures die in one event
  (e.g. a "destroy all creatures"), each afterlife trigger goes on the stack; the
  controller orders their own. All trigger even though the source is gone.
- **Commander replacement:** a commander that would die may be moved to the command
  zone instead; it did not die, so afterlife does not trigger.
- **Regeneration:** a regenerated creature does not die, so no afterlife trigger.
- **Exile replacement** (e.g. "if it would die, exile it instead"): no death, no
  trigger.
- **Double application:** casting Afterlife Insurance twice (or resolving it, then
  another copy) gives two afterlife 1 triggers per creature.
- **Control changes:** if the caster gains control of an opponent's creature after
  resolution, it is a creature the caster controls and gains afterlife 1; if that
  creature then dies, the caster (not its owner) creates the Spirits.
- **The Spirits themselves** created this turn are creatures the caster controls and
  gain afterlife 1; being tokens, they create nothing if they later die this turn.
- **Draw replacement:** if drawing is replaced or the library is empty, normal draw
  rules apply (empty library → the caster loses as a state-based action).
- **Human seat:** needs a visible "afterlife 1" badge/ability on every creature it
  controls for the rest of the turn, including newly entered ones, and the
  token-vs-card badge distinction. The dies resolver must ask the afterlife rule.
- **Bot seat:** must use the same grant and the same dies-trigger resolver; it must not
  hard-code "Spirit Soldier" (wrong colours/types) and must respect the token clause.

### Shared primitives needed

- **Existing to reuse:** hybrid mana parsing/payment (`parseManaCostDetailed`,
  `canPayMana`, `spendMana`); instant timing (`isInstantSpeed`, `canPlayCardNow`);
  basic draw; the triggered-ability stack core for ordering afterlife triggers.
- **Missing:**
  - A duration-bounded **continuous ability-granting effect** that tracks "creatures you
    control" continuously across control changes and later entries.
  - **Afterlife N** as a rules keyword with the "if it wasn't a token" condition, fired
    by the dies event.
  - A real **dies event** and **create token** pipeline for a multicolour (W+B) Spirit
    with flying, not the single hard-coded Spirit Soldier.
  - A colour-and-identity model so the spell and the tokens carry both colours.
  - Bot parity: the bot must expose and resolve the same grant and dies trigger.

---

## 2. The Pro Tour

- **Name / id:** The Pro Tour — `8f3d801a-d021-40bf-8c88-adb0cc431756` (OUNK, common)
- **Cost / type:** no mana cost (mana value 0); Plane — MagicCon; colourless.
- **Keywords:** none as rules keywords. "Draft—" and "Standard—" are ability labels
  with no rules meaning.
- **Oracle text:**

  > Draft—When you planeswalk here, each player opens a booster pack, drafts a card,
  > and exiles it face down. Each player may play the card they drafted for as long as
  > it remains exiled. Players may spend any type of mana to cast spells this way.
  > Standard—Whenever chaos ensues, each player draws cards equal to the number of
  > differently named Standard-legal cards they control. (Basic lands count. Tokens
  > don't.)

### Characteristics and variant context

- This is a **plane card**, not a normal spell/permanent. It lives in the **planar
  deck** and, while current, is face up in the command zone. It is never cast, never
  enters the battlefield, has no controller in the ordinary sense, and cannot be
  targeted or destroyed. The whole Planechase variant is absent from the app; this
  card cannot be supported until that subsystem exists.
- Both abilities are the plane's two abilities: the "planeswalk here" trigger and the
  "chaos ensues" trigger. The `Draft`/`Standard` words are labels only.

### Planechase engine this card requires

- A **planar deck** (shared, in the command zone) and a face-down top card.
- A **current plane** slot, face up, with a defined controller/owner; the exact
  ownership and control rule must follow the Planechase rules (comprehensive rules
  section 901) and be confirmed before implementation.
- A **planar die** with six faces: one planeswalker symbol, one chaos symbol, four
  blank.
- **Rolling:** a player may roll only during their main phase while the stack is empty
  and they have priority; the first roll each turn is free and each later roll that turn
  costs {1} more than the previous ({1}, {2}, …).
- **Planeswalk event:** planeswalker symbol → the current plane goes to the bottom of
  the planar deck and the new top plane is turned face up. "When you planeswalk here"
  triggers on the plane that becomes current, and it triggers for the player who
  planeswalked (the trigger's controller). If the planar deck is empty, no new plane is
  turned face up and the event still occurs.
- **Chaos event:** chaos symbol → "Whenever chaos ensues" triggers on the current
  plane, controlled by the roller (confirm against rule 901).
- Multiple players share one planar deck; each plane card's ownership matters for
  where it goes when it leaves the current slot.

### Ability 1 — "When you planeswalk here"

- Triggers only when this plane becomes the current plane as the result of a
  planeswalk (not when the game starts with it or when it is first revealed by another
  means unless that is also a planeswalk).
- On resolution, in order, for **each player**:
  1. **"opens a booster pack"** — the app has no booster-pack concept. It needs a
     deterministic pack generator (e.g. a fixed number of cards drawn from a defined
     card pool), and each player must have their own opened pack. What "booster pack"
     means here (set, size, collation) must be defined by the app; it is not a core
     Magic rule.
  2. **"drafts a card"** — each player picks one card from their opened pack. The
     picking model (simultaneous, from own pack) must be defined; the ability does not
     specify pack-passing. The rest of the pack is unused unless the app defines a use.
  3. **"and exiles it face down"** — the drafted card goes to exile **face down**.
     Face-down exile is hidden information: **only the drafting player** may look at
     it; opponents see a face-down exiled card and cannot read its identity. The card
     is owned by the player who opened/drafted it for all later zone purposes.
- Each player may decline? The wording is instructive ("opens … drafts … exiles"); it
  is not "may", so every player must perform the draft pick. A player with an empty
  pack (should not happen) would do nothing.
- **"Each player may play the card they drafted for as long as it remains exiled."**
  - This is a persistent permission tied to that specific card and that player during
    that exile. It is not a one-shot; it lasts as long as the card remains exiled.
  - "Play" covers casting it as a spell **and** playing it as a land (if it is a land).
  - If the card leaves exile for any zone, the permission ends immediately; if it later
    returns to exile, the new exile instance is **not** covered ("remains exiled" means
    this continuous exile).
  - The permission does not grant timing permission: normal sorcery/instant/land
    timing, priority and land-drop limits still apply. A player who already played a
    land this turn cannot play a drafted land.
  - If the card is a modal double-faced card, it was exiled face down; the player may
    look at it and choose which face to play, following normal MDFC rules.
  - Playing it moves it to the stack (spell) or battlefield (permanent/land), then to
    its owner's graveyard/exile as normal. "Owner" is the player who drafted it.
  - In Commander, the colour-identity deck-construction rule is not a play restriction;
    the player may play the card from exile. The app must decide and document whether it
    enforces colour identity here (it should not, as this is not deck construction).
- **"Players may spend any type of mana to cast spells this way."**
  - While casting a spell using this permission, the caster may pay **any** coloured
    requirement with mana of **any** colour (and generic/colourless normally), i.e. a
    "spend mana as though it were mana of any colour/type" effect applied only to that
    cast.
  - It applies only to spells cast via this permission, not to other spells, and not to
    activated abilities. It does not create mana; it only relaxes colour matching.
  - For a land played this way no mana is spent, so this sentence is irrelevant.
- The permission is created by this ability and is independent of the plane remaining
  current or of the plane card leaving; it persists for as long as the card is exiled.

### Ability 2 — "Whenever chaos ensues"

- Triggers on each chaos event while this plane is current; the trigger's controller is
  the player who rolled chaos (confirm rule 901).
- On resolution, **each player** (all players, including non-active) draws N cards,
  where N = the number of **differently named** cards they control that are
  **Standard-legal**.
  - "Cards they control" = permanents they control that are cards. **Tokens do not
    count**, even token copies of a card, and even if they have a name.
  - "Differently named" = count distinct English card names; two copies of one name
    count once. Basic lands count and are distinct by name (Plains, Island, Swamp,
    Mountain, Forest, Wastes), so a player with 3 Forests and 1 Plains has 2 names.
  - "Standard-legal" = the card is legal in the Standard format. The app needs a
    Standard legality dataset (a legal-set list or per-card legality) at the game's
    date. A card that is not Standard-legal does not count even if it is on the
    battlefield.
  - Modal double-faced permanents use the face that is currently up for the name.
  - A permanent that is a copy of a Standard-legal card: token copies don't count;
    nontoken copies are still the physical card and count by the card's own name/
    legality (the copy effect changes name; the engine should use the current name and
    the card's legality).
- **Simultaneous multi-player draw:** each player draws N as one event. A player who
  cannot draw enough loses as a state-based action; the other players still draw.
  Because the draws are simultaneous, losing players are determined together. The
  engine must not resolve players strictly one at a time in a way that changes who
  loses.
- If N = 0 for a player, they draw nothing.

### Choice and edge cases

- Planechase rolls are optional; blank rolls do nothing; a chaos roll with no chaos
  ability (or after this plane leaves) does nothing.
- Planeswalking to this plane while the planar deck is short: the current plane goes to
  the bottom before the new top is revealed; if the deck is empty there is no current
  plane and no "planeswalk here" trigger.
- Two copies of this plane cannot be current at once, but a second copy can be lower in
  the planar deck.
- A drafted card that is a **land** is played, not cast; the "any mana" clause is
  irrelevant.
- A drafted card that is a **spell with {X}** can be paid with any colours thanks to
  the relaxation.
- A drafted card that is **not castable** (e.g. a colour the player lacks) can still be
  paid with any mana; if it is a sorcery it must be cast at sorcery timing.
- If the plane leaves while a drafted card is still exiled, the play permission
  persists.
- If a player's drafted card is exiled face down and an effect exiles the exile pile or
  shuffles it into a library, the permission ends and the face-down identity must be
  revealed/handled per that effect.
- Chaos count uses the battlefield **at resolution**, after any other chaos triggers
  have resolved in APNAP order. Multiple chaos triggers from the same roll (e.g. two
  copies of an ability) each resolve separately.
- The chaos count of "cards they control" must include basic lands but exclude tokens,
  animated lands still count as cards, and copies that are tokens don't.
- Human seat: must show the face-down exiled card only to its owner, offer "play" with
  the any-mana payment mode, and show the chaos count per player.
- Bot seat: must perform the draft pick when the trigger resolves (a bot policy for
  choosing a card), use the same permission and any-mana payment, and compute the same
  distinct-name Standard count. The bot must not approximate the draft or the count.

### Shared primitives needed

- **Existing to reuse:** essentially nothing beyond mana payment and the generic stack
  for chaos triggers; normal casting/land-drop machinery exists but not for
  play-from-exile permissions.
- **Missing:**
  - The entire **Planechase subsystem**: planar deck, current plane, planar die,
    roll costs, planeswalk and chaos events, plane control/ownership.
  - **Booster pack generation** and a **draft pick** model.
  - **Face-down exile** with owner-only visibility and correct hidden-information
    handling on zone changes.
  - A **persistent play-from-exile permission** tied to a specific exile instance,
    with normal timing/land-drop enforcement and an **"any type of mana" payment mode**
    for those casts.
  - **Standard legality data** and a distinct-name count over the controller's
    card-permanents.
  - **Simultaneous multi-player draw** resolution.
  - Bot parity for draft choice, permission use and counting.

---

## 3. Anim Pakal, Thousandth Moon

- **Name / id:** Anim Pakal, Thousandth Moon — `868856b7-8875-43c1-8249-0f8fb2c8319b`
  (LCI, rare)
- **Cost / type:** `{1}{R}{W}`; Legendary Creature — Human Soldier; red/white; 1/2;
  colour identity R,W.
- **Keywords:** none.
- **Oracle text:**

  > Whenever you attack with one or more non-Gnome creatures, put a +1/+1 counter on
  > Anim Pakal, then create X 1/1 colorless Gnome artifact creature tokens that are
  > tapped and attacking, where X is the number of +1/+1 counters on Anim Pakal.

### Characteristics

- Legendary red/white Human Soldier creature, 1/2. Legend rule applies: if a player
  controls two legendary permanents with the same name, that player chooses one to keep
  and the rest go to the graveyard as a state-based action. The Gnome tokens are not
  legendary.
- Summoning sickness, normal combat participation, can be targeted/killed normally.

### Ability 1 — attack trigger

- "Whenever you attack with one or more non-Gnome creatures": a triggered ability that
  fires **once per combat** in which the attacking player declares at least one attacker
  they control that is not a Gnome. It is a "you attack" trigger keyed to the
  declaration of attackers by Anim Pakal's controller.
  - The trigger is per combat, not per creature: several non-Gnome attackers still cause
    one trigger.
  - The filter is a **subtype** filter: a creature is non-Gnome if its current subtypes
    do not include Gnome. A creature that is both Gnome and another type is a Gnome and
    does not satisfy the condition.
  - Anim Pakal is a Human Soldier (non-Gnome), so it can satisfy the condition alone.
  - If only Gnome creatures attack, the ability does not trigger.
  - If an effect adds attackers after the declaration (e.g. tokens created attacking),
    that does not retroactively trigger this ability; only declared attackers count at
    the moment of declaration.
- On resolution, in order:
  1. **"put a +1/+1 counter on Anim Pakal"** — if Anim Pakal is still on the
     battlefield, add one +1/+1 counter. If Anim Pakal has left the battlefield, this
     does nothing (it is not a permanent; cards in other zones are not "Anim Pakal" for
     counter placement).
  2. **"then create X … tokens, where X is the number of +1/+1 counters on Anim
     Pakal"** — X is computed **after** the counter from step 1 is placed, so a fresh
     Anim Pakal with 0 counters makes 1 Gnome; next combat it makes 2, then 3, etc.
  - Count only **+1/+1** counters. If -1/-1 counters or other typed counters are
    present, they are excluded. (+1/+1 and -1/-1 counters annihilate as a state-based
    action, but a mixed state should still count +1/+1 only.)
  - If Anim Pakal is not on the battlefield when the ability resolves (killed in
    response), the counter is not placed and X = 0 → no tokens. The ability still
    resolves.
  - If another effect adds +1/+1 counters in response before resolution, X includes
    them.
- The tokens:
  - **1/1 colorless Gnome artifact creature** tokens: colourless, artifact, creature,
    subtype Gnome, power/toughness 1/1, no other abilities. They are **not** red or
    white.
  - **"tapped and attacking"**: they enter the battlefield tapped and are attacking in
    the current combat. The controller chooses which player/planeswalker each is
    attacking; they must be attacking a legal defender (normally the same defender the
    combat is attacking, but the engine must model per-token attackers).
  - They are **not declared as attackers**, so:
    - "Whenever you attack" abilities do not trigger for them;
    - they are already attacking and will deal combat damage in this combat;
    - they are tapped, so they cannot be declared as attackers in a later combat unless
      untapped.
  - If X = 0, no tokens are created.
- Trigger multiplicity: with multiple combat phases (Finest Hour in this slice), this
  triggers again in each combat in which a non-Gnome is declared; X keeps growing.

### Choice and edge cases

- Only Gnome attackers → no trigger; a Gnome plus a non-Gnome → trigger, and the Gnome
  does not reduce X.
- The tokens created attacking are Gnomes, so they never help the "non-Gnome" condition
  in later combats.
- If Anim Pakal is removed in response, X = 0 and no tokens; if the counter is placed
  then Anim Pakal is removed after resolution, tokens already exist.
- If Anim Pakal is a token copy of itself (e.g. a copy effect), the trigger and counter
  still apply to that permanent; X counts its +1/+1 counters. (Token copies of legendary
  permanents are legendary and the legend rule applies.)
- Counters removed after resolution (e.g. -1/-1) do not retroactively change created
  tokens.
- If an effect replaces token creation ("create twice as many"), token counts double;
  not needed for base support but the token pipeline should be replaceable.
- "Attacking" tokens created after the declare-attackers step do not trigger "when this
  attacks" on themselves (they didn't attack) and do not cause "whenever a creature
  attacks" triggers for other permanents. They do count as attacking creatures for
  effects like "whenever a creature attacks" that care about the current attacking set
  only if the effect triggers on the attack event (it already passed); they do count for
  "attacking creatures you control" static counts and for combat damage.
- If the tokens are created during the first combat and there is an additional combat
  phase, they are tapped and cannot attack again unless untapped.
- Human seat: needs a token creator that supports colourless artifact Gnome 1/1,
  attacking entry with a chosen defender, and a real typed +1/+1 counter count. The
  table currently cannot represent "attacking" except via `attackingUids` for declared
  attackers.
- Bot seat: the bot must use the same attack-trigger detection and token creation; it
  must not approximate X from a single `counters` field that also holds loyalty.

### Shared primitives needed

- **Existing to reuse:** `canCreatureAttack`/`canActivateTapAbility` and the combat
  resolver; `getEffectiveCreaturePower` is not enough (it adds a single numeric counter
  to power/toughness but does not give the typed counter count).
- **Missing:**
  - A **"you attack with one or more <filter>" declared-attackers trigger** with
    subtype filtering.
  - **Typed +1/+1 counters** and a count-of-+1/+1-counters query.
  - **Token creation** with colourless artifact/creature characteristics, subtype
    Gnome, arbitrary P/T.
  - **"Tapped and attacking" token entry** with per-token defending target.
  - A **legendary** rule check.
  - A per-turn **combat-phase counter** for repeated combats (shared with Finest Hour).
  - Bot parity for the trigger and token entry.

---

## 4. Distract the Hydra

- **Name / id:** Distract the Hydra — `263da86e-6e10-40fb-bbf0-5a577c63fc0a` (TFTH,
  common)
- **Cost / type:** no mana cost (mana value 0); Sorcery; colourless.
- **Keywords:** none.
- **Oracle text:**

  > Each player may sacrifice a creature. Each player who sacrificed a creature this
  > way chooses a Head and taps it. Each player who didn't sacrifice a creature loses 3
  > life.

### Characteristics and context

- Colourless sorcery with no mana cost, mana value 0. It can be cast for {0} under
  normal rules; it is not legal in Constructed formats and comes from the "Face the
  Hydra" challenge deck, which introduces the **Head** permanent type used by the
  second sentence. Without the challenge-deck subsystem there are no Head permanents to
  choose.
- Cast only during the caster's main phase while the stack is empty. Never a permanent;
  resolves to its owner's graveyard.

### Resolution — three linked steps

The spell resolves as one effect with three sequential parts; no player receives
priority between them. All choices are made during resolution.

1. **"Each player may sacrifice a creature."**
   - Every player (in turn order, APNAP) chooses whether to sacrifice a creature they
     control, and if so which one; the sacrifice happens as part of this resolution.
   - A player with no creatures cannot sacrifice; a player may always decline.
   - Sacrificing a token counts. Sacrificing is not destruction, so indestructible does
     not prevent it and regeneration does not replace it. A replacement effect that
     says "if a creature would die/leave the battlefield" can still apply to a
     sacrifice only if it explicitly replaces sacrifice/leaving; ordinary dies
     replacements do not stop the sacrifice.
   - Because it is a sacrifice, dies/leaves triggers from sacrificed creatures go on
     the stack **after** this spell finishes resolving.
   - The spell must remember, **per player**, whether that player sacrificed a creature
     **this way** (provenance), not merely whether a creature died.
2. **"Each player who sacrificed a creature this way chooses a Head and taps it."**
   - Only players who sacrificed proceed to this step.
   - "A Head" is a permanent with the **Head** type/subtype from the Face the Hydra
     challenge. In the challenge the Heads belong to the Hydra side; the ability says
     "chooses a Head", not "a Head you control", so the exact pool of Heads (any Head
     on the battlefield) and who controls them must be defined by the challenge
     subsystem.
   - The choice is required if a legal Head exists (there is no "may"). If no Head
     exists, there is nothing to choose and nothing happens (no penalty; the player
     already sacrificed).
   - Tapping an already-tapped Head is allowed and does nothing (there is no "untapped"
     restriction). Tapping is not a cost and cannot be responded to during resolution.
   - If the chosen Head is also a creature and was not the sacrificed creature (it was
     already tapped/untapped), tapping it matters for later combat/activation.
3. **"Each player who didn't sacrifice a creature loses 3 life."**
   - Every player who did not sacrifice a creature this way loses 3 life. This is life
     loss, not damage; it cannot be prevented by damage-prevention and does not use the
     stack.
   - A player who sacrificed but had no Head to tap still does **not** lose life.
   - Simultaneity: the life loss is one event for all non-sacrificers (determine, then
     apply). State-based actions (0 life → loss) are checked after the spell finishes
     resolving. A player at 3 or less loses.
   - "Didn't sacrifice a creature" is by provenance from step 1; a player who
     sacrificed via some other effect is irrelevant, and a player who sacrificed a
     creature this way is excluded even if the creature was a token.

### Choice and edge cases

- Two-player game: both players are "each player"; one may sacrifice, the other may
  not, etc.
- A player who controls only a creature they must keep may still decline, taking 3.
- If a player sacrifices a creature and that creature triggers "when this dies", the
  trigger resolves after the whole spell.
- If the sacrificed creature is the only Head (if Heads are creatures), it is gone
  before the Head choice; a player forced to sacrifice cannot then choose the one they
  sacrificed.
- If multiple Heads exist, the sacrificing player chooses exactly one and taps it.
- If the sacrifice is replaced (e.g. "if a creature would be sacrificed, exile it
  instead" — unusual), the player may or may not be considered to have sacrificed;
  the engine needs the sacrifice event vs replacement.
- If a player loses the game mid-resolution (e.g. an effect on sacrifice), handle
  remaining players in order.
- If a player controls a Head and does not sacrifice, they still lose 3 life; they do
  not get to tap a Head.
- If the same player is both a sacrificer and a Head controller, they choose any Head.
- Human seat: needs a per-player sequential choice UI (sacrifice yes/no + which
  creature), then a Head chooser for sacrificers, then life loss. The table currently
  has no "each player chooses" pipeline and no Head type.
- Bot seat: must evaluate sacrifice per creature (value heuristics), then choose and
  tap a Head, and take the 3 life otherwise. It must not shortcut "always sacrifice"
  or "never sacrifice".

### Shared primitives needed

- **Existing to reuse:** sorcery timing/casting; life total changes; the
  triggered-ability stack for post-resolution dies triggers.
- **Missing:**
  - A **per-player choice pipeline** for "each player may sacrifice" with "this way"
    provenance flags.
  - A **sacrifice** action distinct from destroy (indestructible-proof, no regeneration)
    with a sacrifice event.
  - The **Head** permanent type and a Head-choice + tap effect from the Face the Hydra
    challenge subsystem.
  - **Simultaneous life loss** for a subset of players and post-resolution state-based
    checks.
  - Bot parity for both choices.

---

## 5. Boltbender

- **Name / id:** Boltbender — `f0a18bd1-1741-4231-a312-aed1373a96dd` (MKC, rare)
- **Cost / type:** `{3}{R}`; Creature — Goblin Wizard; red; 4/2; colour identity R.
- **Keywords:** Disguise `{1}{R}` (rules keyword; reminder text on card).
- **Oracle text:**

  > Disguise {1}{R} (You may cast this card face down for {3} as a 2/2 creature with
  > ward {2}. Turn it face up any time for its disguise cost.)
  > When this creature is turned face up, you may choose new targets for any number of
  > other spells and/or abilities.

### Characteristics

- Red Goblin Wizard creature, 4/2. Cast normally for `{3}{R}` as a face-up 4/2 with its
  triggered ability. It has Disguise as an alternative face-down casting mode.
- Colour is red; the ability that lets it change targets is a red creature's triggered
  ability, so protection-from-red considerations apply when it changes targets? (It is
  not a targeting ability itself — see below — so protection from red does not stop
  it; but the new targets must be legal for the spells/abilities being retargeted.)

### Disguise — face-down mode

- **Casting face down:** pay `{3}` (generic). The card becomes a face-down **2/2
  colourless creature with ward {2}** on the battlefield, and a face-down creature
  spell with no name, no mana cost, no colour and no abilities on the stack.
  - A face-down permanent is a 2/2 colourless creature with **no name, no types beyond
    Creature, no mana cost, no colour and no abilities**, **except** that disguise
    grants it **ward {2}**. It has no creature subtypes (so it is not a Goblin, not a
    Wizard). Its colour identity for deck purposes is the card's real identity, but as
    a permanent it is colourless.
  - Ward {2}: "Whenever this permanent becomes the target of a spell or ability an
    opponent controls, counter that spell or ability unless that player pays {2}." Ward
    triggers on becoming a target (a "becomes the target" event) and the targeting
    player chooses whether to pay. Ward is not a triggered ability of the face-down
    card for other purposes; it is granted by disguise.
  - The face-down card can be turned face up at any time the controller has priority by
    paying the disguise cost `{1}{R}`.
- **Turning face up:** a **special action** (rule 701.31-ish for morph/disguise): it does
  not use the stack, cannot be responded to, and does not require priority beyond
  having it. Pay the disguise cost; reveal the card; it becomes its real face-up
  characteristics (4/2 red Goblin Wizard with its triggered ability). Counters, damage,
  attachments and tapped state are retained (it is the same permanent, not a new
  object).
  - You can only turn it face up if you control it and it is face down.
  - It can be turned face up during any player's turn when you have priority, including
    during combat and in response to a spell/ability (but the turn-face-up itself cannot
    be responded to; its trigger can).
- **Manifest/cloak distinction:** if this card is manifested (face down via manifest), it
  is turned face up for its **mana cost** `{3}{R}`, not its disguise cost, and the
  turn-face-up trigger still fires because it is turned face up. Disguise-specific
  face-down casting is separate from manifest.
- **Turning face down again** (e.g. a "turn it face down" effect) and then face up
  again triggers the "turned face up" ability again.

### Ability — "When this creature is turned face up"

- Triggered ability. It triggers only when **this permanent is turned face up**, meaning:
  - it was face down on the battlefield (via disguise, manifest, etc.) and becomes face
    up; or
  - a face-down card is turned face up by an effect.
- It does **not** trigger when the card is cast face up, when it enters the battlefield
  face up, or when it enters face down then is turned up later? (It does trigger on the
  turn-face-up event itself.)
- The trigger goes on the stack after the special action. The controller controls it.
- Effect: **"you may choose new targets for any number of other spells and/or
  abilities."**
  - "Other" excludes this trigger's own ability; it includes every other spell and
    ability currently on the stack, controlled by any player.
  - "Any number" includes zero; the choice is optional and per-object.
  - This is **not a targeting ability**: it does not target the spells/abilities. It
    lets the controller change targets during resolution. Hexproof/shroud/protection do
    not stop the retargeting of the spells themselves (they are not permanents being
    targeted); however, every **new target** chosen for a retargeted spell/ability
    must be legal for that spell/ability under its own restrictions (including hexproof,
    protection, "creature with flying", etc.).
  - For each chosen spell/ability, the controller may change **any subset** of its
    targets; unchanged targets stay. Each changed target must be legal; if a spell has
    multiple targets, changing one and not another is allowed.
  - The spells/abilities must still be on the stack when this trigger resolves. If one
    left the stack, it cannot be retargeted.
  - It can retarget your own spells/abilities and opponents'. It does not change whose
    spell/ability it is or who controls it.
  - If a spell/ability has no targets, there is nothing to change.
  - If the only possible new target is the same as the old target, choosing it is a
    legal "change" (no effect).
  - A spell/ability with "can't be countered" can still be retargeted; retargeting does
    not counter.
  - If retargeting causes all targets of a spell to become illegal, that is handled by
    normal target legality on resolution (the spell may fizzle later, but the
    retargeting itself only picks legal targets).
  - This trigger does not create or copy spells/abilities; it only changes targets.
- The ability's effect is on the stack object; if the trigger is countered (e.g. Stifle),
  no retargeting happens.
- If Boltbender is turned face up and leaves the battlefield before the trigger
  resolves, the trigger still resolves (source independence).

### Choice and edge cases

- Face-down Boltbender has ward {2}; an opponent targeting it must pay {2} or have their
  spell/ability countered. The controller of this card does **not** pay; the targeting
  opponent does.
- Turning face up in response to a removal spell: the special action happens first
  (no stack), then the "turned face up" trigger goes on the stack above the removal
  spell, so Boltbender can retarget that removal spell to another legal target (if one
  exists) before it resolves. This is the card's core play pattern.
- Retargeting a spell to Boltbender itself: legal if Boltbender is a legal target for
  it; being the source of the retarget effect is irrelevant.
- Retargeting an opponent's removal spell to a different opponent's creature: legal if
  that creature is legal.
- If the only legal new target is the original target (or none), the controller may
  decline.
- If a spell on the stack has hexproof? Spells don't have hexproof; permanents do.
- If the trigger resolves while there are no other spells/abilities on the stack, it
  does nothing.
- If Boltbender is turned face up during the resolution of another spell (not possible;
  special actions only when you have priority), ignore.
- Multiple face-up events → multiple triggers, each offering retargeting.
- Human seat: needs a face-down card state with hidden identity, a turn-face-up action
  with cost payment, a ward prompt for opponents, and a retargeting UI over the stack.
  The table's stack overlay is a simple list with no target editing.
- Bot seat: needs to cast face down, turn up at a chosen time, handle ward payment, and
  choose retargets with the same legality checks. It must not approximate retargeting as
  "cancel the spell".

### Shared primitives needed

- **Existing to reuse:** mana payment; the triggered-ability stack core; the existing
  `equipment.ts` hexproof helper (as a legality check template) but **not** its scope.
- **Missing:**
  - **Face-down permanent state** (hidden identity, 2/2 colourless, nameless,
    typeless-beyond-creature, no abilities) and the **cast-face-down** alternative cost.
  - The **turn-face-up special action** with the disguise cost, retaining counters/
    damage/tapped state and representing the same object.
  - **Ward {2}** as a "becomes the target" trigger with a payer choice.
  - The **"turned face up"** trigger event.
  - **Stack objects with mutable targets**, and a **retargeting effect** that changes any
    subset of targets with full legality rechecks (hexproof, protection, filters).
  - **Manifest/cloak** distinction for face-down turn-up cost.
  - Bot parity for all of the above.

---

## 6. Perimeter Captain

- **Name / id:** Perimeter Captain — `4e532309-5cf9-4d12-b673-f9baad30b800` (WWK,
  uncommon)
- **Cost / type:** `{W}`; Creature — Human Soldier; white; 0/4; colour identity W.
- **Keywords:** Defender.
- **Oracle text:**

  > Defender
  > Whenever a creature you control with defender blocks, you may gain 2 life.

### Characteristics

- White Human Soldier creature, 0/4, with the Defender static keyword.
- **Defender** ("This creature can't attack."): a static restriction. It does not stop
  blocking; it does not stop activating abilities (except those requiring it to attack);
  it does not remove it from combat. A creature that gains/loses defender changes
  legality to attack accordingly.

### Ability — block trigger

- "Whenever a creature you control with defender blocks" is a triggered ability that
  fires each time a creature the controller controls **with the Defender keyword at the
  moment it blocks** is declared as a blocker.
  - It fires **per blocking creature**, not per attacker: if two defender creatures you
    control block (two separate attackers), two triggers. If one creature with defender
    blocks, one trigger.
  - The filter is "creature you control **with defender**": the creature must have the
    Defender keyword when it is declared as a blocker. If it loses defender before
    blocking, no trigger. If it gains defender after being declared as a blocker (not
    normally possible for the same block), it does not retroactively trigger.
  - A creature put onto the battlefield **blocking** (not declared as a blocker) is not
    a "blocks" event and does not trigger. Only declaration of blockers counts.
  - Blocking a creature with menace requires two blockers; each defender blocker
    triggers separately.
  - Multi-block edge: a single creature that can block multiple creatures (e.g. "can
    block any number of creatures") that blocks several attackers — define whether this
    is one "blocks" event per blocking creature or per blocked attacker; the rules treat
    the creature as having blocked, so the safe implementation fires once per declared
    blocker (this must be confirmed against rule 509/trigger semantics). The app's
    current model has one blocker per attacker and no multi-block, so this is a future
    edge.
- Effect: **"you may gain 2 life."**
  - Optional on resolution: for each trigger, the controller chooses to gain 2 or not.
  - One trigger = one choice = 2 life. Multiple triggers are separate choices.
  - Life gain is not damage prevention and does not use the stack beyond the trigger.
- The trigger's controller is the controller of Perimeter Captain (the permanent with
  the ability), not the controller of the blocking creature (they are normally the same
  player because it says "a creature you control", but if control of Perimeter Captain
  changes while the trigger is on the stack, the trigger's controller was fixed when it
  triggered). Note the blocking creature is "you control" relative to Perimeter
  Captain's controller? The ability says "a creature **you** control with defender
  blocks" — "you" is Perimeter Captain's controller. So it only triggers for creatures
  controlled by the same player who controls Perimeter Captain.
- If Perimeter Captain has left the battlefield, triggers already on the stack still
  resolve.
- If the blocking creature is destroyed before the trigger resolves, the controller may
  still gain 2 life (the trigger is already on the stack; it does not target).
- If the blocking creature is a token with defender, it triggers.

### Choice and edge cases

- Attacking is impossible for Defender creatures, so Perimeter Captain is a pure
  blocker.
- A creature with defender that blocks a creature with flying: defender does not grant
  reach, so it can only block fliers if it also has reach/flying. If it cannot legally
  block, no block event.
- If the block is declared and then the attacker/blocker is removed before combat damage,
  the trigger already happened; life may be gained.
- If two Perimeter Captains are controlled, each triggers for each blocking defender
  (e.g. one blocker → two triggers → up to 4 life).
- The player may decline each trigger independently; the engine must offer the choice
  per trigger, not a global "always gain".
- Human seat: the current table has **no human blocking declaration** at all (the human
  is the attacker against simulated bot defenders). A blocking step for the human's
  creatures is required before this card can fire.
- Bot seat: the bot's `defendAgainst` chooses blockers for the bot; if the bot controls
  this card, its block choices must feed the same trigger resolver and it must decide
  whether to gain life (it should generally accept 2 free life).

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword(card, 'Defender')` (text only) and
  `canCreatureAttack` already blocks Defender creatures from attacking; generic life
  gain.
- **Missing:**
  - **Defender enforcement** as a real static restriction (the current check is only in
    `canCreatureAttack`).
  - A **declare-blockers step for the human seat** and a blocking-event hook that both
    seats share.
  - A **"creature you control with defender blocks" trigger** with per-blocker
    multiplicity and an optional life-gain choice.
  - Bot parity for the block trigger and life choice.

---

## 7. Sengir Autocrat

- **Name / id:** Sengir Autocrat — `83fa8a17-ff86-465e-9092-0968081f4e28` (EMA,
  uncommon)
- **Cost / type:** `{3}{B}`; Creature — Human; black; 2/2; colour identity B.
- **Keywords:** none.
- **Oracle text:**

  > When this creature enters, create three 0/1 black Serf creature tokens.
  > When this creature leaves the battlefield, exile all Serf tokens.

### Characteristics

- Black Human creature, 2/2. Normal creature; can enter via any path (cast, reanimate,
  flicker, token copy, etc.).

### Ability 1 — enters trigger

- "When this creature enters, create three 0/1 black Serf creature tokens." This is a
  **leaves-the-battlefield-independent** ETB trigger.
  - Fires once when the permanent enters the battlefield under any player's control
    (the controller of the entering permanent controls the trigger and the tokens).
  - It fires for every entry, including from a graveyard via reanimation, from exile,
    from a flicker, and for token copies that enter.
  - It does **not** fire if the card is merely cast and countered, or put into a
    non-battlefield zone.
  - The trigger goes on the stack after the permanent has entered; if the permanent is
    removed in response, the trigger still resolves and creates the tokens.
- Token characteristics: **0/1 black Serf creature** tokens. Three of them. They are:
  - black (not colourless), creature, subtype **Serf**, power 0, toughness 1, no
    abilities.
  - They are tokens, not cards, so they are excluded from "cards you control" counts
    and from nontoken filters.
  - They cease to exist when they leave the battlefield.

### Ability 2 — leaves-the-battlefield trigger

- "When this creature leaves the battlefield, exile all Serf tokens." This is a
  **leaves-the-battlefield** trigger (not a dies trigger): it fires whenever the
  Autocrat moves from the battlefield to **any** other zone — graveyard (dies), exile,
  hand (bounce), library (tuck), command zone (commander replacement), or any other
  zone change.
  - **Phasing out is not leaving the battlefield** and does not trigger.
  - A token copy of Sengir Autocrat that leaves the battlefield triggers too (then
    ceases to exist).
  - If the Autocrat changes controller and later leaves, the player who controlled it
    at the moment it left controls the trigger. (Its controller for the ability is
    fixed when it leaves.)
  - If the Autocrat enters and leaves before its ETB trigger resolves, both triggers are
    on the stack; order by controller.
- Effect: **"exile all Serf tokens."**
  - This is a **global** effect over the battlefield: exile every token that is a
    **Serf** (has the Serf subtype), controlled by any player, created by any source. It
    is not limited to tokens created by this Autocrat and not limited to the
    controller's tokens.
  - "Serf tokens" = token creatures with the Serf subtype. It does **not** exile:
    - nontoken Serf creatures (if any exist);
    - non-Serf tokens;
    - Serf cards in other zones.
  - The filter is by **subtype**, not by token name; a token that is a Serf by type
    counts, and a token named "Serf" without the subtype would not (the printed token is
    a Serf creature, so subtype is the correct discriminator).
  - The effect is evaluated **at resolution**, not at trigger time: Serf tokens created
    after the trigger goes on the stack but before it resolves are also exiled; Serf
    tokens created after resolution are unaffected.
  - Exiling a token: the token moves to exile and then ceases to exist as a state-based
    action. Exile is a zone change (so leaves-the-battlefield triggers on those tokens
    can fire before they cease; they do not "die").
  - If the leaves-trigger is countered (e.g. Stifle), nothing is exiled.
- Multiple Autocrats: each has its own ETB (3 Serfs each) and its own leaves trigger;
  when one leaves, **all** Serf tokens on the battlefield (including another
  Autocrat's) are exiled.

### Choice and edge cases

- If Sengir Autocrat leaves and a new one enters before the leaves trigger resolves, the
  new Autocrat's ETB creates 3 Serfs, then the old leaves trigger exiles all Serfs
  (including the new ones) when it resolves. (Order of the two triggers depends on
  APNAP/controller and the stack.)
- If the Autocrat is exiled rather than dying, the leaves trigger still fires.
- If the Autocrat is put into the command zone (as a commander), that is leaving the
  battlefield, so the trigger fires and exiles all Serf tokens.
- If the Autocrat phases out, no trigger; its Serfs stay.
- If an opponent controls the Serf tokens (e.g. stolen), they are still exiled.
- If a Serf token is also another creature type, it still has Serf and is exiled.
- If a Serf token is a copy of a non-Serf card but retains the Serf subtype (token copy
  effects can set subtypes), subtype check decides.
- If the initial ETB is replaced by a token-doubling effect, six Serfs may be created;
  all are exiled later.
- Human seat: must distinguish token subtype tracking from card name/counters and
  support a global token-subtype exile sweep.
- Bot seat: must create the three tokens on entry, fire the leaves trigger through the
  same event source, and apply the global Serf-token exile. The bot's `OpponentState`
  tokens must carry subtypes (the current engine keys permanents by `key` only).

### Shared primitives needed

- **Existing to reuse:** the generic entry event scaffolding (`battlefield-entries.ts`
  shows the shape but is hard-coded to The Great Henge); the triggered-ability stack
  core for ordering.
- **Missing:**
  - A general **"enters the battlefield" trigger** and a general **"leaves the
    battlefield" trigger** fired from all zone-change paths (the app has no leaves
    event).
  - **Token creation** with exact colour/subtype/P-T (black 0/1 Serf), and a token
    **subtype** store.
  - A **global token-subtype exile** resolver ("all Serf tokens"), evaluated at
    resolution.
  - A token-vs-card distinction usable by filters.
  - Bot parity for entry/leave triggers and token subtype sweeps.

---

## 8. Phyrexian Awakening

- **Name / id:** Phyrexian Awakening — `6b9ed068-b6bb-4c9e-a8c9-56aa9b62037a` (MOM,
  uncommon)
- **Cost / type:** `{2}{W}`; Enchantment; white; mana value 3; colour identity W.
- **Keywords:** Incubate, Transform (rules keywords used by the abilities).
- **Oracle text:**

  > When this enchantment enters, incubate 4. (Create an Incubator token with four
  > +1/+1 counters on it and "{2}: Transform this token." It transforms into a 0/0
  > Phyrexian artifact creature.)
  > Phyrexians you control have vigilance.

### Characteristics

- White enchantment, mana value 3. It is a permanent with two abilities: an ETB
  triggered ability and a static continuous ability.

### Ability 1 — "When this enchantment enters, incubate 4."

- **Incubate N** is a keyword action: create an **Incubator token** with **N +1/+1
  counters** on it and the activated ability **"{2}: Transform this token."**
  - The Incubator token is a **double-faced token**:
    - **Front face:** a colourless **artifact** (subtype Incubator, not a creature) with
      the activated ability "{2}: Transform this token." It has N +1/+1 counters. While
      on the front face it is **not a creature**, cannot attack/block, is not affected
      by creature-only effects, and is not a Phyrexian.
    - **Back face:** a **0/0 colourless Phyrexian artifact creature**. It keeps the N
      +1/+1 counters, so with N=4 it is a 4/4. It has no abilities on the back face (no
      transform-back ability), so the transformation is one-way unless another effect
      gives it an ability.
  - The counters are **+1/+1** typed counters, not the untyped `counters` field.
  - Incubate 4 → one Incubator token with four +1/+1 counters.
- The ETB trigger fires once when this enchantment enters; the token is created by the
  enchantment's controller. If the enchantment is removed in response, the trigger still
  creates the token.
- No choices at creation other than the engine's token identity.
- **Activated ability "{2}: Transform this token."**
  - Cost {2} generic; no tap. It can be activated any time its controller has priority
    (it does not require sorcery timing) while the token is on the battlefield under
    their control.
  - On resolution, transform the token front → back: it becomes a 0/0 Phyrexian
    artifact creature with its counters. It does **not** leave/re-enter, so no enters/
    leaves triggers, no new object, counters/attachments/damage/tap state retained.
  - Transforming does not use the stack as an event beyond the activated ability;
    responding to the transform is possible only before the ability resolves.
  - **Summoning sickness:** the token has been under the controller's control since it
    entered; if it entered this turn, the now-creature token has summoning sickness and
    cannot attack or use {T}/{Q} abilities. If it entered on a previous turn, it can
    attack immediately after transforming. Summoning sickness is about continuous
    control, not about when it became a creature.
  - The back face has no activated ability, so it cannot transform back.
  - If the token is transformed while it has 0 +1/+1 counters (e.g. counters removed),
    it becomes a 0/0 creature and dies as a state-based action when state-based actions
    are next checked. With 4 counters it is 4/4.
  - Transform is a double-faced-card action; for a token the engine must model two
    faces and a face state.
- If Incubate is replaced or doubled ("create twice as many"), token counts change; not
  needed for base support but the token pipeline should allow it.

### Ability 2 — static: "Phyrexians you control have vigilance."

- A continuous static ability of the enchantment that grants **Vigilance** to every
  **Phyrexian** the controller controls.
  - "Phyrexians" = creatures with the **Phyrexian** subtype. The Incubator's front face
    is an artifact with subtype Incubator (not Phyrexian, not a creature), so it does
    **not** get vigilance. Once transformed, the back face is a **Phyrexian artifact
    creature**, so it gains vigilance.
  - The ability applies continuously: Phyrexian creatures that enter later get vigilance;
    a Phyrexian that stops being a creature (e.g. animated? or type-changing effect) or
    stops being Phyrexian stops benefiting; a Phyrexian you gain control of gets it; a
    Phyrexian you lose control of loses it. If this enchantment leaves the battlefield,
    the grant ends (creatures that had vigilance only from it lose it).
  - **Vigilance**: "Attacking doesn't cause this creature to tap." It does not prevent
    other tap effects. A vigilant creature can attack and still be untapped to block
    (if it has defender it can't attack anyway) or activate {T} abilities.
  - Control is the enchantment controller's "you"; if the enchantment changes
    controller, the affected set changes.
  - The enchantment itself is not a Phyrexian and gains nothing.
  - If a creature is both Phyrexian and has vigilance already, no additional effect
    (vigilance is not cumulative).
- Note: the token's back face is a 0/0; with 4 counters it is 4/4 and gets vigilance
  only after it becomes the back face.

### Choice and edge cases

- The Incubator front face has the {2} transform ability and can be activated the turn
  it is created (no tap, not a creature, no summoning sickness restriction).
- Transforming during combat as a surprise blocker? It cannot block while front face
  (not a creature); if transformed before blockers are declared, it can block if it has
  been under control since the turn began (summoning sickness does not stop blocking)
  and is untapped. If it has 0 counters it dies immediately.
- If the token transforms and then the enchantment is destroyed, it loses vigilance but
  remains a 4/4 (with its counters).
- If the token is transformed before the enchantment is on the battlefield? It cannot
  exist before; the token is created by the ETB.
- If the token leaves the battlefield while front face, it ceases to exist; counters
  cease. If it leaves while back face, same.
- If a second Phyrexian Awakening enters, each grants vigilance (redundant) and each
  incubates 4 (two tokens).
- If the token is a copy of a double-faced card via a copy effect, the token's faces
  follow the copy; not relevant to base support but the token model must support faces.
- Human seat: needs double-faced token rendering, a transform action, typed +1/+1
  counters, and a vigilance grant shown on the back face.
- Bot seat: must incubate, optionally transform (a real decision: 4/4 attacker vs
  holding up the {2}), and respect vigilance in combat. It must not treat the front face
  as a creature.

### Shared primitives needed

- **Existing to reuse:** mana payment for the {2} activation; `doesAttackTapCard`
  already returns false for Vigilance (text-based) but is not a grant engine; the
  triggered-ability stack core for the ETB.
- **Missing:**
  - **Incubate N** keyword action and the specific Incubator **double-faced token**
    (front artifact with transform ability, back 0/0 Phyrexian artifact creature).
  - **Transform** as a double-faced-card/token action, with face state retained on the
    same object.
  - **Typed +1/+1 counters** on tokens and correct death at 0 toughness.
  - Summoning-sickness handling across a type change (artifact → creature).
  - A **static subtype-based keyword grant** ("Phyrexians you control have vigilance")
    with continuous re-evaluation and source dependence.
  - **Vigilance enforcement** in combat.
  - Bot parity for the transform decision and vigilance.

---

## 9. Stingerfling Spider

- **Name / id:** Stingerfling Spider — `18f45424-2c26-43fa-9afe-eeb22ce772e1` (CMR,
  uncommon)
- **Cost / type:** `{4}{G}`; Creature — Spider; green; 2/5; colour identity G.
- **Keywords:** Reach.
- **Oracle text:**

  > Reach
  > When this creature enters, you may destroy target creature with flying.

### Characteristics

- Green Spider creature, 2/5, with **Reach**.
- **Reach** ("This creature can block creatures with flying."): a static blocking
  permission. It does not grant flying and does not let it block if it is also
  restricted otherwise. Reach matters only in the declare-blockers step.

### Ability — enters trigger

- "When this creature enters, you may destroy target creature with flying."
  - **"You may"** + target: the choice is made as the trigger would be put on the
    stack. If the controller chooses to use it, they must choose a legal target; if
    there is no legal target, the ability is removed and never goes on the stack. If
    they decline, no trigger object is created. There is no "target, then decline at
    resolution".
  - The trigger fires on every entry, under the controller of the entering permanent.
  - Target: **a creature with flying**, controlled by any player (including the
    Spider's controller). "With flying" is a targeting restriction checked at targeting
    time. If the target loses flying before resolution, it is no longer a legal target
    and the ability does not resolve (fizzles). If the target gains flying later (it
    already had it), irrelevant.
  - The source is a **green** creature; the ability is green. A creature with
    **protection from green** can't be targeted by it. **Hexproof** (from opponents)
    and **shroud** prevent targeting; the Spider's controller can target their own
    hexproof creatures? Hexproof only stops opponents, so the controller can target
    their own; shroud stops everyone.
  - The target can be any creature with flying, including an opponent's flier, a token,
    or the controller's own flier.
- Effect: **destroy** the target.
  - Destroy is not exile and not damage: the creature dies (battlefield → graveyard),
    firing dies/leaves triggers, unless:
    - it is **indestructible** (destroy does nothing);
    - it has a **regeneration shield** (the shield replaces destruction: tap it, remove
      it from combat, remove damage; it does not die);
    - it is a **commander** whose controller chooses to move it to the command zone
      instead of the graveyard (a replacement for dying) — it does not die.
  - If the creature is a token, it dies and ceases to exist.
  - If it is destroyed simultaneously with other creatures (not here, single target), one
    event.
- If the Spider leaves the battlefield before the trigger resolves, the trigger still
  resolves (destroying the target).
- If the target changes controller, it is still destroyed.
- If the target's flying is removed in response, the ability fizzles (no destroy).

### Choice and edge cases

- No flying creatures on the battlefield when the Spider enters (including no flier under
  any player) → no trigger; the ability never goes on the stack.
- The Spider itself has reach, not flying, so it is not a legal target for its own
  ability (and shouldn't be targeted even if some effect gave it flying? If it somehow
  has flying, it would be a legal target; the controller could destroy their own
  Spider).
- If a creature with flying also has hexproof from the Spider's controller, it is not
  legal.
- If a creature with flying has protection from green, it is not legal.
- If the only flier is indestructible, the controller may still choose it (legal target)
  and the destroy does nothing.
- If the flier is regenerated, it survives.
- If there are multiple Spiders entering (e.g. a mass reanimation), each triggers; each
  chooses a target in a defined order (APNAP), and targets are chosen before any
  resolves (all put on the stack, then resolve LIFO). A creature targeted by two
  triggers: the first to resolve destroys it, the second fizzles (target gone).
- "May" means the controller can always decline even with a legal target.
- Human seat: needs a target chooser filtered to creatures with flying, a destroy
  resolver that honours indestructible/regeneration/commander replacement, and a
  "decline" path.
- Bot seat: must make the same optional choice, choose a sensible flier (threat
  evaluation), and use the same destroy resolver. It must not hard-code "always
  destroy".

### Shared primitives needed

- **Existing to reuse:** `cardHasKeyword(card, 'Reach')` (text only); the
  destroy/exile targeting path in `Show.tsx` (single-permanent, but it ignores
  indestructible/regeneration/protection and lacks a flying filter); the
  triggered-ability stack core.
- **Missing:**
  - **Reach enforcement** in the blocking/combat model.
  - An **enters trigger** with an optional targeted destroy and correct
    "no legal target → never on stack" behaviour.
  - A **flying-filtered target chooser**.
  - **Target legality rechecks** (protection from the ability's colour, hexproof/shroud,
    flying lost → fizzle).
  - A true **destroy** resolution with indestructible, regeneration shields, and the
    commander command-zone replacement.
  - Bot parity for the optional choice and destroy.

---

## 10. Finest Hour

- **Name / id:** Finest Hour — `ad89ace6-b872-4a56-8128-795119ceb972` (C18, rare)
- **Cost / type:** `{2}{G}{W}{U}`; Enchantment; green/white/blue; mana value 5;
  colour identity G,U,W.
- **Keywords:** Exalted.
- **Oracle text:**

  > Exalted (Whenever a creature you control attacks alone, that creature gets +1/+1
  > until end of turn.)
  > Whenever a creature you control attacks alone, if it's the first combat phase of the
  > turn, untap that creature. After this phase, there is an additional combat phase.

### Characteristics

- Green/white/blue enchantment, mana value 5. It has the Exalted keyword ability and a
  separate triggered ability. It is a permanent; it can be destroyed/exiled/bounced and
  its abilities stop applying when it leaves.

### Ability 1 — Exalted

- Exalted is a keyword ability granting: "Whenever a creature you control attacks
  alone, that creature gets +1/+1 until end of turn."
  - **"Attacks alone"**: the creature is the only creature **declared as an attacker**
    during the declare-attackers step for that combat. "Alone" is evaluated at the
    moment attackers are declared. If exactly one creature is declared as an attacker
    in that combat, it attacked alone; if two or more are declared (regardless of
    controller? normally only one player attacks per combat, but in multiplayer
    variants multiple players can attack — define "alone" as the only attacker in the
    combat), none attacked alone.
  - Adding attackers later (e.g. "tapped and attacking" tokens from Anim Pakal) does not
    change whether the lone declared attacker "attacked alone"; the condition was true
    at declaration.
  - The trigger is per creature that attacks alone. Since at most one creature attacks
    alone per combat, there is at most one such creature; each Exalted permanent the
    controller controls triggers once for it.
  - **Multiple Exalted sources** each trigger separately: Finest Hour plus another
    Exalted permanent → two triggers → +2/+2 (each trigger pumps the same creature).
  - The pump is **+1/+1 until end of turn**, a continuous effect (not counters). It
    stacks with counters and other pumps. If the creature leaves and returns, the pump
    does not follow (new object).
  - If the attacking-alone creature leaves before the trigger resolves, the pump has no
    target and does nothing (the trigger still resolves).
  - The trigger is mandatory; the controller cannot decline the pump.

### Ability 2 — additional combat

- "Whenever a creature you control attacks alone, **if it's the first combat phase of
  the turn**, untap that creature. After this phase, there is an additional combat
  phase."
  - Same trigger event as Exalted ("a creature you control attacks alone"), plus an
    **intervening-if**: "if it's the first combat phase of the turn." The condition is
    checked both when the trigger would go on the stack and again when it resolves. If
    it is not the first combat phase, the ability does not trigger at all.
  - The ability triggers once for the lone attacker (one trigger per first combat phase
    in which a creature you control attacks alone).
  - Effect, in order:
    1. **Untap that creature** (the one that attacked alone). If it is still on the
       battlefield, untap it. If it has vigilance it is already untapped (no effect). If
       it left, nothing. Untapping a creature you no longer control is still performed
       (the effect doesn't require control).
    2. **"After this phase, there is an additional combat phase."** Add one additional
       **full combat phase** immediately after the current combat phase. The additional
       combat phase has its own beginning-of-combat, declare-attackers, declare-blockers,
       combat-damage and end-of-combat steps. There is **no untap step** between the
       combat phases, so only untapped creatures (including the one just untapped) can
       attack again.
    - The additional combat phase is not a main phase; the postcombat main phase comes
      after all additional combat phases.
    - Multiple "additional combat phase" effects each add one; with two Finest Hours,
      each second ability triggers in the first combat and each adds a phase → two
      additional combats (confirm stacking with rule 506.1 / additional phase rules).
- **"First combat phase of the turn"**: the first combat phase is the normal one before
  any additional phases. In any additional combat phase the condition is false, so this
  ability does not trigger again (no infinite loop). Exalted still triggers in each
  additional combat where one creature attacks alone.
- The ability's source need not remain on the battlefield for the trigger to resolve: if
  Finest Hour is destroyed in response, the additional combat phase still happens.
- The untap and additional phase both happen; if the creature is gone, the phase still
  happens.
- If the lone attacker has summoning sickness? It couldn't have attacked if summoning
  sick (unless haste), so irrelevant.

### Choice and edge cases

- No attackers or two+ attackers → neither ability triggers.
- Exactly one attacker → Exalted triggers (all Exalted sources) and the second ability
  triggers if first combat phase.
- Lone attacker with vigilance: it stays untapped; it can attack in the additional
  combat normally.
- Lone attacker destroyed in response: Exalted pump fizzles; second ability still adds a
  combat phase.
- The additional combat phase can produce a second "attacks alone" event; only Exalted
  triggers (second ability's intervening-if fails).
- Multiple Finest Hours: each grants its own Exalted trigger and its own second-ability
  trigger in the first combat → multiple pumps and multiple additional combats.
- Finest Hour entering after attackers declared: it was not on the battlefield when the
  attack event occurred, so it does not trigger for that combat.
- Finest Hour leaving before the attack event: no trigger.
- The pump and untap both target "that creature" (the lone attacker). If the creature
  changes controller before resolution, the pump still applies to the same permanent
  (now controlled by someone else); the untap still untaps it.
- The additional combat phase and combat damage: the untapped lone attacker (and any
  other untapped creatures) can attack; tapped attackers from the first combat cannot
  unless vigilance/untapped.
- Combat-phase counter must persist per turn and reset on the next turn.
- Human seat: the app's `PHASES` has one `combat`; it needs a real phase sequence with
  multiple combat phases, a pre-combat/declare-attackers event, "attacks alone" tracking
  (one declared attacker), untap effects, and pump-until-end-of-turn. The current
  `attackingUids` toggle is not an event source and there is no second combat phase.
- Bot seat: it must detect "attacks alone", apply Exalted pumps, untap, and run an
  additional combat phase with the same rules. The bot's `attack` function taps all
  attackers and has a single combat; it needs phase sequencing and reappraisal for the
  extra combat.

### Shared primitives needed

- **Existing to reuse:** `doesAttackTapCard`/Vigilance text check; the triggered-ability
  stack core for ordering Exalted/second-ability triggers; `getEffectiveCreaturePower`
  only as a printed-power helper (pumps are not counters).
- **Missing:**
  - **Exalted** as a rules keyword with the "attacks alone" trigger and a
    +1/+1-until-end-of-turn continuous pump (not a counter).
  - A **declared-attackers event** that records "exactly one attacker" per combat.
  - An **additional-combat-phase** turn structure with a per-turn **combat-phase
    counter**, correct phase insertion after the current combat, and no untap between.
  - An **untap effect** and an **intervening-if "first combat phase"** implementation.
  - **Multiple copy** handling (each source triggers; each adds a phase).
  - Bot parity for all of the above.

---

## Cross-slice implementation order (suggested)

These ten cards depend on the same foundations; build them once, in this order, before
touching individual cards:

1. Typed counters (+1/+1, -1/-1, loyalty) and removal-on-zone-change — Anim Pakal,
   Phyrexian Awakening.
2. General event system: enters, leaves the battlefield, dies, becomes-the-target,
   declared-attackers, declared-blockers, turned-face-up — Afterlife Insurance, Sengir
   Autocrat, Perimeter Captain, Boltbender, Stingerfling Spider, Anim Pakal, Finest Hour.
3. Token system with arbitrary characteristics, subtype store, token-vs-card, "tapped and
   attacking", and double-faced tokens — Afterlife Insurance, Anim Pakal, Sengir
   Autocrat, Phyrexian Awakening.
4. Continuous-effect/layer system with durations and source dependence — Afterlife
   Insurance, Phyrexian Awakening, Finest Hour, and every keyword grant.
5. Keyword engines: Afterlife, Exalted, Ward, Vigilance, Reach, Defender, Disguise —
   the whole slice.
6. Turn/phase structure with multiple combat phases and a combat-phase counter — Anim
   Pakal, Finest Hour.
7. Face-down/morph-disguise subsystem — Boltbender.
8. Retargeting over stack objects with mutable targets — Boltbender.
9. Per-player choice pipeline and "this way" provenance — Distract the Hydra.
10. Destroy resolution with indestructible/regeneration/protection/commander replacement
    and target legality rechecks — Stingerfling Spider, Afterlife Insurance.
11. Planechase subsystem (planar deck, planar die, planeswalk, chaos), booster/draft,
    face-down exile, play-from-exile with any-mana payment, Standard legality — The Pro
    Tour.
12. Head permanents and the Face the Hydra challenge subsystem — Distract the Hydra.

Bot and human must share every one of these; no card may be promoted to `implemented` or
`verified` on one seat alone, and none of the ten is close to complete with the current
text-matcher + untyped-counter + single-combat table.
