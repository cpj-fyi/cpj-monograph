/** Site search: Pagefind for posts; private server-side full-book search. */
(function() {
    'use strict';
    var PAGEFIND_BASE = 'https://cpj-fyi.github.io/cpj-theme/_pagefind/';
    var BOOK_SEARCH = 'https://mcp.hd-pt.com/search';
    var SITE_ORIGIN = 'https://www.cpj.fyi';

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function resultUrl(value) {
        try {
            var url = new URL(value, SITE_ORIGIN);
            if (url.hostname === 'cpj-fyi.github.io') {
                return SITE_ORIGIN + url.pathname.replace(/^\/cpj-theme(?=\/)/, '') + url.hash;
            }
            return url.protocol === 'https:' && ['www.cpj.fyi', 'cpj.fyi'].includes(url.hostname)
                ? SITE_ORIGIN + url.pathname + url.hash : null;
        } catch (_) { return null; }
    }

    var FAMILIES = [[1, 12, 'foundations'], [13, 25, 'structuring'], [26, 43, 'direction'],
        [44, 56, 'practice'], [57, 67, 'learning'], [68, 75, 'space']];
    var EMPTY = 'Search the writing archive or any of the 75 patterns in Hidden Patterns.';
    var SUGGESTIONS = ['Hierarchy', 'Autonomy', 'Meetings', 'Network of Teams', 'Decision rights', 'Pace layers'];

    function family(n) {
        var f = FAMILIES.filter(function(r) { return n >= r[0] && n <= r[1]; })[0];
        return f ? f[2] : '';
    }

    /** "70. No Leadership Offices" -> { n: 70, name: "No Leadership Offices" } */
    function patternTitle(title) {
        var m = /^\s*(\d{1,2})\.\s+(.+)$/.exec(title || '');
        return m ? { n: Number(m[1]), name: m[2] } : null;
    }

    /** Plain text, one line, bounded, so run-on previews read as a sentence. */
    function cleanExcerpt(text) {
        var t = String(text || '').replace(/\s+/g, ' ').trim();
        if (/^[a-z]/.test(t)) t = '…' + t;
        return t.length > 180 ? t.slice(0, 177).replace(/\s+\S*$/, '') + '…' : t;
    }

    /** Escape, then mark the query's words. Marks are added after escaping. */
    function highlight(text, query) {
        var safe = escapeHtml(text);
        var words = String(query || '').toLowerCase().split(/\s+/).filter(function(w) { return w.length > 1; })
            .map(function(w) { return escapeHtml(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
        if (!words.length) return safe;
        return safe.replace(new RegExp('(' + words.join('|') + ')', 'gi'), '<mark>$1</mark>');
    }

    function isPattern(url) { return /^\/\d{1,2}-[^/]+\/$/.test(new URL(url).pathname); }

    function mergeResults(books, posts, bookAvailable, essaySlugs) {
        // Pagefind records redirect sources too. Resolve known essays even
        // when the canonical hit falls outside the fetched result window.
        var essaysBySlug = new Set(essaySlugs);
        posts.forEach(function(item) {
            var url = resultUrl(item.url);
            var canonical = url && new URL(url).pathname.match(/^\/essays\/([^/]+)\/?$/);
            if (canonical) essaysBySlug.add(canonical[1]);
        });
        var seen = new Set();
        var items = posts.map(function(item) {
            return { url: item.url, title: item.meta && item.meta.title || 'Untitled',
                date: item.meta && item.meta.date || '',
                // Pagefind provides marked HTML. Turn it into plain text before
                // escaping so both result sources have the same safe rendering.
                excerpt: cleanExcerpt((item.excerpt || '').replace(/<[^>]*>/g, '')), kind: 'Writing & pages' };
        }).concat(books.map(function(item) {
            return { url: item.url, title: item.title, excerpt: cleanExcerpt(item.excerpt), kind: 'Hidden Patterns' };
        })).filter(function(item) {
            item.url = resultUrl(item.url);
            if (!item.url) return false;
            if (item.kind === 'Writing & pages') {
                var match = new URL(item.url).pathname.match(/^\/(?:(?:posts|essays|radar|five-things|writing)\/)?([^/]+)\/?$/);
                var path = match && typeof window !== "undefined" && window.cpjWriting?.[match[1]]?.[0];
                if (path && typeof path === "string") item.url = SITE_ORIGIN + path;
                else if (match && essaysBySlug.has(match[1])) item.url = SITE_ORIGIN + '/essays/' + match[1] + '/';
            }
            if (seen.has(item.url)) return false;
            if (item.kind !== 'Hidden Patterns' && isPattern(item.url)) {
                if (bookAvailable) return false;
                item.kind = 'Hidden Patterns · public preview';
            }
            seen.add(item.url);
            return true;
        });
        // Essays lead (most visits are looking for one); the book follows.
        var essays = items.filter(function(i) { return i.kind === 'Writing & pages'; }).slice(0, 6);
        var patterns = items.filter(function(i) { return i.kind !== 'Writing & pages'; }).slice(0, 7);
        return essays.concat(patterns);
    }

    function initSearch(doc, services) {
        services = services || {};
        var modal = doc.getElementById('search-modal');
        var trigger = doc.getElementById('search-trigger');
        var input = doc.getElementById('search-input');
        var results = doc.getElementById('search-results');
        if (!modal || !input || !results) return;
        var essaySlugs = (modal.getAttribute?.('data-essay-slugs') || '').split(/\s+/);
        var loadIndex = services.loadIndex || function() { return import(PAGEFIND_BASE + 'pagefind.js'); };
        var fetchBook = services.fetchBook || function(query, signal) {
            return fetch(BOOK_SEARCH + '?q=' + encodeURIComponent(query), {
                signal: signal, credentials: 'omit', referrerPolicy: 'no-referrer'
            }).then(function(response) {
                if (!response.ok) throw new Error('Book search unavailable');
                return response.json();
            }).then(function(data) { return data.results; });
        };
        var pagefindPromise, currentResults = [], activeIndex = -1;
        var debounce, generation = 0, controller, previousFocus;

        function loadPagefind() {
            if (!pagefindPromise) {
                pagefindPromise = loadIndex().then(function(mod) {
                    return Promise.resolve(mod.options({ excerptLength: 30, baseUrl: SITE_ORIGIN + '/' }))
                        .then(function() { return mod; });
                }).catch(function(error) { pagefindPromise = null; throw error; });
            }
            return pagefindPromise;
        }

        function message(text) {
            currentResults = []; activeIndex = -1;
            results.innerHTML = '<p class="search-modal-empty">' + escapeHtml(text) + '</p>';
        }

        function busy(on) { if (results.classList) results.classList.toggle('is-searching', on); }

        function idle() {
            currentResults = []; activeIndex = -1;
            results.innerHTML = '<div class="search-modal-idle">' +
                '<p class="search-modal-empty">' + EMPTY + '</p>' +
                '<p class="search-result-group">Try</p><div class="search-suggestions">' +
                SUGGESTIONS.map(function(q) {
                    return '<button type="button" class="search-suggestion" data-query="' + escapeHtml(q) + '">' + escapeHtml(q) + '</button>';
                }).join('') + '</div></div>';
        }

        function cancel() {
            generation++;
            clearTimeout(debounce);
            if (controller) controller.abort();
        }

        function row(item, i, query) {
            var p = item.kind.indexOf('Hidden Patterns') === 0 ? patternTitle(item.title) : null;
            var lead = p
                ? '<span class="reader-badge" data-section="' + family(p.n) + '"><span class="reader-badge-number">' + p.n + '</span></span>'
                : '';
            var date = !p && item.date ? '<span class="search-result-date">' + escapeHtml(item.date) + '</span>' : '';
            return '<a href="' + escapeHtml(item.url) + '" class="search-result' + (p ? ' is-pattern' : '') + (i === 0 ? ' is-active' : '') + '">' +
                lead + '<span class="search-result-text">' +
                '<h3 class="search-result-title">' + escapeHtml(p ? p.name : item.title) + date + '</h3>' +
                (item.excerpt ? '<p class="search-result-excerpt">' + highlight(item.excerpt, query) + '</p>' : '') +
                '</span></a>';
        }

        function render(items, booksOk, postsOk, pending) {
            currentResults = items; activeIndex = items.length ? 0 : -1;
            var query = input.value.trim();
            var group = '';
            var html = items.map(function(item, i) {
                var heading = item.kind !== group ? '<p class="search-result-group">' + item.kind + '</p>' : '';
                group = item.kind;
                return heading + row(item, i, query);
            }).join('');
            if (pending) html += '<p class="search-modal-loading">Searching the book…</p>';
            else if (!items.length) html = '<div class="search-modal-no-results"><p>' +
                (booksOk || postsOk ? 'Nothing matches “' + escapeHtml(query) + '”.' : 'Search is temporarily unavailable.') +
                '</p><p class="search-modal-empty">Try a single word, or browse <a href="' + SITE_ORIGIN + '/writing/">all writing</a> and <a href="' + SITE_ORIGIN + '/tag/start-end/">the book</a>.</p></div>';
            if (!pending && (!booksOk || !postsOk)) html += '<p class="search-modal-empty">' +
                (!booksOk ? 'Book search' : 'Post search') + ' is temporarily unavailable. Try again shortly.</p>';
            results.innerHTML = html;
        }

        function bounded(promise) {
            return new Promise(function(resolve, reject) {
                var timer = setTimeout(function() { reject(new Error('Search timed out')); }, 6000);
                Promise.resolve(promise).then(function(value) { clearTimeout(timer); resolve(value); },
                    function(error) { clearTimeout(timer); reject(error); });
            });
        }

        function performSearch(query) {
            var requestId = generation;
            controller = new AbortController();
            busy(true);
            if (!currentResults.length) message('Searching…');
            var books = bounded(fetchBook(query, controller.signal));
            var posts = bounded(loadPagefind().then(function(pf) { return pf.search(query); })
                .then(function(search) {
                    // Allow room for book previews that will be replaced with
                    // full-text results from the book service.
                    return Promise.all(search.results.slice(0, 16).map(function(r) { return r.data(); }));
                }));
            // Pagefind answers first; show essays while the book service finishes.
            posts.then(function(value) {
                if (requestId !== generation || modal.hasAttribute('hidden') || bookDone) return;
                render(mergeResults([], value, false, essaySlugs).filter(function(i) { return i.kind === 'Writing & pages'; }), true, true, true);
            }, function() {});
            var bookDone = false;
            books.then(function() { bookDone = true; }, function() { bookDone = true; });
            return Promise.allSettled([books, posts]).then(function(outcomes) {
                if (requestId !== generation || modal.hasAttribute('hidden')) return;
                busy(false);
                controller.abort();
                var booksOk = outcomes[0].status === 'fulfilled';
                var postsOk = outcomes[1].status === 'fulfilled';
                render(mergeResults(booksOk ? outcomes[0].value : [], postsOk ? outcomes[1].value : [], booksOk, essaySlugs), booksOk, postsOk);
            });
        }

        function openModal() {
            previousFocus = doc.activeElement;
            modal.removeAttribute('hidden'); doc.body.style.overflow = 'hidden';
            loadPagefind().catch(function() {});
            input.focus(); input.select();
        }
        function closeModal() {
            cancel(); modal.setAttribute('hidden', ''); doc.body.style.overflow = '';
            input.value = ''; idle(); busy(false);
            if (previousFocus && previousFocus.focus) previousFocus.focus();
        }
        function setActive(index) {
            if (!currentResults.length) return;
            activeIndex = (index + currentResults.length) % currentResults.length;
            results.querySelectorAll('.search-result').forEach(function(el, i) {
                el.classList.toggle('is-active', i === activeIndex);
                if (i === activeIndex) el.scrollIntoView({ block: 'nearest' });
            });
        }
        doc.querySelectorAll && doc.querySelectorAll('[data-search-open]').forEach(function(el) {
            el.addEventListener('click', function(e) { e.preventDefault(); openModal(); });
        });
        if (trigger) trigger.addEventListener('click', openModal);
        doc.addEventListener('keydown', function(e) {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault(); if (modal.hasAttribute('hidden')) openModal(); else closeModal(); return;
            }
            if (modal.hasAttribute('hidden')) return;
            if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
            else if (e.key === 'Enter' && activeIndex >= 0) {
                e.preventDefault(); doc.defaultView.location.href = currentResults[activeIndex].url;
            }
        });
        modal.addEventListener('click', function(e) {
            if (e.target.closest('[data-search-close]')) return closeModal();
            var chip = e.target.closest('[data-query]');
            if (chip) { input.value = chip.getAttribute('data-query'); input.focus(); cancel(); performSearch(input.value); }
        });
        input.addEventListener('input', function() {
            cancel(); var query = input.value.trim();
            if (!query) { busy(false); return idle(); }
            if (query.length > 160) return message('Try a shorter search (up to 160 characters).');
            debounce = setTimeout(function() { performSearch(query); }, 200);
        });
        idle();
        return { performSearch: performSearch, openModal: openModal, closeModal: closeModal };
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { initSearch: initSearch, mergeResults: mergeResults, resultUrl: resultUrl, highlight: highlight, patternTitle: patternTitle };
    else document.addEventListener('DOMContentLoaded', function() { initSearch(document); });
})();
