# Design system

The look of ManaForge comes from one approved design canvas. Its boards and the scripts that generate them are in [`design/table-prototype/`](design/table-prototype/README.md). This page says how that design maps to the code.

Desktop comes first, tablet should work well, and the table is landscape only.

## Where the styles live

```mermaid
flowchart LR
    canvas["Design canvas<br/>docs/design/table-prototype<br/>gen.mjs · screens.mjs"]
    app["resources/css/app.css<br/>Tailwind @theme tokens,<br/>shared components, table"]
    screens["resources/css/screens.css<br/>sx-* classes for app screens,<br/>.sx-root token skin, breakpoints"]
    stage["resources/css/stage.css<br/>table stage: seats, dock, stack, HUD"]
    pages["pages/*<br/>Lobby · Decks · Deck editor · Wizard<br/>Cards · Brawl · Draft · Profile"]
    table["components/tabletop/stage/*"]

    canvas -- "same classes, sizes, colours" --> screens
    canvas --> stage
    app --> screens
    screens --> pages
    stage --> table
    app --> table
```

- `screens.css` is a port of the canvas CSS for the app screens. Classes start with `sx-`. It is imported after `app.css` in `resources/js/app.tsx`.
- `.sx-root` (set by `AppLayout`) also overrides the Tailwind theme variables, so a component that still uses `bg-surface-1`, `text-ink` or `btn-primary` takes the new palette without being rewritten.
- `stage.css` styles the match table (`tabletop/stage/`).

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| Text font | Inter | All UI text, buttons, labels |
| Display font | Spectral | Page titles, card and deck names, section headings |
| Page background | radial blue top, red bottom, over `#07080d`–`#1b1f33` | `.sx-root` |
| Panel | `rgba(9,10,16,.82)` with a 1px `rgba(255,255,255,.1)` ring, 12–14px radius | `.sx-panel` |
| Primary | gold `#f2c46d`, dark text | `.sx-btn-p`, selected states, focus rings |
| Secondary | translucent white, 1px ring | `.sx-btn-s` |
| Danger | `#ef7b86` | `.sx-btn-danger`, illegal deck |
| OK | `#6cc08f` | `.sx-chip.ok`, legal counts |
| Muted text | `#b9bccb`, faint `#8f93a6` | `.sx-muted`, captions |

Mana colours, used for identity dots (`SxPips`) and card frame rings (`ringStyle`):

| W | U | B | R | G | C |
| --- | --- | --- | --- | --- | --- |
| `#f6ecc4` | `#4fa3ff` | `#a98bc4` | `#ff5a3d` | `#3fd08a` | `#c4cad6` |

## Building blocks

| Class | What it is |
| --- | --- |
| `sx-top`, `sx-brand`, `sx-nav`, `sx-user` | Sticky header with logo, navigation and the user chip |
| `sx-main` | Page column, up to 1440px |
| `sx-h1`, `sx-h3`, `sx-h4`, `sx-muted`, `sx-small`, `sx-caps` | Type scale |
| `sx-row`, `sx-col`, `sx-between`, `sx-block`, `sx-mb` | Layout helpers |
| `sx-panel` | The standard panel |
| `sx-btn-p`, `sx-btn-s`, `sx-btn-danger`, `sx-iconbtn` | Buttons |
| `sx-seg`, `sx-tabs`, `sx-fpill`, `sx-chip`, `sx-pill`, `sx-switch` | Segmented controls, tabs, filters, chips, toggle |
| `sx-search`, `sx-search.big`, `sx-bigsearch`, `sx-field` | Inputs |
| `sx-whole` (+ `ring`) | A whole card with its identity ring |
| `sx-scrim`, `sx-modal` | Modal |

## Screens

| Route | Page | Board | Main classes |
| --- | --- | --- | --- |
| `/` | `Lobby/Index.tsx` | `Home.dc.html` | `sx-playrow`, `sx-playnow`, `sx-tables`, `sx-tcard` |
| `/` and `/decks` without an account | `components/GuestWelcome.tsx` | follows `Home` | `sx-tcard`, `sx-welcome` |
| `/tables/:code` (before start) | `TableReadyRoom.tsx` | `Ready.dc.html` | ready room |
| `/tables/:code` (match) | `Tables/Show.tsx` + `stage/` | `Main`, `Mesa4`, `Real1v1`, `Real4`, `Choice*`, `Combat*` | `stage.css` |
| `/decks` | `Decks/Index.tsx` | `Decks.dc.html` | `sx-decks`, `sx-deck`, `sx-power` |
| `/decks/:id` | `Decks/Show.tsx` | `Deck.dc.html` | `sx-dcols`, `sx-aside`, `sx-dgrid`, `sx-bars` |
| `/decks/wizard` | `Decks/Wizard.tsx` | `Wizard`, `WizardCmd`, `WizardCmdSearch` | `sx-wfmt`, `sx-split`, `sx-tiles`, `sx-results` |
| `/cards` | `Cards/Index.tsx` | `Cards.dc.html` | `sx-cardgrid`, `sx-modal`, `sx-oracle` |
| `/brawl` | `Brawl/Index.tsx` | `Brawl.dc.html` | `sx-stats3`, `sx-packrow`, `sx-poolgrid` |
| `/drafts` | `Draft/Index.tsx` | follows `Brawl` | `sx-brawl`, `sx-draftlist` |
| `/drafts/:code` | `Draft/Show.tsx`, `DeckBuilder.tsx` | follows `Brawl` | `sx-packgrid`, `sx-pickcard`, `sx-poolgrid`, `sx-landrow`, `sx-podpick` |
| `/profile` | `Profile/Edit.tsx` | `Profile.dc.html` | `sx-prof`, `sx-matshow`, `sx-sleeves`, `sx-matgrid` |

Each page keeps the sections and data of the live page. The design only changes type, colour, panels and card frames.

## Rules

- Choice screens show whole cards. Nothing on the table is blurred.
- Card frames show colour identity as a ring, split for two or three colours.
- One gold primary action per view.
- Pages, the table and the engine's questions are in English or Portuguese, chosen in the header and in Profile, Display; the cards show their Portuguese printing where there is one. Write a new text in English inside `t('…')` and add its translation to `lib/locales/pt-BR.ts` (a text the server writes: `pt-BR-server.ts`, shown through `serverText`; a card's name: `cardName`). `npm run i18n:check` lists what is missing. The table is landscape only; phones are asked to rotate.
- Table decisions (compact and realistic modes, tapped cards, arrows, combat, action dock) are listed in the [prototype README](design/table-prototype/README.md#decisions).
- The table's chrome keeps to the corners: the settings button top right, with the game log (opened from its menu) and the effects in force under it; the action dock bottom right; the piles on the left. The prototype's log chip at the top left is gone.
- A card under the mouse grows into a large zoom; on a touch screen holding the card opens the same zoom, and letting go closes it.
- The phone app (ManaForge Mobile) shows these same pages. Phone and tablet differences are sizes and touch only, in `mobile.css`; see "Mobile app" in `AGENTS.md`.

## Responsive

Breakpoints are at the end of `screens.css`:

- **≤ 1100px (tablet landscape, small laptops):** two-column page layouts (`sx-banners`, `sx-split`, `sx-prof`, `sx-dcols`) stack; deck and table grids use two columns; commander tiles use three.
- **≤ 760px (tablet portrait, phones):** one column for decks, tables and form fields; two commander tiles per row; the card modal stacks.

## Performance modes

Every browser picks how much the table and the pages draw: Auto, High, Balanced or Light. The choice is in the header (gauge button), under Performance in the profile, and in the table's settings menu, next to an FPS counter for comparing modes on a device. It is saved on that browser (`manaforge.performance`), not on the account.

- `lib/performance.ts` resolves the mode to a level and puts it on `<html>` as `data-perf`. Auto means Light with the data saver on, Balanced on a touch device, Balanced on a computer with four cores or less, else High.
- `css/performance.css` holds the rules per level, imported after `app.css`. High is the stylesheet as written. Balanced parks every looping glow on one frame and drops backdrop blur. Light also drops blend modes, the hologram's glow filter, foil overlays and the stacked card shadows.
- Light also starts the table top-down and with art-only cards, until the player picks either in the table menu. `tableMotion.ts` cuts the ash motes by level.
- Anything that changes on every pointer move (the aiming arrow, the card under the pointer) is a `createLiveValue`, not page state, so it does not render the whole table.

## Changing the design

1. Change the board in `docs/design/table-prototype/` (`gen.mjs` for the table, `screens.mjs` for app screens) and regenerate it.
2. Port the same class change to `screens.css` or `stage.css`.
3. Check the page in the browser at 1440px and at tablet width.
