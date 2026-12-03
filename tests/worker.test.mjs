import test from 'node:test';
import assert from 'node:assert/strict';
import {handle,BACKUP} from '../edge/worker.mjs';
const page=(path='/',method='GET')=>new Request('https://www.hong-sushi.com'+path,{method,headers:{Accept:'text/html',Cookie:'private-session=not-forwarded'}});
test('healthy responses, cookies and deliberate business errors are preserved',async()=>{
  for(const code of [200,301,302,400,401,403,404,409,422,429]){
    const response=new Response('original',{status:code,headers:{'Set-Cookie':'session=original'}});
    let calls=0;assert.equal(await handle(page(),async()=>{calls++;return response}),response);assert.equal(calls,1);
  }
});
test('browser origin outages switch to independent GitHub without leaking request details',async()=>{
  for(const code of [500,502,503,504,520,522,524,530]){
    const response=await handle(page('/menus?private=never-forward'),async()=>new Response('bad',{status:code}));
    assert.equal(response.status,302);assert.equal(response.headers.get('Location'),BACKUP);assert.match(response.headers.get('Cache-Control'),/no-store/);
    assert.equal(response.headers.has('Set-Cookie'),false);
  }
  assert.equal((await handle(page(),async()=>{throw Error('network offline')})).headers.get('Location'),BACKUP);
  assert.equal((await handle(page(),()=>new Promise(()=>{}),20)).headers.get('Location'),BACKUP);
});
test('submissions and sensitive GET routes never redirect or retry',async()=>{
  for(const [path,method] of [['/checkout','POST'],['/payments/notify','POST'],['/api/orders','POST'],['/login','POST'],['/checkout','GET'],['/cart','GET'],['/payments/alphapay/attempt','GET'],['/orders/123','GET'],['/api/pos/store-hours','GET']]){
    let calls=0;const response=new Response('original error',{status:503});
    assert.equal(await handle(page(path,method),async()=>{calls++;return response}),response);assert.equal(calls,1);
    calls=0;const failure=await handle(page(path,method),async()=>{calls++;throw Error('down')});
    assert.equal(calls,1);assert.equal(failure.status,503);assert.equal(failure.headers.has('Location'),false);
  }
});
test('health checks validate the store and database, never send visitor credentials',async()=>{
  for(const [body,expected] of [[{tenant:'hong-sushi',status:'ok',checks:{db:true}},200],[{tenant:'another-store',status:'ok',checks:{db:true}},503],[{tenant:'hong-sushi',status:'ok',checks:{db:false}},503]]){
    const response=await handle(page('/__backup/health'),async request=>{
      assert.equal(request.url,'https://www.hong-sushi.com/healthz');assert.equal(request.headers.has('Cookie'),false);
      return Response.json(body);
    });
    assert.equal(response.status,expected);assert.equal(response.headers.get('Access-Control-Allow-Origin'),'*');
    assert.equal((await response.json()).tenant,'hong-sushi');
  }
});
test('preview is inert and other hosts are outside scope',async()=>{
  const response=await handle(page('/__backup/preview'),()=>{throw Error('Preview must not call origin')});
  assert.equal(response.headers.get('Location'),BACKUP);
  const untouched=new Response('other');assert.equal(await handle(new Request('https://other.example/'),async()=>untouched),untouched);
});
