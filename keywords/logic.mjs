import { literalHits, dimension, normalize } from "./roots.mjs";
export function standard(term, state, source) {
  return {
    term,
    state,
    source,
    zh: "",
    tags: [],
    a: {},
    r: "待确认",
    b: "品牌待确认",
    sources: [{ label: source, date: new Date().toISOString() }],
  };
}
export function assess(w, p, brands) {
  const own = normalize(p.brand || ""),
    brand = normalize(w.brand || "");
  const relation = !brand
    ? w.b === "无品牌"
      ? "无品牌"
      : "待确认"
    : own === brand
      ? "本品牌"
      : w.b === "自有品牌"
        ? "其他自有品牌"
        : w.b === "品牌待确认"
          ? "待确认"
          : "外部品牌";
  const x = w.term.match(/\b(\d+)[ -]?packs?\b|pack of (\d+)/i),
    y = (p.name || "").match(/(\d+)\s*件装/);
  if (
    x &&
    y &&
    p.confirmed === "已人工确认" &&
    w.r === "强相关" &&
    Number(x[1] || x[2]) !== +y[1]
  )
    return [
      "可替代匹配",
      Number(x[1] || x[2]) < +y[1] ? "数量超出需求" : "数量低于需求",
      relation,
    ];
  return ["待确认", "待确认", relation];
}
export function rulesFor(w, d) {
  if (w.locked) return;
  const a = [],
    add = (raw, std, g, sub, type = "标准化") =>
      a.push({ raw, std, g, sub, type });
  for (const r of d.rules) {
    if (
      !r.active ||
      !["标准化", "错拼", "固定短语", "近似尺寸"].includes(r.type)
    )
      continue;
    for (const h of literalHits(w.term, r.raw))
      add(h.raw, r.std, r.g, r.sub, r.type);
  }
  for (const [re, std, g, sub] of [
    [/\bheavy[ -]+duty\b/gi, "heavy duty（重型）", "性能要求", "强度"],
    [
      /\b(?:for\s+)?wood\s*working\b/gi,
      "woodworking（木工）",
      "使用场景",
      "应用场景",
    ],
    [
      /\b(?:aluminium|aluminum)\b/gi,
      "aluminum（铝材）",
      "产品材质",
      "材质类别",
    ],
    [/\bcorner\s+clamps?\b/gi, "corner clamps（角夹）", "产品本体", "产品名称"],
    [
      /\b(?:stainless[ -]+steel)\b/gi,
      "stainless steel（不锈钢）",
      "产品材质",
      "材质类别",
    ],
    [/\bright angle\b/gi, "right angle（直角）", "产品规格", "角度"],
    [/\b(\d+)[ -]?degrees?\b/gi, null, "产品规格", "角度"],
    [/\b(\d+)[ -]?packs?\b|\bpack of (\d+)\b/gi, null, "产品规格", "包装数量"],
    [
      /(?<![\d./-])(?:\d+[- ]\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?|½)[ -]?(?:inches\b|inch\b|in\b|mm\b|cm\b|ft\b|feet\b|foot\b|["″'′])/g,
      null,
      "产品规格",
      "尺寸",
    ],
  ]) {
    for (const m of w.term.matchAll(re)) {
      if (a.some((x) => x.raw === m[0] && x.type !== "近似尺寸")) continue;
      let val = std;
      if (!val && sub === "尺寸") {
        if (
          /(?:up to|at least|over|less than|\d+\s*[-×x])\s*$/i.test(
            w.term.slice(0, m.index),
          )
        )
          continue;
        const size = dimension(m[0]);
        if (!size) continue;
        val = Number.isInteger(size.mm / 25.4)
          ? Math.round(size.mm / 25.4) + " in"
          : size.mm + " mm";
      }
      add(
        m[0],
        val || (m[1] || m[2]) + (sub === "角度" ? " degree" : " pack"),
        g,
        sub,
      );
    }
  }
  const block = d.rules.filter((r) => r.type === "禁止合并" && r.active);
  for (const [re, std, g, sub] of [
    [
      /\b(?:with|without)\s+(?:handles?|screws?|storage box)\b/gi,
      null,
      "产品结构",
      "组成部件",
    ],
    [
      /\bquick[ -]release\b/gi,
      "quick release（快速释放）",
      "产品功能",
      "释放方式",
    ],
    [/\bnon[ -]slip\b/gi, "non slip（防滑）", "痛点需求", "防止问题"],
    [/\beasy to use\b/gi, "easy to use（易用）", "购买偏好", "便利性"],
    [/\bfor beginners\b/gi, "beginners（新手）", "目标人群", "经验水平"],
    [
      /\bright angle clamps?\b/gi,
      "right angle clamps（直角夹）",
      "产品本体",
      "产品名称",
    ],
    [/\b(?:red|black|white|blue|grey|gray)\b/gi, null, "产品外观", "颜色"],
    [
      /\b(?:\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?|(?:up to|over|less than|at least)\s+\d+(?:\.\d+)?)\s*(?:inch(?:es)?|in|mm|cm)\b/gi,
      null,
      "产品规格",
      "尺寸范围",
    ],
    [
      /\b\d+(?:\.\d+)?\s*[×x]\s*\d+(?:\.\d+)?\s*(?:inch(?:es)?|in|mm|cm)\b/gi,
      null,
      "产品规格",
      "复合尺寸",
    ],
    [/\b\d+\s+packs? of \d+\b/gi, null, "产品规格", "复合包装"],
    [
      /\b\d+\s+(?:pairs?|sets?|pieces?|pcs|screws?|clamps?)\b/gi,
      null,
      "产品规格",
      "数量对象待确认",
    ],
  ])
    for (const hit of w.term.matchAll(re)) {
      if (!a.some((x) => x.raw === hit[0]))
        add(hit[0], std || normalize(hit[0]), g, sub);
    }
  w.applied = a
    .filter(
      (x) =>
        !block.some(
          (b) =>
            normalize(b.raw) === normalize(x.raw) &&
            normalize(b.std) === normalize(x.std),
        ),
    )
    .filter(
      (r, i) => a.findIndex((x) => r.raw === x.raw && x.std === r.std) === i,
    );
  if (!w.reviewed && !w.brand && d.ownBrands?.length) {
    const own = d.ownBrands.filter((s) => literalHits(w.term, s).length);
    if (own.length) {
      w.brand = own.join(", ");
      w.b = "自有品牌";
    }
  }
  if (!w.reviewed && !w.brand)
    for (const b of d.brands) {
      if (
        [b.name, ...b.alias.split(/[,，]/)].some(
          (t) => literalHits(w.term, t).length,
        )
      ) {
        w.brand = b.name;
        w.b = b.kind;
        break;
      }
    }
}
export function mergeFeed(d, f) {
  const key = f.profile_id + ":" + f.batch;
  if (d.imported.includes(key) || !d.ids.includes(f.profile_id)) return 0;
  const map = new Map(d.words.map((w) => [w.term, w]));
  for (const t of f.payload) {
    let w = map.get(t.raw);
    const strong = t.rel === "强",
      good = strong && t.verified > 0;
    if (!w) {
      w = standard(t.raw, good ? 0 : 1, "广告搜索词");
      w.sources = [];
      w.r = strong ? "强相关" : t.rel === "无关" ? "无关" : "待确认";
      w.zh = t.zh;
      w.why = good
        ? "核实成交 · 复核属性"
        : t.orders
          ? "仅总订单或相关性待核实"
          : "核对相关性及适配";
      w.conflict = t.orders > 0 && !good;
      rulesFor(w, d);
      d.words.push(w);
      map.set(w.term, w);
    }
    if (
      w.state === 1 &&
      !w.locked &&
      !w.reviewed &&
      !w.manualState &&
      good &&
      !["无关", "中相关", "弱相关"].includes(w.r) &&
      w.a?.[f.profile_id]?.[0] !== "硬性冲突"
    ) {
      w.r = "强相关";
      w.state = 0;
      w.conflict = false;
      w.why = "后续同 ASIN 成交已核实";
    } else if (t.orders > 0 && !w.locked && !w.reviewed && !good) {
      w.conflict = true;
    }
    w.sources.push({
      id: f.profile_id,
      label: "广告 · " + f.task_id,
      date: f.created_at,
      note: t.rel + "，总订单 " + t.orders + "，核实 " + t.verified,
    });
  }
  d.imported.push(key);
  return 1;
}
