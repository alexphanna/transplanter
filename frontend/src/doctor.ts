import axios from "axios";
import type { RankedPatient, Organ, BloodType } from "./types";
import { titleCase } from "./util";

const BACKEND_URL: string = "http://localhost:8000";

// add patient info to the newPatientContainer div
const form = document.getElementById("form");
if (form) {
    var currentOrgan: Organ | undefined = undefined;
    var currentBloodType: BloodType | undefined = undefined;

    var radioButtonContainer = document.createElement("div");
    radioButtonContainer.classList.add("radioButtonContainer");

    var organLabel = document.createElement("h2");
    organLabel.textContent = "Organ";
    form.appendChild(organLabel);

    for (const organ of ["heart", "liver", "kidney", "lung", "pancreas", "intestine"] as Organ[]) {
        const row = document.createElement("div");
        row.classList.add("row");

        const input = document.createElement("input");
        input.type = "radio";
        input.name = "organ";
        input.value = organ;

        const label = document.createElement("label");
        label.textContent = titleCase(organ);

        row.appendChild(input);
        row.appendChild(label);
        radioButtonContainer.appendChild(row);

        input.addEventListener("change", () => {
            currentOrgan = organ;
            if (currentBloodType) {
                updatePotentialPatients(organ, currentBloodType);
            }
        });
    }

    form.appendChild(radioButtonContainer);

    radioButtonContainer = document.createElement("div");
    radioButtonContainer.classList.add("radioButtonContainer");

    var bloodTypeLabel = document.createElement("h2");
    bloodTypeLabel.textContent = "Blood Type";
    form.appendChild(bloodTypeLabel);

    for (const bloodType of ["A", "B", "AB", "O"] as BloodType[]) {
        const row = document.createElement("div");
        row.classList.add("row");

        const input = document.createElement("input");
        input.type = "radio";
        input.name = "bloodType";
        input.value = bloodType;

        const label = document.createElement("label");
        label.textContent = bloodType;
        form.appendChild(label);

        row.appendChild(input);
        row.appendChild(label);
        radioButtonContainer.appendChild(row);

        input.addEventListener("change", () => {
            currentBloodType = bloodType;
            if (currentOrgan) {
                updatePotentialPatients(currentOrgan, bloodType);
            }
        });
    }

    form.appendChild(radioButtonContainer);
}

function updatePotentialPatients(organ: Organ = "heart", bloodType: BloodType = "A") {
    const potentialPatientsContainer = document.getElementById("potentialPatientsContainer");
    if (potentialPatientsContainer) {
        potentialPatientsContainer.innerHTML = ""; // clear previous content
        potentialPatientsContainer.appendChild(document.createElement("h2")).textContent = "Ranked Patients";
        axios.get<RankedPatient[]>(`${BACKEND_URL}/rankings`, {
            params: {
                organ: organ,
                blood_type: bloodType,
                limit: 10
            }
        }).then(response => {
            const table = document.createElement("table");
            const headerRow = document.createElement("tr");
            headerRow.appendChild(document.createElement("th")).textContent = "rank";
            for (const key of Object.keys(response.data[0].patient)) {
                const th = document.createElement("th");
                th.textContent = key;
                headerRow.appendChild(th);
            }
            table.appendChild(headerRow);
            for (const rankedPatient of response.data) {
                const row = document.createElement("tr");
                row.appendChild(document.createElement("td")).textContent = rankedPatient.rank.toString();
                for (const value of Object.values(rankedPatient.patient)) {
                    const td = document.createElement("td");
                    td.textContent = value.toString();
                    row.appendChild(td);
                }
                table.appendChild(row);
            }
            potentialPatientsContainer.appendChild(table);
        }).catch(error => {
            console.error("Error fetching potential patients:", error);
        });
    }
}