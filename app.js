const TROY_OUNCE_IN_GRAMS = 31.1034768;

const metalCodes = {
  gold: "gold",
  silver: "silver",
};

const form = document.querySelector("[data-form]");
const errorEl = document.querySelector("[data-error]");
const statusEl = document.querySelector("[data-status]");
const marketEl = document.querySelector("[data-market]");
const updatedEl = document.querySelector("[data-updated]");
const materialEl = document.querySelector("[data-material]");
const weightEl = document.querySelector("[data-weight]");
const storeEl = document.querySelector("[data-store]");
const storeNoteEl = document.querySelector("[data-store-note]");
const differenceEl = document.querySelector("[data-difference]");
const differenceNoteEl = document.querySelector("[data-difference-note]");
const differenceCard = document.querySelector("[data-difference-card]");
const noteEl = document.querySelector("[data-note]");

const weightInput = document.querySelector("#weight");
const unitSelect = document.querySelector("#unit");
const metalSelect = document.querySelector("#metal");
const currencySelect = document.querySelector("#currency");
const storeInput = document.querySelector("#storePrice");
const submitButton = form.querySelector("button[type='submit']");

const state = {
  pricePerOz: null,
  currency: null,
  metal: null,
  timestamp: null,
};

const formatNumber = (value, currency) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
  }).format(value);

const formatWeight = (value, unit) => {
  if (unit === "g") {
    return `${value.toFixed(2)} g`;
  }
  return `${value.toFixed(4)} oz troy`;
};

const setStatus = (text) => {
  statusEl.textContent = text;
};

const setError = (message) => {
  errorEl.textContent = message;
  errorEl.hidden = !message;
};

const setLoading = (isLoading) => {
  submitButton.disabled = isLoading;
  submitButton.textContent = isLoading ? "Fetching price..." : "Fetch price & calculate";
};

const toTroyOunces = (weight, unit) =>
  unit === "g" ? weight / TROY_OUNCE_IN_GRAMS : weight;

const calculateAndRender = () => {
  if (!state.pricePerOz) {
    return;
  }

  const weightValue = parseFloat(weightInput.value);
  if (!Number.isFinite(weightValue) || weightValue <= 0) {
    return;
  }

  const unit = unitSelect.value;
  const currency = currencySelect.value;

  const troyOz = toTroyOunces(weightValue, unit);
  const materialValue = state.pricePerOz * troyOz;

  marketEl.textContent = formatNumber(state.pricePerOz, currency);
  if (state.timestamp) {
    const timestampValue =
      state.timestamp > 1e12 ? state.timestamp : state.timestamp * 1000;
    updatedEl.textContent = `Updated ${new Date(timestampValue).toLocaleString()}`;
  } else {
    updatedEl.textContent = "Updated just now";
  }
  materialEl.textContent = formatNumber(materialValue, currency);
  weightEl.textContent = `${formatWeight(weightValue, unit)} • ${troyOz.toFixed(4)} oz troy`;

  const storeValue = parseFloat(storeInput.value);
  if (Number.isFinite(storeValue) && storeValue >= 0) {
    storeEl.textContent = formatNumber(storeValue, currency);
    storeNoteEl.textContent = "Your listed price";

    const difference = storeValue - materialValue;
    const differenceLabel = difference >= 0 ? "Store premium" : "Below material value";
    differenceEl.textContent = formatNumber(Math.abs(difference), currency);
    differenceNoteEl.textContent = `${differenceLabel} (${difference.toFixed(2)} net)`;

    differenceCard.style.borderColor =
      difference >= 0 ? "rgba(200, 155, 60, 0.6)" : "rgba(47, 111, 123, 0.6)";
  } else {
    storeEl.textContent = "—";
    storeNoteEl.textContent = "Add a store price to compare";
    differenceEl.textContent = "—";
    differenceNoteEl.textContent = "Awaiting store price";
    differenceCard.style.borderColor = "rgba(47, 111, 123, 0.35)";
  }

  noteEl.textContent = "Material value uses spot pricing per troy ounce.";
};

const fetchPrice = async () => {
  const metal = metalSelect.value;
  const currency = currencySelect.value;
  const metalCode = metalCodes[metal];

  setError("");
  setLoading(true);
  setStatus("Fetching live price...");

  try {
    const url = `/api/price?metal=${encodeURIComponent(
      metalCode
    )}&currency=${encodeURIComponent(currency)}`;

    const response = await fetch(url);
    if (!response.ok) {
      let message = `Unable to fetch price (status ${response.status}).`;
      try {
        const body = await response.json();
        if (body && body.error) {
          message = body.error;
        }
      } catch (error) {
        // Ignore JSON parsing errors and keep default message.
      }
      throw new Error(message);
    }

    const data = await response.json();
    if (!data || typeof data.price !== "number") {
      throw new Error("Unexpected response format from the pricing API.");
    }

    state.pricePerOz = data.price;
    state.currency = currency;
    state.metal = metal;
    state.timestamp = data.timestamp;

    setStatus(`Live ${metal} price loaded.`);
    calculateAndRender();
  } catch (error) {
    setStatus("Price fetch failed.");
    setError(error.message || "Unable to fetch price.");
  } finally {
    setLoading(false);
  }
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  fetchPrice();
});

[weightInput, unitSelect, storeInput].forEach((input) => {
  input.addEventListener("input", () => {
    calculateAndRender();
  });
});

[metalSelect, currencySelect].forEach((input) => {
  input.addEventListener("change", () => {
    if (state.pricePerOz) {
      setStatus("Selections changed. Fetch again to update pricing.");
    }
    calculateAndRender();
  });
});
