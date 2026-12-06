import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, acceptDownloads: true });
const errors=[]; page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
const st=async()=>await page.evaluate(()=>window.__wallplay.state());
async function start(id){ await page.evaluate(id=>window.__wallplay.startDemo(id), id); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(500); }
async function result(){ return await page.evaluate(()=>{ const spans=[...document.querySelectorAll('.result-stars span')]; return {title:document.querySelector('.results-panel h1')?.textContent,kicker:document.querySelector('.results-kicker')?.textContent,score:document.querySelector('.result-score')?.textContent,stars:spans.filter(s=>getComputedStyle(s).color.includes('255, 209, 102')).length,best:document.querySelector('.result-best')?.textContent,canSave:!!document.querySelector('[data-action="save-art"]')}; }); }

console.log('--- BUBBLES ---');
await start('bubbles');
let t0=Date.now();
let i=0;
while(Date.now()-t0<110000){
  const s=await st(); if(s.overlay==='results') break;
  i++;
  const x = 120 + (i*137)%1080; const y = 140 + (i*211)%520;
  await page.mouse.move(x,y,{steps:6});
  await page.waitForTimeout(80);
  if(i%25===0){ const s2=await st(); console.log('bubbles',i,s2.game?.debug,s2.game?.score,'fps',s2.fps); }
}
for(let w=0;w<20;w++){ if((await st()).overlay==='results') break; await page.waitForTimeout(500); }
console.log('bubbles result', await result(), (await st()).game?.debug, 'fps', (await st()).fps);

console.log('--- PAINT ---');
await page.evaluate(()=>window.__wallplay.setSetting('allowArtworkDownload', true));
await start('paint');
t0=Date.now(); i=0;
while(Date.now()-t0<105000){
  const s=await st(); if(s.overlay==='results') break;
  i++;
  const a = i*0.22;
  const x = 640 + Math.cos(a)*380;
  const y = 360 + Math.sin(a*1.3)*220;
  await page.mouse.move(x,y,{steps:5});
  if(i%18===0) await page.keyboard.press('Space');
  if(i%25===0){ const s2=await st(); console.log('paint',i,s2.game?.debug,s2.game?.score,'fps',s2.fps); }
  await page.waitForTimeout(90);
}
for(let w=0;w<20;w++){ if((await st()).overlay==='results') break; await page.waitForTimeout(500); }
console.log('paint result', await result(), (await st()).game?.debug, 'fps', (await st()).fps);
await page.screenshot({path:'/tmp/pt-paint-result.png'});
const canSave = await page.locator('[data-action="save-art"]').count();
console.log('save button', canSave);
if(canSave){
  const [download] = await Promise.all([page.waitForEvent('download',{timeout:10000}).catch(()=>null), page.click('[data-action="save-art"]')]);
  console.log('download', download ? download.suggestedFilename() : 'none');
}
console.log('errors', errors.slice(0,10));
await browser.close();
