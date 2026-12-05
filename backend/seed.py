import random
from datetime import date, timedelta

from app import database
from app.models import PatientIn

ORGANS = ["kidney", "liver", "heart", "lung", "pancreas", "intestine"]


def fake_patient(number):
    age = random.randint(18, 80)
    height_cm = random.randint(150, 195)
    # pick a bmi first so the height and weight make sense together
    bmi = random.uniform(17, 41)
    return PatientIn(
        name=f"Test Patient {number}",
        gender=random.choice(["female", "male", "other"]),
        age=age,
        height_cm=height_cm,
        weight_kg=round(bmi * (height_cm / 100) ** 2, 1),
        organ_needed=random.choice(ORGANS),
        blood_type=random.choice(["O", "A", "B", "AB"]),
        life_expectancy_years=random.randint(0, 95 - age),
        need_months=random.randint(0, 72),
        support=random.randint(0, 10),
        listed_date=date.today() - timedelta(days=random.randint(0, 2000)),
    )


if __name__ == "__main__":
    # same seed every time so we all get the same patients
    random.seed(463)
    database.init_db()
    with database.connect() as db:
        if database.list_patients(db):
            print("there are already patients, nothing added")
        else:
            for number in range(1, 61):
                database.create_patient(db, fake_patient(number))
            print("added 60 fake patients")
