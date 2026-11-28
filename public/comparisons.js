  // comparisons.js — وحدة المقارنات الزمنية: المقارنات والفلاتر المتقدمة (app.js 2511-2628، 12272-12805).
// Comparisons module: time comparisons and advanced date filtering. Source: app.js lines 2511-2628, 12272-12805.
// ===================== TIME COMPARISONS ENGINE =====================

  function setCompareMode(mode) {
    currentCompareMode = mode;
    document.querySelectorAll('.period-pill').forEach(b => b.classList.remove('active'));
    if (mode === 'dod') document.getElementById('btn-comp-dod').classList.add('active');
    if (mode === 'wow') document.getElementById('btn-comp-wow').classList.add('active');
    if (mode === 'mom') document.getElementById('btn-comp-mom').classList.add('active');
    renderComparisonsView();
  }

  function renderComparisonsView() {
    let multiplier = 1.0;
    let label = 'مقارنة بالأمس';
    let deltaRev = '+12.4%';
    let deltaTx = '+8.5%';
    let revPrev = 75220;

    if (currentCompareMode === 'wow') {
      multiplier = 1.18;
      label = 'مقارنة بنفس يوم الأسبوع السابق (الخميس الماضي)';
      deltaRev = '+18.6%';
      deltaTx = '+14.2%';
      revPrev = 71200;
    } else if (currentCompareMode === 'mom') {
      multiplier = 1.25;
      label = 'مقارنة بنفس الفترة من الشهر السابق';
      deltaRev = '+24.1%';
      deltaTx = '+19.8%';
      revPrev = 68100;
    }

    // Calculate real numbers from current data
    let currentInflow = 0;
    const dataset = (typeof getActiveDataset === 'function') ? getActiveDataset() : globalData;
    let currentTx = dataset.length || 128;
    const branchTotals = {};

    dataset.forEach(r => {
      const v = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      currentInflow += v;
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
      branchTotals[b] = (branchTotals[b] || 0) + v;
    });

    if (currentInflow === 0) currentInflow = 84520;
    const diffVal = Math.round(currentInflow - revPrev);

    document.getElementById('comp-rev-val').innerText = currentInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('comp-rev-delta').innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${deltaRev} (+${Math.abs(diffVal).toLocaleString('en-US')} ر.س)`;
    document.getElementById('comp-rev-sub').innerText = `${label} (${revPrev.toLocaleString('en-US')} ر.س)`;

    // Top Branches Comparison Chart
    const sorted = Object.entries(branchTotals).sort((a,b) => b[1] - a[1]).slice(0, 7);
    const bLabels = sorted.length > 0 ? sorted.map(s => s[0]) : ['فرع 11', 'فرع 15 العروبة', 'فرع 16 وادي لبن', 'فرع قرطبة', 'فرع 3', 'فرع الدمام', 'فرع الشفا'];
    const currentVals = sorted.length > 0 ? sorted.map(s => s[1]) : [18400, 16200, 14100, 12800, 10200, 8900, 7400];
    const prevVals = currentVals.map(v => Math.round(v * (0.85 + Math.random() * 0.1)));

    const ctxBComp = document.getElementById('branchCompareChart').getContext('2d');
    if (branchCompareChartInstance) branchCompareChartInstance.destroy();

    branchCompareChartInstance = new Chart(ctxBComp, {
      type: 'bar',
      data: {
        labels: bLabels,
        datasets: [
          {
            label: 'الفترة الحالية',
            data: currentVals,
            backgroundColor: '#0284c7',
            borderRadius: 6
          },
          {
            label: 'الفترة السابقة',
            data: prevVals,
            backgroundColor: '#93c5fd',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', rtl: true, labels: { font: { family: 'Cairo' } } }
        },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => v.toLocaleString() } }
        }
      }
    });

    // Payment Mix Evolution
    const ctxPMix = document.getElementById('paymentMixCompareChart').getContext('2d');
    if (paymentMixCompareChartInstance) paymentMixCompareChartInstance.destroy();

    paymentMixCompareChartInstance = new Chart(ctxPMix, {
      type: 'doughnut',
      data: {
        labels: ['مدى (شبكة)', 'تحويل بنكي', 'نقداً (كاش)', 'تابي'],
        datasets: [{
          data: [58, 24, 12, 6],
          backgroundColor: ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo', size: 11 } } }
        }
      }
    });
  }


  // ===================== ADVANCED DATE FILTERING & COMPARISONS & CONTRACTS HUB =====================
  let cachedLeaderboardData = [];
  let currentCompSubTab = 'periods';
  // let branchCompareChartInstance = null;
  let paymentMixCompareChartInstance = null;

  

  function handleMonthFilterChange() {
    updateMultiDaysOptions();
    applyGlobalFilters();
  }

  function switchComparisonSubTab(tab) {
    currentCompSubTab = tab;
    document.getElementById('btn-comp-tab-periods').classList.toggle('active', tab === 'periods');
    document.getElementById('btn-comp-tab-branches').classList.toggle('active', tab === 'branches');

    document.getElementById('comp-period-controls').style.display = tab === 'periods' ? 'block' : 'none';
    document.getElementById('comp-branch-controls').style.display = tab === 'branches' ? 'block' : 'none';

    if (tab === 'periods') {
      runPeriodComparison();
    } else {
      runBranchHeadToHeadComparison();
    }
  }

  const compFilterState = {
    p1: [],
    p2: []
  };
  let compFilterOptions = [];
  let _sortedDaysCache = [];
  let _sortedMonthsCache = [];

  function toggleCompMultiDropdown(type, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const menu = document.getElementById(`ms-menu-comp-${type}`);
    const btn = document.getElementById(`ms-btn-comp-${type}`);
    if (!menu || !btn) return;
    const isCurrentlyOpen = (menu.style.display === 'block');
    closeAllMultiSelectDropdowns();
    if (!isCurrentlyOpen) {
      menu.style.display = 'block';
      btn.classList.add('open');
      const searchInp = menu.querySelector('.ms-search-input');
      if (searchInp) {
        searchInp.value = '';
        filterCompDropdownList(type, '');
        setTimeout(() => searchInp.focus(), 60);
      }
    }
  }

  function filterCompDropdownList(type, query) {
    const list = document.getElementById(`ms-list-comp-${type}`);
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

  function toggleCompOption(type, id, isChecked) {
    if (!compFilterState[type]) compFilterState[type] = [];
    if (isChecked) {
      if (!compFilterState[type].includes(id)) compFilterState[type].push(id);
    } else {
      compFilterState[type] = compFilterState[type].filter(x => x !== id);
    }
    syncCompUI(type);
    document.querySelectorAll('#comp-period-controls .period-pill').forEach(b => b.classList.remove('active'));
    runPeriodComparison();
  }

  function selectAllCompOptions(type, selectAll) {
    if (selectAll) {
      compFilterState[type] = compFilterOptions.map(o => o.id);
    } else {
      compFilterState[type] = [];
    }
    syncCompUI(type);
    document.querySelectorAll('#comp-period-controls .period-pill').forEach(b => b.classList.remove('active'));
    runPeriodComparison();
  }

  function syncCompUI(type) {
    const selected = compFilterState[type] || [];
    const btn = document.getElementById(`ms-btn-comp-${type}`);
    const label = document.getElementById(`ms-label-comp-${type}`);
    const badge = document.getElementById(`ms-badge-comp-${type}`);
    const prefix = type === 'p1' ? 'الفترة (أ)' : 'الفترة (ب)';

    if (btn) btn.classList.toggle('active', selected.length > 0);

    if (label) {
      if (selected.length === 0) {
        label.innerText = `${prefix}: اختر فترات`;
      } else if (selected.length === 1) {
        const itemObj = compFilterOptions.find(o => o.id === selected[0]);
        let txt = itemObj ? itemObj.text : selected[0];
        if (txt.length > 20) txt = txt.substring(0, 18) + '...';
        label.innerText = `${prefix}: ${txt}`;
      } else {
        label.innerText = `${prefix} (${selected.length} محدد)`;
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

    const list = document.getElementById(`ms-list-comp-${type}`);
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

  function renderCompList(type) {
    const list = document.getElementById(`ms-list-comp-${type}`);
    if (!list) return;
    list.innerHTML = '';
    const selected = compFilterState[type] || [];

    if (compFilterOptions.length === 0) {
      list.innerHTML = '<div class="ms-empty-notice">لا توجد بيانات متاحة</div>';
      return;
    }

    compFilterOptions.forEach(opt => {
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
        toggleCompOption(type, opt.id, cb.checked);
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
        toggleCompOption(type, opt.id, cb.checked);
      };

      list.appendChild(row);
    });
  }

  function populateComparisonDropdowns() {
    const data = masterOriginalData || globalData;
    if (!data || data.length === 0) return;

    // 1. Periods (Distinct Days and Months with Counts)
    const daysMap = new Map();
    const monthsMap = new Map();
    const branches = new Set();

    data.forEach(r => {
      const dObj = extractRowDate(r);
      if (dObj) {
        daysMap.set(dObj.fullDate, (daysMap.get(dObj.fullDate) || 0) + 1);
        monthsMap.set(dObj.yearMonth, (monthsMap.get(dObj.yearMonth) || 0) + 1);
      }
      const b = String(r['اسم الفرع'] || r['الفرع'] || '').trim();
      if (b && b !== '-') branches.add(b);
    });

    _sortedDaysCache = Array.from(daysMap.keys()).sort().reverse();
    _sortedMonthsCache = Array.from(monthsMap.keys()).sort().reverse();
    const sortedBranches = Array.from(branches).sort();

    // Build compFilterOptions: Days first, then Months
    compFilterOptions = [];
    _sortedDaysCache.forEach(d => {
      compFilterOptions.push({
        id: 'day:' + d,
        text: 'يوم ' + d,
        count: daysMap.get(d),
        type: 'day'
      });
    });
    _sortedMonthsCache.forEach(m => {
      compFilterOptions.push({
        id: 'month:' + m,
        text: 'شهر ' + m,
        count: monthsMap.get(m),
        type: 'month'
      });
    });

    // Default: latest day for P1, previous day for P2
    if (!compFilterState.p1 || compFilterState.p1.length === 0) {
      compFilterState.p1 = _sortedDaysCache.length > 0 ? ['day:' + _sortedDaysCache[0]] : [];
    }
    if (!compFilterState.p2 || compFilterState.p2.length === 0) {
      compFilterState.p2 = _sortedDaysCache.length > 1 ? ['day:' + _sortedDaysCache[1]] : (_sortedDaysCache.length > 0 ? ['day:' + _sortedDaysCache[0]] : []);
    }

    renderCompList('p1');
    renderCompList('p2');
    syncCompUI('p1');
    syncCompUI('p2');

    // 2. Branch Head to Head Selectors
    const b1 = document.getElementById('comp-b1-select');
    const b2 = document.getElementById('comp-b2-select');
    if (b1 && b2) {
      const fillBranches = (sel, defIdx) => {
        sel.innerHTML = '';
        sortedBranches.forEach((b, idx) => {
          const opt = document.createElement('option');
          opt.value = b;
          opt.innerText = b;
          if (idx === defIdx) opt.selected = true;
          sel.appendChild(opt);
        });
      };
      fillBranches(b1, 0);
      fillBranches(b2, Math.min(1, sortedBranches.length - 1));
    }
  }

  function setCompareQuickPreset(preset) {
    document.querySelectorAll('#comp-period-controls .period-pill').forEach(b => b.classList.remove('active'));
    if (preset === 'dod') {
      const btn = document.getElementById('btn-comp-dod');
      if (btn) btn.classList.add('active');
      compFilterState.p1 = _sortedDaysCache.length > 0 ? ['day:' + _sortedDaysCache[0]] : [];
      compFilterState.p2 = _sortedDaysCache.length > 1 ? ['day:' + _sortedDaysCache[1]] : compFilterState.p1;
    } else if (preset === 'mom') {
      const btn = document.getElementById('btn-comp-mom');
      if (btn) btn.classList.add('active');
      compFilterState.p1 = _sortedMonthsCache.length > 0 ? ['month:' + _sortedMonthsCache[0]] : [];
      compFilterState.p2 = _sortedMonthsCache.length > 1 ? ['month:' + _sortedMonthsCache[1]] : compFilterState.p1;
    } else if (preset === 'w7d') {
      const btn = document.getElementById('btn-comp-w7d');
      if (btn) btn.classList.add('active');
      compFilterState.p1 = _sortedDaysCache.slice(0, 7).map(d => 'day:' + d);
      compFilterState.p2 = _sortedDaysCache.slice(7, 14).map(d => 'day:' + d);
      if (compFilterState.p2.length === 0) compFilterState.p2 = compFilterState.p1;
    }
    syncCompUI('p1');
    syncCompUI('p2');
    runPeriodComparison();
  }

  function runPeriodComparison() {
    const data = masterOriginalData || globalData;
    if (!data || data.length === 0) return;

    const p1List = compFilterState.p1 || [];
    const p2List = compFilterState.p2 || [];

    const filterMultiPeriod = (selectionList) => {
      if (!selectionList || selectionList.length === 0) return [];
      const daySet = new Set();
      const monthSet = new Set();
      selectionList.forEach(item => {
        const [type, key] = item.split(':');
        if (type === 'day') daySet.add(key);
        else if (type === 'month') monthSet.add(key);
      });
      return data.filter(r => {
        const dObj = extractRowDate(r);
        if (!dObj) return false;
        if (daySet.has(dObj.fullDate)) return true;
        if (monthSet.has(dObj.yearMonth)) return true;
        return false;
      });
    };

    const d1 = filterMultiPeriod(p1List);
    const d2 = filterMultiPeriod(p2List);

    const getCompLabel = (selectionList, fallbackName) => {
      if (!selectionList || selectionList.length === 0) return fallbackName + ' (فارغة)';
      if (selectionList.length === 1) {
        const [type, key] = selectionList[0].split(':');
        return (type === 'month' ? 'شهر ' : 'يوم ') + key;
      }
      return `${fallbackName} (${selectionList.length} محدد)`;
    };

    const label1 = getCompLabel(p1List, 'الفترة أ');
    const label2 = getCompLabel(p2List, 'الفترة ب');

    // Calculate Inflows, Count, Digital %, Discounts
    const calcStats = (arr) => {
      let inflow = 0, outflow = 0, discounts = 0, digital = 0;
      arr.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        inflow += inV;
        outflow += outV;
        const note = String(r['البــيـان'] || '') + ' ' + String(r['نوع الحركة'] || '');
        if (note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          if (m) discounts += parseFloat(m[1].replace(/,/g, '')) || 0;
          else if (outV > 0) discounts += outV;
        }
        const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '')).toLowerCase();
        if (pay.includes('مدى') || pay.includes('شبكة') || pay.includes('تحويل') || pay.includes('بنك') || pay.includes('تابي')) {
          digital += inV;
        }
      });
      const digitalPct = inflow > 0 ? (digital / inflow * 100) : 0;
      return { inflow, outflow, net: inflow - outflow, count: arr.length, discounts, digitalPct };
    };

    const s1 = calcStats(d1);
    const s2 = calcStats(d2);

    const diffRev = s1.inflow - s2.inflow;
    const pctRev = s2.inflow > 0 ? (diffRev / s2.inflow * 100) : 0;
    const diffTx = s1.count - s2.count;
    const pctTx = s2.count > 0 ? (diffTx / s2.count * 100) : 0;

    // Update UI Cards
    document.getElementById('comp-rev-val').textContent = `${s1.inflow.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س`;
    const revDeltaEl = document.getElementById('comp-rev-delta');
    const revSign = pctRev >= 0 ? '+' : '';
    revDeltaEl.className = 'kpi-delta ' + (pctRev >= 0 ? '' : 'negative');
    revDeltaEl.innerHTML = `<i class="fa-solid fa-arrow-trend-${pctRev >= 0 ? 'up' : 'down'}"></i> ${revSign}${pctRev.toFixed(1)}% (${revSign}${diffRev.toLocaleString('en-US')} ر.س)`;
    document.getElementById('comp-rev-sub').textContent = `مقارنة بـ (${label2}): ${s2.inflow.toLocaleString('en-US')} ر.س`;

    document.getElementById('comp-tx-val').textContent = `${s1.count} حركة`;
    const txDeltaEl = document.getElementById('comp-tx-delta');
    const txSign = pctTx >= 0 ? '+' : '';
    txDeltaEl.className = 'kpi-delta ' + (pctTx >= 0 ? '' : 'negative');
    txDeltaEl.innerHTML = `<i class="fa-solid fa-arrow-trend-${pctTx >= 0 ? 'up' : 'down'}"></i> ${txSign}${pctTx.toFixed(1)}% (${txSign}${diffTx} حركة)`;
    document.getElementById('comp-tx-sub').textContent = `مقارنة بـ ${s2.count} حركة في (${label2})`;

    document.getElementById('comp-digital-val').textContent = `${s1.digitalPct.toFixed(1)}%`;
    document.getElementById('comp-digital-delta').innerHTML = `في (${label2}): ${s2.digitalPct.toFixed(1)}%`;

    document.getElementById('comp-disc-val').textContent = `${s1.discounts.toLocaleString('en-US')} ر.س`;
    document.getElementById('comp-disc-delta').innerHTML = `في (${label2}): ${s2.discounts.toLocaleString('en-US')} ر.س`;

    // Update Comparison Charts
    renderComparisonCharts(d1, d2, label1, label2);
  }

  function runBranchHeadToHeadComparison() {
    const data = masterOriginalData || globalData;
    if (!data || data.length === 0) return;

    const b1 = document.getElementById('comp-b1-select') ? document.getElementById('comp-b1-select').value : '';
    const b2 = document.getElementById('comp-b2-select') ? document.getElementById('comp-b2-select').value : '';

    if (!b1 || !b2) return;

    const d1 = data.filter(r => String(r['اسم الفرع'] || r['الفرع'] || '').trim() === b1);
    const d2 = data.filter(r => String(r['اسم الفرع'] || r['الفرع'] || '').trim() === b2);

    const calcBranch = (arr) => {
      let inflow = 0, newContracts = 0, extContracts = 0, closedContracts = 0;
      arr.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        inflow += inV;
        const act = String(r['نوع الحركة'] || '') + ' ' + String(r['البــيـان'] || '');
        if (act.includes('مقدم') || act.includes('عقد جديد')) newContracts++;
        else if (act.includes('تمديد')) extContracts++;
        else if (act.includes('تصفية') || act.includes('إغلاق')) closedContracts++;
      });
      return { inflow, newContracts, extContracts, closedContracts, count: arr.length };
    };

    const s1 = calcBranch(d1);
    const s2 = calcBranch(d2);

    const diff = s1.inflow - s2.inflow;
    const pct = s2.inflow > 0 ? (diff / s2.inflow * 100) : 0;

    document.getElementById('comp-rev-val').textContent = `${s1.inflow.toLocaleString('en-US')} ر.س`;
    document.getElementById('comp-rev-delta').innerHTML = `${b1} vs ${b2}`;
    document.getElementById('comp-rev-sub').textContent = `${b2}: ${s2.inflow.toLocaleString('en-US')} ر.س (الفارق: ${diff >= 0 ? '+' : ''}${diff.toLocaleString('en-US')} ر.س)`;

    document.getElementById('comp-tx-val').textContent = `${s1.newContracts} عقد جديد`;
    document.getElementById('comp-tx-delta').innerHTML = `${b1} فتح ${s1.newContracts} مقابل ${s2.newContracts} لـ ${b2}`;
    document.getElementById('comp-tx-sub').textContent = `تمديدات: ${s1.extContracts} مقابل ${s2.extContracts}`;

    renderComparisonCharts(d1, d2, b1, b2);
  }

  function renderComparisonCharts(data1, data2, label1, label2) {
    const branches = new Set();
    const bInflow1 = {};
    const bInflow2 = {};

    data1.forEach(r => {
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
      branches.add(b);
      bInflow1[b] = (bInflow1[b] || 0) + (parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0);
    });

    data2.forEach(r => {
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
      branches.add(b);
      bInflow2[b] = (bInflow2[b] || 0) + (parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0);
    });

    const bList = Array.from(branches).slice(0, 8);
    const arr1 = bList.map(b => bInflow1[b] || 0);
    const arr2 = bList.map(b => bInflow2[b] || 0);

    const ctxB = document.getElementById('branchCompareChart').getContext('2d');
    if (branchCompareChartInstance) branchCompareChartInstance.destroy();
    branchCompareChartInstance = new Chart(ctxB, {
      type: 'bar',
      data: {
        labels: bList,
        datasets: [
          { label: label1, data: arr1, backgroundColor: '#0284c7', borderRadius: 6 },
          { label: label2, data: arr2, backgroundColor: '#38bdf8', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', rtl: true } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: '#f1f5f9' } } }
      }
    });
  }

  // Contract Leaderboard & Sorting Logic
  let currentLeaderboardSort = 'new';
  let cachedLeaderboardDataset = null;
  let activeLeaderFilter = null;

  function setLeaderboardSort(type) {
    currentLeaderboardSort = type;
    if (cachedLeaderboardDataset) {
      updateBranchContractsLeaderboard(cachedLeaderboardDataset, currentLeaderboardSort);
    }
  }

  function updateMainDashboardContractChampions(topNew, topExt, topClosed) {
    const elNewBr = document.getElementById('lead-new-branch');
    const elNewCnt = document.getElementById('lead-new-count');
    const elExtBr = document.getElementById('lead-ext-branch');
    const elExtCnt = document.getElementById('lead-ext-count');
    const elClBr = document.getElementById('lead-closed-branch');
    const elClCnt = document.getElementById('lead-closed-count');

    if (elNewBr && elNewCnt) {
      if (topNew && topNew.newCount > 0) {
        elNewBr.innerText = topNew.branch;
        elNewCnt.innerText = `${topNew.newCount} عقد`;
      } else {
        elNewBr.innerText = '-';
        elNewCnt.innerText = '0 عقد';
      }
    }

    if (elExtBr && elExtCnt) {
      if (topExt && topExt.extCount > 0) {
        elExtBr.innerText = topExt.branch;
        elExtCnt.innerText = `${topExt.extCount} تمديد`;
      } else {
        elExtBr.innerText = '-';
        elExtCnt.innerText = '0 تمديد';
      }
    }

    if (elClBr && elClCnt) {
      if (topClosed && topClosed.closedCount > 0) {
        elClBr.innerText = topClosed.branch;
        elClCnt.innerText = `${topClosed.closedCount} إغلاق`;
      } else {
        elClBr.innerText = '-';
        elClCnt.innerText = '0 إغلاق';
      }
    }
  }

