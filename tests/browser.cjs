const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),site=path.join(root,'.site'),artifacts=process.env.BACKUP_TEST_ARTIFACTS||path.join(root,'artifacts');fs.mkdirSync(artifacts,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const checks=[];
try{
 for(const [name,options] of [['iphone',devices['iPhone 13']],['android',devices['Pixel 7']],['desktop',{viewport:{width:1280,height:900}}]]){
  const context=await browser.newContext(options);let health='ok';const errors=[],external=[];
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.href==='https://www.hong-sushi.com/__backup/health'){
    if(health==='offline')return route.abort();
    const body=health==='invalid'?{status:'ok',tenant:'hong-sushi',checked_at:'invalid'}:{tenant:'hong-sushi',status:health,checked_at:new Date().toISOString()};
    return route.fulfill({status:health==='unavailable'?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(body)});
   }
   if(url.origin==='https://www.hong-sushi.com'&&url.pathname==='/menus')return route.fulfill({contentType:'text/html',body:'Main ordering website'});
   if(url.origin!=='https://backup.test'){external.push(url.origin);return route.abort();}
   const file=path.join(site,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname));
   if(!file.startsWith(site+'/')||!fs.existsSync(file))return route.fulfill({status:404,body:'Not found'});
   const type={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml'}[path.extname(file)];
   return route.fulfill({contentType:type,body:fs.readFileSync(file)});
  });
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://backup.test/');await page.waitForFunction(()=>document.getElementById('service-state').textContent==='Online ordering is available');
  assert.equal(await page.locator('img').count(),0);assert.equal(await page.locator('input,form,.item').count(),0);
  assert.equal(await page.locator('#online-label').textContent(),'Order online');
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} overflow ${width}`);}
  await page.setViewportSize({width:name==='desktop'?1280:390,height:844});
  await page.locator('#language').click();assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hant');
  const sms=await page.locator('a.sms').getAttribute('href');assert(sms.startsWith('sms:+12365155265'+(name==='iphone'?'&':'?')+'body='));assert(decodeURIComponent(sms).includes('請回覆確認'));
  await page.evaluate(()=>{window.intercepted=[];document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&/^(sms|tel):/.test(a.href)){e.preventDefault();window.intercepted.push(a.href);}},true)});
  await page.locator('a.sms').click();await page.locator('a.call').click();assert.equal((await page.evaluate(()=>window.intercepted)).length,2);
  await page.screenshot({path:path.join(artifacts,name+'-contact-zh.png')});await page.locator('#language').click();
  health='unavailable';await page.goto('https://backup.test/maintenance.html');await page.waitForFunction(()=>document.getElementById('service-state').textContent==='Online ordering is temporarily unavailable');
  assert.equal(await page.locator('a.sms').isVisible(),true);assert.equal(await page.locator('a.call').isVisible(),true);assert.equal(await page.locator('#online-label').textContent(),'Try online ordering again');
  await page.screenshot({path:path.join(artifacts,name+'-fallback.png')});
  health='ok';await page.reload();await page.waitForFunction(()=>document.getElementById('service-state').textContent==='Online ordering is available');
  for(const failure of ['offline','invalid']){health=failure;await page.goto('https://backup.test/');await page.waitForFunction(()=>document.getElementById('service-state').textContent==='Online ordering could not be checked');assert.equal(await page.locator('a.call').isVisible(),true);}
  health='ok';await page.goto('https://backup.test/checkstatus.html');await page.waitForURL('https://www.hong-sushi.com/menus');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
  checks.push(name+': contact-only, 4 widths, language, native links intercepted, outage/recovery/invalid status, existing redirect');
 }
 const context=await browser.newContext({javaScriptEnabled:false}),page=await context.newPage();await page.goto('file://'+path.join(site,'index.html'));assert.equal(await page.locator('a.sms').getAttribute('href'),'sms:+12365155265');assert.equal(await page.locator('a.call').getAttribute('href'),'tel:+16042983111');await context.close();
 checks.push('Native call/text links work without JavaScript; no real messages, orders or payments sent');console.log(JSON.stringify({passed:true,checks},null,2));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
