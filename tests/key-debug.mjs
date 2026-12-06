import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:[
 '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m','--autoplay-policy=no-user-gesture-required'
]});
const page=await browser.newPage({viewport:{width:1280,height:720}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(400); await page.click('[data-action="enter"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(250); await page.click('[data-action="use-camera"]');
for(let i=0;i<40;i++){await page.waitForTimeout(300); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.calibrated) break;}
await page.click('#setup-start'); await page.waitForTimeout(3500);
await page.evaluate(()=>{ window.__keys=[]; document.addEventListener('keydown',e=>window.__keys.push({key:e.key, code:e.code, target:e.target?.tagName, active:document.activeElement?.tagName}), true); });
console.log('pre', await page.evaluate(()=>({screen:window.__wallplay.state().screen,phase:window.__wallplay.state().game?.phase,overlay:window.__wallplay.state().overlay,active:document.activeElement?.tagName})));
await page.keyboard.press('Escape'); await page.waitForTimeout(800);
console.log('post esc', await page.evaluate(()=>({keys:window.__keys, overlay:window.__wallplay.state().overlay, phase:window.__wallplay.state().game?.phase, active:document.activeElement?.tagName})));
await page.keyboard.press('KeyP'); await page.waitForTimeout(600);
console.log('post p', await page.evaluate(()=>({overlay:window.__wallplay.state().overlay, sheet:!!document.querySelector('#parent-sheet')})));
// click pause hold
await page.evaluate(()=>{const b=document.querySelector('[data-action="hold-pause"]'); b?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));});
await page.waitForTimeout(900);
console.log('post hold', await page.evaluate(()=>({overlay:window.__wallplay.state().overlay, pause:!!document.querySelector('.pause-panel')})));
await browser.close();
