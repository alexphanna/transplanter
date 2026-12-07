import axios from "axios";
import type { BloodType, Criteria, Organ, RankedPatient } from "./types";
import "./visualize.css";

const BACKEND_URL: string = "http://localhost:8000";

const SHORT_NAMES: Record<string, string> = {
  need_months: "Need",
  support: "Support",
  life_expectancy_years: "Life exp.",
  waitlist_days: "Waitlist",
  bmi_distance: "BMI",
};

const CAN_RECEIVE: Record<BloodType, string> = {
  O: "O, A, B and AB",
  A: "A and AB",
  B: "B and AB",
  AB: "AB",
};

// sizes in px
const NAME_WIDTH = 130;
const SCORE_WIDTH = 26;
const GAP = 24;
const BAR_WIDTH = 150;
const HEADER_HEIGHT = 70;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function signed(x: number, digits = 2): string {
  return (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(digits);
}

function div(className: string, text?: string | number): HTMLDivElement {
  const node = document.createElement("div");
  node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

// each call to showAlgorithm bumps this, so an older animation knows to stop
let currentRun = 0;

// draws the ranking for the chosen organ and blood type and animates each step
export async function showAlgorithm(container: HTMLElement, organ: Organ, bloodType: BloodType) {
  const run = ++currentRun;
  container.className = "algorithm";
  container.textContent = "Loading the algorithm…";

  let ranked: RankedPatient[];
  let criteria: Criteria[];
  try {
    const [rankings, criteriaResponse] = await Promise.all([
      // no limit here, every patient is part of the comparisons
      axios.get<RankedPatient[]>(`${BACKEND_URL}/rankings`, { params: { organ, blood_type: bloodType } }),
      axios.get<Criteria[]>(`${BACKEND_URL}/criteria`),
    ]);
    ranked = rankings.data;
    criteria = criteriaResponse.data;
  } catch (error) {
    const detail = axios.isAxiosError(error) ? error.response?.data?.detail : undefined;
    container.textContent = typeof detail === "string" ? detail : "Couldn't load the rankings from the backend.";
    return;
  }
  if (run !== currentRun) return;

  container.textContent = "";
  if (ranked.length === 0) {
    container.textContent = `No patients need a ${organ} with a blood type that can take ${bloodType}.`;
    return;
  }

  // only criteria the admin turned on with a weight count, same as the backend
  const active = criteria.filter((c) => c.enabled && c.weight > 0);
  const totalWeight = active.reduce((sum, c) => sum + c.weight, 0);
  const shares = active.map((c) => c.weight / totalWeight);

  // start in id order so the sort at the end has something to show
  const patients = [...ranked].sort((a, b) => a.patient.id - b.patient.id);
  const scores = patients.map((p) =>
    active.map((c) => p.breakdown.find((b) => b.metric === c.metric)?.normalized ?? 0),
  );

  // same math as the backend: weighted score difference for every pair
  const n = patients.length;
  const matrix = scores.map((a) =>
    scores.map((b) => a.reduce((sum, score, c) => sum + shares[c] * (score - b[c]), 0)),
  );
  const maxDifference = Math.max(0.5, ...matrix.flat().map(Math.abs));

  // layout
  const cell = Math.max(16, Math.min(26, Math.floor(360 / n)));
  const gridX = NAME_WIDTH + active.length * SCORE_WIDTH + GAP;
  const barX = gridX + n * cell + GAP;
  const zeroX = barX + BAR_WIDTH / 2;

  const caption = div("algorithmCaption");
  const captionTitle = document.createElement("h3");
  const captionText = document.createElement("p");
  caption.append(captionTitle, captionText);

  const stepButtons = div("algorithmSteps");
  const buttons = ["1. Filter", "2. Normalize", "3. Head to head", "4. Rank"].map((label, k) => {
    const button = document.createElement("button");
    button.className = "algorithmButton";
    button.textContent = label;
    button.addEventListener("click", () => goTo(k + 1));
    stepButtons.appendChild(button);
    return button;
  });

  const figure = div("algorithmFigure");
  figure.style.width = barX + BAR_WIDTH + 70 + "px";
  figure.style.height = HEADER_HEIGHT + n * cell + "px";

  const legend = div("algorithmLegend");
  legend.innerHTML = `
    <span>Score 0</span><span class="ramp scoreRamp"></span><span>10</span>
    <span class="legendGap"></span>
    <span>Row patient behind</span><span class="ramp differenceRamp"></span><span>ahead (±${maxDifference.toFixed(1)})</span>`;

  container.append(stepButtons, caption, figure, legend);

  // column headers
  active.forEach((c, k) => {
    const head = div("columnHead part step2", SHORT_NAMES[c.metric] ?? c.name);
    head.style.left = NAME_WIDTH + k * SCORE_WIDTH + 5 + "px";
    figure.append(head);
  });
  const patientHeads = patients.map((p) => {
    const head = div("columnHead part step3", `#${p.patient.id}`);
    figure.append(head);
    return head;
  });
  const valueHead = div("valueHead part step4", "Transplant value");
  valueHead.style.left = barX + "px";
  const zeroLine = div("zeroLine part step4");
  zeroLine.style.left = zeroX + "px";
  zeroLine.style.height = n * cell + "px";
  figure.append(valueHead, zeroLine);

  // one row per patient: name, scores, grid cells, bar
  const largestValue = Math.max(1, ...patients.map((p) => Math.abs(p.transplant_value)));
  const rows = patients.map((p, i) => {
    const row = div("patientRow");
    row.style.height = cell + "px";

    const name = div("patientName", p.patient.name);
    name.style.lineHeight = cell + "px";
    const rank = div("patientRank part step4", p.rank);
    rank.style.lineHeight = cell + "px";
    row.append(name, rank);

    active.forEach((c, k) => {
      const score = scores[i][k];
      const item = p.breakdown.find((b) => b.metric === c.metric);
      const box = div("scoreCell part step2", score);
      Object.assign(box.style, {
        left: NAME_WIDTH + k * SCORE_WIDTH + "px",
        width: SCORE_WIDTH - 2 + "px",
        height: cell - 2 + "px",
        background: `color-mix(in oklab, #eef5fe, #0e3d7e ${score * 10}%)`,
        color: score >= 6 ? "white" : "#202020",
      });
      box.title = `${c.name}: ${item?.raw_value} ${c.unit}\nscore ${score} (0 at ${c.zero_at}, 10 at ${c.ten_at})`;
      row.append(box);
    });

    const cells = patients.map((other, j) => {
      const box = div(i === j ? "pairCell part step3 self" : "pairCell part step3 pending");
      box.style.width = box.style.height = cell - 2 + "px";
      if (i !== j) {
        const lines = active.map((c, k) => {
          const part = shares[k] * (scores[i][k] - scores[j][k]);
          return `${SHORT_NAMES[c.metric] ?? c.name}: ${scores[i][k]} vs ${scores[j][k]} × ${shares[k].toFixed(2)} = ${signed(part)}`;
        });
        box.title = `${p.patient.name} vs ${other.patient.name}: ${signed(matrix[i][j])}\n${lines.join("\n")}`;
      }
      row.append(box);
      return box;
    });

    // bars grow from the zero line, blue for ahead and red for behind
    const width = (Math.abs(p.transplant_value) / largestValue) * (BAR_WIDTH / 2);
    const bar = div("valueBar part step4");
    Object.assign(bar.style, {
      left: (p.transplant_value >= 0 ? zeroX : zeroX - width) + "px",
      width: width + "px",
      top: cell * 0.2 + "px",
      height: cell * 0.6 + "px",
      background: p.transplant_value >= 0 ? "#1757ac" : "#c53a3b",
    });
    bar.title = `${p.patient.name}: transplant value ${signed(p.transplant_value, 3)}, rank ${p.rank}`;
    const value = div("valueText part step4", signed(p.transplant_value));
    value.style.left = barX + BAR_WIDTH + 8 + "px";
    value.style.lineHeight = cell + "px";
    row.append(bar, value);

    figure.append(row);
    return { row, name, cells };
  });

  function colorFor(difference: number): string {
    const percent = Math.min(100, (Math.abs(difference) / maxDifference) * 100);
    const pole = difference >= 0 ? "#1757ac" : "#c53a3b";
    return `color-mix(in oklab, #e6e6e6, ${pole} ${percent.toFixed(1)}%)`;
  }

  // moves rows and grid columns to match an order of patient indexes
  function placeRows(order: number[]) {
    order.forEach((i, position) => {
      rows[i].row.style.top = HEADER_HEIGHT + position * cell + "px";
      patientHeads[i].style.left = gridX + position * cell + "px";
      rows.forEach((r) => (r.cells[i].style.left = gridX + position * cell + 1 + "px"));
    });
  }

  function reveal(i: number, j: number, revealed: boolean) {
    const box = rows[i].cells[j];
    box.classList.toggle("pending", !revealed);
    box.style.background = revealed ? colorFor(matrix[i][j]) : "";
  }

  const pairCount = (n * (n - 1)) / 2;
  const captions: [string, string][] = [
    ["1. Filter",
      `${n} patients need a ${organ} and can accept blood type ${bloodType} ` +
      `(${bloodType} can go to ${CAN_RECEIVE[bloodType]}). Everyone else is left out.`],
    ["2. Normalize",
      "Each patient's data becomes a 0-10 score for each criterion the admin turned on, using the admin's cutoffs. " +
      "Hover a square to see the raw value."],
    ["3. Head to head",
      `Every patient is compared with every other one (${pairCount} pairs). For each pair, the score ` +
      "differences are multiplied by each criterion's share of the weight and added up. " +
      "Blue means the row patient is ahead, red means behind. Hover a square for the math."],
    ["4. Rank",
      "Each row's average is that patient's transplant value. Sorting by it, highest first, gives the ranking."],
  ];

  const idOrder = patients.map((_, i) => i);
  const rankOrder = [...idOrder].sort((a, b) => patients[a].rank - patients[b].rank);
  // clicking another step stops whatever animation is still going
  let stepToken = 0;
  const stillCurrent = (token: number) => token === stepToken && run === currentRun && container.isConnected;

  async function goTo(step: number) {
    const token = ++stepToken;
    figure.dataset.step = String(step);
    captionTitle.textContent = captions[step - 1][0];
    captionText.textContent = captions[step - 1][1];
    buttons.forEach((button, k) => button.classList.toggle("active", k + 1 === step));

    // every step starts from id order, step 4 is the only one with a filled grid to start
    placeRows(idOrder);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i !== j) reveal(i, j, step >= 4);
      }
    }

    if (step === 3) {
      // A vs B is just the negative of B vs A, so both squares fill in together
      const delay = Math.max(15, Math.min(120, 5000 / pairCount));
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          if (!stillCurrent(token)) return;
          reveal(i, j, true);
          reveal(j, i, true);
          rows[i].cells[j].classList.add("current");
          rows[i].name.classList.add("current");
          await sleep(delay);
          rows[i].cells[j].classList.remove("current");
          rows[i].name.classList.remove("current");
        }
      }
    }

    if (step === 4) {
      // short pause so you can see the rows slide into rank order
      await sleep(700);
      if (stillCurrent(token)) placeRows(rankOrder);
    }
  }

  goTo(1);
}
