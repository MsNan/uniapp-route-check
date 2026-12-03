'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { scan } = require('../lib/scan');
const { parseUrlValue, findApiCalls, splitPathQuery } = require('../lib/extract');
const { parseJsonc, stripJsComments } = require('../lib/jsonc');
const { normalizePagePath } = require('../lib/pages');

const FX = path.join(__dirname, 'fixtures');

function ids(result) {
  return result.findings.map((f) => f.id).sort();
}

function idsAt(result, fileSub) {
  return result.findings.filter((f) => (f.file || '').includes(fileSub));
}

test('parseJsonc：注释和尾逗号', () => {
  const o = parseJsonc('{ // x\n "a": 1, /* y */ "b": [2, 3,], }');
  assert.deepEqual(o, { a: 1, b: [2, 3] });
});

test('stripJsComments：字符串里的 // 不动，行号保留', () => {
  const src = 'uni.navigateTo({ url: "http://x" }) // hi\ncode';
  const out = stripJsComments(src);
  assert.match(out, /http:\/\/x/);
  assert.equal(out.split('\n').length, src.split('\n').length);
  assert.match(stripJsComments('// uni.navigateTo({ url: "/pages/index/index" })'), /^\s+$/m);
});

test('normalizePagePath 与 splitPathQuery', () => {
  assert.equal(normalizePagePath('/pages/index/index?id=1'), 'pages/index/index');
  assert.equal(normalizePagePath('pages/index/index/'), 'pages/index/index');
  assert.deepEqual(splitPathQuery('/pages/user/user?id=1'), { path: '/pages/user/user', query: 'id=1', hasQuery: true });
  assert.equal(splitPathQuery('/pages/x#hash').hasQuery, false);
});

test('parseUrlValue：字面量、查询拼接、动态路径跳过', () => {
  const a = parseUrlValue("' /pages/detail/detail?id=1 '", 0);
  assert.equal(a.static, true);
  assert.equal(a.path.trim ? a.path : a.path, '/pages/detail/detail');
  assert.equal(a.hasQuery, true);

  const b = parseUrlValue("'/pages/user/user?id=' + id", 0);
  assert.equal(b.static, true);
  assert.equal(b.path, '/pages/user/user');
  assert.equal(b.hasQuery, true);

  const c = parseUrlValue("'/pages/' + name + '/index'", 0);
  assert.equal(c.static, false);

  const d = parseUrlValue('p', 0);
  assert.equal(d.static, false);
});

test('findApiCalls 能识别 uni. 与 wx.，跳过注释', () => {
  const src = stripJsComments([
    "uni.navigateTo({ url: '/pages/a/a' });",
    "wx.switchTab({ url: '/pages/t/t' });",
    "// uni.redirectTo({ url: '/pages/no/no' });",
  ].join('\n'));
  const calls = findApiCalls(src);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].api, 'navigateTo');
  assert.equal(calls[0].url.path, '/pages/a/a');
  assert.equal(calls[1].api, 'switchTab');
});

test('clean-app：合法跳转、相对路径、分包、动态和注释都不报', () => {
  const r = scan(path.join(FX, 'clean-app'));
  assert.equal(r.summary.error, 0, JSON.stringify(r.findings, null, 2));
  assert.equal(r.kind, 'uni-app');
  assert.ok(r.pageCount >= 5);
  assert.equal(r.tabCount, 2);
});

test('bad-app：七条规则都能命中', () => {
  const r = scan(path.join(FX, 'bad-app'));
  const set = new Set(ids(r));
  for (const id of ['RTE001', 'RTE002', 'RTE003', 'RTE004', 'RTE005', 'RTE006', 'RTE007']) {
    assert.ok(set.has(id), 'missing ' + id + ' in ' + JSON.stringify(r.findings, null, 2));
  }
  assert.ok(r.summary.error >= 7);
});

test('native-mp：读 app.json；合法跳转不报；--disable 生效', () => {
  const r = scan(path.join(FX, 'native-mp'));
  assert.equal(r.kind, 'miniprogram');
  assert.equal(r.configRel, 'app.json');
  assert.equal(r.summary.error, 0, JSON.stringify(r.findings, null, 2));
});

test('src-layout：使用 src/pages.json，相对路径按配置目录解析', () => {
  const r = scan(path.join(FX, 'src-layout'));
  assert.equal(r.configRel, 'src/pages.json');
  assert.equal(r.summary.error, 0, JSON.stringify(r.findings, null, 2));
});

test('缺少 pages.json / app.json 时抛出明确错误', () => {
  assert.throws(() => scan(path.join(FX, 'no-pages')), /未找到 pages\.json 或 app\.json/);
  assert.throws(() => scan(path.join(FX, 'missing-dir')), /目录不存在/);
});

test('--disable 能关掉指定规则', () => {
  const all = scan(path.join(FX, 'bad-app'));
  const off = scan(path.join(FX, 'bad-app'), { disable: ['RTE007'] });
  assert.ok(all.findings.some((f) => f.id === 'RTE007'));
  assert.ok(off.findings.every((f) => f.id !== 'RTE007'));
  assert.ok(off.summary.error < all.summary.error);
});
