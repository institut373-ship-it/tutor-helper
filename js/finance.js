    // --- ВКЛАДКА 4: ФИНАНСЫ И БЭКАП ---


    function resetFinanceToDefaultState() {
      const now = new Date();
      financePeriod = 'weeks';
      selectedFinanceMonthPref = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      selectedFinanceYear = now.getFullYear();
      selectedStatBarByPeriod = { weeks: null, months: null, all: null };
      selectedStatBarIdx = null;
      activeFinanceBalanceTab = null;
      localStorage.removeItem('tutor_fin_accordions');

      document.querySelectorAll('#fin-tabs-bar .fin-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.period === 'weeks');
      });
      const finNavEl = document.getElementById('fin-month-nav');
      if (finNavEl) finNavEl.style.display = 'flex';
      const firstFinBtn = document.querySelector('#fin-tabs-bar .fin-tab-btn[data-period="weeks"]');
      if (firstFinBtn) moveFinanceGlassPillToButton(firstFinBtn);
      dirtyTabsMap.finance = true;
    }
    
    function moveFinanceGlassPillToButton(btnEl) {
      const bar = document.getElementById('fin-tabs-bar');
      const pill = document.getElementById('fin-glass-pill');
      if (!bar || !pill || !btnEl) return;

      const items = Array.from(bar.querySelectorAll('.fin-tab-btn'));
      const idx = Math.max(0, items.indexOf(btnEl));
      const barRect = bar.getBoundingClientRect();
      const btnRect = btnEl.getBoundingClientRect();

      if (barRect.width > 0 && btnRect.width > 0) {
        const offsetX = btnRect.left - barRect.left - 3;
        pill.style.width = `${btnRect.width}px`;
        pill.style.transform = `translate3d(${offsetX}px, 0, 0) scale(1)`;
      } else {
        pill.style.transform = `translate3d(calc(${idx * 100}% + ${idx * 4}px), 0, 0) scale(1)`;
      }
    }

    function initInteractiveFinanceTabs() {
      const bar = document.getElementById('fin-tabs-bar');
      const pill = document.getElementById('fin-glass-pill');
      if (!bar || !pill || bar.dataset.scrubBound) return;
      bar.dataset.scrubBound = '1';

      const items = Array.from(bar.querySelectorAll('.fin-tab-btn'));
      const periods = ['weeks', 'months', 'all'];

      const getHoveredIdx = (clientX) => {
        const rect = bar.getBoundingClientRect();
        const innerLeft = rect.left + 3;
        const innerW = Math.max(1, rect.width - 6);
        const rel = Math.max(0, Math.min(0.9999, (clientX - innerLeft) / innerW));
        return Math.floor(rel * items.length);
      };

      bar.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const activeIdx = Math.max(0, items.findIndex(b => b.classList.contains('active')));
        finPillDragState = {
          pointerId: e.pointerId,
          startX: e.clientX,
          isDragging: false,
          lastIdx: activeIdx
        };
      });

      bar.addEventListener('pointermove', (e) => {
        if (!finPillDragState || e.pointerId !== finPillDragState.pointerId) return;
        if (!finPillDragState.isDragging && Math.abs(e.clientX - finPillDragState.startX) > 6) {
          finPillDragState.isDragging = true;
          pill.classList.add('is-dragging');
          try { bar.setPointerCapture(e.pointerId); } catch (err) {}
        }
        if (finPillDragState.isDragging) {
          const rect = bar.getBoundingClientRect();
          const btnW = items[0]?.getBoundingClientRect().width || (rect.width - 14) / 3;
          const maxX = Math.max(0, rect.width - 6 - btnW);
          const rawX = e.clientX - rect.left - 3 - btnW / 2;
          const clampedX = Math.max(0, Math.min(maxX, rawX));

          pill.style.width = `${btnW}px`;
          pill.style.transform = `translate3d(${clampedX}px, 0, 0) scale(1.04)`;

          const hoverIdx = getHoveredIdx(e.clientX);
          items.forEach((b, i) => b.classList.toggle('active', i === hoverIdx));
          if (finPillDragState.lastIdx !== hoverIdx) {
            finPillDragState.lastIdx = hoverIdx;
            triggerHaptic('selection');
          }
        }
      });

      bar.addEventListener('click', (e) => {
        if (bar.dataset.suppressClick === '1') {
          e.stopPropagation();
          e.preventDefault();
          delete bar.dataset.suppressClick;
        }
      }, true);

      const finishFinDrag = (e) => {
        if (!finPillDragState || e.pointerId !== finPillDragState.pointerId) return;
        const wasDragging = finPillDragState.isDragging;
        const targetIdx = finPillDragState.lastIdx;
        finPillDragState = null;

        if (wasDragging) {
          pill.classList.remove('is-dragging');
          try { bar.releasePointerCapture(e.pointerId); } catch (err) {}
          bar.dataset.suppressClick = '1';
          setTimeout(() => { delete bar.dataset.suppressClick; }, 100);
          const targetPeriod = periods[targetIdx] || 'weeks';
          setFinancePeriod(targetPeriod);
        }
      };

      bar.addEventListener('pointerup', finishFinDrag);
      bar.addEventListener('pointercancel', finishFinDrag);
      window.addEventListener('resize', () => {
        const curBtn = bar.querySelector('.fin-tab-btn.active');
        if (curBtn) moveFinanceGlassPillToButton(curBtn);
      });

      requestAnimationFrame(() => {
        const curBtn = bar.querySelector('.fin-tab-btn.active');
        if (curBtn) moveFinanceGlassPillToButton(curBtn);
      });
    }

    function setFinancePeriod(period) {
      if (period === 'months' && !isPro) {
        const prevBtn = document.querySelector(`#fin-tabs-bar .fin-tab-btn[data-period="${financePeriod}"]`);
        document.querySelectorAll('#fin-tabs-bar .fin-tab-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.period === financePeriod);
        });
        if (prevBtn) moveFinanceGlassPillToButton(prevBtn);
        openPaywall();
        return;
      }
      if (financePeriod !== period) {
        const now = new Date();
        selectedFinanceMonthPref = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        selectedFinanceYear = now.getFullYear();
        selectedStatBarByPeriod = { weeks: null, months: null, all: null };
      }
      financePeriod = period;
      selectedStatBarIdx = null;
      let targetBtn = null;
      document.querySelectorAll('#fin-tabs-bar .fin-tab-btn').forEach(btn => {
        const isAct = btn.dataset.period === period;
        btn.classList.toggle('active', isAct);
        if (isAct) targetBtn = btn;
      });
      if (targetBtn) moveFinanceGlassPillToButton(targetBtn);
      const navEl = document.getElementById('fin-month-nav');
      if (navEl) navEl.style.display = period === 'all' ? 'none' : 'flex';
      renderFinance();
    }

  

    function getFinanceAccordionState() {
      try {
        return JSON.parse(localStorage.getItem('tutor_fin_accordions') || '{}');
      } catch (e) {
        return {};
      }
    }

    function isFinanceAccordionOpen(key, defaultOpen = false) {
      const st = getFinanceAccordionState();
      return st[key] !== undefined ? Boolean(st[key]) : defaultOpen;
    }

    function toggleFinanceAccordion(key, defaultOpen = false) {
      const st = getFinanceAccordionState();
      const nextVal = !isFinanceAccordionOpen(key, defaultOpen);
      st[key] = nextVal;
      localStorage.setItem('tutor_fin_accordions', JSON.stringify(st));
      const cardEl = document.getElementById(`fin-acc-${key}`);
      if (cardEl) cardEl.classList.toggle('open', nextVal);
    }

    function setFinanceTaxRate(rate) {
      const numRate = Number(rate || 0);
      if (numRate > 0 && !isPro) {
        openPaywall();
        return;
      }
      financeTaxRate = numRate;
      localStorage.setItem('tutor_tax_rate', String(financeTaxRate));
      renderFinance();
    }

    function toggleForecastNote(event) {
      if (event) event.stopPropagation();
      const noteEl = document.getElementById('fin-forecast-note');
      if (noteEl) noteEl.classList.toggle('open');
    }

    function toggleFinanceMonthMenu(event) {
      event.stopPropagation();
      if (financePeriod !== 'weeks') return;
      const wrap = document.getElementById('fin-month-select-wrap');
      if (!wrap) return;
      const wasOpen = wrap.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open, .fin-month-select-wrap.open').forEach(el => el.classList.remove('open'));
      if (!wasOpen) wrap.classList.add('open');
    }

    function selectFinanceMonth(pref) {
      const now = new Date();
      const curPref = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (pref !== curPref && !isPro) {
        document.getElementById('fin-month-select-wrap')?.classList.remove('open');
        openPaywall();
        return;
      }
      selectedStatBarIdx = null;
      selectedStatBarByPeriod.weeks = null;
      selectedFinanceMonthPref = pref;
      document.getElementById('fin-month-select-wrap')?.classList.remove('open');
      renderFinance();
    }

    function shiftFinancePeriod(delta) {
      if (financePeriod === 'weeks') {
        if (!availableFinanceMonths.length) return;
        const curIdx = availableFinanceMonths.indexOf(selectedFinanceMonthPref);
        const nextIdx = curIdx + delta;
        if (nextIdx >= 0 && nextIdx < availableFinanceMonths.length) {
          selectFinanceMonth(availableFinanceMonths[nextIdx]);
        }
      } else if (financePeriod === 'months') {
        if (!isPro) {
          openPaywall();
          return;
        }
        const curIdx = availableFinanceYears.indexOf(selectedFinanceYear);
        const nextIdx = curIdx + delta;
        if (nextIdx >= 0 && nextIdx < availableFinanceYears.length) {
          selectedStatBarIdx = null;
          selectedStatBarByPeriod.months = null;
          selectedFinanceYear = availableFinanceYears[nextIdx];
          renderFinance();
        }
      }
    }

    function toggleFinanceBalanceTab(tabName) {
      activeFinanceBalanceTab = activeFinanceBalanceTab === tabName ? null : tabName;
      renderFinance();
    }

    async function exportFinanceCSV() {
      if (!isPro) {
        openPaywall();
        return;
      }
      const [students, lessons] = await Promise.all([dbGetAll('students'), dbGetAll('lessons')]);
      const studentMap = Object.fromEntries(students.map(s => [s.id, s]));

      const targetLessons = lessons
        .filter(l => {
          if (l.status !== 'completed' && l.status !== 'canceled') return false;
          if (financePeriod === 'weeks') return l.date.startsWith(selectedFinanceMonthPref);
          if (financePeriod === 'months') return l.date.startsWith(String(selectedFinanceYear));
          return true;
        })
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

      if (targetLessons.length === 0) {
        showToast('За выбранный период нет проведённых или отменённых уроков');
        return;
      }

      const statusNames = { completed: 'Проведен', canceled: 'Отменен' };
      const rows = [['Дата', 'Время', 'Ученик', 'Предмет', 'Статус', 'Стоимость (₽)']];

      targetLessons.forEach(l => {
        const isGuest = l.studentId === '__guest__';
        const st = isGuest ? null : studentMap[l.studentId];
        const subjInfo = st ? getStudentSubjectInfo(st, l.subjectId || '') : null;
        const name = isGuest
          ? (l.guestName || 'Разовый ученик')
          : (st ? st.name : (l.archivedStudentName || 'Бывший ученик'));
        const subj = isGuest
          ? 'Разовый урок'
          : ((subjInfo?.subject || '').trim() || l.archivedSubjectName || 'Основной предмет');
        const status = statusNames[l.status] || l.status;
        const price = l.status === 'completed' ? Number(l.price || 0) : 0;
        rows.push([l.date, l.time, name, subj, status, String(price)]);
      });

      const csvContent = '\uFEFF' + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(';')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const suffix = financePeriod === 'all'
        ? 'all_time'
        : (financePeriod === 'months' ? String(selectedFinanceYear) : selectedFinanceMonthPref);
      a.href = url;
      a.download = `tutor_finance_${suffix}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Отчёт CSV скачан');
    }

    async function renderFinance() {
      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      const studentMap = Object.fromEntries(students.map(s => [s.id, s]));

      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

      const monthSet = new Set([currentMonthPrefix]);
      const yearSet = new Set([year]);
      lessons.forEach(l => {
        if (l.date && l.date.length >= 7) {
          monthSet.add(l.date.slice(0, 7));
          yearSet.add(Number(l.date.slice(0, 4)));
        }
      });
      availableFinanceMonths = Array.from(monthSet).sort();
      availableFinanceYears = Array.from(yearSet).sort((a, b) => a - b);

      if (!selectedFinanceMonthPref) {
        selectedFinanceMonthPref = currentMonthPrefix;
      }
      if (!monthSet.has(selectedFinanceMonthPref)) {
        monthSet.add(selectedFinanceMonthPref);
        availableFinanceMonths = Array.from(monthSet).sort();
      }
      if (!selectedFinanceYear) {
        selectedFinanceYear = year;
      }
      if (!yearSet.has(selectedFinanceYear)) {
        yearSet.add(selectedFinanceYear);
        availableFinanceYears = Array.from(yearSet).sort((a, b) => a - b);
      }

      const prevBtn = document.getElementById('fin-prev-month-btn');
      const nextBtn = document.getElementById('fin-next-month-btn');
      const monthLabelEl = document.getElementById('fin-selected-month-label');
      const monthMenuEl = document.getElementById('fin-month-menu');
      const chevronEl = document.getElementById('fin-period-chevron');

      if (financePeriod === 'weeks') {
        const curMonthIdx = availableFinanceMonths.indexOf(selectedFinanceMonthPref);
        if (prevBtn) prevBtn.disabled = curMonthIdx <= 0;
        if (nextBtn) nextBtn.disabled = curMonthIdx >= availableFinanceMonths.length - 1;
        if (monthLabelEl) monthLabelEl.textContent = formatMonthPrefLabel(selectedFinanceMonthPref);
        if (chevronEl) chevronEl.style.display = 'inline';
        if (monthMenuEl) {
          monthMenuEl.innerHTML = [...availableFinanceMonths].reverse().map(pref => {
            const isSel = pref === selectedFinanceMonthPref;
            const lockTag = (!isPro && pref !== currentMonthPrefix) ? '<span class="pro-tag">PRO</span>' : '';
            return `
              <button type="button" class="custom-select-option ${isSel ? 'selected' : ''}" onclick="selectFinanceMonth('${pref}')">
                <span>${formatMonthPrefLabel(pref)}${pref === currentMonthPrefix ? ' (текущий)' : ''}${lockTag}</span>
                <span class="custom-select-check">${isSel ? '✓' : ''}</span>
              </button>
            `;
          }).join('');
        }
      } else if (financePeriod === 'months') {
        const curYearIdx = availableFinanceYears.indexOf(selectedFinanceYear);
        if (prevBtn) prevBtn.disabled = curYearIdx <= 0;
        if (nextBtn) nextBtn.disabled = curYearIdx >= availableFinanceYears.length - 1;
        if (monthLabelEl) monthLabelEl.textContent = `${selectedFinanceYear} год`;
        if (chevronEl) chevronEl.style.display = 'none';
      }

      const [selYear, selMonthNum] = selectedFinanceMonthPref.split('-').map(Number);
      const prevOfSelectedDate = new Date(selYear, selMonthNum - 2, 1);
      const prevOfSelectedPref = `${prevOfSelectedDate.getFullYear()}-${String(prevOfSelectedDate.getMonth() + 1).padStart(2, '0')}`;
      const isSelectedCurrentMonth = selectedFinanceMonthPref === currentMonthPrefix;

      const matchPeriod = (dateStr) => {
        if (financePeriod === 'weeks') return dateStr.startsWith(selectedFinanceMonthPref);
        if (financePeriod === 'months') return dateStr.startsWith(String(selectedFinanceYear));
        return true;
      };

      const completedInPeriod = lessons.filter(l => l.status === 'completed' && matchPeriod(l.date));
      const earned = completedInPeriod.reduce((sum, l) => sum + Number(l.price || 0), 0);

      function buildBreakdownStats(lessonsSubset) {
        const stStats = {};
        const sbStats = {};
        lessonsSubset.forEach(l => {
          const st = studentMap[l.studentId];
          const subjInfo = st ? getStudentSubjectInfo(st, l.subjectId || '') : null;
          const resolvedName = l.studentId === '__guest__'
            ? (l.guestName || 'Разовый ученик')
            : (st ? st.name : (l.archivedStudentName || 'Бывший ученик'));
          const key = l.studentId === '__guest__'
            ? `guest_${resolvedName}`
            : (st ? l.studentId : `archived_${resolvedName}`);
          if (!stStats[key]) stStats[key] = { name: resolvedName, count: 0, total: 0 };
          stStats[key].count += 1;
          stStats[key].total += Number(l.price || 0);

          const subjLabel = l.studentId === '__guest__'
            ? 'Разовые занятия'
            : ((subjInfo?.subject || '').trim() || l.archivedSubjectName || 'Основной предмет');
          if (!sbStats[subjLabel]) sbStats[subjLabel] = { name: subjLabel, count: 0, total: 0 };
          sbStats[subjLabel].count += 1;
          sbStats[subjLabel].total += Number(l.price || 0);
        });
        return { stStats, sbStats };
      }

      let totalMinutes = 0;
      completedInPeriod.forEach(l => {
        const st = studentMap[l.studentId];
        const subjInfo = st ? getStudentSubjectInfo(st, l.subjectId || '') : null;
        totalMinutes += Number(l.duration || subjInfo?.duration || 60);
      });
      const { stStats: studentStats, sbStats: subjectStats } = buildBreakdownStats(completedInPeriod);

      const canceledCount = lessons.filter(l => l.status === 'canceled' && matchPeriod(l.date)).length;
      const scheduledCount = lessons.filter(l => l.status === 'scheduled' && matchPeriod(l.date)).length;

      const deltaPill = document.getElementById('stat-delta-pill');
      const forecastWrap = document.getElementById('fin-forecast-wrap');
      const forecastFill = document.getElementById('stat-forecast-fill');
      const forecastNoteEl = document.getElementById('fin-forecast-note');

      if (financePeriod === 'weeks') {
        document.getElementById('stat-earned-label').textContent = isSelectedCurrentMonth
          ? 'Заработано за месяц'
          : `Заработано (${formatMonthPrefLabel(selectedFinanceMonthPref)})`;

        const prevEarned = lessons
          .filter(l => l.status === 'completed' && l.date.startsWith(prevOfSelectedPref))
          .reduce((sum, l) => sum + Number(l.price || 0), 0);

        if (deltaPill) {
          if (prevEarned > 0) {
            const rawDiffPct = ((earned - prevEarned) / prevEarned) * 100;
            const formattedPct = formatPercentHundredths(rawDiffPct);
            const numPct = Number(formattedPct);
            deltaPill.style.display = 'inline-block';
            deltaPill.className = `fin-delta-pill ${numPct > 0 ? 'fin-delta-up' : (numPct < 0 ? 'fin-delta-down' : 'fin-delta-flat')}`;
            deltaPill.textContent = `${numPct > 0 ? '+' : ''}${formattedPct}% к прошл. мес.`;
          } else {
            deltaPill.style.display = 'none';
          }
        }

        if (isSelectedCurrentMonth) {
          let forecastAdditional = 0;
          let plannedLessonsLeft = 0;
          const lastDay = new Date(year, month + 1, 0).getDate();
          for (let d = now.getDate(); d <= lastDay; d++) {
            const iterDate = new Date(year, month, d);
            const iso = formatDateISO(iterDate);
            const dayLessons = lessons.filter(l => l.date === iso);
            for (const l of dayLessons) {
              if (l.status === 'scheduled') {
                plannedLessonsLeft += 1;
                if (l.studentId === '__guest__') {
                  forecastAdditional += Number(l.guestPrice || l.price || 0);
                } else if (studentMap[l.studentId]) {
                  const subjInfo = getStudentSubjectInfo(studentMap[l.studentId], l.subjectId || '');
                  forecastAdditional += Number(subjInfo?.price || 0);
                }
              }
            }
            slots.filter(s => isSlotActiveOnDate(s, iterDate)).forEach(sl => {
              if (!dayLessons.some(l => l.slotId === sl.id) && studentMap[sl.studentId]) {
                plannedLessonsLeft += 1;
                const subjInfo = getStudentSubjectInfo(studentMap[sl.studentId], sl.subjectId || '');
                forecastAdditional += Number(subjInfo?.price || 0);
              }
            });
          }
          const totalForecast = earned + forecastAdditional;
          const progressPct = totalForecast > 0 ? Math.min(100, Math.round((earned / totalForecast) * 100)) : 0;
          if (forecastWrap) forecastWrap.style.display = 'block';
          document.getElementById('stat-forecast-label').textContent = `Прогноз на месяц (${progressPct}% выполнено)`;
          document.getElementById('stat-forecast').textContent = `${totalForecast.toLocaleString('ru-RU')} ₽`;
          if (forecastFill) forecastFill.style.width = `${progressPct}%`;
          if (forecastNoteEl) {
            forecastNoteEl.innerHTML = `Считается как уже проведённые уроки (<b>${earned.toLocaleString('ru-RU')} ₽</b>) + все занятия «В плане» до конца месяца (<b>${plannedLessonsLeft} ур. на ${forecastAdditional.toLocaleString('ru-RU')} ₽</b>), если не будет отмен и новых записей.`;
          }
        } else {
          if (forecastWrap) forecastWrap.style.display = 'none';
        }
      } else if (financePeriod === 'months') {
        document.getElementById('stat-earned-label').textContent = `Заработано за ${selectedFinanceYear} год`;
        if (deltaPill) deltaPill.style.display = 'none';
        if (forecastWrap) forecastWrap.style.display = 'none';
      } else {
        document.getElementById('stat-earned-label').textContent = 'Всего заработано';
        if (deltaPill) deltaPill.style.display = 'none';
        if (forecastWrap) forecastWrap.style.display = 'none';
      }

      const avgCheck = completedInPeriod.length > 0 ? Math.round(earned / completedInPeriod.length) : 0;
      const totalHours = totalMinutes / 60;
      const hoursStr = totalHours.toFixed(1).replace('.0', '');
      const hourlyRate = totalHours > 0 ? Math.round(earned / totalHours) : 0;
      const attendanceTotal = completedInPeriod.length + canceledCount;
      const attendancePct = attendanceTotal > 0 ? Math.round((completedInPeriod.length / attendanceTotal) * 100) : 100;

      const effectiveTaxRate = isPro ? financeTaxRate : 0;
      const taxAmount = Math.round(earned * (effectiveTaxRate / 100));
      const netIncome = Math.max(0, earned - taxAmount);

      document.getElementById('stat-earned').textContent = `${earned.toLocaleString('ru-RU')} ₽`;
      const netRowEl = document.getElementById('stat-net-income-row');
      const taxHelpNoteEl = document.getElementById('fin-tax-help-note');
      if (netRowEl) {
        if (effectiveTaxRate > 0) {
          netRowEl.classList.remove('is-off');
          netRowEl.onclick = null;
          netRowEl.style.display = 'flex';
          netRowEl.innerHTML = `
            <span style="display:inline-flex; align-items:center;">Чистыми после налога ${effectiveTaxRate}%:<button type="button" class="fin-help-btn" onclick="toggleTaxHelpNote(event)" title="Где изменить ставку налога?">?</button></span>
            <strong style="color:var(--green);">${netIncome.toLocaleString('ru-RU')} ₽ <span style="font-weight:500; color:var(--hint-color);">(−${taxAmount.toLocaleString('ru-RU')} ₽)</span></strong>
          `;
          if (taxHelpNoteEl) {
            taxHelpNoteEl.innerHTML = `Вычет налога (<b>${effectiveTaxRate}%</b>) можно изменить или отключить в <b>Настройках</b> (значок шестерёнки в правом верхнем углу). <span style="color:var(--button-color); font-weight:700; text-decoration:underline; cursor:pointer; margin-left:4px;" onclick="openSettingsModal()">Открыть Настройки</span>`;
          }
        } else {
          netRowEl.classList.add('is-off');
          netRowEl.onclick = (e) => toggleTaxHelpNote(e);
          netRowEl.style.display = 'flex';
          netRowEl.innerHTML = `
            <span style="display:inline-flex; align-items:center;">Учёт налога (НПД / ИП) не включён<button type="button" class="fin-help-btn" onclick="toggleTaxHelpNote(event)" title="Как включить учёт налога?">?</button></span>
          `;
          if (taxHelpNoteEl) {
            taxHelpNoteEl.innerHTML = `Вы можете включить автоматический расчёт налога (<b>4%</b> для самозанятых или <b>6%</b> для ИП) и суммы чистыми на руки в <b>Настройках</b>. <span style="color:var(--button-color); font-weight:700; text-decoration:underline; cursor:pointer; margin-left:4px;" onclick="openSettingsModal()">Открыть Настройки</span>`;
          }
        }
      }

      document.getElementById('stat-lessons-count').textContent = `${completedInPeriod.length} ур.`;
      document.getElementById('stat-hours-sub').textContent = `${hoursStr} ч практики`;
      document.getElementById('stat-avg').textContent = `${avgCheck.toLocaleString('ru-RU')} ₽`;
      document.getElementById('stat-hourly-sub').textContent = `${hourlyRate.toLocaleString('ru-RU')} ₽ / час`;
      document.getElementById('stat-attendance-pct').textContent = `${attendancePct}%`;
      document.getElementById('stat-cancel-sub').textContent = `Отмен: ${canceledCount}`;

      let totalDebtRub = 0;
      let totalDebtLessons = 0;
      let totalAdvanceRub = 0;
      let totalAdvanceLessons = 0;
      const strictDebtList = [];
      const advanceList = [];

      students.forEach(s => {
        const subjs = normalizeStudentSubjects(s);
        subjs.forEach((subjItem, idx) => {
          const bal = Number(subjItem.balance ?? 0);
          const price = Number(subjItem.price || 0);
          const subjTitle = (subjItem.subject || '').trim() || (subjs.length > 1 ? `Предмет ${idx + 1}` : '');
          if (bal < 0) {
            const sumRub = Math.abs(bal) * price;
            totalDebtLessons += Math.abs(bal);
            totalDebtRub += sumRub;
            strictDebtList.push({
              studentId: s.id,
              studentName: s.name,
              subjectId: subjItem.id,
              subjectName: subjTitle,
              lessons: Math.abs(bal),
              sumRub
            });
          } else if (bal > 0) {
            const sumRub = bal * price;
            totalAdvanceLessons += bal;
            totalAdvanceRub += sumRub;
            advanceList.push({ studentName: s.name, subjectName: subjTitle, lessons: bal, sumRub });
          }
        });
      });

      const balOverviewWrap = document.getElementById('fin-balance-overview-wrap');
      if (balOverviewWrap) {
        balOverviewWrap.innerHTML = `
          <div class="fin-balance-overview">
            <div class="fin-bal-card is-clickable ${activeFinanceBalanceTab === 'debt' ? 'active-debt' : ''}" onclick="toggleFinanceBalanceTab('debt')">
              <div class="fin-bal-label" style="display:flex; justify-content:space-between;"><span>Нам должны</span><span>▾</span></div>
              <div class="fin-bal-val" style="color:${totalDebtRub > 0 ? 'var(--red)' : 'var(--text-color)'};">${totalDebtRub.toLocaleString('ru-RU')} ₽</div>
              <div class="fin-bal-sub">${totalDebtLessons > 0 ? `${totalDebtLessons} неоплач. ур.` : 'Долгов нет'}</div>
            </div>
            <div class="fin-bal-card is-clickable ${activeFinanceBalanceTab === 'advance' ? 'active-advance' : ''}" onclick="toggleFinanceBalanceTab('advance')">
              <div class="fin-bal-label" style="display:flex; justify-content:space-between;"><span>Авансы на балансе</span><span>▾</span></div>
              <div class="fin-bal-val" style="color:${totalAdvanceRub > 0 ? 'var(--green)' : 'var(--text-color)'};">${totalAdvanceRub.toLocaleString('ru-RU')} ₽</div>
              <div class="fin-bal-sub">${totalAdvanceLessons > 0 ? `${totalAdvanceLessons} предоплач. ур.` : 'Нет предоплат'}</div>
            </div>
          </div>
        `;
      }

      const balDetailWrap = document.getElementById('fin-balance-detail-wrap');
      if (balDetailWrap) {
        if (activeFinanceBalanceTab === 'debt') {
          const itemsHtml = strictDebtList.length > 0
            ? strictDebtList.map(x => `
                <div class="debtor-row">
                  <div>
                    <div style="font-weight:600; font-size:14px;">${escapeHtml(x.studentName)}${x.subjectName ? ` <span style="color:var(--button-color); font-weight:500;">• ${escapeHtml(x.subjectName)}</span>` : ''}</div>
                    <div style="font-size:12px; color:var(--red);">Долг: ${x.lessons} ур. (${x.sumRub.toLocaleString('ru-RU')} ₽)</div>
                  </div>
                  <button class="btn btn-sm btn-outline" style="width:auto;" onclick="sendPaymentReminder('${x.studentId}', '${x.subjectId}')">${svgIcon('bell', 13)} Напомнить</button>
                </div>
              `).join('')
            : `<div style="font-size:13px; color:var(--hint-color);">Долгов нет — все занятия оплачены</div>`;
          balDetailWrap.innerHTML = `<div class="card"><div class="card-title" style="font-size:14px; margin-bottom:6px;">Должники (${strictDebtList.length})</div>${itemsHtml}</div>`;
        } else if (activeFinanceBalanceTab === 'advance') {
          const itemsHtml = advanceList.length > 0
            ? advanceList.map(x => `<div class="debtor-row"><span><b>${escapeHtml(x.studentName)}</b>${x.subjectName ? ` • ${escapeHtml(x.subjectName)}` : ''} (${x.lessons} ур.)</span><strong style="color:var(--green);">${x.sumRub.toLocaleString('ru-RU')} ₽</strong></div>`).join('')
            : `<div style="font-size:13px; color:var(--hint-color);">Предоплаченных уроков пока нет</div>`;
          balDetailWrap.innerHTML = `<div class="card"><div class="card-title" style="font-size:14px; margin-bottom:6px;">Предоплаченные занятия</div>${itemsHtml}</div>`;
        } else {
          balDetailWrap.innerHTML = '';
        }
      }

      syncSettingsTaxUI();

      const basePeriodTitle = financePeriod === 'weeks'
        ? formatMonthPrefLabel(selectedFinanceMonthPref)
        : (financePeriod === 'months' ? `${selectedFinanceYear} год` : 'Всё время');
      renderFinanceChartsAndTop(lessons, year, month, selectedFinanceMonthPref, selectedFinanceYear, isSelectedCurrentMonth, completedInPeriod.length, canceledCount, scheduledCount, studentStats, subjectStats, basePeriodTitle, buildBreakdownStats);
    }



    function toggleBreakdownHelpNote(event, noteId) {
      if (event) event.stopPropagation();
      const el = document.getElementById(noteId);
      if (el) el.classList.toggle('open');
    }

    function renderFinanceBreakdownCards(studentStats, subjectStats, periodSubtitle) {
      const tagHtml = periodSubtitle
        ? ` <span style="font-size:12px; font-weight:600; color:var(--button-color);">• ${escapeHtml(periodSubtitle)}</span>`
        : '';
      const periodHelpText = 'Чтобы посмотреть статистику за другой период, переключите месяц или год стрелками <b>‹ ›</b> наверху либо нажмите на нужный столбец графика (неделю или месяц).';

      const subjList = Object.values(subjectStats).sort((a, b) => b.total - a.total);
      const subjContainer = document.getElementById('fin-subjects-breakdown');
      if (subjContainer) {
        const totalSubjSum = subjList.reduce((s, x) => s + x.total, 0) || 1;
        const subjAccOpen = isFinanceAccordionOpen('subjects', false);
        const subjBodyHtml = subjList.length > 0
          ? subjList.map(item => {
              const sharePct = Math.round((item.total / totalSubjSum) * 100);
              return `
                <div class="top-student-row">
                  <div class="top-student-head">
                    <span><b>${escapeHtml(item.name)}</b> <span style="color:var(--hint-color);">(${item.count} ур. • ${sharePct}%)</span></span>
                    <span style="font-weight:700; font-variant-numeric:tabular-nums;">${item.total.toLocaleString('ru-RU')} ₽</span>
                  </div>
                  <div class="top-student-track"><div class="top-student-fill" style="width:${sharePct}%;"></div></div>
                </div>
              `;
            }).join('')
          : `<div style="font-size:13px; color:var(--hint-color);">За выбранный период проведённых уроков пока нет</div>`;

        subjContainer.innerHTML = `
          <div class="card fin-acc-card ${subjAccOpen ? 'open' : ''}" id="fin-acc-subjects">
            <div class="fin-acc-header" onclick="toggleFinanceAccordion('subjects', false)">
              <span class="card-title">Структура дохода по предметам${tagHtml}<button type="button" class="fin-help-btn" onclick="toggleBreakdownHelpNote(event, 'fin-subjects-help-note')" title="Как выбрать другой период?">?</button></span>
              <span class="fin-acc-chevron">▾</span>
            </div>
            <div class="fin-forecast-note" id="fin-subjects-help-note">${periodHelpText}</div>
            <div class="fin-acc-body">
              ${subjBodyHtml}
            </div>
          </div>
        `;
      }

      const topList = Object.values(studentStats).sort((a, b) => b.total - a.total).slice(0, 5);
      const topContainer = document.getElementById('fin-top-students');
      if (topContainer) {
        const maxSt = Math.max(...topList.map(x => x.total), 1);
        const topAccOpen = isFinanceAccordionOpen('top', false);
        const topBodyHtml = topList.length > 0
          ? topList.map(item => `
              <div class="top-student-row">
                <div class="top-student-head">
                  <span><b>${escapeHtml(item.name)}</b> <span style="color:var(--hint-color);">(${item.count} ур.)</span></span>
                  <span style="font-weight:700;">${item.total.toLocaleString('ru-RU')} ₽</span>
                </div>
                <div class="top-student-track"><div class="top-student-fill" style="width:${Math.round((item.total / maxSt) * 100)}%;"></div></div>
              </div>
            `).join('')
          : `<div style="font-size:13px; color:var(--hint-color);">За выбранный период проведённых уроков пока нет</div>`;

        topContainer.innerHTML = `
          <div class="card fin-acc-card ${topAccOpen ? 'open' : ''}" id="fin-acc-top">
            <div class="fin-acc-header" onclick="toggleFinanceAccordion('top', false)">
              <span class="card-title">Топ учеников${tagHtml}<button type="button" class="fin-help-btn" onclick="toggleBreakdownHelpNote(event, 'fin-top-help-note')" title="Как выбрать другой период?">?</button></span>
              <span class="fin-acc-chevron">▾</span>
            </div>
            <div class="fin-forecast-note" id="fin-top-help-note">${periodHelpText}</div>
            <div class="fin-acc-body">
              ${topBodyHtml}
            </div>
          </div>
        `;
      }
    }

    function selectStatBar(idx) {
      const detailEl = document.getElementById('stat-bar-detail');
      if (!detailEl || !cachedChartBars[idx]) return;

      if (selectedStatBarIdx === idx) {
        selectedStatBarIdx = null;
        selectedStatBarByPeriod[financePeriod] = null;
        detailEl.classList.remove('open');
        document.querySelectorAll('.stat-bar-col').forEach(el => el.classList.remove('active'));
        if (cachedBaseBreakdown) {
          renderFinanceBreakdownCards(cachedBaseBreakdown.studentStats, cachedBaseBreakdown.subjectStats, cachedBaseBreakdown.basePeriodTitle);
        }
        return;
      }

      selectedStatBarIdx = idx;
      selectedStatBarByPeriod[financePeriod] = idx;
      document.querySelectorAll('.stat-bar-col').forEach((el, i) => {
        el.classList.toggle('active', i === idx);
      });

      const item = cachedChartBars[idx];
      const avg = item.count > 0 ? Math.round(item.sum / item.count) : 0;
      detailEl.innerHTML = `
        <div>
          <div style="font-weight:700; color:var(--text-color);">${item.fullTitle}</div>
          <div style="font-size:12px; color:var(--hint-color); margin-top:2px;">Проведено: ${item.count} ур. • Средний чек: ${avg.toLocaleString('ru-RU')} ₽</div>
        </div>
        <div style="font-weight:800; font-size:15px; color:var(--button-color); white-space:nowrap;">${item.sum.toLocaleString('ru-RU')} ₽</div>
      `;
      detailEl.classList.add('open');

      if (item.studentStats && item.subjectStats) {
        renderFinanceBreakdownCards(item.studentStats, item.subjectStats, item.fullTitle);
      }
    }

    function renderFinanceChartsAndTop(lessons, year, month, targetMonthPref, targetYear, isCurrentMonth, compCount, cancCount, schedCount, studentStats, subjectStats = {}, basePeriodTitle = '', buildBreakdownFn = null) {
      const prevSelectedBarIdx = selectedStatBarByPeriod[financePeriod] ?? null;
      cachedBaseBreakdown = { studentStats, subjectStats, basePeriodTitle };
      let bars = [];
      let chartTitle = 'Разбивка по неделям';
      const mShort = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
      const mFull = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

      if (financePeriod === 'weeks') {
        bars = [
          { label: '1–7', fullTitle: '1–7 числа месяца', sum: 0, count: 0, matchedLessons: [] },
          { label: '8–14', fullTitle: '8–14 числа месяца', sum: 0, count: 0, matchedLessons: [] },
          { label: '15–21', fullTitle: '15–21 числа месяца', sum: 0, count: 0, matchedLessons: [] },
          { label: '22–28', fullTitle: '22–28 числа месяца', sum: 0, count: 0, matchedLessons: [] },
          { label: '29+', fullTitle: '29–31 числа месяца', sum: 0, count: 0, matchedLessons: [] }
        ];
        lessons.forEach(l => {
          if (l.status === 'completed' && l.date.startsWith(targetMonthPref)) {
            const idx = Math.min(4, Math.floor((Number(l.date.split('-')[2]) - 1) / 7));
            bars[idx].sum += Number(l.price || 0);
            bars[idx].count += 1;
            bars[idx].matchedLessons.push(l);
          }
        });
        bars.forEach(b => {
          if (buildBreakdownFn) {
            const res = buildBreakdownFn(b.matchedLessons);
            b.studentStats = res.stStats;
            b.subjectStats = res.sbStats;
          }
        });
      } else if (financePeriod === 'months') {
        chartTitle = `Месяцы ${targetYear} года`;
        for (let m = 0; m < 12; m++) {
          const pref = `${targetYear}-${String(m + 1).padStart(2, '0')}`;
          const matched = lessons.filter(l => l.status === 'completed' && l.date.startsWith(pref));
          const sum = matched.reduce((a, l) => a + Number(l.price || 0), 0);
          const breakdown = buildBreakdownFn ? buildBreakdownFn(matched) : { stStats: {}, sbStats: {} };
          bars.push({
            label: mShort[m].slice(0, 1),
            fullTitle: `${mFull[m]} ${targetYear}`,
            sum,
            count: matched.length,
            compact: true,
            studentStats: breakdown.stStats,
            subjectStats: breakdown.sbStats
          });
        }
      } else {
        chartTitle = 'Динамика по месяцам';
        const curMonthPref = `${year}-${String(month + 1).padStart(2, '0')}`;
        const allPrefs = lessons
          .filter(l => l.date && l.date.length >= 7 && l.date.slice(0, 7) <= curMonthPref)
          .map(l => l.date.slice(0, 7))
          .sort();

        const startPref = allPrefs.length > 0 ? allPrefs[0] : curMonthPref;
        const [startY, startM] = startPref.split('-').map(Number);
        const startDateObj = new Date(startY, startM - 1, 1);
        const endDateObj = new Date(year, month, 1);
        const spansMultipleYears = startDateObj.getFullYear() !== endDateObj.getFullYear();

        const cursor = new Date(startDateObj);
        while (cursor <= endDateObj) {
          const cYear = cursor.getFullYear();
          const cMonth = cursor.getMonth();
          const pref = `${cYear}-${String(cMonth + 1).padStart(2, '0')}`;
          const matched = lessons.filter(l => l.status === 'completed' && l.date.startsWith(pref));
          const sum = matched.reduce((a, l) => a + Number(l.price || 0), 0);
          const shortLbl = spansMultipleYears
            ? `${mShort[cMonth]} '${String(cYear).slice(-2)}`
            : mShort[cMonth];
          const breakdown = buildBreakdownFn ? buildBreakdownFn(matched) : { stStats: {}, sbStats: {} };
          bars.push({
            label: shortLbl,
            fullTitle: `${mFull[cMonth]} ${cYear}`,
            sum,
            count: matched.length,
            studentStats: breakdown.stStats,
            subjectStats: breakdown.sbStats
          });
          cursor.setMonth(cursor.getMonth() + 1);
        }
      }

      cachedChartBars = bars;
      const maxBar = Math.max(...bars.map(b => b.sum), 1);
      const showPlannedBar = financePeriod === 'weeks' && isCurrentMonth;
      const totalTracked = compCount + cancCount + (showPlannedBar ? schedCount : 0);
      const compPct = totalTracked > 0 ? Math.round((compCount / totalTracked) * 100) : 0;
      const cancPct = totalTracked > 0 ? Math.round((cancCount / totalTracked) * 100) : 0;
      const schedPct = Math.max(0, 100 - compPct - cancPct);
      const isCompactBars = financePeriod === 'months' && bars.length > 6;
      const isScrollableBars = financePeriod === 'all' && bars.length > 6;
      const hintText = isScrollableBars ? 'листайте и нажимайте' : 'нажмите на столбец';

      document.getElementById('fin-charts-box').innerHTML = `
        <div class="fin-chart-swipe-zone">
          <div class="fin-chart-subhead">
            <span style="font-weight:700; color:var(--text-color);">${chartTitle}</span>
            <span style="font-size:11px; color:var(--hint-color);">${hintText}</span>
          </div>
          <div id="fin-stat-bars-row" class="stat-bars${isScrollableBars ? ' is-scrollable' : ''}" style="${isCompactBars ? 'gap:3px;' : ''}">
            ${bars.map((b, idx) => {
              const hPct = Math.round((b.sum / maxBar) * 100);
              const shortVal = isCompactBars
                ? (b.sum >= 1000 ? `${Math.round(b.sum / 1000)}к` : (b.sum > 0 ? '•' : ''))
                : (b.sum >= 1000 ? `${(b.sum / 1000).toFixed(1).replace('.0', '')}к` : (b.sum > 0 ? b.sum : '0'));
              return `<div class="stat-bar-col" style="${isCompactBars ? 'padding:3px 0;' : ''}" onclick="selectStatBar(${idx})"><div class="stat-bar-val" style="${isCompactBars ? 'font-size:9px;' : ''}">${shortVal}</div><div class="stat-bar-track"><div class="stat-bar-fill" style="height:${b.sum > 0 ? Math.max(6, hPct) : 4}%; opacity:${b.sum > 0 ? 1 : 0.2};"></div></div><div class="stat-bar-lbl">${b.label}</div></div>`;
            }).join('')}
          </div>
          <div id="stat-bar-detail" class="stat-detail-box"></div>
        </div>
        ${totalTracked > 0 ? `
          <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border-color);">
            <div class="status-track">
              <div style="width:${compPct}%; background:var(--green);"></div>
              ${showPlannedBar ? `<div style="width:${schedPct}%; background:var(--button-color);"></div>` : ''}
              <div style="width:${cancPct}%; background:var(--red);"></div>
            </div>
            <div class="status-legend">
              <span><i class="status-dot" style="background:var(--green);"></i>Проведено: ${compCount}</span>
              ${showPlannedBar ? `<span><i class="status-dot" style="background:var(--button-color);"></i>В плане: ${schedCount}</span>` : ''}
              <span><i class="status-dot" style="background:var(--red);"></i>Отмена/перенос: ${cancCount}</span>
            </div>
          </div>
        ` : ''}
      `;

      if (isScrollableBars) {
        const scrollRow = document.getElementById('fin-stat-bars-row');
        if (scrollRow) {
          requestAnimationFrame(() => {
            scrollRow.scrollLeft = scrollRow.scrollWidth;
          });
        }
      }

      if (prevSelectedBarIdx !== null && bars[prevSelectedBarIdx]) {
        selectedStatBarIdx = null;
        selectStatBar(prevSelectedBarIdx);
      } else {
        selectedStatBarIdx = null;
        renderFinanceBreakdownCards(studentStats, subjectStats, basePeriodTitle);
      }
    }
        function toggleTaxHelpNote(event) {
      if (event) event.stopPropagation();
      const noteEl = document.getElementById('fin-tax-help-note');
      if (noteEl) noteEl.classList.toggle('open');
    }
        function initFinanceUI() {
      initInteractiveFinanceTabs();
      document.querySelectorAll('#fin-tabs-bar .fin-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.period === financePeriod);
      });
      const finNavEl = document.getElementById('fin-month-nav');
      if (finNavEl) finNavEl.style.display = financePeriod === 'all' ? 'none' : 'flex';
      requestAnimationFrame(() => {
        const activeFinBtn = document.querySelector('#fin-tabs-bar .fin-tab-btn.active');
        if (activeFinBtn) moveFinanceGlassPillToButton(activeFinBtn);
      });
    }
