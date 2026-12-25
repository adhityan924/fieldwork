# Fieldwork findings

The local experiment used [UCI Bike Sharing](https://archive.ics.uci.edu/dataset/275/bike-sharing-dataset), H. Fanaee-T (2013), under CC BY 4.0. The final 90 targets run from October 3 to December 31, 2012. Errors use rentals per day. Lower is better.

| Lead | Loss | Validation winner | Validation | Test | Last week | Test band coverage |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| 1 day | MAE | Demand ridge | 764.4 | 994.7 | 1,450.5 | 80.0% |
| 1 day | RMSE | Demand ridge | 936.0 | 1,425.1 | 2,045.9 | 80.0% |
| 3 days | MAE | Last week | 822.4 | 1,450.5 | 1,450.5 | 71.1% |
| 3 days | RMSE | Search blend | 1,050.3 | 1,755.9 | 2,045.9 | 77.8% |
| 7 days | MAE | Calendar ridge | 822.6 | 1,314.1 | 1,450.5 | 77.8% |
| 7 days | RMSE | Search blend | 1,031.7 | 1,818.1 | 2,045.9 | 77.8% |

One-day mean absolute error fell 31.4% relative to repeating the previous week's count. The largest miss was October 29, with an estimate of 5,747.6 rentals and an observed 22. Weekend MAE was 1,215.8 across 26 dates and weekday MAE was 904.9 across 64. A capacity plan should retain a separate exception process. The empirical band covered only 72 of 90 days.

## Method

The weekly reference uses the target date minus seven days. Calendar ridge uses the time index, annual sine and cosine, holiday indicator and seven weekday indicators. Demand ridge adds the issue day's count, four weekly lags, trailing seven- and 28-day means and 28-day standard deviation. Both regressions standardize from the training prefix and use penalty 12 with a free intercept. XGBoost uses the full feature set with 65 histogram trees, maximum depth 3, learning rate 0.07, minimum child weight 6 and L2 penalty 4. Negative estimates are clipped at zero.

The first 35 days supply history. In each block, labels end on the first issue date. Parameters stay fixed while available history advances daily. Two 56-day search folds identify the two lowest-loss models. Nine mixtures assign 10% to 90% to the first. The best mixture competes with the four original methods in two later 56-day validation folds. The last label from each phase precedes the first issue date of the next phase. The winner and the 90th percentile of absolute validation errors are frozen before testing.

Gain equals weekly reference loss minus model loss. The one-day MAE gain had a descriptive 95% interval of 163.8 to 761.8 rentals, using 1,000 paired circular resamples in 14-day blocks. Longer lead results were less decisive. All six settings share historical targets. Rostering outcomes and future accuracy remain untested. Weather labels describe observed conditions after forecasting. They cannot establish the cause of any miss.

Nine Python tests passed. These check invalid settings, source quality, training cutoffs, later-data perturbation, exclusion of weather, selection independence from final outcomes, mixture optimization, independent metric and coverage calculations, and reproducibility.

## Application checks

The running API completed all six lead and objective combinations. Independent checks used the daily CSV to verify 90 dates, issue dates, observations, weekly references and both loss measures per run. Invalid bodies, invalid settings and a foreign origin were rejected. The browser previewed XGBoost without changing the locked winner. Diagnostics, the run log and the ledger opened. Selecting October 5 at a three-day lead showed an October 2 issue date. The exported three-day RMSE study contained 314 rows, including 90 test days, and the selected blend scored 1,755.9 rentals.
