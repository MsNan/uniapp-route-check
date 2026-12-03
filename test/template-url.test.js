'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { parseUrlValue } = require('../lib/extract');
const { scan } = require('../lib/scan');

test('模板字符串里 ? 后面的表达式也算带参数', () => {
  const tick = String.fromCharCode(96);
  const src = tick + '/pages/user/user?id=' + '$' + '{id}' + tick;
  const e = parseUrlValue(src, 0);
  assert.equal(e.static, true);
  assert.equal(e.path, '/pages/user/user');
  assert.equal(e.hasQuery, true);
});

test('bad-app 能扫到模板字符串 switchTab 带参', () => {
  const r = scan(path.join(__dirname, 'fixtures', 'bad-app'));
  const hit = r.findings.find((f) => f.id === 'RTE004' && f.line === 23);
  assert.ok(hit, JSON.stringify(r.findings.filter((f) => f.id === 'RTE004'), null, 2));
});
