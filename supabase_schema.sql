-- ========================================================
-- جدول العمليات والحركات المالية اليومية (Supabase PostgreSQL)
-- انسخ هذا الكود والصقه في SQL Editor داخل لوحة تحكم Supabase ثم اضغط Run
-- ========================================================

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
    created_by VARCHAR(100),                    -- الموظف (أضيف بواسطة)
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

-- تفعيل سياسة القراءة والكتابة العامة (Row Level Security)
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read and insert"
ON financial_transactions
FOR ALL
USING (true)
WITH CHECK (true);
