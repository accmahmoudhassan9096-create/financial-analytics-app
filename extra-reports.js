/* Extra read-only reports: customer statement, plate profitability, payment mix, AR/AP aging. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => nf.format(Number.isFinite(n) ? n : 0);
  const num = v => { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
  const first = (r, keys) => { for (const k of keys) { const v = r?.[k]; if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim(); } return ''; };
  const rows = () => (typeof getActiveDataset === 'function' ? getActiveDataset() : (window.globalData || [])) || [];
  const dateOf = r => { try { const d = typeof extractRowDate === 'function' ? extractRowDate(r) : null; return d && d.fullDate ? d.fullDate : ''; } catch (_) { return ''; } };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const inflow = r => num(r?.['قبض'] ?? r?.['القبض'] ?? r?.['المقبوضات']);
  const outflow = r => num(r?.['صرف'] ?? r?.['الصرف'] ?? r?.['المدفوعات']);
  const statusOf = r => first(r, ['الحالة المالية', 'الحالة', 'Status', 'status']);
  const setStatus = (id, text, kind) => {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    el.style.color = kind === 'error' ? '#dc2626' : kind === 'ok' ? '#047857' : '#64748b';
  };
  const table = (headers, bodyRows) => '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;"><thead><tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0;color:#475569;">' +
    headers.map(h => '<th style="padding:8px;text-align:right;white-space:nowrap;">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    (bodyRows.length ? bodyRows.map(cells => '<tr style="border-bottom:1px solid #f1f5f9;">' + cells.map(c => '<td style="padding:8px;white-space:nowrap;">' + c + '</td>').join('') + '</tr>').join('')
      : '<tr><td colspan="' + headers.length + '" style="padding:14px;text-align:center;color:#64748b;">لا توجد بيانات مطابقة.</td></tr>') + '</tbody></table>';
  const chips = pairs => '<div style="display:flex;flex-wrap:wrap;gap:10px;margin:10px 0;">' +
    pairs.map(([l, v]) => '<div style="padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;"><b>' + esc(l) + ':</b> ' + esc(v) + '</div>').join('') + '</div>';
  function downloadCsv(name, headers, dataRows) {
    const csv = '\uFEFF' + [headers, ...dataRows].map(r => r.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- 1) كشف حساب عميل ----------
  let customerRows = [];
  function renderCustomerStatement() {
    const q = ($('cs-query')?.value || '').trim().toLowerCase();
    if (!q) { setStatus('cs-status', 'اكتب جزء من اسم العميل أو رقم الهوية أولًا.', 'error'); return; }
    const matched = rows().filter(r => {
      const name = first(r, ['اسم العميل', 'العميل', 'customer_name']).toLowerCase();
      const cid = first(r, ['هوية العميل', 'رقم الهوية', 'customer_id']).toLowerCase();
      return (name && name.includes(q)) || (cid && cid.includes(q));
    });
    customerRows = matched;
    if (!matched.length) {
      $('cs-summary').innerHTML = '';
      $('cs-result').innerHTML = table(['التاريخ', 'الفرع', 'رقم السند', 'نوع الحركة', 'قبض', 'صرف', 'الحالة', 'البيان'], []);
      setStatus('cs-status', 'لا توجد حركات مطابقة لهذا البحث.', 'error');
      return;
    }
    let recv = 0, paid = 0;
    matched.forEach(r => { recv += inflow(r); paid += outflow(r); });
    const names = [...new Set(matched.map(r => first(r, ['اسم العميل', 'العميل', 'customer_name'])).filter(Boolean))];
    $('cs-summary').innerHTML = chips([['عدد الحركات', fmt(matched.length)], ['إجمالي القبض', fmt(recv)], ['إجمالي الصرف', fmt(paid)], ['الصافي', fmt(recv - paid)]]);
    const body = matched.slice().sort((a, b) => dateOf(a).localeCompare(dateOf(b))).map(r => [
      esc(dateOf(r) || '—'),
      esc(first(r, ['اسم الفرع', 'الفرع', 'branch_name']) || '—'),
      esc(first(r, ['رقم السند', 'voucher_no']) || '—'),
      esc(first(r, ['نوع الحركة', 'action_type']) || '—'),
      esc(fmt(inflow(r))),
      esc(fmt(outflow(r))),
      esc(statusOf(r) || '—'),
      esc(first(r, ['البــيـان', 'البيان', 'notes']) || '')
    ]);
    $('cs-result').innerHTML = table(['التاريخ', 'الفرع', 'رقم السند', 'نوع الحركة', 'قبض', 'صرف', 'الحالة', 'البيان'], body);
    setStatus('cs-status', matched.length.toLocaleString('en-US') + ' حركة' + (names.length ? ' — ' + names.slice(0, 3).join(' / ') : ''), 'ok');
  }
  function downloadCustomerStatement() {
    if (!customerRows.length) {
      renderCustomerStatement();
      if (!customerRows.length) return;
    }
    downloadCsv('customer-statement.csv',
      ['التاريخ', 'الفرع', 'رقم السند', 'اسم العميل', 'هوية العميل', 'نوع الحركة', 'قبض', 'صرف', 'الحالة', 'البيان'],
      customerRows.map(r => [dateOf(r), first(r, ['اسم الفرع', 'الفرع']), first(r, ['رقم السند']), first(r, ['اسم العميل', 'العميل']), first(r, ['هوية العميل', 'رقم الهوية']), first(r, ['نوع الحركة']), inflow(r), outflow(r), statusOf(r), first(r, ['البــيـان', 'البيان'])]));
  }

  // ---------- 2) ربحية اللوحة / السيارة ----------
  function renderPlateProfit() {
    const map = new Map();
    rows().forEach(r => {
      const plate = first(r, ['رقم اللوحة', 'اللوحة', 'plate_number']) || 'بدون لوحة';
      const item = map.get(plate) || { plate, count: 0, recv: 0, paid: 0 };
      item.count++; item.recv += inflow(r); item.paid += outflow(r);
      map.set(plate, item);
    });
    const list = [...map.values()].sort((a, b) => (b.recv - b.paid) - (a.recv - a.paid));
    $('pp-result').innerHTML = table(['اللوحة', 'عدد الحركات', 'الإيراد (قبض)', 'المصروف (صرف)', 'الصافي'], list.map(x => {
      const net = x.recv - x.paid;
      return [esc(x.plate), esc(fmt(x.count)), esc(fmt(x.recv)), esc(fmt(x.paid)), '<b style="color:' + (net >= 0 ? '#047857' : '#dc2626') + '">' + esc(fmt(net)) + '</b>'];
    }));
    setStatus('pp-status', list.length ? list.length.toLocaleString('en-US') + ' لوحة/سيارة' : 'لا توجد بيانات. ارفع شيت أولًا.', list.length ? 'ok' : 'error');
  }

  // ---------- 3) مزيج طرق الدفع ----------
  const PAY_BUCKETS = ['نقداً (كاش)', 'بطاقة مدى (شبكة)', 'تحويل بنكي', 'تابي (تقسيط)', 'أخرى'];
  const payBucket = r => {
    const s = [first(r, ['طريقة الدفع', 'payment_method']), first(r, ['نوع العملية', 'operation_type']), first(r, ['من حساب', 'from_account'])].join(' ').toLowerCase();
    if (s.includes('تابي')) return 'تابي (تقسيط)';
    if (s.includes('مدى') || s.includes('شبكة')) return 'بطاقة مدى (شبكة)';
    if (s.includes('تحويل') || s.includes('بنك') || s.includes('راجح')) return 'تحويل بنكي';
    if (s.includes('نقد') || s.includes('كاش')) return 'نقداً (كاش)';
    return 'أخرى';
  };
  function renderPaymentMix() {
    const map = new Map();
    rows().forEach(r => {
      const b = first(r, ['اسم الفرع', 'الفرع', 'branch_name']) || 'غير محدد';
      const item = map.get(b) || { branch: b, total: 0, buckets: Object.fromEntries(PAY_BUCKETS.map(x => [x, 0])) };
      const amount = inflow(r);
      item.buckets[payBucket(r)] += amount;
      item.total += amount;
      map.set(b, item);
    });
    const list = [...map.values()].sort((a, b) => b.total - a.total);
    const totals = Object.fromEntries(PAY_BUCKETS.map(x => [x, 0]));
    list.forEach(x => PAY_BUCKETS.forEach(bk => { totals[bk] += x.buckets[bk]; }));
    const body = list.map(x => [esc(x.branch), ...PAY_BUCKETS.map(bk => esc(fmt(x.buckets[bk]))), '<b>' + esc(fmt(x.total)) + '</b>']);
    body.push(['<b>الإجمالي</b>', ...PAY_BUCKETS.map(bk => '<b>' + esc(fmt(totals[bk])) + '</b>'), '<b>' + esc(fmt(list.reduce((s, x) => s + x.total, 0))) + '</b>']);
    $('pm-result').innerHTML = table(['الفرع', ...PAY_BUCKETS, 'الإجمالي'], body);
    setStatus('pm-result-status', list.length ? list.length.toLocaleString('en-US') + ' فرع — المحسوب هو مبالغ القبض' : 'لا توجد بيانات. ارفع شيت أولًا.', list.length ? 'ok' : 'error');
  }

  // ---------- 4) أعمار الذمم (AR/AP Aging) ----------
  const AGE_BUCKETS = ['0-30', '31-60', '61-90', '+90'];
  function renderAging() {
    const asOf = $('ag-asof')?.value || today();
    const asOfMs = Date.parse(asOf + 'T00:00:00Z');
    if (!Number.isFinite(asOfMs)) { setStatus('ag-status', 'تاريخ غير صالح.', 'error'); return; }
    const recv = Object.fromEntries(AGE_BUCKETS.map(b => [b, 0]));
    const pay = Object.fromEntries(AGE_BUCKETS.map(b => [b, 0]));
    let n = 0;
    rows().forEach(r => {
      const st = statusOf(r);
      if (!st || !st.includes('مستحق')) return;
      const d = dateOf(r);
      const ms = d ? Date.parse(d + 'T00:00:00Z') : NaN;
      if (!Number.isFinite(ms)) return;
      const days = Math.max(0, Math.floor((asOfMs - ms) / 86400000));
      const bk = days <= 30 ? '0-30' : days <= 60 ? '31-60' : days <= 90 ? '61-90' : '+90';
      n++;
      if (st.includes('قبض') || /receivable|مدين/i.test(st)) recv[bk] += (inflow(r) || outflow(r));
      else pay[bk] += (outflow(r) || inflow(r));
    });
    const body = AGE_BUCKETS.map(b => [esc(b + ' يوم'), esc(fmt(recv[b])), esc(fmt(pay[b])), '<b>' + esc(fmt(recv[b] + pay[b])) + '</b>']);
    body.push(['<b>الإجمالي</b>',
      '<b>' + esc(fmt(AGE_BUCKETS.reduce((s, b) => s + recv[b], 0))) + '</b>',
      '<b>' + esc(fmt(AGE_BUCKETS.reduce((s, b) => s + pay[b], 0))) + '</b>',
      '<b>' + esc(fmt(AGE_BUCKETS.reduce((s, b) => s + recv[b] + pay[b], 0))) + '</b>']);
    $('ag-result').innerHTML = table(['الفئة العمرية', 'ذمم مدينة (مستحق قبض)', 'ذمم دائنة (مستحق دفع)', 'الإجمالي'], body);
    setStatus('ag-status', n ? n.toLocaleString('en-US') + ' حركة مستحقة حتى ' + asOf : 'لا توجد حركات بحالة "مستحق قبض" أو "مستحق دفع" في البيانات الحالية.', n ? 'ok' : 'error');
  }

  // ---------- 5) كشف الحركات الشاذة ----------
  function computeAnomalies(list) {
    const out = [];
    if (!Array.isArray(list) || !list.length) return out;
    const keyOf = r => [first(r, ['رقم السند', 'voucher_no']), first(r, ['اسم الفرع', 'الفرع']), first(r, ['تسلسل الفرع']), dateOf(r)].join('|');
    const keyCounts = new Map();
    list.forEach(r => { if (first(r, ['رقم السند', 'voucher_no'])) { const k = keyOf(r); keyCounts.set(k, (keyCounts.get(k) || 0) + 1); } });
    const amounts = [];
    list.forEach(r => [inflow(r), outflow(r)].forEach(v => { if (v > 0) amounts.push(v); }));
    amounts.sort((a, b) => a - b);
    const q = p => amounts.length ? amounts[Math.min(amounts.length - 1, Math.max(0, Math.floor(p * (amounts.length - 1))))] : 0;
    const q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1, highCut = q3 + 3 * iqr;
    const now = Date.parse(today() + 'T00:00:00Z');
    list.forEach((r, i) => {
      const reasons = [];
      const k = keyOf(r);
      if (first(r, ['رقم السند', 'voucher_no']) && (keyCounts.get(k) || 0) > 1) reasons.push('سند مكرر');
      const inv = inflow(r), outv = outflow(r), big = Math.max(inv, outv);
      if (inv < 0 || outv < 0) reasons.push('مبلغ سالب');
      else if (!inv && !outv) reasons.push('بدون مبلغ');
      if (big > 0 && iqr > 0 && big > highCut) reasons.push('مبلغ شاذ إحصائيًا');
      const d = dateOf(r);
      if (!d) reasons.push('بدون تاريخ');
      else if (Date.parse(d + 'T00:00:00Z') > now) reasons.push('تاريخ مستقبلي');
      if (!first(r, ['رقم السند', 'voucher_no'])) reasons.push('بدون رقم سند');
      if (!first(r, ['اسم الفرع', 'الفرع'])) reasons.push('بدون فرع');
      if (reasons.length) out.push({ row: i + 1, reasons, data: r });
    });
    return out;
  }
  function renderAnomalies() {
    const list = rows();
    const found = computeAnomalies(list);
    const byReason = {};
    found.forEach(a => a.reasons.forEach(x => { byReason[x] = (byReason[x] || 0) + 1; }));
    $('an-summary').innerHTML = chips([
      ['إجمالي الحركات', fmt(list.length)],
      ['حركات مشتبهة', fmt(found.length)],
      ...Object.entries(byReason).map(([k, v]) => [k, fmt(v)])
    ]);
    $('an-result').innerHTML = table(['#', 'التاريخ', 'الفرع', 'رقم السند', 'قبض', 'صرف', 'الأسباب'],
      found.slice(0, 500).map(a => [
        esc(fmt(a.row)), esc(dateOf(a.data) || '—'), esc(first(a.data, ['اسم الفرع', 'الفرع']) || '—'), esc(first(a.data, ['رقم السند']) || '—'),
        esc(fmt(inflow(a.data))), esc(fmt(outflow(a.data))), '<span style="color:#b45309;font-weight:700;">' + esc(a.reasons.join(' · ')) + '</span>'
      ]));
    setStatus('an-status', !list.length ? 'لا توجد بيانات. ارفع شيت أولًا.'
      : (found.length ? found.length.toLocaleString('en-US') + ' حركة مشتبهة من ' + list.length.toLocaleString('en-US') + (found.length > 500 ? ' (يُعرض أول 500)' : '')
        : 'مفيش شذوذ واضح في البيانات المعروضة'), 'ok');
  }

  // ---------- 6) مقارنة الشهور (MoM) ----------
  function monthSummary(list) {
    const map = new Map();
    (list || []).forEach(r => {
      const d = dateOf(r);
      if (!d) return;
      const ym = d.slice(0, 7);
      const item = map.get(ym) || { ym, count: 0, recv: 0, paid: 0 };
      item.count++; item.recv += inflow(r); item.paid += outflow(r);
      map.set(ym, item);
    });
    const months = [...map.values()].sort((a, b) => a.ym.localeCompare(b.ym));
    months.forEach((m, i) => {
      const prev = months[i - 1];
      m.net = m.recv - m.paid;
      m.recvPct = prev && prev.recv ? ((m.recv - prev.recv) / prev.recv) * 100 : null;
      m.paidPct = prev && prev.paid ? ((m.paid - prev.paid) / prev.paid) * 100 : null;
      m.netPct = prev && prev.net ? ((m.net - prev.net) / Math.abs(prev.net)) * 100 : null;
    });
    return months;
  }
  const pctCell = v => (v === null || v === undefined)
    ? '<span style="color:#94a3b8;">—</span>'
    : '<span style="color:' + (v >= 0 ? '#059669' : '#dc2626') + ';font-weight:700;">' + (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v).toFixed(1) + '%</span>';
  function renderMonthComparison() {
    const months = monthSummary(rows());
    $('mc-result').innerHTML = table(['الشهر', 'عدد الحركات', 'المقبوضات', 'التغير', 'المدفوعات', 'التغير', 'الصافي', 'التغير'],
      months.map(m => [esc(m.ym), esc(fmt(m.count)), esc(fmt(m.recv)), pctCell(m.recvPct), esc(fmt(m.paid)), pctCell(m.paidPct), esc(fmt(m.net)), pctCell(m.netPct)]));
    setStatus('mc-status', months.length ? months.length.toLocaleString('en-US') + ' شهر في البيانات المعروضة' : 'لا توجد بيانات. ارفع شيت أولًا.', months.length ? 'ok' : 'error');
  }

  // ---------- 7) إنتاجية الموظفين ----------
  function employeeSummary(list) {
    const map = new Map();
    (list || []).forEach(r => {
      const raw = first(r, ['أضيف بواسطة', 'الموظف', 'created_by']);
      const name = raw.split('SysVR')[0].trim() || 'غير محدد';
      const item = map.get(name) || { name, count: 0, recv: 0, paid: 0, days: new Set() };
      item.count++;
      item.recv += inflow(r);
      item.paid += outflow(r);
      const d = dateOf(r);
      if (d) item.days.add(d);
      map.set(name, item);
    });
    return [...map.values()]
      .map(x => ({ name: x.name, count: x.count, recv: x.recv, paid: x.paid, days: x.days.size, avg: x.days.size ? x.recv / x.days.size : 0 }))
      .sort((a, b) => b.recv - a.recv);
  }
  function renderEmployeeProductivity() {
    const list = employeeSummary(rows());
    $('ep-result').innerHTML = table(['الموظف', 'عدد الحركات', 'الأيام النشطة', 'إجمالي قبض', 'إجمالي صرف', 'متوسط القبض/يوم'], list.map(x => [
      esc(x.name), esc(fmt(x.count)), esc(fmt(x.days)), esc(fmt(x.recv)), esc(fmt(x.paid)), esc(fmt(x.avg))
    ]));
    setStatus('ep-status', list.length ? list.length.toLocaleString('en-US') + ' موظف' : 'لا توجد بيانات. ارفع شيت أولًا.', list.length ? 'ok' : 'error');
  }

  function open(id) {
    if (id === 'plate-profit') renderPlateProfit();
    else if (id === 'payment-mix') renderPaymentMix();
    else if (id === 'aging') { const el = $('ag-asof'); if (el && !el.value) el.value = today(); renderAging(); }
    else if (id === 'anomalies') renderAnomalies();
    else if (id === 'month-comparison') renderMonthComparison();
    else if (id === 'employee-productivity') renderEmployeeProductivity();
    else if (id === 'customer-statement' && ($('cs-query')?.value || '').trim()) renderCustomerStatement();
  }
  window.ExtraReports = { open, renderCustomerStatement, downloadCustomerStatement, renderPlateProfit, renderPaymentMix, renderAging, renderAnomalies, renderMonthComparison, renderEmployeeProductivity, _anomalies: computeAnomalies, _monthSummary: monthSummary, _employees: employeeSummary };
})();
