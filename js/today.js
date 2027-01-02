
    // --- ВКЛАДКА 1: СЕГОДНЯ ---
    function changeDate(delta) {
      selectedDate.setDate(selectedDate.getDate() + delta);
      renderToday();
    }

    function goToday() {
      selectedDate = new Date();
      renderToday();
    }



    async function openCustomCalendar() {
      calendarPickerTarget = 'today';
      calViewYear = selectedDate.getFullYear();
      calViewMonth = selectedDate.getMonth();
      await renderCalendarGrid();
      openModal('modal-calendar');
    }

    async function openExtraDateCalendar() {
      calendarPickerTarget = 'extra';
      const curISO = document.getElementById('extra-date').value || formatDateISO(selectedDate);
      const [y, m] = curISO.split('-').map(Number);
      calViewYear = y;
      calViewMonth = m - 1;
      await renderCalendarGrid();
      openModal('modal-calendar');
    }

    async function openSlotStartDateCalendar(uid) {
      calendarPickerTarget = 'slot_start';
      activeSlotStartDateUid = uid;
      const curISO = document.getElementById(`val-start-${uid}`)?.value || formatDateISO(new Date());
      const [y, m] = curISO.split('-').map(Number);
      calViewYear = y;
      calViewMonth = m - 1;
      await renderCalendarGrid();
      openModal('modal-calendar');
    }

    function updateSlotEntryStartDateDisplay(uid, iso) {
      const hiddenEl = document.getElementById(`val-start-${uid}`);
      const dispEl = document.getElementById(`disp-start-${uid}`);
      if (hiddenEl) hiddenEl.value = iso;
      if (dispEl) {
        const [y, m, d] = iso.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const dStr = dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '');
        dispEl.textContent = dStr;
      }
    }

    function getNextDateForDow(targetDow) {
      const base = new Date();
      base.setHours(0, 0, 0, 0);
      const diff = (Number(targetDow) - base.getDay() + 7) % 7;
      base.setDate(base.getDate() + diff);
      return formatDateISO(base);
    }

    function updateExtraDateDisplay(iso) {
      document.getElementById('extra-date').value = iso;
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const dayName = DAYS_FULL[dt.getDay()];
      const dStr = dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '');
      document.getElementById('extra-date-display').textContent = `${dStr} (${dayName})`;
    }

    async function shiftCalendarMonth(delta) {
      calViewMonth += delta;
      if (calViewMonth < 0) {
        calViewMonth = 11;
        calViewYear -= 1;
      } else if (calViewMonth > 11) {
        calViewMonth = 0;
        calViewYear += 1;
      }
      await renderCalendarGrid();
    }

    function selectCalendarDate(iso) {
      if (calendarPickerTarget === 'extra') {
        updateExtraDateDisplay(iso);
        closeModal('modal-calendar');
        return;
      }
      if (calendarPickerTarget === 'slot_start' && activeSlotStartDateUid) {
        updateSlotEntryStartDateDisplay(activeSlotStartDateUid, iso);
        closeModal('modal-calendar');
        return;
      }
      const [y, m, d] = iso.split('-').map(Number);
      selectedDate = new Date(y, m - 1, d);
      closeModal('modal-calendar');
      renderToday();
    }

    function selectCalendarToday() {
      const todayISO = formatDateISO(new Date());
      if (calendarPickerTarget === 'extra') {
        updateExtraDateDisplay(todayISO);
        closeModal('modal-calendar');
        return;
      }
      if (calendarPickerTarget === 'slot_start' && activeSlotStartDateUid) {
        updateSlotEntryStartDateDisplay(activeSlotStartDateUid, todayISO);
        closeModal('modal-calendar');
        return;
      }
      selectedDate = new Date();
      closeModal('modal-calendar');
      renderToday();
    }

    async function renderCalendarGrid() {
      const monthName = new Date(calViewYear, calViewMonth, 1)
        .toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
        .replace(' г.', '');
      document.getElementById('cal-month-label').textContent = monthName;

      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      const studentIds = new Set(students.map(s => s.id));
      const validSlots = slots.filter(s => studentIds.has(s.studentId));

      const firstDay = new Date(calViewYear, calViewMonth, 1);
      const startOffset = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
      const prevMonthDays = new Date(calViewYear, calViewMonth, 0).getDate();

      const todayISO = formatDateISO(new Date());
      const selectedISO = formatDateISO(selectedDate);

      const getDayLessonCount = (dateObj, iso) => {
        const dow = dateObj.getDay();
        const dayLessons = lessons.filter(l => l.date === iso);
        const activeExtraOrSaved = dayLessons.filter(
          l => l.status !== 'canceled' && l.status !== 'rescheduled'
        );
        const handledSlotIds = new Set(dayLessons.map(l => l.slotId).filter(Boolean));
        const activeRegularCount = validSlots.filter(
          s => isSlotActiveOnDate(s, dateObj) && !handledSlotIds.has(s.id)
        ).length;
        return activeExtraOrSaved.length + activeRegularCount;
      };

      const renderCalButton = (dateObj, dayNum, isOtherMonth) => {
        const iso = formatDateISO(dateObj);
        const lessonCount = getDayLessonCount(dateObj, iso);
        const classes = ['cal-day'];
        if (isOtherMonth) classes.push('other-month');
        if (iso === todayISO) classes.push('is-today');
        if (iso === selectedISO) classes.push('is-selected');

        let dotClass = 'cal-dot';
        if (lessonCount >= 5) {
          dotClass += ' load-high';
        } else if (lessonCount >= 3) {
          dotClass += ' load-mid';
        } else if (lessonCount >= 1) {
          dotClass += ' load-low';
        }

        return `
          <button type="button" class="${classes.join(' ')}" onclick="selectCalendarDate('${iso}')">
            <span>${dayNum}</span>
            ${lessonCount > 0 ? `<span class="${dotClass}"></span>` : ''}
          </button>
        `;
      };

      let html = '';
      for (let i = startOffset - 1; i >= 0; i--) {
        const dayNum = prevMonthDays - i;
        const dateObj = new Date(calViewYear, calViewMonth - 1, dayNum);
        html += renderCalButton(dateObj, dayNum, true);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(calViewYear, calViewMonth, d);
        html += renderCalButton(dateObj, d, false);
      }

      const totalCells = startOffset + daysInMonth;
      const nextDays = (7 - (totalCells % 7)) % 7;
      for (let i = 1; i <= nextDays; i++) {
        const dateObj = new Date(calViewYear, calViewMonth + 1, i);
        html += renderCalButton(dateObj, i, true);
      }

      document.getElementById('cal-grid').innerHTML = html;
    }







    async function renderToday() {
      const endRangeDate = new Date(selectedDate);
      endRangeDate.setDate(selectedDate.getDate() + 6);
      const startShort = selectedDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
      const endShort = endRangeDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
      document.getElementById('current-date-label').textContent = `${startShort} — ${endShort}`;

      const todayISO = formatDateISO(new Date());
      const currentISO = formatDateISO(selectedDate);
      document.getElementById('btn-go-today').style.display = todayISO === currentISO ? 'none' : 'inline-flex';

      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);

      const studentMap = Object.fromEntries(students.map(s => [s.id, s]));
      const slotMap = Object.fromEntries(slots.map(s => [s.id, s]));
      const listEl = document.getElementById('today-list');
      let html = '';

      for (let offset = 0; offset < 7; offset++) {
        const iterDate = new Date(selectedDate);
        iterDate.setDate(selectedDate.getDate() + offset);
        const iterISO = formatDateISO(iterDate);
        const dow = iterDate.getDay();

        const dayLessons = lessons.filter(l => l.date === iterISO);
        const daySlots = slots.filter(s => isSlotActiveOnDate(s, iterDate));

        const combined = dayLessons.filter(l => l.status !== 'rescheduled');
        for (const slot of daySlots) {
          const exists = dayLessons.some(l => l.slotId === slot.id);
          if (!exists && studentMap[slot.studentId]) {
            combined.push({
              id: `virtual_${slot.id}_${iterISO}`,
              slotId: slot.id,
              studentId: slot.studentId,
              subjectId: slot.subjectId || '',
              date: iterISO,
              time: slot.time,
              status: 'scheduled',
              isVirtual: true
            });
          }
        }

        combined.sort((a, b) => a.time.localeCompare(b.time));

        const validItems = combined
          .map(item => {
            const isGuest = item.studentId === '__guest__';
            if (isGuest) {
              const guestSubj = {
                id: '',
                subject: 'Разовый',
                format: 'individual',
                price: Number(item.guestPrice || item.price || 0),
                duration: Number(item.duration || 60),
                balance: null
              };
              const st = { id: '__guest__', name: item.guestName || 'Разовый ученик' };
              return { item, st, subjInfo: guestSubj, isGuest: true };
            }
            const st = studentMap[item.studentId];
            if (!st) return null;
            const resolvedSubjectId = item.subjectId || (item.slotId && slotMap[item.slotId] ? slotMap[item.slotId].subjectId : '') || '';
            const subjInfo = getStudentSubjectInfo(st, resolvedSubjectId);
            return { item: { ...item, subjectId: subjInfo.id }, st, subjInfo, isGuest: false };
          })
          .filter(Boolean);

        const displayUnits = [];
        const groupBuckets = {};

        validItems.forEach(entry => {
          const { item, subjInfo, isGuest } = entry;
          if (!isGuest && subjInfo.format === 'group') {
            const groupBucketStatus = (item.status === 'canceled' || item.status === 'rescheduled') ? 'scheduled' : item.status;
            const gKey = `${item.time}__${(subjInfo.subject || '').trim().toLowerCase()}__${groupBucketStatus}`;
            if (!groupBuckets[gKey]) {
              groupBuckets[gKey] = { isGroupUnit: true, entries: [] };
              displayUnits.push(groupBuckets[gKey]);
            }
            groupBuckets[gKey].entries.push(entry);
          } else {
            displayUnits.push({ isGroupUnit: false, entries: [entry] });
          }
        });

        const cardsHtml = displayUnits.length === 0
          ? `<div class="agenda-empty">Занятий нет</div>`
          : displayUnits.map((unit, idx) => {
              const isGroupUnit = unit.isGroupUnit;
              const activeEntries = isGroupUnit
                ? unit.entries.filter(e => e.item.status !== 'canceled' && e.item.status !== 'rescheduled')
                : unit.entries;
              const effectiveEntries = activeEntries.length > 0 ? activeEntries : unit.entries;
              const primary = effectiveEntries[0];
              const { item, st, subjInfo, isGuest } = primary;
              const duration = Number(subjInfo.duration || 60);
              const endTimeStr = getEndTime(item.time, duration);
              const timeRange = `${item.time}–${endTimeStr}`;

              const groupModalKey = isGroupUnit ? registerGroupModalPayload({
                title: `${subjInfo.subject || 'Групповой урок'} • ${timeRange}`,
                subtitle: `${formatAgendaDayHeader(iterDate, todayISO).replace(/<[^>]+>/g, '')}`,
                dateISO: iterISO,
                time: item.time,
                canToggleAbsence: item.status === 'scheduled',
                members: unit.entries.map(e => ({
                  lessonId: e.item.id,
                  slotId: e.item.slotId || '',
                  studentId: e.st.id,
                  name: e.st.name,
                  subjectId: e.subjInfo.id,
                  subjectName: e.subjInfo.subject || '',
                  balance: Number(e.subjInfo.balance ?? 0),
                  price: Number(e.subjInfo.price || 0),
                  isAbsent: e.item.status === 'canceled'
                }))
              }) : '';

              const isTrialLesson = Boolean(item.isTrial) || (isGroupUnit && effectiveEntries.some(e => Boolean(e.item.isTrial)));
              const isOneTimeReschedule = Boolean(item.isOneTimeReschedule);
              const isSingleExtra = !item.slotId && !item.isVirtual && !isOneTimeReschedule && !isTrialLesson;
              const extraTypePillHtml = isTrialLesson
                ? `<span class="status-pill status-neutral" style="font-size:11px; padding:2px 7px;">Пробный</span>`
                : (isOneTimeReschedule
                  ? `<span class="status-pill status-yellow" style="font-size:11px; padding:2px 7px;">Разовый перенос</span>`
                  : (isSingleExtra
                    ? `<span class="status-pill status-neutral" style="font-size:11px; padding:2px 7px;">Разовый урок</span>`
                    : ''));

              const badgeHtml = isGroupUnit
                ? `<div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;"><span class="status-pill" style="background:var(--button-soft); color:var(--button-color);">${svgIcon('users', 13)} ${activeEntries.length} уч.</span>${extraTypePillHtml}</div>`
                : `<div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;">${isTrialLesson ? '<span class="status-pill status-green" style="padding:6px 11px; border-radius:10px; font-size:12.5px;">Бесплатно</span>' : (isGuest ? getBalanceBadge(0) : renderAgendaBalanceTopUpControl(st.id, subjInfo.id, Number(subjInfo.balance ?? 0), Number(subjInfo.price || 0)))}${extraTypePillHtml}</div>`;

              const hwText = effectiveEntries.find(e => (e.item.homework || '').trim())?.item.homework || '';
              const hwHtml = hwText
                ? `<div style="margin-top:8px; font-size:12px; background:var(--bg-color); padding:6px 9px; border-radius:8px;">${svgIcon('book', 13)} <b>ДЗ:</b> ${hwText}</div>`
                : '';

              const groupItemsJson = isGroupUnit
                ? escapeHtml(JSON.stringify(effectiveEntries.map(e => ({
                    lessonId: e.item.id,
                    slotId: e.item.slotId || '',
                    studentId: e.st.id,
                    subjectId: e.subjInfo.id,
                    time: e.item.time
                  }))))
                : '';

              let statusFooter = '';
              if (item.status === 'completed') {
                const totalCompletedPrice = unit.entries.reduce((s, e) => s + Number(e.item.price || e.subjInfo.price || 0), 0);
                const editHwAction = isGroupUnit
                  ? `openEditGroupHomeworkModal('${groupItemsJson}')`
                  : `openEditLessonHomeworkModal('${item.id}')`;
                const revertAction = isGroupUnit
                  ? `revertGroupLessons('${groupItemsJson}')`
                  : `revertLesson('${item.id}')`;
                statusFooter = `
                  ${hwHtml}
                  <div style="margin-top:8px; display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                    <span style="font-size:12px; color:var(--green); font-weight:600; display:inline-flex; align-items:center; gap:4px;">${svgIcon('check', 14)} Проведен (+${totalCompletedPrice.toLocaleString('ru-RU')} ₽)</span>
                    <div style="display:inline-flex; align-items:center; gap:6px; margin-left:auto;">
                      <button class="btn btn-sm btn-outline" style="width:auto; padding:4px 8px; font-size:11px; display:inline-flex; align-items:center; gap:4px;" onclick="${editHwAction}">${svgIcon('edit', 12)} Поменять Д/З</button>
                      <button class="btn btn-sm btn-outline" style="width:auto; padding:4px 8px; font-size:11px; display:inline-flex; align-items:center; gap:4px;" onclick="${revertAction}">${svgIcon('undo', 12)} Вернуть</button>
                    </div>
                  </div>
                `;
              } else if (item.status === 'canceled') {
                const revertAction = isGroupUnit
                  ? `revertGroupLessons('${groupItemsJson}')`
                  : `revertLesson('${item.id}')`;
                statusFooter = `
                  <div style="margin-top:8px; display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:12px; color:var(--red); font-weight:600; display:inline-flex; align-items:center; gap:4px;">${svgIcon('x', 14)} Отменен</span>
                    <button class="btn btn-sm btn-outline" style="width:auto; padding:4px 8px; font-size:11px; display:inline-flex; align-items:center; gap:4px;" onclick="${revertAction}">${svgIcon('undo', 12)} Вернуть</button>
                  </div>
                `;
              } else if (item.status === 'rescheduled') {
                const revertAction = isGroupUnit
                  ? `revertGroupLessons('${groupItemsJson}')`
                  : `revertLesson('${item.id}')`;
                statusFooter = `
                  <div style="margin-top:8px; display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:12px; color:var(--yellow); font-weight:600; display:inline-flex; align-items:center; gap:4px;">${svgIcon('refresh', 14)} Перенесен</span>
                    <button class="btn btn-sm btn-outline" style="width:auto; padding:4px 8px; font-size:11px; display:inline-flex; align-items:center; gap:4px;" onclick="${revertAction}">${svgIcon('undo', 12)} Вернуть</button>
                  </div>
                `;
              } else {
                const currentBal = Number(subjInfo.balance ?? 0);
                const completeAction = isGroupUnit
                  ? `openGroupCompleteModal('${groupItemsJson}', '${iterISO}')`
                  : `openCompleteModal('${item.id}', '${item.slotId || ''}', '${st.id}', '${item.time}', '${iterISO}', '${subjInfo.id}')`;
                const hwViewAction = isGroupUnit
                  ? `openGroupHomeworkViewModal('${groupItemsJson}', '${iterISO}')`
                  : `openHomeworkViewModal('${item.id}', '${item.slotId || ''}', '${st.id}', '${item.time}', '${iterISO}', '${subjInfo.id}')`;
                const rescheduleAction = isGroupUnit
                  ? `openGroupReschedule('${groupItemsJson}', '${iterISO}')`
                  : `openReschedule('${item.id}', '${item.slotId || ''}', '${st.id}', '${item.time}', '${iterISO}', '${subjInfo.id}')`;
                const cancelAction = isGroupUnit
                  ? `cancelGroupLessons('${groupItemsJson}', '${iterISO}', this)`
                  : `cancelLesson('${item.id}', '${item.slotId || ''}', '${st.id}', '${item.time}', '${iterISO}', '${subjInfo.id}', this)`;

                const contactItemHtml = isGroupUnit
                  ? `<button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); openGroupActionPickerModal('${groupModalKey}', 'contact')">${svgIcon('send', 14)} Связаться с учениками</button>`
                  : (!isGuest ? `<button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); openStudentDirectContact('${st.id}')">${svgIcon('send', 14)} Связаться с учеником</button>` : '');
                const remindItemHtml = isGroupUnit
                  ? `<button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); openGroupActionPickerModal('${groupModalKey}', 'remind')">${svgIcon('bell', 14)} Напомнить об уроке</button>`
                  : (!isGuest ? `<button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); triggerLessonReminder('${st.id}', '${iterISO}', '${item.time}', '${subjInfo.id}')">${svgIcon('bell', 14)} Напомнить об уроке</button>` : '');
                const hasAnyGroupDebtor = isGroupUnit && !isTrialLesson && activeEntries.some(e => !e.item.isTrial && Number(e.subjInfo.balance ?? 0) <= 0);
                const payButtonHtml = (!isGuest && !isGroupUnit && !isTrialLesson && currentBal <= 0)
                  ? `
                    <div class="agenda-pay-subrow">
                      <button type="button" class="btn btn-sm btn-amber" onclick="triggerPaymentReminder('${st.id}', '${subjInfo.id}')">${svgIcon('card', 14)} Напомнить об оплате</button>
                    </div>
                  `
                  : (hasAnyGroupDebtor ? `
                    <div class="agenda-pay-subrow">
                      <button type="button" class="btn btn-sm btn-amber" onclick="openGroupStudentsModal('${groupModalKey}')">${svgIcon('card', 14)} Есть неоплаченные уроки</button>
                    </div>
                  ` : '');

                statusFooter = `
                  <div class="agenda-primary-row">
                    <button type="button" class="btn btn-sm btn-green btn-complete-main" onclick="${completeAction}">${svgIcon('check', 15)} Проведен</button>
                    <div class="agenda-more-wrap">
                      <button type="button" class="agenda-more-btn" onclick="toggleAgendaMoreMenu(event, this)">Ещё:</button>
                      <div class="agenda-more-menu">
                        <button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); ${hwViewAction}">${svgIcon('note', 14)} Посмотреть Д/З</button>
                        ${contactItemHtml}
                        ${remindItemHtml}
                        <button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); ${rescheduleAction}">${svgIcon('refresh', 14)} Перенос урока</button>
                        <button type="button" class="agenda-more-item danger" onclick="closeAgendaMoreMenus(); ${cancelAction}">${svgIcon('x', 14)} Отменить урок</button>
                      </div>
                    </div>
                  </div>
                  ${payButtonHtml}
                `;
              }

              const subjectPart = subjInfo.subject ? ` • <span class="agenda-subject">${escapeHtml(subjInfo.subject)}</span>` : '';
              const isGroup = isGroupUnit || subjInfo.format === 'group';
              const personIcon = isGroup ? svgIcon('users', 14) : svgIcon('user', 14);
              const formatPillHtml = '';
              const effectivePrice = isTrialLesson
                ? 0
                : (isGroupUnit
                  ? activeEntries.reduce((sum, e) => sum + (e.item.isTrial ? 0 : Number(e.subjInfo.price || 0)), 0)
                  : Number(subjInfo.price || 0));
              const formattedPrice = effectivePrice.toLocaleString('ru-RU');

              const studentBlockHtml = isGroupUnit
                ? `<button type="button" class="btn-view-group-students" onclick="openGroupStudentsModal('${groupModalKey}')">${svgIcon('users', 14)} Посмотреть учеников (${activeEntries.length}${activeEntries.length < unit.entries.length ? ` из ${unit.entries.length}` : ''})</button>`
                : `<span class="agenda-student-name">${personIcon} ${st.name}</span>`;

              let gapBadgeHtml = '';
              if (idx < displayUnits.length - 1) {
                const nextPrimary = displayUnits[idx + 1].entries[0];
                const curEndMins = timeToMinutes(item.time) + duration;
                const nextStartMins = timeToMinutes(nextPrimary.item.time);
                const gapMins = nextStartMins - curEndMins;
                if (gapMins > 0) {
                  gapBadgeHtml = `
                    <div class="lesson-gap-badge">
                      <span>${svgIcon('clock', 14)} Свободное окно: ${endTimeStr}–${nextPrimary.item.time} (${formatGapDuration(gapMins)})</span>
                    </div>
                  `;
                }
              }

              return `
                <div class="agenda-card">
                  <div class="agenda-card-main">
                    <div class="agenda-info-col">
                      <div class="agenda-top-line">
                        ${timeRange}${subjectPart}
                      </div>
                      <div class="agenda-bottom-line">
                        ${studentBlockHtml}
                        ${formatPillHtml}
                        <span class="agenda-price">${formattedPrice} ₽</span>
                      </div>
                    </div>
                    ${badgeHtml}
                  </div>
                  ${statusFooter}
                </div>
                ${gapBadgeHtml}
              `;
            }).join('');

        const activeDayLessonsCount = displayUnits.filter(
          unit => unit.entries[0].item.status !== 'canceled' && unit.entries[0].item.status !== 'rescheduled'
        ).length;

        html += `
          <div class="agenda-day-group">
            <div class="agenda-day-header">
              <div>${formatAgendaDayHeader(iterDate, todayISO)}</div>
              <div class="agenda-day-count">${pluralizeLessons(activeDayLessonsCount)}</div>
            </div>
            ${cardsHtml}
          </div>
        `;
      }

      listEl.innerHTML = html;
    }



    function renderAgendaBalanceTopUpControl(studentId, subjectId, balance, pricePerLesson = 0) {
      const bal = Number(balance ?? 0);
      let pillClass = 'status-neutral';
      let labelText = 'Оплачено: 0 ур.';
      if (bal < 0) {
        pillClass = 'status-red';
        labelText = `Долг: ${Math.abs(bal)} ур.`;
      } else if (bal >= 1) {
        pillClass = 'status-green';
        labelText = `Оплачено: ${bal} ур.`;
      }

      const menuOptions = [1, 2, 3, 4, 8].map(n => {
        const rubHint = pricePerLesson > 0 ? `<span style="font-size:11px; color:var(--hint-color);">${(n * pricePerLesson).toLocaleString('ru-RU')} ₽</span>` : '';
        return `
          <button type="button" class="st-quick-option" onclick="pickAgendaQuickTopUp(event, '${studentId}', '${subjectId}', ${n})">
            <span>+${n} ур.</span>
            ${rubHint}
          </button>
        `;
      }).join('');

      return `
        <div class="agenda-bal-topup-wrap" onclick="event.stopPropagation()">
          <button type="button" class="status-pill ${pillClass} agenda-bal-topup-btn" onclick="toggleAgendaBalanceMenu(event, this)" title="Пополнить баланс уроков">
            <span>${labelText}</span>
            <span class="agenda-bal-plus-pill"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="8" y1="3.5" x2="8" y2="12.5"/><line x1="3.5" y1="8" x2="12.5" y2="8"/></svg></span>
          </button>
          <div class="agenda-bal-topup-menu">
            ${menuOptions}
            <div style="height:1px; background:var(--border-color); margin:2px 4px;"></div>
            <button type="button" class="st-quick-option" style="color:var(--button-color); font-weight:700;" onclick="openCustomTopUpFromAgenda(event, '${studentId}', '${subjectId}')">
              <span>Другое</span>
              <span>✎</span>
            </button>
          </div>
        </div>
      `;
    }

    function toggleAgendaBalanceMenu(event, btnEl) {
      event.stopPropagation();
      const wrap = btnEl.closest('.agenda-bal-topup-wrap');
      if (!wrap) return;
      const wasOpen = wrap.classList.contains('open');
      document.querySelectorAll('.agenda-bal-topup-wrap.open, .custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      closeAgendaMoreMenus();
      if (!wasOpen) wrap.classList.add('open');
    }

    async function pickAgendaQuickTopUp(event, studentId, subjectId, count) {
      event.stopPropagation();
      document.querySelectorAll('.agenda-bal-topup-wrap.open').forEach(el => el.classList.remove('open'));
      await topUpBalance(studentId, count, subjectId || null);
      if (document.getElementById('modal-group-students')?.classList.contains('open') && activeGroupModalKey && groupModalRegistry[activeGroupModalKey]) {
        const students = await dbGetAll('students');
        const st = students.find(s => s.id === studentId);
        if (st) {
          const subj = getStudentSubjectInfo(st, subjectId);
          const m = groupModalRegistry[activeGroupModalKey].members.find(x => x.studentId === studentId && (x.subjectId || '') === (subjectId || ''));
          if (m && subj) m.balance = Number(subj.balance ?? 0);
          openGroupStudentsModal(activeGroupModalKey);
        }
      }
    }
        function registerGroupModalPayload(payload) {
      groupModalRegCounter += 1;
      const key = `grp_modal_${groupModalRegCounter}`;
      groupModalRegistry[key] = payload;
      return key;
    }



    async function toggleGroupMemberAbsence(lessonId, slotId, studentId, subjectId, dateISO, time, setAbsent) {
      let nextLessonId = lessonId;

      if (setAbsent) {
        const finalId = lessonId.startsWith('virtual_') ? `les_${Date.now()}_${Math.floor(Math.random() * 1000)}` : lessonId;
        await dbPut('lessons', {
          id: finalId,
          slotId: slotId || null,
          studentId,
          subjectId: subjectId || '',
          date: dateISO,
          time,
          status: 'canceled',
          price: 0
        });
        nextLessonId = finalId;
        showToast('Ученик отмечен как отсутствующий');
      } else {
        if (slotId) {
          await dbDelete('lessons', lessonId);
          nextLessonId = `virtual_${slotId}_${dateISO}`;
        } else {
          const lessons = await dbGetAll('lessons');
          const existing = lessons.find(l => l.id === lessonId);
          if (existing) {
            existing.status = 'scheduled';
            existing.price = 0;
            await dbPut('lessons', existing);
          }
        }
        showToast('Ученик возвращён на занятие');
      }

      const savedData = activeGroupModalKey ? groupModalRegistry[activeGroupModalKey] : null;
      if (savedData && Array.isArray(savedData.members)) {
        const targetMember = savedData.members.find(m => m.lessonId === lessonId || (m.studentId === studentId && m.subjectId === subjectId));
        if (targetMember) {
          targetMember.isAbsent = setAbsent;
          targetMember.lessonId = nextLessonId;
        }
      }

      await renderAll();

      if (savedData) {
        const refreshedKey = registerGroupModalPayload(savedData);
        openGroupStudentsModal(refreshedKey);
      }
    }

    function openGroupStudentsModal(key) {
      const data = groupModalRegistry[key];
      if (!data) return;
      activeGroupModalKey = key;
      document.getElementById('group-students-modal-title').textContent = data.title || '👥 Ученики группы';
      document.getElementById('group-students-modal-sub').textContent = data.subtitle || '';

      const sortedMembers = [...data.members].sort((a, b) => Number(Boolean(a.isAbsent)) - Number(Boolean(b.isAbsent)));
      const listEl = document.getElementById('group-students-modal-list');
      listEl.innerHTML = sortedMembers.map(m => {
        const hasBalanceInfo = typeof m.balance === 'number' && !Number.isNaN(m.balance);
        const isAbsent = Boolean(m.isAbsent);
        const badgeHtml = isAbsent
          ? `<span class="status-pill status-neutral" style="font-size:12px;">Пропустит</span>`
          : (hasBalanceInfo && m.studentId ? renderAgendaBalanceTopUpControl(m.studentId, m.subjectId || '', m.balance, Number(m.price || 0)) : (hasBalanceInfo ? getBalanceBadge(m.balance) : ''));

        const skipUnderBalanceHtml = data.canToggleAbsence
          ? (isAbsent
            ? `<button type="button" class="grp-member-restore-btn" onclick="toggleGroupMemberAbsence('${m.lessonId}', '${m.slotId || ''}', '${m.studentId}', '${m.subjectId}', '${data.dateISO}', '${data.time}', false)">Вернуть</button>`
            : `<button type="button" class="grp-member-skip-btn" onclick="toggleGroupMemberAbsence('${m.lessonId}', '${m.slotId || ''}', '${m.studentId}', '${m.subjectId}', '${data.dateISO}', '${data.time}', true)">Пропустит</button>`)
          : '';

        const needPayBtn = !isAbsent && Boolean(data.dateISO) && hasBalanceInfo && m.balance <= 0;
        const payBtnHtml = needPayBtn
          ? `<button type="button" class="btn btn-sm btn-amber" onclick="closeModal('modal-group-students'); triggerPaymentReminder('${m.studentId}', '${m.subjectId}')">${svgIcon('bell', 14)} Напомнить об оплате</button>`
          : '';

        return `
          <div class="group-viewer-row" style="${isAbsent ? 'opacity:0.72;' : ''}">
            <div class="group-viewer-row-top" style="align-items:flex-start;">
              <div>
                <div style="font-weight:700; font-size:15px; display:flex; align-items:center; gap:6px; ${isAbsent ? 'text-decoration:line-through;' : ''}">${svgIcon('user', 15)} ${escapeHtml(m.name)}</div>
                <div style="font-size:12px; color:var(--hint-color);">${Number(m.price || 0).toLocaleString('ru-RU')} ₽ / занятие</div>
              </div>
              <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
                ${badgeHtml}
                ${skipUnderBalanceHtml}
              </div>
            </div>
            ${payBtnHtml}
          </div>
        `;
      }).join('');

      openModal('modal-group-students');
    }

    function openGroupActionPickerModal(key, actionType) {
      const data = groupModalRegistry[key];
      if (!data) return;
      const isRemind = actionType === 'remind';
      document.getElementById('group-action-picker-title').textContent = isRemind
        ? 'Напомнить об уроке'
        : 'Связаться с учеником';
      document.getElementById('group-action-picker-sub').textContent = data.title || '';

      const activeMembers = (data.members || []).filter(m => !m.isAbsent && m.studentId && m.studentId !== '__guest__');
      const listEl = document.getElementById('group-action-picker-list');

      if (activeMembers.length === 0) {
        listEl.innerHTML = `<div style="font-size:13px; color:var(--hint-color); text-align:center; padding:12px;">Нет активных учеников в группе</div>`;
      } else {
        listEl.innerHTML = activeMembers.map(m => {
          const iconSvg = isRemind ? svgIcon('bell', 15) : svgIcon('send', 15);
          const actionCall = isRemind
            ? `closeModal('modal-group-action-picker'); triggerLessonReminder('${m.studentId}', '${data.dateISO}', '${data.time}', '${m.subjectId || ''}')`
            : `closeModal('modal-group-action-picker'); openStudentDirectContact('${m.studentId}')`;
          return `
            <button type="button" class="btn btn-outline" style="justify-content:flex-start; background:var(--bg-color);" onclick="${actionCall}">
              <span style="color:var(--button-color); display:inline-flex;">${iconSvg}</span>
              <span>${escapeHtml(m.name)}</span>
            </button>
          `;
        }).join('');
      }
      openModal('modal-group-action-picker');
    }

    async function syncCompleteModalButtonLabel(lessonIds = []) {
      const btn = document.getElementById('btn-confirm-complete-lesson');
      if (!btn) return;
      const cleanIds = lessonIds.filter(id => id && !String(id).startsWith('virtual_'));
      if (cleanIds.length === 0) {
        btn.textContent = '✓ Подтвердить и списать 1 урок';
        return;
      }
      const lessons = await dbGetAll('lessons');
      const isTrial = cleanIds.some(id => Boolean(lessons.find(l => l.id === id)?.isTrial));
      btn.textContent = isTrial
        ? '✓ Подтвердить пробный (без списания)'
        : '✓ Подтвердить и списать 1 урок';
    }

    async function openGroupCompleteModal(itemsJson, dateISO) {
      try {
        activeGroupBatchItems = JSON.parse(itemsJson);
      } catch (e) {
        activeGroupBatchItems = null;
      }
      if (!activeGroupBatchItems || activeGroupBatchItems.length === 0) return;
      const first = activeGroupBatchItems[0];
      activeLessonDateISO = dateISO || formatDateISO(selectedDate);
      activeLessonSubjectId = first.subjectId || '';
      document.getElementById('comp-lesson-id').value = first.lessonId;
      document.getElementById('comp-slot-id').value = first.slotId;
      document.getElementById('comp-student-id').value = '__group_batch__';
      document.getElementById('comp-time').value = first.time;
      const hwEl = document.getElementById('comp-homework');
      hwEl.value = '';
      hwEl.style.height = 'auto';
      onCompleteHomeworkInput();
      await syncCompleteModalButtonLabel(activeGroupBatchItems.map(it => it.lessonId));
      openModal('modal-complete');
    }

    async function revertGroupLessons(itemsJson) {
      let items = [];
      try { items = JSON.parse(itemsJson); } catch (e) {}
      if (!items.length) return;

      const lessons = await dbGetAll('lessons');
      const firstLesson = lessons.find(l => l.id === items[0].lessonId);
      const isCompleted = firstLesson?.status === 'completed';

      const ok = await showConfirmDialog({
        title: 'Вернуть групповой урок в план?',
        message: isCompleted
          ? 'Статус проведения будет сброшен для всей группы, а списанные уроки вернутся на счёт каждого участника.'
          : 'Статус группового урока будет сброшен, и он снова станет запланированным.',
        confirmText: 'Вернуть',
        icon: '↩',
        danger: false
      });
      if (!ok) return;

      const students = await dbGetAll('students');
      for (const it of items) {
        const lesson = lessons.find(l => l.id === it.lessonId);
        if (!lesson) continue;
        if (lesson.status === 'completed' && !lesson.isTrial) {
          const st = students.find(s => s.id === lesson.studentId);
          if (st) {
            const subjList = normalizeStudentSubjects(st);
            const targetSubj = lesson.subjectId
              ? (subjList.find(s => s.id === lesson.subjectId) || subjList[0])
              : subjList[0];
            if (targetSubj) {
              targetSubj.balance = Number(targetSubj.balance || 0) + 1;
            }
            st.subjects = subjList;
            st.balance = subjList.reduce((sum, s) => sum + Number(s.balance || 0), 0);
            await dbPut('students', st);
          }
        }
        if (lesson.slotId) {
          await dbDelete('lessons', lesson.id);
        } else {
          lesson.status = 'scheduled';
          lesson.price = 0;
          lesson.homework = '';
          await dbPut('lessons', lesson);
        }
      }

      showToast('Групповой урок возвращён в план');
      renderAll();
    }

    function highlightAgendaCardTemporarily(triggerEl) {
      const card = triggerEl?.closest?.('.agenda-card');
      if (!card) return () => {};
      card.classList.add('is-danger-highlight');
      try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
      return () => card.classList.remove('is-danger-highlight');
    }

    async function cancelGroupLessons(itemsJson, dateISO, triggerEl = null) {
      let items = [];
      try { items = JSON.parse(itemsJson); } catch (e) {}
      if (!items.length) return;

      const clearHighlight = highlightAgendaCardTemporarily(triggerEl);
      const ok = await showConfirmDialog({
        title: 'Отменить групповой урок?',
        message: 'Подсвеченное занятие будет отмечено как отменённое (баланс учеников не спишется).',
        confirmText: 'Да, отменить',
        cancelText: 'Оставить',
        icon: 'x',
        danger: true
      });
      clearHighlight();
      if (!ok) return;

      const allLessons = await dbGetAll('lessons');
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const existingLesson = allLessons.find(l => l.id === it.lessonId);
        const finalId = it.lessonId.startsWith('virtual_') ? `les_${Date.now()}_${i}` : it.lessonId;
        await dbPut('lessons', {
          id: finalId,
          slotId: it.slotId || null,
          studentId: it.studentId,
          subjectId: it.subjectId || '',
          date: dateISO || formatDateISO(selectedDate),
          time: it.time,
          status: 'canceled',
          isTrial: Boolean(existingLesson?.isTrial),
          price: 0
        });
      }
      showToast('Групповой урок отменён');
      renderAll();
    }

    async function openGroupReschedule(itemsJson, dateISO) {
      let items = [];
      try { items = JSON.parse(itemsJson); } catch (e) {}
      if (!items.length) return;
      activeGroupBatchItems = items;
      const first = items[0];
      await openReschedule(first.lessonId, first.slotId, first.studentId, first.time, dateISO, first.subjectId, true);
    }

    function onCompleteHomeworkInput() {
      const hwText = (document.getElementById('comp-homework')?.value || '').trim();
      const studentId = document.getElementById('comp-student-id')?.value || '';
      const sendBtn = document.getElementById('btn-send-comp-hw');
      if (!sendBtn) return;
      sendBtn.style.display = (hwText && studentId && studentId !== '__guest__') ? 'inline-flex' : 'none';
    }

    async function sendHomeworkFromCompleteModal() {
      const hwText = (document.getElementById('comp-homework')?.value || '').trim();
      const studentId = document.getElementById('comp-student-id')?.value || '';
      if (!hwText || !studentId || studentId === '__guest__') return;

      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      const subjInfo = st ? getStudentSubjectInfo(st, activeLessonSubjectId) : null;
      const subjPart = subjInfo?.subject ? ` по предмету «${subjInfo.subject}»` : '';
      const msg = `Здравствуйте! Домашнее задание${subjPart}:\n${hwText}`;
      await sendReminderWithText(studentId, msg);
    }

    async function openCompleteModal(lessonId, slotId, studentId, time, dateISO, subjectId = '') {
      activeGroupBatchItems = null;
      activeLessonDateISO = dateISO || formatDateISO(selectedDate);
      activeLessonSubjectId = subjectId || '';
      document.getElementById('comp-lesson-id').value = lessonId;
      document.getElementById('comp-slot-id').value = slotId;
      document.getElementById('comp-student-id').value = studentId;
      document.getElementById('comp-time').value = time;
      const hwEl = document.getElementById('comp-homework');
      hwEl.value = '';
      hwEl.style.height = 'auto';
      onCompleteHomeworkInput();
      await syncCompleteModalButtonLabel([lessonId]);
      openModal('modal-complete');
    }

    async function confirmCompleteLesson() {
      const lessonId = document.getElementById('comp-lesson-id').value;
      const slotId = document.getElementById('comp-slot-id').value;
      const studentId = document.getElementById('comp-student-id').value;
      const time = document.getElementById('comp-time').value;
      const homework = document.getElementById('comp-homework').value.trim();

      if (studentId === '__group_batch__' && Array.isArray(activeGroupBatchItems) && activeGroupBatchItems.length > 0) {
        const [students, lessons] = await Promise.all([dbGetAll('students'), dbGetAll('lessons')]);
        let totalSum = 0;
        for (let i = 0; i < activeGroupBatchItems.length; i++) {
          const item = activeGroupBatchItems[i];
          const existingLesson = lessons.find(l => l.id === item.lessonId);
          const st = students.find(s => s.id === item.studentId);
          if (!st) continue;
          const subjList = normalizeStudentSubjects(st);
          const targetSubj = item.subjectId
            ? (subjList.find(s => s.id === item.subjectId) || subjList[0])
            : subjList[0];
          const isMemberTrial = Boolean(existingLesson?.isTrial);
          let memberPrice = 0;
          let resolvedSubjId = item.subjectId || '';
          if (targetSubj) {
            resolvedSubjId = targetSubj.id;
            if (!isMemberTrial) {
              targetSubj.balance = Number(targetSubj.balance || 0) - 1;
              memberPrice = Number(targetSubj.price || 0);
            }
          }
          totalSum += memberPrice;
          st.subjects = subjList;
          st.balance = subjList.reduce((sum, s) => sum + Number(s.balance || 0), 0);
          await dbPut('students', st);

          const finalId = item.lessonId.startsWith('virtual_') ? `les_${Date.now()}_${i}` : item.lessonId;
          await dbPut('lessons', {
            id: finalId,
            slotId: item.slotId || null,
            studentId: item.studentId,
            subjectId: resolvedSubjId,
            guestName: existingLesson?.guestName || '',
            guestPrice: existingLesson?.guestPrice || 0,
            date: activeLessonDateISO,
            time: item.time,
            status: 'completed',
            isTrial: isMemberTrial,
            price: memberPrice,
            homework
          });
        }
        activeGroupBatchItems = null;
        closeModal('modal-complete');
        showToast(`Групповой урок проведён (+${totalSum.toLocaleString('ru-RU')} ₽)`);
        renderAll();
        return;
      }

      const lessons = await dbGetAll('lessons');
      const existingLesson = lessons.find(l => l.id === lessonId);
      let lessonPrice = 0;
      let resolvedSubjId = activeLessonSubjectId || existingLesson?.subjectId || '';

      if (studentId === '__guest__') {
        lessonPrice = Number(existingLesson?.guestPrice || existingLesson?.price || 0);
        showToast(`Разовый урок проведен (+${lessonPrice.toLocaleString('ru-RU')} ₽)`);
      } else {
        const students = await dbGetAll('students');
        const st = students.find(s => s.id === studentId);
        if (!st) return;

        const subjList = normalizeStudentSubjects(st);
        const targetSubj = resolvedSubjId
          ? (subjList.find(s => s.id === resolvedSubjId) || subjList[0])
          : subjList[0];

        const isSingleTrial = Boolean(existingLesson?.isTrial);
        if (targetSubj) {
          resolvedSubjId = targetSubj.id;
          if (!isSingleTrial) {
            targetSubj.balance = Number(targetSubj.balance || 0) - 1;
            lessonPrice = Number(targetSubj.price || 0);
          }
        }

        st.subjects = subjList;
        st.balance = subjList.reduce((sum, s) => sum + Number(s.balance || 0), 0);
        await dbPut('students', st);

        const subjName = targetSubj && targetSubj.subject ? ` (${targetSubj.subject})` : '';
        const rem = targetSubj ? Number(targetSubj.balance || 0) : st.balance;
        showToast(isSingleTrial ? `Пробный урок проведён${subjName} (0 ₽)` : `Проведено${subjName}! Остаток: ${rem} ур.`);
      }

      const finalId = lessonId.startsWith('virtual_') ? 'les_' + Date.now() : lessonId;
      await dbPut('lessons', {
        id: finalId,
        slotId: slotId || null,
        studentId,
        subjectId: resolvedSubjId,
        guestName: existingLesson?.guestName || '',
        guestPrice: existingLesson?.guestPrice || 0,
        date: activeLessonDateISO,
        time,
        status: 'completed',
        isTrial: Boolean(existingLesson?.isTrial),
        price: lessonPrice,
        homework
      });

      closeModal('modal-complete');
      renderAll();
    }

    async function revertLesson(lessonId) {
      const lessons = await dbGetAll('lessons');
      const lesson = lessons.find(l => l.id === lessonId);
      if (!lesson) return;

      const ok = await showConfirmDialog({
        title: 'Вернуть урок в план?',
        message: lesson.status === 'completed'
          ? 'Статус проведения будет сброшен, а 1 списанный урок вернётся на баланс ученика.'
          : 'Статус урока будет сброшен, и он снова станет запланированным.',
        confirmText: 'Вернуть',
        icon: '↩',
        danger: false
      });
      if (!ok) return;

      if (lesson.status === 'completed' && !lesson.isTrial) {
        const students = await dbGetAll('students');
        const st = students.find(s => s.id === lesson.studentId);
        if (st) {
          const subjList = normalizeStudentSubjects(st);
          const targetSubj = lesson.subjectId
            ? (subjList.find(s => s.id === lesson.subjectId) || subjList[0])
            : subjList[0];
          if (targetSubj) {
            targetSubj.balance = Number(targetSubj.balance || 0) + 1;
          }
          st.subjects = subjList;
          st.balance = subjList.reduce((sum, s) => sum + Number(s.balance || 0), 0);
          await dbPut('students', st);
        }
      }

      if (lesson.slotId) {
        await dbDelete('lessons', lessonId);
      } else {
        lesson.status = 'scheduled';
        lesson.price = 0;
        lesson.homework = '';
        await dbPut('lessons', lesson);
      }

      showToast('Статус сброшен, урок возвращен в план');
      renderAll();
    }

    async function cancelLesson(lessonId, slotId, studentId, time, dateISO, subjectId = '', triggerEl = null) {
      const clearHighlight = highlightAgendaCardTemporarily(triggerEl);
      const ok = await showConfirmDialog({
        title: 'Отменить урок?',
        message: 'Подсвеченное занятие будет отмечено как отменённое (баланс ученика не спишется).',
        confirmText: 'Да, отменить',
        cancelText: 'Оставить',
        icon: 'x',
        danger: true
      });
      clearHighlight();
      if (!ok) return;

      const allLessons = await dbGetAll('lessons');
      const existingLesson = allLessons.find(l => l.id === lessonId);
      const finalId = lessonId.startsWith('virtual_') ? 'les_' + Date.now() : lessonId;
      await dbPut('lessons', {
        id: finalId,
        slotId: slotId || null,
        studentId,
        subjectId: subjectId || '',
        date: dateISO || formatDateISO(selectedDate),
        time,
        status: 'canceled',
        isTrial: Boolean(existingLesson?.isTrial),
        price: 0
      });
      showToast('Урок отменен (баланс не списан)');
      renderAll();
    }



    function setRescheduleScope(scope) {
      rescheduleScope = scope;
      document.querySelectorAll('.scope-btn').forEach(btn => {
        btn.classList.toggle('active', scope !== null && btn.dataset.scope === scope);
      });
      const sw = document.getElementById('reschedule-scope-switch');
      const err = document.getElementById('reschedule-scope-error');
      if (sw) sw.classList.remove('is-error');
      if (err) err.style.display = 'none';
    }

    function initTimeWheel() {
      if (wheelInitialized) return;
      const hoursEl = document.getElementById('wheel-hours');
      const minsEl = document.getElementById('wheel-minutes');

      let hHtml = '';
      for (let h = 0; h < 24; h++) {
        const val = String(h).padStart(2, '0');
        hHtml += `<div class="wheel-item" data-val="${val}" onclick="scrollWheelTo('wheel-hours', ${h})">${val}</div>`;
      }
      hoursEl.innerHTML = hHtml;

      let mHtml = '';
      for (let m = 0; m < 60; m += 5) {
        const val = String(m).padStart(2, '0');
        mHtml += `<div class="wheel-item" data-val="${val}" onclick="scrollWheelTo('wheel-minutes', ${m / 5})">${val}</div>`;
      }
      minsEl.innerHTML = mHtml;

      const onScroll = () => syncTimeFromWheel();
      hoursEl.addEventListener('scroll', onScroll, { passive: true });
      minsEl.addEventListener('scroll', onScroll, { passive: true });
      bindSingleStepWheel(hoursEl, 23);
      bindSingleStepWheel(minsEl, 11);
      wheelInitialized = true;
    }

    function bindSingleStepWheel(colEl, maxIdx) {
      if (!colEl || colEl.dataset.wheelBound) return;
      colEl.dataset.wheelBound = '1';
      let wheelAcc = 0;
      let targetIdx = null;
      let snapTimer = null;

      colEl.addEventListener('wheel', (e) => {
        e.preventDefault();
        e.stopPropagation();
        wheelAcc += e.deltaY;
        if (Math.abs(wheelAcc) < 28) return;

        const dir = wheelAcc > 0 ? 1 : -1;
        wheelAcc = 0;

        const baseIdx = targetIdx !== null ? targetIdx : Math.round(colEl.scrollTop / 40);
        targetIdx = Math.max(0, Math.min(maxIdx, baseIdx + dir));

        colEl.style.scrollSnapType = 'none';
        colEl.scrollTo({ top: targetIdx * 40, behavior: 'smooth' });

        clearTimeout(snapTimer);
        snapTimer = setTimeout(() => {
          colEl.scrollTop = targetIdx * 40;
          colEl.style.scrollSnapType = 'y mandatory';
          targetIdx = null;
        }, 200);
      }, { passive: false });
    }

    async function refreshExtraTimeConflictHighlight() {
      const bannerEl = document.getElementById('extra-time-range')?.closest('.time-range-banner');
      const wheelEl = bannerEl?.nextElementSibling;
      if (!bannerEl || !wheelEl) return;

      const dateISO = document.getElementById('extra-date')?.value || '';
      const startTime = document.getElementById('extra-time')?.value || '';
      if (!dateISO || !startTime) return;

      const oldLessonId = document.getElementById('reschedule-lesson-id')?.value || '';
      const slotId = document.getElementById('reschedule-slot-id')?.value || '';
      const ignoreLessonIds = [];
      const ignoreSlotIds = [];
      if (oldLessonId) {
        if (Array.isArray(activeGroupBatchItems) && activeGroupBatchItems.length > 0) {
          activeGroupBatchItems.forEach(it => {
            if (it.lessonId) ignoreLessonIds.push(it.lessonId);
            if (it.slotId && rescheduleScope === 'series') ignoreSlotIds.push(it.slotId);
          });
        } else {
          ignoreLessonIds.push(oldLessonId);
          if (slotId && rescheduleScope === 'series') ignoreSlotIds.push(slotId);
        }
      }

      const [ny, nm, nd] = dateISO.split('-').map(Number);
      const conflicts = await findScheduleConflicts({
        mode: (oldLessonId && slotId && rescheduleScope === 'series') ? 'dow' : 'date',
        dateISO,
        dayOfWeek: new Date(ny, nm - 1, nd).getDay(),
        startTime,
        duration: activeRescheduleDuration || 60,
        ignoreLessonIds,
        ignoreSlotIds
      });

      const hasConflict = conflicts.length > 0;
      bannerEl.classList.toggle('is-conflict', hasConflict);
      wheelEl.classList.toggle('is-conflict', hasConflict);
      const rangeStrong = document.getElementById('extra-time-range');
      const noteEl = document.getElementById('extra-time-conflict-note');
      if (rangeStrong) {
        const end = getEndTime(startTime, activeRescheduleDuration || 60);
        rangeStrong.textContent = `${startTime} — ${end}`;
      }
      if (noteEl) {
        if (hasConflict) {
          const cleanConflict = conflicts[0].replace(/^[^,]+,\s*/, '');
          noteEl.textContent = `Занято: ${cleanConflict}`;
          noteEl.style.display = 'block';
        } else {
          noteEl.style.display = 'none';
          noteEl.textContent = '';
        }
      }
    }

    function scrollWheelTo(elId, index, smooth = true) {
      const el = document.getElementById(elId);
      el.scrollTo({ top: index * 40, behavior: smooth ? 'smooth' : 'auto' });
    }

    function setTimeWheelValue(timeStr) {
      initTimeWheel();
      const [hRaw, mRaw] = (timeStr || '15:00').split(':').map(Number);
      const h = Math.max(0, Math.min(23, hRaw || 0));
      const mIndex = Math.min(11, Math.round((mRaw || 0) / 5));
      const mVal = String(mIndex * 5).padStart(2, '0');
      const hVal = String(h).padStart(2, '0');

      document.getElementById('extra-time').value = `${hVal}:${mVal}`;
      updateTimeRangeBanner();

      requestAnimationFrame(() => {
        scrollWheelTo('wheel-hours', h, false);
        scrollWheelTo('wheel-minutes', mIndex, false);
        syncTimeFromWheel();
      });
    }

    function syncTimeFromWheel() {
      const hoursEl = document.getElementById('wheel-hours');
      const minsEl = document.getElementById('wheel-minutes');
      const hIdx = Math.max(0, Math.min(23, Math.round(hoursEl.scrollTop / 40)));
      const mIdx = Math.max(0, Math.min(11, Math.round(minsEl.scrollTop / 40)));

      hoursEl.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === hIdx));
      minsEl.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === mIdx));

      const hVal = String(hIdx).padStart(2, '0');
      const mVal = String(mIdx * 5).padStart(2, '0');
      document.getElementById('extra-time').value = `${hVal}:${mVal}`;
      updateTimeRangeBanner();
    }



    function updateTimeRangeBanner() {
      const start = document.getElementById('extra-time').value || '15:00';
      const end = getEndTime(start, activeRescheduleDuration);
      document.getElementById('extra-time-range').textContent = `${start} — ${end}`;
      clearTimeout(extraConflictTimer);
      extraConflictTimer = setTimeout(() => {
        refreshExtraTimeConflictHighlight();
      }, 60);
    }