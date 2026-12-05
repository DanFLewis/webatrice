import { memo } from 'react';
import {
  WUBRG_ORDER,
  type LandManaIndicator,
  type ManaColorCode,
  type ManaCostPip,
  type WubrgColor,
} from './manaIndicators';

const MANA_FILL: Readonly<Record<ManaColorCode, string>> = {
  W: 'rgb(var(--mana-w, 249 241 200))',
  U: 'rgb(var(--mana-u, 59 130 246))',
  B: 'rgb(var(--mana-b, 75 85 99))',
  R: 'rgb(var(--mana-r, 239 68 68))',
  G: 'rgb(var(--mana-g, 16 185 129))',
  C: 'rgb(var(--mana-c, 156 163 175))',
};

const SNOW_FILL = '#BAE6FD';
const RIM_STROKE = 'rgba(0, 0, 0, 0.85)';
const DIVIDER_STROKE = 'rgba(0, 0, 0, 0.55)';
const DARK_INK = '#111827';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function pieSlicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [x1, y1] = polarToCartesian(cx, cy, r, startDeg);
  const [x2, y2] = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

function ColorlessDiamond({ cx = 10, cy = 10, r = 4.2 }: { cx?: number; cy?: number; r?: number }) {
  const d = `M ${cx} ${cy - r} Q ${cx + r * 0.28} ${cy - r * 0.28} ${cx + r} ${cy} `
    + `Q ${cx + r * 0.28} ${cy + r * 0.28} ${cx} ${cy + r} `
    + `Q ${cx - r * 0.28} ${cy + r * 0.28} ${cx - r} ${cy} `
    + `Q ${cx - r * 0.28} ${cy - r * 0.28} ${cx} ${cy - r} Z`;
  return <path d={d} fill={DARK_INK} />;
}

function PhyrexianMark() {
  return (
    <g stroke={DARK_INK} strokeWidth="1.5" fill="none" strokeLinecap="round">
      <circle cx="10" cy="10" r="3.4" />
      <line x1="10" y1="4.4" x2="10" y2="15.6" />
    </g>
  );
}

function DividedSlices({ colors, startOffsetDeg }: { colors: readonly ManaColorCode[]; startOffsetDeg?: number }) {
  const r = 9;
  if (colors.length === 1) {
    return <circle cx="10" cy="10" r={r} fill={MANA_FILL[colors[0]]} />;
  }
  // 2-color uses classic MTG diagonal split (-135° / 45° so color 0 is top-left, color 1 bottom-right).
  const start = startOffsetDeg ?? (colors.length === 2 ? -135 : -90);
  const step = 360 / colors.length;
  return (
    <>
      {colors.map((c, idx) => {
        const a0 = start + idx * step;
        const a1 = a0 + step;
        return (
          <path
            key={`${c}-${idx}`}
            d={pieSlicePath(10, 10, r, a0, a1)}
            fill={MANA_FILL[c]}
            stroke={DIVIDER_STROKE}
            strokeWidth="0.6"
          />
        );
      })}
    </>
  );
}

export const ManaPipCircle = memo(function ManaPipCircle({
  pip,
  size = 12,
}: {
  pip: ManaCostPip;
  size?: number;
}) {
  if (pip.kind === 'divider') {
    return (
      <span
        aria-hidden
        className="inline-block w-[2px] h-[8px] rounded-full bg-text-muted/70 mx-[1px] shrink-0"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      aria-hidden
      className="shrink-0 block"
      style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.65))' }}
    >
      {pip.kind === 'color' && (
        <circle cx="10" cy="10" r="9" fill={MANA_FILL[pip.color]} />
      )}
      {pip.kind === 'colorless' && (
        <>
          <circle cx="10" cy="10" r="9" fill={MANA_FILL.C} />
          <ColorlessDiamond />
        </>
      )}
      {pip.kind === 'snow' && (
        <>
          <circle cx="10" cy="10" r="9" fill={SNOW_FILL} />
          <circle cx="10" cy="10" r="2.6" fill={DARK_INK} />
        </>
      )}
      {pip.kind === 'generic' && (
        <>
          <circle cx="10" cy="10" r="9" fill={MANA_FILL.C} />
          <text
            x="10"
            y="10.4"
            textAnchor="middle"
            dominantBaseline="central"
            fill={DARK_INK}
            fontWeight="800"
            fontSize={pip.label.length > 1 ? '10.5' : '12.5'}
            fontFamily="Inter, system-ui, sans-serif"
          >
            {pip.label}
          </text>
        </>
      )}
      {pip.kind === 'hybrid' && (
        <>
          <DividedSlices colors={pip.colors} />
          {pip.generic && (
            <text
              x="7.2"
              y="8"
              textAnchor="middle"
              dominantBaseline="central"
              fill={DARK_INK}
              fontWeight="800"
              fontSize="8.5"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {pip.generic}
            </text>
          )}
        </>
      )}
      {pip.kind === 'phyrexian' && (
        <>
          <DividedSlices colors={pip.colors} />
          <PhyrexianMark />
        </>
      )}
      <circle cx="10" cy="10" r="8.8" fill="none" stroke={RIM_STROKE} strokeWidth="1.4" />
    </svg>
  );
});

export const LandManaCircle = memo(function LandManaCircle({
  indicator,
  size,
  className,
}: {
  indicator: LandManaIndicator;
  /** CSS length (px number or CSS calc string). Defaults to ~22% of card width on battlefield. */
  size?: number | string;
  className?: string;
}) {
  const { colors, hasDynamicWildcard, dynamic } = indicator;
  const cssSize = typeof size === 'number' ? `${size}px` : (size ?? 'calc(var(--card-width, 72px) * 0.24)');

  // Empty dynamic land (e.g. Exotic Orchard / Reflecting Pool when no colors are available yet).
  if (colors.length === 0 && !hasDynamicWildcard && dynamic) {
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden
        data-land-mana="dynamic-empty"
        className={className}
        style={{
          width: cssSize,
          height: cssSize,
          display: 'block',
          filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.8))',
        }}
      >
        <circle
          cx="10"
          cy="10"
          r="8.5"
          fill="rgba(20, 17, 29, 0.72)"
          stroke="rgba(244, 242, 248, 0.75)"
          strokeWidth="1.6"
          strokeDasharray="3 2"
        />
      </svg>
    );
  }

  // Fixed color + unchosen wildcard (e.g. unannotated Thriving Heath / Gate):
  // Left half shows the fixed color(s), right half shows the remaining WUBRG colors as rainbow wedges.
  if (hasDynamicWildcard) {
    const fixedSet = new Set<string>(colors);
    const others: WubrgColor[] = WUBRG_ORDER.filter((c) => !fixedSet.has(c));
    const fixedList = colors.length > 0 ? colors : [];
    const r = 9;
    return (
      <svg
        viewBox="0 0 20 20"
        aria-hidden
        data-land-mana={`${colors.join('')}+any`}
        className={className}
        style={{
          width: cssSize,
          height: cssSize,
          display: 'block',
          filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.85))',
        }}
      >
        {fixedList.length > 0 ? (
          <>
            {fixedList.map((c, idx) => {
              const step = 180 / fixedList.length;
              const a0 = 90 + idx * step;
              return (
                <path
                  key={`fixed-${c}-${idx}`}
                  d={pieSlicePath(10, 10, r, a0, a0 + step)}
                  fill={MANA_FILL[c]}
                  stroke={DIVIDER_STROKE}
                  strokeWidth="0.6"
                />
              );
            })}
            {others.map((c, idx) => {
              const step = 180 / others.length;
              const a0 = -90 + idx * step;
              return (
                <path
                  key={`wild-${c}`}
                  d={pieSlicePath(10, 10, r, a0, a0 + step)}
                  fill={MANA_FILL[c]}
                  stroke={DIVIDER_STROKE}
                  strokeWidth="0.5"
                />
              );
            })}
          </>
        ) : (
          <DividedSlices colors={WUBRG_ORDER} />
        )}
        <circle cx="10" cy="10" r="8.8" fill="none" stroke={RIM_STROKE} strokeWidth="1.5" />
      </svg>
    );
  }

  const isColorlessOnly = colors.length === 1 && colors[0] === 'C';
  const showAmount = indicator.amount != null && indicator.amount > 1;

  const svg = (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      data-land-mana={colors.join('')}
      data-mana-amount={showAmount ? indicator.amount : undefined}
      className={className}
      style={{
        width: cssSize,
        height: cssSize,
        display: 'block',
        filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.85))',
      }}
    >
      <DividedSlices colors={colors} />
      {isColorlessOnly && <ColorlessDiamond />}
      <circle cx="10" cy="10" r="8.8" fill="none" stroke={RIM_STROKE} strokeWidth="1.5" />
    </svg>
  );

  if (!showAmount) {
    return svg;
  }

  return (
    <span className="relative inline-flex items-center">
      {svg}
      <span
        aria-hidden
        data-mana-amount-badge
        className="ml-0.5 rounded bg-over-art-backdrop px-1 py-0.5 font-bold leading-none text-over-art-text tabular-nums"
        style={{ fontSize: 'calc(var(--card-width, 72px) * 0.14)' }}
      >
        {indicator.amount}
      </span>
    </span>
  );
});

export const HandManaBar = memo(function HandManaBar({
  costPips,
  landMana,
}: {
  costPips?: readonly ManaCostPip[];
  landMana?: LandManaIndicator | null;
}) {
  const hasCost = !!costPips && costPips.length > 0;
  const hasLand = !!landMana;

  if (!hasCost && !hasLand) {
    return <div className="h-[14px] shrink-0" aria-hidden />;
  }

  // Slightly tighten pip size when a spell has many symbols (e.g. 6+ pips) so they fit cleanly above the card.
  const pipCount = costPips?.length ?? 0;
  const pipSize = pipCount > 6 ? 9 : pipCount > 4 ? 10 : 12;

  return (
    <div
      data-hand-mana-bar
      aria-hidden
      className="flex h-[14px] shrink-0 items-center justify-center pointer-events-none"
      style={{
        maxWidth: 'var(--card-width, 72px)',
        gap: pipCount > 5 ? '1px' : '2px',
      }}
    >
      {hasCost
        ? costPips.map((pip, idx) => <ManaPipCircle key={idx} pip={pip} size={pipSize} />)
        : landMana && <LandManaCircle indicator={landMana} size={13} />}
    </div>
  );
});
