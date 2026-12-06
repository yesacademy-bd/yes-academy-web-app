'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { UserPlus, Calendar, Users, User, ChevronLeft, ChevronRight } from 'lucide-react'
import { createEnrollment } from './actions'
import GlobalLoader from '@/components/GlobalLoader'
import StudentDatabaseFilter from '@/components/enrollments/StudentDatabaseFilter'

type EnrollmentClientProps = {
  courses: any[]
  batches: any[]
  teachers: any[]
  recentEnrollments: any[]
  totalCount: number
  currentPage: number
}

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export default function EnrollmentClient({ courses, batches, teachers, recentEnrollments, totalCount, currentPage }: EnrollmentClientProps) {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPaginating, setIsPaginating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const [selectedCourse, setSelectedCourse] = useState('')
  const [selectedTeacherForm, setSelectedTeacherForm] = useState('All')
  const [installmentCount, setInstallmentCount] = useState(0)
  const [isFutureAdmission, setIsFutureAdmission] = useState(false)

  useEffect(() => { setIsPaginating(false) }, [currentPage])

  const handlePagination = (page: number) => {
    setIsPaginating(true)
    router.push(`?page=${page}`)
  }

  const filteredFormBatches = batches.filter(b => {
    let match = true
    if (selectedCourse) match = match && b.course_id?.toString() === selectedCourse
    if (selectedTeacherForm !== 'All') match = match && b.teacher_id === selectedTeacherForm
    return match
  })

  const handleEnroll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    
    const formData = new FormData(e.currentTarget)
    const res = await createEnrollment(formData)
    
    if (res.success) {
      alert('Enrollment created successfully!')
      window.location.reload()
    } else {
      setError(res.message || 'Failed to enroll student')
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {(isSubmitting || isPaginating) && <GlobalLoader />}

      {/* Enrollment Form */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-5 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-blue-600" /> New Student Enrollment
        </h2>
        
        {error && <div className="mb-4 p-3 bg-red-500/20 border border-red-400/50 text-red-200 rounded-lg text-sm font-medium">{error}</div>}

        <form onSubmit={handleEnroll} className="space-y-6">
          {/* 1. Student Information Group */}
          <fieldset className="bg-gray-50 p-4 sm:p-5 rounded-xl border border-gray-200 space-y-4">
            <legend className="px-2 text-sm font-bold text-gray-900 flex items-center gap-2 uppercase tracking-wider">
              <User className="w-4 h-4 text-sky-400" /> Student Information
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Student Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  name="student_name"
                  required
                  placeholder="Enter full name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Mobile Number <span className="text-red-400">*</span>
                </label>
                <input
                  type="tel"
                  name="mobile_number"
                  required
                  placeholder="e.g. 017XXXXXXXX"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  name="student_email"
                  placeholder="student@example.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
                <select
                  name="blood_group"
                  defaultValue=""
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                >
                  <option value="">Select Blood Group...</option>
                  {BLOOD_GROUPS.map(bg => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          {/* 2. Guardian Information Group */}
          <fieldset className="bg-gray-50 p-4 sm:p-5 rounded-xl border border-gray-200 space-y-4">
            <legend className="px-2 text-sm font-bold text-gray-900 flex items-center gap-2 uppercase tracking-wider">
              <Users className="w-4 h-4 text-emerald-400" /> Guardian Information
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Guardian Name</label>
                <input
                  type="text"
                  name="guardian_name"
                  placeholder="Enter guardian full name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  name="guardian_number"
                  placeholder="e.g. 018XXXXXXXX"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Present Address</label>
                <input
                  type="text"
                  name="present_address"
                  placeholder="House, Road, Area, City"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
            </div>
          </fieldset>

          {/* 3. Course, Batch & Payment Details */}
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Course Filter (Optional)</label>
                <select
                  name="course_id"
                  value={selectedCourse}
                  onChange={e => setSelectedCourse(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                >
                  <option value="">All Courses</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Teacher Filter (Optional)</label>
                <select
                  value={selectedTeacherForm}
                  onChange={e => setSelectedTeacherForm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                >
                  <option value="All">All Teachers</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.display_name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Batch Number <span className="text-red-400">*</span>
                </label>
                <select
                  name="batch_id"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                >
                  <option value="">Select Batch...</option>
                  {filteredFormBatches.map(b => <option key={b.id} value={b.id}>{b.batch_name}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Total Course Fee <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  name="course_fee"
                  min="0"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Initial Paid Amount <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  name="paid_amount"
                  min="0"
                  defaultValue="0"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Payment Method <span className="text-red-400">*</span>
                </label>
                <select
                  name="payment_method"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                >
                  <option value="Cash">Cash</option>
                  <option value="bKash">bKash</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference (Optional)</label>
                <input
                  type="text"
                  name="reference"
                  placeholder="e.g. John Doe, Facebook"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Installment Plan</label>
                <select 
                  name="installment_count" 
                  value={installmentCount} 
                  onChange={e => setInstallmentCount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                >
                  <option value="0">No Installments (Full Payment)</option>
                  <option value="1">1 Installment</option>
                  <option value="2">2 Installments</option>
                  <option value="3">3 Installments</option>
                </select>
              </div>
            </div>
          </div>

          {/* 4. Future Admission Option */}
          <div className="bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-3">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                name="is_future_admission"
                checked={isFutureAdmission}
                onChange={e => setIsFutureAdmission(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-500 cursor-pointer"
              />
              <span className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-300" /> Future Admission
              </span>
            </label>

            {isFutureAdmission && (
              <div className="max-w-xs pt-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Future Class Start Date <span className="text-red-400">*</span>
                </label>
                <input
                  type="date"
                  name="future_class_start_date"
                  required={isFutureAdmission}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
                />
              </div>
            )}
          </div>

          {/* Installments Config */}
          {installmentCount > 0 && (
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
              <h4 className="font-semibold text-gray-700 mb-3 text-sm">Installment Schedule</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {Array.from({ length: installmentCount }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <label className="block text-xs font-medium text-gray-600">Inst {i + 1} Amount</label>
                    <input type="number" min="0" name={`inst_amount_${i+1}`} required className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500" />
                    <label className="block text-xs font-medium text-gray-600">Inst {i + 1} Date</label>
                    <input type="date" name={`inst_date_${i+1}`} required className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-blue-500" />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button type="submit" disabled={isSubmitting} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg font-medium transition-colors disabled:opacity-50">
              {isSubmitting ? 'Saving...' : 'Complete Enrollment'}
            </button>
          </div>
        </form>
      </div>

      <StudentDatabaseFilter batches={batches} courses={courses} />

      {/* Recent Enrollments Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mt-8">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h2 className="text-lg font-bold text-gray-900">Recent Enrollments</h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-semibold">
                <th className="p-4">Student</th>
                <th className="p-4">Guardian</th>
                <th className="p-4">Batch</th>
                <th className="p-4">Enrolled At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {recentEnrollments.map((e) => {
                const st = e.students as any
                return (
                  <tr key={e.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium text-gray-900">{st?.name}</p>
                        {st?.blood_group && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-red-500/20 text-red-200 border border-red-400/30">
                            {st.blood_group}
                          </span>
                        )}
                        {e.is_future_admission && (
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30">
                            Future Start: {e.future_class_start_date ? new Date(e.future_class_start_date).toLocaleDateString('en-GB') : 'TBD'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{st?.phone}{st?.email ? ` • ${st.email}` : ''}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-gray-900">{st?.guardian_name || '-'}</p>
                      <p className="text-xs text-gray-500">{st?.guardian_phone || ''}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-sm font-medium text-gray-700">{(e.batches as any)?.batch_name}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-gray-500">{new Date(e.enrolled_at).toLocaleDateString('en-GB')}</p>
                    </td>
                  </tr>
                )
              })}
              {recentEnrollments.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-gray-500">
                    No enrollments found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Controls */}
        <div className="p-4 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Showing <span className="font-medium">{totalCount === 0 ? 0 : (currentPage - 1) * 50 + 1}</span> to <span className="font-medium">{Math.min(currentPage * 50, totalCount)}</span> of <span className="font-medium">{totalCount}</span> results
          </p>
          <div className="flex gap-2">
            <button 
              onClick={() => handlePagination(currentPage - 1)}
              disabled={currentPage <= 1 || isPaginating}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>
            <button 
              onClick={() => handlePagination(currentPage + 1)}
              disabled={currentPage * 50 >= totalCount || isPaginating}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
