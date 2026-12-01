import { memo, useMemo } from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import genMatrix from "react-native-qrcode-svg/src/genMatrix";

/**
 * PSC custom QR (client, Nov 27: "a custom QR with PSC in the middle") —
 * drawn from the real QR matrix, styled like the Figma QR-Code art
 * (8653:6450): rounded #121212 tile, every data module a round dot, the
 * three finder patterns as rounded squares, and the PSC star (Figma
 * "Star 1" 8819:9256) in a cleared centre.
 *
 * Error correction is H (30%): the cleared centre covers ~7% of the
 * modules, so the code still scans.
 */
// Figma "Star 1", 24 × 24
const STAR_D =
  "M12 0C12 0 12.6621 6.17992 15.2411 8.75891C17.8201 11.3379 24 12 24 12C24 12 17.8201 12.6621 15.2411 15.2411C12.6621 17.8201 12 24 12 24C12 24 11.3379 17.8201 8.75891 15.2411C6.17992 12.6621 0 12 0 12C0 12 6.17992 11.3379 8.75891 8.75891C11.3379 6.17992 12 0 12 0Z";

const QUIET = 1.5; // modules of margin inside the tile
const DOT = 0.8; // dot diameter / module

const PscQRCode = ({
  value,
  size = 216,
  color = "#FFFFFF",
  backgroundColor = "#121212",
  borderRadius = 24,
}) => {
  const matrix = useMemo(() => {
    try {
      return genMatrix(String(value || " "), "H");
    } catch (e) {
      return null;
    }
  }, [value]);

  if (!matrix) return null;
  const n = matrix.length;
  const cell = size / (n + QUIET * 2);
  const off = QUIET * cell;

  // finder patterns occupy 7 × 7 in three corners
  const inFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  // cleared centre, odd number of modules, ~26% of the side
  let hole = Math.round(n * 0.26);
  if (hole % 2 === 0) hole += 1;
  const h0 = (n - hole) / 2;
  const inHole = (r, c) => r >= h0 && r < h0 + hole && c >= h0 && c < h0 + hole;

  const dots = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!matrix[r][c] || inFinder(r, c) || inHole(r, c)) continue;
      dots.push(
        <Circle
          key={`${r}-${c}`}
          cx={off + (c + 0.5) * cell}
          cy={off + (r + 0.5) * cell}
          r={(DOT * cell) / 2}
          fill={color}
        />,
      );
    }
  }

  // rounded-square finder: 7 × 7 ring (1 module thick) + 3 × 3 centre
  const finder = (r, c) => {
    const x = off + c * cell;
    const y = off + r * cell;
    const s = 7 * cell;
    return (
      <G key={`f-${r}-${c}`}>
        <Rect
          x={x + cell / 2}
          y={y + cell / 2}
          width={s - cell}
          height={s - cell}
          rx={cell * 1.9}
          fill="none"
          stroke={color}
          strokeWidth={cell}
        />
        <Rect x={x + 2 * cell} y={y + 2 * cell} width={3 * cell} height={3 * cell} rx={cell * 0.9} fill={color} />
      </G>
    );
  };

  const starSize = hole * cell * 0.62;
  const starX = size / 2 - starSize / 2;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Rect x={0} y={0} width={size} height={size} rx={borderRadius} fill={backgroundColor} />
      {dots}
      {finder(0, 0)}
      {finder(0, n - 7)}
      {finder(n - 7, 0)}
      <Path
        d={STAR_D}
        fill={color}
        transform={`translate(${starX} ${starX}) scale(${starSize / 24})`}
      />
    </Svg>
  );
};

export default memo(PscQRCode);
