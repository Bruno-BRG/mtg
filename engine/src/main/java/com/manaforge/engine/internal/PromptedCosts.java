package com.manaforge.engine.internal;

import forge.ai.AiCostDecision;
import forge.game.card.Card;
import forge.game.card.CardCollection;
import forge.game.card.CardCollectionView;
import forge.game.card.CardLists;
import forge.game.card.CardPredicates;
import forge.game.cost.CostDiscard;
import forge.game.cost.CostExile;
import forge.game.cost.CostPayLife;
import forge.game.cost.CostReturn;
import forge.game.cost.CostSacrifice;
import forge.game.cost.CostTapType;
import forge.game.cost.CostUntapType;
import forge.game.cost.PaymentDecision;
import forge.game.player.Player;
import forge.game.spellability.SpellAbility;
import forge.game.zone.ZoneType;

/**
 * How a person pays the costs of a spell or ability that name cards: the sacrifice, the discard, the creatures to tap, the
 * cards to exile or return. Forge's own AI picks those for a seat that is not a person, so the person's seat asks instead.
 * A cost with nothing to choose (the card itself, the only legal cards, "all of them") is paid as the AI would, since the
 * answer is the same. Anything not listed here keeps the AI's rules, which only add numbers or use what is forced.
 */
final class PromptedCosts extends AiCostDecision {

    private final HumanController controller;

    PromptedCosts(HumanController controller, Player player, SpellAbility ability, boolean effect) {
        super(player, ability, effect);
        this.controller = controller;
    }

    /** A cost the person may walk away from, which cancels the play. A mandatory cost cannot be refused. */
    private boolean cancellable() {
        return ability.getPayCosts() == null || !ability.getPayCosts().isMandatory();
    }

    private PaymentDecision choose(String title, CardCollectionView list, int amount, String verb) {
        CardCollection chosen = controller.pickCards(title, list, amount, amount, verb, cancellable());
        return chosen == null || chosen.size() != amount ? null : PaymentDecision.card(chosen);
    }

    @Override
    public PaymentDecision visit(CostSacrifice cost) {
        String type = cost.getType();
        if (cost.payCostFromSource() || "OriginalHost".equals(type) || "All".equals(cost.getAmount())
                || type.contains("+WithDifferentNames")) {
            return super.visit(cost);
        }
        CardCollectionView list = CardLists.filter(player.getCardsIn(ZoneType.Battlefield),
                CardPredicates.canBeSacrificedBy(ability, isEffect()));
        list = CardLists.getValidCards(list, type.split(";"), player, source, ability);
        int amount = cost.getAbilityAmount(ability);
        if (amount <= 0 || list.size() <= amount) {
            return super.visit(cost);
        }
        return choose("Sacrifice " + describe(cost.getDescriptiveType(), amount), list, amount, "Sacrifice ");
    }

    @Override
    public PaymentDecision visit(CostDiscard cost) {
        String type = cost.getType();
        if (cost.payCostFromSource() || "Hand".equals(type) || "LastDrawn".equals(type) || "Random".equals(type)
                || type.contains("+WithDifferentNames") || type.contains("+WithSameName")) {
            return super.visit(cost);
        }
        CardCollectionView hand = CardLists.getValidCards(player.getCardsIn(ZoneType.Hand), type.split(";"), player,
                source, ability);
        int amount = cost.getAbilityAmount(ability);
        if (amount <= 0 || hand.size() <= amount) {
            return super.visit(cost);
        }
        return choose("Discard " + describe(cost.getDescriptiveType(), amount), hand, amount, "Discard ");
    }

    @Override
    public PaymentDecision visit(CostTapType cost) {
        String type = cost.getType();
        if ("OriginalHost".equals(type) || "Any".equals(cost.getAmount()) || type.contains(".sharesCreatureTypeWith")
                || type.contains("+withTotalPowerGE")) {
            return super.visit(cost);
        }
        CardCollection list = CardLists.getValidCards(player.getCardsIn(ZoneType.Battlefield), type.split(";"), player,
                source, ability);
        list = CardLists.filter(list, ability.isCrew() ? CardPredicates.CAN_CREW : CardPredicates.CAN_TAP);
        int amount = cost.getAbilityAmount(ability);
        if (amount <= 0 || list.size() <= amount) {
            return super.visit(cost);
        }
        return choose("Tap " + describe(cost.getDescriptiveType(), amount), list, amount, "Tap ");
    }

    @Override
    public PaymentDecision visit(CostUntapType cost) {
        CardCollection list = CardLists.getValidCards(player.getGame().getCardsIn(ZoneType.Battlefield),
                cost.getType().split(";"), player, source, ability);
        list = CardLists.filter(list, card -> card.canUntap(null, false));
        int amount = cost.getAbilityAmount(ability);
        if (amount <= 0 || list.size() <= amount) {
            return super.visit(cost);
        }
        return choose("Untap " + describe(cost.getDescriptiveType(), amount), list, amount, "Untap ");
    }

    @Override
    public PaymentDecision visit(CostReturn cost) {
        if (cost.payCostFromSource()) {
            return super.visit(cost);
        }
        CardCollectionView list = CardLists.getValidCards(player.getCardsIn(ZoneType.Battlefield),
                cost.getType().split(";"), player, source, ability);
        int amount = cost.getAbilityAmount(ability);
        if (amount <= 0 || list.size() <= amount) {
            return super.visit(cost);
        }
        return choose("Return " + describe(cost.getDescriptiveType(), amount) + " to hand", list, amount, "Return ");
    }

    /**
     * A triggered ability with a life cost says "you may pay" (Call of the Ring): the person decides each time. The trigger
     * itself is not confirmed separately because of this cost, so this is the only question. A life cost the person
     * chose by activating or casting is paid as is.
     */
    @Override
    public PaymentDecision visit(CostPayLife cost) {
        if (ability.isTrigger() && cancellable()) {
            int amount = cost.getAbilityAmount(ability);
            if (!player.canPayLife(amount, isEffect(), ability)
                    || !controller.confirmPayment(cost, "Pay " + amount + " life?", ability)) {
                return null;
            }
        }
        return super.visit(cost);
    }

    /** Exile as a cost from a zone with a plain type: the pitch spells, a graveyard spent for an ability. */
    @Override
    public PaymentDecision visit(CostExile cost) {
        String type = cost.getType();
        if (cost.payCostFromSource() || type.equals("All") || type.equals("OriginalHost") || type.contains("+with")
                || type.contains("FromTopGrave")) {
            return super.visit(cost);
        }
        CardCollection list = cost.zoneRestriction != 1
                ? new CardCollection(player.getGame().getCardsIn(cost.from))
                : new CardCollection(player.getCardsIn(cost.from));
        list = CardLists.getValidCards(list, type.split(";"), player, source, ability);
        list = CardLists.filter(list, CardPredicates.canExiledBy(ability, isEffect()));
        int amount = cost.getAbilityAmount(ability);
        if (amount <= 0 || list.size() <= amount) {
            return super.visit(cost);
        }
        return choose("Exile " + describe(cost.getDescriptiveType(), amount), list, amount, "Exile ");
    }

    private static String describe(String type, int amount) {
        return amount + " " + (type == null || type.isBlank() ? "card" : type) + (amount == 1 ? "" : "s");
    }
}
