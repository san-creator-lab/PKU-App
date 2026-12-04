import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { FoodEntry } from '@/lib/backend'
import { addDays, formatShortNL, todayISO } from '@/lib/dates'
import { dayTotal, ZONE_COLORS, zoneFor } from '@/lib/gamification'

interface Props {
  entries: FoodEntry[]
  limit: number
  days: number
}

/** Daily protein bars + rolling average line vs. the limit (comic ink contrast). */
export function WeekChart({ entries, limit, days }: Props) {
  const today = todayISO()
  const data = Array.from({ length: days }, (_, i) => {
    const date = addDays(today, -(days - 1 - i))
    const total = Math.round(dayTotal(entries, date) * 10) / 10
    return {
      date,
      label: formatShortNL(date),
      total,
      color: ZONE_COLORS[zoneFor(total, limit)],
    }
  }).map((d, i, arr) => {
    const window = arr.slice(Math.max(0, i - 6), i + 1)
    const avg = window.reduce((s, x) => s + x.total, 0) / window.length
    return { ...d, avg: Math.round(avg * 10) / 10 }
  })

  return (
    <div
      className="h-56 w-full"
      role="img"
      aria-label={`Grafiek van eiwit-inname per dag over ${days} dagen`}
    >
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="rgba(20,20,20,0.12)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#141414', fontSize: 10, fontWeight: 700 }}
            tickLine={false}
            axisLine={{ stroke: '#141414', strokeWidth: 2 }}
            interval={days > 14 ? 4 : 1}
          />
          <YAxis
            tick={{ fill: '#141414', fontSize: 10, fontWeight: 700 }}
            tickLine={false}
            axisLine={false}
            domain={[0, Math.max(limit * 1.4, 10)]}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255,214,10,0.2)' }}
            contentStyle={{
              background: '#FFFFFF',
              border: '3px solid #141414',
              borderRadius: 8,
              boxShadow: '3px 3px 0px #141414',
              color: '#141414',
              fontSize: 12,
              fontWeight: 700,
            }}
            formatter={(value: number, name: string) => [
              `${String(value).replace('.', ',')} g`,
              name === 'total' ? 'eiwit' : 'gemiddelde (7d)',
            ]}
            labelFormatter={(label) => String(label)}
          />
          <ReferenceLine
            y={limit}
            stroke="#E62E2D"
            strokeWidth={2}
            strokeDasharray="6 4"
            label={{ value: 'budget', fill: '#E62E2D', fontSize: 10, fontWeight: 800, position: 'right' }}
          />
          <Bar
            dataKey="total"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
            fill="#2ECC71"
            shape={(props: unknown) => {
              const p = props as {
                x: number
                y: number
                width: number
                height: number
                payload: { color: string }
              }
              return (
                <rect
                  x={p.x}
                  y={p.y}
                  width={p.width}
                  height={Math.max(p.height, 0)}
                  rx={3}
                  fill={p.payload.color}
                  stroke="#141414"
                  strokeWidth={p.height > 1 ? 1.5 : 0}
                />
              )
            }}
          />
          <Line
            type="monotone"
            dataKey="avg"
            stroke="#141414"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
