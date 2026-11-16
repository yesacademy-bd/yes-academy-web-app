'use client'

import { useState, useTransition } from 'react'
import {
  ClipboardList,
  BarChart3,
  Users,
  FileSpreadsheet,
  Building2,
  UserCheck,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import {
  BRANCH_OPTIONS,
  CsoMaster,
  DailyReportRecord,
  MONTH_NAMES,
  MonthlyObservationRecord,
} from './types'
import { fetchMonthReportingData } from './actions'
import DailyReportingTab from './DailyReportingTab'
import MonthlyOverviewTab from './MonthlyOverviewTab'
import CsoAnalysisTab from './CsoAnalysisTab'
import ManagementAnalysisTab from './ManagementAnalysisTab'
import ManageCsosModal from './ManageCsosModal'

interface Props {
  initialMonth: number
  initialYear: number
  initialBranch: string
  managerName: string
  userRole: string
  initialCsos: CsoMaster[]
  initialReports: DailyReportRecord[]
  initialPreviousReports: DailyReportRecord[]
  initialObservations: MonthlyObservationRecord | null
}

type MainSection = 'daily' | 'monthly' | 'cso' | 'management'

export default function AssistantManagerClient({
  initialMonth,
  initialYear,
  initialBranch,
  managerName,
  userRole,
  initialCsos,
  initialReports,
  initialPreviousReports,
  initialObservations,
}: Props) {
  const [activeSection, setActiveSection] = useState<MainSection>('daily')
  const [selectedMonth, setSelectedMonth] = useState<number>(initialMonth)
  const [selectedYear, setSelectedYear] = useState<number>(initialYear)
  const [selectedBranch, setSelectedBranch] = useState<string>(initialBranch)

  const [csos, setCsos] = useState<CsoMaster[]>(initialCsos)
  const [monthReports, setMonthReports] = useState<DailyReportRecord[]>(initialReports)
  const [previousMonthReports, setPreviousMonthReports] =
    useState<DailyReportRecord[]>(initialPreviousReports)
  const [observations, setObservations] = useState<MonthlyObservationRecord | null>(
    initialObservations
  )

  const [isManageCsosOpen, setIsManageCsosOpen] = useState(false)
  const [isLoadingMonth, startTransition] = useTransition()
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message })
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev))
    }, 5000)
  }

  const reloadPeriodData = (month: number, year: number, branch: string) => {
    startTransition(async () => {
      const res = await fetchMonthReportingData(month, year, branch)
      if (res.success) {
        setMonthReports(res.reports)
        setPreviousMonthReports(res.previousReports)
        setObservations(res.observations)
      } else {
        showToast('error', res.message || 'Failed to load data for selected month.')
      }
    })
  }

  const handleMonthChange = (m: number) => {
    setSelectedMonth(m)
    reloadPeriodData(m, selectedYear, selectedBranch)
  }

  const handleYearChange = (y: number) => {
    setSelectedYear(y)
    reloadPeriodData(selectedMonth, y, selectedBranch)
  }

  const handleBranchChange = (b: string) => {
    setSelectedBranch(b)
    reloadPeriodData(selectedMonth, selectedYear, b)
  }

  const handleReportSaved = (saved: DailyReportRecord) => {
    setMonthReports((prev) => {
      const exists = prev.some((r) => r.id === saved.id)
      if (exists) return prev.map((r) => (r.id === saved.id ? saved : r))
      return [...prev, saved]
    })
  }

  const years = Array.from({ length: 7 }, (_, i) => initialYear - 2 + i)

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[100001] max-w-md px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-2.5 text-sm font-bold ${
            toast.type === 'success'
              ? 'bg-emerald-900/95 border-emerald-400 text-emerald-100'
              : 'bg-red-900/95 border-red-400 text-red-100'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle className="w-5 h-5 text-emerald-300 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-300 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header with YES ACADEMY Branding */}
      <div className="bg-slate-900/70 backdrop-blur-md border border-white/20 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/15 pb-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-1 rounded-lg bg-[#E10600] text-white font-black text-xs tracking-wider uppercase">
                YES ACADEMY
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#174A85] text-sky-100 text-xs font-bold">
                Assistant Manager Reporting
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
              Daily &amp; Monthly Performance Reporting System
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="bg-slate-800/70 border border-white/15 rounded-xl px-3.5 py-2 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-sky-300" />
              <div>
                <div className="text-slate-400 text-[10px] uppercase">Assistant Manager / User</div>
                <div className="font-bold text-white">
                  {managerName} ({userRole})
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Month, Year & Branch Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Reporting Month</label>
            <select
              value={selectedMonth}
              onChange={(e) => handleMonthChange(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-sm font-bold"
            >
              {MONTH_NAMES.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Reporting Year</label>
            <select
              value={selectedYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl text-sm font-bold"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-sky-300" /> Branch
            </label>
            <select
              value={selectedBranch}
              onChange={(e) => handleBranchChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm font-bold"
            >
              {BRANCH_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4 Main Section Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-2">
          <SectionTab
            active={activeSection === 'daily'}
            onClick={() => setActiveSection('daily')}
            icon={ClipboardList}
            label="1. Daily Reporting"
          />
          <SectionTab
            active={activeSection === 'monthly'}
            onClick={() => setActiveSection('monthly')}
            icon={BarChart3}
            label="2. Monthly Performance Overview"
          />
          <SectionTab
            active={activeSection === 'cso'}
            onClick={() => setActiveSection('cso')}
            icon={Users}
            label="3. CSO Performance Analysis"
          />
          <SectionTab
            active={activeSection === 'management'}
            onClick={() => setActiveSection('management')}
            icon={FileSpreadsheet}
            label="4. Management Analysis & Reports"
          />
          {isLoadingMonth && (
            <span className="inline-flex items-center gap-1.5 text-xs text-sky-300 font-semibold ml-auto">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Loading data...
            </span>
          )}
        </div>
      </div>

      {/* Active Section Content */}
      {activeSection === 'daily' && (
        <DailyReportingTab
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          selectedBranch={selectedBranch}
          userRole={userRole}
          csos={csos}
          monthReports={monthReports}
          onReportSaved={handleReportSaved}
          onOpenManageCsos={() => setIsManageCsosOpen(true)}
          onToast={showToast}
        />
      )}

      {activeSection === 'monthly' && (
        <MonthlyOverviewTab
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          monthReports={monthReports}
          csos={csos}
        />
      )}

      {activeSection === 'cso' && (
        <CsoAnalysisTab
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          monthReports={monthReports}
          csos={csos}
        />
      )}

      {activeSection === 'management' && (
        <ManagementAnalysisTab
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          selectedBranch={selectedBranch}
          monthReports={monthReports}
          previousMonthReports={previousMonthReports}
          csos={csos}
          initialObservations={observations}
          onObservationsSaved={(obs) => setObservations(obs)}
          onToast={showToast}
        />
      )}

      {/* Manage CSOs Modal */}
      <ManageCsosModal
        isOpen={isManageCsosOpen}
        onClose={() => setIsManageCsosOpen(false)}
        csos={csos}
        defaultBranch={selectedBranch}
        onCsosChange={setCsos}
        onToast={showToast}
      />
    </div>
  )
}

function SectionTab({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: any
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all border ${
        active
          ? 'bg-[#174A85] text-white border-sky-300 shadow-lg'
          : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{label}</span>
    </button>
  )
}
