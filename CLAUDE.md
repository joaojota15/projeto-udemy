# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

CinePipoca: a static, single-page movie/series catalog in plain HTML and CSS, plus a small `script.js` for the carousels and animations. There is no framework, package manager, build step, linter or test suite. To view the site, open `index.html` in a browser.

All content, comments, CSS class names, JSON keys and filenames are in Brazilian Portuguese (`cartao`, `destaque`, `poster`, `arquivo_imagem`).

## Commands

```bash
bash baixar_imagens.sh   # download the posters into imagens/filmes/ and imagens/series/
```

The script needs bash (Git Bash on Windows) and curl. It skips files that already exist and are non-empty, so after changing `LARGURA` (poster width in pixels; empty means original size) delete the existing images to re-download them.

## How the pieces relate

- **The page does not read `dados_imdb.json`.** The cards in `index.html` are static HTML holding the same values, so a data change must be made in both. To add titles, use the `adicionar-filmes` skill: its script updates the JSON, the HTML, `baixar_imagens.sh` and the poster together, and refuses to run if they have drifted apart. If you change the card or hero markup in `index.html`, update the templates in `.claude/skills/adicionar-filmes/scripts/montagem.js` too. The `.destaque` hero is a fan (`.leque`) of the top 5 movies, each photo holding its data in `data-*` attributes; #1 starts in front, so the movie grid starts at #2 (9 cards) while the series grid has 10. A movie may have an optional `trailer` (YouTube video ID). A movie may have an optional `banner` (1920px wide, in `imagens/banners/`), shown only while it is #1 as the wide `.cena` image between the `<!-- cena -->` markers, which the script regenerates; keep those markers.
- **Ranking updates:** the `atualizador-ranking` agent runs `atualizar_ranking.js` (same `scripts/` folder), which compares the site with the TMDB weekly trending top 10 and, with `--aplicar`, replaces both lists, including titles added by hand. Ratings and votes come from IMDb's official daily file (`title.ratings.tsv.gz`, personal and non-commercial use only), and links go to IMDb; a title missing from the file gets a `null` rating. It keeps the `trailer` and `banner` of titles that stay. The key is `TMDB_CHAVE` in `.env` (gitignored; never read or print it). IMDb blocks scraping, so do not fetch its charts.
- **Weekly automation:** `.github/workflows/atualizar-ranking.yml` runs the same script on GitHub every Monday at 8:00 (Brasília), commits to `main` and requests the Pages build. It uses the `TMDB_CHAVE` repository secret. Run `git pull` before working locally.
- **IMDb or TMDB labels** come from the data: each title's from its `url`, and the footer and script comment from `fonte` and `coletado_em`. TMDB titles also have `tmdb_id`, and their `imdb_id` may be `null`. The footer notices are required by TMDB and IMDb.
- `prototipos/` holds the three design prototypes (1, Vitrine, was chosen) and `0_original/`, the page before the redesign, plus the `topo_*` hero experiments (4, Leque com trailer, was chosen), which use their own `topo_estilo.css`. None of it is used by the site.
- **Poster URLs and paths are duplicated** in `dados_imdb.json` (`poster_url`, `arquivo_imagem`) and in the `IMAGENS` array of `baixar_imagens.sh` (`path|url`). The script does not read the JSON, so change both together.
- If the JSON is ever loaded with `fetch`, the page will need a local HTTP server, since browsers block `fetch` over `file://`.
- The site is published by GitHub Pages from `main` (https://joaojota15.github.io/projeto-udemy/). Pages caches files for 10 minutes, so when `style.css` or `script.js` changes, raise the `?v=` number on both links in `index.html`; otherwise phones keep the old files.

## Data quirks in `dados_imdb.json`

- Movies use `ano`, plus `lancamento` and `duracao`; series use `anos` (a range such as `"2017–2026"` or `"2025–"`) and `tipo`.
- Unreleased titles have `null` in fields such as `nota`, `votos` and `ano`; some released titles also lack `classificacao_indicativa`.
- `votos` is a localized display string (`"235 mil"`, `"1,1 mi"`), not a number.

## Visual style

Editorial look inspired by margaux-hart-wbs.framer.website: wine red and cream, popcorn yellow (`--manteiga`) accent, large `.letreiro` wordmark (full width in the footer and on small screens; smaller in the desktop hero so the hero and marquee fit in one window), tilted polaroids, handwritten notes. Colors and fonts are CSS variables in `:root`. Fonts are self-hosted in `fontes/` (Latin subset). The `.letreiro` size in `vw` is tuned to the text "CinePipoca"; changing the name means retuning it.

## Animations

- An inline script in `<head>` adds `animado` to `<html>` unless the user prefers reduced motion. Every rule that hides content before revealing it must be scoped to `.animado`, so the page stays readable without JS or motion.
- `script.js` splits `.palavras` titles (and the wordmark) into spans, adds `.visivel` on scroll, and fills the `.trilho` marquee from the card titles, so the marquee needs no data of its own.
- Hero: the front movie's trailer plays muted in `.fundo` (YouTube iframe, scaled up to hide black bars and subtitles) under a wine veil. It only works over http(s): YouTube refuses `file://`, where the blurred poster stays and "Ver trailer" opens a new tab. To see trailers locally, run `python -m http.server`. The rotation timer is the CSS animation `encher` on the front photo; its `animationend` advances the fan, so pausing it in CSS pauses the rotation. YouTube may play an ad first (`playerState` stays at -1): the poster stays and `.esperando` holds the timer until the trailer starts, up to 25s. The trailer is removed when the hero is off screen, while the `.cinema` dialog is open, and is never loaded with reduced motion or data saver.
- `.leque` spins like a roulette: `giro` in `script.js` is its fractional position (it wraps around), `girarPara` places the photos and `deslizarAte` eases to a movie with `requestAnimationFrame`. On touch it follows the finger and the release speed decides how many movies go by. The trailer changes only when it stops. `touch-action: pan-y` keeps vertical page scrolling.
- `.cena` and the footer wordmark use CSS `animation-timeline: view()`; browsers without it show them static.

## Carousels

Each `.catalogo` section is a carousel: `.cartoes` is a single-row, horizontally scrolling grid with scroll snapping. Cards per page come from the `--por-pagina` CSS variable (5 on desktop, 4 at 1100px, 3 at 800px, 2 at 500px). `script.js` measures the rendered widths to page with the arrows and fill `.contador`, so changing `--por-pagina` or the number of cards needs no JS change. The padding on `.cartoes` leaves room for the tilt and hover zoom, which `overflow-x` would otherwise clip; `script.js` subtracts it when paging.

Rotation, hover and entrance animations go on the inner `.foto`, never on `.cartao`: moving the snap targets breaks the scroll. Entrances use the individual `translate`/`scale` properties so they don't override the hover `transform` (`--girar-x`/`--girar-y` tilt with the mouse). Page math uses `offsetLeft`/`offsetWidth`, not `scrollWidth`, which grows during those animations. When the last page is not full, the list stops at its end, so some cards from the previous page stay visible.
