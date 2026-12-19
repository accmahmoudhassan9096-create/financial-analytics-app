# خريطة app.js — App.js Region Map

خريطة مناطق السكربت الرئيسي app.js (13,225 سطراً) كما رُسمت في 2026-11-28 قبل أي تقسيم لوحدات. الأرقام تقريبية عند علامة ~ لأن حدود المناطق مستنتجة من ترتيب الإعلانات.

## منهجية الرسم

- رُسمت الخريطة من قائمة إعلانات مرتبة حسب السطر، مع قفزات مباشرة إلى الأسطر وعرض مطوي للتحقق.
- فهرس بحث GitHub في vscode.dev غير مكتمل/قديم: فاته كل الإعلانات بعد السطر ~10934 (نحو 35+ دالة في الذيل) وبعض رايات الأقسام؛ لذلك تحقق من الذيل (10935–13225) مباشرة في المحرر.
- عدّادات فهرس البحث (حدود دنيا): `function` بمسافتين 213، و`async function` 21، و`const` 16، و`let` 81 — مجموعها 331 إعلانًا لكل نسخة، زائد إعلانات الذيل (~35+ دالة) التي فاتها الفهرس؛ إجمالي إعلانات الدوال في المستوى الأعلى نحو 250.
- معظم الإعلانات مزاحة بمسافتين (بقايا مسافة بادئة من السكربت المضمّن الأصلي)؛ وبعضها في العمود 0 (`APP_VERSION` السطر 3، و`processFile` 6909، و`handleFleetFileSelect` 10825).
- الملف مكرر بنسختين متطابقتين في الجذر و`public/`، وتسري عليهما القاعدة الذهبية للمزامنة.
- المدى ~9500–9661 للأرشيف التراكمي ومزامنة Supabase يجمع منطقتين متجاورتين؛ الحد الداخلي بينهما تقريبي.

## المناطق بالترتيب

### 1–2 — ترويسة الملف

سطران: تعليق عربي وتعليق إنجليزي يشرحان أن هذا السكربت الرئيسي المستخرج من `index.html` (Split step 2a — نقل حرفي دون أي تعديل منطقي) ويُحمَّل قبل `executive-report.js`.

### 3–45 — الحالة العامة ومداخل البيانات

- **3:** `const APP_VERSION = 'v5.0.2';`
- **4:** `// State`
- **5–7:** `globalData` و`currentFilteredData` و`masterOriginalData`.
- **9:** `getActiveMasterData()`.
- **24:** `getActiveDataset()`.
- **~28–45:** متغيرات نسخ الرسوم البيانية (`perfChartInstance` و`donutChartInstance` و`trendChartInstance` و`branchCompareChartInstance` و`predictiveChartInstance` و`discBranchChartInstance` و`discEmployeeChartInstance`) و`currentCompareMode` و`_lastAutoDailyKey` و`_isAutoSavingDaily`.

### 46–83 — تهيئة #1

`// Initialize` ثم `window.addEventListener('DOMContentLoaded', …)` يستدعي `initDefaultCharts()` و`loadDefaultData()` و`initCompanyFleet()` و`restoreDailyUploadIndicator()` ويفحص بوابة الدخول.

### 85–106 — التوجيه حسب الهاش

مستمع `window.addEventListener('hashchange', …)` يوجّه حسب الهاش مع احتياط RBAC.

### 108–~1185 — واجهة ودخول وصلاحيات ومستخدمون

- `toggleSidebar` (108) و`currentActiveTab` (113).
- راية RBAC (116) و`ROLES_CONFIG` (119) و`currentUser` و`verifiedAppProfile` (المستخدمون بقوا في Supabase بدل localStorage).
- دوال بوابة الدخول: `showLoginGate` و`hideLoginGate` و`handleGateLogin` و`loginSuccess` و`handleLogout`.
- الصلاحيات: `applyUserPermissions` و`canUserAccessSection`.
- إدارة المستخدمين: `renderUsersManagement` و`updateManagedUser` (تعديل الدور/الفرع/التفعيل من المنصة) — إنشاء الحسابات من لوحة Supabase.
- نوافذ المصادقة: `openAuthModal` و`closeAuthModal` و`switchAuthTab` و`updateAuthFormVisibility` و`handleAuthLogin` و`handleAuthRegister`.
- `switchSection` — آلية تبديل التبويبات الرئيسية (يستدعيها الشريط الجانبي).

### 1186–1474 — رسوم الأداء (المقطع الأول من لوحة المعلومات)

راية PERFORMANCE CHART COMBO SUITE (1186) وحالة ودوال رسوم الأداء: `perfChartMode` و`perfChartSelectedItems` و`cachedPerfOptions` و`setPerfChartMode` و`renderPerformanceChart` و`updateDashboardPerformanceChart` و`renderPerfChartFromCache`.

### 1475–~1600 — مكوّن الترقيم العام

راية UNIVERSAL PAGINATION COMPONENT (1475) و`renderPaginationControls`.

### ~1600–~2000 — جدول العقود (المقطع الأول)

`contractsCurrentPage` و`CONTRACTS_PAGE_SIZE` و`setContractTableTab` و`operationsCurrentPage` و`OPERATIONS_PAGE_SIZE` و`renderTable(data, page = 1)` (التعريف الأول).

### ~2000–2570 — تطور الفروع

متغيرات `bev*` و`renderBranchEvolutionView` و`updateBranchEvolutionChart` و`renderBranchEvolutionTable` (2478) و`filterBevTable` (2558).

### 2570–~3000 — المقارنات الزمنية (المقطع الأول)

راية TIME COMPARISONS ENGINE (2570) و`setCompareMode` (2571) و`renderComparisonsView` (2580).

### ~3000–~3500 — التوقعات وتدقيق الخصومات

`renderForecastView` و`runScenarioSimulation` ثم `renderDiscountsAuditView`.

### ~3500–~4000 — الفروع

متغيرات رسوم الفروع و`loadSampleDataDirectly` و`renderBranchesView` و`openBranchDeepDive` و`closeBranchModal` و`exportBranchTransactionsToExcel` و`printBranchReport`.

### ~4000–~4500 — العقود والتقارير المالية

متغيرات رسوم العقود و`renderContractsView` و`renderRevenueView` و`renderExpenseView` و`renderDebtsView` و`renderPnlView` و`renderCashflowView`.

### 4536–4869 — قالب HTML مطبوع

سلسلة قالب `<html dir="rtl" lang="ar">…` داخل دالة بناء PDF.

### ~4900–~6400 — الستيثوسكوب والتصدير/الطباعة

- الستيثوسكوب: `const Stethoscope` ودوال `toggleStethoscopeModal` … `stethoscopeCPRClearCache`.
- التصدير/الطباعة: `openPrintWindow` و`buildUniversalPDFHtml` و`exportCurrentTabExcel` و`exportCurrentTabPDF` و`generateDailyClosingPDF`.

### 6363–6454 — مقطع قالب `</style>`

### ~6400–6645 — مساعدات وتهيئة افتراضية

`triggerFileUpload` و`toggleDarkMode` و`initDefaultCharts` و`loadDefaultData` و`_dragCount` و`showToast`.

### 6645–6909 — محرك قراءة الجداول

راية HIGH-SPEED SHEET & HEADER DETECTION ENGINE (6645) و`findBestSheetName` و`findHeaderRowIndex` و`parseWorkbookToRecords` و`readFileAsRecords` و`parseSpreadsheetMLRecordsOnly`؛ ثم `function processFile(file)` (6909، في العمود 0).

### ~7000–~7600 — الرفع الدفعي

`handleFileSelect` و`processFilesBatch` و`parseSpreadsheetMLText`.

### ~7600–~8000 — لوحة المعلومات (المقطع الثاني)

`dashBranchGrowthChartInstance` و`dashIntradayCurveChartInstance` و`updateAIExecutiveBriefing` و`copyExecutiveBriefing` و`toggleExecutiveBriefing` و`renderHomeDashboardPowerAnalytics`.

### ~8000–~8300 — تكلفة الفرصة البديلة

`oppGapChartInstance` و`oppBranchLossChartInstance` و`renderOpportunityView` و`runOpportunityCalculation` و`exportOpportunityReport`.

### ~8300–~9500 — الفلاتر العامة والإشعارات

- الفلاتر: `isGlobalFilteringActive` و`extractRowDate` و`msFilterState` و`msFilterOptions` و`msDefaultLabels` و`toggleMultiSelectDropdown` و`closeAllMultiSelectDropdowns`.
- الإشعارات: `systemNotifications` ودوال لوحة الإشعارات (`toggleNotificationsPanel` … `showCumulativeArchiveStatus`).
- تطبيق الفلاتر: `filterMultiDropdownList` … `populateGlobalFilterOptions` و`refreshAllReportViews` و`handleGlobalSearchInput` و`debounceApplyGlobalFilters` و`applyGlobalFilters` و`resetGlobalFilters` و`isAutoSaveEnabled` و`toggleAutoSaveDaily`.
- وفيها `handleMonthFilterChange` (التعريف الأول).

### ~9500–9661 — الأرشيف التراكمي IndexedDB ومزامنة Supabase

- الأرشيف: `TRANSACTIONS_DB_NAME` و`TRANSACTIONS_DB_VERSION` و`TRANSACTIONS_STORE_NAME` و`openTransactionsDB` و`saveChunkedLocalStorage` و`readChunkedLocalStorage` و`clearChunkedLocalStorage` و`retrieveCumulativeTransactions` و`getTransactionDeduplicationKey` و`setDailyUploadSuccessIndicator` و`restoreDailyUploadIndicator` و`mergeAndStoreDailyTransactions` و`clearCumulativeTransactionsArchive` و`purgeSoldCarsFromOperations` و`updateArchiveBadge` و`processRawJsonData` و`autoSaveDailySheet`؛ ثم **تعريف ثانٍ مكرر لـ `renderTable(data)`** و`handleSearch` و`exportToExcel`.
- مزامنة Supabase: `DEFAULT_SUPABASE_URL` و`DEFAULT_SUPABASE_ANON_KEY` و`supabaseClient` و`initSupabase` و`checkSupabaseTableStatus` و`updateSupabasePill` ونوافذ Supabase و`copySupabaseSQLCode` و`saveAndTestSupabaseConfig` و`saveToSupabase` و`syncFromSupabase`.

### 9661–9666 — تهيئة #2

`// Init on ready` ثم `window.addEventListener('DOMContentLoaded', …)` يستدعي `initSupabase()` و`applyUserPermissions`.

### 9668–~10800 — ميزان المراجعة والقوائم المالية

راية TRIAL BALANCE ANALYTICS ENGINE (9668) و`rawTrialBalanceAccounts` (مصفوفة بيانات كبيرة) و`currentTbFilterCategory` ومتغيرات رسوم ميزان المراجعة ودوال الرفع والعرض والجداول والتصدير (`triggerTrialBalanceUpload` … `exportTrialBalanceReport`) ثم القوائم المالية والتوقعات (`switchTbStatementTab` و`renderAllFinancialStatements` و`renderTbForecastChart` و`exportActiveStatementExcel` و`exportAllStatementsExcelPackage` و`printActiveStatement`).

### ~10800–12335 — الأسطول (كتلة واحدة متجاورة)

> **ملاحظة كتلة الأسطول:** الأسطول أنظف كتلة في الملف — نحو 1,500 سطر متجاور (~10800–12335)، من `triggerFleetUpload` ومتغيرات رسوم الأسطول، عبر معالجة ملف الأسطول (`handleFleetFileSelect` 10825) وتهيئته وعرضه (`renderFleetView` 11580) ورسومه (`renderFleetCharts` 11960) وترقيمه (راية FLEET ULTRA-FAST PAGINATION & SEARCH 12030) حتى `exportFleetPerformanceToExcel` (12298). وظائفها: `normalizePlate` و`normalizeFleetArabic` (10878) و`canonicalDailyStatus` و`AR_MONTHS_JS` (10914) و`parseExpiryDateJS` (10915) و`expiryStatusJS` (10934) و`expiryBadgeJS` (10945) و`fmtExpiryDateJS` (10952) و`parseFleetDate` (10954) و`isExcludedBranch` (10980) و`filterExcludedBranchesFromFleet` (10999) و`findCarStatusInRow` (11003) و`inspectRowForVehicleStatus` (11053) و`processFleetData` (11162) و`purgeSoldAndTotalLossCarsSilently` (11402) و`purgeSoldAndTotalLossCars` (11423) و`inferExpiryHasFromFleet` (11458) و`sanitizeFleetDailyRates` (11464) و`initCompanyFleet` (11483) و`updateFleetBadges` (11503) و`clearFleetData` (11549) و`downloadFleetTemplate` (11564) ودمج بيانات الأسطول (~11580–11960).

### 12340–~12800 — المقارنات (المقطع الثاني)

`handleMonthFilterChange` (12343 — تعريف ثانٍ مكرر) و`switchComparisonSubTab` (12348) و`compFilterState` (12363) و`compFilterOptions` و`_sortedDaysCache` و`_sortedMonthsCache` و`toggleCompMultiDropdown` (12371) و`setCompareQuickPreset` (12614) و`runPeriodComparison` (12638) و`runBranchHeadToHeadComparison` (12734).

### 12800–13223 — لوحة متصدري العقود (المقطع الثالث من لوحة المعلومات والعقود)

`filterByContractLeader` (12867) و`filterByBranchDirect` (12906) و`updateLeaderBtnActiveState` (12917) و`updateBranchContractsLeaderboard` (12930) و`window.changeContractsPage = function(p) {...}` (13106) و`applyContractTableSearch` (13120) و`exportBranchContractsLeaderboard` (13177) و`exportCurrentContractTable` (13200–13223، آخر دالة في الملف).

## العبارات التنفيذية في المستوى الأعلى

- مستمع `DOMContentLoaded` الأول (47–83): التهيئة الرئيسية — يستدعي `initDefaultCharts()` و`loadDefaultData()` و`initCompanyFleet()` و`restoreDailyUploadIndicator()` ويفحص بوابة الدخول.
- مستمع `hashchange` (85–106): التوجيه حسب الهاش مع احتياط RBAC.
- مستمع `DOMContentLoaded` الثاني (9661–9666): `// Init on ready` — يستدعي `initSupabase()` و`applyUserPermissions`.
- إسناد `window.changeContractsPage = function(p) {...}` (13106–13118).
- دالة متداخلة واحدة بمسافة بادئة 4: `clearGlobalSearchInput` (موضعها الدقيق لم يُحدد).

## تحذيرات صيانة — Maintenance warnings

1. **تعريفان مكرران:** `renderTable` و`handleMonthFilterChange` معرّفتان مرتين؛ التعريف اللاحق هو الذي يسري بصمت، فلا تعدّل نسخة واحدة فقط أبدًا — أي تعديل يجب تطبيقه على التعريفين معًا أو إزالة المكرر بعد توحيد السلوك.
2. **مستمعا تهيئة:** مستمعا `DOMContentLoaded` (~47 و~9661) ومستمع `hashchange` (~85) موزعون في الملف؛ أي نقل لوحدة يجب أن يحافظ على ترتيب استدعائهم (`initDefaultCharts` و`loadDefaultData` و`initCompanyFleet` و`restoreDailyUploadIndicator` أولًا، ثم `initSupabase` و`applyUserPermissions`).
3. **ميزات موزعة على مقاطع:** المقارنات (~2570 و~12340)، والعقود (~1600 و~4000 و~12800)، ولوحة المعلومات (~1186 و~7600 و~12800) — التقسيم حسب المناطق يبقي كل ميزة موزعة على عدة ملفات.
4. **إسناد `window.changeContractsPage`** عند ~13106: دالة مُسندة إلى `window` في المستوى الأعلى؛ نقلها إلى وحدة يتطلب بقاء الإسناد قبل أي استدعاء لها من HTML مضمّن.

## الخطوة الآمنة التالية

الدمج (consolidation) — إعادة تجميع المقاطع الموزعة لكل ميزة لتتجاور، وإزالة التعريفات المكررة الميتة — يجب أن يسبق أي تقسيم لوحدات حسب الميزة؛ التقسيم الحرفي حسب المناطق غير موصى به.

## حالة الخريطة بعد التقسيم (v4.2.0)
نُفّذ التقسيم في PR #14: جُمعت المقاطع الموزعة داخل وحدات الميزة، وحُذف الإسناد الميت الأول لـ `window.changeContractsPage` (كان عند 1535–1542). هذه الخريطة الآن مرجع تاريخي لمواضع الكود قبل التقسيم؛ للمواضع الحالية ابحث داخل ملفات الوحدات.
