'use client'

import { useState, useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { Award, TrendingUp, PhoneCall, AlertTriangle, Calendar } from 'lucide-react'
import {
  CsoMaster,
  DailyReportRecord,
  MONTH_NAMES,
  computeAnswerRate,
  getMonthCalendarDays,
} from './types'

interface Props {
  selectedMonth: number
  selectedYear: number
  monthReports: DailyReportRecord[]
  csos: CsoMaster[]
}

interface CsoRowStats {
  csoId: string
  csoName: string
  isActive: boolean
  totalCalls: number
  answeredCalls: number
  unansweredCalls: number
  followUpCalls: number
  answerRate: number
  morningCalls: number
  morningAnswered: number
  afternoonCalls: number
  afternoonAnswered: number
  eveningCalls: number
  eveningAnswered: number
}

export default function CsoAnalysisTab({
  selectedMonth,
  selectedYear,
  monthReports,
  csos,
}: Props) {
  const [dateFilter, setDateFilter] = useState<string>('ALL')
  const calendarDays = useMemo(
    () => getMonthCalendarDays(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  )

  const filteredReports = useMemo(() => {
    if (dateFilter === 'ALL') return monthReports
    return monthReports.filter((r) => r.report_date === dateFilter)
  }, [monthReports, dateFilter])

  const csoStats: CsoRowStats[] = useMemo(() => {
    const csoInfoMap = new Map(csos.map((c) => [c.id, c]))
    const map = new Map<string, CsoRowStats>()

    for (const r of filteredReports) {
      for (const e of r.cso_entries || []) {
        const info = csoInfoMap.get(e.cso_id)
        const existing: CsoRowStats = map.get(e.cso_id) || {
          csoId: e.cso_id,
          csoName: info?.name || 'Unknown CSO',
          isActive: info ? info.is_active : true,
          totalCalls: 0,
          answeredCalls: 0,
          unansweredCalls: 0,
          followUpCalls: 0,
          answerRate: 0,
          morningCalls: 0,
          morningAnswered: 0,
          afternoonCalls: 0,
          afternoonAnswered: 0,
          eveningCalls: 0,
          eveningAnswered: 0,
        }

        const tot = Number(e.total_calls || 0)
        const ans = Number(e.answered_calls || 0)
        const fup = Number(e.follow_up_calls || 0)

        existing.totalCalls += tot
        existing.answeredCalls += ans
        existing.unansweredCalls += Math.max(0, tot - ans)
        existing.followUpCalls += fup
        existing.answerRate = computeAnswerRate(existing.answeredCalls, existing.totalCalls)

        if (r.reporting_period === 'morning') {
          existing.morningCalls += tot
          existing.morningAnswered += ans
        } else if (r.reporting_period === 'afternoon') {
          existing.afternoonCalls += tot
          existing.afternoonAnswered += ans
        } else if (r.reporting_period === 'evening') {
          existing.eveningCalls += tot
          existing.eveningAnswered += ans
        }

        map.set(e.cso_id, existing)
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalCalls - a.totalCalls)
  }, [filteredReports, csos])

  // Automatic highlights
  const highlights = useMemo(() => {
    if (csoStats.length === 0) return null
    const highestVolume = [...csoStats].sort((a, b) => b.totalCalls - a.totalCalls)[0]
    const withCalls = csoStats.filter((c) => c.totalCalls > 0)
    const highestRate = [...withCalls].sort((a, b) => b.answerRate - a.answerRate)[0] || csoStats[0]
    const highestFollowUp = [...csoStats].sort((a, b) => b.followUpCalls - a.followUpCalls)[0]
    const lowestVolume = [...csoStats].sort((a, b) => a.totalCalls - b.totalCalls)[0]

    return { highestVolume, highestRate, highestFollowUp, lowestVolume }
  }, [csoStats])

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/10 border border-white/20 rounded-2xl p-4 sm:p-5">
        <div>
          <h2 className="text-xl font-bold text-white">
            CSO Performance Analysis — {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Individual call volume, answer rates, follow-up activity, and period-wise breakdown. (Admissions are not attributed to individual CSOs.)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-sky-300" />
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-sm font-semibold bg-slate-900 border border-white/25 text-white"
          >
            <option value="ALL">Full Month ({MONTH_NAMES[selectedMonth - 1]})</option>
            {calendarDays.map((d) => (
              <option key={d.dateStr} value={d.dateStr}>
                {d.displayLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Automatic Highlights */}
      {highlights && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <HighlightCard
            icon={PhoneCall}
            title="Highest Call Volume"
            name={highlights.highestVolume.csoName}
            metric={`${highlights.highestVolume.totalCalls} calls`}
            accent="border-sky-400/40 bg-sky-500/10 text-sky-300"
          />
          <HighlightCard
            icon={Award}
            title="Highest Answer Rate"
            name={highlights.highestRate.csoName}
            metric={`${highlights.highestRate.answerRate}% (${highlights.highestRate.answeredCalls}/${highlights.highestRate.totalCalls})`}
            accent="border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
          />
          <HighlightCard
            icon={TrendingUp}
            title="Highest Follow-up Activity"
            name={highlights.highestFollowUp.csoName}
            metric={`${highlights.highestFollowUp.followUpCalls} follow-ups`}
            accent="border-indigo-400/40 bg-indigo-500/10 text-indigo-300"
          />
          <HighlightCard
            icon={AlertTriangle}
            title="Lowest Call Activity"
            name={highlights.lowestVolume.csoName}
            metric={`${highlights.lowestVolume.totalCalls} calls`}
            accent="border-amber-400/40 bg-amber-500/10 text-amber-300"
          />
        </div>
      )}

      {/* CSO Performance Table */}
      <div className="bg-slate-900/70 border border-white/20 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/15">
          <h3 className="text-base font-bold text-white" style={{ WebkitTextFillColor: '#ffffff' }}>
            CSO Performance Breakdown Table
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider border-b border-white/15">
                <th className="p-3">CSO Name</th>
                <th className="p-3 text-center">Total Calls</th>
                <th className="p-3 text-center">Answered</th>
                <th className="p-3 text-center">Unanswered</th>
                <th className="p-3 text-center">Follow-ups</th>
                <th className="p-3 text-center">Answer Rate</th>
                <th className="p-3 text-center">Morning (10-12)</th>
                <th className="p-3 text-center">Afternoon (12-3)</th>
                <th className="p-3 text-center">Evening (3-7)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {csoStats.map((row) => (
                <tr key={row.csoId} className="hover:bg-white/10 transition-colors">
                  <td className="p-3 font-bold text-white">
                    {row.csoName}
                    {!row.isActive && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-center font-bold text-sky-300">{row.totalCalls}</td>
                  <td className="p-3 text-center font-semibold text-emerald-300">{row.answeredCalls}</td>
                  <td className="p-3 text-center text-amber-300">{row.unansweredCalls}</td>
                  <td className="p-3 text-center text-indigo-300">{row.followUpCalls}</td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        row.answerRate >= 70
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : row.answerRate >= 40
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {row.answerRate}%
                    </span>
                  </td>
                  <td className="p-3 text-center text-xs text-slate-200">
                    {row.morningAnswered}/{row.morningCalls} ({computeAnswerRate(row.morningAnswered, row.morningCalls)}%)
                  </td>
                  <td className="p-3 text-center text-xs text-slate-200">
                    {row.afternoonAnswered}/{row.afternoonCalls} ({computeAnswerRate(row.afternoonAnswered, row.afternoonCalls)}%)
                  </td>
                  <td className="p-3 text-center text-xs text-slate-200">
                    {row.eveningAnswered}/{row.eveningCalls} ({computeAnswerRate(row.eveningAnswered, row.eveningCalls)}%)
                  </td>
                </tr>
              ))}
              {csoStats.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    No CSO performance records found for this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual CSO Charts */}
      {csoStats.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-slate-900/75 border border-white/15 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-4" style={{ WebkitTextFillColor: '#ffffff' }}>
              CSO Call Volume &amp; Follow-up Comparison
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={csoStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                  <XAxis dataKey="csoName" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
                  <Legend />
                  <Bar dataKey="totalCalls" name="Total Calls" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="answeredCalls" name="Answered" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="followUpCalls" name="Follow-ups" fill="#818cf8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-900/75 border border-white/15 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-4" style={{ WebkitTextFillColor: '#ffffff' }}>
              CSO Answer Rate (%) Comparison
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={csoStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                  <XAxis dataKey="csoName" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#cbd5e1', fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip
                    formatter={(val: any) => `${val}%`}
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }}
                  />
                  <Legend />
                  <Bar dataKey="answerRate" name="Answer Rate %" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function HighlightCard({
  icon: Icon,
  title,
  name,
  metric,
  accent,
}: {
  icon: any
  title: string
  name: string
  metric: string
  accent: string
}) {
  return (
    <div className={`border rounded-2xl p-4 ${accent}`}>
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider opacity-90">
        <span>{title}</span>
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-lg font-extrabold text-white mt-2 truncate">{name}</div>
      <div className="text-xs font-semibold mt-0.5 opacity-90">{metric}</div>
    </div>
  )
}
