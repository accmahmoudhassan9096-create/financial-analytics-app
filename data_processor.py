"""
وحدة معالجة وتحليل البيانات المالية.
تدعم قراءة ملفات Excel و CSV مع التعرف الذكي على الأعمدة باللغتين العربية والإنجليزية.
"""

from typing import Dict, Any, Tuple
import pandas as pd
import numpy as np

# قواميس للتعرف التلقائي على الأعمدة
COLUMN_MAPPINGS = {
    "date": ["التاريخ", "تاريخ", "date", "txn_date", "transaction_date", "posting_date"],
    "type": ["النوع", "نوع الحركة", "type", "transaction_type", "txn_type", "category_type"],
    "category": ["التصنيف", "البند", "فئة", "category", "account", "expense_type", "revenue_type"],
    "amount": ["المبلغ", "القيمة", "amount", "total", "value", "net_amount", "balance"],
    "description": ["الوصف", "البيان", "ملاحظات", "description", "details", "memo", "notes"],
    "department": ["القسم", "مركز التكلفة", "الإدارة", "department", "cost_center", "branch"],
    "status": ["الحالة المالية", "الحالة", "وضع السداد", "status", "payment_status"]
}

def map_dataframe_columns(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, str]]:
    """
    يقوم بالتعرف التلقائي على أعمدة البيانات ومطابقتها مع المعايير القياسية للتطبيق.
    """
    mapped_cols = {}
    normalized_cols = {str(col).strip().lower(): col for col in df.columns}

    for standard_key, aliases in COLUMN_MAPPINGS.items():
        for alias in aliases:
            cleaned_alias = alias.lower()
            if cleaned_alias in normalized_cols:
                mapped_cols[standard_key] = normalized_cols[cleaned_alias]
                break

    return df, mapped_cols

def clean_financial_data(df: pd.DataFrame, col_map: Dict[str, str]) -> pd.DataFrame:
    """
    تنظيف البيانات وتحويل الأنواع وحساب الحقول المساعدة.
    """
    clean_df = pd.DataFrame()

    # معالجة التاريخ
    if "date" in col_map:
        clean_df["Date"] = pd.to_datetime(df[col_map["date"]], errors="coerce")
    else:
        clean_df["Date"] = pd.Timestamp.now()

    # معالجة المبلغ
    if "amount" in col_map:
        # إزالة الفواصل والرموز إذا كانت نصية
        amounts = df[col_map["amount"]].astype(str).str.replace(r"[^\d.-]", "", regex=True)
        clean_df["Amount"] = pd.to_numeric(amounts, errors="coerce").fillna(0.0)
    else:
        clean_df["Amount"] = 0.0

    # معالجة نوع الحركة (إيراد / مصروف)
    if "type" in col_map:
        raw_type = df[col_map["type"]].astype(str).str.strip().str.lower()
        # تصنيف معياري
        is_rev = raw_type.str.contains("إيراد|ايراد|revenue|income|credit|قبض|تحصيل", case=False, na=False)
        clean_df["Type"] = np.where(is_rev, "إيراد", "مصروف")
    else:
        # افتراض إيراد إذا كان المبلغ موجب ومصروف إذا كان سالب
        clean_df["Type"] = np.where(clean_df["Amount"] >= 0, "إيراد", "مصروف")
        clean_df["Amount"] = clean_df["Amount"].abs()

    # التصنيف
    if "category" in col_map:
        clean_df["Category"] = df[col_map["category"]].fillna("غير مصنف").astype(str)
    else:
        clean_df["Category"] = "عام"

    # الوصف
    if "description" in col_map:
        clean_df["Description"] = df[col_map["description"]].fillna("-").astype(str)
    else:
        clean_df["Description"] = "-"

    # مركز التكلفة / القسم
    if "department" in col_map:
        clean_df["Department"] = df[col_map["department"]].fillna("عام").astype(str)
    else:
        clean_df["Department"] = "عام"

    # الحالة المالية للتدفقات النقدية
    if "status" in col_map:
        clean_df["Status"] = df[col_map["status"]].fillna("مكتمل").astype(str)
    else:
        clean_df["Status"] = "مكتمل"

    # استبعاد التواريخ غير الصالحة وفرز البيانات
    clean_df = clean_df.dropna(subset=["Date"]).sort_values("Date")
    clean_df["YearMonth"] = clean_df["Date"].dt.to_period("M").astype(str)
    clean_df["MonthName"] = clean_df["Date"].dt.strftime("%Y-%m")

    return clean_df

def calculate_kpis(df: pd.DataFrame) -> Dict[str, Any]:
    """
    حساب المؤشرات المالية الرئيسية (KPIs).
    """
    if df.empty:
        return {
            "total_revenue": 0.0,
            "total_expenses": 0.0,
            "net_profit": 0.0,
            "profit_margin": 0.0,
            "cash_inflow": 0.0,
            "cash_outflow": 0.0,
            "net_cash_flow": 0.0,
            "receivables": 0.0,
            "payables": 0.0,
            "tx_count": 0
        }

    rev_mask = df["Type"] == "إيراد"
    exp_mask = df["Type"] == "مصروف"

    total_revenue = float(df[rev_mask]["Amount"].sum())
    total_expenses = float(df[exp_mask]["Amount"].sum())
    net_profit = total_revenue - total_expenses
    profit_margin = (net_profit / total_revenue * 100) if total_revenue > 0 else 0.0

    # التدفقات النقدية الفعلية (المقبوض والمدفوع فعلاً)
    collected_mask = rev_mask & df["Status"].isin(["مقبوض", "مكتمل", "paid", "collected", "cleared"])
    paid_mask = exp_mask & df["Status"].isin(["مدفوع", "مكتمل", "paid", "cleared"])

    cash_inflow = float(df[collected_mask]["Amount"].sum())
    cash_outflow = float(df[paid_mask]["Amount"].sum())
    net_cash_flow = cash_inflow - cash_outflow

    # المستحقات والالتزامات غير المسددة
    receivables_mask = rev_mask & df["Status"].isin(["مستحق القبض", "أجل", "receivable", "pending"])
    payables_mask = exp_mask & df["Status"].isin(["مستحق الدفع", "أجل", "payable", "pending"])

    receivables = float(df[receivables_mask]["Amount"].sum())
    payables = float(df[payables_mask]["Amount"].sum())

    return {
        "total_revenue": total_revenue,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "profit_margin": profit_margin,
        "cash_inflow": cash_inflow,
        "cash_outflow": cash_outflow,
        "net_cash_flow": net_cash_flow,
        "receivables": receivables,
        "payables": payables,
        "tx_count": len(df)
    }

def get_monthly_summary(df: pd.DataFrame) -> pd.DataFrame:
    """
    تجميع الإيرادات والمصروفات والأرباح شهرياً لحساب الاتجاه العام.
    """
    if df.empty:
        return pd.DataFrame()

    grouped = df.groupby(["YearMonth", "Type"])["Amount"].sum().unstack(fill_value=0.0)

    if "إيراد" not in grouped.columns:
        grouped["إيراد"] = 0.0
    if "مصروف" not in grouped.columns:
        grouped["مصروف"] = 0.0

    grouped.rename(columns={"إيراد": "الإيرادات", "مصروف": "المصروفات"}, inplace=True)
    grouped["صافي الربح"] = grouped["الإيرادات"] - grouped["المصروفات"]
    grouped["هامش الربح %"] = np.where(
        grouped["الإيرادات"] > 0,
        (grouped["صافي الربح"] / grouped["الإيرادات"]) * 100,
        0.0
    )
    grouped["التدفق النقدي التراكمي"] = grouped["صافي الربح"].cumsum()

    return grouped.reset_index()
