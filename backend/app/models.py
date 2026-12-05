from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

Organ = Literal["kidney", "liver", "heart", "lung", "pancreas", "intestine"]
BloodType = Literal["A", "B", "AB", "O"]

# the patient data an admin can choose to weigh
# each one has to be better in one direction, so no age, height, weight or gender
MetricKey = Literal[
    "need_months", "support", "life_expectancy_years", "waitlist_days", "bmi_distance"
]


class Model(BaseModel):
    # python's json parser lets NaN and Infinity through, which would break the math
    model_config = ConfigDict(allow_inf_nan=False)


# patient data, entered by doctors

class PatientIn(Model):
    name: str = Field(min_length=1)
    gender: Literal["female", "male", "other"]
    age: int = Field(ge=0, le=120)
    height_cm: float = Field(ge=20, le=280)
    weight_kg: float = Field(ge=0.3, le=700)
    organ_needed: Organ
    blood_type: BloodType
    life_expectancy_years: float = Field(ge=0, le=120)  # years left with a transplant
    need_months: float = Field(ge=0, le=1440)  # how long they can last without one
    support: int = Field(ge=0, le=10)
    listed_date: date

    @field_validator("listed_date")
    @classmethod
    def check_listed_date(cls, value):
        if value > date.today():
            raise ValueError("listed_date cannot be in the future")
        return value


class Patient(PatientIn):
    id: int


# criteria, managed by hospital admins

# zero_at and ten_at are where the open ended 0 and 10 categories start
# ex: life expectancy with zero_at 1 and ten_at 60 gives under 1 year a 0 and 60+ a 10
# if less is better (like need_months) then zero_at is the bigger number
class CriterionIn(Model):
    enabled: bool
    weight: float = Field(ge=0, le=1000)
    zero_at: float = Field(ge=0, le=100000)
    ten_at: float = Field(ge=0, le=100000)

    @model_validator(mode="after")
    def check_cutoffs(self):
        if self.zero_at == self.ten_at:
            raise ValueError("zero_at and ten_at must be different")
        return self


class Criterion(CriterionIn):
    metric: MetricKey
    name: str
    unit: str


# ranking results

class BreakdownItem(Model):
    metric: MetricKey
    name: str
    raw_value: float
    normalized: int
    avg_difference: float  # average normalized lead over the other patients, can be negative
    contribution: float  # avg_difference times this criterion's share of the weight


# transplant_value is the sum of the contributions, highest wins
class RankedPatient(Model):
    rank: int
    transplant_value: float
    patient: Patient
    breakdown: list[BreakdownItem]
