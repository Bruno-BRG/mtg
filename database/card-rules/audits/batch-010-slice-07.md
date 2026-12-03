# Batch 010 — slice 07 audit (data rows 961–970)

Read-only audit. No application code, ledger row, parser or test was changed. Each
section records what 100% rules support would require for the human seat (**H**) and
the bot seat (**B**). An audit is not an implementation and must never be counted as
one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 961–970 excluding
  the header (batch 10, slice 7; CSV lines 962–971). Exactly these ten rows, no
  neighbours.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` from a scratchpad script. Name, mana cost, CMC, type line, Oracle text,
  colors, color identity, P/T, loyalty, rarity, set and keywords were read from that
  table by `scryfall_id`.
- **Parity rule:** nothing below may be implemented as a bot-only approximation. **H**
  and **B** must call the same resolver; a divergence means the card is not verified.
- **Catalog gap (recorded, not worked around):** for the Adventure card in this slice
  the single `cards` row stores one merged `type_line` and `oracle_text` (faces
  separated by `—`) and only the front face's `power`/`toughness`/`colors`. The
  Adventure half's type and mana value are not separate columns. A face-aware card
  model is required (see section 968).

Rows covered (verified by `sed -n '962,971p'`):

| row | name | scryfall_id | printing |
| --- | --- | --- | --- |
| 961 | Nefarox, Overlord of Grixis | `abc382f3-fdb9-4987-acf4-bf1ac4fd2ef7` | M13 103, rare |
| 962 | Eerie Interlude | `4ba9f15f-00d2-4797-9228-91b320e85705` | KHC 22, rare |
| 963 | Fangkeeper's Familiar | `655fa2e1-3e1c-424c-b17a-daa7b8fface4` | TDM 183, rare |
| 964 | Shefet Archfiend | `079dc8d2-0de3-415e-8af8-b8dec669368a` | DFT 104, uncommon |
| 965 | Ecological Appreciation | `115f3d72-1aaf-4237-91b9-389256e5e5c8` | STX 128, mythic |
| 966 | Warbringer | `ed4951ef-2519-4511-b952-c835cd81def7` | DTK 168, uncommon |
| 967 | Mirkwood Bats | `15f035df-784a-4dc8-b7f5-77139a4e6e99` | LTR 95, common |
| 968 | Beluna Grandsquall // Seek Thrills | `3f5acc0d-33a6-476f-95ca-a1ad788334dd` | WOE 220, mythic |
| 969 | Rubblehulk | `e3bfd66f-8269-4765-87f3-38fcc25435be` | C18 189, rare |
| 970 | No Witnesses | `f98db67a-c39c-45a8-ae21-85133be46ed5` | MKM 27, rare |

## Shared primitive inventory (what exists today)

Observed in this tree; "Existing" is reusable, "Partial" is a card- or seat-specific
approximation, "Missing" must be built once and shared.

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` splits on `//` and parses only the front face; generic,
    the five colors, `{C}` and hybrid/phyrexian are handled, and `hasX` is set but X is
    never chosen or spent. `canPayMana`/`spendMana`/`trySpendMana` spend printed costs.
  - `cardHasKeyword` is a text/keyword-column matcher; it identifies strings such as
    Flying, Trample, Haste, Exalted, Dash but does not enforce them.
  - `getEffectiveCreaturePower(card, counters)` = parsed printed integer + one scalar
    `counters`, floored at 0. `*` parses to 0. There is no layers engine and no typed
    counter store.
  - `isInstantSpeed` and `isPermanentCard` also split on `//` and use the front face.
  - `getTargetingSpec` covers only destroy/exile/bounce/fixed-damage for
    instant/sorcery cards; no player targets, no subtype filters, no graveyard, no
    controller requirement, no "any number", no optional targeting.
  - `parsePhaseTriggers` recognises upkeep/end-step sentences but only extracts fixed
    draw/life/scry/proliferate and is display-only; never put on the stack.
  - `parseCardEffects` is a text tagger, not a resolver: draw, gain/lose life, scry,
    surveil, tutor, create_token, proliferate, destroy/exile/bounce and counter_spell.
    It is zone-, trigger-, duration- and mode-blind and scans the whole Oracle text.
- `resources/js/pages/Tables/Show.tsx`
  - `CardInstance` = `{ uid, card, finish, tapped, counters, summoningSick? }`; the one
    scalar `counters` is reused for +1/+1 counters and planeswalker loyalty.
  - `castSpell` applies `parseCardEffects` to a permanent as one inline ETB; there is no
    trigger object and nothing can be responded to. Non-permanents go on a manual stack
    and `applyEffectsBatch` runs the tagged list on resolution.
  - `buildTokenCard` hardcodes a white 1/1 `Spirit Soldier` (or a Treasure); all other
    token descriptors are ignored. `scry` and `surveil` both open the same scry modal.
  - No state-based-action pass (death is checked inside combat-damage handling), no
    owner-vs-controller tracking, no continuous-effect list, no durations, no layered
    P/T, no counter kinds, no keyword grants, no delayed triggers, no phase-trigger
    engine, no adventure/dash/cycling/bloodrush/exalted/investigate/mill support.
- `resources/js/lib/botEngine.ts`
  - `OpponentState` has `library`, `hand`, `graveyard`, `exile`, `command`,
    `battlefield` (`BotPermanent { key, tapped, sick, counters }`), `life`,
    `floatingMana`. `botPower`/`botToughness` = parsed integer + scalar counters.
  - The bot plays from a fixed `CATALOG` of bot cards, not arbitrary catalog rows, and
    its spells are reduced to `draw | ramp | removal | burn`. Combat is the aggregate
    `defendAgainst` heuristic (flying + lifelink only). No trigger stack, tokens,
    keyword actions, typed counters, layers or delayed triggers.
- `resources/js/lib/cardRules/*` — narrow, card-specific modules (`battlefield-entries`,
  `bloom-tender`, `chosen-mana`, `equipment`, `filtered-mana`, `fixed-mana`,
  `land-search`, `mana-activation`, `recursion-power`, `restricted-mana`, `rhonas`,
  `trigger-stack`, `xenagos`). `trigger-stack.ts` has `PendingTrigger`/`StackEntry`/
  `apnapOrder`/`putTriggersOnStack` but only for triggered abilities, never activated
  abilities, and it is not wired into either seat.

---

## 961. Nefarox, Overlord of Grixis

- **scryfall_id:** `abc382f3-fdb9-4987-acf4-bf1ac4fd2ef7`
- **Cost / CMC:** `{4}{B}{B}` / 6
- **Type line:** Legendary Creature — Demon
- **Colors / identity:** black / `B`
- **Power / toughness:** 5 / 5
- **Keywords (catalog):** Flying, Exalted
- **Oracle text:**

> Flying
> Exalted (Whenever a creature you control attacks alone, that creature gets +1/+1 until end of turn.)
> Whenever Nefarox attacks alone, defending player sacrifices a creature of their choice.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Nefarox can't be blocked except by creatures with flying or
   reach, and can block a creature with flying. Flying is enforced by the shared combat
   legality resolver, not by a text scan.
2. **Exalted (CR 702.83), a triggered ability.** "Whenever a creature you control
   attacks alone, that creature gets +1/+1 until end of turn."
   - It triggers in the **declare attackers step** when exactly **one** creature its
     controller controls is declared as an attacker for that player that combat.
   - "you" is the controller of the permanent with exalted (Nefarox's controller). The
     lone attacker must be controlled by that player.
   - Each instance of exalted is a separate triggered ability. If the controller has
     several exalted permanents, each triggers and adds its own +1/+1; if Nefarox itself
     attacks alone, its own exalted triggers and pumps Nefarox.
   - The trigger is not a target ("that creature" is determined by the attack event), so
     hexproof/shroud/protection are irrelevant.
   - The pump is a **+1/+1 continuous effect until end of turn** (layer 7c), not a
     counter. It expires in the cleanup step. If the lone attacker leaves the
     battlefield before the trigger resolves, the trigger does nothing.
   - If the player attacks with two or more creatures, no exalted trigger fires, even if
     all but one are removed later.
   - A creature put onto the battlefield attacking later did not "attack alone" and does
     not turn a non-solo attack into a solo one.
3. **"Whenever Nefarox attacks alone, defending player sacrifices a creature of their
   choice."** A triggered ability.
   - "Attacks alone" is the same condition: Nefarox is the only creature its controller
     declared as an attacker in that declare attackers step.
   - "Defending player" is the player being attacked, or the controller of the
     planeswalker/battle being attacked. In multiplayer it is that specific defender,
     not every opponent.
   - The sacrifice is a **choice made on resolution, not a target**. The defending
     player chooses one creature they control and sacrifices it. If they control no
     creature at resolution, nothing happens; the trigger is not countered and does not
     fizzle for lack of choice.
   - The sacrificed creature must still be a creature they control at resolution.
     Indestructible does not prevent sacrifice. The sacrifice is a real sacrifice event
     (triggers "whenever you sacrifice").
   - The trigger uses the stack and can be responded to. It doesn't require Nefarox to
     still be on the battlefield to resolve: if Nefarox is destroyed in response, the
     defending player still sacrifices.
   - If the defending player is at 0 creatures, the ability does nothing.
4. **Trigger ordering.** When Nefarox attacks alone, its exalted trigger and its
   sacrifice trigger (plus any other exalted/attack triggers) all go on the stack
   controlled by the same player, who chooses their order. All are declared at the same
   time and can be responded to.
5. **No other abilities.** No alternative or additional costs.

### Human and bot requirements

- **H (human seat).**
  - Declare attackers normally, then run a real declare-attackers event. Count each
    player's declared attackers. For every exalted permanent that player controls, put
    one +1/+1 trigger on the stack; the human chooses stack order.
  - For Nefarox's attack-alone trigger, if Nefarox is the only attacker, put the
    sacrifice trigger on the stack. On resolution, prompt the defending player to choose
    one of their creatures and sacrifice it; skip cleanly when they control none.
  - Show the pump as a temporary "until end of turn" P/T modifier, distinct from
    counters, and expire it in cleanup.
- **B (bot seat).**
  - Must use the same attack-declaration and exalted resolvers. The bot should evaluate
    attacking alone to gain exalted bonuses (and Nefarox's sacrifice) versus attacking
    with more bodies, and choose the correct defending player in multiplayer.
  - On resolution it must pick a creature to sacrifice (prefer the least valuable) using
    the shared choice helper. It must not special-case Nefarox by name.
- **Current implementation note.** `parseCardEffects` tags nothing here, so Nefarox is a
  text-detected 5/5 flier. Exalted and the sacrifice trigger are absent; players can
  attack with any number of creatures with no pump and no sacrifice. `cardHasKeyword`
  sees Flying/Exalted but only flying is (partially) consulted by the bot.

### Edge cases

- Nefarox attacks with exactly one other creature: no exalted trigger and no
  attack-alone trigger, because Nefarox is not the lone attacker.
- Nefarox attacks alone with three other exalted permanents: several +1/+1 triggers;
  Nefarox's final P/T before damage can be 5+counters+N/ N.
- Defending player controls zero creatures at resolution: the sacrifice instruction
  does nothing; no player may choose a noncreature permanent.
- Defending player's only creature is indestructible: it can still be sacrificed.
- The defending player controls a creature but it left the battlefield in response:
  re-check on resolution.
- Nefarox is destroyed in response to its own attack trigger: the trigger still
  resolves and the defender still sacrifices.
- Attacking a planeswalker makes that planeswalker's controller the defending player.
- In multiplayer, "defending player" is the defender of that specific attack; other
  opponents do not sacrifice.
- Exalted pump is not a counter, so effects that remove counters do not remove it, and
  effects that prevent counters do not prevent it. It expires in cleanup.
- A creature that attacked alone and then lost creature-ness before the exalted trigger
  resolves gets no pump (it is not a creature then).

### Shared primitives needed

- **[partial]** `KEYWORD_FLYING` — `cardHasKeyword` detects it, but no block legality.
- **[new]** `ATTACK_EVENT` / `DECLARE_ATTACKERS` — per-player declared-attacker set and
  an "attacks alone" predicate, shared by both seats.
- **[new]** `EXALTED_TRIGGER` — one trigger per exalted permanent, +1/+1 until end of
  turn, not a counter.
- **[new]** `TRIGGER_ENGINE` / `TRIGGER_STACK` — wire the existing `trigger-stack.ts`
  (APNAP ordering) into both seats and put these triggers on a real stack.
- **[new]** `DEFENDING_PLAYER_CONTEXT` — resolve the defender of a specific attack,
  including planeswalker/battle controllers in multiplayer.
- **[new]** `SACRIFICE_CHOICE` — the affected player chooses one of their creatures to
  sacrifice on resolution; cannot be prevented by indestructible.
- **[new]** `CONTINUOUS_LAYERS` (layer 7c) + duration/cleanup expiry for the pump.

---

## 962. Eerie Interlude

- **scryfall_id:** `4ba9f15f-00d2-4797-9228-91b320e85705`
- **Cost / CMC:** `{2}{W}` / 3
- **Type line:** Instant
- **Colors / identity:** white / `W`
- **Keywords (catalog):** none
- **Oracle text:**

> Exile any number of target creatures you control. Return those cards to the battlefield under their owner's control at the beginning of the next end step.

### Abilities, triggers, statics and choices

1. **Instant timing (CR 304.1).** Cast any time its controller has priority, including
   on an opponent's turn, in response to spells/abilities, and during combat. It is put
   on the stack and can be countered.
2. **"Exile any number of target creatures you control."**
   - Targets are chosen **on cast** (CR 601.2c) and locked. Each target must be a
     creature the caster controls at that moment. The number may be **zero** through
     however many legal creatures exist; zero targets is a legal cast.
   - The caster may not target a creature they do not control. Source of control is
     checked at casting and again at resolution.
   - On resolution the spell exiles all still-legal targets simultaneously. A target
     that became illegal (control changed, phased out, left the battlefield, stopped
     being a creature) is simply not exiled; the spell still resolves for the rest.
   - If the spell had one or more targets and **all** are illegal at resolution, it is
     removed from the stack and does not resolve (no exile, no delayed return). If it
     was cast with zero targets, it still resolves and does nothing.
   - The cards are exiled face up; they are a **linked set** used by the delayed trigger.
     A token that is exiled ceases to exist and cannot be returned (it is not a card),
     even though it was a legal target.
3. **"Return those cards to the battlefield under their owner's control at the beginning
   of the next end step."**
   - The return is a **delayed triggered ability** created as the spell resolves, keyed
     to the exact cards exiled by this spell. It triggers at the beginning of the
     **next** end step and uses the stack.
   - "Next end step" = the next end step to begin. Cast during a main phase, combat or
     the first part of a turn, it returns at that turn's end step. If it resolves
     **during** an end step (whose beginning has already passed), the next end step is
     the following turn's end step.
   - Each card returns **under its owner's control**, not its controller's. A creature
     the caster controlled but did not own (a stolen creature) returns to its owner.
   - Returned permanents are **new objects**: they lose all counters, attachments
     (Auras/Equipment) fall off, marked damage is gone, and they enter with
     summoning sickness unless they have haste. Their enters-the-battlefield triggers
     fire. Auras attached to them are put into the graveyard by state-based actions when
     their enchanted permanent left; Equipment remains but becomes unattached.
   - If a card leaves exile before the delayed trigger resolves, it can't be returned.
   - If the delayed trigger is countered or the ability is otherwise removed, the cards
     stay exiled.
   - If the spell is countered, no cards were exiled and no delayed trigger is created.
4. **No other choices.** No modes, no X, no alternative costs, no flashback.

### Human and bot requirements

- **H.** Offer a multi-select of the caster's creatures with an explicit "zero" option;
  exile the selected set; create a visible delayed-return marker for the next end step;
  at that step return exactly those cards to their owners via the normal enters-the-
  battlefield pipeline, including ETB triggers and summoning sickness.
- **B.** Use the same multi-select resolver (bot heuristic: blink its own creatures to
  save them or to reuse ETB triggers; pick a sensible set). The bot must track card
  ownership separately from control so stolen creatures return correctly.
- **Current implementation note.** `parseCardEffects` does not match "Exile any number
  of target creatures" (`getTargetingSpec` requires `exile target` with no intervening
  words), so the spell currently resolves and does nothing. The parser's `exile ...`
  regex also cannot produce a zero-target multi-exile, and there is no delayed-trigger
  machinery.

### Edge cases

- Cast with zero targets: legal, resolves, no delayed trigger effect.
- Cast with targets, then all targets leave/change control: spell fizzles; nothing is
  exiled and no return happens.
- Cast with several targets where only some become illegal: only the legal ones are
  exiled and returned.
- The target is a token: it is exiled and ceases to exist; it is not returned. (It was
  still a legal target.)
- The exiled card is a double-faced / modal permanent: it returns front face up (it
  returns as it was exiled, front face up unless the effect says otherwise, but a
  transformed permanent returns transformed? A permanent that was transformed is
  exiled with its current face and returns with that face; the engine needs the
  current face, not the printed front). Face-aware model required.
- A stolen creature: returns under its owner's control.
- A creature with an Aura: the Aura is put into the graveyard (SBA) when the creature is
  exiled; it returns without the Aura.
- A creature with +1/+1 counters or equipment: counters and attachments do not return.
- Returned creature has summoning sickness (no haste) and its ETB triggers fire.
- Cast during the end step after its beginning: returns at the next turn's end step.
- Multiple Eerie Interludes create independent delayed triggers; each returns its own
  set.
- If the game ends before the end step, nothing returns.

### Shared primitives needed

- **[new]** `TARGET_MULTI_OPTIONAL` — choose any number (including zero) of legal
  permanent targets; per-target legality recheck on resolution.
- **[new]** `EXILE_WITH_LINKED_SET` — exile a set and remember exactly which cards.
- **[new]** `DELAYED_TRIGGER_NEXT_END_STEP` — create a delayed triggered ability for the
  next end-step beginning, on the stack.
- **[new]** `OWNER_VS_CONTROLLER` — separate owner and controller for every card.
- **[partial]** `ENTER_BATTLEFIELD_PIPELINE` — must be callable for a return from exile
  with ETB triggers, summoning sickness and attachment cleanup.
- **[new]** `TOKEN_CEASES_TO_EXIST` — tokens exiled by this effect do not return.
- **[new]** `SBA_ENGINE` — Aura legality after the enchanted permanent leaves.
- **[new]** `TRIGGER_STACK` / phase system — to schedule and resolve the delayed return.

---

## 963. Fangkeeper's Familiar

- **scryfall_id:** `655fa2e1-3e1c-424c-b17a-daa7b8fface4`
- **Cost / CMC:** `{1}{B}{G}{U}` / 4
- **Type line:** Creature — Snake
- **Colors / identity:** black, green, blue / `BGU`
- **Power / toughness:** 3 / 3
- **Keywords (catalog):** Surveil, Flash
- **Oracle text:**

> Flash
> When this creature enters, choose one —
> • You gain 3 life and surveil 3. (Look at the top three cards of your library, then put any number of them into your graveyard and the rest on top of your library in any order.)
> • Destroy target enchantment.
> • Counter target creature spell.

### Abilities, triggers, statics and choices

1. **Flash (CR 702.8).** The creature spell may be cast any time its controller has
   priority, including on an opponent's turn and while the stack is nonempty. It is a
   normal creature permanent spell otherwise (sorcery-speed restrictions are lifted by
   flash).
2. **"When this creature enters, choose one —" is a modal triggered ability.**
   - It triggers on **entering the battlefield** by any path (cast, blink, reanimate,
     put onto the battlefield, token copy of this card), not only from being cast.
   - The **mode is chosen when the ability is put on the stack**, together with any
     targets for that mode (CR 603.3d, mirroring 601.2b–c). A mode with no legal target
     can't be chosen for a mode that requires a target.
   - Exactly **one** of the three modes is chosen. The ability uses the stack and can be
     responded to. If it is countered/stifled, nothing happens.
   - If the ability triggers more than once (two copies of the card enter), each trigger
     independently chooses one mode.
3. **Mode 1 — "You gain 3 life and surveil 3."**
   - The controller gains 3 life (a life-gain event, not damage; affected by "can't gain
     life") and then surveils 3 (a surveil event). Both are part of the same mode.
   - **Surveil N:** look at the top N cards of your library; put any number of them into
     your graveyard and the rest back on top in any order. If the library has fewer than
     N cards, look at all of them. Surveil is not the same as scry (the cards may go to
     the graveyard) and is not mill.
   - The mode has no targets; it is legal even with an empty library (surveil 0/partial)
     and even if the source has left the battlefield after the trigger went on the stack.
4. **Mode 2 — "Destroy target enchantment."**
   - Target is an **enchantment permanent** on the battlefield, controlled by any
     player. Enchantment **spells** and enchantment cards in other zones are not legal
     targets.
   - Target chosen on cast/trigger, rechecked on resolution. If it is illegal on
     resolution, this mode's effect does nothing (it doesn't destroy a different
     enchantment). Indestructible prevents the destruction.
5. **Mode 3 — "Counter target creature spell."**
   - Target is a **creature spell on the stack**, i.e., a spell whose type line includes
     creature at resolution. It cannot target a noncreature spell, a permanent on the
     battlefield, or a creature card in another zone. If the target is illegal on
     resolution, nothing is countered.
   - Countering moves the spell from the stack to its owner's graveyard (it is not
     exiled).
   - Because Fangkeeper's Familiar itself is already on the battlefield when its ETB
     trigger is on the stack, it can target other creature spells.
6. **No other choices.** No X, no alternative/additional costs, no additional triggers.

### Human and bot requirements

- **H.** On the ETB trigger, present the three modes and let the player choose exactly
  one; if a mode's target is required, gate the mode on there being a legal target.
  Implement mode 1 with a real life-gain event and a real surveillance (graveyard
  placement plus reordering), mode 2 with an enchantment-only permanent target, and
  mode 3 with a creature-spell stack target. Flash must permit instant-speed casting.
- **B.** Choose the mode with the same shared modal resolver (e.g., counter a valuable
  creature spell, destroy a key enchantment, else gain life and surveil), and execute
  the chosen mode. The bot must not apply all three modes.
- **Current implementation note (misfire).** `parseCardEffects` scans the whole Oracle
  text and tags `gain_life 3`, `surveil 3`, `destroy`, **and** `counter_spell`
  simultaneously. Casting the creature applies all of them as one inline ETB: it gains
  3 life, opens surveil, logs a destroy, and logs a counter. The mode choice, targets,
  and Flash timing are absent. The `surveil` path also reuses the scry modal, so
  graveyard placement is not implemented.

### Edge cases

- No legal enchantment and no legal creature spell: modes 2 and 3 can't be chosen, so
  mode 1 must be chosen.
- A legal enchantment exists but leaves in response: mode 2 resolves and does nothing.
- The only creature spell on the stack is the one that would have entered the
  battlefield? No: Fangkeeper's Familiar's own spell has already resolved; only other
  creature spells are legal.
- The trigger is countered: no life, no surveil, no destroy, no counter.
- Two Familiars enter together: two independent modal triggers.
- Entering from exile/blink still triggers; the mode is chosen anew.
- Mode 1 with fewer than 3 cards in library: surveil what is there; no loss.
- Mode 1 while "can't gain life" is active: the gain is prevented; surveil still
  happens.
- Mode 2 targeting an enchantment creature: legal (it is an enchantment permanent).
- Mode 3 targeting a creature spell that becomes a noncreature spell before resolution
  (e.g., a copy effect): recheck; if illegal, nothing is countered.
- Countering a spell that is also an Adventure (front face is a creature spell): legal
  only if it is currently a creature spell.
- The reminder text must not create a token or a separate effect.

### Shared primitives needed

- **[new]** `MODAL_TRIGGER` — choose one mode as the ability goes on the stack, with
  per-mode target requirements and a resolution-time recheck.
- **[partial]** `TRIGGER_SELF_ETB` — ETB is applied inline today; needs a real trigger
  object that fires on every entry path.
- **[partial]** `KEYWORD_FLASH` — `isInstantSpeed` reads the front face type; flash is
  a distinct static ability and must be enforced.
- **[new]** `SURVEIL_ACTION` — distinct from scry: look, graveyard placement, top
  reorder; triggers "whenever you surveil".
- **[new]** `TARGET_ENCHANTMENT_PERMANENT` — subtype-filtered permanent targeting.
- **[new]** `TARGET_CREATURE_SPELL_ON_STACK` — stack-object targeting with type check.
- **[new]** `COUNTER_SPELL_REAL` — move a targeted spell from the stack to its owner's
  graveyard, with resolution legality.
- **[new]** `LIFE_GAIN_EVENT`.
- **[new]** `TRIGGER_STACK` / `STACK_TARGETS` — targets live on the trigger, fizzle per
  target.

---

## 964. Shefet Archfiend

- **scryfall_id:** `079dc8d2-0de3-415e-8af8-b8dec669368a`
- **Cost / CMC:** `{5}{B}{B}` / 7
- **Type line:** Creature — Demon
- **Colors / identity:** black / `B`
- **Power / toughness:** 5 / 5
- **Keywords (catalog):** Flying, Cycling
- **Oracle text:**

> Flying
> When this creature enters, all other creatures get -2/-2 until end of turn.
> Cycling {2} ({2}, Discard this card: Draw a card.)

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Evasion and blocking interaction through the shared combat
   resolver.
2. **ETB triggered ability: "all other creatures get -2/-2 until end of turn."**
   - Triggers when the creature enters by any path; uses the stack and can be
     responded to.
   - On resolution it creates a **continuous effect with duration "until end of turn"**
     that applies to **all creatures other than the source** currently on the
     battlefield, in **all players'** battlefields (including the caster's other
     creatures and all opposing creatures and tokens).
   - "Other" excludes the source even if the source has left the battlefield by
     resolution; the set is every creature on the battlefield at resolution other than
     the source object.
   - The set is fixed at resolution: creatures that enter later this turn are **not**
     affected. An affected permanent that leaves and returns is a new object and is not
     affected.
   - The -2/-2 is a layer 7c P/T modifier (power and toughness each reduced by 2), not a
     counter and not damage. Multiple Shefet Archfiends (or copies) create separate
     effects that stack (e.g., -4/-4).
   - Power can go negative; negative power deals 0 combat damage. Toughness 0 or less
     makes the creature die by state-based action. The effect expires in cleanup; a
     creature kept alive only by a temporary toughness boost then dies if its toughness
     is still 0 or less.
3. **Cycling {2} (CR 702.29).**
   - "Cycling {2} ({2}, Discard this card: Draw a card.)" is an **activated ability that
     functions while the card is in its owner's hand**.
   - Cost: `{2}` generic plus **discard this card**. The discard is a cost, paid
     immediately; it can't be responded to and is not undone if the ability is
     countered.
   - It is **not a mana ability**: it uses the stack and can be activated any time its
     controller has priority, on any turn.
   - On resolution, draw one card. Drawing from an empty library loses the game.
   - Cycling is a discard for trigger purposes: it triggers "whenever you cycle or
     discard" and "whenever you discard a card" once per activation.
   - Only the card's owner can activate it (the cost discards from that player's hand).
4. **No other abilities.** No alternative/additional costs beyond cycling.

### Human and bot requirements

- **H.** On ETB, apply the -2/-2 effect to every other creature on every battlefield and
  show it as a temporary P/T modifier expiring in cleanup; run state-based actions so
  creatures at toughness 0 or less die (and their death triggers fire). Offer cycling
  from hand at instant speed, paying `{2}` and discarding the card, then drawing.
- **B.** Apply the same -2/-2 to its own and the human's creatures (the ETB is not
  one-sided), run SBA, and offer/use cycling to fix its draw. Must not draw a card on
  ETB.
- **Current implementation note (misfire).** `parseCardEffects` matches the reminder
  text "Draw a card" and returns `draw 1`, so casting Shefet Archfiend draws a card
  immediately. The -2/-2 mass shrink and cycling are absent.

### Edge cases

- No other creatures: the trigger resolves and does nothing.
- The ETB kills the caster's own 1/1 tokens and small creatures too.
- A creature with toughness exactly 2 dies; a 1/1 dies; a 3/3 becomes 3/1 and survives
  until cleanup.
- An indestructible creature at toughness 0 or less still dies (0 toughness is not
  destruction, so indestructible does not save it).
- A creature with a +1/+1 counter can survive the -2/-2 because counters are a separate
  layer applied after the P/T modifier.
- Two Shefets: -4/-4, still until end of turn.
- The source itself is excluded; if a second Shefet is already on the battlefield, the
  first one's ETB does affect the second one (it is "other").
- Shefet leaves in response to its ETB: the trigger still resolves against all current
  creatures other than the (now-gone) source.
- Creatures entering after resolution are unaffected.
- Cycling with the card in hand but no `{2}`: cannot activate.
- Cycling with an empty library: legal; the player draws and loses.
- Cycling is not a mana ability and can be responded to.
- The reminder text must not be parsed as an ETB draw.

### Shared primitives needed

- **[partial]** `KEYWORD_FLYING`.
- **[new]** `ETB_MASS_DEBUFF` — apply -2/-2 to all other creatures across all
  battlefields, with a locked set.
- **[new]** `CONTINUOUS_LAYERS` (layer 7c) + duration/cleanup expiry.
- **[new]** `SBA_ENGINE` — toughness 0 or less, independent of destruction.
- **[partial]** `EFFECTIVE_PT` — needs layers, not `base + counters`.
- **[new]** `CYCLING_ACTIVATED` — activated ability from hand with discard-self cost
  and instant timing.
- **[new]** `DISCARD_AS_COST` and discard/cycle event bus.
- **[partial]** `DRAW` — needs empty-library loss and per-draw events.

---

## 965. Ecological Appreciation

- **scryfall_id:** `115f3d72-1aaf-4237-91b9-389256e5e5c8`
- **Cost / CMC:** `{X}{2}{G}` / 3 (X is treated as 0 for mana value)
- **Type line:** Sorcery
- **Colors / identity:** green / `G`
- **Keywords (catalog):** none
- **Oracle text:**

> Search your library and graveyard for up to four creature cards with different names that each have mana value X or less and reveal them. An opponent chooses two of those cards. Shuffle the chosen cards into your library and put the rest onto the battlefield. Exile Ecological Appreciation.

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Cast only during the controller's main phase, on their
   turn, with an empty stack (unless an effect grants flash). It uses the stack and can
   be countered.
2. **Variable X (CR 601.2b, 107.3).**
   - X is chosen as part of casting, may be **0**, and is locked when the spell is put
     on the stack. The total cost paid is `{X}+{2}+{G}` = X+3 mana.
   - The spell's **mana value is 3** in all zones and on the stack (X is 0 for mana
     value), even though more mana may have been paid. This matters for effects that
     care about mana value.
   - X cannot be chosen larger than the player can pay.
3. **Search two zones: "Search your library and graveyard for up to four creature
   cards with different names that each have mana value X or less and reveal them."**
   - This searches the controller's **library and graveyard** (both zones), not an
     opponent's.
   - The controller may find **zero to four** cards (0..4) — "up to four" includes
     zero and fewer than four.
   - Each found card must be a **creature card** (card type Creature) with **mana value
     ≤ X**. Cards with `{X}` in their cost have mana value 0. It is not restricted to
     the library: a card in the graveyard qualifies.
   - All found cards must have **different names**. Two printings with the same name
     count as the same name and cannot both be chosen. "Different names" is over the
     chosen set, not over every card in the zones.
   - A hidden-zone search for a stated quality may **fail to find** even if legal cards
     exist (CR 701.23b). The player is not forced to find creatures.
   - The found cards are **revealed** to all players.
   - The spell has **no targets**. The search does not target; hexproof/shroud/protection
     and "can't be targeted" are irrelevant. The spell never fizzles for lack of targets.
4. **"An opponent chooses two of those cards."**
   - If at least two cards were found, the opponent chooses exactly two of the revealed
     cards.
   - If exactly one card was found, the opponent chooses that one (they choose as many
     as the choice allows).
   - If zero cards were found, there is no choice and nothing else happens.
   - In a multiplayer game, "an opponent" is a single opponent — the spell's controller
     chooses which opponent makes the choice (the ability does not say "each opponent"
     or "target opponent").
   - The opponent's choice is a choice, not a target, and is made **on resolution**.
5. **"Shuffle the chosen cards into your library and put the rest onto the battlefield."**
   - The (up to two) chosen cards move from wherever they were (library or graveyard)
     into the controller's library, then the library is shuffled.
   - The remaining found cards (0..2) are put onto the battlefield **under the spell's
     controller's control**. They are not cast: no mana is paid, they are not spells,
     and they enter with summoning sickness (creatures) and their ETBs trigger.
   - If no cards were found, nothing is shuffled by this instruction and nothing enters.
   - Because the chosen-cards shuffle is the card's only shuffle instruction, a
     zero-found search produces no shuffle from this effect; the engine must follow the
     official ruling rather than inventing a shuffle.
   - Cards put onto the battlefield this way are new objects; cards shuffled into the
     library are hidden in the library.
6. **"Exile Ecological Appreciation."**
   - The resolving spell exiles itself instead of going to the graveyard. If it is
     countered, it goes to its owner's graveyard (the self-exile does not happen).
   - The self-exile is part of resolution, not a trigger.
7. **No other choices.** No additional costs, no flashback.

### Human and bot requirements

- **H.** Prompt for X and charge X+3. Open a combined library/graveyard search UI,
  enforcing: creature cards only, mana value ≤ X, distinct names, up to four. Reveal the
  finds. Let the chosen opponent pick two (or the single find). Shuffle the chosen into
  the library and put the rest onto the battlefield via the ETB pipeline. Exile the
  spell. If zero are found, complete with no shuffle/no battlefield changes.
- **B.** Choose X from available mana with a plan, then run the same shared search and
  opponent-choice resolver. As the opponent, pick the two most threatening cards to
  deny (shuffle them away). The bot must not use a different, one-sided search and must
  not skip the opponent-choice step.
- **Current implementation note (misfire).** `parseCardEffects` matches only
  `search your library for`; the actual text is "Search your library and graveyard
  for", so the tutor is not recognized at all. No effect is applied and the spell is not
  exiled; it is simply put into the graveyard. `getTargetingSpec` finds no target.

### Edge cases

- X=0: only creature cards with mana value 0 are legal.
- Finding one card: the opponent chooses it, it is shuffled in, and zero creatures enter.
  Finding two: both are shuffled in, zero enter. To put anything onto the battlefield
  the controller must find at least three.
- Finding four: opponent denies two, the other two enter.
- Same name twice: illegal; the search must reject the second copy.
- A found card was in the graveyard: it is revealed and either shuffled into the library
  (if chosen) or put onto the battlefield (if not chosen) from the graveyard.
- Zero found: no opponent choice, no shuffle, no battlefield changes.
- The library may be searched and failed; the player may choose fewer than four even
  if more legal cards exist.
- Opponent choice in multiplayer: the spell's controller selects which opponent chooses.
- The spell is countered before resolution: no search, no exile, goes to graveyard.
- A card with `{X}` in its mana cost found with X=2: its mana value is 0, so it is legal
  for any X.
- The entered creatures' ETB triggers go on the stack after the spell resolves.
- If an entered creature is legendary and another same-name legendary is controlled,
  the legend rule applies as a state-based action.
- The spell exiles itself even if it found nothing.

### Shared primitives needed

- **[partial]** `VARIABLE_X` — `hasX` exists but X is never chosen or spent.
- **[new]** `SEARCH_TWO_ZONES` — a single search over library **and** graveyard.
- **[new]** `CARD_FILTER_MANA_VALUE` + `DISTINCT_NAMES_CONSTRAINT` — enumerate and
  validate candidate sets.
- **[new]** `REVEAL_SET` and `OPPONENT_CHOICE` (choose N of a revealed set on
  resolution; multiplayer chooser selection).
- **[new]** `SHUFFLE_INTO_LIBRARY` and `PUT_ONTO_BATTLEFIELD` (not cast).
- **[new]** `EXILE_SELF_ON_RESOLVE`.
- **[partial]** `ENTER_BATTLEFIELD_PIPELINE` for the put-onto-battlefield path.
- **[new]** `MULTIPLAYER_OPPONENTS` choice plumbing.

---

## 966. Warbringer

- **scryfall_id:** `ed4951ef-2519-4511-b952-c835cd81def7`
- **Cost / CMC:** `{3}{R}` / 4
- **Type line:** Creature — Orc Berserker
- **Colors / identity:** red / `R`
- **Power / toughness:** 3 / 3
- **Keywords (catalog):** Dash
- **Oracle text:**

> Dash costs you pay cost {2} less (as long as this creature is on the battlefield).
> Dash {2}{R} (You may cast this spell for its dash cost. If you do, it gains haste, and it's returned from the battlefield to its owner's hand at the beginning of the next end step.)

### Abilities, triggers, statics and choices

1. **Static cost-reduction ability: "Dash costs you pay cost {2} less (as long as this
   creature is on the battlefield)."**
   - While Warbringer is on the battlefield, every **dash alternative cost** its
     controller pays is reduced by `{2}`.
   - Only the **generic** part of the dash cost is reduced; colored pips are unaffected,
     and the generic floor is `{0}`. `{2}{R}` becomes `{R}`; a dash cost with less than
     `{2}` generic loses only the generic it has.
   - Multiple Warbringers stack (-2 each).
   - The reduction does **not** apply to the printed mana cost when a dash creature is
     cast normally, only to the dash alternative cost.
   - Warbringer's own static ability is not active while Warbringer is in hand, so it
     does not reduce its own dash cost. A second Warbringer already on the battlefield
     does reduce the first one's dash cost.
   - This is a cost modifier, not a mana ability; it is applied during the total-cost
     computation.
2. **Dash {2}{R} (CR 702.108).**
   - Dash is a **static ability that functions while the card is in its owner's hand**
     (or wherever the player could cast it). It grants an **alternative cost**.
   - The controller chooses, as part of casting, to pay either the printed mana cost
     `{3}{R}` or the dash cost `{2}{R}` (reduced by any active dash reduction). The
     choice is locked on announcement.
   - If cast for the dash cost:
     - The spell is still the same spell; its **mana value is the printed mana value
       (4)**, not what was paid.
     - It resolves normally and enters the battlefield.
     - The permanent **gains haste** (so it can attack and use `{T}` abilities the turn
       it enters; summoning sickness is irrelevant).
     - A **delayed triggered ability** is created that returns the permanent to its
       **owner's hand** at the beginning of the **next end step** (the same timing as
       Eerie Interlude). If it is no longer on the battlefield at that time, the
       trigger does nothing. If control changed, it still returns to its owner's hand.
     - If the permanent left and returned (new object), it is not the object the
       delayed trigger refers to and is not returned.
   - Dash does not grant flash: dash is used at the normal timing for the card type
     (sorcery speed for a creature, unless another ability grants flash).
   - If the dash spell is countered, no permanent enters and no delayed return is
     created.
   - Cast normally: no haste, no return.
3. **No other choices** beyond the dash alternative-cost choice.

### Human and bot requirements

- **H.** When casting a card with dash, offer "cast normally" vs "dash" and show the
  reduced dash cost (applying each active Warbringer). If dashed, grant haste and
  schedule a visible return-to-owner's-hand at the next end step. The delayed return
  must use the owner, not the controller.
- **B.** Use the same alternative-cost and cost-reduction pipeline. The bot should
  decide between normal and dash (dash to attack immediately or reuse an ETB, accepting
  the bounce), pay the reduced cost, and honor the return trigger.
- **Current implementation note.** `parseCardEffects` matches nothing (the reminder's
  "returned from the battlefield" does not match the bounce regex), so Warbringer is a
  vanilla 3/3. Dash, the alternative cost, the haste grant, the return trigger and the
  static reduction are all absent. `parseManaCostDetailed` only knows the printed cost.

### Edge cases

- Warbringer in hand: its dash cost is `{2}{R}` (not reduced), because its own static
  is inactive.
- Another Warbringer on the battlefield: dash cost `{2}{R}` becomes `{R}`.
- Two other Warbringers: `{2}{R}` becomes `{R}`; a dash cost with `{4}` generic would
  become `{0}` for the generic (floor), keeping colored pips.
- The reduction applies only to dash costs, not to normal costs or to other alternative
  costs.
- Dash-cast Warbringer and attack the same turn (haste); it returns to hand at the end
  step.
- Dash-cast creature is destroyed before the end step: the return trigger does nothing.
- Dash-cast creature is blinked and returns: the delayed trigger refers to the old
  object and does not return the new one.
- Dash-cast creature is stolen: it still returns to its owner's hand.
- The spell's mana value remains the printed value for counterspells and other
  mana-value checks.
- Dash is not flash; casting it on an opponent's turn requires another permission.
- If the return trigger is stifled/countered, the creature stays on the battlefield.

### Shared primitives needed

- **[new]** `DASH_ALT_COST` — alternative cost with a cast-time choice and printed
  mana value preserved.
- **[new]** `COST_MODIFIER_PIPELINE` — ordered total-cost computation with reductions
  (generic only, floor 0), applying a static reduction only to dash costs.
- **[new]** `COST_REDUCTION_STATIC_DASH` — "dash costs you pay cost {2} less" from each
  Warbringer.
- **[new]** `HASTE_GRANT` (as part of dashing; persistent while on the battlefield).
- **[new]** `DELAYED_TRIGGER_NEXT_END_STEP` — return to owner's hand.
- **[new]** `OWNER_VS_CONTROLLER`.
- **[partial]** `SUMMONING_SICKNESS` — haste must suppress it for dash.
- **[new]** `TRIGGER_STACK` for the delayed return.

---

## 967. Mirkwood Bats

- **scryfall_id:** `15f035df-784a-4dc8-b7f5-77139a4e6e99`
- **Cost / CMC:** `{3}{B}` / 4
- **Type line:** Creature — Bat
- **Colors / identity:** black / `B`
- **Power / toughness:** 2 / 3
- **Keywords (catalog):** Flying
- **Oracle text:**

> Flying
> Whenever you create or sacrifice a token, each opponent loses 1 life.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Evasion and blocking through the shared combat resolver.
2. **Triggered ability: "Whenever you create or sacrifice a token, each opponent loses
   1 life."**
   - It has two event conditions: **you create a token** and **you sacrifice a token**.
     Either event triggers the ability for its controller ("you" = controller of
     Mirkwood Bats at the time of the event).
   - **Per-token triggers.** The wording is "a token" (singular), not "one or more
     tokens". If an effect creates multiple tokens simultaneously, the ability triggers
     **once for each token created**. If multiple tokens are sacrificed simultaneously,
     it triggers **once for each token sacrificed**. Each trigger independently causes
     "each opponent loses 1 life".
   - The trigger fires only if Mirkwood Bats is on the battlefield when the token
     creation/sacrifice event happens. Tokens created before it entered don't trigger.
   - The trigger uses the stack and can be responded to. It does not need Mirkwood Bats
     to remain on the battlefield to resolve.
   - "Create a token" covers every token creation: creature tokens, Treasure, Clue,
     Food, copies, tokens created by replacement effects. The player who creates the
     token is the player instructed to create it; if an effect makes an opponent create
     a token, that opponent's Mirkwood Bats (not yours) triggers.
   - "Sacrifice a token" covers sacrificing a token as a cost or as an effect, for any
     reason. It does **not** cover a token being put into the graveyard by the legend
     rule (that is not a sacrifice), nor a token that merely ceases to exist. A token
     that is both created and then sacrificed triggers twice (once per event).
   - "Each opponent loses 1 life": non-damage life loss, one event per trigger, applied
     to every opponent (in two-player, the single opponent). It is affected by "can't
     lose life". It is not damage, so damage prevention, deathtouch, lifelink and infect
     are irrelevant.
   - If the controller has several Mirkwood Bats, each triggers separately for each
     token event.
3. **No other abilities.** No costs, modes or choices.

### Human and bot requirements

- **H.** Emit a token-created event and a token-sacrificed event from the shared token
  engine, once per token (not once per batch). For each event, if the controller has one
  or more Mirkwood Bats on the battlefield, put one trigger per Bat on the stack; on
  resolution each opponent loses 1 life. Flying must be enforced.
- **B.** The bot must use the same token engine and trigger resolver; when the bot
  creates or sacrifices tokens, its own Mirkwood Bats triggers. It must not treat the
  ability as a static drain or as an ETB.
- **Current implementation note (misfire).** `parseCardEffects` matches "loses 1 life"
  and returns `lose_life 1`. `castSpell` applies it as an inline ETB, and
  `applyEffectsBatch`'s `lose_life` subtracts from the **caster's** life, so casting
  Mirkwood Bats makes the caster lose 1 life immediately. The token create/sacrifice
  trigger does not exist.

### Edge cases

- Creating three tokens at once: three triggers, each opponent loses 3 total.
- Sacrificing two Treasures at once for mana (two separate activations): one trigger per
  sacrifice; if a single effect sacrifices two tokens simultaneously, two triggers.
- A token created and immediately sacrificed: two triggers (create + sacrifice) for a
  total of 2 life per opponent.
- A token put into the graveyard by the legend rule: no sacrifice trigger.
- A token that ceases to exist (leaves the battlefield): no sacrifice trigger.
- Mirkwood Bats enters after a token was created: no trigger for the past event.
- Mirkwood Bats dies in response to its own trigger: the trigger still resolves.
- An opponent creates a token: your Mirkwood Bats does not trigger; theirs does.
- "Can't lose life" on an opponent: that opponent loses nothing from the trigger.
- Multiple Bats: N triggers per token event, N life per opponent.
- Life loss (not damage) does not interact with damage prevention or lifelink.

### Shared primitives needed

- **[partial]** `KEYWORD_FLYING`.
- **[new]** `TRIGGER_TOKEN_CREATED` — one event per token created, with creator.
- **[new]** `TRIGGER_TOKEN_SACRIFICED` — one event per token sacrificed, with
  sacrificer.
- **[new]** `TRIGGER_ENGINE` / `TRIGGER_STACK` — per-event, per-source triggers.
- **[new]** `OPPONENTS_LOSE_LIFE` — non-damage life loss to each opponent, with "can't
  lose life".
- **[partial]** token engine — currently `buildTokenCard` only invents Spirit/Treasure
  and has no create/sacrifice events.
- **[new]** `MULTIPLAYER_OPPONENTS` — each opponent loses 1.

---

## 968. Beluna Grandsquall // Seek Thrills

- **scryfall_id:** `3f5acc0d-33a6-476f-95ca-a1ad788334dd`
- **Cost / CMC:** `{G}{U}{R}` (front, CMC 3) // `{2}{G}{U}{R}` (Adventure)
- **Type line:** Legendary Creature — Giant Noble // Instant — Adventure
- **Colors / identity:** green, red, blue / `GUR`
- **Power / toughness:** 4 / 4 (front face)
- **Keywords (catalog):** Trample, Mill
- **Oracle text (verbatim, merged with the catalog `—` face separator):**

> Trample
> Permanent spells you cast that have an Adventure cost {1} less to cast.
> —
> Mill seven cards. Then put all cards that have an Adventure from among the milled cards into your hand.

### Abilities, triggers, statics and choices

1. **Adventure card model (CR 715).** The card has two parts: the **main part** (the
   creature Beluna Grandsquall) and the **Adventure part** (the instant Seek Thrills).
   The card can be cast as either:
   - the **creature** for `{G}{U}{R}`, entering the battlefield normally; or
   - the **Adventure instant** for `{2}{G}{U}{R}`, which is an instant spell.
   - The card's characteristics in non-stack zones are the creature's. On the stack as
     the Adventure it uses the Adventure's type (`Instant — Adventure`), cost and mana
     value. A face-aware model is mandatory; the catalog row merges the faces and only
     supplies front-face P/T/colors.
2. **Trample (front face, CR 702.19).** A static combat keyword: excess combat damage
   beyond lethal to all blockers can be assigned to the defending player/planeswalker/
   battle. Trample does not work while the creature is blocked but all blockers are
   removed? It works normally with the damage-assignment rules.
3. **Static cost reduction: "Permanent spells you cast that have an Adventure cost {1}
   less to cast."**
   - While Beluna is on the battlefield, each **permanent spell** its controller casts
     that **has an Adventure** costs `{1}` less.
   - The permanent spell that has an Adventure is the **creature/main part** of an
     Adventure card (front face is a permanent). The Adventure instant/sorcery part is
     not a permanent spell and does not get the reduction.
   - Only the **generic** part is reduced, floor `{0}`; colored pips are unaffected.
     Multiple Belunas stack (-1 each).
   - The reduction applies whether the creature part is cast from hand or from exile
     after resolving the Adventure (provided Beluna is still on the battlefield).
   - Beluna's own ability is not active while Beluna is in hand/exile; it does not
     reduce its own creature cost. A second Beluna on the battlefield does.
4. **Adventure resolution rules.**
   - If the Adventure (Seek Thrills) is cast and resolves, the spell's effect happens,
     then the card is **exiled** instead of being put into its owner's graveyard. The
     owner may **cast the creature part from exile** later, at a time they could cast
     that creature (sorcery speed), paying its cost.
   - The cast-from-exile permission belongs to the owner and lasts while the card
     remains exiled. If the card leaves exile for any other reason, the permission
     ends. If the Adventure spell is **countered**, it goes to the graveyard and there
     is no cast-from-exile permission.
   - Casting the creature part from exile is a normal creature spell; when it resolves
     it enters the battlefield. If that permanent later leaves the battlefield, it goes
     to the graveyard (the Adventure permission is spent/irrelevant).
5. **Seek Thrills effect: "Mill seven cards. Then put all cards that have an Adventure
   from among the milled cards into your hand."**
   - **Mill 7:** put the top seven cards of the controller's library into their
     graveyard. If fewer than seven remain, mill all. Milling does not cause a loss for
     an empty library.
   - **Then** look at the cards milled this way; every one of them that **has an
     Adventure** is put into the controller's hand. The rest stay in the graveyard.
   - "Cards that have an Adventure" means Adventure cards (e.g., other Beluna copies or
     any Adventure card), identified by card characteristics, not by name.
   - Because this is a separate instruction after milling, the cards were milled (they
     are in the graveyard) before moving to hand; mill/graveyard events occur in that
     order, then the move to hand. The engine must identify the milled set exactly.
   - If no milled card has an Adventure, nothing moves to hand.
   - The Adventure spell then exiles itself (it is on the stack, not one of the milled
     cards).
6. **No other choices** beyond which part to cast and the normal mode choices.

### Human and bot requirements

- **H.** Model the card as two castable faces with a shared identity: cast the creature
  for `{G}{U}{R}` or the Adventure for `{2}{G}{U}{R}` at instant timing. On Adventure
  resolution, mill 7, put the Adventure cards among the milled cards into hand, then
  exile the card with a "may cast the creature from exile" marker. Apply the static -1
  to permanent Adventure spells while Beluna is on the battlefield. Enforce trample in
  combat.
- **B.** Use the same adventure model, cost pipeline and mill resolver. Decide between
  the creature body and the Adventure based on board/needs; use the exile-and-recast
  permission. The bot must see the same -1 reduction and the same milled-card
  filtering.
- **Current implementation note (misfire).** `parseCardEffects` matches nothing here
  (no "draw"/"life"/"destroy" phrasing), so the card does nothing beyond being cast as
  a front-face creature. `parseManaCostDetailed` splits on `//` and sees only
  `{G}{U}{R}`, so the Adventure cost is invisible. `isPermanentCard`/`isInstantSpeed`
  use the front face, so the Adventure cannot be cast at all. Mill, the Adventure
  filter, the exile-and-recast permission, the -1 reduction and trample enforcement are
  absent.

### Edge cases

- Cast the Adventure with the creature part already in the graveyard? No: the card is
  in hand/exile; casting the Adventure from hand is normal. After resolution it is
  exiled (not graveyard).
- Adventure countered: card goes to graveyard, no cast-from-exile.
- Adventure resolves with fewer than seven cards: mill all; move Adventure cards to
  hand.
- A milled Adventure card (another copy) goes to hand even though it was just milled.
- The Adventure's own card is on the stack and is not among the milled cards.
- Cast the creature part from exile: it is a normal creature spell; Beluna's own static
  is inactive (she is in exile), but another Beluna on the battlefield gives -1.
- The creature part cast from exile, then countered: goes to graveyard, permission used.
- The permanent leaves the battlefield: normal graveyard, no second Adventure.
- Trample against multiple blockers: assign at least lethal to each blocker in order,
  then excess to the player/planeswalker/battle.
- Trample with 0 power: no damage to trample over.
- The static reduction applies to other Adventure creatures' main parts, including when
  cast from exile.
- The mana value of the Adventure on the stack is the Adventure's; the card's mana
  value elsewhere is the creature's. Face-aware mana value required.
- A copy of the Adventure spell (if copied) resolves as a copy of the Adventure and is
  exiled? Copies cease to exist, not exiled; the original's permission is unaffected.

### Shared primitives needed

- **[new]** `ADVENTURE_CARD_MODEL` — two faces, per-face type/cost/mana value,
  cast-either, front-face P/T/colors.
- **[new]** `ADVENTURE_CAST_FROM_EXILE` — exile on Adventure resolution plus an owner
  permission to cast the creature part; track the specific exiled card.
- **[new]** `COST_REDUCTION_ADVENTURE_PERMANENT` — static -1 to permanent spells that
  have an Adventure.
- **[new]** `MILL` — top N to graveyard, no loss on empty library.
- **[new]** `GRAVEYARD_TO_HAND_FILTER` — identify Adventure cards among a specific
  milled set.
- **[partial]** `KEYWORD_TRAMPLE` — detected, not enforced; needs combat damage
  assignment.
- **[new]** `CONTINUOUS_LAYERS` (cost modifiers and P/T) and `COST_MODIFIER_PIPELINE`.
- **[new]** `KEYWORD_FLASH`/instant timing for the Adventure face.
- **[new]** `FACE_AWARE_MANA_VALUE` for counterspells/effects.

---

## 969. Rubblehulk

- **scryfall_id:** `e3bfd66f-8269-4765-87f3-38fcc25435be`
- **Cost / CMC:** `{4}{R}{G}` / 6
- **Type line:** Creature — Elemental
- **Colors / identity:** green, red / `GR`
- **Power / toughness:** `*` / `*` (characteristic-defining)
- **Keywords (catalog):** Bloodrush
- **Oracle text:**

> Rubblehulk's power and toughness are each equal to the number of lands you control.
> Bloodrush — {1}{R}{G}, Discard this card: Target attacking creature gets +X/+X until end of turn, where X is the number of lands you control.

### Abilities, triggers, statics and choices

1. **Characteristic-defining ability (CDA) for P/T (CR 604.3, 613.4a).**
   - "Power and toughness are each equal to the number of lands you control." This is a
     CDA applied continuously in **layer 7a**: the base P/T is recomputed at all times
     from the number of lands on the battlefield under Rubblehulk's controller.
   - It is not a counter and not a temporary modifier. It updates immediately as lands
     enter or leave the battlefield or as control of lands changes.
   - "You" = Rubblehulk's controller. The count is all lands that player controls,
     including nonbasic lands and land tokens.
   - Because the printed P/T is `*`, `getEffectiveCreaturePower` currently parses it as
     0 and the creature is a 0/0 with no lands; the correct value is the land count.
   - With zero lands it is a 0/0 and dies by state-based action (toughness 0). With N
     lands it is an N/N.
   - Later layers still apply after the CDA: for example, a -2/-2 effect or +1/+1
     counters modify the effective P/T (7c/7d), so the effective value is
     `lands + modifiers`.
2. **Bloodrush (CR 702.65), an activated ability that functions from hand.**
   - "Bloodrush — `{1}{R}{G}`, Discard this card: Target attacking creature gets +X/+X
     until end of turn, where X is the number of lands you control."
   - It functions only while Rubblehulk is in its **owner's hand**, and only the owner
     can activate it (the cost discards the card from that hand).
   - It is an **activated ability** with a mana cost `{1}{R}{G}` and the additional cost
     **discard this card**. Both are paid at activation.
   - Timing: it can be activated any time its controller could cast an instant, but its
     target must be an **attacking creature**. In practice it is used during combat
     after attackers are declared (declare blockers step or later, before combat damage
     is dealt). It uses the stack and can be responded to.
   - Target: any **attacking creature**, controlled by any player (typically the
     activator's own). It must be an attacking creature both when targeted and when the
     ability resolves.
   - X = the number of lands the **activator** controls at resolution. If that changes
     between activation and resolution, use the value at resolution (the count is read
     when the effect is created/resolves).
   - The target gets **+X/+X until end of turn** (layer 7c continuous effect, not a
     counter). It expires in cleanup.
   - The discard is a **cost**: it happens immediately, can't be responded to, and is
     not undone if the target becomes illegal or the ability is countered. If the target
     is illegal on resolution, the ability does nothing but the card is still discarded.
   - Discarding for bloodrush triggers discard/"whenever you discard" abilities.
3. **No other abilities.** No ETB, no other activated abilities.

### Human and bot requirements

- **H.** Compute Rubblehulk's P/T continuously from the controller's land count (layer
  7a) and run SBA so a zero-land Rubblehulk dies. Offer bloodrush from hand at instant
  timing during combat, paying `{1}{R}{G}` plus discarding the card, targeting an
  attacking creature; grant +X/+X until end of turn with X = activator's land count.
- **B.** Use the same CDA and bloodrush resolvers. The bot should weigh using Rubblehulk
  as a body (N/N) vs. discarding it to pump an attacker, and compute X from its own land
  count. It must not keep a `*` as 0/0 or use the printed `*` as a number.
- **Current implementation note (misfire).** `getEffectiveCreaturePower` parses `*` as 0,
  so the card is treated as a 0/0 (and there is no SBA pass to kill it). Bloodrush is
  not parsed at all; the card is a vanilla creature.

### Edge cases

- Zero lands: 0/0, dies by SBA immediately after entering (no counters).
- Land count changes after it enters: P/T changes immediately (e.g., +1/+1 per land).
- A -2/-2 effect plus 3 lands: effective 1/1.
- +1/+1 counters add on top of the land-count base.
- Bloodrush with zero lands: +0/+0, still costs `{1}{R}{G}` and discards the card.
- Bloodrush target leaves combat / stops being attacking: ability does nothing; card
  still discarded.
- Bloodrush target becomes illegal (e.g., destroyed): card still discarded; no pump.
- Bloodrush is activated with the card in hand but it is not the owner's hand (e.g.,
  stolen from library? cards in hand are owned by that player normally): only the owner
  may discard it as a cost.
- Bloodrush during the declare blockers step: legal; the pump resolves before combat
  damage if players allow it.
- Bloodrush on an opponent's attacking creature: legal (it says "target attacking
  creature", not "you control").
- The pump is not a counter and expires at end of turn.
- If Rubblehulk is cast normally and then dies, no bloodrush interaction.
- Multiple Rubblehulks: each is a separate card; only one can be bloodrushed at a time
  per copy in hand.

### Shared primitives needed

- **[new]** `PT_CHARACTERISTIC_DEFINING` — P/T from a live count (lands controlled) in
  layer 7a, both seats.
- **[partial]** `EFFECTIVE_PT` — currently integer + scalar counters; needs CDA + layers.
- **[new]** `LAND_COUNT` query per player.
- **[new]** `BLOODRUSH_ACTIVATED` — activated ability from hand, discard-self cost,
  combat-only target "attacking creature", instant timing.
- **[new]** `DISCARD_AS_COST` and discard event bus.
- **[new]** `TARGET_ATTACKING_CREATURE`.
- **[new]** `KEYWORD_GRANT_EOT` (+X/+X pump, layer 7c, expires in cleanup).
- **[new]** `SBA_ENGINE` (0 toughness).
- **[partial]** `SUMMONING_SICKNESS` — normal creature entry.

---

## 970. No Witnesses

- **scryfall_id:** `f98db67a-c39c-45a8-ae21-85133be46ed5`
- **Cost / CMC:** `{2}{W}{W}` / 4
- **Type line:** Sorcery
- **Colors / identity:** white / `W`
- **Keywords (catalog):** Investigate
- **Oracle text:**

> Each player who controls the most creatures investigates. Then destroy all creatures. (To investigate, create a Clue token. It's an artifact with "{2}, Sacrifice this token: Draw a card.")

### Abilities, triggers, statics and choices

1. **Sorcery timing (CR 307.1).** Cast only in the controller's main phase, on their
   turn, with an empty stack (unless flash is granted). Uses the stack, can be countered.
2. **"Each player who controls the most creatures investigates."**
   - On resolution, compute each player's creature count (creatures on the battlefield,
     all players). Determine the maximum. **Every player whose count equals the maximum**
     investigates. Ties mean multiple players investigate.
   - "Creature" is the current battlefield type, not the printed card type. A permanent
     that is currently a creature counts; a noncreature artifact/enchantment does not.
     Count tokens and non-token creatures alike.
   - **Zero-creature edge case:** if no creatures are on the battlefield, every player
     controls zero creatures. Under the literal "greatest count" comparison every player
     ties for the most (0) and would investigate; a reading requiring one or more
     creatures would mean nobody investigates. This must be resolved against the
     official No Witnesses ruling and tested explicitly (do not guess).
   - **Investigate (CR 701.36):** the investigating player creates one **Clue** artifact
     token. Multiple investigates create multiple Clues. A Clue is a colorless artifact
     token with the ability "`{2}`, Sacrifice this token: Draw a card." (this is a token
     permanent with an activated ability, not a spell).
   - Investigating triggers token-creation events (e.g., Mirkwood Bats) and its Clue's
     ability is a normal activated ability: `{2}` generic, sacrifice the Clue as a cost,
     draw a card; it uses the stack, is not a mana ability, and can be activated by the
     Clue's controller any time they have priority.
   - The instruction is per player, not per creature: each qualifying player investigates
     once.
3. **"Then destroy all creatures."**
   - After the investigate instruction, destroy **all creatures** on all battlefields
     simultaneously. It is a **mass destroy**, not a targeted destroy; it does not target
     and cannot be fizzled by losing targets.
   - Indestructible creatures are not destroyed. Regeneration shields (if modelled) can
     replace the destruction. A creature that is also an artifact/enchantment is still
     destroyed (it is a creature).
   - The Clue tokens created by the investigate instruction are **artifacts, not
     creatures**, so they survive the mass destroy. (If a continuous effect makes
     artifact tokens creatures, the Clue is a creature at that moment and is destroyed;
     layers matter.)
   - Destruction causes "dies" events for each destroyed creature (and any dies
     triggers). It is simultaneous: all creatures are destroyed at once, then SBAs run.
   - Creatures put onto the battlefield after this resolves are unaffected.
4. **No other choices.** No modes, no X, no targets, no additional costs.

### Human and bot requirements

- **H.** On resolution, count creatures for every player, find the maximum, and have
  each player at the maximum create one Clue token with the correct ability. Then
  simultaneously destroy all creatures with indestructible/regeneration handling and
  death triggers. Show the Clue tokens on the battlefield with their activatable
  ability.
- **B.** Use the same max-count query, investigate resolver and mass-destroy resolver.
  The bot must create Clues for itself (and watch the human's Clues), then destroy all
  creatures including its own. It must not treat the card as a targeted destroy or as a
  one-sided wipe.
- **Current implementation note (misfire).** `parseCardEffects` tags "destroy all
  creatures" as `destroy_or_exile_target` (destroy) but `getTargetingSpec` returns null
  for a sorcery with no "destroy target" wording, so on resolution the effect is skipped
  and only a log is produced. "Investigates" is not parsed; no Clue is created. The
  spell currently does nothing.

### Edge cases

- One player has the most creatures: only that player investigates.
- Two or more tie for the most: each tied player investigates.
- No creatures at all: resolve the official ruling for the max-0 case (see above);
  either all players investigate or none. The mass destroy then does nothing.
- A player controls the most creatures but all are tokens: still the most; they
  investigate.
- Investigate happens before the destroy, but Clues are artifacts and survive unless
  another effect makes them creatures.
- A creature with indestructible survives the destroy.
- A creature with a regeneration shield is regenerated (if the engine models
  regeneration).
- A creature that is also a Clue? A Clue is not a creature by default.
- The spell has no targets, so it always resolves (unless countered) even with no
  creatures.
- Destroying all creatures is simultaneous; dies triggers see the whole board leaving.
- A creature's death trigger that creates a token resolves after the mass destroy; the
  new token is not destroyed.
- If the spell is copied, the copy also investigates based on the board at its
  resolution and destroys all creatures again.
- "Can't lose life"/damage prevention are irrelevant (this is not damage).
- If a player controlling the most creatures is also the caster, they investigate too.

### Shared primitives needed

- **[new]** `MOST_CREATURES_QUERY` — per-player creature counts, maximum, and ties
  across all players.
- **[new]** `INVESTIGATE` — create one Clue token per investigate.
- **[partial]** `TOKEN_CREATE_TYPED` — must create a Clue with the correct artifact
  type, no P/T, and the `{2}, Sacrifice: draw` activated ability (current token builder
  hardcodes Spirit/Treasure).
- **[new]** `TOKEN_ACTIVATED_ABILITY` — the Clue's `{2}, Sacrifice this token: Draw a
  card` activation.
- **[new]** `MASS_DESTROY` — destroy all creatures simultaneously, no targeting.
- **[new]** `DESTROY_INDESTRUCTIBLE_REGENERATION` — indestructible and regeneration
  interaction.
- **[new]** `SBA_ENGINE` and `TRIGGER_DIES` for the deaths.
- **[new]** `MULTIPLAYER_OPPONENTS`.
- **[partial]** `DRAW` for the Clue's activated ability.

---

## Slice summary

None of the ten can be promoted to `verified` today. The slice needs these families of
missing primitives, shared by **H** and **B**:

1. **A real trigger engine and stack.** Exalted, Nefarox's attack-alone sacrifice,
   Fangkeeper's modal ETB, Shefet's mass shrink, Mirkwood's token triggers, No
   Witnesses' investigate step and every dies trigger currently have nowhere to live.
   `trigger-stack.ts` must be wired into both seats with APNAP ordering, per-event
   triggers and resolution-time legality.
2. **A layers/continuous-effect engine with durations.** Exalted and bloodrush pumps,
   Shefet's -2/-2, Rubblehulk's land-count CDA, Beluna's -1 cost modifier and the
   temporary keyword grants all need CR 613 layers plus cleanup expiry. The current
   `base + counters` P/T model cannot represent `*`, `-2/-2`, or "until end of turn".
3. **Typed counters and token identity.** The single scalar `counters` is reused for
   +1/+1 and loyalty; Clues, Treasures and arbitrary token copies are hardcoded. Mirkwood,
   No Witnesses, Shefet's SBA deaths and Fangkeeper need distinct token abilities and
   per-token events.
4. **Alternative and modified costs.** Dash (Warbringer), the Adventure half (Beluna),
   Cycling (Shefet), Bloodrush (Rubblehulk), Exile-multi (Eerie Interlude) and search/
   exile-self (Ecological Appreciation) all need a shared cost pipeline: alternative
   costs, additional costs, static reductions restricted to a cost class, and
   choose-X-at-cast. `parseManaCostDetailed` only parses the printed front-face cost.
5. **Zone-flow, owner/controller and delayed triggers.** Eerie Interlude's exile-and-
   return, Warbringer's dash return, Beluna's Adventure exile-and-recast, and
   Ecological Appreciation's two-zone search + shuffle need owner-vs-controller
   tracking, linked sets, delayed "next end step" triggers and face-aware card objects.
6. **Face-aware card model.** Beluna's merged catalog row cannot supply the Adventure
   half's type, cost or mana value. `parseManaCostDetailed`, `isPermanentCard` and
   `isInstantSpeed` all split on `//` and take the front face, which makes the Adventure
   uncastable and hides its cost.

Flying, trample, flash, haste and indestructible must be enforced by shared
combat/damage/SBA resolvers rather than text heuristics, and the bot must call the same
resolvers as the human seat for every card above. No card in this slice may be promoted
on the strength of `parseCardEffects` alone: for Fangkeeper, Shefet and Mirkwood it
produces actively wrong effects today.

---

## Verification

- Rows were read with `sed -n '962,971p' database/card-rules/coverage.csv` (data rows
  961–970; header excluded), confirming exactly the ten names/scryfall_ids in the table
  above with no neighbours.
- Each scryfall_id was resolved in `storage/app/database.sqlite` via a read-only
  `node:sqlite` script; all ten resolved to exactly one `cards` row.
- Oracle text, type lines, costs, CMC, colors, P/T and keywords quoted above are copied
  verbatim from those catalog rows (Beluna's merged `—` face separator preserved).
- This file is audit-only. No application code, ledger row, parser or test was changed.

