const cats = {
  产品本体: "产品名称 同义词 上级品类 细分品类",
  产品规格: "数量 尺寸 重量 容量 角度",
  产品材质: "主体材质 部件材质 表面处理",
  产品外观: "颜色 形状 款式",
  产品结构: "结构形式 组成部件 套装构成",
  产品功能: "基础功能 附加功能 调节方式",
  性能要求: "强度 精度 耐用性 效率",
  使用场景: "使用环境 应用场合 具体任务",
  适配对象: "适配材料 适配设备 适配规格",
  目标人群: "职业 身份 经验水平 收礼对象",
  痛点需求: "防止问题 解决困难 降低风险",
  购买偏好: "价格 性价比 便捷性 品质倾向",
  礼品需求: "送礼对象 节日 送礼场合",
};

const groups = Object.keys(cats);
import {
  tokens,
  phrases,
  literalHits,
  dimension,
  normalize,
  preview,
} from "./roots.mjs";
import { rulesFor, mergeFeed, standard, assess } from "./logic.mjs";
const $ = (id) => document.getElementById(id),
  e = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
const db = window.supabase.createClient(window.project, window.publicKey);
const states = [
  "正式词库",
  "候选池",
  "已排除",
  "品牌管理",
  "词根分析",
  "词根词典",
  "待审核中心",
  "变更记录",
];
const rel = ["强相关", "中相关", "弱相关", "无关", "待确认"],
  fits = ["精准匹配", "通用匹配", "可替代匹配", "硬性冲突", "待确认"],
  dir = ["数量一致", "数量超出需求", "数量低于需求", "不适用", "待确认"],
  br = ["自有品牌", "竞品品牌", "关联品牌", "无品牌", "品牌待确认"],
  links = ["本品牌", "其他自有品牌", "外部品牌", "无品牌", "待确认"];
const types = [
  "标准化",
  "固定短语",
  "同义",
  "近义",
  "上下级",
  "表达变体",
  "错拼",
  "近似尺寸",
  "禁止合并",
];
let user,
  libs = [],
  products = [],
  lib,
  d,
  tab = 0,
  busy = false,
  selected = new Set(),
  page = 0,
  activeRoot = "",
  view = 0;
const pid = (id) => products.find((x) => x.id === id),
  pn = (id) => {
    let p = pid(id);
    return p
      ? [p.profile.name, p.profile.store, p.asin].join(" · ")
      : "历史档案";
  };
const v = (id) => $(id).value,
  ck = (id) => $(id).checked,
  btn = (label, act, c = "link") =>
    '<button type=button class="' +
    c +
    '" data-act="' +
    e(act) +
    '">' +
    e(label) +
    "</button>";
const fld = (id, label, value = "", options) =>
  "<label>" +
  e(label) +
  (options
    ? '<select id="' +
      id +
      '">' +
      options
        .map(
          (x) =>
            "<option " +
            (x === value ? "selected" : "") +
            ">" +
            e(x) +
            "</option>",
        )
        .join("") +
      "</select>"
    : '<input id="' + id + '" value="' + e(value) + '">') +
  "</label>";
const check = (id, label, on = false) =>
  '<label class=inline><input type=checkbox id="' +
  id +
  '" ' +
  (on ? "checked" : "") +
  "> " +
  e(label) +
  "</label>";
const pill = (s) => "<span class=tag>" + e(s) + "</span>",
  table = (head, rows) =>
    "<div class=scroll><table><thead><tr>" +
    head.map((h) => "<th>" + e(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    (rows.join("") || "<tr><td class=empty colspan=10>暂无记录</td></tr>") +
    "</tbody></table></div>";
const row = (...cols) =>
  "<tr>" + cols.map((t) => "<td>" + t + "</td>").join("") + "</tr>";
const allWords = () => d.words.map((w, i) => ({ ...w, i }));
const notify = (s) => ($("notice").textContent = s);
const fail = (err) => {
  console.error(err.code || "kw");
  const msg =
    err.code === "23505"
      ? "该站点已有同名词库"
      : err.code
        ? "服务请求失败，请刷新。错误码 " + err.code
        : err.message;
  ($("modal").open ? $("error") : $("notice")).textContent = msg;
};
async function load() {
  const {
    data: { user: u },
  } = await db.auth.getUser();
  if (!u) return location.replace("../");
  user = u;
  window.yinSidebar("keywords",u,db,home);
  db.auth.onAuthStateChange((_, s) => {
    if (s?.user.id !== user.id) location.replace("../");
  });
  const [p, l] = await Promise.all([
    db
      .from("product_profiles")
      .select("id,asin,profile,revision")
      .eq("site", "US"),
    db
      .from("keyword_libraries")
      .select("*")
      .order("updated_at", { ascending: false }),
  ]);
  if (p.error || l.error) throw p.error || l.error;
  products = p.data;
  libs = l.data;
  home();
}
function home() {
  lib = d = null;
  notify("");
  $("count").textContent = libs.length;
  $("app").innerHTML =
    '<div class="row crumb">关键词库 ' +
    pill("US · 本人可见") +
    "</div><div class=row><div><h1>关键词库</h1><p>按产品组管理关键词，分别核对各 ASIN 的匹配情况。</p></div>" +
    btn("＋ 创建关键词库", "new", "new") +
    '</div><section><div class=tools><input id=q type=search placeholder="搜索词库、店铺或 ASIN"></div><div id=result></div></section>';
  $("q").oninput = list;
  list();
}
function list() {
  $("result").innerHTML = table(
    ["词库名称", "关联产品 / ASIN", "正式词", "候选", "操作"],
    libs.map((l, i) => {
      const a = l.data;
      if (
        !normalize([a.name, ...a.ids.map(pn)].join(" ")).includes(
          normalize(v("q")),
        )
      )
        return "";
      return row(
        btn(a.name, "open:" + i) + "<small>" + e(a.note) + "</small>",
        a.ids.map((x) => e(pn(x))).join("<br>"),
        a.words.filter((w) => !w.state).length,
        a.words.filter((w) => w.state === 1).length,
        btn("进入词库", "open:" + i) + btn("编辑关联", "edit:" + i),
      );
    }),
  );
}
async function store(next, reason, target = lib) {
  const id = target?.id;
  next.history = [
    { at: new Date().toISOString(), reason },
    ...(next.history || []),
  ];
  let req = id
    ? db
        .from("keyword_libraries")
        .update({ data: next })
        .eq("id", id)
        .eq("revision", target.revision)
    : db.from("keyword_libraries").insert({ data: next });
  const { data, error } = await req.select().maybeSingle();
  if (error) throw error;
  if (!data) throw Error("数据已有新版本，请刷新页面后重试。");
  if (id) libs[libs.indexOf(target)] = data;
  else libs.unshift(data);
  if (lib) {
    lib = data;
    d = data.data;
  }
  $("modal").close();
  if (lib) render();
  else home();
  notify("已保存 · " + reason);
}
function dialog(title, body, submit, ok = "保存") {
  $("form").innerHTML =
    "<div class=row><h2>" +
    e(title) +
    "</h2>" +
    btn("关闭", "close") +
    "</div>" +
    body +
    "<footer><span id=error role=alert></span>" +
    (submit ? "<button class=new>" + ok + "</button>" : "") +
    "</footer>";
  $("form").onsubmit = (ev) => {
    ev.preventDefault();
    if (submit) run(submit);
  };
  $("modal").showModal();
}
function edit(i) {
  const l = libs[i],
    a = l?.data || {
      site: "US",
      words: [],
      brands: [],
      rules: [],
      ids: [],
      imported: [],
      history: [],
    };
  dialog(
    l ? "编辑关联" : "创建关键词库",
    fld("name", "词库名称 · US", a.name) +
      fld("note", "备注", a.note) +
      '<h3>从产品信息库选择产品</h3><input id=find placeholder="搜索店铺、产品或 ASIN"><div id=pick>' +
      products
        .filter((p) => p.profile.state === "在用" || a.ids.includes(p.id))
        .map((p) =>
          check(p.id, pn(p.id) + " · " + p.profile.state, a.ids.includes(p.id)),
        )
        .join("") +
      "</div><p>仅显示美国站在用档案和已关联历史档案。解除关联不会删除产品。</p>",
    async () => {
      const ids = [...$("pick").querySelectorAll(":checked")].map((x) => x.id);
      if (!ids.length || !v("name").trim())
        throw Error("请填写名称并关联至少一个产品");
      await store(
        { ...a, ids, name: v("name").trim(), note: v("note") },
        "保存词库",
        l,
      );
    },
  );
  $("find").oninput = () => {
    for (const el of $("pick").children)
      el.hidden = !normalize(el.textContent).includes(normalize(v("find")));
  };
}
async function open(i) {
  lib = libs[i];
  d = lib.data;
  tab = 0;
  activeRoot = "";
  notify("正在核对广告来源…");
  d.ownBrands = [
    ...new Set(
      d.ids.map((id) => pid(id)?.profile.brand).filter((x) => x?.trim()),
    ),
  ];
  let next = structuredClone(d),
    count = 0;
  for (let offset = 0; ; offset += 25) {
    const r = await db
      .from("keyword_sources")
      .select("task_id,batch,profile_id,payload,created_at")
      .contains("targets", [lib.id])
      .order("created_at")
      .range(offset, offset + 24);
    if (r.error) throw r.error;
    for (const feed of r.data) count += mergeFeed(next, feed);
    if (r.data.length < 25) break;
  }
  if (count) await store(next, "同步 " + count + " 批广告来源");
  else {
    render();
    notify("");
  }
}
function render() {
  page = 0;
  selected.clear();
  $("app").innerHTML =
    '<div class="row crumb">' +
    btn("← 全部词库", "home") +
    pill("US · 版本 " + lib.revision) +
    "</div><div class=row><div><h1>" +
    e(d.name) +
    "</h1><small>" +
    d.ids.map((id) => e(pn(id))).join(" ／ ") +
    "</small></div><div>" +
    (tab < 3
      ? btn("批量导入", "import", "") +
        " " +
        btn("＋ 添加关键词", "word:-1", "new")
      : tab === 3
        ? btn("＋ 添加品牌", "brand:-1", "new")
        : tab === 5
          ? btn("＋ 新增规则", "rule:-1", "new")
          : "") +
    "</div></div><section><nav>" +
    states
      .map((s, i) =>
        btn(
          s +
            (i < 3
              ? " " + d.words.filter((w) => w.state === i).length
              : i === 6
                ? " " + pending().length
                : ""),
          "tab:" + i,
          i === tab ? "active" : "",
        ),
      )
      .join("") +
    "</nav><div id=panel></div></section>";
  if (tab < 3) filters();
  else if (tab === 3) brands();
  else if (tab === 4) roots();
  else if (tab === 5) dictionary();
  else if (tab === 6) reviews();
  else
    $("panel").innerHTML = table(
      ["时间", "操作"],
      d.history.map((h) =>
        row(e(new Date(h.at).toLocaleString()), e(h.reason)),
      ),
    );
}
function matchFor(w, id) {
  return w.a?.[id] || assess(w, pid(id)?.profile || {}, d.brands);
}
function filters() {
  $("panel").innerHTML =
    '<div class=tools id=filters><input type=search id=q placeholder="完整词、译名或关联词根">' +
    [
      ["相关性", rel],
      ["品牌", br],
      ["产品", d.ids.map(pn)],
      ["匹配", fits],
      ["属性", groups],
      ["分级", ["核心词", "有效词"]],
      ["拼写", ["正常", "已确认错拼", "疑似错拼"]],
    ]
      .map(([s, a], i) => fld("f" + i, "", "全部" + s, ["全部" + s, ...a]))
      .join("") +
    "</div><div class=tools>" +
    ["同义", "近义", "表达变体", "错拼", "上下级", "近似尺寸"]
      .map((t, i) => check("c" + i, t, i === 2 || i === 3))
      .join("") +
    "</div><div class=tools><b id=number></b>" +
    btn("选中本页", "select") +
    btn("清空", "clear") +
    [0, 1, 2]
      .filter((j) => j !== tab)
      .map((j) => btn(["转入正式", "转入候选", "排除"][j], "move:" + j, ""))
      .join("") +
    "</div><div id=result></div>";
  $("panel").oninput = (ev) => {
    if (ev.target.className === "pickword") {
      const i = +ev.target.value;
      ev.target.checked ? selected.add(i) : selected.delete(i);
      $("number").textContent = "已选 " + selected.size;
      return;
    }
    page = 0;
    selected.clear();
    rows();
  };
  rows();
}
function expand(q) {
  const terms = new Set([normalize(q)]);
  for (const r of d.rules)
    if (r.active && [r.raw, r.std].some((s) => normalize(s) === normalize(q))) {
      const k = [
        "同义",
        "近义",
        "表达变体",
        "错拼",
        "上下级",
        "近似尺寸",
      ].indexOf(r.type);
      if ((k >= 0 && ck("c" + k)) || ["标准化", "固定短语"].includes(r.type)) {
        if (
          d.rules.some(
            (b) => b.type === "禁止合并" && b.raw === r.raw && b.std === r.std,
          )
        )
          continue;
        terms.add(normalize(r.std));
        terms.add(normalize(r.raw));
      }
    }
  return [...terms];
}
let shown = [];
function rows() {
  const terms = expand(v("q")),
    fs = Array.from({ length: 7 }, (_, i) =>
      $("f" + i).selectedIndex ? v("f" + i) : "",
    );
  const matches = allWords().filter(
    (w) =>
      w.state === tab &&
      terms.some((t) => normalize(w.term + " " + w.zh).includes(t)) &&
      (!fs[0] || w.r === fs[0]) &&
      (!fs[1] || w.b === fs[1]) &&
      (!fs[4] ||
        w.tags.some((t) => groups[t[0]] === fs[4]) ||
        w.applied?.some((t) => t.g === fs[4])) &&
      (!fs[5] || fs[5] === (w.core ? "核心词" : "有效词")) &&
      (!fs[6] || fs[6] === spelling(w)) &&
      d.ids.some(
        (id) =>
          (!fs[2] || pn(id) === fs[2]) &&
          (!fs[3] || matchFor(w, id)[0] === fs[3]),
      ),
  );
  shown = matches.slice(page * 50, page * 50 + 50);
  $("number").textContent = "已选 " + selected.size;
  $("result").innerHTML =
    table(
      [
        "选择",
        "关键词 / 来源",
        "相关性",
        "品牌",
        "需求属性",
        "产品匹配",
        "操作",
      ],
      shown.map((w) =>
        row(
          "<input type=checkbox class=pickword value=" +
            w.i +
            " " +
            (selected.has(w.i) ? "checked" : "") +
            ">",
          btn(w.term, "word:" + w.i) +
            (w.core ? pill("核心") : "") +
            (w.locked ? pill("已锁定") : "") +
            "<small>" +
            e(w.zh) +
            " · " +
            e(w.source) +
            " · " +
            spelling(w) +
            "</small>",
          pill(w.r),
          e(w.b) + "<small>" + e(w.brand) + "</small>",
          w.tags.map((t) => pill(t[1] + " · " + t[2])).join("") +
            (w.applied || []).map((t) => pill(t.std)).join(""),
          d.ids
            .map(
              (id) =>
                "<small>" +
                e(pn(id)) +
                " · " +
                e(matchFor(w, id)[0]) +
                "</small>",
            )
            .join(""),
          btn("审核", "word:" + w.i),
        ),
      ),
    ) +
    "<footer>共 " +
    matches.length +
    " 条 · 第 " +
    (page + 1) +
    " 页<div>" +
    (page ? btn("上一页", "prev") : "") +
    (matches.length > (page + 1) * 50 ? btn("下一页", "next") : "") +
    "</div></footer>";
}
function spelling(w) {
  return d.rules.some(
    (r) => r.type === "错拼" && r.active && literalHits(w.term, r.raw).length,
  )
    ? "已确认错拼"
    : w.suspect
      ? "疑似错拼"
      : "正常";
}
function move(state) {
  if (!selected.size) throw Error("请先勾选关键词");
  const n = structuredClone(d);
  for (const i of selected) {
    const w = n.words[i];
    if (w.locked) throw Error("请先取消选择已锁定的词");
    w.manualState = true;
    w.state = state;
    if (state) w.core = false;
  }
  return store(n, "批量转至" + states[state] + " · " + selected.size + " 条");
}
function tag(t = [0, "", "", ""]) {
  const node = document.createElement("div");
  node.className = "tagline";
  node.innerHTML =
    "<select>" +
    groups
      .map(
        (g, j) =>
          "<option " + (j === t[0] ? "selected" : "") + ">" + g + "</option>",
      )
      .join("") +
    '</select><input placeholder="二级属性" list=sub><input placeholder="原文证据"><input placeholder="标准值 · 中文">' +
    btn("移除", "untag");
  t.slice(1).forEach((x, j) => (node.children[j + 1].value = x));
  $("tags").append(node);
}
function word(i) {
  const w = d.words[i] || standard("", tab, "手动添加");
  dialog(
    i < 0 ? "新建关键词" : "审核原生搜索词",
    "<div class=grid>" +
      fld("term", "原生搜索词", w.term) +
      fld("zh", "中文译名", w.zh) +
      fld("st", "保存至", states[w.state], states.slice(0, 3)) +
      fld("r", "产品组相关性", w.r, rel) +
      fld("br", "品牌属性", w.b, br) +
      fld("bn", "品牌 / 多品牌用逗号分隔", w.brand) +
      "</div>" +
      check("core", "人工确认为核心词", w.core) +
      check("suspect", "疑似错拼", w.suspect) +
      check("locked", "锁定此词", w.locked) +
      "<div class=row><b>明确需求 · 原文证据必填</b>" +
      btn("＋ 添加属性", "tag") +
      "</div><datalist id=sub>" +
      Object.values(cats)
        .join(" ")
        .split(" ")
        .map((s) => "<option>" + s + "</option>")
        .join("") +
      "</datalist><div id=tags></div>" +
      fld("infer", "潜在需求 / AI 推断（单列，不参与真实统计）", w.infer) +
      fld("reason", "判断依据及审核说明", w.why) +
      "<h3>产品档案与适配</h3>" +
      d.ids
        .map((id) => {
          const p = pid(id)?.profile || {},
            a = matchFor(w, id);
          return (
            "<details><summary>" +
            e(pn(id)) +
            " · " +
            e(a[0]) +
            "</summary><p>" +
            e(
              [p.brand, p.confirmed, p.kind, p.spec, p.functions, p.limits]
                .filter(Boolean)
                .join(" ／ "),
            ) +
            "</p><div class=grid3>" +
            fld("m" + id, "匹配", a[0], fits) +
            fld("d" + id, "数量方向", a[1], dir) +
            fld("b" + id, "品牌关系", a[2], links) +
            "</div></details>"
          );
        })
        .join("") +
      "<details><summary>全部来源 · " +
      w.sources.length +
      "</summary>" +
      w.sources
        .map(
          (x) =>
            "<p>" +
            e(x.label) +
            " " +
            e(x.id ? pn(x.id) : "") +
            " " +
            e(x.date) +
            " " +
            e(x.note) +
            "</p>",
        )
        .join("") +
      "</details>",
    () => {
      const term = v("term");
      if (!term.trim() || d.words.some((x, k) => x.term === term && k !== i))
        throw Error("原词为空或重复");
      if (w.locked && !confirm("确认人工更新锁定词？")) return;
      const tags = [...$("tags").children].map((n) => [
        n.children[0].selectedIndex,
        ...[1, 2, 3].map((j) => n.children[j].value.trim()),
      ]);
      if (tags.some((t) => !t[1] || !t[2] || !term.includes(t[2])))
        throw Error("请填写二级属性，并原样摘录词中的证据");
      const state = $("st").selectedIndex;
      if (state && ck("core")) throw Error("请先转为正式词再确认核心词");
      const n = structuredClone(d),
        a = { ...w.a };
      for (const id of d.ids) a[id] = [v("m" + id), v("d" + id), v("b" + id)];
      const item = {
        ...w,
        a,
        term,
        zh: v("zh"),
        tags,
        brand: v("bn"),
        b: v("br"),
        why: v("reason"),
        infer: v("infer"),
        r: v("r"),
        state,
        core: ck("core"),
        locked: ck("locked"),
        suspect: ck("suspect"),
        reviewed: true,
      };
      if (i < 0) {
        rulesFor(item, n);
        n.words.push(item);
      } else n.words[i] = item;
      return store(n, "人工审核 " + term + " → " + states[state]);
    },
  );
  $("term").readOnly = i >= 0;
  $("bn").onchange = () => {
    const b = d.brands.find((b) =>
      [b.name, ...b.alias.split(/[,，]/)].some(
        (x) => x && normalize(x) === normalize(v("bn")),
      ),
    );
    if (b) $("br").value = b.kind;
  };
  w.tags.forEach(tag);
  const paths = (w.applied || []).map((t) =>
    e([t.g, t.sub, t.std, t.raw].join(" → ")),
  );
  if (paths.length)
    $("tags").insertAdjacentHTML(
      "beforebegin",
      "<small>词典及规则命中<br>" + paths.join("<br>") + "</small>",
    );
}
function brands() {
  $("panel").innerHTML =
    "<div class=tools>产品档案中的自有品牌 " +
    [...new Set(d.ids.map((id) => pid(id)?.profile.brand).filter(Boolean))]
      .map(pill)
      .join("") +
    "</div>" +
    table(
      ["品牌", "归属", "别名", "操作"],
      d.brands.map((b, i) =>
        row(e(b.name), pill(b.kind), e(b.alias), btn("编辑", "brand:" + i)),
      ),
    );
}
function brand(i) {
  const a = d.brands[i] || {};
  dialog(
    "品牌与别名",
    fld("brand", "品牌", a.name) +
      fld(
        "kind",
        "归属",
        a.kind,
        br.filter((x) => x !== "无品牌"),
      ) +
      fld("alias", "别名，用逗号分隔", a.alias),
    () => {
      const name = v("brand").trim(),
        n = structuredClone(d);
      if (
        !name ||
        d.brands.some(
          (b, j) => j !== i && normalize(b.name) === normalize(name),
        )
      )
        throw Error("名称为空或重复");
      n.brands[i < 0 ? n.brands.length : i] = {
        name,
        kind: v("kind"),
        alias: v("alias"),
      };
      return store(n, "维护品牌 " + name);
    },
  );
}
function importer() {
  dialog(
    "批量导入 · US",
    '<p>Excel 首张表 A 列为原生搜索词，可用“关键词”或“客户搜索词”表头。也可以直接粘贴，每行一条。已收录词追加来源，不覆盖判断。</p><input type=file id=file accept=".xlsx"><textarea id=paste placeholder="粘贴关键词"></textarea>' +
      fld("target", "新增词去向", "候选池", ["候选池", "正式词库"]) +
      fld("src", "来源说明", "人工整理"),
    async () => {
      const file = $("file").files[0],
        n = structuredClone(d);
      let terms = v("paste").split(/\r?\n/);
      if (file) {
        if (file.size > 10000000) throw Error("请分批导入，每个文件小于 10 MB");
        if (!window.ExcelJS)
          await new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "../vendor/exceljs.min.js";
            s.onload = resolve;
            s.onerror = () => reject(Error("Excel 组件加载失败"));
            document.head.append(s);
          });
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(await file.arrayBuffer());
        const list = [];
        wb.worksheets[0].eachRow((r) => list.push(r.getCell(1).text));
        if (/^(关键词|客户搜索词|搜索词|keyword)$/i.test(list[0]?.trim()))
          list.shift();
        terms.push(...list);
      }
      terms = [...new Set(terms.filter((x) => x.trim()))];
      if (!terms.length) throw Error("没有可导入的词");
      const state = v("target") === "候选池" ? 1 : 0,
        source = v("src") + (file ? " · " + file.name : ""),
        map = new Map(n.words.map((w) => [w.term, w]));
      let added = 0;
      for (const term of terms) {
        let w = map.get(term);
        if (!w) {
          w = standard(term, state, source);
          rulesFor(w, n);
          n.words.push(w);
          added++;
        } else if (!w.sources.some((a) => a.label === source))
          w.sources.push({ label: source, date: new Date().toISOString() });
      }
      if (
        confirm(
          "新增 " +
            added +
            " 条，已有 " +
            (terms.length - added) +
            " 条。新增词进入" +
            states[state] +
            "，确认导入？",
        )
      )
        return store(n, "导入 " + added + " 条 · " + source);
    },
    "预览导入",
  );
}
function roots() {
  $("panel").innerHTML =
    "<div class=tools>" +
    ["语义词根", "单词词根", "组合短语"]
      .map((s, i) => btn(s, "view:" + i, i === view ? "primary" : ""))
      .join("") +
    '</div><div class=tools id=rf><input id=rq placeholder="搜索词根、分类或原词">' +
    (view === 0
      ? fld("group", "", "全部属性", ["全部属性", ...groups, "待归类"]) +
        check("near", "包含近似尺寸") +
        check("typo", "包含已确认错拼", true)
      : view === 1
        ? check("hide", "隐藏虚词", true)
        : fld("length", "", "全部长度", [
            "全部长度",
            "2",
            "3",
            "4",
            "5及以上",
          ]) + check("complete", "仅完整语义短语", true)) +
    "</div><div id=tree></div>";
  $("rf").oninput = tree;
  tree();
}
function tree() {
  const map = new Map(),
    q = normalize(v("rq"));
  let count = 0;
  for (const w of allWords()) {
    const add = (s, a, b, h) => {
      if (!s || !normalize([s, a, b, h.raw, w.term].join(" ")).includes(q))
        return;
      if (!view && $("group").selectedIndex && v("group") !== a) return;
      const key = [a, b, s].join(" / ");
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ w, h });
    };
    if (!view && !ck("typo") && spelling(w) === "已确认错拼") continue;
    const sem = w.tags.map(([g, b, raw, s]) => ({
      a: groups[g],
      b,
      raw,
      s: s || raw,
    }));
    for (const r of w.applied || [])
      if (r.type !== "近似尺寸" || (!view && ck("near")))
        sem.push({ a: r.g, b: r.sub, raw: r.raw, s: r.std });
    if (!view) {
      if (!sem.length)
        add(w.term, "待归类", "待确认", {
          start: 0,
          end: w.term.length,
          raw: w.term,
        });
      for (const t of sem)
        for (const h of literalHits(w.term, t.raw)) add(t.s, t.a, t.b, h);
    } else if (view === 1) {
      for (const t of tokens(w.term))
        if (!t.hidden || !ck("hide")) add(normalize(t.raw), "单词", "原文", t);
    } else {
      const len = $("length").selectedIndex,
        min = len === 4 ? 5 : len ? len + 1 : 2,
        max = len && len < 4 ? min : Infinity;
      if (q && !normalize(w.term).includes(q)) continue;
      for (const t of phrases(w.term, min, max)) {
        if (++count > 300000) {
          $("tree").textContent = "组合数过多，请缩小原词范围后查看。";
          return;
        }
        if (
          !ck("complete") ||
          sem.some((s) => normalize(s.raw) === normalize(t.raw)) ||
          t.raw === w.term
        )
          add(normalize(t.raw), "连续短语", t.length + " 词", t);
      }
    }
  }
  $("tree").innerHTML =
    "<p class=tools>原始表达可筛选 · 点击标准化词根展开完整搜索词。此处不计算市场统计。</p>";
  for (const [k, records] of map) {
    const el = document.createElement("details");
    el.innerHTML = "<summary>" + e(k) + "</summary><div></div>";
    el.ontoggle = () => {
      if (!el.open) return;
      const div = el.lastChild;
      div.innerHTML = '<input placeholder="筛选原生表达"><div></div>';
      const draw = () =>
        (div.lastChild.innerHTML = table(
          ["完整原词", "原生表达", "状态", "操作"],
          records
            .filter(({ h }) =>
              normalize(h.raw).includes(normalize(div.firstChild.value)),
            )
            .map(({ w, h }) =>
              row(
                "<span class=raw>" +
                  e(w.term.slice(0, h.start)) +
                  "<mark>" +
                  e(h.raw) +
                  "</mark>" +
                  e(w.term.slice(h.end)) +
                  "</span>",
                e(h.raw),
                states[w.state],
                btn("反查 / 审核", "word:" + w.i),
              ),
            ),
        ));
      div.firstChild.oninput = draw;
      draw();
    };
    $("tree").append(el);
  }
  if (!map.size) $("tree").append("暂无匹配记录");
}
function dictionary() {
  $("panel").innerHTML =
    "<div class=tools>产品组专属规则 · 通用单位和已知词形由系统处理。品牌在品牌管理维护。</div>" +
    table(
      ["类型", "原文", "关联 / 标准值", "范围", "操作"],
      d.rules.map((r, i) =>
        row(
          e(r.type),
          e(r.raw),
          e(r.std),
          e(r.g + " / " + r.sub),
          btn("编辑", "rule:" + i) + btn("解除", "remove:" + i),
        ),
      ),
    ) +
    "<div class=tools>" +
    (d.undo ? btn("预览撤销上次词典变更", "undo") : "") +
    "</div>";
}
function rule(i) {
  const r = d.rules[i] || {};
  dialog(
    "词根词典 · 本产品组",
    fld("raw", "原生表达", r.raw) +
      fld("std", "关联表达或标准词根（英文＋中文）", r.std) +
      fld("type", "关系类型", r.type, types) +
      fld("g", "一级属性", r.g, groups) +
      fld("sub", "二级属性", r.sub) +
      check("lockRule", "锁定规则", r.locked),
    () => {
      const a = {
        raw: v("raw").trim(),
        std: v("std").trim(),
        type: v("type"),
        g: v("g"),
        sub: v("sub").trim(),
        active: true,
        locked: ck("lockRule"),
      };
      if (!a.raw || !a.std || !a.sub)
        throw Error("请填写表达、关联值和二级属性");
      if (
        d.rules.some(
          (x, j) =>
            i !== j && x.raw === a.raw && x.type === a.type && x.std === a.std,
        )
      )
        throw Error("已有相同规则");
      return changeRule(i, a);
    },
    "预览影响",
  );
}
function changeRule(i, r, undo = false) {
  const n = structuredClone(d),
    old = n.rules[i];
  if (undo) {
    if (
      n.rules.some((x) => x.locked) &&
      !confirm("撤销可能改变已锁定的词典规则，确认人工变更？")
    )
      return;
    n.rules = n.undo;
  } else {
    if (old?.locked && !confirm("规则已锁定，确认人工解除锁定后变更？")) return;
    if (!r) n.rules.splice(i, 1);
    else n.rules[i < 0 ? n.rules.length : i] = r;
  }
  n.undo = d.rules;
  let locked = 0,
    list = [];
  for (const w of n.words) {
    if (!undo && ![old, r].some((t) => t && literalHits(w.term, t.raw).length))
      continue;
    if (w.locked) {
      locked++;
      continue;
    }
    rulesFor(w, n);
    list.push(w.term);
  }
  $("modal").close();
  dialog(
    "预览历史影响",
    "<p>更新 " +
      list.length +
      " 条，保留 " +
      locked +
      " 条锁定记录。原词、广告明细和旧报告不变。</p><div class=scroll>" +
      list.map(e).join("<br>") +
      "</div>",
    () =>
      store(n, undo ? "撤销词典变更" : "人工确认词典变更 · " + (r || old).raw),
    "确认批量更新",
  );
}
function pending() {
  const by = new Map();
  d.words.forEach((w, i) => {
    if (w.reviewed || w.locked) return;
    const reason = w.conflict
      ? "优先 · 成交或适配冲突"
      : w.suspect
        ? "错拼复核"
        : w.why || "需求与适配待审核";
    const key =
      reason +
      " · " +
      (w.conflict
        ? w.term
        : w.applied
            ?.map((a) => a.std)
            .sort()
            .join(" / ") || w.term);
    if (!by.has(key)) by.set(key, []);
    by.get(key).push(i);
  });
  return [...by].sort(
    (a, b) => Number(b[0].startsWith("优先")) - Number(a[0].startsWith("优先")),
  );
}
function reviews() {
  $("panel").innerHTML =
    "<p class=tools>共用关键词审核状态 · 同一依据可批量确认或退回。暂缓保留在列表中。</p>" +
    table(
      ["审核原因 / 依据", "原词", "处理"],
      pending().map(([k, ids], j) =>
        row(
          e(k),
          ids.map((i) => btn(d.words[i].term, "word:" + i)).join(" "),
          btn("确认判断", "approve:" + j) +
            btn("拒绝建议", "reject:" + j) +
            btn("暂缓", "hold:" + j),
        ),
      ),
    );
}
function review(action, i) {
  const n = structuredClone(d),
    [k, ids] = pending()[i];
  if (!confirm(k + "，涉及 " + ids.length + " 条，确认处理？")) return;
  for (const j of ids) {
    const w = n.words[j];
    if (action === "hold") {
      w.why = "暂缓 · " + (w.why || "待确认").replace(/^暂缓 · /, "");
      continue;
    }
    if (action === "reject") {
      w.r = "待确认";
      w.why = "人工拒绝建议";
      w.applied = [];
      w.locked = true;
    }
    w.reviewed = true;
  }
  return store(
    n,
    { approve: "确认", reject: "拒绝", hold: "暂缓" }[action] + k,
  );
}
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (err) {
    fail(err);
  } finally {
    busy = false;
  }
}
document.addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const [a, x] = b.dataset.act.split(":"),
    i = Number(x);
  run(() =>
    ({
      home,
      new: () => edit(-1),
      open: () => open(i),
      edit: () => edit(i),
      close: () => $("modal").close(),
      tab: () => {
        tab = i;
        render();
      },
      word: () => word(i),
      brand: () => brand(i),
      move: () => move(i),
      select: () => {
        shown.forEach((w) => selected.add(w.i));
        rows();
      },
      clear: () => {
        selected.clear();
        rows();
      },
      next: () => {
        page++;
        rows();
      },
      prev: () => {
        page--;
        rows();
      },
      tag: () => tag(),
      untag: () => b.parentNode.remove(),
      import: importer,
      view: () => {
        view = i;
        roots();
      },
      rule: () => rule(i),
      remove: () => changeRule(i, null),
      undo: () => changeRule(-1, null, true),
      approve: () => review(a, i),
      reject: () => review(a, i),
      hold: () => review(a, i),
    })[a](),
  );
});
load().catch(fail);
