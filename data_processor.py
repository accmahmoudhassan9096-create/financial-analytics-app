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

    # توحيد اسم الفرع
    branch_col = next((c for c in clean_df.columns if "اسم الفرع" in c or "الفرع" in c), None)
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
    status_col = next(
        (c for c in clean_df.columns if any(k in c for k in ["حالة", "Status"])),
        None,
    )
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
    fleet_df.columns = [str(c).strip() for c in fleet_df.columns]

    # مطابقة عمود رقم اللوحة
    plate_col = next((c for c in fleet_df.columns if any(k in c for k in ["لوحة", "اللوحة", "Plate", "رقم السيارة"])), None)
    if not plate_col:
        # البحث عن أول عمود يحتوي على نصوص قصيرة
        plate_col = fleet_df.columns[0]
    fleet_df["Plate"] = fleet_df[plate_col].astype(str).str.strip()

    # مطابقة عمود الإيجار اليومي
    rate_col = next((c for c in fleet_df.columns if any(k in c for k in ["إيجار", "ايجار", "اليومي", "السعر", "Rate", "Price", "Daily"])), None)
    if rate_col:
        fleet_df["Daily_Rate"] = pd.to_numeric(
            fleet_df[rate_col].astype(str).str.replace(r"[^\d.-]", "", regex=True),
            errors="coerce"
        ).fillna(150.0)
    else:
        fleet_df["Daily_Rate"] = 150.0

    # مطابقة الموديل / نوع السيارة
    model_col = next((c for c in fleet_df.columns if any(k in c for k in ["موديل", "الموديل", "السيارة", "النوع", "Model", "Car", "Vehicle"])), None)
    fleet_df["Model"] = fleet_df[model_col].fillna("سيارة").astype(str).str.strip() if model_col else "سيارة"

    # مطابقة سنة الصنع
    year_col = next((c for c in fleet_df.columns if any(k in c for k in ["سنة", "صنع", "Year"])), None)
    fleet_df["Year"] = fleet_df[year_col].fillna("").astype(str).str.strip() if year_col else ""

    # مطابقة الفئة
    cat_col = next((c for c in fleet_df.columns if any(k in c for k in ["فئة", "الفئة", "Category", "Class", "Segment"])), None)
    fleet_df["Category"] = fleet_df[cat_col].fillna("اقتصادي").astype(str).str.strip() if cat_col else "اقتصادي"

    # مطابقة الفرع التابع له
    branch_col = next((c for c in fleet_df.columns if any(k in c for k in ["فرع", "الفرع", "Branch"])), None)
    fleet_df["Branch"] = fleet_df[branch_col].fillna("عام").astype(str).str.strip() if branch_col else "الفرع الرئيسي"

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
    status_col = next((c for c in fleet_df.columns if any(k in c for k in ["حالة", "وضع", "Status", "State", "Operational"])), None)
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
            if pd.isna(val) or not str(val).strip():
                return "متاحة للإيجار"
            s = str(val).strip().lower()
            s = re.sub(r'[ً-ٟ]', '', s) # إزالة التشكيل
            s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ة', 'ه').replace('ى', 'ي')
            
            # 1. استبعاد وحذف السيارات المباعة والمعروضة للبيع وهلاك كلي
            if any(b in s for b in ['مباع', 'sold', 'مبيعة', 'تم بيع']) or ('بيع' in s and 'ايجار' not in s and 'تاجير' not in s):
                return None
            if any(b in s for b in ['معروض', 'للبيع', 'for sale']):
                return None
            if any(b in s for b in ['هلاك', 'تالف', 'شطب', 'تشليح', 'سكراب', 'scrap', 'loss', 'write off', 'total loss', 'damaged']):
                return None
                
            # 2. الحالات الـ 5 التشغيلية المعتمدة فقط
            if any(w in s for w in ['صيان', 'ورشه', 'maint', 'repair']):
                return 'تحت الصيانة'
            if any(w in s for w in ['حجز', 'محجوز', 'reserv', 'book']):
                return 'حجز'
            if any(w in s for w in ['متاح', 'جاهز', 'شاغر', 'avail']):
                return 'متاحة للإيجار'
            if any(w in s for w in ['محول', 'غير مستلم', 'نقل', 'تحويل', 'transit', 'transfer']):
                return 'محولة غير مستلمة'
            if any(w in s for w in ['موجر', 'ماجور', 'ايجار', 'rent']):
                return 'مؤجرة'
                
            # استبعاد أي حالة أخرى غير الحالات الخمس
            return None

        fleet_df["Car_Status"] = fleet_df[status_col].apply(check_status)
        fleet_df = fleet_df[fleet_df["Car_Status"].notna()].copy()
    else:
        fleet_df["Car_Status"] = "متاحة للإيجار"
        # بدون عمود حالة: اعتمد على فحص كل الخلايا (موجود أصلاً في is_sold_or_loss_row)

    # تصفية السجلات الفارغة
    fleet_df = fleet_df[fleet_df["Plate"].str.len() > 1].copy()
    fleet_df = fleet_df.drop_duplicates(subset=["Plate"])

    return fleet_df[["Plate", "Model", "Year", "Category", "Daily_Rate", "Branch", "Car_Status"]]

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

    date_col = next((c for c in ops_df.columns if "تاريخ" in c), None)
    status_col = next(
        (c for c in ops_df.columns if any(k in c for k in ["حالة", "Status"])),
        None,
    )
    if date_col is None or status_col is None:
        return {}

    history = load_status_history()

    # تحديث السجل بالحالات الجديدة من الشيت المرفوع اليوم
    for _, row in ops_df.iterrows():
        plate = str(row["Plate"]).strip()
        if plate == "-" or not plate:
            continue
        d = row[date_col]
        if pd.isna(d):
            continue
        date_str = pd.to_datetime(d).strftime("%Y-%m-%d")
        status = str(row[status_col]).strip()

        if plate not in history:
            history[plate] = []
        existing_dates = [e["date"] for e in history[plate]]
        if date_str not in existing_dates:
            history[plate].append({"date": date_str, "status": status})

    # ترتيب السجلات لكل لوحة حسب التاريخ
    for plate in history:
        history[plate].sort(key=lambda x: x["date"])

    save_status_history(history)

    # حساب أيام الركود المتتالية (من آخر تاريخ للوراء ما دام الوضع "متاحة للإيجار")
    idle_days = {}
    available_keywords = ["متاحة للإيجار", "متاحة", "شاغر", "جاهز"]

    for plate, records in history.items():
        if not records:
            idle_days[plate] = 0
            continue
        count = 0
        for rec in reversed(records):
            if rec["status"] in available_keywords:
                count += 1
            else:
                break
        idle_days[plate] = count

    return idle_days


def analyze_fleet_performance(fleet_df: pd.DataFrame, ops_df: pd.DataFrame) -> Tuple[Dict[str, Any], pd.DataFrame]:
    """
    تحليل أداء أسطول الشركة ومطابقة الحركات اليومية مع الإيجار اليومي المستهدف.
    يحسب:
    - الأسطول الكلي، المؤجر، المتوقف (Idle).
    - نسبة التشغيل (Utilization Rate %).
    - الإيجار اليومي المستهدف للأسطول vs المحصل الفعلي.
    - الفاقد المالي اليومي والشهري بسبب السيارات المتوقفة (Opportunity Loss).
    - تقرير تفصيلي لكل سيارة بالأسطول.
    """
    if fleet_df.empty:
        return {}, pd.DataFrame()

    # استخراج التحصيل الفعلي لكل سيارة من شيت العمليات
    if not ops_df.empty and "Plate" in ops_df.columns and "قبض" in ops_df.columns:
        car_rev = ops_df[(ops_df["Plate"] != "-") & (ops_df["قبض"] > 0)].groupby("Plate")["قبض"].sum().reset_index()
        car_rev.rename(columns={"قبض": "Collected_Today"}, inplace=True)
    else:
        car_rev = pd.DataFrame(columns=["Plate", "Collected_Today"])

    # دمج الأسطول مع التحصيل الفعلي
    merged = pd.merge(fleet_df, car_rev, on="Plate", how="left")
    merged["Collected_Today"] = merged["Collected_Today"].fillna(0.0)

    # تحديد حالة السيارة اليوم
    merged["Is_Rented"] = merged["Collected_Today"] > 0
    merged["Status"] = np.where(merged["Is_Rented"], "مؤجرة (نشطة)", "متوقفة (شاغرة)")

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
    if (
        not ops_df.empty
        and "Plate" in ops_df.columns
        and "Car_Status_Daily" in ops_df.columns
        and "Date" in ops_df.columns
    ):
        idle_days_map = update_and_calculate_idle_days(ops_df)
    merged["أيام_الركود"] = merged["Plate"].map(idle_days_map).fillna(0).astype(int)

    # حساب المؤشرات الكلية
    total_fleet = len(merged)
    rented_count = int(merged["Is_Rented"].sum())
    idle_count = total_fleet - rented_count
    utilization_rate = (rented_count / total_fleet * 100) if total_fleet > 0 else 0.0

    target_daily_revenue = float(merged["Daily_Rate"].sum())
    actual_daily_revenue = float(merged["Collected_Today"].sum())

    # الفاقد اليومي هو مجموع الإيجار اليومي للسيارات المتوقفة
    lost_daily_revenue = float(merged[~merged["Is_Rented"]]["Daily_Rate"].sum())
    lost_monthly_revenue = lost_daily_revenue * 30.0

    target_achievement_pct = (actual_daily_revenue / target_daily_revenue * 100) if target_daily_revenue > 0 else 0.0

    kpis = {
        "total_fleet": total_fleet,
        "rented_count": rented_count,
        "idle_count": idle_count,
        "utilization_rate": utilization_rate,
        "target_daily_revenue": target_daily_revenue,
        "actual_daily_revenue": actual_daily_revenue,
        "lost_daily_revenue": lost_daily_revenue,
        "lost_monthly_revenue": lost_monthly_revenue,
        "target_achievement_pct": target_achievement_pct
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


