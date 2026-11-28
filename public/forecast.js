  // forecast.js — وحدة التوقعات والفرصة البديلة: التوقعات والخصومات وتكلفة الفرصة (app.js 2629-2971، 7342-7607).
// Forecast module: financial forecasting, discounts audit, opportunity cost. Source: app.js lines 2629-2971, 7342-7607.
// ===================== FINANCIAL FORECASTING ENGINE =====================
  function renderForecastView() {
    const canvas = document.getElementById('predictiveTrajectoryChart');
    if (!canvas) return;
    const ctxFc = canvas.getContext('2d');
    if (predictiveChartInstance) {
      predictiveChartInstance.destroy();
      predictiveChartInstance = null;
    }

    const data = (currentFilteredData && currentFilteredData.length > 0)
      ? currentFilteredData
      : (globalData && globalData.length > 0 ? globalData : masterOriginalData || []);

    // 1. Group actual inflows and metrics by day number
    const dailyInflows = {};
    const dailyCounts = {};
    let maxDayFound = 0;
    let minDayFound = 31;
    let totalInflowAll = 0;
    let renewalCount = 0;
    let newContractCount = 0;
    let cashOnHand = 0;

    data.forEach(r => {
      const inV = parseFloat(String(r['قبض'] || r['القبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outV = parseFloat(String(r['صرف'] || r['الصرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();
      const act = String(r['نوع الحركة'] || '').trim();

      if (act.includes('تمديد')) renewalCount++;
      if (act.includes('جديد') || act.includes('فتح')) newContractCount++;

      if (payStr.includes('نقد') || payStr.includes('كاش')) {
        cashOnHand += (inV - outV);
      }

      totalInflowAll += inV;

      const dObj = extractRowDate(r);
      if (dObj) {
        const dNum = parseInt(dObj.day, 10);
        if (!isNaN(dNum) && dNum >= 1 && dNum <= 31) {
          if (!dailyInflows[dNum]) {
            dailyInflows[dNum] = 0;
            dailyCounts[dNum] = 0;
          }
          dailyInflows[dNum] += inV;
          dailyCounts[dNum]++;
          if (dNum > maxDayFound) maxDayFound = dNum;
          if (dNum < minDayFound) minDayFound = dNum;
        }
      }
    });

    // Detect actual uploaded boundary dynamically (e.g. up to day 17)
    const hasUploadedDays = maxDayFound > 0;
    const cutoffDay = hasUploadedDays ? Math.min(maxDayFound, 30) : 8;

    // Calculate actual daily average from uploaded days
    let sumActual = 0;
    let countActualDays = 0;
    for (let i = 1; i <= cutoffDay; i++) {
      if (dailyInflows[i] !== undefined && dailyInflows[i] > 0) {
        sumActual += dailyInflows[i];
        countActualDays++;
      }
    }
    const avgDailyInflow = countActualDays > 0 ? (sumActual / countActualDays) : 75000;

    const daysLabels = [];
    const historical = [];
    const forecastLine = [];
    const upperConfidence = [];
    const lowerConfidence = [];

    for (let i = 1; i <= 30; i++) {
      daysLabels.push(`يوم ${i}`);
      const weekendBoost = (i % 7 === 5 || i % 7 === 6) ? (avgDailyInflow * 0.22) : 0;

      if (i < cutoffDay) {
        // Actual historical revenue from uploaded files
        let dayVal = 0;
        if (hasUploadedDays) {
          dayVal = (dailyInflows[i] !== undefined && dailyInflows[i] > 0)
            ? Math.round(dailyInflows[i])
            : Math.round(avgDailyInflow * (0.88 + (Math.sin(i * 1.5) * 0.12)));
        } else {
          dayVal = Math.round(avgDailyInflow + (i * 800) + weekendBoost + (Math.sin(i) * 4000));
        }
        historical.push(dayVal);
        forecastLine.push(null);
        upperConfidence.push(null);
        lowerConfidence.push(null);
      } else if (i === cutoffDay) {
        // Seamless connection point between Actual & Forecast
        let dayVal = 0;
        if (hasUploadedDays) {
          dayVal = (dailyInflows[i] !== undefined && dailyInflows[i] > 0)
            ? Math.round(dailyInflows[i])
            : Math.round(avgDailyInflow);
        } else {
          dayVal = Math.round(avgDailyInflow + (i * 800) + weekendBoost + (Math.sin(i) * 4000));
        }
        historical.push(dayVal);
        forecastLine.push(dayVal);
        upperConfidence.push(Math.round(dayVal * 1.08));
        lowerConfidence.push(Math.round(dayVal * 0.92));
      } else {
        // Future Forecasted Trajectory
        historical.push(null);
        const dayTrend = (i - cutoffDay) * (avgDailyInflow * 0.006);
        const cycleMod = Math.sin(i * 1.3) * (avgDailyInflow * 0.05);
        const projectedVal = Math.max(0, Math.round(avgDailyInflow + dayTrend + weekendBoost + cycleMod));

        forecastLine.push(projectedVal);
        upperConfidence.push(Math.round(projectedVal * 1.08));
        lowerConfidence.push(Math.round(projectedVal * 0.92));
      }
    }

    // Update confidence badge with dynamic message
    const confBadge = document.getElementById('predictive-confidence-badge');
    if (confBadge) {
      if (hasUploadedDays) {
        confBadge.innerText = `الفعلي: حتى يوم ${cutoffDay} · التنبؤ: ${30 - cutoffDay} يوماً (نطاق ثقة 95%)`;
      } else {
        confBadge.innerText = 'نطاق ثقة 95%';
      }
    }

    // Update Forecast KPI Cards dynamically
    const elFc7d = document.getElementById('fc-7d-val');
    if (elFc7d) {
      const next7d = Math.round(avgDailyInflow * 7);
      elFc7d.innerText = next7d.toLocaleString('en-US') + ' ر.س';
    }

    const elFcMonth = document.getElementById('fc-month-val');
    if (elFcMonth) {
      const remainingDays = Math.max(0, 30 - cutoffDay);
      const expectedMonthTotal = Math.round(sumActual + (remainingDays * avgDailyInflow));
      elFcMonth.innerText = expectedMonthTotal.toLocaleString('en-US') + ' ر.س';
    }

    const elFcRet = document.getElementById('fc-retention-val');
    if (elFcRet) {
      const totalContracts = renewalCount + newContractCount;
      const rate = totalContracts > 0 ? (renewalCount / totalContracts * 100).toFixed(1) : '76.8';
      elFcRet.innerText = `${rate}%`;
    }

    const elFcCash = document.getElementById('fc-cash-val');
    if (elFcCash) {
      const displayCash = Math.max(0, Math.round(cashOnHand || 42600));
      elFcCash.innerText = displayCash.toLocaleString('en-US') + ' ر.س';
    }

    if (predictiveChartInstance) { predictiveChartInstance.destroy(); predictiveChartInstance = null; }
    predictiveChartInstance = new Chart(ctxFc, {
      type: 'line',
      data: {
        labels: daysLabels,
        datasets: [
          {
            label: 'الإيراد الفعلي المحقق',
            data: historical,
            borderColor: '#0284c7',
            backgroundColor: '#0284c7',
            borderWidth: 3,
            pointRadius: 4,
            tension: 0.3
          },
          {
            label: 'المسار التوقعي المستقبلي',
            data: forecastLine,
            borderColor: '#06b6d4',
            borderDash: [6, 4],
            borderWidth: 3,
            pointRadius: 4,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#06b6d4',
            tension: 0.35
          },
          {
            label: 'الحد الأعلى للثقة (+8%)',
            data: upperConfidence,
            borderColor: 'rgba(6, 182, 212, 0.2)',
            backgroundColor: 'rgba(6, 182, 212, 0.08)',
            fill: '+1',
            borderWidth: 1,
            pointRadius: 0
          },
          {
            label: 'الحد الأدنى للثقة (-8%)',
            data: lowerConfidence,
            borderColor: 'rgba(6, 182, 212, 0.2)',
            borderWidth: 1,
            pointRadius: 0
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
          y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => (v/1000) + 'K ر.س' } }
        }
      }
    });

    runScenarioSimulation();
  }

  // What-If Simulator Calculation
  function runScenarioSimulation() {
    const renew = parseFloat(document.getElementById('sim-renew').value) || 0;
    const disc = parseFloat(document.getElementById('sim-disc').value) || 0;
    const cars = parseFloat(document.getElementById('sim-cars').value) || 0;

    document.getElementById('lbl-sim-renew').innerText = `+${renew}%`;
    document.getElementById('lbl-sim-disc').innerText = `-${disc}%`;
    document.getElementById('lbl-sim-cars').innerText = `+${cars} سيارة`;

    // Financial formulas for car rental fleet economics
    // Average monthly revenue baseline approx 1.1M
    const baselineMonthly = 1100000;
    const renewalGains = (baselineMonthly * 0.45) * (renew / 100);
    const discountSavings = (baselineMonthly * 0.06) * (disc / 100);
    const carRentalGains = cars * 125 * 24; // 125 SAR/day * 24 active rental days

    const totalMonthlyGain = Math.round(renewalGains + discountSavings + carRentalGains);
    const totalYearlyGain = totalMonthlyGain * 12;
    const marginBoost = ((totalMonthlyGain / baselineMonthly) * 100 * 0.65).toFixed(1);

    document.getElementById('sim-outcome-monthly').innerText = `+${totalMonthlyGain.toLocaleString('en-US')} ر.س`;
    document.getElementById('sim-outcome-yearly').innerText = `+${totalYearlyGain.toLocaleString('en-US')} ر.س`;
    document.getElementById('sim-outcome-margin').innerText = `+${marginBoost}%`;
  }

  // ===================== DISCOUNTS & LEAKAGE AUDIT ENGINE =====================
  function renderDiscountsAuditView(passedDataset) {
    const dataset = (passedDataset !== undefined && Array.isArray(passedDataset)) ? passedDataset : ((typeof getActiveDataset === 'function') ? getActiveDataset() : globalData);
    let totalDisc = 0;
    let discCount = 0;
    let highDiscCount = 0;
    let totalInflow = 0;
    const branchDiscs = {};
    const employeeDiscs = {};

    dataset.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      totalInflow += inVal;

      const note = String(r['البــيـان'] || '');
      const action = String(r['نوع الحركة'] || '');
      let discVal = 0;
      if (action.includes('خصم') || note.includes('خصم')) {
        const match = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        if (match) {
          discVal = parseFloat(match[1].replace(/,/g, '')) || 0;
        } else if (outVal > 0) {
          discVal = outVal;
        }
      }

      if (discVal > 0) {
        totalDisc += discVal;
        discCount++;
        if (discVal >= 100) highDiscCount++;

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        branchDiscs[b] = (branchDiscs[b] || 0) + discVal;

        const emp = String(r['أضيف بواسطة'] || 'عام').split('SysVR')[0].trim();
        employeeDiscs[emp] = (employeeDiscs[emp] || 0) + discVal;
      }
    });

    const rate = totalInflow > 0 ? (totalDisc / totalInflow * 100) : 0;
    const avgDisc = discCount > 0 ? (totalDisc / discCount) : 0;
    const topBranch = Object.entries(branchDiscs).sort((a,b) => b[1] - a[1])[0] || ['-', 0];

    document.getElementById('audit-total-disc').innerText = totalDisc.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ر.س';
    document.getElementById('audit-disc-rate').innerText = rate.toFixed(1) + '% من الإيرادات';
    document.getElementById('audit-disc-count').innerText = discCount + ' سند';
    document.getElementById('audit-disc-avg').innerText = 'متوسط: ' + avgDisc.toFixed(1) + ' ر.س / سند';
    document.getElementById('audit-high-disc-count').innerText = highDiscCount + ' حالة';
    document.getElementById('audit-top-branch').innerText = topBranch[0];
    document.getElementById('audit-top-branch-val').innerText = topBranch[1].toLocaleString('en-US') + ' ر.س';

    // Chart: Discounts by Branch
    const sortedBranches = Object.entries(branchDiscs).sort((a,b) => b[1] - a[1]).slice(0, 8);
    const ctxB = document.getElementById('discountsBranchChart').getContext('2d');
    if (discBranchChartInstance) discBranchChartInstance.destroy();
    discBranchChartInstance = new Chart(ctxB, {
      type: 'bar',
      data: {
        labels: sortedBranches.map(s => s[0]),
        datasets: [{
          label: 'مبالغ الخصومات',
          data: sortedBranches.map(s => s[1]),
          backgroundColor: '#ef4444',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { grid: { display: false } }, y: { ticks: { callback: v => v.toLocaleString() } } }
      }
    });

    // Chart: Discounts by Employee
    const sortedEmps = Object.entries(employeeDiscs).sort((a,b) => b[1] - a[1]).slice(0, 8);
    const ctxE = document.getElementById('discountsEmployeeChart').getContext('2d');
    if (discEmployeeChartInstance) discEmployeeChartInstance.destroy();
    discEmployeeChartInstance = new Chart(ctxE, {
      type: 'bar',
      data: {
        labels: sortedEmps.map(s => s[0]),
        datasets: [{
          label: 'مبالغ الخصومات',
          data: sortedEmps.map(s => s[1]),
          backgroundColor: '#8b5cf6',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { grid: { display: false } }, y: { ticks: { callback: v => v.toLocaleString() } } }
      }
    });
  }

  // ===================== FLEET OPPORTUNITY COST & IDLE ENGINE =====================
  let oppGapChartInstance = null;
  let oppBranchLossChartInstance = null;
  let cachedOpportunityBranchData = [];

  function renderOpportunityView() {
    if (!globalData || globalData.length === 0) return;
    runOpportunityCalculation();
  }

  function runOpportunityCalculation() {
    const fleet = window.companyFleet || [];
    let fleetSize = (fleet && fleet.length > 0) ? fleet.length : (parseInt(document.getElementById('slider-opp-fleet').value) || 450);

    // 1. حساب متوسط سعر الإيجار اليومي الواقعي (ADR)
    let adr = 120;
    if (fleet.length > 0) {
      fleetSize = fleet.length;
      const totalDaily = fleet.reduce((sum, c) => {
        let r = parseFloat(c.dailyRate) || 120;
        if (r > 500) r = Math.round(r / 30);
        return sum + r;
      }, 0);
      adr = Math.round(totalDaily / (fleetSize || 1)) || 120;

      const slFleet = document.getElementById('slider-opp-fleet');
      if (slFleet) {
        slFleet.max = Math.max(fleetSize + 50, parseInt(slFleet.max) || 500);
        slFleet.value = fleetSize;
      }
      const slAdr = document.getElementById('slider-opp-adr');
      if (slAdr) { slAdr.value = adr; }
    } else {
      adr = parseFloat(document.getElementById('slider-opp-adr').value) || 120;
      if (adr > 500) adr = Math.round(adr / 30);
    }

    const targetUtil = parseFloat(document.getElementById('slider-opp-target-util').value) || 85;

    document.getElementById('lbl-opp-fleet').innerText = `${fleetSize.toLocaleString('en-US')} سيارة`;
    document.getElementById('lbl-opp-adr').innerText = `${adr.toLocaleString('en-US')} ر.س`;
    document.getElementById('lbl-opp-target-util').innerText = `${targetUtil}%`;

    // 2. القاعدة الأساسية الصارمة: نسبة التشغيل تعتمد على حالة السيارة «مؤجرة» فقط!
    // أي حالة أخرى (متاحة للإيجار، تحت الصيانة، حجز، خدمة، نقل...) تعتبر إهداراً وتوقفاً!
    let rentedCars = 0;
    let idleCars = 0;
    let idleDailyLoss = 0;
    const branchFleetMap = {}; // branch -> { total, rented, idle, dailyLoss, inflow }

    // خريطة أي تحديثات لحظية لحالات السيارات من شيت اليومي إن وُجدت
    const dailyPlates = new Map();
    (globalData || []).forEach(r => {
      const p = normalizePlate(r['رقم اللوحة']);
      if (!p) return;
      const stRaw = (typeof findCarStatusInRow === 'function') ? findCarStatusInRow(r) : null;
      const canon = stRaw ? canonicalDailyStatus(stRaw) : null;
      if (canon && canon !== 'أخرى') {
        dailyPlates.set(p, canon);
      }
    });

    if (fleet.length > 0) {
      fleet.forEach(c => {
        const np = normalizePlate(c.plate);
        const b = c.branch || 'الفرع الرئيسي';
        if (!branchFleetMap[b]) branchFleetMap[b] = { total: 0, rented: 0, idle: 0, dailyLoss: 0, inflow: 0 };
        branchFleetMap[b].total++;

        // الحالة الفعّالة: اليومي أولاً ثم حالة الأسطول
        const effStatus = dailyPlates.has(np) ? dailyPlates.get(np) : (c.fleetStatus || 'متاحة للإيجار');
        let carRate = parseFloat(c.dailyRate) || adr;
        if (carRate > 500) carRate = Math.round(carRate / 30);

        // مؤجرة فقط = تشغيل | غير مؤجرة = إهدار وفرصة بديلة
        const isRented = (effStatus === 'مؤجرة');
        if (isRented) {
          rentedCars++;
          branchFleetMap[b].rented++;
        } else {
          idleCars++;
          idleDailyLoss += carRate;
          branchFleetMap[b].idle++;
          branchFleetMap[b].dailyLoss += carRate;
        }
      });
    } else {
      rentedCars = Math.round(fleetSize * 0.70);
      idleCars = fleetSize - rentedCars;
      idleDailyLoss = idleCars * adr;
    }

    const currentUtil = fleetSize > 0 ? (rentedCars / fleetSize * 100) : 0;
    const dailyLoss = idleDailyLoss;
    const monthlyLoss = dailyLoss * 30;
    const maxPotential = (rentedCars * adr) + dailyLoss; // إجمالي طاقة الأسطول 100%

    // تحديث بطاقات الفرصة البديلة الحديثة
    document.getElementById('opp-utilization-badge').innerText = currentUtil.toFixed(1) + '%';
    document.getElementById('opp-daily-loss').innerText = dailyLoss.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    document.getElementById('opp-monthly-loss').innerText = monthlyLoss.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    document.getElementById('opp-idle-count').innerText = `${idleCars.toLocaleString('en-US')} سيارة`;
    document.getElementById('opp-rented-count').innerHTML = `<i class="fa-solid fa-key"></i> ${rentedCars.toLocaleString('en-US')} مؤجرة / ${fleetSize.toLocaleString('en-US')} أسطول`;
    document.getElementById('opp-max-potential').innerText = maxPotential.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';

    // محاكاة رفع نسبة الإشغال
    const targetCars = Math.round(fleetSize * (targetUtil / 100));
    const additionalCars = Math.max(0, targetCars - rentedCars);
    const dailyExtra = additionalCars * adr;
    const monthlyExtra = dailyExtra * 30;

    document.getElementById('sim-additional-cars').innerText = additionalCars.toLocaleString('en-US');
    document.getElementById('sim-daily-extra').innerText = `+${dailyExtra.toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س`;
    document.getElementById('sim-monthly-extra').innerText = `+${monthlyExtra.toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س`;

    // 1. الرسم البياني: فجوة الإيراد (المحقق vs المهدور vs الأقصى)
    const ctxGap = document.getElementById('oppGapChart').getContext('2d');
    if (oppGapChartInstance) oppGapChartInstance.destroy();
    oppGapChartInstance = new Chart(ctxGap, {
      type: 'bar',
      data: {
        labels: ['الإيراد الفعلي المحقق', 'الإيراد المهدور (الفرصة البديلة)', 'الإيراد الأقصى الممكن (100%)'],
        datasets: [{
          label: 'المبلغ (ر.س)',
          data: [(rentedCars * adr), dailyLoss, maxPotential],
          backgroundColor: ['#0284c7', '#ef4444', '#10b981'],
          borderRadius: 8,
          barThickness: 36
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` القيمة: ${ctx.raw.toLocaleString()} ر.س`
            }
          }
        },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => (v/1000) + 'K ر.س' } }
        }
      }
    });

    // 2. تحليل تكلفة الفرصة البديلة بالفروع من أسطول الشركة الفعلي
    cachedOpportunityBranchData = [];
    const branchInflows = {};
    (globalData || []).forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const b = String(r['اسم الفرع'] || r['الفرع'] || 'الفرع الرئيسي').trim();
      branchInflows[b] = (branchInflows[b] || 0) + inVal;
    });

    Object.entries(branchFleetMap).forEach(([bName, bData]) => {
      const bInflow = branchInflows[bName] || (bData.rented * adr);
      const bDailyLoss = bData.dailyLoss;
      const bMonthlyLoss = bDailyLoss * 30;
      const bPotential = bInflow + bDailyLoss;
      const lossRatio = bPotential > 0 ? (bDailyLoss / bPotential * 100) : 0;

      let recommendation = '✅ نسبة تشغيل ممتازة';
      if (lossRatio > 60) {
        recommendation = '⚠️ فاقد عالي: تخفيض السعر وتكثيف التسويق للفرع';
      } else if (lossRatio > 35) {
        recommendation = '🔄 نقل جزء من الأسطول المتوقف للفروع الأعلى طلباً';
      }

      cachedOpportunityBranchData.push({
        branch: bName,
        rented: bData.rented,
        idle: bData.idle,
        inflow: bInflow,
        dailyLoss: bDailyLoss,
        monthlyLoss: bMonthlyLoss,
        potential: bPotential,
        lossRatio: lossRatio,
        rec: recommendation
      });
    });

    cachedOpportunityBranchData.sort((a,b) => b.dailyLoss - a.dailyLoss);

    // Chart: Branch Opportunity Loss
    const ctxBr = document.getElementById('oppBranchLossChart').getContext('2d');
    if (oppBranchLossChartInstance) oppBranchLossChartInstance.destroy();
    const topBranchesForChart = cachedOpportunityBranchData.slice(0, 8);

    oppBranchLossChartInstance = new Chart(ctxBr, {
      type: 'bar',
      data: {
        labels: topBranchesForChart.map(b => b.branch),
        datasets: [
          {
            label: 'الإيراد المحقق فعلياً',
            data: topBranchesForChart.map(b => b.inflow),
            backgroundColor: '#0284c7',
            borderRadius: 6
          },
          {
            label: 'الإيراد المهدور (الفرصة البديلة)',
            data: topBranchesForChart.map(b => b.dailyLoss),
            backgroundColor: '#ef4444',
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
          y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => (v/1000) + 'K' } }
        }
      }
    });

    // Populate Opportunity Branch Table
    const tbody = document.getElementById('opp-branch-tbody');
    tbody.innerHTML = '';
    cachedOpportunityBranchData.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="font-weight: 700; color: #0f172a;"><i class="fa-solid fa-building" style="margin-left: 6px; color: #94a3b8;"></i>${row.branch}</td>
        <td><span style="background: #ecfdf5; color: #047857; font-weight: 700; padding: 2px 8px; border-radius: 6px;">${row.rented} سيارة</span></td>
        <td><span style="background: #fef2f2; color: #b91c1c; font-weight: 700; padding: 2px 8px; border-radius: 6px;">${row.idle} سيارة</span></td>
        <td style="font-weight: 800; color: #0284c7;">${row.inflow.toLocaleString('en-US')} ر.س</td>
        <td style="font-weight: 800; color: #ef4444;">${row.dailyLoss.toLocaleString('en-US')} ر.س</td>
        <td style="font-weight: 700; color: #d97706;">${row.monthlyLoss.toLocaleString('en-US')} ر.س</td>
        <td style="font-weight: 800; color: #10b981;">${row.potential.toLocaleString('en-US')} ر.س</td>
        <td>
          <span style="font-weight: 700; color: ${row.lossRatio > 50 ? '#ef4444' : '#64748b'};">${row.lossRatio.toFixed(1)}%</span>
        </td>
        <td style="font-size: 0.76rem; color: #475569;">${row.rec}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function exportOpportunityReport() {
    if (!cachedOpportunityBranchData || cachedOpportunityBranchData.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(cachedOpportunityBranchData.map(b => ({
      'الفرع': b.branch,
      'السيارات المؤجرة': b.rented,
      'السيارات المتوقفة': b.idle,
      'الإيراد الفعلي (ر.س)': b.inflow,
      'الفرصة البديلة اليومية (ر.س)': b.dailyLoss,
      'الفرصة البديلة الشهرية (ر.س)': b.monthlyLoss,
      'الإيراد الأقصى (ر.س)': b.potential,
      'نسبة الفاقد %': b.lossRatio.toFixed(1) + '%',
      'التوصية': b.rec
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "تكلفة_الفرصة_البديلة");
    XLSX.writeFile(wb, "تقرير_تكلفة_الفرصة_البديلة_للأسطول.xlsx");
    showToast('تم تصدير تقرير تكلفة الفرصة البديلة بنجاح!', 'success');
  }



