# Project 2, Algorithm Solution to some Healthcare related issue

## Usage
1. Clone the repository
```shell
git clone https://github.com/alexphanna/transplanter
```
2. Start backend
```shell
cd backend
# install dependencies here
python -m uvicorn app.main:app --reload
```
3. Start frontend
```shell
cd ../frontend
npm install
npx vite
```


## Rough Idea

A system that will allow hospital admins to input the weights of criteria when prioritizing organ recipients.
The system would then use an algorithm to turn the criteria weights into a prioritized list of potential recipients.

## Possible Criteria

- Recipient Age: this may determine the likelihood of successful transplant (too young or too old may have issues).
- Recipient Life Expectancy without transplant: is the organ needed?
- Expected Donor Organ Life: will this organ live another 60 years with the recipient or 5.
- Recipient's support network: does the recipient have people who can help during recovery?
- Time on waitlist: how long has this recipient been waiting for an organ?

## Project Questions

- Should we track by organ, or assume entire system is for one organ?
- Should we worry about donor-recipient matching blood types and different markers?
- Do we want the scope to be a hospital or a hospital network?
- How should weight be quantized? Percentage? I'm thinking just some arbitrary decimal point value.
  - This allows for new criteria to be added without rebalancing existing numbers.
  - We'd basically be calculating percentage on the backend.
    - Example:
      - Criteria1 | Recipient Age | 4.0
      - Criteria2 | Recipient Need | 10.0
      - Criteria3 | Recipient Support | 8.0
    - The problem I see with this is admins not having a benchmark to start with, Why is Age 4.0?
      - But I also think this is the beauty of this approach: it doesn't matter age is 4.0
        it just matters that Need is 2.5x age and Support is 2x age.

## Assumptions

- Frontend allows users to input recipient data
- Frontend allows admin users to manage criteria and weights
- Frontend allows users to request a list (maybe specify organ and biological markers pending Questions 1+2)
- Frontend allows users to investigate each row of the list to see the different criteria for a given recipient.
- Backend will store recipient data and criteria data.
- Backend will run some weighted sorting algorithm on the recipient list using the criteria data.

## Modularity

- We should assume that we're going to be building this for multiple different hospitals that may have
  different ways of doing things. How do we best accommodate their difference in metrics?
- We can build a modular system for metrics allowing administrators to perform operations on data
  to achieve their acquired metrics.
  - For example: Life Expectancy, Hospital1 = [100-age] ,Hospital2 = [110=age]
  - This allows 2 hospitals to calculate this metric 2 different ways from patient data.
- Alternatively we can just require them to use metrics already provided on patient data
  and assume patient data is structured the same way across all hospitals (the easiest implementation).
- Obvious tradeoffs are More Modular = Harder, Less Modular = Easier.
  - What's required for the project? Less Modular, extra time can be spent making it more modular.
  - We will be writing a very similar algorithm to a weighted scheduler (little bit different).
