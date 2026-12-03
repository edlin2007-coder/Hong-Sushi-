// Route only hong-sushi.com/* and www.hong-sushi.com/*.
// No credentials, customer data, origin caches or payment/order retries.
export const HOSTS = new Set(['hong-sushi.com', 'www.hong-sushi.com']);
export const BACKUP = 'https://hongsushi.ca/maintenance.html';
const PRIVATE_PATH = /^\/(?:api(?:\/|$)|admin(?:\/|$)|payments?(?:\/|$)|checkout(?:\/|$)|cart(?:\/|$)|login(?:\/|$)|logout(?:\/|$)|register(?:\/|$)|account(?:\/|$)|orders?(?:\/|$)|forgot-password(?:\/|$)|reset-password(?:\/|$)|table(?:\/|$)|qr(?:\/|$)|livewire(?:\/|$)|healthz(?:\/|$))/i;
const OUTAGE_CODES = new Set([500,502,503,504,520,521,522,523,524,525,526,527,530]);

function fallback() {
  return new Response(null,{status:302,headers:{Location:BACKUP,'Cache-Control':'no-store, max-age=0','X-Hong-Sushi-Backup':'github','X-Robots-Tag':'noindex'}});
}
function unavailable(method) {
  return new Response(method==='HEAD'?null:JSON.stringify({error:'temporarily_unavailable',message:'Please check your order or payment status with the restaurant before trying again.'}),
    {status:503,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Retry-After':'60'}});
}
async function timedFetch(fetcher,request,timeout) {
  const controller=new AbortController();
  let timer;
  const expired=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('Origin timeout'));},timeout);});
  try { return await Promise.race([fetcher(request,{signal:controller.signal,redirect:'manual'}),expired]); }
  finally { clearTimeout(timer); }
}
export async function handle(request, fetcher=fetch, timeout=6500) {
  const url=new URL(request.url);
  if(!HOSTS.has(url.hostname))return fetcher(request);
  if(url.pathname==='/__backup/health') {
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS','X-Content-Type-Options':'nosniff'};
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers});
    let ok=false;
    try {
      // No cookies, session headers, query strings or user input reach this probe.
      const upstream=await timedFetch(fetcher,new Request('https://www.hong-sushi.com/healthz',{headers:{Accept:'application/json','Cache-Control':'no-cache'}}),3500);
      const result=await upstream.json();
      ok=upstream.ok && result.tenant==='hong-sushi' && result.status==='ok' && result.checks?.db===true;
    } catch {}
    return new Response(request.method==='HEAD'?null:JSON.stringify({tenant:'hong-sushi',status:ok?'ok':'unavailable',checked_at:new Date().toISOString()}),{status:ok?200:503,headers});
  }
  // Public preview proves the deployed route without interrupting or charging anyone.
  if(url.pathname==='/__backup/preview' && request.method==='GET')return fallback();
  const navigation=request.method==='GET' && !PRIVATE_PATH.test(url.pathname)
    && (request.headers.get('Accept')||'').includes('text/html') && request.headers.get('Upgrade')!=='websocket';
  try {
    const response=navigation?await timedFetch(fetcher,request,timeout):await fetcher(request);
    return navigation && OUTAGE_CODES.has(response.status)?fallback():response;
  } catch { return navigation?fallback():unavailable(request.method); }
}
export default {fetch:request=>handle(request)};
