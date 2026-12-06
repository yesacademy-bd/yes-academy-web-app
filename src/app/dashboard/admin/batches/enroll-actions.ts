'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function enrollStudent(batchId: string, formData: FormData) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: 'Unauthorized' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) return { success: false, message: 'Admin or HR only' }

  const system_id = (formData.get('system_id') as string)?.trim() || null
  const name = (formData.get('name') as string)?.trim()
  const phone = (formData.get('phone') as string)?.trim()
  const email = (formData.get('email') as string)?.trim() || null
  const blood_group = (formData.get('blood_group') as string)?.trim() || null
  const guardian_name = (formData.get('guardian_name') as string)?.trim() || null
  const guardian_phone = (formData.get('guardian_phone') as string)?.trim() || null
  const present_address = (formData.get('present_address') as string)?.trim() || null

  const reference = (formData.get('reference') as string)?.trim() || null
  const payment_method = (formData.get('payment_method') as string)?.trim() || 'Cash'
  const course_fee = parseFloat(formData.get('course_fee') as string) || 0
  const paid_amount = parseFloat(formData.get('paid_amount') as string) || 0
  const rawFuture = formData.get('is_future_admission')
  const is_future_admission = rawFuture === 'on' || rawFuture === 'true'
  const future_class_start_date = is_future_admission
    ? ((formData.get('future_class_start_date') as string)?.trim() || null)
    : null

  if (!name) return { success: false, message: 'Student Name is required' }

  // 1. Find or create student
  let studentId: string | null = null
  if (system_id) {
    const { data: existingStudent } = await supabase.from('students').select('id').eq('system_id', system_id).maybeSingle()
    if (existingStudent) {
      studentId = existingStudent.id
    }
  }

  if (!studentId && phone) {
    const { data: existingByPhone } = await supabase.from('students').select('id').eq('phone', phone).maybeSingle()
    if (existingByPhone) {
      studentId = existingByPhone.id
    }
  }

  if (!studentId) {
    const { data: newStudent, error: createError } = await supabase
      .from('students')
      .insert({
        system_id,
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
    if (createError) return { success: false, message: createError.message }
    studentId = newStudent.id
  }

  // 2. Insert enrollment
  if (!studentId) return { success: false, message: 'Failed to resolve student' }
  const { error: enrollError } = await supabase
    .from('enrollments')
    .insert({ 
      batch_id: batchId, 
      student_id: studentId,
      course_fee,
      initial_paid_amount: paid_amount,
      paid_amount,
      payment_method,
      reference,
      is_future_admission,
      future_class_start_date
    })

  if (enrollError) {
    if (enrollError.code === '23505') return { success: false, message: 'Student is already enrolled in this batch' }
    return { success: false, message: enrollError.message }
  }

  revalidatePath(`/dashboard/admin/batches/${batchId}`)
  return { success: true, message: 'Student enrolled successfully' }
}

export async function removeEnrollment(batchId: string, studentId: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: 'Unauthorized' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) return { success: false, message: 'Admin or HR only' }

  const { error } = await supabase
    .from('enrollments')
    .delete()
    .match({ batch_id: batchId, student_id: studentId })

  if (error) return { success: false, message: error.message }

  revalidatePath(`/dashboard/admin/batches/${batchId}`)
  return { success: true, message: 'Student removed from batch' }
}

export async function updatePortalAssigned(enrollmentId: string, assigned: boolean, batchId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) return { success: false }
  
  const { error } = await supabase.from('enrollments').update({ portal_assigned: assigned }).eq('id', enrollmentId)
  if (error) return { success: false, message: error.message }
  revalidatePath(`/dashboard/admin/batches/${batchId}`)
  return { success: true }
}

export async function updateEnrollmentPayment(enrollmentId: string, courseFee: number, paidAmount: number, batchId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) return { success: false }
  
  const { error } = await supabase.from('enrollments').update({ 
    course_fee: courseFee,
    paid_amount: paidAmount
  }).eq('id', enrollmentId)
  
  if (error) return { success: false, message: error.message }
  revalidatePath(`/dashboard/admin/batches/${batchId}`)
  return { success: true }
}

export async function cancelEnrollment(enrollmentId: string, remarks: string, batchId: string, refundAmount: number = 0, studentName: string = '') {
  try {
    const adminClient = createAdminClient()
    const { error } = await adminClient
      .from('enrollments')
      .update({ status: 'Cancelled', remarks })
      .eq('id', enrollmentId)
      
    if (error) return { success: false, message: error.message }
    
    // Process Refund Expense if greater than 0
    if (refundAmount > 0) {
      const { error: expError } = await adminClient
        .from('expenses')
        .insert({
          date: new Date().toISOString().split('T')[0],
          category: 'Refund',
          description: `Refunded Admission - ${studentName}`,
          amount: refundAmount,
          payment_method: 'Cash'
        })
      if (expError) console.error('Refund Expense Error:', expError)
    }

    revalidatePath(`/dashboard/admin/batches/${batchId}`)
    revalidatePath(`/dashboard/enrollments`)
    revalidatePath(`/dashboard/crm`)
    return { success: true }
  } catch(e: any) {
    return { success: false, message: e.message }
  }
}

export async function switchEnrollment(oldEnrollmentId: string, newBatchId: string, remarks: string, currentBatchId: string) {
  try {
    const adminClient = createAdminClient()
    
    // 1. Fetch old enrollment
    const { data: oldData, error: fetchErr } = await adminClient
      .from('enrollments')
      .select('*')
      .eq('id', oldEnrollmentId)
      .single()
      
    if (fetchErr) return { success: false, message: fetchErr.message }
    
    // 2. Clone to new batch
    const { error: insertErr } = await adminClient
      .from('enrollments')
      .insert({
        student_id: oldData.student_id,
        batch_id: newBatchId,
        course_fee: oldData.course_fee,
        initial_paid_amount: oldData.initial_paid_amount ?? oldData.paid_amount,
        paid_amount: oldData.paid_amount,
        // due_amount is a generated column and cannot be explicitly inserted
        payment_method: oldData.payment_method,
        reference: oldData.reference,
        is_future_admission: oldData.is_future_admission ?? false,
        future_class_start_date: oldData.future_class_start_date ?? null,
        status: 'Active'
      })
      .select()
      .single()
      
    if (insertErr) return { success: false, message: insertErr.message }
    
    // 3. Mark old as switched
    const { error: updateErr } = await adminClient
      .from('enrollments')
      .update({ status: 'Switched', remarks })
      .eq('id', oldEnrollmentId)
      
    if (updateErr) return { success: false, message: updateErr.message }
    
    revalidatePath(`/dashboard/admin/batches/${currentBatchId}`)
    revalidatePath(`/dashboard/admin/batches/${newBatchId}`)
    revalidatePath(`/dashboard/enrollments`)
    return { success: true }
  } catch(e: any) {
    return { success: false, message: e.message }
  }
}

export async function updateEnrollmentAndStudent(batchId: string, studentId: string, enrollmentId: string, formData: FormData) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, message: 'Unauthorized' }
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!['Admin', 'HR', 'BDM'].includes(profile?.role || '')) return { success: false, message: 'Admin or HR only' }

  // Student fields
  const system_id = (formData.get('system_id') as string)?.trim() || null
  const name = (formData.get('name') as string)?.trim()
  const phone = (formData.get('phone') as string)?.trim()
  const email = (formData.get('email') as string)?.trim() || null
  const blood_group = (formData.get('blood_group') as string)?.trim() || null
  const guardian_name = (formData.get('guardian_name') as string)?.trim() || null
  const guardian_phone = (formData.get('guardian_phone') as string)?.trim() || null
  const present_address = (formData.get('present_address') as string)?.trim() || null

  // Enrollment fields
  const reference = (formData.get('reference') as string)?.trim() || null
  const payment_method = (formData.get('payment_method') as string)?.trim() || 'Cash'
  const course_fee = parseFloat(formData.get('course_fee') as string) || 0
  const initial_paid_amount = parseFloat(formData.get('initial_paid_amount') as string) || 0
  const paid_amount = parseFloat(formData.get('paid_amount') as string) || 0

  const rawFuture = formData.get('is_future_admission')
  const is_future_admission = rawFuture === 'on' || rawFuture === 'true'
  const rawFutureDate = (formData.get('future_class_start_date') as string)?.trim() || null
  const future_class_start_date = is_future_admission ? rawFutureDate : null

  if (!name) return { success: false, message: 'Student Name is required' }
  if (is_future_admission && !future_class_start_date) {
    return { success: false, message: 'Future Class Start Date is required when Future Admission is checked' }
  }

  // Update student table
  const { error: studentError } = await supabase
    .from('students')
    .update({
      system_id,
      name,
      phone,
      email,
      blood_group,
      guardian_name,
      guardian_phone,
      present_address
    })
    .eq('id', studentId)

  if (studentError) {
    if (studentError.code === '23505') return { success: false, message: 'Student ID already exists' }
    return { success: false, message: studentError.message }
  }

  // Update enrollment table
  const { error: enrollError } = await supabase
    .from('enrollments')
    .update({
      course_fee,
      initial_paid_amount,
      paid_amount,
      payment_method,
      reference,
      is_future_admission,
      future_class_start_date
    })
    .eq('id', enrollmentId)

  if (enrollError) return { success: false, message: enrollError.message }

  revalidatePath(`/dashboard/admin/batches/${batchId}`)
  revalidatePath(`/dashboard/enrollments`)
  revalidatePath(`/dashboard/dues`)
  return { success: true, message: 'Student details updated successfully' }
}
