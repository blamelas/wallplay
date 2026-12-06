import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:3840,height:2160}});
await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(2500);
await page.screenshot({path:'/tmp/4k-welcome-late.png'});
const info=await page.evaluate(()=>{
  const pts=[540,550,560];
  return pts.map(y=>document.elementsFromPoint(1920,y).map(el=>({tag:el.tagName,cls:el.className,id:el.id,bg:getComputedStyle(el).backgroundImage.slice(0,60),color:getComputedStyle(el).backgroundColor})).slice(0,5));
});
console.log(JSON.stringify(info,null,1));
await browser.close();
