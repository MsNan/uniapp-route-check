'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

test('SKILL.md 含 name / description frontmatter，并说明如何运行', () => {
  const text = fs.readFileSync(path.join(__dirname, '..', 'skills', 'uniapp-route-check', 'SKILL.md'), 'utf8');
  assert.match(text, /^---\r?\n/);
  assert.match(text, /name:\s*uniapp-route-check/);
  assert.match(text, /description:/);
  assert.match(text, /npx -y github:MsNan\/uniapp-route-check/);
  assert.match(text, /RTE001/);
});
