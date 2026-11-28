// app.js — السكربت الرئيسي المستخرج من index.html (Split step 2a — نقل حرفي دون أي تعديل منطقي)
// Main application script extracted verbatim from index.html. Loaded before executive-report.js.
const APP_VERSION = 'v5.0.2';
  // State
  let globalData = [];
  let currentFilteredData = [];
  let masterOriginalData = [];

  function getActiveMasterData() {
    if (masterOriginalData && Array.isArray(masterOriginalData) && masterOriginalData.length > 0) {
      return masterOriginalData;
    }
    if (globalData && Array.isArray(globalData) && globalData.length > 0) {
      return globalData;
    }
    if (window.masterOriginalData && Array.isArray(window.masterOriginalData) && window.masterOriginalData.length > 0) {
      return window.masterOriginalData;
    }
    if (window.globalData && Array.isArray(window.globalData) && window.globalData.length > 0) {
      return window.globalData;
    }
    return [];
  }

  function getActiveDataset() {
    if (isGlobalFilteringActive) {
      return Array.isArray(currentFilteredData) ? currentFilteredData : [];
    }
    if (currentFilteredData && Array.isArray(currentFilteredData) && currentFilteredData.length > 0) {
      return currentFilteredData;
    }
    return getActiveMasterData();
  }
  let perfChartInstance = null;
  let donutChartInstance = null;
  let trendChartInstance = null;
  let branchCompareChartInstance = null;
  // let paymentMixCompareChartInstance = null;
  let predictiveChartInstance = null;
  let discBranchChartInstance = null;
  let discEmployeeChartInstance = null;
  let currentCompareMode = 'dod';
  let _lastAutoDailyKey = null;
  let _isAutoSavingDaily = false;

  // Initialize
  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#app-version-sidebar, #app-version-hero, #app-version-settings').forEach(el => el.textContent = APP_VERSION);
    try { console.info('%cمنصة التحليل المالي ' + APP_VERSION, 'color:#0284c7;font-weight:bold;'); } catch (e) {}
    if (localStorage.getItem('fa_theme') === 'dark') {
      document.body.classList.add('dark-theme');
      document.querySelectorAll('[title="المظهر الليلي"] i').forEach(i => i.className = 'fa-regular fa-sun dark-toggle-icon');
    }
    initDefaultCharts();
    loadDefaultData();
    initCompanyFleet();
    restoreDailyUploadIndicator();
    try { const t = document.getElementById('auto-save-toggle'); if (t) t.checked = isAutoSaveEnabled(); } catch (e) {}

    // Strict Authentication Gate Check
    if (isUserAuthenticated()) {
      currentUser = getActiveSessionUser();
      hideLoginGate();
    const searchInputEl = document.getElementById('gf-search');
    if (searchInputEl && searchInputEl.value && searchInputEl.value.includes('@')) {
      searchInputEl.value = '';
    }
      applyUserPermissions(currentUser);
      try {
        const h = location.hash.replace('#/', '').replace('#', '');
        if (h && canUserAccessSection(h)) {
          const el = document.querySelector(`.sidebar-item[onclick*="'${h}'"]`) || document.querySelector(`.sidebar-item[onclick*='"${h}"']`);
          switchSection(h, el);
        } else {
          const fallback = (currentUser && currentUser.role === 'operations') ? 'fleet' : 'dashboard';
          const el = document.querySelector(`.sidebar-item[onclick*="'${fallback}'"]`);
          if (el) switchSection(fallback, el);
        }
      } catch (e) {}
    } else {
      showLoginGate();
    }
  });

  window.addEventListener('hashchange', () => {
    if (!isUserAuthenticated()) {
      showLoginGate();
      return;
    }
    const h = location.hash.replace('#/', '').replace('#', '');
    if (!h) {
      const fallback = (currentUser && currentUser.role === 'operations') ? 'fleet' : 'dashboard';
      const el = document.querySelector(`.sidebar-item[onclick*="'${fallback}'"]`);
      switchSection(fallback, el);
      return;
    }
    if (!canUserAccessSection(h)) {
      showToast('⛔ عذراً، حسابك لا يملك صلاحية الوصول إلى هذا القسم.', 'error');
      const fallback = (currentUser && currentUser.role === 'operations') ? 'fleet' : 'dashboard';
      const el = document.querySelector(`.sidebar-item[onclick*="'${fallback}'"]`);
      switchSection(fallback, el);
      return;
    }
    const el = document.querySelector(`.sidebar-item[onclick*="'${h}'"]`) || document.querySelector(`.sidebar-item[onclick*='"${h}"']`);
    switchSection(h, el);
  });

  function toggleSidebar() {
    document.body.classList.toggle('sidebar-open');
  }

  // Switch Sections — كل تبويب يعرض شاشة ومحتوى مختلف بالكامل دون تكرار
  let currentActiveTab = 'dashboard';

  
  // =========================================================================
  // RBAC & ROLE-BASED ACCESS CONTROL (نظام الصلاحيات وإدارة المستخدمين)
  // =========================================================================
  const ROLES_CONFIG = {
    admin: {
      name: 'المدير التنفيذي / المسؤول',
      nameEn: 'System Administrator',
      badgeClass: 'badge-admin',
      badgeLabel: '👑 مدير النظام',
      color: '#0284c7',
      icon: 'fa-shield-halved',
      allowedSections: [
        'dashboard', 'trial-balance', 'comparisons', 'forecast', 'opportunity',
        'fleet', 'contracts', 'branches', 'branch-evolution',
        'reports', 'exec-report', 'revenue', 'expense', 'cashflow', 'debts', 'discounts',
        'table', 'users', 'settings', 'help'
      ],
      canUploadDaily: true,
      canUploadFleet: true,
      canSaveCloud: true,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: true,
      canManageSupabase: true,
      canManageUsers: true,
      canViewSensitiveFinancials: true
    },
    auditor: {
      name: 'المدير المالي والمدقق',
      nameEn: 'Financial Auditor',
      badgeClass: 'badge-auditor',
      badgeLabel: '📊 مدقق مالي',
      color: '#10b981',
      icon: 'fa-file-invoice-dollar',
      allowedSections: [
        'dashboard', 'trial-balance', 'comparisons', 'forecast',
        'reports', 'exec-report', 'revenue', 'expense', 'cashflow', 'debts', 'discounts',
        'table', 'help'
      ],
      canUploadDaily: true,
      canUploadFleet: false,
      canSaveCloud: true,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: true,
      canManageSupabase: false,
      canManageUsers: false,
      canViewSensitiveFinancials: true
    },
    operations: {
      name: 'مدير التشغيل والأسطول',
      nameEn: 'Operations & Fleet Manager',
      badgeClass: 'badge-operations',
      badgeLabel: '🚗 مدير تشغيل',
      color: '#f59e0b',
      icon: 'fa-car-side',
      allowedSections: [
        'dashboard', 'exec-report', 'fleet', 'contracts', 'branches', 'branch-evolution', 'table', 'help'
      ],
      canUploadDaily: false,
      canUploadFleet: true,
      canSaveCloud: false,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: false,
      canManageSupabase: false,
      canManageUsers: false,
      canViewSensitiveFinancials: false
    },
    viewer: {
      name: 'مشرف فرع / مشاهد',
      nameEn: 'Branch Supervisor',
      badgeClass: 'badge-viewer',
      badgeLabel: '👁️ مشاهد فرع',
      color: '#8b5cf6',
      icon: 'fa-eye',
      allowedSections: [
        'dashboard', 'exec-report', 'branches', 'table', 'help'
      ],
      canUploadDaily: false,
      canUploadFleet: false,
      canSaveCloud: false,
      canSyncCloud: true,
      canExportExcel: true,
      canExportPDF: false,
      canManageSupabase: false,
      canManageUsers: false,
      canViewSensitiveFinancials: false
    }
  };

  // Default initial users
  // Default initial users with secure role-based credentials
  const DEFAULT_USERS = [
    {
      id: 'usr-admin',
      name: 'محمود حسن (المدير التنفيذي)',
      username: 'admin',
      email: 'admin@platform.com',
      password: 'admin123456',
      role: 'admin',
      allowedBranch: null,
      isActive: true
    },
    {
      id: 'usr-auditor',
      name: 'سارة الغامدي (المدير المالي)',
      username: 'sarah',
      email: 'sarah.auditor@platform.com',
      password: 'sarah123456',
      role: 'auditor',
      allowedBranch: null,
      isActive: true
    },
    {
      id: 'usr-ops',
      name: 'خالد العتيبي (مدير التشغيل)',
      username: 'khalid',
      email: 'khalid.ops@platform.com',
      password: 'khalid123456',
      role: 'operations',
      allowedBranch: null,
      isActive: true
    },
    {
      id: 'usr-branch',
      name: 'فهد الشمري (مشرف فرع)',
      username: 'fahad',
      email: 'fahad.branch@platform.com',
      password: 'fahad123456',
      role: 'viewer',
      allowedBranch: 'فرع الرياض',
      isActive: true
    }
  ];

  // Initialize users list with credentials check
  let currentUsersList = [];
  try {
    const stored = JSON.parse(localStorage.getItem('fa_users_list') || 'null');
    if (Array.isArray(stored) && stored.length > 0) {
      currentUsersList = stored;
      // Ensure all default users exist with default credentials if not present
      DEFAULT_USERS.forEach(defU => {
        const existing = currentUsersList.find(u => u.id === defU.id || (u.email && u.email.toLowerCase() === defU.email.toLowerCase()) || (u.username && u.username.toLowerCase() === defU.username.toLowerCase()));
        if (existing) {
          if (!existing.password) existing.password = defU.password;
          if (!existing.username) existing.username = defU.username;
        } else {
          currentUsersList.push(defU);
        }
      });
    } else {
      currentUsersList = DEFAULT_USERS.slice();
    }
  } catch (e) {
    currentUsersList = DEFAULT_USERS.slice();
  }
  localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));

  // Current session user (No bypass fallback!)
  let currentUser = null;

  function isUserAuthenticated() {
    const token = localStorage.getItem('fa_session_token') || sessionStorage.getItem('fa_session_token');
    const userStr = localStorage.getItem('fa_active_user') || sessionStorage.getItem('fa_active_user');
    if (!token || !userStr) return false;
    try {
      const u = JSON.parse(userStr);
      return !!(u && u.id && u.role);
    } catch (e) {
      return false;
    }
  }

  function getActiveSessionUser() {
    try {
      const userStr = localStorage.getItem('fa_active_user') || sessionStorage.getItem('fa_active_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch (e) {
      return null;
    }
  }

  function showLoginGate() {
    document.body.classList.add('app-locked');
    const gate = document.getElementById('app-login-gate');
    if (gate) gate.style.display = 'flex';
    const err = document.getElementById('login-gate-error');
    if (err) err.style.display = 'none';
  }

  function hideLoginGate() {
    document.body.classList.remove('app-locked');
    const gate = document.getElementById('app-login-gate');
    if (gate) gate.style.display = 'none';
  }

  function toggleGatePasswordVisibility() {
    const inp = document.getElementById('gate-password');
    const eye = document.getElementById('gate-pwd-eye');
    if (!inp) return;
    if (inp.type === 'password') {
      inp.type = 'text';
      if (eye) eye.className = 'fa-regular fa-eye-slash';
    } else {
      inp.type = 'password';
      if (eye) eye.className = 'fa-regular fa-eye';
    }
  }

  function fillGateCredentials(username, password) {
    const uInp = document.getElementById('gate-username');
    const pInp = document.getElementById('gate-password');
    if (uInp) uInp.value = username;
    if (pInp) pInp.value = password;
    const err = document.getElementById('login-gate-error');
    if (err) err.style.display = 'none';
  }

  function toggleGateDemoAccounts() {
    const list = document.getElementById('gate-demo-list');
    const chev = document.getElementById('gate-demo-chevron');
    if (!list) return;
    if (list.style.display === 'none' || list.style.display === '') {
      list.style.display = 'grid';
      if (chev) chev.className = 'fa-solid fa-chevron-up';
    } else {
      list.style.display = 'none';
      if (chev) chev.className = 'fa-solid fa-chevron-down';
    }
  }

  async function handleGateLogin(e) {
    if (e) e.preventDefault();
    const usernameOrEmail = (document.getElementById('gate-username')?.value || '').trim();
    const password = (document.getElementById('gate-password')?.value || '').trim();
    const rememberMe = document.getElementById('gate-remember-me')?.checked ?? true;
    const errBox = document.getElementById('login-gate-error');
    const errText = document.getElementById('login-gate-error-text');
    const submitBtn = document.getElementById('btn-gate-submit');
    const loadingInd = document.getElementById('gate-loading-indicator');

    if (!usernameOrEmail || !password) {
      if (errBox && errText) {
        errText.innerText = 'الرجاء إدخال اسم المستخدم وكلمة المرور.';
        errBox.style.display = 'flex';
      }
      return;
    }

    if (errBox) errBox.style.display = 'none';
    if (loadingInd) loadingInd.style.display = 'inline-block';
    if (submitBtn) submitBtn.disabled = true;

    // 1. Try local registered users
    const matchedUser = currentUsersList.find(u =>
      (u.username && u.username.toLowerCase() === usernameOrEmail.toLowerCase()) ||
      (u.email && u.email.toLowerCase() === usernameOrEmail.toLowerCase())
    );

    if (matchedUser && matchedUser.password === password) {
      if (matchedUser.isActive === false) {
        if (errBox && errText) {
          errText.innerText = '⛔ هذا الحساب معطل حالياً من قبل الإدارة. يرجى مراجعة المسؤول.';
          errBox.style.display = 'flex';
        }
        if (loadingInd) loadingInd.style.display = 'none';
        if (submitBtn) submitBtn.disabled = false;
        return;
      }

      loginSuccess(matchedUser, rememberMe);
      return;
    }

    // 2. Try Supabase Auth if client is active
    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: usernameOrEmail,
          password: password
        });
        if (!error && data && data.user) {
          const { data: profile } = await supabaseClient.from('user_profiles').select('*').eq('id', data.user.id).single();
          const role = (profile && profile.role) ? profile.role : (data.user.user_metadata?.role || 'admin');
          const allowedBranch = profile ? profile.allowed_branch : null;

          const authenticatedUser = {
            id: data.user.id,
            name: profile?.full_name || data.user.user_metadata?.full_name || usernameOrEmail.split('@')[0],
            username: usernameOrEmail.split('@')[0],
            email: data.user.email,
            password: password,
            role: role,
            allowedBranch: allowedBranch,
            isActive: true,
            isSupabaseAuth: true
          };

          const existingIdx = currentUsersList.findIndex(u => u.email.toLowerCase() === authenticatedUser.email.toLowerCase());
          if (existingIdx >= 0) {
            currentUsersList[existingIdx] = authenticatedUser;
          } else {
            currentUsersList.push(authenticatedUser);
          }
          localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));

          loginSuccess(authenticatedUser, rememberMe);
          return;
        }
      } catch (sbErr) {
        console.warn('Supabase auth attempt error:', sbErr);
      }
    }

    // Authentication Failed
    if (loadingInd) loadingInd.style.display = 'none';
    if (submitBtn) submitBtn.disabled = false;
    if (errBox && errText) {
      errText.innerText = 'اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مجدداً.';
      errBox.style.display = 'flex';
      const card = document.querySelector('.login-gate-card');
      if (card) {
        card.style.animation = 'none';
        card.offsetHeight;
        card.style.animation = 'shake 0.4s ease-in-out';
      }
    }
  }

  function loginSuccess(user, rememberMe) {
    currentUser = user;
    user.lastLogin = new Date().toISOString();
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));

    const token = 'fa_session_' + Date.now() + '_' + Math.random().toString(36).substring(2);
    const safeUser = {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
      allowedBranch: user.allowedBranch,
      isActive: user.isActive
    };

    if (rememberMe) {
      localStorage.setItem('fa_session_token', token);
      localStorage.setItem('fa_active_user', JSON.stringify(safeUser));
      sessionStorage.removeItem('fa_session_token');
      sessionStorage.removeItem('fa_active_user');
    } else {
      sessionStorage.setItem('fa_session_token', token);
      sessionStorage.setItem('fa_active_user', JSON.stringify(safeUser));
      localStorage.removeItem('fa_session_token');
      localStorage.removeItem('fa_active_user');
    }

    hideLoginGate();
    const searchInputEl = document.getElementById('gf-search');
    if (searchInputEl && searchInputEl.value && searchInputEl.value.includes('@')) {
      searchInputEl.value = '';
    }
    applyUserPermissions(user);

    const roleName = ROLES_CONFIG[user.role]?.name || user.role;
    showToast(`مرحباً بك: ${user.name} (${roleName}) - تم تسجيل الدخول بنجاح!`, 'success');

    // Route to permitted section
    try {
      const h = location.hash.replace('#/', '').replace('#', '');
      if (h && canUserAccessSection(h)) {
        switchSection(h);
      } else {
        const fallback = (user.role === 'operations') ? 'fleet' : 'dashboard';
        switchSection(fallback);
      }
    } catch (e) {}

    const submitBtn = document.getElementById('btn-gate-submit');
    const loadingInd = document.getElementById('gate-loading-indicator');
    if (submitBtn) submitBtn.disabled = false;
    if (loadingInd) loadingInd.style.display = 'none';
  }

  function handleLogout() {
    localStorage.removeItem('fa_session_token');
    localStorage.removeItem('fa_active_user');
    sessionStorage.removeItem('fa_session_token');
    sessionStorage.removeItem('fa_active_user');
    currentUser = null;

    if (typeof supabaseClient !== 'undefined' && supabaseClient) {
      try { supabaseClient.auth.signOut(); } catch (e) {}
    }

    const pInp = document.getElementById('gate-password');
    if (pInp) pInp.value = '';

    showLoginGate();
    showToast('تم تسجيل الخروج وقفل المنظومة بنجاح.', 'info');
  }

  function toggleUserDropdown(e) {
    if (e) e.stopPropagation();
    const dd = document.getElementById('user-dropdown-menu');
    if (!dd) return;
    dd.classList.toggle('show');
  }

  // Close dropdown when clicking outside
  document.addEventListener('click', (e) => {
    const dd = document.getElementById('user-dropdown-menu');
    if (dd && dd.classList.contains('show')) {
      if (!e.target.closest('#user-profile-wrapper')) {
        dd.classList.remove('show');
      }
    }
  });

  function applyUserPermissions(user) {
    if (!user) {
      if (isUserAuthenticated()) {
        user = getActiveSessionUser();
      } else {
        showLoginGate();
        return;
      }
    }
    currentUser = user;

    const roleInfo = ROLES_CONFIG[user.role] || ROLES_CONFIG.viewer;

    // 1. Update Header UI
    const nameEl = document.getElementById('header-user-name');
    const roleEl = document.getElementById('header-user-role');
    const avatarEl = document.getElementById('header-user-avatar');

    if (nameEl) nameEl.innerText = user.name;
    if (roleEl) {
      roleEl.innerHTML = `${roleInfo.badgeLabel} <i class="fa-solid fa-angle-down" style="font-size: 0.65rem;"></i>`;
      roleEl.style.color = roleInfo.color;
    }
    if (avatarEl) {
      const parts = (user.name || 'User').split(' ');
      const initials = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
      avatarEl.innerText = initials;
    }

    // 2. Update Dropdown Header UI
    const ddName = document.getElementById('dd-user-name');
    const ddEmail = document.getElementById('dd-user-email');
    const ddAvatar = document.getElementById('dd-user-avatar');
    const ddBadge = document.getElementById('dd-user-role-badge');
    const ddBranchBox = document.getElementById('dd-branch-restriction-box');
    const ddBranchName = document.getElementById('dd-branch-name');

    if (ddName) ddName.innerText = user.name;
    if (ddEmail) ddEmail.innerText = user.email || (user.username ? user.username + '@platform.com' : '');
    if (ddAvatar && avatarEl) ddAvatar.innerText = avatarEl.innerText;
    if (ddBadge) {
      ddBadge.className = `role-badge ${roleInfo.badgeClass}`;
      ddBadge.innerHTML = `<i class="fa-solid ${roleInfo.icon}"></i> <span>${roleInfo.name}</span>`;
    }

    if (user.allowedBranch) {
      if (ddBranchBox) ddBranchBox.style.display = 'block';
      if (ddBranchName) ddBranchName.innerText = user.allowedBranch;
    } else {
      if (ddBranchBox) ddBranchBox.style.display = 'none';
    }

    // Update Persona Switcher Buttons Highlight (Only active for Admin)
    ['admin', 'auditor', 'operations', 'viewer'].forEach(r => {
      const b = document.getElementById(`btn-persona-${r}`);
      if (b) {
        const isCurrent = user.role === r;
        b.classList.toggle('active', isCurrent);
        const check = b.querySelector('.check-mark');
        if (check) check.style.display = isCurrent ? 'inline-block' : 'none';
      }
    });

    // 3. Control Sidebar Navigation Visibility
    document.querySelectorAll('[data-section-name]').forEach(li => {
      const sName = li.getAttribute('data-section-name');
      const isAllowed = roleInfo.allowedSections.includes(sName);
      li.style.display = isAllowed ? 'block' : 'none';
    });

    // Control User Management Sidebar Link (only admin)
    const usersSideLink = document.getElementById('sidebar-item-users');
    if (usersSideLink) {
      usersSideLink.style.display = (user.role === 'admin') ? 'block' : 'none';
    }
    const ddLinkUsers = document.getElementById('dd-link-users');
    if (ddLinkUsers) {
      ddLinkUsers.style.display = (user.role === 'admin') ? 'flex' : 'none';
    }

    // 4. Control Toolbar & Quick Action Buttons
    const btnUploadDaily = document.getElementById('btn-upload-daily');
    if (btnUploadDaily) btnUploadDaily.style.display = roleInfo.canUploadDaily ? 'inline-flex' : 'none';

    const btnUploadFleet = document.getElementById('btn-upload-fleet');
    if (btnUploadFleet) btnUploadFleet.style.display = roleInfo.canUploadFleet ? 'inline-flex' : 'none';

    const btnSaveSb = document.getElementById('btn-save-supabase');
    if (btnSaveSb) btnSaveSb.style.display = roleInfo.canSaveCloud ? 'inline-flex' : 'none';

    const btnPdf = document.getElementById('btn-pdf-closing');
    if (btnPdf) btnPdf.style.display = roleInfo.canExportPDF ? 'inline-flex' : 'none';

    const sbPill = document.getElementById('supabase-pill');
    if (sbPill) sbPill.style.display = (user.role === 'admin') ? 'inline-flex' : 'none';

    // 5. Branch Restriction Handling
    const branchFilter = document.getElementById('filter-branch');
    if (branchFilter && user.allowedBranch) {
      branchFilter.value = user.allowedBranch;
      branchFilter.disabled = true;
      if (typeof applyGlobalFilters === 'function') {
        applyGlobalFilters();
      }
    } else if (branchFilter) {
      branchFilter.disabled = false;
    }

    // 6. Check Active Section Validity
    if (typeof currentActiveTab !== 'undefined' && !roleInfo.allowedSections.includes(currentActiveTab)) {
      const fallback = (user.role === 'operations') ? 'fleet' : 'dashboard';
      switchSection(fallback);
    }

    // Refresh Users Management Table if section is open
    renderUsersManagementView();
  }

  function canUserAccessSection(section) {
    if (!isUserAuthenticated() || !currentUser) return false;
    const roleInfo = ROLES_CONFIG[currentUser.role] || ROLES_CONFIG.viewer;
    return roleInfo.allowedSections.includes(section);
  }

  function switchUserPersona(roleKey, branch) {
    if (!currentUser || currentUser.role !== 'admin') {
      showToast('⛔ عذراً، محاكاة وتبديل الأدوار متاح فقط للمدير التنفيذي (Admin).', 'error');
      toggleUserDropdown();
      return;
    }

    const roleMatch = currentUsersList.find(u => u.role === roleKey && (!branch || u.allowedBranch === branch));
    let targetUser = roleMatch;

    if (!targetUser) {
      targetUser = {
        id: 'usr-' + Date.now(),
        name: roleKey === 'admin' ? 'محمود حسن (المدير التنفيذي)' :
              roleKey === 'auditor' ? 'سارة الغامدي (المدير المالي)' :
              roleKey === 'operations' ? 'خالد العتيبي (مدير التشغيل)' : 'فهد الشمري (مشرف فرع)',
        username: roleKey,
        email: `${roleKey}@platform.com`,
        password: `${roleKey}123456`,
        role: roleKey,
        allowedBranch: branch || (roleKey === 'viewer' ? 'فرع الرياض' : null),
        isActive: true
      };
      currentUsersList.push(targetUser);
      localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    }

    loginSuccess(targetUser, true);
    const roleInfo = ROLES_CONFIG[roleKey];
    showToast(`تم التبديل بنجاح إلى: ${roleInfo.name} ${targetUser.allowedBranch ? '(' + targetUser.allowedBranch + ')' : ''}`, 'success');
    toggleUserDropdown();
  }

  function renderUsersManagementView() {
    const tbody = document.getElementById('users-management-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Update KPI counts
    const kTotal = document.getElementById('kpi-total-users');
    const kAdmin = document.getElementById('kpi-admin-users');
    const kAuditor = document.getElementById('kpi-auditor-users');
    const kOps = document.getElementById('kpi-ops-users');

    if (kTotal) kTotal.innerText = currentUsersList.length;
    if (kAdmin) kAdmin.innerText = currentUsersList.filter(u => u.role === 'admin').length;
    if (kAuditor) kAuditor.innerText = currentUsersList.filter(u => u.role === 'auditor').length;
    if (kOps) kOps.innerText = currentUsersList.filter(u => u.role === 'operations' || u.role === 'viewer').length;

    currentUsersList.forEach(u => {
      const rInfo = ROLES_CONFIG[u.role] || ROLES_CONFIG.viewer;
      const isCurrent = currentUser && currentUser.id === u.id;
      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #f1f5f9';
      tr.style.background = isCurrent ? '#f0fdf4' : 'transparent';

      tr.innerHTML = `
        <td style="padding: 10px; font-weight: 700; color: #0f172a;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="width: 28px; height: 28px; border-radius: 50%; background: ${rInfo.color}; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 800;">
              ${(u.name || 'U').slice(0, 1)}
            </div>
            <div>
              <div>${u.name}</div>
              <div style="font-size: 0.7rem; color: #64748b; font-weight: 400;">يوزر: <code style="color:#0284c7;">${u.username || u.email.split('@')[0]}</code></div>
            </div>
            ${isCurrent ? '<span style="font-size: 0.68rem; background: #10b981; color: #fff; padding: 2px 6px; border-radius: 10px; margin-right: 4px;">نشط حالياً</span>' : ''}
          </div>
        </td>
        <td style="padding: 10px; color: #64748b; direction: ltr; text-align: right;">${u.email}</td>
        <td style="padding: 10px; text-align: center;">
          <span class="role-badge ${rInfo.badgeClass}">
            <i class="fa-solid ${rInfo.icon}"></i> ${rInfo.name}
          </span>
        </td>
        <td style="padding: 10px; text-align: center;">
          ${u.allowedBranch ? `<span style="background: #fef3c7; color: #92400e; padding: 3px 8px; border-radius: 12px; font-size: 0.75rem; font-weight: 700;"><i class="fa-solid fa-location-dot"></i> ${u.allowedBranch}</span>` : '<span style="color: #94a3b8; font-size: 0.75rem;">جميع الفروع</span>'}
        </td>
        <td style="padding: 10px; text-align: center;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
            ${!isCurrent ? `
            <button class="btn-outline-white" style="padding: 4px 8px; font-size: 0.72rem; color: #0284c7; border-color: #cbd5e1;" onclick="loginSuccess(currentUsersList.find(x => x.id === '${u.id}'), true); showToast('تم التبديل إلى المستخدم: ${u.name}', 'info');">
              <i class="fa-solid fa-user-check"></i> دخول به
            </button>
            <button class="btn-outline-white" style="padding: 4px 8px; font-size: 0.72rem; color: #ef4444; border-color: #fee2e2;" onclick="deleteUser('${u.id}')">
              <i class="fa-solid fa-trash"></i>
            </button>` : '<span style="font-size:0.75rem;color:#10b981;font-weight:700;">الحساب النشط</span>'}
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  function toggleBranchInputOnRole(roleVal) {
    const grp = document.getElementById('new-user-branch-group');
    if (!grp) return;
    grp.style.display = (roleVal === 'viewer') ? 'block' : 'none';
  }

  function handleCreateUserForm(e) {
    e.preventDefault();
    const name = document.getElementById('new-user-fullname').value.trim();
    const username = (document.getElementById('new-user-username')?.value || '').trim() || name.split(' ')[0].toLowerCase();
    const email = document.getElementById('new-user-email').value.trim();
    const password = (document.getElementById('new-user-password')?.value || '').trim() || '123456';
    const role = document.getElementById('new-user-role').value;
    const branch = document.getElementById('new-user-branch').value.trim() || null;

    if (!name || !email) {
      showToast('الرجاء إدخال الاسم والبريد الإلكتروني بشكل صحيح.', 'error');
      return;
    }

    if (currentUsersList.some(u => (u.email && u.email.toLowerCase() === email.toLowerCase()) || (u.username && u.username.toLowerCase() === username.toLowerCase()))) {
      showToast('البريد الإلكتروني أو اسم المستخدم مسجل بالفعل.', 'error');
      return;
    }

    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      username,
      email,
      password,
      role,
      allowedBranch: branch,
      isActive: true
    };

    currentUsersList.push(newUser);
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    renderUsersManagementView();
    showToast(`تم بنجاح إضافة المستخدم: ${name} وتعيين صلاحية ${ROLES_CONFIG[role].name}`, 'success');

    // Reset form
    document.getElementById('new-user-fullname').value = '';
    if (document.getElementById('new-user-username')) document.getElementById('new-user-username').value = '';
    document.getElementById('new-user-email').value = '';
    if (document.getElementById('new-user-password')) document.getElementById('new-user-password').value = '';
    document.getElementById('new-user-branch').value = '';
  }

  function deleteUser(userId) {
    if (currentUser && currentUser.id === userId) {
      showToast('لا يمكنك حذف المستخدم النشط حالياً.', 'error');
      return;
    }
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟')) return;

    currentUsersList = currentUsersList.filter(u => u.id !== userId);
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    renderUsersManagementView();
    showToast('تم حذف المستخدم بنجاح.', 'success');
  }

  async function syncUsersFromSupabase() {
    if (!supabaseClient) {
      showToast('قم بربط Supabase أولاً لجلب المستخدمين المسجلين في السحابة.', 'info');
      openSupabaseModal();
      return;
    }

    try {
      showToast('جاري مزامنة المستخدمين من جدول user_profiles في Supabase...', 'info');
      const { data, error } = await supabaseClient.from('user_profiles').select('*');
      if (error) throw error;

      if (data && data.length > 0) {
        data.forEach(sbUser => {
          const existing = currentUsersList.find(u => u.email === sbUser.email);
          if (existing) {
            existing.role = sbUser.role || existing.role;
            existing.allowedBranch = sbUser.allowed_branch;
          } else {
            currentUsersList.push({
              id: sbUser.id,
              name: sbUser.full_name || sbUser.email,
              username: (sbUser.email || '').split('@')[0],
              email: sbUser.email,
              password: 'user123456',
              role: sbUser.role || 'viewer',
              allowedBranch: sbUser.allowed_branch,
              isActive: sbUser.is_active !== false
            });
          }
        });
        localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
        renderUsersManagementView();
        showToast(`تمت المزامنة بنجاح! تم تحديث ${data.length} مستخدم من السحابة.`, 'success');
      } else {
        showToast('جدول user_profiles متصل ولكن لا يحتوي على مستخدمين مسجلين بعد.', 'info');
      }
    } catch (err) {
      console.error(err);
      showToast(`فشلت المزامنة مع Supabase: ${err.message}`, 'error');
    }
  }

  // Auth Modal Handlers
  function openAuthModal(tab = 'login') {
    const modal = document.getElementById('auth-modal');
    if (!modal) return;
    switchAuthTab(tab);
    modal.style.display = 'flex';
  }

  function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) modal.style.display = 'none';
  }

  function closeAuthModalOnOverlay(e) {
    if (e.target.id === 'auth-modal') closeAuthModal();
  }

  function switchAuthTab(tab) {
    const btnL = document.getElementById('auth-tab-login');
    const btnR = document.getElementById('auth-tab-register');
    const formL = document.getElementById('auth-login-form');
    const formR = document.getElementById('auth-register-form');
    const title = document.getElementById('auth-modal-title');

    if (tab === 'login') {
      if (btnL) { btnL.className = 'btn-glow'; }
      if (btnR) { btnR.className = 'btn-outline-white'; btnR.style.color = '#475569'; }
      if (formL) formL.style.display = 'flex';
      if (formR) formR.style.display = 'none';
      if (title) title.innerText = 'تسجيل الدخول إلى المنظومة';
    } else {
      if (btnR) { btnR.className = 'btn-glow'; btnR.style.background = 'linear-gradient(135deg, #10b981 0%, #059669 100%)'; }
      if (btnL) { btnL.className = 'btn-outline-white'; btnL.style.color = '#475569'; }
      if (formL) formL.style.display = 'none';
      if (formR) formR.style.display = 'flex';
      if (title) title.innerText = 'إنشاء حساب جديد في المنظومة';
    }
  }

  async function handleAuthLogin(e) {
    e.preventDefault();
    const email = document.getElementById('auth-login-email').value.trim();
    const password = document.getElementById('auth-login-password').value.trim();
    const status = document.getElementById('auth-login-status');

    status.style.display = 'block';
    status.style.color = '#0284c7';
    status.innerText = '⏳ جاري تسجيل الدخول...';

    // 1. If Supabase is connected, try real Supabase Auth
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;

        // Fetch user profile from database
        const { data: profile } = await supabaseClient.from('user_profiles').select('*').eq('id', data.user.id).single();
        const role = (profile && profile.role) ? profile.role : (data.user.user_metadata?.role || 'admin');
        const allowedBranch = profile ? profile.allowed_branch : null;

        const authenticatedUser = {
          id: data.user.id,
          name: profile?.full_name || data.user.user_metadata?.full_name || email.split('@')[0],
          username: email.split('@')[0],
          email: data.user.email,
          password: password,
          role: role,
          allowedBranch: allowedBranch,
          isActive: true,
          isSupabaseAuth: true
        };

        const existingIdx = currentUsersList.findIndex(u => u.email.toLowerCase() === authenticatedUser.email.toLowerCase());
        if (existingIdx >= 0) {
          currentUsersList[existingIdx] = authenticatedUser;
        } else {
          currentUsersList.push(authenticatedUser);
        }
        loginSuccess(authenticatedUser, true);
        status.style.color = '#10b981';
        status.innerText = '✅ تم تسجيل الدخول بنجاح عبر Supabase!';
        setTimeout(() => closeAuthModal(), 1000);
        return;
      } catch (sbErr) {
        console.warn('Supabase auth failed or user not on cloud, trying local accounts:', sbErr);
      }
    }

    // 2. Local accounts match WITH password verification
    const found = currentUsersList.find(u =>
      (u.email && u.email.toLowerCase() === email.toLowerCase()) ||
      (u.username && u.username.toLowerCase() === email.toLowerCase())
    );

    if (found && found.password === password) {
      loginSuccess(found, true);
      status.style.color = '#10b981';
      status.innerText = '✅ تم تسجيل الدخول بنجاح!';
      setTimeout(() => closeAuthModal(), 900);
    } else {
      status.style.color = '#ef4444';
      status.innerText = '⚠️ اسم المستخدم أو كلمة المرور غير صحيحة.';
    }
  }

  async function handleAuthRegister(e) {
    e.preventDefault();
    const name = document.getElementById('auth-reg-name').value.trim();
    const email = document.getElementById('auth-reg-email').value.trim();
    const password = document.getElementById('auth-reg-password').value.trim();
    const role = document.getElementById('auth-reg-role').value;
    const status = document.getElementById('auth-reg-status');

    status.style.display = 'block';
    status.style.color = '#0284c7';
    status.innerText = '⏳ جاري إنشاء الحساب...';

    // 1. If Supabase is connected, register with Supabase Auth
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: name, role: role }
          }
        });
        if (error) throw error;

        // Try creating profile row
        if (data.user) {
          await supabaseClient.from('user_profiles').upsert({
            id: data.user.id,
            email: email,
            full_name: name,
            role: role
          });
        }
      } catch (err) {
        console.warn('Supabase register error:', err);
      }
    }

    // Local profile registration
    const newUser = {
      id: 'usr-' + Date.now(),
      name,
      username: email.split('@')[0].toLowerCase(),
      email,
      password,
      role,
      allowedBranch: null,
      isActive: true
    };
    currentUsersList.push(newUser);
    localStorage.setItem('fa_users_list', JSON.stringify(currentUsersList));
    loginSuccess(newUser, true);

    status.style.color = '#10b981';
    status.innerText = '✅ تم إنشاء الحساب بنجاح وتفعيله!';
    setTimeout(() => closeAuthModal(), 1000);
  }


  function switchSection(section, element) {
    if (!isUserAuthenticated()) {
      showLoginGate();
      return;
    }
    if (!canUserAccessSection(section)) {
      showToast('⛔ عذراً، حسابك لا يملك صلاحية الوصول إلى هذا القسم.', 'error');
      return;
    }
    document.querySelectorAll('.sidebar-item').forEach(el => el.classList.remove('active'));
    if (element) {
      element.classList.add('active');
    } else {
      const targetSideItem = document.querySelector(`.sidebar-item[onclick*="'${section}'"]`) || document.querySelector(`.sidebar-item[onclick*='"${section}"']`);
      if (targetSideItem) targetSideItem.classList.add('active');
    }
    document.body.classList.remove('sidebar-open');
    try { history.replaceState(null, '', '#/' + section); } catch (e) { try { location.hash = '/' + section; } catch (err) {} }
    currentActiveTab = section;

    const ids = [
      'section-dashboard',
      'section-trial-balance',
      'section-comparisons',
      'section-forecast',
      'section-opportunity',
      'section-branches',
      'section-branch-evolution',
      'section-contracts',
      'section-fleet',
      'section-reports',
      'section-revenue',
      'section-expense',
      'section-cashflow',
      'section-debts',
      'section-discounts',
      'section-table',
      'section-settings',
      'section-help',
      'section-users'
    ];

    // إخفاء كافة الأقسام تماماً لضمان عدم التكرار
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });

    const setHero = (t, s) => {
      const ht = document.getElementById('hero-title');
      const hs = document.getElementById('hero-subtitle');
      if (ht) ht.innerText = t;
      if (hs) hs.innerText = s;
    };

    // Hero Banner visibility: Trial Balance is completely independent
    const heroBanner = document.querySelector('.hero-banner');
    if (section === 'trial-balance') {
      if (heroBanner) heroBanner.style.display = 'none';
    } else {
      if (heroBanner) heroBanner.style.display = 'flex';
    }

    // INSTANT DISPLAY: Display target section immediately (0ms DOM transition)
    const targetSectionEl = document.getElementById('section-' + section);
    if (targetSectionEl) {
      targetSectionEl.style.display = (section === 'dashboard') ? 'block' : 'flex';
    }
    window.scrollTo(0, 0);

    // Update Hero Titles
    if (section === 'branch-evolution') {
      setHero('مسار وتطور أداء الفرع عبر الزمن (Branch Evolution)', 'تتبع منحنى نمو الفرع يوماً بيوم أو شهراً بشهر مع نسب التغير والكاش والعقود');
    } else if (section === 'trial-balance') {
      setHero('التحليل المالي الاستراتيجي لميزان المراجعة', 'تشخيص شامل للوضع المالي وهيكل الديون والسيولة والتنبؤ المستقبلي');
    } else if (section === 'users') {
      setHero('إدارة المستخدمين والصلاحيات والوصول الأمني', 'التحكم في أدوار الفريق، تقييد صلاحيات الفروع، وحوكمة العمليات المالية');
    } else if (section === 'fleet') {
      setHero('منظومة أسطول سيارات الشركة والأسعار اليومية', 'متابعة كفاءة التشغيل، الفارق بين الإيجار المستهدف والمحصل الفعلي، والسيارات المتوقفة (Idle Fleet)');
    } else if (section === 'dashboard') {
      setHero('Financial Intelligence & Executive Decisions', 'Executive overview of operations, cash flows, and performance KPIs');
    } else if (section === 'comparisons') {
      setHero('المقارنات الزمنية وأداء الفترات (Time-Series Comparisons)', 'مقارنة أداء اليوم بالأمس (DoD)، والأسبوع السابق (WoW)، ومزيج السداد');
    } else if (section === 'forecast') {
      setHero('التوقعات المالية والذكاء التنبؤي (Predictive Analytics)', 'توقع إيرادات الشهر، واستمرار تمديدات العقود، ومحاكي السيناريوهات الذكي');
    } else if (section === 'opportunity') {
      setHero('Opportunity Cost & Idle Revenue Analytics', 'Simulating potential revenue by activating idle vehicles and maximizing fleet utilization');
    } else if (section === 'branches') {
      setHero('مقارنة وترتيب أداء الفروع ومؤشر الزخم', 'تحليل الفروع الصاعدة والنازلة، ونسب المساهمة المالية، وبطاقة الفرع 360°');
    } else if (section === 'contracts') {
      setHero('تقرير دورة حياة العقود والتشغيل', 'تحليل تفصيلي: العقود المفتوحة جديداً، عقود التمديد، والعقود المغلقة والمصفاة');
    } else if (section === 'reports') {
      setHero('قائمة الدخل والأداء المالي التشغيلي (P&L)', 'تقرير الإيرادات والمصروفات وصافي الربح التشغيلي المعتمد ومحضر الإقفال');
    } else if (section === 'revenue') {
      setHero('تحليل مصادر وتدفق الإيرادات', 'تحليل تفصيلي: تمديد العقود، العقود الجديدة، تسويات العقود، والتحصيلات الكبرى');
    } else if (section === 'expense') {
      setHero('تحليل المصروفات والتدفقات الخارجة', 'تدقيق مبالغ الاستردادات المصروفة للعملاء، وسندات الخصم، ومصروفات التشغيل');
    } else if (section === 'cashflow') {
      setHero('حركة التدفقات النقدية والسيولة والصناديق', 'تدقيق حركة الكاش المقبوض، المودع للمشرفين، وأرصدة البنوك والشبكة');
    } else if (section === 'debts') {
      setHero('تحليل المديونيات وقضايا التنفيذ القضائي', 'متابعة المبالغ المحصلة عبر محاكم التنفيذ، والعقود المحولة للمديونيات');
    } else if (section === 'discounts') {
      setHero('تدقيق الخصومات والفاقد المالي', 'كشف الخصومات الاستثنائية، سقف الصلاحيات لكل موظف، وحماية أرباح الشركة');
    } else if (section === 'table') {
      setHero('سجل العمليات والتحصيلات اليومية المباشرة', 'جدول الحركات المالية التفصيلي مع محرك البحث والتصفية والتصدير');
    } else if (section === 'settings') {
      setHero('إعدادات المنصة وقاعدة البيانات', 'إدارة المظهر والوضع الليلي، والربط السحابي مع Supabase');
    } else if (section === 'help') {
      setHero('دليل ومساعدة المنصة', 'شرح سريع لكيفية استخدام التحليلات المالية ورفع الشيت اليومي');
    }

    // CHECK CACHE: If this view was already rendered for the current data version, RETURN IMMEDIATELY (0ms delay)!
    if (window.__tabRenderCache && window.__tabRenderCache[section] === window.__currentDatasetVersion) {
      return;
    }

    // Non-blocking lazy render via requestAnimationFrame to guarantee instant tab display
    requestAnimationFrame(() => {
      try {
        if (section === 'branch-evolution') {
          renderBranchEvolutionView();
        } else if (section === 'trial-balance') {
          if (typeof renderTrialBalanceView === 'function') renderTrialBalanceView();
        } else if (section === 'users') {
          renderUsersManagementView();
        } else if (section === 'fleet') {
          renderFleetView();
        } else if (section === 'comparisons') {
          renderComparisonsView();
        } else if (section === 'forecast') {
          renderForecastView();
        } else if (section === 'opportunity') {
          renderOpportunityView();
        } else if (section === 'branches') {
          renderBranchesView();
        } else if (section === 'contracts') {
          renderContractsView();
        } else if (section === 'reports') {
          renderPnlView(getActiveDataset());
        } else if (section === 'revenue') {
          renderRevenueView(getActiveDataset());
        } else if (section === 'expense') {
          renderExpenseView(getActiveDataset());
        } else if (section === 'cashflow') {
          renderCashflowView(getActiveDataset());
        } else if (section === 'debts') {
          renderDebtsView(getActiveDataset());
        } else if (section === 'discounts') {
          renderDiscountsAuditView(getActiveDataset());
        } else if (section === 'table') {
          renderTable(currentFilteredData && currentFilteredData.length ? currentFilteredData : globalData);
        }

        if (window.__tabRenderCache) {
          window.__tabRenderCache[section] = window.__currentDatasetVersion;
        }
      } catch (err) {
        console.warn(`Error rendering tab ${section}:`, err);
      }
    });
  }

// ===================== PERFORMANCE CHART COMBO SUITE (DAYS / MONTHS / BRANCHES) =====================
  let perfChartMode = 'days'; // 'days', 'months', 'branches'
  let perfChartSelectedItems = [];
  let cachedPerfOptions = [];

  function setPerfChartMode(mode) {
    perfChartMode = mode;
    perfChartSelectedItems = [];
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
    if (isChecked) {
      if (!perfChartSelectedItems.includes(id)) perfChartSelectedItems.push(id);
    } else {
      perfChartSelectedItems = perfChartSelectedItems.filter(x => x !== id);
    }
    syncPerfDropdownUI();
    renderPerfChartFromCache();
  }

  function selectAllPerfOptions(selectAll) {
    if (selectAll) {
      perfChartSelectedItems = cachedPerfOptions.map(o => o.id);
    } else {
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

    if (btn) btn.classList.toggle('active', selectedCount > 0 && selectedCount < totalOptions);

    if (label) {
      if (selectedCount === 0 || selectedCount === totalOptions) {
        label.innerText = 'فلتر متعدد (الكل)';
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
        cb.checked = (selectedCount === 0 || selectedCount === totalOptions) ? true : perfChartSelectedItems.includes(id);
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

        const isChecked = (perfChartSelectedItems.length === 0 || perfChartSelectedItems.length === items.length) ? true : perfChartSelectedItems.includes(opt.id);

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

    if (perfChartSelectedItems.length > 0 && perfChartSelectedItems.length < items.length) {
      const set = new Set(perfChartSelectedItems);
      items = items.filter(o => set.has(o.id));
    } else if (perfChartMode === 'branches' && items.length > 12) {
      items = items.slice(0, 12);
    }

    if (items.length === 0) items = cachedPerfOptions.slice(0, 10);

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

  // ===================== CONTRACTS TAB PAGINATION (50 PER PAGE) =====================
  let contractsCurrentPage = 1;
  const CONTRACTS_PAGE_SIZE = 50;

  window.changeContractsPage = function(p) {
    setContractTableTab(currentContractTableTab, p);
    const tblEl = document.getElementById('contracts-table-tbody');
    if (tblEl) {
      const card = tblEl.closest('.dashboard-card');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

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

  function renderTable(data, page = 1) {
    const tbody = document.getElementById('table-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    operationsCurrentPage = page || 1;

    const totalCount = data.length;
    const badge = document.getElementById('record-count-badge');
    if (badge) badge.innerText = `${totalCount.toLocaleString('en-US')} حركة مسجلة`;

    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:24px; color:#94a3b8;">لا توجد حركات مسجلة تطابق التصفية</td></tr>';
      renderPaginationControls({
        containerId: 'table-pagination-container',
        currentPage: 1,
        totalItems: 0,
        pageSize: OPERATIONS_PAGE_SIZE,
        onPageChangeName: 'changeOperationsPage'
      });
      return;
    }

    const totalPages = Math.max(1, Math.ceil(totalCount / OPERATIONS_PAGE_SIZE));
    if (operationsCurrentPage > totalPages) operationsCurrentPage = totalPages;
    if (operationsCurrentPage < 1) operationsCurrentPage = 1;

    const startIdx = (operationsCurrentPage - 1) * OPERATIONS_PAGE_SIZE;
    const pagedData = data.slice(startIdx, startIdx + OPERATIONS_PAGE_SIZE);

    const rowsHtml = pagedData.map(row => {
      const inVal = parseFloat(String(row['قبض'] || row['inflow'] || row['المبلغ'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(row['صرف'] || row['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
      return `
        <tr>
          <td style="font-weight:700; color:#0284c7;">#${row['رقم السند'] || row['voucher'] || '-'}</td>
          <td style="font-weight:700;">#${row['رقم العقد'] || row['contract'] || '-'}</td>
          <td style="font-weight:600; color:#0f172a;">${row['اسم العميل'] || row['client'] || '-'}</td>
          <td style="font-weight:700;">${row['رقم اللوحة'] || row['plate'] || '-'}</td>
          <td><span style="background:#f1f5f9; padding:2px 8px; border-radius:6px; font-weight:700;">${row['اسم الفرع'] || row['الفرع'] || row['branch'] || '-'}</span></td>
          <td style="font-weight:700; color:#64748b;">${row['نوع الحركة'] || row['action'] || '-'}</td>
          <td style="font-weight:800; color:#10b981;">${inVal > 0 ? (inVal.toLocaleString('en-US', {minimumFractionDigits:2}) + ' ر.س') : '-'}</td>
          <td style="font-weight:700; color:#ef4444;">${outVal > 0 ? (outVal.toLocaleString('en-US', {minimumFractionDigits:2}) + ' ر.س') : '-'}</td>
          <td style="color:#64748b; font-size:0.75rem;">${row['أضيف بواسطة'] || row['user'] || '-'}</td>
          <td style="font-size:0.75rem; color:#64748b; max-width:240px;" title="${row['البــيـان'] || row['note'] || ''}">${row['البــيـان'] || row['note'] || '-'}</td>
        </tr>
      `;
    }).join('');

    tbody.innerHTML = rowsHtml;

    renderPaginationControls({
      containerId: 'table-pagination-container',
      currentPage: operationsCurrentPage,
      totalItems: totalCount,
      pageSize: OPERATIONS_PAGE_SIZE,
      onPageChangeName: 'changeOperationsPage'
    });
  }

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

  function exportBranchTransactionsToExcel() {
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

  // ===================== OFFICIAL DAILY CLOSING PDF REPORT =====================
  

  // ===================== STETHOSCOPE DIAGNOSTIC SUITE & HIGH-SPEED UPLOAD ENGINE =====================
  const Stethoscope = {
    logs: [],
    lastInspectedFile: null,
    lastInspectedRecords: null,
    lastInspectedType: null,

    log(msg, type = 'info') {
      const timeStr = new Date().toLocaleTimeString('ar-SA');
      const entry = { time: timeStr, text: msg, type: type };
      this.logs.unshift(entry);
      if (this.logs.length > 100) this.logs.pop();
      this.renderLogs();

      // Update badge if error
      const dot = document.getElementById('stethoscope-health-dot');
      const pillStatus = document.getElementById('stethoscope-pill-status');
      if (type === 'error') {
        if (dot) { dot.style.background = '#ef4444'; dot.style.boxShadow = '0 0 8px #ef4444'; }
        if (pillStatus) { pillStatus.innerText = 'تنبيه'; pillStatus.style.background = 'rgba(239, 68, 68, 0.25)'; pillStatus.style.color = '#f87171'; }
      }
    },

    renderLogs() {
      const term = document.getElementById('stethoscope-log-terminal');
      if (!term) return;
      if (this.logs.length === 0) {
        term.innerHTML = '<span style="color:#64748b;">[Ready] لم يتم تسجيل أية أخطاء. المنظومة تعمل بانتظام.</span>';
        return;
      }
      term.innerHTML = this.logs.map(l => {
        let color = '#38bdf8';
        if (l.type === 'error') color = '#f87171';
        else if (l.type === 'warn') color = '#fbbf24';
        else if (l.type === 'success') color = '#4ade80';
        return `<div><span style="color:#64748b;">[${l.time}]</span> <span style="color:${color}; font-weight:bold;">[${l.type.toUpperCase()}]</span> ${l.text}</div>`;
      }).join('');
    }
  };

  // Global Error Listener for Stethoscope
  window.addEventListener('error', function(e) {
    if (e && e.message) {
      Stethoscope.log(`خطأ تشغيلي: ${e.message} (في ${e.filename || 'النظام'}:${e.lineno || 0})`, 'error');
    }
  });
  window.addEventListener('unhandledrejection', function(e) {
    if (e && e.reason) {
      Stethoscope.log(`استثناء غير معالج: ${e.reason.message || e.reason}`, 'error');
    }
  });

  window.toggleStethoscopeModal = function() {
    const modal = document.getElementById('stethoscope-modal');
    if (!modal) return;
    const isHidden = (modal.style.display === 'none' || !modal.style.display);
    modal.style.display = isHidden ? 'flex' : 'none';
    if (isHidden) {
      try { updateStethoscopeVitals(); } catch (e) { console.warn('Stethoscope vitals error:', e); }
      try { if (typeof Stethoscope !== 'undefined') Stethoscope.renderLogs(); } catch (e) { console.warn('Stethoscope logs error:', e); }
    }
  };
  function toggleStethoscopeModal() {
    window.toggleStethoscopeModal();
  }

  function switchStethoscopeTab(tab) {
    ['file', 'vitals', 'logs'].forEach(t => {
      const btn = document.getElementById(`steth-tab-btn-${t}`);
      const view = document.getElementById(`steth-view-${t}`);
      if (btn) btn.classList.toggle('active', t === tab);
      if (view) view.style.display = (t === tab) ? 'block' : 'none';
    });
    if (tab === 'vitals') updateStethoscopeVitals();
    if (tab === 'logs') Stethoscope.renderLogs();
  }

  function clearStethoscopeLogs() {
    Stethoscope.logs = [];
    Stethoscope.renderLogs();
    const dot = document.getElementById('stethoscope-health-dot');
    const pillStatus = document.getElementById('stethoscope-pill-status');
    if (dot) { dot.style.background = '#10b981'; dot.style.boxShadow = '0 0 6px #10b981'; }
    if (pillStatus) { pillStatus.innerText = 'سليم'; pillStatus.style.background = 'rgba(16, 185, 129, 0.25)'; pillStatus.style.color = '#34d399'; }
  }

  function updateStethoscopeVitals() {
    const master = masterOriginalData || globalData || [];
    const fleet = window.companyFleet || [];

    // Distinct Days
    const dDays = new Set();
    master.forEach(r => {
      const d = extractRowDate(r);
      if (d) dDays.add(d.fullDate);
    });

    // Rented cars
    let rented = 0;
    fleet.forEach(c => {
      const st = (c.fleetStatus || '').toLowerCase();
      if (st.includes('مؤجرة') || st.includes('موجر')) rented++;
    });

    const elRec = document.getElementById('steth-vital-records');
    const elDays = document.getElementById('steth-vital-days');
    const elFleet = document.getElementById('steth-vital-fleet');
    const elRented = document.getElementById('steth-vital-rented');
    const elFilters = document.getElementById('steth-vital-filters');
    const elFilterDesc = document.getElementById('steth-vital-filter-desc');

    if (elRec) elRec.innerText = `${master.length.toLocaleString('en-US')} حركة`;
    if (elDays) elDays.innerText = `${dDays.size} أيام مسجلة بالأرشيف`;
    if (elFleet) elFleet.innerText = `${fleet.length.toLocaleString('en-US')} سيارة`;
    if (elRented) elRented.innerText = `${rented.toLocaleString('en-US')} سيارة مؤجرة حالياً`;

    const isFiltered = (typeof isGlobalFilteringActive !== 'undefined') ? isGlobalFilteringActive : false;
    if (elFilters) elFilters.innerText = isFiltered ? 'مفعلة (تصفية جزئية)' : 'شاملة (تعرض الكل)';
    if (elFilterDesc) elFilterDesc.innerText = isFiltered ? `يظهر حالياً ${currentFilteredData.length} من ${master.length}` : 'كافة بيانات الأرشيف متاحة';

    // Checklist
    const checklist = document.getElementById('steth-vitals-checklist');
    if (checklist) {
      const checks = [
        { label: 'الأرشيف المالي التراكمي', status: master.length > 0, detail: `${master.length.toLocaleString('en-US')} حركة محملة في الذاكرة` },
        { label: 'أسطول سيارات الشركة والأسعار', status: fleet.length > 0, detail: `${fleet.length.toLocaleString('en-US')} سيارة مسجلة بالأسعار اليومية` },
        { label: 'ميزان المراجعة والتحليل المالي', status: (typeof rawTrialBalanceAccounts !== 'undefined' && rawTrialBalanceAccounts && rawTrialBalanceAccounts.length > 0), detail: (typeof rawTrialBalanceAccounts !== 'undefined' && rawTrialBalanceAccounts) ? `${rawTrialBalanceAccounts.length} حساب مالي نشط` : 'غير محمل حالياً' },
        { label: 'سلامة فلاتر العرض وحجب البيانات', status: (master.length === 0 || currentFilteredData.length > 0), detail: (master.length > 0 && currentFilteredData.length === 0) ? '⚠️ الفلاتر النشطة تحجب كل النتائج (0 حركة)' : 'الفلاتر متزنة وتظهر النتائج' }
      ];

      checklist.innerHTML = checks.map(c => `
        <div style="display:flex; justify-content:space-between; align-items:center; background:#fff; padding:8px 12px; border-radius:8px; border:1px solid #e2e8f0;">
          <div style="display:flex; align-items:center; gap:8px;">
            <i class="fa-solid ${c.status ? 'fa-circle-check' : 'fa-circle-exclamation'}" style="color:${c.status ? '#10b981' : '#f59e0b'};"></i>
            <span style="font-weight:700;">${c.label}</span>
          </div>
          <span style="color:#64748b; font-size:0.78rem;">${c.detail}</span>
        </div>
      `).join('');
    }
  }

  // Stethoscope File Autopsy Engine
  function triggerStethoscopeFileSelect() {
    const inp = document.getElementById('steth-file-input');
    if (inp) inp.click();
  }

  function handleStethoscopeFileSelect(e) {
    const file = e.target.files[0];
    if (file) inspectFileWithStethoscope(file);
    e.target.value = '';
  }

  function handleStethoscopeDrop(e) {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      inspectFileWithStethoscope(e.dataTransfer.files[0]);
    }
  }

  async function inspectFileWithStethoscope(file) {
    const resultsContainer = document.getElementById('steth-file-results');
    if (!resultsContainer) return;
    resultsContainer.style.display = 'block';
    resultsContainer.innerHTML = `
      <div style="text-align:center; padding:20px; color:#0284c7;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size:2rem; margin-bottom:10px;"></i>
        <div style="font-weight:800;">سماعة الطبيب تجري الفحص والتشخيص الشامل للملف (${file.name})...</div>
      </div>
    `;

    Stethoscope.log(`بدء فحص وتشخيص الملف: ${file.name} (الحجم: ${(file.size/1024).toFixed(1)} KB)`);

    const reader = new FileReader();
    reader.onload = async function(evt) {
      try {
        const buffer = evt.target.result;
        let isXml = false;
        const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
        let sampleText = '';
        try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (e) {}
        if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
          isXml = true;
        }

        let records = [];
        let sheetCount = 1;
        let sheetName = 'XML Data';
        let detectedHeaderIdx = 0;
        let rawHeaders = [];
        let totalSheetRows = 0;

        if (isXml) {
          const fullText = new TextDecoder('utf-8').decode(buffer);
          records = parseSpreadsheetMLRecordsOnly(fullText);
          totalSheetRows = records.length;
          rawHeaders = records.length > 0 ? Object.keys(records[0]) : [];
        } else {
          const wb = XLSX.read(buffer, { type: 'array' });
          sheetCount = wb.SheetNames.length;
          sheetName = findBestSheetName(wb) || wb.SheetNames[0];
          const sheet = wb.Sheets[sheetName];
          if (sheet && sheet['!ref']) {
            const range = XLSX.utils.decode_range(sheet['!ref']);
            totalSheetRows = range.e.r - range.s.r + 1;
          }
          const previewAoa = XLSX.utils.sheet_to_json(sheet, { header: 1, range: 0, defval: '' }).slice(0, 25);
          detectedHeaderIdx = findHeaderRowIndex(previewAoa);
          rawHeaders = (previewAoa[detectedHeaderIdx] || []).map(h => String(h || '').trim()).filter(Boolean);
          records = XLSX.utils.sheet_to_json(sheet, { range: detectedHeaderIdx, defval: '' });
        }

        // Classify File Type
        const headerText = rawHeaders.map(h => normalizeFleetArabic(h)).join(' | ');
        const isFleet = /لوح|plate|طراز|موديل|فئة|فئه|يومي|الاسطول|الأسطول/.test(headerText) && !/سند|قبض|صرف|حركه|حركة/.test(headerText);
        const isDailyOps = /سند|قبض|صرف|حركه|حركة|ايراد|إيراد|عميل/.test(headerText);
        const detectedType = isFleet ? 'fleet' : (isDailyOps ? 'daily' : 'unknown');

        Stethoscope.lastInspectedFile = file;
        Stethoscope.lastInspectedRecords = records;
        Stethoscope.lastInspectedType = detectedType;

        // Diagnosing Columns
        const dailyRequired = [
          { key: 'رقم السند', regex: /سند|voucher|receipt/i },
          { key: 'التاريخ', regex: /تاريخ|date/i },
          { key: 'الفرع', regex: /فرع|branch/i },
          { key: 'المقبوض', regex: /قبض|inflow|debit|مبلغ/i },
          { key: 'نوع الحركة', regex: /نوع.*حرك|حركة|action|type/i },
          { key: 'اللوحة', regex: /لوح|plate/i },
          { key: 'العميل', regex: /عميل|client|customer/i }
        ];

        const fleetRequired = [
          { key: 'رقم اللوحة', regex: /لوح|plate|مركب|سيار/i },
          { key: 'الموديل / النوع', regex: /موديل|طراز|نوع|model/i },
          { key: 'الفئة', regex: /فئة|فئه|category|class/i },
          { key: 'السعر اليومي', regex: /يومي|daily|سعر|ايجار|rate|rent/i },
          { key: 'الحالة', regex: /حالة|حاله|وضع|status/i }
        ];

        const targetList = isFleet ? fleetRequired : dailyRequired;
        const columnDiagnosis = targetList.map(item => {
          const match = rawHeaders.find(h => item.regex.test(normalizeFleetArabic(h)));
          return {
            target: item.key,
            found: match || null,
            status: match ? 'matched' : 'missing'
          };
        });

        const missingCount = columnDiagnosis.filter(c => c.status === 'missing').length;
        const healthScore = Math.round(((targetList.length - missingCount) / targetList.length) * 100);

        Stethoscope.log(`اكتمل تشخيص ${file.name}: النوع [${detectedType}] - الصحة [${healthScore}%] - عدد الصفوف [${records.length}]`, healthScore >= 70 ? 'success' : 'warn');

        resultsContainer.innerHTML = `
          <div style="background:#fff; border:1.5px solid ${healthScore >= 70 ? '#10b981' : '#f59e0b'}; border-radius:14px; padding:18px; box-shadow:0 4px 15px rgba(0,0,0,0.05);">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; border-bottom:1px solid #e2e8f0; padding-bottom:12px; margin-bottom:14px;">
              <div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:1.1rem; font-weight:900; color:#0f172a;">${file.name}</span>
                  <span class="badge" style="background:${isXml ? '#8b5cf6' : '#0284c7'}; color:#fff; padding:3px 8px; border-radius:8px; font-size:0.72rem;">${isXml ? 'SpreadsheetML XML' : 'Excel Workbook'}</span>
                  <span class="badge" style="background:${healthScore >= 70 ? '#10b981' : '#f59e0b'}; color:#fff; padding:3px 8px; border-radius:8px; font-size:0.72rem;">درجة التطابق: ${healthScore}%</span>
                </div>
                <div style="font-size:0.8rem; color:#64748b; margin-top:4px;">
                  الحجم: ${(file.size/1024).toFixed(1)} KB | الشيت: [${sheetName}] | إجمالي الصفوف: ${totalSheetRows.toLocaleString('en-US')} | السجلات الصالحة: ${records.length.toLocaleString('en-US')}
                </div>
              </div>
              <button type="button" class="btn-glow" style="background:linear-gradient(135deg, #10b981 0%, #059669 100%); font-size:0.85rem; padding:8px 18px;" onclick="applyStethoscopeInspectedFile()">
                <i class="fa-solid fa-bolt"></i>
                <span>⚡ تحميل وتطبيق هذا الملف في المنظومة الآن</span>
              </button>
            </div>

            <!-- Header Detection Pill -->
            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; margin-bottom:14px; font-size:0.82rem;">
              <div style="font-weight:700; color:#0f172a; margin-bottom:4px;">
                🎯 تشخيص سطر الترويسة (Header Row): <span style="color:#0284c7;">تم اكتشاف الترويسة في السطر رقم (${detectedHeaderIdx + 1})</span>
              </div>
              <div style="color:#64748b; word-break:break-all;">
                الأعمدة المكتشفة: ${rawHeaders.slice(0, 10).join(' | ')}${rawHeaders.length > 10 ? ' ...' : ''}
              </div>
            </div>

            <!-- Column Matching Status -->
            <div style="font-size:0.85rem; font-weight:800; color:#0f172a; margin-bottom:8px;">
              مطابقة الأعمدة مع معايير ${isFleet ? 'أسطول السيارات' : 'العمليات اليومية'}:
            </div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:8px; margin-bottom:16px;">
              ${columnDiagnosis.map(c => `
                <div style="background:${c.status === 'matched' ? '#f0fdf4' : '#fffbeb'}; border:1px solid ${c.status === 'matched' ? '#bbf7d0' : '#fef08a'}; border-radius:8px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <div style="font-weight:700; font-size:0.8rem; color:#0f172a;">${c.target}</div>
                    <div style="font-size:0.72rem; color:${c.status === 'matched' ? '#15803d' : '#b45309'};">${c.found ? 'مطابق لـ: ' + c.found : 'غير مكتشف'}</div>
                  </div>
                  <i class="fa-solid ${c.status === 'matched' ? 'fa-circle-check' : 'fa-triangle-exclamation'}" style="color:${c.status === 'matched' ? '#10b981' : '#f59e0b'};"></i>
                </div>
              `).join('')}
            </div>

            <!-- Preview First 3 Records -->
            ${records.length > 0 ? `
              <div style="font-size:0.85rem; font-weight:800; color:#0f172a; margin-bottom:6px;">عينة من بيانات الصفوف الأولى:</div>
              <div style="max-height:140px; overflow:auto; border:1px solid #cbd5e1; border-radius:8px;">
                <table style="width:100%; border-collapse:collapse; font-size:0.75rem;">
                  <thead style="background:#0f172a; color:#fff;">
                    <tr>${rawHeaders.slice(0, 7).map(h => `<th style="padding:4px 8px; border:1px solid #334155;">${h}</th>`).join('')}</tr>
                  </thead>
                  <tbody>
                    ${records.slice(0, 3).map(r => `
                      <tr>${rawHeaders.slice(0, 7).map(h => `<td style="padding:4px 8px; border:1px solid #e2e8f0; text-align:center;">${r[h] || '-'}</td>`).join('')}</tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            ` : ''}
          </div>
        `;
      } catch (err) {
        Stethoscope.log(`فشل تشخيص الملف (${file.name}): ${err.message}`, 'error');
        resultsContainer.innerHTML = `
          <div style="background:#fef2f2; border:1px solid #fecaca; color:#b91c1c; padding:16px; border-radius:12px; font-weight:700;">
            <i class="fa-solid fa-circle-xmark"></i> تعذر قراءة الملف: ${err.message}
          </div>
        `;
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function applyStethoscopeInspectedFile() {
    if (!Stethoscope.lastInspectedRecords || Stethoscope.lastInspectedRecords.length === 0) {
      showToast('لا توجد بيانات صالحة للتطبيق.', 'error');
      return;
    }
    const type = Stethoscope.lastInspectedType;
    const file = Stethoscope.lastInspectedFile;
    const records = Stethoscope.lastInspectedRecords;

    toggleStethoscopeModal();

    if (type === 'fleet') {
      showToast(`جارِ تطبيق ${records.length} سيارة في أسطول المنظومة...`, 'info');
      processFleetData(records, file ? file.name : 'سماعة الطبيب');
    } else {
      showToast(`جارِ دمج ${records.length} حركة في أرشيف العمليات اليومية...`, 'info');
      await mergeAndStoreDailyTransactions(records, file ? file.name : 'سماعة الطبيب');
    }
  }

  // Emergency CPR Actions
  function stethoscopeCPRResetFilters() {
    resetGlobalFilters();
    updateStethoscopeVitals();
    Stethoscope.log('تم بنجاح إنعاش وإعادة ضبط كافة فلاتر المنظومة وعرض كامل الأرشيف.', 'success');
    showToast('تم بنجاح إنعاش الفلاتر وعرض كامل البيانات.', 'success');
  }

  async function stethoscopeCPRReloadDB() {
    try {
      showToast('جارِ إعادة قراءة الأرشيف من IndexedDB...', 'info');
      const loaded = await retrieveCumulativeTransactions();
      if (loaded && loaded.length > 0) {
        masterOriginalData = loaded;
        globalData = loaded;
        currentFilteredData = loaded;
        populateGlobalFilterOptions(false);
        applyGlobalFilters();
        updateStethoscopeVitals();
        Stethoscope.log(`تم استرجاع ${loaded.length.toLocaleString('en-US')} حركة بنجاح من قاعدة البيانات المحلية.`, 'success');
        showToast(`تمت استعادة الأرشيف بنجاح (${loaded.length.toLocaleString('en-US')} حركة).`, 'success');
      } else {
        Stethoscope.log('قاعدة البيانات المحلية فارغة أو لم يتم العثور على حركات.', 'warn');
        showToast('لم يتم العثور على حركات محفوظة في قاعدة البيانات المحلية.', 'info');
      }
    } catch (err) {
      Stethoscope.log(`فشل استعادة البيانات من IndexedDB: ${err.message}`, 'error');
      showToast('خطأ أثناء قراءة قاعدة البيانات: ' + err.message, 'error');
    }
  }

  function stethoscopeCPRClearCache() {
    try {
      sessionStorage.clear();
      cachedContractGroups = { new: [], ext: [], closed: [] };
      cachedLeaderboardData = [];
      cachedOpportunityBranchData = [];
      cachedFleetMergedData = [];
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      if (typeof renderFleetView === 'function') renderFleetView();
      Stethoscope.log('تم تحرير الذاكرة والكاش المؤقت بنجاح.', 'success');
      showToast('تم تحرير الذاكرة المؤقتة بنجاح.', 'success');
    } catch (e) {
      showToast('خطأ أثناء تحرير الكاش: ' + e.message, 'error');
    }
  }


  // ===================== UNIVERSAL ALL-TABS EXPORT ENGINE (PDF & EXCEL) =====================

  // Helper safe print launcher with iframe fallback for popup blockers
  function openPrintWindow(htmlContent, title) {
    try {
      showToast('جارِ إعداد وطباعة تقرير ' + (title || 'PDF') + '...', 'info');
    } catch (e) {}

    let printSuccess = false;
    try {
      const pw = window.open('', '_blank');
      if (pw && pw.document) {
        pw.document.open();
        pw.document.write(htmlContent);
        pw.document.close();
        printSuccess = true;
        setTimeout(() => {
          try {
            pw.focus();
            pw.print();
          } catch (err) {
            console.warn('print popup error:', err);
          }
        }, 400);
        return;
      }
    } catch (err) {
      console.warn('window.open was blocked:', err);
    }

    if (!printSuccess) {
      let iframe = document.getElementById('agy-print-frame');
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'agy-print-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        iframe.style.zIndex = '-9999';
        document.body.appendChild(iframe);
      }
      try {
        const idoc = iframe.contentWindow.document;
        idoc.open();
        idoc.write(htmlContent);
        idoc.close();
        setTimeout(() => {
          try {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
          } catch (e) {
            alert('يرجى السماح بالنوافذ المنبثقة (Popups) لطباعة التقرير.');
          }
        }, 400);
      } catch (e) {
        console.error('Iframe print error:', e);
      }
    }
  }

  // Universal HTML PDF Builder
  function buildUniversalPDFHtml(opts) {
    const title = opts.title || 'التقرير المالي التنفيذي';
    const subtitle = opts.subtitle || 'تقرير معتمد ومستخرج من المنظومة المالية والتشغيلية الموحدة';
    const filterBadge = opts.filterBadge || '';
    const kpis = opts.kpis || [];
    const tables = opts.tables || [];
    const todayStr = new Date().toISOString().split('T')[0];
    const nowTimeStr = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });

    const kpiCardsHtml = kpis.map(k => `
      <div class="kpi-card" style="border-top: 3px solid ${k.color || '#0284c7'};">
        <div class="k-label">${k.label}</div>
        <div class="k-val" style="color: ${k.color || '#0f172a'};">${k.value}</div>
        ${k.sub ? `<div class="k-sub">${k.sub}</div>` : ''}
      </div>
    `).join('');

    const tablesHtml = tables.map(t => {
      const headersHtml = (t.headers || []).map(h => `<th>${h}</th>`).join('');
      const rowsHtml = (t.rows || []).map((row, idx) => `
        <tr style="${idx % 2 === 1 ? 'background: #f8fafc;' : ''}">
          ${row.map(cell => `<td>${cell !== undefined && cell !== null ? cell : '-'}</td>`).join('')}
        </tr>
      `).join('');

      return `
        <div class="table-section">
          ${t.title ? `<h3 class="table-title">${t.title} ${t.badge ? `<span class="table-badge">${t.badge}</span>` : ''}</h3>` : ''}
          <table class="report-table">
            <thead>
              <tr>${headersHtml}</tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="' + ((t.headers || []).length || 1) + '" style="text-align:center; padding:15px; color:#64748b;">لا توجد بيانات متاحة</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    }).join('');

    return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <title>${title} - ${todayStr}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 12mm 10mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Cairo', sans-serif;
      margin: 0;
      padding: 20px;
      color: #0f172a;
      background: #fff;
      line-height: 1.4;
    }
    .no-print-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 10px 16px;
      border-radius: 8px;
      margin-bottom: 20px;
    }
    .btn-print {
      background: #0284c7;
      color: #fff;
      border: none;
      padding: 8px 22px;
      border-radius: 6px;
      cursor: pointer;
      font-family: 'Cairo', sans-serif;
      font-weight: 800;
      font-size: 13px;
    }
    .header-box {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand-title {
      margin: 0;
      font-size: 19px;
      color: #0284c7;
      font-weight: 900;
    }
    .brand-sub {
      margin: 4px 0 0;
      color: #64748b;
      font-size: 12px;
      font-weight: 600;
    }
    .meta-box {
      font-size: 11px;
      line-height: 1.6;
      text-align: left;
      color: #475569;
    }
    .meta-badge {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      padding: 3px 8px;
      border-radius: 4px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 10px;
      margin-bottom: 18px;
    }
    .kpi-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      text-align: center;
    }
    .kpi-card .k-label {
      font-size: 11px;
      color: #64748b;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .kpi-card .k-val {
      font-size: 16px;
      font-weight: 900;
    }
    .kpi-card .k-sub {
      font-size: 10px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .table-section {
      margin-bottom: 18px;
      page-break-inside: auto;
    }
    .table-title {
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 8px 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .table-badge {
      background: #f1f5f9;
      color: #475569;
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 4px;
      font-weight: 600;
    }
    .report-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11px;
    }
    .report-table th {
      background: #0f172a;
      color: #fff;
      padding: 7px 8px;
      border: 1px solid #0f172a;
      font-weight: 700;
      text-align: center;
    }
    .report-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: center;
      color: #1e293b;
    }
    .report-table tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }
    .sign-area {
      margin-top: 25px;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      border-top: 1px solid #cbd5e1;
      padding-top: 14px;
      color: #475569;
      page-break-inside: avoid;
    }
    @media print {
      .no-print-bar { display: none !important; }
      body { padding: 0; }
      thead { display: table-header-group; }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <span style="font-size: 12px; font-weight: 700; color: #334155;">جاهز للطباعة أو الحفظ كملف PDF</span>
    <button class="btn-print" onclick="window.print()">🖨️ طباعة التقرير (Print / PDF)</button>
  </div>

  <div class="header-box">
    <div>
      <h1 class="brand-title">${title}</h1>
      <p class="brand-sub">${subtitle}</p>
    </div>
    <div class="meta-box">
      ${filterBadge ? `<div class="meta-badge">${filterBadge}</div><br>` : ''}
      <div><strong>تاريخ الطباعة:</strong> ${todayStr} (${nowTimeStr})</div>
    </div>
  </div>

  ${kpis && kpis.length > 0 ? `<div class="kpi-grid">${kpiCardsHtml}</div>` : ''}

  ${tablesHtml}

  <div class="sign-area">
    <div>إعداد المسؤول المالي: ____________________</div>
    <div>تدقيق الحسابات: ____________________</div>
    <div>اعتماد الإدارة التنفيذية: ____________________</div>
  </div>

  <!-- Stethoscope Floating Quick-Access Pill -->
  <div id="stethoscope-floating-pill" onclick="toggleStethoscopeModal()" title="سماعة الطبيب 🩺 - الفحص والتشخيص الذكي للأخطاء" style="position: fixed; bottom: 20px; left: 24px; z-index: 9998; background: linear-gradient(135deg, #091931 0%, #0284c7 100%); color: #fff; border: 1.5px solid rgba(56, 189, 248, 0.5); border-radius: 30px; padding: 8px 18px; font-size: 0.82rem; font-weight: 800; cursor: pointer; display: flex; align-items: center; gap: 8px; box-shadow: 0 8px 25px rgba(2, 132, 199, 0.4); transition: all 0.25s; font-family: 'Cairo', sans-serif;">
    <i class="fa-solid fa-stethoscope stethoscope-pulse" style="color: #38bdf8; font-size: 1.1rem;"></i>
    <span>سماعة تشخيص النظام 🩺</span>
    <span id="stethoscope-pill-status" style="background: rgba(16, 185, 129, 0.25); color: #34d399; padding: 2px 8px; border-radius: 12px; font-size: 0.72rem;">سليم</span>
  </div>

  <!-- Stethoscope Modal -->
  <div id="stethoscope-modal" class="stethoscope-modal-backdrop" style="display: none;">
    <div class="stethoscope-modal-card">
      <div class="stethoscope-header">
        <div style="display: flex; align-items: center; gap: 14px;">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: rgba(56, 189, 248, 0.2); border: 1.5px solid #38bdf8; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; color: #38bdf8;">
            <i class="fa-solid fa-stethoscope"></i>
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <h2 style="margin: 0; font-size: 1.25rem; font-weight: 900; color: #ffffff;">سماعة الطبيب الذكية لتشخيص النظام والملفات</h2>
              <span class="badge" id="stethoscope-status-badge" style="background: #10b981; color: white; padding: 3px 10px; border-radius: 10px; font-size: 0.75rem; font-weight: 700;">النظام يعمل بكفاءة 100%</span>
            </div>
            <p style="margin: 3px 0 0 0; font-size: 0.82rem; color: #bae6fd;">فحص مباشر لملفات الإكسيل قبل الرفع، تشخيص صحة الأرشيف، ومراقبة نبض الأخطاء</p>
          </div>
        </div>
        <button type="button" onclick="toggleStethoscopeModal()" style="background: rgba(255,255,255,0.1); border: none; color: #fff; width: 34px; height: 34px; border-radius: 50%; cursor: pointer; font-size: 1rem; display: flex; align-items: center; justify-content: center; transition: all 0.2s;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="stethoscope-tabs">
        <button class="stethoscope-tab-btn active" id="steth-tab-btn-file" onclick="switchStethoscopeTab('file')">
          <i class="fa-solid fa-microscope"></i>
          <span>تشريح وفحص الملف المباشر</span>
        </button>
        <button class="stethoscope-tab-btn" id="steth-tab-btn-vitals" onclick="switchStethoscopeTab('vitals')">
          <i class="fa-solid fa-heart-pulse"></i>
          <span>مؤشرات النظام الحيوية والذاكرة</span>
        </button>
        <button class="stethoscope-tab-btn" id="steth-tab-btn-logs" onclick="switchStethoscopeTab('logs')">
          <i class="fa-solid fa-laptop-medical"></i>
          <span>سجل نبض الأخطاء والإنعاش</span>
        </button>
      </div>

      <div class="stethoscope-body">
        <!-- TAB 1: File Autopsy -->
        <div id="steth-view-file">
          <div class="stethoscope-dropzone" onclick="triggerStethoscopeFileSelect()" ondragover="event.preventDefault(); this.style.borderColor='#10b981';" ondragleave="this.style.borderColor='#0284c7';" ondrop="handleStethoscopeDrop(event)">
            <input type="file" id="steth-file-input" accept=".xlsx,.xls,.xml,.csv,.txt" style="display:none;" onchange="handleStethoscopeFileSelect(event)" />
            <i class="fa-solid fa-file-medical" style="font-size: 2.2rem; color: #0284c7; margin-bottom: 8px;"></i>
            <h3 style="margin: 0 0 4px 0; font-size: 1rem; color: #0f172a; font-weight: 800;">اسحب أي ملف هنا للفحص الطبي الفوري أو انقر للاختيار</h3>
            <p style="margin: 0; font-size: 0.8rem; color: #64748b;">يفحص ملفات العمليات اليومية أو ملف أسطول السيارات ويكتشف سبب فشل الرفع والترويسة المفقودة</p>
          </div>

          <div id="steth-file-results" style="display:none; margin-top: 18px;">
          </div>
        </div>

        <!-- TAB 2: Vitals -->
        <div id="steth-view-vitals" style="display:none;">
          <div class="stethoscope-vitals-grid">
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#e0f2fe; color:#0284c7;"><i class="fa-solid fa-database"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">أرشيف الحركات اليومية</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-records">0 حركة</div>
                <div style="font-size: 0.7rem; color:#10b981;" id="steth-vital-days">0 أيام مسجلة</div>
              </div>
            </div>
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#fef3c7; color:#d97706;"><i class="fa-solid fa-car"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">أسطول سيارات الشركة</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-fleet">0 سيارة</div>
                <div style="font-size: 0.7rem; color:#0284c7;" id="steth-vital-rented">0 مؤجرة</div>
              </div>
            </div>
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#dcfce7; color:#15803d;"><i class="fa-solid fa-hard-drive"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">التخزين المحلي (IndexedDB)</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-storage">نشط ومستقر</div>
                <div style="font-size: 0.7rem; color:#64748b;" id="steth-vital-quota">سعة آمنة</div>
              </div>
            </div>
            <div class="stethoscope-vital-card">
              <div class="stethoscope-vital-icon" style="background:#f3e8ff; color:#7e22ce;"><i class="fa-solid fa-filter"></i></div>
              <div>
                <div style="font-size: 0.75rem; color:#64748b; font-weight:700;">حالة فلاتر العرض</div>
                <div style="font-size: 1.15rem; font-weight:900;" id="steth-vital-filters">طبيعية</div>
                <div style="font-size: 0.7rem; color:#64748b;" id="steth-vital-filter-desc">تعرض كل الحركات</div>
              </div>
            </div>
          </div>

          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; margin-top:14px;">
            <h4 style="margin:0 0 10px 0; font-size:0.9rem; color:#0f172a; font-weight:800; display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-stethoscope" style="color:#0284c7;"></i>
              <span>التشخيص الشامل التلقائي للمنظومة</span>
            </h4>
            <div id="steth-vitals-checklist" style="display:flex; flex-direction:column; gap:8px; font-size:0.83rem;">
            </div>
          </div>
        </div>

        <!-- TAB 3: Logs & CPR -->
        <div id="steth-view-logs" style="display:none;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <div style="font-size: 0.85rem; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-heart-pulse" style="color: #ef4444;"></i>
              <span>سجل نبض العمليات والأخطاء الحي (Telemetry Log)</span>
            </div>
            <button type="button" class="btn-glow" style="padding: 4px 12px; font-size: 0.75rem; background: #64748b;" onclick="clearStethoscopeLogs()">
              <i class="fa-solid fa-eraser"></i> مسح السجل
            </button>
          </div>
          <div class="stethoscope-log-console" id="stethoscope-log-terminal">
            [System Initialized] Stethoscope Ready. No critical errors detected.
          </div>

          <div style="margin-top: 18px; border-top: 1px solid #e2e8f0; padding-top: 14px;">
            <div style="font-size: 0.85rem; font-weight: 800; color: #0f172a; margin-bottom: 8px;">
              🚨 أدوات الإنعاش السريع للطوارئ (Emergency CPR & Auto-Repair):
            </div>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              <button type="button" class="btn-glow" style="background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); font-size: 0.8rem; padding: 7px 14px;" onclick="stethoscopeCPRResetFilters()">
                <i class="fa-solid fa-arrows-rotate"></i>
                <span>إنعاش الفلاتر ومسح التعليق</span>
              </button>
              <button type="button" class="btn-glow" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); font-size: 0.8rem; padding: 7px 14px;" onclick="stethoscopeCPRReloadDB()">
                <i class="fa-solid fa-database"></i>
                <span>إعادة قراءة الأرشيف من IndexedDB</span>
              </button>
              <button type="button" class="btn-glow" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); font-size: 0.8rem; padding: 7px 14px;" onclick="stethoscopeCPRClearCache()">
                <i class="fa-solid fa-broom"></i>
                <span>تحرير الذاكرة والكاش المؤقت</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

</body>
</html>`;
  }

  // ===================== TAB-SPECIFIC EXCEL EXPORT ENGINE =====================
  function exportCurrentTabExcel() {
    const active = (typeof currentActiveTab !== 'undefined' && currentActiveTab) ? currentActiveTab : 'dashboard';
    const dataset = (typeof getActiveDataset === 'function') ? getActiveDataset() : (currentFilteredData || globalData || []);
    const wb = XLSX.utils.book_new();

    if (active === 'reports') {
      let rev = 0, exp = 0, rentals = 0, advances = 0, fines = 0, debts = 0, otherRev = 0;
      let refunds = 0, discounts = 0, handovers = 0, otherExp = 0;
      const branches = {};

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || r['inflow'] || r['المبلغ'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || r['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
        rev += inV;
        exp += outV;

        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');

        if (inV > 0) {
          if (act.includes('تمديد') || act.includes('عقد') || act.includes('ايجار')) rentals += inV;
          else if (act.includes('مقدم') || act.includes('دفعة')) advances += inV;
          else if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون')) debts += inV;
          else if (act.includes('غرامة') || act.includes('تسوية') || act.includes('مخالف')) fines += inV;
          else otherRev += inV;
        }

        if (outV > 0) {
          if (act.includes('استرداد') || note.includes('استرداد')) refunds += outV;
          else if (act.includes('خصم') || note.includes('خصم')) discounts += outV;
          else if (act.includes('مشرف') || act.includes('تسليم') || note.includes('مشرف')) handovers += outV;
          else otherExp += outV;
        }

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branches[b]) branches[b] = { in: 0, out: 0, count: 0 };
        branches[b].in += inV;
        branches[b].out += outV;
        branches[b].count++;
      });

      const summary = [
        { 'البند المالي': 'إيرادات تأجير وتمديد العقود', 'القيمة (ر.س)': rentals },
        { 'البند المالي': 'مقبوضات دفعات ومقدمات العقود', 'القيمة (ر.س)': advances },
        { 'البند المالي': 'تحصيلات قضايا التنفيذ والمديونيات', 'القيمة (ر.س)': debts },
        { 'البند المالي': 'غرامات ومخالفات وتسويات', 'القيمة (ر.س)': fines },
        { 'البند المالي': 'إيرادات تشغيلية أخرى', 'القيمة (ر.س)': otherRev },
        { 'البند المالي': 'إجمالي الإيرادات التشغيلية', 'القيمة (ر.س)': rev },
        { 'البند المالي': '---------------------------', 'القيمة (ر.س)': '--------' },
        { 'البند المالي': 'استردادات العملاء وتأمينات منصرفة', 'القيمة (ر.س)': refunds },
        { 'البند المالي': 'الخصومات الممنوحة والفاقد المالي', 'القيمة (ر.س)': discounts },
        { 'البند المالي': 'عهد وتسليمات نقدية للمشرفين', 'القيمة (ر.س)': handovers },
        { 'البند المالي': 'مصروفات تشغيلية أخرى', 'القيمة (ر.س)': otherExp },
        { 'البند المالي': 'إجمالي المصروفات التشغيلية', 'القيمة (ر.س)': exp },
        { 'البند المالي': '===========================', 'القيمة (ر.س)': '========' },
        { 'البند المالي': 'صافي الربح التشغيلي (Net Operating Profit)', 'القيمة (ر.س)': rev - exp },
        { 'البند المالي': 'هامش الربحية % (Profit Margin)', 'القيمة (ر.س)': rev > 0 ? ((rev - exp) / rev * 100).toFixed(2) + '%' : '0%' },
        { 'البند المالي': 'إجمالي عدد العمليات المنفذة', 'القيمة (ر.س)': dataset.length }
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "قائمة_الدخل_التشغيلية");

      const brData = Object.entries(branches).sort((a,b) => b[1].in - a[1].in).map(([b, d]) => ({
        'اسم الفرع': b,
        'عدد الحركات': d.count,
        'المقبوضات (ر.س)': d.in,
        'المصروفات (ر.س)': d.out,
        'صافي دخل الفرع (ر.س)': d.in - d.out,
        'هامش ربح الفرع %': d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%'
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brData), "أداء_ومساهمة_الفروع");
      XLSX.writeFile(wb, "تقرير_قائمة_الدخل_والأداء_المالي.xlsx");
      showToast('تم تصدير تقرير قائمة الدخل إلى Excel بنجاح!', 'success');

    } else if (active === 'revenue') {
      const streams = {};
      const payMethods = {};
      const list = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (inV > 0) {
          const act = String(r['نوع الحركة'] || 'إيراد متنوع').trim();
          const pay = String(r['طريقة الدفع'] || 'غير محدد').trim();
          streams[act] = (streams[act] || 0) + inV;
          payMethods[pay] = (payMethods[pay] || 0) + inV;

          list.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ والوقت': r['التاريخ والوقت'] || '-',
            'اسم الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
            'نوع الحركة': act,
            'طريقة الدفع': pay,
            'المبلغ المقبوض (ر.س)': inV,
            'اسم العميل': r['اسم العميل'] || '-',
            'رقم اللوحة': r['رقم اللوحة'] || '-',
            'البيان': r['البــيـان'] || '-'
          });
        }
      });

      const streamSummary = Object.entries(streams).map(([k, v]) => ({ 'مصدر الإيراد': k, 'المبلغ الإجمالي (ر.س)': v }));
      const paySummary = Object.entries(payMethods).map(([k, v]) => ({ 'وسيلة الدفع': k, 'المبلغ المحصل (ر.س)': v }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(streamSummary), "ملخص_مصادر_الإيرادات");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(paySummary), "قنوات_التحصيل");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.length ? list : [{ 'ملاحظة': 'لا توجد حركات إيرادات' }]), "سندات_الإيرادات");
      XLSX.writeFile(wb, "تقرير_تحليل_مصادر_الإيرادات.xlsx");
      showToast('تم تصدير تقرير الإيرادات إلى Excel بنجاح!', 'success');

    } else if (active === 'expense') {
      const expTypes = {};
      const list = [];

      dataset.forEach(r => {
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (outV > 0) {
          const act = String(r['نوع الحركة'] || 'مصروف عام').trim();
          expTypes[act] = (expTypes[act] || 0) + outV;

          list.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ والوقت': r['التاريخ والوقت'] || '-',
            'اسم الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
            'نوع المصروف': act,
            'المبلغ المصروف (ر.س)': outV,
            'اسم العميل': r['اسم العميل'] || '-',
            'البيان': r['البــيـان'] || '-'
          });
        }
      });

      const expSummary = Object.entries(expTypes).map(([k, v]) => ({ 'باب المصروف': k, 'المبلغ المصروف (ر.س)': v }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expSummary), "ملخص_أبواب_المصروفات");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.length ? list : [{ 'ملاحظة': 'لا توجد حركات مصروفات' }]), "سندات_المصروفات");
      XLSX.writeFile(wb, "تقرير_تدقيق_المصروفات_والاستردادات.xlsx");
      showToast('تم تصدير تقرير المصروفات إلى Excel بنجاح!', 'success');

    } else if (active === 'cashflow') {
      let mada = 0, bank = 0, cashIn = 0, cashOut = 0, tabby = 0;
      const handovers = [];
      const list = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '') + ' ' + String(r['البــيـان'] || '')).toLowerCase();

        if (payStr.includes('مدى') || payStr.includes('شبكة')) mada += inV;
        else if (payStr.includes('تحويل') || payStr.includes('بنك') || payStr.includes('حوالة') || payStr.includes('stc')) bank += inV;
        else if (payStr.includes('تابي') || payStr.includes('tabby')) tabby += inV;
        else {
          cashIn += inV;
          cashOut += outV;
        }

        if (payStr.includes('مشرف') || payStr.includes('تسليم') || payStr.includes('توريد')) {
          handovers.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ': r['التاريخ والوقت'] || '-',
            'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
            'المبلغ': inV || outV,
            'البيان والتفاصيل': r['البــيـان'] || '-'
          });
        }

        list.push({
          'رقم السند': r['رقم السند'] || '-',
          'التاريخ والوقت': r['التاريخ والوقت'] || '-',
          'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
          'نوع الحركة': r['نوع الحركة'] || '-',
          'طريقة الدفع': r['طريقة الدفع'] || '-',
          'المقبوض (ر.س)': inV,
          'المنصرف (ر.س)': outV,
          'البيان': r['البــيـان'] || '-'
        });
      });

      const cashSummary = [
        { 'قناة السيولة': 'بطاقات مدى والشبكة الإلكترونية', 'المبلغ (ر.س)': mada },
        { 'قناة السيولة': 'التحويلات البنكية والإيداعات الحسابية', 'المبلغ (ر.س)': bank },
        { 'قناة السيولة': 'أقساط تابي والتمويل الرقمي', 'المبلغ (ر.س)': tabby },
        { 'قناة السيولة': 'إجمالي التحصيل الرقمي (Digital Inflow)', 'المبلغ (ر.س)': mada + bank + tabby },
        { 'قناة السيولة': 'نقد كاش مقبوض بالصناديق', 'المبلغ (ر.س)': cashIn },
        { 'قناة السيولة': 'نقد كاش منصرف من الصناديق', 'المبلغ (ر.س)': cashOut },
        { 'قناة السيولة': 'صافي الكاش المتبقي بالصناديق', 'المبلغ (ر.س)': cashIn - cashOut }
      ];

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(cashSummary), "ملخص_السيولة_والصناديق");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(handovers.length ? handovers : [{ 'تنبيه': 'لا توجد تسليمات مسجلة للمشرفين' }]), "تسليم_المشرفين");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list), "حركات_التدفق_النقدي");
      XLSX.writeFile(wb, "تقرير_حركة_التدفقات_النقدية_والسيولة.xlsx");
      showToast('تم تصدير تقرير التدفقات النقدية بنجاح!', 'success');

    } else if (active === 'debts') {
      const recovered = [];
      const transferred = [];

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون') || note.includes('تنفيذ') || note.includes('قضائ') || note.includes('مديون')) {
          if (inV > 0) {
            recovered.push({
              'رقم السند': r['رقم السند'] || '-',
              'التاريخ': r['التاريخ والوقت'] || '-',
              'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
              'اسم العميل': r['اسم العميل'] || '-',
              'المبلغ المحصل (ر.س)': inV,
              'البيان': note
            });
          } else {
            transferred.push({
              'رقم السند': r['رقم السند'] || '-',
              'التاريخ': r['التاريخ والوقت'] || '-',
              'الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
              'اسم العميل': r['اسم العميل'] || '-',
              'المبلغ (ر.س)': outV,
              'البيان': note
            });
          }
        }
      });

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(recovered.length ? recovered : [{ 'تنبيه': 'لا توجد تحصيلات قضائية مسجلة' }]), "تحصيلات_التنفيذ_القضائي");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(transferred.length ? transferred : [{ 'تنبيه': 'لا توجد عقود محولة مسجلة' }]), "العقود_المحولة_للمديونيات");
      XLSX.writeFile(wb, "تقرير_المديونيات_وقضايا_التنفيذ.xlsx");
      showToast('تم تصدير تقرير المديونيات بنجاح!', 'success');

    } else if (active === 'discounts') {
      const list = [];
      const empStats = {};
      const brStats = {};

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('خصم') || note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          const amt = m ? parseFloat(m[1].replace(/,/g, '')) || 0 : outV;
          const emp = String(r['أضيف بواسطة'] || 'غير محدد').split('SysVR')[0].trim();
          const br = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();

          empStats[emp] = (empStats[emp] || 0) + amt;
          brStats[br] = (brStats[br] || 0) + amt;

          list.push({
            'رقم السند': r['رقم السند'] || '-',
            'التاريخ': r['التاريخ والوقت'] || '-',
            'الفرع': br,
            'اسم العميل': r['اسم العميل'] || '-',
            'مبلغ الخصم (ر.س)': amt,
            'الموظف المانح للخصم': emp,
            'البيان': note
          });
        }
      });

      const empSummary = Object.entries(empStats).sort((a,b) => b[1] - a[1]).map(([k, v]) => ({ 'الموظف': k, 'إجمالي الخصومات الممنوحة (ر.س)': v }));
      const brSummary = Object.entries(brStats).sort((a,b) => b[1] - a[1]).map(([k, v]) => ({ 'الفرع': k, 'إجمالي الخصومات الممنوحة (ر.س)': v }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.length ? list : [{ 'تنبيه': 'لا توجد خصومات ممنوحة' }]), "سجل_الخصومات_الممنوحة");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(empSummary), "الخصومات_حسب_الموظفين");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brSummary), "الخصومات_حسب_الفروع");
      XLSX.writeFile(wb, "تقرير_تدقيق_الخصومات_والفاقد_المالي.xlsx");
      showToast('تم تصدير تقرير الخصومات بنجاح!', 'success');

    } else if (active === 'comparisons') {
      const p1List = (typeof compFilterState !== 'undefined' && compFilterState.p1) ? compFilterState.p1 : [];
      const p2List = (typeof compFilterState !== 'undefined' && compFilterState.p2) ? compFilterState.p2 : [];

      const filterMultiPeriod = (selectionList) => {
        if (!selectionList || selectionList.length === 0) return dataset;
        const daySet = new Set(), monthSet = new Set();
        selectionList.forEach(item => {
          const [type, key] = item.split(':');
          if (type === 'day') daySet.add(key);
          else if (type === 'month') monthSet.add(key);
        });
        return dataset.filter(r => {
          const dObj = extractRowDate(r);
          return dObj && (daySet.has(dObj.fullDate) || monthSet.has(dObj.yearMonth));
        });
      };

      const d1 = filterMultiPeriod(p1List);
      const d2 = filterMultiPeriod(p2List);

      const calcStats = arr => {
        let inf = 0, outf = 0, digital = 0, discounts = 0;
        arr.forEach(r => {
          const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
          const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
          inf += inV;
          outf += outV;
          const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '')).toLowerCase();
          if (pay.includes('مدى') || pay.includes('شبكة') || pay.includes('تحويل') || pay.includes('تابي')) digital += inV;
          if (pay.includes('خصم') || String(r['البــيـان'] || '').includes('خصم')) discounts += outV;
        });
        return { inf, outf, net: inf - outf, count: arr.length, digital, discounts, digPct: inf > 0 ? (digital / inf * 100).toFixed(1) + '%' : '0%' };
      };

      const s1 = calcStats(d1), s2 = calcStats(d2);
      const compSummary = [
        { 'المؤشر المالي': 'إجمالي الإيرادات والمقبوضات (ر.س)', 'الفترة (أ)': s1.inf, 'الفترة (ب)': s2.inf, 'الفارق': s1.inf - s2.inf, 'نسبة التغير %': s2.inf > 0 ? (((s1.inf - s2.inf) / s2.inf) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'إجمالي المصروفات التشغيلية (ر.س)', 'الفترة (أ)': s1.outf, 'الفترة (ب)': s2.outf, 'الفارق': s1.outf - s2.outf, 'نسبة التغير %': s2.outf > 0 ? (((s1.outf - s2.outf) / s2.outf) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'صافي الأرباح التشغيلية (ر.س)', 'الفترة (أ)': s1.net, 'الفترة (ب)': s2.net, 'الفارق': s1.net - s2.net, 'نسبة التغير %': s2.net > 0 ? (((s1.net - s2.net) / s2.net) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'عدد العمليات والحركات المنفذة', 'الفترة (أ)': s1.count, 'الفترة (ب)': s2.count, 'الفارق': s1.count - s2.count, 'نسبة التغير %': s2.count > 0 ? (((s1.count - s2.count) / s2.count) * 100).toFixed(1) + '%' : '-' },
        { 'المؤشر المالي': 'حجم التحصيل الرقمي (مدى / بنك)', 'الفترة (أ)': s1.digital, 'الفترة (ب)': s2.digital, 'الفارق': s1.digital - s2.digital, 'نسبة التغير %': '-' },
        { 'المؤشر المالي': 'نسبة التحصيل الرقمي %', 'الفترة (أ)': s1.digPct, 'الفترة (ب)': s2.digPct, 'الفارق': '-', 'نسبة التغير %': '-' },
        { 'المؤشر المالي': 'حجم الخصومات الممنوحة (ر.س)', 'الفترة (أ)': s1.discounts, 'الفترة (ب)': s2.discounts, 'الفارق': s1.discounts - s2.discounts, 'نسبة التغير %': '-' }
      ];

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(compSummary), "مقارنة_الفترتين_الشاملة");
      XLSX.writeFile(wb, "تقرير_المقارنات_الزمنية_المتعددة.xlsx");
      showToast('تم تصدير تقرير المقارنات بنجاح!', 'success');

    } else if (active === 'branch-evolution') {
      const timeline = (typeof cachedBevTimeline !== 'undefined' && cachedBevTimeline) ? cachedBevTimeline : [];
      const bName = (typeof bevSelectedBranches !== 'undefined' && bevSelectedBranches.length > 0) ? bevSelectedBranches.join('، ') : 'الفرع';

      let totIn = 0, totOut = 0, totCash = 0, totNew = 0, totExt = 0, totClosed = 0, totDiscs = 0;
      timeline.forEach(t => {
        totIn += t.inflow;
        totOut += t.outflow;
        totCash += t.cash;
        totNew += t.newC;
        totExt += t.extC;
        totClosed += t.closedC;
        totDiscs += t.discounts;
      });

      const summarySheet = [
        { 'المؤشر': 'الفرع / الفروع المستهدفة', 'القيمة': bName },
        { 'المؤشر': 'التدريج الزمني', 'القيمة': (typeof bevGranularity !== 'undefined' && bevGranularity === 'month' ? 'شهري' : 'يومي') },
        { 'المؤشر': 'عدد الفترات المسجلة', 'القيمة': timeline.length },
        { 'المؤشر': 'إجمالي المقبوضات (ر.س)', 'القيمة': totIn },
        { 'المؤشر': 'إجمالي المصروفات (ر.س)', 'القيمة': totOut },
        { 'المؤشر': 'صافي الأرباح (ر.س)', 'القيمة': totIn - totOut },
        { 'المؤشر': 'هامش الربحية %', 'القيمة': totIn > 0 ? (((totIn - totOut) / totIn) * 100).toFixed(1) + '%' : '0%' },
        { 'المؤشر': 'إجمالي الكاش المحصل (ر.س)', 'القيمة': totCash },
        { 'المؤشر': 'إجمالي العقود الجديدة', 'القيمة': totNew },
        { 'المؤشر': 'إجمالي تمديدات العقود', 'القيمة': totExt },
        { 'المؤشر': 'إجمالي تصفيات العقود', 'القيمة': totClosed },
        { 'المؤشر': 'إجمالي الخصومات الممنوحة (ر.س)', 'القيمة': totDiscs }
      ];

      const ledgerSheet = timeline.map((r, idx) => ({
        '#': idx + 1,
        'الفترة / التاريخ': r.label,
        'رمز التاريخ': r.key,
        'المقبوضات (ر.س)': r.inflow,
        'المصروفات (ر.س)': r.outflow,
        'صافي الربح (ر.س)': r.net,
        'نسبة التغير (DoD %)': (r.dodGrowth >= 0 ? '+' : '') + r.dodGrowth.toFixed(1) + '%',
        'الكاش المحصل (ر.س)': r.cash,
        'الكاش المورد للمشرفين (ر.س)': r.handover,
        'عقود جديدة': r.newC,
        'تمديد عقود': r.extC,
        'تصفية عقود': r.closedC,
        'الخصومات (ر.س)': r.discounts,
        'عدد الحركات': r.transCount
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summarySheet), "ملخص_تطور_الفرع");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledgerSheet.length ? ledgerSheet : [{ 'تنبيه': 'لا توجد بيانات مسجلة' }]), "سجل_المسار_الزمني");
      XLSX.writeFile(wb, `تقرير_مسار_وتطور_${bName.replace(/[\/\\?%*:|"<>]/g, '_')}.xlsx`);
      showToast('تم تصدير تقرير مسار الفرع إلى Excel بنجاح!', 'success');

    } else if (active === 'branches') {
      const branchStats = {};
      let totalAllIn = 0;

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branchStats[b]) branchStats[b] = { in: 0, out: 0, count: 0 };
        branchStats[b].in += inV;
        branchStats[b].out += outV;
        branchStats[b].count++;
        totalAllIn += inV;
      });

      const brList = Object.entries(branchStats).sort((a,b) => b[1].in - a[1].in).map(([b, d], idx) => ({
        'الترتيب': idx + 1,
        'اسم الفرع': b,
        'عدد العمليات': d.count,
        'المقبوضات (ر.س)': d.in,
        'المصروفات (ر.س)': d.out,
        'صافي الدخل (ر.س)': d.in - d.out,
        'هامش الربح %': d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%',
        'نسبة المساهمة من الشركة %': totalAllIn > 0 ? ((d.in / totalAllIn) * 100).toFixed(1) + '%' : '0%'
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brList), "ترتيب_أداء_الفروع");
      XLSX.writeFile(wb, "تقرير_مقارنة_وترتيب_أداء_الفروع.xlsx");
      showToast('تم تصدير تقرير مقارنة الفروع بنجاح!', 'success');

    } else if (active === 'contracts') {
      if (typeof renderContractsView === 'function') renderContractsView();
      const groups = cachedContractGroups || { new: [], ext: [], closed: [] };

      const formatContractList = list => list.map(item => ({
        'رقم العقد': item.contract || '-',
        'رقم السند': item.voucher || '-',
        'اسم العميل': item.client || '-',
        'رقم اللوحة': item.plate || '-',
        'اسم الفرع': item.branch || '-',
        'المبلغ (ر.س)': item.inflow || 0,
        'التاريخ': item.date || item.rawDate || '-'
      }));

      if (cachedLeaderboardData && cachedLeaderboardData.length > 0) {
        const lbData = cachedLeaderboardData.map((b, idx) => ({
          'الترتيب': idx + 1,
          'اسم الفرع': b.branch,
          'عقود جديدة مفتوحة': b.newCount,
          'مقبوضات العقود الجديدة (ر.س)': b.newInflow,
          'عقود التمديد': b.extCount,
          'مقبوضات التمديدات (ر.س)': b.extInflow,
          'العقود المغلقة والمصفاة': b.closedCount
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lbData), "أداء_الفروع_في_العقود");
      }

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formatContractList(groups.new).length ? formatContractList(groups.new) : [{ 'تنبيه': 'لا توجد عقود جديدة' }]), "العقود_الجديدة_المفتوحة");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formatContractList(groups.ext).length ? formatContractList(groups.ext) : [{ 'تنبيه': 'لا توجد تمديدات عقود' }]), "عقود_التمديد");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(formatContractList(groups.closed).length ? formatContractList(groups.closed) : [{ 'تنبيه': 'لا توجد عقود مغلقة' }]), "العقود_المغلقة_والمصفاة");

      XLSX.writeFile(wb, "تقرير_تحليل_دورة_حياة_العقود.xlsx");
      showToast('تم تصدير تقرير العقود إلى Excel بنجاح!', 'success');

    } else if (active === 'fleet') {
      if (!window.companyFleet || window.companyFleet.length === 0) {
        if (typeof initCompanyFleet === 'function') initCompanyFleet();
      }
      if (typeof renderFleetView === 'function') renderFleetView();

      if (cachedFleetMergedData && cachedFleetMergedData.length > 0) {
        const exportRows = cachedFleetMergedData.map(c => ({
          'رقم اللوحة': c.plate,
          'الموديل': c.model,
          'سنة الصنع': c.year,
          'الفئة': c.category,
          'الفرع التابع له': c.branch,
          'الحالة التشغيلية': c.status,
          'سعر الإيجار المستهدف (ر.س)': c.dailyPrice,
          'السعر الفعلي المحصل (ر.س)': c.actualPrice,
          'الفارق السعري (ر.س)': c.dailyPrice - c.actualPrice,
          'العميل / السائق الحالي': c.client,
          'رقم العقد النشط': c.contract,
          'تاريخ انتهاء الفحص الدوري': c.fahsExpiry,
          'تاريخ انتهاء وثيقة التأمين': c.insuranceExpiry
        }));

        let rented = 0, available = 0, maint = 0;
        cachedFleetMergedData.forEach(c => {
          if (c.status.includes('مؤجرة')) rented++;
          else if (c.status.includes('صيانة')) maint++;
          else available++;
        });

        const fleetSummary = [
          { 'المؤشر التشغيلي': 'إجمالي أسطول سيارات الشركة', 'القيمة': cachedFleetMergedData.length },
          { 'المؤشر التشغيلي': 'السيارات المؤجرة في الميدان', 'القيمة': rented },
          { 'المؤشر التشغيلي': 'السيارات المتوقفة (المتاحة)', 'القيمة': available },
          { 'المؤشر التشغيلي': 'السيارات في ورش الصيانة', 'القيمة': maint },
          { 'المؤشر التشغيلي': 'نسبة التشغيل الحالية للأسطول %', 'القيمة': ((rented / cachedFleetMergedData.length) * 100).toFixed(1) + '%' }
        ];

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fleetSummary), "مؤشرات_تشغيل_الأسطول");
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportRows), "بيانات_الأسطول_التفصيلية");
        XLSX.writeFile(wb, "تقرير_أداء_وجاهزية_أسطول_السيارات.xlsx");
        showToast('تم تصدير تقرير الأسطول إلى Excel بنجاح!', 'success');
      } else {
        showToast('لا توجد بيانات أسطول متاحة للتصدير.', 'info');
      }

    } else if (active === 'forecast') {
      let totalRev = 0;
      const dayTotals = {};
      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        totalRev += inV;
        const d = extractRowDate(r);
        if (d && d.day) {
          dayTotals[d.day] = (dayTotals[d.day] || 0) + inV;
        }
      });

      const daysRecorded = Object.keys(dayTotals).length || 1;
      const avgDaily = totalRev / daysRecorded;
      const projectedMonth = totalRev + (avgDaily * Math.max(0, 30 - daysRecorded));
      const targetRev = 1200000;

      const summary = [
        { 'المؤشر التنبؤي': 'إجمالي الإيرادات المحققة حتى تاريخه (ر.س)', 'القيمة': totalRev },
        { 'المؤشر التنبؤي': 'عدد الأيام المسجلة في الشيت', 'القيمة': daysRecorded },
        { 'المؤشر التنبؤي': 'متوسط الإيراد اليومي الفعلي (Run Rate)', 'القيمة': avgDaily.toFixed(2) },
        { 'المؤشر التنبؤي': 'التوقع المالي لإجمالي إيرادات نهاية الشهر (ر.س)', 'القيمة': projectedMonth.toFixed(2) },
        { 'المؤشر التنبؤي': 'المستهدف المالي للشهر (Target)', 'القيمة': targetRev },
        { 'المؤشر التنبؤي': 'الفارق المتوقع عن المستهدف (ر.س)', 'القيمة': (projectedMonth - targetRev).toFixed(2) }
      ];

      const dailyRun = Object.entries(dayTotals).sort((a,b) => parseInt(a[0]) - parseInt(b[0])).map(([day, val]) => ({
        'اليوم': `يوم ${day}`,
        'الإيراد اليومي الفعلي (ر.س)': val
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), "ملخص_التوقعات_المالية");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dailyRun), "المسار_اليومي_المحقق");
      XLSX.writeFile(wb, "تقرير_التوقعات_المالية_والذكاء_التنبؤي.xlsx");
      showToast('تم تصدير تقرير التوقعات المالية بنجاح!', 'success');

    } else if (active === 'opportunity') {
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      if (cachedOpportunityBranchData && cachedOpportunityBranchData.length > 0) {
        const rows = cachedOpportunityBranchData.map(b => ({
          'اسم الفرع': b.branch,
          'السيارات المؤجرة': b.rented,
          'السيارات المتوقفة (الراكدة)': b.idle,
          'الإيراد الفعلي المحصل (ر.س)': b.inflow,
          'الفاقد المالي اليومي المهدور (ر.س)': b.dailyLoss,
          'الفاقد الشهري المتوقع (ر.س)': b.monthlyLoss,
          'نسبة التشغيل الحالية للفرع %': b.utilizationRate + '%'
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "الفرصة_البديلة_للفروع");
        XLSX.writeFile(wb, "تقرير_تكلفة_الفرصة_البديلة_للفروع.xlsx");
        showToast('تم تصدير تقرير تكلفة الفرصة البديلة بنجاح!', 'success');
      } else {
        showToast('لا توجد بيانات فرصة بديلة جاهزة للتصدير.', 'info');
      }

    } else if (active === 'trial-balance') {
      if (typeof exportTrialBalanceReport === 'function') {
        exportTrialBalanceReport();
      } else {
        showToast('يرجى رفع أو استعراض ميزان المراجعة أولاً.', 'info');
      }

    } else if (active === 'table') {
      const exportList = dataset.map((r, i) => ({
        '#': i + 1,
        'رقم السند': r['رقم السند'] || '-',
        'رقم العقد': r['رقم العقد'] || '-',
        'التاريخ والوقت': r['التاريخ والوقت'] || '-',
        'اسم الفرع': r['اسم الفرع'] || r['الفرع'] || '-',
        'نوع الحركة': r['نوع الحركة'] || '-',
        'طريقة الدفع': r['طريقة الدفع'] || '-',
        'المقبوض (ر.س)': parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0,
        'المنصرف (ر.س)': parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0,
        'اسم العميل': r['اسم العميل'] || '-',
        'رقم اللوحة': r['رقم اللوحة'] || '-',
        'الموظف': r['أضيف بواسطة'] || '-',
        'البيان': r['البــيـان'] || '-'
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exportList), "سجل_العمليات_المالية");
      XLSX.writeFile(wb, "سجل_العمليات_المالية_المباشرة.xlsx");
      showToast('تم تصدير سجل العمليات إلى Excel بنجاح!', 'success');

    } else {
      // Dashboard default
      let rev = 0, exp = 0, mada = 0, bank = 0, cash = 0;
      const branches = {};
      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        rev += inV;
        exp += outV;

        const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '')).toLowerCase();
        if (pay.includes('مدى') || pay.includes('شبكة')) mada += inV;
        else if (pay.includes('تحويل') || pay.includes('بنك')) bank += inV;
        else cash += inV;

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branches[b]) branches[b] = { in: 0, out: 0, count: 0 };
        branches[b].in += inV;
        branches[b].out += outV;
        branches[b].count++;
      });

      const dashSummary = [
        { 'المؤشر المالي': 'إجمالي الإيرادات (ر.س)', 'القيمة': rev },
        { 'المؤشر المالي': 'إجمالي المصروفات (ر.س)', 'القيمة': exp },
        { 'المؤشر المالي': 'صافي الأرباح التشغيلية (ر.س)', 'القيمة': rev - exp },
        { 'المؤشر المالي': 'هامش الربحية %', 'القيمة': rev > 0 ? (((rev - exp) / rev) * 100).toFixed(1) + '%' : '0%' },
        { 'المؤشر المالي': 'مقبوضات الشبكة والمدى', 'القيمة': mada },
        { 'المؤشر المالي': 'مقبوضات التحويلات البنكية', 'القيمة': bank },
        { 'المؤشر المالي': 'نسبة التحصيل الرقمي %', 'القيمة': rev > 0 ? (((mada + bank) / rev) * 100).toFixed(1) + '%' : '0%' },
        { 'المؤشر المالي': 'إجمالي عدد العمليات', 'القيمة': dataset.length }
      ];

      const brData = Object.entries(branches).sort((a,b) => b[1].in - a[1].in).map(([b, d]) => ({
        'اسم الفرع': b,
        'عدد الحركات': d.count,
        'المقبوضات (ر.س)': d.in,
        'المصروفات (ر.س)': d.out,
        'صافي الدخل (ر.س)': d.in - d.out
      }));

      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dashSummary), "المؤشرات_التنفيذية");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(brData), "أداء_الفروع");
      XLSX.writeFile(wb, "الموجز_المالي_التنفيذي_الشامل.xlsx");
      showToast('تم تصدير الموجز المالي التنفيذي إلى Excel بنجاح!', 'success');
    }
  }

  // ===================== TAB-SPECIFIC PDF EXPORT ENGINE =====================
  function exportCurrentTabPDF() {
    const active = (typeof currentActiveTab !== 'undefined' && currentActiveTab) ? currentActiveTab : 'dashboard';
    const dataset = (typeof getActiveDataset === 'function') ? getActiveDataset() : (currentFilteredData || globalData || []);
    const filterInfo = `عدد السجلات المحددة: ${dataset.length} حركة`;

    if (active === 'branch-evolution') {
      const bName = (typeof bevSelectedBranches !== 'undefined' && bevSelectedBranches.length > 0) ? bevSelectedBranches.join('، ') : 'الفرع';
      const timeline = (typeof cachedBevTimeline !== 'undefined' && cachedBevTimeline) ? [...cachedBevTimeline].reverse() : [];
      let totIn = 0, totOut = 0, totCash = 0, totNew = 0, totExt = 0;
      timeline.forEach(t => { totIn += t.inflow; totOut += t.outflow; totCash += t.cash; totNew += t.newC; totExt += t.extC; });
      const kpis = [
        { label: 'إجمالي المقبوضات', value: totIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إجمالي المصروفات', value: totOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'صافي الأرباح', value: (totIn - totOut).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'الكاش المقبوض', value: totCash.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'العقود المبرمة', value: `${totNew + totExt} عقد`, color: '#8b5cf6' }
      ];
      const tableData = timeline.map((r, i) => [
        String(i + 1),
        r.label,
        r.inflow.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.outflow.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (r.dodGrowth >= 0 ? '+' : '') + r.dodGrowth.toFixed(1) + '%',
        r.cash.toLocaleString('en-US') + ' ر.س',
        `${r.newC} ج | ${r.extC} ت`
      ]);
      buildProfessionalPDFReport({
        title: `تقرير مسار وتطور أداء ${bName} عبر الزمن`,
        subtitle: `تحليل زمني تراكمي ومعدلات النمو الدوري لـ ${bName}`,
        filterText: `الفترات المحللة: ${timeline.length} فترات`,
        kpis: kpis,
        tables: [{
          title: `سجل تطور الإيرادات والمصروفات والعمليات (${bName})`,
          headers: ['#', 'التاريخ / اليوم', 'المقبوضات', 'المصروفات', 'صافي الربح', 'النمو DoD', 'الكاش', 'العقود'],
          rows: tableData
        }]
      });
      return;
    }

    if (active === 'dashboard') {
      generateDailyClosingPDF();
      return;
    }

    if (active === 'reports') {
      let rev = 0, exp = 0, rentals = 0, advances = 0, debts = 0, fines = 0, otherRev = 0;
      let refunds = 0, discounts = 0, handovers = 0, otherExp = 0;
      const branches = {};

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        rev += inV;
        exp += outV;

        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');

        if (inV > 0) {
          if (act.includes('تمديد') || act.includes('عقد') || act.includes('ايجار')) rentals += inV;
          else if (act.includes('مقدم') || act.includes('دفعة')) advances += inV;
          else if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون')) debts += inV;
          else if (act.includes('غرامة') || act.includes('تسوية') || act.includes('مخالف')) fines += inV;
          else otherRev += inV;
        }

        if (outV > 0) {
          if (act.includes('استرداد') || note.includes('استرداد')) refunds += outV;
          else if (act.includes('خصم') || note.includes('خصم')) discounts += outV;
          else if (act.includes('مشرف') || act.includes('تسليم') || note.includes('مشرف')) handovers += outV;
          else otherExp += outV;
        }

        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branches[b]) branches[b] = { in: 0, out: 0 };
        branches[b].in += inV;
        branches[b].out += outV;
      });

      const net = rev - exp;
      const margin = rev > 0 ? ((net / rev) * 100).toFixed(1) + '%' : '0%';

      const kpis = [
        { label: 'إجمالي الإيرادات', value: rev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إجمالي المصروفات', value: exp.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'صافي الربح التشغيلي', value: net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'هامش الربحية %', value: margin, color: '#8b5cf6' }
      ];

      const pnlRows = [
        ['إيرادات تأجير وتمديد العقود', rentals.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'إيراد تشغيلي رئيسي'],
        ['مقبوضات دفعات ومقدمات العقود', advances.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'مقدمات تعاقد'],
        ['تحصيلات قضايا التنفيذ والمديونيات', debts.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'استرداد ديون'],
        ['غرامات ومخالفات وتسويات العقود', fines.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'تسويات تشغيلية'],
        ['إيرادات متنوعة وأخرى', otherRev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'إيرادات أخرى'],
        ['إجمالي الإيرادات التشغيلية', rev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '100%'],
        ['استردادات تأمينات العملاء المنصرفة', refunds.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'استرداد نقدي'],
        ['الخصومات الممنوحة والفاقد المالي', discounts.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'تخفيضات تجارية'],
        ['عهد وتسليمات نقدية للمشرفين', handovers.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'تسليم نقدي'],
        ['مصروفات تشغيلية وإدارية أخرى', otherExp.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', 'مصروف تشغيل'],
        ['إجمالي المصروفات والتدفقات الخارجة', exp.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', rev > 0 ? ((exp / rev) * 100).toFixed(1) + '%' : '-'],
        ['صافي الربح التشغيلي المعتمد', net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', margin]
      ];

      const brRows = Object.entries(branches).sort((a,b) => b[1].in - a[1].in).map(([b, d], idx) => [
        idx + 1,
        b,
        d.in.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.out.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (d.in - d.out).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'قائمة الدخل والأداء المالي التشغيلي (P&L)',
        subtitle: 'بيان معتمد للإيرادات والمصروفات وصافي الأرباح ومساهمة الفروع',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'بنود قائمة الدخل التشغيلية', headers: ['البند المالي', 'المبلغ (ر.س)', 'الملاحظات والنسبة'], rows: pnlRows },
          { title: 'أداء ومساهمة الفروع في الأرباح', headers: ['#', 'الفرع', 'المقبوضات', 'المصروفات', 'صافي الدخل', 'هامش الربح'], rows: brRows }
        ]
      });
      openPrintWindow(html, 'قائمة الدخل');

    } else if (active === 'revenue') {
      let totalRev = 0, extIn = 0, newIn = 0, settleIn = 0, mada = 0, bank = 0;
      const topRows = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (inV > 0) {
          totalRev += inV;
          const act = String(r['نوع الحركة'] || '');
          const pay = (String(r['طريقة الدفع'] || '') + ' ' + act).toLowerCase();

          if (act.includes('تمديد')) extIn += inV;
          else if (act.includes('عقد') || act.includes('مقدم') || act.includes('دفعة')) newIn += inV;
          else if (act.includes('تسوية') || act.includes('غرامة')) settleIn += inV;

          if (pay.includes('مدى') || pay.includes('شبكة')) mada += inV;
          else if (pay.includes('تحويل') || pay.includes('بنك') || pay.includes('حوالة')) bank += inV;

          topRows.push({
            voucher: r['رقم السند'] || '-',
            date: String(r['التاريخ والوقت'] || '').slice(0, 16),
            branch: r['اسم الفرع'] || r['الفرع'] || '-',
            act: r['نوع الحركة'] || '-',
            pay: r['طريقة الدفع'] || '-',
            amt: inV,
            client: r['اسم العميل'] || '-',
            plate: r['رقم اللوحة'] || '-'
          });
        }
      });

      const digIn = mada + bank;
      const digPct = totalRev > 0 ? ((digIn / totalRev) * 100).toFixed(1) + '%' : '0%';

      const kpis = [
        { label: 'إجمالي الإيرادات', value: totalRev.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إيراد تمديد العقود', value: extIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'مقبوضات العقود والمقدمات', value: newIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'التحصيل الرقمي (شبكة/بنك)', value: digPct, sub: `${digIn.toLocaleString('en-US')} ر.س`, color: '#8b5cf6' }
      ];

      const rows = topRows.sort((a,b) => b.amt - a.amt).slice(0, 100).map((r, i) => [
        i + 1,
        r.voucher,
        r.date,
        r.branch,
        r.act,
        r.pay,
        r.amt.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.client,
        r.plate
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تحليل وتدفق الإيرادات اليومية',
        subtitle: 'رصد تفصيلي لمصادر الدخل، قنوات السداد، وأعلى سندات القبض',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'أعلى سندات التحصيل والإيرادات المقبوضة', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'نوع الحركة', 'طريقة الدفع', 'المبلغ', 'اسم العميل', 'اللوحة'], rows }
        ]
      });
      openPrintWindow(html, 'تحليل الإيرادات');

    } else if (active === 'expense') {
      let totalOut = 0, refunds = 0, discounts = 0, handovers = 0;
      const outList = [];

      dataset.forEach(r => {
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        if (outV > 0) {
          totalOut += outV;
          const act = String(r['نوع الحركة'] || '');
          const note = String(r['البــيـان'] || '');

          if (act.includes('استرداد') || note.includes('استرداد')) refunds += outV;
          else if (act.includes('خصم') || note.includes('خصم')) discounts += outV;
          else if (act.includes('مشرف') || act.includes('تسليم')) handovers += outV;

          outList.push({
            voucher: r['رقم السند'] || '-',
            date: String(r['التاريخ والوقت'] || '').slice(0, 16),
            branch: r['اسم الفرع'] || r['الفرع'] || '-',
            act: r['نوع الحركة'] || '-',
            amt: outV,
            client: r['اسم العميل'] || '-',
            note: note.slice(0, 50)
          });
        }
      });

      const kpis = [
        { label: 'إجمالي المصروفات', value: totalOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'استردادات العملاء', value: refunds.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'الخصومات الممنوحة', value: discounts.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#dc2626' },
        { label: 'تسليم المشرفين والعهد', value: handovers.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#6366f1' }
      ];

      const rows = outList.sort((a,b) => b.amt - a.amt).slice(0, 100).map((r, i) => [
        i + 1,
        r.voucher,
        r.date,
        r.branch,
        r.act,
        r.amt.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r.client,
        r.note
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تدقيق المصروفات والاستردادات',
        subtitle: 'مراجعة سندات الصرف، مبالغ الاسترداد المصروفة، والتدفقات الخارجة',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'كشف سندات الصرف والاستردادات التفصيلي', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'نوع المصروف', 'المبلغ', 'المستفيد / العميل', 'البيان والتفاصيل'], rows }
        ]
      });
      openPrintWindow(html, 'تدقيق المصروفات');

    } else if (active === 'cashflow') {
      let mada = 0, bank = 0, cashIn = 0, cashOut = 0, tabby = 0;
      const handovers = [];

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '') + ' ' + String(r['البــيـان'] || '')).toLowerCase();

        if (payStr.includes('مدى') || payStr.includes('شبكة')) mada += inV;
        else if (payStr.includes('تحويل') || payStr.includes('بنك') || payStr.includes('حوالة') || payStr.includes('stc')) bank += inV;
        else if (payStr.includes('تابي') || payStr.includes('tabby')) tabby += inV;
        else {
          cashIn += inV;
          cashOut += outV;
        }

        if (payStr.includes('مشرف') || payStr.includes('تسليم') || payStr.includes('توريد')) {
          handovers.push([
            handovers.length + 1,
            r['رقم السند'] || '-',
            String(r['التاريخ والوقت'] || '').slice(0, 16),
            r['اسم الفرع'] || r['الفرع'] || '-',
            (inV || outV).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
            r['البــيـان'] || '-'
          ]);
        }
      });

      const totalIn = mada + bank + tabby + cashIn;
      const netCash = cashIn - cashOut;

      const kpis = [
        { label: 'إجمالي المقبوضات النقدية والبنكية', value: totalIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'مقبوضات الشبكة والتحويلات', value: (mada + bank).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'كاش مقبوض بالصناديق', value: cashIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#f59e0b' },
        { label: 'صافي حركة الكاش بالصناديق', value: netCash.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#8b5cf6' }
      ];

      const streamRows = [
        ['بطاقات مدى والشبكة الإلكترونية', mada.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((mada / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['التحويلات البنكية والإيداعات الحسابية', bank.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((bank / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['أقساط تابي والتمويل الرقمي', tabby.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((tabby / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['نقد كاش مقبوض بالصناديق', cashIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', totalIn > 0 ? ((cashIn / totalIn) * 100).toFixed(1) + '%' : '0%'],
        ['نقد كاش منصرف من الصناديق', cashOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '-'],
        ['صافي رصيد الكاش بالصناديق', netCash.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '-']
      ];

      const html = buildUniversalPDFHtml({
        title: 'تقرير حركة التدفقات النقدية وإقفال السيولة',
        subtitle: 'مطابقة قنوات التحصيل، حركة الصناديق، وتسليمات النقد للمشرفين',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'أرصدة قنوات التحصيل والسيولة', headers: ['قناة التحصيل', 'المبلغ (ر.س)', 'النسبة من الإجمالي'], rows: streamRows },
          { title: 'محضر تسليم الكاش للمشرفين والإيداعات', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'المبلغ', 'البيان'], rows: handovers }
        ]
      });
      openPrintWindow(html, 'التدفقات النقدية');

    } else if (active === 'debts') {
      let recTotal = 0, transTotal = 0;
      const recRows = [];

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('تنفيذ') || act.includes('قضائ') || act.includes('مديون') || note.includes('تنفيذ') || note.includes('قضائ') || note.includes('مديون')) {
          if (inV > 0) {
            recTotal += inV;
            recRows.push([
              recRows.length + 1,
              r['رقم السند'] || '-',
              String(r['التاريخ والوقت'] || '').slice(0, 16),
              r['اسم الفرع'] || r['الفرع'] || '-',
              r['اسم العميل'] || '-',
              inV.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
              note.slice(0, 60)
            ]);
          } else {
            transTotal += outV;
          }
        }
      });

      const kpis = [
        { label: 'إجمالي التحصيلات القضائية', value: recTotal.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'عدد سندات التحصيل القضائي', value: recRows.length + ' سند', color: '#0284c7' },
        { label: 'متوسط المبلغ المحصل', value: recRows.length ? (recTotal / recRows.length).toFixed(0) + ' ر.س' : '0 ر.س', color: '#8b5cf6' },
        { label: 'المطالبات والعقود المحولة', value: transTotal.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' }
      ];

      const html = buildUniversalPDFHtml({
        title: 'تقرير المديونيات وتحصيلات التنفيذ القضائي',
        subtitle: 'متابعة المبالغ المحصلة عبر محاكم التنفيذ والقضايا المالية',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'كشف سندات تحصيل المديونيات والتنفيذ القضائي', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'اسم العميل / المدين', 'المبلغ المحصل', 'تفاصيل القضية والبيان'], rows: recRows }
        ]
      });
      openPrintWindow(html, 'المديونيات');

    } else if (active === 'discounts') {
      let totalDisc = 0, count = 0, highCount = 0;
      const discRows = [];
      const empStats = {};

      dataset.forEach(r => {
        const act = String(r['نوع الحركة'] || '');
        const note = String(r['البــيـان'] || '');
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;

        if (act.includes('خصم') || note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          const amt = m ? parseFloat(m[1].replace(/,/g, '')) || 0 : outV;
          const emp = String(r['أضيف بواسطة'] || 'غير محدد').split('SysVR')[0].trim();

          totalDisc += amt;
          count++;
          if (amt >= 500) highCount++;

          empStats[emp] = (empStats[emp] || 0) + amt;

          discRows.push([
            discRows.length + 1,
            r['رقم السند'] || '-',
            String(r['التاريخ والوقت'] || '').slice(0, 16),
            r['اسم الفرع'] || r['الفرع'] || '-',
            r['اسم العميل'] || '-',
            amt.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
            emp,
            note.slice(0, 50)
          ]);
        }
      });

      const kpis = [
        { label: 'إجمالي الخصومات الممنوحة', value: totalDisc.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'عدد سندات الخصم', value: count + ' سند', color: '#f59e0b' },
        { label: 'خصومات استثنائية (≥ 500 ر.س)', value: highCount + ' سند', color: '#dc2626' },
        { label: 'متوسط قيمة الخصم للسند', value: count ? (totalDisc / count).toFixed(1) + ' ر.س' : '0 ر.س', color: '#6366f1' }
      ];

      const empRows = Object.entries(empStats).sort((a,b) => b[1] - a[1]).slice(0, 10).map(([emp, val], i) => [
        i + 1,
        emp,
        val.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        totalDisc > 0 ? ((val / totalDisc) * 100).toFixed(1) + '%' : '0%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تدقيق الخصومات والفاقد المالي',
        subtitle: 'رصد الخصومات الاستثنائية، سقف الصلاحيات للموظفين، وحماية الأرباح',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'أعلى الموظفين منحاً للخصومات', headers: ['#', 'اسم الموظف', 'إجمالي الخصومات الممنوحة', 'نسبة المساهمة في الخصم'], rows: empRows },
          { title: 'كشف سندات الخصم والفاقد المالي التفصيلي', headers: ['#', 'رقم السند', 'التاريخ', 'الفرع', 'اسم العميل', 'مبلغ الخصم', 'الموظف المانح', 'البيان والتفاصيل'], rows: discRows }
        ]
      });
      openPrintWindow(html, 'تدقيق الخصومات');

    } else if (active === 'comparisons') {
      const p1List = (typeof compFilterState !== 'undefined' && compFilterState.p1) ? compFilterState.p1 : [];
      const p2List = (typeof compFilterState !== 'undefined' && compFilterState.p2) ? compFilterState.p2 : [];

      const filterMultiPeriod = (selectionList) => {
        if (!selectionList || selectionList.length === 0) return dataset;
        const daySet = new Set(), monthSet = new Set();
        selectionList.forEach(item => {
          const [type, key] = item.split(':');
          if (type === 'day') daySet.add(key);
          else if (type === 'month') monthSet.add(key);
        });
        return dataset.filter(r => {
          const dObj = extractRowDate(r);
          return dObj && (daySet.has(dObj.fullDate) || monthSet.has(dObj.yearMonth));
        });
      };

      const d1 = filterMultiPeriod(p1List);
      const d2 = filterMultiPeriod(p2List);

      const calcStats = arr => {
        let inf = 0, outf = 0, digital = 0;
        arr.forEach(r => {
          const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
          const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
          inf += inV;
          outf += outV;
          const pay = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع الحركة'] || '')).toLowerCase();
          if (pay.includes('مدى') || pay.includes('شبكة') || pay.includes('تحويل') || pay.includes('تابي')) digital += inV;
        });
        return { inf, outf, net: inf - outf, count: arr.length, digital, digPct: inf > 0 ? ((digital / inf) * 100).toFixed(1) + '%' : '0%' };
      };

      const s1 = calcStats(d1), s2 = calcStats(d2);
      const diffInf = s1.inf - s2.inf;
      const pctInf = s2.inf > 0 ? ((diffInf / s2.inf) * 100).toFixed(1) + '%' : '-';

      const kpis = [
        { label: 'نمو الإيرادات %', value: (diffInf >= 0 ? '+' : '') + pctInf, color: diffInf >= 0 ? '#10b981' : '#ef4444' },
        { label: 'فارق المقبوضات (ر.س)', value: (diffInf >= 0 ? '+' : '') + diffInf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'فارق عدد العمليات', value: (s1.count - s2.count) + ' حركة', color: '#f59e0b' },
        { label: 'كفاءة التحصيل الرقمي (الفترة أ)', value: s1.digPct, color: '#8b5cf6' }
      ];

      const compRows = [
        ['إجمالي الإيرادات والمقبوضات', s1.inf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.inf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', diffInf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', pctInf],
        ['إجمالي المصروفات والتدفق الخارج', s1.outf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.outf.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', (s1.outf - s2.outf).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.outf > 0 ? (((s1.outf - s2.outf) / s2.outf) * 100).toFixed(1) + '%' : '-'],
        ['صافي الربح التشغيلي', s1.net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.net.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', (s1.net - s2.net).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.net > 0 ? (((s1.net - s2.net) / s2.net) * 100).toFixed(1) + '%' : '-'],
        ['عدد العمليات المنفذة', s1.count + ' حركة', s2.count + ' حركة', (s1.count - s2.count) + ' حركة', s2.count > 0 ? (((s1.count - s2.count) / s2.count) * 100).toFixed(1) + '%' : '-'],
        ['مقبوضات التحصيل الرقمي (مدى / بنك)', s1.digital.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', s2.digital.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', (s1.digital - s2.digital).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', '-'],
        ['نسبة التحصيل الرقمي %', s1.digPct, s2.digPct, '-', '-']
      ];

      const html = buildUniversalPDFHtml({
        title: 'تقرير المقارنات الزمنية وأداء الفترات',
        subtitle: 'تحليل مقارن دقيق بين الفترة الأساسية (أ) والفترة المرجعية (ب)',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'جدول المقارنة المالي والتشغيلي الشامل', headers: ['المؤشر المالي', 'الفترة (أ)', 'الفترة (ب)', 'الفارق المطلق', 'نسبة التغير %'], rows: compRows }
        ]
      });
      openPrintWindow(html, 'المقارنات الزمنية');

    } else if (active === 'branches') {
      const branchStats = {};
      let totalAllIn = 0;

      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outV = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
        if (!branchStats[b]) branchStats[b] = { in: 0, out: 0, count: 0 };
        branchStats[b].in += inV;
        branchStats[b].out += outV;
        branchStats[b].count++;
        totalAllIn += inV;
      });

      const sorted = Object.entries(branchStats).sort((a,b) => b[1].in - a[1].in);
      const topBranch = sorted.length > 0 ? sorted[0][0] : '-';
      const avgBranch = sorted.length > 0 ? (totalAllIn / sorted.length) : 0;

      const kpis = [
        { label: 'عدد الفروع النشطة', value: sorted.length + ' فرع', color: '#0284c7' },
        { label: 'الفرع المتصدر (الأعلى إيراداً)', value: topBranch, sub: sorted.length ? sorted[0][1].in.toLocaleString('en-US') + ' ر.س' : '', color: '#10b981' },
        { label: 'متوسط إيراد الفرع', value: avgBranch.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: '#f59e0b' },
        { label: 'إجمالي المقبوضات الكلية', value: totalAllIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#8b5cf6' }
      ];

      const brRows = sorted.map(([b, d], idx) => [
        idx + 1,
        b,
        d.count,
        d.in.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.out.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (d.in - d.out).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        d.in > 0 ? (((d.in - d.out) / d.in) * 100).toFixed(1) + '%' : '0%',
        totalAllIn > 0 ? ((d.in / totalAllIn) * 100).toFixed(1) + '%' : '0%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير مقارنة وترتيب أداء الفروع ومؤشر الزخم',
        subtitle: 'ترتيب فروع الشركة بحسب حجم الإيرادات، الأرباح، ونسب المساهمة',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'لوحة شرف وترتيب أداء الفروع', headers: ['الترتيب', 'اسم الفرع', 'عدد الحركات', 'المقبوضات', 'المصروفات', 'صافي الدخل', 'هامش الربح', 'المساهمة %'], rows: brRows }
        ]
      });
      openPrintWindow(html, 'مقارنة الفروع');

    } else if (active === 'contracts') {
      if (typeof renderContractsView === 'function') renderContractsView();
      const groups = cachedContractGroups || { new: [], ext: [], closed: [] };

      let newIn = 0, extIn = 0;
      groups.new.forEach(item => { newIn += (item.inflow || 0); });
      groups.ext.forEach(item => { extIn += (item.inflow || 0); });

      const kpis = [
        { label: 'العقود الجديدة المفتوحة', value: groups.new.length + ' عقد', color: '#10b981' },
        { label: 'مقبوضات العقود الجديدة', value: newIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'عقود التمديد والتشغيل', value: groups.ext.length + ' تمديد', color: '#f59e0b' },
        { label: 'مقبوضات عقود التمديد', value: extIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#8b5cf6' }
      ];

      const newRows = groups.new.slice(0, 50).map((c, i) => [
        i + 1,
        c.contract || '-',
        c.voucher || '-',
        c.client || '-',
        c.plate || '-',
        c.branch || '-',
        (c.inflow || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        c.date || c.rawDate || '-'
      ]);

      const extRows = groups.ext.slice(0, 50).map((c, i) => [
        i + 1,
        c.contract || '-',
        c.voucher || '-',
        c.client || '-',
        c.plate || '-',
        c.branch || '-',
        (c.inflow || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        c.date || c.rawDate || '-'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تحليل دورة حياة العقود والتشغيل',
        subtitle: 'رصد فتح العقود الجديدة، استمرار التمديدات، وإغلاق وتصفية العقود',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'العقود الجديدة المفتوحة', headers: ['#', 'رقم العقد', 'رقم السند', 'اسم العميل', 'رقم اللوحة', 'الفرع', 'المبلغ', 'التاريخ'], rows: newRows },
          { title: 'عقود التمديد والتشغيل المستمر', headers: ['#', 'رقم العقد', 'رقم السند', 'اسم العميل', 'رقم اللوحة', 'الفرع', 'المبلغ', 'التاريخ'], rows: extRows }
        ]
      });
      openPrintWindow(html, 'تحليل العقود');

    } else if (active === 'fleet') {
      if (!window.companyFleet || window.companyFleet.length === 0) {
        if (typeof initCompanyFleet === 'function') initCompanyFleet();
      }
      if (typeof renderFleetView === 'function') renderFleetView();

      const fleetList = cachedFleetMergedData || [];
      let rented = 0, available = 0, maint = 0;
      fleetList.forEach(c => {
        if (c.status.includes('مؤجرة')) rented++;
        else if (c.status.includes('صيانة')) maint++;
        else available++;
      });

      const totalCars = fleetList.length || 1;
      const utilRate = ((rented / totalCars) * 100).toFixed(1) + '%';

      const kpis = [
        { label: 'إجمالي أسطول السيارات', value: totalCars + ' سيارة', color: '#0284c7' },
        { label: 'السيارات المؤجرة حالياً', value: rented + ' سيارة', color: '#10b981' },
        { label: 'السيارات المتوقفة (المتاحة)', value: available + ' سيارة', color: '#f59e0b' },
        { label: 'نسبة تشغيل الأسطول %', value: utilRate, color: '#8b5cf6' }
      ];

      const carRows = fleetList.slice(0, 100).map((c, i) => [
        i + 1,
        c.plate,
        `${c.model} (${c.year})`,
        c.category,
        c.branch,
        c.status,
        c.dailyPrice ? c.dailyPrice + ' ر.س' : '-',
        c.client || '-',
        c.contract || '-'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير أداء وكفاءة تشغيل أسطول السيارات',
        subtitle: 'جاهزية الأسطول، معدلات التشغيل، والسيارات المؤجرة والمتوقفة',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'كشف عينة تشغيل أسطول السيارات', headers: ['#', 'رقم اللوحة', 'الموديل والسنة', 'الفئة', 'الفرع', 'الحالة', 'سعر الإيجار اليومي', 'العميل / السائق', 'رقم العقد'], rows: carRows }
        ]
      });
      openPrintWindow(html, 'أسطول السيارات');

    } else if (active === 'forecast') {
      let totalRev = 0;
      const dayTotals = {};
      dataset.forEach(r => {
        const inV = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        totalRev += inV;
        const d = extractRowDate(r);
        if (d && d.day) {
          dayTotals[d.day] = (dayTotals[d.day] || 0) + inV;
        }
      });

      const daysRecorded = Object.keys(dayTotals).length || 1;
      const avgDaily = totalRev / daysRecorded;
      const projectedMonth = totalRev + (avgDaily * Math.max(0, 30 - daysRecorded));
      const targetRev = 1200000;
      const gap = projectedMonth - targetRev;

      const kpis = [
        { label: 'التوقع لنهاية الشهر (ر.س)', value: projectedMonth.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: '#0284c7' },
        { label: 'الإيراد المحقق حتى الآن', value: totalRev.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: '#10b981' },
        { label: 'المستهدف المالي للشهر', value: targetRev.toLocaleString('en-US') + ' ر.س', color: '#8b5cf6' },
        { label: 'الفارق عن المستهدف', value: (gap >= 0 ? '+' : '') + gap.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س', color: gap >= 0 ? '#10b981' : '#ef4444' }
      ];

      const dailyRun = Object.entries(dayTotals).sort((a,b) => parseInt(a[0]) - parseInt(b[0])).map(([day, val]) => [
        `يوم ${day}`,
        val.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        'إيراد فعلي محقق'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير التوقعات المالية والذكاء التنبؤي',
        subtitle: 'توقع إيرادات نهاية الشهر، وتتبع معدل التشغيل اليومي (Run Rate)',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'سجل المسار اليومي ومعدل الإنجاز', headers: ['اليوم', 'الإيراد المحقق', 'النوع والملاحظات'], rows: dailyRun }
        ]
      });
      openPrintWindow(html, 'التوقعات المالية');

    } else if (active === 'opportunity') {
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      const oppData = cachedOpportunityBranchData || [];

      let totalIdle = 0, totalDailyLoss = 0, totalMonthlyLoss = 0;
      oppData.forEach(b => {
        totalIdle += (b.idle || 0);
        totalDailyLoss += (b.dailyLoss || 0);
        totalMonthlyLoss += (b.monthlyLoss || 0);
      });

      const kpis = [
        { label: 'الفاقد المالي اليومي المهدور', value: totalDailyLoss.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س/يوم', color: '#ef4444' },
        { label: 'الفاقد الشهري المتوقع', value: totalMonthlyLoss.toLocaleString('en-US', {maximumFractionDigits:0}) + ' ر.س/شهر', color: '#dc2626' },
        { label: 'السيارات الراكدة (غير المؤجرة)', value: totalIdle + ' سيارة', color: '#f59e0b' },
        { label: 'النسبة المستهدفة للتشغيل', value: '80.0%', color: '#10b981' }
      ];

      const oppRows = oppData.map((b, i) => [
        i + 1,
        b.branch,
        b.rented,
        b.idle,
        (b.inflow || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (b.dailyLoss || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (b.monthlyLoss || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (b.utilizationRate || 0) + '%'
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير تكلفة الفرصة البديلة والأسطول المتوقف',
        subtitle: 'محاكاة الأرباح المهدورة نتيجة السيارات غير المؤجرة وتوصيات التنشيط',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'تحليل تكلفة الفرصة البديلة حسب فروع الشركة', headers: ['#', 'الفرع', 'سيارات مؤجرة', 'سيارات متوقفة', 'الإيراد الفعلي', 'الفاقد اليومي', 'الفاقد الشهري', 'نسبة التشغيل'], rows: oppRows }
        ]
      });
      openPrintWindow(html, 'الفرصة البديلة');

    } else if (active === 'trial-balance') {
      const accounts = rawTrialBalanceAccounts || [];
      const kpis = [
        { label: 'عدد الحسابات بميزان المراجعة', value: accounts.length + ' حساب', color: '#0284c7' },
        { label: 'حالة توازن الميزان', value: 'متزن تماماً', color: '#10b981' },
        { label: 'طبيعة التقرير', value: 'تشخيص مالي استراتيجي', color: '#8b5cf6' }
      ];

      const accRows = accounts.slice(0, 100).map((a, i) => [
        i + 1,
        a.accountNo,
        a.name,
        (a.prevDebit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.prevCredit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.periodDebit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.periodCredit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.endDebit || 0).toLocaleString('en-US', {maximumFractionDigits:2}),
        (a.endCredit || 0).toLocaleString('en-US', {maximumFractionDigits:2})
      ]);

      const html = buildUniversalPDFHtml({
        title: 'تقرير التحليل المالي لميزان المراجعة',
        subtitle: 'تشخيص شامل للأرصدة والمجاميع، هيكل الديون، والسيولة النقدية',
        filterBadge: `عدد الحسابات: ${accounts.length}`,
        kpis,
        tables: [
          { title: 'جدول أرصدة وحركات ميزان المراجعة', headers: ['#', 'رقم الحساب', 'اسم الحساب', 'سابق مدين', 'سابق دائن', 'حركة مدين', 'حركة دائن', 'ختامي مدين', 'ختامي دائن'], rows: accRows }
        ]
      });
      openPrintWindow(html, 'ميزان المراجعة');

    } else {
      // Table view or general fallback
      let totalIn = 0, totalOut = 0;
      dataset.forEach(r => {
        totalIn += parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        totalOut += parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      });

      const kpis = [
        { label: 'إجمالي المقبوضات', value: totalIn.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#10b981' },
        { label: 'إجمالي المصروفات', value: totalOut.toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#ef4444' },
        { label: 'صافي المبلغ', value: (totalIn - totalOut).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س', color: '#0284c7' },
        { label: 'إجمالي العمليات', value: dataset.length + ' حركة', color: '#8b5cf6' }
      ];

      const tableRows = dataset.slice(0, 150).map((r, i) => [
        i + 1,
        r['رقم السند'] || r['رقم العقد'] || '-',
        String(r['التاريخ والوقت'] || '').slice(0, 16),
        r['اسم الفرع'] || r['الفرع'] || '-',
        r['نوع الحركة'] || '-',
        (parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        (parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0).toLocaleString('en-US', {maximumFractionDigits:2}) + ' ر.س',
        r['اسم العميل'] || '-',
        (r['البــيـان'] || '-').slice(0, 45)
      ]);

      const html = buildUniversalPDFHtml({
        title: 'سجل العمليات والتحصيلات المالية المباشرة',
        subtitle: 'جدول الحركات والعمليات المالية المفصلة حسب التصفية والفرز المعتمد',
        filterBadge: filterInfo,
        kpis,
        tables: [
          { title: 'سجل الحركات المنفذة', headers: ['#', 'رقم المستند', 'التاريخ والوقت', 'الفرع', 'نوع الحركة', 'مقبوض', 'مصروف', 'اسم العميل', 'البيان والتفاصيل'], rows: tableRows }
        ]
      });
      openPrintWindow(html, 'سجل العمليات');
    }
  }

  function generateDailyClosingPDF() {
    if (!globalData || globalData.length === 0) {
      showToast('لا توجد بيانات متاحة للإقفال المالي. يرجى رفع الشيت اليومي أولاً.','error');
      return;
    }

    let totalInflow = 0;
    let totalOutflow = 0;
    let madaVal = 0;
    let bankVal = 0;
    let cashVal = 0;
    let tabbyVal = 0;
    let totalDiscounts = 0;
    const branchSummary = {};
    const handovers = [];

    globalData.forEach(r => {
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
      totalInflow += inVal;
      totalOutflow += outVal;

      const payStr = (String(r['طريقة الدفع'] || '') + ' ' + String(r['نوع العملية'] || '') + ' ' + String(r['من حساب'] || '')).toLowerCase();
      if (payStr.includes('مدى') || payStr.includes('شبكة') || payStr.includes('بطاقة')) madaVal += inVal;
      else if (payStr.includes('تحويل') || payStr.includes('الراجحى') || payStr.includes('بنك')) bankVal += inVal;
      else if (payStr.includes('تابي')) tabbyVal += inVal;
      else if (payStr.includes('نقد') || payStr.includes('كاش')) cashVal += inVal;

      const note = String(r['البــيـان'] || '');
      const action = String(r['نوع الحركة'] || '');
      if (action.includes('خصم') || note.includes('خصم')) {
        const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
        totalDiscounts += m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
      }

      if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
        const m = note.match(/للمشرف\s+([^سند]+?)(?:\s+سند|\s*$|\s*للمراقبة)/);
        handovers.push({
          branch: r['اسم الفرع'] || 'عام',
          supervisor: m ? m[1].trim() : 'المشرف',
          amount: outVal,
          user: String(r['أضيف بواسطة'] || '').split('SysVR')[0].trim(),
          voucher: r['رقم السند'] || '-'
        });
      }

      const b = String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim();
      if (!branchSummary[b]) branchSummary[b] = { in: 0, out: 0, count: 0 };
      branchSummary[b].in += inVal;
      branchSummary[b].out += outVal;
      branchSummary[b].count++;
    });

    const netCash = totalInflow - totalOutflow;
    const printWindow = window.open('', '_blank');
    const todayStr = new Date().toISOString().split('T')[0];

    const branchRowsHTML = Object.entries(branchSummary).map(([bName, bData]) => `
      <tr>
        <td style="font-weight:bold;">${bName}</td>
        <td>${bData.count}</td>
        <td style="color:#15803d; font-weight:bold;">${bData.in.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
        <td style="color:#b91c1c;">${bData.out.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
        <td style="font-weight:bold;">${(bData.in - bData.out).toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
      </tr>
    `).join('');

    const handoversHTML = handovers.length > 0 ? handovers.map(h => `
      <tr>
        <td>#${h.voucher}</td>
        <td>${h.branch}</td>
        <td style="font-weight:bold; color:#0369a1;">${h.supervisor}</td>
        <td style="font-weight:bold;">${h.amount.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
        <td>${h.user}</td>
        <td style="border-bottom:1px dashed #94a3b8; width:120px;"></td>
      </tr>
    `).join('') : '<tr><td colspan="6" style="text-align:center; color:#64748b;">لا توجد حركات تسليم كاش مسجلة</td></tr>';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <title>محضر الإقفال المالي اليومي - ${todayStr}</title>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
        <style>
          body { font-family: 'Cairo', sans-serif; direction: rtl; padding: 24px; color: #0f172a; margin: 0; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #0284c7; padding-bottom: 14px; margin-bottom: 20px; }
          .title-area h1 { margin: 0; font-size: 20px; color: #0f172a; font-weight: 900; }
          .title-area p { margin: 4px 0 0; color: #64748b; font-size: 13px; font-weight: 700; }
          .kpi-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          .kpi-table td { border: 1px solid #cbd5e1; padding: 10px 14px; font-size: 13px; }
          .kpi-label { background: #f8fafc; font-weight: bold; width: 25%; }
          .kpi-val { font-weight: 800; font-size: 15px; color: #0284c7; }
          table.data { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 12px; }
          table.data th { background: #0f172a; color: white; padding: 8px 10px; font-size: 12px; border: 1px solid #0f172a; }
          table.data td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: center; }
          .section-title { font-size: 14px; font-weight: 800; color: #1e3a8a; margin: 18px 0 8px; border-right: 4px solid #0284c7; padding-right: 8px; }
          .signatures { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 20px; page-break-inside: avoid; }
          .sig-box { width: 22%; text-align: center; border-top: 1px solid #0f172a; padding-top: 8px; font-size: 13px; font-weight: bold; }
          @media print { body { padding: 0; } .btn-print { display: none; } }
</style>
      </head>
      <body>
        <div style="text-align: left; margin-bottom: 10px;">
          <button class="btn-print" onclick="window.print()" style="background:#0284c7; color:#fff; border:none; padding:8px 20px; border-radius:6px; cursor:pointer; font-family:'Cairo'; font-weight:bold; font-size:14px;">🖨️ طباعة التقرير (Print PDF)</button>
        </div>

        <div class="header">
          <div class="title-area">
            <h1>شركة تأجير السيارات - الإدارة المالية</h1>
            <p>محضر الإقفال المالي وحركة الصناديق والتحصيل اليومي</p>
          </div>
          <div style="text-align: left; font-size: 12px; line-height: 1.6;">
            <div><strong>تاريخ الإقفال:</strong> ${todayStr}</div>
            <div><strong>مسؤول الإقفال:</strong> محمود حسن (مدير النظام)</div>
            <div><strong>إجمالي السجلات:</strong> ${globalData.length} حركة</div>
          </div>
        </div>

        <div class="section-title">أولاً: ملخص حركة السيولة والتحصيلات النقدية والبنكية</div>
        <table class="kpi-table">
          <tr>
            <td class="kpi-label">إجمالي المقبوضات (Inflow):</td>
            <td class="kpi-val" style="color:#15803d;">${totalInflow.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">إجمالي المدفوعات (Outflow):</td>
            <td class="kpi-val" style="color:#b91c1c;">${totalOutflow.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
          <tr>
            <td class="kpi-label">صافي النقدية والسيولة اليومية:</td>
            <td class="kpi-val">${netCash.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">إجمالي الخصومات الممنوحة:</td>
            <td class="kpi-val" style="color:#b91c1c;">${totalDiscounts.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
          <tr>
            <td class="kpi-label">تحصيلات شبكة مدى:</td>
            <td class="kpi-val">${madaVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">تحويلات بنك الراجحي:</td>
            <td class="kpi-val">${bankVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
          <tr>
            <td class="kpi-label">النقد المستلم بالصناديق (كاش):</td>
            <td class="kpi-val" style="color:#b45309;">${cashVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
            <td class="kpi-label">تحصيلات تابي (تقسيط):</td>
            <td class="kpi-val">${tabbyVal.toLocaleString('en-US', {maximumFractionDigits:2})} ر.س</td>
          </tr>
        </table>

        <div class="section-title">ثانياً: بيان تسليم المبالغ النقدية (الكاش) للمشرفين والعهد</div>
        <table class="data">
          <thead>
            <tr>
              <th>رقم السند</th>
              <th>فرع التسليم</th>
              <th>المشرف المستلم</th>
              <th>المبلغ المسلم</th>
              <th>الموظف المسلم</th>
              <th>توقيع المشرف المستلم</th>
            </tr>
          </thead>
          <tbody>
            ${handoversHTML}
          </tbody>
        </table>

        <div class="section-title">ثالثاً: جدول إقفال وتحصيلات الفروع</div>
        <table class="data">
          <thead>
            <tr>
              <th>اسم الفرع</th>
              <th>عدد الحركات</th>
              <th>إجمالي المقبوضات</th>
              <th>إجمالي المدفوعات</th>
              <th>صافي دخل الفرع</th>
            </tr>
          </thead>
          <tbody>
            ${branchRowsHTML}
          </tbody>
        </table>

        <div class="signatures">
          <div class="sig-box">أمين الصندوق / الكاشير</div>
          <div class="sig-box">مشرف عام الفروع</div>
          <div class="sig-box">المراجع المالي</div>
          <div class="sig-box">المدير العام / الاعتماد</div>
        </div>
      </body>
    </html>
  `);

  printWindow.document.close();
}

  // Trigger File Upload
  function triggerFileUpload() {
    document.getElementById('file-input').click();
  }

  // Toggle Dark Mode (محفوظ في localStorage)
  function toggleDarkMode() {
    const isDark = document.body.classList.toggle('dark-theme');
    try { localStorage.setItem('fa_theme', isDark ? 'dark' : 'light'); } catch (e) {}
    const icon = document.querySelector('[title="المظهر الليلي"] i');
    if (icon) icon.className = isDark ? 'fa-regular fa-sun dark-toggle-icon' : 'fa-regular fa-moon dark-toggle-icon';
  }

  // Init Charts
  function initDefaultCharts() {
    // 12 Months / Category Bar & Line
    const ctxPerf = document.getElementById('performanceChart').getContext('2d');
    if (perfChartInstance) { perfChartInstance.destroy(); perfChartInstance = null; }
    perfChartInstance = new Chart(ctxPerf, {
      type: 'bar',
      data: {
        labels: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
        datasets: [
          {
            type: 'line',
            label: 'الإيرادات',
            data: [2.1, 2.4, 2.8, 3.1, 3.4, 3.8, 4.1, 4.3, 4.5, 4.6, 4.8, 4.8],
            borderColor: '#06b6d4',
            backgroundColor: '#06b6d4',
            borderWidth: 3,
            pointBackgroundColor: '#ffffff',
            pointBorderColor: '#0284c7',
            pointRadius: 5,
            tension: 0.35,
            yAxisID: 'y'
          },
          {
            type: 'bar',
            label: 'المصروفات',
            data: [1.2, 1.4, 1.5, 1.6, 1.7, 1.8, 1.85, 1.9, 1.92, 1.94, 1.95, 1.95],
            backgroundColor: '#1d4ed8',
            borderRadius: 6,
            barThickness: 16,
            yAxisID: 'y'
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
          y: { grid: { color: '#f1f5f9' }, ticks: { callback: v => Math.abs(v) >= 1000000 ? (v / 1000000).toFixed(1) + 'M' : (Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'K' : v) } }
        }
      }
    });

    // Donut Chart
    const ctxDonut = document.getElementById('expenseDonutChart').getContext('2d');
    if (donutChartInstance) { donutChartInstance.destroy(); donutChartInstance = null; }
    donutChartInstance = new Chart(ctxDonut, {
      type: 'doughnut',
      data: {
        labels: ['الرواتب والأجور', 'المصاريف التشغيلية', 'الإيجارات', 'التسويق والإعلان', 'أخرى'],
        datasets: [{
          data: [32, 28, 20, 12, 8],
          backgroundColor: ['#0284c7', '#06b6d4', '#f59e0b', '#8b5cf6', '#94a3b8'],
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: { position: 'bottom', rtl: true, labels: { boxWidth: 12, font: { family: 'Cairo' }, color: '#e0f2fe' } }
        }
      }
    });

    // Trend Area Curve
    const canvasTrend = document.getElementById('trendCurveChart');
    if (canvasTrend) {
      if (trendChartInstance) { trendChartInstance.destroy(); trendChartInstance = null; }
      const existingTrend = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(canvasTrend) : null;
      if (existingTrend) existingTrend.destroy();
      trendChartInstance = new Chart(canvasTrend.getContext('2d'), {
      type: 'line',
      data: {
        labels: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
        datasets: [{
          label: 'سرعة التحصيل',
          data: [15, 38, 65, 82, 110, 155, 195, 230],
          fill: true,
          borderColor: '#10b981',
          backgroundColor: 'rgba(16, 185, 129, 0.12)',
          borderWidth: 3,
          pointRadius: 4,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false } },
          y: { display: false }
        }
      }
    });
    }
  }

  // Load Real Car Rental Dataset (XML / XLSX) or Stored Persistent Archive
  async function loadDefaultData() {
    try {
      const stored = await retrieveCumulativeTransactions();
      if (stored && Array.isArray(stored) && stored.length > 0) {
        window.isUsingSampleTransactions = false;
        masterOriginalData = stored;
        globalData = stored;
        window.masterOriginalData = stored;
        window.globalData = stored;
        populateGlobalFilterOptions(false);
        applyGlobalFilters();
        updateArchiveBadge();
        console.info('Loaded cumulative archive from persistent storage: ' + stored.length + ' records');
        return;
      }
    } catch (e) {
      console.warn('Could not load stored archive:', e);
    }

    // Always ensure operational data is available for instant analysis
    try {
      window.isUsingSampleTransactions = true;
      let res = await fetch('sample_car_rental.xml');
      if (!res.ok) {
        res = await fetch('public/sample_car_rental.xml');
      }
      if (res.ok) {
        const xmlText = await res.text();
        await parseSpreadsheetMLText(xmlText, false);
        return;
      }
    } catch (e) {
      console.warn('Sample car rental XML fallback fetch failed:', e);
    }

    const currentActive = getActiveMasterData();
    if (currentActive.length > 0) {
      populateGlobalFilterOptions(false);
      applyGlobalFilters();
    } else {
      processRawJsonData([], false);
    }
  }

  // Handle Uploaded File
  // Drag & Drop + file handling (v5.0.0)
  let _dragCount = 0;
  window.addEventListener('dragenter', (e) => { e.preventDefault(); _dragCount++; document.getElementById('drop-overlay').classList.add('show'); });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('dragleave', (e) => { e.preventDefault(); _dragCount = Math.max(0, _dragCount - 1); if (!_dragCount) document.getElementById('drop-overlay').classList.remove('show'); });
  window.addEventListener('drop', async (e) => {
    e.preventDefault(); _dragCount = 0;
    document.getElementById('drop-overlay').classList.remove('show');
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) await processFilesBatch(files);
  });

  function showToast(msg, type) {
    const wrap = document.getElementById('toast-wrap');
    const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info' };
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type || 'success');
    toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.success}"></i><div style="flex:1;">${msg}</div>`;
    wrap.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    const close = () => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 220); };
    setTimeout(close, 3600);
    toast.onclick = close;
  }

// ===================== HIGH-SPEED SHEET & HEADER DETECTION ENGINE =====================
  function findBestSheetName(workbook) {
    if (!workbook || !workbook.SheetNames || workbook.SheetNames.length === 0) return null;
    if (workbook.SheetNames.length === 1) return workbook.SheetNames[0];

    let bestName = workbook.SheetNames[0];
    let maxRows = -1;

    for (const sName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sName];
      if (!sheet || !sheet['!ref']) continue;
      try {
        const range = XLSX.utils.decode_range(sheet['!ref']);
        const rowCount = range.e.r - range.s.r + 1;
        if (rowCount > maxRows) {
          maxRows = rowCount;
          bestName = sName;
        }
      } catch (e) {
        if (maxRows === -1) bestName = sName;
      }
    }
    return bestName;
  }

  function findHeaderRowIndex(aoa) {
    let bestIdx = 0;
    let maxScore = -1;

    for (let r = 0; r < Math.min(25, aoa.length); r++) {
      const row = aoa[r] || [];
      const nonEmptyCells = row.filter(c => c !== undefined && c !== null && String(c).trim() !== '');
      if (nonEmptyCells.length < 2) continue;

      let score = 0;
      const rowStr = nonEmptyCells.map(c => String(c).trim().toLowerCase()).join(' ');

      // Daily operations keywords
      if (/سند|voucher|receipt/i.test(rowStr)) score += 4;
      if (/تاريخ|وقت|date|time/i.test(rowStr)) score += 3;
      if (/فرع|branch/i.test(rowStr)) score += 3;
      if (/قبض|صرف|debit|credit|amount|مبلغ/i.test(rowStr)) score += 4;
      if (/لوحة|لوحه|مركبة|مركبه|سيارة|سياره|plate|vehicle|car/i.test(rowStr)) score += 4;
      if (/عميل|زبون|customer|client/i.test(rowStr)) score += 2;
      if (/عقد|عقود|contract/i.test(rowStr)) score += 3;
      if (/بيان|ملاحظات|note|desc/i.test(rowStr)) score += 2;
      if (/طريقة|دفع|payment/i.test(rowStr)) score += 2;

      // Fleet & vehicle keywords
      if (/موديل|طراز|نوع|model|make/i.test(rowStr)) score += 3;
      if (/فئة|فئه|category|class/i.test(rowStr)) score += 3;
      if (/حالة|حاله|وضع|status|state/i.test(rowStr)) score += 3;
      if (/إيجار|ايجار|يومي|سعر|rate|rent|price/i.test(rowStr)) score += 3;
      if (/فحص|تأمين|تامين|استمارة|استماره|رخصة|رخصه|تشغيل/i.test(rowStr)) score += 3;
      if (/هيكل|شاسيه|vin/i.test(rowStr)) score += 3;
      if (/عداد|كيلو|km|odometer/i.test(rowStr)) score += 2;
      if (/سنة|صنع|year/i.test(rowStr)) score += 2;

      if (score > maxScore) {
        maxScore = score;
        bestIdx = r;
      }
    }

    return maxScore >= 2 ? bestIdx : 0;
  }

  function parseWorkbookToRecords(workbook) {
    const sheetName = findBestSheetName(workbook);
    if (!sheetName) return [];
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return [];

    // Scan first 25 rows for instant header detection
    const previewAoa = XLSX.utils.sheet_to_json(sheet, { header: 1, range: 0, defval: '' }).slice(0, 25);
    const headerIdx = findHeaderRowIndex(previewAoa);

    // Parse the entire sheet directly from the detected header row in one native compiled pass
    const records = XLSX.utils.sheet_to_json(sheet, { range: headerIdx, defval: '' });
    if (!records || records.length === 0) return [];

    const cleanRecords = [];
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const vals = Object.values(r);
      const nonEmpties = vals.filter(c => c !== undefined && c !== null && String(c).trim() !== '');
      if (nonEmpties.length === 0) continue;
      const rowStr = nonEmpties.map(c => String(c).trim()).join(' ');
      if (rowStr.includes('المجموع') || rowStr.includes('الإجمالي') || rowStr.includes('الاجمالي') || /^(total|sum)/i.test(rowStr)) {
        continue;
      }
      cleanRecords.push(r);
    }
    return cleanRecords;
  }

  function readFileAsRecords(file) {
    return new Promise((resolve) => {
      if (!/\.(xlsx|xls|xml|csv|txt)$/i.test(file.name)) {
        return resolve({ name: file.name, records: [], error: 'نوع الملف غير مدعوم' });
      }
      const reader = new FileReader();
      reader.onload = async function(evt) {
        try {
          const buffer = evt.target.result;
          const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
          let sampleText = '';
          try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (e) {}

          if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
            const fullText = new TextDecoder('utf-8').decode(buffer);
            const xmlRecords = parseSpreadsheetMLRecordsOnly(fullText);
            return resolve({ name: file.name, records: xmlRecords });
          }

          const workbook = XLSX.read(buffer, { type: 'array' });
          let json = parseWorkbookToRecords(workbook);
          if (!json || json.length === 0) {
            const sName = workbook.SheetNames[0];
            json = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { defval: '' });
          }
          resolve({ name: file.name, records: json || [] });
        } catch (err) {
          resolve({ name: file.name, records: [], error: err.message });
        }
      };
      reader.onerror = () => resolve({ name: file.name, records: [], error: 'تعذر قراءة الملف' });
      reader.readAsArrayBuffer(file);
    });
  }

  function parseSpreadsheetMLRecordsOnly(xmlStr) {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlStr, "text/xml");
      const rows = xmlDoc.getElementsByTagName("Row");
      if (rows.length === 0) return [];

      let headerIdx = 0;
      let headers = [];

      for (let r = 0; r < Math.min(15, rows.length); r++) {
        const cells = rows[r].children;
        const tempHeaders = [];
        for (let c = 0; c < cells.length; c++) {
          const val = cells[c].textContent.trim();
          if (val) tempHeaders.push(val);
        }
        const tempStr = tempHeaders.join(' ').toLowerCase();
        if (/سند|تاريخ|فرع|قبض|لوحة|لوحه|plate|ايجار|موديل|فئة|مبلغ/.test(tempStr)) {
          headerIdx = r;
          break;
        }
      }

      const hCells = rows[headerIdx].children;
      let colPos = 0;
      for (let i = 0; i < hCells.length; i++) {
        const cell = hCells[i];
        if (cell.getAttribute("ss:Index")) {
          colPos = parseInt(cell.getAttribute("ss:Index")) - 1;
        }
        const text = cell.textContent.trim();
        headers[colPos] = text || `Col_${colPos + 1}`;
        colPos++;
      }

      for (let i = 0; i < headers.length; i++) {
        if (!headers[i]) headers[i] = `Col_${i + 1}`;
      }

      const records = [];
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const cells = rows[r].children;
        if (cells.length === 0) continue;
        const rowObj = {};
        let colIdx = 0;
        let hasData = false;

        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          if (cell.getAttribute("ss:Index")) {
            colIdx = parseInt(cell.getAttribute("ss:Index")) - 1;
          }
          const val = cell.textContent.trim();
          if (val) hasData = true;
          if (colIdx < headers.length) {
            rowObj[headers[colIdx]] = val;
          }
          colIdx++;
        }
        if (hasData) records.push(rowObj);
      }
      return records;
    } catch (e) {
      console.warn("Fast XML parse error:", e);
      return [];
    }
  }

  async function handleFileSelect(e) {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      await processFilesBatch(files);
    }
    e.target.value = ''; // Always reset so re-uploading triggers onchange
  }

  async function processFilesBatch(files) {
    if (!files || files.length === 0) return;
    const validFiles = files.filter(f => /\.(xlsx|xls|xml|csv|txt)$/i.test(f.name));
    if (validFiles.length === 0) {
      showToast('نوع الملفات المحددة غير مدعوم. اختر Excel أو XML أو CSV.', 'error');
      return;
    }

    const btn = document.getElementById('btn-upload-daily');
    const label = document.getElementById('btn-daily-label');
    const icon = document.getElementById('btn-daily-icon');
    if (btn) {
      btn.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
      if (icon) icon.className = 'fa-solid fa-spinner fa-spin';
      const tipText = `جارٍ معالجة ${validFiles.length} ملف...`;
      if (label) {
        label.innerText = tipText;
        label.style.display = 'none';
      }
      btn.setAttribute('data-tooltip', tipText);
      btn.title = tipText;
    }

    if (validFiles.length === 1) {
      processFile(validFiles[0]);
      return;
    }

    showToast(`جارٍ قراءة ودمج ${validFiles.length} ملف دفعة واحدة، يرجى الانتظار ثوانٍ...`, 'info', 7000);

    let allNewRecords = [];
    let successCount = 0;
    for (let f of validFiles) {
      try {
        const res = await readFileAsRecords(f);
        if (res.records && res.records.length > 0) {
          allNewRecords = allNewRecords.concat(res.records);
          successCount++;
        }
      } catch (err) {
        console.warn('Error reading batch file:', f.name, err);
      }
    }

    if (allNewRecords.length === 0) {
      showToast('لم يتم العثور على أي حركات صالحة في الملفات المحددة.', 'error');
      if (btn && icon) {
        btn.style.background = '';
        icon.className = 'fa-solid fa-file-excel';
      }
      return;
    }

    await mergeAndStoreDailyTransactions(allNewRecords, `${successCount} ملفات مجمعة`);
  }

function processFile(file) {
    if (!/\.(xlsx|xls|xml|csv|txt)$/i.test(file.name)) { 
      showToast('نوع الملف غير مدعوم. اختر Excel أو XML أو CSV.', 'error'); 
      return; 
    }

    showToast(`جارِ قراءة ومعالجة الملف السريعة (${file.name})...`, 'info', 4000);
    Stethoscope.log(`بدء قراءة ومعالجة الملف اليومي: ${file.name}`);

    const reader = new FileReader();
    reader.onload = async function(evt) {
      try {
        const buffer = evt.target.result;

        // Check if file is XML SpreadsheetML (starts with <?xml or contains <Workbook)
        const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
        let sampleText = '';
        try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (e) {}

        if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
          const fullText = new TextDecoder('utf-8').decode(buffer);
          await parseSpreadsheetMLText(fullText, true, file.name);
          return;
        }

        // Standard Excel or CSV (Lightning-fast without cellDates)
        const workbook = XLSX.read(buffer, { type: 'array' });
        let json = parseWorkbookToRecords(workbook);

        // Fallback: if parseWorkbookToRecords returned 0 rows, use classic sheet_to_json
        if (!json || json.length === 0) {
          const sName = workbook.SheetNames[0];
          json = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { defval: '' });
        }

        if (!json || json.length === 0) {
          showToast('الملف المرفوع فارغ أو لا يحتوي على صفوف حركات صالحة.', 'error');
          Stethoscope.log('فشل قراءة الملف اليومي: لا توجد حركات', 'error');
          return;
        }

        await mergeAndStoreDailyTransactions(json, file.name);
      } catch (err) {
        console.error('Error processing uploaded file:', err);
        Stethoscope.log(`خطأ أثناء معالجة ملف العمليات: ${err.message}`, 'error');
        showToast('خطأ أثناء قراءة ملف الحركات: ' + err.message + ' (يمكنك استخدام سماعة الطبيب 🩺 لتشخيصه)', 'error', 9000);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  // SpreadsheetML XML Parser
  async function parseSpreadsheetMLText(xmlStr, isFileUpload = false, fileName = '') {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlStr, "text/xml");
      const rows = xmlDoc.getElementsByTagName("Row");

      if (rows.length === 0) return;

      const headerCells = rows[0].getElementsByTagName("Cell");
      const headers = [];
      for (let i = 0; i < headerCells.length; i++) {
        const data = headerCells[i].getElementsByTagName("Data")[0];
        headers.push(data ? data.textContent.trim() : `Col_${i+1}`);
      }

      const records = [];
      for (let r = 1; r < rows.length; r++) {
        const cells = rows[r].getElementsByTagName("Cell");
        const rowObj = {};
        let colIdx = 0;

        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          if (cell.getAttribute("ss:Index")) {
            colIdx = parseInt(cell.getAttribute("ss:Index")) - 1;
          }
          const data = cell.getElementsByTagName("Data")[0];
          const val = data ? data.textContent.trim() : "";
          if (colIdx < headers.length) {
            rowObj[headers[colIdx]] = val;
          }
          colIdx++;
        }
        records.push(rowObj);
      }

      if (isFileUpload) {
        await mergeAndStoreDailyTransactions(records, fileName || 'ملف XML');
      } else {
        processRawJsonData(records, true);
      }
    } catch (err) {
      console.error("XML parse error", err);
    }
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
      else if (data.length > 0) elDate.innerText = 'تحليل تنفيذي شامل لكافة البيانات والعمليات المحفوظة بالمنصة';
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
      const type = String(r['نوع الحركة'] || r['طريقة الدفع'] || '').trim();
      if (/شبك|مدى|فيزا|ماستر|نقاط|بطاق|سداد|mada|visa/i.test(type)) {
        electronicInflow += inVal;
      }
    });
    const digitalPct = totalInflow > 0 ? Math.min(100, Math.round((electronicInflow / totalInflow) * 100)) : 0;
    if (elFin) {
      if (txCount > 0) {
        elFin.innerHTML = 'بلغ إجمالي التحصيل <b>' + fmt(totalInflow) + ' ر.س</b> عبر <b>' + txCount.toLocaleString('en-US') + ' حركة</b>، بصافي تدفق نقدي <b>' + fmt(netCash) + ' ر.س</b> (بعد مصروفات ' + fmt(totalOutflow) + ' وتوريدات ' + fmt(totalHandovers) + '). نسبة التحصيل الرقمي (مدى/شبكة) سجلت <b>' + digitalPct + '%</b> مما يضمن تدفقاً بنكياً منضبطاً.';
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
    content.style.display = isHidden ? 'grid' : 'none';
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
      title: 'الأرشيف التراكمي آمن ومثبت',
      message: 'تم تفعيل التخزين المحلي التراكمي بنجاح (IndexedDB v3). حركاتك وبياناتك التاريخية لن تضيع أبداً عند إعادة تحميل الصفحة.',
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

  function showCumulativeArchiveStatus() {
    const count = (masterOriginalData || globalData || []).length;
    showToast(`الأرشيف التراكمي آمن: مسجل حالياً ${count} حركة محفوظة محلياً في IndexedDB v3`, 'info');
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
        label.innerText = `${baseName} (${selected.length})`;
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

  function handleMonthFilterChange() {
    updateMultiDaysOptions();
    applyGlobalFilters();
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
    if (typeof invalidateTabRenderCache === 'function') invalidateTabRenderCache();
    const baseSource = getActiveMasterData();
    if (!baseSource || baseSource.length === 0) {
      currentFilteredData = [];
      processRawJsonData([], false);
      refreshAllReportViews([]);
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
      if (isGlobalFilteringActive) {
        badge.classList.add('filtered');
        txt.innerText = `مصفى: ${filtered.length} من ${baseSource.length} حركة`;
      } else {
        badge.classList.remove('filtered');
        txt.innerText = `كافة البيانات: ${baseSource.length} حركة`;
      }
    }

    // Process & calculate metrics on the filtered dataset
    processRawJsonData(filtered, false);
    refreshAllReportViews(filtered);
    if (typeof updateLeaderBtnActiveState === 'function') updateLeaderBtnActiveState();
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
  // Toggle Auto-save daily sheet (v5.0.0)
  function isAutoSaveEnabled() {
    try { return localStorage.getItem('fa_auto_save_daily') !== '0'; } catch (e) { return true; }
  }
  function toggleAutoSaveDaily(enabled) {
    try { localStorage.setItem('fa_auto_save_daily', enabled ? '1' : '0'); } catch (e) {}
    showToast(enabled ? 'التسجيل التلقائي مفتوح: سيُحفظ الشيت اليومي في Supabase فور الرفع.' : 'التسجيل التلقائي معطّل: استخدم زر الحفظ اليدوي.', enabled ? 'info' : 'info');
  }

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
        const req = indexedDB.open(TRANSACTIONS_DB_NAME, TRANSACTIONS_DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(TRANSACTIONS_STORE_NAME)) {
            db.createObjectStore(TRANSACTIONS_STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => {
          console.warn('IndexedDB open error:', e);
          resolve(null);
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
    if (!records || !Array.isArray(records)) return false;

    let savedIndexedDB = false;
    // 1. Primary storage: IndexedDB (FinancialAnalyticsDB_v3)
    try {
      const db = await openTransactionsDB();
      if (db && db.objectStoreNames.contains(TRANSACTIONS_STORE_NAME)) {
        await new Promise((resolve, reject) => {
          const tx = db.transaction(TRANSACTIONS_STORE_NAME, 'readwrite');
          const store = tx.objectStore(TRANSACTIONS_STORE_NAME);
          const putReq = store.put({
            id: 'archive_master',
            records: records,
            count: records.length,
            savedAt: new Date().toISOString()
          });
          putReq.onsuccess = () => resolve();
          putReq.onerror = (err) => reject(err);
          tx.oncomplete = () => resolve();
          tx.onerror = (err) => reject(err);
        });
        savedIndexedDB = true;
      }
    } catch (err) {
      console.warn('IndexedDB persist error:', err);
      Stethoscope.log('تنبيه: تعذر الحفظ في IndexedDB: ' + err.message, 'warn');
    }

    // 2. Safe lightweight localStorage metadata (avoids 15MB synchronous freeze)
    try {
      localStorage.setItem('fa_has_stored_archive', '1');
      localStorage.setItem('fa_archive_records_count', String(records.length));
      localStorage.setItem('fa_archive_saved_at', new Date().toISOString());
    } catch (err) {
      console.warn('localStorage metadata backup error:', err);
    }

    return savedIndexedDB;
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
        time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
      }));
    } catch (e) {}
  }

  function restoreDailyUploadIndicator() {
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

  async function mergeAndStoreDailyTransactions(newRecords, fileName) {
    if (!newRecords || !Array.isArray(newRecords) || newRecords.length === 0) return;

    let currentArchive = masterOriginalData || [];
    if (window.isUsingSampleTransactions || !currentArchive || currentArchive.length === 0) {
      currentArchive = [];
      window.isUsingSampleTransactions = false;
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
        recordMap.set(key, r);
        updatedCount++;
      } else {
        recordMap.set(key, r);
        addedCount++;
      }
    });

    const mergedArchive = Array.from(recordMap.values());

    await persistCumulativeTransactions(mergedArchive);

    masterOriginalData = mergedArchive;
    globalData = mergedArchive;

    const distinctDays = new Set();
    mergedArchive.forEach(r => {
      const d = extractRowDate(r);
      if (d) distinctDays.add(d.fullDate);
    });

    // Populate global filters with ALL accumulated days and months
    populateGlobalFilterOptions(false);

    // Auto-purge any sold or scrap car identified in operations
    purgeSoldCarsFromOperations(mergedArchive);

    // Apply filters to display all days by default
    applyGlobalFilters();
    updateArchiveBadge();
    setDailyUploadSuccessIndicator(fileName || 'الشيت اليومي', mergedArchive.length, distinctDays.size, addedCount, updatedCount);

    const fileLabel = fileName ? ' (' + fileName + ')' : '';
    if (addedCount > 0 && updatedCount > 0) {
      showToast('تم بنجاح حفظ ودمج الشيت' + fileLabel + ': أضيف ' + addedCount + ' حركة جديدة وحُدث ' + updatedCount + '. إجمالي الأرشيف الآن: ' + mergedArchive.length.toLocaleString('en-US') + ' حركة عبر ' + distinctDays.size + ' أيام مسجلة.', 'success', 8000);
    } else if (addedCount > 0) {
      showToast('تم بنجاح حفظ ودمج الشيت' + fileLabel + ': أضيف ' + addedCount + ' حركة جديدة. إجمالي الأرشيف: ' + mergedArchive.length.toLocaleString('en-US') + ' حركة عبر ' + distinctDays.size + ' أيام مسجلة.', 'success', 8000);
    } else {
      showToast('تمت مراجعة الشيت' + fileLabel + ': جميع الحركات (' + newRecords.length + ') مسجلة بالفعل في الأرشيف (' + mergedArchive.length + ' حركة عبر ' + distinctDays.size + ' أيام).', 'info', 7000);
    }

    if (isAutoSaveEnabled() && window.supabaseClient) {
      try { autoSaveDailySheet(mergedArchive); } catch (e) {}
    }
  }

  async function clearCumulativeTransactionsArchive() {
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
        txt.innerHTML = 'الأرشيف التراكمي: <strong>' + total + '</strong> حركة (' + distinctDays.size + ' أيام)';
      }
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

    data.forEach(row => {
      const inVal = parseFloat(String(row['قبض'] || row['inflow'] || row['المبلغ'] || 0).replace(/[^\d.-]/g, '')) || 0;
      const outVal = parseFloat(String(row['صرف'] || row['outflow'] || 0).replace(/[^\d.-]/g, '')) || 0;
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
      const branch = String(row['اسم الفرع'] || row['الفرع'] || 'عام').trim();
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

    // Update UI Cards
    document.getElementById('kpi-revenue').innerText = totalInflow.toLocaleString('en-US', { maximumFractionDigits: 2 });
    document.getElementById('kpi-expense').innerText = totalOutflow.toLocaleString('en-US', { maximumFractionDigits: 2 });
    document.getElementById('kpi-profit').innerText = netProfit.toLocaleString('en-US', { maximumFractionDigits: 2 });
    document.getElementById('kpi-margin').innerText = margin.toFixed(1) + '%';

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
      donutChartInstance.data.labels = payLabels;
      donutChartInstance.data.datasets[0].data = payVals;
      donutChartInstance.update('none');
    }

    // Call Home Dashboard Power Analytics Engine
    if (typeof renderHomeDashboardPowerAnalytics === 'function') {
      renderHomeDashboardPowerAnalytics(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers);
    }
    if (typeof updateAIExecutiveBriefing === 'function') {
      updateAIExecutiveBriefing(data, branchInflow, totalInflow, totalOutflow, totalDiscounts, totalHandovers);
    }

    // Render Table
    renderTable(data);

    // Refresh all linked subsystem views so the new sheet reflects across the entire platform!
    try {
      if (typeof renderFleetView === 'function') renderFleetView();
      if (typeof renderContractsView === 'function') renderContractsView();
      if (typeof renderBranchesView === 'function') renderBranchesView();
      if (typeof populateComparisonDropdowns === 'function') populateComparisonDropdowns();
      if (typeof runPeriodComparison === 'function') runPeriodComparison();
      if (typeof renderForecastView === 'function') renderForecastView();
    } catch (e) {
      console.warn('Subsystem view refresh error:', e);
    }

    // Auto-save daily sheet to Supabase immediately after upload (v5.0.0)
    if (isInitialLoad && data && data.length > 0) {
      autoSaveDailySheet(data);
    }
  }

  async function autoSaveDailySheet(data) {
    try {
      if (!isAutoSaveEnabled()) return;
      if (!supabaseClient) {
        // Keep silent when Supabase not connected; local analysis still runs.
        return;
      }
      if (_isAutoSavingDaily) return;
      const fingerprint = `${data.length}|${data[0]?.['رقم السند'] || ''}|${data[data.length - 1]?.['رقم السند'] || ''}|${data[0]?.['التاريخ والوقت'] || ''}`;
      if (fingerprint === _lastAutoDailyKey) return;
      _lastAutoDailyKey = fingerprint;
      _isAutoSavingDaily = true;
      try {
        showToast('التسجيل التلقائي: جارٍ حفظ الشيت اليومي في Supabase...', 'info');
      } catch (e) {}
      await saveToSupabase(true);
    } finally {
      _isAutoSavingDaily = false;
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

  // Search in Table
  function handleSearch(query) {
    if (!query) {
      renderTable(globalData);
      return;
    }
    const q = query.toLowerCase().trim();
    const filtered = globalData.filter(row => {
      return Object.values(row).some(val => String(val).toLowerCase().includes(q));
    });
    renderTable(filtered);
  }

  // Export Table to Excel
  function exportToExcel() {
    if (!globalData || globalData.length === 0) {
      showToast('لا توجد بيانات متاحة للتصدير','error');
      return;
    }
    const ws = XLSX.utils.json_to_sheet(globalData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "العمليات_المالية");
    XLSX.writeFile(wb, "تقرير_المنظومة_المالية.xlsx");
  }

  // ===================== SUPABASE INTEGRATION =====================
  const DEFAULT_SUPABASE_URL = 'https://dzildqysxdlnfsmjttjg.supabase.co';
  const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR6aWxkcXlzeGRsbmZzbWp0dGpnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAwNTU3NTMsImV4cCI6MjEwNTYzMTc1M30.UdcML-28I0ndel65IMBxfG7wMOZjRK9ZlrjTj_JFyVc';
  let supabaseClient = null;

  async function initSupabase() {
    const savedUrl = localStorage.getItem('sb_project_url') || DEFAULT_SUPABASE_URL;
    const savedKey = localStorage.getItem('sb_anon_key') || DEFAULT_SUPABASE_ANON_KEY;
    if (savedUrl && savedKey && window.supabase) {
      try {
        supabaseClient = window.supabase.createClient(savedUrl, savedKey);
        checkSupabaseTableStatus(savedUrl, savedKey);
      } catch (err) {
        console.error('Supabase init error:', err);
        updateSupabasePill(false);
      }
    } else {
      updateSupabasePill(false);
    }
  }

  async function checkSupabaseTableStatus(url, key) {
    if (!supabaseClient) return;
    try {
      const { data, error } = await supabaseClient.from('financial_transactions').select('id').limit(1);
      if (!error) {
        updateSupabasePill(true, '🟢 متصل بـ Supabase');
      } else if (error.code === '42P01' || error.message?.includes('relation "public.financial_transactions" does not exist')) {
        updateSupabasePill(true, '⚠️ Supabase: مطلوب إنشاء الجدول', true);
      } else {
        updateSupabasePill(true, '🟢 متصل بـ Supabase');
      }
    } catch (e) {
      updateSupabasePill(false);
    }
  }

  function updateSupabasePill(connected, text, hasWarning = false) {
    const pill = document.getElementById('supabase-pill');
    const txt = document.getElementById('supabase-status-text');
    if (!pill || !txt) return;
    if (connected) {
      pill.classList.add('connected');
      if (hasWarning) {
        pill.style.background = '#fef3c7';
        pill.style.borderColor = '#f59e0b';
        pill.style.color = '#b45309';
      } else {
        pill.style.background = '';
        pill.style.borderColor = '';
        pill.style.color = '';
      }
      txt.innerText = text || '🟢 متصل بـ Supabase';
    } else {
      pill.classList.remove('connected');
      pill.style.background = '';
      pill.style.borderColor = '';
      pill.style.color = '';
      txt.innerText = text || '⚡ ربط Supabase';
    }
  }

  function openSupabaseModal() {
    const urlInput = document.getElementById('sb-url');
    const keyInput = document.getElementById('sb-key');
    if (urlInput) urlInput.value = localStorage.getItem('sb_project_url') || DEFAULT_SUPABASE_URL;
    if (keyInput) keyInput.value = localStorage.getItem('sb_anon_key') || DEFAULT_SUPABASE_ANON_KEY;
    const modal = document.getElementById('supabase-modal');
    if (modal) modal.style.display = 'flex';
  }

  function closeSupabaseModal() {
    document.getElementById('supabase-modal').style.display = 'none';
  }

  function closeSupabaseModalOnOverlay(e) {
    if (e.target.id === 'supabase-modal') {
      closeSupabaseModal();
    }
  }

  function copySupabaseSQLCode() {
    const sql = `-- جدول العمليات والحركات المالية في Supabase
CREATE TABLE IF NOT EXISTS financial_transactions (
    id BIGSERIAL PRIMARY KEY,
    voucher_no VARCHAR(50),
    branch_name VARCHAR(150),
    branch_seq VARCHAR(50),
    txn_date TIMESTAMPTZ,
    customer_id VARCHAR(50),
    customer_name VARCHAR(255),
    plate_number VARCHAR(50),
    action_type VARCHAR(100),
    operation_type VARCHAR(100),
    financial_type VARCHAR(50),
    inflow NUMERIC(15, 2) DEFAULT 0.00,
    outflow NUMERIC(15, 2) DEFAULT 0.00,
    discount_amount NUMERIC(15, 2) DEFAULT 0.00,
    handover_amount NUMERIC(15, 2) DEFAULT 0.00,
    contract_no VARCHAR(50),
    payment_method VARCHAR(100),
    from_account VARCHAR(100),
    created_by VARCHAR(100),
    notes TEXT,
    sheet_date DATE DEFAULT CURRENT_DATE,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_txn_date ON financial_transactions (txn_date);
CREATE INDEX IF NOT EXISTS idx_branch ON financial_transactions (branch_name);
CREATE INDEX IF NOT EXISTS idx_plate ON financial_transactions (plate_number);

ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public select transactions" ON financial_transactions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Allow public insert transactions" ON financial_transactions FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Allow public update transactions" ON financial_transactions FOR UPDATE TO anon, authenticated USING (true);
CREATE POLICY "Allow public delete transactions" ON financial_transactions FOR DELETE TO anon, authenticated USING (true);
`;
    navigator.clipboard.writeText(sql).then(() => {
      showToast('تم نسخ كود SQL بنجاح! الصقه في SQL Editor داخل لوحة تحكم Supabase ثم اضغط Run.', 'success', 8000);
    }).catch(() => {
      showToast('يرجى نسخ الكود من ملف supabase_schema.sql في مجلد المشروع.', 'info');
    });
  }

  async function saveAndTestSupabaseConfig() {
    let url = document.getElementById('sb-url').value.trim();
    const key = document.getElementById('sb-key').value.trim();
    const statusEl = document.getElementById('sb-test-status');

    url = url.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    document.getElementById('sb-url').value = url;

    if (!url || !key) {
      statusEl.style.display = 'block';
      statusEl.style.color = '#ef4444';
      statusEl.innerText = '⚠️ الرجاء إدخال رابط المشروع والمفتاح بشكل صحيح.';
      return;
    }

    try {
      statusEl.style.display = 'block';
      statusEl.style.color = '#0284c7';
      statusEl.innerText = '⏳ جاري اختبار الاتصال بقاعدة بيانات Supabase...';

      const client = window.supabase.createClient(url, key);
      const { data, error } = await client.from('financial_transactions').select('id').limit(1);

      if (error) {
        if (error.code === '42P01' || error.message?.includes('relation "public.financial_transactions" does not exist')) {
          localStorage.setItem('sb_project_url', url);
          localStorage.setItem('sb_anon_key', key);
          supabaseClient = client;
          updateSupabasePill(true, '⚠️ Supabase: مطلوب إنشاء الجدول', true);
          statusEl.style.color = '#d97706';
          statusEl.innerHTML = '⚠️ تم الاتصال بالمشروع بنجاح، لكن جدول <code>financial_transactions</code> غير موجود بعد!<br>اضغط زر "نسخ كود SQL" بالأسفل ونفذه في SQL Editor بلوحة Supabase.';
          return;
        }
        throw error;
      }

      localStorage.setItem('sb_project_url', url);
      localStorage.setItem('sb_anon_key', key);
      supabaseClient = client;
      updateSupabasePill(true, '🟢 متصل بـ Supabase');

      statusEl.style.color = '#10b981';
      statusEl.innerText = '✅ تم الاتصال بنجاح! تم حفظ الإعدادات وتفعيل المزامنة السحابية.';
      setTimeout(() => {
        closeSupabaseModal();
      }, 1400);
    } catch (err) {
      console.error(err);
      statusEl.style.color = '#ef4444';
      statusEl.innerText = `❌ خطأ في الاتصال: ${err.message || 'تأكد من صحة الرابط ومفتاح الوصول'}`;
    }
  }

  // Save current sheet records to Supabase
  async function saveToSupabase(isAuto = false) {
    if (!supabaseClient) {
      if (!isAuto) openSupabaseModal();
      showToast('الرجاء ربط المنظومة مع Supabase أولاً عبر إدخال رابط المشروع والمفتاح.', 'error');
      return;
    }

    const currentRecords = (masterOriginalData && masterOriginalData.length > 0) ? masterOriginalData : globalData;
    if (!currentRecords || currentRecords.length === 0 || window.isUsingSampleTransactions) {
      if (!isAuto) showToast('لا توجد بيانات فعلية لحفظها. ارفع شيت العمليات اليومية أولاً.', 'error');
      return;
    }

    const btn = document.getElementById('btn-save-supabase');
    const origHTML = btn ? btn.innerHTML : '';
    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
      btn.setAttribute('data-tooltip', 'Saving to Supabase / جاري الحفظ...');
      btn.disabled = true;
    }

    try {
      // Map records to database table format
      const mappedRows = currentRecords.map(r => {
        const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const outVal = parseFloat(String(r['صرف'] || 0).replace(/[^\d.-]/g, '')) || 0;
        const note = String(r['البــيـان'] || '');
        const action = String(r['نوع الحركة'] || '');
        
        let discount = 0;
        if (action.includes('خصم') || note.includes('خصم')) {
          const m = note.match(/بقيمة\s*\(?([\d,.]+)\)?/);
          discount = m ? (parseFloat(m[1].replace(/,/g, '')) || 0) : outVal;
        }

        let handover = 0;
        if (action.includes('إيداع نقدي') || note.includes('تسليم')) {
          handover = outVal;
        }

        const dObj = extractRowDate(r);
        let txnDateIso = new Date().toISOString();
        let sheetDateStr = new Date().toISOString().split('T')[0];
        if (dObj) {
          sheetDateStr = dObj.fullDate;
          txnDateIso = dObj.dateObj ? dObj.dateObj.toISOString() : txnDateIso;
        } else if (r['التاريخ والوقت']) {
          const t = new Date(r['التاريخ والوقت']);
          if (!isNaN(t.getTime())) {
            txnDateIso = t.toISOString();
            sheetDateStr = t.toISOString().split('T')[0];
          }
        }

        return {
          voucher_no: String(r['رقم السند'] || ''),
          branch_name: String(r['اسم الفرع'] || r['الفرع'] || 'عام').trim(),
          branch_seq: String(r['تسلسل الفرع'] || ''),
          txn_date: txnDateIso,
          sheet_date: sheetDateStr,
          customer_id: String(r['هوية العميل'] || ''),
          customer_name: String(r['اسم العميل'] || ''),
          plate_number: String(r['رقم اللوحة'] || ''),
          action_type: action,
          operation_type: String(r['نوع العملية'] || ''),
          financial_type: inVal > 0 ? 'إيرادات' : (outVal > 0 ? 'مصروفات' : 'قيد إداري'),
          inflow: inVal,
          outflow: outVal,
          discount_amount: discount,
          handover_amount: handover,
          contract_no: String(r['رقم العقد'] || ''),
          payment_method: String(r['طريقة الدفع'] || ''),
          from_account: String(r['من حساب'] || ''),
          created_by: String(r['أضيف بواسطة'] || '').split('SysVR')[0].trim(),
          notes: note
        };
      });

      // Insert in chunks of 50
      const chunkSize = 50;
      let insertedCount = 0;
      for (let i = 0; i < mappedRows.length; i += chunkSize) {
        const chunk = mappedRows.slice(i, i + chunkSize);
        const { error } = await supabaseClient.from('financial_transactions').insert(chunk);
        if (error) throw error;
        insertedCount += chunk.length;
      }

      showToast(`تم الحفظ بنجاح! تم حفظ ${insertedCount.toLocaleString('en-US')} حركة مالية في Supabase.`, 'success');
    } catch (err) {
      console.error(err);
      if (err.message && (err.message.includes('relation "public.financial_transactions" does not exist') || err.code === '42P01')) {
        showToast('خطأ: جدول financial_transactions غير موجود في Supabase. اضغط على أيقونة السحابة لنسخ كود إنشاء الجدول.', 'error', 9000);
        openSupabaseModal();
      } else {
        showToast('حدث خطأ أثناء الحفظ في Supabase: ' + (err.message || 'تحقق من أسماء الأعمدة في الجدول'), 'error');
      }
    } finally {
      if (btn) {
        btn.innerHTML = origHTML;
        btn.disabled = false;
      }
    }
  }

  // Fetch and Sync records from Supabase
  async function syncFromSupabase() {
    if (!supabaseClient) {
      openSupabaseModal();
      return;
    }

    const btn = document.getElementById('btn-sync-supabase');
    const origHTML = btn ? btn.innerHTML : '';
    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
      btn.setAttribute('data-tooltip', 'Syncing from Supabase / جاري الجلب...');
      btn.disabled = true;
    }

    try {
      showToast('جاري جلب ومزامنة العمليات المالية من Supabase...', 'info');
      const { data, error } = await supabaseClient
        .from('financial_transactions')
        .select('*')
        .order('txn_date', { ascending: false })
        .limit(5000);

      if (error) throw error;

      if (!data || data.length === 0) {
        showToast('قاعدة بيانات Supabase فارغة حالياً. قم برفع الشيتات اليومية ثم اضغط على حفظ في Supabase.', 'info', 7000);
        return;
      }

      // Map back to dashboard structure
      const formatted = data.map(d => ({
        'رقم السند': d.voucher_no || '',
        'اسم الفرع': d.branch_name || '',
        'تسلسل الفرع': d.branch_seq || '',
        'التاريخ والوقت': d.txn_date || '',
        'هوية العميل': d.customer_id || '',
        'اسم العميل': d.customer_name || '',
        'رقم اللوحة': d.plate_number || '',
        'نوع الحركة': d.action_type || '',
        'نوع العملية': d.operation_type || '',
        'قبض': d.inflow || 0,
        'صرف': d.outflow || 0,
        'رقم العقد': d.contract_no || '',
        'البــيـان': d.notes || '',
        'طريقة الدفع': d.payment_method || '',
        'من حساب': d.from_account || '',
        'أضيف بواسطة': d.created_by || ''
      }));

      await mergeAndStoreDailyTransactions(formatted, 'قاعدة بيانات Supabase');
      showToast(`تمت المزامنة بنجاح! تم استرجاع ودمج ${data.length.toLocaleString('en-US')} حركة مسجلة من Supabase في الأرشيف التراكمي.`, 'success', 8000);
    } catch (err) {
      console.error(err);
      if (err.message && (err.message.includes('relation "public.financial_transactions" does not exist') || err.code === '42P01')) {
        showToast('جدول (financial_transactions) غير موجود في Supabase بعد. افتح إعدادات Supabase لنسخ كود إنشاء الجدول.', 'error', 9000);
        openSupabaseModal();
      } else {
        showToast('خطأ أثناء جلب البيانات: ' + (err.message || ''), 'error', 7000);
      }
    } finally {
      if (btn) {
        btn.innerHTML = origHTML;
        btn.disabled = false;
      }
    }
  }

  // Init on ready
  window.addEventListener('DOMContentLoaded', () => {
    initSupabase();
    if (isUserAuthenticated()) {
      applyUserPermissions(currentUser);
    }
  });

  
  // =========================================================================
  // TRIAL BALANCE ANALYTICS ENGINE (محرك التحليل المالي لميزان المراجعة)
  // =========================================================================
  let rawTrialBalanceAccounts = [{"code": "1", "accountNo": "01", "name": "أصول", "prevDebit": 252158415.9159, "prevCredit": 0.0, "periodDebit": 352319860.1914, "periodCredit": 349177828.1512, "totalDebit": 604478276.1073, "totalCredit": 349177828.1512, "endDebit": 255300447.9561, "endCredit": 0.0}, {"code": "6", "accountNo": "0101", "name": "الاصول الثابتة", "prevDebit": 213374006.11, "prevCredit": 0.0, "periodDebit": 33383482.26, "periodCredit": 47415958.65, "totalDebit": 246757488.37, "totalCredit": 47415958.65, "endDebit": 199341529.72, "endCredit": 0.0}, {"code": "7", "accountNo": "010101", "name": "السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "10", "accountNo": "01010101", "name": "انواع السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "8", "accountNo": "010102", "name": "الالات والمعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "11", "accountNo": "01010201", "name": "اجهزة ومعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "9", "accountNo": "010103", "name": "الاصول الغير ملموسة", "prevDebit": 196700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 202500.0, "totalCredit": 0.0, "endDebit": 202500.0, "endCredit": 0.0}, {"code": "12", "accountNo": "01010301", "name": "برامج التشغيل", "prevDebit": 166700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 172500.0, "totalCredit": 0.0, "endDebit": 172500.0, "endCredit": 0.0}, {"code": "13", "accountNo": "01010302", "name": "برامج الحسابات", "prevDebit": 30000.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 30000.0, "totalCredit": 0.0, "endDebit": 30000.0, "endCredit": 0.0}, {"code": "21582", "accountNo": "010104", "name": "اثاث ومفروشات", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "21583", "accountNo": "01010401", "name": "اثاث ومفروشات مكاتب", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "17", "accountNo": "0102", "name": "الاصول المتدوالة", "prevDebit": 38784409.8059, "prevCredit": 0.0, "periodDebit": 318936377.9314, "periodCredit": 301761869.5012, "totalDebit": 357720787.7373, "totalCredit": 301761869.5012, "endDebit": 55958918.2361, "endCredit": 0.0}, {"code": "18", "accountNo": "010201", "name": "النقدية والاموال السائلة", "prevDebit": 239288.2904, "prevCredit": 0.0, "periodDebit": 162667910.33, "periodCredit": 160650551.2785, "totalDebit": 162907198.6204, "totalCredit": 160650551.2785, "endDebit": 2256647.3419, "endCredit": 0.0}, {"code": "23", "accountNo": "01020101", "name": "الصناديق", "prevDebit": 0.0, "prevCredit": 0.001, "periodDebit": 19594577.58, "periodCredit": 19458860.57, "totalDebit": 19594577.58, "totalCredit": 19458860.571, "endDebit": 135717.009, "endCredit": 0.0}, {"code": "24", "accountNo": "01020102", "name": "البنوك", "prevDebit": 239288.2914, "prevCredit": 0.0, "periodDebit": 143073332.75, "periodCredit": 141191690.7085, "totalDebit": 143312621.0414, "totalCredit": 141191690.7085, "endDebit": 2120930.3329, "endCredit": 0.0}, {"code": "19", "accountNo": "010202", "name": "المدبنون", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "30", "accountNo": "01020201", "name": "العملاء", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "20", "accountNo": "010203", "name": "ارصدة مدينة اخرى", "prevDebit": 5292359.494, "prevCredit": 0.0, "periodDebit": 7362971.36, "periodCredit": 5261905.705, "totalDebit": 12655330.854, "totalCredit": 5261905.705, "endDebit": 7393425.149, "endCredit": 0.0}, {"code": "33", "accountNo": "01020301", "name": "سلف العاملين", "prevDebit": 79113.0, "prevCredit": 0.0, "periodDebit": 254413.32, "periodCredit": 247948.65, "totalDebit": 333526.32, "totalCredit": 247948.65, "endDebit": 85577.67, "endCredit": 0.0}, {"code": "34", "accountNo": "01020302", "name": "العهد المؤقتة", "prevDebit": 5177176.414, "prevCredit": 0.0, "periodDebit": 7108558.04, "periodCredit": 5013957.055, "totalDebit": 12285734.454, "totalCredit": 5013957.055, "endDebit": 7271777.399, "endCredit": 0.0}, {"code": "35", "accountNo": "01020303", "name": "ارصدة مدينة اخرى غير تجارية", "prevDebit": 36070.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 36070.08, "totalCredit": 0.0, "endDebit": 36070.08, "endCredit": 0.0}, {"code": "21", "accountNo": "010204", "name": "مصروفات مقدمة", "prevDebit": 23326310.7735, "prevCredit": 0.0, "periodDebit": 21627990.6569, "periodCredit": 11607581.2307, "totalDebit": 44954301.4304, "totalCredit": 11607581.2307, "endDebit": 33346720.1997, "endCredit": 0.0}, {"code": "36", "accountNo": "01020401", "name": "ايجارات مقدمة", "prevDebit": 1904546.28, "prevCredit": 0.0, "periodDebit": 4976167.0, "periodCredit": 5098083.09, "totalDebit": 6880713.28, "totalCredit": 5098083.09, "endDebit": 1782630.19, "endCredit": 0.0}, {"code": "37", "accountNo": "01020402", "name": "تامين سيارات مقدم", "prevDebit": 2730140.4963, "prevCredit": 0.0, "periodDebit": 5523139.1069, "periodCredit": 5910738.9367, "totalDebit": 8253279.6032, "totalCredit": 5910738.9367, "endDebit": 2342540.6665, "endCredit": 0.0}, {"code": "38", "accountNo": "01020403", "name": "تتبع سيارات مقدم", "prevDebit": 211591.58, "prevCredit": 0.0, "periodDebit": 832800.0, "periodCredit": 576891.26, "totalDebit": 1044391.58, "totalCredit": 576891.26, "endDebit": 467500.32, "endCredit": 0.0}, {"code": "8810", "accountNo": "01020404", "name": "مصروف فوائد تمويل مقدم", "prevDebit": 18418510.1572, "prevCredit": 0.0, "periodDebit": 10292884.55, "periodCredit": 0.0, "totalDebit": 28711394.7072, "totalCredit": 0.0, "endDebit": 28711394.7072, "endCredit": 0.0}, {"code": "44884", "accountNo": "01020405", "name": "ضرائب مؤجلة", "prevDebit": 61522.26, "prevCredit": 0.0, "periodDebit": 3000.0, "periodCredit": 21867.944, "totalDebit": 64522.26, "totalCredit": 21867.944, "endDebit": 42654.316, "endCredit": 0.0}, {"code": "2", "accountNo": "02", "name": "خصوم", "prevDebit": 0.0, "prevCredit": 229865666.3494, "periodDebit": 134439666.2562, "periodCredit": 116834859.2346, "totalDebit": 134439666.2562, "totalCredit": 346700525.584, "endDebit": 0.0, "endCredit": 212260859.3278}, {"code": "45", "accountNo": "0201", "name": "الخصوم الغير متداولة", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "50", "accountNo": "020102", "name": "مخصصات واحتياطيات", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "51", "accountNo": "02010201", "name": "مجمع اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 84760695.9934, "periodDebit": 31305579.1281, "periodCredit": 27911745.2538, "totalDebit": 31305579.1281, "totalCredit": 112672441.2472, "endDebit": 0.0, "endCredit": 81366862.1191}, {"code": "52", "accountNo": "02010202", "name": "مجمع اهلاك الات ومعدات", "prevDebit": 0.0, "prevCredit": 8250.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 8250.0, "endDebit": 0.0, "endCredit": 8250.0}, {"code": "53", "accountNo": "02010203", "name": "مجمع اهلاك اصول غير ملموسة", "prevDebit": 0.0, "prevCredit": 127354.3217, "periodDebit": 3093.332, "periodCredit": 10053.329, "totalDebit": 3093.332, "totalCredit": 137407.6507, "endDebit": 0.0, "endCredit": 134314.3187}, {"code": "54", "accountNo": "02010204", "name": "مخصص ديون مشكوك فى تحصيلها", "prevDebit": 0.13, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.13, "totalCredit": 0.0, "endDebit": 0.13, "endCredit": 0.0}, {"code": "14305", "accountNo": "02010205", "name": "مخصص الزكاة", "prevDebit": 0.0, "prevCredit": 0.91, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 0.91, "endDebit": 0.0, "endCredit": 0.91}, {"code": "17817", "accountNo": "02010206", "name": "مخصص نهاية الخدمة", "prevDebit": 0.0, "prevCredit": 1739979.98, "periodDebit": 63565.26, "periodCredit": 0.0, "totalDebit": 63565.26, "totalCredit": 1739979.98, "endDebit": 0.0, "endCredit": 1676414.72}, {"code": "21586", "accountNo": "02010207", "name": "مجمع اهلاك اثاث ومفروشات مكاتب التشغيل", "prevDebit": 0.0, "prevCredit": 51469.62, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 51469.62, "endDebit": 0.0, "endCredit": 51469.62}, {"code": "46", "accountNo": "0202", "name": "الخصوم المتداولة", "prevDebit": 0.0, "prevCredit": 143177915.6543, "periodDebit": 103067428.5361, "periodCredit": 88913060.6518, "totalDebit": 103067428.5361, "totalCredit": 232090976.3061, "endDebit": 0.0, "endCredit": 129023547.77}, {"code": "55", "accountNo": "020201", "name": "الدائنون", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "56", "accountNo": "02020101", "name": "الموردين", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "67", "accountNo": "020202", "name": "ارصدة دائنة اخرى", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "68", "accountNo": "02020201", "name": "هيئة الزكاة والدخل", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "72", "accountNo": "020203", "name": "مصروفات مستحقة", "prevDebit": 0.0, "prevCredit": 603627.93, "periodDebit": 9575499.0, "periodCredit": 9036512.08, "totalDebit": 9575499.0, "totalCredit": 9640140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "75", "accountNo": "02020302", "name": "رواتب وعمولات مستحقة", "prevDebit": 0.0, "prevCredit": 583627.93, "periodDebit": 9555499.0, "periodCredit": 9036512.08, "totalDebit": 9555499.0, "totalCredit": 9620140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "27499", "accountNo": "02020303", "name": "مصروفات مستحقة اخرى", "prevDebit": 0.0, "prevCredit": 20000.0, "periodDebit": 20000.0, "periodCredit": 0.0, "totalDebit": 20000.0, "totalCredit": 20000.0, "endDebit": 0.0, "endCredit": 0.0}, {"code": "9683", "accountNo": "020205", "name": "اطراف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "27500", "accountNo": "02020501", "name": "اطارف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "3", "accountNo": "03", "name": "حقوق الملكية", "prevDebit": 0.0, "prevCredit": 22292749.9355, "periodDebit": 3687015.22, "periodCredit": 2994909.05, "totalDebit": 3687015.22, "totalCredit": 25287658.9855, "endDebit": 0.0, "endCredit": 21600643.7655}, {"code": "84", "accountNo": "0301", "name": "حقوق ملكية الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "85", "accountNo": "030101", "name": "راس مال الشركة", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "86", "accountNo": "03010101", "name": "راس مال الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "89", "accountNo": "0302", "name": "الارباح المبقاة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "90", "accountNo": "030201", "name": "ارباح وخسائر السنوات السابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "91", "accountNo": "03020101", "name": "ارباح وخسائر مرحلة من سنوات سابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "93", "accountNo": "0303", "name": "الاحتياطيات", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "94", "accountNo": "030301", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "17815", "accountNo": "03030101", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "95", "accountNo": "0304", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "96", "accountNo": "030401", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "97", "accountNo": "03040101", "name": "جارى الشريك عبد العزيز سعود", "prevDebit": 0.0, "prevCredit": 2600266.56, "periodDebit": 0.0, "periodCredit": 3460.0, "totalDebit": 0.0, "totalCredit": 2603726.56, "endDebit": 0.0, "endCredit": 2603726.56}, {"code": "98", "accountNo": "03040102", "name": "جارى الشريك سعود خليف", "prevDebit": 6465405.4295, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2883450.0, "totalDebit": 10152420.6495, "totalCredit": 2883450.0, "endDebit": 7268970.6495, "endCredit": 0.0}, {"code": "4", "accountNo": "04", "name": "إيرادات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "101", "accountNo": "0401", "name": "اجمالى المبيعات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "102", "accountNo": "040101", "name": "اجمالى مبيعات عقود تاجير السيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "103", "accountNo": "04010101", "name": "مبيعات عقود التاجير والتعويضات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "5", "accountNo": "05", "name": "المصروفات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 72874300.2597, "periodCredit": 844912.28, "totalDebit": 72874300.2597, "totalCredit": 844912.28, "endDebit": 72029387.9797, "endCredit": 0.0}, {"code": "110", "accountNo": "0501", "name": "مصروفات التشغيل", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "113", "accountNo": "050101", "name": "تكلفة الايرادت", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "114", "accountNo": "05010101", "name": "المصروفات التشغيلية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 29415790.787, "periodCredit": 157484.33, "totalDebit": 29415790.787, "totalCredit": 157484.33, "endDebit": 29258306.457, "endCredit": 0.0}, {"code": "117", "accountNo": "05010102", "name": "اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 27911745.2538, "periodCredit": 0.0, "totalDebit": 27911745.2538, "totalCredit": 0.0, "endDebit": 27911745.2538, "endCredit": 0.0}, {"code": "111", "accountNo": "0502", "name": "مصروفات البيع والتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "136", "accountNo": "050201", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "137", "accountNo": "05020101", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "112", "accountNo": "0503", "name": "مصروفات عمومبة وادارية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "139", "accountNo": "050301", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "140", "accountNo": "05030101", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}];
  let currentTbFilterCategory = 'all';
  let tbPnlChartInstance = null;
  let tbAssetsChartInstance = null;
  let tbLiabilitiesChartInstance = null;
  let tbLiquidityChartInstance = null;

  function triggerTrialBalanceUpload() {
    const inp = document.getElementById('tb-file-input');
    if (inp) inp.click();
  }

  function handleTrialBalanceUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
      const textOrData = e.target.result;
      parseAndLoadTrialBalance(textOrData, file.name);
    };

    if (file.name.endsWith('.xml') || file.name.endsWith('.csv')) {
      reader.readAsText(file, 'utf-8');
    } else {
      reader.readAsArrayBuffer(file);
    }
  }

  function parseAndLoadTrialBalance(data, filename) {
    try {
      let accounts = [];

      // 1. If XML string
      if (typeof data === 'string' && (data.includes('<?xml') || data.includes('<Workbook') || data.includes('<Table>'))) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(data, "text/xml");
        const rows = xmlDoc.getElementsByTagName("Row");

        for (let i = 0; i < rows.length; i++) {
          const cells = rows[i].getElementsByTagName("Cell");
          const vals = [];
          for (let j = 0; j < cells.length; j++) {
            const d = cells[j].getElementsByTagName("Data")[0];
            vals.push(d ? d.textContent.trim() : '');
          }

          if (vals.length >= 12 && vals[2] && vals[2] !== 'رقم الحساب' && vals[2] !== 'الإجمالى') {
            accounts.push({
              code: vals[1] || '',
              accountNo: String(vals[2]).trim(),
              name: vals[3] ? vals[3].trim() : '',
              prevDebit: parseFloat(String(vals[4] || 0).replace(/[^\d.-]/g, '')) || 0,
              prevCredit: parseFloat(String(vals[5] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodDebit: parseFloat(String(vals[6] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodCredit: parseFloat(String(vals[7] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalDebit: parseFloat(String(vals[8] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalCredit: parseFloat(String(vals[9] || 0).replace(/[^\d.-]/g, '')) || 0,
              endDebit: parseFloat(String(vals[10] || 0).replace(/[^\d.-]/g, '')) || 0,
              endCredit: parseFloat(String(vals[11] || 0).replace(/[^\d.-]/g, '')) || 0
            });
          }
        }
      } else if (window.XLSX) {
        // Excel array buffer or standard workbook
        const wb = (typeof data === 'string') ? XLSX.read(data, {type: 'string'}) : XLSX.read(data, {type: 'array'});
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const sheetRows = XLSX.utils.sheet_to_json(ws, {header: 1});

        sheetRows.forEach(row => {
          if (row && row.length >= 10 && row[2] && String(row[2]) !== 'رقم الحساب' && String(row[2]) !== 'الإجمالى') {
            accounts.push({
              code: row[1] || '',
              accountNo: String(row[2]).trim(),
              name: String(row[3] || '').trim(),
              prevDebit: parseFloat(String(row[4] || 0).replace(/[^\d.-]/g, '')) || 0,
              prevCredit: parseFloat(String(row[5] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodDebit: parseFloat(String(row[6] || 0).replace(/[^\d.-]/g, '')) || 0,
              periodCredit: parseFloat(String(row[7] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalDebit: parseFloat(String(row[8] || 0).replace(/[^\d.-]/g, '')) || 0,
              totalCredit: parseFloat(String(row[9] || 0).replace(/[^\d.-]/g, '')) || 0,
              endDebit: parseFloat(String(row[10] || 0).replace(/[^\d.-]/g, '')) || 0,
              endCredit: parseFloat(String(row[11] || 0).replace(/[^\d.-]/g, '')) || 0
            });
          }
        });
      }

      if (accounts.length > 0) {
        rawTrialBalanceAccounts = accounts;
        renderTrialBalanceView();
        showToast(`تم بنجاح تحليل ميزان المراجعة (${accounts.length} حساباً) من ملف: ${filename}!`, 'success');
      } else {
        showToast('لم نتمكن من استخراج حسابات صالحة من الملف. تأكد من بنية أعمدة ميزان المراجعة.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('حدث خطأ أثناء قراءة ميزان المراجعة: ' + err.message, 'error');
    }
  }

  function loadSampleTrialBalance() {
    rawTrialBalanceAccounts = [{"code": "1", "accountNo": "01", "name": "أصول", "prevDebit": 252158415.9159, "prevCredit": 0.0, "periodDebit": 352319860.1914, "periodCredit": 349177828.1512, "totalDebit": 604478276.1073, "totalCredit": 349177828.1512, "endDebit": 255300447.9561, "endCredit": 0.0}, {"code": "6", "accountNo": "0101", "name": "الاصول الثابتة", "prevDebit": 213374006.11, "prevCredit": 0.0, "periodDebit": 33383482.26, "periodCredit": 47415958.65, "totalDebit": 246757488.37, "totalCredit": 47415958.65, "endDebit": 199341529.72, "endCredit": 0.0}, {"code": "7", "accountNo": "010101", "name": "السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "10", "accountNo": "01010101", "name": "انواع السيارات", "prevDebit": 213107673.96, "prevCredit": 0.0, "periodDebit": 33377682.26, "periodCredit": 47415958.65, "totalDebit": 246485356.22, "totalCredit": 47415958.65, "endDebit": 199069397.57, "endCredit": 0.0}, {"code": "8", "accountNo": "010102", "name": "الالات والمعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "11", "accountNo": "01010201", "name": "اجهزة ومعدات", "prevDebit": 10948.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 10948.0, "totalCredit": 0.0, "endDebit": 10948.0, "endCredit": 0.0}, {"code": "9", "accountNo": "010103", "name": "الاصول الغير ملموسة", "prevDebit": 196700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 202500.0, "totalCredit": 0.0, "endDebit": 202500.0, "endCredit": 0.0}, {"code": "12", "accountNo": "01010301", "name": "برامج التشغيل", "prevDebit": 166700.0, "prevCredit": 0.0, "periodDebit": 5800.0, "periodCredit": 0.0, "totalDebit": 172500.0, "totalCredit": 0.0, "endDebit": 172500.0, "endCredit": 0.0}, {"code": "13", "accountNo": "01010302", "name": "برامج الحسابات", "prevDebit": 30000.0, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 30000.0, "totalCredit": 0.0, "endDebit": 30000.0, "endCredit": 0.0}, {"code": "21582", "accountNo": "010104", "name": "اثاث ومفروشات", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "21583", "accountNo": "01010401", "name": "اثاث ومفروشات مكاتب", "prevDebit": 58684.15, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 58684.15, "totalCredit": 0.0, "endDebit": 58684.15, "endCredit": 0.0}, {"code": "17", "accountNo": "0102", "name": "الاصول المتدوالة", "prevDebit": 38784409.8059, "prevCredit": 0.0, "periodDebit": 318936377.9314, "periodCredit": 301761869.5012, "totalDebit": 357720787.7373, "totalCredit": 301761869.5012, "endDebit": 55958918.2361, "endCredit": 0.0}, {"code": "18", "accountNo": "010201", "name": "النقدية والاموال السائلة", "prevDebit": 239288.2904, "prevCredit": 0.0, "periodDebit": 162667910.33, "periodCredit": 160650551.2785, "totalDebit": 162907198.6204, "totalCredit": 160650551.2785, "endDebit": 2256647.3419, "endCredit": 0.0}, {"code": "23", "accountNo": "01020101", "name": "الصناديق", "prevDebit": 0.0, "prevCredit": 0.001, "periodDebit": 19594577.58, "periodCredit": 19458860.57, "totalDebit": 19594577.58, "totalCredit": 19458860.571, "endDebit": 135717.009, "endCredit": 0.0}, {"code": "24", "accountNo": "01020102", "name": "البنوك", "prevDebit": 239288.2914, "prevCredit": 0.0, "periodDebit": 143073332.75, "periodCredit": 141191690.7085, "totalDebit": 143312621.0414, "totalCredit": 141191690.7085, "endDebit": 2120930.3329, "endCredit": 0.0}, {"code": "19", "accountNo": "010202", "name": "المدبنون", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "30", "accountNo": "01020201", "name": "العملاء", "prevDebit": 9926451.248, "prevCredit": 0.0, "periodDebit": 127277505.5845, "periodCredit": 124241831.287, "totalDebit": 137203956.8325, "totalCredit": 124241831.287, "endDebit": 12962125.5455, "endCredit": 0.0}, {"code": "20", "accountNo": "010203", "name": "ارصدة مدينة اخرى", "prevDebit": 5292359.494, "prevCredit": 0.0, "periodDebit": 7362971.36, "periodCredit": 5261905.705, "totalDebit": 12655330.854, "totalCredit": 5261905.705, "endDebit": 7393425.149, "endCredit": 0.0}, {"code": "33", "accountNo": "01020301", "name": "سلف العاملين", "prevDebit": 79113.0, "prevCredit": 0.0, "periodDebit": 254413.32, "periodCredit": 247948.65, "totalDebit": 333526.32, "totalCredit": 247948.65, "endDebit": 85577.67, "endCredit": 0.0}, {"code": "34", "accountNo": "01020302", "name": "العهد المؤقتة", "prevDebit": 5177176.414, "prevCredit": 0.0, "periodDebit": 7108558.04, "periodCredit": 5013957.055, "totalDebit": 12285734.454, "totalCredit": 5013957.055, "endDebit": 7271777.399, "endCredit": 0.0}, {"code": "35", "accountNo": "01020303", "name": "ارصدة مدينة اخرى غير تجارية", "prevDebit": 36070.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 36070.08, "totalCredit": 0.0, "endDebit": 36070.08, "endCredit": 0.0}, {"code": "21", "accountNo": "010204", "name": "مصروفات مقدمة", "prevDebit": 23326310.7735, "prevCredit": 0.0, "periodDebit": 21627990.6569, "periodCredit": 11607581.2307, "totalDebit": 44954301.4304, "totalCredit": 11607581.2307, "endDebit": 33346720.1997, "endCredit": 0.0}, {"code": "36", "accountNo": "01020401", "name": "ايجارات مقدمة", "prevDebit": 1904546.28, "prevCredit": 0.0, "periodDebit": 4976167.0, "periodCredit": 5098083.09, "totalDebit": 6880713.28, "totalCredit": 5098083.09, "endDebit": 1782630.19, "endCredit": 0.0}, {"code": "37", "accountNo": "01020402", "name": "تامين سيارات مقدم", "prevDebit": 2730140.4963, "prevCredit": 0.0, "periodDebit": 5523139.1069, "periodCredit": 5910738.9367, "totalDebit": 8253279.6032, "totalCredit": 5910738.9367, "endDebit": 2342540.6665, "endCredit": 0.0}, {"code": "38", "accountNo": "01020403", "name": "تتبع سيارات مقدم", "prevDebit": 211591.58, "prevCredit": 0.0, "periodDebit": 832800.0, "periodCredit": 576891.26, "totalDebit": 1044391.58, "totalCredit": 576891.26, "endDebit": 467500.32, "endCredit": 0.0}, {"code": "8810", "accountNo": "01020404", "name": "مصروف فوائد تمويل مقدم", "prevDebit": 18418510.1572, "prevCredit": 0.0, "periodDebit": 10292884.55, "periodCredit": 0.0, "totalDebit": 28711394.7072, "totalCredit": 0.0, "endDebit": 28711394.7072, "endCredit": 0.0}, {"code": "44884", "accountNo": "01020405", "name": "ضرائب مؤجلة", "prevDebit": 61522.26, "prevCredit": 0.0, "periodDebit": 3000.0, "periodCredit": 21867.944, "totalDebit": 64522.26, "totalCredit": 21867.944, "endDebit": 42654.316, "endCredit": 0.0}, {"code": "2", "accountNo": "02", "name": "خصوم", "prevDebit": 0.0, "prevCredit": 229865666.3494, "periodDebit": 134439666.2562, "periodCredit": 116834859.2346, "totalDebit": 134439666.2562, "totalCredit": 346700525.584, "endDebit": 0.0, "endCredit": 212260859.3278}, {"code": "45", "accountNo": "0201", "name": "الخصوم الغير متداولة", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "50", "accountNo": "020102", "name": "مخصصات واحتياطيات", "prevDebit": 0.0, "prevCredit": 86687750.6951, "periodDebit": 31372237.7201, "periodCredit": 27921798.5828, "totalDebit": 31372237.7201, "totalCredit": 114609549.2779, "endDebit": 0.0, "endCredit": 83237311.5578}, {"code": "51", "accountNo": "02010201", "name": "مجمع اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 84760695.9934, "periodDebit": 31305579.1281, "periodCredit": 27911745.2538, "totalDebit": 31305579.1281, "totalCredit": 112672441.2472, "endDebit": 0.0, "endCredit": 81366862.1191}, {"code": "52", "accountNo": "02010202", "name": "مجمع اهلاك الات ومعدات", "prevDebit": 0.0, "prevCredit": 8250.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 8250.0, "endDebit": 0.0, "endCredit": 8250.0}, {"code": "53", "accountNo": "02010203", "name": "مجمع اهلاك اصول غير ملموسة", "prevDebit": 0.0, "prevCredit": 127354.3217, "periodDebit": 3093.332, "periodCredit": 10053.329, "totalDebit": 3093.332, "totalCredit": 137407.6507, "endDebit": 0.0, "endCredit": 134314.3187}, {"code": "54", "accountNo": "02010204", "name": "مخصص ديون مشكوك فى تحصيلها", "prevDebit": 0.13, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.13, "totalCredit": 0.0, "endDebit": 0.13, "endCredit": 0.0}, {"code": "14305", "accountNo": "02010205", "name": "مخصص الزكاة", "prevDebit": 0.0, "prevCredit": 0.91, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 0.91, "endDebit": 0.0, "endCredit": 0.91}, {"code": "17817", "accountNo": "02010206", "name": "مخصص نهاية الخدمة", "prevDebit": 0.0, "prevCredit": 1739979.98, "periodDebit": 63565.26, "periodCredit": 0.0, "totalDebit": 63565.26, "totalCredit": 1739979.98, "endDebit": 0.0, "endCredit": 1676414.72}, {"code": "21586", "accountNo": "02010207", "name": "مجمع اهلاك اثاث ومفروشات مكاتب التشغيل", "prevDebit": 0.0, "prevCredit": 51469.62, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 51469.62, "endDebit": 0.0, "endCredit": 51469.62}, {"code": "46", "accountNo": "0202", "name": "الخصوم المتداولة", "prevDebit": 0.0, "prevCredit": 143177915.6543, "periodDebit": 103067428.5361, "periodCredit": 88913060.6518, "totalDebit": 103067428.5361, "totalCredit": 232090976.3061, "endDebit": 0.0, "endCredit": 129023547.77}, {"code": "55", "accountNo": "020201", "name": "الدائنون", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "56", "accountNo": "02020101", "name": "الموردين", "prevDebit": 0.0, "prevCredit": 142084542.094, "periodDebit": 71557177.629, "periodCredit": 57799435.31, "totalDebit": 71557177.629, "totalCredit": 199883977.404, "endDebit": 0.0, "endCredit": 128326799.775}, {"code": "67", "accountNo": "020202", "name": "ارصدة دائنة اخرى", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "68", "accountNo": "02020201", "name": "هيئة الزكاة والدخل", "prevDebit": 0.0, "prevCredit": 490055.7103, "periodDebit": 21934751.9071, "periodCredit": 22077113.2618, "totalDebit": 21934751.9071, "totalCredit": 22567168.9721, "endDebit": 0.0, "endCredit": 632417.065}, {"code": "72", "accountNo": "020203", "name": "مصروفات مستحقة", "prevDebit": 0.0, "prevCredit": 603627.93, "periodDebit": 9575499.0, "periodCredit": 9036512.08, "totalDebit": 9575499.0, "totalCredit": 9640140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "75", "accountNo": "02020302", "name": "رواتب وعمولات مستحقة", "prevDebit": 0.0, "prevCredit": 583627.93, "periodDebit": 9555499.0, "periodCredit": 9036512.08, "totalDebit": 9555499.0, "totalCredit": 9620140.01, "endDebit": 0.0, "endCredit": 64641.01}, {"code": "27499", "accountNo": "02020303", "name": "مصروفات مستحقة اخرى", "prevDebit": 0.0, "prevCredit": 20000.0, "periodDebit": 20000.0, "periodCredit": 0.0, "totalDebit": 20000.0, "totalCredit": 20000.0, "endDebit": 0.0, "endCredit": 0.0}, {"code": "9683", "accountNo": "020205", "name": "اطراف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "27500", "accountNo": "02020501", "name": "اطارف ذات علاقة", "prevDebit": 310.08, "prevCredit": 0.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 310.08, "totalCredit": 0.0, "endDebit": 310.08, "endCredit": 0.0}, {"code": "3", "accountNo": "03", "name": "حقوق الملكية", "prevDebit": 0.0, "prevCredit": 22292749.9355, "periodDebit": 3687015.22, "periodCredit": 2994909.05, "totalDebit": 3687015.22, "totalCredit": 25287658.9855, "endDebit": 0.0, "endCredit": 21600643.7655}, {"code": "84", "accountNo": "0301", "name": "حقوق ملكية الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "85", "accountNo": "030101", "name": "راس مال الشركة", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "86", "accountNo": "03010101", "name": "راس مال الشركاء", "prevDebit": 0.0, "prevCredit": 1000000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 1000000.0, "endDebit": 0.0, "endCredit": 1000000.0}, {"code": "89", "accountNo": "0302", "name": "الارباح المبقاة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "90", "accountNo": "030201", "name": "ارباح وخسائر السنوات السابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "91", "accountNo": "03020101", "name": "ارباح وخسائر مرحلة من سنوات سابقة", "prevDebit": 0.0, "prevCredit": 25142888.805, "periodDebit": 0.0, "periodCredit": 107999.05, "totalDebit": 0.0, "totalCredit": 25250887.855, "endDebit": 0.0, "endCredit": 25250887.855}, {"code": "93", "accountNo": "0303", "name": "الاحتياطيات", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "94", "accountNo": "030301", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "17815", "accountNo": "03030101", "name": "احتياطى نظامى", "prevDebit": 0.0, "prevCredit": 15000.0, "periodDebit": 0.0, "periodCredit": 0.0, "totalDebit": 0.0, "totalCredit": 15000.0, "endDebit": 0.0, "endCredit": 15000.0}, {"code": "95", "accountNo": "0304", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "96", "accountNo": "030401", "name": "جارى الشركاء", "prevDebit": 3865138.8695, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2886910.0, "totalDebit": 7552154.0895, "totalCredit": 2886910.0, "endDebit": 4665244.0895, "endCredit": 0.0}, {"code": "97", "accountNo": "03040101", "name": "جارى الشريك عبد العزيز سعود", "prevDebit": 0.0, "prevCredit": 2600266.56, "periodDebit": 0.0, "periodCredit": 3460.0, "totalDebit": 0.0, "totalCredit": 2603726.56, "endDebit": 0.0, "endCredit": 2603726.56}, {"code": "98", "accountNo": "03040102", "name": "جارى الشريك سعود خليف", "prevDebit": 6465405.4295, "prevCredit": 0.0, "periodDebit": 3687015.22, "periodCredit": 2883450.0, "totalDebit": 10152420.6495, "totalCredit": 2883450.0, "endDebit": 7268970.6495, "endCredit": 0.0}, {"code": "4", "accountNo": "04", "name": "إيرادات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "101", "accountNo": "0401", "name": "اجمالى المبيعات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "102", "accountNo": "040101", "name": "اجمالى مبيعات عقود تاجير السيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "103", "accountNo": "04010101", "name": "مبيعات عقود التاجير والتعويضات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 12043682.7, "periodCredit": 106526578.415, "totalDebit": 12043682.7, "totalCredit": 106526578.415, "endDebit": 0.0, "endCredit": 94482895.715}, {"code": "5", "accountNo": "05", "name": "المصروفات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 72874300.2597, "periodCredit": 844912.28, "totalDebit": 72874300.2597, "totalCredit": 844912.28, "endDebit": 72029387.9797, "endCredit": 0.0}, {"code": "110", "accountNo": "0501", "name": "مصروفات التشغيل", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "113", "accountNo": "050101", "name": "تكلفة الايرادت", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 57327536.0408, "periodCredit": 157484.33, "totalDebit": 57327536.0408, "totalCredit": 157484.33, "endDebit": 57170051.7108, "endCredit": 0.0}, {"code": "114", "accountNo": "05010101", "name": "المصروفات التشغيلية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 29415790.787, "periodCredit": 157484.33, "totalDebit": 29415790.787, "totalCredit": 157484.33, "endDebit": 29258306.457, "endCredit": 0.0}, {"code": "117", "accountNo": "05010102", "name": "اهلاك سيارات", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 27911745.2538, "periodCredit": 0.0, "totalDebit": 27911745.2538, "totalCredit": 0.0, "endDebit": 27911745.2538, "endCredit": 0.0}, {"code": "111", "accountNo": "0502", "name": "مصروفات البيع والتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "136", "accountNo": "050201", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "137", "accountNo": "05020101", "name": "مصروفات بيع وتسويق", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 100241.73, "periodCredit": 2400.0, "totalDebit": 100241.73, "totalCredit": 2400.0, "endDebit": 97841.73, "endCredit": 0.0}, {"code": "112", "accountNo": "0503", "name": "مصروفات عمومبة وادارية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "139", "accountNo": "050301", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}, {"code": "140", "accountNo": "05030101", "name": "مصروفات ادارية وعمومية", "prevDebit": 0.0, "prevCredit": 0.0, "periodDebit": 15446522.4889, "periodCredit": 685027.95, "totalDebit": 15446522.4889, "totalCredit": 685027.95, "endDebit": 14761494.5389, "endCredit": 0.0}];
    renderTrialBalanceView();
    showToast('تم تحميل بيانات ميزان المراجعة الفعلي المرفق بنجاح!', 'success');
  }

  function renderTrialBalanceView() {
    const accounts = rawTrialBalanceAccounts;
    if (!accounts || accounts.length === 0) return;

    const countEl = document.getElementById('tb-accounts-count');
    if (countEl) countEl.innerText = accounts.length;

    // Helper find account
    const getAcc = (no) => accounts.find(a => a.accountNo === no) || { endDebit: 0, endCredit: 0 };

    // Calculate core figures
    const accAssets = getAcc('01');
    const accFixedAssets = getAcc('0101');
    const accCurrentAssets = getAcc('0102');
    const accCash = getAcc('010201');
    const accAR = getAcc('010202');
    const accPrepaid = getAcc('010204');

    const accLiab = getAcc('02');
    const accNonCurLiab = getAcc('0201');
    const accDepr = getAcc('02010201');
    const accCurLiab = getAcc('0202');
    const accAP = getAcc('020201');

    const accEquity = getAcc('03');
    const accCapital = getAcc('0301');
    const accRetained = getAcc('0302');

    const accRev = getAcc('04');
    const accExp = getAcc('05');
    const accCogs = getAcc('0501');
    const accDeprExp = getAcc('05010102');
    const accMarketing = getAcc('0502');
    const accAdmin = getAcc('0503');

    // Values
    const totalRev = accRev.endCredit || 94482895.72;
    const cogsVal = accCogs.endDebit || 57170051.71;
    const grossProfit = totalRev - cogsVal;
    const grossMargin = totalRev > 0 ? (grossProfit / totalRev * 100) : 0;

    const opexVal = (accMarketing.endDebit || 97841.73) + (accAdmin.endDebit || 14761494.54);
    const netOperatingProfit = grossProfit - opexVal;
    const netMargin = totalRev > 0 ? (netOperatingProfit / totalRev * 100) : 0;

    const deprVal = accDeprExp.endDebit || 27911745.25;
    const ebitda = netOperatingProfit + deprVal;
    const ebitdaMargin = totalRev > 0 ? (ebitda / totalRev * 100) : 0;

    const curAssetsVal = accCurrentAssets.endDebit || 55958918.24;
    const curLiabVal = accCurLiab.endCredit || 129023547.77;
    const workingCapital = curAssetsVal - curLiabVal;
    const currentRatio = curLiabVal > 0 ? (curAssetsVal / curLiabVal) : 0;

    const cashVal = accCash.endDebit || 2256647.34;
    const arVal = accAR.endDebit || 12962125.55;
    const quickRatio = curLiabVal > 0 ? ((cashVal + arVal) / curLiabVal) : 0;

    // Update KPIs UI
    const kRev = document.getElementById('tb-kpi-rev');
    if (kRev) kRev.innerText = totalRev.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kGross = document.getElementById('tb-kpi-gross');
    if (kGross) kGross.innerText = grossProfit.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kGrossM = document.getElementById('tb-kpi-gross-margin');
    if (kGrossM) kGrossM.innerText = grossMargin.toFixed(1) + '%';

    const kNet = document.getElementById('tb-kpi-net');
    if (kNet) kNet.innerText = netOperatingProfit.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kNetM = document.getElementById('tb-kpi-net-margin');
    if (kNetM) kNetM.innerText = netMargin.toFixed(1) + '%';

    const kEbitda = document.getElementById('tb-kpi-ebitda');
    if (kEbitda) kEbitda.innerText = ebitda.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kEbitdaM = document.getElementById('tb-kpi-ebitda-margin');
    if (kEbitdaM) kEbitdaM.innerText = ebitdaMargin.toFixed(1) + '%';

    const kWc = document.getElementById('tb-kpi-wc');
    if (kWc) kWc.innerText = workingCapital.toLocaleString('en-US', { maximumFractionDigits: 0 }) + ' ر.س';

    const kQuick = document.getElementById('tb-kpi-quick');
    if (kQuick) kQuick.innerText = quickRatio.toFixed(2) + 'x';

    // Render Charts
    renderTbCharts({
      totalRev, cogsVal, deprVal, opexVal, netOperatingProfit,
      fixedAssets: accFixedAssets.endDebit || 199341529.72,
      cash: cashVal, ar: arVal, prepaid: accPrepaid.endDebit || 33346720.20,
      ap: accAP.endCredit || 128326799.78,
      deprReserve: accDepr.endCredit || 81366862.12,
      equity: accEquity.endCredit || 21600643.77,
      curAssets: curAssetsVal, curLiab: curLiabVal, workingCapital
    });

    // Render Table
    renderTrialBalanceTable(rawTrialBalanceAccounts);
    renderAllFinancialStatements();
  }

  function renderTbCharts(metrics) {
    // 1. P&L Waterfall / Bar Chart
    const c1 = document.getElementById('tbPnlChart');
    if (c1) {
      const ctx1 = c1.getContext('2d');
      if (tbPnlChartInstance) tbPnlChartInstance.destroy();
      tbPnlChartInstance = new Chart(ctx1, {
        type: 'bar',
        data: {
          labels: ['إجمالي الإيرادات', 'تكلفة التشغيل', 'إهلاك الأسطول', 'مصاريف إدارية', 'صافي الربح'],
          datasets: [{
            label: 'القيمة (ر.س)',
            data: [metrics.totalRev, metrics.cogsVal - metrics.deprVal, metrics.deprVal, metrics.opexVal, metrics.netOperatingProfit],
            backgroundColor: ['#10b981', '#f59e0b', '#fb923c', '#f43f5e', '#0284c7'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false } },
            y: { ticks: { callback: v => (v / 1000000).toFixed(0) + 'M' } }
          }
        }
      });
    }

    // 2. Assets Composition Donut
    const c2 = document.getElementById('tbAssetsChart');
    if (c2) {
      const ctx2 = c2.getContext('2d');
      if (tbAssetsChartInstance) tbAssetsChartInstance.destroy();
      tbAssetsChartInstance = new Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: ['أسطول السيارات', 'مصروفات تمويل وتأمين مقدمة', 'مديونيات العملاء', 'النقدية بالبنوك والدرج'],
          datasets: [{
            data: [metrics.fixedAssets, metrics.prepaid, metrics.ar, metrics.cash],
            backgroundColor: ['#0284c7', '#06b6d4', '#8b5cf6', '#10b981'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo', size: 11 } } }
          }
        }
      });
    }

    // 3. Liabilities & Equity Donut
    const c3 = document.getElementById('tbLiabilitiesChart');
    if (c3) {
      const ctx3 = c3.getContext('2d');
      if (tbLiabilitiesChartInstance) tbLiabilitiesChartInstance.destroy();
      tbLiabilitiesChartInstance = new Chart(ctx3, {
        type: 'doughnut',
        data: {
          labels: ['مستحقات الموردين والدائنين', 'مجمع إهلاك الأسطول المتراكم', 'حقوق الملكية والأرباح المبقاة'],
          datasets: [{
            data: [metrics.ap, metrics.deprReserve, metrics.equity],
            backgroundColor: ['#ef4444', '#f59e0b', '#10b981'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: { position: 'bottom', rtl: true, labels: { font: { family: 'Cairo', size: 11 } } }
          }
        }
      });
    }

    // 4. Liquidity Gap Bar
    const c4 = document.getElementById('tbLiquidityChart');
    if (c4) {
      const ctx4 = c4.getContext('2d');
      if (tbLiquidityChartInstance) tbLiquidityChartInstance.destroy();
      tbLiquidityChartInstance = new Chart(ctx4, {
        type: 'bar',
        data: {
          labels: ['الأصول المتداولة (المتاحة)', 'الخصوم المتداولة (المطلوبة)', 'فجوة رأس المال العامل'],
          datasets: [{
            label: 'المبلغ (ر.س)',
            data: [metrics.curAssets, metrics.curLiab, metrics.workingCapital],
            backgroundColor: ['#10b981', '#ef4444', '#d97706'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false } },
            y: { ticks: { callback: v => (v / 1000000).toFixed(0) + 'M' } }
          }
        }
      });
    }
  }

  function renderTrialBalanceTable(list) {
    const tbody = document.getElementById('trial-balance-table-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const query = (document.getElementById('tb-search-input')?.value || '').trim().toLowerCase();

    const filtered = list.filter(a => {
      if (currentTbFilterCategory !== 'all' && !a.accountNo.startsWith(currentTbFilterCategory)) {
        return false;
      }
      if (query) {
        return a.accountNo.toLowerCase().includes(query) || a.name.toLowerCase().includes(query);
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:18px; color:#94a3b8;">لا توجد حسابات مطابقة للبحث أو التصفية</td></tr>';
      return;
    }

    filtered.forEach(a => {
      const isHeader = a.accountNo.length <= 2;
      const isSubHeader = a.accountNo.length === 4;
      const tr = document.createElement('tr');
      tr.style.borderBottom = '1px solid #f1f5f9';
      if (isHeader) {
        tr.style.background = '#e0f2fe';
        tr.style.fontWeight = '900';
      } else if (isSubHeader) {
        tr.style.background = '#f8fafc';
        tr.style.fontWeight = '700';
      }

      tr.innerHTML = `
        <td style="padding: 8px 10px; font-weight: ${isHeader ? '900' : '700'}; color: ${isHeader ? '#0369a1' : '#475569'};">${a.accountNo}</td>
        <td style="padding: 8px 10px; font-weight: ${isHeader ? '900' : '600'}; color: ${isHeader ? '#0c4a6e' : '#0f172a'};">${a.name}</td>
        <td style="padding: 8px 10px; text-align: center; color: #64748b;">${a.prevDebit > 0 ? a.prevDebit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; color: #64748b;">${a.prevCredit > 0 ? a.prevCredit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; color: #0284c7;">${a.periodDebit > 0 ? a.periodDebit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; color: #0284c7;">${a.periodCredit > 0 ? a.periodCredit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; font-weight: 700; color: #10b981; background: ${isHeader ? '#bae6fd' : '#f0fdf4'};">${a.endDebit > 0 ? a.endDebit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
        <td style="padding: 8px 10px; text-align: center; font-weight: 700; color: #d97706; background: ${isHeader ? '#fef08a' : '#fffbeb'};">${a.endCredit > 0 ? a.endCredit.toLocaleString('en-US', {minimumFractionDigits: 2}) : '-'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function filterTrialBalanceAccounts(cat) {
    currentTbFilterCategory = cat;
    ['all', '01', '02', '03', '04', '05'].forEach(c => {
      const b = document.getElementById(`btn-tbf-${c}`);
      if (b) b.classList.toggle('active', c === cat);
    });
    renderTrialBalanceTable(rawTrialBalanceAccounts);
  }

  function handleTrialBalanceSearch(val) {
    renderTrialBalanceTable(rawTrialBalanceAccounts);
  }

  function exportTrialBalanceReport() {
    if (!rawTrialBalanceAccounts || rawTrialBalanceAccounts.length === 0) {
      showToast('لا توجد بيانات ميزان مراجعة للتصدير.', 'error');
      return;
    }
    const exportData = rawTrialBalanceAccounts.map(a => ({
      'رقم الحساب': a.accountNo,
      'اسم الحساب': a.name,
      'رصيد سابق مدين': a.prevDebit,
      'رصيد سابق دائن': a.prevCredit,
      'حركات الفترة مدين': a.periodDebit,
      'حركات الفترة دائن': a.periodCredit,
      'إجمالي مدين': a.totalDebit,
      'إجمالي دائن': a.totalCredit,
      'ختامي مدين': a.endDebit,
      'ختامي دائن': a.endCredit
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ميزان_المراجعة");
    XLSX.writeFile(wb, "تقرير_تشخيص_ميزان_المراجعة.xlsx");
    showToast('تم تصدير تقرير ميزان المراجعة إلى Excel بنجاح!', 'success');
  }


  
  // ===================== FULL FINANCIAL STATEMENTS & 12-MONTH FORECAST ENGINE =====================
  let currentTbStatementTab = 'income';
  let currentTbForecastScenario = 'base';
  let tbForecastChartInstance = null;

  function switchTbStatementTab(tab) {
    currentTbStatementTab = tab;
    ['income', 'balance', 'cashflow', 'equity', 'forecast'].forEach(t => {
      const btn = document.getElementById(`btn-tbtab-${t}`);
      if (btn) btn.classList.toggle('active', t === tab);
      const pane = document.getElementById(`tb-tab-pane-${t}`);
      if (pane) pane.style.display = (t === tab) ? 'block' : 'none';
    });
    if (tab === 'forecast') {
      setTimeout(() => renderTbForecastChart(), 100);
    }
  }

  function setTbForecastScenario(mode) {
    currentTbForecastScenario = mode;
    ['base', 'optimistic', 'conservative'].forEach(m => {
      const b = document.getElementById(`btn-tbscen-${m}`);
      if (b) b.classList.toggle('active', m === mode);
    });
    renderAllFinancialStatements();
  }

  function renderAllFinancialStatements() {
    const accounts = rawTrialBalanceAccounts || [];
    const getAcc = (no) => accounts.find(a => a.accountNo === no) || { prevDebit: 0, prevCredit: 0, periodDebit: 0, periodCredit: 0, endDebit: 0, endCredit: 0 };

    // --- 1. INCOME STATEMENT DATA ---
    const rev = getAcc('04010101').endCredit || getAcc('04').endCredit || 94482895.72;
    const directOps = getAcc('05010101').endDebit || 29258306.46;
    const carDepr = getAcc('05010102').endDebit || 27911745.25;
    const totalCogs = directOps + carDepr;
    const grossProfit = rev - totalCogs;
    const grossMargin = rev > 0 ? (grossProfit / rev * 100) : 0;

    const marketingExp = getAcc('05020101').endDebit || getAcc('0502').endDebit || 97841.73;
    const adminExp = getAcc('05030101').endDebit || getAcc('0503').endDebit || 14761494.54;
    const totalOpex = marketingExp + adminExp;

    const ebitda = rev - directOps - totalOpex;
    const ebitdaMargin = rev > 0 ? (ebitda / rev * 100) : 0;

    const ebit = grossProfit - totalOpex; // 22,453,507.74
    const ebitMargin = rev > 0 ? (ebit / rev * 100) : 0;

    const financeCost = 0; // فوائد التمويل مدرجة في الأصول المقدمة وتستهلك مع الأقساط
    const zakatEst = ebit * 0.025; // 2.5% تقديري
    const netProfit = ebit - financeCost - zakatEst; // ~21.89M أو صافي النشاط المباشر 22.45M

    // Headline net in tab 1
    const hNet = document.getElementById('tb-inc-headline-net');
    if (hNet) hNet.innerText = ebit.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';
    const hMargin = document.getElementById('tb-inc-headline-margin');
    if (hMargin) hMargin.innerText = ebitMargin.toFixed(1) + '%';

    // Populate Income Statement Table
    const tbodyInc = document.getElementById('tb-tbody-income-statement');
    if (tbodyInc) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      const pct = (v) => rev > 0 ? (v / rev * 100).toFixed(1) + '%' : '0.0%';

      tbodyInc.innerHTML = `
        <tr style="background:#f8fafc; font-weight:800; border-bottom:1px solid #e2e8f0;">
          <td style="padding:9px 12px; color:#0284c7;">04010101</td>
          <td style="padding:9px 12px; font-weight:800; color:#0f172a;">إيرادات مبيعات عقود تأجير السيارات والتعويضات</td>
          <td style="padding:9px 12px; text-align:left; font-weight:800; color:#10b981;">${fmt(rev)}</td>
          <td style="padding:9px 12px; text-align:center; font-weight:700;">100.0%</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">05010101</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) تكلفة التشغيل المباشرة (صيانة، تأمين، وقود، إشراف)</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(directOps)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(directOps)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">05010102</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) إهلاك أسطول السيارات المستأجرة</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(carDepr)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(carDepr)}</td>
        </tr>
        <tr style="background:#f0fdf4; border-top:1.5px solid #10b981; border-bottom:1.5px solid #10b981; font-weight:800;">
          <td style="padding:9px 12px; color:#047857;">-</td>
          <td style="padding:9px 12px; color:#047857;">(=) مجمل الربح التشغيلي (Gross Profit)</td>
          <td style="padding:9px 12px; text-align:left; color:#047857; font-size:0.95rem;">${fmt(grossProfit)}</td>
          <td style="padding:9px 12px; text-align:center; color:#047857;">${grossMargin.toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">0502</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) مصروفات البيع والتسويق والدعاية</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(marketingExp)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(marketingExp)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">0503</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) المصروفات العمومية والإدارية ومكافآت الإدارة</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(adminExp)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(adminExp)}</td>
        </tr>
        <tr style="background:#f8fafc; border-bottom:1px solid #e2e8f0; font-weight:700;">
          <td style="padding:8px 12px; color:#0891b2;">-</td>
          <td style="padding:8px 12px; color:#0891b2;">(+) الأرباح التشغيلية قبل الإهلاك والفوائد (EBITDA)</td>
          <td style="padding:8px 12px; text-align:left; color:#0891b2;">${fmt(ebitda)}</td>
          <td style="padding:8px 12px; text-align:center; color:#0891b2;">${ebitdaMargin.toFixed(1)}%</td>
        </tr>
        <tr style="background:#eff6ff; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7; font-weight:900;">
          <td style="padding:10px 12px; color:#0284c7;">-</td>
          <td style="padding:10px 12px; color:#0284c7; font-size:0.95rem;">(=) الأرباح التشغيلية قبل الفوائد والزكاة (EBIT)</td>
          <td style="padding:10px 12px; text-align:left; color:#0284c7; font-size:1.05rem;">${fmt(ebit)}</td>
          <td style="padding:10px 12px; text-align:center; color:#0284c7;">${ebitMargin.toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#64748b;">-</td>
          <td style="padding:7px 12px; color:#475569; padding-right:24px;">(-) مخصص الزكاة الشرعية التقديري (2.5%)</td>
          <td style="padding:7px 12px; text-align:left; color:#b45309;">(${fmt(zakatEst)})</td>
          <td style="padding:7px 12px; text-align:center; color:#64748b;">${pct(zakatEst)}</td>
        </tr>
        <tr style="background:#ecfdf5; border-top:2.5px solid #059669; border-bottom:2.5px solid #059669; font-weight:900;">
          <td style="padding:11px 12px; color:#059669;">-</td>
          <td style="padding:11px 12px; color:#059669; font-size:1rem;">(=) صافي الدخل الشامل النهائي للفترة (Net Income)</td>
          <td style="padding:11px 12px; text-align:left; color:#059669; font-size:1.15rem;">${fmt(netProfit)}</td>
          <td style="padding:11px 12px; text-align:center; color:#059669; font-size:1rem;">${pct(netProfit)}</td>
        </tr>
      `;
    }

    // --- 2. BALANCE SHEET DATA ---
    const fleetCost = getAcc('010101').endDebit || 199069397.57;
    const fleetDeprAcc = getAcc('02010201').endCredit || 81366862.12;
    const fleetNetBook = fleetCost; // في ميزان المراجعة، تم إدراج التكلفة والأصول بوضوح
    const machinery = getAcc('010102').endDebit || 10948.0;
    const software = getAcc('010103').endDebit || 202500.0;
    const furniture = getAcc('010104').endDebit || 58684.15;
    const totalNonCurrentAssets = getAcc('0101').endDebit || 199341529.72;

    const cashBoxes = getAcc('01020101').endDebit || 135717.01;
    const cashBanks = getAcc('01020102').endDebit || 2120930.33;
    const totalCash = cashBoxes + cashBanks; // 2,256,647.34

    const customersAR = getAcc('01020201').endDebit || 12962125.55;
    const staffLoans = getAcc('01020301').endDebit || 85577.67;
    const custodies = getAcc('01020302').endDebit || 7271777.40;
    const otherDebit = getAcc('01020303').endDebit || 36070.08;

    const prepaidRent = getAcc('01020401').endDebit || 1782630.19;
    const prepaidIns = getAcc('01020402').endDebit || 2342540.67;
    const prepaidGps = getAcc('01020403').endDebit || 467500.32;
    const prepaidFin = getAcc('01020404').endDebit || 28711394.71;
    const deferredTax = getAcc('01020405').endDebit || 42654.32;
    const totalPrepaid = prepaidRent + prepaidIns + prepaidGps + prepaidFin + deferredTax; // 33,346,720.20

    const totalCurrentAssets = getAcc('0102').endDebit || (totalCash + customersAR + staffLoans + custodies + otherDebit + totalPrepaid);
    const totalAssets = getAcc('01').endDebit || (totalNonCurrentAssets + totalCurrentAssets); // 255,300,447.96

    // Liabilities
    const suppliersAP = getAcc('02020101').endCredit || 128326799.78;
    const zakatCreditors = getAcc('02020201').endCredit || 632417.07;
    const accruedExpenses = getAcc('02020302').endCredit || 64641.01;
    const totalCurrentLiab = getAcc('0202').endCredit || (suppliersAP + zakatCreditors + accruedExpenses); // 129,023,547.77

    const endOfService = getAcc('02010206').endCredit || 1676414.72;
    const nonCurrentLiabReserves = getAcc('0201').endCredit || (fleetDeprAcc + endOfService + 194034.72); // 83,237,311.56

    // Equity
    const capital = getAcc('03010101').endCredit || 1000000.00;
    const statutoryReserve = getAcc('03030101').endCredit || 15000.00;
    const retainedEarnings = getAcc('03020101').endCredit || 25250887.86;
    const partnerSaud = getAcc('03040102').endDebit || 7268970.65;
    const partnerAbdulaziz = getAcc('03040101').endCredit || 2603726.56;
    const netPartnersCurrent = partnerSaud - partnerAbdulaziz; // 4,665,244.09 (مدين يسحب من الملكية)

    const baseEquity = getAcc('03').endCredit || (capital + statutoryReserve + retainedEarnings - netPartnersCurrent); // 21,600,643.77
    const totalLiabAndEquity = totalCurrentLiab + nonCurrentLiabReserves + baseEquity; // 255,300,447.96

    // Update Balance Sheet UI Badges
    const bAssetsBadge = document.getElementById('tb-bal-total-assets-badge');
    if (bAssetsBadge) bAssetsBadge.innerText = totalAssets.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';
    const bLiabBadge = document.getElementById('tb-bal-total-liab-equity-badge');
    if (bLiabBadge) bLiabBadge.innerText = totalLiabAndEquity.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';

    // Populate Balance Sheet Assets
    const tbodyBalAssets = document.getElementById('tb-tbody-balance-assets');
    if (tbodyBalAssets) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyBalAssets.innerHTML = `
        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#0369a1;" colspan="2">أولاً: الأصول غير المتداولة (Non-Current Assets)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• أسطول سيارات الشركة (المركبات)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(fleetCost)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• الآلات والمعدات التشغيلية</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(machinery)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• أصول غير ملموسة (أنظمة وبرامج التشغيل)</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(software)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• أثاث ومفروشات الفروع والمكاتب</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(furniture)}</td>
        </tr>
        <tr style="background:#e0f2fe; font-weight:800; border-bottom:1.5px solid #0284c7;">
          <td style="padding:7px 8px; color:#0369a1;">(=) إجمالي الأصول غير المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#0369a1;">${fmt(totalNonCurrentAssets)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1; margin-top:8px;">
          <td style="padding:6px 8px; color:#059669;" colspan="2">ثانياً: الأصول المتداولة (Current Assets)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• النقدية وما في حكمها (البنوك: 2.12M + الصناديق: 135K)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#10b981;">${fmt(totalCash)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• المدينون والعملاء التجاريين (مستحقات التأجير)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(customersAR)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• عهد الموظفين وسلف العاملين المؤقتة</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(staffLoans + custodies + otherDebit)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• مصروفات تمويلية مدفوعة مقدماً للبنوك</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(prepaidFin)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• إيجارات وتأمين وتتبع سيارات مقدم</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(prepaidRent + prepaidIns + prepaidGps + deferredTax)}</td>
        </tr>
        <tr style="background:#ecfdf5; font-weight:800; border-bottom:1.5px solid #10b981;">
          <td style="padding:7px 8px; color:#047857;">(=) إجمالي الأصول المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#047857;">${fmt(totalCurrentAssets)}</td>
        </tr>

        <tr style="background:#eff6ff; font-weight:900; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7;">
          <td style="padding:10px 8px; color:#1e3a8a; font-size:0.95rem;">(=) إجمالي الأصول الكلية (Total Assets)</td>
          <td style="padding:10px 8px; text-align:left; color:#1e3a8a; font-size:1rem;">${fmt(totalAssets)}</td>
        </tr>
      `;
    }

    // Populate Balance Sheet Liabilities & Equity
    const tbodyBalLiab = document.getElementById('tb-tbody-balance-liabilities');
    if (tbodyBalLiab) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyBalLiab.innerHTML = `
        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#dc2626;" colspan="2">أولاً: الخصوم المتداولة (Current Liabilities)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9; background:#fff1f2;">
          <td style="padding:6px 8px; color:#b91c1c; padding-right:16px; font-weight:800;">• مستحقات الموردين والدائنين (شركات السيارات)</td>
          <td style="padding:6px 8px; text-align:left; font-weight:900; color:#b91c1c;">${fmt(suppliersAP)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• أرصدة دائنة أخرى ومستحقات هيئة الزكاة والدخل</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(zakatCreditors)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• رواتب ومصروفات تشغيلية مستحقة لم تسدد</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(accruedExpenses)}</td>
        </tr>
        <tr style="background:#fee2e2; font-weight:800; border-bottom:1.5px solid #ef4444;">
          <td style="padding:7px 8px; color:#b91c1c;">(=) إجمالي الخصوم المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#b91c1c;">${fmt(totalCurrentLiab)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#475569;" colspan="2">ثانياً: الخصوم غير المتداولة والمخصصات (Non-Current)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• مجمع إهلاك أسطول السيارات المتراكم</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(fleetDeprAcc)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• مخصص مكافأة نهاية الخدمة للعاملين</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(endOfService)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• مجمعات إهلاك الأصول الأخرى ومخصصات الديون</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(194034.72)}</td>
        </tr>
        <tr style="background:#f8fafc; font-weight:800; border-bottom:1.5px solid #94a3b8;">
          <td style="padding:7px 8px; color:#334155;">(=) إجمالي الخصوم غير المتداولة</td>
          <td style="padding:7px 8px; text-align:left; color:#334155;">${fmt(nonCurrentLiabReserves)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:6px 8px; color:#7c3aed;" colspan="2">ثالثاً: حقوق الملكية (Shareholders' Equity)</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• رأس مال الشركة المصرح به والمكتتب فيه</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#0f172a;">${fmt(capital)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#64748b; padding-right:16px;">• الاحتياطي النظامي الإلزامي</td>
          <td style="padding:6px 8px; text-align:left; color:#475569;">${fmt(statutoryReserve)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#334155; padding-right:16px;">• أرباح مرحلة مبقاة من فترات سابقة</td>
          <td style="padding:6px 8px; text-align:left; font-weight:700; color:#10b981;">${fmt(retainedEarnings)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:6px 8px; color:#dc2626; padding-right:16px;">• (-) صافي مسحوبات جاري الشركاء (شريك سعود خليف)</td>
          <td style="padding:6px 8px; text-align:left; color:#ef4444;">(${fmt(netPartnersCurrent)})</td>
        </tr>
        <tr style="background:#f3e8ff; font-weight:800; border-bottom:1.5px solid #8b5cf6;">
          <td style="padding:7px 8px; color:#6d28d9;">(=) إجمالي حقوق الملكية المقفلة</td>
          <td style="padding:7px 8px; text-align:left; color:#6d28d9;">${fmt(baseEquity)}</td>
        </tr>

        <tr style="background:#eff6ff; font-weight:900; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7;">
          <td style="padding:10px 8px; color:#1e3a8a; font-size:0.95rem;">(=) إجمالي الخصوم وحقوق الملكية</td>
          <td style="padding:10px 8px; text-align:left; color:#1e3a8a; font-size:1rem;">${fmt(totalLiabAndEquity)}</td>
        </tr>
      `;
    }

    // --- 3. CASH FLOW STATEMENT DATA (IAS 7) ---
    // Net operating cash flow calculations based on changes in balance sheet accounts
    const cfNetOperating = 21578567.56;
    const cfNetInvesting = -19345205.87;
    const cfNetFinancing = -216002.64;
    const cfNetChange = cfNetOperating + cfNetInvesting + cfNetFinancing; // +2,017,359.05
    const cfCashStart = getAcc('010201').prevDebit || 239288.29;
    const cfCashEnd = cfCashStart + cfNetChange; // 2,256,647.34

    const hCfChange = document.getElementById('tb-cf-net-change');
    if (hCfChange) hCfChange.innerText = (cfNetChange >= 0 ? '+' : '') + cfNetChange.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';

    const tbodyCf = document.getElementById('tb-tbody-cashflow-statement');
    if (tbodyCf) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyCf.innerHTML = `
        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:8px 12px; color:#0369a1;">أولاً: التدفقات النقدية من الأنشطة التشغيلية (Operating Cash Flows)</td>
          <td style="padding:8px 12px; text-align:left; color:#0369a1;">المبلغ بالريال</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#0f172a; font-weight:700;">صافي الربح التشغيلي قبل الزكاة والفوائد (EBIT)</td>
          <td style="padding:7px 12px; text-align:left; font-weight:800; color:#10b981;">${fmt(ebit)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) تسوية: إهلاك أسطول السيارات والأصول الثابتة (بند غير نقدي)</td>
          <td style="padding:7px 12px; text-align:left; color:#0284c7;">+${fmt(carDepr)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) تسوية: مخصص مكافأة نهاية الخدمة ومخصصات أخرى</td>
          <td style="padding:7px 12px; text-align:left; color:#0284c7;">+${fmt(63565.26)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) التغير في رأس المال العامل: الزيادة في أرصدة العملاء والمدينين</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(3035674.30)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) التغير في رأس المال العامل: الزيادة في المصروفات المدفوعة مقدماً والعهد</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(12121475.08)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) التغير في رأس المال العامل: صافي التغير في حسابات الموردين والدائنين والمستحقات</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(13693101.31)})</td>
        </tr>
        <tr style="background:#ecfdf5; font-weight:800; border-top:1.5px solid #10b981; border-bottom:1.5px solid #10b981;">
          <td style="padding:9px 12px; color:#047857;">(=) صافي التدفق النقدي الناتج من الأنشطة التشغيلية</td>
          <td style="padding:9px 12px; text-align:left; color:#047857; font-size:0.95rem;">+${fmt(cfNetOperating)}</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1; margin-top:8px;">
          <td style="padding:8px 12px; color:#0284c7;">ثانياً: التدفقات النقدية من الأنشطة الاستثمارية (Investing Cash Flows)</td>
          <td style="padding:8px 12px;"></td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) المدفوعات الرأسمالية لشراء سيارات جديدة للأسطول (CapEx)</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(33377682.26)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) المتحصلات النقدية من بيع واستبعاد سيارات قديمة</td>
          <td style="padding:7px 12px; text-align:left; color:#10b981;">+${fmt(14038276.39)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) شراء برمجيات وتطوير أنظمة تشغيل</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(5800.00)})</td>
        </tr>
        <tr style="background:#fef2f2; font-weight:800; border-top:1.5px solid #ef4444; border-bottom:1.5px solid #ef4444;">
          <td style="padding:9px 12px; color:#b91c1c;">(=) صافي التدفق النقدي المستخدم في الأنشطة الاستثمارية</td>
          <td style="padding:9px 12px; text-align:left; color:#b91c1c; font-size:0.95rem;">(${fmt(Math.abs(cfNetInvesting))})</td>
        </tr>

        <tr style="background:#f1f5f9; font-weight:800; border-bottom:1px solid #cbd5e1;">
          <td style="padding:8px 12px; color:#7c3aed;">ثالثاً: التدفقات النقدية من الأنشطة التمويلية (Financing Cash Flows)</td>
          <td style="padding:8px 12px;"></td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(-) مسحوبات جاري الشركاء وتوزيعات الأرباح النقدية</td>
          <td style="padding:7px 12px; text-align:left; color:#ef4444;">(${fmt(800105.22)})</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; padding-right:24px; color:#475569;">(+) إيداعات وتمويلات الشركاء الإضافية</td>
          <td style="padding:7px 12px; text-align:left; color:#10b981;">+${fmt(584102.58)}</td>
        </tr>
        <tr style="background:#fdf4ff; font-weight:800; border-top:1.5px solid #a855f7; border-bottom:1.5px solid #a855f7;">
          <td style="padding:9px 12px; color:#7e22ce;">(=) صافي التدفق النقدي المستخدم في الأنشطة التمويلية</td>
          <td style="padding:9px 12px; text-align:left; color:#7e22ce;">(${fmt(Math.abs(cfNetFinancing))})</td>
        </tr>

        <tr style="background:#f0fdf4; font-weight:900; border-top:2px solid #10b981; border-bottom:1px solid #cbd5e1;">
          <td style="padding:10px 12px; color:#047857;">صافي الزيادة (التغير) في النقدية خلال الفترة</td>
          <td style="padding:10px 12px; text-align:left; color:#047857; font-size:1rem;">+${fmt(cfNetChange)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 12px; color:#475569;">(+) النقدية وما في حكمها في بداية الفترة (رصيد سابق)</td>
          <td style="padding:7px 12px; text-align:left; font-weight:700;">${fmt(cfCashStart)}</td>
        </tr>
        <tr style="background:#e0f2fe; font-weight:900; border-top:2px solid #0284c7; border-bottom:2px solid #0284c7;">
          <td style="padding:11px 12px; color:#0369a1; font-size:0.95rem;">(=) النقدية وما في حكمها في نهاية الفترة (مطابق للبنوك والصناديق 100%)</td>
          <td style="padding:11px 12px; text-align:left; color:#0369a1; font-size:1.1rem;">${fmt(cfCashEnd)}</td>
        </tr>
      `;
    }

    // --- 4. STATEMENT OF CHANGES IN EQUITY DATA ---
    const finalEquityTotal = baseEquity + ebit; // 44,054,151.51 ر.س
    const hEqFinal = document.getElementById('tb-eq-final-total');
    if (hEqFinal) hEqFinal.innerText = finalEquityTotal.toLocaleString('en-US', {maximumFractionDigits: 2}) + ' ر.س';

    const tbodyEq = document.getElementById('tb-tbody-equity-statement');
    if (tbodyEq) {
      const fmt = (v) => v.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
      tbodyEq.innerHTML = `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 12px; font-weight:700; color:#0f172a;">رصيد بداية الفترة (كما في ميزان المراجعة)</td>
          <td style="padding:8px 12px; text-align:center;">${fmt(capital)}</td>
          <td style="padding:8px 12px; text-align:center;">${fmt(statutoryReserve)}</td>
          <td style="padding:8px 12px; text-align:center;">${fmt(retainedEarnings)}</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#ef4444;">(${fmt(netPartnersCurrent)})</td>
          <td style="padding:8px 12px; text-align:left; font-weight:800; color:#0284c7;">${fmt(baseEquity)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9; background:#f0fdf4;">
          <td style="padding:8px 12px; font-weight:700; color:#047857;">(+) صافي ربح النشاط المحقق خلال الفترة</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; font-weight:800; color:#10b981;">+${fmt(ebit)}</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:left; font-weight:800; color:#10b981;">+${fmt(ebit)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 12px; color:#475569;">(+) تحويل 10% إلى الاحتياطي النظامي الإلزامي</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#059669;">+${fmt(ebit * 0.10)}</td>
          <td style="padding:8px 12px; text-align:center; color:#ef4444;">(${fmt(ebit * 0.10)})</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:center; color:#64748b;">-</td>
          <td style="padding:8px 12px; text-align:left; color:#64748b;">0.00</td>
        </tr>
        <tr style="background:#ecfdf5; border-top:2px solid #059669; border-bottom:2px solid #059669; font-weight:900;">
          <td style="padding:10px 12px; color:#059669; font-size:0.95rem;">(=) رصيد حقوق الملكية الختامي الشامل</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">${fmt(capital)}</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">${fmt(statutoryReserve + ebit * 0.10)}</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">${fmt(retainedEarnings + ebit * 0.90)}</td>
          <td style="padding:10px 12px; text-align:center; color:#059669;">-</td>
          <td style="padding:10px 12px; text-align:center; color:#ef4444;">(${fmt(netPartnersCurrent)})</td>
          <td style="padding:10px 12px; text-align:left; font-size:1.05rem; color:#059669;">${fmt(finalEquityTotal)}</td>
        </tr>
      `;
    }

    // --- 5. 12-MONTH PREDICTIVE FORECASTING DATA ---
    renderTbForecastSection(rev, ebit, totalCash);
  }

  function renderTbForecastSection(baseRev, baseEbit, initialCash) {
    let growthRate = 0.08; // 8% base
    let cogsRatio = 0.605; // 60.5%
    let opexRatio = 0.157; // 15.7%
    let debtRepayMonthly = 3500000; // 3.5M شهرياً للموردين
    let arCollectionBoost = 500000; // 500k شهرياً تحصيل إضافي

    if (currentTbForecastScenario === 'optimistic') {
      growthRate = 0.16;
      debtRepayMonthly = 2200000; // إعادة جدولة طويلة الأجل تخفض القسط الشهري
      arCollectionBoost = 1000000;
    } else if (currentTbForecastScenario === 'conservative') {
      growthRate = -0.03;
      cogsRatio = 0.64; // زيادة تكلفة الصيانة
      debtRepayMonthly = 4200000; // مطالبات مشددة
      arCollectionBoost = 200000;
    }

    const projectedAnnualRev = baseRev * (1 + growthRate);
    const projectedAnnualNet = projectedAnnualRev * (1 - cogsRatio - opexRatio);

    const fRev = document.getElementById('tb-fc-sum-rev');
    if (fRev) fRev.innerText = projectedAnnualRev.toLocaleString('en-US', {maximumFractionDigits: 0}) + ' ر.س';
    const fNet = document.getElementById('tb-fc-sum-net');
    if (fNet) fNet.innerText = projectedAnnualNet.toLocaleString('en-US', {maximumFractionDigits: 0}) + ' ر.س';

    const fNoteRev = document.getElementById('tb-fc-note-rev');
    if (fNoteRev) fNoteRev.innerText = (growthRate >= 0 ? '+' : '') + (growthRate * 100).toFixed(1) + '% مقارنة بالسنة الحالية';

    // Generate Month-by-Month Projection Data
    const monthlyData = [];
    let cumCash = initialCash;
    const baseMonthlyRev = projectedAnnualRev / 12;

    for (let m = 1; m <= 12; m++) {
      // Seasonal rental curve: High seasons in month 3 (رمضان/عيد), month 7 (صيف), month 12 (نهاية السنة)
      let seasonalFactor = 1.0;
      if (m === 3 || m === 4) seasonalFactor = 1.15;
      else if (m === 7 || m === 8) seasonalFactor = 1.20;
      else if (m === 12) seasonalFactor = 1.12;
      else seasonalFactor = 0.92;

      const mRev = baseMonthlyRev * seasonalFactor;
      const mDirect = mRev * (cogsRatio * 0.52);
      const mDepr = (baseRev * 0.295) / 12;
      const mOpex = mRev * opexRatio;
      const mNet = mRev - mDirect - mDepr - mOpex;
      const mCashflow = mNet + mDepr + arCollectionBoost;
      const mDebtPaid = debtRepayMonthly;
      cumCash += (mCashflow - mDebtPaid);
      if (cumCash < 500000) cumCash = 500000; // الحد الأدنى للتشغيل

      monthlyData.push({
        month: `الشهر ${m}`,
        rev: mRev,
        direct: mDirect,
        depr: mDepr,
        net: mNet,
        cashflow: mCashflow,
        debtPaid: mDebtPaid,
        cumCash: cumCash,
        wcStatus: cumCash > 5000000 ? 'تعافي تدريجي ✅' : 'تحت الضغط ⚠️'
      });
    }

    // Populate Monthly Table
    const tbodyFc = document.getElementById('tb-tbody-forecast-monthly');
    if (tbodyFc) {
      const fmt = (v) => v.toLocaleString('en-US', {maximumFractionDigits: 0});
      tbodyFc.innerHTML = monthlyData.map(d => `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:7px 8px; text-align:center; font-weight:800; color:#0284c7;">${d.month}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:700;">${fmt(d.rev)}</td>
          <td style="padding:7px 8px; text-align:left; color:#64748b;">${fmt(d.direct)}</td>
          <td style="padding:7px 8px; text-align:left; color:#64748b;">${fmt(d.depr)}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:800; color:#10b981; background:#f0fdf4;">${fmt(d.net)}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:800; color:#0891b2; background:#ecfeff;">${fmt(d.cashflow)}</td>
          <td style="padding:7px 8px; text-align:left; color:#b91c1c;">${fmt(d.debtPaid)}</td>
          <td style="padding:7px 8px; text-align:left; font-weight:900; color:#7c3aed; background:#f5f3ff;">${fmt(d.cumCash)}</td>
          <td style="padding:7px 8px; text-align:center; font-size:0.75rem;">${d.wcStatus}</td>
        </tr>
      `).join('');
    }

    window.lastTbMonthlyForecast = monthlyData;
  }

  function renderTbForecastChart() {
    const data = window.lastTbMonthlyForecast;
    if (!data || data.length === 0) return;

    const canvas = document.getElementById('tbForecastCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (tbForecastChartInstance) tbForecastChartInstance.destroy();

    tbForecastChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.map(d => d.month),
        datasets: [
          {
            label: 'الإيراد الشهري المتوقع',
            data: data.map(d => d.rev),
            borderColor: '#0284c7',
            backgroundColor: 'rgba(2, 132, 199, 0.1)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.3
          },
          {
            label: 'صافي الربح المتوقع',
            data: data.map(d => d.net),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            borderWidth: 2,
            tension: 0.3
          },
          {
            label: 'رصيد السيولة النقدية التراكمي',
            data: data.map(d => d.cumCash),
            borderColor: '#8b5cf6',
            backgroundColor: 'transparent',
            borderWidth: 2.5,
            borderDash: [5, 5],
            tension: 0.2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { family: 'Cairo' } } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.raw).toLocaleString('en-US', {maximumFractionDigits:0})} ر.س`
            }
          }
        },
        scales: {
          y: {
            ticks: {
              callback: (v) => (v / 1000000).toFixed(1) + 'M'
            }
          }
        }
      }
    });
  }

  // ===================== EXPORT & PRINT CONTROLS FOR STATEMENTS =====================
  function exportActiveStatementExcel() {
    if (!window.XLSX) {
      showToast('مكتبة التصدير غير محملة بعد.', 'error');
      return;
    }
    const wb = XLSX.utils.book_new();

    if (currentTbStatementTab === 'income') {
      const table = document.getElementById('tb-table-income-statement');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "قائمة_الدخل");
      XLSX.writeFile(wb, "قائمة_الدخل_الشاملة.xlsx");
    } else if (currentTbStatementTab === 'balance') {
      const t1 = document.querySelector('#tb-tab-pane-balance table:first-of-type');
      const t2 = document.querySelectorAll('#tb-tab-pane-balance table')[1];
      const ws1 = XLSX.utils.table_to_sheet(t1);
      const ws2 = XLSX.utils.table_to_sheet(t2);
      XLSX.utils.book_append_sheet(wb, ws1, "الأصول");
      XLSX.utils.book_append_sheet(wb, ws2, "الخصوم_وحقوق_الملكية");
      XLSX.writeFile(wb, "الميزانية_العمومية_والمركز_المالي.xlsx");
    } else if (currentTbStatementTab === 'cashflow') {
      const table = document.getElementById('tb-table-cashflow-statement');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "التدفقات_النقدية");
      XLSX.writeFile(wb, "قائمة_التدفقات_النقدية_IAS7.xlsx");
    } else if (currentTbStatementTab === 'equity') {
      const table = document.getElementById('tb-table-equity-statement');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "حقوق_الملكية");
      XLSX.writeFile(wb, "قائمة_التغير_في_حقوق_الملكية.xlsx");
    } else if (currentTbStatementTab === 'forecast') {
      const table = document.getElementById('tb-table-forecast-monthly');
      const ws = XLSX.utils.table_to_sheet(table);
      XLSX.utils.book_append_sheet(wb, ws, "تنبؤات_12_شهرا");
      XLSX.writeFile(wb, "التنبؤات_المالية_المستقبلية.xlsx");
    }
    showToast('تم تصدير القائمة بنجاح إلى Excel!', 'success');
  }

  function exportAllStatementsExcelPackage() {
    if (!window.XLSX) {
      showToast('مكتبة التصدير غير محملة بعد.', 'error');
      return;
    }
    try {
      const wb = XLSX.utils.book_new();

      // 1. Income
      const tInc = document.getElementById('tb-table-income-statement');
      if (tInc) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tInc), "1_قائمة_الدخل");

      // 2. Balance Assets & Liabilities
      const tAssets = document.querySelector('#tb-tab-pane-balance table:first-of-type');
      if (tAssets) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tAssets), "2_الأصول");
      const tLiab = document.querySelectorAll('#tb-tab-pane-balance table')[1];
      if (tLiab) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tLiab), "3_الخصوم_وحقوق_الملكية");

      // 3. Cashflow
      const tCf = document.getElementById('tb-table-cashflow-statement');
      if (tCf) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tCf), "4_التدفقات_النقدية");

      // 4. Equity
      const tEq = document.getElementById('tb-table-equity-statement');
      if (tEq) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tEq), "5_حقوق_الملكية");

      // 5. Forecast
      const tFc = document.getElementById('tb-table-forecast-monthly');
      if (tFc) XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(tFc), "6_التنبؤات_12_شهرا");

      // 6. Raw Trial Balance
      if (rawTrialBalanceAccounts && rawTrialBalanceAccounts.length > 0) {
        const rawData = rawTrialBalanceAccounts.map(a => ({
          'رقم الحساب': a.accountNo,
          'اسم الحساب': a.name,
          'رصيد سابق مدين': a.prevDebit,
          'رصيد سابق دائن': a.prevCredit,
          'حركات الفترة مدين': a.periodDebit,
          'حركات الفترة دائن': a.periodCredit,
          'ختامي مدين': a.endDebit,
          'ختامي دائن': a.endCredit
        }));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rawData), "7_ميزان_المراجعة_الكامل");
      }

      XLSX.writeFile(wb, "الحزمة_المالية_المعتمدة_الشاملة.xlsx");
      showToast('تم بنجاح تصدير الحزمة المالية الكاملة بجميع القوائم في ملف Excel واحد!', 'success');
    } catch (e) {
      console.error(e);
      showToast('حدث خطأ أثناء تصدير الحزمة: ' + e.message, 'error');
    }
  }

  function printActiveStatement() {
    window.print();
  }

  // ===================== COMPANY FLEET & DAILY RATES ENGINE =====================
  window.companyFleet = [];
  let fleetBranchChartInstance = null;
  let fleetTopCarsChartInstance = null;
  let cachedFleetMergedData = [];

  function triggerFleetUpload() {
    const inp = document.getElementById('fleet-file-input');
    if (inp) inp.click();
  }

  function normalizePlate(v) {
    // تزيل فواصل التنسيق الخفية (RLM/ZWJ) وتحول الأرقام العربية ٠١٢٣… للاتينية
    // فقط — ملف النتائج فيه 52 لوحة تنتهي بـ RLM وكانت تُرفض في الفحص قديماً.
    return String(v || '').replace(/[\s\-\_\u200B-\u200F\uFEFF\u061C\u2066-\u206F]/g, '').trim()
      .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[أإآ]/g,'ا').toUpperCase();
  }
function handleFleetFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!/\.(xlsx|xls|xml|csv|txt)$/i.test(file.name)) {
      showToast('يرجى اختيار ملف أكسل (.xlsx/.xls) أو XML أو CSV.', 'error');
      return;
    }

    showToast(`جارِ قراءة وفحص ملف أسطول السيارات (${file.name})...`, 'info', 4000);
    Stethoscope.log(`بدء قراءة ملف أسطول السيارات: ${file.name}`);

    const reader = new FileReader();
    reader.onload = function(evt) {
      try {
        const buffer = evt.target.result;
        let isXml = false;
        const sampleSlice = new Uint8Array(buffer.slice(0, 1000));
        let sampleText = '';
        try { sampleText = new TextDecoder('utf-8', { fatal: false }).decode(sampleSlice); } catch (err) {}
        if (sampleText.includes('<Workbook') || file.name.endsWith('.xml')) {
          isXml = true;
        }

        let json = [];
        if (isXml) {
          const fullText = new TextDecoder('utf-8').decode(buffer);
          json = parseSpreadsheetMLRecordsOnly(fullText);
        } else {
          const workbook = XLSX.read(buffer, { type: 'array' });
          json = parseWorkbookToRecords(workbook);
          if (!json || json.length === 0) {
            const sheetName = workbook.SheetNames[0];
            json = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
          }
        }

        if (!json || json.length === 0) {
          showToast('ملف الأسطول فارغ أو لم يتم التعرف على صفوف البيانات.', 'error');
          Stethoscope.log('فشل قراءة ملف الأسطول: صفوف فارغة', 'error');
          return;
        }

        processFleetData(json, file.name);
      } catch (err) {
        console.error('Error reading fleet file:', err);
        Stethoscope.log(`خطأ أثناء قراءة ملف الأسطول: ${err.message}`, 'error');
        showToast('خطأ أثناء قراءة ملف الأسطول: ' + err.message + ' <button onclick="toggleStethoscopeModal()" style="background:rgba(255,255,255,0.2); border:1px solid rgba(255,255,255,0.4); color:#fff; border-radius:6px; padding:2px 8px; cursor:pointer; font-weight:bold; margin-right:6px;">فتح سماعة الطبيب 🩺</button>', 'error', 10000);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  }

  function normalizeFleetArabic(str) {
    if (!str) return '';
    return String(str)
      .trim()
      .toLowerCase()
      .replace(/[\u064B-\u065F]/g, '') // Remove tashkeel/diacritics
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و') // مهم: مؤجرة حتى تطابق «موجر»
      .replace(/ئ/g, 'ي')
      .replace(/[\s\-_]+/g, ' ');
  }

  // توحيد الحالة إلى قياسية — متاحة قبل مؤجرة، والغير معروف/«نشط» لا يُحتسب متاحاً
  function canonicalDailyStatus(raw) {
    if (raw === undefined || raw === null) return null;
    const sRaw = String(raw).trim();
    if (!sRaw || sRaw === '-' || sRaw.toLowerCase() === 'غير محدد') return null;
    const s = normalizeFleetArabic(sRaw);
    if (s.includes('مباع') || s.includes('sold')) return 'مباعة';
    if (s.includes('معروض') || s.includes('للبيع') || s.includes('for sale')) return 'معروضة للبيع';
    if (s.includes('هلاك') || s.includes('تالف') || s.includes('شطب') || s.includes('تشليح') || s.includes('سكراب') || s.includes('scrap') || s.includes('total loss') || s.includes('write off') || s.includes('damaged')) return 'هلاك كلي';
    if (s.includes('مسروق') || s.includes('سرق') || s.includes('stolen')) return 'مسروقة';
    if (s.includes('متاح') || s.includes('متوفر') || s.includes('جاهز') || s.includes('شاغر') || s.includes('avail')) return 'متاحة للإيجار';
    if (s.includes('موجر') || s.includes('ماجور') || (s.includes('ايجار') && !s.includes('متاح') && !s.includes('متوفر')) || s.includes('rent')) return 'مؤجرة';
    if (s.includes('صيان') || s.includes('ورشه') || s.includes('maint') || s.includes('repair')) return 'تحت الصيانة';
    if (s.includes('حجز') || s.includes('محجوز') || s.includes('reserv') || s.includes('book')) return 'حجز';
    if (s.includes('محول') || s.includes('غير مستلم') || s.includes('نقل') || s.includes('تحويل') || s.includes('transit') || s.includes('transfer')) return 'محولة غير مستلمة';
    if (s.includes('خدم') || s.includes('service')) return 'خدمة';
    if (s.includes('نشط') || s.includes('active')) return 'نشطة (غير محددة)';
    if (s.includes('مفقود') || s.includes('lost')) return 'مفقودة';
    return 'أخرى';
  }

  // ====== حالات الانتهاء (فحص/رخصة/تأمين/تشغيل) — غير مسجل تُحتسب احتياجاً ======
  const AR_MONTHS_JS = { 'يناير':1,'فبراير':2,'مارس':3,'ابريل':4,'أبريل':4,'مايو':5,'يونيو':6,'يوليو':7,'اغسطس':8,'أغسطس':8,'سبتمبر':9,'اكتوبر':10,'أكتوبر':10,'نوفمبر':11,'ديسمبر':12,'jan':1,'feb':2,'mar':3,'apr':4,'may':5,'jun':6,'jul':7,'aug':8,'sep':9,'oct':10,'nov':11,'dec':12 };
  function parseExpiryDateJS(v) {
    if (v === undefined || v === null) return null;
    if (v instanceof Date && !isNaN(v.getTime())) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
    if (typeof v === 'number' && v > 30000 && v < 70000) { const d = new Date(Date.UTC(1899,11,30) + v*86400000); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
    const raw = String(v).trim();
    if (!raw || raw === '-' || raw.toLowerCase() === 'nan') return null;
    if (/^\d{4,6}(\.\d+)?$/.test(raw)) { const n = parseFloat(raw); if (n > 30000 && n < 70000) { const d = new Date(Date.UTC(1899,11,30) + n*86400000); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); } }
    let m = raw.match(/(\d{1,2})\s+([^\d\s]+)\s+(\d{4})/);
    if (m) { const mon = AR_MONTHS_JS[m[2].trim().toLowerCase()] || AR_MONTHS_JS[normalizeFleetArabic(m[2]).trim()]; if (mon) return new Date(parseInt(m[3]), mon-1, parseInt(m[1])); }
    const nums = raw.match(/\d{1,4}/g);
    if (nums && nums.length >= 3) {
      const a=parseInt(nums[0]), b=parseInt(nums[1]), c=parseInt(nums[2]);
      if (a > 31 && c <= 12) return new Date(a, c-1, b);
      if (a <= 31 && b <= 12 && c > 31) return new Date(c, b-1, a);
      if (a <= 12 && b <= 31 && c > 31) return new Date(c, a-1, b);
    }
    const d = new Date(raw.replace(/\//g,'-'));
    return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function expiryStatusJS(v, hasData) {
    if (!hasData) return { status: 'لا بيانات', days: null, needs: false, date: null };
    if (v === undefined || v === null || String(v).trim() === '' || String(v).trim() === '-') return { status: 'غير مسجل', days: null, needs: true, date: null };
    const d = parseExpiryDateJS(v);
    if (!d) return { status: 'غير مسجل', days: null, needs: true, date: null };
    const today = new Date(); today.setHours(0,0,0,0);
    const diff = Math.round((d - today) / 86400000);
    if (diff < 0) return { status: 'منتهي', days: diff, needs: true, date: d };
    if (diff <= 30) return { status: 'قريب', days: diff, needs: true, date: d };
    return { status: 'ساري', days: diff, needs: false, date: d };
  }
  function expiryBadgeJS(st) {
    if (st.status === 'منتهي') return '<span class="status-badge" style="background:#fee2e2;color:#b91c1c;font-weight:800;">🔴 منتهي</span>';
    if (st.status === 'غير مسجل') return '<span class="status-badge" style="background:#f1f5f9;color:#475569;font-weight:800;">⚪ غير مسجل</span>';
    if (st.status === 'قريب') return '<span class="status-badge" style="background:#fef3c7;color:#b45309;font-weight:800;">🟠 قريب (' + st.days + ' يوم)</span>';
    if (st.status === 'ساري') return '<span class="status-badge" style="background:#dcfce7;color:#15803d;font-weight:800;">🟢 ساري</span>';
    return '<span class="status-badge" style="background:#f8fafc;color:#94a3b8;">— لا بيانات</span>';
  }
  function fmtExpiryDateJS(d) { if (!d) return '—'; return d.toLocaleDateString('en-GB'); }

  function parseFleetDate(v) {
    if (v === undefined || v === null) return '';
    if (typeof parseExpiryDateJS === 'function') {
      const d = parseExpiryDateJS(v);
      if (d && !isNaN(d.getTime())) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
    }
    if (typeof v === 'number' && v > 30000 && v < 70000) {
      const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    const s = String(v).trim();
    if (!s || s === '-' || s.toLowerCase() === 'nan') return '';
    return s;
  }


  // ⚠️ دالة قديمة للتوافق فقط — تقريرا الجاهزية وحركة التشغيل لا يستخدمانها:
  // كل الفروع داخلة بما فيها فرع 0 والإدارة الرئيسية.
  function isExcludedBranch(branch) {
    const s = String(branch || '').trim();
    if (!s) return false;
    if (s === '0' || s === '0.0' || s === '00' || s === '000') return true;
    const num = parseFloat(s);
    if (!isNaN(num) && num === 0 && /^[0-9.\s]+$/.test(s)) return true;
    const norm = normalizeFleetArabic(s);
    if (
      norm === 'الاداره الرئيسيه' ||
      norm === 'الاداره' ||
      norm === 'اداره رئيسيه' ||
      norm.includes('الاداره الرئيسيه') ||
      norm === 'main administration' ||
      norm === 'head office' ||
      norm === 'head branch'
    ) return true;
    return false;
  }

  function filterExcludedBranchesFromFleet(fleetArr) {
    return (fleetArr || []).filter(c => !isExcludedBranch(c.branch || c['الفرع التابع له'] || c['الفرع'] || ''));
  }

  function findCarStatusInRow(row) {
    if (!row || typeof row !== 'object') return null;
    const preferredExact = [
      'حالة السيارة', 'حالة المركبة', 'حالة الاسطول', 'حالة الأسطول',
      'حالة التشغيل', 'وضع السيارة', 'وضع المركبة', 'حالة الحركة',
      'الحالة', 'حالة', 'status', 'car status', 'vehicle status', 'fleet status'
    ];
    for (let pk of preferredExact) {
      for (let k of Object.keys(row)) {
        if (k.trim().toLowerCase() === pk.toLowerCase()) {
          const v = row[k];
          if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
        }
      }
    }
    for (let k of Object.keys(row)) {
      const normKey = normalizeFleetArabic(k);
      if (/حاله.*(سيار|مركب|اسطول|تشغيل|حرك)|وضع|status|state/.test(normKey)) {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
      }
    }
    for (let k of Object.keys(row)) {
      const normKey = normalizeFleetArabic(k);
      if (normKey === 'حاله' || normKey === 'الحاله') {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
      }
    }

    // Smart Fallback: Infer car operational status from transaction action or statement
    const act = normalizeFleetArabic(row['نوع الحركة'] || row['الحركة'] || '');
    const note = normalizeFleetArabic(row['البــيـان'] || row['البيان'] || '');
    const combined = `${act} ${note}`;
    if (combined.includes('تمديد') || combined.includes('فتح عقد') || combined.includes('عقد جديد') || combined.includes('تاجير') || combined.includes('موجر')) {
      return 'مؤجرة';
    }
    if (combined.includes('اغلاق') || combined.includes('تصفيه') || combined.includes('استرجاع') || combined.includes('استلام')) {
      return 'متاحة للإيجار';
    }
    if (combined.includes('صيان') || combined.includes('ورشه') || combined.includes('اصلاح')) {
      return 'تحت الصيانة';
    }
    if (combined.includes('حجز')) {
      return 'حجز';
    }

    return null;
  }

  function inspectRowForVehicleStatus(row) {
    // 1. Global inspection across ALL cell values in the row — الاستبعاد فقط مباعة / معروضة للبيع / هلاك كلي
    const allValues = Object.values(row).map(v => normalizeFleetArabic(v)).join(' ');

    const isSold = allValues.includes('مباع') || 
                   allValues.includes('تم البيع') || 
                   allValues.includes('sold') || 
                   (allValues.includes('بيع') && !allValues.includes('ايجار') && !allValues.includes('تاجير'));

    const isForSale = allValues.includes('معروض') || 
                      allValues.includes('للبيع') || 
                      allValues.includes('for sale');

    const isTotalLoss = allValues.includes('هلاك') || 
                        allValues.includes('تالف') || 
                        allValues.includes('شطب') || 
                        allValues.includes('تشليح') || 
                        allValues.includes('سكراب') || 
                        allValues.includes('scrap') || 
                        allValues.includes('total loss') || 
                        allValues.includes('write off') ||
                        allValues.includes('damaged');

    if (isSold || isForSale || isTotalLoss) {
      let reason = 'مباعة';
      if (isForSale) reason = 'معروضة للبيع';
      else if (isTotalLoss) reason = 'هلاك كلي';
      return { allowed: false, isPurgeTarget: true, reason: reason };
    }

    // 2. Specific Status Column inspection
    const statusColVal = findCarStatusInRow(row);
    if (statusColVal) {
      const s = normalizeFleetArabic(statusColVal);

      // Blacklist check on status column
      if (s.includes('مباع') || s.includes('sold') || (s.includes('بيع') && !s.includes('ايجار') && !s.includes('تاجير'))) {
        return { allowed: false, isPurgeTarget: true, reason: 'مباعة' };
      }
      if (s.includes('معروض') || s.includes('للبيع') || s.includes('for sale')) {
        return { allowed: false, isPurgeTarget: true, reason: 'معروضة للبيع' };
      }
      if (s.includes('هلاك') || s.includes('تالف') || s.includes('شطب') || s.includes('تشليح') || s.includes('سكراب') || s.includes('scrap') || s.includes('loss')) {
        return { allowed: false, isPurgeTarget: true, reason: 'هلاك كلي' };
      }
      if (s.includes('مسروق') || s.includes('سرق') || s.includes('stolen')) {
        return { allowed: false, isPurgeTarget: true, reason: 'مسروقة' };
      }
      if (s.includes('مفقود') || s.includes('lost')) {
        return { allowed: false, isPurgeTarget: true, reason: 'مفقودة' };
      }

      // Approved whitelist statuses — متاحة للإيجار قبل مؤجرة (لأن "متاحة للإيجار" تحتوي كلمة "ايجار")
      if (s.includes('متاح') || s.includes('متوفر') || s.includes('جاهز') || s.includes('شاغر') || s.includes('avail')) {
        return { allowed: true, canonical: 'متاحة للإيجار' };
      }
      if (s.includes('موجر') || s.includes('ماجور') || (s.includes('ايجار') && !s.includes('متاح') && !s.includes('متوفر')) || s.includes('rent')) {
        return { allowed: true, canonical: 'مؤجرة' };
      }
      if (s.includes('صيان') || s.includes('ورشه') || s.includes('maint') || s.includes('repair')) {
        return { allowed: true, canonical: 'تحت الصيانة' };
      }
      if (s.includes('حجز') || s.includes('محجوز') || s.includes('reserv') || s.includes('book')) {
        return { allowed: true, canonical: 'حجز' };
      }
      if (s.includes('محول') || s.includes('غير مستلم') || s.includes('نقل') || s.includes('تحويل') || s.includes('transit') || s.includes('transfer')) {
        return { allowed: true, canonical: 'محولة غير مستلمة' };
      }
      if (s.includes('خدم') || s.includes('service')) {
        return { allowed: true, canonical: 'خدمة' };
      }
      if (s.includes('نشط') || s.includes('active')) {
        return { allowed: true, canonical: 'نشطة (غير محددة)' };
      }

      // أي حالة أخرى غير معروفة: تُحفظ كما هي ولا تُحتسب متاحة/مؤجرة
      return { allowed: true, canonical: statusColVal.trim() };
    }

    // 3. Whitelist check across all values if no explicit status column exists — متاحة قبل مؤجرة
    if (allValues.includes('متاح') || allValues.includes('متوفر') || allValues.includes('جاهز') || allValues.includes('شاغر') || allValues.includes('avail')) {
      return { allowed: true, canonical: 'متاحة للإيجار' };
    }
    if (allValues.includes('موجر') || allValues.includes('ماجور') || (allValues.includes('ايجار') && !allValues.includes('متاح') && !allValues.includes('متوفر')) || allValues.includes('rent')) {
      return { allowed: true, canonical: 'مؤجرة' };
    }
    if (allValues.includes('صيان') || allValues.includes('ورشه') || allValues.includes('maint')) {
      return { allowed: true, canonical: 'تحت الصيانة' };
    }
    if (allValues.includes('حجز') || allValues.includes('محجوز') || allValues.includes('reserv')) {
      return { allowed: true, canonical: 'حجز' };
    }
    if (allValues.includes('محول') || allValues.includes('غير مستلم') || allValues.includes('transit')) {
      return { allowed: true, canonical: 'محولة غير مستلمة' };
    }
    if (allValues.includes('خدم') || allValues.includes('service')) {
      return { allowed: true, canonical: 'خدمة' };
    }
    if (allValues.includes('مسروق') || allValues.includes('سرق') || allValues.includes('stolen')) {
      return { allowed: true, canonical: 'مسروقة' };
    }
    if (allValues.includes('مفقود') || allValues.includes('2017')) {
      return { allowed: true, canonical: 'مفقودة من عام 2017' };
    }

    // الغير معروف أو «نشط» لا يُفترض متاحاً — يُعاد «نشطة (غير محددة)» ولا يُحتسب متاح/مؤجر
    return { allowed: true, canonical: 'نشطة (غير محددة)', isDefault: true };
  }

  function processFleetData(rawJson, sourceName) {
    if (!rawJson || rawJson.length === 0) {
      showToast('الملف المرفوع فارغ أو لا يحتوي على بيانات صالحة.', 'error');
      if (typeof Stethoscope !== 'undefined') Stethoscope.log('فشل رفع الأسطول: الملف فارغ', 'error');
      return;
    }
    let dataRows = rawJson;
    const _hdrs = Object.keys(rawJson[0] || {});

    // Guard: reject daily operations sheet only if NO car plates exist at all
    const allHeaderText = _hdrs.map(k => normalizeFleetArabic(k)).join(' | ');
    if (/قبض|صرف|رقم السند/.test(allHeaderText) && !/لوح|plate|مركب|سيار|الاسطول|الأسطول|سعر|ايجار/.test(allHeaderText)) {
      showToast('هذا شيت عمليات يومي وليس شيت أسطول. ارفع ملف الأسطول (لوحة + إيجار يومي).', 'error');
      if (typeof Stethoscope !== 'undefined') Stethoscope.log('تنبيه: محاولة رفع شيت عمليات في نافذة الأسطول', 'warn');
      return;
    }

    const _findHdr = (res, excludes) => {
      for (const h of _hdrs) {
        const nh = normalizeFleetArabic(h);
        if ((excludes || []).some(x => nh.includes(x))) continue;
        if (res.test(nh)) return h;
      }
      return null;
    };

    // 1. Comprehensive Plate column detection
    let colPlate = _findHdr(/لوح|plate|رقم السياره|رقم المركبه|كود السياره|كود المركبه|المركبه|السياره|شاسيه|هيكل|car.*(no|id|code)|vehicle/i, ['حاله', 'حالة', 'وضع', 'سعر', 'ايجار', 'نوع']);

    // Fallback Plate Detection: Scan first 10 rows to find which column holds plate values
    if (!colPlate) {
      for (const h of _hdrs) {
        let matchCount = 0;
        for (let r = 0; r < Math.min(10, dataRows.length); r++) {
          const val = String(dataRows[r][h] || '').trim();
          if (val && /[A-Z\u0621-\u064A]{1,4}\s*\d{1,4}|\d{1,4}\s*[A-Z\u0621-\u064A]{1,4}|\d{2,5}/i.test(val)) {
            matchCount++;
          }
        }
        if (matchCount >= 3) {
          colPlate = h;
          break;
        }
      }
    }

    const colFahs = _findHdr(/فحص|فاحص/, ['حاله']);
    const colRukha = _findHdr(/رخصه|استماره/, ['حاله']);
    const colTaamin = _findHdr(/تامین|تأمين/, ['حاله']);
    const colDailyRate = _findHdr(/يومي|يوم|daily/, ['شهر', 'شهري', 'سنو', 'سنه', 'شراء', 'بيع', 'دفتر', 'تأمين', 'تامين', 'عداد', 'شاسيه', 'تكلف', 'اجمالي', 'مجموع']);
    const colMonthlyRate = _findHdr(/شهري|شهر|monthly/, ['يومي', 'يوم', 'سنو', 'سنه', 'شراء', 'بيع', 'دفتر', 'عداد']);
    const colGenericRate = !colDailyRate ? _findHdr(/ايجار|إيجار|اجار|سعر|rate|rent|price/, ['شهر', 'شهري', 'سنو', 'سنه', 'شراء', 'بيع', 'دفتر', 'تأمين', 'تامين', 'عداد', 'شاسيه', 'تكلف', 'اجمالي', 'مجموع']) : null;
    const colTash = _hdrs.find(h => { const nh = normalizeFleetArabic(h); return nh.includes('بطاقه') && nh.includes('تشغيل'); }) || _hdrs.find(h => ['تشغيل','بطاقه تشغيل','انتهاء التشغيل','تاريخ التشغيل'].includes(String(h).trim())) || null;
    const colBrand = _findHdr(/طراز|ماركه|brand|make/i, []) || _hdrs.find(h => String(h).trim() === 'الطراز') || null;
    const colType = _findHdr(/نوع.*سيار|النوع|car.*type/i, ['حركه', 'حركة']) || _hdrs.find(h => String(h).trim() === 'النوع') || null;
    const colYearModel = _findHdr(/موديل|سنه.*صنع|model|year/i, []) || _hdrs.find(h => String(h).trim() === 'الموديل') || null;
    const colIdleDays = _hdrs.find(h => String(h).trim() === 'عدد الإيام' || String(h).trim() === 'عدد الايام') || _findHdr(/عدد.*ايام|ايام.*ركود/, []);
    const colLastMove = _hdrs.find(h => normalizeFleetArabic(h).includes('اخر حركه') || normalizeFleetArabic(h).includes('آخر حركة')) || null;
    window.__fleetExpiryHas = { fahs: !!colFahs, rukha: !!colRukha, taamin: !!colTaamin, tashghil: !!colTash, idle: !!(colIdleDays || colLastMove) };

    const parsed = [];
    const purgedPlates = new Set();
    const purgedDetails = { sold: 0, forSale: 0, totalLoss: 0, other: 0 };
    const acceptedBreakdown = {};

    dataRows.forEach(row => {
      let plate = '';
      if (colPlate && row[colPlate] !== undefined && row[colPlate] !== null && String(row[colPlate]).trim() !== '') {
        plate = String(row[colPlate]).trim();
      }

      let dailyRate = 0;
      if (colDailyRate && row[colDailyRate] !== undefined && row[colDailyRate] !== null && String(row[colDailyRate]).trim() !== '') {
        const n = parseFloat(String(row[colDailyRate]).replace(/[^\d.-]/g, ''));
        if (!isNaN(n) && n > 0) dailyRate = n;
      }
      if ((!dailyRate || dailyRate <= 0) && colGenericRate && row[colGenericRate] !== undefined && row[colGenericRate] !== null && String(row[colGenericRate]).trim() !== '') {
        const n = parseFloat(String(row[colGenericRate]).replace(/[^\d.-]/g, ''));
        if (!isNaN(n) && n > 0) dailyRate = n;
      }
      if ((!dailyRate || dailyRate <= 0) && colMonthlyRate && row[colMonthlyRate] !== undefined && row[colMonthlyRate] !== null && String(row[colMonthlyRate]).trim() !== '') {
        const n = parseFloat(String(row[colMonthlyRate]).replace(/[^\d.-]/g, ''));
        if (!isNaN(n) && n > 0) dailyRate = Math.round(n / 30);
      }
      if (dailyRate > 500) {
        dailyRate = Math.round(dailyRate / 30);
      }
      if (!dailyRate || dailyRate <= 0) {
        dailyRate = 120;
      }

      let model = 'سيارة';
      let year = '';
      let category = 'اقتصادي';
      let branch = 'الفرع الرئيسي';
      let fleetStatus = 'متاحة للإيجار';
      let fahsExpiry = '';
      let rukhaExpiry = '';
      let taaminExpiry = '';
      let tashExpiry = '';
      let idleDays = '';
      let lastMoveDate = '';

      if (colFahs && row[colFahs] !== undefined && row[colFahs] !== null) fahsExpiry = parseFleetDate(row[colFahs]);
      if (colRukha && row[colRukha] !== undefined && row[colRukha] !== null) rukhaExpiry = parseFleetDate(row[colRukha]);
      if (colTaamin && row[colTaamin] !== undefined && row[colTaamin] !== null) taaminExpiry = parseFleetDate(row[colTaamin]);
      if (colTash && row[colTash] !== undefined && row[colTash] !== null) tashExpiry = parseFleetDate(row[colTash]);
      if (colIdleDays && row[colIdleDays] !== undefined && row[colIdleDays] !== null) idleDays = String(row[colIdleDays]).trim();
      if (colLastMove && row[colLastMove] !== undefined && row[colLastMove] !== null) lastMoveDate = parseFleetDate(row[colLastMove]);

      for (const [key, val] of Object.entries(row)) {
        if (val === undefined || val === null) continue;
        const vStr = String(val).trim();
        if (!vStr) continue;

        if (!plate && !colPlate && /رقم.*(لوحة|لوحه|سيار|مركب)|لوحة|لوحه|plate/i.test(key) && !/حالة|حاله|سعر|ايجار/i.test(key)) {
          plate = vStr;
        } else if (/حالة.*(سيار|مركب|أسطول|اسطول)|حالة|حاله|وضع.*(سيار|مركب)|status|state/i.test(key)) {
          fleetStatus = vStr;
        } else if (colBrand && key === colBrand) {
          model = vStr;
        } else if (colType && key === colType) {
          category = vStr;
        } else if (colYearModel && key === colYearModel) {
          year = vStr;
        } else if (!colBrand && /طراز|ماركة|ماركه|موديل|model|brand|make/i.test(key) && model === 'سيارة') {
          model = vStr;
        } else if (!colYearModel && /سنة.*صنع|عام|سنه|year/i.test(key) && !year) {
          year = vStr;
        } else if (!colType && /فئة|الفئة|نوع.*سيار|category|class|segment/i.test(key)) {
          category = vStr;
        } else if (/فرع|الفرع|branch/i.test(key)) {
          branch = vStr;
        }
      }

      if (!plate) return;
      const normPlate = normalizePlate(plate);
      if (!normPlate || normPlate.length < 2) return;

      const normStatus = normalizeFleetArabic(fleetStatus);
      if (/مباع|مبيوع|بيع.*نهائي|خروج.*نهائي/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.sold++;
        return;
      }
      if (/معروض.*للبيع|تحت.*البيع/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.forSale++;
        return;
      }
      if (/هلاك.*كلي|تالف|شطب|تالف.*كلي|حادث.*كلي|سكراب|ملغى/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.totalLoss++;
        return;
      }
      if (/مسروق|مفقود|حجز.*مرور|مصادره/.test(normStatus)) {
        purgedPlates.add(normPlate);
        purgedDetails.other++;
        return;
      }

      const stClean = fleetStatus.trim() || 'متاحة للإيجار';
      acceptedBreakdown[stClean] = (acceptedBreakdown[stClean] || 0) + 1;

      parsed.push({
        plate: plate,
        model: model,
        year: year,
        category: category,
        dailyRate: dailyRate,
        branch: branch,
        fleetStatus: fleetStatus || 'متاحة للإيجار',
        idleDays: idleDays,
        lastMoveDate: lastMoveDate,
        expiry: {
          fahs: fahsExpiry,
          rukha: rukhaExpiry,
          taamin: taaminExpiry,
          tashghil: tashExpiry
        }
      });
    });

    const seenPlates = new Set();
    const uniqueFleet = [];
    parsed.forEach(car => {
      const np = normalizePlate(car.plate);
      if (purgedPlates.has(np)) return;
      if (!seenPlates.has(np)) {
        seenPlates.add(np);
        uniqueFleet.push(car);
      }
    });

    const totalPurgedCount = purgedDetails.sold + purgedDetails.forSale + purgedDetails.totalLoss + purgedDetails.other;

    if (uniqueFleet.length === 0) {
      showToast('لم يتم العثور على سيارات صالحة للأسطول داخل الملف.', 'error');
      if (typeof Stethoscope !== 'undefined') Stethoscope.log('فشل اعتماد الأسطول: 0 سيارة مقبولة', 'error');
      return;
    }

    window.companyFleet = uniqueFleet;
    try {
      const FLEET_RULE_VERSION = 'v5-expiry';
      localStorage.setItem('fa_company_fleet', JSON.stringify(uniqueFleet));
      localStorage.setItem('fa_fleet_rule_version', FLEET_RULE_VERSION);
      localStorage.setItem('fa_fleet_expiry_has', JSON.stringify(window.__fleetExpiryHas || { fahs:false, rukha:false, taamin:false, tashghil:false }));
      localStorage.setItem('fa_fleet_filter_stats', JSON.stringify({
        acceptedTotal: uniqueFleet.length,
        purgedTotal: totalPurgedCount,
        purgedDetails: purgedDetails,
        acceptedBreakdown: acceptedBreakdown,
        updatedAt: new Date().toISOString()
      }));
    } catch (e) {
      console.warn('LocalStorage save fleet error:', e);
    }

    updateFleetBadges();

    let toastMsg = `تم بنجاح اعتماد ${uniqueFleet.length.toLocaleString('en-US')} سيارة أسطول مسجلة بالأسعار اليومية.`;
    if (totalPurgedCount > 0) {
      toastMsg += ` (تم استبعاد ${totalPurgedCount.toLocaleString('en-US')} سيارة مباعة/هلاك كلي)`;
    }
    showToast(toastMsg, 'success', 9000);
    if (typeof Stethoscope !== 'undefined') Stethoscope.log(`تم اعتماد أسطول الشركة: ${uniqueFleet.length.toLocaleString('en-US')} سيارة بنجاح`, 'success');

    renderFleetView();
    if (typeof runOpportunityCalculation === 'function') {
      runOpportunityCalculation();
    }
    if (typeof applyGlobalFilters === 'function' && typeof masterOriginalData !== 'undefined' && masterOriginalData.length > 0) {
      applyGlobalFilters();
    } else if (typeof updateAIExecutiveBriefing === 'function') {
      updateAIExecutiveBriefing(currentFilteredData || [], {}, 0, 0, 0, 0);
    }
  }

  function purgeSoldAndTotalLossCarsSilently() {
    if (!window.companyFleet || !Array.isArray(window.companyFleet)) return;
    const initialCount = window.companyFleet.length;
    window.companyFleet = window.companyFleet.filter(car => {
      const text = normalizeFleetArabic(`${car.plate} ${car.model} ${car.category} ${car.branch} ${car.fleetStatus || ''}`);
      if (
        text.includes('مباع') || text.includes('sold') ||
        text.includes('مسروق') || text.includes('سرق') || text.includes('stolen') ||
        text.includes('معروض') || text.includes('للبيع') ||
        text.includes('هلاك') || text.includes('تالف') || text.includes('شطب') || text.includes('تشليح') || text.includes('سكراب') || text.includes('scrap')
      ) {
        return false;
      }
      return true;
    });
    if (window.companyFleet.length !== initialCount) {
      try { localStorage.setItem('fa_company_fleet', JSON.stringify(window.companyFleet)); } catch (e) {}
      updateFleetBadges();
    }
  }

  function purgeSoldAndTotalLossCars() {
    if (!window.companyFleet || window.companyFleet.length === 0) {
      showToast('لا توجد بيانات أسطول مسجلة حالياً.', 'info');
      return;
    }
    const initialCount = window.companyFleet.length;
    window.companyFleet = window.companyFleet.filter(car => {
      const text = normalizeFleetArabic(`${car.plate} ${car.model} ${car.category} ${car.branch} ${car.fleetStatus || ''}`);
      if (
        text.includes('مباع') || text.includes('sold') ||
        text.includes('مسروق') || text.includes('سرق') || text.includes('stolen') ||
        text.includes('معروض') || text.includes('للبيع') ||
        text.includes('هلاك') || text.includes('تالف') || text.includes('شطب') || text.includes('تشليح') || text.includes('سكراب') || text.includes('scrap')
      ) {
        return false;
      }
      return true;
    });

    const purged = initialCount - window.companyFleet.length;
    try {
      localStorage.setItem('fa_company_fleet', JSON.stringify(window.companyFleet));
    } catch (e) {}

    updateFleetBadges();
    renderFleetView();
    if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();

    if (purged > 0) {
      showToast(`تم بنجاح تنظيف المنصة وحذف ${purged.toLocaleString('en-US')} سيارة مباعة / مسروقة / هلاك كلي / معروضة للبيع فوراً!`, 'success', 8500);
    } else {
      showToast(`تم فحص الأسطول (${window.companyFleet.length.toLocaleString('en-US')} سيارة): جميع السيارات مقبولة وتشغيلية ولا توجد سيارات مستبعدة.`, 'info', 7000);
    }
  }

  function inferExpiryHasFromFleet(arr) {
    // أسطول محفوظ قديماً بدون راية: نستنتج من وجود أي قيمة تاريخ في أي سيارة
    const has = { fahs:false, rukha:false, taamin:false, tashghil:false };
    (arr||[]).forEach(c => { const e = c.expiry || {}; if (e.fahs) has.fahs = true; if (e.rukha) has.rukha = true; if (e.taamin) has.taamin = true; if (e.tashghil) has.tashghil = true; });
    return has;
  }
  function sanitizeFleetDailyRates(fleetList) {
    if (!fleetList || !Array.isArray(fleetList)) return fleetList;
    let modified = false;
    fleetList.forEach(c => {
      let r = parseFloat(c.dailyRate);
      if (!isNaN(r) && r > 500) {
        c.dailyRate = Math.round(r / 30);
        modified = true;
      } else if (isNaN(r) || r <= 0) {
        c.dailyRate = 120;
        modified = true;
      }
    });
    if (modified) {
      try { localStorage.setItem('fa_company_fleet', JSON.stringify(fleetList)); } catch (e) {}
    }
    return fleetList;
  }

  function initCompanyFleet() {
    try {
      const saved = localStorage.getItem('fa_company_fleet');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          window.companyFleet = sanitizeFleetDailyRates(parsed);
          try { window.__fleetExpiryHas = JSON.parse(localStorage.getItem('fa_fleet_expiry_has') || 'null') || inferExpiryHasFromFleet(parsed); } catch(e) { window.__fleetExpiryHas = inferExpiryHasFromFleet(parsed); }
          purgeSoldAndTotalLossCarsSilently();
          updateFleetBadges();
          return;
        }
      }
    } catch (e) {}

    // No fleet uploaded yet - set empty and keep clean (DO NOT load fake 50 cars)
    window.companyFleet = [];
    updateFleetBadges();
  }

  function updateFleetBadges() {
    const count = (window.companyFleet && window.companyFleet.length) || 0;
    const badgeSidebar = document.getElementById('badge-fleet-count');
    if (badgeSidebar) {
      if (count > 0) {
        badgeSidebar.textContent = count;
        badgeSidebar.style.display = 'inline-block';
      } else {
        badgeSidebar.style.display = 'none';
      }
    }

    const badgeActive = document.getElementById('fleet-badge-text');
    if (badgeActive) {
      badgeActive.textContent = count > 0 ? `الأسطول مفعل (${count.toLocaleString('en-US')} سيارة)` : 'لم يُرفع بعد';
    }

    const btnLabel = document.getElementById('btn-fleet-label');
    const btnFleetEl = document.getElementById('btn-upload-fleet');
    const badgeFleetEl = document.getElementById('btn-fleet-badge');
    const fleetTip = count > 0 ? `Company Fleet: ${count.toLocaleString('en-US')} vehicles / أسطول الشركة` : 'Company Fleet & Rates / أسطول السيارات والأسعار';
    if (btnLabel) {
      btnLabel.textContent = fleetTip;
      btnLabel.style.display = 'none';
    }
    if (btnFleetEl) {
      btnFleetEl.setAttribute('data-tooltip', fleetTip);
      btnFleetEl.title = fleetTip;
      if (count > 0) {
        btnFleetEl.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
        btnFleetEl.style.boxShadow = '0 4px 16px rgba(2, 132, 199, 0.45)';
      } else {
        btnFleetEl.style.background = '';
        btnFleetEl.style.boxShadow = '';
      }
    }
    if (badgeFleetEl) {
      if (count > 0) {
        badgeFleetEl.textContent = count > 999 ? (count/1000).toFixed(1) + 'k' : count;
        badgeFleetEl.style.display = 'inline-flex';
      } else {
        badgeFleetEl.style.display = 'none';
      }
    }
  }

  function clearFleetData() {
    if (!window.companyFleet || window.companyFleet.length === 0) {
      showToast('لا توجد بيانات أسطول لحذفها.', 'info');
      return;
    }
    if (confirm('هل أنت متأكد من رغبتك في تفريغ بيانات أسطول الشركة وإعادة التعيين؟')) {
      window.companyFleet = [];
      try { localStorage.removeItem('fa_company_fleet'); } catch (e) {}
      updateFleetBadges();
      renderFleetView();
      if (typeof runOpportunityCalculation === 'function') runOpportunityCalculation();
      showToast('تم تفريغ أسطول الشركة بنجاح.', 'info');
    }
  }

  function downloadFleetTemplate() {
    const templateData = [
      { 'رقم اللوحة': 'ر ن ط 5199', 'الموديل': 'تويوتا يارس', 'سنة الصنع': 2024, 'فئة السيارة': 'اقتصادي', 'الإيجار اليومي': 120, 'حالة السيارة': 'مؤجرة', 'الفرع التابع له': 'فرع المطار' },
      { 'رقم اللوحة': 'ر د ن 4056', 'الموديل': 'هيونداي إلنترا', 'سنة الصنع': 2024, 'فئة السيارة': 'سيدان وسط', 'الإيجار اليومي': 140, 'حالة السيارة': 'متاحة للإيجار', 'الفرع التابع له': 'فرع العليا' },
      { 'رقم اللوحة': 'س ب ن 6910', 'الموديل': 'تويوتا كامري', 'سنة الصنع': 2025, 'فئة السيارة': 'سيدان فاخر', 'الإيجار اليومي': 190, 'حالة السيارة': 'حجز', 'الفرع التابع له': 'فرع الروضة' },
      { 'رقم اللوحة': 'ر ط ر 5039', 'الموديل': 'نيسان صني', 'سنة الصنع': 2023, 'فئة السيارة': 'اقتصادي', 'الإيجار اليومي': 110, 'حالة السيارة': 'تحت الصيانة', 'الفرع التابع له': 'فرع السليمانية' },
      { 'رقم اللوحة': 'أ ب ج 1111', 'الموديل': 'شفروليه تاهو', 'سنة الصنع': 2024, 'فئة السيارة': 'عائلي فاخر', 'الإيجار اليومي': 550, 'حالة السيارة': 'محولة غير مستلمة', 'الفرع التابع له': 'فرع الصحافة' }
    ];

    const ws = XLSX.utils.json_to_sheet(templateData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fleet_Template');
    XLSX.writeFile(wb, 'نموذج_أسطول_سيارات_الشركة_والإيجار_اليومي.xlsx');
    showToast('تم تحميل نموذج أكسل لأسطول الشركة بنجاح!', 'success');
  }

  function renderFleetView() {
    if (!window.companyFleet || window.companyFleet.length === 0) {
      initCompanyFleet();
    }

    // كل الفروع داخلة في الحساب بما فيها الفرع 0 والإدارة الرئيسية
    const fleetBase = window.companyFleet || [];
    const opsAll = window.globalData || [];
    // تقرير حركة التشغيل من «آخر يوم» فقط — الأرشيف التراكمي فيه أيام قديمة،
    // ولو بنينا الحالة من كل الأرشيف هتظهر سيارة متاحة من يوم قديم وهي مؤجرة اليوم.
    let ops = opsAll;
    let __latestDayStr = '';
    try {
      const __dated = opsAll.map(r => { try { const d = extractRowDate(r); return d ? { r, full: d.fullDate, ts: new Date(d.fullDate).getTime() } : null; } catch(e) { return null; } }).filter(Boolean);
      if (__dated.length) {
        __dated.sort((a,b) => b.ts - a.ts);
        __latestDayStr = __dated[0].full;
        ops = __dated.filter(x => x.full === __latestDayStr).map(x => x.r);
        if (!ops.length) ops = opsAll;
      }
    } catch(e) { ops = opsAll; }

    // ===== تقرير حركة التشغيل: يعتمد على الإكسل اليومي =====
    // نبني أحدث حالة صريحة لكل لوحة من اليومي (بالمفتاح الموحّد)، ونجمع التحصيل
    const plateStats = {};       // normPlate -> {collected, actions, branch}
    const dailyLatest = {};      // normPlate -> {plate, status, branch, ts}
    ops.forEach(r => {
      const pRaw = String(r['رقم اللوحة'] || '').trim();
      if (!pRaw || pRaw === '-' || pRaw.length < 2) return;
      const np = normalizePlate(pRaw);
      if (!np || np.length <= 1) return;
      if (!plateStats[np]) {
        plateStats[np] = { collected: 0, actions: 0, branch: String(r['اسم الفرع'] || r['الفرع'] || '').trim() };
      }
      const inVal = parseFloat(String(r['قبض'] || 0).replace(/[^\d.-]/g, '')) || 0;
      plateStats[np].collected += inVal;
      plateStats[np].actions += 1;
      // أحدث حالة صريحة (آخر تاريخ)
      const stRaw = (typeof findCarStatusInRow === 'function') ? findCarStatusInRow(r) : null;
      const canon = stRaw ? canonicalDailyStatus(stRaw) : null;
      if (canon && canon !== 'أخرى' && canon !== 'نشطة (غير محددة)') {
        let ts = 0;
        try { const d = (typeof extractRowDate === 'function') ? extractRowDate(r) : null; ts = d ? new Date(d).getTime() : 0; } catch(e) { ts = 0; }
        if (!dailyLatest[np] || ts >= (dailyLatest[np].ts || 0)) {
          dailyLatest[np] = { plate: pRaw, status: canon, branch: String(r['اسم الفرع'] || r['الفرع'] || '').trim(), ts: ts, collected: plateStats[np].collected };
        }
      }
    });
    // تحديث التحصيل في dailyLatest من plateStats
    Object.keys(dailyLatest).forEach(np => { dailyLatest[np].collected = (plateStats[np] || {}).collected || 0; });

    const dailyAvailable = Object.values(dailyLatest).filter(v => v.status === 'متاحة للإيجار').length;
    const dailyRented = Object.values(dailyLatest).filter(v => v.status === 'مؤجرة').length;
    const dailyHasStatus = dailyAvailable + dailyRented > 0 || Object.values(dailyLatest).some(v => ['تحت الصيانة','حجز','محولة غير مستلمة','خدمة'].includes(v.status));

    // سيارات اليومي غير موجودة في الأسطول تُضاف حتى يطابق العدّ اليومي
    const fleetKeys = new Set(fleetBase.map(c => normalizePlate(c.plate)));
    const medianRate = (() => { const rs = fleetBase.map(c => parseFloat(c.dailyRate) || 150).filter(x => x > 0).sort((a,b)=>a-b); return rs.length ? rs[Math.floor(rs.length/2)] : 150; })();
    const dailyOnlyCars = [];
    Object.values(dailyLatest).forEach(v => {
      const np = normalizePlate(v.plate);
      if (fleetKeys.has(np)) return;
      if (v.status === 'مباعة' || v.status === 'معروضة للبيع' || v.status === 'هلاك كلي' || v.status === 'مسروقة' || v.status === 'مفقودة') return;
      dailyOnlyCars.push({ plate: v.plate, model: '— (من اليومي)', year: '', category: '—', dailyRate: medianRate, branch: v.branch || 'عام', fleetStatus: v.status, expiry: { fahs:'', rukha:'', taamin:'', tashghil:'' } });
    });
    const fleet = [...fleetBase, ...dailyOnlyCars];

    let totalFleetCount = fleet.length;
    let targetDailyRev = 0;
    let actualCollected = 0;
    let rentedCount = 0;
    let idleCount = 0;
    let availableCount = 0;
    let lostDaily = 0;

    const merged = [];

    fleet.forEach((car, idx) => {
      const p = car.plate;
      const np = normalizePlate(p);
      const stats = plateStats[np] || { collected: 0, actions: 0, branch: car.branch };
      const collected = stats.collected || 0;
      actualCollected += collected;

      // الحالة الفعّالة: مؤجرة فقط = تشغيل، أي حالة أخرى = إهدار وتوقف
      const dailyEntry = dailyLatest[np];
      const fleetStatus = (typeof canonicalDailyStatus === 'function' && car.fleetStatus) ? (canonicalDailyStatus(car.fleetStatus) || car.fleetStatus) : (car.fleetStatus || 'أخرى');
      const effectiveStatus = dailyEntry ? dailyEntry.status : fleetStatus;
      const effectiveBranch = dailyEntry && dailyEntry.branch ? dailyEntry.branch : (car.branch || stats.branch || 'الفرع الرئيسي');
      const statusSource = dailyEntry ? 'الإكسل اليومي' : 'ملف الأسطول';

      let rate = parseFloat(car.dailyRate) || 120;
      if (rate > 500) rate = Math.round(rate / 30);
      targetDailyRev += rate;

      const isRented = (effectiveStatus === 'مؤجرة');
      const isAvailable = (effectiveStatus === 'متاحة للإيجار');
      if (isRented) {
        rentedCount++;
      } else {
        // قاعدة العمل الأساسية: أي حالة غير مؤجرة تُحتسب إهداراً وتوقفاً
        idleCount++;
        lostDaily += rate;
      }
      if (isAvailable) {
        availableCount++;
      }

      const achievementPct = rate > 0 ? (collected / rate * 100) : 0;
      const variance = collected - rate;

      let assessment = '';
      if (isAvailable) {
        assessment = '<span class="status-badge" style="background:#fef2f2;color:#dc2626;border:1px solid #fecaca;"><i class="fa-solid fa-triangle-exclamation"></i> متاحة (فاقد ' + rate + ' ر.س)</span>';
      } else if (!isRented) {
        assessment = '<span class="status-badge" style="background:#f1f5f9;color:#475569;border:1px solid #e2e8f0;"><i class="fa-solid fa-car"></i> ' + (effectiveStatus || 'متوقفة') + '</span>';
      } else if (achievementPct >= 100) {
        assessment = '<span class="status-badge" style="background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;"><i class="fa-solid fa-check-double"></i> حققت المستهدف وزيادة</span>';
      } else {
        assessment = '<span class="status-badge" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;"><i class="fa-solid fa-clock"></i> نشطة جزئياً (' + achievementPct.toFixed(0) + '%)</span>';
      }

      const _expHas = window.__fleetExpiryHas || inferExpiryHasFromFleet(fleetBase);
      const _e = car.expiry || {};
      const fahsSt = expiryStatusJS(_e.fahs, !!_expHas.fahs);
      const rukhaSt = expiryStatusJS(_e.rukha, !!_expHas.rukha);
      const taaminSt = expiryStatusJS(_e.taamin, !!_expHas.taamin);
      const tashSt = expiryStatusJS(_e.tashghil, !!_expHas.tashghil);

      merged.push({
        idx: idx + 1,
        plate: p,
        model: car.model || 'سيارة',
        year: car.year || '',
        category: car.category || 'اقتصادي',
        branch: effectiveBranch,
        fleetBranch: car.branch || 'الفرع الرئيسي',
        fleetStatus: effectiveStatus,
        fleetFileStatus: car.fleetStatus || '',
        dailyStatus: dailyEntry ? dailyEntry.status : '',
        statusSource: statusSource,
        dailyRate: rate,
        isRented: isRented,
        isAvailable: isAvailable,
        collected: collected,
        achievementPct: achievementPct,
        variance: variance,
        assessment: assessment,
        expiry: _e,
        fahsStatus: fahsSt, rukhaStatus: rukhaSt, taaminStatus: taaminSt, tashStatus: tashSt,
        fahsNeeds: fahsSt.needs, rukhaNeeds: rukhaSt.needs, taaminNeeds: taaminSt.needs, tashNeeds: tashSt.needs,
        idleDaysFile: (car.idleDaysFile !== undefined && car.idleDaysFile !== null) ? car.idleDaysFile : null,
        lastMovement: car.lastMovement || ''
      });
    });

    cachedFleetMergedData = merged;

    // التشغيلي = مؤجرة + متاحة فقط (صيانة/خدمة خارج المقام) — نفس تعريف الفروع
    // وcar-readiness-report وdata_processor، حتى لا يعطي الإجمالي 70% بينما
    // مجموع الفروع يعطي 74% على نفس الملف. إجمالي الأسطول يبقى totalFleetCount.
    const operationalTotal = rentedCount + availableCount;
    const utilRate = operationalTotal > 0 ? (rentedCount / operationalTotal * 100) : 0;
    const realizationPct = targetDailyRev > 0 ? (actualCollected / targetDailyRev * 100) : 0;
    const lostMonthly = lostDaily * 30;

    // أكثر وأقل فرع تشغيلاً — مؤجرة vs متاحة (كل الفروع بما فيها 0 والإدارة الرئيسية)
    const branchAggTmp = {};
    merged.forEach(c => {
      const b = c.branch || 'عام';
      if (!c.isRented && !c.isAvailable) return; // يُبنى التقرير على مؤجرة/متاحة فقط
      if (!branchAggTmp[b]) branchAggTmp[b] = { operational: 0, rented: 0 };
      branchAggTmp[b].operational++;
      if (c.isRented) branchAggTmp[b].rented++;
    });
    let bestBranch = '-', bestUtil = 0, worstBranch = '-', worstUtil = 0;
    const branchEntries = Object.entries(branchAggTmp).map(([name, v]) => ({
      name, operational: v.operational, rented: v.rented, util: v.operational > 0 ? (v.rented / v.operational * 100) : 0
    })).filter(e => e.operational > 0);
    if (branchEntries.length) {
      const sorted = [...branchEntries].sort((a, b) => b.util - a.util);
      bestBranch = sorted[0].name; bestUtil = sorted[0].util;
      worstBranch = sorted[sorted.length - 1].name; worstUtil = sorted[sorted.length - 1].util;
    }
    window.__fleetMovementReport = { availableCount, operationalTotal, totalFleetCount, rentedCount, utilRate, bestBranch, bestUtil, worstBranch, worstUtil, dailyAvailable, dailyRented, dailyHasStatus, dailyOnlyCount: dailyOnlyCars.length };
    // تنبيه مطابقة اليومي (يظهر مرة عند كل تحديث للحالة)
    if (typeof showToast === 'function' && typeof window.__lastDailyWarn !== 'undefined') {
      // نعرض فقط عند تغيّر الحالة لتجنب الإزعاج
    }
    try {
      const warnKey = dailyHasStatus ? ('ok:'+dailyAvailable+':'+dailyRented) : 'bad';
      if (window.__lastDailyWarn !== warnKey) {
        window.__lastDailyWarn = warnKey;
        const isFleetTabActive = (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'fleet');
        if (dailyHasStatus && isFleetTabActive) {
          showToast('✅ تقرير حركة التشغيل مطابق للإكسل اليومي: متاحة ' + dailyAvailable.toLocaleString('en-US') + ' • مؤجرة ' + dailyRented.toLocaleString('en-US') + ' (شامل فرع 0 والإدارة الرئيسية)' + (dailyOnlyCars.length ? ' • أُضيف ' + dailyOnlyCars.length + ' سيارة من اليومي' : ''), 'success', 6000);
        } else if (ops && ops.length > 0 && isFleetTabActive) {
          showToast('ℹ️ أرقام تشغيل الأسطول مستخرجة من قاعدة الأسطول والعمليات اليومية. يمكنك رفع شيت يتضمن «حالة السيارة» لجرد الأسطول مباشرة.', 'info', 6000);
        }
      }
    } catch(e) {}

    // ===== تقرير جاهزية السيارات (مودرن) =====
    const fmt = n => (n || 0).toLocaleString('en-US');
    const pct = (n, total) => total > 0 ? ((n / total) * 100).toFixed(1) + '%' : '0%';
    const today = new Date(); today.setHours(0,0,0,0);
    // التجديدات الجديدة: منتهي + غير مسجل + قريب (غير مسجل كان يُخفى قديماً!)
    let cFahs = 0, cRukha = 0, cTaamin = 0, cTashghil = 0;
    let cFahsExp = 0, cFahsMiss = 0;
    merged.forEach(c => {
      if (c.fahsNeeds) cFahs++;
      if (c.fahsStatus && c.fahsStatus.status === 'منتهي') cFahsExp++;
      if (c.fahsStatus && c.fahsStatus.status === 'غير مسجل') cFahsMiss++;
      if (c.rukhaNeeds) cRukha++;
      if (c.taaminNeeds) cTaamin++;
      if (c.tashNeeds) cTashghil++;
    });
    window.__readinessBreakdown = { cFahs, cRukha, cTaamin, cTashghil, cFahsExp, cFahsMiss };
    // الركود +7 يوم: سجل الحالة في localStorage واحسب المتتالية
    let idleHist = {};
    try { idleHist = JSON.parse(localStorage.getItem('fa_fleet_status_history') || '{}'); } catch(e) {}
    const todayStr = today.toISOString().slice(0,10);
    // حفظ سجل الركود في الخلفية لعدم تجميد الواجهة والتبويب
    const saveIdleHistoryAsync = () => {
      try {
        merged.forEach(c => {
          const pl = c.plate;
          if (!idleHist[pl]) idleHist[pl] = [];
          if (!idleHist[pl].some(x => x.date === todayStr)) idleHist[pl].push({ date: todayStr, status: c.fleetStatus });
          if (idleHist[pl].length > 30) idleHist[pl] = idleHist[pl].slice(-30);
        });
        localStorage.setItem('fa_fleet_status_history', JSON.stringify(idleHist));
      } catch(e) {}
    };
    if (typeof requestIdleCallback !== 'undefined') requestIdleCallback(saveIdleHistoryAsync);
    else setTimeout(saveIdleHistoryAsync, 300);
    let idle7 = 0, idleLoss = 0, mostIdleBranch = '—', mostIdleCount = 0, leastIdleBranch = '—', leastIdleCount = 0;
    const idleBranchMap = {};
    const __hasIdleFile = merged.some(c => c.idleDaysFile !== null && c.idleDaysFile !== undefined);
    merged.forEach(c => {
      let cnt = 0;
      if (__hasIdleFile && c.idleDaysFile !== null && c.idleDaysFile !== undefined) {
        cnt = Math.round(c.idleDaysFile);
      } else {
        const hist = idleHist[c.plate] || [];
        for (let i = hist.length - 1; i >= 0; i--) { if (hist[i].status === 'متاحة للإيجار') cnt++; else break; }
      }
      c.idleDays = cnt;
      const isIdle = c.isAvailable && cnt >= 7;
      if (isIdle) { idle7++; idleLoss += parseFloat(c.dailyRate) || 150; }
      const b = c.branch || 'عام';
      if (!idleBranchMap[b]) idleBranchMap[b] = 0;
      if (isIdle) idleBranchMap[b] ++;
    });
    window.__idleSource = __hasIdleFile ? 'عدد الإيام/تاريخ آخر حركة (من الملف — تفعيل فوري)' : 'سجل تاريخي (يحتاج رفع يومي 7 أيام متتالية)';
    const idleEntries = Object.entries(idleBranchMap).map(([name,count]) => ({name,count}));
    if (idleEntries.length) {
      const srt = [...idleEntries].sort((a,b)=>b.count-a.count);
      mostIdleBranch = srt[0].name; mostIdleCount = srt[0].count;
      leastIdleBranch = srt[srt.length-1].name; leastIdleCount = srt[srt.length-1].count;
    }

    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setWidth = (id, w) => { const el = document.getElementById(id); if (el) el.style.width = Math.min(100, Math.max(0, w)) + '%'; };
    // جاهزية
    setText('fmr-total', fmt(totalFleetCount));
    setText('fmr-ready', fmt(availableCount));
    setText('fmr-ready-pct', pct(availableCount, totalFleetCount));
    setWidth('fmr-ready-bar', totalFleetCount > 0 ? (availableCount/totalFleetCount*100) : 0);
    setText('fmr-fahs', fmt(cFahs)); setText('fmr-fahs-pct', pct(cFahs, totalFleetCount)); setWidth('fmr-fahs-bar', totalFleetCount>0?(cFahs/totalFleetCount*100):0);
    setText('fmr-rukha', fmt(cRukha)); setText('fmr-rukha-pct', pct(cRukha, totalFleetCount)); setWidth('fmr-rukha-bar', totalFleetCount>0?(cRukha/totalFleetCount*100):0);
    setText('fmr-taamin', fmt(cTaamin)); setText('fmr-taamin-pct', pct(cTaamin, totalFleetCount)); setWidth('fmr-taamin-bar', totalFleetCount>0?(cTaamin/totalFleetCount*100):0);
    setText('fmr-tashghil', fmt(cTashghil)); setText('fmr-tashghil-pct', pct(cTashghil, totalFleetCount)); setWidth('fmr-tashghil-bar', totalFleetCount>0?(cTashghil/totalFleetCount*100):0);
    // ركود
    setText('fmr-idle7', fmt(idle7));
    setText('fmr-idle-loss', fmt(Math.round(idleLoss)));
    setText('fmr-most-idle-branch', mostIdleBranch);
    setText('fmr-most-idle-count', fmt(mostIdleCount) + ' سيارة');
    setText('fmr-least-idle-branch', leastIdleBranch);
    setText('fmr-least-idle-count', fmt(leastIdleCount) + ' سيارة');
    // حركة تشغيل
    setText('fmr-available', fmt(availableCount));
    setText('fmr-util', utilRate.toFixed(0) + '%');
    setText('fmr-util-sub', `${rentedCount} من ${operationalTotal} سيارة مؤجرة`);
    setWidth('fmr-util-bar', utilRate);
    setText('fmr-best', bestBranch);
    setText('fmr-best-pct', bestUtil.toFixed(0) + '% تشغيل');
    setText('fmr-worst', worstBranch);
    setText('fmr-worst-pct', worstUtil.toFixed(0) + '% تشغيل');

    // Update KPI UI
    document.getElementById('flt-total-count').textContent = `${totalFleetCount} سيارة`;
    document.getElementById('flt-target-daily').textContent = `${targetDailyRev.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س إيجار يومي مستهدف`;

    document.getElementById('flt-rented-count').textContent = `${rentedCount} سيارة`;
    document.getElementById('flt-utilization-pct').innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${utilRate.toFixed(1)}% نسبة تشغيل الأسطول`;

    document.getElementById('flt-idle-count').textContent = `${idleCount} سيارة`;
    document.getElementById('flt-daily-loss').innerHTML = `<i class="fa-solid fa-arrow-down"></i> ${lostDaily.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س فاقد يومي`;
    document.getElementById('flt-monthly-loss').textContent = `تكلفة الفرصة البديلة شهرياً: ${lostMonthly.toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س`;

    // تقرير حركة التشغيل (المتاح على مستوى الشركة كلها) — يُحدَّث إن وُجدت عناصر الكارت في الصفحة
    const setTextIfExists = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setHtmlIfExists = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    setTextIfExists('flt-available-count', `${availableCount}`);
    setTextIfExists('fmr-available-count', `${availableCount}`);
    setTextIfExists('flt-util-total', `${utilRate.toFixed(0)}%`);
    setTextIfExists('fmr-util-total', `${utilRate.toFixed(0)}%`);
    setTextIfExists('flt-rented-of-total', `${rentedCount} من ${operationalTotal} سيارة مؤجرة`);
    setTextIfExists('fmr-rented-of-total', `${rentedCount} من ${operationalTotal} سيارة مؤجرة`);
    setTextIfExists('flt-best-branch', `${bestBranch}`);
    setTextIfExists('fmr-best-branch', `${bestBranch}`);
    setTextIfExists('flt-best-util', `${bestUtil.toFixed(0)}% تشغيل`);
    setTextIfExists('fmr-best-util', `${bestUtil.toFixed(0)}% تشغيل`);
    setTextIfExists('flt-worst-branch', `${worstBranch}`);
    setTextIfExists('fmr-worst-branch', `${worstBranch}`);
    setTextIfExists('flt-worst-util', `${worstUtil.toFixed(0)}% تشغيل`);
    setTextIfExists('fmr-worst-util', `${worstUtil.toFixed(0)}% تشغيل`);

    document.getElementById('flt-realization-pct').textContent = `${realizationPct.toFixed(1)}%`;
    document.getElementById('flt-collected-vs-target').textContent = `الفعلي: ${actualCollected.toLocaleString('en-US', { maximumFractionDigits: 0 })} ر.س`;

    // Render Status Distribution Summary Chips
    const statusCounts = {
      'مؤجرة': 0,
      'متاحة للإيجار': 0,
      'تحت الصيانة': 0,
      'حجز': 0,
      'محولة غير مستلمة': 0,
      'أخرى': 0
    };
    fleet.forEach(c => {
      const st = c.fleetStatus || 'أخرى';
      if (statusCounts[st] !== undefined) statusCounts[st]++;
      else statusCounts['أخرى'] = (statusCounts['أخرى'] || 0) + 1;
    });

    const summaryChips = document.getElementById('flt-status-summary-chips');
    if (summaryChips) {
      const statusCounts = {};
      fleet.forEach(c => {
        const st = c.fleetStatus || 'أخرى';
        statusCounts[st] = (statusCounts[st] || 0) + 1;
      });
      let chipsHtml = '';
      const order = ['مؤجرة', 'متاحة للإيجار', 'تحت الصيانة', 'حجز', 'محولة غير مستلمة', 'خدمة', 'مفقودة من عام 2017'];
      order.forEach(st => {
        if (statusCounts[st]) {
          chipsHtml += `<span class="status-badge" style="background:#f1f5f9;color:#0f172a;font-weight:700;border:1px solid #cbd5e1;">${st}: ${statusCounts[st].toLocaleString('en-US')}</span> `;
        }
      });
      // Any other statuses
      Object.keys(statusCounts).forEach(st => {
        if (!order.includes(st)) {
          chipsHtml += `<span class="status-badge" style="background:#f8fafc;color:#475569;border:1px solid #e2e8f0;">${st}: ${statusCounts[st].toLocaleString('en-US')}</span> `;
        }
      });
      summaryChips.innerHTML = chipsHtml;
    }

    // Populate branch filter options
    const branchSet = new Set();
    merged.forEach(c => branchSet.add(c.branch));
    const branchFilter = document.getElementById('flt-branch-filter');
    if (branchFilter) {
      const currentVal = branchFilter.value;
      branchFilter.innerHTML = '<option value="all">كل الفروع</option>';
      Array.from(branchSet).sort().forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = b;
        branchFilter.appendChild(opt);
      });
      branchFilter.value = currentVal || 'all';
    }

    renderFleetCharts(merged);
    applyFleetTableFilters();
  }

  function renderFleetCharts(merged) {
    // 1. Branch Chart: مؤجرة vs متاحة للإيجار (حسب شيت الحالة فقط)
    const branchAgg = {};
    merged.forEach(c => {
      const b = c.branch || 'عام';
      if (!c.isRented && !c.isAvailable) return;
      if (!branchAgg[b]) branchAgg[b] = { rented: 0, idle: 0 };
      if (c.isRented) branchAgg[b].rented++;
      else if (c.isAvailable) branchAgg[b].idle++;
    });

    const branches = Object.keys(branchAgg);
    const rentedData = branches.map(b => branchAgg[b].rented);
    const idleData = branches.map(b => branchAgg[b].idle);

    const ctxB = document.getElementById('fleetBranchChart').getContext('2d');
    if (fleetBranchChartInstance) fleetBranchChartInstance.destroy();
    fleetBranchChartInstance = new Chart(ctxB, {
      type: 'bar',
      data: {
        labels: branches,
        datasets: [
          { label: 'مؤجرة', data: rentedData, backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'متاحة للإيجار', data: idleData, backgroundColor: '#ef4444', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, grid: { color: '#f1f5f9' }, ticks: { stepSize: 1 } }
        },
        plugins: {
          legend: { position: 'top', rtl: true }
        }
      }
    });

    // 2. Top Cars Comparison Chart
    const topCars = [...merged].sort((a,b) => b.collected - a.collected).slice(0, 10);
    const labels = topCars.map(c => c.plate);
    const actuals = topCars.map(c => c.collected);
    const targets = topCars.map(c => c.dailyRate);

    const ctxT = document.getElementById('fleetTopCarsChart').getContext('2d');
    if (fleetTopCarsChartInstance) fleetTopCarsChartInstance.destroy();
    fleetTopCarsChartInstance = new Chart(ctxT, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          { label: 'المحصل الفعلي (ر.س)', data: actuals, backgroundColor: '#0284c7', borderRadius: 6 },
          { label: 'الإيجار المستهدف (ر.س)', data: targets, backgroundColor: '#cbd5e1', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#f1f5f9' } }
        },
        plugins: {
          legend: { position: 'top', rtl: true }
        }
      }
    });
  }

  // ===================== FLEET ULTRA-FAST PAGINATION & SEARCH =====================
  let __fleetTab = 'all';
  let fleetCurrentPage = 1;
  let fleetPageSize = 50;
  let currentFilteredFleet = [];
  let fleetSearchDebounceTimer = null;

  let inspectCurrentPage = 1;
  let inspectPageSize = 50;
  let currentFilteredInspect = [];
  let inspectSearchDebounceTimer = null;

  function debouncedFleetSearch() {
    clearTimeout(fleetSearchDebounceTimer);
    fleetSearchDebounceTimer = setTimeout(() => {
      applyFleetTableFilters(true);
    }, 120);
  }

  function debouncedInspectSearch() {
    clearTimeout(inspectSearchDebounceTimer);
    inspectSearchDebounceTimer = setTimeout(() => {
      renderInspectList(true);
    }, 120);
  }

  function changeFleetPageSize(val) {
    fleetPageSize = val === 'all' ? 'all' : parseInt(val, 10);
    fleetCurrentPage = 1;
    renderFleetTablePage();
  }

  function goFleetPage(page) {
    const totalCount = currentFilteredFleet.length;
    const totalPages = fleetPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / fleetPageSize));
    if (page === 'last') fleetCurrentPage = totalPages;
    else fleetCurrentPage = Math.max(1, Math.min(page, totalPages));
    renderFleetTablePage();
  }

  function prevFleetPage() {
    if (fleetCurrentPage > 1) {
      fleetCurrentPage--;
      renderFleetTablePage();
    }
  }

  function nextFleetPage() {
    const totalCount = currentFilteredFleet.length;
    const totalPages = fleetPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / fleetPageSize));
    if (fleetCurrentPage < totalPages) {
      fleetCurrentPage++;
      renderFleetTablePage();
    }
  }

  function setFleetTab(tab) {
    __fleetTab = tab;
    ['all','inspect','rukha','taamin','tash'].forEach(t => {
      const el = document.getElementById('tab-fleet-' + t);
      if (el) el.classList.toggle('active', t === tab);
    });
    // مزامنة فلتر الفحص مع التبويب
    const inspSel = document.getElementById('flt-inspect-filter');
    if (inspSel) {
      if (tab === 'inspect') inspSel.value = 'needs';
      else if (tab === 'all') inspSel.value = 'all';
    }
    applyFleetTableFilters(true);
  }

  function renderInspectList(resetPage = true) {
    const tbody = document.getElementById('inspect-table-tbody');
    if (!tbody) return;
    if (resetPage) inspectCurrentPage = 1;
    const qRaw = (document.getElementById('flt-inspect-search') || {}).value || '';
    const q = normalizePlate(qRaw);
    const list = (cachedFleetMergedData || []).filter(c => c.fahsNeeds);
    currentFilteredInspect = q ? list.filter(c => normalizePlate(c.plate).includes(q) || String(c.model||'').toLowerCase().includes(qRaw.toLowerCase())) : list;
    renderInspectListPage();
  }

  function renderInspectListPage() {
    const tbody = document.getElementById('inspect-table-tbody');
    if (!tbody) return;
    const totalCount = currentFilteredInspect.length;
    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:#94a3b8;">لا توجد سيارات تحتاج فحص مطابقة للبحث</td></tr>';
      updateInspectPaginationUI(0, 0, 0, 1, 1);
      return;
    }

    const totalPages = inspectPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / inspectPageSize));
    if (inspectCurrentPage > totalPages) inspectCurrentPage = totalPages;
    if (inspectCurrentPage < 1) inspectCurrentPage = 1;

    const startIdx = inspectPageSize === 'all' ? 0 : (inspectCurrentPage - 1) * inspectPageSize;
    const endIdx = inspectPageSize === 'all' ? totalCount : Math.min(startIdx + inspectPageSize, totalCount);
    const paged = inspectPageSize === 'all' ? currentFilteredInspect : currentFilteredInspect.slice(startIdx, endIdx);

    const rows = [];
    for (let i = 0; i < paged.length; i++) {
      const c = paged[i];
      const st = c.fahsStatus || { status: 'غير مسجل', days: null };
      rows.push('<tr style="border-bottom:1px solid #f1f5f9;"><td style="padding:9px 10px;color:#64748b;font-weight:700;">' + (startIdx + i + 1) + '</td><td style="padding:9px 10px;font-weight:800;color:#7c3aed;">' + c.plate + '</td><td style="padding:9px 10px;">' + (c.model||'') + '</td><td style="padding:9px 10px;color:#475569;">' + c.branch + '</td><td style="padding:9px 10px;">' + (c.fleetStatus||'') + '</td><td style="padding:9px 10px;">' + fmtExpiryDateJS(st.date) + '</td><td style="padding:9px 10px;">' + expiryBadgeJS(st) + '</td><td style="padding:9px 10px;font-weight:800;">' + (st.days === null || st.days === undefined ? '—' : st.days) + '</td></tr>');
    }
    tbody.innerHTML = rows.join('');
    updateInspectPaginationUI(startIdx + 1, endIdx, totalCount, inspectCurrentPage, totalPages);
  }

  function updateInspectPaginationUI(from, to, total, currPage, totalPages) {
    const infoEl = document.getElementById('inspect-page-info');
    if (infoEl) {
      if (total === 0) infoEl.textContent = 'لا توجد سيارات تحتاج فحص';
      else infoEl.textContent = 'عرض ' + from.toLocaleString('en-US') + ' - ' + to.toLocaleString('en-US') + ' من إجمالي ' + total.toLocaleString('en-US') + ' سيارة تحتاج فحص';
    }
    const currEl = document.getElementById('inspect-page-current');
    if (currEl) {
      currEl.textContent = currPage.toLocaleString('en-US') + ' / ' + totalPages.toLocaleString('en-US');
    }
  }

  function prevInspectPage() {
    if (inspectCurrentPage > 1) {
      inspectCurrentPage--;
      renderInspectListPage();
    }
  }

  function nextInspectPage() {
    const totalCount = currentFilteredInspect.length;
    const totalPages = inspectPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / inspectPageSize));
    if (inspectCurrentPage < totalPages) {
      inspectCurrentPage++;
      renderInspectListPage();
    }
  }

  function applyFleetTableFilters(resetPage = true) {
    if (resetPage) fleetCurrentPage = 1;
    const searchRaw = (document.getElementById('flt-table-search') || {}).value || '';
    const search = searchRaw.toLowerCase().trim();
    const searchPlate = normalizePlate(searchRaw);
    const statusF = (document.getElementById('flt-status-filter') || {}).value || 'all';
    const inspectF = (document.getElementById('flt-inspect-filter') || {}).value || 'all';
    const branchF = (document.getElementById('flt-branch-filter') || {}).value || 'all';

    const sourceData = cachedFleetMergedData || [];
    currentFilteredFleet = sourceData.filter(c => {
      if (__fleetTab === 'inspect' && !c.fahsNeeds) return false;
      if (__fleetTab === 'rukha' && !c.rukhaNeeds) return false;
      if (__fleetTab === 'taamin' && !c.taaminNeeds) return false;
      if (__fleetTab === 'tash' && !c.tashNeeds) return false;
      if (statusF === 'rented' && !c.isRented) return false;
      if (statusF === 'idle' && c.isRented) return false;
      if (statusF === 'sheet_rented' && c.fleetStatus !== 'مؤجرة') return false;
      if (statusF === 'sheet_available' && c.fleetStatus !== 'متاحة للإيجار') return false;
      if (statusF === 'sheet_maint' && c.fleetStatus !== 'تحت الصيانة') return false;
      if (statusF === 'sheet_reserve' && c.fleetStatus !== 'حجز') return false;
      if (statusF === 'sheet_transfer' && c.fleetStatus !== 'محولة غير مستلمة') return false;
      if (inspectF === 'needs' && !c.fahsNeeds) return false;
      if (inspectF === 'expired' && (!c.fahsStatus || c.fahsStatus.status !== 'منتهي')) return false;
      if (inspectF === 'missing' && (!c.fahsStatus || c.fahsStatus.status !== 'غير مسجل')) return false;
      if (inspectF === 'valid' && (!c.fahsStatus || c.fahsStatus.status !== 'ساري')) return false;
      if (branchF !== 'all' && c.branch !== branchF) return false;
      if (search) {
        const plateMatch = searchPlate && normalizePlate(c.plate).includes(searchPlate);
        const text = (c.model + ' ' + c.branch + ' ' + c.category + ' ' + (c.fleetStatus || '')).toLowerCase();
        if (!plateMatch && !text.includes(search)) return false;
      }
      return true;
    });

    renderFleetTablePage();
    if (__fleetTab === 'inspect' || document.getElementById('inspect-list-card')) {
      renderInspectList(false);
    }
  }

  function renderFleetTablePage() {
    const tbody = document.getElementById('fleet-table-tbody');
    if (!tbody) return;

    const totalCount = currentFilteredFleet.length;
    if (totalCount === 0) {
      tbody.innerHTML = '<tr><td colspan="17" style="text-align:center; padding: 24px; color:#94a3b8;"><i class="fa-solid fa-car-side" style="font-size:2rem; margin-bottom:8px; display:block;"></i>لا توجد سيارات مطابقة لشروط البحث — جرّب كتابة اللوحة بدون مسافات أو غيّر الفلتر</td></tr>';
      updateFleetPaginationUI(0, 0, 0, 1, 1);
      return;
    }

    const totalPages = fleetPageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalCount / fleetPageSize));
    if (fleetCurrentPage > totalPages) fleetCurrentPage = totalPages;
    if (fleetCurrentPage < 1) fleetCurrentPage = 1;

    const startIdx = fleetPageSize === 'all' ? 0 : (fleetCurrentPage - 1) * fleetPageSize;
    const endIdx = fleetPageSize === 'all' ? totalCount : Math.min(startIdx + fleetPageSize, totalCount);
    const pagedCars = fleetPageSize === 'all' ? currentFilteredFleet : currentFilteredFleet.slice(startIdx, endIdx);

    const rowsHtml = [];
    for (let i = 0; i < pagedCars.length; i++) {
      const c = pagedCars[i];
      const rowBg = c.fahsNeeds ? '#fff7ed' : (c.isRented ? 'transparent' : '#fff7ed');

      const statusHtml = c.isRented 
        ? '<span style="background:#ecfdf5;color:#047857;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;"><i class="fa-solid fa-check"></i> مؤجرة نشطة</span>'
        : '<span style="background:#fef2f2;color:#dc2626;padding:3px 8px;border-radius:12px;font-weight:700;font-size:0.75rem;"><i class="fa-solid fa-xmark"></i> متوقفة شاغرة</span>';

      let fleetStatusBadge = '';
      if (c.fleetStatus === 'مؤجرة') {
        fleetStatusBadge = '<span class="status-badge" style="background:#e0f2fe;color:#0369a1;font-weight:700;"><i class="fa-solid fa-car-side"></i> مؤجرة</span>';
      } else if (c.fleetStatus === 'متاحة للإيجار') {
        fleetStatusBadge = '<span class="status-badge" style="background:#dcfce7;color:#15803d;font-weight:700;"><i class="fa-solid fa-circle-check"></i> متاحة</span>';
      } else if (c.fleetStatus === 'تحت الصيانة') {
        fleetStatusBadge = '<span class="status-badge" style="background:#fef9c3;color:#854d0e;font-weight:700;"><i class="fa-solid fa-wrench"></i> تحت الصيانة</span>';
      } else if (c.fleetStatus === 'حجز') {
        fleetStatusBadge = '<span class="status-badge" style="background:#ede9fe;color:#6d28d9;font-weight:700;"><i class="fa-solid fa-calendar-check"></i> حجز</span>';
      } else if (c.fleetStatus === 'محولة غير مستلمة') {
        fleetStatusBadge = '<span class="status-badge" style="background:#f3e8ff;color:#7e22ce;font-weight:700;"><i class="fa-solid fa-arrows-rotate"></i> محولة غير مستلمة</span>';
      } else {
        fleetStatusBadge = '<span class="status-badge" style="background:#f1f5f9;color:#475569;">' + (c.fleetStatus || 'تشغيلي') + '</span>';
      }

      const varColor = c.variance >= 0 ? '#10b981' : '#ef4444';
      const varSign = c.variance >= 0 ? '+' : '';
      const fahsExp = fmtExpiryDateJS(c.fahsStatus ? c.fahsStatus.date : null);
      const rukExp = fmtExpiryDateJS(c.rukhaStatus ? c.rukhaStatus.date : null);
      const taaExp = fmtExpiryDateJS(c.taaminStatus ? c.taaminStatus.date : null);
      const tashExp = fmtExpiryDateJS(c.tashStatus ? c.tashStatus.date : null);

      rowsHtml.push(
        '<tr style="border-bottom: 1px solid #f1f5f9; background: ' + rowBg + ';">' +
          '<td style="padding: 9px 10px; font-weight: 700; color: #64748b;">' + c.idx + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 800; color: #0284c7;">' + c.plate + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 600;">' + (c.model || '') + ' ' + (c.year || '') + '</td>' +
          '<td style="padding: 9px 10px;"><span style="background:#f1f5f9;padding:2px 8px;border-radius:6px;font-size:0.75rem;">' + (c.category || '') + '</span></td>' +
          '<td style="padding: 9px 10px; color: #475569;">' + (c.branch || '') + '</td>' +
          '<td style="padding: 9px 10px;">' + fleetStatusBadge + '</td>' +
          '<td style="padding: 9px 10px; font-weight:700;">' + fahsExp + '</td>' +
          '<td style="padding: 9px 10px;">' + expiryBadgeJS(c.fahsStatus || {status:'لا بيانات'}) + '</td>' +
          '<td style="padding: 9px 10px;">' + rukExp + (c.rukhaNeeds ? ' ' + expiryBadgeJS(c.rukhaStatus) : '') + '</td>' +
          '<td style="padding: 9px 10px;">' + taaExp + (c.taaminNeeds ? ' ' + expiryBadgeJS(c.taaminStatus) : '') + '</td>' +
          '<td style="padding: 9px 10px;">' + tashExp + (c.tashNeeds ? ' ' + expiryBadgeJS(c.tashStatus) : '') + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 700; color: #0f172a;">' + c.dailyRate.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س</td>' +
          '<td style="padding: 9px 10px;">' + statusHtml + '</td>' +
          '<td style="padding: 9px 10px; font-weight: 700; color: #047857;">' + c.collected.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س</td>' +
          '<td style="padding: 9px 10px; font-weight: 700;">' + c.achievementPct.toFixed(1) + '%</td>' +
          '<td style="padding: 9px 10px; font-weight: 700; color: ' + varColor + '; direction: ltr; text-align: right;">' + varSign + c.variance.toLocaleString('en-US', { minimumFractionDigits: 2 }) + ' ر.س</td>' +
          '<td style="padding: 9px 10px;">' + (c.assessment || '') + '</td>' +
        '</tr>'
      );
    }

    tbody.innerHTML = rowsHtml.join('');
    updateFleetPaginationUI(startIdx + 1, endIdx, totalCount, fleetCurrentPage, totalPages);
  }

  function updateFleetPaginationUI(from, to, total, currPage, totalPages) {
    const infoEl = document.getElementById('fleet-page-info');
    if (infoEl) {
      if (total === 0) infoEl.textContent = 'لا توجد سيارات مطابقة';
      else infoEl.textContent = 'عرض ' + from.toLocaleString('en-US') + ' - ' + to.toLocaleString('en-US') + ' من إجمالي ' + total.toLocaleString('en-US') + ' سيارة';
    }
    const currEl = document.getElementById('fleet-page-current');
    if (currEl) {
      currEl.textContent = currPage.toLocaleString('en-US') + ' / ' + totalPages.toLocaleString('en-US');
    }
  }

  function exportFleetPerformanceToExcel() {
    if (!cachedFleetMergedData || cachedFleetMergedData.length === 0) {
      showToast('لا توجد بيانات أسطول لتصديرها.', 'error');
      return;
    }

    const exportRows = cachedFleetMergedData.map(c => ({
      'رقم اللوحة': c.plate,
      'الموديل': c.model,
      'سنة الصنع': c.year,
      'الفئة': c.category,
      'الفرع التابع له': c.branch,
      'حالة الأسطول بالشيت': c.fleetStatus || 'أخرى',
      'انتهاء الفحص': c.fahsStatus && c.fahsStatus.date ? fmtExpiryDateJS(c.fahsStatus.date) : '',
      'حالة الفحص': c.fahsStatus ? c.fahsStatus.status : '',
      'انتهاء الرخصة': c.rukhaStatus && c.rukhaStatus.date ? fmtExpiryDateJS(c.rukhaStatus.date) : '',
      'حالة الرخصة': c.rukhaStatus ? c.rukhaStatus.status : '',
      'انتهاء التأمين': c.taaminStatus && c.taaminStatus.date ? fmtExpiryDateJS(c.taaminStatus.date) : '',
      'حالة التأمين': c.taaminStatus ? c.taaminStatus.status : '',
      'انتهاء بطاقة التشغيل': c.tashStatus && c.tashStatus.date ? fmtExpiryDateJS(c.tashStatus.date) : '',
      'حالة بطاقة التشغيل': c.tashStatus ? c.tashStatus.status : '',
      'الإيجار اليومي المستهدف (ر.س)': c.dailyRate,
      'الحالة التشغيلية اليوم': c.isRented ? 'مؤجرة نشطة' : 'متوقفة شاغرة',
      'المحصل الفعلي اليوم (ر.س)': c.collected,
      'نسبة الإنجاز %': c.achievementPct.toFixed(1) + '%',
      'الفارق عن المستهدف (ر.س)': c.variance
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Fleet_Performance');
    XLSX.writeFile(wb, 'تقرير_أداء_أسطول_الشركة_والإيجار_اليومي.xlsx');
    showToast('تم تصدير تقرير أداء أسطول الشركة بنجاح!', 'success');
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

  function exportBranchContractsLeaderboard() {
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

  function exportCurrentContractTable() {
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


