# Fieldwork plan

One decision for a bike operations team. Can a model estimate future systemwide rentals more accurately than using last week's count? The cost of missing a surge and the cost of a typical error need separate measures.

1. Verify UCI provenance and license. Pin the daily Capital Bikeshare snapshot. Reject duplicate dates, gaps, inconsistent counts and features unavailable at forecast time.
2. Let the operator choose a one-, three- or seven-day lead and an error objective. Keep the final 90 dates outside model development. Use matched rolling forecast dates for all candidates.
3. Search two earlier 56-day blocks with a weekly reference, calendar regression, lagged regression and boosted trees. Use errors from those two blocks to construct a weighted challenger. Select from all five on two later 56-day validation blocks. Leave a gap of one lead between phases.
4. Lock the choice, refit on available records and test on the final block. Inspect the worst misses, weekdays and weather context. Compare with the weekly reference. Show an empirical error band and its observed coverage.
5. Give each run an inspectable record. Link predictions, errors and dates to the selection evidence. Verify with unit tests, live API requests and browser interaction.

## Forecast comparison

Show all five predictions and observed rentals as offset profiles, with a single shared day and an alternative precise chart. Make individual misses findable with a signed error matrix. Replay the held-out dates. Keep the reference, selected model and preview unambiguous. Inspect the ledger, rerun the study and check narrow layouts.

## Miss investigation

Open on the locked model's largest test error. Compare the 15 surrounding dates, measured rider groups and the same weekday last week. Explain the actual demand ridge fit through its additive terms. Keep weather and rider composition strictly retrospective. Link the investigation to the existing matrix, replay, band and model preview.

## Studio pass

Make a day change look like pulling a strip of exposures through a camera. Move the 15-day window in the chosen direction and keep the time strip registered. Remove competing borders, preserve stillness during automatic playback and keep the observed skyline decorative.
