import json,shutil
from pathlib import Path
p=Path(__file__).resolve().parent
out=p/'dist';out.mkdir(exist_ok=True)
raw=(p.parent/'reference/index.html').read_text()
def swap(old,new):
 global raw
 assert raw.count(old)==1,(old,raw.count(old))
 raw=raw.replace(old,new)
swap('SSQ Lab V9.6','SSQ Lab V10')
swap('<em>V9.6</em>','<em>V10</em>')
swap('SSQ LAB　/　V9.6','SSQ LAB　/　V10')
swap("const pages={monitor:", "const pages={v10:['V10 联合研究','target'],monitor:")
swap('j===13?', 'j===14?') if raw.count('j===13?')==1 else None
swap("j===16?'<small>数据与设置", "j===17?'<small>数据与设置")
swap("location.hash.slice(1):'monitor'","location.hash.slice(1):'v10'")
swap('({monitor:monitorView','({v10:v10page,monitor:monitorView')
swap("if(changed||route==='monitor'", "if(changed||route==='v10'||route==='monitor'")
swap('function exportAll(){','function exportAll(){if(route==="v10")return v10export();')
swap('return gBanner()+\'<div class="spread wrap mb">\'+seg([[\'next\'', '''return '<p class="note mb">这里保留六策略组合中心。V9.4 主方案请看 <a href="#monitor">自动跟踪</a>，新算法请看 <a href="#v10">V10 联合研究</a>。</p>'+gBanner()+'<div class="spread wrap mb">'+seg([['next\'''')
swap('rows=seed.slice();try{append(get(\'ssq4\'))}',"""rows=seed.slice();cloud=V10C;monLoaded=true;archiveStale=true;sourceStatus='内置留档';try{append((get('ssq4')||[]).concat(V10C.draws))}""")

swap('</style>', '''.vten p,.vten small,.vten .sub,.vten th,.vten td{font-size:14px}.vten p{line-height:1.75}.vten .seg{flex-wrap:wrap}.row10{display:grid;grid-template-columns:minmax(122px,1fr) 1.35fr 36px;gap:10px;width:100%;padding:9px 5px;border:0;background:transparent;text-align:left;font-size:14px;white-space:normal}.row10 b{text-align:right;font-variant-numeric:tabular-nums}.sel10{background:#203531;color:var(--mint)}.bg10{height:9px;background:#2c3445;border-radius:3px;overflow:hidden}.bg10 i{display:block;height:100%}.vten .card{min-width:0}.vten a{color:var(--sky)}.vten details summary{cursor:pointer}.vten .stat strong{font-size:26px}.vten .stat small{color:#b4c0d6}.vten button:focus-visible{outline:2px solid var(--mint)}@media(max-width:1120px){.vten .grid.equal{grid-template-columns:minmax(0,1fr)}}@media(max-width:500px){.vten .seg button{font-size:12px;padding:6px}.row10{font-size:13px;grid-template-columns:117px 1fr 30px}.vten .stat strong{font-size:22px}.vten .stat small{font-size:12px}}</style>''')
js=(p/'model.js').read_text()+'\n'+(p/'ui.js').read_text()
for name,f in [('RESULTS',p/'results.json'),('FROZEN',p/'前瞻记录.json'),('CLOUD',p.parent/'reference/cloud.json')]:
 js=js.replace('/*'+name+'*/',json.dumps(json.loads(f.read_text()),ensure_ascii=False,separators=(',',':')).replace('</','<\\/'))
swap("window.addEventListener('load',boot)",js+"\nwindow.addEventListener('load',boot)")
(out/'index.html').write_text(raw)
for src,name in [('逐期验证.csv','replay.csv'),('前瞻记录.json','lock.json')]:shutil.copyfile(p/src,out/name)
