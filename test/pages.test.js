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
