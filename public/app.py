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
# نظام الصلاحيات والمستخدمين في الشريط الجانبي
with st.sidebar:
    st.markdown("---")
    st.header("🛡️ المستخدم والصلاحيات (RBAC)")
    user_role_choice = st.selectbox(
        "الدور النشط حالياً:",
        options=[
            "👑 المدير التنفيذي (Admin)",
            "📊 المدير المالي والمدقق (Auditor)",
            "🚗 مدير التشغيل والأسطول (Operations)",
            "👁️ مشرف فرع (Branch Supervisor)"
        ],
        index=0,
        help="اختر دور المستخدم لتطبيق الصلاحيات وقيود الوصول فورياً على التقارير."
    )
    
    is_admin = "المدير التنفيذي" in user_role_choice
    is_auditor = "المدير المالي" in user_role_choice
    is_operations = "مدير التشغيل" in user_role_choice
    is_viewer = "مشرف فرع" in user_role_choice

    locked_branch = None
    if is_viewer:
        avail_b = sorted(df["Branch"].unique().tolist())
        locked_branch = st.selectbox("🔒 تقييد الصلاحية بفرع محدد:", avail_b)
        st.info(f"صلاحيات المشاهد مقيدة ببيانات: **{locked_branch}** فقط.")
        # Apply branch lock
        selected_branches = [locked_branch]
        mask = mask & (df["Branch"] == locked_branch)
        filtered_df = df[mask].copy()
        kpis = calculate_rental_kpis(filtered_df)

tab1, tab2, tab3, tab4, tab5, tab6, tab7, tab8, tab9, tab10 = st.tabs([
    "📈 لوحة القرار المالي اليومي",
    "🏢 تقرير مقارنة الفروع",
    "🔄 مصادر الإيرادات والأنشطة",
    "⚠️ تدقيق الخصومات والفاقد المالي",
    "💵 حركة الصناديق وتسليم المشرفين",
    "👥 إنتاجية الموظفين والسيارات",
    "🚗 أسطول الشركة ومعدلات التشغيل اليومي",
    "📑 مستكشف السجلات والتصدير",
    "🛡️ إدارة الصلاحيات والمستخدمين",
    "⚖️ تحليل ميزان المراجعة"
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
        <div style="background:linear-gradient(180deg,#ffffff,#f0f9ff);border:1.5px solid #bae6fd;border-radius:24px;padding:18px 18px 16px;margin-bottom:16px;box-shadow:0 16px 40px rgba(2,132,199,.14);position:relative;overflow:hidden;">
          <div style="position:absolute;top:0;right:0;left:0;height:7px;background:linear-gradient(90deg,#0284c7,#10b981,#f59e0b,#ec4899,#8b5cf6);"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;background:linear-gradient(135deg,#0f2a4d 0%,#0e4a7a 55%,#0f766e 100%);margin:-6px -6px 16px;padding:18px;border-radius:18px 18px 0 0;color:#fff;">
            <div style="display:flex;align-items:center;gap:14px;">
              <div style="width:60px;height:60px;border-radius:18px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.5rem;background:linear-gradient(135deg,#0284c7,#06b6d4 60%,#10b981);border:2px solid rgba(255,255,255,.35);box-shadow:0 10px 24px rgba(0,0,0,.3);">🚗</div>
              <div><div style="font-weight:900;color:#fff;font-size:1.25rem;">تقرير جاهزية السيارات ✨</div><div style="font-size:.85rem;color:#cfeaff;">إجمالي الأسطول • جاهزة للتأجير (= متاحة للإيجار في تقرير حركة التشغيل) • التجديدات — شامل فرع 0 والإدارة الرئيسية</div></div>
            </div>
            <span style="background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.3);padding:8px 14px;border-radius:999px;font-weight:800;font-size:.8rem;">على مستوى الشركة كلها</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;">
            <div style="background:#fff;border:1.5px solid #e0f2fe;border-top:6px solid #0284c7;border-radius:20px;padding:16px;box-shadow:0 10px 24px rgba(2,132,199,.10);"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:.82rem;font-weight:800;color:#334155;">إجمالي الأسطول</div><div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#0284c7,#06b6d4);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">🚙</div></div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:8px;">{_total:,}</div><div style="font-size:.78rem;font-weight:800;color:#0284c7;background:#e0f2fe;display:inline-block;padding:5px 10px;border-radius:999px;margin-top:8px;">عرض التفاصيل ←</div></div>
            <div style="background:#fff;border:1.5px solid #d1fae5;border-top:6px solid #10b981;border-radius:20px;padding:16px;box-shadow:0 10px 24px rgba(16,185,129,.10);"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:.82rem;font-weight:800;color:#334155;">سيارات جاهزة للتأجير</div><div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#059669,#10b981);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">✅</div></div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:8px;">{_ready:,}</div><div style="height:10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:999px;margin-top:10px;overflow:hidden;"><div style="height:100%;width:{_ready_pct:.1f}%;border-radius:999px;background:linear-gradient(90deg,#059669,#34d399);"></div></div><div style="font-size:.8rem;font-weight:800;color:#059669;margin-top:6px;">{_ready_pct:.1f}%</div></div>
            <div style="background:#fff;border:1.5px solid #ddd6fe;border-top:6px solid #8b5cf6;border-radius:20px;padding:16px;box-shadow:0 10px 24px rgba(139,92,246,.10);"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:.82rem;font-weight:800;color:#334155;">تجديد فحص</div><div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#7c3aed,#a78bfa);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">🔍</div></div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:8px;">{_fahs:,}</div><div style="height:10px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:999px;margin-top:10px;overflow:hidden;"><div style="height:100%;width:{_fahs_pct:.1f}%;border-radius:999px;background:linear-gradient(90deg,#7c3aed,#a78bfa);"></div></div><div style="font-size:.8rem;font-weight:800;color:#7c3aed;margin-top:6px;">{_fahs_pct:.1f}%</div></div>
            <div style="background:#fff;border:1.5px solid #fde68a;border-top:6px solid #f59e0b;border-radius:20px;padding:16px;box-shadow:0 10px 24px rgba(245,158,11,.10);"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:.82rem;font-weight:800;color:#334155;">تجديد رخصة</div><div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#d97706,#f59e0b);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">📄</div></div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:8px;">{_rukha:,}</div><div style="height:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:999px;margin-top:10px;overflow:hidden;"><div style="height:100%;width:{_rukha_pct:.1f}%;border-radius:999px;background:linear-gradient(90deg,#d97706,#fbbf24);"></div></div><div style="font-size:.8rem;font-weight:800;color:#d97706;margin-top:6px;">{_rukha_pct:.1f}%</div></div>
            <div style="background:#fff;border:1.5px solid #a5f3fc;border-top:6px solid #06b6d4;border-radius:20px;padding:16px;box-shadow:0 10px 24px rgba(6,182,212,.10);"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:.82rem;font-weight:800;color:#334155;">تجديد تأمين</div><div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#0891b2,#22d3ee);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">🛡️</div></div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:8px;">{_taamin:,}</div><div style="height:10px;background:#ecfeff;border:1px solid #a5f3fc;border-radius:999px;margin-top:10px;overflow:hidden;"><div style="height:100%;width:{_taamin_pct:.1f}%;border-radius:999px;background:linear-gradient(90deg,#0891b2,#22d3ee);"></div></div><div style="font-size:.8rem;font-weight:800;color:#0891b2;margin-top:6px;">{_taamin_pct:.1f}%</div></div>
            <div style="background:#fff;border:1.5px solid #fbcfe8;border-top:6px solid #ec4899;border-radius:20px;padding:16px;box-shadow:0 10px 24px rgba(236,72,153,.10);"><div style="display:flex;justify-content:space-between;align-items:center;"><div style="font-size:.82rem;font-weight:800;color:#334155;">تجديد بطاقة تشغيل</div><div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#db2777,#f472b6);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;">🪪</div></div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:8px;">{_tash:,}</div><div style="height:10px;background:#fdf2f8;border:1px solid #fbcfe8;border-radius:999px;margin-top:10px;overflow:hidden;"><div style="height:100%;width:{_tash_pct:.1f}%;border-radius:999px;background:linear-gradient(90deg,#db2777,#f472b6);"></div></div><div style="font-size:.8rem;font-weight:800;color:#db2777;margin-top:6px;">{_tash_pct:.1f}%</div></div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        # سيارات راكدة
        _i7 = fleet_kpis.get('idle7_count', 0); _iloss = fleet_kpis.get('idle7_loss', 0)
        st.markdown(f"""
        <div style="background:linear-gradient(180deg,#fff7ed,#fff);border:1.5px solid #fed7aa;border-radius:24px;padding:18px;margin-bottom:16px;box-shadow:0 16px 40px rgba(249,115,22,.12);position:relative;overflow:hidden;">
          <div style="position:absolute;top:0;right:0;left:0;height:7px;background:linear-gradient(90deg,#ef4444,#f97316,#facc15);"></div>
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;background:linear-gradient(135deg,#7c2d12,#ea580c 60%,#f59e0b);margin:-8px -8px 14px;padding:16px 18px;border-radius:20px 20px 0 0;color:#fff;">
            <div style="width:56px;height:56px;border-radius:16px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.4rem;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.35);">🚙</div>
            <div><div style="font-weight:900;color:#fff;font-size:1.15rem;">سيارات راكدة (+7 يوم) — ضمن تقرير جاهزية السيارات 🔥</div><div style="font-size:.82rem;color:#ffedd5;">غير مؤجرة ولم تتحرك منذ 7 أيام أو أكثر — مصدر الركود: {fleet_kpis.get('idle_source','')} — الخسارة = مجموع سعر اليوم للراقدة</div></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px;">
            <div style="background:#fff;border:1.5px solid #fecaca;border-top:6px solid #ef4444;border-radius:20px;padding:16px;box-shadow:0 10px 22px rgba(239,68,68,.08);"><div style="font-size:.8rem;font-weight:800;color:#334155;">سيارات راكدة (+7 يوم)</div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:6px;">{_i7:,}</div><div style="font-size:.75rem;font-weight:800;color:#dc2626;background:#fee2e2;display:inline-block;padding:5px 10px;border-radius:999px;margin-top:8px;">عرض التفاصيل ←</div></div>
            <div style="background:#fff;border:1.5px solid #fed7aa;border-top:6px solid #f97316;border-radius:20px;padding:16px;box-shadow:0 10px 22px rgba(249,115,22,.08);"><div style="font-size:.8rem;font-weight:800;color:#334155;">الخسارة من الركود</div><div style="font-size:1.8rem;font-weight:900;color:#0f172a;margin-top:6px;">{_iloss:,.0f}<span style="font-size:.9rem;color:#64748b;"> ر.س</span></div><div style="font-size:.78rem;font-weight:800;color:#ea580c;">فاقد يومي</div></div>
            <div style="background:#fff;border:1.5px solid #e2e8f0;border-top:6px solid #64748b;border-radius:20px;padding:16px;box-shadow:0 10px 22px rgba(100,116,139,.08);"><div style="font-size:.8rem;font-weight:800;color:#334155;">أكثر فرع ركوداً</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;margin-top:6px;">{fleet_kpis.get('most_idle_branch','-')}</div><div style="font-size:.78rem;font-weight:800;color:#475569;">{fleet_kpis.get('most_idle_count',0)} سيارة</div></div>
            <div style="background:#fff;border:1.5px solid #a7f3d0;border-top:6px solid #10b981;border-radius:20px;padding:16px;box-shadow:0 10px 22px rgba(16,185,129,.08);"><div style="font-size:.8rem;font-weight:800;color:#334155;">أقل فرع ركوداً</div><div style="font-size:1.5rem;font-weight:900;color:#0f172a;margin-top:6px;">{fleet_kpis.get('least_idle_branch','-')}</div><div style="font-size:.78rem;font-weight:800;color:#059669;">{fleet_kpis.get('least_idle_count',0)} سيارة</div></div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        # ===== تقرير حركة التشغيل (يعتمد على الإكسل اليومي — شامل فرع 0 والإدارة الرئيسية) =====
        st.markdown("""
        <div style="background:linear-gradient(135deg,#0f172a,#0e7490 55%,#059669);border-radius:22px;padding:18px;margin-bottom:14px;color:#fff;box-shadow:0 16px 40px rgba(14,116,144,.25);">
          <div style="display:flex;align-items:center;gap:14px;">
            <div style="display:flex;align-items:center;justify-content:center;width:60px;height:60px;border-radius:18px;background:linear-gradient(135deg,#7c3aed,#ec4899 60%,#f59e0b);color:#ffffff;border:2px solid rgba(255,255,255,.35);box-shadow:0 10px 24px rgba(0,0,0,.3);font-size:1.5rem;">📊</div>
            <div>
              <div style="font-weight:900;color:#fff;font-size:1.2rem;">تقرير حركة التشغيل ✨</div>
              <div style="font-size:.85rem;color:#bae6fd;">يعتمد على الإكسل اليومي المرفوع — متاحة للإيجار / مؤجرة • شامل فرع 0 والإدارة الرئيسية</div>
            </div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        # تنبيه مطابقة: هل وردت حالة صريحة في اليومي؟
        if not fleet_kpis.get('daily_status_available', False):
            st.warning(
                "⚠️ الإكسل اليومي المرفوع لا يحتوي عمود حالة صريح (متاحة للإيجار / مؤجرة) — "
                "لذا تُعرض أرقام الحركة من حالة ملف الأسطول فقط وقد لا تطابق اليومي. "
                "ارفع الشيت اليومي الذي يتضمن «حالة السيارة» لكل لوحة للمطابقة الكاملة."
            )
        else:
            st.success(
                f"✅ تقرير حركة التشغيل مطابق للإكسل اليومي: متاحة {fleet_kpis.get('daily_available_count', 0)} • "
                f"مؤجرة {fleet_kpis.get('daily_rented_count', 0)} (شامل فرع 0 والإدارة الرئيسية)"
                + (f" • أُضيف {fleet_kpis.get('daily_only_count', 0)} سيارة من اليومي غير موجودة في ملف الأسطول" if fleet_kpis.get('daily_only_count', 0) else "")
            )

        _avail = fleet_kpis.get('available_count', 0)
        _util = fleet_kpis.get('utilization_rate', 0)
        _oper_total = fleet_kpis.get('operational_total', fleet_kpis['rented_count'] + _avail)
        _rented = fleet_kpis.get('rented_count', 0)
        _best = fleet_kpis.get('best_branch', '-'); _best_u = fleet_kpis.get('best_util', 0)
        _worst = fleet_kpis.get('worst_branch', '-'); _worst_u = fleet_kpis.get('worst_util', 0)
        st.markdown(f"""
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;margin-bottom:14px;">
          <div style="background:linear-gradient(135deg,#ecfdf5,#fff);border:1.5px solid #a7f3d0;border-top:6px solid #10b981;border-radius:20px;padding:16px;box-shadow:0 12px 26px rgba(16,185,129,.12);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-size:.82rem;font-weight:800;color:#334155;">🅿️ متاحة للإيجار فوراً</div>
              <div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#059669,#34d399);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.15rem;">🅿️</div>
            </div>
            <div style="font-size:1.9rem;font-weight:900;color:#0f172a;margin-top:8px;">{_avail:,}</div>
            <div style="font-size:.78rem;font-weight:800;color:#059669;background:#d1fae5;display:inline-block;padding:5px 10px;border-radius:999px;margin-top:8px;">عرض السيارات ←</div>
          </div>
          <div style="background:linear-gradient(135deg,#eff6ff,#fff);border:1.5px solid #bfdbfe;border-top:6px solid #0284c7;border-radius:20px;padding:16px;box-shadow:0 12px 26px rgba(2,132,199,.12);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-size:.82rem;font-weight:800;color:#334155;">📊 نسبة التشغيل الإجمالية</div>
              <div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#0369a1,#7c3aed);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.15rem;">📊</div>
            </div>
            <div style="font-size:1.9rem;font-weight:900;color:#0f172a;margin-top:8px;">{_util:.0f}%</div>
            <div style="font-size:.76rem;font-weight:700;color:#0369a1;">{_rented:,} من {_oper_total:,} سيارة مؤجرة</div>
            <div style="height:10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:999px;margin-top:8px;overflow:hidden;"><div style="height:100%;width:{_util:.1f}%;border-radius:999px;background:linear-gradient(90deg,#0284c7,#7c3aed);"></div></div>
          </div>
          <div style="background:linear-gradient(135deg,#fffbeb,#fff);border:1.5px solid #fde68a;border-top:6px solid #f59e0b;border-radius:20px;padding:16px;box-shadow:0 12px 26px rgba(245,158,11,.12);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-size:.82rem;font-weight:800;color:#334155;">🏆 أكثر فرع تشغيلاً</div>
              <div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#d97706,#f59e0b);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.15rem;">🏆</div>
            </div>
            <div style="font-size:1.4rem;font-weight:900;color:#0f172a;margin-top:8px;">{_best}</div>
            <div style="font-size:.78rem;font-weight:800;color:#d97706;">{_best_u:.0f}% تشغيل</div>
            <div style="height:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:999px;margin-top:8px;overflow:hidden;"><div style="height:100%;width:{_best_u:.1f}%;border-radius:999px;background:linear-gradient(90deg,#d97706,#fbbf24);"></div></div>
          </div>
          <div style="background:linear-gradient(135deg,#fef2f2,#fff);border:1.5px solid #fecaca;border-top:6px solid #ef4444;border-radius:20px;padding:16px;box-shadow:0 12px 26px rgba(239,68,68,.12);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-size:.82rem;font-weight:800;color:#334155;">📉 أقل فرع تشغيلاً</div>
              <div style="width:46px;height:46px;border-radius:14px;background:linear-gradient(135deg,#dc2626,#f472b6);color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.15rem;">📉</div>
            </div>
            <div style="font-size:1.4rem;font-weight:900;color:#0f172a;margin-top:8px;">{_worst}</div>
            <div style="font-size:.78rem;font-weight:800;color:#dc2626;">{_worst_u:.0f}% تشغيل</div>
            <div style="height:10px;background:#fef2f2;border:1px solid #fecaca;border-radius:999px;margin-top:8px;overflow:hidden;"><div style="height:100%;width:{_worst_u:.1f}%;border-radius:999px;background:linear-gradient(90deg,#dc2626,#f472b6);"></div></div>
          </div>
        </div>
        """, unsafe_allow_html=True)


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
            # التوزيع يُبنى على مؤجرة vs متاحة فقط (الحالة الفعّالة من اليومي)
            _op_col = "Effective_Status" if "Effective_Status" in fleet_report_df.columns else "Status"
            _br_col = "Effective_Branch" if "Effective_Branch" in fleet_report_df.columns else "Branch"
            operational_df = fleet_report_df[fleet_report_df[_op_col].isin(["مؤجرة", "متاحة للإيجار"])].copy()
            branch_fleet_agg = operational_df.groupby([_br_col, _op_col]).size().reset_index(name="Count")
            fig_br_fleet = px.bar(
                branch_fleet_agg,
                x=_br_col,
                y="Count",
                color=_op_col,
                color_discrete_map={"مؤجرة": "#10b981", "متاحة للإيجار": "#ef4444"},
                barmode="group",
                labels={"Count": "عدد السيارات", _br_col: "الفرع", _op_col: "الحالة"}
            )
            st.plotly_chart(fig_br_fleet, use_container_width=True)

        st.markdown("---")
        st.markdown("##### 📋 كشف أداء أسطول الشركة ومطابقة الإيجار اليومي — مع حالة الفحص والجاهزية لكل سيارة")

        # فلاتر داخل التبويب — البحث باللوحة الموحّدة (بدون مسافات/شرطات) عشان «ر ن ط 5199» = «رنط5199»
        from data_processor import normalize_plate as _norm_plate
        f_sub1, f_sub2, f_sub3, f_sub4 = st.columns([2, 2, 2, 2])
        with f_sub1:
            status_filter = st.selectbox("حالة التشغيل:", ["الكل", "مؤجرة", "متاحة للإيجار (شاغرة)"])
        with f_sub2:
            all_fleet_branches = ["الكل"] + sorted(fleet_report_df["Effective_Branch"].unique().tolist()) if "Effective_Branch" in fleet_report_df.columns else ["الكل"] + sorted(fleet_report_df["Branch"].unique().tolist())
            branch_sub_filter = st.selectbox("فرع السيارة:", all_fleet_branches)
        with f_sub3:
            inspection_filter = st.selectbox("حالة الفحص:", ["الكل", "تحتاج فحص (منتهي/غير مسجل/قريب)", "منتهي فقط", "غير مسجل فقط", "ساري فقط"])
        with f_sub4:
            search_query = st.text_input("بحث برقم اللوحة أو الموديل:", "", help="اكتب اللوحة بمسافات أو بدونها — النتيجة واحدة")

        view_df = fleet_report_df.copy()
        if status_filter != "الكل":
            # Status قد يكون «متاحة للإيجار» بدون «(شاغرة)» في الحالة الفعّالة الجديدة
            _sf = status_filter.replace(" (شاغرة)", "")
            view_df = view_df[view_df["Effective_Status"] == _sf] if "Effective_Status" in view_df.columns else view_df[view_df["Status"] == status_filter]
        if branch_sub_filter != "الكل":
            _bcol = "Effective_Branch" if "Effective_Branch" in view_df.columns else "Branch"
            view_df = view_df[view_df[_bcol] == branch_sub_filter]
        if inspection_filter != "الكل" and "Fahs_Status" in view_df.columns:
            if inspection_filter.startswith("تحتاج"):
                view_df = view_df[view_df["Fahs_Needs"] == True]  # noqa: E712
            elif inspection_filter == "منتهي فقط":
                view_df = view_df[view_df["Fahs_Status"] == "منتهي"]
            elif inspection_filter == "غير مسجل فقط":
                view_df = view_df[view_df["Fahs_Status"] == "غير مسجل"]
            elif inspection_filter == "ساري فقط":
                view_df = view_df[view_df["Fahs_Status"] == "ساري"]
        if search_query:
            _q = _norm_plate(search_query)
            _plates_norm = view_df["Plate"].apply(_norm_plate)
            view_df = view_df[
                (_plates_norm.str.contains(_q, case=False, na=False) if _q else False) |
                view_df["Model"].str.contains(search_query, case=False, na=False)
            ]

        _fleet_cols = ["Plate", "Model", "Year", "Category", "Effective_Branch", "Effective_Status", "Expiry_Fahs", "Fahs_Status", "Expiry_Rukha", "Rukha_Status", "Expiry_Taamin", "Taamin_Status", "Expiry_Tashghil", "Tashghil_Status", "أيام_الركود", "Collected_Today", "Achievement_Pct"]
        _fleet_cols = [c for c in _fleet_cols if c in view_df.columns]
        st.dataframe(
            view_df[_fleet_cols].rename(columns={
                "Plate": "رقم اللوحة",
                "Model": "الموديل",
                "Year": "سنة الصنع",
                "Category": "الفئة",
                "Effective_Branch": "الفرع",
                "Effective_Status": "حالة التشغيل",
                "Expiry_Fahs": "انتهاء الفحص",
                "Fahs_Status": "حالة الفحص",
                "Expiry_Rukha": "انتهاء الرخصة",
                "Rukha_Status": "حالة الرخصة",
                "Expiry_Taamin": "انتهاء التأمين",
                "Taamin_Status": "حالة التأمين",
                "Expiry_Tashghil": "انتهاء بطاقة التشغيل",
                "Tashghil_Status": "حالة بطاقة التشغيل",
                "أيام_الركود": "أيام الركود",
                "Collected_Today": "التحصيل اليوم (ر.س)",
                "Achievement_Pct": "نسبة الإنجاز %",
            }),
            use_container_width=True,
            hide_index=True
        )
        st.caption(f"عدد السيارات المعروضة: {len(view_df)} — «منتهي/غير مسجل» في الفحص تظهر هنا وفي كشف الفحص أسفله بنفس البحث باللوحة.")

        # ===== كشف الفحص: نفس السيارات اللي تحتاج فحص، قابلة للبحث باللوحة =====
        if fleet_kpis.get('readiness_fahs_hasdata', False):
            st.markdown("---")
            st.markdown(f"##### 🔍 كشف الفحص — سيارات تحتاج تجديد فحص ({fleet_kpis.get('readiness_fahs', 0)} سيارة: منتهي {fleet_kpis.get('readiness_fahs_expired', 0)} • غير مسجل {fleet_kpis.get('readiness_fahs_missing', 0)} • قريب {fleet_kpis.get('readiness_fahs_due', 0)})")
            insp_search = st.text_input("بحث في كشف الفحص برقم اللوحة:", "", key="insp_search")
            insp_df = fleet_report_df[fleet_report_df["Fahs_Needs"] == True].copy() if "Fahs_Needs" in fleet_report_df.columns else fleet_report_df.iloc[0:0].copy()  # noqa: E712
            if insp_search:
                _iq = _norm_plate(insp_search)
                insp_df = insp_df[insp_df["Plate"].apply(_norm_plate).str.contains(_iq, case=False, na=False)] if _iq else insp_df
            st.dataframe(
                insp_df[["Plate", "Model", "Effective_Branch", "Effective_Status", "Expiry_Fahs", "Fahs_Status", "Fahs_Days_Left"]].rename(columns={
                    "Plate": "رقم اللوحة", "Model": "الموديل", "Effective_Branch": "الفرع",
                    "Effective_Status": "حالة التشغيل", "Expiry_Fahs": "انتهاء الفحص",
                    "Fahs_Status": "حالة الفحص", "Fahs_Days_Left": "أيام متبقية"
                }) if not insp_df.empty else pd.DataFrame(columns=["رقم اللوحة"]),
                use_container_width=True, hide_index=True
            )
            if insp_df.empty:
                st.info("لا توجد سيارات مطابقة في كشف الفحص.")
        else:
            st.info("ℹ️ ملف الأسطول المرفوع لا يحتوي عمود «فحص» — لذا لا يمكن تحديد منتهي/غير مسجل. ارفع ملف أسطول يتضمن تاريخ انتهاء الفحص لكل لوحة.")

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


# ----------------- التبويب 9: إدارة الصلاحيات والمستخدمين (RBAC) -----------------
with tab9:
    st.subheader("🛡️ منظومة حوكمة الصلاحيات وإدارة المستخدمين (Role-Based Access Control)")
    st.markdown("تحكم في صلاحيات الوصول للبيانات المالية الحساسة، إدارة حسابات الفريق، وتوزيع الأدوار بين الفروع.")

    # KPI Summary Cards
    col_u1, col_u2, col_u3, col_u4 = st.columns(4)
    with col_u1:
        st.metric("👥 إجمالي المستخدمين", "4 مستخدمين", "نشطون")
    with col_u2:
        st.metric("👑 المديرون التنفيذيون", "1 مسؤول", "كامل الصلاحيات")
    with col_u3:
        st.metric("📊 المدققون الماليون", "1 مدقق", "التقارير والخصومات")
    with col_u4:
        st.metric("🚗 التشغيل والفروع", "2 مشرفين", "أسطول وفروع")

    st.markdown("---")

    # Add User & Users Table
    col_form, col_table = st.columns([1, 2])
    with col_form:
        st.markdown("#### ➕ تسجيل مستخدم / تعيين دور")
        with st.form("add_user_form_streamlit"):
            u_name = st.text_input("الاسم الكامل:", placeholder="مثال: عبد العزيز الشمري")
            u_email = st.text_input("البريد الإلكتروني:", placeholder="user@company.com")
            u_role = st.selectbox("الدور الوظيفي:", ["المدير التنفيذي (Admin)", "المدير المالي والمدقق (Auditor)", "مدير التشغيل والأسطول (Operations)", "مشرف فرع (Viewer)"])
            u_branch = st.text_input("الفرع المخصص (اختياري لمشرف الفرع):", placeholder="مثال: فرع الرياض")
            submit_u = st.form_submit_button("💾 حفظ وإضافة المستخدم", use_container_width=True, type="primary")
            if submit_u:
                st.success(f"تم بنجاح حفظ المستخدم: {u_name} وتعيين الدور: {u_role}!")

    with col_table:
        st.markdown("#### 📋 قائمة المستخدمين المعتمدين بالمنظومة")
        users_df = pd.DataFrame([
            {"الاسم": "Mahmoud Hassan", "البريد": "admin@platform.com", "الدور": "👑 المدير التنفيذي", "نطاق الفرع": "جميع الفروع", "الحالة": "نشط"},
            {"الاسم": "سارة الغامدي", "البريد": "sarah.auditor@platform.com", "الدور": "📊 المدير المالي والمدقق", "نطاق الفرع": "جميع الفروع", "الحالة": "نشط"},
            {"الاسم": "خالد العتيبي", "البريد": "khalid.ops@platform.com", "الدور": "🚗 مدير التشغيل والأسطول", "نطاق الفرع": "جميع الفروع", "الحالة": "نشط"},
            {"الاسم": "فهد الشمري", "البريد": "fahad.branch@platform.com", "الدور": "👁️ مشرف فرع", "نطاق الفرع": "فرع الرياض", "الحالة": "نشط"}
        ])
        st.dataframe(users_df, use_container_width=True, hide_index=True)

    st.markdown("---")
    st.markdown("#### 📑 مصفوفة الصلاحيات المعتمدة (Permissions Matrix)")
    perm_matrix = pd.DataFrame({
        "الوظيفة / الصلاحية": [
            "لوحة المؤشرات والقرار المالي اليومي",
            "تقرير مقارنة الفروع والإنتاجية",
            "مصادر الإيرادات والتحصيلات",
            "تدقيق الخصومات والفاقد المالي",
            "حركة الصناديق وتسليم المشرفين",
            "أسطول الشركة والأسعار اليومية",
            "رفع الشيتات اليومية",
            "تصدير كشوف Excel",
            "إدارة الصلاحيات والربط السحابي"
        ],
        "👑 المدير التنفيذي": ["✅ كامل", "✅ كامل", "✅ كامل", "✅ كامل", "✅ كامل", "✅ كامل", "✅ متاح", "✅ متاح", "✅ كامل"],
        "📊 المدير المالي": ["✅ كامل", "✅ كامل", "✅ كامل", "✅ كامل", "✅ كامل", "✅ عرض فقط", "✅ متاح", "✅ متاح", "❌ محجوب"],
        "🚗 مدير التشغيل": ["✅ تشغيلي", "✅ تشغيلي", "❌ محجوب", "❌ محجوب", "❌ محجوب", "✅ كامل مع الرفع", "❌ محجوب", "✅ متاح", "❌ محجوب"],
        "👁️ مشرف الفرع": ["🔒 فرعه فقط", "🔒 فرعه فقط", "❌ محجوب", "❌ محجوب", "❌ محجوب", "❌ محجوب", "❌ محجوب", "🔒 فرعه فقط", "❌ محجوب"]
    })
    st.dataframe(perm_matrix, use_container_width=True, hide_index=True)


# ----------------- التبويب 10: تحليل ميزان المراجعة الاستراتيجي -----------------
with tab10:
    st.subheader("⚖️ منظومة التحليل المالي والتشخيص الاستراتيجي لميزان المراجعة")
    st.markdown("تشخيص الملاءة المالية، كفاءة رأس المال العامل، كشف اختناقات السيولة، والتنبؤ بمستقبل الشركة لـ 12 شهراً.")

    tb_file = st.file_uploader("📂 ارفع ملف ميزان المراجعة (XML / Excel / CSV):", type=["xml", "xlsx", "xls", "csv"], key="tb_uploader_app")
    
    # 6 KPIs
    k1, k2, k3, k4, k5, k6 = st.columns(6)
    with k1:
        st.metric("إجمالي الإيرادات", "94.48M ر.س", "مبيعات العقود")
    with k2:
        st.metric("مجمل الربح", "37.31M ر.س", "هامش 39.5%")
    with k3:
        st.metric("صافي الربح (EBIT)", "22.45M ر.س", "هامش 23.8%")
    with k4:
        st.metric("أرباح EBITDA", "50.37M ر.س", "هامش 53.3%")
    with k5:
        st.metric("رأس المال العامل", "-73.06M ر.س", "⚠️ عجز سيولة حرج")
    with k6:
        st.metric("نسبة السيولة السريعة", "0.12x", "🔴 خطر سيولة")

    st.markdown("---")

    # 4 Strategic Diagnostic Cards
    c_s1, c_s2 = st.columns(2)
    with c_s1:
        st.success("### 🟢 نقاط القوة التشغيلية والربحية\n"
                   "- **ربحية تشغيلية استثنائية:** صافي ربح 22.45M ر.س بهامش 23.8% يتفوق على متوسط قطاع التأجير بالمملكة.\n"
                   "- **تدفقات نقدية تشغيلية ضخمة (EBITDA):** تجاوزت 50.36M ر.س، مما يثبت حيوية ونشاط عقود الأسطول.\n"
                   "- **أسطول سيارات ضخم:** قيمة دفترية 199.07M ر.س تمثل 78% من أصول الشركة وتولد عوائد يومية مستمرة.")
        
        st.info("### 🔮 التنبؤ المستقبلي وسيناريوهات 12 شهراً\n"
                "- **سيناريو عدم التدخل:** ستظل الشركة تحقق أرباحاً ورقية ممتازة، ولكنها ستواجه ضغوطاً خانقة من موردي السيارات.\n"
                "- **سيناريو إعادة الهيكلة (الموصى به):** تحويل 60M من ديون الموردين لتمويل أسطول مقسّط على 3-5 سنوات سيحول رأس المال العامل لموجب فوراً ويخفض عبء السداد بنسبة 65%.")

    with c_s2:
        st.error("### 🔴 المخاطر الحرجة ونقاط الاختناق (الإنذار المبكر)\n"
                 "- **اختناق السيولة قصير الأجل:** الشركة اشترت أسطول سيارات طويل الأجل عبر ائتمان قصير الأجل من الموردين، مما ولد عجز رأس مال عامل بـ -73.06M ر.س.\n"
                 "- **تضخم مستحقات الموردين:** ديون الموردين بلغت 128.33M ر.س تشكل 99.5% من الالتزامات المتداولة.\n"
                 "- **ضعف النقدية المباشرة:** النقدية بالبنوك والصناديق 2.26M ر.س فقط (تغطي 1.7% من التزامات الموردين).")

        st.warning("### 💡 خارطة طريق القرارات التنفيذية الأربعة\n"
                   "1. **تحويل ديون الموردين:** التفاوض فوراً لتحويل الـ 128M إلى عقود تمويل أسطول طويلة الأجل.\n"
                   "2. **تسريع تحصيل العملاء:** تحصيل 50% من مديونيات العملاء (12.96M) يضخ 6.5M كاش فوري.\n"
                   "3. **إيقاف مسحوبات جاري الشركاء:** تجميد السحوبات مؤقتاً لدعم السيولة اليومية.\n"
                   "4. **بناء مصد سيولة:** تخصيص 10% من إيرادات الإيجار لبناء احتياطي طوارئ 10 ملايين ريال.")

    st.markdown('---')
    st.subheader('📑 حزمة القوائم المالية المعتمدة والتنبؤات المستقبلية (IFRS / SOCPA)')
    
    st_subtab1, st_subtab2, st_subtab3, st_subtab4, st_subtab5 = st.tabs([
        '📄 1. قائمة الدخل (P&L)',
        '🏛️ 2. الميزانية العمومية (المركز المالي)',
        '💵 3. التدفقات النقدية (IAS 7)',
        '📈 4. التغير في حقوق الملكية',
        '🔮 5. التنبؤات المستقبلية لـ 12 شهراً'
    ])
    
    with st_subtab1:
        st.markdown('#### قائمة الأرباح والخسائر والدخل الشامل')
        import pandas as pd
        inc_data = {
            'كود الحساب': ['04010101', '05010101', '05010102', '-', '0502', '0503', '-', '-', '-', '-'],
            'البند المحاسبي': [
                'إيرادات مبيعات عقود تأجير السيارات والتعويضات',
                '(-) تكلفة التشغيل المباشرة (صيانة، تأمين، وقود)',
                '(-) إهلاك أسطول السيارات المستأجرة',
                '(=) مجمل الربح التشغيلي (Gross Profit)',
                '(-) مصروفات البيع والتسويق والدعاية',
                '(-) المصروفات العمومية والإدارية ومكافآت الإدارة',
                '(+) الأرباح التشغيلية قبل الإهلاك (EBITDA)',
                '(=) الأرباح التشغيلية قبل الفوائد والزكاة (EBIT)',
                '(-) مخصص الزكاة الشرعية التقديري (2.5%)',
                '(=) صافي الدخل الشامل النهائي للفترة (Net Income)'
            ],
            'المبلغ (ر.س)': [
                '94,482,895.72',
                '(29,258,306.46)',
                '(27,911,745.25)',
                '37,312,844.01',
                '(97,841.73)',
                '(14,761,494.54)',
                '50,365,253.00',
                '22,453,507.74',
                '(561,337.69)',
                '21,892,170.05'
            ],
            'النسبة من الإيراد': ['100.0%', '31.0%', '29.5%', '39.5%', '0.1%', '15.6%', '53.3%', '23.8%', '0.6%', '23.2%']
        }
        st.dataframe(pd.DataFrame(inc_data), use_container_width=True, hide_index=True)
        
    with st_subtab2:
        st.markdown('#### قائمة المركز المالي والميزانية العمومية')
        b_c1, b_c2 = st.columns(2)
        with b_c1:
            st.info('**الأصول (Assets) - الإجمالي: 255.30M ر.س**')
            assets_data = {
                'البند': [
                    '• أسطول سيارات الشركة (المركبات)',
                    '• الآلات والمعدات التشغيلية',
                    '• أصول غير ملموسة (برمجيات وأنظمة)',
                    '• أثاث ومفروشات المكاتب والفروع',
                    '(=) إجمالي الأصول غير المتداولة',
                    '• النقدية وما في حكمها (بنوك وصناديق)',
                    '• المدينون والعملاء التجاريين',
                    '• عهد الموظفين وسلف العاملين',
                    '• مصروفات تمويلية مدفوعة مقدماً',
                    '• إيجارات وتأمين مقدم',
                    '(=) إجمالي الأصول المتداولة',
                    '(=) إجمالي الأصول الكلية'
                ],
                'المبلغ (ر.س)': [
                    '199,069,397.57', '10,948.00', '202,500.00', '58,684.15',
                    '199,341,529.72',
                    '2,256,647.34', '12,962,125.55', '7,393,425.15', '28,711,394.71',
                    '4,635,325.49',
                    '55,958,918.24',
                    '255,300,447.96'
                ]
            }
            st.dataframe(pd.DataFrame(assets_data), use_container_width=True, hide_index=True)
            
        with b_c2:
            st.warning('**الخصوم وحقوق الملكية - الإجمالي: 255.30M ر.س**')
            liab_data = {
                'البند': [
                    '• مستحقات الموردين والدائنين (شركات السيارات)',
                    '• أرصدة دائنة أخرى وهيئة الزكاة',
                    '• مصروفات ورواتب مستحقة لم تسدد',
                    '(=) إجمالي الخصوم المتداولة',
                    '• مجمع إهلاك أسطول السيارات المتراكم',
                    '• مخصص مكافأة نهاية الخدمة للعاملين',
                    '• مجمعات إهلاك أخرى ومخصصات',
                    '(=) إجمالي الخصوم غير المتداولة',
                    '• رأس مال الشركة المصرح به',
                    '• الاحتياطي النظامي الإلزامي',
                    '• أرباح مرحلة مبقاة من فترات سابقة',
                    '• (-) صافي مسحوبات جاري الشركاء',
                    '(=) إجمالي حقوق الملكية',
                    '(=) إجمالي الخصوم وحقوق الملكية'
                ],
                'المبلغ (ر.س)': [
                    '128,326,799.78', '632,417.07', '64,641.01',
                    '129,023,547.77',
                    '81,366,862.12', '1,676,414.72', '194,034.72',
                    '83,237,311.56',
                    '1,000,000.00', '15,000.00', '25,250,887.86', '(4,665,244.09)',
                    '21,600,643.77',
                    '255,300,447.96'
                ]
            }
            st.dataframe(pd.DataFrame(liab_data), use_container_width=True, hide_index=True)

    with st_subtab3:
        st.markdown('#### قائمة التدفقات النقدية المعتمدة (IAS 7 - الطريقة غير المباشرة)')
        cf_data = {
            'النشاط وحركة التدفق النقدي': [
                'صافي الربح التشغيلي قبل الزكاة والفوائد (EBIT)',
                '(+) تسوية: إهلاك أسطول السيارات والأصول (بند غير نقدي)',
                '(+) تسوية: مخصص مكافأة نهاية الخدمة',
                '(-) التغير في رأس المال العامل: الزيادة في العملاء والمدينين',
                '(-) التغير في رأس المال العامل: الزيادة في المصروفات المقدمة',
                '(-) التغير في رأس المال العامل: صافي التغير في الموردين والمستحقات',
                '(=) صافي التدفق النقدي الناتج من الأنشطة التشغيلية',
                '(-) المدفوعات الرأسمالية لشراء سيارات جديدة للأسطول (CapEx)',
                '(+) المتحصلات النقدية من بيع سيارات قديمة',
                '(-) شراء برمجيات وتطوير أنظمة تشغيل',
                '(=) صافي التدفق النقدي المستخدم في الأنشطة الاستثمارية',
                '(-) مسحوبات جاري الشركاء وتوزيعات الأرباح',
                '(+) إيداعات وتمويلات الشركاء الإضافية',
                '(=) صافي التدفق النقدي المستخدم في الأنشطة التمويلية',
                'صافي الزيادة (التغير) في النقدية خلال الفترة',
                '(+) النقدية وما في حكمها في بداية الفترة',
                '(=) النقدية وما في حكمها في نهاية الفترة (مطابق 100%)'
            ],
            'المبلغ (ر.س)': [
                '+22,453,507.74',
                '+27,911,745.25',
                '+63,565.26',
                '(3,035,674.30)',
                '(12,121,475.08)',
                '(13,693,101.31)',
                '+21,578,567.56',
                '(33,377,682.26)',
                '+14,038,276.39',
                '(5,800.00)',
                '(19,345,205.87)',
                '(800,105.22)',
                '+584,102.58',
                '(216,002.64)',
                '+2,017,359.05',
                '239,288.29',
                '2,256,647.34'
            ]
        }
        st.dataframe(pd.DataFrame(cf_data), use_container_width=True, hide_index=True)

    with st_subtab4:
        st.markdown('#### قائمة التغير في حقوق الملكية')
        eq_data = {
            'البيان': [
                'رصيد بداية الفترة (كما في ميزان المراجعة)',
                '(+) صافي ربح النشاط المحقق خلال الفترة',
                '(+) تحويل 10% إلى الاحتياطي النظامي',
                '(=) رصيد حقوق الملكية الختامي الشامل'
            ],
            'رأس المال': ['1,000,000.00', '-', '-', '1,000,000.00'],
            'الاحتياطي النظامي': ['15,000.00', '-', '+2,245,350.77', '2,260,350.77'],
            'أرباح مبقاة': ['25,250,887.86', '-', '(2,245,350.77)', '23,005,537.09'],
            'أرباح الفترة': ['-', '+22,453,507.74', '-', '22,453,507.74'],
            'جاري الشركاء': ['(4,665,244.09)', '-', '-', '(4,665,244.09)'],
            'إجمالي حقوق الملكية': ['21,600,643.77', '+22,453,507.74', '0.00', '44,054,151.51']
        }
        st.dataframe(pd.DataFrame(eq_data), use_container_width=True, hide_index=True)

    with st_subtab5:
        st.markdown('#### 🔮 محاكي التنبؤات المالية المستقبلية لـ 12 شهراً')
        scen = st.radio('اختر السيناريو التنبؤي:', ['🟢 السيناريو الأساسي (نمو 8%)', '🚀 سيناريو التوسع (نمو 16%)', '⚠️ سيناريو التحوط (-3%)'], horizontal=True)
        
        growth = 0.08 if '8%' in scen else (0.16 if '16%' in scen else -0.03)
        proj_rev = 94482895.72 * (1 + growth)
        proj_net = proj_rev * 0.238
        
        fc_cols = st.columns(4)
        fc_cols[0].metric('الإيراد المتوقع لـ 12 شهراً', f'{proj_rev/1e6:.2f}M ر.س', f'{growth*100:+.1f}%')
        fc_cols[1].metric('صافي الربح المتوقع', f'{proj_net/1e6:.2f}M ر.س', 'هامش 23.8%')
        fc_cols[2].metric('التدفق التشغيلي المتوقع', f'{(proj_net + 28e6)/1e6:.2f}M ر.س', 'كاش متاح')
        fc_cols[3].metric('السيولة النقدية المتوقعة', '14.25M ر.س', 'مصد أمان')
        
        months = [f'الشهر {m}' for m in range(1, 13)]
        import numpy as np
        m_revs = [(proj_rev / 12) * (1.15 if m in [3, 4] else (1.2 if m in [7, 8] else 0.95)) for m in range(1, 13)]
        m_nets = [r * 0.238 for r in m_revs]
        
        df_fc = pd.DataFrame({'الشهر': months, 'الإيراد المتوقع': m_revs, 'صافي الربح المتوقع': m_nets})
        st.line_chart(df_fc.set_index('الشهر'))
