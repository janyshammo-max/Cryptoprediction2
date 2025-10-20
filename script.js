// CryptoPrediction front-end logic.
// Fetches data from CoinGecko, renders sparkline charts, and keeps the UI updated.

const API_URL =
  "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=10&page=1&sparkline=true";
const REFRESH_INTERVAL = 5 * 60 * 1000; // Five minutes.
const RELATIVE_TIME_INTERVAL = 60 * 1000; // Update "Last updated" labels every minute.

const cryptoGrid = document.getElementById("cryptoGrid");
const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

let charts = [];
let lastUpdatedEntries = [];

/**
 * Injects shimmer placeholders while real data is loading from the API.
 */
function showLoadingPlaceholders() {
  cryptoGrid.innerHTML = "";

  for (let index = 0; index < 10; index += 1) {
    const card = document.createElement("article");
    card.className = "crypto-card skeleton-card";
    card.style.animationDelay = `${index * 0.08}s`;
    card.innerHTML = `
      <div class="card-header">
        <div class="skeleton avatar" aria-hidden="true"></div>
        <div class="card-title">
          <div class="skeleton text"></div>
          <div class="skeleton text short"></div>
        </div>
      </div>
      <div class="skeleton price" aria-hidden="true"></div>
      <div class="skeleton chart" aria-hidden="true"></div>
      <div class="skeleton footer" aria-hidden="true"></div>
    `;
    cryptoGrid.appendChild(card);
  }
}

/**
 * Fetches market data and re-renders the crypto card grid.
 */
async function fetchAndRender() {
  try {
    const response = await fetch(API_URL);

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const data = await response.json();
    renderCryptoCards(data);
  } catch (error) {
    renderErrorState(error);
  }
}

/**
 * Builds the card markup for each cryptocurrency and renders sparkline charts.
 * @param {Array} coins - Raw market data returned by the CoinGecko API.
 */
function renderCryptoCards(coins) {
  // Destroy existing charts to prevent memory leaks before re-rendering.
  charts.forEach((chart) => chart.destroy());
  charts = [];
  lastUpdatedEntries = [];

  cryptoGrid.innerHTML = "";

  const fetchTimestamp = Date.now();

  coins.forEach((coin, index) => {
    const card = document.createElement("article");
    card.className = "crypto-card";
    card.style.animationDelay = `${index * 0.08}s`;

    const header = document.createElement("div");
    header.className = "card-header";
    header.innerHTML = `
      <img src="${coin.image}" alt="${coin.name} logo" loading="lazy" />
      <div class="card-title">
        <h3>${coin.name}</h3>
        <span>${coin.symbol.toUpperCase()}</span>
      </div>
    `;

    const price = document.createElement("p");
    price.className = "card-price";
    price.textContent = priceFormatter.format(coin.current_price);

    const chartWrapper = document.createElement("div");
    chartWrapper.className = "chart-wrapper";
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${coin.name} price trend for the last 7 days`);
    chartWrapper.appendChild(canvas);

    const footer = document.createElement("p");
    footer.className = "card-footer";
    footer.textContent = "Last updated: Just now";

    card.appendChild(header);
    card.appendChild(price);
    card.appendChild(chartWrapper);
    card.appendChild(footer);
    cryptoGrid.appendChild(card);

    const chart = createSparklineChart(canvas, coin.sparkline_in_7d?.price || []);
    charts.push(chart);

    lastUpdatedEntries.push({ element: footer, timestamp: fetchTimestamp });
  });

  updateRelativeTimes();
}

/**
 * Renders a minimalist line chart for the seven-day sparkline data.
 * @param {HTMLCanvasElement} canvas - Target canvas element.
 * @param {number[]} prices - Seven-day sparkline price points.
 * @returns {Chart}
 */
function createSparklineChart(canvas, prices) {
  const context = canvas.getContext("2d");

  return new Chart(context, {
    type: "line",
    data: {
      labels: prices.map((_, index) => index),
      datasets: [
        {
          data: prices,
          borderColor: "rgba(91, 141, 255, 0.95)",
          borderWidth: 2,
          tension: 0.35,
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
      },
      scales: {
        x: { display: false },
        y: { display: false },
      },
      elements: {
        line: { borderCapStyle: "round" },
      },
    },
  });
}

/**
 * Updates the "Last updated" labels to show relative time since the latest fetch.
 */
function updateRelativeTimes() {
  const now = Date.now();

  lastUpdatedEntries.forEach(({ element, timestamp }) => {
    const minutesAgo = Math.round((now - timestamp) / 60000);

    if (minutesAgo <= 0) {
      element.textContent = "Last updated: Just now";
      return;
    }

    const label = minutesAgo === 1 ? "1 minute ago" : `${minutesAgo} minutes ago`;
    element.textContent = `Last updated: ${label}`;
  });
}

/**
 * Displays an error message when the API is unavailable.
 * @param {Error} error - The error thrown during fetching.
 */
function renderErrorState(error) {
  cryptoGrid.innerHTML = `
    <div class="error-state">
      <h3>We could not load market data right now.</h3>
      <p>${error.message}</p>
      <p class="error-hint">Trying again automatically...</p>
    </div>
  `;
}

// Initialise the dashboard once the DOM is ready.
document.addEventListener("DOMContentLoaded", () => {
  showLoadingPlaceholders();
  fetchAndRender();

  setInterval(fetchAndRender, REFRESH_INTERVAL);
  setInterval(updateRelativeTimes, RELATIVE_TIME_INTERVAL);
});
