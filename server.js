const express = require("express");
const path = require("path");

// dynamic import for node-fetch (Node 18 compatible)
const fetch = (...args) =>
  import("node-fetch").then(({ default: fetchFn }) => fetchFn(...args));

const app = express();
const PORT = process.env.PORT || 3000;

// data.gov.in API details
const API_BASE =
  "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070";
const API_KEY =
  "579b464db66ec23bdd0000017dabaa6d6775426a7bddcc9b7eed94a5";

app.use(express.static(__dirname));

app.get("/api/prices", async (req, res) => {
  const pageSize = Math.min(Number(req.query.pageSize) || 500, 1000);
  const combined = [];

  // ?states=Andhra Pradesh,Telangana
  const targetStates =
    typeof req.query.states === "string" && req.query.states.trim().length
      ? req.query.states.split(",").map((s) => s.trim())
      : null;

  try {
    // data.gov.in max window
    const MAX_RESULT_WINDOW = 10000;

    const fetchForState = async (stateFilter) => {
      let offset = 0;
      let total = Infinity;

      while (offset < total && offset < MAX_RESULT_WINDOW) {
        const url = new URL(API_BASE);
        url.searchParams.set("api-key", API_KEY);
        url.searchParams.set("format", "json");

        if (stateFilter) {
          // 👇 IMPORTANT: quotes force EXACT match
          url.searchParams.set("filters[state]", `"${stateFilter}"`);
        }

        const remaining = MAX_RESULT_WINDOW - offset;
        const limit = Math.min(pageSize, remaining);

        url.searchParams.set("limit", String(limit));
        url.searchParams.set("offset", String(offset));

        const resp = await fetch(url.toString());
        if (!resp.ok) {
          const text = await resp.text();
          return {
            ok: false,
            error: {
              error: "Upstream API error",
              status: resp.status,
              body: text,
              state: stateFilter || "ALL",
            },
          };
        }

        const json = await resp.json();

        let records = json.records;
        let totalFromApi = json.total;

        if (
          (!records || !Array.isArray(records)) &&
          json.result &&
          Array.isArray(json.result.records)
        ) {
          records = json.result.records;
          totalFromApi = json.result.total || totalFromApi;
        }

        if (!Array.isArray(records)) {
          return {
            ok: false,
            error: {
              error: "Unexpected response format",
              raw: json,
              state: stateFilter || "ALL",
            },
          };
        }

        // 🛡️ Extra safety: exact match on server side
        if (stateFilter) {
          records = records.filter(
            (r) =>
              r.state &&
              r.state.toLowerCase() === stateFilter.toLowerCase()
          );
        }

        combined.push(...records);

        total = Math.min(
          Number(totalFromApi) || combined.length,
          MAX_RESULT_WINDOW
        );

        if (records.length < limit) break;

        offset += limit;
      }

      return { ok: true };
    };

    if (targetStates && targetStates.length) {
      for (const state of targetStates) {
        const result = await fetchForState(state);
        if (!result.ok) {
          return res.status(502).json(result.error);
        }
      }
    } else {
      const result = await fetchForState(null);
      if (!result.ok) {
        return res.status(502).json(result.error);
      }
    }

    res.json({
      total: combined.length,
      records: combined,
    });
  } catch (err) {
    console.error("Server error:", err);
    res.status(500).json({
      error: "Failed to fetch data from upstream API",
    });
  }
});

// frontend routing fallback
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
