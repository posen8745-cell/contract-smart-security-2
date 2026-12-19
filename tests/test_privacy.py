import json, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'src'))
from privacy import redact
cases=json.loads((ROOT/'tests/cases.json').read_text())
js=json.loads((ROOT/'tests/results-js.json').read_text())['results']
for case, expected in zip(cases,js):
    actual=redact(case['input'])
    assert actual['total']==case['total'],case['case']
    assert actual['text']==expected['output'],case['case']
    for x in case['absent']: assert x not in actual['text'],case['case']
    for x in case.get('present',[]): assert x in actual['text'],case['case']
print(f'PASS: {len(cases)} Python/JavaScript result parity cases')
