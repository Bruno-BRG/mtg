package com.manaforge.engine.api;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Plain immutable data shared by the Forge host, the match journal and the web layer.
 * This file is the contract: change it deliberately and update docs/API.md with it.
 */
public final class EngineTypes {

    private EngineTypes() {}

    /** One line of a saved deck. Resolved to a Forge rules object by name, preferring set + collector number. */
    public record CardRef(String name, String setCode, String collectorNumber, int quantity) {}

    /**
     * Mainboard plus command zone. Sideboard and maybeboard are not sent to the engine.
     * Commander decks carry one or two commanders; constructed decks carry none.
     */
    public record DeckSpec(String name, List<CardRef> mainboard, List<CardRef> commanders) {}

    /** Every zone of a saved deck that counts toward its format. Maybeboard does not count, so it is not sent. */
    public record DeckLines(List<CardRef> mainboard, List<CardRef> sideboard, List<CardRef> commanders) {}

    /**
     * Where a deck stands in one format. format is the rules' label ("Commander", "Standard", ...).
     * cardProblems (copy limits, cards the format does not allow) come first; deckProblem (size, sideboard,
     * commander, colour identity) is only set once every card passes.
     */
    public record FormatReport(String format, List<String> cardProblems, String deckProblem) {

        public boolean legal() {
            return cardProblems.isEmpty() && deckProblem == null;
        }

        /** Every problem, card problems first. Empty when the deck is legal. */
        public List<String> problems() {
            var all = new ArrayList<>(cardProblems);
            if (deckProblem != null) {
                all.add(deckProblem);
            }
            return List.copyOf(all);
        }
    }

    /**
     * Everything needed to recreate a match deterministically: the RNG seed and both decks.
     * Seat 0 is the browser player; seat 1 is the Forge bot.
     */
    public record MatchSpec(String matchId, String tableCode, long seed, List<DeckSpec> decks) {}

    /**
     * A card as one seat may see it. Hidden cards (opponent hand, face-down cards) are never built.
     * scryfallId is null when the printing is not in the catalog. The image is loaded by that id.
     */
    public record CardView(
            int id,
            String name,
            String setCode,
            String collectorNumber,
            String scryfallId,
            String typeLine,
            boolean tapped,
            boolean faceDown,
            String stats,
            List<String> counters,
            int controllerSeat) {}

    /**
     * One player's public board plus, for the viewing seat only, its own hand.
     * Opponent hand is an empty list; handSize still reports its size.
     */
    public record PlayerView(
            int seat,
            String name,
            int life,
            int handSize,
            int librarySize,
            List<CardView> hand,
            List<CardView> battlefield,
            List<CardView> graveyard,
            List<CardView> exile,
            List<CardView> command,
            Map<String, Integer> manaPool) {}

    public record StackItem(String name, String scryfallId, String description, int controllerSeat) {}

    /**
     * One answer the seat may give. kind is one of: pass, play_land, cast, activate, target, mode,
     * choose_card, choose_player, decline, confirm, keep, mulligan, play_first, draw_first,
     * attack, no_attack, block, no_block, other.
     * cardId, when present, refers to CardView.id and lets the UI highlight the object.
     */
    public record OptionView(int id, String kind, String label, Integer cardId) {}

    /**
     * The decision the seat owes right now. revision and promptId must both be echoed on submit.
     * kind uses the same vocabulary as OptionView.kind (priority, target, mode, choose_card, mulligan,
     * play_or_draw, attackers, blockers, confirm, ...).
     */
    public record PromptView(long promptId, long revision, int seat, String kind, String title, List<OptionView> options) {}

    /**
     * status is one of: running (engine is working), waiting (a prompt is pending),
     * finished (game over), error (match stopped; see the server log).
     */
    public record MatchView(
            String matchId,
            long revision,
            int turn,
            String phase,
            int activeSeat,
            boolean finished,
            Integer winnerSeat,
            String status,
            List<PlayerView> players,
            List<StackItem> stack,
            PromptView prompt,
            String forgeRevision) {}

    /** Persisted with the match row. Decks are stored as given so the match can be replayed. */
    public record MatchRecord(
            String matchId,
            String tableCode,
            long seed,
            List<DeckSpec> decks,
            String status,
            Instant createdAt,
            String forgeRevision) {}

    /**
     * One accepted choice. optionKey is a stable textual fingerprint of the option that was offered
     * (kind + label + card id), so a replay can prove it reached the same decision.
     */
    public record JournalEntry(int seq, long promptId, int optionId, String optionKey) {}
}
