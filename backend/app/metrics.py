from .models import Criterion

# standard healthy bmi range
BMI_LOW = 18.5
BMI_HIGH = 25


def make(metric, name, unit, weight, zero_at, ten_at):
    return Criterion(
        metric=metric, name=name, unit=unit, enabled=True,
        weight=weight, zero_at=zero_at, ten_at=ten_at,
    )


# starting values for a new hospital, these are made up and not medical advice
DEFAULT_CRITERIA = [
    make("need_months", "Need for transplant", "months without transplant", 10, 60, 1),
    make("support", "Support network", "0-10 scale", 8, 1, 10),
    make("life_expectancy_years", "Life expectancy", "years with transplant", 6, 1, 60),
    make("waitlist_days", "Time on waitlist", "days", 5, 30, 1825),
    make("bmi_distance", "Distance from healthy BMI", "BMI points", 3, 15, 0),
]


# too low and too high are both bad for bmi, so we use how far it is from healthy
def bmi_distance(patient):
    bmi = patient.weight_kg / (patient.height_cm / 100) ** 2
    return max(BMI_LOW - bmi, bmi - BMI_HIGH, 0)


def get_value(patient, metric, today):
    if metric == "bmi_distance":
        return bmi_distance(patient)
    if metric == "waitlist_days":
        return max((today - patient.listed_date).days, 0)
    return getattr(patient, metric)
