import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errs=[]; page.on('pageerror',e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(800);
await page.screenshot({path:'/tmp/new-home-play.png'});
console.log('play cards', await page.locator('.card').count(), 'tabs', await page.locator('.cat-tab').count());
await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(600);
await page.screenshot({path:'/tmp/new-home-create.png'});
console.log('create cards', await page.locator('.card').count());
await page.click('[data-action="category"][data-category="explore"]'); await page.waitForTimeout(600);
await page.screenshot({path:'/tmp/new-home-explore.png'});
console.log('explore cards', await page.locator('.card').count());
for (const id of ['orchestra','garden','light','universe','sculpture']) {
  await page.evaluate(id=>window.__wallplay.startDemo(id), id);
  await page.waitForTimeout(250); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(2200);
  await page.keyboard.down('KeyE'); await page.waitForTimeout(700); await page.keyboard.up('KeyE');
  await page.keyboard.press('Space'); await page.waitForTimeout(400);
  await page.mouse.move(300,300); await page.mouse.move(600,350,{steps:8}); await page.mouse.move(900,300,{steps:8});
  await page.waitForTimeout(900);
  await page.screenshot({path:`/tmp/new-${id}.png`});
  console.log(id, JSON.stringify(await page.evaluate(()=>window.__wallplay.state())).slice(0,250));
}
// open-ended result
await page.evaluate(()=>window.__wallplay.endGame()); await page.waitForTimeout(900);
await page.screenshot({path:'/tmp/new-open-result.png'});
console.log('result text', (await page.locator('.results-panel').innerText()).slice(0,200).replace(/\n/g,' | '));
await browser.close();
