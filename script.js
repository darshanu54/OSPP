/* =========================================================
   FCFS CPU Scheduling Simulator
   Sections: 1) Input rows  2) Validation  3) FCFS algorithm
             4) Rendering (Gantt + table)  5) Button events
   ========================================================= */

const inputBody = document.getElementById("input-body");
const errorBox = document.getElementById("error-box");
const resultsDiv = document.getElementById("results");

// Colors used for process blocks in the Gantt chart (cycled if more processes)
const COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#14b8a6"];

/* ---------- 1) INPUT ROWS ---------- */

// Add one row to the input table (optionally with preset values)
function addRow(id = "", at = "", bt = "") {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td><input type="text" class="pid" placeholder="P1" value="${id}" aria-label="Process ID"></td>
    <td><input type="number" class="at" placeholder="0" min="0" value="${at}" aria-label="Arrival time"></td>
    <td><input type="number" class="bt" placeholder="1" min="1" value="${bt}" aria-label="Burst time"></td>
    <td><button class="row-del" title="Delete this row" aria-label="Delete row">✕</button></td>`;
  tr.querySelector(".row-del").addEventListener("click", () => { tr.remove(); });
  inputBody.appendChild(tr);
}

// Suggest the next process ID, e.g. P4 if 3 rows already exist
function nextId() { return "P" + (inputBody.rows.length + 1); }

function loadSample() {
  inputBody.innerHTML = "";
  [["P1", 0, 5], ["P2", 1, 3], ["P3", 2, 8], ["P4", 20, 6]].forEach(p => addRow(...p));
  hideError();
  resultsDiv.hidden = true;
}

function clearAll() {
  inputBody.innerHTML = "";
  hideError();
  resultsDiv.hidden = true;
  addRow(nextId());
}

/* ---------- 2) VALIDATION ---------- */

function showError(messages) {
  errorBox.innerHTML = "<ul>" + messages.map(m => `<li>${m}</li>`).join("") + "</ul>";
  errorBox.hidden = false;
  // Restart the shake animation
  errorBox.style.animation = "none"; errorBox.offsetHeight; errorBox.style.animation = "";
  errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
}
function hideError() { errorBox.hidden = true; }

// Read rows, validate them, and return an array of process objects (or null on error)
function readProcesses() {
  const errors = [];
  const processes = [];
  const seen = new Set();
  const rows = [...inputBody.rows];

  rows.forEach(r => r.querySelectorAll("input").forEach(i => i.classList.remove("invalid")));

  if (rows.length === 0) {
    showError(["Add at least one process before running the simulation."]);
    return null;
  }

  rows.forEach((row, i) => {
    const idInput = row.querySelector(".pid");
    const atInput = row.querySelector(".at");
    const btInput = row.querySelector(".bt");
    const id = idInput.value.trim();
    const label = `Row ${i + 1}`;

    if (id === "") { errors.push(`${label}: Process ID is required.`); idInput.classList.add("invalid"); }
    else if (seen.has(id.toLowerCase())) { errors.push(`${label}: Process ID "${id}" is already used.`); idInput.classList.add("invalid"); }
    seen.add(id.toLowerCase());

    const at = atInput.value.trim() === "" ? NaN : Number(atInput.value);
    const bt = btInput.value.trim() === "" ? NaN : Number(btInput.value);

    if (isNaN(at) || at < 0) { errors.push(`${label}: Arrival time must be a number that is 0 or more.`); atInput.classList.add("invalid"); }
    if (isNaN(bt) || bt <= 0) { errors.push(`${label}: Burst time must be greater than 0.`); btInput.classList.add("invalid"); }

    processes.push({ id, at, bt, order: i });
  });

  if (errors.length) { showError(errors); return null; }
  hideError();
  return processes;
}

/* ---------- 3) FCFS ALGORITHM ---------- */

function runFCFS(processes) {
  // Sort by arrival time; ties keep input order (we compare 'order' as a tie-breaker)
  const sorted = [...processes].sort((a, b) => a.at - b.at || a.order - b.order);

  let time = 0;           // current CPU time
  let busy = 0;           // total time the CPU was working
  const gantt = [];       // list of {label, start, end, idle}

  sorted.forEach((p, index) => {
    // If the CPU is free before this process arrives, it sits idle
    if (time < p.at) {
      gantt.push({ label: "Idle", start: time, end: p.at, idle: true });
      time = p.at;
    }
    p.start = time;
    p.ct = p.start + p.bt;          // CT  = Start + Burst
    p.tat = p.ct - p.at;            // TAT = CT - Arrival
    p.wt = p.tat - p.bt;            // WT  = TAT - Burst
    p.color = COLORS[index % COLORS.length];

    gantt.push({ label: p.id, start: p.start, end: p.ct, idle: false, color: p.color });
    time = p.ct;
    busy += p.bt;
  });

  const n = sorted.length;
  const firstArrival = sorted[0].at;
  const totalTime = time - firstArrival; // span from first arrival to last completion

  return {
    sorted, gantt,
    avgWT: sorted.reduce((s, p) => s + p.wt, 0) / n,
    avgTAT: sorted.reduce((s, p) => s + p.tat, 0) / n,
    utilization: (busy / totalTime) * 100,
    throughput: n / totalTime
  };
}

/* ---------- 4) RENDERING ---------- */

function renderGantt(gantt) {
  const chart = document.getElementById("gantt");
  chart.innerHTML = "";
  const total = gantt[gantt.length - 1].end - gantt[0].start;

  gantt.forEach((seg, i) => {
    const block = document.createElement("div");
    block.className = "g-block" + (seg.idle ? " idle" : "");
    // Width is proportional to duration (with a minimum set in CSS)
    block.style.flex = `${seg.end - seg.start} 0 ${Math.max(56, 520 * (seg.end - seg.start) / total)}px`;
    if (!seg.idle) block.style.background = seg.color;
    block.style.animationDelay = `${i * 0.55}s`;
    block.innerHTML = `${seg.label}<span class="g-time start">${seg.start}</span>` +
      (i === gantt.length - 1 ? `<span class="g-time end">${seg.end}</span>` : "");
    chart.appendChild(block);
  });
}

function renderTable(result) {
  const body = document.getElementById("result-body");
  body.innerHTML = result.sorted.map(p => `
    <tr><td><strong>${p.id}</strong></td><td>${p.at}</td><td>${p.bt}</td>
        <td>${p.ct}</td><td>${p.tat}</td><td>${p.wt}</td></tr>`).join("");

  document.getElementById("avg-wt").textContent = result.avgWT.toFixed(2);
  document.getElementById("avg-tat").textContent = result.avgTAT.toFixed(2);
  document.getElementById("cpu-util").textContent = result.utilization.toFixed(2) + "%";
  document.getElementById("throughput").textContent = result.throughput.toFixed(3) + " proc/unit";
}

/* ---------- 5) BUTTON EVENTS ---------- */

document.getElementById("add-btn").addEventListener("click", () => addRow(nextId()));

document.getElementById("remove-btn").addEventListener("click", () => {
  if (inputBody.rows.length) inputBody.deleteRow(-1);
  else showError(["There are no processes to remove."]);
});

document.getElementById("clear-btn").addEventListener("click", clearAll);
document.getElementById("sample-btn").addEventListener("click", loadSample);

document.getElementById("run-btn").addEventListener("click", () => {
  const processes = readProcesses();
  if (!processes) return;                 // validation failed
  const result = runFCFS(processes);
  renderGantt(result.gantt);
  renderTable(result);
  resultsDiv.hidden = false;
  resultsDiv.scrollIntoView({ behavior: "smooth", block: "start" });
});

// Start with sample data so the page is ready to demo
loadSample();

/* =========================================================
   3D TILT EFFECT
   Cards and stat boxes tilt slightly toward the mouse.
   Skipped on touch screens and if the user prefers reduced motion.
   ========================================================= */
(function enableTilt() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = window.matchMedia("(hover: none)").matches;
  if (reduce || touch) return;

  function tilt(e) {
    const el = e.target.closest(".card, .stat");
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;   // -0.5 .. 0.5
    const y = (e.clientY - r.top) / r.height - 0.5;
    const max = el.classList.contains("stat") ? 10 : 2.5;   // big cards tilt less
    el.style.setProperty("--ry", (x * max).toFixed(2) + "deg");
    el.style.setProperty("--rx", (-y * max).toFixed(2) + "deg");
  }
  function reset(e) {
    const el = e.target.closest(".card, .stat");
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }
  document.addEventListener("mousemove", tilt);
  document.addEventListener("mouseout", reset);
})();

/* ---------- 6) 3D EFFECTS ---------- */

// Cards tilt in 3D following the mouse (only on devices with a real mouse)
if (window.matchMedia("(hover: hover)").matches) {
  document.querySelectorAll(".card").forEach(card => {
    card.addEventListener("mousemove", e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;   // -0.5 to 0.5
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(1000px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg)`;
    });
    card.addEventListener("mouseleave", () => { card.style.transform = ""; });
  });
}

// Reveal cards with a 3D rise animation when they scroll into view
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.remove("pre");
      entry.target.classList.add("reveal");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.08 });

document.querySelectorAll(".card").forEach(card => {
  card.classList.add("pre");
  revealObserver.observe(card);
});
