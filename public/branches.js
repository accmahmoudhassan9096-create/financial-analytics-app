  // branches.js — وحدة الفروع: تطور الفروع وعرض الفروع (app.js 1631-2510، 2972-3380).
// Branches module: branch evolution and branches view. Source: app.js lines 1631-2510, 2972-3380.
// ===================== BRANCH EVOLUTION ENGINE (UPGRADED WITH MULTI-SELECT FILTERS) =====================
  let branchEvolutionChartInstance = null;
  let bevGranularity = 'day';     // 'day' or 'month'
  let bevMetric = 'revenue';       // 'revenue', 'expenses', 'net', 'cash', 'contracts'
  let cachedBevTimeline = [];
  let bevCurrentPage = 1;
  const BEV_PAGE_SIZE = 50;

  let bevSelectedBranches = [];   // Array of branch names
  let bevSelectedMonths = [];     // Array of month keys ('YYYY-MM')
  let bevSelectedPeriods = [];    // Array of day strings or period keys
  let cachedBevBranchOptions = [];
  let cachedBevMonthOptions = [];
  let cachedBevPeriodOptions = [];

  window.toggleBevBranchMultiDropdown = function(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('ms-menu-bev-branch');
    const btn = document.getElementById('ms-btn-bev-branch');
    if (!menu || !btn) return;
    const isCurrentlyOpen = (menu.style.display === 'block');
    closeAllMultiSelectDropdowns();
    if (!isCurrentlyOpen) {
      menu.style.display = 'block';
      btn.classList.add('open');
      const searchInp = document.getElementById('ms-search-bev-branch');
      if (searchInp) setTimeout(() => searchInp.focus(), 50);
    }
  };

  window.toggleBevMonthMultiDropdown = function(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('ms-menu-bev-month');
    const btn = document.getElementById('ms-btn-bev-month');
    if (!menu || !btn) return;
    const isCurrentlyOpen = (menu.style.display === 'block');
    closeAllMultiSelectDropdowns();
    if (!isCurrentlyOpen) {
      menu.style.display = 'block';
      btn.classList.add('open');
      const searchInp = document.getElementById('ms-search-bev-month');
      if (searchInp) setTimeout(() => searchInp.focus(), 50);
    }
  };

  window.toggleBevPeriodMultiDropdown = function(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById('ms-menu-bev-period');
    const btn = document.getElementById('ms-btn-bev-period');
    if (!menu || !btn) return;
    const isCurrentlyOpen = (menu.style.display === 'block');
    closeAllMultiSelectDropdowns();
    if (!isCurrentlyOpen) {
      menu.style.display = 'block';
      btn.classList.add('open');
      const searchInp = document.getElementById('ms-search-bev-period');
      if (searchInp) setTimeout(() => searchInp.focus(), 50);
    }
  };

  window.filterBevBranchList = function(query) {
    const q = (query || '').trim().toLowerCase();
    const list = document.getElementById('ms-list-bev-branch');
    if (!list) return;
    list.querySelectorAll('.ms-item-row').forEach(row => {
      const searchStr = (row.getAttribute('data-search') || '').toLowerCase();
      row.style.display = searchStr.includes(q) ? 'flex' : 'none';
    });
  };

  window.filterBevMonthList = function(query) {
    const q = (query || '').trim().toLowerCase();
    const list = document.getElementById('ms-list-bev-month');
    if (!list) return;
    list.querySelectorAll('.ms-item-row').forEach(row => {
      const searchStr = (row.getAttribute('data-search') || '').toLowerCase();
      row.style.display = searchStr.includes(q) ? 'flex' : 'none';
    });
  };

  window.filterBevPeriodList = function(query) {
    const q = (query || '').trim().toLowerCase();
    const list = document.getElementById('ms-list-bev-period');
    if (!list) return;
    list.querySelectorAll('.ms-item-row').forEach(row => {
      const searchStr = (row.getAttribute('data-search') || '').toLowerCase();
      row.style.display = searchStr.includes(q) ? 'flex' : 'none';
    });
  };

  window.toggleBevBranchOption = function(branchName, isChecked) {
    if (!bevSelectedBranches) bevSelectedBranches = [];
    if (isChecked) {
      if (!bevSelectedBranches.includes(branchName)) bevSelectedBranches.push(branchName);
    } else {
      bevSelectedBranches = bevSelectedBranches.filter(b => b !== branchName);
    }
    bevSelectedPeriods = [];
    renderBranchEvolutionView(true);
  };

  window.selectAllBevBranchOptions = function(selectAll) {
    if (selectAll) {
      bevSelectedBranches = cachedBevBranchOptions.map(b => b.id);
    } else {
      bevSelectedBranches = [];
    }
    bevSelectedPeriods = [];
    renderBranchEvolutionView(true);
  };

  window.toggleBevMonthOption = function(monthKey, isChecked) {
    if (!bevSelectedMonths) bevSelectedMonths = [];
    if (isChecked) {
      if (!bevSelectedMonths.includes(monthKey)) bevSelectedMonths.push(monthKey);
    } else {
      bevSelectedMonths = bevSelectedMonths.filter(m => m !== monthKey);
    }
    bevSelectedPeriods = [];
    renderBranchEvolutionView(true);
  };

  window.selectAllBevMonthOptions = function(selectAll) {
    if (selectAll) {
      bevSelectedMonths = cachedBevMonthOptions.map(m => m.id);
    } else {
      bevSelectedMonths = [];
    }
    bevSelectedPeriods = [];
    renderBranchEvolutionView(true);
  };

  window.toggleBevPeriodOption = function(periodKey, isChecked) {
    if (!bevSelectedPeriods) bevSelectedPeriods = [];
    if (isChecked) {
      if (!bevSelectedPeriods.includes(periodKey)) bevSelectedPeriods.push(periodKey);
    } else {
      bevSelectedPeriods = bevSelectedPeriods.filter(p => p !== periodKey);
    }
    renderBranchEvolutionView(false);
  };

  window.selectAllBevPeriodOptions = function(selectAll) {
    if (selectAll) {
      bevSelectedPeriods = cachedBevPeriodOptions.map(p => p.id);
    } else {
      bevSelectedPeriods = [];
    }
    renderBranchEvolutionView(false);
  };

  window.quickSelectBevDays = function(rangeType) {
    if (!cachedBevPeriodOptions || cachedBevPeriodOptions.length === 0) return;
    if (rangeType === 'all') {
      bevSelectedPeriods = cachedBevPeriodOptions.map(p => p.id);
    } else if (rangeType === 'last7') {
      bevSelectedPeriods = cachedBevPeriodOptions.slice(0, 7).map(p => p.id);
    } else if (rangeType === 'last14') {
      bevSelectedPeriods = cachedBevPeriodOptions.slice(0, 14).map(p => p.id);
    } else if (rangeType === 'last30') {
      bevSelectedPeriods = cachedBevPeriodOptions.slice(0, 30).map(p => p.id);
    }
    renderBranchEvolutionView(false);
  };

  window.setBevGranularity = function(gran) {
    bevGranularity = gran;
    document.querySelectorAll('#bev-gran-day, #bev-gran-month').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById(gran === 'day' ? 'bev-gran-day' : 'bev-gran-month');
    if (activeBtn) activeBtn.classList.add('active');

    // Toggle days filter visibility based on granularity
    const daysWrap = document.getElementById('bev-days-filter-wrap');
    const daysDiv = document.getElementById('bev-days-divider');
    if (daysWrap) daysWrap.style.display = (gran === 'day' ? 'flex' : 'none');
    if (daysDiv) daysDiv.style.display = (gran === 'day' ? 'inline' : 'none');

    bevSelectedPeriods = [];
    renderBranchEvolutionView(true);
  };

  window.setBevMetric = function(met, btn) {
    bevMetric = met;
    if (btn) {
      document.querySelectorAll('#bev-metric-pills .period-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }
    updateBranchEvolutionChart();
  };

  window.openBranchEvolutionFor = function(branchName) {
    if (!branchName) return;
    bevSelectedBranches = [branchName];
    bevSelectedPeriods = [];
    switchSection('branch-evolution');
    setTimeout(() => {
      renderBranchEvolutionView(true);
    }, 60);
  };

  function renderBranchEvolutionView(rebuildPeriods = true) {
    const master = (typeof masterOriginalData !== 'undefined' && masterOriginalData && masterOriginalData.length > 0)
      ? masterOriginalData
      : (typeof globalData !== 'undefined' && globalData && globalData.length > 0 ? globalData : []);
    const dataset = (typeof getActiveDataset === 'function') ? getActiveDataset() : (currentFilteredData || master);

    if (!master || master.length === 0) {
      const tbody = document.getElementById('bev-evolution-tbody');
      if (tbody) tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 2rem; color: #94a3b8;">يرجى رفع ملف اليوميات لتفعيل كشف تطور الفرع</td></tr>';
      return;
    }

    const mNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

    // 1. Gather all unique branch names from master data
    const uniqueBranches = Array.from(new Set(master.map(r => String(r['اسم الفرع'] || r['الفرع'] || '').trim()).filter(Boolean))).sort();
    if (uniqueBranches.length === 0) uniqueBranches.push('الفرع الرئيسي');

    // Default branch selection: if empty, default to active filter branch or first
    if (!bevSelectedBranches || bevSelectedBranches.length === 0) {
      const activeFilterBranch = (typeof msFilterState !== 'undefined' && msFilterState.branch && msFilterState.branch.length > 0) ? msFilterState.branch[0] : null;
      if (activeFilterBranch && uniqueBranches.includes(activeFilterBranch)) {
        bevSelectedBranches = [activeFilterBranch];
      } else {
        bevSelectedBranches = [uniqueBranches[0]];
      }
    }

    // Update Branch Multi-Select Dropdown UI
    cachedBevBranchOptions = uniqueBranches.map(b => {
      const count = master.filter(r => String(r['اسم الفرع'] || r['الفرع'] || '').trim() === b).length;
      return { id: b, text: b, count: count };
    });

    const bLabel = document.getElementById('ms-label-bev-branch');
    const bBadge = document.getElementById('ms-badge-bev-branch');
    if (bLabel && bBadge) {
      if (bevSelectedBranches.length === uniqueBranches.length) {
        bLabel.innerText = 'الفروع (الكل)';
        bBadge.style.display = 'none';
      } else if (bevSelectedBranches.length === 1) {
        bLabel.innerText = bevSelectedBranches[0];
        bBadge.style.display = 'none';
      } else if (bevSelectedBranches.length === 0) {
        bLabel.innerText = 'الفروع (لا يوجد)';
        bBadge.style.display = 'none';
      } else {
        bLabel.innerText = `الفروع (${bevSelectedBranches.length})`;
        bBadge.innerText = bevSelectedBranches.length;
        bBadge.style.display = 'inline-flex';
      }
    }

    const bList = document.getElementById('ms-list-bev-branch');
    if (bList) {
      bList.innerHTML = cachedBevBranchOptions.map(opt => {
        const isChecked = bevSelectedBranches.includes(opt.id);
        return `
          <div class="ms-item-row${isChecked ? ' selected' : ''}" data-id="${opt.id}" data-search="${opt.id}">
            <input type="checkbox" class="ms-checkbox" ${isChecked ? 'checked' : ''} onchange="toggleBevBranchOption('${opt.id}', this.checked);" />
            <span class="ms-item-text" title="${opt.text}" onclick="toggleBevBranchOption('${opt.id}', !${isChecked});"><i class="fa-solid fa-building" style="margin-left:5px; color:#94a3b8;"></i>${opt.text}</span>
            <span class="ms-item-count" onclick="toggleBevBranchOption('${opt.id}', !${isChecked});">${opt.count}</span>
          </div>
        `;
      }).join('');
    }

    // 2. Fetch rows for selected branches from master dataset
    let branchRows = master.filter(r => {
      const bName = String(r['اسم الفرع'] || r['الفرع'] || '').trim();
      return bevSelectedBranches.includes(bName);
    });
    if (branchRows.length === 0 && dataset && dataset.length > 0) {
      branchRows = dataset.filter(r => {
        const bName = String(r['اسم الفرع'] || r['الفرع'] || '').trim();
        return bevSelectedBranches.includes(bName);
      });
    }

    // 3. Build Available Months for the selected branch rows (matching screenshot format)
    const branchMonthsMap = new Map();
    branchRows.forEach(r => {
      const dObj = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
      if (dObj && dObj.yearMonth) {
        if (!branchMonthsMap.has(dObj.yearMonth)) {
          const mIdx = parseInt(dObj.month, 10) - 1;
          const mName = (mIdx >= 0 && mIdx < 12) ? mNames[mIdx] : '';
          branchMonthsMap.set(dObj.yearMonth, {
            id: dObj.yearMonth,
            text: `شهر ${dObj.month}-${dObj.year} (${mName} ${dObj.year})`,
            count: 0
          });
        }
        branchMonthsMap.get(dObj.yearMonth).count++;
      }
    });

    cachedBevMonthOptions = Array.from(branchMonthsMap.values()).sort((a,b) => b.id.localeCompare(a.id));

    // Update Month Multi-Select Dropdown UI
    const mLabel = document.getElementById('ms-label-bev-month');
    const mBadge = document.getElementById('ms-badge-bev-month');
    const isAllMonths = (bevSelectedMonths.length === 0 || bevSelectedMonths.length === cachedBevMonthOptions.length);

    if (mLabel && mBadge) {
      if (isAllMonths) {
        mLabel.innerText = 'الشهور (الكل)';
        mBadge.style.display = 'none';
      } else if (bevSelectedMonths.length === 1) {
        const found = cachedBevMonthOptions.find(o => o.id === bevSelectedMonths[0]);
        mLabel.innerText = found ? found.text : 'شهر محدد';
        mBadge.style.display = 'none';
      } else {
        mLabel.innerText = `الشهور (${bevSelectedMonths.length})`;
        mBadge.innerText = bevSelectedMonths.length;
        mBadge.style.display = 'inline-flex';
      }
    }

    const mList = document.getElementById('ms-list-bev-month');
    if (mList) {
      mList.innerHTML = cachedBevMonthOptions.map(opt => {
        const isChecked = isAllMonths || bevSelectedMonths.includes(opt.id);
        return `
          <div class="ms-item-row${isChecked ? ' selected' : ''}" data-id="${opt.id}" data-search="${opt.id} ${opt.text}">
            <input type="checkbox" class="ms-checkbox" ${isChecked ? 'checked' : ''} onchange="toggleBevMonthOption('${opt.id}', this.checked);" />
            <span class="ms-item-text" title="${opt.text}" onclick="toggleBevMonthOption('${opt.id}', !${isChecked});">${opt.text}</span>
            <span class="ms-item-count" onclick="toggleBevMonthOption('${opt.id}', !${isChecked});">${opt.count}</span>
          </div>
        `;
      }).join('');
    }

    // Filter branchRows by selected months if specific months chosen
    if (!isAllMonths && bevSelectedMonths.length > 0) {
      branchRows = branchRows.filter(r => {
        const dObj = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
        return dObj && bevSelectedMonths.includes(dObj.yearMonth);
      });
    }

    // 4. Group chronologically by Day or Month
    const groups = {};

    branchRows.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || r['inflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || r['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const act = String(r['نوع الحركة'] || '');
      const note = String(r['البيان'] || '');
      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();

      const dObj = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;
      let key = 'غير محدد';
      let sortTs = 0;
      let label = 'غير محدد';
      let standardDropdownText = 'غير محدد';

      if (dObj && (dObj.fullDate || dObj.yearMonth || dObj.rawDate)) {
        if (bevGranularity === 'month') {
          key = dObj.yearMonth || 'شهر غير محدد';
          const pts = key.split('-');
          const y = pts[0] || '';
          const m = pts[1] || '';
          const mIdx = (m && parseInt(m, 10) >= 1 && parseInt(m, 10) <= 12) ? (parseInt(m, 10) - 1) : -1;
          const mName = mIdx >= 0 ? mNames[mIdx] : '';
          sortTs = new Date(key + '-01T00:00:00').getTime() || 0;
          label = mName ? `شهر ${m} (${mName} ${y})` : `شهر ${key}`;
          standardDropdownText = mName ? `شهر ${m}-${y} (${mName} ${y})` : `شهر ${key}`;
        } else {
          key = dObj.fullDate || 'يوم غير محدد';
          let dt = null;
          if (dObj.rawDate instanceof Date && !isNaN(dObj.rawDate.getTime())) {
            dt = dObj.rawDate;
          } else if (dObj.fullDate) {
            const pts = dObj.fullDate.split('-');
            if (pts.length === 3) {
              dt = new Date(parseInt(pts[0], 10), parseInt(pts[1], 10) - 1, parseInt(pts[2], 10));
            }
          }
          if (dt && !isNaN(dt.getTime())) {
            sortTs = dt.getTime();
            const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
            const dayName = dayNames[dt.getDay()] || '';
            const dStr = dObj.day || (dt.getDate() < 10 ? '0' + dt.getDate() : String(dt.getDate()));
            const mStr = dObj.month || ((dt.getMonth() + 1) < 10 ? '0' + (dt.getMonth() + 1) : String(dt.getMonth() + 1));
            const yStr = dObj.year || String(dt.getFullYear());
            const mIdx = parseInt(mStr, 10) - 1;
            const mName = (mIdx >= 0 && mIdx < 12) ? mNames[mIdx] : '';
            label = `${dayName} (${dStr}-${mStr})`;
            standardDropdownText = `يوم ${yStr}-${mStr}-${dStr} (${parseInt(dStr, 10)} ${mName})`;
          } else {
            sortTs = 0;
            label = key;
            standardDropdownText = key;
          }
        }
      }

      if (!groups[key]) {
        groups[key] = {
          key,
          sortTs,
          label,
          dropdownText: standardDropdownText,
          inflow: 0,
          outflow: 0,
          net: 0,
          cash: 0,
          handover: 0,
          newC: 0,
          extC: 0,
          closedC: 0,
          discounts: 0,
          transCount: 0
        };
      }

      groups[key].inflow += inVal;
      groups[key].outflow += outVal;
      groups[key].net += (inVal - outVal);
      groups[key].transCount++;

      if (payStr.includes('نقد') || payStr.includes('كاش')) groups[key].cash += inVal;
      if (act.includes('إيداع') || note.includes('تسليم') || note.includes('مشرف')) groups[key].handover += outVal;

      if (act.includes('مقدم') || note.includes('مقدم')) groups[key].newC++;
      else if (act.includes('تمديد') || note.includes('تمديد')) groups[key].extC++;
      else if (act.includes('تصفية') || note.includes('تصفية')) groups[key].closedC++;

      if (act.includes('خصم') || note.includes('خصم')) {
        const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        groups[key].discounts += m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
      }
    });

    // All available periods sorted chronologically for chart & table
    let allTimeline = Object.values(groups)
      .filter(g => g.key !== 'غير محدد' || Object.keys(groups).length === 1)
      .sort((a, b) => a.sortTs - b.sortTs);

    // Build Days Dropdown: sort DESCENDING (latest date first)
    if (rebuildPeriods) {
      cachedBevPeriodOptions = [...allTimeline]
        .sort((a, b) => b.sortTs - a.sortTs)
        .map(t => ({
          id: t.key,
          text: t.dropdownText || t.label,
          count: t.transCount,
          sortTs: t.sortTs
        }));
    }

    // 5. Update Days Multi-Select Dropdown UI
    const pLabel = document.getElementById('ms-label-bev-period');
    const pBadge = document.getElementById('ms-badge-bev-period');
    const isAllPeriods = (bevSelectedPeriods.length === 0 || bevSelectedPeriods.length === cachedBevPeriodOptions.length);

    if (pLabel && pBadge) {
      if (isAllPeriods) {
        pLabel.innerText = 'الأيام (الكل)';
        pBadge.style.display = 'none';
      } else if (bevSelectedPeriods.length === 1) {
        const found = cachedBevPeriodOptions.find(o => o.id === bevSelectedPeriods[0]);
        pLabel.innerText = found ? found.text : 'يوم محدد';
        pBadge.style.display = 'none';
      } else {
        pLabel.innerText = `الأيام (${bevSelectedPeriods.length})`;
        pBadge.innerText = bevSelectedPeriods.length;
        pBadge.style.display = 'inline-flex';
      }
    }

    const pList = document.getElementById('ms-list-bev-period');
    if (pList) {
      pList.innerHTML = cachedBevPeriodOptions.map(opt => {
        const isChecked = isAllPeriods || bevSelectedPeriods.includes(opt.id);
        return `
          <div class="ms-item-row${isChecked ? ' selected' : ''}" data-id="${opt.id}" data-search="${opt.id} ${opt.text}">
            <input type="checkbox" class="ms-checkbox" ${isChecked ? 'checked' : ''} onchange="toggleBevPeriodOption('${opt.id}', this.checked);" />
            <span class="ms-item-text" title="${opt.text}" onclick="toggleBevPeriodOption('${opt.id}', !${isChecked});">${opt.text}</span>
            <span class="ms-item-count" onclick="toggleBevPeriodOption('${opt.id}', !${isChecked});">${opt.count}</span>
          </div>
        `;
      }).join('');
    }

    // 6. Filter timeline according to user's selected days/periods
    let timeline = allTimeline;
    if (!isAllPeriods && bevSelectedPeriods.length > 0) {
      timeline = allTimeline.filter(t => bevSelectedPeriods.includes(t.key));
    }

    // Calculate Day-over-Day (DoD) growth %
    for (let i = 0; i < timeline.length; i++) {
      if (i === 0) {
        timeline[i].dodGrowth = 0;
      } else {
        const prev = timeline[i - 1].inflow;
        timeline[i].dodGrowth = prev > 0 ? (((timeline[i].inflow - prev) / prev) * 100) : (timeline[i].inflow > 0 ? 100 : 0);
      }
    }

    cachedBevTimeline = timeline;

    // 7. Aggregate KPI Metrics
    let totalIn = 0, totalOut = 0, totalCash = 0, totalNew = 0, totalExt = 0, totalClosed = 0, totalDiscs = 0, totalTrans = 0;
    let peakDay = { label: '-', inflow: 0 };
    let lowestDay = { label: '-', inflow: Infinity };

    timeline.forEach(t => {
      totalIn += t.inflow;
      totalOut += t.outflow;
      totalCash += t.cash;
      totalNew += t.newC;
      totalExt += t.extC;
      totalClosed += t.closedC;
      totalDiscs += t.discounts;
      totalTrans += t.transCount;

      if (t.inflow > peakDay.inflow) {
        peakDay = { label: t.label, inflow: t.inflow };
      }
      if (t.inflow < lowestDay.inflow && t.inflow > 0) {
        lowestDay = { label: t.label, inflow: t.inflow };
      }
    });
    if (lowestDay.inflow === Infinity) lowestDay = { label: '-', inflow: 0 };

    const activeDaysCount = timeline.length;
    const avgDailyInflow = activeDaysCount > 0 ? (totalIn / activeDaysCount) : 0;
    const netProfit = totalIn - totalOut;

    let trendGrowthPct = 0;
    if (timeline.length >= 2) {
      const firstIn = timeline[0].inflow;
      const lastIn = timeline[timeline.length - 1].inflow;
      trendGrowthPct = firstIn > 0 ? (((lastIn - firstIn) / firstIn) * 100) : (lastIn > 0 ? 100 : 0);
    }

    let companyTotalIn = 0;
    master.forEach(r => {
      companyTotalIn += (parseFloat(String(r['قبض'] || r['inflow'] || 0).replace(/[^\d.-]/g, '')) || 0);
    });
    const sharePct = companyTotalIn > 0 ? ((totalIn / companyTotalIn) * 100) : 0;

    // Update DOM KPIs
    const fmtM = n => (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    const fmtI = n => (n || 0).toLocaleString('en-US');

    const elTotIn = document.getElementById('bev-total-inflow');
    if (elTotIn) elTotIn.innerText = fmtM(totalIn);
    const elInShare = document.getElementById('bev-inflow-share');
    if (elInShare) elInShare.innerText = `مساهمة ${sharePct.toFixed(1)}% من إجمالي مبيعات الشركة (${fmtI(branchRows.length)} حركة للفرع)`;
    const elTransCnt = document.getElementById('bev-trans-count');
    if (elTransCnt) elTransCnt.innerText = `${fmtI(totalTrans)} حركة مقيدة في هذا الفرع`;

    const elAvgD = document.getElementById('bev-avg-daily');
    if (elAvgD) elAvgD.innerText = fmtM(avgDailyInflow);
    const elAvgSub = document.getElementById('bev-avg-sub');
    if (elAvgSub) elAvgSub.innerText = `متوسط دخل الـ (${bevGranularity === 'day' ? 'يوم' : 'شهر'}) الفعلي`;
    const elActDays = document.getElementById('bev-active-days-count');
    if (elActDays) elActDays.innerText = `${activeDaysCount} ${bevGranularity === 'day' ? 'أيام نشطة' : 'شهور مسجلة'}`;

    const elPeakVal = document.getElementById('bev-peak-val');
    if (elPeakVal) elPeakVal.innerText = fmtM(peakDay.inflow);
    const elPeakDate = document.getElementById('bev-peak-date');
    if (elPeakDate) elPeakDate.innerText = `📅 ${peakDay.label}`;
    const elLowSub = document.getElementById('bev-lowest-sub');
    if (elLowSub) elLowSub.innerText = `أقل فترة: ${lowestDay.label} (${fmtM(lowestDay.inflow)})`;

    const elNetVal = document.getElementById('bev-net-val');
    if (elNetVal) elNetVal.innerText = fmtM(netProfit);
    const elGrowth = document.getElementById('bev-growth-rate');
    if (elGrowth) elGrowth.innerHTML = `مسار النمو: <span style="font-weight:800; color:${trendGrowthPct >= 0 ? '#10b981' : '#ef4444'};">${trendGrowthPct >= 0 ? '+' : ''}${trendGrowthPct.toFixed(1)}% ${trendGrowthPct >= 0 ? '🟢 صاعد' : '🔴 متراجع'}</span>`;
    const elCntSub = document.getElementById('bev-contracts-sub');
    if (elCntSub) elCntSub.innerText = `${fmtI(totalNew)} جديد • ${fmtI(totalExt)} تمديد • ${fmtI(totalClosed)} تصفية`;

    const elBadge = document.getElementById('bev-active-records-badge');
    const branchTitleStr = bevSelectedBranches.length > 2 ? `${bevSelectedBranches[0]} و ${bevSelectedBranches.length - 1} فروع أخرى` : bevSelectedBranches.join('، ');
    if (elBadge) elBadge.innerHTML = `<i class="fa-solid fa-chart-simple"></i> ${activeDaysCount} ${bevGranularity === 'day' ? 'يوم نشط' : 'شهر مسجل'} (${branchTitleStr})`;

    // 8. Render Chart
    updateBranchEvolutionChart();
    // 9. Render Table with pagination (50 per page)
    bevCurrentPage = 1;
    renderBranchEvolutionTable([...timeline].reverse(), 1);
  }

  function updateBranchEvolutionChart() {
    const canvas = document.getElementById('branchEvolutionChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (branchEvolutionChartInstance) {
      try { branchEvolutionChartInstance.destroy(); } catch (e) {}
      branchEvolutionChartInstance = null;
    }
    const existingChart = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(canvas) : null;
    if (existingChart) {
      try { existingChart.destroy(); } catch (e) {}
    }

    const timeline = (typeof cachedBevTimeline !== 'undefined' && cachedBevTimeline) ? cachedBevTimeline : [];
    if (timeline.length === 0) return;

    const labels = timeline.map(t => t.label);
    let datasets = [];

    if (bevMetric === 'revenue') {
      datasets = [
        {
          label: 'المقبوضات (الإيراد) ر.س',
          data: timeline.map(t => t.inflow),
          borderColor: '#0284c7',
          backgroundColor: 'rgba(2, 132, 199, 0.14)',
          borderWidth: 3,
          tension: 0.3,
          fill: true,
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: '#0284c7',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2
        },
        {
          label: 'المصروفات (ر.س)',
          data: timeline.map(t => t.outflow),
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.08)',
          borderWidth: 2,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: '#ef4444',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5
        }
      ];
    } else if (bevMetric === 'expenses') {
      datasets = [
        {
          label: 'المصروفات التشغيلية (ر.س)',
          data: timeline.map(t => t.outflow),
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.15)',
          borderWidth: 3,
          tension: 0.3,
          fill: true,
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: '#ef4444',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2
        }
      ];
    } else if (bevMetric === 'net') {
      datasets = [
        {
          label: 'صافي الأرباح (ر.س)',
          data: timeline.map(t => t.net),
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          borderWidth: 3,
          tension: 0.3,
          fill: true,
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: '#10b981',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2
        }
      ];
    } else if (bevMetric === 'cash') {
      datasets = [
        {
          label: 'الكاش المقبوض (ر.س)',
          data: timeline.map(t => t.cash),
          borderColor: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.15)',
          borderWidth: 3,
          tension: 0.3,
          fill: true,
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: '#f59e0b',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2
        },
        {
          label: 'الكاش المورد للمشرفين (ر.س)',
          data: timeline.map(t => t.handover),
          borderColor: '#8b5cf6',
          backgroundColor: 'rgba(139, 92, 246, 0.10)',
          borderWidth: 2,
          tension: 0.3,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: '#8b5cf6',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5
        }
      ];
    } else if (bevMetric === 'contracts') {
      datasets = [
        {
          label: 'عقود جديدة',
          data: timeline.map(t => t.newC),
          backgroundColor: '#10b981',
          borderRadius: 6
        },
        {
          label: 'تمديد عقود',
          data: timeline.map(t => t.extC),
          backgroundColor: '#0284c7',
          borderRadius: 6
        },
        {
          label: 'تصفية عقود',
          data: timeline.map(t => t.closedC),
          backgroundColor: '#f59e0b',
          borderRadius: 6
        }
      ];
    }

    const chartType = (bevMetric === 'contracts') ? 'bar' : 'line';

    branchEvolutionChartInstance = new Chart(ctx, {
      type: chartType,
      data: {
        labels: labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'top',
            rtl: true,
            labels: { font: { family: 'Cairo', weight: '700' } }
          },
          tooltip: {
            rtl: true,
            callbacks: {
              title: (items) => {
                if (!items || !items.length) return '';
                const idx = items[0].dataIndex;
                const item = timeline[idx];
                return item ? `${item.label} [${item.key}]` : '';
              },
              label: ctx => ` ${ctx.dataset.label}: ${parseFloat(ctx.raw || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${bevMetric === 'contracts' ? 'عقد' : 'ر.س'}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              font: { family: 'Cairo', size: 11, weight: '600' },
              maxRotation: 45,
              minRotation: 0,
              autoSkip: true,
              maxTicksLimit: 31
            }
          },
          y: {
            grid: { color: '#f1f5f9' },
            ticks: {
              callback: v => {
                if (bevMetric === 'contracts') return v.toLocaleString();
                if (Math.abs(v) >= 1000000) return (v / 1000000).toFixed(1) + 'M ر.س';
                if (Math.abs(v) >= 1000) return (v / 1000).toFixed(0) + 'K ر.س';
                return v.toLocaleString() + ' ر.س';
              },
              font: { family: 'Cairo' }
            }
          }
        }
      }
    });
  }

  function renderBranchEvolutionTable(rows, page = 1) {
    const tbody = document.getElementById('bev-evolution-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    bevCurrentPage = page || 1;
    const totalCount = rows ? rows.length : 0;

    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align: center; padding: 2rem; color: #94a3b8;">لا توجد بيانات مطابقة</td></tr>';
      renderPaginationControls({
        containerId: 'bev-pagination-container',
        currentPage: 1,
        totalItems: 0,
        pageSize: BEV_PAGE_SIZE,
        onPageChangeName: 'changeBevPage'
      });
      return;
    }

    const totalPages = Math.max(1, Math.ceil(totalCount / BEV_PAGE_SIZE));
    if (bevCurrentPage > totalPages) bevCurrentPage = totalPages;
    if (bevCurrentPage < 1) bevCurrentPage = 1;

    const startIdx = (bevCurrentPage - 1) * BEV_PAGE_SIZE;
    const pagedRows = rows.slice(startIdx, startIdx + BEV_PAGE_SIZE);

    const rowsHtml = pagedRows.map((r, idx) => {
      const globalIdx = startIdx + idx + 1;
      const dodColor = r.dodGrowth >= 0 ? '#10b981' : '#ef4444';
      const dodIcon = r.dodGrowth >= 0 ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down';
      const dodBadge = `<span style="color:${dodColor}; font-weight:800; font-size:0.78rem; display:inline-flex; align-items:center; gap:4px;">
           <i class="fa-solid ${dodIcon}"></i> ${r.dodGrowth >= 0 ? '+' : ''}${r.dodGrowth.toFixed(1)}%
         </span>`;

      let pulseTag = '';
      if (r.inflow >= 50000) {
        pulseTag = '<span class="status-badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;"><i class="fa-solid fa-bolt"></i> ذروة أداء 🚀</span>';
      } else if (r.inflow >= 20000) {
        pulseTag = '<span class="status-badge" style="background:#f0f9ff;color:#0284c7;border:1px solid #bae6fd;"><i class="fa-solid fa-circle-check"></i> نشاط قوي 🟢</span>';
      } else if (r.inflow > 0) {
        pulseTag = '<span class="status-badge" style="background:#fefce8;color:#a16207;border:1px solid #fef08a;"><i class="fa-solid fa-clock"></i> متوسط 🟡</span>';
      } else {
        pulseTag = '<span class="status-badge" style="background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;"><i class="fa-solid fa-moon"></i> ركود 🔴</span>';
      }

      return `
        <tr>
          <td style="font-weight:700; color:#94a3b8;">#${globalIdx}</td>
          <td style="font-weight:800; color:#0284c7;">
            <i class="fa-regular fa-calendar" style="margin-left:6px; color:#64748b;"></i>
            <span>${r.label}</span>
          </td>
          <td style="font-weight:800; color:#10b981;">${r.inflow.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})} ر.س</td>
          <td style="font-weight:700; color:#ef4444;">${r.outflow.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})} ر.س</td>
          <td style="font-weight:800; color:#0f172a;">${r.net.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2})} ر.س</td>
          <td>${dodBadge}</td>
          <td style="font-weight:700; color:#0284c7;">${r.cash.toLocaleString('en-US')} ر.س</td>
          <td>
            <span style="background:#ecfdf5; color:#047857; padding:2px 7px; border-radius:6px; font-weight:700; font-size:0.72rem;">${r.newC} ج</span>
            <span style="background:#e0f2fe; color:#0369a1; padding:2px 7px; border-radius:6px; font-weight:700; font-size:0.72rem; margin:0 3px;">${r.extC} ت</span>
            <span style="background:#fef3c7; color:#92400e; padding:2px 7px; border-radius:6px; font-weight:700; font-size:0.72rem;">${r.closedC} ص</span>
          </td>
          <td style="color:#d97706; font-weight:700;">${r.discounts > 0 ? (r.discounts.toLocaleString('en-US') + ' ر.س') : '-'}</td>
          <td>${pulseTag}</td>
        </tr>
      `;
    }).join('');

    tbody.innerHTML = rowsHtml;

    renderPaginationControls({
      containerId: 'bev-pagination-container',
      currentPage: bevCurrentPage,
      totalItems: totalCount,
      pageSize: BEV_PAGE_SIZE,
      onPageChangeName: 'changeBevPage'
    });
  }

  function filterBevTable(query) {
    const q = (query || '').trim().toLowerCase();
    const rows = cachedBevTimeline ? [...cachedBevTimeline].reverse() : [];
    if (!q) {
      renderBranchEvolutionTable(rows, 1);
      return;
    }
    const filtered = rows.filter(r => r.label.toLowerCase().includes(q) || r.key.toLowerCase().includes(q));
    renderBranchEvolutionTable(filtered, 1);
  }

  // Chart Instances for Dedicated Modules
  let branchLeaderboardChartInstance = null;
  let revenueStreamsChartInstance = null;
  let expenseBreakdownChartInstance = null;


  // ===================== PRO BRANCH MOMENTUM & DEEP-DIVE =====================
  let branchMomentumChartInstance = null;
  let activeBranchDeepDiveData = null;

  async function loadSampleDataDirectly() {
    try {
      showToast('جارٍ تحميل البيانات التجريبية للمعاينة...', 'info');
      window.isUsingSampleTransactions = true;
      const res = await fetch('sample_car_rental.xml');
      if (res.ok) {
        const text = await res.text();
        parseSpreadsheetMLText(text, false);
        if (typeof renderBranchesView === 'function') renderBranchesView();
        showToast('تم تحميل البيانات التجريبية بنجاح! يمكنك استعراض كافة التقارير ومقارنات الفروع الآن.', 'success');
      } else {
        showToast('تعذر تحميل ملف العينة التجريبية.', 'error');
      }
    } catch (e) {
      showToast('خطأ أثناء تحميل البيانات التجريبية: ' + e.message, 'error');
    }
  }

  function renderBranchesView() {
    const dataset = (currentFilteredData && currentFilteredData.length > 0) ? currentFilteredData : (globalData && globalData.length > 0 ? globalData : masterOriginalData);
    const emptyBanner = document.getElementById('branches-empty-state-banner');

    if (!dataset || dataset.length === 0) {
      if (emptyBanner) emptyBanner.style.display = 'block';
      const badge = document.getElementById('branches-count-badge');
      if (badge) badge.innerText = '0 فروع نشطة';
      const brTop = document.getElementById('br-top-name');
      if (brTop) brTop.innerText = '-';
      const brTopRev = document.getElementById('br-top-rev');
      if (brTopRev) brTopRev.innerText = '0.00 ر.س';
      const brMomH = document.getElementById('br-momentum-high');
      if (brMomH) brMomH.innerText = '-';
      const brMomL = document.getElementById('br-momentum-low');
      if (brMomL) brMomL.innerText = '-';
      const brAvg = document.getElementById('br-avg-rev');
      if (brAvg) brAvg.innerText = '0.00 ر.س';
      const tbody = document.getElementById('branch-leaderboard-tbody');
      if (tbody) tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:2rem; color:#94a3b8;"><i class="fa-solid fa-folder-open" style="font-size:1.5rem; margin-bottom:8px; display:block; color:#cbd5e1;"></i>يرجى رفع ملفات اليوميات من زر الرفع بالأعلى لتفعيل تحليل ومقارنة أداء الفروع</td></tr>';
      return;
    }

    if (emptyBanner) emptyBanner.style.display = 'none';

    const branchStats = {};
    let totalInflow = 0;

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();

      totalInflow += inVal;
      if (!branchStats[b]) {
        branchStats[b] = { count: 0, inflow: 0, outflow: 0, newContracts: 0, extContracts: 0, closedContracts: 0, discounts: 0, handovers: 0, employees: {}, rows: [] };
      }
      branchStats[b].count++;
      branchStats[b].inflow += inVal;
      branchStats[b].outflow += outVal;
      branchStats[b].rows.push(r);

      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      if (action.includes('مقدم') || note.includes('مقدم')) branchStats[b].newContracts++;
      else if (action.includes('تمديد') || note.includes('تمديد')) branchStats[b].extContracts++;
      else if (action.includes('تصفية') || note.includes('تصفية')) branchStats[b].closedContracts++;

      if (action.includes('خصم') || note.includes('خصم')) {
        const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        branchStats[b].discounts += m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
      }

      if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
        branchStats[b].handovers += outVal;
      }

      const emp = String(r['أضيف بواسطة'] || 'عام').split('SysVR')[0].trim();
      if (!branchStats[b].employees[emp]) {
        branchStats[b].employees[emp] = { count: 0, inflow: 0, discounts: 0 };
      }
      branchStats[b].employees[emp].count++;
      branchStats[b].employees[emp].inflow += inVal;
    });

    const branchList = Object.entries(branchStats).map(([name, s]) => ({
      name,
      count: s.count,
      inflow: s.inflow,
      outflow: s.outflow,
      net: s.inflow - s.outflow,
      share: totalInflow > 0 ? (s.inflow / totalInflow * 100) : 0,
      newContracts: s.newContracts,
      extContracts: s.extContracts,
      closedContracts: s.closedContracts,
      discounts: s.discounts,
      handovers: s.handovers,
      employees: s.employees,
      rows: s.rows
    })).sort((a, b) => b.inflow - a.inflow);

    document.getElementById('branches-count-badge').innerText = `${branchList.length} فروع نشطة`;

    // Populate quick selector dropdown
    const selectEl = document.getElementById('branch-quick-select');
    if (selectEl) {
      selectEl.innerHTML = '<option value="">🔍 اختر فرعاً للتحليل السريع...</option>';
      branchList.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.name;
        opt.innerText = `${b.name} (${b.inflow.toLocaleString('en-US')} ر.س)`;
        selectEl.appendChild(opt);
      });
    }

    const avgInflow = branchList.length > 0 ? (totalInflow / branchList.length) : 0;
    const topBranch = branchList[0] || { name: '-', inflow: 0 };

    // Calculate Momentum (Delta % vs Benchmark/Average)
    branchList.forEach(b => {
      b.momentum = avgInflow > 0 ? ((b.inflow - avgInflow) / avgInflow * 100) : 0;
    });

    const sortedByMomentum = [...branchList].sort((a, b) => b.momentum - a.momentum);
    const topGainer = sortedByMomentum[0] || { name: '-', momentum: 0 };
    const topDecliner = sortedByMomentum[sortedByMomentum.length - 1] || { name: '-', momentum: 0 };

    document.getElementById('br-top-name').innerText = topBranch.name;
    document.getElementById('br-top-rev').innerText = topBranch.inflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    document.getElementById('br-momentum-high').innerText = topGainer.name;
    document.getElementById('br-momentum-high-delta').innerText = `+${Math.max(0, topGainer.momentum).toFixed(1)}% نمو`;

    document.getElementById('br-momentum-low').innerText = topDecliner.name;
    document.getElementById('br-momentum-low-delta').innerText = `${topDecliner.momentum.toFixed(1)}% تراجع`;

    document.getElementById('br-avg-rev').innerText = avgInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    // 1. Chart: Momentum (Rising vs Declining Branches)
    const ctxMom = document.getElementById('branchMomentumChart').getContext('2d');
    if (branchMomentumChartInstance) branchMomentumChartInstance.destroy();
    branchMomentumChartInstance = new Chart(ctxMom, {
      type: 'bar',
      data: {
        labels: sortedByMomentum.slice(0, 12).map(b => b.name),
        datasets: [{
          label: 'معدل الزخم والنمو (%)',
          data: sortedByMomentum.slice(0, 12).map(b => b.momentum),
          backgroundColor: sortedByMomentum.slice(0, 12).map(b => b.momentum >= 0 ? '#10b981' : '#ef4444'),
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` الزخم: ${ctx.raw > 0 ? '+' : ''}${ctx.raw.toFixed(1)}% عن معدل الفروع`
            }
          }
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            grid: { color: '#f1f5f9' },
            ticks: { callback: v => v + '%' }
          }
        }
      }
    });

    // 2. Chart: Leaderboard Bar Chart
    const ctxLead = document.getElementById('branchLeaderboardChart').getContext('2d');
    if (branchLeaderboardChartInstance) branchLeaderboardChartInstance.destroy();
    branchLeaderboardChartInstance = new Chart(ctxLead, {
      type: 'bar',
      data: {
        labels: branchList.slice(0, 10).map(b => b.name),
        datasets: [
          {
            label: 'المقبوضات (ر.س)',
            data: branchList.slice(0, 10).map(b => b.inflow),
            backgroundColor: '#0284c7',
            borderRadius: 6
          },
          {
            label: 'المصروفات (ر.س)',
            data: branchList.slice(0, 10).map(b => b.outflow),
            backgroundColor: '#ef4444',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', rtl: true, labels: { font: { family: 'Cairo' } } } },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => v.toLocaleString() } }
        }
      }
    });

    // 3. Table: Branch Performance with Deep-Dive Action
    const tbody = document.getElementById('branch-leaderboard-tbody');
    tbody.innerHTML = '';
    branchList.forEach((b, idx) => {
      const tr = document.createElement('tr');
      tr.style.cursor = 'pointer';
      tr.onclick = (e) => {
        if (!e.target.closest('button')) openBranchDeepDive(b.name);
      };
      const rankColor = idx === 0 ? '#eab308' : (idx === 1 ? '#94a3b8' : (idx === 2 ? '#b45309' : '#0284c7'));
      tr.innerHTML = `
        <td style="font-weight: 800; color: ${rankColor};">#${idx + 1}</td>
        <td style="font-weight: 700; color: #0284c7;">
          <i class="fa-solid fa-building" style="margin-left: 6px; color: #94a3b8;"></i>
          <span>${b.name}</span>
        </td>
        <td><span style="background: #f1f5f9; padding: 2px 8px; border-radius: 6px; font-weight: 700;">${b.count}</span></td>
        <td style="font-weight: 800; color: #10b981;">${b.inflow.toLocaleString('en-US')} ر.س</td>
        <td style="font-weight: 700; color: #ef4444;">${b.outflow.toLocaleString('en-US')} ر.س</td>
        <td style="font-weight: 800; color: #0284c7;">${b.net.toLocaleString('en-US')} ر.س</td>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="flex: 1; height: 6px; background: #e2e8f0; border-radius: 4px; overflow: hidden;">
              <div style="width: ${Math.min(100, b.share)}%; height: 100%; background: #0284c7;"></div>
            </div>
            <span style="font-weight: 700; font-size: 0.78rem;">${b.share.toFixed(1)}%</span>
          </div>
        </td>
        <td>
          <button class="btn-glow" style="padding: 3px 8px; font-size: 0.72rem; margin-left: 4px;" onclick="openBranchDeepDive('${b.name}')" title="لوحة الفرع 360°">
            <i class="fa-solid fa-chart-pie"></i>
            <span>لوحة الفرع</span>
          </button>
          <button class="btn-glow" style="padding: 3px 8px; font-size: 0.72rem; background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);" onclick="openBranchEvolutionFor('${b.name}')" title="مسار وتطور أداء الفرع">
            <i class="fa-solid fa-chart-line"></i>
            <span>المسار</span>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Open Interactive Branch 360° Modal
  function openBranchDeepDive(branchName) {
    if (!branchName || !globalData || globalData.length === 0) return;

    // Filter all rows of this branch
    const branchRows = globalData.filter(r => String(r['اسم الفرع'] || r['الفرع'] || '').trim() === branchName.trim());
    if (branchRows.length === 0) return;

    let branchInflow = 0;
    let branchOutflow = 0;
    let newCount = 0;
    let extCount = 0;
    let closedCount = 0;
    let discounts = 0;
    let handovers = 0;
    let cashInflow = 0;
    const staffStats = {};

    let totalCompanyInflow = 0;
    globalData.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      totalCompanyInflow += inVal;
    });

    branchRows.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      branchInflow += inVal;
      branchOutflow += outVal;

      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();

      if (payStr.includes('نقد') || payStr.includes('كاش')) cashInflow += inVal;

      if (action.includes('مقدم') || note.includes('مقدم')) newCount++;
      else if (action.includes('تمديد') || note.includes('تمديد')) extCount++;
      else if (action.includes('تصفية') || note.includes('تصفية')) closedCount++;

      if (action.includes('خصم') || note.includes('خصم')) {
        const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        discounts += m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
      }

      if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
        handovers += outVal;
      }

      const emp = String(r['أضيف بواسطة'] || 'عام').split('SysVR')[0].trim();
      if (!staffStats[emp]) {
        staffStats[emp] = { count: 0, inflow: 0, discounts: 0 };
      }
      staffStats[emp].count++;
      staffStats[emp].inflow += inVal;
      if (action.includes('خصم') || note.includes('خصم')) {
        staffStats[emp].discounts += outVal;
      }
    });

    const share = totalCompanyInflow > 0 ? (branchInflow / totalCompanyInflow * 100) : 0;
    const remainCash = Math.max(0, cashInflow - handovers);
    const discRate = branchInflow > 0 ? (discounts / branchInflow * 100) : 0;

    activeBranchDeepDiveData = {
      name: branchName,
      inflow: branchInflow,
      outflow: branchOutflow,
      net: branchInflow - branchOutflow,
      share,
      rows: branchRows
    };

    // Fill UI
    document.getElementById('bm-branch-name').innerText = branchName;
    document.getElementById('bm-share-pct').innerText = share.toFixed(1) + '%';
    document.getElementById('bm-inflow-val').innerText = branchInflow.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س';
    document.getElementById('bm-net-val').innerText = (branchInflow - branchOutflow).toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س';

    document.getElementById('bm-contracts-count').innerText = `${newCount + extCount + closedCount} حركات تأجير`;
    document.getElementById('bm-new-badge').innerText = `${newCount} جديد`;
    document.getElementById('bm-ext-badge').innerText = `${extCount} تمديد`;
    document.getElementById('bm-closed-badge').innerText = `${closedCount} تصفية`;

    document.getElementById('bm-handover-val').innerText = handovers.toLocaleString('en-US') + ' ر.س';
    document.getElementById('bm-remain-val').innerText = remainCash.toLocaleString('en-US') + ' ر.س';

    document.getElementById('bm-disc-val').innerText = discounts.toLocaleString('en-US') + ' ر.س';
    document.getElementById('bm-disc-rate').innerText = discRate.toFixed(1) + '%';

    // Staff Table
    const staffTbody = document.getElementById('bm-staff-tbody');
    staffTbody.innerHTML = '';
    Object.entries(staffStats).sort((a,b) => b[1].inflow - a[1].inflow).forEach(([emp, st]) => {
      const avg = st.count > 0 ? (st.inflow / st.count) : 0;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:#0f172a;"><i class="fa-solid fa-user-tie" style="margin-left:6px; color:#64748b;"></i>${emp}</td>
        <td><span style="background:#f1f5f9; padding:2px 8px; border-radius:6px; font-weight:700;">${st.count}</span></td>
        <td style="font-weight:800; color:#10b981;">${st.inflow.toLocaleString('en-US')} ر.س</td>
        <td style="color:#ef4444; font-weight:700;">${st.discounts > 0 ? st.discounts.toLocaleString('en-US') + ' ر.س' : '-'}</td>
        <td style="color:#64748b;">${avg.toFixed(0)} ر.س / حركة</td>
      `;
      staffTbody.appendChild(tr);
    });

    // Transactions Table
    const txTbody = document.getElementById('bm-tx-tbody');
    txTbody.innerHTML = '';
    document.getElementById('bm-tx-count').innerText = branchRows.length;
    branchRows.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:#0284c7;">#${r['رقم السند'] || '-'}</td>
        <td><span style="background:#f1f5f9; padding:2px 8px; border-radius:6px; font-weight:700;">${r['نوع الحركة'] || '-'}</span></td>
        <td style="font-weight:600;">${r['اسم العميل'] || '-'}</td>
        <td style="font-weight:800; color:${inVal > 0 ? '#10b981' : '#ef4444'};">${inVal > 0 ? inVal.toLocaleString('en-US') : (outVal > 0 ? outVal.toLocaleString('en-US') : '-')}</td>
        <td style="color:#0284c7; font-weight:600;">${r['طريقة الدفع'] || r['من حساب'] || '-'}</td>
        <td style="font-weight:700;">${r['رقم اللوحة'] || '-'}</td>
        <td style="color:#64748b;">${String(r['أضيف بواسطة'] || '-').split('SysVR')[0].trim()}</td>
        <td style="font-size:0.75rem; color:#64748b; max-width:200px;">${r['البــيـان'] || '-'}</td>
      `;
      txTbody.appendChild(tr);
    });

    document.getElementById('branch-modal').style.display = 'flex';
  }

  function closeBranchModal() {
    document.getElementById('branch-modal').style.display = 'none';
  }

  function closeBranchModalOnOverlay(e) {
    if (e.target.id === 'branch-modal') closeBranchModal();
  }

  async function exportBranchTransactionsToExcel() {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!activeBranchDeepDiveData || !activeBranchDeepDiveData.rows) return;
    const ws = XLSX.utils.json_to_sheet(activeBranchDeepDiveData.rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "كشف_الفرع");
    XLSX.writeFile(wb, `كشف_حساب_${activeBranchDeepDiveData.name}.xlsx`);
    showToast(`تم تصدير كشف حساب فرع ${activeBranchDeepDiveData.name} بنجاح!`, 'success');
  }

  function printBranchReport() {
    if (!activeBranchDeepDiveData) return;
    window.print();
  }

