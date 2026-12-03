# Batch 8, slice 3 — rules audit (data rows 721–730)

Read-only audit. No application code, ledger row, parser, test or migration was changed.
Each section records what 100% rules support requires for the human tabletop seat and for
the bot seat. An audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 721–730 excluding the
  header (batch 8, slice 3). Those rows are file lines 722–731.
- **Row-numbering note:** the ten printings in this slice are **not** the rows whose
  `cards.id` equals 721–730. The catalog has two extra inserts before this slice, so these
  ten rows map to catalog `cards.id` 723–732. The slice was selected from the CSV text by
  its stated 1-based data-row positions and then looked up by `scryfall_id`; every name
  and id below was verified against both files.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite`. Name, mana cost, type line, Oracle text, P/T, colors, keywords and
  printing were read from that table by `scryfall_id`.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` in this tree today. "Missing"
  means it does not exist and must be built once and shared by the human and bot seats.
  `[partial]` means a text-only or seat-only approximation exists.
- `pending` in the ledger only means no complete verification is recorded. It does not mean
  the card is unsupported, and `audited` here does not mean it is supported.

Rows covered:

| CSV row | batch | name | scryfall_id | catalog id | printing |
| --- | --- | --- | --- | --- | --- |
| 721 | 8 | Plumecreed Escort | f71320ed-2f30-49ce-bcb0-19aebba3f0e8 | 723 | BLB, uncommon |
| 722 | 8 | Amazing Acrobatics | 9a2f6d84-3d83-4f48-9906-11f681171930 | 724 | SPM, common |
| 723 | 8 | Ebony Treefolk | 2b85dadb-351f-4975-a2c3-febf5e80bc85 | 725 | APC, uncommon |
| 724 | 8 | Breath of Fire | 41f2874a-2417-41cb-9cec-551eea78473c | 726 | GS1, common |
| 725 | 8 | The Book of Exalted Deeds | a1899bb1-dd8e-4437-8ea3-4ad637eabf2b | 727 | AFR, mythic |
| 726 | 8 | Meltstrider Eulogist | df61aa0c-effc-4d57-be19-876a82c41d33 | 728 | EOE, uncommon |
| 727 | 8 | Immolating Glare | 2f468338-bb66-4db0-a883-69095566092b | 729 | OGW, uncommon |
| 728 | 8 | Dr. Joseph M'Benga | c27e6865-40ba-406c-9dce-d8a7a9b8035b | 730 | TRK, mythic |
| 729 | 8 | Phenax, God of Deception | 8dfcb129-4665-40e4-b5cb-a79f3f40ae5c | 731 | BNG, mythic |
| 730 | 8 | Moonblade Shinobi | f4ab7f30-ca75-4656-9738-1d965f18a22d | 732 | MH1, common |

## Shared primitive inventory (what exists today)

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed` / `getManaCostTotal` / `canPayMana` / `spendMana` — colored,
    generic, hybrid and phyrexian-ish parsing; payment from the six-color pool.
  - `cardHasKeyword` — matches the `keywords` column and standalone Oracle keyword lines;
    text-based only, so it cannot enforce a keyword. Note that Scryfall lists **Mill** in
    the keywords column for Phenax; "Mill" is an action, not a keyword ability, so a naive
    `cardHasKeyword(card, 'Mill')` check is a false positive.
  - `isInstantSpeed` returns true for instant or Flash; `isPermanentCard`, `isEquipment`,
    `isPlaneswalker`, `isTreasure`, `entersTappedInfo`, `hasSummoningSickness`,
    `canCreatureAttack`, `canActivateTapAbility`, `doesAttackTapCard`, `canPlayCardNow`.
  - `getTargetingSpec` — only destroy / exile / bounce / damage to **permanents**, with
    generic prompts. It has no "attacking creature", "spell", "player", "Angel", "creature
    you control", "one or two", "up to", or per-mode target model.
  - `parsePhaseTriggers` — only upkeep/end step and only draw/life/proliferate/scry; no
    intervening-if, no token creation, no optional or delayed triggers.
  - `parseCardEffects` — a text tagger, not a resolver. Tags `counter_spell`, `damage`,
    `destroy_or_exile_target`, `create_token`, `draw`, etc. It is zone-, trigger-,
    condition-, target- and cost-blind.
- `resources/js/lib/cardRules/`
  - Mana modules (`fixed-mana`, `filtered-mana`, `mana-activation`, `chosen-mana`,
    `restricted-mana`), `land-search`, `battlefield-entries`, `recursion-power`,
    `equipment`, `rhonas`, `xenagos`, `bloom-tender`.
  - `trigger-stack.ts` — pure APNAP + LIFO trigger stack. Its header explicitly does not
    model choosing targets, intervening-if rechecks, copies, delayed triggers, replacement
    effects, or the mana-ability exemption. It is not wired to an event bus.
- `resources/js/pages/Tables/Show.tsx`
  - Zones, `applyEffectsBatch` (immediate effect application, not a targetable stack
    resolution), `buildTokenCard` (only Treasure and a white 1/1 Spirit Soldier), scry/
    surveil reorder, library search.
  - `TabletopCardItem` has a single numeric `counters` field, reused for +1/+1 counters and
    planeswalker loyalty. There is no named-counter map, no -1/-1 layer, no attachment
    state, no continuous-effect list, and no distinction between counter kinds.
- `resources/js/lib/botEngine.ts`
  - Per-opponent zones, a colored mana pool, a keyword-light combat model with lifelink,
    and two custom events (`damage_you`, `remove_your_permanent`). No stack, priority,
    triggered-ability machinery, replacement effects, non-mana activated abilities in
    general, devotion, mill, ninjutsu, or win/loss conditions.
  - Flying is used only as a bot attack heuristic; blocking restrictions are not enforced
    for either seat.

Nothing below may be implemented as a second, bot-only approximation. The human and bot
seats must call the same resolver (the README parity rule).

---

## 721. Plumecreed Escort

- **scryfall_id:** `f71320ed-2f30-49ce-bcb0-19aebba3f0e8`
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Creature — Bird Scout
- **Power/toughness:** 2/1
- **Color / identity / keywords:** blue / blue / Flying, Flash
- **Printing:** BLB 65, uncommon
- **Oracle text:**

> Flash
> Flying
> When this creature enters, target creature you control gains hexproof until end of turn.

### Abilities, triggers, statics and choices

1. **Flash (static keyword, CR 702.8)** — the card may be cast any time its controller has
   priority, including during an opponent's turn, during combat, and in response to a
   spell or ability. It still needs a legal timing window: it cannot be cast during the
   resolution of a spell or ability, and it cannot be cast when its controller does not
   have priority. Both seats need the same "cast at instant speed" gate; the existing
   `isInstantSpeed` recognizes Flash but the table has no priority/stack window in which
   to use it.
2. **Flying (static keyword, CR 702.9)** — it can be blocked only by a creature with flying
   or reach, and can block any attacker (flying does not restrict blocking). This is a
   blocking restriction that must be enforced in the shared combat engine, not only used
   as a bot heuristic. Multiple instances are redundant.
3. **Enters-the-battlefield triggered ability (CR 603)** — "When this creature enters,
   target creature you control gains hexproof until end of turn."
   - Triggers only on entering the battlefield: hand cast (including via flash),
     reanimation, blink, token copy, and any other battlefield-entry path. It does not
     trigger when the card is cast or when it is countered.
   - It is a triggered ability, not optional, and it uses the stack. The target is chosen
     when the ability is put on the stack, not when it resolves.
   - The target must be a **creature you control** at the time targets are chosen and must
     still be a creature controlled by that same player at resolution; otherwise the
     target is illegal and the ability is removed/fizzles. "You" is the controller of the
     ability — normally the player who controlled the Escort when it entered.
   - It may target the Escort itself: when the trigger is put on the stack the Escort is
     already a creature you control on the battlefield. This is a common line and must be
     legal.
   - Hexproof (CR 702.11) is `[new]` as an enforced targeting rule: "This permanent can't
     be the target of spells or abilities your opponents control." It does not stop the
     controller's own spells/abilities, does not stop non-targeting effects, does not stop
     "choose" effects, and does not stop a board wipe.
   - The grant is a continuous effect in **layer 6** (ability-adding) with the duration
     **until end of turn**. It must expire in the cleanup step. If the creature already has
     hexproof, the grant is redundant.
   - If the target's controller changes before the trigger resolves, the target no longer
     satisfies "you control" for the ability's controller, so the ability fizzles. If the
     Escort leaves the battlefield, the trigger still resolves and still grants hexproof;
     the ability is independent once on the stack. If the Escort changes controllers before
     the trigger resolves, the ability remains controlled by the player who controlled the
     Escort when it triggered.
4. **Choice / seat behavior** — H needs a target picker limited to creatures the controller
   controls, showing the Escort itself as legal. B needs a deterministic policy (e.g.,
   protect the best own creature, or itself if it is the only one; never a no-op). Both
   must go through the same trigger + layer-6 resolver.

### Edge cases

- Flash + the ETB do not let the player "counter" a removal spell already on the stack:
  the Escort enters, its trigger goes on the stack above the removal, and the opponent can
  respond and kill the target before hexproof is granted. Priority must be modeled
  correctly; the table's immediate `applyEffectsBatch` path cannot represent this.
- A second Escort entering while the first trigger is on the stack creates a second,
  independent trigger; the controller orders their own triggers.
- If the target is the only creature the controller controls other than the Escort, both
  the Escort and that creature are legal.
- If the target stops being a creature (e.g., due to a type-changing effect) it is illegal.
- Blink/reanimate creates a new object, so its own enters trigger fires again; the old
  object's grant (if any) has already expired or is tied to the old object.
- Token copies of the Escort have flash/flying and the enters trigger; token copies have
  no mana cost and are not cast.
- The hexproof grant does not protect a creature from a non-targeted "destroy all
  creatures" effect, from edicts/sacrifice, or from being blocked.
- If the Escort is cast with flash during the declare blockers step, it can be declared as
  a blocker only if it is untapped and the timing is legal; a creature that just entered
  can block if it has flash? A creature can block the turn it enters only if it has haste?
  No — summoning sickness prevents attacking and `{T}` abilities, not blocking. A creature
  that entered this turn can block (it has no "can't block" restriction). Flying applies.

### Shared primitives needed

- **Existing:** mana parsing/payment, `isInstantSpeed` (Flash recognition), creature/zone
  structures, basic combat.
- **Missing ([new]):** a real priority/stack window for flash; an enters-the-battlefield
  event with target selection; targeting restricted to "creature you control" with
  control-change rechecks; layer-6 ability granting with an until-end-of-turn duration;
  enforced hexproof in the shared targeting engine; enforced flying in the shared blocking
  engine; trigger-controller fixed at trigger time.

---

## 722. Amazing Acrobatics

- **scryfall_id:** `9a2f6d84-3d83-4f48-9906-11f681171930`
- **Mana cost / CMC:** `{1}{U}{U}` / 3
- **Type line:** Instant
- **Power/toughness:** — (none)
- **Color / identity / keywords:** blue / blue / none
- **Printing:** SPM 25, common
- **Oracle text:**

> Choose one or both —
> • Counter target spell.
> • Tap one or two target creatures.

### Abilities, triggers, statics and choices

1. **Modal spell, "choose one or both" (CR 700.2)** — exactly one or two of the two modes
   must be chosen; zero modes is illegal and the same mode cannot be chosen twice. Modes
   are chosen as part of casting, before targets are chosen, and are locked for that
   spell. The spell is not a "choose one" spell, so choosing both is legal.
2. **Mode 1 — "Counter target spell."**
   - Requires a target spell on the stack. Any player's spell is legal, including the
     caster's own other spell. If there is no spell on the stack, this mode cannot be
     chosen at all (a mode cannot be chosen without a legal target).
   - The spell cannot target itself. Verify the engine's self-targeting rule: a spell or
     ability normally cannot target itself, and the same object cannot be chosen twice as
     a target for one spell.
   - On resolution, counter the target spell: remove it from the stack and put the card
     into its owner's graveyard; a copy ceases to exist. Apply any "if this spell would be
     put into a graveyard, exile it instead" replacement. If the spell has "this spell
     can't be countered", it is still a legal target but the counter attempt does nothing
     (CR 701.5). The countering is not damage and is not prevented by protection.
   - If the target spell has already left the stack or become otherwise illegal by
     resolution, that mode does nothing (see fizzle rule below).
3. **Mode 2 — "Tap one or two target creatures."**
   - Exactly one or two distinct target creatures must be chosen when this mode is chosen
     (not zero, not more than two). They may be controlled by any player, including the
     caster.
   - Tapping is a one-shot effect: an already-tapped creature is a legal target and simply
     does nothing additional. Tapping a creature with vigilance is still a legal tap; the
     creature becomes tapped. Tapping does not remove it from combat by itself.
   - A creature with hexproof/shroud (from the caster's opponent's perspective), protection
     from blue (DEBT), or ward is not a legal target; ward triggers on becoming targeted
     and must be paid or the spell is countered if the engine supports ward.
   - Phased-out permanents are not legal targets.
4. **Target legality and partial resolution (CR 608.2b).** The spell has the union of the
   chosen modes' targets. If **all** targets are illegal on resolution, the whole spell
   does not resolve (it is removed from the stack with no effect). If at least one target
   is still legal, the spell resolves and applies only to the legal targets: a mode whose
   targets are all illegal does nothing, and a mode with two tap targets where one is
   illegal taps the remaining legal one. Each mode must be tracked separately; a single
   flat "targets" array is not sufficient.
5. **Choices / seat behavior.** H needs a mode picker (0 is illegal; both is legal), a
   spell picker for mode 1 and a 1-or-2 creature picker for mode 2, with per-mode legality.
   B needs a deterministic mode policy: take mode 1 only when there is a legal spell worth
   countering, take mode 2 only with legal creatures, and take both only when both have
   legal targets. Both seats must resolve the same modal object.

### Edge cases

- If only mode 2 is chosen, the spell has no spell target and cannot counter anything.
- If mode 1's target is countered/removed before resolution but mode 2's targets are
  legal, the spell still resolves and taps; it does not fizzle.
- If both modes are chosen and all targets are illegal, the spell does nothing.
- "Counter target spell" can target a spell that is itself targeting Amazing Acrobatics;
  the stack order matters and must be LIFO.
- A copy of Amazing Acrobatics copies the chosen modes (the copy's controller may choose
  new targets but cannot choose new modes); a copy is not cast, so it does not trigger
  cast triggers and cannot be "cast" again.
- If the spell targets a creature with protection from blue, that target is illegal from
  the start; do not allow the cast with that target.
- If a target gains hexproof after being targeted, that does not retroactively make it
  illegal; hexproof is a targeting restriction evaluated when targets are chosen. (Gaining
  protection after being targeted similarly does not remove the target; verify against the
  engine's protection model.)
- If the same creature is somehow selected twice for mode 2 (one or two targets), that is
  illegal: the same object cannot be chosen twice as a target for the same spell.
- Tapping a creature that is already tapped is legal but produces no state change; the
  human UI must not block that choice.
- The spell is blue; color-based targeting restrictions (protection from blue) and color-
  based effects must see the correct color.
- If the spell is cast with mode 1 in response to a spell that is itself countering
  something, stack ordering determines which resolves first.

### Shared primitives needed

- **Existing:** mana parsing/payment, `isInstantSpeed`, text tag for `counter_spell`.
- **Missing ([new]):** a modal-spell model ("choose one or both", minimum one, no
  duplicates, locked modes); a real spell stack with a counter resolver; per-mode targets
  and per-mode resolution; the all-targets-illegal fizzle rule; tap as a one-shot effect;
  targeting classes for spell and creature; hexproof/shroud/protection/ward enforcement;
  "same object not twice" target validation; a copy-of-modal-spell rule; bot mode policy.

---

## 723. Ebony Treefolk

- **scryfall_id:** `2b85dadb-351f-4975-a2c3-febf5e80bc85`
- **Mana cost / CMC:** `{1}{B}{G}` / 3
- **Type line:** Creature — Treefolk
- **Power/toughness:** 3/3
- **Color / identity / keywords:** black, green / black, green / none
- **Printing:** APC 97, uncommon
- **Oracle text:**

> {B}{G}: This creature gets +1/+1 until end of turn.

### Abilities, triggers, statics and choices

1. **Activated ability, no tap symbol, no timing restriction.** Cost: `{B}{G}` (one black
   pip and one green pip; this is not hybrid `{B/G}`). It is not a mana ability: it does
   not produce mana, so it uses the stack. It may be activated any time its controller has
   priority — main phase, combat, in response to a spell, on an opponent's turn — and any
   number of times as long as the mana can be paid. It is not restricted to sorcery timing.
2. **Cost payment.** The two pips must be paid with one black and one green mana; generic
   mana cannot substitute for either pip. The cost is paid on activation, before responses.
   If the activation is countered (e.g., Stifle), the mana is still spent and there is no
   effect.
3. **Effect — "gets +1/+1 until end of turn" (layer 7c, CR 613).** Each activation creates
   a separate continuous effect modifying the source creature's power and toughness by
   +1/+1. Effects accumulate: two activations give +2/+2. The duration is until end of turn
   and expires in cleanup. The effect applies to the specific object; if the creature
   leaves the battlefield and returns, the new object does not get the bonus.
4. **No target.** The ability targets nothing; it cannot be stopped by hexproof, shroud,
   protection or ward. It can be activated while the creature is tapped, attacking,
   blocking, or otherwise unable to attack.
5. **Choices / seat behavior.** H activates with a colored-pip payment prompt and sees the
   accumulated bonus. B must use it as a combat trick: pump before damage to win or
   survive a combat, or to push lethal; it must not spend black/green mana needed for other
   plays and must account for the ability going on the stack (an opponent can respond).

### Edge cases

- Summoning sickness is irrelevant: the ability has no `{T}` cost.
- If the creature is destroyed in response, the ability resolves but does nothing (the
  object is gone).
- If the creature stops being a creature, the +1/+1 effect still exists and applies again
  if it becomes a creature before end of turn; while it is not a creature, P/T are not
  used.
- If the creature is phased out, the effect persists and applies when it phases back in
  (until end of turn).
- If the creature changes controllers, the bonus remains; it is a P/T modification, not a
  control-dependent effect.
- If the creature is a copy, the copy does not inherit a +1/+1 effect from the original;
  the effect is not a copiable value.
- Layer 7b "base power and toughness" effects apply before this 7c bonus; 7c bonuses from
  multiple sources are applied in timestamp order but are additive and commute here.
- If the creature has a "can't be the target of" ability, irrelevant (no target).
- Repeated activation while the ability is on the stack is legal; each resolves
  separately, and the opponent may respond between them.

### Shared primitives needed

- **Existing:** colored mana parser/payer; basic creature P/T; `counters` for +1/+1.
- **Missing ([new] / [partial]):** a general activated-ability object that goes on the
  stack with a cost and no target; a continuous-effect list with layer 7c and an
  until-end-of-turn duration; cleanup that expires temporary P/T effects; a bot combat
  evaluator that can value pump activations; color-pip payment distinct from generic.

---

## 724. Breath of Fire

- **scryfall_id:** `41f2874a-2417-41cb-9cec-551eea78473c`
- **Mana cost / CMC:** `{1}{R}` / 2
- **Type line:** Instant
- **Power/toughness:** — (none)
- **Color / identity / keywords:** red / red / none
- **Printing:** GS1 33, common
- **Oracle text:**

> Breath of Fire deals 2 damage to target creature.

### Abilities, triggers, statics and choices

1. **Instant timing** — cast any time the controller has priority. It is not a permanent;
   it resolves and goes to the graveyard (or is exiled by a replacement effect).
2. **Single target, "target creature"** — any creature on the battlefield, controlled by
   any player, including the caster's own creatures. It cannot target a player,
   planeswalker, battle, or noncreature permanent. The target is chosen on cast; if it is
   illegal on resolution, the spell fizzles and deals no damage.
3. **Damage event — 2 damage to the target (CR 120).** The source is the spell; the damage
   is red because the spell is red. On resolution:
   - Apply prevention and replacement effects first: "prevent the next N damage", "if a
     creature would be dealt damage, prevent it", damage-doubling effects, shields, etc.
   - Damage is marked on the creature. Damage does not itself destroy; state-based actions
     destroy a creature with damage marked greater than or equal to its toughness (and a
     creature with 0 or less toughness dies regardless of damage).
   - Indestructible prevents destruction but not the damage being marked.
   - Regeneration is a destruction-replacement shield: it taps the creature, removes it
     from combat, and removes all damage from it, so the creature survives.
   - Deathtouch and lifelink do not apply to this spell (they are not on the spell).
4. **Targeting restrictions.** Hexproof, shroud, protection from red (DEBT: can't be
   targeted by red spells, damage from red sources prevented), and ward all matter. A
   creature with protection from red cannot be targeted at all. If it gains protection
   from red after being targeted, the spell still resolves but the damage is prevented.
5. **Choices / seat behavior.** H picks a legal creature target and sees the damage result.
   B's existing "burn" heuristic must use the same target legality and damage pipeline; it
   must not target hexproof/protected creatures and must account for indestructible,
   regeneration, and prevention when deciding whether the spell is worth casting. Both
   seats must resolve the same damage event.

### Edge cases

- Damage is dealt even if the creature is already damaged; marked damage accumulates until
  cleanup. Two damage plus prior damage can be lethal.
- If the creature has toughness 2 or less after modifiers, it dies as a state-based action
  after the spell resolves.
- A 1/1 with a +1/+1 counter has effective toughness 2 and survives 2 damage; a 2/2 with a
  -1/-1 counter has effective toughness 1 and dies.
- If the creature has "prevent all damage that would be dealt to it", no damage is dealt
  and no destruction occurs.
- If the target is a token, it is dealt damage normally; if it dies, it ceases to exist
  after going to the graveyard.
- If the target is a commander, the owner may apply the commander replacement effect to
  put it into the command zone instead of the graveyard (if that rules option is
  implemented).
- If the spell is copied, each copy deals 2 damage; each copy's source is red.
- If the spell's controller changes, the damage source is still the spell; control does not
  change color or protection interactions.
- Damage to a creature with a "when this creature is dealt damage" trigger fires once per
  damage event, not per point.
- If the creature is an animated noncreature permanent (e.g., a Vehicle), it is a legal
  creature target while animated.
- If the creature has protection from red from a source that also prevents the damage,
  both the targeting and the damage are handled by the same protection rule.
- If the spell targets a creature that is also a player? Not possible; creatures only.

### Shared primitives needed

- **Existing:** `parseManaCostDetailed`/payment; `getTargetingSpec` recognizes "deals N
  damage to target" and `parseCardEffects` tags `damage`; basic creature P/T.
- **Missing ([new] / [partial]):** a damage-event pipeline with prevention, replacement,
  doubling and shields; a real target-legality gate on cast and resolution; hexproof/
  shroud/protection/ward enforcement; indestructible and regeneration in the destruction
  path; state-based-action-driven death; commander replacement; a bot burn policy that
  uses the shared pipeline. The current generic "Deal 2 damage to target" prompt is too
  permissive (it can be aimed at noncreatures) and has no prevention.

---

## 725. The Book of Exalted Deeds

- **scryfall_id:** `a1899bb1-dd8e-4437-8ea3-4ad637eabf2b`
- **Mana cost / CMC:** `{W}{W}{W}` / 3
- **Type line:** Legendary Artifact — Book
- **Power/toughness:** — (none)
- **Color / identity / keywords:** white / white / none
- **Printing:** AFR 4, mythic
- **Oracle text:**

> At the beginning of your end step, if you gained 3 or more life this turn, create a 3/3 white Angel creature token with flying.
> {W}{W}{W}, {T}, Exile The Book of Exalted Deeds: Put an enlightened counter on target Angel. It gains "You can't lose the game and your opponents can't win the game." Activate only as a sorcery.

### Abilities, triggers, statics and choices

1. **Legendary artifact (CR 704.5j legend rule).** Only one permanent named The Book of
   Exalted Deeds may be controlled by a player; if a player controls two, that player
   chooses one and the rest go to the graveyard as a state-based action. The Book is an
   artifact with the Book subtype, is white because of its colored mana cost, and is not a
   creature.
2. **End-step triggered ability with an intervening-if (CR 603.4).**
   - Triggers at the beginning of the **controller's** end step. In a multiplayer game only
     that player's end step triggers it. It does not trigger at the beginning of an
     opponent's end step.
   - "if you gained 3 or more life this turn" is an intervening-if: checked when the
     trigger would be put on the stack and checked again on resolution. If false at the
     beginning of the end step, the ability does not trigger at all; gaining life later in
     the end step does not create the trigger.
   - The engine must track **life gained this turn** as a cumulative amount, not net life
     change. Gaining 1+1+1 counts as 3; gaining 5 counts as 5; losing life afterwards does
     not reduce the amount gained. Lifelink, life-gain spells, lands, and an opponent's
     "target player gains life" effect all count. An effect that says the player "can't
     gain life" means no life is gained; a replacement that changes the amount counts the
     amount actually gained. Reset the tracker at the start of each turn/cleanup.
   - On resolution, create a **3/3 white Angel creature token with flying**. The token is
     white, a creature, subtype Angel, 3/3, with flying, and has no mana cost. It enters
     under the ability's controller's control with summoning sickness; it cannot attack
     that turn (no haste). It can block if untapped.
   - The source need not still be on the battlefield on resolution: once the trigger is on
     the stack, destroying the Book does not stop the token. The trigger only requires the
     Book to be on the battlefield at the beginning of the end step.
   - If the ability is copied, each copy creates its own token. If token creation is
     replaced/doubled, apply the replacement.
3. **Activated ability (sorcery timing).**
   - Cost: `{W}{W}{W}`, `{T}` (tap the Book), and **exile The Book of Exalted Deeds** as a
     cost. Paying the cost exiles the source before the ability resolves; the ability still
     resolves independently. If the Book is tapped, cannot be tapped, or cannot be exiled,
     the ability cannot be activated.
   - "Activate only as a sorcery": only during the controller's main phase, on the
     controller's turn, with the stack empty, and with priority. The Book is an artifact,
     so it has no summoning sickness unless it has become a creature; if it is a creature
     and entered this turn, the `{T}` cost cannot be paid (unless it has haste).
   - Target: **target Angel** — any permanent with the Angel subtype, controlled by any
     player (not only the controller's own). The target is chosen on activation; if it is
     not an Angel or has left the battlefield on resolution, the ability fizzles (the Book
     remains exiled and the mana is spent).
   - On resolution, put an **enlightened counter** on the target Angel and grant it the
     static ability `"You can't lose the game and your opponents can't win the game."`
     The counter is a named counter with no inherent rules meaning. The grant and the
     counter are separate: removing the enlightened counter later does not remove the
     granted ability; the ability lasts as long as the permanent is on the battlefield and
     has not lost it (indefinite continuous effect, layer 6).
   - The granted ability is controlled by the controller of the Angel. Its "you" is that
     controller and "your opponents" are that player's opponents. This matters when the
     target is an opponent's Angel: the opponent gains the protection, not the activator.
4. **"You can't lose the game and your opponents can't win the game" (static ability,
   CR 104).**
   - While the Angel is on the battlefield and controlled by player X, X cannot lose the
     game and X's opponents cannot win the game.
   - Loss prevention covers loss from life 0 or less, 10 or more poison counters, drawing
     from an empty library, commander damage (if implemented), and "you lose the game"
     effects. It does **not** prevent the underlying events: life can go below 0, poison
     counters can reach 10, and the draw-from-empty attempt simply does not cause a loss.
   - Win prevention for opponents covers "you win the game" effects and any other win
     condition they would satisfy. It does not stop X from winning (including by making
     opponents lose, which is not the same as an opponent winning), and it does not stop X
     from losing if the ability is removed.
   - Multiple Angels with the ability controlled by different players can lock the game:
     neither can lose (each is protected) and neither can win (each is an opponent of the
     other). The engine must handle a state where no player can lose/win without crashing.
5. **Choices / seat behavior.** H needs a life-gained-this-turn indicator, an end-step
   trigger prompt (intervening-if), a target-Angel picker that includes opponents'
   Angels, and explicit cost payment (mana, tap, exile self). B needs the same trigger and
   the same target legality; it must use the token and the protection correctly and must
   not activate the ability targeting an opponent's Angel unless that is its intent.

### Edge cases

- The Book entering during the end step after the beginning of the end step does not
  trigger that turn; entering before the end step does.
- Gaining life after the end step has begun does not create the trigger (intervening-if
  already failed); the trigger is put on the stack only if it is true at the trigger
  event.
- Lifelink life gain counts; an opponent causing the controller to gain life counts;
  life-loss and damage do not subtract from the "gained" total.
- If the controller has "you can't gain life", no life is gained, so the trigger does not
  satisfy its condition.
- If the Book is destroyed in response to its own end-step trigger, the token is still
  created.
- If the Book is blinked after the trigger is on the stack, the trigger still resolves; the
  new Book is a new object and does not retroactively affect the trigger.
- Exiling the Book as a cost is not a target and cannot be responded to; countering the
  ability does not return the Book.
- If the target Angel is a token, it keeps the counter and the ability until it leaves;
  the token then ceases to exist and the ability ends.
- If the Angel is a copy of another creature, the granted ability is a continuous effect
  and is not a copiable value; a copy of the Angel does not get it.
- If the Angel loses all abilities, the grant is removed while that effect applies; layer-6
  timestamp ordering determines whether the grant or the removal wins. Implement layer 6
  precisely.
- If the Angel phases out, it is treated as not on the battlefield while phased out, so
  the loss/win protection does not apply; it applies again when it phases in.
- If the Angel changes controllers, the "you"/"your opponents" set changes with control.
- If the enlightened counter is removed (e.g., "remove all counters"), the granted ability
  remains.
- If the Angel leaves and returns, it is a new object without the counter or grant.
- The legend rule applies to the Book itself; two Books under one player cannot coexist.
- The artifact is white; protection from white and color-based effects see it correctly.

### Shared primitives needed

- **Existing:** mana parsing/payment; end-step scanning in `parsePhaseTriggers` (but it
  only handles draw/life/proliferate/scry and no intervening-if); token creation is a
  narrow helper for Treasure and Spirit Soldier.
- **Missing ([new]):** per-turn cumulative life-gained tracking; a true intervening-if
  trigger; token creation with arbitrary characteristics (3/3 white Angel with flying);
  a general activated-ability cost model including tap + exile-self + sorcery timing;
  named counters; an indefinite layer-6 ability grant; a win/loss condition engine with
  "can't lose"/"can't win" static effects; layer-6 timestamp ordering; legend-rule SBA;
  target class "Angel permanent" with control-agnostic targeting; bot policy for the
  activated ability.

---

## 726. Meltstrider Eulogist

- **scryfall_id:** `df61aa0c-effc-4d57-be19-876a82c41d33`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Creature — Insect Soldier
- **Power/toughness:** 3/3
- **Color / identity / keywords:** green / green / none
- **Printing:** EOE 197, uncommon
- **Oracle text:**

> Whenever a creature you control with a +1/+1 counter on it dies, draw a card.

### Abilities, triggers, statics and choices

1. **"Dies" triggered ability (CR 700.4, 603).** "Dies" means "is put into a graveyard from
   the battlefield." It does not trigger for exile, bounce, tuck, sacrifice to a
   replacement that exiles instead, or a commander moved to the command zone instead. It
   is a leaves-the-battlefield trigger that uses last-known information.
2. **Condition — "a creature you control with a +1/+1 counter on it".**
   - The permanent must be a creature at the time it leaves the battlefield and must be
     controlled by the Eulogist's controller at that time.
   - It must have at least one **+1/+1 counter** on it at the moment it dies, using
     last-known information. Multiple +1/+1 counters still produce exactly one trigger;
     other counter kinds (including -1/-1, keyword, stun, shield) do not satisfy the
     condition. If a +1/+1 and a -1/-1 counter annihilate as a state-based action before
     the death, the creature may no longer have a +1/+1 counter when it dies.
   - Tokens count: a token creature with a +1/+1 counter that dies triggers; it ceases to
     exist after going to the graveyard, but the trigger already exists.
3. **Trigger sourcing and control.**
   - The Eulogist must be on the battlefield when the death event happens, or be the
     creature that is dying. If the Eulogist dies simultaneously with another qualifying
     creature, the Eulogist's ability triggers for both, including for itself if it had a
     +1/+1 counter.
   - The controller of the trigger is the controller of the Eulogist at the time the event
     happens. If the Eulogist changes controllers before the trigger resolves, the player
     who controlled it at trigger time draws; "you" is that player.
   - If the Eulogist is a face-down creature (morph/manifest) it has no abilities and does
     not trigger. A token copy of the Eulogist does have the ability.
   - Multiple Eulogists (e.g., one per player, or copies) each trigger for their own
     controller's qualifying deaths.
4. **Effect — draw a card (CR 121).** On resolution the controller draws one card. This is a
   real card draw: it triggers "whenever you draw a card" abilities, it can be replaced
   ("if you would draw a card, ... instead"), and drawing from an empty library causes the
   player to lose the game (unless a "can't lose" effect applies). If the draw is prevented
   ("you can't draw cards"), nothing happens.
5. **Choices / seat behavior.** There is no choice in the ability itself. H sees a stack
   trigger and draws; B must use the same trigger and draw pipeline, not an immediate
   `parseCardEffects` draw when the card is merely inspected.

### Edge cases

- The trigger uses last-known information: if the creature had a +1/+1 counter as it left,
  it triggers even if the counter would have been removed by the same event (e.g., dying
  due to -1/-1 counters requires checking the counters before annihilation).
- If the creature dies and is exiled instead by a replacement effect, it did not die and
  the ability does not trigger.
- If the creature is put into the command zone instead of the graveyard (commander
  replacement), it did not die and does not trigger.
- If a creature with a +1/+1 counter is destroyed by a board wipe, each such creature
  creates a separate trigger (one draw each). Simultaneous deaths create simultaneous
  triggers; the controller orders them.
- If the Eulogist itself dies without a +1/+1 counter, its own death does not trigger its
  ability (the condition is about the dying creature, and the Eulogist is not a qualifying
  creature).
- If the Eulogist itself dies with a +1/+1 counter, its own death triggers and it draws.
- If the Eulogist leaves the battlefield before another creature dies, it is not there to
  trigger.
- If the Eulogist is destroyed at the same time as the qualifying creature, the trigger
  still happens; the source being gone does not stop a leaves-the-battlefield trigger.
- Any counter other than +1/+1 (e.g., a flying counter, a -1/-1 counter, an enlightened
  counter) does not satisfy the condition.
- If a creature has both +1/+1 and -1/-1 counters and survives, it has both; if it later
  dies while still holding a +1/+1 counter, it triggers.
- Drawing from an empty library with multiple triggers: the first empty draw causes the
  loss (if not prevented); subsequent triggers do not rescue the player.
- If the draw is replaced by a "draw two instead" effect, the replacement applies.
- A face-down Eulogist and a copy that has lost all abilities do not trigger.

### Shared primitives needed

- **Existing:** `parseCardEffects` tags `draw` unconditionally; basic creature death in
  combat; single numeric `counters`.
- **Missing ([new]):** a dies/leaves-the-battlefield event with last-known information
  (controller, types, counters); a typed counter model that can answer "has a +1/+1
  counter" and handles +1/+1/-1/-1 annihilation; a triggered-ability dispatcher with
  controller-at-trigger-time; the real draw pipeline with deck-out loss and draw
  replacement/triggers; a bot policy that does not use the text tag as resolution.

---

## 727. Immolating Glare

- **scryfall_id:** `2f468338-bb66-4db0-a883-69095566092b`
- **Mana cost / CMC:** `{1}{W}` / 2
- **Type line:** Instant
- **Power/toughness:** — (none)
- **Color / identity / keywords:** white / white / none
- **Printing:** OGW 20, uncommon
- **Oracle text:**

> Destroy target attacking creature.

### Abilities, triggers, statics and choices

1. **Instant timing** — cast any time the controller has priority during combat (or at any
   other time, but it needs a legal target).
2. **Target class — "target attacking creature."** The target must be a creature that is
   currently **attacking** in the current combat. It can be controlled by any player,
   including the caster. The following are attacking creatures:
   - a creature declared as an attacker that is still in combat (including a blocked
     attacker; being blocked does not stop it being attacking);
   - an attacker that has dealt combat damage and is still in combat;
   - a creature attacking a planeswalker or a battle (it is still an attacking creature);
   - a creature put onto the battlefield attacking (e.g., via ninjutsu) is attacking.
   Nonattacking creatures are illegal, including creatures that attacked in a previous
   combat phase, creatures that were removed from combat, and creatures that entered after
   attackers were declared.
3. **Destroy (CR 701.7).** On resolution, destroy the target. Destruction is not damage;
   indestructible and regeneration interact:
   - An indestructible creature is not destroyed (the spell resolves and does nothing to
     it, but it was a legal target).
   - A regeneration shield replaces the destruction: tap the creature, remove it from
     combat, and remove all damage from it.
   - If the creature is a token, it goes to the graveyard and then ceases to exist.
   - If the creature is a commander, its owner may apply the commander replacement to put
     it into the command zone instead.
   - If the creature has a "when this dies" trigger, it fires only if it actually goes to
     the graveyard.
4. **Target legality / fizzle.** The target is checked on cast and again on resolution. If
   the creature is no longer attacking (e.g., removed from combat by another effect), is no
   longer a creature, or has left the battlefield, the target is illegal and the spell
   fizzles. If the creature is still attacking but has become indestructible, it remains a
   legal target and the spell resolves with no destruction. Hexproof or protection gained
   after the creature was targeted does not retroactively make the target illegal (they are
   targeting restrictions evaluated when targets are chosen); protection from white does
   not prevent destruction, only targeting and damage.
5. **Choices / seat behavior.** H picks from the current attackers only. B's removal
   heuristic must use the same "attacking" set and the same destroy pipeline; it must not
   target a nonattacking creature, and it must account for indestructible and regeneration
   when deciding whether to cast.

### Edge cases

- A blocked attacker is still attacking and is a legal target.
- An attacker that has been removed from combat by another effect is no longer attacking;
  the spell fizzles if that happens before resolution.
- An attacker that is attacking a planeswalker/battle is still an attacking creature.
- A creature that is both attacking and blocking (e.g., via a "fight"/multiplayer weird
  effect) is still a legal target if it is attacking.
- A creature that entered after attackers were declared, or a creature that is merely
  untapped, is not attacking.
- A creature with hexproof/shroud/protection from white/ward is not a legal target; a
  creature that gains hexproof after being targeted is unaffected by hexproof at
  resolution (hexproof is a targeting restriction).
- Indestructible: legal target, no destruction. Regeneration: legal target, shield is
  consumed, creature survives tapped and removed from combat.
- If the creature is destroyed and its controller has a replacement that exiles it instead
  of putting it into the graveyard, it is exiled, not destroyed? Apply the replacement:
  "instead" means the destruction is replaced, so it never goes to the graveyard; dies
  triggers do not fire.
- If the creature has "can't be destroyed", it is not destroyed.
- If the creature is a token, it dies and ceases to exist.
- If the spell is copied, each copy destroys its target (subject to the same legality).
- If the target is the caster's own attacking creature, that is legal (e.g., to trigger
  dies effects).
- In a multiplayer game, "attacking creature" includes creatures attacking any player,
  planeswalker, or battle; there is no "defending player" restriction on the target.
- If combat has ended (end of combat step or later), no creature is attacking; the spell
  cannot be cast for lack of a legal target.

### Shared primitives needed

- **Existing:** `parseCardEffects` tags destroy; `getTargetingSpec` returns a generic
  "Destroy target permanent" prompt (too permissive); basic combat.
- **Missing ([new] / [partial]):** a combat-state "attacking" flag that persists through
  the combat phase and is cleared by remove-from-combat/end of combat; a target class
  "attacking creature"; a destroy event with indestructible and regeneration; protection
  from white targeting; commander replacement; a bot removal policy that uses the shared
  attacking set. The current generic destroy target cannot enforce "attacking only."

---

## 728. Dr. Joseph M'Benga

- **scryfall_id:** `c27e6865-40ba-406c-9dce-d8a7a9b8035b`
- **Mana cost / CMC:** `{2}{G}{G}` / 4
- **Type line:** Legendary Creature — Human Doctor
- **Power/toughness:** 3/3
- **Color / identity / keywords:** green / green / none
- **Printing:** TRK 196, mythic
- **Oracle text:**

> Other creatures you control with counters on them have hexproof.
> If you would put one or more counters on a creature you control, put twice that many of each of those kinds of counters on that creature instead.

### Abilities, triggers, statics and choices

1. **Legendary creature.** Legend rule applies. Human Doctor types have no inherent
   rules. It is a 3/3 green creature with no keywords of its own.
2. **Static ability — "Other creatures you control with counters on them have hexproof."**
   - Continuous effect in **layer 6** (ability-adding). It applies to each creature the
     controller controls **other than** Dr. M'Benga himself, as long as that creature has
     one or more counters of **any kind** on it. "Counters" is not limited to +1/+1:
     -1/-1, keyword counters, stun, shield, enlightened, oil, etc. all qualify.
   - It is dynamic and non-triggered: as soon as a counter is placed on a legal creature it
     has hexproof; if its last counter is removed it loses hexproof. No stack, no response
     window.
   - "You control" is evaluated continuously for the controller of Dr. M'Benga. If control
     of a creature changes, the new controller's Dr. (if any) determines the grant. If
     Dr. M'Benga changes controllers, the set of protected creatures changes immediately.
   - Hexproof (CR 702.11) means "can't be the target of spells or abilities your
     opponents control." It does not stop the controller's own spells/abilities, does not
     stop non-targeting effects (board wipes, edicts, "destroy all"), does not stop
     "choose" effects, and does not stop combat.
   - Dr. M'Benga himself is excluded even if he has counters. He can gain hexproof only
     from another source.
   - If Dr. M'Benga loses all abilities, leaves the battlefield, or is phased out, the
     grant ends immediately (a phased-out permanent is treated as not on the battlefield).
     If he is a token copy, the ability works normally.
   - Multiple instances of hexproof on the same creature are redundant.
3. **Replacement effect — "If you would put one or more counters on a creature you
   control, put twice that many of each of those kinds of counters on that creature
   instead."**
   - This is a replacement effect (CR 614), not a triggered ability. It does not use the
     stack and cannot be responded to separately; it modifies the counter-placement event
     as it happens.
   - **"you" is the controller of Dr. M'Benga.** Only counter placements that Dr.
     M'Benga's controller performs on a creature that same player controls are doubled.
     If an opponent's spell or ability puts counters on your creature, the opponent is the
     player putting them, so this effect does **not** double them. (This is narrower than
     Doubling Season-style wording "If an effect would put...", which doubles any source.)
   - "a creature you control" includes Dr. M'Benga himself. The replacement does not say
     "other," so counters the controller puts on Dr. M'Benga are doubled too. This is the
     opposite of the hexproof clause.
   - "one or more counters" and "twice that many of each of those kinds": for each counter
     kind in the event, double the number. One +1/+1 counter becomes two; two +1/+1 and one
     flying counter becomes four +1/+1 and two flying. Different kinds are doubled
     independently.
   - The replacement applies once per event; the doubled counters are not doubled again by
     the same effect (no recursive/infinite loop). If another replacement effect would also
     apply, the affected player chooses the order; each effect applies once.
   - It applies to counters put by spells, activated abilities, triggered abilities,
     "enters the battlefield with" counters, proliferate, amass, bolster, support, adapt,
     monstrosity, and similar counter-placement events, as long as the placing player is
     Dr. M'Benga's controller and the recipient is a creature that player controls at the
     time. Verify the cost-vs-effect and move-counter edge cases against the CR:
     - counters put as a cost (e.g., "put a -1/-1 counter on this creature: ...") are still
       "put" events and should be doubled;
     - "move a counter" removes and puts; the put portion should be doubled if the other
       conditions hold;
     - loyalty counters on a planeswalker that is currently a creature you control (e.g.,
       animated) are counters on a creature you control and should be doubled.
   - It does not apply to counters on noncreature permanents (charge counters, lore
     counters on a noncreature Saga, loyalty on a noncreature planeswalker), on players
     (poison, energy is not a counter, experience), or on creatures you do not control
     even if you are the one putting them.
   - If Dr. M'Benga leaves the battlefield before the counter event, the effect does not
     apply. If Dr. enters simultaneously with another creature that enters with counters,
     Dr. is not on the battlefield for the replacement check of the simultaneous event, so
     the other creature's counters are not doubled (verify the simultaneous-entry rule).
   - If another "double counters" effect controlled by the same player also applies, the
     affected player orders them; results can be 2x or 4x depending on order and which
     events each replaces. Do not hard-code a single multiplier.
4. **Choices / seat behavior.** There are no choices to make. H sees hexproof icons and
   doubled counter placement. B must use the same counter-placement API, the same
   replacement engine, and the same hexproof check; it must not place counters through a
   separate path that skips the doubling, and it must not target its own hexproof
   creatures with opponent-only restrictions confused.

### Edge cases

- A creature with a single -1/-1 counter has hexproof from Dr. even though the counter is
  detrimental; if its toughness is 0 it dies as a state-based action.
- A creature that gains a counter during resolution of a spell immediately has hexproof for
  any later targeting; a spell already on the stack that targeted it before the counter was
  placed still resolves (targets are locked).
- A creature that loses its last counter loses hexproof immediately; an opponent may then
  target it.
- A board wipe that does not target is unaffected by the hexproof grant.
- An edict/sacrifice effect is unaffected by hexproof.
- If Dr. M'Benga is destroyed in response to a spell that would put counters, the
  replacement no longer applies when that spell resolves.
- If the counter-placement event is replaced by another effect that prevents it entirely
  (e.g., "counters can't be put"), no counters are put and there is nothing to double.
- If the player would put zero counters, the "one or more" condition is false; no
  replacement.
- If an effect puts counters on each of several creatures, the replacement applies to each
  creature separately (each is a separate recipient), and each gets doubled.
- If two Dr. M'Bengas are somehow controlled by the same player (should be prevented by the
  legend rule), the replacement effects would both apply once; do not double twice from a
  single source. If different players each control one, only the placing player's Dr.
  applies.
- Hexproof from Dr. does not protect against "target player" effects, only targeting of the
  creature.
- If Dr. M'Benga is a copy/token copy, both abilities work.
- If Dr. M'Benga is face down, he has no abilities and neither clause applies.

### Shared primitives needed

- **Existing:** basic creature/P-T, single numeric `counters` (insufficient).
- **Missing ([new]):** a typed counter model on permanents and players (named counters,
  +1/+1 and -1/-1 with annihilation); a general replacement-effect engine with
  controller-of-effect semantics, apply-once semantics, and ordering by the affected
  player; a counter-placement API used by every effect; layer-6 ability granting with
  dynamic conditions; enforced hexproof; control tracking; legend rule.

---

## 729. Phenax, God of Deception

- **scryfall_id:** `8dfcb129-4665-40e4-b5cb-a79f3f40ae5c`
- **Mana cost / CMC:** `{3}{U}{B}` / 5
- **Type line:** Legendary Enchantment Creature — God
- **Power/toughness:** 4/7
- **Color / identity / keywords:** black, blue / black, blue / Indestructible, Mill
- **Printing:** BNG 152, mythic
- **Oracle text:**

> Indestructible
> As long as your devotion to blue and black is less than seven, Phenax isn't a creature.
> Creatures you control have "{T}: Target player mills X cards, where X is this creature's toughness."

### Abilities, triggers, statics and choices

1. **Indestructible (static keyword, CR 702.12).** "Can't be destroyed." It prevents
   destruction by damage (lethal damage does not destroy it) and by "destroy" effects. It
   does not prevent:
   - being exiled, bounced, sacrificed, or put into the graveyard by a "put into
     graveyard" effect;
   - being put into the graveyard as a state-based action for having toughness 0 or less
     (that is not destruction; verify the engine's SBA path);
   - the legend rule;
   - being controlled by another player or losing all abilities.
   The keyword is enforced on the permanent regardless of whether Phenax is currently a
   creature (an indestructible enchantment is still indestructible).
2. **Type-changing static ability — devotion to blue and black (CR 700.5, layer 4).**
   - Devotion to blue and black is the total number of blue and black mana symbols in the
     mana costs of all permanents the controller controls. It counts each symbol in each
     permanent's mana cost: `{U}` and `{B}` each count one; `{U/B}` counts one for each
     color (a hybrid symbol is a blue symbol and a black symbol); `{2/U}` counts one;
     phyrexian `{U/P}` counts one; generic `{3}` and colorless `{C}` do not count; `{X}`
     does not count. Tokens that are not copies have no mana cost and contribute zero;
     token copies of cards copy the mana cost and do contribute (verify the copy rules).
   - Phenax contributes its own `{U}` and `{B}` to the count (two symbols) as long as it
     is a permanent the controller controls.
   - The count is dynamic: permanents entering, leaving, changing control, or copying
     change devotion continuously. Recompute derived characteristics whenever the
     battlefield changes; do not cache it.
   - At devotion 0–6, Phenax is **not a creature**; it is a Legendary Enchantment — God.
     At 7 or more, it is a creature as well (Legendary Enchantment Creature — God) and uses
     its printed 4/7.
   - While not a creature: it cannot attack or block, it is removed from combat if it stops
     being a creature, it cannot be targeted by "target creature" effects, it can be
     targeted by "target enchantment"/"target permanent" effects, and it has no combat
     damage or lethal-damage SBA. Its static abilities still function while it is an
     enchantment.
   - If it becomes a creature and then devotion drops below 7, it stops being a creature;
     remove it from combat, stop treating it as a creature for targeting/SBA, and remove
     damage marked on it as appropriate (verify the exact CR behavior for damage marked on
     a permanent that stops being a creature).
   - The ability is a layer-4 type-changing effect, not a "lose all abilities" effect. It
     can be turned off only by removing Phenax's abilities (layer 6) or by changing
     devotion; it does not depend on Phenax being a creature.
3. **Static ability granting an activated ability to each creature you control.**
   - "Creatures you control have `{T}: Target player mills X cards, where X is this
     creature's toughness.`" This is a continuous layer-6 effect that grants each creature
     the controller currently controls an activated ability. It is dynamic: creatures
     entering gain it, creatures leaving/control-changing lose/gain it, and it stops if
     Phenax loses the ability or leaves the battlefield. It works even while Phenax is not
     a creature (the source is the enchantment).
   - The granted ability is an activated ability, not a mana ability (it mills; it does not
     produce mana), so it uses the stack and can be responded to. It costs only `{T}` (tap
     the creature that has the ability).
   - "Target player" — the target may be any player, including the ability's controller and
     any opponent. Hexproof on a player (e.g., "You have hexproof") prevents opponents'
     spells/abilities from targeting that player; the controller can still target
     themselves if legal. Player protection/color interactions must use the source's color
     where the rules require it.
   - "where X is this creature's toughness" — X is the **current toughness of the creature
     that has the ability**, not Phenax's toughness. A 1/1 with the ability mills 1; a
     7/7 mills 7. If the creature's toughness changes after the ability is activated but
     before it resolves, use the toughness at resolution. If the creature has left the
     battlefield, use its last-known toughness. If toughness is 0 or less, X is 0 (and the
     creature is normally already dead by SBA).
   - The creature must be untapped to pay `{T}`. Summoning sickness applies to a creature's
     `{T}` activated ability: a creature that has not been under its controller's control
     continuously since that player's most recent turn began cannot activate it unless it
     has haste. This applies to the granted ability because it is not a mana ability.
   - The ability can be activated at any time the controller has priority, any number of
     times, by any number of different creatures. Each activation is independent and taps
     that creature.
   - If the creature loses the granted ability before activation, it cannot activate it; an
     activation already on the stack still resolves.
   - If Phenax itself is a creature (devotion 7+), it also has the granted ability and can
     tap itself to mill X equal to its own toughness (7). If Phenax is not a creature, it
     does not have the granted ability but still grants it to other creatures.
4. **Mill (CR 701.13).** "Target player mills X cards" means that player puts the top X
   cards of their library into their graveyard. If the library has fewer than X, mill all
   remaining cards; milling from an empty library does not cause a loss (unlike drawing).
   Apply graveyard-replacement effects to each milled card. Milling is not drawing and does
   not trigger draw triggers, but it does trigger "whenever a card is put into a graveyard
   from a library"/"whenever you mill" effects. The milled cards go to the graveyard in the
   order they were on top (or as a group; the engine must not reorder them and then expose
   that order incorrectly).
5. **Choices / seat behavior.** H needs a per-creature "tap to mill" action, a player
   target picker, and an X display based on that creature's toughness. B must use the same
   granted ability and the same mill event; it should mill opponents when profitable
   (especially with large creatures) and must respect summoning sickness and the tap cost.
   Neither seat may use a separate hard-coded Phenax mill.

### Edge cases

- Devotion is recalculated at instant speed: destroying a blue/black permanent can turn
  Phenax from a creature into an enchantment before blockers or damage, and vice versa.
- Phenax's own mana cost contributes 2 to devotion; a deck with several blue/black
  permanents can turn it on and off.
- Hybrid and phyrexian symbols count for devotion; generic and `{X}` do not. Colorless
  permanents contribute zero even if they have colored abilities.
- Tokens that are not copies have no mana cost; token copies copy the mana cost. Verify
  whether a copy of a permanent copies mana cost for devotion.
- If Phenax is not a creature, it still grants the mill ability; a "destroy all creatures"
  effect does not destroy it (it is not a creature and is indestructible anyway).
- If Phenax is not a creature, "target creature" removal cannot target it; "target
  enchantment" removal can, but indestructible stops destroy; exile still works.
- If Phenax stops being a creature while attacking, it is removed from combat and deals no
  combat damage; if it stops being a creature after damage, the damage already dealt
  stays.
- If a creature with the granted ability is a token, it can tap to mill; if it is a
  Vehicle that is currently a creature, it can tap (subject to summoning sickness); if it
  is a noncreature permanent that is not a creature, it does not have the ability.
- A creature with the granted ability that is also summoning sick cannot use it; a creature
  with haste can.
- A creature that is tapped cannot use the ability; a creature with vigilance still taps
  for it.
- If the creature's toughness is modified by +1/+1 counters or Auras, X uses the modified
  toughness. If the creature is destroyed in response, the trigger resolves with
  last-known toughness.
- If the target player has hexproof, the ability cannot target them from an opponent;
  choose another legal player. If the only legal target is the controller, that is legal.
- Milling an opponent with an empty library does nothing and does not cause a loss; milling
  a player with fewer than X cards mills all of them.
- If a milled card has a replacement effect ("if this card would be put into a graveyard
  from your library, exile it instead"), apply it; the card is not in the graveyard and
  mill-count triggers may differ.
- If two Phenax (different controllers) each grant to their own creatures, a creature has
  only its controller's granted ability. If a creature somehow has two instances of the
  same granted ability from different sources, the player chooses which to activate.
- Mill triggers ("whenever you mill one or more cards") fire once per mill event, not once
  per card, unless the trigger says "whenever a card is milled."

### Shared primitives needed

- **Existing:** `cardHasKeyword` recognizes Indestructible/Mill textually; basic mana,
  creatures, combat.
- **Missing ([new]):** a devotion calculator that scans mana costs (including hybrid and
  phyrexian) of permanents; layer-4 type-changing derived characteristics with continuous
  recomputation; layer-6 dynamic ability granting to a filtered set of permanents;
  granted activated abilities that enter the stack with a tap cost and a target player; a
  mill event with library-to-graveyard moves, partial-library handling, and mill triggers;
  player targeting and player hexproof; last-known toughness for X; summoning-sickness
  checks for granted `{T}` abilities; indestructible enforcement; legend rule.

---

## 730. Moonblade Shinobi

- **scryfall_id:** `f4ab7f30-ca75-4656-9738-1d965f18a22d`
- **Mana cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Human Ninja
- **Power/toughness:** 3/2
- **Color / identity / keywords:** blue / blue / Ninjutsu
- **Printing:** MH1 59, common
- **Oracle text:**

> Ninjutsu {2}{U} ({2}{U}, Return an unblocked attacker you control to hand: Put this card onto the battlefield from your hand tapped and attacking.)
> Whenever this creature deals combat damage to a player, create a 1/1 blue Illusion creature token with flying.

### Abilities, triggers, statics and choices

1. **Ninjutsu {2}{U} (CR 702.49) — activated ability from hand.**
   - While this card is in its owner's hand, the controller may activate ninjutsu. Cost:
     `{2}{U}` plus the additional cost **return an unblocked attacker you control to its
     owner's hand**. Effect: put this card onto the battlefield from the hand **tapped and
     attacking**.
   - Timing: the ability functions only while the card is in hand and is activated during
     the combat phase while an attacker is unblocked; the exact step window follows
     CR 702.49b (declare attackers/declare blockers; verify the installed rules text). The
     ability is not a mana ability and uses the stack; the opponent may respond to the
     activation.
   - The returned creature must be an **unblocked attacker you control** at activation. A
     blocked attacker is not legal; a nonattacking creature is not legal. The returned
     creature goes to its owner's hand (not the graveyard). If it is a token, it leaves the
     battlefield and ceases to exist; the cost is still paid (the token cannot actually be
     returned, but the rules handle the zone change). Auras attached to it fall off and are
     put into the graveyard as a state-based action; Equipment stays on the battlefield
     unattached. Counters on the returned permanent cease to exist.
   - Put onto the battlefield **tapped and attacking**. It is attacking the same player,
     planeswalker, or battle the returned creature was attacking (verify CR 702.49c). It is
     not "cast": it can't be countered as a spell, it doesn't trigger "when you cast"
     abilities, and it doesn't trigger "whenever a creature attacks" (it was not declared
     as an attacker). It does trigger "enters the battlefield" abilities. It enters tapped;
     it can deal combat damage that combat if the timing and blocking allow.
   - If the activation is countered (e.g., Stifle), the card remains in hand (it was never
     cast or put onto the battlefield) and the returned creature remains in hand; the mana
     is spent.
   - If the returned attacker is destroyed/removed in response, the cost was already paid;
     the ability still resolves and puts the Shinobi onto the battlefield tapped and
     attacking. If the defending player/planeswalker is gone, the engine must handle the
     "attacking the same defender" edge (verify).
   - The ability can be activated only if the card is in hand and the controller has a
     legal unblocked attacker. A summoning-sick creature can attack only if it has haste or
     has been controlled since the turn began; the returned attacker must already be
     attacking, so this is about the combat state, not the Shinobi.
2. **Combat-damage triggered ability.**
   - "Whenever this creature deals combat damage to a player, create a 1/1 blue Illusion
     creature token with flying."
   - Triggers only on **combat damage** dealt to a **player**; damage to a planeswalker or
     battle does not trigger. If it deals combat damage to two players simultaneously
     (possible with some effects), it triggers once for each player.
   - It triggers in each combat damage step in which it deals combat damage: with first
     strike it can trigger in the first-strike step and again in the regular step if it
     deals damage in both. Double strike likewise triggers twice.
   - Prevented damage is not dealt, so no trigger. Deathtouch/lifelink/trample/infect do
     not change the "combat damage to a player" event (infect still deals damage as poison
     counters but is combat damage).
   - The trigger goes on the stack after combat damage; if the Shinobi leaves the
     battlefield or is destroyed before resolution, the trigger still resolves and creates
     the token. If the trigger is countered, no token.
   - Token: 1/1 **blue** Illusion creature token with **flying**. It is blue, creature
     subtype Illusion, 1/1, flying, no mana cost. It enters under the trigger controller's
     control with summoning sickness; if created after the combat damage step it cannot
     attack that combat (and has no haste).
   - Token creation is a real event: apply token-creation replacements/doublers, and the
     token entering triggers enters-the-battlefield effects.
3. **Choices / seat behavior.** H needs a ninjutsu action during combat with an
   unblocked-attacker picker, showing the card in hand, and the returned creature must be
   removed from combat. B needs a deterministic ninjutsu policy (e.g., swap in the Shinobi
   after an unblocked attacker to get the combat-damage token, or to keep a creature safe)
   and must use the same combat-damage trigger and token creation. Both seats must
   distinguish "put onto the battlefield attacking" from "declared as an attacker."

### Edge cases

- Ninjutsu can be activated only during the legal combat window; it cannot be used in the
  main phase, on an opponent's turn outside combat, or with no unblocked attacker.
- A creature that is attacking but blocked is not unblocked and cannot be returned for
  ninjutsu. A creature that was unblocked but has since been removed from combat is not a
  legal cost.
- If the returned attacker is a token, it ceases to exist; the Shinobi still enters. If the
  returned attacker had counters, the counters cease to exist with the permanent.
- If the returned attacker was enchanted, the Auras go to the graveyard; if it had
  Equipment, the Equipment becomes unattached.
- The Shinobi enters tapped and attacking even though it was not declared; it does not
  trigger "attacks" or "whenever a creature attacks" abilities. It does trigger "enters"
  abilities and "whenever a creature deals combat damage."
- If ninjutsu is used before blockers are declared, the defending player can still block
  the Shinobi (it is an attacking creature). If used after blockers, it is unblocked and
  will deal combat damage (barring other effects).
- If the Shinobi enters attacking a planeswalker, its combat damage goes to the
  planeswalker and does not trigger its "to a player" ability.
- If the Shinobi is removed from combat after entering, it deals no combat damage and does
  not trigger.
- If the combat-damage trigger is copied, each copy creates a token (subject to the same
  source/controller rules).
- If the token creation is replaced (e.g., "create twice as many"), apply the replacement.
- If the player's library is empty? Token creation does not draw, so no loss.
- If the Shinobi is a token copy, it has ninjutsu? A token copy of a card with ninjutsu:
  ninjutsu functions only while the card is in hand; a token is not in hand, so it cannot
  be ninjutsu'd. The token copy still has the combat-damage trigger.
- If the card is in the graveyard/exile, ninjutsu cannot be activated.
- If the returned attacker is the only attacker and the Shinobi enters, combat continues
  with the Shinobi as the only attacker (or among the attackers).
- If the defending player has protection from blue, the Shinobi is still an attacking
  creature; combat damage may be prevented by protection, so no trigger.
- If the Shinobi deals combat damage to a player and that player loses the game from the
  damage, the trigger is still put on the stack in a multiplayer game; in a two-player game
  the game ends and the token is irrelevant.
- If the Shinobi has first strike and deals damage in the first-strike step, the token is
  created after that step; it can block in the same combat? It just entered, is untapped,
  and can block only if it is a creature and the timing allows; in the normal case it is
  created after combat damage and cannot block that combat.
- If the Shinobi itself is blocked, it deals no combat damage to the player (unless it has
  trample), so no trigger.

### Shared primitives needed

- **Existing:** `cardHasKeyword` recognizes Ninjutsu textually; basic combat; a narrow
  token helper (does not support Illusion/flying); `parseCardEffects` would tag a token
  unconditionally from the Oracle text.
- **Missing ([new]):** a hand-zone activated ability (ninjutsu) with an additional cost that
  returns an unblocked attacker; a combat window/priority model for declare attackers and
  declare blockers; the distinction between "declared as an attacker" and "put onto the
  battlefield attacking"; a combat-damage event with per-player, per-step triggering;
  token creation with arbitrary characteristics (1/1 blue Illusion with flying); token
  replacement/doubling; trigger dispatch from a source that may have left; bot ninjutsu
  policy.

---

## Cross-slice primitive summary

These ten cards require the following shared primitives. None should be built as a
separate human-only or bot-only approximation.

1. **Event bus and trigger dispatch.** Cast-spell, enters-the-battlefield, dies/leaves
   with last-known information, beginning of end step, combat damage to a player, and
   spell-cast-from-hand (ninjutsu is not a cast). Needs controller-at-trigger-time,
   optional "may," intervening-if (Book), APNAP/controller ordering, and last-known
   information (Meltstrider, Phenax's X, Moonblade).
2. **Stack and priority.** Real priority windows for instants, flash, activated abilities,
   modal spells and ninjutsu; LIFO resolution; countering spells; responding to triggers;
   the all-targets-illegal fizzle rule; per-mode target tracking; copies of spells and
   abilities; "put onto the battlefield attacking" is not a cast.
3. **Layers and continuous effects.** Layer 4 type-changing (Phenax devotion), layer 6
   ability adding/removing (Plumecreed Escort's hexproof grant, Book's grant, Phenax's
   grant), layer 7c P/T modification (Ebony Treefolk), durations until end of turn,
   indefinite grants,
   timestamp ordering, and source/control dependence.
4. **Replacement effects.** "Instead" effects (Dr. M'Benga's counter doubling, damage
   prevention, "would die → exile," token doublers), apply-once semantics, controller-of-
   effect semantics, and the affected player choosing the order when several apply.
5. **Typed counter model.** A map of named counters per permanent and per player, with
   +1/+1 and -1/-1 annihilation, loyalty, poison, enlightened, keyword counters, and the
   "has a +1/+1 counter" query for triggers. The single numeric `counters` field is
   insufficient for Dr. M'Benga, Meltstrider and Book.
6. **Targeting engine.** Classes: spell, creature, attacking creature, creature you
   control, Angel permanent, player, one-or-two, and per-mode targets; legality on cast and
   resolution; "same object not twice"; hexproof, shroud, protection, ward, player
   hexproof; control rechecks; illegal-target fizzle.
7. **Combat engine.** Attacking/blocked/unblocked state that persists through the combat
   phase; flying/reach; "attacking creature" target class; remove-from-combat; combat damage
   events with first/double strike; "declared as attacker" vs "put onto the battlefield
   attacking"; summoning sickness for `{T}` abilities; ninjutsu's unblocked-attacker cost.
8. **Activated abilities.** General activation with mana + tap + exile-self + additional
   costs; no-tap pump (Ebony), sorcery-only (Book), hand-zone ninjutsu, granted abilities
   (Phenax), responses, and countering the ability.
9. **Mana payment.** `{B}{G}` two distinct pips, `{W}{W}{W}`, `{1}{U}`, `{2}{U}`,
   `{3}{U}{B}` and generic; colored pip requirements; no payment for ninjutsu's put (it is
   not a cast); cost payment is not a "put counters" replacement issue unless a cost puts
   counters (Dr.).
10. **Zone and object model.** Owner vs controller; hand as an activatable zone for
    ninjutsu; library-to-graveyard mill; battlefield-to-hand return; dies vs exile vs
    command zone; tokens ceasing to exist; attachments falling off; counters ceasing on
    zone change; legend rule.
11. **Library and hidden information.** Mill top X (partial library, no loss on empty);
    draw with deck-out loss; reveal/top-card manipulation is not in this slice but the
    same library object must support it; token/draw replacement.
12. **Life and win/loss engine.** Cumulative life gained this turn (Book); life totals,
    poison, commander damage, empty-library loss; "can't lose"/"can't win" static effects;
    a game state where no player can lose or win must not crash.
13. **Per-turn bookkeeping.** Life gained this turn (Book), summoning-sickness tracking,
    "until end of turn" durations, damage marked until cleanup, and phase/step transitions.
14. **Token creation.** Arbitrary token definitions (3/3 white Angel with flying; 1/1 blue
    Illusion with flying), token copies, token replacement/doubling, and token zone rules.
15. **Devotion and derived characteristics.** Count colored mana symbols (including
    hybrid/phyrexian) of controlled permanents; recompute continuously for layer 4.
16. **Both-seat parity.** One resolver for the human inspector/table and the bot. Bot
    policies are needed for: target selection (Plumecreed, Breath, Immolating), mode
    selection (Amazing Acrobatics), ninjutsu swaps (Moonblade), counter placement (Dr.),
    mill activation (Phenax), end-step/token use (Book), and pump (Ebony). The bot must not
    reuse `parseCardEffects` tags as resolution and must not approximate keywords such as
    hexproof, flying, indestructible or landwalk with text checks.

## Verification note

For each card, `verified` requires behavioral tests for both seats covering the abilities,
choices, timing and edge cases listed above, not merely a parser match. In particular, the
following are currently only text tags or partial approximations and must not be counted as
support: `parseCardEffects` for damage/destroy/draw/token/counter-spell; `getTargetingSpec`
for generic destroy/damage; `cardHasKeyword` for Flying/Flash/Indestructible/Ninjutsu/Mill;
the single numeric `counters` field; and the immediate `applyEffectsBatch` path. The ten
rows in this slice stay `pending` until that implementation and those tests exist.
