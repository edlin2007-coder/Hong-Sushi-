const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),site=path.join(root,'.site'),artifacts=process.env.BACKUP_TEST_ARTIFACTS||path.join(root,'artifacts');
fs.mkdirSync(artifacts,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const checks=[];
 try{
  for(const [name,options] of [['iphone',devices['iPhone 13']],['android',devices['Pixel 7']],['desktop',{viewport:{width:1280,height:900}}]]){
   const context=await browser.newContext(options);let health='ok',healthRequests=0;const errors=[],external=[];
   await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.href==='https://www.hong-sushi.com/__backup/health'){
     healthRequests++;
     if(health==='offline')return route.abort();
     if(health==='timeout'){
      await new Promise(resolve=>setTimeout(resolve,5000));
      try{await route.abort();}catch{}
      return;
     }
     const body={tenant:health==='wrong-tenant'?'another-shop':'hong-sushi',status:health==='unavailable'?'unavailable':'ok',checked_at:health==='invalid'?'invalid':new Date(Date.now()-(health==='stale'?120000:0)).toISOString()};
     return route.fulfill({status:['unavailable','http-error'].includes(health)?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(body)});
    }
    if(url.origin==='https://www.hong-sushi.com'&&url.pathname==='/menus')return route.fulfill({contentType:'text/html',body:'Main ordering website'});
    if(url.origin!=='https://backup.test'){external.push(url.origin);return route.abort();}
    const file=path.join(site,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname));
    if(!file.startsWith(site+'/')||!fs.existsSync(file))return route.fulfill({status:404,body:'Not found'});
    const type={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml'}[path.extname(file)];
    return route.fulfill({contentType:type,body:fs.readFileSync(file)});
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await page.goto('https://backup.test/');
   assert.equal(await page.locator('h1').textContent(),'Welcome to Hong Sushi.');
   assert.equal(await page.locator('[data-t="about"]').isVisible(),true);
   assert.equal(await page.locator('[data-t="unavailable"],#service-state').count(),0);
   assert.equal(healthRequests,0,'The introduction should not show or check an outage');
   assert.equal(await page.locator('img,input,form,.item').count(),0);
   for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} home overflow ${width}`);
   }
   await page.setViewportSize({width:name==='desktop'?1280:390,height:844});
   await page.screenshot({path:path.join(artifacts,name+'-home.png')});
   await page.locator('#language').click();assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hant');
   assert.equal(await page.locator('h1').textContent(),'歡迎來到 Hong Sushi。');
   const sms=await page.locator('a.sms').getAttribute('href');
   assert(sms.startsWith('sms:+12365155265'+(name==='iphone'?'&':'?')+'body='));
   assert(decodeURIComponent(sms).includes('\n姓名：'));
   await page.evaluate(()=>{window.intercepted=[];document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&/^(sms|tel):/.test(a.href)){e.preventDefault();window.intercepted.push(a.href);}},true)});
   await page.locator('a.sms').click();await page.locator('a.call').click();
   assert.equal((await page.evaluate(()=>window.intercepted)).length,2);
   await page.screenshot({path:path.join(artifacts,name+'-home-zh.png')});await page.locator('#language').click();
   await page.locator('#online-order').click();await page.waitForURL('https://www.hong-sushi.com/menus');
   assert.equal(healthRequests,1);

   health='unavailable';await page.goto('https://backup.test/');
   assert.equal(await page.locator('h1').textContent(),'Welcome to Hong Sushi.');
   assert.equal(healthRequests,1);
   await page.locator('#online-order').click();await page.waitForURL('https://backup.test/maintenance.html');
   assert.equal(await page.locator('h1').textContent(),'Online ordering is temporarily unavailable.');
   assert.equal(await page.locator('a.sms').isVisible(),true);assert.equal(await page.locator('a.call').isVisible(),true);
   assert.equal(await page.locator('[data-t="about"]').count(),0);
   for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} error overflow ${width}`);
   }
   await page.setViewportSize({width:name==='desktop'?1280:390,height:844});
   await page.screenshot({path:path.join(artifacts,name+'-unavailable.png')});
   await page.locator('#language').click();assert.equal(await page.locator('h1').textContent(),'網絡點餐暫時無法使用。');
   await page.locator('.back-home').click();assert.equal(await page.locator('h1').textContent(),'歡迎來到 Hong Sushi。');
   await page.locator('#language').click();
   health='ok';const count=healthRequests;await page.goto('https://backup.test/maintenance.html');
   assert.equal(healthRequests,count,'An error page should remain readable until the customer retries');
   await page.locator('#online-order').click();await page.waitForURL('https://www.hong-sushi.com/menus');
   for(const failure of ['offline','invalid','stale','wrong-tenant','http-error',...(name==='desktop'?['timeout']:[])]){
    health=failure;await page.goto('https://backup.test/checkstatus.html');
    await page.waitForURL('https://backup.test/maintenance.html');
    assert.equal(await page.locator('a.call').isVisible(),true);
   }
   health='ok';await page.goto('https://backup.test/menu.html');await page.waitForURL('https://www.hong-sushi.com/menus');
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await context.close();
   checks.push(name+': normal introduction, separate outage page, ordering/retry/back-home, locale, SMS/call targets, 4 widths, invalid/offline health and legacy menu link');
  }
  const context=await browser.newContext({javaScriptEnabled:false}),page=await context.newPage();
  for(const entry of ['index','maintenance','checkstatus']){
   await page.goto('file://'+path.join(site,entry+'.html'));
   assert.equal(await page.locator('a.sms').getAttribute('href'),'sms:+12365155265');
   assert.equal(await page.locator('a.call').getAttribute('href'),'tel:+16042983111');
   if(entry==='checkstatus')assert.equal(await page.locator('#online-order').getAttribute('href'),'https://www.hong-sushi.com/menus');
  }
  await context.close();checks.push('No-JavaScript contact links and direct ordering continue link; no real calls, texts, orders or payments sent');
  console.log(JSON.stringify({passed:true,checks},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
