#!/usr/bin/env node
// Copies the owner-approved in-app graphics (message 2026-12-13-04) from ONE design commit into the app's asset slots.
// It never merges the design branch and never takes anything outside the approved groups (no logo/, masters/,
// evidence/, mockups/, style-options/, concepts/, old assets/).
//
//   node scripts/import-approved-graphics.mjs <commit> [--only <svg path>,<svg path>...]
//
// For every PNG it copies it checks (1) the PNG's SHA-256 at that commit against png/manifest.csv, (2) the source SVG's
// git blob at that commit against the manifest, and (3) the SVG against png/source-verification.csv. Any mismatch
// stops the import before anything is written. React Native picks the density from the file name, so @1x is saved
// as <name>.png and @2x/@3x as <name>@2x.png / <name>@3x.png. A hash list is written to
// apps/mobile/assets/graphics/HASHES.csv for the report.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const GROUPS = new Set(['badges', 'medals', 'icons', 'empty', 'avatar', 'header']);
const MODES = new Set(['light', 'dark']);
const BASE = 'docs/design/phase-6-assets';
const OUT = 'apps/mobile/assets/graphics';

const [commit, flag, onlyArg] = process.argv.slice(2);
if (!commit || !/^[0-9a-f]{40}$/.test(commit)) throw new Error('usage: import-approved-graphics.mjs <full 40-character commit> [--only a.svg,b.svg]');
const only = flag === '--only' ? new Set((onlyArg ?? '').split(',').filter(Boolean)) : null;

const show = (path) => execFileSync('git', ['show', `${commit}:${path}`], { maxBuffer: 64 * 1024 * 1024 });
const blobOf = (path) => execFileSync('git', ['rev-parse', `${commit}:${path}`]).toString().trim();
const csv = (path) => {
  const [head, ...rows] = show(path).toString().replace(/\r/g, '').trim().split('\n');
  const cols = head.split(',');
  return rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [cols[i], v])));
};

const manifest = csv(`${BASE}/png/manifest.csv`);
const verified = new Map(csv(`${BASE}/png/source-verification.csv`).map((r) => [r.source_svg, r]));
const rows = manifest.filter((r) => {
  const [mode, group] = r.source_svg.split('/');
  return r.kind === 'density' && MODES.has(mode) && GROUPS.has(group) && (!only || only.has(r.source_svg));
});
if (rows.length === 0) throw new Error('nothing to import');

const problems = [];
const files = [];
for (const r of rows) {
  const svgPath = `${BASE}/${r.source_svg}`;
  const blob = blobOf(svgPath);
  if (blob !== r.source_git_blob_sha1) problems.push(`${r.source_svg}: SVG blob ${blob} ≠ manifest ${r.source_git_blob_sha1}`);
  const v = verified.get(r.source_svg);
  if (!v || v.match !== 'TRUE' || v.github_blob_sha1 !== blob) problems.push(`${r.source_svg}: not verified in source-verification.csv`);
  const png = show(`${BASE}/png/${r.png_path_relative_to_png}`);
  const sha = createHash('sha256').update(png).digest('hex');
  if (sha !== r.sha256) problems.push(`${r.png_path_relative_to_png}: sha256 ${sha} ≠ manifest ${r.sha256}`);
  if (png.length !== Number(r.bytes)) problems.push(`${r.png_path_relative_to_png}: ${png.length} bytes ≠ manifest ${r.bytes}`);
  const name = r.png_path_relative_to_png.replace(/@1x\.png$/, '.png');
  files.push({ out: join(OUT, name), png, sha, svg: r.source_svg, blob, density: r.density, w: r.width_px, h: r.height_px });
}
if (problems.length) {
  console.error(`Import stopped, nothing written (${problems.length} problem(s)):\n${problems.slice(0, 20).join('\n')}`);
  process.exit(1);
}
for (const f of files) {
  mkdirSync(dirname(f.out), { recursive: true });
  writeFileSync(f.out, f.png);
}
const hashes = ['app_file,source_svg,svg_git_blob,density,width_px,height_px,sha256', ...files.map((f) => [f.out.replace(`${OUT}/`, ''), f.svg, f.blob, f.density, f.w, f.h, f.sha].join(','))];
if (!only) writeFileSync(join(OUT, 'HASHES.csv'), `# design commit ${commit}\n${hashes.join('\n')}\n`);
console.log(`Imported ${files.length} PNG(s) from ${commit.slice(0, 7)}; every hash matched the manifest.${only ? ' (partial swap: update HASHES.csv for these files)' : ''}`);
