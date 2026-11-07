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
import xml.etree.ElementTree as ET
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
