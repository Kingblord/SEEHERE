"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

interface ChartData {
  labels: string[]
  datasets: {
    label: string
    data: number[]
    borderColor?: string
    backgroundColor?: string | string[]
    fill?: boolean
    tension?: number
  }[]
}

interface ChartProps {
  title: string
  description?: string
  type: "line" | "bar" | "doughnut" | "pie"
  data: ChartData
  height?: number
  className?: string
}

const DEFAULT_PALETTE = [
  "rgba(245, 158, 11, 0.8)",
  "rgba(59, 130, 246, 0.8)",
  "rgba(34, 197, 94, 0.8)",
  "rgba(239, 68, 68, 0.8)",
  "rgba(168, 85, 247, 0.8)",
  "rgba(14, 165, 233, 0.8)",
]

const AXIS_TICK = { fill: "rgb(156, 163, 175)", fontSize: 12 }

const TOOLTIP_STYLE = {
  backgroundColor: "rgba(0, 0, 0, 0.85)",
  border: "1px solid rgba(148, 163, 184, 0.25)",
  borderRadius: 8,
  color: "rgb(226, 232, 240)",
}

function formatAxisValue(value: number) {
  if (Math.abs(value) >= 1_000_000) return `€${(value / 1_000_000).toFixed(1)}M`
  if (Math.abs(value) >= 1_000) return `€${Math.round(value / 1_000)}K`
  return `€${value}`
}

export function Chart({ title, description, type, data, height = 300, className }: ChartProps) {
  const datasets = data?.datasets ?? []
  const labels = data?.labels ?? []

  const rows = labels.map((label, index) => {
    const row: Record<string, string | number> = { name: label }
    datasets.forEach((dataset) => {
      row[dataset.label] = dataset.data?.[index] ?? 0
    })
    return row
  })

  const isPolar = type === "doughnut" || type === "pie"

  const renderPolar = () => {
    const dataset = datasets[0]
    const slices = labels.map((label, index) => ({
      name: label,
      value: dataset?.data?.[index] ?? 0,
    }))

    const palette = Array.isArray(dataset?.backgroundColor)
      ? dataset.backgroundColor
      : DEFAULT_PALETTE

    return (
      <PieChart>
        <Pie
          data={slices}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={type === "doughnut" ? "55%" : 0}
          outerRadius="80%"
          paddingAngle={type === "doughnut" ? 2 : 0}
          stroke="rgba(15, 23, 42, 0.6)"
          strokeWidth={2}
        >
          {slices.map((slice, index) => (
            <Cell key={slice.name} fill={palette[index % palette.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          formatter={(value) => <span style={{ color: "rgb(156, 163, 175)", fontSize: 12 }}>{value}</span>}
        />
      </PieChart>
    )
  }

  const renderBar = () => (
    <BarChart data={rows}>
      <CartesianGrid stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
      <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
      <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={formatAxisValue} />
      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "rgba(148, 163, 184, 0.08)" }} />
      {datasets.map((dataset, index) => {
        const fill = Array.isArray(dataset.backgroundColor)
          ? dataset.backgroundColor[0]
          : dataset.backgroundColor || DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]
        return (
          <Bar
            key={dataset.label}
            dataKey={dataset.label}
            fill={fill}
            radius={[6, 6, 0, 0]}
            maxBarSize={56}
          />
        )
      })}
    </BarChart>
  )

  const renderLine = () => (
    <LineChart data={rows}>
      <CartesianGrid stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
      <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
      <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={formatAxisValue} />
      <Tooltip contentStyle={TOOLTIP_STYLE} />
      {datasets.map((dataset, index) => {
        const stroke = dataset.borderColor || DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]
        return (
          <Line
            key={dataset.label}
            type="monotone"
            dataKey={dataset.label}
            stroke={stroke}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        )
      })}
    </LineChart>
  )

  const hasData = isPolar
    ? (datasets[0]?.data?.length ?? 0) > 0
    : rows.length > 0 && datasets.length > 0

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <div style={{ height: `${height}px` }}>
          {hasData ? (
            <ResponsiveContainer width="100%" height="100%">
              {isPolar ? renderPolar() : type === "line" ? renderLine() : renderBar()}
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No data available yet
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
