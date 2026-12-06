'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import {
  removeEnrollment,
  updatePortalAssigned,
  updateEnrollmentPayment,
  updateEnrollmentAndStudent
} from '@/app/dashboard/admin/batches/enroll-actions'
import {
  MoreVertical,
  X,
  Eye,
  User,
  Users,
  Wallet,
  Calendar,
  Edit,
  Printer,
  MapPin,
  Droplet,
  Mail,
  Phone
} from 'lucide-react'

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export default function EnrollmentManager({ 
  batchId, 
  students 
}: { 
  batchId: string, 
  students: any[] 
}) {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  const [portalFilter, setPortalFilter] = useState<'All' | 'Yes' | 'No'>('All')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [viewingStudent, setViewingStudent] = useState<any>(null)
  const [editingPayment, setEditingPayment] = useState<any>(null)
  const [editingStudent, setEditingStudent] = useState<any>(null)
  const [editIsFuture, setEditIsFuture] = useState(false)
  const [optimisticPortal, setOptimisticPortal] = useState<Record<string, boolean>>({})
  const [view, setView] = useState<'Active' | 'Cancelled' | 'Switched'>('Active')

  const openEditStudentModal = (s: any, enrollment: any) => {
    setEditIsFuture(Boolean(enrollment?.is_future_admission))
    setEditingStudent({ s, enrollment })
  }

  const getInitialPayment = (enrollment: any) => {
    const sumHistory = enrollment?.payment_history?.reduce((sum: number, h: any) => sum + Number(h.amount_paid || 0), 0) || 0
    if (enrollment?.initial_paid_amount !== null && enrollment?.initial_paid_amount !== undefined && Number(enrollment.initial_paid_amount) > 0) {
      return Number(enrollment.initial_paid_amount)
    }
    return Math.max(0, Number(enrollment?.paid_amount || 0) - sumHistory)
  }

  const handlePortalChange = async (enrollmentId: string, newValue: boolean) => {
    setOptimisticPortal(prev => ({ ...prev, [enrollmentId]: newValue }))
    const res = await updatePortalAssigned(enrollmentId, newValue, batchId)
    if (!res.success) {
      setOptimisticPortal(prev => {
        const next = { ...prev }
        delete next[enrollmentId]
        return next
      })
      alert(res.message || 'Failed to update portal assigned status')
    }
  }

  const handleRemove = async (studentId: string) => {
    if (!confirm('Are you sure you want to remove this student from the batch?')) return
    const res = await removeEnrollment(batchId, studentId)
    if (res.success) {
      router.refresh()
    } else {
      alert(res.message)
    }
  }

  const filteredStudents = students.filter(s => {
    const status = s.enrollment_data?.status || 'Active'
    if (status !== view) return false
    if (portalFilter === 'All') return true
    const isAssigned = optimisticPortal[s.enrollment_data?.id] ?? (s.enrollment_data?.portal_assigned === true)
    if (portalFilter === 'Yes') return isAssigned
    if (portalFilter === 'No') return !isAssigned
    return true
  })

  return (
    <div className="space-y-6 mt-8">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex flex-wrap justify-between items-center gap-3">
          <div>
            <h3 className="font-semibold text-gray-900">Batch Roster &amp; Student Information</h3>
            <p className="text-xs text-gray-500 mt-0.5">Click any student name or eye icon to retrieve complete student, guardian, payment, and due details.</p>
          </div>
          <select 
            value={portalFilter} 
            onChange={(e) => setPortalFilter(e.target.value as any)}
            className="text-sm px-3 py-1.5 border border-gray-300 rounded-md shadow-sm focus:border-blue-500 focus:ring-blue-500"
          >
            <option value="All">All Students</option>
            <option value="Yes">Portal Assigned - Yes</option>
            <option value="No">Portal Assigned - No</option>
          </select>
        </div>

        <div className="mb-4 flex flex-wrap gap-3 px-4 pt-4 bg-white">
          <button
            type="button"
            onClick={() => setView('Active')}
            className={`px-4 py-2 rounded-lg font-bold transition-colors text-sm ${
              view === 'Active'
                ? 'bg-blue-500/30 text-blue-200 border border-blue-400/50'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border border-transparent'
            }`}
          >
            Enrolled Students ({students.filter(s => s.enrollment_data?.status === 'Active' || !s.enrollment_data?.status).length})
          </button>
          <button
            type="button"
            onClick={() => setView('Cancelled')}
            className={`px-4 py-2 rounded-lg font-bold transition-colors text-sm ${
              view === 'Cancelled'
                ? 'bg-red-500/30 text-red-200 border border-red-400/50'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border border-transparent'
            }`}
          >
            Cancelled ({students.filter(s => s.enrollment_data?.status === 'Cancelled').length})
          </button>
          <button
            type="button"
            onClick={() => setView('Switched')}
            className={`px-4 py-2 rounded-lg font-bold transition-colors text-sm ${
              view === 'Switched'
                ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border border-transparent'
            }`}
          >
            Switched ({students.filter(s => s.enrollment_data?.status === 'Switched').length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                <th className="p-4">Student</th>
                <th className="p-4">Contact</th>
                <th className="p-4">Guardian</th>
                <th className="p-4">Fee</th>
                <th className="p-4">Initial / Paid</th>
                <th className="p-4">Due</th>
                <th className="p-4">Ref</th>
                {view !== 'Active' && <th className="p-4">Remarks</th>}
                {view === 'Active' && <th className="p-4 text-center">Portal</th>}
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-gray-500">
                    No students found in this view.
                  </td>
                </tr>
              )}
              {filteredStudents.map(s => {
                const enrollment = s.enrollment_data
                const isAssigned = optimisticPortal[enrollment?.id] ?? enrollment?.portal_assigned
                const initialPaid = getInitialPayment(enrollment)

                return (
                  <tr key={`${s.id}-${enrollment?.id}`} className="hover:bg-gray-50">
                    <td className="p-4 text-sm font-medium text-gray-900">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 shrink-0 rounded-full bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-sky-200 font-bold">
                          {s.name?.charAt(0) || 'S'}
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={() => setViewingStudent({ s, enrollment })}
                            className="font-semibold text-left hover:underline text-sky-200 flex items-center gap-1.5"
                            title="View complete student & guardian details"
                          >
                            {s.name}
                          </button>
                          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                            {s.blood_group && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-500/20 text-red-200 border border-red-400/30">
                                {s.blood_group}
                              </span>
                            )}
                            {enrollment?.is_future_admission && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-500/20 text-amber-200 border border-amber-400/30">
                                Future: {enrollment.future_class_start_date ? new Date(enrollment.future_class_start_date).toLocaleDateString('en-GB') : 'Yes'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="p-4 text-sm text-gray-500">
                      <div>{s.phone || '-'}</div>
                      {s.email && <div className="text-xs opacity-80 truncate max-w-[160px]" title={s.email}>{s.email}</div>}
                    </td>

                    <td className="p-4 text-sm text-gray-500">
                      <div className="font-medium text-gray-900">{s.guardian_name || '-'}</div>
                      <div className="text-xs">{s.guardian_phone || '-'}</div>
                    </td>

                    <td className="p-4 text-sm text-gray-900 whitespace-nowrap">৳{enrollment?.course_fee || 0}</td>

                    <td className="p-4 text-sm text-gray-600 whitespace-nowrap">
                      <div className="font-medium text-emerald-300">৳{enrollment?.paid_amount || 0}</div>
                      <div className="text-[11px] text-gray-500">Init: ৳{initialPaid}</div>
                    </td>

                    <td className="p-4 text-sm font-medium whitespace-nowrap">
                      <span 
                        onClick={() => setEditingPayment({ s, enrollment })}
                        className="cursor-pointer hover:underline text-red-300 font-bold"
                        title="Click to edit payment"
                      >
                        ৳{enrollment?.due_amount || 0}
                      </span>
                    </td>

                    <td className="p-4 text-sm text-gray-600">{enrollment?.reference || '-'}</td>

                    {view !== 'Active' && (
                      <td className="p-4 text-sm text-gray-600 max-w-xs truncate" title={enrollment?.remarks}>
                        {enrollment?.remarks || '-'}
                      </td>
                    )}

                    {view === 'Active' && (
                      <td className="p-4 text-center">
                        <select 
                          value={isAssigned ? 'Yes' : 'No'}
                          onChange={(e) => {
                            if (enrollment?.id) handlePortalChange(enrollment.id, e.target.value === 'Yes')
                          }}
                          className="text-xs px-2 py-1 border border-gray-300 rounded focus:border-blue-500 focus:ring-blue-500"
                        >
                          <option value="No">No</option>
                          <option value="Yes">Yes</option>
                        </select>
                      </td>
                    )}

                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingStudent({ s, enrollment })}
                          className="p-2 hover:bg-white/20 rounded-full transition-colors text-sky-300"
                          title="View Complete Student Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenMenuId(openMenuId === s.id ? null : s.id)}
                            className="p-2 hover:bg-[#ffffff33] rounded-full transition-colors text-white"
                          >
                            <MoreVertical className="w-5 h-5" />
                          </button>

                          {openMenuId === s.id && (
                            <div className="absolute right-0 top-full mt-1 w-64 bg-[#1e3a8a] border border-[#93c5fd] rounded-lg shadow-2xl z-[9999] py-1 overflow-hidden text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  setViewingStudent({ s, enrollment })
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-white hover:bg-[#3b82f6] !text-white"
                                style={{ WebkitTextFillColor: 'white' }}
                              >
                                View Complete Student Details
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  const url = `/invoice?studentId=${s.id}&batchId=${batchId}`
                                  window.open(url, '_blank', 'width=800,height=800')
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-white hover:bg-[#3b82f6] !text-white"
                                style={{ WebkitTextFillColor: 'white' }}
                              >
                                Print Invoice
                              </button>
                              
                              <button
                                type="button"
                                onClick={async (e) => {
                                  setOpenMenuId(null)
                                  
                                  const sumHistory = enrollment?.payment_history?.reduce((sum: any, h: any) => sum + h.amount_paid, 0) || 0
                                  const breakdown: any[] = []
                                  if (enrollment?.paid_amount > sumHistory) {
                                    breakdown.push({
                                      label: `Initial Payment (${enrollment?.payment_method || 'Cash'})`,
                                      amount: enrollment?.paid_amount - sumHistory
                                    })
                                  }
                                  ;[...(enrollment?.payment_history || [])].reverse().forEach((h: any) => {
                                    breakdown.push({
                                      label: `Stage ${breakdown.length + 1} Payment (${h.payment_method})`,
                                      amount: h.amount_paid
                                    })
                                  })
                                  
                                  const instHtml = (enrollment?.installments?.length || 0) > 0 ? `
                                    <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
                                      <h3 style="margin-top: 0; border-bottom: 1px solid #ccc; padding-bottom: 5px;">Installment Plan</h3>
                                      ${enrollment.installments.map((inst: any) => `
                                        <div style="display: flex; justify-content: space-between; color: #555; font-size: 0.9em; margin-bottom: 5px;">
                                          <span>Inst ${inst.installment_number} (${new Date(inst.due_date).toLocaleDateString('en-GB')} - ${inst.status})</span>
                                          <span>৳${inst.amount}</span>
                                        </div>
                                      `).join('')}
                                    </div>
                                  ` : ''

                                  const html = `
                                    <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                                      <h2 style="color: #2563eb;">YES Academy - Enrollment Confirmation</h2>
                                      <p>Dear <strong>${s.name}</strong>,</p>
                                      <p>This is your enrollment confirmation for <strong>${enrollment?.reference || 'our course'}</strong>.</p>
                                      
                                      <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
                                        <h3 style="margin-top: 0; border-bottom: 1px solid #ccc; padding-bottom: 5px;">Payment Summary</h3>
                                        <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                                          <span><strong>Total Fee:</strong></span>
                                          <span>৳${enrollment?.course_fee}</span>
                                        </div>
                                        ${breakdown.map(b => `
                                          <div style="display: flex; justify-content: space-between; color: #555; font-size: 0.9em; margin-bottom: 5px;">
                                            <span>${b.label}</span>
                                            <span>৳${b.amount}</span>
                                          </div>
                                        `).join('')}
                                        <div style="display: flex; justify-content: space-between; margin-top: 10px; border-top: 1px solid #ccc; padding-top: 5px;">
                                          <span><strong>Total Amount Paid:</strong></span>
                                          <span>- ৳${enrollment?.paid_amount}</span>
                                        </div>
                                        <div style="display: flex; justify-content: space-between; margin-top: 10px; border-top: 1px solid #ccc; padding-top: 5px; color: #dc2626; font-size: 1.1em;">
                                          <span><strong>Amount Due:</strong></span>
                                          <span><strong>৳${enrollment?.due_amount}</strong></span>
                                        </div>
                                      </div>
                                      ${instHtml}
                                      <p>Thank you for choosing YES Academy.</p>
                                    </div>
                                  `

                                  if (!s.email) {
                                    alert('No email address found for this student.')
                                    return
                                  }
                                  
                                  const btn = e.currentTarget
                                  btn.innerText = 'Sending...'
                                  const { sendDirectEmail } = await import('@/app/dashboard/email-actions')
                                  const res = await sendDirectEmail(s.email, 'YES Academy - Enrollment Confirmation', html)
                                  btn.innerText = 'Email Enrollment Confirmation'
                                  
                                  if (res.success) alert('Email sent successfully!')
                                  else alert(res.message || 'Failed to send email.')
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-white hover:bg-[#3b82f6] !text-white"
                                style={{ WebkitTextFillColor: 'white' }}
                              >
                                Email Enrollment Confirmation
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  
                                  const sumHistory = enrollment?.payment_history?.reduce((sum: any, h: any) => sum + h.amount_paid, 0) || 0
                                  const breakdown: any[] = []
                                  if (enrollment?.paid_amount > sumHistory) {
                                    breakdown.push({
                                      label: `Initial Payment (${enrollment?.payment_method || 'Cash'})`,
                                      amount: enrollment?.paid_amount - sumHistory
                                    })
                                  }
                                  ;[...(enrollment?.payment_history || [])].reverse().forEach((h: any) => {
                                    breakdown.push({
                                      label: `Stage ${breakdown.length + 1} Payment (${h.payment_method})`,
                                      amount: h.amount_paid
                                    })
                                  })
                                  
                                  const text = `Hello ${s.name},\n\nThis is your enrollment confirmation for ${enrollment?.reference || 'our course'}.\nTotal Fee: ৳${enrollment?.course_fee}\n\nPayments Breakdown:\n${breakdown.map(b => `${b.label}: ৳${b.amount}`).join('\n')}\n--------------------\nTotal Amount Paid: ৳${enrollment?.paid_amount}\n\nAmount Due: ৳${enrollment?.due_amount}\n\nInstallments:\n${enrollment?.installments?.map((inst: any) => `Inst ${inst.installment_number}: ৳${inst.amount} Due: ${new Date(inst.due_date).toLocaleDateString('en-GB')} (${inst.status})`).join('\n') || 'No installments'}\n\nThank you!`
                                  window.open(`https://wa.me/${s.phone}?text=${encodeURIComponent(text)}`, '_blank')
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-white hover:bg-[#3b82f6] !text-white"
                                style={{ WebkitTextFillColor: 'white' }}
                              >
                                WhatsApp Enrollment Confirmation
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  openEditStudentModal(s, enrollment)
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-white hover:bg-[#3b82f6] !text-white"
                                style={{ WebkitTextFillColor: 'white' }}
                              >
                                Edit Student Data
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null)
                                  handleRemove(s.id)
                                }}
                                className="w-full text-left px-4 py-2 text-sm text-[#fca5a5] hover:bg-[#ef4444] hover:text-white border-t border-[#93c5fd] mt-1"
                                style={{ WebkitTextFillColor: 'currentColor' }}
                              >
                                Delete Option
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ======================================================================= */}
      {/* COMPLETE STUDENT & GUARDIAN & FINANCIAL DETAILS MODAL */}
      {/* ======================================================================= */}
      {mounted && viewingStudent && createPortal(
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[10000] flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-700 flex flex-col max-h-[92vh] overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-800/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 font-bold text-lg">
                  {viewingStudent.s.name?.charAt(0) || 'S'}
                </div>
                <div>
                  <h4 className="font-bold text-lg text-white flex items-center gap-2 flex-wrap">
                    {viewingStudent.s.name}
                    {viewingStudent.s.blood_group && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-500/20 text-red-200 border border-red-400/40">
                        Blood: {viewingStudent.s.blood_group}
                      </span>
                    )}
                    {viewingStudent.enrollment?.is_future_admission && (
                      <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40">
                        Future Admission
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-400">
                    Enrolled: {viewingStudent.enrollment?.enrolled_at ? new Date(viewingStudent.enrollment.enrolled_at).toLocaleDateString('en-GB') : 'N/A'}
                    {viewingStudent.s.system_id ? ` • ID: ${viewingStudent.s.system_id}` : ''}
                    {` • Status: ${viewingStudent.enrollment?.status || 'Active'}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingStudent(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6 overflow-y-auto text-sm">
              {/* 1. Student & Guardian Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Student Info */}
                <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5 border-b border-slate-700 pb-2">
                    <User className="w-4 h-4" /> Student Information
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Full Name:</span>
                      <span className="font-semibold text-white text-right">{viewingStudent.s.name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> Mobile:</span>
                      <span className="font-semibold text-white">{viewingStudent.s.phone || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> Email:</span>
                      <span className="font-medium text-slate-200 break-all text-right">{viewingStudent.s.email || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 flex items-center gap-1"><Droplet className="w-3.5 h-3.5 text-red-400" /> Blood Group:</span>
                      <span className="font-bold text-red-300">{viewingStudent.s.blood_group || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-amber-300" /> Future Admission:</span>
                      <span className="font-semibold text-amber-200 text-right">
                        {viewingStudent.enrollment?.is_future_admission
                          ? `Yes (Starts: ${viewingStudent.enrollment.future_class_start_date ? new Date(viewingStudent.enrollment.future_class_start_date).toLocaleDateString('en-GB') : 'TBD'})`
                          : 'No (Regular)'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Guardian Info */}
                <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5 border-b border-slate-700 pb-2">
                    <Users className="w-4 h-4" /> Guardian Information
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">Guardian Name:</span>
                      <span className="font-semibold text-white text-right">{viewingStudent.s.guardian_name || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400 flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> Guardian Mobile:</span>
                      <span className="font-semibold text-white">{viewingStudent.s.guardian_phone || 'N/A'}</span>
                    </div>
                    <div className="pt-1">
                      <span className="text-slate-400 flex items-center gap-1 mb-1"><MapPin className="w-3.5 h-3.5" /> Present Address:</span>
                      <div className="bg-slate-900/70 border border-slate-700/80 rounded-lg p-2.5 text-slate-200 text-xs leading-relaxed">
                        {viewingStudent.s.present_address || 'No present address recorded.'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Financial Summary */}
              <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Wallet className="w-4 h-4" /> Payment, Initial Fee &amp; Due Summary
                  </div>
                  <div className="text-xs text-slate-300">
                    Method: <strong className="text-white">{viewingStudent.enrollment?.payment_method || 'Cash'}</strong>
                    {' • '}Reference: <strong className="text-white">{viewingStudent.enrollment?.reference || 'None'}</strong>
                    {' • '}Portal: <strong className="text-white">{viewingStudent.enrollment?.portal_assigned ? 'Assigned' : 'Not Assigned'}</strong>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">Total Course Fee</div>
                    <div className="text-lg font-extrabold text-white mt-0.5">৳{viewingStudent.enrollment?.course_fee || 0}</div>
                  </div>
                  <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">Initial Paid Amount</div>
                    <div className="text-lg font-extrabold text-sky-300 mt-0.5">৳{getInitialPayment(viewingStudent.enrollment)}</div>
                  </div>
                  <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">Total Paid to Date</div>
                    <div className="text-lg font-extrabold text-emerald-300 mt-0.5">৳{viewingStudent.enrollment?.paid_amount || 0}</div>
                  </div>
                  <div className="bg-slate-900/80 border border-slate-700 rounded-xl p-3">
                    <div className="text-[11px] text-slate-400">Current Due</div>
                    <div className="text-lg font-extrabold text-red-400 mt-0.5">৳{viewingStudent.enrollment?.due_amount || 0}</div>
                  </div>
                </div>

                {/* Installment Plan */}
                {(viewingStudent.enrollment?.installments?.length || 0) > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="text-xs font-bold text-slate-300">Installment Plan Schedule</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {viewingStudent.enrollment.installments.map((inst: any) => (
                        <div key={inst.id || inst.installment_number} className="bg-slate-900/70 border border-slate-700 rounded-lg p-2.5 flex justify-between items-center text-xs">
                          <div>
                            <div className="font-bold text-white">Installment #{inst.installment_number}</div>
                            <div className="text-slate-400">Due: {new Date(inst.due_date).toLocaleDateString('en-GB')}</div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-amber-300">৳{inst.amount}</div>
                            <div className="text-[10px] text-slate-300">{inst.status}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Subsequent Payment History */}
                {(viewingStudent.enrollment?.payment_history?.length || 0) > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="text-xs font-bold text-slate-300">Subsequent Due Payments History</div>
                    <div className="divide-y divide-slate-800 border border-slate-700 rounded-lg overflow-hidden">
                      {viewingStudent.enrollment.payment_history.map((ph: any) => (
                        <div key={ph.id} className="px-3 py-2 bg-slate-900/60 flex justify-between items-center text-xs">
                          <span className="text-slate-300">
                            {ph.payment_date ? new Date(ph.payment_date).toLocaleDateString('en-GB') : 'Recorded Payment'} ({ph.payment_method || 'Cash'})
                          </span>
                          <span className="font-bold text-emerald-300">+ ৳{ph.amount_paid}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-800 bg-slate-800/50 flex flex-wrap justify-between items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const url = `/invoice?studentId=${viewingStudent.s.id}&batchId=${batchId}`
                  window.open(url, '_blank', 'width=800,height=800')
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors"
              >
                <Printer className="w-4 h-4" /> Print Invoice
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingStudent
                    setViewingStudent(null)
                    openEditStudentModal(target.s, target.enrollment)
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium flex items-center gap-2 transition-colors"
                >
                  <Edit className="w-4 h-4" /> Edit Details
                </button>
                <button
                  type="button"
                  onClick={() => setViewingStudent(null)}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ======================================================================= */}
      {/* EDIT STUDENT & ENROLLMENT MODAL */}
      {/* ======================================================================= */}
      {mounted && editingStudent && createPortal(
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[10000] flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-700 flex flex-col max-h-[92vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-800/70">
              <h4 className="font-bold text-lg text-white">Edit Student &amp; Enrollment: {editingStudent.s.name}</h4>
              <button type="button" onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form
              className="p-6 space-y-5 overflow-y-auto text-sm"
              onSubmit={async (e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                const btn = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
                const oldText = btn.innerText
                btn.innerText = 'Saving...'
                btn.disabled = true
                
                const res = await updateEnrollmentAndStudent(batchId, editingStudent.s.id, editingStudent.enrollment.id, form)
                if (res.success) {
                  alert('Student updated successfully!')
                  setEditingStudent(null)
                  router.refresh()
                } else {
                  alert(res.message || 'Failed to update student')
                  btn.innerText = oldText
                  btn.disabled = false
                }
              }}
            >
              {/* Group 1: Student Info */}
              <div className="space-y-3 border border-slate-700/80 rounded-xl p-4 bg-slate-800/40">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-300">Student Information</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Student Name *</label>
                    <input type="text" name="name" defaultValue={editingStudent.s.name} required className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Mobile Number *</label>
                    <input type="tel" name="phone" defaultValue={editingStudent.s.phone || ''} required className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                    <input type="email" name="email" defaultValue={editingStudent.s.email || ''} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Blood Group</label>
                    <select name="blood_group" defaultValue={editingStudent.s.blood_group || ''} className="w-full px-3 py-2 rounded-lg text-sm">
                      <option value="">Select Blood Group...</option>
                      {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">Student ID (Optional)</label>
                    <input type="text" name="system_id" defaultValue={editingStudent.s.system_id || ''} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                </div>
              </div>

              {/* Group 2: Guardian Info */}
              <div className="space-y-3 border border-slate-700/80 rounded-xl p-4 bg-slate-800/40">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">Guardian Information</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Guardian Name</label>
                    <input type="text" name="guardian_name" defaultValue={editingStudent.s.guardian_name || ''} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Guardian Mobile Number</label>
                    <input type="tel" name="guardian_phone" defaultValue={editingStudent.s.guardian_phone || ''} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">Present Address</label>
                    <input type="text" name="present_address" defaultValue={editingStudent.s.present_address || ''} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                </div>
              </div>

              {/* Group 3: Financials & Future Admission */}
              <div className="space-y-3 border border-slate-700/80 rounded-xl p-4 bg-slate-800/40">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">Payment &amp; Admission Details</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Course Fee *</label>
                    <input type="number" min="0" name="course_fee" defaultValue={editingStudent.enrollment.course_fee} required className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Initial Paid Amount</label>
                    <input type="number" min="0" name="initial_paid_amount" defaultValue={getInitialPayment(editingStudent.enrollment)} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Total Paid Amount *</label>
                    <input type="number" min="0" name="paid_amount" defaultValue={editingStudent.enrollment.paid_amount} required className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Payment Method</label>
                    <select name="payment_method" defaultValue={editingStudent.enrollment.payment_method || 'Cash'} className="w-full px-3 py-2 rounded-lg text-sm">
                      <option value="Cash">Cash</option>
                      <option value="bKash">bKash</option>
                      <option value="Bank">Bank</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-300 mb-1">Reference</label>
                    <input type="text" name="reference" defaultValue={editingStudent.enrollment.reference || ''} className="w-full px-3 py-2 rounded-lg text-sm" />
                  </div>
                </div>

                <div className="pt-2 space-y-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      name="is_future_admission"
                      checked={editIsFuture}
                      onChange={e => setEditIsFuture(e.target.checked)}
                      className="w-4 h-4 rounded accent-blue-500 cursor-pointer"
                    />
                    <span className="text-sm font-semibold text-white">Future Admission</span>
                  </label>

                  {editIsFuture && (
                    <div className="max-w-xs">
                      <label className="block text-xs font-medium text-slate-300 mb-1">Future Class Start Date *</label>
                      <input
                        type="date"
                        name="future_class_start_date"
                        defaultValue={editingStudent.enrollment.future_class_start_date || ''}
                        required={editIsFuture}
                        className="w-full px-3 py-2 rounded-lg text-sm"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setEditingStudent(null)} className="px-4 py-2 text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg font-medium">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
        
      {/* Payment Quick Edit Modal */}
      {mounted && editingPayment && createPortal(
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-[10000] flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-xl shadow-2xl w-full max-w-md border border-slate-700 flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-800/50">
              <h4 className="font-semibold text-white">Update Payment: {editingPayment.s.name}</h4>
              <button type="button" onClick={() => setEditingPayment(null)} className="text-slate-400 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form
              className="p-4 space-y-4 overflow-y-auto"
              onSubmit={async (e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                const fee = Number(form.get('course_fee'))
                const paid = Number(form.get('paid_amount'))
                
                const res = await updateEnrollmentPayment(editingPayment.enrollment.id, fee, paid, batchId)
                if (res.success) {
                  setEditingPayment(null)
                  router.refresh()
                } else {
                  alert(res.message)
                }
              }}
            >
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Course Fee</label>
                <input type="number" name="course_fee" defaultValue={editingPayment.enrollment.course_fee} className="w-full px-3 py-2 rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Paid Amount</label>
                <input type="number" name="paid_amount" defaultValue={editingPayment.enrollment.paid_amount} className="w-full px-3 py-2 rounded-lg" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Due Amount (Auto-calculated)</label>
                <input type="number" defaultValue={editingPayment.enrollment.due_amount} className="w-full px-3 py-2 opacity-60 rounded-lg cursor-not-allowed" disabled />
                <p className="text-xs text-slate-400 mt-1">Due amount updates automatically when saved.</p>
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setEditingPayment(null)} className="px-4 py-2 text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium">Save Changes</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
