import {createPagesServer} from './preview-pages.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writing} from './catalog.mjs';
const server=createPagesServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chromium'});
try {
 const page=await browser.newPage();
 page.on('pageerror',e=>console.error(e.message));
 for(const width of [390,768,1024,1440]) {
  await page.setViewportSize({width,height:900});
  for(const path of ['works','writing']){
   await page.goto('http://127.0.0.1:'+server.address().port+'/'+path+'/');
   await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   if(path==='writing'){
    const rows=page.locator('#writing-list a:visible');
    assert.equal(await rows.count(),Object.keys(writing).length);
    await page.selectOption('#writing-topic','AI & work');
    await page.selectOption('#writing-year','2026');
    assert.equal(await rows.count(),Object.values(writing).filter(w=>w.topic==='AI & work' && w.date.startsWith('2026')).length);
    await page.click('.writing-filters button');
    assert.equal(await rows.count(),Object.keys(writing).length);
   } else assert.equal(await page.locator('.work-spread').count(),4);
   console.log(path,width,'ok');
  }
 }
} finally {await browser.close();server.close()}
