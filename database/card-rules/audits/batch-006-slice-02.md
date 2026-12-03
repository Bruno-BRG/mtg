# Batch 006 — Slice 02 audit

Source rows 511–520 (1-based, header excluded) of `database/card-rules/coverage.csv`.
Card data read from `storage/app/database.sqlite` (read-only) by `scryfall_id`.
This is an audit only: no app code was changed and no `coverage.csv` status was edited.

Batch 6, slice 2 = rows 511–520:

| Row | Name |
| --- | --- |
| 511 | Broodhunter Wurm |
| 512 | Zaffai, Thunder Conductor |
| 513 | Walker of the Grove |
| 514 | Midnight Entourage |
| 515 | Glimpse of Freedom |
| 516 | Mizzium Skin |
| 517 | Catapult Master |
| 518 | Benefaction of Rhonas |
| 519 | Chief Engineer |
| 520 | Dragonstorm Forecaster |

Legend for each card: **H** = human seat, **B** = bot seat. A requirement is only
satisfied for 100% support when both seats resolve it through the same shared
resolver. The existing engine is a tabletop helper, not a full rules engine: it
has `parseManaCostDetailed`, `canPayMana`/`spendMana`, `cardHasKeyword`,
`parseCardEffects`, `parsePhaseTriggers`, per-card rule modules under
`resources/js/lib/cardRules/`, a single integer `counters` field on permanents, a
manual stack (`StackItem`), attack/defend heuristics in `botEngine.ts`, and bots
limited to `draw`/`ramp`/`removal`/`burn`. Anything marked **[new]** is absent
today; **[partial]** means only a card-specific or seat-specific approximation
exists; **[exists]** means the primitive is usable as-is.

Existing baseline relevant to this slice (checked in the repository):

- `parseManaCostDetailed` handles generic, colored, color/color hybrid, and
  records `hasX`; `canPayMana`/`spendMana` spend from the six-slot
  `{W,U,B,R,G,C}` pool. There is no alternative-cost engine, no additional-cost
  framework, and no cast-from-graveyard path.
- `TabletopCardItem` is `{ uid, card, finish, tapped, counters, summoningSick? }`;
  `counters` is a single integer reused for +1/+1 counters and planeswalker
  loyalty. There is no owner, controller, named-counter map, layer/continuous
  effect list, text-change list, attachment state, or combat block relation.
- Human zones are `library`/`hand`/`battlefield`/`graveyard`/`exile`/`commandZone`;
  a bot's `OpponentState` has its own `library`/`hand`/`graveyard`/`exile`/`command`,
  `battlefield` of `BotPermanent { uid, key, tapped, sick, counters }`, life,
  poison and commander damage. Neither seat stores a separate owner for stolen
  permanents, spell objects beyond `StackItem`, or per-object timestamps.
- `getTargetingSpec` only recognizes destroy, exile, bounce and damage, with no
  cast/resolution legality (hexproof/shroud/protection/ward), controller filters,
  type filters, or optional (“up to”) targets. `equipment.ts` has an equip-only
  shroud/hexproof check.
- `applyEffectsBatch` in `pages/Tables/Show.tsx` applies draw/life/scry/surveil/
  tutor/token/proliferate/destroy/exile/bounce/counter/damage immediately; it is
  not a targeted spell resolution with a fizzle gate.
- Keyword handling is text-based (`cardHasKeyword`). Flying and deathtouch only
  influence bot attack/defense heuristics; there is no first-strike damage step,
  reach blocking, or keyword-granting continuous effect. There is no convoke,
  overload, escape, evoke, magecraft, dies/leaves trigger, anthem/layer, or random
  choice engine.
- Per-card modules exist for The Great Henge, Bloom Tender, chosen mana,
  equipment, Gruul Signet/Talisman, Sol Ring/Elves, Sakura-Tribe Elder/Wood Elves,
  Eternal Witness/Goreclaw, Delighted Halfling, Rhonas, and Xenagos. None of them
  is a general rules primitive.

---

## 511. Broodhunter Wurm

- **scryfall_id:** `c11c852d-9c7c-4d9b-8e79-70ea5ac865df`
- **Mana cost / CMC:** `{3}{G}` / 4
- **Type line:** Creature — Wurm
- **Power/toughness:** 4/3
- **Oracle text:** *(none)*

> (No rules text. The flavor text about Zendikar's native creatures and the
> Eldrazi is flavor only and must never be parsed as an ability.)

### Abilities, triggers, statics and choices

1. **Vanilla creature** — Broodhunter Wurm has no abilities, no triggers, no
   static effects, no keyword abilities, no choices and no costs other than its
   printed mana cost. Its complete rules content is its characteristics.
2. **Characteristics** — Exactly a 4/3 green creature with the Wurm subtype and
   mana cost `{3}{G}`; mana value 4; color green (from its mana cost, with no
   color indicator); no supertypes; not legendary; no basic land types; no
   additional types or subtypes.
3. **Mana cost and value** — The printed cost must parse as three generic plus
   one green. The mana value is 4 in every zone and on the stack. Cost reductions
   can reduce only the generic part; the `{G}` pip still requires green mana
   (or an allowed substitute such as a hybrid/phyrexian payment if another
   effect supplies it). Cost increases apply to the generic part. Commander tax
   applies if it is somehow a commander. The mana value never changes because of
   the amount actually paid.
4. **Combat and permanents** — It enters with summoning sickness, can attack
   (tapping unless it gains vigilance) and block, deals 4 damage and has 3
   toughness. It has no evasion, trample, first strike, deathtouch, lifelink,
   menace, reach or protection. Its P/T must be computed through the layer
   engine when other effects add counters, auras, Equipment, anthems, type
   changes, -1/-1 counters, or set-P/T effects. It dies to lethal damage, 0
   toughness, sacrifice, destroy effects (unless replaced), and the legend rule
   does not apply. It can be exiled, bounced, tucked, blinked, copied, token-
   copied, and controlled by another player; each zone change creates a new
   object with no memory of prior counters/damage/effects.
5. **Type and color interactions** — Being a green Wurm matters for effects that
   count or target Wurms, green creatures, creatures with mana value 4, creatures
   with power 4, nontoken creatures, etc. It is not an Elf, Beast, Elemental,
   artifact, enchantment, Human, Soldier, Aetherborn, Scout, or Artificer, so it
   neither receives nor triggers those tribal/class effects. It has no creature
   type-changing ability of its own, but external effects can add/remove types;
   afterwards the new types govern targeting and bonuses.
6. **No hidden rules content** — Empty Oracle text means there is no enters-the-
   battlefield trigger, no leaves-the-battlefield trigger, no dies trigger, no
   upkeep/end-step trigger, no activated ability, no alternative cost, no
   additional cost, no replacement effect, no static anthem, no restriction and
   no “may” choice. Implementations must not infer an ability from the name,
   flavor text, set, art, rarity, or the `keywords` column (which is empty for
   this printing).

### Edge cases

- A text parser that scans flavor text or the whole card record could invent
  “Eldrazi”/“Zendikar” interactions; only `oracle_text` may define abilities.
- `cardHasKeyword` must not match “Wurm” or any word in the flavor text as a
  keyword.
- Because it is vanilla, it is the control case for the shared combat, layer,
  copy, zone-change, and cost engines: any bug there affects it even though it
  has no card-specific rules.
- A copy of Broodhunter Wurm is a 4/3 green Wurm with mana value 4; a token copy
  is a token creature (and ceases to exist when it leaves the battlefield). A
  face-down card that is a copy of it is a 2/2 colorless face-down creature until
  turned face up, not a 4/3 Wurm.
- If an effect turns it into another creature type or removes the creature type,
  its P/T and combat behavior follow the layer/type result; it does not retain
  Wurm characteristics merely because the card is named Broodhunter Wurm.
- If its power or toughness is set to `*` by an external effect, the
  characteristic-defining ability producing that value belongs to the effect,
  not to this card; the base printed 4/3 is used when no such effect applies.

### Shared primitives needed

- **[exists]** simple mana-cost parsing/payment for `{3}{G}`, mana value, and
  printed P/T.
- **[partial]** creature permanents, tapping, attacking/blocking and damage
  exist, but the bot only approximates combat and there is no full blocking
  relation or first-strike/deathtouch/trample handling.
- **[new]** a real continuous-effect/layer engine (anthems, counters, type
  changes, set-P/T) so external effects compute a correct 4/3 body.
- **[new]** generic object identity, copy/token-copy values, face-down state and
  zone-change cleanup.
- No card-specific module is needed; the card should be handled entirely by the
  shared engine and act as a regression case for it.

---

## 512. Zaffai, Thunder Conductor

- **scryfall_id:** `ea1ab937-8647-4c83-99d5-6a40dffa4c9b`
- **Mana cost / CMC:** `{2}{U}{R}` / 4
- **Type line:** Legendary Creature — Human Shaman
- **Power/toughness:** 1/4
- **Oracle text:**

> Magecraft — Whenever you cast or copy an instant or sorcery spell, scry 1. If that spell's mana value is 5 or greater, create a 4/4 blue and red Elemental creature token. If that spell's mana value is 10 or greater, Zaffai deals 10 damage to an opponent chosen at random.

### Abilities, triggers, statics and choices

1. **Characteristics and static content** — Zaffai is a legendary 1/4 blue-and-red
   Human Shaman with mana value 4. The legend rule applies to the permanent type
   (two legendary permanents named Zaffai, Thunder Conductor controlled by the
   same player: that player chooses one to keep). It has no other static ability,
   no activated ability, no keyword ability apart from the ability word
   “Magecraft” (see below), and no alternative or additional costs.
2. **“Magecraft” is an ability word, not a keyword ability** — It has no rules
   meaning by itself; it groups the following triggered ability. The
   `keywords` field contains `Magecraft,Scry`, but neither entry is a keyword
   ability that can be granted, removed, or used as a cost. Implementations must
   not treat “Magecraft” as a keyword with a rules definition.
3. **Trigger event: “Whenever you cast or copy an instant or sorcery spell”**
   - **Cast:** the trigger fires when Zaffai's controller casts an instant or
     sorcery spell, from any zone (hand, graveyard via escape/flashback, exile,
     library, command zone, etc.), for any cost (normal, alternative, without
     paying its mana cost, additional costs, commander tax), and regardless of
     whether the spell is later countered. It does not fire for artifact,
     creature, enchantment, planeswalker, battle or land spells, even if they
     have flash or an instant-like effect. A kindred instant or sorcery is still
     an instant or sorcery spell and does trigger.
   - **Copy:** the trigger fires when Zaffai's controller copies an instant or
     sorcery spell. A copy is not cast, but this trigger explicitly includes
     copying. Copying a spell an opponent controls normally makes the copier the
     controller of the copy, so the copier's Zaffai triggers, not the original
     spell's controller's Zaffai. If an effect creates multiple copies, each copy
     is a separate instant/sorcery spell the player copied and each creates a
     separate trigger (the engine must count copies, not just cast events).
   - **Source condition:** Zaffai must be on the battlefield under that player's
     control at the moment of the cast or copy event. A Zaffai that enters after
     the event does not trigger retroactively. A Zaffai that leaves after the
     event still has its trigger resolve; the trigger is independent of the
     source's current existence.
   - **Control/ownership:** “you” means the controller of Zaffai at the time the
     ability triggers. If Zaffai changes controllers after the trigger is on the
     stack, the trigger remains controlled by the player who controlled Zaffai
     when it triggered. If an opponent casts an instant or sorcery, your Zaffai
     does not trigger; if you copy it, your Zaffai does.
   - **Multiple Zaffais:** each Zaffai permanent triggers separately (normally
     the legend rule prevents two under one player, but token copies, control
     changes, Mirror Gallery-style effects, or a copy of the legendary permanent
     can create multiple). Each trigger resolves independently and performs its
     own scry, token creation and damage.
   - **Stack and priority:** the trigger is not optional. It is put on the stack
     above the spell that caused it, so it resolves before that spell. Players
     can respond to the trigger. If the spell is countered in response, the
     trigger still resolves; it uses the spell's last-known information (see
     below).
4. **Resolution order** — For each trigger, resolve these instructions in order:
   1. **Scry 1.** The trigger's controller looks at the top card of their
      library, then puts it on top or on the bottom. The scry is mandatory; the
      top/bottom choice is optional. The choice is made before the rest of the
      trigger. Scry replacement effects (e.g., “if you would scry, do X instead”)
      apply. Scrying an empty library does nothing. The top/bottom decision can
      change future draws but never changes the triggering spell's mana value.
   2. **Read “that spell's mana value.”** Use the mana value of the triggering
      spell object as it was cast/copied. Include the chosen value of `{X}`;
      ignore cost reductions, cost increases, alternative costs and the amount
      actually paid. A copy has the same mana value as the spell it copies. For
      a split card, use the half that was cast (a fused split spell uses the
      combined mana cost); for a modal double-faced card, use the face that was
      cast; for an adventure, use the creature/spell face that is on the stack.
      If the spell has left the stack (countered, exiled, resolved) before the
      trigger resolves, use its last-known information; do not treat the mana
      value as 0 and do not fail to find the spell.
   3. **If mana value is 5 or greater, create a 4/4 blue and red Elemental
      creature token.** The token is a creature with exactly colors blue and
      red, power 4, toughness 4, subtypes Elemental, no supertypes, no abilities,
      and no mana cost (mana value 0). It enters under the trigger controller's
      control, is not attacking, is not blocking, and has summoning sickness if
      it is a creature (unless an effect gives it haste). It is a token: if it
      leaves the battlefield it ceases to exist. Token-creation replacement
      effects apply; if token creation is prohibited, no token is created. This
      instruction happens even if the spell was countered. The threshold is
      inclusive: mana value exactly 5 creates the token.
   4. **If mana value is 10 or greater, Zaffai deals 10 damage to an opponent
      chosen at random.** This is additional to the token, not a replacement:
      at mana value 10 or more, both the token and the damage happen. The
      opponent is chosen uniformly at random from the opponents still in the
      game (all other players in a multiplayer game; the sole opponent in a
      two-player game). It is not a target and cannot be chosen by the
      controller. In a two-player game the choice is deterministic. The random
      choice happens at resolution of each trigger and each copy of the trigger;
      use a shared, seedable RNG and log the chosen opponent so replays and bot
      simulations are reproducible. Damage is dealt by Zaffai (source) even if
      Zaffai has left the battlefield; use the source's last-known
      characteristics/controller for damage events. Damage can be prevented or
      replaced, is dealt simultaneously as one event, causes life loss, and can
      trigger damage/life-loss abilities. Protection from red or from blue
      prevents the damage because Zaffai is both red and blue; “can't be dealt
      damage” effects prevent it. Hexproof/shroud/ward are irrelevant because
      this is not a target. If no opponent remains (game over), no damage is
      dealt.
   5. If mana value is less than 5, only the scry happens. If it is 5–9, only the
      scry and token. If it is 10 or more, scry, token and damage.
5. **Choices** — Scry top/bottom; the random opponent; whether replacement
   effects alter token creation/damage. There is no “may” on the trigger, no
   target choice, and no mode choice. If multiple Zaffai triggers are on the
   stack, their controller chooses the order in which they resolve; each one
   independently scries and checks the same (or a different) spell's mana value.
6. **Seat parity** — **H** and **B** must use the same trigger, the same
   last-known mana value, the same token characteristics, and the same random
   opponent selection. A bot that only scries, or that ignores a countered spell,
   or that chooses a random opponent non-uniformly, is not 100% support. The bot
   must also apply its own Zaffai triggers when it casts/copies, and must allow
   the human's Zaffai triggers to resolve against it.

### Edge cases

- A spell with mana value exactly 10 gets **both** the Elemental token and the
  10 damage; a spell with mana value 9 gets only the token; a spell with mana
  value 4 gets only the scry.
- An `{X}` spell uses the announced X. For example, `{X}{U}` with X=4 has mana
  value 5 and creates the token; X=9 gives mana value 10 and also deals 10.
- Cost reduction (e.g., “this spell costs {2} less”) does not lower the mana
  value; a 7-mana spell still creates the token even if paid 5.
- An alternative cost (escape, overload, evoke-like, “without paying its mana
  cost”) does not change the mana value. Casting Glimpse of Freedom via escape
  is still mana value 2 for Zaffai.
- A copy of a spell with mana value 10 triggers the token and the damage, even
  though the copy was not cast.
- If an effect copies an instant or sorcery multiple times, each copy triggers
  separately; resolve each trigger (each scry, token and possibly damage).
- A copy of an instant/sorcery *card* made in a zone other than the stack (for
  example, copying a card in a graveyard or hand) is not a copied spell and does
  not trigger Magecraft. If that copy is later cast, the cast is a cast event
  and does trigger Magecraft.
- If an opponent copies your spell, their Zaffai triggers; yours does not get a
  second trigger merely because the spell was copied. If you also copy it, you
  get your own copy trigger.
- If the triggering spell is countered before the Zaffai trigger resolves, the
  trigger still resolves and uses last-known mana value. This is the most common
  implementation bug.
- If the triggering spell is a copy that ceases to exist before the trigger
  resolves, the same last-known-information rule applies.
- If Zaffai is destroyed in response to its own trigger, the trigger still
  resolves; it can create the token and deal damage. Damage is dealt by Zaffai's
  last-known source.
- If Zaffai changes controllers after triggering, the original controller still
  controls the trigger and performs the scry/token/damage; the new controller
  does not.
- If Zaffai is a token copy, it has the same ability; if it leaves, the trigger
  uses last-known information. If the token copy ceases to exist, the trigger
  still resolves.
- Scrying with an empty library is legal and does nothing; the token/damage
  still happen.
- Token creation and damage are not targeted; hexproof, shroud, protection and
  ward do not stop them (protection from red/blue does stop the damage because
  it is damage from a red/blue source, not because of targeting).
- If the random opponent has protection from red and from blue, the damage is
  prevented; if they have only one of those protections, it is also prevented
  (the source has both colors, and protection from either quality prevents
  damage from a source with that quality).
- If the only opponent has hexproof, the damage still happens (not a target).
- If the opponent is at 1 life, the 10 damage takes them to -9; state-based
  actions make them lose after the trigger finishes resolving. If the game ends
  immediately, remaining instructions/triggers may not matter.
- If a replacement effect would create a different token instead, apply it; if
  it would prevent token creation, no token. If a replacement effect would
  prevent the damage, apply it.
- If the spell is an instant or sorcery that was cast face down (morph/
  manifest-like), it is not an instant/sorcery spell while face down; only the
  face-up cast triggers. If it is turned face up later, that is not a cast of an
  instant/sorcery spell.
- If the spell is a kindred/tribal instant/sorcery, it is still an instant or
  sorcery spell and triggers.
- If the spell is an instant or sorcery with split second, the Zaffai trigger
  still goes on the stack; split second only restricts other spells/abilities
  while it is on the stack, not the trigger already put there by casting it.
- If Zaffai itself is cast as a creature spell, it does not trigger on itself.
- If Zaffai's controller also controls a second Zaffai (e.g., Mirror Gallery),
  each triggers separately; order is chosen by that player, and each scry/token/
  damage is separate.
- If a copy of the Zaffai trigger is created, the copy's controller makes the
  scry choice and the random opponent is chosen at the copy's resolution; if the
  copy is controlled by a different player, “you” refers to that player for the
  scry but the damage source is still Zaffai.
- If the spell's mana value is somehow not a number (e.g., a copy of a spell
  with a characteristic-defining `*` mana value, which is unusual), use the
  spell's actual mana value as defined by the rules; do not crash.

### Shared primitives needed

- **[new]** a spell cast/copy event bus: event type (cast vs copy), spell object
  identity, controller, source, and one event per copy created.
- **[new]** a stack model that can hold spells and triggered abilities with
  priority, responses, and trigger ordering; the current `StackItem` is only a
  queued card with parsed effects and no priority/trigger objects.
- **[new]** spell mana value on the stack, including `{X}`, split/MDFC/adventure
  faces, and last-known information after the spell leaves the stack.
- **[partial]** `ScryModal` can perform a scry, but it is a UI-only flow; **[new]**
  scry as a trigger instruction driven by both seats with replacement effects.
- **[partial]** `create_token` exists only as a generic name/finish token; **[new]**
  a token catalog entry for “4/4 blue and red Elemental” with exact colors, P/T,
  types, no abilities, token identity and entering-controller assignment.
- **[new]** uniform random opponent selection with a shared, seedable RNG and a
  replayable log; no player choice.
- **[new]** damage to a player from a source with last-known characteristics,
  prevention/replacement, protection (color/quality), damage events, and life
  loss; the current damage path only subtracts life from the first live bot.
- **[new]** trigger controller locked at trigger time; control changes do not
  retarget the trigger.
- **[new]** multiple simultaneous/independent triggers and their ordering.
- **[new]** legend rule and copy/token-copy identity for legendary permanents.
- **[exists/partial]** mana-cost parsing, P/T, and basic combat; the card's body
  is otherwise vanilla.

---

## 513. Walker of the Grove

- **scryfall_id:** `ab879034-2400-4451-9ba2-0325f61db537`
- **Mana cost / CMC:** `{6}{G}{G}` / 8
- **Type line:** Creature — Elemental
- **Power/toughness:** 7/7
- **Oracle text:**

> When this creature leaves the battlefield, create a 4/4 green Elemental creature token.
> Evoke {4}{G} (You may cast this spell for its evoke cost. If you do, it's sacrificed when it enters.)

### Abilities, triggers, statics and choices

1. **Characteristics** — A 7/7 green Elemental creature with mana value 8 and no
   keyword abilities. It can attack and block, has summoning sickness, and dies
   to lethal damage/0 toughness/destroy/sacrifice like any creature. Its P/T and
   types are subject to the layer engine; external effects can add counters,
   keywords, subtypes or set P/T. It is not legendary.
2. **Evoke `{4}{G}` — alternative cost** — “Evoke” represents two abilities: a
   static ability that lets the card be cast for an alternative cost, and a
   triggered ability that sacrifices it when it enters if that cost was paid.
   - The card can normally be cast for `{6}{G}{G}`. While it is in a zone from
     which its controller can cast it (normally hand), the controller may instead
     choose the evoke cost `{4}{G}` at the moment of casting. The choice is made
     once; the player cannot pay part of one cost and part of the other, and
     cannot combine evoke with another alternative cost (e.g., “without paying
     its mana cost”). The chosen cost is the total mana cost for that cast.
   - Cost modifiers apply to the chosen alternative cost exactly as they apply to
     the normal cost: generic reductions/increases, Thalia-style taxes,
     additional costs (mana or non-mana), and commander tax if cast from the
     command zone. Reductions can reduce only generic mana and floor at zero;
     the `{G}` pip remains colored. The printed mana value stays 8 on the stack
     and in every other zone, no matter which cost was paid or how much mana was
     actually spent. This matters for “counter target spell with mana value 8”,
     for effects that look at mana value, and for Zaffai's Magecraft.
   - Evoke does not itself grant permission to cast the card from a zone other
     than hand. If another effect allows casting it from the graveyard, exile,
     library, or command zone, the player can use evoke for that cast only if
     that effect permits an alternative cost; otherwise the normal cost applies.
   - If the cast is countered, the card goes to the graveyard (or wherever the
     counter sends it); no permanent enters, so no evoke sacrifice trigger and no
     leaves-the-battlefield trigger.
   - The evoke-paid status is a property of that particular spell/permanent
     object. It is not a property of the card name. A copy of the spell is not
     cast and its evoke cost was not paid; a token copy of the permanent was not
     cast; a permanent returned to hand and recast is a new object with a new
     choice. Only the object whose controller actually paid the evoke cost gets
     the sacrifice trigger.
3. **Evoke sacrifice triggered ability** — “If you do, it's sacrificed when it
   enters.”
   - When the permanent enters the battlefield, if its evoke cost was paid for
     that object, a triggered ability triggers. It is put on the stack after the
     permanent is on the battlefield (and after any other enters-the-battlefield
     triggers that trigger at the same time; their controller chooses the order).
     It can be responded to, copied, or countered (e.g., Stifle).
   - The trigger is controlled by the player who controlled the permanent as it
     entered. On resolution, if that same object is still on the battlefield,
     its current controller sacrifices it (“its controller” is evaluated at
     resolution; a control change before resolution means the new controller
     sacrifices it). If the permanent left the battlefield before resolution, the
     ability does nothing; it does not sacrifice a new object that happens to
     have the same card name, and it does not sacrifice a permanent that left and
     returned.
   - If the sacrifice is replaced (e.g., “if a creature would be sacrificed,
     exile it instead”), apply the replacement. If the permanent can't be
     sacrificed (e.g., an effect says it can't be sacrificed), it stays. If the
     permanent is already gone, nothing happens.
   - The sacrifice is a cost/effect of the trigger, not a replacement effect on
     entering. The creature does enter the battlefield, its enters triggers
     trigger, and it can be responded to before being sacrificed. This is why
     evoke creatures can use enters-the-battlefield abilities even though they
     are sacrificed.
   - If a token copy of the permanent exists, it does not have an “evoke cost was
     paid” flag; it is not sacrificed. If the spell was copied, the copy's
     permanent (token) is not sacrificed.
   - If the permanent changes controllers before the trigger resolves, the
     current controller sacrifices it. The leaves-the-battlefield trigger (below)
     is controlled by the controller at the time it leaves.
4. **Leaves-the-battlefield trigger** — “When this creature leaves the
   battlefield, create a 4/4 green Elemental creature token.”
   - This is a leaves-the-battlefield trigger, not a dies trigger. It triggers
     when the permanent moves from the battlefield to **any** other zone:
     graveyard (destroy, sacrifice, lethal damage, 0 toughness, legend rule),
     exile, hand (bounce), library (tuck), command zone (commander redirect or
     effect), or any other zone. It does not trigger when the permanent phases
     out (phasing is not leaving the battlefield and does not cause enters/leaves
     events), and it does not trigger when it changes controllers or stops being
     a creature while staying on the battlefield.
   - It triggers for any controller and for token copies. If it is a token, the
     token leaves the battlefield, the trigger triggers, then the token ceases to
     exist; the token creation still happens.
   - The trigger goes on the stack after the zone change. It resolves even if
     Walker is no longer on the battlefield; if the trigger itself is countered,
     no token is created. The trigger is controlled by the player who controlled
     Walker at the time it left (last-known controller); if control changed just
     before it left, the new controller gets the token. Use last-known
     information for the source's identity and controller.
   - It creates one 4/4 green Elemental creature token with no abilities, no
     supertypes, no mana cost, and no legendary type. The token enters under the
     trigger controller's control. Token-creation replacements apply; if token
     creation is prohibited, no token. The token is a separate object and has its
     own identity; if it later leaves, it ceases to exist and does not trigger
     Walker's leaves ability.
   - If Walker leaves simultaneously with other permanents (e.g., a board wipe),
     each Walker triggers once. If multiple Walkers leave at once, each triggers
     separately. If the leaves event is replaced (e.g., “if it would leave the
     battlefield, exile it instead”), it still leaves and triggers; if a
     replacement keeps it on the battlefield (e.g., regeneration for destroy),
     it does not leave and does not trigger.
5. **Interaction between evoke and leaves** — Casting for evoke normally
   produces this sequence:
   - The spell resolves, Walker enters. The evoke sacrifice trigger and any other
     enters triggers are put on the stack.
   - If the evoke trigger resolves, Walker is sacrificed, which causes it to
     leave the battlefield. The leaves trigger is put on the stack and later
     creates the 4/4 green Elemental. Net result: a 7/7 that entered and was
     sacrificed, plus a 4/4 token, for the evoke cost.
   - If the evoke trigger is countered, Walker remains; it can attack/block and
     its leaves trigger waits for a later departure.
   - If Walker is destroyed/bounced/exiled in response to the evoke trigger, it
     leaves, the leaves trigger creates a token, and the evoke trigger later
     resolves doing nothing (no permanent to sacrifice). The order of the two
     triggers depends on when they were put on the stack; the leaves trigger is
     put above the evoke trigger when the leave happens, so it normally resolves
     first.
   - If Walker is blinked (exiled then returned) before the evoke trigger
     resolves, the old object leaves and creates a token; the returned permanent
     is a new object that was not cast with evoke, so the old evoke trigger does
     nothing and does not sacrifice the new object.
   - If Walker is sacrificed by another effect in response to the evoke trigger,
     the leaves trigger creates a token and the evoke trigger fizzles.
6. **Choices and seat parity** — The only cast-time choice is normal cost versus
   evoke cost. The player also chooses targets/order for any other triggers and
   the order of simultaneous triggers. **H** needs a cast-mode selector showing
   both costs and the consequence (“sacrificed when it enters”); **B** must
   evaluate the evoke line (e.g., five mana for a 4/4 token with a temporary
   7/7 body) and use the same cost/trigger resolver. Neither seat may skip the
   sacrifice or create the token only on death; both must handle exile/bounce/
   tuck leaves.

### Edge cases

- The mana value is always 8, even when cast for `{4}{G}`. Effects that counter
  or care about mana value use 8.
- A cost reduction of `{2}` makes evoke `{2}{G}`, not `{4}{G}`; a Thalia-style
  tax adds generic mana. Additional costs apply to both modes.
- If cast “without paying its mana cost”, the evoke cost was not paid, so the
  permanent is not sacrificed. The player cannot additionally choose evoke.
- If the spell is copied, the copy is not cast and its evoke cost was not paid;
  the copy's permanent is not sacrificed. The original's evoke flag does not
  transfer to the copy.
- If a token copy of Walker is created (e.g., populate), it was not cast; no
  evoke sacrifice. It still has the leaves trigger and makes a 4/4 when it
  leaves.
- If Walker is a commander and is sacrificed to evoke, its owner may choose to
  put it into the command zone instead of the graveyard (commander replacement).
  It still left the battlefield, so the leaves trigger creates a token. If it is
  redirected, the evoke trigger's sacrifice is replaced by the move to the
  command zone; the token still happens.
- If Walker leaves due to exile, bounce, tuck, or command-zone redirect, the
  leaves trigger still fires. Implementing only a “dies” trigger is wrong.
- Phasing out does not trigger the leaves ability; phasing in does not trigger
  an enters ability (there is no enters ability on this card anyway).
- If the leaves trigger is replaced (e.g., “if you would create a token, create
  two instead”), apply the replacement; if token creation is prohibited, no
  token.
- If the sacrifice trigger is Stifled, Walker remains and no leaves trigger
  happens yet.
- If Walker changes controllers before the evoke trigger resolves, the current
  controller sacrifices it; the token from the leaves trigger goes to the
  controller at the time it left.
- If Walker is destroyed in response to its own evoke trigger, both the evoke
  trigger and the leaves trigger exist; the leaves trigger creates a token and
  the evoke trigger does nothing.
- If two Walkers enter simultaneously (e.g., a copy spell), each has its own
  evoke-paid flag; resolve each sacrifice independently.
- If an effect says “creatures you control can't be sacrificed”, the evoke
  trigger can't sacrifice Walker; it stays.
- If the permanent is a token and is sacrificed to evoke (possible only if some
  effect granted it evoke and it was cast; normally token copies aren't cast),
  it leaves and creates a token, then ceases to exist.
- If Walker is exiled from the battlefield by a replacement effect that also
  stops the leaves trigger (e.g., “if it would leave, exile it and you don't get
  the trigger” is not standard), follow the actual replacement text; ordinary
  exile does not stop the trigger.

### Shared primitives needed

- **[new]** alternative cast costs (evoke) with a cast-mode choice, per-spell/
  per-permanent “alternative cost paid” flag, and no combining of alternative
  costs.
- **[new]** cost modifiers applied to alternative costs (generic reduction/tax,
  additional costs, commander tax) while keeping the printed mana value.
- **[new]** cast permission from non-hand zones and the distinction between
  “permission” and “alternative cost”.
- **[new]** enters-the-battlefield triggered ability conditioned on a per-object
  cast flag; trigger goes on the stack and can be responded to/Stifled.
- **[new]** sacrifice action with current-controller evaluation, replacement
  effects, “can't be sacrificed”, and object identity (do not sacrifice a new
  object).
- **[new]** leaves-the-battlefield trigger engine for **all** destination zones,
  with last-known controller, trigger ordering, and separate “dies” semantics.
  The current engine has neither dies nor leaves triggers.
- **[new]** object identity/new-object semantics for blink, bounce, control
  change and copy/token copy.
- **[partial]** generic token creation exists; **[new]** the specific 4/4 green
  Elemental token, token identity, entering controller, and token cleanup.
- **[new]** commander zone redirect as a replacement for a leave (for the
  commander case) and the associated owner choice.
- **[new]** trigger copying/countering and simultaneous trigger ordering.
- **[exists/partial]** mana-cost parsing, P/T and basic combat; the 7/7 body and
  the `{6}{G}{G}`/`{4}{G}` costs themselves are simple.
- Recommended card module: a small evoke/leaves module that exposes the cast
  modes and the two triggers to both seats, rather than ad-hoc text regexes.

---

## 514. Midnight Entourage

- **scryfall_id:** `2838c6dd-d816-4363-a861-f2f8052d1430`
- **Mana cost / CMC:** `{2}{B}{B}` / 4
- **Type line:** Creature — Aetherborn Rogue
- **Power/toughness:** 3/3
- **Oracle text:**

> Other Aetherborn you control get +1/+1.
> Whenever this creature or another Aetherborn you control dies, you draw a card and you lose 1 life.

### Abilities, triggers, statics and choices

1. **Characteristics** — A 3/3 black Aetherborn Rogue creature with mana value 4;
   not legendary. It can attack and block, has summoning sickness, and has no
   keyword abilities. Its base P/T is 3/3, but its own static ability does not
   affect itself (“other”), so a lone Entourage is 3/3.
2. **Static anthem: “Other Aetherborn you control get +1/+1.”**
   - This is a continuous static ability. It does not use the stack, cannot be
     responded to, is not optional, and functions only while Midnight Entourage
     is on the battlefield and controlled by the player. If it leaves the
     battlefield, changes controllers, phases out, is turned face down (face-down
     permanents have no abilities), or otherwise loses the ability, the bonus
     ends immediately.
   - The affected set is every **other** permanent with the Aetherborn subtype
     controlled by the same player. “Other” excludes the source object itself.
     It does not require the affected permanent to be a creature at the moment
     the ability is written, but “get +1/+1” only has meaning for a creature; a
     noncreature Aetherborn gets the modifier but has no P/T to modify, and if it
     later becomes a creature while the effect still applies, the bonus applies.
     Conversely, if an affected creature stops being a creature, the +1/+1 has
     no effect until it becomes a creature again.
   - Multiple Entourages: each has its own static ability. With N Entourages
     controlled by the same player, every other Aetherborn gets +N/+N from the
     others, and each Entourage gets +(N−1)/+(N−1) because each is “other”
     relative to the other Entourages. Examples: two Entourages are each 4/4 and
     give any third Aetherborn +2/+2; three Entourages are each 5/5 and give a
     fourth Aetherborn +3/+3. A single Entourage gives no bonus to itself.
   - Layer/order: this is a layer 7c power/toughness modification. Type-changing
     effects (layer 4), control changes (layer 2), ability changes (layer 6) and
     P/T setting/switching (layers 7b/7d) must be applied in the correct order.
     The +1/+1 is additive with counters, other anthems and Equipment; timestamp
     order among additive +/+ effects does not matter, but dependencies created
     by type-changing effects do. If a creature becomes an Aetherborn only after
     a layer-4 effect, it gets the bonus; if it stops being an Aetherborn, it
     loses the bonus.
   - Control is evaluated continuously. If Entourage changes controllers, its
     anthem immediately stops affecting the old controller's Aetherborn and
     starts affecting the new controller's other Aetherborn. If an Aetherborn
     changes controllers, it leaves one player's set and enters the other's.
     Phasing out makes Entourage treated as nonexistent, so the bonus ends; if it
     phases in later, the bonus resumes for the then-current controller.
   - Copy/token/face-down: a copy of Midnight Entourage has the Aetherborn
     subtype and the ability (copiable values), is “other” relative to itself,
     receives bonuses from other Entourages, and grants its own bonus to other
     Aetherborn. A token copy is the same. A face-down permanent has no subtypes
     or abilities and is not an Aetherborn and does not grant the bonus. A
     manifested card that is turned face up later follows the face-up
     characteristics.
   - The source itself may stop being a creature due to an external type change;
     its static ability still functions (abilities are independent of the card
     type) while it is on the battlefield, but its own P/T is whatever the type
     change says and it does not grant itself +1/+1. If it stops being a
     permanent on the battlefield, the ability ends.
3. **Dies trigger: “Whenever this creature or another Aetherborn you control
   dies, you draw a card and you lose 1 life.”**
   - **Event:** “dies” means “is put into a graveyard from the battlefield.” It
     triggers for destruction, lethal damage, 0 toughness, sacrifice, the legend
     rule, and any other move from battlefield to graveyard. It does **not**
     trigger for exile, bounce, tuck, command-zone redirect, phasing, blinking
     (the exile half is not a death), or a replacement that sends the permanent
     anywhere other than the graveyard. A token that dies goes to the graveyard
     and then ceases to exist; it still died.
   - **Source condition:** the ability exists only while Midnight Entourage is on
     the battlefield. It can trigger for its own death (“this creature”) and for
     another Aetherborn the same player controls. The dying permanent must be an
     Aetherborn at the time it dies (use last-known information if a type-changing
     effect ended simultaneously) and must be controlled by the player who
     controls the Entourage at the time of the event. “You” in the effect is the
     controller of the ability (the player who controlled the Entourage when it
     triggered); if Entourage changes controllers after the trigger is on the
     stack, the old controller still draws/loses.
   - **Self clause:** if Entourage itself dies, it triggers once for “this
     creature.” It must not also count itself as “another Aetherborn” and trigger
     twice.
   - **Multiplicity:** the ability triggers once per qualifying death. If the
     Entourage dies alone: one trigger. If another Aetherborn dies while the
     Entourage is on the battlefield: one trigger. If the Entourage and another
     Aetherborn die simultaneously: two triggers (one for self, one for the
     other). With two Entourages and one other Aetherborn all dying
     simultaneously, each Entourage triggers for itself, for the other Entourage,
     and for the other Aetherborn: 3 triggers each, 6 total. With two Entourages
     and no other Aetherborn dying simultaneously, each triggers for itself and
     for the other: 2 each, 4 total. This is a common place to under-count.
   - **Simultaneity/LKI:** trigger conditions use the game state immediately
     before the event. If an Entourage and another Aetherborn die in the same
     board wipe, the Entourage was on the battlefield immediately before the
     event and its ability triggers for both deaths, even though it is now in the
     graveyard. If the Entourage left the battlefield earlier (e.g., sacrificed
     as a cost), and the anthem loss later causes another creature to die, the
     Entourage is no longer on the battlefield and does not trigger for that
     later death.
   - **Resolution:** draw a card, then lose 1 life. Both instructions are
     mandatory and happen in that order. Drawing from an empty library causes the
     player to lose as a state-based action after the trigger finishes resolving.
     Draw replacement effects and “whenever you draw” triggers apply. “Lose 1
     life” is not damage; damage prevention does not stop it; “can't lose life”
     effects prevent it; it triggers “whenever you lose life” abilities. If the
     player is at 1 life or less, they lose after the trigger; the life total can
     go negative. If the draw is replaced, the replacement happens and the life
     loss still happens. If the player somehow can't draw, the life loss still
     happens.
   - **Trigger controller and copies:** the trigger is controlled by the player
     who controlled the Entourage at the time of the death. If the trigger is
     copied, the copy's controller draws and loses life (“you” for the copy). If
     a player loses the game, their triggers/objects leave; not relevant in a
     normal game.
   - **Multiple Entourages under different controllers:** each Entourage triggers
     only for Aetherborn controlled by its own controller. If player A's
     Aetherborn dies, A's Entourage triggers; player B's Entourage does not,
     because the dying permanent was not “you control” for B.
4. **No other abilities** — No activated abilities, no enters-the-battlefield
   trigger, no combat keywords, no choices other than the normal attack/block
   and target choices of other effects. The card's rules content is the static
   anthem plus the dies trigger.
5. **Seat parity** — **H** and **B** must both apply the anthem to their own
   Aetherborn and must both trigger the draw/life loss for their own Aetherborn
   deaths (including the Entourage itself). A bot that ignores the anthem when
   computing its creatures' P/T, or that fails to draw/lose when its Entourage
   dies, is not 100% support. The human's Entourage triggers must update the
   human's life and hand; the bot's must update the bot's zones and life. Both
   use the same death-event enumeration and the same layer computation.

### Edge cases

- A lone Entourage is 3/3, not 4/4; “other” excludes itself.
- Two Entourages are each 4/4 (each gets +1/+1 from the other) and give +2/+2 to
  other Aetherborn. Do not apply each Entourage's bonus to itself.
- An Aetherborn that is also an Entourage copy is “other” relative to itself but
  receives bonuses from other Entourages.
- A non-Aetherborn creature gets no bonus. A creature that becomes an Aetherborn
  later gets it; one that stops being an Aetherborn loses it immediately. If the
  loss of toughness causes 0 toughness, state-based actions kill it, which can
  trigger dies abilities (including this one, if the Entourage is still on the
  battlefield).
- If Entourage leaves the battlefield, its anthem ends before state-based
  actions are checked. An Aetherborn whose toughness drops to 0 or below as a
  result dies; the Entourage is no longer on the battlefield and does not trigger
  for that death unless the deaths were simultaneous (e.g., a board wipe that
  destroys both at once). This ordering is subtle and must be modeled.
- If Entourage changes controllers, the old controller's Aetherborn lose +1/+1
  and the new controller's gain it; a creature at 0 toughness after the change
  dies. The Entourage's own P/T also changes if it was receiving bonuses from
  other Entourages under the old controller.
- A face-down Entourage has no abilities and does not grant the anthem; if it is
  turned face up, the anthem starts. A face-down Aetherborn is not an Aetherborn.
- A token Aetherborn counts for the anthem and for the dies trigger; when it
  dies, it goes to the graveyard and ceases to exist, and the trigger still
  happens.
- If an Aetherborn is exiled or bounced instead of dying, no dies trigger
  (leaves-the-battlefield triggers would fire, but this card only cares about
  dies). A commander redirected to the command zone did not die.
- If a replacement effect sends a dying Aetherborn to exile instead of the
  graveyard, it did not die; no trigger.
- If Entourage itself is exiled/bounced, no dies trigger for it (it did not
  die); it also stops granting the anthem immediately.
- If Entourage dies, its own dies trigger still goes on the stack and resolves;
  the source being in the graveyard does not stop it. Use last-known information
  for the controller and the fact that it was an Aetherborn.
- If two Entourages die simultaneously, count each self-death and each other-
  Entourage death per Entourage. The total is 4 triggers for two Entourages, not
  2 and not 1.
- If an Aetherborn dies at the same time as the Entourage but the Entourage is
  not controlled by that Aetherborn's controller, the Entourage does not trigger
  for it (control condition).
- If the Entourage's controller controls the dying Aetherborn but the Entourage
  has left the battlefield before the death, no trigger.
- If a “whenever a creature dies” effect is also on the battlefield, both
  triggers go on the stack; the affected player chooses the order among their
  own triggers.
- If the draw is replaced by drawing two cards, the player draws two and still
  loses 1 life. If the draw is replaced by exiling the top card, no draw but
  still loses 1 life.
- If the player has “you can't lose life” (e.g., a Platinum Emperion-like
  effect), the life loss is prevented/replaced but the draw still happens.
- If the player is at 0 life and the trigger resolves, the draw happens, then
  the life loss, then state-based actions cause the loss; the exact timing of
  losing the game can matter for other triggers.
- If the Entourage is a copy of a non-Aetherborn creature but the copy effect
  copies the Entourage's copiable values, it is an Aetherborn Rogue with the
  abilities. If a copy effect only copies some characteristics (unusual), follow
  the copy rules; do not key off the card name.
- If a type-changing effect makes a non-Aetherborn creature an Aetherborn at the
  same time as the Entourage enters, layer ordering determines whether the bonus
  applies; apply layers correctly rather than using a snapshot.

### Shared primitives needed

- **[new]** continuous layer 7c anthem with a subtype predicate and “other”
  exclusion, dynamic recalculation on enter/leave/control/type/face-down/phasing
  changes, and correct stacking of multiple instances.
- **[new]** layer engine interactions with counters, -1/-1 counters, set-P/T
  (7b), switch (7d), type changes (4), control changes (2) and ability grants
  (6).
- **[new]** Aetherborn subtype predicate and control-at-event predicate.
- **[new]** dies event engine with last-known information, simultaneous death
  enumeration, per-death trigger multiplicity, and trigger controller locked at
  the event.
- **[new]** draw + life-loss trigger resolution with draw replacement, empty-
  library loss, life-loss replacement/prevention and “whenever you draw/lose
  life” hooks.
- **[new]** object identity for copies, token copies and face-down permanents.
- **[partial]** life totals and draw exist; **[new]** the trigger integration for
  both seats and the death enumeration.
- **[new]** correct combat/damage/toughness interaction so that anthem changes
  can cause/avoid deaths.

---

## 515. Glimpse of Freedom

- **scryfall_id:** `c1e9c025-1cdb-4da8-8d28-14ad5efb512d`
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Instant
- **Oracle text:**

> Draw a card.
> Escape—{2}{U}, Exile five other cards from your graveyard. (You may cast this card from your graveyard for its escape cost.)

### Abilities, triggers, statics and choices

1. **Normal cast** — An instant with printed cost `{1}{U}` and mana value 2. It
   has no targets. It may be cast any time its controller has priority (instant
   timing), on any turn, including in response to spells/abilities. On
   resolution it draws one card. If it is countered or exiled from the stack, no
   draw. If the draw is replaced, apply the replacement. Drawing from an empty
   library causes the player to lose as a state-based action after the spell
   resolves. The spell then goes to its owner's graveyard (or wherever a
   replacement sends it).
2. **Escape — static ability functioning in the graveyard** — “You may cast this
   card from your graveyard for its escape cost.” The escape cost is `{2}{U}`
   plus the additional cost “Exile five other cards from your graveyard.” This is
   an alternative cost and a cast permission, not an effect that resolves.
   - The ability functions only while the card is in its owner's graveyard. It
     does not let the player cast it from exile, hand, library or command zone.
     The card's owner is the player who may cast it (normally the player whose
     graveyard it is); other players cannot use this permission for a card they
     don't own.
   - At the moment of casting, the player chooses to use escape. They must be
     able to pay `{2}{U}` and must choose exactly five **other** cards in their
     graveyard to exile. “Other” excludes the Glimpse of Freedom being cast; it
     stays in the graveyard until the cast is completed, then becomes a spell on
     the stack. The five must be five distinct cards (no card can be exiled
     twice); they may be any card types, including other copies of Glimpse of
     Freedom, creatures, lands, artifacts, etc. Tokens are never cards in a
     graveyard.
   - If there are fewer than five other cards in the graveyard, escape cannot be
     used. There is no partial payment, no “up to five”, and no substituting
     other zones. If there are exactly five other cards, the escape cast is
     legal and exiles all of them; the graveyard is left with the spell object
     on the stack and no other cards.
   - The five-card choice and the mana payment are made during casting, before
     the spell is on the stack. No player receives priority during this payment;
     opponents cannot respond to the exile of the cost cards. The cost is paid
     atomically: either the whole cast is legal and all costs are paid, or the
     cast is not made. If the spell is later countered or fails to resolve, the
     exiled cards remain exiled and the mana remains spent; costs are not
     refunded.
   - The five exiled cards go to exile face up (unless a replacement effect says
     otherwise). Exiling them is a zone change from graveyard to exile and can
     trigger abilities that trigger on a card leaving a graveyard or being
     exiled. Those triggers go on the stack after the spell is cast, above it,
     and can affect the spell or the game before it resolves.
   - The card itself is not exiled by escape when it resolves or is countered;
     escape is not flashback. After the spell resolves or is countered, the card
     goes to the graveyard as normal (unless another replacement sends it
     elsewhere). It can be escaped again later if the player can pay the cost
     again (five other cards).
   - Escape is an alternative cost; it cannot be combined with another alternative
     cost (e.g., “without paying its mana cost”, overload, evoke, flashback). If
     another effect separately permits casting the card from the graveyard for its
     normal cost, the player may choose that permission instead and pay `{1}{U}`
     with no exile cost; the two permissions are alternatives, not cumulative.
     If an effect allows casting from the graveyard and also modifies costs, apply
     the appropriate permission/cost pair.
   - Cost modifiers: generic reductions/increases apply to the `{2}{U}` mana
     portion; additional costs (including the exile-five cost) are not reduced.
     There is no commander tax for a graveyard cast (and this card is not
     normally a commander). Convoke does not apply (it is not an artifact spell).
     The printed mana value remains 2 on the stack, regardless of escape.
   - If an effect replaces the exile of the cost cards (e.g., “if a card would be
     exiled from your graveyard, exile it face down instead” or “exile it with a
     counter”), the cost is still paid according to the replacement; if the
     replacement prevents the cards from being exiled, the cost cannot be paid
     and the escape cast is illegal. If an effect says the player can't exile
     cards from their graveyard, escape can't be used.
3. **Resolution** — Draw one card. No targets and no other instructions. The
   spell always resolves unless countered/exiled or the game ends. The draw is
   mandatory. A replacement effect on drawing applies; a “you can't draw” effect
   prevents the draw but the spell still resolves. An empty library causes a loss
   as a state-based action. The card goes to the graveyard after resolution (or
   wherever a replacement sends it); the five escape-cost cards stay exiled.
4. **Cast events and mana value** — Casting via escape is a cast from the
   graveyard. It triggers “whenever you cast an instant or sorcery spell”
   (including Zaffai's Magecraft, with mana value 2, so only the scry), “whenever
   you cast a spell from your graveyard”, storm (the spell is cast), and any
   other cast triggers. It is not a copy. Copying the spell creates a copy that
   is not cast and does not require the escape cost; the copy resolves and its
   controller draws.
5. **Choices and seat parity** — The choices are: normal cast vs escape; which
   five other cards to exile; which mana to spend; and the timing/targets of
   other effects. **H** needs a graveyard-selection UI that shows the card, the
   escape cost, the current graveyard, and enforces exactly five other cards,
   with distinctness and a clear “can't cast” state when fewer than five exist.
   **B** must evaluate the escape line (graveyard resources, cards it wants to
   keep, whether the draw is worth exiling five cards) and use the same legality
   and payment resolver. The bot currently cannot cast from the graveyard at all,
   so this is new behavior for both seats.

### Edge cases

- Fewer than five other cards: escape is illegal. Exactly five: legal. Six total
  including the Glimpse: legal, exiles the other five.
- The card being cast is never one of the five; “other” is load-bearing.
- Two copies of Glimpse in the graveyard: each can be cast via escape, and the
  other copy can be one of the five exiled for the first.
- The five may include cards the player would rather keep; the choice is part of
  the cost and cannot be undone after the cast. There is no priority window
  during which an opponent can remove a chosen card before it is exiled.
- If a chosen card has an ability that triggers when it is exiled from the
  graveyard, that trigger goes on the stack after the spell is cast and can, for
  example, counter or alter the spell.
- If an effect replaces exile with a different zone (e.g., “exile it face down”
  or “put it on the bottom of your library instead”), follow the replacement; if
  the card no longer goes to exile, the escape cost may not be payable depending
  on the replacement's wording.
- If an effect prevents exiling cards from the graveyard, escape can't be used.
- If the spell is countered, the card goes to the graveyard and the five stay
  exiled; the card can be escaped again only if five other cards remain.
- If the spell is exiled from the stack (e.g., “exile target spell”), the card
  goes to exile, not the graveyard; the five stay exiled. It cannot be escaped
  from exile without a separate permission.
- If the spell resolves and a replacement effect would exile it instead of
  putting it into the graveyard, apply that replacement; it may not be
  graveyard-castable afterward.
- If the spell is copied, the copy is not cast and pays no escape cost; it draws
  for its controller. The copy's mana value is 2.
- If the spell is cast normally from hand, no cards are exiled; the escape
  ability is irrelevant.
- If another effect lets the player cast the card from the graveyard for its
  normal cost, the player may choose that instead; they are not forced to use
  escape. If both permissions apply, the player chooses one cost/permission; the
  costs don't combine.
- If the card is cast via escape under an effect that says “you may cast this
  card without paying its mana cost”, the player cannot also pay the escape
  cost; choose one alternative cost. If they choose “without paying”, the
  exile-five additional cost of escape does not apply because escape was not the
  chosen cost (unless the other permission separately imposes it).
- If the player has an effect “if you would cast a spell from your graveyard,
  exile it instead”, apply the replacement; the spell may be exiled rather than
  going to the graveyard after resolution, but the cast still happens.
- If the draw is replaced by “draw two cards”, the player draws two. If the draw
  is replaced by “exile the top card instead”, no card is drawn but the spell
  still resolves.
- If the player's library is empty, the draw attempt fails and the player loses
  as a state-based action after resolution.
- If the player is at 0 life, they would already have lost; no cast.
- If the spell is cast during an opponent's turn, it is an instant and legal.
- If the spell is cast with split second? It has none; other effects may grant
  it, but that doesn't change escape.
- If an effect gives the card flashback, the player has both escape and
  flashback permissions; choose one, pay that cost, and follow that ability's
  replacement (flashback exiles the card after resolution; escape does not).
- If the card is a commander (unusual for an instant), the command-zone tax does
  not apply to a graveyard cast, but any commander-specific replacement on
  leaving the graveyard/stack still follows the actual effect.
- If the graveyard contains a card with “can't be exiled” (e.g., a card with a
  static restriction), it can't be chosen for the cost; choose another or the
  cast is illegal.
- If a chosen card is a double-faced/split card, it is one card and exiles as
  one card; no special face choice is made by exiling it.

### Shared primitives needed

- **[new]** cast-from-graveyard permission and escape alternative cost, with a
  cast-mode/alternative-cost selector.
- **[new]** additional cost that selects exactly N other cards from a zone, with
  distinctness, “other” exclusion, legality checks, and atomic payment with no
  refunds.
- **[new]** cost modifiers applied to the mana portion of an alternative cost,
  and mana value kept independent of the cost paid.
- **[new]** graveyard→exile zone changes during casting, with leave-graveyard/
  exile triggers and replacement effects.
- **[new]** spell cast event from the graveyard (controller, source, mana value)
  and copy semantics for non-cast copies.
- **[partial]** draw exists; **[new]** draw replacement, empty-library loss and
  “whenever you draw” hooks in a spell-resolution context.
- **[new]** instant-speed priority/stack and a cast/counter/exile path; the
  current `StackItem` is a simplified card queue.
- **[new]** graveyard-selection UI and bot policy sharing the same legality
  function; no separate approximation for the bot.
- **[exists/partial]** mana-cost parsing and basic draw; the `{2}{U}` and normal
  `{1}{U}` costs are simple.

---

## 516. Mizzium Skin

- **scryfall_id:** `d9859344-4efc-4b87-a3fb-147e496cee68`
- **Mana cost / CMC:** `{U}` / 1
- **Type line:** Instant
- **Oracle text:**

> Target creature you control gets +0/+1 and gains hexproof until end of turn.
> Overload {1}{U} (You may cast this spell for its overload cost. If you do, change "target" in its text to "each.")

### Abilities, triggers, statics and choices

1. **Normal cast and target** — An instant with printed cost `{U}`, mana value 1,
   no other abilities besides the effect and overload. Normal mode requires
   exactly one target: a creature controlled by the spell's controller at the
   time targets are chosen. The target must still be a creature controlled by
   that player at resolution.
   - If the target leaves the battlefield, stops being a creature, changes
     controller (so it is no longer “you control”), gains shroud, gains
     protection from blue, phases out, or otherwise becomes an illegal target
     before resolution, the spell's only target is illegal and the spell does not
     resolve. No part of the effect happens.
   - Hexproof on the caster's own creature does not prevent the caster from
     targeting it (hexproof only stops opponents' spells/abilities). Ward does
     not trigger when the caster targets their own creature (ward triggers for
     spells/abilities an opponent controls). If the target is controlled by the
     caster, it is not an “opponent's” permanent for ward.
   - The target can be a token, a face-down creature, an animated permanent that
     is a creature, a creature with any other types, a commander, etc. It cannot
     be a noncreature permanent (Vehicle not crewed, artifact, enchantment, land
     without animation, planeswalker that isn't a creature).
2. **Effect: +0/+1 and hexproof until end of turn**
   - **+0/+1** is a layer 7c toughness modification: power unchanged, toughness
     increased by 1. It is applied with counters and other +/+ and −/− effects;
     it can keep a 0-toughness creature alive when the spell resolves before the
     next state-based-action check. It does not grant toughness to a noncreature
     permanent (if the target somehow stops being a creature before resolution,
     the target is illegal and the spell fizzles; if it stops being a creature
     after resolution, the +0/+1 remains on the object but has no effect until it
     becomes a creature again, if still within the duration).
   - **Hexproof** is a layer 6 ability grant until end of turn. The creature
     can't be the target of spells or abilities its controller's opponents
     control. It can still be targeted by its controller's own spells/abilities.
     It does not prevent non-targeted effects (board wipes, “each creature”
     effects, edicts, overloaded Mizzium Skin, combat damage, etc.). If the
     creature already has hexproof, the grant is redundant but harmless. If it
     has “hexproof from [quality]”, it has both; both apply. Hexproof is
     controller-relative: if the creature changes controllers, it protects it
     from the new controller's opponents, not from the new controller.
   - **Duration** ends during the cleanup step of the current turn. The effect is
     tied to the object. If the creature leaves the battlefield and returns, the
     returning object is new and does not have the bonus/hexproof. If the
     creature phases out, phasing does not remove the effect (phased-out
     permanents are treated as nonexistent, but the object is unchanged); if it
     phases back in the same turn, it still has the bonus/hexproof; if the turn
     ends while phased out, the effect expires. If the creature changes
     controllers, the bonus/hexproof remain on the object until end of turn
     (the effect was created for that object; control changes do not remove it).
     If the creature is a token, the same; if the token leaves, it ceases to
     exist and the effect is irrelevant.
   - If the creature stops being a creature after resolution (due to an external
     effect), the +0/+1 has no effect while it is not a creature, but the
     hexproof ability can remain on the noncreature permanent and still function
     (hexproof is not restricted to creatures). If it becomes a creature again
     before end of turn, the +0/+1 applies again. Implementations must not delete
     the effect merely because the type changed.
3. **Overload `{1}{U}` — alternative cost and text change**
   - While casting, the controller may pay `{1}{U}` instead of `{U}`. This is an
     alternative cost; it cannot be combined with another alternative cost. Cost
     modifiers (generic reductions/increases, additional costs) apply to the
     overload cost. The printed mana value on the stack remains 1, even if
     overload was paid; this matters for mana-value counters and for Zaffai
     (mana value 1, so only the scry if it triggers).
   - If overload is paid, the spell's text changes by replacing the word
     “target” with “each.” The effect becomes: “Each creature you control gets
     +0/+1 and gains hexproof until end of turn.” The spell now has **no
     targets**. This is a text-changing (layer 3-like) effect on the spell, not a
     choice of new targets.
   - Overloaded resolution: no targets, so target legality, hexproof, shroud,
     protection, ward and “can't be targeted” are all irrelevant. It affects
     each creature the spell's controller controls as it resolves. The set is
     determined at resolution: creatures that entered after the spell was cast
     but before it resolves are included; creatures that enter after resolution
     are not. If the controller controls no creatures, the spell still resolves
     and does nothing; it is not countered for lack of targets.
   - Each affected creature gets +0/+1 and gains hexproof until end of turn. The
     affected set is fixed at resolution: a creature that later changes
     controllers keeps the bonus/hexproof (the effect was applied to that
     object), and a creature that enters later does not get it. If a creature
     leaves and returns, the new object is not affected.
   - Because the overloaded spell has no targets, it can be cast even when the
     controller has no creatures, and it cannot be stopped by hexproof/shroud/
     protection/ward on those creatures. A creature with protection from blue is
     still affected (protection prevents targeting and damage, not non-targeted
     effects). A creature with shroud is still affected. A creature with
     “can't be the target of spells or abilities” is still affected. This is the
     key contrast with the normal mode.
   - If overloaded Mizzium Skin is copied, the copy copies the spell's text and
     mode: it is also an “each” spell with no targets, and it affects each
     creature controlled by the copy's controller. The copy is not cast and no
     overload cost is paid. If the original was normal, the copy is normal and
     its controller chooses new targets for the copy (subject to the copy's
     target legality; if no legal target, the copy doesn't resolve). A copy
     cannot switch a normal spell to overloaded or vice versa.
4. **Choices and seat parity** — **H** chooses normal vs overload, the target
   (normal), and the mana payment. **B** must evaluate both modes: normal to
   protect one key creature cheaply, overload to protect the team or to bypass
   hexproof/shroud/protection and avoid being blown out by a target-removal
   response. Both use the same cost/mode/target/effect resolver. The bot must
   also respect hexproof granted to the human's creatures when choosing its own
   targeted spells, and vice versa.

### Edge cases

- Target changes controller before resolution: normal mode fizzles (no longer
  “you control”). Overloaded mode is unaffected because it has no target; the
  set is determined by control at resolution.
- Target gains protection from blue in response: normal mode fizzles (the target
  is illegal at resolution); overloaded mode still affects it if the caster
  controls it (no targeting).
- Target gains shroud in response: normal fizzles; overloaded still affects it.
- Target becomes a noncreature before resolution: normal fizzles; overloaded
  does not include it (it is not a creature you control at resolution), so it
  gets neither +0/+1 nor hexproof. If it becomes a creature before resolution,
  normal could not have targeted it at cast, but overloaded includes it if the
  caster controls it at resolution.
- Target is a Vehicle that is not a creature at cast: normal is illegal;
  overloaded doesn't affect it until/unless it is a creature at resolution.
- Target is a face-down creature: legal; it gets +0/+1 and hexproof. If it is
  turned face up later, it keeps the effects (same object).
- Target is a token: legal; effects apply; if it leaves, it ceases to exist.
- Target is a commander: no special; hexproof/+0/+1 apply.
- Target has “hexproof from blue”: if it is the caster's own creature, the caster
  may still target it (hexproof only applies to opponents); if it somehow
  prevents the caster too (e.g., a custom restriction), follow that text.
- Target has protection from blue: even the caster cannot target it with a blue
  spell; normal mode is illegal at cast. Overloaded mode can affect it because
  protection doesn't stop non-targeted effects.
- Ward: only opponents' spells/abilities trigger it; the caster targeting their
  own creature does not pay ward. If the target is somehow controlled by another
  player (not legal under “you control”), no normal cast.
- The +0/+1 can save a creature with 0 toughness. If a −1/−1 counter or other
  effect is applied in response, apply layers and state-based actions after the
  spell resolves. If a set-toughness effect (layer 7b) sets toughness to 0, the
  +0/+1 (7c) applies afterward and can make it 1; if a switch effect (7d)
  applies, apply the layer order correctly.
- If the creature has “toughness becomes 0” and the spell resolves, the layer
  order matters; do not compare the printed toughness only.
- Overloaded mode with no creatures: legal, resolves, does nothing. Normal mode
  with no creatures: cannot be cast (no legal target).
- Overloaded mode with one creature: legal and affects it; it is usually worse
  than normal only because of cost, but it bypasses targeting restrictions.
- If the spell is countered, no effect; if the target is illegal at resolution,
  normal mode does not resolve; overloaded mode has no target and will resolve
  unless countered.
- If the spell is copied, mode and targets copy as described; a copy of an
  overloaded spell affects the copy controller's creatures, not the original
  caster's.
- If an effect changes the target of a normal Mizzium Skin to a different
  creature the caster controls, legal; if to a creature they don't control, the
  spell's target is illegal and it fizzles (the effect requires “you control”).
- If an effect says “change the target” of an overloaded Mizzium Skin, it has no
  targets and the effect can't change anything.
- If the creature has shroud and the player casts normal mode: illegal at cast.
  Overloaded mode: legal and affects it.
- If the creature has “can't gain hexproof” or “hexproof doesn't apply”, follow
  that effect; the +0/+1 may still apply.
- If the creature is a battle that became a creature, it can be targeted and
  affected; if it stops being a creature, normal fizzles.
- If the creature is a planeswalker that became a creature, same.
- If the creature is a melded/multi-card permanent, it is one permanent; apply
  the effect once. If it leaves, all its cards leave.
- If the spell is cast during combat, the +0/+1 can change whether a creature
  survives damage; hexproof can stop a later removal spell. Tapping/attacking is
  unaffected.
- If the turn ends, the effects expire simultaneously; a creature whose
  toughness drops to 0 as a result dies, and dies/leaves triggers happen.

### Shared primitives needed

- **[new]** overload alternative cost plus mode-aware text replacement
  (“target” → “each”), with the overloaded spell tracked as no-target.
- **[new]** no-target “each creature you control” resolution whose affected set
  is fixed at resolution, plus correct behavior with zero creatures.
- **[new]** layer 6 keyword grant (hexproof) with until-end-of-turn expiry,
  controller-relative targeting, and persistence through control/type changes
  and phasing.
- **[new]** layer 7c +0/+1 with interaction with counters, 7b set-P/T, 7d
  switch and type changes.
- **[new]** target legality at cast and resolution for creature + control +
  hexproof/shroud/protection (color/quality/source) + ward + phasing, with a
  targeted-spell fizzle gate.
- **[new]** copy semantics for spell modes and targets; a copy of an overloaded
  spell is no-target, a copy of a normal spell chooses new targets.
- **[new]** shared H/B mode/target selection and mana payment; the bot must use
  the same legality and effect resolver, not a separate approximation.
- **[exists/partial]** mana-cost parsing and basic P/T; **[new]** the layer and
  targeting pieces above.

---

## 517. Catapult Master

- **scryfall_id:** `544df614-277e-43dd-8611-3ec1e1747f57`
- **Mana cost / CMC:** `{3}{W}{W}` / 5
- **Type line:** Creature — Human Soldier
- **Power/toughness:** 3/3
- **Oracle text:**

> Tap five untapped Soldiers you control: Exile target creature.

### Abilities, triggers, statics and choices

1. **Characteristics** — A 3/3 white Human Soldier creature with mana value 5;
   not legendary. It can attack and block, has summoning sickness, and has no
   keyword abilities. It is itself a Soldier, so it can be one of the five
   Soldiers tapped for its own ability (if untapped).
2. **Activated ability — cost: “Tap five untapped Soldiers you control”**
   - This is an activated ability with a non-mana cost and no tap symbol. It can
     be activated any time the controller has priority, on any turn, at instant
     speed, including during combat and while spells/abilities are on the stack.
     It uses the stack and can be responded to or countered (e.g., Stifle).
   - The cost is exactly five distinct, untapped permanents with the Soldier
     subtype controlled by the activating player. “Soldiers” is a subtype
     predicate, not a name or text match. Normally these are creatures, but any
     permanent with the Soldier subtype (including an animated/enchanted/
     mutated permanent) qualifies if it is untapped and controlled by that
     player; a noncreature permanent with the Soldier subtype can still be
     tapped, though such cases are exotic. Tokens with the Soldier subtype count.
     A permanent that is a Soldier only while a condition holds is checked at
     activation time.
   - The five must be distinct; the same permanent cannot be tapped twice. Each
     must be untapped at activation. If fewer than five legal Soldiers exist, the
     ability can't be activated. A Soldier with “can't be tapped” (e.g., “this
     permanent can't become tapped”) can't be used. “Doesn't untap during your
     untap step” does not prevent tapping it now; “already tapped” does.
   - **No tap-symbol/summoning-sickness rule:** because the cost does not contain
     `{T}` or the untap symbol, the source does not need to have been under its
     controller's control since their most recent turn began. Catapult Master can
     be activated the turn it enters (if it is not one of the tapped Soldiers, or
     if it is untapped and is one of them). The five Soldiers can include
     summoning-sick creatures; summoning sickness only prevents attacking and
     activating abilities whose cost has the tap symbol. This is a common bug:
     do not call `canActivateTapAbility` for this ability's Soldiers or require
     the source to be untapped.
   - Tapping the five is a cost and is paid before the ability is put on the
     stack. If the ability is countered or its target becomes illegal, the
     Soldiers stay tapped; there is no refund. If a Soldier leaves the
     battlefield in response, the cost was already paid; the ability still
     resolves (subject to its target).
   - Tapping a Soldier for the cost can trigger “when this becomes tapped”
     abilities. Those triggers go on the stack after the ability is put on the
     stack, so they resolve before the exile ability. They can remove the
     source, the target, or otherwise alter the game. Static “if this would
     become tapped, instead...” replacements must be honored; if they prevent a
     Soldier from becoming tapped, that Soldier can't be used to pay the cost.
   - If a Soldier is an attacking/blocking creature and is untapped, it can be
     tapped for the cost. Tapping an attacker does not remove it from combat
     (unless the ability or another effect does); tapping a blocker does not
     remove it from combat either. If the creature is already tapped, it can't
     be used.
3. **Target: “target creature”**
   - Exactly one required target. It can be any creature, controlled by anyone,
     including the ability's controller and including Catapult Master itself. It
     must be a creature at target selection and again at resolution.
   - If the target leaves the battlefield, stops being a creature, phases out,
     gains shroud, gains protection from white (the source is white), gains
     protection from creatures (the source is a creature), or otherwise becomes
     an illegal target before resolution, the ability's only target is illegal
     and the ability does not resolve.
   - Hexproof: if the target is controlled by an opponent of the ability's
     controller, hexproof prevents targeting; if it is controlled by the
     ability's controller, that player may target their own hexproof creature
     (hexproof only stops opponents). “Hexproof from white” similarly only stops
     opponents' white spells/abilities; targeting your own is legal. Shroud
     stops all targeting.
   - Protection: protection from white stops a white source's ability from
     targeting it, even if the controller is the same player; protection from
     creatures stops a creature source's ability from targeting it; protection
     from [quality] applies if Catapult Master has that quality (it is a white
     Human Soldier creature). If the target gains protection in response, the
     ability fizzles.
   - Ward: if the target is controlled by an opponent and the ability is
     controlled by an opponent of that player, ward triggers on becoming the
     target; if the ward cost isn't paid, the ability is countered and no exile
     happens. If the target is your own, ward does not trigger. Ward is not a
     target-legality check; resolve its trigger/counter behavior.
   - If the target is a planeswalker or battle that is not a creature, illegal.
     If it is a creature due to an animation/crew effect, legal while it is a
     creature; if the animation ends before resolution, illegal.
4. **Resolution: exile target creature**
   - Move the target permanent from the battlefield to exile. This is exile, not
     destruction, not sacrifice, not damage. Indestructible does not prevent it;
     regeneration does not replace it; “can't be destroyed” doesn't help.
     Effects that replace exile (“if it would be exiled, instead...”) apply; if
     the permanent can't be exiled, the instruction does nothing. If the target
     is a token, it is exiled and then ceases to exist; there is no card in
     exile.
   - If the target is a commander, its owner may choose to put it into the
     command zone instead of exile (commander replacement). This is the owner's
     choice even when an opponent controls the ability and even if the owner is
     not the ability's controller. If redirected, it still leaves the
     battlefield (leaves-the-battlefield triggers fire; “dies” does not). The
     ability's controller does not choose.
   - Exiling is a leaves-the-battlefield event: leaves triggers fire, “dies”
     triggers do not, and “when this is exiled” triggers fire. If the permanent
     is a melded/multi-card permanent, all its cards move together per the
     meld rules; handle multi-card permanents as one object.
   - If the target is a creature with a “when this becomes the target of a
     spell or ability” trigger, that trigger resolves before the ability (it is
     put on the stack above the ability after activation). It can remove the
     target, the source, or otherwise change the outcome.
   - If the ability is countered (Stifle), no exile; the five Soldiers stay
     tapped. If the target is illegal at resolution, the ability does not
     resolve; the Soldiers stay tapped. If the ability is copied, the copy's
     controller chooses a new target (subject to the copy rules); the copy
     doesn't pay the tap cost and exiles independently. The copy can resolve even
     if the original source has left the battlefield.
5. **Choices and seat parity** — **H** selects exactly five untapped Soldiers
   (a multi-select with distinctness and legality) and one target creature, then
   confirms; the UI must show which permanents are legal and why others are not
   (tapped, not a Soldier, not controlled). **B** must evaluate the cost (tapping
   five Soldiers, often including valuable blockers/attackers) against the
   target value, choose the five and the target, and use the same cost/target
   resolver. Neither seat may activate with fewer than five, duplicate a
   Soldier, require the source to be untapped, or apply summoning sickness to the
   tap cost.

### Edge cases

- Catapult Master is tapped: it can still activate if it is not one of the five
  and there are five other untapped Soldiers. If it is one of the five, it must
  be untapped.
- Catapult Master is one of the five and also the target: it is tapped to pay
  the cost, then exiled when the ability resolves. Legal.
- Catapult Master entered this turn: no summoning sickness restriction on this
  ability; it can be one of the five and can activate the turn it enters.
- A Soldier entered this turn: can be tapped for the cost despite summoning
  sickness.
- Exactly five Soldiers: all are consumed. Six: choose any five. More: choose
  five.
- A non-Soldier creature can't be used; a Soldier token can. A permanent that
  is a Soldier but not a creature is a corner case: use the subtype predicate
  and untapped/control, not a creature-only filter, unless the rules text is
  interpreted as requiring creatures. The safe implementation is “permanent with
  the Soldier subtype”; this covers all normal cards and is more correct.
- A Soldier with “can't be tapped” or a replacement that prevents tapping can't
  be used; if the player selects it, the cost is illegal. A Soldier that is
  already tapped can't.
- A Soldier that is also a land/artifact/enchantment can be tapped for the cost
  (tapping a land as a cost doesn't produce mana).
- A phased-out Soldier is treated as nonexistent and can't be used; a face-down
  creature has no subtypes and is not a Soldier unless the face-down rules give
  it a subtype (they don't; it's a 2/2 colorless creature with no types beyond
  creature).
- If one of the five has a “when this becomes tapped” trigger that removes the
  target, the ability fizzles; if it removes Catapult Master, the ability still
  resolves (source not needed); if it removes another Soldier, the cost was
  already paid.
- If the target is an opponent's creature with hexproof, illegal. If it's your
  own hexproof creature, legal. If it's an opponent's creature with “hexproof
  from white”, illegal (the ability is white and controlled by an opponent).
  Shroud always illegal. Protection from white/creatures always illegal,
  including your own creature; this is a common bug.
- If the target gains protection from white in response, fizzle; if it gains
  hexproof in response and is an opponent's, fizzle; if it gains shroud, fizzle.
- Ward on an opponent's target: pay or the ability is countered; tapped Soldiers
  stay tapped. Ward on your own target: no trigger.
- If the target leaves the battlefield in response (sacrificed, blinked,
  bounced), fizzle; no exile. If it phases out, treated as nonexistent; fizzle.
- If the target is a token, exile it; it ceases to exist. If it is a token
  commander (unusual/not normally possible), apply the commander rules only if
  it is actually a commander; a token copy of a commander is not a commander by
  default.
- If the target is a commander, the owner may redirect to the command zone;
  leaves triggers fire but dies does not. The ability's controller does not
  choose.
- If the target has “if this would leave the battlefield, exile it instead”,
  it's exiled anyway; no dies. If it has “if this would be exiled, return it to
  the battlefield instead”, apply the replacement.
- If the target has indestructible, exile still works. If it has “can't be
  exiled”, the instruction does nothing or is replaced per its text.
- If the target is a melded permanent, exile all its cards as one object; if it
  is a double-faced/split card, exile the card; no transformation.
- If the target is an attacking creature, exiling it removes it from combat; its
  combat damage is not dealt; attack triggers already triggered. If it is a
  blocking creature, removing it can change combat damage: the attacker remains
  blocked (it does not become unblocked), so without trample it deals no damage
  to the player; with trample, assign damage as if no blockers remain (all to the
  player) per the combat rules. If all blockers are removed, the attacker is
  still blocked; do not mark it unblocked.
- If the ability is activated before blockers are declared, tapping a potential
  blocker means it can't block later (unless it untaps); legal.
- If the ability is activated during the declare blockers step after blockers are
  declared, tapping a blocker doesn't remove it from combat; exiling it does.
- If the ability is activated in response to a spell, priority/stack order; the
  ability can exile a creature before the spell resolves.
- If a Soldier used for the cost is also a “when this dies” creature and it is
  exiled as the target, no dies trigger (exile); leaves/exile triggers only.
- If the ability is copied, the copy doesn't pay the tap cost and resolves
  independently; its controller chooses a new target if required by the copy
  rules. If the original target is illegal, the original fizzles but the copy can
  still resolve.
- If the source leaves the battlefield after activation, the ability still
  resolves; if the source is one of the five and is exiled as the target, the
  source is gone but the ability resolves.
- If the ability is activated with no legal target, it can't be activated; the
  target is required.
- If the player has an effect that reduces activated-ability costs, apply it to
  the mana cost if any; this ability has no mana cost, so only the tap cost
  matters.
- If a Soldier is a token copy of a creature, it has the Soldier subtype only if
  the copied card does; use the current characteristics.

### Shared primitives needed

- **[new]** activated abilities with arbitrary non-mana costs and a cost paid
  before the ability goes on the stack.
- **[new]** multi-permanent tap cost: choose exactly five distinct untapped
  permanents matching a subtype/control filter, with legality checks and atomic
  payment.
- **[new]** explicit no-tap-symbol exemption from summoning sickness; the
  current `canActivateTapAbility` is only for `{T}` abilities and must not be
  applied here.
- **[new]** “when this becomes tapped” trigger events from cost payment and
  their stack ordering.
- **[new]** target legality at activation and resolution: creature, control
  irrelevant, hexproof/shroud/protection (quality/color/source)/ward/phasing,
  and a fizzle gate.
- **[new]** exile action with commander zone redirect, replacement effects,
  token cease-to-exist, melded/multi-card permanents, and leaves/exile triggers
  (but not dies).
- **[new]** ability copying/countering, source leaving, and the stack/priority
  model; the current `StackItem` is a simplified card queue.
- **[new]** combat integration: tapping attackers/blockers, removal from combat,
  “still blocked” semantics, and trample interaction.
- **[new]** Soldier subtype predicate and token/animated/face-down handling.
- **[new]** shared H/B cost/target selection; the bot must evaluate which five
  Soldiers to tap and which creature to exile.
- **[exists/partial]** mana parsing, P/T and basic combat; the card's own body
  and `{3}{W}{W}` cost are simple.

---

## 518. Benefaction of Rhonas

- **scryfall_id:** `dc98fcdd-8482-4462-ab71-935cea48e409`
- **Mana cost / CMC:** `{2}{G}` / 3
- **Type line:** Sorcery
- **Oracle text:**

> Reveal the top five cards of your library. You may put a creature card and/or an enchantment card from among them into your hand. Put the rest into your graveyard.

### Abilities, triggers, statics and choices

1. **Cast timing and targets** — A sorcery with cost `{2}{G}`, mana value 3. It
   has no targets. It can normally be cast only during its controller's main
   phase while the stack is empty (sorcery timing). An effect that lets sorceries
   be cast as though they had flash changes the timing but not the effect. If it
   is countered, none of the reveal/choose/move instructions happen.
2. **Reveal the top five cards** — On resolution, reveal the top five cards of
   the controller's library to all players. If the library has fewer than five
   cards, reveal all of them; if it has zero, reveal nothing. Revealing is
   mandatory, public and simultaneous; the cards stay in the library until they
   are moved. The top card is the first of the five, but the reveal itself does
   not reorder them. Reveal events/triggers (e.g., “whenever a card is revealed”)
   apply.
3. **Choose “a creature card and/or an enchantment card”** — From the revealed
   cards, the controller may put up to two cards into their hand, subject to:
   - At most one card chosen as “a creature card” and at most one card chosen as
     “an enchantment card.”
   - The two choices must be distinct cards. A single card that is both a
     creature and an enchantment can be chosen once, as either the creature card
     or the enchantment card, but not twice and not as both. If two different
     cards are each both creature and enchantment, both can be chosen (one as
     the creature slot, the other as the enchantment slot).
   - You may choose zero, one, or two cards. The choice is optional (“may”).
     You cannot choose two creature-only cards, two enchantment-only cards, or
     the same card twice.
   - “Creature card” and “enchantment card” are card types, not subtypes and not
     words in rules text. A card qualifies if its type line (the applicable face)
     contains the creature card type or the enchantment card type. A card with
     only the Wurm creature subtype but no creature card type (e.g., a kindred
     card) is not a creature card. An artifact creature qualifies as a creature
     card; an enchantment creature qualifies as both; a land creature qualifies
     as a creature card; an enchantment land qualifies as an enchantment card.
   - Multi-face cards: use the face that is face up in the library (normally the
     front face). A modal double-faced card with a creature front and a
     noncreature back is a creature card; the back face's types do not count
     while it is in the library. A transforming double-faced card uses its front
     face. A split card's combined characteristics/faces must be handled by the
     card-face model; do not use a naive substring of `type_line`. Adventure
     cards use the creature face while in the library. Meld cards are handled as
     their physical card faces.
   - The choice is made from the revealed set; cards not chosen (including
     qualifying cards) go to the graveyard. There is no “may reveal” or “may
     choose not to reveal”; only the hand choice is optional.
4. **Move the chosen cards and the rest** —
   - Put the chosen cards into their owner's hand (the controller's hand; the
     controller owns their library). This is a library→hand move.
   - Put every other revealed card into its owner's graveyard. This includes
     nonchosen qualifying cards and all nonqualifying cards. The chosen cards are
     removed from the revealed set first; the rest move as a group. If graveyard
     order matters, the controller/owner chooses the order for the simultaneous
     group (or the engine uses a deterministic order consistent with the rules).
   - Replacement effects apply to each move: if a card would be put into hand,
     an effect that replaces that move applies; if a card would be put into a
     graveyard (e.g., Rest in Peace: “if a card would be put into a graveyard,
     exile it instead”), it goes to exile instead; if a card would be put on the
     bottom of the library instead, follow the replacement. A card moved
     elsewhere is not in the graveyard and does not trigger graveyard events
     that require it to be put into the graveyard, unless the replacement's own
     events say otherwise.
   - Zone-change triggers apply: “when this card is put into a graveyard from
     your library”, “when this card is exiled”, “when you put a card into your
     hand”, etc. They go on the stack after the spell finishes resolving.
   - The spell itself goes to the graveyard after resolution (sorcery), subject
     to replacements.
5. **Choices and seat parity** — **H** needs a reveal modal that shows exactly
   the top five (or fewer), with selectable “creature” and “enchantment” slots,
   enforces distinctness and the same-card-only-once rule, allows zero/one/two,
   and shows that the rest will go to the graveyard. **B** must choose optimally
   under the same legality: it must not select two creatures, two enchantments,
   or the same card twice, and it must evaluate the graveyard consequence
   (including its own graveyard triggers) and the value of each card. Both seats
   use the same selection-legality function. There is no hidden choice for the
   bot and no separate human-only rule.

### Edge cases

- A single card that is both creature and enchantment (an enchantment creature)
  can be chosen once, not twice. Choosing it as the creature slot means the
  enchantment slot is still empty; choosing it as the enchantment slot means the
  creature slot is still empty.
- One enchantment creature plus one creature-only card: you may choose the
  enchantment creature as the enchantment and the creature-only as the creature
  (two cards), or the enchantment creature alone as either, or the creature-only
  alone. You may not choose the creature-only as an enchantment.
- Two enchantment creatures: you may choose both (one as creature, one as
  enchantment), or one, or neither.
- One creature-only and one enchantment-only: you may choose both.
- Three creature-only cards: choose at most one.
- Zero chosen: all five (or all revealed) go to the graveyard. This is legal and
  can be strategically correct for graveyard decks.
- Fewer than five cards in library: reveal all; the same choice rules apply; all
  unchosen go to graveyard. Zero cards: reveal nothing, choose nothing, put
  nothing into the graveyard; the spell still resolves and goes to the
  graveyard.
- A card with “creature” in its name or rules text but not its card type is not
  a creature card; use card types, not text or subtypes.
- An artifact creature is a creature card; an artifact enchantment is an
  enchantment card; an artifact creature enchantment is both.
- A land creature (e.g., Dryad Arbor) is a creature card. An enchantment land is
  an enchantment card. A land that is not a creature or enchantment does not
  qualify.
- A kindred/tribal card with a creature subtype is not a creature card unless it
  also has the creature card type. Do not match the subtype alone.
- A modal double-faced card in the library has only its front face's
  characteristics. If the front is a creature and the back is an enchantment,
  it is a creature card, not an enchantment card, while in the library. If the
  front is an enchantment and the back a creature, it is an enchantment card.
  A transforming double-faced card uses its front face. A split card needs a
  face-aware predicate; a naive `type_line.includes('creature')` can be wrong
  for multi-face cards.
- If a revealed card has a “when this card is revealed” trigger, it triggers.
  If it is then put into the graveyard, its graveyard trigger also triggers; the
  controller orders their own triggers.
- If a card is put into the graveyard and a replacement exiles it instead, it did
  not go to the graveyard; follow the replacement's events. If a replacement
  puts it on the bottom of the library, it is not in hand or graveyard.
- If a card would be put into hand and a replacement exiles it instead, it is
  not in hand; the other choices still happen. If a card can't be put into hand
  (e.g., “you can't put cards into your hand”), the instruction does nothing for
  that card; it should go to the graveyard as part of “the rest” unless the
  replacement says otherwise.
- If the spell is copied, the copy's controller reveals the top five of their
  own library and makes their own choice; the copy is not cast, but it resolves
  independently. A copy controlled by a different player uses that player's
  library/hand/graveyard.
- If the spell is cast with “without paying its mana cost” or from a graveyard/
  exile via another effect, the effect is the same.
- If the spell is countered, no reveal and no moves; no triggers from the reveal.
- If an effect says “you may reveal the top five; if you do, ...” and interacts
  with the reveal, the reveal is still mandatory here; apply the other effect.
- If the library is manipulated during resolution by a replacement, the
  revealed set may change; resolve the actual replacement and then choose from
  the resulting set. No player gets priority mid-resolution.
- If a chosen card is a “miracle” card, miracle triggers on draw, not on being
  put into hand from the library by this spell; it does not trigger.
- If a card has madness, it triggers on discard, not on being put into the
  graveyard from the library; it does not trigger.
- If a card has dredge, it replaces a draw, not this move; it does not apply.
- If the player has “ Rest in Peace”-style effect, the rest are exiled instead of
  put into the graveyard; the chosen cards still go to hand unless another
  replacement changes that.
- If the player has “Wheel of Sun and Moon”-style effect (“if a card would be put
  into your graveyard, reveal it and put it on the bottom of your library
  instead”), the rest go to the bottom instead; no graveyard triggers.
- If the player's hand size is over the maximum, nothing is discarded until the
  cleanup step; the cards stay in hand for now.
- If the spell is cast during a main phase with an empty stack but an effect
  grants flash, it is legal; the sorcery timing restriction is the only timing
  rule.
- If the player controls an effect that says “if you would draw a card, instead
  reveal the top card...”, it does not apply: this is not a draw.
- If the top five include a card that is both creature and enchantment and the
  player wants two cards, they can choose that card plus a different card that
  fills the other slot only if the different card is a creature or enchantment
  as appropriate. Example: one enchantment creature and one enchantment-only:
  choose the enchantment creature as the creature slot and the enchantment-only
  as the enchantment slot. Choose the enchantment creature as the enchantment
  slot and the enchantment-only cannot fill the creature slot, so only one card.
  This is a subtle legality case.

### Shared primitives needed

- **[new]** reveal-top-N with public reveal, fewer-than-N handling, reveal
  events, and a stable revealed set for selection.
- **[new]** card-type predicate by actual card type (creature/enchantment), with
  a card-face model for MDFC, transforming DFC, split, adventure and meld; do
  not use text/subtype substring matching.
- **[new]** “choose up to one from category A and up to one from category B”
  selection with distinct-object constraint, same-card-only-once, optional
  zero/one/two, and a shared legality function for both seats.
- **[new]** library→hand and library→graveyard moves, simultaneous “rest”
  group, replacement effects, graveyard/exile/hand triggers, and library order.
- **[new]** spell copy resolution and per-copy controller/library.
- **[new]** sorcery timing and priority; the current `canPlayCardNow` has a basic
  sorcery check but no full stack/priority model.
- **[new]** reveal/selection UI and bot policy sharing the legality function.
- **[partial]** library search modal exists for land/tutor flows, but not a
  reveal-five selection; **[new]** the specific two-slot choice.
- **[exists/partial]** mana-cost parsing and basic graveyard zone moves; the
  `{2}{G}` cost is simple.

---

## 519. Chief Engineer

- **scryfall_id:** `8c67872b-f375-42b9-b81c-3c8c52c0c24e`
- **Mana cost / CMC:** `{1}{U}` / 2
- **Type line:** Creature — Vedalken Artificer
- **Power/toughness:** 1/3
- **Oracle text:**

> Artifact spells you cast have convoke. (Your creatures can help cast those spells. Each creature you tap while casting an artifact spell pays for {1} or one mana of that creature's color.)

### Abilities, triggers, statics and choices

1. **Characteristics** — A 1/3 blue Vedalken Artificer creature with mana value 2;
   not legendary and not an artifact. It can attack and block, has summoning
   sickness, and has no keyword abilities. Its only rules content is the static
   ability below.
2. **Static ability: “Artifact spells you cast have convoke.”**
   - This is a continuous static ability that functions while Chief Engineer is
     on the battlefield and controlled by the player. It does not use the stack,
     does not trigger, is not optional, and cannot be responded to. It grants the
     convoke keyword ability to artifact spells that player casts during the
     casting process.
   - “Artifact spells” means spells with the artifact card type at the time they
     are cast: artifact creature spells, noncreature artifact spells, colored
     artifacts, artifact spells with additional types (e.g., artifact
     enchantment), and artifact spells cast from any zone (hand, graveyard via
     an effect, exile, command zone, etc.). It does not apply to nonartifact
     spells, even if they mention artifacts, are cast by an artifact source, or
     have artifact-related text. It does not apply to copies of spells: copies
     are not cast, so they never have convoke from this ability and can't use
     convoke to pay a cost.
   - “you cast” means the controller of Chief Engineer at the time of casting. If
     an opponent controls Chief Engineer, their artifact spells get convoke, not
     yours. If control changes, the new controller's artifact spells get it; the
     old controller's do not. If Chief Engineer leaves the battlefield or phases
     out, the grant ends; if it enters or phases in, the grant begins. If it is
     face down, it has no abilities and does not grant convoke. If it is a copy
     or token copy of Chief Engineer, it grants convoke. Multiple Chief Engineers
     are redundant: convoke is a keyword ability; having it twice does not let
     the player tap a creature twice or produce extra mana.
   - The grant applies at the moment of casting. Once the spell is cast (costs
     paid, spell on the stack), removing Chief Engineer does not undo the
     convoke payment or retroactively remove the spell. Granting convoke to a
     spell already on the stack is too late; convoke is used while paying costs.
     If Chief Engineer is sacrificed as an additional cost to the same spell,
     the engine should snapshot the grant at the start of casting and apply the
     actual rules timing; this is an exotic corner.
   - If the artifact spell is itself a copy or a token-copy spell, it is not
     cast; no convoke. If the spell is cast via an alternative cost (e.g., an
     artifact with evoke/escape/overload), it is still an artifact spell the
     player casts, so it has convoke; convoke can pay the mana portion of that
     alternative cost. The printed mana value is unchanged.
   - If the artifact spell is cast without paying its mana cost, convoke is
     unnecessary for the mana cost; if the spell has additional mana costs, the
     convoke rules can apply to those only if the spell is being cast and has
     convoke (the engine should handle the total cost).
3. **Convoke payment rules** — While casting an artifact spell with convoke, the
   player may tap any number of untapped creatures they control. Each creature
   tapped this way pays for `{1}` or one mana of that creature's color:
   - **Color:** a monocolored creature pays one mana of its color. A
     multicolored creature pays one mana of any one of its colors (not one of
     each). A colorless creature (including a devoid creature, an artifact
     creature with no color, or a face-down creature) pays `{1}` generic; it has
     no color, so it cannot pay a colored pip or `{C}`.
   - **Generic and colored:** the payment can cover generic `{1}` or one matching
     colored pip. For `{2}{U}`, a blue creature can pay `{U}` or `{1}`; a green
     creature can pay only `{1}` (not `{U}`); two colorless creatures can pay
     `{2}`. For a multicolored cost `{G}{W}`, a green-white creature can pay
     either one of the two pips (one creature pays one mana), not both; another
     creature must pay the other.
   - **Colorless `{C}`:** `{C}` is colorless mana, not generic. A colorless
     creature's convoke pays `{1}`, not `{C}`; therefore convoke cannot pay a
     `{C}` requirement. Pay `{C}` from the mana pool with colorless mana.
   - **Hybrid:** for `{G/U}`, a green creature can pay `{G}`, a blue creature
     `{U}`, and a green-blue creature either. For `{2/G}`, a green creature can
     pay `{G}`; otherwise two generic payments (from two creatures) can cover
     the `{2}`. Apply the normal hybrid payment rules.
   - **Phyrexian:** for `{U/P}`, a blue creature can pay `{U}`; convoke cannot
     pay the 2-life alternative. If no blue creature is available, the player may
     pay `{U}` from the pool or 2 life as normal.
   - **`{X}`:** `{X}` is generic; convoke's `{1}` payments can cover it.
   - **Additional costs:** convoke can pay mana portions of the total cost,
     including additional mana costs; non-mana additional costs (sacrifice,
     discard, exile) must be paid separately. The player chooses the order of
     cost payment; the same creature can't be used for two payments if it
     becomes tapped after the first. For example, if a spell requires “tap an
     untapped artifact you control” as an additional cost and convoke, tapping
     the artifact for the additional cost first makes it unavailable for
     convoke, and vice versa. The engine must expose a legal payment order or
     validate the combined cost.
   - **Cost reduction/increase:** apply cost reductions and increases to the
     total mana cost first; convoke pays the remaining cost. Convoke itself is
     not a cost reduction; it is a payment method.
   - **Commander tax:** if an artifact spell is a commander cast from the command
     zone, the tax is part of the total cost; convoke's generic payments can
     cover it.
   - **Tapping:** creatures must be untapped and controlled by the caster.
     Summoning sickness does not prevent convoke (it is not a `{T}` ability), so
     creatures that entered this turn can be tapped. Already-tapped creatures
     can't; a creature with “can't be tapped” can't; a phased-out creature is
     treated as nonexistent and can't; a face-down creature is a creature and
     can be tapped (it has no abilities, but convoke doesn't require any); a
     token can; a creature with “doesn't untap” can be tapped if untapped; a
     creature with shroud/hexproof/protection can be tapped (convoke does not
     target).
   - **Triggers from tapping:** tapping a creature for convoke is a cost and can
     trigger “when this becomes tapped” abilities. Those triggers go on the
     stack after the spell is cast; if a tapped creature has a mana ability, it
     resolves immediately as a mana ability. A trigger that sacrifices the
     creature still resolves after the spell is cast; the spell remains cast.
   - **No overpayment profit:** convoke payments pay the cost; they do not add
     mana to the pool. The engine should let the player tap exactly the needed
     creatures (or treat excess as wasted, not as mana). A creature can't be
     tapped twice for two convoke instances.
   - **Combat:** an untapped attacking creature with vigilance can be tapped for
     convoke and remains attacking; an untapped blocking creature can be tapped
     and remains blocking. Tapping doesn't remove a creature from combat. A
     tapped creature can't attack/block later, so timing matters.
4. **Choices and seat parity** — The choice is which creatures to tap and how to
   allocate their colors to the cost. **H** needs a convoke payment UI that
   shows untapped creatures, their colors, the remaining cost, and allows an
   exact legal payment. **B** must use convoke when it is beneficial or
   necessary to cast its artifact spells, choosing creatures without breaking
   its combat plans, and must use the same payment/legality engine. The bot's
   current fixed mana pool and `availableMana`/`payMana` path do not support
   convoke and must be extended, not approximated per card.

### Edge cases

- Chief Engineer is not an artifact; it does not grant convoke to itself (it
  isn't an artifact spell anyway) and its own artifact-spell casts are the ones
  that benefit.
- A nonartifact spell doesn't get convoke, even if it has artifact-related text
  or is cast by a player who controls Chief Engineer.
- An artifact creature spell gets convoke. An artifact enchantment spell gets
  it. An artifact land isn't cast; no.
- A spell with convoke printed and Chief Engineer's grant is redundant; no extra
  payment.
- A copy of an artifact spell is not cast; no convoke; no Chief Engineer
  interaction.
- An artifact spell cast from the graveyard via escape (if it were an artifact
  with escape) gets convoke; convoke can pay the escape mana cost; the exile
  additional cost is separate.
- An artifact spell cast via evoke/overload/other alternative cost gets convoke
  for the mana portion; the alternative cost's non-mana costs are separate.
- An artifact spell cast without paying its mana cost: convoke can't pay a cost
  that isn't being paid; if there are additional mana costs, apply the rules for
  those.
- A green creature cannot pay `{U}`; a blue creature cannot pay `{G}`. A
  multicolored creature pays only one of its colors per tap. A colorless
  creature pays `{1}` and cannot pay `{C}` or a colored pip.
- A creature that is all colors can pay any one color. A creature with a color
  indicator uses its colors. A token's colors are its defined colors.
- Devoid makes a creature colorless; it pays `{1}`. A face-down creature is
  colorless and pays `{1}`.
- A creature with protection from blue can still be tapped for convoke to pay
  `{U}`? Protection doesn't stop being tapped or producing mana from convoke;
  convoke is not a targeted effect and the creature's color is what matters.
  The payment is allowed. (Protection affects targeting/damage/attachments/
  blocking, not convoke.)
- A creature with shroud/hexproof can be tapped for convoke; no targeting.
- A creature that is already tapped can't; a creature that entered this turn
  can (no summoning sickness restriction).
- A creature that is attacking and tapped can't; an untapped vigilance attacker
  can. A blocking creature is usually untapped and can be tapped; it remains
  blocking.
- Tapping a creature with a “when this becomes tapped” trigger can cause
  effects that remove the creature or add mana; resolve the trigger after the
  spell is cast. A mana ability resolves immediately.
- If a creature tapped for convoke is also a target of the artifact spell, it
  can be tapped after targets are chosen; the spell still targets it. Tapping
  doesn't make it an illegal target.
- If an additional cost requires tapping an untapped creature, the same creature
  can't be used for both if the first payment taps it; choose the order and
  validate.
- If an additional cost sacrifices a creature, it can't be tapped for convoke
  afterward (it's gone); order matters.
- If the spell is countered, the tapped creatures stay tapped and the mana is
  spent; no refund.
- If the spell is cast and Chief Engineer is destroyed in response, the convoke
  payment is already made; no effect. If Chief Engineer is destroyed before the
  spell is cast, no convoke.
- If Chief Engineer phases out, it is treated as nonexistent; no grant. If it
  phases in, the grant resumes.
- If Chief Engineer is face down, no grant. If it is turned face up, grant.
- If Chief Engineer stops being a creature due to a type change, its static
  ability still functions while it is on the battlefield; it does not need to be
  a creature to grant convoke. If it stops being a permanent on the battlefield,
  no grant.
- If a player controls two Chief Engineers, convoke is redundant; no double
  payment.
- If the artifact spell has `{C}` in its cost, convoke can't pay that pip; pay
  it from colorless mana. Colorless creatures only pay generic.
- If the artifact spell has hybrid/phyrexian pips, use the normal payment rules;
  convoke can pay the colored alternative if a creature of that color is tapped.
- If the artifact spell has `{X}`, convoke can pay generic; X can be any value
  the player can pay.
- If the artifact spell is a commander, commander tax can be paid by convoke's
  generic payments; colored pips still need matching colors.
- If the player has an effect that increases costs, apply it before convoke;
  convoke pays the increased total.
- If the player has an effect that reduces only generic costs, apply it before
  convoke; convoke pays the remainder.
- If the player has an effect that says “you can't tap creatures to pay costs”,
  convoke can't be used.
- If a creature has “this creature can't be tapped to pay a cost” (unusual),
  respect it.
- If the spell is cast with flash/at instant speed, convoke still works; timing
  doesn't matter.
- If the artifact spell is an instant/sorcery (artifact instant), Zaffai's
  Magecraft triggers on cast; convoke payment happens during casting; the Zaffai
  trigger goes on the stack after the spell is cast.

### Shared primitives needed

- **[new]** static ability granting a keyword ability (convoke) to a class of
  spells during casting, with controller/type/time evaluation and
  face-down/phasing/control handling.
- **[new]** convoke payment engine: tap any number of untapped creatures during
  casting; each pays `{1}` or one mana of its color; color/generic/colorless/
  multicolor/hybrid/phyrexian/`{C}`/`{X}` handling; cost reduction/increase
  ordering; additional and alternative costs; no overpayment mana.
- **[new]** tapping creatures as a cost during casting, with summoning-sickness
  exemption, “can't be tapped” checks, and “when this becomes tapped” triggers.
- **[new]** shared color-based mana payment for both seats; the current
  `availableMana`/`payMana` in `botEngine.ts` pays by total/colored pool and has
  no convoke or creature tapping.
- **[new]** cast-time snapshot of static grants and correct interaction with
  costs that remove the source.
- **[new]** artifact card-type predicate and spell type evaluation.
- **[new]** bot policy for convoke (which creatures to tap) and human convoke UI;
  no separate approximation.
- **[exists/partial]** mana-cost parsing, artifact type checks and basic combat;
  the card's own body and `{1}{U}` cost are simple.
- Recommended card module: a convoke grant/payment module that both seats call
  during artifact casts, with pure legality/payment helpers and tests.

---

## 520. Dragonstorm Forecaster

- **scryfall_id:** `75ec7a31-1893-493c-926b-dc3a8a770e72`
- **Mana cost / CMC:** `{U}` / 1
- **Type line:** Creature — Human Scout
- **Power/toughness:** 0/3
- **Oracle text:**

> {2}, {T}: Search your library for a card named Dragonstorm Globe or Boulderborn Dragon, reveal it, put it into your hand, then shuffle.

### Abilities, triggers, statics and choices

1. **Characteristics** — A 0/3 blue Human Scout creature with mana value 1; not
   legendary. It can attack and block, has summoning sickness, has 0 power (so
   it deals 0 combat damage), and has no keyword abilities. Its only rules
   content is the activated ability.
2. **Activated ability — cost `{2}`, `{T}`** — Tap Dragonstorm Forecaster and
   pay `{2}` generic mana.
   - Because the cost contains the tap symbol `{T}`, the ability can't be
     activated unless Forecaster has been under its controller's control
     continuously since their most recent turn began, or it has haste. It must
     also be untapped. This is the normal summoning-sickness rule for `{T}`
     abilities; the current `canActivateTapAbility`/`hasSummoningSickness` check
     is the right model, but it must be applied to this ability and not to
     non-`{T}` costs (contrast Catapult Master).
   - The `{2}` is generic; it can be paid with any combination of colored and/or
     colorless mana from the pool. Convoke does not apply (this is an activated
     ability, not a spell). Cost reductions for activated abilities (if any)
     could apply; the card itself has no alternative cost. If the ability is
     countered (Stifle) or the search fails, the mana is spent and Forecaster
     stays tapped; no refund.
   - The ability has no targets. It can be activated any time the controller has
     priority, on any turn, at instant speed, including during combat and in
     response to spells/abilities. It can be activated with an empty library
     (the search fails; the shuffle is still performed). It uses the stack and
     can be responded to. If Forecaster leaves the battlefield after activation,
     the ability still resolves; the source is not needed.
   - If Forecaster is controlled by another player, that player activates it and
     searches their own library. If control changes after activation, the
     ability's controller is the player who activated it; that player searches
     their library, not the new controller's.
   - If Forecaster is not a creature (due to a type change), the `{T}` ability
     still exists, but summoning sickness only applies to creatures; an
     untapped noncreature permanent can activate it immediately if it has the
     ability. If it becomes a creature later, the normal control-since-turn
     rule applies. Face-down permanents have no abilities and can't activate it;
     phased-out permanents are treated as nonexistent.
3. **Search: “a card named Dragonstorm Globe or Boulderborn Dragon”**
   - The search is for exactly one card whose name is either exact English name.
     It is a name search, not a type/subtype/color/mana-value search. If both
     named cards are in the library, the player chooses one; they do not get
     both from one activation. If multiple copies of one name are present, choose
     one. The other cards remain in the library.
   - The search is hidden information: the player searches their library, and
     opponents do not see the nonrevealed cards. The player may fail to find even
     if a legal card is present (the normal “fail to find” rule for searches);
     the search is mandatory in the sense that the player must search, but
     finding is optional. If they find a card, they must reveal it (public) and
     put it into their hand. If they fail, nothing is revealed and nothing goes
     to hand.
   - Name matching is exact (case-insensitive in the engine, but the names are
     proper names): “Dragonstorm Globe” and “Boulderborn Dragon.” Do not match
     partial names, subtypes, or other cards. If an effect changes a card's name
     while it is in the library, use its current name; if a multi-face/split card
     has a combined or face-specific name, use the card-face model; these two
     names are ordinary single-face cards in the local catalog.
   - If an effect restricts or replaces searching (e.g., “you can't search your
     library”, “if an opponent would search their library, they search the top
     four instead”, or a search replacement), apply it. The player searches the
     allowed set; if the named card is not in it, the search fails. The reveal/
     hand move happens from the resulting set. If the search is prohibited, the
     search instruction can't be performed; the shuffle instruction should still
     be handled according to the effect's wording/rules.
   - The reveal is mandatory when a card is found. If a replacement effect
     changes “put it into your hand” (e.g., exile it instead), apply it; the
     reveal still happened. If a card can't be put into hand, follow the
     replacement/restriction.
4. **Shuffle** — After the reveal/put-into-hand, shuffle the player's library.
   The shuffle is mandatory, even if the search failed or the library is empty.
   Shuffling an empty or one-card library is still a shuffle and can trigger
   “whenever you shuffle your library” abilities. The found card is already in
   hand and is not shuffled back. The shuffle randomizes the library; any known
   top-card information is lost. If a replacement effect replaces the shuffle,
   apply it.
5. **Choices and seat parity** — The choices are: whether to activate (subject
   to summoning sickness/tap/mana), which named card to find, and whether to
   fail to find. **H** needs a library-search UI that shows only the matching
   named cards (or a legal search set) without revealing the rest of the
   library, allows failing to find, reveals the found card to all players, puts
   it into hand, and shuffles. **B** must evaluate whether the named card is in
   its library and whether it is worth the `{2}`/tap, choose one, reveal/log it,
   and shuffle; it must use the same exact-name search and fail-to-find
   semantics. The current engine has a land-search modal and a generic tutor
   effect but no exact-name search, no fail-to-find policy, and no bot library
   search for named cards.

### Edge cases

- Neither named card in the library: the activation is legal, the search fails,
  no reveal, no card to hand, shuffle still happens. The mana/tap is wasted.
- Both named cards in the library: choose exactly one; the other stays. A second
  activation (if Forecaster is untapped again, e.g., with an untap effect) can
  find the other.
- Two copies of the same named card: choose one; the other stays.
- The card is in the library but the player chooses to fail to find: legal; no
  reveal, no hand card, shuffle. The bot should not fail if it wants the card,
  but the legality must allow it.
- The library is empty: search fails; shuffle an empty library; legal.
- The library has one card and it is not named: search fails; shuffle the one
  card (randomizing one card is trivial); legal.
- Forecaster entered this turn and has no haste: the `{T}` ability can't be
  activated. With haste, it can. If it is not a creature due to a type change,
  summoning sickness doesn't apply. If it is a token copy, it has summoning
  sickness unless it has haste.
- Forecaster is tapped: can't activate. Untap it (e.g., with an untap effect) to
  activate again.
- The `{2}` can be paid with any colors/colorless; no color restriction. If the
  player has only one mana, can't activate.
- If the ability is countered (Stifle), no search and no shuffle; Forecaster stays
  tapped and the mana is spent.
- If Forecaster leaves the battlefield after activation, the ability still
  resolves; if it is destroyed in response, the search still happens.
- If the ability is copied (e.g., an effect copies an activated ability), the
  copy's controller searches their own library, reveals, puts into hand and
  shuffles; the copy doesn't pay the cost or tap. The copy can be controlled by
  an opponent and use that opponent's library.
- If control of Forecaster changes after activation, the original activator
  still controls the ability and searches their own library.
- If the player has an effect that prevents searching, the search fails or is
  replaced as described; do not reveal the library.
- If the search is replaced by “search the top four cards instead”, only those
  four are searched; if the named card isn't among them, fail; the shuffle
  still happens.
- If a replacement effect causes the found card to be exiled instead of put into
  hand, it is revealed and exiled; the shuffle still happens.
- If a replacement effect replaces the shuffle (e.g., “if you would shuffle your
  library, instead ...”), follow it; the card remains in hand.
- If the found card is a double-faced/split card with the name on a face, use
  the card-face/name rules; these two named cards are ordinary single-face
  cards in the catalog.
- If the library contains a card with the name but it is face down (e.g., a
  card exiled face down is not in the library; a manifested card is on the
  battlefield, not the library), it is not searchable as a library card.
- If the found card has a “when this card is revealed” or “when this card is put
  into your hand” trigger, it triggers; resolve after the ability.
- If the found card is a legendary card, no issue; hand.
- If the player's library is shuffled by another effect during resolution? No
  player gets priority mid-resolution; only replacement/continuous effects
  apply.
- If the player has “you can't put cards into your hand” or “you can't draw”
  effects, they don't stop putting a searched card into hand unless the effect
  specifically says so; a “can't draw” effect is irrelevant. A “can't put cards
  into your hand” effect applies to the hand move.
- If the player has “you may search your library only once each turn” (an
  effect), and has already searched, the activation may be illegal or the
  search replaced; apply the effect.
- If the found card is a “Dragonstorm Globe” artifact or “Boulderborn Dragon”
  creature, its type doesn't matter to the search; it goes to hand.
- If the ability is activated during the cleanup step (if the player has
  priority), it is legal at instant speed; cleanup normally doesn't give
  priority, but if an effect does, the ability works.
- If the player is at 0 life or has lost, no activation.
- If the source is a commander, no commander tax on activated abilities.
- If the source has “doesn't untap during your untap step”, it can still
  activate if untapped; it just won't untap normally.
- If the source is a Vehicle/creature that is not a creature due to crewing, its
  `{T}` ability: if it is not a creature, summoning sickness doesn't apply; if it
  is a creature, apply. It can be tapped as a cost if untapped.

### Shared primitives needed

- **[new]** activated abilities with mana + `{T}` costs, correct summoning-
  sickness rule for `{T}`, instant-speed priority, and countering/copying.
- **[new]** exact-name library search with a multi-name disjunction, hidden
  information, fail-to-find, public reveal, library→hand, and search replacement
  effects.
- **[new]** shuffle event, randomization, empty/one-card library handling, and
  “whenever you shuffle” triggers; the current engine has a simple library
  shuffle action but no event model or triggers.
- **[new]** ability copy, controller-at-activation, source-leaving, and
  opponent-controlled source semantics.
- **[new]** face-down/phasing/type-change and noncreature-permanent handling for
  `{T}` abilities.
- **[new]** card-name matching and card-face model; do not use type/subtype
  matching for this search.
- **[new]** search UI and bot policy sharing the exact-name/fail-to-find
  legality and the reveal/logging path; the current land-search module is
  type/basic-land-specific and not sufficient.
- **[exists/partial]** generic mana payment and basic `{T}`/summoning-sickness
  helpers; the `{2}`/`{T}` cost itself is simple.
- Recommended card module: a named-tutor module with pure functions for legal
  search choices, fail-to-find, reveal, hand move and shuffle notification.

---

## Consolidated primitives that do not exist yet

The following are absent (or only exist as card-specific/seat-specific
approximations) and are required across this slice. They are grouped by area.

### Events, triggers, stack and identity

1. Generic event bus with event type, timestamp, affected objects, source,
   controller, and simultaneous batches; no current trigger bus exists.
2. Spell cast/copy events with controller, spell object, mana value, and one
   event per copy created (Zaffai, Glimpse, Chief Engineer interactions).
3. A real stack of spell and ability objects with priority, responses, trigger
   ordering, trigger copying and countering; the current `StackItem` is a
   simplified card queue with parsed effects.
4. Trigger controller locked at trigger time; source last-known information;
   control changes after the trigger do not retarget or change “you”.
5. Object identity and new-object semantics across zone changes, blink, bounce,
   control change, copy, token copy, face-down, meld and phasing.
6. Last-known information for spells (mana value), sources (controller/color/
   characteristics), permanents (types/subtypes/P/T) and trigger conditions.
7. Enter-the-battlefield triggers, dies triggers and leaves-the-battlefield
   triggers for **all** destination zones, with simultaneous death/leave
   enumeration.
8. Per-object alternative-cost-paid flags (evoke) and their conditional
   triggered abilities.

### Continuous effects and layers

9. Full layer system: layer 2 control, layer 3 text, layer 4 type, layer 5 color,
   layer 6 ability, layer 7a–e P/T, with timestamps and dependency ordering.
10. Layer 7c anthems with subtype/control/“other” filters, multiple instances,
    dynamic recalculation on enter/leave/control/type/face-down/phasing changes
    (Midnight Entourage).
11. Layer 6 keyword grants (hexproof) and until-end-of-turn expiry, with
    controller-relative targeting and persistence through control/type changes
    and phasing (Mizzium Skin).
12. Layer 7c +0/+1 and counter/set-P/T/switch interactions, including saving a
    0-toughness creature or causing a death when an anthem ends (Mizzium Skin,
    Midnight Entourage).
13. Type/subtype predicates and a card-face model for MDFC, transforming DFC,
    split, adventure, meld and face-down cards; never infer types from names or
    rules-text substrings.
14. Static ability granting convoke to artifact spells during casting, with
    cast-time evaluation, controller/type checks, face-down/phasing, and
    redundant instances (Chief Engineer).

### Costs, mana and casting

15. Alternative costs (evoke, escape, overload) with a cast-mode choice, no
    combining alternative costs, cost modifiers, commander tax, and mana value
    unchanged by the cost paid.
16. Additional costs that select cards from a zone (exile five other cards from
    graveyard) and multi-permanent tap costs (five untapped Soldiers), with
    distinctness, “other” exclusion, legality checks, atomic payment and no
    refunds.
17. Cast permission from graveyard and other zones, separate from alternative
    costs; choose one permission/cost when several apply.
18. Convoke payment engine: tap any number of untapped creatures during casting;
    each pays `{1}` or one mana of its color; handle color/generic/colorless/
    multicolor/hybrid/phyrexian/`{C}`/`{X}`, additional and alternative costs,
    cost-reduction ordering, summoning-sickness exemption, and “when this
    becomes tapped” triggers.
19. Cost-payment event triggers (tapping, sacrificing) and “can't be tapped”/
    “can't be sacrificed” replacements.
20. Mana value function for spells on and off the stack, including `{X}`,
    split/MDFC/adventure faces, independent of cost paid.
21. Uniform random selection for “an opponent chosen at random” with a shared,
    seedable RNG and a replayable log (Zaffai).

### Targeting, resolution and zones

22. Target legality at cast/activation and resolution: creature, control,
    hexproof/shroud/protection (quality/color/source)/ward/phasing, with the
    “your own hexproof is legal” distinction.
23. Targeted-spell/ability fizzle gate: if all targets are illegal, no part of
    the effect resolves, including untargeted instructions; no-target overload
    modes resolve normally.
24. Overload text replacement (“target” → “each”), mode tracking, no-target
    resolution, and mode-preserving copies.
25. Exile action with commander zone redirect, replacement effects, token
    cease-to-exist, meld/multi-card permanents, and leaves/exile triggers (not
    dies).
26. Destroy/damage/zone-change engine with indestructible, regeneration,
    replacement effects, cleanup of counters/damage/attachments/auras, and token
    cleanup.
27. Sacrifice action with current-controller evaluation, replacement, object
    identity, “can't be sacrificed”, and commander redirect.
28. Combat model: blocking relations, first strike/double strike, trample,
    tapping attackers/blockers, removal from combat, “still blocked” semantics,
    and damage assignment.
29. Death/dies and life-loss/draw triggers, empty-library loss, draw/life
    replacement, and “whenever you draw/lose life” hooks.
30. Untap/cleanup/end-of-turn effect expiry, phasing, summoning sickness, and the
    distinction between `{T}` abilities and non-`{T}` tap costs.

### Library, information and tokens

31. Reveal-top-N with public reveal, fewer-than-N and empty-library handling,
    reveal events, and a stable revealed set (Benefaction of Rhonas).
32. “Choose up to one from category A and up to one from category B” with
    distinct-object constraint, same-card-only-once, optional zero/one/two, and
    a shared legality function for both seats.
33. Library→hand and library→graveyard moves, simultaneous “rest” groups,
    replacement effects, graveyard/exile/hand triggers, and library order.
34. Exact-name library search with a multi-name disjunction, hidden information,
    fail-to-find, public reveal, library→hand, shuffle, search replacement
    effects, and prohibited-search handling (Dragonstorm Forecaster).
35. Shuffle events and triggers, empty/one-card library handling, randomization,
    and invalidation of known top-card information.
36. Token catalog: 4/4 blue-and-red Elemental and 4/4 green Elemental tokens with
    exact colors/types/P/T/no abilities, token identity, entering controller, and
    cease-to-exist cleanup (Zaffai, Walker of the Grove).
37. Copy/token-copy engine with copiable values, non-cast copies, legendary/
    legend rule, and copy identity (Zaffai, Walker, Midnight Entourage, Mizzium
    Skin).
38. Scry/surveil/top-bottom choice driven by triggers, with shared RNG/logging
    where needed.

### Seat parity and card modules

39. Shared resolvers for every choice in this slice: cast mode (evoke/escape/
    overload), normal-vs-overload target mode, five-Soldier selection, graveyard
    five-card selection, reveal-five two-slot selection, convoke taps, scry,
    random opponent, exact-name search/fail-to-find, sacrifice and trigger
    ordering. No bot-only approximation and no human-only rule.
40. Card-specific modules under `resources/js/lib/cardRules/` for each card,
    written as pure rule helpers that report legality, legal choices, costs and
    resulting zone/characteristic changes; callers own all state. This matches
    the existing module style and keeps the bot and human on the same path.
41. Behavioral tests for both seats and for the edge cases in this audit:
    - Broodhunter Wurm: vanilla characteristics and no false ability parsing.
    - Zaffai: cast and copy triggers, mana value 4/5/9/10, `{X}`, countered
      spell LKI, random opponent, token + damage at 10, multiple triggers.
    - Walker of the Grove: normal vs evoke, evoke sacrifice, Stifle, leaves to
      graveyard/exile/hand/library/command, blink, token copy, mana value 8,
      cost reduction and commander redirect.
    - Midnight Entourage: self-only 3/3, two/three Entourages, anthem with type/
      control changes, simultaneous deaths, self + other multiplicity, draw +
      life loss, exile/bounce no trigger.
    - Glimpse of Freedom: normal cast, escape with exactly five, fewer than five,
      the card as “other”, countered spell, card returns to graveyard, copy.
    - Mizzium Skin: normal target and fizzle, overload with zero/one/many
      creatures, protection/shroud/hexproof bypass, copy of each mode, layer
      interactions with counters/set-P/T/switch.
    - Catapult Master: activation with source tapped/untapped, summoning-sick
      source and Soldiers, exactly five/distinctness, target legality
      (protection/hexproof/shroud/ward), commander redirect, exile vs dies,
      combat removal.
    - Benefaction of Rhonas: zero/one/two choices, creature + enchantment,
      enchantment creature chosen once, two enchantment creatures, fewer than
      five/empty library, replacement graveyard exile, DFC/split face handling.
    - Chief Engineer: artifact-only grant, nonartifact spell no grant, convoke
      with each color/colorless/multicolor/hybrid/phyrexian/`{C}`/`{X}`, cost
      reduction, additional costs, tapped/summoning-sick/face-down creatures,
      copy not cast, source leaving.
    - Dragonstorm Forecaster: `{T}` and summoning sickness, `{2}` payment, one of
      two names, both names, multiple copies, fail-to-find, empty library, search
      replacement, copy, controller change, shuffle triggers.

---

## 521. Scorching Missile

- **scryfall_id:** `0672960b-4cb5-4ed6-ba3c-6b97290e0330`
- **Mana cost / CMC:** `{3}{R}` / 4
- **Type line:** Sorcery
- **Oracle text:**

> Scorching Missile deals 4 damage to target player or planeswalker.
> Flashback {9}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)

### Abilities, triggers, statics and choices

1. **Characteristics and static content** — A red sorcery with printed cost
   `{3}{R}` and mana value 4 in every zone and on the stack. It has no permanent
   types, no power/toughness/loyalty, no keyword ability other than the
   flashback ability described below, and no static or activated ability. Its
   `keywords` column contains `Flashback`, which is the only real keyword. The
   card's color is red (from its mana cost); it is not an artifact, creature,
   enchantment or land, and its types cannot be changed in any zone except by
   effects that explicitly change a card's types (which do not apply to a
   sorcery). The printed characteristics are used only for targeting filters and
   cost calculations on the stack.
2. **Casting normally** — As a sorcery it may be cast only during its
   controller's main phase, while that player has priority, the stack is empty,
   and it is that player's turn (or under an effect that removes those
   restrictions). It targets exactly one object: a player or a planeswalker
   permanent. The target is chosen as part of casting and is locked in before
   any player receives priority. If the cast is illegal (no legal target, not
   enough mana, wrong timing) the game state is rewound and the card stays in
   hand. If the spell is countered or its only target becomes illegal, it does
   not resolve and no damage is dealt.
3. **Target selection — "target player or planeswalker"** — The controller must
   choose exactly one target that is either a player (any player, including the
   caster, in any multiplayer game) or a planeswalker permanent (any controller,
   including the caster's own). It cannot target a creature, battle, artifact,
   enchantment, land, graveyard card, spell or stack object. There is no "up to"
   wording: a target is mandatory. Targeting legality is checked twice: when the
   target is chosen (hexproof/shroud/ward/protection-to-target restriction apply
   then) and again as the spell resolves (if the player left the game or the
   planeswalker changed zones or gained protection, the target is illegal and
   the spell fizzles). If the target is a player, the player's life total is
   unaffected by targeting; hexproof/shroud on a player ("you have hexproof")
   prevents targeting. If the target is a planeswalker, the planeswalker's
   controller is irrelevant; hexproof/shroud/protection/ward on that permanent
   can prevent or tax the targeting, and ward triggers if the target is an
   opponent's permanent with ward. Protection from red both prevents targeting
   by this red spell on a player and makes a planeswalker an illegal target at
   resolution if it gains protection after being targeted.
4. **The damage event** — On resolution the spell deals 4 damage to the chosen
   target. "Deals damage" is a damage event, not life loss directly: to a player
   it causes that player to lose 4 life (CR 120.3) and triggers "whenever a
   source deals damage to you", "whenever you're dealt damage", enrage, prowess-
   style and other damage triggers; to a planeswalker it removes 4 loyalty
   counters (a planeswalker's loyalty is not life). The source of the damage is
   the spell object on the stack (so protection from red, damage prevention,
   damage doubling/replacement, "if a source would deal damage" and damage
   redirection effects read the spell's color, source and controller; if the
   spell somehow has lifelink the controller gains 4 life). Damage is dealt
   simultaneously as one event and only once; it is not split and there is no
   second target. Damage prevention, replacement ("if damage would be dealt,
   instead ..."), "damage can't be prevented", indestructible (for a planeswalker
   this is unusual but replaceable) and redirection are applied through the
   shared damage pipeline, not as a direct life/counter write.
5. **Planeswalker damage details** — A planeswalker is a permanent with loyalty
   counters; damage to it removes that many loyalty counters from it. If it has
   4 or fewer loyalty after the damage, it is put into its owner's graveyard as
   a state-based action (0 or less loyalty), which is not "destroy" and cannot
   be regenerated or prevented by indestructible; damage beyond the loyalty is
   still dealt and recorded. If the planeswalker already had 0 loyalty (only
   possible transiently) the damage is dealt and the state-based action still
   removes it. Damage to a planeswalker does not affect its controller's life
   and does not count as damage to that player. If the target is a player, the
   spell cannot instead hit a planeswalker that player controls; the choice is
   made at targeting. If the target planeswalker leaves the battlefield before
   resolution, the target is illegal and the spell fizzles; if it is returned to
   the battlefield as a new object, the spell's target no longer exists and it
   fizzles (it does not retarget).
6. **Flashback — static ability functioning in the graveyard** — "You may cast
   this card from your graveyard for its flashback cost. Then exile it." The
   flashback cost is `{9}{R}`. This is a cast permission plus an alternative
   cost. It functions only while the card is in its owner's graveyard; the
   owner (not merely the controller of the graveyard) may cast it, and only that
   player may use the permission. It does not work from exile, hand, library or
   command zone. At the moment of casting the player chooses flashback instead
   of the normal cost: they pay `{9}{R}` (with cost modifiers applied to the
   mana portion; additional costs imposed by other effects still apply) and the
   card becomes a spell on the stack. Flashback cannot be combined with another
   alternative cost (e.g., "without paying its mana cost", overload, evoke);
   the player chooses one permission/cost pair. If another permission separately
   allows casting the card from the graveyard for its normal cost, that is a
   different choice and the two costs do not combine.
7. **"Then exile it" is a replacement effect** — Flashback's exile clause is a
   replacement effect that exiles the card instead of putting it into any other
   zone any time it would leave the stack. Whether the spell resolves, is
   countered, or is otherwise removed from the stack, the card is exiled rather
   than going to the graveyard or hand. It cannot be flashed back again from
   exile without a separate permission. If a replacement effect would send it
   elsewhere (e.g., "exile it face down", "put it on the bottom of your library
   instead"), follow that replacement; the card still does not return to the
   graveyard. If the card is a commander, its owner may instead choose to put it
   into the command zone as the commander replacement, which is applied before
   the flashback exile (the player chooses the applicable replacement), so a
   commander can avoid being exiled this way.
8. **Cast events and mana value** — Casting normally is a cast from hand;
   casting via flashback is a cast from the graveyard. Both are real casts and
   trigger "whenever you cast an instant or sorcery spell" (mana value 4),
   "whenever you cast a spell from your graveyard", storm, magecraft, prowess on
   other permanents, and any other cast triggers. Flashback itself adds no
   trigger. A copy of the spell is not cast: it does not pay `{9}{R}`, does not
   trigger cast abilities, and its controller copies the target (or chooses new
   targets only if the copy effect says so); the copy's mana value is 4 and it
   is exiled/ceases to exist after resolving rather than being flashed back.
9. **Choices and seat parity** — Choices are: normal cast vs flashback; which
   player or planeswalker to target; which mana to spend (including color
   requirements and cost modifiers); and timing/response. **H** needs a
   target-picker that offers legal players and planeswalkers only (not
   creatures), shows hexproof/shroud/protection/ward legality, and exposes a
   separate "cast from graveyard (flashback)" affordance on the graveyard card
   with the `{9}{R}` cost and a clear illegal state when it cannot be paid.
   **B** currently models burn as a fixed abstract effect against the human's
   life total and cannot target a planeswalker, cannot cast from the graveyard,
   and never pays a flashback cost. It must use the same target-legality and
   damage resolver, weigh whether 4 damage to a planeswalker is better than to
   the player, and evaluate the flashback line (graveyard card + nine mana vs
   keeping the card) through the same legality function, not a separate
   approximation.

### Edge cases

- No legal player/planeswalker target: the spell cannot be cast (or an effect
  that forces a cast makes the cast illegal); it is not cast with zero targets.
- Two players and one planeswalker are all legal: exactly one is chosen; there
  is no modal or multi-target mode.
- Targeting your own planeswalker or yourself is legal and deals the damage to
  that object/player.
- Target planeswalker is destroyed/bounced/exiled before resolution: it is an
  illegal target and the whole spell fizzles (no damage to anyone), because it
  has only one target.
- Target player concedes/leaves the game before resolution: the target is gone;
  the spell does not resolve.
- Target planeswalker gains hexproof/shroud/protection from red after being
  targeted: it becomes an illegal target at resolution and the spell fizzles;
  protection also prevents the damage if the legality check somehow passes.
- Target player gains protection from red after being targeted: illegal target
  at resolution; if protection is only from damage, the damage is prevented but
  the spell still resolves (protection is broader, so treat as illegal).
- Damage prevention shield (e.g., "prevent the next 4 damage") or "damage can't
  be prevented": follow the replacement/prevention pipeline; the spell still
  resolves, and triggers on damage may or may not fire depending on whether any
  damage was actually dealt.
- Damage doubling (e.g., "if a source would deal damage, it deals double
  instead"): 8 damage is dealt, not 4; loyalty removed/life lost follows the
  modified amount.
- Damage redirection ("if a source would deal damage to you, prevent it and
  deal that much damage to target creature"): follow the redirection; the
  redirected damage is still from this spell (source color/controller matter).
- Planeswalker at exactly 4 loyalty: takes 4, reaches 0, is put into the
  graveyard by the state-based action after resolution (not destroyed; no
  regeneration; indestructible does not save it).
- Planeswalker with 5+ loyalty: survives; loyalty counters are removed, not
  damage marked (no "damage" remains to be healed; loyalty is not restored at
  end of turn).
- Planeswalker that is also a creature (e.g., an animated planeswalker or a
  card that is both): it is still a legal planeswalker target; damage removes
  loyalty, not toughness, and if it is also a creature with toughness, the
  damage does not simultaneously mark damage on it — the "planeswalker" damage
  rules apply because the spell targets it as a planeswalker.
- Planeswalker is a token or a copy: same rules; a token planeswalker that
  reaches 0 loyalty ceases to exist instead of going to a graveyard.
- Target player is at 4 or less life: damage is dealt, then the player loses as
  a state-based action; "can't lose the game" effects can keep them at 1 or
  above as specified.
- The spell is cast during an opponent's turn via an effect that removes
  sorcery timing (e.g., "you may cast sorcery spells as though they had flash"):
  it is still a sorcery for all other purposes; the target rules are unchanged.
- The spell is copied (e.g., by a copy effect): the copy has the same target
  (unless the copy effect allows new targets), deals 4 damage, is not cast, and
  is not exiled by flashback; the original's flashback clause applies only to
  the original card.
- The spell is cast via flashback and then countered: the card is exiled, not
  put into the graveyard; the `{9}{R}` is not refunded; no damage.
- The spell is cast via flashback and the target becomes illegal: it does not
  resolve (no damage), and the card is still exiled because it leaves the stack.
- The spell resolves via flashback: the card is exiled after resolution; its
  damage was dealt normally.
- Flashback with fewer than `{9}{R}` available: the cast is illegal; the card
  stays in the graveyard and no cost is paid.
- Flashback with cost reductions/increases: they apply to the `{9}{R}` mana
  portion; the card's mana value on the stack remains 4.
- An effect says "cards can't be cast from graveyards" or "you can't cast spells
  from your graveyard": flashback is unusable.
- An effect exiles the card from the graveyard in response to the flashback
  cast: the card is already on the stack, so the exile effect can only target
  the spell; the card's flashback exile still applies when it leaves the stack.
- An effect returns the card from the graveyard to hand before the cast:
  flashback is no longer available; it can be cast normally from hand.
- The card is in a graveyard that is not its owner's (unusual): only the owner's
  graveyard contains the card under normal rules; if an effect moved it, the
  owner can still use flashback only while it is in the owner's graveyard as
  stated by the ability.
- The card is a commander in the graveyard: the owner may use flashback, but
  the commander replacement may send it to the command zone instead of exile;
  commander tax does not apply to a graveyard cast.
- Two copies in the graveyard: each can be flashed back independently; the
  first to resolve is exiled, the other remains and can be flashed back later
  that game (its own permission, no per-turn limit).
- The spell is cast normally, resolves, and goes to the graveyard: it can be
  flashed back afterward in the same turn or a later turn.
- The damage is dealt to a player with "damage can't reduce your life below 1":
  apply the replacement, the player stays at 1, and damage triggers still fire
  for the damage that was dealt (or as modified by the replacement).
- The damage is dealt to a planeswalker that is also enchanted/equipped: those
  attachments remain; only loyalty changes; if the planeswalker dies, its
  attachments are put into the graveyard as state-based actions.
- The source leaves the stack before damage (countered/exiled): no damage, no
  flashback exile from a normal cast (the card goes to the graveyard as usual);
  from flashback it is exiled.

### Shared primitives needed

- **[exists/partial]** sorcery casting, mana-cost parsing for `{3}{R}`, mana
  value, and hand→stack→graveyard movement.
- **[new]** a target selector restricted to players and planeswalker permanents,
  with hexproof/shroud/protection/ward, player-hexproof and "target player or
  planeswalker" legality, and a single mandatory target.
- **[new/partial]** a shared damage resolver that distinguishes damage to a
  player (life loss + damage triggers) from damage to a planeswalker (loyalty
  counter removal + 0-loyalty state-based action), with prevention, replacement,
  doubling, redirection and lifelink; the current `applyEffectsBatch` writes
  opponent life directly and has no planeswalker target.
- **[new]** flashback: graveyard cast permission, alternative cost `{9}{R}`, and
  the "exile instead of leaving the stack" replacement effect; no such path
  exists today.
- **[new]** cast-from-graveyard event and mana-value-independent-of-cost
  handling, plus copy-vs-cast semantics.
- **[new]** planeswalker permanents in the human seat (loyalty is currently a
  printable field/`counters` reuse, not a real planeswalker target model) and a
  bot target choice between player and planeswalker.
- **[partial]** stack/priority and counter path (`StackItem` is a simplified
  queue with no resolution legality gate or fizzle handling).
- **[new]** graveyard affordance and bot policy that share one legality/payment
  function, so both seats resolve flashback identically.
