import { chromium } from 'playwright';
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/pose.y4m'] });
const page = await browser.newPage({viewport:{width:1280,height:720}});
const urls=[];
page.on('response', r=>{ const u=r.url(); if(u.includes('/wasm/')||u.includes('/models/')) urls.push(u.replace('http://127.0.0.1:5199','')); });
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'});
await page.waitForTimeout(400); await page.click('[data-action="enter"]'); await page.waitForTimeout(300);
await page.click('.card[data-game="lava"]'); await page.waitForTimeout(300); await page.click('[data-action="safety-accept"]'); await page.waitForTimeout(300);
await page.click('[data-action="use-camera"]');
for(let i=0;i<30;i++){ await page.waitForTimeout(500); const s=await page.evaluate(()=>window.__wallplay.state()); if(s.trackerReady) break; }
console.log(urls);
await browser.close();
