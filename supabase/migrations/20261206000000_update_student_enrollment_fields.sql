-- Add Student & Guardian extended fields to students table
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS blood_group TEXT,
  ADD COLUMN IF NOT EXISTS guardian_name TEXT,
  ADD COLUMN IF NOT EXISTS present_address TEXT;

-- Add Initial Payment and Future Admission fields to enrollments table
ALTER TABLE enrollments
  ADD COLUMN IF NOT EXISTS initial_paid_amount NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_future_admission BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS future_class_start_date DATE;

-- Backfill initial_paid_amount for existing enrollments where it is 0 but paid_amount > 0
-- Subtracting any recorded subsequent payment_history entries if payment_history table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'payment_history'
  ) THEN
    UPDATE enrollments e
    SET initial_paid_amount = GREATEST(
      0,
      COALESCE(e.paid_amount, 0) - COALESCE((
        SELECT SUM(ph.amount_paid)
        FROM payment_history ph
        WHERE ph.record_id = e.id
      ), 0)
    )
    WHERE COALESCE(e.initial_paid_amount, 0) = 0 AND COALESCE(e.paid_amount, 0) > 0;
  ELSE
    UPDATE enrollments
    SET initial_paid_amount = COALESCE(paid_amount, 0)
    WHERE COALESCE(initial_paid_amount, 0) = 0 AND COALESCE(paid_amount, 0) > 0;
  END IF;
END $$;

-- Ensure Admin, HR, and BDM roles can manage students, enrollments, and installments
DROP POLICY IF EXISTS "BDM can manage students" ON students;
CREATE POLICY "BDM can manage students" ON students
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "BDM can manage enrollments" ON enrollments;
CREATE POLICY "BDM can manage enrollments" ON enrollments
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid() AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );
