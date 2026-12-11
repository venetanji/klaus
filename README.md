# Klaus

Watch the trailer on the [Klaus home page](https://venetanji.github.io/klaus/), then explore the map and meet the characters. The map is an interactive chart of the Baltic world of *Klaus*. Follow the eight episodes in the carousel or along the year line. On phones, the card follows a swipe and the year needle follows a finger along the ruler. Numbered seals mark episodes on the linear scale. A two-finger pinch that starts on the chart zooms only the chart, even if the other contact lands on the card or ruler. You can move between episodes without losing the map view; tap a city on the map or in the places panel to center it and read a short description without changing episodes, or tap Klaus to reset the chart. Major ports use larger amber marks; smaller places use outlined pale-green dots. The selected episode’s stops brighten and may show a faction emblem.

## Preview

Open `index.html` for the trailer and links to `map.html` and the cast page. For local HTTP testing, run `python3 -m http.server 8765` in this directory and visit `http://localhost:8765/`. The map is self-contained and needs no API key or runtime tile requests. Append `?flat` to use the 2D version.

## Cast profiles

The **Cast** link opens one scrollable cast page. Tap a portrait in the index to jump to a main character; supporting characters have shorter entries below, linked from **Other characters**. The portraits on the atlas for the selected episode and in **Episode places** link directly to the matching entry. Old profile URLs still work as bookmarks. **Edit portraits** in the places panel only changes your own atlas; the public cast uses the approved images.

Update the audience copy, principal/supporting tier and approved image paths in `cast/characters.json`. Keep character IDs aligned with the production project. Use `images/<slug>.webp` for a profile image with descriptive alt text, and `images/<slug>-face.webp` for the 256 × 256 face thumbnail. Characters without approved portraits remain out of the public cast page. Run `node scripts/build-cast.mjs` to regenerate the cast page, legacy links, licensed fonts and atlas links, then `node scripts/build-cast.mjs --check` to verify them.

## Add the films

On the map, click **Trailer → Set video links**. Choose the trailer or an episode, paste its approved HTTPS YouTube link, and save to preview it in this browser. On HTTPS the episode thumbnail opens the player; the direct YouTube link is always available for a linked film. Unlinked episodes have a map thumbnail and a “Coming soon” label.

**Export HTML** downloads a copy containing **all** saved links and **all** custom atlas portraits. For a public release, add only approved IDs to the `links` JSON block in `map.html`. Use `trailer`, `ep1` … `ep8` as keys. Run `node scripts/build-cast.mjs` to sync the home-page player to that trailer ID. Keep the `cast/` directory alongside an exported atlas to use its cast links and approved portraits.

The repository is ready for static GitHub Pages hosting. Select **Settings → Pages → Source → GitHub Actions**. The workflow deploys the home page, atlas, cast pages and their assets from `main` and supports **Run workflow** from Actions. Real embeds need an HTTPS origin and an embeddable video. Open the direct YouTube link signed out to confirm access.

## Terrain and dates

- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) coastlines and inland waters; its [satellite-derived land cover](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-natural-earth-1/) is graded to muted forest green and parchment, not shown as a modern satellite layer.
- [Mapzen/Tilezen elevation](https://registry.opendata.aws/terrain-tiles/) ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)); relief is vertically exaggerated.
- Tick positions are proportional to years from 1386 to circa 1400. Episodes covering a span sit at its first year; the selected span is highlighted without moving the ticks. The places panel lists dated stops, including the 1376 Hamburg prologue (outside the main ruler). Close phone ticks alternate sides of the same line rather than moving off their dates.

Land colors and flurries are dramatic atmosphere, not a historical weather reconstruction. Sea glints follow the chart’s water. Reduce Motion keeps the seasonal colors without the ambient motion.

## Browser check

Install Playwright and Chromium (`npm install --no-save playwright && npx playwright install chromium`), then run `node test/home.cjs` and `node test/browser.cjs`. The test checks the 2D and WebGL renderers, pan/zoom limits, city centering, the swipeable carousel and ruler, year positions, the sea and seasonal effects, reduced motion, and all eight cards at desktop, square, and phone sizes. Thumbnail loading and player setup use local substitutes; test approved videos separately from a signed-out HTTPS browser.
