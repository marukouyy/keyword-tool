const portraitFields=['kind','spec','functions','features','use','people','pain','limits','different']
const listingLabels={title:'产品标题',subtitle:'亮点',point0:'五点 1',point1:'五点 2',point2:'五点 3',point3:'五点 4',point4:'五点 5',description:'产品描述',backend:'Search Terms'}
let suggestions=null,portraitMessage=''
function clearPortrait(){suggestions=null;portraitMessage=''}
function portraitPanel(){
 const rows=portraitFields.filter(k=>suggestions?.[k]).map(k=>{
  const item=suggestions[k],label=groups[1].find(row=>row[0]===k)[1]
  const filled=!!clean(entry[k])
  return '<div class="proposal"><label><input type="checkbox" data-suggestion="'+k+'" '+(filled?'disabled':'')+'> '+label+(filled?' · 已填写，保留原值':'')+'</label><p>'+e(item.text)+'</p><small>'+e(listingLabels[item.source])+' · '+e(item.quote)+'</small></div>'
 }).join('')
 return '<section class="full fetch ai"><div class=row><b>AI 产品画像</b><button class=new onclick="generatePortrait()">生成画像初稿</button></div><small>使用标题、亮点、五点、描述及 Search Terms。豆包按量计费，生成后由你选择填入。</small><div role=status>'+e(portraitMessage)+'</div>'+rows+(rows?'<div class=row><button onclick="clearPortrait();render()">放弃初稿</button><button class=primary onclick="acceptPortrait()">填入选中项</button></div>':'')+'</section>'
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
    suggestions=data.result.items
    portraitMessage='请逐条核对原文，勾选需要的建议。未选内容不会保存。'
    return
   }
  }
  portraitMessage='任务尚未完成，请勿重复付费提交。'
 }catch{portraitMessage='网络中断，未自动重试。'}finally{lock(false);render()}
}
function acceptPortrait(){
 const picked=[...document.querySelectorAll('[data-suggestion]:checked')].map(el=>el.dataset.suggestion).filter(k=>suggestions?.[k]&&!clean(entry[k]))
 if(!picked.length)return notify('请勾选至少一个仍为空白的字段')
 entry.portraitEvidence={...entry.portraitEvidence}
 for(const k of picked){
  const item=suggestions[k]
  entry[k]=item.text;entry.auto[k]='豆包初稿';entry.portraitEvidence[k]=listingLabels[item.source]+' · '+item.quote
 }
 entry.confirmed='待确认';dirty=true;clearPortrait();render();notify('已填入 '+picked.length+' 项，请核对后保存。')
}
