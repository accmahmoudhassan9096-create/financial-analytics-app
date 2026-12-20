  // contracts.js — وحدة العقود: جدول العقود والقوائم المالية والبحث والتصدير (app.js 1531-1630، 3381-3969، 9192-9244؛ يتضمن حذف الإسناد الميت الأول لـ window.changeContractsPage 1535-1542 بأسلوب الدمج A).
// Contracts module: contracts table, financial views, render/search/export. Source: app.js lines 1531-1630, 3381-3969, 9192-9244. Includes removal of the dead first window.changeContractsPage assignment (1535-1542), Consolidation-A style.
// ===================== CONTRACTS TAB PAGINATION (50 PER PAGE) =====================
  let contractsCurrentPage = 1;
  const CONTRACTS_PAGE_SIZE = 50;


  function setContractTableTab(tab, page = 1) {
    currentContractTableTab = tab;
    contractsCurrentPage = page || 1;
    document.querySelectorAll('#section-contracts .period-pill').forEach(b => b.classList.remove('active'));

    const list = cachedContractGroups[tab] || [];
    const subhead = document.getElementById('contracts-table-subhead');

    const btnNew = document.getElementById('btn-cnt-tab-new');
    const btnExt = document.getElementById('btn-cnt-tab-ext');
    const btnClosed = document.getElementById('btn-cnt-tab-closed');

    if (tab === 'new') {
      if (btnNew) btnNew.classList.add('active');
      if (subhead) subhead.innerText = 'عرض كافة العقود الجديدة المفتوحة ومقدمات التأجير (50 عقد لكل صفحة)';
    } else if (tab === 'ext') {
      if (btnExt) btnExt.classList.add('active');
      if (subhead) subhead.innerText = 'عرض تمديدات العقود وفترات التجديد (50 عقد لكل صفحة)';
    } else if (tab === 'closed') {
      if (btnClosed) btnClosed.classList.add('active');
      if (subhead) subhead.innerText = 'عرض العقود المغلقة والمصفاة والتسويات الختامية (50 عقد لكل صفحة)';
    }

    const tbody = document.getElementById('contracts-table-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const totalCount = list.length;
    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:#94a3b8; padding:24px;">لا توجد حركات مسجلة في هذا التصنيف اليوم</td></tr>';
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
    const pagedList = list.slice(startIdx, startIdx + CONTRACTS_PAGE_SIZE);

    const rowsHtml = pagedList.map(item => `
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

    tbody.innerHTML = rowsHtml;

    renderPaginationControls({
      containerId: 'contracts-pagination-container',
      currentPage: contractsCurrentPage,
      totalItems: totalCount,
      pageSize: CONTRACTS_PAGE_SIZE,
      onPageChangeName: 'changeContractsPage'
    });
  }

  // ===================== OPERATIONS TABLE PAGINATION (50 PER PAGE) =====================
  let operationsCurrentPage = 1;
  const OPERATIONS_PAGE_SIZE = 50;

  window.changeOperationsPage = function(p) {
    const d = (currentFilteredData && currentFilteredData.length) ? currentFilteredData : globalData;
    renderTable(d, p);
    const tblEl = document.getElementById('table-body');
    if (tblEl) {
      const card = tblEl.closest('.dashboard-card');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  
  // ===================== CONTRACTS LIFECYCLE ENGINE =====================
  let contractMixChartInstance = null;
  let contractRevenueChartInstance = null;
  let currentContractTableTab = 'new';
  let cachedContractGroups = { new: [], ext: [], closed: [] };

  function renderContractsView() {
    const dataset = (currentFilteredData && currentFilteredData.length > 0) ? currentFilteredData : globalData;
    if (!dataset || dataset.length === 0) return;

    let newCount = 0, newInflow = 0;
    let extCount = 0, extInflow = 0;
    let closedCount = 0, closedInflow = 0;
    let totalInflow = 0;

    cachedContractGroups = { new: [], ext: [], closed: [] };

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      totalInflow += inVal;

      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');

      const item = {
        contract: String(r['رقم العقد'] || '-'),
        voucher: String(r['رقم السند'] || '-'),
        client: String(r['اسم العميل'] || '-'),
        plate: String(r['رقم اللوحة'] || '-'),
        branch: String(r['اسم الفرع'] || r['الفرع'] || '-').trim(),
        amount: inVal > 0 ? inVal : outVal,
        user: String(r['أضيف بواسطة'] || '-').split('SysVR')[0].trim(),
        date: String(r['التاريخ والوقت'] || '').replace('T', ' ').slice(0, 16),
        note: note
      };

      if (action.includes('مقدم') || note.includes('مقدم') || action.includes('جديد') || note.includes('جديد')) {
        newCount++;
        newInflow += inVal;
        cachedContractGroups.new.push(item);
      } else if (action.includes('تمديد') || note.includes('تمديد')) {
        extCount++;
        extInflow += inVal;
        cachedContractGroups.ext.push(item);
      } else if (action.includes('تصفية') || note.includes('تصفية') || action.includes('إغلاق') || note.includes('إغلاق')) {
        closedCount++;
        closedInflow += inVal;
        cachedContractGroups.closed.push(item);
      }
    });

    const totalOps = newCount + extCount + closedCount;
    const retentionRate = (extCount + closedCount) > 0 ? (extCount / (extCount + closedCount) * 100) : 0;
    const avgContractVal = totalOps > 0 ? ((newInflow + extInflow + closedInflow) / totalOps) : 0;

    const retEl = document.getElementById('contracts-retention-rate');
    if (retEl) retEl.innerText = retentionRate.toFixed(1) + '%';
    const newCntEl = document.getElementById('cnt-new-count');
    if (newCntEl) newCntEl.innerText = `${newCount} عقد جديد`;
    const newValEl = document.getElementById('cnt-new-val');
    if (newValEl) newValEl.innerText = newInflow.toLocaleString('en-US') + ' ر.س مقبوضات';

    const extCntEl = document.getElementById('cnt-ext-count');
    if (extCntEl) extCntEl.innerText = `${extCount} تمديد عقد`;
    const extValEl = document.getElementById('cnt-ext-val');
    if (extValEl) extValEl.innerText = extInflow.toLocaleString('en-US') + ' ر.س إيراد';

    const clCntEl = document.getElementById('cnt-closed-count');
    if (clCntEl) clCntEl.innerText = `${closedCount} عقد مصفى`;
    const clValEl = document.getElementById('cnt-closed-val');
    if (clValEl) clValEl.innerText = closedInflow.toLocaleString('en-US') + ' ر.س تسويات';

    const avgValEl = document.getElementById('cnt-avg-val');
    if (avgValEl) avgValEl.innerText = avgContractVal.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const bNew = document.getElementById('badge-cnt-new');
    if (bNew) bNew.innerText = newCount;
    const bExt = document.getElementById('badge-cnt-ext');
    if (bExt) bExt.innerText = extCount;
    const bClosed = document.getElementById('badge-cnt-closed');
    if (bClosed) bClosed.innerText = closedCount;

    // 1. Chart: Contract Operations Mix (Donut)
    const canvasMix = document.getElementById('contractMixChart');
    if (canvasMix) {
      const ctxMix = canvasMix.getContext('2d');
      if (contractMixChartInstance) contractMixChartInstance.destroy();
      contractMixChartInstance = new Chart(ctxMix, {
        type: 'doughnut',
        data: {
          labels: ['عقود جديدة مفتوحة', 'تمديدات العقود', 'تصفيات وإغلاقات'],
          datasets: [{
            data: [newCount, extCount, closedCount],
            backgroundColor: ['#10b981', '#0284c7', '#f59e0b'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          plugins: { legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo' } } } }
        }
      });
    }

    // 2. Chart: Contract Revenue by Category (Bar)
    const canvasRev = document.getElementById('contractRevenueChart');
    if (canvasRev) {
      const ctxRev = canvasRev.getContext('2d');
      if (contractRevenueChartInstance) contractRevenueChartInstance.destroy();
      contractRevenueChartInstance = new Chart(ctxRev, {
        type: 'bar',
        data: {
          labels: ['مقدمات العقود الجديدة', 'إيرادات التمديد', 'تسويات الإغلاق'],
          datasets: [{
            label: 'الإيراد المحصل (ر.س)',
            data: [newInflow, extInflow, closedInflow],
            backgroundColor: ['#10b981', '#0284c7', '#f59e0b'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false } },
            y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => v.toLocaleString() } }
          }
        }
      });
    }

    // Update Top Branches Leaderboard in New Contracts
    updateBranchContractsLeaderboard(dataset);

    // Render active contracts tab table
    setContractTableTab(currentContractTableTab);
  }

  // (setContractTableTab moved to pagination suite)
  // ===================== REVENUE ANALYSIS ENGINE =====================
  function renderRevenueView(passedDataset) {
    const dataset = (passedDataset !== undefined && Array.isArray(passedDataset)) ? passedDataset : ((typeof getActiveDataset === 'function') ? getActiveDataset() : globalData);
    let totalInflow = 0;
    let extInflow = 0;
    let advInflow = 0;
    let settleInflow = 0;
    let otherInflow = 0;
    const topReceipts = [];

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      if (inVal <= 0) return;
      totalInflow += inVal;

      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');

      if (action.includes('تمديد') || note.includes('تمديد')) {
        extInflow += inVal;
      } else if (action.includes('مقدم') || note.includes('مقدم')) {
        advInflow += inVal;
      } else if (action.includes('تصفية') || note.includes('تصفية')) {
        settleInflow += inVal;
      } else {
        otherInflow += inVal;
      }

      topReceipts.push({
        voucher: String(r['رقم السند'] || '-'),
        client: String(r['اسم العميل'] || '-'),
        amount: inVal,
        branch: String(r['اسم الفرع'] || r['الفرع'] || '-').trim(),
        action: action || 'قبض',
        plate: String(r['رقم اللوحة'] || '-')
      });
    });

    document.getElementById('rev-ext-val').innerText = extInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('rev-ext-pct').innerText = (totalInflow > 0 ? (extInflow / totalInflow * 100).toFixed(1) : '0') + '% من الإجمالي';

    document.getElementById('rev-adv-val').innerText = advInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('rev-adv-pct').innerText = (totalInflow > 0 ? (advInflow / totalInflow * 100).toFixed(1) : '0') + '% من الإجمالي';

    document.getElementById('rev-settle-val').innerText = settleInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('rev-settle-pct').innerText = (totalInflow > 0 ? (settleInflow / totalInflow * 100).toFixed(1) : '0') + '% من الإجمالي';

    document.getElementById('rev-other-val').innerText = otherInflow.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('rev-other-pct').innerText = (totalInflow > 0 ? (otherInflow / totalInflow * 100).toFixed(1) : '0') + '% من الإجمالي';

    // Chart: Revenue Streams
    const ctx = document.getElementById('revenueStreamsChart').getContext('2d');
    if (revenueStreamsChartInstance) revenueStreamsChartInstance.destroy();
    revenueStreamsChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['تمديد العقود', 'مقدمات العقود', 'تصفيات وتسويات', 'تحصيلات أخرى وقضائية'],
        datasets: [{
          data: [extInflow, advInflow, settleInflow, otherInflow],
          backgroundColor: ['#0284c7', '#06b6d4', '#10b981', '#f59e0b'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: { legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo' } } } }
      }
    });

    // Table: Top Inflow Transactions
    topReceipts.sort((a, b) => b.amount - a.amount);
    const tbody = document.getElementById('top-revenue-tbody');
    tbody.innerHTML = '';
    topReceipts.slice(0, 10).forEach(item => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:#0284c7;">#${item.voucher}</td>
        <td style="font-weight:600;">${item.client}</td>
        <td style="font-weight:800; color:#10b981;">${item.amount.toLocaleString('en-US')} ر.س</td>
        <td>${item.branch}</td>
        <td><span style="background:#f1f5f9; padding:2px 8px; border-radius:6px; font-weight:700;">${item.action}</span></td>
        <td style="font-weight:700;">${item.plate}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ===================== EXPENSE ANALYSIS ENGINE =====================
  function renderExpenseView(passedDataset) {
    const dataset = (passedDataset !== undefined && Array.isArray(passedDataset)) ? passedDataset : ((typeof getActiveDataset === 'function') ? getActiveDataset() : globalData);
    let totalOutflow = 0;
    let refunds = 0;
    let refundCount = 0;
    let discounts = 0;
    let handovers = 0;
    let otherExp = 0;
    const outflowsList = [];

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      const branch = String(r['اسم الفرع'] || r['الفرع'] || '-').trim();
      const voucher = String(r['رقم السند'] || '-');
      const user = String(r['أضيف بواسطة'] || '-').split('SysVR')[0].trim();
      const client = String(r['اسم العميل'] || '-');

      // Check discounts
      if (action.includes('خصم') || note.includes('خصم')) {
        const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        const dVal = m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
        discounts += dVal;
      }

      if (outVal <= 0) return;
      totalOutflow += outVal;

      if (action.includes('صرف') || note.includes('صرف للعميل') || note.includes('استرداد')) {
        refunds += outVal;
        refundCount++;
      } else if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
        handovers += outVal;
      } else {
        otherExp += outVal;
      }

      outflowsList.push({ voucher, branch, amount: outVal, action: action || 'صرف', client, user });
    });

    document.getElementById('exp-refunds-val').innerText = refunds.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('exp-refunds-count').innerText = `${refundCount} عمليات صرف`;

    document.getElementById('exp-discounts-val').innerText = discounts.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('exp-discounts-pct').innerText = 'سندات خصم موثقة';

    document.getElementById('exp-handovers-val').innerText = handovers.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';
    document.getElementById('exp-total-val').innerText = (totalOutflow + discounts).toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    // Chart: Expense Breakdown
    const ctx = document.getElementById('expenseBreakdownChart').getContext('2d');
    if (expenseBreakdownChartInstance) expenseBreakdownChartInstance.destroy();
    expenseBreakdownChartInstance = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: ['استردادات وصرف للعملاء', 'سندات الخصم والتخفيض', 'كاش مودع للمشرفين', 'مصروفات أخرى'],
        datasets: [{
          data: [refunds, discounts, handovers, otherExp],
          backgroundColor: ['#ef4444', '#f59e0b', '#8b5cf6', '#64748b'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo' } } } }
      }
    });

    // Table: Outflows
    outflowsList.sort((a, b) => b.amount - a.amount);
    const tbody = document.getElementById('outflows-table-tbody');
    tbody.innerHTML = '';
    outflowsList.slice(0, 10).forEach(item => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight:700; color:#0284c7;">#${item.voucher}</td>
        <td style="font-weight:700;">${item.branch}</td>
        <td style="font-weight:800; color:#ef4444;">${item.amount.toLocaleString('en-US')} ر.س</td>
        <td><span style="background:#fee2e2; color:#b91c1c; padding:2px 8px; border-radius:6px; font-weight:700;">${item.action}</span></td>
        <td>${item.client}</td>
        <td style="color:#64748b;">${item.user}</td>
      `;
      tbody.appendChild(tr);
    });
  }


  // ===================== DEBTS & LEGAL ENFORCEMENT ENGINE =====================
  function renderDebtsView(passedDataset) {
    const dataset = (passedDataset !== undefined && Array.isArray(passedDataset)) ? passedDataset : ((typeof getActiveDataset === 'function') ? getActiveDataset() : globalData);
    let recoveredTotal = 0;
    let transferredTotal = 0;
    let transferredCount = 0;
    let topRecoveredVal = 0;
    let topRecoveredClient = '-';

    const recoveredRows = [];
    const transferredRows = [];

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      const operation = String(r['نوع العملية'] || '');
      const client = String(r['اسم العميل'] || '-');
      const branch = String(r['اسم الفرع'] || r['الفرع'] || '-').trim();
      const user = String(r['أضيف بواسطة'] || '-').split('SysVR')[0].trim();
      const contract = String(r['رقم العقد'] || '-');
      const voucher = String(r['رقم السند'] || '-');
      const plate = String(r['رقم اللوحة'] || '-');

      const isLegal = action.includes('تنفيذ قضائي') || note.includes('تنفيذ قضائي') || operation.includes('تنفيذ قضائي') || action.includes('تسديد مديونية') || action.includes('تصفية عقد مديونية');
      const isTransfer = action.includes('تحويل عقد') || note.includes('تحويل عقد') || (action.includes('تصفية') && (note.includes('مديونية') || note.includes('تحويل')));

      if (isLegal && inVal > 0) {
        recoveredTotal += inVal;
        if (inVal > topRecoveredVal) {
          topRecoveredVal = inVal;
          topRecoveredClient = client;
        }
        recoveredRows.push({ voucher, client, inVal, branch, user });
      }

      if (isTransfer || (action.includes('تصفية عقد مديونية') && inVal === 0)) {
        const match = note.match(/بقيمة\s*\(?([\d,.]+)\)?/) || note.match(/مبلغ\s*\(?([\d,.]+)\)?/);
        const claimVal = match ? (parseFloat(match[1].replace(/,/g, '')) || 0) : (outVal > 0 ? outVal : inVal);
        transferredTotal += claimVal;
        transferredCount++;
        transferredRows.push({ contract, client, claimVal, branch, plate });
      }
    });

    const avgDebt = transferredCount > 0 ? (transferredTotal / transferredCount) : 0;

    const elRecVal = document.getElementById('debts-recovered-val');
    const elTransVal = document.getElementById('debts-transferred-val');
    const elTransCount = document.getElementById('debts-transferred-count');
    const elAvgVal = document.getElementById('debts-avg-val');
    const elTopVal = document.getElementById('debts-top-val');
    const elTopClient = document.getElementById('debts-top-client');

    if (elRecVal) elRecVal.innerText = recoveredTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elTransVal) elTransVal.innerText = transferredTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elTransCount) elTransCount.innerText = `${transferredCount} عقد محول`;
    if (elAvgVal) elAvgVal.innerText = avgDebt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elTopVal) elTopVal.innerText = topRecoveredVal > 0 ? topRecoveredVal.toLocaleString('en-US') + ' ر.س' : '-';
    if (elTopClient) elTopClient.innerText = 'العميل: ' + topRecoveredClient;

    const recTbody = document.getElementById('debts-recovered-tbody');
    if (recTbody) {
      recTbody.innerHTML = '';
      if (recoveredRows.length === 0) {
        recTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#94a3b8; padding:16px;">لا توجد سدادات تنفيذ قضائي مسجلة اليوم</td></tr>';
      } else {
        recoveredRows.forEach(row => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td style="font-weight:700; color:#0284c7;">#${row.voucher}</td>
            <td style="font-weight:600;">${row.client}</td>
            <td style="font-weight:800; color:#10b981;">${row.inVal.toLocaleString('en-US')} ر.س</td>
            <td>${row.branch}</td>
            <td style="color:#64748b;">${row.user}</td>
          `;
          recTbody.appendChild(tr);
        });
      }
    }

    const trTbody = document.getElementById('debts-transferred-tbody');
    if (trTbody) {
      trTbody.innerHTML = '';
      if (transferredRows.length === 0) {
        trTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#94a3b8; padding:16px;">لا توجد عقود محولة للمديونيات اليوم</td></tr>';
      } else {
        transferredRows.forEach(row => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td style="font-weight:700; color:#8b5cf6;">#${row.contract}</td>
            <td style="font-weight:600;">${row.client}</td>
            <td style="font-weight:800; color:#ef4444;">${row.claimVal.toLocaleString('en-US')} ر.س</td>
            <td>${row.branch}</td>
            <td style="font-weight:700;">${row.plate}</td>
          `;
          trTbody.appendChild(tr);
        });
      }
    }
  }

  // ===================== P&L FINANCIAL STATEMENT ENGINE =====================
  function renderPnlView(passedDataset) {
    const dataset = (passedDataset !== undefined && Array.isArray(passedDataset)) ? passedDataset : ((typeof getActiveDataset === 'function') ? getActiveDataset() : globalData);
    let rentals = 0;
    let advances = 0;
    let fines = 0;
    let debts = 0;
    let otherInflow = 0;

    let outflows = 0;
    let discounts = 0;
    let digitalInflow = 0;

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      outflows += outVal;

      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();

      if (payStr.includes('مدى') || payStr.includes('شبكة') || payStr.includes('بطاقة') || payStr.includes('تحويل') || payStr.includes('تابي')) {
        digitalInflow += inVal;
      }

      if (action.includes('تسديد مديونية') || action.includes('تصفية عقد مديونية') || note.includes('تنفيذ قضائي') || note.includes('مديونية')) {
        debts += inVal;
      } else if (action.includes('مقدم عقد') || note.includes('مقدم')) {
        advances += inVal;
      } else if (action.includes('غرامة') || action.includes('إصلاح') || action.includes('شحن') || note.includes('مخالفة') || note.includes('إصلاح')) {
        fines += inVal;
      } else if (action.includes('تمديد') || action.includes('تصفية') || action.includes('عقد')) {
        rentals += inVal;
      } else if (inVal > 0) {
        otherInflow += inVal;
      }

      if (action.includes('خصم') || note.includes('خصم')) {
        const match = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        if (match) {
          discounts += parseFloat(match[1].replace(/,/g, '')) || 0;
        } else if (outVal > 0) {
          discounts += outVal;
        }
      }
    });

    const grossRev = rentals + advances + fines + debts + otherInflow;
    const totalExp = outflows + discounts;
    const netOperatingIncome = grossRev - totalExp;
    const marginPct = grossRev > 0 ? (netOperatingIncome / grossRev * 100) : 0;
    const discPct = grossRev > 0 ? (discounts / grossRev * 100) : 0;
    const digitalPct = grossRev > 0 ? (digitalInflow / grossRev * 100) : 0;

    const elRentals = document.getElementById('pnl-rentals');
    const elAdvances = document.getElementById('pnl-advances');
    const elFines = document.getElementById('pnl-fines');
    const elDebts = document.getElementById('pnl-debts');
    const elGrossRev = document.getElementById('pnl-gross-rev');
    const elOutflow = document.getElementById('pnl-outflow');
    const elDiscounts = document.getElementById('pnl-discounts');
    const elTotalExp = document.getElementById('pnl-total-exp');
    const elNetIncome = document.getElementById('pnl-net-income');
    const elMarginPct = document.getElementById('pnl-margin-pct');
    const elDiscPct = document.getElementById('pnl-disc-pct');
    const elDigitalPct = document.getElementById('pnl-digital-pct');

    if (elRentals) elRentals.innerText = rentals.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elAdvances) elAdvances.innerText = advances.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elFines) elFines.innerText = fines.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elDebts) elDebts.innerText = debts.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elGrossRev) elGrossRev.innerText = grossRev.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';

    if (elOutflow) elOutflow.innerText = outflows.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elDiscounts) elDiscounts.innerText = discounts.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elTotalExp) elTotalExp.innerText = totalExp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';

    if (elNetIncome) elNetIncome.innerText = netOperatingIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elMarginPct) elMarginPct.innerText = marginPct.toFixed(1) + '%';
    if (elDiscPct) elDiscPct.innerText = discPct.toFixed(1) + '%';
    if (elDigitalPct) elDigitalPct.innerText = digitalPct.toFixed(1) + '%';
  }

  // ===================== CASH FLOW & CUSTODY AUDIT ENGINE =====================
  function renderCashflowView(passedDataset) {
    const dataset = (passedDataset !== undefined && Array.isArray(passedDataset)) ? passedDataset : ((typeof getActiveDataset === 'function') ? getActiveDataset() : globalData);
    let mada = 0;
    let bank = 0;
    let cashInflow = 0;
    let cashOutflow = 0;
    let supervisorHandovers = 0;
    const handoverList = [];

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const action = String(r['نوع الحركة'] || '');
      const note = String(r['البــيـان'] || '');
      const branch = String(r['اسم الفرع'] || r['الفرع'] || '-').trim();
      const voucher = String(r['رقم السند'] || '-');
      const date = String(r['التاريخ والوقت'] || '').replace('T', ' ').slice(0, 16);
      const user = String(r['أضيف بواسطة'] || '-').split('SysVR')[0].trim();

      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();

      if (payStr.includes('مدى') || payStr.includes('شبكة') || payStr.includes('بطاقة')) {
        mada += inVal;
      } else if (payStr.includes('تحويل') || payStr.includes('الراجحى') || payStr.includes('بنك')) {
        bank += inVal;
      } else if (payStr.includes('نقد') || payStr.includes('كاش')) {
        cashInflow += inVal;
      }

      if (action.includes('إيداع نقدي') || note.includes('تسليم نقدية') || note.includes('مشرف') || note.includes('تسليم')) {
        supervisorHandovers += outVal;
        
        let supervisor = 'المشرف المسؤول';
        if (note.includes('مازن')) supervisor = 'مازن';
        else if (note.includes('محمد عمر')) supervisor = 'محمد عمر';
        else if (note.includes('ابو العز') || note.includes('أبو العز')) supervisor = 'أحمد أبو العز';

        handoverList.push({ voucher, date, branch, supervisor, amount: outVal, user, note });
      } else {
        cashOutflow += outVal;
      }
    });

    const cashRemainingInBranches = Math.max(0, cashInflow - supervisorHandovers - cashOutflow);

    const elMada = document.getElementById('cf-mada-val');
    const elBank = document.getElementById('cf-bank-val');
    const elHandover = document.getElementById('cf-handover-val');
    const elRemain = document.getElementById('cf-remain-val');

    if (elMada) elMada.innerText = mada.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elBank) elBank.innerText = bank.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elHandover) elHandover.innerText = supervisorHandovers.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    if (elRemain) elRemain.innerText = cashRemainingInBranches.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';

    const tbody = document.getElementById('cf-handovers-tbody');
    if (tbody) {
      tbody.innerHTML = '';
      if (handoverList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#94a3b8; padding:16px;">لا توجد حركات إيداع نقدي للمشرفين اليوم</td></tr>';
      } else {
        handoverList.forEach(item => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td style="font-weight:700; color:#0284c7;">#${item.voucher}</td>
            <td style="color:#64748b;">${item.date}</td>
            <td style="font-weight:700;">${item.branch}</td>
            <td><span style="background:#e0f2fe; color:#0284c7; padding:2px 8px; border-radius:10px; font-weight:700;">${item.supervisor}</span></td>
            <td style="font-weight:800; color:#ef4444;">${item.amount.toLocaleString('en-US')} ر.س</td>
            <td style="color:#64748b;">${item.user}</td>
            <td style="font-size:0.8rem; color:#64748b; max-width:240px;">${item.note}</td>
          `;
          tbody.appendChild(tr);
        });
      }
    }
  }

  // Render Table Rows
  function renderTable(data) {
    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';
    document.getElementById('record-count-badge').innerText = `${data.length} حركة مسجلة`;

    data.slice(0, 100).forEach(row => {
      const tr = document.createElement('tr');
      const inVal = parseFloat(String(row['قبض'] || row['inflow'] || row['المبلغ'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(row['صرف'] || row['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;

      tr.innerHTML = `
        <td style="font-weight:700; color:#0284c7;">#${row['رقم السند'] || '-'}</td>
        <td style="color:#64748b;">${String(row['التاريخ والوقت'] || '').replace('T', ' ').slice(0, 16)}</td>
        <td style="font-weight:700;">${row['اسم الفرع'] || '-'}</td>
        <td><span style="background:#f1f5f9; padding:3px 8px; border-radius:6px; font-weight:700; font-size:0.8rem;">${row['نوع الحركة'] || '-'}</span></td>
        <td><span style="color:#0284c7; font-weight:700;">${row['طريقة الدفع'] || row['نوع العملية'] || '-'}</span></td>
        <td style="font-weight:800; color:#10b981;">${inVal > 0 ? inVal.toLocaleString('en-US') : '-'}</td>
        <td style="font-weight:800; color:#ef4444;">${outVal > 0 ? outVal.toLocaleString('en-US') : '-'}</td>
        <td style="font-weight:700; background:#f8fafc; border-radius:4px;">${row['رقم اللوحة'] || '-'}</td>
        <td>${row['اسم العميل'] || '-'}</td>
        <td style="color:#475569;">${String(row['أضيف بواسطة'] || '').split('SysVR')[0].trim()}</td>
        <td style="font-size:0.82rem; color:#64748b; max-width:260px;">${row['البــيـان'] || '-'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // Search in Table (Debounced 200ms)
  let _topSearchDebounce = null;
  function handleSearch(query) {
    if (_topSearchDebounce) clearTimeout(_topSearchDebounce);
    _topSearchDebounce = setTimeout(() => {
      const source = (typeof getActiveDataset === 'function') ? getActiveDataset() : (globalData || []);
      const q = (query || '').toLowerCase().trim();
      if (!q) {
        renderTable(source);
        return;
      }
      const filtered = source.filter(row => {
        for (const k in row) {
          if (k === '_parsedDate' || k === '_preParsed') continue;
          if (String(row[k] || '').toLowerCase().includes(q)) return true;
        }
        return false;
      });
      renderTable(filtered);
    }, 200);
  }

  // Export Table to Excel
  async function exportToExcel() {

    if (!window.XLSX) { try { await ensureXLSX(); } catch (_) { return; } }
    if (!globalData || globalData.length === 0) {
      showToast('لا توجد بيانات متاحة للتصدير','error');
      return;
    }
    const ws = XLSX.utils.json_to_sheet(globalData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "العمليات_المالية");
    XLSX.writeFile(wb, "تقرير_المنظومة_المالية.xlsx");
  }

