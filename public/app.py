import io
import os
import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

from data_processor import (
    load_any_sheet,
    is_rental_operations_sheet,
    process_rental_sheet,
    calculate_rental_kpis,
    load_company_fleet,
    analyze_fleet_performance,
    extract_contracts_analysis,
    is_excluded_branch
)

# إعداد الصفحة
st.set_page_config(
    page_title="منظومة التحليل المالي والقرارات التنفيذية",
    page_icon="🚗",
    layout="wide",
    initial_sidebar_state="expanded"
)

# تحميل أيقونات Font Awesome لعرض أيقونة ملف إكسل بوضوح
st.markdown('<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">', unsafe_allow_html=True)

# تخصيص التصميم والاتجاه (RTL) والألوان للواجهة العربية
st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
    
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
        font-size: 0.88rem !important;
        color: #64748b !important;
        font-weight: 700;
    }
    
    .stMetric div[data-testid="stMetricValue"] {
        font-size: 1.55rem !important;
        font-weight: 800;
        color: #0f172a;
    }

    .header-box {
        background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #0284c7 100%);
        color: white;
        padding: 22px 28px;
        border-radius: 16px;
        margin-bottom: 22px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
    }
    
    .header-box h1 {
        margin: 0;
        font-size: 1.85rem;
        font-weight: 900;
        color: #ffffff;
    }
    
    .header-box p {
        margin: 6px 0 0 0;
        color: #bae6fd;
        font-size: 0.98rem;
    }
    
    .badge-card {
        background: #f8fafc;
        border-right: 4px solid #0284c7;
        padding: 10px 14px;
        border-radius: 8px;
        font-size: 0.88rem;
        color: #334155;
        margin-bottom: 12px;
    }
</style>
""", unsafe_allow_html=True)

# ترويسة المنظومة
st.markdown("""
<div class="header-box">
    <h1>🚗 منظومة التحليل المالي والقرارات التشغيلية اليومية</h1>
    <p>تحليل فوري لحركات الصناديق، التحصيلات، أداء الفروع، تدقيق الخصومات، والسيولة النقدية لدعم القرار المالي.</p>
</div>
""", unsafe_allow_html=True)

# الشريط الجانبي: رفع الملف والفلاتر
with st.sidebar:
    st.header("📂 رفع الشيت اليومي")
    
    sample_xml_path = os.path.join(os.path.dirname(__file__) or ".", "sample_car_rental.xml")
    sample_xlsx_path = os.path.join(os.path.dirname(__file__) or ".", "sample_car_rental.xlsx")

    uploaded_file = st.file_uploader(
        "ارفع ملف الشيت اليومي (Excel أو XML أو CSV):",
        type=["xlsx", "xls", "xml", "csv"],
        help="ارفع شيت العمليات اليومية المستخرج من نظام الشركة مباشرة."
    )

    use_sample = False
    if uploaded_file is None:
        st.info("💡 يمكنك فحص المنظومة على الشيت اليومي الفعلي بنقرة زر واحدة:")
        if st.button("📊 تشغيل الشيت اليومي الفعلي", use_container_width=True, type="primary"):
            st.session_state["load_real_sample"] = True

    if st.session_state.get("load_real_sample", False) and uploaded_file is None:
        use_sample = True



# تحميل البيانات
df_raw = None
if uploaded_file is not None:
    st.session_state["load_real_sample"] = False
    try:
        df_raw = load_any_sheet(uploaded_file)
        st.sidebar.success(f"تم تحميل الملف ({len(df_raw)} حركة)")
    except Exception as e:
        st.sidebar.error(f"خطأ أثناء قراءة الملف: {e}")
elif use_sample:
    if os.path.exists(sample_xml_path):
        df_raw = load_any_sheet(sample_xml_path)
    elif os.path.exists(sample_xlsx_path):
        df_raw = load_any_sheet(sample_xlsx_path)
    st.sidebar.success(f"يتم الآن تحليل شيت اليوم الفعلي ({len(df_raw)} حركة)")

if df_raw is None or df_raw.empty:
    st.warning("👈 الرجاء رفع ملف الشيت من الشريط الجانبي أو الضغط على 'تشغيل الشيت اليومي الفعلي' للبدء.")
    st.stop()

# معالجة الشيت
df = process_rental_sheet(df_raw)

# كل الفروع داخلة في الحساب بما فيها الفرع 0 والإدارة الرئيسية

# فلاتر الشريط الجانبي
with st.sidebar:
    st.markdown("---")
    st.header("🔍 فلاتر القرار المالي")
    
    # فلاتر الشهور والأيام
    df["Month_Str"] = df["Date"].dt.strftime("%Y-%m")
    df["Day_Str"] = df["Date"].dt.strftime("%Y-%m-%d")
    
    all_months = ["كل الشهور"] + sorted(df["Month_Str"].unique().tolist(), reverse=True)
    selected_month = st.selectbox("📅 تصفية حسب الشهر:", all_months)
    
    avail_days_df = df if selected_month == "كل الشهور" else df[df["Month_Str"] == selected_month]
    all_days = ["كل الأيام"] + sorted(avail_days_df["Day_Str"].unique().tolist(), reverse=True)
    selected_day = st.selectbox("🗓️ تصفية حسب اليوم:", all_days)

    # فلتر الفروع
    all_branches = sorted(df["Branch"].unique().tolist())
    selected_branches = st.multiselect("الفروع:", all_branches, default=all_branches)
    
    # فلتر وسيلة الدفع
    all_payment_cats = sorted(df["Payment_Category"].unique().tolist())
    selected_payments = st.multiselect("طريقة التحصيل:", all_payment_cats, default=all_payment_cats)
    
    # فلتر نوع الحركة
    all_actions = sorted(df["Action_Type"].unique().tolist())
    selected_actions = st.multiselect("نوع الحركة:", all_actions, default=all_actions)
    
    # فلتر الموظف
    all_employees = sorted(df["Employee"].unique().tolist())
    selected_employees = st.multiselect("الموظف:", all_employees, default=all_employees)

# تطبيق الفلاتر
mask = (
    (df["Branch"].isin(selected_branches)) &
    (df["Payment_Category"].isin(selected_payments)) &
    (df["Action_Type"].isin(selected_actions)) &
    (df["Employee"].isin(selected_employees))
)
if selected_month != "كل الشهور":
    mask = mask & (df["Month_Str"] == selected_month)
if selected_day != "كل الأيام":
    mask = mask & (df["Day_Str"] == selected_day)

filtered_df = df[mask].copy()

# حساب المؤشرات
kpis = calculate_rental_kpis(filtered_df)

# تبويبات التحليل والقرار المالي
tab1, tab2, tab3, tab4, tab5, tab6, tab7, tab8 = st.tabs([
    "📈 لوحة القرار المالي اليومي",
    "🏢 تقرير مقارنة الفروع",
    "🔄 مصادر الإيرادات والأنشطة",
    "⚠️ تدقيق الخصومات والفاقد المالي",
    "💵 حركة الصناديق وتسليم المشرفين",
    "👥 إنتاجية الموظفين والسيارات",
    "🚗 أسطول الشركة ومعدلات التشغيل اليومي",
    "📑 مستكشف السجلات والتصدير"
])

# ----------------- التبويب 1: نظرة عامة والمؤشرات التنفيذية -----------------
with tab1:
    st.subheader("📌 مؤشرات السيولة والأداء المالي لليوم")
    
    c1, c2, c3, c4 = st.columns(4)
    with c1:
        st.metric(
            label="إجمالي المقبوضات (Inflow)",
            value=f"{kpis['total_inflow']:,.2f} ر.س",
            delta=f"{kpis['tx_count']} حركة مسجلة"
        )
    with c2:
        st.metric(
            label="إجمالي المدفوعات (Outflow)",
            value=f"{kpis['total_outflow']:,.2f} ر.س",
            delta_color="inverse"
        )
    with c3:
        st.metric(
            label="صافي التدفق المالي المحصل",
            value=f"{kpis['net_cash']:,.2f} ر.س",
            help="إجمالي المقبوضات النقدية والبنكية مطروحاً منها المصروفات والاستردادات"
        )
    with c4:
        st.metric(
            label="إجمالي الخصومات الممنوحة",
            value=f"{kpis['total_discounts']:,.2f} ر.س",
            delta=f"{len(filtered_df[filtered_df['Discount_Amount'] > 0])} سند خصم",
            delta_color="inverse"
        )

    st.markdown("---")

    col_pay_chart, col_hourly_chart = st.columns(2)
    with col_pay_chart:
        st.subheader("💳 قنوات التحصيل ووسائل السداد")
        pay_summary = filtered_df[filtered_df["قبض"] > 0].groupby("Payment_Category")["قبض"].sum().reset_index()
        if not pay_summary.empty:
            fig_pay = px.pie(
                pay_summary,
                values="قبض",
                names="Payment_Category",
                hole=0.45,
                color="Payment_Category",
                color_discrete_map={
                    "بطاقة مدى (شبكة)": "#0284c7",
                    "تحويل بنكي": "#10b981",
                    "نقداً (كاش)": "#f59e0b",
                    "تابي (تقسيط)": "#8b5cf6",
                    "قيد محاسبي / فاتورة": "#64748b"
                }
            )
            fig_pay.update_traces(textposition="inside", textinfo="percent+label")
            fig_pay.update_layout(margin=dict(l=10, r=10, t=10, b=10))
            st.plotly_chart(fig_pay, use_container_width=True)
            
            # ملخص سريع لقنوات الدفع
            digital_total = kpis['pos_mada'] + kpis['bank_transfer'] + kpis['tabby']
            digital_pct = (digital_total / kpis['total_inflow'] * 100) if kpis['total_inflow'] > 0 else 0
            st.caption(f"💡 **نسبة التحصيل الرقمي (مدى + تحويلات + تابي):** `{digital_pct:.1f}%` مقابل `{100-digital_pct:.1f}%` تحصيل نقدي (كاش).")
        else:
            st.info("لا توجد مقبوضات في الفترة المحددة.")

    with col_hourly_chart:
        st.subheader("⏰ مسار التحصيل والمصروفات حسب ساعات اليوم")
        hourly = filtered_df.groupby("Time_Hour")[["قبض", "صرف"]].sum().reset_index()
        if not hourly.empty:
            fig_hour = go.Figure()
            fig_hour.add_trace(go.Bar(
                x=hourly["Time_Hour"],
                y=hourly["قبض"],
                name="مقبوضات",
                marker_color="#10b981"
            ))
            fig_hour.add_trace(go.Bar(
                x=hourly["Time_Hour"],
                y=hourly["صرف"],
                name="مدفوعات",
                marker_color="#ef4444"
            ))
            fig_hour.update_layout(
                barmode="group",
                xaxis_title="الساعة (24h)",
                yaxis_title="المبلغ (ر.س)",
                legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
                margin=dict(l=10, r=10, t=20, b=10)
            )
            st.plotly_chart(fig_hour, use_container_width=True)
        else:
            st.info("لا توجد بيانات زمنية.")

# ----------------- التبويب 2: تقرير مقارنة الفروع -----------------
with tab2:
    st.subheader("🏢 مقارنة وترتيب الفروع حسب الإيراد والنشاط")
    
    branch_agg = filtered_df.groupby("Branch").agg(
        إجمالي_المقبوضات=("قبض", "sum"),
        إجمالي_المدفوعات=("صرف", "sum"),
        صافي_الفرع=("صافي_المبلغ", "sum"),
        إجمالي_الخصومات=("Discount_Amount", "sum"),
        الكاش_المسلم=("Handover_Amount", "sum"),
        عدد_العمليات=("رقم السند", "count")
    ).reset_index().sort_values(by="إجمالي_المقبوضات", ascending=False)

    col_b1, col_b2 = st.columns([3, 2])
    with col_b1:
        fig_branches = px.bar(
            branch_agg,
            x="إجمالي_المقبوضات",
            y="Branch",
            orientation="h",
            color="إجمالي_المقبوضات",
            color_continuous_scale="Blues",
            labels={"إجمالي_المقبوضات": "المقبوضات (ر.س)", "Branch": "الفرع"},
            title="ترتيب الفروع حسب حجم التحصيل"
        )
        fig_branches.update_layout(yaxis=dict(autorange="reversed"), margin=dict(l=10, r=10, t=30, b=10))
        st.plotly_chart(fig_branches, use_container_width=True)

    with col_b2:
        # تفصيل طرق الدفع لكل فرع
        branch_pay = filtered_df[filtered_df["قبض"] > 0].groupby(["Branch", "Payment_Category"])["قبض"].sum().reset_index()
        fig_b_pay = px.bar(
            branch_pay,
            x="Branch",
            y="قبض",
            color="Payment_Category",
            title="قنوات التحصيل بكل فرع",
            labels={"قبض": "المبلغ (ر.س)", "Branch": "الفرع", "Payment_Category": "القناة"}
        )
        fig_b_pay.update_layout(margin=dict(l=10, r=10, t=30, b=10), xaxis_tickangle=-45)
        st.plotly_chart(fig_b_pay, use_container_width=True)

    st.markdown("#### 📋 جدول تفصيل الأداء المالي لكل فرع")
    st.dataframe(
        branch_agg.rename(columns={
            "Branch": "اسم الفرع",
            "إجمالي_المقبوضات": "إجمالي المقبوضات (ر.س)",
            "إجمالي_المدفوعات": "إجمالي المدفوعات (ر.س)",
            "صافي_الفرع": "صافي الفرع (ر.س)",
            "إجمالي_الخصومات": "الخصومات الممنوحة (ر.س)",
            "الكاش_المسلم": "الكاش المسلم للمشرفين (ر.س)",
            "عدد_العمليات": "عدد الحركات"
        }).style.format({
            "إجمالي المقبوضات (ر.س)": "{:,.2f}",
            "إجمالي المدفوعات (ر.س)": "{:,.2f}",
            "صافي الفرع (ر.س)": "{:,.2f}",
            "الخصومات الممنوحة (ر.س)": "{:,.2f}",
            "الكاش المسلم للمشرفين (ر.س)": "{:,.2f}",
            "عدد الحركات": "{:d}"
        }),
        use_container_width=True,
        hide_index=True
    )

    # أداة مقارنة فرعين رأساً برأس
    st.markdown("---")
    st.markdown("#### ⚖️ مقارنة فرعين رأساً برأس (Branch Head-to-Head)")
    col_sel_b1, col_sel_b2 = st.columns(2)
    with col_sel_b1:
        comp_b1 = st.selectbox("الفرع الأول:", all_branches, index=0)
    with col_sel_b2:
        comp_b2 = st.selectbox("الفرع الثاني:", all_branches, index=min(1, len(all_branches)-1))

    if comp_b1 and comp_b2:
        df_b1 = filtered_df[filtered_df["Branch"] == comp_b1]
        df_b2 = filtered_df[filtered_df["Branch"] == comp_b2]

        in_b1, in_b2 = float(df_b1["قبض"].sum()), float(df_b2["قبض"].sum())
        tx_b1, tx_b2 = len(df_b1), len(df_b2)
        disc_b1, disc_b2 = float(df_b1["Discount_Amount"].sum()), float(df_b2["Discount_Amount"].sum())

        cb1, cb2, cb3 = st.columns(3)
        with cb1:
            diff_in = in_b1 - in_b2
            st.metric(f"مقبوضات {comp_b1}", f"{in_b1:,.2f} ر.س", delta=f"{diff_in:,.2f} ر.س مقارنة بـ {comp_b2}")
        with cb2:
            st.metric(f"مقبوضات {comp_b2}", f"{in_b2:,.2f} ر.س")
        with cb3:
            st.metric("عدد الحركات", f"{comp_b1}: {tx_b1} حركة", delta=f"مقابل {tx_b2} حركة لـ {comp_b2}")

# ----------------- التبويب 3: مصادر الإيرادات والأنشطة -----------------
with tab3:
    st.subheader("🔄 تحليل أنشطة التأجير وتوزيع مصادر الدخل")
    
    col_act1, col_act2 = st.columns(2)
    with col_act1:
        action_inflow = filtered_df[filtered_df["قبض"] > 0].groupby("Action_Type")["قبض"].sum().reset_index().sort_values(by="قبض", ascending=False)
        fig_act = px.pie(
            action_inflow,
            values="قبض",
            names="Action_Type",
            hole=0.4,
            title="مساهمة كل نشاط تشغيلي في الإيرادات",
            color_discrete_sequence=px.colors.sequential.Teal
        )
        st.plotly_chart(fig_act, use_container_width=True)

    with col_act2:
        action_counts = filtered_df["Action_Type"].value_counts().reset_index()
        action_counts.columns = ["Action_Type", "Count"]
        fig_act_cnt = px.bar(
            action_counts.head(10),
            x="Count",
            y="Action_Type",
            orientation="h",
            title="أكثر الحركات تكراراً (عدد العمليات)",
            color="Count",
            color_continuous_scale="Viridis",
            labels={"Count": "عدد الحركات", "Action_Type": "نوع الحركة"}
        )
        fig_act_cnt.update_layout(yaxis=dict(autorange="reversed"))
        st.plotly_chart(fig_act_cnt, use_container_width=True)

    # تحليل العقود الملغاة
    cancel_df = filtered_df[filtered_df["Action_Type"].str.contains("إلغاء|الغاء", case=False, na=False)]
    if not cancel_df.empty:
        st.markdown(f"#### ⚠️ تنبيه العقود الملغاة ({len(cancel_df)} عقد ملغي اليوم)")
        st.dataframe(
            cancel_df[["رقم السند", "Branch", "اسم العميل", "Plate", "رقم العقد", "البــيـان", "Employee"]].rename(columns={
                "رقم السند": "رقم السند",
                "Branch": "الفرع",
                "اسم العميل": "العميل",
                "Plate": "رقم اللوحة",
                "رقم العقد": "العقد",
                "البــيـان": "سبب الإلغاء والبيان",
                "Employee": "الموظف"
            }),
            use_container_width=True,
            hide_index=True
        )

    # تقرير دورة حياة العقود وأعلى الفروع في العقود الجديدة
    st.markdown("---")
    st.markdown("### 📑 تقرير دورة حياة العقود وأعلى الفروع في العقود الجديدة")

    cnt_kpis, cnt_leaderboard, new_cnt_df, ext_cnt_df, closed_cnt_df = extract_contracts_analysis(filtered_df)

    ck1, ck2, ck3, ck4 = st.columns(4)
    with ck1:
        st.metric("العقود المفتوحة جديداً", f"{cnt_kpis['new_count']} عقد جديد", delta=f"{cnt_kpis['new_inflow']:,.2f} ر.س مقبوضات")
    with ck2:
        st.metric("تمديدات العقود", f"{cnt_kpis['ext_count']} تمديد", delta=f"{cnt_kpis['ext_inflow']:,.2f} ر.س إيراد")
    with ck3:
        st.metric("العقود المغلقة والمصفاة", f"{cnt_kpis['closed_count']} عقد مصفى", delta=f"{cnt_kpis['closed_inflow']:,.2f} ر.س تسويات")
    with ck4:
        st.metric("أعلى فرع في العقود الجديدة 🏆", cnt_kpis['top_branch'], delta=f"{cnt_kpis['retention_rate']:.1f}% معدل الاستبقاء")

    st.markdown("#### 🏆 ترتيب الفروع في استقطاب العقود الجديدة ومعدلات الاستبقاء")
    col_l1, col_l2 = st.columns([3, 2])
    with col_l1:
        if not cnt_leaderboard.empty:
            fig_l = px.bar(
                cnt_leaderboard.head(10),
                x="New_Count",
                y="Branch",
                orientation="h",
                color="New_Count",
                color_continuous_scale="Greens",
                labels={"New_Count": "عدد العقود الجديدة", "Branch": "الفرع"},
                title="أعلى الفروع في عدد العقود الجديدة"
            )
            fig_l.update_layout(yaxis=dict(autorange="reversed"), margin=dict(l=10, r=10, t=30, b=10))
            st.plotly_chart(fig_l, use_container_width=True)
    with col_l2:
        if not cnt_leaderboard.empty:
            fig_pie_cnt = px.pie(
                values=[cnt_kpis['new_count'], cnt_kpis['ext_count'], cnt_kpis['closed_count']],
                names=["عقود جديدة", "تمديدات", "إغلاقات وتصفية"],
                color_discrete_sequence=["#10b981", "#0284c7", "#f59e0b"],
                title="مزيج حركات العقود"
            )
            st.plotly_chart(fig_pie_cnt, use_container_width=True)

    if not cnt_leaderboard.empty:
        st.dataframe(
            cnt_leaderboard.rename(columns={
                "Branch": "الفرع",
                "New_Count": "العقود الجديدة المفتوحة",
                "New_Inflow": "مقبوضات العقود الجديدة (ر.س)",
                "Ext_Count": "تمديدات العقود",
                "Ext_Inflow": "إيرادات التمديد (ر.س)",
                "Closed_Count": "العقود المغلقة",
                "Retention_Rate": "معدل الاستبقاء %"
            }).style.format({
                "مقبوضات العقود الجديدة (ر.س)": "{:,.2f}",
                "إيرادات التمديد (ر.س)": "{:,.2f}",
                "معدل الاستبقاء %": "{:.1f}%"
            }),
            use_container_width=True,
            hide_index=True
        )

# ----------------- التبويب 4: تدقيق الخصومات والفاقد المالي -----------------
with tab4:
    st.subheader("⚠️ تدقيق وضبط الخصومات (Discounts Audit)")
    
    disc_df = filtered_df[filtered_df["Discount_Amount"] > 0]
    total_disc = disc_df["Discount_Amount"].sum()
    
    cd1, cd2, cd3 = st.columns(3)
    with cd1:
        st.metric("إجمالي مبالغ الخصم الممنوحة", f"{total_disc:,.2f} ر.س")
    with cd2:
        st.metric("عدد سندات الخصم", f"{len(disc_df)} سند")
    with cd3:
        disc_ratio = (total_disc / kpis["total_inflow"] * 100) if kpis["total_inflow"] > 0 else 0
        st.metric("نسبة الخصم من إجمالي التحصيل", f"{disc_ratio:.2f}%")

    st.markdown("---")
    
    col_disc_b, col_disc_emp = st.columns(2)
    with col_disc_b:
        st.markdown("##### 🏢 الفروع الأكثر منحاً للخصومات")
        b_disc = disc_df.groupby("Branch")["Discount_Amount"].sum().reset_index().sort_values(by="Discount_Amount", ascending=False)
        fig_b_disc = px.bar(
            b_disc.head(8),
            x="Discount_Amount",
            y="Branch",
            orientation="h",
            color="Discount_Amount",
            color_continuous_scale="Reds",
            labels={"Discount_Amount": "مبلغ الخصم (ر.س)", "Branch": "الفرع"}
        )
        fig_b_disc.update_layout(yaxis=dict(autorange="reversed"))
        st.plotly_chart(fig_b_disc, use_container_width=True)

    with col_disc_emp:
        st.markdown("##### 👤 الموظفون الأكثر تسجيلاً لسندات الخصم")
        emp_disc = disc_df.groupby("Employee")["Discount_Amount"].sum().reset_index().sort_values(by="Discount_Amount", ascending=False)
        fig_emp_disc = px.bar(
            emp_disc.head(8),
            x="Discount_Amount",
            y="Employee",
            orientation="h",
            color="Discount_Amount",
            color_continuous_scale="Purples",
            labels={"Discount_Amount": "مبلغ الخصم (ر.س)", "Employee": "الموظف"}
        )
        fig_emp_disc.update_layout(yaxis=dict(autorange="reversed"))
        st.plotly_chart(fig_emp_disc, use_container_width=True)

    st.markdown("##### 📋 تفاصيل سندات الخصم المسجلة")
    st.dataframe(
        disc_df[["رقم السند", "Branch", "اسم العميل", "Plate", "Discount_Amount", "البــيـان", "Employee"]].rename(columns={
            "رقم السند": "السند",
            "Branch": "الفرع",
            "اسم العميل": "العميل",
            "Plate": "اللوحة",
            "Discount_Amount": "قيمة الخصم (ر.س)",
            "البــيـان": "مبرر وتفاصيل الخصم",
            "Employee": "الموظف"
        }).style.format({"قيمة الخصم (ر.س)": "{:,.2f}"}),
        use_container_width=True,
        hide_index=True
    )

# ----------------- التبويب 5: حركة الصناديق وتسليم المشرفين -----------------
with tab5:
    st.subheader("💵 تدقيق حركة الكاش وتسليمات المشرفين")
    
    handovers_df = filtered_df[filtered_df["Handover_Amount"] > 0]
    total_handovers = handovers_df["Handover_Amount"].sum()
    total_cash_collected = filtered_df[filtered_df["Payment_Category"] == "نقداً (كاش)"]["قبض"].sum()
    cash_in_branches = total_cash_collected - total_handovers

    c_c1, c_c2, c_c3 = st.columns(3)
    with c_c1:
        st.metric("إجمالي الكاش المحصل من العملاء", f"{total_cash_collected:,.2f} ر.س")
    with c_c2:
        st.metric("إجمالي الكاش المسلم للمشرفين", f"{total_handovers:,.2f} ر.س")
    with c_c3:
        st.metric("المتبقي في صناديق الفروع", f"{cash_in_branches:,.2f} ر.س", help="الفارق بين الكاش المستلم من العملاء والكاش المودع للمشرفين")

    st.markdown("---")
    
    st.markdown("##### 📋 سندات إيداع وتسليم الكاش للمشرفين")
    if not handovers_df.empty:
        sup_agg = handovers_df.groupby("Supervisor_Name")["Handover_Amount"].sum().reset_index()
        fig_sup = px.bar(
            sup_agg,
            x="Supervisor_Name",
            y="Handover_Amount",
            color="Supervisor_Name",
            title="المبالغ المسلمة لكل مشرف",
            labels={"Handover_Amount": "المبلغ المسلم (ر.س)", "Supervisor_Name": "اسم المشرف"}
        )
        st.plotly_chart(fig_sup, use_container_width=True)

        st.dataframe(
            handovers_df[["رقم السند", "Branch", "Supervisor_Name", "Handover_Amount", "البــيـان", "Employee"]].rename(columns={
                "رقم السند": "السند",
                "Branch": "فرع التسليم",
                "Supervisor_Name": "المشرف المستلم",
                "Handover_Amount": "المبلغ المسلم (ر.س)",
                "البــيـان": "البيان والتفاصيل",
                "Employee": "الموظف المسلم"
            }).style.format({"المبلغ المسلم (ر.س)": "{:,.2f}"}),
            use_container_width=True,
            hide_index=True
        )
    else:
        st.info("لا توجد حركات تسليم كاش للمشرفين في البيانات المحددة.")

# ----------------- التبويب 6: إنتاجية الموظفين والسيارات -----------------
with tab6:
    col_emp_tab, col_car_tab = st.columns(2)
    
    with col_emp_tab:
        st.subheader("👥 تصنيف الموظفين حسب قيمة التحصيل")
        emp_summary = filtered_df[filtered_df["قبض"] > 0].groupby("Employee")["قبض"].sum().reset_index().sort_values(by="قبض", ascending=False)
        fig_emp = px.bar(
            emp_summary.head(10),
            x="قبض",
            y="Employee",
            orientation="h",
            color="قبض",
            color_continuous_scale="Blues",
            labels={"قبض": "التحصيل (ر.س)", "Employee": "الموظف"}
        )
        fig_emp.update_layout(yaxis=dict(autorange="reversed"))
        st.plotly_chart(fig_emp, use_container_width=True)

    with col_car_tab:
        st.subheader("🚗 أعلى السيارات تحقيقاً للدخل")
        plate_summary = filtered_df[(filtered_df["Plate"] != "-") & (filtered_df["قبض"] > 0)].groupby("Plate")["قبض"].sum().reset_index().sort_values(by="قبض", ascending=False)
        fig_car = px.bar(
            plate_summary.head(10),
            x="قبض",
            y="Plate",
            orientation="h",
            color="قبض",
            color_continuous_scale="Greens",
            labels={"قبض": "الإيراد (ر.س)", "Plate": "رقم اللوحة"}
        )
        fig_car.update_layout(yaxis=dict(autorange="reversed"))
        st.plotly_chart(fig_car, use_container_width=True)

    # كشف صدمات وإصلاحات السيارات
    repairs_df = filtered_df[filtered_df["Action_Type"].str.contains("إصلاح|اصلاح|صدم|شمعة|رفرف|صدام", case=False, na=False)]
    if not repairs_df.empty:
        st.markdown(f"#### 🛠️ كشف تكاليف الصدمات والإصلاحات المقيدة اليوم ({len(repairs_df)} حالة)")
        st.dataframe(
            repairs_df[["رقم السند", "Branch", "Plate", "اسم العميل", "البــيـان", "قبض", "Employee"]].rename(columns={
                "رقم السند": "السند",
                "Branch": "الفرع",
                "Plate": "اللوحة",
                "اسم العميل": "العميل",
                "البــيـان": "وصف التلف / الصدمة",
                "قبض": "المبلغ المحصل (ر.س)",
                "Employee": "الموظف"
            }),
            use_container_width=True,
            hide_index=True
        )

# ----------------- التبويب 7: أسطول الشركة ومعدلات التشغيل اليومي -----------------
with tab7:
    st.subheader("🚗 إدارة وتحليل أسطول سيارات الشركة والإيجار اليومي")

    # أيقونة رفع ملف إكسل للأسطول صغيرة وفخمة داخل تبويب الأسطول (مثل أيقونات PDF و Excel المجاورة)
    sample_fleet_path = os.path.join(os.path.dirname(__file__) or ".", "sample_company_fleet.xlsx")
    st.markdown("""
    <div style="display:flex; align-items:center; gap:10px; margin: 4px 0 10px 0;">
      <div style="display:flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:50%; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color:#ffffff; box-shadow: 0 3px 10px rgba(245,158,11,0.4); font-size:1.15rem;"><i class="fa-solid fa-file-excel"></i></div>
      <div style="font-weight:800; color:#0f172a; font-size:0.9rem;">اختر ملف إكسل للأسطول</div>
    </div>
    """, unsafe_allow_html=True)
    uploaded_fleet_tab = st.file_uploader(
        "ارفع ملف أسطول الشركة مع الإيجار اليومي (Excel / CSV):",
        type=["xlsx", "xls", "csv"],
        key="fleet_tab_uploader",
        help="ارفع ملف يحتوي على رقم اللوحة، الموديل، والإيجار اليومي للربط مع تقارير التشغيل اليومية."
    )

    # تحميل أسطول الشركة إن وجد (من تبويب الأسطول)
    fleet_df = None
    if uploaded_fleet_tab is not None:
        st.session_state["use_sample_fleet"] = False
        try:
            raw_fleet_rows = 0
            try:
                _raw = load_any_sheet(uploaded_fleet_tab)
                if _raw is not None:
                    raw_fleet_rows = len(_raw)
            except Exception:
                pass
            fleet_df = load_company_fleet(uploaded_fleet_tab)
            purged_n = max(0, raw_fleet_rows - len(fleet_df))
            if purged_n > 0:
                st.success(f"تم تحميل أسطول الشركة ({len(fleet_df)} سيارة تشغيلية) • تم حذف {purged_n} سيارة مباعة / هلاك كلي نهائياً من الأسطول")
            else:
                st.success(f"تم تحميل أسطول الشركة ({len(fleet_df)} سيارة تشغيلية)")
        except Exception as err:
            st.error(f"خطأ في قراءة ملف الأسطول: {err}")
    elif st.session_state.get("use_sample_fleet", False) and os.path.exists(sample_fleet_path):
        fleet_df = load_company_fleet(sample_fleet_path)
        st.info(f"تم تفعيل الأسطول التجريبي ({len(fleet_df)} سيارة)")

    if fleet_df is None or fleet_df.empty:
        st.info("💡 لم يتم رفع أسطول سيارات الشركة بعد. استخدم أيقونة إكسل أعلاه لرفع الملف أو جرب النموذج التجريبي.")
        col_f_demo, _ = st.columns([1, 3])
        with col_f_demo:
            if st.button("📥 تفعيل الأسطول التجريبي (50 سيارة) الآن", type="primary"):
                st.session_state["use_sample_fleet"] = True
                st.rerun()
    else:
        fleet_kpis, fleet_report_df = analyze_fleet_performance(fleet_df, filtered_df)

        # ===== تقرير جاهزية السيارات (مودرن) =====
        _total = fleet_kpis.get('total_fleet', 0)
        _ready = fleet_kpis.get('available_count', 0)
        _ready_pct = (_ready / _total * 100) if _total > 0 else 0
        _fahs = fleet_kpis.get('readiness_fahs', 0); _fahs_pct = (_fahs / _total * 100) if _total > 0 else 0
        _rukha = fleet_kpis.get('readiness_rukha', 0); _rukha_pct = (_rukha / _total * 100) if _total > 0 else 0
        _taamin = fleet_kpis.get('readiness_taamin', 0); _taamin_pct = (_taamin / _total * 100) if _total > 0 else 0
        _tash = fleet_kpis.get('readiness_tashghil', 0); _tash_pct = (_tash / _total * 100) if _total > 0 else 0
        st.markdown(f"""
        <div style="background:linear-gradient(180deg,#f8fafc,#fff);border:1px solid #e2e8f0;border-radius:18px;padding:16px 18px;margin-bottom:14px;">
          <div style="display:flex;align-items:center;gap:12px;padding-bottom:12px;margin-bottom:14px;border-bottom:1px dashed #e2e8f0;">
            <div style="width:52px;height:52px;border-radius:16px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.35rem;background:linear-gradient(135deg,#0284c7,#06b6d4);box-shadow:0 8px 20px rgba(0,0,0,.18);">🚗</div>
            <div><div style="font-weight:900;color:#0f172a;font-size:1.1rem;">تقرير جاهزية السيارات</div><div style="font-size:.8rem;color:#64748b;">إجمالي الأسطول • جاهزة للتأجير • التجديدات</div></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;">
            <div style="background:#fff;border:1px solid #eef2f7;border-top:4px solid #0284c7;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(15,23,42,.04);"><div style="font-size:.75rem;font-weight:800;color:#64748b;">إجمالي الأسطول</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_total:,}</div><div style="font-size:.75rem;font-weight:700;color:#0284c7;">عرض التفاصيل ←</div></div>
            <div style="background:#fff;border:1px solid #eef2f7;border-top:4px solid #10b981;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(15,23,42,.04);"><div style="font-size:.75rem;font-weight:800;color:#64748b;">سيارات جاهزة للتأجير</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_ready:,}</div><div style="height:6px;background:#f1f5f9;border-radius:6px;margin-top:8px;"><div style="height:100%;width:{_ready_pct:.1f}%;border-radius:6px;background:linear-gradient(90deg,#10b981,#059669);"></div></div><div style="font-size:.75rem;font-weight:700;color:#059669;">{_ready_pct:.1f}%</div></div>
            <div style="background:#fff;border:1px solid #eef2f7;border-top:4px solid #8b5cf6;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(15,23,42,.04);"><div style="font-size:.75rem;font-weight:800;color:#64748b;">تجديد فحص</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_fahs:,}</div><div style="height:6px;background:#f1f5f9;border-radius:6px;margin-top:8px;"><div style="height:100%;width:{_fahs_pct:.1f}%;border-radius:6px;background:linear-gradient(90deg,#8b5cf6,#6d28d9);"></div></div><div style="font-size:.75rem;font-weight:700;color:#6d28d9;">{_fahs_pct:.1f}%</div></div>
            <div style="background:#fff;border:1px solid #eef2f7;border-top:4px solid #f59e0b;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(15,23,42,.04);"><div style="font-size:.75rem;font-weight:800;color:#64748b;">تجديد رخصة</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_rukha:,}</div><div style="height:6px;background:#f1f5f9;border-radius:6px;margin-top:8px;"><div style="height:100%;width:{_rukha_pct:.1f}%;border-radius:6px;background:linear-gradient(90deg,#f59e0b,#d97706);"></div></div><div style="font-size:.75rem;font-weight:700;color:#d97706;">{_rukha_pct:.1f}%</div></div>
            <div style="background:#fff;border:1px solid #eef2f7;border-top:4px solid #06b6d4;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(15,23,42,.04);"><div style="font-size:.75rem;font-weight:800;color:#64748b;">تجديد تأمين</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_taamin:,}</div><div style="height:6px;background:#f1f5f9;border-radius:6px;margin-top:8px;"><div style="height:100%;width:{_taamin_pct:.1f}%;border-radius:6px;background:linear-gradient(90deg,#06b6d4,#0891b2);"></div></div><div style="font-size:.75rem;font-weight:700;color:#0891b2;">{_taamin_pct:.1f}%</div></div>
            <div style="background:#fff;border:1px solid #eef2f7;border-top:4px solid #ec4899;border-radius:16px;padding:14px;box-shadow:0 4px 14px rgba(15,23,42,.04);"><div style="font-size:.75rem;font-weight:800;color:#64748b;">تجديد بطاقة تشغيل</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_tash:,}</div><div style="height:6px;background:#f1f5f9;border-radius:6px;margin-top:8px;"><div style="height:100%;width:{_tash_pct:.1f}%;border-radius:6px;background:linear-gradient(90deg,#ec4899,#db2777);"></div></div><div style="font-size:.75rem;font-weight:700;color:#db2777;">{_tash_pct:.1f}%</div></div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        # سيارات راكدة
        _i7 = fleet_kpis.get('idle7_count', 0); _iloss = fleet_kpis.get('idle7_loss', 0)
        st.markdown(f"""
        <div style="background:linear-gradient(180deg,#fef2f2,#fff);border:1px solid #fecaca;border-radius:18px;padding:16px 18px;margin-bottom:14px;">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
            <div style="width:48px;height:48px;border-radius:14px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.2rem;background:linear-gradient(135deg,#ef4444,#f97316);">🚙</div>
            <div><div style="font-weight:900;color:#0f172a;">سيارات راكدة (+7 يوم) — ضمن تقرير جاهزية السيارات</div><div style="font-size:.78rem;color:#64748b;">غير مؤجرة ولم تتحرك منذ 7 أيام أو أكثر</div></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;">
            <div style="background:#fff;border:1px solid #fee2e2;border-top:4px solid #ef4444;border-radius:16px;padding:14px;"><div style="font-size:.75rem;font-weight:800;color:#64748b;">سيارات راكدة (+7 يوم)</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_i7:,}</div><div style="font-size:.75rem;font-weight:700;color:#ef4444;">عرض التفاصيل ←</div></div>
            <div style="background:#fff;border:1px solid #ffedd5;border-top:4px solid #f97316;border-radius:16px;padding:14px;"><div style="font-size:.75rem;font-weight:800;color:#64748b;">الخسارة من الركود</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{_iloss:,.0f}</div><div style="font-size:.75rem;font-weight:700;color:#ea580c;">ر.س فاقد يومي</div></div>
            <div style="background:#fff;border:1px solid #e2e8f0;border-top:4px solid #64748b;border-radius:16px;padding:14px;"><div style="font-size:.75rem;font-weight:800;color:#64748b;">أكثر فرع ركوداً</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{fleet_kpis.get('most_idle_branch','-')}</div><div style="font-size:.75rem;font-weight:700;color:#475569;">{fleet_kpis.get('most_idle_count',0)} سيارة</div></div>
            <div style="background:#fff;border:1px solid #d1fae5;border-top:4px solid #10b981;border-radius:16px;padding:14px;"><div style="font-size:.75rem;font-weight:800;color:#64748b;">أقل فرع ركوداً</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;">{fleet_kpis.get('least_idle_branch','-')}</div><div style="font-size:.75rem;font-weight:700;color:#059669;">{fleet_kpis.get('least_idle_count',0)} سيارة</div></div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        # ===== تقرير حركة التشغيل (يعتمد على الإكسل اليومي — شامل فرع 0 والإدارة الرئيسية) =====
        st.markdown("""
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
          <div style="display:flex; align-items:center; justify-content:center; width:48px; height:48px; border-radius:14px; background: linear-gradient(135deg, #7c3aed 0%, #ec4899 100%); color:#ffffff; box-shadow: 0 8px 20px rgba(124,58,237,.3); font-size:1.2rem;">📊</div>
          <div>
            <div style="font-weight:900; color:#0f172a; font-size:1.05rem;">تقرير حركة التشغيل</div>
            <div style="font-size:0.8rem; color:#64748b;">يعتمد على الإكسل اليومي المرفوع — مؤجرة مقابل متاحة للإيجار — شامل فرع 0 والإدارة الرئيسية</div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        if not fleet_kpis.get('daily_status_available', False):
            st.warning("⚠️ الإكسل اليومي لا يحتوي عمود حالة صريح (متاحة/مؤجرة) — أرقام الحركة من حالة الأسطول فقط. ارفع شيت يتضمن «حالة السيارة» لكل لوحة.")
        else:
            st.success(f"✅ مطابق للإكسل اليومي: متاحة {fleet_kpis.get('daily_available_count', 0)} • مؤجرة {fleet_kpis.get('daily_rented_count', 0)} (شامل فرع 0 والإدارة الرئيسية)")

        fa, fb, fc, fd = st.columns(4)
        with fa:
            st.metric(
                label="🅿️ متاحة للإيجار فوراً",
                value=f"{fleet_kpis.get('available_count', 0)}",
                delta="عرض السيارات ←"
            )
        with fb:
            st.metric(
                label="📊 نسبة التشغيل الإجمالية (مؤجرة / متاحة)",
                value=f"{fleet_kpis['utilization_rate']:.0f}%",
                delta=f"{fleet_kpis['rented_count']} من {fleet_kpis.get('operational_total', fleet_kpis['rented_count'] + fleet_kpis.get('available_count', 0))} سيارة (مؤجرة + متاحة)"
            )
        with fc:
            st.metric(
                label="🏆 أكثر فرع تشغيلاً",
                value=f"{fleet_kpis.get('best_branch', '-')}",
                delta=f"{fleet_kpis.get('best_util', 0):.0f}% تشغيل"
            )
        with fd:
            st.metric(
                label="📉 أقل فرع تشغيلاً",
                value=f"{fleet_kpis.get('worst_branch', '-')}",
                delta=f"{fleet_kpis.get('worst_util', 0):.0f}% تشغيل",
                delta_color="inverse"
            )

        st.markdown("---")
        f2, f3, f4 = st.columns(3)
        with f2:
            st.metric(
                label="السيارات المؤجرة (حالة الشيت)",
                value=f"{fleet_kpis['rented_count']} سيارة",
                delta=f"{fleet_kpis['utilization_rate']:.1f}% من (مؤجرة + متاحة)"
            )
        with f3:
            st.metric(
                label="السيارات المتاحة للإيجار (حالة الشيت)",
                value=f"{fleet_kpis['idle_count']} سيارة",
                delta=f"{fleet_kpis['lost_daily_revenue']:,.2f} ر.س فاقد يومي",
                delta_color="inverse"
            )
        with f4:
            st.metric(
                label="تحقيق الإيجار اليومي المستهدف",
                value=f"{fleet_kpis['target_achievement_pct']:.1f}%",
                delta=f"الفعلي: {fleet_kpis['actual_daily_revenue']:,.2f} ر.س"
            )

        st.markdown("---")

        col_fc1, col_fc2 = st.columns(2)
        with col_fc1:
            st.markdown("##### 📊 مؤجرة vs متاحة للإيجار (حسب حالة الشيت)")
            fig_util = px.pie(
                values=[fleet_kpis['rented_count'], fleet_kpis['idle_count']],
                names=["مؤجرة", "متاحة للإيجار"],
                color_discrete_sequence=["#10b981", "#ef4444"],
                hole=0.45
            )
            st.plotly_chart(fig_util, use_container_width=True)

        with col_fc2:
            st.markdown("##### 🏢 توزيع سيارات الأسطول ومعدل التشغيل حسب الفروع")
            # التوزيع يُبنى على مؤجرة vs متاحة فقط
            operational_df = fleet_report_df[fleet_report_df["Status"].isin(["مؤجرة", "متاحة للإيجار (شاغرة)"])].copy()
            branch_fleet_agg = operational_df.groupby(["Branch", "Status"]).size().reset_index(name="Count")
            fig_br_fleet = px.bar(
                branch_fleet_agg,
                x="Branch",
                y="Count",
                color="Status",
                color_discrete_map={"مؤجرة": "#10b981", "متاحة للإيجار (شاغرة)": "#ef4444"},
                barmode="group",
                labels={"Count": "عدد السيارات", "Branch": "الفرع", "Status": "الحالة"}
            )
            st.plotly_chart(fig_br_fleet, use_container_width=True)

        st.markdown("---")
        st.markdown("##### 📋 كشف أداء أسطول الشركة ومطابقة الإيجار اليومي")

        # فلاتر داخل التبويب
        f_sub1, f_sub2, f_sub3 = st.columns([2, 2, 2])
        with f_sub1:
            status_filter = st.selectbox("حالة التشغيل:", ["الكل", "مؤجرة", "متاحة للإيجار (شاغرة)"])
        with f_sub2:
            all_fleet_branches = ["الكل"] + sorted(fleet_report_df["Branch"].unique().tolist())
            branch_sub_filter = st.selectbox("فرع السيارة:", all_fleet_branches)
        with f_sub3:
            search_query = st.text_input("بحث برقم اللوحة أو الموديل:", "")

        view_df = fleet_report_df.copy()
        if status_filter != "الكل":
            view_df = view_df[view_df["Status"] == status_filter]
        if branch_sub_filter != "الكل":
            view_df = view_df[view_df["Branch"] == branch_sub_filter]
        if search_query:
            view_df = view_df[
                view_df["Plate"].str.contains(search_query, case=False, na=False) |
                view_df["Model"].str.contains(search_query, case=False, na=False)
            ]

        st.dataframe(
            view_df[[
                "Plate", "Model", "Year", "Category", "Branch",
                "Daily_Rate", "Status", "أيام_الركود",
                "Collected_Today", "Achievement_Pct", "Variance"
            ]].rename(columns={
                "Plate": "رقم اللوحة",
                "Model": "الموديل",
                "Year": "سنة الصنع",
                "Category": "الفئة",
                "Branch": "الفرع",
                "Daily_Rate": "الإيجار اليومي المستهدف (ر.س)",
                "Status": "الحالة اليوم",
                "أيام_الركود": "أيام الركود المتتالية",
                "Collected_Today": "التحصيل الفعلي اليوم (ر.س)",
                "Achievement_Pct": "نسبة الإنجاز %",
                "Variance": "الفارق (ر.س)"
            }).style.format({
                "الإيجار اليومي المستهدف (ر.س)": "{:,.2f}",
                "التحصيل الفعلي اليوم (ر.س)": "{:,.2f}",
                "نسبة الإنجاز %": "{:,.1f}%",
                "الفارق (ر.س)": "{:,.2f}",
                "أيام الركود المتتالية": "{:d}"
            }),
            use_container_width=True,
            hide_index=True
        )

# ----------------- التبويب 8: مستكشف السجلات والتصدير -----------------
with tab8:
    st.subheader("📑 جدول الحركات المالية وتصدير التقارير التنفيذية")
    
    col_exp_btn, _ = st.columns([1, 4])
    with col_exp_btn:
        output = io.BytesIO()
        with pd.ExcelWriter(output, engine="xlsxwriter") as writer:
            filtered_df.to_excel(writer, index=False, sheet_name="Daily_Operations")
            branch_agg.to_excel(writer, index=False, sheet_name="Branch_Performance")
        excel_data = output.getvalue()
        
        st.download_button(
            label="📥 تصدير التقرير التحليلي الكامل إلى Excel",
            data=excel_data,
            file_name="تقرير_العمليات_المالية_اليومي.xlsx",
            mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            type="primary"
        )
        
    display_cols = [
        "رقم السند", "Date", "Branch", "Action_Type", "Payment_Category",
        "قبض", "صرف", "Plate", "اسم العميل", "البــيـان", "Employee"
    ]
    avail_cols = [c for c in display_cols if c in filtered_df.columns]
    
    table_view = filtered_df[avail_cols].copy()
    if "Date" in table_view.columns:
        table_view["Date"] = table_view["Date"].dt.strftime("%Y-%m-%d %H:%M")
        
    st.dataframe(
        table_view.rename(columns={
            "رقم السند": "رقم السند",
            "Date": "التاريخ والوقت",
            "Branch": "الفرع",
            "Action_Type": "نوع الحركة",
            "Payment_Category": "وسيلة التحصيل",
            "قبض": "مقبوضات",
            "صرف": "مدفوعات",
            "Plate": "اللوحة",
            "اسم العميل": "العميل",
            "البــيـان": "البيان والتفاصيل",
            "Employee": "الموظف"
        }).style.format({
            "مقبوضات": "{:,.2f}",
            "مدفوعات": "{:,.2f}"
        }),
        use_container_width=True,
        hide_index=True
    )
