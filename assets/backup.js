(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('contact-data').textContent);
  const view=document.body.dataset.view;
  const words={
    en:{
      neighbourhood:'Your neighbourhood sushi restaurant',welcome:'Welcome to Hong Sushi.',
      about:'We’re in North Burnaby, serving our neighbours and visitors with their favourite sushi. Join us for a meal or order ahead for pickup.',
      view_menu:'View menu & order online',online_ordering:'Online ordering',
      unavailable:'Online ordering is temporarily unavailable.',outage_help:'Please call or text us to place your order. Thank you for your patience.',
      call:'Call us',text:'Text an order',confirmation:'Please wait for our team to confirm your phone or text order.',
      outage_confirmation:'Please wait for our team to confirm your phone or text order. If you already ordered or paid online, check with us before ordering again.',
      retry_online:'Try online ordering again',continue_online:'Continue to online ordering',
      continue_help:'Continue to our ordering website to view the menu and place your order.',opening:'Opening online ordering…',checking:'Please wait a moment while we connect you.',
      directions:'Get directions ↗',back_home:'Back to home',
      sms:'Hello Hong Sushi, I would like to order:\nName: \nItems and quantities: \nPickup date and time: \nAllergies or special requests: \nPlease reply to confirm my order.'
    },
    'zh-Hant':{
      neighbourhood:'北本拿比的鄰里壽司店',welcome:'歡迎來到 Hong Sushi。',
      about:'我們位於北本拿比，為鄰里與訪客提供喜愛的壽司。歡迎到店用餐，也可以提前下單，到店自取。',
      view_menu:'查看菜單／網絡點餐',online_ordering:'網絡點餐',
      unavailable:'網絡點餐暫時無法使用。',outage_help:'請致電或傳簡訊給我們下單。感謝你的耐心等候。',
      call:'致電餐廳',text:'簡訊下單',confirmation:'電話或簡訊訂單須由店員回覆確認。',
      outage_confirmation:'電話或簡訊訂單須由店員回覆確認。若已在網上送出訂單或付款，請先聯絡我們，避免重複下單。',
      retry_online:'重新嘗試網絡點餐',continue_online:'前往網絡點餐',
      continue_help:'前往點餐網站查看菜單並下單。',opening:'正在開啟網絡點餐…',checking:'正在連接點餐網站，請稍候。',
      directions:'查看路線 ↗',back_home:'返回首頁',
      sms:'你好，Hong Sushi，我想下單：\n姓名：\n菜品及數量：\n取餐日期及時間：\n過敏或特別要求：\n請回覆確認我的訂單。'
    }
  };
  let lang='en';
  try{lang=localStorage.getItem('hong-sushi-language')==='zh-Hant'?'zh-Hant':'en';}catch{}
  const t=key=>words[lang][key];
  function render(){
    document.documentElement.lang=lang;
    for(const element of document.querySelectorAll('[data-t]'))element.textContent=t(element.dataset.t);
    const language=document.getElementById('language');
    language.textContent=lang==='en'?'中文':'English';language.setAttribute('aria-label',lang==='en'?'Switch to Chinese':'切換至英文');
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    for(const link of document.querySelectorAll('a.sms')){
      link.hidden=!data.store.sms;
      if(data.store.sms)link.href=`sms:${data.store.sms}${ios?'&':'?'}body=${encodeURIComponent(t('sms'))}`;
    }
    for(const link of document.querySelectorAll('a.call'))link.hidden=!data.store.phone;
  }
  async function openOrdering(){
    document.getElementById('heading').dataset.t='opening';
    document.getElementById('message').dataset.t='checking';
    render();
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4500);
    let available=false;
    try{
      const response=await fetch('https://www.hong-sushi.com/__backup/health',{cache:'no-store',credentials:'omit',signal:controller.signal});
      const value=await response.json(),stamp=Date.parse(value.checked_at);
      available=response.ok&&value.tenant==='hong-sushi'&&value.status==='ok'&&Number.isFinite(stamp)&&Math.abs(Date.now()-stamp)<=90000;
    }catch{}finally{clearTimeout(timer);}
    location.replace(available?'https://www.hong-sushi.com/menus':'/maintenance.html');
  }
  document.getElementById('language').addEventListener('click',()=>{
    lang=lang==='en'?'zh-Hant':'en';try{localStorage.setItem('hong-sushi-language',lang);}catch{}render();
  });
  render();
  // Check only after an ordering link is followed. The introduction remains
  // a normal home page; failed ordering navigation gets its own error page.
  if(view==='checkstatus')openOrdering();
})();
