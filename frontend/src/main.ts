import axios from "axios";

const BACKEND_URL: string = "http://localhost:8000";

// generate criteria based on api response
const response = await axios.get<Record<string, unknown>>(`${BACKEND_URL}/criteria`);

for (const [key, value] of Object.entries(response.data)) {
  console.log(`Key: ${key}, Value: ${value}`);
}

console.log(response.data);