// dashboard.js — وحدة لوحة المعلومات: الأداء والترقيم ولوحة الرئيسية والمتصدرين (app.js 1186-1530، 6950-7341، 12806-13163).
// Dashboard module: performance charts, pagination, home dashboard, contract leaders. Source: app.js lines 1186-1530, 6950-7341, 12806-13163.
// ===================== PERFORMANCE CHART COMBO SUITE (DAYS / MONTHS / BRANCHES) =====================
  let perfChartMode = 'days'; // 'days', 'months', 'branches'
  let perfChartSelectedItems = [];
  let perfFilterAll = true;
  let cachedPerfOptions = [];

  function setPerfChartMode(mode) {
    perfChartMode = mode;
    perfChartSelectedItems = [];
    perfFilterAll = true;
    document.querySelectorAll('#btn-perf-days, #btn-perf-months, #btn-perf-branches').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById(`btn-perf-${mode}`);
    if (activeBtn) activeBtn.classList.add('active');

    const titleEl = document.getElementById('perf-chart-title-text');
    if (titleEl) {
      if (mode === 'days') titleEl.innerText = 'الأداء المالي وحجم التحصيل (يومي)';
      else if (mode === 'months') titleEl.innerText = 'الأداء المالي وحجم التحصيل (شهري)';
      else titleEl.innerText = 'الأداء المالي وحجم التحصيل (حسب الفروع)';
    }

    const titleMenuEl = document.getElementById('ms-title-perf');
    if (titleMenuEl) {
      if (mode === 'days') titleMenuEl.innerHTML = '<i class="fa-solid fa-calendar-day" style="color: #0284c7;"></i> تصفية الأيام';
      else if (mode === 'months') titleMenuEl.innerHTML = '<i class="fa-solid fa-calendar" style="color: #0284c7;"></i> تصفية الشهور';
      else titleMenuEl.innerHTML = '<i class="fa-solid fa-building" style="color: #0284c7;"></i> تصفية الفروع';
    }

    updateDashboardPerformanceChart();
  }

  function togglePerfMultiDropdown(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const menu = document.getElementById('ms-menu-perf');
    const btn = document.getElementById('ms-btn-perf');
    if (!menu || !btn) return;
    const isCurrentlyOpen = (menu.style.display === 'block');
    closeAllMultiSelectDropdowns();
    if (!isCurrentlyOpen) {
      menu.style.display = 'block';
      btn.classList.add('open');
      const searchInp = document.getElementById('ms-search-perf');
      if (searchInp) {
        searchInp.value = '';
        filterPerfDropdownList('');
        setTimeout(() => searchInp.focus(), 60);
      }
    }
  }

  function filterPerfDropdownList(query) {
    const list = document.getElementById('ms-list-perf');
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
        emptyNotice.innerText = 'لا توجد عناصر مطابقة';
        list.appendChild(emptyNotice);
      }
      emptyNotice.style.display = 'block';
    } else if (emptyNotice) {
      emptyNotice.style.display = 'none';
    }
  }

  function togglePerfOption(id, isChecked) {
    if (perfFilterAll && !isChecked) {
      perfFilterAll = false;
      perfChartSelectedItems = cachedPerfOptions.map(o => o.id).filter(x => x !== id);
    } else if (isChecked) {
      if (!perfChartSelectedItems.includes(id)) perfChartSelectedItems.push(id);
      if (cachedPerfOptions.length > 0 && perfChartSelectedItems.length >= cachedPerfOptions.length) {
        perfFilterAll = true;
      }
    } else {
      perfFilterAll = false;
      perfChartSelectedItems = perfChartSelectedItems.filter(x => x !== id);
    }
    syncPerfDropdownUI();
    renderPerfChartFromCache();
  }

  function selectAllPerfOptions(selectAll) {
    if (selectAll) {
      perfFilterAll = true;
      perfChartSelectedItems = cachedPerfOptions.map(o => o.id);
    } else {
      perfFilterAll = false;
      perfChartSelectedItems = [];
    }
    syncPerfDropdownUI();
    renderPerfChartFromCache();
  }

  function syncPerfDropdownUI() {
    const totalOptions = cachedPerfOptions.length;
    const selectedCount = perfChartSelectedItems.length;
    const btn = document.getElementById('ms-btn-perf');
    const label = document.getElementById('ms-label-perf');
    const badge = document.getElementById('ms-badge-perf');

    const isAll = perfFilterAll || (totalOptions > 0 && selectedCount === totalOptions);
    if (btn) btn.classList.toggle('active', !isAll);

    if (label) {
      if (isAll) {
        label.innerText = 'فلتر متعدد (الكل)';
        if (badge) badge.style.display = 'none';
      } else if (selectedCount === 0) {
        label.innerText = 'بدون تحديد (0)';
        if (badge) badge.style.display = 'none';
      } else if (selectedCount === 1) {
        const item = cachedPerfOptions.find(o => o.id === perfChartSelectedItems[0]);
        label.innerText = item ? item.label : 'عنصر 1';
        if (badge) badge.style.display = 'none';
      } else {
        label.innerText = `محدد (${selectedCount})`;
        if (badge) {
          badge.innerText = selectedCount;
          badge.style.display = 'inline-flex';
        }
      }
    }

    const list = document.getElementById('ms-list-perf');
    if (list) {
      list.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        const id = cb.getAttribute('data-id');
        cb.checked = isAll ? true : perfChartSelectedItems.includes(id);
      });
    }
  }

  function updateDashboardPerformanceChart(passedData) {
    const dataset = (passedData !== undefined && Array.isArray(passedData)) ? passedData : ((typeof getActiveDataset === 'function') ? getActiveDataset() : (currentFilteredData || globalData || []));
    if (!dataset || dataset.length === 0) {
      if (typeof perfChartInstance !== 'undefined' && perfChartInstance) {
        perfChartInstance.data.labels = [];
        perfChartInstance.data.datasets[0].data = [];
        perfChartInstance.data.datasets[1].data = [];
        perfChartInstance.update('none');
      }
      const elPeak = document.getElementById('peak-badge');
      if (elPeak) elPeak.innerText = 'لا توجد بيانات';
      return;
    }

    const groups = {};

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || r['inflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || r['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const dObj = (typeof extractRowDate === 'function') ? extractRowDate(r) : null;

      let id = '';
      let label = '';
      let sortTs = 0;

      if (perfChartMode === 'days') {
        if (dObj && dObj.rawDate) {
          id = dObj.fullDate || 'غير محدد';
          sortTs = dObj.rawDate.getTime() || 0;
          const dayName = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][dObj.rawDate.getDay()] || '';
          label = `${dayName} ${dObj.dayMonth || id}`;
        } else {
          id = 'غير محدد';
          label = 'غير محدد';
        }
      } else if (perfChartMode === 'months') {
        if (dObj && dObj.yearMonth) {
          id = dObj.yearMonth;
          sortTs = new Date(id + '-01').getTime() || 0;
          label = 'شهر ' + id;
        } else {
          id = 'غير محدد';
          label = 'غير محدد';
        }
      } else { // 'branches'
        id = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        label = id;
        sortTs = 0;
      }

      if (!id) id = 'عام';
      if (!label) label = id;

      if (!groups[id]) {
        groups[id] = { id, label, sortTs, inVal: 0, outVal: 0, count: 0 };
      }
      groups[id].inVal += inVal;
      groups[id].outVal += outVal;
      groups[id].count++;
    });

    let items = Object.values(groups);

    if (perfChartMode === 'branches') {
      items.sort((a, b) => b.inVal - a.inVal);
    } else {
      const datedItems = items.filter(i => i.id !== 'غير محدد' && i.sortTs > 0);
      if (datedItems.length > 0) items = datedItems;
      items.sort((a, b) => a.sortTs - b.sortTs);
    }

    cachedPerfOptions = items;

    // Populate Multi-Select Dropdown List
    const listEl = document.getElementById('ms-list-perf');
    if (listEl) {
      listEl.innerHTML = '';
      items.forEach(opt => {
        const row = document.createElement('label');
        row.className = 'ms-item-row';
        row.setAttribute('data-search', `${opt.label} ${opt.id}`);

        const isChecked = (perfFilterAll || perfChartSelectedItems.length === items.length) ? true : perfChartSelectedItems.includes(opt.id);

        row.innerHTML = `
          <input type="checkbox" data-id="${opt.id}" ${isChecked ? 'checked' : ''} onchange="togglePerfOption('${opt.id}', this.checked)" />
          <span class="ms-item-label">${opt.label}</span>
          <span class="ms-item-count">${opt.inVal.toLocaleString('en-US', {maximumFractionDigits:0})} ر.س</span>
        `;
        listEl.appendChild(row);
      });
    }

    syncPerfDropdownUI();
    renderPerfChartFromCache();
  }

  function renderPerfChartFromCache() {
    if (!perfChartInstance) {
      const ctx = document.getElementById('performanceChart')?.getContext('2d');
      if (ctx) {
        initDefaultCharts();
      }
    }
    if (!perfChartInstance) return;

    let items = cachedPerfOptions || [];
    if (items.length === 0) return;

    if (!perfFilterAll) {
      const set = new Set(perfChartSelectedItems);
      items = items.filter(o => set.has(o.id));
    } else if (perfChartMode === 'branches' && items.length > 12) {
      items = items.slice(0, 12);
    }

    if (items.length === 0) {
      perfChartInstance.data.labels = [];
      perfChartInstance.data.datasets[0].data = [];
      perfChartInstance.data.datasets[1].data = [];
      perfChartInstance.update('none');
      const elPeak = document.getElementById('peak-badge');
      if (elPeak) elPeak.innerText = 'لا توجد عناصر محددة';
      return;
    }

    const isDark = document.body.classList.contains('dark-theme');
    if (perfChartInstance.options?.plugins?.legend?.labels) {
      perfChartInstance.options.plugins.legend.labels.color = isDark ? '#E2E8F0' : '#0F172A';
    }
    if (perfChartInstance.options?.scales?.x?.ticks) {
      perfChartInstance.options.scales.x.ticks.color = isDark ? '#94A3B8' : '#334155';
    }
    if (perfChartInstance.options?.scales?.y?.ticks) {
      perfChartInstance.options.scales.y.ticks.color = isDark ? '#94A3B8' : '#334155';
    }

    const labels = items.map(o => o.label);
    const inflowData = items.map(o => o.inVal);
    const outflowData = items.map(o => o.outVal);

    let inLabel = 'المقبوضات (ر.س)';
    let outLabel = 'المصروفات (ر.س)';
    if (perfChartMode === 'days') {
      inLabel = 'المقبوضات اليومية';
      outLabel = 'المصروفات اليومية';
    } else if (perfChartMode === 'months') {
      inLabel = 'المقبوضات الشهرية';
      outLabel = 'المصروفات الشهرية';
    } else {
      inLabel = 'مقبوضات الفرع';
      outLabel = 'مصروفات الفرع';
    }

    perfChartInstance.data.labels = labels;
    perfChartInstance.data.datasets[0].label = inLabel;
    perfChartInstance.data.datasets[0].data = inflowData;
    perfChartInstance.data.datasets[1].label = outLabel;
    perfChartInstance.data.datasets[1].data = outflowData;
    perfChartInstance.update('none');

    // Update Peak Badge
    let peak = items[0] || { label: '-', inVal: 0 };
    items.forEach(o => {
      if (o.inVal > peak.inVal) peak = o;
    });

    const elPeak = document.getElementById('peak-badge');
    if (elPeak) {
      elPeak.innerText = `الأعلى: ${peak.label} (${peak.inVal.toLocaleString('en-US', {maximumFractionDigits:0})} ر.س)`;
    }
  }

  // ===================== HIGH-PERFORMANCE TAB RENDER CACHE & SUITE =====================
// ===================== UNIVERSAL PAGINATION COMPONENT =====================
  function renderPaginationControls({ containerId, currentPage, totalItems, pageSize, onPageChangeName }) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!totalItems || totalItems <= 0) {
      container.innerHTML = '';
      return;
    }

    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIdx = (currentPage - 1) * pageSize + 1;
    const endIdx = Math.min(currentPage * pageSize, totalItems);

    let pagesHtml = '';
    let startP = Math.max(1, currentPage - 2);
    let endP = Math.min(totalPages, startP + 4);
    if (endP - startP < 4) {
      startP = Math.max(1, endP - 4);
    }

    if (startP > 1) {
      pagesHtml += `<button type="button" class="pagination-page-btn" onclick="${onPageChangeName}(1)">1</button>`;
      if (startP > 2) pagesHtml += `<span style="color:#94a3b8; padding:0 3px;">...</span>`;
    }

    for (let p = startP; p <= endP; p++) {
      pagesHtml += `<button type="button" class="pagination-page-btn ${p === currentPage ? 'active' : ''}" onclick="${onPageChangeName}(${p})">${p}</button>`;
    }

    if (endP < totalPages) {
      if (endP < totalPages - 1) pagesHtml += `<span style="color:#94a3b8; padding:0 3px;">...</span>`;
      pagesHtml += `<button type="button" class="pagination-page-btn" onclick="${onPageChangeName}(${totalPages})">${totalPages}</button>`;
    }

    container.innerHTML = `
      <div class="universal-pagination-bar">
        <div style="font-weight: 600;">
          عرض <strong style="color: #0284c7;">${startIdx.toLocaleString('en-US')}-${endIdx.toLocaleString('en-US')}</strong> من إجمالي <strong style="color: #0f172a;">${totalItems.toLocaleString('en-US')}</strong> حركة / سجل (<span style="color:#10b981;font-weight:700;">${pageSize} لكل صفحة</span>)
        </div>
        <div style="display: flex; align-items: center; gap: 6px;">
          <button type="button" class="pagination-nav-btn" onclick="${onPageChangeName}(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
            <i class="fa-solid fa-chevron-right"></i> السابق
          </button>
          ${pagesHtml}
          <button type="button" class="pagination-nav-btn" onclick="${onPageChangeName}(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
            التالي <i class="fa-solid fa-chevron-left"></i>
          </button>
        </div>
      </div>
    `;
  }

  // ===================== HOME DASHBOARD POWER ANALYTICS ENGINE =====================
  let dashBranchGrowthChartInstance = null;
  let dashIntradayCurveChartInstance = null;

  
  // ===================== AI EXECUTIVE DAILY BRIEFING ENGINE =====================
  function updateAIExecutiveBriefing(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers) {
    const elCard = document.getElementById('ai-executive-briefing-card');
    if (!elCard) return;

    data = data || [];
    branchInflow = branchInflow || {};
    totalInflow = totalInflow || 0;
    totalOutflow = totalOutflow || 0;
    totalHandovers = totalHandovers || 0;

    const fleet = window.companyFleet || [];
    const fmt = n => (Math.round(n) || 0).toLocaleString('en-US');

    // Date header
    const daysList = (typeof msFilterState !== 'undefined' && msFilterState.day && msFilterState.day.length > 0) ? msFilterState.day : [];
    const monthsList = (typeof msFilterState !== 'undefined' && msFilterState.month && msFilterState.month.length > 0) ? msFilterState.month : [];
    const selDay = daysList.length > 0 ? (daysList.length <= 2 ? daysList.join(', ') : `${daysList.length} أيام محددة`) : ((document.getElementById('gf-day') || {}).value || '');
    const selMonth = monthsList.length > 0 ? (monthsList.length <= 2 ? monthsList.join(', ') : `${monthsList.length} شهور محددة`) : ((document.getElementById('gf-month') || {}).value || '');
    const elDate = document.getElementById('ai-briefing-date');
    if (elDate) {
      if (selDay) elDate.innerText = 'تحليل تنفيذي شامل لأداء فترة (' + selDay + ') مقارنة بكفاءة الأسطول';
      else if (selMonth) elDate.innerText = 'تحليل تنفيذي تراكمي لأداء فترة (' + selMonth + ')';
      else if (data.length > 0) elDate.innerText = 'ملخص الحركات المعروضة في الفترة المحددة';
      else elDate.innerText = 'قراءة تنفيذية ذكية وموجزة للأداء المالي، تشغيل الأسطول، وتوصيات اتخاذ القرار';
    }

    // 1. Financial Narrative
    const elFin = document.getElementById('ai-briefing-financial');
    const netCash = totalInflow - totalOutflow - totalHandovers;
    const txCount = data.length;
    let electronicInflow = 0;
    data.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      if (inVal <= 0) return;
      const type = [r['طريقة الدفع'], r['نوع الحركة'], r['نوع العملية']].filter(Boolean).join(' ');
      if (/شبك|مدى|فيزا|ماستر|نقاط|بطاق|سداد|mada|visa/i.test(type)) {
        electronicInflow += inVal;
      }
    });
    const digitalPct = totalInflow > 0 ? Math.min(100, Math.round((electronicInflow / totalInflow) * 100)) : 0;
    if (elFin) {
      if (txCount > 0) {
        elFin.innerHTML = 'بلغ إجمالي التحصيل <b>' + fmt(totalInflow) + ' ر.س</b> عبر <b>' + txCount.toLocaleString('en-US') + ' حركة</b>، بصافي تدفق نقدي <b>' + fmt(netCash) + ' ر.س</b> (بعد مصروفات ' + fmt(totalOutflow) + ' وتوريدات ' + fmt(totalHandovers) + '). نسبة التحصيل الرقمي (مدى/شبكة) سجلت <b>' + digitalPct + '%</b>.';
      } else {
        elFin.innerHTML = 'بانتظار تحميل أو رفع ملف العمليات اليومية لاستخراج مؤشرات التحصيل والسيولة.';
      }
    }

    // 2. Fleet & Utilization Narrative (Strictly based on مؤجرة)
    const elFlt = document.getElementById('ai-briefing-fleet');
    let utilRate = 0;
    let rentedCars = 0;
    let idleCars = 0;
    let lostDaily = 0;
    if (elFlt) {
      if (fleet && fleet.length > 0) {
        const fleetSize = fleet.length;
        fleet.forEach(c => {
          const rawSt = c.fleetStatus || '';
          const st = (typeof canonicalDailyStatus === 'function') ? (canonicalDailyStatus(rawSt) || rawSt) : rawSt;
          let r = parseFloat(c.dailyRate) || 80;
          if (r > 500) r = Math.round(r / 30);
          if (st === 'مؤجرة' || /مؤجر|مستأجر|مستاجر|rent/i.test(st)) {
            rentedCars++;
          } else {
            idleCars++;
            lostDaily += r;
          }
        });
        utilRate = fleetSize > 0 ? ((rentedCars / fleetSize) * 100).toFixed(1) : 0;
        elFlt.innerHTML = 'أسطول الشركة يضم <b>' + fleetSize.toLocaleString('en-US') + ' سيارة</b>، يعمل منها <b>' + rentedCars.toLocaleString('en-US') + ' سيارة مؤجرة</b> بنسبة تشغيل <b>' + utilRate + '%</b>. بينما توجد <b>' + idleCars.toLocaleString('en-US') + ' سيارة متوقفة</b> تمثل فاقد إيراد مهدور قدره <b>' + fmt(lostDaily) + ' ر.س/يومياً</b>.';
      } else {
        elFlt.innerHTML = 'لم يتم تفعيل شيت الأسطول بعد. عند رفع ملف الأسطول سيتم حساب نسبة التشغيل المعتمدة على سيارات «مؤجرة» فقط وفاقد الفرصة البديلة آلياً.';
      }
    }

    // 3. Branches Narrative
    const branchEntries = Object.entries(branchInflow).filter(e => e[1] > 0).sort((a,b) => b[1] - a[1]);
    const elBr = document.getElementById('ai-briefing-branches');
    if (elBr) {
      if (branchEntries.length > 0) {
        const topB = branchEntries[0];
        const topPct = totalInflow > 0 ? Math.round((topB[1] / totalInflow) * 100) : 0;
        const lowB = branchEntries[branchEntries.length - 1];
        elBr.innerHTML = 'نشط اليوم <b>' + branchEntries.length + ' فروع</b>. تصدر المركز الأول <b>فرع (' + topB[0] + ')</b> بإيراد <b>' + fmt(topB[1]) + ' ر.س</b> مساهماً بنسبة <b>' + topPct + '%</b> من دخل الشركة، بينما سجل <b>فرع (' + lowB[0] + ')</b> أقل تحصيل بقيمة <b>' + fmt(lowB[1]) + ' ر.س</b>.';
      } else {
        elBr.innerHTML = 'لا توجد حركات فروع مسجلة للتاريخ المحدد.';
      }
    }

    // 4. Actionable AI Recommendation Narrative
    const elRec = document.getElementById('ai-briefing-recommendation');
    if (elRec) {
      if (txCount === 0) {
        elRec.innerHTML = '💡 يرجى رفع ملف العمليات أو تحديد التاريخ لعرض التوصيات التشغيلية الذكية.';
      } else if (fleet && fleet.length > 0 && parseFloat(utilRate) < 70) {
        elRec.innerHTML = '⚠️ <b>تنبيه تشغيلي:</b> نسبة تشغيل الأسطول (' + utilRate + '%) أقل من المستهدف (85%). يُنصح بتكثيف عروض التأجير على السيارات الراكدة للحد من الفاقد اليومي البالغ <b>' + fmt(lostDaily) + ' ر.س</b>.';
      } else if (branchEntries.length >= 2 && (branchEntries[0][1] / (totalInflow || 1)) > 0.40) {
        elRec.innerHTML = '💡 <b>توصية إعادة توازن:</b> فرع (' + branchEntries[0][0] + ') يستحوذ على الحصة الأكبر من الطلب؛ يُقترح دعمه بسيارات إضافية من الفروع الأقل إشغالاً لتعظيم العائد اليومي.';
      } else if (totalOutflow > 0 && (totalOutflow / (totalInflow || 1)) > 0.20) {
        elRec.innerHTML = '⚠️ <b>رقابة الصرف:</b> بلغت نسبة المصروفات (' + Math.round(totalOutflow/(totalInflow||1)*100) + '%) من الإيراد؛ يُوصى بتدقيق أوجه الصرف في الفروع لتعظيم صافي النقد.';
      } else {
        elRec.innerHTML = '✅ <b>أداء متزن:</b> مؤشرات التحصيل ومسار التدفق النقدي يسيران بصورة جيدة. استمر في متابعة إرجاع وتجديد العقود لضمان استقرار الإيراد.';
      }
    }
  }

  function copyExecutiveBriefing() {
    const dateStr = (document.getElementById('ai-briefing-date') || {}).innerText || 'اليوم';
    const fin = (document.getElementById('ai-briefing-financial') || {}).innerText || '';
    const flt = (document.getElementById('ai-briefing-fleet') || {}).innerText || '';
    const br = (document.getElementById('ai-briefing-branches') || {}).innerText || '';
    const rec = (document.getElementById('ai-briefing-recommendation') || {}).innerText || '';

    const text = '📊 *الموجز التنفيذي الذكي - تقرير الأداء اليومي*\n' +
      '📅 ' + dateStr + '\n\n' +
      '💵 *السيولة والتحصيل المالي:*\n' + fin + '\n\n' +
      '🚗 *كفاءة الأسطول والتشغيل:*\n' + flt + '\n\n' +
      '📍 *بوصلة الفروع والتحصيل:*\n' + br + '\n\n' +
      '💡 *توصية القرار التنفيذي:*\n' + rec + '\n\n' +
      '---\nتم إنشاؤه آلياً عبر منصة التحليلات المالية لشركة تأجير السيارات';

    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('تم نسخ الموجز التنفيذي بنجاح لمشاركته مع الإدارة العليا ✓', 'success');
      } catch (e) {
        showToast('المتصفح لا يدعم النسخ التلقائي المباشر.', 'info');
      }
    };

    if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        showToast('تم نسخ الموجز التنفيذي بنجاح لمشاركته مع الإدارة العليا ✓', 'success');
      }).catch(() => {
        fallbackCopy();
      });
    } else {
      fallbackCopy();
    }
  }

  function toggleExecutiveBriefing() {
    const content = document.getElementById('ai-briefing-content');
    const icon = document.getElementById('icon-toggle-briefing');
    if (!content) return;
    const isHidden = content.style.display === 'none';
    content.style.display = isHidden ? 'block' : 'none';
    if (icon) {
      icon.className = isHidden ? 'fa-solid fa-chevron-up' : 'fa-solid fa-chevron-down';
    }
  }
  
  function renderHomeDashboardPowerAnalytics(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers) {
    if (!data || data.length === 0) return;

    // 1. Update Ticker Bar
    const branchCount = Object.keys(branchInflow).length;
    const sortedBranches = Object.entries(branchInflow).sort((a,b) => b[1] - a[1]);
    const topBranch = sortedBranches[0] || ['-', 0];
    const lowBranch = sortedBranches[sortedBranches.length - 1] || ['-', 0];
    const avgBranchInflow = branchCount > 0 ? (totalInflow / branchCount) : 0;

    const elActBr = document.getElementById('pulse-active-branches');
    const elTopBr = document.getElementById('pulse-top-branch');
    const elHandovers = document.getElementById('pulse-handovers-val');
    const elDigRate = document.getElementById('pulse-digital-rate');

    if (elActBr) elActBr.innerText = `${branchCount} فروع`;
    if (elTopBr) elTopBr.innerText = `${topBranch[0]} (${topBranch[1].toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س)`;
    if (elHandovers) elHandovers.innerText = totalHandovers.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    // 2. Update Radar Card
    const elRadarTop = document.getElementById('dash-radar-top');
    const elRadarTopVal = document.getElementById('dash-radar-top-val');
    const elRadarActive = document.getElementById('dash-radar-active');
    const elRadarActiveVal = document.getElementById('dash-radar-active-val');
    const elRadarAvg = document.getElementById('dash-radar-avg-val');
    const elRadarLow = document.getElementById('dash-radar-low');
    const elRadarLowVal = document.getElementById('dash-radar-low-val');

    if (elRadarTop) elRadarTop.innerText = topBranch[0];
    if (elRadarTopVal) elRadarTopVal.innerText = topBranch[1].toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    // Count transactions per branch
    const branchTxCount = {};
    data.forEach(r => {
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
      branchTxCount[b] = (branchTxCount[b] || 0) + 1;
    });
    const mostActive = Object.entries(branchTxCount).sort((a,b) => b[1] - a[1])[0] || ['-', 0];
    if (elRadarActive) elRadarActive.innerText = mostActive[0];
    if (elRadarActiveVal) elRadarActiveVal.innerText = `${mostActive[1]} حركة`;
    if (elRadarAvg) elRadarAvg.innerText = avgBranchInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    if (elRadarLow) elRadarLow.innerText = lowBranch[0];
    if (elRadarLowVal) elRadarLowVal.innerText = lowBranch[1].toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    // 3. Render Branch Growth & Revenue Bar Chart
    const ctxBr = document.getElementById('dashBranchGrowthChart');
    if (ctxBr) {
      const top8Branches = sortedBranches.slice(0, 8);
      if (dashBranchGrowthChartInstance) {
        dashBranchGrowthChartInstance.data.labels = top8Branches.map(b => b[0]);
        dashBranchGrowthChartInstance.data.datasets[0].data = top8Branches.map(b => b[1]);
        dashBranchGrowthChartInstance.data.datasets[0].backgroundColor = top8Branches.map((b, i) => i === 0 ? '#0284c7' : (i < 3 ? '#06b6d4' : '#38bdf8'));
        dashBranchGrowthChartInstance.update('none');
      } else {
        const existingBr = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(ctxBr) : null;
        if (existingBr) existingBr.destroy();
        dashBranchGrowthChartInstance = new Chart(ctxBr.getContext('2d'), {
          type: 'bar',
          data: {
            labels: top8Branches.map(b => b[0]),
            datasets: [{
              label: 'إيرادات الفرع (ر.س)',
              data: top8Branches.map(b => b[1]),
              backgroundColor: top8Branches.map((b, i) => i === 0 ? '#0284c7' : (i < 3 ? '#06b6d4' : '#38bdf8')),
              borderRadius: 6,
              barThickness: 20
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: ctx => ` الإيراد: ${ctx.raw.toLocaleString()} ر.س`
                }
              }
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => (v/1000) + 'K' } }
            }
          }
        });
      }
    }

    // 4. Render Cumulative Inflow Velocity Curve
    const ctxCurve = document.getElementById('dashIntradayCurveChart');
    if (ctxCurve) {
      // Build cumulative hourly pace
      const hoursMap = {
        '08:00': 0, '10:00': 0, '12:00': 0, '14:00': 0, '16:00': 0, '18:00': 0, '20:00': 0, '22:00': 0, '23:59': 0
      };
      const hoursKeys = Object.keys(hoursMap);

      data.forEach(r => {
        const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (inVal <= 0) return;
        const timeStr = String(r['التاريخ والوقت'] || '').slice(11, 16);
        let assigned = '23:59';
        for (let h of hoursKeys) {
          if (timeStr <= h) { assigned = h; break; }
        }
        hoursMap[assigned] += inVal;
      });

      let cum = 0;
      const cumData = hoursKeys.map(h => {
        cum += hoursMap[h];
        return Math.round(cum);
      });

      if (dashIntradayCurveChartInstance) {
        dashIntradayCurveChartInstance.data.labels = hoursKeys;
        dashIntradayCurveChartInstance.data.datasets[0].data = cumData;
        dashIntradayCurveChartInstance.update('none');
      } else {
        const existingCurve = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(ctxCurve) : null;
        if (existingCurve) existingCurve.destroy();
        dashIntradayCurveChartInstance = new Chart(ctxCurve.getContext('2d'), {
          type: 'line',
          data: {
            labels: hoursKeys,
            datasets: [{
              label: 'الإيراد التراكمي (ر.س)',
              data: cumData,
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              fill: true,
              borderWidth: 3,
              tension: 0.35,
              pointRadius: 4,
              pointBackgroundColor: '#ffffff',
              pointBorderColor: '#10b981',
              pointBorderWidth: 2
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: ctx => ` التراكمي: ${ctx.raw.toLocaleString()} ر.س`
                }
              }
            },
            scales: {
              x: { grid: { display: false } },
              y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => (v/1000) + 'K' } }
            }
          }
        });
      }
    }

    // 5. Update Growth Engines Progress Bars
    let extInflow = 0;
    let advInflow = 0;
    let digitalInflow = 0;

    data.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();

      if (action.includes('تمديد') || note.includes('تمديد')) extInflow += inVal;
      else if (action.includes('مقدم') || note.includes('مقدم')) advInflow += inVal;

      if (payStr.includes('مدى') || payStr.includes('شبكة') || payStr.includes('بطاقة') || payStr.includes('تحويل') || payStr.includes('تابي')) {
        digitalInflow += inVal;
      }
    });

    const extPct = totalInflow > 0 ? (extInflow / totalInflow * 100) : 0;
    const advPct = totalInflow > 0 ? (advInflow / totalInflow * 100) : 0;
    const digPct = totalInflow > 0 ? (digitalInflow / totalInflow * 100) : 0;
    const safetyPct = totalInflow > 0 ? Math.max(0, 100 - (totalDiscounts / totalInflow * 100)) : 100;

    const elExt = document.getElementById('lbl-engine-ext');
    const barExt = document.getElementById('bar-engine-ext');
    if (elExt && barExt) {
      elExt.innerText = extPct.toFixed(1) + '%';
      barExt.style.width = Math.min(100, extPct) + '%';
    }

    const elAdv = document.getElementById('lbl-engine-adv');
    const barAdv = document.getElementById('bar-engine-adv');
    if (elAdv && barAdv) {
      elAdv.innerText = advPct.toFixed(1) + '%';
      barAdv.style.width = Math.min(100, advPct) + '%';
    }

    const elDig = document.getElementById('lbl-engine-digital');
    const barDig = document.getElementById('bar-engine-digital');
    if (elDig && barDig) {
      elDig.innerText = digPct.toFixed(1) + '%';
      barDig.style.width = Math.min(100, digPct) + '%';
    }
    if (elDigRate) elDigRate.innerText = digPct.toFixed(1) + '%';

    const elSafe = document.getElementById('lbl-engine-safety');
    const barSafe = document.getElementById('bar-engine-safety');
    if (elSafe && barSafe) {
      elSafe.innerText = safetyPct.toFixed(1) + '% أمان مالي';
      barSafe.style.width = Math.min(100, safetyPct) + '%';
    }

    // Update AI Executive Briefing
    if (typeof updateAIExecutiveBriefing === 'function') {
      updateAIExecutiveBriefing(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers);
    }

    // Update Contract Champions & Quick Insights
    if (typeof updateBranchContractsLeaderboard === 'function') {
      updateBranchContractsLeaderboard(data, currentLeaderboardSort);
    }
  }



  function filterByContractLeader(type) {
    let targetBranch = '';
    let label = '';
    if (type === 'new') {
      targetBranch = window._topContractLeaders?.topNew?.branch || '';
      label = 'أكثر فرع فتح عقود جديدة';
    } else if (type === 'ext') {
      targetBranch = window._topContractLeaders?.topExt?.branch || '';
      label = 'أكثر فرع عنده تمديدات';
    } else if (type === 'closed') {
      targetBranch = window._topContractLeaders?.topClosed?.branch || '';
      label = 'أكثر فرع أغلق عقود';
    }

    if (!targetBranch || targetBranch === '-') {
      showToast('لا توجد بيانات كافية لهذه الفئة في الفترة المحددة', 'info');
      return;
    }

    const currBranches = msFilterState.branch || [];
    if (activeLeaderFilter === type && currBranches.length === 1 && currBranches[0] === targetBranch) {
      msFilterState.branch = [];
      activeLeaderFilter = null;
      syncMultiSelectUI('branch');
      applyGlobalFilters();
      updateLeaderBtnActiveState();
      showToast('تم إلغاء التصفية الخاصة وإظهار كافة الفروع', 'info');
      return;
    }

    msFilterState.branch = [targetBranch];
    activeLeaderFilter = type;
    syncMultiSelectUI('branch');
    applyGlobalFilters();
    updateLeaderBtnActiveState();
    showToast(`تمت التصفية بنجاح على: ${targetBranch} (${label})`, 'success');
  }

  function filterByBranchDirect(branchName) {
    if (!branchName) return;
    msFilterState.branch = [branchName];
    activeLeaderFilter = null;
    syncMultiSelectUI('branch');
    applyGlobalFilters();
    updateLeaderBtnActiveState();
    switchSection('dashboard');
    showToast(`تمت التصفية المباشرة على: ${branchName}`, 'success');
  }

  function updateLeaderBtnActiveState() {
    const isSingleBranch = (msFilterState.branch || []).length === 1;
    const currVal = isSingleBranch ? msFilterState.branch[0] : '';

    const btnNew = document.getElementById('btn-leader-new');
    const btnExt = document.getElementById('btn-leader-ext');
    const btnClosed = document.getElementById('btn-leader-closed');

    if (btnNew) btnNew.classList.toggle('active', Boolean(activeLeaderFilter === 'new' && currVal && currVal === window._topContractLeaders?.topNew?.branch));
    if (btnExt) btnExt.classList.toggle('active', Boolean(activeLeaderFilter === 'ext' && currVal && currVal === window._topContractLeaders?.topExt?.branch));
    if (btnClosed) btnClosed.classList.toggle('active', Boolean(activeLeaderFilter === 'closed' && currVal && currVal === window._topContractLeaders?.topClosed?.branch));
  }

  function updateBranchContractsLeaderboard(dataset, sortBy = currentLeaderboardSort) {
    cachedLeaderboardDataset = dataset;
    currentLeaderboardSort = sortBy;
    const branchStats = {};

    dataset.forEach(r => {
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'الفرع الرئيسي').trim();
      if (!branchStats[b]) {
        branchStats[b] = {
          branch: b,
          newCount: 0,
          newInflow: 0,
          extCount: 0,
          extInflow: 0,
          closedCount: 0,
          closedInflow: 0,
          totalInflow: 0
        };
      }

      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');

      if (action.includes('مقدم') || note.includes('مقدم') || action.includes('جديد') || note.includes('جديد')) {
        branchStats[b].newCount++;
        branchStats[b].newInflow += inVal;
      } else if (action.includes('تمديد') || note.includes('تمديد')) {
        branchStats[b].extCount++;
        branchStats[b].extInflow += inVal;
      } else if (action.includes('تصفية') || note.includes('تصفية') || action.includes('إغلاق') || note.includes('إغلاق')) {
        branchStats[b].closedCount++;
        branchStats[b].closedInflow += inVal;
      }
      branchStats[b].totalInflow += inVal;
    });

    const list = Object.values(branchStats);

    // 1. Identify category champions
    const sortedByNew = [...list].sort((a,b) => b.newCount !== a.newCount ? b.newCount - a.newCount : b.newInflow - a.newInflow);
    const sortedByExt = [...list].sort((a,b) => b.extCount !== a.extCount ? b.extCount - a.extCount : b.extInflow - a.extInflow);
    const sortedByClosed = [...list].sort((a,b) => b.closedCount !== a.closedCount ? b.closedCount - a.closedCount : b.closedInflow - a.closedInflow);

    const topNew = sortedByNew[0] || null;
    const topExt = sortedByExt[0] || null;
    const topClosed = sortedByClosed[0] || null;

    window._topContractLeaders = { topNew, topExt, topClosed };

    // Update Top Branch Cards in Contracts Section
    const elNewName = document.getElementById('cnt-top-new-branch-name');
    const elNewStats = document.getElementById('cnt-top-new-branch-stats');
    const elNewInflow = document.getElementById('cnt-top-new-branch-inflow');

    if (topNew && topNew.newCount > 0) {
      if (elNewName) elNewName.textContent = topNew.branch;
      if (elNewStats) elNewStats.textContent = `${topNew.newCount} عقود جديدة مفتوحة`;
      if (elNewInflow) elNewInflow.textContent = `تحصيل مقدمات: ${topNew.newInflow.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س`;
    } else {
      if (elNewName) elNewName.textContent = '-';
      if (elNewStats) elNewStats.textContent = 'لا توجد عقود جديدة مسجلة';
      if (elNewInflow) elNewInflow.textContent = 'تحصيل مقدمات: 0.00 ر.س';
    }

    const elExtName = document.getElementById('cnt-top-ext-branch-name');
    const elExtStats = document.getElementById('cnt-top-ext-branch-stats');
    const elExtInflow = document.getElementById('cnt-top-ext-branch-inflow');

    if (topExt && topExt.extCount > 0) {
      if (elExtName) elExtName.textContent = topExt.branch;
      if (elExtStats) elExtStats.textContent = `${topExt.extCount} تمديد عقد`;
      if (elExtInflow) elExtInflow.textContent = `إيرادات تمديد: ${topExt.extInflow.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س`;
    } else {
      if (elExtName) elExtName.textContent = '-';
      if (elExtStats) elExtStats.textContent = 'لا توجد تمديدات مسجلة';
      if (elExtInflow) elExtInflow.textContent = 'إيرادات تمديد: 0.00 ر.س';
    }

    const elClName = document.getElementById('cnt-top-closed-branch-name');
    const elClStats = document.getElementById('cnt-top-closed-branch-stats');
    const elClInflow = document.getElementById('cnt-top-closed-branch-inflow');

    if (topClosed && topClosed.closedCount > 0) {
      if (elClName) elClName.textContent = topClosed.branch;
      if (elClStats) elClStats.textContent = `${topClosed.closedCount} عقد مصفى ومغلق`;
      if (elClInflow) elClInflow.textContent = `مبالغ تسويات: ${topClosed.closedInflow.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س`;
    } else {
      if (elClName) elClName.textContent = '-';
      if (elClStats) elClStats.textContent = 'لا توجد عقود مغلقة بالفترة';
      if (elClInflow) elClInflow.textContent = 'مبالغ تسويات: 0.00 ر.س';
    }

    // Keep legacy references working
    const vEl = document.getElementById('cnt-top-branch-val');
    const sEl = document.getElementById('cnt-top-branch-sub');
    const dEl = document.getElementById('cnt-top-branch-detail');
    if (vEl && topNew) vEl.textContent = topNew.branch;
    if (sEl && topNew) sEl.textContent = `${topNew.newCount} عقود جديدة مفتوحة`;
    if (dEl && topNew) dEl.textContent = `تحصيل مقدمات: ${topNew.newInflow.toLocaleString('en-US')} ر.س`;

    // Update Quick Bar on Main Dashboard
    updateMainDashboardContractChampions(topNew, topExt, topClosed);
    updateLeaderBtnActiveState();

    // 2. Sort list according to sortBy
    let sorted = [];
    if (sortBy === 'new') {
      sorted = sortedByNew;
    } else if (sortBy === 'ext') {
      sorted = sortedByExt;
    } else if (sortBy === 'closed') {
      sorted = sortedByClosed;
    } else if (sortBy === 'revenue') {
      sorted = [...list].sort((a,b) => b.totalInflow - a.totalInflow);
    } else {
      sorted = sortedByNew;
    }

    cachedLeaderboardData = sorted;

    // Update sort buttons active state
    document.querySelectorAll('#btn-sort-cnt-new, #btn-sort-cnt-ext, #btn-sort-cnt-closed, #btn-sort-cnt-rev').forEach(b => b.classList.remove('active'));
    const currSortBtn = document.getElementById(`btn-sort-cnt-${sortBy}`);
    if (currSortBtn) currSortBtn.classList.add('active');

    const tbody = document.getElementById('branch-contracts-leaderboard-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (sorted.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:#94a3b8;">لا توجد بيانات فروع مسجلة</td></tr>';
      return;
    }

    const medals = ['🥇 الأول', '🥈 الثاني', '🥉 الثالث'];

    sorted.forEach((item, idx) => {
      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #f1f5f9';
      if (idx === 0) {
        if (sortBy === 'new' && item.newCount > 0) tr.style.background = '#f0fdf4';
        else if (sortBy === 'ext' && item.extCount > 0) tr.style.background = '#f0f9ff';
        else if (sortBy === 'closed' && item.closedCount > 0) tr.style.background = '#fffbeb';
        else tr.style.background = '#f8fafc';
      }

      const totalLifecycle = item.extCount + item.closedCount;
      const retention = totalLifecycle > 0 ? (item.extCount / totalLifecycle * 100) : (item.newCount > 0 ? 100 : 0);

      let badgeRating = '<span style="background:#ecfdf5;color:#047857;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;">ممتاز 🔥</span>';
      if (item.newCount === 0 && item.extCount === 0) {
        badgeRating = '<span style="background:#fef2f2;color:#dc2626;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;">راكد</span>';
      } else if (item.newCount === 0) {
        badgeRating = '<span style="background:#eff6ff;color:#1e40af;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;">تمديدات فقط</span>';
      }

      const isNewActive = sortBy === 'new';
      const isExtActive = sortBy === 'ext';
      const isClosedActive = sortBy === 'closed';

      tr.innerHTML = `
        <td style="padding: 10px; font-weight: 800; color: ${idx < 3 ? '#d97706' : '#64748b'};">${medals[idx] || (idx + 1)}</td>
        <td style="padding: 10px; font-weight: 800; color: #0284c7; cursor:pointer;" onclick="filterByBranchDirect('${item.branch.replace(/'/g, "\\'")}')" title="اضغط لتصفية المنظومة على هذا الفرع">${item.branch} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.68rem;opacity:0.6;"></i></td>
        <td style="padding: 10px; font-weight: 800; color: #10b981; font-size: 0.95rem; ${isNewActive ? 'background: rgba(16, 185, 129, 0.08); border-radius:6px;' : ''}">${item.newCount} عقد جديد</td>
        <td style="padding: 10px; font-weight: 700;">${item.newInflow.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س</td>
        <td style="padding: 10px; font-weight: 700; color: #0284c7; ${isExtActive ? 'background: rgba(2, 132, 199, 0.08); border-radius:6px;' : ''}">${item.extCount} تمديد</td>
        <td style="padding: 10px; font-weight: 700;">${item.extInflow.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س</td>
        <td style="padding: 10px; font-weight: 700; color: #f59e0b; ${isClosedActive ? 'background: rgba(245, 158, 11, 0.08); border-radius:6px;' : ''}">${item.closedCount} إغلاق</td>
        <td style="padding: 10px; font-weight: 800; color: #059669;">${retention.toFixed(1)}%</td>
        <td style="padding: 10px;">${badgeRating}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  window.changeContractsPage = function(p) {
    const q = (document.getElementById('cnt-filter-search') ? document.getElementById('cnt-filter-search').value : '').trim();
    if (q) {
      applyContractTableSearch(p);
    } else {
      setContractTableTab(currentContractTableTab, p);
    }
    const tblEl = document.getElementById('contracts-table-tbody');
    if (tblEl) {
      const card = tblEl.closest('.dashboard-card');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  function applyContractTableSearch(page = 1) {
    const q = (document.getElementById('cnt-filter-search') ? document.getElementById('cnt-filter-search').value : '').trim().toLowerCase();
    const list = cachedContractGroups[currentContractTableTab] || [];
    const tbody = document.getElementById('contracts-table-tbody');
    if (!tbody) return;

    contractsCurrentPage = page || 1;

    const filtered = list.filter(item => {
      if (!q) return true;
      const t = `${item.contract} ${item.voucher} ${item.client} ${item.plate} ${item.branch} ${item.user} ${item.note}`.toLowerCase();
      return t.includes(q);
    });

    const totalCount = filtered.length;
    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:#94a3b8; padding:24px;">لا توجد عقود مطابقة لشروط البحث</td></tr>';
      renderPaginationControls({
        containerId: 'contracts-pagination-container',
        currentPage: 1,
        totalItems: 0,
        pageSize: CONTRACTS_PAGE_SIZE,
        onPageChangeName: 'changeContractsPage'
      });
      return;
    }

    const totalPages = Math.max(1, Math.ceil(totalCount / CONTRACTS_PAGE_SIZE));
    if (contractsCurrentPage > totalPages) contractsCurrentPage = totalPages;
    if (contractsCurrentPage < 1) contractsCurrentPage = 1;

    const startIdx = (contractsCurrentPage - 1) * CONTRACTS_PAGE_SIZE;
    const pagedList = filtered.slice(startIdx, startIdx + CONTRACTS_PAGE_SIZE);

    tbody.innerHTML = pagedList.map(item => `
      <tr>
        <td style="font-weight:700; color:#0284c7;">#${item.contract}</td>
        <td style="font-weight:600; color:#64748b;">#${item.voucher}</td>
        <td style="font-weight:700; color:#0f172a;">${item.client}</td>
        <td style="font-weight:700;">${item.plate}</td>
        <td><span style="background:#f1f5f9; padding:2px 8px; border-radius:6px; font-weight:700;">${item.branch}</span></td>
        <td style="font-weight:800; color:#10b981;">${item.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} ر.س</td>
        <td style="color:#64748b;">${item.user}</td>
        <td style="color:#94a3b8; font-size:0.75rem;">${item.date}</td>
        <td style="font-size:0.75rem; color:#64748b; max-width:220px;" title="${item.note}">${item.note}</td>
      </tr>
    `).join('');

    renderPaginationControls({
      containerId: 'contracts-pagination-container',
      currentPage: contractsCurrentPage,
      totalItems: totalCount,
      pageSize: CONTRACTS_PAGE_SIZE,
      onPageChangeName: 'changeContractsPage'
    });
  }

  async function exportBranchContractsLeaderboard() {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!cachedLeaderboardData || cachedLeaderboardData.length === 0) {
      showToast('لا توجد بيانات فروع لتصديرها.', 'error');
      return;
    }
    const exportData = cachedLeaderboardData.map((b, idx) => ({
      'الترتيب': idx + 1,
      'اسم الفرع': b.branch,
      'العقود المفتوحة جديداً': b.newCount,
      'مقبوضات العقود الجديدة (ر.س)': b.newInflow,
      'تمديدات العقود': b.extCount,
      'إيرادات التمديد (ر.س)': b.extInflow,
      'العقود المغلقة': b.closedCount,
      'إجمالي الحركات': b.newCount + b.extCount + b.closedCount
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Top_Branches_Contracts');
    XLSX.writeFile(wb, 'ترتيب_الفروع_في_العقود_الجديدة.xlsx');
    showToast('تم تصدير تقرير ترتيب الفروع في العقود بنجاح!', 'success');
  }

  async function exportCurrentContractTable() {


    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    const list = cachedContractGroups[currentContractTableTab] || [];
    if (list.length === 0) {
      showToast('لا توجد عقود مسجلة للتصدير.', 'info');
      return;
    }
    const exportData = list.map(item => ({
      'رقم العقد': item.contract,
      'رقم السند': item.voucher,
      'اسم العميل': item.client,
      'رقم اللوحة': item.plate,
      'الفرع': item.branch,
      'المبلغ (ر.س)': item.amount,
      'الموظف': item.user,
      'التاريخ': item.date,
      'البيان': item.note
    }));
    const tabNames = { new: 'عقود_جديدة', ext: 'تمديدات_عقود', closed: 'عقود_مغلقة' };
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, tabNames[currentContractTableTab] || 'العقود');
    XLSX.writeFile(wb, `تقرير_${tabNames[currentContractTableTab] || 'العقود'}.xlsx`);
    showToast('تم تصدير كشف تفاصيل العقود بنجاح!', 'success');
  }


