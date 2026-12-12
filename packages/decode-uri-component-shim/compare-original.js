'use strict';
// Compares this shim with the original decode-uri-component 0.2.2 (owner message 2026-12-12-02 §2.1).
// Usage: node compare-original.js <path to the unpacked original package>  (e.g. from `npm pack decode-uri-component@0.2.2`)
// Fixed seed, so every run checks the same 200,000 inputs; plus the original readme's documented cases.
const path = require('node:path');
const original = require(path.resolve(process.argv[2] || '', 'index.js'));
const shim = require('./index.js');

let seed = 20261212;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const parts = ['%ff', '%FE', '%FF', '%C2', '%c3', '%A9', '%B5', '%E2', '%82', '%AC', '%F0', '%9F', '%8F', '%83', '%41',
  '%25', '%7B', '%7D', '%', '%%', 'a', 'Z', '5', ' ', '+', '%2', '%20', '%80', '%ED', '%A0', '%F5', '%E0', '%C0', '%st', '?', '&', '='];
const documented = ['%25', '%', 'st%C3%A5le', '%st%C3%A5le%', '%%7Bst%C3%A5le%7D%', '%7B%ab%%7C%de%%7D', '%FE%FF', '%C2', '%C2%B5'];

const differences = [];
const check = (s) => {
  const a = original(s);
  const b = shim(s);
  if (a !== b) differences.push({ input: s, original: a, shim: b });
};
documented.forEach(check);
for (let k = 0; k < 200000; k++) {
  let s = '';
  const n = 1 + Math.floor(rand() * 8);
  for (let j = 0; j < n; j++) s += parts[Math.floor(rand() * parts.length)];
  check(s);
}
console.log(`checked ${documented.length} documented cases + 200000 random inputs: ${differences.length} differences`);
for (const d of differences.slice(0, 20)) console.log(JSON.stringify(d));
process.exitCode = differences.length ? 1 : 0;
