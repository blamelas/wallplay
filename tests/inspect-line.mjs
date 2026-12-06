import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:3840,height:2160}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(1000);
const info=await page.evaluate(()=>{
  const els=[...document.querySelectorAll('*')];
  const hits=els.map(el=>{const r=el.getBoundingClientRect(); return {tag:el.tagName, cls:el.className, x:r.x,y:r.y,w:r.width,h:r.height, bg:getComputedStyle(el).backgroundColor, border:getComputedStyle(el).borderTopColor};}).filter(o=>o.w>3000 && o.h<10);
  return {hits, bodyH:document.body.scrollHeight};
});
console.log(info);
await page.evaluate(()=>{document.getElementById('ui').style.display='none';});
await page.waitForTimeout(400);
await page.screenshot({path:'/tmp/4k-no-ui.png'});
await browser.close();
