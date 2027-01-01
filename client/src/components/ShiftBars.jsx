import { HOURLY_TARGET } from '../lib/format.js';

/**
 * Full-width 4x13 vertical unit blocks shown on the Agent Dashboard (light card).
 */
export function ShiftUnitGrid({ sent = 0, isOffDay = false }) {
  const count = Math.max(0, Math.trunc(Number(sent) || 0));
  const extra = isOffDay ? count : Math.max(count - 52, 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((hourIdx) => {
          const start = hourIdx * HOURLY_TARGET;
          return (
            <div key={hourIdx}>
              <div className="grid grid-cols-13 gap-1">
                {Array.from({ length: HOURLY_TARGET }).map((_, idx) => {
                  const emailNumber = start + idx + 1;
                  const filled = !isOffDay && emailNumber <= count;
                  return (
                    <span
                      key={idx}
                      className={`h-9 rounded-[3px] transition-colors ${
                        isOffDay
                          ? 'border border-dashed border-slate-300 bg-slate-50'
                          : filled
                            ? 'bg-productive'
                            : 'border border-waste/35 hatch-shortfall'
                      }`}
                    />
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-muted">
                Hour {hourIdx + 1}
              </p>
            </div>
          );
        })}
      </div>

      {extra > 0 && (
        <div className="flex items-center gap-2 text-xs font-semibold text-extra">
          <span className="inline-block h-2.5 w-2.5 rounded-xs bg-extra" />
          <span>
            +{extra} extra {extra === 1 ? 'email' : 'emails'} {isOffDay ? 'on weekly off day' : 'above target'}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * Vertical 4-row preview used on the dark "Your shift, as you type" panel.
 */
export function ShiftPreviewDark({ sent = 0, isOffDay = false }) {
  const count = Math.max(0, Math.trunc(Number(sent) || 0));

  return (
    <div className="space-y-4">
      {[0, 1, 2, 3].map((hourIdx) => {
        const start = hourIdx * HOURLY_TARGET;
        const filledInHour = isOffDay
          ? 0
          : Math.max(0, Math.min(HOURLY_TARGET, count - start));

        return (
          <div key={hourIdx}>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                Hour {hourIdx + 1}
              </span>
              <span className="tabular-nums text-slate-400">
                {isOffDay ? 'Weekly off' : `${filledInHour} of ${HOURLY_TARGET}`}
              </span>
            </div>
            <div className="grid grid-cols-13 gap-1.5">
              {Array.from({ length: HOURLY_TARGET }).map((_, idx) => {
                const active = !isOffDay && idx < filledInHour;
                return (
                  <span
                    key={idx}
                    className={`h-6 rounded-[3px] transition-colors ${
                      active
                        ? 'bg-productive-bright'
                        : 'border border-waste/40 bg-transparent'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Compact horizontal shift bar used in the Admin Overview table rows.
 */
export function CompactShiftBar({ sent, isOffDay, status }) {
  if (isOffDay && (sent === null || sent === 0)) {
    return <span className="text-xs text-muted">Not scheduled</span>;
  }
  if (sent === null || status === 'missing') {
    return <span className="text-xs text-muted">No report yet</span>;
  }
  if (status === 'not_started') {
    return <span className="text-xs text-muted">Before join date</span>;
  }

  const productive = isOffDay ? 0 : Math.min(sent, 52);
  const extra = isOffDay ? sent : Math.max(sent - 52, 0);

  return (
    <div className="flex items-center gap-1 min-w-[170px] max-w-[240px]">
      {!isOffDay && (
        <div className="flex-1 grid grid-cols-4 gap-0.5">
          {[0, 1, 2, 3].map((hourIdx) => {
            const start = hourIdx * HOURLY_TARGET;
            const pct = Math.max(
              0,
              Math.min(100, ((productive - start) / HOURLY_TARGET) * 100)
            );
            return (
              <div
                key={hourIdx}
                className={`h-3 rounded-[3px] overflow-hidden ${
                  pct < 100 ? 'border border-waste/35 hatch-shortfall' : ''
                }`}
              >
                {pct > 0 && (
                  <div
                    className="h-full bg-productive"
                    style={{ width: `${pct}%` }}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
      {extra > 0 && (
        <div
          className="h-3 rounded-[3px] bg-extra shrink-0"
          style={{ width: `${Math.min(64, Math.max(18, Math.round((extra / 13) * 28)))}px` }}
          title={`+${extra} extra emails`}
        />
      )}
    </div>
  );
}
