const portraitFields=['kind','spec','functions','features','use','people','pain','limits','different']
const listingLabels={title:'产品标题',subtitle:'亮点',point0:'五点 1',point1:'五点 2',point2:'五点 3',point3:'五点 4',point4:'五点 5',description:'产品描述',backend:'Search Terms'}
let suggestions=null,portraitMessage=''
function clearPortrait(){suggestions=null;portraitMessage=''}
function portraitPanel(){
 const rows=suggestions?portraitFields.map(k=>{
  const label=groups[1].find(row=>row[0]===k)[1]
  const filled=!!clean(entry[k])
  const points=suggestions[k]?.points||[]
  const body=points.map((item,i)=>{
   const inferred=item.level==='inferred'
   const term=item.term?'<span class="term" lang="en">'+e(item.term)+'</span>':''
   return '<label class="point"><input type="checkbox" data-suggestion="'+k+'" data-index="'+i+'" '+(filled?'disabled':'')+'><span><span class="grade '+(inferred?'infer':'')+'">'+(inferred?'AI 推断':'原文明确')+'</span>'+e(item.text)+term+'<small>'+e(listingLabels[item.source])+' · '+e(item.quote)+'</small></span></label>'
  }).join('')
  return '<div class="proposal"><b>'+e(label)+'</b>'+(filled?' <small>已填写，保留原值</small>':'')+(body||'<small class="gap">信息不足 · 暂无可核对的建议</small>')+'</div>'
 }).join(''):''
 return '<section class="full fetch ai"><div class=row><b>AI 产品画像</b><button class=new onclick="generatePortrait()">生成画像初稿</button></div><small>按要点审核中文建议和英文术语。仅使用 Listing 文案和 Search Terms，豆包按量计费。</small><div role=status>'+e(portraitMessage)+'</div>'+rows+(rows?'<div class=row><button onclick="clearPortrait();render()">放弃初稿</button><button class=primary onclick="acceptPortrait()">填入选中项</button></div>':'')+'</section>'
}
function portraitProof(k){
 const value=entry.portraitEvidence?.[k]
 if(!value)return ''
 if(!Array.isArray(value))return '<small class=proof>'+e(value)+'</small>'
 return '<span class=proof>'+value.map((v,i)=>'<small>'+(i+1)+' · '+(v.level==='inferred'?'AI 推断':'原文明确')+' · '+e(listingLabels[v.source])+' · '+e(v.quote)+'</small>').join('')+'</span>'
}
async function generatePortrait(){
 if(busy)return
 const asin=clean(entry.asin),site=entry.site
 if(!site||!/^[A-Z0-9]{10}$/.test(asin))return notify('请先补充站点和 10 位 ASIN')
 const input=Object.fromEntries(Object.keys(listingLabels).filter(k=>clean(entry[k])).map(k=>[k,entry[k].trim()]))
 if(!Object.keys(input).some(k=>k!=='backend'))return notify('请先填写标题、亮点、五点或描述')
 if(JSON.stringify(input).length>16000)return notify('Listing 资料超过 16000 字符，请精简后再生成')
 if(!confirm('将当前 Listing 资料发送给豆包生成一次初稿，按用量计费。不会获取商品信息、覆盖已有值或自动保存。是否继续？'))return
 lock(true)
 try{
  document.querySelector('.ai [role=status]').textContent='正在生成，请勿关闭页面…'
  const {data:job,error}=await db.from('product_lookups').insert({site,asin,portrait_input:input}).select('id').single()
  if(error){portraitMessage=error.code==='23505'?'已有任务运行中，请稍后再试。':'提交失败，请检查登录状态。';return}
  for(let n=0;n<55;n++){
   await new Promise(r=>setTimeout(r,2000))
   const {data,error}=await db.from('product_lookups').select('status,result').eq('id',job.id).single()
   if(error)throw error
   if(data.status==='failed'){portraitMessage=data.result?.error||'任务未完成，请核实后再试。';return}
   if(data.status==='done'){
    if(data.result?.version!==2){portraitMessage='返回格式不匹配，请刷新页面后核实，勿重复提交。';return}
    suggestions=data.result.items
    portraitMessage='原文明确表示 Listing 有此表述，不代表经过实测。请核对英文术语及推断，只勾选认可的内容。'
    return
   }
  }
  portraitMessage='任务尚未完成，请勿重复付费提交。'
 }catch{portraitMessage='网络中断，未自动重试。'}finally{lock(false);render()}
}
function acceptPortrait(){
 const picked=new Map()
 for(const box of document.querySelectorAll('[data-suggestion]:checked')){
  const k=box.dataset.suggestion,item=suggestions?.[k]?.points?.[box.dataset.index]
  if(!portraitFields.includes(k)||!item||clean(entry[k]))continue
  if(!picked.has(k))picked.set(k,[])
  picked.get(k).push(item)
 }
 if(!picked.size)return notify('请勾选空白字段下的建议')
 entry.portraitEvidence={...entry.portraitEvidence}
 let n=0
 for(const [k,items] of picked){
  entry[k]=items.map(item=>(items.length>1?'• ':'')+(item.level==='inferred'?'[AI 推断] ':'')+item.text+(item.term?'（'+item.term+'）':'')).join('\n')
  entry.auto[k]='豆包初稿'
  entry.portraitEvidence[k]=items
  n+=items.length
 }
 entry.confirmed='待确认';dirty=true;clearPortrait();render();notify('已填入 '+n+' 条，请核对后手动保存。')
}
