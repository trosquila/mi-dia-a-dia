'use client'

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

// Recharts solo entra en el bundle cuando /metrics lo pide (dynamic import, ssr:false).
const axis = { fontSize: 11, fill: 'currentColor' }

export function TasksChart({ data }: { data: { day: string; hechas: number; creadas: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        <XAxis dataKey="day" tick={axis} />
        <YAxis tick={axis} allowDecimals={false} width={28} />
        <Tooltip />
        <Bar dataKey="hechas" fill="#2563eb" radius={[3, 3, 0, 0]} />
        <Bar dataKey="creadas" fill="#a3a3a3" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function StudyChart({ data }: { data: { day: string; minutos: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        <XAxis dataKey="day" tick={axis} />
        <YAxis tick={axis} allowDecimals={false} width={28} />
        <Tooltip />
        <Bar dataKey="minutos" fill="#059669" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function BalanceChart({ data }: { data: { day: string; saldo: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
        <XAxis dataKey="day" tick={axis} />
        <YAxis tick={axis} width={40} />
        <Tooltip />
        <Line type="monotone" dataKey="saldo" stroke="#2563eb" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
