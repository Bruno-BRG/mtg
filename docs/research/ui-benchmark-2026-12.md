# Benchmark de interface: Arena, MTGO, Master Duel e Duel Links × ManaForge

Pesquisa de dezembro de 2026. Fontes: fórum oficial de feedback do Arena, guias (Draftsim, MTGA Zone, Hipsters of the Coast), páginas oficiais do MTGO, notas de atualização do Master Duel (YGOrganization, Game8, MP1st), discussões da Steam e do Duelists Unite, e reviews (PC Gamer, Pocket Gamer, Cubed3, PhoneArena, TheGamer, Gamepur, Nintendo Life). A busca no Reddit não retornou nada diretamente. As reclamações vêm sobretudo do fórum da Wizards e da Steam, que costumam ser posts individuais e muitas vezes sem data. Trate cada item como “o que jogadores relatam”, não como pesquisa quantitativa.

Legenda do veredito: **Manter** (o nosso já está bom), **Ajustar** (temos, mas dá para melhorar), **Adicionar** (não temos), **Evitar** (algo que eles fazem e que não devemos copiar).

---

## 1. Resumo: o que vale fazer primeiro

| # | O que | Por quê | Onde mexe | Esforço |
|---|---|---|---|---|
| 1 | Emotes que chegam ao oponente + botão de silenciar | Hoje o emote só aparece na sua tela (`sendEmote` não chama o servidor). No Arena, silenciar o oponente em 2 cliques é o que torna os emotes aceitáveis | backend (evento da mesa) + `StageMenu`/placa do oponente | M |
| 2 | Stops que persistem e “sempre passar para este gatilho” | A maior dor do Arena é passar ou parar na hora errada. O MTGO resolve com auto-yield por habilidade (clique direito na pilha) e teclas de yield | cliente (auto-pass já existe) + persistência por usuário | M |
| 3 | Desfazer pagamento de mana antes de confirmar (Z) | É uma das coisas mais usadas do Arena (Z desfaz toques de terreno e tesouro). As reclamações do auto-tap mostram que o jogador quer corrigir o pagamento | engine (o Forge tem undo de habilidades de mana) + tecla Z | M/G |
| 4 | Prévia dos terrenos que o “pagar automático” vai virar | No Arena o auto-tap vira os terrenos “errados” e a dica da comunidade é conferir antes de confirmar | engine expõe a solução de pagamento, o cliente destaca | M |
| 5 | Relógio de turno com banco de tempo (só PvP) | O Arena tem corda + extensões, mas reclamam de *roping* (gastar o tempo de propósito). Pedem banco de tempo | backend/engine | G |
| 6 | Painel “efeitos ativos” (o “!” do Master Duel) | O Master Duel adicionou em 2025 uma lista de cartas que restringem ações ou afetam o duelo. Em Commander isso é ouro | engine expõe efeitos estáticos/contínuos; o cliente lista | M |
| 7 | Velocidade de animação + “pular animações repetidas” | Master Duel: muita reclamação de lentidão e elogio a poder pular. Hoje temos Full/Subtle/Still, que é intensidade, não velocidade | cliente | P |
| 8 | Log agrupado (vários cards movidos juntos = uma linha) | Melhoria explícita do Master Duel (mai/2024) | cliente (`LogChip`) ou engine | P |
| 9 | Ver a lista do próprio deck durante a partida | Master Duel 2.01 adicionou “checar deck no duelo”. Não é informação oculta: é a lista que você montou, menos o que já está visível | cliente (já temos o deck) | P |
| 10 | Atribuição de dano com números digitáveis | No mobile do Arena não dá para digitar o dano por bloqueador e isso gera reclamação | cliente (prompt de dano) | P/M |

P = pequeno, M = médio, G = grande.

---

## 2. Jogo a jogo

### 2.1 MTG Arena

**O que elogiam**
- **Informação gráfica, sem pop-ups.** Desde o beta é elogiado por mostrar o estado do jogo visualmente, sem janelas e áreas de chat brancas como o MTGO.
- **Qualidade de vida em geral, principalmente o auto-tap** (blog de 2021: “so many quality of life improvements over MTGO”).
- **Atalhos de teclado**: Space passa / avança, Enter passa até haver algo a responder, Shift+Enter passa o turno, Ctrl dá controle total na fase, Ctrl+Shift trava o controle total, Z desfaz ações de mana, Q,Q flutua toda a mana.
- **Zoom automático da carta quando ela vai para a pilha.**
- **Fluidez**: o jogo só para quando você tem jogada disponível, o que deixa as partidas rápidas.
- **Silenciar o oponente** em dois cliques (avatar → Mute).
- **Timer generoso**: alguns defendem que ele permite atender algo fora do jogo ou ler cartas que você nunca viu.

**O que criticam**
- **Passar/parar na hora errada.** Auto-pass que não funciona no turno do oponente; “end turn” que pula o combate e a segunda fase principal; Full Control que se desliga sozinho; pedidos de stop em toda janela de instantâneo para jogar de controle. O Full Control é descrito como “gambiarra pouco intuitiva”.
- **Blefe impossível**: como o jogo só para quando você tem jogada, a pausa entrega que você tem algo. Para blefar, é preciso colocar stops à mão em cada fase, e eles somem depois do turno.
- **Stops pouco claros para novatos** (laranja no seu turno, azul no do oponente).
- **Auto-tap vira os terrenos errados**: ignora a seleção manual, vira criatura de mana em vez de terreno, deixa as cores erradas. Há posts pedindo para remover o recurso.
- **Tabuleiro ilegível**: fileira de criaturas mais larga que a tela, marcadores +1/+1 “escorrendo” para fora da tela, botão de Undo em cima de artefatos e encantamentos, comandantes presos na área da pilha no Brawl.
- **Combate**: no mobile não dá para arrastar o bloqueador; nem sempre fica claro qual bloqueador está em qual atacante; não dá para digitar o dano por bloqueador; impossível distinguir duas cartas de mesmo nome ao ordenar bloqueadores.
- **Corda/roping**: quem está perdendo gasta o tempo só para irritar. Pedem banco de tempo; outros relatam o relógio correndo no turno do oponente.
- **Emotes tóxicos**: “Hello!” em spam, “Good game” antes da hora; pedido para remover emotes de deboche; pedido para desligar os sons de interação do oponente.
- **Mobile**: bugs e interface consideradas inaceitáveis; seleção de cartas pior porque a distância entre cartas e tabuleiro é pequena.
- **Sem multiplayer** (nada de Commander de 4).

### 2.2 Magic: The Gathering Online (MTGO)

**O que elogiam**
- **Controle total.** A falta de automação obriga o jogador a aprender o jogo; jogadores experientes acham que o Arena causa misplays por automatizar demais.
- **Yields poderosos**: F6 pula todos os stops do turno (mas ainda para na declaração de atacantes do seu turno); “Yield Until Next End Step”; **clique direito numa habilidade na pilha para auto-yield até o fim do turno**; uma tecla limpa todos os auto-yields. Jogadores contam que usam F6 o tempo todo no começo do jogo.
- **Customização de interface e atalhos para usuários avançados** (pitch dos próprios desenvolvedores).
- **Multiplayer/Commander e pool de cartas completo.**
- **Coleção negociável** (não se aplica a nós).

**O que criticam**
- **Interface datada e travada**, com janelas, chat branco e muitos bugs ao longo da vida do cliente.
- **Atalhos confusos**: a própria documentação numera as teclas de forma inconsistente.
- **Auto-yield em excesso corta respostas**, a ponto de jogadores irem para decks de velocidade de feitiço só para não precisar responder.

### 2.3 Yu-Gi-Oh! Master Duel

**O que elogiam**
- **Configuração de confirmação de ativação** (Auto / On / Off / Switch, com “Self Chain”), alterável no meio do duelo, com padrão configurável e um modo personalizado que pode voltar ao normal no turno seguinte.
- **Atualizações de qualidade de vida frequentes e bem recebidas:**
  - Texto da carta destacado em azul quando um efeito pode ser ativado, e o texto do efeito ativado mostrado no canto (v1.3.1); destaque do trecho que fala de Invocação-Especial (v1.8.0).
  - **Log do duelo reformulado**, agrupando cartas movidas juntas (mai/2024).
  - **Imagem da carta ampliável até quase a tela toda** e quebras de linha no texto para facilitar a leitura (mai/2024).
  - **Checar o próprio deck durante o duelo** (v2.01, out/2024).
  - **Ícone “!”** ao lado do log, listando cartas que limitam ações ou afetam o andamento do duelo (v2.2.1, fev/2025).
- **Visão de cima do campo inteiro**, com ambiente escolhido pelo jogador; reviews elogiam gráficos, UI e música.
- **Animações que podem ser desligadas ou mostradas uma vez só.**

**O que criticam**
- **O modo Auto como padrão** não dá janela para encadear os próprios efeitos; guias mandam trocar para Switch e ligar Self Chain logo de cara.
- **Trocar o modo sem querer**: há relato de clique direito ou esquerdo em qualquer lugar mudando o modo de corrente.
- **Lentidão**: comprar e posicionar cartas é lento e a movimentação básica não pode ser acelerada; turnos longos porque o relógio não corre durante as animações. Por outro lado, há quem ache animações rápidas “picotadas” quando seguidas de espera, e proponha um **controle deslizante de velocidade**.
- **Interface apertada**: cartas amontoadas; cemitério e banidas poderiam ser mais fáceis de navegar; interface “clunky” no lançamento.
- **Mods** que alteram as janelas de ativação.

### 2.4 Yu-Gi-Oh! Duel Links

**O que elogiam**
- **Pensado para celular**: jogável com uma mão só, por toques e deslizes, menus que raramente atrapalham. É apontado como a adaptação mais eficaz da franquia para telefone, com “uma das melhores apresentações do mobile”.
- **Partidas curtas** (Speed Duel: 3 zonas de monstro e 3 de mágica/armadilha).
- **Ícones e guias claros no campo.**
- **Editor de deck rápido**, com busca forte e compartilhamento de listas.
- **Auto-Duel**: o computador joga o seu deck em velocidade maior, útil para farm e para quem não sabe jogar o deck; bloqueado no PvP e contra chefes.

**O que criticam**
- Interface e mecânicas do “Duel World” confusas para alguns reviewers; IA fraca; problemas de conexão; pool de cartas raso.
- Jogadores pedem Auto-Duel em mais modos (menos no ranqueado).

---

## 3. Comparação por tema com o ManaForge

### 3.1 Prioridade, stops e passar o turno

| | |
|---|---|
| **Eles** | Arena: stops por fase (laranja/azul), auto-pass, Full Control (Ctrl / Ctrl+Shift), Space/Enter/Shift+Enter. MTGO: F6, “yield até o fim do turno”, auto-yield por habilidade na pilha, tecla para limpar yields. Master Duel: Auto/On/Off/Switch + Self Chain. |
| **Opinião** | É a maior fonte de reclamação no Arena (passa errado, Full Control some, stops que vencem). O MTGO é elogiado justamente pelos yields finos. |
| **Nós** | Os mesmos atalhos do Arena (Space, Enter, Shift+Enter, Ctrl, Ctrl+Shift, Esc), auto-pass, stops por etapa na dock, Full Control oferecido pelo engine, “Pass turn”. Os stops vivem em `useState`, então se perdem ao recarregar a página. |
| **Veredito** | **Ajustar.** (a) Persistir os stops por usuário e mostrar os ativos de forma óbvia, como na régua de fases do Arena. (b) **Auto-yield por fonte**: clique direito num item da pilha → “sempre passar para isto até o fim do turno / do jogo”, como no MTGO; hoje o auto-pass já passa sozinho, então dá para reaproveitar. (c) Um botão “limpar automações”. (d) Mostrar, durante o Full Control, um selo fixo de que ele está ligado (no Arena ele “some” e o jogador não percebe). |
| **Cuidado** | No PvP, parar só quando há jogada entrega informação (crítica de blefe do Arena). Vale ter uma opção para “parar sempre nas mesmas janelas” ou um atraso uniforme antes do auto-pass. |

### 3.2 Pagamento de mana

| | |
|---|---|
| **Eles** | Arena: auto-tap + Z para desfazer + Q,Q para flutuar mana. MTGO: manual. |
| **Opinião** | Auto-tap elogiado como QoL e odiado quando escolhe errado. |
| **Nós** | Liga/desliga do pagamento automático; terrenos destacados para pagar à mão; Space para pagar automaticamente; barra de mana flutuante. |
| **Veredito** | **Ajustar.** Antes de confirmar o pagamento automático, mostrar quais fontes ele vai usar (o engine calcula, o cliente só destaca). Adicionar **Z = desfazer o último toque de mana** enquanto o custo não foi pago (precisa de suporte do engine; não fazer no cliente). |

### 3.3 Combate

| | |
|---|---|
| **Eles** | Arena: arrastar atacantes e bloqueadores, janela de dano. Reclamações sobre arrasto no mobile, linhas de bloqueio pouco claras e dano não digitável. |
| **Nós** | Arrastar para atacar (área de ataque em toda a metade do oponente), “atacar com tudo”, auto-block, ataque e bloqueio com pilhas de cópias, setas de combate com cores por luta, chip de “vida após este combate”. |
| **Veredito** | **Manter** no geral: estamos à frente em prévia de vida e pilhas. **Ajustar**: (a) na atribuição de dano, campos numéricos com +/- além do arrasto; (b) ao ordenar bloqueadores ou efeitos de mesmo nome, mostrar um número ou destaque na carta do tabuleiro (crítica explícita no Arena); (c) testar arrastar para bloquear no celular em paisagem. |
| **Cuidado** | O XMage desistiu de empilhar tokens de criatura porque ficava ruim de atacar/bloquear/mirar. Nós empilhamos cópias com uma pontinha visível; como o combate com pilhas já existe, vale só garantir que dá para escolher uma cópia específica quando um alvo pede. |

### 3.4 Leitura do tabuleiro

| | |
|---|---|
| **Eles** | Arena: fileira maior que a tela, marcadores fora da tela, Undo cobrindo cartas. Master Duel: cartas amontoadas. |
| **Nós** | Layout por linhas (criaturas na frente; terrenos à esquerda e artefatos/encantamentos à direita atrás), todas as cartas do jogador encolhem juntas quando lota, várias linhas por fileira, cópias empilhadas, anexos aparecendo por trás, ícones de palavras-chave, cemitério/exílio/grimório ao lado do tapete. Desde o último commit: placa do oponente na borda e tabuleiro maior. |
| **Veredito** | **Manter.** Já resolvemos de propósito o que mais irrita no Arena. Vale um teste de estresse com 30+ tokens e muitos marcadores para conferir que nada sai da tela e que a dock nunca cobre uma carta. |

### 3.5 Zoom e detalhes da carta

| | |
|---|---|
| **Eles** | Arena: zoom automático na pilha. Master Duel: imagem ampliável a quase tela cheia, destaque em azul do texto ativável, texto com quebras de linha. |
| **Nós** | Zoom no hover que agora nasce da própria carta da mão, tamanho configurável no perfil, imagens pré-carregadas, segurar no toque, clique direito abre o inspetor, popover de ativação com as habilidades. |
| **Veredito** | **Manter** e **Ajustar** um pouco: no popover de ativação ou no inspetor, destacar a linha do texto da carta que corresponde à habilidade ativável (equivalente ao azul do Master Duel). |

### 3.6 Pilha / corrente

| | |
|---|---|
| **Nós** | Sobreposição central da pilha, minimizável, com o card de origem durante a escolha de alvos. |
| **Veredito** | **Manter.** Adicionar o clique direito para auto-yield (ver 3.1). |

### 3.7 Efeitos contínuos e restrições

| | |
|---|---|
| **Eles** | Master Duel: ícone “!” lista o que está limitando você ou afetando o duelo. |
| **Nós** | Não temos. |
| **Veredito** | **Adicionar.** Muito útil em Commander (Rhystic Study, Propaganda, Drannith Magistrate…). O engine precisa expor a lista; o cliente só mostra. |

### 3.8 Log, histórico e replay

| | |
|---|---|
| **Eles** | Master Duel reformulou o log agrupando movimentos. MTGO tem log de texto. |
| **Nós** | Chip de log com a última linha e painel completo, histórico de partidas, replay e exportação do log. |
| **Veredito** | **Manter** (estamos acima do Arena aqui). **Ajustar**: agrupar linhas de um mesmo evento (“comprou 3 cartas”, “5 tokens criados”) e permitir passar o mouse numa linha para ver a carta. |

### 3.9 Tempo e ritmo

| | |
|---|---|
| **Eles** | Arena: corda + extensões a cada 3 turnos sem corda; partida de 30 min no melhor de três; roping é reclamação constante. Master Duel: 300 s por turno, mas o relógio para durante as animações. |
| **Nós** | Sem relógio. Contra o bot não faz falta. |
| **Veredito** | **Adicionar antes de abrir PvP público.** Relógio por jogador com banco de tempo (é o que pedem no Arena), parado durante as animações e as escolhas do oponente. Em mesas privadas, opcional. |

### 3.10 Social (emotes, silenciar)

| | |
|---|---|
| **Eles** | Arena: emotes curtos + silenciar o oponente. Reclamações de spam e de emotes de deboche. |
| **Nós** | Cinco emotes (Hello!, Nice!, Thinking…, Oops, Good game) **que só aparecem na sua tela**. Botão de mudo é só para os sons. |
| **Veredito** | **Ajustar (bug).** Mandar o emote pela mesa; mostrar o emote do oponente perto da placa dele; adicionar “silenciar oponente” na placa; limitar a frequência (evita spam); evitar emotes de deboche. |

### 3.11 Animações e velocidade

| | |
|---|---|
| **Eles** | Master Duel: animações longas, opção de desligar ou mostrar uma vez; pedido de controle deslizante de velocidade. Arena: animações “exageradas” para alguns. |
| **Nós** | Movimento das cartas Full/Subtle/Still, níveis de desempenho, tabuleiro inclinado ou visto de cima, medidor de FPS. |
| **Veredito** | **Ajustar.** Adicionar **velocidade** (1×, 1,5×, 2×) separada da intensidade, e “mostrar animações especiais só na primeira vez” (dungeon, rolagem inicial, etc.). |

### 3.12 Consultar zonas e o próprio deck

| | |
|---|---|
| **Eles** | Master Duel adicionou checar o deck no duelo; reviews pedem cemitério/banidas mais fáceis de navegar. |
| **Nós** | Clique abre cemitério e exílio; topo do grimório aparece quando um efeito revela. |
| **Veredito** | **Adicionar** “ver minha lista” (deck original, marcando o que já está visível). Garantir busca e filtro dentro de cemitério/exílio grandes. |

### 3.13 Configuração das automações

| | |
|---|---|
| **Eles** | Master Duel: configuração por duelo e padrão no menu, mas com padrão ruim (Auto) e troca acidental por clique. |
| **Veredito** | **Evitar** os dois erros: o padrão deve favorecer não perder janelas, e nunca alternar modos com um clique solto no tabuleiro. Tudo que muda as automações deve estar num lugar visível e exigir clique num controle. |

### 3.14 Mobile

| | |
|---|---|
| **Eles** | Duel Links é a referência: uma mão, toques e deslizes, menus que não atrapalham, partidas curtas. Arena mobile é muito criticado. |
| **Nós** | Celular só em paisagem, segurar para ver a carta, arrastar para jogar. |
| **Veredito** | **Ajustar** com uma passada só de mobile: área de toque mínima de 44 px nos botões da dock, arrastar para bloquear, alvo de toque maior nas cartas pequenas do oponente, e a placa do oponente legível no celular. |

### 3.15 Prática e aprendizado

| | |
|---|---|
| **Eles** | Duel Links: Auto-Duel (o computador joga o seu deck, mais rápido). PC Gamer criticou o Arena por não mostrar bem a sequência do turno para novatos. |
| **Nós** | Bot do Forge, playtest solo, ajustes e estatísticas de deck. |
| **Veredito** | **Considerar**: um “bot joga por mim” só no playtest solo (útil para testar o deck rápido; o bot do Forge já existe). Dicas curtas na dock sobre a fase atual para quem está aprendendo. |

### 3.16 Multijogador

| | |
|---|---|
| **Eles** | Arena não tem; MTGO tem, mas com interface ruim. |
| **Nós** | Commander e constructed de 2 a 4 jogadores. |
| **Veredito** | **Manter e destacar.** É o nosso maior diferencial sobre o Arena. A placa nova do oponente vale também para a mesa de 3–4 (hoje só a de 1×1 usa). |

---

## 4. Backlog sugerido, em ordem

1. Emotes de verdade + silenciar oponente + limite de spam.
2. Stops persistentes + selo de Full Control + auto-yield por item da pilha + “limpar automações”.
3. Prévia do pagamento automático + Z para desfazer mana (engine).
4. Painel “efeitos ativos” (engine expõe).
5. Velocidade de animação e “só na primeira vez”.
6. Log agrupado com hover nas cartas.
7. Ver a própria lista durante a partida; busca em cemitério/exílio.
8. Dano por bloqueador digitável; distinguir cartas de mesmo nome ao ordenar.
9. Placa do oponente também no multijogador.
10. Relógio com banco de tempo (antes do PvP público).
11. Passada de mobile.
12. “Bot joga por mim” no playtest solo.

Lembrete de arquitetura (AGENTS.md): itens que decidem regras (pagamento, desfazer, efeitos ativos, relógio) vêm do engine e chegam na visão do assento. O cliente só mostra e envia uma opção oferecida.

---

## 5. Fontes

**MTG Arena**
- [Fórum de feedback: busca de auto-pass/Full Control](https://feedback.wizards.com/forums/918667-mtg-arena-bugs/category/352600/filters/new?page=2)
- [Timer issue](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/46355857-timer-issue)
- [Proper turn sequence](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/46348891-proper-turn-sequence)
- [UI Bug, Activated Abilities, Game-Losing](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/49778639-ui-bug-activated-abilities-game-losing)
- [MTGA Zone: playing a match](https://mtgazone.com/playing-a-match/)
- [Hipsters of the Coast: the in-match screen](https://www.hipstersofthecoast.com/2018/03/how-to-play-mtg-arena-the-in-match-screen/)
- [Turn Timer (feedback)](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/44538459-turn-timer)
- [Too many unplayable bugs and terrible UI](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/51098734-too-many-unplayable-bugs-and-terrible-ui)
- [Draftsim: MTG Arena keyboard shortcuts](https://draftsim.com/mtg-arena-keyboard-shortcuts/)
- [Draftsim: MTG Arena tips and tricks](https://draftsim.com/mtg-arena-tips-and-tricks/)
- [MTGA Zone: hot keys and interface guide](https://mtgazone.com/arena-hot-keys-and-interface-guide-simplify-your-game-with-these-easy-tricks/)
- [Board state became illegible (Brawl)](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/47540348-board-state-became-illegible-during-a-historic-bra)
- [+1/+1 counters waterfall off screen](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/50355654--1-1-counters-waterfall-off-screen-breaking-ui)
- [Undo button makes cards unclickable](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/46543105-undo-button-sometimes-makes-it-impossible-to-click)
- [Bad UI = Less Revenue](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/50405712-bad-ui-less-revenue)
- [XMage: discussão sobre empilhar tokens](https://www.github.com/magefree/mage/pull/12242)
- [Incorrect auto tap system](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/48242282-incorrect-auto-tap-system?edit=1)
- [Steam: auto-tapper usando criatura](https://steamcommunity.com/app/2141910/discussions/0/4335357576655508263)
- [Auto tap: just get rid of it](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/47348195-auto-tap-just-get-rid-of-it)
- [Blockers not displaying correctly](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/51053569-blockers-not-displaying-correctly-screenshot-atta)
- [App crash in quick draft match](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/50833226-app-crash-in-quick-draft-match)
- [Arena: known issues](https://mtgarena-support.wizards.com/hc/en-us/articles/360000091646)
- [Draftsim: Jumbo Cactuar bug (dano no mobile)](https://draftsim.com/mtg-arena-jumbo-cactuar-bug/)
- [Draftsim: MTG Arena emotes](https://draftsim.com/mtg-arena-emotes/)
- [Please retire emotes that encourage players to be rude](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/50991865-please-retire-emotes-that-encourage-players-to-be)
- [MTG Rocks: how to mute your opponent](https://mtgrocks.com/how-to-mute-your-opponent-in-mtg-arena/)
- [Option to disable opponent battlefield interaction sounds](https://feedback.wizards.com/forums/918667-mtg-arena-bugs-product-suggestions/suggestions/50395254-option-to-disable-opponent-battlefield-interaction)

**MTGO e comparações**
- [MTGO: advanced](https://mtgo.com/en/mtgo/advanced)
- [MTGO: tips and tricks](https://www.mtgo.com/getting-started/getting-started-tips-tricks)
- [CyberPost: why MTGO is better than Arena](https://cyberpost.co/why-mtgo-is-better-than-arena/)
- [PC Gamer: MTG Arena hands-on](https://www.pcgamer.com/mtg-arena-hands-on-the-next-phase-of-magic-the-gatherings-long-digital-history)
- [PC Gamer: Arena preview](https://www.pcgamer.com/magic-the-gathering-arena-preview)
- [Frustrations of the MTGA client (blog)](https://im-sticky.github.io/blog/frustrations-of-mtga-client)
- [MTGGoldfish: stop comparing Arena to MTGO](https://www.mtggoldfish.com/articles/it-s-time-to-stop-comparing-magic-arena-to-magic-online)
- [Destructoid: best ways to play Magic online](https://www.destructoid.com/best-ways-to-play-magic-the-gathering-online/)
- [Nerdist: MTGO vs Arena, entrevista com desenvolvedores](https://nerdist.com/article/mtg-online-versus-mtg-arena-developers-interview-differences-mtg-legacy/)
- [Draftsim: MTGO vs Arena](https://draftsim.com/mtg-online-vs-arena/)
- [MTG Nexus: discussão sobre F6](https://www.mtgnexus.com/viewtopic.php?p=68436)

**Master Duel**
- [Steam: Activation Confirmation](https://steamcommunity.com/app/1449850/discussions/0/5595187488977629948)
- [Out of Games: Activation Confirmation](https://outof.games/yu-gi-oh/guides/225-activation-confirmation-toggle-function-how-to-make-the-most-of-master-duels-prompts/)
- [Gamepur: desligar automação](https://www.gamepur.com/guides/how-to-turn-off-automation-and-manually-activate-card-effects-on-yu-gi-oh-master-duel)
- [Toutiao: configurações do duelo (chinês)](https://www.toutiao.com/zixun/7493305073066641423/)
- [Duelists Unite: troca de corrente por acidente](https://forum.duelistsunite.org/t/changing-all-chain-by-accident/11761)
- [Game8: notas de atualização](https://game8.co/games/Yu-Gi-Oh-Master-Duel/archives/431944)
- [YGOrganization: QoL update](https://ygorganization.com/master-duel-qol-update-and-new-pack-announced)
- [MP1st: update 2.01](https://mp1st.com/title-updates-and-patches/yu-gi-oh-master-duel-update-2-01-delivers-quality-of-life-additions)
- [YGOrganization: update de 6 de fevereiro](https://ygorganization.com/master-duel-february-6th-update/)
- [Steam: animações lentas](https://steamcommunity.com/app/1449850/discussions/0/601897212769797807)
- [Duelists Unite: Animation Speed](https://forum.duelistsunite.org/t/animation-speed/3679)
- [Indiecator: The Problem with Master Duel](https://indiecator.org/2022/03/11/the-problem-with-yu-gi-oh-master-duel/)
- [Gamepur: review](https://gamepur.com/?p=289260)
- [GamingOnPhone: review](https://gamingonphone.com/reviews/yu-gi-oh-master-duel-review)
- [Nintendo Life: review](https://nintendolife.com/reviews/switch-eshop/yu-gi-oh-master-duel)
- [TheSixthAxis: review](https://www.thesixthaxis.com/2022/02/09/yu-gi-oh-master-duel-review-ps5-xbox-ios-switch-pc/)
- [Backloggd: reviews](https://www.backloggd.com/reviews/everyone/eternity/recent:asc/yu-gi-oh-master-duel?page=2)

**Duel Links**
- [Pocket Gamer: review](https://www.pocketgamer.com/yu-gi-oh-duel-links/review)
- [Cubed3: review](https://www.cubed3.com/games/reviews/mobile/yu-gi-oh-duel-links)
- [PhoneArena: review](https://www.phonearena.com/news/Yu-Gi-Oh-Duel-Links-Review-A-mobile-reimagination-of-the-classic-TCG_id90027)
- [Wikipedia: Duel Links](https://en.wikipedia.com/wiki/Yu-Gi-Oh!_Duel_Links)
- [Video Games Uncovered: review](https://videogamesuncovered.com/?p=50424)
- [App Store: Duel Links](https://apps.apple.com/us/app/-/id1068378177)
- [Steam: Auto-Duel em mais modos](https://steamcommunity.com/app/601510/discussions/0/3105773861189514098)
