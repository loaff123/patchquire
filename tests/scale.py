"""Raster check for fitted-to-page mistakes. Requires Poppler pdftoppm."""
import json
import os
from pathlib import Path
import re
from subprocess import check_output

if not __debug__:
    raise RuntimeError('Enable assertions')
root = Path(os.environ.get('CAPTURE','dist/shots'))
results = {}
for fmt in ('A4','Letter'):
    bars = []
    for page in range(1,7):
        raw = check_output(['pdftoppm','-singlefile','-gray','-r','254',
                            '-f',str(page),'-l',str(page),str(root / (fmt+'.pdf'))])
        magic,size,maximum,body = raw.split(b'\n',3)
        w,h = map(int,size.split())
        assert magic == b'P5' and maximum == b'255' and len(body)==w*h
        # Find the horizontal bar in the lower part of the 200 mm graphic.
        # At ten pixels/mm, allow 2 px quantisation plus the stroke width.
        runs = [len(m[0]) for y in range(1970,2070)
                for m in re.finditer(b'[\\x00-\\x7f]+',body[y*w:(y+1)*w])]
        bar = max(runs,default=0)
        assert 495 <= bar <= 505,(fmt,page,bar)
        bars.append(bar)
    results[fmt]=bars
print(json.dumps({'dpi':254,'barInkPixels':results}))
