# Batch 11, slice 05 — rules audit (data rows 1041–1050)

Read-only audit. No application code, ledger row, test or parser was changed. Each
section records what 100% rules support would require for both the human tabletop seat
and the bot seat; an audit is not an implementation and must not be counted as one.

- **Source:** `database/card-rules/coverage.csv`, 1-based data rows 1041–1050 excluding
  the header (batch 11, slice 05). Exactly these ten rows were read; no neighbours were
  included.
- **Catalog:** `storage/app/database.sqlite` (table `cards`), opened read-only with
  `node:sqlite` (a throwaway script kept outside the repository). Name, mana cost, mana
  value, type line, Oracle text, colors, color identity, keywords, P/T, loyalty and
  printing were read from that table by `scryfall_id`. Every `scryfall_id` below is
  reproduced verbatim from the CSV/catalog row.
- **Terminology:** "Existing" means a reusable capability is present somewhere in
  `resources/js/lib` or `resources/js/pages/Tables/Show.tsx` today, as observed in this
  tree. "Missing" means it does not exist and must be built once and shared by the human
  and bot seats.
- `pending` in the ledger only means no complete verification is recorded. It does not
  imply the card is unsupported, and `audited` here does not imply it is supported.
- Nothing below may be implemented as a second, bot-only approximation. The human and
  bot seats must call the same resolver for zone changes, targeting, triggers, damage,
  counters, keywords and choices.

Rows covered:

| row | batch | name | scryfall_id | printing | status |
| --- | --- | --- | --- | --- | --- |
| 1041 | 11 | Sister Hospitaller | `fb086307-b089-45ba-81d3-789ed35dc5b8` | 40K, rare, #141 | pending |
| 1042 | 11 | Heated Debate | `f40c88e2-28ed-4e5b-bcb3-4397d6a15a6f` | STX, common, #106 | pending |
| 1043 | 11 | Suppressor Skyguard | `fbdaca43-a5be-43e3-8dd9-3a5f2cd8f0d0` | CLU, rare, #46 | pending |
| 1044 | 11 | Cache Grab | `dfd977dc-a7c3-4d0a-aca7-b25bd154e963` | BLB, common, #167 | pending |
| 1045 | 11 | Bothersome Quasit | `6e9a0a23-cd62-4762-b751-ac0159a1b3c5` | CLB, rare, #674 | pending |
| 1046 | 11 | The Juzam Master | `40462719-7be6-4d6d-ac59-a0e820ed06d3` | UNK, rare, #20240606 | pending |
| 1047 | 11 | Skrelv's Hive | `e2652c4d-38a7-4014-94bb-7efd277de992` | FRC, rare, #33 | pending |
| 1048 | 11 | Ashiok's Forerunner | `781bfbae-acd9-4583-88d2-d31978eef565` | THB, rare, #277 | pending |
| 1049 | 11 | Counterargument | `185bbb5f-3056-4e5c-8da0-97d3f0927fbb` | FMSC, common, #14 | pending |
| 1050 | 11 | Ormos, Archive Keeper | `711412f1-9ab3-48b6-91a4-77232b416a32` | JMP, rare, #13 | pending |

---

## Existing engine baseline relevant to this slice (observed)

These are the pieces the ten cards may build on, and several are narrower than their
names suggest.

- **Card model.** `resources/js/types/mtg.ts` `Card` is a flat catalog row
  (`id`, `scryfall_id`, `name`, `mana_cost`, `cmc`, `type_line`, `oracle_text`,
  `colors`, `color_identity`, `power`, `toughness`, `loyalty`, `rarity`, `set_code`,
  `set_name`, `collector_number`, `keywords`, images). It has no `layout`, no
  `legalities`, no `games`, no faces, and no playable flag.
- **Permanent instance.** `TabletopCardItem` in
  `resources/js/components/tabletop/ScryModal.tsx` is
  `{ uid, card, finish, tapped, counters: number, summoningSick? }`. There is no
  owner/controller field, no typed-counter map, no named counters, no attachments, no
  continuous-effect record, no goad/designated state, and no per-creature keyword
  override. `counters` is one integer reused for +1/+1 counters and planeswalker
  loyalty.
- **Zones.** The human table (`resources/js/pages/Tables/Show.tsx`) tracks `library`,
  `hand`, `battlefield`, `graveyard`, `exile` and `command`; `stack` is a manual display
  list (`StackOverlay`) without a rules priority/trigger engine. The bot
  (`resources/js/lib/botEngine.ts` `OpponentState`) has `library`, `hand`, `graveyard`,
  `exile`, `command`, `battlefield` plus `poison`, `commanderDamage` and elimination.
- **Mana.** `parseManaCostDetailed`, `canPayMana` and `spendMana` in
  `resources/js/lib/mtgRules.ts` handle generic, the five colors, colorless and hybrid
  (`{W/U}`) and treat Phyrexian as its colored half; the pool is six colors. They do not
  model additional costs, alternative costs or "spend as though" effects.
- **Effects.** `parseCardEffects` recognizes draw, gain/lose life, scry, surveil, tutor,
  create_token (Treasure or a generic token), proliferate, destroy/exile/bounce target,
  counter_spell and damage. `applyEffectsBatch` applies them immediately in one pass; its
  `damage` branch writes to the first living opponent only, and `destroy_or_exile_target`
  and `counter_spell` only log text unless a separate target flow is open. There is **no
  mill** and no "choose a card from a set" effect.
- **Triggers.** `parsePhaseTriggers` supports upkeep/end-step proliferate, draw,
  gain_life, lose_life and scry. `resources/js/lib/cardRules/trigger-stack.ts` is a pure
  APNAP/LIFO core but is not wired to attack, cast, beginning-of-combat or general ETB
  events. The only ETB implementation is the Henge-specific
  `resources/js/lib/cardRules/battlefield-entries.ts`.
- **Keywords.** `cardHasKeyword` is text-based on the printed card (or `keywords` field)
  only; it cannot see granted/removed keywords, keyword counts, or designations.
  `canCreatureAttack` rejects Defender, tapped and summoning-sick creatures;
  `doesAttackTapCard` honors printed Vigilance; `canActivateTapAbility` enforces
  summoning sickness for `{T}`. There is no block-legality predicate, menace, toxic,
  lifelink-as-granted, flying blocker legality, goad, or flash change to casting (only
  `isInstantSpeed` recognizes printed Flash).
- **Combat.** Bots use heuristics in `botEngine.ts` (`defendAgainst`, `runCombat`,
  `threatsFor`); flying is only an attacker-selection heuristic and blockers are never
  checked for flying/reach/menace legality. When a bot attacks the human, damage is
  emitted directly as `BotEvent`/`damage_you` with no blocker step at all; the human's
  creatures are used only to filter which bots attack. The human seat's attack path calls
  `defendAgainst` against a bot and has no declare-blockers UI. There is no first-strike
  step, no trample assignment, no deathtouch at damage, and no protection/ward/indestructible
  at damage time.
- **Damage and SBA.** Human manual damage to a creature destroys it when
  `toughness + counters <= damage`; manual damage to a planeswalker decrements `counters`
  as loyalty. There is no shared lethal-damage/state-based-action loop, no indestructible,
  no prevention/replacement and no damage-source identity beyond a name.
- **Tokens.** `buildTokenCard` produces only a Treasure and a generic 1/1 (white Spirit
  Soldier or a name-as-subtype creature). It ignores requested size, colors, keywords,
  subtypes and restrictions, and never builds Food, Mite or Squirrel tokens.
- **Poison/toxic.** The human table stores a game-level `poison` value and per-opponent
  `poison` (adjustable in the UI, colored at ≥10 but not enforced); bots store `poison`
  and `isOut` treats ≥10 as eliminated. There is no toxic keyword, no poison-from-damage
  path, and no per-source toxic value.
- **Continuous effects and layers.** There is no layer system and no replacement-effect
  engine. P/T is computed ad hoc as `base + counters`. No ability granting, control
  change, type change, or "as long as" conditional static effect exists.
- **Search and shuffle.** `resources/js/lib/cardRules/land-search.ts` is name-keyed to
  Sakura-Tribe Elder and Wood Elves, judges split/MDFC cards by the front face, and
  deliberately never performs the shuffle. `LibrarySearchModal` says the library
  "shuffles automatically" in the UI, but there is no shared shuffle primitive.
- **Player counters and life.** `lose life` is tracked on the human seat and on bots.
  There is no "can't lose life", no "damage causes poison", and no general
  replacement of a draw.

---

## 1041. Sister Hospitaller

- **scryfall_id:** `fb086307-b089-45ba-81d3-789ed35dc5b8`
- **Mana cost / mana value:** `{4}{W}{B}` / 6
- **Type line:** Creature — Human Cleric
- **Power/toughness:** 3/2
- **Colors / color identity:** black and white (`B,W`) / `B,W`
- **Keywords field:** `Medicus Ministorum` (an **ability word**, not a keyword)
- **Set / rarity:** 40K — Warhammer 40,000 Commander, rare, #141
- **Oracle text:**

> Medicus Ministorum — When this creature enters, return target creature card from your graveyard to the battlefield. You gain life equal to its mana value.

### Abilities, triggers, statics and choices

1. **Ability word "Medicus Ministorum" is not rules text (CR 207.2c).** The em dash
   label groups the ability for readability. It grants nothing, is not a keyword, and
   must never be treated as one by `cardHasKeyword` or any deck/format check. The
   Scryfall `keywords` array happens to contain it; that field is data, not rules.
2. **Enter-the-battlefield trigger (CR 603.2).** "When this creature enters" triggers
   once for every time Sister Hospitaller enters the battlefield from anywhere (cast,
   reanimated, blinked, put onto the battlefield by an effect). It does **not** trigger
   on being cast, on attacking, or on entering the graveyard. It uses the stack. It is
   mandatory.
3. **Target selection (CR 115.1, 601.2c, 603.3d).** When the trigger is put on the
   stack its controller chooses one target: a **creature card** in **your graveyard**.
   - The target must be a *card* in a graveyard (not a token; tokens cease to exist and
     cannot be there) and must currently have the creature card type.
   - "Your graveyard" means the graveyard of the player who controls the trigger. It
     can contain only cards that player owns, but the requirement is about the zone, not
     the owner.
   - It may be any creature card, including a card that is also another type (for
     example an artifact creature or a land creature such as Dryad Arbor).
   - If no legal target exists when the trigger would be put on the stack, the ability
     is not put on the stack (CR 603.3d); nothing happens and there is no life gain.
   - The target is rechecked only at resolution. If it has left the graveyard or stopped
     being a creature card, the trigger does not resolve and there is no life gain.
4. **Resolution: the zone change (CR 608.2c, 110.2a, 400.7).** Return the target card
   from your graveyard to the battlefield. It is **not cast**; no cast triggers occur
   and it cannot be countered as a spell. It is a new object on the battlefield:
   - it enters untapped (nothing says otherwise) and with no counters unless a
     replacement effect adds them;
   - it enters under its owner's control; because it came from your graveyard, that is
     you;
   - it is summoning sick unless it has haste (CR 302.6);
   - its own enters-the-battlefield triggers trigger and wait for priority;
   - "enters tapped" replacement effects (e.g. a shock land's "you may pay 2 life")
     apply;
   - if a replacement effect sends it elsewhere instead ("if a card would be put into a
     graveyard, exile it instead" is not relevant here, but effects that replace a
     battlefield entry are), honour the replacement and do not gain life based on a
     creature that never entered.
5. **Life gain tied to the returned permanent (CR 202.3, 107.3).** "You gain life equal
   to its mana value." "Its" is the creature that was returned, evaluated as it resolves
   the entry. Mana value is derived from the mana cost; `{X}` counts as 0 in all zones;
   a card with no mana cost has mana value 0. Gain the life **after** the permanent is
   on the battlefield and as part of the same resolution, so there is no priority window
   in which it could leave before the life gain.
   - If the entry is replaced so that no permanent entered, no life is gained.
   - The life gain is mandatory (no "may").
   - The life gain is a life-gain event, not damage: lifelink/damage triggers do not
     apply, but "whenever you gain life" triggers do.
6. **Two Hospitallers.** If two enter simultaneously (e.g. a mass-reanimation
   resolution), each has its own trigger, its own target and its own life gain. If they
   enter at different times, resolve each separately. Triggered abilities go on the
   stack in APNAP order when several players are involved.
7. **Legendary/other SBA.** Returning a legendary creature while another copy is
   controlled by the same player is handled by the legend rule **after** resolution, not
   as part of the effect. Returning an Aura would matter, but the filter is creature
   card, so no Aura can be chosen.

### Edge cases

- Empty graveyard at trigger time: no target, ability not put on stack.
- The target is exiled from the graveyard in response (e.g. a replacement or instant):
  at resolution it is illegal, the trigger does not resolve, no life is gained.
- The returned creature has an enters-the-battlefield ability that removes itself or
  another permanent: its ETB trigger resolves after Sister Hospitaller's trigger, so the
  life gain already happened.
- Returning a creature card with mana value 0 (Dryad Arbor, an `{X}` creature, an
  artifact creature with no cost): legal, gain 0.
- Returning a double-faced card: use the characteristics of the face that enters; the
  card is a creature card if the chosen face is a creature, and its mana value is the
  mana value of the face being put onto the battlefield (front face for a modal DFC in
  the graveyard).
- If the creature enters with a replacement that adds counters, the mana value is
  unchanged.
- If "you gain life" is replaced ("if you would gain life, draw that many cards instead"
  — not on this card but a legitimate replacement), apply it; life gain can be replaced.
- If the controller of the trigger changes before resolution (control-changing effects on
  the permanent do not change trigger control; the trigger's controller is locked when it
  is put on the stack). "You gain life" refers to that fixed controller.
- In multiplayer, only the trigger controller's graveyard is searched, regardless of who
  owns the cards there; life goes to the trigger controller.
- If the returned creature is a token copy of a creature card that was in the graveyard?
  A token cannot be a card in a graveyard; no.
- If the graveyard contains a creature card that is also a battle/planeswalker? Those
  types are not creature on their front face; the type check must use current card
  types, not name heuristics.

### Human seat

- Target picker limited to creature cards in the human's own graveyard, showing mana
  value and a preview of the life that will be gained. It must allow exactly one target.
- Apply the zone change with the same entry pipeline used for reanimation, then gain the
  life. Show the returned permanent, its summoning sickness and the life total change.
- No optional choice; no ordering choice unless multiple triggers occur.

### Bot seat

- Deterministic target policy over its own graveyard: at minimum prefer a creature that
  improves the board (highest mana value/impact), with a stable tie-break; never target
  a non-creature card and never target outside its own graveyard.
- Use the shared reanimation resolver; the bot must not create a permanent directly or
  skip the life gain. The policy must handle an empty graveyard by not attempting the
  trigger (the trigger simply has no target).

### Shared primitives needed

- **General ETB trigger event** that is not Henge-specific: any permanent entering from
  any zone, with the entering object identity and controller.
- **Graveyard→battlefield reanimation primitive**: validate a creature card target,
  remove it from the graveyard, run all entry replacements, create the permanent as a new
  object, and return its mana value to the caller.
- **Mana-value lookup** from a card/face, treating `{X}` as 0 and missing cost as 0.
- **Targeted zone-filter predicate** ("creature card in a player's graveyard") shared by
  the human picker and the bot policy.
- **Life gain resolver** with replacement hooks.
- **Zone-change log** so both seats display the same event.

---

## 1042. Heated Debate

- **scryfall_id:** `f40c88e2-28ed-4e5b-bcb3-4397d6a15a6f`
- **Mana cost / mana value:** `{2}{R}` / 3
- **Type line:** Instant
- **Power/toughness:** none
- **Colors / color identity:** red / red
- **Keywords field:** none
- **Set / rarity:** STX — Strixhaven: School of Mages, common, #106
- **Oracle text:**

> This spell can't be countered. (This includes by the ward ability.)
> Heated Debate deals 4 damage to target creature or planeswalker.

### Abilities, triggers, statics and choices

1. **Self-restriction: "This spell can't be countered" (CR 701.5, 702.21).** While
  Heated Debate is on the stack, no spell or ability can counter it. This is a
  restriction on the spell object, not a keyword.
  - Any "counter target spell" effect that resolves targeting it does nothing to it
    (the counter is simply impossible; the opposing spell/ability still resolves and
    does whatever else it does).
  - **Ward** is a triggered ability that counters the spell unless its controller pays
    the ward cost. The reminder text explicitly covers ward. The ward trigger still
    happens and the player may still pay or decline, but the "counter" part cannot
    happen. Implement ward so that its counter action is a no-op against a spell with
    this restriction, including when the controller declines to pay.
  - "Can't be countered" does **not** stop the game rule that removes a spell whose
    targets are all illegal; that spell "doesn't resolve" and is put into the graveyard
    (CR 608.2b). It is not being countered. This distinction is essential for the
    fizzle edge case below.
  - It also does not stop exiling, bouncing, or otherwise moving the spell off the
    stack by effects that are not counters.
2. **Targeted damage spell (CR 601.2c, 115.1, 608.2b).** On cast, the caster chooses one
  target: a **creature or planeswalker**. Players, battles, artifacts/enchantments that
  are not creatures, and lands are not legal targets.
   - Extension of "creature or planeswalker" to a permanent that is both: the permanent
     is legal; resolve the damage according to its actual type combination (see edge
     cases).
   - Legality includes hexproof, shroud, protection (Heated Debate is red, so
     protection from red/from instants/from monocolored applies), and ward.
   - At resolution the target is rechecked. With a single target, if it is illegal the
     spell does not resolve and no damage is dealt. If it is still legal, deal 4.
3. **Damage to a creature (CR 120.3a, 120.4, 704.5g).** Mark 4 damage on the creature.
   State-based actions destroy it if its toughness is 0 or less or if its marked damage
   is at least its toughness, unless it is indestructible. Damage triggers (e.g. "whenever
   this creature is dealt damage") fire. Prevented/replaced damage never counts as dealt.
4. **Damage to a planeswalker (CR 120.3c, 306.8).** Remove 4 loyalty counters. If the
   planeswalker has 0 or fewer loyalty, it is put into its owner's graveyard as a
   state-based action. If the planeswalker is also a creature, resolve the type
   combination correctly rather than blindly decrementing loyalty (see edge cases).
5. **No redirection.** The spell targets the planeswalker directly; the "damage to a
   player may be redirected to a planeswalker" rule applies only to noncombat damage
   dealt to a player, and this spell does not deal damage to a player.
6. **Damage source.** The damage source is the spell, its color is red. Relevant only
   if the target somehow keeps the damage (protection would already make it an illegal
   target); implements as a red instant source for any prevention/replacement metadata.
7. **Timing and copies.** Instant: cast any time the caster has priority, including in
   response and during combat. A copy of the spell is not cast (no cast triggers) but
   resolves and deals its own damage; copies of a "can't be countered" spell inherit the
   copiable values, including the restriction.

### Edge cases

- Target gains hexproof/shroud/protection from red after being targeted: at resolution
  the target is illegal; the spell does not resolve and deals no damage. "Can't be
  countered" does not prevent this.
- Target is destroyed/exiled before resolution: no legal target, no damage.
- Target is a creature with 4+ toughness: damage is marked, it survives; if it later
  loses toughness or gains more damage, SBAs apply then.
- Target is indestructible: damage is marked but it is not destroyed. Marked damage
  remains and matters if indestructible is later removed in the same turn.
- Target is a planeswalker with exactly 4 loyalty: it goes to the graveyard as an SBA.
- Target is a permanent that is both a creature and a planeswalker: damage is dealt to
  the permanent as a creature (marked damage and lethal SBA), not removed from loyalty;
  the engine must branch on the actual type combination instead of assuming loyalty.
  This is a rules-accuracy point that must be verified against CR 306.8/120.3 when the
  layer/type system is built.
- Damage prevention ("prevent all damage to creatures you control") or damage
  replacement applies; if all 4 is prevented, 0 damage is dealt and no damage triggers
  occur.
- If the target has ward, the ward trigger goes on the stack above Heated Debate (the
  spell is already on the stack). Declining to pay attempts to counter, which fails.
  The spell still resolves and deals damage.
- If another effect would counter the spell and also does something else ("counter that
  spell. Draw a card."), the draw still happens; only the countering is impossible.
- If the spell is cast and all its targets are illegal at resolution, it is put into the
  graveyard by the game rule; it is not "countered" and no anti-counter effect changes
  the outcome.
- A creature that is a token can be targeted and damaged; if it dies it ceases to exist
  rather than going to a graveyard.
- In multiplayer, any player's creature/planeswalker is a legal target, including the
  caster's own; the human picker and bot policy must both span all seats.

### Human seat

- Target picker across all battlefields, filtered to creatures and planeswalkers, with
  hexproof/shroud/protection/ward legality visible and enforced. Show the 4-damage
  preview (lethal or not, loyalty remaining).
- Resolve the damage through the shared damage resolver; do not special-case the card.
- Provide the normal instant timing and stack interaction.

### Bot seat

- Deterministic target policy: prefer a target it can kill (toughness ≤ 4 creature or
  loyalty ≤ 4 planeswalker), then the highest threat; never pick a non-legal type. Use
  the same legality predicate as the human picker.
- The bot must respect "can't be countered": its counter logic must not treat this spell
  as counterable when evaluating an opponent's spell.

### Shared primitives needed

- **Spell-level "can't be countered" flag** read by all counter and ward resolution.
- **Ward** implementation (trigger on becoming the target of a spell/ability; optional
  pay; counter action) that respects the flag.
- **Single-target damage spell** with a "creature or planeswalker" type filter.
- **Planeswalker permanents** with loyalty counters, loyalty-removal damage, and
  SBA-to-graveyard at 0.
- **Damage resolver** with marking, lethal SBA, prevention/replacement, indestructible,
  and source metadata (color/type).
- **Target-legality predicate** covering hexproof, shroud, protection (D.E.B.T. for
  damage and targeting) and ward, shared by both seats.
- **Fizzle handling** for a spell whose only target is illegal (distinct from countering).

---

## 1043. Suppressor Skyguard

- **scryfall_id:** `fbdaca43-a5be-43e3-8dd9-3a5f2cd8f0d0`
- **Mana cost / mana value:** `{2}{W}{U}` / 4
- **Type line:** Creature — Human Knight
- **Power/toughness:** 2/4
- **Colors / color identity:** white and blue (`U,W`) / `U,W`
- **Keywords:** Flying
- **Set / rarity:** CLU — Ravnica: Clue Edition, rare, #46
- **Oracle text:**

> Flying
> Whenever a player attacks you, if that player has another opponent who isn't being attacked, prevent all combat damage that would be dealt to you this combat.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Can be blocked only by a creature with flying or reach; can
   block any attacker. Checked when blockers are declared and again at damage. It is a
   characteristic that can be granted/removed. The current bot only uses flying as an
   attacker heuristic and has no blocker legality at all.
2. **Attack trigger (CR 603.2, 508.1, 509.1).** "Whenever a player attacks you" triggers
   when a player declares one or more creatures as attackers that are attacking **you**.
   - It is per attacking player, not per creature: three creatures from one player
     produce one trigger, not three.
   - "Attacks you" means the player is being attacked. A creature attacking a
     planeswalker you control is not attacking you for this purpose (cards that include
     planeswalkers say "or a planeswalker you control"). This definition must be shared
     with the battle/attacked-player bookkeeping.
   - It triggers for any player who can attack you, including an opponent in a
     multiplayer game; a teammate in a two-headed-giant style game cannot normally
     attack you.
   - It does not trigger on "enters attacking", on blocking, or on a creature being put
     onto the battlefield attacking (that is not an attack declaration).
   - It uses the stack, is mandatory, and can be responded to (including by removing
     Skyguard; the ability still resolves using last-known information).
3. **Intervening-if condition (CR 603.4).** "if that player has another opponent who
   isn't being attacked" is checked **both** when the trigger would be put on the stack
   and again at resolution.
   - "Another opponent" means an opponent of the attacking player other than you.
   - "Isn't being attacked" means that player is not currently being attacked by any
     attacking creature in this combat. A player whose planeswalker is attacked is not
     themselves "being attacked" (consistent with the same definition used in ability 2).
   - In a two-player game the attacking player has no other opponent, so the condition is
     false and the ability does nothing. This must be the explicit 1v1 result, not an
     accidental one.
   - In a three-player game, if the attacker attacks you and the only other opponent, that
     opponent *is* being attacked, so the condition is false. If the attacker attacks
     only you and leaves a third opponent unattacked, the condition is true.
   - With four or more players, at least one other opponent must be unattacked.
   - At resolution the condition is rechecked: if the unattacked opponent is now being
     attacked, has been eliminated, or otherwise stopped being an eligible unattacked
     opponent, the ability does not resolve and no prevention is created.
4. **Effect: prevent all combat damage to you this combat (CR 615, 614.9).** On
   resolution, create a continuous prevention effect: all **combat** damage that would
   be dealt to **you** (the player; not your creatures or planeswalkers) this combat is
   prevented.
   - "Combat damage" is damage dealt during the combat damage step (including a
     first-strike damage step if the engine has one); fight/other damage is not combat
     damage.
   - The effect has duration "this combat": it expires at end of combat (end of the
     combat phase), not at end of turn.
   - It prevents damage from any source, including a creature you control if some effect
     causes it to deal combat damage to you. It does not prevent damage to your
     planeswalkers or creatures.
   - Prevention is not a shield with a finite amount; it is a blanket "all" effect.
   - Multiple Skyguards create multiple prevention effects; applying more than one is
     idempotent and must not double-prevent or create a negative amount.
5. **Damage interactions.** Because the damage is prevented, it is not dealt:
   - trample still assigns lethal damage to blockers and may assign excess to the
     player, but the excess to the player is prevented; trample does not "redirect" it
     elsewhere;
   - lifelink on the attacker gains nothing for the prevented portion;
   - deathtouch/toxic/poison and "whenever this deals damage" triggers do not happen for
     prevented damage;
   - damage triggers on the player ("whenever a source deals damage to you") do not
     trigger.
6. **Order of operations in combat.** The trigger is put on the stack in the declare
   attackers step, so it normally resolves before blockers and damage. If combat ends
   before it resolves (unusual), "this combat" has already ended and the prevention
   effect has no window to apply.

### Edge cases

- 1v1: condition false, no trigger effect. This is the common case and must not prevent
  combat damage.
- Three players, attacker attacks only you, third player unattacked: prevention applies
  to all combat damage to you this combat. It also applies to damage from a *different*
  player's attackers later in the same combat (the effect is "all combat damage to you
  this combat", regardless of source).
- Three players, attacker attacks you and the third player: condition false at trigger
  time, no trigger. Even if the third player's creatures all die before damage, the
  condition is not re-evaluated into existence; the trigger was never put on the stack.
- The trigger is put on the stack and then the third opponent is eliminated in response:
  at resolution the intervening-if fails; no prevention.
- The trigger is put on the stack and then the third opponent becomes attacked by
  another player's creature in the same combat: condition fails at resolution; no
  prevention.
- Two Skyguards controlled by the same player: two triggers, two prevention effects; the
  damage is prevented once, not twice (prevention does not create negative damage).
- Skyguard leaves the battlefield after triggering: the trigger still resolves and
  creates the prevention. It is a triggered ability, not a static ability.
- Skyguard is blinked before the trigger resolves: the trigger still resolves; the new
  Skyguard does not retroactively create a second effect.
- Attacker controls a creature with trample and the blocker dies: excess is assigned to
  you but prevented; the attacker's controller gains no life from lifelink on that
  excess.
- Damage to a planeswalker you control is not prevented by this effect; the attacker can
  still damage it.
- Poison/toxic damage to you that is combat damage is prevented and gives no poison.
- If a "damage can't be prevented" effect applies to the source, the prevention does not
  apply, and the damage is dealt normally (CR 615.1). This is a source-level override.
- In a game with an eliminated third player, they are no longer an opponent; check
  living players only.

### Human seat

- No choice: the trigger is automatic. Surface a clear log/indicator that combat damage
  to the human is prevented this combat, and apply it in the human's damage/attack
  resolution path.
- If the human is the attacker and the defending bot has Skyguard, the human's damage to
  that bot is prevented when the intervening-if holds; the UI must show 0 damage.
- The human must not be offered a "prevent" toggle; it is mandatory.

### Bot seat

- When a bot attacks the human (or another bot) who controls Skyguard, the bot's damage
  calculation must consult the same prevention effect and multiplayer condition before
  emitting `damage_you`/`BotEvent` damage.
- The bot's attack policy should prefer attacking a player/planeswalker not protected by
  the prevention (or the planeswalker), and must never assume its full attack power will
  land.
- A bot controlling Skyguard must produce the trigger for each player that attacks it,
  with the same intervening-if logic.

### Shared primitives needed

- **Flying blocker legality** and reach (shared by both seats).
- **Attack-declaration event** carrying the attacking player and the full set of attacked
  players/planeswalkers, distinct from "entered attacking".
- **Intervening-if recheck** support on triggered abilities.
- **Multiplayer seat graph** with opponents, living/eliminated status, and "who is being
  attacked this combat".
- **Combat-damage prevention effect** with a "this combat" duration, applied by the
  shared damage resolver, including lifelink/trample/toxic/deathtouch side effects and
  "damage can't be prevented" overrides.
- **"Attacks you" definition** distinct from "attacks you or a planeswalker you control".

---

## 1044. Cache Grab

- **scryfall_id:** `dfd977dc-a7c3-4d0a-aca7-b25bd154e963`
- **Mana cost / mana value:** `{1}{G}` / 2
- **Type line:** Instant
- **Power/toughness:** none
- **Colors / color identity:** green / green
- **Keywords field:** `Food, Mill` (keyword actions/token names, not abilities on this card)
- **Set / rarity:** BLB — Bloomburrow, common, #167
- **Oracle text:**

> Mill four cards. You may put a permanent card from among the cards milled this way into your hand. If you control a Squirrel or returned a Squirrel card to your hand this way, create a Food token. (To mill four cards, put the top four cards of your library into your graveyard. A Food token is an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")

### Abilities, triggers, statics and choices

1. **Mill four (CR 701.13).** Put the top four cards of your library into your graveyard.
   - If the library has fewer than four cards, mill all of them; milling never causes a
     loss for an empty or short library.
   - Record the exact set of cards milled "this way", by object identity, for the later
     choices. The set is captured even if a card immediately leaves the graveyard due to
     a replacement or trigger.
   - Milling is a zone change from library to graveyard; replacement effects that change
     where a card goes apply. If a card is exiled instead of being put into the graveyard,
     it is not in the graveyard for the optional choice.
   - Milling can trigger "whenever you mill" / "whenever a card is put into your graveyard
     from your library" abilities. Those triggers wait until the spell finishes resolving.
2. **Optional choose-one from the milled set (CR 608.2d).** "You may put a permanent card
   from among the cards milled this way into your hand."
   - This is an **optional choice made during resolution**, not a target. The spell has no
     targets and cannot fizzle for lack of targets.
   - The eligible set is exactly the cards milled by this instruction that are still in
     the graveyard. A milled card that was replaced or moved is not eligible.
   - The chosen card must be a **permanent card**: artifact, battle, creature,
     enchantment, land, planeswalker. Instants and sorceries are not permanent cards.
   - For a modal double-faced card, use the front face to decide whether it is a
     permanent card (the face that would be put onto the battlefield/into hand); do not
     look at the back-face types.
   - Choose at most one; choosing none is legal. If no permanent card is among the milled
     cards, the choice is skipped.
3. **Conditional Food token (CR 608.2c, 111.10).** "If you control a Squirrel or returned
   a Squirrel card to your hand this way, create a Food token."
   - A single "if" clause evaluated once, after the optional return, as part of the same
     resolution. It is not a trigger and cannot be responded to separately.
   - Condition A: you control a permanent with the **Squirrel** subtype at that moment
     (normally a creature; a changeling creature qualifies because changeling grants every
     creature type; a noncreature permanent that somehow has the subtype qualifies too,
     because the text says "a Squirrel", not "a Squirrel creature").
   - Condition B: the card you returned to your hand this way is a **Squirrel card**. A
     changeling card in the graveyard is every creature type (changeling is a
     characteristic-defining ability that functions in all zones), so it qualifies. If you
     returned nothing, condition B is false.
   - If either condition holds, create **one** Food token, not one per condition.
   - Food token definition (CR 111.10m / predefined token): a colorless artifact token
     named Food with the subtype Food and the activated ability
     `{2}, {T}, Sacrifice this token: You gain 3 life.` It is not a creature, has no P/T,
     enters untapped, and ceases to exist when it leaves the battlefield.
   - The Food's ability is a normal activated ability (not a mana ability): it uses the
     stack and can be responded to. Its `{T}` cost is not restricted by summoning
     sickness because the token is not a creature.
4. **No targets, no modes, instant timing.** The spell can be cast any time the caster
   has priority. Copies resolve independently: each copy mills four and can create its
   own Food.
5. **Countering/fizzling.** If the spell is countered it does nothing. Because it has no
   targets, it cannot be made to fizzle by target illegality.

### Edge cases

- Empty library: mill 0, no eligible card, condition A can still create Food if you
  control a Squirrel.
- Library with 2 cards: mill 2, choose from those 2 only; the other 2 "mills" do not
  happen and do not create a loss.
- All four milled cards are instants/sorceries: no optional return; condition B false;
  Food only if condition A.
- The only permanent card milled is a battle or planeswalker: it is eligible; the engine
  must not assume "permanent" means creature/land/artifact only.
- A milled permanent card is exiled instead of put into the graveyard by a replacement:
  it is not eligible and condition B cannot use it.
- You return a Squirrel card and also control a Squirrel: still one Food.
- You return a non-Squirrel and control no Squirrel: no Food.
- You control a Squirrel that is also a noncreature permanent (unusual type-changing
  effect): still satisfies "control a Squirrel".
- Changeling: a changeling creature you control satisfies "control a Squirrel"; a
  changeling card among the milled cards satisfies "a Squirrel card".
- A Squirrel card returned to hand is a card in hand, so it is not "controlled"; the
  separate clause exists precisely for that case.
- If the Food token is created and then the game checks state-based actions, nothing
  happens (0/0 creature rule does not apply; Food is not a creature).
- If the optional return and Food creation are separated by a replacement effect on the
  return (not expected here), evaluate the condition against what actually happened.
- In multiplayer, "you" is the spell's controller; only their library/Squirrel/Food are
  involved.
- Do not treat the printed `Food`/`Mill` keyword tags as abilities or keywords on the
  spell; they are keyword actions/token names.

### Human seat

- After milling, show a modal with the milled cards, marking which are permanent cards,
  with a "none" option; choosing one moves it to hand through the shared zone-change
  resolver.
- Show a clear indicator of both Food conditions and create the token through the shared
  token factory.
- Mill must be visible (the cards milled) and must not be confused with discard.

### Bot seat

- Deterministic policy: choose the best permanent card from the milled set by a stable
  heuristic (e.g. highest mana value creature/permanent, then name), and choose none if
  no permanent or no beneficial card.
- Evaluate the Food condition with the same subtype predicate as the human seat; never
  create a Food from the name or from the spell's own text.
- Use the shared mill resolver so the bot's library order and graveyard match the human's
  event model.

### Shared primitives needed

- **Mill N resolver** (library→graveyard, short-library safe, replacement-aware) that
  returns the set of milled card identities.
- **Non-target "choose one from a set" choice** with a "none" option, shared by both
  seats.
- **Permanent-card classifier** using the front face (artifact/battle/creature/
  enchantment/land/planeswalker; excludes instant/sorcery).
- **Subtype query** on a battlefield permanent and on a card in a graveyard/hand, including
  changeling.
- **Predefined Food token** factory, plus Squirrel/Mite/Frog-style typed token definitions
  generally.
- **Conditional resolution clause** ("if X, do Y") evaluated at resolution, not as a
  trigger.
- **Zone-change to hand** with replacement hooks.

---

## 1045. Bothersome Quasit

- **scryfall_id:** `6e9a0a23-cd62-4762-b751-ac0159a1b3c5`
- **Mana cost / mana value:** `{2}{R}` / 3
- **Type line:** Creature — Demon
- **Power/toughness:** 3/2
- **Colors / color identity:** red / red
- **Keywords:** `Menace`, `Goad` (Menace is a keyword ability; Goad is a keyword action
  and a designation, not a keyword ability of this creature)
- **Set / rarity:** CLB — Commander Legends: Battle for Baldur's Gate, rare, #674
- **Oracle text:**

> Menace
> Goaded creatures your opponents control can't block.
> Whenever you cast a noncreature spell, goad target creature an opponent controls. (Until your next turn, that creature attacks each combat if able and attacks a player other than you if able.)

### Abilities, triggers, statics and choices

1. **Menace (CR 702.111).** A creature with menace can be blocked only by two or more
   creatures; a single blocker is illegal. A blocked-by-zero or blocked-by-two-or-more
   declaration is legal. It affects only blocking, never attacking, and it is a
   characteristic that can be granted/removed. The blocker declaration must check each
   attacking menace creature and reject any declaration of exactly one blocker for it.
   Menace does not stop an opponent from choosing not to block.
2. **Static: "Goaded creatures your opponents control can't block."** A continuous static
   ability creating a "can't block" restriction.
   - The affected set is evaluated continuously: creatures that (a) currently have the
     **goaded designation** from any source and (b) are controlled by an opponent of
     Bothersome Quasit's controller.
   - It affects blocking of **any** attacker, not only Quasit. It does not affect
     attacking and does not tap anything.
   - "Your opponents" is relative to Quasit's controller. In a two-headed-giant style
     game, a goaded creature controlled by a teammate is not affected; in multiplayer, all
     other players are opponents.
   - If Quasit leaves the battlefield, the restriction ends immediately. If the creature
     stops being goaded, or its controller stops being an opponent, the restriction ends
     for it.
   - This is a static ability, not a triggered ability; it must be part of the block
     legality query, not a log message.
3. **Trigger: "Whenever you cast a noncreature spell, goad target creature an opponent
   controls."**
   - The event is **casting** a spell, not resolving it. The trigger is put on the stack
     above the just-cast spell and therefore usually resolves before that spell.
   - "Noncreature spell" means a spell that is not a creature spell. Creature spells
     include artifact creatures, enchantment creatures, etc.; a Vehicle card cast while
     not crewed is a noncreature artifact spell; a spell that is a creature on the stack is
     a creature spell. Copies are not cast and do not trigger. Casting via an alternative
     cost still counts.
   - "You" is the controller of Bothersome Quasit. The trigger can fire multiple times per
     turn, including from spells cast in response to one another.
   - Target: one **creature an opponent controls**, chosen when the trigger is put on the
     stack. If no legal target exists, the trigger is not put on the stack. At resolution
     it is rechecked; if the creature is gone, no longer a creature, or no longer controlled
     by an opponent, the ability does not resolve.
   - If the target changes controller to Quasit's controller before resolution, it is
     illegal and no goad happens. If it changes to another opponent, it is still a legal
     target (an opponent controls it) and the goad applies with Quasit's controller as the
     goader.
   - The ability resolves even if Quasit has left the battlefield (last-known information
     for the source; the trigger is independent of the source's presence).
4. **Goad action (CR 701.15).** Goading a creature gives it the **goaded designation**
   until the beginning of the goading player's next turn.
   - The affected creature must **attack each combat if able**.
   - It must attack **a player other than the goading player if able**.
   - "If able" accounts for tapped state, summoning sickness, Defender or other "can't
     attack" effects, attack costs, and whether any legal attack exists. If it can attack
     but only the goading player, it must still attack that player (it attacks if able);
     if it cannot attack at all, there is no penalty.
   - Attacking a planeswalker is **not** attacking a player. If the only way to satisfy
     "a player other than the goader" is to attack the goader, then that requirement
     cannot be met and the "attack each combat if able" requirement governs.
   - If a creature is goaded by **multiple players**, it must attack a player other than
     each of them if able; if that is impossible, it attacks if able and may attack a
     goading player. (Implement per-goader requirements; do not collapse to one boolean
     without keeping the set of goaders.)
   - Goading is not cumulative in the "must attack twice" sense; multiple goads from the
     same player are redundant, but each goad instance has its own expiry. Track goaders
     as a set with expiries.
   - A goaded creature that is also affected by Quasit's "can't block" still must attack.
5. **Interaction between the static and the trigger.** Goading an opponent's creature via
   the trigger both forces it to attack and (through Quasit's static) prevents it from
   blocking, provided it remains an opponent's goaded creature while Quasit is on the
   battlefield.
6. **Menace and blocking math.** Quasit itself is a menace attacker: declare two or more
   blockers or none. If an opponent's only available blockers are goaded (and thus cannot
   block), they cannot satisfy menace either.

### Edge cases

- Casting Quasit itself is a creature spell and does not trigger its own ability.
- Casting a noncreature spell with no legal target (no opponent creatures): the trigger is
  not put on the stack; the spell still resolves.
- The targeted creature is sacrificed in response: no goad.
- The targeted creature changes controller to you in response: it is illegal at
  resolution; no goad.
- The targeted creature changes controller to a different opponent: still legal; goad
  applies relative to the new controller being an opponent.
- You cast two noncreature spells: two triggers; you may goad the same creature twice
  (redundant requirements, separate expiries) or two different creatures.
- Goad expires at the beginning of the goading player's next turn, even if Quasit has left
  the battlefield. The static "can't block" ends when Quasit leaves, independent of the
  goad designation.
- A goaded creature with "can't attack" or Defender is not forced; "if able" is false.
- A goaded creature that must attack but whose controller has no legal attack (e.g. a
  Moat-style effect) is not forced.
- A goaded creature controlled by an opponent of Quasit but not by an opponent of the
  goading player: "your opponents" is Quasit's controller's perspective; the block
  restriction and the goad requirement use different "you" referents. Both are Quasit's
  controller here because the same player goaded, but the engine must not conflate them.
- If Quasit changes controller, the static ability's "your opponents" and the trigger's
  "you" follow the new controller from that point; already-created goad designations keep
  the original goader.
- Menace plus "can block only one creature": the single-blocker option is still illegal
  for a menace attacker.
- If a creature has menace from Quasit and is also goaded, being unable to block is
  separate from being unable to be blocked by one creature.
- Token creatures can be goaded and are affected by the static ability.
- A creature that stops being a creature (e.g. a Vehicle that is no longer crewed) cannot
  be a goad target if it is not a creature at resolution; the trigger does nothing.

### Human seat

- Show the goad designation on each creature, with the goader and expiry, and enforce the
  attack requirement in the human's attack declaration (if the human controls a goaded
  creature, the UI must refuse an illegal "doesn't attack" or "attacks the goader"
  declaration when another player is legally attackable).
- Enforce Quasit's "can't block" static in any human blocking UI.
- When the human casts a noncreature spell and controls Quasit, present the target picker
  for opponent creatures and apply goad.
- Menace must be enforced in declare-blockers.

### Bot seat

- Bots must not be able to attack with a goaded creature in violation of the requirement,
  and must attack if able. The bot attack policy (`runCombat`) must consult goad
  requirements, not only power/life heuristics.
- Bots must treat goaded creatures as unable to block when Quasit (controlled by an
  opponent) is on the battlefield, and must compute this in `defendAgainst`.
- When a bot casts a noncreature spell and controls Quasit, pick a deterministic goad
  target and apply the same goad state as the human seat. Bots must also respect an
  opponent's Quasit when choosing attackers/blockers.
- Bots must respect menace when assigning blockers (two or more, or none).

### Shared primitives needed

- **Menace** in a shared blocker-legality predicate.
- **Goad designation** model: per-creature set of goaders with expiries, plus attack
  requirement enforcement (must attack; must attack a player other than each goader if
  able) integrated into both seats' declare-attackers flow.
- **"Can't block" continuous restriction** from static abilities, evaluated in block
  legality.
- **Cast trigger for noncreature spells**, including distinguishing creature vs
  noncreature spells on the stack.
- **Target creature an opponent controls** predicate, shared.
- **Multiplayer opponent/controller-relative logic** used by both the static and the
  trigger (do not conflate the two "you" referents).
- **Planeswalker-vs-player attack distinction** in the goad requirement.

---

## 1046. The Juzam Master

- **scryfall_id:** `40462719-7be6-4d6d-ac59-a0e820ed06d3`
- **Mana cost / mana value:** `{2}{B}{B}` / 4
- **Type line:** Legendary Creature — Human Wizard
- **Power/toughness:** 4/5
- **Colors / color identity:** black / black
- **Keywords:** none
- **Set / rarity:** UNK — Unknown Event, rare, #20240606 (playtest/event printing; it is
  not legal in sanctioned formats, but its rules must be implemented if it is present)
- **Oracle text:**

> Creatures you control get +1/+0 and have "At the beginning of your upkeep, this creature deals 1 damage to you."

### Abilities, triggers, statics and choices

1. **Static continuous ability with two parts.** The whole sentence is one static ability
   that generates two continuous effects:
   - a **+1/+0** power/toughness modification (layer 7c) for creatures you control; and
   - an **ability grant** (layer 6) giving each creature you control the quoted triggered
     ability.
   Both parts share the same affected set and are evaluated continuously.
2. **"Creatures you control" (CR 109.4, 611.2).** The set is determined continuously from
   the current game state, not locked at the time The Juzam Master entered:
   - it includes The Juzam Master itself (it is a creature you control), so it gets +1/+0
     and the granted trigger;
   - it includes tokens, animated permanents and creatures that enter later;
   - it excludes a permanent that is not currently a creature; if it later becomes a
     creature it gains both, and if it stops being a creature it loses both;
   - it updates immediately if The Juzam Master changes controller (the new controller's
     creatures are affected, the old controller's are not).
3. **Power/toughness modification (layer 7c).** +1/+0 adds 1 to power only. It is not a
   counter; it stacks with +1/+1 counters and other anthems by addition within the layer.
   Multiple The Juzam Masters each add +1/+0 (cumulative). Power can become negative only
   after all additions; use the layer result.
4. **Granted triggered ability (layer 6, CR 113.2a).** Each creature you control has the
   ability:
   `At the beginning of your upkeep, this creature deals 1 damage to you.`
   - The granted ability's "you" refers to the controller of the object that has the
     ability, i.e. the controller of each affected creature. Because the grant is to
     creatures you control, that is The Juzam Master's controller.
   - At the beginning of that player's upkeep, **each** affected creature triggers
     separately. All these triggers are controlled by the same player; the player orders
     them. Each resolves as its own object on the stack.
   - A creature that enters after the beginning of the upkeep did not exist at the trigger
     point and does not trigger that turn. A creature that leaves before the trigger point
     does not trigger.
   - The ability triggers once per instance. If a creature has the ability from two
     separate grants (two The Juzam Masters), it has two instances and triggers twice, for
     2 damage per upkeep. (CR 113.2a: multiple instances of a triggered ability each
     trigger.)
   - The damage is dealt as the trigger resolves, by that creature as the source. The
     trigger is mandatory (no "may").
   - If the source creature has left the battlefield, the trigger still resolves using the
     creature's last-known characteristics for the damage (e.g. lifelink if it had it at
     the relevant time).
5. **Damage details.** The damage is dealt to a **player** (the ability's controller).
   - It is damage, not life loss: it can be prevented, replaced, and it triggers
     "whenever a source deals damage to you"; it is not affected by "you can't lose life".
   - If the creature has **lifelink**, its controller (the same player) gains life equal
     to the damage, so the net life change is 0 for 1 damage; the life gain and damage are
     still separate events and both trigger.
   - If the creature has **infect**, the damage to a player gives that player poison
     counters instead of causing life loss (CR 120.3b), so it can contribute to a poison
     loss.
   - Deathtouch is irrelevant to damage dealt to a player. Wither is irrelevant.
6. **Legendary supertype (CR 704.5j).** If a player controls two or more legendary
   permanents with the same name, that player chooses one and the rest are put into their
   owner's graveyard as a state-based action. Both seats need this; it also means a second
   The Juzam Master normally cannot coexist under the same controller (though a copy effect
   or a different controller can create the multiple-grant interaction across seats).
7. **Timing/priority.** The granted ability is a beginning-of-upkeep triggered ability. It
   is put on the stack at the beginning of the upkeep step, before the draw step. It can be
   responded to. Damage resolves in trigger order chosen by the controller.

### Edge cases

- The Juzam Master itself takes 1 damage each of its controller's upkeeps (it grants
  itself the ability). With two copies it takes 2.
- A creature with 0 toughness from other effects dies as an SBA before the upkeep; it does
  not trigger.
- A creature that gains the ability mid-upkeep (after the trigger point) does not trigger
  until the next upkeep.
- A creature that loses the ability before the trigger point (e.g. The Juzam Master left)
  does not trigger. If it already triggered, removing The Juzam Master does not remove the
  trigger from the stack.
- If The Juzam Master is removed in response to the upkeep triggers, the triggers still
  resolve and deal damage; the granted ability is not a continuous effect on the stack.
- If a creature leaves the battlefield after triggering, the damage is still dealt by it
  (last-known information); lifelink/infect/last-known characteristics apply as they were.
- If the controller of a creature changes between trigger and resolution, the trigger's
  controller remains the player who controlled it when it triggered; "you" in the granted
  ability is that player. The creature's current controller is not the trigger controller.
- The +1/+0 is not a counter and does not interact with proliferate; +1/+1 counters do.
- If a creature's power is reduced to 0 or less by other effects, the +1/+0 still applies
  in layer 7c before the final check; the creature may still die to 0 toughness only if
  toughness is 0 (power 0 does not kill).
- Two The Juzam Masters controlled by different players each grant their own controller's
  creatures; a creature controlled by player A does not get player B's anthem or trigger.
- If a permanent is both a creature and another type, it is still affected (it is a
  creature you control).
- In a multiplayer game, the upkeep is the controller's own upkeep, not each opponent's.
- A copy of The Juzam Master (e.g. a token copy) grants the ability too; the legend rule
  applies to the original name if both are legendary and controlled by the same player.
- If the life loss from damage brings the player to 0 or less, the player loses as an SBA;
  any remaining upkeep triggers still on the stack are irrelevant because the game ends.

### Human seat

- Display the anthem in the effective P/T of every creature, including The Juzam Master
  itself, and recompute immediately on control/type changes.
- At the beginning of the human's upkeep, create one trigger per affected creature (two per
  creature per copy of The Juzam Master) and let the human order them; resolve each as 1
  damage to the human, with lifelink/infect/prevention applying.
- Show the life total change and any poison/lifelink result.

### Bot seat

- Include the anthem in `botPower`/`botToughness` and in combat math.
- At each bot's upkeep, emit one self-damage event per affected creature (and per granted
  instance), applying lifelink/infect/prevention with the shared damage resolver. The bot
  must account for possibly killing itself and must not skip mandatory self-damage.
- The bot must not treat the granted ability as optional or as a one-time effect.

### Shared primitives needed

- **Layer system**: layer 6 ability granting and layer 7c P/T modification, with continuous
  set evaluation and control/type-change recalculation.
- **Granting triggered abilities**, including multiple instances from multiple sources.
- **Beginning-of-upkeep trigger per permanent** with ordering among the controller's
  triggers.
- **Damage resolver** with source identity, lifelink, infect/poison, prevention, and
  last-known information.
- **Legend rule SBA** for both seats.
- **Anthem-aware P/T query** used by the human display and the bot combat math.

---

## 1047. Skrelv's Hive

- **scryfall_id:** `e2652c4d-38a7-4014-94bb-7efd277de992`
- **Mana cost / mana value:** `{1}{W}` / 2
- **Type line:** Enchantment
- **Power/toughness:** none
- **Colors / color identity:** white / white
- **Keywords field:** `Corrupted` (an ability word, not a keyword)
- **Set / rarity:** FRC — Reality Fracture Commander, rare, #33
- **Oracle text:**

> At the beginning of your upkeep, you lose 1 life and create a 1/1 colorless Phyrexian Mite artifact creature token with toxic 1 and "This token can't block."
> Corrupted — As long as an opponent has three or more poison counters, creatures you control with toxic have lifelink.

### Abilities, triggers, statics and choices

1. **Upkeep trigger (CR 603.2, 503.1).** "At the beginning of your upkeep" triggers once
   at the beginning of the controller's upkeep step (before the draw step). It uses the
   stack and is mandatory. If the Hive leaves the battlefield after triggering, the
   trigger still resolves.
   - The trigger's "you" is the controller of the Hive when the trigger is put on the
     stack. If control changes later, the trigger's controller remains the original
     controller.
   - Two Hives controlled by the same player produce two separate triggers.
2. **Lose 1 life (CR 118.3, 119.2).** Losing life is not damage:
   - it cannot be prevented by damage-prevention effects and is unaffected by "prevent all
     damage";
   - it is affected by effects that say "you can't lose life";
   - it triggers "whenever you lose life".
   The life loss and the token creation are both part of one resolution; the player loses
   the life first (text order), then creates the token, all before state-based actions are
   checked. A player who reaches 0 or less loses the game as an SBA after the trigger
   resolves; the token still entered.
3. **Token: 1/1 colorless Phyrexian Mite artifact creature with toxic 1 and "This token
   can't block." (CR 111.10, 702.164).**
   - Name: Phyrexian Mite. Types: artifact and creature; creature subtypes: Phyrexian and
     Mite. Color: colorless. P/T: 1/1. Mana value: 0 (no mana cost).
   - **Toxic 1** is a static ability: damage dealt by this creature to a **player** also
     causes that player to get 1 poison counter. It applies to combat and noncombat damage
     dealt by the creature, not to damage dealt to creatures/planeswalkers. Multiple
     instances of toxic are cumulative (a creature with two toxic 1 instances gives 2
     poison); this token has one.
   - The token also has the static restriction "This token can't block." It can attack
     normally (subject to summoning sickness).
   - The token enters untapped and is summoning sick unless it has haste (it does not).
   - Tokens cease to exist when they leave the battlefield; they cannot be in a graveyard,
     hand, library or exile as cards.
4. **Poison counters (CR 122.1f, 704.5c).** A player with ten or more poison counters
   loses the game as a state-based action. Poison is per player and independent of life.
   The human table currently displays poison but does not enforce the loss; the bot does.
   Both must enforce it identically once toxic is implemented.
5. **Corrupted static ability (CR 605? no — 604/611).** "Corrupted" is an **ability word**
   with no rules meaning. The actual ability is a continuous static ability with an
   "as long as" condition:
   - Condition: **an opponent** (relative to the Hive's controller) has **three or more
     poison counters**. Any single opponent satisfies it; it is not a sum over opponents
     and it is not "each opponent".
   - Effect: **creatures you control with toxic** have **lifelink**.
   - "With toxic" means creatures that currently have the toxic keyword, from any source
     and with any value, including the Mite tokens and any other toxic creature. It is
     checked continuously; a creature that gains or loses toxic gains or loses the
     lifelink accordingly.
   - Lifelink (CR 702.15) is a static ability: damage dealt by a source with lifelink
     causes its controller to gain that much life. It applies to all damage the creature
     deals (combat and noncombat). Multiple instances of lifelink are redundant, not
     multiplied.
   - The ability is continuous and conditional, not a trigger: there is no "when the
     opponent reaches three poison" event. The lifelink is on whenever the condition is
     true, and off when it becomes false.
   - If the Hive leaves the battlefield, the grant ends (the Mite tokens lose lifelink
     unless another effect grants it). The poison counters remain.
6. **Self-enabling loop.** The Mite tokens have toxic, so their damage can raise an
   opponent to three poison and turn on the Hive's lifelink for all toxic creatures you
   control. The token's "can't block" means it must attack (or deal damage another way) to
   contribute poison.

### Edge cases

- At 1 life, the trigger resolves: lose 1 (to 0), create the token, then lose the game as
  an SBA. The token exists momentarily but the game ends.
- "You can't lose life" prevents the life loss but does **not** prevent the token
  creation; the trigger still resolves and creates the token.
- An opponent at exactly 3 poison satisfies Corrupted. At 2 it does not. Removing poison
  below 3 turns lifelink off immediately (no trigger).
- Two opponents at 2 poison each do not satisfy "an opponent has three or more" (the
  condition is per opponent, not total).
- A creature you control gains toxic after Corrupted is already on: it immediately has
  lifelink while the condition holds.
- A creature with toxic dies or loses toxic: irrelevant to the condition; its lifelink
  grant ends.
- The Mite token's own toxic 1 can put an opponent to 10 poison and win; the 10-poison
  SBA must be checked after damage.
- If the damage that would be dealt by a toxic creature is prevented, no damage is dealt,
  so no poison counters are added (toxic applies to damage actually dealt).
- If the damage is dealt to a planeswalker, toxic does not add poison (it only applies to
  players).
- If a toxic creature also has infect (unlikely but possible), the poison from infect and
  toxic both apply per the rules; implement them as separate contributions to the same
  damage event.
- If the Mite token is copied or becomes a copy of something, its toxic/can't-block
  characteristics follow the copy rules; copiable values include the printed token
  abilities.
- The token is colorless even though the Hive is white; do not derive its color from the
  source.
- The token's name "Phyrexian Mite" is both its name and its two creature subtypes in
  common usage; the engine should store subtypes explicitly, not parse the name.
- Multiple Hives: each triggers and creates its own token; the Corrupted condition is
  shared (same opponent pool), and each Hive grants lifelink independently (redundant).
- In a multiplayer game, the upkeep is the controller's upkeep; "an opponent" includes any
  other player, and poison on any one of them counts.

### Human seat

- Implement the upkeep trigger with lose-1-life then create-token in one resolution, and
  show both effects. Enforce 10-poison loss for the human and opponents.
- Create the Mite token through the shared token factory with the correct types, color,
  P/T, toxic and can't-block restriction.
- Track poison on every player, add poison from toxic damage, and recompute the Corrupted
  lifelink grant continuously. Show lifelink on affected creatures.

### Bot seat

- `OpponentState.poison` exists; add toxic damage to it and enforce ≥10 as elimination
  (already partially done in `isOut`).
- Emit the upkeep self-damage and token creation each bot upkeep; include the Mite in the
  bot battlefield with toxic/can't-block.
- When a bot's toxic creatures deal damage, add poison; when the bot controls the Hive,
  grant lifelink to its toxic creatures. Bots must also respect an opponent's Hive's
  lifelink when computing combat.
- Bots must apply the Mite's can't-block in defense.

### Shared primitives needed

- **Beginning-of-upkeep trigger** (existing parser covers "lose life" but not token
  creation as a combined effect, and not for both seats).
- **Lose-life resolver** distinct from damage.
- **Predefined token factory** for the Phyrexian Mite: colorless artifact creature 1/1,
  subtypes Phyrexian/Mite, toxic 1, "can't block", mana value 0.
- **Toxic keyword and poison counters**: per-player poison, poison from damage, 10-poison
  loss SBA, per-source toxic value.
- **"As long as" conditional static effect** granting lifelink to a filtered set.
- **Ability-granting layer** for lifelink, and a continuous condition evaluator.
- **"Can't block" restriction** in block legality.

---

## 1048. Ashiok's Forerunner

- **scryfall_id:** `781bfbae-acd9-4583-88d2-d31978eef565`
- **Mana cost / mana value:** `{3}{U}{B}` / 5
- **Type line:** Creature — Human Wizard
- **Power/toughness:** 3/3
- **Colors / color identity:** blue and black (`B,U`) / `B,U`
- **Keywords:** Flash
- **Set / rarity:** THB — Theros Beyond Death, rare, #277
- **Oracle text:**

> Flash
> When this creature enters, you may search your library and/or graveyard for a card named Ashiok, Sculptor of Fears, reveal it, and put it into your hand. If you search your library this way, shuffle.

### Abilities, triggers, statics and choices

1. **Flash (CR 702.8).** The spell may be cast at any time its controller could cast an
   instant — during any player's turn, in response, during combat — and not only at
   sorcery speed. Flash is a static ability of the card while it is a spell; it does not
   grant flash to anything else and does not change when the permanent later resolves.
2. **Enter-the-battlefield trigger (CR 603.2).** "When this creature enters" triggers once
   per entry from any zone (cast, reanimated, blinked, put onto the battlefield). It uses
   the stack and is mandatory; the **may** applies only to searching. It resolves even if
   Ashiok's Forerunner has left the battlefield by then.
3. **Optional search over two zones (CR 701.19).**
   - "You may search your library and/or graveyard": the controller may decline entirely,
     search only the library, search only the graveyard, or search both. The "and/or"
     explicitly permits both.
   - The search is for a card with the **exact name "Ashiok, Sculptor of Fears"**. No
     other name qualifies, regardless of type, color or similarity. The local catalog
     contains that card: `36a5fc37-e7bd-41a9-88ac-74a3f14fea8b`, `{4}{U}{B}`, Legendary
     Planeswalker — Ashiok, THB. That is the only legal find.
   - Searching is not targeting; there is no target and the trigger cannot fizzle for
     target illegality.
   - **Fail to find (CR 701.19b):** a player searching for a card with specific
     characteristics may choose not to find it even if it is present. So the controller may
     search, find nothing and shuffle. If they choose to take it, they must reveal it and
     put it into their hand (the reveal/put are part of the permitted action once the card
     is found).
   - If the named card is in the graveyard, taking it is a graveyard→hand zone change. If
     it is in the library, it is a library→hand zone change.
   - Searching a hidden library is private, but the reveal makes the found card public.
4. **Reveal and hand (CR 701.20).** If a card is found, reveal it (show it to all players)
   and put it into the controller's hand. It is not cast, not put onto the battlefield,
   and does not trigger anything for being revealed or put into hand beyond normal
   zone-change triggers.
5. **Shuffle condition (CR 701.20).** "If you search your library this way, shuffle."
   Shuffle the controller's library if — and only if — the controller searched the
   library, even if they found nothing or chose not to find. Searching only the graveyard
   does not shuffle. Declining the search does not shuffle. The shuffle happens as part of
   the trigger's resolution, after the card (if any) is put into hand.
6. **Choices and hidden information.** The controller chooses whether to search, which
   zones, and whether to find. The opponent sees the shuffle (if the library was searched)
   and the revealed card (if one was found). In a two-player game, the library search is
   not public but the shuffle is observable.

### Edge cases

- No Ashiok, Sculptor of Fears anywhere: the controller may still choose to search the
  library, fail to find, and shuffle; or decline. Both are legal and result in no card.
- The card is in the graveyard and the library is searched too: the controller chooses
  which copy (if multiple) to take; the search covers both zones, but only one card is put
  into hand.
- Two copies of the named card in the graveyard: choose one.
- The controller declines: no shuffle, no reveal.
- The controller searches only the graveyard: no shuffle.
- The controller searches both zones but finds only in the graveyard: the library was
  searched, so shuffle anyway.
- The found card is a planeswalker; it is put into hand as a card, not onto the
  battlefield and not with loyalty. It can be cast later normally.
- The trigger is put on the stack and Ashiok's Forerunner is destroyed in response: the
  trigger still resolves and can search.
- The player has no library (all cards gone): searching the library finds nothing; if
  they "search the library", they shuffle an empty library (a no-op); they can instead
  take from the graveyard if present.
- A "you can't search your library" effect (e.g. Aven Mindcensor-style) is not present
  here, but if it were, the library search would be prohibited while the graveyard search
  could still work; implement the zones separately.
- If an effect replaces the search or the shuffle, apply it; nothing on this card resists
  replacement.
- If the card is put into hand and then the hand size check applies later, that is a
  separate cleanup, not part of this trigger.
- Copies of Ashiok's Forerunner entering (e.g. token copies) each trigger separately.

### Human seat

- Present an optional search dialog covering both the library and the graveyard, with a
  "decline" option and a "fail to find" path. Filter to the exact card name and show only
  legal copies.
- Reveal the found card to the table, move it to hand, and shuffle the library with a
  visible, persisted shuffle. Do not shuffle when only the graveyard was searched or the
  search was declined.
- Do not target; the dialog is a resolution choice.

### Bot seat

- Deterministic policy: if a legal Ashiok, Sculptor of Fears exists in the graveyard or
  library, take it (prefer the graveyard to avoid a shuffle only if the engine treats that
  as equivalent; both are legal). Otherwise decline or search-and-fail; if it searched the
  library, shuffle.
- Use the shared search/shuffle resolver so library order, reveal and hand contents match
  the human seat. The bot must not magically know hidden library contents beyond the
  search it is entitled to perform.

### Shared primitives needed

- **Flash** / instant-speed casting (partially present via `isInstantSpeed`; needs to be
  enforced in the cast flow for both seats).
- **General ETB trigger** (shared with 1041).
- **Optional search** over a chosen set of zones ("library and/or graveyard") with
  decline and fail-to-find.
- **Named-card search predicate** using exact name, shared by both seats.
- **Reveal** action and **library→hand / graveyard→hand** zone changes.
- **Persisted shuffle** primitive with a visible event; the library order must survive
  resolution and be shared by both seats.
- **Hidden-information policy** so the bot does not use knowledge it did not search.

---

## 1049. Counterargument

- **scryfall_id:** `185bbb5f-3056-4e5c-8da0-97d3f0927fbb`
- **Mana cost / mana value:** none in the catalog (`mana_cost` is the empty string,
  `cmc` 0)
- **Type line:** `Card`
- **Power/toughness/loyalty:** none
- **Colors / color identity:** none (empty strings)
- **Keywords:** none
- **Set / rarity:** FMSC — Marvel Super Heroes Jumpstart Front Cards, common, #14
- **Oracle text:**

> (Theme color: {W})

### Catalog note and data-integrity finding

This `scryfall_id` resolves in the local catalog to a **Jumpstart front card**, not to a
playable Magic card. Its type line is `Card`, it has no mana cost, no color, no color
identity, no P/T, no loyalty, no keywords and no rules text. `(Theme color: {W})` is
theme/deck-building information, not an ability. Scryfall's layout for this class of
card is `front_card`.

The coverage row therefore points at a non-playable object. The correct 100% rules
support for this row is **exclusion**, not gameplay. If this batch intends the playable
card named Counterargument, the ledger row is mis-pointed: its `scryfall_id` must be
changed to that printing's id before any implementation or verification. Do not
implement a spell from the name alone; there is no local Oracle text for the playable
card in this catalog snapshot.

### Rules obligations (human and bot)

1. **Not a playable Magic card.**
   - Type line `Card` is not one of the game's card types. The object cannot be cast, put
     onto the battlefield, or used as a permanent or spell.
   - It has no mana cost, so it is not a `{0}` spell; "no cost" is not "free".
   - It has no color or color identity; do not infer white from `(Theme color: {W})`.
2. **`(Theme color: {W})` is not a rules ability.**
   - It does not grant or produce white mana, does not make the card white, does not add
     `{W}` to its color identity, and does not give it an activated or triggered ability.
   - Do not parse it as Oracle text or as a mana ability.
3. **Zone and deck exclusion.**
   - Exclude it from deck construction, random/starter decks, mulligan and hand
     generation, library generation, and every playable-card picker.
   - If a malformed deck or state contains it, reject the deck or omit the card; never
     create a typeless permanent or a free castable spell.
   - It must never appear in a hand, library, graveyard, exile, command zone or
     battlefield in a real game.
4. **Metadata/UI.**
   - If the catalog is browsable, it may be shown with a "front card" badge and no
     "add to deck" action. That is display only.
   - The local `cards` table has no `layout`, `legalities` or `games` column, so the app
     cannot currently distinguish a front card from a normal card by metadata alone. This
     is a catalog gap; it must be fixed before the row can be treated as either playable
     or verifiably non-playable.

### Human seat

- Never offer it in the deck builder, card pool or any in-game zone picker.
- If it is displayed in a catalog view, label it as a front card; provide no play action.
- If it somehow reaches a game zone through stale data, remove it as invalid rather than
  resolving it.

### Bot seat

- Bots must never include it in a deck, library, hand or any zone, and no bot decision
  may reference it.
- Bot deck validation must reject or strip it.

### Shared primitives needed

- **Catalog layout/faces/legality/playable metadata** (`layout`, `legalities`, `games`,
  a playable flag) exposed by the API and the `Card` type.
- **Deck-validation and card-pool filtering** that excludes non-playable/front cards.
- **Front-card UI label** for catalog display.
- **Ledger/data repair**: a way to flag or correct a coverage row whose id is not a
  playable printing, so the row is not verified on the wrong object.

---

## 1050. Ormos, Archive Keeper

- **scryfall_id:** `711412f1-9ab3-48b6-91a4-77232b416a32`
- **Mana cost / mana value:** `{4}{U}{U}` / 6
- **Type line:** Legendary Creature — Sphinx
- **Power/toughness:** 5/5
- **Colors / color identity:** blue / blue
- **Keywords:** Flying
- **Set / rarity:** JMP — Jumpstart, rare, #13
- **Oracle text:**

> Flying
> If you would draw a card while your library has no cards in it, instead put five +1/+1 counters on Ormos.
> {1}{U}{U}, Discard three cards with different names: Draw five cards.

### Abilities, triggers, statics and choices

1. **Flying (CR 702.9).** Can be blocked only by a creature with flying or reach; can block
   any attacker. Characteristic, grantable/removable, checked in block legality.
2. **Draw replacement effect (CR 614.1a, 616.1).** "If you would draw a card while your
   library has no cards in it, instead put five +1/+1 counters on Ormos."
   - This is a **replacement effect**, not a triggered ability. It intercepts the draw
     event before it happens and replaces it entirely.
   - Condition: the draw would occur while the controller's **library has no cards**.
     Check at the moment the draw would occur, before drawing.
   - Replacement: instead of drawing, put **five +1/+1 counters** on Ormos. Because the
     draw is replaced, no card is drawn; "whenever you draw a card" triggers do **not**
     fire; and the normal loss for drawing from an empty library does not happen.
   - The effect applies only to the controller of Ormos ("you") and only while Ormos is on
     the battlefield with the ability. If Ormos leaves, the replacement is gone. If control
     changes, the new controller gets it.
   - Each individual card draw is a separate event. For "draw two cards" with one card in
     the library: the first draw succeeds (library becomes empty), the second is replaced
     and gives 5 counters. For "draw five" with an empty library: all five are replaced,
     giving 25 counters.
   - Ormos must be a permanent on the battlefield when the replacement applies. If Ormos
     is somehow not a permanent (left the battlefield), the ability does not exist and the
     draw happens normally (which may cause the empty-library loss).
   - If two replacement effects could apply to the same draw (e.g. another "if you would
     draw, instead ..."), the affected player chooses which applies; only one replaces the
     event, so only one set of counters or the other effect. The events do not chain.
   - If an effect says the player "can't draw cards", that is a prohibition, not a
     replacement: the draw does not happen at all, so Ormos's replacement never applies and
     no counters are put on.
   - The counters are +1/+1 counters: Ormos becomes 10/10 after one replaced draw, 15/15
     after two, and so on, until end of turn cleanup? No — +1/+1 counters persist
     indefinitely (they are not temporary). Ormos keeps them.
   - This is not "drawing" for any purpose; do not route it through the draw function.
3. **Activated ability (CR 602.2, 601.2h).**
   `{1}{U}{U}, Discard three cards with different names: Draw five cards.`
   - Cost: `{1}{U}{U}` mana plus discarding **three cards from hand** whose **names are
     pairwise different**. All three must differ from each other; they may share names
     with other cards not discarded.
   - The discard is a cost, paid on activation before the ability resolves. You cannot
     activate if you have fewer than three cards in hand or cannot select three with
     distinct names. (You cannot discard a card you do not have; tokens are not in hand.)
   - Costs are paid even if the ability is countered or its effect is replaced.
   - Timing: activated abilities can be activated any time the controller has priority,
     including another player's turn and during combat, unless the card says otherwise.
     This one has no timing restriction, so it is effectively instant-speed. It is not a
     mana ability and uses the stack.
   - Draw five cards: five individual draw events. Each is subject to the Ormos
     replacement. With an empty library, all five are replaced → 25 +1/+1 counters. With
     three cards in the library, draw three, then the remaining two are replaced → 10
     counters.
   - If the ability is countered (e.g. Stifle), the cost remains paid and no cards are
     drawn.
   - The ability has no targets and cannot fizzle for target illegality.
4. **Legendary supertype (CR 704.5j).** Same as any legendary permanent: if a player
   controls two or more with the same name, that player keeps one and the rest are put into
   the graveyard as an SBA. Both seats need this.
5. **Interaction of the two abilities.** The activated ability can be used with a short or
   empty library to grow Ormos massively, because each empty draw is replaced. This is a
   deliberate rules combination, not a bug; the implementation must resolve each draw
   separately and apply the replacement to each.

### Edge cases

- Draw step with an empty library: the draw is replaced; the player does **not** lose.
  Ormos gets 5 counters.
- "Draw two" with an empty library: two separate replacements, 10 counters total.
- "Draw two" with one card: first draw succeeds, second replaced, 5 counters.
- "Draw five" from the activated ability with an empty library: 25 counters.
- The library is empty and an effect says "you can't draw cards": no draw event; no
  counters.
- A different replacement ("if you would draw a card, instead exile the top card") is also
  applicable: the affected player chooses one; the other does not apply. Do not apply
  both.
- Ormos leaves the battlefield before the draw: no replacement; the draw happens (and the
  player may lose if the library is empty).
- Ormos is controlled by another player when you would draw: only that controller's draws
  are replaced, not yours.
- Ormos is a copy (e.g. a token copy) with the same ability: its controller gets the
  replacement; the legend rule applies only to the original name if both are legendary
  and controlled by the same player.
- The replacement creates counters even if Ormos is no longer a creature (e.g. it lost the
  creature type but is still a permanent with the ability); the counters go on the
  permanent named Ormos.
- If the counters put Ormos's power/toughness up, that affects combat and any "greatest
  power" checks immediately.
- Discarding three cards with the same name is illegal; the ability cannot be activated.
  Three cards with two sharing a name are also illegal.
- Discarding madness cards: the madness replacement exiles them instead, but they still
  count as discarded for the cost; the ability still resolves. (If the madness cast is
  chosen, it is a separate object on the stack.)
- "Whenever you discard a card" triggers fire for each of the three; they wait until the
  ability finishes resolving.
- Activating with exactly three cards whose names are distinct and paying `{1}{U}{U}` is
  legal even if the library is empty.
- If the ability is countered, the three cards stay discarded.
- If a discard is replaced such that a card is not actually discarded (unusual), the cost
  may not have been legally paid; implement the cost atomically.
- In multiplayer, only the controller's library/draws are involved; the poison/life of
  others is irrelevant.
- Ormos's +1/+1 counters are not loyalty and must not be confused with planeswalker
  loyalty in the single-integer `counters` model.

### Human seat

- Track Ormos's +1/+1 counters separately from any loyalty counter usage, and show them.
- Intercept every draw the human would make: if the library is empty, replace with 5
  counters and do not draw or lose. Do this per card.
- Provide a discard dialog that selects exactly three cards with distinct names (reject
  duplicates) and pays `{1}{U}{U}`; then draw five, resolving each draw through the
  replacement.
- Show the resulting counters and any draw triggers (none for replaced draws).

### Bot seat

- The bot's draw helper (`drawCards`) must route through the same replacement logic;
  with Ormos on the battlefield and an empty library, add 5 counters per replaced draw
  instead of drawing or losing.
- Add an activation policy: only activate when it has three distinct-named cards it is
  willing to discard and `{1}{U}{U}` available; evaluate the value of five draws vs the
  discarded cards. The bot must not activate with an illegal discard set.
- Apply the legendary SBA and include flying in combat.

### Shared primitives needed

- **Replacement-effect engine** with event interception, "instead" effects, and the
  affected player's choice among applicable replacements (CR 616.1).
- **Draw event** that is distinct from "put into hand" and can be replaced or prohibited.
- **Empty-library draw replacement** and the loss condition, shared by both seats.
- **+1/+1 counters** as typed counters (or at least a dedicated permanent-counter field
  distinct from loyalty), with correct P/T.
- **Activated ability with a composite cost**: mana plus "discard N cards with pairwise
  distinct names", paid atomically on activation.
- **Discard-as-cost** with discard triggers and madness-style replacements.
- **Multi-draw with per-draw resolution**, so each draw can be replaced independently.
- **Legend rule SBA** and **flying** for both seats.

---

## Cross-card primitive gap summary

| Missing or insufficient primitive | Why it is required in this slice | Cards |
| --- | --- | --- |
| General ETB trigger event (not Henge-specific) | Sister Hospitaller, Ashiok's Forerunner; both seats | 1041, 1048 |
| Graveyard→battlefield reanimation with entry replacements | Sister Hospitaller | 1041 |
| Mana-value lookup with `{X}`=0 / missing cost | Sister Hospitaller, Cache Grab (permanent classification) | 1041, 1044 |
| Spell "can't be countered" flag + ward resolution | Heated Debate | 1042 |
| Single-target damage spell with creature-or-planeswalker filter | Heated Debate | 1042 |
| Planeswalker permanents + loyalty damage + 0-loyalty SBA | Heated Debate, Heated Debate target legality | 1042 |
| Shared damage resolver with prevention/replacement/indestructible/source metadata | Heated Debate, Suppressor Skyguard, The Juzam Master, Skrelv's Hive (toxic) | 1042, 1043, 1046, 1047 |
| Attack-declaration event with attacked players and intervening-if recheck | Suppressor Skyguard; Bothersome Quasit (cast trigger too) | 1043, 1045 |
| Multiplayer seat graph, opponents, elimination, "being attacked" | Suppressor Skyguard, Bothersome Quasit (goad), Skrelv's Hive (an opponent) | 1043, 1045, 1047 |
| Combat-damage prevention effect with "this combat" duration | Suppressor Skyguard | 1043 |
| Flying/reach/menace blocker legality | Suppressor Skyguard, Bothersome Quasit | 1043, 1045 |
| Mill N resolver that tracks the milled set | Cache Grab | 1044 |
| Non-target "choose one from a set" choice (with "none") | Cache Grab | 1044 |
| Permanent-card classifier using front face | Cache Grab | 1044 |
| Subtype query (Squirrel) on battlefield and graveyard, changeling-aware | Cache Grab | 1044 |
| Predefined token factory: Food, Phyrexian Mite (and Squirrel) | Cache Grab, Skrelv's Hive | 1044, 1047 |
| Conditional resolution clause ("if X, do Y") | Cache Grab | 1044 |
| Goad designation with per-goader expiry and attack requirements | Bothersome Quasit | 1045 |
| "Can't block" continuous restriction from a static ability | Bothersome Quasit | 1045 |
| Cast trigger for noncreature spells | Bothersome Quasit | 1045 |
| Layer system: layer 6 ability granting, layer 7c P/T | The Juzam Master, Skrelv's Hive, Ormos (counters) | 1046, 1047, 1050 |
| Granting triggered abilities, including multiple instances | The Juzam Master | 1046 |
| Beginning-of-upkeep trigger per permanent, with ordering | The Juzam Master, Skrelv's Hive | 1046, 1047 |
| Legend-rule SBA (both seats) | The Juzam Master, Ormos, Archive Keeper | 1046, 1050 |
| Lose-life resolver distinct from damage | Skrelv's Hive | 1047 |
| Toxic keyword + per-player poison + 10-poison loss | Skrelv's Hive | 1047 |
| "As long as" continuous condition granting lifelink | Skrelv's Hive | 1047 |
| Flash enforced in the cast flow | Ashiok's Forerunner | 1048 |
| Optional search across library and/or graveyard, with decline/fail-to-find | Ashiok's Forerunner | 1048 |
| Named-card search + reveal + persisted shuffle | Ashiok's Forerunner | 1048 |
| Catalog `layout`/legality/playable metadata and front-card filtering | Counterargument (row is a front card) | 1049 |
| Replacement-effect engine with "instead" and replacement ordering | Ormos, Archive Keeper | 1050 |
| Draw event abstraction (replaceable, prohibitable) and empty-library loss | Ormos, Archive Keeper | 1050 |
| Typed +1/+1 counters (not the shared loyalty integer) | Ormos, Archive Keeper | 1050 |
| Activated ability with composite non-mana cost (discard N distinct names) | Ormos, Archive Keeper | 1050 |

---

## Cross-cutting notes for this slice

- **Two seats, one resolver.** The largest risk in this slice is a bot-only shortcut. Goad,
  toxic/poison, the Juzam anthem, the Skyguard prevention and the Ormos draw replacement
  all change combat or life totals; if the human display and the bot engine compute them
  differently the card is not supported.
- **The singleton `counters` integer is a blocker.** Ormos needs typed +1/+1 counters and
  planeswalker loyalty must not collide with them. The Juzam Master needs a P/T layer, not
  counters. Splitting "counters" into a typed map is a prerequisite for both.
- **No layer or replacement system exists.** The Juzam Master (layers 6 and 7c), Skrelv's
  Hive (conditional ability granting), Suppressor Skyguard (combat-damage prevention) and
  Ormos (draw replacement) cannot be made correct by extending `parseCardEffects`; they
  need continuous-effect and replacement-effect layers shared by both seats.
- **Triggers the parser does not produce.** ETB (1041, 1048), beginning-of-upkeep with
  token creation (1047), beginning-of-upkeep per permanent (1046), attack-declaration
  (1043) and cast-noncreature (1045) are all outside `parsePhaseTriggers`. They must be
  real events, not text matching.
- **Combat is heuristic, not rules-based.** Flying (1043, 1050), menace (1045), goad
  (1045) and combat-damage prevention (1043) all require a real declare-attackers and
  declare-blockers model. The current bot `defendAgainst` and the human single-direction
  attack path cannot express them.
- **Tokens are missing.** Cache Grab needs Food; Skrelv's Hive needs a colorless
  Phyrexian Mite artifact creature with toxic 1 and "can't block". `buildTokenCard`
  currently produces only Treasure and a generic 1/1 and ignores keywords/subtypes.
- **Poison exists but is inert.** The human seat shows poison and the bot can be
  eliminated at 10, but nothing adds poison from damage and no card grants toxic. Skrelv's
  Hive is the first card in this slice that makes that path load-bearing.
- **Data integrity.** Row 1049 is a Jumpstart front card (`FMSC`, type `Card`), not the
  playable card named Counterargument. The ledger row must be re-pointed (or explicitly
  certified as an exclusion) before it can be verified; do not implement a spell from the
  name alone.
- **Both seats share every primitive above.** Layers, replacements, typed counters,
  triggers, targeting, tokens, poison, damage and zone changes are one implementation with
  two callers, not two approximations.
