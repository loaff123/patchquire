"""Validate physical coordinates and membership of the exported pages."""
from pathlib import Path
import json
from math import isclose
import subprocess
from xml.etree import ElementTree as ET

if not __debug__:
    raise RuntimeError("Assertions required")
root = Path(__file__).resolve().parents[1]
script = """
import {star,steps} from './examples.mjs'
import {sheets,guide} from './guide.mjs'
import {solve} from './engine.mjs'
const grid={width:8,height:8,cap:1,patches:Array.from({length:64},(_,i)=>{
  let x=i%8,y=Math.floor(i/8)
  return [[x,y],[x+1,y],[x+1,y+1],[x,y+1]]
})}
for (const data of [star,steps,grid]) for(const rank of ['1',solve(data).count]) {
  const r=solve(data,rank)
  for(const zh of [true,false]) console.log(JSON.stringify([r,sheets(r,zh),guide(r,zh)]))
}
"""
raw = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=root)
pages = 0
for line in raw.splitlines():
    report, sheets, full = json.loads(line)
    data = report['input']
    w, h = data['width'], data['height']
    assert len(sheets) == report['minimum'] + 1
    continuous = ET.fromstring(full)
    assert continuous.attrib['height'] == str(200*len(sheets))+'mm'
    for j, (xml, group) in enumerate(zip(sheets, continuous, strict=True)):
        doc = ET.fromstring(xml)
        assert doc.attrib['width'] == '190mm' and doc.attrib['height'] == '200mm'
        assert doc.attrib['viewBox'] == '0 0 190 200'
        assert group.attrib['transform'] == f'translate(0 {j*200})'
        assert [ET.tostring(c) for c in group] == [ET.tostring(c) for c in doc]
        assert doc.findall('{*}polyline')[-1].attrib['points'] == '5,191 5,194 55,194 55,191'
        ids = report['sections'][j-1]['order'] if j else list(range(len(data['patches'])))
        scale = (150 if j else 76)/max(w, h)
        for i, p in zip(ids, doc.findall('{*}polygon'), strict=True):
            assert int(p.attrib['data-patch']) == i
            for point, (x,y) in zip(p.attrib['points'].split(), data['patches'][i], strict=True):
                a,b = map(float, point.split(','))
                assert isclose(a, 95 + (w/2-x if j else x-w/2)*scale, abs_tol=1e-9)
                assert isclose(b, (96 if j else 57)+(y-h/2)*scale, abs_tol=1e-9)
        pages += 1
print(json.dumps(dict(pages=pages, languages=2, ranksPerBlock=2)))
