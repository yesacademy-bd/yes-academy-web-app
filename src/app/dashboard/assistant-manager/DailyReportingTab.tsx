'use client'

import { useState, useMemo, useEffect } from 'react'
import {
  Calendar,
  CheckCircle,
  Clock,
  AlertCircle,
  Save,
  Send,
  Users,
  Search,
  Lock,
  ShieldCheck,
  FileText,
  UserPlus,
} from 'lucide-react'
import {
  CsoEntryRecord,
  CsoMaster,
  DailyReportRecord,
  PERIOD_CONFIG,
  ReportingPeriod,
  computeAnswerRate,
  getMonthCalendarDays,
  summarizeReports,
} from './types'
import { saveDailyPeriodReport } from './actions'

interface Props {
  selectedMonth: number
  selectedYear: number
  selectedBranch: string
  userRole: string
  csos: CsoMaster[]
  monthReports: DailyReportRecord[]
  onReportSaved: (report: DailyReportRecord) => void
  onOpenManageCsos: () => void
  onToast: (type: 'success' | 'error', msg: string) => void
}

function emptyCsoRow(index: number): CsoEntryRecord {
  return {
    cso_id: '',
    sort_order: index,
    total_calls: 0,
    answered_calls: 0,
    follow_up_calls: 0,
  }
}

export default function DailyReportingTab({
  selectedMonth,
  selectedYear,
  selectedBranch,
  userRole,
  csos,
  monthReports,
  onReportSaved,
  onOpenManageCsos,
  onToast,
}: Props) {
  const calendarDays = useMemo(
    () => getMonthCalendarDays(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  )

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date().toISOString().split('T')[0]
    const match = calendarDays.find((d) => d.dateStr === today)
    return match ? match.dateStr : calendarDays[0]?.dateStr || ''
  })

  useEffect(() => {
    if (!calendarDays.some((d) => d.dateStr === selectedDate)) {
      const today = new Date().toISOString().split('T')[0]
      const match = calendarDays.find((d) => d.dateStr === today)
      setSelectedDate(match ? match.dateStr : calendarDays[0]?.dateStr || '')
    }
  }, [calendarDays, selectedDate])

  const [activePeriod, setActivePeriod] = useState<ReportingPeriod>('morning')

  // Reports for the selected date
  const dateReportsMap = useMemo(() => {
    const map: Partial<Record<ReportingPeriod, DailyReportRecord>> = {}
    for (const r of monthReports) {
      if (r.report_date === selectedDate) {
        map[r.reporting_period] = r
      }
    }
    return map
  }, [monthReports, selectedDate])

  const currentSavedReport = dateReportsMap[activePeriod]

  // Form state for the currently active date + period
  const [csoCount, setCsoCount] = useState<number>(1)
  const [csoEntries, setCsoEntries] = useState<CsoEntryRecord[]>([emptyCsoRow(0)])
  const [csoSearchTerms, setCsoSearchTerms] = useState<Record<number, string>>({})

  const [pteCount, setPteCount] = useState<number>(0)
  const [pteDesc, setPteDesc] = useState<string>('')
  const [ieltsCount, setIeltsCount] = useState<number>(0)
  const [ieltsDesc, setIeltsDesc] = useState<string>('')
  const [walkInCount, setWalkInCount] = useState<number>(0)
  const [walkInDesc, setWalkInDesc] = useState<string>('')
  const [operationalNotes, setOperationalNotes] = useState<string>('')
  const [isSaving, setIsSaving] = useState<boolean>(false)

  // Sync form state whenever selectedDate, activePeriod, or saved report changes
  useEffect(() => {
    const rec = dateReportsMap[activePeriod]
    if (rec) {
      const entries =
        rec.cso_entries && rec.cso_entries.length > 0
          ? rec.cso_entries.map((e, idx) => ({
              cso_id: e.cso_id,
              sort_order: idx,
              total_calls: Number(e.total_calls || 0),
              answered_calls: Number(e.answered_calls || 0),
              follow_up_calls: Number(e.follow_up_calls || 0),
            }))
          : [emptyCsoRow(0)]
      setCsoCount(entries.length)
      setCsoEntries(entries)
      setPteCount(Number(rec.pte_admission_count || 0))
      setPteDesc(rec.pte_admission_description || '')
      setIeltsCount(Number(rec.ielts_admission_count || 0))
      setIeltsDesc(rec.ielts_admission_description || '')
      setWalkInCount(Number(rec.walk_in_count || 0))
      setWalkInDesc(rec.walk_in_description || '')
      setOperationalNotes(rec.operational_notes || '')
    } else {
      setCsoCount(1)
      setCsoEntries([emptyCsoRow(0)])
      setPteCount(0)
      setPteDesc('')
      setIeltsCount(0)
      setIeltsDesc('')
      setWalkInCount(0)
      setWalkInDesc('')
      setOperationalNotes('')
    }
    setCsoSearchTerms({})
  }, [selectedDate, activePeriod, dateReportsMap])

  const isSubmitted = currentSavedReport?.status === 'submitted'
  const isManagement = ['HR', 'BDM'].includes(userRole)
  const isLocked = isSubmitted && !isManagement

  // Handle dynamic CSO count change with data preservation & confirmation
  const handleCsoCountChange = (newCount: number) => {
    if (newCount < 1 || newCount > 20) return
    if (newCount === csoCount) return

    if (newCount > csoEntries.length) {
      const next = [...csoEntries]
      for (let i = csoEntries.length; i < newCount; i++) {
        next.push(emptyCsoRow(i))
      }
      setCsoEntries(next)
      setCsoCount(newCount)
    } else {
      // Check if entries above newCount contain any user data
      const removedSlice = csoEntries.slice(newCount)
      const hasData = removedSlice.some(
        (e) => e.cso_id !== '' || e.total_calls > 0 || e.answered_calls > 0 || e.follow_up_calls > 0
      )
      if (hasData) {
        const confirmed = window.confirm(
          `Reducing CSO count to ${newCount} will remove ${removedSlice.length} existing CSO entry row(s) that contain data. Are you sure you want to proceed?`
        )
        if (!confirmed) return
      }
      setCsoEntries(csoEntries.slice(0, newCount))
      setCsoCount(newCount)
    }
  }

  const updateCsoField = (idx: number, field: keyof CsoEntryRecord, rawVal: string | number) => {
    setCsoEntries((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item
        if (field === 'cso_id') {
          return { ...item, cso_id: String(rawVal) }
        }
        const num = Math.max(0, parseInt(String(rawVal || '0'), 10) || 0)
        return { ...item, [field]: num }
      })
    )
  }

  // Live Period Summary
  const periodSummary = useMemo(() => {
    const validCsos = csoEntries.filter((e) => e.cso_id !== '')
    const totalCalls = csoEntries.reduce((s, e) => s + Number(e.total_calls || 0), 0)
    const answeredCalls = csoEntries.reduce((s, e) => s + Number(e.answered_calls || 0), 0)
    const unansweredCalls = Math.max(0, totalCalls - answeredCalls)
    const followUpCalls = csoEntries.reduce((s, e) => s + Number(e.follow_up_calls || 0), 0)
    const answerRate = computeAnswerRate(answeredCalls, totalCalls)
    const totalAdmissions = Number(pteCount || 0) + Number(ieltsCount || 0)

    return {
      reportingCsos: validCsos.length,
      totalCalls,
      answeredCalls,
      unansweredCalls,
      followUpCalls,
      answerRate,
      pteAdmissions: Number(pteCount || 0),
      ieltsAdmissions: Number(ieltsCount || 0),
      totalAdmissions,
      walkIns: Number(walkInCount || 0),
    }
  }, [csoEntries, pteCount, ieltsCount, walkInCount])

  // Daily Consolidated Summary across all 3 periods for selectedDate
  const dailyConsolidated = useMemo(() => {
    const list = Object.values(dateReportsMap).filter(Boolean) as DailyReportRecord[]
    return summarizeReports(list)
  }, [dateReportsMap])

  // Validation helper before save/submit
  const validateForm = (targetStatus: 'draft' | 'submitted'): string | null => {
    if (pteCount < 0 || ieltsCount < 0 || walkInCount < 0) {
      return 'Admission and walk-in counts cannot be negative.'
    }
    const seen = new Set<string>()
    const filledRows = csoEntries.filter((e) => e.cso_id !== '')
    for (let i = 0; i < csoEntries.length; i++) {
      const row = csoEntries[i]
      if (row.total_calls < 0 || row.answered_calls < 0 || row.follow_up_calls < 0) {
        return `CSO Report ${String(i + 1).padStart(2, '0')}: Numbers cannot be negative.`
      }
      if (row.answered_calls > row.total_calls) {
        return `CSO Report ${String(i + 1).padStart(2, '0')}: Calls Answered (${row.answered_calls}) cannot exceed Total Calls Made (${row.total_calls}).`
      }
      if (row.cso_id) {
        if (seen.has(row.cso_id)) {
          return 'Duplicate CSO selected in the same reporting period. Each CSO can only be reported once per period.'
        }
        seen.add(row.cso_id)
      }
    }
    if (targetStatus === 'submitted' && filledRows.length === 0) {
      return 'Please select at least one CSO before submitting the report.'
    }
    return null
  }

  const handleSave = async (targetStatus: 'draft' | 'submitted') => {
    const err = validateForm(targetStatus)
    if (err) {
      onToast('error', err)
      return
    }
    if (
      targetStatus === 'submitted' &&
      !isManagement &&
      !window.confirm(
        'Submit this reporting period? Once submitted, only HR or BDM management can edit it.'
      )
    ) {
      return
    }

    setIsSaving(true)
    const res = await saveDailyPeriodReport({
      reportDate: selectedDate,
      reportingMonth: selectedMonth,
      reportingYear: selectedYear,
      reportingPeriod: activePeriod,
      branchName: selectedBranch,
      pteAdmissionCount: pteCount,
      pteAdmissionDescription: pteDesc,
      ieltsAdmissionCount: ieltsCount,
      ieltsAdmissionDescription: ieltsDesc,
      walkInCount: walkInCount,
      walkInDescription: walkInDesc,
      operationalNotes,
      status: targetStatus,
      csoEntries,
    })
    setIsSaving(false)

    if (res.success && res.report) {
      onReportSaved(res.report)
      onToast('success', res.message || 'Saved successfully!')
    } else {
      onToast('error', res.message || 'Failed to save report.')
    }
  }

  // Compute day status for calendar
  const getDayStatus = (dateStr: string) => {
    const reps = monthReports.filter((r) => r.report_date === dateStr)
    if (reps.length === 0) return 'Not Started'
    const submittedCount = reps.filter((r) => r.status === 'submitted').length
    if (submittedCount === 3) return 'Completed'
    return 'Partially Submitted'
  }

  const selectedDayInfo = calendarDays.find((d) => d.dateStr === selectedDate)
  const activePeriodMeta = PERIOD_CONFIG[activePeriod]

  return (
    <div className="space-y-6">
      {/* 1. Monthly Calendar Date Selector */}
      <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sky-300" />
            Select Reporting Date ({calendarDays.length} Days)
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Not Started
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-200">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Partially Submitted
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-200">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Completed (3/3)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 max-h-60 overflow-y-auto pr-1">
          {calendarDays.map((dayObj) => {
            const status = getDayStatus(dayObj.dateStr)
            const isSelected = dayObj.dateStr === selectedDate
            const statusDot =
              status === 'Completed'
                ? 'bg-emerald-400'
                : status === 'Partially Submitted'
                ? 'bg-amber-400'
                : 'bg-slate-500'

            return (
              <button
                key={dayObj.dateStr}
                type="button"
                onClick={() => setSelectedDate(dayObj.dateStr)}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#174A85] border-sky-300 shadow-lg ring-2 ring-sky-300/60'
                    : 'bg-slate-900/40 border-white/15 hover:bg-white/15'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-sm font-bold text-white">{dayObj.day}</span>
                  <span className={`w-2 h-2 rounded-full ${statusDot}`} title={status} />
                </div>
                <span className="text-[11px] text-slate-300 truncate mt-0.5">{dayObj.weekday}</span>
                <span className="text-[10px] text-slate-400 truncate">{status}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 2. Three Reporting Period Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(['morning', 'afternoon', 'evening'] as ReportingPeriod[]).map((pKey) => {
          const meta = PERIOD_CONFIG[pKey]
          const rec = dateReportsMap[pKey]
          const isCurrent = activePeriod === pKey
          const pStatus = rec ? (rec.status === 'submitted' ? 'Submitted' : 'Draft') : 'Not Started'

          return (
            <button
              key={pKey}
              type="button"
              onClick={() => setActivePeriod(pKey)}
              className={`p-4 rounded-2xl border text-left transition-all ${meta.cardAccent} ${
                isCurrent ? 'ring-2 ring-white shadow-xl scale-[1.01]' : 'opacity-80 hover:opacity-100'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.badgeBg}`}>
                  {meta.code}
                </span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    pStatus === 'Submitted'
                      ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                      : pStatus === 'Draft'
                      ? 'bg-amber-500/30 text-amber-200 border border-amber-400/40'
                      : 'bg-slate-800/70 text-slate-300 border border-white/10'
                  }`}
                >
                  {pStatus}
                </span>
              </div>
              <div className="text-lg font-extrabold text-white">{meta.label}</div>
              <div className="text-xs text-slate-200 flex items-center gap-1.5 mt-0.5">
                <Clock className="w-3.5 h-3.5" /> {meta.timeRange}
              </div>
              {rec && (
                <div className="mt-2 pt-2 border-t border-white/15 text-[11px] text-slate-200 flex items-center justify-between">
                  <span>{rec.cso_entries?.length || 0} CSO(s)</span>
                  <span>
                    Adm: {Number(rec.pte_admission_count || 0) + Number(rec.ielts_admission_count || 0)} | Walk-ins:{' '}
                    {rec.walk_in_count || 0}
                  </span>
                </div>
              )}
            </button>
          )
        })}
      </div>

      {/* 3. Active Period Reporting Form */}
      <div className="bg-slate-900/60 backdrop-blur-md border border-white/20 rounded-2xl overflow-hidden shadow-xl">
        {/* Period Form Header */}
        <div className={`px-5 py-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${activePeriodMeta.headerBg}`}>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${activePeriodMeta.badgeBg}`}>
                {activePeriodMeta.code}: {activePeriodMeta.label}
              </span>
              <span className="text-xs text-slate-300 font-medium">{activePeriodMeta.timeRange}</span>
            </div>
            <h3 className="text-xl font-bold text-white mt-1" style={{ WebkitTextFillColor: '#ffffff' }}>
              {selectedDayInfo?.displayLabel || selectedDate}
            </h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isLocked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
                <Lock className="w-3.5 h-3.5" /> Submitted (Locked – HR/BDM Correction Only)
              </span>
            ) : isSubmitted && isManagement ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5" /> Management Correction Mode ({userRole})
              </span>
            ) : null}

            <button
              type="button"
              onClick={onOpenManageCsos}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" /> Manage CSOs
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-8">
          {/* SECTION A: Dynamic CSO Selection & Reporting */}
          <div className="space-y-4">
            <div className="bg-slate-800/70 border border-sky-400/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <label className="block text-sm font-extrabold text-sky-300 tracking-wide uppercase">
                  HOW MANY CSOs ARE SUBMITTING REPORTS?
                </label>
                <p className="text-xs text-slate-300 mt-0.5">
                  Select from 1 to 20. Forms update dynamically while preserving entered data.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  disabled={isLocked}
                  value={csoCount}
                  onChange={(e) => handleCsoCountChange(Number(e.target.value))}
                  className="px-4 py-2.5 rounded-xl text-base font-bold bg-slate-900 border border-sky-400/50 text-white w-28"
                >
                  {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'CSO' : 'CSOs'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Dynamic CSO Forms */}
            <div className="grid grid-cols-1 gap-4">
              {csoEntries.map((entry, idx) => {
                const unanswered = Math.max(0, Number(entry.total_calls || 0) - Number(entry.answered_calls || 0))
                const rate = computeAnswerRate(entry.answered_calls, entry.total_calls)
                const searchTerm = (csoSearchTerms[idx] || '').toLowerCase()

                // Active CSOs + currently selected CSO (even if inactive for historical integrity)
                const availableCsos = csos.filter((c) => {
                  const isCurrentlySelected = c.id === entry.cso_id
                  if (!c.is_active && !isCurrentlySelected) return false
                  if (!searchTerm) return true
                  return (
                    c.name.toLowerCase().includes(searchTerm) ||
                    (c.employee_code || '').toLowerCase().includes(searchTerm)
                  )
                })

                const hasInvalidAnswered = entry.answered_calls > entry.total_calls
                const isDuplicate =
                  entry.cso_id !== '' &&
                  csoEntries.some((other, oIdx) => oIdx !== idx && other.cso_id === entry.cso_id)

                return (
                  <div
                    key={idx}
                    className={`border rounded-xl p-4 space-y-4 transition-colors ${
                      hasInvalidAnswered || isDuplicate
                        ? 'border-red-500/70 bg-red-950/30'
                        : 'border-white/15 bg-slate-800/40'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#174A85] text-white text-xs font-extrabold">
                          CSO Report {String(idx + 1).padStart(2, '0')}
                        </span>
                        {isDuplicate && (
                          <span className="text-xs font-bold text-red-300 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> Duplicate CSO in same period
                          </span>
                        )}
                        {hasInvalidAnswered && (
                          <span className="text-xs font-bold text-red-300 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> Answered calls exceed Total calls
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-slate-300">
                          Unanswered: <strong className="text-amber-300">{unanswered}</strong>
                        </span>
                        <span className="text-slate-300">
                          Answer Rate:{' '}
                          <strong
                            className={
                              rate >= 70 ? 'text-emerald-300' : rate >= 40 ? 'text-amber-300' : 'text-red-300'
                            }
                          >
                            {rate}%
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      {/* Searchable CSO Dropdown */}
                      <div className="md:col-span-5 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-300">
                          CSO Name <span className="text-red-400">*</span>
                        </label>
                        <div className="space-y-1.5">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              disabled={isLocked}
                              placeholder="Filter CSO by name..."
                              value={csoSearchTerms[idx] || ''}
                              onChange={(e) =>
                                setCsoSearchTerms((prev) => ({ ...prev, [idx]: e.target.value }))
                              }
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-slate-900/70 border border-white/15 text-white"
                            />
                          </div>
                          <select
                            disabled={isLocked}
                            value={entry.cso_id}
                            onChange={(e) => updateCsoField(idx, 'cso_id', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm bg-slate-900 border border-white/25 text-white font-medium"
                          >
                            <option value="">-- Select CSO --</option>
                            {availableCsos.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                                {c.employee_code ? ` (${c.employee_code})` : ''}
                                {!c.is_active ? ' [Inactive - Historical]' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Total Calls Made
                        </label>
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          value={entry.total_calls}
                          onChange={(e) => updateCsoField(idx, 'total_calls', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm font-bold text-white"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Calls Answered
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={entry.total_calls}
                          disabled={isLocked}
                          value={entry.answered_calls}
                          onChange={(e) => updateCsoField(idx, 'answered_calls', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm font-bold text-white"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-xs font-semibold text-slate-300 mb-1">
                          Follow-up Calls Made
                        </label>
                        <input
                          type="number"
                          min={0}
                          disabled={isLocked}
                          value={entry.follow_up_calls}
                          onChange={(e) => updateCsoField(idx, 'follow_up_calls', e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm font-bold text-white"
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* SECTION B: PTE & IELTS Admissions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* PTE Admission Section */}
            <div className="bg-slate-800/50 border border-white/15 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-sky-400" /> PTE Admission Section
                </h4>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-300">PTE Count:</label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLocked}
                    value={pteCount}
                    onChange={(e) => setPteCount(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                    className="w-20 px-3 py-1.5 rounded-lg text-sm font-bold text-center"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  PTE Admission Description (Student name/ref, course, admission source, observations)
                </label>
                <textarea
                  rows={4}
                  disabled={isLocked}
                  value={pteDesc}
                  onChange={(e) => setPteDesc(e.target.value)}
                  placeholder="Enter student name/reference, course enrolled, admission source, relevant details & observations..."
                  className="w-full px-3 py-2.5 rounded-xl text-sm"
                />
              </div>
            </div>

            {/* IELTS Admission Section */}
            <div className="bg-slate-800/50 border border-white/15 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-red-400" /> IELTS Admission Section
                </h4>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-300">IELTS Count:</label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLocked}
                    value={ieltsCount}
                    onChange={(e) => setIeltsCount(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                    className="w-20 px-3 py-1.5 rounded-lg text-sm font-bold text-center"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  IELTS Admission Description (Admission details & observations)
                </label>
                <textarea
                  rows={4}
                  disabled={isLocked}
                  value={ieltsDesc}
                  onChange={(e) => setIeltsDesc(e.target.value)}
                  placeholder="Enter IELTS student names, batch details, admission source, and observations..."
                  className="w-full px-3 py-2.5 rounded-xl text-sm"
                />
              </div>
            </div>
          </div>

          {/* SECTION C: Walk-in Reporting & Daily Operational Observations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-800/50 border border-white/15 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400" /> Walk-in Reporting Section
                </h4>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-slate-300">Total Walk-in Count:</label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLocked}
                    value={walkInCount}
                    onChange={(e) => setWalkInCount(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
                    className="w-20 px-3 py-1.5 rounded-lg text-sm font-bold text-center"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Walk-in Description (Enquiries, courses of interest, conversion status, non-conversion reasons, follow-ups)
                </label>
                <textarea
                  rows={5}
                  disabled={isLocked}
                  value={walkInDesc}
                  onChange={(e) => setWalkInDesc(e.target.value)}
                  placeholder="Record student enquiries, courses of interest, requirements, conversion status, non-conversion reasons, and follow-up needs..."
                  className="w-full px-3 py-2.5 rounded-xl text-sm"
                />
              </div>
            </div>

            <div className="bg-slate-800/50 border border-white/15 rounded-2xl p-5 space-y-3">
              <h4 className="text-base font-bold text-white uppercase tracking-wide">
                DAILY OPERATIONAL OBSERVATIONS
              </h4>
              <p className="text-xs text-slate-300">
                Staff observations, operational challenges, student feedback, marketing activities, admission issues, or important incidents.
              </p>
              <textarea
                rows={5}
                disabled={isLocked}
                value={operationalNotes}
                onChange={(e) => setOperationalNotes(e.target.value)}
                placeholder="Enter daily operational observations for management..."
                className="w-full px-3 py-2.5 rounded-xl text-sm"
              />
            </div>
          </div>

          {/* SECTION D: Automatic Period Summary */}
          <div className="bg-slate-950/60 border border-sky-400/30 rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-extrabold text-sky-300 uppercase tracking-wider">
              Automatic Period Summary ({activePeriodMeta.label})
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <SummaryStat label="CSOs Reporting" value={periodSummary.reportingCsos} />
              <SummaryStat label="Total Calls Made" value={periodSummary.totalCalls} />
              <SummaryStat label="Answered Calls" value={periodSummary.answeredCalls} color="text-emerald-300" />
              <SummaryStat label="Unanswered Calls" value={periodSummary.unansweredCalls} color="text-amber-300" />
              <SummaryStat label="Follow-up Calls" value={periodSummary.followUpCalls} color="text-sky-300" />
              <SummaryStat label="Overall Answer Rate" value={`${periodSummary.answerRate}%`} color="text-emerald-300" />
              <SummaryStat label="PTE Admissions" value={periodSummary.pteAdmissions} />
              <SummaryStat label="IELTS Admissions" value={periodSummary.ieltsAdmissions} />
              <SummaryStat label="Total Admissions" value={periodSummary.totalAdmissions} color="text-red-300" />
              <SummaryStat label="Walk-ins" value={periodSummary.walkIns} color="text-purple-300" />
            </div>
          </div>

          {/* Action Buttons */}
          {!isLocked && (
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2 border-t border-white/10">
              {!isSubmitted && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSave('draft')}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> {isSaving ? 'Saving...' : 'Save Draft'}
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave('submitted')}
                className="w-full sm:w-auto px-8 py-2.5 rounded-xl bg-[#E10600] hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />{' '}
                {isSaving
                  ? 'Submitting...'
                  : isSubmitted && isManagement
                  ? 'Save Management Correction'
                  : 'Submit Report'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4. Consolidated Daily Summary (All 3 Periods) */}
      <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-sm font-extrabold text-white uppercase tracking-wider flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            Consolidated Daily Totals — {selectedDayInfo?.displayLabel || selectedDate} (Saved Periods)
          </h4>
          <span className="text-xs text-slate-300">
            Aggregated across Morning, Afternoon &amp; Evening without duplicate counting
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <SummaryStat label="CSO Entries" value={dailyConsolidated.csoEntriesCount} />
          <SummaryStat label="Daily Total Calls" value={dailyConsolidated.totalCalls} />
          <SummaryStat label="Daily Answered" value={dailyConsolidated.answeredCalls} color="text-emerald-300" />
          <SummaryStat label="Daily Unanswered" value={dailyConsolidated.unansweredCalls} color="text-amber-300" />
          <SummaryStat label="Daily Follow-ups" value={dailyConsolidated.followUpCalls} color="text-sky-300" />
          <SummaryStat label="Daily Answer Rate" value={`${dailyConsolidated.answerRate}%`} color="text-emerald-300" />
          <SummaryStat label="PTE Admissions" value={dailyConsolidated.pteAdmissions} />
          <SummaryStat label="IELTS Admissions" value={dailyConsolidated.ieltsAdmissions} />
          <SummaryStat label="Total Admissions" value={dailyConsolidated.totalAdmissions} color="text-red-300" />
          <SummaryStat label="Daily Walk-ins" value={dailyConsolidated.walkIns} color="text-purple-300" />
        </div>
      </div>
    </div>
  )
}

function SummaryStat({
  label,
  value,
  color = 'text-white',
}: {
  label: string
  value: string | number
  color?: string
}) {
  return (
    <div className="bg-slate-900/60 border border-white/10 rounded-xl p-3">
      <div className="text-[11px] text-slate-400 font-medium">{label}</div>
      <div className={`text-xl font-extrabold mt-0.5 ${color}`}>{value}</div>
    </div>
  )
}
