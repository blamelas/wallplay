import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args:['--autoplay-policy=no-user-gesture-required'] });
const sizes = [[1920,1080],[2560,1440],[3840,2160],[1024,768],[2560,1080],[820,1180]];
for (const [w,h] of sizes) {
  const page = await browser.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:1 });
  const errs=[]; page.on('pageerror',e=>errs.push(e.message));
  await page.goto('http://127.0.0.1:5199/', {waitUntil:'networkidle'});
  await page.waitForTimeout(600); await page.click('[data-action="enter"]'); await page.waitForTimeout(900);
  const metrics = await page.evaluate(()=>({vw:innerWidth,vh:innerHeight,scrollH:document.documentElement.scrollHeight, card: (()=>{const c=document.querySelector('.card'); if(!c)return null; const r=c.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};})(), title: getComputedStyle(document.querySelector('.card-title')).fontSize, brand:getComputedStyle(document.querySelector('.wordmark')).fontSize, score:(()=>{const s=document.querySelector('.hud-score'); return s?getComputedStyle(s).fontSize:null})()}));
  console.log(`${w}x${h}`, JSON.stringify(metrics), 'errors', errs.length);
  await page.screenshot({path:`/tmp/res-${w}x${h}-home.png`});
  if(w===3840||w===2560){ // game at high res
    await page.evaluate(()=>window.__wallplay.startDemo('dance'));
    await page.waitForTimeout(300); await page.evaluate(()=>window.__wallplay.skipIntro());
    await page.waitForTimeout(2500);
    await page.screenshot({path:`/tmp/res-${w}x${h}-game.png`});
    const canvas = await page.evaluate(()=>{const c=document.getElementById('stage'); return {w:c.width,h:c.height,cssw:c.clientWidth,cssh:c.clientHeight, ratio: +(c.width/c.clientHeight).toFixed(2)}});
    console.log('  canvas', canvas);
  }
  await page.close();
}
await browser.close();
