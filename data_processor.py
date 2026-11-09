"""
معالج متطور وشامل لتحليل البيانات المالية لعمليات تأجير السيارات والشركات.
يدعم ملفات:
- Excel XML Spreadsheet 2003 (SpreadsheetML)
- Excel الحديث (.xlsx, .xls)
- CSV (.csv)
ويقوم باستخراج مؤشرات التحصيل، أداء الفروع، حركة الصناديق، الخصومات، والمديونيات.
"""

import io
import os
import re
import json
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Dict, Any, Tuple
import pandas as pd
import numpy as np

def load_any_sheet(file_obj_or_path) -> pd.DataFrame:
    """
    قراءة أي ملف سواء كان Excel عادي (.xlsx/.xls) أو XML SpreadsheetML أو CSV.
    """
    content_bytes = None
    if isinstance(file_obj_or_path, str):
        if not os.path.exists(file_obj_or_path):
            return pd.DataFrame()
        with open(file_obj_or_path, 'rb') as f:
            content_bytes = f.read()
    elif hasattr(file_obj_or_path, 'read'):
        content_bytes = file_obj_or_path.read()
        if hasattr(file_obj_or_path, 'seek'):
            file_obj_or_path.seek(0)
    elif isinstance(file_obj_or_path, bytes):
        content_bytes = file_obj_or_path

    if not content_bytes:
        return pd.DataFrame()

    # فحص هل الملف عبارة عن SpreadsheetML XML
    sample = content_bytes[:1000].decode('utf-8', errors='ignore')
    if "<Workbook" in sample and "schemas-microsoft-com:office:spreadsheet" in sample:
        try:
            return parse_spreadsheetml_bytes(content_bytes)
        except Exception:
            pass

    # محاولة قراءة Excel اعتيادي
    try:
        return pd.read_excel(io.BytesIO(content_bytes))
    except Exception:
        pass

    # محاولة قراءة CSV
    try:
        return pd.read_csv(io.BytesIO(content_bytes), encoding='utf-8')
    except Exception:
        try:
            return pd.read_csv(io.BytesIO(content_bytes), encoding='cp1256')
        except Exception:
            pass

    return pd.DataFrame()

def parse_spreadsheetml_bytes(content_bytes: bytes) -> pd.DataFrame:
    """
    تحليل ملفات XML المصدّرة من أنظمة الشركات (SpreadsheetML 2003)
    """
    content = content_bytes.decode('utf-8', errors='ignore')
    root = ET.fromstring(content)
    ns = "urn:schemas-microsoft-com:office:spreadsheet"
    
    rows = []
    for row in root.findall(f".//{{{ns}}}Row"):
        cells = []
        for cell in row.findall(f"{{{ns}}}Cell"):
            idx = cell.attrib.get(f"{{{ns}}}Index")
            if idx:
                target_idx = int(idx) - 1
                while len(cells) < target_idx:
                    cells.append(None)
            data_el = cell.find(f"{{{ns}}}Data")
            cells.append(data_el.text.strip() if data_el is not None and data_el.text else None)
        rows.append(cells)
        
    if not rows:
        return pd.DataFrame()
        
    max_len = max(len(r) for r in rows)
    header = rows[0]
    if len(header) < max_len:
        header = header + [f"عمود_{i+1}" for i in range(len(header), max_len)]
    
    padded_rows = [r + [None] * (max_len - len(r)) for r in rows[1:]]
    return pd.DataFrame(padded_rows, columns=header)

def is_excluded_branch(branch) -> bool:
    """دالة قديمة: هل الفرع كان يُتجاهل قديماً؟ (الفرع 0 + الإدارة الرئيسية)

    ⚠️ تنبيه: تقريرا «جاهزية السيارات» و«حركة التشغيل» لا يستخدمان هذه الدالة.
    هذان التقريران يشملان كل الفروع بما فيها فرع 0 والإدارة الرئيسية.
    أُبقيت الدالة للتوافق مع أي كود قديم فقط — لا تستدعها عند حساب المتاح/المؤجر.
    """
    if branch is None or (isinstance(branch, float) and pd.isna(branch)):
        return False
    s = str(branch).strip()
    if not s:
        return False
    # معالجة حالة 0 كرقم أو نص
    if s in ("0", "0.0", "00", "000", "0.00"):
        return True
    try:
        if float(s) == 0:
            return True
    except Exception:
        pass
    # توحيد عربي للإدارة الرئيسية (إزالة تشكيل وتوحيد ألف/تاء مربوطة/ياء)
    norm = re.sub(r'[\u064B-\u065F]', '', s)
    norm = norm.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي')
    norm = re.sub(r'\s+', ' ', norm.strip().lower())
    excluded = {
        "الاداره الرئيسيه",
        "الاداره",
        "اداره رئيسيه",
        "الاداره الرئيسى",
        "الاداره الرئيسي",
        "main administration",
        "head office",
        "head branch",
    }
    if norm in excluded:
        return True
    if "الاداره الرئيسيه" in norm:
        return True
    return False


def normalize_plate(plate) -> str:
    """توحيد اللوحة للمطابقة: إزالة المسافات والشرطات والشرطات السفلية + توحيد الألف + لاتيني كبير.

    ملاحظة: ملفات الشركة تحتوي أحياناً محارف تنسيق خفية (RLM ‏U+200F، ZWJ/ZWNJ)
    وأرقام عربية (٠١٢٣…) — الأول كان يُسقط 52 لوحة في المتصفح، والثاني لا يطابق
    الأرقام اللاتينية. نُزيل التنسيق ونُحوّل الأرقام لكل الصور قبل وزارة المفتاح.
    """
    if plate is None:
        return ""
    s = str(plate)
    s = re.sub(r'[\s\-\_\u200B-\u200F\uFEFF\u061C\u2066-\u206F]', '', s)
    s = "".join(
        chr(ord('0') + (ord(ch) - 0x0660)) if "\u0660" <= ch <= "\u0669"
        else chr(ord('0') + (ord(ch) - 0x06F0)) if "\u06F0" <= ch <= "\u06F9"
        else ch for ch in s
    )
    s = s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")
    return s.upper()


def _find_car_status_column(columns):
    """اختيار عمود حالة السيارة دون الوقوع في «حالة التأمين» (سبب رقم 0 المتاح!).

    ملف «إجمالي السيارات» ترتيب أعمدته: «حالة التأمين» قبل «الحالة» — الاختيار
    الساذج «أول عمود فيه كلمة حالة» كان يلتقط التأمين (ساري/لا يوجد → أخرى)
    فلا يُحتسب أي مؤجر/متاح. نفضّل النصوص الصريحة أولاً ونستبعد أعمدة التأمين
    والكارت والفحص والرخصة من المرشحين.
    """
    cols = [str(c) for c in columns]
    preferred = [
        "حالة السيارة", "حالة المركبة", "حالة الاسطول", "حالة الأسطول",
        "حالة التشغيل", "وضع السيارة", "وضع المركبة", "حالة الحركة",
        "الحالة", "حالة", "status", "car status", "vehicle status", "fleet status",
    ]
    lower_map = {c.strip().lower(): c for c in cols}
    for pk in preferred:
        if pk.lower() in lower_map:
            return lower_map[pk.lower()]
    for c in cols:
        nc = normalize_arabic_text(c)
        if any(k in nc for k in ("تامین", "كارت", "فحص", "رخصه", "استماره", "بطاقه")):
            continue
        if re.search(r'حاله.*(سيار|مركب|اسطول|تشغيل|حرك)|وضع|status|state', nc):
            return c
    for c in cols:
        if normalize_arabic_text(c) in ("حاله", "الحاله"):
            return c
    return None


def normalize_arabic_text(val) -> str:
    """توحيد النص العربي للبحث: إزالة تشكيل + توحيد ألف/تاء مربوطة/ياء/واو + صغير."""
    if val is None:
        return ""
    s = str(val)
    s = re.sub(r'[\u064B-\u065F]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي')
    # مهم: مؤجرة = م-ؤ-ج-ر-ة، وبدون توحيد ؤ→و لن يطابق «موجر»
    s = s.replace('ؤ', 'و').replace('ئ', 'ي')
    return s.strip().lower()


def canonical_car_status(val):
    """تحويل أي نص حالة وارد من الشيت إلى حالة قياسية واحدة.

    القاعدة (حسب طلب الإدارة):
    - «متاحة للإيجار» الصريحة فقط تُحتسب متاحة. لا يُفترض أن أي حالة غير
      معروفة أو كلمة «نشط» تعني متاحة.
    - «مؤجرة» الصريحة فقط تُحتسب مؤجرة.
    - باقي الحالات التشغيلية تُعاد كما هي ولا تدخل في المتاح/المؤجر.
    - الفارغ / «-» / «غير محدد» => None (غير معروف — لا يُحتسب).
    الترتيب مهم: «متاحة للإيجار» تحتوي «ايجار» فلازم تُفحص قبل «مؤجرة».
    """
    if val is None:
        return None
    raw = str(val).strip()
    if not raw or raw == "-" or raw.lower() in ("nan", "none", "غير محدد"):
        return None
    # مباعة / معروضة / هلاك: تُستبعد من الأسطول (يعالجها المستدعي)
    s = normalize_arabic_text(raw)
    if "مباع" in s or "sold" in s or "مبيعه" in s or "تم بيع" in s:
        return "مباعة"
    if "معروض" in s or "للبيع" in s or "for sale" in s:
        return "معروضة للبيع"
    if "هلاك" in s or "تالف" in s or "شطب" in s or "تشليح" in s or "سكراب" in s or "scrap" in s or "total loss" in s or "write off" in s or "damaged" in s:
        return "هلاك كلي"
    if "مسروق" in s or "سرق" in s or "stolen" in s:
        return "مسروقة"
    # متاحة قبل مؤجرة
    if any(w in s for w in ["متاح", "متوفر", "جاهز", "شاغر", "avail"]):
        return "متاحة للإيجار"
    if any(w in s for w in ["موجر", "ماجور", "rent"]) or ("ايجار" in s and "متاح" not in s and "متوفر" not in s):
        return "مؤجرة"
    if any(w in s for w in ["صيان", "ورشه", "maint", "repair"]):
        return "تحت الصيانة"
    if any(w in s for w in ["حجز", "محجوز", "reserv", "book"]):
        return "حجز"
    if any(w in s for w in ["محول", "غير مستلم", "نقل", "تحويل", "transit", "transfer"]):
        return "محولة غير مستلمة"
    if "خدم" in s or "service" in s:
        return "خدمة"
    if "نشط" in s or "نشطة" in s or "active" in s:
        return "نشطة (غير محددة)"
    if "مفقود" in s or "lost" in s:
        return "مفقودة"
    # حالة غير معروفة: لا نفترض أنها متاحة (هذا كان سبب تضخم/خطأ المتاح)
    return "أخرى"


# شهور عربية ل parse التواريخ النصية
_AR_MONTHS = {
    "يناير": 1, "فبراير": 2, "مارس": 3, "ابريل": 4, "أبريل": 4, "مايو": 5, "يونيو": 6,
    "يوليو": 7, "اغسطس": 8, "أغسطس": 8, "سبتمبر": 9, "اكتوبر": 10, "أكتوبر": 10,
    "نوفمبر": 11, "ديسمبر": 12, "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5,
    "jun": 6, "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}


def parse_expiry_date(val):
    """تحويل قيمة انتهاء (فحص/رخصة/تأمين/تشغيل) إلى Timestamp أو NaT.

    يدعم: datetime فعلي، رقم تسلسلي Excel (30000-70000)،
    yyyy-mm-dd، dd/mm/yyyy، dd-mm-yyyy، «5 نوفمبر 2026» بالعربية/الإنجليزية.
    الفارغ/النص غير التاريخي => NaT (يُعامل «غير مسجل» إن وُجد العمود).
    """
    if val is None:
        return pd.NaT
    # datetime مباشرة
    if isinstance(val, (pd.Timestamp,)):
        return val
    try:
        from datetime import datetime as _dt, date as _d
        if isinstance(val, (_dt, _d)):
            return pd.Timestamp(val)
    except Exception:
        pass
    if isinstance(val, float) and pd.isna(val):
        return pd.NaT
    raw = str(val).strip()
    if not raw or raw.lower() in ("nan", "none", "nat", "-", "غير مسجل"):
        return pd.NaT
    # رقم تسلسلي Excel
    try:
        if re.fullmatch(r"\d{4,6}(\.\d+)?", raw):
            serial = float(raw)
            if 30000 <= serial <= 70000:
                return pd.Timestamp("1899-12-30") + pd.Timedelta(days=serial)
    except Exception:
        pass
    # شهر عربي/إنجليزي بالاسم: 5 نوفمبر 2026 / November 5, 2026
    m = re.search(r"(\d{1,2})\s+([^\d\s]+)\s+(\d{4})", raw)
    if m:
        mon_raw = m.group(2).strip().lower()
        mon = _AR_MONTHS.get(mon_raw) or _AR_MONTHS.get(normalize_arabic_text(mon_raw).replace(" ", ""))
        if mon:
            try:
                return pd.Timestamp(year=int(m.group(3)), month=mon, day=int(m.group(1)))
            except Exception:
                pass
    # أرقام مفصولة بـ / أو - أو .
    nums = re.findall(r"(\d{1,4})", raw)
    if len(nums) >= 3:
        try:
            a, b, c = int(nums[0]), int(nums[1]), int(nums[2])
            # yyyy-mm-dd أو yyyy/mm/dd
            if a > 31 and c <= 12:
                return pd.Timestamp(year=a, month=c, day=b)
            # dd/mm/yyyy (الأكثر شيوعاً في ملفات الشركة)
            if a <= 31 and b <= 12 and c > 31:
                return pd.Timestamp(year=c, month=b, day=a)
            # mm/dd/yyyy احتياطياً
            if a <= 12 and b <= 31 and c > 31:
                return pd.Timestamp(year=c, month=a, day=b)
            return pd.Timestamp(year=c, month=min(max(b, 1), 12), day=min(max(a, 1), 28))
        except Exception:
            pass
    try:
        return pd.to_datetime(raw, errors="coerce", dayfirst=True)
    except Exception:
        return pd.NaT


def expiry_status(val, has_data: bool = True):
    """حالة انتهاء واحدة: (الحالة، أيام متبقية، هل تحتاج تجديد؟)

    - لا عمود أصلاً في الملف (has_data=False) => «لا بيانات» ولا تُحتسب احتياجاً.
    - عمود موجود لكن الخانة فارغة/غير صالحة => «غير مسجل» وتُحتسب احتياجاً
      (هذه كانت تُخفى قديماً فلا تظهر في قائمة الفحص).
    - منتهية (<0) / قريبة (≤30) => احتياج. سارية (>30) => لا.
    """
    if not has_data:
        return ("لا بيانات", None, False)
    if val is None or (isinstance(val, float) and pd.isna(val)) or str(val).strip() in ("", "-", "nan", "NaT", "غير مسجل"):
        return ("غير مسجل", None, True)
    d = parse_expiry_date(val)
    if pd.isna(d):
        return ("غير مسجل", None, True)
    today = pd.Timestamp.now().normalize()
    diff = int((d.normalize() - today).days)
    if diff < 0:
        return ("منتهي", diff, True)
    if diff <= 30:
        return ("قريب", diff, True)
    return ("ساري", diff, False)


def is_rental_operations_sheet(df: pd.DataFrame) -> bool:
    """
    التحقق هل الشيت هو شيت العمليات اليومية لأسطول التأجير (مثل الشيت المرفوع)
    """
    cols = [str(c).strip() for c in df.columns]
    rental_markers = ["رقم السند", "قبض", "صرف", "رقم اللوحة", "نوع الحركة", "اسم الفرع"]
    matches = sum(1 for m in rental_markers if any(m in c for c in cols))
    return matches >= 3

def process_rental_sheet(df: pd.DataFrame) -> pd.DataFrame:
    """
    معالجة وتجهيز شيت العمليات اليومية واستخراج المؤشرات المالية المتقدمة
    """
    clean_df = df.copy()
    
    # تنظيف أسماء الأعمدة
    clean_df.columns = [str(c).strip() for c in clean_df.columns]

    # تحويل المبالغ (قبض وصرف) إلى أرقام
    for col in ["قبض", "صرف"]:
        if col in clean_df.columns:
            clean_df[col] = pd.to_numeric(
                clean_df[col].astype(str).str.replace(r"[^\d.-]", "", regex=True),
                errors="coerce"
            ).fillna(0.0)
        else:
            clean_df[col] = 0.0

    # صافي الحركة المالية للسجل
    clean_df["صافي_المبلغ"] = clean_df["قبض"] - clean_df["صرف"]

    # معالجة التاريخ والوقت
    date_col = next((c for c in clean_df.columns if "تاريخ" in c), None)
    if date_col:
        clean_df["Date"] = pd.to_datetime(clean_df[date_col], errors="coerce").fillna(pd.Timestamp.now())
    else:
        clean_df["Date"] = pd.Timestamp.now()
        
    clean_df["Date_Day"] = clean_df["Date"].dt.strftime("%Y-%m-%d")
    clean_df["Time_Hour"] = clean_df["Date"].dt.hour

    # توحيد اسم الفرع — ترتيب دقيق: «اسم الفرع» أولاً، و«تسلسل الفرع» (رقمي) آخر خيار
    # (الخطأ القديم كان يلتقط «تسلسل الفرع» قبل «اسم الفرع» فيرجع الفرع رقماً لا اسماً)
    _branch_preferred = ["اسم الفرع", "الفرع التابع له", "فرع العقد", "الفرع", "Branch"]
    branch_col = next((c for c in _branch_preferred if c in clean_df.columns), None)
    if branch_col is None:
        branch_col = next((c for c in clean_df.columns if "اسم الفرع" in c), None)
    if branch_col is None:
        branch_col = next((c for c in clean_df.columns if "فرع" in c and "تسلسل" not in c), None)
    clean_df["Branch"] = clean_df[branch_col].fillna("غير محدد").astype(str).str.strip() if branch_col else "الفرع الرئيسي"

    # طريقة الدفع
    def standardize_payment_method(row):
        txt = (str(row.get("طريقة الدفع", "")) + " " + str(row.get("نوع العملية", "")) + " " + str(row.get("من حساب", ""))).lower()
        if "مدى" in txt or "شبكة" in txt or "بطاقة" in txt:
            return "بطاقة مدى (شبكة)"
        elif "تحويل" in txt or "الراجحى" in txt or "بنك" in txt:
            return "تحويل بنكي"
        elif "تابي" in txt:
            return "تابي (تقسيط)"
        elif "نقد" in txt or "كاش" in txt:
            return "نقداً (كاش)"
        elif "فاتورة" in txt or "بدون مبالغ" in txt:
            return "قيد محاسبي / فاتورة"
        return "أخرى"
        
    clean_df["Payment_Category"] = clean_df.apply(standardize_payment_method, axis=1)

    # استخراج مبالغ الخصومات من حقل البيان إذا كانت مسجلة كسند خصم
    def extract_discount_amount(row):
        note = str(row.get("البــيـان", ""))
        action = str(row.get("نوع الحركة", ""))
        if "خصم" in action or "خصم" in note:
            # البحث عن صيغة "بقيمة (123.45)" أو "بقيمة 123"
            m = re.search(r"بقيمة\s*\(?([\d,.]+)\)?", note)
            if m:
                try:
                    return float(m.group(1).replace(",", ""))
                except Exception:
                    pass
            if row["صرف"] > 0:
                return row["صرف"]
        return 0.0

    clean_df["Discount_Amount"] = clean_df.apply(extract_discount_amount, axis=1)

    # استخراج مبالغ تسليم الكاش للمشرفين
    def extract_supervisor_handover(row):
        note = str(row.get("البــيـان", ""))
        action = str(row.get("نوع الحركة", ""))
        if "تسليم" in note and "مشرف" in note or action == "إيداع نقدي":
            m = re.search(r"للمشرف\s+([^سند]+?)(?:\s+سند|\s*$|\s*للمراقبة)", note)
            sup_name = m.group(1).strip() if m else "مشرف"
            return sup_name, row["صرف"]
        return None, 0.0

    handovers = clean_df.apply(extract_supervisor_handover, axis=1)
    clean_df["Supervisor_Name"] = [h[0] for h in handovers]
    clean_df["Handover_Amount"] = [h[1] for h in handovers]

    # استخراج مبالغ المديونيات
    def extract_debt_amount(row):
        note = str(row.get("البــيـان", ""))
        action = str(row.get("نوع الحركة", ""))
        if "مديونيات" in note or "مديونية" in action:
            m = re.search(r"بقيمة\s*\(?(-?[\d,.]+)\)?", note)
            if m:
                try:
                    return float(m.group(1).replace(",", ""))
                except Exception:
                    pass
        return 0.0

    clean_df["Debt_Amount"] = clean_df.apply(extract_debt_amount, axis=1)

    # موظف الحركة
    user_col = next((c for c in clean_df.columns if "أضيف بواسطة" in c or "المستخدم" in c), None)
    if user_col:
        # استخراج الاسم الأول والثاني فقط بدون نصوص SysVR وأجهزة الديل
        def clean_username(val):
            if not val or pd.isna(val): return "غير محدد"
            s = str(val).split("SysVR")[0].split("|")[0].split("USER")[0].strip()
            return s if s else str(val)[:15]
        clean_df["Employee"] = clean_df[user_col].apply(clean_username)
    else:
        clean_df["Employee"] = "غير محدد"

    # لوحة السيارة
    plate_col = next((c for c in clean_df.columns if "لوحة" in c), None)
    clean_df["Plate"] = clean_df[plate_col].fillna("-").astype(str).str.strip() if plate_col else "-"

    # حالة السيارة اليومية (مؤجرة / متاحة للإيجار / صيانة / خدمة ...)
    status_col = _find_car_status_column(clean_df.columns)
    clean_df["Car_Status_Daily"] = (
        clean_df[status_col].fillna("غير محدد").astype(str).str.strip()
        if status_col
        else "غير محدد"
    )

    # نوع الحركة
    action_col = next((c for c in clean_df.columns if "نوع الحركة" in c), None)
    clean_df["Action_Type"] = clean_df[action_col].fillna("أخرى").astype(str).str.strip() if action_col else "أخرى"

    # تصنيف العملية المالية (إيراد / مصروف)
    clean_df["Financial_Type"] = np.where(clean_df["قبض"] > 0, "إيراد (مقبوضات)", np.where(clean_df["صرف"] > 0, "مصروف (مدفوعات)", "قيد إداري / مراقبة"))

    return clean_df

def calculate_rental_kpis(df: pd.DataFrame) -> Dict[str, Any]:
    """
    حساب المؤشرات التنفيذية للقرار المالي اليومي
    """
    if df.empty:
        return {
            "total_inflow": 0.0,
            "total_outflow": 0.0,
            "net_cash": 0.0,
            "total_discounts": 0.0,
            "total_handovers": 0.0,
            "total_debts": 0.0,
            "pos_mada": 0.0,
            "bank_transfer": 0.0,
            "cash_box": 0.0,
            "tabby": 0.0,
            "tx_count": 0,
            "cars_count": 0
        }

    total_inflow = float(df["قبض"].sum())
    total_outflow = float(df["صرف"].sum())
    net_cash = total_inflow - total_outflow
    total_discounts = float(df["Discount_Amount"].sum())
    total_handovers = float(df["Handover_Amount"].sum())
    total_debts = float(df["Debt_Amount"].sum())

    # تصنيف المقبوضات حسب وسيلة السداد
    mada_val = float(df[df["Payment_Category"] == "بطاقة مدى (شبكة)"]["قبض"].sum())
    transfer_val = float(df[df["Payment_Category"] == "تحويل بنكي"]["قبض"].sum())
    cash_val = float(df[df["Payment_Category"] == "نقداً (كاش)"]["قبض"].sum())
    tabby_val = float(df[df["Payment_Category"] == "تابي (تقسيط)"]["قبض"].sum())

    # عدد السيارات الفريدة
    unique_cars = int(df[df["Plate"] != "-"]["Plate"].nunique())

    return {
        "total_inflow": total_inflow,
        "total_outflow": total_outflow,
        "net_cash": net_cash,
        "total_discounts": total_discounts,
        "total_handovers": total_handovers,
        "total_debts": total_debts,
        "pos_mada": mada_val,
        "bank_transfer": transfer_val,
        "cash_box": cash_val,
        "tabby": tabby_val,
        "tx_count": len(df),
        "cars_count": unique_cars
    }

def load_company_fleet(file_obj_or_path) -> pd.DataFrame:
    """
    قراءة ملف أسطول سيارات الشركة والأسعار اليومية (.xlsx, .xls, .csv).
    يتعرف تلقائياً على أعمدة: رقم اللوحة، الإيجار اليومي، الموديل، الفرع، الفئة، سنة الصنع.
    """
    raw_df = load_any_sheet(file_obj_or_path)
    if raw_df.empty:
        return pd.DataFrame()

    fleet_df = raw_df.copy()
    # إزالة تكرار أسماء الأعمدة (الملف الحقيقي فيه «السعر الأدنى» مرتين) — وإلا df[col] ترجع DataFrame وتكسر الدالة
    _seen = {}
    _uniq = []
    for _c in [str(c).strip() for c in fleet_df.columns]:
        if _c in _seen:
            _seen[_c] += 1
            _uniq.append(f"{_c}_{_seen[_c]}")
        else:
            _seen[_c] = 0
            _uniq.append(_c)
    fleet_df.columns = _uniq

    # مطابقة عمود رقم اللوحة
    plate_col = next((c for c in fleet_df.columns if any(k in c for k in ["لوحة", "اللوحة", "Plate", "رقم السيارة"])), None)
    if not plate_col:
        # البحث عن أول عمود يحتوي على نصوص قصيرة
        plate_col = fleet_df.columns[0]
    fleet_df["Plate"] = fleet_df[plate_col].astype(str).str.strip()

    # مطابقة عمود الإيجار اليومي بدقة: «سعر اليوم» أولاً، مع استبعاد الشهري/الأدنى/الشراء
    daily_rate_col = next((c for c in fleet_df.columns if c.strip() in ("سعر اليوم", "الإيجار اليومي", "اليومي", "Daily Rate")), None)
    if not daily_rate_col:
        daily_rate_col = next((c for c in fleet_df.columns if any(k in c.lower() for k in ["يومي", "daily"]) and not any(x in c for x in ["شهري", "شهر", "سنوي", "شراء", "بيع", "دفترية", "عداد", "أدنى", "ادنى"])), None)
    if not daily_rate_col:
        daily_rate_col = next((c for c in fleet_df.columns if any(k in c for k in ["إيجار", "ايجار", "اليومي", "سعر اليوم", "Rate", "Price", "Daily"]) and not any(x in c for x in ["شهري", "شهر", "سنوي", "شراء", "بيع", "دفترية", "عداد", "أدنى", "ادنى"])), None)
    monthly_rate_col = next((c for c in fleet_df.columns if any(k in c for k in ["شهري", "Monthly"]) and any(x in c for x in ["إيجار", "ايجار", "سعر", "Rate"])), None)

    if daily_rate_col:
        fleet_df["Daily_Rate"] = pd.to_numeric(
            fleet_df[daily_rate_col].astype(str).str.replace(r"[^\d.-]", "", regex=True),
            errors="coerce"
        ).fillna(120.0)
    elif monthly_rate_col:
        fleet_df["Daily_Rate"] = (pd.to_numeric(
            fleet_df[monthly_rate_col].astype(str).str.replace(r"[^\d.-]", "", regex=True),
            errors="coerce"
        ).fillna(3600.0) / 30.0).round()
    else:
        fleet_df["Daily_Rate"] = 120.0

    # إذا كان السعر أكبر من 500 فهو بالتأكيد إيجار شهري وليس يومي
    fleet_df["Daily_Rate"] = fleet_df["Daily_Rate"].apply(lambda r: round(r / 30.0) if r > 500 else (120.0 if r <= 0 else r))

    # الموديل/الطراز/السنة: في ملف السيارات الحقيقي «الموديل» = سنة الصنع، و«الطراز» = الماركة، و«النوع» = اسم السيارة
    _t_col = next((c for c in fleet_df.columns if c.strip() == "الطراز"), None)
    _n_col = next((c for c in fleet_df.columns if c.strip() == "النوع"), None)
    _m_col = next((c for c in fleet_df.columns if c.strip() == "الموديل"), None)
    if _t_col and _n_col:
        fleet_df["Model"] = (fleet_df[_t_col].fillna("").astype(str).str.strip() + " " + fleet_df[_n_col].fillna("").astype(str).str.strip()).str.strip()
        fleet_df.loc[fleet_df["Model"] == "", "Model"] = "سيارة"
        fleet_df["Year"] = fleet_df[_m_col].fillna("").astype(str).str.strip() if _m_col else ""
    else:
        model_col = next((c for c in fleet_df.columns if any(k in c for k in ["موديل", "الموديل", "السيارة", "النوع", "Model", "Car", "Vehicle"])), None)
        fleet_df["Model"] = fleet_df[model_col].fillna("سيارة").astype(str).str.strip() if model_col else "سيارة"
        year_col = next((c for c in fleet_df.columns if any(k in c for k in ["سنة", "صنع", "Year"])), None)
        fleet_df["Year"] = fleet_df[year_col].fillna("").astype(str).str.strip() if year_col else ""

    # مطابقة الفئة
    cat_col = next((c for c in fleet_df.columns if any(k in c for k in ["فئة", "الفئة", "Category", "Class", "Segment"])), None)
    fleet_df["Category"] = fleet_df[cat_col].fillna("اقتصادي").astype(str).str.strip() if cat_col else "اقتصادي"

    # مطابقة الفرع التابع له
    branch_col = next((c for c in fleet_df.columns if any(k in c for k in ["فرع", "الفرع", "Branch"])), None)
    fleet_df["Branch"] = fleet_df[branch_col].fillna("عام").astype(str).str.strip() if branch_col else "الفرع الرئيسي"

    # تواريخ انتهاء الجاهزية (فحص / رخصة / تأمين / تشغيل) — إن وجدت في الشيت
    # تمييز مهم: عمود موجود لكن خانة فارغة = «غير مسجل» (يحتاج تجديد)،
    # وغياب العمود أصلاً = «لا بيانات» (لا يُحتسب احتياجاً حتى لا تُغرق القائمة).
    # «حالة التشغيل» عمود حالة وليس تاريخ انتهاء — نستبعده من بطاقة التشغيل.
    def _find_date_col(keys, exclude_keys=None):
        exclude_keys = exclude_keys or []
        for c in fleet_df.columns:
            nc = normalize_arabic_text(str(c))
            if any(normalize_arabic_text(k) in nc for k in exclude_keys):
                continue
            if any(k in str(c) for k in keys):
                return c
        return None
    fahs_col = _find_date_col(["فحص", "فاحص"], exclude_keys=["حاله"])
    rukha_col = _find_date_col(["رخصة", "رخصه", "استمارة", "استماره"], exclude_keys=["حاله"])
    taamin_col = _find_date_col(["تأمين", "تامين"], exclude_keys=["حاله"])
    # بطاقة التشغيل فقط: يشترط «بطاقة» أو أن يكون العمود اسمه «تشغيل» وحده (لا «حالة التشغيل»)
    tashghil_col = None
    for c in fleet_df.columns:
        nc = normalize_arabic_text(str(c))
        if "حاله" in nc:
            continue
        if "بطاقه" in nc and "تشغيل" in nc:
            tashghil_col = c
            break
    if tashghil_col is None:
        for c in fleet_df.columns:
            if str(c).strip() in ("تشغيل", "بطاقة تشغيل", "انتهاء التشغيل", "تاريخ التشغيل"):
                tashghil_col = c
                break
    fleet_df["Expiry_Fahs"] = fleet_df[fahs_col] if fahs_col else ""
    fleet_df["Expiry_Rukha"] = fleet_df[rukha_col] if rukha_col else ""
    fleet_df["Expiry_Taamin"] = fleet_df[taamin_col] if taamin_col else ""
    fleet_df["Expiry_Tashghil"] = fleet_df[tashghil_col] if tashghil_col else ""
    fleet_df["Has_Expiry_Fahs"] = bool(fahs_col is not None)
    fleet_df["Has_Expiry_Rukha"] = bool(rukha_col is not None)
    fleet_df["Has_Expiry_Taamin"] = bool(taamin_col is not None)
    fleet_df["Has_Expiry_Tashghil"] = bool(tashghil_col is not None)

    # الركود من الملف نفسه: «عدد الإيام» أو «تاريخ اخر حركة» (تفعيل فوري بدون انتظار 7 أيام رفع)
    _idle_days_col = next((c for c in fleet_df.columns if str(c).strip() in ("عدد الإيام", "عدد الايام", "أيام الركود", "ايام الركود", "عدد أيام الركود")), None)
    if _idle_days_col is None:
        _idle_days_col = next((c for c in fleet_df.columns if "عدد" in str(c) and "يوم" in str(c) or "عدد" in str(c) and "ايام" in str(c)), None)
    _last_move_col = next((c for c in fleet_df.columns if "اخر حركه" in normalize_arabic_text(str(c)) or "آخر حركة" in str(c) or "تاريخ اخر" in str(c)), None)
    if _idle_days_col:
        fleet_df["Idle_Days_File"] = pd.to_numeric(fleet_df[_idle_days_col].astype(str).str.replace(r"[^\d.-]", "", regex=True), errors="coerce")
    elif _last_move_col:
        _lm = pd.to_datetime(fleet_df[_last_move_col], errors="coerce", dayfirst=True)
        # (اليوم - آخر حركة) موجب = أيام بدون حركة
        fleet_df["Idle_Days_File"] = (pd.Timestamp.now().normalize() - _lm.dt.normalize()).dt.days
    else:
        fleet_df["Idle_Days_File"] = None
    fleet_df["Has_Idle_File"] = bool(_idle_days_col is not None or _last_move_col is not None)
    fleet_df["Last_Movement"] = fleet_df[_last_move_col] if _last_move_col else ""

    # فحص شامل لكل صف: أي سيارة مباعة أو معروضة للبيع أو هلاك كلي في أي عمود تستبعد فوراً
    def is_sold_or_loss_row(row):
        row_str = " ".join([str(val).lower() for val in row.values if pd.notna(val)])
        row_str = re.sub(r'[\u064B-\u065F]', '', row_str)
        row_str = row_str.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي')
        
        # استبعاد وحذف السيارات المباعة والمعروضة للبيع وهلاك كلي
        # الحالات المستبعدة الأربعة: مباعة، مسروقة، هلاك كلي، معروضة للبيع
        if any(b in row_str for b in ['مباع', 'sold']) or ('بيع' in row_str and 'ايجار' not in row_str and 'تاجير' not in row_str):
            return True
        if any(b in row_str for b in ['مسروق', 'سرق', 'stolen']):
            return True
        if any(b in row_str for b in ['معروض', 'للبيع', 'for sale']):
            return True
        if any(b in row_str for b in ['هلاك', 'تالف', 'شطب', 'تشليح', 'سكراب', 'scrap', 'loss', 'write off']):
            return True
        return False

    fleet_df = fleet_df[~fleet_df.apply(is_sold_or_loss_row, axis=1)].copy()

    # مطابقة عمود حالة السيارة والفلترة الصارمة
    status_col = _find_car_status_column(fleet_df.columns)
    # helper: فحص كل خلايا الصف لاكتشاف المباع/الهلاك حتى لو لا يوجد عمود حالة
    def check_row_blacklist(row):
        all_vals = " ".join(str(v).strip() for v in row.values if v is not None)
        s = all_vals.lower()
        s = re.sub(r'[ً-ٟ]', '', s)
        s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي')
        s = re.sub(r'[^\sa-z\u0621-\u064a]', '', s)
        if any(b in s for b in ['مباع', 'sold', 'تم بيع']):
            return 'مباعة'
        if any(b in s for b in ['معروض', 'للبيع', 'for sale']):
            return 'معروضة للبيع'
        if any(b in s for b in ['هلاك', 'تالف', 'شطب', 'تشليح', 'سكراب', 'scrap', 'total loss', 'write off', 'damaged', 'loss']):
            return 'هلاك كلي'
        # "بيع" وحيدة بدون سياق إيجار/تأجير تُعد بيع
        if 'بيع' in s and 'ايجار' not in s and 'تاجير' not in s and 'تأجير' not in s:
            return 'مباعة'
        return None

    if status_col:
        def check_status(val):
            # لا نفترض «متاحة» للحالة الفارغة — الفارغ = غير معروف ولا يُحتسب متاحاً
            if pd.isna(val) or not str(val).strip():
                return "أخرى"
            canon = canonical_car_status(val)
            if canon in ("مباعة", "معروضة للبيع", "هلاك كلي"):
                return None
            if canon is None:
                return "أخرى"
            return canon

        fleet_df["Car_Status"] = fleet_df[status_col].apply(check_status)
        fleet_df = fleet_df[fleet_df["Car_Status"].notna()].copy()
    else:
        # بدون عمود حالة في ملف الأسطول: لا نفترض أن الكل متاح.
        # الحالة ستُحدد من الإكسل اليومي إن وُجدت، وإلا تبقى «أخرى»
        fleet_df["Car_Status"] = "أخرى"
        # بدون عمود حالة: اعتمد على فحص كل الخلايا (موجود أصلاً في is_sold_or_loss_row)

    # توحيد مفتاح اللوحة للمطابقة + إزالة التكرار بالأشكال المختلفة (مسافات/شرطات)
    fleet_df["Plate_Key"] = fleet_df["Plate"].apply(normalize_plate)
    fleet_df = fleet_df[fleet_df["Plate_Key"].str.len() > 1].copy()
    fleet_df = fleet_df.drop_duplicates(subset=["Plate_Key"]).drop(columns=["Plate_Key"])

    return fleet_df[["Plate", "Model", "Year", "Category", "Daily_Rate", "Branch", "Car_Status", "Expiry_Fahs", "Expiry_Rukha", "Expiry_Taamin", "Expiry_Tashghil", "Has_Expiry_Fahs", "Has_Expiry_Rukha", "Has_Expiry_Taamin", "Has_Expiry_Tashghil", "Idle_Days_File", "Has_Idle_File", "Last_Movement"]]

STATUS_HISTORY_FILE = "fleet_status_history.json"


def load_status_history() -> dict:
    """تحميل سجل حالات السيارات اليومية من ملف محلي."""
    if not os.path.exists(STATUS_HISTORY_FILE):
        return {}
    try:
        with open(STATUS_HISTORY_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def save_status_history(history: dict):
    """حفظ سجل حالات السيارات اليومية في ملف محلي."""
    try:
        with open(STATUS_HISTORY_FILE, "w", encoding="utf-8") as f:
            json.dump(history, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


def update_and_calculate_idle_days(ops_df: pd.DataFrame) -> dict:
    """
    تحديث سجل الحالات اليومية وحساب أيام الركود المتتالية لكل لوحة.
    يعيد قاموس: plate -> عدد أيام الركود المتتالية (متاحة للإيجار) حتى آخر تاريخ مسجل.
    """
    if ops_df is None or ops_df.empty or "Plate" not in ops_df.columns:
        return {}

    # بعد المعالجة: العمودان الموثوقان هما Date و Car_Status_Daily (إن وُجدا).
    # نفضّلهما على البحث بأسماء أصلية، وإلا نرجع للبحث عن «تاريخ/حالة».
    if "Date" in ops_df.columns:
        date_col = "Date"
    else:
        date_col = next((c for c in ops_df.columns if "تاريخ" in c), None)
    if "Car_Status_Daily" in ops_df.columns and ops_df["Car_Status_Daily"].notna().any():
        status_col = "Car_Status_Daily"
    else:
        status_col = _find_car_status_column(ops_df.columns)
    if date_col is None or status_col is None:
        return {}

    history = load_status_history()

    # تحديث السجل بالحالات الجديدة من الشيت المرفوع اليوم (مفتاح اللوحة موحّد)
    for _, row in ops_df.iterrows():
        plate = str(row["Plate"]).strip()
        if plate == "-" or not plate:
            continue
        d = row[date_col]
        if pd.isna(d):
            continue
        try:
            date_str = pd.to_datetime(d).strftime("%Y-%m-%d")
        except Exception:
            continue
        canon = canonical_car_status(row[status_col])
        if canon is None or canon in ("مباعة", "معروضة للبيع", "هلاك كلي"):
            continue
        status = canon

        if plate not in history:
            history[plate] = []
        existing_dates = [e.get("date") for e in history[plate]]
        if date_str not in existing_dates:
            history[plate].append({"date": date_str, "status": status})
        else:
            # تحديث حالة نفس اليوم بآخر قيمة واردة
            for e in history[plate]:
                if e.get("date") == date_str:
                    e["status"] = status

    # ترتيب السجلات لكل لوحة حسب التاريخ
    for plate in history:
        history[plate].sort(key=lambda x: x.get("date", ""))

    save_status_history(history)

    # حساب أيام الركود المتتالية (من آخر تاريخ للوراء ما دام الوضع "متاحة للإيجار")
    # بالمقارنة الموحّدة لا بالمطابقة الحرفية، عشان «متاحة» بمسافات/صيغ مختلفة تتحسب واحدة
    idle_days = {}

    for plate, records in history.items():
        if not records:
            idle_days[plate] = 0
            continue
        count = 0
        for rec in reversed(records):
            if canonical_car_status(rec.get("status")) == "متاحة للإيجار":
                count += 1
            else:
                break
        idle_days[plate] = count

    return idle_days


def analyze_fleet_performance(fleet_df: pd.DataFrame, ops_df: pd.DataFrame) -> Tuple[Dict[str, Any], pd.DataFrame]:
    """
    تحليل أسطول الشركة وربطه بالإكسل اليومي.

    القاعدة المُتفق عليها:
    - «تقرير حركة التشغيل» يعتمد على الإكسل اليومي المرفوع كل يوم.
      إن وُجدت حالة صريحة في اليومي (متاحة للإيجار / مؤجرة / صيانة / حجز…)
      فهي مصدر الحقيقة وتتجاوز حالة ملف الأسطول.
    - إن لم يرد في اليومي أي عمود حالة صريح، نرجع لحالة الأسطول ونُعلّم
      الراية daily_status_available=False حتى لا تُعرض أرقام وهمية.
    - «متاحة للإيجار» الصريحة فقط تُحتسب متاحة — «نشط» أو الفارغ أو غير
      المعروف لا يُحتسب متاحاً (هذا سبب رقم 517 الخاطئ قديماً).
    - كل الفروع داخلة بما فيها فرع 0 والإدارة الرئيسية. لا استبعاد هنا.
    - المطابقة باللوحة الموحّدة (بدون مسافات/شرطات) + أحدث حالة لكل لوحة.
    - سيارات اليومي التي ليست في ملف الأسطول تُضاف للعدّ حتى يطابق
      التقرير الإكسل اليومي فعلاً.
    """
    if fleet_df.empty:
        return {}, pd.DataFrame()

    fleet_df = fleet_df.copy()
    ops_present = ops_df is not None and not ops_df.empty and "Plate" in getattr(ops_df, "columns", [])

    # ---- 1) خريطة اليومي: أحدث حالة + فرع + تحصيل لكل لوحة (مفتاح موحّد) ----
    daily_latest = {}  # plate_key -> {plate_raw, status_canon, branch, date}
    daily_rev = {}     # plate_key -> collected
    if ops_present:
        _ops = ops_df.copy()
        if "Date" not in _ops.columns:
            _dc = next((c for c in _ops.columns if "تاريخ" in c), None)
            if _dc is not None:
                _ops["Date"] = pd.to_datetime(_ops[_dc], errors="coerce")
            else:
                _ops["Date"] = pd.Timestamp.now()
        _ops["_sort_date"] = pd.to_datetime(_ops["Date"], errors="coerce")
        _ops = _ops.sort_values(by="_sort_date", na_position="first")
        # مصدر الحالة اليومية: Car_Status_Daily إن وجد، وإلا عمود «حالة» الأصلي
        if "Car_Status_Daily" in _ops.columns:
            _status_vals = _ops["Car_Status_Daily"]
        else:
            _sc = _find_car_status_column(_ops.columns)
            _status_vals = _ops[_sc] if _sc is not None else [None] * len(_ops)
        for (_idx, row), _sv in zip(_ops.iterrows(), _status_vals):
            plate_raw = str(row.get("Plate", "")).strip()
            if not plate_raw or plate_raw == "-":
                continue
            pk = normalize_plate(plate_raw)
            if len(pk) <= 1:
                continue
            try:
                _amt = float(row.get("قبض", 0) or 0)
            except Exception:
                _amt = 0.0
            if _amt > 0:
                daily_rev[pk] = daily_rev.get(pk, 0.0) + _amt
            canon = canonical_car_status(_sv)
            if canon in ("مباعة", "معروضة للبيع", "هلاك كلي", "متاحة للإيجار", "مؤجرة", "تحت الصيانة", "حجز", "محولة غير مستلمة", "خدمة", "مسروقة", "مفقودة"):
                daily_latest[pk] = {"plate_raw": plate_raw, "status_canon": canon,
                                    "branch": str(row.get("Branch", "")).strip(), "date": row.get("_sort_date")}
            # ملاحظة: لوحة بلا حالة صريحة في اليومي (شيت حركات) لا تُسجَّل هنا،
            # حتى لا يغلب «فرع العملية» على «فرع السيارة» ولا تُخترع حالة.

    daily_has_explicit_status = any(
        v.get("status_canon") in ("متاحة للإيجار", "مؤجرة", "تحت الصيانة", "حجز", "محولة غير مستلمة", "خدمة")
        for v in daily_latest.values()
    ) if daily_latest else False

    # ---- 2) دمج الأسطول مع اليومي (الحالة الفعّالة = اليومي إن وُجد وإلا الأسطول) ----
    fleet_df["Plate_Key"] = fleet_df["Plate"].apply(normalize_plate)
    fleet_df["Fleet_Status_Canon"] = fleet_df["Car_Status"].apply(
        lambda v: canonical_car_status(v) or "أخرى"
    )
    fleet_df["Daily_Status_Canon"] = fleet_df["Plate_Key"].map(
        lambda pk: (daily_latest.get(pk) or {}).get("status_canon")
    )
    fleet_df["Daily_Branch"] = fleet_df["Plate_Key"].map(
        lambda pk: ((daily_latest.get(pk) or {}).get("branch") or "").strip()
    )
    fleet_df["Collected_Today"] = fleet_df["Plate_Key"].map(daily_rev).fillna(0.0)

    def _effective_status(r):
        ds = r.get("Daily_Status_Canon")
        # pandas قد يحوّل None إلى NaN — نتأكد بـ pd.notna قبل الاعتماد
        if ds is not None and pd.notna(ds) and str(ds).strip() != "" and ds not in ("مباعة", "معروضة للبيع", "هلاك كلي"):
            return ds
        fs = r.get("Fleet_Status_Canon")
        return fs if (fs is not None and pd.notna(fs) and str(fs).strip() != "") else "أخرى"

    fleet_df["Effective_Status"] = fleet_df.apply(_effective_status, axis=1)
    # الفرع الفعّال: فرع اليومي فقط إن وُجدت حالة صريحة يومية، وإلا فرع الأسطول
    # (فرع عملية يومية من شيت حركات لا يعني موقع السيارة)
    def _effective_branch(r):
        ds = r.get("Daily_Status_Canon")
        has_daily = ds is not None and pd.notna(ds) and str(ds).strip() != ""
        if has_daily:
            _db = str(r.get("Daily_Branch") or "").strip()
            if _db:
                return _db
        return str(r.get("Branch", "")).strip() or "عام"

    fleet_df["Effective_Branch"] = fleet_df.apply(_effective_branch, axis=1)
    fleet_df["Status_Source"] = np.where(
        fleet_df["Daily_Status_Canon"].notna() & (fleet_df["Daily_Status_Canon"] != ""),
        "الإكسل اليومي",
        "ملف الأسطول",
    )
    # استبعاد المباعة/الهلاك فقط من العدّ التشغيلي (هم محذوفون أصلاً من الأسطول،
    # لكن اليومي قد يعلّم سيارة بأنها بِيعت — عندها لا تُحتسب متاحة/مؤجرة)
    fleet_df["Is_Rented"] = fleet_df["Effective_Status"] == "مؤجرة"
    fleet_df["Is_Available"] = fleet_df["Effective_Status"] == "متاحة للإيجار"
    fleet_df["Is_Operational"] = fleet_df["Is_Rented"] | fleet_df["Is_Available"]
    fleet_df["Status"] = np.where(
        fleet_df["Is_Rented"],
        "مؤجرة",
        np.where(fleet_df["Is_Available"], "متاحة للإيجار", fleet_df["Effective_Status"]),
    )

    # ---- 3) سيارات اليومي غير موجودة في ملف الأسطول: تُضاف حتى يطابق العدّ اليومي ----
    fleet_keys = set(fleet_df["Plate_Key"].tolist())
    median_rate = float(fleet_df["Daily_Rate"].median()) if not fleet_df.empty else 150.0
    if not (median_rate and median_rate > 0):
        median_rate = 150.0
    daily_only_rows = []
    for pk, v in daily_latest.items():
        if pk in fleet_keys:
            continue
        canon = v.get("status_canon")
        if canon is None or canon in ("مباعة", "معروضة للبيع", "هلاك كلي", "مسروقة", "مفقودة"):
            # لوحة وردت في اليومي بلا حالة صريحة وبلا أسطول: لا نضيفها (لا نعرفها)
            continue
        daily_only_rows.append({
            "Plate": v.get("plate_raw") or pk,
            "Model": "— (من اليومي)",
            "Year": "",
            "Category": "—",
            "Daily_Rate": median_rate,
            "Branch": (v.get("branch") or "عام").strip() or "عام",
            "Car_Status": canon,
            "Expiry_Fahs": "",
            "Expiry_Rukha": "",
            "Expiry_Taamin": "",
            "Expiry_Tashghil": "",
            "Has_Expiry_Fahs": False,
            "Has_Expiry_Rukha": False,
            "Has_Expiry_Taamin": False,
            "Has_Expiry_Tashghil": False,
            "Idle_Days_File": None,
            "Has_Idle_File": False,
            "Last_Movement": "",
            "Plate_Key": pk,
            "Fleet_Status_Canon": canon,
            "Daily_Status_Canon": canon,
            "Daily_Branch": (v.get("branch") or "").strip(),
            "Collected_Today": float(daily_rev.get(pk, 0.0)),
            "Effective_Status": canon,
            "Effective_Branch": (v.get("branch") or "").strip() or "عام",
            "Status_Source": "الإكسل اليومي",
            "Is_Rented": canon == "مؤجرة",
            "Is_Available": canon == "متاحة للإيجار",
            "Is_Operational": canon in ("مؤجرة", "متاحة للإيجار"),
            "Status": canon,
        })
    daily_only_count = len(daily_only_rows)
    if daily_only_rows:
        merged = pd.concat([fleet_df, pd.DataFrame(daily_only_rows)], ignore_index=True, sort=False)
    else:
        merged = fleet_df.copy()

    # نسبة إنجاز الإيجار اليومي المستهدف
    merged["Achievement_Pct"] = np.where(
        merged["Daily_Rate"] > 0,
        (merged["Collected_Today"] / merged["Daily_Rate"] * 100).round(1),
        0.0
    )

    # الفارق المالي عن المستهدف اليومي
    merged["Variance"] = merged["Collected_Today"] - merged["Daily_Rate"]

    # حساب أيام الركود المتتالية من الحالات اليومية المرفوعة
    idle_days_map = {}
    if ops_present and "Car_Status_Daily" in ops_df.columns and "Date" in ops_df.columns:
        idle_days_map = update_and_calculate_idle_days(ops_df)
    # المفتاح في السجل = اللوحة الخام كما وردت؛ نبني خريطة بالمفتاح الموحّد أيضاً
    _idle_by_key = {normalize_plate(k): int(v) for k, v in (idle_days_map or {}).items()}
    merged["أيام_الركود"] = merged["Plate_Key"].map(_idle_by_key).fillna(0).astype(int)

    # حساب المؤشرات الكلية على مستوى الشركة كلها (كل الفروع بما فيها فرع 0 والإدارة الرئيسية)
    # تقرير حركة التشغيل: مؤجرة مقابل متاحة للإيجار فقط، من الحالة الفعّالة (اليومي أولاً)
    total_fleet = len(merged)
    rented_count = int(merged["Is_Rented"].sum())
    available_count = int(merged["Is_Available"].sum())
    operational_total = rented_count + available_count
    other_count = int(total_fleet - operational_total)
    idle_count = available_count  # الشاغر في هذا التقرير = متاحة للإيجار فقط
    utilization_rate = (rented_count / operational_total * 100) if operational_total > 0 else 0.0

    # عدّات للمطابقة مع الإكسل اليومي مباشرة
    daily_avail = sum(1 for v in daily_latest.values() if v.get("status_canon") == "متاحة للإيجار")
    daily_rented = sum(1 for v in daily_latest.values() if v.get("status_canon") == "مؤجرة")

    target_daily_revenue = float(merged["Daily_Rate"].sum())
    actual_daily_revenue = float(merged["Collected_Today"].sum())

    # الفاقد اليومي هو مجموع الإيجار اليومي للسيارات المتاحة (شاغرة) بناءً على الحالة
    lost_daily_revenue = float(merged[merged["Is_Available"]]["Daily_Rate"].sum())
    lost_monthly_revenue = lost_daily_revenue * 30.0

    target_achievement_pct = (actual_daily_revenue / target_daily_revenue * 100) if target_daily_revenue > 0 else 0.0

    # أكثر وأقل فرع تشغيلاً — على الفرع الفعّال (اليومي)، وكل الفروع داخلة (0 + الإدارة)
    best_branch, best_util, worst_branch, worst_util = "-", 0.0, "-", 0.0
    branch_breakdown = []
    if not merged.empty:
        def _branch_stats(g):
            r = int(g["Is_Rented"].sum())
            a = int(g["Is_Available"].sum())
            op = r + a
            return pd.Series({"operational": op, "rented": r, "available": a})
        branch_stats = merged.groupby("Effective_Branch").apply(_branch_stats, include_groups=False)
        branch_stats = branch_stats[branch_stats["operational"] > 0]
        if not branch_stats.empty:
            branch_stats["util"] = branch_stats.apply(
                lambda r: (r["rented"] / r["operational"] * 100) if r["operational"] > 0 else 0.0, axis=1
            )
            best_branch = str(branch_stats["util"].idxmax())
            best_util = float(branch_stats.loc[best_branch, "util"])
            worst_branch = str(branch_stats["util"].idxmin())
            worst_util = float(branch_stats.loc[worst_branch, "util"])
            branch_breakdown = [
                {"branch": str(idx), "operational": int(row["operational"]),
                 "rented": int(row["rented"]), "available": int(row["available"]),
                 "util": float(row["util"])}
                for idx, row in branch_stats.sort_values(by="util", ascending=False).iterrows()
            ]

    # تقرير جاهزية السيارات: حالات الانتهاء الأربع + راكدة +7 يوم
    # القاعدة الجديدة: «غير مسجل» (عمود موجود وخانة فارغة) تُحتسب احتياجاً
    # وتظهر في قائمة الفحص، و«لا بيانات» (لا عمود أصلاً) لا تُحتسب.
    _EXPIRY_MAP = [
        ("Fahs", "Expiry_Fahs", "Has_Expiry_Fahs"),
        ("Rukha", "Expiry_Rukha", "Has_Expiry_Rukha"),
        ("Taamin", "Expiry_Taamin", "Has_Expiry_Taamin"),
        ("Tashghil", "Expiry_Tashghil", "Has_Expiry_Tashghil"),
    ]
    _readiness = {}
    for _key, _col, _has in _EXPIRY_MAP:
        _statuses, _days, _needs = [], [], []
        _has_vals = merged[_has].tolist() if _has in merged.columns else [True] * len(merged)
        _vals = merged[_col].tolist() if _col in merged.columns else [""] * len(merged)
        for _v, _h in zip(_vals, _has_vals):
            _st, _dl, _nd = expiry_status(_v, bool(_h))
            _statuses.append(_st); _days.append(_dl); _needs.append(_nd)
        merged[f"{_key}_Status"] = _statuses
        merged[f"{_key}_Days_Left"] = _days
        merged[f"{_key}_Needs"] = _needs
        _readiness[_key] = int(sum(1 for x in _needs if x))
        _readiness[f"{_key}_Expired"] = int(sum(1 for s in _statuses if s == "منتهي"))
        _readiness[f"{_key}_Missing"] = int(sum(1 for s in _statuses if s == "غير مسجل"))
        _readiness[f"{_key}_Due"] = int(sum(1 for s in _statuses if s == "قريب"))
        _readiness[f"{_key}_HasData"] = bool(any(bool(h) for h in _has_vals)) if len(_has_vals) else False
    readiness_fahs = _readiness["Fahs"]
    readiness_rukha = _readiness["Rukha"]
    readiness_taamin = _readiness["Taamin"]
    readiness_tashghil = _readiness["Tashghil"]

    # الركود: أولاً من عمود الملف «عدد الإيام»/«تاريخ اخر حركة» (تفعيل فوري)،
    # وإلا من سجل الحالات التاريخي (يحتاج رفع يومي 7 أيام متتالية).
    # التعريف: سيارة «متاحة للإيجار» ولم تتحرك منذ ≥7 أيام.
    _has_idle_file = bool(merged["Has_Idle_File"].any()) if "Has_Idle_File" in merged.columns else False
    if _has_idle_file:
        merged["أيام_الركود"] = pd.to_numeric(merged["Idle_Days_File"], errors="coerce").fillna(0).astype(int)
        merged["مصدر_الركود"] = "عدد الإيام/تاريخ آخر حركة (من الملف)"
    elif "أيام_الركود" not in merged.columns:
        merged["أيام_الركود"] = 0
        merged["مصدر_الركود"] = "سجل تاريخي (ارفع يومياً 7 أيام)"
    _idle_avail = merged[(merged["Is_Available"]) & (merged["أيام_الركود"] >= 7)]
    idle7_count = int(len(_idle_avail))
    idle7_loss = float(_idle_avail["Daily_Rate"].sum()) if not _idle_avail.empty else 0.0
    if not _idle_avail.empty:
        _agg = _idle_avail.groupby("Effective_Branch").size()
        most_idle_branch = str(_agg.idxmax()); most_idle_count = int(_agg.max())
        least_idle_branch = str(_agg.idxmin()); least_idle_count = int(_agg.min())
    else:
        most_idle_branch, most_idle_count = "-", 0
        least_idle_branch, least_idle_count = "-", 0
    idle_source = str(merged["مصدر_الركود"].iloc[0]) if "مصدر_الركود" in merged.columns and len(merged) else ""

    kpis = {
        "total_fleet": total_fleet,
        "operational_total": operational_total,
        "other_count": other_count,
        "rented_count": rented_count,
        "idle_count": idle_count,
        "available_count": available_count,
        "utilization_rate": utilization_rate,
        # مطابقة اليومي: هل وردت حالة صريحة في الإكسل اليومي؟ وما عدّاداه؟
        "daily_status_available": bool(daily_has_explicit_status),
        "daily_available_count": int(daily_avail),
        "daily_rented_count": int(daily_rented),
        "daily_only_count": int(daily_only_count),
        "branch_breakdown": branch_breakdown,
        "target_daily_revenue": target_daily_revenue,
        "actual_daily_revenue": actual_daily_revenue,
        "lost_daily_revenue": lost_daily_revenue,
        "lost_monthly_revenue": lost_monthly_revenue,
        "target_achievement_pct": target_achievement_pct,
        "best_branch": best_branch,
        "best_util": best_util,
        "worst_branch": worst_branch,
        "worst_util": worst_util,
        "readiness_fahs": readiness_fahs,
        "readiness_rukha": readiness_rukha,
        "readiness_taamin": readiness_taamin,
        "readiness_tashghil": readiness_tashghil,
        "readiness_fahs_expired": _readiness["Fahs_Expired"],
        "readiness_fahs_missing": _readiness["Fahs_Missing"],
        "readiness_fahs_due": _readiness["Fahs_Due"],
        "readiness_fahs_hasdata": _readiness["Fahs_HasData"],
        "readiness_rukha_expired": _readiness["Rukha_Expired"],
        "readiness_rukha_missing": _readiness["Rukha_Missing"],
        "readiness_rukha_due": _readiness["Rukha_Due"],
        "readiness_rukha_hasdata": _readiness["Rukha_HasData"],
        "readiness_taamin_expired": _readiness["Taamin_Expired"],
        "readiness_taamin_missing": _readiness["Taamin_Missing"],
        "readiness_taamin_due": _readiness["Taamin_Due"],
        "readiness_taamin_hasdata": _readiness["Taamin_HasData"],
        "readiness_tashghil_expired": _readiness["Tashghil_Expired"],
        "readiness_tashghil_missing": _readiness["Tashghil_Missing"],
        "readiness_tashghil_due": _readiness["Tashghil_Due"],
        "readiness_tashghil_hasdata": _readiness["Tashghil_HasData"],
        "idle7_count": idle7_count,
        "idle7_loss": idle7_loss,
        "idle_has_file": bool(_has_idle_file),
        "idle_source": idle_source,
        "most_idle_branch": most_idle_branch,
        "most_idle_count": most_idle_count,
        "least_idle_branch": least_idle_branch,
        "least_idle_count": least_idle_count,
    }

    return kpis, merged

def extract_contracts_analysis(df: pd.DataFrame) -> Tuple[Dict[str, Any], pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """
    تحليل عقود التأجير:
    - العقود المفتوحة جديداً
    - تمديدات العقود
    - العقود المغلقة والمصفاة
    - ترتيب الفروع في استقطاب العقود الجديدة
    """
    if df.empty:
        return {}, pd.DataFrame(), pd.DataFrame(), pd.DataFrame(), pd.DataFrame()

    def get_contract_category(row):
        act = str(row.get("Action_Type", ""))
        note = str(row.get("البــيـان", ""))
        txt = (act + " " + note).lower()
        if "مقدم" in txt or "عقد جديد" in txt or "جديد" in act:
            return "عقد جديد"
        elif "تمديد" in txt:
            return "تمديد عقد"
        elif "تصفية" in txt or "إغلاق" in txt or "اغلاق" in txt:
            return "تصفية عقد"
        return "أخرى"

    work_df = df.copy()
    work_df["Contract_Category"] = work_df.apply(get_contract_category, axis=1)

    new_contracts_df = work_df[work_df["Contract_Category"] == "عقد جديد"]
    ext_contracts_df = work_df[work_df["Contract_Category"] == "تمديد عقد"]
    closed_contracts_df = work_df[work_df["Contract_Category"] == "تصفية عقد"]

    new_count = len(new_contracts_df)
    new_inflow = float(new_contracts_df["قبض"].sum())

    ext_count = len(ext_contracts_df)
    ext_inflow = float(ext_contracts_df["قبض"].sum())

    closed_count = len(closed_contracts_df)
    closed_inflow = float(closed_contracts_df["قبض"].sum())

    total_ops = new_count + ext_count + closed_count
    retention_rate = (ext_count / (ext_count + closed_count) * 100) if (ext_count + closed_count) > 0 else 0.0

    # تجميع الفروع وترتيبها في العقود الجديدة
    branches = df["Branch"].unique()
    leaderboard_rows = []
    for b in branches:
        b_new = new_contracts_df[new_contracts_df["Branch"] == b]
        b_ext = ext_contracts_df[ext_contracts_df["Branch"] == b]
        b_closed = closed_contracts_df[closed_contracts_df["Branch"] == b]

        b_new_c = len(b_new)
        b_new_v = float(b_new["قبض"].sum())
        b_ext_c = len(b_ext)
        b_ext_v = float(b_ext["قبض"].sum())
        b_closed_c = len(b_closed)
        b_ret = (b_ext_c / (b_ext_c + b_closed_c) * 100) if (b_ext_c + b_closed_c) > 0 else (100.0 if b_new_c > 0 else 0.0)

        leaderboard_rows.append({
            "Branch": b,
            "New_Count": b_new_c,
            "New_Inflow": b_new_v,
            "Ext_Count": b_ext_c,
            "Ext_Inflow": b_ext_v,
            "Closed_Count": b_closed_c,
            "Retention_Rate": b_ret
        })

    leaderboard_df = pd.DataFrame(leaderboard_rows)
    if not leaderboard_df.empty:
        leaderboard_df = leaderboard_df.sort_values(by=["New_Count", "New_Inflow"], ascending=[False, False]).reset_index(drop=True)
        top_branch = leaderboard_df.iloc[0]["Branch"] if leaderboard_df.iloc[0]["New_Count"] > 0 else "لا توجد عقود جديدة"
    else:
        top_branch = "-"

    kpis = {
        "new_count": new_count,
        "new_inflow": new_inflow,
        "ext_count": ext_count,
        "ext_inflow": ext_inflow,
        "closed_count": closed_count,
        "closed_inflow": closed_inflow,
        "retention_rate": retention_rate,
        "top_branch": top_branch
    }

    return kpis, leaderboard_df, new_contracts_df, ext_contracts_df, closed_contracts_df


