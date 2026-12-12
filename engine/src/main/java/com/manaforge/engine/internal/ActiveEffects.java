package com.manaforge.engine.internal;

import com.manaforge.engine.api.EngineTypes.EffectView;
import forge.game.CardTraitBase;
import forge.game.Game;
import forge.game.card.Card;
import forge.game.player.Player;
import forge.game.replacement.ReplacementEffect;
import forge.game.staticability.StaticAbility;
import forge.game.zone.ZoneType;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.ToIntFunction;
import java.util.regex.Pattern;

/**
 * What is changing the game right now, as the cards a seat can see state it: static abilities in force (an anthem, a
 * cost change, "creatures can't attack you unless"), and replacement effects in force (Rest in Peace, a prevention
 * shield). Forge decides whether each one applies now, with the checks it runs itself; the table only lists them.
 * An ability that is only about its own card ("CARDNAME can't block", "enters tapped") is left out: the card shows it.
 * <p>
 * The list is the same for every viewer except for face-down sources, which are always left out, so one projection
 * round computes it once and each seat only filters it.
 */
final class ActiveEffects {

    /** Parameters that name what an ability applies to. "Card.Self" in any of them makes it about its own card. */
    private static final List<String> SUBJECTS = List.of("Affected", "ValidCard", "ValidAttacker", "ValidBlocker");
    /** Card ids in Forge's text, such as "(35)": a player cannot use them. */
    private static final Pattern CARD_ID = Pattern.compile("\\s*\\(\\d+\\)");

    private ActiveEffects() {}

    /** One effect in force, with its source kept so a viewer can still be checked against it. */
    record Candidate(Card card, EffectView view) {}

    /** The effects in force this round, computed once. A face-down source never lists: its text is not public. */
    static List<Candidate> list(Game game, ToIntFunction<Player> seatOf) {
        var effects = new ArrayList<Candidate>();
        for (Card card : game.getCardsIn(ZoneType.STATIC_ABILITIES_SOURCE_ZONES)) {
            if (card.isFaceDown()) {
                continue;
            }
            var texts = new ArrayList<String>();
            for (StaticAbility ability : card.getStaticAbilities()) {
                if (!ability.isCharacteristicDefining() && !aboutItself(ability) && ability.checkConditions()) {
                    add(texts, ability.toString());
                }
            }
            for (ReplacementEffect effect : card.getReplacementEffects()) {
                if (!effect.isSecondary() && !aboutItself(effect) && effect.zonesCheck(game.getZoneOf(card))
                        && effect.requirementsCheck(game)) {
                    add(texts, effect.getDescription());
                }
            }
            if (!texts.isEmpty()) {
                var zone = game.getZoneOf(card);
                effects.add(new Candidate(card, new EffectView(card.getId(), card.getName(),
                        seatOf.applyAsInt(card.getController()),
                        zone == null ? "battlefield" : zone.getZoneType().name().toLowerCase(Locale.ROOT),
                        List.copyOf(texts))));
            }
        }
        return List.copyOf(effects);
    }

    /** The effects in force as one viewer reads them. */
    static List<EffectView> of(Game game, Player viewer, ToIntFunction<Player> seatOf) {
        var effects = new ArrayList<EffectView>();
        for (Candidate candidate : list(game, seatOf)) {
            if (ViewProjector.visibleTo(candidate.card(), viewer)) {
                effects.add(candidate.view());
            }
        }
        return List.copyOf(effects);
    }

    private static boolean aboutItself(CardTraitBase trait) {
        for (String key : SUBJECTS) {
            String subject = trait.getParam(key);
            if (subject != null && subject.startsWith("Card.Self")) {
                return true;
            }
        }
        return false;
    }

    private static void add(List<String> texts, String text) {
        String plain = text == null ? "" : CARD_ID.matcher(text).replaceAll("").strip();
        if (!plain.isEmpty() && !texts.contains(plain)) {
            texts.add(plain);
        }
    }
}
