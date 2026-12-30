export const normalize = (s) => s.trim().replace(/\s+/gu, " ").toLowerCase();
const stop =
  /^(?:a|the|an|for|of|in|on|at|with|without|and|or|but|to|is|are)$/i;
export function tokens(text) {
  const list = [];
  for (const m of text.matchAll(
    /\d+(?:[./]\d+)*(?:[-×]\d+(?:\/\d+)?)?[½°"″'′]?|½|[\p{L}]+(?:['’-][\p{L}\d]+)*|[^\s]/gu,
  )) {
    const raw = m[0],
      start = m.index;
    list.push({
      raw,
      start,
      end: start + raw.length,
      hidden:
        stop.test(raw) && !(raw === "in" && /\d/.test(list.at(-1)?.raw || "")),
    });
  }
  return list;
}
export function* phrases(text, min = 2, max = Infinity) {
  const a = tokens(text);
  for (let n = min; n <= Math.min(max, a.length); n++)
    for (let i = 0; i + n <= a.length; i++) {
      const start = a[i].start,
        end = a[i + n - 1].end;
      yield { start, end, raw: text.slice(start, end), length: n };
    }
}
const units = {
  mm: 1,
  cm: 10,
  m: 1000,
  in: 25.4,
  inch: 25.4,
  inches: 25.4,
  '"': 25.4,
  "″": 25.4,
  ft: 304.8,
  foot: 304.8,
  feet: 304.8,
  "'": 304.8,
  "′": 304.8,
};
export function dimension(raw) {
  const m = raw
    .trim()
    .match(
      /^(\d+(?:\.\d+)?|\d+\/\d+|½|\d+[- ]\d+\/\d+)\s*[- ]?\s*(inch(?:es)?|in|mm|cm|m|ft|foot|feet|["″'′])$/,
    );
  if (!m) return null;
  const a = m[1].replace("½", "1/2").split(/[- ]/),
    [n, d = 1] = a.pop().split("/").map(Number);
  if (!d) return null;
  const mm = ((Number(a[0] || 0) * d + n) * units[m[2]]) / d;
  return Number.isFinite(mm) ? { raw, mm: Number(mm.toPrecision(14)) } : null;
}
export function literalHits(text, raw) {
  if (!raw.trim()) return [];
  const pattern = raw
    .trim()
    .split(/\s+/)
    .map((x) => x.replace(/[.*+?^$()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const re = new RegExp(
    "(?<![\\p{L}\\p{N}])" + pattern + "(?![\\p{L}\\p{N}])",
    "giu",
  );
  return Array.from(text.matchAll(re), (m) => ({
    raw: m[0],
    start: m.index,
    end: m.index + m[0].length,
  }));
}
export function applyRules(text, rules) {
  return rules.flatMap((r) =>
    r.active && !r.inferred && r.raw
      ? literalHits(text, r.raw).map((h) => ({ ...r, ...h }))
      : [],
  );
}
export function preview(words, rule) {
  const locked = [],
    affected = [];
  for (const w of words) {
    const hits = literalHits(w.term, rule.raw);
    if (hits.length) (w.locked ? locked : affected).push({ word: w, hits });
  }
  return { locked, affected };
}
