"""Restore the exact public V9.6 source without changing the root application."""
import json,hashlib,subprocess
from pathlib import Path
p=Path(__file__).resolve().parent
base='9e89cd7460e397b36c4d4b3d141b3919402691fb'
def digest(data):return hashlib.sha256(data).hexdigest()
for name,want in [('index.html','70bb7c7fad7a24be02ae35c88eb69abe5d33f675738f2de45fc9cb683df84e75'),('monitor.cjs','1f40c56fb86ec8e387b1477b2f2006830ea226efc715db3567ca6aae493dd6a8')]:
    target=p/'reference'/name
    if target.exists() and digest(target.read_bytes())==want:continue
    raw=(p.parent/name).read_bytes()
    if digest(raw)!=want:
        raw=subprocess.check_output(['git','show',base+':'+name],cwd=p.parent)
    if digest(raw)!=want:raise ValueError(name+' hash mismatch')
    target.write_bytes(raw)
assert digest((p/'reference/cloud.json').read_bytes())=='fca28566dc6e4c86dd90e35e93bdcdb25ca4a43e5d61a47a7d2021940d54e81a'
def read(f):return json.loads((p/f).read_text())
rows=read('direction/早期样本.json')+read('data/draws.json')
events=read('v11/events.json')
conflicts=set(read('v11/check.json')['conflict'])
assert len(rows)==len(events)==3541 and len(conflicts)==21
assert len({r['code'] for r in rows})==len(rows)
for r,(code,a,b,flag) in zip(rows,events):
    assert (r['code'],r['red'],r['blue'],code in conflicts)==(code,sorted(a),b,flag)
print('PASS | 3541 draws and the archived V9.6 source')
