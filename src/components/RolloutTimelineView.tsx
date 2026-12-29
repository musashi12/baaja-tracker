import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  LAW_METADATA,
  NATIONAL_QUEUE_DATA,
  type RolloutMilestone,
} from '../../shared/baajaCatalog';
import { MOTION } from '../lib/motion';

interface RolloutTimelineViewProps {
  milestones: RolloutMilestone[];
  today: Date;
}

function getCountdown(targetIso: string, today: Date): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return null;
  const target = new Date(`${targetIso}T12:00:00Z`);
  const now = new Date(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0)
  );
  const diff = Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'Today';
  if (diff < 0) return `${Math.abs(diff)}d ago`;
  if (diff <= 400) return `In ${diff}d`;
  return `In ~${(diff / 365).toFixed(1)}y`;
}

export const RolloutTimelineView: React.FC<RolloutTimelineViewProps> = ({
  milestones,
  today,
}) => {
  const [hoveredFuel, setHoveredFuel] = useState<string | null>(null);

  const activeFuel =
    NATIONAL_QUEUE_DATA.breakdown.find((b) => b.label === hoveredFuel) ?? null;

  return (
    <div className="space-y-12">
      {/* Statutory Timeline */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#EFECE6]">
          <div>
            <h2 className="font-serif-editorial text-2xl font-medium text-[#111315]">
              Statutory Implementation Timeline
            </h2>
            <p className="text-sm text-[#666A70] mt-1">
              {LAW_METADATA.publicLaw} ({LAW_METADATA.billNumber}) · Senate{' '}
              {LAW_METADATA.senateVote} · House {LAW_METADATA.houseVote} ·{' '}
              {LAW_METADATA.pages} pages
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#666A70]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
              Enacted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
              Active
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              Upcoming
            </span>
          </div>
        </div>

        <div className="relative">
          {/* Subtle vertical spine on desktop */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute left-[5px] top-6 bottom-6 w-px bg-[#ECEAE4]"
          />

          <div className="divide-y divide-[#EFECE6]">
            {milestones.map((m, idx) => {
              const rel = getCountdown(m.date, today);
              const dotColor =
                m.status === 'enacted'
                  ? '#0F766E'
                  : m.status === 'active'
                  ? '#2563EB'
                  : '#D97706';

              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...MOTION.gentle, delay: Math.min(idx * 0.03, 0.25) }}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline hover:bg-[#FAFAF8] px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div className="md:col-span-3 flex items-center gap-2.5 md:pl-0.5">
                    <span
                      className="relative z-10 w-2.5 h-2.5 rounded-full shrink-0 ring-4 ring-white"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="font-mono-tabular text-xs font-semibold text-[#111315]">
                      {m.dateLabel}
                    </span>
                    {rel && (
                      <span
                        className={`font-mono-tabular text-[10.5px] px-1.5 py-0.5 rounded-md ${
                          m.status === 'upcoming'
                            ? 'bg-[#D97706]/[0.09] text-[#B45309]'
                            : m.status === 'active'
                            ? 'bg-[#2563EB]/[0.09] text-[#1D4ED8]'
                            : 'bg-[#F4F3EE] text-[#666A70]'
                        }`}
                      >
                        {rel}
                      </span>
                    )}
                  </div>

                  <div className="md:col-span-6 space-y-1">
                    <h3 className="text-sm font-medium text-[#111315]">{m.title}</h3>
                    <p className="text-xs text-[#666A70] leading-relaxed">
                      {m.description}
                    </p>
                  </div>

                  <div className="md:col-span-3 md:text-right text-xs text-[#666A70]">
                    <div className="font-medium text-[#111315]">{m.agency}</div>
                    <div className="font-mono-tabular text-[11px] text-[#8A8E94] mt-0.5">
                      {m.section}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Split Bar: National U.S. Interconnection Queue Context */}
      <section className="pt-8 border-t border-[#EFECE6] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-serif-editorial text-xl font-medium text-[#111315]">
              National U.S. Interconnection Queue Context
            </h3>
            <p className="text-xs text-[#666A70] mt-0.5">
              {NATIONAL_QUEUE_DATA.totalGW.toLocaleString()} GW across ~
              {NATIONAL_QUEUE_DATA.totalProjects.toLocaleString()} projects · Median wait{' '}
              {NATIONAL_QUEUE_DATA.medianWaitYears} · {NATIONAL_QUEUE_DATA.source}
            </p>
          </div>

          {/* Live Readout Pill */}
          <div className="font-mono-tabular text-xs px-3 py-1.5 rounded-xl bg-[#F8F8F6] border border-[#E8E6DF] min-w-[220px] text-right">
            {activeFuel ? (
              <span className="inline-flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: activeFuel.color }}
                />
                <span className="font-medium text-[#111315]">{activeFuel.label}</span>
                <span className="text-[#575B61]">
                  {activeFuel.gw} GW (
                  {((activeFuel.gw / NATIONAL_QUEUE_DATA.totalGW) * 100).toFixed(1)}%)
                </span>
                <span
                  className={
                    activeFuel.yoy.startsWith('+')
                      ? 'text-[#B45309]'
                      : 'text-[#8A8E94]'
                  }
                >
                  {activeFuel.yoy}
                </span>
              </span>
            ) : (
              <span className="text-[#8A8E94]">Hover any segment to inspect share</span>
            )}
          </div>
        </div>

        {/* Interactive Split Bar */}
        <div
          className="h-4 w-full rounded-full overflow-hidden flex bg-[#F0EFEA] p-[2px] gap-[2px]"
          onMouseLeave={() => setHoveredFuel(null)}
        >
          {NATIONAL_QUEUE_DATA.breakdown.map((b) => {
            const pct = (b.gw / NATIONAL_QUEUE_DATA.totalGW) * 100;
            const isHovered = hoveredFuel === b.label;
            const isDimmed = hoveredFuel !== null && !isHovered;

            return (
              <motion.button
                key={b.label}
                type="button"
                onMouseEnter={() => setHoveredFuel(b.label)}
                onFocus={() => setHoveredFuel(b.label)}
                onBlur={() => setHoveredFuel(null)}
                animate={{
                  flexGrow: isHovered ? pct * 1.18 : pct,
                  opacity: isDimmed ? 0.35 : 1,
                }}
                transition={MOTION.snappy}
                style={{
                  backgroundColor: b.color,
                  flexBasis: 0,
                }}
                aria-label={`${b.label}: ${b.gw} GW (${pct.toFixed(1)}%)`}
                className="h-full first:rounded-l-full last:rounded-r-full cursor-pointer"
              />
            );
          })}
        </div>

        {/* Interactive Legend */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {NATIONAL_QUEUE_DATA.breakdown.map((b) => {
            const isHovered = hoveredFuel === b.label;
            const isDimmed = hoveredFuel !== null && !isHovered;

            return (
              <button
                key={b.label}
                type="button"
                onMouseEnter={() => setHoveredFuel(b.label)}
                onMouseLeave={() => setHoveredFuel(null)}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer ${
                  isHovered
                    ? 'bg-[#F8F8F6] border-[#111315]/25 shadow-2xs'
                    : 'bg-white border-[#EFECE6] hover:border-[#D4D1C9]'
                } ${isDimmed ? 'opacity-45' : 'opacity-100'}`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: b.color }}
                />
                <span className="text-[#111315] font-medium">{b.label}</span>
                <span className="font-mono-tabular text-[#666A70]">{b.gw} GW</span>
                <span
                  className={`font-mono-tabular text-[11px] ${
                    b.yoy.startsWith('+') ? 'text-[#B45309]' : 'text-[#8A8E94]'
                  }`}
                >
                  {b.yoy}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
