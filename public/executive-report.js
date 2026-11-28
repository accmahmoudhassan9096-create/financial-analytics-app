/* executive-report.js — التقرير التنفيذي الشامل (Executive Snapshot Report) */
/* وحدة دفاعية مستقلة: تبني ملخصًا تنفيذيًا لحظيًا من البيانات النشطة حاليًا */
/* (بعد الفلاتر العامة). بلا اعتماديات خارجية، وكل شيء داخل try/catch */
/* حتى لا تكسر التطبيق أبدًا. تُحمَّل بعد السكربت الرئيسي. */
(function () {
  'use strict';

  /* ---------- أدوات مساعدة آمنة ---------- */
  function num(v) {
    try { return parseFloat(String(v == null ? 0 : v).replace(/[^\d.-]/g, '')) || 0; }
    catch (e) { return 0; }
  }
  function fmt(n) {
    try { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    catch (e) { return '0.00'; }
  }
  function fmtPct(n) {
    try { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; }
    catch (e) { return '0.0%'; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* أول قيمة غير فارغة من قائمة مفاتيح بديلة */
  function field(row, keys, fallback) {
    for (var i = 0; i < keys.length; i++) {
      var v = row ? row[keys[i]] : undefined;
      if (v !== undefined && v !== null && String(v).trim() !== '') return v;
    }
    return fallback;
  }

  /* ---------- قراءة البيانات النشطة ---------- */
  function getRows() {
    try {
      if (typeof window.getActiveDataset === 'function') {
        var d = window.getActiveDataset();
        if (Array.isArray(d) && d.length) return d;
      }
    } catch (e) {}
    try {
      if (Array.isArray(window.masterOriginalData) && window.masterOriginalData.length) return window.masterOriginalData;
    } catch (e) {}
    try {
      if (Array.isArray(window.currentFilteredData) && window.currentFilteredData.length) return window.currentFilteredData;
    } catch (e) {}
    return [];
  }

  /* ---------- حساب المؤشرات ---------- */
  function compute(rows) {
    var totals = { revenue: 0, expense: 0, discount: 0, count: 0 };
    var branches = {};
    var employees = {};
    rows.forEach(function (row) {
      var rev = num(field(row, ['قبض', 'inflow', 'المبلغ'], 0));
      var exp = num(field(row, ['صرف', 'outflow'], 0));
      var branch = String(field(row, ['الفرع اسم', 'الفرع', 'branch'], 'غير محدد')).trim() || 'غير محدد';
      var emp = String(field(row, ['أضيف بواسطة', 'user'], 'غير محدد')).trim() || 'غير محدد';
      var act = String(field(row, ['نوع الحركة', 'action'], '')).trim();
      var note = String(field(row, ['البيان', 'note'], '')).trim();
      totals.revenue += rev;
      totals.expense += exp;
      totals.count += 1;
      /* الخصم: لا حقل رقمي مخصص — كشف نصي كما في التطبيق نفسه */
      if (act.indexOf('خصم') !== -1 || note.indexOf('خصم') !== -1) {
        var m = note.match(/قيمة\s*[:：]?\s*([\d,]+\.?\d*)/);
        totals.discount += m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : exp;
      }
      if (!branches[branch]) branches[branch] = { revenue: 0, expense: 0, count: 0 };
      branches[branch].revenue += rev;
      branches[branch].expense += exp;
      branches[branch].count += 1;
      if (!employees[emp]) employees[emp] = { revenue: 0, expense: 0, count: 0 };
      employees[emp].revenue += rev;
      employees[emp].expense += exp;
      employees[emp].count += 1;
    });
    var net = totals.revenue - totals.expense;
    var margin = totals.revenue ? (net / totals.revenue) * 100 : 0;
    var branchList = Object.keys(branches).map(function (name) {
      var b = branches[name];
      var n = b.revenue - b.expense;
      return { name: name, revenue: b.revenue, expense: b.expense, net: n, margin: b.revenue ? (n / b.revenue) * 100 : 0, count: b.count };
    }).sort(function (a, b) { return b.net - a.net; });
    var empList = Object.keys(employees).map(function (name) {
      var e = employees[name];
      return { name: name, revenue: e.revenue, expense: e.expense, net: e.revenue - e.expense, count: e.count };
    }).sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 5);
    return { totals: totals, net: net, margin: margin, branches: branchList, employees: empList, branchCount: branchList.length };
  }

  /* ---------- بناء بطاقة KPI ---------- */
  function kpi(title, value) {
    return '<div class="kpi-card"><div class="kpi-title">' + esc(title) + '</div>'
      + '<div class="kpi-value">' + esc(value) + '</div></div>';
  }

  /* ---------- لقطة الأسطول (فقط إن وُجد تقرير حركة الأسطول) ---------- */
  function fleetHtml() {
    try {
      var f = window.__fleetMovementReport;
      if (!f || typeof f !== 'object') return '';
      var util = (typeof f.utilRate === 'number') ? f.utilRate : null;
      var avail = (f.availableCount != null) ? f.availableCount : null;
      var rented = (f.rentedCount != null) ? f.rentedCount : null;
      var best = f.bestBranch ? String(f.bestBranch) : '';
      var worst = f.worstBranch ? String(f.worstBranch) : '';
      if (util == null && avail == null && rented == null && !best && !worst) return '';
      var html = '<div class="dashboard-card" style="margin-bottom:14px;">'
        + '<h3 style="margin:0 0 10px;">🚗 لقطة الأسطول</h3>'
        + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;">';
      html += kpi('معدل التشغيل', util != null ? fmtPct(util) : '—');
      html += kpi('سيارات متاحة', avail != null ? String(avail) : '—');
      html += kpi('سيارات مؤجرة', rented != null ? String(rented) : '—');
      html += kpi('أفضل فرع', best || '—');
      html += kpi('أسوأ فرع', worst || '—');
      html += '</div></div>';
      return html;
    } catch (e) { return ''; }
  }

  /* ---------- العرض الرئيسي ---------- */
  var lastCount = -1;
  var lastHadData = false;

  function renderExecReport() {
    try {
      var host = document.getElementById('exec-report-content');
      if (!host) return;
      var rows = getRows();
      lastCount = rows.length;
      lastHadData = rows.length > 0;
      if (!rows.length) {
        host.innerHTML = '<div class="dashboard-card" style="text-align:center;padding:28px 16px;">'
          + '<div style="font-size:2rem;margin-bottom:8px;">📊</div>'
          + '<div style="font-weight:700;font-size:1.05rem;">لا توجد بيانات لعرض التقرير بعد</div>'
          + '<div style="color:#64748b;margin-top:6px;">ارفع بيانات أو فعّل الفلاتر لعرض التقرير التنفيذي الشامل.</div>'
          + '</div>';
        return;
      }
      var r = compute(rows);
      var t = r.totals;
      var html = '';
      html += '<p style="color:#64748b;margin:0 0 12px;">يُبنى هذا التقرير لحظياً من البيانات النشطة حالياً (بعد الفلاتر العامة).</p>';
      /* (أ) صف مؤشرات KPI */
      html += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:14px;">';
      html += kpi('إجمالي الإيرادات', fmt(t.revenue));
      html += kpi('إجمالي المصروفات', fmt(t.expense));
      html += kpi('صافي الربح', fmt(r.net));
      html += kpi('هامش الربح', fmtPct(r.margin));
      html += kpi('عدد الحركات', String(t.count));
      html += kpi('عدد الفروع', String(r.branchCount));
      html += kpi('إجمالي الخصومات', fmt(t.discount));
      html += '</div>';
      /* (ب) ترتيب الفروع حسب صافي الربح */
      html += '<div class="dashboard-card" style="margin-bottom:14px;">'
        + '<h3 style="margin:0 0 10px;">🏆 ترتيب الفروع حسب صافي الربح</h3>'
        + '<div class="table-container"><table><thead><tr>'
        + '<th>الفرع</th><th>الإيرادات</th><th>المصروفات</th><th>الصافي</th><th>الهامش %</th>'
        + '</tr></thead><tbody>';
      r.branches.slice(0, 10).forEach(function (b) {
        html += '<tr><td>' + esc(b.name) + '</td><td>' + fmt(b.revenue) + '</td><td>' + fmt(b.expense) + '</td><td>' + fmt(b.net) + '</td><td>' + fmtPct(b.margin) + '</td></tr>';
      });
      html += '</tbody></table></div></div>';
      /* (ج) أفضل 5 موظفين حسب الإيرادات */
      if (r.employees.length) {
        html += '<div class="dashboard-card" style="margin-bottom:14px;">'
          + '<h3 style="margin:0 0 10px;">👥 أفضل 5 موظفين حسب الإيرادات</h3>'
          + '<div class="table-container"><table><thead><tr>'
          + '<th>الموظف</th><th>الإيرادات</th><th>المصروفات</th><th>الصافي</th><th>عدد الحركات</th>'
          + '</tr></thead><tbody>';
        r.employees.forEach(function (e) {
          html += '<tr><td>' + esc(e.name) + '</td><td>' + fmt(e.revenue) + '</td><td>' + fmt(e.expense) + '</td><td>' + fmt(e.net) + '</td><td>' + e.count + '</td></tr>';
        });
        html += '</tbody></table></div></div>';
      }
      /* (د) لقطة الأسطول */
      html += fleetHtml();
      host.innerHTML = html;
    } catch (e) {
      try {
        var host2 = document.getElementById('exec-report-content');
        if (host2) host2.innerHTML = '<div class="dashboard-card" style="text-align:center;padding:20px;color:#b91c1c;">تعذّر بناء التقرير التنفيذي. حاول تحديث الصفحة.</div>';
      } catch (e2) {}
    }
  }

  window.renderExecReport = renderExecReport;

  /* عرض أولي بعد التحميل + إعادة عرض عند تنشيط القسم أو تغيّر البيانات */
  function boot() {
    try {
      setTimeout(function () { try { renderExecReport(); } catch (e) {} }, 1500);
      setInterval(function () {
        try {
          if (window.currentActiveTab === 'exec-report') {
            var host = document.getElementById('exec-report-content');
            if (!host) return;
            var empty = !host.innerHTML || !host.innerHTML.trim();
            var rows = getRows();
            if (empty || rows.length !== lastCount || (!lastHadData && rows.length > 0)) renderExecReport();
          }
        } catch (e) {}
      }, 800);
    } catch (e) {}
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
