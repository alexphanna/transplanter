import axios from "axios";

const BACKEND_URL: string = "http://localhost:8000";

type Criteria = {
  enabled: boolean;
  metric: string;
  name: string;
  ten_at: number;
  unit: string;
  weight: number;
  zero_at: number;
};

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
  input.addEventListener("input", () => {
    valueDisplay.textContent = input.value;

    // send updated weight to backend
    // TODO: Implement the API endpoint to update the weight in the backend
  });

  document.getElementById("content")!.appendChild(weightContainer);
}

console.log(response.data);