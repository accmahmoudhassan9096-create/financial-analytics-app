import io
import os
import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

from data_processor import (
    map_dataframe_columns,
    clean_financial_data,
    calculate_kpis,
    get_monthly_summary
)
from sample_data import generate_sample_financial_data

# إعداد الصفحة
st.set_page_config(
    page_title="منظومة التحليل المالي الذكي",
    page_icon="💼",
    layout="wide",
    initial_sidebar_state="expanded"
)

# تخصيص التصميم والاتجاه (RTL) والألوان للواجهة العربية
st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap');
    
    html, body, [class*="css"], [class*="st-"] {
        font-family: 'Cairo', sans-serif !important;
        direction: rtl;
        text-align: right;
    }
    
    .stMetric {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        padding: 14px 18px;
        border-radius: 12px;
        box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    
    .stMetric label {
        font-size: 0.9rem !important;
        color: #64748b !important;
        font-weight: 600;
    }
    
    .stMetric div[data-testid="stMetricValue"] {
        font-size: 1.6rem !important;
        font-weight: 700;
        color: #0f172a;
    }

    div[data-testid="stSidebarNav"] {
        direction: rtl;
    }
    
    .header-box {
        background: linear-gradient(135deg, #1e3a8a 0%, #0284c7 100%);
        color: white;
        padding: 24px;
        border-radius: 16px;
        margin-bottom: 24px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    }
    
    .header-box h1 {
        margin: 0;
        font-size: 1.9rem;
        font-weight: 800;
        color: #ffffff;
    }
    
    .header-box p {
        margin: 8px 0 0 0;
        color: #e0f2fe;
        font-size: 1rem;
    }
</style>
""", unsafe_allow_html=True)

# ترويسة الصفحة
st.markdown("""
<div class="header-box">
    <h1>💼 منظومة التحليل المالي ولوحة التحكم التنفيذية</h1>
    <p>منصة مستقلة لتحليل الإيرادات، المصروفات، قائمة الدخل (P&L)، وحركة التدفقات النقدية للشركة بدقة وسهولة.</p>
</div>
""", unsafe_allow_html=True)

# الشريط الجانبي (تحميل البيانات والفلاتر)
with st.sidebar:
    st.header("📂 مصدر البيانات")
    
    base_dir = os.path.dirname(__file__) or "."
    sample_file_path = os.path.join(base_dir, "sample_financial_data.xlsx")
    if not os.path.exists(sample_file_path):
        try:
            generate_sample_financial_data(sample_file_path)
        except Exception:
            pass

    uploaded_file = st.file_uploader(
        "ارفع ملف البيانات المالية (Excel أو CSV):",
        type=["xlsx", "xls", "csv"],
        help="الملف يمكن أن يحتوي على أعمدة: التاريخ، المبلغ، النوع (إيراد/مصروف)، التصنيف، الوصف، إلخ."
    )

    use_sample = False
    if uploaded_file is None:
        st.info("💡 يمكنك تجربة المنصة مباشرة باستخدام بيانات تجريبية واقعية.")
        if st.button("📊 تحميل البيانات التجريبية", use_container_width=True, type="primary"):
            st.session_state["use_sample"] = True

    if st.session_state.get("use_sample", False) and uploaded_file is None:
        use_sample = True

# تحميل البيانات في الذاكرة
raw_df = None
if uploaded_file is not None:
    st.session_state["use_sample"] = False
    try:
        if uploaded_file.name.endswith(".csv"):
            raw_df = pd.read_csv(uploaded_file)
        else:
            raw_df = pd.read_excel(uploaded_file)
        st.sidebar.success(f"تم تحميل الملف بنجاح ({len(raw_df)} سجل)")
    except Exception as e:
        st.sidebar.error(f"خطأ أثناء قراءة الملف: {e}")
elif use_sample:
    raw_df = pd.read_excel(sample_file_path)
    st.sidebar.success("يتم الآن عرض البيانات التجريبية")

if raw_df is None:
    st.warning("👈 الرجاء رفع ملف إكسل/CSV من الشريط الجانبي أو الضغط على 'تحميل البيانات التجريبية' للبدء.")
    st.stop()

# معالجة ومطابقة الأعمدة
_, col_map = map_dataframe_columns(raw_df)

with st.sidebar.expander("⚙️ مطابقة وتخصيص الأعمدة", expanded=False):
    st.caption("التعرف التلقائي على الأعمدة:")
    for std_col in ["date", "amount", "type", "category", "department", "status"]:
        options = ["(تلقائي)"] + list(raw_df.columns)
        current_val = col_map.get(std_col, "(تلقائي)")
        idx = options.index(current_val) if current_val in options else 0
        selected = st.selectbox(f"عمود {std_col}", options, index=idx, key=f"col_{std_col}")
        if selected != "(تلقائي)":
            col_map[std_col] = selected

clean_df = clean_financial_data(raw_df, col_map)

# فلاتر البحث في الشريط الجانبي
with st.sidebar:
    st.markdown("---")
    st.header("🔍 فلاتر التحليل")
    
    # فلتر التواريخ
    min_date = clean_df["Date"].min().date() if not clean_df.empty else pd.Timestamp.now().date()
    max_date = clean_df["Date"].max().date() if not clean_df.empty else pd.Timestamp.now().date()
    
    date_range = st.date_input(
        "النطاق الزمني:",
        value=(min_date, max_date),
        min_value=min_date,
        max_value=max_date
    )
    
    # فلتر الأقسام / مراكز التكلفة
    all_depts = sorted(clean_df["Department"].unique().tolist())
    selected_depts = st.multiselect("مركز التكلفة / القسم:", all_depts, default=all_depts)
    
    # فلتر التصنيفات
    all_cats = sorted(clean_df["Category"].unique().tolist())
    selected_cats = st.multiselect("التصنيفات المالية:", all_cats, default=all_cats)

# تطبيق الفلاتر
filtered_df = clean_df.copy()
if isinstance(date_range, tuple) and len(date_range) == 2:
    start_dt, end_dt = pd.to_datetime(date_range[0]), pd.to_datetime(date_range[1]) + pd.Timedelta(days=1)
    filtered_df = filtered_df[(filtered_df["Date"] >= start_dt) & (filtered_df["Date"] < end_dt)]

if selected_depts:
    filtered_df = filtered_df[filtered_df["Department"].isin(selected_depts)]

if selected_cats:
    filtered_df = filtered_df[filtered_df["Category"].isin(selected_cats)]

# حساب المؤشرات
kpis = calculate_kpis(filtered_df)
monthly_summary = get_monthly_summary(filtered_df)

# تبويبات لوحة التحكم
tab1, tab2, tab3, tab4 = st.tabs([
    "📈 لوحة المؤشرات والأرباح (P&L)",
    "📊 تفصيل المصروفات والإيرادات",
    "💧 حركة التدفقات النقدية (Cash Flow)",
    "📑 سجل الحركات وتصدير التقارير"
])

# ----------------- التبويب 1: نظرة عامة و P&L -----------------
with tab1:
    st.subheader("📌 المؤشرات المالية الرئيسية")
    
    col1, col2, col3, col4 = st.columns(4)
    with col1:
        st.metric(
            label="إجمالي الإيرادات",
            value=f"{kpis['total_revenue']:,.2f}",
            delta=f"{kpis['tx_count']} حركة"
        )
    with col2:
        st.metric(
            label="إجمالي المصروفات",
            value=f"{kpis['total_expenses']:,.2f}",
            delta_color="inverse"
        )
    with col3:
        st.metric(
            label="صافي الأرباح (P&L)",
            value=f"{kpis['net_profit']:,.2f}",
            delta=f"هامش {kpis['profit_margin']:.1f}%"
        )
    with col4:
        st.metric(
            label="صافي التدفق النقدي الفعلي",
            value=f"{kpis['net_cash_flow']:,.2f}",
            help="المقبوضات النقدية المحصلة فعلاً مطروحاً منها المدفوعات المسددة فعلاً"
        )

    st.markdown("---")
    
    # رسم بياني: اتجاه الإيرادات والمصروفات وصافي الربح
    st.subheader("📊 مسار الإيرادات والمصروفات وصافي الربح الشهري")
    if not monthly_summary.empty:
        fig_trend = go.Figure()
        
        fig_trend.add_trace(go.Bar(
            x=monthly_summary["YearMonth"],
            y=monthly_summary["الإيرادات"],
            name="الإيرادات",
            marker_color="#10b981"
        ))
        
        fig_trend.add_trace(go.Bar(
            x=monthly_summary["YearMonth"],
            y=monthly_summary["المصروفات"],
            name="المصروفات",
            marker_color="#ef4444"
        ))
        
        fig_trend.add_trace(go.Scatter(
            x=monthly_summary["YearMonth"],
            y=monthly_summary["صافي الربح"],
            name="صافي الربح",
            mode="lines+markers",
            line=dict(color="#2563eb", width=3),
            marker=dict(size=7)
        ))
        
        fig_trend.update_layout(
            barmode="group",
            xaxis_title="الشهر",
            yaxis_title="المبلغ",
            legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
            margin=dict(l=20, r=20, t=30, b=20),
            hovermode="x unified"
        )
        st.plotly_chart(fig_trend, use_container_width=True)
    else:
        st.info("لا توجد بيانات للفترة المحددة.")

# ----------------- التبويب 2: تفصيل المصروفات والإيرادات -----------------
with tab2:
    col_exp, col_rev = st.columns(2)
    
    with col_exp:
        st.subheader("🔴 توزيع المصروفات حسب التصنيف")
        exp_df = filtered_df[filtered_df["Type"] == "مصروف"]
        if not exp_df.empty:
            cat_exp = exp_df.groupby("Category")["Amount"].sum().reset_index()
            fig_exp_pie = px.pie(
                cat_exp,
                values="Amount",
                names="Category",
                hole=0.45,
                color_discrete_sequence=px.colors.sequential.Reds_r
            )
            fig_exp_pie.update_traces(textposition="inside", textinfo="percent+label")
            fig_exp_pie.update_layout(margin=dict(l=10, r=10, t=20, b=20))
            st.plotly_chart(fig_exp_pie, use_container_width=True)
        else:
            st.info("لا توجد مصروفات مسجلة.")

    with col_rev:
        st.subheader("🟢 مصادر الإيرادات حسب التصنيف")
        rev_df = filtered_df[filtered_df["Type"] == "إيراد"]
        if not rev_df.empty:
            cat_rev = rev_df.groupby("Category")["Amount"].sum().reset_index()
            fig_rev_pie = px.pie(
                cat_rev,
                values="Amount",
                names="Category",
                hole=0.45,
                color_discrete_sequence=px.colors.sequential.Greens_r
            )
            fig_rev_pie.update_traces(textposition="inside", textinfo="percent+label")
            fig_rev_pie.update_layout(margin=dict(l=10, r=10, t=20, b=20))
            st.plotly_chart(fig_rev_pie, use_container_width=True)
        else:
            st.info("لا توجد إيرادات مسجلة.")

    st.markdown("---")
    st.subheader("🏢 توزيع الأداء المالي حسب الأقسام ومراكز التكلفة")
    dept_pnl = filtered_df.groupby(["Department", "Type"])["Amount"].sum().unstack(fill_value=0.0).reset_index()
    if "إيراد" not in dept_pnl.columns:
        dept_pnl["إيراد"] = 0.0
    if "مصروف" not in dept_pnl.columns:
        dept_pnl["مصروف"] = 0.0
    dept_pnl["الصافي"] = dept_pnl["إيراد"] - dept_pnl["مصروف"]

    fig_dept = px.bar(
        dept_pnl,
        x="Department",
        y=["إيراد", "مصروف"],
        barmode="group",
        color_discrete_map={"إيراد": "#10b981", "مصروف": "#ef4444"},
        labels={"value": "المبلغ", "Department": "القسم / مركز التكلفة", "variable": "النوع"}
    )
    st.plotly_chart(fig_dept, use_container_width=True)

# ----------------- التبويب 3: حركة التدفقات النقدية -----------------
with tab3:
    st.subheader("💧 تحليل التدفقات النقدية والسيولة الفعلية")
    
    col_c1, col_c2, col_c3 = st.columns(3)
    with col_c1:
        st.metric("المقبوضات النقدية المحصلة", f"{kpis['cash_inflow']:,.2f}")
    with col_c2:
        st.metric("المدفوعات النقدية المسددة", f"{kpis['cash_outflow']:,.2f}")
    with col_c3:
        st.metric("مستحقات معلقة للقبض (Receivables)", f"{kpis['receivables']:,.2f}")

    st.markdown("---")
    
    st.subheader("📈 مسار التدفق النقدي التراكمي (Cumulative Cash Flow)")
    if not monthly_summary.empty:
        fig_cum = go.Figure()
        fig_cum.add_trace(go.Scatter(
            x=monthly_summary["YearMonth"],
            y=monthly_summary["التدفق النقدي التراكمي"],
            mode="lines+markers",
            fill="tozeroy",
            line=dict(color="#0ea5e9", width=3),
            name="التراكمي"
        ))
        fig_cum.update_layout(
            xaxis_title="الشهر",
            yaxis_title="الرصيد التراكمي",
            margin=dict(l=20, r=20, t=20, b=20)
        )
        st.plotly_chart(fig_cum, use_container_width=True)
    else:
        st.info("لا توجد بيانات كافية لحساب التدفق التراكمي.")

# ----------------- التبويب 4: سجل الحركات وتصدير التقارير -----------------
with tab4:
    st.subheader("📑 جدول الحركات المالية المفصلة")
    
    # أزرار التصدير
    col_d1, col_d2 = st.columns([1, 4])
    with col_d1:
        # تصدير إلى إكسل
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine="xlsxwriter") as writer:
            filtered_df.to_excel(writer, index=False, sheet_name="Financial_Data")
            monthly_summary.to_excel(writer, index=False, sheet_name="Monthly_Summary")
        excel_data = output.getvalue()
        
        st.download_button(
            label="📥 تصدير التقرير إلى Excel",
            data=excel_data,
            file_name="تقرير_التحليل_المالي.xlsx",
            mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            type="primary"
        )
        
    table_df = filtered_df[[
        "Date", "Type", "Category", "Amount", "Description", "Department", "Status"
    ]].copy()
    table_df["Date"] = table_df["Date"].dt.strftime("%Y-%m-%d")
    table_df["Amount"] = table_df["Amount"].apply(lambda x: f"{x:,.2f}")
    
    st.dataframe(
        table_df.rename(columns={
            "Date": "التاريخ",
            "Type": "نوع الحركة",
            "Category": "التصنيف",
            "Amount": "المبلغ",
            "Description": "الوصف والبيان",
            "Department": "مركز التكلفة / القسم",
            "Status": "الحالة"
        }),
        use_container_width=True,
        hide_index=True
    )
