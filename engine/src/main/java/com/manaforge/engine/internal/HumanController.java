package com.manaforge.engine.internal;

import com.manaforge.engine.internal.MatchRuntime.Offer;
import forge.ai.ComputerUtil;
import forge.ai.ComputerUtilAbility;
import forge.ai.ComputerUtilCost;
import forge.ai.LobbyPlayerAi;
import forge.ai.PlayerControllerAi;
import forge.game.Game;
import forge.game.GameEntity;
import forge.game.GameObject;
import forge.game.ability.AbilityUtils;
import forge.game.card.Card;
import forge.game.card.CardCollection;
import forge.game.card.CardCollectionView;
import forge.game.combat.Combat;
import forge.game.combat.CombatUtil;
import forge.game.phase.PhaseType;
import forge.game.player.DelayedReveal;
import forge.game.player.Player;
import forge.game.spellability.AbilitySub;
import forge.game.spellability.SpellAbility;
import forge.game.zone.ZoneType;
import forge.util.collect.FCollectionView;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * The human seat's controller. Each decision that the browser can answer becomes a prompt on the match; the match
 * thread waits for the answer. Anything the browser does not offer falls back to Forge's own AI for that seat.
 * The bot never comes here; it uses PlayerControllerAi as it is.
 */
final class HumanController extends PlayerControllerAi {

    /** Payload of the "let Forge choose a play" option. It is not a spell ability. */
    private static final Object LET_FORGE_CHOOSE = new Object();
    /** Payload of the "pass turn" option. It is not a spell ability. */
    private static final Object PASS_TURN = new Object();

    private final MatchRuntime match;
    private final int seat;
    private boolean assistedCast;
    /**
     * The turn on which "pass turn" was chosen, or -1. Until this seat's next main phase, priority passes without
     * asking, except while a spell waits on the stack: then the seat is asked, so it can respond.
     */
    private int passingFrom = -1;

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
        return !match.fixture() && player.getGame() == match.game();
    }

    private boolean interactive() {
        return live() && !assistedCast;
    }

    private int pick(String kind, String title, List<Offer> offers) {
        return match.ask(seat, kind, title, offers);
    }

    /** Declaring attackers is a choice only when some creature could attack. */
    private static boolean hasAttackChoice(Combat combat) {
        return !combat.getAttackConstraints().getLegalAttackers().getLeft().isEmpty();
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

    private List<SpellAbility> deckPriority() {
        var game = player.getGame();
        if (skipsPriority(game)) {
            assistedCast = false;
            return null;
        }
        var offers = new ArrayList<Offer>();
        offers.add(new Offer("pass", "Pass priority", null, null));
        offers.add(new Offer("other", "Let Forge choose a play", null, LET_FORGE_CHOOSE));
        for (Card card : ComputerUtilAbility.getAvailableCards(game, player)) {
            if (!ViewProjector.visibleTo(card, player)) {
                continue;
            }
            for (var spell : card.getAllPossibleAbilities(player, true)) {
                if (spell.isManaAbility() || (!spell.isLandAbility() && !ComputerUtilCost.canPayCost(spell, player, false))) {
                    continue;
                }
                if (spell.usesTargeting() && spell.getMinTargets() > 0 && targets(spell).isEmpty()) {
                    continue;
                }
                offers.add(new Offer(priorityKind(spell), priorityLabel(card, spell), cardId(card), spell));
            }
        }
        if (offers.size() == 2) {
            // Nothing to play but the pass itself: the step moves on without asking the person.
            assistedCast = false;
            return null;
        }
        offers.add(new Offer("pass_turn", "Pass turn", null, PASS_TURN));
        int choice = pick("priority", "You have priority", offers);
        Object payload = offers.get(choice).payload();
        assistedCast = payload == LET_FORGE_CHOOSE;
        if (payload == PASS_TURN) {
            passingFrom = game.getPhaseHandler().getTurn();
            return null;
        }
        if (payload == null) {
            return null;
        }
        if (assistedCast) {
            return super.chooseSpellAbilityToPlay();
        }
        return List.of((SpellAbility) payload);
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
        if (assistedCast || spell.isLandAbility()) {
            return super.playChosenSpellAbility(spell);
        }
        return ComputerUtil.handlePlayingSpellAbility(player, spell, root -> {
            for (var current = root; current != null; current = current.getSubAbility()) {
                if (current.usesTargeting() && !chooseBrowserTargets(current)) {
                    break;
                }
            }
        });
    }

    private List<GameObject> targets(SpellAbility spell) {
        var candidates = new ArrayList<GameObject>(spell.getTargetRestrictions().getAllCandidates(spell));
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
                offers.add(new Offer("target", targetLabel(target), cardId(target), target));
            }
            int choice = pick("target", "Choose target for " + spell.getHostCard().getName(), offers);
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
                    ? card.getName() + " #" + card.getId()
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

    private static String priorityLabel(Card card, SpellAbility spell) {
        if (spell.isLandAbility()) {
            return "Play " + card.getName();
        }
        if (spell.isSpell()) {
            return "Cast " + card.getName() + " · " + spell.getPayCosts();
        }
        return "Activate " + card.getName() + " · " + spell.getDescription();
    }

    @Override
    public boolean chooseTargetsFor(SpellAbility spell) {
        return interactive() && spell.usesTargeting() ? chooseBrowserTargets(spell) : super.chooseTargetsFor(spell);
    }

    @Override
    public Player chooseStartingPlayer(boolean firstGame) {
        if (!interactive()) {
            return super.chooseStartingPlayer(firstGame);
        }
        var offers = List.of(
                new Offer("play_first", "Play first", null, null),
                new Offer("draw_first", "Draw first", null, null));
        return pick("play_or_draw", "Play or draw?", offers) == 0
                ? player
                : player.getGame().getNextPlayerAfter(player);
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
            int choice = pick("mode", "Choose mode for " + spell.getHostCard().getName(), offers);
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
        options.forEach(candidates::add);
        var offers = new ArrayList<Offer>();
        if (optional) {
            offers.add(new Offer("decline", "Decline", null, null));
        }
        for (T target : candidates) {
            offers.add(new Offer(entityKind(target), targetLabel(target), cardId(target), target));
        }
        int result = pick(entityPromptKind(candidates), title, offers);
        return optional && result == 0 ? null : candidates.get(result - (optional ? 1 : 0));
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
        if (!interactive() || options.isEmpty() || options.stream().anyMatch(card -> !ViewProjector.visibleTo(card, player))) {
            return super.chooseCardsForEffect(options, spell, title, min, max, optional, params);
        }
        var cards = new ArrayList<Card>();
        options.forEach(cards::add);
        var selected = new CardCollection();
        while (!cards.isEmpty() && selected.size() < max) {
            boolean canFinish = selected.size() >= min || (optional && selected.isEmpty());
            var offers = new ArrayList<Offer>();
            if (canFinish) {
                offers.add(new Offer("confirm", "Confirm cards", null, null));
            }
            for (Card card : cards) {
                offers.add(new Offer("choose_card", targetLabel(card), cardId(card), card));
            }
            int choice = pick("choose_card", title, offers);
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
        if (!live()) {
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
        if (!live() || validCards.isEmpty() || validCards.stream().anyMatch(card -> !ViewProjector.visibleTo(card, player))) {
            return super.chooseCardsToDiscardFrom(discarder, sa, validCards, min, max, delayedReveal);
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
                offers.add(new Offer("choose_card", "Discard " + card.getName(), cardId(card), card));
            }
            int choice = pick("choose_card", title, offers);
            if (canFinish && choice == 0) {
                break;
            }
            selected.add(cards.remove(choice - (canFinish ? 1 : 0)));
        }
        return selected;
    }

    @Override
    public void declareAttackers(Player attacker, Combat combat) {
        if (live() && CombatUtil.validateAttackers(combat)) {
            if (!hasAttackChoice(combat)) {
                // No creature can attack, so there is nothing to declare and nothing to ask.
                return;
            }
            var offers = List.of(
                    new Offer("attack", "Let Forge declare attackers", null, null),
                    new Offer("no_attack", "Do not attack", null, null));
            if (pick("attackers", "Declare attackers", offers) == 1) {
                return;
            }
        }
        super.declareAttackers(attacker, combat);
    }

    @Override
    public void declareBlockers(Player defender, Combat combat) {
        if (live() && CombatUtil.validateBlocks(combat, defender) == null) {
            if (!hasBlockChoice(combat, defender)) {
                // Nothing attacks, or every creature is tapped: there is no block to declare and nothing to ask.
                return;
            }
            var offers = List.of(
                    new Offer("block", "Let Forge declare blockers", null, null),
                    new Offer("no_block", "Do not block", null, null));
            if (pick("blockers", "Declare blockers", offers) == 1) {
                return;
            }
        }
        super.declareBlockers(defender, combat);
    }
}
