import copy
import math
from statistics import fmean
import unittest

import numpy as np

from study import load,validate,experiment,LEADS,LOSS,HISTORY,features


class TrialTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = load()
        cls.runs = {(h,k):experiment(cls.rows,h,k) for h in LEADS for k in LOSS}

    def test_inputs(self):
        for lead,objective in [(True,'mae'),(2,'mae'),(1,'loss'),(7,None),(1,['mae'])]:
            with self.assertRaises(ValueError):
                experiment(self.rows,lead,objective)

    def test_quality(self):
        for k,v in [('dteday','2011-01-01'),('cnt','-1'),('holiday','2'),('weekday','0')]:
            damaged = self.rows.copy()
            damaged[3] = dict(damaged[3],**{k:v})
            with self.assertRaises(ValueError):
                validate(damaged)

    def test_cutoffs(self):
        dates = [r['dteday'] for r in self.rows]
        for (h,k),run in self.runs.items():
            self.assertEqual(len(run['ledger']),314)
            folds = run['folds']
            self.assertEqual([f['stage'] for f in folds],['Search']*2+['Validation']*2+['Test'])
            self.assertLess(folds[1]['last'],folds[2]['trainedThrough'])
            self.assertLess(folds[3]['last'],folds[4]['trainedThrough'])
            for fold in folds:
                cutoff = dates.index(fold['first'])-h
                self.assertEqual(fold['trainedThrough'],dates[cutoff])
                self.assertEqual(fold['trainingRows'],cutoff-HISTORY+1)
            for r in run['ledger']:
                i = dates.index(r['date'])
                self.assertEqual(dates[i-h],r['issued'])
                self.assertEqual(int(self.rows[i]['cnt']),r['actual'])
                self.assertEqual(int(self.rows[i-7]['cnt']),r['predictions']['weekly'])

    def test_feature_boundaries(self):
        y = np.array([int(r['cnt']) for r in self.rows])
        for h in LEADS:
            x = features(self.rows,y,h)
            stop = 557
            changed = y.copy()
            changed[stop-h+1:] = 100000
            altered = features(self.rows,changed,h)
            np.testing.assert_array_equal(x[:stop-HISTORY+1],altered[:stop-HISTORY+1])
            self.assertNotEqual(x[stop-HISTORY+1,11],altered[stop-HISTORY+1,11])

    def test_weather_never_trains(self):
        changed = [dict(r,weathersit='1') for r in self.rows]
        rerun = experiment(changed,1,'mae')
        self.assertEqual([r['predictions'] for r in self.runs[1,'mae']['ledger']],
                         [r['predictions'] for r in rerun['ledger']])

    def test_final_outcomes_cannot_select(self):
        changed = copy.deepcopy(self.rows)
        for r in changed[-90:]:
            r.update(cnt='99999',registered='99999',casual='0')
        for h in LEADS:
            a = self.runs[h,'mae']
            b = experiment(changed,h,'mae')
            for key in ('validation','recipe','winner','radius'):
                self.assertEqual(a[key],b[key])
            for r,s in zip(a['ledger'][-90:][:h],b['ledger'][-90:][:h]):
                self.assertEqual(r['predictions'],s['predictions'])

    def test_weight_search(self):
        for (h,k),r in self.runs.items():
            rows = r['ledger'][:112]
            def loss(fn):
                errors = [fn(d['predictions'])-d['actual'] for d in rows]
                return sum(abs(v) if k=='mae' else v*v for v in errors)
            a,b,w = r['recipe']
            self.assertEqual([a,b],sorted(rows[0]['predictions'],key=lambda m:loss(lambda p:p[m]))[:2])
            weights = [i/10 for i in range(1,10)]
            self.assertEqual(w,min(weights,key=lambda f:loss(lambda p:f*p[a]+(1-f)*p[b])))
            for d in r['ledger'][112:]:
                p = d['predictions']
                self.assertAlmostEqual(p['blend'],w*p[a]+(1-w)*p[b])

    def test_scores_and_coverage(self):
        for (h,k),r in self.runs.items():
            for key,rows in [('validation',r['ledger'][112:224]),('scores',r['ledger'][224:])]:
                for model,s in r[key].items():
                    errors = [d['predictions'][model]-d['actual'] for d in rows]
                    self.assertAlmostEqual(fmean(map(abs,errors)),s['mae'])
                    self.assertAlmostEqual(math.sqrt(fmean(e*e for e in errors)),s['rmse'])
                    self.assertAlmostEqual(fmean(errors),s['bias'])
                    self.assertEqual(sum(v<0 for v in errors),s['under'])
            m = r['winner']
            self.assertEqual(m,min(r['validation'],key=lambda model:r['validation'][model][k]))
            errors = [abs(d['predictions'][m]-d['actual']) for d in r['ledger'][224:]]
            self.assertEqual(r['worst'],errors.index(max(errors)))
            self.assertEqual(r['coverage'],sum(e<=r['radius'] for e in errors)/90)
            self.assertEqual(sum(s['n'] for s in r['slices']),180)

    def test_repeated_fit(self):
        reference = self.runs[3,'rmse']
        repeat = experiment(self.rows,3,'rmse')
        for key in ('ledger','interval','scores','folds','slices'):
            self.assertEqual(reference[key],repeat[key])

    def test_ridge_breakdown_and_retrospective_counts(self):
        for run in self.runs.values():
            for r in run['ledger'][-90:]:
                self.assertAlmostEqual(max(0,sum(r['ridgeTerms'].values())),r['predictions']['lag'])
                self.assertEqual(r['actual'],r['registered']+r['casual'])
            trained = run['folds'][-1]['trainingRows']
            baseline = fmean(int(r['cnt']) for r in self.rows[HISTORY:HISTORY+trained])
            self.assertAlmostEqual(run['ledger'][-1]['ridgeTerms']['Training mean'],baseline)
        r = self.runs[1,'mae']['ledger'][-64]
        self.assertEqual((r['date'],r['actual'],r['registered'],r['casual']),('2012-10-29',22,20,2))
