'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function createEnrollment(formData: FormData) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: 'Unauthorized' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) return { success: false, message: 'Admin or HR only' }

  // Student Information Group
  const name = (formData.get('student_name') as string)?.trim()
  const phone = (formData.get('mobile_number') as string)?.trim()
  const email = (formData.get('student_email') as string)?.trim() || null
  const blood_group = (formData.get('blood_group') as string)?.trim() || null

  // Guardian Information Group
  const guardian_name = (formData.get('guardian_name') as string)?.trim() || null
  const guardian_phone = (formData.get('guardian_number') as string)?.trim() || null
  const present_address = (formData.get('present_address') as string)?.trim() || null

  // Course, Batch & Payment Details
  const batch_id = formData.get('batch_id') as string
  const course_fee = parseFloat(formData.get('course_fee') as string) || 0
  const paid_amount = parseFloat(formData.get('paid_amount') as string) || 0
  const payment_method = formData.get('payment_method') as string
  const installment_count = parseInt(formData.get('installment_count') as string) || 0
  const reference = (formData.get('reference') as string)?.trim() || 'None'

  // Future Admission
  const rawFuture = formData.get('is_future_admission')
  const is_future_admission = rawFuture === 'on' || rawFuture === 'true'
  const rawFutureDate = (formData.get('future_class_start_date') as string)?.trim() || null
  const future_class_start_date = is_future_admission ? rawFutureDate : null

  if (!name || !phone || !batch_id) {
    return { success: false, message: 'Missing required fields (Student Name, Mobile Number, and Batch are required)' }
  }

  if (is_future_admission && !future_class_start_date) {
    return { success: false, message: 'Please provide the Future Class Start Date for Future Admission.' }
  }

  // Check if student exists by phone
  let student_id = ''
  const { data: existingStudent } = await supabase
    .from('students')
    .select('id')
    .eq('phone', phone)
    .maybeSingle()

  if (existingStudent) {
    student_id = existingStudent.id
    const studentUpdates: Record<string, any> = { name }
    if (email) studentUpdates.email = email
    if (blood_group) studentUpdates.blood_group = blood_group
    if (guardian_name) studentUpdates.guardian_name = guardian_name
    if (guardian_phone) studentUpdates.guardian_phone = guardian_phone
    if (present_address) studentUpdates.present_address = present_address

    const { error: updateStudentErr } = await supabase
      .from('students')
      .update(studentUpdates)
      .eq('id', student_id)
    if (updateStudentErr) {
      return { success: false, message: 'Failed to update existing student record: ' + updateStudentErr.message }
    }
  } else {
    const { data: newStudent, error: createError } = await supabase
      .from('students')
      .insert({
        name,
        phone,
        email,
        blood_group,
        guardian_name,
        guardian_phone,
        present_address
      })
      .select('id')
      .single()
    if (createError) return { success: false, message: 'Failed to create student: ' + createError.message }
    student_id = newStudent.id
  }

  // 1. Create Enrollment
  const { data: enrollment, error: enrollError } = await supabase
    .from('enrollments')
    .insert({
      student_id,
      batch_id,
      course_fee,
      initial_paid_amount: paid_amount,
      paid_amount,
      payment_method,
      reference,
      is_future_admission,
      future_class_start_date
    })
    .select('id')
    .single()

  if (enrollError) {
    if (enrollError.code === '23505') return { success: false, message: 'Student is already enrolled in this batch' }
    return { success: false, message: enrollError.message }
  }

  // 2. Create Installments if applicable
  if (installment_count > 0 && enrollment) {
    const installments = []
    for (let i = 1; i <= installment_count; i++) {
      const amount = parseFloat(formData.get(`inst_amount_${i}`) as string) || 0
      const due_date = formData.get(`inst_date_${i}`) as string
      
      if (amount > 0 && due_date) {
        installments.push({
          enrollment_id: enrollment.id,
          student_id,
          installment_number: i,
          amount,
          due_date,
          status: 'Due'
        })
      }
    }

    if (installments.length > 0) {
      const { error: instError } = await supabase.from('installments').insert(installments)
      if (instError) {
        console.error('Installments Error:', instError.message)
      }
    }
  }

  revalidatePath('/dashboard/enrollments')
  revalidatePath(`/dashboard/admin/batches/${batch_id}`)
  revalidatePath('/dashboard/dues')
  revalidatePath('/dashboard/crm')
  return { success: true }
}

export async function searchEnrollments(batchId: string, studentName: string) {
  try {
    const supabase = await createClient()
    let query = supabase
      .from('enrollments')
      .select(`
        id, status, course_fee, initial_paid_amount, paid_amount, due_amount, payment_method, reference, batch_id, remarks, is_future_admission, future_class_start_date,
        students!inner ( id, name, phone, email, blood_group, guardian_name, guardian_phone, present_address ),
        batches ( id, batch_name )
      `)
      .eq('status', 'Active')
      
    if (batchId) {
      query = query.eq('batch_id', batchId)
    }
    
    if (studentName) {
      query = query.ilike('students.name', `%${studentName}%`)
    }
    
    const { data, error } = await query.limit(50)
    if (error) throw error
    return { success: true, data }
  } catch(e: any) {
    return { success: false, message: e.message }
  }
}
