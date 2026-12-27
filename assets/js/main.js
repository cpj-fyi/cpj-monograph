/**
 * CPJ Theme - Main JavaScript
 * Handles mobile menu, smooth scrolling, and other interactions
 */

(function() {
    'use strict';

    // DOM Ready
    document.addEventListener('DOMContentLoaded', function() {
        initRadarMode();
        initMobileMenu();
        initSmoothScroll();
        initChapterProgress();
        initNumberedLinks();
        initDateTimeMoonphase();
        initCurrentChapter();
        initRadarScan();
        initMobileChapterNav();
        initChapterTitleStyling();
        initCommentCounts();
        initSubscriberCount();
        initRetailerTracking();
        initEssayFigures(); // before reading time: wraps loose figure cards
        initPostExtras();   // footnotes + sidenotes + math, in order
        initRegister();
        initEverything();
        initDigits();       // last: wraps digit runs for Diatype's tabular figures
        document.querySelector('[data-open-search]')?.addEventListener('click', e => {
            const trigger = document.getElementById('search-trigger');
            if (trigger) { e.preventDefault(); trigger.click(); }
        });
    });

    function initPostExtras() {
        var postBody = document.querySelector('.post-body');
        if (!postBody) return;

        initReadingTimeRecalc();
        transformMarkdownImages(postBody);
        transformFootnotes(postBody);
        addPatternNotes(postBody);
        initSidenotes();
        loadAndRenderMath(postBody).then(function(rendered) {
            if (rendered && typeof positionSidenotes === 'function') {
                positionSidenotes();
            }
        });
    }

    /**
     * Markdown image normalization — Ghost's markdown card emits standalone
     * images as <p><img></p> (or <p><a><img></a></p> when linked), without
     * the kg-image-card figure wrapper the Koenig image card produces. Wrap
     * those so they pick up the same inset/wide/full + float-wrap styling.
     *
     * Captions: ![alt](src "title") renders a <figcaption> from the title;
     * if no title is set, the alt text is used as the caption instead and
     * the img's alt is cleared so screen readers don't double-read it (the
     * figcaption serves as the accessible description).
     */
    function transformMarkdownImages(postBody) {
        var paragraphs = postBody.querySelectorAll('p');
        Array.prototype.forEach.call(paragraphs, function(p) {
            if (p.children.length !== 1) return;
            // Bail if there's any non-whitespace text content alongside the image.
            if (p.textContent && p.textContent.trim() !== '') return;

            var child = p.firstElementChild;
            var img = null;
            var subject = null; // node to move into the new figure
            if (child.nodeName === 'IMG') {
                img = child;
                subject = child;
            } else if (child.nodeName === 'A' &&
                       child.children.length === 1 &&
                       child.firstElementChild.nodeName === 'IMG') {
                img = child.firstElementChild;
                subject = child;
            } else {
                return;
            }

            var figure = document.createElement('figure');
            figure.className = 'kg-card kg-image-card';
            figure.appendChild(subject);

            // Caption: prefer title (![alt](src "title")), fall back to alt.
            var titleAttr = img.getAttribute('title');
            var altAttr = img.getAttribute('alt');
            var captionText = '';
            if (titleAttr && titleAttr.trim()) {
                captionText = titleAttr.trim();
                // Strip the title so the browser doesn't also show it as a tooltip.
                img.removeAttribute('title');
            } else if (altAttr && altAttr.trim()) {
                captionText = altAttr.trim();
                // figcaption now serves as the accessible description.
                img.setAttribute('alt', '');
            }

            if (captionText) {
                figure.classList.add('kg-card-hascaption');
                var figcaption = document.createElement('figcaption');
                figcaption.textContent = captionText;
                figure.appendChild(figcaption);
            }

            p.parentNode.replaceChild(figure, p);
        });
    }

    /**
     * Everything archive
     * Sorts items by data-date desc, injects year H2 headings, builds the
     * year-jump nav at the top.
     */
    function initEverything() {
        var list = document.getElementById('archive-list');
        if (!list) return;

        var items = Array.prototype.slice.call(list.querySelectorAll('.mono-list-item'));
        if (!items.length) return;

        // Dedupe (paginated {{#get}} blocks may overlap if Ghost returns
        // fewer than expected per page).
        var seen = {};
        items = items.filter(function(item) {
            var key = item.dataset.date + '|' + item.href;
            if (seen[key]) {
                item.remove();
                return false;
            }
            seen[key] = true;
            return true;
        });

        // Count items per year.
        var countsByYear = {};
        items.forEach(function(item) {
            var y = item.dataset.year;
            countsByYear[y] = (countsByYear[y] || 0) + 1;
        });

        // Sort by data-date desc.
        items.sort(function(a, b) {
            return b.dataset.date.localeCompare(a.dataset.date);
        });

        var fragment = document.createDocumentFragment();
        var years = [];
        var currentYear = null;

        items.forEach(function(item) {
            var year = item.dataset.year;
            if (year !== currentYear) {
                currentYear = year;
                years.push(year);

                var heading = document.createElement('h2');
                heading.className = 'archive-year-heading';
                heading.id = 'year-' + year;

                var titleEl = document.createElement('span');
                titleEl.className = 'archive-year-heading-text';
                titleEl.textContent = year;
                heading.appendChild(titleEl);

                var countEl = document.createElement('span');
                countEl.className = 'archive-year-heading-count';
                var n = countsByYear[year];
                countEl.textContent = n + (n === 1 ? ' Post' : ' Posts');
                heading.appendChild(countEl);

                fragment.appendChild(heading);
            }
            fragment.appendChild(item);
        });

        list.innerHTML = '';
        list.appendChild(fragment);

        var nav = document.getElementById('archive-year-nav');
        if (!nav || !years.length) return;

        years.forEach(function(year, i) {
            var link = document.createElement('a');
            link.href = '#year-' + year;
            link.textContent = year;
            link.className = 'archive-year-nav-link';
            link.addEventListener('click', function(e) {
                var target = document.getElementById('year-' + year);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            });
            nav.appendChild(link);
            if (i < years.length - 1) {
                var sep = document.createElement('span');
                sep.className = 'archive-year-nav-sep';
                sep.setAttribute('aria-hidden', 'true');
                sep.textContent = '|';
                nav.appendChild(sep);
            }
        });
    }

    /**
     * Markdown footnote transform — converts Ghost's pandoc-style footnote
     * output into the existing <aside class="sidenote"> DOM.
     *
     * Ghost's markdown card uses markdown-it-footnote, so [^id] / [^id]: ...
     * is parsed BEFORE we see the DOM. We consume that output:
     *
     *   marker:  <sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>
     *   defs:    <section class="footnotes"><ol class="footnotes-list">
     *              <li id="fn1" class="footnote-item">
     *                <p>…content… <a href="#fnref1" class="footnote-backref">↩︎</a></p>
     *              </li> …
     *            </ol></section>
     *
     * Each <li.footnote-item> becomes <aside class="sidenote" data-fnref="N">.
     * Each <sup.footnote-ref> is replaced with a <span data-fnmarker="N">
     * placeholder; initSidenotes (further down) swaps that for a numbered
     * <sup class="sidenote-ref">. The footnote section is removed at the end.
     */
    function transformFootnotes(postBody) {
        var sections = postBody.querySelectorAll('section.footnotes');
        if (!sections.length) return;

        var BLOCK = /^(P|LI|BLOCKQUOTE|H[1-6]|FIGURE|FIGCAPTION|DL|DD)$/;

        // Each markdown card emits its own <section.footnotes> with ids that
        // restart at fn1, so we process sections in document order, scoping
        // each section's refs to the range between the previous section
        // (exclusive) and this section (exclusive). Marker ids are prefixed
        // with the section index to keep cross-card fn1 collisions distinct.
        sections.forEach(function(section, sectionIdx) {
            var prevSection = sectionIdx > 0 ? sections[sectionIdx - 1] : null;

            // Collect definitions keyed by numeric id (Ghost emits id="fn1", "fn2", …).
            var defs = new Map();
            section.querySelectorAll('li.footnote-item').forEach(function(li) {
                var id = (li.id || '').replace(/^fn/, '');
                if (!id) return;
                // Clone so stripping the backref doesn't mutate the source list.
                var clone = li.cloneNode(true);
                clone.querySelectorAll('a.footnote-backref').forEach(function(a) {
                    // Trim trailing whitespace before the backref so the aside text
                    // doesn't end with a stray space.
                    var prev = a.previousSibling;
                    if (prev && prev.nodeType === Node.TEXT_NODE) {
                        prev.nodeValue = prev.nodeValue.replace(/\s+$/, '');
                    }
                    a.remove();
                });
                defs.set(id, clone.innerHTML.trim());
            });

            // Replace each marker <sup> belonging to this section with a placeholder
            // span and emit an aside after the marker's nearest block ancestor.
            var emitted = new Set();
            postBody.querySelectorAll('sup.footnote-ref').forEach(function(sup) {
                // Restrict to refs in this section's document-range.
                if (!(section.compareDocumentPosition(sup) & Node.DOCUMENT_POSITION_PRECEDING)) return;
                if (prevSection && !(prevSection.compareDocumentPosition(sup) & Node.DOCUMENT_POSITION_FOLLOWING)) return;

                // Pull id from the href; markdown-it-footnote always emits #fnN.
                var anchor = sup.querySelector('a[href^="#fn"]');
                if (!anchor) return;
                var id = anchor.getAttribute('href').replace(/^#fn/, '');
                if (!defs.has(id)) return;

                // Namespace by section index to survive cross-card id collisions.
                var markerId = sectionIdx + ':' + id;

                var placeholder = document.createElement('span');
                placeholder.setAttribute('data-fnmarker', markerId);
                sup.parentNode.replaceChild(placeholder, sup);

                // Multi-reference footnote: only emit one aside (positioned at the
                // first marker); subsequent markers still get a numbered <sup>.
                if (emitted.has(id)) return;
                emitted.add(id);

                var aside = document.createElement('aside');
                aside.className = 'sidenote';
                aside.setAttribute('data-fnref', markerId);
                aside.innerHTML = defs.get(id);

                // Walk up to nearest block ancestor; for LI inside UL/OL, jump to the list.
                var blockAncestor = placeholder;
                while (blockAncestor && blockAncestor.parentNode !== postBody) {
                    if (BLOCK.test(blockAncestor.nodeName)) break;
                    blockAncestor = blockAncestor.parentNode;
                }
                if (!blockAncestor || blockAncestor === postBody) blockAncestor = placeholder;
                if (blockAncestor.nodeName === 'LI' && blockAncestor.parentNode &&
                    /^(UL|OL)$/.test(blockAncestor.parentNode.nodeName)) {
                    blockAncestor = blockAncestor.parentNode;
                }
                // When multiple markers share a block ancestor, walk past any
                // sidenotes already emitted for it so document order matches
                // marker order. (Inserting at nextSibling alone reverses pairs.)
                var insertionPoint = blockAncestor.nextSibling;
                while (insertionPoint &&
                       insertionPoint.nodeType === Node.ELEMENT_NODE &&
                       insertionPoint.nodeName === 'ASIDE' &&
                       insertionPoint.classList.contains('sidenote')) {
                    insertionPoint = insertionPoint.nextSibling;
                }
                blockAncestor.parentNode.insertBefore(aside, insertionPoint);
            });
        });

        // Drop each footnote section and its <hr.footnotes-sep>. The hr may no
        // longer be the section's immediate previousElementSibling because we
        // just inserted sidenotes into the surrounding flow, so skip past any
        // sidenotes when locating it.
        sections.forEach(function(section) {
            var sep = section.previousElementSibling;
            while (sep && sep.nodeName === 'ASIDE' && sep.classList.contains('sidenote')) {
                sep = sep.previousElementSibling;
            }
            if (sep && sep.nodeName === 'HR' && sep.classList.contains('footnotes-sep')) {
                sep.remove();
            }
            section.remove();
        });
    }

    /**
     * Math rendering gate + dynamic KaTeX loader. Only loads KaTeX if
     * the post-body text contains math delimiters.
     */
    function postNeedsMath(postBody) {
        return /\$|\\\(|\\\[/.test(postBody.textContent);
    }

    function loadScript(src) {
        return new Promise(function(resolve, reject) {
            var s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
        });
    }

    function loadKatex() {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = '/assets/lib/katex/katex.min.css';
        document.head.appendChild(link);
        return loadScript('/assets/lib/katex/katex.min.js')
            .then(function() { return loadScript('/assets/lib/katex/auto-render.min.js'); });
    }

    function loadAndRenderMath(postBody) {
        if (!postNeedsMath(postBody)) return Promise.resolve(false);
        return loadKatex().then(function() {
            window.renderMathInElement(postBody, {
                delimiters: [
                    { left: '$$', right: '$$', display: true },
                    { left: '\\[', right: '\\]', display: true },
                    { left: '\\(', right: '\\)', display: false },
                    { left: '$',  right: '$',  display: false },
                ],
                throwOnError: false,
                strict: false,
                ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
            });
            return true;
        }).catch(function(err) {
            // Containing failures here keeps initReadingTimeRecalc running
            // on the caller's chain even if KaTeX 404s or throws.
            if (typeof console !== 'undefined') console.warn('[math] load/render failed:', err);
            return false;
        });
    }

    /**
     * Sidenotes — Medium-style margin notes (issue #9)
     *
     * Author convention: drop <aside class="sidenote">…</aside> after a
     * paragraph in a Ghost HTML card. This finds them, numbers them,
     * inserts an inline [N] superscript marker at the end of the
     * preceding text element, and (on desktop ≥1200px) positions each
     * aside in the right margin top-aligned with its marker.
     */
    // The six Hidden Patterns families, by pattern number, with their marks.
    const PATTERN_FAMILIES = [
        [1, 12, 'foundations', 'Foundations'], [13, 25, 'structuring', 'Structuring'],
        [26, 43, 'direction', 'Direction'], [44, 56, 'practice', 'Practice'],
        [57, 67, 'learning', 'Learning'], [68, 75, 'space', 'Space']
    ];

    function patternFamily(n) {
        const f = PATTERN_FAMILIES.find(([lo, hi]) => n >= lo && n <= hi);
        return f ? { slug: f[2], name: f[3] } : null;
    }

    function patternMark(slug, className) {
        const mark = document.createElement('span');
        mark.className = 'mono-mark' + (className ? ' ' + className : '');
        mark.dataset.section = slug;
        mark.setAttribute('aria-hidden', 'true');
        return mark;
    }

    /**
     * A pattern cross-reference, drawn like a row of the book's chapter
     * sidebar: the number on its family shape, the name, and a small line
     * naming the book (or the kind of link). Margin note from 1200px,
     * inline row below that.
     */
    function patternNoteLink(n, pattern, kind) {
        const family = patternFamily(Number(n));
        const a = document.createElement('a');
        a.href = pattern.url;
        a.className = 'mono-pn';
        a.setAttribute('aria-label', 'Hidden Patterns, pattern ' + n + ': ' + pattern.name + (kind ? ' (' + kind + ')' : ''));
        const badge = document.createElement('span');
        badge.className = 'reader-badge';
        if (family) badge.dataset.section = family.slug;
        const num = document.createElement('span');
        num.className = 'reader-badge-number';
        num.textContent = n;
        badge.append(num);
        const text = document.createElement('span');
        text.className = 'mono-pn-text';
        const name = document.createElement('span');
        name.className = 'mono-pn-name';
        name.textContent = pattern.name;
        const meta = document.createElement('span');
        meta.className = 'mono-pn-meta';
        meta.textContent = kind || 'Hidden Patterns';
        text.append(name, meta);
        a.append(badge, text);
        return a;
    }

    /**
     * The essay header's register lists the patterns the essay uses, read
     * from the "Patterns in this essay" band so there is one source of truth.
     * With more than six, the names drop and only the numbered shapes show.
     */
    function initRegister() {
        const row = document.querySelector('.mono-register-patterns');
        const items = document.querySelectorAll('.mono-patterns .mono-list-item');
        if (!row || !items.length) return;
        const dd = row.querySelector('dd');
        const compact = items.length > 6;
        items.forEach(item => {
            const n = Number(item.querySelector('.mono-label')?.textContent.replace(/\D/g, ''));
            // The title also contains the editorial note after a line break.
            const title = item.querySelector('.mono-list-title')?.cloneNode(true);
            title?.querySelector('.mono-note')?.remove();
            const name = title?.textContent.trim();
            const kind = item.dataset.kind;
            const description = kind ? name + ' (' + kind + ')' : name;
            if (!n || !name) return;
            const family = patternFamily(n);
            const a = document.createElement('a');
            a.href = item.href;
            a.title = n + '. ' + description;
            a.setAttribute('aria-label', 'Pattern ' + n + ': ' + description);
            const badge = document.createElement('span');
            badge.className = 'reader-badge';
            if (family) badge.dataset.section = family.slug;
            const num = document.createElement('span');
            num.className = 'reader-badge-number';
            num.textContent = n;
            badge.append(num);
            a.append(badge);
            if (!compact) {
                const label = document.createElement('span');
                label.className = 'mono-register-name';
                label.textContent = name;
                if (kind) {
                    const meta = document.createElement('span');
                    meta.className = 'mono-pn-meta';
                    meta.textContent = kind;
                    label.append(meta);
                }
                a.append(label);
            }
            dd.append(a);
        });
        if (dd.children.length) row.hidden = false;
    }

    // Mark each row of the "Patterns in this essay" band with its family.
    function markPatternBand(section) {
        section?.querySelectorAll('.mono-list-item').forEach(row => {
            const label = row.querySelector('.mono-label');
            const family = label && patternFamily(Number(label.textContent));
            if (!family || label.querySelector('.mono-mark')) return;
            label.prepend(patternMark(family.slug));
        });
    }

    function addPatternNotes(body) {
        const patterns = window.cpjPatterns;
        if (!patterns) return;
        const byPath = new Map(Object.entries(patterns).map(([n, p]) => [p.url, n]));
        const content = body.querySelector('.content');
        if (!content) return;
        const anchors = new Map();
        // Prefer the author's actual link over the editorial excerpt.
        content.querySelectorAll('a[href]').forEach(link => {
            if (link.closest('figure,.kg-bookmark-card,.sidenote-ref')) return;
            let url;
            try { url = new URL(link.href); } catch { return; }
            const path = url.pathname.replace(/\/?$/, '/');
            const short = url.hostname === 'hd-pt.com' && path.match(/^\/(\d{1,2})\/$/);
            const n = short ? String(Number(short[1])) :
                [location.hostname,'cpj.fyi','www.cpj.fyi'].includes(url.hostname) && byPath.get(path);
            if (patterns[n] && !anchors.has(n)) anchors.set(n, link);
        });
        const normalize = text => text.toLowerCase().replace(/\s+/g, ' ').trim();
        const blocks = [...content.querySelectorAll('p,li,h2,h3,h4,blockquote')];
        const band = body.parentElement.querySelector('.mono-patterns');
        band?.querySelectorAll('[data-anchor]').forEach(row => {
            const n = row.dataset.pattern;
            if (anchors.has(n)) return;
            const phrase = normalize(row.dataset.anchor);
            const block = blocks.find(el => normalize(el.textContent).includes(phrase));
            if (block) anchors.set(n, block);
        });

        // Future essays can use plain chapter links without adding internal tags.
        if (anchors.size && !band) {
            const section = document.createElement('section');
            section.className = 'mono-band mono-band-ground mono-patterns';
            section.innerHTML = '<div class="mono-wrap mono-row"><h2 class="mono-label mono-row-label">Patterns in this essay</h2><div class="mono-row-body mono-list"></div></div>';
            for (const n of [...anchors.keys()].sort((a,b) => a-b)) {
                const link = document.createElement('a');
                link.className = 'mono-list-item';
                link.href = patterns[n].url;
                link.innerHTML = '<span class="mono-label"></span><span class="mono-list-title"></span>';
                link.firstChild.textContent = n.padStart(2,'0');
                link.lastChild.textContent = patterns[n].name;
                section.querySelector('.mono-list').append(link);
            }
            body.after(section);
        }
        markPatternBand(body.parentElement.querySelector('.mono-patterns'));
        for (const [n, target] of anchors) {
            const footnote = target.closest('aside.sidenote');
            const ref = footnote?.dataset.fnref;
            const marker = ref && [...content.querySelectorAll('[data-fnmarker]')].find(el => el.dataset.fnmarker === ref);
            const para = (marker || target).closest('p,li,h2,h3,h4,blockquote');
            if (!para || (footnote && !marker)) continue;
            const note = document.createElement('aside');
            note.className = 'mono-pattern-note';
            note.patternAnchor = para;
            const kind = band?.querySelector('[data-pattern="' + n + '"]')?.dataset.kind;
            note.append(patternNoteLink(n, patterns[n], kind));
            // Keep lists valid and preserve the author’s footnote association.
            let after = para;
            while (after.parentElement && after.parentElement !== content) after = after.parentElement;
            while (after.nextElementSibling?.matches('aside.sidenote,.mono-pattern-note')) after = after.nextElementSibling;
            after.after(note);
        }
    }

    function initSidenotes() {
        var body = document.querySelector('.post-body');
        if (!body) return;

        var sidenotes = body.querySelectorAll('aside.sidenote');
        if (!sidenotes.length && !body.querySelector('.mono-pattern-note')) return;

        var isDesktop = function() { return window.matchMedia('(min-width: 1200px)').matches; };

        sidenotes.forEach(function(note, i) {
            var num = i + 1;
            note.id = 'sn-' + num;
            note.setAttribute('role', 'note');

            // Number prefix inside the first paragraph (or aside if flat).
            var numEl = document.createElement('span');
            numEl.className = 'sidenote-num';
            numEl.textContent = num;
            var firstP = note.querySelector('p');
            if (firstP) {
                firstP.insertBefore(numEl, firstP.firstChild);
            } else {
                note.insertBefore(numEl, note.firstChild);
            }

            // Close button — appended after content so SR reads note before encountering it,
            // positioned absolute top-right via CSS.
            var closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'sidenote-close';
            closeBtn.setAttribute('aria-label', 'Close footnote');
            closeBtn.innerHTML = '<span aria-hidden="true">&times;</span>';
            closeBtn.addEventListener('click', function() {
                note.classList.remove('is-open');
                var refLink = document.querySelector('#snref-' + num + ' a');
                if (refLink) refLink.focus();
            });
            note.appendChild(closeBtn);

            // Build the inline ref marker.
            var ref = document.createElement('sup');
            ref.className = 'sidenote-ref';
            ref.id = 'snref-' + num;

            var link = document.createElement('a');
            link.href = '#sn-' + num;
            link.textContent = num;
            link.setAttribute('aria-label', 'Footnote ' + num);
            link.addEventListener('click', function(e) {
                if (isDesktop()) return; // desktop: regular anchor (sidenote already visible)
                e.preventDefault();
                sidenotes.forEach(function(n) {
                    if (n !== note) n.classList.remove('is-open');
                });
                note.classList.toggle('is-open');
                if (note.classList.contains('is-open')) {
                    closeBtn.focus();
                }
            });
            ref.appendChild(link);

            // Markdown-footnote asides have data-fnref pointing to a
            // pre-positioned <span data-fnmarker> that we replace with the ref.
            var fnref = note.getAttribute('data-fnref');
            if (fnref) {
                var marker = body.querySelector('span[data-fnmarker="' + CSS.escape(fnref) + '"]');
                if (marker && marker.parentNode) {
                    marker.parentNode.replaceChild(ref, marker);
                } else {
                    // Marker missing (shouldn't happen if Pass 2/3 ran cleanly) —
                    // fall back to preceding-element placement.
                    var fallback = findRefTarget(note);
                    if (fallback) fallback.appendChild(ref);
                }
            } else {
                // HTML-card aside: existing behavior — append at end of preceding text.
                var target = findRefTarget(note);
                if (!target) return;
                target.appendChild(ref);
            }
        });

        // Dismiss popover on tap outside or Escape (mobile only).
        document.addEventListener('click', function(e) {
            if (isDesktop()) return;
            var open = document.querySelector('aside.sidenote.is-open');
            if (!open) return;
            if (e.target.closest('aside.sidenote, .sidenote-ref')) return;
            open.classList.remove('is-open');
        });

        document.addEventListener('keydown', function(e) {
            if (e.key !== 'Escape') return;
            document.querySelectorAll('aside.sidenote.is-open').forEach(function(n) {
                n.classList.remove('is-open');
            });
        });

        positionSidenotes();

        var raf;
        var rerun = function() {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(positionSidenotes);
        };
        window.addEventListener('resize', rerun);
        body.addEventListener('load', rerun, true);
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(rerun);
        }
    }

    function findRefTarget(sidenote) {
        var prev = sidenote.previousElementSibling;
        var TEXT_TAGS = /^(P|UL|OL|BLOCKQUOTE|H[1-6]|FIGCAPTION|DL|DD|PRE)$/;
        while (prev) {
            if (prev.matches('aside.sidenote')) {
                prev = prev.previousElementSibling;
                continue;
            }
            if (TEXT_TAGS.test(prev.tagName)) return prev;
            // Wrapped card — look inside for a trailing text element.
            var inner = prev.querySelector('p:last-of-type, li:last-of-type, h1, h2, h3, h4, h5, h6');
            if (inner) return inner;
            prev = prev.previousElementSibling;
        }
        return null;
    }

    function positionSidenotes() {
        const body = document.querySelector('.post-body');
        if (!body) return;
        const notes = body.querySelectorAll('aside.sidenote,.mono-pattern-note');
        if (!notes.length) return;
        const bodyTop = body.getBoundingClientRect().top;
        let bottom = bodyTop - 16;
        notes.forEach(note => {
            note.style.top = '';
            if (getComputedStyle(note).position !== 'absolute') return;
            const ref = note.patternAnchor || document.getElementById('snref-' + note.id.slice(3));
            if (!ref || !note.offsetParent) return;
            const y = Math.max(ref.getBoundingClientRect().top, bottom + 16);
            note.style.top = (y - note.offsetParent.getBoundingClientRect().top) + 'px';
            bottom = y + note.offsetHeight;
        });
        body.style.minHeight = bottom > bodyTop ? bottom - bodyTop + 32 + 'px' : '';
    }

    /**
     * Current Chapter Highlighting
     * Highlights the current chapter in the sidebar navigation (desktop)
     * and mobile chapter buttons
     */
    function initCurrentChapter() {
        const chapterLinks = document.querySelectorAll('.chapter-list-link');
        const currentPath = window.location.pathname;

        // Desktop sidebar links
        chapterLinks.forEach(function(link) {
            if (link.getAttribute('href') === currentPath ||
                link.getAttribute('href') === currentPath.replace(/\/$/, '') ||
                link.getAttribute('href') + '/' === currentPath) {
                link.classList.add('is-current');
            }
        });
    }

    /**
     * Mobile Chapter Navigation
     * Horizontal scrollable row of chapter buttons
     * - Extracts chapter numbers from URLs
     * - Highlights current chapter
     * - Scrolls current button into view
     */
    function initMobileChapterNav() {
        const mobileNav = document.querySelector('.mobile-chapter-nav');
        if (!mobileNav) return;

        const buttons = mobileNav.querySelectorAll('.chapter-btn');
        const currentPath = window.location.pathname;

        buttons.forEach(function(btn) {
            const url = btn.getAttribute('data-chapter-url') || btn.getAttribute('href');

            // Extract chapter number from URL (e.g., /13-network-of-teams/ → 13)
            // Only for buttons that don't already have text content (Start & End has labels)
            if (!btn.textContent.trim()) {
                const match = url.match(/\/(\d+)-/);
                if (match) {
                    btn.textContent = match[1];
                }
            }

            // Highlight current chapter
            if (url === currentPath ||
                url === currentPath.replace(/\/$/, '') ||
                url + '/' === currentPath) {
                btn.classList.add('is-current');

                // Scroll current button into view (centered)
                setTimeout(function() {
                    const row = mobileNav.querySelector('.mobile-chapter-nav-inner');
                    if (row) {
                        row.scrollLeft += btn.getBoundingClientRect().left - row.getBoundingClientRect().left
                            - row.clientWidth / 2 + btn.offsetWidth / 2;
                    }
                }, 100);
            }
        });
    }

    /**
     * Chapter Title Styling
     * Wraps leading chapter numbers in a span so they can be styled differently
     * (e.g., roman/upright while the rest of the title is italic)
     */
    function initChapterTitleStyling() {
        const chapterPage = document.querySelector('.chapter-page');
        if (!chapterPage) return;

        const postTitle = chapterPage.querySelector('.post-title');
        if (!postTitle) return;

        const titleText = postTitle.textContent;
        // Match leading number with optional period/colon and space (e.g., "13. ", "13 ", "13: ")
        const match = titleText.match(/^(\d+[.\s:]*\s*)/);

        if (match) {
            const numberPart = match[1];
            const restOfTitle = titleText.slice(numberPart.length);
            postTitle.innerHTML = '<span class="chapter-num">' + numberPart + '</span>' + restOfTitle;
        }
    }

    /**
     * Radar Scan Animation
     * Creates blip effects at random positions during sweep
     */
    function initRadarScan() {
        const radarDots = document.querySelectorAll('.radar-dot');
        if (!radarDots.length) return;

        radarDots.forEach(function(dot) {
            // Trigger blips at random intervals during the sweep
            function scheduleBlip() {
                // Random delay between 0.5s and 3.5s into the 4s animation
                const delay = 500 + Math.random() * 3000;

                setTimeout(function() {
                    dot.classList.add('blip');

                    // Remove blip class after animation completes
                    setTimeout(function() {
                        dot.classList.remove('blip');
                    }, 600);
                }, delay);
            }

            // Schedule blips for each sweep cycle
            scheduleBlip();
            setInterval(function() {
                // 1-3 blips per sweep
                const blipCount = 1 + Math.floor(Math.random() * 3);
                for (let i = 0; i < blipCount; i++) {
                    scheduleBlip();
                }
            }, 4000);
        });
    }

    /**
     * Radar Mode
     * Add body class for radar pages (collection route may not have tag-radar class)
     */
    function initRadarMode() {
        if (document.querySelector('.radar-feed')) {
            document.body.classList.add('tag-radar');
        }
    }

    /**
     * Mobile Menu Toggle
     */
    function initMobileMenu() {
        const menuToggle = document.getElementById('menu-toggle');
        const siteNav = document.getElementById('site-nav');

        if (!menuToggle || !siteNav) return;

        function openMenu() {
            siteNav.classList.add('is-open');
            document.body.classList.add('menu-open');
            menuToggle.setAttribute('aria-expanded', 'true');
        }

        function closeMenu() {
            siteNav.classList.remove('is-open');
            document.body.classList.remove('menu-open');
            menuToggle.setAttribute('aria-expanded', 'false');
        }

        menuToggle.addEventListener('click', function() {
            if (siteNav.classList.contains('is-open')) {
                closeMenu();
            } else {
                openMenu();
            }
        });

        // Close menu on escape key
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && siteNav.classList.contains('is-open')) {
                closeMenu();
            }
        });

        // Close menu when clicking a nav link
        siteNav.querySelectorAll('a').forEach(function(link) {
            link.addEventListener('click', closeMenu);
        });
    }

    /**
     * Smooth Scroll for Anchor Links
     */
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
            anchor.addEventListener('click', function(e) {
                const targetId = this.getAttribute('href');

                // Skip if it's a Ghost portal link
                if (targetId.startsWith('#/portal')) return;

                const target = document.querySelector(targetId);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });
    }

    /**
     * Chapter Reading Progress
     * Shows progress indicator for book chapters
     */
    function initChapterProgress() {
        const chapterContent = document.querySelector('.chapter-content');
        if (!chapterContent) return;

        // Create progress bar
        const progressBar = document.createElement('div');
        progressBar.className = 'reading-progress';
        progressBar.innerHTML = '<div class="reading-progress-bar"></div>';
        document.body.appendChild(progressBar);

        const progressBarInner = progressBar.querySelector('.reading-progress-bar');

        // Update progress on scroll
        function updateProgress() {
            const contentRect = chapterContent.getBoundingClientRect();
            const contentTop = contentRect.top + window.scrollY;
            const contentHeight = chapterContent.offsetHeight;
            const windowHeight = window.innerHeight;
            const scrollTop = window.scrollY;

            const progress = Math.min(100, Math.max(0,
                ((scrollTop - contentTop + windowHeight) / (contentHeight + windowHeight)) * 100
            ));

            progressBarInner.style.width = progress + '%';
        }

        window.addEventListener('scroll', updateProgress, { passive: true });
        updateProgress();
    }

    /**
     * Numbered Links in Chapter Content
     * Adds small-caps styling to links containing numbers (e.g., footnote references)
     * Only applies to chapter pages, in the main content area
     */
    function initNumberedLinks() {
        // Only run on chapter pages (check for chapter-specific elements)
        const chapterBody = document.querySelector('.page-template .post-body .content');
        if (!chapterBody) return;

        // Find all links in the chapter content
        const links = chapterBody.querySelectorAll('a');

        links.forEach(function(link) {
            // Check if link text contains a number
            if (/\d/.test(link.textContent)) {
                link.classList.add('numbered-link');
            }
        });
    }

    /**
     * Date, Time, and Moonphase Display
     * Shows current date/time and watch-style moonphase indicator
     */
    function initDateTimeMoonphase() {
        const dateEl = document.querySelector('.header-date');
        const timeEl = document.querySelector('.header-time');
        const mobileDateEl = document.querySelector('.mobile-date');
        const mobileTimeEl = document.querySelector('.mobile-time');
        const moonDiscs = document.querySelectorAll('.moonphase-disc');
        const moonphaseEl = document.getElementById('header-moonphase');

        if (!dateEl || !timeEl) return;

        function updateDateTime() {
            const now = new Date();

            // Format date: "Mon, Jan 19"
            const dateOptions = { weekday: 'short', month: 'short', day: 'numeric' };
            const dateStr = now.toLocaleDateString('en-US', dateOptions).toUpperCase();
            dateEl.textContent = dateStr;
            if (mobileDateEl) mobileDateEl.textContent = dateStr;

            // Format time: "10:30 AM"
            const timeOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
            const timeStr = now.toLocaleTimeString('en-US', timeOptions);
            timeEl.textContent = timeStr;
            if (mobileTimeEl) mobileTimeEl.textContent = timeStr;
        }

        /**
         * Rotate the moon disc based on current phase
         * The existing two-moon SVG advances 180° during one lunar cycle.
         */
        function updateMoonPhase(phase) {
            if (!window.CPJMoonphase || !Number.isFinite(phase)) return;
            const rotation = window.CPJMoonphase.getDiscRotation(phase);

            moonDiscs.forEach(function(disc) {
                disc.style.transform = `rotate(${rotation}deg)`;
            });

            const phaseName = window.CPJMoonphase.getPhaseName(phase);
            const illumination = window.CPJMoonphase.getIllumination(phase);
            const label = `${phaseName} · ${Math.round(illumination * 100)}% illuminated`;

            if (moonphaseEl) {
                moonphaseEl.setAttribute('title', label);
                moonphaseEl.setAttribute('aria-label', label);
            }

            document.querySelectorAll('.mobile-moonphase').forEach(function(el) {
                el.setAttribute('title', label);
                el.setAttribute('aria-label', label);
            });
        }

        // Initialize
        updateDateTime();
        if (window.CPJMoonphase) {
            updateMoonPhase(window.CPJMoonphase.getLunarPhase(new Date()));
        }

        // Update time every minute
        setInterval(updateDateTime, 60000);

        // Update moon phase every hour (it changes slowly)
        setInterval(function() {
            if (window.CPJMoonphase) {
                updateMoonPhase(window.CPJMoonphase.getLunarPhase(new Date()));
            }
        }, 3600000);
    }

    /**
     * Format the configured subscriber fallback on every page, then replace it
     * with the live Worker count when available.
     */
    function initSubscriberCount() {
        var countEls = document.querySelectorAll('.h2-subscriber-count');
        if (!countEls.length) return;

        function formatCount(n) {
            if (!Number.isFinite(n) || n <= 0) return '';
            return n.toLocaleString('en-US');
        }

        function applyToAll(n) {
            var text = formatCount(n);
            if (!text) return;

            countEls.forEach(function(el) {
                el.textContent = text;
                el.setAttribute('data-count', String(n));
            });
        }

        countEls.forEach(function(el) {
            var raw = parseInt((el.getAttribute('data-count') || el.textContent || '').replace(/[^0-9]/g, ''), 10);
            if (Number.isFinite(raw) && raw > 0) el.textContent = formatCount(raw);
        });

        var controller = new AbortController();
        var timer = setTimeout(function() { controller.abort(); }, 4000);

        fetch('https://cpj-worker.clay-893.workers.dev/subscribers', { signal: controller.signal })
            .then(function(response) { return response.ok ? response.json() : null; })
            .then(function(data) {
                clearTimeout(timer);
                var count = data && data.count;
                if (Number.isFinite(count) && count > 0) applyToAll(count);
            })
            .catch(function() {
                clearTimeout(timer);
                // Keep the formatted fallback.
            });
    }

    /**
     * Add reading progress styles dynamically
     */
    const progressStyles = document.createElement('style');
    progressStyles.textContent = `
        .reading-progress {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            z-index: 1000;
            background: rgba(0, 0, 0, 0.1);
        }
        .reading-progress-bar {
            height: 100%;
            width: 0;
            background: var(--color-accent, #FF3252);
            transition: width 100ms ease-out;
        }
    `;
    document.head.appendChild(progressStyles);

    /**
     * Retailer Click Tracking
     * Sends outbound retailer link clicks to cpj-worker for Slack notifications.
     * Uses navigator.sendBeacon() which fires reliably even when navigating away.
     */
    function initRetailerTracking() {
        // TODO: replace with actual deployed worker URL
        var WORKER_URL = 'https://cpj-worker.clay-893.workers.dev/click';

        var RETAILERS = {
            'amazon.com':            'Amazon',
            'barnesandnoble.com':    'Barnes & Noble',
            'bookshop.org':          'Bookshop.org',
            'booksamillion.com':     'Books-A-Million',
            'hudsonbooksellers.com': 'Hudson',
            'walmart.com':           'Walmart'
        };

        function getRetailerName(href) {
            try {
                var hostname = new URL(href).hostname.replace('www.', '');
                for (var domain in RETAILERS) {
                    if (hostname === domain || hostname.endsWith('.' + domain)) {
                        return RETAILERS[domain];
                    }
                }
            } catch (e) {}
            return null;
        }

        var links = [];
        var orderButtons = document.querySelectorAll('.mono-buy-shops a[target="_blank"]');
        var bookButtons = document.querySelectorAll('.book-buttons a[target="_blank"]');
        for (var i = 0; i < orderButtons.length; i++) links.push(orderButtons[i]);
        for (var j = 0; j < bookButtons.length; j++) links.push(bookButtons[j]);

        if (!links.length) return;

        links.forEach(function(link) {
            var retailer = getRetailerName(link.href);
            if (!retailer) return;

            link.addEventListener('click', function() {
                if (!navigator.sendBeacon) return;
                navigator.sendBeacon(WORKER_URL, JSON.stringify({
                    retailer: retailer,
                    url: link.href,
                    page: window.location.pathname
                }));
            });
        });
    }

    /**
     * Comment Counts
     * Strips "comment"/"comments" text from comment_count output,
     * leaving just the number next to the SVG bubble icon.
     */
    function initCommentCounts() {
        document.querySelectorAll('.ds-meta-comments-text').forEach(function(el) {
            var match = el.textContent.match(/\d+/);
            if (match) {
                el.textContent = match[0];
            }
        });
    }


    /**
     * Essay figures are Ghost HTML cards with their own <style> blocks and,
     * sometimes, scripts that draw SVG. essay-figures.css re-skins the cards it
     * names (FIGURE_CSS_COVERED). Every other card is recoloured here: the old
     * red / purple / pink palette in its styles, inline styles and SVG paint is
     * mapped onto the monograph palette, property by property, and a
     * MutationObserver repeats that for anything its own script redraws.
     * Loose cards are wrapped in .cpj-no-count so they stay out of the
     * reading time, and cpj-* cards get the numbered figure frame.
     */
    var FIGURE_ROOTS = '[class^="cpj-"]:not(.cpj-no-count), [class^="hx-"]';
    var FIGURE_CSS_COVERED = /^cpj-(orgchart|mgr|doer|multi|calt?|stats|network|time|pv|mc|compare)$/;
    // Paint for [fills and backgrounds, text and borders, SVG strokes]. The
    // old red accent becomes yellow wherever it is a mark, ink where it is text.
    var FIGURE_PALETTE = {
        'ff3252': ['#FFD400', '#111111', '#FFD400'], 'e02545': ['#E6BF00', '#111111', '#E6BF00'],
        'e9306b': ['#9A9A9A', '#555555', '#9A9A9A'], 'd83586': ['#9A9A9A', '#555555', '#9A9A9A'],
        'bd31bf': ['#7A7A7A', '#555555', '#7A7A7A'], '9f36ce': ['#555555', '#555555', '#555555'],
        '8438f2': ['#555555', '#555555', '#555555'],
        'ffb8c2': ['#FFE466', '#555555', '#FFE466'], 'ffd9df': ['#FFF2B3', '#555555', '#FFF2B3'],
        'ffd400': ['#FFD400', '#111111', '#FFD400'], 'e6bf00': ['#E6BF00', '#111111', '#E6BF00'],
        'ffe466': ['#FFE466', '#555555', '#FFE466'], 'fff2b3': ['#FFF2B3', '#555555', '#FFF2B3'],
        'fff5f6': ['#F2F2F2', '#555555', '#C8C8C8'],
        'c5a6f0': ['#BDBDBD', '#555555', '#BDBDBD'], 'e0ccf0': ['#DADADA', '#555555', '#DADADA'],
        'f4ecd0': ['#FFFFFF', '#555555', '#C8C8C8'], 'f8f8f8': ['#F2F2F2', '#F2F2F2', '#F2F2F2'],
        '1a1a1a': ['#111111', '#111111', '#111111'], '222222': ['#111111', '#111111', '#111111'],
        '666666': ['#555555', '#555555', '#555555']
    };
    var PAINT_FILL = 0, PAINT_TEXT = 1, PAINT_STROKE = 2;
    var HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;
    var LIGHT_ON = /^#(ffd400|e6bf00|ffe466|fff2b3|ffffff|f2f2f2|dadada|bdbdbd)$/i;

    // Any other saturated colour (a script's interpolated ramp, say) becomes
    // a grey of similar lightness: light for fills, dark for lines and text.
    function figureGrey(r, g, b, kind) {
        if (Math.max(r, g, b) - Math.min(r, g, b) < 40) return null;
        var lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        var v = Math.round(kind === PAINT_FILL ? 150 + 90 * lum : 60 + 80 * lum);
        var h = ('0' + v.toString(16)).slice(-2);
        return '#' + h + h + h;
    }

    function figurePaint(value, kind) {
        return String(value).replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/gi, function (m, r, g, b, a) {
            var h = [r, g, b].map(function (n) { return ('0' + (+n).toString(16)).slice(-2); }).join('');
            var hit = FIGURE_PALETTE[h];
            if (hit) return a ? m.replace(/\d+\s*,\s*\d+\s*,\s*\d+/, hexToRgb(hit[kind])) : hit[kind];
            var grey = figureGrey(+r, +g, +b, kind);
            return grey ? (a ? m.replace(/\d+\s*,\s*\d+\s*,\s*\d+/, hexToRgb(grey)) : grey) : m;
        }).replace(HEX, function (m, h) {
            if (h.length === 3) h = h.replace(/./g, '$&$&');
            var hit = FIGURE_PALETTE[h.toLowerCase()];
            if (hit) return hit[kind];
            return figureGrey(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16), kind) || m;
        });
    }

    function hexToRgb(hex) {
        var n = parseInt(hex.slice(1), 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
    }

    function paintKind(prop) {
        prop = prop.trim().toLowerCase();
        if (/^(fill|background|background-color|background-image|stop-color|box-shadow)$/.test(prop)) return PAINT_FILL;
        if (prop === 'stroke') return PAINT_STROKE;
        return PAINT_TEXT;
    }

    // Recolour one declaration list; keeps text legible on a newly light fill.
    // textual: the rule styles SVG text, so its fill is a text colour.
    // plate: the rule styles the card itself, so a red ground becomes an ink plate.
    function figureDeclarations(body, textual, plate) {
        var turnedLight = false, yellowStroke = false;
        var out = body.replace(/([a-z-]+)(\s*:\s*)([^;{}]+)/gi, function (m, prop, sep, value) {
            if (/^font-family$/i.test(prop) && /-apple-system|system-ui|Segoe UI/.test(value)) {
                return prop + sep + "var(--font-ui)";
            }
            // Freight came from a retired Adobe Fonts kit: use the text face.
            if (/^font-family$/i.test(prop) && /freight/i.test(value)) {
                return prop + sep + "var(--font-text)";
            }
            if (!/#[0-9a-f]{3}|rgb\(/i.test(value)) return m;
            var kind = paintKind(prop);
            if (textual && kind === PAINT_FILL && /^\s*fill$/i.test(prop)) kind = PAINT_TEXT;
            var next = figurePaint(value, kind);
            if (plate && kind === PAINT_FILL && /^\s*#(ff3252|e02545)\s*$/i.test(value)) return prop + sep + '#111111';
            // The old red-to-purple arc gradient becomes plain yellow.
            if (kind === PAINT_FILL && /gradient\(/i.test(value) && /#ff3252|#e02545/i.test(value)) {
                next = 'linear-gradient(#FFD400, #FFD400)';
            }
            if (kind === PAINT_STROKE && next !== value && /#(FFD400|E6BF00)/i.test(next)) yellowStroke = true;
            if (kind === PAINT_FILL && next !== value && /#ff3252|#e02545|#ffb8c2/i.test(value)) turnedLight = true;
            return prop + sep + next;
        });
        if (yellowStroke) {
            var weighted = false;
            out = out.replace(/(stroke-width\s*:\s*)([\d.]+)(px)?/i, function (m, pre, n, px) {
                weighted = true;
                return pre + Math.max(parseFloat(n), 2.5) + (px || '');
            });
            if (!weighted) out = out.replace(/;?\s*$/, '; stroke-width: 2.5px;');
        }
        if (turnedLight) {
            if (/(^|[;\s])color\s*:/i.test(out)) {
                out = out.replace(/(^|[;\s])color(\s*:\s*)(#fff\b|#ffffff\b|white\b)/gi, '$1color$2#111111');
            } else {
                out = out.replace(/;?\s*$/, '; color: #111111;');
            }
        }
        return out;
    }

    function figureCss(css, rootClasses) {
        return css.replace(/([^{}]*)\{([^{}]*)\}/g, function (m, selector, body) {
            var textual = /\btext\b|label|title|axis|tick|caption|note|annot/i.test(selector);
            var plate = (rootClasses || []).some(function (c) {
                return selector.split(',').some(function (part) { return part.trim() === '.' + c; });
            });
            return selector + '{' + figureDeclarations(body, textual, plate) + '}';
        });
    }

    function recolourNode(el, rootClasses) {
        if (el.nodeType !== 1) return;
        if (el.tagName === 'STYLE') {
            var css = figureCss(el.textContent, rootClasses);
            if (css !== el.textContent) el.textContent = css;
            return;
        }
        var isText = /^(text|tspan|textPath)$/.test(el.tagName);
        ['fill', 'stroke', 'stop-color', 'color'].forEach(function (attr) {
            var v = el.getAttribute(attr);
            if (!v || !/#|rgb\(/i.test(v)) return;
            var kind = attr === 'stroke' ? PAINT_STROKE : (attr === 'color' || isText) ? PAINT_TEXT : PAINT_FILL;
            var next = figurePaint(v, kind);
            if (next === v) return;
            el.setAttribute(attr, next);
            // A yellow hairline needs weight to hold up on a light ground.
            if (attr === 'stroke' && /^#(FFD400|E6BF00)$/i.test(next) && !el.dataset.figWeighted) {
                var w = parseFloat(el.getAttribute('stroke-width') || getComputedStyle(el).strokeWidth) || 1;
                if (w < 2.5) el.setAttribute('stroke-width', '2.5');
                el.dataset.figWeighted = '1';
            }
        });
        // SVG text coloured yellow by a stylesheet rule reads as ink instead.
        if (isText && /^rgb\(2(55|30), (212|191), 0\)$/.test(getComputedStyle(el).fill)) {
            el.style.fill = '#111111';
        }
        // A label drawn in white on a former red mark stays readable.
        if (el.tagName === 'text' && /^(#fff|#ffffff|white)$/i.test(el.getAttribute('fill') || '')) {
            var mark = el.previousElementSibling;
            if (mark && LIGHT_ON.test(mark.getAttribute('fill') || '')) el.setAttribute('fill', '#111111');
        }
        var style = el.getAttribute('style');
        if (style && /#|rgb\(|-apple-system|freight/i.test(style)) {
            var nextStyle = figureDeclarations(style);
            if (nextStyle !== style) el.setAttribute('style', nextStyle);
        }
    }

    function recolourFigure(root) {
        var rootClasses = (root.getAttribute('class') || '').split(/\s+/).filter(Boolean);
        var paint = function (el) { recolourNode(el, rootClasses); };
        paint(root);
        root.querySelectorAll('*').forEach(paint);
        if (!('MutationObserver' in window)) return;
        new MutationObserver(function (records) {
            records.forEach(function (r) {
                if (r.type === 'attributes') { paint(r.target); return; }
                if (r.type === 'characterData') {
                    if (r.target.parentNode && r.target.parentNode.tagName === 'STYLE') paint(r.target.parentNode);
                    return;
                }
                r.addedNodes.forEach(function (n) {
                    if (n.nodeType !== 1) return;
                    paint(n);
                    n.querySelectorAll('*').forEach(paint);
                });
            });
        }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['fill', 'stroke', 'stop-color', 'style'] });
    }

    // A figure's label takes its title from the card's own heading or caption.
    function figureTitle(root) {
        var el = root.querySelector('h2, h3, h4, [class$="-title"], figcaption');
        var text = el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
        if (!text) return '';
        return text.length > 48 ? text.slice(0, 47).replace(/\s+\S*$/, '') + '…' : text;
    }

    // Diatype's tnum also swaps in tabular spaces and punctuation, so tabular
    // figures go on digit runs only: each run is wrapped in <span class="dnum">.
    function initDigits(root) {
        root = root || document.body;
        if (!root || !document.createTreeWalker) return;
        var skip = 'script, style, svg, textarea, input, select, code, pre, .dnum, .reader-badge, [contenteditable]';
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: function (n) {
                return /\d/.test(n.nodeValue) && n.parentElement && !n.parentElement.closest(skip) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
            }
        });
        var nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(function (n) {
            var frag = document.createDocumentFragment();
            n.nodeValue.split(/(\d+(?:[.,:]\d+)*)/).forEach(function (part, i) {
                if (!part) return;
                if (i % 2) {
                    var span = document.createElement('span');
                    span.className = 'dnum';
                    span.textContent = part;
                    frag.appendChild(span);
                } else frag.appendChild(document.createTextNode(part));
            });
            n.parentNode.replaceChild(frag, n);
        });
    }

    function initEssayFigures() {
        var content = document.querySelector('.post-body .content, .content');
        if (!content) return;
        content.querySelectorAll(':scope > ' + FIGURE_ROOTS.split(', ').join(', :scope > ')).forEach(function (root) {
            var wrap = document.createElement('div');
            wrap.className = 'cpj-no-count';
            root.before(wrap);
            wrap.appendChild(root);
        });
        content.querySelectorAll(':scope > .cpj-no-count').forEach(function (wrap) {
            var root = wrap.firstElementChild;
            if (!root || !root.matches(FIGURE_ROOTS)) return;
            // hx-* cards are wide typographic breakouts drawn for this site:
            // recolour them, but leave them unframed.
            if (root.matches('[class^="cpj-"]')) wrap.classList.add('mono-fig');
            var title = figureTitle(root);
            if (title) wrap.setAttribute('data-fig-title', title);
            var covered = (root.getAttribute('class') || '').split(/\s+/).some(function (c) { return FIGURE_CSS_COVERED.test(c); });
            if (!covered) recolourFigure(root);
        });
        content.querySelectorAll('.cpj-no-count [class$="-rowlabel"]').forEach(function (el) {
            if (/multi/i.test(el.textContent)) el.classList.add('is-multi');
        });
    }

    // Count original prose before math rendering or sidenote duplication.
    function proseWords(root) {
        var copy = root.cloneNode(true);
        copy.querySelectorAll('.cpj-no-count, script, style, template, noscript, svg, canvas, iframe, [hidden], .footnotes, .sidenote, .footnote-ref, .mono-pattern-note, .kg-bookmark-card, .kg-embed-card, .kg-signup-card').forEach(function (node) { node.remove(); });
        copy.querySelectorAll('p, div, li, h1, h2, h3, h4, h5, h6, br, td, th, figcaption').forEach(function (node) { node.after(' '); });
        return (copy.textContent.match(/\S+/g) || []).length;
    }

    function initReadingTimeRecalc() {
        var target = document.querySelector('[data-reading-time]');
        var body = document.querySelector('.post-body .content');
        if (!target || !body || body.closest('.content-gated')) return;
        var words = proseWords(body);
        if (words) target.textContent = Math.max(1, Math.round(words / 275)) + ' min read';
    }
})();
