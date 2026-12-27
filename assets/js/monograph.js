/**
 * Monograph: small enhancements for the new design.
 * - Footer clocks (today, moon, week, years of writing).
 * Leaves moon disc rotation to main.js, which uses moonphase.js.
 */
(function () {
    'use strict';

    function weekOfYear(now) {
        var start = new Date(now.getFullYear(), 0, 1);
        var day = Math.floor((now - start) / 86400000);
        return Math.min(52, Math.floor((day + start.getDay()) / 7) + 1);
    }

    function setText(selector, text) {
        document.querySelectorAll(selector).forEach(function (el) { el.textContent = text; });
    }

    function updateClocks() {
        var now = new Date();
        setText('[data-clock="today"]', now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
        setText('[data-clock="week"]', String(weekOfYear(now)));
        setText('[data-clock="years"]', String(now.getFullYear() - 2006));
        setText('[data-clock="year"]', String(now.getFullYear()));

        var M = window.CPJMoonphase;
        if (M) {
            var phase = M.getLunarPhase(now);
            var name = M.getPhaseName(phase);
            var lit = Math.round(M.getIllumination(phase) * 100) + '% lit';
            setText('[data-clock="moon-name"]', name);
            setText('[data-clock="moon-lit"]', lit);
            document.querySelectorAll('[data-clock="moon"]').forEach(function (el) {
                el.setAttribute('aria-label', name + ', ' + lit);
            });
        }
    }

    function init() {
        if (!document.querySelector('[data-clock]')) return;
        updateClocks();
        setInterval(updateClocks, 3600000);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

// Keep Ghost's original content readable before enhancement and without JS.
document.addEventListener('DOMContentLoaded', () => {
    const content = document.querySelector(':is(.mono-about,.mono-press,.mono-work) .content');
    if (!content) return;
    const original = content.closest('section');
    let tail = original;
    const title = node => node.textContent.trim().toLowerCase();
    function band(heading, nodes, tone) {
        const section = document.createElement('section');
        section.className = 'mono-band mono-band-' + tone;
        section.innerHTML = '<div class="mono-wrap mono-row"><div class="mono-row-body post-body"><div class="content mono-prose"></div></div></div>';
        heading.className = 'mono-label mono-row-label';
        section.firstChild.prepend(heading);
        section.querySelector('.content').append(...nodes);
        tail.after(section);
        tail = section;
    }
    if (content.closest('.mono-about')) {
        // Retire the unfinished Works teaser only while the placeholder exists.
        for (const p of content.querySelectorAll('p')) {
            if (!p.textContent.includes('Rooms, [one line on what it does]')) continue;
            const link = document.createElement('a');
            link.href = '/works/';
            link.textContent = 'Explore Works';
            p.replaceChildren('Clay makes software for teams and facilitators. His latest app, Rooms, puts a shared timer and instructions on everyone’s phone. ', link, '.');
        }
        const before = [...content.querySelectorAll('h2')].find(h => title(h) === 'before');
        const table = before?.nextElementSibling || before?.parentElement.closest('.kg-card')?.nextElementSibling;
        if (table?.matches('table,figure:has(table),.kg-table-card')) band(before, [table], 'ground');
    }
    if (content.closest('.mono-press')) {
        content.querySelectorAll('h3').forEach(h => {
            const bio = h.nextElementSibling;
            if (!/^(one line|50 words|150 words)$/.test(title(h)) || !bio?.matches('p') || !navigator.clipboard?.writeText) return;
            const btn = document.createElement('button');
            btn.className = 'mono-btn';
            btn.textContent = 'Copy';
            btn.setAttribute('aria-label', 'Copy ' + h.textContent);
            const status = document.createElement('span');
            status.setAttribute('role', 'status');
            bio.after(btn, status);
            btn.onclick = async () => {
                try {
                    await navigator.clipboard.writeText(bio.innerText.trim());
                    btn.textContent = status.textContent = 'Copied';
                    status.className = 'mono-copy-status';
                } catch {
                    status.textContent = ' Select the bio and copy it manually.';
                }
                btn.disabled = true;
                setTimeout(() => { btn.disabled = false; btn.textContent = 'Copy'; status.textContent = status.className = ''; }, 2000);
            };
        });
        content.querySelectorAll('.kg-file-card a').forEach(a => {
            a.setAttribute('download', '');
            const label = document.createElement('span');
            label.textContent = 'Download';
            a.append(label);
        });
    }
    if (content.closest('.mono-work')) {
        const buttons = [...content.querySelectorAll('.kg-button-card a')].slice(0, 2);
        const actions = document.createElement('div');
        actions.className = 'mono-actions';
        buttons.forEach((link, i) => {
            const card = link.closest('.kg-button-card');
            link.className = 'mono-btn mono-btn-' + (i ? 'ghost' : 'yellow');
            actions.append(link);
            card.remove();
        });
        if (buttons.length) document.querySelector('.mono-work header .mono-row-body').append(actions);
        const steps = [...content.querySelectorAll('h2')].find(h => title(h) === 'how it works')?.nextElementSibling;
        if (steps?.matches('ol')) steps.classList.add('mono-steps');
    }
    // Split only recognized editorial sections. Preserve intervening blocks.
    const press = content.closest('.mono-press');
    const headings = press ? 'h2,h3' : 'h2';
    const sections = press ? ['portraits','facts'] : ['how it works','why i made it'];
    if (!content.closest('.mono-about')) content.querySelectorAll(headings).forEach(h => {
        if (!sections.includes(title(h))) return;
        const nodes = [];
        for (let n = h.nextSibling; n; n = n.nextSibling) {
            if (n.matches?.(headings) && sections.includes(title(n))) break;
            nodes.push(n);
        }
        if (nodes.some(n => n.nodeType === 1 || n.textContent.trim())) band(h, nodes, title(h) === 'facts' ? 'paper' : 'ground');
        else h.remove();
    });
    if (!content.textContent.trim() && !content.querySelector('img,iframe,video,audio,hr,svg')) original.hidden = true;
});

// The index remains a complete list without JS.
(function () {
    const list = document.getElementById('writing-list');
    const catalog = window.cpjWriting;
    if (document.querySelector('.works-page')) document.title = 'Works — Clay Parker Jones';
    if (!list || !catalog) return;
    document.title = 'Writing — Clay Parker Jones';
    const controls = document.querySelector('.writing-filters');
    const topic = controls.querySelector('#writing-topic');
    const year = controls.querySelector('#writing-year');
    const rows = Array.from(list.children);
    const topics = new Set(), years = new Set();
    rows.forEach(row => {
        const slug = row.pathname.split('/').filter(Boolean).pop();
        const subject = catalog[slug]?.[1] || 'Other writing';
        row.dataset.topic = subject;
        years.add(row.dataset.year);
        topics.add(subject);
        const meta = document.createElement('span');
        meta.textContent = subject;
        row.querySelector('time').after(meta);
        const details = document.createElement('div');
        row.prepend(details);
        details.append(row.querySelector('time'), meta);
    });
    [...topics].sort().forEach(t => topic.add(new Option(t,t)));
    [...years].sort().reverse().forEach(y => year.add(new Option(y,y)));
    function filter() {
        let count = 0;
        rows.forEach(row => {
            row.hidden = !!((topic.value && row.dataset.topic !== topic.value) ||
                (year.value && row.dataset.year !== year.value));
            if (!row.hidden) count++;
        });
        controls.querySelector('output').textContent = count ? count + ' of ' + rows.length : 'No matches';
    }
    controls.addEventListener('change',filter);
    controls.querySelector('button').onclick = () => { topic.value = year.value = ''; filter(); };
    filter();
    controls.hidden = false;
})();
