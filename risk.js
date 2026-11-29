/* risk.js — Financial Risk Intelligence */
(function () {
  const numberValue = value => {
    if (value === null || value === undefined) return 0;
    const normalized = String(value).replace(/[٬,\s]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    return parseFloat(normalized.replace(/[^\d.-]/g, '')) || 0;
  };
  const pct = value => `${Math.round(Math.max(0, Math.min(100, value)))}%`;
  const dataSet = () => {
    if (typeof getActiveDataset === 'function') return getActiveDataset() || [];
    return Array.isArray(window.currentFilteredData) ? window.currentFilteredData : [];
  };
  const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
  const level = score => score >= 65 ? { label: 'مرتفع', cls: 'high' } : score >= 35 ? { label: 'متوسط', cls: 'medium' } : { label: 'منخفض', cls: 'low' };

  function updateFinancialRiskAnalysis(passedData) {
    const data = Array.isArray(passedData) ? passedData : dataSet();
    const inflow = data.reduce((sum, row) => sum + numberValue(row['قبض'] || row['المقبوضات'] || row['الإيراد'] || row['inflow']), 0);
    const outflow = data.reduce((sum, row) => sum + numberValue(row['صرف'] || row['المصروفات'] || row['المدفوعات'] || row['outflow']), 0);
    const discounts = data.reduce((sum, row) => sum + numberValue(row['الخصم'] || row['الخصومات'] || row['discount']), 0);
    const net = inflow - outflow;
    const expenseRatio = inflow ? (outflow / inflow) * 100 : 0;
    const discountRatio = inflow ? (discounts / inflow) * 100 : 0;
    const branchTotals = {};
    let incomplete = 0;
    data.forEach(row => {
      const branch = String(row['اسم الفرع'] || row['الفرع'] || 'غير محدد').trim() || 'غير محدد';
      branchTotals[branch] = (branchTotals[branch] || 0) + numberValue(row['قبض'] || row['المقبوضات'] || row['الإيراد'] || row['inflow']);
      const hasDate = row['التاريخ'] || row['التاريخ والوقت'] || row['date'];
      const hasValue = row['قبض'] || row['صرف'] || row['المقبوضات'] || row['المصروفات'];
      if (!hasDate || !hasValue || branch === 'غير محدد') incomplete++;
    });
    const branchEntries = Object.entries(branchTotals).sort((a, b) => b[1] - a[1]);
    const concentration = inflow && branchEntries.length ? (branchEntries[0][1] / inflow) * 100 : 0;
    const quality = data.length ? ((data.length - incomplete) / data.length) * 100 : 0;
    const liquidityRisk = inflow ? (net < 0 ? 100 : Math.max(0, Math.min(100, expenseRatio * 1.15))) : 0;
    const concentrationRisk = Math.max(0, Math.min(100, concentration * 1.45));
    const expenseRisk = Math.max(0, Math.min(100, expenseRatio * 1.25));
    const qualityRisk = Math.max(0, 100 - quality);
    const score = Math.round((liquidityRisk * .38) + (concentrationRisk * .24) + (expenseRisk * .23) + (qualityRisk * .15));
    const band = level(score);

    setText('risk-score-value', data.length ? score : '—');
    setText('risk-liquidity-value', data.length ? (net < 0 ? 'ضغط مرتفع' : pct(liquidityRisk)) : '—');
    setText('risk-liquidity-note', data.length ? `${Math.round(expenseRatio)}% نسبة الصرف` : 'بانتظار البيانات');
    setText('risk-concentration-value', data.length ? pct(concentration) : '—');
    setText('risk-concentration-note', data.length && branchEntries[0] ? branchEntries[0][0] : 'أكبر مساهمة فرع');
    setText('risk-expense-value', data.length ? pct(expenseRatio) : '—');
    setText('risk-expense-note', data.length ? `${Math.round(outflow).toLocaleString('en-US')} ر.س مصروفات` : 'المصروفات / المقبوضات');
    setText('risk-quality-value', data.length ? pct(quality) : '—');
    setText('risk-quality-note', data.length ? `${incomplete.toLocaleString('en-US')} سجلات تحتاج مراجعة` : 'اكتمال السجلات');
    setText('risk-data-scope', data.length ? `${data.length.toLocaleString('en-US')} حركة نشطة` : 'لا توجد بيانات نشطة');

    const orb = document.getElementById('risk-score-orb');
    if (orb) orb.className = `risk-score-orb ${band.cls}`;
    const drivers = [
      { name: 'السيولة والتدفق النقدي', score: liquidityRisk, icon: 'fa-water', note: net < 0 ? 'صافي التدفق سلبي ويحتاج تدخلًا سريعًا' : 'صافي التدفق موجب مع مراقبة ضغط الصرف' },
      { name: 'تركيز الإيرادات', score: concentrationRisk, icon: 'fa-building-columns', note: branchEntries[0] ? `الفرع الأعلى: ${branchEntries[0][0]}` : 'لا توجد فروع محددة' },
      { name: 'ضغط المصروفات', score: expenseRisk, icon: 'fa-arrow-trend-down', note: `المصروفات تمثل ${Math.round(expenseRatio)}% من المقبوضات` },
      { name: 'جودة البيانات', score: qualityRisk, icon: 'fa-database', note: incomplete ? `${incomplete} سجل يحتاج استكمالًا` : 'اكتمال ممتاز للحقول الأساسية' }
    ];
    const list = document.getElementById('risk-driver-list');
    if (list) {
      list.innerHTML = data.length ? drivers.map(driver => {
        const item = level(driver.score);
        return `<div class="risk-driver-row"><div class="risk-driver-title"><span class="risk-driver-icon ${item.cls}"><i class="fa-solid ${driver.icon}"></i></span><div><strong>${driver.name}</strong><small>${driver.note}</small></div><b class="risk-level ${item.cls}">${item.label}</b></div><div class="risk-meter"><span class="${item.cls}" style="width:${Math.max(6, Math.round(driver.score))}%"></span></div></div>`;
      }).join('') : '<div class="risk-empty-state"><i class="fa-solid fa-chart-simple"></i><strong>ارفع بيانات العمليات لبدء التحليل</strong><span>سيتم تحديث درجة المخاطر تلقائيًا مع كل ملف أو فلتر.</span></div>';
    }
    const recommendations = [];
    if (!data.length) recommendations.push(['fa-cloud-arrow-up', 'ابدأ برفع شيت العمليات', 'بدون بيانات نشطة لا يمكن احتساب مؤشرات المخاطر.']);
    else {
      if (net < 0 || expenseRatio > 75) recommendations.push(['fa-water', 'حماية السيولة أولًا', 'راجع المصروفات ذات الأولوية وراقب صافي التدفق يوميًا.']);
      if (concentration > 45) recommendations.push(['fa-code-branch', 'تنويع مصادر الإيراد', `الفرع الأعلى يساهم بنحو ${Math.round(concentration)}% من المقبوضات؛ راقب الاعتماد الزائد.`]);
      if (discountRatio > 8) recommendations.push(['fa-tags', 'ضبط الخصومات', `الخصومات تمثل ${Math.round(discountRatio)}% من المقبوضات؛ فعّل حدود اعتماد واضحة.`]);
      if (incomplete > 0) recommendations.push(['fa-list-check', 'إغلاق فجوات البيانات', `راجع ${incomplete} سجلًا ناقصًا قبل اعتماد التقرير التنفيذي.`]);
      if (!recommendations.length) recommendations.push(['fa-circle-check', 'الوضع تحت السيطرة', 'المؤشرات الحالية مستقرة. استمر في المراقبة الأسبوعية ومراجعة الفروع.']);
    }
    const recList = document.getElementById('risk-recommendation-list');
    if (recList) recList.innerHTML = recommendations.map(([icon, title, note]) => `<div class="risk-recommendation-item"><span><i class="fa-solid ${icon}"></i></span><div><strong>${title}</strong><p>${note}</p></div></div>`).join('');
  }

  window.updateFinancialRiskAnalysis = updateFinancialRiskAnalysis;
  window.addEventListener('DOMContentLoaded', () => setTimeout(() => updateFinancialRiskAnalysis(), 0));
})();
