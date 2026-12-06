const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),site=path.join(root,'.site'),artifacts=process.env.BACKUP_TEST_ARTIFACTS||path.join(root,'artifacts');
const liveOrigin=process.env.BACKUP_TEST_ORIGIN;
const origin=liveOrigin?new URL(liveOrigin).origin:'https://backup.test';
const matchesPage=name=>url=>url.origin===origin&&(url.pathname==='/'&&name==='index'||url.pathname==='/'+name||url.pathname==='/'+name+'.html');
fs.mkdirSync(artifacts,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const checks=[];
 try{
  for(const [name,options] of [['iphone',devices['iPhone 13']],['android',devices['Pixel 7']],['desktop',{viewport:{width:1280,height:900}}]]){
   const context=await browser.newContext(options);let health='ok',healthRequests=0;const pageErrors=[],missing=[],legacyRequests=[];
   await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.href==='https://www.hong-sushi.com/__backup/health'){
     healthRequests++;
     if(health==='offline')return route.abort();
     if(health==='timeout'){await new Promise(resolve=>setTimeout(resolve,5000));try{await route.abort();}catch{}return;}
     const body={tenant:health==='wrong-tenant'?'another-shop':'hong-sushi',status:health==='unavailable'?'unavailable':'ok',checked_at:health==='invalid'?'invalid':new Date(Date.now()-(health==='stale'?120000:0)).toISOString()};
     return route.fulfill({status:health==='unavailable'?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(body)});
    }
    if(url.origin==='https://www.hong-sushi.com')return route.fulfill({contentType:'text/html',body:'Main ordering website'});
    if(url.origin!==origin){
     if(/(^|\.)(editmysite|weebly)\.com$/.test(url.hostname)&&route.request().method()==='GET')return route.continue();
     return route.abort();
    }
    if(url.pathname==='/ajax/api/JsonRPC/CustomerAccounts/'){legacyRequests.push(url.pathname);return route.fulfill({status:404,body:'Legacy Weebly endpoint is unavailable on static hosting'});}
    if(liveOrigin)return route.continue();
    const file=path.join(site,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname));
    if(!file.startsWith(site+'/')||!fs.existsSync(file)){missing.push(url.pathname);return route.fulfill({status:404,body:'Not found'});}
    const type=/\.js(?:@|$)/.test(file)?'application/javascript':/\.css(?:@|$)/.test(file)?'text/css':/\.jpg(?:@|$)/.test(file)?'image/jpeg':/\.woff2(?:@|$)/.test(file)?'font/woff2':{'.html':'text/html','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
    return route.fulfill({contentType:type,body:fs.readFileSync(file)});
   });
   const page=await context.newPage();page.on('pageerror',e=>pageErrors.push(e.message));
   if(liveOrigin)page.on('response',response=>{
    const url=new URL(response.url());
    if(url.origin!==origin)return;
    if(response.status()>=400&&url.pathname!=='/ajax/api/JsonRPC/CustomerAccounts/')missing.push(url.pathname+': '+response.status());
    if(response.status()===200&&url.pathname.includes('.js@')&&!/javascript/.test(response.headers()['content-type']||''))missing.push(url.pathname+': incorrect script Content-Type');
   });
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('.hs-menu-toggle')?.getAttribute('aria-expanded')==='false');
   assert.equal(await page.locator('#wsite-title').textContent(),'HONG SUSHI');
   assert((await page.locator('.footer .paragraph').innerText()).includes('We are conveniently located in North Burnaby'));
   assert.equal(await page.locator('a[href="sms:+12365155265"]').count(),2);
   assert.equal(healthRequests,0);
   await page.screenshot({path:path.join(artifacts,name+'-home.png'),fullPage:true});
   if(name!=='desktop'){
    const toggle=page.locator('.birdseye-header .hs-menu-toggle');
    await toggle.click();
    await page.waitForFunction(()=>document.body.classList.contains('nav-open'));
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.equal(await toggle.evaluate(el=>el===document.activeElement),true);
    await page.waitForTimeout(1700);
    await page.keyboard.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await page.locator('#navMobile a.wsite-menu-item').filter({hasText:'Menu'}).click();
   }else await page.locator('.desktop-nav a.wsite-menu-item').filter({hasText:'Menu'}).click();
   await page.waitForURL(matchesPage('menu'));
   await page.waitForFunction(()=>document.querySelectorAll('img.galleryImage').length===4&&[...document.querySelectorAll('img.galleryImage')].every(i=>i.complete&&i.naturalWidth>0));
   assert.equal(await page.locator('.galleryImage').count(),4);
   const image=page.locator('.galleryImage').first();
   assert(await image.evaluate(el=>Math.abs(el.getBoundingClientRect().width/el.getBoundingClientRect().height-el.naturalWidth/el.naturalHeight)<.02),'Menu pages should remain fully visible');
   await page.screenshot({path:path.join(artifacts,name+'-menu.png'),fullPage:true});
   await page.goto(origin+'/contact.html',{waitUntil:'domcontentloaded'});
   assert((await page.locator('#wsite-content').innerText()).includes('6636 HASTINGS STREET'));
   assert.equal(await page.locator('a[href="sms:+12365155265"]').count(),3);
   await page.goto(origin+'/checkstatus.html');await page.waitForURL('https://www.hong-sushi.com/');
   for(const failure of ['unavailable','offline','invalid','stale','wrong-tenant',...(name==='desktop'?['timeout']:[])]){
    health=failure;await page.goto(origin+'/checkstatus.html');
    await page.waitForURL(matchesPage('maintenance'));
    assert.equal(await page.locator('h1').textContent(),'Online ordering is temporarily unavailable');
   }
   assert.equal(await page.locator('a[href="sms:+12365155265"]').count(),2);
   assert.equal(await page.locator('a[href="tel:+16042983111"]').count(),2);
   await page.evaluate(()=>{window.native=[];document.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&/^(sms|tel):/.test(a.href)){e.preventDefault();window.native.push(a.href);}},true)});
   await page.locator('.actions a[href^="sms:"]').click();await page.locator('.actions a[href^="tel:"]').click();
   assert.equal((await page.evaluate(()=>window.native)).length,2);
   await page.screenshot({path:path.join(artifacts,name+'-maintenance.png'),fullPage:true});
   await page.locator('.btn-back').click();await page.waitForURL(origin+'/');
   assert.equal(await page.locator('#wsite-title').textContent(),'HONG SUSHI');
   assert.deepEqual(missing,[]);
   assert.deepEqual(pageErrors,[]);
   checks.push({device:name,passed:'existing home/menu/contact/maintenance structure, original images, full menu pages, keyboard/mobile navigation, native links, health success/failure',legacy_page_errors:[...new Set(pageErrors)],legacy_inactive_api_requests:legacyRequests.length});
   await context.close();
  }
  const report={passed:true,origin,checks,no_messages_or_orders_sent:true};
  fs.writeFileSync(path.join(artifacts,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
