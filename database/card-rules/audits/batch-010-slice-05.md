# Batch 010 — Slice 05 audit

Source rows 941–950 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data read from `storage/app/database.sqlite` (read-only) by `scryfall_id`.
This is an audit only: no app code was changed, no tests were edited, and no
`coverage.csv` status was edited. Every row below stays `pending` in the ledger
until implementation and independent verification exist.

Batch 10, slice 5 = rows 941–950:

| Row | scryfall_id | Name |
| --- | --- | --- |
| 941 | `9e9b40f5-3dd0-4607-a78d-b004d57fa4ea` | Drakuseth, Maw of Flames |
| 942 | `f0282af2-9b3f-4335-92ea-9db9267e8cd2` | Axebane Guardian |
| 943 | `7d8dbec5-ae71-4f82-898a-b930ec677403` | Goatnap |
| 944 | `3cf9f3ae-694d-4d37-9498-4bdd1723a55e` | Don Andres, the Renegade |
| 945 | `9917cf32-0236-4463-9b1d-e8193754ff97` | Howling Gale |
| 946 | `d9142f35-75f4-44c7-b03c-79c4a2d43c88` | Colossal Growth |
| 947 | `7b549690-72eb-4244-bb66-996a2bd1027e` | Vihaan, Goldwaker |
| 948 | `15947b20-8c8e-42ed-9599-8b180a382d21` | Gallows Warden |
| 949 | `e6e8359d-12be-49be-8cbe-6a3b8506a9e6` | K'un-Lun Warrior |
| 950 | `d298f389-4c97-413c-ac83-9c928cb5c3e4` | The Superlatorium |

Legend per card: **H** = human seat, **B** = bot seat. A requirement is met for
100% support only when both seats resolve it through the same shared resolver.
`[new]` = absent today; `[partial]` = only a card-specific, heuristic, or
seat-specific approximation exists; `[exists]` = the primitive exists but still
must be exercised for this card.

## Engine baseline relevant to this slice

Checked in the repository at audit time (`resources/js`):

- Mana: `parseManaCostDetailed`, `canPayMana`, `spendMana` handle generic, the
  five colors, colorless, and hybrid; the pool is six colors. Cost reductions
  exist only for The Great Henge ("greatest power") and are not a general cost
  system. There is no kicker, flashback, alternative cost, or additional cost.
- Permanent model: `TabletopCardItem` is `{ uid, card, finish, tapped,
  counters: number, summoningSick? }`. There is **no owner**, no controller, no
  named-counter map, no attached-auras list, no layer/continuous-effect list,
  no control-change record, and no spell/permanent "was kicked" or "cast from
  graveyard" flag.
- `counters` is one integer reused for +1/+1 counters and planeswalker loyalty.
- Effects: `parseCardEffects` recognizes draw, gain/lose life, scry, surveil,
  tutor, create_token (Treasure or generic), proliferate,
  destroy/exile/bounce target, counter_spell, and damage. `applyEffectsBatch`
  applies them immediately in one pass; it is not a targeted spell resolution,
  has no per-target legality recheck, and its `damage` branch writes to the
  first living opponent only. `getTargetingSpec` knows only destroy/exile/
  bounce/damage.
- Triggers: `parsePhaseTriggers` supports upkeep/end-step
  proliferate/draw/gain_life/lose_life/scry. `cardRules/trigger-stack.ts` is a
  pure APNAP/LIFO trigger-stack core, but it is not wired to attack,
  beginning-of-combat, cast, or general ETB events. The only ETB implementation
  is the Henge-specific `cardRules/battlefield-entries.ts`.
- Keywords: `cardHasKeyword` is text-based and reads the printed card (or its
  `keywords` field) only; it cannot see granted/removed keywords or keyword
  counts. `canCreatureAttack` already rejects Defender, tapped, and summoning
  sick creatures; `doesAttackTapCard` already honors printed Vigilance;
  `canActivateTapAbility` already enforces summoning sickness for `{T}`.
- Combat: bots use heuristic attack/defend in `botEngine.ts`
  (`defendAgainst`, `runCombat`, `threatsFor`). Flying is used as an attacker
  heuristic only; blockers are not checked for flying/reach legality. There is
  no trample damage assignment, no menace blocking restriction, no first-strike
  step, no protection/ward at damage time, and no deathtouch outside the
  blocker heuristic.
- Tokens: `buildTokenCard` builds a Treasure or a generic token;
  `create_token` always sets `tapped: false`. Tokens have no owner field and no
  subtype-driven behavior beyond the Treasure mana ability.
- Mana-ability modules exist for fixed mana (Sol Ring, Llanowar Elves and
  friends), filtered mana (Gruul Signet, Talisman of Impulse), restricted mana
  (Delighted Halfling), chosen mana, Bloom Tender, and the shared
  `mana-activation` transaction layer. They are pure helpers, not a general
  dynamic-X/any-color mana engine.
- Card-rule modules under `resources/js/lib/cardRules/` are single-card or
  single-mechanic helpers (equipment, land-search, recursion-power, Rhonas,
  Xenagos, Henge entries, trigger stack). None is a layer or continuous-effect
  system, and none is used by both the human table and the bot engine for the
  cards below.

---

## 941. Drakuseth, Maw of Flames

- **scryfall_id:** `9e9b40f5-3dd0-4607-a78d-b004d57fa4ea`
- **Mana cost / CMC:** `{4}{R}{R}{R}` / 7
- **Type line:** Legendary Creature — Dragon
- **Power/toughness:** 7/7
- **Colors / identity:** red / red
- **Keywords:** Flying
- **Set:** FDN — Foundations (rare)
- **Oracle text:**

> Flying
> Whenever Drakuseth attacks, Drakuseth deals 4 damage to any target and 3 damage to each of up to two other targets.

### Abilities, triggers, statics and choices

1. **Flying (static evasion, CR 702.9).** A creature with flying can be blocked
   only by a creature with flying or reach. It can block any attacker (flying
   does not restrict blocking). Flying is a characteristic of the permanent,
   can be granted or removed, and is checked when blockers are declared and
   again when damage is assigned. Both seats must use the same blocker-legality
   predicate; the current bot defense path does not check flying at all.
2. **Attack trigger (CR 603.2 / 508.1).** "Whenever Drakuseth attacks" triggers
   when Drakuseth is **declared as an attacker**, once per declare-attackers
   step, regardless of what it attacks (player, planeswalker, or battle). It
   does **not** trigger if Drakuseth is put onto the battlefield attacking
   (that is not an attack declaration), nor if it merely blocks. Multiple combat
   phases produce multiple triggers. The trigger is not optional. It uses the
   stack, targets when put on the stack, and can be responded to (including by
   killing or blinking Drakuseth; the ability still resolves).
3. **Three-target structure.** On announcement the controller must choose:
   - one **mandatory "any target"** for 4 damage (creature, player,
     planeswalker, or battle — all legal target kinds, not just creatures);
   - **up to two other targets** for 3 damage each, each also "any target."
   "Other" means each of the two must be distinct from the 4-damage target;
   and because "up to two other targets" is one instance of the word "target,"
   the two 3-damage targets must also be distinct from each other (CR 115.3).
   Choosing zero or one of the optional targets is legal. The 4-damage target
   is not optional, so the trigger normally always has a legal target because
   every player is a legal "any target."
4. **Resolution order / partial resolution.** Damage is dealt as the ability
   resolves. Each target is rechecked for legality at that moment; an illegal
   target is simply skipped and the remaining legal targets still receive
   damage. This is a triggered ability, not a spell: it does not "fizzle" when
   some or all targets become illegal. All damage from the ability is dealt
   simultaneously as one resolution event (one source, several recipients);
   state-based actions and damage triggers are checked afterward.
5. **Damage source and last-known information.** The damage source is
   Drakuseth. If Drakuseth has left the battlefield or is no longer a creature
   when the ability resolves, the damage is still dealt using the abilities it
   had as it last existed on the battlefield (last-known information) for
   source characteristics such as color, deathtouch, lifelink, infect, and
   wither if those had been granted at the relevant time. The ability is
   controlled by the player who controlled Drakuseth when it triggered, so
   damage-trigger ownership follows that controller even if Drakuseth changed
   controllers or died.
6. **Damage kinds per target.** Damage to a player causes that player to lose
   life (and fires damage triggers; infect would instead give poison if the
   source had infect). Damage to a planeswalker removes that many loyalty
   counters and puts it into its owner's graveyard at 0 as a state-based
   action. Damage to a battle removes that many defense counters and defeats it
   at 0. Damage to a creature marks damage and is compared with toughness by
   state-based actions; deathtouch, if present, makes any positive amount
   lethal.
7. **Choices requiring two seats.** **H** needs a target picker that can select
   player seats, planeswalkers, battles, and creatures, can pick 0/1/2 optional
   targets, and prevents duplicate picks. **B** needs a deterministic target
   policy: e.g., kill the most threatening creature with the 4 damage and split
   3 damage across the next-best creatures/players, with a rule never to
   duplicate the mandatory target, and a legal fallback when fewer than three
   objects are suitable.

### Edge cases

- The two optional 3-damage targets may be the same player/planeswalker as
  each other only if the rules did not forbid duplicate targets; they do forbid
  it, so all three target objects must be distinct.
- If the mandatory target is a creature that gains hexproof/shroud/protection
  before resolution, it becomes illegal and is skipped; the optional targets
  still take damage. A trigger with an illegal mandatory target does not
  rewind the optional picks.
- Protection from red prevents the (red) damage from Drakuseth; protection is
  a D.E.B.T. check including damage prevention. Ward/hexproof/shroud affect
  targeting when the trigger is put on the stack, not at damage time (they can
  make the target illegal later only through protection).
- If Drakuseth is no longer on the battlefield, the trigger still deals damage;
  a blink/reanimate does **not** re-trigger the attack ability (it did not
  attack) and does not add damage to the already-stacked trigger.
- If a target leaves the battlefield after being chosen and a different object
  enters with the same name, the new object is not the target; only object
  identity matters.
- If the damage would be prevented/replaced (fog, damage prevention,
  "damage can't be prevented"), apply the replacement to each recipient
  independently; damage triggers only fire for damage actually dealt.
- If Drakuseth has deathtouch at resolution, each 3-damage packet is lethal
  regardless of toughness; if it has lifelink, the controller gains life equal
  to the total damage dealt to creatures and players (planeswalker damage is
  not life gain).
- Damage to a player can be redirected to a planeswalker only by effects that
  say so, not by the ability itself.
- In multiplayer, "any target" spans every seat; the bot target policy must
  not assume a single opponent.
- If the only legal target is a player and the controller chooses no optional
  targets, the trigger is still legal and deals 4 to that player.

### Shared primitives needed

- **[partial]** flying keyword reading (`cardHasKeyword`) with no blocker
  legality, reach, or granted/removed flying.
- **[new]** a general "declared attacker" trigger event distinct from
  "entered attacking"; the current combat code has no attack triggers.
- **[new]** multi-target "any target" selection with 1 mandatory + up to 2
  distinct optional targets, covering players, planeswalkers, battles, and
  creatures, with per-target legality recheck.
- **[new]** a shared simultaneous damage resolver that handles players
  (life/damage triggers/poison), planeswalkers (loyalty), battles (defense),
  and creatures (marked damage + lethal/SBA), with protection/prevention/
  replacement and deathtouch/lifelink/infect/wither from last-known source
  characteristics.
- **[new]** planeswalker and battle permanents in both seats; today loyalty is
  only a reused integer and battles do not exist.
- **[new]** bot target policy for the three target slots, sharing the same
  legality function as the human picker.

---

## 942. Axebane Guardian

- **scryfall_id:** `f0282af2-9b3f-4335-92ea-9db9267e8cd2`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Creature — Human Druid
- **Power/toughness:** 0/3
- **Colors / identity:** green / green
- **Keywords:** Defender
- **Set:** TDC — Tarkir: Dragonstorm Commander (common)
- **Oracle text:**

> Defender
> {T}: Add X mana in any combination of colors, where X is the number of creatures you control with defender.

### Abilities, triggers, statics and choices

1. **Defender (static, CR 702.3).** "This creature can't attack." Defender does
   not stop blocking, does not tap the creature, and does not remove abilities.
   It is a characteristic ability that can be granted, removed, or copied.
   `canCreatureAttack` already checks printed Defender, but the check cannot see
   granted/removed defender. The bot attack heuristic must exclude defenders
   through the same predicate, not through power assumptions.
2. **Mana ability (CR 605).** "{T}: Add X mana..." is a mana ability: it has no
   target, could add mana, and is not a loyalty ability, so it does not use the
   stack, cannot be responded to, and resolves immediately. It can be activated
   whenever the controller has priority, including during the process of
   casting a spell or activating another ability (CR 605.3a / 601.2g).
3. **Tap cost and summoning sickness.** The `{T}` is the entire cost. It cannot
   be activated if Axebane Guardian is already tapped. Because it is a creature
   with a `{T}` ability, it is subject to summoning sickness (CR 302.6): it
   cannot be activated unless it has been under its controller's control
   continuously since that player's most recent turn began, or it has haste.
   Haste is not printed here; granting haste (e.g., Vihaan in this slice) must
   make the ability legal. `canActivateTapAbility` already models this for
   printed cards; it must accept granted haste.
4. **Dynamic X.** X is the number of **creatures you control with defender** at
   the moment the ability resolves. This includes:
   - Axebane Guardian itself (it has defender), so X is at least 1 while it is a
     creature with defender;
   - all other creatures with the defender ability from any source (printed,
     granted, copied, token);
   - creatures that are also artifacts, animated permanents, etc., as long as
     they are creatures with defender when the count is taken.
   X is not locked at the time the card entered; it is recomputed each
   activation. If Axebane loses defender, X drops (possibly to 0) and it can
   attack. If another creature gains defender, X rises.
5. **"Any combination of colors."** The controller chooses, on activation, how
   to distribute X mana among the five colors (W, U, B, R, G). Repetition is
   allowed (e.g., {G}{G}{U}). "Colors" means the five colored mana types; it
   does **not** produce colorless `{C}` mana. Each point is a separate mana
   unit for the pool and for restricted-spend rules. If X is 0, the ability is
   still legal but adds nothing; the controller makes no color choice.
6. **No targets / no fizzle.** There is no target; the ability cannot be
   countered by targeting. It can be stifled only by an effect that counters
   activated abilities (which does not prevent the tap cost from being paid).
7. **Choices requiring two seats.** **H** needs a color-distribution prompt for
   X points (a multiset of five colors summing to X) and must show the current
   defender count. **B** needs a policy that spends the produced colors on the
   spell/ability it is casting, preferring colors it still needs and never
   assuming more than X units.

### Edge cases

- Axebane Guardian counts itself only while it is a creature **and** has
  defender. If it is animated off-type or loses defender, recount.
- A creature with defender that is also controlled by the activator counts;
  "you control" is controller-based, not owner-based. Stolen defenders count.
- Defender granted to a noncreature permanent is inert until it becomes a
  creature; only creatures are counted.
- A token copy of Axebane Guardian counts as a defender creature and has its
  own mana ability.
- If the pool already contains mana, the new units are added; the mana does not
  empty until the phase ends (existing pool behavior).
- If X would be 0, the printed ability does not require a color choice; do not
  reject the activation.
- If an effect says "you can't add mana" or restricts which mana can be spent,
  the production/spend checks apply at the pool level.
- The produced mana is not restricted to casting creature spells; "any
  combination of colors" is unrestricted color production.
- If Axebane Guardian has summoning sickness but also gained haste, it may
  activate; if it lost haste after activation, the already-produced mana stays.
- If the defender count changes between the announcement and resolution of
  another spell (during that spell's casting), the count is taken at each
  activation, so sequencing matters.

### Shared primitives needed

- **[partial]** defender reading and attack legality (`canCreatureAttack`),
  with no granted/removed keyword support.
- **[partial]** summoning-sickness check for `{T}` abilities
  (`canActivateTapAbility`), which must see granted haste.
- **[new]** a dynamic-X mana ability that counts a filtered set of creatures
  ("creatures you control with defender") at activation.
- **[new]** free any-color allocation of X mana units at activation, integrated
  with `ManaPool`, restricted-spend rules, and the phase/step mana emptying.
- **[new]** shared human/bot mana policy that can spend any-color units without
  a fixed per-card table; today only fixed/filtered/chosen sources exist.
- **[partial]** defender-count filter over the live battlefield; the bot engine
  keeps its own battlefield model and would need the same count function.

---

## 943. Goatnap

- **scryfall_id:** `7d8dbec5-ae71-4f82-898a-b930ec677403`
- **Mana cost / CMC:** `{2}{R}` / 3
- **Type line:** Sorcery
- **Colors / identity:** red / red
- **Set:** ECL — Lorwyn Eclipsed (uncommon)
- **Oracle text:**

> Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn. If that creature is a Goat, it also gets +3/+0 until end of turn.

### Abilities, triggers, statics and choices

1. **Cast timing and target.** Sorcery: only in the controller's main phase with
   an empty stack (unless an effect permits otherwise). It requires exactly one
   target creature on the battlefield. "Target creature" includes creatures
   controlled by any player, including the caster. Target legality is checked
   when cast and again on resolution; if the target is gone, is no longer a
   creature, has gained protection/shroud/hexproof from the caster, or otherwise
   became an illegal target, the spell has no legal target and **does not
   resolve at all** (it fizzles; nothing happens). Ward triggers when an
   opponent targets; it does not stop the target, it taxes/counters.
2. **Gain control until end of turn (CR 613 layer 2).** On resolution the
   caster becomes the creature's controller; ownership never changes. This is a
   continuous effect with a duration that ends during the cleanup step. The
   creature's "controller" is the caster for all "you control" checks, attacks,
   blocking, sacrifice, and activated abilities. If the creature is a token, it
   still exists and changes controller; tokens are not exiled by control change.
   If the creature is a commander, nothing special happens (no command-zone
   option; it is not leaving the battlefield).
3. **Untap.** Untap the creature as part of resolution. If it was tapped, it
   becomes untapped; if it was already untapped, no change. This generates an
   "untaps"/"becomes untapped" event (relevant to untap triggers) but is not an
   enters event. Untapping does not remove the creature from combat if this is
   somehow cast during combat via an effect that bypasses sorcery timing, and it
   does not let a tapped-and-removed blocker block again.
4. **Haste until end of turn.** Haste (CR 702.10) lets the creature attack and
   use `{T}` abilities despite summoning sickness. Because control changed
   during the turn, the creature has **not** been under the caster's control
   continuously since the turn began, so without this grant it would be unable
   to attack or tap; the grant is what makes the theft immediately useful.
   Haste is redundant if already printed. It expires in cleanup with the
   control-change effect.
5. **The Goat conditional.** "If that creature is a Goat, it also gets +3/+0
   until end of turn." The condition is evaluated **on resolution**, using the
   creature's subtypes at that moment. "Goat" is a creature subtype; a creature
   with changeling is every creature type, including Goat, and qualifies. If the
   creature changes subtypes later in the turn, the already-applied +3/+0
   persists (it is a P/T effect on the object until end of turn); it does not
   turn off if the creature stops being a Goat later. If the creature is not a
   Goat at resolution, no bonus, even if it becomes one later.
6. **Layer/duration interactions.** Control change (layer 2), then untap, then
   haste (layer 6), then the Goat P/T bonus (layer 7c) all apply as one
   resolution. At cleanup all "until end of turn" effects end simultaneously:
   control reverts and haste/+3/+0 disappear. If another control effect also
   applies, use the normal layer/timestamp rules; a later-applied control effect
   can override. If the creature leaves the battlefield, the effects end
   immediately (they are tied to that object); a returned card is a new object
   with no control change and no bonuses.
7. **Choices requiring two seats.** **H** needs a target picker showing legal
   creatures across all seats. **B** needs a policy for when to steal (e.g.,
   take the biggest attacker/blocker, prefer a Goat for the bonus, avoid
   stealing when it cannot attack, consider whether the creature can block).
   Both use the same legality/control code.

### Edge cases

- If the target is already controlled by the caster, the control effect is
  redundant but the untap, haste, and Goat bonus still apply. The creature
  returns to the caster's control at end of turn in the ordinary case.
- If the target gains protection from red in response to the cast, it becomes
  an illegal target and the spell fizzles (no untap, no haste, no bonus).
- If the target becomes a noncreature (e.g., a Vehicle that stops being crewed)
  before resolution, it is an illegal target; fizzle.
- If the target is a token, control changes and it is untapped; nothing exiles
  it. If it later leaves the battlefield, the control effect ends.
- Attachments do not change controller: auras and equipment stay attached to
  the creature; their controllers are unchanged. Auras controlled by an
  opponent remain and continue to apply. Equipment stays controlled by its
  controller and remains attached.
- The creature does not get summoning sickness removed by the untap; it is
  still summoning sick for the new controller, and only the haste grant makes
  attacking/`{T}` legal. If the haste grant is removed before combat, it cannot
  attack.
- If the creature is a Goat with changeling, the bonus applies. If it is a
  Goat token, it applies.
- If the creature has "can't gain control of" restrictions or is protected by a
  "creatures you control can't be controlled by opponents" effect, the control
  change is disallowed by that restriction; verify the interaction and do not
  move the creature.
- At end of turn the creature returns to its owner if no other control effect
  remains; if another "gain control" effect with a later end still applies, it
  remains with that controller.
- If the spell is copied, the copy also gains control until end of turn; the
  last one applied wins in layer order, and both durations end together.
- If the creature is a commander and the spell is somehow countered, nothing
  happens; control change alone never sends a commander to the command zone.
- The Goat check uses a subtype query that must see type-changing effects
  (e.g., Don Andres in this slice), not just the printed type line.

### Shared primitives needed

- **[new]** owner vs. controller on every permanent and token; today there is
  no owner field at all.
- **[new]** control-change continuous effect with an end-of-turn duration and
  layer-2 timestamp ordering; no control effects exist today.
- **[new]** untap event primitive (the engine can toggle `tapped`, but there is
  no event/trigger support for untapping).
- **[new]** keyword grant/removal with duration (haste); `cardHasKeyword` reads
  only printed text.
- **[new]** duration-aware P/T modification (+3/+0) with cleanup expiry.
- **[new]** dynamic subtype query (Goat, changeling, type-changing effects).
- **[new]** sorcery target resolution with a real fizzle gate; the current
  `applyEffectsBatch` path does not model target legality.
- **[new]** bot policy for control-steal timing and target choice sharing the
  human target/legality function.
- **[partial]** protection/ward/shroud/hexproof targeting checks exist only for
  equipment (`equipment.ts`), not for spells.

---

## 944. Don Andres, the Renegade

- **scryfall_id:** `3cf9f3ae-694d-4d37-9498-4bdd1723a55e`
- **Mana cost / CMC:** `{1}{U}{B}{R}` / 4
- **Type line:** Legendary Creature — Vampire Pirate
- **Power/toughness:** 4/3
- **Colors / identity:** black, red, blue / black, red, blue
- **Keywords:** `Treasure` (note: this is not a keyword ability; the local
  `keywords` field contains it because the card mentions Treasure, and
  `cardHasKeyword(card, 'Treasure')` will match it — treat that as a data quirk,
  not a rules keyword)
- **Set:** LCC — The Lost Caverns of Ixalan Commander (mythic)
- **Oracle text:**

> Each creature you control but don't own gets +2/+2, has menace and deathtouch, and is a Pirate in addition to its other types.
> Whenever you cast a noncreature spell you don't own, create two tapped Treasure tokens.

### Abilities, triggers, statics and choices

1. **Static ability — scope "you control but don't own."** This requires both a
   **controller** and an **owner** for every permanent, including tokens. It
   affects a creature when, and only when, the effect's controller controls it
   and does not own it. Cases that qualify:
   - a creature stolen from another player with a control-change effect
     (Goatnap, Threaten, etc.);
   - a card owned by another player that entered under this controller's
     control (e.g., reanimated from an opponent's graveyard, cast from an
     opponent's library with a permission effect, or put onto the battlefield
     under this controller's control);
   - a token that this controller controls but did not create (e.g., a token
     created by the opponent and then stolen), because a token is owned by the
     player who created it (CR 111.2).
   A creature this controller **owns** but another player controls does **not**
   qualify. The ability is dynamic: control changes and ownership never change,
   so the set updates as control changes.
2. **Static grants, in layer order.** For each qualifying creature:
   - **+2/+2** — layer 7c P/T modification; stacks with counters and other
     pumps.
   - **Menace** — layer 6 keyword grant. Menace (CR 702.111) means the creature
     can't be blocked except by two or more creatures. It is a blocking
     restriction checked at declare-blockers; a single blocker is illegal. Two
     or more blockers may block; the attacker still assigns damage in order.
   - **Deathtouch** — layer 6 keyword grant. Any positive amount of damage the
     creature deals to another creature is lethal (CR 702.2), including combat,
     fight, and other damage. It does not affect damage to players/planeswalkers/
     battles.
   - **"is a Pirate in addition to its other types"** — layer 4 type-changing
     effect. Adds the creature type Pirate, preserving all other types and
     subtypes. This matters for Pirate tribal effects, for the "outlaw" category
     (Vihaan), and for any "choose a creature type" effects. It does not add or
     remove other types.
   The grants are abilities of Don Andres, not of the affected creature. They
   end if Don Andres leaves the battlefield, loses the ability, or is phased
   out. Layer/timestamp interactions with an effect that makes the creature
   "lose all abilities" must be resolved in layer 6 order; a grant applied after
   the ability-removal effect can survive it.
3. **Legendary.** Only one Don Andres may be controlled by a player at a time;
   the legend rule is a state-based action and the controller chooses which
   copy to keep. A Token copy is also legendary.
4. **Cast trigger — "Whenever you cast a noncreature spell you don't own."**
   - It triggers on the **cast** event (the spell being put on the stack), not
     on resolution. It triggers once per spell cast. If the spell is countered,
     the trigger has already been put on the stack and still resolves, creating
     the Treasures.
   - "Noncreature spell" uses the spell's characteristics on the stack: an
     instant, sorcery, artifact, enchantment, planeswalker, or battle spell is
     noncreature; a creature spell (including artifact creature) is not. A
     modal double-faced card is checked by the face being cast. A spell with
     changeling is still a creature spell if it is a creature.
   - "you don't own" uses the **owner of the card**, not the caster. Casting
     your own spell never triggers. Casting an opponent's card via a permission
     effect (from their graveyard, exile, hand, or library) triggers. A **copy
     of a spell** is not cast, so it does not trigger. A spell with no owner
     (some copies) is an edge: "you don't own it" is true if you are not its
     owner; verify the copy/spell-owner ruling rather than assuming.
   - The trigger is controlled by the caster and goes on the stack above the
     spell; it resolves first. The source (Don Andres) need not still be on the
     battlefield at resolution.
5. **Treasure tokens.** "Create two tapped Treasure tokens." Each token is an
   artifact with the Treasure subtype and the intrinsic ability
   "{T}, Sacrifice this artifact: Add one mana of any color." They enter
   **tapped** (this is a distinct enters-tapped replacement, unlike the current
   `create_token` path which always creates untapped tokens). They are artifacts
   (not creatures), have no power/toughness, and have no summoning sickness
   because they are not creatures. They can be sacrificed for mana immediately
   even though tapped? No — the Treasure's ability requires `{T}`, so a tapped
   Treasure cannot be tapped for mana until it untaps; it can still be
   sacrificed to other costs. This tapped-entry detail matters for mana math.
6. **Choices requiring two seats.** The static ability is automatic; no choice.
   The trigger is automatic (no "may"). The only decisions are the turn's
   ordinary ones (which spells to cast, which Treasures to spend). Both seats
   must use the same owner/controller model so the trigger fires identically.

### Edge cases

- A token created by the opponent and stolen is owned by the opponent, so it
  qualifies for the buff if controlled by Don Andres's controller.
- A creature this controller owns but has lost control of does not qualify,
  even if it is a Pirate.
- If Don Andres changes controllers, "you" changes: the buff and the cast
  trigger follow the new controller.
- Two Don Andres controlled by different players each buff their own
  stolen creatures; they do not stack on the same creature unless that creature
  is controlled-but-not-owned by both (impossible for one creature at once).
- Menace plus trample/deathtouch: a single blocker is illegal; if two block, the
  attacker orders them; deathtouch makes one damage lethal, and trample can
  carry the rest over (if trample is also granted by another effect).
- The Pirate type addition can turn the creature into an outlaw for Vihaan;
  this is a real dependency between cards in this slice and must recalculate.
- If a qualifying creature is also an artifact/Vehicle that stops being a
  creature, it stops qualifying while it is not a creature; if it becomes a
  creature again in the same turn, the static ability applies again.
- The cast trigger requires the spell's **owner**; casting a spell you own but
  that was put into your graveyard by an opponent does not trigger. Casting an
  opponent's spell does.
- If the cast spell is a noncreature artifact creature? An artifact creature
  spell is a creature spell; not noncreature. If an artifact card is also an
  instant/sorcery? Not possible in normal cards; use the card's types.
- If the spell is cast and then the cast trigger is countered, no Treasures; if
  the spell is countered after the trigger resolves, Treasures remain.
- If the Treasure tokens are created but an effect replaces token creation
  (e.g., "if you would create a token, create twice that many" or "can't create
  tokens"), apply the replacement.
- Tapped Treasures entering is not the same as "enters tapped" on a land; no
  choice and no untap step interaction beyond the normal untap.
- If the local `keywords` field contains "Treasure", do not let keyword-based
  rules treat Don Andres as having a Treasure keyword ability; it is data noise.

### Shared primitives needed

- **[new]** owner field for permanents and tokens; controller field separate
  from owner; no owner/controller distinction exists in `TabletopCardItem`.
- **[new]** continuous-effect layer system (layer 4 type change, layer 6
  keyword grant, layer 7c P/T) with dynamic recalculation as the battlefield
  changes.
- **[new]** keyword grants (menace, deathtouch) visible to combat and damage
  resolution; `cardHasKeyword` only reads printed text.
- **[new]** menace blocking restriction in both human and bot combat.
- **[new]** deathtouch in the shared damage resolver (currently only a bot
  blocker heuristic).
- **[new]** subtype addition/query ("is a Pirate") that sees layer-4 effects,
  changeling, and other type changes.
- **[new]** a cast event with spell characteristics and card owner; the stack
  currently stores parsed effects, not cast metadata.
- **[new]** tapped token creation and token ownership; `buildTokenCard` has no
  owner and `create_token` always creates untapped.
- **[partial]** Treasure token model exists (name/type/mana ability) but is not
  owner-tagged, not tapped-capable, and not shared with the general token path.
- **[new]** shared human/bot resolution of the cast trigger (the bot engine has
  no cast triggers at all).

---

## 945. Howling Gale

- **scryfall_id:** `9917cf32-0236-4463-9b1d-e8193754ff97`
- **Mana cost / CMC:** `{1}{G}` / 2
- **Type line:** Instant
- **Colors / identity:** green / green
- **Keywords:** Flashback
- **Set:** ODY — Odyssey (uncommon)
- **Oracle text:**

> Howling Gale deals 1 damage to each creature with flying and each player.
> Flashback {1}{G} (You may cast this card from your graveyard for its flashback cost. Then exile it.)

### Abilities, triggers, statics and choices

1. **Instant timing.** It can be cast any time the caster has priority,
   including in response to other spells/abilities and during combat. It has no
   targets, so it cannot be fizzled by target legality.
2. **Resolution — two simultaneous damage sets.** The spell deals 1 damage to:
   - **each creature with flying** on the battlefield, controlled by any player,
     including the caster's own creatures; and
   - **each player** in the game, including the caster.
   The sets are determined **at resolution**, not at cast: a creature that gains
   flying before resolution is hit; one that loses flying is not. A creature
   that enters after the cast but before resolution is hit if it has flying.
   Damage to all recipients is dealt simultaneously as one resolution event.
3. **Flying filter.** "Creature with flying" uses the current characteristics
   (printed or granted flying). Reach does not count. A noncreature permanent
   that is not a creature at resolution is not hit even if it has flying-like
   text. A Vehicle that is currently a creature with flying is hit. Tokens are
   hit. A creature with flying and protection from green is still a creature
   with flying but the damage is prevented by protection (D.E.B.T.); it is not
   removed from the set.
4. **Damage to players.** Each player loses 1 life for the damage. Damage
   triggers ("whenever a player is dealt damage", "whenever you're dealt
   damage") fire. If the damage source had infect it would give poison instead,
   but Howling Gale has no infect; if an effect grants it infect at the relevant
   time, use the generic resolver. Commander damage does not apply (this is
   spell damage, not combat damage from a commander).
5. **Damage to creatures.** Mark 1 damage on each flying creature. State-based
   actions then destroy creatures with lethal damage (toughness 0 or less, or
   damage >= toughness), and deathtouch is irrelevant unless the source somehow
   has it (it does not). Damage prevention/replacement ("prevent all damage",
   "damage can't be prevented", protection, "if a creature would be dealt
   damage, prevent it") is applied per recipient.
6. **Color of the source.** Howling Gale is green (its mana cost is `{1}{G}`).
   Protection from green prevents its damage. A copy of the spell is also green.
   The spell's color is not changed by flashback.
7. **Flashback (CR 702.33).** A static ability functioning in the graveyard:
   "You may cast this card from your graveyard for its flashback cost" plus
   "If this spell was cast from a graveyard, exile it instead of putting it
   into its owner's graveyard as it resolves."
   - The caster may cast it from **their** graveyard (normally their own card;
     if another player's card is in their graveyard and the permission applies,
     verify ownership/legality) for `{1}{G}` instead of `{1}{G}`. (Here the
     flashback cost equals the mana cost, but it is still an alternative cost
     and is treated as such.)
   - It is still an instant for timing. Mana value on the stack is 2 (the
     printed mana value), not the flashback cost; cost increases/reductions
     apply to the flashback cost.
   - If it resolves, it is exiled as it leaves the stack. If it is **countered**
     or otherwise leaves the stack without resolving, it goes to its owner's
     graveyard and can be flashed back again later (there is no per-turn or
     per-game flashback limit beyond the card being in the graveyard).
   - If the card is exiled from the graveyard in response to the flashback
     cast, the spell is already on the stack and still resolves; the exile does
     not affect the spell.
   - If an effect says cards can't be cast from graveyards, flashback is
     unusable. If the card is a commander, the owner may redirect the
     would-be exile to the command zone (CR 903.9); the spell still resolved
     and dealt damage.
   - A copy of the spell is not exiled by flashback (it is not a card).
8. **Choices requiring two seats.** No targets and no modes. **H** needs a
   graveyard affordance to cast with flashback and a clear indication that the
   card will be exiled on resolution. **B** needs a policy for when to flash it
   back (e.g., to sweep small flyers or to finish players), using the same
   legality/cost function as the human seat.

### Edge cases

- The spell hits the caster's own flying creatures; do not exclude them.
- In multiplayer it hits every player, not just opponents, and every flying
  creature on every battlefield.
- A creature that gains flying in response (before resolution) is hit; a
  creature that loses flying in response is not hit.
- A creature with flying that is also a player? Not possible; sets are disjoint
  in practice.
- If a creature with flying has protection from green, it is still selected but
  the damage is prevented. If the damage is prevented, no damage triggers fire
  for that creature.
- If a player has an effect that says "damage can't reduce your life below 1"
  or "you can't lose life", apply the replacement; the player stays alive and
  damage triggers still fire for damage actually dealt.
- If the library/graveyard is affected by the spell? No; no zone changes except
  the spell's own exit.
- If the spell is cast normally (not flashback), it goes to the graveyard after
  resolution; it does not exile.
- If the spell is cast via flashback and then the card is somehow returned to
  hand before resolution (e.g., an effect returns it), the spell is still on the
  stack; the return effect can target the card only in the graveyard if it is
  still there, which it is not once cast. Verify unusual zone-change effects.
- If the spell is cast via flashback and countered, it goes to the graveyard;
  a later flashback is legal.
- If flashback is used on a card that has been granted "you may cast this card
  from your graveyard" by another effect, the two permissions are separate;
  using flashback still applies its exile replacement, using the other
  permission does not.
- If the card is cast with flashback and an effect copies it, the copy deals
  damage but is not exiled as a card; the original is exiled on resolution.
- If the spell's damage is doubled/replaced, apply per recipient; flying-set
  membership is still determined at resolution.

### Shared primitives needed

- **[new]** a mass damage resolver over a characteristic-filtered set
  (creatures with flying) plus all players, simultaneous, with
  prevention/replacement/protection.
- **[partial]** flying reading (`cardHasKeyword`), with no granted flying or
  protection-at-damage handling.
- **[new]** protection-from-color at damage time; today protection is only a
  shroud/hexproof-style targeting check for equipment.
- **[new]** player damage triggers and the distinction between damage and life
  loss.
- **[new]** flashback: graveyard cast permission, alternative cost, and the
  "exile on resolution" replacement; no graveyard-cast path exists.
- **[new]** graveyard affordance/legality shared by human and bot, plus a
  bot policy for flashback timing.
- **[partial]** spell/stack model (`StackItem`) has no alternative-cost,
  cast-zone, or "cast from graveyard" metadata, and no fizzle/resolution gate.
- **[new]** spell copy handling for mass damage (copies are not cards and are
  not exiled).

---

## 946. Colossal Growth

- **scryfall_id:** `d9142f35-75f4-44c7-b03c-79c4a2d43c88`
- **Mana cost / CMC:** `{1}{G}` / 2
- **Type line:** Instant
- **Colors / identity:** green / green, red
- **Keywords:** Kicker
- **Set:** DMU — Dominaria United (common)
- **Oracle text:**

> Kicker {R} (You may pay an additional {R} as you cast this spell.)
> Target creature gets +3/+3 until end of turn. If this spell was kicked, instead that creature gets +4/+4 and gains trample and haste until end of turn.

### Abilities, triggers, statics and choices

1. **Instant timing and one target.** Cast any time the caster has priority.
   Requires exactly one target creature. Target legality is checked on cast and
   again on resolution; if the target is gone, is no longer a creature, or
   gained protection/shroud/hexproof from the caster, the spell fizzles (no
   bonus). Ward triggers when an opponent targets.
2. **Kicker (CR 702.32) as an optional additional cost.** "You may pay an
   additional {R} as you cast this spell." The choice is made as part of
   casting (before the spell is on the stack and before targets? Targets are
   chosen as part of casting; kicker is announced while casting). If the player
   pays the additional `{R}`, the spell **was kicked**; otherwise it was not.
   Kicker is not a mode and not a target; it is extra cost. If the player cannot
   produce `{R}`, they may still cast it unkicked. Cost increases and reductions
   apply to the total cost; the `{R}` must still be paid (a generic reduction
   cannot erase a colored requirement). The kicked status is stored on the spell
   and checked at resolution.
3. **Kicked status and copies.** A copy of the spell copies whether it was
   kicked (the copy has the same kicked status and effect as the original).
   If the spell is cast again (e.g., from a graveyard with a permission), the
   new cast chooses kicker independently.
4. **Base effect (unkicked).** The target creature gets **+3/+3 until end of
   turn** (layer 7c P/T modification). It expires during cleanup. It applies to
   the creature object; if the creature leaves and returns, the new object is
   unaffected. Counters and other pumps stack.
5. **Kicked effect (replacement, not addition).** "If this spell was kicked,
   **instead** that creature gets +4/+4 and gains trample and haste until end of
   turn." The base +3/+3 is replaced; the creature does not get +3/+3 and
   +4/+4. It gets:
   - **+4/+4** (layer 7c) until end of turn;
   - **trample** (CR 702.19): when assigning combat damage, after assigning
     lethal damage to all blockers, the excess can be assigned to the player/
     planeswalker/battle being attacked. With deathtouch, one damage is lethal.
     Trample also matters with multiple blockers (damage assignment order) and
     with damage prevention/replacement.
   - **haste** (CR 702.10): can attack and use `{T}` abilities despite
     summoning sickness. Granting haste after attackers are declared does not
     add an attack; granting it before declare-attackers does.
   All three expire in cleanup.
6. **Target can be any creature.** The spell can target an opponent's creature;
   the bonuses then help the opponent. The rules do not forbid it. Bots should
   not do so unless a policy deliberately does (it is almost always wrong).
7. **Choices requiring two seats.** **H** needs a kicker toggle showing the
   total cost, plus the target picker. **B** needs a policy: kick when the
   extra `{R}` is available and the trample/haste/+4/+4 matters (e.g., lethal
   trample push or breaking through a blocker), otherwise cast unkicked; never
   target an opponent's creature unless a specific plan requires it. Both use
   the same kicker/cost/target functions.

### Edge cases

- If the creature gains protection from green in response, it becomes an
  illegal target; the spell fizzles and no bonus (kicked or not).
- If the creature becomes a noncreature before resolution, fizzle.
- If the creature is a token, the bonuses apply normally.
- Trample + deathtouch (from another effect): one damage is lethal; excess can
  trample over. Trample + first strike: the first-strike damage step assigns
  and tramples first, then the normal step if the attacker survives.
- Trample only matters when the creature is attacking; granting trample to a
  blocking creature or to a creature not in combat is inert.
- Haste does not untap the creature; a tapped creature still can't attack.
- If the target already has trample/haste, the grants are redundant.
- If the kicked spell is countered, no bonus is applied; the mana is spent.
- If an effect increases the cost, the player still chooses kicker; if they
  can't pay the increased total, the cast is illegal.
- If the spell is copied while kicked, the copy applies the kicked effect; the
  copy is not cast and does not choose kicker.
- If multiple "until end of turn" pumps apply, they stack; all expire
  simultaneously at cleanup.
- If the creature is a commander, no special interaction.
- If the spell is cast with flashback-like permission (not on this card), the
  kicker choice is made per cast.

### Shared primitives needed

- **[new]** kicker: optional additional cost, a per-cast "was kicked" flag on
  the stack object, and cost accounting that includes it.
- **[new]** "if kicked, instead" effect selection (base vs. kicked resolution),
  shared by both seats.
- **[new]** duration-aware P/T modification (+3/+3 / +4/+4) with cleanup.
- **[new]** keyword grants (trample, haste) with duration, visible to combat.
- **[new]** trample combat-damage assignment in both human and bot combat.
- **[partial]** haste exists only as a printed-keyword text check for summoning
  sickness; it must see grants.
- **[new]** real target legality/fizzle gate for an instant; the current effect
  batch path has none.
- **[partial]** protection/ward/hexproof only for equipment targeting.
- **[new]** bot kicker policy and target policy sharing the human cost/legality
  functions.

---

## 947. Vihaan, Goldwaker

- **scryfall_id:** `7b549690-72eb-4244-bb66-996a2bd1027e`
- **Mana cost / CMC:** `{R}{W}{B}` / 3
- **Type line:** Legendary Creature — Dwarf Warlock
- **Power/toughness:** 3/3
- **Colors / identity:** black, red, white / black, red, white
- **Set:** OTC — Outlaws of Thunder Junction Commander (mythic)
- **Oracle text:**

> Other outlaws you control have vigilance and haste. (Assassins, Mercenaries, Pirates, Rogues, and Warlocks are outlaws.)
> At the beginning of combat on your turn, you may have Treasures you control become 3/3 Construct Assassin artifact creatures in addition to their other types until end of turn.

### Abilities, triggers, statics and choices

1. **"Outlaw" category.** The rules define outlaws as creatures with at least one
   of the creature types Assassin, Mercenary, Pirate, Rogue, or Warlock. This is
   a category query, not a keyword: it must see printed types, type-changing
   effects (layer 4), changeling (which grants all creature types), and any
   granted subtype. A permanent with one of those types qualifies; adding
   another type does not remove the outlaw status.
2. **Static ability — "Other outlaws you control have vigilance and haste."**
   - "Other" excludes Vihaan itself. Vihaan is a Warlock and therefore an
     outlaw, but it does not grant itself these keywords from this ability
     (another source could still give it vigilance/haste).
   - It applies to each qualifying permanent controlled by Vihaan's controller.
     The keywords are granted in layer 6 and are dynamic: as creatures gain/
     lose outlaw types, change control, or enter/leave, the grant updates. If
     Vihaan leaves the battlefield or loses the ability, the grant ends.
   - **Vigilance** (CR 702.20): attacking doesn't cause the creature to tap, so
     it can attack and remain untapped to block later (and can use `{T}`
     abilities in the same turn if otherwise legal). It does not prevent the
     creature from being tapped by other effects.
   - **Haste** (CR 702.10): the creature can attack and use `{T}` abilities
     despite summoning sickness.
   - The keywords only matter while the permanent is a creature; an outlaw
     permanent that is not currently a creature has the keywords but cannot use
     them until it becomes a creature.
3. **Beginning-of-combat trigger.** "At the beginning of combat on your turn,
   you may have Treasures you control become..." This is a triggered ability
   that triggers at the beginning of the **beginning-of-combat step** on the
   controller's turn only (not opponents' turns). It goes on the stack; players
   can respond. It resolves before the declare-attackers step, so animated
   Treasures can attack that combat.
4. **Optional choice ("you may").** The controller chooses yes or no on
   resolution. If no, nothing happens. If yes, the effect applies to the set of
   **Treasures you control at the moment the effect begins** (resolution).
   Because this is a continuous effect generated by a resolved ability, its
   affected set is locked at resolution (CR 611.2c): a Treasure that enters
   later in the turn is **not** animated; a Treasure that left before resolution
   is not affected. A Treasure that changes control after resolution remains
   animated (the effect is on the object).
5. **Animation effect (layers 4 and 7b).** Each affected Treasure:
   - gains the **creature** card type and the **Construct** and **Assassin**
     creature subtypes, in addition to its existing types (it stays an artifact
     and a Treasure);
   - has its base power and toughness set to **3/3** (layer 7b). Counters,
     pumps, and other layer-7c effects are applied on top of the 3/3 base;
   - is an artifact creature, so it can attack, block, take damage, die, be
     equipped, and be affected by creature-only effects.
   The animation lasts until end of turn and ends during cleanup. The Treasure's
   own Treasure mana ability is retained (the subtype and ability are not
   removed), so while animated it is a 3/3 artifact creature with
   "{T}, Sacrifice this artifact: Add one mana of any color."
6. **Dependency with the static ability.** Animated Treasures gain the Assassin
   creature type, so they become outlaws controlled by Vihaan's controller and
   are "other" than Vihaan. The static ability therefore grants them vigilance
   and haste immediately after the animation resolves. Consequences:
   - They can attack without tapping (vigilance) in the very combat that
     triggered the animation.
   - They can attack/use `{T}` despite summoning sickness (haste). If the
     Treasure entered this turn, it is summoning sick as a creature, but haste
     solves it; if it was already on the battlefield since before the turn, it
     may not be summoning sick anyway.
   - They can tap for Treasure mana in that combat despite being creatures,
     thanks to haste.
   This dependency must be recomputed after the animation, not precomputed from
   the printed types.
7. **Trigger while Vihaan is gone.** If Vihaan leaves the battlefield before the
   trigger resolves, the trigger still resolves and can animate Treasures (the
   effect does not depend on the source). If Vihaan is gone, the static grants
   are gone, so the animated Treasures may not have vigilance/haste from Vihaan
   (they may still attack if not summoning sick and can tap if untapped, but
   they do not get the grants).
8. **Legendary.** Only one Vihaan per controller; legend rule applies.
9. **Choices requiring two seats.** The trigger is a yes/no "may." **H** needs
   a prompt at beginning of combat showing the Treasures that will be animated
   and the resulting outlaws. **B** needs a policy: animate when the extra
   bodies/attackers or vigilance blocks are worth it (e.g., enough Treasures to
   threaten lethal or to block), otherwise decline. Both use the same
   animation/layer code.

### Edge cases

- A Treasure that enters after the trigger resolves is not animated, even if it
  is a Treasure you control at that later time.
- A Treasure that leaves and returns is a new object and is not animated.
- If a Treasure is already a creature (animated by another effect), the
  animation still applies: base P/T 3/3 and added types; counters and other
  pumps apply on top.
- If a Treasure has counters, they remain and modify the 3/3 base.
- If a Treasure is a token, it is still a token; when it leaves the
  battlefield it ceases to exist.
- If the animated Treasure dies in combat, it goes to the graveyard (or ceases
  to exist if a token). Any "dies" triggers see an artifact creature.
- If an effect removes the Treasure subtype after animation, the mana ability
  is lost only if the ability is tied to the subtype/printing; the animation
  itself only added types. Verify the model's card definition for the ability.
- If a Treasure gains/loses outlaw types during the turn, the static grant
  updates dynamically.
- If Vihaan changes controllers, "you control" and "your turn" follow the new
  controller; the trigger fires on that controller's turn.
- The animation is not a copy effect and does not set loyalty or add creature
  types permanently; it ends at cleanup even if the Treasure is somehow
  removed from the battlefield and returned in the same turn (new object).
- If the trigger is copied/stifled, resolve each copy independently; a copy
  after the first applies to the (possibly already animated) Treasures and is
  redundant.
- If there are no Treasures, choosing yes does nothing.
- The "may" is chosen on resolution, not at trigger; responding to the trigger
  can change which Treasures are present.
- Vigilance does not untap a tapped creature; an already tapped Treasure
  animated and granted vigilance still cannot attack (it is tapped).
- Haste does not grant an extra attack; animating after attackers are declared
  does not let the new creatures attack that combat (but the trigger resolves
  in beginning-of-combat, before declare attackers, so this is normally not an
  issue).

### Shared primitives needed

- **[new]** the "outlaw" category query over dynamic creature types, including
  changeling and layer-4 type changes.
- **[new]** vigilance and haste as granted keywords visible to attack/tap
  legality; `doesAttackTapCard` reads only printed vigilance and
  `canActivateTapAbility`/`canCreatureAttack` read only printed haste.
- **[new]** a static keyword-granting continuous effect with dynamic
  recalculation and "other" self-exclusion.
- **[new]** a beginning-of-combat triggered ability (the engine has only
  upkeep/end phase triggers).
- **[new]** an optional "may" trigger and resolution-time choice shared by
  seats.
- **[new]** type-changing + base-P/T-setting continuous effect (layers 4 and
  7b) with a locked affected set and an end-of-turn duration.
- **[new]** Treasure subtype query and Treasure tokens on the battlefield; the
  current Treasure helper is name/type based and not a general permanent query.
- **[new]** dependency resolution between the animation and the static grant
  (recompute after the effect resolves).
- **[new]** bot policy for the animation decision.

---

## 948. Gallows Warden

- **scryfall_id:** `15947b20-8c8e-42ed-9599-8b180a382d21`
- **Mana cost / CMC:** `{4}{W}` / 5
- **Type line:** Creature — Spirit
- **Power/toughness:** 3/3
- **Colors / identity:** white / white
- **Keywords:** Flying
- **Set:** ISD — Innistrad (uncommon)
- **Oracle text:**

> Flying
> Other Spirit creatures you control get +0/+1.

### Abilities, triggers, statics and choices

1. **Flying (static, CR 702.9).** Blocked only by flying/reach; can block any
   attacker; checked at declare-blockers and damage assignment. Both seats need
   the same blocker-legality predicate.
2. **Static ability — "Other Spirit creatures you control get +0/+1."**
   - "Other" excludes Gallows Warden itself. It does not buff itself.
   - "Spirit creatures you control": current creature type Spirit (printed,
     granted, changeling, or type-changed) and controlled by Gallows Warden's
     controller. The set is dynamic: Spirits that enter later get the buff;
     Spirits that leave, change control, or stop being Spirits lose it.
   - **+0/+1** is a layer 7c toughness modification. Power is unchanged. It
     stacks with other toughness modifiers and counters, and it matters for
     lethal damage and state-based actions (a 2/2 Spirit becomes 2/3).
   - The buff is an ability of Gallows Warden; it ends if Gallows Warden leaves
     the battlefield, loses all abilities, or is phased out.
   - It applies to other copies of Gallows Warden (each is a Spirit creature
     controlled by the same player), so two Wardens each buff the other: both
     become 3/4. Three Wardens each get +0/+2.
3. **No choices.** The static ability is automatic. The only decisions are
   ordinary attack/block decisions.
4. **Combat.** Gallows Warden itself is a 3/3 flying Spirit that does not buff
   itself; it can attack/block, block flyers, and be blocked only by flying/
   reach. Other Spirits with the buff are tougher and may survive damage they
   otherwise would not.

### Edge cases

- Gallows Warden does not buff itself, even though it is a Spirit; "other"
  excludes only the source, so other Wardens are buffed.
- Two or more Wardens stack their +0/+1 on each other.
- A Spirit with changeling is a Spirit and gets the buff.
- A creature that becomes a Spirit after entering gets the buff; one that stops
  being a Spirit loses it.
- If Gallows Warden is a token copy, it still buffs other Spirits and is not
  buffed by itself; it is buffed by other Wardens.
- If Gallows Warden loses all abilities (e.g., a "loses all abilities" effect),
  the buff ends. Layer/timestamp order with the ability-removal effect matters.
- If Gallows Warden is phased out, its static ability does not apply (phased-out
  permanents are treated as nonexistent for most purposes); when it phases in,
  the buff resumes.
- A Spirit that is also an artifact/Vehicle but not currently a creature does
  not get the buff until it is a creature.
- Damage marked on a Spirit before/after the buff: toughness is recalculated
  continuously; lethal damage is re-evaluated with the current toughness, and
  state-based actions check after each event.
- The buff does not prevent damage or grant indestructible; a 0-toughness
  Spirit still dies.
- If the Spirit has protection, the buff still applies (it is not damage).

### Shared primitives needed

- **[partial]** flying reading (`cardHasKeyword`), with no blocker-legality or
  granted flying.
- **[new]** a subtype-filtered static P/T buff (layer 7c) with dynamic
  recalculation, "other" self-exclusion, and multiple-copy stacking.
- **[new]** dynamic subtype query (Spirit, changeling, type changes).
- **[new]** continuous-effect recalculation visible to damage/lethal checks in
  both the human combat path and the bot combat path.
- **[partial]** the bot's toughness heuristic uses printed/defined values and
  would not see a granted toughness buff.

---

## 949. K'un-Lun Warrior

- **scryfall_id:** `e6e8359d-12be-49be-8cbe-6a3b8506a9e6`
- **Mana cost / CMC:** `{1}{R}` / 2
- **Type line:** Creature — Human Warrior Hero
- **Power/toughness:** 2/2
- **Colors / identity:** red / red
- **Keywords:** none
- **Set:** MSH — Marvel Super Heroes (common)
- **Oracle text:**

> When this creature enters, you may sacrifice an artifact or discard a card. If you do, draw a card.

### Abilities, triggers, statics and choices

1. **Enters-the-battlefield trigger.** "When this creature enters..." triggers
   when the permanent enters the battlefield from any zone (cast, reanimated,
   blinked, token copy, put onto the battlefield by an effect), under any
   controller. It triggers once per entry; blinking/reanimating it creates a
   new object and triggers again. It uses the stack, targets nothing, and can
   be responded to. If the Warrior leaves the battlefield before the trigger
   resolves, the ability still resolves (the sacrifice/discard/draw do not
   depend on the Warrior being present).
2. **Optional choice ("you may").** The controller chooses on resolution
   whether to do one of:
   - **sacrifice an artifact** they control, or
   - **discard a card** from their hand.
   "Or" is exclusive: the controller may do exactly one, not both. If they
   choose not to (or cannot), nothing happens and no card is drawn. The choice
   is made on resolution, not at trigger; there is no target and no window
   between choosing and acting. The artifact is chosen at resolution; it can be
   any artifact the controller controls (including a Treasure token, an
   Equipment, an artifact creature, or the Warrior itself if it is somehow an
   artifact). "Sacrifice" requires a permanent the controller controls; an
   artifact they do not control cannot be sacrificed.
3. **Discard.** If the controller chooses discard, they choose a card in hand
   and move it to their graveyard. This triggers discard-related abilities and
   can be replaced/modified by madness and similar effects. If the hand is
   empty, the discard option is unavailable.
4. **"If you do, draw a card."** The draw happens only if the sacrifice or
   discard actually occurred. If the chosen action is impossible, or the
   player declines, no draw. Drawing is not a may; if the action happened, the
   controller draws one card. Drawing from an empty library causes that player
   to lose the game (CR 121.5 / state-based loss), which is a real edge for a
   low-library player.
5. **Sacrifice triggers and death.** Sacrificing an artifact is not
   destruction; indestructible does not prevent it. It fires "when a permanent
   is sacrificed", "when an artifact is put into a graveyard", and leaves-the-
   battlefield triggers. The sacrificed artifact's controller is the Warrior's
   controller. If the sacrificed artifact is a token, it ceases to exist after
   leaving the battlefield.
6. **Choices requiring two seats.** **H** needs a prompt at resolution listing
   the legal artifacts and hand cards, or a decline option. **B** needs a
   policy: sacrifice a low-value artifact (e.g., a spare Treasure) if available,
   else discard the least valuable card, else decline; do not sacrifice a key
   artifact. Both use the same sacrifice/discard legality functions.

### Edge cases

- If the player controls no artifacts and has no cards in hand, the "may" is
  declined; no draw.
- If the player controls an artifact but no cards, they may sacrifice; if they
  have cards but no artifacts, they may discard.
- If the only artifact is also a creature and the Warrior itself is an artifact
  (e.g., due to an animation/type effect), the Warrior may sacrifice itself;
  the trigger still draws because the action happened, even though the source
  is gone.
- If the sacrificed artifact is a Treasure, it is put into the graveyard; its
  mana ability is irrelevant at that point.
- If the discard is replaced by madness, the card is exiled and may be cast;
  the "discard" still counts as having happened for "if you do."
- If the draw is replaced ("if you would draw a card, ..."), apply the
  replacement; the action still counts.
- If the library is empty, the player loses; this is not prevented by the
  optional nature of the first part.
- If the trigger is countered or the Warrior leaves before resolution, the
  controller can still sacrifice/discard/draw? If the trigger is countered, no.
  If the Warrior leaves, the trigger still resolves and the controller can act.
- If the Warrior enters under an opponent's control, that opponent makes the
  choice and draws.
- If multiple Warriors enter simultaneously, each triggers; the controller
  orders them and can sacrifice/discard once per trigger.
- If the Warrior is a token copy, it triggers and can be sacrificed only if it
  is also an artifact (it is not normally).
- The artifact may have "can't be sacrificed" (e.g., a restriction); it cannot
  be chosen for that option.
- Discarding a card with "when you discard this card" triggers after the
  ability resolves.

### Shared primitives needed

- **[partial]** ETB trigger infrastructure exists only as the Henge-specific
  `battlefield-entries.ts`; a general "enters the battlefield" event and
  trigger collection are needed.
- **[new]** a general sacrifice action (choose a permanent you control, move it
  to its owner's graveyard, fire sacrifice/dies/LTB triggers); only card-specific
  Treasure/land-search sacrifices exist.
- **[new]** a general discard action (choose a card in hand, move it to the
  graveyard, fire discard triggers, handle madness/replacements).
- **[new]** a resolution-time modal "may" choice shared by both seats.
- **[new]** draw-with-empty-library loss handling; the current draw path slices
  the library and does not model the loss.
- **[new]** artifact identification/control checks for the sacrifice option.
- **[new]** bot policy for the modal choice.

---

## 950. The Superlatorium

- **scryfall_id:** `d298f389-4c97-413c-ac83-9c928cb5c3e4`
- **Mana cost / CMC:** none / 0
- **Type line:** Artifact — Attraction
- **Colors / identity:** colorless / colorless
- **Keywords:** Open an Attraction
- **Set:** UNF — Unfinity (uncommon)
- **Oracle text:**

> Visit — An opponent chooses "the quietest," "the slowest," or "the ugliest." You choose a creature, then ask a person outside the game to choose the creature that best fits the chosen criteria. If they chose the same creature you chose, claim the prize!
> Prize — Create two 1/1 red Balloon creature tokens with flying, then sacrifice this Attraction and open an Attraction.

### Abilities, triggers, statics and choices

1. **Attraction card and deck (Unfinity subsystem).** An Attraction is an
   artifact with the Attraction subtype and printed "lights" (numbers 1–6). It
   is not cast and has no mana cost; it is kept in a separate **Attraction
   deck** and put onto the battlefield by "open an Attraction." The engine has
   no Attraction deck, no lights data, no "open an Attraction" action, and no
   precombat-main roll-to-visit step. The local `cards` row does not include the
   card's lit-up numbers, so even the visit schedule cannot be resolved from the
   current catalog; Scryfall fields (attraction lights, attraction number) would
   be required.
2. **Attraction turn structure.** At the beginning of each player's precombat
   main phase, that player rolls a six-sided die and visits each Attraction they
   control whose lit-up number matches the result. Each matching Attraction's
   **Visit** ability triggers and goes on the stack. A player may control
   multiple Attractions; each matching one is visited independently. Rolling
   and visiting happen before the main phase's normal priority; the visit
   triggers resolve before the player can cast sorceries. Attractions do not
   have summoning sickness (they are not creatures).
3. **Visit ability — outside-the-game adjudication.** The printed Visit effect:
   - **"An opponent chooses"** one of three criteria: "the quietest," "the
     slowest," or "the ugliest." In multiplayer, the controller must pick which
     opponent chooses (the card says "an opponent," so a specific opponent is
     chosen). In a two-player game the sole opponent chooses.
   - **"You choose a creature"** — any creature on the battlefield; this is a
     choice, not a target, so hexproof/shroud/ward do not apply. It may be any
     player's creature, including the caster's or an opponent's.
   - **"ask a person outside the game to choose the creature that best fits
     the chosen criteria."** A person who is not a player in the game must make
     a subjective choice. This is inherently non-deterministic and has no
     rules-defined answer. It cannot be resolved by a bot and cannot be resolved
     deterministically by the engine for the human seat either; it requires a
     designated human adjudicator (or a manual input mode). If no person outside
     the game is available, the ability as written cannot be completed.
   - **"If they chose the same creature you chose, claim the prize!"** Compare
     the outsider's chosen creature **object** with the creature the caster
     chose. If they are the same object, the prize is claimed; otherwise it is
     not. Comparing by name would be wrong when two different permanents share
     a name. If the caster and outsider choose different objects that happen to
     be the same card? Same object only.
4. **Prize ability.** Claiming the prize triggers the Prize ability:
   - Create **two 1/1 red Balloon creature tokens with flying**. Balloon is a
     creature subtype; the tokens are red, 1/1, creature, flying, and have no
     other abilities. The current token builder has no Balloon template.
   - **Then sacrifice this Attraction.** The Superlatorium is sacrificed (moved
     to its owner's graveyard; indestructible does not prevent sacrifice). This
     is a separate zone change from being destroyed. If the source has already
     left the battlefield, the sacrifice instruction does nothing.
   - **Then open an Attraction.** Put the top card of the controller's
     Attraction deck onto the battlefield (not cast). If the Attraction deck is
     empty, nothing happens. If the opened Attraction has its own enters/visit
     behavior, apply it. Opening can chain: the new Attraction may be another
     copy, and it is a new object on the battlefield.
   The Prize is not optional; all three steps happen in order as the ability
   resolves, subject to impossibility (empty deck, missing source).
5. **Acorn / casual status and data gaps.** Unfinity Attraction cards are for
   casual/Unfinity play and are generally not legal in tournament formats.
   The local catalog does not record the acorn/silver-bordered marker or the
   Attraction lights. A 100%-rules implementation must decide how the app
   models non-tournament cards; at minimum it must not let this card enter a
   normal constructed game through the ordinary deck/zone plumbing.
6. **Choices requiring two seats.** **H** needs: opponent criterion selection,
   caster creature selection, and an outside-person input (or a documented
   manual-adjudication flow). **B** cannot legally complete the ability: there
   is no "person outside the game" in an automated bot match, and the criteria
   are subjective. A bot policy that guesses would be a non-rules approximation
   and must not be counted as verified support.

### Edge cases

- No opponent (solitaire/one-player): no one to choose the criterion; the visit
  cannot be completed as written.
- No person outside the game: the central comparison cannot be made; the card
  is not automatable. This is the blocking edge for verification.
- The outsider and the caster choose the same **permanent** while another
  permanent with the same name exists: only the same object counts as a match.
- If the chosen creature leaves the battlefield between the choice and the
  comparison: there is no priority window during resolution, so the choice is
  made and compared within the same resolution; object identity is stable for
  that resolution. If an effect somehow intervenes, use object identity and
  last-known information.
- If the Attraction is destroyed in response to the visit trigger, the trigger
  still resolves (the source need not remain); the outsider/criterion steps
  still happen, and the prize (if claimed) creates tokens, fails to sacrifice
  the absent source, and still attempts to open an Attraction.
- If the Attraction deck is empty, opening does nothing; the tokens are still
  created and the Attraction is still sacrificed.
- If the opened Attraction is another Superlatorium, it is a new object and can
  be visited later; the chain does not recurse within the same resolution.
- If multiple Attractions are visited by one roll, each visit trigger resolves
  separately; the order is the controller's choice (APNAP for simultaneous
  triggers); each Prize can open another Attraction, which does not trigger a
  visit in the same roll unless it is a new Attraction and the roll's visit
  event already happened (it is not visited by the roll that opened it).
- If the player controls no Attraction when the roll happens, nothing.
- If a roll result matches no lit number, no visits.
- If the Attraction is animated into a creature, it is still an Attraction and
  is still visited; its types do not change the Attraction rules.
- If the tokens can't be created (a "can't create tokens" effect), apply the
  replacement; the sacrifice/open still happen as written.
- If the source is a token copy of an Attraction, sacrificing it is fine; it
  ceases to exist after leaving, and the open still happens.
- If the game is two-player, a "person outside the game" must be a third
  person; the opponent cannot also be the outside person (they already chose
  the criterion).
- If the visit is copied, each copy repeats the whole outsider process; there
  may be no outsider available for each copy.

### Shared primitives needed

- **[new]** the complete Attraction subsystem: Attraction deck zone, open an
  Attraction, lit-up numbers data, roll-to-visit at the beginning of precombat
  main, Visit and Prize trigger plumbing, and sacrifice-and-open chaining.
- **[new]** an outside-the-game human input / manual adjudication mechanism;
  this is the blocker for bot support. Without it the card cannot be verified
  for either seat.
- **[new]** opponent criterion selection and caster creature selection with
  object-identity comparison.
- **[new]** a Balloon token template (1/1 red creature with flying) and general
  token creature creation with types/keywords; the current builder only has
  Treasure and a generic token.
- **[new]** sacrifice of the source as part of a resolving trigger, with the
  source possibly already gone.
- **[new]** a "claim the prize" event/trigger and a Prize ability class.
- **[new]** acorn/non-tournament card handling and deck-legality gating; the
  local catalog lacks the marker and lights.
- **[new]** bot behavior for a card whose rules require human judgment; the
  correct policy is to refuse/flag it rather than approximate it.

---

## Cross-slice primitive summary

The ten cards in this slice collectively need the following shared, both-seat
primitives before any can reach `verified`:

1. **Owner/controller model** (Goatnap, Don Andres) — owner and controller are
   distinct and must be tracked on permanents and tokens; the current
   `TabletopCardItem` has neither.
2. **Continuous-effect layer system** (Goatnap, Don Andres, Vihaan, Gallows
   Warden) — layers 2 (control), 4 (types/subtypes), 6 (keywords), 7b (base
   P/T), 7c (P/T modifiers), with durations and cleanup.
3. **Granted/removed keywords** (all) — `cardHasKeyword` reads printed text
   only; combat, tap legality, and damage must see granted keywords
   (flying, menace, deathtouch, vigilance, haste, trample, defender).
4. **Real target selection and resolution** (Drakuseth, Goatnap, Colossal
   Growth, Howling Gale) — multi-target, any-target, per-target legality
   recheck, fizzle for spells, partial resolution for triggers, protection/
   ward/shroud/hexproof.
5. **Shared damage resolver** (Drakuseth, Howling Gale, Don Andres, Gallows
   Warden) — players/planeswalkers/battles/creatures, simultaneous damage,
   prevention/replacement, deathtouch/lifelink/infect, damage triggers.
6. **General triggered-ability events** (Drakuseth, Don Andres, Vihaan,
   K'un-Lun Warrior) — attack declaration, cast, beginning of combat, and
   general ETB, wired through the existing `trigger-stack` core.
7. **Dynamic mana abilities** (Axebane Guardian) — X based on a filtered
   creature count and free any-color allocation, shared by human and bot.
8. **Control change and untap** (Goatnap) — layer-2 control with duration,
   owner-vs-controller bookkeeping, untap events.
9. **Kicker and flashback** (Colossal Growth, Howling Gale) — optional
   additional cost with a per-cast flag; graveyard cast permission,
   alternative cost, and exile-on-resolution replacement.
10. **Sacrifice/discard/draw** (K'un-Lun Warrior) — general actions with
    triggers, replacements, and empty-library loss.
11. **Attraction subsystem and outside-the-game input** (The Superlatorium) —
    a separate deck/zone, lights data, roll-to-visit, Visit/Prize triggers,
    and a human adjudicator; bots cannot resolve it deterministically, so it
    cannot be marked `verified` under the current definition.
12. **Bot parity** — every one of the above must be exposed to the bot through
    the same legality/cost/resolution functions as the human seat; separate
    heuristics (as the current `botEngine` combat paths use) do not count as
    100% support.


