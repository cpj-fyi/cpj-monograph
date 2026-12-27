const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const hbs = require('handlebars').create();
hbs.registerHelper('has',function(o) {
    return o.hash.tag.split(',').some(t=>this.tags.includes(t)) ? o.fn(this) : o.inverse(this);
});
hbs.registerHelper('match',function(a,b,o) {return a===b ? o.fn(this) : o.inverse(this)});
const render = hbs.compile(readFileSync('partials/patterns.hbs','utf8'));
test('untagged essays have no empty band',()=>assert.equal(render({tags:['essays']}).trim(),''));
test('pattern tags resolve all 75 canonical destinations with JS off',()=>{
    const list=JSON.parse(readFileSync('scripts/fixtures/chapters.json')).slice(3);
    assert.equal(list.length,75);
    list.forEach(({url},i)=>{
        const html=render({tags:['#pattern-'+String(i+1).padStart(2,'0')]});
        assert.equal(html.split('<a ').length,2);
        assert.ok(html.includes('href="'+url+'"'));
    });
});
test('both spellings of one tag and a second tag produce exactly two rows',()=>{
    const html=render({tags:['#pattern-1','#pattern-01','#pattern-13']});
    assert.equal(html.split('<a ').length,3);
});
test('archive assignments render once and preserve canonical destinations without JS',()=>{
    const chapters = JSON.parse(readFileSync('scripts/fixtures/chapters.json')).slice(3);
    for(const [slug,refs] of Object.entries(JSON.parse(readFileSync('scripts/essay-patterns.json')))){
        const html=render({slug,tags:['essays']});
        assert.equal(html.split('<section').length,2,slug);
        assert.equal(html.split('<a ').length-1,Object.keys(refs).length,slug);
        for(const n of Object.keys(refs))assert.ok(html.includes('href="'+chapters[n-1].url+'"'),slug);
    }
});
test('editor-selected tags supersede the archive list',()=>{
    const html=render({slug:'two-camps',tags:['essays','#pattern-13']});
    assert.equal(html.split('<a ').length,2);
    assert.match(html,/Network of Teams/);
});

test('cards and post headers share prose estimates for chart-heavy essays',()=>{
    hbs.registerHelper('reading_time',()=> '58 min');
    const time=hbs.compile(readFileSync('partials/prose-time.hbs','utf8'));
    assert.equal(time({slug:'two-camps'}),'13 min');
    assert.equal(time({slug:'the-purpose-of-hierarchy-is-autonomy'}),'12 min');
    assert.equal(time({slug:'the-end-of-role-clarity'}),'10 min');
    assert.equal(time({slug:'other'}),'58 min');
});

const writing=require('../scripts/writing.json');
const reading=JSON.parse(readFileSync('scripts/reading.json'));
const partial=name=>hbs.compile(readFileSync('partials/'+name+'.hbs','utf8'));
test('latest omits the ordered canon and archive collections retain all selections',()=>{
    const slugs=html=>[...html.matchAll(/href="\/essays\/([^/]+)\//g)].map(m=>m[1]);
    assert.deepEqual(slugs(partial('canon')({})),reading.canon);
    assert.deepEqual(new Set(slugs(partial('collections')({}))),new Set([...reading.selected,...reading.experiment]));
    const all=partial('collections')({});
    for(const w of Object.values(writing)) if(w.pick) assert.ok(all.includes(w.path),w.path);
    assert.ok(readFileSync('partials/latest.hbs','utf8').includes('slug:-['+reading.canon.join(',')+']'));
});
test('read on makes one query with three hand-picked destinations and no self link',()=>{
    const query=partial('read-on');
    hbs.registerHelper('get',(resource,o)=>o.hash.filter);
    for(const [slug,{read}] of Object.entries(reading.essays)){
        assert.equal(query({slug}).trim(),'tag:[writing,essays,radar,five-things]+slug:['+read.join(',')+']');
        assert.equal(new Set(read.concat(slug)).size,4);
    }
    assert.match(query({slug:'a-new-essay'}),/tag:\[writing,essays,radar,five-things\]\+slug:\[/);
});
test('each mapped chapter links back to the right essays and preserves the type',()=>{
    const refs=JSON.parse(readFileSync('scripts/essay-patterns.json'));
    const chapters=JSON.parse(readFileSync('scripts/fixtures/chapters.json')).slice(3);
    for(const [slug,e] of Object.entries(writing)) if(e.patterns) refs[slug]=e.patterns;
    const back=partial('chapter-essays');
    for(const [index,c] of chapters.entries()){
        const html=back({slug:c.url.slice(1,-1)});
        const linked=Object.keys(refs).filter(s=>refs[s][index+1]);
        assert.equal(html.split('<a ').length-1,linked.length);
        for(const slug of linked){
            assert.ok(html.includes('href="'+writing[slug].path+'"'));
            const ref=refs[slug][index+1];
            if(ref.kind){
                assert.ok(html.includes(ref.kind+' · '+ref.note));
                assert.ok(render({slug,tags:['essays']}).includes('data-kind="'+ref.kind+'"'));
            }
        }
    }
});
test('all writing has access to the pattern index and both tag lists hide collection labels',()=>{
    const post=readFileSync('post.hbs','utf8');
    assert.equal(post.split('{{> "writing-tags"}}').length,3);
    assert.ok(!post.includes('#has tag='));
    hbs.registerHelper('foreach',(rows,o)=>rows.map(row=>o.fn(row)).join(''));
    const tags=['essays','radar','five-things','writing','design'].map(slug=>({slug,name:slug,url:'/tag/'+slug+'/'}));
    assert.equal(partial('writing-tags')({tags}),'<a href="/tag/design/">design</a>');
    for(const [slug,entry] of Object.entries(writing)) {
        if(!entry.patterns) continue;
        const html=render({slug,tags:[]});
        assert.equal(html.split('<a ').length-1,Object.keys(entry.patterns).length,slug);
    }
});
