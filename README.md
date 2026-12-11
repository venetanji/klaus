# Klaus

An interactive chart of the Baltic world of *Klaus*. Follow the eight episodes in the carousel or along the year line. On phones, the card follows a swipe and the year needle follows a finger along the ruler. Numbered seals mark episodes on the linear scale. A two-finger pinch that starts on the chart zooms only the chart, even if the other contact lands on the card or ruler. You can move between episodes without losing the map view; tap a city on the map or in the places panel to center it without changing episodes, or tap Klaus to reset the chart. Reference places are small dots; the selected episode’s stops carry the brighter marks.

## Preview

Open `index.html` in a browser. For local HTTP testing, run `python3 -m http.server 8765` in this directory and visit `http://localhost:8765/`. The map is self-contained and needs no API key or runtime tile requests. Append `?flat` to use the 2D version.

## Add the films

Click **Trailer → Set video links**. Choose the trailer or an episode, paste its approved HTTPS YouTube link, and save to preview it in this browser. On HTTPS the episode thumbnail opens the player; the direct YouTube link is always available for a linked film. Unlinked episodes have a map thumbnail and a “Film pending” label.

**Export HTML** downloads a copy containing **all** saved links and **all** saved portraits. For a public release, add only approved IDs to the `links` JSON block in the latest `index.html`. Use `trailer`, `ep1` … `ep8` as keys; do not commit a browser export containing unapproved material. The checked-in site has no film links or cast photos.

The repository is ready for static GitHub Pages hosting: select **Settings → Pages → Source → GitHub Actions**. The included workflow deploys changes to the atlas from `main` and also supports **Run workflow** from Actions. Real embeds need an HTTPS origin and an embeddable video; open the direct YouTube link signed out to confirm access. Nothing in this repository uploads video.

## Terrain and dates

- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) coastlines and inland waters; its [satellite-derived land cover](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-natural-earth-1/) is graded to muted forest green and parchment, not shown as a modern satellite layer.
- [Mapzen/Tilezen elevation](https://registry.opendata.aws/terrain-tiles/) ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)); relief is vertically exaggerated.
- Tick positions are proportional to years from 1386 to circa 1400. Episodes covering a span sit at its first year; the selected span is highlighted without moving the ticks. The places panel lists dated stops, including the 1376 Hamburg prologue (outside the main ruler). Close phone ticks alternate sides of the same line rather than moving off their dates.

Land colors and flurries are dramatic atmosphere, not a historical weather reconstruction. Sea glints follow the chart’s water. Reduce Motion keeps the seasonal colors without the ambient motion.

## Browser check

Install Playwright and Chromium (`npm install --no-save playwright && npx playwright install chromium`), then run `node test/browser.cjs`. The test checks the 2D and WebGL renderers, pan/zoom limits, city centering, the swipeable carousel and ruler, year positions, the sea and seasonal effects, reduced motion, and all eight cards at desktop, square, and phone sizes. Thumbnail loading and player setup use local substitutes; test approved videos separately from a signed-out HTTPS browser.
