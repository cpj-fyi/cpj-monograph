# Working in this repository

This is **Monograph**, the Ghost 6 theme for cpj.fyi (successor to cpj-theme), built with Handlebars templates, plain CSS, and browser JavaScript. There is no application bundler or production JavaScript dependency install. Start with [README.md](README.md) for setup and [package.json](package.json) for available commands and Ghost settings.

## Where changes belong

- `custom-buy.hbs` is the Hidden Patterns buy page, styled by the "Buy page" block at the end of monograph.css; retailer clicks are counted by `main.js` via `.mono-buy-shops a`.
- Essay graphics are Ghost HTML cards with their own styles. `assets/css/essay-figures.css` re-skins the known `cpj-*` cards and `initEssayFigures()` in main.js recolours every other `cpj-*` and `hx-*` card at runtime; see the Essay figures section of docs/editorial-layout.md before adding or restyling a card.
- `assets/css/monograph.css` is the design system: six colours (ink #111, paper #FFF, ground #F2F2F2, muted #555, rule #C8C8C8, yellow #FFD400), self-hosted Source Serif 4 and Public Sans (variable; optical size follows font size), pace bands (`.mono-band-ink/-yellow/-ground/-paper`) and components. It loads last and remaps the inherited tokens. Yellow is a surface with ink text, once per screen (plus the book bar); never yellow text on light. Marks are filled, ink on light.
- `home.hbs` is the homepage (routes.yaml `/: home`); `index.hbs` is the generic list. `custom-about.hbs` and `custom-work.hbs` are selectable page templates. The footer (`partials/footer.hbs`) holds the four clocks (`assets/js/monograph.js`) and the pedaling cyclist (`partials/cyclist-ride.hbs`, `assets/js/cyclist.js`).
- `default.hbs` includes shared styles and scripts. Keep their order intentional: base styles, scoped feature styles, then Ghost head/foot hooks.
- `page.hbs` detects section-tagged Pages; `custom-chapter.hbs` is the selectable chapter template. Both delegate to `partials/chapter-reader.hbs`. Edit shared chapter markup there.
- `assets/css/book-reader.css` and `assets/js/book-reader.js` own chapter shapes, sticky reader layout, and previous/next links. `partials/chapter-pagination.hbs` provides the catalog; `partials/mobile-chapter-nav.hbs` provides mobile navigation.
- `assets/css/typography.css` owns editorial heading spacing; faces come from monograph.css (Source Serif H2s, Public Sans caps H3/H4). Keep this scoped so `.hp-native-resource`, cards, sidebars, and archive headings retain their own typography. Preserve the OFL notices in `assets/fonts/monograph/`.
- `assets/css/native-resources.css` and `assets/js/native-resources.js` enhance resource HTML cards stored in Ghost. Preserve their containment, typography, and existing download links.
- PatternPulse integration lives in `assets/css/pattern-pulse.css`, `assets/js/pattern-pulse.js`, and [docs/patternpulse.md](docs/patternpulse.md). Its API and contribution service are in the separate `cpj-fyi/patternpulse` repository.
- `assets/js/main.js` contains older site interactions, Markdown transforms, sidenotes, and reading-time calculation. `moonphase.js` contains separately tested lunar calculations.
- `assets/js/search.js` combines Pagefind posts with bounded, server-side book matches. Keep full book text and its index out of public theme assets and Pagefind exports; see README's site search section.

## Reader invariants

- Keep Ghost `{{content}}` and server-provided `access` authoritative. Client-side UI or preview query parameters do not grant access to chapter content.
- Measure header and mobile-nav heights via `--reader-header-height` and `--reader-mobile-height`; avoid restoring hard-coded sticky offsets. The desktop title stays outside the scrolling chapter list. Check both sides of the 1024px sidebar breakpoint and the 768px fixed-header breakpoint.
- Previous/next navigation follows numeric pattern order across sections. Introduction precedes 1; Pattern List and Goal Index are reference pages. Handle first/last chapters and existing `hd-pt.com/<number>` navigation shortlinks.
- The book catalog currently fetches at most 100 pages. Ghost 6 does not support an unbounded `limit="all"`; revise the strategy if the catalog outgrows the limit.
- Section order is Foundations, Structuring, Direction, Practice, Learning, Space. Their shapes are circle, inverted triangle, parallelogram, square, star, pentagon. Start & End has no numbered shape.
- The site header uses a text wordmark. The six section shapes live in the book subnav; their color/mask properties belong in `screen.css` so all subnav pages have them. Reader chapter titles and numerals use Source Serif 4; list numbers and badges use Public Sans. Section shapes are ink. Only the current sidebar/mobile chapter has a filled shape; other chapter numbers are plain.
- Keep chapter title text parseable as a leading number plus delimiter for PatternPulse. `main.js` wraps the original number first; reader enhancements refine that wrapper and preserve its text meaning.
- Keep research survey aggregates separate from reader declarations. Leave `patternpulse_url` blank until the companion API, migration, and consent flow are deployed.

## Verify the behavior changed

```sh
npm ci
npm test
npm run validate
npx playwright install chromium
npm run test:reader
npm run preview:pages   # home, essays, essay, about, gate on fixtures (port 4174)
npm run package
```

Run the checks relevant to the change. `npm run test:reader` starts its own local fixture server and writes screenshots to `dist/previews/`; an installed Chrome can be used with `PLAYWRIGHT_CHANNEL=chrome`. `npm run preview` starts a manual preview on port 4173 (`PREVIEW_PORT` overrides it).

The preview uses real partials/assets with fixture data and simplified Ghost helpers. It cannot verify Ghost authentication, live content, deployed integrations, or code injection. Distinguish fixture results from real Ghost smoke checks. GScan should report no errors or warnings; custom-font settings map through `--gh-font-heading` / `--gh-font-body`.

`npm run package` creates `dist/cpj-monograph-<version>.zip` from theme templates, assets, partials, and `package.json`. Keep dependencies, docs, tests, preview fixtures, and generated screenshots out of the theme ZIP. Upload `routes.yaml` and `redirects.yaml` separately when those configurations change.

## Content and documentation

Book chapters are Pages tagged with a book section. Posts use one of `essays`, `radar`, or `five-things`. Routing filters use `tag:`, not `primary_tag:`; content-type-first is a display convention, and overlapping content-type tags should be avoided.

Keep setup and command documentation in README, implementation guidance here, and detailed topic notes in `docs/`. Update the relevant source when behavior changes instead of copying instructions into multiple assistant files. `CLAUDE.md` points here. Historical `docs/plans/` files are context, not a current specification.

See [docs/editorial-layout.md](docs/editorial-layout.md) before changing images, footnotes, or sidenote positioning.
