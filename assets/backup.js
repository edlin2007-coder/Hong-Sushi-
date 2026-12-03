(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('contact-data').textContent);
  const words={
    en:{checking:'Checking online ordering…',heading:'We’re here to help.',intro:'If online ordering isn’t working, please call or text our team.',call:'Call the restaurant',text:'Text an order',confirmation:'Please wait for our team to confirm your phone or text order. If you already ordered or paid online, check with us before ordering again.',retry_online:'Try online ordering again',check:'Check connection',directions:'Get directions ↗',available:'Online ordering is available',unavailable:'Online ordering is temporarily unavailable',unknown:'Online ordering could not be checked',online:'Order online',sms:'Hello Hong Sushi, I would like to order:\nName: \nItems and quantities: \nPickup date and time: \nAllergies or special requests: \nPlease reply to confirm my order.'},
    'zh-Hant':{checking:'正在檢查網上點餐…',heading:'歡迎聯絡我們。',intro:'如果網上點餐暫時無法使用，請致電或傳簡訊給我們。',call:'致電餐廳',text:'簡訊下單',confirmation:'電話或簡訊訂單須由店員回覆確認。若已在網上送出訂單或付款，請先聯絡我們，避免重複下單。',retry_online:'重新嘗試網上點餐',check:'檢查連線',directions:'查看路線 ↗',available:'網上點餐可使用',unavailable:'網上點餐暫時無法使用',unknown:'暫時無法確認網上點餐狀態',online:'網上點餐',sms:'你好，Hong Sushi，我想下單：\n姓名：\n菜品及數量：\n取餐日期及時間：\n過敏或特別要求：\n請回覆確認我的訂單。'}
  };
  let lang='en',state='checking',busy=false;
  try{lang=localStorage.getItem('hong-sushi-language')==='zh-Hant'?'zh-Hant':'en';}catch{}
  const t=key=>words[lang][key];
  function render(){
    document.documentElement.lang=lang;
    for(const element of document.querySelectorAll('[data-t]'))element.textContent=t(element.dataset.t);
    document.getElementById('service-state').textContent=t(state);
    document.body.classList.toggle('healthy',state==='available');document.body.classList.toggle('unavailable',state==='unavailable');
    document.getElementById('online-label').textContent=t(state==='available'?'online':'retry_online');
    const language=document.getElementById('language');language.textContent=lang==='en'?'中文':'English';language.setAttribute('aria-label',lang==='en'?'Switch to Chinese':'切換至英文');
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    for(const link of document.querySelectorAll('a.sms')){link.hidden=!data.store.sms;if(data.store.sms)link.href=`sms:${data.store.sms}${ios?'&':'?'}body=${encodeURIComponent(t('sms'))}`;}
    for(const link of document.querySelectorAll('a.call'))link.hidden=!data.store.phone;
  }
  async function check(redirect=false){
    if(busy)return;busy=true;state='checking';render();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
    try{
      const response=await fetch('https://www.hong-sushi.com/__backup/health',{cache:'no-store',credentials:'omit',signal:controller.signal});
      const value=await response.json(),stamp=Date.parse(value.checked_at);
      if(value.tenant!=='hong-sushi'||!Number.isFinite(stamp)||Math.abs(Date.now()-stamp)>90000)throw Error('Invalid health result');
      state=response.ok&&value.status==='ok'?'available':value.status==='unavailable'?'unavailable':'unknown';
      if(redirect&&state==='available'&&document.body.dataset.page==='checkstatus')location.replace('https://www.hong-sushi.com/menus');
    }catch{state='unknown';}finally{clearTimeout(timer);busy=false;render();}
  }
  document.getElementById('language').addEventListener('click',()=>{lang=lang==='en'?'zh-Hant':'en';try{localStorage.setItem('hong-sushi-language',lang);}catch{}render();});
  render();check(true);setInterval(()=>{if(!document.hidden)check();},60000);
})();
