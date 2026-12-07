# Transplanter: Ranking Organ Transplant Recipients

[Demo Video](https://psu.mediaspace.kaltura.com/media/t/1_jeibixa5)

## 1. Description of the Project

When a donor organ becomes available, a hospital has to decide which waiting patient gets it. Transplanter is a web app that helps make that decision in a clear and repeatable way.

The objectives are:

- Let **doctors** look up a ranked list of patients for an incoming organ.
- Let **hospital admins** choose which patient data matters and how much (the weights).
- Only rank patients who can actually receive the organ (right organ, compatible blood type).
- Turn different kinds of data (months, years, a 0-10 scale, days) into one fair score.
- Rank patients with a head-to-head algorithm, where every patient is compared against every other patient.
- Show why each patient got their rank, including a step-by-step visual of the algorithm.

The app has a Python backend (FastAPI and SQLite) that stores data and runs the algorithm, and a TypeScript frontend with two tabs: Admin and Doctor.

## 2. Significance of the Project

**Why it matters.** There are far more people waiting for organs than there are organs. Deciding who gets one is a life-or-death choice, so it should be consistent and easy to explain. A ranking that a hospital can set up, check, and explain is more fair than a decision made case by case.

**What is new about our approach:**

- **Hospitals set the rules, not the code.** Each hospital picks its own weights and its own score cutoffs. Two hospitals can value things differently without anyone changing the program.
- **Weights are relative.** An admin doesn't need to make weights add up to 100%. If need has weight 10 and support has weight 5, need simply counts twice as much. New criteria can be added without rebalancing the others.
- **Head-to-head comparison.** Instead of only giving each patient a score, we compare every pair of patients. That makes results easy to explain: "Patient A is ahead of the average patient by 2.3 points, mostly because of need."
- **Transparency.** Every ranking includes a breakdown per criterion, and the Doctor tab can animate the whole algorithm.

## 3. Code Structure

```
transplanter/
|-- backend/                         Python, FastAPI
|   |-- app/
|   |   |-- models.py                data shapes and input checks (patients, criteria, results)
|   |   |-- metrics.py               default criteria and how to read each value from a patient
|   |   |-- ranking.py               the algorithm: filter, normalize, head to head, sort
|   |   |-- database.py              SQLite storage for patients and criteria
|   |   |-- main.py                  web API routes for the frontend
|   |-- seed.py                      adds 60 fake patients for testing
|   |-- requirements.txt
|-- frontend/                        TypeScript, Vite
|   |-- index.html, src/admin.ts     Admin tab: a weight slider for each criterion
|   |-- doctor.html, src/doctor.ts   Doctor tab: pick organ and blood type, see ranked patients
|   |-- src/visualize.ts             step-by-step visual of the algorithm
|   |-- src/visualize.css            styles for the visual
|   |-- src/types.ts, util.ts, style.css
```

**How the pieces connect:**

1. An admin moves a slider. The frontend sends `PUT /criteria/{metric}` and the backend saves the new weight.
2. A doctor picks an organ and the donor's blood type. The frontend calls `GET /rankings?organ=kidney&blood_type=O`.
3. `main.py` loads patients and criteria from `database.py` and calls `rank_patients` in `ranking.py`.
4. The ranked list comes back as JSON with a rank, a transplant value, the patient, and a per-criterion breakdown.

`ranking.py` doesn't know about the web or the database. It takes plain lists and returns plain results, which makes it easy to test on its own.

**Patient data** (entered by doctors): name, gender, age, height, weight, organ needed, blood type, life expectancy with a transplant (years), how long they can last without one (months), support network (0-10), and date added to the waitlist.

**Criteria** (set by admins). There are five; each can be turned on or off and given a weight:

| Criterion                 | Comes from                       | Better when |
| ------------------------- | -------------------------------- | ----------- |
| Need for transplant       | months they can last without one | lower       |
| Support network           | 0-10 rating                      | higher      |
| Life expectancy           | years expected with a transplant | higher      |
| Time on waitlist          | days since listed                | higher      |
| Distance from healthy BMI | how far BMI is outside 18.5-25   | lower       |

Age, height and weight aren't criteria on their own, because none of them is simply "better" in one direction. BMI combines height and weight, and we measure its distance from the healthy range so it does have one direction.

## 4. Description of Algorithms

### Problem definition

**Input:**

- A list of patients, each with the data above.
- A list of criteria, each with `enabled`, `weight`, `zero_at` and `ten_at`.
- The organ that came in, and the donor's blood type.

**Output:**

- An ordered list of the patients who can receive the organ, from highest priority to lowest.
- For each patient: rank, transplant value, and a breakdown showing each criterion's score and how much it added or took away.

### Algorithm design

**Step 1: Filter.** Keep only patients who need this organ and whose blood type can receive the donor's. O donates to everyone, A to A and AB, B to B and AB, and AB only to AB. Blood type is a hard rule, not a weight, because no score can make an incompatible organ work.

**Step 2: Normalize.** Each criterion has two cutoffs set by the admin:

- `zero_at`: where the score becomes 0
- `ten_at`: where the score becomes 10

Values past `zero_at` get 0, and values past `ten_at` get 10. Scores 1 to 9 split the space between the two cutoffs into equal parts:

```
steps = (value - zero_at) * 9 / (ten_at - zero_at)
score = 0             if steps < 0
        10            if steps >= 9
        floor(steps)+1  otherwise
```

If lower is better (like months left), the admin sets `zero_at` higher than `ten_at`, and the same formula works.

**Step 3: Head to head.** For every pair of patients A and B, and every criterion c, compute `score_A[c] - score_B[c]` and add it to A's running total for c. Since B vs A is just the negative of A vs B, each pair is only looked at once, and B's total gets the negative.

**Step 4: Transplant value.** For each patient and criterion:

```
avg_difference = total[c] / (number of other patients)
contribution   = avg_difference * weight[c] / sum of all weights
transplant value = sum of the contributions
```

The value is between -10 and +10. Positive means the patient beats the average opponent and negative means they lose to them.

**Step 5: Sort.** Sort by transplant value, highest first. Ties go to whoever has been on the waitlist longest, then to the lower patient id, so the order is always the same. Sorting uses an exact fraction of the value, so tiny float rounding errors can't split a real tie (see section 5).

### Time complexity

Let n be the number of patients and c the number of criteria.

| Step             | Time                                                 |
| ---------------- | ---------------------------------------------------- |
| Filter           | O(n)                                                 |
| Normalize        | O(n \* c)                                            |
| Head to head     | O(n^2 \* c), with n(n-1)/2 pairs and c criteria each |
| Transplant value | O(n \* c)                                            |
| Sort             | O(n log n)                                           |
| **Total**        | **O(n^2 \* c)**                                      |

Extra memory is O(n \* c) for the scores and totals. We don't store the full n x n grid, only each patient's running totals.

**A useful fact.** Let S be a patient's weighted score sum. A patient's head-to-head total is `n * S - (sum of everyone's S)`, and that last part is the same for every patient. So head to head always gives the same order as simply sorting by S, which only takes O(n \* c + n log n). The head-to-head version costs more time, but the result explains itself: each number means "how far ahead of the other patients this person is". We confirm the two orders match in section 5.

## 5. Verification of Algorithms

### Manual verification with toy examples

**Example 1: normalize (life expectancy, `zero_at` = 1, `ten_at` = 60).** Each score from 1 to 9 covers 59 / 9 = about 6.56 years.

| Years | steps = (years - 1) \* 9 / 59 | Score |
| ----- | ----------------------------- | ----- |
| 0     | -0.15                         | 0     |
| 1     | 0                             | 1     |
| 7.5   | 0.99                          | 1     |
| 7.6   | 1.007                         | 2     |
| 30    | 4.42                          | 5     |
| 59.9  | 8.98                          | 9     |
| 60    | 9                             | 10    |

**Example 2: normalize when lower is better (need, `zero_at` = 60 months, `ten_at` = 1 month).** 30 months gives steps = (30 - 60) \* 9 / (1 - 60) = 4.58, so the score is 5. 6 months gives steps = 8.24, so the score is 9.

**Example 3: head to head with one criterion.** Three patients score 8, 5 and 2.

|     | vs 8 | vs 5 | vs 2 | Total  |
| --- | ---- | ---- | ---- | ------ |
| 8   | -    | +3   | +6   | **+9** |
| 5   | -3   | -    | +3   | **0**  |
| 2   | -6   | -3   | -    | **-9** |

The totals add up to 0, because every point one patient gains is a point another patient loses.

**Example 4: full ranking with two criteria.** Support has weight 3 and need has weight 1, so the shares are 3/4 and 1/4.

| Patient | Support | Support score | Need (months) | Need score |
| ------- | ------- | ------------- | ------------- | ---------- |
| P1      | 8       | 8             | 60            | 1          |
| P2      | 2       | 2             | 1             | 10         |
| P3      | 5       | 5             | 60            | 1          |

P1:

- Support: (8-2) + (8-5) = 9, averaged over 2 opponents = 4.5
- Need: (1-10) + (1-1) = -9, averaged = -4.5
- Value: 4.5 _3/4 + (-4.5)_ 1/4 = **+2.25**

P2:

- Support: (2-8) + (2-5) = -9, averaged = -4.5
- Need: 9 + 9 = 18, averaged = 9
- Value: -4.5 _3/4 + 9_ 1/4 = **-1.125**

P3:

- Support: (5-8) + (5-2) = 0
- Need: 0 + (1-10) = -9, averaged = -4.5
- Value: 0 + (-4.5) \* 1/4 = **-1.125**

The ranking is P1, then P2 and P3 tied. All three were listed on the same day, so the tie goes to the lower id: **P1, P2, P3**.

**Example 5: blood type.** With one patient of each type and an A donor, only the A and AB patients should be ranked.

### Verification through code execution

We wrote a short verification script that imports the real backend code (`ranking.py`) and runs it on the examples above, plus some extra checks:

| Check                                                                                    | Result       |
| ---------------------------------------------------------------------------------------- | ------------ |
| Normalize matches Examples 1 and 2                                                       | PASS         |
| Support 0-10 maps to itself                                                              | PASS         |
| Head to head gives +9, 0, -9 and adds to 0 (Example 3)                                   | PASS         |
| Values +2.25, -1.125, -1.125 and order P1, P2, P3 (Example 4)                            | PASS         |
| Blood type filter for all 4 donor types (Example 5)                                      | PASS         |
| Same order as a plain weighted sum in 50 random cases (5 to 80 patients, random weights) | PASS         |
| Adding a patient doesn't change the order of the others                                  | PASS         |
| **Total**                                                                                | **13 of 13** |

**Verification found a real bug.** The first run passed only 49 of the 50 random cases. In the failing case, two patients had exactly the same weighted sum, so they should have tied, with the tie going to the patient listed earlier. Both values were really 0.0234375, but float rounding made them come out as 0.023438 and 0.023437, so the wrong patient ranked first. We fixed it by sorting on an exact fraction instead of a rounded decimal, and all 50 cases now pass.

We also tested the app as a whole: we started the backend and frontend, picked an organ and a blood type in the Doctor tab, and checked the visual's final order against the ranked table.

## 6. Execution Results and Analysis

### Results

**Running time.** All patients need a kidney and all can receive it, using the default weights and 5 criteria:

| Patients | Pairs compared | Seconds | Time vs. previous row |
| -------- | -------------- | ------- | --------------------- |
| 100      | 4,950          | 0.005   | -                     |
| 250      | 31,125         | 0.028   | 5.2x                  |
| 500      | 124,750        | 0.093   | 3.3x                  |
| 1,000    | 499,500        | 0.335   | 3.6x                  |
| 2,000    | 1,999,000      | 1.269   | 3.8x                  |

Doubling the patients takes about 4x as long, which is what O(n^2) predicts.

**Ranking 60 fake patients for a kidney from an O donor** (default weights: need 10, support 8, life expectancy 6, waitlist 5, BMI 3). 16 of the 60 patients need a kidney, and all 16 can take an O kidney.

| Rank | Patient | Value | Need (months) | Support | Life exp. (years) | Days waiting |
| ---- | ------- | ----- | ------------- | ------- | ----------------- | ------------ |
| 1    | 55      | +2.86 | 4             | 0       | 45                | 1892         |
| 2    | 48      | +1.73 | 1             | 5       | 11                | 681          |
| 3    | 9       | +1.13 | 54            | 7       | 27                | 1429         |
| 4    | 50      | +1.06 | 56            | 9       | 39                | 1427         |
| 5    | 24      | +0.96 | 1             | 4       | 1                 | 110          |

Values range from -2.20 to +2.86 and add up to 0.

**Same patients, only need counted (weight on need only):**

| Rank | Patient | Need (months) | Rank with default weights |
| ---- | ------- | ------------- | ------------------------- |
| 1    | 48      | 1             | 2                         |
| 2    | 24      | 1             | 5                         |
| 3    | 55      | 4             | 1                         |
| 4    | 17      | 20            | 11                        |
| 5    | 15      | 22            | 6                         |

Changing the weights clearly changes who comes first, which shows the admin settings work as intended.

**The visual.** Steps 3 and 4 in the Doctor tab:

![Step 3: the head-to-head grid filling in](images/visual-step3.png)

![Step 4: rows sorted by transplant value](images/visual-step4.png)

In step 4 the grid becomes blue in the top right and red in the bottom left. Patients at the top are ahead of almost everyone, and patients at the bottom are behind almost everyone.

### Effectiveness

- Only compatible patients are ranked, every time (blood type checks pass for all four donor types).
- The ranking follows the hospital's settings. Weighting only need puts the most urgent patients (1 month left) at the top.
- Results are consistent: the same data always gives the same order, and ties are settled by waitlist time.
- Results are explainable. The breakdown shows exactly which criteria helped or hurt each patient, and the visual shows the comparisons happening.
- It is fast enough for real use. A single hospital's waitlist for one organ is usually in the hundreds, which takes well under a second.

### Strengths

- Hospitals control the weights and cutoffs without changing code.
- Relative weights are easy to set: they only need to make sense compared with each other.
- Every result can be explained, by criterion and by pair of patients.
- Data with different units all ends up on the same 0-10 scale.
- Hard rules (organ and blood type) are kept separate from soft priorities (weights).

### Weaknesses

- **Slower than needed.** Head to head is O(n^2), but a weighted sum gives the same order in O(n log n). At 2,000 patients it takes about 1.3 seconds where a weighted sum would be almost instant.
- **Values depend on who else is in the list.** Adding one strong patient lowered the old #1's value from +2.86 to +2.47, even though the order of the others didn't change. A value only means something within its own list.
- **Strong scores can hide weak ones.** Patient 55 ranked first with a support score of 0, because the other criteria made up for it. Whether that's acceptable depends on the hospital's weights.
- **Scores have only 11 levels.** Using only need gave 9 ties between neighbours in a list of 16. Ties are settled fairly by waitlist time, but finer differences inside one score band are lost.
- **Simplified medicine.** Real matching also uses tissue typing (HLA), antibodies, organ size and distance. This project only uses blood type.

### Implications for the operational scenario

- A hospital would run the ranking each time an organ arrives, so values changing with the list isn't a problem in practice. The list is always made fresh for that organ.
- Admins need to choose weights carefully and write down why, since the weights decide the outcome. The breakdown makes those decisions easy to review.
- For a single hospital's waitlist the speed is fine. A large national registry with tens of thousands of patients should use the weighted-sum version, which gives the same order much faster.
- This is a decision support tool, not a replacement for doctors. It gives a clear, consistent starting point that people can check and explain.
- Before real use, the app would need logins (right now anyone can use either tab), an audit log of weight changes, and more medical matching rules.

## 7. Conclusions

**Findings.** We built a working web app that filters patients by organ and blood type, puts their data on a 0-10 scale using hospital settings, and ranks them by comparing every pair. The results are correct on hand-checked examples, always agree with a weighted sum, and run in under half a second for 1,000 patients.

**Challenges:**

- **Comparing different kinds of data.** Weight in kilograms and support on a 0-10 scale can't be compared directly. Normalizing everything to 0-10 with admin cutoffs solved this.
- **Data that isn't better in one direction.** Age and BMI are bad when too low and when too high. We removed age as a criterion and changed BMI to "distance from the healthy range".
- **Floating point ties.** Testing found that rounding could break a real tie. Sorting on an exact fraction fixed it.
- **Working as a team.** The backend and frontend were built separately, so we agreed on the API (routes and JSON shapes) early and kept to it.

**Course learning applied:**

- **Complexity analysis.** We worked out O(n^2 \* c) for head to head and confirmed it by timing: doubling n gives about 4x the time.
- **Algorithm design.** We used the antisymmetry of comparisons (A vs B = -(B vs A)) to look at each pair once, halving the work.
- **Problem reduction.** We showed head to head reduces to sorting by a weighted sum, which explains why the orders always match and points to an O(n log n) alternative.
- **Sorting and stable tie-breaking.** A clear tie-break order makes the output deterministic.
- **Verification.** Hand-worked toy examples, then the same examples run through the real code, then random tests against a simpler reference. The random tests caught the floating-point bug.
- **Algorithm visualization.** Like the algorithm visualizers from class, the Doctor tab animates each step so users can see the algorithm at work.

## 8. AI Disclosure
- No AI was used for this assignment.
