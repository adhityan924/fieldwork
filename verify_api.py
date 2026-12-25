"""Recheck the six API combinations against the unmodified public CSV."""
import csv
import json
from math import sqrt
from pathlib import Path
from statistics import fmean
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ORIGIN = 'http://127.0.0.1:3029'


def submit(payload,expected=200,origin=ORIGIN):
    req = Request(ORIGIN+'/api/experiment',data=json.dumps(payload).encode(),
                  headers={'Content-Type':'application/json','Origin':origin})
    try:
        response = urlopen(req,timeout=10)
    except HTTPError as exc:
        response = exc
    with response:
        assert response.status==expected, response.status
        return json.load(response)


def check():
    with Path('data/day.csv').open() as stream:
        data = list(csv.DictReader(stream))
    for lead in (1,3,7):
        for objective in ('mae','rmse'):
            run = submit(dict(lead=lead,objective=objective))
            rows = [r for r in run['ledger'] if r['stage']=='Test']
            assert len(rows)==90
            for i,row in enumerate(rows,start=len(data)-90):
                assert row['date']==data[i]['dteday']
                assert row['issued']==data[i-lead]['dteday']
                assert row['actual']==int(data[i]['cnt'])
                assert row['predictions']['weekly']==int(data[i-7]['cnt'])
            for m,s in run['scores'].items():
                err = [r['predictions'][m]-r['actual'] for r in rows]
                assert abs(fmean(map(abs,err))-s['mae'])<1e-8
                assert abs(sqrt(fmean(v*v for v in err))-s['rmse'])<1e-8
            print(lead,objective,run['winner'],round(run['gain'],2))
    submit({},400)
    submit(dict(lead=1,objective='rmse',path='/tmp'),400)
    submit(dict(lead=True,objective='mae'),422)
    submit(dict(lead=2,objective='rmse'),422)
    submit(dict(lead=1,objective='mape'),422)
    submit({},403,'https://example.invalid')
    print('HTTP checks passed')


if __name__=='__main__':
    check()
