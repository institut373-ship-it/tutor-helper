
    // --- НАСТРОЙКИ, АККАУНТ И МОНЕТИЗАЦИЯ ---


    function ensureAccountCredentials() {
      let login = localStorage.getItem('tutor_account_login');
      let password = localStorage.getItem('tutor_account_password');
      if (!login) {
        const randNum = Math.floor(10000 + Math.random() * 90000);
        login = `tutor_${randNum}`;
        localStorage.setItem('tutor_account_login', login);
      }
      if (!password) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        let pass = '';
        for (let i = 0; i < 8; i++) {
          pass += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        password = pass;
        localStorage.setItem('tutor_account_password', password);
      }
      return { login, password };
    }

    function renderAccountSettingsUI() {
      const { login, password } = ensureAccountCredentials();
      const loginEl = document.getElementById('settings-login-display');
      const passEl = document.getElementById('settings-password-display');
      const visBtn = document.getElementById('btn-toggle-pass-vis');
      if (loginEl) loginEl.textContent = login;
      if (passEl) {
        passEl.textContent = isSettingsPasswordVisible ? password : '•'.repeat(Math.max(8, password.length));
      }
      if (visBtn) {
        visBtn.textContent = isSettingsPasswordVisible ? 'Скрыть' : 'Показать';
      }
    }

    function toggleSettingsPasswordVisibility() {
      isSettingsPasswordVisible = !isSettingsPasswordVisible;
      renderAccountSettingsUI();
    }

    async function copyAccountCredential(field) {
      const { login, password } = ensureAccountCredentials();
      const val = field === 'login' ? login : password;
      if (navigator.clipboard) {
        try { await navigator.clipboard.writeText(val); } catch (e) {}
      }
      showToast(field === 'login' ? 'Логин скопирован' : 'Пароль скопирован');
    }

    function toggleSettingsSubform(mode) {
      const editForm = document.getElementById('settings-edit-creds-form');
      const loginForm = document.getElementById('settings-switch-acc-form');
      const { login } = ensureAccountCredentials();
      if (mode === 'edit') {
        const willOpen = editForm.style.display === 'none';
        editForm.style.display = willOpen ? 'block' : 'none';
        loginForm.style.display = 'none';
        if (willOpen) {
          document.getElementById('settings-new-login').value = login;
          document.getElementById('settings-new-password').value = '';
        }
      } else {
        const willOpen = loginForm.style.display === 'none';
        loginForm.style.display = willOpen ? 'block' : 'none';
        editForm.style.display = 'none';
        if (willOpen) {
          document.getElementById('settings-signin-login').value = '';
          document.getElementById('settings-signin-password').value = '';
        }
      }
    }

    function saveUpdatedAccountCredentials() {
      const newLogin = (document.getElementById('settings-new-login')?.value || '').trim();
      const newPass = (document.getElementById('settings-new-password')?.value || '').trim();
      if (newLogin.length < 3) {
        showToast('Логин должен быть не короче 3 символов');
        return;
      }
      localStorage.setItem('tutor_account_login', newLogin);
      if (newPass) {
        if (newPass.length < 8) {
          showToast('Пароль должен быть не короче 8 символов');
          return;
        }
        if (!/[A-Za-zА-Яа-яЁё]/.test(newPass) || !/\d/.test(newPass)) {
          showToast('Пароль должен содержать и буквы, и цифры');
          return;
        }
        localStorage.setItem('tutor_account_password', newPass);
      }
      document.getElementById('settings-edit-creds-form').style.display = 'none';
      renderAccountSettingsUI();
      showToast('Данные аккаунта обновлены');
    }

    function signInWithAccountCredentials() {
      const login = (document.getElementById('settings-signin-login')?.value || '').trim();
      const pass = (document.getElementById('settings-signin-password')?.value || '').trim();
      if (!login || !pass) {
        showToast('Введите логин и пароль');
        return;
      }
      localStorage.setItem('tutor_account_login', login);
      localStorage.setItem('tutor_account_password', pass);
      document.getElementById('settings-switch-acc-form').style.display = 'none';
      renderAccountSettingsUI();
      showToast(`Вы вошли как ${login}`);
    }

    function syncSettingsTaxUI() {
      const effectiveRate = isPro ? financeTaxRate : 0;
      const taxProBadge = document.getElementById('settings-tax-pro-badge');
      const taxLbl = document.getElementById('settings-tax-label');
      if (taxProBadge) taxProBadge.style.display = isPro ? 'none' : 'inline-flex';
      if (taxLbl) taxLbl.textContent = effectiveRate === 0 ? 'Без налога' : `Ставка ${effectiveRate}%`;
      document.getElementById('btn-tax-0')?.classList.toggle('active', effectiveRate === 0);
      document.getElementById('btn-tax-4')?.classList.toggle('active', effectiveRate === 4);
      document.getElementById('btn-tax-6')?.classList.toggle('active', effectiveRate === 6);
    }

    function openSettingsModal() {
      isSettingsPasswordVisible = false;
      document.getElementById('settings-edit-creds-form').style.display = 'none';
      document.getElementById('settings-switch-acc-form').style.display = 'none';
      renderAccountSettingsUI();
      updatePlanUI();
      syncSettingsTaxUI();
      const curTheme = localStorage.getItem('tutor_theme') === 'dark' ? 'dark' : 'light';
      document.getElementById('btn-theme-light')?.classList.toggle('active', curTheme === 'light');
      document.getElementById('btn-theme-dark')?.classList.toggle('active', curTheme === 'dark');
      openModal('modal-settings');
    }



    function updatePlanUI() {
      const settingsBtn = document.getElementById('header-settings-btn');
      const statusBadge = document.getElementById('settings-plan-status');
      const toggleBtn = document.getElementById('toggle-pro-btn');
      const csvBadge = document.getElementById('csv-pro-badge');

      if (settingsBtn) settingsBtn.classList.toggle('is-pro', isPro);
      if (csvBadge) csvBadge.style.display = isPro ? 'none' : 'inline-flex';

      if (isPro) {
        if (statusBadge) {
          statusBadge.textContent = 'Тариф: PRO ★';
          statusBadge.classList.add('pro');
        }
        if (toggleBtn) toggleBtn.textContent = 'Вернуться на Free (тест)';
      } else {
        if (statusBadge) {
          statusBadge.textContent = 'Тариф: Free (до 3)';
          statusBadge.classList.remove('pro');
        }
        if (toggleBtn) toggleBtn.textContent = 'Активировать PRO (тест)';
      }
      syncSettingsTaxUI();
    }

    function openPaywall() {
      if (!isPro) openModal('modal-paywall');
    }

    async function activateProFromPaywall() {
      isPro = true;
      localStorage.setItem('tutor_is_pro', 'true');
      updatePlanUI();
      closeModal('modal-paywall');
      await renderStudents();
      await renderFinance();
      showToast('Тариф PRO активирован!');
    }

    async function toggleProMode() {
      isPro = !isPro;
      localStorage.setItem('tutor_is_pro', String(isPro));
      updatePlanUI();
      await renderStudents();
      await renderFinance();
      showToast(isPro ? 'Включен режим PRO' : 'Включен режим Free (лимит 3 ученика)');
    }

    async function renderAll() {
      ensureAccountCredentials();
      invalidateScheduleConflictCache();
      updatePlanUI();
      document.getElementById('extra-date').value = formatDateISO(selectedDate);
      for (const fn of [renderStudents, renderToday, renderSchedule, renderFinance]) {
        try {
          await fn();
        } catch (err) {
          console.error('Render error in', fn.name, err);
        }
      }
      Object.keys(dirtyTabsMap).forEach(k => { dirtyTabsMap[k] = false; });
    }

    async function startApp() {
      const savedTheme = localStorage.getItem('tutor_theme') === 'dark' ? 'dark' : 'light';
      applyTheme(savedTheme);
      initStaticModalSelects();
      initContainerSwipeGestures();
      initFinanceUI();
      initCalendarSwipeWithoutShake();
      initKeyboardSmartScroll();
      await initDB();
      await seedDemoData();
      await renderAll();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startApp, { once: true });
    } else {
      startApp();
    }
