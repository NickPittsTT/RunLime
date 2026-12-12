'use strict';
const test = require('node:test');
const assert = require('node:assert');
const decode = require('./index.js');

test('well-formed input decodes like decodeURIComponent, with + as a space', () => {
  assert.strictEqual(decode('caf%C3%A9+5K'), 'café 5K');
  assert.strictEqual(decode('%E2%82%AC'), '€');
  assert.strictEqual(decode('plain'), 'plain');
});

test('malformed input: valid parts decoded, broken parts kept (same results as 0.2.2 for its documented cases)', () => {
  assert.strictEqual(decode('%'), '%');
  assert.strictEqual(decode('%41%'), 'A%');
  assert.strictEqual(decode('test%20%2'), 'test %2');
  assert.strictEqual(decode('%ab%20%E2%82%AC'), '%ab €');
  assert.strictEqual(decode('%C2'), '�');
  assert.strictEqual(decode('%FE%FF'), '��');
  assert.strictEqual(decode('%E0%A4%A'), '%E0%A4%A');
});

test('type check like the original', () => {
  assert.throws(() => decode(5), TypeError);
});

test('a huge crafted input finishes quickly (GHSA-qr28-fpjm-wq7f)', () => {
  const input = '%ff'.repeat(50000) + '%E2%82%AC';
  const t0 = Date.now();
  const out = decode(input);
  assert.ok(out.endsWith('€'));
  assert.ok(Date.now() - t0 < 1000, `took ${Date.now() - t0} ms`);
});
