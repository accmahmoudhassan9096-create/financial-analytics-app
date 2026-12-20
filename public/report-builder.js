/* Custom report builder over the active dataset. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const first = (r, keys) => { for (const k of keys) { const v = r?.[k]; if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim(); } return ''; };
  const num = v => { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
  const inflow = r => num(r?.['قبض'] ?? r?.['القبض']);
  const outflow = r => num(r?.['صرف'] ?? r?.['الصرف']);
  const dateOf = r => { try { const d = typeof extractRowDate === 'function' ? extractRowDate(r) : null; return d && d.fullDate ? d.fullDate : ''; } catch (_) { return ''; } };
  const rows = () => (typeof getActiveDataset === 'function' ? getActiveDataset() : (window.globalData || [])) || [];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const fmt = n => nf.format(Number.isFinite(n) ? n : 0);
  const SAVED_KEY = 'fa_saved_custom_reports';

  const COLUMNS = [
    { id: 'date', label: 'التاريخ', get: r => dateOf(r) },
    { id: 'branch', label: 'الفرع', get: r => first(r, ['اسم الفرع', 'الفرع']) },
    { id: 'voucher', label: 'رقم السند', get: r => first(r, ['رقم السند']) },
    { id: 'action', label: 'نوع الحركة', get: r => first(r, ['نوع الحركة']) },
    { id: 'payment', label: 'طريقة الدفع', get: r => first(r, ['طريقة الدفع']) },
    { id: 'plate', label: 'اللوحة', get: r => first(r, ['رقم اللوحة', 'اللوحة']) },
    { id: 'customer', label: 'العميل', get: r => first(r, ['اسم العميل', 'العميل']) },
    { id: 'employee', label: 'الموظف', get: r => first(r, ['أضيف بواسطة']) },
    { id: 'inflow', label: 'قبض', get: r => inflow(r), money: true },
    { id: 'outflow', label: 'صرف', get: r => outflow(r), money: true }
  ];
  const DEFAULT_COLUMNS = ['date', 'branch', 'voucher', 'action', 'inflow', 'outflow'];
  let lastResult = [];

  function readConfig() {
    return {
      from: $('rb-from')?.value || '',
      to: $('rb-to')?.value || '',
      branch: $('rb-branch')?.value || '',
      action: $('rb-action')?.value || '',
      payment: $('rb-payment')?.value || '',
      q: ($('rb-search')?.value || '').trim().toLowerCase(),
      columns: [...document.querySelectorAll('[data-rb-col]:checked')].map(el => el.dataset.rbCol)
    };
  }

  function filterRows(list, cfg) {
    return (list || []).filter(r => {
      if (cfg.from || cfg.to) {
        const d = dateOf(r);
        if (!d) return false;
        if (cfg.from && d < cfg.from) return false;
        if (cfg.to && d > cfg.to) return false;
      }
      if (cfg.branch && first(r, ['اسم الفرع', 'الفرع']) !== cfg.branch) return false;
      if (cfg.action && first(r, ['نوع الحركة']) !== cfg.action) return false;
      if (cfg.payment && first(r, ['طريقة الدفع']) !== cfg.payment) return false;
      if (cfg.q) {
        let hit = false;
        for (const k in r) {
          if (k === '_parsedDate' || k === '_preParsed') continue;
          if (String(r[k] ?? '').toLowerCase().includes(cfg.q)) { hit = true; break; }
        }
        if (!hit) return false;
      }
      return true;
    });
  }

  function summaryOf(list) {
    const sum = (list || []).reduce((s, r) => { s.count++; s.inflow += inflow(r); s.outflow += outflow(r); return s; }, { count: 0, inflow: 0, outflow: 0 });
    sum.net = sum.inflow - sum.outflow;
    return sum;
  }

  const chips = pairs => '<div style="display:flex;flex-wrap:wrap;gap:10px;margin:10px 0;">' +
    pairs.map(([l, v]) => '<div style="padding:8px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;"><b>' + esc(l) + ':</b> ' + esc(v) + '</div>').join('') + '</div>';

  function selectedColumns(cfg) {
    const ids = cfg.columns && cfg.columns.length ? cfg.columns : DEFAULT_COLUMNS;
    return COLUMNS.filter(c => ids.includes(c.id));
  }

  function renderColumns(selected) {
    const host = $('rb-columns');
    if (!host) return;
    host.replaceChildren();
    COLUMNS.forEach(c => {
      const label = document.createElement('label');
      label.style.cssText = 'display:inline-flex;align-items:center;gap:6px;font-size:0.8rem;font-weight:700;color:#475569;padding:6px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;cursor:pointer;';
      const chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.dataset.rbCol = c.id;
      chk.checked = (selected || DEFAULT_COLUMNS).includes(c.id);
      const span = document.createElement('span');
      span.textContent = c.label;
      label.append(chk, span);
      host.appendChild(label);
    });
  }

  function setStatus(text, kind) {
    const el = $('rb-status');
    if (!el) return;
    el.textContent = text;
    el.style.color = kind === 'error' ? '#dc2626' : kind === 'ok' ? '#047857' : '#64748b';
  }

  function run() {
    const cfg = readConfig();
    const cols = selectedColumns(cfg);
    if (!cols.length) { setStatus('اختر عمود واحد على الأقل.', 'error'); return; }
    const filtered = filterRows(rows(), cfg);
    lastResult = filtered;
    const sum = summaryOf(filtered);
    const summaryHost = $('rb-summary');
    if (summaryHost) summaryHost.innerHTML = chips([['عدد الصفوف', fmt(sum.count)], ['إجمالي قبض', fmt(sum.inflow)], ['إجمالي صرف', fmt(sum.outflow)], ['الصافي', fmt(sum.net)]]);
    const result = $('rb-result');
    if (result) {
      const head = cols.map(c => '<th style="padding:8px;text-align:right;white-space:nowrap;">' + esc(c.label) + '</th>').join('');
      const body = filtered.slice(0, 300).map(r => '<tr style="border-bottom:1px solid #f1f5f9;">' + cols.map(c => {
        const v = c.get(r);
        return '<td style="padding:8px;white-space:nowrap;">' + (c.money ? esc(fmt(v)) : esc(v)) + '</td>';
      }).join('') + '</tr>').join('');
      result.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:0.8rem;"><thead><tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0;color:#475569;">' + head + '</tr></thead><tbody>' +
        (filtered.length ? body : '<tr><td colspan="' + cols.length + '" style="padding:14px;text-align:center;color:#64748b;">لا توجد صفوف مطابقة.</td></tr>') + '</tbody></table>' +
        (filtered.length > 300 ? '<p style="font-size:0.75rem;color:#64748b;margin-top:8px;">يُعرض أول 300 صف — التصدير بيشمل كل النتائج.</p>' : '');
    }
    setStatus(filtered.length ? (filtered.length.toLocaleString('en-US') + ' صف مطابق') : 'لا توجد صفوف مطابقة للفلاتر.', filtered.length ? 'ok' : undefined);
  }

  function exportRows(asExcel) {
    const cfg = readConfig();
    const cols = selectedColumns(cfg);
    if (!cols.length) { setStatus('اختر عمود واحد على الأقل.', 'error'); return; }
    if (!lastResult.length) { setStatus('اعمل معاينة الأول عشان يبقى فيه بيانات للتصدير.', 'error'); return; }
    const header = cols.map(c => c.label);
    const body = lastResult.map(r => cols.map(c => c.get(r)));
    const stamp = new Date().toISOString().slice(0, 10);
    if (asExcel) {
      const doExport = async () => {
        if (!window.XLSX) await ensureXLSX();
        const ws = XLSX.utils.aoa_to_sheet([header, ...body]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'تقرير مخصص');
        XLSX.writeFile(wb, 'custom-report-' + stamp + '.xlsx');
      };
      doExport().catch(() => setStatus('تعذر تصدير Excel.', 'error'));
      return;
    }
    const csv = '\uFEFF' + [header, ...body].map(row => row.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'custom-report-' + stamp + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getSaved() {
    try { const a = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; }
  }
  function setSaved(list) { try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch (_) {} }

  function saveCurrent() {
    const name = (prompt('اسم التقرير المحفوظ:') || '').trim();
    if (!name) return;
    const saved = getSaved();
    saved.unshift({ name, at: new Date().toISOString(), config: readConfig() });
    setSaved(saved.slice(0, 30));
    renderSaved();
    setStatus('تم حفظ التقرير: ' + name, 'ok');
  }

  function applySaved(item) {
    const c = item && item.config ? item.config : {};
    const set = (id, v) => { const el = $(id); if (el) el.value = v || ''; };
    set('rb-from', c.from); set('rb-to', c.to); set('rb-branch', c.branch); set('rb-action', c.action); set('rb-payment', c.payment); set('rb-search', c.q);
    renderColumns(c.columns);
    run();
  }

  function renderSaved() {
    const host = $('rb-saved');
    if (!host) return;
    const saved = getSaved();
    host.replaceChildren();
    if (!saved.length) { host.textContent = 'لا توجد تقارير محفوظة بعد.'; return; }
    saved.forEach((item, i) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;';
      const name = document.createElement('span');
      name.style.cssText = 'flex:1;font-weight:700;';
      name.textContent = item.name || ('تقرير ' + (i + 1));
      const meta = document.createElement('span');
      meta.style.cssText = 'color:#64748b;font-size:0.72rem;white-space:nowrap;';
      meta.textContent = item.at ? new Date(item.at).toLocaleString('ar-SA-u-nu-latn') : '';
      const openBtn = document.createElement('button');
      openBtn.type = 'button'; openBtn.className = 'ah-textbtn'; openBtn.textContent = 'فتح';
      openBtn.addEventListener('click', () => applySaved(item));
      const delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'ah-textbtn'; delBtn.textContent = 'حذف';
      delBtn.addEventListener('click', () => { const list = getSaved(); list.splice(i, 1); setSaved(list); renderSaved(); });
      row.append(name, meta, openBtn, delBtn);
      host.appendChild(row);
    });
  }

  function fillSelect(id, values) {
    const sel = $(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">الكل</option>' + [...new Set(values.filter(Boolean))].sort().map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join('');
    if (prev) sel.value = prev;
  }

  let selectsReady = false;
  function open(id) {
    if (id !== 'report-builder') return;
    if (!selectsReady) {
      const list = rows();
      fillSelect('rb-branch', list.map(r => first(r, ['اسم الفرع', 'الفرع'])));
      fillSelect('rb-action', list.map(r => first(r, ['نوع الحركة'])));
      fillSelect('rb-payment', list.map(r => first(r, ['طريقة الدفع'])));
      renderColumns(DEFAULT_COLUMNS);
      renderSaved();
      selectsReady = true;
    }
    run();
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('rb-run')?.addEventListener('click', run);
    $('rb-export-csv')?.addEventListener('click', () => exportRows(false));
    $('rb-export-excel')?.addEventListener('click', () => exportRows(true));
    $('rb-save')?.addEventListener('click', saveCurrent);
    $('rb-reset')?.addEventListener('click', () => {
      ['rb-from', 'rb-to', 'rb-branch', 'rb-action', 'rb-payment', 'rb-search'].forEach(id => { const el = $(id); if (el) el.value = ''; });
      renderColumns(DEFAULT_COLUMNS);
      lastResult = [];
      const result = $('rb-result'); if (result) result.innerHTML = '';
      const summary = $('rb-summary'); if (summary) summary.innerHTML = '';
      setStatus('—');
    });
  });

  window.ReportBuilder = { open, run, _filter: filterRows, _summary: summaryOf, _columns: COLUMNS };
})();
