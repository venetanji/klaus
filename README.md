# Klaus

An interactive chart of the Baltic world of *Klaus*. Follow the eight episodes in the carousel or along the year line. On phones, the card follows a swipe and the year needle follows a finger along the ruler. Numbered seals mark episodes on the linear scale. A two-finger pinch that starts on the chart zooms only the chart, even if the other contact lands on the card or ruler. You can move between episodes without losing the map view; tap a city on the map or in the places panel to center it without changing episodes, or tap Klaus to reset the chart. Reference places are small dots; the selected episode’s stops carry the brighter marks.

## Preview

Open `index.html` in a browser. For local HTTP testing, run `python3 -m http.server 8765` in this directory and visit `http://localhost:8765/`. The map is self-contained and needs no API key or runtime tile requests. Append `?flat` to use the 2D version.

## Cast profiles

The **Cast** link opens the character directory. Main characters each have a profile. **Other characters** opens one page of shorter entries grouped by the crew, the quays and the courts. Episode portraits link to a full profile or directly to the relevant entry on that page. **Edit portraits** in an episode’s places panel saves custom atlas portraits in the current browser. The public cast pages use the approved images in `cast/images/`.

Update the audience copy, principal/supporting tier and approved image paths in `cast/characters.json`. Keep character IDs aligned with the production project. Use `images/<slug>.webp` for the profile image and describe its visible action in the alt text. Use `images/<slug>-face.webp` for the 256 × 256 face thumbnail used in the atlas. A character without an approved image remains readable as a text entry. Run `node scripts/build-cast.mjs` to regenerate the checked-in pages, licensed fonts and atlas links, then `node scripts/build-cast.mjs --check` to verify them. If a former principal moves to the supporting cast, remove that character’s old generated directory before checking.

## Add the films

Click **Trailer → Set video links**. Choose the trailer or an episode, paste its approved HTTPS YouTube link, and save to preview it in this browser. On HTTPS the episode thumbnail opens the player; the direct YouTube link is always available for a linked film. Unlinked episodes have a map thumbnail and a “Film pending” label.

**Export HTML** downloads a copy containing **all** saved links and **all** custom atlas portraits. For a public release, add only approved IDs to the `links` JSON block in the latest `index.html`. Use `trailer`, `ep1` … `ep8` as keys. Keep the `cast/` directory alongside an exported atlas to use its cast links and approved portraits.

The repository is ready for static GitHub Pages hosting. Select **Settings → Pages → Source → GitHub Actions**. The workflow deploys the atlas, cast pages and their assets from `main` and supports **Run workflow** from Actions. Real embeds need an HTTPS origin and an embeddable video. Open the direct YouTube link signed out to confirm access.

## Terrain and dates

- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) coastlines and inland waters; its [satellite-derived land cover](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-natural-earth-1/) is graded to muted forest green and parchment, not shown as a modern satellite layer.
- [Mapzen/Tilezen elevation](https://registry.opendata.aws/terrain-tiles/) ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)); relief is vertically exaggerated.
- Tick positions are proportional to years from 1386 to circa 1400. Episodes covering a span sit at its first year; the selected span is highlighted without moving the ticks. The places panel lists dated stops, including the 1376 Hamburg prologue (outside the main ruler). Close phone ticks alternate sides of the same line rather than moving off their dates.

Land colors and flurries are dramatic atmosphere, not a historical weather reconstruction. Sea glints follow the chart’s water. Reduce Motion keeps the seasonal colors without the ambient motion.

## Browser check

Install Playwright and Chromium (`npm install --no-save playwright && npx playwright install chromium`), then run `node test/browser.cjs`. The test checks the 2D and WebGL renderers, pan/zoom limits, city centering, the swipeable carousel and ruler, year positions, the sea and seasonal effects, reduced motion, and all eight cards at desktop, square, and phone sizes. Thumbnail loading and player setup use local substitutes; test approved videos separately from a signed-out HTTPS browser.
