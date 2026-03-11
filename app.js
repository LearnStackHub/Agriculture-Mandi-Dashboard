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
  // Statistics
  statTotal: document.getElementById("stat-total"),
  statAvgPrice: document.getElementById("stat-avg-price"),
  statMaxPrice: document.getElementById("stat-max-price"),
  statMinPrice: document.getElementById("stat-min-price"),
  // Charts
  priceRangeChart: document.getElementById("price-range-chart"),
  stateChart: document.getElementById("state-chart"),
  commodityChart: document.getElementById("commodity-chart"),
  rangeChartEmpty: document.getElementById("range-chart-empty"),
  stateChartEmpty: document.getElementById("state-chart-empty"),
  commodityChartEmpty: document.getElementById("commodity-chart-empty"),
  // Insights
  insightHighest: document.getElementById("insight-highest"),
  insightHighestDetail: document.getElementById("insight-highest-detail"),
  insightMostTraded: document.getElementById("insight-most-traded"),
  insightMostTradedDetail: document.getElementById("insight-most-traded-detail"),
  insightLowest: document.getElementById("insight-lowest"),
  insightLowestDetail: document.getElementById("insight-lowest-detail"),
};

let allRecords = [];
let chartInstance = null;
let priceRangeChartInstance = null;
let stateChartInstance = null;
let commodityChartInstance = null;
let currentChartType = "bar";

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
    dom.prevPage.disabled = true;
    dom.nextPage.disabled = true;
    return;
  }
  dom.tableEmpty.classList.add("hidden");

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageRecords = records.slice(start, start + PAGE_SIZE);
  const totalPages = Math.ceil(records.length / PAGE_SIZE);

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

  dom.pageInfo.textContent = `Page ${currentPage} of ${totalPages || 1}`;
  dom.prevPage.disabled = currentPage <= 1;
  dom.nextPage.disabled = currentPage >= totalPages;
}

/* ------------------ Statistics ------------------ */

function updateStatistics(records) {
  if (!records.length) {
    dom.statTotal.textContent = "0";
    dom.statAvgPrice.textContent = "₹0";
    dom.statMaxPrice.textContent = "₹0";
    dom.statMinPrice.textContent = "₹0";
    return;
  }

  const prices = records.map((r) => Number(r.modal_price) || 0).filter((p) => p > 0);
  const minPrices = records.map((r) => Number(r.min_price) || 0).filter((p) => p > 0);
  const maxPrices = records.map((r) => Number(r.max_price) || 0).filter((p) => p > 0);

  const avgPrice = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
  const maxPrice = maxPrices.length ? Math.max(...maxPrices) : 0;
  const minPrice = minPrices.length ? Math.min(...minPrices) : 0;

  dom.statTotal.textContent = records.length.toLocaleString();
  dom.statAvgPrice.textContent = `₹${avgPrice.toLocaleString()}`;
  dom.statMaxPrice.textContent = `₹${maxPrice.toLocaleString()}`;
  dom.statMinPrice.textContent = `₹${minPrice.toLocaleString()}`;
}

/* ------------------ Insights ------------------ */

function updateInsights(records) {
  if (!records.length) {
    dom.insightHighest.textContent = "–";
    dom.insightHighestDetail.textContent = "No data available";
    dom.insightMostTraded.textContent = "–";
    dom.insightMostTradedDetail.textContent = "No data available";
    dom.insightLowest.textContent = "–";
    dom.insightLowestDetail.textContent = "No data available";
    return;
  }

  // Highest Price Commodity
  let highestPrice = 0;
  let highestCommodity = "";
  let highestMarket = "";
  records.forEach((r) => {
    const price = Number(r.max_price) || Number(r.modal_price) || 0;
    if (price > highestPrice) {
      highestPrice = price;
      highestCommodity = r.commodity || "Unknown";
      highestMarket = r.market || "Unknown";
    }
  });

  if (highestCommodity) {
    dom.insightHighest.textContent = highestCommodity;
    dom.insightHighestDetail.textContent = `₹${highestPrice.toLocaleString()}/quintal at ${highestMarket}`;
  } else {
    dom.insightHighest.textContent = "–";
    dom.insightHighestDetail.textContent = "No data";
  }

  // Most Traded Crop (by record count)
  const commodityCounts = {};
  records.forEach((r) => {
    const commodity = r.commodity || "Unknown";
    commodityCounts[commodity] = (commodityCounts[commodity] || 0) + 1;
  });

  const mostTraded = Object.entries(commodityCounts)
    .sort((a, b) => b[1] - a[1])[0];

  if (mostTraded) {
    dom.insightMostTraded.textContent = mostTraded[0];
    dom.insightMostTradedDetail.textContent = `${mostTraded[1]} trading records`;
  } else {
    dom.insightMostTraded.textContent = "–";
    dom.insightMostTradedDetail.textContent = "No data";
  }

  // Lowest Price Crop
  let lowestPrice = Infinity;
  let lowestCommodity = "";
  let lowestMarket = "";
  records.forEach((r) => {
    const price = Number(r.min_price) || Number(r.modal_price) || Infinity;
    if (price < lowestPrice && price > 0) {
      lowestPrice = price;
      lowestCommodity = r.commodity || "Unknown";
      lowestMarket = r.market || "Unknown";
    }
  });

  if (lowestCommodity && lowestPrice !== Infinity) {
    dom.insightLowest.textContent = lowestCommodity;
    dom.insightLowestDetail.textContent = `₹${lowestPrice.toLocaleString()}/quintal at ${lowestMarket}`;
  } else {
    dom.insightLowest.textContent = "–";
    dom.insightLowestDetail.textContent = "No data";
  }
}

/* ------------------ Chart Helpers ------------------ */

function average(arr) {
  return arr.length
    ? Math.round((arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length) * 10) /
        10
    : 0;
}

function generateColors(count) {
  // Agriculture theme: Green (Agriculture), Yellow (Price alerts), Blue (Data insights)
  const colors = [
    "rgba(34, 197, 94, 0.7)",   // Green - Agriculture theme
    "rgba(234, 179, 8, 0.7)",   // Yellow - Price alerts
    "rgba(59, 130, 246, 0.7)",  // Blue - Data insights
    "rgba(16, 185, 129, 0.7)",  // Teal Green
    "rgba(245, 158, 11, 0.7)",  // Amber Yellow
    "rgba(37, 99, 235, 0.7)",   // Deep Blue
    "rgba(5, 150, 105, 0.7)",   // Emerald Green
    "rgba(217, 119, 6, 0.7)",   // Orange Yellow
  ];
  return Array.from({ length: count }, (_, i) => colors[i % colors.length]);
}

/* ------------------ Main Price Chart ------------------ */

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

  const labels = Object.keys(grouped).slice(0, 20); // Limit to top 20 for readability
  const data = labels.map((key) => average(grouped[key]));

  const chartConfig = {
    type: currentChartType,
    data: {
      labels: labels,
      datasets: [
        {
          label: "Avg Modal Price (₹/quintal)",
          data: data,
          backgroundColor: currentChartType === "radar" 
            ? "rgba(34, 197, 94, 0.3)"
            : generateColors(labels.length),
          borderColor: currentChartType === "line" || currentChartType === "radar"
            ? "rgba(34, 197, 94, 1)"  // Green for line/radar
            : "rgba(34, 197, 94, 0.8)",  // Green for bar
          borderWidth: 2,
          fill: currentChartType === "line" || currentChartType === "radar",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "top",
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              return `Price: ₹${context.parsed.y?.toLocaleString() || context.parsed.r || 0}`;
            },
          },
        },
      },
      scales: currentChartType !== "radar" ? {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(value) {
              return "₹" + value.toLocaleString();
            },
          },
        },
      } : {},
    },
  };

  chartInstance = new Chart(dom.chartCanvas, chartConfig);
}

/* ------------------ Price Range Chart ------------------ */

function renderPriceRangeChart(records) {
  if (priceRangeChartInstance) priceRangeChartInstance.destroy();

  if (!records.length) {
    dom.priceRangeChart.classList.add("hidden");
    dom.rangeChartEmpty.classList.remove("hidden");
    return;
  }

  dom.priceRangeChart.classList.remove("hidden");
  dom.rangeChartEmpty.classList.add("hidden");

  // Group by commodity
  const grouped = {};
  records.forEach((r) => {
    const commodity = r.commodity || "Unknown";
    if (!grouped[commodity]) {
      grouped[commodity] = { min: [], max: [], modal: [] };
    }
    if (r.min_price) grouped[commodity].min.push(Number(r.min_price));
    if (r.max_price) grouped[commodity].max.push(Number(r.max_price));
    if (r.modal_price) grouped[commodity].modal.push(Number(r.modal_price));
  });

  // Get top 10 commodities by volume
  const sorted = Object.entries(grouped)
    .sort((a, b) => (b[1].modal.length + b[1].min.length + b[1].max.length) - 
                    (a[1].modal.length + a[1].min.length + a[1].max.length))
    .slice(0, 10);

  const labels = sorted.map(([commodity]) => commodity);
  const minData = sorted.map(([, data]) => average(data.min));
  const maxData = sorted.map(([, data]) => average(data.max));
  const modalData = sorted.map(([, data]) => average(data.modal));

  priceRangeChartInstance = new Chart(dom.priceRangeChart, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Min Price (₹)",
          data: minData,
          backgroundColor: "rgba(234, 179, 8, 0.7)",  // Yellow - Price alerts
          borderColor: "rgba(234, 179, 8, 1)",
          borderWidth: 2,
        },
        {
          label: "Modal Price (₹)",
          data: modalData,
          backgroundColor: "rgba(34, 197, 94, 0.7)",  // Green - Agriculture theme
          borderColor: "rgba(34, 197, 94, 1)",
          borderWidth: 2,
        },
        {
          label: "Max Price (₹)",
          data: maxData,
          backgroundColor: "rgba(59, 130, 246, 0.7)",  // Blue - Data insights
          borderColor: "rgba(59, 130, 246, 1)",
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "top",
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              return `${context.dataset.label}: ₹${context.parsed.y.toLocaleString()}`;
            },
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: function(value) {
              return "₹" + value.toLocaleString();
            },
          },
        },
      },
    },
  });
}

/* ------------------ State Distribution Chart ------------------ */

function renderStateChart(records) {
  if (stateChartInstance) stateChartInstance.destroy();

  if (!records.length) {
    dom.stateChart.classList.add("hidden");
    dom.stateChartEmpty.classList.remove("hidden");
    return;
  }

  dom.stateChart.classList.remove("hidden");
  dom.stateChartEmpty.classList.add("hidden");

  const stateCounts = {};
  records.forEach((r) => {
    const state = r.state || "Unknown";
    stateCounts[state] = (stateCounts[state] || 0) + 1;
  });

  const sorted = Object.entries(stateCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  const labels = sorted.map(([state]) => state);
  const data = sorted.map(([, count]) => count);

  stateChartInstance = new Chart(dom.stateChart, {
    type: "doughnut",
    data: {
      labels: labels,
      datasets: [
        {
          data: data,
          backgroundColor: generateColors(labels.length),
          borderWidth: 2,
          borderColor: "#ffffff",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "right",
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const total = data.reduce((a, b) => a + b, 0);
              const percentage = ((context.parsed / total) * 100).toFixed(1);
              return `${context.label}: ${context.parsed} records (${percentage}%)`;
            },
          },
        },
      },
    },
  });
}

/* ------------------ Commodity Distribution Chart ------------------ */

function renderCommodityChart(records) {
  if (commodityChartInstance) commodityChartInstance.destroy();

  if (!records.length) {
    dom.commodityChart.classList.add("hidden");
    dom.commodityChartEmpty.classList.remove("hidden");
    return;
  }

  dom.commodityChart.classList.remove("hidden");
  dom.commodityChartEmpty.classList.add("hidden");

  const commodityCounts = {};
  records.forEach((r) => {
    const commodity = r.commodity || "Unknown";
    commodityCounts[commodity] = (commodityCounts[commodity] || 0) + 1;
  });

  const sorted = Object.entries(commodityCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  const labels = sorted.map(([commodity]) => commodity);
  const data = sorted.map(([, count]) => count);

  commodityChartInstance = new Chart(dom.commodityChart, {
    type: "pie",
    data: {
      labels: labels,
      datasets: [
        {
          data: data,
          backgroundColor: generateColors(labels.length),
          borderWidth: 2,
          borderColor: "#ffffff",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "right",
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              const total = data.reduce((a, b) => a + b, 0);
              const percentage = ((context.parsed / total) * 100).toFixed(1);
              return `${context.label}: ${context.parsed} records (${percentage}%)`;
            },
          },
        },
      },
    },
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
  updateStatistics(filtered);
  updateInsights(filtered);
  renderTable(filtered);
  renderChart(filtered);
  renderPriceRangeChart(filtered);
  renderStateChart(filtered);
  renderCommodityChart(filtered);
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

/* ------------------ Chart Type Selector ------------------ */

document.querySelectorAll(".chart-type-btn").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".chart-type-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentChartType = btn.dataset.type;
    const filtered = applyFilters();
    renderChart(filtered);
  };
});

setStatus("Ready. Click 'Load Latest Prices'");
