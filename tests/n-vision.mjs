import { chromium } from 'playwright'; import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:900,height:600}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'});
for(const n of [2,3,4]){
 const b64=fs.readFileSync(`/tmp/pose-${n}p.jpg`).toString('base64');
 const res=await page.evaluate(async(b)=>await window.__wallplay.visionCheck('data:image/jpeg;base64,'+b), b64);
 console.log(n, {poses:res.poses, landmarks:res.landmarks, infer:res.inferMs});
}
await browser.close();
