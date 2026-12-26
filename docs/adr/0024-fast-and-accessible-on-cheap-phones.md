# The website is built for a cheap phone on a slow connection

Measured in Chromium at 360px in Tamil, with a processor slowed 5 times, 150 ms delay and 1.6 Mbit/s, the home page showed results after 2.9 seconds and the map drew after 4.9. Every page left the screen white for about 2 seconds.

- **The map is our own SVG, not MapLibre.** We have no basemap (ADR 0008), so the library drew flat shapes for 450 kB of compressed code, and it needed WebGL. The website now uses the phone app's camera and projection, moved to `packages/client`. While the whole state is in view, one finger scrolls the page; once zoomed in, it moves the map. The credit line sits below the map, because it covered the year buttons on a narrow phone.
- **Same results without the map.** The shapes are hidden from screen readers. The map page has a constituency search, and the constituency list opens every seat. A chosen seat is read out, and on a phone it also shows right under the map, because the details start below the screen.
- **Fonts come from our own site.** Google Fonts was told of every visit. Noto Sans Tamil is under the SIL Open Font License, kept beside the files. `apps/web/scripts/build-fonts.sh` builds one Tamil and one Latin file from a pinned commit. They are not preloaded: that delayed the results by about 0.2 seconds.
- **Data starts loading with the page's code**, in route loaders. The latest election is asked for without waiting for the list of elections.
- **Data is kept for 10 minutes after its page is left**, so going back downloads nothing. A failed request is not kept: coming back asks again.
- **A first line of text is in `index.html`**, in both languages, so a slow phone shows that something is happening.
- **Both languages' labels are still sent together.** They are 24 kB of 530 kB before compression, and switching language works without a download.
- **Bars stick to the top only on screens at least 30rem tall.** At 400% zoom they covered the whole screen.
- **No service worker.** Installing to the home screen needs only the manifest. The data requests are POSTs, which a browser cache cannot store, so offline results would need our own store of answers with their age shown. Without that, an old result could pass for a current one.
- **Page not found and a crashed page** say so in both languages and give a way back. A crash offers to load the page again, which also fixes a tab left open across a release.

## The web server

This repository does not contain the server in front of the built files. The figures above assume that it:

- compresses HTML, JavaScript, CSS, SVG, JSON, GeoJSON, the manifest and the answers from `/rpc` (gzip or Brotli). The results of one election are 138 kB plain and 27 kB compressed;
- sends `Cache-Control: public, max-age=31536000, immutable` for `/assets/`, whose file names change with their content;
- sends `Cache-Control: no-cache` for `index.html`, and about a day for `/maps/`, `/symbols/` and the icons;
- answers 404 for a missing file under `/assets/`, not `index.html`;
- uses HTTP/2 or later, because a page is about 20 small files.
