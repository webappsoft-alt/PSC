import moment from "moment";

/**
 * Client (Nov 2026): "sentences all start with a capital letter" — moment's
 * relative time ("a few seconds ago", "an hour ago") rendered lowercase in
 * every post/comment/radio timestamp. One locale override, loaded once at
 * app start, fixes every `fromNow()` in the app. The future form keeps its
 * sentence case too ("In a few seconds"), not "In A few seconds".
 */
const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

moment.updateLocale("en", {
  relativeTime: {
    future: (s) => `In ${lower(s)}`,
    past: "%s ago",
    s: "A few seconds",
    ss: "%d seconds",
    m: "A minute",
    mm: "%d minutes",
    h: "An hour",
    hh: "%d hours",
    d: "A day",
    dd: "%d days",
    w: "A week",
    ww: "%d weeks",
    M: "A month",
    MM: "%d months",
    y: "A year",
    yy: "%d years",
  },
});

/** First letter uppercase — for any other dynamic sentence. */
export const sentenceCase = (s) =>
  typeof s === "string" && s.length ? s.charAt(0).toUpperCase() + s.slice(1) : s;

export default moment;
