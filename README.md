# Fieldwork

Compare demand forecasts on unseen bike rental dates and investigate the largest misses.

## Before you start

The commands use a sibling [Relay](https://github.com/adhityan924/relay) checkout named `relay`. Follow its Python environment setup first. Its Python environment is enough. GPT-2 weights are unnecessary here.

![Fieldwork interface](docs/focus.jpg)

An autonomous experiment runner for historical daily demand on Capital Bikeshare. Estimate the volume of systemwide rentals to inform operations planning. A rental count is a measure of activity. It cannot specify staffing levels or stock at a given station.

Read the [plan](PLAN.md) and [architecture](DESIGN.md). Use these commands from this directory with the existing sibling Relay Python 3.13 environment, NumPy 2.5.5, PyTorch 2.10.0 for its bundled macOS OpenMP runtime and XGBoost 3.2.0 with SciPy 1.17.1. Install these two libraries locally with `uv pip install --python ../relay/.venv/bin/python --target .deps --no-deps xgboost==3.2.0 scipy==1.17.1`.

- The bundled daily CSV is ready for offline analysis. To obtain the original archive use `curl -fsSL --max-time 45 'https://archive.ics.uci.edu/static/public/275/bike+sharing+dataset.zip' -o data/source.zip`. Extract only the unchanged daily member with `unzip -p data/source.zip day.csv > data/day.csv` during initial setup.
- Run the experiment audit with `../relay/.venv/bin/python -B study.py`.
- Run tests with `../relay/.venv/bin/python -B -m unittest discover -v`.
- Serve [Fieldwork](http://127.0.0.1:3029/) with `../relay/.venv/bin/python -B server.py`. Stop with Control-C.
- Check the running API with `../relay/.venv/bin/python -B verify_api.py`.

## Attribution

Fanaee-T, H. (2013). [Bike Sharing](https://doi.org/10.24432/C5W894). UCI Machine Learning Repository, [dataset and variable definitions](https://archive.ics.uci.edu/dataset/275/bike-sharing-dataset). The unmodified daily member of the archive is redistributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Fieldwork derives predictors, estimates and errors locally. No endorsement is implied. Include the [font license](web/geist.LICENSE.txt) with the application.

## Explore

1. Opening the application fits the models locally. Choose a lead time and error measure. **Run study** trains another comparison. The default objective measures typical absolute misses. RMSE increases the penalty for larger misses.
2. Inspect the largest miss, select a day on the chart or use the keyboard slider. **All 90 forecasts** shows issue dates and signed errors. Select a date to return to its chart position.
3. Choose a different model in **Model selection** to preview it. Chart scales stay consistent. Validation determines the selected model, which retains the headline scores and shaded band. **Diagnostics** breaks down its errors. **Run log** records the time boundaries.
4. **Export run** saves the selected study as JSON, including all 314 dated observations evaluated during search, validation and testing.

The local endpoint `POST /api/experiment` takes JSON such as `{"lead":1,"objective":"mae"}`. Allowed leads are 1, 3 or 7. Choose `mae` or `rmse`. The service accepts one experiment at a time. Errors use HTTP 400 for invalid envelopes, 403 for foreign origins, 422 for invalid choices and 429 for concurrent runs. No caller-supplied files, model code or URLs are accepted.

See the [recorded local results](RESULTS.md).

## Compare the five models

**Model terrain** displays the five model forecasts and the observed count for each of 90 days. Each profile has its own zero baseline and the same vertical scale. The right edge shows values for the selected day. The wire lines fill each silhouette for depth. They do not represent extra model runs.

Play the historical dates, move the slider or point at the plot. In the error matrix, blue means an underestimate and orange means an overestimate. Brightness follows the square root of absolute error relative to the largest miss across the five models. The right column shows the signed difference. Choose any row for a preview and use **Daily chart** to overlay that model with observations. The locked metrics remain unchanged. The illustrated skyline is decorative. Observed weather is available only after prediction.

## Investigate a missed forecast

The first view opens on the largest absolute miss for the winning model. With a one-day lead and MAE, the October 29 estimate rounds to 5,748 rides. Only 22 were recorded, including 20 registered and two casual. The difference from the prior Monday is 99.7%. These counts describe a historical outcome. The dataset cannot identify its cause.

- **15 days** shows the selected date alongside surrounding observations. Orange is observed demand, mint is the estimate, and the shaded band belongs to the locked model. The window shifts at the ends of the test period.
- **Ridge drivers** explains how the demand ridge model built its estimate, even when another model won. Each bar measures a signed adjustment in rides. The training mean and adjustments sum to the raw prediction before clipping to zero. Rounding can change the displayed sum.
- **All models** previews another model on the same date. The orange marker indicates actual rentals.
- Select a date in the scene or use the previous and next date controls. The strip shows absolute error for all 90 days, with blue for forecasts below actual demand, orange for forecasts above and white for the selected day. Height is relative to the active model's largest miss. The strip reserves a minimum hit marker for small errors.

The export includes rider counts and the grouped demand ridge contributions on the test rows. [Desktop](docs/focus.jpg) · [Phone](docs/focus-phone.jpg)

## Interface checks

[Desktop](docs/focus.jpg) · [Phone](docs/focus-phone.jpg) · [Earlier interaction](docs/atlas-action.jpg)
