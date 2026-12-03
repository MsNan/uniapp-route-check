'use strict';

const fs = require('fs');
const path = require('path');
const { parseJsonc } = require('./jsonc');

const CANDIDATES = [
  ['pages.json', 'uni-app'],
  [path.join('src', 'pages.json'), 'uni-app'],
  ['app.json', 'miniprogram'],
  [path.join('src', 'app.json'), 'miniprogram'],
];

function normalizePagePath(p) {
  if (p == null) return '';
  let s = String(p).trim().replace(/\\/g, '/');
  s = s.replace(/\?.*$/, '').replace(/#.*$/, '');
  s = s.replace(/\.(vue|nvue|uvue|js|ts)$/i, '');
  s = s.replace(/\/+/g, '/');
  if (s.startsWith('/')) s = s.slice(1);
  if (s.endsWith('/')) s = s.slice(0, -1);
  return s;
}

function pageEntryPath(item) {
  if (typeof item === 'string') return item;
  if (item && typeof item === 'object' && item.path) return item.path;
  return '';
}

function findConfig(projectDir) {
  for (const [rel, kind] of CANDIDATES) {
    const abs = path.join(projectDir, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      return { abs, rel: rel.split(path.sep).join('/'), kind };
    }
  }
  return null;
}

function loadPages(projectDir) {
  const found = findConfig(projectDir);
  if (!found) return null;
  let raw;
  try {
    raw = fs.readFileSync(found.abs, 'utf8');
  } catch (e) {
    throw new Error(`无法读取 ${found.rel}：${e.message}`);
  }
  let data;
  try {
    data = parseJsonc(raw);
  } catch (e) {
    throw new Error(`无法解析 ${found.rel}（支持注释和尾逗号）：${e.message}`);
  }
  if (!data || typeof data !== 'object') {
    throw new Error(`${found.rel} 不是对象`);
  }

  const pages = new Set();
  const list = Array.isArray(data.pages) ? data.pages : [];
  for (const item of list) {
    const p = normalizePagePath(pageEntryPath(item));
    if (p) pages.add(p);
  }

  const packs = []
    .concat(Array.isArray(data.subPackages) ? data.subPackages : [])
    .concat(Array.isArray(data.subpackages) ? data.subpackages : []);
  for (const pack of packs) {
    if (!pack || typeof pack !== 'object') continue;
    const root = normalizePagePath(pack.root || '');
    const packPages = Array.isArray(pack.pages) ? pack.pages : [];
    for (const item of packPages) {
      const rel = normalizePagePath(pageEntryPath(item));
      if (!rel) continue;
      pages.add(root ? `${root}/${rel}` : rel);
    }
  }

  const tabBar = new Set();
  const tabList = data.tabBar && Array.isArray(data.tabBar.list) ? data.tabBar.list : [];
  for (const item of tabList) {
    if (!item || typeof item !== 'object') continue;
    const p = normalizePagePath(item.pagePath);
    if (p) tabBar.add(p);
  }

  return {
    configFile: found.abs,
    configRel: found.rel,
    configDir: path.dirname(found.abs),
    kind: found.kind,
    pages,
    tabBar,
  };
}

module.exports = { normalizePagePath, findConfig, loadPages };
