# Batch 5 — Slice 4 rules audit (coverage rows 431–440)

- **Scope:** `database/card-rules/coverage.csv`, data rows **431–440** (1-based, header excluded; file lines 432–441). Ten cards, all `batch = 5`.
- **Source of card data:** local catalog `storage/app/database.sqlite` (`cards` table, read via `node:sqlite`, read-only).
- **Method:** Oracle text, type line, mana cost, P/T, colors, keywords and color identity read directly from the catalog; rules requirements derived from the printed Oracle text and the CR. No app code was modified. `coverage.csv` statuses were not changed.
- **Status legend for primitives:**
  - `EXISTING` — a reusable helper is present and shared by the tabletop and/or bot.
  - `PARTIAL` — a helper exists but is name-gated, single-card, not wired to both seats, or missing required rules.
  - `MISSING` — no reusable primitive exists.

Existing reusable modules referenced below: `resources/js/lib/mtgRules.ts`, `resources/js/lib/botEngine.ts`, and `resources/js/lib/cardRules/*` (`fixed-mana`, `filtered-mana`, `chosen-mana`, `mana-activation`, `restricted-mana`, `land-search`, `recursion-power`, `equipment`, `battlefield-entries`, `rhonas`, `xenagos`, `bloom-tender`).

---

## 1. Excavating Anurid

- **scryfall_id:** `d353d315-5790-417d-adf5-270df1ff34b0`
- **Mana cost:** `{4}{G}`
- **Type line:** Creature — Frog Beast
- **P/T:** 4/4
- **Keywords:** Threshold
- **Oracle text:**
  > When this creature enters, you may sacrifice a land. If you do, draw a card.
  > Threshold — As long as there are seven or more cards in your graveyard, this creature gets +1/+1 and has vigilance.

### Rules that must be implemented

**A. Enters-the-battlefield triggered ability (optional).**
- Trigger event: this permanent enters the battlefield from any zone (hand, command, library, graveyard, exile, or as a token/copy). One trigger per entry event.
- The ability goes on the stack after entry; it is not a replacement effect and not a static ability.
- On resolution, the controller makes a choice: sacrifice one land they control, or decline. "A land" means any **land permanent you control**, including land creatures and nonbasic lands, but not lands you do not control.
- Sacrifice happens as part of the effect at resolution, not as a cost. The permanent is put into its owner's graveyard.
- "If you do, draw a card": the draw is conditioned on the sacrifice actually happening. If no land is sacrificed (declined, or no legal land existed), no draw. If a replacement effect prevents the sacrifice (e.g. "if a permanent would be sacrificed, exile it instead"), the land was not sacrificed and the draw does **not** happen.
- If the trigger resolves with no land controlled, the "may" cannot be exercised; no draw.
- If the source leaves the battlefield before the trigger resolves, the ability still resolves (it does not need the source).
- If the source is a token or a copy, it has the same ability.

**B. Threshold static ability (continuous, conditional).**
- Ability word "Threshold" has no rules meaning; the ability is: "As long as there are seven or more cards in your graveyard, this creature gets +1/+1 and has vigilance."
- It is a static ability, not a trigger; it is re-evaluated continuously.
- Condition: the **controller's** graveyard contains 7+ **cards**. Count all cards (lands, spells, creatures, etc.); tokens are never cards and never in a graveyard; copies are not cards. If the creature's controller changes, "your graveyard" refers to the new controller's graveyard.
- While true: +1/+1 (a P/T continuous effect, not counters) and vigilance (keyword grant).
- Vigilance is relevant at the declare-attackers turn-based action; if threshold is true at that moment the creature is not tapped. Losing threshold later does not retroactively tap it.
- Losing threshold removes both the +1/+1 and vigilance immediately; gaining it re-applies them.
- Because the buff is continuous and not counters, it must combine correctly with counters, other anthems, and P/T effects; it is not a +1/+1 counter for effects that care about counters.

**C. Choices.**
- Optional sacrifice: yes/no; if yes, which land (human picks; bot heuristic).
- No target.

**D. Edge cases.**
- Triggering when the creature enters simultaneously with other permanents: it is on the battlefield when ETB triggers are checked, so its own ETB triggers normally.
- If the creature enters under a player's control and immediately changes controller, the trigger's controller is the player who controlled it as it entered.
- Sacrificing a land token: legal; the token ceases to exist in the graveyard (still counts as "sacrificed" for the "if you do" draw).
- Sacrifice is not destruction: indestructible lands can be sacrificed.
- If the land is also an artifact/creature, it is still a land.
- Multiple Anurids each trigger separately.
- The draw is not a "may"; it happens if the sacrifice happened.

### Current code behavior (grounded)
- `parseCardEffects` matches "draw a card" in the Oracle text and will apply an unconditional draw on entry; it does not model the optional sacrifice or the "if you do" gate. Threshold is not parsed. This is a wrong-behavior gap, not a missing parser only.
- `parseCardEffects` does not apply the +1/+1/vigilance static ability; `getEffectiveCreaturePower` only adds counters and ignores continuous buffs.

### Human path
- Prompt on ETB: choose a land you control or decline; if a land is chosen, move it to the graveyard and draw one. Recompute P/T and vigilance from the current graveyard count at all times (combat display, damage, blocking, attack tapping).
- Show the threshold state (5/5 vigilance vs 4/4) on the permanent.

### Bot path
- At ETB, evaluate whether sacrificing a land is worth a card draw (e.g. does not sacrifice the only colored source / a land needed this turn; prefers excess, tapped, or expendable lands).
- Must use the same sacrifice resolver as the human, including replacement effects and "if you do".
- Must include threshold in combat math and in vigilance decision-making.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Optional ("may") triggered ability | MISSING | No generic may/decline trigger resolution. |
| Sacrifice-as-effect of a chosen permanent with a type filter (land) | MISSING | Only hard-coded Treasure and land-search sacrifices in `Show.tsx`. |
| "If you do" conditional follow-up effect | MISSING | Effect sequencing with a success flag. |
| Draw | EXISTING | `applyEffectsBatch` draw effect. |
| Static conditional self P/T buff | MISSING | Needs a continuous-effect/layer engine. |
| Keyword grant (vigilance) | PARTIAL | `cardHasKeyword` reads Vigilance and attack-tap honors it, but nothing can grant it. |
| Graveyard card count by controller | MISSING | Need a controller-relative count of cards (not tokens/copies). |
| Control-relative "you control" queries | PARTIAL | Ad-hoc checks only. |
| Enters-the-battlefield event bus | PARTIAL | Only `battlefield-entries.ts` (Great Henge) plus ad-hoc `parseCardEffects` on cast. |

### Required behavior tests (minimum)
1. No land controlled → trigger resolves, no draw.
2. Decline → no draw, no sacrifice.
3. Sacrifice a land → land to graveyard, draw 1.
4. Sacrifice replaced/prevented → no draw.
5. Graveyard 6 → 4/4 no vigilance; 7 → 5/5 vigilance; drop back to 6 → 4/4 no vigilance.
6. Threshold buff is not a +1/+1 counter.
7. Control change updates whose graveyard is counted.
8. Bot declines when the only land is the sole colored source.
9. Human and bot resolutions match.

---

## 2. Ma Chao, Western Warrior

- **scryfall_id:** `39b8cf7f-8c40-40e9-8118-e8626c3c6433`
- **Mana cost:** `{3}{R}{R}`
- **Type line:** Legendary Creature — Human Soldier Warrior
- **P/T:** 3/3
- **Keywords:** Horsemanship
- **Oracle text:**
  > Horsemanship (This creature can't be blocked except by creatures with horsemanship.)
  > Whenever Ma Chao attacks alone, it can't be blocked this combat.

### Rules that must be implemented

**A. Horsemanship (static evasion keyword).**
- Blocking restriction: a creature with horsemanship can be blocked only by creatures with horsemanship.
- Applies whenever Ma Chao attacks (any combat, any opponent/planeswalker).
- A blocker without horsemanship cannot be declared as a blocker for Ma Chao; the block is illegal and must be rejected by both the human blocker UI and the bot combat AI.
- Horsemanship does not prevent being targeted, damaged, or destroyed; it only restricts blocking.
- Horsemanship is not flying/reach, and does not interact with those keywords.
- Multiple blockers: only horsemanship creatures may be declared; other restrictions (e.g. "can't block") still apply.
- A creature "with horsemanship" includes creatures granted the keyword by another effect (keyword grants must be visible to the block legality check).

**B. "Whenever Ma Chao attacks alone" triggered ability.**
- Trigger check at the declare-attackers turn-based action.
- Condition: Ma Chao is attacking and is the **only attacking creature** declared in that combat (regardless of which player/planeswalker it attacks; in multiplayer, "alone" means sole attacker, not sole defender).
- The ability triggers once if the condition is true at declaration. Additional creatures added to combat later do not un-trigger it; other creatures that were declared and later removed do not retroactively make it "alone".
- The trigger is mandatory and goes on the stack (it can be responded to).

**C. Effect: "it can't be blocked this combat".**
- Grants a continuous effect to Ma Chao lasting until end of combat ("this combat").
- Overrides horsemanship and all normal blocking: no creature may be declared as a blocker for Ma Chao while the effect applies, including creatures with horsemanship.
- The effect is tied to the specific object; if Ma Chao leaves the battlefield the effect ends for that object. If a new object with the same name enters, it is not affected.
- Duration ends at end of combat (after the combat phase); it does not carry into later combats.
- If Ma Chao attacks alone in an extra combat, the trigger fires again for that combat.

**D. Legendary.**
- It is a legendary creature, so the legend rule applies: if a player controls two or more legendary permanents with the same name, that player chooses one to keep and the rest go to the graveyard as a state-based action.

**E. Choices.**
- None on the card; blocking decisions by opponents are constrained by A/C.

**F. Edge cases.**
- Attack alone then an effect creates an additional attacker: still "attacked alone" (checked at declaration).
- Attack with another creature and that creature is removed before blockers: not "alone"; no trigger.
- Decline impossible (mandatory trigger).
- Horsemanship vs "can't be blocked": the "can't be blocked this combat" wins.
- A creature with horsemanship controlled by the defender is still unable to block once C applies.
- If the trigger is countered/stifled, the "can't be blocked" effect does not apply.

### Current code behavior (grounded)
- `cardHasKeyword` detects Horsemanship from the Oracle text, but no combat code consumes it: neither the human block UI nor the bot's `defendAgainst`/`runCombat` enforce horsemanship. `parseCardEffects` produces no effect for this card. No attack-alone trigger or combat-scoped effect exists.

### Human path
- Block UI must list only legal blockers (horsemanship, plus C when active) and reject illegal drops.
- Attack declaration must detect the sole-attacker condition and apply the "can't be blocked this combat" badge/state; the defender UI must then offer no blockers.
- The effect must persist through the combat and clear at end of combat.

### Bot path
- Attacker selection must know Ma Chao is evasive and worth attacking with alone.
- Bot must never declare a non-horsemanship blocker against Ma Chao, and must declare none once C is active.
- Bot must detect "attacks alone" for its own Ma Chao and avoid adding a second attacker when it wants the trigger (unless the second attacker is better than unblockability).
- Both seats must share the same legality function.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Horsemanship keyword block-legality | MISSING | Keyword parse exists; combat enforcement does not. |
| Attack-alone trigger detection | MISSING | Needs declare-attackers event with the attacker set. |
| Combat-scoped continuous effect ("can't be blocked this combat") | MISSING | No combat-duration effect object. |
| "Cannot be blocked" restriction layer | MISSING | Must override keywords/restrictions. |
| Keyword grant / granted-keyword visibility | MISSING | Needed if horsemanship is ever granted. |
| Legend-rule state-based action | MISSING | General engine gap. |
| Declare blockers legality pipeline | PARTIAL | Bot has a heuristic; human path not rules-enforced. |

### Required behavior tests (minimum)
1. Non-horsemanship creature cannot block Ma Chao; horsemanship creature can.
2. Ma Chao attacks alone → trigger; blocking is impossible that combat.
3. Ma Chao attacks with another creature → no trigger; normal blocking.
4. Two attackers, one removed before blocks → still no trigger.
5. Effect does not persist into a later combat.
6. Attacking alone in an extra combat triggers again.
7. Bot never declares illegal blockers; human UI offers none.
8. Legend rule with a second Ma Chao.

---

## 3. Unnerving Assault

- **scryfall_id:** `109eccfd-19d0-48cc-8b27-9027e4911fee`
- **Mana cost:** `{2}{U/R}`
- **Type line:** Instant
- **Oracle text:**
  > Creatures your opponents control get -1/-0 until end of turn if {U} was spent to cast this spell, and creatures you control get +1/+0 until end of turn if {R} was spent to cast this spell. (Do both if {U}{R} was spent.)

### Rules that must be implemented

**A. Hybrid mana payment and "was spent" tracking.**
- Cost is `{2}` plus one `{U/R}` hybrid pip.
- The controller chooses, at cast time, whether the hybrid pip is paid with blue or red mana. If both colors are available the choice must be explicit (human picker; bot policy).
- The generic `{2}` may be paid with any mana, including blue and/or red. Therefore the conditions are about **all mana actually spent** on the spell, not only the hybrid pip:
  - Hybrid paid `{U}`, generic paid colorless/other → `{U}` was spent → only the blue effect.
  - Hybrid paid `{R}`, generic paid colorless/other → only the red effect.
  - Hybrid `{U}` and generic paid `{R}` (or vice versa) → **both** effects.
  - Generic paid with two `{U}` and hybrid `{U}` → only blue.
- "Was spent to cast this spell" is a fact about the payment, fixed at casting; it is checked when the spell resolves. If the spell is cast without paying its mana cost (alternative cost), no mana was spent and neither condition is true.
- Cost reductions/increases (none on this card) would change the amount paid; the check is on colors actually spent from the pool.
- The current `spendMana` returns only the remaining pool, and its generic-payment heuristic auto-picks colorless first then the most abundant color; it cannot report which colors were spent and does not let the player choose how to pay generic. This must be extended/returned as a payment record.

**B. Two conditional continuous effects at resolution.**
- If `{U}` was spent: creatures your opponents control get **-1/-0** until end of turn.
- If `{R}` was spent: creatures you control get **+1/+0** until end of turn.
- Each effect is a one-shot continuous effect from a resolving spell, with duration until end of turn.
- Power-only modifications: toughness is unchanged, so -1/-0 never destroys a creature (no state-based action for 0 toughness), and power can be reduced to 0 (or conceptually below 0; it deals 0 damage).
- The affected set is determined when the effect begins (at resolution): creatures controlled by the relevant players at that moment. Creatures that enter later during the turn are **not** affected (one-shot locked set), unlike a static anthem. This distinction must be encoded.
- Control changes after resolution do not add/remove creatures from the locked set.
- "Your opponents" / "you" is relative to the spell's controller (the player who cast it; for a copy, the copy's controller).
- In multiplayer, "your opponents" is every other player (and their creatures).
- Both effects can apply simultaneously; a creature can never be both yours and an opponent's, so they never stack on the same creature for one spell.
- Multiple copies/resolutions stack normally.
- The effects wear off during cleanup of the current turn.

**C. Choices.**
- Hybrid color choice at payment (U or R), plus how to spend generic mana; mandatory explicit when ambiguous.
- No targets; cannot fizzle.

**D. Edge cases.**
- Cast with only `{U}` mana (e.g. `{U}{U}{U}`): pay generic with U and hybrid with U → only the blue effect; do not assume both.
- Cast with `{U}{R}` plus colorless for generic → both effects.
- Cast with `{R}{R}{R}` → only red effect.
- A creature that enters after resolution does not get the bonus/penalty.
- A creature that changes controller after resolution keeps/loses nothing (locked set).
- -1/-0 does not kill 0/1 or 1/1 creatures; only power changes.
- Effects last until end of turn even if the spell's controller leaves the game? (the effect persists for its duration).
- Counterspelled → no effects (the mana was still spent, but the spell didn't resolve).
- Copy of the spell: the copy was not cast and no mana was spent → neither condition true; copy does nothing. Important rules nuance.

### Current code behavior (grounded)
- `parseManaCostDetailed` parses `{U/R}` into a hybrid pair and `spendMana` can pay it; however `spendMana` returns only the next pool, not the spent color set, and it chooses the generic payer automatically.
- `parseCardEffects` does not parse "get -1/-0" / "get +1/+0"; the spell currently produces no effect. There is no continuous-effect engine.

### Human path
- When paying, offer the U/R choice and a payment plan showing which colors are spent; show a summary ("U spent → opponents' creatures -1/-0; R spent → your creatures +1/+0").
- Apply the effects to the correct current creature sets; keep them for the turn; display modified power.

### Bot path
- Choose hybrid color and generic payment based on which mode(s) it wants (e.g. red pump for a lethal swing, blue debuff to reduce blockers' power).
- Must use the returned spent-color record, not re-derive from the pool.
- Must not count the spell as both when only one color was actually paid.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Hybrid mana payment choice | PARTIAL | Parsed/spendable, but payer choice and spent record absent. |
| Spent-mana color set returned from payment | MISSING | `spendMana` loses this information. |
| Conditional effect gated on "if {X} was spent" | MISSING | Needs the payment record at resolution. |
| One-shot continuous P/T effect with EOT duration | MISSING | No layer/continuous-effect engine. |
| Locked-set semantics (vs static anthem) | MISSING | Must distinguish 611.2c one-shot sets from static effects. |
| Controller-relative creature queries ("you", "your opponents") | PARTIAL | Ad-hoc; multiplayer set not centralized. |
| Spell-copy semantics (no mana spent) | MISSING | Copies must not satisfy "was spent". |

### Required behavior tests (minimum)
1. `{U}` only → opponents' creatures -1/-0, your creatures unchanged.
2. `{R}` only → your creatures +1/+0, opponents' unchanged.
3. Both `{U}` and `{R}` spent (including generic paid with the other color) → both effects.
4. Generic paid with U and hybrid U → only blue.
5. Creature entering after resolution is unaffected.
6. -1/-0 does not kill a 1/1; power shown correctly.
7. Counterspell → no effects.
8. Copy → no effects.
9. Human and bot produce identical sets and P/T.

---

## 4. Goring Warplow

- **scryfall_id:** `9d927dfd-ae66-4235-a61b-39c85d0c1222`
- **Mana cost:** `{6}` (normal) / Prototype `{1}{B}`
- **Type line:** Artifact Creature — Construct
- **P/T:** 5/4 (normal) / 1/1 (prototype)
- **Keywords:** Prototype, Deathtouch
- **Oracle text:**
  > Prototype {1}{B} — 1/1 (You may cast this spell with different mana cost, color, and size. It keeps its abilities and types.)
  > Deathtouch

### Rules that must be implemented

**A. Prototype (alternate characteristic set / cast mode).**
- The card has two characteristic sets:
  - **Normal:** mana cost `{6}`, mana value 6, colorless, 5/4, artifact creature — Construct, deathtouch.
  - **Prototype:** mana cost `{1}{B}`, mana value 2, **black** (color derived from the prototype cost's `{B}`), 1/1, artifact creature — Construct, deathtouch.
- The controller chooses the mode at cast time. Both modes are cast from the same zones (hand, and any zone an effect lets you cast from); prototype is not a separate card.
- Casting with prototype is not an "alternative cost" that replaces the spell's cost for effects that care; the spell's mana cost/value on the stack is the prototype cost/value (MV 2), and its color is black.
- "It keeps its abilities and types": deathtouch and Artifact Creature — Construct in both modes.
- On the battlefield, if cast with prototype it is a black 1/1 artifact creature with deathtouch and MV 2. If cast normally it is a colorless 5/4 with deathtouch and MV 6.
- Cost modifiers (increases/reductions, commander tax if applicable) apply to the chosen cost. The catalog `cmc` (6) is the normal value and must not be used for prototype-mode MV.
- In all zones other than the stack and battlefield, the card has its **normal** characteristics (colorless, MV 6, 5/4). So in the graveyard/hand/library/exile it is not black and has MV 6. This matters for "return target black card", "mana value 2 or less", etc.
- If the card is put onto the battlefield **without being cast**, it enters with its normal characteristics (5/4, colorless, MV 6), not prototype.
- If it leaves the battlefield and is recast, the mode is chosen again.
- A copy of a prototype permanent copies the prototype characteristics (copiable values). Copy support must preserve the chosen characteristics.

**B. Deathtouch (static keyword).**
- Any amount of damage (≥1) this creature deals to a creature is lethal damage.
- Applies in combat (both as attacker and blocker), to fight effects, and to any damage it deals; it does not by itself destroy non-creatures and does not apply to damage to players/planeswalkers for "lethal" purposes.
- Deathtouch interacts with damage assignment order/trample (none here) and with protection/prevention (prevented damage is not dealt, so no deathtouch).
- The 1/1 prototype can block and kill large creatures; the human combat path must apply this, not only the bot heuristic.

**C. Colors / mana value derived per mode.**
- Prototype mode is black; normal mode is colorless. Color identity is `B`.
- MV 2 (prototype) vs 6 (normal) must be reported consistently to counterspells, "mana value" checks, and zone-based lookups.

**D. Choices.**
- Cast-mode choice (normal vs prototype) at cast time; if only one is affordable, only that mode is offered.
- No targets.

**E. Edge cases.**
- Only `{1}{B}` available → prototype only; only `{6}` available → normal only; both → choose.
- Prototype cast countered → card goes to graveyard with normal characteristics (not black, MV 6).
- Prototype permanent dies → graveyard card has normal characteristics.
- A blink/return effect that is not a cast returns it normal-sized, even if it was prototype before.
- If it is animated/otherwise modified, the chosen base characteristics still apply.
- Deathtouch + 1 toughness: no special interaction beyond lethal damage.
- Negative/zero power: deals 0 damage → deathtouch does not trigger from 0 damage.
- If an effect grants/removes deathtouch, honor the current keyword set.

### Current code behavior (grounded)
- Only the normal `{6}` cost is used; the catalog `cmc` is 6; no cast-mode choice.
- `parseCardEffects` has no prototype handling.
- `cardHasKeyword` detects Deathtouch, and `botEngine.defendAgainst` uses it for one block-kill heuristic; the human damage/lethal path does not generally apply deathtouch. No mana-value-per-mode support.

### Human path
- Cast dialog must offer "cast normally {6}" and "cast with prototype {1}{B}" when both are legal, showing the resulting P/T, color, and MV.
- Battlefield display must show 5/4 colorless or 1/1 black and the correct MV.
- Combat and damage UI must treat deathtouch damage as lethal.

### Bot path
- Choose mode by available mana and board need (prototype for cheap deathtouch blocker, normal for size).
- Pay the chosen mode's cost; use MV/color in decisions (e.g. not overpaying, counterspell checks).
- Apply deathtouch in attack/block outcomes both ways.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Prototype / alternate characteristic sets | MISSING | No concept of a cast mode with separate cost/color/P-T/MV. |
| Cast-mode choice UI + bot policy | MISSING | Needed before payment. |
| Color derived from mana cost | MISSING | Colors field is static ("") yet prototype is black. |
| Mana value per mode (not catalog `cmc`) | MISSING | All MV consumers must use the mode's cost. |
| Deathtouch lethal-damage rule (human + bot) | PARTIAL | Keyword parse + one bot heuristic only. |
| Copiable-values / copy of prototype | MISSING | General copy engine absent. |
| Zone-based normal-characteristics rule | MISSING | Non-stack/battlefield zones use normal values. |
| Alternate cost/payment integration | PARTIAL | Cost parse/spend exist; no mode selection. |

### Required behavior tests (minimum)
1. Cast normal: 5/4 colorless, MV 6, deathtouch.
2. Cast prototype: 1/1 black, MV 2, deathtouch, cost `{1}{B}`.
3. Mode offered only when affordable.
4. Countered prototype → graveyard card normal (colorless, MV 6).
5. Put onto battlefield without cast → normal characteristics.
6. Prototype 1/1 blocks a 5/5 → 5/5 dies; deathtouch lethal.
7. Human and bot combat both apply deathtouch.
8. Copy of prototype preserves 1/1 black/MV 2.

---

## 5. Commune with Evil

- **scryfall_id:** `9ab94ebe-b51b-4c6f-af43-0ed80e2808a3`
- **Mana cost:** `{2}{B}`
- **Type line:** Sorcery
- **Oracle text:**
  > Look at the top four cards of your library. Put one of them into your hand and the rest into your graveyard. You gain 3 life.

### Rules that must be implemented

**A. Timing and cast.**
- Sorcery: cast only during the controller's main phase, with an empty stack (sorcery timing), unless another effect allows otherwise.
- No targets; cannot fizzle for lack of targets. Counterspell prevents all effects.

**B. "Look at the top four cards of your library."**
- Look at the top four cards of the controller's library (top = next card to be drawn). If the library has fewer than four, look at all of them.
- This is a private look, not a reveal: opponents do not see the cards (the UI must not leak them); the controller does.
- If the library is empty, look at zero cards; continue to the remaining instructions.

**C. "Put one of them into your hand and the rest into your graveyard."**
- Mandatory: if at least one card was looked at, exactly one is put into the controller's hand; the controller chooses which.
- If zero cards were looked at, nothing is put anywhere.
- "The rest" = the other looked-at cards (the top cards at resolution), all put into the controller's graveyard. They are not revealed.
- The chosen card goes to hand, not the battlefield; if it is a land, it is not played.
- This is not a draw: "put into your hand" does not trigger "whenever you draw" abilities.
- The cards put into the graveyard are card zone changes; they count toward graveyard size/threshold and can trigger graveyard-related effects.
- If a replacement effect modifies where a card goes (e.g. mill replacement/exile replacement), it applies to the "put into graveyard" part only; the chosen card still goes to hand if possible.
- Order within the resolution: choose one → hand; rest → graveyard. No player priority in between.

**D. "You gain 3 life."**
- Controller gains 3 life, regardless of how many cards were looked at (including zero).
- Life gain is not a draw and does not depend on the other instructions succeeding.
- If the controller can't gain life, nothing happens.

**E. Choices.**
- Which of the looked-at cards goes to hand (mandatory if ≥1 card). Human sees all four and picks; bot evaluates.
- No optional decline.

**F. Edge cases.**
- Library 0 → look at nothing, no hand/graveyard movement, gain 3.
- Library 1 → that card must go to hand.
- Library 2/3 → choose one; rest to graveyard.
- Exact 4 → choose one; 3 to graveyard.
- The chosen card could be the same card an effect would otherwise draw; no interaction.
- Cards put into the graveyard during resolution are visible in the graveyard afterward (public).
- If the spell is copied, the copy's controller does the look/choose on their own library? A copy controlled by another player uses that player's library ("your library" = copy controller's). Copy semantics must route "your" correctly.
- The look is not a scry; no reordering choice beyond choosing one.

### Current code behavior (grounded)
- `parseCardEffects` recognizes "You gain 3 life" and applies `gain_life` 3.
- It does not parse the top-four look, the choose-one-to-hand, or the rest-to-graveyard. There is no top-N dig primitive; scry/surveil exist as different modals.

### Human path
- Open a private top-4 viewer; the player must select exactly one card; show the rest going to the graveyard; then apply +3 life. If fewer than four, show only what exists.
- Do not reveal the looked-at cards to opponents; the graveyard contents become public after.
- Cancel is not allowed once resolution starts (no decline); if the client must handle disconnects, the choice is mandatory on resolve.

### Bot path
- Evaluate the top four with its own knowledge (it may look at its own library), pick the highest-value card (threat/answer/land as appropriate), put the rest into the graveyard, gain 3.
- Must not cheat by looking at the human's library or leaking hidden cards.
- Must handle 0–4 card libraries.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Top-N look at library (private) | MISSING | Scry/surveil modals only; no generic look-N. |
| Mandatory choose-one-from-looked | MISSING | Needs a forced selection UI/state. |
| Move rest to graveyard | MISSING | Generic multi-card zone move from a looked set. |
| Put chosen card into hand (not draw) | PARTIAL | Hand insertion exists; must not fire draw triggers. |
| Gain life | EXISTING | `applyEffectsBatch` gain_life. |
| Short-library handling | MISSING | Must cap N at library size. |
| Private-information routing per seat | PARTIAL | Opponent zones exist; no generic hidden-look channel. |
| Spell copy "your" routing | MISSING | Copy controller semantics. |

### Required behavior tests (minimum)
1. Library ≥4 → look 4, choose 1 to hand, 3 to graveyard, gain 3.
2. Library 1 → card to hand, gain 3.
3. Library 0 → gain 3 only.
4. Choice mandatory (no decline path).
5. Does not trigger "whenever you draw".
6. Graveyard additions count for threshold/other effects.
7. Opponents never see the looked-at cards.
8. Human and bot choose and route identically; copy uses copy controller's library.

---

## 6. Titania

- **scryfall_id:** `3b7de05c-e5aa-421a-bf16-b16fef8fc6ef`
- **Mana cost:** none (`""`)
- **Type line:** Vanguard
- **P/T:** none
- **Keywords:** none
- **Oracle text:**
  > You may play an additional land on each of your turns.

### Rules that must be implemented

**A. Vanguard card identity (variant, not a normal card).**
- This is a **Vanguard avatar**, not a deck card. It is not cast, not a permanent, and has no mana cost, power, toughness, or card types.
- In a Vanguard game, each player begins with one avatar card face up in the command zone. The avatar is not a permanent and cannot be destroyed/exiled/targeted as a permanent; its static abilities function from the command zone.
- The avatar belongs to its owner and its abilities apply to that player ("you" = the avatar's owner/controller).
- Vanguard games also use the avatar's printed **hand modifier** and **life modifier** to set starting hand size and starting life. **The local catalog does not store these fields** (`cards` has no `hand_modifier`/`life_modifier`), so 100% support requires adding and sourcing those values; the current record is incomplete for Vanguard play.
- Vanguard is a distinct game variant; normal constructed games must reject Vanguard cards from decks. The audit treats this card as requiring variant support, not normal-card implementation.

**B. Static ability: extra land play.**
- "You may play an additional land on each of your turns."
- It is a static ability functioning from the command zone (avatar), not a triggered/activated ability.
- Effect: during each of that player's own turns, their land-play allowance increases by 1 (base 1 → 2 with this avatar).
- It stacks additively with other "you may play an additional land" effects (e.g. Exploration). Multiple such effects each add one.
- "Play a land" is the special action, not "put a land onto the battlefield": the extra play still requires the normal timing (the player's main phase, stack empty, priority) and still consumes the land drop for that turn. The land enters via the normal entry rules (enters tapped effects, replacement effects, landfall triggers).
- It applies only on that player's turns ("each of your turns"), not opponents' turns.
- The allowance resets each turn (untap/beginning of turn) and is per player.
- If a player also has effects that allow playing lands at other times (e.g. "you may play lands as though they had flash"), those are separate permissions; the extra count still only applies on their turns unless another effect says otherwise.
- If the avatar somehow leaves the command zone (variant-specific), the ability stops applying; normal Vanguard rules keep it there.

**C. Choices / interactions.**
- The extra land play is optional ("may"); the player may choose not to use it.
- No targets, no triggers.

**D. Edge cases.**
- Base allowance 1 + avatar 1 + Exploration 1 = 3 land plays that turn.
- Playing the extra land is still a special action; it cannot be done in response to a spell or during combat unless another effect permits.
- The second land also triggers landfall and "lands enter" effects.
- If the first land play is replaced/prevented, the count still tracks the action; the player can still use the remaining allowance (rules: playing a land is the action; if the land doesn't enter due to replacement? The play still counts as playing a land? A replacement effect that changes the land's entry still means a land was played; the allowance is consumed).
- In multiplayer, each player's avatar applies only to that player.
- A Vanguard avatar's static ability is not affected by "can't play lands" effects? Effects like "you can't play lands" (e.g. specific cards) would still prohibit the action; the extra allowance doesn't override prohibitions.

### Current code behavior (grounded)
- Nothing implements Vanguard: no avatar zone/state, no variant flag, no hand/life modifiers, and `TabletopCardItem`/`GameTable` have no Vanguard fields.
- The table tracks `landsPlayedThisTurn` against a single base limit; there is no modifier for extra land plays and no per-player allowance.
- The card's Oracle text is not parsed by any helper.

### Human path
- If Vanguard is supported: show the avatar in the command zone, apply its starting hand/life modifiers at game setup, display "land plays remaining" including the extra, and allow the second land play only on the owner's turn with normal land-drop timing.
- If Vanguard is not supported: the card must be explicitly marked out-of-scope/unplayable rather than silently treated as a normal card.

### Bot path
- If Vanguard is supported: the bot's land-play logic must use the increased allowance on its own turns and consider using the extra drop.
- Otherwise bots must never cast/play this card.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Vanguard variant (avatar in command zone) | MISSING | No variant/avatar concept anywhere. |
| Static abilities functioning from the command zone | MISSING | Effects only come from battlefield permanents. |
| Starting hand/life modifiers | MISSING | Fields absent from `cards`; data gap. |
| Per-player land-play allowance with extra-land modifiers | MISSING | Only a single `landsPlayedThisTurn` counter vs base 1. |
| "Play a land" special action model | PARTIAL | Land drop exists; no allowance object/modifiers. |
| Deck-legality rejection of Vanguard cards | MISSING | No format/variant legality check for Vanguard. |

### Required behavior tests (minimum)
1. Vanguard setup applies starting hand/life modifiers (once data exists).
2. Owner may play two lands on their turn; not three without another effect.
3. Extra land play is unavailable on opponents' turns.
4. Stacks with Exploration-like effects.
5. Allowance resets each turn and is per player.
6. Vanguard card is rejected from normal decks / never castable.
7. Landfall triggers for the extra land.

---

## 7. Raving Oni-Slave

- **scryfall_id:** `a4d16271-9302-463b-938d-01dad0c3ce29`
- **Mana cost:** `{1}{B}`
- **Type line:** Creature — Ogre Warrior
- **P/T:** 3/3
- **Keywords:** none
- **Oracle text:**
  > When this creature enters or leaves the battlefield, you lose 3 life if you don't control a Demon.

### Rules that must be implemented

**A. One triggered ability with two trigger events.**
- Trigger 1: this permanent enters the battlefield (from any zone; tokens/copies included).
- Trigger 2: this permanent leaves the battlefield (dies, exile, bounce, tuck, sacrifice, phased-out? phasing is not leaving).
- It is a single ability; either event can trigger it. Each event triggers once.
- "You" is the controller of the source at the relevant moment: the controller as it entered for ETB; the controller immediately before it left for LTB. If it changes controller, use the appropriate controller.
- The ability resolves even if the source is no longer on the battlefield (LTB trigger).
- Multiple copies/tokens each trigger independently.

**B. Intervening-if condition: "if you don't control a Demon".**
- "Demon" = a permanent with the Demon creature type controlled by that player (any Demon, not just creatures? The Demon type is a creature type, so a permanent with that type; normally a creature. Check current types/layers).
- The condition is an **intervening-if**: it is checked in two places:
  1. When the event happens (to decide whether the ability triggers at all).
  2. Again when the ability resolves (if the condition is no longer true — i.e. you now control a Demon — the ability does not resolve and you lose no life).
- ETB: if you control a Demon as it enters, the ability **does not trigger** at all. If you don't, it triggers; if a Demon appears before resolution, it is removed/does nothing on resolution.
- LTB: if you control a Demon immediately after it leaves, the ability does not trigger. If not, it triggers; re-check at resolution.
- Simultaneous leaves (e.g. a board wipe exiles/ destroys this and a Demon at once): after the event, if you control no Demon, the trigger fires; if the Demon also left, it fires. Timestamps/ordering follow the normal simultaneous-event rules.
- If the source leaves as part of the same event that removes your only Demon, you don't control a Demon → trigger.
- If the source leaves but you still control a Demon → no trigger.
- The condition is not "control a Demon creature"; use the current type of permanents you control, including animated/typed changes.
- If the ability triggers and then, before resolution, the Demon is destroyed, the condition "don't control a Demon" becomes true → you lose 3 life at resolution. (Re-check.)

**C. Effect: "you lose 3 life".**
- Life loss, not damage: it cannot be prevented by damage prevention and does not trigger "when dealt damage"; it can be replaced by "you can't lose life" effects.
- The controller loses 3 life. If life reaches 0 or less, that player loses the game as a state-based action.
- It is not optional.

**D. Choices.**
- None.

**E. Edge cases.**
- Demon on battlefield at ETB → no trigger; no life loss even if the Demon leaves later.
- No Demon at ETB, Demon enters in response → trigger resolves with the condition false → no life loss.
- No Demon at ETB → trigger; Demon sacrificed in response → lose 3.
- Leaves with a Demon still controlled → no trigger.
- Leaves and the Demon leaves simultaneously → trigger; re-check at resolution.
- Source is a token/copy → same ability.
- Control change before leaving → "you" is the last controller.
- Two Oni-Slaves leaving simultaneously → two triggers, each re-checks.
- A Demon that is also the source? The source is not a Demon, so irrelevant.
- Life loss can be replaced; if replaced, no loss.
- If the source's controller changes between trigger and resolution, the player who controls the ability (the player who controlled it as it left / as it entered) loses life, not the new controller. The "you" is locked to the trigger's controller.

### Current code behavior (grounded)
- `parseCardEffects` matches "you lose 3 life" and applies `lose_life` 3 unconditionally on ETB; it does **not** implement the leaves trigger or the Demon condition. This is a concrete wrong-behavior gap (it would always drain on entry, even with a Demon, and never on leaving).

### Human path
- On ETB and on any leave, check the Demon condition at trigger time and again at resolution; show the trigger and the life loss only when both checks fail.
- Include life-loss prevention/replacement effects.

### Bot path
- Same trigger/resolution checks; account for the 3-life loss in survival decisions (e.g. not blocking/attacking into lethal, respecting that leaving costs life).
- Must not lose life when it controls a Demon at trigger or at resolution.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Multi-event triggered ability (ETB + LTB in one) | MISSING | Only single ad-hoc triggers exist. |
| Leaves-the-battlefield events with last-known controller | MISSING | No LTB event bus/state. |
| Intervening-if check at trigger and resolution | MISSING | No conditional trigger gate. |
| Controlled-permanent type query (Demon) | MISSING | No typal query helper. |
| Life loss (non-damage) | EXISTING | `lose_life` effect applied by `applyEffectsBatch`. |
| Simultaneous-event trigger ordering | MISSING | No APNAP/trigger ordering. |
| Control-change tracking for "you" | PARTIAL | Controller is not stored per instance. |

### Required behavior tests (minimum)
1. ETB with a Demon → no trigger.
2. ETB without a Demon → lose 3.
3. ETB trigger, Demon enters in response → no life loss.
4. LTB without a Demon → lose 3.
5. LTB with a Demon → no trigger.
6. Simultaneous wipe → correct trigger/resolution.
7. Trigger then Demon destroyed in response → lose 3.
8. Life loss not preventable as damage; "can't lose life" replaces it.
9. Human and bot identical.

---

## 8. Moss Diamond

- **scryfall_id:** `96fcae3a-d58c-4832-8280-3f65b5dfd853`
- **Mana cost:** `{2}`
- **Type line:** Artifact
- **Colors:** colorless; **color identity:** G
- **Oracle text:**
  > This artifact enters tapped.
  > {T}: Add {G}.

### Rules that must be implemented

**A. "This artifact enters tapped" (replacement effect on entry).**
- A static ability that modifies how the permanent enters: it enters the battlefield tapped when it enters from any zone (hand, library, graveyard, exile, command) and via any entry path (cast, reanimate, blink, put onto battlefield).
- It applies to tokens/copies that copy it, and to entering under any controller.
- If another effect also modifies entry (e.g. "enters untapped"/"enters with a counter"), replacement effects are ordered by the affected permanent's controller; the engine must not hard-code untapped.
- It does not affect casting or the stack; it only affects the battlefield entry.

**B. Mana ability: `{T}: Add {G}`.**
- Activated mana ability; does not use the stack and can be activated as part of paying a cost (including during the mana-payment step of casting a spell).
- Cost: tap this permanent. It must be untapped and controlled by the activating player (you can't tap another player's artifact for your mana).
- Produces one green mana into the activating player's mana pool.
- No summoning sickness for a non-creature artifact. If the artifact is animated into a creature (or is a creature for another reason), the normal summoning-sickness rule for `{T}` abilities applies unless it has haste; the engine must check the permanent's current types, not the printed type only.
- If it is already tapped, the ability is illegal. Entering tapped means it usually cannot produce mana the turn it is played unless it is untapped by another effect.
- The mana is green; it can pay `{G}`, green hybrid pips, or generic costs. Unused mana empties at end of step/phase per the existing mana rules.
- Multiple copies each tap for one green mana.
- The ability's controller is the artifact's controller; if control changes, the new controller can tap it (if untapped).
- If an effect stops the permanent from being able to tap (e.g. "doesn't untap" or "can't become tapped"), it can't be activated.

**C. Choices.**
- None (fixed `{G}`); the only choice is whether/when to activate.

**D. Edge cases.**
- Played and immediately used in the same turn: illegal because it enters tapped.
- Untap effect (e.g. an untap step or "untap target artifact") enables it.
- Animated into a creature on the turn it entered → summoning sickness blocks the `{T}` ability.
- If it enters via a non-cast path, still tapped.
- Copying it: the copy enters tapped (if the copy is created on the battlefield, the copy's own "enters tapped" replacement applies? A token copy created on the battlefield isn't "entering" from another zone; the "enters tapped" replacement applies as it is put onto the battlefield).
- Mana produced is green even though the artifact is colorless; color identity G matters for deck construction, not for the mana's color.
- Two Moss Diamonds: two separate activations, two green.
- The mana ability can be used while casting a spell (cannot be responded to).

### Current code behavior (grounded)
- `entersTappedInfo` correctly detects "enters tapped", but `Show.tsx` applies it **only on the land-play path**; `castSpell` creates any non-land permanent with `tapped: false`. Moss Diamond would therefore enter untapped when cast — a concrete wrong-behavior gap.
- `getTapAbilityMana` can parse "{T}: Add {G}", but `fixed-mana.ts` supports only Sol Ring / Llanowar Elves / Elvish Mystic / Fyndhorn Elves by name, so Moss Diamond is rejected as `unsupported_card`. It is not wired into human or bot mana activation.

### Human path
- On cast/entry, apply the enters-tapped replacement for artifacts too (not only lands); show it tapped.
- Card inspector must offer `{T}: Add {G}` when untapped; apply tapping atomically and add green to the pool.
- Respect summoning sickness only if it is currently a creature.

### Bot path
- Include Moss Diamond as a mana source once supported: do not use it the turn it enters tapped, then use it in later phases/turns.
- Use the same legality/activation helper as the human.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Enters-tapped replacement for all permanent entry paths | PARTIAL | Parsed and applied for land drops only. |
| Fixed mana ability table (add Moss Diamond) | PARTIAL | `fixed-mana.ts` supports 4 names; parser could handle this. |
| `{T}` ability legality with current types/summoning sickness | EXISTING | `fixed-mana` handles artifact vs creature sickness. |
| Replacement-effect ordering for entry modifiers | MISSING | No generic replacement layer. |
| Mana color vs color identity separation | EXISTING | Pool + identity fields separate. |
| Activation from both seats | PARTIAL | Human inspector + bot paths exist for supported names. |

### Required behavior tests (minimum)
1. Cast → enters tapped; cannot tap for G that turn.
2. Next turn (or after untap) → tap for G, artifact becomes tapped.
3. Played with an untap effect → can use immediately.
4. Entering via a non-cast path → tapped.
5. Animated to a creature on entry turn → summoning sickness blocks.
6. Human and bot both produce one G and tap.
7. Two copies → two G.
8. Does not accidentally consume summoning sickness for a non-creature artifact.

---

## 9. Angel of Despair

- **scryfall_id:** `a07809b2-dabe-4242-84c3-fd640d7d5998`
- **Mana cost:** `{3}{W}{W}{B}{B}`
- **Type line:** Creature — Angel
- **P/T:** 5/5
- **Keywords:** Flying
- **Oracle text:**
  > Flying
  > When this creature enters, destroy target permanent.

### Rules that must be implemented

**A. Flying (static evasion keyword).**
- A creature with flying can be blocked only by creatures with flying or reach.
- Applies whenever Angel of Despair attacks; blocking by non-flying/non-reach creatures is illegal (human blocker UI and bot AI must both reject it).
- Flying does not stop targeting/damage; it only restricts blocking.
- If Angel of Despair is granted/removes flying, use the current keyword set.
- In multiplayer, same rule against every defender.
- Reach does not grant flying; it only allows blocking flyers. A reach creature still can't be blocked "as a flyer" unless it also has flying.

**B. Enters-the-battlefield triggered ability with a target.**
- Triggers when Angel of Despair enters the battlefield from any zone (hand, command, library, graveyard, exile, token/copy).
- Trigger goes on the stack after entry; it is mandatory and requires a target.
- Target: **any permanent** (artifact, creature, enchantment, land, planeswalker, battle, etc.) on the battlefield. Any player's permanent, including the controller's own.
- Target selection happens when the ability is put on the stack. If there are no other permanents (or no permanents at all), the trigger is not put on the stack (no legal target); it does not wait.
- The ability can target an indestructible permanent: the target is legal, but the destruction does not happen.
- On resolution, re-check target legality: if the target has left the battlefield, phased out, or is otherwise no longer a legal permanent, the ability does not resolve (no partial effect). It does not re-target.
- If the target changed characteristics but is still a permanent (e.g. became a different permanent type), the target remains legal; "permanent" covers all types.
- If the target is a token, it is destroyed and ceases to exist (goes to graveyard then ceases).
- If the target is a commander, it goes to the command zone if its owner chooses (commander replacement option), not necessarily the graveyard.

**C. "Destroy".**
- Destruction: the permanent is destroyed and put into its owner's graveyard (unless replaced: indestructible, regeneration shield, "instead exile", etc.).
- "Destroy" is not sacrifice and not exile; it can be replaced by regeneration and is stopped by indestructible.
- If the permanent is indestructible or has a regeneration shield, the destruction is replaced/prevented per rules; the ability still resolves.
- If the target is no longer on the battlefield at resolution, the ability fizzles (does nothing).

**D. Choices.**
- Target selection (required if at least one permanent exists); which player's permanent (any).
- No optional decline.

**E. Edge cases.**
- ETB with no other permanents → no trigger placed (no legal target).
- ETB with exactly one legal permanent (other than itself) → must target it.
- Target removed in response → fizzle; nothing destroyed.
- Target becomes illegal (leaves/phases) → fizzle.
- Target becomes indestructible in response → target legal, not destroyed.
- Regeneration shield → not destroyed; tapped/removed from combat per regeneration.
- If a replacement effect exiles instead, the permanent is exiled.
- Multiple Angels each trigger and each target separately.
- If Angel of Despair is a token copy, the ETB triggers.
- Flying must be enforced for the creature as a blocker and attacker.
- If an effect says "can block as though it had flying" or "can block creatures with flying", those exceptions must be honored.

### Current code behavior (grounded)
- `cardHasKeyword` detects Flying; `botEngine` uses a crude flying heuristic only in attack decisions, and block legality is not rules-enforced. `parseCardEffects` detects "destroy target permanent" as a `destroy_or_exile_target` effect, and `Show.tsx` applies parsed effects immediately when the creature is cast — so the destroy effect currently runs as an untargeted immediate effect rather than a targeted ETB trigger. `getTargetingSpec` returns null for creatures, so the proper ETB trigger targeting path is absent.

### Human path
- On ETB, open a target picker over all permanents (any player, any type), mandatory if at least one exists; if none, no trigger.
- Resolve destruction with indestructible/regeneration/replacement handling; fizzle if the target is illegal.
- Enforce flying in the blocker UI.

### Bot path
- On ETB, pick the highest-value opposing permanent (or own permanent only if beneficial); handle no-target case.
- Enforce flying when blocking/attacking with/against Angel of Despair.
- Revalidate the target at resolution; handle indestructible/regeneration.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Flying / reach block-legality (human + bot) | PARTIAL | Keyword parse + crude bot attack heuristic; no blocker enforcement. |
| ETB trigger with mandatory target (any permanent) | MISSING | `getTargetingSpec` only handles instants/sorceries. |
| Target picker over all permanent types/players | PARTIAL | `pendingTarget` exists; scope/filters not generic. |
| Target revalidation + fizzle on resolution | PARTIAL | Some target flows exist; not generic for triggers. |
| Destroy with indestructible/regeneration/replacement | MISSING | `destroy_or_exile_target` is a flag; no replacement handling. |
| Commander zone-choice replacement | PARTIAL | Commander zone exists; destruction-to-command choice not generic. |
| Token destruction | PARTIAL | `isTokenCard` exists; no token object identity. |
| Trigger vs immediate-effect separation on cast | MISSING | `parseCardEffects` is applied immediately on permanent cast. |

### Required behavior tests (minimum)
1. ETB with no other permanents → no trigger.
2. ETB picks any permanent (artifact/land/planeswalker).
3. Mandatory target when at least one exists.
4. Target removed in response → fizzle.
5. Indestructible target → legal target, not destroyed.
6. Regeneration shield → destruction replaced.
7. Token target destroyed and ceases to exist.
8. Commander target can go to command zone.
9. Flying blocking enforced both seats.
10. Copy/token Angel triggers.

---

## 10. Chief Kyle, Transporter Tech

- **scryfall_id:** `7a310a62-836b-4ed9-99b1-a09c9079ab43`
- **Mana cost:** `{2}{W}{U}`
- **Type line:** Legendary Creature — Human Artificer
- **P/T:** 3/2
- **Keywords:** Landfall
- **Oracle text:**
  > Landfall — Whenever a land you control enters, exile up to one other target creature you control. Return that card to the battlefield under its owner's control at the beginning of the next end step.

### Rules that must be implemented

**A. Landfall triggered ability.**
- Ability word "Landfall" has no rules meaning; the trigger is: "Whenever a land you control enters, …".
- Triggers whenever a land permanent enters the battlefield under this player's control, from any zone and by any path (land drop, ramp, token land, reanimation).
- The source (Chief Kyle) must be on the battlefield under that player's control at the time the land enters; if Chief Kyle and the land enter simultaneously, the "newcomers are checked" rule means Kyle sees the land enter and the ability triggers.
- One trigger per land entering; if multiple lands enter simultaneously, that many triggers.
- If a land enters under a player's control who does not control Kyle, no trigger.
- The trigger goes on the stack and can be responded to.
- If Kyle leaves the battlefield after the trigger is on the stack/resolves, the trigger and the delayed return still happen (the delayed ability is independent of Kyle).

**B. Target: "up to one other target creature you control".**
- "Other" excludes Chief Kyle itself; the target must be a different creature.
- Must be controlled by the player who controls the ability ("you control") at target selection.
- "Up to one" means the target is optional: the player may choose zero (the trigger resolves doing nothing) or one.
- If one target is chosen and it is illegal at resolution (left the battlefield, changed controller, ceased to be a creature), the ability does not resolve: nothing is exiled and no delayed return is created.
- If the target is a token, it can be targeted; see the exile/return note below.

**C. Exile and delayed return.**
- On resolution, the targeted creature is exiled (one-shot effect).
- If the creature is a token, it is exiled and then ceases to exist; "return that card" refers to a card, so a token never returns.
- If the creature is a card, a **delayed triggered ability** is created: "Return that card to the battlefield under its owner's control at the beginning of the next end step."
- "The next end step" is the first end step to begin after the delayed ability is created. If the ability resolves during the current end step after it has begun, the next end step is the following turn's end step.
- The delayed trigger is mandatory; it goes on the stack at the beginning of that end step and resolves (unless countered by a Stifle-like effect, which is not modeled here).
- "Under its owner's control": if the exiled creature was controlled by you but owned by another player (e.g. a stolen creature), it returns under the owner's control, i.e. to the opponent's battlefield.
- If the exiled card leaves exile before the delayed trigger resolves (moved by another effect), the return does nothing (the card is no longer there).
- The returned permanent is a **new object**: it enters untapped (unless its own enters-tapped replacement applies), with no counters or previous effects, summoning sick if a creature, and its ETB abilities trigger again.
- If the returned permanent is a commander, it returns to the battlefield (not the command zone) under its owner's control.
- If the card is a double-faced/modifier card, it returns with the appropriate front face per its zone rules.
- If the player who created the delayed ability leaves the game, the delayed ability still resolves (it is controlled by that player? Rules: delayed triggers controlled by the player; if they left, the effect still happens? In practice the return still occurs; note for multiplayer).
- Multiple triggers can target the same creature; the first to resolve exiles it, and the later triggers' targets become illegal → those later triggers fizzle.
- If the creature is exiled and the delayed return is somehow skipped (e.g. the card is moved), it stays wherever it is.

**D. Legendary.**
- Legend rule applies (same-named legendary permanents controlled by one player → keep one).

**E. Choices.**
- Optional target (zero or one) at trigger announcement; which creature (human picks, bot heuristics).
- No other choices.

**F. Edge cases.**
- Land entering simultaneously with Kyle → triggers (newcomers checked).
- Multiple lands entering at once → one trigger each.
- Land entering under an opponent's control → no trigger (only "you control").
- Tokens targeted → exiled, no return.
- Stolen creature → returns to its owner's control.
- Target removed in response → fizzle, no exile, no delayed return.
- Effect resolves during end step → returns at the next turn's end step.
- Kyle dies before the delayed return → return still happens.
- Returned creature re-triggers ETB; enters with summoning sickness; enters untapped unless otherwise.
- If the creature has an "enters tapped" ability, it applies on return.
- If two triggers target the same creature, the second fizzles.
- If the returned card is a land? It can't be (target is a creature); if it became a land before exile, it's still a creature.
- If the target stops being a creature before resolution (e.g. animating effect ends), it is illegal at resolution → fizzle.

### Current code behavior (grounded)
- Nothing implements landfall triggers, "up to one target", exile-and-delayed-return, owner-vs-controller, or delayed triggers. `parseCardEffects` sees "exile" and may create a `destroy_or_exile_target` entry, but it would apply immediately and cannot return the card; the ETB/landfall trigger path and delayed return are absent. The "up to one other target creature you control" filter is absent.

### Human path
- On each land entry under the player's control, put a landfall trigger on the stack; offer zero-or-one target among other creatures they control.
- On resolution, exile the target; if it is a card, schedule a delayed trigger visible in the UI ("returns at beginning of next end step") and return it under its owner's control at that time.
- Show the new object correctly (summoning sick, ETB again).

### Bot path
- Trigger on its own land entries; choose whether to blink a creature (value ETB, save from removal) and which one; decline when harmful (e.g. would lose a blocker).
- Respect "other" (not Kyle), control filter, token-no-return, and owner-return.
- Handle multiple simultaneous land entries and same-target collisions.

### Shared primitives needed
| Primitive | Status | Notes |
|---|---|---|
| Landfall trigger ("a land you control enters") | MISSING | No land-entry event subscription. |
| "Up to one" optional targeting | MISSING | Current targeting flows assume a mandatory target. |
| Exile target creature you control | PARTIAL | Exile effect exists; not a targeted "you control, other" filter. |
| Delayed triggered ability ("beginning of next end step") | MISSING | No delayed-trigger scheduler. |
| Owner vs controller tracking | MISSING | `TabletopCardItem` has no owner field; bots store by name only. |
| "Return under owner's control" | MISSING | Zone moves don't carry ownership. |
| New-object semantics on return (ETB, sickness, counters reset) | MISSING | No object identity/versioning. |
| Token-vs-card exile behavior | PARTIAL | `isTokenCard` exists; no token object identity for return. |
| Simultaneous land entries / one trigger each | MISSING | No event batching. |
| Multiple triggers same target → later fizzle | MISSING | Target revalidation per trigger not generalized. |
| Legend rule | MISSING | General engine gap. |

### Required behavior tests (minimum)
1. A land enters → trigger; target zero or one other creature.
2. Decline (zero targets) → nothing.
3. Target creature exiled; at next end step it returns under its owner's control.
4. Stolen (opponent-owned) creature → returns to opponent.
5. Token target → exiled, never returns.
6. Target removed in response → fizzle; no exile, no delayed return.
7. Two lands entering at once → two triggers.
8. Same creature targeted twice → first exiles, second fizzles.
9. Resolve during end step → returns next turn's end step.
10. Kyle dies before return → return still happens.
11. Returned creature triggers ETB, is summoning sick, enters untapped unless its own replacement.
12. Human and bot identical, including owner routing.

---

## Consolidated missing shared primitives

The following primitives are required by this slice and **do not exist yet** (some have partial ad-hoc helpers noted in the tables above):

1. **Generic event/trigger bus** — ETB, LTB, landfall ("a land you control enters"), declare-attackers/attack-alone, with per-event subscriptions, one trigger per object, simultaneous-event batching, APNAP ordering, and last-known information for leaves.
2. **Triggered-ability framework** — multi-event triggers (ETB + LTB), optional ("may") triggers with decline, mandatory targeting at announcement, target revalidation/fizzle, and intervening-if checks at both trigger and resolution.
3. **Delayed triggered abilities** — "at the beginning of the next end step" scheduling, independent of the source, with owner-directed return.
4. **Continuous-effect / layer engine** — one-shot continuous effects with locked sets (CR 611.2c) and end-of-turn/end-of-combat durations, vs static dynamic effects; P/T modification (+1/+1, -1/-0, +1/+0), keyword grants, and threshold-style conditional statics; correct combination with counters and other effects.
5. **Combat rules engine** — horsemanship, flying/reach blocking, "can't be blocked this combat", attack-alone detection, and deathtouch as a lethal-damage rule, enforced for both the human blocker UI and the bot AI.
6. **Sacrifice-as-effect** — choose a permanent matching a type filter, sacrifice it, report whether it actually happened ("if you do"), and respect replacement effects.
7. **Graveyard card targeting with type filters** — target an instant/sorcery card in your graveyard (front-face type rules) and return it to hand; plus **self-exile on resolution** for spells that exile themselves.
8. **Library top-N look** — private look capped by library size, mandatory choose-one-to-hand, rest-to-graveyard, without firing draw triggers; hidden-information routing per seat.
9. **Mana payment record** — return the actual colors of mana spent (including how generic mana was paid), player-controlled hybrid/generic payment, conditional "if {X} was spent" resolution, and copy-made-no-payment semantics.
10. **Prototype / alternate characteristic sets** — cast-mode choice with separate mana cost, mana value, color, and P/T; color derived from the mode's cost; normal characteristics outside stack/battlefield; put-onto-battlefield-without-cast uses normal characteristics; copiable values for copies.
11. **Vanguard variant support** — avatar in the command zone, static abilities functioning from the command zone, starting hand/life modifiers (also missing from the `cards` schema), and deck-legality rejection. Data gap: `storage/app/database.sqlite` has no `hand_modifier`/`life_modifier` columns.
12. **Land-play allowance modifiers** — per-player, per-turn land drops beyond the base one, stacking with other extra-land effects, while keeping the normal "play a land" special-action timing.
13. **Ownership vs control** — track owner and controller separately; support "return under its owner's control", "creatures you control", "opponents control", and "your graveyard" with control changes.
14. **New-object identity and token-vs-card semantics** — zone-change versioning so returned cards are new objects (ETB again, summoning sickness, counters reset), tokens cease in exile and never "return as a card", and copies are not cards.
15. **Destruction replacement** — indestructible, regeneration shields, and "instead exile" replacements, applied to targeted destroy effects.
16. **Any-permanent targeting** — target any permanent type (artifact/creature/enchantment/land/planeswalker/battle) for creature ETB triggers, with a target picker spanning all players; plus "up to one other" optional targeting.
17. **Type/characteristic queries** — Demon type query, land type query, instant/sorcery card-in-graveyard query, front-face handling for DFC/MDFC/split cards, and mana value per mode/face.
18. **Enters-tapped replacement for every entry path** — currently parsed but applied only on land drops; cast artifacts/creatures (e.g. Moss Diamond) enter untapped.
19. **Legend rule** and **copy/copiable-values** handling (including prototype copies) as general state-based/engine facilities.

---

## Row coverage record

| Data row | scryfall_id | Name | Audit status |
|---|---|---|---|
| 431 | `d353d315-5790-417d-adf5-270df1ff34b0` | Excavating Anurid | audited (this file) |
| 432 | `39b8cf7f-8c40-40e9-8118-e8626c3c6433` | Ma Chao, Western Warrior | audited (this file) |
| 433 | `109eccfd-19d0-48cc-8b27-9027e4911fee` | Unnerving Assault | audited (this file) |
| 434 | `9d927dfd-ae66-4235-a61b-39c85d0c1222` | Goring Warplow | audited (this file) |
| 435 | `9ab94ebe-b51b-4c6f-af43-0ed80e2808a3` | Commune with Evil | audited (this file) |
| 436 | `3b7de05c-e5aa-421a-bf16-b16fef8fc6ef` | Titania | audited (this file) |
| 437 | `a4d16271-9302-463b-938d-01dad0c3ce29` | Raving Oni-Slave | audited (this file) |
| 438 | `96fcae3a-d58c-4832-8280-3f65b5dfd853` | Moss Diamond | audited (this file) |
| 439 | `a07809b2-dabe-4242-84c3-fd640d7d5998` | Angel of Despair | audited (this file) |
| 440 | `7a310a62-836b-4ed9-99b1-a09c9079ab43` | Chief Kyle, Transporter Tech | audited (this file) |
