export type ReportingPeriod = 'morning' | 'afternoon' | 'evening'

export type ReportStatus = 'draft' | 'submitted'

export interface CsoMaster {
  id: string
  name: string
  employee_code: string | null
  branch_name: string
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface CsoEntryRecord {
  id?: string
  daily_report_id?: string
  cso_id: string
  cso_name?: string
  sort_order: number
  total_calls: number
  answered_calls: number
  follow_up_calls: number
}

export interface DailyReportRecord {
  id: string
  report_date: string
  reporting_month: number
  reporting_year: number
  reporting_period: ReportingPeriod
  assistant_manager_id: string
  assistant_manager_name: string
  branch_name: string
  pte_admission_count: number
  pte_admission_description: string
  ielts_admission_count: number
  ielts_admission_description: string
  walk_in_count: number
  walk_in_description: string
  operational_notes: string
  status: ReportStatus
  submitted_at: string | null
  corrected_by: string | null
  corrected_at: string | null
  created_at: string
  updated_at: string
  cso_entries: CsoEntryRecord[]
}

export interface MonthlyObservationRecord {
  id?: string
  reporting_month: number
  reporting_year: number
  branch_name: string
  assistant_manager_id?: string | null
  major_achievements: string
  operational_challenges: string
  cso_observations: string
  admission_observations: string
  walk_in_observations: string
  improvement_areas: string
  next_month_recommendations: string
  updated_at?: string
}

export const PERIOD_CONFIG: Record<
  ReportingPeriod,
  {
    key: ReportingPeriod
    code: string
    label: string
    timeRange: string
    badgeBg: string
    cardAccent: string
    headerBg: string
  }
> = {
  morning: {
    key: 'morning',
    code: 'REPORT 01',
    label: 'MORNING',
    timeRange: '10:00 AM – 12:00 PM',
    badgeBg: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
    cardAccent: 'border-sky-400/50 bg-sky-500/10',
    headerBg: 'bg-sky-950/60 border-sky-400/30',
  },
  afternoon: {
    key: 'afternoon',
    code: 'REPORT 02',
    label: 'AFTERNOON',
    timeRange: '12:00 PM – 3:00 PM',
    badgeBg: 'bg-amber-400/20 text-amber-200 border-amber-300/40',
    cardAccent: 'border-amber-300/50 bg-amber-500/10',
    headerBg: 'bg-amber-950/50 border-amber-300/30',
  },
  evening: {
    key: 'evening',
    code: 'REPORT 03',
    label: 'EVENING',
    timeRange: '3:00 PM – 7:00 PM',
    badgeBg: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    cardAccent: 'border-emerald-400/50 bg-emerald-500/10',
    headerBg: 'bg-emerald-950/50 border-emerald-400/30',
  },
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export const BRANCH_OPTIONS = ['Main Branch', 'Dhaka Branch', 'Chattogram Branch', 'Sylhet Branch']

export function computeAnswerRate(answered: number, total: number): number {
  if (!total || total <= 0) return 0
  return Number(((answered / total) * 100).toFixed(1))
}

export function getMonthCalendarDays(year: number, month: number) {
  const daysInMonth = new Date(year, month, 0).getDate()
  const result: { dateStr: string; day: number; weekday: string; displayLabel: string }[] = []

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month - 1, d)
    const weekday = dateObj.toLocaleDateString('en-US', { weekday: 'long' })
    const monthName = MONTH_NAMES[month - 1]
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    result.push({
      dateStr,
      day: d,
      weekday,
      displayLabel: `${d} ${monthName} – ${weekday}`,
    })
  }
  return result
}

export function getPreviousMonthYear(month: number, year: number): { month: number; year: number } {
  if (month === 1) return { month: 12, year: year - 1 }
  return { month: month - 1, year }
}

export function summarizeReports(reports: DailyReportRecord[]) {
  let totalCalls = 0
  let answeredCalls = 0
  let followUpCalls = 0
  let pteAdmissions = 0
  let ieltsAdmissions = 0
  let walkIns = 0
  let csoEntriesCount = 0

  for (const r of reports) {
    pteAdmissions += Number(r.pte_admission_count || 0)
    ieltsAdmissions += Number(r.ielts_admission_count || 0)
    walkIns += Number(r.walk_in_count || 0)
    for (const c of r.cso_entries || []) {
      totalCalls += Number(c.total_calls || 0)
      answeredCalls += Number(c.answered_calls || 0)
      followUpCalls += Number(c.follow_up_calls || 0)
      csoEntriesCount += 1
    }
  }

  const unansweredCalls = Math.max(0, totalCalls - answeredCalls)
  const answerRate = computeAnswerRate(answeredCalls, totalCalls)
  const totalAdmissions = pteAdmissions + ieltsAdmissions

  return {
    totalCalls,
    answeredCalls,
    unansweredCalls,
    followUpCalls,
    answerRate,
    pteAdmissions,
    ieltsAdmissions,
    totalAdmissions,
    walkIns,
    csoEntriesCount,
  }
}
