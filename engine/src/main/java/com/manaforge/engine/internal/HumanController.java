package com.manaforge.engine.internal;

import com.google.common.collect.ListMultimap;
import com.manaforge.engine.api.EngineTypes.AmountBounds;
import com.manaforge.engine.api.EngineTypes.Selection;
import com.manaforge.engine.internal.MatchRuntime.Offer;
import forge.StaticData;
import forge.ai.AiBlockController;
import forge.ai.ComputerUtil;
import forge.ai.ComputerUtilAbility;
import forge.ai.ComputerUtilCombat;
import forge.ai.ComputerUtilCost;
import forge.ai.ComputerUtilMana;
import forge.ai.LobbyPlayerAi;
import forge.ai.PlayerControllerAi;
import forge.card.ColorSet;
import forge.card.ICardFace;
import forge.card.MagicColor;
import forge.card.mana.ManaAtom;
import forge.card.mana.ManaCost;
import forge.card.mana.ManaCostShard;
import forge.game.Game;
import forge.game.GameActionUtil;
import forge.game.GameEntity;
import forge.game.GameObject;
import forge.game.ability.ApiType;
import forge.game.ability.AbilityUtils;
import forge.game.ability.effects.RollDiceEffect;
import forge.game.card.Card;
import forge.game.card.CardCollection;
import forge.game.card.CardCollectionView;
import forge.game.card.CounterType;
import forge.game.card.CardCopyService;
import forge.game.combat.Combat;
import forge.game.combat.CombatUtil;
import forge.game.cost.Cost;
import forge.game.cost.CostDecisionMakerBase;
import forge.game.cost.CostDiscard;
import forge.game.cost.CostSacrifice;
import forge.game.cost.CostPart;
import forge.game.cost.CostPartMana;
import forge.game.cost.CostPartWithList;
import forge.game.cost.CostPayLife;
import forge.game.keyword.Keyword;
import forge.game.event.EventValueChangeType;
import forge.game.event.GameEventZone;
import forge.game.mana.ManaConversionMatrix;
import forge.game.mana.ManaCostBeingPaid;
import forge.game.mana.ManaRefundService;
import forge.game.phase.PhaseType;
import forge.game.player.DelayedReveal;
import forge.game.player.PlaySpellAbility;
import forge.game.player.PlayerActionConfirmMode;
import forge.game.keyword.KeywordInterface;
import forge.game.player.Player;
import forge.game.replacement.ReplacementEffect;
import forge.game.spellability.AbilitySub;
import forge.game.spellability.OptionalCost;
import forge.game.spellability.OptionalCostValue;
import forge.game.spellability.SpellAbility;
import forge.game.spellability.TargetChoices;
import forge.game.staticability.StaticAbility;
import forge.game.trigger.WrappedAbility;
import forge.game.zone.ZoneType;
import forge.util.ITriggerEvent;
import forge.util.collect.FCollectionView;
import org.apache.commons.lang3.tuple.ImmutablePair;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.TreeMap;
import java.util.function.Predicate;

/**
 * The human seat's controller. Each decision that the browser can answer becomes a prompt on the match; the match
 * thread waits for the answer. A person's plays go through Forge's own human flow (PlaySpellAbility), so targets, modes,
 * X, optional costs, the cards paid as costs and the abilities of triggers are all this person's choices. What stays
 * automatic is only what has no choice in it (a lone legal card, the order of mana payment) and a few rare effects listed
 * in docs/API.md. The bot never comes here; it uses PlayerControllerAi as it is.
 */
final class HumanController extends PlayerControllerAi {

    /** Payload of the "pass turn" option. It is not a spell ability. */
    private static final Object PASS_TURN = new Object();
    /** Payload of the option that ends a declaration (attackers, blockers). */
    private static final Object DONE = new Object();
    /** Payload of the option that attacks as the rules require. */
    private static final Object AS_REQUIRED = new Object();

    /** A step the person can stop at: the seven the table's phase bar draws. */
    private enum Stop {
        BEGIN("Beginning"), MAIN1("Main 1"), ATTACKERS("Attackers"), BLOCKERS("Blockers"), DAMAGE("Combat Damage"),
        MAIN2("Main 2"), END("End Step");

        private final String label;

        Stop(String label) {
            this.label = label;
        }

        /** The stop that covers this step, or null when none does. */
        static Stop of(PhaseType phase) {
            return switch (phase) {
                case UNTAP, UPKEEP, DRAW -> BEGIN;
                case MAIN1 -> MAIN1;
                case COMBAT_BEGIN, COMBAT_DECLARE_ATTACKERS -> ATTACKERS;
                case COMBAT_DECLARE_BLOCKERS -> BLOCKERS;
                case COMBAT_FIRST_STRIKE_DAMAGE, COMBAT_DAMAGE, COMBAT_END -> DAMAGE;
                case MAIN2 -> MAIN2;
                case END_OF_TURN, CLEANUP -> END;
                default -> null;
            };
        }
    }

    /** Payload of the option that hands this seat to Forge's AI until its next turn. */
    private static final Object AUTOPILOT = new Object();

    /** Payload of the option that lets Forge's blocking AI declare this seat's blocks. */
    private static final Object AUTO_BLOCK = new Object();

    private record Remove(Card card) {
    }

    /** Payload of an option that declares several identical creatures at once: a pile of tokens, say. */
    private record Pile(List<Card> cards) {
    }

    private final MatchRuntime match;
    private final int seat;
    /**
     * The turn on which "pass turn" was chosen, or -1. Until this seat's next main phase, priority passes without
     * asking, except while a spell waits on the stack: then the seat is asked, so it can respond.
     */
    private int passingFrom = -1;
    /** Full control: the seat is asked at every step it holds priority, not only where it has a play. Toggled by the person. */
    private boolean fullControl;
    /** The steps the person stops at. The seat is asked at each of them, even with nothing to play or while passing turn. */
    private final EnumSet<Stop> stops = EnumSet.noneOf(Stop.class);
    /** Trigger answers the person gave "every time" or "never", by card name, so the same trigger is not asked again. */
    private final Map<String, Boolean> alwaysAnswers = new HashMap<>();
    /**
     * Nonzero while Forge is paying a cost this seat actually chose to pay, rather than only pricing a play for the
     * priority menu. Delve and convoke read the graveyard and the board, so they must not prompt while pricing.
     */
    private int costPayments;
    /**
     * Nonzero while this seat's own play is being resolved (a cast, a trigger, an effect's cast). Assist asks the
     * caster to name a helper while the cost is paid; Forge also prices plays for the priority menu, so the question
     * must not be asked unless a play is really being made.
     */
    private int casting;
    /** The turn at which control returns to the person after "Let the bot play this turn", or -1 when the bot is not playing. */
    private int autopilotUntil = -1;

    HumanController(Game game, Player player, LobbyPlayerAi lobby, MatchRuntime match, int seat) {
        super(game, player, lobby);
        this.match = match;
        this.seat = seat;
    }

    /** A person's lobby seat. Its ingame player gets a HumanController bound to the match and the seat. */
    static final class Seat extends LobbyPlayerAi {

        private final MatchRuntime match;
        private final int seat;

        Seat(String name, MatchRuntime match, int seat) {
            super(name, null);
            this.match = match;
            this.seat = seat;
        }

        @Override
        public Player createIngamePlayer(Game game, int id) {
            Player human = new Player(getName(), game, id);
            human.setFirstController(new HumanController(game, human, this, match, seat));
            return human;
        }
    }

    /** Only the match's own live game asks the browser. Forge's simulated copies and the fixture path do not. */
    private boolean live() {
        return (!match.fixture() || match.fixtureAsksPerson()) && player.getGame() == match.game();
    }

    private boolean interactive() {
        return live() && !autopilot();
    }

    /**
     * Whether the bot is playing this seat: after the person chose "Let the bot play this turn", Forge's own AI makes every
     * decision until the seat's next turn begins. The state is the turn counter, which the journal already replays, so a
     * restart reaches the same place without recording anything but the choice.
     */
    private boolean autopilot() {
        if (autopilotUntil < 0) {
            return false;
        }
        if (player.getGame().getPhaseHandler().getTurn() >= autopilotUntil) {
            autopilotUntil = -1;
            return false;
        }
        return true;
    }

    private int pick(String kind, String title, List<Offer> offers) {
        return match.ask(seat, kind, title, offers);
    }

    /** One step of a pick of several: the seat's view also says how far the pick has come. */
    private int pick(String kind, String title, List<Offer> offers, Selection selection) {
        return match.ask(seat, kind, title, offers, selection);
    }

    /** A prompt about one card (the spell or ability choosing a target), so the seat sees which card is asking. */
    private int pickFor(Card source, String kind, String title, List<Offer> offers) {
        return match.askAbout(seat, source, kind, title, offers);
    }

    private int pickFor(Card source, String kind, String title, List<Offer> offers, Selection selection) {
        return match.askAbout(seat, source, kind, title, offers, selection);
    }

    /** An amount prompt about one card: the offers stay one per amount, and the table may let the seat type one. */
    private int pickAmountFor(Card source, String title, List<Offer> offers, AmountBounds amountBounds) {
        return match.askAmount(seat, source, "other", title, offers, amountBounds);
    }

    /** Declaring attackers is a choice only when some creature could attack. */
    private static boolean hasAttackChoice(Player attacker, Combat combat) {
        for (Card creature : attacker.getCreaturesInPlay()) {
            if (!CombatUtil.canAttack(creature)) {
                continue;
            }
            for (GameEntity defender : combat.getDefenders()) {
                if (CombatUtil.canAttack(creature, defender)) {
                    return true;
                }
            }
        }
        return false;
    }

    /** Declaring blockers is a choice only when something attacks and the defender has an untapped creature. */
    private static boolean hasBlockChoice(Combat combat, Player defender) {
        if (combat.getAttackers().isEmpty()) {
            return false;
        }
        for (Card blocker : defender.getCreaturesInPlay()) {
            if (!blocker.isTapped()) {
                return true;
            }
        }
        return false;
    }

    private Integer cardId(GameObject object) {
        return object instanceof Card card && ViewProjector.visibleTo(card, player) ? card.getId() : null;
    }

    @Override
    public List<SpellAbility> chooseSpellAbilityToPlay() {
        if (autopilot()) {
            return super.chooseSpellAbilityToPlay();
        }
        return match.fixture() ? fixturePriority() : deckPriority();
    }

    /** Whether "pass turn" is still in force: the seat is not asked, and nothing waits on the stack. */
    private boolean skipsPriority(Game game) {
        if (passingFrom < 0) {
            return false;
        }
        var phases = game.getPhaseHandler();
        if (phases.getTurn() > passingFrom && phases.getPlayerTurn() == player && phases.getPhase() == PhaseType.MAIN1) {
            passingFrom = -1;
            return false;
        }
        return game.getStack().isEmpty();
    }

    /**
     * Whether a seat that could play something stops at this step while the stack is empty: its own main phases, the
     * declare-blockers step of a combat it fights in, and every other seat's end step. Anywhere else priority passes by
     * itself, so a seat holding an instant is not asked at each upkeep, draw and combat step.
     */
    private boolean stopsHere(Game game) {
        if (fullControl) {
            return true;
        }
        var phases = game.getPhaseHandler();
        PhaseType phase = phases.getPhase();
        if (phase == null) {
            return true;
        }
        boolean myTurn = phases.getPlayerTurn() == player;
        if (phase == PhaseType.COMBAT_DECLARE_BLOCKERS) {
            Combat combat = game.getCombat();
            return combat != null && (myTurn ? !combat.getAttackers().isEmpty() : !combat.getAttackersOf(player).isEmpty());
        }
        return myTurn ? phase.isMain() : phase == PhaseType.END_OF_TURN;
    }

    /**
     * The player whose upkeep it is, when their library is empty and nothing waits on the stack: unless something changes,
     * they lose when they draw (CR 704.5b). The last moment to act before that draw, as for Elixir of Immortality or
     * Laboratory Maniac.
     */
    private static Player deckingOut(Game game) {
        var phases = game.getPhaseHandler();
        if (phases.getPhase() != PhaseType.UPKEEP || !game.getStack().isEmpty()) {
            return null;
        }
        Player active = phases.getPlayerTurn();
        return active != null && !active.hasLost() && active.getCardsIn(ZoneType.Library).isEmpty() ? active : null;
    }

    /** Whether the person set a stop on the step the game is at now. */
    private boolean stopHere(Game game) {
        PhaseType phase = game.getPhaseHandler().getPhase();
        Stop stop = phase == null ? null : Stop.of(phase);
        return stop != null && stops.contains(stop);
    }

    /** The name of the object on top of the stack, as this seat may name it. */
    private String topOfStack(Game game) {
        var top = game.getStack().peekAbility();
        Card host = top == null ? null : top.getHostCard();
        return host == null ? "the top of the stack" : ViewProjector.nameFor(host, player);
    }

    private List<SpellAbility> deckPriority() {
        var game = player.getGame();
        boolean atStop = stopHere(game);
        boolean skipping = skipsPriority(game) && !atStop;
        Player decking = deckingOut(game);
        if (skipping && decking == null) {
            return null;
        }
        // Something waits on the stack: every seat is asked before it resolves, even with no answer to give, so each
        // person sees it and may respond. Forge resolves the top once every seat passes in turn.
        boolean stackWaits = !game.getStack().isEmpty();
        var offers = new ArrayList<Offer>();
        offers.add(stackWaits ? new Offer("pass", "Resolve", null, null) : new Offer("pass", "Pass priority", null, null));
        for (Card card : ComputerUtilAbility.getAvailableCards(game, player)) {
            if (!ViewProjector.visibleTo(card, player)) {
                continue;
            }
            for (var spell : card.getAllPossibleAbilities(player, true)) {
                // canPlay also enforces split second, so no response is offered while such a spell waits on the stack.
                // An ordinary mana ability is only reachable from a mana prompt; "activate only as an instant" mana
                // abilities (Lion's Eye Diamond) are played from priority, as Forge's own controller offers them.
                if ((spell.isManaAbility() && !spell.getRestrictions().isInstantSpeed()) || !spell.canPlay(true)
                        || (!spell.isLandAbility() && !ComputerUtilCost.canPayCost(spell, player, false))) {
                    continue;
                }
                if (!restrictionsAllow(card, spell)) {
                    continue;
                }
                if (spell.usesTargeting() && spell.getMinTargets() > 0 && targets(spell).isEmpty()) {
                    continue;
                }
                offers.add(new Offer(priorityKind(spell), priorityLabel(card, spell, player), cardId(card), spell, card));
            }
        }
        // Mana abilities a seat may use from priority: any permanent it controls, tapped or sacrificed as its cost says.
        // A sacrifice or discard is never a click, so those costs are left to the mana prompt, which asks the person.
        var manaOffers = new ArrayList<Offer>();
        for (Card source : player.getCardsIn(ZoneType.Battlefield)) {
            for (SpellAbility mana : source.getManaAbilities()) {
                mana.setActivatingPlayer(player);
                var cost = mana.getPayCosts();
                boolean clickable = cost != null && !cost.hasSpecificCostType(CostSacrifice.class)
                        && !cost.hasSpecificCostType(CostDiscard.class);
                if (clickable && !mana.getRestrictions().isInstantSpeed() && mana.canPlay(true)
                        && ComputerUtilCost.canPayCost(mana, player, false)) {
                    manaOffers.add(new Offer("tap_mana", "Tap " + source.getName() + " · " + mana.getDescription(),
                            cardId(source), mana));
                }
            }
        }
        boolean myMain = game.getPhaseHandler().getPlayerTurn() == player && game.getStack().isEmpty()
                && game.getPhaseHandler().getPhase() != null && game.getPhaseHandler().getPhase().isMain();
        boolean hasPlay = offers.size() > 1 || (myMain && !manaOffers.isEmpty());
        // A player about to draw from an empty library: a seat that can still act is asked, even while passing the turn.
        boolean deckOutStop = decking != null && offers.size() > 1;
        if (skipping && !deckOutStop) {
            return null;
        }
        if (!stackWaits && !fullControl && !atStop && !deckOutStop && (!hasPlay || !stopsHere(game))) {
            // Nothing to play here, or a step the seat does not stop at: it moves on without asking the person.
            return null;
        }
        // Mana abilities go after the plays, so the plays keep their journaled positions.
        offers.addAll(manaOffers);
        if (!stackWaits) {
            offers.add(new Offer("pass_turn", "Pass turn", null, PASS_TURN));
        }
        offers.add(new Offer("full_control", fullControl ? "Full control: on" : "Full control: off", null, FULL_CONTROL));
        if (!stackWaits) {
            for (Stop stop : Stop.values()) {
                offers.add(new Offer("set_stop", "Stop at " + stop.label + ": " + (stops.contains(stop) ? "on" : "off"),
                        null, stop));
            }
        }
        // Appended after every other answer, so the plays and stops keep their journaled positions. Only a solo playtest
        // (every other seat a bot) offers it, and only on the seat's own turn.
        if (!stackWaits && match.othersAreBots(seat) && game.getPhaseHandler().getPlayerTurn() == player) {
            offers.add(new Offer("autopilot", "Let the bot play this turn", null, AUTOPILOT));
        }
        String title = stackWaits ? topOfStack(game) + " is on the stack"
                : decking == player ? "Your library is empty: you lose when you draw"
                : decking != null ? decking.getName() + "'s library is empty: they lose when they draw"
                : "You have priority";
        int choice = pick("priority", title, offers);
        Object payload = offers.get(choice).payload();
        if (payload == FULL_CONTROL) {
            // Not an answer to the game: the seat is asked again with the new setting, as the journal records the choice.
            fullControl = !fullControl;
            return deckPriority();
        }
        if (payload instanceof Stop stop) {
            // Also not an answer to the game: the seat is asked again, with the stop taken off or put on.
            if (!stops.remove(stop)) {
                stops.add(stop);
            }
            return deckPriority();
        }
        if (payload == AUTOPILOT) {
            // The AI plays through the opponents' turns too, until the turn that is this seat's again.
            autopilotUntil = game.getPhaseHandler().getTurn() + match.seatCount();
            return super.chooseSpellAbilityToPlay();
        }
        if (payload == PASS_TURN) {
            passingFrom = game.getPhaseHandler().getTurn();
            return null;
        }
        if (payload == null) {
            return null;
        }
        return List.of((SpellAbility) payload);
    }

    /**
     * Whether the rules allow this spell or ability now. An activated ability that a static forbids (Pithing Needle's
     * {@code CantBeActivated}) is not offered. Forge keeps some "can't cast" statics (Experimental Frenzy's hand ban)
     * outside canPlay, so a spell is checked on a look-ahead copy with the zone it would be cast from, as Forge's AI does.
     */
    private boolean restrictionsAllow(Card card, SpellAbility spell) {
        if (!spell.isSpell()) {
            return spell.checkRestrictions(player);
        }
        Card lookahead = CardCopyService.getLKICopy(card);
        lookahead.setLastKnownZone(player.getGame().getStackZone());
        lookahead.setCastFrom(card.getZone());
        return spell.checkRestrictions(lookahead, player);
    }

    /** The fixture path offers only spells from hand, with the targets already chosen in each option. */
    private List<SpellAbility> fixturePriority() {
        var game = player.getGame();
        var offers = new ArrayList<Offer>();
        offers.add(new Offer("pass", "Pass priority", null, null));
        for (Card card : player.getCardsIn(ZoneType.Hand)) {
            for (SpellAbility original : card.getSpellAbilities()) {
                if (!original.isSpell()) {
                    continue;
                }
                SpellAbility spell = original.copy(player);
                spell.resetTargets();
                if (!spell.canPlay() || !ComputerUtilCost.canPayCost(spell, player, false)) {
                    continue;
                }
                if (!spell.usesTargeting()) {
                    offers.add(new Offer("cast", "Cast " + card.getName(), cardId(card), spell));
                } else {
                    for (Player target : game.getPlayers()) {
                        addTarget(offers, spell, target);
                    }
                    for (Card target : game.getCardsIn(ZoneType.Battlefield)) {
                        addTarget(offers, spell, target);
                    }
                }
            }
        }
        int choice = pick("priority", "You have priority", offers);
        Object payload = offers.get(choice).payload();
        return payload == null ? null : List.of((SpellAbility) payload);
    }

    private void addTarget(List<Offer> offers, SpellAbility spell, GameEntity target) {
        if (!spell.canTarget(target)) {
            return;
        }
        SpellAbility targeted = spell.copy(spell.getActivatingPlayer());
        targeted.resetTargets();
        targeted.getTargets().add(target);
        if (targeted.isTargetNumberValid()) {
            divideIfChosen(targeted, true);
            Card host = targeted.getHostCard();
            String label = "Cast " + host.getName() + " → " + publicLabel(target);
            offers.add(new Offer("cast", label, cardId(host), targeted));
        }
    }

    @Override
    public boolean playChosenSpellAbility(SpellAbility spell) {
        if (match.fixture()) {
            if (!ComputerUtil.handlePlayingSpellAbility(player, spell, null)) {
                throw new IllegalStateException("Forge declined an offered play");
            }
            return true;
        }
        if (autopilot()) {
            // The bot chose this play, so the bot plays it. Forge's human flow asks this controller to announce X, which the
            // AI leaves to its effect logic and answers with null: the play would fail, and Forge would ask the bot again,
            // up to 999 times at every priority (Whir of Invention).
            return super.playChosenSpellAbility(spell);
        }
        // Forge's human flow: alternative and optional costs, modes, X, targets, the cards paid as costs, then mana. Each of
        // them comes back to this controller, which asks the person.
        casting++;
        try {
            return PlaySpellAbility.playSpellAbility(this, player, spell);
        } finally {
            casting--;
        }
    }

    private List<GameObject> targets(SpellAbility spell) {
        var candidates = new ArrayList<GameObject>();
        for (GameObject candidate : spell.getTargetRestrictions().getAllCandidates(spell)) {
            // A spell on the stack is targeted as its SpellAbility, which the loop below adds. Offering its host card as
            // well gives the seat a second "Searing Spear #60" choice that effects such as ChangeTargets do not see as
            // a spell, so the spell resolves with its old target.
            if (candidate instanceof Card card && card.isInZone(ZoneType.Stack)) {
                continue;
            }
            candidates.add(candidate);
        }
        for (var entry : player.getGame().getStack()) {
            var target = entry.getSpellAbility();
            if (target != spell && target.getHostCard() != spell.getHostCard() && spell.canTarget(target)) {
                candidates.add(target);
            }
        }
        return candidates;
    }

    private boolean chooseBrowserTargets(SpellAbility spell) {
        if (spell.getTargetRestrictions().isRandomTarget()) {
            return divideIfChosen(spell, super.chooseTargetsFor(spell));
        }
        spell.resetTargets();
        while (spell.getTargets().size() < spell.getMaxTargets()) {
            var options = targets(spell).stream().filter(target -> !spell.getTargets().contains(target)).toList();
            if (options.isEmpty()) {
                break;
            }
            boolean done = spell.getTargets().size() >= spell.getMinTargets();
            var offers = new ArrayList<Offer>();
            if (done) {
                offers.add(new Offer("confirm", "Confirm targets", null, null));
            }
            for (GameObject target : options) {
                offers.add(target instanceof Card card && ViewProjector.visibleTo(card, player)
                        ? new Offer("target", targetLabel(card), cardId(card), target, card)
                        : new Offer("target", targetLabel(target), cardId(target), target));
            }
            offers.add(new Offer("decline", "Cancel", null, CANCEL));
            int choice = pickFor(spell.getHostCard(), "target", "Choose target for " + spell.getHostCard().getName(), offers,
                    selection(spell.getTargets().size(), spell.getMinTargets(), spell.getMaxTargets(), options.size()));
            if (offers.get(choice).payload() == CANCEL) {
                // The spell is not cast: Forge returns its card to where it was, and no mana was paid yet.
                return false;
            }
            if (done && choice == 0) {
                break;
            }
            spell.getTargets().add((GameObject) offers.get(choice).payload());
        }
        return divideIfChosen(spell, spell.getTargets().size() >= spell.getMinTargets());
    }

    /**
     * Forge resolves divided damage (Fire, Shatterskull Smashing) from a share recorded for each target. The browser has
     * no split prompt yet, so the amount is shared out evenly and the remainder goes to the first target. Without these
     * shares, damage resolution unboxes a null and stops the match.
     */
    private static boolean divideIfChosen(SpellAbility spell, boolean chosen) {
        if (!chosen || !spell.isDividedAsYouChoose() || spell.getTargets().isEmpty()) {
            return chosen;
        }
        int total = spell.getDividedValue() != null
                ? spell.getDividedValue()
                : AbilityUtils.calculateAmount(spell.getHostCard(), spell.getParam("DividedAsYouChoose"), spell);
        int targets = spell.getTargets().size();
        for (int i = 0; i < targets; i++) {
            int share = total / targets + (i == 0 ? total % targets : 0);
            spell.addDividedAllocation(spell.getTargets().get(i), share);
        }
        return true;
    }

    private String targetLabel(GameObject target) {
        if (target instanceof SpellAbility spell) {
            return "On the stack: " + ViewProjector.publicName(spell.getHostCard());
        }
        if (target instanceof Card card) {
            return ViewProjector.visibleTo(card, player)
                    ? ViewProjector.nameFor(card, player) + " #" + card.getId()
                    : "Hidden card #" + card.getId();
        }
        return ((GameEntity) target).getName();
    }

    /** A target as the seat may name it in an option that is not a prompt: hidden cards get no name. */
    private static String publicLabel(GameObject target) {
        if (target instanceof Card card) {
            return ViewProjector.publicName(card);
        }
        return ((GameEntity) target).getName();
    }

    private static String priorityKind(SpellAbility spell) {
        return spell.isLandAbility() ? "play_land" : spell.isSpell() ? "cast" : "activate";
    }

    private static String priorityLabel(Card card, SpellAbility spell, Player viewer) {
        String face = ViewProjector.nameFor(card, viewer);
        if (spell.getCardState() != null && spell.getCardState().getStateName() != card.getCurrentStateName()
                && (spell.isSpell() || spell.isLandAbility())) {
            // A part of a split, adventure or modal double-faced card plays as its own face, which the card does not
            // show while it sits in a hand or library.
            face = spell.getCardState().getName();
        }
        if (spell.isLandAbility()) {
            return "Play " + face;
        }
        // The companion's {3} action (CR 702.139) is a granted ability, not a card's own; say what it does and what it
        // costs, since the raw description only repeats the rules text.
        if (card.isInZone(ZoneType.Command) && spell.getDescription() != null
                && spell.getDescription().startsWith("Companion")) {
            return "Put " + face + " into your hand · " + shownCost(card, spell);
        }
        // A spell or ability played from a graveyard or from exile says so: the cost alone does not tell the seat where
        // the card is being played from.
        String zone = card.isInZone(ZoneType.Graveyard) ? " from your graveyard"
                : card.isInZone(ZoneType.Exile) ? " from exile" : "";
        if (spell.isSpell()) {
            // Flashback's whole point is the different price, which the description (the card's own effect text) does not
            // state, so show the cost like any other cast from the graveyard.
            if (spell.isFlashback()) {
                return "Cast " + face + zone + (spell.isCastFaceDown() ? " face down" : "") + " · " + shownCost(card, spell);
            }
            // An alternative cost (evoke, overload, pay life instead of mana) is described by the ability itself: the raw
            // cost string names rules syntax such as "Card.Blue+Other", which a player cannot read. Mutate is also an
            // alternative cost in Forge, but it is a cast the player recognises by its cost and the "(mutate)" marker.
            if (!spell.isMutate() && (spell.getAlternativeCost() != null
                    || spell.isOptionalCostPaid(OptionalCost.AltCost))) {
                return "Cast " + face + zone + " · " + rulesText(face, spell.getDescription());
            }
            // Cost.toString drops the mana part for a spell, toSimpleString keeps it, so the label shows what the cast
            // really costs (a flashback or escape cost differs from the card's own).
            // shownCost adds the commander tax, and "(mutate)" tells a mutate cast from the card's own, whose costs can
            // read alike.
            return "Cast " + face + zone + (spell.isCastFaceDown() ? " face down" : "") + " · " + shownCost(card, spell)
                    + (spell.isMutate() ? " (mutate)" : "");
        }
        String description = rulesText(face, spell.getDescription());
        return "Activate " + face + zone + (description == null || description.isBlank() ? "" : " · " + description);
    }

    /** Forge's ability text writes the source card as CARDNAME; a seat should read the card's own name there. */
    private static String rulesText(String cardName, String description) {
        return description == null ? null : description.replace("CARDNAME", cardName);
    }

    /**
     * What a spell costs now: the cost attached to the ability when it has one, otherwise the printed mana cost,
     * plus the two extra mana a commander pays for each earlier cast from the command zone.
     */
    private static String shownCost(Card card, SpellAbility spell) {
        Cost cost = spell.getPayCosts();
        ManaCost printed = card.getManaCost();
        StringBuilder shown = new StringBuilder();
        if (cost != null && cost.hasManaCost()) {
            shown.append(cost.toSimpleString());
        } else {
            if (printed != null && !printed.isNoCost()) {
                shown.append(printed);
            }
            if (cost != null && !cost.toSimpleString().isEmpty()) {
                if (shown.length() > 0) {
                    shown.append(", ");
                }
                shown.append(cost.toSimpleString());
            }
        }
        if (card.isCommander() && card.isInZone(ZoneType.Command)) {
            Player activator = spell.getActivatingPlayer();
            int earlier = activator == null ? 0 : activator.getCommanderCast(card);
            if (earlier > 0) {
                shown.append(ManaCost.get(earlier * 2));
            }
        }
        return shown.length() == 0 ? "no cost" : shown.toString();
    }

    @Override
    public boolean chooseTargetsFor(SpellAbility spell) {
        return interactive() && spell.usesTargeting() ? chooseBrowserTargets(spell) : super.chooseTargetsFor(spell);
    }

    /**
     * A copy's "you may choose new targets" (Fork, Twincast, storm) and a redirect (ChangeTargetsEffect): the person
     * keeps a target or picks another. With several targets, the person first says whether to change any, then answers
     * one slot at a time, so a copy of Electrolyze or a retargeted Decimate keeps the targets they leave alone.
     * Returns null to keep what the copy already aims at, as {@code setupNewTargets} expects.
     */
    @Override
    public TargetChoices chooseNewTargetsFor(SpellAbility ability, Predicate<GameObject> filter, boolean optional) {
        if (!interactive() || ability == null || !ability.usesTargeting() || ability.getTargets().isEmpty()) {
            return super.chooseNewTargetsFor(ability, filter, optional);
        }
        if (ability.getMaxTargets() > 1 || ability.getTargets().size() > 1) {
            return chooseSeveralNewTargets(ability, filter, optional);
        }
        var offers = new ArrayList<Offer>();
        if (optional) {
            offers.add(new Offer("confirm", "Keep current target", null, KEEP_TARGETS));
        }
        for (GameObject target : targets(ability)) {
            if (filter == null || filter.test(target)) {
                offers.add(target instanceof Card card && ViewProjector.visibleTo(card, player)
                        ? new Offer("target", targetLabel(card), cardId(card), target, card)
                        : new Offer("target", targetLabel(target), cardId(target), target));
            }
        }
        if (offers.isEmpty() || (!optional && offers.size() == 1)) {
            return super.chooseNewTargetsFor(ability, filter, optional);
        }
        String name = ability.getHostCard() == null ? "this spell" : ability.getHostCard().getName();
        int choice = pickFor(ability.getHostCard(), "target", "New target for " + name + "?", offers);
        if (offers.get(choice).payload() == KEEP_TARGETS) {
            return null;
        }
        GameObject oldTarget = ability.getTargets().get(0);
        Integer share = ability.getTargets().getDividedValue(oldTarget);
        GameObject newTarget = (GameObject) offers.get(choice).payload();
        ability.resetTargets();
        ability.getTargets().add(newTarget);
        if (share != null) {
            // A divided spell keeps the share it had before the redirect; dropping it unboxes a null when it resolves.
            ability.addDividedAllocation(newTarget, share);
        }
        return ability.getTargets();
    }

    /**
     * The several-target form of {@link #chooseNewTargetsFor}. Each slot is offered "Keep" plus the targets that are
     * legal next to the other slots, so the "different targets" restrictions still hold. The division of a divided
     * spell is kept per slot; only when Forge still has damage to divide is the person asked for the split.
     */
    private TargetChoices chooseSeveralNewTargets(SpellAbility ability, Predicate<GameObject> filter, boolean optional) {
        String name = ability.getHostCard() == null ? "this spell" : ability.getHostCard().getName();
        List<GameObject> old = new ArrayList<>(ability.getTargets());
        var shares = new ArrayList<Integer>();
        for (GameObject target : old) {
            shares.add(ability.getTargets().getDividedValue(target));
        }
        if (optional) {
            var offers = List.of(
                    new Offer("confirm", "Change targets", null, CHANGE_TARGETS),
                    new Offer("decline", "Keep all targets", null, KEEP_TARGETS));
            if (offers.get(pick("confirm", "New targets for " + name + "?", offers)).payload() == KEEP_TARGETS) {
                return null;
            }
        }
        var chosen = new ArrayList<>(old);
        for (int slot = 0; slot < old.size(); slot++) {
            GameObject current = old.get(slot);
            var others = new TargetChoices();
            for (int other = 0; other < chosen.size(); other++) {
                if (other != slot) {
                    others.add(chosen.get(other));
                }
            }
            // Legality ("different controllers", "different names", ...) is checked against the targets that stay.
            ability.setTargets(others);
            var offers = new ArrayList<Offer>();
            if (filter == null || filter.test(current)) {
                offers.add(new Offer("confirm", "Keep " + targetLabel(current), null, KEEP_TARGETS));
            }
            for (GameObject target : targets(ability)) {
                if (target == current || current.equals(target) || others.contains(target)) {
                    continue;
                }
                if (filter != null && !filter.test(target)) {
                    continue;
                }
                if (offers.stream().anyMatch(offer -> offer.payload() == target)) {
                    continue;
                }
                offers.add(target instanceof Card card && ViewProjector.visibleTo(card, player)
                        ? new Offer("target", targetLabel(card), cardId(card), target, card)
                        : new Offer("target", targetLabel(target), cardId(target), target));
            }
            if (offers.isEmpty()) {
                continue;
            }
            int choice = pickFor(ability.getHostCard(), "target",
                    "New target for " + name + " (" + (slot + 1) + " of " + old.size() + ")?", offers);
            if (offers.get(choice).payload() != KEEP_TARGETS) {
                chosen.set(slot, (GameObject) offers.get(choice).payload());
            }
        }
        var result = new TargetChoices();
        for (GameObject target : chosen) {
            result.add(target);
        }
        ability.setTargets(result);
        for (int slot = 0; slot < chosen.size(); slot++) {
            if (shares.get(slot) != null) {
                result.addDividedAllocation(chosen.get(slot), shares.get(slot));
            }
        }
        if (ability.isDividedAsYouChoose() && ability.getDividedValue() != null && ability.getStillToDivide() > 0) {
            divideRemaining(ability, result);
        }
        return result;
    }

    /** Asks for the shares Forge still has to divide, leaving the last target whatever is left. */
    private void divideRemaining(SpellAbility ability, TargetChoices targets) {
        var lacking = new ArrayList<GameObject>();
        for (GameObject target : targets) {
            if (targets.getDividedValue(target) == null) {
                lacking.add(target);
            }
        }
        int left = ability.getStillToDivide();
        for (int i = 0; i < lacking.size(); i++) {
            GameObject target = lacking.get(i);
            int share = i == lacking.size() - 1
                    ? left
                    : chooseInt("Divide " + left + " damage: how much to " + targetLabel(target) + "?", 0, left);
            targets.addDividedAllocation(target, share);
            left -= share;
        }
    }

    @Override
    public Player chooseStartingPlayer(boolean firstGame) {
        return match.fixture() ? super.chooseStartingPlayer(firstGame) : match.startingPlayer(player.getGame());
    }

    @Override
    public boolean mulliganKeepHand(Player first, int cardsToReturn) {
        if (!interactive()) {
            return super.mulliganKeepHand(first, cardsToReturn);
        }
        var offers = List.of(
                new Offer("keep", "Keep hand", null, null),
                new Offer("mulligan", "Mulligan", null, null));
        return pick("mulligan", "Opening hand", offers) == 0;
    }

    private static String spellLabel(SpellAbility spell) {
        String room = spell.getParam("RoomName");
        if (room != null && !room.isBlank()) {
            return room;
        }
        String description = spell.getDescription();
        return description == null || description.isBlank() ? spell.getHostCard().getName() : spell.getHostCard().getName() + ": " + description;
    }

    @Override
    public List<AbilitySub> chooseModeForAbility(SpellAbility spell, List<AbilitySub> possible, int min, int num, boolean repeat) {
        if (!interactive() || possible.isEmpty()) {
            return super.chooseModeForAbility(spell, possible, min, num, repeat);
        }
        var options = new ArrayList<>(possible);
        var choices = new ArrayList<AbilitySub>();
        while (choices.size() < num && !options.isEmpty()) {
            boolean canFinish = choices.size() >= min;
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", "Confirm modes", null, null));
            }
            for (AbilitySub mode : options) {
                offers.add(new Offer("mode", String.valueOf(mode.getDescription()), null, mode));
            }
            int choice = pick("mode", "Choose mode for " + spell.getHostCard().getName(), offers,
                    selection(choices.size(), min, num, repeat ? num - choices.size() : options.size()));
            if (canFinish && choice == 0) {
                break;
            }
            int index = choice - (canFinish ? 1 : 0);
            choices.add(repeat ? options.get(index) : options.remove(index));
        }
        return choices;
    }

    @Override
    public <T extends GameEntity> T chooseSingleEntityForEffect(FCollectionView<T> options, DelayedReveal reveal,
            SpellAbility spell, String title, boolean optional, Player related, Map<String, Object> params) {
        if (!interactive() || options.isEmpty()) {
            return super.chooseSingleEntityForEffect(options, reveal, spell, title, optional, related, params);
        }
        var candidates = new ArrayList<T>();
        for (T option : options) {
            if (!isSectionHeader(option)) {
                candidates.add(option);
            }
        }
        if (candidates.isEmpty()) {
            return super.chooseSingleEntityForEffect(options, reveal, spell, title, optional, related, params);
        }
        if (!optional && reveal == null && candidates.size() == 1 && candidates.get(0) instanceof Player) {
            // "Chooser: you" (Deep-Cavern Bat, Duress): a mandatory choice among one player is no choice, so nobody is asked.
            return candidates.get(0);
        }
        var offers = new ArrayList<Offer>();
        if (optional) {
            offers.add(new Offer("decline", "Decline", null, null));
        }
        for (T target : candidates) {
            offers.add(entityOffer(entityKind(target), target));
        }
        int result = pick(entityPromptKind(candidates), titleOr(title, "Choose"), offers);
        return optional && result == 0 ? null : candidates.get(result - (optional ? 1 : 0));
    }

    /**
     * Forge's "choose a source" (Story Circle, Reverse Damage) mixes section headers such as "--PERMANENTS:--" into its
     * pool: cards with a negative id that cannot be chosen. Forge asks again until a real source is picked, so offering a
     * header would only bring the same prompt back, and once the seat has lost (every ask answers the first option) the
     * match thread would spin there holding the engine lock.
     */
    private static boolean isSectionHeader(GameEntity entity) {
        return entity instanceof Card card && card.getId() < 0 && card.getName().startsWith("--");
    }

    /**
     * Several entities for an effect, one at a time: the cards a dig puts in hand, the creatures an effect picks. The seat
     * confirms once it has at least min, and stops by itself at max.
     */
    @Override
    public <T extends GameEntity> List<T> chooseEntitiesForEffect(FCollectionView<T> optionList, int min, int max,
            DelayedReveal delayedReveal, SpellAbility sa, String title, Player relatedPlayer, Map<String, Object> params) {
        if (!interactive() || optionList.isEmpty()) {
            return super.chooseEntitiesForEffect(optionList, min, max, delayedReveal, sa, title, relatedPlayer, params);
        }
        var remaining = new ArrayList<T>();
        optionList.forEach(remaining::add);
        var chosen = new ArrayList<T>();
        while (!remaining.isEmpty() && chosen.size() < max) {
            boolean canFinish = chosen.size() >= min;
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", chosen.isEmpty() ? "Choose none" : "Confirm choice", null, null));
            }
            for (T entity : remaining) {
                offers.add(entityOffer(entityKind(entity), entity));
            }
            int choice = pick(entityPromptKind(remaining), titleOr(title, "Choose"), offers,
                    selection(chosen.size(), min, max, remaining.size()));
            if (canFinish && choice == 0) {
                break;
            }
            chosen.add(remaining.remove(choice - (canFinish ? 1 : 0)));
        }
        return chosen;
    }

    /**
     * Whether this seat may see a card Forge asks it to choose. Forge offers a card in a choice only when the seat may look
     * at it (a dig or a search of a library, a revealed hand), so such a card is shown. A face-down card stays hidden.
     */
    private boolean seenInChoice(Card card) {
        return ViewProjector.visibleTo(card, player) || !card.isFaceDown();
    }

    private boolean allSeen(Iterable<? extends GameEntity> entities) {
        for (GameEntity entity : entities) {
            if (entity instanceof Card card && !seenInChoice(card)) {
                return false;
            }
        }
        return true;
    }

    /** An option naming an entity. A card the seat may see in this choice travels with the option, image and all. */
    private Offer entityOffer(String kind, GameEntity entity) {
        if (entity instanceof Card card) {
            return cardOffer(kind, ViewProjector.nameFor(card, player), card, card);
        }
        return new Offer(kind, targetLabel(entity), cardId(entity), entity);
    }

    private Offer cardOffer(String kind, String label, Card card, Object payload) {
        if (!seenInChoice(card)) {
            return new Offer(kind, "Hidden card #" + card.getId(), null, payload);
        }
        return new Offer(kind, label, card.getId(), payload, card);
    }

    private static String titleOr(String title, String fallback) {
        return title == null || title.isBlank() ? fallback : title;
    }

    /**
     * How far a pick of several has come, for the seat's view: how many are chosen, how many the pick needs, and how
     * many it may take, which is never more than are chosen plus those still offered (left). Null when at most one can
     * be chosen: a single choice needs no count.
     */
    static Selection selection(int chosen, int min, int max, int left) {
        int most = (int) Math.min(max, (long) chosen + left);
        if (most <= 1) {
            return null;
        }
        return new Selection(chosen, Math.max(0, Math.min(min, most)), most);
    }

    /**
     * The order of cards going into a library together: the rest of a dig on the bottom, cards an effect puts back on top.
     * The seat picks the card for the very top first (or the very bottom, when they go to the bottom). Forge's effects move
     * the returned cards one by one to the same position, so the last card ends at the edge: the picks are reversed. Other
     * zones keep Forge's order, as a person's client does.
     */
    @Override
    public CardCollectionView orderMoveToZoneList(CardCollectionView cards, ZoneType destinationZone, SpellAbility source) {
        if (!interactive() || cards.size() < 2 || destinationZone != ZoneType.Library) {
            return super.orderMoveToZoneList(cards, destinationZone, source);
        }
        CardCollection picked = orderForLibrary(cards, toTopOfLibrary(destinationZone, source));
        Collections.reverse(picked);
        return picked;
    }

    /**
     * Whether the cards being ordered go on top. A dig puts the cards it does not take at LibraryPosition2, the bottom when
     * it names none, which Forge's own check does not read.
     */
    private boolean toTopOfLibrary(ZoneType zone, SpellAbility source) {
        if (source != null && source.getApi() == ApiType.Dig) {
            return source.hasParam("LibraryPosition2")
                    && AbilityUtils.calculateAmount(source.getHostCard(), source.getParam("LibraryPosition2"), source) >= 0;
        }
        return orderedMoveToTopOfLibrary(zone, source);
    }

    /** Asks for the cards in order from the edge they go to: the top card first, or the bottom card first. */
    private CardCollection orderForLibrary(Iterable<Card> cards, boolean top) {
        var remaining = new ArrayList<Card>();
        cards.forEach(remaining::add);
        var ordered = new CardCollection();
        int placed = remaining.size() - 1;
        while (remaining.size() > 1) {
            var offers = new ArrayList<Offer>();
            for (Card card : remaining) {
                offers.add(cardOffer(top ? "top" : "bottom",
                        (top ? "Put on top: " : "Put on the bottom: ") + ViewProjector.nameFor(card, player), card, card));
            }
            String title = ordered.isEmpty()
                    ? (top ? "Choose the card for the top of the library" : "Choose the card for the very bottom")
                    : (top ? "Choose the next card from the top" : "Choose the next card from the bottom");
            ordered.add(remaining.remove(pick("arrange", title, offers,
                    selection(ordered.size(), placed, placed, remaining.size() - 1))));
        }
        ordered.addAll(remaining);
        return ordered;
    }

    /** Scry: each card stays on top or goes to the bottom, then the cards kept on top are put in order. */
    @Override
    public ImmutablePair<CardCollection, CardCollection> arrangeForScry(CardCollection topN) {
        if (!interactive() || topN.isEmpty()) {
            return super.arrangeForScry(topN);
        }
        var split = topOrElsewhere(topN, "Scry " + topN.size(), "bottom", "Put on the bottom");
        return ImmutablePair.of(split.getLeft(), split.getRight());
    }

    /** Surveil: each card stays on top or goes to the graveyard, then the cards kept on top are put in order. */
    @Override
    public ImmutablePair<CardCollection, CardCollection> arrangeForSurveil(CardCollection topN) {
        if (!interactive() || topN.isEmpty()) {
            return super.arrangeForSurveil(topN);
        }
        var split = topOrElsewhere(topN, "Surveil " + topN.size(), "graveyard", "Put in the graveyard");
        return ImmutablePair.of(split.getLeft(), split.getRight());
    }

    /**
     * One "arrange" prompt shows every card looked at, top card first. Each answer moves one card between the top and
     * elsewhere (the bottom, the graveyard) until the person is done; then the cards kept on top are put in order. The
     * table draws this as one spread: cards dragged into order and tapped to send elsewhere, its answers sent in turn.
     */
    private ImmutablePair<CardCollection, CardCollection> topOrElsewhere(CardCollection cards, String title,
            String elsewhereKind, String elsewhereLabel) {
        var elsewhere = new java.util.HashSet<Card>();
        String where = "bottom".equals(elsewhereKind) ? "the bottom" : "the graveyard";
        while (true) {
            int kept = cards.size() - elsewhere.size();
            var offers = new ArrayList<Offer>();
            offers.add(new Offer("confirm", "Done: " + kept + " on top, " + elsewhere.size() + " to " + where, null, DONE));
            for (Card card : cards) {
                String name = ViewProjector.nameFor(card, player);
                offers.add(elsewhere.contains(card)
                        ? cardOffer("top", "Keep on top: " + name, card, card)
                        : cardOffer(elsewhereKind, elsewhereLabel + ": " + name, card, card));
            }
            Object payload = offers.get(pick("arrange", title + ": choose the cards for " + where, offers)).payload();
            if (payload == DONE) {
                break;
            }
            Card card = (Card) payload;
            if (!elsewhere.remove(card)) {
                elsewhere.add(card);
            }
        }
        var top = new CardCollection();
        var gone = new CardCollection();
        for (Card card : cards) {
            (elsewhere.contains(card) ? gone : top).add(card);
        }
        return ImmutablePair.of(top.size() > 1 ? orderForLibrary(top, true) : top, gone);
    }

    /** Clash and similar effects: the revealed card goes back on top or on the bottom. */
    @Override
    public boolean willPutCardOnTop(Card card) {
        if (!interactive() || !seenInChoice(card)) {
            return super.willPutCardOnTop(card);
        }
        var offers = List.of(
                cardOffer("top", "Put on top", card, null),
                cardOffer("bottom", "Put on the bottom", card, null));
        return pick("choose_card", "Top or bottom: " + card.getName(), offers) == 0;
    }

    /**
     * A yes-or-no question an effect asks: "you may" effects, optional costs, whether to reveal. Forge's answer words, when
     * it gives two, label the buttons, the first meaning yes.
     */
    @Override
    public boolean confirmAction(SpellAbility sa, PlayerActionConfirmMode mode, String message, List<String> options,
            Card cardToShow, Map<String, Object> params) {
        if (!interactive()) {
            return super.confirmAction(sa, mode, message, options, cardToShow, params);
        }
        boolean worded = options != null && options.size() == 2;
        Card shown = cardToShow != null ? cardToShow : sa == null ? null : sa.getHostCard();
        String yes = worded ? options.get(0) : "Yes";
        String no = worded ? options.get(1) : "No";
        var offers = List.of(
                shown == null ? new Offer("confirm", yes, null, null) : cardOffer("confirm", yes, shown, null),
                shown == null ? new Offer("decline", no, null, null) : cardOffer("decline", no, shown, null));
        return pick("confirm", titleOr(message, "Confirm?"), offers) == 0;
    }

    /** A life bid (CR 701.31): whether to top the current bid. The message already names the bid to beat. */
    @Override
    public boolean confirmBidAction(SpellAbility sa, PlayerActionConfirmMode mode, String message, int bid, Player winner) {
        if (!interactive()) {
            return super.confirmBidAction(sa, mode, message, bid, winner);
        }
        String title = titleOr(message, "Top the bid of " + bid + "?");
        if (winner != null && winner != player) {
            title += " · " + winner.getName() + " leads with " + bid;
        }
        return confirmQuestion(title, sa == null ? null : sa.getHostCard(), "Yes", "No");
    }

    private static String entityKind(GameEntity entity) {
        if (entity instanceof Player) {
            return "choose_player";
        }
        return entity instanceof Card ? "choose_card" : "target";
    }

    private static String entityPromptKind(List<? extends GameEntity> candidates) {
        boolean allPlayers = candidates.stream().allMatch(entity -> entity instanceof Player);
        if (allPlayers) {
            return "choose_player";
        }
        return candidates.stream().anyMatch(entity -> entity instanceof Card) ? "choose_card" : "target";
    }

    @Override
    public CardCollectionView chooseCardsForEffect(CardCollectionView options, SpellAbility spell, String title,
            int min, int max, boolean optional, Map<String, Object> params) {
        if (!interactive() || options.isEmpty()) {
            return super.chooseCardsForEffect(options, spell, title, min, max, optional, params);
        }
        var cards = new ArrayList<Card>();
        options.forEach(cards::add);
        var selected = new CardCollection();
        while (!cards.isEmpty() && selected.size() < max) {
            boolean canFinish = selected.size() >= min || (optional && selected.isEmpty());
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", selected.isEmpty() ? "Choose none" : "Confirm cards", null, null));
            }
            for (Card card : cards) {
                offers.add(cardOffer("choose_card", ViewProjector.nameFor(card, player), card, card));
            }
            int choice = pick("choose_card", titleOr(title, "Choose cards"), offers,
                    selection(selected.size(), min, max, cards.size()));
            if (canFinish && choice == 0) {
                break;
            }
            selected.add(cards.remove(choice - (canFinish ? 1 : 0)));
        }
        return selected;
    }

    /**
     * The cleanup discard when the hand is over its limit (CR 514.1). The player picks what goes. Forge picks only for a
     * seat that is not live: the fixture path and Forge's simulated copies.
     */
    @Override
    public CardCollectionView chooseCardsToDiscardToMaximumHandSize(int numDiscard) {
        if (!interactive()) {
            return super.chooseCardsToDiscardToMaximumHandSize(numDiscard);
        }
        String title = numDiscard == 1 ? "Discard a card to hand size" : "Discard " + numDiscard + " cards to hand size";
        return chooseDiscards(player.getCardsIn(ZoneType.Hand), numDiscard, numDiscard, title);
    }

    /**
     * A discard that an effect makes this seat choose: its own discard, or a card it may choose from another hand. A card
     * the seat cannot see is left to Forge, since the browser must not name it.
     */
    @Override
    public CardCollection chooseCardsToDiscardFrom(Player discarder, SpellAbility sa, CardCollection validCards,
            int min, int max, DelayedReveal delayedReveal) {
        if (!interactive() || validCards.isEmpty()) {
            return super.chooseCardsToDiscardFrom(discarder, sa, validCards, min, max, delayedReveal);
        }
        if (delayedReveal != null && discarder != player) {
            // "Target opponent reveals their hand. You choose a card from it": the whole hand is shown, the prompt offers
            // only the cards the effect allows.
            noteRevealedHand(delayedReveal, discarder.getName());
        }
        return chooseDiscards(validCards, min, max, "Choose cards to discard");
    }

    /** Asks for cards one at a time until min to max are chosen. Each card is an option of its own, labelled as a discard. */
    private CardCollection chooseDiscards(CardCollectionView options, int min, int max, String title) {
        var cards = new ArrayList<Card>();
        options.forEach(cards::add);
        var selected = new CardCollection();
        while (!cards.isEmpty() && selected.size() < max) {
            boolean canFinish = selected.size() >= min;
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", "Confirm discards", null, null));
            }
            for (Card card : cards) {
                offers.add(cardOffer("choose_card", "Discard " + card.getName(), card, card));
            }
            // Each discard is its own prompt; the count tells the seat how many are still to go.
            int choice = pick("choose_card", title, offers, selection(selected.size(), min, max, cards.size()));
            if (canFinish && choice == 0) {
                break;
            }
            selected.add(cards.remove(choice - (canFinish ? 1 : 0)));
        }
        return selected;
    }

    /**
     * The person picks each attacker, and whom it attacks when there is more than one defender. A creature already picked
     * can be taken back. When something must attack, the declaration is checked against Forge's rules before it ends, and
     * one button attacks as those rules require.
     */
    @Override
    public void declareAttackers(Player attacker, Combat combat) {
        if (!interactive()) {
            super.declareAttackers(attacker, combat);
            return;
        }
        if (!hasAttackChoice(attacker, combat)) {
            // No creature can attack, so there is nothing to declare and nothing to ask.
            return;
        }
        var defenders = new ArrayList<GameEntity>();
        combat.getDefenders().forEach(defenders::add);
        // The player comes first, so the plain answer to "whom?" is the player and a planeswalker is a deliberate pick.
        defenders.sort(Comparator.comparing((GameEntity defender) -> !(defender instanceof Player)));
        String problem = null;
        while (true) {
            var offers = new ArrayList<Offer>();
            var declared = combat.getAttackers();
            offers.add(declared.isEmpty()
                    ? new Offer("no_attack", "Do not attack", null, DONE)
                    : new Offer("attack", "Attack with " + declared.size() + (declared.size() == 1 ? " creature" : " creatures"),
                            null, DONE));
            boolean valid = CombatUtil.validateAttackers(combat);
            if (!valid) {
                offers.add(new Offer("attack", "Attack as the rules require", null, AS_REQUIRED));
            }
            var ready = new ArrayList<Card>();
            for (Card creature : attacker.getCreaturesInPlay()) {
                if (combat.isAttacking(creature)) {
                    offers.add(cardOffer("no_attack", "Do not attack with " + creature.getName(), creature, new Remove(creature)));
                } else if (CombatUtil.canAttack(creature)
                        && defenders.stream().anyMatch(defender -> CombatUtil.canAttack(creature, defender))) {
                    offers.add(cardOffer("attack", "Attack with " + creature.getName(), creature, creature));
                    ready.add(creature);
                }
            }
            for (List<Card> pile : piles(ready)) {
                Card front = pile.get(0);
                offers.add(cardOffer("attack_pile", "Attack with " + pile.size() + " × " + front.getName(), front,
                        new Pile(pile)));
            }
            String title = problem == null ? "Declare attackers" : "Declare attackers · " + problem;
            Object payload = offers.get(pick("attackers", title, offers)).payload();
            if (payload == DONE) {
                if (CombatUtil.validateAttackers(combat)) {
                    return;
                }
                problem = "a creature must attack";
            } else if (payload == AS_REQUIRED) {
                combat.getAttackConstraints().getLegalAttackers().getLeft().forEach((creature, defender) -> {
                    if (!combat.isAttacking(creature)) {
                        combat.addAttacker(creature, defender);
                    }
                });
                problem = null;
            } else if (payload instanceof Remove remove) {
                combat.removeFromCombat(remove.card());
            } else if (payload instanceof Pile pile) {
                // A pile attacks one defender at a time; the rest stays ready, to be sent elsewhere or kept home.
                Card front = pile.cards().get(0);
                GameEntity chosen = attackTarget(front, defenders, pile.cards().size() + " × " + front.getName());
                var able = pile.cards().stream().filter(creature -> CombatUtil.canAttack(creature, chosen)).toList();
                int count = chooseCount("How many " + front.getName() + " attack " + entityName(chosen) + "?", able.size());
                able.stream().limit(count).forEach(creature -> combat.addAttacker(creature, chosen));
                problem = null;
            } else if (payload instanceof Card creature) {
                combat.addAttacker(creature, attackTarget(creature, defenders, creature.getName()));
                problem = null;
            }
        }
    }

    /**
     * The person picks each blocker and the attacker it blocks. A creature already blocking can be taken back. The
     * declaration is checked against Forge's rules before it ends, and a problem is shown in the title.
     */
    @Override
    public void declareBlockers(Player defender, Combat combat) {
        if (!interactive()) {
            super.declareBlockers(defender, combat);
            return;
        }
        if (!hasBlockChoice(combat, defender)) {
            // Nothing attacks, or every creature is tapped: there is no block to declare and nothing to ask.
            return;
        }
        String problem = null;
        while (true) {
            var offers = new ArrayList<Offer>();
            int blocks = 0;
            for (Card creature : defender.getCreaturesInPlay()) {
                blocks += combat.getAttackersBlockedBy(creature).size();
            }
            offers.add(blocks == 0
                    ? new Offer("no_block", "Do not block", null, DONE)
                    : new Offer("block", "Done blocking (" + blocks + (blocks == 1 ? " block)" : " blocks)"), null, DONE));
            var free = new ArrayList<Card>();
            boolean anyBlocker = false;
            for (Card creature : defender.getCreaturesInPlay()) {
                if (combat.isBlocking(creature)) {
                    offers.add(cardOffer("no_block", "Do not block with " + creature.getName(), creature, new Remove(creature)));
                }
                if (!blockableBy(creature, defender, combat).isEmpty()) {
                    offers.add(cardOffer("block", "Block with " + creature.getName(), creature, creature));
                    anyBlocker = true;
                    if (!combat.isBlocking(creature)) {
                        free.add(creature);
                    }
                }
            }
            for (List<Card> pile : piles(free)) {
                Card front = pile.get(0);
                offers.add(cardOffer("block_pile", "Block with " + pile.size() + " × " + front.getName(), front,
                        new Pile(pile)));
            }
            if (anyBlocker || blocks > 0) {
                offers.add(new Offer("auto_block", "Auto-block", null, AUTO_BLOCK));
            }
            String title = problem == null ? "Declare blockers" : "Declare blockers · " + problem;
            Object payload = offers.get(pick("blockers", title, offers)).payload();
            if (payload == DONE) {
                problem = CombatUtil.validateBlocks(combat, defender);
                if (problem == null) {
                    return;
                }
            } else if (payload instanceof Remove remove) {
                combat.removeFromCombat(remove.card());
                problem = null;
            } else if (payload == AUTO_BLOCK) {
                // Forge's own blocking AI, on this seat's side: it clears this seat's blocks and declares its own. It
                // chumps with the least valuable creatures when the life is in danger, and trades or gangs up otherwise.
                // The person can still change any of it before they are done.
                new AiBlockController(defender, false).assignBlockersForCombat(combat);
                problem = combat.getAllBlockers().stream().anyMatch(blocker -> blocker.getController() == defender)
                        ? null : "no block worth making";
            } else if (payload instanceof Pile pile) {
                Card front = pile.cards().get(0);
                String what = pile.cards().size() + " × " + front.getName();
                var attackers = blockableBy(front, defender, combat);
                Card chosen = attackers.size() == 1
                        ? attackers.get(0)
                        : chooseOne("blockers", "block", "Block with " + what + ": which attacker?", attackers,
                                attacker -> "Block " + attacker.getName(), attacker -> attacker, false);
                var able = pile.cards().stream().filter(creature -> CombatUtil.canBlock(chosen, creature, combat)).toList();
                int count = chooseCount("How many " + front.getName() + " block " + chosen.getName() + "?", able.size());
                able.stream().limit(count).forEach(creature -> combat.addBlocker(chosen, creature));
                problem = null;
            } else if (payload instanceof Card creature) {
                var attackers = blockableBy(creature, defender, combat);
                Card chosen = attackers.size() == 1
                        ? attackers.get(0)
                        : chooseOne("blockers", "block", "Block with " + creature.getName() + ": which attacker?", attackers,
                                attacker -> "Block " + attacker.getName(), attacker -> attacker, false);
                combat.addBlocker(chosen, creature);
                problem = null;
            }
        }
    }

    /** Whom a creature attacks: the only defender it may attack, or the person's answer, the player listed first. */
    private GameEntity attackTarget(Card creature, List<GameEntity> defenders, String what) {
        var targets = defenders.stream().filter(defender -> CombatUtil.canAttack(creature, defender)).toList();
        return targets.size() == 1
                ? targets.get(0)
                : chooseOne("target", "target", "Attack with " + what + ": whom?", targets, HumanController::entityName,
                        defender -> defender instanceof Card card ? card : null, false);
    }

    private static String entityName(GameEntity entity) {
        return entity instanceof Card card ? card.getName() + " #" + card.getId() : entity.getName();
    }

    /**
     * Identical creatures, two or more, in Forge's order: same name, power and toughness, token or card, no counters
     * and nothing attached. A face-down creature is never grouped, since its group would name it.
     */
    static List<List<Card>> piles(List<Card> creatures) {
        var byKey = new LinkedHashMap<String, List<Card>>();
        for (Card creature : creatures) {
            if (creature.isFaceDown() || creature.hasCounters() || creature.isEnchanted() || creature.isEquipped()) {
                continue;
            }
            String key = creature.getName() + "|" + creature.getNetPower() + "/" + creature.getNetToughness() + "|"
                    + creature.isToken() + "|" + creature.isTapped();
            byKey.computeIfAbsent(key, k -> new ArrayList<>()).add(creature);
        }
        return byKey.values().stream().filter(pile -> pile.size() > 1).toList();
    }

    /**
     * How many of a pile, from 1 to max. Every count up to ten is offered, then round steps, then the whole pile, so a
     * pile of hundreds is still a short list: the person sends some, and is asked again for the rest.
     */
    private int chooseCount(String title, int max) {
        if (max <= 1) {
            return max;
        }
        var counts = new TreeSet<Integer>();
        for (int count = 1; count <= Math.min(max, 10); count++) {
            counts.add(count);
        }
        for (int step : new int[] {5, 10, 50, 100, 500, 1000}) {
            for (int count = step; count < max && counts.size() < 40; count += step) {
                if (count > step * 10) {
                    break;
                }
                counts.add(count);
            }
        }
        for (int part = 2; part <= 4; part++) {
            counts.add(Math.max(1, max / part));
        }
        counts.add(max);
        var values = new ArrayList<>(counts);
        var offers = new ArrayList<Offer>();
        for (int value : values) {
            offers.add(new Offer("other", value == max ? "All " + max : String.valueOf(value), null, value));
        }
        return values.get(pick("other", title, offers));
    }

    /** The attackers this creature may block now: it is untapped and able to, and does not already block that attacker. */
    private static List<Card> blockableBy(Card blocker, Player defender, Combat combat) {
        var blocked = combat.getAttackersBlockedBy(blocker);
        if (!blocked.isEmpty() && !CombatUtil.canBlockMoreCreatures(blocker, blocked)) {
            return List.of();
        }
        var attackers = new ArrayList<Card>();
        for (Card attacker : combat.getAttackers()) {
            if (!blocked.contains(attacker) && combat.getDefenderPlayerByAttacker(attacker) == defender
                    && CombatUtil.canBlock(attacker, blocker, combat)) {
                attackers.add(attacker);
            }
        }
        return attackers;
    }

    /**
     * Damage dealt by a creature among several blockers, or by an attacker with trample: the person gives each blocker its
     * share, at least the lethal damage while there is enough, and the rest goes to the defender (trample) or to the last
     * blocker. A creature with one blocker and no trample has nothing to choose, and Forge assigns it.
     */
    @Override
    public Map<Card, Integer> assignCombatDamage(Card attacker, CardCollectionView blockers, CardCollectionView remaining,
            int damageDealt, GameEntity defender, boolean overrideOrder) {
        boolean trample = attacker.hasKeyword(Keyword.TRAMPLE) && defender != null;
        if (!interactive() || damageDealt <= 0 || blockers.isEmpty() || (blockers.size() < 2 && !trample)
                || attacker.hasKeyword("Trample:Planeswalker")) {
            return super.assignCombatDamage(attacker, blockers, remaining, damageDealt, defender, overrideOrder);
        }
        var shares = new LinkedHashMap<Card, Integer>();
        int left = damageDealt;
        int index = 0;
        for (Card blocker : blockers) {
            index++;
            boolean last = index == blockers.size();
            if (left <= 0) {
                break;
            }
            int lethal = Math.min(left, Math.max(1, ComputerUtilCombat.getEnoughDamageToKill(blocker, left, attacker, true)));
            int amount = last && !trample ? left : chooseAmount(
                    "Assign " + damageDealt + " damage from " + attacker.getName() + ": how much to " + blocker.getName() + "?",
                    lethal, left, blocker.getName(), attacker);
            shares.merge(blocker, amount, Integer::sum);
            left -= amount;
        }
        if (left > 0) {
            if (trample) {
                shares.put(null, left);
            } else {
                Card lastBlocker = blockers.get(blockers.size() - 1);
                shares.merge(lastBlocker, left, Integer::sum);
            }
        }
        return shares;
    }

    private int chooseAmount(String title, int min, int max, String noun) {
        return chooseAmount(title, min, max, noun, null);
    }

    /**
     * One option per amount, unchanged for the journal; amountBounds only tells the table the range it may offer
     * as a typed value, submitting the offered option for it. source, when the seat may see it, is the prompt's card.
     */
    private int chooseAmount(String title, int min, int max, String noun, Card source) {
        if (min >= max) {
            return min;
        }
        var offers = new ArrayList<Offer>();
        for (int amount = min; amount <= max; amount++) {
            offers.add(new Offer("other", amount + " to " + noun, null, amount));
        }
        return min + pickAmountFor(source, title, offers, new AmountBounds(min, max, 1));
    }

    /**
     * A shield that prevents a fixed amount of damage spread over several simultaneous targets (CR 615.7: Harm's Way,
     * Holy Day effects, damage redirection). The person decides which target's damage the shield takes. The earlier
     * targets are asked only as far as the rest of the shield still fits the later ones, so the whole shield is always
     * used when there is enough damage to prevent.
     */
    @Override
    public Map<GameEntity, Integer> divideShield(Card effectSource, Map<GameEntity, Integer> affected, int shieldAmount) {
        if (!interactive() || shieldAmount <= 0 || affected.size() < 2) {
            return super.divideShield(effectSource, affected, shieldAmount);
        }
        var entries = new ArrayList<>(affected.entrySet());
        int totalDamage = 0;
        for (var entry : entries) {
            totalDamage += entry.getValue();
        }
        int left = Math.min(shieldAmount, totalDamage);
        int remainingDamage = totalDamage;
        var shares = new LinkedHashMap<GameEntity, Integer>();
        String source = effectSource == null ? "the shield" : effectSource.getName();
        for (int index = 0; index < entries.size() && left > 0; index++) {
            var entry = entries.get(index);
            int damage = entry.getValue();
            remainingDamage -= damage;
            if (damage <= 0) {
                continue;
            }
            int maxHere = Math.min(left, damage);
            int minHere = Math.max(0, left - remainingDamage);
            int amount = index == entries.size() - 1
                    ? left
                    : chooseAmount("Prevent damage from " + source + ": how much to " + targetLabel(entry.getKey()) + "?",
                            minHere, maxHere, targetLabel(entry.getKey()));
            if (amount > 0) {
                shares.put(entry.getKey(), amount);
                left -= amount;
            }
        }
        return shares;
    }

    /** The order in which an attacker's damage reaches its blockers: the person puts the first one first. */
    @Override
    public CardCollection orderBlockers(Card attacker, CardCollection blockers) {
        return interactive() && blockers.size() > 1
                ? orderCards("Order the blockers for " + attacker.getName() + ": damaged first", blockers)
                : super.orderBlockers(attacker, blockers);
    }

    @Override
    public CardCollection orderAttackers(Card blocker, CardCollection attackers) {
        return interactive() && attackers.size() > 1
                ? orderCards("Order the attackers for " + blocker.getName() + ": damaged first", attackers)
                : super.orderAttackers(blocker, attackers);
    }

    @Override
    public CardCollection orderBlocker(Card attacker, Card blocker, CardCollection oldBlockers) {
        if (!interactive() || oldBlockers.isEmpty()) {
            return super.orderBlocker(attacker, blocker, oldBlockers);
        }
        var positions = new ArrayList<Integer>();
        for (int position = 0; position <= oldBlockers.size(); position++) {
            positions.add(position);
        }
        int at = chooseOne("other", "other", "Where does " + blocker.getName() + " go among " + attacker.getName() + "'s blockers?",
                positions, position -> position == 0 ? "First"
                        : "After " + orderLabel(oldBlockers.get(position - 1), withBlocker(oldBlockers, blocker)),
                position -> null, false);
        var ordered = new CardCollection(oldBlockers);
        ordered.add(at, blocker);
        return ordered;
    }

    /** The blockers already ordered plus the one being placed, for naming a position among them. */
    private static List<Card> withBlocker(CardCollection ordered, Card blocker) {
        var all = new ArrayList<Card>();
        ordered.forEach(all::add);
        all.add(blocker);
        return all;
    }

    /**
     * A card's name as the seat may read it, with its id appended when another candidate shares the name, so two
     * copies of one card never offer the same answer. Unique names stay bare, keeping their journal keys unchanged.
     * The id is public already (it is the card's CardView id) and guarantees the answers differ where stats cannot.
     */
    private String orderLabel(Card card, Iterable<Card> candidates) {
        String name = ViewProjector.nameFor(card, player);
        int sameName = 0;
        for (Card candidate : candidates) {
            if (ViewProjector.nameFor(candidate, player).equals(name)) {
                sameName++;
            }
        }
        return sameName > 1 ? name + " #" + card.getId() : name;
    }

    /** Puts cards in order, the first one picked first. The last card follows by itself. */
    private CardCollection orderCards(String title, CardCollection cards) {
        var remaining = new ArrayList<Card>(cards);
        var ordered = new CardCollection();
        int placed = remaining.size() - 1;
        while (remaining.size() > 1) {
            Card next = chooseOne("choose_card", "choose_card", ordered.isEmpty() ? title : title + " (next)", remaining,
                    card -> orderLabel(card, remaining), card -> card, false,
                    selection(ordered.size(), placed, placed, remaining.size() - 1));
            remaining.remove(next);
            ordered.add(next);
        }
        ordered.addAll(remaining);
        return ordered;
    }

    // ---- Generic choices ----

    /** One item among several, each an option of its own. Null when the seat may decline and does, or nothing is offered. */
    private <T> T chooseOne(String promptKind, String optionKind, String title, List<T> items, Function<T, String> label,
            Function<T, Card> shown, boolean optional) {
        return chooseOne(promptKind, optionKind, title, items, label, shown, optional, null);
    }

    /** One item among several, as one step of a longer choice whose progress the prompt reports. */
    private <T> T chooseOne(String promptKind, String optionKind, String title, List<T> items, Function<T, String> label,
            Function<T, Card> shown, boolean optional, Selection selection) {
        if (items.isEmpty()) {
            return null;
        }
        var offers = new ArrayList<Offer>();
        if (optional) {
            offers.add(new Offer("decline", "None of these", null, null));
        }
        for (T item : items) {
            Card card = shown.apply(item);
            offers.add(card == null
                    ? new Offer(optionKind, label.apply(item), null, item)
                    : cardOffer(optionKind, label.apply(item), card, item));
        }
        int choice = pick(promptKind, titleOr(title, "Choose"), offers, selection);
        return optional && choice == 0 ? null : items.get(choice - (optional ? 1 : 0));
    }

    /** Several items, one at a time; the seat confirms once it has min and stops by itself at max. */
    private <T> List<T> chooseMany(String title, List<T> items, int min, int max, Function<T, String> label,
            Function<T, Card> shown) {
        var remaining = new ArrayList<T>(items);
        var chosen = new ArrayList<T>();
        while (!remaining.isEmpty() && chosen.size() < max) {
            if (remaining.size() <= min - chosen.size()) {
                chosen.addAll(remaining);
                break;
            }
            boolean canFinish = chosen.size() >= min;
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", chosen.isEmpty() ? "Choose none" : "Confirm choice", null, null));
            }
            for (T item : remaining) {
                Card card = shown.apply(item);
                offers.add(card == null
                        ? new Offer("other", label.apply(item), null, item)
                        : cardOffer("choose_card", label.apply(item), card, item));
            }
            int choice = pick(remaining.stream().anyMatch(item -> shown.apply(item) != null) ? "choose_card" : "other",
                    titleOr(title, "Choose"), offers, selection(chosen.size(), min, max, remaining.size()));
            if (canFinish && choice == 0) {
                break;
            }
            chosen.add(remaining.remove(choice - (canFinish ? 1 : 0)));
        }
        return chosen;
    }

    /**
     * Cards for a cost or an effect, one at a time. With cancellable, the seat may walk away before choosing any, which
     * returns null and cancels the play. Cards the seat has no choice about are taken without asking.
     */
    CardCollection pickCards(String title, Iterable<Card> options, int min, int max, String verb, boolean cancellable) {
        var remaining = new ArrayList<Card>();
        options.forEach(remaining::add);
        var chosen = new CardCollection();
        while (!remaining.isEmpty() && chosen.size() < max) {
            if (remaining.size() <= min - chosen.size()) {
                chosen.addAll(remaining);
                break;
            }
            boolean canFinish = chosen.size() >= min;
            boolean canCancel = !canFinish && cancellable && chosen.isEmpty();
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", chosen.isEmpty() ? "Choose none" : "Confirm choice", null, null));
            } else if (canCancel) {
                offers.add(new Offer("decline", "Cancel", null, null));
            }
            for (Card card : remaining) {
                offers.add(cardOffer("choose_card", (verb == null ? "" : verb) + ViewProjector.nameFor(card, player),
                        card, card));
            }
            int lead = canFinish || canCancel ? 1 : 0;
            int choice = pick("choose_card", titleOr(title, "Choose cards"), offers,
                    selection(chosen.size(), min, max, remaining.size()));
            if (choice < lead) {
                return canCancel ? null : chosen;
            }
            chosen.add(remaining.remove(choice - lead));
        }
        return chosen;
    }

    /** A whole number from min to max. A very wide range is limited to what a screen can list. */
    private int chooseInt(String title, int min, int max) {
        if (min >= max) {
            return min;
        }
        int top = (int) Math.min((long) max, (long) min + 50);
        var offers = new ArrayList<Offer>();
        for (int value = min; value <= top; value++) {
            offers.add(new Offer("other", String.valueOf(value), null, value));
        }
        return min + pick("other", titleOr(title, "Choose a number"), offers);
    }

    private boolean confirmQuestion(String title, Card shown, String yes, String no) {
        var offers = List.of(
                shown == null ? new Offer("confirm", yes, null, null) : cardOffer("confirm", yes, shown, null),
                shown == null ? new Offer("decline", no, null, null) : cardOffer("decline", no, shown, null));
        return pick("confirm", titleOr(title, "Confirm?"), offers) == 0;
    }

    private static String capitalized(String text) {
        return text.isEmpty() ? text : Character.toUpperCase(text.charAt(0)) + text.substring(1);
    }

    // ---- What this seat is shown ----

    /** A line only this seat sees in the game log, placed before the public entry that was next when it happened. */
    record Note(int at, String text) {}

    private final java.util.List<Note> notes = new java.util.concurrent.CopyOnWriteArrayList<>();

    java.util.List<Note> notes() {
        return notes;
    }

    /**
     * Cards revealed to this seat (the top card of a library, a hand shown by an effect). Forge shows them in a dialog; here
     * they go to this seat's game log, since a reveal can be meant for one player only.
     */
    @Override
    public void reveal(CardCollectionView cards, ZoneType zone, Player owner, String message, boolean addSuffix) {
        if (interactive() && cards != null && !cards.isEmpty()) {
            var names = new ArrayList<String>();
            for (Card card : cards) {
                names.add(card.getName());
            }
            String whose = owner == null ? "" : owner.getName() + "'s " + (zone == null ? "cards" : zone.name().toLowerCase(java.util.Locale.ROOT)) + ": ";
            String text = "Revealed to you · " + whose + String.join(", ", names);
            if (notes.isEmpty() || !notes.get(notes.size() - 1).text().equals(text)) {
                notes.add(new Note(player.getGame().getGameLog().size(), text));
            }
            return;
        }
        super.reveal(cards, zone, owner, message, addSuffix);
    }

    /**
     * A hand Forge showed this seat for a choice (a "reveal and choose" discard), which the choice prompt itself shows only
     * in part: the whole hand goes to this seat's log, though only the legal cards can be picked.
     */
    private void noteRevealedHand(DelayedReveal reveal, String owner) {
        if (reveal.getCards().isEmpty()) {
            return;
        }
        var names = new ArrayList<String>();
        reveal.getCards().forEach(card -> names.add(card.getName()));
        String zone = reveal.getZone().stream().findFirst()
                .map(type -> type.name().toLowerCase(java.util.Locale.ROOT)).orElse("cards");
        String text = "Revealed to you · " + owner + "'s " + zone + ": " + String.join(", ", names);
        if (notes.isEmpty() || !notes.get(notes.size() - 1).text().equals(text)) {
            notes.add(new Note(player.getGame().getGameLog().size(), text));
        }
    }

    // ---- Choices Forge asks only of some cards ----

    /** A spell played without the stack or without paying (cascade, a copy, a free cast): its targets and costs are asked too. */
    @Override
    public void playSpellAbilityNoStack(SpellAbility effectSA, boolean mayChoseNewTargets) {
        if (!interactive()) {
            super.playSpellAbilityNoStack(effectSA, mayChoseNewTargets);
            return;
        }
        casting++;
        try {
            PlaySpellAbility.playSpellAbilityNoStack(this, player, effectSA, !mayChoseNewTargets);
        } finally {
            casting--;
        }
    }

    @Override
    public boolean chooseFlipResult(SpellAbility sa, Player flipper, boolean call) {
        if (!interactive() || flipper != player) {
            return super.chooseFlipResult(sa, flipper, call);
        }
        return confirmQuestion(call ? "Call the coin flip" : "Flip result", sa.getHostCard(),
                call ? "Heads" : "Win the flip", call ? "Tails" : "Lose the flip");
    }

    @Override
    public forge.card.ICardFace chooseSingleCardFace(SpellAbility sa, java.util.List<forge.card.ICardFace> faces, String message) {
        if (!interactive() || faces.size() < 2) {
            return super.chooseSingleCardFace(sa, faces, message);
        }
        return chooseOne("choose_card", "choose_card", titleOr(message, "Choose a face"), faces,
                forge.card.ICardFace::getName, face -> null, false);
    }

    @Override
    public forge.game.card.CardState chooseSingleCardState(SpellAbility sa, java.util.List<forge.game.card.CardState> states,
            String message, java.util.Map<String, Object> params) {
        if (!interactive() || states.size() < 2) {
            return super.chooseSingleCardState(sa, states, message, params);
        }
        return chooseOne("choose_card", "choose_card", titleOr(message, "Choose a face"), states,
                state -> state.getName(), state -> null, false);
    }

    /** How many times a keyword cost is paid (multikicker, replicate, squad), or whether it is paid at all when max is one. */
    @Override
    public int chooseNumberForKeywordCost(SpellAbility sa, forge.game.cost.Cost cost, forge.game.keyword.KeywordInterface keyword,
            String prompt, int max) {
        if (!interactive()) {
            return super.chooseNumberForKeywordCost(sa, cost, keyword, prompt, max);
        }
        if (max <= 1) {
            return confirmQuestion(prompt, sa.getHostCard(), "Yes", "No") ? 1 : 0;
        }
        return chooseInt(prompt, 0, max);
    }

    /** One card from each group Forge offers, or none of them when it is optional. */
    @Override
    public CardCollection chooseCardsForEffectMultiple(java.util.Map<String, CardCollection> validMap, SpellAbility sa,
            String title, boolean isOptional) {
        if (!interactive()) {
            return super.chooseCardsForEffectMultiple(validMap, sa, title, isOptional);
        }
        var chosen = new CardCollection();
        for (var entry : validMap.entrySet()) {
            if (entry.getValue().isEmpty()) {
                continue;
            }
            Card card = chooseOne("choose_card", "choose_card", titleOr(title, "Choose a card") + ": " + entry.getKey(),
                    new ArrayList<>(entry.getValue()), Card::getName, c -> c, isOptional);
            if (card != null) {
                chosen.add(card);
            }
        }
        return chosen;
    }

    /** Which of the targets already chosen for spells on the stack to act on (a redirect, a change of target). */
    @Override
    public org.apache.commons.lang3.tuple.Pair<forge.game.spellability.SpellAbilityStackInstance, GameObject> chooseTarget(
            SpellAbility sa, java.util.List<org.apache.commons.lang3.tuple.Pair<forge.game.spellability.SpellAbilityStackInstance, GameObject>> allTargets) {
        if (!interactive() || allTargets.size() < 2) {
            return super.chooseTarget(sa, allTargets);
        }
        return chooseOne("target", "target", "Choose a target", allTargets, pair -> targetLabel(pair.getRight()),
                pair -> pair.getRight() instanceof Card card ? card : null, false);
    }

    /** Arcane spells to splice onto this one. */
    @Override
    public java.util.List<Card> chooseCardsForSplice(SpellAbility sa, java.util.List<Card> cards) {
        if (!interactive() || cards.isEmpty()) {
            return super.chooseCardsForSplice(sa, cards);
        }
        return chooseMany("Splice onto " + sa.getHostCard().getName(), cards, 0, cards.size(), Card::getName, c -> c);
    }

    // ---- Playing spells and abilities ----

    /** A person pays the cost parts that name cards (sacrifice, discard, tap, exile, return) by choosing them. */
    @Override
    public CostDecisionMakerBase getCostDecisionMaker(Player payer, SpellAbility ability, boolean effect, String prompt) {
        return interactive() && payer == player
                ? new PromptedCosts(this, payer, ability, effect)
                : super.getCostDecisionMaker(payer, ability, effect, prompt);
    }

    /**
     * Mana is paid the way Forge's own desktop pays it: the person taps sources one at a time, spends floating mana, or
     * lets Forge's auto-payer finish the rest. Auto is always the first option, so a client that auto-pays answers it.
     */
    @Override
    public boolean payManaCost(ManaCost toPay, CostPartMana costPartMana, SpellAbility sa, String prompt,
            ManaConversionMatrix matrix, boolean effect) {
        // Forge asks this controller only when its own person pays, even when another player's ability
        // created the cost (an "unless its controller pays" payment), so the activating player is not checked here.
        if (!interactive()) {
            return super.payManaCost(toPay, costPartMana, sa, prompt, matrix, effect);
        }
        costPayments++;
        try {
            return PlaySpellAbility.payManaCost(this, toPay, costPartMana, sa, player, prompt, matrix, effect);
        } finally {
            costPayments--;
        }
    }

    @Override
    public boolean applyManaToCost(ManaCostBeingPaid toPay, SpellAbility ability, String prompt, ManaConversionMatrix matrix,
            boolean effect) {
        if (!interactive()) {
            return super.applyManaToCost(toPay, ability, prompt, matrix, effect);
        }
        var pool = player.getManaPool();
        String name = ability.getHostCard() == null ? "this" : ViewProjector.publicName(ability.getHostCard());
        boolean attackTax = prompt != null && prompt.startsWith(ATTACK_TAX_PROMPT);
        // What this payment did so far, latest first, so the person can take back one step at a time.
        var steps = new ArrayDeque<PaymentStep>();
        while (!toPay.isPaid()) {
            var offers = new ArrayList<Offer>();
            // The auto-payer's own dry run, on a copy of the cost: what canPayManaCost asks, plus the sources it picked.
            CardCollection autoSources =
                    ComputerUtilMana.getManaSourcesToPayCost(new ManaCostBeingPaid(toPay), ability, player, effect);
            if (autoSources != null) {
                var uses = new ArrayList<Integer>();
                for (Card source : autoSources) {
                    Integer id = cardId(source);
                    if (id != null && !uses.contains(id)) {
                        uses.add(id);
                    }
                }
                offers.add(new Offer("auto_pay", "Auto pay", null, AUTO_PAY, null, List.copyOf(uses)));
            }
            for (byte color : ManaAtom.MANATYPES) {
                if (pool.getAmountOfColor(color) > 0 && toPay.isAnyPartPayableWith(color, pool)) {
                    offers.add(new Offer("pay_pool", "Spend floating {" + MagicColor.toShortString(color) + "}", null, color));
                }
            }
            for (Card source : player.getCardsIn(ZoneType.Battlefield)) {
                for (SpellAbility mana : usefulManaAbilities(source, toPay, ability)) {
                    offers.add(new Offer("tap_mana", source.getName() + " · " + mana.getDescription(), cardId(source), mana));
                }
            }
            // Refusing a tax keeps the creature home; refusing an unless-cost lets the effect happen.
            offers.add(new Offer("decline", attackTax ? "Don't attack with " + name : effect ? "Don't pay" : "Cancel", null, null));
            // Last, so the options before it keep the positions older journals recorded for them.
            if (!steps.isEmpty()) {
                offers.add(new Offer("undo_mana", "Undo " + steps.peek().label(), steps.peek().cardId(), UNDO_MANA));
            }
            String title = attackTax
                    ? "Pay " + toPay.toString(false, pool) + " to attack with " + name + attackTaxSourceNote(ability.getHostCard())
                    : "Pay " + toPay.toString(false, pool) + " for " + name;
            Object payload = offers.get(pick("pay_mana", title, offers))
                    .payload();
            if (payload == null) {
                return false;
            }
            if (payload == AUTO_PAY) {
                return ComputerUtilMana.payManaCost(toPay, ability, player, effect);
            }
            if (payload == UNDO_MANA) {
                undoPaymentStep(steps.pop(), toPay, ability);
                continue;
            }
            var before = new ManaCostBeingPaid(toPay);
            int spentBefore = ability.getPayingMana().size();
            if (payload instanceof Byte color) {
                pool.tryPayCostWithColor(color, ability, toPay, ability.getPayingMana());
                steps.push(new PaymentStep(before, spentBefore, null,
                        "floating {" + MagicColor.toShortString(color) + "}", null));
            } else {
                var mana = (SpellAbility) payload;
                activateManaSource(mana, toPay, ability);
                Card source = mana.getHostCard();
                steps.push(new PaymentStep(before, spentBefore, mana, source.getName(), cardId(source)));
            }
        }
        return true;
    }

    /**
     * One step of a person's mana payment: the cost before it, how much of the paid-for ability's spent mana came
     * before it, and the mana ability it activated, if any (null when floating mana was spent).
     */
    private record PaymentStep(ManaCostBeingPaid before, int spentBefore, SpellAbility manaAbility, String label,
            Integer cardId) {}

    /**
     * Takes back the latest step of a payment, as Forge's desktop undo does at priority: the mana it spent goes back to
     * the pool, and a mana ability that can be reversed (CR 733.1; a plain tap, not a sacrifice or one that set off a
     * trigger) is reversed, which takes its mana back out of the pool and untaps its source. Mana from one that cannot
     * be reversed stays floating. The cost goes back to what it was before the step.
     */
    private void undoPaymentStep(PaymentStep step, ManaCostBeingPaid toPay, SpellAbility paidFor) {
        var pool = player.getManaPool();
        var paying = paidFor.getPayingMana();
        var spent = paying.subList(Math.min(step.spentBefore(), paying.size()), paying.size());
        var refunded = new ArrayList<>(spent);
        spent.clear();
        pool.addMana(refunded);
        SpellAbility mana = step.manaAbility();
        if (mana != null) {
            var abilities = paidFor.getPayingManaAbilities();
            int at = abilities.lastIndexOf(mana);
            if (at >= 0) {
                abilities.remove(at);
            }
            if (mana.undo()) {
                // What the mana ability itself paid for (a filter land's mana) comes back the same way.
                new ManaRefundService(mana).refundManaPaid();
            }
            player.getGame().getStack().clearUndoStack(mana);
        }
        toPay.restore(step.before());
        player.getGame().fireEvent(
                new GameEventZone(ZoneType.Battlefield, player, EventValueChangeType.ComplexUpdate, null));
    }

    /** Forge's wording for the cost a creature pays to attack (CombatUtil), which the attack tax prompt starts with. */
    private static final String ATTACK_TAX_PROMPT = "Pay additional cost to declare ";

    /** " (Sphere of Safety)" when a static ability on the battlefield makes this creature pay to attack, or "". */
    private String attackTaxSourceNote(Card attacker) {
        Combat combat = player.getGame().getCombat();
        if (attacker == null || combat == null) {
            return "";
        }
        GameEntity defender = combat.getDefenderByAttacker(attacker);
        if (defender == null) {
            for (GameEntity candidate : combat.getDefenders()) {
                defender = candidate;
                break;
            }
        }
        if (defender == null) {
            return "";
        }
        var names = new ArrayList<String>();
        for (Card source : player.getGame().getCardsIn(ZoneType.STATIC_ABILITIES_SOURCE_ZONES)) {
            for (StaticAbility staticAbility : source.getStaticAbilities()) {
                if (staticAbility.getAttackCost(attacker, defender, List.of()) != null) {
                    names.add(ViewProjector.publicName(source));
                    break;
                }
            }
        }
        return names.isEmpty() ? "" : " (" + String.join(", ", names) + ")";
    }

    private static final Object AUTO_PAY = new Object();
    private static final Object UNDO_MANA = new Object();
    private static final Object CANCEL = new Object();
    private static final Object KEEP_TARGETS = new Object();
    private static final Object CHANGE_TARGETS = new Object();
    private static final Object FULL_CONTROL = new Object();
    private static final Object ALWAYS = new Object();
    private static final Object NEVER = new Object();

    /** The playable mana abilities of a source that can pay some part of what is still owed. */
    private List<SpellAbility> usefulManaAbilities(Card source, ManaCostBeingPaid toPay, SpellAbility paidFor) {
        var pool = player.getManaPool();
        byte canUse = 0;
        for (byte color : ManaAtom.MANATYPES) {
            if (toPay.isAnyPartPayableWith(color, pool)) {
                canUse |= color;
            }
        }
        if (toPay.isAnyPartPayableWith((byte) ManaAtom.GENERIC, pool)) {
            canUse |= (byte) ManaAtom.GENERIC;
        }
        var useful = new ArrayList<SpellAbility>();
        if (canUse == 0 || source.getController() != player) {
            return useful;
        }
        for (SpellAbility mana : source.getManaAbilities()) {
            mana.setActivatingPlayer(player);
            if (mana.canPlay(true) && mana.isManaAbilityFor(paidFor, canUse)) {
                useful.add(mana);
            }
        }
        return useful;
    }

    /** Activates one mana ability and spends what it makes on the cost, as Forge's InputPayMana does. */
    private void activateManaSource(SpellAbility mana, ManaCostBeingPaid toPay, SpellAbility paidFor) {
        var pool = player.getManaPool();
        byte canUse = 0;
        byte needed = 0;
        for (byte color : ManaAtom.MANATYPES) {
            if (toPay.isAnyPartPayableWith(color, pool)) {
                canUse |= color;
            }
            if (toPay.needsColor(color, pool)) {
                needed |= color;
            }
        }
        if (paidFor.tracksManaSpent()) {
            canUse = ColorSet.WUBRG.getColor();
            needed = 0;
        }
        ColorSet wanted = ColorSet.fromMask(needed == 0 ? canUse : needed);
        int produced = 0;
        for (byte color : ManaAtom.MANATYPES) {
            if (mana.canProduce(MagicColor.toShortString(color)) && wanted.hasAnyColor(color)) {
                produced |= color;
            }
        }
        mana.setManaExpressChoice(ColorSet.fromMask(produced));
        if (PlaySpellAbility.playSpellAbility(this, player, mana)) {
            boolean restrictionsMet = mana.getAllManaParts().stream().allMatch(part -> part.meetsManaRestrictions(paidFor));
            if (restrictionsMet) {
                pool.payManaFromAbility(paidFor, toPay, mana);
            }
        }
    }

    /** Several ways to play one card (an alternative cost, a flashback): the person picks the one to cast. */
    @Override
    public SpellAbility getAbilityToPlay(Card hostCard, List<SpellAbility> abilities, ITriggerEvent triggerEvent) {
        if (!interactive() || abilities.size() < 2) {
            return super.getAbilityToPlay(hostCard, abilities, triggerEvent);
        }
        return chooseOne("other", "other", "Play " + hostCard.getName() + " how?", abilities,
                ability -> ability.toString(), ability -> hostCard, false);
    }

    /** Kicker, buyback, entwine and the like: each optional cost is the person's to add or leave. */
    @Override
    public List<OptionalCostValue> chooseOptionalCosts(SpellAbility chosen, List<OptionalCostValue> optionalCostValues) {
        if (!interactive() || optionalCostValues.isEmpty()) {
            return super.chooseOptionalCosts(chosen, optionalCostValues);
        }
        Card host = chosen.getHostCard();
        return chooseMany("Pay an additional cost for " + host.getName() + "?", optionalCostValues, 0,
                optionalCostValues.size(), value -> value.toString(), value -> host);
    }

    /** A cost the person may decline to pay ("you may pay", an unless-cost). */
    @Override
    public boolean confirmPayment(CostPart costPart, String prompt, SpellAbility sa) {
        if (!interactive()) {
            return super.confirmPayment(costPart, prompt, sa);
        }
        String question = prompt == null ? "Pay the cost?" : prompt.replace("{0}", costPart == null ? "" : costPart.toString());
        return confirmQuestion(question, sa == null ? null : sa.getHostCard(), "Yes", "No");
    }

    /**
     * An unless-cost of life, asked about the card it concerns when the effect names one. A repeated effect (Sylvan Library)
     * moves each card in turn, so the card it is on is the last one it remembers.
     */
    private boolean confirmLifePayment(CostPart cost, SpellAbility sa) {
        Card about = sa == null || sa.getHostCard() == null ? null : lastRemembered(sa.getHostCard());
        if (about == null) {
            return confirmPayment(cost, "{0}?", sa);
        }
        return confirmQuestion(cost + " for " + ViewProjector.nameFor(about, player) + "?", about, "Pay life", "Don't pay");
    }

    private static Card lastRemembered(Card host) {
        Card last = null;
        for (Object remembered : host.getRemembered()) {
            if (remembered instanceof Card card) {
                last = card;
            }
        }
        return last;
    }

    @Override
    public boolean payCostToPreventEffect(Cost cost, SpellAbility sa, boolean alreadyPaid, FCollectionView<Player> allPayers) {
        if (!interactive()) {
            return super.payCostToPreventEffect(cost, sa, alreadyPaid, allPayers);
        }
        // An unless-cost of life ("pay 4 life or put it on top") is the seat's choice. Mana asks through the mana
        // prompt, which offers a cancel; the other parts are paid without asking, so the yes-or-no comes first here.
        var parts = cost.getCostParts();
        if (!parts.isEmpty() && parts.stream().allMatch(part -> part instanceof CostPayLife)
                && !confirmLifePayment(parts.getFirst(), sa)) {
            return false;
        }
        return PlaySpellAbility.payCostDuringAbilityResolve(this, player, cost, sa, null);
    }

    @Override
    public boolean payCostDuringRoll(Cost cost, SpellAbility sa) {
        return interactive()
                ? PlaySpellAbility.payCostDuringAbilityResolve(this, player, cost, sa, null)
                : super.payCostDuringRoll(cost, sa);
    }

    @Override
    public boolean payCombatCost(Card card, Cost cost, SpellAbility sa, String prompt) {
        return interactive()
                ? PlaySpellAbility.payCostDuringAbilityResolve(this, player, cost, sa, prompt)
                : super.payCombatCost(card, cost, sa, prompt);
    }

    /**
     * Assist (CR 702.132): the caster names another player who may help pay the generic part. The rules let the caster
     * choose no one, so the prompt offers that too. Forge also prices every playable card for the priority menu, so the
     * question is asked only while a play of this seat is really being made.
     */
    @Override
    public Player choosePlayerToAssistPayment(FCollectionView<Player> optionList, SpellAbility sa, String title, int max) {
        if (!interactive() || casting == 0 || optionList.isEmpty()) {
            return super.choosePlayerToAssistPayment(optionList, sa, title, max);
        }
        var players = new ArrayList<Player>();
        optionList.forEach(players::add);
        return chooseOne("choose_player", "choose_player", titleOr(title, "Choose a player to assist paying this spell"),
                players, Player::getName, candidate -> null, true);
    }

    /**
     * The assistant's share of an assist cost, as a number from none up to the unpaid generic. The share is paid from
     * the seat's own mana the way the auto-pay option pays it, since Forge asks this before its normal mana prompt.
     */
    @Override
    public boolean helpPayForAssistSpell(ManaCostBeingPaid cost, SpellAbility sa, int max, int requested) {
        if (!interactive() || max <= 0) {
            return super.helpPayForAssistSpell(cost, sa, max, requested);
        }
        String spell = sa == null || sa.getHostCard() == null ? "this spell"
                : ViewProjector.nameFor(sa.getHostCard(), player);
        int toPay = chooseInt("Assist " + spell + ": how much of the {" + max + "} do you pay?", 0, max);
        if (toPay <= 0) {
            return true;
        }
        ManaCostBeingPaid assistCost = new ManaCostBeingPaid(ManaCost.get(toPay));
        if (ComputerUtilMana.canPayManaCost(assistCost, sa, player, false)) {
            ComputerUtilMana.payManaCost(assistCost, sa, player, false);
            cost.decreaseGenericMana(toPay);
        }
        return true;
    }

    /** Cards paid as a cost, chosen from a list Forge hands over (exile from a graveyard or library, put on the library). */
    @Override
    public CardCollectionView chooseCardsForCost(CardCollectionView optionList, SpellAbility sa, CostPartWithList cpl,
            int amount, boolean isOptional, String prompt) {
        if (!interactive()) {
            return super.chooseCardsForCost(optionList, sa, cpl, amount, isOptional, prompt);
        }
        return pickCards(prompt, optionList, amount, amount, null, isOptional);
    }

    /** The value of X, or of a multikicker count. Null cancels the play. */
    @Override
    public Integer announceRequirements(SpellAbility ability, int min, int max, String announce) {
        if (!interactive()) {
            return super.announceRequirements(ability, min, max, announce);
        }
        Cost cost = ability.getPayCosts();
        if ("X".equals(announce) && cost != null) {
            Integer nonManaMax = cost.getMaxForNonManaX(ability, player, false);
            if (nonManaMax != null) {
                max = Math.min(max, nonManaMax);
            } else if (cost.hasXInAnyCostPart()) {
                // X paid with mana: no more than the mana this seat can still find after the rest of the cost.
                int payable = ComputerUtilMana.determineLeftoverMana(ability, player, false);
                if (payable >= min) {
                    max = Math.min(max, payable);
                }
            }
        }
        if (min > max) {
            return null;
        }
        String name = "X".equals(announce)
                ? ability.getParamOrDefault("XAnnounceTitle", announce)
                : ability.getParamOrDefault("AnnounceTitle", announce);
        String title = "Choose " + name + " for " + ability.getHostCard().getName();
        if (cost != null && cost.isMandatory() || min == max) {
            return chooseInt(title, min, max);
        }
        int top = (int) Math.min((long) max, (long) min + 50);
        var offers = new ArrayList<Offer>();
        offers.add(new Offer("decline", "Cancel", null, null));
        for (int value = min; value <= top; value++) {
            offers.add(new Offer("other", String.valueOf(value), null, value));
        }
        int choice = pick("other", title, offers);
        return choice == 0 ? null : min + choice - 1;
    }

    @Override
    public int chooseNumber(SpellAbility sa, String title, int min, int max) {
        return interactive() ? chooseInt(title, min, max) : super.chooseNumber(sa, title, min, max);
    }

    @Override
    public int chooseNumber(SpellAbility sa, String title, List<Integer> choices, Player relatedPlayer) {
        if (!interactive() || choices.isEmpty()) {
            return super.chooseNumber(sa, title, choices, relatedPlayer);
        }
        return chooseOne("other", "other", title, choices, String::valueOf, value -> null, false);
    }

    /**
     * The same number question as above, with the effect's context. Forge's AI overrides this overload separately, so
     * without this override a person would silently lose effects such as "remove up to N counters" or votes.
     */
    @Override
    public int chooseNumber(SpellAbility sa, String title, int min, int max, Map<String, Object> params) {
        return interactive() ? chooseInt(title, min, max) : super.chooseNumber(sa, title, min, max, params);
    }

    @Override
    public int chooseNumberForCostReduction(SpellAbility sa, int min, int max) {
        return interactive() ? chooseInt("How many to reduce the cost of " + sa.getHostCard().getName() + "?", min, max)
                : super.chooseNumberForCostReduction(sa, min, max);
    }

    /** A triggered ability that says "you may": the person decides whether it goes on the stack. */
    @Override
    public boolean confirmTrigger(WrappedAbility wrapper) {
        if (!interactive()) {
            return super.confirmTrigger(wrapper);
        }
        SpellAbility inner = wrapper.getWrappedAbility();
        // A trigger with a cost to pay can be declined by not paying it, so it is not asked twice.
        if (wrapper.isMandatory() || (inner.hasParam("Cost") && !"0".equals(inner.getParam("Cost")))) {
            return true;
        }
        var host = wrapper.getHostCard();
        String name = host.getName();
        Boolean remembered = alwaysAnswers.get(name);
        if (remembered != null) {
            return remembered;
        }
        var offers = List.of(
                cardOffer("confirm", "Yes", host, null),
                cardOffer("decline", "No", host, null),
                cardOffer("confirm", "Yes, every time for " + name, host, ALWAYS),
                cardOffer("decline", "No, never for " + name, host, NEVER));
        int choice = pick("confirm", "Use " + name + "'s ability? " + wrapper.getStackDescription(), offers);
        if (choice >= 2) {
            alwaysAnswers.put(name, choice == 2);
        }
        return choice == 0 || choice == 2;
    }

    @Override
    public boolean playTrigger(Card host, WrappedAbility wrapperAbility, boolean isMandatory) {
        if (!interactive()) {
            return super.playTrigger(host, wrapperAbility, isMandatory);
        }
        casting++;
        try {
            return PlaySpellAbility.playSpellAbilityNoStack(this, player, wrapperAbility, false);
        } finally {
            casting--;
        }
    }

    @Override
    public boolean playSaFromPlayEffect(SpellAbility tgtSA) {
        if (!interactive()) {
            return super.playSaFromPlayEffect(tgtSA);
        }
        casting++;
        try {
            return PlaySpellAbility.playSpellAbility(this, player, tgtSA);
        } finally {
            casting--;
        }
    }

    /** Several abilities waiting to go on the stack together: the person orders them. The first one resolves first. */
    @Override
    public List<SpellAbility> orderSimultaneousSa(List<SpellAbility> activePlayerSAs) {
        if (!interactive() || activePlayerSAs.size() < 2) {
            return super.orderSimultaneousSa(activePlayerSAs);
        }
        var remaining = new ArrayList<>(activePlayerSAs);
        var ordered = new ArrayList<SpellAbility>();
        int placed = remaining.size() - 1;
        while (remaining.size() > 1) {
            SpellAbility next = chooseOne("other", "other",
                    ordered.isEmpty() ? "Which ability resolves first?" : "Which resolves next?", remaining,
                    ability -> ability.getHostCard().getName() + ": " + ability.getStackDescription(),
                    ability -> ability.getHostCard(), false,
                    selection(ordered.size(), placed, placed, remaining.size() - 1));
            remaining.remove(next);
            ordered.add(next);
        }
        ordered.addAll(remaining);
        return ordered;
    }

    /** Puts the ordered abilities on the stack, last first; each trigger is played in the person's flow (targets, costs). */
    @Override
    public void orderAndPlaySimultaneousSa(List<SpellAbility> activePlayerSAs) {
        if (!interactive()) {
            super.orderAndPlaySimultaneousSa(activePlayerSAs);
            return;
        }
        List<SpellAbility> ordered = orderSimultaneousSa(activePlayerSAs);
        casting++;
        try {
            for (int i = ordered.size() - 1; i >= 0; i--) {
                SpellAbility next = ordered.get(i);
                if (next.isTrigger() && !next.isCopied()) {
                    PlaySpellAbility.playSpellAbility(this, player, next);
                    continue;
                }
                if (next.isCopied()) {
                    if (next.isSpell()) {
                        if (!next.getHostCard().isInZone(ZoneType.Stack)) {
                            next.setHostCard(player.getGame().getAction().moveToStack(next.getHostCard(), next));
                        } else {
                            player.getGame().getStackZone().add(next.getHostCard());
                        }
                    }
                    if (next.isMayChooseNewTargets()) {
                        next.setupNewTargets(player);
                    }
                }
                player.getGame().getStack().add(next);
            }
        } finally {
            casting--;
        }
    }

    // ---- Effects that ask for a choice ----

    @Override
    public byte chooseColor(String message, SpellAbility sa, ColorSet colors) {
        if (!interactive()) {
            return super.chooseColor(message, sa, colors);
        }
        int count = colors.countColors();
        if (count == 0) {
            return 0;
        }
        if (count == 1) {
            return colors.getColor();
        }
        return chooseColorFrom(message, new ArrayList<>(colors.getOrderedColors()));
    }

    @Override
    public byte chooseColorAllowColorless(String message, Card card, ColorSet colors) {
        if (!interactive()) {
            return super.chooseColorAllowColorless(message, card, colors);
        }
        var choices = new ArrayList<MagicColor.Color>(colors.getOrderedColors());
        if (!colors.isColorless()) {
            choices.add(MagicColor.Color.COLORLESS);
        }
        return choices.size() == 1 ? choices.get(0).getColorMask() : chooseColorFrom(message, choices);
    }

    private byte chooseColorFrom(String message, List<MagicColor.Color> choices) {
        return chooseOne("other", "other", titleOr(message, "Choose a color"), choices,
                color -> capitalized(color.getName()), color -> null, false).getColorMask();
    }

    @Override
    public ColorSet chooseColors(String message, SpellAbility sa, int min, int max, ColorSet options) {
        if (!interactive()) {
            return super.chooseColors(message, sa, min, max, options);
        }
        var picked = chooseMany(titleOr(message, "Choose colors"), new ArrayList<>(options.getOrderedColors()), min, max,
                color -> capitalized(color.getName()), color -> null);
        return ColorSet.fromEnums(picked);
    }

    /** Mana of chosen colors, one at a time: a land or an effect that adds several mana in any combination. */
    @Override
    public Map<Byte, Integer> specifyManaCombo(SpellAbility sa, ColorSet colorSet, int manaAmount, boolean different) {
        if (!interactive()) {
            return super.specifyManaCombo(sa, colorSet, manaAmount, different);
        }
        var colors = new ArrayList<MagicColor.Color>(colorSet.getOrderedColors());
        colors.remove(MagicColor.Color.COLORLESS);
        var result = new HashMap<Byte, Integer>();
        for (int i = 1; i <= manaAmount && !colors.isEmpty(); i++) {
            MagicColor.Color color = chooseOne("other", "other",
                    "Choose mana " + i + " of " + manaAmount + " for " + sa.getHostCard().getName(), colors,
                    pick -> capitalized(pick.getName()), pick -> null, false);
            result.merge(color.getColorMask(), 1, Integer::sum);
            if (different) {
                colors.remove(color);
            }
        }
        return result;
    }

    /** A creature type, a land type and the like, from the types Forge allows. */
    @Override
    public String chooseSomeType(String kindOfType, SpellAbility sa, java.util.Collection<String> validTypes, boolean isOptional) {
        if (!interactive() || validTypes.isEmpty()) {
            return super.chooseSomeType(kindOfType, sa, validTypes, isOptional);
        }
        var types = new ArrayList<>(new TreeSet<>(validTypes));
        return chooseOne("other", "other", "Choose a " + kindOfType.toLowerCase() + " type", types, type -> type,
                type -> null, isOptional);
    }

    /** A card name from a short list Forge hands over, or from the cards this seat can see when Forge allows any card. */
    @Override
    public String chooseCardName(SpellAbility sa, List<ICardFace> faces, String message) {
        if (!interactive() || faces.isEmpty()) {
            return super.chooseCardName(sa, faces, message);
        }
        var names = new TreeSet<String>();
        faces.forEach(face -> names.add(face.getName()));
        return chooseOne("other", "other", titleOr(message, "Name a card"), new ArrayList<>(names), name -> name,
                name -> null, false);
    }

    /** How many names a prompt shows before the seat searches for the rest. */
    private static final int DEFAULT_CARD_NAME_OPTIONS = 40;

    /**
     * Naming a card (Pithing Needle, Meddling Mage, Cranial Extraction) does not depend on which cards are in the match,
     * so the legal names are the whole card database's faces that pass the effect's filter. That is far more than a
     * seat view carries, so the prompt holds every name and the view shows a short default list: the names this seat
     * can already see, then its own deck's. The browser searches the rest; every name stays answerable.
     */
    @Override
    public String chooseCardName(SpellAbility sa, Predicate<ICardFace> cpp, String valid, String message) {
        if (!interactive()) {
            return super.chooseCardName(sa, cpp, valid, message);
        }
        Predicate<ICardFace> allowed = cpp == null ? face -> true : cpp;
        // With lazy card loading (the phone) only the cards read so far are loaded; the legal names are the whole database.
        StaticData.instance().ensureAllCardsLoaded();
        var legal = new TreeSet<String>();
        StaticData.instance().getCommonCards().streamAllFaces()
                .filter(allowed)
                .forEach(face -> legal.add(face.getName()));
        if (legal.isEmpty()) {
            return super.chooseCardName(sa, cpp, valid, message);
        }
        var visible = nameCandidates(allowed);
        var offers = new ArrayList<Offer>(legal.size());
        var byName = new HashMap<String, Offer>(legal.size() * 2);
        for (String name : legal) {
            Card shown = visible.get(name);
            Offer offer = shown == null
                    ? new Offer("other", name, null, name)
                    : new Offer("other", name, shown.getId(), name, shown);
            offers.add(offer);
            byName.put(name, offer);
        }
        var defaults = new ArrayList<Offer>(DEFAULT_CARD_NAME_OPTIONS);
        for (String name : visible.keySet()) {
            if (defaults.size() >= DEFAULT_CARD_NAME_OPTIONS) {
                break;
            }
            Offer offer = byName.get(name);
            if (offer != null) {
                defaults.add(offer);
            }
        }
        for (String name : match.deckCardNames(seat)) {
            if (defaults.size() >= DEFAULT_CARD_NAME_OPTIONS) {
                break;
            }
            Offer offer = byName.get(name);
            if (offer != null && !defaults.contains(offer)) {
                defaults.add(offer);
            }
        }
        int choice = match.askSearchable(seat, "other", titleOr(message, "Name a card"), offers, defaults);
        return (String) offers.get(choice).payload();
    }

    /** A search: a tutor, a fetch, a card taken from a zone. The cards found are shown, and the person takes one. */
    @Override
    public Card chooseSingleCardForZoneChange(ZoneType destination, List<ZoneType> origin, SpellAbility sa,
            CardCollection fetchList, DelayedReveal delayedReveal, String selectPrompt, boolean isOptional, Player decider) {
        if (!interactive() || fetchList.isEmpty()) {
            return super.chooseSingleCardForZoneChange(destination, origin, sa, fetchList, delayedReveal, selectPrompt,
                    isOptional, decider);
        }
        return chooseOne("choose_card", "choose_card", titleOr(selectPrompt, "Choose a card"), new ArrayList<>(fetchList),
                card -> ViewProjector.nameFor(card, player), card -> card, isOptional);
    }

    @Override
    public List<Card> chooseCardsForZoneChange(ZoneType destination, List<ZoneType> origin, SpellAbility sa,
            CardCollection fetchList, int min, int max, DelayedReveal delayedReveal, String selectPrompt, Player decider) {
        if (!interactive() || fetchList.isEmpty()) {
            return super.chooseCardsForZoneChange(destination, origin, sa, fetchList, min, max, delayedReveal, selectPrompt,
                    decider);
        }
        return pickCards(selectPrompt, fetchList, min, max, null, false);
    }

    @Override
    public CardCollectionView choosePermanentsToSacrifice(SpellAbility sa, int min, int max, CardCollectionView validTargets,
            String message) {
        return interactive() && !validTargets.isEmpty()
                ? pickCards(titleOr(message, "Choose permanents to sacrifice"), validTargets, min, max, "Sacrifice ", false)
                : super.choosePermanentsToSacrifice(sa, min, max, validTargets, message);
    }

    @Override
    public CardCollectionView choosePermanentsToDestroy(SpellAbility sa, int min, int max, CardCollectionView validTargets,
            String message) {
        return interactive() && !validTargets.isEmpty()
                ? pickCards(titleOr(message, "Choose permanents to destroy"), validTargets, min, max, "Destroy ", false)
                : super.choosePermanentsToDestroy(sa, min, max, validTargets, message);
    }

    @Override
    public CardCollectionView chooseCardsToRevealFromHand(int min, int max, CardCollectionView valid) {
        return interactive() && !valid.isEmpty()
                ? pickCards("Choose cards to reveal", valid, min, max, "Reveal ", false)
                : super.chooseCardsToRevealFromHand(min, max, valid);
    }

    /** "Discard a card of a type unless you discard N": one matching card ends it, otherwise N cards. */
    @Override
    public CardCollectionView chooseCardsToDiscardUnlessType(int min, CardCollectionView hand, String[] uTypes,
            SpellAbility sa) {
        if (!interactive() || hand.isEmpty()) {
            return super.chooseCardsToDiscardUnlessType(min, hand, uTypes, sa);
        }
        var chosen = new CardCollection();
        var remaining = new ArrayList<Card>();
        hand.forEach(remaining::add);
        while (!remaining.isEmpty() && chosen.size() < min) {
            String title = chosen.isEmpty()
                    ? "Discard a " + String.join(" or ", uTypes).toLowerCase() + " card, or " + min + " cards"
                    : "Discard " + min + " cards";
            Card card = chooseOne("choose_card", "choose_card", title, remaining, c -> "Discard " + c.getName(), c -> c,
                    false, selection(chosen.size(), min, min, remaining.size()));
            remaining.remove(card);
            chosen.add(card);
            if (chosen.size() == 1 && java.util.Arrays.stream(uTypes).anyMatch(type -> card.getType().hasStringType(type))) {
                break;
            }
        }
        return chosen;
    }

    /** Cards exiled from the graveyard to pay for Delve, up to the generic mana they cover. */
    @Override
    public CardCollectionView chooseCardsToDelve(int genericAmount, CardCollection grave) {
        if (!interactive() || costPayments == 0 || grave.isEmpty() || genericAmount <= 0) {
            return super.chooseCardsToDelve(genericAmount, grave);
        }
        return pickCostCards("Exile cards from your graveyard for delve", grave,
                Math.min(genericAmount, grave.size()),
                card -> "Exile " + ViewProjector.nameFor(card, player) + " for delve");
    }

    /**
     * One card at a time for a cost the person may pay with any number of cards. Done is always offered: delve and
     * convoke are optional, and paying fewer cards only leaves more mana to pay.
     */
    private CardCollection pickCostCards(String title, Iterable<Card> options, int max, Function<Card, String> label) {
        var remaining = new ArrayList<Card>();
        options.forEach(remaining::add);
        var chosen = new CardCollection();
        while (!remaining.isEmpty() && chosen.size() < max) {
            var offers = new ArrayList<Offer>();
            offers.add(new Offer("confirm", "Done", null, null));
            for (Card card : remaining) {
                offers.add(cardOffer("choose_card", label.apply(card), card, card));
            }
            int choice = pick("choose_card", title, offers, selection(chosen.size(), 0, max, remaining.size()));
            if (choice == 0) {
                break;
            }
            chosen.add(remaining.remove(choice - 1));
        }
        return chosen;
    }

    /**
     * Taps creatures (Convoke), artifacts (Improvise) or either (Waterbend) to pay a cost, one at a time. Each card pays
     * the shard Forge's own desktop picks for it, so the mana still owed afterwards is the same either way.
     */
    @Override
    public Map<Card, ManaCostShard> chooseCardsForConvokeOrImprovise(SpellAbility sa, ManaCost manaCost,
            CardCollectionView untappedCards, boolean artifacts, boolean creatures, Integer maxReduction) {
        if (!interactive() || costPayments == 0 || untappedCards.isEmpty()) {
            return super.chooseCardsForConvokeOrImprovise(sa, manaCost, untappedCards, artifacts, creatures, maxReduction);
        }
        String verb = artifacts ? (creatures ? "waterbend" : "improvise") : "convoke";
        String noun = artifacts ? (creatures ? "permanent" : "artifact") : "creature";
        var remaining = new ManaCostBeingPaid(manaCost);
        var available = new ArrayList<Card>();
        untappedCards.forEach(available::add);
        var chosen = new LinkedHashMap<Card, ManaCostShard>();
        int max = Math.min(manaCost.getCMC(), available.size());
        if (maxReduction != null) {
            max = Math.min(max, maxReduction);
        }
        while (!available.isEmpty() && !remaining.isPaid() && chosen.size() < max) {
            var offers = new ArrayList<Offer>();
            offers.add(new Offer("confirm", "Done", null, null));
            for (Card card : available) {
                if (canPayViaConvoke(card, remaining, artifacts)) {
                    byte color = convokeColor(card, remaining, artifacts, false);
                    ManaCostShard shard = new ManaCostBeingPaid(remaining).payManaViaConvoke(color);
                    offers.add(cardOffer("choose_card", "Tap " + ViewProjector.nameFor(card, player) + " for " + verb
                            + " (" + shard + ")", card, card));
                }
            }
            if (offers.size() == 1) {
                break;
            }
            int choice = pick("choose_card", "Tap " + noun + " for " + verb, offers,
                    selection(chosen.size(), 0, max, offers.size() - 1));
            if (choice == 0) {
                break;
            }
            Card card = (Card) offers.get(choice).payload();
            byte color = convokeColor(card, remaining, artifacts, true);
            ManaCostShard shard = remaining.payManaViaConvoke(color);
            if (shard == null) {
                // A color this card cannot pay for (only offered for multicolor cards); leave it out of the choice.
                available.remove(card);
                continue;
            }
            chosen.put(card, shard);
            available.remove(card);
        }
        return chosen;
    }

    /** Whether tapping this card could pay some part of what is still owed. */
    private static boolean canPayViaConvoke(Card card, ManaCostBeingPaid remaining, boolean artifacts) {
        byte color = artifacts ? ManaCostShard.COLORLESS.getColorMask() : card.getColor().getColor();
        return new ManaCostBeingPaid(remaining).payManaViaConvoke(color) != null;
    }

    /**
     * The color a card pays towards the cost. Improvise and waterbend pay generic mana; a convoking creature pays the
     * colors its controller picks when it has more than one color the cost still needs.
     */
    private byte convokeColor(Card card, ManaCostBeingPaid remaining, boolean artifacts, boolean ask) {
        if (artifacts) {
            return ManaCostShard.COLORLESS.getColorMask();
        }
        ColorSet colors = card.getColor();
        if (colors.isMulticolor()) {
            colors = ColorSet.fromMask(colors.getColor() & remaining.getUnpaidColors());
        }
        if (ask && colors.isMulticolor()) {
            var choices = new ArrayList<MagicColor.Color>(colors.getOrderedColors());
            if (remaining.getUnpaidShards(ManaCostShard.GENERIC) > 0) {
                choices.add(MagicColor.Color.COLORLESS);
            }
            return choices.size() == 1
                    ? choices.get(0).getColorMask()
                    : chooseColorFrom("Tap " + ViewProjector.nameFor(card, player) + " for convoke: which color?", choices);
        }
        return colors.getColor();
    }

    @Override
    public List<Card> exertAttackers(List<Card> attackers) {
        return interactive() && !attackers.isEmpty()
                ? pickCards("Exert attackers", attackers, 0, attackers.size(), "Exert ", false)
                : super.exertAttackers(attackers);
    }

    @Override
    public List<Card> enlistAttackers(List<Card> attackers) {
        return interactive() && !attackers.isEmpty()
                ? pickCards("Enlist attackers", attackers, 0, attackers.size(), "Enlist ", false)
                : super.enlistAttackers(attackers);
    }

    /** London mulligan: after keeping, the person puts the chosen number of cards from the hand on the bottom. */
    @Override
    public CardCollectionView tuckCardsViaMulligan(CardCollectionView hand, int cardsToReturn) {
        if (!interactive() || cardsToReturn <= 0 || hand.isEmpty()) {
            return super.tuckCardsViaMulligan(hand, cardsToReturn);
        }
        return pickCards("Put " + cardsToReturn + (cardsToReturn == 1 ? " card" : " cards") + " on the bottom of your library",
                hand, cardsToReturn, cardsToReturn, "Put on the bottom: ", false);
    }

    /** Opening-hand effects (a Leyline): each one the person wants to begin the game with. */
    @Override
    public List<SpellAbility> chooseSaToActivateFromOpeningHand(List<SpellAbility> usableFromOpeningHand) {
        if (!interactive() || usableFromOpeningHand.isEmpty()) {
            return super.chooseSaToActivateFromOpeningHand(usableFromOpeningHand);
        }
        return chooseMany("Begin the game with these on the battlefield?", usableFromOpeningHand, 0,
                usableFromOpeningHand.size(), ability -> ability.getHostCard().getName(), ability -> ability.getHostCard());
    }

    @Override
    public CounterType chooseCounterType(List<CounterType> options, SpellAbility sa, String prompt, Map<String, Object> params) {
        if (!interactive() || options.size() < 2) {
            return super.chooseCounterType(options, sa, prompt, params);
        }
        return chooseOne("other", "other", titleOr(prompt, "Choose a counter type"), options, CounterType::getName,
                type -> null, false);
    }

    @Override
    public String chooseKeywordForPump(List<String> keywords, SpellAbility sa, String prompt, Card tgtCard) {
        if (!interactive() || keywords.size() < 2) {
            return super.chooseKeywordForPump(keywords, sa, prompt, tgtCard);
        }
        return chooseOne("other", "other", titleOr(prompt, "Choose a keyword"), keywords, keyword -> keyword,
                keyword -> null, false);
    }

    @Override
    public String chooseProtectionType(SpellAbility sa, List<String> choices) {
        if (!interactive() || choices.size() < 2) {
            return super.chooseProtectionType(sa, choices);
        }
        return chooseOne("other", "other", "Choose a protection", choices, choice -> choice, choice -> null, false);
    }

    /** Two-way choices: heads or tails, tap or untap, play or draw. The first named is the first button. */
    @Override
    public boolean chooseBinary(SpellAbility sa, String question, BinaryChoiceType kindOfChoice, Boolean defaultVal) {
        if (!interactive()) {
            return super.chooseBinary(sa, question, kindOfChoice, defaultVal);
        }
        String[] labels = switch (kindOfChoice) {
            case HeadsOrTails -> new String[] {"Heads", "Tails"};
            case TapOrUntap -> new String[] {"Tap", "Untap"};
            case OddsOrEvens -> new String[] {"Odds", "Evens"};
            case UntapOrLeaveTapped -> new String[] {"Untap", "Leave tapped"};
            case PlayOrDraw -> new String[] {"Play", "Draw"};
            case LeftOrRight -> new String[] {"Left", "Right"};
            case AddOrRemove -> new String[] {"Add a counter", "Remove a counter"};
            case IncreaseOrDecrease -> new String[] {"Increase", "Decrease"};
        };
        return confirmQuestion(titleOr(question, "Choose"), sa == null ? null : sa.getHostCard(), labels[0], labels[1]);
    }

    /**
     * The same two-way question, with the effect's context. Forge's AI overrides this overload separately, so without
     * this override effects such as "put or remove a counter" and time travel would silently answer for a person.
     */
    @Override
    public boolean chooseBinary(SpellAbility sa, String question, BinaryChoiceType kindOfChoice, Map<String, Object> params) {
        if (!interactive()) {
            return super.chooseBinary(sa, question, kindOfChoice, params);
        }
        return chooseBinary(sa, question, kindOfChoice, (Boolean) null);
    }

    /** Two piles (Fact or Fiction): true when the person takes the first. */
    @Override
    public boolean chooseCardsPile(SpellAbility sa, CardCollectionView pile1, CardCollectionView pile2, String faceUp) {
        if (!interactive()) {
            return super.chooseCardsPile(sa, pile1, pile2, faceUp);
        }
        return confirmQuestion(titleOr(faceUp, "Choose a pile"), sa == null ? null : sa.getHostCard(),
                pileLabel("Pile 1", pile1), pileLabel("Pile 2", pile2));
    }

    /** Which of several rolled dice is discounted (Bamboozling Beeble and the like). */
    @Override
    public Integer chooseRollToIgnore(List<Integer> rolls) {
        if (!interactive() || rolls.size() < 2) {
            return super.chooseRollToIgnore(rolls);
        }
        return chooseOne("other", "other", "Choose a roll to ignore", new ArrayList<>(rolls), String::valueOf,
                value -> null, false);
    }

    /**
     * Which rolled die to exchange with a permanent's power or toughness (Vedalken Squirrel-Whacker). Null keeps the
     * roll.
     */
    @Override
    public RollDiceEffect.DieRollResult chooseRollToSwap(List<RollDiceEffect.DieRollResult> rolls) {
        if (!interactive() || rolls.isEmpty()) {
            return super.chooseRollToSwap(rolls);
        }
        var offers = new ArrayList<Offer>();
        offers.add(new Offer("decline", "Keep the roll", null, null));
        for (RollDiceEffect.DieRollResult roll : rolls) {
            offers.add(new Offer("other", "Exchange the roll of " + roll.getModifiedValue(), null, roll));
        }
        int choice = pick("other", "Exchange one of these rolls with a permanent?", offers);
        return choice == 0 ? null : (RollDiceEffect.DieRollResult) offers.get(choice).payload();
    }

    /** Whether an exchanged roll goes to power or toughness. */
    @Override
    public String chooseRollSwapValue(List<String> choices, Integer currentResult, int power, int toughness) {
        if (!interactive() || choices.isEmpty()) {
            return super.chooseRollSwapValue(choices, currentResult, power, toughness);
        }
        return chooseOne("other", "other", "Give the roll of " + currentResult + " to which stat?", choices,
                choice -> choice + (choice.equalsIgnoreCase("Power") ? " (" + power + ")"
                        : choice.equalsIgnoreCase("Toughness") ? " (" + toughness + ")" : ""),
                choice -> null, false);
    }

    /**
     * The dice a "you may reroll" effect rerolls (Monitor Monitor): any number of the results, one at a time, then a
     * confirmation. Choosing none keeps the roll, and the effect's own cost is paid afterwards.
     */
    @Override
    public List<Integer> chooseDiceToReroll(List<Integer> rolls) {
        if (!interactive() || rolls.isEmpty()) {
            return super.chooseDiceToReroll(rolls);
        }
        var remaining = new ArrayList<>(rolls);
        var chosen = new ArrayList<Integer>();
        while (!remaining.isEmpty()) {
            var offers = new ArrayList<Offer>();
            offers.add(new Offer("confirm", chosen.isEmpty() ? "Keep the rolls" : "Reroll the chosen dice", null, null));
            for (Integer roll : remaining) {
                offers.add(new Offer("other", "Reroll a " + roll, null, roll));
            }
            int choice = pick("other", "Choose dice to reroll", offers);
            if (choice == 0) {
                break;
            }
            chosen.add(remaining.remove(choice - 1));
        }
        return chosen;
    }

    /** Which rolled die an effect raises or lowers by one (Xenosquirrels, Night Shift). Null keeps the rolls. */
    @Override
    public Integer chooseRollToModify(List<Integer> rolls) {
        if (!interactive() || rolls.isEmpty()) {
            return super.chooseRollToModify(rolls);
        }
        var offers = new ArrayList<Offer>();
        offers.add(new Offer("decline", "Keep the rolls", null, null));
        for (Integer roll : rolls) {
            offers.add(new Offer("other", "Modify a roll of " + roll, null, roll));
        }
        int choice = pick("other", "Choose a roll to modify", offers);
        return choice == 0 ? null : (Integer) offers.get(choice).payload();
    }

    /**
     * The sector a creature belongs to (space sculptor, Space Beleren's loyalty abilities). For the state-based
     * assignment Forge names the creature; the effect's own choice names only the three sectors.
     */
    @Override
    public String chooseSector(Card assignee, String ai, List<String> sectors) {
        if (!interactive() || sectors.isEmpty()) {
            return super.chooseSector(assignee, ai, sectors);
        }
        String title = assignee == null ? "Choose a sector"
                : "Which sector does " + ViewProjector.nameFor(assignee, player) + " belong to?";
        return chooseOne("other", "other", title, sectors, sector -> sector, sector -> assignee, false);
    }

    @Override
    public ReplacementEffect chooseSingleReplacementEffect(List<ReplacementEffect> possibleReplacers) {
        if (!interactive() || possibleReplacers.size() < 2) {
            return super.chooseSingleReplacementEffect(possibleReplacers);
        }
        return chooseOne("other", "other", "Which replacement effect applies first?", possibleReplacers,
                effect -> effect.getHostCard().getName() + ": " + effect.getDescription(), effect -> effect.getHostCard(), false);
    }

    @Override
    public StaticAbility chooseSingleStaticAbility(List<StaticAbility> possibleStatics) {
        if (!interactive() || possibleStatics.size() < 2) {
            return super.chooseSingleStaticAbility(possibleStatics);
        }
        return chooseOne("other", "other", "Which static ability applies first?", possibleStatics,
                ability -> ability.getHostCard().getName() + ": " + ability.toString(), ability -> ability.getHostCard(), false);
    }

    @Override
    public boolean confirmReplacementEffect(ReplacementEffect replacementEffect, SpellAbility effectSA, GameEntity affected,
            String question) {
        if (!interactive()) {
            return super.confirmReplacementEffect(replacementEffect, effectSA, affected, question);
        }
        return confirmQuestion(titleOr(question, "Apply " + replacementEffect.getHostCard().getName() + "?"),
                replacementEffect.getHostCard(), "Yes", "No");
    }

    @Override
    public boolean confirmStaticApplication(Card hostCard, PlayerActionConfirmMode mode, String message, String logic) {
        return interactive()
                ? confirmQuestion(titleOr(message, "Apply " + hostCard.getName() + "?"), hostCard, "Yes", "No")
                : super.confirmStaticApplication(hostCard, mode, message, logic);
    }

    @Override
    public List<SpellAbility> chooseSpellAbilitiesForEffect(List<SpellAbility> spells, SpellAbility sa, String title, int num,
            Map<String, Object> params) {
        if (!interactive() || spells.isEmpty()) {
            return super.chooseSpellAbilitiesForEffect(spells, sa, title, num, params);
        }
        return chooseMany(titleOr(title, "Choose abilities"), spells, Math.min(num, spells.size()), num,
                spell -> spell.getHostCard().getName() + ": " + spell.getDescription(), spell -> spell.getHostCard());
    }

    @Override
    public SpellAbility chooseSingleSpellForEffect(List<SpellAbility> spells, SpellAbility sa, String title,
            Map<String, Object> params) {
        if (!interactive() || spells.size() < 2) {
            return super.chooseSingleSpellForEffect(spells, sa, title, params);
        }
        if (spells.stream().allMatch(spell -> spell.hasParam("RoomName"))) {
            // Venturing on: the rooms the current one leads to. The table shows them on the dungeon's map.
            Card dungeon = spells.get(0).getHostCard();
            var offers = new ArrayList<Offer>();
            for (SpellAbility spell : spells) {
                offers.add(new Offer("room", spell.getParam("RoomName"), null, spell));
            }
            String where = dungeon == null ? "the dungeon" : dungeon.getName();
            return (SpellAbility) offers.get(pick("room", "Venture into " + where + ": choose the next room", offers)).payload();
        }
        return chooseOne("mode", "mode", titleOr(title, "Choose one"), spells, HumanController::spellLabel,
                spell -> spell.getHostCard(), false);
    }

    /** A vote: the person casts their own. */
    @Override
    public Object vote(SpellAbility sa, String prompt, List<Object> options, ListMultimap<Object, Player> votes,
            Player forPlayer, boolean isAnonymous) {
        if (!interactive() || options.isEmpty()) {
            return super.vote(sa, prompt, options, votes, forPlayer, isAnonymous);
        }
        return chooseOne("other", "other", titleOr(prompt, "Vote"), options,
                option -> option instanceof Card card ? card.getName()
                        : option instanceof Player voter ? voter.getName() : String.valueOf(option),
                option -> option instanceof Card card ? card : null, false);
    }

    private boolean voteVisible(Object option) {
        return !(option instanceof Card card) || ViewProjector.visibleTo(card, player);
    }

    private String voteLabel(Object option) {
        if (option instanceof Card card) {
            return targetLabel(card);
        }
        if (option instanceof SpellAbility spell) {
            String description = spell.getDescription();
            return description == null || description.isBlank() ? String.valueOf(option) : description;
        }
        if (option instanceof GameEntity entity) {
            return entity.getName();
        }
        return String.valueOf(option);
    }

    private Integer voteCardId(Object option) {
        return option instanceof Card card ? cardId(card) : null;
    }

    private String pileLabel(String name, CardCollectionView pile) {
        var names = new ArrayList<String>();
        for (Card card : pile) {
            names.add(card.getOwner() == player || ViewProjector.visibleTo(card, player)
                    ? card.getName()
                    : "Hidden card");
        }
        String contents = names.isEmpty() ? "no cards" : String.join(", ", names);
        return name + " (" + pile.size() + "): " + contents;
    }

    /**
     * Names the seat can already see, each with the card it names. Public zones plus the seat's own hand; face-down
     * cards and either library are left out, the same as the seat view.
     */
    private Map<String, Card> nameCandidates(Predicate<ICardFace> cpp) {
        var candidates = new TreeMap<String, Card>();
        for (Player player : player.getGame().getPlayers()) {
            var zones = new ArrayList<ZoneType>(List.of(ZoneType.Battlefield, ZoneType.Graveyard, ZoneType.Exile,
                    ZoneType.Command, ZoneType.Stack));
            if (player == this.player) {
                zones.add(ZoneType.Hand);
            }
            for (ZoneType zone : zones) {
                for (Card card : player.getCardsIn(zone)) {
                    if (!ViewProjector.visibleTo(card, this.player) || card.getRules() == null) {
                        continue;
                    }
                    for (ICardFace face : new ICardFace[] {card.getRules().getMainPart(), card.getRules().getOtherPart()}) {
                        if (face == null || !cpp.test(face)) {
                            continue;
                        }
                        candidates.putIfAbsent(face.getName(), card);
                    }
                }
            }
        }
        return candidates;
    }

    private static String colorLabel(MagicColor.Color color) {
        String name = color.getName();
        return name.isEmpty() ? name : Character.toUpperCase(name.charAt(0)) + name.substring(1);
    }

    private static String title(String given, String fallback) {
        return given == null || given.isBlank() ? fallback : given;
    }
}
