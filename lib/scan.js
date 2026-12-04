'use strict';

const fs = require('fs');
const path = require('path');
const { stripJsComments, lineOf } = require('./jsonc');
const { loadPages, normalizePagePath } = require('./pages');
const { findApiCalls, findNavigatorTags, vueSections, isWebUrl, hasUnencodedQuery } = require('./extract');
const { RULES } = require('./rules');

const DEFAULT_IGNORE_DIRS = ['node_modules', 'unpackage', 'dist', '.git', '.hbuilderx', '.idea', '.vscode', 'coverage', 'uni_modules'];
const CODE_EXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx', '.vue', '.nvue', '.uvue']);
const MAX_SIZE = 1024 * 1024;
const IGNORE_MARK = 'route-check-ignore';
const SUFFIX_RE = /\.(vue|nvue|uvue)$/i;

function walk(root, opts = {}) {
  const ignore = new Set(DEFAULT_IGNORE_DIRS);
  if (opts.includeUniModules) ignore.delete('uni_modules');
  const files = [];
  (function rec(dir) {
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    ents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!ignore.has(e.name)) rec(p);
      } else if (e.isFile()) files.push(p);
    }
  })(root);
  return files;
}

function ignoredLines(raw) {
  const set = new Set();
  raw.split('\n').forEach((l, i) => {
    if (l.includes(IGNORE_MARK)) { set.add(i + 1); set.add(i + 2); }
  });
  return set;
}

function posixRel(from, to) {
  return path.relative(from, to).split(path.sep).join('/');
}

function resolvePath(rawPath, fromFile, configDir, pages) {
  let input = String(rawPath).trim();
  const hasVueSuffix = SUFFIX_RE.test(input);
  input = input.replace(SUFFIX_RE, '');
  const startsAbs = input.startsWith('/') || input.startsWith('\\');
  const norm = normalizePagePath(input);
  if (!norm) return { path: '', hasVueSuffix, resolved: false };
  if (startsAbs || pages.has(norm)) {
    return { path: norm, hasVueSuffix, resolved: true, how: startsAbs ? 'absolute' : 'known' };
  }
  const rel = posixRel(configDir, fromFile);
  if (rel.startsWith('../')) {
    return { path: norm, hasVueSuffix, resolved: pages.has(norm), how: 'outside' };
  }
  const fileDir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
  const joined = path.posix.normalize((fileDir ? fileDir + '/' : '') + input.replace(/^\.\//, ''));
  const resolved = normalizePagePath(joined);
  return { path: resolved, hasVueSuffix, resolved: true, how: 'relative' };
}

function methodOf(item) {
  if (item.kind === 'api') return item.api;
  const ot = item.openType && item.openType.static ? item.openType.value : null;
  if (!ot) return null;
  const map = { navigate: 'navigateTo', redirect: 'redirectTo', switchTab: 'switchTab', reLaunch: 'reLaunch', navigateBack: 'navigateBack', exit: 'exit' };
  return map[ot] || null;
}

function scanFileText(rel, abs, raw, pagesInfo, add, ignore) {
  const ext = path.extname(abs).toLowerCase();
  const isVue = ext === '.vue' || ext === '.nvue' || ext === '.uvue';
  const targets = [];
  if (isVue) {
    const sections = vueSections(raw);
    if (sections.length) {
      for (const sec of sections) {
        const stripped = stripJsComments(sec.text);
        if (sec.type === 'template') {
          for (const t of findNavigatorTags(stripped)) {
            t.line = lineOf(raw, sec.offset + t.index);
            targets.push(t);
          }
        } else {
          for (const c of findApiCalls(stripped)) {
            c.line = lineOf(raw, sec.offset + c.index);
            targets.push(c);
          }
        }
      }
    } else {
      const stripped = stripJsComments(raw);
      targets.push(...findApiCalls(stripped), ...findNavigatorTags(stripped));
    }
  } else {
    const stripped = stripJsComments(raw);
    targets.push(...findApiCalls(stripped));
  }

  for (const t of targets) {
    if (ignore.has(t.line)) continue;
    const method = methodOf(t);
    if (method === 'navigateBack' || method === 'exit') continue;
    if (!t.url || !t.url.static) continue;
    const where = t.kind === 'navigator' ? '<navigator>' : t.callee;

    if (isWebUrl(t.url.path) || isWebUrl(t.url.raw)) {
      const shownWeb = String(t.url.raw || t.url.path).trim();
      add('RTE008', 'error', rel, t.line, `${where} 的目标是网页地址「${shownWeb}」。官方规定路由 API 和 navigator 只能跳 pages.json 里注册的本地页面；打开网页请用 plus.runtime.openURL、window.open 或 web-view 组件。`);
      continue;
    }

    if (hasUnencodedQuery(t.url)) {
      add('RTE009', 'error', rel, t.line, `${where} 的查询参数含有未编码的特殊字符（空格，或未经 encodeURIComponent 的 JSON.stringify）。官方说明参数中出现空格等特殊字符时需要编码，否则可能传递失败。`);
    }

    const resolved = resolvePath(t.url.path, abs, pagesInfo.configDir, pagesInfo.pages);
    if (!resolved.path) continue;
    const shown = t.url.hasQuery ? `${resolved.path}?${t.url.query || '…'}` : resolved.path;
    const isTab = pagesInfo.tabBar.has(resolved.path);
    const registered = pagesInfo.pages.has(resolved.path);

    if (t.kind === 'navigator' && resolved.hasVueSuffix) {
      add('RTE007', 'error', rel, t.line, `${where} 的 url 写了「${t.url.path}」，官方要求不要加 .vue / .nvue 后缀。`);
    }

    if (method === 'navigateTo' && isTab) {
      add('RTE001', 'error', rel, t.line, `${where} 跳到了 tabBar 页面 ${shown}。官方规定 navigateTo / open-type="navigate" 只能打开非 tabBar 页面，请改用 switchTab（或 open-type="switchTab"）。`);
      continue;
    }
    if (method === 'redirectTo' && isTab) {
      add('RTE002', 'error', rel, t.line, `${where} 跳到了 tabBar 页面 ${shown}。官方规定 redirectTo / open-type="redirect" 只能打开非 tabBar 页面，请改用 switchTab。`);
      continue;
    }
    if (method === 'switchTab') {
      if (t.url.hasQuery) {
        add('RTE004', 'error', rel, t.line, `${where} 的路径「${shown}」带了参数。微信规定 switchTab 的路径后面不能带参数。`);
      }
      if (!isTab) {
        add('RTE003', 'error', rel, t.line, `${where} 的目标 ${shown} 不是 tabBar 页面。官方规定 switchTab 只能打开 pages.json / app.json 里 tabBar.list 注册的页面。`);
      }
      continue;
    }
    if (method === 'reLaunch' && isTab && t.url.hasQuery) {
      add('RTE005', 'error', rel, t.line, `${where} 打开 tabBar 页面 ${shown} 时带了参数。uni-app 规定 reLaunch 跳转 tabBar 页面时不能带参数。`);
      continue;
    }
    if ((method === 'navigateTo' || method === 'redirectTo' || method === 'reLaunch' || t.kind === 'navigator') && !registered) {
      if (t.kind === 'navigator' && resolved.hasVueSuffix) {
        // 后缀已经用 RTE007 说明了，避免同一处再报「未注册」
        continue;
      }
      add('RTE006', 'error', rel, t.line, `${where} 的目标 ${shown} 不在 ${pagesInfo.configRel} 的 pages / 分包里。官方要求路由 API 和 navigator 只能跳已注册的本地页面。`);
    }
  }
}

function scan(dir, opts = {}) {
  const root = path.resolve(dir);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    const err = new Error(`目录不存在或不是文件夹：${dir}`);
    throw err;
  }
  const pagesInfo = loadPages(root);
  if (!pagesInfo) {
    throw new Error('未找到 pages.json 或 app.json（也检查了 src/ 目录）。本工具需要页面注册表才能判断跳转目标。');
  }

  const disable = new Set(opts.disable || []);
  const findings = [];
  const add = (id, severity, file, line, message) => {
    if (disable.has(id) || !RULES[id]) return;
    findings.push({ id, rule: RULES[id].name, severity, file, line, message });
  };

  const files = walk(root, opts);
  let filesScanned = 0;
  for (const abs of files) {
    const ext = path.extname(abs).toLowerCase();
    if (!CODE_EXT.has(ext)) continue;
    if (ext === '.ts' && abs.endsWith('.d.ts')) continue;
    if (/\.min\.(js|mjs|cjs)$/.test(abs)) continue;
    let raw;
    try {
      const st = fs.statSync(abs);
      if (st.size > MAX_SIZE) continue;
      raw = fs.readFileSync(abs, 'utf8');
    } catch { continue; }
    filesScanned++;
    const rel = posixRel(root, abs);
    const ignore = ignoredLines(raw);
    scanFileText(rel, abs, raw, pagesInfo, add, ignore);
  }

  findings.sort((a, b) => {
    const f = (a.file || '').localeCompare(b.file || '');
    if (f) return f;
    const l = (a.line || 0) - (b.line || 0);
    if (l) return l;
    return a.id.localeCompare(b.id);
  });

  const summary = { error: 0, warn: 0, info: 0 };
  for (const f of findings) summary[f.severity]++;

  return {
    root,
    configRel: pagesInfo.configRel,
    kind: pagesInfo.kind,
    pageCount: pagesInfo.pages.size,
    tabCount: pagesInfo.tabBar.size,
    filesScanned,
    summary,
    findings,
  };
}

module.exports = { scan, resolvePath };
