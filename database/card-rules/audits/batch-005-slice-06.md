# Batch 5, Slice 6 — rules audit

Read-only audit of `database/card-rules/coverage.csv`, data rows 451–460 (1-based, header excluded).
All card characteristics below were read from the local catalog
`storage/app/database.sqlite` (`cards` table, read-only). No application code, migrations, or
CSV statuses were changed by this audit.

Catalog columns used: `scryfall_id`, `name`, `mana_cost`, `type_line`, `oracle_text`, `power`,
`toughness`, `keywords`, `set_code`, `rarity`.

## Slice snapshot

| # | scryfall_id | Name | Cost | Type line | P/T | Set |
|---|-------------|------|------|-----------|-----|-----|
| 1 | 1988e220-d746-46e4-a534-164203e63c14 | Flycatcher Giraffid | {4}{G} | Creature — Antelope Lizard | 3/5 | IKO |
| 2 | 94e0ad38-31b3-46ba-9999-9b6ff57906ae | Blighted Woodland | — | Land | — | CLB |
| 3 | 1c77925b-0944-4b2b-b389-42bf17907b34 | Mirrorweave | {2}{W/U}{W/U} | Instant | — | CM2 |
| 4 | cfb6b06d-b132-44e9-a743-61187afb6152 | Cytoplast Manipulator | {2}{U}{U} | Creature — Human Wizard Mutant | 0/0 | DIS |
| 5 | a3aab13c-9d9d-4507-ae5d-da979990ae1b | Fiery Islet | — | Land | — | MH1 |
| 6 | 29eb0e40-d184-423f-8484-ee288fda00cd | Spara's Adjudicators | {2}{G}{W}{U} | Creature — Cat Citizen | 4/4 | SNC |
| 7 | 0dbaef61-fa39-4ea7-bc21-445401c373e7 | Ulvenwald Captive // Ulvenwald Abomination | {1}{G} | Creature — Werewolf Horror // Creature — Eldrazi Werewolf | 1/2 front (back not in row) | EMN |
| 8 | bc068891-c251-4eee-b5ca-342d9df33bdc | Game Plan | {5}{U} | Sorcery | — | BBD |
| 9 | 9a72e933-d977-4be9-985f-8b8cf1267f8c | Selesnya Sagittars | {3}{G}{W} | Creature — Elf Archer | 2/5 | RAV |
| 10 | 12421e1c-5144-4391-abf2-a2fb864920e9 | Sultai Emissary | {1}{B} | Creature — Zombie Warrior | 1/1 | FRF |

Primitive IDs (`N-xx`) are defined once in “Shared primitives that do not exist yet” at the end and
referenced from each card. “Existing” means the current app already has a usable foundation;
“missing” means it must be built.

---

## 1. Flycatcher Giraffid

- **scryfall_id:** `1988e220-d746-46e4-a534-164203e63c14`
- **Mana cost:** `{4}{G}`
- **Type line:** Creature — Antelope Lizard
- **Power/toughness:** 3/5
- **Oracle text (verbatim):**
  > This creature enters with your choice of a reach counter or a vigilance counter on it.

### What “100% rules support” requires

1. **Entry replacement effect with a mandatory choice made as it enters.**
   The counter is not put on by a triggered ability and never uses the stack; the choice is made
   during the event that puts the permanent onto the battlefield. It is a single choice between
   exactly two options (`reach` or `vigilance`); choosing neither is not legal.
2. **The controller who will control it as it enters makes the choice.** If an effect puts it onto
   the battlefield under another player’s control, that player chooses.
3. **Keyword counters are typed counters, not +1/+1 counters.** A “reach counter” is a keyword
   counter that grants reach; a “vigilance counter” is a keyword counter that grants vigilance.
   Both must be stored with their kind and must not be conflated with the integer `counters` field.
4. **The granted keyword is dynamic.** Removing the counter removes the keyword; moving the counter
   moves the keyword; adding a second reach counter grants nothing extra. A vigilance counter means
   attacking does not tap the creature; a reach counter means it can block creatures with flying.
5. **The choice applies on every battlefield entry path.** Cast, reanimate, blink, tutor-to-
   battlefield, token copy of this card, “put onto the battlefield” effects, and replacement-effect
   entries all make the choice again. It applies to a token copy because copy effects copy the
   ability.
6. **It does not apply when the card enters face down** (manifest), because a face-down permanent has
   no abilities. Turning it face up later is not an entry and does not grant the counter.
7. **Copy/transform interaction.** If another object is a copy of Flycatcher Giraffid as it enters,
   that object also enters with the choice. If Flycatcher Giraffid enters as a copy of a different
   creature (a copy effect replacing its own characteristics), it does not have this ability.
8. **Proliferate.** Proliferating a permanent with a reach counter adds another reach counter (a
   no-op redundant counter); proliferating one with both keyword counters adds one of each kind.
9. **Both seats.** The human must be prompted for the choice before the permanent is placed; the bot
   must pick through the same resolver (a default policy such as “reach when the board has fliers,
   otherwise vigilance” is acceptable only if it uses the same legality/resolution path).
10. **No hidden state.** A keyword counter is visible information and must render on the permanent.

### Choices

- Mandatory, binary: `reach` vs `vigilance`, made as it enters, by its incoming controller.
- The creature has no other choices or costs.

### Edge cases

- Enters with a +1/+1 counter from another replacement effect at the same time: it gets that
  counter **and** the chosen keyword counter (both replacement effects apply independently).
- Enters with “no counters” replacement effect: ordering of replacement effects matters; the
  engine must apply the effects in the correct order or ask the controller to order them.
- Enters during combat (e.g. flashed in? it has no flash, but an effect may put it in): the
  vigilance counter has no effect on attackers already declared; the reach counter affects future
  blocking only.
- The creature is 3/5 either way; the counter is not a power/toughness counter.
- If the permanent leaves and returns, it is a new object and chooses again.
- If it is a token copy of Flycatcher Giraffid, the token chooses and the token’s counter dies with
  the token.

### Shared primitives needed

- `N-01` typed counters (keyword counters), `N-02` counter move/removal events, `N-03` enters-with
  choice replacement effect, `N-04` dynamic keyword grants, `N-25` continuous-effect layer,
  `N-27` global triggered-ability stack (for proliferate/replacement ordering where relevant),
  `N-28` human/bot decision parity.

---

## 2. Blighted Woodland

- **scryfall_id:** `94e0ad38-31b3-46ba-9999-9b6ff57906ae`
- **Mana cost:** none (Land)
- **Type line:** Land
- **Power/toughness:** none
- **Oracle text (verbatim):**
  > {T}: Add {C}.
  > {3}{G}, {T}, Sacrifice this land: Search your library for up to two basic land cards, put them onto the battlefield tapped, then shuffle.

### What “100% rules support” requires

1. **Intrinsic colorless mana ability.** `{T}: Add {C}` is a mana ability: it does not use the
   stack, cannot be responded to, and can be activated any time the controller has priority. It
   produces one colorless mana. The land does not enter tapped.
2. **Second ability is an activated ability, not a mana ability.** Costs are `{3}{G}` generic+green
   mana, `{T}` (the land must be untapped), and `Sacrifice this land` (the source is put into its
   owner’s graveyard). All costs are paid on activation; the ability goes on the stack and can be
   responded to.
3. **Correct cost sequencing.** The `{T}` in the cost and the `{T}` mana ability compete for the
   same permanent: the land cannot both tap for `{C}` and pay the `{T}` cost in the same activation.
   The engine must not let the mana planner tap the source for mana and then also use it as the
   tap-cost.
4. **“Up to two” means 0, 1, or 2.** Searching is optional and a player may fail to find (even when
   basic lands exist in the library). The player chooses each card; the chosen cards are put onto
   the battlefield tapped under the searcher’s control (not “played” as a land drop, so the land-
   per-turn limit and “landfall” semantics must be handled as a library-to-battlefield move).
5. **Basic land card filter.** Match the basic supertype, not just the five basic types: any card
   with `basic` (Plains, Island, Swamp, Mountain, Forest, Wastes, snow-covered basics, and other
   cards printed with the basic supertype). Do not match nonbasic lands that merely have a basic
   land type.
6. **Enter tapped for each chosen card.** Each land enters tapped; existing “enters tapped” wording
   is redundant but must not produce two taps. Entry triggers of the lands still happen.
7. **One shuffle after the whole search.** Shuffle only after the player has chosen 0–2 cards (and
   after they are put onto the battlefield). If the ability is copied, the copy also searches and
   shuffles.
8. **Activation timing.** It is an activated ability with no timing restriction, so it can be
   activated at instant speed (e.g., during an opponent’s turn) if the land is untapped and the mana
   is available. The sacrifice is a cost: if the ability is countered or the game ends otherwise,
   the land is still sacrificed.
9. **Color identity.** The card is colorless but its color identity is green because of the `{G}` in
   the activated cost. Commander identity checks must use `color_identity`, not `colors`.
10. **Both seats.** Human needs a multi-select “up to two” search modal; the bot needs the same
    resolver and a policy for how many to find and which ones.

### Choices

- Whether to activate at all (sorcery-speed not required).
- How many basic lands to find: 0, 1, or 2 (may fail to find).
- Which specific basic land cards, if more than two are legal choices available.
- Order of the chosen cards entering (relevant only for simultaneous entry triggers; they enter
  simultaneously as one action, so they see each other).

### Edge cases

- The land is the only green source: the `{G}` must already be in the pool or produced by another
  source before the sacrifice; the land itself cannot produce green.
- Sacrificing as a cost means the permanent is already gone when the search resolves; effects that
  care about the sacrificed permanent see it leave/die.
- If the library has fewer than two basic lands, find as many as exist.
- If an effect prevents searching the library, the ability still resolves to the extent possible;
  the shuffle instruction is part of the effect.
- The lands enter tapped even if an effect says “lands you control enter untapped” (that is a
  replacement effect and would apply; the engine must layer it). Note this is a replacement-effect
  interaction, not a hard-coded “always tapped.”
- The lands are not “played”; landfall triggers still happen because they entered the battlefield,
  but the land-drop counter does not advance and the player may still play a land this turn.

### Shared primitives needed

- `N-11` multi-select “up to N” library search with basic-land filter and enter-tapped placement,
  `N-12` sacrifice-as-cost for lands, `N-23` general target/legality framework (no target here, but
  the resolver should share cost/effect structure), `N-28` human/bot parity. Existing: colorless
  mana pool, single-card land search, enters-tapped detection.

---

## 3. Mirrorweave

- **scryfall_id:** `1c77925b-0944-4b2b-b389-42bf17907b34`
- **Mana cost:** `{2}{W/U}{W/U}` (two hybrid white/blue pips)
- **Type line:** Instant
- **Power/toughness:** none
- **Oracle text (verbatim):**
  > Each other creature becomes a copy of target nonlegendary creature until end of turn.

### What “100% rules support” requires

1. **Target selection at cast.** One target: a creature on the battlefield that is nonlegendary.
   “Creature” means a permanent with the creature type on the battlefield at the time the target is
   chosen; “nonlegendary” excludes any permanent with the legendary supertype. Any controller’s
   creature is legal (including the caster’s).
2. **Target legality re-check at resolution.** If the target is no longer a nonlegendary creature
   (destroyed, exiled, bounced, stopped being a creature, gained legendary), the spell does not
   resolve (all targets illegal → fizzle). Only the one target matters.
3. **“Each other creature” is a global, relative set.** On resolution it affects every creature on
   the battlefield **other than the target** — all controllers, both the caster’s and opponents’
   creatures, including tokens, face-down creatures, and creatures that entered earlier in the turn.
   Creatures that enter after resolution are not affected. The set is computed at resolution, not at
   cast.
4. **Copy effect semantics.**
   - Copy the target’s **copiable values**: name, mana cost, color/color indicator, card types,
     subtypes, supertypes, rules text, power/toughness, loyalty, and any copy effects already
     applied to the target.
   - Do **not** copy: counters, damage, tapped/untapped state, attachments (Auras/Equipment),
     control, token status, face-down status, or other non-copiable continuous effects on the target.
   - Each affected permanent keeps its own controller, tapped state, counters, damage, attachments
     and token/card identity. Its characteristics (including P/T) are replaced by the target’s
     copiable values; its own printed abilities are lost and the target’s gained.
5. **Layer 1 (copy) interaction.** The copy effect is a layer-1 effect. It overwrites earlier copy
   effects on the affected permanents and is overwritten by later copy effects. The target’s own
   current copiable values (after its own copy effects) are the source. The engine needs a real
   layer ordering or an equivalent “current copiable values” model.
6. **Duration “until end of turn.”** The effect lasts until the cleanup step of the current turn.
   It ends even if the target leaves the battlefield or the source spell’s controller leaves the
   game (multiplayer). It does not end if the affected permanents leave and return (they are new
   objects and were never affected).
7. **Token/card identity is retained.** A card that becomes a copy of a token is still a card; a
   token that becomes a copy of a card is still a token and ceases to exist when it leaves the
   battlefield. A token copy of a token remains a token. (Token status is not a copiable value.)
8. **Face-down target.** A face-down permanent is a creature with the face-down copiable values
   (2/2 colorless, no name, no types other than creature, no abilities, no mana cost). If the target
   is face down and nonlegendary, every other creature becomes a 2/2 colorless nameless creature with
   no abilities until end of turn. The copies are not face down; they are normal permanents that
   happen to have those copiable values.
9. **Legend rule.** Because the target must be nonlegendary, the copies are nonlegendary and the
   legend rule does not cause sacrifices from this effect. If a copy would be legendary through some
   other effect, the normal legend rule applies.
10. **Mana cost with hybrid.** `{2}{W/U}{W/U}` must be payable with either white or blue for each
    pip. The existing parser/payer already represents hybrid, but the human and bot cast paths must
    both handle two independent hybrid pips (not one choice applied twice).
11. **Both seats.** Human targets the creature and confirms; bot needs a target-selection policy
    (e.g., copy the biggest/most useful creature, or copy an opponent’s key creature). Both use the
    same target legality and copy resolver.

### Choices

- Which nonlegendary creature to target (any controller).
- Whether to cast at all (instant timing; can be cast in response to other spells/abilities).
- No “may” on the copy: every other creature is affected.

### Edge cases

- Casting in response to a creature entering: the new creature is on the battlefield when
  Mirrorweave resolves and becomes a copy; a creature that enters after resolution does not.
- Target is a token: copies are still their own objects; tokens that copy a token remain tokens.
- Target is a double-faced/transformed creature: copy its current face’s copiable values (and its
  current name/type/P-T).
- Target is a copy of another creature: copy the target’s current copiable values after its copy
  effect.
- A continuous effect that pumps the target (e.g., +2/+2) is not copied; only copiable values are.
  Continuous effects that apply to “all creatures” (e.g., an anthem) continue to apply to the
  copies independently.
- If the target is destroyed in response, the spell fizzles and no creature changes.
- If the target loses the creature type in response (e.g., becomes a land), the spell fizzles.
- The affected permanents’ summoning sickness does not reset; they were already on the battlefield.
- If an affected permanent had “enters with” abilities, those are not re-run.
- Effects that modify P/T by counters still apply on top of the copied base P/T (e.g., a 1/1 with a
  +1/+1 counter copying a 3/3 becomes a 4/4: 3/3 base + one counter).
- Multiple Mirrorweaves in one turn: later copy effects overwrite earlier ones; the duration manager
  must keep both until end of turn.
- Copying a creature with a characteristic-defining ability (e.g. “power equal to ...”) requires the
  copy to re-evaluate that ability with the copy’s own state; the audit flags this as a layer-engine
  requirement, not a hard-coded number.

### Shared primitives needed

- `N-23` general target/legality framework (nonlegendary creature,
  re-check on resolution), `N-24` duration manager, `N-25` continuous-effect/layer engine,
  `N-30` supertype/nonlegendary and legend-rule checks, `N-07` copy layer including the “each
  other” global selection and token identity, `N-31` face-down copiable values, `N-28` human/bot
  parity.
  Existing: hybrid mana parsing/payment.

---

## 4. Cytoplast Manipulator

- **scryfall_id:** `cfb6b06d-b132-44e9-a743-61187afb6152`
- **Mana cost:** `{2}{U}{U}`
- **Type line:** Creature — Human Wizard Mutant
- **Power/toughness:** 0/0
- **Oracle text (verbatim):**
  > Graft 2 (This creature enters with two +1/+1 counters on it. Whenever another creature enters, you may move a +1/+1 counter from this creature onto it.)
  > {U}, {T}: Gain control of target creature with a +1/+1 counter on it for as long as this creature remains on the battlefield.

### What “100% rules support” requires

#### Graft 2

1. **“Enters with two +1/+1 counters” is a replacement effect.** It applies as the permanent enters
   (any entry path, including reanimation, blink, token copy of this card, and “put onto the
   battlefield”). It is not a triggered ability and does not use the stack. It interacts with other
   “enters with” replacement effects (both apply; order chosen by the affected player if needed).
2. **Counter dependency for a 0/0.** The printed body is 0/0. It is a 2/2 while it has both
   counters. If one counter is moved, it is a 1/1; if both are moved (or removed), it is a 0/0 and
   dies as a state-based action. This must be computed continuously, not cached.
3. **“Whenever another creature enters” trigger.** It triggers for **any other creature entering the
   battlefield under any player’s control**, including tokens, face-down manifested creatures, and
   creatures entering simultaneously with it. It does not trigger for itself.
4. **Optional (“you may”) resolution.** The trigger goes on the stack and is controlled by the
   controller of the Graft creature. On resolution, that player may move **one** +1/+1 counter from
   the Graft creature onto the entering creature. Declining is legal. If the Graft creature has no
   +1/+1 counters at resolution, nothing happens.
5. **“Move” is remove-then-put.** The counter leaves the Graft creature and is placed on the
   entering creature. Counter-removal and counter-placement events happen; effects that trigger on
   either fire. The moved counter is a +1/+1 counter of the same kind (it is not a new “type”).
6. **Source may have left.** If the Graft creature leaves the battlefield before the trigger
   resolves, there is no counter to move; the trigger does nothing. If the entering creature leaves
   before resolution, there is no legal object to receive the counter; nothing happens.
7. **Multiple simultaneous entries.** Each entering creature creates its own trigger. With two
   +1/+1 counters, the controller may move one counter per trigger (up to two total), and each
   trigger picks its own entering creature. Triggers are ordered APNAP.
8. **Multiple Graft permanents.** Each Graft permanent triggers on the same entering creature; the
   controller may move a counter from each (subject to each having a counter). The triggers’
   controller is the controller of each source.

#### Control ability

9. **Activation cost:** `{U}` plus `{T}`. The `{T}` means the source must be untapped and, because
   it is a creature, it must not have summoning sickness unless it has haste (CR 302.6 applies to
   activated abilities with `{T}` in the cost). The `{U}` must be paid from the controller’s mana.
10. **Timing:** no restriction, so it can be activated any time the controller has priority
    (instant speed), including during combat and on an opponent’s turn.
11. **Target legality at activation:** any creature on the battlefield with at least one +1/+1
    counter on it (any controller, including the caster). The target is chosen on activation.
12. **Target legality at resolution:** the target must still be a creature with a +1/+1 counter. If
    it lost the counter, left the battlefield, or stopped being a creature, the ability does not
    resolve (fizzle). If the source left the battlefield, the ability still resolves, but the
    duration “for as long as this creature remains on the battlefield” is immediately false, so no
    lasting control change results.
13. **Control-change effect:** the ability’s controller gains control of the target. Ownership does
    not change. The effect lasts **as long as the source remains on the battlefield**. The moment the
    source leaves the battlefield (or ceases to be on the battlefield), control reverts to the
    previous controller (or to the effect’s default). If the source changes zones and returns, it is
    a new object; the earlier effect already ended and does not re-establish.
14. **Control change is a continuous effect.** It must be tracked separately from ownership and from
    the seat’s static list; the permanent is now in the new controller’s battlefield for “you
    control” effects, can be attacked? (no, creatures are not attacked; it can block/attack for the
    new controller), and its controller is used for all choices.
15. **Summoning sickness reset.** A creature that changes controllers has not been under the new
    controller’s control since their most recent turn began, so it cannot attack or use `{T}`
    abilities unless it has haste. (Its “entered this turn” flag is irrelevant; the control-change
    rule applies.)
16. **Removed from combat.** A permanent that changes controllers is removed from combat. If the
    target was attacking or blocking, it is removed from combat.
17. **Auras/Equipment stay attached** and continue to apply; counters stay on the creature.
18. **No “enters” event** from gaining control; no ETB triggers, no summoning-sickness “enter”
    bookkeeping besides the controller-change rule.
19. **Control of a commander** does not change command-zone/commander-tax ownership; commander damage
    is tracked by the commander’s owner’s identity as appropriate in this app.
20. **Both seats.** Human and bot must both be able to activate the ability, choose a legal target,
    and (for the bot) evaluate whether gaining control is worth tapping Cytoplast. The control state
    must be visible and reversible when the source leaves.

### Choices

- Graft: whether to move a counter for each entering creature (optional, one per trigger).
- Graft: which entering creature when several enter simultaneously (each trigger is separate).
- Activate the control ability: whether, when, and which legal target.
- If the target is already controlled by the activator: legal but no functional change.

### Edge cases

- Moving both counters away makes Cytoplast a 0/0; it dies as a state-based action, which ends any
  control effect it created.
- Cytoplast can move counters onto opponents’ creatures, helping them; the bot policy must consider
  this.
- If Cytoplast leaves in response to its own control ability, the ability resolves but the control
  effect ends immediately (source not on battlefield).
- If the target loses its +1/+1 counter in response to the activation, the target is illegal on
  resolution (fizzle); the `{U}` and tap are still spent.
- If the target is a 0/0 with a +1/+1 counter, gaining control does not remove the counter; it stays.
- If the target has protection from the source’s controller or shroud/hexproof: the ability targets,
  so hexproof/shroud/protection can make it illegal. The audit flags that a general targeting
  legality engine is required.
- If the target is a token, control change is fine; if it later dies, the token ceases to exist.
- If the control effect’s controller leaves the game (multiplayer), the control-change effect ends
  and the creature reverts; the app’s multiplayer scope should define this.
- A second activation on the same creature: a new control effect is created; the latest effect wins
  in the control layer, but the earlier “for as long as” duration still exists. If the source
  leaves, all effects from that source end.
- Graft counters can be proliferated; proliferating Cytoplast adds +1/+1 counters, which also raise
  its P/T.
- If Cytoplast is a copy of another creature (or another creature copies it), graft is copied and
  the copy enters with counters; a copy of Cytoplast is a different object with its own duration
  link.

### Shared primitives needed

- `N-01` typed counters, `N-02` counter move/removal/placement events, `N-05` global “another
  creature enters” trigger, `N-06` control-change with linked duration and control/ownership split,
  `N-23` general target legality (creature with +1/+1 counter, re-check on resolution), `N-25`
  continuous-effect/layer engine (P/T from counters, control), `N-27` global triggered-ability
  stack, `N-28` human/bot parity. Existing: +1/+1 integer counters, tap/summoning-sick checks.

---

## 5. Fiery Islet

- **scryfall_id:** `a3aab13c-9d9d-4507-ae5d-da979990ae1b`
- **Mana cost:** none (Land)
- **Type line:** Land
- **Power/toughness:** none
- **Oracle text (verbatim):**
  > {T}, Pay 1 life: Add {U} or {R}.
  > {1}, {T}, Sacrifice this land: Draw a card.

### What “100% rules support” requires

1. **First ability is a mana ability with a life cost.** `{T}, Pay 1 life: Add {U} or {R}` adds
   mana, does not target, and is not a loyalty ability, so it is a mana ability: it does not use the
   stack and cannot be responded to. The life payment is an additional cost, paid on activation.
2. **Choice of output on each activation.** The controller chooses `{U}` or `{R}` each time the
   ability is activated (not a one-time “as it enters” choice). The choice is made on activation.
3. **Pay-life cost.** The controller must have at least 1 life to pay it; paying the last life is
   legal and the player loses as a state-based action when their life total is 0 or less. Paying
   life is a cost, not damage; it must not be routed through the damage system. Distinguish
   “pay life” from “lose life” for triggers that care about loss of life (confirm the exact CR
   treatment; the current app has neither).
4. **No stack, no response.** Because it is a mana ability, opponents cannot respond to it, and it
   can be activated while paying for a spell/ability.
5. **Second ability is a normal activated ability.** Costs `{1}` generic, `{T}`, and
   `Sacrifice this land`. It uses the stack, can be responded to, and is not a mana ability. The
   sacrifice and tap are costs: they happen on activation even if the ability is countered.
6. **Cost sequencing.** The same land cannot tap for mana and also pay the `{T}` cost; the mana
   planner must choose. The `{1}` must come from another source.
7. **Draw on resolution.** If the ability is countered, no draw; the land is already sacrificed.
   If the land is destroyed in response, the ability still resolves and draws (the source leaving
   does not counter the ability).
8. **Color identity.** The card is colorless but its color identity is blue/red because of the
   `{U}`/`{R}` symbols in the text box. Commander identity uses `color_identity`.
9. **No basic land types; no intrinsic mana abilities.** The land has only the two printed
   abilities. It enters untapped.
10. **Both seats.** Human needs a life-cost confirmation for the mana ability (and the U/R choice)
    and a separate sacrifice-draw activation. The bot must model the life payment in its mana
    planning (e.g., refuse at low life), and must know the mana ability is stackless.

### Choices

- Mana ability: choose `{U}` or `{R}` on each activation; choose whether to activate given the life
  cost.
- Draw ability: choose whether to activate (and when), knowing the land is sacrificed.
- Life payment cannot be declined when activating the mana ability.

### Edge cases

- At 1 life, activating the mana ability is legal, puts the player to 0, and they lose as a
  state-based action; the mana is produced but the player is out.
- Paying life is not damage and is not prevented by damage-prevention effects.
- If the player has an effect that says “you can’t lose life,” it does not stop paying life as a
  cost (paying life is not losing life; confirm in CR). Flag for the rules engine.
- If the land is untapped by an effect, the mana ability can be used again (one activation per
  untap).
- If an effect copies the land’s mana ability, the copy also costs 1 life.
- If the land is a creature (animated), the `{T}` abilities are subject to summoning sickness.
- The draw ability can be activated with the mana ability’s mana? No: the `{T}` cost is the same
  permanent; it cannot tap twice. Also the land cannot pay its own `{1}` via the mana ability because
  the mana ability taps it.
- If the land is sacrificed to its own draw ability, it is in the graveyard; the draw still happens.
- If the draw ability is activated at instant speed in response to something, it resolves normally.

### Shared primitives needed

- `N-13` pay-life-as-cost (including in mana abilities), `N-14` multi-output mana ability with
  non-mana cost, `N-12` sacrifice-as-cost, `N-24`/`N-25` not strictly required, `N-28` human/bot
  parity (bot mana planning must price life). Existing: mana pool with `{C}` and colored pips,
  tap legality.

---

## 6. Spara's Adjudicators

- **scryfall_id:** `29eb0e40-d184-423f-8484-ee288fda00cd`
- **Mana cost:** `{2}{G}{W}{U}`
- **Type line:** Creature — Cat Citizen
- **Power/toughness:** 4/4
- **Oracle text (verbatim):**
  > When this creature enters, target creature an opponent controls can't attack or block until your next turn.
  > {2}, Exile this card from your hand: Target land gains "{T}: Add {G}, {W}, or {U}" until this card is cast from exile. You may cast this card for as long as it remains exiled.

### What “100% rules support” requires

#### Enter-the-battlefield trigger

1. **Triggered ability on entry.** When it enters the battlefield, the trigger goes on the stack.
   The controller of the permanent controls the trigger. It triggers on every entry (cast, blink,
   reanimation, token copy of this card, put onto the battlefield).
2. **Target:** a creature an opponent controls. “Opponent” is relative to the trigger’s controller.
   The target is chosen when the trigger is put on the stack; it is not optional in the sense of
   “may” — the ability targets, so if there are no legal targets the ability is simply removed (no
   target), and if a target is chosen it must be legal.
3. **Target legality at resolution:** the target must still be a creature controlled by an opponent.
   If it left the battlefield, stopped being a creature, or changed to the trigger controller’s
   control, the ability fizzles.
4. **Effect:** the target cannot attack and cannot block. This is a continuous restriction effect.
5. **Duration “until your next turn.”** “Your” is the controller of the ability (the controller of
   Spara’s Adjudicators when the trigger resolved). The restriction ends at the beginning of that
   player’s next turn. It lasts through the rest of the current turn, including the opponent’s
   intervening turn(s) in multiplayer.
6. **The effect is independent of the source.** If Spara’s Adjudicators leaves the battlefield, the
   restriction continues until the stated duration ends. If it blinks, the new entry triggers again.
7. **Restriction timing.** “Can’t attack” is enforced when attackers are declared; “can’t block” is
   enforced when blockers are declared. If the creature is already attacking when the effect begins
   (e.g., the trigger resolves during combat via an instant-speed entry), it is not removed from
   combat merely by gaining “can’t attack” (the restriction applies to declaring attackers); the
   audit flags this for the declaration engine. If it is already blocking, similarly.
8. **Non-effects:** it can still activate abilities, be targeted, deal/receive damage, etc.

#### Hand-activated ability

9. **Ability functions from the hand.** This is an activated ability that can be activated while the
   card is in its owner’s hand. The card is not on the battlefield, so this requires a hand-zone
   ability framework.
10. **Costs:** `{2}` generic mana and “Exile this card from your hand.” The exile is a cost: it
    happens on activation and cannot be responded to (the card is already in exile before responses).
    The card is exiled face up.
11. **Target:** a land on the battlefield (any controller’s land). Target legality at resolution:
    the target must still be a land. If it left the battlefield or stopped being a land, the ability
    fizzles. Because the card is already exiled, it stays exiled even if the ability fizzles.
12. **Effect on resolution:** the target land gains the activated mana ability
    `{T}: Add {G}, {W}, or {U}`. The land keeps all its other abilities and types. The granted
    ability is a mana ability with a three-way color choice made on each activation.
13. **Granted-ability duration:** “until this card is cast from exile.” The grant persists while
    the card remains exiled and has not been cast from exile. When the card is cast from exile, the
    grant ends immediately (even if that spell is later countered — the cast event happened). If the
    card leaves exile without being cast, the literal duration never triggers and the granted ability
    persists indefinitely; the engine must define this edge and be consistent for both seats.
14. **Cast-from-exile permission:** “You may cast this card for as long as it remains exiled.” This
    is a permission tied to that specific card object in exile. It allows casting it from exile
    (normal timing and normal mana cost `{2}{G}{W}{U}` apply; the ability does not say “without
    paying its mana cost”). The permission ends when the card leaves exile or is cast. If the card
    returns to exile as a new object, it has no permission unless a new effect grants it.
15. **The permission and the land grant are part of the same resolution.** If the ability is
    countered (e.g., Stifle) or its target is illegal on resolution, the ability produces no effect:
    the granted land ability does not exist and the cast permission is not granted. The card remains
    exiled because the exile was a cost. This must be modelled atomically.
16. **Timing:** the hand ability is an activated ability with no timing restriction, so it can be
    activated at instant speed on any player’s turn (paying `{2}`).
17. **Both seats.** Human needs a “card in hand” action, a target-land prompt, and a cast-from-exile
    action while the card is exiled. The bot must be able to use the same hand ability and later cast
    the card from exile.

### Choices

- ETB: which opponent’s creature to target.
- Hand ability: whether to activate, when, and which land to target.
- Granted mana ability: choose `{G}`, `{W}`, or `{U}` on each activation.
- Later: whether/when to cast the card from exile (normal timing and cost).

### Edge cases

- If there are no opponent creatures, the ETB trigger has no legal target and does nothing.
- If the target changes controller to the trigger controller before resolution, the ability fizzles.
- If the card is discarded/moved from exile by another effect, the cast permission and the granted
  land ability end/become moot; define the “leaves exile without being cast” case explicitly.
- If the card is cast from exile, the granted land ability ends; the land keeps any other abilities.
- If the land leaves the battlefield, the granted ability is gone; if it returns, it is a new object
  without the grant.
- If the land is a creature (animated), the `{T}` ability is subject to summoning sickness.
- The granted ability is a mana ability: no stack, cannot be responded to.
- If the ability is activated twice on the same land, the grant is redundant (two instances of the
  same ability); the land still taps once and produces one mana per activation (multiple instances
  do not add extra mana per tap; they are separate abilities but the land can only pay `{T}` once per
  activation).
- If the card is cast from exile and countered, the grant already ended (cast happened).
- Commander identity: the card’s color identity is G/W/U; casting from exile is still bound by
  normal commander rules.
- Exile is a public zone; the exiled card and its permission are visible information.

### Shared primitives needed

- `N-17` hand-zone activated ability with self-exile cost, `N-18` grant an ability to another
  permanent with an external-event duration, `N-19` cast-from-exile permission bound to a card
  object, `N-16` combat-restriction continuous effect with “until your next turn,”
  `N-23` general target legality (creature an opponent controls; land; re-check on resolution),
  `N-24` duration manager, `N-25` continuous-effect/ability-granting layer, `N-14` multi-output
  mana ability (granted version), `N-28` human/bot parity. Existing: mana payment, mana pool.

---

## 7. Ulvenwald Captive // Ulvenwald Abomination

- **scryfall_id:** `0dbaef61-fa39-4ea7-bc21-445401c373e7`
- **Mana cost:** `{1}{G}` (front face; the back face has no mana cost)
- **Type line:** Creature — Werewolf Horror // Creature — Eldrazi Werewolf
- **Power/toughness:** front 1/2; back 2/3 (the catalog row stores only the front P/T — see data gap
  below)
- **Oracle text (verbatim, catalog row, with `—` separating the faces):**
  > Defender
  > {T}: Add {G}.
  > {5}{G}{G}: Transform this creature.
  > —
  > {T}: Add {C}{C}.
- **Keywords:** Transform, Defender
- **Set/rarity:** EMN, common

### Data gap that must be closed first

The local `cards` row stores the two faces merged into one `type_line` and one `oracle_text`, and
stores only the front face’s `mana_cost`, `power` and `toughness`. A correct implementation needs
per-face data: front name/type/P-T/abilities/cost, back name/type/P-T/abilities/no mana cost. The
printed back face, **Ulvenwald Abomination**, is a 2/3 colorless Eldrazi Werewolf with
`{T}: Add {C}{C}`. The audit lists this as a catalog-model gap, not just a rules gap.

### What “100% rules support” requires

#### Double-faced / transform model

1. **Two faces with independent characteristics.** The permanent’s current face determines its name,
   types, subtypes, color, P/T, rules text, keywords, and mana abilities. The front face is a 1/2
   green Werewolf Horror with Defender; the back face is a 2/3 colorless Eldrazi Werewolf with no
   Defender.
2. **Transform is not a zone change.** Transforming keeps the same permanent: same controller,
   owner, counters, damage, attachments, tapped state, and summoning-sickness history. It does not
   trigger “enters the battlefield” or “leaves the battlefield,” and it does not reset “entered this
   turn.”
3. **Transform action.** The activated ability `{5}{G}{G}: Transform this creature.` goes on the
   stack and, on resolution, transforms the permanent to its other face. The transform action itself
   does not use the stack. The ability has no `{T}` in its cost, so it can be activated with the
   creature tapped and at instant speed (any time the controller has priority). Once on the back
   face, the ability no longer exists (the back face has no transform ability).
4. **Face-specific mana abilities.**
   - Front: `{T}: Add {G}` — a mana ability. Because the permanent is a creature, `{T}` is subject
     to summoning sickness; it cannot tap for `{G}` the turn it entered unless it has haste.
   - Back: `{T}: Add {C}{C}` — a mana ability that adds **two** colorless mana (two units), not one
     mana of value 2. It is still one activation producing two mana.
5. **Defender on the front only.** The front cannot attack. The back has no Defender, so once
   transformed it can attack (if it has been under its controller’s control since their turn began
   and is untapped). This is a continuous characteristic update, not a separate permanent.
6. **Color and mana value.** The front is green (mana cost `{1}{G}`); the back is colorless (no
   mana cost, no color indicator) and has mana value 0. Color-dependent and mana-value-dependent
   effects must use the current face.
7. **Re-entry resets the face.** If the permanent leaves the battlefield and later enters again, it
   enters front face up (unless an effect says otherwise). A new object, new entry triggers, new
   summoning sickness.
8. **Back face is never cast on its own.** A DFC card can only be cast as its front face; the back
   face is not a castable card. The engine must not offer the back face in a “cast” action.
9. **Transform while tapped/attacking/blocking.** The permanent stays in combat; its P/T and
   abilities change immediately. If the front was blocking with 1/2 and becomes a 2/3, damage
   assignment uses the new characteristics at the appropriate time (the last-known-information and
   combat-damage timing must be handled).
10. **Counters and P/T.** A +1/+1 counter on the front stays on the back (e.g., a 1/2 with a counter
    is 2/3; after transform it is 3/4). Counters are not face-specific.
11. **Both seats.** Human needs a transform activation and a visible face indicator; the bot needs to
    evaluate when to pay `{5}{G}{G}` (e.g., to attack or to get `{C}{C}`) and must use the correct
    face’s mana ability and P/T.

### Choices

- Whether/when to activate the transform ability (instant speed, no tap).
- Whether to use the front’s `{G}` mana ability or (after transforming) the back’s `{C}{C}`.
- No “may” on transform once the ability resolves.

### Edge cases

- Summoning sickness: the front cannot tap for `{G}` the turn it enters (no haste); the back’s
  `{T}` ability is also restricted while the permanent is a creature that has not been under its
  controller’s control since their turn began. Transforming does not clear sickness.
- The transform ability can be activated while tapped and during combat, at instant speed.
- If the transform ability is countered, the permanent stays front face.
- If the permanent is a token copy of this card, the token has both faces and can transform; the
  token still ceases to exist if it leaves the battlefield.
- If an effect copies the permanent, it copies the current face’s copiable values (and, for a DFC
  copy, whether the copy is front/back is defined by the copy effect).
- If the front is manifested and turned face up, it enters face up as the front face (turning face
  up from manifest is not transforming; it reveals the card’s front face).
- If the back face somehow leaves the battlefield and returns, it returns front face up.
- The back face’s `{C}{C}` is two separate colorless mana; the pool must represent 2, and a cost
  needing `{C}{C}` must be payable. A cost needing one `{C}` can use one of the two, leaving one.
- The back face has no mana cost; effects that check “mana value 0” or “colorless” must use the back
  face. The card’s color identity remains green (front `{G}`) for commander purposes.
- Defender is a static ability; after transforming, it is gone, so the creature can attack.
- If an effect says “creatures you control with defender ...” it no longer applies on the back.

### Shared primitives needed

- `N-08` transform/DFC runtime (per-face characteristics, transform action, retention),
  `N-14` multi-unit mana output (`{C}{C}`), `N-26` split-face catalog data (back P-T/color/cost),
  `N-32` colorless/mana-value-0 handling, `N-25` continuous-effect/layer engine (characteristics
  swap), `N-28` human/bot parity. Existing: keyword checks (Defender), tap/summoning-sick checks,
  mana pool.

---

## 8. Game Plan

- **scryfall_id:** `bc068891-c251-4eee-b5ca-342d9df33bdc`
- **Mana cost:** `{5}{U}`
- **Type line:** Sorcery
- **Power/toughness:** none
- **Oracle text (verbatim):**
  > Assist (Another player can pay up to {5} of this spell's cost.)
  > Each player shuffles their hand and graveyard into their library, then draws seven cards. Exile Game Plan.
- **Keywords:** Assist
- **Set/rarity:** BBD, rare

### What “100% rules support” requires

#### Assist

1. **Assist is a static ability that functions while the spell is on the stack.** It allows another
   player to pay part of the spell’s cost. It does not change the total cost, the controller of the
   spell, or who gets the effect.
2. **The assisting player can pay up to `{5}` of the cost.** The assist amount refers to the printed
   generic portion (`{5}`). The assisting player pays generic mana; they cannot pay the `{U}` pip.
   The caster must pay the colored pip and the remainder. If the total generic is increased by taxes
   or additional costs, the assist amount does not increase; the caster covers the excess.
3. **Payment choice is made during casting (before mana payment).** The caster chooses whether to
   ask for assist and which other player(s) pay; each assisting player chooses how much (0 to the
   allowed amount). The total paid by all players must equal the total cost; overpayment is not
   allowed.
4. **Multiplayer cardinality.** At minimum, model one other player paying up to `{5}`. Confirm the
   exact multi-assistant rule against the installed CR before supporting two or more assistants; the
   engine should expose a single “assist payment” structure that can represent either interpretation
   without changing the cast/resolution code.
5. **Assist does not grant the effect to the assistant.** The caster controls the spell and is the
   “you” for any “you” text (there is no “you” effect here beyond the exile).

#### Resolution

6. **“Each player” means every player in the game, including the caster.** In the app’s seat model,
   this is the human seat plus every non-eliminated bot seat. Eliminated players are not players
   anymore and are skipped.
7. **For each player, simultaneously in effect:** shuffle their own hand and their own graveyard into
   their own library, then draw seven cards. The shuffle and draw are per player; the zones are not
   mixed between players.
8. **Only hand and graveyard.** Cards on the battlefield, stack, exile, command zone, sideboard, etc.
   are not shuffled in. Game Plan itself is on the stack during resolution and is not part of
   anyone’s graveyard.
9. **Draw seven after the shuffle.** Each player draws seven from their newly shuffled library. If a
   player cannot draw seven (library smaller than the number of draws), they draw as many as
   possible; drawing from an empty library causes that player to lose as a state-based action (the
   app must implement the loss).
10. **Exile Game Plan instead of putting it into the graveyard.** As the spell resolves, its card is
    exiled. This is a self-replacement of the “put into graveyard after resolution” event, not an
    additional trigger. If the spell is countered, it goes to the graveyard (the exile instruction is
    part of resolution and never happens). A copy of Game Plan is not a card; the “exile” instruction
    on the copy does nothing and the copy ceases to exist.
11. **Timing.** Sorcery: cast only during the caster’s main phase with an empty stack (per the app’s
    timing model). The effect affects all players regardless of who assisted.
12. **Both seats.** Human needs an assist prompt (choose a payer and amount) and a multi-player
    resolution that updates all seats’ hand/graveyard/library and draws. The bot must choose whether
    to assist and how much, and must resolve the same mass effect for all seats.
13. **Hidden information.** Each player’s hand/graveyard/library is their own hidden zone; after the
    shuffle the drawn cards go to each player’s own hand. The UI must not reveal opponents’ cards.

### Choices

- Whether to cast (sorcery timing).
- Whether to ask for assist and which other player pays; how much that player pays (0–5 generic).
- No choices on resolution: every player is affected; every player draws seven.

### Edge cases

- Caster has exactly `{5}{U}` and an opponent assists `{5}`: the caster pays only `{U}`.
- Assist cannot pay the `{U}`; if the caster has no blue source, the spell cannot be cast even with a
  maximal assist.
- If the spell cost is increased, the caster pays the increase; assist still caps at `{5}`.
- If the spell is countered, no shuffle/draw/exile; it goes to the graveyard.
- If Game Plan is copied, each copy resolves the mass shuffle/draw independently; the copy is not
  exiled as a card (it ceases to exist).
- If a player has an effect that prevents drawing, they don’t draw; the rest still draw.
- If a player’s library has fewer than seven cards after the shuffle, they draw what exists and lose
  for drawing from an empty library when they attempt the next draw.
- If a player’s hand/graveyard is empty, they still shuffle (their library) and draw seven; the
  shuffle still happens.
- Cards that trigger on being put into a library from a graveyard/hand (if any) must fire for each
  moved card; the engine needs generic zone-change events.
- If a player is eliminated, skip them; an eliminated player’s cards are not shuffled and they do not
  draw.
- If a player controls a replacement effect on shuffling (e.g., “if you would shuffle your hand into
  your library, ...”) it applies; out of scope but flagged.

### Shared primitives needed

- `N-20` per-player mass zone change (all seats), `N-21` spell self-exile on resolution and copy
  handling, `N-22` assist extra-payer mechanic, `N-10`/`N-27` zone-change events, `N-28` human/bot
  parity, `N-31` hidden information. Existing: shuffle helper, draw/library handling, mana payment.

---

## 9. Selesnya Sagittars

- **scryfall_id:** `9a72e933-d977-4be9-985f-8b8cf1267f8c`
- **Mana cost:** `{3}{G}{W}`
- **Type line:** Creature — Elf Archer
- **Power/toughness:** 2/5
- **Oracle text (verbatim):**
  > Reach (This creature can block creatures with flying.)
  > This creature can block an additional creature each combat.

### What “100% rules support” requires

1. **Reach is a static evasion/blocking ability.** The creature can block creatures with flying.
   Reach does not grant flying, does not let it be blocked, and does not affect attacking. It is a
   keyword ability that must be read from the current characteristics (including via a reach
   counter or a continuous effect), not only from printed text.
2. **Additional blocker capacity.** The creature can block one additional creature each combat, for
   a total capacity of two blockers (normal one plus one additional). Multiple instances of the
   ability are independent permissions and are cumulative: capacity = 1 + number of such effects.
   The capacity is a static, continuously computed value.
3. **Declaration of blockers.** During the declare blockers step, the controller may assign this
   creature to block 0, 1, or 2 attacking creatures, subject to:
   - the creature is untapped and able to block (not affected by “can’t block,” not a non-creature,
     etc.);
   - each attacker is a legal block target (flying → reach; “can’t be blocked” effects; protection;
     etc.);
   - it cannot block the same attacker twice;
   - all blocks are declared simultaneously.
4. **Summoning sickness does not prevent blocking.** A creature can block the turn it enters; only
   attacking and `{T}` abilities are restricted. The engine must not reuse the attack sickness gate
   for blocking.
5. **Combat damage assignment for a multi-blocking creature.** The blocker assigns its combat damage
   among the creatures it is blocking. The damage assignment order and the “lethal before moving to
   the next” rule must be implemented. If the blocker has 2 power and blocks two creatures, it
   assigns 2 damage total, divided as chosen (subject to the lethal-first rule).
6. **Blocking does not tap the blocker.** No tap is applied for blocking; tapping is only for
   attacking (unless vigilance) or costs.
7. **Reach and flying interactions.** A creature with flying can be blocked only by creatures with
   flying or reach (and “can block as though it had flying” effects). A creature with reach can
   block a flying attacker; it can also block non-flying attackers. Multiple flying attackers can be
   blocked up to capacity.
8. **Removal/ability changes mid-combat.** If the creature loses reach or the additional-blocker
   ability after blockers are declared, the already-declared blocks remain (the legality is checked
   at declaration). If it gains them later, it does not get to block more in the same declaration.
9. **Both seats.** The human needs a blocker-assignment UI that allows selecting up to two
   attackers; the bot’s defense logic must consider reach (it currently ignores flying/reach) and
   multi-block. Both must use the same capacity and legality resolver.

### Choices

- Which attacking creatures to block (0, 1, or 2), and the damage assignment order/targets.
- No costs or activations.

### Edge cases

- It can block two fliers because of reach.
- It can block one flier and one non-flier.
- If the opponent attacks with three creatures and this is the only blocker, it can block at most
  two; the third is unblocked.
- If it has vigilance, blocking still does not tap it; vigilance only affects attacking.
- If an effect gives it “can block an additional creature” a second time, capacity becomes three.
- If it is tapped (e.g., by an opponent’s effect before blockers), it cannot block at all.
- If it has defender (not printed here; possible via an effect), it can still block (Defender only
  restricts attacking).
- If it is a copy of another creature, it copies the additional-blocker ability and reach if those
  are copiable values of the copied creature.
- If it blocks two creatures and one of them has first strike/double strike, the damage steps must be
  handled correctly.
- If a blocked attacker has trample, trample damage assignment interacts with the blocker’s
  toughness and the other blockers; the engine needs the full combat damage rules.
- If the creature is removed from combat (e.g., control change), its blocks end.

### Shared primitives needed

- `N-15` additional-blocker capacity + multi-block declaration + blocker damage assignment,
  `N-29` flying/reach blocking rules, `N-25` continuous-effect layer (capacity/keywords), `N-28`
  human/bot parity. Existing: reach keyword check (`cardHasKeyword`), but it is not wired into
  combat; no blocker UI.

---

## 10. Sultai Emissary

- **scryfall_id:** `12421e1c-5144-4391-abf2-a2fb864920e9`
- **Mana cost:** `{1}{B}`
- **Type line:** Creature — Zombie Warrior
- **Power/toughness:** 1/1
- **Oracle text (verbatim):**
  > When this creature dies, manifest the top card of your library. (Put that card onto the battlefield face down as a 2/2 creature. Turn it face up any time for its mana cost if it's a creature card.)
- **Keywords:** Manifest
- **Set/rarity:** FRF, common

### What “100% rules support” requires

1. **“Dies” trigger.** The trigger fires when Sultai Emissary is put into its owner’s graveyard from
   the battlefield. It uses the stack and resolves after state-based actions. The controller of the
   trigger is the creature’s controller at the time it died (last known controller).
2. **It does not trigger if it is exiled instead of dying**, or if it leaves the battlefield to any
   zone other than the graveyard (bounce, exile, command zone). Replacement effects that change the
   destination matter.
3. **It does not trigger if it died face down** (a manifested Sultai Emissary has no abilities while
   face down) or if it was a token copy that had lost the ability; a face-up copy has the ability.
4. **Manifest the top card of your library.** On resolution, take the top card of the controller’s
   library and put it onto the battlefield face down. It is **not** a token; it is the actual card.
   If the library is empty, nothing happens (no card to manifest).
5. **Face-down characteristics.** The manifested permanent is a 2/2 colorless creature with no name,
   no types other than creature, no text, no mana cost, no color, and no abilities. It has no
   keywords. Its controller is the player who manifested it. It is subject to summoning sickness
   (it entered this turn): it cannot attack or use `{T}` abilities until its controller’s next turn;
   it can block immediately (blocking is not restricted by summoning sickness).
6. **Turn face up is a special action.** If the card is a creature card, its controller may turn it
   face up at any time they have priority by paying its mana cost. This does not use the stack and
   cannot be responded to. If the card has a morph ability, the controller may also use its morph
   cost (confirm exact wording with CR). The turn-up is once; after that it is face up.
7. **Non-creature top card.** If the top card is not a creature card, it can never be turned face up
   by this rule; it remains a 2/2 nameless colorless creature with no abilities until it leaves the
   battlefield.
8. **No ETB from manifesting/turning face up.** The card entered face down and had no abilities, so
   its own “enters” abilities do not trigger. Turning it face up is not an entry and does not
   trigger “enters” abilities.
9. **Zone change reveals the card.** If the face-down permanent leaves the battlefield, the card is
   revealed and goes to the appropriate zone face up (graveyard, exile, hand, library). A
   double-faced card goes to the graveyard with its front face up (default), or as specified by the
   zone-change rules.
10. **Proliferate/counters.** A manifested creature can receive counters (e.g., graft). They stay on
    it when it turns face up. P/T = 2/2 plus counters while face down; after turning up, its printed
    P/T plus counters.
11. **Copy/control/attachments.** Copying a manifested permanent copies its face-down copiable
    values (2/2 colorless, no name/abilities). Attachments on it stay; control changes apply.
12. **Hidden information.** Only the controller knows the identity of the face-down card; opponents
    (and bots) must not see it. The UI must hide the card face; the bot must not cheat.
13. **Both seats.** Human needs a face-down permanent with a turn-up action (and the correct mana
    cost prompt); the bot needs the same resolver plus a policy for when to turn it up. The dies
    trigger must be wired to the trigger engine for both seats.

### Choices

- When to turn the manifested card face up (special action, any time the controller has priority).
- Whether to pay the mana cost (or morph cost) to turn it up.
- No choice on manifesting itself: the top card is determined; the controller must manifest if able
  (the trigger is not optional).
- If the top card is a non-creature, there is no turn-up choice.

### Edge cases

- Sultai Emissary dies at the same time as other creatures: its trigger goes on the stack with the
  other dies triggers; APNAP order.
- If the library is empty on resolution, no manifest (the trigger still resolves and does nothing).
- If the top card is a land: it is a face-down 2/2 creature; it cannot be turned face up (not a
  creature card); if it dies, the land card goes to the graveyard.
- If the top card is an instant/sorcery: same, a permanent 2/2 nameless creature that can never be
  turned up.
- If the top card is a creature with an ETB ability: the ability does not trigger (entered face
  down); it also does not trigger when turned face up.
- If the top card is a double-faced creature card: it can be turned up for its front-face mana cost
  and becomes the front face; it is not transformed.
- If the top card has morph: turning up via morph cost is an additional rules detail to confirm.
- If the manifested permanent is turned face up while attacking/blocking, it stays in combat and its
  characteristics update; damage assignment uses the current/last-known characteristics as
  appropriate.
- If the manifested permanent is turned face up and is legendary, the legend rule can apply.
- If the manifested card is exiled/bounced, it is revealed and goes face up.
- If a replacement effect says the card would enter with counters or tapped, it applies to the
  face-down permanent (it still has no abilities but can have counters).
- If Sultai Emissary is a token copy, the token’s dies trigger manifests for the token’s controller.
- If Sultai Emissary is face down and dies, no trigger; the card is revealed and goes to the
  graveyard.

### Shared primitives needed

- `N-09` face-down/manifest runtime, `N-10` dies-trigger event bus, `N-27` global triggered-ability
  stack, `N-31` hidden information, `N-25` continuous-effect/layer engine (face-down and turn-up
  characteristics), `N-26` split-face data (for DFC top cards), `N-28` human/bot parity, `N-30`
  legend-rule checks on turn-up. Existing: library top handling, +1/+1 counters, token/attachment
  foundations.

---

## Shared primitives that do not exist yet

The following are the shared primitives these ten cards require. “Existing” notes what can be reused
rather than rebuilt. Each entry names the cards that need it.

| ID | Primitive | Why it is missing / what it must do | Cards |
|----|-----------|--------------------------------------|-------|
| N-01 | **Typed counter model** | The app stores a single scalar `counters` (implicitly +1/+1). Needs per-kind counts (at least `plus_one_plus_one`, `reach`, `vigilance`), visible rendering, and correct P/T contribution only from +1/+1 counters. | 1, 4 |
| N-02 | **Counter move / placement / removal events** | Graft moves a counter; effects trigger on counters being put on/removed. Needs atomic remove-from-source/put-on-target and event hooks. | 1, 4 |
| N-03 | **Enters-with choice replacement effect** | No “as it enters, choose X” framework. Needs a mandatory choice resolved during entry, for human and bot, before the permanent is placed. | 1 |
| N-04 | **Dynamic keyword grants** | Keywords are read from printed text today. Needs keyword sources from counters and continuous effects (reach counter → reach; vigilance counter → vigilance; granted abilities). | 1 |
| N-05 | **Global “another creature enters” trigger** | No trigger for other creatures entering under any controller. Needs an enter-event trigger available to all controllers, optional (“may”), APNAP ordering. | 4 |
| N-06 | **Control-change effect with linked duration** | No control/ownership split; all battlefield lists belong to a seat. Needs a continuous control effect “for as long as source remains on the battlefield,” reversion when the source leaves, control-change removes from combat, summoning-sickness reset. | 4 |
| N-07 | **Copy effect layer (copiable values)** | No copy effects at all. Needs layer-1 copy with copiable values, “each other creature” relative set, duration, retention of counters/attachments/tapped/control, token-vs-card identity, copy of tokens/face-down/DFC, legend-rule interplay. | 3 |
| N-08 | **Transform / double-faced runtime** | No transform or per-face characteristics. Needs per-face name/type/color/P-T/abilities/mana cost, a transform action (activated ability; no stack for the action), retention of counters/damage/attachments/tapped/sickness, front-face re-entry, no ETB on transform. | 7 |
| N-09 | **Face-down / manifest runtime** | `faceDown` is UI-only. Needs hidden card identity, face-down characteristics (2/2 colorless, no name/types/text/abilities/mana cost), turn-face-up special action (mana cost / morph cost if applicable), reveal on zone change, no ETB, face-down death. | 10 |
| N-10 | **Dies / leaves-battlefield event bus** | No generic dies triggers. Needs a battlefield-to-graveyard event with last-known controller, APNAP ordering, and non-triggering destinations (exile/bounce). | 10 |
| N-11 | **Multi-select “up to N” library search** | Existing `land-search.ts` finds one basic land. Needs 0..2 selection, basic-land filter, enter-tapped placement for each, single shuffle, fail-to-find, human and bot. | 2 |
| N-12 | **Sacrifice-as-cost for lands/permanents** | Only a creature-sacrifice helper exists. Needs a generic sacrifice cost that is atomic with tap/mana, fires leave/die events, and works for lands. | 2, 5 |
| N-13 | **Pay-life-as-cost primitive** | Life is only spent in the shockland prompt and “deals 1 damage” for Talisman. Needs paying life as a cost (including inside mana abilities), life-total legality, death at 0, and the pay-life vs lose-life distinction. | 5 |
| N-14 | **Multi-output / multi-unit mana ability** | Fixed/chosen/filtered mana exist for single outputs. Needs per-activation choice among outputs (`{U}` or `{R}`; `{G}`/`{W}`/`{U}`), multi-unit output (`{C}{C}`), and mana abilities with non-mana costs. | 2, 5, 6, 7 |
| N-15 | **Additional-blocker capacity + multi-block** | Combat supports one blocker per attacker. Needs capacity = 1 + N, declaration of up to two blocks, simultaneous assignment, blocker damage assignment with lethal-first ordering. | 9 |
| N-16 | **Combat-restriction continuous effect** | No “can’t attack/block” effects. Needs declaration-time enforcement, duration “until your next turn,” and interaction with already-attacking/blocking permanents. | 6 |
| N-17 | **Hand-zone activated ability** | No abilities function from hand. Needs activation while the card is in hand, with self-exile as a cost, at instant speed. | 6 |
| N-18 | **Grant an ability to another permanent (external duration)** | No ability-granting effects. Needs adding `{T}: Add {G}, {W}, or {U}` to a land and ending it when a named external event occurs (card cast from exile). | 6 |
| N-19 | **Cast-from-exile permission bound to a card object** | No per-card cast permissions. Needs “you may cast this card for as long as it remains exiled,” normal timing/cost, cleanup when the card leaves exile. | 6 |
| N-20 | **Per-player mass zone change (all seats)** | `applyEffectsBatch` only touches the human’s zones and some opponent life. Needs “each player shuffles hand+graveyard into library, then draws seven” for every seat, simultaneous semantics, empty-library loss. | 8 |
| N-21 | **Spell self-exile on resolution** | No self-exile/replacement of graveyard destination. Needs the resolving spell’s card to be exiled instead of put into the graveyard, correctly distinguished from being countered and from copies. | 8 |
| N-22 | **Assist extra-payer mechanic** | No multiplayer cost-sharing. Needs another player to pay up to the printed generic portion during casting, total-cost cap, caster pays the rest, human and bot. | 8 |
| N-23 | **General target-legality framework** | `getTargetingSpec` only supports destroy/exile/bounce/damage. Needs target classes (nonlegendary creature; creature an opponent controls; creature with a +1/+1 counter; land), target selection for non-spell abilities, and re-check on resolution with correct fizzle behavior. | 2, 3, 4, 6 |
| N-24 | **Continuous-effect duration manager** | No duration bookkeeping. Needs “until end of turn,” “until your next turn,” and linked durations (e.g., “for as long as source remains”), with cleanup at the right phase/turn boundary. | 3, 6 |
| N-25 | **Layer / continuous-effect engine** | Characteristics are computed ad hoc (printed P/T + integer counters). Needs a layer-aware recomputation (copy, control, type, color, ability add/remove, P/T) so copy/transform/control/keyword counters compose correctly. | 1, 3, 4, 6, 7, 9, 10 |
| N-26 | **Split-face catalog data** | The `cards` row merges both faces and omits the back face’s P/T/cost/color. Needs front/back fields or a face table; otherwise the DFC and DFC-manifest cases cannot be implemented correctly. | 7, 10 |
| N-27 | **Global triggered-ability stack** | `parsePhaseTriggers` only covers upkeep/end. Needs ETB, dies, “another creature enters,” attack, and other event triggers with APNAP ordering and optional (“may”) resolution. | 1 (ordering), 4, 8 (zone events), 10 |
| N-28 | **Human/bot decision parity** | Bots have ad hoc heuristics; new prompts need shared resolvers so both seats make the same legality/effect decisions (counter choice, graft may, control target, copy target, tutor selections, assist, face-up, transform timing, life-cost mana). | all |
| N-29 | **Flying / reach combat rules** | Combat ignores flying and reach. Needs evasion checks in both seats so reach (and the reach counter) actually functions. | 1, 9 |
| N-30 | **Supertype / nonlegendary and legend rule** | No supertype checks. Needs nonlegendary target validation and the legend rule for copies/turned-up permanents. | 3, 10 |
| N-31 | **Face-down / hidden-information handling** | UI and bot have no hidden-card model. Needs per-seat knowledge: only the controller sees a manifested card; bots must not use hidden info. | 3, 7, 8, 10 |
| N-32 | **Colorless / mana-value-0 handling** | Need current-face color and mana value for transformed/back faces (colorless, mana value 0) and correct color-identity handling. | 7 |

### Existing foundations that should be reused instead of rebuilt

- Colored/colorless mana pool and hybrid parsing/payment (`resources/js/lib/mtgRules.ts`) — covers
  Mirrorweave’s `{W/U}` pips and `{C}` mana.
- Fixed/chosen/filtered/restricted mana activation modules (`resources/js/lib/cardRules/`) — the
  pattern for costing and activating mana sources; extend for life costs, multi-output, and
  multi-unit output.
- Single-card basic-land search and enter-tapped placement (`resources/js/lib/cardRules/land-search.ts`)
  — extend to “up to two.”
- Keyword text checks (`cardHasKeyword`) and tap/summoning-sickness legality
  (`resources/js/lib/mtgRules.ts`) — reuse for reach/defender/vigilance, but wire into combat and
  dynamic sources.
- Equipment attachment map (`resources/js/pages/Tables/Show.tsx`) — reuse the attachment concept for
  copy/control retention.
- Token creation and +1/+1 counter rendering — extend to typed counters and face-down permanents.

### Verification note

No status in `coverage.csv` was changed. These ten cards remain `pending`; the audit documents what
must be implemented and tested before any row can move to `audited`/`implemented`/`verified`. The
most cross-cutting blockers are `N-25` (layer/continuous-effect engine), `N-01`/`N-03`/`N-04`
(typed counters and entry choices), `N-06`/`N-07`/`N-08`/`N-09` (control, copy, transform,
face-down), and `N-20`/`N-22` (multi-player effects and assist), because every one of them changes
the shape of the game state rather than adding a single card module.
