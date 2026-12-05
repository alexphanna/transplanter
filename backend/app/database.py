import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from .metrics import DEFAULT_CRITERIA
from .models import Criterion, Patient, PatientIn

DEFAULT_PATH = Path(__file__).resolve().parent.parent / "transplanter.db"

# column names come from the model, never from user input, so they're safe to put in the sql
PATIENT_FIELDS = list(PatientIn.model_fields)


# commits if everything worked, rolls back if not, and always closes
@contextmanager
def connect():
    db = sqlite3.connect(os.environ.get("TRANSPLANTER_DB", DEFAULT_PATH))
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def init_db():
    with connect() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS patients (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                gender TEXT NOT NULL,
                age INTEGER NOT NULL,
                height_cm REAL NOT NULL,
                weight_kg REAL NOT NULL,
                organ_needed TEXT NOT NULL,
                blood_type TEXT NOT NULL,
                life_expectancy_years REAL NOT NULL,
                need_months REAL NOT NULL,
                support INTEGER NOT NULL,
                listed_date TEXT NOT NULL
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS criteria (
                metric TEXT PRIMARY KEY,
                enabled INTEGER NOT NULL,
                weight REAL NOT NULL,
                zero_at REAL NOT NULL,
                ten_at REAL NOT NULL
            )
        """)
        # ignore skips rows that already exist, so admin changes survive a restart
        for c in DEFAULT_CRITERIA:
            db.execute(
                "INSERT OR IGNORE INTO criteria VALUES (?, ?, ?, ?, ?)",
                (c.metric, c.enabled, c.weight, c.zero_at, c.ten_at),
            )


# patients

def list_patients(db):
    return [Patient(**row) for row in db.execute("SELECT * FROM patients ORDER BY id")]


def get_patient(db, patient_id):
    row = db.execute("SELECT * FROM patients WHERE id = ?", (patient_id,)).fetchone()
    return Patient(**row) if row else None


def create_patient(db, patient):
    columns = ", ".join(PATIENT_FIELDS)
    placeholders = ", ".join(f":{field}" for field in PATIENT_FIELDS)
    cursor = db.execute(
        f"INSERT INTO patients ({columns}) VALUES ({placeholders})",
        patient.model_dump(mode="json"),
    )
    return get_patient(db, cursor.lastrowid)


def update_patient(db, patient_id, patient):
    assignments = ", ".join(f"{field} = :{field}" for field in PATIENT_FIELDS)
    db.execute(
        f"UPDATE patients SET {assignments} WHERE id = :id",
        {**patient.model_dump(mode="json"), "id": patient_id},
    )
    return get_patient(db, patient_id)


def delete_patient(db, patient_id):
    return db.execute("DELETE FROM patients WHERE id = ?", (patient_id,)).rowcount > 0


# criteria

# names and units live in the code, only the admin's settings are stored
def list_criteria(db):
    saved = {row["metric"]: row for row in db.execute("SELECT * FROM criteria")}
    return [
        Criterion(**{**default.model_dump(), **saved[default.metric]})
        for default in DEFAULT_CRITERIA
    ]


def update_criterion(db, metric, criterion):
    db.execute(
        "UPDATE criteria SET enabled = ?, weight = ?, zero_at = ?, ten_at = ? WHERE metric = ?",
        (criterion.enabled, criterion.weight, criterion.zero_at, criterion.ten_at, metric),
    )
    return next(c for c in list_criteria(db) if c.metric == metric)
