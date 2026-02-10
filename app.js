// Enhanced front-end dashboard for Daily Mandi Prices

const dom = {
  stateSelect: document.getElementById("state-select"),
  districtSelect: document.getElementById("district-select"),
  marketSelect: document.getElementById("market-select"),
  commoditySelect: document.getElementById("commodity-select"),
  searchInput: document.getElementById("search-input"),
  limitInput: document.getElementById("limit-input"),
  refreshBtn: document.getElementById("refresh-btn"),
  resetBtn: document.getElementById("reset-btn"),
  statusLabel: document.getElementById("status-label"),
  lastUpdated: document.getElementById("last-updated"),
  pricesTbody: document.getElementById("prices-tbody"),
  tableEmpty: document.getElementById("table-empty"),
  chartEmpty: document.getElementById("chart-empty"),
  loadingOverlay: document.getElementById("loading-overlay"),
  chartCanvas: document.getElementById("price-chart"),
  prevPage: document.getElementById("prev-page"),
  nextPage: document.getElementById("next-page"),
  pageInfo: document.getElementById("page-info"),
};

let allRecords = [];
let chartInstance = null;

let currentPage = 1;
const PAGE_SIZE = 25;

/* ------------------ Helpers ------------------ */

function setLoading(isLoading, message) {
  dom.loadingOverlay.classList.toggle("hidden", !isLoading);
  if (message) dom.statusLabel.textContent = message;
}

function setStatus(msg, isError = false) {
  dom.statusLabel.textContent = msg;
  dom.statusLabel.style.color = isError ? "#b91c1c" : "#64748b";
}

function uniqueSorted(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );
}

/* ------------------ Filters ------------------ */

function populateFilterSelect(select, values, label) {
  const current = select.value;
  select.innerHTML = `<option value="">${label}</option>`;
  values.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    select.appendChild(opt);
  });
  if (values.includes(current)) select.value = current;
}

function applyFilters() {
  const d = dom.districtSelect.value;
  const m = dom.marketSelect.value;
  const c = dom.commoditySelect.value;
  const q = dom.searchInput.value.toLowerCase().trim();

  return allRecords.filter((r) => {
    if (d && r.district !== d) return false;
    if (m && r.market !== m) return false;
    if (c && r.commodity !== c) return false;

    if (q) {
      const text = `
        ${r.state}
        ${r.district}
        ${r.market}
        ${r.commodity}
        ${r.variety}
      `.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });
}

function updateFilters() {
  populateFilterSelect(
    dom.districtSelect,
    uniqueSorted(allRecords.map((r) => r.district)),
    "All Districts"
  );
  populateFilterSelect(
    dom.marketSelect,
    uniqueSorted(allRecords.map((r) => r.market)),
    "All Markets"
  );
  populateFilterSelect(
    dom.commoditySelect,
    uniqueSorted(allRecords.map((r) => r.commodity)),
    "All Commodities"
  );
}

/* ------------------ Table ------------------ */

function renderTable(records) {
  dom.pricesTbody.innerHTML = "";

  if (!records.length) {
    dom.tableEmpty.classList.remove("hidden");
    return;
  }
  dom.tableEmpty.classList.add("hidden");

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRecords = records.slice(start, start + PAGE_SIZE);

  pageRecords.forEach((r) => {
    const tr = document.createElement("tr");
    [
      r.state,
      r.district,
      r.market,
      r.commodity,
      r.variety,
      r.grade,
      r.arrival_date,
      r.min_price,
      r.max_price,
      r.modal_price,
    ].forEach((v) => {
      const td = document.createElement("td");
      td.textContent = v;
      tr.appendChild(td);
    });
    dom.pricesTbody.appendChild(tr);
  });

  dom.pageInfo.textContent = `Page ${currentPage} of ${Math.ceil(
    records.length / PAGE_SIZE
  )}`;
}

/* ------------------ Chart ------------------ */

function average(arr) {
  return arr.length
    ? Math.round((arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length) * 10) /
        10
    : 0;
}

function renderChart(records) {
  if (chartInstance) chartInstance.destroy();

  if (!records.length) {
    dom.chartCanvas.classList.add("hidden");
    dom.chartEmpty.classList.remove("hidden");
    return;
  }

  dom.chartCanvas.classList.remove("hidden");
  dom.chartEmpty.classList.add("hidden");

  const grouped = {};
  records.forEach((r) => {
    const key = `${r.commodity} – ${r.market}`;
    grouped[key] ??= [];
    grouped[key].push(Number(r.modal_price));
  });

  chartInstance = new Chart(dom.chartCanvas, {
    type: "bar",
    data: {
      labels: Object.keys(grouped),
      datasets: [
        {
          label: "Avg Modal Price (₹)",
          data: Object.values(grouped).map(average),
          backgroundColor: "rgba(34,197,94,.7)",
        },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false },
  });
}

/* ------------------ Fetch ------------------ */

async function fetchData() {
  currentPage = 1;
  setLoading(true, "Loading prices…");

  try {
    const url = new URL("/api/prices", location.origin);
    url.searchParams.set("pageSize", dom.limitInput.value || 500);
    if (dom.stateSelect.value)
      url.searchParams.set("states", dom.stateSelect.value);

    const res = await fetch(url);
    const json = await res.json();

    allRecords = json.records || [];
    updateFilters();
    refreshView();

    dom.lastUpdated.textContent = new Date().toLocaleString();
    setStatus(`Loaded ${allRecords.length} records`);
  } catch {
    setStatus("Failed to load data. Is backend running?", true);
  } finally {
    setLoading(false);
  }
}

/* ------------------ View ------------------ */

function refreshView() {
  const filtered = applyFilters();
  renderTable(filtered);
  renderChart(filtered);
  setStatus(`Showing ${filtered.length} records`);
}

function resetFilters() {
  dom.stateSelect.value = "";
  dom.districtSelect.value = "";
  dom.marketSelect.value = "";
  dom.commoditySelect.value = "";
  dom.searchInput.value = "";
  currentPage = 1;
  refreshView();
}

/* ------------------ Events ------------------ */

dom.refreshBtn.onclick = fetchData;
dom.resetBtn.onclick = resetFilters;
dom.stateSelect.onchange = fetchData;
dom.searchInput.oninput = refreshView;
dom.districtSelect.onchange = refreshView;
dom.marketSelect.onchange = refreshView;
dom.commoditySelect.onchange = refreshView;

dom.prevPage.onclick = () => {
  if (currentPage > 1) {
    currentPage--;
    refreshView();
  }
};

dom.nextPage.onclick = () => {
  const maxPage = Math.ceil(applyFilters().length / PAGE_SIZE);
  if (currentPage < maxPage) {
    currentPage++;
    refreshView();
  }
};

setStatus("Ready. Click ‘Load Latest Prices’");
