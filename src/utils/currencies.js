import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { get } from "../services/ApiRequest";

/**
 * Currencies offered in PSC pickers (from Create Event › Add Items) with the
 * flag (ISO country / "eu") and symbol used to show prices.
 */
export const CURRENCIES = [
  { id: "USD", title: "US Dollar", flag: "us", symbol: "$" },
  { id: "EUR", title: "Euro", flag: "eu", symbol: "€" },
  { id: "GBP", title: "British Pound", flag: "gb", symbol: "£" },

  { id: "AED", title: "UAE Dirham", flag: "ae", symbol: "AED " },
  { id: "SAR", title: "Saudi Riyal", flag: "sa", symbol: "SAR " },
  { id: "QAR", title: "Qatari Riyal", flag: "qa", symbol: "QAR " },
  { id: "KWD", title: "Kuwaiti Dinar", flag: "kw", symbol: "KWD " },

  { id: "INR", title: "Indian Rupee", flag: "in", symbol: "₹" },
  { id: "PKR", title: "Pakistani Rupee", flag: "pk", symbol: "Rs " },
  { id: "BDT", title: "Bangladeshi Taka", flag: "bd", symbol: "৳" },
  { id: "LKR", title: "Sri Lankan Rupee", flag: "lk", symbol: "Rs " },
  { id: "NPR", title: "Nepalese Rupee", flag: "np", symbol: "Rs " },

  { id: "CAD", title: "Canadian Dollar", flag: "ca", symbol: "CA$" },
  { id: "AUD", title: "Australian Dollar", flag: "au", symbol: "A$" },
  { id: "NZD", title: "New Zealand Dollar", flag: "nz", symbol: "NZ$" },

  { id: "CNY", title: "Chinese Yuan", flag: "cn", symbol: "¥" },
  { id: "JPY", title: "Japanese Yen", flag: "jp", symbol: "¥" },
  { id: "KRW", title: "South Korean Won", flag: "kr", symbol: "₩" },

  { id: "ZAR", title: "South African Rand", flag: "za", symbol: "R " },
  { id: "NGN", title: "Nigerian Naira", flag: "ng", symbol: "₦" },
  { id: "EGP", title: "Egyptian Pound", flag: "eg", symbol: "E£" },

  { id: "BRL", title: "Brazilian Real", flag: "br", symbol: "R$" },
  { id: "ARS", title: "Argentine Peso", flag: "ar", symbol: "ARS " },
  { id: "MXN", title: "Mexican Peso", flag: "mx", symbol: "MX$" },

  { id: "TRY", title: "Turkish Lira", flag: "tr", symbol: "₺" },
  { id: "CHF", title: "Swiss Franc", flag: "ch", symbol: "CHF " },
  { id: "SEK", title: "Swedish Krona", flag: "se", symbol: "SEK " },
  { id: "NOK", title: "Norwegian Krone", flag: "no", symbol: "NOK " },
  { id: "DKK", title: "Danish Krone", flag: "dk", symbol: "DKK " },
];

export const findCurrency = (id) =>
  CURRENCIES.find((c) => c.id === id) || CURRENCIES[0];

/** Settings › Preferred Currency list (Figma 2268:3483): country → currency. */
export const PREFERRED_COUNTRIES = [
  {
    name: "United States of America",
    code: "US",
    currency: "USD",
    symbol: "$",
  },
  { name: "United Kingdom", code: "GB", currency: "GBP", symbol: "£" },
  { name: "Canada", code: "CA", currency: "CAD", symbol: "$" },
  { name: "Australia", code: "AU", currency: "AUD", symbol: "$" },
  { name: "Switzerland", code: "CH", currency: "CHF", symbol: "Fr" },
  { name: "Germany", code: "DE", currency: "EUR", symbol: "€" },
  { name: "France", code: "FR", currency: "EUR", symbol: "€" },
  { name: "United Arab Emirates", code: "AE", currency: "AED", symbol: "د.إ" },
  { name: "Saudi Arabia", code: "SA", currency: "SAR", symbol: "﷼" },
  { name: "Pakistan", code: "PK", currency: "PKR", symbol: "₨" },
  { name: "India", code: "IN", currency: "INR", symbol: "₹" },
  { name: "China", code: "CN", currency: "CNY", symbol: "¥" },
  { name: "Japan", code: "JP", currency: "JPY", symbol: "¥" },
  { name: "Singapore", code: "SG", currency: "SGD", symbol: "$" },
  { name: "Brazil", code: "BR", currency: "BRL", symbol: "R$" },
  { name: "Mexico", code: "MX", currency: "MXN", symbol: "$" },
  { name: "Spain", code: "ES", currency: "EUR", symbol: "€" },
  { name: "Italy", code: "IT", currency: "EUR", symbol: "€" },
  { name: "Turkey", code: "TR", currency: "TRY", symbol: "₺" },
  { name: "South Africa", code: "ZA", currency: "ZAR", symbol: "R" },
];

/* ─────────────────────────── preferred display currency ──────────────────
 * Settings › Accessibility › Preferred Currency stores the picked country
 * (profile.prefferedCountry); prices across the app are shown in that
 * country's currency, converted with the day's rates (GET career/fx, USD
 * base, cached on the server). Without a pick — or before the rates arrive
 * — a price stays in its own currency.
 */
let fxRates = null; // { USD: 1, EUR: 0.92, … }
let fxPromise = null;
const fxListeners = new Set();

export const loadFxRates = () => {
  if (fxRates) return Promise.resolve(fxRates);
  if (!fxPromise) {
    fxPromise = get("career/fx")
      .then((r) => {
        const rates = r?.data?.data?.rates;
        if (rates && typeof rates === "object") {
          fxRates = rates;
          fxListeners.forEach((fn) => fn(rates));
        }
        return fxRates;
      })
      .catch(() => null)
      .finally(() => {
        // a failed load can be tried again on the next price shown
        if (!fxRates) fxPromise = null;
      });
  }
  return fxPromise;
};

/** The user's display currency ({ code, symbol }) or null when not picked. */
export const preferredCurrencyOf = (userData) => {
  const name = userData?.profile?.prefferedCountry;
  if (!name) return null;
  const c = PREFERRED_COUNTRIES.find((x) => x.name === name);
  if (!c) return null;
  const known = CURRENCIES.find((x) => x.id === c.currency);
  return { code: c.currency, symbol: known?.symbol || c.symbol };
};

/** amount in `from` → `to` with the loaded rates (null when not possible). */
export const convertAmount = (amount, from, to, rates = fxRates) => {
  const v = Number(amount);
  if (!Number.isFinite(v)) return null;
  const f = String(from || "USD").toUpperCase();
  const t = String(to || "USD").toUpperCase();
  if (f === t) return v;
  if (!rates || !rates[f] || !rates[t]) return null;
  return (v / rates[f]) * rates[t];
};

/**
 * Hook: `money(amount, currency)` → "€55.20" in the user's display currency
 * (or the original currency when there is no pick / no rate).
 */
export const useDisplayMoney = () => {
  const userData = useSelector((state) => state.users?.userData);
  const pref = preferredCurrencyOf(userData);
  const [rates, setRates] = useState(fxRates);
  useEffect(() => {
    if (!pref) return undefined;
    if (fxRates) {
      setRates(fxRates);
      return undefined;
    }
    fxListeners.add(setRates);
    loadFxRates();
    return () => fxListeners.delete(setRates);
  }, [pref?.code]);

  return (amount, currency, { decimals = 2, symbolOf } = {}) => {
    const from = String(currency || "USD").toUpperCase();
    const ownSymbol = symbolOf ? symbolOf(from) : findCurrency(from)?.symbol || "$";
    const v = Number(amount) || 0;
    if (pref && pref.code !== from) {
      const out = convertAmount(v, from, pref.code, rates);
      if (out != null) return `${pref.symbol}${out.toFixed(decimals)}`;
    }
    return `${ownSymbol}${v.toFixed(decimals)}`;
  };
};
