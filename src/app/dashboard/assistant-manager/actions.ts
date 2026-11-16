'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  CsoEntryRecord,
  DailyReportRecord,
  MonthlyObservationRecord,
  ReportingPeriod,
  ReportStatus,
  getPreviousMonthYear,
} from './types'

async function getAuthorizedUser() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) throw new Error('Unauthorized: Please sign in.')

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, display_name, role, email')
    .eq('id', user.id)
    .single()

  if (!profile || !['Admin', 'HR', 'BDM'].includes(profile.role)) {
    throw new Error('Forbidden: You do not have permission to access Assistant Manager Reporting.')
  }

  return { supabase, user, profile }
}

export async function fetchMonthReportingData(
  month: number,
  year: number,
  branchName: string
): Promise<{
  success: boolean
  message?: string
  reports: DailyReportRecord[]
  previousReports: DailyReportRecord[]
  observations: MonthlyObservationRecord | null
}> {
  try {
    const { supabase } = await getAuthorizedUser()
    const prev = getPreviousMonthYear(month, year)

    const [currentRes, prevRes, obsRes] = await Promise.all([
      supabase
        .from('assistant_manager_daily_reports')
        .select('*, assistant_manager_cso_entries(*)')
        .eq('reporting_month', month)
        .eq('reporting_year', year)
        .eq('branch_name', branchName)
        .order('report_date', { ascending: true }),
      supabase
        .from('assistant_manager_daily_reports')
        .select('*, assistant_manager_cso_entries(*)')
        .eq('reporting_month', prev.month)
        .eq('reporting_year', prev.year)
        .eq('branch_name', branchName)
        .order('report_date', { ascending: true }),
      supabase
        .from('assistant_manager_monthly_observations')
        .select('*')
        .eq('reporting_month', month)
        .eq('reporting_year', year)
        .eq('branch_name', branchName)
        .maybeSingle(),
    ])

    if (currentRes.error) throw currentRes.error
    if (prevRes.error) throw prevRes.error
    if (obsRes.error) throw obsRes.error

    const normalize = (rows: any[]): DailyReportRecord[] =>
      (rows || []).map((r) => ({
        ...r,
        cso_entries: (r.assistant_manager_cso_entries || []).sort(
          (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
        ),
      }))

    return {
      success: true,
      reports: normalize(currentRes.data || []),
      previousReports: normalize(prevRes.data || []),
      observations: obsRes.data || null,
    }
  } catch (err: any) {
    console.error('fetchMonthReportingData error:', err)
    return {
      success: false,
      message: err.message || 'Failed to fetch reporting data.',
      reports: [],
      previousReports: [],
      observations: null,
    }
  }
}

export async function saveDailyPeriodReport(payload: {
  reportDate: string
  reportingMonth: number
  reportingYear: number
  reportingPeriod: ReportingPeriod
  branchName: string
  pteAdmissionCount: number
  pteAdmissionDescription: string
  ieltsAdmissionCount: number
  ieltsAdmissionDescription: string
  walkInCount: number
  walkInDescription: string
  operationalNotes: string
  status: ReportStatus
  csoEntries: CsoEntryRecord[]
}) {
  try {
    const { supabase, user, profile } = await getAuthorizedUser()

    if (!payload.reportDate) {
      return { success: false, message: 'Report date is required.' }
    }
    if (
      payload.pteAdmissionCount < 0 ||
      payload.ieltsAdmissionCount < 0 ||
      payload.walkInCount < 0
    ) {
      return { success: false, message: 'Admission and walk-in counts cannot be negative.' }
    }

    // Validate CSO entries
    const validEntries = payload.csoEntries.filter((e) => e.cso_id && e.cso_id.trim() !== '')
    const seenCsos = new Set<string>()
    for (let i = 0; i < validEntries.length; i++) {
      const entry = validEntries[i]
      if (seenCsos.has(entry.cso_id)) {
        return {
          success: false,
          message: 'Duplicate CSO detected in the same reporting period. Each CSO can only appear once per period.',
        }
      }
      seenCsos.add(entry.cso_id)

      if (entry.total_calls < 0 || entry.answered_calls < 0 || entry.follow_up_calls < 0) {
        return { success: false, message: 'Call counts cannot be negative.' }
      }
      if (entry.answered_calls > entry.total_calls) {
        return {
          success: false,
          message: 'Answered calls cannot exceed total calls made.',
        }
      }
    }

    if (payload.status === 'submitted' && validEntries.length === 0) {
      return {
        success: false,
        message: 'Please select at least one CSO entry before submitting the report.',
      }
    }

    // Check existing report for permission enforcement
    const { data: existingReport, error: existingErr } = await supabase
      .from('assistant_manager_daily_reports')
      .select('id, status')
      .eq('report_date', payload.reportDate)
      .eq('reporting_period', payload.reportingPeriod)
      .eq('branch_name', payload.branchName)
      .maybeSingle()

    if (existingErr) throw existingErr

    const isManagement = ['HR', 'BDM'].includes(profile.role)
    if (existingReport?.status === 'submitted' && !isManagement) {
      return {
        success: false,
        message:
          'This report has already been submitted. Only HR or BDM management can apply corrections.',
      }
    }

    const nowIso = new Date().toISOString()
    const reportRow: any = {
      report_date: payload.reportDate,
      reporting_month: payload.reportingMonth,
      reporting_year: payload.reportingYear,
      reporting_period: payload.reportingPeriod,
      assistant_manager_id: user.id,
      assistant_manager_name: profile.display_name || profile.email || 'Assistant Manager',
      branch_name: payload.branchName,
      pte_admission_count: Math.floor(Number(payload.pteAdmissionCount || 0)),
      pte_admission_description: payload.pteAdmissionDescription || '',
      ielts_admission_count: Math.floor(Number(payload.ieltsAdmissionCount || 0)),
      ielts_admission_description: payload.ieltsAdmissionDescription || '',
      walk_in_count: Math.floor(Number(payload.walkInCount || 0)),
      walk_in_description: payload.walkInDescription || '',
      operational_notes: payload.operationalNotes || '',
      status: payload.status,
      submitted_at: payload.status === 'submitted' ? nowIso : null,
    }

    if (existingReport?.status === 'submitted' && isManagement) {
      reportRow.corrected_by = user.id
      reportRow.corrected_at = nowIso
    }

    let reportId = existingReport?.id
    if (reportId) {
      const { error: updateErr } = await supabase
        .from('assistant_manager_daily_reports')
        .update(reportRow)
        .eq('id', reportId)
      if (updateErr) throw updateErr
    } else {
      const { data: inserted, error: insertErr } = await supabase
        .from('assistant_manager_daily_reports')
        .insert(reportRow)
        .select('id')
        .single()
      if (insertErr) throw insertErr
      reportId = inserted.id
    }

    // Replace CSO entries for this daily_report_id cleanly
    const { error: delErr } = await supabase
      .from('assistant_manager_cso_entries')
      .delete()
      .eq('daily_report_id', reportId)
    if (delErr) throw delErr

    if (validEntries.length > 0) {
      const rowsToInsert = validEntries.map((e, idx) => ({
        daily_report_id: reportId,
        cso_id: e.cso_id,
        sort_order: idx,
        total_calls: Math.floor(Number(e.total_calls || 0)),
        answered_calls: Math.floor(Number(e.answered_calls || 0)),
        follow_up_calls: Math.floor(Number(e.follow_up_calls || 0)),
      }))
      const { error: entriesErr } = await supabase
        .from('assistant_manager_cso_entries')
        .insert(rowsToInsert)
      if (entriesErr) throw entriesErr
    }

    revalidatePath('/dashboard/assistant-manager')

    // Fetch saved record back
    const { data: savedRecord, error: fetchBackErr } = await supabase
      .from('assistant_manager_daily_reports')
      .select('*, assistant_manager_cso_entries(*)')
      .eq('id', reportId)
      .single()

    if (fetchBackErr) throw fetchBackErr

    const normalized: DailyReportRecord = {
      ...savedRecord,
      cso_entries: (savedRecord.assistant_manager_cso_entries || []).sort(
        (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      ),
    }

    return {
      success: true,
      message:
        payload.status === 'submitted'
          ? 'Report submitted and saved to Supabase successfully!'
          : 'Draft saved to Supabase successfully!',
      report: normalized,
    }
  } catch (err: any) {
    console.error('saveDailyPeriodReport error:', err)
    return {
      success: false,
      message: err.message || 'Failed to save report.',
    }
  }
}

export async function saveMonthlyObservations(payload: MonthlyObservationRecord) {
  try {
    const { supabase, user } = await getAuthorizedUser()

    const { data, error } = await supabase
      .from('assistant_manager_monthly_observations')
      .upsert(
        {
          reporting_month: payload.reporting_month,
          reporting_year: payload.reporting_year,
          branch_name: payload.branch_name,
          assistant_manager_id: user.id,
          major_achievements: payload.major_achievements || '',
          operational_challenges: payload.operational_challenges || '',
          cso_observations: payload.cso_observations || '',
          admission_observations: payload.admission_observations || '',
          walk_in_observations: payload.walk_in_observations || '',
          improvement_areas: payload.improvement_areas || '',
          next_month_recommendations: payload.next_month_recommendations || '',
        },
        { onConflict: 'reporting_month,reporting_year,branch_name' }
      )
      .select('*')
      .single()

    if (error) throw error

    revalidatePath('/dashboard/assistant-manager')
    return { success: true, message: 'Monthly observations saved successfully!', observations: data }
  } catch (err: any) {
    console.error('saveMonthlyObservations error:', err)
    return { success: false, message: err.message || 'Failed to save monthly observations.' }
  }
}

export async function createCso(payload: {
  name: string
  employee_code?: string
  branch_name: string
}) {
  try {
    const { supabase } = await getAuthorizedUser()
    const cleanName = payload.name.trim()
    if (!cleanName) return { success: false, message: 'CSO name is required.' }

    const { data, error } = await supabase
      .from('cso_master')
      .insert({
        name: cleanName,
        employee_code: payload.employee_code?.trim() || null,
        branch_name: payload.branch_name || 'Main Branch',
        is_active: true,
      })
      .select('*')
      .single()

    if (error) throw error
    revalidatePath('/dashboard/assistant-manager')
    return { success: true, message: 'CSO added successfully!', cso: data }
  } catch (err: any) {
    console.error('createCso error:', err)
    return { success: false, message: err.message || 'Failed to add CSO.' }
  }
}

export async function toggleCsoActive(id: string, isActive: boolean) {
  try {
    const { supabase } = await getAuthorizedUser()

    const { data, error } = await supabase
      .from('cso_master')
      .update({ is_active: isActive })
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw error
    revalidatePath('/dashboard/assistant-manager')
    return {
      success: true,
      message: isActive ? 'CSO reactivated.' : 'CSO deactivated (historical records preserved).',
      cso: data,
    }
  } catch (err: any) {
    console.error('toggleCsoActive error:', err)
    return { success: false, message: err.message || 'Failed to update CSO status.' }
  }
}
