# Batch 005 — Slice 03 audit

Source rows 421–430 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data read from `storage/app/database.sqlite` (read-only) by `scryfall_id`.
This is an audit only: no app code was changed.

Batch 5, slice 3 = rows 421–430:

| Row | Name |
| --- | --- |
| 421 | Prismatic Circle |
| 422 | Strixhaven |
| 423 | Archangel of Wrath |
| 424 | Supreme Verdict |
| 425 | Granger Guildmage |
| 426 | Search the Premises |
| 427 | Viashino Lashclaw |
| 428 | Astarion's Thirst |
| 429 | Kopala, Warden of Waves |
| 430 | Flood of Recollection |

Legend for each card: **H** = human seat, **B** = bot seat. A requirement is only
satisfied for 100% support when both seats resolve it through the same shared
resolver. The existing engine is a tabletop helper, not a full rules engine: it
has `parseManaCostDetailed`, `canPayMana`/`spendMana`, `cardHasKeyword`,
`parseCardEffects`, `parsePhaseTriggers`, per-card rule modules under
`resources/js/lib/cardRules/`, a single integer `counters` field on permanents, a
manual stack (`StackItem`), and bots limited to `draw`/`ramp`/`removal`/`burn`.
Anything marked **[new]** is absent today; **[partial]** means only a
card-specific or seat-specific approximation exists.

---

## 421. Prismatic Circle

- **scryfall_id:** `8d4e3de4-f173-4bcc-a5fb-089eee7108d3`
- **Mana cost / CMC:** `{2}{W}` / 3
- **Type line:** Enchantment
- **Oracle text:**

> Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)
> As this enchantment enters, choose a color.
> {1}: The next time a source of your choice of the chosen color would deal damage to you this turn, prevent that damage.

### Abilities, triggers, statics and choices

1. **Cumulative upkeep {1}** — a triggered ability that functions at the
   beginning of the controller's upkeep (not each upkeep). On trigger/resolution:
   - put one **age counter** on Prismatic Circle (a typed counter, distinct from
     +1/+1 and loyalty counters);
   - then the controller is asked whether to pay `{1}` **for each age counter on
     it** (i.e. the total after adding the new one: 1st upkeep `{1}`, 2nd `{2}`,
     3rd `{3}`, …) or sacrifice it.
   - Payment is a resolution-time choice (**H**: prompted; **B**: policy must
     decide pay/sacrifice and reserve the mana). Non-payment sacrifices the
     permanent (sacrifice, not destroy, so indestructible does not save it).
   - It triggers even while tapped, and even if the controller has no mana.
2. **As this enchantment enters, choose a color** — an entry-time choice, not a
   triggered ability. The chosen color must be stored on the permanent before it
   is on the battlefield and persists until it leaves. It is a new object with a
   new choice if it leaves and re-enters.
3. **`{1}` activated ability — damage-prevention shield** — a non-tap activated
   ability (sorcery-speed is **not** required; usable any time the controller has
   priority), cost `{1}`.
   - Creates one shield: “the next time a source of the chosen color would deal
     damage to you this turn, prevent that damage.”
   - The **source** among sources of the chosen color is chosen when the damage
     event happens (not at activation); the shield applies once and is used up.
   - Shields only apply to damage dealt **to the controller of Prismatic Circle**
     (life total), never to creatures/planeswalkers/battles the controller
     controls and never to other players.
   - The shield only matches sources of the chosen color; colorless sources and
     other colors are unaffected. A source that is the chosen color prevents the
     entire damage event from that source (all of “that damage”).
   - Multiple activations create multiple independent shields; each shield can
     absorb one separate damage event, and one shield is used per event even if
     the event deals more damage than one shield would seem to cover.
   - Duration ends at end of turn / cleanup; shields do not persist across turns.

### Edge cases

- Age counters are a different counter type; the generic `counters` integer used
  by the table for +1/+1 cannot represent them without corrupting power/toughness
  and proliferate behavior.
- If the controller declines to pay, the permanent is sacrificed even if it is
  indestructible or has protection.
- Combat damage from several attacking creatures is several damage events, so
  several shields can be consumed in one combat.
- Damage from a source with no color (colorless) is never prevented.
- “Prevent that damage” is a replacement effect: the damage is never dealt, so
  damage triggers and lifelink from that source do not happen.
- The choice of color is made even if the only thing that matters later is the
  activated ability; choosing a color is mandatory.

### Shared primitives needed

- **[new]** typed counter registry (age counters separate from +1/+1/loyalty).
- **[new]** cumulative upkeep (per-age-counter scaling and pay-or-sacrifice).
- **[new]** enter-time “choose a color” persisted on a permanent (the existing
  chosen-mana module only handles specific mana sources and does not store an
  arbitrary chosen color).
- **[new]** damage-prevention shield registry (one-shot, source-color filtered,
  controller-scoped, end-of-turn expiry) plus source selection at damage time.
- **[new]** a pay-or-sacrifice decision primitive usable by both seats.

---

## 422. Strixhaven

- **scryfall_id:** `6a8a8752-6849-4abc-9acb-bafffe685e94`
- **Mana cost / CMC:** none / 0
- **Type line:** Plane — Arcavios
- **Oracle text:**

> Instant and sorcery spells players cast have demonstrate. (Whenever a player casts an instant or sorcery spell, they may copy it. If they do, they choose an opponent to also copy it. Players may choose new targets for their copies.)
> Whenever chaos ensues, return up to one target instant or sorcery card from a graveyard to its owner's hand.

### Abilities, triggers, statics and choices

1. **Plane card substrate (Planechase)** — this card is not cast and has no mana
   cost. It lives in a planar deck and is the face-up plane while its controller
   is the planar controller. It needs:
   - a planar deck and a face-up plane slot;
   - the planar die (blank / planeswalk / chaos) and the planeswalk action;
   - the rule that a plane's static and triggered abilities function only while
     it is the face-up plane;
   - the planar controller concept (the active player when the plane was turned
     face up) and chaos triggers firing for that plane.
2. **Static ability — “Instant and sorcery spells players cast have demonstrate.”**
   - Applies to **every player's** instant and sorcery spells cast while
     Strixhaven is the face-up plane, not only its controller's.
   - Grants the demonstrate keyword action (see 3) to the spell as it is cast;
     the granted ability is a triggered ability of the spell.
3. **Demonstrate** (granted keyword action) — when a player casts an instant or
   sorcery spell:
   - the caster **may** copy it; if they decline, nothing else happens;
   - if they do, the caster **chooses an opponent**, and that opponent also
     copies the spell (the copy is controlled by that opponent);
   - each copy's controller **may choose new targets**;
   - copies are created on the stack and are **not cast** (so they do not
     re-trigger demonstrate, and “whenever you cast” triggers do not fire for
     them);
   - the copy copies the spell's modes, X, and other casting choices, but the
     copy's controller may reselect targets; a copy of a spell with no targets
     is still a valid copy;
   - both the caster's copy and the chosen opponent's copy resolve independently.
4. **Chaos trigger — “Whenever chaos ensues, return up to one target instant or
   sorcery card from a graveyard to its owner's hand.”**
   - “Chaos ensues” is the event produced when the planar die rolls the chaos
     symbol while a plane is face up. It is not a normal triggered-ability
     keyword.
   - The ability triggers for the plane's controller when chaos ensues.
   - Target: **up to one** card in **any** graveyard (any player's) that is an
     instant or sorcery card. “Up to one” means the controller may choose zero
     targets and the ability still resolves.
   - The card is returned to its **owner's** hand, not the controller's hand
     (relevant when a card owned by another player is in a graveyard).
   - The target is chosen when the trigger is put on the stack; if the card left
     the graveyard, that target is illegal. With “up to one,” the ability still
     resolves if the chosen target is gone (it simply returns nothing).

### Edge cases

- Strixhaven itself cannot be cast, targeted like a permanent, or put into a
  graveyard by ordinary effects; it is a plane card.
- Planeswalking replaces the face-up plane; Strixhaven's static ability must stop
  applying the instant it stops being face up, including to spells already on the
  stack? No: the ability is granted at cast time, so a spell already cast keeps
  demonstrate even if the plane changes while it is on the stack. The trigger is
  created when the spell is cast.
- The chosen opponent must be an opponent of the caster (not a teammate in
  two-headed giant, etc.); in a two-player game it is the only other player.
- Copies made by demonstrate are not cast, so they do not themselves demonstrate
  and do not trigger “whenever a player casts” effects.
- New targets must be legal for the copy; if the only target becomes illegal, the
  copy is removed without effect.
- The chaos trigger can return a card owned by any player from any graveyard; its
  owner gets it.
- Planar die results and chaos events only occur in Planechase; outside that
  variant the card is inert.

### Shared primitives needed

- **[new]** Planechase substrate (planar deck, face-up plane slot, planar
  controller, planar die, planeswalk, leave-plane cleanup).
- **[new]** chaos event and “whenever chaos ensues” trigger source.
- **[new]** global static grant of a keyword action to all players' spells.
- **[new]** spell copy on the stack with optional new-target selection.
- **[new]** demonstrate keyword action plus “choose an opponent”.
- **[new]** return a card from any graveyard to its owner's hand, with an
  instant-or-sorcery type filter and “up to one” optional targeting.

---

## 423. Archangel of Wrath

- **scryfall_id:** `2d00bab2-e95d-4296-a805-2a05e7640efb`
- **Mana cost / CMC:** `{2}{W}{W}` / 4
- **Type line:** Creature — Angel
- **Power / toughness:** 3 / 4
- **Oracle text:**

> Kicker {B} and/or {R} (You may pay an additional {B} and/or {R} as you cast this spell.)
> Flying, lifelink
> When this creature enters, if it was kicked, it deals 2 damage to any target.
> When this creature enters, if it was kicked twice, it deals 2 damage to any target.

### Abilities, triggers, statics and choices

1. **Kicker {B} and/or {R}** — two independent optional additional costs chosen at
   cast time. Four possible combinations (neither, only {B}, only {R}, both).
   - “Kicked” = at least one of the two was paid.
   - “Kicked twice” = **both** were paid.
   - The choice and payment are locked at cast; the kick count must be stored on
     the spell and carried onto the entering permanent so the ETB triggers can
     read it.
   - **H**: expose the choice and charge the additional colored mana; **B**: the
     bot must evaluate whether to pay each kicker and have the colors available.
2. **Flying** (static) — evasion: can only be blocked by creatures with flying or
   reach.
3. **Lifelink** (static) — damage dealt by this creature causes its controller to
   gain that much life, including damage from its triggered ability (the damage
   is dealt by the creature), not only combat damage.
4. **ETB trigger 1 — “if it was kicked, it deals 2 damage to any target.”**
   - Checks the kick count captured at cast; only fires if ≥1 kicker paid.
   - Requires a target when put on the stack (“any target” = player, planeswalker,
     battle, or creature). If no legal target exists, the trigger is not put on
     the stack.
5. **ETB trigger 2 — “if it was kicked twice, it deals 2 damage to any target.”**
   - Separate trigger that fires only if both {B} and {R} were paid.
   - If kicked twice, **both** triggers fire (2 + 2 damage), each with its own
     target choice (same or different targets).
   - Lifelink applies to each damage event, so the controller gains 4 life when
     both resolve.

### Edge cases

- If the creature enters without being cast (reanimation, blink, token copy), it
  was not kicked and neither trigger fires.
- Kicker paid with any legal mana; the additional cost is not part of the printed
  mana cost and must not be counted for the mana-value/CMC.
- If the spell is countered, it never enters and there are no triggers.
- A copy of a kicked spell is kicked (copy copies the kicker choice); a token
  copy of a permanent that entered is not “kicked” on entry.
- Each trigger chooses targets independently and can target the same permanent or
  player; both triggers go on the stack at the same time and may be ordered by
  the controller.
- Damage is dealt by the Angel, so it is prevented by effects that prevent damage
  from that source, and it triggers lifelink/damage triggers.
- “Any target” includes the Angel itself.
- Flying only matters for blocking; reach also blocks fliers.

### Shared primitives needed

- **[new]** optional multi-kicker additional-cost choice with independent costs.
- **[new]** kick-count state persisted from cast through ETB resolution.
- **[new]** conditional triggered abilities gated on kick count.
- **[new]** any-target damage from a specific source, including players and
  planeswalkers.
- **[new]** lifelink applied to non-combat (ability) damage.
- **[new]** flying blocking restriction (and reach).
- **[partial]** combat lifelink exists inside `defendAgainst`, but only for combat
  damage.

---

## 424. Supreme Verdict

- **scryfall_id:** `000cdcf7-fb26-4abc-970d-c39086b2eff2`
- **Mana cost / CMC:** `{1}{W}{W}{U}` / 4
- **Type line:** Sorcery
- **Oracle text:**

> This spell can't be countered.
> Destroy all creatures.

### Abilities, triggers, statics and choices

1. **“This spell can't be countered.”** — a static ability of the spell on the
   stack. Counter attempts are illegal and do nothing; the spell resolves
   normally. **H**: counter UI must be disabled/refused for this spell; **B**: the
   bot's counter logic must see the flag and not try.
2. **“Destroy all creatures.”** — a mass destruction effect, no targets.
   - Destroys **every creature on every battlefield**, including the caster's own
     creatures and all opponents' creatures. Not restricted to one player.
   - Affects creature permanents regardless of controller; also creatures that are
     additionally artifacts/enchantments/lands (still creatures).
   - Does not destroy noncreature permanents, planeswalkers, lands, artifacts that
     are not creatures, or enchantments.
   - “Destroy” is not damage: prevention, protection, and hexproof do not stop it;
     **indestructible** does.
   - Regeneration/replacement shields (none in the current pool, but required for
     100%) must be honored.
   - All creatures are destroyed **simultaneously**: leaves-the-battlefield and
     dies triggers see all the creatures that were destroyed; a creature that is
     destroyed cannot save another by leaving first.
   - Commanders: each owner may move their commander to the command zone instead
     of the graveyard (replacement choice).
   - Creature tokens are destroyed and then cease to exist.
3. **Sorcery timing** — only in the controller's main phase with an empty stack.

### Edge cases

- No targets, so hexproof/shroud/protection/ward do not prevent the wipe.
- Indestructible creatures survive; they are not destroyed and do not trigger
  “dies.”
- A creature that changed type and is no longer a creature at resolution (e.g.,
  animated land that stopped being a creature) is not destroyed.
- Creatures that enter after resolution are unaffected.
- If the spell is copied, the copy also destroys all creatures (two separate
  simultaneous wipes).
- If a creature is a commander, the owner's command-zone replacement is optional
  and chosen per commander.
- Death triggers and “when a creature dies” triggers must be collected from the
  single simultaneous event, not fired one at a time against a mutating board.

### Shared primitives needed

- **[new]** uncounterable spell flag honored by both seats' counter paths.
- **[new]** mass “destroy all creatures” across every battlefield.
- **[new]** indestructible check (and regeneration/replacement hooks).
- **[new]** simultaneous leave-battlefield / dies event processing.
- **[partial]** commander-to-command-zone replacement exists in the bot's
  `sendFromBattlefield`; the human path and the per-owner choice do not share it.

---

## 425. Granger Guildmage

- **scryfall_id:** `3f495b27-3eed-4962-b69a-b86f9fc6a9a7`
- **Mana cost / CMC:** `{G}` / 1
- **Type line:** Creature — Human Wizard
- **Power / toughness:** 1 / 1
- **Oracle text:**

> {R}, {T}: This creature deals 1 damage to any target and 1 damage to you.
> {W}, {T}: Target creature gains first strike until end of turn.

### Abilities, triggers, statics and choices

1. **Activated ability — `{R}, {T}`: 1 damage to any target and 1 damage to you.**
   - Costs: `{R}` mana plus tapping this creature. The tap cost means summoning
     sickness applies (the creature has no haste), the creature must be untapped,
     and the ability can only be activated when its controller has priority.
   - Choose one target for “any target” (player, planeswalker, battle, or
     creature, including Granger Guildmage itself).
   - Resolution deals **two** damage events: 1 damage to the chosen target and 1
     damage to the controller. Both are dealt by this creature as the source.
   - Damage to a player reduces life; damage to a planeswalker removes loyalty;
     damage to a creature is marked and destroys it when toughness ≤ 0; damage to
     a battle removes defense counters.
   - The self-damage can be prevented by damage-prevention shields; it also
     triggers damage-based abilities.
   - If the chosen target is illegal at resolution, the whole ability is removed
     and neither part happens (target choice and self-damage are one resolution).
2. **Activated ability — `{W}, {T}`: target creature gains first strike until end
   of turn.**
   - Costs: `{W}` plus tap (same timing/summoning-sickness constraints).
   - Target: **any** creature (including an opponent's creature or this one).
   - Grants first strike until end of turn as a temporary continuous effect;
     expires during cleanup.
   - Multiple grants are redundant; the effect persists even if Granger
     Guildmage leaves the battlefield.
   - Requires a legal creature target to activate.
3. The two abilities both tap the creature, so only one can be used per untap
   unless it is untapped by another effect.

### Edge cases

- Activating either ability requires the creature itself to be untapped and past
  summoning sickness; a first-strike grant does not remove summoning sickness.
- Damage of 1 does not destroy a 1/1 if it already has lethal damage marked from
  earlier in the turn; damage is cumulative within a turn until cleanup.
- If the target is the Guildmage and it dies from the damage, the “1 damage to
  you” still happens because both are part of the same resolution.
- First strike changes the combat damage step structure: first-strike creatures
  deal damage in a separate earlier step; creatures without first strike that
  survive can still deal damage in the normal step, and a first-strike blocker
  can kill an attacker before it deals damage.
- If the creature is granted first strike after the first-strike damage step has
  already passed in that combat, it does not get an extra damage step.

### Shared primitives needed

- **[new]** generic activated ability engine (mana + tap + optional additional
  costs, timing/priority, summoning-sickness gating).
- **[new]** any-target damage including players, planeswalkers and self-damage,
  with source attribution.
- **[new]** temporary keyword grant until end of turn with cleanup expiry.
- **[new]** first-strike combat damage step (two-step combat).
- **[partial]** `canActivateTapAbility` models tap/summoning sickness, but there is
  no shared activated-ability resolver for arbitrary cards.

---

## 426. Search the Premises

- **scryfall_id:** `08877e2c-79ac-4a4d-a7dd-60652c5eb5f6`
- **Mana cost / CMC:** `{3}{W}` / 4
- **Type line:** Enchantment
- **Oracle text:**

> Whenever a creature attacks you or a planeswalker you control, investigate. (Create a Clue token. It's an artifact with "{2}, Sacrifice this token: Draw a card.")

### Abilities, triggers, statics and choices

1. **Attack trigger — “Whenever a creature attacks you or a planeswalker you
   control, investigate.”**
   - Triggers once **per creature** that is declared as an attacker against the
     controller of this enchantment or against a planeswalker that controller
     controls.
   - Does not trigger when a creature attacks another player or another player's
     planeswalker.
   - The trigger is mandatory (not “may”). It is put on the stack after attackers
     are declared, during the declare attackers step, and resolves independently
     of whether the attacking creature survives.
   - Multiple attacking creatures produce multiple separate triggers/Clues.
   - In a multiplayer game, “you” is the enchantment's controller; it fires on
     that player's behalf even if they are not the active player.
   - Planeswalker being attacked: a creature is declared as attacking a specific
     player or planeswalker; the trigger checks whether the recipient is the
     controller or a planeswalker they control.
2. **Investigate keyword action** — create one **Clue** token. The Clue is a
   colorless artifact token with no power/toughness and the ability
   `{2}, Sacrifice this token: Draw a card.`
   - The Clue token's activated ability is a normal activated ability usable any
     time the controller has priority; sacrifice is a cost paid on activation.
   - The token ceases to exist if it leaves the battlefield (including when
     sacrificed), but it can be sacrificed to draw.
   - Investigate is not optional and does not require a target.

### Edge cases

- An attacker that is a token still triggers.
- A creature attacking a planeswalker the controller controls triggers even
  though the controller's life total is not attacked.
- A creature attacking a planeswalker controlled by a different player does not
  trigger.
- If several creatures attack, each creates its own Clue; the triggers can be
  ordered by the controller.
- If the enchantment leaves the battlefield in response to the attack
  declaration, the already-triggered ability still resolves (it is on the stack).
- The Clue's draw happens on resolution; if a player has no library, the draw
  loses the game as normal.
- Attacking with a creature that is later removed still leaves the trigger.

### Shared primitives needed

- **[new]** attack-declaration event with a per-attacker “attacks you / a
  planeswalker you control” filter (the current bot combat emits aggregate damage
  events only).
- **[new]** investigate keyword action and a Clue token type.
- **[new]** token with an activated sacrifice-for-card ability (the current
  `buildTokenCard` only knows Treasure/Spirit and only Treasure has an ability).
- **[partial]** attack detection exists only inside `runBotStep`/`defendAgainst`
  for damage, not as a reusable trigger event for either seat.

---

## 427. Viashino Lashclaw

- **scryfall_id:** `3457e346-a5de-4624-b577-f59d4c186537`
- **Mana cost / CMC:** `{1}{R}` / 2
- **Type line:** Creature — Lizard Warrior
- **Power / toughness:** 2 / 2
- **Oracle text:**

> {T}, Discard a card: Creatures you control gain haste until end of turn.

### Abilities, triggers, statics and choices

1. **Activated ability — `{T}, Discard a card`: creatures you control gain haste
   until end of turn.**
   - Costs: tap this creature plus **discard a card** from its controller's hand.
     Discard is an additional cost: the card is chosen and discarded as part of
     activation; it happens even if the ability is later countered or has no
     effect. It cannot be activated with an empty hand.
   - The tap cost requires the creature to be untapped and past summoning sickness
     (it has no haste itself).
   - Can be activated any time the controller has priority (instant speed),
     including during an opponent's turn.
   - Effect: a single continuous effect granting **haste** to all creatures the
     controller controls, until end of turn. Because it is a continuous effect
     over the set “creatures you control,” creatures that come under the
     controller's control later in the same turn also have haste for the
     remainder of the turn (the effect is reevaluated), and it expires at cleanup.
   - Haste lets affected creatures attack and use `{T}` abilities despite not
     having been under the controller's control since their most recent turn
     began. It does not untap anything and does not remove summoning sickness
     permanently.
   - There is always at least one legal creature to affect (the source itself),
     but the ability does not target.

### Edge cases

- With no cards in hand, the ability cannot be activated.
- The discarded card's own triggers (e.g. madness) must fire from the discard.
- The grant is redundant if repeated; each activation still costs a card.
- If the continuous effect ends (end of turn), a creature that relied on haste to
  attack is tapped and remains tapped; if it had used a `{T}` ability, that is
  unaffected. Summoning sickness is a characteristic check, so removing haste
  after the fact does not retroactively undo a legal attack.
- Granting haste does not itself let a creature attack if another restriction
  (defender, can't attack, tapped) applies.
- The source can be granted haste after it is already tapped; irrelevant to the
  paid tap cost.

### Shared primitives needed

- **[new]** discard-as-cost with a hand card choice (and discard events/triggers).
- **[new]** mass continuous keyword grant to controlled creatures for a turn,
  reevaluated for later entrants, with cleanup expiry.
- **[new]** proper haste/summoning-sickness interaction shared by both seats.
- **[partial]** `cardHasKeyword`/`hasSummoningSickness` exist, but there is no
  continuous-effect layer that can add haste to a set of creatures for a turn.

---

## 428. Astarion's Thirst

- **scryfall_id:** `2366640a-ca4a-4325-8578-1ec78d0382cc`
- **Mana cost / CMC:** `{3}{B}` / 4
- **Type line:** Instant
- **Oracle text:**

> Exile target creature. Put X +1/+1 counters on a commander creature you control, where X is the power of the creature exiled this way.

### Abilities, triggers, statics and choices

1. **Instant timing** — can be cast any time the caster has priority, including in
   response to other spells/abilities.
2. **Target: target creature** (any creature, any player's). The target is chosen
   at cast; if it is illegal at resolution, the whole spell is removed and
   neither part happens.
3. **Exile the target creature.**
   - Move it from the battlefield to exile.
   - Capture its **power as it last existed on the battlefield** (last known
     information), including +1/+1 counters and continuous modifiers; if its
     power was negative, treat the value used for X as 0.
   - If it is a token, it is exiled and then ceases to exist; its last-known power
     is still used.
   - If it is a commander, its owner may apply the command-zone replacement
     instead of exiling it. If they do, the creature was **not exiled this way**,
     so there is no “creature exiled this way” and X is 0 (no counters).
4. **Put X +1/+1 counters on a commander creature you control.**
   - This is **not** a target; the caster chooses one commander creature they
     control on resolution.
   - Only a creature that is a commander qualifies (e.g. the caster's commander on
     the battlefield). If the caster controls no commander creature, this part
     does nothing; the exile still happened.
   - With multiple commander creatures (partners, copies), choose exactly one.
   - The counters are +1/+1 counters on the chosen creature.
   - If the exiled creature's power was 0 (or negative, clamped to 0), X = 0 and no
     counters are placed.

### Edge cases

- If the target leaves the battlefield before resolution, the spell fizzles: no
  exile and no counters.
- If the target gains hexproof/shroud after being targeted, that does not matter;
  only legality at resolution matters.
- If the exiled creature was the caster's only commander creature, after exiling
  it the caster controls no commander creature and gets no counters.
- If the commander's owner moves it to the command zone instead of exile, no
  counters are placed because nothing was exiled this way.
- The power used is last-known information, not the current power of the card in
  exile (relevant for `*` power, counters, anthems, temporary pumps).
- The spell exiles (not destroys), so indestructible and regeneration are
  irrelevant.
- If X would be large, all counters are put on the single chosen commander
  creature.

### Shared primitives needed

- **[new]** exile resolution that captures last-known power.
- **[new]** commander-zone replacement as an explicit owner choice during exile.
- **[new]** “choose a commander creature you control” resolution choice.
- **[new]** place +1/+1 counters on a chosen permanent (the current table only
  uses a single generic counter integer; see also typed counters).
- **[partial]** bot `sendFromBattlefield` unconditionally returns a commander to
  the command zone on exile; it does not offer the choice or model “not exiled.”

---

## 429. Kopala, Warden of Waves

- **scryfall_id:** `0b018020-73e0-437c-a130-298b2f738c6f`
- **Mana cost / CMC:** `{1}{U}{U}` / 3
- **Type line:** Legendary Creature — Merfolk Wizard
- **Power / toughness:** 2 / 2
- **Oracle text:**

> Spells your opponents cast that target a Merfolk you control cost {2} more to cast.
> Abilities your opponents activate that target a Merfolk you control cost {2} more to activate.

### Abilities, triggers, statics and choices

1. **Static cost tax on spells** — each spell an opponent casts that targets at
   least one Merfolk controlled by Kopala's controller costs `{2}` more (generic
   mana).
   - Applies only to **opponents'** spells, never the controller's own.
   - Applies to any spell type (instant, sorcery, creature, etc.).
   - The tax is applied **once per spell**, regardless of how many Merfolk it
     targets or how many times it targets them.
   - The spell must actually target the Merfolk when cast; if the Merfolk is not a
     legal target at cast, the spell cannot be cast and the tax is moot.
   - The tax is part of the total cost, so it affects whether the opponent can
     afford the spell; **H** and **B** must both compute it before payment.
2. **Static cost tax on activated abilities** — each ability an opponent activates
   that targets at least one Merfolk controlled by Kopala's controller costs `{2}`
   more to activate (generic mana).
   - Applies only to **activated** abilities (not triggered abilities).
   - Applies to abilities of any source the opponent controls (permanents, etc.).
   - Taxed once per activation regardless of the number of Merfolk targeted.
   - The cost increase affects the ability's total activation cost and thus
     legality/affordability.
   - Mana abilities are activated abilities too; if one targets a Merfolk it is
     taxed (rare, but required for completeness).
3. **Merfolk check** — “a Merfolk you control” uses the creature subtype. Cards
   with changeling are every creature type, so they count as Merfolk. Control is
   evaluated at the time the spell is cast / ability is activated.
4. **Both taxes are static abilities of Kopala** and function only while Kopala is
   on the battlefield; they stop applying when it leaves. The tax is locked into
   the total cost at cast/activation, so a later change does not refund it.

### Edge cases

- A spell that targets one of your Merfolk and also other things is still taxed
  once, not per target.
- A spell that targets two of your Merfolk is taxed once.
- A spell with no targets is not taxed.
- The tax applies to spells cast by opponents even if the spell is later
  countered.
- Copying a spell does not “cast” it, so the tax is not paid for copies (copies
  are not cast).
- Multiple taxes (e.g. two Kopalas via copying, or other tax effects) add
  together.
- Changelings and creatures that become Merfolk count; a creature that stops
  being a Merfolk before casting is not a legal tax target.
- An opponent's activated ability that targets your Merfolk but has its target
  changed later still paid the tax at activation.
- The tax applies to loyalty abilities of planeswalkers that target your Merfolk
  (they are activated abilities).
- “You control” is checked at cast/activation; control changes afterward do not
  matter.

### Shared primitives needed

- **[new]** target-aware cost computation for spells and activated abilities.
- **[new]** static tax/cost-modifier layer keyed on target characteristics and
  controller relation.
- **[new]** subtype checking (Merfolk) including changeling.
- **[partial]** existing cost modification is card-specific (`Goreclaw`, The Great
  Henge power reduction, commander tax) and not target-aware.

---

## 430. Flood of Recollection

- **scryfall_id:** `c14a5b69-ce04-40fc-9933-20b16537de24`
- **Mana cost / CMC:** `{U}{U}` / 2
- **Type line:** Sorcery
- **Oracle text:**

> Return target instant or sorcery card from your graveyard to your hand. Exile Flood of Recollection.

### Abilities, triggers, statics and choices

1. **Sorcery timing** — only in the controller's main phase with an empty stack,
   on the controller's turn.
2. **Target: an instant or sorcery card in the controller's own graveyard.**
   - The target must be a card (not a permanent on the battlefield) whose type
     line includes instant or sorcery (including a split/modal card with one of
     those types on a face, per the card's characteristics in the graveyard).
   - Only the caster's graveyard is legal; other players' graveyards are not.
   - The target is chosen at cast; if it is no longer in that graveyard at
     resolution, the spell is removed without effect.
   - A required target means the spell cannot be cast if there is no legal card.
3. **Return the target card from the graveyard to the controller's hand.**
   - The card changes zones from graveyard to hand; it is not cast.
   - It goes to the hand of the spell's controller (the card is owned by that
     player in normal play).
4. **“Exile Flood of Recollection.”** — a self-replacement on resolution: instead
   of being put into its owner's graveyard as it resolves, the spell is exiled.
   - Applies only if the spell actually resolves.
   - If the spell is countered, it goes to its owner's graveyard (not exile).
   - If the spell fails to resolve because all its targets are illegal, it is
     removed from the stack and goes to the graveyard, not exile.
   - A copy of the spell exiles itself and then ceases to exist.

### Edge cases

- You cannot target Flood of Recollection itself while it is on the stack.
- One Flood of Recollection can return another copy of Flood of Recollection from
  the graveyard to hand.
- If the targeted card is removed from the graveyard in response, the spell
  fizzles and is placed in the graveyard (the self-exile rider does not apply).
- If the target is an instant/sorcery with an alternate characteristic in the
  graveyard (e.g. a modal double-faced card whose front is a sorcery), the type
  check uses the card's graveyard-face characteristics.
- The returned card is not cast, so cast triggers do not fire; it can be cast
  later.
- If the spell is copied, each copy resolves independently and exiles itself.
- Returning a card to hand is not a draw; draw replacement effects do not apply.

### Shared primitives needed

- **[new]** graveyard targeting with an instant-or-sorcery card type filter.
- **[new]** “exile this spell instead of putting it into its owner's graveyard on
  resolution” self-replacement.
- **[partial]** `cardRules/recursion-power.ts` (Eternal Witness) already models a
  controller's-graveyard → hand return with target legality, but it is an ETB
  trigger with no type filter and no self-exile rider; the generic targeting
  path in the table can only destroy/exile/bounce/damage permanents.

---

## Consolidated primitives that do not exist yet

Grouped by subsystem. Every item below is either entirely absent or only
approximated by a single card's bespoke module or a single seat's code.

### Counters and upkeep
1. Typed counter registry (age counters distinct from +1/+1 and loyalty).
2. Cumulative upkeep with per-age-counter pay-or-sacrifice and a shared
   pay/sacrifice decision.
3. Shared +1/+1 counter placement on a chosen permanent (current state uses one
   generic integer).

### Choices and continuous effects
4. Enter-time “choose a color” persisted on a permanent (arbitrary chosen
   color/type), with H and B prompts.
5. Temporary keyword grant until end of turn with cleanup expiry
   (first strike; mass haste).
6. Mass continuous keyword grant to controlled creatures, reevaluated for later
   entrants.

### Damage
7. Damage-prevention shield registry (one-shot, source-color filtered,
   controller-scoped, end-of-turn expiry) with source choice at damage time.
8. Any-target damage covering players, planeswalkers, battles, creatures and
   self-damage, with source attribution.
9. Lifelink on non-combat/ability damage (combat-only lifelink exists).
10. First-strike combat damage step (two-step combat).
11. Flying/reach blocking restriction (current flying only influences bot attack
    selection).

### Cost and mana
12. Target-aware cost computation for spells and activated abilities.
13. Static tax/cost-modifier layer keyed on target subtype and controller
    relation (spells and activated abilities).
14. Subtype identity checks (Merfolk) including changeling.
15. Optional multi-kicker additional-cost choice with independent costs and
    kick-count tracking.
16. Discard-as-cost with a hand card choice.

### Triggers and stack
17. Generic activated-ability engine (mana + tap + additional costs, priority,
    timing, summoning sickness) usable by both seats.
18. Conditional triggered abilities gated on cast-time state (kicked / kicked
    twice).
19. Attack-declaration trigger event with per-attacker “attacks you or a
    planeswalker you control” filtering.
20. Kick-count persistence from spell cast through ETB resolution.
21. Spell copy on the stack with optional new-target selection.
22. Demonstrate keyword action plus “choose an opponent”.
23. Global static grant of a keyword action/ability to all players' spells.
24. Uncounterable spell flag honored by both seats' counter paths.
25. Simultaneous leave-battlefield / dies event processing.

### Zones and resolution
26. Mass “destroy all creatures” across every battlefield.
27. Indestructible check (and regeneration/replacement hooks for destroy).
28. Last-known-information power capture on exile.
29. Commander-zone replacement as an explicit owner choice during exile/destroy.
30. “Choose a commander creature you control” resolution choice.
31. Self-exile-instead-of-graveyard-on-resolution replacement.
32. Graveyard targeting with an instant-or-sorcery type filter.
33. Return a card from any graveyard to its owner's hand with “up to one”
    optional targeting.
34. Investigate keyword action and a Clue token with its sacrifice-for-card
    activated ability.

### Planechase
35. Planechase substrate (planar deck, face-up plane, planar controller, planar
    die, planeswalk).
36. Chaos event and “whenever chaos ensues” trigger source.
