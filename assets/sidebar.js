window.yinSidebar = function (page,user,db,home,canExit) {
  const side = document.getElementById('yin')
  const tool = page === 'tool'
  const account = document.getElementById('yinAccount')
  const names = ['关键词作战','自然位标杆','否定词清单','竞对对比','图片与卖点诊断','广告诊断与优化']
  const notes = ['','对照外部标杆，查看关键词自然排名差距。','按词汇总点击和订单，复核低效词与无关词。','比较核心竞品的规格、图文和卖点。','结合竞品图片和买家反馈，检查卖点表达。','结合花费、订单和自然位，评估投放调整方向。']
  function item(id,label) {
    return page===id ? '<button class="current" aria-current="page" id="yinHome">'+label+'<span id="count"></span></button>' :
      '<a href="../'+id+'/">'+label+'</a>'
  }
  side.innerHTML = '<div class="yinBrand"><b>YIN</b>亚马逊运营工作台</div>'+
    item('products','▦　产品信息库')+item('keywords','▤　关键词库')+
    '<button id="yinToggle" aria-controls="yinList" aria-expanded="'+tool+'">↗　Listing 增长</button>'+
    '<div id="yinList" '+(tool?'':'hidden')+'>'+names.map((n,i)=>
      '<a href="'+(tool?'':'../tool/')+'#'+(i?'plan'+(i+1):'battle')+'">'+n+'</a>').join('')+'</div>'
  const toggle = side.querySelector('#yinToggle')
  const list = side.querySelector('#yinList')
  function expand(on) {
    list.hidden=!on
    toggle.setAttribute('aria-expanded',String(on))
  }
  function remember(value) {
    try { localStorage.setItem('yin:module:'+user.id,value) } catch {}
  }
  toggle.onclick=()=>{
    if(!list.hidden) return expand(false)
    if(!tool) return location.assign('../tool/')
    expand(true)
    location.hash='battle'
  }
  if(tool){
    side.append(account)
    toggle.className='current'
    const work=document.getElementById('yinTool')
    const panel=document.createElement('main')
    panel.id='yinPlan'
    work.after(panel)
    function render(){
      const i=/^#plan[2-6]$/.test(location.hash)?Number(location.hash.slice(-1))-1:0
      expand(true)
      Array.from(list.children).forEach((a,j)=>a.setAttribute('aria-current',i===j?'page':'false'))
      work.hidden=!!i
      panel.hidden=!i
      if(i) panel.innerHTML='<div class="yinTitle">Listing 增长 / '+names[i]+'<h1>'+names[i]+'</h1></div><section><strong>规划中 · 尚未上线</strong><p>'+notes[i]+'</p><a href="#battle">返回关键词作战</a></section>'
      remember(i?'plan'+(i+1):page)
    }
    window.addEventListener('hashchange',render)
    render()
  } else {
    remember(page)
    side.querySelector('#yinHome').onclick=()=>home()
    side.insertAdjacentHTML('beforeend','<div id="yinAccount"><small></small><button type="button">退出</button></div>')
    side.querySelector('small').textContent=user.email||'我的账户'
    side.querySelector('#yinAccount button').onclick=async()=>{
      if(canExit&&!canExit()) return alert('请先保存或放弃未保存的修改，等待当前操作结束后再退出。')
      try {
        const {error}=await db.auth.signOut()
        if(error) throw error
        location.replace('../index.html')
      } catch { alert('退出失败，请检查网络后重试。') }
    }
  }
}