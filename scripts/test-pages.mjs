import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createPagesServer } from './preview-pages.mjs';
import { mkdirSync } from 'node:fs';
const server = createPagesServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chromium'});
const page = await browser.newPage();
mkdirSync('dist/previews',{recursive:true});
try {
    let sent;
    await page.route('https://cpj-worker.clay-893.workers.dev/contact', route => {
        sent = route.request().postDataJSON();
        return route.fulfill({json:{ok:true}});
    });
    for (const width of [390,768,1280]) {
        await page.setViewportSize({width,height:900});
        for (const path of ['about','press','work','contact','talks','404','error','tags','everything','essays/test']) {
            await page.goto(base+'/'+path+'/' + (path==='contact'?'?topic=receipt':''));
            await page.evaluate(()=>document.fonts.ready);
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow '+width);
            assert.equal(await page.locator('.mono-elsewhere a').first().getAttribute('href'),'https://github.com/cpj-fyi');
            if (width!==768) await page.screenshot({path:'dist/previews/'+path.split('/')[0]+'-'+width+'.png',fullPage:true});
            if (path==='work') {
                assert.equal(await page.locator('.mono-actions a').count(),2);
                assert.equal(await page.locator('.mono-steps li').count(),3);
                assert.equal(await page.locator('#making-notes a').count(),2);
            }
            if (path==='tags') { assert.equal(await page.locator('.mono-topic-tile').count(),6); assert.equal(await page.locator('.mono-topic-index .mono-topic').count(),9); }
            if (path==='about') assert.equal(await page.locator('.mono-band-ground table').count(),1);
            if (path==='press') {
                assert.equal(await page.locator('.mono-press button').count(),3);
                assert.equal(await page.locator('.mono-press a[download]').count(),1);
                await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.copied=text}}));
                const copy=page.locator('.mono-press button').first();
                await copy.press('Enter');
                assert.equal(await copy.innerText(),'Copied');
                assert.equal(await page.evaluate(()=>window.copied),await page.locator('.mono-press .content p').first().innerText());
            }
            if (path==='contact') {
                for (const [id,value] of [['name','QA'],['email','qa@example.com'],['message','Test']]) await page.fill('#cf-'+id,value);
                await page.click('#cf-btn');
                await page.waitForSelector('.cf-success',{timeout:3000});
                assert.equal(sent.topic,'receipt');
                assert.equal(sent.message,'[receipt] Test');
            }
            if (path==='essays/test') {
                assert.equal(await page.locator('.mono-pattern-note').count(),2);
                assert.equal(await page.locator('.mono-band-ground .mono-list-item').count(),2);
                assert.equal(await page.locator('.mono-pattern-note .reader-badge[data-section]').count(),2);
                assert.equal(await page.locator('.mono-band-ground .mono-list-item .mono-mark[data-section]').count(),2);
                assert.equal(await page.locator('.mono-register-patterns:not([hidden]) .reader-badge[data-section]').count(),2);
                assert.equal(await page.locator('.mono-register-topics a').count(),2);
                assert.equal(await page.locator('.mono-filed a').count(),3);
                if(width!==768){
                    await page.locator('.mono-post-hero').screenshot({path:'dist/previews/essay-header-'+width+'.png'});
                    await page.evaluate(()=>{const s=document.getElementById('search-modal');if(s){s.hidden=false;}});
                    if(await page.locator('#search-modal:not([hidden])').count()){
                        await page.waitForTimeout(300);
                        await page.screenshot({path:'dist/previews/search-idle-'+width+'.png'});
                        await page.evaluate(()=>{document.getElementById('search-modal').hidden=true;});
                    }
                }
                if(width===1280) assert.ok(await page.evaluate(()=>{
                    const notes=[...document.querySelectorAll('.mono-pattern-note,aside.sidenote')].map(n=>n.getBoundingClientRect());
                    return notes.every((n,i)=>!i||n.top>=notes[i-1].bottom);
                }));
            }
        }
    }
} finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
}
