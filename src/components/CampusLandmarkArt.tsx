"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import type { CampusVenue } from "@/types/utsav";

interface LandmarkProps {
  venue: CampusVenue;
  theme: "evening" | "sandstone";
  language: "en" | "gu";
  isActive: boolean;
  hasSessionOnDay: boolean;
  sessionBadges: number[];
  /** Grows the name pill and #badge on small screens so they stay readable */
  labelScale?: number;
  /** Visible map area in follow mode; pills and badges near its edge are nudged inside it */
  viewRect?: { x: number; y: number; w: number; h: number };
  onClick: () => void;
}

/** Moves a centre point inside [min, max] keeping `half` clear; gives up (0) if the move would be large */
function nudgeInside(centre: number, half: number, min: number, max: number, limit = 120) {
  const target = Math.min(Math.max(centre, min + half), max - half);
  const d = target - centre;
  return Math.abs(d) <= limit ? d : 0;
}

/**
 * Nagara Shikhar modeled on the real BAPS Rajkot Mandir (Photos 1 & 3):
 * vertical lata ribs, bhumi ledges, vertical LED/lamp strips at evening,
 * ribbed amalaka, golden kalash & crossbar saffron dhwaja.
 */
function RajkotShikhar({
  cx,
  baseY,
  width,
  height,
  stoneMain,
  stoneShade,
  stoneTrim,
  isEvening,
  hasDhwaja = true,
  flagScale = 1,
}: {
  cx: number;
  baseY: number;
  width: number;
  height: number;
  stoneMain: string;
  stoneShade: string;
  stoneTrim: string;
  isEvening: boolean;
  hasDhwaja?: boolean;
  flagScale?: number;
}) {
  const hw = width / 2;
  const topY = baseY - height;
  const tierCount = 7;

  return (
    <g>
      <path
        d={`M ${cx - hw} ${baseY} Q ${cx - hw * 0.72} ${baseY - height * 0.56}, ${cx - hw * 0.16} ${topY} L ${cx + hw * 0.16} ${topY} Q ${cx + hw * 0.72} ${baseY - height * 0.56}, ${cx + hw} ${baseY} Z`}
        fill={stoneMain}
        stroke={stoneTrim}
        strokeWidth="1.2"
      />
      <path
        d={`M ${cx} ${topY} L ${cx + hw * 0.16} ${topY} Q ${cx + hw * 0.72} ${baseY - height * 0.56}, ${cx + hw} ${baseY} L ${cx} ${baseY} Z`}
        fill={stoneShade}
        opacity="0.45"
      />
      {/* Tiered Bhumi Cornices */}
      {Array.from({ length: tierCount }).map((_, idx) => {
        const frac = (idx + 1) / (tierCount + 1);
        const y = baseY - height * frac;
        const wAtY = hw * (1 - Math.pow(frac, 1.35) * 0.78);
        return (
          <g key={idx}>
            <line
              x1={cx - wAtY}
              y1={y}
              x2={cx + wAtY}
              y2={y}
              stroke={stoneShade}
              strokeWidth="1.1"
              opacity="0.55"
            />
            {isEvening && idx % 2 === 0 && (
              <>
                <circle cx={cx - wAtY * 0.45} cy={y} r="1.4" fill="#fde047" opacity="0.9" />
                <circle cx={cx + wAtY * 0.45} cy={y} r="1.4" fill="#fde047" opacity="0.9" />
              </>
            )}
          </g>
        );
      })}
      {/* Side Urushringa Mini-Spires */}
      <path
        d={`M ${cx - hw * 0.88} ${baseY} Q ${cx - hw * 0.76} ${baseY - height * 0.35}, ${cx - hw * 0.56} ${baseY - height * 0.45} L ${cx - hw * 0.42} ${baseY} Z`}
        fill={stoneShade}
        opacity="0.72"
      />
      <path
        d={`M ${cx + hw * 0.88} ${baseY} Q ${cx + hw * 0.76} ${baseY - height * 0.35}, ${cx + hw * 0.56} ${baseY - height * 0.45} L ${cx + hw * 0.42} ${baseY} Z`}
        fill={stoneShade}
        opacity="0.86"
      />
      {/* Amalaka & Golden Kalash */}
      <ellipse cx={cx} cy={topY - 3} rx={Math.max(4.5, hw * 0.22)} ry={3} fill="#eab308" stroke="#78350f" strokeWidth="0.8" />
      <circle cx={cx} cy={topY - 8.5} r={Math.max(2.6, hw * 0.1)} fill="#fde047" />
      <polygon
        points={`${cx - 1.5},${topY - 10} ${cx},${topY - 16} ${cx + 1.5},${topY - 10}`}
        fill="#fef08a"
      />
      {/* Tall Flagpole with Horizontal Crossbar & Flag (Matches Photos 1 & 3) */}
      {hasDhwaja && (
        <g>
          <line
            x1={cx}
            y1={topY - 14}
            x2={cx}
            y2={topY - 14 - 30 * flagScale}
            stroke="#fef3c7"
            strokeWidth="1.6"
          />
          <line
            x1={cx - 6 * flagScale}
            y1={topY - 14 - 28 * flagScale}
            x2={cx + 6 * flagScale}
            y2={topY - 14 - 28 * flagScale}
            stroke="#fef3c7"
            strokeWidth="1.3"
          />
          <path
            d={`M ${cx} ${topY - 14 - 27 * flagScale} Q ${cx + 13 * flagScale} ${topY - 14 - 22 * flagScale}, ${cx + 22 * flagScale} ${topY - 14 - 20 * flagScale} L ${cx + 1} ${topY - 14 - 14 * flagScale} Z`}
            fill="#f97316"
          >
            <animateTransform
              attributeName="transform"
              type="skewY"
              values="-3;3;-3"
              dur="2.8s"
              repeatCount="indefinite"
            />
          </path>
        </g>
      )}
    </g>
  );
}

function SamranDome({
  cx,
  baseY,
  rx,
  ry,
  fill,
  shade,
}: {
  cx: number;
  baseY: number;
  rx: number;
  ry: number;
  fill: string;
  shade: string;
}) {
  return (
    <g>
      <path
        d={`M ${cx - rx} ${baseY} Q ${cx - rx * 0.85} ${baseY - ry}, ${cx} ${baseY - ry * 1.15} Q ${cx + rx * 0.85} ${baseY - ry}, ${cx + rx} ${baseY} Z`}
        fill={fill}
        stroke={shade}
        strokeWidth="1.1"
      />
      <path
        d={`M ${cx} ${baseY - ry * 1.15} Q ${cx + rx * 0.85} ${baseY - ry}, ${cx + rx} ${baseY} L ${cx} ${baseY} Z`}
        fill={shade}
        opacity="0.3"
      />
      <circle cx={cx} cy={baseY - ry * 1.18} r="2.6" fill="#fbbf24" />
    </g>
  );
}

export function CampusLandmarkArt({
  venue,
  theme,
  language,
  isActive,
  hasSessionOnDay,
  sessionBadges,
  labelScale = 1,
  viewRect,
  onClick,
}: LandmarkProps) {
  const isEvening = theme === "evening";
  const label = language === "gu" ? venue.shortGu : venue.shortEn;

  // Fit the pill to its text (a fixed 184 wide pill collides with its neighbours once scaled up)
  const labelTextRef = useRef<SVGTextElement | null>(null);
  const [labelTextW, setLabelTextW] = useState(156);
  useLayoutEffect(() => {
    const measure = () => {
      const w = labelTextRef.current?.getComputedTextLength() ?? 0;
      if (w > 0) setLabelTextW(w);
    };
    measure();
    // Gujarati web font may arrive after first paint; measure again once it has
    document.fonts?.ready.then(measure);
  }, [label]);
  const pillW = Math.max(96, labelTextW + 28);

  // Keep the pill and the #badge inside the visible map so they are never cut at the edge
  const EDGE = 8;
  let pillDx = 0;
  let pillDy = 0;
  let badgeDx = 0;
  let badgeDy = 0;
  if (viewRect) {
    const right = viewRect.x + viewRect.w;
    const bottom = viewRect.y + viewRect.h;
    pillDx = nudgeInside(venue.x, (pillW / 2) * labelScale + EDGE, viewRect.x, right);
    pillDy = nudgeInside(venue.y + 72, 15 * labelScale + EDGE, viewRect.y, bottom);
    badgeDx = nudgeInside(venue.x + 82, 18 * labelScale + EDGE, viewRect.x, right);
    badgeDy = nudgeInside(venue.y - 62, 18 * labelScale + EDGE, viewRect.y, bottom);
  }

  // Real BAPS Rajkot Sandstone & Evening Magenta-Pink Floodlighting Palette (Photos 1 & 3)
  const stoneLight = isEvening ? "#f472b6" : "#eab283";
  const stoneMain = isEvening ? "#db2777" : "#d6905c";
  const stoneShade = isEvening ? "#9d174d" : "#b06538";
  const stoneDark = isEvening ? "#500724" : "#783f22";
  const haveliLight = isEvening ? "#e9a982" : "#ebc0a0";
  const haveliMain = isEvening ? "#c97450" : "#d6946b";
  const haveliShade = isEvening ? "#833726" : "#a85639";
  const marble = isEvening ? "#fdf2f8" : "#f7efe4";
  const marbleShade = isEvening ? "#fbcfe8" : "#ded0be";

  const renderArchitecture = () => {
    switch (venue.iconType) {
      case "mandir":
        // Exact BAPS Rajkot Main Mandir from Photos 1 & 3
        return (
          <g>
            {/* Evening Magenta-Pink & Golden Floodlight Halo */}
            {isEvening && (
              <g opacity="0.28">
                <polygon points="-175,28 -115,-125 115,-125 175,28" fill="#f472b6" />
                <polygon points="-65,28 -32,-145 32,-145 65,28" fill="#fde047" />
              </g>
            )}

            {/* Wide Lower Terrace Plinth with 4 Carved Temple Doors (2 left, 2 right of stairs) */}
            <rect x="-190" y="24" width="380" height="36" rx="2" fill={stoneMain} stroke={stoneShade} strokeWidth="1.4" />
            <rect x="-195" y="56" width="390" height="8" rx="2" fill={stoneDark} />
            {/* Balustrade Parapet Railing across upper terrace */}
            <rect x="-188" y="12" width="376" height="12" fill={stoneLight} stroke={stoneShade} strokeWidth="1" />
            {[-175, -155, -135, -115, -95, 95, 115, 135, 155, 175].map((bx) => (
              <rect key={bx} x={bx - 4} y="15" width="8" height="7" rx="1" fill={stoneDark} opacity="0.7" />
            ))}
            {/* Carved Wooden/Brass Lower Temple Doors (Photo 1) */}
            {[-162, -118, 102, 146].map((dx) => (
              <g key={dx}>
                <rect x={dx} y="30" width="18" height="26" rx="1.5" fill="#451a03" stroke="#fde047" strokeWidth="1.3" />
                <line x1={dx + 9} y1="30" x2={dx + 9} y2="56" stroke="#b45309" strokeWidth="1" />
              </g>
            ))}

            {/* Grand Full-Width Central Staircase with Twin White Marble Strips & Silver Handrails */}
            <polygon points="-84,64 -70,12 70,12 84,64" fill={stoneShade} stroke={stoneDark} strokeWidth="1.2" />
            <polygon points="-42,64 -35,12 -16,12 -18,64" fill={marble} opacity="0.92" />
            <polygon points="18,64 16,12 35,12 42,64" fill={marble} opacity="0.92" />
            {[20, 27, 34, 41, 48, 55, 61].map((sy) => (
              <line key={sy} x1="-74" y1={sy} x2="74" y2={sy} stroke={stoneDark} strokeWidth="1.2" opacity="0.55" />
            ))}
            {/* Twin Silver Handrails */}
            <line x1="-26" y1="63" x2="-22" y2="12" stroke="#e2e8f0" strokeWidth="2.2" />
            <line x1="26" y1="63" x2="22" y2="12" stroke="#e2e8f0" strokeWidth="2.2" />

            {/* 5 Prominent Rajkot Shikhars (3 clustered center + 2 wide-set outer flanking Shikhars) */}
            <RajkotShikhar cx={-152} baseY={-18} width={44} height={74} stoneMain={stoneLight} stoneShade={stoneShade} stoneTrim={marble} isEvening={isEvening} flagScale={0.8} />
            <RajkotShikhar cx={152} baseY={-18} width={44} height={74} stoneMain={stoneLight} stoneShade={stoneShade} stoneTrim={marble} isEvening={isEvening} flagScale={0.8} />

            <RajkotShikhar cx={-52} baseY={-22} width={44} height={88} stoneMain={stoneLight} stoneShade={stoneShade} stoneTrim={marble} isEvening={isEvening} flagScale={0.88} />
            <RajkotShikhar cx={52} baseY={-22} width={44} height={88} stoneMain={stoneLight} stoneShade={stoneShade} stoneTrim={marble} isEvening={isEvening} flagScale={0.88} />

            {/* Tallest Central Mula Shikhar */}
            <RajkotShikhar cx={0} baseY={-24} width={60} height={116} stoneMain={stoneLight} stoneShade={stoneShade} stoneTrim={marble} isEvening={isEvening} flagScale={1.08} />

            {/* Pillared Toran Entrance Pavilions & Central Corrugated Dome (Photos 1 & 3) */}
            <rect x="-175" y="-18" width="350" height="32" fill={stoneMain} stroke={stoneShade} strokeWidth="1.2" />
            <SamranDome cx={-152} baseY={-16} rx={24} ry={18} fill={stoneLight} shade={stoneShade} />
            <SamranDome cx={152} baseY={-16} rx={24} ry={18} fill={stoneLight} shade={stoneShade} />
            <SamranDome cx={-58} baseY={-16} rx={22} ry={18} fill={stoneLight} shade={stoneShade} />
            <SamranDome cx={58} baseY={-16} rx={22} ry={18} fill={stoneLight} shade={stoneShade} />
            {/* Large Central Ribbed Sabhamandap Dome */}
            <SamranDome cx={0} baseY={-16} rx={36} ry={28} fill={stoneLight} shade={stoneShade} />

            {/* Warm Sanctum Golden Glow inside Pillared Arches */}
            {[-152, -76, -34, 0, 34, 76, 152].map((ax) => (
              <path
                key={ax}
                d={`M ${ax - 11} 12 V -8 Q ${ax} -15 ${ax + 11} -8 V 12 Z`}
                fill={isEvening ? "#fde047" : "#422016"}
                opacity={ax === 0 || Math.abs(ax) <= 34 ? 0.92 : 0.78}
              />
            ))}
          </g>
        );

      case "pramukh-hall":
        // Exact Multi-Level Pramukh Swami & Yogi Sabhagruh Complex (Photo 4)
        return (
          <g>
            {/* Long Monumental Sandstone Hall */}
            <rect x="-148" y="34" width="296" height="14" rx="2" fill={haveliShade} />
            <rect x="-142" y="-38" width="284" height="74" rx="3" fill={haveliMain} stroke={haveliShade} strokeWidth="1.4" />
            {/* Pointed Merlon Roofline (Photo 4) */}
            {Array.from({ length: 17 }).map((_, idx) => {
              const mx = -134 + idx * 16.5;
              return <polygon key={idx} points={`${mx},-38 ${mx + 5},-45 ${mx + 10},-38`} fill={haveliShade} />;
            })}
            {/* Glowing Red Gujarati Signboard on Left Fascia */}
            <rect x="-134" y="-30" width="70" height="13" rx="2" fill="#991b1b" />
            <text x="-99" y="-20.5" textAnchor="middle" fontSize="6.8" fontWeight="800" fill="#fca5a5">
              શ્રી સ્વામિનારાયણ મંદિર
            </text>
            {/* Upper Row of Golden Illuminated Jali Windows */}
            {Array.from({ length: 11 }).map((_, idx) => (
              <rect
                key={`u-${idx}`}
                x={-52 + idx * 17}
                y="-31"
                width="12"
                height="13"
                rx="1.5"
                fill={isEvening ? "#fde047" : "#78350f"}
                stroke={haveliShade}
                strokeWidth="0.9"
              />
            ))}
            {/* Middle Balcony Jali Row */}
            {Array.from({ length: 9 }).map((_, idx) => (
              <rect
                key={`m-${idx}`}
                x={-34 + idx * 18}
                y="-8"
                width="13"
                height="11"
                rx="1"
                fill={isEvening ? "#fef08a" : "#451a03"}
                stroke={haveliShade}
                strokeWidth="0.9"
              />
            ))}
            {/* Projecting Samran-Domed Portico */}
            <rect x="-82" y="-12" width="40" height="24" fill={haveliLight} stroke={haveliShade} strokeWidth="1" />
            <SamranDome cx={-62} baseY={-12} rx={15} ry={13} fill={haveliShade} shade={stoneDark} />
            {/* Ground Pillared Porch */}
            <rect x="-132" y="10" width="264" height="26" fill={haveliShade} />
            {[-105, -60, -15, 30, 75, 115].map((px) => (
              <rect key={px} x={px} y="12" width="18" height="22" rx="2" fill={isEvening ? "#fcd34d" : "#2e1610"} opacity="0.82" />
            ))}
          </g>
        );

      case "yogi-hall":
        // Ground-floor Yogi Sabhagruh Entrance Portico beneath Pramukh Swami Sabhagruh
        return (
          <g>
            <rect x="-56" y="4" width="112" height="32" rx="3" fill={haveliShade} stroke={haveliLight} strokeWidth="1.2" />
            <SamranDome cx={0} baseY={4} rx={22} ry={14} fill={haveliMain} shade={haveliShade} />
            <path d="M -22 36 V 12 Q 0 2 22 12 V 36 Z" fill={isEvening ? "#fde047" : "#422016"} opacity="0.9" />
          </g>
        );

      case "sabha":
        // East Campus Complex: L-Shaped BAPS Chhatralay (with Solar Panels) & Premvati Dining Pavilion
        return (
          <g>
            {/* Chhatralay North & East Hostel Wings */}
            <rect x="-55" y="-95" width="115" height="62" rx="4" fill={haveliLight} stroke={haveliShade} strokeWidth="1.4" />
            <rect x="65" y="-40" width="65" height="105" rx="4" fill={haveliMain} stroke={haveliShade} strokeWidth="1.4" />
            {/* Solar Panels on Hostel Roofs */}
            {[-35, -5, 25].map((sx) => (
              <rect key={sx} x={sx} y="-82" width="18" height="34" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            ))}
            {[-25, 10].map((sy) => (
              <rect key={sy} x="78" y={sy} width="38" height="22" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            ))}
            {/* Premvati Dining Pavilion */}
            <rect x="-78" y="32" width="118" height="44" rx="5" fill={haveliLight} stroke={haveliShade} strokeWidth="1.3" />
            <path d="M -86 32 Q -19 4 48 32 Z" fill="#ea580c" stroke="#fed7aa" strokeWidth="1.2" />
            <rect x="-52" y="46" width="66" height="20" rx="3" fill={isEvening ? "#fde047" : "#422016"} opacity="0.88" />
          </g>
        );

      case "kutir":
      case "prasad":
        // Exact 3-Story Courtyard Sandstone Haveli Wing (Akshar Brahm Sankul & Sant Ashram, Photo 2)
        return (
          <g>
            {/* Covered Ground Veranda & Red Sandstone Balustrade */}
            <rect x="-138" y="34" width="276" height="14" rx="2" fill={haveliShade} />
            <rect x="-126" y="-34" width="252" height="70" rx="3" fill={haveliLight} stroke={haveliShade} strokeWidth="1.4" />
            {/* Corner Rooftop Chhatris (Photo 2) */}
            <rect x="-112" y="-50" width="26" height="16" fill={haveliMain} stroke={haveliShade} strokeWidth="1" />
            <path d="M -116 -50 L -99 -62 L -82 -50 Z" fill={haveliShade} />
            <rect x="86" y="-50" width="26" height="16" fill={haveliMain} stroke={haveliShade} strokeWidth="1" />
            <path d="M 82 -50 L 99 -62 L 116 -50 Z" fill={haveliShade} />
            {/* 3rd Floor Continuous Red-Sandstone Jali Gallery */}
            <rect x="-128" y="-34" width="256" height="14" fill={haveliShade} stroke={haveliLight} strokeWidth="0.9" />
            {Array.from({ length: 14 }).map((_, idx) => (
              <rect
                key={idx}
                x={-118 + idx * 17.5}
                y="-31"
                width="11"
                height="8"
                rx="1"
                fill={isEvening ? "#fde047" : "#451a03"}
                opacity="0.85"
              />
            ))}
            {/* 2nd Floor Projecting Jharokha Balconies */}
            <rect x="-108" y="-10" width="62" height="12" rx="1.5" fill={haveliShade} stroke={haveliLight} strokeWidth="1" />
            <rect x="46" y="-10" width="62" height="12" rx="1.5" fill={haveliShade} stroke={haveliLight} strokeWidth="1" />
            <rect x="-26" y="-14" width="52" height="18" rx="1.5" fill={isEvening ? "#fef08a" : "#78350f"} stroke={haveliShade} strokeWidth="1" />
            {/* Ground Floor Pillared Colonnade Porch */}
            <rect x="-134" y="10" width="268" height="26" fill={haveliMain} stroke={haveliShade} strokeWidth="1.2" />
            <rect x="-134" y="23" width="268" height="11" fill={haveliShade} />
            {[-115, -80, -45, -10, 25, 60, 95].map((px) => (
              <rect key={px} x={px} y="10" width="5" height="24" fill={haveliLight} />
            ))}
          </g>
        );

      case "gate": {
        // Gate No. 3: two leaves of rust-red bars between low piers, a champo in a red pot on each side
        const iron = isEvening ? "#6b2f1f" : "#8c4026";
        return (
          <g transform="translate(0, 4)">
            <ellipse cx="0" cy="8" rx="84" ry="7" fill="#000" opacity="0.18" />
            {[-1, 1].map((s) => (
              <g key={s}>
                <rect x={s * 46 - 8} y="-22" width="16" height="28" rx="1.5" fill={isEvening ? "#7a3524" : "#a3492f"} />
                <rect x={s * 46 - 10} y="-26" width="20" height="5" rx="1.5" fill={iron} />
                <path d={`M ${s * 46} -15 l 5 6 l -5 6 l -5 -6 Z`} fill={iron} />
                <path d={`M ${s * 72 - 7} -8 h 14 l -2.5 14 h -9 Z`} fill="#a63b22" />
                <path d={`M ${s * 72} -8 V -24`} stroke="#8f8375" strokeWidth="2.4" />
                <circle cx={s * 72} cy="-30" r="10" fill={isEvening ? "#1d5434" : "#3f9a4b"} />
                <circle cx={s * 72 - 4} cy="-33" r="1.9" fill="#fbd3dd" />
                <circle cx={s * 72 + 4} cy="-29" r="1.9" fill="#fbd3dd" />
                {Array.from({ length: 8 }, (_, i) => (
                  <path key={i} d={`M ${s * (3.5 + i * 4.8)} 5 V -34 l -1.6 0 l 1.6 -5 l 1.6 5 Z`} stroke={iron} strokeWidth="1.5" fill={iron} />
                ))}
                {[-30, -12, 3].map((y) => (
                  <rect key={y} x={s > 0 ? 1 : -38} y={y} width="37" height="2.6" fill={iron} />
                ))}
              </g>
            ))}
          </g>
        );
      }

      case "mandapam":
      default:
        // Underground Abhishek Mandapam Descent Portal beneath Main Mandir Plinth
        return (
          <g>
            <ellipse cx="0" cy="24" rx="52" ry="12" fill="#0ea5e9" opacity={isEvening ? "0.4" : "0.35"} />
            <rect x="-42" y="-6" width="84" height="30" rx="3" fill={stoneDark} stroke={stoneLight} strokeWidth="1.2" />
            <path d="M -20 24 V 2 Q 0 -10 20 2 V 24 Z" fill="#38bdf8" opacity="0.9" />
            <circle cx="0" cy="11" r="6.5" fill="#bae6fd" />
          </g>
        );
    }
  };

  return (
    <g
      transform={`translate(${venue.x}, ${venue.y})`}
      onClick={onClick}
      className="cursor-pointer group"
      role="button"
      tabIndex={0}
      aria-label={label}
    >
      {isActive && (
        <ellipse
          cx="0"
          cy="14"
          rx="168"
          ry="84"
          fill={venue.accentColor}
          opacity={isEvening ? 0.24 : 0.16}
        >
          <animate attributeName="opacity" values="0.12;0.3;0.12" dur="2.4s" repeatCount="indefinite" />
        </ellipse>
      )}

      {venue.iconType !== "gate" && (
        <>
          <ellipse cx="0" cy="44" rx="142" ry="26" fill={isEvening ? "#2f242c" : "#e5ceb0"} stroke="#b45309" strokeOpacity="0.35" strokeWidth="1.5" />
          <ellipse cx="14" cy="49" rx="130" ry="22" fill="#000" opacity={isEvening ? 0.5 : 0.2} />
        </>
      )}

      <g className="transition-transform duration-300 group-hover:scale-[1.03]">
        {renderArchitecture()}
      </g>

      <g transform={`translate(${pillDx}, ${72 + pillDy}) scale(${labelScale})`}>
        <rect
          x={-pillW / 2}
          y="-15"
          width={pillW}
          height="30"
          rx="15"
          fill={isActive ? "#d97706" : isEvening ? "#231a2e" : "#fffaf0"}
          stroke={isActive ? "#fef3c7" : hasSessionOnDay ? venue.accentColor : "#b45309"}
          strokeWidth={isActive ? "2.4" : "1.4"}
        />
        <text
          ref={labelTextRef}
          x="0"
          y="4.5"
          textAnchor="middle"
          fontSize="13"
          fontWeight="700"
          fill={isActive ? "#fffbeb" : isEvening ? "#fef3c7" : "#451a03"}
        >
          {label}
        </text>
      </g>

      {sessionBadges.length > 0 && (
        <g transform={`translate(${82 + badgeDx}, ${-62 + badgeDy}) scale(${labelScale})`}>
          <circle r="16" fill={isActive ? "#dc2626" : "#d97706"} stroke="#fffbeb" strokeWidth="2" />
          <text x="0" y="5" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
            #{sessionBadges.join(",")}
          </text>
        </g>
      )}
    </g>
  );
}
