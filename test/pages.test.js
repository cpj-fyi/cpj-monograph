const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const hbs = require('handlebars').create();
hbs.registerHelper('has',function(o) {
    return o.hash.tag.split(',').some(t=>this.tags.includes(t)) ? o.fn(this) : o.inverse(this);
});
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
