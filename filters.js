  // filters.js — وحدة الفلاتر: الفلاتر العامة والإشعارات والتخزين المقطّع والأرشيف التراكمي (app.js 7608-9191).
// Filters module: global filters, notifications, chunked storage, cumulative archive. Source: app.js lines 7608-9191.
// ===================== UNIVERSAL GLOBAL FILTERS ENGINE (يعمل عبر كل التبويبات) =====================
  let isGlobalFilteringActive = false;

// Smart Date Parser handles ISO strings, dates with timestamps, slashes, etc.
  function extractRowDate(r) {
    if (!r || typeof r !== 'object') return null;
    if (r._parsedDate !== undefined) return r._parsedDate;

    const _store = (val) => {
      try { r._parsedDate = val; } catch(e) {}
      return val;
    };

    if (!r || typeof r !== 'object') return null;

    // Prioritized transaction date keys
    const priorityDateKeys = [
      'التاريخ والوقت', 'تاريخ الحركة', 'تاريخ السند', 'التاريخ', 'تاريخ العملية',
      'txn_date', 'date', 'datetime', 'trans_date', 'transaction_date',
      'تاريخ الإضافة', 'created_at', 'created'
    ];

    let dVal = null;
    for (const pk of priorityDateKeys) {
      if (r[pk] !== undefined && r[pk] !== null && String(r[pk]).trim() !== '' && String(r[pk]).trim() !== 'nan') {
        dVal = r[pk];
        break;
      }
    }

    // Fallback: check other date keys excluding update/modification timestamps
    if (dVal === undefined || dVal === null || String(dVal).trim() === '' || String(dVal).trim() === 'nan') {
      for (let k of Object.keys(r)) {
        if (/تاريخ|وقت|date|time/i.test(k) && !/تعديل|updated|modified/i.test(k)) {
          const v = r[k];
          if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim() !== 'nan') {
            dVal = v;
            break;
          }
        }
      }
    }

    // Fallback 2: check values directly for Date object, Excel serial number, or date string
    if (dVal === undefined || dVal === null || String(dVal).trim() === '' || String(dVal).trim() === 'nan') {
      for (let k of Object.keys(r)) {
        const v = r[k];
        if (v instanceof Date && !isNaN(v.getTime())) {
          dVal = v;
          break;
        }
        if (typeof v === 'number' && v > 30000 && v < 70000) {
          dVal = v;
          break;
        }
        const sVal = String(v || '').trim();
        if (/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}/.test(sVal) || /^\d{1,2}[-/]\d{1,2}$/.test(sVal)) {
          dVal = v;
          break;
        }
      }
    }

    if (dVal === undefined || dVal === null || String(dVal).trim() === '' || String(dVal).trim() === 'nan') return _store(null);

    // Case 1: Javascript Date object
    if (dVal instanceof Date && !isNaN(dVal.getTime())) {
      const y = String(dVal.getFullYear());
      const m = String(dVal.getMonth() + 1).padStart(2, '0');
      const d = String(dVal.getDate()).padStart(2, '0');
      return _store({ fullDate: `${y}-${m}-${d}`, yearMonth: `${y}-${m}`, year: y, month: m, day: d, rawDate: dVal });
    }

    // Case 2: Excel Serial Number (e.g. 46333)
    if (typeof dVal === 'number' || (/^\d{5}(\.\d+)?$/.test(String(dVal).trim()))) {
      const num = parseFloat(dVal);
      if (!isNaN(num) && num > 30000 && num < 70000) {
        const ms = Math.round((num - 25569) * 86400 * 1000);
        const dt = new Date(ms);
        if (!isNaN(dt.getTime())) {
          const y = String(dt.getUTCFullYear());
          const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
          const d = String(dt.getUTCDate()).padStart(2, '0');
          return _store({ fullDate: `${y}-${m}-${d}`, yearMonth: `${y}-${m}`, year: y, month: m, day: d, rawDate: dt });
        }
      }
    }

    const s = String(dVal).trim();

    // Case 3: YYYY-MM-DD or YYYY/MM/DD (with optional time or T)
    const ymd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (ymd) {
      const y = ymd[1];
      const m = ymd[2].padStart(2, '0');
      const d = ymd[3].padStart(2, '0');
      const dt = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
      return _store({ fullDate: `${y}-${m}-${d}`, yearMonth: `${y}-${m}`, year: y, month: m, day: d, rawDate: dt });
    }

    // Case 4: 2 digits, 2 digits, 4 digits (DD-MM-YYYY or MM-DD-YYYY)
    const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmy) {
      const p1 = parseInt(dmy[1], 10);
      const p2 = parseInt(dmy[2], 10);
      const y = dmy[3];
      let d, m;
      if (p1 > 12 && p2 <= 12) {
        d = String(p1).padStart(2, '0');
        m = String(p2).padStart(2, '0');
      } else if (p2 > 12 && p1 <= 12) {
        m = String(p1).padStart(2, '0');
        d = String(p2).padStart(2, '0');
      } else {
        d = String(p1).padStart(2, '0');
        m = String(p2).padStart(2, '0');
      }
      const dt = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
      return _store({ fullDate: `${y}-${m}-${d}`, yearMonth: `${y}-${m}`, year: y, month: m, day: d, rawDate: dt });
    }

    // Case 5: 2 digits, 2 digits, 2 digits (DD-MM-YY or MM-DD-YY)
    const dmyShort = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2})/);
    if (dmyShort) {
      const p1 = parseInt(dmyShort[1], 10);
      const p2 = parseInt(dmyShort[2], 10);
      let y = parseInt(dmyShort[3], 10);
      y = y < 50 ? 2000 + y : 1900 + y;
      let d, m;
      if (p1 > 12 && p2 <= 12) {
        d = String(p1).padStart(2, '0');
        m = String(p2).padStart(2, '0');
      } else if (p2 > 12 && p1 <= 12) {
        m = String(p1).padStart(2, '0');
        d = String(p2).padStart(2, '0');
      } else {
        d = String(p1).padStart(2, '0');
        m = String(p2).padStart(2, '0');
      }
      const dt = new Date(y, parseInt(m, 10) - 1, parseInt(d, 10));
      return _store({ fullDate: `${y}-${m}-${d}`, yearMonth: `${y}-${m}`, year: String(y), month: m, day: d, rawDate: dt });
    }

    // Case 6: DD-MM without year (e.g. '7-11' or '07/11')
    const dmOnly = s.match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (dmOnly) {
      const d = dmOnly[1].padStart(2, '0');
      const m = dmOnly[2].padStart(2, '0');
      const y = '2026';
      const dt = new Date(2026, parseInt(m, 10) - 1, parseInt(d, 10));
      return _store({ fullDate: `${y}-${m}-${d}`, yearMonth: `${y}-${m}`, year: y, month: m, day: d, rawDate: dt });
    }

    return _store(null);
  }

  // ===================== MODERN MULTI-SELECT SYSTEM ENGINE =====================
  const msFilterState = {
    month: [],
    day: [],
    branch: [],
    action: [],
    payment: [],
    employee: []
  };

  const msFilterOptions = {
    month: [],
    day: [],
    branch: [],
    action: [],
    payment: [],
    employee: []
  };

  const msDefaultLabels = {
    month: 'الشهور (الكل)',
    day: 'الأيام (الكل)',
    branch: 'الفروع (الكل)',
    action: 'نوع الحركة (الكل)',
    payment: 'وسائل الدفع (الكل)',
    employee: 'الموظفون (الكل)'
  };

  function toggleMultiSelectDropdown(type, event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    const menu = document.getElementById(`ms-menu-${type}`);
    const btn = document.getElementById(`ms-btn-${type}`);
    if (!menu || !btn) return;

    const isOpen = menu.style.display !== 'none';
    closeAllMultiSelectDropdowns();

    if (!isOpen) {
      menu.style.display = 'block';
      btn.classList.add('open');
      const searchInp = menu.querySelector('.ms-search-input');
      if (searchInp) {
        searchInp.value = '';
        filterMultiDropdownList(type, '');
        setTimeout(() => searchInp.focus(), 60);
      }
    }
  }

  function closeAllMultiSelectDropdowns() {
    document.querySelectorAll('.ms-dropdown-menu').forEach(m => m.style.display = 'none');
    document.querySelectorAll('.ms-dropdown-btn').forEach(b => b.classList.remove('open'));
  }

  // ===================== NOTIFICATIONS ENGINE =====================
  let systemNotifications = [
    {
      id: 'notif_archive_safe',
      title: 'الأرشيف على هذا الجهاز',
      message: 'قد يحفظ المتصفح نسخة محلية على هذا الجهاز. هذه النسخة ليست بديلاً عن قاعدة البيانات أو النسخة الاحتياطية.',
      time: 'منذ قليل',
      type: 'success',
      icon: 'fa-solid fa-database',
      read: false,
      actionName: 'فحص الأرشيف',
      actionFn: "showCumulativeArchiveStatus()"
    },
    {
      id: 'notif_multiselect_ready',
      title: 'ميزة جديدة: فلاتر متعددة ذكية',
      message: 'يمكنك الآن تصفية المنظومة باختيار عدة شهور، عدة أيام، عدة فروع، أو عدة موظفين معاً في نفس الوقت.',
      time: 'اليوم',
      type: 'feature',
      icon: 'fa-solid fa-sliders',
      read: false,
      actionName: 'تجربة الفلاتر',
      actionFn: "scrollToFilters()"
    },
    {
      id: 'notif_contracts_leaders',
      title: 'أبطال العقود بالفروع متوفرة الآن',
      message: 'تم تدشين مؤشرات الفروع الأكثر فتحاً للعقود الجديدة والأكثر تمديداً للعقود مع فلاتر تصفية سريعة بنقرة واحدة.',
      time: 'اليوم',
      type: 'warning',
      icon: 'fa-solid fa-trophy',
      read: false,
      actionName: 'عرض الفروع',
      actionFn: "switchSection('branches')"
    },
    {
      id: 'notif_supabase_cloud',
      title: 'المزامنة السحابية (Supabase)',
      message: 'قاعدة بيانات PostgreSQL السحابية جاهزة للربط لحفظ شيتات التأجير اليومية والوصول إليها من أي جهاز.',
      time: 'أمس',
      type: 'supabase',
      icon: 'fa-solid fa-cloud-arrow-up',
      read: false,
      actionName: 'إعدادات السحابة',
      actionFn: "openSupabaseModal()"
    }
  ];

  function toggleNotificationsPanel(event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    const panel = document.getElementById('notifications-panel');
    if (!panel) return;

    const isOpen = panel.style.display !== 'none';
    if (isOpen) {
      panel.style.display = 'none';
    } else {
      closeAllMultiSelectDropdowns();
      renderNotificationsUI();
      panel.style.display = 'flex';
    }
  }

  function closeNotificationsPanel() {
    const panel = document.getElementById('notifications-panel');
    if (panel) panel.style.display = 'none';
  }

  function renderNotificationsUI() {
    const list = document.getElementById('notif-items-list');
    const badge = document.getElementById('notif-unread-badge');
    const panelBadge = document.getElementById('notif-panel-badge');
    if (!list) return;

    const unreadCount = systemNotifications.filter(n => !n.read).length;

    // Update Badges
    if (badge) {
      if (unreadCount > 0) {
        badge.innerText = unreadCount;
        badge.style.display = 'flex';
      } else {
        badge.style.display = 'none';
      }
    }

    if (panelBadge) {
      panelBadge.innerText = unreadCount > 0 ? `${unreadCount} جديدة` : 'لا توجد جديدة';
      panelBadge.style.display = unreadCount > 0 ? 'inline-block' : 'none';
    }

    if (systemNotifications.length === 0) {
      list.innerHTML = `
        <div class="notif-empty-state">
          <i class="fa-regular fa-bell-slash notif-empty-icon"></i>
          <div class="notif-empty-text">لا توجد تنبيهات حالياً</div>
          <p style="font-size: 0.72rem; color: #94a3b8; margin-top: 4px;">كافة العمليات والإشعارات تمت معالجتها بسلاسة 👍</p>
        </div>
      `;
      return;
    }

    list.innerHTML = systemNotifications.map(n => {
      const iconClass = n.type === 'success' ? 'notif-icon-success' :
                        n.type === 'warning' ? 'notif-icon-warning' :
                        n.type === 'supabase' ? 'notif-icon-supabase' :
                        n.type === 'feature' ? 'notif-icon-feature' : 'notif-icon-info';

      const actionBtn = n.actionName ? `
        <button type="button" class="notif-action-pill" onclick="event.stopPropagation(); handleNotificationAction('${n.id}', '${n.actionFn}')">
          <span>${n.actionName}</span>
          <i class="fa-solid fa-arrow-left" style="font-size: 0.62rem;"></i>
        </button>
      ` : '';

      const unreadDot = !n.read ? '<span class="notif-unread-dot"></span>' : '';

      return `
        <div class="notif-item ${!n.read ? 'unread' : ''}" onclick="markNotificationAsRead('${n.id}')">
          <div class="notif-icon-box ${iconClass}">
            <i class="${n.icon}"></i>
          </div>
          <div class="notif-body">
            <div class="notif-title-row">
              <span class="notif-title">${n.title}</span>
              <span class="notif-time">${n.time}</span>
            </div>
            <div class="notif-desc">${n.message}</div>
            ${actionBtn}
          </div>
          ${unreadDot}
        </div>
      `;
    }).join('');
  }

  function markNotificationAsRead(id) {
    const notif = systemNotifications.find(n => n.id === id);
    if (notif) {
      notif.read = true;
      renderNotificationsUI();
    }
  }

  function markAllNotificationsAsRead() {
    systemNotifications.forEach(n => n.read = true);
    renderNotificationsUI();
    showToast('تم تحديد جميع التنبيهات كمقروءة', 'info');
  }

  function clearAllNotifications() {
    systemNotifications = [];
    renderNotificationsUI();
    showToast('تم مسح قائمة التنبيهات', 'info');
  }

  function handleNotificationAction(id, fnString) {
    markNotificationAsRead(id);
    closeNotificationsPanel();
    if (fnString) {
      try {
        eval(fnString);
      } catch (err) {
        console.error('Error executing notification action:', err);
      }
    }
  }

  function refreshNotificationsData() {
    if (typeof globalData !== 'undefined' && globalData.length > 0) {
      const txCount = globalData.length;
      if (!systemNotifications.some(n => n.id === 'notif_live_tx')) {
        systemNotifications.unshift({
          id: 'notif_live_tx',
          title: 'البيانات الحالية محملة بالكامل',
          message: `تم تحميل ${txCount} حركة مالية وتشغيلية في المنظومة وجاهزة للتحليل الفوري.`,
          time: 'الآن',
          type: 'info',
          icon: 'fa-solid fa-chart-line',
          read: false,
          actionName: 'لوحة القيادة',
          actionFn: "switchSection('dashboard')"
        });
      }
    }
    renderNotificationsUI();
    showToast('تم تحديث قائمة التنبيهات', 'success');
  }

  function scrollToFilters() {
    const el = document.getElementById('universal-filter-bar');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    switchSection('dashboard');
  }

  async function showCumulativeArchiveStatus() {
    const owner = getActiveSessionUser()?.id;
    if (!owner || !hasAnalyticsOwnerSession(owner)) return;
    const rows = await retrieveCumulativeTransactions();
    if (!hasAnalyticsOwnerSession(owner)) return;
    showToast(rows?.length ? `أرشيف الجهاز المحفوظ: ${rows.length.toLocaleString('en-US')} حركة.` : 'لا توجد حركات في أرشيف هذا الجهاز.', 'info');
  }

  // Initial render of notifications
  setTimeout(() => {
    if (typeof renderNotificationsUI === 'function') renderNotificationsUI();
  }, 50);

  // Global click outside listener
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.ms-dropdown-container')) {
      closeAllMultiSelectDropdowns();
    }
    if (!e.target.closest('#notif-bell-container')) {
      closeNotificationsPanel();
    }
  });

  // ESC key listener
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllMultiSelectDropdowns();
      closeNotificationsPanel();
    }
  });

  function filterMultiDropdownList(type, query) {
    const list = document.getElementById(`ms-list-${type}`);
    if (!list) return;
    const q = (query || '').trim().toLowerCase();
    const rows = list.querySelectorAll('.ms-item-row');
    let visibleCount = 0;
    rows.forEach(r => {
      const txt = (r.getAttribute('data-search') || '').toLowerCase();
      if (!q || txt.includes(q)) {
        r.style.display = 'flex';
        visibleCount++;
      } else {
        r.style.display = 'none';
      }
    });

    let emptyNotice = list.querySelector('.ms-empty-notice');
    if (visibleCount === 0) {
      if (!emptyNotice) {
        emptyNotice = document.createElement('div');
        emptyNotice.className = 'ms-empty-notice';
        emptyNotice.innerText = 'لا توجد نتائج مطابقة';
        list.appendChild(emptyNotice);
      }
      emptyNotice.style.display = 'block';
    } else if (emptyNotice) {
      emptyNotice.style.display = 'none';
    }
  }

  function toggleMultiOption(type, id, isChecked) {
    if (!msFilterState[type]) msFilterState[type] = [];
    if (isChecked) {
      if (!msFilterState[type].includes(id)) msFilterState[type].push(id);
    } else {
      msFilterState[type] = msFilterState[type].filter(x => x !== id);
    }

    if (type === 'month') {
      updateMultiDaysOptions();
    }

    syncMultiSelectUI(type);
    applyGlobalFilters();
  }

  function selectAllMultiOptions(type, selectAll) {
    if (selectAll) {
      const opts = msFilterOptions[type] || [];
      msFilterState[type] = opts.map(o => o.id);
    } else {
      msFilterState[type] = [];
    }

    if (type === 'month') {
      updateMultiDaysOptions();
    }

    syncMultiSelectUI(type);
    applyGlobalFilters();
  }

  function syncMultiSelectUI(type) {
    const selected = msFilterState[type] || [];
    const btn = document.getElementById(`ms-btn-${type}`);
    const label = document.getElementById(`ms-label-${type}`);
    const badge = document.getElementById(`ms-badge-${type}`);
    const hiddenInp = document.getElementById(`gf-${type}`);

    if (hiddenInp) {
      hiddenInp.value = selected.length > 0 ? selected[0] : '';
    }

    if (btn) {
      btn.classList.toggle('active', selected.length > 0);
    }

    if (label) {
      if (selected.length === 0) {
        label.innerText = msDefaultLabels[type] || 'الكل';
      } else if (selected.length === 1) {
        const itemObj = (msFilterOptions[type] || []).find(o => o.id === selected[0]);
        let txt = itemObj ? itemObj.text : selected[0];
        if (txt.length > 18) {
          txt = txt.substring(0, 16) + '...';
        }
        label.innerText = txt;
      } else {
        const baseNames = {
          month: 'الشهور',
          day: 'الأيام',
          branch: 'الفروع',
          action: 'الحركات',
          payment: 'الدفع',
          employee: 'الموظفون'
        };
        const baseName = baseNames[type] || 'المحدد';
        label.innerText = baseName;
      }
    }

    if (badge) {
      if (selected.length > 1) {
        badge.innerText = selected.length;
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }

    // Sync Checkboxes in menu list
    const list = document.getElementById(`ms-list-${type}`);
    if (list) {
      const rows = list.querySelectorAll('.ms-item-row');
      rows.forEach(r => {
        const id = r.getAttribute('data-id');
        const cb = r.querySelector('.ms-checkbox');
        const isSel = selected.includes(id);
        if (cb) cb.checked = isSel;
        r.classList.toggle('selected', isSel);
      });
    }
  }

  function renderMultiList(type) {
    const list = document.getElementById(`ms-list-${type}`);
    if (!list) return;
    list.innerHTML = '';

    const opts = msFilterOptions[type] || [];
    const selected = msFilterState[type] || [];

    if (opts.length === 0) {
      list.innerHTML = '<div class="ms-empty-notice">لا توجد بيانات متاحة</div>';
      return;
    }

    opts.forEach(opt => {
      const row = document.createElement('div');
      row.className = 'ms-item-row' + (selected.includes(opt.id) ? ' selected' : '');
      row.setAttribute('data-id', opt.id);
      row.setAttribute('data-search', `${opt.id} ${opt.text}`);

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'ms-checkbox';
      cb.checked = selected.includes(opt.id);
      cb.onclick = (e) => {
        e.stopPropagation();
        toggleMultiOption(type, opt.id, cb.checked);
      };

      const txt = document.createElement('span');
      txt.className = 'ms-item-text';
      txt.innerText = opt.text;
      txt.title = opt.text;

      row.appendChild(cb);
      row.appendChild(txt);

      if (opt.count !== undefined) {
        const cnt = document.createElement('span');
        cnt.className = 'ms-item-count';
        cnt.innerText = opt.count;
        row.appendChild(cnt);
      }

      row.onclick = () => {
        cb.checked = !cb.checked;
        toggleMultiOption(type, opt.id, cb.checked);
      };

      list.appendChild(row);
    });
  }

  function updateMultiDaysOptions() {
    const targetList = getActiveMasterData();
    const mNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    const daysMap = new Map();
    const selMonths = msFilterState.month || [];

    targetList.forEach(r => {
      const dObj = extractRowDate(r);
      if (dObj) {
        if (selMonths.length === 0 || selMonths.includes(dObj.yearMonth)) {
          if (!daysMap.has(dObj.fullDate)) {
            const mIdx = parseInt(dObj.month, 10) - 1;
            daysMap.set(dObj.fullDate, {
              id: dObj.fullDate,
              text: `يوم ${dObj.day}-${dObj.month}-${dObj.year} (${dObj.day} ${mNames[mIdx] || ''})`,
              count: 0
            });
          }
          daysMap.get(dObj.fullDate).count++;
        }
      }
    });

    msFilterOptions.day = Array.from(daysMap.values()).sort((a,b) => b.id.localeCompare(a.id));
    const validDayIds = new Set(msFilterOptions.day.map(o => o.id));
    msFilterState.day = (msFilterState.day || []).filter(d => validDayIds.has(d));
    renderMultiList('day');
    syncMultiSelectUI('day');
  }

  
  function populateGlobalFilterOptions(isFreshUpload = false) {
    try {
      const targetList = getActiveMasterData();
      if (!targetList || !Array.isArray(targetList) || targetList.length === 0) return;

      const mNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      const monthsMap = new Map();
      const branchesMap = new Map();
      const actionsMap = new Map();
      const paymentsMap = new Map();
      const employeesMap = new Map();

      targetList.forEach(r => {
        // Date
        const dObj = extractRowDate(r);
        if (dObj && !monthsMap.has(dObj.yearMonth)) {
          const mIdx = parseInt(dObj.month, 10) - 1;
          monthsMap.set(dObj.yearMonth, {
            id: dObj.yearMonth,
            text: `شهر ${dObj.month}-${dObj.year} (${mNames[mIdx] || ''} ${dObj.year})`,
            count: 0
          });
        }
        if (dObj) monthsMap.get(dObj.yearMonth).count++;

        // Branch
        const b = String(r['اسم الفرع'] || r['الفرع'] || '').trim();
        if (b && b !== '-') {
          branchesMap.set(b, (branchesMap.get(b) || 0) + 1);
        }

        // Action
        const act = String(r['نوع الحركة'] || '').trim();
        if (act && act !== '-') {
          actionsMap.set(act, (actionsMap.get(act) || 0) + 1);
        }

        // Payment
        const pay = String(r['طريقة الدفع'] || r['نوع العملية'] || r['من حساب'] || '').trim();
        if (pay && pay !== '-') {
          let pStandard = pay;
          if (pay.includes('مدى') || pay.includes('شبكة')) pStandard = 'بطاقة مدى (شبكة)';
          else if (pay.includes('تحويل') || pay.includes('الراجحى') || pay.includes('بنك')) pStandard = 'تحويل بنكي';
          else if (pay.includes('تابي')) pStandard = 'تابي (تقسيط)';
          else if (pay.includes('نقد') || pay.includes('كاش')) pStandard = 'نقداً (كاش)';
          paymentsMap.set(pStandard, (paymentsMap.get(pStandard) || 0) + 1);
        }

        // Employee
        const emp = String(r['أضيف بواسطة'] || '').split('SysVR')[0].trim();
        if (emp && emp !== '-' && emp !== 'عام') {
          employeesMap.set(emp, (employeesMap.get(emp) || 0) + 1);
        }
      });

      // Populate options
      msFilterOptions.month = Array.from(monthsMap.values()).sort((a,b) => b.id.localeCompare(a.id));
      msFilterOptions.branch = Array.from(branchesMap.entries()).sort((a,b) => a[0].localeCompare(b[0])).map(([k, count]) => ({ id: k, text: k, count }));
      msFilterOptions.action = Array.from(actionsMap.entries()).sort((a,b) => a[0].localeCompare(b[0])).map(([k, count]) => ({ id: k, text: k, count }));
      msFilterOptions.payment = Array.from(paymentsMap.entries()).sort((a,b) => a[0].localeCompare(b[0])).map(([k, count]) => ({ id: k, text: k, count }));
      msFilterOptions.employee = Array.from(employeesMap.entries()).sort((a,b) => a[0].localeCompare(b[0])).map(([k, count]) => ({ id: k, text: k, count }));

      if (isFreshUpload) {
        msFilterState.month = [];
        msFilterState.day = [];
        msFilterState.branch = [];
        msFilterState.action = [];
        msFilterState.payment = [];
        msFilterState.employee = [];
      } else {
        ['month', 'branch', 'action', 'payment', 'employee'].forEach(t => {
          const validIds = new Set((msFilterOptions[t] || []).map(o => o.id));
          msFilterState[t] = (msFilterState[t] || []).filter(id => validIds.has(id));
        });
      }

      // Render lists & sync UI
      ['month', 'branch', 'action', 'payment', 'employee'].forEach(t => {
        renderMultiList(t);
        syncMultiSelectUI(t);
      });

      // Update days list according to selected months
      updateMultiDaysOptions();

      if (typeof populateComparisonDropdowns === 'function') {
        populateComparisonDropdowns();
      }
    } catch (err) {
      console.error('Error in populateGlobalFilterOptions:', err);
    }
  }

  // Fast O(N) one-time row pre-parser to avoid repeated regex/float parsing on every filter
  function preParseRows(rows) {
    if (!rows || !Array.isArray(rows) || rows.length === 0) return rows;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r || typeof r !== 'object' || r._preParsed) continue;
      const rawIn = r['قبض'] !== undefined ? r['قبض'] : (r['inflow'] !== undefined ? r['inflow'] : (r['المبلغ'] !== undefined ? r['المبلغ'] : 0));
      const rawOut = r['صرف'] !== undefined ? r['صرف'] : (r['outflow'] !== undefined ? r['outflow'] : 0);
      r._inVal = typeof rawIn === 'number' ? rawIn : (parseFloat(String(rawIn).replace(/[^\d.-]/g, '')) || 0);
      r._outVal = typeof rawOut === 'number' ? rawOut : (parseFloat(String(rawOut).replace(/[^\d.-]/g, '')) || 0);
      r._branch = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim() || 'عام';
      if (typeof extractRowDate === 'function' && r._parsedDate === undefined) {
        extractRowDate(r);
      }
      r._preParsed = true;
    }
    return rows;
  }

  function refreshAllReportViews(dataset) {
    const ds = (dataset !== undefined && Array.isArray(dataset)) ? dataset : getActiveDataset();
    const active = (typeof currentActiveTab !== 'undefined' && currentActiveTab) ? currentActiveTab : 'dashboard';
    try {
      if (active === 'reports' && typeof renderPnlView === 'function') renderPnlView(ds);
      else if (active === 'revenue' && typeof renderRevenueView === 'function') renderRevenueView(ds);
      else if (active === 'expense' && typeof renderExpenseView === 'function') renderExpenseView(ds);
      else if (active === 'cashflow' && typeof renderCashflowView === 'function') renderCashflowView(ds);
      else if (active === 'debts' && typeof renderDebtsView === 'function') renderDebtsView(ds);
      else if (active === 'discounts' && typeof renderDiscountsAuditView === 'function') renderDiscountsAuditView(ds);
      else if (active === 'contracts' && typeof renderContractsView === 'function') renderContractsView(ds);
      else if (active === 'branches' && typeof renderBranchesView === 'function') renderBranchesView(ds);
      else if (active === 'fleet' && typeof renderFleetView === 'function') renderFleetView(ds);
      else if (active === 'comparisons' && typeof runPeriodComparison === 'function') runPeriodComparison();
      else if (active === 'forecast' && typeof renderForecastView === 'function') renderForecastView(ds);
      else if (active === 'opportunity' && typeof renderOpportunityView === 'function') renderOpportunityView(ds);
      else if (active === 'branch-evolution' && typeof renderBranchEvolutionView === 'function') renderBranchEvolutionView(true);
      else if (active === 'table' && typeof renderTable === 'function') renderTable(ds);
    } catch (err) {
      console.warn('Error refreshing active view:', err);
    }
  }

  let _filterDebounceTimer = null;
    function clearGlobalSearchInput() {
    const el = document.getElementById('gf-search');
    if (el) el.value = '';
    const clearBtn = document.getElementById('gf-search-clear-btn');
    if (clearBtn) clearBtn.style.display = 'none';
    applyGlobalFilters();
  }

  function handleGlobalSearchInput() {
    const el = document.getElementById('gf-search');
    const clearBtn = document.getElementById('gf-search-clear-btn');
    if (el && clearBtn) {
      clearBtn.style.display = el.value.trim() ? 'inline-block' : 'none';
    }
    debounceApplyGlobalFilters(180);
  }

  function debounceApplyGlobalFilters(delay = 180) {
    if (_filterDebounceTimer) clearTimeout(_filterDebounceTimer);
    _filterDebounceTimer = setTimeout(() => {
      applyGlobalFilters();
    }, delay);
  }

  function applyGlobalFilters() {
    window.clearSheetComparison?.();
    if (typeof invalidateTabRenderCache === 'function') invalidateTabRenderCache();
    const baseSource = getActiveMasterData();
    if (!baseSource || baseSource.length === 0) {
      currentFilteredData = [];
      processRawJsonData([], false);
      refreshAllReportViews([]);
      if (typeof updateFinancialRiskAnalysis === 'function') updateFinancialRiskAnalysis([]);
      return;
    }

    const mList = msFilterState.month || [];
    const dList = msFilterState.day || [];
    const bList = msFilterState.branch || [];
    const aList = msFilterState.action || [];
    const pList = msFilterState.payment || [];
    const eList = msFilterState.employee || [];
    const searchInp = document.getElementById('gf-search');
    let qVal = searchInp ? searchInp.value.trim().toLowerCase() : '';
    // Guard against browser autofill populating user email into search input
    if (qVal && qVal.includes('@') && (qVal.endsWith('.com') || qVal.endsWith('.net') || qVal.endsWith('.org') || qVal.endsWith('.sa') || qVal.endsWith('.edu'))) {
      if (searchInp) searchInp.value = '';
      qVal = '';
    }
    const clearBtn = document.getElementById('gf-search-clear-btn');
    if (clearBtn) clearBtn.style.display = qVal ? 'inline-block' : 'none';

    isGlobalFilteringActive = Boolean(mList.length || dList.length || bList.length || aList.length || pList.length || eList.length || qVal);

    let filtered = baseSource;
    if (isGlobalFilteringActive) {
      const mSet = mList.length > 0 ? new Set(mList) : null;
      const dSet = dList.length > 0 ? new Set(dList) : null;
      const bSet = bList.length > 0 ? new Set(bList) : null;
      const aSet = aList.length > 0 ? new Set(aList) : null;
      const eSet = eList.length > 0 ? new Set(eList) : null;

      filtered = baseSource.filter(r => {
        // 1. Months & Days (O(1) Set lookup)
        if (mSet || dSet) {
          const dObj = extractRowDate(r);
          if (!dObj) return false;
          if (mSet && !mSet.has(dObj.yearMonth)) return false;
          if (dSet && !dSet.has(dObj.fullDate)) return false;
        }

        // 2. Branches (O(1) Set lookup)
        if (bSet) {
          const b = String(r['اسم الفرع'] || r['الفرع'] || '').trim();
          if (!bSet.has(b)) return false;
        }

        // 3. Actions (O(1) Set lookup)
        if (aSet) {
          const act = String(r['نوع الحركة'] || '').trim();
          if (!aSet.has(act)) return false;
        }

        // 4. Payments
        if (pList.length > 0) {
          const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();
          const matchesAnyPayment = pList.some(pVal => {
            if (pVal === 'بطاقة مدى (شبكة)') return payStr.includes('مدى') || payStr.includes('شبكة');
            if (pVal === 'تحويل بنكي') return payStr.includes('تحويل') || payStr.includes('الراجحى') || payStr.includes('بنك');
            if (pVal === 'تابي (تقسيط)') return payStr.includes('تابي');
            if (pVal === 'نقداً (كاش)') return payStr.includes('نقد') || payStr.includes('كاش');
            return payStr.includes(pVal.toLowerCase());
          });
          if (!matchesAnyPayment) return false;
        }

        // 5. Employees (O(1) Set lookup)
        if (eSet) {
          const emp = String(r['أضيف بواسطة'] || '').split('SysVR')[0].trim();
          if (!eSet.has(emp)) return false;
        }

        // 6. Fast Text Search
        if (qVal) {
          let found = false;
          for (const k in r) {
            if (k === '_parsedDate') continue;
            if (String(r[k] || '').toLowerCase().includes(qVal)) {
              found = true;
              break;
            }
          }
          if (!found) return false;
        }

        return true;
      });
    }

    currentFilteredData = filtered;

    // Update Filter Counter Badge
    const badge = document.getElementById('gf-status-badge');
    const txt = document.getElementById('gf-count-text');
    if (badge && txt) {
      const clearPill = document.getElementById('gf-clear-pill');
      if (isGlobalFilteringActive) {
        badge.classList.add('filtered');
        txt.innerText = `مصفى: ${filtered.length} من ${baseSource.length} حركة`;
        if (clearPill) clearPill.style.display = 'inline-flex';
      } else {
        badge.classList.remove('filtered');
        txt.innerText = `الحركات المعروضة: ${baseSource.length} حركة`;
        if (clearPill) clearPill.style.display = 'none';
      }
    }

    // Process & calculate metrics on the filtered dataset
    processRawJsonData(filtered, false);
    refreshAllReportViews(filtered);
    if (typeof updateFinancialRiskAnalysis === 'function') updateFinancialRiskAnalysis(filtered);
    if (typeof renderActiveFilterChips === 'function') renderActiveFilterChips();
    if (typeof updateLeaderBtnActiveState === 'function') updateLeaderBtnActiveState();
    if (typeof window.HomeDashboard?.scheduleRefresh === 'function') window.HomeDashboard.scheduleRefresh();
  }

  function resetGlobalFilters() {
    activeLeaderFilter = null;
    msFilterState.month = [];
    msFilterState.day = [];
    msFilterState.branch = [];
    msFilterState.action = [];
    msFilterState.payment = [];
    msFilterState.employee = [];

    ['month', 'day', 'branch', 'action', 'payment', 'employee'].forEach(t => {
      syncMultiSelectUI(t);
    });

    const searchInp = document.getElementById('gf-search');
    if (searchInp) searchInp.value = '';

    updateMultiDaysOptions();
    applyGlobalFilters();
    if (typeof updateLeaderBtnActiveState === 'function') updateLeaderBtnActiveState();
    showToast('تمت إعادة ضبط كافة الفلاتر وعرض كافة السجلات', 'info');
  }


  // Process Dataset & Calculate Metrics (مع دعم التصفية الشاملة لكافة التبويبات)
  // ===================== PERSISTENT CUMULATIVE TRANSACTIONS ARCHIVE =====================
  const TRANSACTIONS_DB_NAME = 'FinancialAnalyticsDB_v3';
  const TRANSACTIONS_DB_VERSION = 1;
  const TRANSACTIONS_STORE_NAME = 'cumulative_transactions';

  function openTransactionsDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      try {
        let settled = false;
        const finish = (val) => {
          if (!settled) { settled = true; resolve(val); }
        };
        const timer = setTimeout(() => finish(null), 3000);
        const req = indexedDB.open(TRANSACTIONS_DB_NAME, TRANSACTIONS_DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(TRANSACTIONS_STORE_NAME)) {
            db.createObjectStore(TRANSACTIONS_STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => {
          clearTimeout(timer);
          if (settled) e.target.result.close();
          else finish(e.target.result);
        };
        req.onblocked = () => { clearTimeout(timer); finish(null); };
        req.onerror = (e) => {
          clearTimeout(timer);
          console.warn('IndexedDB open error:', e);
          finish(null);
        };
      } catch (err) {
        console.warn('IndexedDB exception:', err);
        resolve(null);
      }
    });
  }

  // Safe chunked localStorage helpers
  function saveChunkedLocalStorage(prefix, dataString, chunkSize = 1000000) {
    try {
      clearChunkedLocalStorage(prefix);
      const total = Math.ceil(dataString.length / chunkSize);
      localStorage.setItem(prefix + 'count', String(total));
      for (let i = 0; i < total; i++) {
        localStorage.setItem(prefix + i, dataString.slice(i * chunkSize, (i + 1) * chunkSize));
      }
    } catch (e) {
      console.warn('Chunked localStorage save error:', e);
    }
  }

  function readChunkedLocalStorage(prefix) {
    try {
      const countStr = localStorage.getItem(prefix + 'count');
      if (!countStr) return null;
      const total = parseInt(countStr, 10);
      if (isNaN(total) || total <= 0) return null;
      let combined = '';
      for (let i = 0; i < total; i++) {
        const chunk = localStorage.getItem(prefix + i);
        if (chunk === null) return null;
        combined += chunk;
      }
      return combined;
    } catch (e) {
      return null;
    }
  }

  function clearChunkedLocalStorage(prefix) {
    try {
      const countStr = localStorage.getItem(prefix + 'count');
      const total = parseInt(countStr, 10) || 20;
      for (let i = 0; i < total; i++) {
        localStorage.removeItem(prefix + i);
      }
      localStorage.removeItem(prefix + 'count');
    } catch (e) {}
  }

  async function persistCumulativeTransactions(records) {
    if (!Array.isArray(records)) return false;
    let db;
    const savedAt = new Date().toISOString();
    try {
      db = await openTransactionsDB();
      if (!db || !db.objectStoreNames.contains(TRANSACTIONS_STORE_NAME)) return false;
      await new Promise((resolve, reject) => {
        // On newer browsers request a durable disk flush. Older browsers still
        // wait for the transaction commit rather than the put request alone.
        let tx;
        try { tx = db.transaction(TRANSACTIONS_STORE_NAME, 'readwrite', { durability: 'strict' }); }
        catch (e) {
          if (!(e instanceof TypeError)) throw e;
          tx = db.transaction(TRANSACTIONS_STORE_NAME, 'readwrite');
        }
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error('Archive write aborted'));
        tx.onerror = () => reject(tx.error || new Error('Archive write failed'));
        tx.objectStore(TRANSACTIONS_STORE_NAME).put({
          id: 'archive_master', records, count: records.length, savedAt
        });
      });
    } catch (err) {
      console.warn('Could not commit transaction archive:', err);
      return false;
    } finally {
      if (db) db.close();
    }
    try {
      localStorage.setItem('fa_has_stored_archive', '1');
      localStorage.setItem('fa_archive_records_count', String(records.length));
      localStorage.setItem('fa_archive_saved_at', savedAt);
    } catch (e) {}
    return true;
  }

  function requestArchiveRetention() {
    try {
      const storage = navigator.storage;
      if (storage?.persist) storage.persist().catch(() => {});
    } catch (e) {}
  }

  async function retrieveCumulativeTransactions() {
    // 1. Primary: IndexedDB (FinancialAnalyticsDB_v3)
    try {
      const db = await openTransactionsDB();
      if (db && db.objectStoreNames.contains(TRANSACTIONS_STORE_NAME)) {
        const records = await new Promise((resolve) => {
          const tx = db.transaction(TRANSACTIONS_STORE_NAME, 'readonly');
          const store = tx.objectStore(TRANSACTIONS_STORE_NAME);
          const req = store.get('archive_master');
          req.onsuccess = () => resolve(req.result ? req.result.records : null);
          req.onerror = () => resolve(null);
        });
        if (records && Array.isArray(records) && records.length > 0) {
          return records;
        }
      }
    } catch (err) {
      console.warn('IndexedDB read error:', err);
    }

    // 2. Secondary: Check legacy IndexedDB (FinancialAnalyticsDB)
    try {
      const legacyDB = await new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        const req = indexedDB.open('FinancialAnalyticsDB');
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
      });
      if (legacyDB && legacyDB.objectStoreNames.contains('cumulative_transactions')) {
        const legRecords = await new Promise((resolve) => {
          const tx = legacyDB.transaction('cumulative_transactions', 'readonly');
          const store = tx.objectStore('cumulative_transactions');
          const req = store.get('archive_master');
          req.onsuccess = () => resolve(req.result ? req.result.records : null);
          req.onerror = () => resolve(null);
        });
        if (legRecords && Array.isArray(legRecords) && legRecords.length > 0) {
          persistCumulativeTransactions(legRecords);
          return legRecords;
        }
      }
    } catch (e) {}

    // 3. Fallback: localStorage single key
    try {
      const raw = localStorage.getItem('fa_cumulative_transactions');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          persistCumulativeTransactions(parsed);
          return parsed;
        }
      }
    } catch (e) {}

    // 4. Fallback: chunked localStorage
    try {
      const chunked = readChunkedLocalStorage('fa_cumulative_part_');
      if (chunked) {
        const parsed = JSON.parse(chunked);
        if (Array.isArray(parsed) && parsed.length > 0) {
          persistCumulativeTransactions(parsed);
          return parsed;
        }
      }
    } catch (e) {}

    return null;
  }

  function getTransactionDeduplicationKey(r) {
    if (!r || typeof r !== 'object') return Math.random().toString();
    const voucher = String(r['رقم السند'] || r['سند'] || r['السند'] || '').trim();
    const branch = String(r['اسم الفرع'] || r['الفرع'] || '').trim();
    const branchSeq = String(r['تسلسل الفرع'] || '').trim();
    const dObj = extractRowDate(r);
    const dateKey = dObj ? dObj.fullDate : String(r['التاريخ'] || r['التاريخ والوقت'] || '').trim();
    const debit = String(r['قبض'] || r['القبض'] || '0').trim();
    const credit = String(r['صرف'] || r['الصرف'] || '0').trim();
    const contract = String(r['رقم العقد'] || r['العقد'] || '').trim();
    const plate = String(r['رقم اللوحة'] || r['اللوحة'] || '').trim();
    const desc = String(r['البــيـان'] || r['البيان'] || '').trim();

    // نضمن دائماً تضمين التاريخ في المفتاح حتى لا يتكرر السند ذو نفس الرقم بين أيام مختلفة فيمسح اليوم السابق!
    if (voucher && voucher !== '-' && voucher !== '0') {
      return 'V_' + dateKey + '_' + voucher + '_' + branch;
    }
    if (branchSeq && branchSeq !== '-' && branchSeq !== '0') {
      return 'B_' + dateKey + '_' + branch + '_' + branchSeq;
    }
    return 'C_' + dateKey + '_' + branch + '_' + contract + '_' + plate + '_' + debit + '_' + credit + '_' + desc.slice(0, 35);
  }

  // ===================== DAILY UPLOAD VISUAL CONFIRMATION SYSTEM =====================
  function setDailyUploadSuccessIndicator(fileName, recordsCount, daysCount, addedCount, updatedCount) {
    // 1. Update Upload Button to Glowing Green with Checkmark & Tooltip (Compact Icon)
    const btn = document.getElementById('btn-upload-daily');
    const label = document.getElementById('btn-daily-label');
    const icon = document.getElementById('btn-daily-icon');
    if (btn) {
      btn.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      btn.style.boxShadow = '0 4px 16px rgba(16, 185, 129, 0.45)';
      if (icon) icon.className = 'fa-solid fa-circle-check';
      const cleanName = String(fileName || 'الشيت').replace(/\.[^/.]+$/, '').slice(0, 16);
      const tipText = `تم رفع ${cleanName} (${recordsCount.toLocaleString('en-US')} حركة ✓)`;
      if (label) {
        label.innerText = tipText;
        label.style.display = 'none';
      }
      btn.setAttribute('data-tooltip', tipText);
      btn.title = tipText;
      const bBadge = document.getElementById('btn-daily-badge');
      if (bBadge) {
        bBadge.textContent = recordsCount > 999 ? (recordsCount/1000).toFixed(1) + 'k' : recordsCount;
        bBadge.style.display = 'inline-flex';
      }
    }

    // 2. Show prominent Verification Banner above filter bar
    const banner = document.getElementById('daily-sheet-success-banner');
    const bannerTitle = document.getElementById('banner-sheet-title');
    const bannerDetails = document.getElementById('banner-sheet-details');
    if (banner && bannerTitle && bannerDetails) {
      banner.style.display = 'flex';
      bannerTitle.innerText = `تم بنجاح رفع وتأكيد الشيت اليومي (${fileName}) ✓`;
      bannerDetails.innerText = `تم تسجيل ${recordsCount.toLocaleString('en-US')} حركة مالية (أضيف ${addedCount || recordsCount} حركة جديدة${updatedCount > 0 ? `، وحُدث ${updatedCount}` : ''}). الأرشيف يحتوي الآن على ${daysCount || 1} أيام مسجلة، وتم تحديث الفلاتر والتقارير تلقائياً.`;
    }

    // 3. Persist to localStorage
    try {
      localStorage.setItem('fa_last_daily_sheet', JSON.stringify({
        name: fileName,
        count: recordsCount,
        days: daysCount,
        time: new Date().toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' })
      }));
    } catch (e) {}
  }

  function restoreDailyUploadIndicator() {
    if (!hasAnalyticsOwnerSession()) return;
    try {
      const raw = localStorage.getItem('fa_last_daily_sheet');
      if (raw) {
        const data = JSON.parse(raw);
        const btn = document.getElementById('btn-upload-daily');
        const label = document.getElementById('btn-daily-label');
        const icon = document.getElementById('btn-daily-icon');
        if (btn && data && data.name) {
          btn.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
          btn.style.boxShadow = '0 4px 16px rgba(16, 185, 129, 0.45)';
          if (icon) icon.className = 'fa-solid fa-circle-check';
          const cleanName = String(data.name).replace(/\.[^/.]+$/, '').slice(0, 16);
          const tipText = `تم رفع ${cleanName} (${(data.count || 0).toLocaleString('en-US')} حركة ✓)`;
          if (label) {
            label.innerText = tipText;
            label.style.display = 'none';
          }
          btn.setAttribute('data-tooltip', tipText);
          btn.title = tipText;
          const bBadge = document.getElementById('btn-daily-badge');
          if (bBadge && data.count) {
            bBadge.textContent = data.count > 999 ? (data.count/1000).toFixed(1) + 'k' : data.count;
            bBadge.style.display = 'inline-flex';
          }
        }
      }
    } catch (e) {}
  }

  async function mergeAndStoreDailyTransactions(newRecords, fileName, { source = 'upload' } = {}) {
    const owner = getActiveSessionUser()?.id;
    if (!owner || !hasAnalyticsOwnerSession(owner)) return false;
    if (!Array.isArray(newRecords) || newRecords.length === 0) return false;
    // Serialize changes so two uploads cannot both merge from the same old archive.
    const work = archiveMergeQueue.then(() => mergeDailyArchive(newRecords, fileName, source, owner));
    archiveMergeQueue = work.catch(() => {});
    return work;
  }
  let archiveMergeQueue = Promise.resolve();

  function confirmDailyUploadPreview(records, existingArchive, fileName) {
    try {
      const existing = new Set((existingArchive || []).map(r => getTransactionDeduplicationKey(r)));
      let dup = 0, inflowSum = 0, outflowSum = 0;
      const days = new Set();
      (records || []).forEach(r => {
        if (existing.has(getTransactionDeduplicationKey(r))) dup++;
        inflowSum += Number(String(r['قبض'] ?? r['القبض'] ?? '').replace(/[^\d.-]/g, '')) || 0;
        outflowSum += Number(String(r['صرف'] ?? r['الصرف'] ?? '').replace(/[^\d.-]/g, '')) || 0;
        const d = extractRowDate(r);
        if (d && d.fullDate) days.add(d.fullDate);
      });
      const daysList = [...days].sort();
      const range = daysList.length ? daysList[0] + ' → ' + daysList[daysList.length - 1] : 'بدون تواريخ صالحة';
      const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
      return confirm('معاينة الرفع' + (fileName ? ' (' + fileName + ')' : '') + ':\n\n' +
        '• حركات في الملف: ' + (records || []).length.toLocaleString('en-US') + '\n' +
        '• مكررة موجودة بالفعل: ' + dup.toLocaleString('en-US') + '\n' +
        '• عدد الأيام: ' + days.size.toLocaleString('en-US') + ' (' + range + ')\n' +
        '• إجمالي قبض: ' + nf.format(inflowSum) + '\n' +
        '• إجمالي صرف: ' + nf.format(outflowSum) + '\n\n' +
        'هيتم دمجها في الأرشيف المحلي على هذا الجهاز. متأكد؟');
    } catch (_) {
      return true;
    }
  }

  async function mergeDailyArchive(newRecords, fileName, source, owner) {

    // The selected cloud window is a view, never the input to the on-device archive.
    if (!hasAnalyticsOwnerSession(owner)) return false;
    const storedArchive = await retrieveCumulativeTransactions();
    if (!hasAnalyticsOwnerSession(owner)) return false;
    const currentArchive = Array.isArray(storedArchive) ? storedArchive : [];

    if (source === 'upload' && !confirmDailyUploadPreview(newRecords, currentArchive, fileName)) {
      if (typeof restoreDailyUploadIndicator === 'function') restoreDailyUploadIndicator();
      return false;
    }

    const recordMap = new Map();
    currentArchive.forEach(r => {
      recordMap.set(getTransactionDeduplicationKey(r), r);
    });

    let addedCount = 0;
    let updatedCount = 0;

    newRecords.forEach(r => {
      const key = getTransactionDeduplicationKey(r);
      if (recordMap.has(key)) {
        if (source === 'upload') recordMap.set(key, r);
        updatedCount++;
      } else {
        recordMap.set(key, r);
        addedCount++;
      }
    });

    const mergedArchive = Array.from(recordMap.values());

    const saved = await persistCumulativeTransactions(mergedArchive);
    if (!hasAnalyticsOwnerSession(owner)) return saved;
    if (!saved && source === 'backup') throw new Error('تعذر حفظ الأرشيف في المتصفح. البيانات الحالية لم تتغير.');

    window.isUsingSampleTransactions = false;
    masterOriginalData = mergedArchive;
    globalData = mergedArchive;

    const distinctDays = new Set();
    mergedArchive.forEach(r => {
      const d = extractRowDate(r);
      if (d) distinctDays.add(d.fullDate);
    });

    // Populate global filters with ALL accumulated days and months
    populateGlobalFilterOptions(false);

    // Apply filters to display all days by default
    applyGlobalFilters();
    updateArchiveBadge();
    if (!saved) {
      showToast('البيانات معروضة الآن، لكن المتصفح لم يحفظها. صدّر نسخة JSON قبل إغلاق الصفحة.', 'error', 14000);
      return false;
    }
    if (source !== 'cloud') requestArchiveRetention();
    if (source !== 'upload') return true;
    setDailyUploadSuccessIndicator(fileName || 'الشيت اليومي', mergedArchive.length, distinctDays.size, addedCount, updatedCount);

    const fileLabel = fileName ? ' (' + fileName + ')' : '';
    if (addedCount > 0 && updatedCount > 0) {
      showToast('تم بنجاح حفظ ودمج الشيت' + fileLabel + ': أضيف ' + addedCount + ' حركة جديدة وحُدث ' + updatedCount + '. إجمالي الأرشيف الآن: ' + mergedArchive.length.toLocaleString('en-US') + ' حركة عبر ' + distinctDays.size + ' أيام مسجلة.', 'success', 8000);
    } else if (addedCount > 0) {
      showToast('تم بنجاح حفظ ودمج الشيت' + fileLabel + ': أضيف ' + addedCount + ' حركة جديدة. إجمالي الأرشيف: ' + mergedArchive.length.toLocaleString('en-US') + ' حركة عبر ' + distinctDays.size + ' أيام مسجلة.', 'success', 8000);
    } else {
      showToast('تمت مراجعة الشيت' + fileLabel + ': جميع الحركات (' + newRecords.length + ') مسجلة بالفعل في الأرشيف (' + mergedArchive.length + ' حركة عبر ' + distinctDays.size + ' أيام).', 'info', 7000);
    }

    return true;
  }

  function populateDeleteMonthOptions() {
    const sel = document.getElementById('delete-month-select');
    if (!sel) return;
    const source = (masterOriginalData && masterOriginalData.length > 0) ? masterOriginalData : (globalData || []);
    const counts = {};
    source.forEach(r => {
      const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
      if (d && d.yearMonth) {
        counts[d.yearMonth] = (counts[d.yearMonth] || 0) + 1;
      }
    });
    const months = Object.keys(counts).sort().reverse();
    const prev = sel.value;
    sel.innerHTML = '<option value="">اختر الشهر للحذف...</option>';
    months.forEach(ym => {
      const opt = document.createElement('option');
      opt.value = ym;
      opt.textContent = `شهر ${ym} (${counts[ym].toLocaleString('en-US')} حركة)`;
      sel.appendChild(opt);
    });
    if (prev && counts[prev]) sel.value = prev;
  }
  window.populateDeleteMonthOptions = populateDeleteMonthOptions;

  async function deleteMonthFromArchive() {
    showToast('الحذف من الأرشيف موقوف مؤقتًا حفاظًا على سلامة البيانات.', 'info', 7000);
    return;
    const sel = document.getElementById('delete-month-select');
    const targetMonth = sel ? sel.value : '';
    if (!targetMonth) {
      showToast('اختر الشهر الذي تريد حذف بياناته أولاً.', 'warning');
      return;
    }

    const source = (masterOriginalData && masterOriginalData.length > 0) ? masterOriginalData : (globalData || []);
    const toRemoveCount = source.filter(r => {
      const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
      return d && d.yearMonth === targetMonth;
    }).length;

    if (toRemoveCount === 0) {
      showToast(`لا توجد حركات مسجلة لشهر ${targetMonth}.`, 'info');
      return;
    }

    if (!confirm(`هل أنت متأكد من حذف جميع بيانات شهر ${targetMonth} (${toRemoveCount.toLocaleString('en-US')} حركة) من الأرشيف المحلي وقاعدة البيانات؟`)) {
      return;
    }

    const remaining = source.filter(r => {
      const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
      return !(d && d.yearMonth === targetMonth);
    });

    masterOriginalData = remaining;
    globalData = remaining;
    window.masterOriginalData = remaining;
    window.globalData = remaining;
    window.__currentDatasetVersion = Date.now();
    window.__tabRenderCache = {};

    await persistCumulativeTransactions(remaining);

    // Also delete from Supabase if connected so it does not reappear on sync
    try {
      const client = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
      if (client) {
        const [yStr, mStr] = targetMonth.split('-');
        const y = parseInt(yStr, 10);
        const m = parseInt(mStr, 10);
        if (y && m) {
          const startIso = `${yStr}-${mStr}-01T00:00:00.000Z`;
          const nextY = m === 12 ? y + 1 : y;
          const nextM = m === 12 ? '01' : String(m + 1).padStart(2, '0');
          const endIso = `${nextY}-${nextM}-01T00:00:00.000Z`;
          await client.from('financial_transactions').delete().gte('txn_date', startIso).lt('txn_date', endIso);
        }
      }
    } catch (sbErr) {
      console.warn('Supabase month delete warning:', sbErr);
    }

    populateGlobalFilterOptions(false);
    applyGlobalFilters();
    updateArchiveBadge();
    populateDeleteMonthOptions();

    const status = document.getElementById('data-hub-archive-status');
    const badge = document.getElementById('gf-status-badge');
    if (status && badge) status.textContent = badge.textContent || '—';

    showToast(`تم حذف بيانات شهر ${targetMonth} (${toRemoveCount.toLocaleString('en-US')} حركة) بنجاح.`, 'success', 6000);
  }
  window.deleteMonthFromArchive = deleteMonthFromArchive;

  async function clearCumulativeTransactionsArchive() {
    showToast('تفريغ الأرشيف موقوف مؤقتًا حفاظًا على سلامة البيانات.', 'info', 7000);
    return;
    const count = (masterOriginalData || []).length;
    if (!confirm('هل أنت متأكد من مسح جميع الحركات اليومية المخزنة في الأرشيف (' + count.toLocaleString('en-US') + ' حركة)؟\n\nسيتم مسح الأرشيف التراكمي وإعادة ضبط الفلاتر لتتمكن من رفع شيتات جديدة من البداية.')) {
      return;
    }

    try {
      const db = await openTransactionsDB();
      if (db) {
        const tx = db.transaction(TRANSACTIONS_STORE_NAME, 'readwrite');
        tx.objectStore(TRANSACTIONS_STORE_NAME).clear();
      }
    } catch (e) {}

    try {
      localStorage.removeItem('fa_cumulative_transactions');
      localStorage.removeItem('fa_has_stored_archive');
      localStorage.removeItem('fa_archive_records_count');
      localStorage.removeItem('fa_archive_saved_at');
      clearChunkedLocalStorage('fa_cumulative_part_');
    } catch (e) {}

    masterOriginalData = [];
    globalData = [];
    currentFilteredData = [];
    window.isUsingSampleTransactions = false;

    populateGlobalFilterOptions(false);
    resetGlobalFilters();
    updateArchiveBadge();

    const btn = document.getElementById('btn-upload-daily');
    const label = document.getElementById('btn-daily-label');
    const icon = document.getElementById('btn-daily-icon');
    if (btn && label) {
      btn.style.background = '';
      btn.style.boxShadow = '';
      if (icon) icon.className = 'fa-solid fa-file-excel';
      label.innerText = 'رفع الشيت اليومي';
      btn.setAttribute('data-tooltip', 'رفع الشيت اليومي');
      btn.title = 'رفع الشيت اليومي';
      const bBadge = document.getElementById('btn-daily-badge');
      if (bBadge) bBadge.style.display = 'none';
    }
    const banner = document.getElementById('daily-sheet-success-banner');
    if (banner) banner.style.display = 'none';
    try { localStorage.removeItem('fa_last_daily_sheet'); } catch (e) {}
    showToast('تم بنجاح تفريغ أرشيف الحركات اليومية بالكامل. يمكنك الآن رفع شيتات جديدة.', 'info', 6000);
  }

  // ===================== SAFE DATA PURGE (LOCAL + SUPABASE) =====================
  function onDeleteScopeChange() {
    const scope = document.getElementById('delete-data-scope')?.value || 'day';
    const dayWrap = document.getElementById('delete-data-day-wrap');
    const monthWrap = document.getElementById('delete-data-month-wrap');
    if (dayWrap) dayWrap.style.display = scope === 'day' ? '' : 'none';
    if (monthWrap) monthWrap.style.display = scope === 'month' ? '' : 'none';
  }
  window.onDeleteScopeChange = onDeleteScopeChange;

  function deleteRangeBounds(scope, day, month) {
    if (scope === 'day') {
      const d = new Date(day + 'T00:00:00Z');
      if (isNaN(+d)) return null;
      const next = new Date(d);
      next.setUTCDate(next.getUTCDate() + 1);
      return { from: day, to: next.toISOString().slice(0, 10) };
    }
    if (scope === 'month') {
      const m = /^(\d{4})-(\d{2})$/.exec(month);
      if (!m) return null;
      const y = parseInt(m[1], 10), mo = parseInt(m[2], 10);
      const nextY = mo === 12 ? y + 1 : y;
      const nextM = mo === 12 ? 1 : mo + 1;
      return { from: month + '-01', to: nextY + '-' + String(nextM).padStart(2, '0') + '-01' };
    }
    return null;
  }

  async function fetchCloudRowsForPurge(client, bounds) {
    const all = [];
    let cursor = null;
    for (;;) {
      let q = client.from('financial_transactions').select('*').order('id', { ascending: true }).limit(1000);
      q = bounds ? q.gte('sheet_date', bounds.from).lt('sheet_date', bounds.to) : q.gte('id', 0);
      if (cursor !== null) q = q.gt('id', cursor);
      const { data, error } = await q;
      if (error) throw error;
      if (!data || !data.length) break;
      all.push(...data);
      cursor = data[data.length - 1].id;
      if (data.length < 1000) break;
    }
    return all;
  }

  function downloadPurgeBackup(payload) {
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    const blob = new Blob([JSON.stringify({ app: 'financial-analytics-app', kind: 'pre-delete-backup', exportedAt: new Date().toISOString(), ...payload })], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'financial-analytics-pre-delete-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function purgeAnalyticsData() {
    const statusEl = document.getElementById('delete-data-status');
    const setStatus = t => { if (statusEl) statusEl.textContent = t; };
    const sessionUser = (typeof getActiveSessionUser === 'function') ? getActiveSessionUser() : null;
    if (!sessionUser || sessionUser.role !== 'admin') {
      showToast('الحذف متاح للمدير فقط.', 'error');
      return;
    }

    const scope = document.getElementById('delete-data-scope')?.value || 'day';
    const source = document.getElementById('delete-data-source')?.value || 'both';
    const day = document.getElementById('delete-data-day')?.value || '';
    const month = document.getElementById('delete-data-month')?.value || '';
    if (scope === 'day' && !/^\d{4}-\d{2}-\d{2}$/.test(day)) { showToast('اختر اليوم المطلوب حذفه أولاً.', 'warning'); return; }
    if (scope === 'month' && !/^\d{4}-\d{2}$/.test(month)) { showToast('اختر الشهر المطلوب حذفه أولاً.', 'warning'); return; }

    const bounds = deleteRangeBounds(scope, day, month);
    const client = window.supabaseClient || (typeof supabaseClient !== 'undefined' ? supabaseClient : null);
    if (source !== 'local' && !client) { showToast('تعذر الاتصال بـ Supabase.', 'error'); return; }

    // 1) عدّ الحركات المستهدفة قبل أي حذف
    let cloudCount = 0;
    if (source !== 'local') {
      let q = client.from('financial_transactions').select('id', { count: 'exact', head: true });
      q = bounds ? q.gte('sheet_date', bounds.from).lt('sheet_date', bounds.to) : q.gte('id', 0);
      const { count, error } = await q;
      if (error) { showToast('تعذر قراءة عدد الحركات من السحابة: ' + (error.message || ''), 'error'); return; }
      cloudCount = count || 0;
    }

    const localSource = (Array.isArray(masterOriginalData) && masterOriginalData.length > 0) ? masterOriginalData : (globalData || []);
    const matchLocal = r => {
      if (scope === 'all') return true;
      const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
      if (!d) return false;
      return scope === 'day' ? d.fullDate === day : d.yearMonth === month;
    };
    const localCount = source === 'cloud' ? 0 : localSource.filter(matchLocal).length;

    if (localCount === 0 && cloudCount === 0) { showToast('لا توجد بيانات مطابقة للحذف.', 'info'); return; }

    // 2) تأكيد صريح
    const scopeLabel = scope === 'day' ? ('يوم ' + day) : scope === 'month' ? ('شهر ' + month) : 'كل البيانات';
    const targetLabel = source === 'both' ? 'من المنصة و Supabase' : source === 'local' ? 'من هذا الجهاز' : 'من Supabase';
    const lines = [];
    if (source !== 'cloud') lines.push('• ' + localCount.toLocaleString('en-US') + ' حركة محلية');
    if (source !== 'local') lines.push('• ' + cloudCount.toLocaleString('en-US') + ' حركة في Supabase');
    if (!confirm('هتحذف ' + scopeLabel + ' ' + targetLabel + ':\n' + lines.join('\n') + '\n\nالحذف نهائي ولا يمكن الرجوع فيه. متأكد؟')) return;
    if (scope === 'all' && !confirm('تأكيد أخير: حذف كل البيانات ' + targetLabel + '؟')) return;

    // 3) نسخة احتياطية إلزامية قبل الحذف
    try {
      const backup = {
        scope,
        source,
        bounds,
        localRows: source !== 'cloud' ? localSource.filter(matchLocal) : [],
        cloudRows: source !== 'local' ? await fetchCloudRowsForPurge(client, bounds) : []
      };
      downloadPurgeBackup(backup);
    } catch (err) {
      showToast('تعذر إنشاء النسخة الاحتياطية قبل الحذف، وتم إلغاء العملية: ' + (err.message || ''), 'error', 8000);
      return;
    }

    // 4) الحذف المحلي (الأرشيف والواجهة)
    let localDeleted = 0;
    if (source !== 'cloud') {
      const remaining = localSource.filter(r => !matchLocal(r));
      localDeleted = localSource.length - remaining.length;
      masterOriginalData = remaining;
      globalData = remaining;
      currentFilteredData = remaining;
      window.masterOriginalData = remaining;
      window.globalData = remaining;
      window.__currentDatasetVersion = Date.now();
      window.__tabRenderCache = {};
      if (remaining.length === 0) {
        try {
          const db = await openTransactionsDB();
          if (db) {
            await new Promise(resolve => {
              const tx = db.transaction(TRANSACTIONS_STORE_NAME, 'readwrite');
              tx.objectStore(TRANSACTIONS_STORE_NAME).clear();
              tx.oncomplete = tx.onerror = tx.onabort = () => { db.close(); resolve(); };
            });
          }
        } catch (e) {}
        try {
          localStorage.removeItem('fa_cumulative_transactions');
          localStorage.removeItem('fa_has_stored_archive');
          localStorage.removeItem('fa_archive_records_count');
          localStorage.removeItem('fa_archive_saved_at');
          localStorage.removeItem('fa_last_daily_sheet');
          clearChunkedLocalStorage('fa_cumulative_part_');
        } catch (e) {}
      } else {
        await persistCumulativeTransactions(remaining);
      }
      try { if (typeof window.clearRangeArchive === 'function') await window.clearRangeArchive(); } catch (e) {}
      populateGlobalFilterOptions(false);
      applyGlobalFilters();
      updateArchiveBadge();
    }

    // 5) الحذف من Supabase
    let cloudDeleted = 0;
    let cloudError = '';
    if (source !== 'local') {
      let del = client.from('financial_transactions').delete();
      del = bounds ? del.gte('sheet_date', bounds.from).lt('sheet_date', bounds.to) : del.gte('id', 0);
      const { error } = await del;
      if (error) cloudError = error.message || 'خطأ غير معروف';
      else cloudDeleted = cloudCount;
      try { if (typeof window.clearRangeArchive === 'function') await window.clearRangeArchive(); } catch (e) {}
    }

    // 6) تقرير النتيجة
    const done = [];
    if (source !== 'cloud') done.push('حُذفت ' + localDeleted.toLocaleString('en-US') + ' حركة محلية');
    if (source !== 'local') done.push(cloudError ? ('فشل حذف السحابة: ' + cloudError) : ('حُذفت ' + cloudDeleted.toLocaleString('en-US') + ' حركة من Supabase'));
    if (typeof logAudit === 'function') logAudit('data_purge', { scope, source, bounds, local_deleted: localDeleted, cloud_deleted: cloudDeleted, cloud_error: cloudError || null });
    setStatus(done.join(' | ') + ' — ' + new Date().toLocaleTimeString('ar-SA-u-nu-latn'));
    showToast(cloudError ? 'تم الحذف المحلي، لكن حذف السحابة فشل.' : 'تم الحذف بنجاح.', cloudError ? 'warning' : 'success', 6000);
    if (!cloudError && source !== 'local' && scope !== 'all') {
      showToast('لو هترفع نفس الملف تاني، امسح سجل الإيصالات من SQL Editor: delete from analytics_ingest.receipts;', 'info', 9000);
    }
  }
  window.purgeAnalyticsData = purgeAnalyticsData;

  function purgeSoldCarsFromOperations(data) {
    if (!data || !Array.isArray(data)) return;
    const soldPlates = new Set();
    data.forEach(r => {
      const text = normalizeFleetArabic(String(r['رقم اللوحة'] || '') + ' ' + String(r['البــيـان'] || '') + ' ' + String(r['نوع الحركة'] || '') + ' ' + String(r['ملاحظات'] || '') + ' ' + String(r['الحالة'] || ''));
      const p = String(r['رقم اللوحة'] || '').trim();
      if (p && (
        text.includes('بيع سيار') || text.includes('مباع') || text.includes('هلاك كلي') || text.includes('تالف') || text.includes('شطب') || text.includes('تشليح')
      )) {
        soldPlates.add(p);
      }
    });
    if (soldPlates.size > 0 && window.companyFleet && window.companyFleet.length > 0) {
      const bCount = window.companyFleet.length;
      window.companyFleet = window.companyFleet.filter(c => !soldPlates.has(c.plate));
      if (window.companyFleet.length !== bCount) {
        try { localStorage.setItem('fa_company_fleet', JSON.stringify(window.companyFleet)); } catch (e) {}
        updateFleetBadges();
      }
    }
  }

  function updateArchiveBadge() {
    const badge = document.getElementById('gf-status-badge');
    const txt = document.getElementById('gf-count-text');
    const total = (masterOriginalData || globalData || []).length;

    const distinctDays = new Set();
    (masterOriginalData || globalData || []).forEach(r => {
      const d = extractRowDate(r);
      if (d) distinctDays.add(d.fullDate);
    });

    if (badge && txt) {
      if (isGlobalFilteringActive) {
        badge.classList.add('filtered');
        txt.innerHTML = 'مصفى: <strong>' + (currentFilteredData || []).length + '</strong> من <strong>' + total + '</strong> حركة';
      } else {
        badge.classList.remove('filtered');
        txt.innerHTML = 'الحركات المعروضة: <strong>' + total + '</strong> حركة (' + distinctDays.size + ' أيام)';
      }
      const summary = document.getElementById('data-hub-archive-status');
      if (summary) summary.textContent = txt.textContent;
    }
  }

  function processRawJsonData(data, isInitialLoad = true) {
    if (!data || !Array.isArray(data)) return;

    if (data.length === 0) {
      currentFilteredData = [];
      const revEl = document.getElementById('kpi-revenue'); if (revEl) revEl.innerText = '0.00';
      const expEl = document.getElementById('kpi-expense'); if (expEl) expEl.innerText = '0.00';
      const profEl = document.getElementById('kpi-profit'); if (profEl) profEl.innerText = '0.00';
      const margEl = document.getElementById('kpi-margin'); if (margEl) margEl.innerText = '0.0%';
      const cashEl = document.getElementById('stat-cashflow'); if (cashEl) cashEl.innerText = '0K';
      const assetEl = document.getElementById('stat-assets'); if (assetEl) assetEl.innerText = '0 فروع';
      const grwEl = document.getElementById('stat-growth'); if (grwEl) grwEl.innerText = '0x';
      const roiEl = document.getElementById('stat-roi'); if (roiEl) roiEl.innerText = '0K خصم';
      const tbody = document.getElementById('table-body');
      if (tbody) tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:2rem; color:#64748b;">لا توجد حركات مطابقة للفلاتر المحددة</td></tr>';
      const cntEl = document.getElementById('record-count-badge'); if (cntEl) cntEl.innerText = '0 حركة مسجلة';
      const alertBanner = document.getElementById('filter-empty-alert');
      if (alertBanner) alertBanner.style.display = isGlobalFilteringActive ? 'flex' : 'none';
      updateArchiveBadge();
      if (typeof updateAIExecutiveBriefing === 'function') {
        updateAIExecutiveBriefing([], {}, 0, 0, 0, 0);
      }
      const elActBr = document.getElementById('pulse-active-branches'); if (elActBr) elActBr.innerText = '0 فروع';
      const elTopBr = document.getElementById('pulse-top-branch'); if (elTopBr) elTopBr.innerText = '-';
      const elHandovers = document.getElementById('pulse-handovers-val'); if (elHandovers) elHandovers.innerText = '0 ر.س';
      const elPeak = document.getElementById('peak-badge'); if (elPeak) elPeak.innerText = 'لا توجد بيانات';
      if (typeof perfChartInstance !== 'undefined' && perfChartInstance) {
        perfChartInstance.data.labels = [];
        perfChartInstance.data.datasets[0].data = [];
        perfChartInstance.data.datasets[1].data = [];
        perfChartInstance.update('none');
      }
      return;
    }

    const alertBanner = document.getElementById('filter-empty-alert');
    if (alertBanner) alertBanner.style.display = 'none';

    if (isInitialLoad) {
      masterOriginalData = data;
      globalData = data;
      window.masterOriginalData = data;
      window.globalData = data;
      populateGlobalFilterOptions(false);
      updateArchiveBadge();
    }
    currentFilteredData = data;
    globalData = masterOriginalData && masterOriginalData.length > 0 ? masterOriginalData : data;
    window.masterOriginalData = masterOriginalData;
    window.globalData = globalData;

    // Auto-purge any sold or scrap car identified in daily operations
    if (data && Array.isArray(data)) {
      const soldPlates = new Set();
      data.forEach(r => {
        const text = normalizeFleetArabic(`${r['رقم اللوحة'] || ''} ${r['البــيـان'] || ''} ${r['نوع الحركة'] || ''} ${r['ملاحظات'] || ''} ${r['الحالة'] || ''}`);
        const p = String(r['رقم اللوحة'] || '').trim();
        if (p && (
          text.includes('بيع سيار') || text.includes('مباع') || text.includes('هلاك كلي') || text.includes('تالف') || text.includes('شطب') || text.includes('تشليح')
        )) {
          soldPlates.add(p);
        }
      });
      if (soldPlates.size > 0 && window.companyFleet && window.companyFleet.length > 0) {
        const bCount = window.companyFleet.length;
        window.companyFleet = window.companyFleet.filter(c => !soldPlates.has(c.plate));
        if (window.companyFleet.length !== bCount) {
          try { localStorage.setItem('fa_company_fleet', JSON.stringify(window.companyFleet)); } catch (e) {}
          updateFleetBadges();
        }
      }
    }

    let totalInflow = 0;
    let totalOutflow = 0;
    let totalDiscounts = 0;
    let totalHandovers = 0;

    const branchInflow = {};
    const paymentMethods = {
      'بطاقة مدى (شبكة)': 0,
      'تحويل بنكي': 0,
      'نقداً (كاش)': 0,
      'تابي (تقسيط)': 0,
      'أخرى': 0
    };

    preParseRows(data);
    data.forEach(row => {
      const inVal = row._inVal !== undefined ? row._inVal : (parseFloat(String(row['قبض'] || row['inflow'] || row['المبلغ'] || 0).replace(/[^\d.-]/g, '')) || 0);
      const outVal = row._outVal !== undefined ? row._outVal : (parseFloat(String(row['صرف'] || row['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0);
      totalInflow += inVal;
      totalOutflow += outVal;

      // Extract discounts
      const note = String(row['البــيـان'] || '');
      const action = String(row['نوع الحركة'] || '');
      if (action.includes('خصم') || note.includes('خصم')) {
        const match = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        if (match) {
          totalDiscounts += parseFloat(match[1].replace(/,/g, '')) || 0;
        } else if (outVal > 0) {
          totalDiscounts += outVal;
        }
      }

      // Extract branch handovers
      if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
        totalHandovers += outVal;
      }

      // Branch
      const branch = row._branch || String(row['اسم الفرع'] || row['الفرع'] || 'عام').trim();
      branchInflow[branch] = (branchInflow[branch] || 0) + inVal;

      // Payment Category
      const payStr = (String(row['طريقة الدفع'] || '') + ' ' + String(row['نوع العملية'] || '') + ' ' + String(row['من حساب'] || '')).toLowerCase();
      if (payStr.includes('مدى') || payStr.includes('شبكة') || payStr.includes('بطاقة')) {
        paymentMethods['بطاقة مدى (شبكة)'] += inVal;
      } else if (payStr.includes('تحويل') || payStr.includes('الراجحى') || payStr.includes('بنك')) {
        paymentMethods['تحويل بنكي'] += inVal;
      } else if (payStr.includes('تابي')) {
        paymentMethods['تابي (تقسيط)'] += inVal;
      } else if (payStr.includes('نقد') || payStr.includes('كاش')) {
        paymentMethods['نقداً (كاش)'] += inVal;
      } else if (inVal > 0) {
        paymentMethods['أخرى'] += inVal;
      }
    });

    const netProfit = totalInflow - totalOutflow;
    const margin = totalInflow > 0 ? (netProfit / totalInflow * 100) : 0;

    // Update UI Cards with smooth 600ms count-up
    animateKpiNumber(document.getElementById('kpi-revenue'), totalInflow, '', 2);
    animateKpiNumber(document.getElementById('kpi-expense'), totalOutflow, '', 2);
    animateKpiNumber(document.getElementById('kpi-profit'), netProfit, '', 2);
    animateKpiNumber(document.getElementById('kpi-margin'), margin, '%', 1);

    document.getElementById('stat-cashflow').innerText = (totalInflow / 1000).toFixed(1) + 'K';
    document.getElementById('stat-assets').innerText = Object.keys(branchInflow).length + ' فروع';
    document.getElementById('stat-growth').innerText = ((totalInflow / (totalOutflow || 1))).toFixed(1) + 'x';
    document.getElementById('stat-roi').innerText = (totalDiscounts / 1000).toFixed(1) + 'K خصم';

    // Update Performance Chart (Branches)
    if (typeof updateDashboardPerformanceChart === 'function') {
      updateDashboardPerformanceChart(data);
    }

    // Update Donut Chart
    const payLabels = Object.keys(paymentMethods).filter(k => paymentMethods[k] > 0);
    const payVals = payLabels.map(k => paymentMethods[k]);
    if (payVals.length > 0 && typeof donutChartInstance !== 'undefined' && donutChartInstance) {
      const isDarkDonut = document.body.classList.contains('dark-theme');
      donutChartInstance.data.labels = payLabels;
      donutChartInstance.data.datasets[0].data = payVals;
      donutChartInstance.data.datasets[0].backgroundColor = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#6366F1'];
      donutChartInstance.data.datasets[0].borderColor = isDarkDonut ? '#121A30' : '#FFFFFF';
      donutChartInstance.data.datasets[0].borderWidth = 2;
      donutChartInstance.data.datasets[0].borderRadius = 8;
      donutChartInstance.data.datasets[0].spacing = 3;
      if (donutChartInstance.options?.plugins?.legend?.labels) {
        donutChartInstance.options.plugins.legend.labels.color = isDarkDonut ? '#E2E8F0' : '#0F172A';
        donutChartInstance.options.plugins.legend.labels.usePointStyle = true;
        donutChartInstance.options.plugins.legend.labels.pointStyle = 'circle';
      }
      donutChartInstance.update();
    }

    // Call Home Dashboard Power Analytics Engine
    if (typeof renderHomeDashboardPowerAnalytics === 'function') {
      renderHomeDashboardPowerAnalytics(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers);
    }
    if (typeof updateAIExecutiveBriefing === 'function') {
      updateAIExecutiveBriefing(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers);
    }

    // Lazy rendering: only re-render the currently active tab; other tabs render on demand via switchSection()
    try {
      const activeTab = (typeof currentActiveTab !== 'undefined' && currentActiveTab) ? currentActiveTab : 'dashboard';
      if (activeTab === 'table' && typeof renderTable === 'function') renderTable(data);
      else if (activeTab === 'fleet' && typeof renderFleetView === 'function') renderFleetView();
      else if (activeTab === 'contracts' && typeof renderContractsView === 'function') renderContractsView();
      else if (activeTab === 'branches' && typeof renderBranchesView === 'function') renderBranchesView();
      else if (activeTab === 'comparisons') {
        if (typeof populateComparisonDropdowns === 'function') populateComparisonDropdowns();
        if (typeof runPeriodComparison === 'function') runPeriodComparison();
      }
      else if (activeTab === 'forecast' && typeof renderForecastView === 'function') renderForecastView();
      if (isInitialLoad && typeof populateComparisonDropdowns === 'function') {
        populateComparisonDropdowns();
      }
    } catch (e) {
      console.warn('Subsystem view refresh error:', e);
    }

    if (isInitialLoad && data && data.length > 0) {
      runSmartAuditAnomalies(data);
    }
  }

  // ===================== SAVED FILTER PRESETS & SMART AUDIT ANOMALIES =====================
  function getSavedFilterPresets() {
    try {
      const raw = localStorage.getItem('fa_filter_presets');
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function renderFilterPresetsBar() {
    const bar = document.getElementById('gf-presets-bar');
    if (!bar) return;
    const presets = getSavedFilterPresets();
    if (presets.length === 0) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = '<span style="font-size:0.73rem; font-weight:800; color:#64748b;"><i class="fa-solid fa-bookmark" style="color:#0284c7;"></i> مشاهد محفوظة:</span>' +
      presets.map((p, idx) => `
        <span class="gf-preset-pill">
          <button type="button" class="gf-preset-apply" onclick="applyFilterPreset(${idx})">${p.name}</button>
          <button type="button" class="gf-preset-del" onclick="deleteFilterPreset(${idx})" title="حذف">&times;</button>
        </span>
      `).join('');
  }
  window.renderFilterPresetsBar = renderFilterPresetsBar;

  function saveCurrentFilterPreset() {
    const hasActive = (msFilterState.month.length || msFilterState.day.length || msFilterState.branch.length || msFilterState.action.length || msFilterState.payment.length || msFilterState.employee.length);
    if (!hasActive) {
      if (typeof showToast === 'function') showToast('اختر فلتر واحد على الأقل قبل الحفظ.', 'info');
      return;
    }
    const defaultName = [
      msFilterState.branch[0] || '',
      msFilterState.month[0] || '',
      msFilterState.payment[0] || ''
    ].filter(Boolean).join(' • ') || 'مشهد مخصص';
    const name = prompt('اسم المشهد المحفوظ:', defaultName);
    if (!name || !name.trim()) return;
    const presets = getSavedFilterPresets();
    presets.unshift({
      name: name.trim(),
      state: {
        month: [...msFilterState.month],
        day: [...msFilterState.day],
        branch: [...msFilterState.branch],
        action: [...msFilterState.action],
        payment: [...msFilterState.payment],
        employee: [...msFilterState.employee]
      }
    });
    try { localStorage.setItem('fa_filter_presets', JSON.stringify(presets.slice(0, 12))); } catch (e) {}
    renderFilterPresetsBar();
    if (typeof showToast === 'function') showToast(`تم حفظ المشهد "${name.trim()}" بنجاح`, 'success');
  }
  window.saveCurrentFilterPreset = saveCurrentFilterPreset;

  function applyFilterPreset(idx) {
    const presets = getSavedFilterPresets();
    const p = presets[idx];
    if (!p || !p.state) return;
    ['month', 'day', 'branch', 'action', 'payment', 'employee'].forEach(k => {
      msFilterState[k] = Array.isArray(p.state[k]) ? [...p.state[k]] : [];
      if (typeof syncMultiSelectUI === 'function') syncMultiSelectUI(k);
    });
    if (typeof updateMultiDaysOptions === 'function') updateMultiDaysOptions();
    applyGlobalFilters();
  }
  window.applyFilterPreset = applyFilterPreset;

  function deleteFilterPreset(idx) {
    const presets = getSavedFilterPresets();
    presets.splice(idx, 1);
    try { localStorage.setItem('fa_filter_presets', JSON.stringify(presets)); } catch (e) {}
    renderFilterPresetsBar();
  }
  window.deleteFilterPreset = deleteFilterPreset;

  document.addEventListener('DOMContentLoaded', renderFilterPresetsBar);

  function runSmartAuditAnomalies(rows) {
    try {
      if (!Array.isArray(rows) || rows.length === 0 || typeof systemNotifications === 'undefined') return;
      const seenVouchers = new Set();
      let dupCount = 0;
      let highDiscCount = 0;

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const vNo = String(r['رقم السند'] || '').trim();
        const inVal = r._inVal !== undefined ? r._inVal : 0;
        const outVal = r._outVal !== undefined ? r._outVal : 0;
        const dKey = (r._parsedDate && r._parsedDate.fullDate) ? r._parsedDate.fullDate : '';
        if (vNo && vNo !== '-' && inVal > 0) {
          const sig = `${vNo}|${inVal}|${dKey}`;
          if (seenVouchers.has(sig)) dupCount++;
          else seenVouchers.add(sig);
        }
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        if ((act.includes('خصم') || note.includes('خصم')) && outVal >= 500) {
          highDiscCount++;
        }
      }

      // تنبيهات إضافية: صافي الشهر سالب / شيت أمس ناقص / فرع متراجع
      const amountOf = v => { const n = Number(String(v ?? '').replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? n : 0; };
      const dateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' });
      const todayStr = dateFmt.format(new Date());
      const ym = todayStr.slice(0, 7);
      const dayOfMonth = Number(todayStr.slice(8, 10));
      const prevFirstOrd = Math.floor(Date.parse(ym + '-01T00:00:00Z') / 86400000) - 1;
      const prevYm = new Date(prevFirstOrd * 86400000).toISOString().slice(0, 7);
      const daysWithData = new Set();
      let monthNet = 0;
      const branchNow = new Map(), branchPrev = new Map();
      rows.forEach(r => {
        const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
        if (!d || !d.fullDate) return;
        const b = String(r['اسم الفرع'] || 'غير محدد').trim() || 'غير محدد';
        const inv = amountOf(r['قبض'] ?? r['القبض']);
        const outv = amountOf(r['صرف'] ?? r['الصرف']);
        if (d.yearMonth === ym) {
          daysWithData.add(d.fullDate);
          monthNet += inv - outv;
          branchNow.set(b, (branchNow.get(b) || 0) + inv);
        } else if (d.yearMonth === prevYm && Number(d.day) <= dayOfMonth) {
          branchPrev.set(b, (branchPrev.get(b) || 0) + inv);
        }
      });
      const yesterday = new Date(Date.parse(todayStr + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
      const staleSheet = daysWithData.size > 0 && !daysWithData.has(yesterday) && !daysWithData.has(todayStr);
      let declined = [];
      if (branchNow.size > 0) {
        branchPrev.forEach((prevVal, b) => {
          const nowVal = branchNow.get(b) || 0;
          if (prevVal >= 1000 && nowVal < prevVal * 0.7) declined.push(b);
        });
      }
      declined = declined.slice(0, 3);

      systemNotifications = systemNotifications.filter(n => n.id !== 'notif_smart_audit');
      const parts = [];
      if (dupCount > 0) parts.push(`${dupCount} سند مكرر محتمل`);
      if (highDiscCount > 0) parts.push(`${highDiscCount} خصم استثنائي (>= 500 ر.س)`);
      if (staleSheet) parts.push('لا توجد حركات مسجلة ليوم أمس');
      if (monthNet < 0) parts.push('صافي الشهر الحالي سالب');
      if (declined.length) parts.push('فروع متراجعة عن الشهر الماضي: ' + declined.map(b => String(b).replace(/[<>&"]/g, '')).join('، '));
      if (parts.length) {
        systemNotifications.unshift({
          id: 'notif_smart_audit',
          title: 'تنبيهات ذكية من المنصة',
          message: `تم رصد: ${parts.join(' · ')}.`,
          time: 'فحص فوري',
          type: 'warning',
          icon: 'fa-solid fa-shield-halved',
          read: false,
          actionName: highDiscCount > 0 ? 'مراجعة الخصومات' : 'لوحة القيادة',
          actionFn: highDiscCount > 0 ? "switchSection('discounts'); closeNotificationsPanel();" : "switchSection('dashboard'); closeNotificationsPanel();"
        });
        if (typeof renderNotificationsUI === 'function') renderNotificationsUI();
      }
    } catch (e) {}
  }

  // ===================== 600ms KPI COUNT-UP & REMOVABLE FILTER CHIPS =====================
  function animateKpiNumber(el, targetVal, suffix = '', decimals = 0) {
    if (!el) return;
    const prev = parseFloat(String(el.getAttribute('data-val') || '0')) || 0;
    const end = parseFloat(targetVal) || 0;
    el.setAttribute('data-val', String(end));
    if (Math.abs(end - prev) < 0.01) {
      el.innerText = end.toLocaleString('en-US', { maximumFractionDigits: decimals }) + suffix;
      return;
    }
    const startTs = performance.now();
    const dur = 600;
    function step(now) {
      const p = Math.min(1, (now - startTs) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = prev + (end - prev) * eased;
      el.innerText = cur.toLocaleString('en-US', { maximumFractionDigits: decimals }) + suffix;
      if (p < 1) requestAnimationFrame(step);
      else el.innerText = end.toLocaleString('en-US', { maximumFractionDigits: decimals }) + suffix;
    }
    requestAnimationFrame(step);
  }

  function renderActiveFilterChips() {
    const wrap = document.getElementById('gf-active-chips');
    if (!wrap) return;
    const chips = [];
    const labels = { month: 'شهر', day: 'يوم', branch: 'فرع', action: 'حركة', payment: 'دفع', employee: 'موظف' };
    ['month', 'day', 'branch', 'action', 'payment', 'employee'].forEach(k => {
      (msFilterState[k] || []).forEach(val => {
        chips.push({ key: k, val, text: `${labels[k]}: ${val}` });
      });
    });
    const advCount = (msFilterState.action.length + msFilterState.payment.length + msFilterState.employee.length);
    const advBadge = document.getElementById('gf-adv-count');
    if (advBadge) {
      advBadge.innerText = advCount;
      advBadge.style.display = advCount > 0 ? 'inline-flex' : 'none';
    }
    if (chips.length === 0) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }
    wrap.style.display = 'flex';
    wrap.innerHTML = chips.map(c => {
      const safeVal = String(c.val).replace(/'/g, "\\'");
      return `<span class="gf-active-chip"><span>${c.text}</span><button type="button" onclick="removeFilterChip('${c.key}','${safeVal}')" title="إزالة">&times;</button></span>`;
    }).join('');
  }
  window.renderActiveFilterChips = renderActiveFilterChips;

  function removeFilterChip(key, val) {
    if (!msFilterState[key]) return;
    msFilterState[key] = msFilterState[key].filter(v => v !== val);
    if (typeof syncMultiSelectUI === 'function') syncMultiSelectUI(key);
    if (key === 'month' && typeof updateMultiDaysOptions === 'function') updateMultiDaysOptions();
    applyGlobalFilters();
  }
  window.removeFilterChip = removeFilterChip;
