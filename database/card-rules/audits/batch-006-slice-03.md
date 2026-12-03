# Batch 006 — Slice 03 audit

Source rows 521–530 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data (Oracle text, type line, mana cost, power/toughness, printing, keywords)
was read from `storage/app/database.sqlite` (table `cards`, read-only) by
`scryfall_id` using a Node `node:sqlite` script kept outside the project.

This is an audit only. No app code was changed and the ledger was not modified.
`pending` in the ledger only means "no complete verification recorded"; it does not
imply the card is unsupported. An audit is not an implementation and is not
verification.

Batch 6, slice 3 = rows 521–530:

| Row | Batch | Name | scryfall_id | Printing |
| --- | --- | --- | --- | --- |
| 521 | 6 | Obelisk of Naya | `df6317b0-15fd-4924-9302-41bed2354546` | ALA #216 |
| 522 | 6 | Coast Watcher | `6bbbc67d-99d0-4277-a8f2-64509e59ec00` | SCG #30 |
| 523 | 6 | Spine of Ish Sah | `fe28640d-a030-4da4-882d-87b6e1678bbd` | MOC #383 |
| 524 | 6 | Ancient Den | `d9a7b0f6-97f9-4937-865c-e25c142c3ed7` | EOC #148 |
| 525 | 6 | Goblin Cruciverbalist | `b90bd23d-0f0f-41d7-ba12-776f012714f7` | UNF #110 |
| 526 | 6 | Park Bleater | `711784fe-e36b-44ac-bbcc-c29921e231f3` | UNF #21 |
| 527 | 6 | Research the Deep | `927bab71-a208-4ff2-b6c9-51b63468db38` | MOR #46 |
| 528 | 6 | Zephyr Boots | `4d0566fd-3775-48f1-ba22-6e659558c3d3` | STX #261 |
| 529 | 6 | Angel of Destiny | `9897074a-0ac4-4d1a-9aac-e77830cc5c78` | ZNR #2 |
| 530 | 6 | Thunderclap | `b3f8c5ee-2179-4c05-adc9-0b66d02b59ad` | MMQ #219 |

Legend: **H** = human seat, **B** = bot seat. A requirement is satisfied for 100%
support only when both seats resolve it through the same shared resolver; a
human-only inspector path or a bot-only approximation is not enough. Existing
capability noted below (from the tree at audit time): a tabletop zone model
(`library`/`hand`/`battlefield`/`graveyard`/`exile`/`commandZone`), a manual
`StackItem` stack, `parseManaCostDetailed`/`canPayMana`/`spendMana`, regex
`parseCardEffects`/`parsePhaseTriggers`/`getTargetingSpec`, the per-card modules
under `resources/js/lib/cardRules/`, and a bot limited to four hard-coded spell
effects plus `damage_you`/`remove_your_permanent` events. `[new]` = absent;
`[partial]` = only a card-specific or seat-specific approximation exists today;
`[exists]` = usable as-is or nearly so.

---

## 521. Obelisk of Naya

- **scryfall_id:** `df6317b0-15fd-4924-9302-41bed2354546` (ALA #216, common)
- **Mana cost / CMC:** `{3}` / 3
- **Type line:** Artifact
- **Color identity:** G, R, W
- **Oracle text:**

> {T}: Add {R}, {G}, or {W}.

### Abilities, triggers, statics and choices

1. **Mana ability — `{T}: Add {R}, {G}, or {W}`.**
   - It is an activated **mana ability**: no target, does not use the stack, cannot
     be responded to, and resolves immediately. It can be activated any time the
     controller has priority (including while paying a cost), subject to normal
     mana-ability restrictions.
   - Cost is only tapping this artifact. The artifact must be untapped. No mana is
     paid. A noncreature artifact has no summoning sickness, so it can be used the
     turn it enters (if untapped). If the permanent is animated into a creature
     without haste, the tap cost becomes summoning-sick-restricted like any other
     `{T}` cost of a creature.
   - **Choice at activation:** choose exactly one of red, green, or white, and add
     exactly one mana of that color. This is not "add {R}{G}{W}" and not "add one
     mana of any color"; black, blue, and colorless are illegal choices.
   - The ability is one ability with three legal outputs; each activation is a
     separate, independent tap. Multiple activations in a turn need untaps in
     between (e.g., an untap effect).
   - The produced mana enters the controller's mana pool and empties normally at
     the end of the step/phase. Tapping for the ability while a spell is being cast
     is legal and does not pass priority.
   - Because it is a mana ability, it cannot be targeted or countered (e.g.,
     Stifle cannot target it) and does not use the stack.
2. **Static type facts.** Colorless artifact permanent, CMC 3, no other abilities,
   no ETB trigger, no enters-tapped text. It is not a creature or land. It is
   destroyed by artifact removal, counts for artifact counts, and can be sacrificed
   to "sacrifice an artifact" costs.
3. **Choices:** only the per-activation color choice. There is no hidden
   information and no target.

### Edge cases

- The turn it enters it can be tapped immediately (artifacts are not summoning
  sick). This must be true for both seats.
- If the artifact is tapped by any effect, the ability is illegal until untapped.
- If it is animated into a creature (continuous effect) without haste and entered
  this turn, the `{T}` mana ability is illegal that turn; the implementation must
  consult effective creature-ness, not the printed type line.
- If the player controls two Obelisks, each produces one mana per tap; the color
  choice is per activation, so the two can choose different colors.
- Mana of the chosen color remains in the pool even if unused and empties at the
  end of the current step/phase; the choice is not refundable.
- If an effect says the player cannot activate mana abilities at that moment, the
  ability is illegal even if untapped.
- The card's color identity is G/R/W for deck construction, but the permanent is
  colorless; color-based effects on the permanent see colorless.

### Shared primitives needed

- **[partial]** `getTapAbilityMana(card)` parses `{T}: Add {R}, {G}, or {W}`, but its
  own comment says an "or" choice is collapsed to the **first** symbol, so it
  returns only `{R}`. H currently gets red only; the human player cannot choose
  green or white.
- **[new]** a structured tap-mana spec for "add exactly one mana of one of a fixed
  color set": legal outputs, a required single-color choice, and activation
  legality (untapped, effective creature-ness + summoning sickness, mana-ability
  timing). It must not reuse the collapsed `getTapAbilityMana` path.
- **[new]** B mana production from this permanent: `productionOptions` falls
  through to `getChosenManaOptions`, which is name-keyed and returns `[]` for
  Obelisk, so the bot currently cannot tap it at all. Add a generic/structured
  source so `availableMana` and `payMana` see its three colors.
- **[new]** one shared activation resolver used by H and B, including the color
  choice and the "add one" amount. A separate bot-only rule is not acceptable.
- **[new]** bot color-choice policy: choose the color the pending cost still needs,
  not a fixed color; must work when paying a colored cost across several sources.
- **[exists]** mana pool, `parseManaCostDetailed`, `canPayMana`/`spendMana`,
  `canActivateTapAbility`, `isPermanentCard`, zones and the tap state on
  `CardInstance`.
- **[partial]** `activateFixedMana`/`activateChosenMana`/`activateFilteredMana` are
  all card-name allowlists; Obelisk must be added through the shared structured
  resolver rather than a fourth allowlist.

---

## 522. Coast Watcher

- **scryfall_id:** `6bbbc67d-99d0-4277-a8f2-64509e59ec00` (SCG #30, common)
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Creature — Bird Soldier
- **Power / toughness:** 1 / 1
- **Oracle text:**

> Flying, protection from green

### Abilities, triggers, statics and choices

1. **Flying (static keyword ability).**
   - Can't be blocked except by creatures with flying or reach. This is a blocking
     restriction on the attacker, checked at block declaration: a ground creature
     cannot be declared as a blocker for Coast Watcher; a creature with flying or
     reach can.
   - Flying is also a characteristic that other effects can read (e.g., "creatures
     with flying get +1/+1", "target creature with flying"). The printed keyword is
     in `Card.keywords` and in the Oracle text.
   - The evasion applies regardless of which seat controls Coast Watcher. For B it
     matters both when B attacks with it and when B blocks with it against an
     opponent's flyer; for H the same.
2. **Protection from green (static ability, quality = green).** Protection is a
   static ability with four independent restrictions/effects ("DEBT"):
   - **D — Damage prevention.** All damage that would be dealt to Coast Watcher by
     a **green source** is prevented, including combat damage from green
     creatures, noncombat damage from green spells/abilities, and fight damage.
     This is a prevention/replacement effect at the damage event, not a
     toughness change.
   - **E — Enchant/Equip restriction.** It can't be enchanted by green Auras and
     can't be equipped by green Equipment. If a green Aura or green Equipment is
     already attached when it gains protection, the attachment becomes illegal and
     is removed as a state-based action (the Aura goes to its owner's graveyard;
     the Equipment becomes unattached and stays on the battlefield).
   - **B — Blocking restriction.** It can't be blocked by green creatures. This
     stacks with flying: a green flyer still can't block it.
   - **T — Targeting restriction.** It can't be the target of green spells and
     can't be the target of abilities whose source is green. This uses the
     **source's color**, not the color of the ability (abilities have no color), so
     a colorless ability of a green permanent is still a green-source ability.
   - "Green" is a property of the source: a multicolored source that includes green
     counts; a colorless source does not. The check is on the source's current
     color at the relevant moment (targeting, damage, blocking, attachment).
   - Protection does **not** stop: untargeted "destroy/exile all" effects,
   -X/-X from an untargeted effect, sacrifice, being counted, being blocked by a
     colorless creature, or damage from a colorless source. It also does not stop
     a green creature from being declared as an attacker (only blocking).
   - If Coast Watcher loses protection (e.g., loses all abilities), all four
     effects stop; if it gains protection later in a turn, they start immediately.
3. **Static type facts.** Creature — Bird Soldier, 1/1, blue. It is a creature for
   summoning sickness, combat, toughness/damage, and creature removal. It has no
   ETB trigger and no activated abilities.
4. **Choices:** none. Protection and flying create no player choice; they only
   restrict what the opponent may legally do.

### Edge cases

- If Coast Watcher is blocked by a green creature, the block is illegal; the
  defending player must choose a legal blocker or none. A green creature with
  reach/flying still can't block it.
- If a green Aura is attached before protection is gained, the Aura is put into its
  owner's graveyard as a state-based action when protection appears. A green
  Equipment just becomes unattached.
- If a green spell targets it and it gains protection in response, the target is
  illegal when the spell tries to resolve; the spell doesn't resolve (it is removed
  from the stack). The same applies to a green-source ability.
- Green damage that is already on the stack as an effect resolves with prevention;
  damage that is not green (e.g., from a colorless artifact) still applies.
- Protection from green does not prevent combat damage from a colorless creature
  even if that creature is controlled by a player whose commander is green.
- If the source's color changes between targeting and resolution, target legality
  is checked at targeting announcement (and again at resolution for "illegal
  target"), while damage prevention checks the source's color when damage would be
  dealt.
- A green "destroy target creature" is illegal; a green "destroy all creatures" is
  legal and kills it (protection doesn't stop untargeted destruction).
- A green "target creature gets -5/-5" is illegal; a green "all creatures get
  -5/-5" applies (untargeted, not damage).
- Multiple instances of protection from green are redundant.
- If Coast Watcher is a token or a copy with the same Oracle text, the same
  restrictions apply.
- If the defending player has only green creatures, nothing can block it; combat
  damage is dealt unblocked.
- If the card is somehow both green and has protection from green (e.g., a color
  change effect), it can still be blocked by itself? Color-changing is possible;
  the restrictions still use current colors of other objects.

### Shared primitives needed

- **[partial]** `cardHasKeyword(card, 'Flying')` detects the keyword; nothing else
  implements flying as an evasion rule. `defendAgainst` (B) and the H combat path
  ignore flying when choosing/declaring blockers, so any creature can currently
  block a flyer. `runCombat` uses `hasKeyword(p.key, 'flying')` only as a heuristic
  for choosing attackers, not as a blocking rule.
- **[new]** a null-space static-ability model for protection with four query
  operations: `canBeTargetedBy(source)`, `canBeDealtDamageBy(source)`,
  `canBeBlockedBy(creature)`, `canBeAttachedTo(permanent)`. The same model must
  answer for both seats.
- **[new]** a shared color-of-source resolver: spell color, permanent color, and
  ability-source color, with multicolor and colorless handling, and agreement with
  the catalog's `colors` field (comma/letter format must be parsed consistently).
- **[new]** a damage-event choke point (combat and noncombat) that applies
  prevention/replacement before life loss/marked damage, so protection is not
  duplicated in each damage path.
- **[new]** combat evasion in both models: block declaration must reject illegal
  blockers (flying/reach, protection) for H and B, and the defender AI must know
  which blocks are legal.
- **[new]** state-based actions for illegal attachments (Aura to graveyard,
  Equipment unattached) and a continuous-effect recalculation when protection is
  granted/lost.
- **[new]** target-legality filtering shared by `getTargetingSpec`/the pending-target
  flow (H) and the bot's threat/target selection (B), including protection,
  hexproof, and shroud.
- **[exists]** `keywords` field, `cardHasKeyword`, `Card.colors`, type line,
  `CardInstance` battlefield/tapped state.

---

## 523. Spine of Ish Sah

- **scryfall_id:** `fe28640d-a030-4da4-882d-87b6e1678bbd` (MOC #383, rare)
- **Mana cost / CMC:** `{7}` / 7
- **Type line:** Artifact
- **Oracle text:**

> When this artifact enters, destroy target permanent.
> When this artifact is put into a graveyard from the battlefield, return it to its owner's hand.

### Abilities, triggers, statics and choices

1. **ETB triggered ability — "When this artifact enters, destroy target
   permanent."**
   - Triggers on entering the battlefield by any path: cast, reanimated, flickered,
     or entering as a token/copy. It is a triggered ability, so it goes on the
     stack after the artifact is on the battlefield; players can respond.
   - **Target is chosen when the ability is put on the stack**, not at resolution.
     The target is **any permanent** on any battlefield: artifact, creature,
     enchantment, land, planeswalker, or battle. Lands and noncreature permanents
     are legal, unlike the current restricted spell-target helper.
   - The artifact may target **itself** (it is a permanent on the battlefield when
     the trigger is put on the stack). Since it is itself a permanent, there is
     always at least one legal target.
   - Resolution destroys the target. Destroy is not sacrifice: indestructible
     survives; regeneration/replacement effects apply; a "destroy" effect doesn't
     exile, so dies-triggers of the destroyed permanent see graveyard.
   - If the target is illegal at resolution (left the battlefield, gained
     protection/hexproof/shroud, or otherwise became an illegal target), the
     ability is removed and does nothing.
   - If Spine of Ish Sah leaves the battlefield before the ETB trigger resolves,
     the trigger still resolves normally (the ability on the stack is independent
     of its source) and destroys its target — unless the target was Spine itself,
     in which case the target is gone and the ability does nothing.
   - If the artifact spell is countered, it never enters and there is no trigger.
2. **Leaves-the-battlefield ("dies") triggered ability — "When this artifact is put
   into a graveyard from the battlefield, return it to its owner's hand."**
   - Trigger event is exactly **battlefield → graveyard**. It triggers when the
     artifact is destroyed, sacrificed, put into the graveyard for lethal damage
     (if animated), or moved there by an effect. It does **not** trigger when it
     moves from the battlefield to exile, hand, library, or command zone, and does
     **not** trigger when it moves to the graveyard from any other zone (discarded,
     milled, countered as a spell).
   - The trigger goes on the stack **after** the artifact is already in the
     graveyard, so players can respond (e.g., exile the graveyard).
   - Controllers: the trigger's controller is the artifact's controller at the
     moment it left the battlefield (last known information). The card returns to
     its **owner's** hand, not the controller's.
   - Resolution returns the card from the graveyard to its owner's hand. If the
     card has left the graveyard before resolution (exiled, or returned by another
     effect), the ability does not find it and does nothing.
   - A token copy that dies triggers, but the token ceases to exist before the
     trigger resolves, so nothing is returned.
   - If the artifact is a commander and its owner chooses to put it into the
     command zone instead of the graveyard, it never reaches the graveyard and this
     trigger does not fire.
   - The return is mandatory, not optional.
3. **Static type facts.** Colorless artifact, CMC 7, no other abilities and no
   enters-tapped text. It is a permanent, not a creature or land. It can be
   destroyed, exiled, sacrificed, or bounced like any artifact.
4. **Choices:** whether/which target for the ETB (must choose a legal permanent if
   one exists; it always does, itself); no choice for the dies trigger. In
   multiplayer the target can belong to any player.

### Edge cases

- Targeting itself with its own ETB: destroy resolves, Spine goes to the graveyard,
  its dies trigger triggers and returns it to its owner's hand. This is a legal,
  common line and must not be blocked by "can't target itself" logic.
- If the target has indestructible, the destroy does nothing (it is not exiled or
  sacrificed); Spine remains.
- If the target is a planeswalker/battle, destroy removes it (loyalty/defense is
  irrelevant to destroy).
- If the ETB trigger is countered (e.g., Stifle) the destroy does not happen, but
  the artifact stays and its dies trigger is unaffected.
- If the ETB trigger is copied, each copy has its own target (copy target choice
  rules apply); the copies resolve separately.
- If a replacement effect would send Spine to exile instead of the graveyard (e.g.,
  "if it would die, exile it instead"), the dies trigger never triggers.
- If Spine is bounced to hand from the battlefield, no dies trigger (hand is not
  the graveyard).
- If Spine is sacrificed as a cost, the dies trigger still triggers (cost
  sacrifice is a battlefield→graveyard move).
- If the graveyard is exiled in response to the dies trigger, the card is not
  returned (it can't be found); the ability does nothing.
- If two Spines die, each returns itself.
- If the owner and controller differ (control-change effect), the card still goes
  to the owner's hand.
- If Spine is a copy of a card that isn't a token, it is still a card and returns
  to its owner's hand; a token copy ceases to exist.
- If the artifact enters and its ETB targets a permanent that is then sacrificed in
  response, the target is illegal and the destroy does nothing.
- If the ETB trigger destroys a permanent that itself has a dies trigger, that
  trigger goes on the stack after the current trigger/ability finishes resolving
  (APNAP order for simultaneous triggers).

### Shared primitives needed

- **[new]** a generic triggered-ability engine (enters-the-battlefield and
  leaves-the-battlefield/dies triggers) with put-on-stack target selection,
  APNAP ordering, responses, and resolution.
- **[new]** a zone-change event bus that carries the exact from/to zones and
  last-known controller/owner, so "battlefield→graveyard" (dies) is distinct from
  other zone changes.
- **[new]** a destroy resolver over arbitrary permanents (not just creatures) with
  indestructible, regeneration, and replacement hooks.
- **[new]** self-return from graveyard to owner's hand, including card identity and
  a "card left the graveyard" check at resolution.
- **[new]** self-targeting legality (the artifact can target itself) and
  revalidation of all targets at resolution.
- **[new]** optional commander-zone replacement applied during a
  battlefield→graveyard move, and a rule that a replaced zone change suppresses the
  graveyard trigger.
- **[partial]** `parseCardEffects` regex-matches "destroy target permanent" and
  produces a `destroy_or_exile_target` effect, but `applyEffectsBatch` only logs it;
  `getTargetingSpec` returns `null` for artifacts, so there is no ETB targeting
  path for permanents, and permanents' Oracle text is otherwise treated as an ETB
  batch at cast time.
- **[exists]** zone arrays (`graveyard`, `exile`, `hand`, `battlefield`),
  `isPermanentCard`, `removeOwnPermanent`, stack model. These need to be extended,
  not duplicated.

---

## 524. Ancient Den

- **scryfall_id:** `d9a7b0f6-97f9-4937-865c-e25c142c3ed7` (EOC #148, common)
- **Mana cost / CMC:** none / 0
- **Type line:** Artifact Land
- **Color identity:** W
- **Oracle text:**

> {T}: Add {W}.

### Abilities, triggers, statics and choices

1. **Dual card types: artifact AND land (static, continuous).**
   - It is played as a **land drop**, not cast: no mana cost, no spell, no
     "cast" trigger, one land per turn (unless another effect allows more), enters
     the battlefield untapped. It cannot be countered as a spell.
   - As a **land** it: counts for land counts, can be targeted by land removal, can
     be sacrificed to "sacrifice a land" costs, is a land permanent for landfall
     and "whenever a land enters" triggers, can be found by "search for a land"
     effects, and is affected by "lands you control" effects.
   - As an **artifact** it: counts for artifact counts (affinity, metalcraft,
     improvise, "number of artifacts"), can be targeted by artifact removal, can be
     sacrificed to "sacrifice an artifact" costs, and can be found by "search for
     an artifact card" effects.
   - It is colorless (the permanent has no colors) even though it produces white
     mana; its color identity is W for deck construction.
   - It has **no basic land type and no land subtype at all** ("Artifact Land"
     only). Therefore "search for a basic land", "search for a Plains/Forest/...",
     and effects that count basic land types cannot find or count it; "search for
     an artifact card" and "search for a land card" can.
   - It is a nonbasic land (no "basic" supertype).
   - If an effect animates it into a creature (e.g., "artifacts you control are
     0/0 creatures"), it becomes an artifact creature land; it then has summoning
     sickness, its `{T}` ability is summoning-sick-restricted, and its P/T is
     whatever the effect sets (printed P/T is none, so typically 0/0 unless the
     effect grants values).
2. **Mana ability — `{T}: Add {W}`.**
   - Activated mana ability, no target, does not use the stack, resolves
     immediately; can be activated while paying costs. Cost is tapping it; it must
     be untapped. No summoning sickness while it is not a creature, so it can be
     used the turn it is played (it enters untapped).
   - Produces exactly one white mana, no choice.
   - If animated into a creature without haste on the turn it entered, the `{T}`
     ability is illegal that turn (creature summoning sickness applies to `{T}`
     costs, including mana abilities).
3. **Static facts.** No ETB trigger, no enters-tapped text, no other abilities, no
   choices.
4. **Choices:** none (only the implicit choice to tap it for mana).

### Edge cases

- "Destroy target artifact" and "destroy target land" both kill it; "destroy
  target nonartifact permanent" and "destroy target nonland permanent" both cannot
  target it. Implementations that model only one card type will get one of these
  wrong.
- "Search your library for a basic land card" cannot find it; "search for a land
  card" can; "search for an artifact card" can; "search for a Plains" cannot.
- It can be sacrificed to either "sacrifice an artifact" or "sacrifice a land"
  costs; it is one permanent that satisfies both kinds of cost.
- It counts once for artifact counts and once for land counts simultaneously.
- It is colorless; effects that care about colored permanents do not see it.
- If an effect turns it into a basic land type (e.g., "target land becomes a
  Plains"), it can then be found by Plains search effects and loses/gains the
  associated mana ability per that effect's wording.
- If an effect makes all nonbasic lands Mountains (e.g., Blood Moon-style), the
  type-changing interaction must be resolved by the shared continuous type layer;
  the implementation must not simply key on the printed type line.
- If it is destroyed, it is an artifact card and a land card in the graveyard;
  artifact recursion and land recursion can both return it.
- It cannot be a commander (no legendary creature type), but it can be in a
  Commander deck; its color identity is W.
- If a spell says "destroy target permanent that's one or more colors", it cannot
  target it (colorless).
- If a spell says "destroy target colorless permanent", it can target it.
- If it is a token copy, it is still an artifact land and has the same types.

### Shared primitives needed

- **[partial]** `isPermanentCard`/`playFromHand`/`isLand` use substring checks on
  the type line; a land is detected and played correctly, and the bot's `isLand`
  check likewise works. But artifact-ness is only used for Equipment/artifact
  cards, not as a general type predicate.
- **[new]** a first-class card-type **set** on permanents and cards (artifact,
  creature, enchantment, land, planeswalker, battle, instant, sorcery) with query
  helpers used by targeting, sacrifice costs, search, counts, combat, and bot
  heuristics. This card makes the "both artifact and land" case explicit.
- **[new]** basic-land and land-subtype queries (including "no subtype" and
  type-changing effects) so searches and counts are correct.
- **[new]** artifact-count and land-count queries over the battlefield for other
  cards' effects and cost reductions.
- **[new]** land-play vs cast distinction that survives dual types (already
  partially handled by `isLand`, but must not treat an artifact land as castable).
- **[exists]** `entersTappedInfo` (returns untapped here), mana pool,
  `getTapAbilityMana` (parses `{T}: Add {W}` correctly), `canActivateTapAbility`,
  bot `getBotLandManaColors` (parses the same line correctly).
- **[new]** the same mana-ability resolver used by H and B so the land's mana
  cannot diverge between seats.

---

## 525. Goblin Cruciverbalist

- **scryfall_id:** `b90bd23d-0f0f-41d7-ba12-776f012714f7` (UNF #110, rare)
- **Mana cost / CMC:** `{2}{R}` / 3
- **Type line:** Creature — Goblin Wizard Guest
- **Power / toughness:** 1 / 4
- **Oracle text:**

> Haste
> When this creature enters, create a colorless artifact token named your choice of A, E, I, O, or U.
> Whenever this creature attacks, using the first letters of the names of permanents you control, spell a word you haven't spelled this game. It gets +1/+0 until end of turn for each letter in that word.

### Abilities, triggers, statics and choices

1. **Haste (static keyword).**
   - It can attack and use `{T}` abilities on the turn it enters; summoning
     sickness does not apply. Combat and tap costs must consult effective haste.
2. **ETB triggered ability — "When this creature enters, create a colorless
   artifact token named your choice of A, E, I, O, or U."**
   - Triggers on entering the battlefield by any path (cast, reanimation,
     flicker, token copy). Goes on the stack after it is on the battlefield.
   - **Choice at resolution:** one of the five letters A, E, I, O, U. It is not a
     target; the choice is made as the trigger resolves. The other players learn
     the choice when the token appears.
   - Create **one** colorless artifact token whose **name** is the chosen letter.
     It has no other card types, no creature type, no abilities, no mana cost, and
     no power/toughness; it is a permanent (artifact) named, e.g., "A".
   - The token is created under the controller's control. It can later be used as
     a letter source for the attack trigger (first letter of its name), and it can
     be sacrificed/destroyed/counted as an artifact.
   - If the trigger is countered/stifled, no token and no choice.
   - Only one token and one letter per entering.
3. **Attack triggered ability — "Whenever this creature attacks, using the first
   letters of the names of permanents you control, spell a word you haven't spelled
   this game. It gets +1/+0 until end of turn for each letter in that word."**
   - Trigger: this creature is **declared as an attacker** (not "put onto the
     battlefield attacking"; that is attacking but was not declared). It goes on
     the stack after attackers are declared, before blockers. It triggers once per
     attack declaration (each combat/extra combat phase).
   - **Resolution choices:** choose an ordered list of **permanents you control**
     and take the first letter of each name, in that order, to form a word. Each
     permanent contributes exactly one letter and can be used once; the letters
     must exactly spell the word (no skipping, adding, or reordering after the
     fact). The permanents can be any card type (lands, artifacts, creatures,
     enchantments, planeswalkers, tokens) and any name beginning with a letter.
   - The word must be a **valid word** (the Unfinity "spell a word" mechanic uses a
     dictionary/word list) and must **not have been spelled earlier in this game**
     by that player. Track a per-player, per-game set of spelled words
     (case-insensitive, exact string). Multiple copies of this card share the
     player's record; the record persists across turns and combats.
   - If no valid, not-yet-spelled word can be formed, the ability resolves and does
     nothing. If at least one can be formed, the player must spell one (the ability
     is mandatory when able); the player chooses which word/which permanents.
   - **Pump:** Goblin Cruciverbalist gets +1/+0 until end of turn for each letter in
     the word (word length N → +N/+0). This is a temporary continuous effect that
     expires in cleanup, is independent of the ETB token, and stacks with +1/+1
     counters and other pumps. If the creature has left the battlefield before
     resolution, the pump has no object to affect (the ability still resolved).
   - If a word can be formed only using a permanent that has left the battlefield
     or changed control before resolution, it is not available at resolution
     (choices are made at resolution from current permanents you control).
   - The ability is not a mana ability and uses the stack; opponents can respond
     (e.g., remove permanents) before the choices/pump.
4. **Static type facts.** Creature — Goblin Wizard Guest, 1/4, red. It is a
   creature for summoning sickness (negated by haste), combat, damage, and removal;
   it has no other abilities.
5. **Choices:** ETB letter (A/E/I/O/U); attack word and which permanents supply
   each letter; whether that word has already been spelled (validated, not a free
   choice). No targets.

### Edge cases

- The token named "A" or "I" can supply a one-letter word ("A", "I"). A player with
  only one permanent whose name begins with a vowel can still spell one.
- A permanent with a name that begins with a non-letter (digit, punctuation,
  underscore) cannot supply a letter and cannot be used.
- The same permanent cannot supply two letters. A player cannot use two permanents
  with the same name to count as one letter twice unless the word actually needs
  two identical letters (then two distinct permanents with that initial are
  needed).
- "AT" and "TA" are different words; spelling one does not forbid the other, but
  the exact string must not repeat. A previously spelled word is forbidden even if
  supplied by different permanents.
- If the creature attacked, the trigger is put on the stack even if the player has
  no possible word; the ability then does nothing. It is not skipped at trigger
  time unless the trigger condition fails.
- If the creature is removed before the attack trigger resolves, the ability still
  resolves; the player may still spell a word (the record can be updated) but there
  is no creature to pump. Define this consistently; do not silently fizzle the
  ability (it has no targets).
- If the creature's power is changed by the pump, the pump is +1/+0 per letter,
  not a counter; it is removed at end of turn and does not interact with
  proliferate.
- Double strike does not double this attack trigger (it triggers on attack
  declaration, not on damage).
- Multiple attack phases (extra combats) produce additional triggers; each may
  spell a new word, but a word spelled earlier in the game (including earlier in
  the same turn) cannot be repeated.
- If a permanent's name changes (e.g., a name sticker or copy effect), use its
  current name at resolution. Face-down permanents have no name and cannot
  contribute.
- If the player controls permanents they own but another player controls? "you
  control" is control, not ownership; control-changing effects matter. The
  token/permanents must be controlled by the player at resolution.
- The ETB token is colorless and named a letter; if an effect cares about artifact
  tokens or about names, it must see the chosen name.
- If the word is invalid according to the product's dictionary, the game state must
  not accept it; this is a hard validation, not a suggestion.
- Unfinity legality: the catalog does not encode acorn/eternal legality. The deck
  layer must use format-pool data and, if the product does not implement the
  "spell a word" mechanic, must explicitly refuse the card rather than silently
  approximate it.

### Shared primitives needed

- **[new]** token creation with an arbitrary chosen **name** and otherwise no
  characteristics, colorless, artifact type only. `buildTokenCard` currently only
  builds Treasure and a white Spirit Soldier and derives the type/name from the
  card name; it cannot create "artifact token named A".
- **[new]** resolution-time choice UI (choose one of N letters) for H, plus a B
  policy; the choice is not a target and happens at resolution.
- **[new]** attack-declaration trigger event for H and B (distinct from "attacking"
  and "put onto the battlefield attacking").
- **[new]** a dictionary/word-list dependency, a word spinner/validator, and a
  per-player per-game set of spelled words. Without a word source, 100% support is
  impossible; the product must define its dictionary and dispute behavior.
- **[new]** first-letter extraction from permanent names with the "each permanent
  used once" constraint, and a solver/UI that offers legal words rather than
  letting the player enter arbitrary text without validation.
- **[new]** temporary `+N/+0` until-end-of-turn continuous effects (the current
  model only has a single `counters` integer for +1/+1), with cleanup expiry and
  correct interaction with counters and other pumps.
- **[new]** triggered-ability resolution with non-target choices and an effect
  that can apply to a source that may have left the battlefield.
- **[new]** format-pool/acorn classification for Unfinity cards, or an explicit
  unsupported-card refusal shared by deck building and the table.
- **[partial]** `cardHasKeyword(card, 'Haste')` and `hasSummoningSickness` handle
  haste; `parseCardEffects` would see little/none of this Oracle text (no draw,
  damage, token create in its regex shape, etc.) and must not be used as the
  implementation.
- **[exists]** zones, token permanents, `CardInstance`, keyword field.

---

## 526. Park Bleater

- **scryfall_id:** `711784fe-e36b-44ac-bbcc-c29921e231f3` (UNF #21, uncommon)
- **Mana cost / CMC:** `{2}{W}` / 3
- **Type line:** Creature — Goat Employee
- **Power / toughness:** 2 / 2
- **Oracle text:**

> Whenever another creature you own enters, you get {TK}.
> {W}, {T}: You may put a sticker on a creature you own that entered this turn.

### Abilities, triggers, statics and choices

1. **Triggered ability — "Whenever another creature you own enters, you get
   {TK}."**
   - Trigger: a creature that **you own** (ownership, not control) enters the
     battlefield, and it is **another** creature (not Park Bleater itself). Tokens
     you own count (you own the token). A creature you own that enters under
     another player's control still triggers it, because the condition is
     ownership.
   - It triggers once per entering creature. For simultaneous entries (e.g., a mass
     reanimation), each entering creature is a separate trigger; each resolves and
     adds a ticket.
   - It checks the permanent's types **as it enters**: a Vehicle or other
     noncreature artifact that enters as a noncreature does not trigger, even if it
     becomes a creature later. A permanent that enters as a creature (including a
     copy with creature type) triggers.
   - "Another" excludes Park Bleater's own entry. A second Park Bleater entering
     triggers the first (and vice versa).
   - Resolution: **you get {TK}** — put/record one ticket counter on that player.
     This is a player resource, not a permanent counter; it persists and is tracked
     per player. There is no choice and it is not optional.
   - If Park Bleater leaves the battlefield after the trigger is on the stack, the
     trigger still resolves and the player still gets the ticket (the ability is
     independent once triggered).
   - If Park Bleater is not on the battlefield when the creature enters, no trigger
     (unless another copy is).
2. **Activated ability — `{W}, {T}: You may put a sticker on a creature you own that
   entered this turn.`**
   - Costs: `{W}` mana plus tapping Park Bleater. The tap cost means summoning
     sickness applies: Park Bleater must be untapped and must have been controlled
     continuously since its controller's most recent turn began (or have haste). It
     can be activated at any time the player has priority (instant-speed activated
     ability); it is not restricted to sorcery timing unless an effect says so.
   - **Effect is optional ("may")** and has **no target**; the choice is made at
     resolution. Choose a **creature you own that entered the battlefield this
     turn** (any controller; ownership matters). It may be Park Bleater itself if
     it entered this turn (tapping it as a cost does not remove it from the
     battlefield, so it is still a legal choice).
   - "Entered this turn" is per permanent and per turn: a creature that entered
     earlier this turn qualifies; one that entered on a previous turn does not;
     one that left and re-entered this turn is a new object and qualifies by its
     new entry. The check is made at resolution.
   - **Put a sticker:** choose a sticker from the player's sticker sheet and attach
     it to that creature. Stickers have kinds (name, art, ability, power/toughness)
     and limited inventory; using one consumes it. A name sticker changes the
     permanent's name (which affects name-based effects and the "first letters"
     mechanic), a P/T sticker modifies power/toughness, an ability sticker grants
     an ability, an art sticker is cosmetic. The card itself does not restrict the
     sticker kind; the player chooses any available sticker from their sheet.
   - If no legal creature exists, or the player declines, nothing happens; the
     ability still resolves. The mana and tap are already paid.
   - Stickers are not counters. They stay on the permanent while it remains the
     same object; when it leaves the battlefield they are removed (they do not
     travel to another zone). If it returns, it is a new object with no stickers.
   - If the ability is countered/stifled, the mana is spent and Park Bleater stays
     tapped; no sticker.
3. **Static type facts.** Creature — Goat Employee, 2/2, white. It is a creature
   for combat, damage, summoning sickness, and removal. No other abilities.
4. **Choices:** the activated ability's optional use; which sticker from the sticker
   sheet; which legal creature you own that entered this turn. The trigger has no
   choice.

### Edge cases

- The trigger counts creature tokens you own, including tokens created this turn;
  it does not count noncreature permanents, even if they later become creatures.
- Ownership vs control: a creature you own that enters under another player's
  control triggers your Park Bleater; a creature another player owns that enters
  under your control does not trigger it.
- A creature that enters as a copy with creature type triggers; a face-down
  permanent that enters as a 2/2 creature (morph/manifest) is a creature and
  triggers.
- If multiple creatures enter simultaneously, multiple tickets are added, one per
  trigger; resolve them all.
- The activated ability can be used the turn Park Bleater enters only if it has
  haste (it does not), because of the `{T}` cost; after that it can be used at
  instant speed.
- It can put a sticker on itself if it entered this turn (legal even though the
  cost tapped it); the "entered this turn" condition is independent of tapped
  state.
- It can put a sticker on a creature you own that entered this turn under another
  player's control (ownership, not control).
- It cannot put a sticker on a creature that entered on a previous turn, even if
  that creature is still on the battlefield.
- If the chosen creature leaves the battlefield in response to the ability, it is
  not a legal choice at resolution; choose another legal creature or decline.
- If the creature is a token, can it receive a sticker? The card says "creature you
  own"; tokens are creatures you own. The sticker system must support stickers on
  tokens (Unfinity allows stickers on permanents; product should support unless
  format data says otherwise).
- Stickers on a permanent that changes zones are lost; a name sticker does not
  follow the card to hand/graveyard. The implementation must strip stickers on
  zone change and on a new object.
- If the player has no stickers left on their sheet, the "may" does nothing.
- Tickets have no built-in effect for this card; they are a resource for other
  Unfinity cards. Accrual must still be correct and persistent (serialized).
- The word "you get {TK}" is not life gain and not a counter on a permanent; it must
  not be modeled as a +1/+1 or generic counter.

### Shared primitives needed

- **[new]** per-player resource counters beyond life/poison (tickets) with
  persistence, serialization, and UI; not the single `counters` integer on
  permanents.
- **[new]** an "enters the battlefield" event that carries owner, controller, and
  the entry turn, and a trigger filter for "another creature you own".
- **[new]** a triggered-ability engine and stack (same as card 523).
- **[new]** a sticker system: sticker sheets, sticker kinds/inventory, using a
  sticker, applying it to a permanent, continuous effects from name/ability/P/T
  stickers, and removal on zone change.
- **[new]** an "entered this turn" query per permanent, resilient to blink/re-entry
  and control changes.
- **[new]** a generic activated-ability engine (mana + tap, instant timing,
  optional "may", resolution-time non-target choice) shared by H and B.
- **[new]** ownership vs control modeled explicitly in the zone/permanent records;
  today zones are per-player arrays and ownership is implicit.
- **[new]** a B policy for optional sticker use (value, sticker choice, legal
  creature choice) that goes through the same resolver as H.
- **[partial]** `canActivateTapAbility`/`hasSummoningSickness` handle the tap cost;
  `cardHasKeyword` handles haste. There is no sticker, ticket, or ownership logic.
- **[exists]** `CardInstance` battlefield records, `tapped`, `summoningSick`,
  `counters` (to be extended, not reused for tickets/stickers).

---

## 527. Research the Deep

- **scryfall_id:** `927bab71-a208-4ff2-b6c9-51b63468db38` (MOR #46, uncommon)
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Sorcery
- **Oracle text:**

> Draw a card. Clash with an opponent. If you win, return Research the Deep to its owner's hand. (Each clashing player reveals the top card of their library, then puts that card on their choice of the top or bottom. A player wins if their card had a greater mana value.)

### Abilities, triggers, statics and choices

1. **Casting restrictions (static).** Sorcery: cast only during the controller's
   main phase, when the stack is empty, and the controller has priority, on the
   controller's own turn. No flash. It has no targets; it can be cast with no
   creatures/permanents in play and with an empty opponent board.
2. **Resolution sequence (in order):**
   a. **Draw a card.** Mandatory. If the library is empty, no card is drawn; the
      game loss for drawing from an empty library is a state-based action checked
      after the spell finishes resolving, so steps b–c still happen before any
      loss is applied.
   b. **Clash with an opponent.**
      - In a two-player game the opponent is the other player. In multiplayer the
        **controller chooses an opponent** at resolution. This is a choice, not a
        target; protection/hexproof/shroud are irrelevant, and it cannot be
        responded to by targeting an opponent.
      - Each clashing player reveals the top card of their library **simultaneously**
        (in a digital game, reveal to all players), then each player independently
        puts their revealed card on the **top or bottom** of their own library
        (choice per player). The card is revealed to all even if it goes to the
        bottom.
      - Compare the revealed cards' **mana values**. The player with the greater
        mana value **wins** the clash; if equal, **no player wins**. Use the card's
        printed mana value (X = 0 off the stack), not the spell's alternative or
        total cost. For split cards the mana value is the sum of both halves; for
        modal double-faced cards use the front face; for lands it is 0.
      - Empty library: a player who cannot reveal a card reveals nothing and cannot
        win; if both cannot reveal, no one wins. Define and implement this
        explicitly rather than crashing on an empty array.
      - The clash is not a draw or a loss by itself; revealing/putting on the
        bottom does not count as drawing.
   c. **If you (the spell's controller) won the clash, return Research the Deep to
      its owner's hand.** The card is still on the stack during resolution; the
      effect moves it to its owner's hand instead of the graveyard. The return is
      mandatory and uses the **owner**, not the controller. If the spell is a copy,
      there is no card to return (the copy ceases to exist). If the controller
      loses or ties, the card goes to the graveyard normally after resolution.
3. **Static facts.** Blue sorcery, CMC 2, no other abilities, no targets, no
   entwine/kicker. It can be cast from any zone that allows casting it (hand,
   graveyard with flashback, etc.); the self-return still returns the card to its
   owner's hand when its controller wins.
4. **Choices:** which opponent to clash with (multiplayer); for each clashing
   player, whether to put the revealed card on top or bottom; no target choice.

### Edge cases

- Tie (equal mana values, including both 0) → no winner → no return; the card goes
  to the graveyard.
- Controller's library empty at the draw: no draw; the clash still happens; the
  controller may still win the clash and return the card to hand; the loss is
  applied after resolution as a state-based action (unless an effect prevents it).
- Opponent's library empty: the opponent reveals nothing, cannot win; the
  controller wins if they revealed a card (even a 0-mana-value land).
- Both libraries empty: no one wins; no return.
- If the controller wins, the card returns to hand even if the controller's hand is
  over the maximum hand size; the cleanup discard happens later.
- If a replacement effect replaces the draw (e.g., "if you would draw a card,
  instead..."), the clash still happens; the draw instruction was replaced.
- If the spell is countered, it never resolves: no draw, no clash, no return.
- If the spell is copied, each copy resolves its own clash; the copy's self-return
  does nothing (not a card). The original card can still return.
- If the controller wins but the card is no longer on the stack when the return
  instruction resolves (e.g., an effect moved it), the return does nothing; define
  the ordering.
- If the spell was cast with flashback and the controller wins, it returns to hand
  (the return instruction happens during resolution) rather than being exiled by
  flashback's replacement; if the controller loses, flashback exiles it instead of
  graveyard.
- The revealed card's mana value for a card with `{X}` in its cost is 0 off the
  stack (X is 0 outside the stack); do not use the spell's paid X.
- Split cards: mana value is the sum of both halves; modal DFCs use the front face.
- The "clash with an opponent" choice in multiplayer is made at resolution; if the
  chosen opponent has left the game before resolution, choose a legal opponent or
  define that no clash happens.
- The clash's top/bottom choice affects future draws and library order; the
  implementation must actually move the card, not just reveal it.
- If a player's library is shuffled or a card is put on top in response, the clash
  uses the top card at the moment of resolution.
- If the spell's controller changes (e.g., via a copy/control effect), "you" is the
  controller at resolution; the return goes to the card's owner.

### Shared primitives needed

- **[new]** the **clash** keyword action: choose opponent, simultaneous reveal, each
  player's top/bottom choice, mana-value comparison, winner/tie, empty-library
  handling, and library mutation. It must be usable by H and B.
- **[new]** a top-or-bottom library placement choice for the human and a B policy
  (e.g., bottom a card they don't want to draw, top a card they do), reusing or
  extending the library modal (the current Scry modal only reorders).
- **[new]** a reveal-from-library event with visibility for all players.
- **[new]** mana-value comparison helper with X=0, split-card, and modal-DFC rules.
- **[new]** spell self-return from the stack to its owner's hand instead of the
  graveyard, with owner-vs-controller semantics and copy handling.
- **[new]** draw instruction with replacement and empty-library handling; the game
  loss from an empty library must be a state-based action applied after the spell
  finishes.
- **[partial]** `parseCardEffects` matches "Draw a card" and would add a `draw`
  effect, but has no clash and no self-return; `applyEffectsBatch`'s draw path does
  not handle replacement/empty-library loss; `getTargetingSpec` returns null (fine,
  no targets); `resolveTopOfStack` unconditionally moves the card to the graveyard,
  which must become conditional for the win case.
- **[exists]** library/hand/graveyard arrays, draw effect, stack model, mana
  value (`cmc` on `Card`).

---

## 528. Zephyr Boots

- **scryfall_id:** `4d0566fd-3775-48f1-ba22-6e659558c3d3` (STX #261, uncommon)
- **Mana cost / CMC:** `{1}` / 1
- **Type line:** Artifact — Equipment
- **Oracle text:**

> Equipped creature has flying.
> Whenever equipped creature deals combat damage to a player, draw a card, then discard a card.
> Equip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)

### Abilities, triggers, statics and choices

1. **Static granted ability — "Equipped creature has flying."**
   - Continuous effect from the Equipment, active only while it is attached to a
     creature. The equipped creature gains flying (evasion: can only be blocked by
     flying/reach) and loses it as soon as the Equipment becomes unattached, leaves
     the battlefield, or the permanent stops being a creature (a noncreature
     permanent "has flying" but flying is irrelevant).
   - If the Equipment is attached to a creature that already has flying, redundant.
   - If the equipped creature gains protection from artifacts (or otherwise can't
     be attached), the Equipment becomes unattached as a state-based action and the
     grant stops.
   - If the Equipment is attached to a creature with shroud/hexproof, the grant
     still applies (attachment already happened; shroud/hexproof only affect
     targeting for future equips).
2. **Triggered ability — "Whenever equipped creature deals combat damage to a
   player, draw a card, then discard a card."**
   - Trigger condition: the creature the Equipment is **attached to** deals
     **combat damage to a player** (any player, in multiplayer; not to a
     planeswalker or battle). It triggers once per combat damage event and per
     damaged player. With double strike it triggers in both the first-strike and
     regular combat damage steps (two events).
   - The trigger is put on the stack after combat damage is dealt. It resolves even
     if the Equipment or the equipped creature leaves the battlefield or the
     Equipment moves to another creature afterwards.
   - If no combat damage is actually dealt (all prevented, or 0 power deals no
     damage), the trigger does not fire. If some damage is dealt, it fires once for
     that event/player.
   - Controller of the trigger/effect: the **controller of the Equipment** (the
     ability is on the Equipment), not necessarily the creature's controller. That
     player draws and discards.
   - Resolution order: **draw a card, then discard a card.** The draw is mandatory;
     the discard is mandatory if the player has at least one card in hand after the
     draw. If the draw is replaced or fails (empty library), the discard still
     happens (subject to the hand being nonempty). If the drawn card is the only
     card, it must be discarded. Discard is a choice of which card.
   - The loot happens even if the equipped creature's combat damage was also
     lifelink/deathtouch/trample; those are independent.
3. **Equip {2} (activated ability) — "{2}: Attach to target creature you
   control. Equip only as a sorcery."**
   - Cost: `{2}` mana; no tap. Timing: **sorcery timing** — only during the
     controller's main phase, with an empty stack, on the controller's turn. It
     cannot be activated at instant speed, in response to a spell, or during
     combat.
   - Target: a **creature you control**. It must be a legal creature at
     announcement and at resolution. Shroud and protection from artifacts make it
     an illegal target; hexproof does not stop the controller's own equip (hexproof
     only stops opponents).
   - Attaching moves the Equipment from its current creature (if any) to the target;
     the old creature loses flying and the loot trigger, the new creature gains
     them. The Equipment does not tap, and the equip does not tap the creature.
   - Summoning sickness on the target is irrelevant; equip doesn't use the
     creature's `{T}`.
   - If the target becomes illegal at resolution, the ability doesn't resolve and
     the Equipment stays where it was; the mana is still spent.
   - If there are no creatures you control, the ability can't be activated.
   - Multiple equips are possible at sorcery timing; each costs `{2}` and
     reattaches.
   - If the Equipment is a creature (animation), it can target itself if it is a
     creature you control; define self-attachment per rules (legal attachment).
   - If the Equipment is destroyed while attached, the creature loses flying and
     future loot triggers stop; a loot trigger already on the stack still resolves.
4. **Static type facts.** Colorless artifact — Equipment, CMC 1; not a creature, so
   no summoning sickness; it can be destroyed as an artifact; it is a permanent for
   zones/targeting.
5. **Choices:** whether/when to equip and which creature; which card to discard on
   each loot trigger. No choice for the flying grant.

### Edge cases

- If the equipped creature deals combat damage to a player and then the Equipment
  is destroyed in response to the trigger, the trigger still resolves (it already
  triggered).
- If the Equipment is moved to another creature after the trigger is on the stack,
  the trigger still resolves and the controller still draws/discards.
- If the equipped creature deals combat damage to a planeswalker, no trigger.
- If the equipped creature has double strike, two loot triggers; the first
  discard can remove a card the player would otherwise have for the second draw.
- If the player's library is empty, the draw fails; the discard still happens if
  the player has cards.
- If the player's hand is empty and the draw is replaced, the discard does nothing.
- If the combat damage is fully prevented, no trigger; if partially prevented, the
  trigger fires because damage was dealt.
- If a creature with 0 power is equipped, it deals no combat damage and the
  trigger does not fire.
- If the Equipment is attached to a creature that gains protection from artifacts,
  it becomes unattached before combat; no flying and no trigger.
- If the Equipment is attached to a creature that is not a creature at the moment
  of combat (e.g., a Vehicle that stopped being a creature), combat damage is
  dealt by a noncreature? Noncreatures don't deal combat damage as creatures; the
  equipment can remain attached to a noncreature permanent, but the trigger's
  "equipped creature" condition is false.
- If there are multiple Equipment granting the same loot trigger to the same
  creature (e.g., two Zephyr Boots—not possible since one attaches at a time to
  one creature, but two copies could each be attached? An equipment attaches to
  one creature; two different Equipment can both attach to the same creature), each
  Equipment triggers separately on the same combat damage event, producing
  separate loots.
- If the equipped creature deals combat damage to multiple players simultaneously
  (rare effect), trigger per player.
- The discard choice is made after the draw; the player cannot discard before
  drawing.
- If the creature has "you have no maximum hand size", irrelevant.

### Shared primitives needed

- **[partial]** `equipment.ts` already has `parseEquipCost`, `isEquipmentCard`,
  `getEquipmentProfile`, `getAttachedEquipment`, `getEquipLegality`,
  `isEquipTimingLegal`, `canPayEquipCost`, `getTargetLegality`, and
  `hasEffectiveHaste`. Its `GrantedKeywords` only models **haste, shroud,
  hexproof** — **flying is not represented** — so the static grant must be
  extended, not reused as-is.
- **[new]** a general continuous-effect layer for granted keywords (flying,
  trample, deathtouch, first strike, double strike, lifelink, vigilance, menace,
  etc.) that combat and targeting read, not only equipment.ts's three booleans.
- **[new]** combat-damage-to-player events per creature per damage step shared by
  H and B, so equipment/other triggers fire identically.
- **[new]** "draw a card, then discard a card" (loot) with a discard choice for H
  and a B policy; existing effects have draw but no discard.
- **[new]** a B equip policy and H equip UI that use the shared
  `getEquipLegality`/`isEquipTimingLegal` resolver.
- **[exists]** `getAttachedEquipment`, `getTargetLegality` (shroud/hexproof),
  `isEquipTimingLegal`, `canPayEquipCost`.
- **[new]** attachment state transitions (attach/detach, illegal attachments) that
  are respected by combat and the continuous-effect layer.

---

## 529. Angel of Destiny

- **scryfall_id:** `9897074a-0ac4-4d1a-9aac-e77830cc5c78` (ZNR #2, mythic)
- **Mana cost / CMC:** `{3}{W}{W}` / 5
- **Type line:** Creature — Angel Cleric
- **Power / toughness:** 2 / 6
- **Oracle text:**

> Flying, double strike
> Whenever a creature you control deals combat damage to a player, you and that player each gain that much life.
> At the beginning of your end step, if you have at least 15 life more than your starting life total, each player this creature attacked this turn loses the game.

### Abilities, triggers, statics and choices

1. **Flying (static).** Can't be blocked except by flying/reach; evasion for both
   seats, and interactions with protection/menace/etc.
2. **Double strike (static).** It deals combat damage in **both** the first-strike
   combat damage step and the regular combat damage step. This requires a
   two-step combat engine: first-strike/double-strike creatures deal damage in the
   first step, surviving creatures without first strike (and all creatures) deal
   damage in the regular step, and blockers are assigned per step. Its own
   combat-damage triggers fire in both steps.
3. **Combat-damage lifegain trigger — "Whenever a creature you control deals
   combat damage to a player, you and that player each gain that much life."**
   - Trigger: **any creature you control** (not just Angel) deals combat damage to
     a player. One trigger per (creature, player, damage event). Double strike
     produces two events for the same creature; each triggers separately. A
     creature that deals combat damage to two players simultaneously in one event
     triggers once per player.
   - "You" is the controller of Angel of Destiny (the ability's controller), and
     "a creature you control" is evaluated with that same "you". If the Angel
     changes controllers, the trigger uses the controller at the time it triggers
     and resolves.
   - Resolution: **you and that player each gain that much life**, where "that
     much" is the combat damage that creature dealt to that player in that event
     (after prevention/replacement, i.e., the damage actually dealt). Both life
     gains happen; they are separate gain-life events (relevant to "whenever you
     gain life" and replacement effects).
   - The Angel's own combat damage triggers this (it is a creature you control),
     so it can gain life twice per combat (first-strike and regular steps) and the
     damaged player gains the same amounts.
   - Lifelink on the damaging creature is separate and additional; both apply.
   - If the damage is fully prevented, no damage was dealt and the trigger does not
     fire. If 0 power, no damage and no trigger.
   - If the Angel leaves the battlefield after the trigger is on the stack, the
     trigger still resolves.
4. **End-step win-condition trigger — "At the beginning of your end step, if you
   have at least 15 life more than your starting life total, each player this
   creature attacked this turn loses the game."**
   - **Timing:** at the beginning of the controller's end step. It is a triggered
     ability with an **intervening "if"**: the condition is checked when the
     trigger would be put on the stack. If false at that moment, it does not
     trigger at all this turn; it will not trigger later in the same end step even
     if life changes (except that a trigger already on the stack re-checks at
     resolution).
   - **Condition:** the controller's **current life total ≥ starting life total +
     15**. Starting life total is the format's starting life (40 in Commander → 55
     or more; 20 in a normal game → 35 or more), as defined at game start (use
     `FormatRules.startingLife`; do not hard-code 20/40). "At least" includes
     exactly the threshold.
   - **Effect:** **each player this creature attacked this turn loses the game.**
     - "Attacked" means **declared as an attacker** against that player this turn.
       A creature put onto the battlefield attacking was not declared and did not
       "attack". Attacking a planeswalker/battle does not count as attacking the
       player. The attack need not have dealt damage or connected; being blocked
       still counts.
     - Track per permanent (this Angel) which players it attacked this turn. The
       record resets when the permanent changes zones/becomes a new object, and at
       end of turn.
     - "Loses the game" is a direct game loss, not damage or life loss: damage
       prevention, indestructible, hexproof, protection, and life totals are
       irrelevant. "You can't lose the game" effects (e.g., Platinum Angel)
       replace the loss. The controller of the trigger cannot be among the
       attacked players (a creature can't attack its controller), but in
       multiplayer the set can contain multiple opponents.
     - Simultaneous losses: if all remaining players would lose simultaneously, the
       game is a draw; otherwise the last player standing wins.
   - The trigger is controlled by the Angel's controller at the beginning of that
     player's end step. If control changed, the new controller's end step uses
     that player's life and "you"; "this creature attacked this turn" is still the
     permanent's attack history independent of who controlled it during combat.
   - If the Angel is not on the battlefield at the beginning of the end step, the
     ability does not trigger. If it is on the battlefield but didn't attack, the
     condition can be true and the trigger resolves, but no player is in the
     attacked set, so nothing happens.
   - The intervening if is checked again at resolution: if the controller's life
     drops below the threshold before the trigger resolves, the ability does
     nothing. If it rises above, the effect happens.
5. **Static type facts.** Creature — Angel Cleric, 2/6, white, mythic; flying and
   double strike; no activated abilities.
6. **Choices:** attack target (which player) for the Angel in combat; no choices on
   either trigger other than the combat declaration.

### Edge cases

- In Commander (starting life 40), the controller needs 55+ life at the beginning
  of their end step.
- Exactly starting + 15 triggers ("at least").
- If the controller gains life during the end step after the trigger check but
  before resolution, the trigger already exists only if it triggered; if it didn't
  trigger (condition false at check), later life gain does not create it.
- If the controller loses life below the threshold in response to the trigger, the
  intervening if fails at resolution and no player loses.
- If the Angel attacked a player and that player has "you can't lose the game",
  they don't lose; if the Angel attacked two players and only one can't lose, only
  the other loses.
- If all other players lose simultaneously from this trigger, the controller wins;
  if the controller is somehow also caused to lose simultaneously, the game is a
  draw.
- If the Angel attacked a player and was then removed, the end-step trigger does
  not happen (the Angel isn't on the battlefield at the beginning of the end
  step), even though it attacked.
- If the Angel changes controllers after attacking, the new controller's end step
  can trigger it and the players the Angel attacked this turn (under the previous
  controller) lose.
- If the Angel attacked a planeswalker, the planeswalker's controller is not in the
  set; attacking the player directly is required.
- "Put onto the battlefield attacking" does not count as attacked; only declared
  attackers.
- Double strike: the Angel's combat damage trigger fires in both steps, so it can
  gain 2+2 life for itself and the damaged player for a 2-power Angel (two events
  of 2). Counters/pumps change the amounts in each event.
- If the Angel has trample/lifelink (other effects), those apply normally; the
  trigger amounts use the damage actually dealt to the player.
- If combat damage is dealt to a player and also to a planeswalker by the same
  creature in one event, only the player-damage portion is counted for this
  trigger; the planeswalker damage does not trigger it.
- If the creature dealing damage is controlled by "you" but owned by another
  player, the trigger still counts (control, not ownership).
- If two Angels are on the battlefield, each has its own "attacked this turn"
  record and its own end-step trigger; both can cause losses. The lifegain trigger
  is per Angel (each triggers for every creature you control), so two Angels double
  the lifegain (two separate triggers), which can help reach the threshold.
- If the controller has 15+ more than starting life at the beginning of the end
  step but the Angel attacked no one, the trigger resolves and nothing happens.
- If a player has already lost, ignore them for "each player this creature
  attacked this turn".
- If the game has extra turns/end steps, each end step is checked separately; the
  attack record is per turn ("this turn").
- Starting life total for non-Commander formats uses the format's value; a 30-life
  format needs 45+.
- Life gain from the first trigger can push the controller over the threshold in
  the same turn, enabling the end-step trigger.
- If the controller's life total is 15+ above starting but the Angel attacked only
  a planeswalker, no player loses.

### Shared primitives needed

- **[new]** a combat engine with **first strike/double strike** steps and
  per-creature, per-damage-step combat damage events; the current human combat
  resolves one aggregate damage number and the bot `runCombat`/`defendAgainst`
  resolves one event per attacker. Both must be replaced by the shared model.
- **[new]** combat-damage-to-player trigger delivery with source, damaged player,
  amount, and damage step, for H and B.
- **[new]** a "creature you control deals combat damage to a player" trigger filter
  and simultaneous two-player life gain (separate gain events).
- **[new]** per-permanent attack history ("players this creature attacked this
  turn"), reset on zone change/new object and turn change; distinguish declared
  attacks from "put onto the battlefield attacking" (rule 508.4).
- **[new]** a beginning-of-end-step trigger with an intervening-if that is checked
  at put-on-stack and again at resolution.
- **[new]** a direct "player loses the game" effect with simultaneous elimination,
  "can't lose" replacement, win/draw determination, and no use of damage/life.
- **[new]** access to each player's **starting life total** in the trigger evaluator
  (`getFormatRules().startingLife` exists, but the trigger must use the seat's
  actual starting total).
- **[new]** life-gain replacement hooks ("can't gain life", doubling) and separate
  life-gain event bookkeeping for both seats.
- **[partial]** `cardHasKeyword` detects "Flying" and "Double strike"; `parsePhaseTriggers`
  handles only upkeep/end draw/life/scry/proliferate and no conditional/attack
  triggers; `eliminateIfOut` only handles life/commander damage/poison, not
  arbitrary loss; the bot's `BotEvent` union has only `damage_you` and
  `remove_your_permanent`.
- **[exists]** life totals, `getFormatRules`, opponent `eliminated` flag/seat
  arrays, `CardInstance` battlefield state.

---

## 530. Thunderclap

- **scryfall_id:** `b3f8c5ee-2179-4c05-adc9-0b66d02b59ad` (MMQ #219, common)
- **Mana cost / CMC:** `{2}{R}` / 3
- **Type line:** Instant
- **Oracle text:**

> You may sacrifice a Mountain rather than pay this spell's mana cost.
> Thunderclap deals 3 damage to target creature.

### Abilities, triggers, statics and choices

1. **Alternative cost — "You may sacrifice a Mountain rather than pay this
   spell's mana cost."**
   - This is an **alternative cost**, chosen at cast announcement; it replaces the
     entire mana cost (`{2}{R}`) with "sacrifice a Mountain". It is not an
     additional cost and you cannot both pay the mana and sacrifice a Mountain for
     this effect.
   - "Mountain" is a **land subtype**, not a card name: any land with the Mountain
     subtype qualifies (basic Mountain, Snow-Covered Mountain, and any nonbasic
     land with the Mountain subtype, including dual lands whose type line includes
     "Mountain"). A permanent with no Mountain subtype does not qualify even if its
     name contains "Mountain".
   - The sacrifice happens as part of casting, before the spell is on the stack;
     players cannot respond to it. It is a cost, not a triggered sacrifice; effects
     that trigger on sacrificing a permanent do trigger.
   - The player must control a legal Mountain to choose this cost. If not, the
     alternative is unavailable and the mana cost must be paid.
   - The choice of **which** Mountain to sacrifice is made by the player (no
     target); if there are several, pick one. The sacrificed permanent is put into
     its owner's graveyard (or the appropriate zone per replacement effects).
   - Cost increases and reductions apply to the total cost after choosing the
     alternative: e.g., a "noncreature spells cost {1} more" effect still adds
     `{1}` that must be paid in addition to the sacrifice; a reduction applies to
     the mana portion (there is no mana cost when using the alternative, so define
     the net effect consistently with the total-cost rules). Additional costs (if
     any) are still paid.
   - Because the sacrifice is a cost, if the spell is countered or its target
     becomes illegal, the Mountain is not refunded.
   - If the Mountain is also a creature (animated), it can still be sacrificed; if
     it is a token, it can be sacrificed and ceases to exist.
   - The mana-cost path (`{2}{R}`) remains available; the choice is per cast.
2. **Targeted damage — "Thunderclap deals 3 damage to target creature."**
   - Target: exactly one **creature** on the battlefield. Players, planeswalkers,
     battles, and noncreature permanents are illegal targets. The creature may be
     controlled by any player, including the caster.
   - A legal target must exist to cast the spell. Target legality is checked at
     announcement and again at resolution.
   - Resolution: Thunderclap (a red instant) deals 3 damage to the target. Damage
     is dealt as one event; it can be prevented/replaced; it marks damage on the
     creature and destroys it as a state-based action if its toughness is 0 or less
     (after any modifiers). Indestructible survives with damage marked; regeneration
     applies if available.
   - Protection from red: the creature can't be targeted by a red spell, so it is
     an illegal target. Hexproof/shroud/protection from the spell also make it
     illegal (hexproof only stops opponents). If the target becomes illegal before
     resolution, the spell doesn't resolve (no damage).
   - The damage is dealt by the spell, not by the sacrificed Mountain or another
     permanent; color is red for prevention/protection interactions.
3. **Casting/static facts.** Instant: can be cast at instant timing on any player's
   turn when the caster has priority. CMC 3, red, no other abilities. It can be
   cast from any zone that allows it.
4. **Choices:** whether to use the alternative cost (and which Mountain to
   sacrifice) or pay `{2}{R}`; which creature to target.

### Edge cases

- The alternative cost looks for the **Mountain subtype**, not the name: a
  Stomping Ground/Steam Vents-style land with "Mountain" in its type line counts; a
  card named "Mountain" that somehow lost the subtype does not. Type-changing
  effects (e.g., "lands you control are Mountains") can make a land eligible;
  removing the subtype can make it ineligible.
- A land with the Mountain subtype that is also another type (artifact, creature)
  is still a Mountain for the cost; sacrifice it normally.
- You cannot sacrifice a Mountain you don't control; you must control it.
- You cannot choose the alternative with no legal Mountain; the UI must not offer
  it, and the bot must fall back to paying mana.
- You cannot pay `{2}{R}` and also sacrifice a Mountain for the alternative; the
  two are mutually exclusive. (You may sacrifice a Mountain for another cost/effect,
  but that doesn't pay this spell.)
- If the spell is countered after the Mountain is sacrificed, the Mountain is gone
  and the mana (if any) is spent; no refund.
- If the target is a creature with protection from red, hexproof (opponent's), or
  shroud, it is illegal; if it gains protection in response, the spell is removed
  at resolution.
- If the target has "prevent all damage that would be dealt to it", the 3 damage
  is prevented; the spell still resolves.
- If the target is indestructible, it survives with 3 damage marked until cleanup.
- If the target has 3 toughness or less, it dies after resolution as a
  state-based action; dies-triggers see it.
- If the target leaves the battlefield in response, the spell is removed and deals
  no damage; the Mountain remains sacrificed.
- If the spell is copied, the copy has the same target by default (or new targets
  if the copy effect allows); the copy does not re-pay the alternative cost.
- If the spell is cast "without paying its mana cost" by another effect, the
  alternative cost is irrelevant; you don't sacrifice a Mountain.
- If the sacrificed Mountain was tapped, that's fine (sacrifice doesn't require
  untapped); if it was also producing mana for a cost increase, you may tap it for
  mana and then sacrifice it as the alternative cost if the timing/order allows
  (paying costs is ordered), but do not assume the sacrifice produces mana.
- If the spell is cast at instant timing, the alternative cost does not change
  timing.
- If the player controls a legal Mountain but chooses to pay mana, no sacrifice
  happens.
- If the Mountain is a token, it is sacrificed and ceases to exist.
- Cost-increase effects (e.g., "noncreature spells cost {1} more") must still be
  paid when using the alternative; if the player can't pay the increase, the cast
  is illegal.
- If the target is a creature with hexproof controlled by the caster, hexproof does
  not stop the caster's own spell (hexproof stops opponents only); it is legal.
- If the target is a creature with shroud, it is illegal even for its controller.
- If the target is a creature with "can't be the target of spells or abilities",
  illegal.
- If the target's toughness is increased in response, the 3 damage still applies
  (unless prevented); if its toughness is reduced to 0 by another effect first, it
  dies before the damage resolves and the target becomes illegal (spell removed).
- If the spell resolves and the player controls the target, damage to their own
  creature can trigger enrage/other damage triggers.
- If the player has multiple Mountains and one is destroyed in response to the
  cast, the cost was already paid (the chosen one), so the cast is unaffected.

### Shared primitives needed

- **[new]** an **alternative-cost** system: per-card cast modes, choosing the
  alternative at announcement, replacing the mana cost, paying sacrifice costs
  (permanent filtered by subtype), and applying total-cost increases/reductions and
  additional costs correctly.
- **[new]** a **subtype**-aware sacrifice cost (Mountain), using the shared
  type/subtype layer including type-changing effects, not a name check.
- **[new]** sacrifice-as-cost with a permanent choice, owner/graveyard handling,
  and no refund on counter/fizzle; must be shared by H and B.
- **[new]** target-creature damage resolution: target selection (H) and B targeting
  policy, target revalidation, damage event with source color, prevention, marked
  damage, and destroy-at-SBA.
- **[existing]** `getTargetingSpec` already produces a `damage` spec for "deals N
  damage to target", and `parseCardEffects` produces a `damage` effect, but the
  current pipeline applies damage to the first opponent and cannot target a
  creature; it must be replaced by the shared targeted-damage resolver.
- **[new]** protection/hexproof/shroud target legality shared with Coast Watcher.
- **[new]** a B policy for choosing between the alternative cost and mana (e.g.,
  sacrifice a Mountain only when it is advantageous/available) and for choosing the
  target, using the shared cost/target resolver.
- **[exists]** `parseManaCostDetailed`, `canPayMana`/`spendMana`,
  `isInstantSpeed`, `isPermanentCard`, `CardInstance` zones/tapped.

---

## Consolidated primitives that do not exist yet

Grouped so implementations can share one resolver per line instead of ten
card-specific approximations. Every entry must be reachable by both seats.

### Types, subtypes and colors

1. First-class card-type **set** (artifact, creature, enchantment, land,
   planeswalker, battle, instant, sorcery) on cards/permanents, with
   `isArtifact`/`isLand`/`isCreature`/`isEnchantment`/`isPlaneswalker`/
   `isBattle`/`isPermanent`/`isBasicLand`/`hasSubtype` queries.
2. Subtype-aware checks for costs/search/blocking (Mountain, Plains, Forest, human,
   etc.), including type-changing effects.
3. Source-color resolver for protection and red damage: spell color, permanent
   color, ability-source color, multicolor and colorless; agree with `Card.colors`.
4. Basic-land/land-subtype handling for search and counts, including "no subtype"
   (Ancient Den).
5. Artifact-count and land-count battlefield queries.

### Mana abilities and costs

6. Structured tap-mana spec for "add exactly one of a fixed color set" (Obelisk),
   with an activation-time color choice and legality (untapped, effective creature
   sickness, mana-ability timing); must replace the collapsed `getTapAbilityMana`
   "or" behavior.
7. A single shared mana-ability activation resolver for H and B (fixed, filtered,
   chosen, and structured color-set sources), not four allowlists.
8. Bot color-choice policy driven by the pending cost, not a fixed/first color.
9. Alternative-cost system (Thunderclap): cast mode selection, cost replacement,
   sacrifice-a-permanent cost, cost increases/reductions and additional costs.
10. Sacrifice-as-cost with a permanent choice and owner/graveyard semantics; no
    refund on counter/fizzle.
11. Total-cost calculation that applies increases/reductions to the chosen
    alternative cost.

### Triggered abilities, events and the stack

12. Generic triggered-ability engine for ETB, attack declaration,
    combat-damage-to-player, beginning-of-step, and leaves-the-battlefield/dies
    triggers, with put-on-stack target selection, APNAP ordering, responses, and
    resolution.
13. Zone-change event bus carrying exact from/to zones and last-known
    controller/owner; distinguish dies (battlefield→graveyard) from other moves and
    suppress the trigger when a replacement sends the card elsewhere.
14. Enters-the-battlefield event carrying owner, controller, entry turn, and the
    permanent's types as it entered (for Park Bleater and type checks).
15. Resolution-time choice model for non-target choices (letter, sticker, word,
    top/bottom, opponent) with validation.
16. Triggered abilities with intervening-if checks at put-on-stack and resolution
    (Angel of Destiny).
17. Attack-declaration history per permanent ("players this creature attacked this
    turn"), reset on zone change/new object/turn, distinct from "put onto the
    battlefield attacking".

### Combat

18. Shared combat engine with first strike/double strike steps, per-creature
    combat damage events, and correct simultaneous assignment for H and B.
19. Flying/reach evasion and protection/menace/other block restrictions enforced in
    block declaration for both seats.
20. Combat-damage-to-player trigger delivery (source, damaged player, amount, step)
    for equipment/creature triggers.
21. Per-creature damage/death processing (marked damage, SBA, dies triggers) used by
    spells, combat, and activated abilities.

### Continuous effects, keywords and attachments

22. Continuous-effect layer for keyword grants (flying, trample, deathtouch, first
    strike, double strike, lifelink, vigilance, haste, shroud, hexproof, protection)
    read consistently by combat, targeting, and cost/legality checks.
23. Protection model with `canBeTargetedBy`/`canBeDealtDamageBy`/`canBeBlockedBy`/
    `canBeAttachedTo` and state-based removal of illegal attachments.
24. Damage prevention/replacement choke point for combat and noncombat damage.
25. Equipment attachment state machine (attach/detach, illegal attachment, move)
    integrated with the continuous-effect layer; `GrantedKeywords` must include
    flying and the other combat keywords.
26. Temporary `+N/+0` (or `+N/+M`) until-end-of-turn effects with cleanup expiry
    and stacking with counters/other pumps.
27. Type-changing effects (animate artifacts/lands; lands become Mountains; etc.)
    resolved before type/subtype queries.

### Targeting and spell resolution

28. Shared target selection and legality for H and B, covering any permanent,
    creatures only, players, planeswalkers, protection/hexproof/shroud, and
    revalidation at resolution; replace the instant/sorcery-only
    `getTargetingSpec` restrictions.
29. Targeted damage resolution (amount, source color, prevention, marked damage,
    SBA) instead of the current "first opponent" damage path.
30. Destroy resolver over any permanent (not just creatures) with indestructible,
    regeneration, and replacement; and a self-target allowance.
31. Self-return from the stack/graveyard to the owner's hand (Research the Deep),
    with owner-vs-controller and copy handling.
32. Clash keyword action (choose opponent, reveal, top/bottom, mana-value
    comparison, tie/empty-library, library mutation) with a H choice UI and B
    policy.
33. Mana-value comparison helper (X=0, split cards, modal DFC).
34. Draw with replacement/empty-library handling and state-based loss timing;
    "draw then discard" (loot) with a discard choice and B policy.

### Zones, ownership and player state

35. Explicit **ownership** vs **control** on permanents/cards/zones (Park Bleater,
    Spine's owner's hand, Research's owner's hand).
36. Per-player resources beyond life/poison: ticket counters (Park Bleater),
    persisted and serialized; not the single permanent `counters` integer.
37. Direct "player loses the game" effect: simultaneous elimination, "can't lose"
    replacement, win/draw determination, separate from damage/life.
38. Per-seat starting life total available to trigger/effect evaluators (use
    `FormatRules.startingLife`).
39. "Entered this turn" per-permanent query resilient to blink/re-entry and control
    changes.
40. Optional commander-zone replacement during a battlefield→graveyard move and its
    effect on dies triggers.

### Un-mechanics (Unfinity)

41. Token creation with an arbitrary chosen **name** and otherwise no
    characteristics (Goblin Cruciverbalist's letter tokens); colorless artifact
    type by default.
42. Sticker system: sticker sheets, sticker kinds/inventory, using a sticker,
    applying name/ability/P/T/art stickers, continuous effects, and removal on zone
    change.
43. Dictionary/word-list dependency, word validation, first-letter extraction from
    permanent names with "each permanent once", and a per-player per-game set of
    spelled words.
44. Format-pool/acorn classification for Unfinity cards, or an explicit
    unsupported-card refusal shared by deck building and the table (never silently
    approximate an un-mechanic).
45. Ticket-counter accrual and consumption semantics (this slice only accrues, but
    the resource must be real for other cards).

### Seat parity

46. Every one of the above is invoked by both the human table paths and
    `botEngine`; the bot's four hard-coded `SpellEffect`s and two `BotEvent`s are
    not a substitute. A card is only "verified" when H and B go through the same
    resolver and behavior tests cover all abilities, choices, and the edge cases
    listed above.
