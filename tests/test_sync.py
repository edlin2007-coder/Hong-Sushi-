from datetime import datetime,timezone
import importlib.util,json
from pathlib import Path
import tempfile,unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('sync_backup',Path(__file__).resolve().parents[1]/'scripts/sync_backup.py')
sync=importlib.util.module_from_spec(spec);spec.loader.exec_module(sync)
def card():
 return {'schema':1,'tenant':'hong-sushi','generated_at':datetime.now(timezone.utc).isoformat(),
  'store':{'name':'Hong Sushi','address':'6636 Hastings Street','phone':'+16042983111','sms':'+12365155265','website':sync.ORIGIN}}
class SyncTest(unittest.TestCase):
 def test_wrong_tenant_private_fields_or_menu_are_rejected(self):
  for change in [{'tenant':'other-store'},{'customers':[]},{'items':[]},{'generated_at':'2099-01-01T00:00:00Z'}]:
   with self.assertRaises(ValueError):sync.validate({**card(),**change})
  data=card();data['store']['password']='private'
  with self.assertRaises(ValueError):sync.validate(data)
 def test_wrong_sms_recipient_is_rejected(self):
  data=card();data['store']['sms']='+123623155265'
  with self.assertRaises(ValueError):sync.validate(data)
 def test_failure_preserves_last_good_contact(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);(root/'data').mkdir();data=card();(root/'data/contact.json').write_text(json.dumps(data))
   with patch.object(sync,'fetch',side_effect=OSError('offline')):self.assertEqual(data,sync.run(root))
   with patch.object(sync,'fetch',side_effect=OSError('offline')):
    with self.assertRaises(RuntimeError):sync.run(root,strict=True)
   self.assertEqual(data,json.loads((root/'data/contact.json').read_text()))
 def test_backend_contact_changes_sync_without_messages_or_orders(self):
  data=card();data['store']['address']='Updated published address';calls=[]
  def fetch(url):
   calls.append(url)
   if url==sync.ORIGIN+'/api/storefront-backup.json':return data
   raise OSError('no saved contact')
  with tempfile.TemporaryDirectory() as folder,patch.object(sync,'fetch',side_effect=fetch):
   self.assertEqual(data,sync.run(Path(folder),strict=True))
  self.assertEqual([sync.BACKUP+'/data/contact.json',sync.ORIGIN+'/api/storefront-backup.json'],calls)
if __name__=='__main__':unittest.main()
