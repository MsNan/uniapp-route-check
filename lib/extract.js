'use strict';

const { lineOf } = require('./jsonc');

const API_RE = /\b((?:uni|wx)\.(navigateTo|redirectTo|reLaunch|switchTab))\s*\(/g;
const SUFFIX_RE = /\.(vue|nvue|uvue)$/i;

function skipSpace(text, i) {
  while (i < text.length && /[ \t\r\n]/.test(text[i])) i++;
  return i;
}

function decodeStringLiteral(raw, quote) {
  if (quote === '`') {
    let s = '';
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '\\' && i + 1 < raw.length) { s += raw[i + 1]; i++; }
      else s += raw[i];
    }
    return s;
  }
  try {
    return JSON.parse('"' + raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"');
  } catch {
    let s = '';
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] === '\\' && i + 1 < raw.length) { s += raw[i + 1]; i++; }
      else s += raw[i];
    }
    return s;
  }
}

function splitPathQuery(url) {
  const trimmed = String(url).trim();
  const hash = trimmed.indexOf('#');
  const noHash = hash === -1 ? trimmed : trimmed.slice(0, hash);
  const q = noHash.indexOf('?');
  if (q === -1) return { path: noHash.trim(), query: '', hasQuery: false };
  return { path: noHash.slice(0, q).trim(), query: noHash.slice(q + 1), hasQuery: true };
}

function isWebUrl(s) {
  return /^https?:\/\//i.test(String(s || '').trim());
}

function readQuoted(text, i) {
  const quote = text[i];
  if (quote !== "'" && quote !== '"' && quote !== '`') return null;
  let j = i + 1;
  let raw = '';
  let hasExpr = false;
  while (j < text.length) {
    const c = text[j];
    if (c === '\\') {
      raw += c;
      if (j + 1 < text.length) { raw += text[j + 1]; j += 2; continue; }
      j++;
      break;
    }
    if (quote === '`' && c === '$' && text[j + 1] === '{') {
      hasExpr = true;
      raw += c;
      j++;
      continue;
    }
    if (c === quote) {
      return { end: j + 1, quote, raw, value: decodeStringLiteral(raw, quote), hasExpr };
    }
    raw += c;
    j++;
  }
  return null;
}

function findMatchingParen(text, openIdx) {
  let depth = 0;
  let i = openIdx;
  while (i < text.length) {
    const c = text[i];
    if (c === "'" || c === '"' || c === '`') {
      const lit = readQuoted(text, i);
      if (!lit) return -1;
      i = lit.end;
      continue;
    }
    if (c === '(') { depth++; i++; continue; }
    if (c === ')') {
      depth--;
      if (depth === 0) return i;
      i++;
      continue;
    }
    i++;
  }
  return -1;
}

function wrappedByFn(expr, idx, fn) {
  const re = new RegExp('\\b' + fn + '\\s*\\(', 'g');
  let m;
  while ((m = re.exec(expr))) {
    const open = m.index + m[0].length - 1;
    if (open >= idx) continue;
    const close = findMatchingParen(expr, open);
    if (close !== -1 && idx < close) return true;
  }
  return false;
}

function hasUnencodedJsonStringify(expr) {
  if (!expr) return false;
  const re = /\bJSON\.stringify\s*\(/g;
  let m;
  while ((m = re.exec(expr))) {
    if (!wrappedByFn(expr, m.index, 'encodeURIComponent')) return true;
  }
  return false;
}

function hasUnencodedQuery(url) {
  if (!url) return false;
  if (url.query && /[ \t\r\n]/.test(url.query)) return true;
  return hasUnencodedJsonStringify(url.queryExpr);
}

function takeExpr(text, i) {
  let j = i;
  let depth = 0;
  while (j < text.length) {
    const c = text[j];
    if (c === "'" || c === '"' || c === '`') {
      const lit = readQuoted(text, j);
      if (!lit) break;
      j = lit.end;
      continue;
    }
    if (c === '(' || c === '[' || c === '{') { depth++; j++; continue; }
    if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break;
      depth--;
      j++;
      continue;
    }
    if ((c === ',' || c === ';') && depth === 0) break;
    j++;
  }
  return { expr: text.slice(i, j).trim(), end: j };
}

function extractInterpolations(raw) {
  const out = [];
  let i = 0;
  while (i < raw.length) {
    const start = raw.indexOf('${', i);
    if (start === -1) break;
    let j = start + 2;
    let brace = 1;
    while (j < raw.length && brace > 0) {
      const ch = raw[j];
      if (ch === "'" || ch === '"' || ch === '`') {
        const lit = readQuoted(raw, j);
        if (!lit) { j++; continue; }
        j = lit.end;
        continue;
      }
      if (ch === '{') { brace++; j++; continue; }
      if (ch === '}') {
        brace--;
        if (brace === 0) break;
        j++;
        continue;
      }
      j++;
    }
    out.push(raw.slice(start + 2, j).trim());
    i = j + 1;
  }
  return out;
}

function parseUrlValue(text, start) {
  let i = skipSpace(text, start);
  const chunks = [];
  let first = true;
  let queryExprParts = [];
  while (i < text.length) {
    i = skipSpace(text, i);
    const lit = readQuoted(text, i);
    if (lit) {
      chunks.push({ type: 'lit', ...lit });
      i = lit.end;
    } else if (first) {
      return { static: false, index: start };
    } else {
      break;
    }
    first = false;
    i = skipSpace(text, i);
    if (text[i] === '+') {
      i++;
      i = skipSpace(text, i);
      const nextLit = readQuoted(text, i);
      if (nextLit) continue;
      const soFar = chunks.map((c) => c.value).join('');
      if (soFar.includes('?') || soFar.includes('#')) {
        const sp = splitPathQuery(soFar);
        if (sp.path) {
          const taken = takeExpr(text, i);
          if (taken.expr) queryExprParts.push(taken.expr);
          return {
            static: true,
            ...sp,
            raw: soFar,
            dynamicQuery: true,
            queryExpr: queryExprParts.join('\n'),
            end: taken.end,
          };
        }
      }
      return { static: false, index: start };
    }
    break;
  }
  if (!chunks.length) return { static: false, index: start };

  let pathOk = true;
  let assembled = '';
  let dynamicQuery = false;
  const exprToken = '${';
  for (const c of chunks) {
    if (!c.hasExpr) {
      assembled += c.value;
      continue;
    }
    const q = c.raw.indexOf('?');
    const h = c.raw.indexOf('#');
    const cuts = [q, h].filter((x) => x >= 0);
    const firstCut = cuts.length ? Math.min.apply(null, cuts) : -1;
    const exprInRaw = c.raw.indexOf(exprToken);
    if (exprInRaw === -1) {
      assembled += c.value;
      continue;
    }
    if (firstCut === -1 || exprInRaw < firstCut) {
      pathOk = false;
      break;
    }
    assembled += decodeStringLiteral(c.raw.slice(0, firstCut), c.quote);
    dynamicQuery = true;
    queryExprParts.push(...extractInterpolations(c.raw.slice(firstCut)));
  }
  if (!pathOk) return { static: false, index: start };
  const sp = splitPathQuery(assembled);
  if (!sp.path) return { static: false, index: start };
  if (dynamicQuery) sp.hasQuery = true;
  return {
    static: true,
    ...sp,
    raw: assembled,
    dynamicQuery,
    queryExpr: queryExprParts.join('\n'),
    end: i,
  };
}

function parseObjectUrl(text, openParen) {
  let i = skipSpace(text, openParen + 1);
  if (text[i] !== '{') return { static: false, index: openParen };
  i++;
  let depth = 1;
  while (i < text.length && depth > 0) {
    const c = text[i];
    if (c === "'" || c === '"' || c === '`') {
      const lit = readQuoted(text, i);
      if (!lit) break;
      i = lit.end;
      continue;
    }
    if (c === '{') { depth++; i++; continue; }
    if (c === '}') { depth--; i++; continue; }
    if (depth === 1) {
      const key = text.slice(i).match(/^url\s*:/);
      if (key) {
        const before = i === 0 ? '' : text[i - 1];
        if (!before || /[^A-Za-z0-9_$]/.test(before)) {
          return parseUrlValue(text, i + key[0].length);
        }
      }
    }
    i++;
  }
  return { static: false, index: openParen };
}

function findApiCalls(text) {
  const calls = [];
  API_RE.lastIndex = 0;
  let m;
  while ((m = API_RE.exec(text))) {
    const url = parseObjectUrl(text, m.index + m[0].length - 1);
    calls.push({
      kind: 'api',
      api: m[2],
      callee: m[1],
      index: m.index,
      line: lineOf(text, m.index),
      url,
    });
  }
  return calls;
}

function parseTagAttrs(tag) {
  const attrs = {};
  const re = /(?:v-bind:|:)([A-Za-z0-9_-]+)\s*=\s*(["'])([\s\S]*?)\2|([A-Za-z0-9_-]+)\s*=\s*(["'])([\s\S]*?)\5/g;
  let m;
  while ((m = re.exec(tag))) {
    if (m[1]) attrs[m[1]] = { bound: true, raw: m[3] };
    else attrs[m[4]] = { bound: false, raw: m[6] };
  }
  return attrs;
}

function urlFromAttr(attr) {
  if (!attr) return { static: false };
  if (!attr.bound) {
    const sp = splitPathQuery(attr.raw);
    if (!sp.path) return { static: false };
    return { static: true, ...sp, raw: attr.raw };
  }
  return parseUrlValue(attr.raw, 0);
}

function openTypeFromAttr(attr) {
  if (!attr) return { static: true, value: 'navigate' };
  if (!attr.bound) return { static: true, value: attr.raw.trim() };
  const v = parseUrlValue(attr.raw, 0);
  if (!v.static) return { static: false };
  return { static: true, value: v.path };
}

function findNavigatorTags(text) {
  const tags = [];
  const re = /<navigator\b/gi;
  let m;
  while ((m = re.exec(text))) {
    const start = m.index;
    let i = start + m[0].length;
    let end = -1;
    while (i < text.length) {
      const c = text[i];
      if (c === "'" || c === '"' || c === '`') {
        const lit = readQuoted(text, i);
        if (!lit) break;
        i = lit.end;
        continue;
      }
      if (c === '>') { end = i + 1; break; }
      i++;
    }
    if (end === -1) continue;
    const raw = text.slice(start, end);
    const attrs = parseTagAttrs(raw);
    const url = urlFromAttr(attrs.url);
    const openType = openTypeFromAttr(attrs['open-type'] || attrs.openType);
    const suffix = url.static && SUFFIX_RE.test(url.path);
    tags.push({
      kind: 'navigator',
      index: start,
      line: lineOf(text, start),
      url,
      openType,
      hasVueSuffix: !!suffix,
      raw,
    });
  }
  return tags;
}

function vueSections(source) {
  const sections = [];
  const re = /<(template|script)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(source))) {
    sections.push({
      type: m[1].toLowerCase(),
      text: m[2],
      offset: m.index + m[0].indexOf(m[2]),
    });
  }
  return sections;
}

module.exports = {
  splitPathQuery,
  parseUrlValue,
  findApiCalls,
  findNavigatorTags,
  vueSections,
  decodeStringLiteral,
  isWebUrl,
  hasUnencodedQuery,
  hasUnencodedJsonStringify,
};
