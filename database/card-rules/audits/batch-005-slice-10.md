# Batch 005, slice 10 — rows 491–500

Audit only. This file records what 100% rules support would require for the ten
printings in `coverage.csv` data rows 491–500 (batch `5`, slice `10`). It does not
change the ledger and does not implement anything. Oracle text, type line, cost,
power/toughness and printing data were read from the local catalog
(`storage/app/database.sqlite`, table `cards`, read-only) by `scryfall_id`.

`pending` in the ledger only means "no complete verification recorded"; it does not
imply the card is unsupported in the current app. Conversely, an `audit` is not an
implementation and is not verification.

Rows covered:

| row | batch | name | scryfall_id | printing |
| --- | --- | --- | --- | --- |
| 491 | 5 | Stop That | e24f8edd-0998-4a59-b5b1-9e494626b166 | UNH #63 |
| 492 | 5 | Strategic Planning | 29306305-cb71-4fef-bf86-f5deb4e7e561 | KHM #77 |
| 493 | 5 | Screaming Seahawk | fc32c801-cc84-4d3a-a14f-67e28ccb95f2 | CNS #105 |
| 494 | 5 | Impulsivity | c1c9ff71-b818-4d8b-8e0a-432becb7bf09 | ECC #13 |
| 495 | 5 | Koth of the Hammer Emblem | 89afdaa4-3555-4adf-b3c4-63f905710c76 | TDDI #2 |
| 496 | 5 | Jasconian Isle | 5695b1a8-17bd-495d-8fbf-17948f55ea65 | CMB2 #117 |
| 497 | 5 | Heavily Armored | c71a8155-8f20-448b-acf2-a536c2554270 | FJMP #18 |
| 498 | 5 | Aggressive Crag | d24742bc-1214-4fd9-a61c-4283756df098 | CMB2 #112 |
| 499 | 5 | Pest Rescuer | 1f2a066a-7bcd-4e9d-8e52-0769cd6c8124 | SOC #42 |
| 500 | 5 | Hixus, Prison Warden | d0c21a35-4b70-4de4-93ff-c0ccabdc39e0 | ORI #19 |

Three of these are not ordinary tournament-legal cards (row 491 is an Un-set card,
rows 495 and 497 are token/theme printings, rows 496 and 498 are playtest cards).
They still get a complete rules audit because the catalog hands them to the deck and
game layers as ordinary `cards` rows; the required behavior for them is mostly
"correctly classify and refuse", which is itself a rules obligation.

## Shared primitive inventory (what exists today)

Useful, reusable pieces already in the tree:

- `resources/js/lib/mtgRules.ts`
  - `parseManaCostDetailed`, `getManaCostTotal`, `canPayMana`, `spendMana` — mana cost parsing/payment.
  - `cardHasKeyword`, `isInstantSpeed` (Flash-aware), `isPermanentCard`, `isEquipment`, `isPlaneswalker`, `isTreasure`.
  - `entersTappedInfo`, `hasSummoningSickness`, `canCreatureAttack`, `canActivateTapAbility`, `doesAttackTapCard`.
  - `getTargetingSpec` — only for instant/sorcery and only destroy/exile/bounce/damage **permanents**.
  - `parsePhaseTriggers` — only `upkeep`/`end`, only draw/life/proliferate/scry.
  - `parseCardEffects` — draw/life/scry/surveil/land-tutor/create-token/proliferate/destroy/exile/bounce/counter/damage.
- `resources/js/lib/cardRules/`
  - `fixed-mana.ts` — `{T}` mana sources, tapped + summoning-sickness legality.
  - `filtered-mana.ts` / `mana-activation.ts` — multi-mode mana abilities with color choice.
  - `chosen-mana.ts` — "any color" / commander-identity / opponent-land color choice.
  - `restricted-mana.ts` — mana spending restrictions.
  - `land-search.ts` — library search **restricted to lands**, ETB or activated, with shuffle.
  - `battlefield-entries.ts` — a card-specific ETB trigger (The Great Henge).
  - `recursion-power.ts` — Eternal Witness graveyard→hand, Goreclaw cost reduction and attack trigger.
  - `equipment.ts` — attachment, granted keywords, equip timing, hexproof/shroud target checks.
  - `rhonas.ts` — Eternalize (token copy of a card, graveyard activation), ferocious.
  - `xenagos.ts` — devotion and a card-specific beginning-of-combat helper.
  - `bloom-tender.ts` — mana production derived from controlled permanents' colors.
- Table layer `resources/js/pages/Tables/Show.tsx`: zones (`library`, `hand`, `battlefield`, `graveyard`, `exile`, `commandZone`), `applyEffectsBatch`, `buildTokenCard` (only Treasure and a white Spirit Soldier), `StackOverlay`, `ScryModal` (reorder only), `LibrarySearchModal`.
- `resources/js/lib/botEngine.ts`: per-opponent zones, fixed/colored mana payment, a combat model, and two narrow events (`damage_you`, `remove_your_permanent`).

Nothing below should be built as a second, parallel approximation for the bot. The
human and bot seats must call the same resolver; otherwise the audit is not satisfied.

## 1. Stop That

- **Name / id:** Stop That — `e24f8edd-0998-4a59-b5b1-9e494626b166` (UNH #63, common)
- **Cost / type:** `{B}`; Instant
- **Oracle text:**
  > Target player discards a card.
  > Gotcha — If an opponent audibly flicks the cards in their hand, you may say "Gotcha!" When you do, return this card from your graveyard to your hand.

### What must be implemented

Spell and legality:
- Black instant; cast at instant timing (any priority, any turn). One target: **a player**, not a permanent or spell. Any player may be targeted, including the caster and, in multiplayer, any opponent.
- Un-set cards are not legal in Commander/Standard/etc. The deck layer must classify UNH as outside the supported card pool and refuse to build with it (unless the product deliberately supports "un-rules" play; then it must be an explicit mode).

Resolution — discard:
- The targeted player discards exactly one card. Discard is a zone move hand→graveyard performed by the affected player, who **chooses** the card.
- If the player has no cards in hand, the spell still resolves and does nothing.
- If the player has one or more cards, the discard is mandatory (not "up to").
- Discarding is not sacrifice, not destroy, not "put into graveyard from anywhere": effects that trigger on discard must fire with the discard event; replacement effects that alter where a discarded card goes (e.g. to library) apply.
- If the target is illegal at resolution (player left the game), the spell does not resolve.
- The caster does not see the discarded card before it is chosen in paper; in the app the discard is a private choice by the affected player. Log the discarded card only if the implementation's visibility rules reveal it (normally it is revealed because it goes to a public graveyard).

Gotcha (un-mechanic):
- "Gotcha" is an out-of-game special action triggered by an audible physical action by an opponent. It cannot be detected by the client. There is no Comprehensive Rules support; it is not a triggered ability and does not use the stack or priority.
- For 100% digital support the only honest options are: (a) do not implement, and surface a rules note; or (b) provide a manual, honor-system "Say Gotcha!" special action while this card is in the controller's graveyard that returns it to hand (opponent-flick detection is impossible). If (b), it must still be optional and repeatable each time it returns.

Choices and edge cases:
- Human: choose the target player. If the human is the targeted player, a hand-discard chooser opens. If an opponent casts it targeting the human, the human chooses. A "Gotcha!" manual action (if enabled) is available from the graveyard.
- Bot: choose a target player by policy; when targeted, choose a discard by card-value policy (bot must be able to pick, not auto-discard the first card). Bots must not see the human's hand to make that choice unless the rule allows it.
- Empty hand, single-card hand, multiplayer target selection, and target-leaves-game fizzle all need tests.

### Shared primitives needed

Existing to reuse: mana payment (`parseManaCostDetailed`/`spendMana`), instant timing (`isInstantSpeed`), graveyard zone, hand zone.

Missing:
- Player targeting for non-damage effects (`getTargetingSpec` only targets permanents for destroy/exile/bounce/damage).
- Discard-from-hand resolver with the affected player as chooser, for both seats (bot only auto-discards to hand size today).
- A discard event that "when you discard" triggers can hook.
- A registry/manual-action hook for un-mechanics (Gotcha), or an explicit "un-rules unsupported" classification.
- Format/card-pool legality classification for UNH.

## 2. Strategic Planning

- **Name / id:** Strategic Planning — `29306305-cb71-4fef-bf86-f5deb4e7e561` (KHM #77, common)
- **Cost / type:** `{1}{U}`; Sorcery
- **Oracle text:**
  > Look at the top three cards of your library. Put one of them into your hand and the rest into your graveyard.

### What must be implemented

Spell and timing:
- Blue sorcery; main phase, empty stack, own turn (`isInstantSpeed` must be false and `canPlayCardNow` must enforce sorcery timing).
- No targets. Caster only.

Look:
- Look at the top **three** cards of the caster's library. "Look at" is a private, one-player action: only the caster sees the cards and their identities. Opponents see no card identities, only the resulting hand-size and graveyard changes. If fewer than three remain, look at all of them.
- This is not "reveal" and not "draw". It must not fire draw triggers, and it must not move cards until the selection is made.

Partition:
- Exactly one card is put into the caster's hand (mandatory if at least one card was looked at). "One of them" cannot be declined for zero.
- The remaining looked-at cards are put into the graveyard. If 0 cards were looked at, nothing happens.
- If 1 card remains, it goes to hand and 0 go to the graveyard. If 2 remain, one to hand, one to graveyard.
- The moved cards are not "discarded" and are not "drawn". Replacement effects that care about "put into your graveyard from your library" apply to the rest.

Ordering and visibility:
- Graveyard order is irrelevant under modern rules, so no ordering decision is required.
- The human sees a private three-card chooser and picks one; the bot evaluates all looked-at cards and picks the best, then moves the remainder to the graveyard. The opponent-facing log must not leak the card identities that went to hand (they are hidden), though the graveyard cards become public.

Edge cases:
- Library with 0/1/2 cards.
- Empty library: spell resolves, no effect, no loss (the draw-loss rule is not triggered because nothing is drawn).
- A card put into the graveyard can itself have a "dies"/leaves trigger? It was never on the battlefield, so only library→graveyard triggers apply.
- The spell can be copied; each copy looks independently at the (updated) top cards.
- If the caster's library is shuffled in response? The look happens on resolution; use the library as it is then.

### Shared primitives needed

Existing to reuse: sorcery timing, hand/graveyard/library zones, card-identity objects.

Missing:
- A "look at top N" private-information resolver with a one-of partition and a private view for the human.
- A choose-one-of-top-N UI for the human (the existing `ScryModal` only reorders for scry/surveil and cannot send a card to hand).
- Bot valuation used for hidden selections.
- Visibility-aware logging (do not leak the card taken into hand).

## 3. Screaming Seahawk

- **Name / id:** Screaming Seahawk — `fc32c801-cc84-4d3a-a14f-67e28ccb95f2` (CNS #105, common)
- **Cost / type:** `{4}{U}`; Creature — Bird; 2/2
- **Keywords:** Flying
- **Oracle text:**
  > Flying
  > When this creature enters, you may search your library for a card named Screaming Seahawk, reveal it, put it into your hand, then shuffle.

### What must be implemented

Characteristics and combat:
- Blue 2/2 Bird with Flying. Flying must be enforced in both seats' combat (blocks only by flying/reach; attackable only by flying/reach blockers), not merely displayed.

Enter-the-battlefield trigger:
- "When this creature enters" triggers on the permanent entering the battlefield by **any** path: resolving the creature spell, reanimation, blink, a token copy entering, putting it directly onto the battlefield. It does not trigger when the card is merely cast, put into hand, or put into the graveyard.
- The trigger goes on the stack after the permanent is on the battlefield; players get priority and can respond. It is optional: the controller chooses "yes, search" or "no" at resolution.
- If the controller declines, nothing happens (no search, no shuffle).
- If the controller accepts, they may still fail to find even if a legal card exists (a search may always fail to find).

Search / reveal / hand / shuffle:
- Search only the controller's own library for a card with the exact name "Screaming Seahawk". Alternate printings of the same name qualify; no other card qualifies.
- The found card is revealed to all players (public log), then put into the controller's hand, then the library is shuffled.
- If the search finds nothing, the library is still shuffled (the player did search).
- The card goes to hand, not to the battlefield: no additional ETB effect from the fetched copy.
- Searching is not drawing; no draw triggers.
- If the library is empty, search and shuffle still execute legally.

Choices and edge cases:
- Human: a yes/no prompt on the trigger; if yes, the existing library-search UI filtered to the exact name; reveal; hand; shuffle.
- Bot: decide whether to fetch another copy (normally yes while copies remain, but a deterministic policy is required); must reveal, put into hand, and shuffle.
- A copy of Screaming Seahawk (e.g. a token copy or a clone) has the same ability and triggers on entry independently.
- Two Seahawks entering (e.g. blink both) create two separate triggers; resolve in APNAP order, each searching the current library.
- The trigger is controlled by the entering permanent's controller, even if the card entered under someone else's control.
- Fetching the last copy leaves no further triggers from later entry.

### Shared primitives needed

Existing to reuse: `cardHasKeyword` for Flying, `land-search.ts` as a shape for search legality/shuffle (but it is land-only), `LibrarySearchModal`, shuffle helper.

Missing:
- A generic library search specification with an arbitrary predicate (here: exact name), not land-only.
- Named-card equality search (including alternate printings).
- Optional ("you may") ETB trigger plumbing with a yes/no decision.
- Reveal-to-opponents as a first-class event with correct visibility.
- Generic ETB trigger dispatch (the only ETB trigger today is Henge-specific in `battlefield-entries.ts`).
- Trigger ordering / APNAP for multiple simultaneous entries.

## 4. Impulsivity

- **Name / id:** Impulsivity — `c1c9ff71-b818-4d8b-8e0a-432becb7bf09` (ECC #13, rare)
- **Cost / type:** `{6}{R}`; Creature — Elemental Incarnation; 7/5
- **Keywords:** Encore
- **Oracle text:**
  > When this creature enters, you may cast target instant or sorcery card from a graveyard without paying its mana cost. If that spell would be put into a graveyard, exile it instead.
  > Encore `{7}{R}{R}` (`{7}{R}{R}`, Exile this card from your graveyard: For each opponent, create a token copy that attacks that opponent this turn if able. They gain haste. Sacrifice them at the beginning of the next end step. Activate only as a sorcery.)

This is the most complex card in the slice: it needs a graveyard cast pipeline, a replacement effect, and full Encore token-copy machinery.

### What must be implemented

Characteristics:
- Red 7/5 Elemental Incarnation. A normal creature for combat, targeting, and death.

ETB trigger — cast from a graveyard for free:
- "When this creature enters": triggers on battlefield entry by any path (cast, reanimation, blink, token copy entry — including the Encore tokens this card itself makes).
- Target selection: the trigger targets one **instant or sorcery card in any graveyard**, including the controller's own graveyard and every opponent's graveyard. Cards in exile, hand, library, stack, or command zone are not legal. If no legal target exists in any graveyard at the moment the trigger would go on the stack, the trigger is not put on the stack at all. Targets are chosen when the trigger is put on the stack; if the target becomes illegal before resolution, the ability does not resolve.
- "You may": optional at resolution. Declining does nothing.
- Cast during resolution: the chosen card is cast immediately as the ability resolves, via the effect's permission. This bypasses normal timing restrictions (an instant could be cast at sorcery timing, a sorcery during an opponent's turn) because the effect grants the cast; the spell still goes on the stack and uses the normal casting procedure.
- "Without paying its mana cost": mana cost (including colored/generic and X) is not paid; X is 0 unless the effect says otherwise. **Additional costs are still paid** and must be enforced. Cost increases/reductions that apply to the cast still apply to the (zero) mana cost per normal rules; if the implementation cannot model this, that fact must be recorded as a gap, not approximated silently.
- Targets/modes/choices for the cast spell are chosen by its controller (the Impulsivity controller) during that cast. The cast spell can be responded to normally and can be countered.
- If the card cannot legally be cast (e.g. no legal targets for the spell), it is not cast and remains in the graveyard; no mana is paid.
- Replacement rider: "If that spell would be put into a graveyard, exile it instead." This is a replacement effect attached to **that specific spell object**. It applies whether the spell resolves and would go to the graveyard, or is countered and would go to the graveyard. It does not affect the Impulsivity card itself or other cards. If the spell is exiled some other way, nothing changes.
- Split/adventure/modal instant-sorcery cards must be handled by face.

Encore:
- Encore is a keyword ability: an activated ability whose cost includes exiling this card **from the graveyard**. It can only be activated while the card is in its owner's graveyard, by its owner, and only as a sorcery (own main phase, empty stack, own turn — and the timing must be checked on the graveyard object, not on a battlefield permanent).
- Cost `{7}{R}{R}` exactly (2 red + 7 generic). Activation pays mana and exiles the card as part of the cost; if the mana cannot be paid the ability cannot be activated. Once exiled, that card can no longer be Encored.
- Resolution: for **each opponent** (in a two-player game, one; in multiplayer, one per opponent still in the game), create a token that is a copy of the card. The copy is a full copiable-characteristics copy (name, types, colors, P/T, keywords, abilities), not just a name-only token. Since the source card is exiled as a cost, the copy uses the card's last-known printed characteristics; the copy is not linked to the exiled card.
- Encore tokens are created **tapped and attacking that opponent** this turn if able. They are not cast, so no cast triggers. "If able" covers the case where that opponent cannot be attacked (left the game, an effect prevents attacking); then the token is still created (tapped) but does not attack.
- "They gain haste": each token has haste, which matters for the token being able to attack in the turn it was created and for any `{T}` abilities it has.
- "Sacrifice them at the beginning of the next end step": resolution creates a delayed triggered ability that sacrifices those tokens at the beginning of the next end step. If the tokens leave before then, the delayed trigger does nothing for them. If the game reaches another end step later, the trigger is already spent.
- Because the tokens are copies of Impulsivity, each entering token triggers its own ETB (may cast an instant/sorcery from a graveyard) — this is intended and must resolve for each token, in APNAP order. This is a real engine loop; it must not recurse infinitely without a legal graveyard spell.
- Legend rule: Impulsivity is not legendary, so multiple tokens coexist.

Choices and edge cases:
- Human: choose the graveyard target from any graveyard (needs a cross-player graveyard browser); choose whether to cast; complete the cast (targets, additional costs); later use the Encore action from the graveyard with correct timing and mana; choose/automatic attack against each opponent; sacrifice at the next end step.
- Bot: decide whether to cast; pick the best instant/sorcery from any graveyard; pay additional costs; resolve its targets; later decide to Encore, choose to attack each opponent, and sacrifice on schedule. The bot must not Encore outside sorcery timing or without 9 mana.
- Countered spell with the rider → exile, not graveyard.
- Target card removed from the graveyard before the ETB resolves → ability fizzles.
- The cast spell's own "exile itself instead of graveyard" riders are fine; both replacement effects want exile, no conflict.
- Encore into a multiplayer game with a player who left → still iterate only active opponents.
- An Encore token that would die before the end step still triggers anything that cares about its death and any dies triggers on the copied card.
- If the original Impulsivity leaves the graveyard (exiled by Encore or other), it cannot be Encored again unless returned.

### Shared primitives needed

Existing to reuse: mana payment, creature combat, graveyard zone, `rhonas.ts` Eternalize as a partial shape for graveyard activation + token copy, `equipment.ts` keyword grants.

Missing (all required):
- Cast-from-graveyard-without-paying-mana pipeline: move card graveyard→stack, choose targets/modes, pay additional costs, X=0, timing waiver, counter handling.
- Graveyard card targeting across all players (and a cross-player graveyard browser for the human).
- Replacement-effect framework, specifically "if that spell would be put into a graveyard, exile it instead".
- Full card token copy (copiable characteristics + abilities), not the name-only `buildTokenCard` tokens.
- Encore keyword: graveyard activated ability, exile-as-cost, sorcery-only timing, "for each opponent", token creation, haste grant.
- "Enters tapped and attacking [a specific opponent]" placement plus the "if able" fallback.
- Delayed triggered ability keyed to "the beginning of the next end step".
- Trigger dispatch for the copies' ETB and APNAP ordering.
- Multi-opponent iteration helper.

## 5. Koth of the Hammer Emblem

- **Name / id:** Koth of the Hammer Emblem — `89afdaa4-3555-4adf-b3c4-63f905710c76` (TDDI #2, common)
- **Cost / type:** (no mana cost); Emblem — Koth
- **Oracle text:**
  > Mountains you control have "{T}: This land deals 1 damage to any target."

### What must be implemented

Object model:
- This is an **emblem**, not a card that is cast, not a permanent on the battlefield, and not a spell. Emblems exist in the command zone, are controlled by the player who got them, have no mana value, no color, no card types, and cannot be interacted with (cannot be destroyed, exiled, bounced, targeted, sacrificed, or countered). It is created by the resolution of Koth of the Hammer's ultimate; the catalog row is only the token/emblem printing.
- The deck layer must not allow it as a deck card. If it is in a game state, it must not be playable as a land or spell.
- The controller gets the ability only through the emblem being in their command zone.

Static ability — grant an activated ability:
- This is a continuous static ability that grants an activated ability to a filtered set: every land **with the Mountain subtype** controlled by the emblem's controller. The grant is dynamic: it applies to Mountains gained later and stops applying the moment a permanent stops being a Mountain or stops being controlled by that player.
- Mountains include any basic or nonbasic land with the Mountain subtype (e.g. a land typed "Island Mountain"), regardless of its other types.
- The granted ability is: cost `{T}`; effect "This land deals 1 damage to any target." The source of the damage is that land, and the controller of the ability is the emblem's controller.
  - "Any target" means any creature, player, planeswalker, or battle. Damage must be applied to the chosen kind of object with the correct rules (player life loss, creature damage/marked damage and lethal check, planeswalker loyalty loss, battle defense-counter loss, etc.).
  - This is **not a mana ability**; it uses the stack and can be responded to. It has no timing restriction beyond the `{T}` cost, so it is effectively instant-speed.
  - If the Mountain is also a creature and is summoning-sick, the `{T}` ability cannot be activated (CR 302.6) unless it has haste. If it is only a land, no summoning-sickness restriction.
  - If the land is destroyed in response to the ability, the ability still resolves and deals 1 damage (the source has left; damage still occurs). If the land is a creature with deathtouch at the time it deals damage, 1 damage is lethal — damage-source characteristics matter.
  - Tapping is a cost: an already-tapped Mountain cannot use it; a Mountain used to attack/block and tapped cannot use it; untapping enables it again.
- Multiple emblems: each grants the same ability; two grants do not let one permanent activate the same `{T}` ability twice (tapping is the limiter). The implementation should tolerate duplicate grants.

Choices and edge cases:
- Human: the emblem must be visible in the command zone; each controlled Mountain must expose the extra "{T}: deal 1 damage to any target" action in the card inspector, with any-target selection.
- Bot: must enumerate the granted abilities on its Mountains, pick a target, and tap. A bot with no Mountains simply has nothing to do.
- If the emblem's controller loses control of a Mountain, the ability disappears from that Mountain for them.
- If a Mountain is also an artifact/land with "can't be tapped" effects, the cost can't be paid.
- Damage to a player with protection/prevention applies normally.

### Shared primitives needed

Existing to reuse: `cardHasKeyword`/type-line helpers, mana/land permanent model, creature combat damage.

Missing:
- Emblem object and command-zone handling; non-castable, non-interactable objects in the state.
- A static ability-granting framework keyed on a controlled-permanent filter (and dynamic add/remove), surfaced to both the human inspector and the bot's action enumeration.
- Generic "granted activated ability" execution with a `{T}` cost and a damage effect.
- Any-target damage resolution across players, creatures, planeswalkers and battles (current damage is to an opponent's face only).
- Summoning-sickness gating generalized to arbitrary granted creature `{T}` abilities.

## 6. Jasconian Isle

- **Name / id:** Jasconian Isle — `5695b1a8-17bd-495d-8fbf-17948f55ea65` (CMB2 #117, rare; playtest card)
- **Cost / type:** (no mana cost); Land Creature — Island Fish; 3/4; blue
- **Oracle text:**
  > (Jasconian Isle isn't a spell, it's affected by summoning sickness, it's blue, and it has "{T}: Add {U}.")
  > Jasconian Isle enters tapped.
  > Jasconian Isle doesn't untap during your untap step.
  > At the beginning of your upkeep, you may pay {U}{U}. If you do, untap Jasconian Isle.

### What must be implemented

Object model and play:
- It is simultaneously a **land** and a **creature**. It is never cast and never goes on the stack: it is played as the turn's land drop (special action), once per turn.
- As a land it can be targeted by "destroy target land"; as a creature by "destroy target creature", damage, etc. If it dies, it goes to the graveyard as a card.
- Its mana value is 0 (no mana cost).
- It is **blue**. The catalog's `colors` field is empty, so the implementation must derive blue from the card's own characteristic (the reminder states it) or special-case the printing. Treating it as colorless is wrong for color-matters effects.

Land subtype and mana ability:
- The **Island** subtype grants the intrinsic `{T}: Add {U}` mana ability. This is not a printed ability requiring a card-specific module; any land with the Island subtype must have it. The reminder text restates it but does not create a second ability.
- The mana ability is a mana ability: does not use the stack.
- Because it is a creature, summoning sickness applies to its `{T}` mana ability: it cannot be tapped for mana on the turn it entered unless it has haste. This is a card that is a land drop and a creature, so the "played land" path and the creature sickness model must agree.

Entering and untapping:
- "Enters tapped" is a replacement effect on entering the battlefield from any zone; it enters tapped even if put onto the battlefield by an effect, not only when played as a land drop.
- "Doesn't untap during your untap step": a static restriction. It does not untap in its controller's untap step. Other effects can still untap it. If control changes, "your" refers to the current controller's untap step.

Upkeep trigger:
- "At the beginning of your upkeep": triggers on the controller's own upkeep only, not opponents'.
- It uses the stack. On resolution the controller may choose to pay `{U}{U}`. "You may ... If you do": optional payment; if declined, no untap.
- Paying is a mana payment, so mana abilities may be activated during the trigger's resolution to produce the two blue mana (including tapping this land itself for one `{U}` if it is untapped — a common line: tap for one blue, get the other from elsewhere, pay, untap). The implementation must permit activating mana abilities while paying this cost.
- The payment must be exactly two blue; generic/other colors do not satisfy it. If the controller cannot produce `{U}{U}`, the only legal choice is to decline.
- If it is already untapped, the trigger still goes on the stack and paying is legal but pointless.
- If the permanent has left the battlefield before the trigger resolves, the ability does nothing.

Choices and edge cases:
- Human: land drop; see it enter tapped; cast/attack only when not sick; tap for `{U}` when legal; upkeep prompt offering "pay {U}{U} to untap" with mana-ability activation; can be targeted/blocked as a creature.
- Bot: play it as a land; treat it as a creature for combat; wait for sickness before tapping; evaluate paying `{U}{U}` at upkeep and untapping; never untap it in the untap step.
- Two copies: two separate upkeep triggers and two separate untap restrictions.
- If it is animated/changed to lose the Island subtype? Not applicable here, but subtype-based mana must be live.
- If a "destroy all lands" or "destroy all creatures" effect resolves, it is affected (it is both types).

### Shared primitives needed

Existing to reuse: `entersTappedInfo` (generic "enters tapped" detection), land play path, creature/sickness helpers, mana pool.

Missing:
- First-class dual-type land-creature handling (played as a land, but subject to creature rules).
- Generic basic-land-subtype intrinsic mana abilities (`Island`/`Swamp`/etc.), rather than per-card modules.
- Characteristic-defining color override when the `colors` field is empty.
- Untap-step restriction ("doesn't untap during your untap step").
- Optional upkeep mana payment + untap, including allowing mana abilities during resolution.
- Generic summoning-sickness blocking of `{T}` mana abilities for non-card-specific sources.

## 7. Heavily Armored

- **Name / id:** Heavily Armored — `c71a8155-8f20-448b-acf2-a536c2554270` (FJMP #18, common)
- **Cost / type:** (no mana cost); Card
- **Oracle text:**
  > (Theme color: {W})

### What must be implemented

Classification:
- This is a Jumpstart front/theme card, not a Magic card with rules. The type line "Card" is not a spell type or a permanent type. The oracle line is theme metadata, not an ability, and must not be parsed as one.
- Required behavior is refusal, in exactly one shared place:
  - The deck builder/importer must reject it (or warn and exclude it) and must not count it toward a deck.
  - The game layer must not treat it as castable, playable as a land, a permanent, a spell, or a card with a mana value.
  - If it is already in a library (e.g. bad import), it must not be able to enter the battlefield, be cast, or generate effects; drawing/showing it is a data error, not a game rule.
- No abilities, triggers, static effects, or choices exist. The "Theme color: {W}" note has zero rules meaning and must not be turned into a color identity, a mana ability, or a deck constraint.
- There are five such front cards (one per color) in Jumpstart products; the same classification applies to all.

Choices and edge cases:
- Human: it must be visibly non-playable if shown.
- Bot: it must never appear in a bot deck or bot hand.
- It must not be included in deck-size legality, singleton checks, or color-identity checks.

### Shared primitives needed

Existing to reuse: deck/card models, format/legality surface in `deckAnalytics.ts`/bracket tooling.

Missing:
- A card-pool/playability classification (playable card vs token/emblem/theme/playtest/non-card) used by the deck builder, the game engine, and both seats.
- Handling of the `Card` non-type (explicitly not a spell or permanent).
- Deck construction that excludes non-playable printings.

## 8. Aggressive Crag

- **Name / id:** Aggressive Crag — `d24742bc-1214-4fd9-a61c-4283756df098` (CMB2 #112, rare; playtest card)
- **Cost / type:** (no mana cost); Land
- **Color identity:** R, W (the card itself is colorless)
- **Oracle text:**
  > At the beginning of your combat step, tap Aggressive Crag.
  > {T}: Add {R} or {W}.

### What must be implemented

Play and characteristics:
- A colorless land. Played as the land drop; never cast, never on the stack, mana value 0. It is a permanent and can be targeted by land destruction.
- It is not a creature, so no summoning sickness applies to its mana ability.

Beginning-of-combat trigger:
- "At the beginning of your combat step": triggers at the beginning of the **beginning of combat step** on its controller's turn only. It must not trigger on opponents' turns and must not trigger at "declare attackers" directly if the implementation models beginning of combat separately.
- The trigger is mandatory ("tap Aggressive Crag"), uses the stack, and players receive priority. Because it uses the stack, the controller can respond to it by activating the mana ability (floating mana) before the tap happens; that interaction must be possible.
- On resolution it taps; if already tapped, it does nothing.
- If it entered the battlefield after the beginning of combat step began, it does not trigger that turn.
- No other player can prevent the tap except by removing the land before resolution.

Mana ability:
- `{T}: Add {R} or {W}`: an activated **mana ability** (no stack) with a color choice made on activation; the controller picks red or white. It requires the land to be untapped. It can be activated at instant speed, including in response to spells/abilities and during the combat trigger.
- Because the combat trigger forces it to tap each combat, the controller normally has one window before the trigger resolves (or the previous main phase) to use it.

Choices and edge cases:
- Human: choose R or W each activation; see/understand the forced tap at combat; be able to respond to the trigger; the land auto-taps at combat with a log entry.
- Bot: choose R or W by what it can spend; plan around the forced combat tap; must not try to activate it after the combat trigger has tapped it.
- Multiple copies: each triggers separately at the beginning of combat.
- If the game skips or merges the beginning-of-combat step, the trigger must still fire exactly once per combat.
- The tap trigger fires even if the controller has no attackers and even if the land was just used.

### Shared primitives needed

Existing to reuse: `filtered-mana.ts` shape for a two-color activated mana ability, land play path, `entersTappedInfo`-style static parsing.

Missing:
- Generic beginning-of-combat trigger dispatch (only the Xenagos-specific helper exists).
- A forced-tap effect that can be scheduled/resolved on the stack.
- Generalized "choose a color on activation" mana ability (the per-card filtered-mana modules could be generalized or a shared chooser built).
- Beginning-of-combat step modeling if the current turn loop jumps from main to combat (needed for both trigger timing and priority).
- Bot mana planning that accounts for a land being forcibly tapped at combat.

## 9. Pest Rescuer

- **Name / id:** Pest Rescuer — `1f2a066a-7bcd-4e9d-8e52-0769cd6c8124` (SOC #42, rare)
- **Cost / type:** `{2}{G}`; Creature — Dryad Druid; 2/2
- **Oracle text:**
  > At the beginning of each upkeep, if you don't control a Pest creature token, create a 1/1 black and green Pest creature token with "When this token dies, you gain 1 life."
  > If you would gain life, you gain that much life plus 1 instead.

### What must be implemented

Characteristics:
- Green 2/2 Dryad Druid; normal creature for combat, targeting, and death.

Life-gain replacement:
- "If you would gain life, you gain that much life plus 1 instead." This is a **replacement effect** on every life-gain event affecting the controller. It replaces the amount gained with `amount + 1` (one addition, not one per point).
- It applies to all sources: spells, activated/triggered abilities, lifelink combat damage, the Pest token's death trigger, and any other life gain. It also applies when the amount is determined later.
- It does not apply to life loss, damage, or "life total becomes" effects.
- Multiple Pest Rescuers: each is a separate replacement effect. A single gain event is modified by each applicable one: gaining 1 with two Rescuers becomes 3 (1 + 1 + 1), not 2 and not 4. Replacement-effect ordering/application must be correct.
- It applies only while Pest Rescuer is on the battlefield under that player's control.

Upkeep trigger:
- "At the beginning of each upkeep": triggers at the beginning of **every** player's upkeep, including the controller's and each opponent's. It is controlled by Pest Rescuer's controller regardless of whose upkeep it is.
- The trigger uses the stack.
- **Intervening "if":** "if you don't control a Pest creature token" is checked both when the trigger would be put on the stack and again as it resolves.
  - If the controller already controls a Pest creature token at the moment the upkeep begins, no trigger is put on the stack.
  - If the condition is true when the trigger is put on the stack but false at resolution (e.g. another Pest appeared), the ability does not resolve.
  - If the condition is false when the trigger would be put on the stack, it never retries later in the same upkeep.
- The condition is specifically **a Pest creature token**: a token permanent that is a creature with the Pest subtype. A non-token Pest creature does not satisfy it. If the controller has no such token, the condition is true.
- If Pest Rescuer leaves the battlefield before the trigger resolves, the trigger still resolves (it does not depend on the source being present) and can still create the token. The token's own ability is independent.

Token creation:
- Create exactly one 1/1 black-and-green Pest creature token. The token's name is Pest; colors black and green; types Creature — Pest; power/toughness 1/1.
- The token has the triggered ability: "When this token dies, you gain 1 life."
  - Dies = put into its owner's graveyard from the battlefield. It triggers on destroy, sacrifice, lethal damage, and state-based death. It does **not** trigger if the token is exiled, bounced, or phases out (not a graveyard move).
  - The trigger is mandatory, controlled by the token's owner (the player who created it), and uses the stack. Gaining 1 life is then modified by any life-gain replacement, e.g. the same Pest Rescuer makes it 2.
  - If the token's controller changes before it dies, the current controller gains the life.
- The token must be a real token with characteristics and an ability, not a name-only placeholder; other effects may copy it, target it, or care about its colors/subtypes.

Choices and edge cases:
- Human: no choice in the upkeep trigger (automatic); sees the token and its ability; life-gain events show the modified amount.
- Bot: must correctly re-check the intervening if for each upkeep and not create a second token when two Rescuers trigger in the same upkeep; must resolve the death trigger and the +1.
- Two Rescuers, zero Pest tokens, at the same upkeep: both triggers go on the stack; the first to resolve creates a Pest; the second fails its intervening if at resolution and creates nothing. If the Pest dies before the second resolves, the second creates another.
- The token dies and the gain is `1 + 1` while Pest Rescuer is present; if Pest Rescuer has left, the gain is just 1.
- An effect that prevents life gain overrides the replacement; if such an effect exists, it must win appropriately.
- If Pest Rescuer dies, its +1 stops immediately but its upkeep trigger stops too; existing Pest tokens remain with their dies triggers.

### Shared primitives needed

Existing to reuse: ETB/upkeep trigger skeleton (`parsePhaseTriggers` recognizes "each upkeep" but has no token creation), token creation in `applyEffectsBatch`, life total in the table state.

Missing:
- Generic each-upkeep trigger dispatch with intervening-if re-check at trigger and resolution.
- Control query for "creature token with subtype X" (token + type + subtype).
- Data-driven token definitions that carry abilities and colors (current `buildTokenCard` only makes Treasure and a white Spirit Soldier).
- Dies trigger (`battlefield → graveyard`) support.
- A life-gain event pipeline and a replacement-effect framework ("would gain life → +1"), including multiple instances.
- Correct replacement-effect application/ordering.
- Shared token/trigger resolution used by both human and bot seats.

## 10. Hixus, Prison Warden

- **Name / id:** Hixus, Prison Warden — `d0c21a35-4b70-4de4-93ff-c0ccabdc39e0` (ORI #19, rare)
- **Cost / type:** `{3}{W}{W}`; Legendary Creature — Human Soldier; 4/4
- **Keywords:** Flash
- **Oracle text:**
  > Flash (You may cast this spell any time you could cast an instant.)
  > Whenever a creature deals combat damage to you, if Hixus entered this turn, exile that creature until Hixus leaves the battlefield. (That creature returns under its owner's control.)

### What must be implemented

Flash:
- Hixus may be cast any time its controller could cast an instant, including during an opponent's turn and in response to spells/abilities. `isInstantSpeed` already detects Flash; `canPlayCardNow` must grant the cast window and priority correctly. As a permanent spell, it still resolves and enters on the battlefield.

Trigger:
- "Whenever a creature deals combat damage to you": a triggered ability that fires once per creature that deals combat damage to Hixus's controller. "You" is Hixus's controller at the time of the damage; if control changed, the current controller is the one damaged.
- Only **combat damage** (from an attacking/blocking creature, including trample overflow, first/double strike steps) counts. Noncombat damage, fight, and damage to a planeswalker/battle the controller owns do not trigger.
- Any creature can be the source: an opponent's attacker, a creature controlled by another player in multiplayer, or even a creature the controller controls if it somehow deals combat damage to them. Each creature that deals combat damage to the controller triggers separately, including multiple creatures in one combat and damage split across first-strike and regular combat damage steps.
- The trigger does not target; it refers to the specific creature object from the damage event.
- **Intervening "if":** "if Hixus entered this turn" is checked when the trigger would be put on the stack and again at resolution. "Entered this turn" is per permanent instance, not per name: if Hixus left and a new Hixus entered, the new object's entry turn is used; if Hixus left the battlefield before resolution, the condition is false (the permanent is no longer there) and the ability does not resolve.
- The trigger uses the stack and players can respond.

Exile-until-leaves (linked ability):
- Resolution: if the damaging creature is still on the battlefield, exile it and link that exiled card to **this specific Hixus permanent instance**.
- If the creature has left the battlefield before resolution (e.g. died or was bounced), the effect does nothing; there is nothing to exile. This is not a targeted ability, so no "fizzle for illegal target" logic; the object is just gone.
- If Hixus leaves the battlefield before the exile resolves, the creature is still exiled, but the linked "until Hixus leaves" source is already gone; the exiled card stays exiled permanently (CR 610.3). The link must be keyed to the instance, so a later Hixus entering does not return it.
- When that linked Hixus instance leaves the battlefield (dies, is exiled, is bounced, is shuffled, changes zones), all cards linked to it return to the battlefield **under their owners' control**, simultaneously, as new objects: they enter untapped (unless an effect says otherwise), with no counters from before, and are subject to normal entry/ETB triggers and summoning sickness. They are not cast.
- If the exiled card is a **token**, it ceases to exist in exile and nothing returns.
- If the exiled card is a **commander**, its owner may choose to move it to the command zone instead of leaving it exiled; if they do, the linked return does not apply. The player must be given that choice.
- If the exiled card is a double-faced/transformed card, handle the card's faces correctly on return.
- Multiple exiles: each creature is individually linked; all return when that Hixus leaves. If Hixus leaves and returns as a new object, previous exiles do not return to the new one.
- If control of Hixus changes, the return still triggers when the same permanent instance leaves the battlefield, and the cards return under their owners' (not controller's) control.

Choices and edge cases:
- Human: cast at instant timing; the trigger auto-exiles the creature with visible linkage; when Hixus leaves, the return is automatic; commander owner gets the command-zone choice.
- Bot: cast with Flash when appropriate; resolve the trigger and the linked exile; return cards on Hixus leaving.
- Combat damage from a creature that then dies before the trigger resolves → no exile.
- Two creatures deal combat damage simultaneously → two triggers, two linked exiles.
- A creature with trample assigns damage to a blocker and the controller; the controller-damage triggers.
- Damage to a planeswalker the player controls does not trigger.
- Damage that is prevented/replaced to 0 means the creature did not deal combat damage to the player; no trigger.
- Infect damage to the player adds poison but is still combat damage to the player and triggers.
- If Hixus is destroyed in response to its own trigger, the creature is exiled permanently (source left before exile resolution).
- If Hixus is blinked, the old instance's exiles remain exiled; the new instance has no links.

### Shared primitives needed

Existing to reuse: `isInstantSpeed`/`cardHasKeyword` for Flash, `canPlayCardNow`, creature combat, exile zone, `entersTappedInfo`.

Missing:
- A combat-damage event bus that reports each damaging creature and the damaged player, feeding generic triggers (the only combat events today are the bot's narrow `damage_you`/`remove_your_permanent`).
- "Entered this turn" tracking exposed on every battlefield permanent (only ad-hoc `enteredTurn`/`summoningSick` fields exist).
- Generic triggered-ability dispatch with intervening-if checks at trigger and resolution.
- Linked exile ("exile until this specific permanent leaves") keyed to a permanent instance.
- Return-to-battlefield-under-owner's-control as a new object, with ETB triggers and summoning sickness.
- Token-in-exile cessation and commander-to-command-zone choice on exile.
- Simultaneous linked-return resolution.

## Cross-card summary: primitives that do not exist yet

The following are absent from the current shared layer and are required by at least one
card in this slice. Several are required by multiple cards, so they should be built
once, in a shared resolver used by both the human and bot seats — never as per-card
workarounds.

1. **Generic triggered-ability engine**: registration, event dispatch, optional ("you may") prompts, APNAP/trigger ordering, intervening-if re-check at trigger and resolution. (Screaming Seahawk, Impulsivity, Pest Rescuer, Hixus; also Aggressive Crag, Koth.)
2. **Replacement-effect framework**: "would be put into a graveyard → exile instead" and "would gain life → +1", including multiple instances and application order. (Impulsivity, Pest Rescuer.)
3. **Cast-from-graveyard-without-paying-mana pipeline**: graveyard→stack, target/mode selection, additional costs, X=0, timing waiver, countered handling. (Impulsivity.)
4. **Full card token copy**: copiable characteristics plus abilities, not name-only. (Impulsivity.)
5. **Data-driven token definitions with abilities/colors/subtypes** (Pest with a dies trigger; Encore copies). (Pest Rescuer, Impulsivity.)
6. **Dies trigger** (`battlefield → graveyard`) support. (Pest Rescuer, Impulsivity copies.)
7. **Delayed triggered abilities** ("at the beginning of the next end step"). (Impulsivity.)
8. **Encore-style graveyard activated ability**: exile-as-cost, sorcery-only timing, for-each-opponent. (Impulsivity.)
9. **"Enters tapped and attacking [a specific opponent]"** token placement, with "if able" fallback and haste grant. (Impulsivity.)
10. **"Entered this turn" tracking on all permanents** (per instance). (Hixus, and needed by any ETB-turn condition.)
11. **Linked exile ("exile until this specific permanent leaves")** keyed to a permanent instance, with simultaneous return as new objects under owners' control. (Hixus.)
12. **Token-in-exile cessation and commander command-zone choice** on exile. (Hixus.)
13. **Combat-damage event bus** reporting each source creature and damaged player. (Hixus.)
14. **Player / graveyard / any-zone target selection for non-permanent effects** (discard, graveyard spells). (Stop That, Impulsivity.)
15. **Discard-from-hand resolver** with the affected player as chooser, usable by both seats. (Stop That.)
16. **Named-card library search** (generic search predicate, alternate printings), plus reveal and shuffle as first-class steps. (Screaming Seahawk.)
17. **"Look at top N" private partition** (one to hand, rest to graveyard) and a matching human chooser. (Strategic Planning.)
18. **Visibility-aware logging / private information handling** (look, reveal, hand selection). (Strategic Planning, Screaming Seahawk.)
19. **Emblem object/zone model**: non-castable, non-interactable, in the command zone. (Koth Emblem.)
20. **Static ability-granting to a filtered set of permanents**, dynamic and surfaced to human inspection and bot action enumeration. (Koth Emblem.)
21. **Granted activated ability execution with `{T}` cost** and generic any-target damage. (Koth Emblem.)
22. **Any-target damage resolution** across players, creatures, planeswalkers and battles (current damage is opponent-face only). (Koth Emblem.)
23. **Land-creature dual-type handling** (played as a land, subject to creature rules). (Jasconian Isle.)
24. **Generic basic-land-subtype intrinsic mana abilities** (Island/Swamp/…), not per-card modules. (Jasconian Isle.)
25. **Characteristic-defining color override** when the catalog `colors` field is empty. (Jasconian Isle.)
26. **Untap-step restrictions** ("doesn't untap during your untap step"). (Jasconian Isle.)
27. **Optional upkeep mana payment + untap**, allowing mana abilities during resolution. (Jasconian Isle.)
28. **Beginning-of-combat trigger dispatch** and a real beginning-of-combat step with priority. (Aggressive Crag; Xenagos only has a card-specific helper.)
29. **Forced-tap effect that resolves on the stack.** (Aggressive Crag.)
30. **Card-pool/playability classification** distinguishing playable cards from tokens, emblems, theme/front cards, playtest cards and un-set cards, enforced by the deck builder and both seats. (Koth Emblem, Heavily Armored, Stop That, Jasconian Isle, Aggressive Crag.)
31. **Un-mechanic / manual special-action hook** (Gotcha), or an explicit declaration that it is unsupported. (Stop That.)
32. **Control-count query for "creature token with subtype X"** plus a life-gain event pipeline. (Pest Rescuer.)
33. **Multi-opponent iteration** helper ("for each opponent"). (Impulsivity.)
34. **Generic color-choice mana ability** (generalize `filtered-mana.ts`/`chosen-mana.ts`) usable by Aggressive Crag and similar. (Aggressive Crag.)

## Notes on parser hazards found while auditing

These are worth flagging because the existing regex parsers would silently produce
wrong behavior if these cards ever reached the generic paths:

- `parseCardEffects` would match "create a 1/1 ... Pest creature token" in Pest Rescuer as an **unconditional** token creation, ignoring the each-upkeep trigger and the intervening if.
- `parseCardEffects` would match "you gain 1 life" inside the Pest token's quoted ability as if Pest Rescuer itself gained life.
- `parsePhaseTriggers` would recognize "At the beginning of each upkeep" but has no branch for conditional token creation; nothing is emitted, which is safer but still incomplete.
- `entersTappedInfo` would correctly flag Jasconian Isle as entering tapped, but the existing land play path assumes a non-creature land (no creature sickness on the mana ability).
- `getTargetingSpec` would return null for Stop That (not a permanent-targeting instant pattern) and for Impulsivity's ETB (not an instant/sorcery itself), so neither target selection is covered today.
- The token builder accepts only Treasure and a white Spirit Soldier; any "Pest"/"copy" token would lose its colors, types and abilities.

Ledger status was not changed by this audit; the rows remain as they were in
`coverage.csv`.
