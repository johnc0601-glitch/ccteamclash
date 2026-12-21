# Office Model Lab

Commissioner-only route: /office/model-lab. The existing Teams → Matchup Predictor also includes the selected-match comparison. Both use the same active and confirmed-availability roster data, readiness gates, calibrated margin shrink and victory-probability curve as the current public roster model.

## Models (frozen 2026-12-20)

- Production: unchanged +8 roster-stage home CI.
- No home advantage: neutral counterfactual.
- League-wide research: +15 singles / +10 doubles.
- Conservative team-specific: shared deviations rounded from the strongly pooled contest-level candidate.
- Moderate team-specific: shared deviations rounded to one decimal from moderate pooling.

Home advantage applies only at a true home course according to the existing schedule classification. For a venue recorded neutral despite matching the scheduled team's listed home course (such as Castle Hayne), the lab flags the discrepancy and permits a manual venue override without changing the scheduled venue. The production formula is labeled a scenario in that case. An unknown team's individual bonus falls back to the uniform research bonus. The experimental roster-stage models use the same selected roster base strength for both 18-point halves, then average the resulting point shares and apply the official roster margin calibration. They do not assume future singles or doubles pairings or infer structural points. Projected scores use the calibrated signed margin, sum to 36, and omit automatic points and penalties.

## Research

The 2026-12-20 analysis reused pre-match CI facts across 53 matches (43 genuine home, 10 neutral; 1,252 rated contests). Home field was fit using CI on the contest-level logistic curve (singles distance 95, doubles distance 80; doubles CI = 75% stronger + 25% weaker). Individual deviations were shared across formats and regularized around the fixed +15/+10 contest baseline. Each team match was treated conservatively as ten effective observations across the two formats. Rolling validation left all contests of a match/round together; the current-season evaluation used only the first two seasons as training. These are retrospective results, not a prospective proof nor a direct validation of the roster approximation in the UI.

| Contest-level model | Rolling MAE (28 home matches) | Current-season holdout MAE (8 home matches) |
|---|---:|---:|
| No home advantage | 2.83 | 3.93 |
| Fixed +15/+10 | 2.50 | 2.93 |
| Conservative (prior SD 7.5 CI) | 2.54 | 2.81 |
| Moderate (prior SD 15 CI) | 2.64 | 2.65 |

The public model, matchup cards, Clash Challenge lines, CI calculations, and standings are not changed. CSV export records the selected matchup's live forecast for manual comparison; it is **not** an immutable server-side roster-lock snapshot. Future automated prospective scoring must use a separate experimental snapshot store, or explicitly filter the existing public snapshot reader by model version before writing experimental data.
