import {fixtures} from './fixture-pages.mjs';
// Fixture previews of the monograph pages (home, essay, essays index, about,
// gate) through the real default layout. Not a Ghost server: helpers are
// simplified, content is sample text, and members/auth are simulated.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Handlebars from 'handlebars';
import { renderPreview } from './preview.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const hbs = Handlebars.create();
(function registerPartials(dir) {
    for (const file of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, file.name);
        if (file.isDirectory()) registerPartials(full);
        else if (file.name.endsWith('.hbs')) hbs.registerPartial(path.relative(path.join(root, 'partials'), full).replace(/\.hbs$/, ''), fs.readFileSync(full, 'utf8'));
    }
})(path.join(root, 'partials'));

const essays = [
    ['The purpose of hierarchy is autonomy', '2026-11-12', true, 'Structure exists so that teams can decide without asking.'],
    ['Two Camps', '2026-08-03', true, 'Why org design keeps splitting into the same two arguments.'],
    ['The End of Role Clarity', '2026-02-20', true, ''],
    ['Super Performance', '2025-10-01', true, ''],
    ['Notes on decision rights', '2025-06-14', false, ''],
    ['Pace Layers for Organization', '2022-05-09', true, ''],
    ['Less Strategy, More Structure', '2020-03-02', true, '']
].map(([title, date, featured, excerpt], i) => ({
    id: 'p' + i, title, published_at: date, featured, custom_excerpt: excerpt, reading_time: 6 + i * 2,
    url: '/essays/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '') + '/',
    tags: [{ slug: 'essays', name: 'Essays', url: '/essays/' }, { slug: 'org-design', name: 'Organization Design', url: '/tag/org-design/' }, { slug: 'decision-making', name: 'Decision Making', url: '/tag/decision-making/' }], primary_tag: { slug: 'essays', name: 'Essays', url: '/essays/' }
}));

const fmt = (iso, f) => {
    const d = iso ? new Date(iso + (iso.length === 10 ? 'T12:00:00' : '')) : new Date();
    const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const L = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return f.replace('YYYY', d.getFullYear()).replace('MMMM', '\u0001').replace('MMM', M[d.getMonth()]).replace('MM', String(d.getMonth() + 1).padStart(2, '0'))
        .replace('ddd', D[d.getDay()]).replace(/\bDD\b/, String(d.getDate()).padStart(2, '0')).replace(/\bD\b/, d.getDate()).replace('\u0001', L[d.getMonth()]);
};
hbs.registerHelper('asset', value => '/assets/' + value);
hbs.registerHelper('img_url', value => value);
hbs.registerHelper('url', function () { return this.url || '/'; });
hbs.registerHelper('date', function (...args) { const o = args.pop(); return fmt(this.published_at, o.hash.format || 'MMM D, YYYY'); });
hbs.registerHelper('reading_time', function () { return this.reading_time + ' min read'; });
hbs.registerHelper('content', function () { return new hbs.SafeString(this.html || ''); });
hbs.registerHelper('post', function (o) { return o.fn(this); });
hbs.registerHelper('pagination', () => '');
hbs.registerHelper('plural', (n, o) => (n === 1 ? o.hash.singular : o.hash.plural || '').replace('%', n));
hbs.registerHelper('match', function (a, b, o) { return a === b ? o.fn(this) : o.inverse(this); });
hbs.registerHelper('is', function (...args) { const o = args.pop(); return o.inverse(this); });
hbs.registerHelper('has', function (o) {
    const want = (o.hash.tag || o.hash.visibility || '').split(',').map(s => s.trim());
    if (o.hash.visibility) return want.includes(this.visibility) ? o.fn(this) : o.inverse(this);
    return this.tags?.some(t => want.includes(t.slug)) ? o.fn(this) : o.inverse(this);
});
hbs.registerHelper('foreach', function (items, o) {
    // Like Ghost: internal (#) tags are left out unless visibility="all".
    items = (items || []).filter(item => o.hash.visibility === 'all' || !String(item?.slug || '').startsWith('#'));
    return items.map((item, index) => o.fn(item, { data: { ...o.data, index, first: index === 0, last: index === items.length - 1 } })).join('');
});
hbs.registerHelper('get', function (resource, o) {
    const f = o.hash.filter || '';
    if (f === 'tag:hash-notes-rooms') return o.fn({posts:[
        {title:'A shorter route to a decision',published_at:'2026-12-04',url:'/posts/decisions/'},
        {title:'The first Rooms prototype',published_at:'2026-11-23',url:'/posts/prototype/'}
    ]});
    if (f === 'slug:press') return o.fn({pages:[{url:'/press/'}]});
    if (resource === 'tags') return o.fn({tags:[['Organization Design',61],['Culture',52],['Brand Strategy',39],['Economics',29],['Artificial Intelligence',25],['Five Things',24],['Decision Making',15],['Bicycles',6],['Change Management',4]]
        .slice(0, o.hash.limit === '6' ? 6 : 99).map(([name, n]) => ({ name, url: '/tag/' + name.toLowerCase().replace(/ /g, '-') + '/', count: { posts: n } }))});
    if(f.startsWith('tag:[writing,') && o.hash.page) {
        const posts = Object.entries(JSON.parse(read('scripts/writing.json'))).map(([slug,w])=>({...w,slug,url:w.path,published_at:w.date})).sort((a,b)=>b.date.localeCompare(a.date));
        return o.fn({posts:posts.slice((o.hash.page-1)*100,o.hash.page*100)});
    }
    if (o.hash.page > 1) return o.inverse(this);
    if (resource === 'pages') {
        const chapters = ['Shared purpose', 'Clear decision rights', 'Small teams', 'Explicit roles'].map((title, i) => ({ title, url: `/0${i + 1}-chapter/`, custom_excerpt: i % 2 ? '' : 'Why a group needs a reason it can say out loud.' }));
        return o.fn({ pages: chapters });
    }
    let items = essays.filter(p => !/featured:true/.test(f) || p.featured);
    const not = f.match(/id:-(\w+)/); if (not) items = items.filter(p => p.id !== not[1]);
    items = items.slice(0, Number(o.hash.limit) || 15);
    return items.length ? o.fn({ posts: items }) : o.inverse(this);
});
hbs.registerHelper('ghost_head', () => '');
hbs.registerHelper('ghost_foot', () => '');
hbs.registerHelper('body_class', function () { return this.bodyClass; });
hbs.registerHelper('meta_title', function () { return this.metaTitle; });
hbs.registerHelper('post_class', function () { return 'post tag-essays'; });
hbs.registerHelper('comment_count', () => '');

const layout = hbs.compile(read('default.hbs').replace('{{{body}}}', '{{{__body}}}'));
const sampleHtml = Array.from({ length: 6 }, (_, i) =>
    `${i === 2 ? '<h2>Autonomy needs a frame</h2>' : ''}${i === 4 ? '<blockquote class="kg-blockquote-alt">Hierarchy is how a group decides who decides.</blockquote>' : ''}<p>Organizations are the slowest technology most of us use every day. Teams need enough context to decide without asking, and enough structure to know which decisions are theirs. <a href="#">A link in ink</a> reads as part of the sentence.</p>`).join('');

function page(template, ctx, data) {
    const body = hbs.compile(read(template).replace(/\{\{!<\s*default\}\}/, ''))(ctx, { data });
    return layout({ ...ctx, __body: body }, { data });
}

export function renderPage(url, origin) {
    const member = url.searchParams.get('member') === 'yes' ? { uuid: 'preview' } : null;
    const data = { site: { url: origin, title: 'Clay Parker Jones', locale: 'en', secondary_navigation: [{ label: 'GitHub', url: 'https://github.com/cpj-fyi' }, { label: 'LinkedIn', url: 'https://www.linkedin.com/' }] }, member, custom: JSON.parse(read('package.json')).config.custom };
    for (const k of Object.keys(data.custom)) data.custom[k] = data.custom[k].default;
    if (fixtures[url.pathname]) {
        const [template,title,html] = fixtures[url.pathname];
        return page(template+'.hbs', {title,html,slug:url.pathname.split('/')[1],metaTitle:title,statusCode:500,message:title,bodyClass:'page-template'},data);
    }
    switch (url.pathname) {
        case '/': return page('home.hbs', { bodyClass: 'home-template', metaTitle: 'Clay Parker Jones' }, data);
        case '/works/': return page('works.hbs',{metaTitle:'Works'},data);
        case '/writing/':
        case '/essays/': return page('tag-essays.hbs', { bodyClass: 'tag-template tag-essays', metaTitle: 'Essays', tag: {} }, data);
        case '/about/': return page('custom-about.hbs', { bodyClass: 'page-template page-template-custom-about', metaTitle: 'About', title: 'Clay Parker Jones designs organizations.', custom_excerpt: 'Author of Hidden Patterns.', html: '<p>Clay writes about how organizations work.</p><h2>Before</h2><table><thead><tr><th>Years</th><th>Role</th><th>Organization</th></tr></thead><tbody><tr><td>2018–2020</td><td>Design Director</td><td>Example Studio</td></tr></tbody></table>', tags: [] }, data);
        case '/tag/foundations/': return page('tag-foundations.hbs', { bodyClass: 'tag-template tag-foundations', metaTitle: 'Foundations', tag: { slug: 'foundations', name: 'Foundations', description: 'The patterns every organization rests on, whether it names them or not.' } }, data);
        case '/buy/': return page('custom-buy.hbs', { bodyClass: 'page-template page-template-custom-buy', metaTitle: 'Buy' }, data);
        case '/tag/radar/': return page('tag-radar.hbs', { bodyClass: 'tag-template tag-radar', metaTitle: 'Radar', tag: { slug: 'radar', name: 'Radar' }, posts: essays, pagination: { total: essays.length } }, data);
        case '/members-post/': return page('post.hbs', { bodyClass: 'post-template tag-essays', metaTitle: 'Essay', ...essays[0], visibility: 'members', html: sampleHtml.slice(0, 600) }, data);
        default: {
            const essay = essays.find(p => p.url === url.pathname) || essays[0];
            return page('post.hbs', { bodyClass: 'post-template tag-essays', metaTitle: essay.title, ...essay, visibility: 'public', tags:[...essay.tags,{slug:'#pattern-13'},{slug:'#pattern-14'}], html: '<p>See <a href="https://hd-pt.com/13">Network of Teams</a>.</p><aside class="sidenote">A related note.</aside><p>Also <a href="/14-distributed-management/">Distributed Management</a>.</p>'+sampleHtml }, data);
        }
    }
}

const pages = [...Object.keys(fixtures),'/', '/essays/', '/writing/', '/works/', '/about/', '/members-post/', '/tag/foundations/', '/buy/', '/tag/radar/'];
export function createPagesServer() {
    return http.createServer((req, res) => {
        const origin = 'http://' + req.headers.host;
        const url = new URL(req.url, origin);
        if (url.pathname.startsWith('/assets/')) {
            const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
            if (!file.startsWith(path.join(root, 'assets') + path.sep) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
            const type = { '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' }[path.extname(file)] || 'application/octet-stream';
            res.writeHead(200, { 'Content-Type': type }); fs.createReadStream(file).pipe(res); return;
        }
        const reader = /^\/(\d+-|introduction|pattern-list|goal-index)/.test(url.pathname);
        const html = reader ? renderPreview(url, origin) : (pages.includes(url.pathname) || url.pathname.startsWith('/essays/')) ? renderPage(url, origin) : null;
        if (html === null) { res.writeHead(404).end('Not in the preview'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html);
    });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.PREVIEW_PORT || 4174);
    createPagesServer().listen(port, '127.0.0.1', () => console.log(`Monograph preview: http://127.0.0.1:${port}/`));
}
