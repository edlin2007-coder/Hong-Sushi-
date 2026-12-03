#!/usr/bin/env python3
"""Deploy the reviewed Hong Sushi GET-only fallback. Credentials come from environment.

Uses no DNS changes, billing settings, secrets, vendor messages or mail automation.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import urllib.error
import urllib.request
import uuid

ROOT=Path(__file__).resolve().parents[1]
SCRIPT='hong-sushi-ordering-backup'
PATTERNS=['hong-sushi.com/*','www.hong-sushi.com/*']

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true');parser.add_argument('--journal',type=Path,required=True)
    args=parser.parse_args()
    if not args.journal.is_absolute() or not args.journal.parent.is_dir() or args.journal.parent.stat().st_mode & 0o077:
        raise ValueError('Use a private absolute journal path outside source control')
    token=os.environ['CF_BACKUP_API_TOKEN'];zone=os.environ['CF_BACKUP_ZONE_ID']
    worker_token=os.environ.get('CF_BACKUP_WORKER_TOKEN',token)
    def api(method,path,body=None,content_type='application/json'):
        request=urllib.request.Request('https://api.cloudflare.com/client/v4'+path,method=method,
            data=body if isinstance(body,bytes) else json.dumps(body).encode() if body is not None else None,
            headers={'Authorization':'Bearer '+(worker_token if path.startswith('/accounts/') else token),'Content-Type':content_type})
        try:
            with urllib.request.urlopen(request,timeout=30) as response: result=json.load(response)
        except urllib.error.HTTPError as error:raise RuntimeError('Cloudflare request failed: HTTP '+str(error.code)) from None
        if not result.get('success'):raise RuntimeError('Cloudflare rejected request')
        return result['result']
    record=api('GET','/zones/'+zone)
    if record['name']!='hong-sushi.com':raise ValueError('Unexpected zone')
    account=record['account']['id'];routes_path='/zones/'+zone+'/workers/routes'
    routes=api('GET',routes_path)
    for route in routes:
        if route['pattern'] in PATTERNS and route.get('script')!=SCRIPT:raise ValueError('Existing exact route must not be overwritten')
    source=(ROOT/'edge/worker.mjs').read_bytes()
    report={'zone':'hong-sushi.com','account_id':account,'zone_id':zone,'script':SCRIPT,'source_sha256':hashlib.sha256(source).hexdigest(),'routes_before':routes,'created_routes':[]}
    if not args.apply:
        print(json.dumps({'script':SCRIPT,'patterns':PATTERNS,'existing_exact_routes':len([r for r in routes if r['pattern'] in PATTERNS])}));return
    if args.journal.exists():raise ValueError('Journal already exists; inspect previous result before retrying')
    def save():
        args.journal.write_text(json.dumps(report,indent=2)+'\n');args.journal.chmod(0o600)
    save()
    boundary='backup-'+uuid.uuid4().hex
    body=(f'--{boundary}\r\nContent-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n'+json.dumps({'main_module':'worker.mjs','compatibility_date':'2026-12-01'})+'\r\n'+f'--{boundary}\r\nContent-Disposition: form-data; name="worker.mjs"; filename="worker.mjs"\r\nContent-Type: application/javascript+module\r\n\r\n').encode()+source+f'\r\n--{boundary}--\r\n'.encode()
    api('PUT','/accounts/'+account+'/workers/scripts/'+SCRIPT,body,'multipart/form-data; boundary='+boundary)
    report['script_uploaded']=True;save()
    for pattern in PATTERNS:
        if not any(r['pattern']==pattern for r in routes):
            report['created_routes'].append(api('POST',routes_path,{'pattern':pattern,'script':SCRIPT}));save()
    current=api('GET',routes_path)
    for pattern in PATTERNS:
        if not any(r['pattern']==pattern and r.get('script')==SCRIPT for r in current):raise RuntimeError('New route missing')
    other=[r for r in current if r['id'] not in {r['id'] for r in report['created_routes']}]
    if sorted(other,key=lambda r:r['id'])!=sorted(routes,key=lambda r:r['id']):raise RuntimeError('Another route changed; review before proceeding')
    report['verified']=True;save();print(json.dumps({'deployed':SCRIPT,'routes':PATTERNS,'other_routes_unchanged':True}))

if __name__=='__main__':main()
