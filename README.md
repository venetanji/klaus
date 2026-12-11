# Klaus

An interactive chart of the Baltic world of *Klaus*. Follow the eight episodes along the year line, or select a port to see its part in the story.

## Preview

Open `index.html` in a browser. For local HTTP testing, run `python3 -m http.server 8765` in this directory and visit `http://localhost:8765/`. The map is self-contained and needs no API key or runtime tile requests. Append `?flat` to use the 2D version.

## Add the films

Click **Trailer → Set video links**. Choose the trailer or an episode, paste its approved HTTPS YouTube link, and save. **Export HTML** downloads a copy with the saved links and any portraits embedded; rename it `index.html` when adopting it as the site. Start from the current site version when exporting. The checked-in site has no screener links or cast photos.

The repository is ready for static GitHub Pages hosting: select **Settings → Pages → Source → GitHub Actions**. The included workflow deploys changes to the atlas from `main` and also supports **Run workflow** from Actions. Real embeds need an HTTPS origin and an embeddable video; open the direct YouTube link signed out to confirm access. Nothing in this repository uploads video.

## Terrain and dates

- [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) coastlines and inland waters; its [satellite-derived land cover](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-natural-earth-1/) is graded to muted forest green and parchment, not shown as a modern satellite layer.
- [Mapzen/Tilezen elevation](https://registry.opendata.aws/terrain-tiles/) ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)); relief is vertically exaggerated.
- Tick positions are proportional to years from 1386 to circa 1400. Episodes covering a span sit at its first year; the full span appears on the episode card. Close phone ticks alternate sides of the same line rather than moving off their dates.

## Browser check

Install Playwright and Chromium (`npm install --no-save playwright && npx playwright install chromium`), then run `node test/browser.cjs`. The test checks the 2D and WebGL renderers, pan/zoom limits, year positions, and all eight cards at desktop, square, and phone sizes.
