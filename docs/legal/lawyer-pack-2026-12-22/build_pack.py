#!/usr/bin/env python3
"""Build the 22 December 2026 lawyer pack: Word files and one PDF.

Parts 00-02 are in source/. D01-D13 come straight from the current drafts in docs/legal, so they can't drift apart.
Run from the repository root:  python3 docs/legal/lawyer-pack-2026-12-22/build_pack.py
Needs pandoc, soffice, pdfunite and python-docx. Publishes nothing; writes only in this folder.
"""
import pathlib
import re
import shutil
import subprocess
import tempfile

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

PACK = pathlib.Path(__file__).resolve().parent
LEGAL = PACK.parent
STAMP = '2026-12-22'
FOOTER = 'RunLime · DRAFT, pending legal review · 22 December 2026'

DOCS = {
    '00-summary': 'lawyer-pack-2026-12-22/source/00-summary.md',
    '01-features-and-data': 'lawyer-pack-2026-12-22/source/01-features-and-data.md',
    '02-questions': 'lawyer-pack-2026-12-22/source/02-questions.md',
    'D01-terms-of-use': 'terms-of-use.md',
    'D02-privacy-policy': 'privacy-policy.md',
    'D03-moderation-policy': 'moderation-policy.md',
    'D04-child-safety-policy': 'child-safety-policy.md',
    'D05-health-disclaimer': 'health-disclaimer.md',
    'D06-community-times': 'community-times-notice.md',
    'D07-refund-policy': 'refund-policy.md',
    'D08-account-deletion': 'account-deletion.md',
    'D09-support': 'support.md',
    'D10-community-guidelines': 'drafts/phase-7/COMMUNITY-GUIDELINES.md',
    'D11-photo-upload-statement': 'drafts/phase-7/PHOTO-UPLOAD-STATEMENT.md',
    'D12-pilot-notice': 'drafts/phase-7/PILOT-NOTICE.md',
    'D13-activity-notice': 'drafts/phase-7/ACTIVITY-NOTICE.md',
}
LANDSCAPE = {'01-features-and-data'}
TIGHT = {'D07-refund-policy', 'D08-account-deletion', 'D10-community-guidelines'}  # would spill one line onto page 2

TOKENS = {
    'operator_name': '[operator name]',
    'support_email': '[support email]',
    'child_safety_contact_email': '[child-safety contact email]',
    'website': '[website address]',
    'hosting_region': 'the United States',
    'minors_notice': 'All children and young people under 18 must be accompanied by a parent or guardian at every event. '
                     'Children do not hold RunLime accounts; adults add them to their group.',
    'community_disclaimer': 'Community times are self-recorded by participants and are not verified. They may differ from '
                            'official results. For official times and placings, contact the event organiser.',
    'refund_processing_days': '[number of days, now 10]',
    'cancel_refund_after_live_percent': '[percentage, now 100]',
}


def render(md: str) -> tuple[str, str]:
    version = ''
    m = re.match(r'^---\n(.*?)\n---\n', md, re.S)
    if m:
        v = re.search(r'^version:\s*(.+)$', m.group(1), re.M)
        version = v.group(1).strip() if v else ''
        md = md[m.end():]
    md = re.sub(r'\[([^\]]+)\]\(/[^)]*\)', r'\1', md)
    md = re.sub(r'\{\{\s*(\w+)\s*\}\}', lambda t: TOKENS[t.group(1)].replace('[', '\\[').replace(']', '\\]'), md)
    # Give tables column widths that fit their text.
    lines = md.splitlines()
    for i, line in enumerate(lines):
        if i and re.match(r'^\|(\s*-{3,}\s*\|)+$', line):
            j = i + 1
            while j < len(lines) and lines[j].startswith('|'):
                j += 1
            rows = [[c.strip() for c in l.strip('|').split('|')] for l in [lines[i - 1], *lines[i + 1:j]]]
            w = [max(sum(len(r[k]) for r in rows) / len(rows),
                     max(len(x) for r in rows for x in r[k].split() or ['']) * 1.8, 9) for k in range(len(rows[0]))]
            lines[i] = '|' + '|'.join('-' * max(3, round(200 * x / sum(w))) for x in w) + '|'
    return '\n'.join(lines) + '\n', version


def field(par, code: str) -> None:
    for kind in ('begin', None, 'end'):
        run = par.add_run()
        run.font.size = Pt(8)
        if kind:
            el = OxmlElement('w:fldChar')
            el.set(qn('w:fldCharType'), kind)
        else:
            el = OxmlElement('w:instrText')
            el.text = code
        run._r.append(el)


def style(path: pathlib.Path, name: str, version: str) -> None:
    doc = Document(str(path))
    for s in doc.styles:
        if s.type != 1:
            continue
        s.font.name = 'Calibri'
        rpr = s.element.get_or_add_rPr()
        fonts = rpr.find(qn('w:rFonts'))
        for a in list(fonts.attrib):
            if 'Theme' in a:
                del fonts.attrib[a]
        for a in ('w:ascii', 'w:hAnsi', 'w:cs'):
            fonts.set(qn(a), 'Calibri')
        if s.name in ('Heading 1', 'Heading 2', 'Heading 3', 'Title'):
            s.font.color.rgb = RGBColor(0x12, 0x3B, 0x4A)
            s.font.bold = True
            s.font.size = Pt({'Heading 1': 20, 'Heading 2': 14, 'Heading 3': 11.5}.get(s.name, 20))
            s.paragraph_format.keep_with_next = True
        elif s.name in ('Normal', 'Body Text', 'First Paragraph', 'Compact'):
            s.font.size = Pt(10.5 if name != '00-summary' else 10)
    for p in doc.paragraphs:
        if name == '00-summary' and p.text == 'What is in this pack':
            p.paragraph_format.page_break_before = True
        if name == '02-questions' and p.style.name == 'Compact':
            p.paragraph_format.keep_with_next = True
        if name in TIGHT:
            p.paragraph_format.space_after = Pt(3)
            p.paragraph_format.space_before = Pt(6 if p.style.name.startswith('Heading') else 0)
    for sec in doc.sections:
        w, h = Cm(21), Cm(29.7)
        if name in LANDSCAPE:
            from docx.enum.section import WD_ORIENT
            w, h = h, w
            sec.orientation = WD_ORIENT.LANDSCAPE
        sec.page_width, sec.page_height = w, h
        sec.left_margin = sec.right_margin = Cm(2)
        sec.top_margin = sec.bottom_margin = Cm(1.8)
        p = sec.footer.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(f'{FOOTER} · {name.split("-")[0]}{" · version " + version if version else ""} · page ')
        r.font.size = Pt(8)
        field(p, 'PAGE')
    for t in doc.tables:
        pr = t._tbl.tblPr
        b = OxmlElement('w:tblBorders')
        for e in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
            x = OxmlElement(f'w:{e}')
            for k, v in (('val', 'single'), ('sz', '4'), ('space', '0'), ('color', 'B8C4C8')):
                x.set(qn(f'w:{k}'), v)
            b.append(x)
        pr.append(b)
        for i, row in enumerate(t.rows):
            trpr = row._tr.get_or_add_trPr()
            trpr.append(OxmlElement('w:cantSplit'))
            for c in row.cells:
                for p in c.paragraphs:
                    for r in p.runs:
                        r.font.size = Pt(9)
                        if i == 0:
                            r.font.bold = True
    doc.core_properties.author = 'RunLime'
    doc.core_properties.title = name
    doc.save(str(path))


def main() -> None:
    word = PACK / 'word'
    shutil.rmtree(word, ignore_errors=True)
    word.mkdir()
    with tempfile.TemporaryDirectory() as tmp:
        t = pathlib.Path(tmp)
        for name, rel in DOCS.items():
            body, version = render((LEGAL / rel).read_text())
            (t / f'{name}.md').write_text(body)
            out = word / f'{name}.docx'
            subprocess.run(['pandoc', str(t / f'{name}.md'), '-f', 'markdown-smart+lists_without_preceding_blankline',
                            '-o', str(out)], check=True)
            style(out, name, version)
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', tmp,
                        *[str(word / f'{n}.docx') for n in DOCS]], check=True, capture_output=True)
        subprocess.run(['pdfunite', *[str(t / f'{n}.pdf') for n in DOCS],
                        str(PACK / f'RunLime-lawyer-pack-{STAMP}.pdf')], check=True)
        for n in DOCS:
            info = subprocess.run(['pdfinfo', str(t / f'{n}.pdf')], capture_output=True, text=True).stdout
            print(n, re.search(r'Pages:\s+(\d+)', info).group(1))


if __name__ == '__main__':
    main()
