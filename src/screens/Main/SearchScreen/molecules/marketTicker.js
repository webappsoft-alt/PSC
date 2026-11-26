/**
 * Search-Posts topic ticker (Figma 8515:12238) — DESIGN ONLY (client, Nov
 * 2026: "not functional"): the biggest market capitalisations of the picked
 * industry. Technology is the Figma content verbatim; the other industries
 * use the same layout with sample figures until a market-data feed exists.
 */

// Figma sparkline vectors (56 × 22 area, 2pt line)
export const SPARK_DOWN = {
  line: "M0.386871 7.08654L6.4421 9.62695C6.90432 9.82087 7.43939 9.6453 7.7255 9.23374C8.69859 7.83398 10.9816 5.04659 12.8501 6.56968C15.2954 8.56296 15.438 0.439261 18.2929 1.03291C19.7128 1.32815 20.0119 5.11126 21.2904 8.26769C22.1802 10.4644 22.601 11.6461 23.6474 11.9045C23.9458 11.9782 24.2409 11.8177 24.4304 11.5758L29.1645 5.53407C29.2622 5.40933 29.4383 5.37836 29.5727 5.46224C29.7074 5.54626 29.8837 5.51503 29.9814 5.38989L32.5315 2.12117C32.9661 1.56401 33.8258 1.6212 34.1829 2.23103L36.126 5.55002C36.3898 6.0006 36.9559 6.17239 37.4256 5.94444L38.0758 5.62894C38.4625 5.44125 38.9259 5.52175 39.2267 5.82887L43.2821 9.96932C43.6474 10.3423 44.2382 10.3715 44.6385 10.0363L49.4456 6.01093C49.7385 5.76562 50.1457 5.70869 50.4947 5.86423L50.6271 5.92322C51.147 6.15495 51.7552 5.90651 51.9643 5.37702L53.1051 2.48716C53.3803 1.79016 54.296 1.63224 54.7887 2.19682L56.7084 4.39648",
  lineBox: { width: 58, height: 13 },
  area: "M6.56983 9.45126L0 6.51264V22H56V1.03249L55.2179 0.794224L50.9944 5.63899L49.2738 5.16245L43.9553 9.68953L43.3296 10.0866L37.933 4.76534L36.2905 5.63899L33.3184 0.794224H32.771L29.3296 4.76534H28.9385L26.5922 7.78339L23.8548 11.3574L23.1508 11.8339L21.5866 10.0072L18.3017 0.635379L17.5196 0L16.2682 0.635379L14 5.79783L13.1397 6.51264L11.419 5.40072L9.85475 5.79783L6.56983 9.45126Z",
};
export const SPARK_UP = {
  line: "M0.416656 15.3965L5.38116 17.6719C5.92997 17.9234 6.57497 17.6419 6.76589 17.0692C7.8228 13.8986 11.0382 4.92293 13.0584 6.56968C15.5037 8.56296 15.6463 0.439261 18.5012 1.03291C19.9211 1.32815 20.2202 5.11126 21.4987 8.26769C22.3885 10.4644 22.8093 11.6461 23.8557 11.9045C24.154 11.9782 24.4492 11.8177 24.6387 11.5758L29.3727 5.53407C29.4705 5.40933 29.6465 5.37836 29.781 5.46224C29.9156 5.54626 30.092 5.51503 30.1896 5.38989L32.7397 2.12117C33.1744 1.56401 34.0341 1.6212 34.3912 2.23103L36.3343 5.55002C36.5981 6.0006 37.1642 6.17239 37.6339 5.94444L38.284 5.62894C38.6708 5.44125 39.1342 5.52175 39.435 5.82887L43.4904 9.96932C43.8557 10.3423 44.4465 10.3715 44.8468 10.0363L49.6539 6.01093C49.9468 5.76562 50.354 5.70869 50.703 5.86423L51.0912 6.03724C51.5032 6.22087 51.9872 6.1059 52.2726 5.75657L55.2724 2.0852C55.6163 1.66437 56.2333 1.59518 56.6618 1.92939L56.8375 2.06646",
  lineBox: { width: 58, height: 19 },
  area: "M5 15.8125L0 13.0625V22H56V1.03249L55.2179 0.794224L50.9944 5.63899L49.2738 5.16246L43.9553 9.68953L43.3296 10.0866L37.933 4.76534L36.2905 5.63899L33.3184 0.794224H32.771L29.3296 4.76534H28.9385L26.5922 7.78339L23.8548 11.3574L23.1508 11.8339L21.5866 10.0072L18.3017 0.635379L17.5196 0L16.2682 0.635379L14 5.79783L13.1397 6.51264L11.419 5.40072L9.85475 5.79783L5 15.8125Z",
};

// Figma logos (10 × 10 r2), exported @3x
const LOGO = {
  NVDA: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAACE4AAAhOAFFljFgAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAAA9RJREFUeAHFl39InHUcx1/Pc9754/S8c+dvM3U7sxKdsxUZuTOk3JJBlAStgSyI2h8JQeCghcjqnwlJ1IqCYDCG0R8FG0VSc1KzaAbmWjMUddPp1GOe553e6enT5x5d1Dr1LHd7w3Hf58vn+bw/38/38/58v4/CKpq+wLqcSIOm4VRRnWwhNJZ7UGltrubkrTlFJ/2avGUDHTLM485iWF2iqmkvwzrxW+0MRYH0L3KPjzLD0Xbqhb2e6MFqMhJQhbSBaENhjyp/O4kyZLFOlbuEGDaJzKRdErFxbQNFY8xzkZCItpBYob78W2KN1hUdhkEg6OGdDttGjiIjvtfqpDznJUyGJM5eeY3ZwLiQJ1GZ9wY51op/BRcJ1iU2G9Opvf9DfIFJOgaaucdWwbaEfO5LrcVuLqStt47i9OepdhwTusgIb2HN4oqLsfLyI11Mzw/x6/hp6kpOoyxrxEswZ/sO8/1QC4ceOs/FkRN0yXizWHPF/qAb9/x1SW8ilrhsFoM+eiZPse+B9zCb0shJ3k339Y9IiXNQmnkA3+KUZCiVSLGunM70vUJxxnPM+kdxzQ3wRP4xvXjsZgft/Y0SnJeD5V/ROdxCS2cuF4aO879XHILL9zuf9x5gf/EnfDdwFEVRuDA8RYIphcr8I7LKMT7trsTtv0pFXgNlOYeIFIocENpGRkmxWezOPiwV/DDdox/jW3BJKalkJpfhsO8lz/Y4BsWk267IycqW6Hg2MMa5wTdDcdLodBEvhaeF6vgfhbxh/Jsn/rvzd3/Yvq6Fsmr3n4jjDdtISyrWHbjmrmBULDIKMhO4SnpiCR7/GJq2QHJsrpSnKpIbZE7Sn2XZycjMT/K+nbTEB7nm6RK7xbDEhj0Habp9ssBeTW3R+9jiC6gqaEaT/luY+rSu6eodb5NpKcVoMFNXeorFpTmeLDzOpPeyNJsT/Dz6Aful6TyW/zoTnstM+wfCEqtrpWvw5jk+631WHHsZcf9IUeo+tttq+O1GmyRiNZUS0Df9R7g00UaubaV1mk0ZZCWX8+WlV3k0f+2jPizxil9N/y1JSj2Ba0x5+3HuaOQP15nVHVT012scLZRmvMDYTLc+W5L+ohTjBEXpNWRbdkkHDH9ghJVTvDGFGDVBHIzKMVjKhLcPi0gqND8++4v0awfzi25SZCtC8Mih4Q/exBZXQFALiNwm5Xkae0Ih3oUbMvZERhwN3LUbiCrLPU/00aNKojuJNjRaVYOJVhkMEy0IV/NTnFSbqnCry1RFhVw4dC5uuyCtflWEVL+ld229jmRLDXO0Nj2DOzT3J3NKVIB6y03ZAAAAAElFTkSuQmCC",
  AMD: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAACE4AAAhOAFFljFgAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAAA0BJREFUeAHFVzlIY2EQ/oyrqCheYKOFKKJWYiOCV7waFaxEbYx2dhaCRyFZsBOELWzstLAUFEQ8cddGu10QRRR9Ih6diiLemZ1/NnmbTfKOhCf7wSQv8//5v5l5M/PmAX+RweJl2WIhh+UniwcRkM+ifQJhqGh+Lh2OkcbHx1NiYiLFxcWZkavootfokNLSUtI0jZ6enmzL8/Mzvb29UU1NjZmBX+GPv+Gm4uJiury8pGjhdrvNiLdgJ3wlJSV0cXHhJDG5YAOHh4doaGgAew4+M0zEev+3XXyxu/Ho6AiVlZURCTiRsLu7i9zcXNiFbeLq6mo0NzfD6/VGXI/WY8tQK2+qqqqwuLiI7OxsOAVL4traWiHNysqCkzAlVp7Oz8/rnkYbzpiJh4aG/glvcnIynIJpcoV6qIyor68P23dwcIDb21vJapUTdmFY5AsLC5aNYnV1lTIzM6mwsJDOzs6cbSBG2NjYQHd3t3h7cnIi5cbktv4bM/H6+jo6Oztxc3Oj646Pj9HU1ITz83PLkJveY3XA3t5emF5519fXh7u7u4hrqr2mpqaaHQ1llmmNRLLcqqzUfyz3WBF/FgxDnZ6ejry8PLmH19fXonO5XODhQBLo8fFRdMq7oqIiCfvr66v+oOBhAKenp3h/fzeiiJzuIyMj5PP5aGdnRx9j2BDRbW9vU1pamugHBwdFNzo6Sj09PXL98fEh3+oZPjY2ZlRS4Up1ICcJ8XNYDgjUpCIOYHZ2ltra2ujl5UV+K2KPxyPXFRUVlJOTQ+Pj4/K7tbXVHnFLS4tYzaVB+/v7tLm5KcYEiNfW1ohDSBxuWlpakr3BxGVlZXIOt1jiW0Bzc3P2Gkh/fz8eHh6QkJAg00ddXR3Ky8v19eXlZQwPD0urHBgYMKzZlJQUJCUlgaMWtqaIvwcrCgoKwKHB1dWV/pBQRqi6Dcbk5CQaGxulawVDlRHPaDKtTExMgEddsMehvL9UVv9gcQc0XV1d4BEV7e3t0okUpqam0NHRgenpaVlTGatwf38vhvF9FkIOuVzPzMzIPhUt1VJXVlZCib+pDzVcazBp6CbDeSz7tGAL8vGfXmEC6IXFgB+jbOHP20NGgOg3GJZMj/Z4ivMAAAAASUVORK5CYII=",
  FOXCONN: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAACE4AAAhOAFFljFgAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAOdEVYdFNvZnR3YXJlAEZpZ21hnrGWYwAAAexJREFUeAHtl8FLVFEUxn/P0ZlJTCcytSZybJMi2pRWCG2mNi6iCYqwQHRhEBVYf0FStKggchEGLltkILkqjYQZoV2hgRNJDc1ATJY1ZUwNOQ2+zr09RmqrPkHeD7777nn3cb53z+JyLliYpukTXRZFzJVnStTF/8jLgChhrj4J5aU8Dcs4IY8A9pAU7XGJabdMurEPn2jBUPWXSRB7iSpjkzWgiDXCMXaMHeNl8fH7L0amZvW8WA3XHr1h7NUc2zd5aW+s4u5EkpoKD7FUhv6OJnqHpgkHt/Jw8gNXwvXcGIvjl2+PNNfwePoTufwiPxbydOz30z/+jupyD/lFk5OtfgaiiUJ8THJcOLRzacfP4mk2elz4Skt0Am+Ji5FzBwjVV/L+a5Y7p5u59TTOYFeQ9M8chxsqGe1t43yojsjMZ+717KXv6C6exOZ00vtnWrl5olH/lGKgc7eOhydTVGwoXtrxljI3x1u26V3NZ38z9DzFqcEXzMxm6DlYy8UHMYbP7uP66FuuhhsYf/1Fr7fU+uhs28ElWU9ncrQ3VfEtm9OJy7wurepydyHeXOoulN05qx1jx3h9GEexn5fKeAL7ua1OLtXnqhY3gD0kDcOoK5JhXoIQfzv8VTe1vP5F3SqsC9ZKExH1WdXV/AEvyMXJZyzIzQAAAABJRU5ErkJggg==",
};

const SOURCE_NASDAQ = "INDEXNASDAQ: .IXIC";
const SOURCE_SP = "INDEXSP: .INX";

// [symbol, price, market cap, change %]
const SAMPLE = {
  Technology: [
    ["NVDA", "$228.08", "$4.422T", -1.25],
    ["AMD", "$184.36", "$310B", 4.25],
    ["FOXXCON", "$146.17", "$458B", -2.67],
  ],
  Politics: [["LMT", "$470.12", "$111B", 0.84], ["RTX", "$122.40", "$163B", -0.42], ["GD", "$301.55", "$83B", 1.12]],
  Finance: [["JPM", "$248.30", "$695B", 0.95], ["V", "$342.18", "$660B", -0.31], ["MA", "$561.02", "$515B", 0.64]],
  Travel: [["BKNG", "$5,120", "$170B", 1.05], ["ABNB", "$132.40", "$83B", -1.38], ["MAR", "$281.70", "$78B", 0.52]],
  Sports: [["NKE", "$74.10", "$110B", -0.88], ["ADS", "$212.60", "$38B", 1.21], ["LULU", "$318.40", "$39B", -0.47]],
  Automotive: [["TSLA", "$342.90", "$1.10T", 2.36], ["TM", "$178.20", "$238B", -0.54], ["BYD", "$36.10", "$105B", 1.48]],
  Music: [["SPOT", "$462.30", "$94B", 1.67], ["UMG", "$24.80", "$45B", -0.62], ["WMG", "$31.20", "$16B", 0.38]],
  Entertainment: [["NFLX", "$880.40", "$377B", 0.91], ["DIS", "$112.60", "$204B", -0.73], ["SONY", "$22.40", "$135B", 0.44]],
  Fashion: [["MC", "€640.20", "$330B", -1.12], ["RMS", "€2,310", "$250B", 0.58], ["ITX", "€51.40", "$165B", 0.83]],
  Animals: [["ZTS", "$171.30", "$78B", 0.36], ["IDXX", "$432.80", "$35B", -0.94], ["CHWY", "$33.60", "$14B", 1.72]],
  Food: [["NESN", "CHF 86.10", "$250B", -0.28], ["PEP", "$152.40", "$209B", 0.41], ["KO", "$63.90", "$275B", 0.22]],
  Gaming: [["TCEHY", "$53.20", "$490B", 1.18], ["NTDOY", "$14.60", "$75B", -0.66], ["EA", "$148.30", "$39B", 0.57]],
  Education: [["PRSO", "£12.10", "$11B", 0.48], ["DUOL", "$330.50", "$15B", 2.04], ["CHGG", "$1.90", "$0.2B", -3.12]],
  Health: [["LLY", "$798.60", "$758B", 1.32], ["NVO", "$104.20", "$470B", -0.85], ["UNH", "$590.40", "$543B", 0.29]],
};

export const marketFor = (topic) => {
  const rows = SAMPLE[topic] || SAMPLE.Technology;
  return {
    asOf: "18 Nov 2026",
    source: topic === "Technology" || !SAMPLE[topic] ? SOURCE_NASDAQ : SOURCE_SP,
    items: rows.map(([symbol, price, cap, change]) => ({
      symbol,
      price,
      cap,
      change,
      logo: LOGO[symbol === "FOXXCON" ? "FOXCONN" : symbol] || null,
    })),
  };
};

/* ─── live feed helpers (backend GET career/market?topic=…) ─────────────── */

const fmtMoney = (v, currency = "USD") => {
  if (!Number.isFinite(v)) return "";
  const sym = currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : `${currency} `;
  return `${sym}${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const fmtCap = (v) => {
  if (!Number.isFinite(v)) return "";
  const units = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ];
  for (const [n, u] of units) {
    if (v >= n) return `$${(v / n).toFixed(v / n >= 100 ? 0 : v / n >= 10 ? 1 : 3)}${u}`;
  }
  return `$${v.toFixed(0)}`;
};
const fmtVolume = (v) => (Number.isFinite(v) ? `Vol ${fmtCap(v).slice(1)}` : "");

/**
 * SVG paths for a 56 × 22 sparkline from the closes — line (2pt) and the
 * gradient area under it, same box as the Figma vectors.
 */
export const sparkPaths = (values = []) => {
  const pts = values.filter((v) => Number.isFinite(v));
  if (pts.length < 2) return null;
  const W = 56;
  const H = 22;
  const PAD = 1.5;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const step = W / (pts.length - 1);
  const xy = pts.map((v, i) => [i * step, PAD + (1 - (v - min) / span) * (H - PAD * 2)]);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  return { line, area, lineBox: { width: W, height: H } };
};

/** backend ticker item → the shape TickerItem renders */
export const liveMarketItem = (it) => ({
  symbol: it.symbol,
  price: fmtMoney(Number(it.price), it.currency),
  cap: Number.isFinite(Number(it.cap)) && it.cap ? fmtCap(Number(it.cap)) : fmtVolume(Number(it.volume)),
  change: Number(it.changePct) || 0,
  logo: it.logo || null,
  spark: sparkPaths(it.spark),
});
