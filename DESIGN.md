# Fieldwork design

Model the experience on Downrange. A dark continuous plotting surface links five time series and the observed rentals to a movable date. The layered view uses common height scaling from zero and separate baselines. The daily chart overlays the selected model on actuals with signed errors and the winner's band. The error matrix spans all five models with matched dates and a fixed diverging scale. Selecting a row previews that model. The score strip always describes the locked model. The illustrative Washington skyline changes with the recorded weather category. The imagery is decorative, with the observation written out below. No weather enters the model.

```mermaid
flowchart LR
    Data[UCI daily CSV] --> Profile[Verify counts and chronology]
    Goal[Lead and loss] --> Plan[Rolling cutoffs]
    Profile --> Plan
    Plan --> Features[Known calendar and past counts]
    Features --> Search[Two search folds]
    Search --> Blend[Best two and weight by search error]
    Blend --> Validate[Two later validation folds]
    Validate --> Lock[Lock winner and error radius]
    Lock --> Test[Refit and score last 90 dates]
    Test --> Compare[Paired loss and slice diagnostics]
    Compare --> Report[Interactive ledger and JSON export]
```

The controller follows a deterministic experiment policy. The first round's observed errors determine the next candidate. Validation determines which model is selected. Test outcomes determine only reported diagnostics. A new lead or loss starts a new comparison and never rewrites the sample file.

Loopback Python serves static files and a bounded experiment endpoint. One run at a time protects local resources. The client keeps the last successful report while the next job runs. No database or model service is needed.

## Dashboard interaction

Frame the forecast like an evening weather desk. Pair #080f1b sky, #1b334c glass, #74ead7 selection and #ffa570 error in tabular Geist. A compact error track shows the selected day against the largest gap for that model. Honor reduced motion and retain direct keyboard access.

## Investigating a miss

The DC illustration frames the observed count against the forecast for one date. The selected date feeds the 15-day plot, model preview, uncertainty band, error strip, terrain and ledger. The chart uses a single height scale across test dates. Each band uses the radius fixed on validation. The observed weather category changes only the illustration and caption.

The existing linear fit returns its centered, scaled feature values multiplied by their fitted coefficients. The API groups the products into trend, season, holiday and weekday, latest count, four weekly lags and rolling history. A one-week lead can put the same observation into two inputs. These terms explain the arithmetic of one fit and cannot isolate causal effects. No second model is trained for explanation. Registered and casual counts enter the ledger only after predictions. Automated checks reconstruct predictions across the six settings and reconcile observed counts with the source.

## Studio pass

Make a day change look like pulling a strip of exposures through a camera. Move the 15-day window in the chosen direction and keep the time strip registered. Remove competing borders, preserve stillness during automatic playback and keep the observed skyline decorative. Use existing native controls, local assets and the same action from touch and keyboard. Keep the target readable if an effect is cancelled. Reduced motion shows the final state directly.

Previous date and Next date move the plotted exposures by one slot. A long jump travels up to three slots. The dates and target line stay in place.
