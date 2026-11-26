/**
 * Chart time ranges (client, Nov 2026): 15 presets on the fine rail, 8 of
 * them as chips; YTD = Jan 1 until today. Shared by every graph.
 */
export const RANGE_PRESETS = [
  "1D", "3D", "1W", "2W", "1M", "2M", "3M", "4M", "6M", "9M", "1Y", "3Y", "5Y", "7Y", "YTD",
];
export const RANGE_CHIPS = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y", "YTD"];

export const RANGE_LABELS = {
  "1D": "1 day",
  "3D": "3 days",
  "1W": "1 week",
  "2W": "2 weeks",
  "1M": "1 month",
  "2M": "2 months",
  "3M": "3 months",
  "4M": "4 months",
  "6M": "6 months",
  "9M": "9 months",
  "1Y": "1 year",
  "3Y": "3 years",
  "5Y": "5 years",
  "7Y": "7 years",
  YTD: "Year to date",
  custom: "Custom",
};

export const RANGE_LABELS_FR = {
  "1D": "1 jour",
  "3D": "3 jours",
  "1W": "1 semaine",
  "2W": "2 semaines",
  "1M": "1 mois",
  "2M": "2 mois",
  "3M": "3 mois",
  "4M": "4 mois",
  "6M": "6 mois",
  "9M": "9 mois",
  "1Y": "1 an",
  "3Y": "3 ans",
  "5Y": "5 ans",
  "7Y": "7 ans",
  YTD: "depuis le début de l'année",
};

/** moment format for the x-axis labels of a range */
export const rangeXFormat = (range) => {
  switch (range) {
    case "1D":
      return "HH:mm";
    case "3D":
      return "ddd HH:mm";
    case "1W":
    case "2W":
      return "ddd";
    case "1M":
    case "2M":
    case "3M":
    case "4M":
      return "D MMM";
    case "3Y":
    case "5Y":
    case "7Y":
      return "MMM YY";
    default:
      return "MMM";
  }
};
