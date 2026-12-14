#!/usr/bin/env python3
"""Build the RunLime lawyer pack (owner message 2026-12-14-01).

Consolidated Markdown lives in source/ (D01-D04, the read-me and the feature summary are written by hand; D05-D12 are
copied here from the current docs/legal files). The script fills {{tokens}} with placeholders or today's setting values,
writes Word files with pandoc, one combined PDF with LibreOffice + pdfunite, and a ZIP of the folder.

Run from the repository root:  python3 docs/legal/lawyer-pack-2026-12/build_pack.py
Needs: pandoc, libreoffice (soffice), pdfunite. Nothing is published; this only writes files in this folder.
"""
import pathlib
import re
import shutil
import subprocess
import tempfile
import zipfile

PACK = pathlib.Path(__file__).resolve().parent
LEGAL = PACK.parent
SRC = PACK / 'source'
WORD = PACK / 'word'
VERSION_DATE = '14 December 2026'
STAMP = '2026-12-14'
BANNER = f'**DRAFT FOR LEGAL REVIEW** · Version date {VERSION_DATE} · Not published · Not legal advice'

# Copied from the current source files (front matter and Markdown links removed by this script).
COPIED = {
    'D05-child-safety-policy.md': ('child-safety-policy.md', 'Child Safety Policy'),
    'D06-health-disclaimer.md': ('health-disclaimer.md', 'Health Disclaimer'),
    'D07-pilot-notice.md': ('drafts/phase-6/pilot-notice.md', 'Pilot Notice'),
    'D08-photo-upload-statement.md': ('drafts/phase-6/upload-disclaimer.md', 'Photo Upload Statement'),
    'D09-community-times-notice.md': ('community-times-notice.md', 'Community Times notice'),
    'D10-refund-policy.md': ('refund-policy.md', 'Refund Policy'),
    'D11-account-deletion.md': ('account-deletion.md', 'Account Deletion'),
    'D12-support.md': ('support.md', 'Support'),
}

# Placeholders for values that are set when a page is published. "*" marks a setting the operator can change.
TOKENS = {
    'operator_name': '[operator name]',
    'support_email': '[support email]',
    'child_safety_contact_email': '[child-safety contact email]',
    'website': '[website address]',
    'hosting_region': 'the United States (Amazon Web Services, us-east-1)',
    'minors_notice': 'All children and young people under 18 must be accompanied by a parent or guardian at every event. '
                     'Children do not hold RunLime accounts; adults add them to their group.',
    'community_disclaimer': 'Community times are self-recorded by participants and are not verified. They may differ from '
                            'official results. For official times and placings, contact the event organiser.',
    'refund_processing_days': '10\\*',
    'cancel_refund_after_live_percent': '100\\*',
    'photos_retention_months': '12\\*',
    'chat_delete_for_everyone_minutes': '15\\*',
    'chat_report_retention_months': '12\\*',
    'chat_new_account_days': '7\\*',
}

FRONT = re.compile(r'^---\n(.*?)\n---\n?', re.S)


def strip_front(text: str) -> tuple[dict, str]:
    m = FRONT.match(text)
    meta: dict = {}
    if not m:
        return meta, text
    for line in m.group(1).splitlines():
        if ':' in line:
            k, v = line.split(':', 1)
            meta[k.strip()] = v.strip()
    return meta, text[m.end():]


def notes_to_reviewer_block(body: str) -> str:
    """Turn the source files' italic '_Draft note(s) ..._' lines into one 'Notes for the reviewer' block."""
    notes = []
    kept = []
    for line in body.splitlines():
        s = line.strip()
        if s.startswith('_') and s.endswith('_') and ('Draft note' in s or 'attorney' in s or 'must be confirmed' in s):
            notes.append(s.strip('_'))
        else:
            kept.append(line)
    out = '\n'.join(kept).rstrip() + '\n'
    if notes:
        out += '\n> **Notes for the reviewer**\n' + ''.join(f'> {i}. {n}\n' for i, n in enumerate(notes, 1))
    return out


def copy_sources() -> None:
    for target, (rel, title) in COPIED.items():
        meta, body = strip_front((LEGAL / rel).read_text())
        src_version = meta.get('version', '')
        if rel.endswith('pilot-notice.md'):
            # The approved notice is the quoted block; the lines around it are internal notes.
            quoted = '\n'.join(l for l in body.splitlines() if l.startswith('>'))
            body = (f'# RunLime Pilot Notice\n\nShown once to pilot runners before they finish signing up. They must tick the box; '
                    f'the app records the consent with this text\'s version (`pilot-2026-12-12-v1`, approved by the owner on '
                    f'12 December 2026).\n\n{quoted}\n')
            src_version = 'pilot-2026-12-12-v1'
        elif rel.endswith('upload-disclaimer.md'):
            body = body.replace('# Photo upload disclaimer (draft for legal review)', '# RunLime Photo Upload Statement')
        body = notes_to_reviewer_block(body)
        header = f'---\ntitle: {title}\nversion: pack-{STAMP}\nsources: {rel} ({src_version})\n---\n'
        (SRC / target).write_text(header + body)


def weight_tables(body: str) -> str:
    """Give pipe tables relative column widths (pandoc reads them from the separator row's dash counts), so Word and
    PDF columns fit their content instead of wrapping words mid-way."""
    lines = body.splitlines()
    sep = re.compile(r'^\|(\s*:?-{3,}:?\s*\|)+\s*$')
    i = 0
    while i < len(lines):
        if i > 0 and sep.match(lines[i]) and lines[i - 1].startswith('|'):
            j = i + 1
            while j < len(lines) and lines[j].startswith('|'):
                j += 1
            rows = [[c.strip() for c in l.strip().strip('|').split('|')] for l in [lines[i - 1]] + lines[i + 1:j]]
            n = len(rows[0])
            avg = [sum(len(r[k]) if k < len(r) else 0 for r in rows) / len(rows) for k in range(n)]
            longest_word = [max((len(w) for r in rows if k < len(r) for w in r[k].split()), default=4) for k in range(n)]
            weight = [max(a, w * 2.2, 10) for a, w in zip(avg, longest_word)]
            total = sum(weight)
            # 200 dashes in all: well over pandoc's 72-column default, so relative widths apply.
            lines[i] = '|' + '|'.join('-' * max(3, round(200 * w / total)) for w in weight) + '|'
            i = j
        else:
            i += 1
    return '\n'.join(lines)


def render(md: str) -> str:
    _, body = strip_front(md)
    body = re.sub(r'\[([^\]]+)\]\((?:/|\.\./|[a-z-]+\.md)[^)]*\)', r'\1', body)  # internal links -> plain text

    def tok(m: re.Match) -> str:
        name = m.group(1)
        if name not in TOKENS:
            raise SystemExit(f'Unknown token {{{{{name}}}}}: add it to TOKENS')
        return TOKENS[name]

    body = re.sub(r'\{\{\s*([a-z_]+)\s*\}\}', tok, body)
    body = weight_tables(body)
    lines = body.lstrip().splitlines()
    # Banner right under the first heading.
    if lines and lines[0].startswith('# '):
        lines = [lines[0], '', BANNER, ''] + lines[1:]
    else:
        lines = [BANNER, ''] + lines
    return '\n'.join(lines).rstrip() + '\n'


def main() -> None:
    for tool in ('pandoc', 'soffice', 'pdfunite'):
        if not shutil.which(tool):
            raise SystemExit(f'{tool} is required')
    copy_sources()
    files = sorted(SRC.glob('*.md'))
    if WORD.exists():
        shutil.rmtree(WORD)
    WORD.mkdir()
    with tempfile.TemporaryDirectory() as tmp:
        tmpd = pathlib.Path(tmp)
        for f in files:
            rendered = tmpd / f.name
            rendered.write_text(render(f.read_text()))
            subprocess.run(['pandoc', str(rendered), '-f', 'markdown-smart', '-o', str(WORD / (f.stem + '.docx'))], check=True)
        # 00-READ-ME-FIRST also as Markdown at the top of the pack, so it's the first thing anyone sees.
        (PACK / '00-READ-ME-FIRST.md').write_text(render((SRC / '00-READ-ME-FIRST.md').read_text()))
        shutil.copy(WORD / '00-READ-ME-FIRST.docx', PACK / '00-READ-ME-FIRST.docx')
        pdfdir = tmpd / 'pdf'
        pdfdir.mkdir()
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', str(pdfdir),
                        *[str(WORD / (f.stem + '.docx')) for f in files]], check=True, capture_output=True)
        pdfs = [str(pdfdir / (f.stem + '.pdf')) for f in files]
        subprocess.run(['pdfunite', *pdfs, str(PACK / f'RunLime-legal-pack-{STAMP}.pdf')], check=True)
    zpath = PACK / f'RunLime-legal-pack-{STAMP}.zip'
    if zpath.exists():
        zpath.unlink()
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED) as z:
        for p in sorted(PACK.rglob('*')):
            if p.is_file() and p != zpath and p.suffix != '.py':
                z.write(p, pathlib.Path('RunLime-legal-pack-' + STAMP) / p.relative_to(PACK))
    print(f'Built {len(files)} documents, combined PDF and ZIP in {PACK}')


if __name__ == '__main__':
    main()
