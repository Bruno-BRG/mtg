# Batch 006 — Slice 09 audit

Source rows 581–590 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data read from `storage/app/database.sqlite` (read-only) by `scryfall_id`.
This is an audit only: no app code was changed and no `coverage.csv` status was edited.

Batch 6, slice 9 = rows 581–590:

| Row | Name |
| --- | --- |
| 581 | Foul Emissary |
| 582 | Witch Enchanter // Witch-Blessed Meadow |
| 583 | Curzon Dax, Bound by Blood |
| 584 | Decoy Ploy |
| 585 | Bog Rats |
| 586 | Beamtown Beatstick |
| 587 | Merrow Harbinger |
| 588 | Locked in the Cemetery |
| 589 | Pompous Gadabout |
| 590 | Frostpeak Yeti |

Legend for each card: **H** = human seat, **B** = bot seat. A requirement is only
satisfied for 100% support when both seats resolve it through the same shared
resolver. The existing engine is a tabletop helper, not a full rules engine: it
has `parseManaCostDetailed`, `canPayMana`/`spendMana`, `cardHasKeyword`,
`parseCardEffects`, `parsePhaseTriggers`, per-card rule modules under
`resources/js/lib/cardRules/`, a single integer `counters` field on permanents, a
manual stack (`StackItem`), attack/defend heuristics in `botEngine.ts`, and bots
limited to `draw`/`ramp`/`removal`/`burn`. Anything marked **[new]** is absent
today; **[partial]** means only a card-specific or seat-specific approximation
exists.

Existing baseline relevant to this slice (checked in the repository):

- `TabletopCardItem` is `{ uid, card, finish, tapped, counters: number,
  summoningSick? }`; `counters` is a single undifferentiated integer and is
  reused for +1/+1 counters and planeswalker loyalty. There is no owner,
  controller, subtype, zone-change history, named-counter map, layer/continuous
  effect list, or attachment state on the table item.
- `parseManaCostDetailed` handles generic, colored, color/color hybrid and
  silently treats `{G/P}` as colored; `{C}` is a sixth color in the pool.
  **`{S}` (snow) is not parsed at all** — `xenagos.ts` documents that `{S}`
  contributes nothing. There is no per-mana-unit “source was snow” tracking.
- `entersTappedInfo` only detects `enters tapped` and the shockland pattern
  `pay 2 life`; it does not generalise to “as this land enters, you may pay N
  life. If you don't, it enters tapped”, and it is a card-inspection helper, not
  a replacement-effect engine.
- `getTargetingSpec` only runs for instant/sorcery text and only knows
  destroy/exile/bounce/damage, with no controller filter, type filter,
  graveyard-card targeting, mode selection, or cast/resolution legality.
- `parseCardEffects` understands draw, gain/lose life, scry, surveil, tutor
  (land-only), create_token (including Treasure), proliferate,
  destroy/exile/bounce target, counter_spell and damage. It has no
  “look at the top N”, “reveal a [type] card”, “put the rest on the bottom in
  any order”, “return a card from your graveyard”, “put a card from your hand
  onto the battlefield”, “choose one or both” modal selection, or “tap enchanted
  creature” node.
- `parsePhaseTriggers` only matches `at the beginning of your/each
  upkeep|end step`; there is no general triggered-ability bus.
- `equipment.ts` models Equipment (`attachedTo`, `ownerId`, `controllerId`),
  parses `Equip {N}` (`parseEquipCostDetailed`), enforces sorcery-speed timing,
  targets “a creature you control”, and grants **only** `haste`/`shroud`/
  `hexproof`. It does **not** grant +power/toughness or `menace`, and there is
  no combat-damage trigger.
- `botEngine.ts` detects keywords by substring on Oracle text
  (`hasKeyword = oracle_text.toLowerCase().includes(kw)`); only `flying`,
  `deathtouch`, `lifelink` and `haste` influence combat, with no blocking-
  restriction model (menace, landwalk, “can't be blocked by X”, “can't be
  blocked this turn” are all absent). Blockers are chosen by a heuristic and
  any untapped creature is a legal blocker.
- There is no general subtype matcher; `land-search.ts` has a private
  `splitTypeLine` that evaluates only the front face. MDFC/split handling is
  front-face-only throughout (`split('//')`), and the catalog stores
  `Witch Enchanter // Witch-Blessed Meadow` as one row with the combined
  `type_line`, a `—`-separated `oracle_text`, and only the front-face `mana_cost`.

---

## 581. Foul Emissary

- **scryfall_id:** `41446e3b-ecd1-442f-9209-713f0abfc538`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Creature — Human Horror
- **Power/toughness:** 1/1
- **Oracle text:**

> When this creature enters, look at the top four cards of your library. You may reveal a creature card from among them and put it into your hand. Put the rest on the bottom of your library in any order.
> When you sacrifice this creature while casting a spell with emerge, create a 3/2 colorless Eldrazi Horror creature token.

### Abilities, triggers, statics and choices

1. **Enters-the-battlefield trigger** — “When this creature enters, look at the
   top four cards of your library.” Triggers on entering from any zone (hand
   cast, reanimation, blink, token copy, put-from-hand), for any controller. It
   uses the stack, targets nothing, and can be responded to. If Foul Emissary
   leaves before the trigger resolves, the look/reveal/hand/bottom instructions
   still happen — they do not depend on the creature.
2. **“Look at the top four”** — a private information event for the controller,
   not a public reveal. If the library has fewer than four cards, look at all of
   them. If the library is empty, nothing happens. The cards remain in the
   library (hidden) until the rest instruction moves them; this is not a draw
   and does not trigger “whenever you draw”.
3. **“You may reveal a creature card from among them and put it into your
   hand”** — optional, and at most one card. The controller chooses zero or one
   **creature card** among the looked-at cards. Revealing is public (the other
   seat must see the revealed card). If revealed, it moves from the library to
   the hand. Revealing is not casting and does not trigger cast triggers. A
   noncreature card can never be chosen; a creature card with an alternative
   face (e.g. a MDFC whose front is a creature) must be judged by its
   library-zone characteristics (front face).
4. **“Put the rest on the bottom of your library in any order”** — every
   looked-at card except the one put into hand is moved to the bottom of the
   library, and the controller chooses their relative order. This is a single
   ordered choice affecting future draws. If the controller revealed nothing,
   all four go to the bottom. The bottom order is a hidden-information choice;
   **H** needs a reorder prompt, **B** needs a deterministic order policy that
   is legal (any order is legal).
5. **“When you sacrifice this creature while casting a spell with emerge”** — a
   triggered ability on a sacrifice event. It triggers **only** when this
   specific creature is sacrificed as part of paying an **emerge** alternative
   cost, not when it is sacrificed for any other reason (Ashnod's Altar, Diabolic
   Intent, and so on) and not when it dies, is exiled, or is bounced. The trigger
   is put on the stack **after** the emerge spell has been cast (all costs paid,
   spell on the stack), so it resolves before the emerge creature resolves. If
   the emerge spell is countered, the token has already been created (the
   trigger resolves first). The trigger is controlled by the player who
   controlled Foul Emissary when it was sacrificed.
6. **Emerge (CR 702.118)** — an alternative cost printed on other cards:
   “You may cast this spell by paying [emerge cost] and sacrificing a creature
   rather than paying its mana cost.” The sacrificed creature's **mana value**
   reduces the emerge cost (generic portion; colored requirements are unaffected
   unless the reduction covers generic). Emerge is an alternative cost, not an
   additional cost; you may not sacrifice more than one creature; the sacrificed
   creature must be one you control. Emerge is normally a creature spell, so it
   is cast at sorcery timing. This card only provides the *trigger* on being
   sacrificed to emerge; the emerge spell itself belongs to the other card and
   must be implemented once, shared.
7. **Token creation** — create one 3/2 **colorless Eldrazi Horror creature
   token**. “Colorless” is a color characteristic (not just a missing color);
   the token has creature type Eldrazi and Horror. It is a token permanent that
   can be sacrificed, bounced, etc., and ceases to exist when it leaves the
   battlefield.
8. **Edge case — sacrifice replacement** — if the sacrifice is modified by a
   replacement effect (e.g. “if a creature you control would die, exile it
   instead”), the creature is still sacrificed for emerge; the trigger is about
   the sacrifice, not the destination. Conversely, a “can't be sacrificed”
   effect prevents paying the emerge cost, so no trigger.
9. **Edge case — simultaneous events** — if Foul Emissary is sacrificed while
   casting an emerge spell and something else triggers on the sacrifice, the
   controller orders their own triggers. Foul Emissary's trigger is not a
   leaves-the-battlefield trigger; it fires on the cost payment.
10. **Edge case — no emerge** — if no emerge card is implemented/available, the
    second ability is inert. Keep the trigger definition, but it must be wired
    to the emerge cost payment path, not to a generic `sacrifice` callback.

### Edge cases

- “Look at” is private, “reveal” is public: H shows the controller the top four,
  the opponent sees only the one card actually revealed.
- Fewer than four cards in library is legal; do not error.
- The four looked-at cards can include the card just put there by another
  effect; no shuffle and no re-randomisation happens.
- If a card is revealed and put into hand, it leaves the looked-at set; the
  remaining cards (up to three) are ordered on the bottom.
- A creature card that is also a land (e.g. a MDFC land/creature) is a creature
  card in the library only if its front face is a creature; otherwise no.
- The token enters under the controller of the trigger (the player who
  sacrificed Foul Emissary), so it can attack that turn only if it has haste —
  it has none, so it is summoning-sick.
- The token is created even if Foul Emissary's controller no longer controls
  anything else and even if the emerge spell targets/affects Foul Emissary's
  graveyard.

### Shared primitives needed

- **[partial]** enters-the-battlefield trigger event (only card-specific
  implementations such as The Great Henge exist).
- **[new]** look-at-top-N of library with private information, then a
  reveal-one-of-type choice, move to hand, and ordered put-rest-on-bottom.
- **[new]** “reveal a card of subtype/type X from a hidden set” choice used by
  both seats.
- **[new]** library top/bottom ordered move primitive (ScryModal only handles
  scry selections).
- **[new]** emerge alternative cost: sacrifice-a-creature cost, mana-value
  reduction, and a “sacrificed while casting an emerge spell” event.
- **[new]** mana-value function for cards in all zones (front face / split-card
  rules).
- **[new]** create-token effect carrying power, toughness, color and subtypes
  (the existing `create_token` node has only a name/count/isTreasure).
- **[new]** trigger bus for sacrifice-as-a-cost, distinct from dies.
- **[new]** bot policy for the look/reveal/bottom-order choices.

---

## 582. Witch Enchanter // Witch-Blessed Meadow

- **scryfall_id:** `62061e7c-cf19-4f03-b8fa-2bdba62d6b0b`
- **Mana cost / CMC:** `{3}{W}` / 4 (front face; the back face is a land with no
  mana cost)
- **Type line:** Creature — Human Warlock // Land
- **Power/toughness:** 2/2 (front face; back face is a land)
- **Oracle text:**

> When this creature enters, destroy target artifact or enchantment an opponent controls.
> —
> As this land enters, you may pay 3 life. If you don't, it enters tapped.
> {T}: Add {W}.

### Abilities, triggers, statics and choices

1. **Modal double-faced card (CR 711)** — the card has two faces. When the
   player plays it, they choose which face to use. The **front** is a creature
   spell with cost `{3}{W}`; it is cast normally (sorcery timing, on the stack,
   can be countered). The **back** is a land with no mana cost; it is **played
   as a land drop**, not cast, so it cannot be countered, uses the once-per-turn
   land play, and has no mana cost on the stack. The two faces are not cast or
   played simultaneously and are not a split card; only one face is used.
2. **Front-face ETB trigger** — “When this creature enters, destroy target
   artifact or enchantment an opponent controls.” It is a mandatory targeted
   trigger: if there is at least one legal target, the controller must choose
   one (not “may”). If there are no legal targets, the ability is simply
   removed from the stack; the creature still enters. The target must be an
   **artifact or enchantment** (either type; artifact creatures and enchantment
   creatures qualify) **controlled by an opponent** (controller filter, checked
   both at target selection and at resolution). If the target becomes illegal
   (leaves, changes controller to you, stops being an artifact/enchantment,
   gains protection/shroud/hexproof from you), the ability does nothing.
3. **Destroy semantics** — destroy is not exile and not sacrifice;
   indestructible and regeneration shields apply, and a destroyed token ceases
   to exist. If the target is a permanent with “when this dies” triggers, those
   trigger.
4. **Back-face replacement — “As this land enters, you may pay 3 life. If you
   don't, it enters tapped.”** This is a **replacement effect** that modifies
   how the land enters, not a triggered ability. The choice is made as the land
   enters and cannot be responded to. Paying 3 life is optional; if paid, the
   land enters untapped; if not, it enters tapped. A player may pay life only
   if their life total is at least 3 (you cannot pay life you don't have); at
   0–2 life the only legal choice is to let it enter tapped.
5. **Back-face mana ability** — `{T}: Add {W}`. A mana ability: it does not use
   the stack and cannot be responded to. It taps the land as a cost and adds
   one white mana to the controller's pool.
6. **Choice surface (H/B)** — H must be asked which face to play and, for the
   back face, whether to pay 3 life. B must make the same choice through the
   same resolver with a deterministic policy (e.g. pay life if life ≥ some
   threshold and the untapped mana is needed; otherwise enter tapped). The
   choice is per-entry, not sticky.
7. **Edge case — enters from elsewhere** — if an effect puts the back face onto
   the battlefield (Rampant Growth, flicker), the “as enters” replacement still
   applies and the choice is still made. If the front face is put onto the
   battlefield by an effect, the ETB trigger happens and the back-face
   replacement is irrelevant.
8. **Edge case — copy/face identity** — a copy effect copying the card copies
   the chosen face (if the copy is of a permanent, only the face that is on the
   battlefield). A token copy of the front is a creature; a token copy of the
   back is a land.
9. **Edge case — no legal target** — the front's ETB is removed from the stack
   if no opponent controls an artifact/enchantment; it does not fizzle, and the
   creature is unaffected.
10. **Edge case — opponent controls the only target but it has hexproof** —
    hexproof from the trigger's controller makes it an illegal target; the
    ability is removed. Shroud (any player) also makes it illegal.
11. **Edge case — land drop timing** — the back face can be played only when
    the player could play a land (their main phase, empty stack, land drop
    unused). It is not a spell and cannot be cast at instant speed.

### Edge cases

- The catalog row stores the combined type line and the `—`-separated Oracle
  text; the engine must split faces by the `//` in `type_line` and the `—` line
  in `oracle_text`, and must not treat the whole text as one ability.
- `mana_cost` in the catalog is only the front face (`{3}{W}`); the back face
  has no cost. Do not try to cast the back.
- Paying 3 life can put the player to 0 or below only if the payment is legal;
  life payment itself does not cause a loss, but state-based actions afterwards
  do (a player at 0 or less loses). The choice must not be offered if life < 3.
- If the land enters tapped for another reason, the replacement's “enters
  tapped” is redundant; if another effect says “enters untapped”, replacement
  effects are applied in the appropriate order and the controller chooses.
- Destroying an artifact/enchantment that is also a creature removes it from
  combat, stops it being a blocker, etc.
- MDFC front-face ETB triggers even if the card was cast as the front and the
  back is never used.

### Shared primitives needed

- **[new]** modal double-faced card model: two faces, choose-face-on-play, land
  back face played as a land drop, per-face type line / Oracle text / cost.
- **[new]** face-aware text split for `//` and `—`.
- **[new]** “as this permanent enters, you may pay N life; otherwise it enters
  tapped” replacement effect (generalises the shockland-specific
  `entersTappedInfo`).
- **[new]** life-payment legality (cannot pay more life than the total).
- **[new]** targeted ETB trigger with an opponent-controller + artifact/
  enchantment type filter, and a resolution legality re-check.
- **[partial]** destroy effect (exists but only as a coarse
  `destroy_or_exile_target` node with no controller/type filter).
- **[partial]** `{T}: Add {W}` mana ability (fixed-mana module has per-card
  sources, not a general land mana ability).
- **[new]** face-choice and pay-life choice shared by H and B.

---

## 583. Curzon Dax, Bound by Blood

- **scryfall_id:** `cb369f4f-e20a-479d-8e35-8466b05375f7`
- **Mana cost / CMC:** `{2}{R}{W}` / 4
- **Type line:** Legendary Creature — Trill Warrior
- **Power/toughness:** 4/3
- **Oracle text:**

> Whenever another Klingon or Warrior you control dies, Curzon Dax deals 1 damage to each opponent.
> When Curzon Dax dies, you may put a creature card with mana value 3 or less from your hand onto the battlefield.

### Abilities, triggers, statics and choices

1. **First trigger — “Whenever another Klingon or Warrior you control dies”** —
   a dies trigger. It triggers per death event of a creature that, immediately
   before dying, was controlled by Curzon's controller and had **either** the
   Klingon **or** the Warrior creature subtype. “Another” excludes Curzon Dax
   itself. A creature that is both Klingon and Warrior triggers the ability only
   **once** (the condition is a union, not two separate triggers). The trigger
   uses the game state immediately before the death (last-known information) to
   decide control and subtypes.
2. **“Curzon Dax deals 1 damage to each opponent”** — on resolution, deal 1
   damage to **each opponent** (in a two-player game, the single opponent; in
   multiplayer, every opponent, not yourself and not teammates). This is a
   source-based damage effect; if Curzon Dax has left the battlefield by
   resolution, the ability still resolves and still deals the damage (the source
   is last-known information, and damage does not require the source to be on
   the battlefield). Damage to a player is life loss and can be prevented or
   replaced by damage-prevention effects; it is not “loss of life”.
3. **Simultaneous deaths** — if Curzon Dax and another qualifying creature die
   at the same time (e.g. a board wipe), the “another … dies” trigger still
   triggers for that other creature because Curzon was on the battlefield
   immediately before the event. Curzon's own dies trigger also triggers. The
   controller orders their own triggers. Conversely, if Curzon is not on the
   battlefield when the other creature dies, no trigger.
4. **Second trigger — “When Curzon Dax dies”** — a dies trigger (put into a
   graveyard from the battlefield). “You may” is optional. On resolution, the
   controller may choose **one** creature card with mana value **3 or less**
   from their hand and put it onto the battlefield under their control. This is
   not a target and is chosen on resolution; if no legal card exists, nothing
   happens and no choice is offered. The card is not cast, so no cast triggers
   and no mana is paid; it still enters, so ETB triggers and “enters tapped”/
   “as enters” replacements apply.
5. **Mana value filter** — “mana value 3 or less” is evaluated for the card in
   the hand. For a modal double-faced card in hand, use the front face's mana
   value (the face that would be played). For a split card not on the stack,
   the mana value is the sum of its halves' mana values; a card with `{X}` has
   X = 0 everywhere except while on the stack. This matters for whether the
   card is legal to put.
6. **Legend rule / state-based actions** — the put creature enters under the
   controller's control; if it is legendary and the controller already controls
   a legendary permanent with the same name, the legend rule applies and the
   controller chooses which to keep. Auras/Equipment attached to the old one
   behave per state-based actions.
7. **Commander edge** — if Curzon Dax is a commander and dies, the dies trigger
   still triggers; after it goes to the graveyard, its owner may move it to the
   command zone as a state-based action (the modern commander rule puts it into
   the graveyard first, so “dies” triggers fire). The trigger's “you” is the
   player who controlled Curzon when it died.
8. **Control-change edge** — if Curzon's controller changes, the first ability's
   “you control” and the second ability's “your hand” refer to the controller
   of the ability at the relevant time (the controller of the source when it
   triggered). The dies trigger is controlled by the player who controlled
   Curzon immediately before it died.
9. **Token/face-down edge** — a face-down creature has no subtypes (it is a 2/2
   colorless creature with no name and no types), so it is not a Klingon or
   Warrior. A token copy of a Klingon/Warrior has those subtypes.
10. **Multiplayer edge** — “each opponent” is simultaneous damage to each
    opponent; if an opponent has protection from red or from creatures, the
    damage is still dealt? Protection prevents damage from a source with the
    stated quality; Curzon is red, so protection from red prevents it. Damage
    prevention/replacement applies per opponent.

### Edge cases

- “Another Klingon or Warrior you control dies” is a single trigger even if the
  creature has both subtypes; do not double-fire.
- A creature that leaves the battlefield without dying (exile, bounce, blink)
  does not trigger.
- A creature that dies while not controlled by Curzon's controller (stolen then
  sacrificed under another player) does not satisfy “you control”.
- Curzon dying does not trigger its own first ability (“another”).
- The dies trigger resolves even if Curzon left the battlefield; the damage
  still happens.
- The “put onto the battlefield” is optional; declining is legal even with a
  legal card in hand.
- The put card's mana value is not its cost paid; no mana is spent.
- If the put card is an Aura, it enters unattached unless it can enchant
  something (it is a creature card here, so normally not an Aura; but a
  creature card that is also an Aura is possible and needs the Aura entry
  rules).
- “Klingon” is an external creature type not present in classic Magic; the
  matcher must use the card's actual subtype list, not a hard-coded classic
  list.

### Shared primitives needed

- **[new]** general dies-trigger event with last-known-information
  (controller + subtypes at the moment before death).
- **[new]** subtype matching (Klingon, Warrior) on the front face, including
  tokens and copies, union semantics.
- **[new]** “deal N damage to each opponent” effect (existing `damage` node is
  single-target and does not model each-opponent).
- **[new]** damage-source identity and protection/damage-prevention interaction.
- **[new]** optional “put a card from hand onto the battlefield” with a
  mana-value ≤ N filter and no cast.
- **[new]** hand-zone mana value (front-face / split-card rules).
- **[partial]** ETB pipeline for the put creature (only The Great Henge/Foul
  Emissary-style card-specific code exists).
- **[new]** legend-rule state-based action.
- **[new]** commander zone-redirect state-based action after a dies trigger.
- **[new]** H prompt and B policy for “may put a creature card from hand”.

---

## 584. Decoy Ploy

- **scryfall_id:** `d8719b74-48ef-4f68-b59a-949edd644ddc`
- **Mana cost / CMC:** `{1}{B}` / 2
- **Type line:** Instant
- **Oracle text:**

> Choose one or both —
> • Return target Villain card from your graveyard to your hand.
> • Return target Hero card from your graveyard to your hand.

### Abilities, triggers, statics and choices

1. **Modal spell — “Choose one or both”** — this is a modal spell with two
   modes and a **minimum of one, maximum of two** modes chosen. The mode choice
   is made as part of casting, before targets are chosen. A mode may be chosen
   only if it has at least one legal target; if a mode has no legal target, it
   cannot be chosen. Choosing both modes is legal even though each mode targets
   a card in the same graveyard.
2. **Mode 1 — “Return target Villain card from your graveyard to your hand.”**
   Target is a **card** (not a permanent) in **your graveyard** with the
   **Villain** subtype. On resolution, that card moves from the graveyard to
   your hand. If the card left the graveyard before resolution (exiled, moved to
   hand by another effect), the target is illegal; if it is the only target, the
   spell does nothing; if another mode still has a legal target, the spell
   resolves and does as much as possible.
3. **Mode 2 — “Return target Hero card from your graveyard to your hand.”**
   Same as mode 1 with the **Hero** subtype. Villain and Hero are subtypes
   introduced by the Marvel Super Heroes set; the matcher must read the card's
   actual subtype list rather than a classic creature-type list.
4. **Same card for both modes** — a card could theoretically have both the
   Villain and Hero subtypes (e.g. via a text-changing effect or a card printed
   with both). If both modes target the same card, the first resolution moves
   it to hand, making the second target illegal; the second mode does nothing.
   The modes resolve in the order printed (the spell's controller chooses the
   order only if the spell says so; here the printed order applies).
5. **Targeting legality** — the spell targets cards in a graveyard, so
   hexproof/shroud/ward on a permanent are irrelevant; what matters is that the
   card is still in the graveyard and still has the required subtype at
   resolution. Protection does not stop a card in a graveyard from being
   targeted? Protection is a characteristic of permanents/players; a card in a
   graveyard has no protection ability (unless it is a card with protection
   while in the graveyard — static abilities function only on the battlefield
   unless stated). So only zone + subtype matter.
6. **Fizzle gate** — if **all** targets are illegal at resolution, the spell
   does not resolve at all (no instruction resolves). If at least one target
   remains legal, the spell resolves and each still-legal mode does its thing.
   If one mode was not chosen, it is not a target and cannot cause a fizzle.
7. **Choice surface (H/B)** — H must select modes and a target for each chosen
   mode; the UI must forbid selecting a mode with no legal target and must
   allow one or both. B must pick a legal mode set deterministically (e.g.
   prefer the mode that returns the highest-value card; if both are legal and
   the spell can return two, return both) through the same resolver.
8. **Timing** — Instant, so it can be cast at instant speed whenever the
   controller has priority, including in response to something. It is not a
   trigger and has no “intervening if”.
9. **Edge case — empty graveyard** — if neither graveyard contains a Villain or
   Hero card you own, the spell cannot be cast (no legal mode).
10. **Edge case — card type vs subtype** — “Villain card” / “Hero card” means a
    card with that subtype, not a card whose name contains the word. A creature
    with the Villain subtype qualifies regardless of its other types.

### Edge cases

- Both modes can target the same physical card only if it has both subtypes;
  otherwise they are distinct cards.
- The spell does not target the opponent's graveyard; only “your graveyard”.
- “Return … to your hand” does not cast the card; no cast triggers, no mana.
- If a mode's target is a card that is also a split/MDFC card, it returns the
  whole card to hand.
- If a card is returned to hand and then discarded, it is a new object in the
  graveyard for later effects.
- The spell's controller (the caster) is the one whose graveyard is used;
  control-changing effects on the caster do not change “your”.

### Shared primitives needed

- **[new]** modal spell model: “choose one or both” with min 1 / max 2 modes,
  mode choice before targets, per-mode target legality, and per-mode resolution.
- **[new]** target a **card in a graveyard** (the existing targeting model only
  handles permanents on the battlefield).
- **[new]** subtype matcher for Villain/Hero on cards in the graveyard.
- **[new]** return-card-from-graveyard-to-hand effect (existing bounce is
  battlefield→hand; `parseCardEffects` has no graveyard return).
- **[new]** partial-resolution semantics for modal spells (resolve legal modes,
  fizzle only if all targets are illegal).
- **[new]** H mode/target UI and B deterministic mode/target policy sharing the
  same resolver.

---

## 585. Bog Rats

- **scryfall_id:** `0da038c4-73ff-4d82-8440-9bca2f051fd5`
- **Mana cost / CMC:** `{B}` / 1
- **Type line:** Creature — Rat
- **Power/toughness:** 1/1
- **Oracle text:**

> This creature can't be blocked by Walls.

### Abilities, triggers, statics and choices

1. **Static blocking restriction** — “This creature can't be blocked by Walls.”
   A continuous static ability that applies during the **declare blockers step**:
   a creature with the **Wall** subtype cannot be declared as a blocker for Bog
   Rats. It is a restriction on the blocking player, not a keyword and not
   protection: it does not prevent damage, does not stop targeting, and does
   not stop non-Wall creatures from blocking.
2. **Wall subtype** — “Wall” is a creature subtype. A creature with changeling
   (all creature types) is a Wall, so it cannot block. A token that is a Wall
   cannot block. A face-down creature has no subtypes, so it is not a Wall and
   can block (subject to other rules). A creature that gains/loses the Wall
   subtype through a continuous effect is evaluated with the current subtypes
   at the moment blockers are declared.
3. **Interaction with “can block any number of creatures”** — a Wall with such an
   ability still cannot block Bog Rats; the restriction applies per attacker.
4. **Interaction with “must be blocked if able”** — if Bog Rats has “must be
   blocked if able” (not printed here) and only Walls are available, the
   requirement cannot be satisfied and nothing is forced.
5. **No choice surface** — there is no player choice; the rule is enforced by
   the blocking legality check for both seats. **H** cannot drag a Wall onto
   Bog Rats; **B** must exclude Walls from the candidate blocker set.
6. **Edge case — multiple attackers / one Wall** — a Wall cannot be assigned to
   Bog Rats even if it is the only untapped creature; Bog Rats is simply
   unblocked.
7. **Edge case — Bog Rats stops being a creature** — the restriction is on the
   permanent and applies only while it is a creature attacking; if it is not a
   creature it cannot attack anyway.
8. **Edge case — “can block as though it had flying” style effects** — do not
   override this restriction; only an effect that explicitly removes the
   ability or makes the creature able to block “as though” it had no
   restrictions could, and none is printed here.
9. **Combat model** — today the engine has no blocker-legality layer at all;
   `botEngine` treats any untapped creature as a legal blocker. This card needs
   the restriction to be enforced identically for both seats.

### Edge cases

- Wall is a subtype, not a card name: “Wall of Stone”, “Wall of Swords”, and any
  changeling are Walls; “Shield Wall” is not a Wall unless its subtype says so.
- A Wall that is also another creature type is still a Wall.
- If the defending player controls no non-Wall creatures, Bog Rats cannot be
  blocked at all (unless a non-Wall creature with an effect allows it).
- The restriction is not “can't be blocked by Walls and creatures with
  defender”; only Walls.
- The ability is static and does not use the stack; no trigger, no priority.

### Shared primitives needed

- **[new]** blocking-legality model: a declared block is legal only if no
  restriction on the attacker forbids that blocker.
- **[new]** general creature-subtype matcher (Wall) used by both seats.
- **[new]** attacker-side static evasion/restriction list (menace, landwalk,
  “can't be blocked by X”, “can't be blocked this turn” all share this layer).
- **[new]** bot blocker filtering that consults the same restriction layer
  instead of “any untapped creature”.

---

## 586. Beamtown Beatstick

- **scryfall_id:** `2443cb94-b27e-4a96-93cb-ac7880149bcc`
- **Mana cost / CMC:** `{R}` / 1
- **Type line:** Artifact — Equipment
- **Oracle text:**

> Equipped creature gets +1/+0 and has menace. (It can't be blocked except by two or more creatures.)
> Whenever equipped creature deals combat damage to a player or battle, create a Treasure token.
> Equip {2} ({2}: Attach to target creature you control. Equip only as a sorcery.)

### Abilities, triggers, statics and choices

1. **Equipment entry** — the artifact enters the battlefield **unattached**. It
   is not a creature and does not attack or block. It can be destroyed; when it
   leaves the battlefield, any grant it provided ends and the equipped creature
   is no longer equipped.
2. **Equip {2}** — an activated ability of the Equipment: “{2}: Attach to target
   creature you control. Equip only as a sorcery.” Cost is `{2}` generic;
   timing is sorcery speed (controller's main phase, empty stack, controller
   has priority). The target must be a creature **you control**; it can be the
   same creature it is already attached to (legal, no effect). On resolution,
   the Equipment attaches to that creature and detaches from any previous
   creature. The Equipment does not tap to equip. If the target becomes illegal
   (leaves, changes controller), the ability does nothing.
3. **Static grant — +1/+0** — while attached, the equipped creature gets +1
   power and +0 toughness. This is a continuous effect in the power/toughness
   layer; it is not a counter and does not persist if the Equipment detaches.
   Multiple Equipment each add separately. If the creature's base toughness is
   reduced to 0 or less by other effects, state-based actions apply as normal.
4. **Static grant — menace** — the equipped creature has menace: it **can't be
   blocked except by two or more creatures**. This is a blocking restriction on
   the defending player: a single blocker is illegal; the blocking player must
   assign at least two creatures to it if they want to block. If only one
   creature is available, it cannot block. Menace is not “can't be blocked”;
   two or more creatures can block normally and damage is assigned as usual
   (including trample/assignment order if relevant).
5. **Combat-damage trigger** — “Whenever equipped creature deals combat damage
   to a player or battle, create a Treasure token.” It is a triggered ability of
   the **Equipment** (the source is the Equipment, not the creature), controlled
   by the Equipment's controller. It triggers only for **combat** damage (not
   noncombat damage, not loss of life) dealt to a **player or battle**; combat
   damage to a **planeswalker** does **not** trigger it. If the equipped
   creature deals combat damage to multiple players/battles simultaneously
   (rare, via an effect), the ability triggers once for each such recipient.
   The trigger goes on the stack after combat damage and can be responded to.
6. **Treasure token** — create one colorless Treasure artifact token with
   “{T}, Sacrifice this token: Add one mana of any color.” The token is created
   under the controller of the trigger (the Equipment's controller), is an
   artifact (not a creature), is not summoning-sick, and can be sacrificed for
   mana at instant speed as a mana ability.
7. **“Equipped creature” identity** — the grant and the trigger follow the
   current equipped creature. If the Equipment moves to a new creature, the old
   creature loses +1/+0 and menace and the new one gains them. If the equipped
   creature leaves the battlefield, the Equipment becomes unattached and stops
   granting; the combat-damage trigger still resolves if the damage was already
   dealt (the trigger is on the stack).
8. **Multiple equip / control edge** — an Equipment can be attached to a
   creature controlled by another player only via effects that move it there;
   the trigger is still controlled by the Equipment's controller, and the
   Treasure is created for that player. The +1/+0 and menace apply to the
   creature regardless of who controls it.
9. **Protection edge** — if the equipped creature gains protection from
   artifacts, the Equipment becomes unattached as a state-based action (a
   permanent can't be attached to a permanent with protection from it). The
   grant ends and the trigger can no longer fire while unattached.
10. **Timing edge** — because the combat-damage trigger is a normal triggered
    ability, it can be countered (e.g. by a “counter target triggered ability”
    effect) and it uses the stack; the Treasure is not created until it
    resolves. If the Equipment leaves the battlefield before the trigger
    resolves, the trigger still resolves and still creates the Treasure (the
    source's last-known existence is enough; only the source's characteristics
    matter for what it does).
11. **Choice surface (H/B)** — equipping is an H action (choose target creature
    you control, pay {2}); B must evaluate equip value and use the same
    `equipment.ts` resolver. The combat-damage trigger is automatic for both
    seats; no choice except target selection for the Treasure (none).

### Edge cases

- The trigger does **not** fire on combat damage to a planeswalker, only to a
  player or battle. The current engine has no battle card type; battles must
  still be represented or the condition must at least not misfire on
  planeswalkers.
- Menace requires **two or more** blockers; two is enough, and the blockers may
  be any creatures (including Walls).
- If the equipped creature is blocked by two creatures but one is removed before
  damage, the remaining blocker still blocks (the block was legal when declared;
  the creature remains blocked).
- If the Equipment is attached to a creature with trample, excess damage is
  assigned as normal.
- The Treasure token is an artifact, so it can be destroyed/sacrificed and does
  not die (it is not a creature).
- Equip is sorcery-speed only; the Treasure's mana ability is instant-speed.
- The Equipment's own mana cost `{R}` is paid when cast; the equip cost is
  separate.
- Two Beamtown Beatsticks on the same creature grant +2/+0 and menace twice
  (redundant keyword) and each triggers separately on combat damage, creating
  two Treasures.

### Shared primitives needed

- **[partial]** Equipment attach/detach, equip cost parsing, equip timing and
  “creature you control” targeting (`equipment.ts` exists).
- **[new]** +1/+0 (and general +X/+Y) static grant from an attached Equipment
  (`GrantedKeywords` only has haste/shroud/hexproof).
- **[new]** menace grant and menace blocking legality (two-or-more blockers).
- **[new]** combat-damage-to-player-or-battle trigger event, with the Equipment
  as the source and per-recipient triggering.
- **[partial]** Treasure token creation (`parseCardEffects` recognizes Treasure,
  but the trigger needs a structured create-token effect with the mana ability).
- **[new]** “attached permanent” state on the shared table model and a
  detachment rule for protection/leaves-play.
- **[new]** H equip prompt and B equip policy using the same resolver.

---

## 587. Merrow Harbinger

- **scryfall_id:** `b47af11c-1090-4f0a-8eea-64a3b639e535`
- **Mana cost / CMC:** `{3}{U}` / 4
- **Type line:** Creature — Merfolk Wizard
- **Power/toughness:** 2/3
- **Oracle text:**

> Islandwalk (This creature can't be blocked as long as defending player controls an Island.)
> When this creature enters, you may search your library for a Merfolk card, reveal it, then shuffle and put that card on top.

### Abilities, triggers, statics and choices

1. **Static — islandwalk** — a landwalk keyword ability: “This creature can't
   be blocked as long as defending player controls an Island.” It applies
   during the declare blockers step for the player (or planeswalker/battle
   controller) the creature is attacking. The condition is evaluated at the time
   blockers are declared: if the defending player controls **any land with the
   Island subtype** (e.g. Island, Snow-Covered Island, Tropical Island, Breeding
   Pool — “Land — Forest Island”), Merrow Harbinger can't be blocked. A land
   that merely produces blue mana but has no Island subtype (e.g. Watery Grave)
   does **not** satisfy it. If the defending player loses the Island after
   blockers are declared, the block already happened and stands; if they gain
   one before blockers, the creature becomes unblockable.
2. **Island subtype, not card name** — “Island” means the land subtype. A
   non-Island land named “Island” is impossible; a land with the subtype is what
   matters. A face-down land? Lands are not face-down. A copy of an Island has
   the subtype.
3. **ETB trigger — “you may search your library for a Merfolk card”** — a
   triggered ability that goes on the stack, targets nothing, and can be
   responded to. “You may” makes the entire search optional: the controller may
   decline, in which case no search and no shuffle happen. If they choose to
   search, they may still **fail to find** even if a Merfolk card exists (the
   search is optional, and a player may always fail to find in a hidden zone);
   the library is then shuffled.
4. **“reveal it, then shuffle and put that card on top”** — the found card is
   revealed to all players, then the library is shuffled, then that card is put
   on top of the library (so it is the next card drawn, absent other effects).
   The card goes on **top**, not into hand and not onto the battlefield. The
   reveal is public; both seats must see it. If the controller fails to find (or
   declines), no card is revealed and no card is put on top; if they searched,
   the library is still shuffled.
5. **“Merfolk card”** — any card with the Merfolk subtype, regardless of card
   type (normally a creature, but a Kindred/tribal or other card with the
   subtype also qualifies). The matcher must use the card's subtype list, and
   for MDFC/split cards in the library use the front face's characteristics.
6. **Shuffle semantics** — the shuffle happens after the search, regardless of
   whether a card was found, as long as the player chose to search. If the
   player declines the “may”, no shuffle. The card is put on top after the
   shuffle, so its position is deterministic; the rest of the library is
   randomised.
7. **Information** — the searched library is not revealed except the one card
   found; the shuffle is hidden. H needs a search UI (with a “fail to find”
   option and a “decline” option); B needs a deterministic policy (e.g. search
   for the best Merfolk, otherwise decline/fail) using the same resolver.
8. **Edge case — empty library** — searching an empty library finds nothing;
   the shuffle is a no-op; nothing is put on top.
9. **Edge case — trigger while Merrow Harbinger leaves** — the trigger is
   independent of the creature; if Merrow Harbinger dies/blinks before the
   trigger resolves, the search still happens.
10. **Edge case — Islandwalk with multiple defenders** — in a multiplayer
    attack, each attacking creature has its own defending player; islandwalk is
    evaluated per defender. In a two-player game it is the single opponent.
11. **Edge case — “defending player controls an Island” and lands that are also
    creatures** — an animated land with the Island subtype still counts; a
    creature with the Island subtype but not a land? The word “Island” in
    islandwalk refers to a land with the Island subtype; an “Island creature”
    that is not a land would not satisfy “controls an Island” if it isn't a
    land, but such cards are rare; verify with the exact type line.

### Edge cases

- Islandwalk does not make the creature unblockable by artifacts/effects; it is
  a conditional evasion ability.
- If the defending player controls an Island but it is tapped, islandwalk still
  applies; tapping does not matter.
- If the defending player controls an Island only after blockers are declared,
  the block stands.
- Searching is optional and failing to find is allowed; do not force a Merfolk.
- The fetched card is put on top **after** the shuffle; it is not shuffled in.
- The card is revealed, so the opponent knows the next draw.

### Shared primitives needed

- **[new]** landwalk keyword family (islandwalk, swampwalk, forestwalk,
  mountainwalk, plainswalk) and the “defending player controls a land with
  subtype X” check at declare blockers.
- **[new]** blocking-legality layer shared with menace / “can't be blocked by
  Walls” / “can't be blocked this turn”.
- **[new]** general creature/land subtype matcher (Island, Merfolk).
- **[new]** optional library search with fail-to-find, reveal, shuffle, and
  put-on-top (the existing `land-search.ts` searches for lands and puts onto the
  battlefield; it does not model “may”, fail-to-find, reveal, or put on top).
- **[new]** shuffle primitive (randomise the library order) that both seats use.
- **[partial]** ETB trigger bus (card-specific today).
- **[new]** H search/reveal/fail UI and B deterministic search policy.

---

## 588. Locked in the Cemetery

- **scryfall_id:** `c02063ff-5b25-47de-9359-de44dddfac89`
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Enchantment — Aura
- **Oracle text:**

> Enchant creature
> When this Aura enters, if there are five or more cards in your graveyard, tap enchanted creature.
> Enchanted creature doesn't untap during its controller's untap step.

### Abilities, triggers, statics and choices

1. **Aura cast and attach** — “Enchant creature” means the Aura spell targets a
   creature as it is cast. If the target is illegal on resolution (the creature
   left, is no longer a creature, or gained protection from blue/enchantments),
   the Aura spell is **countered by the game rules** and never enters. As it
   enters, it attaches to that creature. An Aura on the battlefield that is not
   attached to anything (e.g. the creature left) is put into its owner's
   graveyard as a state-based action.
2. **ETB trigger with an intervening “if”** — “When this Aura enters, if there
   are five or more cards in your graveyard, tap enchanted creature.” The
   “if … graveyard” is an **intervening-if** condition: it is checked when the
   trigger would trigger and again when it resolves. If the condition is false
   at trigger time, no trigger is put on the stack. If it is true at trigger
   time but false at resolution (cards left the graveyard), the ability is
   removed from the stack and does nothing. “Your graveyard” is the graveyard of
   the player who controls the Aura/ability (the caster), not the enchanted
   creature's controller.
3. **“Tap enchanted creature”** — on resolution, if the Aura is still attached
   to a creature, tap that creature. If the creature is already tapped, the
   instruction does nothing (it stays tapped). If the Aura has left the
   battlefield or is no longer attached (the creature left, the Aura was
   destroyed), there is no “enchanted creature” and no tap. The tap is not a
   choice; it happens automatically.
4. **Static — “Enchanted creature doesn't untap during its controller's untap
   step.”** A continuous effect that prevents the normal untap during the untap
   step of the **creature's controller** (not necessarily the Aura's
   controller). It does not prevent untapping by other effects (“untap target
   creature” still works) and does not prevent the creature from becoming
   untapped in other ways. If the Aura leaves the battlefield before the untap
   step, the effect ends and the creature untaps normally. If the creature
   changes controller, the new controller's untap step is the one affected.
5. **Control-change edge** — if the enchanted creature changes controller, the
   static ability continues to apply to its new controller's untap step. “Your
   graveyard” in the ETB trigger stays tied to the Aura's controller.
6. **Protection/hexproof edge** — if the creature has hexproof from the Aura's
   controller, the Aura spell cannot target it; if it has shroud, no one can. If
   the creature gains protection from blue or enchantments after the Aura is
   attached, the Aura becomes unattached as a state-based action (protection
   from a quality makes it impossible for the Aura to be attached), and the
   static effect ends.
7. **Aura controller vs creature controller** — the Aura can enchant an
   opponent's creature; the ETB uses the Aura controller's graveyard, and the
   static affects the creature's controller's untap step. Both seats need to
   resolve this split.
8. **Copy/token edge** — a token copy of the Aura is an Aura that attaches and
   has the same text; a token copy of the creature can be enchanted. If the
   enchanted creature is a token, tapping it is fine.
9. **State-based edge** — if the enchanted creature leaves the battlefield, the
   Aura goes to the graveyard; if the Aura leaves, the creature is unaffected
   beyond losing the static effect.
10. **Intervening-if timing detail** — the graveyard count is checked
    immediately before the trigger would be put on the stack and again at
    resolution. Cards put into the graveyard in response to the trigger (after
    it is on the stack) do not turn a false check true; the trigger was never
    created. Cards leaving the graveyard in response can remove a true trigger.

### Edge cases

- The ETB condition counts **all** cards in the graveyard, not just creatures.
- “Five or more” includes exactly five.
- If the Aura enters and the graveyard count is 4, no trigger at all; it does
  not wait for a later count.
- If the creature is already tapped, the tap does nothing; the Aura still
  prevents it from untapping.
- If the Aura enters unattached (illegal target), it is countered and never
  enters, so the ETB never triggers.
- If the creature is tapped by the ETB and then the Aura leaves, the creature
  is still tapped and will untap normally on its next untap step (the static is
  gone).
- The static does not stop “untap during each player's untap step” from other
  effects; only the normal untap step is prevented.
- If the creature is also affected by “doesn't untap during your next untap
  step”, both apply; the creature still doesn't untap.

### Shared primitives needed

- **[new]** Aura model: enchant-creature targeting, attach on entry, illegal-
  target countering, unattached-Aura state-based action, protection detachment.
- **[new]** intervening-if triggered ability (check at trigger and resolution).
- **[new]** graveyard count for a given player as a condition.
- **[new]** tap-enchanted-creature effect bound to the Aura's attachment.
- **[new]** “doesn't untap during its controller's untap step” continuous static
  effect, evaluated at the untap step with the creature's current controller
  (the untap model currently just untaps everything).
- **[new]** control-change handling for Aura static effects.
- **[new]** H prompt (none for the tap; it is automatic) and B parity through
  the same resolver.

---

## 589. Pompous Gadabout

- **scryfall_id:** `6d803b93-c1df-4a02-9dbb-d347c841d4d7`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Creature — Human Citizen
- **Power/toughness:** 4/2
- **Oracle text:**

> During your turn, this creature has hexproof.
> This creature can't be blocked by creatures that don't have a name.

### Abilities, triggers, statics and choices

1. **Static — conditional hexproof** — “During your turn, this creature has
   hexproof.” A continuous static ability. While it is the controller's turn,
   the creature has hexproof: it can't be the target of spells or abilities
   **your opponents control**. It can still be targeted by its controller. On
   any other player's turn it has no hexproof and can be targeted normally.
   “Your turn” is the turn of the creature's current controller; if control
   changes mid-turn, the condition is re-evaluated for the new controller.
2. **Hexproof does not stop non-targeting effects** — board wipes, edicts
   (“each player sacrifices a creature”), combat damage, and “destroy all”
   effects ignore hexproof. It only stops targeting by opponents.
3. **Static — nameless-blocker restriction** — “This creature can't be blocked
   by creatures that don't have a name.” A continuous blocking restriction
   evaluated at declare blockers. A creature **with no name** cannot block
   Pompous Gadabout. Nameless creatures include:
   - face-down creatures (morph, manifest, cloak) — face-down permanents have
     no name, no subtypes, no abilities;
   - tokens whose creating effect did not give them a name (a token's name is
     whatever the effect specifies; a token created without a name has no name);
   - a token copy of a named creature has that creature's name and **can**
     block.
4. **Named creatures** — almost all normal creatures and token copies have
   names and can block normally. The restriction is only about the absence of a
   name, not about the name's content.
5. **Interaction with other evasion** — the restriction is independent of
   menace/landwalk/etc.; a nameless creature that is otherwise able to block
   still cannot block this creature. “Can block as though it had [keyword]”
   effects do not grant a name.
6. **Choice surface** — none; the rules are enforced automatically. **H** cannot
   drag a nameless creature as a blocker; **B** must exclude nameless creatures
   from the blocker candidate set and must not target Pompous Gadabout with
   opponent-controlled spells/abilities on its controller's turn.
7. **Control-change edge** — if Pompous Gadabout changes controller, the
   hexproof condition follows the new controller's turn; the nameless-blocker
   restriction is independent of control.
8. **Face-down edge** — if Pompous Gadabout itself becomes face-down, it loses
   all abilities (face-down permanents have no abilities), so neither static
   applies. It would need to be turned face up to regain them.
9. **Copy edge** — a token copy of Pompous Gadabout has both abilities (copies
   copy the printed abilities) and the same conditional hexproof/blocking
   restriction.
10. **Targeting edge** — “hexproof” is from opponents only; the controller may
    still target it with their own spells/abilities (e.g. a pump spell). A
    spell that targets “each creature” is not a targeting spell for hexproof
    purposes? (It does not target, so hexproof is irrelevant.)

### Edge cases

- “During your turn” is evaluated continuously; a spell cast on the opponent's
  turn can target it.
- If it is the controller's turn and an opponent casts a spell that doesn't
  target, it resolves normally.
- Nameless creatures can still block other creatures; the restriction is
  specific to this attacker.
- A face-down creature has no name and cannot block; a manifested creature is
  face-down and nameless until turned face up.
- A token that is a copy of a named creature is named and can block.
- A token created as “a 1/1 colorless Spirit creature token” without a name is
  nameless under the token-name rule; verify the exact rule text used by the
  engine and keep the predicate consistent.
- If an effect gives a nameless creature a name, it can then block (there is no
  such effect printed here, but the predicate should be property-based).

### Shared primitives needed

- **[new]** conditional static abilities with turn-relative conditions
  (“during your turn”).
- **[new]** hexproof enforcement in the shared targeting legality check, with
  “opponents only” and controller identity (equipment.ts has a hexproof helper
  for equip only).
- **[new]** a “has a name” characteristic/predicate on permanents, including
  face-down (nameless) and tokens (named only if the creating effect named
  them).
- **[new]** blocking-legality restriction layer (shared with Bog Rats, menace,
  landwalk) with an arbitrary blocker predicate, used by both seats.
- **[partial]** general static-ability layer (today keywords are substring
  checks in `botEngine`).
- **[new]** B blocker filtering and H blocker-drop validation through the same
  predicate.

---

## 590. Frostpeak Yeti

- **scryfall_id:** `3f406ce3-dce1-42d3-b76c-8e8c4b2770cb`
- **Mana cost / CMC:** `{3}{U}` / 4
- **Type line:** Snow Creature — Yeti
- **Power/toughness:** 3/3
- **Oracle text:**

> {1}{S}: This creature can't be blocked this turn. ({S} can be paid with one mana from a snow source.)

### Abilities, triggers, statics and choices

1. **Snow supertype** — the creature is a **Snow Creature**. The snow supertype
   matters for effects that refer to snow permanents and for the `{S}` symbol,
   but otherwise has no inherent rules. It is not a subtype and does not affect
   combat.
2. **Activated ability — `{1}{S}`** — an activated ability of the creature.
   Cost: one generic mana plus one **snow mana** (`{S}`). `{S}` is not a color;
   it can be paid with **one mana from a snow source** — i.e. mana produced by a
   permanent with the snow supertype (a snow land, snow artifact, snow creature,
   etc.). A snow source's mana can be any color or colorless; what matters is
   that the source had the snow supertype when it produced the mana. The
   `{1}` can be paid by any mana, including snow mana. Mana from non-snow
   sources cannot pay `{S}`, even if it is otherwise the right color.
3. **Timing** — the ability has no timing restriction, so it can be activated
   any time the controller has priority (instant speed), including during
   combat. It does not tap the creature and has no `{T}` in the cost, so it can
   be activated multiple times in the same turn; additional activations are
   legal and redundant (the effect is already applied).
4. **Effect — “This creature can't be blocked this turn.”** A continuous effect
   with a duration of “this turn” (until end of turn / cleanup). It applies to
   the specific creature object. It does not target and does not use the stack
   at resolution beyond the ability resolving. If the creature leaves the
   battlefield and returns during the same turn, the new object does not have
   the effect (the effect was tied to the old object). If the creature changes
   controller, the effect stays with the object (it can't be blocked for the
   rest of the turn regardless of who controls it).
5. **Timing edge** — “can't be blocked this turn” must be applied **before**
   blockers are declared to matter. If the creature is already blocked (blockers
   have been declared), gaining “can't be blocked” later does not remove the
   existing block; the creature remains blocked. The ability can be activated in
   response to a spell/ability during combat, but not after the declare
   blockers step to undo a block.
6. **Snow-mana tracking** — the mana pool must distinguish a unit's source
   snow-ness (or, equivalently, mark a unit as “snow”). Paying `{S}` consumes
   one snow unit; paying `{1}` may consume any unit (prefer non-snow first only
   if the engine chooses an order, but the choice must be legal). If the pool
   has snow mana of the wrong color, it can still pay `{S}` because `{S}` asks
   for “one mana from a snow source”, not a color. If the pool has non-snow
   colored mana only, `{S}` is unpayable.
7. **Activation legality (H/B)** — only the controller may activate it (no
   effect allows others). H needs an activation button with the `{1}{S}` cost
   and a clear “snow source” indicator; B must evaluate whether to activate
   (e.g. before attacking into potential blockers) through the same resolver.
8. **Edge case — no snow sources** — if the controller has no snow permanent
   that can produce mana, `{S}` is unpayable and the ability cannot be
   activated, even if `{1}` is available.
9. **Edge case — snow source that produces no mana** — a snow permanent with no
   mana ability cannot pay `{S}`.
10. **Edge case — copy** — a copy of Frostpeak Yeti is also a Snow Creature and
    has the ability; the copy's `{S}` works the same. A non-snow copy? Copies
    copy the supertype, so it is snow.
11. **Edge case — effect expiry** — the effect lasts until end of turn even if
    the Yeti is tapped, is dealt damage, or loses the ability after activation
    (the effect is already created; losing the ability does not remove an
    already-applied continuous effect). If the Yeti leaves and returns, the new
    object has no effect.

### Edge cases

- `{S}` is payable with a snow source's mana of any color; do not treat it as
  green or as colorless-only.
- `{S}` is not `{C}`; a non-snow colorless source cannot pay it.
- The ability does not tap the creature and can be used more than once; do not
  mark it once-per-turn.
- Activating after blockers are declared does not unblock the creature.
- The effect is not a keyword ability; it is a continuous “can't be blocked”
  restriction, but for enforcement it should share the blocking-restriction
  layer with menace/landwalk.
- If the creature is also blocked by an effect that says “blocks as though it
  had [keyword]”, the “can't be blocked” restriction still applies; only an
  effect that explicitly allows blocking “as though it had no abilities” could
  override, and none is printed here.
- Snow mana produced by a snow permanent that has since left the battlefield:
  the mana unit's snow property is fixed at production time; the source no
  longer being on the battlefield does not matter.

### Shared primitives needed

- **[new]** `{S}` snow mana symbol: parse, and track per-mana-unit “source was
  snow” (the pool currently has only six colors/colorless).
- **[new]** snow supertype on permanents and snow-source mana production.
- **[new]** snow-mana payment legality in `canPayMana`/`spendMana`.
- **[new]** instant-speed activated ability with a generic + restricted mana
  cost and no tap cost (the existing activated abilities are card-specific:
  fixed-mana, land-search, equipment).
- **[new]** “can't be blocked this turn” continuous evasion effect with
  end-of-turn expiry and object identity (shared restriction layer with Bog
  Rats/Merrow Harbinger/menace).
- **[new]** blocking-legality enforcement used by both seats, including the
  “already blocked” timing.
- **[new]** H activation prompt and B activation policy sharing the same
  resolver.

---

## Cross-cutting shared primitives for this slice

These are the general primitives this slice needs beyond the per-card notes
above. They should be built once and reused by both seats; a per-card
approximation for one seat is not 100% support.

### Event and trigger bus

1. General triggered-ability bus with event types: enters-the-battlefield,
   dies, leaves-the-battlefield, sacrifice-as-a-cost, combat-damage,
   “whenever you sacrifice”, and an intervening-if check at trigger and at
   resolution.
2. Last-known-information capture for dies/sacrifice triggers: controller and
   subtypes at the moment before the event (Curzon Dax, Foul Emissary).
3. Trigger ordering by the affected player when multiple triggers fire
   simultaneously.

### Zones and cards

4. A real library model: top/bottom, ordered moves, look-at-top-N (private),
   reveal (public), shuffle, search with fail-to-find, put-on-top, and “put the
   rest on the bottom in any order”.
5. Graveyard as a zone of **cards** (not permanents): target a card in a
   graveyard, return a card to hand, count cards for intervening-if conditions.
6. Hand-to-battlefield “put” without casting, with a mana-value filter and ETB/
   replacement application.
7. Mana value in every zone, with MDFC front-face and split-card rules.
8. Modal double-faced cards: two faces, choose-face-on-play, land back face
   played as a land drop, per-face type line / Oracle text / cost.

### Mana and costs

9. Snow mana `{S}` and per-mana-unit snow-source tracking; snow supertype.
10. Alternative costs (emerge) with a sacrifice cost and mana-value reduction,
    plus the “sacrificed while casting an emerge spell” event.
11. Mana-value filter for costs and effects.
12. Life payment legality (cannot pay more life than the life total).

### Continuous effects and layers

13. A continuous-effect list with durations (until end of turn, while
    attached), object identity, and expiry at cleanup.
14. Static ability grants of keywords and stats: +X/+Y, menace, hexproof
    (conditional, opponents-only), “can't be blocked”, “doesn't untap”.
15. Conditional static abilities (“during your turn”, “as long as …”).
16. Attachment state on permanents with detach rules (leaves play, protection,
    Aura illegal target) and Equipment stat/keyword grants.
17. Aura model: enchant-creature targeting, attach on entry, illegal-target
    countering, unattached-Aura state-based action, protection detachment.
18. Legend-rule and commander zone-redirect state-based actions.

### Combat

19. Blocking-legality layer: attacker restrictions (menace, landwalk, “can't be
    blocked by Walls”, “can't be blocked by nameless creatures”, “can't be
    blocked this turn”) evaluated at declare blockers, used by H and B.
20. General subtype/type matcher (Wall, Island, Merfolk, Villain, Hero, Klingon,
    Warrior, Eldrazi, Horror) with MDFC front-face handling.
21. Combat-damage event with recipient kind (player / battle / planeswalker /
    creature), source identity, and per-recipient triggers.
22. A “has a name” predicate (face-down nameless, tokens named only if the
    effect named them).

### Targeting and resolution

23. Target legality at cast and resolution: hexproof/shroud/protection/ward,
    controller filters, type filters, graveyard-card targets, “opponent
    controls” filters.
24. Modal spells: “choose one or both”, min/max modes, mode choice before
    targets, per-mode targets and partial resolution, fizzle only if all
    targets are illegal.
25. Optional choices (“may search”, “may reveal”, “may put”) with a legal
    decline and a deterministic bot policy.
26. Targeted ETB triggers that are removed from the stack when no legal target
    exists.

### UI and parity

27. One resolver per choice above shared by H and B: face choice, pay-life,
    look/reveal/bottom order, search/fail-to-find/shuffle/put-on-top, mode and
    target selection, equip target, snow-mana payment, and activated-ability
    timing. No separate bot approximation is acceptable for 100% support.
