#!/usr/bin/env python3
"""Offline review-only export. Requires CairoSVG and Pillow in a separate environment.
Run from this directory. No application dependency changes."""
from pathlib import Path
import csv, re, hashlib
import xml.etree.ElementTree as ET
import cairosvg
from PIL import Image
root=Path(__file__).resolve().parent
out=root/'png'
rows=[]
sources=sorted(p for folder in ('light','dark','logo','masters','mockups','evidence') for p in (root/folder).rglob('*.svg') if folder!='evidence' or p.name.startswith('mr004-'))
for src in sources:
    xml=ET.parse(src).getroot()
    w,h=(int(float(xml.attrib[k])) for k in ('width','height'))
    for density in (1,2,3):
        dst=out/src.relative_to(root).with_suffix('')
        dst=dst.parent/(dst.name+f'@{density}x.png')
        dst.parent.mkdir(parents=True,exist_ok=True)
        cairosvg.svg2png(url=str(src),write_to=str(dst),output_width=w*density,output_height=h*density)
        with Image.open(dst) as im:
            assert im.size==(w*density,h*density)
        rows.append((str(src.relative_to(root)),str(dst.relative_to(root)),density,w*density,h*density,dst.stat().st_size,hashlib.sha256(dst.read_bytes()).hexdigest()))
out.mkdir(exist_ok=True)
with (out/'manifest.csv').open('w',newline='') as f:
    writer=csv.writer(f);writer.writerow(('source','export','density','width','height','bytes','sha256'));writer.writerows(rows)
print(f'Exported {len(rows)} PNGs; inspect visually before approval.')
