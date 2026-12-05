from .metrics import get_value
from .models import BreakdownItem, RankedPatient

# donor blood type -> who can receive it
CAN_RECEIVE = {
    "O": ["O", "A", "B", "AB"],
    "A": ["A", "AB"],
    "B": ["B", "AB"],
    "AB": ["AB"],
}


class NoCriteriaError(Exception):
    pass


# turns a raw value into a 0-10 category
# 0 and 10 are open ended, 1-9 split the space between zero_at and ten_at equally
def normalize(value, zero_at, ten_at):
    # how many categories past zero_at we are
    # when less is better both sides are negative, so it still comes out positive
    steps = (value - zero_at) * 9 / (ten_at - zero_at)
    if steps < 0:
        return 0
    if steps >= 9:
        return 10
    return int(steps) + 1


# compares every patient against every other patient, O(n^2 * c)
# returns totals[i][c], patient i's summed lead over everyone else on criterion c
def head_to_head(scores):
    n = len(scores)
    totals = [[0] * len(row) for row in scores]
    for i in range(n):
        # A vs B is just the negative of B vs A, so each pair only needs one look
        for j in range(i + 1, n):
            for c in range(len(scores[i])):
                diff = scores[i][c] - scores[j][c]
                totals[i][c] += diff
                totals[j][c] -= diff
    return totals


def rank_patients(patients, criteria, organ, donor_blood_type, today):
    criteria = [c for c in criteria if c.enabled and c.weight > 0]
    if not criteria:
        raise NoCriteriaError("Enable at least one criterion with a weight above 0")
    total_weight = sum(c.weight for c in criteria)

    # only patients who could actually take this organ get compared
    matches = [
        p for p in patients
        if p.organ_needed == organ and p.blood_type in CAN_RECEIVE[donor_blood_type]
    ]

    values = [[get_value(p, c.metric, today) for c in criteria] for p in matches]
    scores = [
        [normalize(value, c.zero_at, c.ten_at) for value, c in zip(row, criteria)]
        for row in values
    ]
    totals = head_to_head(scores)

    # averaging keeps the values between -10 and 10 no matter how many patients there are
    opponents = max(len(matches) - 1, 1)

    results = []
    for i, patient in enumerate(matches):
        transplant_value = 0
        breakdown = []
        for c, criterion in enumerate(criteria):
            avg_difference = totals[i][c] / opponents
            # the weight is the same for every pair, so we can apply it once at the end
            contribution = avg_difference * criterion.weight / total_weight
            transplant_value += contribution
            breakdown.append(BreakdownItem(
                metric=criterion.metric,
                name=criterion.name,
                raw_value=round(values[i][c], 2),
                normalized=scores[i][c],
                avg_difference=round(avg_difference, 4),
                contribution=round(contribution, 4),
            ))
        # rounding so tiny float errors don't break real ties
        results.append((round(transplant_value, 6), patient, breakdown))

    # highest value first, ties go to whoever was listed first
    results.sort(key=lambda r: (-r[0], r[1].listed_date, r[1].id))
    return [
        RankedPatient(rank=rank, transplant_value=value, patient=patient, breakdown=breakdown)
        for rank, (value, patient, breakdown) in enumerate(results, start=1)
    ]
