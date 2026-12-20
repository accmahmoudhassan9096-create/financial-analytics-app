/* reports-email.js — المرحلة 2D: إرسال التقارير بالبريد
 *
 * وحدة مستقلة دفاعية تُحمَّل أخيرًا (بعد executive-report.js).
 * - تحقن زر «إرسال بالبريد» في: التقرير التنفيذي، والتقارير المالية، وميزان المراجعة.
 * - تبني بريد HTML عربي RTL من محتوى القسم الحالي (ملخص KPI + أهم الجداول).
 * - ترسل عبر Supabase Edge Function «send-report» (Resend).
 * - إن لم تكن الدالة/المفاتيح منشورة بعد، تعرض إشعار إعداد واضحًا — ولا تدّعي نجاحًا أبدًا.
 * - لا تعتمد على أي متغير داخلي إلا عبر قراءات محمية بـ try/catch.
 */
(function () {
  'use strict';

  var DEFAULT_RECIPIENT = 'acc.mahmoud.hassan9096@gmail.com';
  var FUNCTION_NAME = 'send-report';
  var MAX_KPIS = 8;
  var MAX_TABLES = 2;
  var MAX_TABLE_ROWS = 12;
  var MAX_TABLE_COLS = 6;
  var SEND_TIMEOUT_MS = 20000;

  /* ---------- أدوات عامة ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function textOf(el) {
    return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }
  function $(sel, root) {
    try { return (root || document).querySelector(sel); } catch (e) { return null; }
  }
  function $all(sel, root) {
    try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; }
  }
  function isEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
  }
  function todayISO() {
    try { return new Date().toISOString().slice(0, 10); } catch (e) { return ''; }
  }
  function el(tag, cssText, text) {
    var n = document.createElement(tag);
    if (cssText) n.style.cssText = cssText;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---------- قائمة المستخدمين (مصدر المستلمين) ---------- */
  function getUsersList() {
    var list = [];
    try {
      if (typeof currentUsersList !== 'undefined' && Array.isArray(currentUsersList)) list = currentUsersList;
    } catch (e) { /* core.js لم يُحمَّل بعد — نتابع للبدائل */ }
    if (!list.length) {
      try { if (window.currentUsersList && Array.isArray(window.currentUsersList)) list = window.currentUsersList; } catch (e) {}
    }
    if (!list.length) {
      try {
        var raw = localStorage.getItem('fa_users_list');
        var parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed)) list = parsed;
      } catch (e) {}
    }
    if (!list.length) {
      try {
        var cu = (typeof getActiveSessionUser === 'function') ? getActiveSessionUser() : null;
        if (cu && cu.email) list = [{ name: cu.name || '', email: cu.email, role: cu.role || '' }];
      } catch (e) {}
    }
    if (!list.length) {
      // احتياطي أخير: المستخدمون التجريبيون الأربعة المعرّفون في core.js.
      list = [
        { name: 'محمود حسن', username: 'admin', email: 'admin@platform.com', role: 'admin' },
        { name: 'سارة العتيبي', username: 'sarah', email: 'sarah.auditor@platform.com', role: 'auditor' },
        { name: 'خالد المطيري', username: 'khalid', email: 'khalid.ops@platform.com', role: 'operations' },
        { name: 'فهد الشمري', username: 'fahad', email: 'fahad.branch@platform.com', role: 'viewer' }
      ];
    }
    return list.filter(function (u) { return u && (u.email || u.name || u.username); }).map(function (u) {
      return {
        name: u.name || u.username || '',
        username: u.username || '',
        email: (u.email || '').trim(),
        role: u.role || ''
      };
    });
  }

  /* ---------- القسم الحالي وحصاد محتواه ---------- */
  var SECTION_TITLES = {
    'exec-report': 'التقرير التنفيذي الشامل',
    'reports': 'التقارير المالية',
    'trial-balance': 'ميزان المراجعة'
  };

  function currentSectionId() {
    var hash = (location.hash || '').replace(/^#\/?/, '');
    if (SECTION_TITLES[hash]) return hash;
    var ids = Object.keys(SECTION_TITLES);
    for (var i = 0; i < ids.length; i++) {
      var sec = document.getElementById('section-' + ids[i]);
      if (sec && sec.style.display !== 'none') return ids[i];
    }
    return 'exec-report';
  }

  function harvestKpis(section) {
    var out = [];
    var cards = $all('.kpi-card, .stat-card, .metric-card, .fmr-card, .opp-kpi-card', section);
    for (var i = 0; i < cards.length && out.length < MAX_KPIS; i++) {
      var card = cards[i];
      var label = textOf($('.kpi-title, .kpi-label, .stat-label, .card-label, h3, h4', card));
      var value = textOf($('.kpi-value, .stat-value, .kpi-number, .big-number', card));
      if (!label || !value) {
        var leaves = $all('div, span, strong, b', card).filter(function (n) {
          return !n.children.length && textOf(n);
        }).map(textOf);
        if (!label) label = leaves[0] || '';
        if (!value) value = leaves[1] || '';
      }
      if (label || value) out.push({ label: label, value: value });
    }
    return out;
  }

  function harvestTables(section) {
    var out = [];
    var tables = $all('table', section);
    for (var t = 0; t < tables.length && out.length < MAX_TABLES; t++) {
      var table = tables[t];
      var rows = $all('tbody tr', table);
      if (!rows.length) rows = $all('tr', table).slice(1);
      if (!rows.length) continue;
      var headers = $all('thead th', table).map(textOf).filter(Boolean);
      if (!headers.length) {
        var firstRow = $all('tr', table)[0];
        if (firstRow) headers = $all('th, td', firstRow).map(textOf).filter(Boolean);
      }
      var bodyRows = [];
      for (var r = 0; r < rows.length && bodyRows.length < MAX_TABLE_ROWS; r++) {
        var cells = $all('td, th', rows[r]).slice(0, MAX_TABLE_COLS).map(textOf);
        if (cells.some(Boolean)) bodyRows.push(cells);
      }
      if (!bodyRows.length) continue;
      var caption = '';
      var cap = $('caption', table);
      if (cap) caption = textOf(cap);
      if (!caption && table.parentElement) caption = textOf($('h2, h3, h4', table.parentElement));
      out.push({ caption: caption, headers: headers, rows: bodyRows });
    }
    return out;
  }

  function harvestReport(sectionId) {
    var section = document.getElementById('section-' + sectionId);
    return {
      sectionId: sectionId,
      title: SECTION_TITLES[sectionId] || 'تقرير المنصة',
      date: todayISO(),
      kpis: section ? harvestKpis(section) : [],
      tables: section ? harvestTables(section) : []
    };
  }

  /* ---------- بناء بريد HTML (RTL، أخضر مائي، أنماط مضمّنة) ---------- */
  function buildEmailHtml(report) {
    var kpiHtml = '';
    if (report.kpis.length) {
      var kpiRows = report.kpis.map(function (k) {
        return '<tr>'
          + '<td style="padding:10px 12px;border-bottom:1px solid #e2ebeb;font-size:13px;color:#47626e;">' + esc(k.label) + '</td>'
          + '<td style="padding:10px 12px;border-bottom:1px solid #e2ebeb;font-size:15px;font-weight:800;color:#0b2b3a;text-align:left;direction:ltr;">' + esc(k.value) + '</td>'
          + '</tr>';
      }).join('');
      kpiHtml = '<h2 style="font-size:15px;color:#0b2b3a;margin:4px 0 8px;">ملخص المؤشرات</h2>'
        + '<table dir="rtl" style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #e2ebeb;">'
        + '<tbody>' + kpiRows + '</tbody></table>';
    }
    var tablesHtml = report.tables.map(function (t) {
      var head = '';
      if (t.headers.length) {
        head = '<thead><tr>' + t.headers.map(function (h) {
          return '<th style="padding:9px 10px;background:#0da678;color:#ffffff;font-size:12px;text-align:right;border:1px solid #0da678;">' + esc(h) + '</th>';
        }).join('') + '</tr></thead>';
      }
      var body = '<tbody>' + t.rows.map(function (row, ri) {
        var bg = (ri % 2 === 1) ? '#f2f8f7' : '#ffffff';
        return '<tr>' + row.map(function (c) {
          return '<td style="padding:8px 10px;font-size:12px;color:#47626e;border:1px solid #e2ebeb;background:' + bg + ';">' + esc(c) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody>';
      return '<h2 style="font-size:15px;color:#0b2b3a;margin:18px 0 8px;">' + esc(t.caption || 'جدول') + '</h2>'
        + '<table dir="rtl" style="width:100%;border-collapse:collapse;">' + head + body + '</table>';
    }).join('');
    var emptyNote = '';
    if (!report.kpis.length && !report.tables.length) {
      emptyNote = '<p style="font-size:13px;color:#7d97a1;">لا توجد بيانات ظاهرة في هذا التقرير حاليًا — يُرسل هذا البريد بعنوان التقرير وتاريخه فقط.</p>';
    }
    return '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'
      + esc(report.title) + '</title></head>'
      + '<body style="margin:0;padding:0;background:#eef3f2;font-family:Tahoma,Arial,sans-serif;color:#47626e;">'
      + '<div style="max-width:640px;margin:0 auto;padding:24px 16px;">'
      + '<div style="background:#0da678;color:#ffffff;border-radius:16px 16px 0 0;padding:20px 22px;">'
      + '<div style="font-size:20px;font-weight:800;">' + esc(report.title) + '</div>'
      + '<div style="font-size:13px;opacity:.92;margin-top:4px;">منصة التحليل المالي — ' + esc(report.date) + '</div>'
      + '</div>'
      + '<div style="background:#ffffff;border:1px solid #e2ebeb;border-top:none;border-radius:0 0 16px 16px;padding:20px 22px;">'
      + kpiHtml + tablesHtml + emptyNote
      + '</div>'
      + '<p style="font-size:11px;color:#7d97a1;text-align:center;margin-top:14px;">أُرسل هذا التقرير من منصة التحليل المالي.</p>'
      + '</div></body></html>';
  }

  /* ---------- عميل Supabase والإرسال (لا نجاح مزيف أبدًا) ---------- */
  function getSupabaseClient() {
    try {
      if (typeof supabaseClient !== 'undefined' && supabaseClient && supabaseClient.functions) return supabaseClient;
    } catch (e) { /* لا يوجد عميل عام — نتابع */ }
    try {
      if (window.supabaseClient && window.supabaseClient.functions) return window.supabaseClient;
    } catch (e) {}
    try {
      var url = localStorage.getItem('sb_project_url');
      var key = localStorage.getItem('sb_anon_key');
      if (url && key && window.supabase && typeof window.supabase.createClient === 'function') {
        return window.supabase.createClient(url, key);
      }
    } catch (e) {}
    return null;
  }

  function sendReportEmail(to, subject, html) {
    var client = getSupabaseClient();
    if (!client || !client.functions || typeof client.functions.invoke !== 'function') {
      return Promise.resolve({ ok: false, reason: 'not_configured', detail: 'لا يوجد عميل Supabase متاح في هذه الصفحة.' });
    }
    var invoked;
    try {
      invoked = client.functions.invoke(FUNCTION_NAME, { body: { to: to, subject: subject, html: html } });
    } catch (e) {
      return Promise.resolve({ ok: false, reason: 'invoke_failed', detail: String((e && e.message) || e) });
    }
    var timeout = new Promise(function (resolve) {
      setTimeout(function () {
        resolve({ ok: false, reason: 'timeout', detail: 'انتهت المهلة أثناء انتظار دالة Supabase.' });
      }, SEND_TIMEOUT_MS);
    });
    var attempt = Promise.resolve(invoked).then(function (res) {
      if (!res) return { ok: false, reason: 'invoke_failed', detail: 'لا توجد استجابة من الدالة.' };
      if (res.error) {
        return { ok: false, reason: 'invoke_failed', detail: (res.error && res.error.message) || String(res.error) };
      }
      if (res.data && res.data.ok) return { ok: true, id: res.data.id || null };
      var detail = (res.data && (res.data.error || res.data.message)) || 'رفضت الدالة الطلب.';
      return { ok: false, reason: 'not_configured', detail: String(detail) };
    }).catch(function (e) {
      return { ok: false, reason: 'invoke_failed', detail: String((e && e.message) || e) };
    });
    return Promise.race([attempt, timeout]);
  }

  /* ---------- الحوار ---------- */
  var dialog = null;
  var currentReport = null;
  var usersCache = null;

  function currentMode() {
    if (!dialog) return 'default';
    var checked = $('input[name="email-recipient"]:checked', dialog.panel);
    return checked ? checked.value : 'default';
  }

  function resolveRecipient() {
    var mode = currentMode();
    if (mode === 'default') return DEFAULT_RECIPIENT;
    if (mode === 'custom') return dialog.customInput.value.trim();
    var sel = dialog.userSelect.value || '';
    var user = (usersCache || []).filter(function (u) { return u.email === sel || ('no-email:' + u.username) === sel; })[0];
    if (user && user.email) return user.email;
    var typed = dialog.customInput.value.trim();
    if (typed) return typed;
    return '';
  }

  function setStatus(kind, text) {
    var box = dialog.statusBox;
    box.style.display = 'block';
    box.textContent = '';
    if (kind === 'success') {
      box.style.background = '#e9f6f1';
      box.style.border = '1px solid #0da678';
      box.style.color = '#0b2b3a';
      box.textContent = text;
    } else if (kind === 'error') {
      box.style.background = '#fdecec';
      box.style.border = '1px solid #df5b5b';
      box.style.color = '#7a1f1f';
      box.textContent = text;
    } else {
      box.style.background = '#eef3f2';
      box.style.border = '1px solid #d7e3e3';
      box.style.color = '#47626e';
      box.textContent = text;
    }
  }

  function showSetupNotice(detail) {
    var box = dialog.statusBox;
    box.style.display = 'block';
    box.style.background = '#fdf3e0';
    box.style.border = '1px solid #e9a13b';
    box.style.color = '#5c3d05';
    box.textContent = '';
    box.appendChild(el('strong', 'display:block;font-size:.88rem;margin-bottom:4px;', 'تعذّر الإرسال — إعداد لمرة واحدة مطلوب'));
    box.appendChild(el('p', 'margin:0 0 8px;font-size:.83rem;line-height:1.7;', 'لم تُنشر دالة Supabase «send-report» بعد، أو لم تُضف مفاتيح Resend. لم يُرسَل أي بريد.'));
    var steps = el('ol', 'margin:0 0 4px;padding-right:18px;font-size:.83rem;line-height:1.8;');
    steps.appendChild(el('li', '', 'أنشئ حسابًا مجانيًا في Resend واحصل على مفتاح API.'));
    steps.appendChild(el('li', '', 'انشر الدالة من المستودع: supabase functions deploy send-report'));
    steps.appendChild(el('li', '', 'أضف المفتاحين في لوحة Supabase (Edge Functions ← Secrets): RESEND_API_KEY و REPORT_FROM_EMAIL'));
    box.appendChild(steps);
    if (detail) {
      box.appendChild(el('div', 'margin-top:6px;font-size:.75rem;color:#7d5a10;word-break:break-word;', 'تفاصيل الخطأ: ' + detail));
    }
  }

  function buildDialog() {
    var overlay = el('div', 'position:fixed;inset:0;background:rgba(6,42,63,.55);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;z-index:9999;padding:16px;box-sizing:border-box;');
    overlay.id = 'email-report-overlay';
    overlay.setAttribute('dir', 'rtl');
    var panel = el('div', 'background:#ffffff;border-radius:18px;max-width:560px;width:100%;max-height:90vh;overflow:auto;padding:22px;box-shadow:0 24px 60px rgba(6,42,63,.35);box-sizing:border-box;color:#0b2b3a;');
    overlay.appendChild(panel);

    var header = el('div', 'display:flex;align-items:flex-start;justify-content:space-between;gap:12px;');
    var titleWrap = el('div', '');
    titleWrap.appendChild(el('h3', 'margin:0;font-size:1.15rem;font-weight:800;color:#0b2b3a;', 'إرسال التقرير بالبريد'));
    var subtitle = el('p', 'margin:6px 0 0;font-size:.82rem;color:#7d97a1;');
    titleWrap.appendChild(subtitle);
    var closeBtn = el('button', 'border:1px solid #e2ebeb;background:#ffffff;border-radius:10px;width:34px;height:34px;cursor:pointer;color:#47626e;font-size:.9rem;flex:0 0 auto;');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'إغلاق');
    closeBtn.addEventListener('click', closeDialog);
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    var summary = el('p', 'margin:14px 0 0;font-size:.83rem;color:#47626e;background:#eef3f2;border:1px solid #e2ebeb;border-radius:12px;padding:10px 12px;line-height:1.7;');
    panel.appendChild(summary);

    var options = el('div', 'display:flex;flex-direction:column;gap:10px;margin-top:14px;');
    panel.appendChild(options);

    function optionRow(value, labelText, noteText) {
      var row = el('label', 'display:flex;align-items:center;gap:8px;border:1px solid #e2ebeb;border-radius:12px;padding:10px 12px;cursor:pointer;font-size:.88rem;color:#0b2b3a;');
      var radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'email-recipient';
      radio.value = value;
      if (value === 'default') radio.checked = true;
      row.appendChild(radio);
      row.appendChild(el('span', 'font-weight:700;', labelText));
      if (noteText) row.appendChild(el('span', 'color:#7d97a1;font-size:.8rem;direction:ltr;', noteText));
      radio.addEventListener('change', syncOptionControls);
      return { row: row, radio: radio };
    }

    var optDefault = optionRow('default', 'البريد الافتراضي', DEFAULT_RECIPIENT);
    options.appendChild(optDefault.row);

    var optUser = optionRow('user', 'مستخدم من قائمة المستخدمين', '');
    options.appendChild(optUser.row);
    var userSelect = document.createElement('select');
    userSelect.style.cssText = 'width:100%;padding:8px 10px;border:1px solid #d7e3e3;border-radius:10px;font-size:.85rem;color:#0b2b3a;background:#ffffff;box-sizing:border-box;';
    usersCache = getUsersList();
    usersCache.forEach(function (u) {
      var opt = document.createElement('option');
      opt.value = u.email ? u.email : ('no-email:' + u.username);
      opt.textContent = u.name + (u.email ? ' — ' + u.email : ' (لا يوجد بريد مسجّل)');
      userSelect.appendChild(opt);
    });
    options.appendChild(userSelect);
    var userHint = el('p', 'display:none;margin:-4px 0 0;font-size:.78rem;color:#b45309;', 'لا يوجد بريد إلكتروني مسجّل لهذا المستخدم — اكتب العنوان في حقل «عنوان آخر» أدناه.');
    options.appendChild(userHint);

    var optCustom = optionRow('custom', 'عنوان آخر', '');
    options.appendChild(optCustom.row);
    var customInput = document.createElement('input');
    customInput.type = 'email';
    customInput.dir = 'ltr';
    customInput.placeholder = 'name@example.com';
    customInput.style.cssText = 'width:100%;padding:8px 10px;border:1px solid #d7e3e3;border-radius:10px;font-size:.85rem;color:#0b2b3a;background:#ffffff;box-sizing:border-box;';
    options.appendChild(customInput);

    function syncOptionControls() {
      var mode = currentMode();
      userSelect.disabled = (mode !== 'user');
      customInput.disabled = (mode !== 'custom');
      userSelect.style.opacity = (mode === 'user') ? '1' : '.55';
      customInput.style.opacity = (mode === 'custom') ? '1' : '.55';
      var sel = userSelect.value || '';
      var chosen = (usersCache || []).filter(function (u) { return u.email === sel || ('no-email:' + u.username) === sel; })[0];
      userHint.style.display = (mode === 'user' && chosen && !chosen.email) ? 'block' : 'none';
      [optDefault.row, optUser.row, optCustom.row].forEach(function (r) { r.style.borderColor = '#e2ebeb'; });
      if (mode === 'default') optDefault.row.style.borderColor = '#0da678';
      if (mode === 'user') optUser.row.style.borderColor = '#0da678';
      if (mode === 'custom') optCustom.row.style.borderColor = '#0da678';
    }
    userSelect.addEventListener('change', syncOptionControls);
    customInput.addEventListener('input', function () {
      if (currentMode() !== 'custom') { optCustom.radio.checked = true; syncOptionControls(); }
    });

    var statusBox = el('div', 'display:none;margin-top:14px;padding:12px;border-radius:12px;font-size:.83rem;line-height:1.7;');
    panel.appendChild(statusBox);

    var actions = el('div', 'display:flex;gap:8px;justify-content:flex-start;margin-top:16px;');
    var sendBtn = el('button', 'padding:9px 18px;font-size:.88rem;font-weight:700;color:#ffffff;background:linear-gradient(135deg,#0da678 0%,#0b8562 100%);border:none;border-radius:12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;');
    sendBtn.type = 'button';
    sendBtn.textContent = 'إرسال';
    var cancelBtn = el('button', 'padding:9px 18px;font-size:.88rem;font-weight:700;color:#47626e;background:#ffffff;border:1px solid #d7e3e3;border-radius:12px;cursor:pointer;');
    cancelBtn.type = 'button';
    cancelBtn.textContent = 'إلغاء';
    cancelBtn.addEventListener('click', closeDialog);
    actions.appendChild(sendBtn);
    actions.appendChild(cancelBtn);
    panel.appendChild(actions);

    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeDialog(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.style.display === 'flex') closeDialog();
    });

    sendBtn.addEventListener('click', function () {
      var to = resolveRecipient();
      if (!to) {
        setStatus('error', 'اختر مستخدمًا له بريد مسجّل، أو اكتب عنوانًا في حقل «عنوان آخر».');
        return;
      }
      if (!isEmail(to)) {
        setStatus('error', 'أدخل عنوان بريد صحيحًا.');
        return;
      }
      sendBtn.disabled = true;
      sendBtn.style.opacity = '.6';
      setStatus('info', 'جارٍ إرسال التقرير…');
      var subject = currentReport.title + ' — ' + currentReport.date;
      var html = buildEmailHtml(currentReport);
      sendReportEmail(to, subject, html).then(function (res) {
        sendBtn.disabled = false;
        sendBtn.style.opacity = '1';
        if (res.ok) {
          setStatus('success', 'تم إرسال التقرير إلى ' + to + ' بنجاح.' + (res.id ? ' (معرّف الرسالة: ' + res.id + ')' : ''));
        } else {
          showSetupNotice(res.detail || '');
        }
      }).catch(function (err) {
        sendBtn.disabled = false;
        sendBtn.style.opacity = '1';
        showSetupNotice(String((err && err.message) || err));
      });
    });

    document.body.appendChild(overlay);
    dialog = {
      overlay: overlay,
      panel: panel,
      subtitle: subtitle,
      summary: summary,
      userSelect: userSelect,
      customInput: customInput,
      statusBox: statusBox,
      sendBtn: sendBtn,
      sync: syncOptionControls
    };
    syncOptionControls();
  }

  function updateDialogForReport() {
    dialog.subtitle.textContent = 'التقرير: ' + currentReport.title + ' — التاريخ: ' + currentReport.date;
    if (currentReport.kpis.length || currentReport.tables.length) {
      dialog.summary.textContent = 'سيتضمن البريد ملخص المؤشرات (' + currentReport.kpis.length + ') وأهم الجداول (' + currentReport.tables.length + ').';
    } else {
      dialog.summary.textContent = 'لا توجد بيانات ظاهرة في هذا التقرير حاليًا — سيُرسل عنوان التقرير وتاريخه فقط.';
    }
    dialog.statusBox.style.display = 'none';
    dialog.statusBox.textContent = '';
    dialog.sendBtn.disabled = false;
    dialog.sendBtn.style.opacity = '1';
    var def = $('input[name="email-recipient"][value="default"]', dialog.panel);
    if (def) def.checked = true;
    dialog.customInput.value = '';
    dialog.sync();
  }

  function openEmailReportDialog(sectionId) {
    var id = SECTION_TITLES[sectionId] ? sectionId : currentSectionId();
    currentReport = harvestReport(id);
    if (!dialog) buildDialog();
    updateDialogForReport();
    dialog.overlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  function closeDialog() {
    if (!dialog) return;
    dialog.overlay.style.display = 'none';
    document.body.style.overflow = '';
  }

  /* ---------- حقن أزرار «إرسال بالبريد» في التقارير ---------- */
  function makeMailButton(sectionId, fullWidth) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-glow';
    btn.setAttribute('data-email-report-btn', sectionId);
    btn.style.cssText = 'padding:6px 14px;font-size:0.78rem;background:linear-gradient(135deg,#0da678 0%,#0b8562 100%);display:inline-flex;align-items:center;gap:6px;color:#ffffff;border:none;border-radius:12px;cursor:pointer;'
      + (fullWidth ? 'width:100%;justify-content:center;margin-top:8px;' : '');
    var icon = document.createElement('i');
    icon.className = 'fa-solid fa-envelope';
    var span = document.createElement('span');
    span.textContent = 'إرسال بالبريد';
    btn.appendChild(icon);
    btn.appendChild(span);
    btn.addEventListener('click', function () { openEmailReportDialog(sectionId); });
    return btn;
  }

  function findButtonByText(root, text) {
    var btns = $all('button', root);
    for (var i = 0; i < btns.length; i++) {
      if (textOf(btns[i]).indexOf(text) !== -1) return btns[i];
    }
    return null;
  }

  function injectMailButtons() {
    try {
      var exec = document.getElementById('section-exec-report');
      if (exec && !$('[data-email-report-btn="exec-report"]', exec)) {
        var refreshBtn = findButtonByText(exec, 'تحديث التقرير');
        if (refreshBtn && refreshBtn.parentElement) {
          var wrap = el('div', 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;');
          refreshBtn.parentElement.insertBefore(wrap, refreshBtn);
          wrap.appendChild(refreshBtn);
          wrap.appendChild(makeMailButton('exec-report', false));
        }
      }
      var reports = document.getElementById('section-reports');
      if (reports && !$('[data-email-report-btn="reports"]', reports)) {
        var printBtn = null;
        $all('button', reports).forEach(function (b) {
          if (!printBtn && (b.getAttribute('onclick') || '').indexOf('generateDailyClosingPDF') !== -1) printBtn = b;
        });
        if (printBtn && printBtn.parentElement) {
          printBtn.parentElement.insertBefore(makeMailButton('reports', true), printBtn.nextSibling);
        }
      }
      var tb = document.getElementById('section-trial-balance');
      if (tb && !$('[data-email-report-btn="trial-balance"]', tb)) {
        var hubBtn = findButtonByText(tb, 'مركز البيانات والرفع');
        if (hubBtn && hubBtn.parentElement) {
          hubBtn.parentElement.insertBefore(makeMailButton('trial-balance', false), hubBtn.nextSibling);
        }
      }
    } catch (e) { /* الحقن دفاعي — أي خطأ هنا لا يكسر الصفحة */ }
  }

  function init() {
    injectMailButtons();
    setTimeout(injectMailButtons, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.openEmailReportDialog = openEmailReportDialog;
  window.__emailReports = {
    harvestReport: harvestReport,
    buildEmailHtml: buildEmailHtml,
    getUsersList: getUsersList,
    sendReportEmail: sendReportEmail
  };
})();
