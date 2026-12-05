from contextlib import asynccontextmanager
from datetime import date

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from . import database
from .models import (
    BloodType, Criterion, CriterionIn, MetricKey, Organ, Patient, PatientIn, RankedPatient,
)
from .ranking import NoCriteriaError, rank_patients


@asynccontextmanager
async def lifespan(app):
    database.init_db()
    yield


app = FastAPI(title="Transplanter", lifespan=lifespan)

# lets the frontend call us from any local port
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)


# doctor tab

@app.get("/patients", tags=["doctor"])
def list_patients() -> list[Patient]:
    with database.connect() as db:
        return database.list_patients(db)


@app.post("/patients", status_code=201, tags=["doctor"])
def create_patient(patient: PatientIn) -> Patient:
    with database.connect() as db:
        return database.create_patient(db, patient)


@app.get("/patients/{patient_id}", tags=["doctor"])
def get_patient(patient_id: int) -> Patient:
    with database.connect() as db:
        patient = database.get_patient(db, patient_id)
    if patient is None:
        raise HTTPException(404, "Patient not found")
    return patient


@app.put("/patients/{patient_id}", tags=["doctor"])
def update_patient(patient_id: int, patient: PatientIn) -> Patient:
    with database.connect() as db:
        updated = database.update_patient(db, patient_id, patient)
    if updated is None:
        raise HTTPException(404, "Patient not found")
    return updated


@app.delete("/patients/{patient_id}", status_code=204, tags=["doctor"])
def delete_patient(patient_id: int) -> None:
    with database.connect() as db:
        deleted = database.delete_patient(db, patient_id)
    if not deleted:
        raise HTTPException(404, "Patient not found")


# admin tab

@app.get("/criteria", tags=["admin"])
def list_criteria() -> list[Criterion]:
    with database.connect() as db:
        return database.list_criteria(db)


@app.put("/criteria/{metric}", tags=["admin"])
def update_criterion(metric: MetricKey, criterion: CriterionIn) -> Criterion:
    with database.connect() as db:
        return database.update_criterion(db, metric, criterion)


# run this when a new organ comes in, blood_type is the donor's

@app.get("/rankings", tags=["rankings"])
def get_rankings(
    organ: Organ, blood_type: BloodType, limit: int | None = Query(default=None, ge=1)
) -> list[RankedPatient]:
    with database.connect() as db:
        patients = database.list_patients(db)
        criteria = database.list_criteria(db)
    try:
        ranked = rank_patients(patients, criteria, organ, blood_type, date.today())
    except NoCriteriaError as error:
        raise HTTPException(409, str(error))
    # limit only trims the output, everyone still gets compared
    return ranked[:limit]
