"""A two-stage tournament on dated, rolling demand forecasts."""
import csv
from datetime import date, timedelta
from hashlib import sha256
from pathlib import Path
import sys
from time import perf_counter

import numpy as np

if sys.platform=="darwin":
    import torch  # Load PyTorch’s bundled OpenMP runtime before XGBoost.

ROOT = Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/".deps"))
import xgboost as xgb

DIGEST = 'a6bcf826782d3c0fbfdcbeead17cd0884185a0dafe8ff10cd48a874ee7ba18be'
LEADS = (1,3,7)
LOSS = ('mae','rmse')
NAMES = {'weekly':'Last week','calendar':'Calendar ridge','lag':'Demand ridge',
         'trees':'XGBoost','blend':'Search blend'}
WEATHER = ('','Clear or partly cloudy','Mist or cloudy','Light rain or snow','Heavy rain or snow')
HISTORY, BLOCK, TEST = 35, 56, 90
SOURCE = 'https://doi.org/10.24432/C5W894'


def validate(rows):
    if len(rows)!=731:
        raise ValueError('Expected 731 daily totals')
    for i,row in enumerate(rows):
        day = date(2011,1,1)+timedelta(days=i)
        if row['dteday']!=day.isoformat() or int(row['weekday'])!=(day.weekday()+1)%7:
            raise ValueError('Dates out of sequence')
        if int(row['cnt'])<0 or int(row['cnt'])!=int(row['casual'])+int(row['registered']):
            raise ValueError('Inconsistent rentals')
        if row['holiday'] not in ('0','1') or row['weathersit'] not in ('1','2','3','4'):
            raise ValueError('Unknown code')


def load():
    raw = (ROOT/'data/day.csv').read_bytes()
    if sha256(raw).hexdigest()!=DIGEST:
        raise ValueError('The source file changed')
    rows = list(csv.DictReader(raw.decode().splitlines()))
    validate(rows)
    return rows


def features(rows,y,lead):
    x = []
    for t in range(HISTORY,len(y)):
        today = date.fromisoformat(rows[t]['dteday'])
        angle = 2*np.pi*t/365.25
        calendar = [t,np.sin(angle),np.cos(angle),int(rows[t]['holiday']),
                    *(today.weekday()==j for j in range(7))]
        end = t-lead+1
        history = y[end-28:end]
        x.append([*calendar,history[-1],y[t-7],y[t-14],y[t-21],y[t-28],
                  history[-7:].mean(),history.mean(),history.std()])
    return np.asarray(x)


def ridge(x,y,z):
    mean,scale = x.mean(axis=0),x.std(axis=0)
    scale[scale<1e-8] = 1
    train,test = (x-mean)/scale,(z-mean)/scale
    w = np.linalg.solve(train.T@train+12*np.eye(train.shape[1]),train.T@(y-y.mean()))
    return (test@w+y.mean()).clip(0),test*w


def evaluate(y,p):
    error = p-y
    return {'mae':float(np.abs(error).mean()),'rmse':float(np.sqrt(np.mean(error**2))),
            'bias':float(error.mean()),'under':int((error<0).sum())}


def estimate(x,y,start,stop,lead):
    cutoff = start-lead+1
    train,targets = x[:cutoff-HISTORY],y[HISTORY:cutoff]
    test = x[start-HISTORY:stop-HISTORY]
    matrix = xgb.DMatrix(train,label=targets,nthread=1)
    model = xgb.train(dict(objective='reg:squarederror',tree_method='hist',eta=.07,
                           max_depth=3,min_child_weight=6,reg_lambda=4,seed=19,nthread=1),
                      matrix,num_boost_round=65)
    lag,terms = ridge(train,targets,test)
    predictions = dict(weekly=y[start-7:stop-7],calendar=ridge(train[:,:11],targets,test[:,:11])[0],
                       lag=lag,trees=model.inplace_predict(test).astype(float).clip(0))
    return predictions,terms,float(targets.mean())


def mix(predictions,recipe):
    a,b,weight = recipe
    return predictions[a]*weight+predictions[b]*(1-weight)


def refine(y,predictions,objective):
    def loss(p):
        return evaluate(y,p)[objective]
    a,b = sorted(predictions,key=lambda m:loss(predictions[m]))[:2]
    options = [(a,b,w/10) for w in range(1,10)]
    return min(options,key=lambda item:loss(mix(predictions,item)))


def bootstrap(y,weekly,p,objective):
    rng = np.random.default_rng(72)
    origins = rng.integers(len(y),size=(1000,(len(y)+13)//14))
    idx = (origins[:,:,None]+np.arange(14)).reshape(1000,-1)[:,:len(y)]%len(y)
    def losses(v):
        err = (y-v)[idx]
        if objective=='mae':
            return np.abs(err).mean(1)
        return np.sqrt((err**2).mean(1))
    return np.quantile(losses(weekly)-losses(p),[.025,.975]).tolist()


def experiment(rows,lead,objective):
    if type(lead) is not int or lead not in LEADS or objective not in LOSS:
        raise ValueError('Choose a lead of 1, 3 or 7 days and MAE or RMSE.')
    began = lap = perf_counter()
    steps = []
    def record(name,detail):
        nonlocal lap
        now = perf_counter()
        steps.append(dict(name=name,detail=detail,ms=round((now-lap)*1000,2)))
        lap = now

    validate(rows)
    dates = [r['dteday'] for r in rows]
    y = np.array([int(r['cnt']) for r in rows],dtype=float)
    x = features(rows,y,lead)
    test = len(rows)-TEST
    validation = test-lead-2*BLOCK
    search = validation-lead-2*BLOCK
    record('Profile',f'{len(rows)} daily totals. Dates consecutive, component sums verified. Excluded observed weather and same-day rider counts from features.')
    folds = []
    ledger = []
    def phase(stage,start,count,recipe=None):
        outputs = []
        for i in range(count):
            origin = start+BLOCK*i
            end = origin+(TEST if stage=='Test' else BLOCK)
            p,terms,baseline = estimate(x,y,origin,end,lead)
            if recipe:
                p['blend'] = mix(p,recipe)
            if not all(np.isfinite(values).all() for values in p.values()):
                raise RuntimeError('Invalid model output')
            folds.append(dict(stage=stage,first=dates[origin],last=dates[end-1],
                              trainedThrough=dates[origin-lead],trainingRows=origin-lead-HISTORY+1,
                              scores={k:evaluate(y[origin:end],v) for k,v in p.items()}))
            for j in range(origin,end):
                ledger.append(dict(date=dates[j],issued=dates[j-lead],stage=stage,actual=int(y[j]),
                                   predictions={k:float(v[j-origin]) for k,v in p.items()}))
                if stage=='Test':
                    t = terms[j-origin]
                    ledger[-1]['ridgeTerms'] = {
                        'Training mean':baseline,'Trend':float(t[0]),'Season':float(t[1:3].sum()),
                        'Day type':float(t[3:11].sum()),'Latest count':float(t[11]),
                        'Weekly lags':float(t[12:16].sum()),'Rolling history':float(t[16:].sum())}
            outputs.append(p)
        return y[start:end],{k:np.concatenate([p[k] for p in outputs]) for k in outputs[0]}

    ys,ps = phase('Search',search,2)
    record('Search',f'Four methods over two {BLOCK}-day windows. Primary loss is {objective.upper()}. Lower is better.')
    recipe = refine(ys,ps,objective)
    a,b,w = recipe
    record('Refine',f'Combined the top two search models at nine candidate weights. Kept {w:.0%} {NAMES[a]} and {1-w:.0%} {NAMES[b]}.')
    yv,pv = phase('Validation',validation,2,recipe)
    scores = {k:evaluate(yv,v) for k,v in pv.items()}
    winner = min(scores,key=lambda k:scores[k][objective])
    radius = float(np.quantile(np.abs(yv-pv[winner]),.9,method='higher'))
    record('Select',f'Locked {NAMES[winner]} on {len(yv)} later validation days. Fixed the band radius at {radius:,.1f} rentals before testing.')
    yt,pt = phase('Test',test,1,recipe)
    forecast = pt[winner]
    record('Test',f'Fit through {dates[test-lead]} and held parameters fixed for the last {TEST} days. Each forecast uses observations only through its issue date.')
    for i,r in enumerate(ledger[-TEST:]):
        r.update(registered=int(rows[test+i]['registered']),casual=int(rows[test+i]['casual']),
                 weather=WEATHER[int(rows[test+i]['weathersit'])],weekend=date.fromisoformat(r['date']).weekday()>=5)
    error = forecast-yt
    slices = []
    for key in ('weekend','weather'):
        values = [r[key] for r in ledger[-TEST:]]
        for v in sorted(set(values)):
            mask = np.array(values)==v
            label = ('Weekend' if v else 'Weekday') if key=='weekend' else v
            slices.append(dict(label=label,n=int(mask.sum()),**evaluate(yt[mask],forecast[mask])))
    test_scores = folds[-1]['scores']
    gain = test_scores['weekly'][objective]-test_scores[winner][objective]
    interval = bootstrap(yt,pt['weekly'],forecast,objective)
    worst = int(np.abs(error).argmax())
    record('Diagnose',f'Largest miss on {dates[test+worst]}. Resampled paired errors in 14-day blocks. Weather only labels historical errors.')
    return dict(lead=lead,objective=objective,source=SOURCE,digest=DIGEST,version=xgb.__version__,
                names=NAMES,steps=steps,folds=folds,recipe=recipe,validation=scores,winner=winner,
                scores=test_scores,ledger=ledger,radius=radius,coverage=float((np.abs(error)<=radius).mean()),
                slices=slices,gain=gain,interval=interval,worst=worst,ms=round((lap-began)*1000,2))


if __name__=='__main__':
    rows = load()
    for lead in LEADS:
        for objective in LOSS:
            r = experiment(rows,lead,objective)
            print(lead,objective,r['winner'],r['recipe'])
            print('validation',r['validation'][r['winner']][objective],'test',r['scores'][r['winner']][objective],
                  'weekly',r['scores']['weekly'][objective],'interval',r['interval'],'coverage',r['coverage'],'ms',r['ms'])
            if lead==1 and objective=='mae':
                print('peak',r['ledger'][-TEST+r['worst']])
                print(r['slices'])
