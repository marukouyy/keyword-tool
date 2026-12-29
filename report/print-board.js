// Render the current filtered keyword rows in a separate, script-free print document.
async function printKeywordBoard(source, button) {
  const rows = [...source.querySelectorAll('#body > tr.item')];
  if (!rows.length) return alert('当前没有可打印的关键词，请调整筛选。');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = '正在排版…';
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;left:-4000px;top:0;width:297mm;height:210mm;border:0;';
  frame.title = '关键词作战总表打印版';
  document.body.append(frame);
  const d = frame.contentDocument;
  const win = frame.contentWindow;
  const text = selector => source.querySelector(selector)?.textContent.trim() || '—';
  const add = (parent, tag, value, cls) => {
    const node = d.createElement(tag);
    if (cls) node.className = cls;
    if (value != null) node.textContent = value;
    parent.append(node);
    return node;
  };
  try {
    d.title = source.title;
    for (const style of source.querySelectorAll('head style')) {
      if (!style.textContent.includes('nav.mods')) d.head.append(d.importNode(style,true));
    }
    add(d.head,'style',`
@page{size:A4 landscape;margin:0}
*{box-sizing:border-box;-webkit-print-color-adjust:exact}
body{margin:0!important;background:white!important}
article{height:209.8mm;width:297mm;padding:8mm 9mm;break-after:page;display:flex;flex-direction:column}
article:last-child{break-after:auto}
.hdr,.btm{display:flex;align-items:center;justify-content:space-between}
.hdr{font-size:11px;color:#525d69;margin-bottom:10px}.hdr strong{font-size:21px;color:#181d26}.hdr i{font:bold 15px Arial;background:#aa2d00;color:white;padding:9px;border-radius:7px;margin-right:12px}
.stats{font-size:12px;color:#455162;margin-bottom:13px}.stats b{color:#171e29;margin-right:18px}
table{min-width:0!important;width:100%;border:1px solid #d4d9dd;border-collapse:collapse;table-layout:fixed}
th,td,td:first-child{position:static!important;border:1px solid #d4d9dd!important;box-shadow:none!important;padding:9px 8px!important;text-align:left;vertical-align:top}
th,th:first-child{background:#e9edf1!important;font-size:12px!important;color:#222e3d}
td{height:var(--row)!important;font-size:11.5px!important;line-height:1.46!important}
td strong,td b,.advice b{font-size:12.5px!important}td strong{margin-bottom:3px!important}
td small,td .zh,.period,.leadid,.leader,.sku b,.sku em{font-size:10px!important;margin:3px 0!important}
td .pill,.gap{font-size:10px!important;padding:2px 5px!important}
.spark{height:34px!important;margin:1px auto!important}
.bar,.topcell .bar{margin:4px 0!important;height:6px!important}
.podium{gap:2px;margin-top:3px}.sku img{height:34px;width:34px;max-width:100%}.sku b,.sku em{margin:0!important}
.btm{margin-top:auto;border-top:1px solid #ddd;padding-top:6px;color:#596675;font-size:10px}
.advice{line-height:1.55!important}.advice b{margin-bottom:4px!important}
.places b,.places strong{font-size:11.5px!important}.rbrand{font-size:11px}
td .link{display:none!important}.bidrange{font-size:9.6px!important}

.p5 td{padding:6px!important;line-height:1.34!important}.p5 td small,.p5 .period,.p5 .sku b,.p5 .sku em{margin:1px 0!important}.p5 .spark{height:25px!important}.p5 .sku img{height:29px;width:29px}.p5 .podium{margin-top:1px}.p5 .rbrand,.p5 .gap{margin-top:2px}.p5 .leader,.p5 .leader b{font-size:10px!important}.p5 .advice b{margin-bottom:2px!important}.p5 .bar{margin:2px 0!important}.p5 .sku{line-height:1.15}.p5 .scale{margin:6px 0}.p5 .types{margin:1px 0}.p5 .types .pill{margin:1px;padding:1px 3px!important}
article{height:209mm}
article>*{flex-shrink:0}
article table{width:100%!important}
article td,article th{overflow-wrap:anywhere}
.btm{padding-top:5px}
.hdr strong{display:inline}
.hdr>div{max-width:69%}
.sku img{max-height:34px}
`);
    const product = text('.product b');
    const asin = text('.product small:nth-of-type(2)');
    const period = text('main h1 + p').split('·')[0].trim();
    const amounts = text('#foot span').split('·').slice(1).map(x=>x.trim());
    const targets = [...source.querySelectorAll('aside .note b')].map(n=>n.textContent);
    const stats = ['重点词 '+rows.length,...amounts,'目标 ACOS '+(targets[0]||'—'),
      '保本 ACOS '+text('.breakeven strong'),'商品售价 '+text('.price strong')];
    const copies = rows.map(row=>{
      const copy = d.importNode(row,true);
      for (const node of copy.querySelectorAll('button,script,iframe')) node.remove();
      for (const node of [copy,...copy.querySelectorAll('*')]) {
        for (const attr of node.getAttributeNames()) if (attr.startsWith('on')) node.removeAttribute(attr);
      }
      for (const rank of copy.querySelectorAll('td:nth-child(2) small')) {
        if (rank.textContent.includes('NaN')) rank.textContent = rank.textContent.replace('NaN','—');
      }
      return copy;
    });
    const pages = [];
    function page(start, count) {
      const article = add(d.body,'article',null,count===5?'p5':'p4');
      article.style.setProperty('--row',count===5?'113px':'148px');
      const hdr = add(article,'div',null,'hdr');
      const left = add(hdr,'div');
      add(left,'i','YIN');
      add(left,'strong','关键词作战总表');
      left.append('　 /　美国站　·　'+text('.product small').split('·')[0].trim()+'　·　'+product);
      add(hdr,'div',asin+'　 |　 '+period);
      const info = add(article,'div',null,'stats');
      stats.forEach(s=>add(info,'b',s));
      const table = add(article,'table');
      const group = add(table,'colgroup');
      for (const width of [15,10,7,10,15,11,10,22]) {
        add(group,'col').style.setProperty('width',width+'%','important');
      }
      const tr = add(add(table,'thead'),'tr');
      for (const col of ['关键词 / 标签','ABA 周搜','难度','建议竞价','Top3 点击垄断度','自己 vs 竞对','广告实绩','打法判断 + 建议']) add(tr,'th',col);
      add(table,'tbody').append(...copies.slice(start,start+count));
      const foot = add(article,'div',null,'btm');
      add(foot,'span','金额单位 USD　 ·　 ABA 近 12 周　 ·　 P 表示页码　 ·　 — 表示数据缺失或无法计算');
      const num = add(foot,'b');
      return {article,foot,num,start,count};
    }
    // Balance the last pages, then reduce any page whose wrapped rows exceed the printable area.
    let start = 0;
    while (start < copies.length) {
      const left = copies.length-start;
      const count = Math.floor(left/Math.ceil(left/5));
      const part=page(start,count);
      pages.push(part);
      start+=count;
    }
    await Promise.all([...d.images].map(img=>img.decode().catch(()=>{img.replaceWith('图片缺失');})));
    await d.fonts.ready;
    for (let i=0;i<pages.length;i++) {
      const part=pages[i];
      const height=part.article.getBoundingClientRect().height;
      if (part.foot.getBoundingClientRect().bottom-part.article.getBoundingClientRect().top > height-28) {
        part.article.className='p5';
        part.article.style.setProperty('--row','105px');
        if (part.foot.getBoundingClientRect().bottom-part.article.getBoundingClientRect().top > height-28 && part.count>1) {
          const next=page(part.start+part.count-1,1);
          part.article.after(next.article);
          pages.splice(i+1,0,next);
          part.count--;
          i--;
        }
      }
    }
    pages.forEach(({num,start,count},i)=>num.textContent='关键词 '+(start+1)+' – '+(start+count)+' / '+rows.length+'　　 '+(i+1)+' / '+pages.length);
    win.addEventListener('afterprint',()=>setTimeout(()=>frame.remove(),500),{once:true});
    win.focus();
    win.print();
  } catch(error) {
    frame.remove();
    console.error(error);
    alert('打印排版失败，请刷新报告后再试。');
  } finally {
    button.disabled=false;
    button.textContent=label;
  }
}
