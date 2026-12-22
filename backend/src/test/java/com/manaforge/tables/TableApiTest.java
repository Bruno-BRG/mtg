package com.manaforge.tables;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.containsString;

import com.fasterxml.jackson.databind.JsonNode;
import com.manaforge.engine.api.EngineExceptions.StaleChoice;
import com.manaforge.engine.api.EngineTypes.BotLevel;
import com.manaforge.engine.api.EngineTypes.CardRef;
import com.manaforge.engine.api.EngineTypes.DeckSpec;
import com.manaforge.engine.api.EngineTypes.LogLine;
import com.manaforge.engine.api.EngineTypes.MatchView;
import com.manaforge.engine.api.EngineTypes.OptionView;
import com.manaforge.engine.api.EngineTypes.SeatSpec;
import com.manaforge.engine.api.EngineTypes.TableState;
import com.manaforge.engine.api.MatchEngine;
import com.manaforge.engine.api.MatchJournal;
import com.manaforge.engine.tutorial.Tutorial;
import com.manaforge.support.ApiTest;
import com.manaforge.persistence.Times;
import com.manaforge.support.FakeMatchEngine;
import com.manaforge.web.ApiException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

class TableApiTest extends ApiTest {

    @Autowired
    private MatchJournal journal;

    @Autowired
    private IdleTables idleTables;

    @Test
    void newTablesListWithTheirSeatsAndHostName() throws Exception {
        MockHttpSession host = register("Host");
        String code = createTable(host, "Friday game");

        JsonNode table = findTable(call(get("/api/tables"), host, 200), code);

        assertThat(table.get("name").asText()).isEqualTo("Friday game");
        assertThat(table.get("starting_life").asInt()).isEqualTo(40);
        assertThat(table.get("seats")).hasSize(2);
        assertThat(table.get("host_name").asText()).isEqualTo("Host");
    }

    @Test
    void severalLobbyTablesCarryTheirOwnSeatsAndHostNames() throws Exception {
        MockHttpSession first = register("First Host");
        MockHttpSession second = register("Second Host");

        String one = createTable(first, "Lobby one");
        String two = createTable(first, "Lobby two", 4);
        String three = createTable(second, "Lobby three");
        fillWithBot(second, three, 1, 200);

        JsonNode lobby = call(get("/api/tables"), first, 200);

        JsonNode firstTable = findTable(lobby, one);
        assertThat(firstTable.at("/host_name").asText()).isEqualTo("First Host");
        assertThat(firstTable.get("seats")).hasSize(2);
        assertThat(firstTable.at("/seats/1/user_id").isNull()).isTrue();

        JsonNode secondTable = findTable(lobby, two);
        assertThat(secondTable.at("/host_name").asText()).isEqualTo("First Host");
        assertThat(secondTable.get("seats")).hasSize(4);

        JsonNode thirdTable = findTable(lobby, three);
        assertThat(thirdTable.at("/host_name").asText()).isEqualTo("Second Host");
        assertThat(thirdTable.at("/seats/1/is_bot").asBoolean()).isTrue();
        assertThat(lobby.at("/tables/0/code").asText()).isEqualTo(three);
    }

    @Test
    void theLobbyStreamTellsOpenPagesWhenATableIsCreatedOrSeatsChange() throws Exception {
        MockHttpSession watcher = register("Watcher");
        MockHttpSession host = register("Host");
        MvcResult stream = mvc.perform(get("/api/tables/stream").session(watcher))
                .andExpect(request().asyncStarted())
                .andReturn();

        String code = createTable(host, "Friday game");
        fillWithBot(host, code, 1, 200);

        String frames = stream.getResponse().getContentAsString();
        assertThat(frames).contains("event:table");
        assertThat(frames).contains("\"code\":\"" + code + "\"");
        assertThat(frames.split("event:table", -1).length - 1).isGreaterThanOrEqualTo(2);
    }

    @Test
    void theLobbyStreamIsForSignedInPeopleOnly() throws Exception {
        call(get("/api/tables/stream"), null, 401);
    }

    @Test
    void aTableHasTwoToFourSeats() throws Exception {
        MockHttpSession host = register("Host");

        JsonNode four = call(send(post("/api/tables"), Map.of("name", "Four", "max_players", 4)), host, 201);
        call(send(post("/api/tables"), Map.of("name", "Five", "max_players", 5)), host, 422);

        assertThat(four.at("/table/max_players").asInt()).isEqualTo(4);
        assertThat(call(get("/api/tables/{code}", four.at("/table/code").asText()), host, 200).get("seats")).hasSize(4);
    }

    @Test
    void hostChoosesTheDeckOfItsSeatAndFillsTheOtherWithABot() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Seats");

        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        JsonNode seats = setSeatDeck(host, code, 1, deck, 200);

        assertThat(seats.at("/seats/0/deck_id").asLong()).isEqualTo(deck);
        assertThat(seats.at("/seats/1/is_bot").asBoolean()).isTrue();
        assertThat(seats.at("/seats/1/owner_name").asText()).isIn(BotPersonas.NAMES);
        assertThat(seats.at("/seats/1/sleeve").asText()).isNotBlank();
    }

    @Test
    void aBotSeatPlaysAtTheChosenLevelAndKeepsItsDeckWhenTheLevelChanges() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Levels");
        setSeatDeck(host, code, 0, deck, 200);

        JsonNode seats = fillWithBot(host, code, 1, 200);
        assertThat(seats.at("/seats/1/bot_level").asText()).isEqualTo("medium");
        assertThat(seats.at("/seats/0/bot_level").isNull()).isTrue();
        setSeatDeck(host, code, 1, deck, 200);

        seats = call(send(post("/api/tables/{code}/seats/{seat}/bot", code, 1), Map.of("level", "Hard")), host, 200);
        assertThat(seats.at("/seats/1/bot_level").asText()).isEqualTo("hard");
        assertThat(seats.at("/seats/1/deck_id").asLong()).isEqualTo(deck);
        JsonNode refused = call(send(post("/api/tables/{code}/seats/{seat}/bot", code, 1), Map.of("level", "godlike")),
                host, 422);
        assertThat(refused.at("/errors/level").isMissingNode()).isFalse();

        startMatch(host, code, 201);
        List<SeatSpec> started = engine.started.get(0).seats();
        assertThat(started.get(0).botLevel()).isNull();
        assertThat(started.get(1).botLevel()).isEqualTo(BotLevel.HARD);
        String matchId = engine.started.get(0).matchId();
        assertThat(journal.find(matchId).orElseThrow().seats().get(1).botLevel()).isEqualTo(BotLevel.HARD);
    }

    @Test
    void aMatchJournaledBeforeBotLevelsReplaysWithTheBasicBot() throws Exception {
        MockHttpSession host = register("Host");
        String code = createTable(host, "Old match");
        String seatsJson = "[{\"name\":\"You\",\"human\":true,\"deck\":{\"name\":\"A\",\"mainboard\":[],"
                + "\"commanders\":[]}},{\"name\":\"Forge bot\",\"human\":false,\"deck\":{\"name\":\"B\","
                + "\"mainboard\":[],\"commanders\":[]}}]";
        jdbc.sql("INSERT INTO matches (match_id, table_code, seed, seats_json, status, created_at, forge_revision) "
                        + "VALUES ('m_old', :code, 1, :seats, 'finished', CURRENT_TIMESTAMP, 'b1eebd8c')")
                .param("code", code)
                .param("seats", seatsJson)
                .update();

        List<SeatSpec> seats = journal.find("m_old").orElseThrow().seats();
        assertThat(seats.get(1).human()).isFalse();
        assertThat(seats.get(1).botLevel()).isNull();
    }

    @Test
    void seatsMayUseOwnDecksOrPublicOnesButNotPrivateDecksOfOthers() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession other = register("Other");
        String card = unique("Plains");
        insertCard(card);
        long mine = importDeck(host, "Mine", card);
        long theirs = importDeck(other, "Theirs", card);
        String code = createTable(host, "Ownership");
        fillWithBot(host, code, 1, 200);

        setDeckPublic(other, theirs, false);
        setSeatDeck(host, code, 1, theirs, 403);
        setDeckPublic(other, theirs, true);
        setSeatDeck(host, code, 1, theirs, 200);
        setDeckPublic(other, theirs, false);
        setSeatDeck(host, code, 0, theirs, 403);
        setSeatDeck(host, code, 0, mine, 200);
    }

    @Test
    void aFinishedMatchKeepsItsResultOnTheTable() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Island");
        insertCard(card);
        long deck = importDeck(host, "Blue", card);
        String code = createTable(host, "Result");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);
        String matchId = engine.started.get(0).matchId();

        assertThat(call(get("/api/tables/{code}", code), host, 200).get("last_match").isNull()).isTrue();

        journal.finish(matchId, 1);

        JsonNode detail = call(get("/api/tables/{code}", code), host, 200);
        assertThat(detail.get("match_status").isNull()).isTrue();
        assertThat(detail.at("/last_match/status").asText()).isEqualTo("finished");
        assertThat(detail.at("/last_match/winner_seat").asInt()).isEqualTo(1);
        assertThat(detail.at("/last_match/winner_name").asText()).isIn(BotPersonas.NAMES);
    }

    @Test
    void aFinishedMatchIsInTheHistoryOfEachPersonWhoSatInIt() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Island");
        insertCard(card);
        long hostDeck = importDeck(host, "Blue", card);
        long guestDeck = importDeck(guest, "Green", card);
        String code = createTable(host, "Duel", 2);
        setSeatDeck(host, code, 0, hostDeck, 200);
        String token = call(get("/api/tables/{code}", code), host, 200).get("invite_token").asText();
        join(guest, code, token, 200);
        setSeatDeck(guest, code, 1, guestDeck, 200);
        startMatch(host, code, 201);
        String matchId = engine.started.get(0).matchId();

        assertThat(call(get("/api/matches"), host, 200).at("/matches/0/result").asText()).isEqualTo("in_progress");
        call(get("/api/matches/{id}", matchId), host, 409);

        journal.finish(matchId, 0);
        engine.transcript = List.of(new LogLine("information", "Host wins"), new LogLine("life", "Guest loses 20 life"));

        JsonNode mine = call(get("/api/matches"), host, 200).at("/matches/0");
        assertThat(mine.get("match_id").asText()).isEqualTo(matchId);
        assertThat(mine.get("your_seat").asInt()).isZero();
        assertThat(mine.get("result").asText()).isEqualTo("won");
        assertThat(mine.at("/seats/1/human").asBoolean()).isTrue();
        assertThat(call(get("/api/matches"), guest, 200).at("/matches/0/result").asText()).isEqualTo("lost");
        assertThat(call(get("/api/matches"), stranger, 200).get("matches").isEmpty()).isTrue();

        call(get("/api/matches/{id}", matchId), stranger, 404);
        JsonNode replay = call(get("/api/matches/{id}", matchId), guest, 200);
        assertThat(replay.at("/log").size()).isEqualTo(2);
        assertThat(replay.at("/log/1/text").asText()).isEqualTo("Guest loses 20 life");

        MvcResult text = mvc.perform(get("/api/matches/{id}/export", matchId).param("format", "txt").session(guest))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        containsString("manaforge-" + matchId + ".txt")))
                .andReturn();
        assertThat(text.getResponse().getContentAsString())
                .contains("Result: lost", "[information] Host wins", "[life] Guest loses 20 life");
        mvc.perform(get("/api/matches/{id}/export", matchId).param("format", "pdf").session(guest))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void aFinishedMatchIsWatchedAgainFromTheOwnSeatAndByLinkAsASpectator() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Trees", card);
        String code = createTable(host, "Replay table");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);
        String matchId = engine.started.get(0).matchId();
        call(get("/api/matches/{id}/replay", matchId), host, 409);
        call(get("/api/matches/{id}/replay/steps", matchId), host, 409);
        call(csrfPost("/api/matches/{id}/share", matchId), host, 409);

        journal.finish(matchId, 0);
        engine.replaySteps = List.of(
                List.of(step(matchId, 0, 1), step(matchId, MatchEngine.SPECTATOR, 1)),
                List.of(step(matchId, 0, 2), step(matchId, MatchEngine.SPECTATOR, 2)));

        call(get("/api/matches/{id}/replay", matchId), stranger, 404);
        call(get("/api/matches/{id}/replay/steps", matchId), stranger, 404);
        call(csrfPost("/api/matches/{id}/share", matchId), stranger, 404);
        JsonNode info = call(get("/api/matches/{id}/replay", matchId), host, 200);
        assertThat(info.at("/match/result").asText()).isEqualTo("won");
        assertThat(info.get("share_token").isNull()).isTrue();
        JsonNode mine = readySteps(get("/api/matches/{id}/replay/steps", matchId).session(host));
        assertThat(mine.get("steps").size()).isEqualTo(2);
        assertThat(mine.get("nodes").get(mine.at("/steps/0").asInt()).get("seat").asInt()).isZero();
        assertThat(mine.at("/turns/1/turn").asInt()).isEqualTo(2);
        assertThat(mine.at("/turns/1/chances/0").asInt()).isEqualTo(60);

        String token = call(csrfPost("/api/matches/{id}/share", matchId), host, 200).get("share_token").asText();
        assertThat(call(csrfPost("/api/matches/{id}/share", matchId), host, 200).get("share_token").asText())
                .isEqualTo(token);
        // The link opens without an account, and only the spectator's view is behind it.
        JsonNode shared = call(get("/api/replays/{token}", token), null, 200);
        assertThat(shared.at("/match/winner_seat").asInt()).isZero();
        assertThat(shared.at("/match").has("match_id")).isFalse();
        JsonNode watched = readySteps(get("/api/replays/{token}/steps", token));
        // The chances weigh the player's own hand, so they stay with the player.
        assertThat(watched.get("turns")).isEmpty();
        for (JsonNode at : watched.get("steps")) {
            assertThat(watched.get("nodes").get(at.asInt()).get("seat").asInt()).isEqualTo(MatchEngine.SPECTATOR);
        }

        call(delete("/api/matches/{id}/share", matchId).with(csrf()), stranger, 404);
        call(delete("/api/matches/{id}/share", matchId).with(csrf()), host, 204);
        call(get("/api/replays/{token}", token), null, 404);
        call(get("/api/replays/{token}/steps", token), null, 404);
    }

    private static MatchView step(String matchId, int seat, int turn) {
        return new MatchView(matchId, seat, turn, turn, "MAIN1", 0, false, null, "running", List.of(), List.of(), null,
                "test", null, List.of(), List.of(), null, new TableState(null, null, null), List.of(), List.of(), turn);
    }

    /** Asks until the replay, which is prepared in the background, is ready. */
    private JsonNode readySteps(MockHttpServletRequestBuilder request) throws Exception {
        for (int i = 0; i < 100; i++) {
            MvcResult result = mvc.perform(request).andReturn();
            if (result.getResponse().getStatus() != 202) {
                assertThat(result.getResponse().getStatus()).isEqualTo(200);
                return JSON.readTree(result.getResponse().getContentAsString());
            }
            Thread.sleep(50);
        }
        throw new AssertionError("The replay was never ready.");
    }

    @Test
    void startRefusesUnresolvedCardsBeforeTheEngineRuns() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Mystery");
        insertCard(card);
        long deck = importDeck(host, "Odd deck", card);
        String code = createTable(host, "Odd");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        catalog.missing.add(card);

        JsonNode body = startMatch(host, code, 422);

        assertThat(body.at("/unresolved/0").asText()).isEqualTo(card);
        assertThat(engine.started).isEmpty();
    }

    @Test
    void startRefusesADeckThatBreaksItsOwnFormat() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Plains");
        insertCard(card);
        long deck = importDeck(host, "Thin", card);
        String code = createTable(host, "Thin");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        catalog.deckProblems.add("should have at least 99 cards");

        JsonNode body = startMatch(host, code, 422);

        assertThat(body.at("/message").asText()).contains("should have at least 99 cards");
        assertThat(engine.started).isEmpty();
    }

    @Test
    void startNeedsEverySeatFilled() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Open seats", 3);
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);

        startMatch(host, code, 422);

        assertThat(engine.started).isEmpty();
    }

    @Test
    void hostStartsTheMatchAndOnlyTheSeatedCanSeeIt() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Start");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        // A table that is still waiting has no match: the seated host gets an empty match, not an error.
        assertThat(call(get("/api/tables/{code}/match", code), host, 200).at("/match").isNull()).isTrue();

        JsonNode started = startMatch(host, code, 201);

        String matchId = started.at("/match/match_id").asText();
        assertThat(matchId).startsWith("m_");
        assertThat(engine.started).hasSize(1);
        List<SeatSpec> seats = engine.started.get(0).seats();
        assertThat(seats.get(0).human()).isTrue();
        assertThat(seats.get(0).deck().mainboard()).hasSize(1);
        assertThat(seats.get(1).human()).isFalse();
        assertThat(call(get("/api/tables/{code}", code), host, 200).get("match_status").asText()).isEqualTo("waiting");
        assertThat(call(get("/api/tables/{code}/match", code), host, 200).at("/match/match_id").asText())
                .isEqualTo(matchId);
        call(get("/api/tables/{code}/match", code), guest, 403);
        startMatch(guest, code, 403);
    }

    @Test
    void theTutorialStartsItsOwnMatchAndStaysOutOfTheLobby() throws Exception {
        MockHttpSession learner = register("Learner");

        JsonNode table = call(csrfPost("/api/tutorial"), learner, 201).get("table");

        String code = table.get("code").asText();
        assertThat(table.get("format").asText()).isEqualTo("tutorial");
        List<SeatSpec> seats = engine.started.getLast().seats();
        assertThat(seats).hasSize(2);
        assertThat(seats.get(0).name()).isEqualTo("Learner");
        assertThat(seats.get(1).botLevel()).isEqualTo(BotLevel.EASY);
        assertThat(engine.started.getLast().seed()).isEqualTo(Tutorial.SEED);
        assertThat(call(get("/api/tables/{code}/match", code), learner, 200).at("/match/match_id").asText())
                .startsWith("m_");
        assertThat(call(get("/api/tables"), learner, 200).toString()).doesNotContain(code);

        // Starting over closes the one left open, and no ordinary table can take the tutorial's format.
        String again = call(csrfPost("/api/tutorial"), learner, 201).at("/table/code").asText();
        assertThat(again).isNotEqualTo(code);
        assertThat(call(get("/api/tables/{code}", code), learner, 200).at("/table/status").asText())
                .isEqualTo("closed");
        call(send(post("/api/tables"), Map.of("name", "Fake", "format", "Tutorial")), learner, 422);
        call(csrfPost("/api/tutorial"), null, 401);
    }

    @Test
    void theSideboardCardWithTheCompanionKeywordIsSentToTheEngine() throws Exception {
        MockHttpSession host = register("Host");
        String main = unique("Forest");
        String companion = unique("Lurrus");
        insertCard(main);
        insertCardWithKeywords(companion, "Companion,Lifelink",
                "Companion — Each permanent card in your starting deck has mana value 2 or less.");
        long deck = importDeckText(host, "Companion", "1 " + main + "\nsideboard\n1 " + companion);
        String code = createTable(host, "Companion");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);

        startMatch(host, code, 201);

        DeckSpec spec = engine.started.get(0).seats().get(0).deck();
        assertThat(spec.mainboard()).extracting(CardRef::name).containsExactly(main);
        assertThat(spec.companion()).isNotNull();
        assertThat(spec.companion().name()).isEqualTo(companion);
    }

    @Test
    void friendJoinsWithTheInviteLinkAndTheHostFillsTheRestWithBots() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        setDeckPublic(host, deck, true);
        String code = createTable(host, "Four", 4);
        setSeatDeck(host, code, 0, deck, 200);
        String token = call(get("/api/tables/{code}", code), host, 200).get("invite_token").asText();

        join(guest, code, "not-the-link", 403);
        JsonNode joined = join(guest, code, token, 200);
        assertThat(joined.at("/seats/1/owner_name").asText()).isEqualTo("Guest");
        join(guest, code, token, 409);
        setSeatDeck(host, code, 1, deck, 403);
        fillWithBot(guest, code, 2, 403);
        setSeatDeck(guest, code, 1, deck, 200);
        fillWithBot(host, code, 2, 200);
        fillWithBot(host, code, 3, 200);
        setSeatDeck(host, code, 2, deck, 200);
        setSeatDeck(host, code, 3, deck, 200);
        join(stranger, code, token, 409);

        startMatch(host, code, 201);

        List<SeatSpec> seats = engine.started.get(0).seats();
        assertThat(seats).extracting(SeatSpec::name).startsWith("Host", "Guest");
        assertThat(seats.subList(2, 4)).extracting(SeatSpec::name).allMatch(BotPersonas.NAMES::contains).doesNotHaveDuplicates();
        assertThat(seats).extracting(SeatSpec::human).containsExactly(true, true, false, false);
    }

    @Test
    void theSeatedPlayersChoicesGoFromTheirOwnSeat() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String card = unique("Mountain");
        insertCard(card);
        long deck = importDeck(host, "Red", card);
        setDeckPublic(host, deck, true);
        String code = createTable(host, "Seated");
        setSeatDeck(host, code, 0, deck, 200);
        join(guest, code, token(host, code), 200);
        setSeatDeck(guest, code, 1, deck, 200);
        startMatch(host, code, 201);

        call(send(post("/api/tables/{code}/match/choices", code),
                        Map.of("revision", 1, "prompt_id", 1, "option_id", 0)), guest, 200);

        assertThat(engine.submittedSeats).containsExactly(1);
    }

    @Test
    void aSearchablePromptIsSearchedFromTheCallersOwnSeat() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Mountain");
        insertCard(card);
        long deck = importDeck(host, "Red", card);
        setDeckPublic(host, deck, true);
        String code = createTable(host, "Searching");
        setSeatDeck(host, code, 0, deck, 200);
        join(guest, code, token(host, code), 200);
        setSeatDeck(guest, code, 1, deck, 200);
        String matchId = startMatch(host, code, 201).at("/match/match_id").asText();
        engine.searchResults = List.of(new OptionView(7, "other", "Lightning Bolt", null, null));

        JsonNode body = call(get("/api/tables/{code}/match/options", code)
                .param("prompt_id", "3").param("q", "light"), host, 200);

        assertThat(body.at("/options/0/label").asText()).isEqualTo("Lightning Bolt");
        assertThat(engine.searches).hasSize(1);
        var search = engine.searches.get(0);
        assertThat(search.matchId()).isEqualTo(matchId);
        assertThat(search.seat()).isZero();
        assertThat(search.promptId()).isEqualTo(3);
        assertThat(search.query()).isEqualTo("light");
        assertThat(search.limit()).isEqualTo(50);

        call(get("/api/tables/{code}/match/options", code).param("prompt_id", "3"), stranger, 403);

        engine.searchFailure = new StaleChoice();
        call(get("/api/tables/{code}/match/options", code).param("prompt_id", "3").param("q", "light"), host, 409);
    }

    @Test
    void anySeatedPersonMayConcedeButAStrangerMayNot() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Plains");
        insertCard(card);
        long deck = importDeck(host, "White", card);
        setDeckPublic(host, deck, true);
        String code = createTable(host, "Conceding");
        setSeatDeck(host, code, 0, deck, 200);
        join(guest, code, token(host, code), 200);
        setSeatDeck(guest, code, 1, deck, 200);
        startMatch(host, code, 201);

        call(csrfPost("/api/tables/{code}/match/concede", code), stranger, 403);
        call(csrfPost("/api/tables/{code}/match/concede", code), guest, 200);

        assertThat(engine.conceded).containsExactly(1);
    }

    @Test
    void seatsCannotChangeWhileAMatchRuns() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String card = unique("Island");
        insertCard(card);
        long deck = importDeck(host, "Blue", card);
        setDeckPublic(host, deck, true);
        String code = createTable(host, "Locked");
        setSeatDeck(host, code, 0, deck, 200);
        join(guest, code, token(host, code), 200);
        setSeatDeck(guest, code, 1, deck, 200);
        startMatch(host, code, 201);

        clearSeat(guest, code, 1, 409);
        setSeatDeck(guest, code, 1, deck, 409);
        clearSeat(host, code, 1, 409);
        join(register("Late"), code, token(host, code), 409);
    }

    @Test
    void theHostKeepsTheFirstSeatAndCanEmptyTheOthers() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String code = createTable(host, "Empty");
        join(guest, code, token(host, code), 200);

        clearSeat(host, code, 0, 409);
        clearSeat(host, code, 1, 200);
        join(guest, code, token(host, code), 200);
        clearSeat(guest, code, 1, 200);
    }

    @Test
    void rotatingTheInviteStopsTheOldLink() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String code = createTable(host, "Rotate");
        String old = token(host, code);

        String fresh = invite(host, code).get("invite_token").asText();

        assertThat(fresh).isNotEqualTo(old);
        join(guest, code, old, 403);
        join(guest, code, fresh, 200);
        assertThat(call(get("/api/tables/{code}", code), guest, 200).has("invite_token")).isFalse();
    }

    @Test
    void aFriendWithTheLinkWatchesTheMatchAsASpectatorAndCannotAct() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession friend = register("Friend");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Plains");
        insertCard(card);
        long deck = importDeck(host, "White", card);
        String code = createTable(host, "Watched");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        String matchId = startMatch(host, code, 201).at("/match/match_id").asText();
        String token = token(host, code);

        watch(stranger, code, "not-the-link", 403);
        call(get("/api/tables/{code}/match", code), friend, 403);
        JsonNode detail = watch(friend, code, token, 200);
        watch(friend, code, token, 200);
        watch(host, code, token, 409);

        assertThat(detail.get("watching").asBoolean()).isTrue();
        assertThat(detail.has("invite_token")).isFalse();
        JsonNode asHost = call(get("/api/tables/{code}", code), host, 200);
        assertThat(asHost.get("watching").asBoolean()).isFalse();
        assertThat(asHost.get("watchers")).extracting(JsonNode::asText).containsExactly("Friend");
        JsonNode view = call(get("/api/tables/{code}/match", code), friend, 200).get("match");
        assertThat(view.get("match_id").asText()).isEqualTo(matchId);
        assertThat(view.get("seat").asInt()).isEqualTo(MatchEngine.SPECTATOR);
        call(get("/api/tables/{code}/match", code), stranger, 403);

        call(send(post("/api/tables/{code}/match/choices", code), Map.of("revision", 1, "prompt_id", 1, "option_id", 0)),
                friend, 403);
        call(post("/api/tables/{code}/match/concede", code), friend, 403);
        call(send(post("/api/tables/{code}/match/emotes", code), Map.of("emote", "hello")), friend, 403);
        call(get("/api/tables/{code}/match/options?prompt_id=1", code), friend, 403);
        startMatch(friend, code, 403);
        assertThat(engine.submittedSeats).isEmpty();
        assertThat(engine.conceded).isEmpty();
    }

    @Test
    void aNewInviteLinkEndsTheWatchingAndTheStream() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession friend = register("Friend");
        String card = unique("Plains");
        insertCard(card);
        long deck = importDeck(host, "White", card);
        String code = createTable(host, "Taken back");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);
        String old = token(host, code);
        watch(friend, code, old, 200);
        MvcResult stream = mvc.perform(get("/api/tables/{code}/match/stream", code).session(friend))
                .andExpect(request().asyncStarted())
                .andReturn();

        invite(host, code);

        assertThat(stream.getAsyncResult(5_000L)).as("the open stream is refused").isInstanceOf(ApiException.class);
        assertThat(stream.getResponse().getContentAsString()).contains("\"seat\":" + MatchEngine.SPECTATOR);
        call(get("/api/tables/{code}/match", code), friend, 403);
        call(get("/api/tables/{code}/match/stream", code), friend, 403);
        assertThat(call(get("/api/tables/{code}", code), friend, 200).get("watching").asBoolean()).isFalse();
        watch(friend, code, old, 403);
    }

    @Test
    void someoneWhoWatchesMayTakeAnOpenSeatAndPlays() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession friend = register("Friend");
        String code = createTable(host, "From watching to playing");
        String token = token(host, code);
        watch(friend, code, token, 200);

        JsonNode joined = join(friend, code, token, 200);

        assertThat(joined.at("/seats/1/owner_name").asText()).isEqualTo("Friend");
        assertThat(joined.get("watching").asBoolean()).isFalse();
        assertThat(joined.get("watchers")).isEmpty();
    }

    @Test
    void secondStartWhileAMatchIsOpenIsAConflict() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Island");
        insertCard(card);
        long deck = importDeck(host, "Blue", card);
        String code = createTable(host, "Twice");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);

        startMatch(host, code, 409);

        assertThat(engine.started).hasSize(1);
    }

    @Test
    void staleChoiceIsAConflict() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Swamp");
        insertCard(card);
        long deck = importDeck(host, "Black", card);
        String code = createTable(host, "Stale");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);
        engine.submitFailure = new StaleChoice();

        call(
                send(post("/api/tables/{code}/match/choices", code),
                        Map.of("revision", 1, "prompt_id", 1, "option_id", 0)),
                host,
                409);
    }

    @Test
    void streamSendsTheViewAndEndsWhenTheMatchFinishes() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Mountain");
        insertCard(card);
        long deck = importDeck(host, "Red", card);
        String code = createTable(host, "Stream");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        String matchId = startMatch(host, code, 201).at("/match/match_id").asText();
        engine.changeOnWait = Optional.of(FakeMatchEngine.sample(matchId, 2, "finished", true));

        MvcResult async = mvc.perform(get("/api/tables/{code}/match/stream", code).session(host))
                .andExpect(request().asyncStarted())
                .andReturn();
        async.getAsyncResult(5_000L);
        String body = async.getResponse().getContentAsString();

        assertThat(body).contains("event:match").contains("\"finished\":true");
    }

    @Test
    void aSeatedPlayersEmoteReachesTheOtherSeatsMatchStream() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        MockHttpSession stranger = register("Stranger");
        String card = unique("Island");
        insertCard(card);
        long deck = importDeck(host, "Blue", card);
        setDeckPublic(host, deck, true);
        String code = createTable(host, "Emotes");
        setSeatDeck(host, code, 0, deck, 200);
        join(guest, code, token(host, code), 200);
        setSeatDeck(guest, code, 1, deck, 200);
        String matchId = startMatch(host, code, 201).at("/match/match_id").asText();
        MvcResult stream = mvc.perform(get("/api/tables/{code}/match/stream", code).session(guest))
                .andExpect(request().asyncStarted())
                .andReturn();

        call(send(post("/api/tables/{code}/match/emotes", code), Map.of("emote", "good_game")), host, 204);
        // One seat cannot flood the table, nor send anything but the table's emotes, nor can a stranger send any.
        call(send(post("/api/tables/{code}/match/emotes", code), Map.of("emote", "hello")), host, 429);
        call(send(post("/api/tables/{code}/match/emotes", code), Map.of("emote", "free text")), guest, 422);
        call(send(post("/api/tables/{code}/match/emotes", code), Map.of("emote", "hello")), stranger, 403);
        engine.changeOnWait = Optional.of(FakeMatchEngine.sample(matchId, 2, "finished", true));
        stream.getAsyncResult(5_000L);
        String body = stream.getResponse().getContentAsString();

        assertThat(body).contains("event:emote").contains("\"emote\":\"good_game\"").contains("\"seat\":0");
        assertThat(body).doesNotContain("hello").doesNotContain("free text");
    }

    @Test
    void theHostClosesATableAndItLeavesTheLobbyButKeepsItsPage() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String code = createTable(host, "Closing");
        String invite = token(host, code);

        call(csrfPost("/api/tables/{code}/close", code), guest, 403);
        call(csrfPost("/api/tables/{code}/close", code), host, 204);
        call(csrfPost("/api/tables/{code}/close", code), host, 204);

        assertThat(call(get("/api/tables"), host, 200).toString()).doesNotContain(code);
        call(get("/api/tables/{code}", code), host, 200);
        join(guest, code, invite, 409);
        fillWithBot(host, code, 1, 409);
        startMatch(host, code, 409);
    }

    @Test
    void aTableWithAPersonBesideTheHostCannotBeClosedUntilTheMatchEnds() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String card = unique("Forest");
        insertCard(card);
        long hostDeck = importDeck(host, "Green", card);
        long guestDeck = importDeck(guest, "Red", card);
        String code = createTable(host, "Busy");
        String invite = token(host, code);
        setSeatDeck(host, code, 0, hostDeck, 200);
        join(guest, code, invite, 200);
        setSeatDeck(guest, code, 1, guestDeck, 200);
        startMatch(host, code, 201);

        call(csrfPost("/api/tables/{code}/close", code), host, 409);
        assertThat(call(get("/api/tables"), host, 200).toString()).contains(code);
    }

    @Test
    void aTableWithOnlyBotsBesideTheHostClosesMidMatchAndItsMatchIsAbandoned() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Solo");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);

        call(csrfPost("/api/tables/{code}/close", code), host, 204);
        assertThat(call(get("/api/tables"), host, 200).toString()).doesNotContain(code);
        String status = jdbc.sql("SELECT status FROM matches WHERE table_code = :code")
                .param("code", code)
                .query(String.class)
                .single();
        assertThat(status).isEqualTo("abandoned");
    }

    @Test
    void anIdleTableIsClosedAndItsOpenMatchAbandoned() throws Exception {
        MockHttpSession host = register("Host");
        MockHttpSession guest = register("Guest");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        setDeckPublic(host, deck, true);
        String idle = createTable(host, "Forgotten");
        setSeatDeck(host, idle, 0, deck, 200);
        join(guest, idle, token(host, idle), 200);
        setSeatDeck(guest, idle, 1, deck, 200);
        startMatch(host, idle, 201);
        String busy = createTable(host, "Busy");
        backdate(idle, Duration.ofHours(3));
        backdate(busy, Duration.ofHours(3));
        fillWithBot(host, busy, 1, 200);

        idleTables.closeIdleBefore(Times.utcNow().minusHours(2));

        String lobby = call(get("/api/tables"), host, 200).toString();
        assertThat(lobby).doesNotContain(idle).contains(busy);
        assertThat(matchStatus(idle)).isEqualTo("abandoned");
        call(get("/api/tables/{code}", idle), host, 200);
    }

    @Test
    void aChoiceInTheMatchKeepsTheTableOpen() throws Exception {
        MockHttpSession host = register("Host");
        String card = unique("Forest");
        insertCard(card);
        long deck = importDeck(host, "Green", card);
        String code = createTable(host, "Playing");
        setSeatDeck(host, code, 0, deck, 200);
        fillWithBot(host, code, 1, 200);
        setSeatDeck(host, code, 1, deck, 200);
        startMatch(host, code, 201);
        backdate(code, Duration.ofHours(3));

        call(send(post("/api/tables/{code}/match/choices", code),
                        Map.of("revision", 1, "prompt_id", 1, "option_id", 0)), host, 200);
        idleTables.closeIdleBefore(Times.utcNow().minusHours(2));

        assertThat(call(get("/api/tables"), host, 200).toString()).contains(code);
        assertThat(matchStatus(code)).isNotEqualTo("abandoned");
    }

    private JsonNode watch(MockHttpSession session, String code, String token, int expected) throws Exception {
        return call(send(post("/api/tables/{code}/watch", code), Map.of("invite_token", token)), session, expected);
    }

    private void backdate(String code, Duration age) {
        jdbc.sql("UPDATE game_tables SET updated_at = :at WHERE code = :code")
                .param("at", Times.utcNow().minus(age))
                .param("code", code)
                .update();
    }

    private String matchStatus(String code) {
        return jdbc.sql("SELECT status FROM matches WHERE table_code = :code")
                .param("code", code)
                .query(String.class)
                .single();
    }

    private String token(MockHttpSession host, String code) throws Exception {
        return call(get("/api/tables/{code}", code), host, 200).get("invite_token").asText();
    }

    private static JsonNode findTable(JsonNode envelope, String code) {
        for (JsonNode table : envelope.get("tables")) {
            if (table.get("code").asText().equals(code)) {
                return table;
            }
        }
        throw new AssertionError("Table " + code + " is not listed.");
    }
}
