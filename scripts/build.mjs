import {readFileSync,writeFileSync,mkdirSync,copyFileSync,rmSync} from 'node:fs';
import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.join(root,'.site');
const data=JSON.parse(readFileSync(path.join(root,'data/contact.json'),'utf8'));
if(data.schema!==1||data.tenant!=='hong-sushi'||Object.keys(data).sort().join(',')!=='generated_at,schema,store,tenant')throw Error('Expected a contact-only card');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const phone=value=>value.replace(/^\+1(\d{3})(\d{3})(\d{4})$/,'$1-$2-$3');
const template=readFileSync(path.join(root,'src/page.html'),'utf8');
rmSync(out,{recursive:true,force:true});mkdirSync(path.join(out,'assets'),{recursive:true});mkdirSync(path.join(out,'data'),{recursive:true});
for(const page of ['index','maintenance','checkstatus','menu','contact']){
 const values={PAGE:page,SMS:esc(data.store.sms),PHONE:esc(data.store.phone),PHONE_LABEL:esc(phone(data.store.phone)),SMS_LABEL:esc(phone(data.store.sms)),STORE_NAME:esc(data.store.name),ADDRESS:esc(data.store.address),MAP_QUERY:encodeURIComponent(data.store.name+' '+data.store.address),DATA:JSON.stringify(data).replace(/</g,'\\u003c')};
 const html=template.replace(/@@([A-Z_]+)@@/g,(_,key)=>{if(!(key in values))throw Error('Unknown placeholder');return values[key];});
 writeFileSync(path.join(out,page+'.html'),html);if(process.argv.includes('--root-copy'))writeFileSync(path.join(root,page+'.html'),html);
}
for(const name of ['backup.css','backup.js','favicon.svg'])copyFileSync(path.join(root,'assets',name),path.join(out,'assets',name));
copyFileSync(path.join(root,'data/contact.json'),path.join(out,'data/contact.json'));copyFileSync(path.join(root,'CNAME'),path.join(out,'CNAME'));writeFileSync(path.join(out,'.nojekyll'),'');
console.log(JSON.stringify({pages:5,contactOnly:true,menuItems:0,photos:0,output:out}));
