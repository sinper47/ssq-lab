from pathlib import Path
import json,shutil
p=Path(__file__).resolve().parent;out=p/'dist';out.mkdir(exist_ok=True)
base=p.parent/'v10/dist'
s=(base/'index.html').read_text()
def swap(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a))
 s=s.replace(a,b)
for a,b in [('SSQ Lab V10','SSQ Lab V11'),('<em>V10</em>','<em>V11</em>'),('SSQ LAB　/　V10','SSQ LAB　/　V11'),('const pages={v10:',"const pages={v11:['V11 顺序实验','chart'],v10:"),("j===14?'<small>记录与验证","j===15?'<small>记录与验证"),("j===17?'<small>数据与设置","j===18?'<small>数据与设置"),("location.hash.slice(1):'v10'","location.hash.slice(1):'v11'"),('({v10:v10page','({v11:v11page,v10:v10page'),("if(changed||route==='v10'","if(changed||route==='v11'||route==='v10'"),('function exportAll(){','function exportAll(){if(route==="v11")return export11();'),('新算法请看 <a href="#v10">','顺序实验请看 <a href="#v11">V11</a>，联合研究请看 <a href="#v10">')]:swap(a,b)
swap('</style>','''.eleven h3{font-size:15px;margin:18px 0 6px}.eleven .cmp11{grid-template-columns:minmax(145px,1.2fr) 1fr 32px;gap:9px}.eleven .links11{display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:18px}.eleven .grid.equal{align-items:stretch}.eleven .note{line-height:1.8}.eleven .line{color:#b1bfd5}.eleven .tbl{max-width:100%;overflow-x:auto}.eleven .seg{max-width:100%}.eleven .stat strong{letter-spacing:0}.eleven b{font-variant-numeric:tabular-nums}.eleven .card{overflow:hidden}.eleven .top{margin-top:14px}@media(max-width:480px){.eleven .cmp11{font-size:13px;grid-template-columns:130px 1fr 28px}.eleven .seg{gap:3px}.eleven .seg button{font-size:12px;padding:5px}.eleven th,.eleven td{font-size:13px}}</style>''')
js=(p/'engine.js').read_text().split('if(typeof module')[0]+'\n'+(p/'ui.js').read_text()
for key,f in [('REPLICATION','replication'),('LAYOUT','layout-result'),('REPORT','results'),('AUDIT','audit'),('LOCK','lock'),('SMALL','c1'),('MIX','xlock')]:
 js=js.replace('/*'+key+'*/',json.dumps(json.loads((p/(f+'.json')).read_text()),ensure_ascii=False,separators=(',',':')).replace('</','<\\/'))
swap("window.addEventListener('load',boot)",js+"\nwindow.addEventListener('load',boot)")
swap("urls.push('./cloud.json'+tag)","urls.push('../cloud.json'+tag)")
(out/'index.html').write_text(s)
for f in ['replay.csv','lock.json']:shutil.copyfile(base/f,out/f)
for f,key in [('replication.csv','replication.csv'),('布局复核.csv','layout.csv'),('逐期复核.csv','v11.csv'),('资料分歧.csv','disputes.csv'),('lock.json','o1.json'),('xlock.json','x1.json'),('c1.json','c1.json'),('研究说明.md','method.md')]:
 if (p/f).is_file():shutil.copyfile(p/f,out/key)
