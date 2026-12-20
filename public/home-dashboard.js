/* Interactive home dashboard: daily trend, branch mix and payment mix. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
  const first = (r, keys) => { for (const k of keys) { const v = r?.[k]; if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim(); } return ''; };
  const inflow = r => num(r?.['قبض'] ?? r?.['القبض']);
  const outflow = r => num(r?.['صرف'] ?? r?.['الصرف']);
  const branchOf = r => first(r, ['اسم الفرع', 'الفرع']);
  const dateOf = r => { try { const d = typeof extractRowDate === 'function' ? extractRowDate(r) : null; return d && d.fullDate ? d.fullDate : ''; } catch (_) { return ''; } };
  const rows = () => (typeof getActiveDataset === 'function' ? getActiveDataset() : (window.globalData || [])) || [];
  const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const fmt = n => nf.format(Number.isFinite(n) ? n : 0);
  const PALETTE = ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#64748b'];
  const ink = () => (document.body?.classList?.contains('dark-theme') ? '#cbd5e1' : '#475569');
  let dailyChart = null, branchChart = null, payChart = null, dailyType = 'bar', scheduled = null;

  const riyadhToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

  function periodRange(period) {
    if (period === 'all') return { from: null, to: null };
    const today = riyadhToday();
    if (period === 'month') return { from: today.slice(0, 7) + '-01', to: today };
    const n = parseInt(period, 10) || 30;
    const start = new Date(Date.parse(today + 'T00:00:00Z') - (n - 1) * 86400000).toISOString().slice(0, 10);
    return { from: start, to: today };
  }

  function selectedRows() {
    const { from, to } = periodRange($('ah-viz-period')?.value || 'month');
    const branch = $('ah-viz-branch')?.value || '';
    return rows().filter(r => {
      if (branch && branchOf(r) !== branch) return false;
      if (!from && !to) return true;
      const d = dateOf(r);
      return Boolean(d) && d >= from && d <= to;
    });
  }

  function fillBranchSelect() {
    const sel = $('ah-viz-branch');
    if (!sel) return;
    const prev = sel.value;
    const values = [...new Set(rows().map(branchOf).filter(Boolean))].sort();
    sel.innerHTML = '<option value="">كل الفروع</option>' + values.map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join('');
    if (prev && values.includes(prev)) sel.value = prev;
  }

  function groupDaily(list) {
    const byMonth = ($('ah-viz-period')?.value || 'month') === 'all';
    const map = new Map();
    list.forEach(r => {
      const d = dateOf(r);
      if (!d) return;
      const key = byMonth ? d.slice(0, 7) : d;
      const item = map.get(key) || { key, in: 0, out: 0 };
      item.in += inflow(r);
      item.out += outflow(r);
      map.set(key, item);
    });
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
  }

  const baseOptions = () => ({
    responsive: true,
    maintainAspectRatio: false,
    rtl: true,
    animation: { duration: 250 },
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 }, color: ink() } },
      tooltip: { rtl: true }
    }
  });

  function renderDaily(list) {
    const canvas = $('ah-chart-daily');
    if (!canvas || typeof Chart === 'undefined') return;
    if (dailyChart) { dailyChart.destroy(); dailyChart = null; }
    const data = groupDaily(list);
    dailyChart = new Chart(canvas, {
      type: dailyType,
      data: {
        labels: data.map(x => x.key),
        datasets: [
          { label: 'قبض', data: data.map(x => x.in), backgroundColor: 'rgba(16,185,129,.75)', borderColor: '#10b981', borderWidth: 2, fill: false, tension: 0.35 },
          { label: 'صرف', data: data.map(x => x.out), backgroundColor: 'rgba(239,68,68,.65)', borderColor: '#ef4444', borderWidth: 2, fill: false, tension: 0.35 }
        ]
      },
      options: {
        ...baseOptions(),
        scales: {
          x: { grid: { display: false }, ticks: { color: ink(), font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
          y: { beginAtZero: true, ticks: { color: ink(), font: { size: 10 } }, grid: { color: 'rgba(148,163,184,.15)' } }
        }
      }
    });
  }

  function renderBranches(list) {
    const canvas = $('ah-chart-branches');
    if (!canvas || typeof Chart === 'undefined') return;
    if (branchChart) { branchChart.destroy(); branchChart = null; }
    const map = new Map();
    list.forEach(r => { const b = branchOf(r) || 'غير محدد'; map.set(b, (map.get(b) || 0) + inflow(r)); });
    let entries = [...map.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (entries.length > 6) {
      const rest = entries.slice(6).reduce((s, [, v]) => s + v, 0);
      entries = entries.slice(0, 6);
      if (rest > 0) entries.push(['أخرى', rest]);
    }
    branchChart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: entries.map(x => x[0]),
        datasets: [{ data: entries.map(x => x[1]), backgroundColor: entries.map((x, i) => PALETTE[i % PALETTE.length]), borderWidth: 1, borderColor: 'rgba(255,255,255,.6)' }]
      },
      options: {
        ...baseOptions(),
        cutout: '58%',
        plugins: {
          ...baseOptions().plugins,
          tooltip: { rtl: true, callbacks: { label: ctx => ' ' + ctx.label + ': ' + fmt(ctx.parsed) + ' ر.س' } }
        },
        onClick: (_evt, els) => {
          if (!els.length) return;
          const label = entries[els[0].index]?.[0];
          const sel = $('ah-viz-branch');
          if (sel && label && label !== 'أخرى') { sel.value = label; render(); }
        }
      }
    });
  }

  const payBucket = r => {
    const s = [first(r, ['طريقة الدفع']), first(r, ['نوع العملية']), first(r, ['من حساب'])].join(' ').toLowerCase();
    if (s.includes('تابي')) return 'تابي (تقسيط)';
    if (s.includes('مدى') || s.includes('شبكة')) return 'مدى (شبكة)';
    if (s.includes('تحويل') || s.includes('بنك') || s.includes('راجح')) return 'تحويل بنكي';
    if (s.includes('نقد') || s.includes('كاش')) return 'نقداً (كاش)';
    return 'أخرى';
  };

  function renderPayments(list) {
    const canvas = $('ah-chart-pay');
    if (!canvas || typeof Chart === 'undefined') return;
    if (payChart) { payChart.destroy(); payChart = null; }
    const buckets = ['نقداً (كاش)', 'مدى (شبكة)', 'تحويل بنكي', 'تابي (تقسيط)', 'أخرى'];
    const map = Object.fromEntries(buckets.map(b => [b, 0]));
    list.forEach(r => { map[payBucket(r)] += inflow(r); });
    payChart = new Chart(canvas, {
      type: 'bar',
      data: { labels: buckets, datasets: [{ label: 'المبلغ', data: buckets.map(b => map[b]), backgroundColor: PALETTE.slice(0, buckets.length), borderRadius: 8, maxBarThickness: 38 }] },
      options: {
        ...baseOptions(),
        plugins: { ...baseOptions().plugins, legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: ink(), font: { size: 10 } } },
          y: { beginAtZero: true, ticks: { color: ink(), font: { size: 10 } }, grid: { color: 'rgba(148,163,184,.15)' } }
        }
      }
    });
  }

  function renderKpis(list) {
    const host = $('ah-viz-kpis');
    if (!host) return;
    let recv = 0, paid = 0;
    list.forEach(r => { recv += inflow(r); paid += outflow(r); });
    const items = [
      ['عدد الحركات', fmt(list.length)],
      ['المقبوضات', fmt(recv) + ' ر.س'],
      ['المدفوعات', fmt(paid) + ' ر.س'],
      ['الصافي', fmt(recv - paid) + ' ر.س']
    ];
    host.innerHTML = items.map(([l, v]) => '<div><span>' + esc(l) + '</span><b>' + esc(v) + '</b></div>').join('');
  }

  function render() {
    const list = selectedRows();
    renderKpis(list);
    renderDaily(list);
    renderBranches(list);
    renderPayments(list);
    const typeBtn = $('ah-viz-type');
    if (typeBtn) typeBtn.innerHTML = '<i class="fa-solid ' + (dailyType === 'bar' ? 'fa-chart-line' : 'fa-chart-column') + '"></i>';
  }

  function open(id) {
    if (id !== 'dashboard') return;
    fillBranchSelect();
    render();
  }

  function scheduleRefresh() {
    clearTimeout(scheduled);
    scheduled = setTimeout(render, 250);
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('ah-viz-period')?.addEventListener('change', render);
    $('ah-viz-branch')?.addEventListener('change', render);
    $('ah-viz-type')?.addEventListener('click', () => { dailyType = dailyType === 'bar' ? 'line' : 'bar'; render(); });
  });

  window.HomeDashboard = { open, render, scheduleRefresh, _groupDaily: groupDaily, _selected: selectedRows };
})();
