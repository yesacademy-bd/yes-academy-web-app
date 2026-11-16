'use client'

import { useMemo } from 'react'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { Phone, CheckCircle, PhoneMissed, Repeat, Percent, Award, Users, ClipboardList } from 'lucide-react'
import {
  CsoMaster,
  DailyReportRecord,
  MONTH_NAMES,
  computeAnswerRate,
  summarizeReports,
} from './types'

interface Props {
  selectedMonth: number
  selectedYear: number
  monthReports: DailyReportRecord[]
  csos: CsoMaster[]
}

export default function MonthlyOverviewTab({
  selectedMonth,
  selectedYear,
  monthReports,
  csos,
}: Props) {
  const kpis = useMemo(() => summarizeReports(monthReports), [monthReports])

  // 1-6. Daily trend dataset across all days in selected month
  const dailyChartData = useMemo(() => {
    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate()
    const days = Array.from({ length: daysInMonth }, (_, i) => ({
      day: `${i + 1}`,
      dateStr: `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
      totalCalls: 0,
      answeredCalls: 0,
      unansweredCalls: 0,
      followUpCalls: 0,
      pteAdmissions: 0,
      ieltsAdmissions: 0,
      totalAdmissions: 0,
      walkIns: 0,
    }))

    const byDate = new Map(days.map((d) => [d.dateStr, d]))
    for (const r of monthReports) {
      const bucket = byDate.get(r.report_date)
      if (!bucket) continue
      const pte = Number(r.pte_admission_count || 0)
      const ielts = Number(r.ielts_admission_count || 0)
      bucket.pteAdmissions += pte
      bucket.ieltsAdmissions += ielts
      bucket.totalAdmissions += pte + ielts
      bucket.walkIns += Number(r.walk_in_count || 0)
      for (const c of r.cso_entries || []) {
        const tot = Number(c.total_calls || 0)
        const ans = Number(c.answered_calls || 0)
        bucket.totalCalls += tot
        bucket.answeredCalls += ans
        bucket.unansweredCalls += Math.max(0, tot - ans)
        bucket.followUpCalls += Number(c.follow_up_calls || 0)
      }
    }
    return days
  }, [monthReports, selectedMonth, selectedYear])

  // 4. PTE vs IELTS Pie Data
  const admissionPieData = useMemo(
    () => [
      { name: 'PTE Admissions', value: kpis.pteAdmissions, color: '#38bdf8' },
      { name: 'IELTS Admissions', value: kpis.ieltsAdmissions, color: '#E10600' },
    ],
    [kpis]
  )

  // 7. Morning vs Afternoon vs Evening Performance
  const periodChartData = useMemo(() => {
    const map = {
      morning: { period: 'Morning (10-12)', totalCalls: 0, answeredCalls: 0, followUpCalls: 0, admissions: 0, walkIns: 0 },
      afternoon: { period: 'Afternoon (12-3)', totalCalls: 0, answeredCalls: 0, followUpCalls: 0, admissions: 0, walkIns: 0 },
      evening: { period: 'Evening (3-7)', totalCalls: 0, answeredCalls: 0, followUpCalls: 0, admissions: 0, walkIns: 0 },
    }
    for (const r of monthReports) {
      const target = map[r.reporting_period]
      if (!target) continue
      target.admissions += Number(r.pte_admission_count || 0) + Number(r.ielts_admission_count || 0)
      target.walkIns += Number(r.walk_in_count || 0)
      for (const c of r.cso_entries || []) {
        target.totalCalls += Number(c.total_calls || 0)
        target.answeredCalls += Number(c.answered_calls || 0)
        target.followUpCalls += Number(c.follow_up_calls || 0)
      }
    }
    return Object.values(map)
  }, [monthReports])

  // 8. Individual CSO Performance Comparison
  const csoComparisonData = useMemo(() => {
    const csoMap = new Map(csos.map((c) => [c.id, c.name]))
    const stats = new Map<
      string,
      { name: string; totalCalls: number; answeredCalls: number; followUpCalls: number; answerRate: number }
    >()

    for (const r of monthReports) {
      for (const c of r.cso_entries || []) {
        const existing = stats.get(c.cso_id) || {
          name: csoMap.get(c.cso_id) || 'Unknown CSO',
          totalCalls: 0,
          answeredCalls: 0,
          followUpCalls: 0,
          answerRate: 0,
        }
        existing.totalCalls += Number(c.total_calls || 0)
        existing.answeredCalls += Number(c.answered_calls || 0)
        existing.followUpCalls += Number(c.follow_up_calls || 0)
        existing.answerRate = computeAnswerRate(existing.answeredCalls, existing.totalCalls)
        stats.set(c.cso_id, existing)
      }
    }

    return Array.from(stats.values()).sort((a, b) => b.totalCalls - a.totalCalls)
  }, [monthReports, csos])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-xl font-bold text-white">
          Monthly Performance Overview — {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
        </h2>
        <span className="text-xs text-slate-300 bg-white/10 px-3 py-1 rounded-full border border-white/15">
          {monthReports.length} Period Report(s) Recorded
        </span>
      </div>

      {/* 10 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <KpiCard icon={Phone} label="Total Calls Made" value={kpis.totalCalls} accent="text-sky-300" />
        <KpiCard icon={CheckCircle} label="Total Answered Calls" value={kpis.answeredCalls} accent="text-emerald-300" />
        <KpiCard icon={PhoneMissed} label="Total Unanswered Calls" value={kpis.unansweredCalls} accent="text-amber-300" />
        <KpiCard icon={Repeat} label="Total Follow-up Calls" value={kpis.followUpCalls} accent="text-indigo-300" />
        <KpiCard icon={Percent} label="Overall Answer Rate" value={`${kpis.answerRate}%`} accent="text-emerald-300" />
        <KpiCard icon={Award} label="Total PTE Admissions" value={kpis.pteAdmissions} accent="text-sky-300" />
        <KpiCard icon={Award} label="Total IELTS Admissions" value={kpis.ieltsAdmissions} accent="text-red-300" />
        <KpiCard icon={Award} label="Total Admissions" value={kpis.totalAdmissions} accent="text-rose-300" />
        <KpiCard icon={Users} label="Total Walk-ins" value={kpis.walkIns} accent="text-purple-300" />
        <KpiCard icon={ClipboardList} label="CSO Reporting Entries" value={kpis.csoEntriesCount} accent="text-slate-200" />
      </div>

      {/* 8 Required Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Daily Call Volume */}
        <ChartCard title="1. Daily Call Volume">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
              <Legend />
              <Bar dataKey="totalCalls" name="Total Calls" fill="#38bdf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Answered vs Unanswered Calls */}
        <ChartCard title="2. Answered vs Unanswered Calls (Daily)">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
              <Legend />
              <Bar dataKey="answeredCalls" name="Answered" stackId="a" fill="#10b981" />
              <Bar dataKey="unansweredCalls" name="Unanswered" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 3. Daily Follow-up Calls */}
        <ChartCard title="3. Daily Follow-up Calls">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dailyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
              <Legend />
              <Line type="monotone" dataKey="followUpCalls" name="Follow-up Calls" stroke="#818cf8" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. PTE vs IELTS Admissions */}
        <ChartCard title="4. PTE vs IELTS Admissions">
          {kpis.totalAdmissions === 0 ? (
            <EmptyChartState text="No admissions recorded in this month yet." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={admissionPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={4}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {admissionPieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* 5. Daily Admission Trend */}
        <ChartCard title="5. Daily Admission Trend (PTE & IELTS)">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={dailyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
              <Legend />
              <Line type="monotone" dataKey="pteAdmissions" name="PTE" stroke="#38bdf8" strokeWidth={2} />
              <Line type="monotone" dataKey="ieltsAdmissions" name="IELTS" stroke="#E10600" strokeWidth={2} />
              <Line type="monotone" dataKey="totalAdmissions" name="Total" stroke="#10b981" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 6. Daily Walk-in Trend */}
        <ChartCard title="6. Daily Walk-in Trend">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
              <Legend />
              <Bar dataKey="walkIns" name="Walk-ins" fill="#c084fc" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 7. Morning vs Afternoon vs Evening Performance */}
        <ChartCard title="7. Morning vs Afternoon vs Evening Performance">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={periodChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis dataKey="period" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
              <Legend />
              <Bar dataKey="totalCalls" name="Total Calls" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="answeredCalls" name="Answered" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="followUpCalls" name="Follow-ups" fill="#818cf8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 8. Individual CSO Performance Comparison */}
        <ChartCard title="8. Individual CSO Performance Comparison">
          {csoComparisonData.length === 0 ? (
            <EmptyChartState text="No CSO entries recorded in this month yet." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={csoComparisonData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', color: '#fff' }} />
                <Legend />
                <Bar dataKey="totalCalls" name="Total Calls" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="answeredCalls" name="Answered" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="followUpCalls" name="Follow-ups" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>
    </div>
  )
}

function KpiCard({
  icon: Icon,
  label,
  value,
  accent,
}: {
  icon: any
  label: string
  value: string | number
  accent: string
}) {
  return (
    <div className="bg-slate-900/60 border border-white/15 rounded-2xl p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-300">{label}</span>
        <Icon className={`w-4 h-4 ${accent}`} />
      </div>
      <div className={`text-2xl font-extrabold mt-2 ${accent}`}>{value}</div>
    </div>
  )
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-slate-900/75 border border-white/15 rounded-2xl p-5">
      <h3 className="text-sm font-bold text-white mb-4" style={{ WebkitTextFillColor: '#ffffff' }}>
        {title}
      </h3>
      <div className="h-[280px] w-full">{children}</div>
    </div>
  )
}

function EmptyChartState({ text }: { text: string }) {
  return (
    <div className="h-full flex items-center justify-center text-sm text-slate-400 text-center px-4">
      {text}
    </div>
  )
}
