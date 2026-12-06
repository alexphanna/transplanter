import axios from "axios";
import type { Criteria } from "./types";

const BACKEND_URL: string = "http://localhost:8000";

// generate criteria based on api response
const response = await axios.get<[Criteria]>(`${BACKEND_URL}/criteria`);

for (const criterion of response.data) {
  /*
    Example HTML structure for each criterion:

    <div class="weightContainer row">
        <label for="ageInput">Age</label>
        <div class="weightInput row">
            <input type="range" id="ageInput" name="ageInput" min="0" max="10" />
            <p id="ageValue">5</p>
        </div>
    </div>
  */

  const weightContainer = document.createElement("div");
  weightContainer.classList.add("weightContainer", "row");

  const label = document.createElement("label");
  label.setAttribute("for", `${criterion.name}Input`);
  label.textContent = criterion.name;

  const weightInput = document.createElement("div");
  weightInput.classList.add("weightInput", "row");

  const input = document.createElement("input");
  input.type = "range";
  input.id = `${criterion.name}Input`;
  input.name = `${criterion.name}Input`;
  input.min = "0";
  input.max = "10";
  input.value = criterion.weight.toString();

  const valueDisplay = document.createElement("p");
  valueDisplay.className = "weightValue";
  valueDisplay.textContent = criterion.weight.toString();

  weightInput.appendChild(input);
  weightInput.appendChild(valueDisplay);

  weightContainer.appendChild(label);
  weightContainer.appendChild(weightInput);

  // add update event listener to input range
  input.addEventListener("input", async () => {
    valueDisplay.textContent = input.value;

    // send updated weight to backend
    // TODO: Implement the API endpoint to update the weight in the backend
    /*
      @app.put("/criteria/{metric}", tags=["admin"])
      def update_criterion(metric: MetricKey, criterion: CriterionIn) -> Criterion:
          with database.connect() as db:
              return database.update_criterion(db, metric, criterion)
    */
    try {
      await axios.put(`${BACKEND_URL}/criteria/${criterion.metric}`, {
        enabled: criterion.enabled,
        metric: criterion.metric,
        name: criterion.name,
        ten_at: criterion.ten_at,
        unit: criterion.unit,
        weight: parseFloat(input.value),
        zero_at: criterion.zero_at,
      });
    } catch (error) {
      console.error("Error updating criterion weight:", error);
    }
  });

  document.getElementById("content")!.appendChild(weightContainer);
}

console.log(response.data);
