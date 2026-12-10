"use client";

import React from "react";

export interface CarTransform {
  x: number;
  y: number;
  angleDeg: number;
}

export interface SmokeParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  startR: number;
  endR: number;
}

interface HeritageTrainProps {
  loco: CarTransform;
  tender: CarTransform;
  coach1: CarTransform;
  coach2: CarTransform;
  wheelAngleDeg: number;
  isRingingBell: boolean;
  theme: "evening" | "sandstone";
  smokeParticles: SmokeParticle[];
}

/** Mirrors a car when it heads leftward so the wheels stay underneath */
export function carTransform({ x, y, angleDeg }: CarTransform): string {
  return `translate(${x}, ${y}) rotate(${angleDeg}) scale(1, ${Math.abs(angleDeg) > 90 ? -1 : 1})`;
}

function SpokedWheel({
  cx,
  cy,
  r,
  angleDeg,
}: {
  cx: number;
  cy: number;
  r: number;
  angleDeg: number;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${angleDeg})`}>
      <circle r={r} fill="#1f120c" stroke="#d4a043" strokeWidth="1.9" />
      <circle r={r * 0.72} fill="none" stroke="#92400e" strokeWidth="1" />
      {[0, 45, 90, 135].map((deg) => (
        <line
          key={deg}
          x1={-r * 0.78}
          y1="0"
          x2={r * 0.78}
          y2="0"
          stroke="#e5b85c"
          strokeWidth="1.15"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle r={r * 0.28} fill="#fbbf24" stroke="#78350f" strokeWidth="0.7" />
    </g>
  );
}

function PassengerCoach({
  car,
  wheelAngleDeg,
  bodyTone,
  hasFlag,
}: {
  car: CarTransform;
  wheelAngleDeg: number;
  bodyTone: "maroon" | "crimson";
  hasFlag?: boolean;
}) {
  const gradId = bodyTone === "maroon" ? "coachMaroon" : "coachCrimson";
  return (
    <g transform={carTransform(car)}>
      {/* Cast shadow */}
      <ellipse cx="0" cy="11" rx="34" ry="8" fill="#000" opacity="0.38" />
      {/* Undercarriage & Couplers */}
      <rect x="-33" y="6" width="66" height="4" rx="1.5" fill="#1c1917" />
      <rect x="-36" y="4" width="5" height="3" fill="#78716c" />
      <rect x="31" y="4" width="5" height="3" fill="#78716c" />

      {/* Coach Body */}
      <rect
        x="-31"
        y="-17"
        width="62"
        height="25"
        rx="4"
        fill={`url(#${gradId})`}
        stroke="#e5b85c"
        strokeWidth="1.5"
      />
      {/* Lower Gold Waistband & Pinstripe */}
      <rect x="-31" y="-1" width="62" height="3.2" fill="#d97706" />
      <line x1="-29" y1="5" x2="29" y2="5" stroke="#fde68a" strokeWidth="0.8" opacity="0.7" />

      {/* Clerestory Heritage Roof */}
      <path d="M -33 -17 Q 0 -24 33 -17 Z" fill="#5c1d16" stroke="#b45309" strokeWidth="1.1" />
      <rect x="-22" y="-22" width="44" height="4" rx="2" fill="#7c2d12" stroke="#f59e0b" strokeWidth="0.7" />

      {/* 4 Arched Illuminated Teak Windows */}
      {[-22, -9.5, 3, 15.5].map((wx) => (
        <g key={wx}>
          <path
            d={`M ${wx} -4 V -11 Q ${wx + 3.5} -14.5 ${wx + 7} -11 V -4 Z`}
            fill="url(#windowGlow)"
            stroke="#fbbf24"
            strokeWidth="0.8"
          />
        </g>
      ))}

      {/* Festive Marigold Garland along eaves */}
      <path
        d="M -28 -15 Q -19 -10 -10 -15 Q 0 -10 10 -15 Q 20 -10 28 -15"
        stroke="#fb923c"
        strokeWidth="2.4"
        strokeDasharray="3.2 1.8"
        fill="none"
      />

      {hasFlag && (
        <g>
          <line x1="-20" y1="-22" x2="-20" y2="-36" stroke="#fef3c7" strokeWidth="1.5" />
          <path d="M -20 -36 L -6 -31 L -19 -26 Z" fill="#f97316">
            <animateTransform
              attributeName="transform"
              type="skewY"
              values="-3;3;-3"
              dur="2.4s"
              repeatCount="indefinite"
            />
          </path>
        </g>
      )}

      {/* Bogies & Spoked Wheels */}
      <SpokedWheel cx={-21} cy={11} r={4.6} angleDeg={wheelAngleDeg} />
      <SpokedWheel cx={-10} cy={11} r={4.6} angleDeg={wheelAngleDeg} />
      <SpokedWheel cx={10} cy={11} r={4.6} angleDeg={wheelAngleDeg} />
      <SpokedWheel cx={21} cy={11} r={4.6} angleDeg={wheelAngleDeg} />
    </g>
  );
}

export function HeritageTrainSvg({
  loco,
  tender,
  coach1,
  coach2,
  wheelAngleDeg,
  isRingingBell,
  theme,
  smokeParticles,
}: HeritageTrainProps) {
  const isEvening = theme === "evening";
  const rad = (wheelAngleDeg * Math.PI) / 180;
  const rodDx = Math.cos(rad) * 3.8;
  const rodDy = Math.sin(rad) * 2.5;

  return (
    <g pointerEvents="none">
      <defs>
        <linearGradient id="boilerGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#451a03" />
          <stop offset="28%" stopColor="#9a3412" />
          <stop offset="52%" stopColor="#c2410c" />
          <stop offset="82%" stopColor="#7c2d12" />
          <stop offset="100%" stopColor="#290f07" />
        </linearGradient>
        <linearGradient id="coachMaroon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9f1239" />
          <stop offset="50%" stopColor="#7f1d1d" />
          <stop offset="100%" stopColor="#450a0a" />
        </linearGradient>
        <linearGradient id="coachCrimson" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="55%" stopColor="#9a3412" />
          <stop offset="100%" stopColor="#431407" />
        </linearGradient>
        <linearGradient id="windowGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="headBeamGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fef08a" stopOpacity={isEvening ? "0.52" : "0.18"} />
          <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="smokePuffGrad" cx="42%" cy="40%" r="58%">
          <stop offset="0%" stopColor={isEvening ? "#f8fafc" : "#ffffff"} stopOpacity="0.88" />
          <stop offset="55%" stopColor={isEvening ? "#cbd5e1" : "#e2e8f0"} stopOpacity="0.52" />
          <stop offset="100%" stopColor={isEvening ? "#94a3b8" : "#cbd5e1"} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Coaches & Tender */}
      <PassengerCoach car={coach2} wheelAngleDeg={wheelAngleDeg} bodyTone="maroon" />
      <PassengerCoach car={coach1} wheelAngleDeg={wheelAngleDeg} bodyTone="crimson" hasFlag />

      {/* Heritage Tender Car (Water & Coal/Flower Tender) */}
      <g transform={carTransform(tender)}>
        <ellipse cx="0" cy="10" rx="22" ry="7" fill="#000" opacity="0.38" />
        <rect x="-19" y="5" width="38" height="4" fill="#1c1917" />
        <rect
          x="-18"
          y="-13"
          width="36"
          height="19"
          rx="3"
          fill="url(#coachMaroon)"
          stroke="#e5b85c"
          strokeWidth="1.4"
        />
        <path d="M -15 -13 Q -6 -19 4 -15 Q 11 -18 15 -13 Z" fill="#292524" />
        <rect x="-15" y="-5" width="30" height="2.5" fill="#fbbf24" opacity="0.85" />
        <SpokedWheel cx={-10} cy={10} r={4.4} angleDeg={wheelAngleDeg} />
        <SpokedWheel cx={10} cy={10} r={4.4} angleDeg={wheelAngleDeg} />
      </g>

      {/* Main Steam Locomotive */}
      <g transform={carTransform(loco)}>
        {/* Volumetric Headlight Beam */}
        <polygon points="40,-3 185,-42 185,34" fill="url(#headBeamGrad)" />

        {/* Ground Shadow */}
        <ellipse cx="0" cy="12" rx="44" ry="10" fill="#000" opacity="0.45" />

        {/* Chassis Frame & Cowcatcher */}
        <rect x="-36" y="6" width="73" height="5" rx="1.5" fill="#1c1917" />
        <polygon points="36,1 47,11 36,11" fill="#b45309" stroke="#fbbf24" strokeWidth="1" />
        <line x1="38" y1="5" x2="43" y2="11" stroke="#451a03" strokeWidth="1" />
        <line x1="40" y1="8" x2="45" y2="11" stroke="#451a03" strokeWidth="1" />

        {/* Driver Cab with Firebox Warm Glow */}
        <rect x="-35" y="-23" width="24" height="30" rx="2.5" fill="#7c2d12" stroke="#e5b85c" strokeWidth="1.5" />
        <path d="M -38 -23 Q -23 -29 -8 -23 Z" fill="#b45309" stroke="#fbbf24" strokeWidth="1" />
        <rect x="-30" y="-17" width="13" height="10" rx="2" fill="url(#windowGlow)" stroke="#78350f" strokeWidth="0.9" />
        {/* Cab Handrail */}
        <line x1="-12" y1="-15" x2="-12" y2="5" stroke="#fde047" strokeWidth="1.2" />

        {/* 3D Shaded Cylindrical Boiler & Smokebox */}
        <rect x="-11" y="-16" width="38" height="23" rx="5" fill="url(#boilerGrad)" stroke="#e5b85c" strokeWidth="1.4" />
        <rect x="26" y="-15" width="12" height="21" rx="3" fill="#292524" stroke="#a8a29e" strokeWidth="1" />
        {/* Brass Boiler Bands */}
        <line x1="-2" y1="-16" x2="-2" y2="7" stroke="#fbbf24" strokeWidth="1.8" />
        <line x1="10" y1="-16" x2="10" y2="7" stroke="#fbbf24" strokeWidth="1.8" />
        <line x1="22" y1="-16" x2="22" y2="7" stroke="#fbbf24" strokeWidth="1.8" />

        {/* Steam Dome & Sand Dome */}
        <path d="M 1 -16 Q 5 -24 9 -16 Z" fill="#d97706" stroke="#fde047" strokeWidth="1" />
        <path d="M 13 -16 Q 16 -21 19 -16 Z" fill="#b45309" stroke="#fde047" strokeWidth="0.9" />

        {/* Flared Heritage Smokestack */}
        <path d="M 27 -15 L 25 -29 L 36 -29 L 34 -15 Z" fill="#1c1917" stroke="#fbbf24" strokeWidth="1.2" />
        <rect x="24" y="-31" width="13" height="3" rx="1" fill="#d97706" />

        {/* Brass Bell (rocks on arrival) */}
        <g transform={`translate(-6, -19) rotate(${isRingingBell ? 16 : 0})`}>
          <path d="M -3 3 L -1.8 -3 Q 0 -4.5 1.8 -3 L 3 3 Z" fill="#fde047" stroke="#78350f" strokeWidth="0.8" />
          {isRingingBell && (
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-22 -6 -19;22 -6 -19;-22 -6 -19"
              dur="0.25s"
              repeatCount="6"
            />
          )}
        </g>

        {/* Festive Marigold Garland & Saffron Flag */}
        <path
          d="M -10 -12 Q 2 -6 14 -12 Q 21 -7 26 -12"
          stroke="#fb923c"
          strokeWidth="2.5"
          strokeDasharray="3 1.8"
          fill="none"
        />
        <line x1="-26" y1="-26" x2="-26" y2="-43" stroke="#fef3c7" strokeWidth="1.6" />
        <path d="M -26 -43 L -10 -37 L -25 -32 Z" fill="#f97316">
          <animateTransform
            attributeName="transform"
            type="skewY"
            values="-3;3;-3"
            dur="2.2s"
            repeatCount="indefinite"
          />
        </path>

        {/* Brass Headlight */}
        <rect x="37" y="-8" width="4" height="8" rx="1" fill="#d97706" />
        <circle cx="41" cy="-4" r="4" fill="#fef9c3" stroke="#f59e0b" strokeWidth="1.2" />

        {/* Steam Cylinder & Driving Wheels + Connecting Rods */}
        <rect x="19" y="4" width="12" height="8" rx="2" fill="#44403c" stroke="#a8a29e" strokeWidth="0.9" />
        <SpokedWheel cx={-23} cy={12} r={6.8} angleDeg={wheelAngleDeg} />
        <SpokedWheel cx={-6} cy={12} r={6.8} angleDeg={wheelAngleDeg} />
        <SpokedWheel cx={10} cy={12} r={6.2} angleDeg={wheelAngleDeg} />
        <SpokedWheel cx={29} cy={13} r={4.5} angleDeg={wheelAngleDeg} />
        {/* Main Piston & Coupling Rod */}
        <line
          x1={-23 + rodDx}
          y1={12 + rodDy}
          x2={10 + rodDx}
          y2={12 + rodDy}
          stroke="#fde047"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <line
          x1={25}
          y1={8}
          x2={10 + rodDx}
          y2={12 + rodDy}
          stroke="#e5b85c"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </g>

      {/* World-Space Drifting Volumetric Steam Smoke Plume (Rendered ABOVE train!) */}
      {smokeParticles.map((p) => {
        const life = Math.min(1, p.age / p.maxAge);
        const r = p.startR + (p.endR - p.startR) * Math.pow(life, 0.75);
        const opacity = (1 - life) * (life < 0.15 ? life / 0.15 : 0.72);
        return (
          <circle
            key={p.id}
            cx={p.x}
            cy={p.y}
            r={r}
            fill="url(#smokePuffGrad)"
            opacity={opacity}
          />
        );
      })}
    </g>
  );
}
