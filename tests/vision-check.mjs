import { chromium } from 'playwright';
import fs from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
const errs=[]; page.on('pageerror', e=>errs.push('PAGE '+e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5199/', { waitUntil: 'networkidle' });
const b64 = fs.readFileSync('/tmp/pose.jpg').toString('base64');
const res = await page.evaluate(async (b64) => {
  return await window.__wallplay.visionCheck('data:image/jpeg;base64,' + b64);
}, b64);
console.log(JSON.stringify(res,null,2));
console.log('errors', errs.slice(0,8));
await browser.close();
