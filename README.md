# 💼 منظومة التحليل المالي للشركة — Financial Analytics Dashboard

تطبيق تفاعلي مستقل لتحليل البيانات المالية للشركة وإدارة مؤشرات الأسطول، مبني بـ Python و Streamlit و Plotly، مع واجهة عربية (RTL). المنظومة منفصلة تماماً عن منصة إدارة الأسطول.

> آخر تحديث لهذا الملف: 28 نوفمبر 2026 — يشمل الميزات المضافة حتى commit بتاريخ 24 نوفمبر 2026.

## ✨ الميزات

### القوائم والتحليلات المالية
- **قائمة الدخل والأرباح (P&L):** الإيرادات والمصروفات وصافي الربح، هامش الربحية Profit Margin %، معدلات النمو، ورسم شهري تفاعلي.
- **مركز قوائم مالية ديناميكي:** P&L، الميزانية العمومية (Balance Sheet)، قائمة التدفق النقدي وفق IAS 7، وقائمة التغيرات في حقوق الملكية — مع توقعات 12 شهراً.
- **Trial Balance Analytics:** تحليل ميزان المراجعة مع تشخيص وتنبؤ 12 شهراً.
- **التدفقات النقدية (Cash Flow):** تمييز المحاسبي عن الفعلي (مقبوضات/مدفوعات)، متابعة الذمم المدينة والدائنة (AR/AP)، ورسم الرصيد التراكمي.
- **المصروفات ومراكز التكلفة:** تفصيل حسب التصنيف والقسم (تشغيل، إدارة، تسويق، تقنية) برسوم Donut و Bar.
- **تطور الفروع (Branch Evolution):** تحليل تطور أداء الفروع عبر الزمن.

### الأسطول
- رفع ملف أسطول (.xlsx/.csv): رقم اللوحة، الموديل، الإيجار اليومي المستهدف.
- معدل التشغيل Fleet Utilization Rate، والسيارات المتوقفة Idle Fleet مع تكلفة الفرصة البديلة والفاقد اليومي/الشهري.
- مقارنة الإيجار المستهدف بالمحصَّل الفعلي لكل سيارة وفرع، وتصدير تقرير الأسطول.

### البيانات والتصدير
- رفع Excel (.xlsx/.xls) و CSV، ورفع جماعي متعدد الملفات مع سحب وإفلات.
- تعرّف تلقائي على أسماء الأعمدة بالعربية والإنجليزية، مع مطابقة يدوية من الشريط الجانبي.
- فلترة متقدمة (زمن / قسم / تصنيف) وجدول تفاعلي.
- تصدير PDF و Excel لكل تبويب بنقرة واحدة.
- تخزين محلي IndexedDB (الإصدار v3).

### الدخول والإشعارات
- نظام دخول صارم وصلاحيات حسب الدور (RBAC) مدعوم بمخطط Supabase (`supabase_schema.sql`).
- مركز إشعارات داخل المنظومة.

## 📥 بنية ملف البيانات المدعوم
| العمود | أمثلة |
|---|---|
| التاريخ (Date) | 2026-01-15 |
| النوع (Type) | إيراد / مصروف — Revenue / Expense |
| المبلغ (Amount) | 15000 |
| التصنيف (Category) | إيجارات، رواتب، صيانة… |
| الوصف (Description) | نص حر |
| القسم / مركز التكلفة (Department) | التشغيل، الإدارة… |
| الحالة المالية (Status) | مقبوض، مدفوع، مستحق القبض، مستحق الدفع |

توجد ملفات عينات في المستودع: `sample_financial_data.xlsx` و `sample_car_rental.xlsx` و `sample_company_fleet.xlsx` و `sample_trial_balance.xml`.

## 🚀 التشغيل محلياً
المتطلبات: Python 3.10 أو أحدث.

```bash
git clone https://github.com/accmahmoudhassan9096-create/financial-analytics-app.git
cd financial-analytics-app
pip install -r requirements.txt
streamlit run app.py
```
ثم افتح http://localhost:8501 — أو على Windows شغّل `run.bat`، أو عبر PowerShell باستخدام `run.ps1`.

## 🏗️ البناء والاختبارات (Build & Tests)
المنصة الويب بتحمّل حزمة واحدة `app.bundle.<hash>.min.js` مبنية من ملفات JS الأصلية:

```bash
node build.mjs          # يدمج ويصغّر كل السكربتات ويحدّث index.html تلقائيًا
powershell -ExecutionPolicy Bypass -File .\sync_public.ps1   # مزامنة نسخة public
```

> بعد أي تعديل على أي ملف JS شغّل `node build.mjs` قبل النشر، وإلا التغيير مش هيظهر في المنصة.

الاختبارات الآلية:

```bash
for f in tests/*.test.cjs; do node "$f"; done
```

## ☁️ النشر على Cloudflare Pages
من لوحة Cloudflare: Workers & Pages ← Create application ← Pages ← Connect to Git، اختر هذا المستودع، واترك Build command و Build output directory فارغين، ثم Save and Deploy. إعدادات Worker موجودة في `wrangler.toml`، وتعمل الواجهة بتقنية Stlite (WebAssembly).

## 📁 هيكلية المشروع
```
app.py                 نقطة دخول Streamlit الرئيسية
data_processor.py      تحميل ومعالجة البيانات وحساب مؤشرات الإيجار والأسطول
sample_data.py         بيانات تجريبية
index.html             الواجهة الأمامية (عربي RTL)
worker.js              Cloudflare Worker
wrangler.toml          إعدادات Cloudflare
supabase_schema.sql    مخطط قاعدة بيانات Supabase والصلاحيات
requirements.txt       اعتماديات Python
pyproject.toml         إعدادات المشروع (Python >= 3.10)
samples/               ملفات بيانات تجريبية (مقترح تجميعها هنا)
```

## 🛠️ التقنيات
Python 3.10+ · Streamlit · pandas · Plotly · openpyxl · XlsxWriter · Chart.js · SheetJS · Supabase JS v2 · Cloudflare Pages/Workers

## 🔒 ملاحظة
هذا مستودع خاص للاستخدام الداخلي. جميع الحقوق محفوظة.
