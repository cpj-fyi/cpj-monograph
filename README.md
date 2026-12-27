# Monograph

Ghost 6 theme for [cpj.fyi](https://www.cpj.fyi): essays and books by Clay Parker Jones, including the online edition of Hidden Patterns. It succeeds `cpj-theme`, keeping its reader, access guards, search and tests, and replaces the look with the monograph system: true greys and one yellow, Source Serif 4 and Public Sans (self-hosted variable fonts, SIL OFL), pages ordered by pace from slowest (ink) to fastest (paper), and a footer of four clocks with Clay pedaling across it.

The theme uses Handlebars, plain CSS, and browser JavaScript; production assets need no build step.

## Install on Ghost

1. `npm run package`, then upload `dist/cpj-monograph-2.2.0.zip` in Ghost Admin → Settings → Design → Change theme. Try it on staging first; uploading does not activate it.
2. Upload `routes.yaml` (Settings → Labs → Routes). The homepage now uses `home.hbs`.
3. Pages: set the About page's template to **About** and a `/work/` page (Rooms) to **Work**. Their excerpt is the hero line, the feature image is the portrait or screenshot.
4. Edit the ordered canon in scripts/reading.json and run npm run editorial. Both the homepage and Essays index use that list.
5. Homepage copy and the next book live under Design → Homepage settings.

Radar and Five Things leave the navigation but their routes and templates still work, so old links resolve.

## Local development

Use Node.js 24 and npm. Packaging also requires the `zip` command.

```sh
npm ci
npx playwright install chromium
npm run preview
```

Open `http://127.0.0.1:4173/13-network-of-teams/`. For the rest of the site, `npm run preview:pages` serves the homepage, `/essays/`, an essay, `/about/` and a members-only post (`/members-post/`) on port 4174, plus the reader routes. Set `PREVIEW_PORT` to change the port. The preview renders the real chapter partial and assets with fixture chapters and stubbed Ghost helpers. It does not run Ghost, authenticate members, load live chapter content, or reproduce site code injection.

Useful preview URLs:

| Path or query | Purpose |
| --- | --- |
| `/introduction/`, `/1-true-purpose/`, `/75-movable-everything/` | Beginning and end of chapter navigation |
| `/12-cooperation/`, `/13-network-of-teams/` | Cross-section navigation |
| `/preview-post/` | Editorial heading typography outside the chapter layout |
| `/13-network-of-teams/?pulse=demo` | Expandable strip with clearly labeled simulated data; contributions are not saved |
| `?member=none&access=false` | Anonymous, restricted fixture |
| `?member=preview-reader&access=false` | Signed-in fixture without access |

`member` and `access` are development fixture switches, not production authentication controls. Real entitlement behavior must be checked in Ghost with anonymous, signed-in/unentitled, and entitled readers.

## Checks and packaging

```sh
npm test
npm run validate
npm run test:reader
npm run package
```

| Command | What it does |
| --- | --- |
| `npm test` | Runs moonphase and social-preview metadata regression tests in `test/` |
| `npm run validate` | Runs GScan against Ghost theme requirements |
| `npm run test:reader` | Starts its own fixture server and checks layout at ten widths, sticky titles, chapter shapes, mobile scrolling, pagination, fonts, access guards, and the mocked PatternPulse contract |
| `npm run package` | Creates `dist/cpj-monograph-<version>.zip` using the version in `package.json`. Refuses to run without the eight Diatype WOFF2s (see below) |

For an installed Google Chrome instead of downloaded Chromium, use `PLAYWRIGHT_CHANNEL=chrome npm run test:reader`. Browser screenshots go to `dist/previews/`; both generated output and `node_modules/` are ignored by Git. The PatternPulse browser fixture is synthetic and does not validate a deployed research service.

GScan has an existing **Missing support for custom fonts** warning because the theme does not use Ghost's `--gh-font-heading` and `--gh-font-body` settings. Keep new errors and warnings distinct from that baseline.

## Install in Ghost

1. Run `npm run package` and upload the generated ZIP in Ghost Admin's theme settings.
2. Upload [routes.yaml](routes.yaml) separately through Ghost Admin's Routes settings. Upload [redirects.yaml](redirects.yaml) separately if changing redirects.
3. Configure the custom settings below and check the installed theme with real Ghost content and reader accounts.

The ZIP contains root `.hbs` templates, `package.json`, `assets/`, and `partials/`. It excludes dependencies, tests, preview fixtures, documentation, and routing files. Uploading a theme does not apply routes or deploy PatternPulse.

## Content and routes

Book chapters are **Pages**, tagged with one of `start-end`, `foundations`, `structuring`, `direction`, `practice`, `learning`, or `space`. `page.hbs` detects those tags; selecting the **chapter** custom template uses `custom-chapter.hbs`. Both render [partials/chapter-reader.hbs](partials/chapter-reader.hbs), so changes to the reader belong there.

Numbered chapters use titles such as `13. Network of Teams` and slugs such as `13-network-of-teams`. Previous/next navigation sorts chapters numerically across sections, with Introduction before pattern 1. Pattern List and Goal Index remain reference pages rather than intermediate chapters. The catalog fetch is capped at 100 pages; revisit it if the book grows beyond that limit.

Posts use one content-type tag: `essays`, `radar`, or `five-things`. Put it first for consistent labels and related-post selection. The actual collection filters in `routes.yaml` use `tag:`, so they match any tag position. Avoid assigning multiple content-type tags to the same post; [Ghost collections should have distinct membership](https://docs.ghost.org/themes/routing#limitations-troubleshooting).

| Route | Source |
| --- | --- |
| `/` | `index.hbs` |
| `/essays/`, `/radar/`, `/five-things/` | Tag-filtered post collections |
| `/posts/` | Remaining posts |
| `/everything/`, `/tags/`, `/rss/` | Custom route templates |
| `/tag/<slug>/`, `/author/<slug>/` | Ghost taxonomy archives |

## Settings

The source of truth is `config.custom` in [package.json](package.json). These settings appear in Ghost's site design controls:

| Setting | Purpose |
| --- | --- |
| `book_title`, `book_author`, `book_description` | Book identity and description |
| `footer_tagline` | Footer copy |
| `art_url` | Base URL for generated post artwork |
| `patternpulse_url` | Deployed PatternPulse HTTPS origin; blank disables the integration |

## Social previews

`default.hbs` leaves social metadata to Ghost for home and archive pages, and for
installations without `art_url`. For every post and page (feature image or not:
feature images are in-page pictures, not share cards),
`partials/post-social-meta.hbs` supplies one OG image and
one Twitter image: the explicit per-channel social image when set, otherwise the
generated `art_url/<slug>.png`. Social titles and descriptions retain editor
overrides. Only generated images are declared as 1200 × 630.

That branch uses `ghost_head exclude="social_data"` so Ghost cannot append the
site cover as a second preview image. Canonical URLs, SEO metadata, JSON-LD,
feeds, code injection and Ghost integrations still come from `ghost_head`.
Do not restore an extra image tag before an unfiltered `ghost_head`: Messages
can combine both images into a collage. Client-side tag removal cannot fix
previews fetched without JavaScript.

The automated tests render the actual head/partial against a Ghost-helper
fixture. After installing, check the served HTML for one `og:image`, one
`twitter:image`, and one `twitter:card` on generated-art posts and book pages.
Check feature-image posts when available. Archives may legitimately have no
image and use a `summary` card; verify that no duplicate tags are added.
Existing Messages previews may remain cached.

When installing a versioned ZIP, preserve all custom theme settings from the
previous installation, including `patternpulse_url`.

## Reader architecture

### Site search

`assets/js/search.js` merges Pagefind's public post results with full-book
matches from `https://mcp.hd-pt.com/search`. Essays come first (up to six), then
Hidden Patterns (up to seven), each pattern drawn with its numbered family shape
as in the reader sidebar. Pagefind results render as soon as they arrive while the
book service finishes. Query words are marked only after escaping. With an empty
query the panel offers a few suggested searches. Patterns carry
a fixed short opening preview and a chapter link; full chapter access still
uses Ghost's existing permissions. The private book index never reaches the
browser. The companion Worker searches all 75 patterns and caps previews at
40 words / 280 characters. Do not replace it with a public Pagefind book export.

The two sources have independent six-second timeouts. If either fails, the other
still works. When book search is unavailable, publicly crawled chapter previews
can appear in Pagefind results. Clearing or closing search cancels the current
request and discards stale results. `test/search.test.js` covers these cases.
The public Pagefind index still refreshes through `.github/workflows/pagefind.yml`;
chapter headings explicitly participate in that index, including gated pages.

### Chapter layout

| Area | Files and behavior |
| --- | --- |
| Shared chapter layout | `partials/chapter-reader.hbs`; sidebar title stays visible while its chapter list scrolls |
| Navigation and scrolling | `assets/css/book-reader.css`, `assets/js/book-reader.js`; measured sticky offsets, Source Serif chapter numerals, a filled shape for the current chapter, and section-aware previous/next links |
| Previous/next chapters | `partials/chapter-pagination.hbs` supplies a title/URL/tag catalog; JavaScript builds numeric cross-section navigation and replaces matching authored navigation buttons |
| Heading typography | `assets/css/typography.css`; Source Serif 4 for direct editorial H2s, Public Sans for H3/H4, and compact heading spacing; preserves embedded resource headings |
| PatternPulse | `assets/css/pattern-pulse.css`, `assets/js/pattern-pulse.js`; optional expandable research strip and contribution link; see [integration setup](docs/patternpulse.md) |

Interface labels and metadata use Public Sans. Chapter titles and numerals use Source Serif 4.

The body uses Freight Text Pro with Georgia and Times fallbacks. The theme and preview share `partials/fonts.hbs`, which loads the live site's Adobe Fonts project (`joj4bxo`). Previewing Freight requires an internet connection; the proprietary font files are served by Adobe and are not bundled.

## Native resources and editorial layout

Chapter HTML cards with `.hp-native-resource` and `data-hp-native-resource` use `assets/css/native-resources.css` and `assets/js/native-resources.js`. Resources stay inside Ghost chapter content so Ghost access controls apply. The Length Limit resource adds filtering, compare/read views, and an expanded dialog; other resource cards work without JavaScript.

After activating these assets, remove only duplicate native-resource CSS/JS from page code injection. Preserve Paperdeck and unrelated injections. Download links remain in the HTML cards and point to Ghost file storage.

See [AGENTS.md](AGENTS.md) for implementation guidance and [editorial layout notes](docs/editorial-layout.md) for images, sidenotes, footnotes, and reading-time exclusions.

## License

The theme package declares MIT. Bundled Source Serif 4 and Public Sans are under the SIL Open Font License 1.1; see `assets/fonts/monograph/`. Other bundled libraries retain their own notices.

## Monograph 2.1 rollout

Upload the theme ZIP to Ghost. Existing routes and redirects stay put. Check the homepage copy in Design before activation. The default book description is generic. Confirm the About contact disclaimer before publishing it.

- **About.** Add an H2 called Before followed immediately by a three-column table (Years, Role, Organization). Use a single Markdown card for both. Confirm dates and credits. Set Past audiences in Design to a complete sentence or leave blank.
- **Press.** Publish a public page at /press/ with the Press template. Use H3 headings One line, 50 words, 150 words, each followed by one paragraph. Under H3 Portraits add two Ghost file cards with full-resolution files and credits in their descriptions. Finish with H3 Facts. The link appears on About once the page exists. Copy requires HTTPS. With JS off, select text manually.
- **Essays.** Add internal tags such as #pattern-13 and #pattern-14 to list chapters below an essay, including without JS. Inline chapter links and hd-pt.com/13 links in paragraphs trigger separate notes. The existing reader handles access. Regenerate with node scripts/patterns.mjs if chapter URLs or Buy index names change.
- **Rooms.** Keep /work/ on the Work template. Add up to two Ghost button cards for Try Rooms and Read the making notes (#making-notes). Only include the second when there are notes. Follow H2 How it works with a three-item ordered list and H2 Why I made it with prose. Publish updates with only #notes-rooms. The newest 100 appear in the log. These are public posts with their own URLs. Hiding them from lists does not prevent indexing by search, external feeds or sitemap consumers.
- **Contact and Talks.** Retain their custom templates. Verify a receipt enquiry on staging with the worker connected. The topic is sent in JSON and prefixed to the message for workers that ignore extra fields.
- **Footer.** Verify the secondary navigation in Ghost. Links now use each navigation item's URL directly.
- **QA.** Run npm test, npm run validate, npm run test:reader and npm run test:pages. The latter writes fixture screenshots under dist/previews. Browser fixtures mock Ghost data, the clipboard and contact endpoint. Check member sessions, real delivery and site injection separately.

## Essay references in 2.2

For new essays, link to a chapter or hd-pt.com/13 in the prose. The theme adds a note at the first reference and builds a numbered list below the essay. Each note is drawn like a row of the book's chapter sidebar: the number on its family shape, the name, and a small line with the kind of link or the book's name. It is a margin note from 1200px wide and an inline row below that. The list below the essay carries the same family marks. Families are assigned by pattern number in PATTERN_FAMILIES in main.js. For a server-rendered list or a different selection, add internal Ghost tags such as #pattern-13. A set of pattern tags replaces the entire curated list on that post. Inline chapter links still get notes.

The archive index in scripts/essay-patterns.json maps a published slug to pattern numbers and short verbatim text anchors. For a lateral link, supply anchor, kind (In practice, Early thinking or Counterpoint) and a short public note. Run npm run editorial after editing either JSON file, then npm test and npm run validate before packaging. The generator also builds chapter links from this index. Ghost tag overrides apply to the essay only, so mirror deliberate changes in the index to keep both directions aligned. A changed passage loses its note if its anchor disappears, but the listed chapter stays. No post body, publication timestamp or subscriber email is involved.

## Essay header and topics (2.8)

The essay header puts the kicker (Essay, plus a Canon flag on featured essays) in the label column, then the title, the dek and a ruled register: published date, reading time, topics (the essays collection tag is left out) and the patterns the essay uses. `initRegister` in main.js copies the patterns from the "Patterns in this essay" band, so tagging stays the only source; with more than six it shows the numbered shapes without names. Under the essay, topics appear as one "Filed under" line. /tags/ is titled Topics: the six most-used topics (retired series excluded) as large counts, then a three-column A–Z index. Topic archives link back to it.

## Diatype and the drawing set (3.0)

Type is ABC Diatype and Diatype Mono, shared with Particulars, with Alt t (`ss03`) everywhere. Tabular figures (`tnum`) go only on digit runs: `initDigits()` in `main.js` wraps each one in `<span class="dnum">`, because Diatype's `tnum` also swaps in wide spaces and punctuation.

The fonts are licensed (Dinamo web licence for cpj.fyi) and **must never be committed**: this repository is public. Put the eight WOFF2s from the Dinamo order in `assets/fonts/diatype/` (gitignored): `ABCDiatype-{Light,LightItalic,Regular,RegularItalic,Medium,Bold}.woff2` and `ABCDiatypeMono-{Regular,Medium}.woff2`. `npm run package` adds them to the zip and stops if any are missing (`ALLOW_NO_DIATYPE=1` overrides, and the site then falls back to Public Sans).

`assets/css/drawing-set.css` loads last and holds the type and the texture. Each texture means one thing, one per surface:

- **Hatching** on the bottom edge of every ink band. Density is pace: the homepage is densest (10px), essays are open (16px).
- **Plan grid** under figures and ground bands.
- **Hairlines** on the essay register.
- **Mono labels**: Diatype Mono caps for callouts, dates and figure labels. A figure label reads "Fig. N · Title", with the title from the card's own heading or caption.

## Essay curation

In scripts/reading.json, canon sets the order, selected includes the company cases and experiment groups those cases in their own section. Essays absent from both lists stay in Everything and search. The chronological archive currently handles 200 posts. Each essays entry has three read slugs. Ghost returns them oldest first using live titles and excerpts. The role-clarity retrospective intentionally links the older template. New essays default to three canon picks until assigned. Update static titles and dates here after renaming essays. Set minutes if the Ghost card estimate includes embedded markup (use proseWords on the original article content at 275 words per minute). Rebuild and commit generated partials with their inputs.

## Writing and Works (3.0)

Deploy the theme and the two additional static routes in routes.yaml together. Keep legacy collection membership and permalinks intact. /writing/ and the three previous archive indexes use partials/writing-index.hbs. New posts can use the writing tag with the default posts permalink. The index currently requests three pages of 100. Extend the queries before the archive reaches 300.

scripts/writing.json records historical URLs, subjects, selections, index notes and chapter references. Add a row for a new post to curate it. Until then live posts appear in Other writing. scripts/essay-patterns.json and scripts/reading.json retain the original pattern annotations and reading lists. Run npm run editorial, npm test, node scripts/test-writing.mjs, npm run validate and npm run package. Works is a static template in works.hbs. No Ghost post edits are needed.
