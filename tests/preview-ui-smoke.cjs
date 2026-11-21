const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const BASE=process.env.SMOKE_URL;
if(!BASE)throw Error('Missing SMOKE_URL');
const routes=[
 ['/', '#gl', 'Precision'],
 ['/about','h1','About Pinnacle Foils'],
 ['/services','h1','Printing services'],
 ['/products','h1','Our products'],
 ['/quality','h1','Attention to every detail'],
 ['/facility','h1','Inside our facility'],
 ['/faq','h1','Frequently asked questions'],
 ['/contact','h1','Contact us'],
 ['/login','h1','Staff Login']
];
(async()=>{
 fs.mkdirSync('test-results',{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,locale:'en-US'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error?.message||String(error)));
  for(const [route,selector,content] of routes){
    errors.length=0;
    const url=BASE+route;
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
    assert(response&&response.status()<400,route+' HTTP '+response?.status());
    await page.waitForTimeout(1600);
    if((await page.locator('body').innerText()).includes('Authentication Required'))throw Error('Vercel preview protection prevented browser testing');
    const text=await page.locator('body').innerText();
    fs.writeFileSync('test-results/'+(route==='/'?'home':route.slice(1))+'-body.txt',text.slice(0,2800));
    await page.screenshot({path:'test-results/'+(route==='/'?'home':route.slice(1))+'-first.png',fullPage:false});
    console.log('BROWSER BODY',route,'URL',page.url(),'TEXT',text.slice(0,360).replace(/\s+/g,' '));
    assert(text.includes(content),route+' missing content: '+content);
    assert(await page.locator(selector).count(),route+' missing '+selector);
    if(route==='/'){
      await page.waitForFunction(()=>Boolean(window.THREE)&&Boolean(document.querySelector('script[data-pinnacle-v8="runtime"]')),{timeout:8500});
      assert(await page.locator('#gl').isVisible(),'Foil canvas not visible');
      console.log('PASS foil runtime loaded');
    }
    if(errors.length)throw Error(route+' JavaScript error: '+errors.join(' | '));
    await page.screenshot({path:'test-results/'+(route==='/'?'home':route.slice(1))+'.png',fullPage:false});
    console.log('PASS',route,'JS enabled / content visible');
  }
  await page.goto(BASE+'/portal',{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForTimeout(11000);
  const text=await page.locator('body').innerText();
  assert(!text.includes('Checking secure access'),'/portal blocked at old auth screen');
  assert(!text.includes('portal-skeleton-table'),'/portal stuck in skeleton');
  console.log('PASS /portal signed-out session bounded');
  await page.goto(BASE+'/',{waitUntil:'domcontentloaded',timeout:30000});
  await page.reload({waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForTimeout(1100);
  assert((await page.locator('body').innerText()).includes('Precision'), 'Homepage empty after reload');
  console.log('PASS homepage reload still contains content');
 }catch(e){
  await browser.newPage().catch(()=>null);
  console.error('UI SMOKE FAIL',e?.stack||e);
  process.exitCode=1;
 }finally{await browser.close()}
})();
