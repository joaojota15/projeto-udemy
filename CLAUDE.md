# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

CinePipoca: a static, single-page movie/series catalog in plain HTML and CSS, plus a small `script.js` for the carousels. There is no framework, package manager, build step, linter or test suite. To view the site, open `index.html` in a browser.

All content, comments, CSS class names, JSON keys and filenames are in Brazilian Portuguese (`cartao`, `destaque`, `poster`, `arquivo_imagem`).

## Commands

```bash
bash baixar_imagens.sh   # download the posters into imagens/filmes/ and imagens/series/
```

The script needs bash (Git Bash on Windows) and curl. It skips files that already exist and are non-empty, so after changing `LARGURA` (poster width in pixels; empty means original size) delete the existing images to re-download them.

## How the pieces relate

- **The page does not read `dados_imdb.json`.** The cards in `index.html` are static HTML holding the same values, so a data change must be made in both. To add titles, use the `adicionar-filmes` skill: its script updates the JSON, the HTML, `baixar_imagens.sh` and the poster together, and refuses to run if they have drifted apart. If you change the card or hero markup in `index.html`, update the templates in `.claude/skills/adicionar-filmes/scripts/adicionar.js` too. The #1 movie appears only in the `.destaque` hero, so the movie grid starts at #2 (9 cards) while the series grid has 10. A movie may have an optional `banner` (1920px wide, in `imagens/banners/`), shown behind the hero only while it is #1; the hero then omits the poster.
- `prototipos/` holds the three design prototypes (1, Vitrine, was chosen) and `0_original/`, the page before the redesign. None of it is used by the site.
- **Poster URLs and paths are duplicated** in `dados_imdb.json` (`poster_url`, `arquivo_imagem`) and in the `IMAGENS` array of `baixar_imagens.sh` (`path|url`). The script does not read the JSON, so change both together.
- If the JSON is ever loaded with `fetch`, the page will need a local HTTP server, since browsers block `fetch` over `file://`.

## Data quirks in `dados_imdb.json`

- Movies use `ano`, plus `lancamento` and `duracao`; series use `anos` (a range such as `"2017–2026"` or `"2025–"`) and `tipo`.
- Unreleased titles have `null` in fields such as `nota`, `votos` and `ano`; some released titles also lack `classificacao_indicativa`.
- `votos` is a localized display string (`"235 mil"`, `"1,1 mi"`), not a number.

## Layout

Each `.catalogo` section is a carousel: `.cartoes` is a single-row, horizontally scrolling grid with scroll snapping. Cards per page come from the `--por-pagina` CSS variable (5 on desktop, 4 at 900px, 2 at 500px). Content is centered at 960px via `--lateral`, sized so both carousels fit together in a 1080p browser window. The padding on `.cartoes` leaves room for the card hover zoom, which `overflow-x` would otherwise clip; `script.js` subtracts it when paging. `script.js` measures the rendered widths to page with the arrows and fill `.contador`, so changing `--por-pagina` or the number of cards needs no JS change. The slide animation is the CSS `scroll-behavior: smooth`, and `script.js` adds a staggered card entrance, an arrow click ripple and a mouse-following poster tilt (`--girar-x`/`--girar-y`). All motion is turned off under `prefers-reduced-motion`. Entrance animations run on the card's children, never on `.cartao` itself: moving the snap targets breaks the scroll. They use the individual `translate`/`scale` properties so they don't override the hover `transform`. Page math uses `offsetLeft`/`offsetWidth`, not `scrollWidth`, which grows during those animations. When the last page is not full, the list stops at its end, so some cards from the previous page stay visible.
