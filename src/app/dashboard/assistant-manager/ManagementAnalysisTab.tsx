'use client'

import { useState, useMemo, useEffect } from 'react'
import { Save, TrendingUp, TrendingDown, Minus, Clock, Users, Award, FileText } from 'lucide-react'
import {
  CsoMaster,
  DailyReportRecord,
  MONTH_NAMES,
  MonthlyObservationRecord,
  computeAnswerRate,
  getPreviousMonthYear,
  summarizeReports,
} from './types'
import { saveMonthlyObservations } from './actions'

interface Props {
  selectedMonth: number
  selectedYear: number
  selectedBranch: string
  monthReports: DailyReportRecord[]
  previousMonthReports: DailyReportRecord[]
  csos: CsoMaster[]
  initialObservations: MonthlyObservationRecord | null
  onObservationsSaved: (obs: MonthlyObservationRecord) => void
  onToast: (type: 'success' | 'error', msg: string) => void
}

export default function ManagementAnalysisTab({
  selectedMonth,
  selectedYear,
  selectedBranch,
  monthReports,
  previousMonthReports,
  csos,
  initialObservations,
  onObservationsSaved,
  onToast,
}: Props) {
  const prevMeta = getPreviousMonthYear(selectedMonth, selectedYear)
  const currentSummary = useMemo(() => summarizeReports(monthReports), [monthReports])
  const prevSummary = useMemo(() => summarizeReports(previousMonthReports), [previousMonthReports])

  // B. Time-Based Analysis
  const periodAnalysis = useMemo(() => {
    const periods: { key: 'morning' | 'afternoon' | 'evening'; label: string; time: string }[] = [
      { key: 'morning', label: 'Morning', time: '10:00 AM – 12:00 PM' },
      { key: 'afternoon', label: 'Afternoon', time: '12:00 PM – 3:00 PM' },
      { key: 'evening', label: 'Evening', time: '3:00 PM – 7:00 PM' },
    ]
    const list = periods.map((p) => {
      const reps = monthReports.filter((r) => r.reporting_period === p.key)
      const sum = summarizeReports(reps)
      return { ...p, ...sum, reportCount: reps.length }
    })

    const withCalls = list.filter((x) => x.totalCalls > 0)
    const strongest =
      withCalls.length > 0 ? [...withCalls].sort((a, b) => b.totalCalls - a.totalCalls)[0] : null
    const weakest =
      withCalls.length > 0 ? [...withCalls].sort((a, b) => a.totalCalls - b.totalCalls)[0] : null

    return { list, strongest, weakest }
  }, [monthReports])

  // C. CSO Performance Analysis
  const csoInsights = useMemo(() => {
    const csoMap = new Map(csos.map((c) => [c.id, c.name]))
    const map = new Map<string, { name: string; totalCalls: number; answered: number; followUp: number; rate: number }>()

    for (const r of monthReports) {
      for (const e of r.cso_entries || []) {
        const cur = map.get(e.cso_id) || {
          name: csoMap.get(e.cso_id) || 'Unknown CSO',
          totalCalls: 0,
          answered: 0,
          followUp: 0,
          rate: 0,
        }
        cur.totalCalls += Number(e.total_calls || 0)
        cur.answered += Number(e.answered_calls || 0)
        cur.followUp += Number(e.follow_up_calls || 0)
        cur.rate = computeAnswerRate(cur.answered, cur.totalCalls)
        map.set(e.cso_id, cur)
      }
    }

    const all = Array.from(map.values()).sort((a, b) => b.totalCalls - a.totalCalls)
    const topPerformers = all.slice(0, 3)
    const needsImprovement = all.filter((c) => c.rate < 50 || c.totalCalls === 0)
    return { all, topPerformers, needsImprovement }
  }, [monthReports, csos])

  // D & E. Recorded Admission & Walk-in Qualitative Logs (only real recorded observations, never fabricated)
  const recordedWalkInNotes = useMemo(
    () =>
      monthReports
        .filter((r) => r.walk_in_description && r.walk_in_description.trim() !== '')
        .map((r) => ({
          date: r.report_date,
          period: r.reporting_period,
          count: r.walk_in_count,
          text: r.walk_in_description,
        })),
    [monthReports]
  )

  const recordedAdmissionNotes = useMemo(
    () =>
      monthReports
        .filter(
          (r) =>
            (r.pte_admission_description && r.pte_admission_description.trim() !== '') ||
            (r.ielts_admission_description && r.ielts_admission_description.trim() !== '')
        )
        .map((r) => ({
          date: r.report_date,
          period: r.reporting_period,
          pte: r.pte_admission_description,
          ielts: r.ielts_admission_description,
        })),
    [monthReports]
  )

  // F. Editable Management Observations
  const [obsForm, setObsForm] = useState<MonthlyObservationRecord>({
    reporting_month: selectedMonth,
    reporting_year: selectedYear,
    branch_name: selectedBranch,
    major_achievements: '',
    operational_challenges: '',
    cso_observations: '',
    admission_observations: '',
    walk_in_observations: '',
    improvement_areas: '',
    next_month_recommendations: '',
  })
  const [isSavingObs, setIsSavingObs] = useState(false)

  useEffect(() => {
    setObsForm({
      reporting_month: selectedMonth,
      reporting_year: selectedYear,
      branch_name: selectedBranch,
      major_achievements: initialObservations?.major_achievements || '',
      operational_challenges: initialObservations?.operational_challenges || '',
      cso_observations: initialObservations?.cso_observations || '',
      admission_observations: initialObservations?.admission_observations || '',
      walk_in_observations: initialObservations?.walk_in_observations || '',
      improvement_areas: initialObservations?.improvement_areas || '',
      next_month_recommendations: initialObservations?.next_month_recommendations || '',
    })
  }, [initialObservations, selectedMonth, selectedYear, selectedBranch])

  const handleSaveObservations = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSavingObs(true)
    const res = await saveMonthlyObservations({
      ...obsForm,
      reporting_month: selectedMonth,
      reporting_year: selectedYear,
      branch_name: selectedBranch,
    })
    setIsSavingObs(false)
    if (res.success && res.observations) {
      onObservationsSaved(res.observations)
      onToast('success', res.message || 'Management observations saved!')
    } else {
      onToast('error', res.message || 'Failed to save observations.')
    }
  }

  // Previous Month Comparison rows
  const comparisonRows = [
    { label: 'Total Calls', prev: prevSummary.totalCalls, curr: currentSummary.totalCalls, isPercent: false },
    { label: 'Answered Calls', prev: prevSummary.answeredCalls, curr: currentSummary.answeredCalls, isPercent: false },
    { label: 'Follow-up Calls', prev: prevSummary.followUpCalls, curr: currentSummary.followUpCalls, isPercent: false },
    { label: 'Answer Rate', prev: prevSummary.answerRate, curr: currentSummary.answerRate, isPercent: true },
    { label: 'PTE Admissions', prev: prevSummary.pteAdmissions, curr: currentSummary.pteAdmissions, isPercent: false },
    { label: 'IELTS Admissions', prev: prevSummary.ieltsAdmissions, curr: currentSummary.ieltsAdmissions, isPercent: false },
    { label: 'Total Admissions', prev: prevSummary.totalAdmissions, curr: currentSummary.totalAdmissions, isPercent: false },
    { label: 'Walk-ins', prev: prevSummary.walkIns, curr: currentSummary.walkIns, isPercent: false },
  ]

  return (
    <div className="space-y-6">
      {/* A. Overall Performance Analysis */}
      <div className="bg-slate-900/70 border border-white/20 rounded-2xl p-5 space-y-4">
        <h3 className="text-base font-bold text-white flex items-center gap-2" style={{ WebkitTextFillColor: '#ffffff' }}>
          <FileText className="w-5 h-5 text-sky-400" />
          A. Overall Performance Analysis — {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <MetricBox label="Total Monthly Calls" value={currentSummary.totalCalls} />
          <MetricBox label="Overall Answer Rate" value={`${currentSummary.answerRate}%`} accent="text-emerald-300" />
          <MetricBox label="Follow-up Activity" value={currentSummary.followUpCalls} accent="text-sky-300" />
          <MetricBox label="Total Admissions" value={currentSummary.totalAdmissions} accent="text-red-300" />
          <MetricBox label="Total Walk-ins" value={currentSummary.walkIns} accent="text-purple-300" />
        </div>
      </div>

      {/* Previous Month Comparison */}
      <div className="bg-slate-900/70 border border-white/20 rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-white/15">
          <h3 className="text-base font-bold text-white" style={{ WebkitTextFillColor: '#ffffff' }}>
            Month-over-Month Comparison ({MONTH_NAMES[prevMeta.month - 1]} {prevMeta.year} vs{' '}
            {MONTH_NAMES[selectedMonth - 1]} {selectedYear})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase border-b border-white/15">
                <th className="p-3">Metric</th>
                <th className="p-3 text-center">
                  {MONTH_NAMES[prevMeta.month - 1]} {prevMeta.year}
                </th>
                <th className="p-3 text-center">
                  {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
                </th>
                <th className="p-3 text-center">Difference</th>
                <th className="p-3 text-center">% Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {comparisonRows.map((row) => {
                const diff = Number((row.curr - row.prev).toFixed(1))
                let pctDisplay = 'N/A (0 base)'
                if (row.prev > 0) {
                  const pct = (((row.curr - row.prev) / row.prev) * 100).toFixed(1)
                  pctDisplay = `${Number(pct) > 0 ? '+' : ''}${pct}%`
                } else if (row.curr === 0) {
                  pctDisplay = '0.0%'
                }

                return (
                  <tr key={row.label} className="hover:bg-white/10">
                    <td className="p-3 font-semibold text-white">{row.label}</td>
                    <td className="p-3 text-center text-slate-300">
                      {row.prev}
                      {row.isPercent ? '%' : ''}
                    </td>
                    <td className="p-3 text-center font-bold text-white">
                      {row.curr}
                      {row.isPercent ? '%' : ''}
                    </td>
                    <td className="p-3 text-center font-bold">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          diff > 0 ? 'text-emerald-300' : diff < 0 ? 'text-red-300' : 'text-slate-400'
                        }`}
                      >
                        {diff > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : diff < 0 ? <TrendingDown className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                        {diff > 0 ? '+' : ''}
                        {diff}
                        {row.isPercent ? ' pts' : ''}
                      </span>
                    </td>
                    <td className="p-3 text-center text-xs font-semibold text-slate-200">{pctDisplay}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* B. Time-Based Analysis */}
      <div className="bg-slate-900/70 border border-white/20 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white flex items-center gap-2" style={{ WebkitTextFillColor: '#ffffff' }}>
            <Clock className="w-5 h-5 text-amber-300" /> B. Time-Based Period Analysis
          </h3>
          {periodAnalysis.strongest && periodAnalysis.weakest && (
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                Strongest Period: <strong>{periodAnalysis.strongest.label}</strong> ({periodAnalysis.strongest.totalCalls} calls)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30">
                Lowest Volume Period: <strong>{periodAnalysis.weakest.label}</strong> ({periodAnalysis.weakest.totalCalls} calls)
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {periodAnalysis.list.map((p) => (
            <div key={p.key} className="bg-slate-800/60 border border-white/10 rounded-xl p-4 space-y-2">
              <div className="font-bold text-white">{p.label}</div>
              <div className="text-xs text-slate-400">{p.time}</div>
              <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                <div>Total Calls: <strong className="text-sky-300">{p.totalCalls}</strong></div>
                <div>Answered: <strong className="text-emerald-300">{p.answeredCalls}</strong></div>
                <div>Answer Rate: <strong className="text-white">{p.answerRate}%</strong></div>
                <div>Follow-ups: <strong className="text-indigo-300">{p.followUpCalls}</strong></div>
                <div>Admissions: <strong className="text-red-300">{p.totalAdmissions}</strong></div>
                <div>Walk-ins: <strong className="text-purple-300">{p.walkIns}</strong></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* C, D, E Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* C. CSO Performance */}
        <div className="bg-slate-900/70 border border-white/20 rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2" style={{ WebkitTextFillColor: '#ffffff' }}>
            <Users className="w-4 h-4 text-sky-400" /> C. CSO Performance Insights
          </h3>
          {csoInsights.all.length === 0 ? (
            <p className="text-xs text-slate-400">No CSO records available for this month.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <div className="font-bold text-emerald-300 mb-1">Top-Performing CSOs (by Call Volume):</div>
                <ul className="space-y-1 text-slate-200">
                  {csoInsights.topPerformers.map((c) => (
                    <li key={c.name}>
                      • <strong>{c.name}</strong>: {c.totalCalls} calls ({c.rate}% answer rate, {c.followUp} follow-ups)
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-bold text-amber-300 mb-1">CSOs Requiring Improvement (&lt;50% Answer Rate):</div>
                {csoInsights.needsImprovement.length === 0 ? (
                  <p className="text-slate-400">All active CSOs are at or above 50% answer rate.</p>
                ) : (
                  <ul className="space-y-1 text-slate-200">
                    {csoInsights.needsImprovement.map((c) => (
                      <li key={c.name}>
                        • <strong>{c.name}</strong>: {c.rate}% answer rate ({c.answered}/{c.totalCalls})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>

        {/* D. Admission Analysis */}
        <div className="bg-slate-900/70 border border-white/20 rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2" style={{ WebkitTextFillColor: '#ffffff' }}>
            <Award className="w-4 h-4 text-red-400" /> D. Admission Analysis
          </h3>
          <div className="text-xs space-y-1.5 text-slate-200">
            <p>
              PTE Admissions: <strong className="text-sky-300">{currentSummary.pteAdmissions}</strong> | IELTS Admissions:{' '}
              <strong className="text-red-300">{currentSummary.ieltsAdmissions}</strong>
            </p>
            <p>
              Total Monthly Admissions: <strong className="text-white">{currentSummary.totalAdmissions}</strong>
            </p>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-2 pt-2 border-t border-white/10">
            {recordedAdmissionNotes.length === 0 ? (
              <p className="text-xs text-slate-400">No admission descriptions recorded this month.</p>
            ) : (
              recordedAdmissionNotes.map((n, i) => (
                <div key={i} className="bg-slate-800/60 p-2.5 rounded-lg text-xs text-slate-200">
                  <div className="font-bold text-sky-300">{n.date} ({n.period})</div>
                  {n.pte && <div className="mt-0.5"><strong>PTE:</strong> {n.pte}</div>}
                  {n.ielts && <div className="mt-0.5"><strong>IELTS:</strong> {n.ielts}</div>}
                </div>
              ))
            )}
          </div>
        </div>

        {/* E. Walk-in Analysis */}
        <div className="bg-slate-900/70 border border-white/20 rounded-2xl p-5 space-y-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2" style={{ WebkitTextFillColor: '#ffffff' }}>
            <Users className="w-4 h-4 text-purple-400" /> E. Walk-in Analysis
          </h3>
          <div className="text-xs text-slate-200">
            Total Recorded Walk-ins: <strong className="text-purple-300">{currentSummary.walkIns}</strong>
          </div>
          <div className="max-h-44 overflow-y-auto space-y-2 pt-2 border-t border-white/10">
            {recordedWalkInNotes.length === 0 ? (
              <p className="text-xs text-slate-400">No walk-in observations recorded this month.</p>
            ) : (
              recordedWalkInNotes.map((w, i) => (
                <div key={i} className="bg-slate-800/60 p-2.5 rounded-lg text-xs text-slate-200">
                  <div className="font-bold text-purple-300">
                    {w.date} ({w.period}) — {w.count} walk-in(s)
                  </div>
                  <div className="mt-0.5 whitespace-pre-wrap">{w.text}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* F. Management Observations (Editable & Persistent in Supabase) */}
      <form
        onSubmit={handleSaveObservations}
        className="bg-slate-900/70 border border-white/20 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/15 pb-4">
          <div>
            <h3 className="text-lg font-bold text-white" style={{ WebkitTextFillColor: '#ffffff' }}>
              F. Management Observations &amp; Strategic Action Plan
            </h3>
            <p className="text-xs text-slate-300">
              Record qualitative management findings for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}. Stored persistently in Supabase.
            </p>
          </div>
          <button
            type="submit"
            disabled={isSavingObs}
            className="px-6 py-2.5 rounded-xl bg-[#174A85] hover:bg-blue-700 text-white font-bold text-sm flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" /> {isSavingObs ? 'Saving...' : 'Save Monthly Observations'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ObsField
            label="Major Achievements"
            value={obsForm.major_achievements}
            onChange={(v) => setObsForm((p) => ({ ...p, major_achievements: v }))}
          />
          <ObsField
            label="Operational Challenges"
            value={obsForm.operational_challenges}
            onChange={(v) => setObsForm((p) => ({ ...p, operational_challenges: v }))}
          />
          <ObsField
            label="CSO Performance Observations"
            value={obsForm.cso_observations}
            onChange={(v) => setObsForm((p) => ({ ...p, cso_observations: v }))}
          />
          <ObsField
            label="Admission-Related Observations"
            value={obsForm.admission_observations}
            onChange={(v) => setObsForm((p) => ({ ...p, admission_observations: v }))}
          />
          <ObsField
            label="Walk-in Conversion Opportunities"
            value={obsForm.walk_in_observations}
            onChange={(v) => setObsForm((p) => ({ ...p, walk_in_observations: v }))}
          />
          <ObsField
            label="Areas Requiring Improvement"
            value={obsForm.improvement_areas}
            onChange={(v) => setObsForm((p) => ({ ...p, improvement_areas: v }))}
          />
        </div>

        <ObsField
          label="Recommendations for Next Month"
          value={obsForm.next_month_recommendations}
          onChange={(v) => setObsForm((p) => ({ ...p, next_month_recommendations: v }))}
          rows={4}
        />
      </form>
    </div>
  )
}

function MetricBox({
  label,
  value,
  accent = 'text-white',
}: {
  label: string
  value: string | number
  accent?: string
}) {
  return (
    <div className="bg-slate-800/60 border border-white/10 rounded-xl p-3">
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className={`text-xl font-extrabold mt-0.5 ${accent}`}>{value}</div>
    </div>
  )
}

function ObsField({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string
  value: string
  onChange: (val: string) => void
  rows?: number
}) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-200 mb-1.5">{label}</label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${label.toLowerCase()}...`}
        className="w-full px-3 py-2 rounded-xl text-sm"
      />
    </div>
  )
}
