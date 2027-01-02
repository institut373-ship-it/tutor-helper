    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    });

    (function loadManropeFont() {
      if (document.getElementById('manrope-font-link')) return;
      const link = document.createElement('link');
      link.id = 'manrope-font-link';
      link.rel = 'stylesheet';
      const host = ['https://fonts', 'googleapis', 'com'].join('.');
      const weights = ['400', '500', '600', '700', '800'].join(';');
      link.href = `${host}/css2?family=Manrope:wght@${weights}&display=swap`;
      document.head.appendChild(link);
    })();

    let toastTimerId = null;
    function showToast(msg) {
      triggerHaptic('success');
      const t = document.getElementById('toast');
      if (!t) return;
      t.textContent = msg;
      t.classList.add('show');
      if (toastTimerId) clearTimeout(toastTimerId);
      toastTimerId = setTimeout(() => {
        t.classList.remove('show');
        toastTimerId = null;
      }, 2200);
    }

    function resolveDialogSvg(iconKey) {
      const map = {
        '⚠️': 'alert',
        alert: 'alert',
        '🗑️': 'trash',
        trash: 'trash',
        '💾': 'save',
        save: 'save',
        '📤': 'send',
        send: 'send',
        '↩': 'undo',
        undo: 'undo',
        '📘': 'book',
        book: 'book',
        '👤': 'user',
        user: 'user',
        '👥': 'users',
        users: 'users',
        '🗓️': 'trash'
      };
      const name = map[iconKey] || 'alert';
      return svgIcon(name, 22);
    }

    function showConfirmDialog({ title = 'Подтверждение', message = 'Вы уверены?', confirmText = 'Удалить', cancelText = 'Отмена', icon = 'trash', danger = true } = {}) {
      return new Promise((resolve) => {
        const modal = document.getElementById('modal-confirm');
        const titleEl = document.getElementById('confirm-title');
        const msgEl = document.getElementById('confirm-message');
        const okBtn = document.getElementById('confirm-ok-btn');
        const cancelBtn = document.getElementById('confirm-cancel-btn');
        const iconEl = document.getElementById('confirm-icon');

        titleEl.textContent = title;
        msgEl.style.whiteSpace = 'pre-line';
        msgEl.textContent = message;
        okBtn.textContent = confirmText;
        cancelBtn.textContent = cancelText;
        iconEl.innerHTML = resolveDialogSvg(icon);
        okBtn.className = danger ? 'btn btn-red' : 'btn';

        const refreshHeaderTint = () => {
          const curTheme = localStorage.getItem('tutor_theme') === 'dark' ? 'dark' : 'light';
          syncTelegramThemeColors(curTheme);
        };

        const cleanup = (result) => {
          modal.classList.remove('open');
          okBtn.onclick = null;
          cancelBtn.onclick = null;
          modal.onclick = null;
          refreshHeaderTint();
          resolve(result);
        };

        okBtn.onclick = () => cleanup(true);
        cancelBtn.onclick = () => cleanup(false);
        modal.onclick = (e) => {
          if (e.target === modal) cleanup(false);
        };

        modal.classList.add('open');
        refreshHeaderTint();
      });
    }

    function collapseAllOpenPanelsOnTabSwitch() {
      document.querySelectorAll('.modal-backdrop.open').forEach(el => el.classList.remove('open'));
      syncBodyModalLock();
      closeAgendaMoreMenus();
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open, .fin-month-select-wrap.open, .agenda-bal-topup-wrap.open').forEach(el => el.classList.remove('open'));
      document.querySelectorAll('.fin-forecast-note.open').forEach(el => el.classList.remove('open'));
      document.querySelectorAll('.st-note-collapsible.expanded').forEach(el => el.classList.remove('expanded'));
      document.querySelectorAll('.agenda-card.is-danger-highlight').forEach(el => el.classList.remove('is-danger-highlight'));

      forceConfirmCloseSlotModal = false;
    }



    function moveNavGlassPillToButton(btnEl, withSheen = true) {
      const nav = document.getElementById('bottom-nav');
      const pill = document.getElementById('nav-glass-pill');
      if (!nav || !pill || !btnEl) return;

      const items = Array.from(nav.querySelectorAll('.nav-item'));
      const idx = Math.max(0, items.indexOf(btnEl));
      const navRect = nav.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();

      if (navRect.width > 0 && btnRect.width > 0) {
        const offsetX = btnRect.left - navRect.left - 5;
        pill.style.width = `${btnRect.width}px`;
        pill.style.transform = `translate3d(${offsetX}px, 0, 0) scale(1)`;
      } else {
        pill.style.transform = `translate3d(calc(${idx * 100}% + ${idx * 4}px), 0, 0) scale(1)`;
      }

      if (withSheen) {
        pill.classList.remove('is-sheen');
        void pill.offsetWidth;
        pill.classList.add('is-sheen');
      }
    }

    function initInteractiveBottomNav() {
      const nav = document.getElementById('bottom-nav');
      const pill = document.getElementById('nav-glass-pill');
      if (!nav || !pill || nav.dataset.scrubBound) return;
      nav.dataset.scrubBound = '1';

      const items = Array.from(nav.querySelectorAll('.nav-item'));
      const tabMeta = [
        { id: 'today', title: 'Расписание' },
        { id: 'schedule', title: 'График' },
        { id: 'students', title: 'Ученики' },
        { id: 'finance', title: 'Финансы' }
      ];

      const getHoveredIndex = (clientX) => {
        const navRect = nav.getBoundingClientRect();
        const innerLeft = navRect.left + 5;
        const innerWidth = Math.max(1, navRect.width - 10);
        const rel = Math.max(0, Math.min(0.9999, (clientX - innerLeft) / innerWidth));
        return Math.floor(rel * items.length);
      };

      const updateDragVisuals = (clientX) => {
        const navRect = nav.getBoundingClientRect();
        const firstBtn = items[0];
        const btnWidth = firstBtn ? firstBtn.getBoundingClientRect().width : (navRect.width - 22) / 4;
        const minX = 0;
        const maxX = Math.max(0, navRect.width - 10 - btnWidth);
        const rawX = clientX - navRect.left - 5 - btnWidth / 2;
        const clampedX = Math.max(minX, Math.min(maxX, rawX));

        pill.style.width = `${btnWidth}px`;
        pill.style.transform = `translate3d(${clampedX}px, 0, 0) scale(1.06)`;

        const hoverIdx = getHoveredIndex(clientX);
        items.forEach((btn, i) => btn.classList.toggle('active', i === hoverIdx));
        if (navPillDragState && navPillDragState.lastHoverIdx !== hoverIdx) {
          navPillDragState.lastHoverIdx = hoverIdx;
          triggerHaptic('selection');
        }
      };

      nav.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const activeIdx = Math.max(0, items.findIndex(b => b.classList.contains('active')));
        navPillDragState = {
          pointerId: e.pointerId,
          startX: e.clientX,
          isDragging: false,
          lastHoverIdx: activeIdx
        };
      });

      nav.addEventListener('pointermove', (e) => {
        if (!navPillDragState || e.pointerId !== navPillDragState.pointerId) return;
        const dx = Math.abs(e.clientX - navPillDragState.startX);
        if (!navPillDragState.isDragging && dx > 7) {
          navPillDragState.isDragging = true;
          pill.classList.add('is-dragging');
          try { nav.setPointerCapture(e.pointerId); } catch (err) {}
        }
        if (navPillDragState.isDragging) {
          updateDragVisuals(e.clientX);
        }
      });

      const finishNavDrag = (e) => {
        if (!navPillDragState || e.pointerId !== navPillDragState.pointerId) return;
        const wasDragging = navPillDragState.isDragging;
        const targetIdx = navPillDragState.lastHoverIdx;
        navPillDragState = null;

        if (wasDragging) {
          pill.classList.remove('is-dragging');
          try { nav.releasePointerCapture(e.pointerId); } catch (err) {}
          const targetBtn = items[targetIdx];
          const meta = tabMeta[targetIdx];
          if (targetBtn && meta) {
            nav.dataset.suppressClick = '1';
            setTimeout(() => { delete nav.dataset.suppressClick; }, 80);
            switchTab(meta.id, meta.title, targetBtn);
          }
        }
      };

      nav.addEventListener('pointerup', finishNavDrag);
      nav.addEventListener('pointercancel', finishNavDrag);
      window.addEventListener('resize', () => {
        const curBtn = nav.querySelector('.nav-item.active');
        if (curBtn) moveNavGlassPillToButton(curBtn, false);
      });

      requestAnimationFrame(() => {
        const curBtn = nav.querySelector('.nav-item.active');
        if (curBtn) moveNavGlassPillToButton(curBtn, false);
      });
    }



    function switchTab(tabId, title, btnEl) {
      const nav = document.getElementById('bottom-nav');
      if (nav && nav.dataset.suppressClick === '1' && !navPillDragState) {
        delete nav.dataset.suppressClick;
      }

      const prevTabId = lastActiveTabId;
      const prevIdx = TAB_INDEX_MAP[lastActiveTabId] ?? 0;
      const nextIdx = TAB_INDEX_MAP[tabId] ?? 0;
      const dirClass = nextIdx > prevIdx ? 'slide-from-right' : (nextIdx < prevIdx ? 'slide-from-left' : '');
      const titleDirClass = nextIdx > prevIdx ? 'title-slide-right' : (nextIdx < prevIdx ? 'title-slide-left' : '');
      lastActiveTabId = tabId;

      if (prevTabId === 'finance' && tabId !== 'finance') {
        resetFinanceToDefaultState();
      }
      window.scrollTo(0, 0);

      collapseAllOpenPanelsOnTabSwitch();
      document.querySelectorAll('.tab-view').forEach(el => {
        el.classList.remove('active', 'slide-from-right', 'slide-from-left');
      });

      const targetView = document.getElementById('tab-' + tabId);
      if (targetView) {
        void targetView.offsetWidth;
        targetView.classList.add('active');
        if (dirClass) targetView.classList.add(dirClass);
      }

      const titleEl = document.getElementById('header-title');
      if (titleEl) {
        titleEl.classList.remove('title-slide-right', 'title-slide-left');
        titleEl.textContent = title;
        if (titleDirClass) {
          void titleEl.offsetWidth;
          titleEl.classList.add(titleDirClass);
        }
      }

      document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
      btnEl.classList.add('active');
      moveNavGlassPillToButton(btnEl, true);

      if (tabId === 'finance') {
        requestAnimationFrame(() => {
          const activeFinBtn = document.querySelector('#fin-tabs-bar .fin-tab-btn.active');
          if (activeFinBtn) moveFinanceGlassPillToButton(activeFinBtn);
        });
      }

      if (dirtyTabsMap[tabId]) {
        dirtyTabsMap[tabId] = false;
        requestAnimationFrame(() => {
          if (tabId === 'today') {
            renderToday();
          } else if (tabId === 'schedule') {
            renderSchedule();
          } else if (tabId === 'students') {
            renderStudents().then(() => updateFilterChipsOverflowState());
          } else if (tabId === 'finance') {
            renderFinance();
          }
        });
      } else if (tabId === 'students') {
        requestAnimationFrame(() => updateFilterChipsOverflowState());
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initInteractiveBottomNav, { once: true });
    } else {
      initInteractiveBottomNav();
    }





    function syncBodyModalLock() {
      const hasOpen = Boolean(document.querySelector('.modal-backdrop.open'));
      if (hasOpen) {
        if (!document.body.classList.contains('modal-open')) {
          lockedBodyScrollY = window.scrollY || window.pageYOffset || 0;
          document.body.style.top = `-${lockedBodyScrollY}px`;
          document.body.classList.add('modal-open');
        }
      } else if (document.body.classList.contains('modal-open')) {
        document.body.classList.remove('modal-open');
        document.body.style.top = '';
        window.scrollTo(0, lockedBodyScrollY);
      }
    }

    function openModal(id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.add('open');
      syncBodyModalLock();
      el.querySelectorAll('textarea').forEach(ta => autoResizeTextarea(ta));
      const curTheme = localStorage.getItem('tutor_theme') === 'dark' ? 'dark' : 'light';
      syncTelegramThemeColors(curTheme);
    }
        function closeModal(id) {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('open');
        el.style.pointerEvents = '';
        if (document.activeElement && el.contains(document.activeElement)) {
          try { document.activeElement.blur(); } catch (e) {}
        }
      }
      if (id === 'modal-slot' || id === 'modal-extra-lesson') {
        activeProfileAccordionMode = null;
        activeProfileAccContext = null;
        activeGroupBatchItems = null;
        document.getElementById('modal-unsaved')?.classList.remove('open');
        mountSharedEditorTo('student');
      }
      syncBodyModalLock();
      const curTheme = localStorage.getItem('tutor_theme') === 'dark' ? 'dark' : 'light';
      syncTelegramThemeColors(curTheme);
    }


        // --- УНИВЕРСАЛЬНЫЕ КАСТОМНЫЕ ВЫПАДАЮЩИЕ СПИСКИ ---
    function renderCustomSelect(containerId, hiddenInputId, options, selectedValue, onSelectCallback = null) {
      const container = document.getElementById(containerId);
      const hiddenEl = hiddenInputId ? document.getElementById(hiddenInputId) : null;
      if (!container) return;

      const normalizedVal = String(selectedValue ?? (options[0] ? options[0].value : ''));
      if (hiddenEl) hiddenEl.value = normalizedVal;

      customSelectRegistry[containerId] = { hiddenInputId, options, onSelectCallback };

      const currentOpt = options.find(o => String(o.value) === normalizedVal) || options[0] || { label: 'Выбрать...', value: '' };

      const menuHtml = options.map(opt => {
        const isSel = String(opt.value) === normalizedVal;
        const escapedVal = String(opt.value).replace(/'/g, "\\'").replace(/"/g, '&quot;');
        const delBtnHtml = opt.deletable
          ? `<span class="custom-select-del-btn" onclick="event.stopPropagation(); ${opt.onDeleteExpr}" title="Удалить шаблон">✕</span>`
          : '';
        return `
          <button type="button" class="custom-select-option ${isSel ? 'selected' : ''}" data-val="${String(opt.value).replace(/"/g, '&quot;')}" onclick="pickCustomSelectOption(event, '${containerId}', '${escapedVal}')">
            <span>${opt.label}</span>
            <span class="custom-select-opt-right">
              <span class="custom-select-check">${isSel ? '✓' : ''}</span>
              ${delBtnHtml}
            </span>
          </button>
        `;
      }).join('');

      container.innerHTML = `
        <button type="button" class="custom-select-trigger" onclick="toggleCustomSelect(event, '${containerId}')">
          <span class="custom-select-text">${currentOpt.label}</span>
          <span class="custom-select-arrow">▾</span>
        </button>
        <div class="custom-select-menu">${menuHtml}</div>
      `;
    }

    function toggleCustomSelect(event, containerId) {
      event.stopPropagation();
      const target = document.getElementById(containerId);
      const wasOpen = target && target.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open').forEach(el => el.classList.remove('open'));
      if (target && !wasOpen) {
        target.classList.add('open');
      }
    }

    function pickCustomSelectOption(event, containerId, value) {
      event.stopPropagation();
      const reg = customSelectRegistry[containerId];
      const container = document.getElementById(containerId);
      if (!reg || !container) return;

      renderCustomSelect(containerId, reg.hiddenInputId, reg.options, value, reg.onSelectCallback);
      container.classList.remove('open');
      if (typeof reg.onSelectCallback === 'function') {
        reg.onSelectCallback(value);
      }
    }

    function closeAllFloatingMenusOnOutsideTap(e) {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      if (!target.closest('.agenda-more-wrap')) {
        closeAgendaMoreMenus();
      }
      if (!target.closest('.agenda-bal-topup-wrap')) {
        document.querySelectorAll('.agenda-bal-topup-wrap.open').forEach(el => el.classList.remove('open'));
      }
      if (!target.closest('.custom-select') && !target.closest('.st-quick-add') && !target.closest('.subject-tpl-dropdown') && !target.closest('.fin-month-select-wrap') && !target.closest('.agenda-bal-topup-wrap')) {
        document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open, .fin-month-select-wrap.open').forEach(el => el.classList.remove('open'));
      }
    }

    document.addEventListener('click', closeAllFloatingMenusOnOutsideTap);
        function syncTelegramThemeColors(mode) {
      const hasOpenModal = Boolean(document.querySelector('.modal-backdrop.open'));
      const bgHex = hasOpenModal
        ? (mode === 'dark' ? '#04060b' : '#7b7a78')
        : (mode === 'dark' ? '#090d16' : '#f7f6f2');
      document.documentElement.classList.toggle('theme-dark', mode === 'dark');
      document.documentElement.style.backgroundColor = bgHex;
      const metaTheme = document.getElementById('meta-theme-color');
      if (metaTheme) metaTheme.setAttribute('content', bgHex);

      const applyNativeColors = () => {
        try {
          if (window.TelegramWebviewProxy && typeof window.TelegramWebviewProxy.postEvent === 'function') {
            window.TelegramWebviewProxy.postEvent('web_app_set_header_color', JSON.stringify({ color: bgHex }));
            window.TelegramWebviewProxy.postEvent('web_app_set_background_color', JSON.stringify({ color: bgHex }));
          }
          const webapp = tg || window.Telegram?.WebApp;
          if (webapp) {
            if (typeof webapp.setHeaderColor === 'function') webapp.setHeaderColor(bgHex);
            if (typeof webapp.setBackgroundColor === 'function') webapp.setBackgroundColor(bgHex);
            if (typeof webapp.setBottomBarColor === 'function') webapp.setBottomBarColor(bgHex);
          }
        } catch (e) {}
      };

      applyNativeColors();
      if (!window.__tgInitialThemeSynced) {
        window.__tgInitialThemeSynced = true;
        setTimeout(applyNativeColors, 150);
      }
    }

    function applyTheme(mode) {
      document.body.classList.remove('theme-dark', 'theme-light');
      if (mode === 'dark') {
        document.body.classList.add('theme-dark');
      } else {
        document.body.classList.add('theme-light');
      }
      document.getElementById('btn-theme-light')?.classList.toggle('active', mode !== 'dark');
      document.getElementById('btn-theme-dark')?.classList.toggle('active', mode === 'dark');
      syncTelegramThemeColors(mode);
    }

    function setAppTheme(mode) {
      const next = mode === 'dark' ? 'dark' : 'light';
      localStorage.setItem('tutor_theme', next);
      applyTheme(next);
    }

    function initCalendarSwipeWithoutShake() {
      const calModal = document.querySelector('#modal-calendar .modal');
      if (!calModal || calModal.dataset.calSwipeBound) return;
      calModal.dataset.calSwipeBound = '1';

      let startX = 0;
      let startY = 0;
      let isHorizontal = false;

      calModal.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        isHorizontal = false;
      }, { passive: true });

      calModal.addEventListener('touchmove', (e) => {
        e.stopPropagation();
        if (e.touches.length !== 1) return;
        const dx = Math.abs(e.touches[0].clientX - startX);
        const dy = Math.abs(e.touches[0].clientY - startY);
        if (dx > 10 && dx > dy * 1.2) {
          isHorizontal = true;
          e.preventDefault();
        }
      }, { passive: false });

      calModal.addEventListener('touchend', async (e) => {
        e.stopPropagation();
        if (!isHorizontal || !e.changedTouches || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) < 42) return;
        const dir = dx < 0 ? 1 : -1;
        await shiftCalendarMonth(dir);
        triggerHaptic('light');
        const gridEl = document.getElementById('cal-grid');
        if (gridEl) {
          gridEl.classList.remove('swipe-anim-next', 'swipe-anim-prev');
          void gridEl.offsetWidth;
          gridEl.classList.add(dir > 0 ? 'swipe-anim-next' : 'swipe-anim-prev');
        }
      }, { passive: true });
    }
        function initKeyboardSmartScroll() {
      if (window.__kbSmartScrollBound) return;
      window.__kbSmartScrollBound = true;

      const lockDocumentShift = () => {
        if (document.body.classList.contains('modal-open')) {
          if (window.scrollY !== 0 || window.pageYOffset !== 0) {
            window.scrollTo(0, 0);
          }
          document.documentElement.scrollTop = 0;
        }
      };

      const positionInputOverKeyboard = (el) => {
        lockDocumentShift();
        const vv = window.visualViewport;
        const openBackdrop = document.querySelector('.modal-backdrop.open');
        const openModalBox = openBackdrop?.querySelector('.modal');
        if (!openBackdrop || !openModalBox) return;

        const kbActive = vv && vv.height < window.innerHeight - 90;
        if (kbActive) {
          openBackdrop.style.height = `${Math.round(vv.height)}px`;
          openBackdrop.style.top = `${Math.round(vv.offsetTop)}px`;
          openBackdrop.style.bottom = 'auto';
          openModalBox.style.maxHeight = `${Math.max(210, Math.round(vv.height - 12))}px`;
        } else {
          openBackdrop.style.height = '';
          openBackdrop.style.top = '';
          openBackdrop.style.bottom = '';
          openModalBox.style.maxHeight = '';
        }

        if (!el || typeof el.getBoundingClientRect !== 'function') return;
        const rect = el.getBoundingClientRect();
        const safeTop = (vv ? vv.offsetTop : 0) + 18;
        const safeBottom = (vv ? (vv.offsetTop + vv.height) : window.innerHeight) - 18;

        if (rect.bottom > safeBottom) {
          openModalBox.scrollTop += (rect.bottom - safeBottom);
        } else if (rect.top < safeTop) {
          openModalBox.scrollTop -= (safeTop - rect.top);
        }
      };

      document.addEventListener('focusin', (e) => {
        const target = e.target;
        if (!target || !target.matches || !target.matches('input:not([type="hidden"]):not([type="file"]), textarea')) return;
        requestAnimationFrame(() => positionInputOverKeyboard(target));
        setTimeout(() => positionInputOverKeyboard(target), 320);
      });

      document.addEventListener('focusout', () => {
        setTimeout(() => {
          const active = document.activeElement;
          if (!active || !active.matches || !active.matches('input:not([type="hidden"]):not([type="file"]), textarea')) {
            document.querySelectorAll('.modal-backdrop').forEach(bd => {
              bd.style.height = '';
              bd.style.top = '';
              bd.style.bottom = '';
            });
            document.querySelectorAll('.modal').forEach(m => {
              m.style.maxHeight = '';
            });
            lockDocumentShift();
          }
        }, 120);
      });

      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', () => {
          const active = document.activeElement;
          positionInputOverKeyboard(
            active && active.matches && active.matches('input:not([type="hidden"]):not([type="file"]), textarea') ? active : null
          );
        });
        window.visualViewport.addEventListener('scroll', lockDocumentShift);
      }
    }

    function initContainerSwipeGestures() {
      const container = document.querySelector('.container');
      if (!container || container.dataset.swipeBound) return;
      container.dataset.swipeBound = '1';

      const tabOrder = [
        { id: 'today', title: 'Расписание' },
        { id: 'schedule', title: 'График' },
        { id: 'students', title: 'Ученики' },
        { id: 'finance', title: 'Финансы' }
      ];

      let touchStartX = 0;
      let touchStartY = 0;
      let ignoreGesture = false;

      container.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) {
          ignoreGesture = true;
          return;
        }
        if (document.querySelector('.modal-backdrop.open')) {
          ignoreGesture = true;
          return;
        }
        const target = e.target;
        if (target && target.closest && target.closest('input, textarea, select, .wheel-picker, .filter-chips, .subject-tabs-bar, .stat-bars.is-scrollable, .bottom-nav, .fin-tabs')) {
          ignoreGesture = true;
          return;
        }
        ignoreGesture = false;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        container._lastTouchTarget = target;
      }, { passive: true });

      container.addEventListener('touchend', (e) => {
        if (ignoreGesture || document.querySelector('.modal-backdrop.open') || !e.changedTouches || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;

        if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.45) return;

        const activeTabEl = document.querySelector('.tab-view.active');
        const activeTabId = activeTabEl ? activeTabEl.id.replace('tab-', '') : 'today';
        const swipeNext = dx < 0;

        if (activeTabId === 'today') {
          const startedInDateBar = container._lastTouchTarget?.closest?.('.date-bar');
          if (startedInDateBar) {
            const listEl = document.getElementById('today-list');
            selectedDate.setDate(selectedDate.getDate() + (swipeNext ? 7 : -7));
            triggerHaptic('light');
            renderToday().then(() => {
              if (listEl) {
                listEl.classList.remove('swipe-anim-next', 'swipe-anim-prev');
                void listEl.offsetWidth;
                listEl.classList.add(swipeNext ? 'swipe-anim-next' : 'swipe-anim-prev');
              }
            });
            return;
          }
        }

        if (activeTabId === 'finance') {
          const startedInPeriodZone = container._lastTouchTarget?.closest?.('#fin-month-nav, .fin-chart-swipe-zone');
          if (startedInPeriodZone && (financePeriod === 'weeks' || financePeriod === 'months')) {
            shiftFinancePeriod(swipeNext ? 1 : -1);
            triggerHaptic('light');
            const chartBox = document.getElementById('fin-charts-box');
            if (chartBox) {
              chartBox.classList.remove('swipe-anim-next', 'swipe-anim-prev');
              void chartBox.offsetWidth;
              chartBox.classList.add(swipeNext ? 'swipe-anim-next' : 'swipe-anim-prev');
            }
            return;
          }
          if (container._lastTouchTarget?.closest?.('#fin-charts-box')) {
            return;
          }
        }

        const curIdx = tabOrder.findIndex(t => t.id === activeTabId);
        if (curIdx === -1) return;
        const nextIdx = swipeNext ? curIdx + 1 : curIdx - 1;
        if (nextIdx < 0 || nextIdx >= tabOrder.length) return;

        const navBtns = document.querySelectorAll('#bottom-nav .nav-item');
        const targetMeta = tabOrder[nextIdx];
        const targetBtn = navBtns[nextIdx];
        if (targetMeta && targetBtn) {
          triggerHaptic('selection');
          switchTab(targetMeta.id, targetMeta.title, targetBtn);
        }
      }, { passive: true });
    }
    document.addEventListener('pointerdown', (e) => {
      const target = e.target?.closest?.('.btn, .nav-item, .filter-chip, .fin-tab-btn, .fin-tax-btn, .fin-month-arrow, .fin-month-trigger, .fin-bal-card.is-clickable, .lesson-format-btn, .trial-lesson-toggle, .scope-btn, .agenda-more-btn, .agenda-bal-topup-btn, .date-picker-trigger, .custom-select-trigger, .btn-pick-template, .btn-save-template, .subject-tab-btn, .header-settings-btn, .cal-day');
      if (target) {
        const isSelection = target.classList.contains('nav-item') || target.classList.contains('filter-chip') || target.classList.contains('fin-tab-btn') || target.classList.contains('fin-tax-btn') || target.classList.contains('scope-btn');
        triggerHaptic(isSelection ? 'selection' : 'light');
      }
    }, { passive: true });