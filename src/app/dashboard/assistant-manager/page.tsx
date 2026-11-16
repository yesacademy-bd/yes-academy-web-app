import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import AssistantManagerClient from './AssistantManagerClient'
import { BRANCH_OPTIONS, DailyReportRecord, getPreviousMonthYear } from './types'

export const dynamic = 'force-dynamic'

export default async function AssistantManagerReportingPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, display_name, email')
    .eq('id', user.id)
    .single()

  if (!profile || !['Admin', 'HR', 'BDM'].includes(profile.role)) {
    return (
      <div className="p-10 text-red-300 font-bold">
        Access Denied: Only Admin, HR, or BDM accounts can access Assistant Manager Reporting.
      </div>
    )
  }

  // Current date in Asia/Dhaka
  const tzDateStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' })
  const now = new Date(tzDateStr)
  const initialMonth = now.getMonth() + 1
  const initialYear = now.getFullYear()
  const initialBranch = BRANCH_OPTIONS[0]
  const prev = getPreviousMonthYear(initialMonth, initialYear)

  const [csosRes, currentRes, prevRes, obsRes] = await Promise.all([
    supabase.from('cso_master').select('*').order('name', { ascending: true }),
    supabase
      .from('assistant_manager_daily_reports')
      .select('*, assistant_manager_cso_entries(*)')
      .eq('reporting_month', initialMonth)
      .eq('reporting_year', initialYear)
      .eq('branch_name', initialBranch)
      .order('report_date', { ascending: true }),
    supabase
      .from('assistant_manager_daily_reports')
      .select('*, assistant_manager_cso_entries(*)')
      .eq('reporting_month', prev.month)
      .eq('reporting_year', prev.year)
      .eq('branch_name', initialBranch)
      .order('report_date', { ascending: true }),
    supabase
      .from('assistant_manager_monthly_observations')
      .select('*')
      .eq('reporting_month', initialMonth)
      .eq('reporting_year', initialYear)
      .eq('branch_name', initialBranch)
      .maybeSingle(),
  ])

  const normalize = (rows: any[]): DailyReportRecord[] =>
    (rows || []).map((r) => ({
      ...r,
      cso_entries: (r.assistant_manager_cso_entries || []).sort(
        (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      ),
    }))

  return (
    <AssistantManagerClient
      initialMonth={initialMonth}
      initialYear={initialYear}
      initialBranch={initialBranch}
      managerName={profile.display_name || profile.email || user.email || 'Assistant Manager'}
      userRole={profile.role}
      initialCsos={csosRes.data || []}
      initialReports={normalize(currentRes.data || [])}
      initialPreviousReports={normalize(prevRes.data || [])}
      initialObservations={obsRes.data || null}
    />
  )
}
