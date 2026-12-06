import { chromium } from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
for(const [w,h] of [[1024,768],[3840,2160]]){
  const page=await browser.newPage({viewport:{width:w,height:h}});
  await page.goto('http://127.0.0.1:5199/',{waitUntil:'networkidle'}); await page.waitForTimeout(500); await page.click('[data-action="enter"]'); await page.waitForTimeout(700);
  await page.screenshot({path:`/tmp/cat-${w}-play.png`});
  await page.click('[data-action="category"][data-category="create"]'); await page.waitForTimeout(500);
  await page.screenshot({path:`/tmp/cat-${w}-create.png`});
  const m=await page.evaluate(()=>({scroll:document.documentElement.scrollHeight, vh:innerHeight, card:(()=>{const c=document.querySelector('.card');const r=c.getBoundingClientRect();return {y:Math.round(r.y),h:Math.round(r.height)}})()}));
  console.log(w,m);
  if(w===3840){ await page.evaluate(()=>window.__wallplay.startDemo('orchestra')); await page.waitForTimeout(200); await page.evaluate(()=>window.__wallplay.skipIntro()); await page.waitForTimeout(1400); await page.screenshot({path:'/tmp/cat-4k-orchestra.png'}); }
  await page.close();
}
await browser.close();
