# معمارية المنظومة — Architecture

## بيئتا تشغيل — لماذا توجد نسختان من الملفات؟
توجد نسخ متطابقة من ملفات كثيرة (مثل `index.html` و `app.py` و `data_processor.py` وملفات العينات والأيقونات) في جذر المستودع وفي `public/`، وهذا مقصود بنيوياً لا خطأ:
- **التشغيل المحلي (Streamlit):** يعمل من جذر المستودع (`streamlit run app.py` على المنفذ 8501).
- **نسخة الويب (Cloudflare):** الـ Worker المعرّف في `wrangler.toml` (الاسم `financial-analytics-app`، المدخل `worker.js`) يخدم الأصول من `./public`، وتعمل الواجهة بتقنية Stlite (Streamlit داخل المتصفح عبر WebAssembly) من ملفات `public/`.

## قاعدة المزامنة الذهبية
أي تعديل على ملف مكرر يجب أن يُطبَّق على النسختين معاً (الجذر و `public/`) في نفس الطلب، وإلا اختلفت النسخة المحلية عن المنشورة. الاستثناء الوحيد: ملفات خاصة ببيئة واحدة فقط (مثل `wrangler.toml` و `worker.js` في الجذر، و `premium.css` يجب أن يبقى متطابقاً في الجانبين لأنه مرتبط من `index.html` في الجانبين).

## طبقة الثيم الفاخر
`premium.css` طبقة تجاوزات بصرية (Overrides) تُحمَّل آخراً داخل `<head>` في `index.html` لتتقدّم على الأنماط الأصلية دون تعديلها. التراجع = حذف سطر `<link rel="stylesheet" href="premium.css">` وحذف الملفين.

## النشر
- الإعداد في `wrangler.toml`: قسم `[assets]` فيه `directory = "./public"` و `binding = "ASSETS"` و `not_found_handling = "single-page-application"`.
- ملفات `.wrangler/` المحلية ممنوعة من المستودع عبر `.gitignore` — لا ترفع كاش Wrangler أو ملفات حسابات أبداً.

## سير العمل على GitHub
- كل تغيير على فرع مستقل + طلب سحب (PR) + دمج بالتزام دمج عادي إلى `main`.
- قبل أي تنظيف كبير: وسم أمان (مثال `v-before-cleanup`).
## الملفات المفصولة (تقسيم تدريجي)
- `styles.css` — الأنماط الرئيسية المستخرجة من `index.html` (خطوة التقسيم 1)؛ يُحمَّل قبل `premium.css`.
- `premium.css` — طبقة التلميع البصري (تُحمَّل أخيرة).
- `executive-report.js` — وحدة التقرير التنفيذي الشامل؛ تُحمَّل بعد السكربت الرئيسي وتقرأ البيانات عبر `getActiveDataset()`.
- - القاعدة الذهبية تسري عليها جميعاً: نسختان متطابقتان (الجذر و `public/`).

### وحدات JavaScript (منذ v4.2.0)
حُذف `app.js` الأحادي وقُسّم إلى: core.js، dashboard.js، branches.js، comparisons.js، forecast.js، contracts.js، services.js، data-io.js، filters.js، trial-balance.js، fleet.js — تُحمَّل بهذا الترتيب من `index.html` ثم `executive-report.js`. ترتيب التحميل مهم: `core.js` أولاً (يسجّل تهيئة DOMContentLoaded الرئيسية) و`data-io.js` بعده (تهيئة Supabase). خريطة المناطق الأصلية في `docs/APP-JS-MAP.md`.: نسختان متطابقتان (الجذر و `public/`).
