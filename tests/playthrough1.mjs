import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const errors=[]; page.on('pageerror',e=>errors.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600); await page.click('[data-action="enter"]'); await page.waitForTimeout(500);
const st = async()=>await page.evaluate(()=>window.__wallplay.state());
const resultsInfo = async()=>await page.evaluate(()=>({ title: document.querySelector('.results-panel h1')?.textContent, kicker: document.querySelector('.results-kicker')?.textContent, score: document.querySelector('.result-score')?.textContent, stars: document.querySelectorAll('.result-stars svg[style*="var(--gold)"]').length }));
async function start(id){ await page.evaluate(id=>window.__wallplay.startDemo(id), id); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(700); }
async function waitOverlay(kind='results', ms=90000){ const t0=Date.now(); while(Date.now()-t0<ms){ const s=await st(); if(s.overlay===kind) return true; await page.waitForTimeout(250);} return false; }

// LAVA
console.log('\n--- LAVA ---');
await start('lava');
for(let i=0;i<24;i++){
  const s=await st(); if(s.overlay==='results') break;
  const prompt = await page.locator('#hud-prompt').innerText().catch(()=> '');
  if (prompt.includes('DUCK')) { await page.keyboard.down('KeyS'); await page.waitForTimeout(500); await page.keyboard.up('KeyS'); }
  if(i%4===2){ await page.keyboard.down('KeyW'); await page.waitForTimeout(80); await page.keyboard.press('Space'); await page.waitForTimeout(300); await page.keyboard.up('KeyW'); }
  else { await page.keyboard.press('Space'); }
  await page.waitForTimeout(850);
  const s2=await st(); if(s2.game) console.log('lava', i, s2.game.debug, s2.game.score);
}
await waitOverlay('results', 12000);
console.log('lava result', await resultsInfo(), (await st()).game?.debug);
await page.screenshot({path:'/tmp/pt-lava-result.png'});

// MONSTER
console.log('\n--- MONSTER ---');
await start('monster');
await page.keyboard.down('ShiftLeft');
for(let i=0;i<70;i++){
  const s=await st(); if(s.overlay==='results') break;
  if(i%3===0) await page.keyboard.press('Space');
  if(i%7===3){ await page.keyboard.down('KeyS'); await page.waitForTimeout(450); await page.keyboard.up('KeyS'); }
  await page.waitForTimeout(500);
  if(i%5===0){ const s2=await st(); console.log('monster', i, s2.body.running, s2.game?.debug, s2.game?.score); }
}
await page.keyboard.up('ShiftLeft');
await waitOverlay('results', 10000);
console.log('monster result', await resultsInfo(), (await st()).game?.debug);

// BUBBLES
console.log('\n--- BUBBLES ---');
await start('bubbles');
for(let i=0;i<80;i++){
  const s=await st(); if(s.overlay==='results') break;
  const x = 120 + (i*97)%1080; const y = 140 + (i*157)%520;
  await page.mouse.move(x,y,{steps:5});
  await page.waitForTimeout(70);
  if(i%10===0){ const s2=await st(); console.log('bubbles', i, s2.game?.debug, s2.game?.score); }
}
await waitOverlay('results', 15000);
console.log('bubbles result', await resultsInfo(), (await st()).game?.debug);

// NINJA
console.log('\n--- NINJA ---');
await start('ninja');
let held=null, lastResolved=-1;
for(let i=0;i<500;i++){
  const s=await st(); if(s.overlay==='results') break;
  const d=s.game?.debug;
  if(!d) break;
  const keyMap={star:'Space',branch:'KeyS',lantern:'KeyW',swipe:'KeyA'};
  if(d.wave!=='none' && d.waveX>0 && d.waveX<620 && d.waveX>380){
    const k=keyMap[d.wave];
    if(k && held!==k){ if(held) await page.keyboard.up(held); held=k; await page.keyboard.down(k); }
  } else if(d.wave==='none'){
    if(held){ await page.keyboard.up(held); held=null; }
  }
  if(d.resolved!==lastResolved){ lastResolved=d.resolved; if(d.resolved%4===0) console.log('ninja', d); }
  await page.waitForTimeout(90);
}
if(held) await page.keyboard.up(held);
await waitOverlay('results', 10000);
console.log('ninja result', await resultsInfo(), (await st()).game?.debug);

// DANCE
console.log('\n--- DANCE ---');
await start('dance');
let danceHeld=null;
for(let i=0;i<900;i++){
  const s=await st(); if(s.overlay==='results') break;
  const d=s.game?.debug;
  if(!d) break;
  const map={armsUp:'KeyW',armsWide:'KeyE',crouch:'KeyS',leanLeft:'KeyA',leanRight:'KeyD',reachLeft:'KeyQ',reachRight:'KeyR',groove:'KeyW'};
  if(d.phase==='play'){
    const k=map[d.target];
    if(k && danceHeld!==k){ if(danceHeld) await page.keyboard.up(danceHeld); danceHeld=k; await page.keyboard.down(k); }
  } else if(danceHeld){ await page.keyboard.up(danceHeld); danceHeld=null; }
  if(i%40===0) console.log('dance', d);
  await page.waitForTimeout(120);
}
if(danceHeld) await page.keyboard.up(danceHeld);
await waitOverlay('results', 15000);
console.log('dance result', await resultsInfo(), (await st()).game?.debug);
await page.screenshot({path:'/tmp/pt-dance-result.png'});
console.log('errors', errors.slice(0,10));
await browser.close();
