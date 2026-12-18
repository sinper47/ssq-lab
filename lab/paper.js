'use strict'
;(()=>{
 const $=id=>document.getElementById(id)
 try{if(localStorage.getItem('ssq-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}
 const narrow=matchMedia('(max-width:920px)')
 const menu=$('contents')
 const layout=()=>{menu.open=!narrow.matches}
 layout()
 narrow.addEventListener('change',layout)
 menu.querySelector('nav').addEventListener('click',e=>{if(narrow.matches&&e.target.closest('a'))menu.open=false})
 const links=Array.from(menu.querySelectorAll('a'))
 const sections=links.map(a=>$(a.hash.slice(1)))
 function track(){
  const current=sections.reduce((index,el,i)=>el.getBoundingClientRect().top<150?i:index,0)
  links.forEach((a,i)=>i===current?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
 }
 track()
 addEventListener('scroll',track,{passive:true})
 const endpoint='https://ssq-paper-comments.versatileantelope128.chatgpt.site/api/comments'
 const source=()=>{
  try{
   const h=new URL(document.referrer).hostname
   if(h===location.hostname)return 'workspace'
   if(h==='github.com')return 'github'
   return /(^|\.)(baidu\.com|bing\.com|google\.com|sogou\.com|duckduckgo\.com)$/.test(h)?'search':'other'
  }catch{return 'direct'}
 }
 const form=$('comment-form'),notice=$('notice'),list=$('messages'),feedback=$('feedback'),more=$('more')
 const input=$('message'),send=$('submit')
 const left=()=>$('length').textContent=input.value.length+' / 600'
 input.addEventListener('input',left)
 const make=(tag,content)=>{const el=document.createElement(tag);if(content!=null)el.textContent=content;return el}
 let busy=false,cursor=0,ticket='',retryBody=null
 function setBusy(value){
  busy=value
  for(const el of [send,more,$('refresh'),input,$('nickname')])el.disabled=value
 }
 async function request(suffix='',payload){
  const control=new AbortController(),timeout=setTimeout(()=>control.abort(),20000)
  try{
   const res=await fetch(endpoint+suffix,{method:payload?'POST':'GET',body:payload?JSON.stringify(payload):undefined,headers:payload?{'Content-Type':'application/json'}:{},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:control.signal})
   const data=await res.json()
   if(!res.ok)throw Error(data.error||'offline')
   return data
  }finally{clearTimeout(timeout)}
 }
 async function load(append=false){
  if(busy)return
  setBusy(true)
  feedback.textContent='正在加载评论…'
  try{
   const data=await request(append?'?before='+cursor:'')
   if(!Array.isArray(data.comments)||!data.ticket)throw Error()
   ticket=data.ticket
   if(!append)list.replaceChildren()
   for(const row of data.comments){
    const item=make('article'),head=make('div'),date=new Date(row.created)
    head.className='heading'
    const time=make('time',date.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+' 北京时间')
    time.dateTime=date.toISOString()
    head.append(make('b',row.handle),time)
    item.append(head,make('p',row.message))
    list.append(item)
    cursor=row.id
   }
   more.hidden=!data.more
   $('count').textContent='（'+data.total+'）'
   feedback.textContent=data.total?'':'暂无公开评论。欢迎发表第一条研究意见。'
  }catch{feedback.textContent='评论暂时无法载入，请点击“刷新评论”重试。'}
  finally{setBusy(false)}
 }
 function notify(message,error=false){
  notice.toggleAttribute('data-error',error)
  notice.textContent=message
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy)return
  const message=input.value.trim(),handle=$('nickname').value.trim()
  if(!message){notify('请先输入评论内容。',true);input.focus();return}
  setBusy(true);notify('正在提交…')
  try{
   const same=retryBody&&retryBody.message===message&&retryBody.handle===handle
   const body=same?retryBody:{message,handle,source:source(),website:$('website').value,ticket:ticket||(await request()).ticket}
   retryBody=body
   let result
   try{result=await request('',body)}
   catch(error){
    if(error.message!=='expired')throw error
    body.ticket=(await request()).ticket
    result=await request('',body)
   }
   if(!result.ok)throw Error()
   ticket='';retryBody=null
   form.reset();left()
   notify('评论已提交，站主审核通过后会公开显示。')
  }catch(error){
   notify(({invalid:'请检查字数并移除特殊控制字符。',rate:'提交过于频繁。请稍后重试，每个网络每天最多 12 条。'})[error.message]||'提交尚未确认，内容已保留。请稍后重试。',true)
  }finally{setBusy(false)}
 })
 $('refresh').onclick=()=>load()
 more.onclick=()=>load(true)
 if('IntersectionObserver' in window){
  const watcher=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){watcher.disconnect();load()}
  },{rootMargin:'300px'})
  watcher.observe($('comments'))
 }else load()
})()
