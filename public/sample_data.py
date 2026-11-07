"""
أداة لتوليد بيانات مالية واقعية لتجربة لوحة التحكم المالية.
يقوم بإنشاء ملف Excel منظم يحتوي على حركات الإيرادات والمصروفات والتدفقات النقدية.
"""

import os
import sys
import random
from datetime import datetime, timedelta
import pandas as pd

# ضمان دعم ترميز UTF-8 في شاشة الطرفية في ويندوز
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

def generate_sample_financial_data(output_path: str = None, num_records: int = 400) -> str:
    if output_path is None:
        output_path = os.path.join(os.path.dirname(__file__), "sample_financial_data.xlsx")
    random.seed(42)
    start_date = datetime.now() - timedelta(days=365)

    revenue_categories = {
        "عقود سنوية": (20000, 85000),
        "مبيعات خدمات": (5000, 35000),
        "استشارات وحلول": (8000, 45000),
        "إيرادات أخرى": (1000, 15000),
    }

    expense_categories = {
        "رواتب وأجور": (15000, 60000),
        "إيجار ومرافق": (8000, 25000),
        "تسويق وإعلانات": (3000, 20000),
        "تراخيص وبرمجيات": (1500, 12000),
        "مصاريف إدارية وعمومية": (1000, 8000),
        "صيانة ومعدات": (2000, 15000),
        "رسوم حكومية وضرائب": (2500, 18000),
    }

    departments = ["الإدارة العامة", "المبيعات والتسويق", "العمليات والتشغيل", "تقنية المعلومات", "المالية والموارد البشرية"]
    payment_methods = ["تحويل بنكي", "بطاقة ائتمانية", "شيك بنكي", "سداد نقدي"]

    data = []

    for i in range(num_records):
        txn_date = start_date + timedelta(days=random.randint(0, 365))
        # 45% revenue, 55% expenses for realistic transaction volume
        is_revenue = random.random() < 0.45

        if is_revenue:
            txn_type = "إيراد"
            category = random.choice(list(revenue_categories.keys()))
            min_val, max_val = revenue_categories[category]
            amount = round(random.uniform(min_val, max_val), 2)
            desc = f"تحصيل دفعة {category} - حركة رقم #{1000 + i}"
            status = random.choices(["مقبوض", "مستحق القبض"], weights=[0.88, 0.12])[0]
        else:
            txn_type = "مصروف"
            category = random.choice(list(expense_categories.keys()))
            min_val, max_val = expense_categories[category]
            amount = round(random.uniform(min_val, max_val), 2)
            desc = f"سداد {category} - فاتورة #{2000 + i}"
            status = random.choices(["مدفوع", "مستحق الدفع"], weights=[0.90, 0.10])[0]

        dept = random.choice(departments)
        pay_method = random.choice(payment_methods)

        data.append({
            "معرف الحركة": f"TXN-{10000 + i}",
            "التاريخ": txn_date.strftime("%Y-%m-%d"),
            "النوع": txn_type,
            "التصنيف": category,
            "الوصف": desc,
            "المبلغ": amount,
            "القسم / مركز التكلفة": dept,
            "طريقة الدفع": pay_method,
            "الحالة المالية": status,
        })

    df = pd.DataFrame(data)
    df = df.sort_values(by="التاريخ")
    df.to_excel(output_path, index=False, engine="openpyxl")
    return output_path

if __name__ == "__main__":
    out_file = generate_sample_financial_data()
    print(f"تم إنشاء ملف البيانات التجريبي بنجاح: {out_file}")
