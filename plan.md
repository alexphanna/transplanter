This will serve as a notepad for work on the project.

## What we need

- Patient Data
- Hospital Data
- Algorithm to supply Ordered Patient List

### Patient Data

Note: this should probably hold any metric a hospital would want to weigh

- Age
- Gender
- Weight
- Height
- Need: Their need for the organ to survive
- Support: Maybe a 0-10 predefined scale of patient's support network
- Waitlist: How long has the patient been on the transplant registry

### Thoughts

- When writing out Patien Data, I'm thinking about the difficulty in measuring the
  different in criteria values. For example different in Patient.weight could be in
  the hundreds while Patient.support is a predefined list of 0-10 so max difference is 10.
  - How do we want to normalize data?
    - We can make everything a 0-10 scale based on predefined hospital data, for example
      weight becomes BMI with a sliding window like the standard categories.
  - Once data is normalized we apply weights to the different in data and
    aggregate to a Transplant Value. Highest wins.
