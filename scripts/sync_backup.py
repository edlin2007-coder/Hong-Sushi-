#!/usr/bin/env python3
"""Refresh a small public contact card; preserve the saved card when the store is offline.

No menu, photos, customer records, orders, payments, email or SMS are copied or sent.
"""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
ORIGIN='https://www.hong-sushi.com'
BACKUP='https://hongsushi.ca'

def validate(data):
    if not isinstance(data,dict) or set(data)!={'schema','tenant','generated_at','store'} or data.get('schema')!=1 or data.get('tenant')!='hong-sushi':
        raise ValueError('Unexpected contact-card schema, tenant or fields')
    generated=datetime.fromisoformat(data['generated_at'].replace('Z','+00:00'))
    if generated.utcoffset() is None or generated.timestamp()>datetime.now(timezone.utc).timestamp()+300:raise ValueError('Invalid timestamp')
    store=data['store']
    if set(store)!={'name','address','phone','sms','website'} or store['website']!=ORIGIN:raise ValueError('Unexpected contact fields')
    for field in ['name','address']:
        if not isinstance(store[field],str) or len(store[field])>500:raise ValueError('Invalid contact text')
    for field in ['phone','sms']:
        if not re.fullmatch(r'\+1\d{10}|',store[field]):raise ValueError('Invalid contact number')
    return data

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def fetch(url):
    request=urllib.request.Request(url,headers={'User-Agent':'HongSushi-ContactBackup/1.0','Cache-Control':'no-cache'})
    with urllib.request.build_opener(NoRedirect()).open(request,timeout=12) as response:
        body=response.read(16001)
        if len(body)>16000 or response.headers.get_content_type()!='application/json':raise ValueError('Invalid contact response')
        return validate(json.loads(body))

def run(root=ROOT,strict=False):
    path=root/'data/contact.json';candidates=[]
    if path.exists():candidates.append(validate(json.loads(path.read_text())))
    try:candidates.append(fetch(BACKUP+'/data/contact.json'))
    except (OSError,ValueError,KeyError,TypeError):pass
    current=max(candidates,key=lambda value:datetime.fromisoformat(value['generated_at'])) if candidates else None
    source='saved'
    try:
        fresh=fetch(ORIGIN+'/api/storefront-backup.json')
        if current is not None and datetime.fromisoformat(fresh['generated_at'])<datetime.fromisoformat(current['generated_at']):raise ValueError('Origin older than saved card')
        current,source=fresh,'live'
    except (OSError,ValueError,KeyError,TypeError):
        if strict or current is None:raise RuntimeError('No valid live contact card; existing copy preserved') from None
    path.parent.mkdir(parents=True,exist_ok=True)
    temporary=path.with_suffix('.tmp');temporary.write_text(json.dumps(current,ensure_ascii=False,indent=2)+'\n');temporary.replace(path)
    print(json.dumps({'source':source,'generated_at':current['generated_at'],'contact_only':True,'bytes':path.stat().st_size}))
    return current

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--strict',action='store_true');run(strict=parser.parse_args().strict)
