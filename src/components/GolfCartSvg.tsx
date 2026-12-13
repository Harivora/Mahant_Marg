"use client";

import React from "react";

export interface CarTransform {
  x: number;
  y: number;
  angleDeg: number;
}

interface GolfCartSvgProps {
  cart: CarTransform;
  /** Distance travelled, drives the sants' walking step */
  walkPhase: number;
  isMoving: boolean;
  theme: "evening" | "sandstone";
}

/** One sant seen from above: saffron shoulders and upper cloth, shaved head */
function SantTopDown({ x, y, step }: { x: number; y: number; step: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <ellipse cx="1.2" cy="1.6" rx="5.4" ry="4.4" fill="#000" opacity="0.2" />
      {/* feet, alternating while walking */}
      <ellipse cx={2.6 + step} cy="-2" rx="1.6" ry="1" fill="#7c4a2a" />
      <ellipse cx={2.6 - step} cy="2" rx="1.6" ry="1" fill="#7c4a2a" />
      <ellipse cx="0" cy="0" rx="3.6" ry="5.2" fill="#ea7a17" stroke="#9a3412" strokeWidth="0.6" />
      <path d="M -2.6 -3.6 Q 0.6 0 -2.6 3.6" fill="none" stroke="#fdba74" strokeWidth="0.9" />
      <circle cx="0.4" cy="0" r="2.3" fill="#c98b5e" stroke="#8a5a3a" strokeWidth="0.4" />
    </g>
  );
}

/**
 * Swamishri's decorated golf car, drawn from above (local +x = forward).
 * White body and canopy, white & pink flower garlands around the roof edge,
 * marigold garland and red flowers on the hood, sants walking alongside.
 */
export function GolfCartSvg({ cart, walkPhase, isMoving, theme }: GolfCartSvgProps) {
  const isEvening = theme === "evening";
  const step = isMoving ? Math.sin(walkPhase / 6) * 1.6 : 0;

  // Flower garland beads around the canopy edge (alternating white / pink)
  const beads: Array<{ x: number; y: number; pink: boolean }> = [];
  const roof = { x0: -21, x1: 9, y0: -12, y1: 12 };
  const perim = 2 * (roof.x1 - roof.x0) + 2 * (roof.y1 - roof.y0);
  const n = 40;
  for (let i = 0; i < n; i++) {
    let d = (i / n) * perim;
    const w = roof.x1 - roof.x0;
    const h = roof.y1 - roof.y0;
    let bx: number;
    let by: number;
    if (d < w) {
      bx = roof.x0 + d;
      by = roof.y0;
    } else if ((d -= w) < h) {
      bx = roof.x1;
      by = roof.y0 + d;
    } else if ((d -= h) < w) {
      bx = roof.x1 - d;
      by = roof.y1;
    } else {
      d -= w;
      bx = roof.x0;
      by = roof.y1 - d;
    }
    beads.push({ x: bx, y: by, pink: i % 2 === 1 });
  }

  // Marigold swag across the hood
  const marigolds = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return { x: 15 + Math.sin(t * Math.PI) * 5.5, y: -9 + t * 18 };
  });

  return (
    <g transform={`translate(${cart.x}, ${cart.y}) rotate(${cart.angleDeg})`} pointerEvents="none">
      {/* Headlight glow in the evening */}
      {isEvening && (
        <ellipse cx="44" cy="0" rx="22" ry="13" fill="#fde68a" opacity="0.16" />
      )}

      {/* Ground shadow */}
      <rect x="-22" y="-12" width="49" height="28" rx="8" fill="#000" opacity="0.25" />

      {/* Wheels peeking out from under the body */}
      {[
        [-15, -13.4],
        [-15, 13.4],
        [16, -13.4],
        [16, 13.4],
      ].map(([wx, wy], i) => (
        <rect key={i} x={wx - 4.2} y={wy - 1.8} width="8.4" height="3.6" rx="1.4" fill="#1c1917" />
      ))}

      {/* Body */}
      <path
        d="M -23 -12.4 L 16 -12.4 Q 24.5 -12 26.5 -6 L 26.5 6 Q 24.5 12 16 12.4 L -23 12.4 Q -25 12.4 -25 10 L -25 -10 Q -25 -12.4 -23 -12.4 Z"
        fill="#f8fafc"
        stroke="#94a3b8"
        strokeWidth="0.9"
      />
      {/* Bonnet crease + headlights */}
      <path d="M 12 -10 Q 19 0 12 10" fill="none" stroke="#cbd5e1" strokeWidth="0.8" />
      <rect x="23.6" y="-10" width="2.2" height="4.2" rx="1" fill={isEvening ? "#fef9c3" : "#e2e8f0"} />
      <rect x="23.6" y="5.8" width="2.2" height="4.2" rx="1" fill={isEvening ? "#fef9c3" : "#e2e8f0"} />

      {/* Hood flowers: marigold swag and red rose ring */}
      {marigolds.map((m, i) => (
        <circle key={i} cx={m.x} cy={m.y} r="1.7" fill={i % 2 ? "#facc15" : "#f59e0b"} stroke="#b45309" strokeWidth="0.3" />
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2;
        return <circle key={i} cx={19 + Math.cos(a) * 2.6} cy={Math.sin(a) * 2.6} r="1.5" fill="#dc2626" />;
      })}
      <circle cx="19" cy="0" r="1.2" fill="#fbbf24" />

      {/* Canopy roof */}
      <rect x={roof.x0} y={roof.y0} width={roof.x1 - roof.x0} height={roof.y1 - roof.y0} rx="2.4" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
      <rect x={roof.x0 + 3} y={roof.y0 + 3} width={roof.x1 - roof.x0 - 6} height={roof.y1 - roof.y0 - 6} rx="1.6" fill="none" stroke="#e2e8f0" strokeWidth="0.7" />
      {/* Saffron pinnacle flag cloth at the centre of the canopy */}
      <circle cx="-6" cy="0" r="3.2" fill="#f97316" stroke="#c2410c" strokeWidth="0.5" />
      <circle cx="-6" cy="0" r="1.2" fill="#fde68a" />

      {/* Flower garland around the roof edge */}
      {beads.map((b, i) => (
        <circle
          key={i}
          cx={b.x}
          cy={b.y}
          r="1.45"
          fill={b.pink ? "#ec4899" : "#fdf2f8"}
          stroke={b.pink ? "#9d174d" : "#f9a8d4"}
          strokeWidth="0.35"
        />
      ))}
      {/* Fairy lights in the evening */}
      {isEvening &&
        beads
          .filter((_, i) => i % 4 === 0)
          .map((b, i) => <circle key={`l${i}`} cx={b.x} cy={b.y} r="3" fill="#fde68a" opacity="0.35" />)}

      {/* Sants walking beside and behind */}
      <SantTopDown x={-4} y={-21} step={step} />
      <SantTopDown x={-4} y={21} step={-step} />
      <SantTopDown x={-37} y={0} step={step} />
    </g>
  );
}
