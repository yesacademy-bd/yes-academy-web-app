-- YES ACADEMY: Assistant Manager Daily & Monthly Performance Reporting System
-- Safe, additive migration. Does not modify existing tables or roles.

-- 1. CSO Master Table
CREATE TABLE IF NOT EXISTS cso_master (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  employee_code TEXT,
  branch_name TEXT NOT NULL DEFAULT 'Main Branch',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cso_master_active ON cso_master(is_active);
CREATE INDEX IF NOT EXISTS idx_cso_master_branch ON cso_master(branch_name);

-- 2. Assistant Manager Daily Reports Table
CREATE TABLE IF NOT EXISTS assistant_manager_daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL,
  reporting_month INTEGER NOT NULL CHECK (reporting_month BETWEEN 1 AND 12),
  reporting_year INTEGER NOT NULL CHECK (reporting_year >= 2020),
  reporting_period TEXT NOT NULL CHECK (reporting_period IN ('morning', 'afternoon', 'evening')),
  assistant_manager_id UUID NOT NULL REFERENCES profiles(id),
  assistant_manager_name TEXT NOT NULL,
  branch_name TEXT NOT NULL DEFAULT 'Main Branch',
  pte_admission_count INTEGER NOT NULL DEFAULT 0 CHECK (pte_admission_count >= 0),
  pte_admission_description TEXT NOT NULL DEFAULT '',
  ielts_admission_count INTEGER NOT NULL DEFAULT 0 CHECK (ielts_admission_count >= 0),
  ielts_admission_description TEXT NOT NULL DEFAULT '',
  walk_in_count INTEGER NOT NULL DEFAULT 0 CHECK (walk_in_count >= 0),
  walk_in_description TEXT NOT NULL DEFAULT '',
  operational_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
  submitted_at TIMESTAMPTZ,
  corrected_by UUID REFERENCES profiles(id),
  corrected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_am_daily_report_period UNIQUE (report_date, reporting_period, branch_name)
);

CREATE INDEX IF NOT EXISTS idx_am_daily_reports_month_year ON assistant_manager_daily_reports(reporting_year, reporting_month);
CREATE INDEX IF NOT EXISTS idx_am_daily_reports_date ON assistant_manager_daily_reports(report_date);
CREATE INDEX IF NOT EXISTS idx_am_daily_reports_branch ON assistant_manager_daily_reports(branch_name);

-- 3. Assistant Manager CSO Entries Table
CREATE TABLE IF NOT EXISTS assistant_manager_cso_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_report_id UUID NOT NULL REFERENCES assistant_manager_daily_reports(id) ON DELETE CASCADE,
  cso_id UUID NOT NULL REFERENCES cso_master(id) ON DELETE RESTRICT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  total_calls INTEGER NOT NULL DEFAULT 0 CHECK (total_calls >= 0),
  answered_calls INTEGER NOT NULL DEFAULT 0 CHECK (answered_calls >= 0 AND answered_calls <= total_calls),
  follow_up_calls INTEGER NOT NULL DEFAULT 0 CHECK (follow_up_calls >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_am_cso_entry_per_period UNIQUE (daily_report_id, cso_id)
);

CREATE INDEX IF NOT EXISTS idx_am_cso_entries_report ON assistant_manager_cso_entries(daily_report_id);
CREATE INDEX IF NOT EXISTS idx_am_cso_entries_cso ON assistant_manager_cso_entries(cso_id);

-- 4. Assistant Manager Monthly Observations Table
CREATE TABLE IF NOT EXISTS assistant_manager_monthly_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporting_month INTEGER NOT NULL CHECK (reporting_month BETWEEN 1 AND 12),
  reporting_year INTEGER NOT NULL CHECK (reporting_year >= 2020),
  branch_name TEXT NOT NULL DEFAULT 'Main Branch',
  assistant_manager_id UUID REFERENCES profiles(id),
  major_achievements TEXT NOT NULL DEFAULT '',
  operational_challenges TEXT NOT NULL DEFAULT '',
  cso_observations TEXT NOT NULL DEFAULT '',
  admission_observations TEXT NOT NULL DEFAULT '',
  walk_in_observations TEXT NOT NULL DEFAULT '',
  improvement_areas TEXT NOT NULL DEFAULT '',
  next_month_recommendations TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_am_monthly_obs UNIQUE (reporting_month, reporting_year, branch_name)
);

CREATE INDEX IF NOT EXISTS idx_am_monthly_obs_month_year ON assistant_manager_monthly_observations(reporting_year, reporting_month);

-- 5. Updated_at Trigger Function
CREATE OR REPLACE FUNCTION set_am_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cso_master_updated_at ON cso_master;
CREATE TRIGGER trg_cso_master_updated_at
  BEFORE UPDATE ON cso_master
  FOR EACH ROW EXECUTE FUNCTION set_am_updated_at();

DROP TRIGGER IF EXISTS trg_am_daily_reports_updated_at ON assistant_manager_daily_reports;
CREATE TRIGGER trg_am_daily_reports_updated_at
  BEFORE UPDATE ON assistant_manager_daily_reports
  FOR EACH ROW EXECUTE FUNCTION set_am_updated_at();

DROP TRIGGER IF EXISTS trg_am_cso_entries_updated_at ON assistant_manager_cso_entries;
CREATE TRIGGER trg_am_cso_entries_updated_at
  BEFORE UPDATE ON assistant_manager_cso_entries
  FOR EACH ROW EXECUTE FUNCTION set_am_updated_at();

DROP TRIGGER IF EXISTS trg_am_monthly_obs_updated_at ON assistant_manager_monthly_observations;
CREATE TRIGGER trg_am_monthly_obs_updated_at
  BEFORE UPDATE ON assistant_manager_monthly_observations
  FOR EACH ROW EXECUTE FUNCTION set_am_updated_at();

-- 6. Row Level Security (RLS)
ALTER TABLE cso_master ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_manager_daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_manager_cso_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_manager_monthly_observations ENABLE ROW LEVEL SECURITY;

-- Helper check: Admin, HR, BDM roles
-- CSO Master Policies
DROP POLICY IF EXISTS "Management and Admin can view CSOs" ON cso_master;
CREATE POLICY "Management and Admin can view CSOs" ON cso_master
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "Management and Admin can manage CSOs" ON cso_master;
CREATE POLICY "Management and Admin can manage CSOs" ON cso_master
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

-- Daily Reports Policies
DROP POLICY IF EXISTS "Management and Admin can view daily reports" ON assistant_manager_daily_reports;
CREATE POLICY "Management and Admin can view daily reports" ON assistant_manager_daily_reports
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "Management and Admin can insert daily reports" ON assistant_manager_daily_reports;
CREATE POLICY "Management and Admin can insert daily reports" ON assistant_manager_daily_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "Drafts editable by Admin, all reports editable by HR/BDM" ON assistant_manager_daily_reports;
CREATE POLICY "Drafts editable by Admin, all reports editable by HR/BDM" ON assistant_manager_daily_reports
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (
        profiles.role IN ('HR', 'BDM')
        OR (profiles.role = 'Admin' AND assistant_manager_daily_reports.status = 'draft')
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "HR and BDM can delete daily reports" ON assistant_manager_daily_reports;
CREATE POLICY "HR and BDM can delete daily reports" ON assistant_manager_daily_reports
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('HR', 'BDM')
    )
  );

-- CSO Entries Policies (tied to parent daily report permissions)
DROP POLICY IF EXISTS "Management and Admin can view CSO entries" ON assistant_manager_cso_entries;
CREATE POLICY "Management and Admin can view CSO entries" ON assistant_manager_cso_entries
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "Management and Admin can manage CSO entries on editable reports" ON assistant_manager_cso_entries;
CREATE POLICY "Management and Admin can manage CSO entries on editable reports" ON assistant_manager_cso_entries
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      JOIN assistant_manager_daily_reports dr ON dr.id = assistant_manager_cso_entries.daily_report_id
      WHERE profiles.id = auth.uid()
      AND (
        profiles.role IN ('HR', 'BDM')
        OR (profiles.role = 'Admin' AND dr.status = 'draft')
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      JOIN assistant_manager_daily_reports dr ON dr.id = assistant_manager_cso_entries.daily_report_id
      WHERE profiles.id = auth.uid()
      AND (
        profiles.role IN ('HR', 'BDM')
        OR (profiles.role = 'Admin' AND dr.status = 'draft')
      )
    )
  );

-- Monthly Observations Policies
DROP POLICY IF EXISTS "Management and Admin can view monthly observations" ON assistant_manager_monthly_observations;
CREATE POLICY "Management and Admin can view monthly observations" ON assistant_manager_monthly_observations
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );

DROP POLICY IF EXISTS "Management and Admin can manage monthly observations" ON assistant_manager_monthly_observations;
CREATE POLICY "Management and Admin can manage monthly observations" ON assistant_manager_monthly_observations
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('Admin', 'HR', 'BDM')
    )
  );
