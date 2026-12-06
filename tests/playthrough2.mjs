import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors=[]; page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600); await page.click('[data-action="enter"]'); await page.waitForTimeout(400);
const st=async()=>await page.evaluate(()=>window.__wallplay.state());
async function start(id){ await page.evaluate(id=>window.__wallplay.startDemo(id), id); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(500); }
async function waitResults(ms=130000){ const t0=Date.now(); while(Date.now()-t0<ms){ const s=await st(); if(s.overlay==='results') return true; await page.waitForTimeout(500);} return false; }
async function result(){ return await page.evaluate(()=>{ const spans=[...document.querySelectorAll('.result-stars span')]; return {title:document.querySelector('.results-panel h1')?.textContent,kicker:document.querySelector('.results-kicker')?.textContent,score:document.querySelector('.result-score')?.textContent,stars:spans.filter(s=>getComputedStyle(s).color.includes('255, 209, 102')).length, best:document.querySelector('.result-best')?.textContent}; }); }

// SKY
console.log('--- SKY ---');
await start('sky');
let t0=Date.now(), phase=0;
while(Date.now()-t0<115000){
  const s=await st(); if(s.overlay==='results') break;
  phase++;
  if(phase%8===1) await page.keyboard.down('KeyE');
  if(phase%8===4) await page.keyboard.up('KeyE');
  if(phase%8===5) await page.keyboard.down('KeyS');
  if(phase%8===6) await page.keyboard.up('KeyS');
  if(phase%20===0){ const g=s.game; console.log('sky', g?.score, g?.debug); }
  await page.waitForTimeout(500);
}
await waitResults(20000);
console.log('sky result', await result(), (await st()).game?.debug, 'fps', (await st()).fps);

// JUNGLE
console.log('--- JUNGLE ---');
await start('jungle');
t0=Date.now();
let k=0;
while(Date.now()-t0<120000){
  const s=await st(); if(s.overlay==='results') break;
  k++;
  const prompt=await page.locator('#hud-prompt').innerText().catch(()=> '');
  if(prompt.includes('LEAN')){ if(k%2) await page.keyboard.down('KeyA'); else await page.keyboard.down('KeyD'); await page.waitForTimeout(400); await page.keyboard.up('KeyA'); await page.keyboard.up('KeyD'); }
  if(k%3===0) await page.keyboard.press('Space');
  if(k%5===0){ await page.keyboard.down('KeyS'); await page.waitForTimeout(400); await page.keyboard.up('KeyS'); }
  if(k%7===0){ await page.keyboard.press('KeyW'); }
  if(k%25===0){ const g=s.game; console.log('jungle', g?.score, g?.debug); }
  await page.waitForTimeout(600);
}
await waitResults(20000);
console.log('jungle result', await result(), (await st()).game?.debug, 'fps', (await st()).fps);
await page.screenshot({path:'/tmp/pt-jungle-result.png'});
console.log('errors', errors.slice(0,10));
await browser.close();
