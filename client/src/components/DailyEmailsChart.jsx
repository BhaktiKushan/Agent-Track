import {
  Bar,
  BarChart,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-ink">{row.date}</p>
      {row.isOffDay && <p className="text-muted">Weekly off day</p>}
      <p className="mt-1 text-productive tabular-nums">
        Productive: {row.productive} emails
      </p>
      {row.shortfall > 0 && (
        <p className="text-waste tabular-nums">Shortfall: {row.shortfall} emails</p>
      )}
      {row.extra > 0 && (
        <p className="text-extra tabular-nums">
          Extra: {row.extra} emails ({row.extraStatus})
        </p>
      )}
      <p className="mt-1 border-t border-border pt-1 font-semibold text-ink tabular-nums">
        Total sent: {row.sent}
      </p>
    </div>
  );
}

/**
 * Stacked bar chart matching Agent Dashboard mockup:
 * Teal = productive (up to 52), Diagonal hatched coral = shortfall, Violet = extra.
 */
export default function DailyEmailsChart({ data = [] }) {
  const chartData = data.map((d) => ({
    ...d,
    topLabel: d.submitted ? String(d.sent) : '—',
  }));

  if (chartData.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-muted">
        No scheduled days yet this month.
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 22, right: 6, left: -26, bottom: 0 }}
          barCategoryGap="18%"
        >
          <defs>
            <pattern
              id="agentShortfallHatch"
              width="6"
              height="6"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <rect width="6" height="6" fill="#fef2f2" />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="6"
                stroke="#b9382c"
                strokeWidth="1.5"
                strokeOpacity="0.45"
              />
            </pattern>
          </defs>
          <XAxis
            dataKey="dayLabel"
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#5b677e', fontSize: 11 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={false}
            domain={[0, (dataMax) => Math.max(60, dataMax + 10)]}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(15,27,51,0.04)' }} />
          <ReferenceLine y={52} stroke="#cbd5e1" strokeDasharray="3 3" />
          <Bar
            dataKey="productive"
            stackId="day"
            fill="#0e7c7b"
            maxBarSize={44}
            radius={[3, 3, 0, 0]}
          />
          <Bar
            dataKey="shortfall"
            stackId="day"
            fill="url(#agentShortfallHatch)"
            stroke="#b9382c"
            strokeOpacity="0.4"
            maxBarSize={44}
            radius={[3, 3, 0, 0]}
          />
          <Bar
            dataKey="extra"
            stackId="day"
            fill="#6d28d9"
            maxBarSize={44}
            radius={[3, 3, 0, 0]}
          >
            <LabelList
              dataKey="topLabel"
              position="top"
              fill="#0f1b33"
              fontSize={10}
              fontWeight={600}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
