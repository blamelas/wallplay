import { chromium } from 'playwright'; import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:900,height:600}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'});
const b64=fs.readFileSync('/tmp/pose.jpg').toString('base64');
const res=await page.evaluate(async(b)=>await window.__wallplay.visionCheck('data:image/jpeg;base64,'+b), b64);
if(res.mask?.preview){ fs.writeFileSync('/tmp/mask.png', Buffer.from(res.mask.preview.split(',')[1], 'base64')); }
console.log(JSON.stringify({mask:res.mask, infer:res.inferMs},null,1).slice(0,1200));
await browser.close();
