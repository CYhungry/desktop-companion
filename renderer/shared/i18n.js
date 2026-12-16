// Language layer. The source text in this project is Simplified Chinese; other languages map that text to
// their own (see renderer/i18n/en.js). Translation happens where text is drawn (ui/font.js), in speech.js and
// in the tray, so the rest of the code just writes Chinese.
//
// A dictionary maps exact strings. Keys with {placeholders} also match strings built from a template:
// '收到 {n} 次' matches '收到 3 次', and each captured piece is translated too.
import EN from '../i18n/en.js';

const DICTS = { en: EN };
export const LANGS = [['zh', '简体中文'], ['en', 'English']];
const KEY = 'cookie.lang';
const CJK = /[⺀-⿿　-〿぀-ヿ㐀-䶿一-鿿豈-﫿︰-﹏＀-￯]/;

let stored = null;
try { stored = localStorage.getItem(KEY); } catch {}
const detect = () => (/^zh/i.test(globalThis.navigator?.language || '') ? 'zh' : 'en');
export let lang = stored === 'zh' || stored === 'en' ? stored : detect();
/** true once someone has picked a language (or a save says which one) */
export let langChosen = !!stored;

let dict = null, tpls = [], cache = new Map();
export const missing = new Set();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function build() {
  dict = DICTS[lang] || null;
  cache = new Map();
  tpls = !dict ? [] : Object.keys(dict).filter(k => /\{\w+\}/.test(k)).sort((a, b) => b.length - a.length).map(k => ({
    k, names: [...k.matchAll(/\{(\w+)\}/g)].map(m => m[1]),
    re: new RegExp('^' + esc(k).replace(/\\\{(\w+)\\\}/g, '([\\s\\S]+?)') + '$'),
  }));
}
build();

/** Remember a language and use it from now on. Returns true when it changed. */
export function setLang(l) {
  if (!DICTS[l] && l !== 'zh') return false;
  langChosen = true;
  try { localStorage.setItem(KEY, l); } catch {}
  if (l === lang) return false;
  lang = l; build();
  return true;
}

/** Translate one piece of text into the current language (unchanged when there's nothing to do). */
export function t(s) {
  if (!dict || typeof s !== 'string' || !CJK.test(s)) return s;
  let r = cache.get(s);
  if (r !== undefined) return r;
  r = lookup(s);
  if (r === undefined) {
    r = s;
    if (!missing.has(s)) { missing.add(s); if (missing.size < 50) console.warn('[i18n] no translation:', s); }
  }
  if (cache.size > 4000) cache.clear();
  cache.set(s, r);
  return r;
}
// exact match first; otherwise the first template whose pieces all translate (several templates can fit one string)
function lookup(s, depth = 0) {
  if (!CJK.test(s)) return s;
  if (dict[s] !== undefined) return dict[s];
  if (depth > 4) return undefined;
  for (const tp of tpls) {
    const m = tp.re.exec(s);
    if (!m) continue;
    let ok = true;
    const r = dict[tp.k].replace(/\{(\w+)\}/g, (all, n) => {
      const i = tp.names.indexOf(n); if (i < 0) return all;
      const v = lookup(m[i + 1], depth + 1); if (v === undefined) { ok = false; return m[i + 1]; } return v;
    });
    if (ok) return r;
  }
  return undefined;
}
globalThis.__i18n = { t, missing, get lang() { return lang; } };
