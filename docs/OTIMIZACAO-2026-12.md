# Onda de otimização — varredura de 2026-12-12

Seis agentes DeepSeek v4.1 Flash leram o código, um por área: mesa, páginas/CSS, backend, engine, mobile e build. Os itens marcados com ✔ eu conferi no código. Os demais vieram dos agentes e ainda não foram conferidos linha a linha.

Esforço: P = pequeno, M = médio, G = grande. Impacto: A = alto, M = médio, B = baixo.

## Onda 1 — ganho alto, esforço baixo

| # | Área | O quê | Onde | Esf. | Imp. |
|---|---|---|---|---|---|
| 1 ✔ | Mobile | O `/api/cards/{id}/printings` offline responde `{printings}`, mas o contrato pede `{data}`. A inspeção de carta no deck quebra offline | `mtg-mobile/.../OfflineApi.java:95` | P | A |
| 2 ✔ | Mobile | `concede` devolve 409 quando a concessão encerra o 1v1. O contrato pede 200 | `OfflineApi.java:612-620` | P | M |
| 3 ✔ | Mobile | O download em lote baixa só `normal`, mas a mesa usa `art_crop`. "Pronto offline" é falso para as artes | `ImageDownloader.java:44-52` | P | A |
| 4 | Mobile | `/api/mobile/status` (poll a cada 4 s ou 700 ms) varre o disco de imagens e faz `stat()` por carta | `MobileApi.java:138-149` | P | A |
| 5 | Mobile | O arranque espera a sonda de rede (até cerca de 6 s) antes de carregar a WebView | `MobileApp.java:120-131` | P | A |
| 6 ✔ | Mobile | `WebView.setWebContentsDebuggingEnabled(true)` também no release | `MainActivity.java:196` | P | M |
| 7 | Mobile | Cookie regravado no SQLite (com fsync) a cada 15 s, mesmo sem mudar | `MobileApp.java:218-221` | P | M |
| 8 ✔ | Backend | `CardPrices.store` faz DELETE + INSERT por nome, sem batch nem transação | `CardPrices.java:116-126` | P | A |
| 9 ✔ | Build | Sem `server.compression` e sem `Cache-Control immutable` em `/assets/**` (cerca de 1,2 MB sem gzip) | `application.yml`, `SpaWebConfig.java` | P | A |
| 10 ✔ | Build | A stage web do Dockerfile faz `COPY . .`: arrasta `forge/` e invalida o build do Vite a cada mudança no backend | `Dockerfile:4-7` | P | A |
| 11 | Build | O job Docker do CI roda sem cache (`type=gha`) e refaz Maven e npm em todo PR | `ci.yml:52-59` | P | A |
| 12 ✔ | Build | O CI não roda `npm run check` (lint) | `ci.yml` | P | M |
| 13 | Build/Backend | Hikari no padrão (10 conexões) com virtual threads ligadas | `application*.yml` | P | M |
| 14 ✔ | Engine | `setBank` (relógio) roda antes de `writer.write`: se o journal falhar, o relógio já foi debitado | `MatchRuntime.java:767` | P | M |
| 15 | Engine | Frames publicados a cada evento sem coalescer: cerca de 10 projeções completas por turno de bot | `MatchRuntime.java:1147-1164` | P | A |
| 16 ✔ | Web (mesa) | `TableArrows` roda um rAF perpétuo com `getBoundingClientRect` enquanto há setas | `TableArrows.tsx:230-250` | P/M | A |
| 17 | Web (mesa) | `cardFromView(card)` cria um objeto novo a cada render e anula o `memo` do `ProxyCard` | `Show.tsx:1420,1436` | P | A |
| 18 | Web (mesa) | `findCard` faz varredura linear por opção de prompt e por linha de log: trocar por um `Map` memoizado | `Show.tsx:2374` | P | M |
| 19 | Web | `.wiz-glow` e `.wiz-shimmer` ficam fora dos modos de desempenho | `app.css:2538`, `performance.css` | P | M |

## Onda 2 — estrutura (médio esforço, alto impacto)

| # | Área | O quê | Onde | Esf. | Imp. |
|---|---|---|---|---|---|
| 20 ✔ | Engine | `matches` nunca remove partidas: `Game`, 64 frames e uma thread parada ficam para sempre (vazamento; OOM no celular) | `ForgeMatchEngine.java:51,101,202` | M | A |
| 21 ✔ | Engine | O log inteiro é reconstruído (regex + varredura de zonas por linha) a cada frame e para cada assento, sob o `EngineLock` | `ViewProjector.java:181-216` | M | A |
| 22 | Engine | As zonas públicas são projetadas assento × assento; dá para montar uma base pública por frame | `ViewProjector.java:95`, `ActiveEffects`, `decklist` | M/G | A |
| 23 | Engine | `PositionFeatures` usa `GameStateEvaluator`, que copia o jogo e simula combate em cada folha de rollout (bot lento) | `PositionFeatures.java:52` | M | A |
| 24 | Engine | Estourar o orçamento derruba a partida em vez de rebaixar o bot; há poucos checkpoints | `EngineLock.java:105`, `EngineBot.java` | M | A |
| 25 ✔ | Backend | Rede (Scryfall, preços) roda dentro de transação com `SELECT … FOR UPDATE` na mesa | `TableService.java:178-199` → `DeckTuner.fit` | M | A |
| 26 | Backend | Preço buscado de forma síncrona no `GET /api/decks`, sem single-flight. Passar para um job em background | `CardPrices.java:71-82` | M | A |
| 27 | Backend | N+1 no lobby (`seats` e `hostName` por mesa), multiplicado pelo SSE | `TableService.java:68-72` | M | A |
| 28 | Backend | A lista de decks roda `formatReport` do Forge por deck (serializa com as partidas) | `DeckService.java:62-71` | M | A |
| 29 | Backend | Decks públicos sem `LIMIT` | `DeckRepository.java:66-71` | M | A |
| 30 | Web (mesa) | Nada memoizado no tabuleiro (`TableCard`, `SeatField`, `StageFace`): qualquer `setBusy` re-renderiza 40 a 60 cartas | `Show.tsx`, `TableCard.tsx:80` | G | A |
| 31 ✔ | Web (mesa) | A cena 3D da masmorra ignora `data-perf` (GTAO, bloom, sombras, DPR 2, rAF sem pausa) | `dungeonScene.ts:102-145` | M | A |
| 32 ✔ | Web | `stage.css` e o CSS da mesa (cerca de 108 KB) carregam em toda rota. Mover para um chunk da rota da mesa | `app.css:2` | M | A |
| 33 | Web | Fontes Bunny (5 famílias, 19 pesos, sem `display=swap`) bloqueiam a primeira pintura. Hospedar no próprio app | `index.html:20` | M | A |
| 34 ✔ | Web | `api.scryfall.com/cards/named` usada como CDN de imagem (limite de 10 req/s; não funciona offline) | `cardArt.ts:97,101` | M | A |
| 35 | Web | O tema não muda as telas `sx-*`: 264 cores fixas em `screens.css` (`#f2c46d` × 33) | `screens.css` | M | A |
| 36 | Mobile | O índice do catálogo é montado inteiro no arranque e reconstruído a cada página de sync | `Catalog.java:48-94` | M | M/A |
| 37 | Mobile | O catálogo de 27 MB é copiado duas vezes no primeiro arranque e a cópia intermediária nunca é apagada | `AndroidPlatform.java:51-59` | P | M |
| 38 | Mobile | O cache de imagens não tem teto nem LRU | `ImageCache.java:108-123` | M | M |
| 39 | Mobile | O download sob demanda ignora o limitador de taxa e não evita baixar a mesma imagem duas vezes | `ImageCache.java:60-77` | M | M |

## Onda 3 — limpeza e manutenção

- ✔ **Código morto na web**: cerca de 1.200 linhas de mesa antiga (`OpponentSeat`, `ActionDock`, `StackOverlay`, `StageStack`, `KeywordBadges`, `LandTally`, `useShortTable`) e cerca de 1.800 linhas de painéis de deck (`ArcaneBackdrop`, `BracketGoalPanel`, `DeckCompositionPanel`, `DeckTuningGoals`, `DeckAdjustments`, `adjustDeck.ts`, `candidates.ts`).
- ✔ **`getManaForPermanent`** (`ManaPoolBar.tsx:48`): calcula regras de mana no navegador a partir do texto Oracle. Está morto, mas viola a fronteira do projeto. Apagar.
- Cerca de 24 KB de CSS morto (`.arena-*`, `.glass-*`, `.sx-glow`, `.sx-halo`…).
- ✔ A rota `/welcome` não tem link em lugar nenhum e puxa `vgpu`, um chunk de 165 KB e `sky.webp` (que também entram no APK).
- ✔ `two-card-wins.txt` (98 KB) vai para o bundle via `?raw` e acopla o front ao `backend/src`.
- `useApi` não tem cache, dedupe nem timeout. `/api/decks` é buscado de novo a cada troca de página.
- Arquivos grandes: `Show.tsx` (2.619 linhas), `HumanController` (3.183), `MatchRuntime` (1.246), `OfflineApi` (692), `DeckWizardController` (931), `ConstructedWizardController` (850).
- Ferramentas de build em `dependencies`; `vite` declarado duas vezes; nenhum `manualChunks` para `react` e `three`.
- `useMatch`: o stream não reinicia quando muda o `match_id` (risco de perder frames na segunda partida da mesma mesa).
- `setTimeout` de efeitos visuais sem limpeza; `SeatClock` recria o intervalo a cada frame; `Replay` deixa o timer ligado no fim.
- Backend: caches sem limite (`DeckTuner`, `ArchetypeCards`), `MobileReleases.latest()` com `synchronized` em volta de HTTP, `COUNT(*)` em `cards` a cada health check, busca `LOWER(name) LIKE '%q%'` sem índice, N+1 no histórico e no `journalNewMatch`.
- `docker-compose.yml`: `MaxRAMPercentage=75` sem `mem_limit`; variáveis do `.env.example` que nunca chegam ao container.
- Engine: o patch do Android quebra quando aparece um `Thread.of*`, `System.Logger` ou `getFirst()` novo. Vale adicionar um grep no CI. Também `ForgeMatchEngine.recovery` serializa todos os replays.
- Mobile: `AndroidSqlDriver.index()` faz busca linear por coluna; `seedStarterDecks` faz uma consulta por carta; SSE do proxy sem `readTimeout`; release sem R8 e assinado com a chave de debug.

## Ordem sugerida

1. **Correções de contrato no mobile** (1, 2, 3): quebram o offline hoje.
2. **Engine: vazamento e custo da projeção** (20, 21, 15, 14): é o que mais pesa no celular e no lock global.
3. **Backend: rede fora das transações e N+1** (25, 26, 8, 27, 28).
4. **Entrega web** (9, 10, 32, 33, 34): primeira carga no 4G.
5. **Mesa: memoização** (17, 18, 16, 30, 31).
6. **Limpeza de código morto**: rápida e reduz a área de manutenção para as ondas seguintes.

Toda mudança de UI precisa ser conferida no desktop e em paisagem a 844×390 e 1280×800. Toda mudança na engine ou na API precisa do mesmo ajuste no `OfflineApi` e de um novo build do `mtg-mobile` (ver AGENTS.md).
