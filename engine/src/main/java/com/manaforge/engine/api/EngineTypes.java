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

    /** One card a booster pack printed: its name and the printing Forge put in the pack. */
    public record PackCard(String name, String setCode, String collectorNumber) {}

    /** A set whose booster packs can be opened, with the day it came out (yyyy-MM-dd). */
    public record BoosterSet(String code, String name, String released) {}

    /**
     * A card Forge has a script for, as a catalog row shows it, with every printing Forge lists for it. The name is
     * the one decks use: the full "Front // Back" name of a split card, the front face's name of a two-faced card.
     * Costs are in the catalog's form ({1}{G}) and colours are W, U, B, R, G letters; both are null when empty.
     * The oracle text of a card with two faces joins them with a line holding only "—".
     */
    public record ScriptedCard(String name, String manaCost, double cmc, String typeLine, String oracleText,
            String colors, String colorIdentity, String power, String toughness, String loyalty,
            List<ScriptedPrinting> printings) {}

    /**
     * One printing of a scripted card: Forge's set code, Scryfall's code for the same set (lower case), the set's
     * name, the collector number, the rarity letter (C, U, R, M, S, L, T) and the artist.
     */
    public record ScriptedPrinting(String setCode, String scryfallSetCode, String setName, String collectorNumber,
            String rarity, String artist) {}

    /**
     * Mainboard, command zone and the one sideboard card that is the deck's companion (CR 702.139), if any.
     * The rest of the sideboard and the maybeboard are not sent to the engine. Commander decks carry one or two
     * commanders; constructed decks carry none. A companion may be null.
     */
    public record DeckSpec(String name, List<CardRef> mainboard, List<CardRef> commanders, CardRef companion) {
        /** A deck without a companion, the common case. */
        public DeckSpec(String name, List<CardRef> mainboard, List<CardRef> commanders) {
            this(name, mainboard, commanders, null);
        }
    }

    /** Every zone of a saved deck that counts toward its format. Maybeboard does not count, so it is not sent. */
    public record DeckLines(List<CardRef> mainboard, List<CardRef> sideboard, List<CardRef> commanders) {}

    /**
     * Where a deck stands in one format. format is the rules' label ("Commander", "Standard", ...).
     * cardProblems (copy limits, cards the format does not allow) come first. deckProblems (commander, deck size,
     * colour identity) are only checked once every card passes.
     */
    public record FormatReport(String format, List<String> cardProblems, List<String> deckProblems) {

        public boolean legal() {
            return cardProblems.isEmpty() && deckProblems.isEmpty();
        }

        /** Every problem, card problems first. Empty when the deck is legal. */
        public List<String> problems() {
            var all = new ArrayList<>(cardProblems);
            all.addAll(deckProblems);
            return List.copyOf(all);
        }
    }

    /** How strongly a bot seat plays, from EASY to EXPERT. */
    public enum BotLevel { EASY, MEDIUM, HARD, EXPERT }

    /**
     * One seat at the table: a person (human) or a Forge bot, with the deck it plays and the name the table shows.
     * botLevel is set for bot seats only. A bot seat journaled before levels existed has none, and replays as the
     * bot of that time played.
     */
    public record SeatSpec(String name, boolean human, DeckSpec deck, BotLevel botLevel) {

        public SeatSpec(String name, boolean human, DeckSpec deck) {
            this(name, human, deck, null);
        }
    }

    /**
     * Everything needed to recreate a match deterministically: the RNG seed and every seat, in seat order.
     * A match has two to four seats, and at least one of them is human. clockSeconds is each person's initial
     * time bank in seconds at match start; null or zero means the clock is off. It is frozen into the journal
     * header, so a table edit mid-match never changes a running match.
     */
    public record MatchSpec(String matchId, String tableCode, long seed, List<SeatSpec> seats, Integer clockSeconds) {

        public MatchSpec(String matchId, String tableCode, long seed, List<SeatSpec> seats) {
            this(matchId, tableCode, seed, seats, null);
        }
    }

    /**
     * A card as one seat may see it. Hidden cards (opponent hand, and face-down cards that seat may not look at) are
     * never built; a face-down card the seat may look at carries its front face with faceDown set.
     * scryfallId is null when the printing is not in the catalog. The image is loaded by that id.
     * oracleText, manaCost and colors are the printed face, for a proxy frame drawn from this view. Each is null when
     * the card has none (a land has no cost) and for a face-down card the seat may not look at. Colors is the catalog's
     * form, such as "W,U".
     * summoningSick is public: a creature on the battlefield that its controller has not controlled continuously since
     * their most recent turn began and that lacks haste. False in every other zone and for every non-creature.
     * attachedTo is the id of the permanent this Aura, Equipment or Fortification is attached to; null when it is attached
     * to nothing or to a player, and for every card off the battlefield. keywords are the combat keywords the card has
     * now, granted ones included (an Equipment's trample), lower case: flying, reach, trample, first_strike,
     * double_strike, deathtouch, lifelink, vigilance, haste, menace, hexproof, shroud, indestructible. Empty for a
     * face-down card the seat may not look at. commander is true for a player's commander wherever it is; the command
     * zone also holds the companion, emblems, The Ring and Forge's effect cards, so the table finds the commander by it.
     */
    public record CardView(
            int id,
            String name,
            String setCode,
            String collectorNumber,
            String scryfallId,
            String typeLine,
            boolean tapped,
            boolean summoningSick,
            boolean faceDown,
            String stats,
            List<String> counters,
            int controllerSeat,
            String oracleText,
            String manaCost,
            String colors,
            boolean goaded,
            boolean ringBearer,
            Integer attachedTo,
            List<String> keywords,
            boolean commander) {}

    /**
     * One player's public board plus, for the viewing seat only, its own hand. An opponent hand is an empty list unless
     * an effect lets the viewing seat look at it (Telepathy); handSize still reports its size. libraryTop is the top card
     * of the library when the viewing seat may look at it (Muad'Dib, Courser of Kruphix, Future Sight), and null otherwise.
     * combatLife is the life the player would have after the combat under way, with the blocks declared so far, while a
     * creature attacks them; null otherwise. It is Forge's prediction from the public board. commanderDamage lists each
     * commander that has dealt combat damage to this player; empty in a format without that rule.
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
            Map<String, Integer> manaPool,
            CardView libraryTop,
            String dungeon,
            String dungeonRoom,
            List<DungeonRoom> dungeonRooms,
            int ringLevel,
            Integer combatLife,
            List<CommanderDamage> commanderDamage) {}

    /**
     * The combat damage one commander has dealt to a player over the game. ownerSeat is the seat whose commander it is,
     * whoever controls it now. The player loses once damage reaches lethal.
     */
    public record CommanderDamage(int cardId, String name, String scryfallId, int ownerSeat, int damage, int lethal) {}

    /**
     * One room of the dungeon a player is exploring, all public: its name, what it does, and the rooms it leads to (empty
     * for the last room). The first room listed is the entrance.
     */
    public record DungeonRoom(String name, String text, List<String> next) {}

    /** kind is spell, ability (activated) or trigger; targets are the names of what it was aimed at, empty when it has none. */
    public record StackItem(String name, String scryfallId, String description, int controllerSeat, String kind,
            List<String> targets) {}

    /**
     * Table-wide states every player can see. seat is null when nobody holds the monarch or the initiative;
     * dayTime is "day", "night" or null while it is neither.
     */
    public record TableState(Integer monarchSeat, Integer initiativeSeat, String dayTime) {}

    /**
     * One attacking creature in the combat now under way. defenderSeat is the seat it attacks, or the seat that controls
     * the planeswalker or battle it attacks. defenderCardId is that planeswalker or battle, and null when the creature
     * attacks the player. blockerIds lists the creatures blocking it, empty while unblocked. damage is the combat damage
     * it deals to what it attacks if it stays unblocked; blockerDamage is the damage its blockers deal to it, 0 while
     * unblocked. Both are Forge's prediction from the public board, leaving out pumps nobody has played yet.
     */
    public record CombatLine(int attackerId, int defenderSeat, Integer defenderCardId, List<Integer> blockerIds, int damage,
            int blockerDamage) {}

    /**
     * One answer the seat may give. kind is one of: pass, pass_turn, play_land, cast, activate, target, mode,
     * choose_card, choose_player, decline, confirm, keep, mulligan, play_first, draw_first,
     * attack, no_attack, attack_pile, block, no_block, block_pile, auto_block, top, bottom, graveyard, auto_pay, pay_pool,
     * tap_mana, full_control, autopilot (a solo playtest only: the AI plays the seat until its next turn),
     * set_stop, other.
     * cardId, when present, refers to CardView.id and lets the UI highlight the object.
     * card is the card itself, for a card the seat may see only because the choice shows it to them: a card looked at
     * in a library (a dig, a search, a scry), or a revealed hand. It is set on every option that names a visible card.
     * uses lists the CardView ids of the seat's own permanents this answer would use: for auto_pay, the sources Forge's
     * auto-payer would tap. It is empty for every other option, and it is not part of the journal's option key.
     */
    public record OptionView(int id, String kind, String label, Integer cardId, CardView card, List<Integer> uses) {

        public OptionView(int id, String kind, String label, Integer cardId, CardView card) {
            this(id, kind, label, cardId, card, List.of());
        }
    }

    /**
     * The decision the seat owes right now. revision and promptId must both be echoed on submit.
     * kind uses the same vocabulary as OptionView.kind (priority, target, mode, choose_card, mulligan,
     * play_or_draw, attackers, blockers, confirm, pay_mana, ...). Only the seat that owes it has it in its view.
     * searchable marks a name prompt whose real offers are too many to send: options is a short default list and the
     * seat finds the rest through MatchEngine.searchOptions. optionCount is how many options the prompt really offers
     * (equal to options.size() when searchable is false). sourceCard is the card the decision is for (the spell or
     * ability choosing a target), as the seat sees it, or null when there is none or the seat cannot see it.
     * selection is set when this prompt is one step of a pick of several (cards to discard, targets, modes, cards to
     * order): how many are chosen already and how many must and may be. It is null for a single choice.
     * amountBounds is set when the prompt asks for one whole amount (damage to a blocker, a share of a shield):
     * the seat may type a value in [min, max] and the table submits the already-offered option for it. It is
     * display metadata only and, like the title and sourceCard, is not part of the journal's option key.
     */
    public record PromptView(long promptId, long revision, int seat, String kind, String title, List<OptionView> options,
            boolean searchable, int optionCount, CardView sourceCard, Selection selection, AmountBounds amountBounds) {

        public PromptView(long promptId, long revision, int seat, String kind, String title, List<OptionView> options,
                boolean searchable, int optionCount, CardView sourceCard, Selection selection) {
            this(promptId, revision, seat, kind, title, options, searchable, optionCount, sourceCard, selection, null);
        }
    }

    /**
     * How far a pick of several has come, so the seat can be told what is left. Each card, target or mode is its own
     * prompt; chosen counts the ones already taken in earlier prompts of the same pick. min is how many the pick needs
     * before it may end, and max how many it may take at most, or null when there is no limit. A confirm option is
     * offered once chosen reaches min.
     */
    public record Selection(int chosen, int min, Integer max) {}

    /**
     * The whole amounts a prompt offers, one option per amount from min to max in steps of step. The table may let
     * the seat type a value; it submits the offered option whose amount it is, never a number of its own.
     */
    public record AmountBounds(int min, int max, int step) {}

    /**
     * status is one of: running (engine is working), waiting (a prompt is pending),
     * finished (game over), error (match stopped; see the server log).
     * waitingSeat is the seat that owes the pending decision, whichever seat views it, or null when none is pending.
     * combat lists the attacking creatures while a combat is under way, and is empty otherwise.
     * clock is public timing state, identical in every seat's view (like life and waitingSeat): the anchor instant
     * the frame was published at and each person's bank remaining then. It carries no card information.
     */
    public record MatchView(
            String matchId,
            int seat,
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
            String forgeRevision,
            Integer waitingSeat,
            List<CombatLine> combat,
            List<LogLine> log,
            Opening opening,
            TableState table,
            List<EffectView> effects,
            List<DeckEntryView> decklist,
            ClockView clock,
            long frame) {

        public MatchView(String matchId, int seat, long revision, int turn, String phase, int activeSeat,
                boolean finished, Integer winnerSeat, String status, List<PlayerView> players, List<StackItem> stack,
                PromptView prompt, String forgeRevision, Integer waitingSeat, List<CombatLine> combat,
                List<LogLine> log, Opening opening, TableState table, List<EffectView> effects,
                List<DeckEntryView> decklist, long frame) {
            this(matchId, seat, revision, turn, phase, activeSeat, finished, winnerSeat, status, players, stack,
                    prompt, forgeRevision, waitingSeat, combat, log, opening, table, effects, decklist,
                    ClockView.disabled(), frame);
        }
    }

    /**
     * The chess clocks of the match, as the frame was published. serverNowMs is that instant in epoch millis;
     * the running seat's remainingMs is its bank then, so the table may count down locally for display only and
     * never decides expiry. Bot seats carry null remaining (no bank); when enabled is false seats is empty.
     * The owing seat's prompt itself still appears only in that seat's view.
     */
    public record ClockView(boolean enabled, long serverNowMs, List<SeatClock> seats) {

        public record SeatClock(int seat, Long remainingMs, boolean running) {}

        public static ClockView disabled() {
            return new ClockView(false, 0L, List.of());
        }
    }

    /**
     * One kind of card in the viewing seat's own deck, as the match began: how many copies it started with, and how
     * many of those are still in the library. The list is the seat's own saved deck reduced to what the match plays
     * (mainboard, command zone and companion): it tells the seat what it may still draw, never a secret about anyone
     * else, so opponent seats get an empty list.
     */
    public record DeckEntryView(String name, String scryfallId, int copies, int inLibrary) {}

    /**
     * A card the viewer can see whose abilities change the game right now, with each one in force as its rules text
     * says it: static abilities (anthems, cost changes, attack restrictions) and replacement effects (Rest in Peace,
     * prevention shields). Abilities about the card itself are left out. zone is where the card is (battlefield,
     * command, graveyard, exile, stack); cardId is its CardView id when that zone is drawn.
     */
    public record EffectView(int cardId, String name, int controllerSeat, String zone, List<String> texts) {}

    /**
     * How the first player was decided: one d20 roll per seat (ties are rolled again), the seat that won it, and the seat
     * that goes first once the winner has chosen to play or draw (null until then). Null in the view until the roll is made.
     */
    public record Opening(List<Integer> rolls, int winnerSeat, Integer firstSeat) {}

    /**
     * One line of what happened in the game (a spell cast or resolved, damage, a reveal), oldest first. Public information
     * only. cardId is the card the line is about when the viewer can still see it (so the table can show it on a hover);
     * count is how many identical lines this one stands for, 1 for an ordinary line.
     */
    public record LogLine(String type, String text, Integer cardId, int count) {

        public LogLine(String type, String text) {
            this(type, text, null, 1);
        }
    }

    /**
     * Persisted with the match row. Seats are stored as given so the match can be replayed. winnerSeat is set when the
     * match finishes with a winner; it stays null while the match runs and for a draw. clockSeconds is the frozen
     * initial bank (null when the clock was off, as for every match journaled before clocks existed).
     */
    public record MatchRecord(
            String matchId,
            String tableCode,
            long seed,
            List<SeatSpec> seats,
            String status,
            Instant createdAt,
            String forgeRevision,
            Integer winnerSeat,
            Integer clockSeconds) {

        public MatchRecord(String matchId, String tableCode, long seed, List<SeatSpec> seats, String status,
                Instant createdAt, String forgeRevision, Integer winnerSeat) {
            this(matchId, tableCode, seed, seats, status, createdAt, forgeRevision, winnerSeat, null);
        }
    }

    /**
     * One accepted choice, made by seat. optionKey is a stable textual fingerprint of the option that was offered
     * (kind + label + card id), so a replay can prove it reached the same decision. A flag-fall is journaled like
     * a concession: optionId -1 and optionKey "__timeout__". bankAfterMs is that seat's bank remaining after this
     * choice, in milliseconds (null when the clock is off or predates clocks), so a restart restores banks exactly
     * instead of recomputing wall-clock durations, which never replay.
     */
    public record JournalEntry(int seq, int seat, long promptId, int optionId, String optionKey, Long bankAfterMs) {

        public JournalEntry(int seq, int seat, long promptId, int optionId, String optionKey) {
            this(seq, seat, promptId, optionId, optionKey, null);
        }
    }
}
