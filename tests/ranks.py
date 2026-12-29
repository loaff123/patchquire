"""Check every rank on the independent seeded oracle's small designs."""
import json
from pathlib import Path
import subprocess
from oracle import cases, Oracle

if not __debug__:
    raise RuntimeError("Assertions required")

code = """
import {solve} from './engine.mjs'
import {readFileSync} from 'node:fs'
for(const x of JSON.parse(readFileSync(0,'utf8'))) {
  const n = Number(solve(x).count)
  if(n>10000) throw Error('unexpected case size')
  console.log(JSON.stringify(Array.from({length:n},(_,i)=>solve(x,String(i+1)))))
}
"""
designs = list(cases())
out = subprocess.check_output(["node", "--input-type=module", "-e", code],
                              cwd=Path(__file__).resolve().parents[1], input=json.dumps(designs).encode())
total = 0
for data, line in zip(designs, out.splitlines(), strict=True):
    ref = Oracle(data)
    seen = set()
    first = {}
    plans = json.loads(line)
    for rank, report in enumerate(plans, start=1):
        assert report["rank"] == str(rank)
        ref.check(report)
        owner = {i: j for j, s in enumerate(report["sections"]) for i in s["order"]}
        for c in report["contacts"]:
            key = "sameRank" if owner[c["a"]] == owner[c["b"]] else "crossRank"
            first.setdefault((c["a"], c["b"], key), str(rank))
        nodes = [("section", *s["order"]) for s in report["sections"]]
        for j in report["joins"]:
            nodes.append(("join", *sorted((nodes[j["left"]], nodes[j["right"]]))))
        assert nodes[-1] not in seen
        seen.add(nodes[-1])
    assert len(seen) == ref.count
    if plans:
        for c in plans[0]["contacts"]:
            for key in ("sameRank", "crossRank"):
                assert c[key] == first.get((c["a"], c["b"], key))
    total += len(seen)
print(json.dumps(dict(designs=len(designs), distinctRanks=total)))
