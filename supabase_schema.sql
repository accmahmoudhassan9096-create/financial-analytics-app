-- ========================================================
-- جدول العمليات والحركات المالية اليومية وإدارة الصلاحيات (Supabase PostgreSQL)
-- انسخ هذا الكود والصقه في SQL Editor داخل لوحة تحكم Supabase ثم اضغط Run
-- ========================================================

-- 1. جدول العمليات والحركات المالية
CREATE TABLE IF NOT EXISTS financial_transactions (
    id BIGSERIAL PRIMARY KEY,
    voucher_no VARCHAR(50),                     -- رقم السند
    branch_name VARCHAR(150),                   -- اسم الفرع
    branch_seq VARCHAR(50),                     -- تسلسل الفرع
    txn_date TIMESTAMPTZ,                       -- التاريخ والوقت
    customer_id VARCHAR(50),                    -- هوية العميل
    customer_name VARCHAR(255),                 -- اسم العميل
    plate_number VARCHAR(50),                   -- رقم اللوحة
    action_type VARCHAR(100),                   -- نوع الحركة (تمديد، مقدم، تصفية، خصم...)
    operation_type VARCHAR(100),                -- نوع العملية (إيداع مدى، تحويل، كاش...)
    financial_type VARCHAR(50),                 -- إيرادات / مصروفات
    inflow NUMERIC(15, 2) DEFAULT 0.00,         -- مقبوضات (قبض)
    outflow NUMERIC(15, 2) DEFAULT 0.00,        -- مدفوعات (صرف)
    discount_amount NUMERIC(15, 2) DEFAULT 0.00,-- مبلغ الخصم المستخرج
    handover_amount NUMERIC(15, 2) DEFAULT 0.00,-- كاش مسلم للمشرفين
    contract_no VARCHAR(50),                    -- رقم العقد
    payment_method VARCHAR(100),                -- طريقة الدفع القياسية
    from_account VARCHAR(100),                  -- من حساب (الصندوق، الراجحي...)
    created_by VARCHAR(255),                    -- الموظف (أضيف بواسطة)
    notes TEXT,                                 -- البيان والتفاصيل
    sheet_date DATE DEFAULT CURRENT_DATE,       -- تاريخ الشيت
    uploaded_at TIMESTAMPTZ DEFAULT NOW()       -- تاريخ ووقت الرفع للقاعدة
);

-- فهارس لتحسين سرعة الاستعلامات والبحث
CREATE INDEX IF NOT EXISTS idx_txn_date ON financial_transactions (txn_date);
CREATE INDEX IF NOT EXISTS idx_branch ON financial_transactions (branch_name);
CREATE INDEX IF NOT EXISTS idx_plate ON financial_transactions (plate_number);
CREATE INDEX IF NOT EXISTS idx_contract ON financial_transactions (contract_no);
CREATE INDEX IF NOT EXISTS idx_sheet_date ON financial_transactions (sheet_date);

-- ========================================================
-- 2. جدول ملفات المستخدمين والصلاحيات (User Profiles & Roles)
-- ========================================================
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'auditor', 'operations', 'viewer')),
    allowed_branch VARCHAR(150),                -- في حال تقييد المستخدم بفرع محدد (NULL يعني جميع الفروع)
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_role ON user_profiles (role);
CREATE INDEX IF NOT EXISTS idx_user_branch ON user_profiles (allowed_branch);

-- دالة مساعدة لجلب دور المستخدم الحالي
CREATE OR REPLACE FUNCTION get_current_user_role()
RETURNS VARCHAR AS $$
DECLARE
    v_role VARCHAR;
BEGIN
    SELECT role INTO v_role FROM user_profiles WHERE id = auth.uid();
    RETURN COALESCE(v_role, 'viewer');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- دالة مساعدة لجلب الفرع المقيد به المستخدم الحالي
CREATE OR REPLACE FUNCTION get_current_user_branch()
RETURNS VARCHAR AS $$
DECLARE
    v_branch VARCHAR;
BEGIN
    SELECT allowed_branch INTO v_branch FROM user_profiles WHERE id = auth.uid();
    RETURN v_branch;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- تريجر لإنشاء بروفايل مستخدم تلقائياً عند التسجيل في auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_profiles (id, email, full_name, role, is_active)
    VALUES (
        new.id,
        new.email,
        COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
        COALESCE(new.raw_user_meta_data->>'role', 'viewer'),
        TRUE
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = COALESCE(EXCLUDED.full_name, public.user_profiles.full_name);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ========================================================
-- 3. تفعيل وإعداد سياسات الأمان المتقدمة (Row Level Security - RLS)
-- ========================================================

-- تفعيل RLS على جدول العمليات المالية
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;

-- حذف السياسات القديمة إن وجدت
DROP POLICY IF EXISTS "Allow public read and insert" ON financial_transactions;
DROP POLICY IF EXISTS "Admin Full Access Transactions" ON financial_transactions;
DROP POLICY IF EXISTS "Auditor Insert and Read Transactions" ON financial_transactions;
DROP POLICY IF EXISTS "Operations and Viewer Read Transactions" ON financial_transactions;
DROP POLICY IF EXISTS "Public Fallback Policy" ON financial_transactions;

-- السياسة 1: وصول كامل لمدير النظام (Admin)
CREATE POLICY "Admin Full Access Transactions"
ON financial_transactions
FOR ALL
TO authenticated
USING (
    get_current_user_role() = 'admin'
)
WITH CHECK (
    get_current_user_role() = 'admin'
);

-- السياسة 2أ: قراءة الحركات للمدير المالي (Auditor)
DROP POLICY IF EXISTS "Auditor Read Transactions" ON financial_transactions;
CREATE POLICY "Auditor Read Transactions"
ON financial_transactions
FOR SELECT
TO authenticated
USING (
    get_current_user_role() = 'auditor'
);

-- السياسة 2ب: إضافة الحركات للمدير المالي فقط (بدون تعديل أو حذف)
DROP POLICY IF EXISTS "Auditor Insert Transactions" ON financial_transactions;
CREATE POLICY "Auditor Insert Transactions"
ON financial_transactions
FOR INSERT
TO authenticated
WITH CHECK (
    get_current_user_role() = 'auditor'
);

-- السياسة 3: قراءة لمدير التشغيل ومشرف الفرع (مقيد بالفرع إذا كان محدداً)
CREATE POLICY "Operations and Viewer Read Transactions"
ON financial_transactions
FOR SELECT
TO authenticated
USING (
    get_current_user_role() IN ('operations', 'viewer')
    AND (
        get_current_user_branch() IS NULL
        OR branch_name = get_current_user_branch()
    )
);

-- السياسة 4: اتشالت سياسة anon المفتوحة (كانت FOR ALL بـ USING(true)).
-- المنظومة الآن مقفولة على المستخدمين المسجلين فقط، والـ DROP موجود في أعلى القسم.

-- تفعيل RLS على جدول ملفات المستخدمين والصلاحيات
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own profile" ON user_profiles;
DROP POLICY IF EXISTS "Admin can manage all profiles" ON user_profiles;
DROP POLICY IF EXISTS "Public can read profiles" ON user_profiles;

CREATE POLICY "Users can read own profile"
ON user_profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Admin can manage all profiles"
ON user_profiles
FOR ALL
TO authenticated
USING (get_current_user_role() = 'admin')
WITH CHECK (get_current_user_role() = 'admin');

-- ملاحظة: سياسة قراءة البروفايلات للـ anon اتشالت (كانت تسمح لأي زائر بقراءة كل بيانات المستخدمين).

-- ========================================================
-- 4. سجل التدقيق (Audit Log)
-- ========================================================
CREATE TABLE IF NOT EXISTS audit_log (
    id BIGSERIAL PRIMARY KEY,
    actor UUID DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log (created_at DESC);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Audit admin read" ON audit_log;
CREATE POLICY "Audit admin read"
ON audit_log
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin');

DROP POLICY IF EXISTS "Audit authenticated insert" ON audit_log;
CREATE POLICY "Audit authenticated insert"
ON audit_log
FOR INSERT
TO authenticated
WITH CHECK (actor = auth.uid());
