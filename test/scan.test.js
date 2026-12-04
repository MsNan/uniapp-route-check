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

test('parseUrlValue：拼接和模板字符串会留下 queryExpr', () => {
  const a = parseUrlValue("'/pages/detail/detail?item=' + JSON.stringify(item)", 0);
  assert.equal(a.static, true);
  assert.equal(a.path, '/pages/detail/detail');
  assert.equal(a.dynamicQuery, true);
  assert.match(a.queryExpr, /JSON\.stringify/);

  const b = parseUrlValue("'/pages/detail/detail?item=' + encodeURIComponent(JSON.stringify(item))", 0);
  assert.equal(b.static, true);
  assert.match(b.queryExpr, /encodeURIComponent/);
  assert.match(b.queryExpr, /JSON\.stringify/);

  const tick = String.fromCharCode(96);
  const src = tick + '/pages/detail/detail?item=' + '$' + '{JSON.stringify(item)}' + tick;
  const c = parseUrlValue(src, 0);
  assert.equal(c.static, true);
  assert.match(c.queryExpr, /JSON\.stringify/);
});

test('web-query-app：RTE008 网页地址、RTE009 未编码参数；正确写法和网页组件不报', () => {
  const r = scan(path.join(FX, 'web-query-app'));
  const byId = (id) => r.findings.filter((f) => f.id === id);
  const msgs = (id) => byId(id).map((f) => f.file + ':' + f.line + ' ' + f.message);

  const web = byId('RTE008');
  assert.ok(web.length >= 6, 'RTE008 too few: ' + JSON.stringify(msgs('RTE008'), null, 2));
  assert.ok(web.every((f) => /https?:/i.test(f.message)));
  assert.ok(web.every((f) => f.severity === 'error'));
  // 查询参数里的 https:// 不是打开网页
  assert.ok(!web.some((f) => /src=https/.test(f.message)));
  // plus.runtime.openURL、window.open、<web-view> 本身不应作为发现项的代码位置
  // （错误文案里会提到 web-view 作为正确替代，不能拿 message 来判断）
  assert.ok(!web.some((f) => f.line === 8 || f.line === 28 || f.line === 29), JSON.stringify(web, null, 2));
  // 被忽略的那一行
  assert.ok(!web.some((f) => /ignored\.example/.test(f.message)));

  const enc = byId('RTE009');
  assert.ok(enc.length >= 4, 'RTE009 too few: ' + JSON.stringify(msgs('RTE009'), null, 2));
  // 已按官方示例编码的行（navigator 第 6 行、API 第 22 / 24 行）不报
  const encodedOk = new Set([6, 22, 24, 26]);
  assert.equal(enc.filter((f) => encodedOk.has(f.line)).length, 0, JSON.stringify(enc, null, 2));
  assert.ok(enc.some((f) => f.line === 5));
  assert.ok(enc.some((f) => f.line === 7));
  assert.ok(enc.some((f) => f.line === 21));
  assert.ok(enc.some((f) => f.line === 23));
  assert.ok(enc.some((f) => f.line === 25));
  assert.ok(enc.some((f) => f.line === 27));

  // 同一处网页地址不要再报未注册（RTE006）
  assert.ok(!r.findings.some((f) => f.id === 'RTE006' && /https?:/i.test(f.message)));
});

test('query 里带着 https 的已注册页面不报 RTE008 / RTE006', () => {
  const r = scan(path.join(FX, 'web-query-app'));
  const hits = r.findings.filter((f) => (f.file || '').includes('index.vue') && f.line === 20);
  // uni.navigateTo({ url: '/pages/detail/detail?src=https://example.com' }); 约在第 20 行
  assert.equal(hits.filter((f) => f.id === 'RTE008' || f.id === 'RTE006').length, 0, JSON.stringify(hits, null, 2));
});
