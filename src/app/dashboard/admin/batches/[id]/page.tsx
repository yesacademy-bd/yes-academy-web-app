import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import BatchForm from '@/components/batches/BatchForm'
import EnrollmentManager from '@/components/batches/EnrollmentManager'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default async function EditBatchPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { id } = await params

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Check Admin, HR, or BDM role
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) {
    return <div className="text-red-500 font-medium">Access Denied. Admin or HR only</div>
  }

  // Fetch reference data and existing batch
  const [coursesRes, teachersRes, roomsRes, settingsRes, batchRes, enrollmentsRes] = await Promise.all([
    supabase.from('courses').select('*').order('family'),
    supabase.from('profiles').select('id, display_name').eq('role', 'Faculty').eq('is_suspended', false).order('display_name'),
    supabase.from('rooms').select('*').order('name'),
    supabase.from('settings').select('*').eq('id', 1).single(),
    supabase.from('batches').select('*').eq('id', id).single(),
    supabase.from('enrollments').select('*, students(*), installments(*)').eq('batch_id', id)
  ])

  const enrollmentIds = enrollmentsRes?.data?.map((e: any) => e.id) || []
  const { data: paymentHistoryData } = enrollmentIds.length > 0
    ? await supabase
        .from('payment_history')
        .select('*')
        .in('record_id', enrollmentIds)
        .order('payment_date', { ascending: false })
    : { data: [] }

  const students = enrollmentsRes?.data?.map((e: any) => ({
    ...e.students,
    enrollment_data: {
      id: e.id,
      enrolled_at: e.enrolled_at,
      course_fee: e.course_fee,
      initial_paid_amount: e.initial_paid_amount,
      paid_amount: e.paid_amount,
      due_amount: e.due_amount,
      reference: e.reference,
      payment_method: e.payment_method,
      portal_assigned: e.portal_assigned,
      status: e.status || 'Active',
      remarks: e.remarks,
      is_future_admission: e.is_future_admission || false,
      future_class_start_date: e.future_class_start_date || null,
      installments: (e.installments || []).sort((a: any, b: any) => (a.installment_number || 0) - (b.installment_number || 0)),
      payment_history: paymentHistoryData?.filter((h: any) => h.record_id === e.id) || []
    }
  })).filter((s: any) => s.id) || []

  if (batchRes.error || !batchRes.data) {
    return (
      <div className="text-red-500 p-8">
        <h2 className="font-bold text-xl">Batch not found or error occurred</h2>
        <pre className="mt-4 bg-gray-100 p-4 rounded text-sm overflow-auto">
          {JSON.stringify(batchRes.error || 'No batch data returned', null, 2)}
        </pre>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/admin/batches" className="p-2 hover:bg-gray-100 rounded-full transition-colors">
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </Link>
        <h1 className="text-2xl font-bold text-gray-900">Edit Batch</h1>
      </div>
      
      <BatchForm 
        initialData={batchRes.data}
        courses={coursesRes.data || []}
        teachers={teachersRes.data || []}
        rooms={roomsRes.data || []}
        settings={settingsRes.data}
        userRole={profile?.role}
      />

      <EnrollmentManager batchId={id} students={students} />
    </div>
  )
}
