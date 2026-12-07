import axios from "axios";
import type { RankedPatient, Organ, BloodType } from "./types";
import { titleCase } from "./util";
import { showAlgorithm } from "./visualize";

const BACKEND_URL: string = "http://localhost:8000";

// whether to animate the algorithm above the ranked table
let showVisual = false;

// only the newest request gets to draw the table
let latestRequest = 0;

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

    // checkbox to watch the algorithm rank patients with the choices above
    const visualizeContainer = document.createElement("div");
    visualizeContainer.classList.add("radioButtonContainer", "row");
    visualizeContainer.style.justifyContent = "flex-start";

    const visualizeInput = document.createElement("input");
    visualizeInput.type = "checkbox";
    visualizeInput.id = "visualizeInput";

    const visualizeLabel = document.createElement("label");
    visualizeLabel.htmlFor = "visualizeInput";
    visualizeLabel.textContent = "Visualize the algorithm";

    visualizeContainer.appendChild(visualizeInput);
    visualizeContainer.appendChild(visualizeLabel);
    form.appendChild(visualizeContainer);

    visualizeInput.addEventListener("change", () => {
        showVisual = visualizeInput.checked;
        if (currentOrgan && currentBloodType) {
            updatePotentialPatients(currentOrgan, currentBloodType);
        }
    });
}

function updatePotentialPatients(organ: Organ = "heart", bloodType: BloodType = "A") {
    const potentialPatientsContainer = document.getElementById("potentialPatientsContainer");
    if (potentialPatientsContainer) {
        potentialPatientsContainer.innerHTML = ""; // clear previous content
        const request = ++latestRequest;
        potentialPatientsContainer.appendChild(document.createElement("h2")).textContent = "Ranked Patients";
        if (showVisual) {
            showAlgorithm(potentialPatientsContainer.appendChild(document.createElement("div")), organ, bloodType);
        }
        axios.get<RankedPatient[]>(`${BACKEND_URL}/rankings`, {
            params: {
                organ: organ,
                blood_type: bloodType,
                limit: 10
            }
        }).then(response => {
            if (request !== latestRequest) return;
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