    function normalizeStudentSubjects(st) {
      if (Array.isArray(st.subjects) && st.subjects.length > 0) {
        return st.subjects.map((item, idx) => ({
          id: item.id || `subj_${idx}_${Date.now()}`,
          subject: item.subject || '',
          format: item.format || 'individual',
          price: item.price !== undefined ? item.price : '',
          duration: Number(item.duration || 60),
          balance: Number(item.balance ?? 0),
          note: item.note || ''
        }));
      }
      return [{
        id: 'subj_main',
        subject: st.subject || '',
        format: st.format || 'individual',
        price: st.price !== undefined ? st.price : '',
        duration: Number(st.duration || 60),
        balance: Number(st.balance ?? 0),
        note: ''
      }];
    }

    function syncActiveSubjectToArray() {
      if (!editorSubjects[activeSubjectIdx]) return;
      editorSubjects[activeSubjectIdx] = {
        ...editorSubjects[activeSubjectIdx],
        subject: document.getElementById('st-subject').value.trim(),
        format: document.getElementById('st-format').value || 'individual',
        price: document.getElementById('st-price').value === '' ? '' : Number(document.getElementById('st-price').value),
        duration: Number(document.getElementById('st-duration').value || 60),
        balance: Number(document.getElementById('st-balance').value || 0),
        note: (document.getElementById('st-subject-note')?.value || '').trim()
      };
    }

    function onActiveSubjectFieldChange() {
      syncActiveSubjectToArray();
      renderSubjectTabsBar();
      renderSubjectTemplatesBar();
      renderPriceTemplatesBar();
      updateFullSubjectPresetButtonState();
      renderBalanceSelectPicker(Number(document.getElementById('st-balance')?.value || 0));
      refreshAllGroupMemberBalancePickers();
      if (activeProfileAccordionMode) {
        updateLessonProfileAccordionHeader();
        if (activeProfileAccordionMode === 'slot') {
          editingSlotDurationOverride = Number(editorSubjects[0]?.duration || 60);
          updateAllSlotEntryRanges();
        } else if (activeProfileAccordionMode === 'extra') {
          activeRescheduleDuration = Number(editorSubjects[0]?.duration || 60);
          updateTimeRangeBanner();
        }
      }
    }

    function renderSubjectTabsBar() {
      const bar = document.getElementById('subject-tabs-bar');
      const delBtn = document.getElementById('btn-remove-subject-tab');
      if (!bar) return;

      const showAddSubjectBtn = activeInlineEditorPrefix === null;
      bar.style.display = 'flex';
      const tabsHtml = editorSubjects.map((item, idx) => {
        const title = escapeHtml((item.subject || '').trim() || 'Новый предмет');
        return `
          <button type="button" class="subject-tab-btn ${idx === activeSubjectIdx ? 'active' : ''}" onclick="switchSubjectTab(${idx})">
            <span style="display:inline-flex; align-items:center; gap:5px;">${svgIcon('book', 13)} ${title}</span>
          </button>
        `;
      }).join('');
      const addBtnHtml = showAddSubjectBtn
        ? `<button type="button" class="subject-tab-add" onclick="addNewSubjectTab()">+ Предмет</button>`
        : '';

      bar.innerHTML = `${tabsHtml}${addBtnHtml}`;

      if (delBtn) {
        delBtn.style.display = editorSubjects.length > 1 ? 'inline-flex' : 'none';
      }
    }

    async function updateSubjectNoScheduleBadge() {
      const badgeEl = document.getElementById('st-subject-no-schedule-badge');
      const goSchedBtn = document.getElementById('btn-edit-student-go-schedule');
      if (!badgeEl) return;

      const studentId = (document.getElementById('st-id')?.value || '').trim();
      const item = editorSubjects[activeSubjectIdx];
      if (!studentId || !item || activeInlineEditorPrefix !== null) {
        badgeEl.style.display = 'none';
        if (goSchedBtn) goSchedBtn.style.display = 'none';
        return;
      }

      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      const st = students.find(s => s.id === studentId);
      const savedSubjs = st ? normalizeStudentSubjects(st) : [];
      if (!st) {
        badgeEl.style.display = 'none';
        if (goSchedBtn) goSchedBtn.style.display = 'none';
        return;
      }

      const isSavedSubject = savedSubjs.some(s => s.id === item.id);
      if (!isSavedSubject) {
        badgeEl.style.display = 'none';
        if (goSchedBtn) {
          goSchedBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> Сохранить и добавить в расписание`;
          goSchedBtn.style.display = 'inline-flex';
        }
        return;
      }

      const todayIsoStr = formatDateISO(new Date());
      const hasRegularSlot = slots.some(sl => {
        if (sl.studentId !== studentId) return false;
        const resolved = getStudentSubjectInfo(st, sl.subjectId || '');
        return resolved?.id === item.id;
      });
      const hasFutureLesson = lessons.some(l => {
        if (l.studentId !== studentId) return false;
        if ((l.status !== 'scheduled' && l.status !== 'rescheduled') || l.date < todayIsoStr) return false;
        const resolved = getStudentSubjectInfo(st, l.subjectId || '');
        return resolved?.id === item.id;
      });

      if (!hasRegularSlot && !hasFutureLesson) {
        badgeEl.innerHTML = `${svgIcon('alert', 13)} <span>Не выставлено расписание</span>`;
        badgeEl.style.display = 'inline-flex';
        if (goSchedBtn) {
          goSchedBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> Поставить в расписание`;
          goSchedBtn.style.display = 'inline-flex';
        }
      } else {
        badgeEl.style.display = 'none';
        if (goSchedBtn) goSchedBtn.style.display = 'none';
      }
    }

    function loadActiveSubjectToForm() {
      const item = editorSubjects[activeSubjectIdx];
      if (!item) return;
      const subjField = document.getElementById('st-subject');
      subjField.value = item.subject || '';
      autoResizeTextarea(subjField);
      document.getElementById('st-format').value = item.format || 'individual';
      document.getElementById('st-price').value = item.price !== '' && item.price !== undefined ? item.price : '';
      renderDurationPicker(String(item.duration || 60));
      renderBalanceSelectPicker(Number(item.balance ?? 0));
      const subjNoteEl = document.getElementById('st-subject-note');
      if (subjNoteEl) {
        subjNoteEl.value = item.note || '';
        autoResizeTextarea(subjNoteEl);
      }
      enforceTrialZeroPriceIfNeeded(item.price);
      renderSubjectTabsBar();
      renderSubjectTemplatesBar();
      renderPriceTemplatesBar();
      updateFullSubjectPresetButtonState();
      updateSubjectNoScheduleBadge();
    }

    function switchSubjectTab(idx) {
      if (idx === activeSubjectIdx || !editorSubjects[idx]) return;
      syncActiveSubjectToArray();
      activeSubjectIdx = idx;
      loadActiveSubjectToForm();
      if (activeInlineEditorPrefix) {
        const subjHidden = document.getElementById(`${activeInlineEditorPrefix}-subject`);
        if (subjHidden && editorSubjects[activeSubjectIdx]) {
          subjHidden.value = editorSubjects[activeSubjectIdx].id;
        }
        if (activeInlineEditorPrefix === 'extra') {
          updateActiveDurationByStudent();
        } else if (activeInlineEditorPrefix === 'slot') {
          updateAllSlotEntryRanges();
        }
      }
    }

    function addNewSubjectTab() {
      syncActiveSubjectToArray();
      const newSubjId = 'subj_' + Date.now();
      editorSubjects.push({
        id: newSubjId,
        subject: '',
        format: 'individual',
        price: '',
        duration: 60,
        balance: 0,
        note: ''
      });
      activeSubjectIdx = editorSubjects.length - 1;
      loadActiveSubjectToForm();
      if (activeInlineEditorPrefix) {
        const subjHidden = document.getElementById(`${activeInlineEditorPrefix}-subject`);
        if (subjHidden) subjHidden.value = newSubjId;
        if (activeInlineEditorPrefix === 'extra') {
          updateActiveDurationByStudent();
        } else if (activeInlineEditorPrefix === 'slot') {
          updateAllSlotEntryRanges();
        }
      }
      document.getElementById('st-subject').focus();
    }



    function getStudentEditorSnapshot() {
      syncActiveSubjectToArray();
      const contacts = Array.from(document.querySelectorAll('#st-contacts-container .contact-row')).map(row => ({
        type: row.querySelector('.contact-type-val')?.value || 'tg',
        value: (row.querySelector('.contact-value-input')?.value || '').trim()
      })).filter(c => c.value);

      return JSON.stringify({
        name: (document.getElementById('st-name')?.value || '').trim(),
        note: (document.getElementById('st-note')?.value || '').trim(),
        contacts,
        subjects: editorSubjects.map(s => ({
          subject: (s.subject || '').trim(),
          format: s.format || 'individual',
          price: s.price === '' ? '' : Number(s.price),
          duration: Number(s.duration || 60),
          balance: Number(s.balance || 0),
          note: (s.note || '').trim()
        }))
      });
    }

    function getGroupMembersSnapshot(prefix) {
      const fmt = document.getElementById(`${prefix}-lesson-format`)?.value || 'individual';
      if (fmt !== 'group') return [];
      return Array.from(document.querySelectorAll(`#${prefix}-group-members .group-member-card`)).map(card => ({
        newName: (card.querySelector('.grp-member-new-name')?.value || '').trim(),
        newContact: (card.querySelector('.grp-member-new-contact')?.value || '').trim(),
        newNote: (card.querySelector('.grp-member-new-note')?.value || '').trim(),
        balance: Number(card.querySelector('.grp-member-balance')?.value || 0)
      }));
    }

    function isLessonModalOnlyFormatChanged(mode) {
      try {
        const cur = JSON.parse(getLessonModalSnapshot(mode));
        const init = JSON.parse(initialLessonModalSnapshot || '{}');
        if (mode === 'slot') {
          if (cur.editIds !== init.editIds) return false;
          if (JSON.stringify(cur.days) !== JSON.stringify(init.days)) return false;
          const hasGroupText = (cur.groupMembers || []).some(m => m.newName || m.newContact || m.newNote || Number(m.balance || 0) !== 0);
          if (hasGroupText) return false;
          if (cur.editor) {
            const ed = JSON.parse(cur.editor);
            const hasSubjFilled = (ed.subjects || []).some(s => s.subject || s.price !== '' || Number(s.duration || 60) !== 60 || Number(s.balance || 0) !== 0 || s.note);
            if (ed.name || ed.note || (ed.contacts || []).length > 0 || hasSubjFilled) return false;
          }
          return true;
        } else {
          if (cur.rescheduleId !== init.rescheduleId || cur.date !== init.date || cur.time !== init.time || cur.scope !== init.scope) return false;
          const hasGroupText = (cur.groupMembers || []).some(m => m.newName || m.newContact || m.newNote || Number(m.balance || 0) !== 0);
          if (hasGroupText) return false;
          if (cur.editor) {
            const ed = JSON.parse(cur.editor);
            const hasSubjFilled = (ed.subjects || []).some(s => s.subject || s.price !== '' || Number(s.duration || 60) !== 60 || Number(s.balance || 0) !== 0 || s.note);
            if (ed.name || ed.note || (ed.contacts || []).length > 0 || hasSubjFilled) return false;
          }
          return true;
        }
      } catch (e) {
        return getLessonModalSnapshot(mode) === initialLessonModalSnapshot;
      }
    }

    function getLessonModalSnapshot(mode) {
      if (mode === 'slot') {
        const isEditingSlot = Boolean(document.getElementById('edit-slot-ids')?.value);
        const days = Array.from(document.querySelectorAll('#slot-days-container .slot-day-entry')).map(el => ({
          day: el.querySelector('.slot-entry-day')?.value || '1',
          time: el.querySelector('.slot-entry-time')?.value || '16:00',
          freq: el.querySelector('.slot-entry-freq')?.value || '1',
          customWeeks: el.querySelector('.slot-entry-custom-weeks')?.value || '3',
          startDate: el.querySelector('.slot-entry-start-date')?.value || ''
        }));
        return JSON.stringify({
          editIds: document.getElementById('edit-slot-ids')?.value || '',
          student: isEditingSlot ? '' : (document.getElementById('slot-student')?.value || ''),
          editor: (!isEditingSlot && activeInlineEditorPrefix === 'slot') ? getStudentEditorSnapshot() : '',
          groupMembers: isEditingSlot ? [] : getGroupMembersSnapshot('slot'),
          days
        });
      }
      return JSON.stringify({
        rescheduleId: document.getElementById('reschedule-lesson-id')?.value || '',
        student: document.getElementById('extra-student')?.value || '',
        date: document.getElementById('extra-date')?.value || '',
        time: document.getElementById('extra-time')?.value || '',
        scope: rescheduleScope || '',
        groupMembers: getGroupMembersSnapshot('extra'),
        editor: activeInlineEditorPrefix === 'extra' ? getStudentEditorSnapshot() : ''
      });
    }

    function captureLessonModalSnapshot(mode) {
      initialLessonModalSnapshot = getLessonModalSnapshot(mode);
    }

    function requestCloseStudentModal() {
      try {
        if (getStudentEditorSnapshot() !== initialStudentEditorSnapshot) {
          activeUnsavedContext = 'student';
          const msgEl = document.getElementById('unsaved-dialog-message');
          if (msgEl) msgEl.textContent = 'В карточке ученика есть несохранённые изменения. Сохранить их перед выходом?';
          openModal('modal-unsaved');
          return;
        }
      } catch (e) {}
      closeModal('modal-student');
    }

    async function requestCloseLessonModal(mode) {
      try {
        if (mode === 'slot' && forceConfirmCloseSlotModal) {
          const leaveWithoutSchedule = await showConfirmDialog({
            title: 'Расписание не назначено',
            message: 'Ученик уже сохранён в списке, но занятия для него ещё не добавлены. Выйти без назначения расписания?',
            confirmText: 'Выйти без расписания',
            cancelText: 'Вернуться и назначить',
            icon: 'alert',
            danger: true
          });
          if (leaveWithoutSchedule) {
            forceConfirmCloseSlotModal = false;
            closeModal('modal-slot');
          }
          return;
        }
        if (getLessonModalSnapshot(mode) !== initialLessonModalSnapshot) {
          activeUnsavedContext = mode;
          const msgEl = document.getElementById('unsaved-dialog-message');
          if (msgEl) msgEl.textContent = 'В форме занятия есть несохранённые изменения. Сохранить их перед выходом?';
          openModal('modal-unsaved');
          return;
        }
      } catch (e) {}
      if (mode === 'slot') forceConfirmCloseSlotModal = false;
      closeModal(mode === 'slot' ? 'modal-slot' : 'modal-extra-lesson');
    }

    function discardAndCloseActiveModal() {
      closeModal('modal-unsaved');
      if (activeUnsavedContext === 'slot') {
        forceConfirmCloseSlotModal = false;
        closeModal('modal-slot');
      } else if (activeUnsavedContext === 'extra') {
        closeModal('modal-extra-lesson');
      } else if (activeUnsavedContext === 'homework') {
        activeHomeworkModalCtx = null;
        closeModal('modal-homework-view');
      } else if (activeUnsavedContext === 'group') {
        closeModal('modal-group');
      } else {
        closeModal('modal-student');
      }
    }

    async function saveFromUnsavedDialog() {
      closeModal('modal-unsaved');
      if (activeUnsavedContext === 'slot') {
        await saveSlot();
      } else if (activeUnsavedContext === 'extra') {
        await saveExtraOrReschedule();
      } else if (activeUnsavedContext === 'homework') {
        await saveHomeworkFromViewModal();
      } else if (activeUnsavedContext === 'group') {
        await saveGroupEditor(false);
      } else {
        await saveStudent();
      }
    }

    async function removeActiveSubjectTab() {
      if (editorSubjects.length <= 1) return;
      syncActiveSubjectToArray();
      const cur = editorSubjects[activeSubjectIdx];
      const prevSubj = editorSubjects[Math.max(0, activeSubjectIdx - 1)];
      const isEmptyDraft = !(cur.subject || '').trim()
        && !(cur.note || '').trim()
        && (cur.format || 'individual') === 'individual'
        && Number(cur.duration || 60) === 60
        && (cur.price === '' || Number(cur.price) === Number(prevSubj?.price || 0));

      if (!isEmptyDraft) {
        const subjTitle = (cur?.subject || '').trim() || 'Новый предмет';
        const ok = await showConfirmDialog({
          title: 'Удалить предмет?',
          message: `Предмет «${subjTitle}» будет удалён из карточки ученика.`,
          confirmText: 'Удалить',
          icon: '📘'
        });
        if (!ok) return;
      }

      editorSubjects.splice(activeSubjectIdx, 1);
      activeSubjectIdx = Math.max(0, activeSubjectIdx - 1);
      loadActiveSubjectToForm();
      if (activeInlineEditorPrefix) {
        const subjHidden = document.getElementById(`${activeInlineEditorPrefix}-subject`);
        if (subjHidden && editorSubjects[activeSubjectIdx]) {
          subjHidden.value = editorSubjects[activeSubjectIdx].id;
        }
        if (activeInlineEditorPrefix === 'extra') {
          updateActiveDurationByStudent();
        } else if (activeInlineEditorPrefix === 'slot') {
          updateAllSlotEntryRanges();
        }
      }
      showToast('Предмет удалён');
    }

    // --- СВОЙ ВАРИАНТ ДЛИТЕЛЬНОСТИ (БАРАБАН ЧАСЫ / МИНУТЫ) ---


    function initDurationWheel() {
      if (durationWheelInitialized) return;
      const hCol = document.getElementById('dur-wheel-hours');
      const mCol = document.getElementById('dur-wheel-minutes');

      let hHtml = '';
      for (let h = 0; h <= 6; h++) {
        hHtml += `<div class="wheel-item" onclick="scrollWheelTo('dur-wheel-hours', ${h})">${h}</div>`;
      }
      hCol.innerHTML = hHtml;

      let mHtml = '';
      for (let m = 0; m < 60; m += 5) {
        const label = String(m).padStart(2, '0');
        mHtml += `<div class="wheel-item" onclick="scrollWheelTo('dur-wheel-minutes', ${m / 5})">${label}</div>`;
      }
      mCol.innerHTML = mHtml;

      const sync = () => syncDurationFromWheel();
      hCol.addEventListener('scroll', sync, { passive: true });
      mCol.addEventListener('scroll', sync, { passive: true });
      bindSingleStepWheel(hCol, 6);
      bindSingleStepWheel(mCol, 11);
      durationWheelInitialized = true;
    }

    function setDurationWheelMinutes(totalMinutes) {
      initDurationWheel();
      const rawNum = Number(totalMinutes);
      const safeTotal = Number.isNaN(rawNum) ? 60 : Math.max(0, Math.min(415, rawNum));
      const h = Math.min(6, Math.floor(safeTotal / 60));
      const mIdx = Math.min(11, Math.round((safeTotal % 60) / 5));
      const finalMinutes = h * 60 + mIdx * 5;

      wheelPreviewDurationMins = finalMinutes;
      updateCustomDurationBanner(finalMinutes);

      requestAnimationFrame(() => {
        scrollWheelTo('dur-wheel-hours', h, false);
        scrollWheelTo('dur-wheel-minutes', mIdx, false);
        syncDurationFromWheel();
      });
    }

    function syncDurationFromWheel() {
      const hCol = document.getElementById('dur-wheel-hours');
      const mCol = document.getElementById('dur-wheel-minutes');
      const hIdx = Math.max(0, Math.min(6, Math.round(hCol.scrollTop / 40)));
      const mIdx = Math.max(0, Math.min(11, Math.round(mCol.scrollTop / 40)));

      hCol.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === hIdx));
      mCol.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === mIdx));

      const total = hIdx * 60 + mIdx * 5;
      wheelPreviewDurationMins = total;
      updateCustomDurationBanner(total);
    }

    function updateCustomDurationBanner(totalMinutes) {
      const h = Math.floor(totalMinutes / 60);
      const m = totalMinutes % 60;
      const hPart = h > 0 ? `${h} ч ` : '';
      const mPart = `${String(m).padStart(2, '0')} мин`;
      document.getElementById('custom-duration-display').textContent = `${hPart}${mPart} (${totalMinutes} мин)`;
    }

    function getUserDurationTemplates() {
      try {
        const list = JSON.parse(localStorage.getItem('tutor_user_duration_templates') || '[]');
        return Array.isArray(list)
          ? Array.from(new Set(list.map(Number).filter(n => n > 0 && !PRESET_DURATIONS.includes(String(n))))).sort((a, b) => a - b)
          : [];
      } catch (e) {
        return [];
      }
    }

    function setUserDurationTemplates(list) {
      const clean = Array.from(new Set(list.map(Number).filter(n => n > 0 && !PRESET_DURATIONS.includes(String(n))))).sort((a, b) => a - b);
      localStorage.setItem('tutor_user_duration_templates', JSON.stringify(clean));
    }

    function formatDurationOptionLabel(totalMinutes, withStar = true) {
      const mins = Number(totalMinutes || 60);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      const clockSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-1.5px; color:var(--button-color); flex-shrink:0;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> ';
      const prefix = withStar ? clockSvg : '';
      if (h === 0) return `${prefix}${mins} мин`;
      if (m === 0) return `${prefix}${mins} мин (${h} ч)`;
      return `${prefix}${mins} мин (${h} ч ${m} мин)`;
    }



    function updateCustomDurationTriggerLabel(minsValue) {
      const curBox = document.getElementById('st-duration-current-display');
      const lbl = document.getElementById('st-duration-custom-label');
      const rawVal = Number(minsValue);
      const mins = Number.isNaN(rawVal) ? 60 : rawVal;
      if (curBox) {
        curBox.textContent = `${mins} мин`;
      }
      if (lbl) {
        lbl.innerHTML = `${svgIcon('clock', 14)} Указать другое время`;
      }
    }

    function toggleCustomDurationWheelBox() {
      const box = document.getElementById('custom-duration-box');
      if (!box) return;
      const willOpen = !box.classList.contains('open');
      if (willOpen) {
        box.classList.add('open');
        const rawCur = Number(document.getElementById('st-duration').value);
        const cur = Number.isNaN(rawCur) ? 60 : rawCur;
        setDurationWheelMinutes(cur);
      } else {
        box.classList.remove('open');
      }
    }

    function toggleDurationTemplateMenu(event) {
      event.stopPropagation();
      const dropdown = document.getElementById('duration-tpl-dropdown');
      if (!dropdown) return;
      const wasOpen = dropdown.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (!wasOpen) {
        renderDurationTemplatesMenu();
        dropdown.classList.add('open');
      }
    }

    function renderDurationTemplatesMenu() {
      const menu = document.getElementById('duration-tpl-menu');
      if (!menu) return;
      const curMins = Number(document.getElementById('st-duration').value || 60);
      const userTemplates = getUserDurationTemplates();

      const standardItems = [
        { mins: 30, label: '30 минут' },
        { mins: 45, label: '45 минут' },
        { mins: 60, label: '60 минут (1 час)' },
        { mins: 90, label: '90 минут (1.5 часа)' },
        { mins: 120, label: '120 минут (2 часа)' }
      ];

      const userHtml = userTemplates.map(mins => {
        const isActive = curMins === Number(mins);
        return `
          <div class="subject-tpl-item ${isActive ? 'active' : ''}" onclick="applyDurationTemplate(${mins})">
            <span>${formatDurationOptionLabel(mins, true)}</span>
            <button type="button" class="subject-tpl-del" onclick="deleteDurationTemplateFromMenu(event, ${mins})" title="Удалить шаблон">✕</button>
          </div>
        `;
      }).join('');

      const stdHtml = standardItems.map(item => {
        const isActive = curMins === item.mins;
        return `
          <div class="subject-tpl-item ${isActive ? 'active' : ''}" onclick="applyDurationTemplate(${item.mins})">
            <span>${item.label}</span>
          </div>
        `;
      }).join('');

      const dividerHtml = userTemplates.length > 0
        ? `<div style="height:1px; background:var(--border-color); margin:4px 6px;"></div>`
        : '';

      menu.innerHTML = `${userHtml}${dividerHtml}${stdHtml}`;
    }

    function applyDurationTemplate(mins) {
      const box = document.getElementById('custom-duration-box');
      if (box) box.classList.remove('open');
      isCustomDurationExplicitlyPicked = true;
      document.getElementById('st-duration').value = String(mins);
      updateCustomDurationTriggerLabel(mins);
      syncActiveSubjectToArray();
      renderDurationTemplatesMenu();
      document.getElementById('duration-tpl-dropdown')?.classList.remove('open');
      if (activeInlineEditorPrefix === 'extra') updateActiveDurationByStudent();
      else if (activeInlineEditorPrefix === 'slot') updateAllSlotEntryRanges();
    }

    function deleteDurationTemplateFromMenu(event, mins) {
      event.stopPropagation();
      deleteDurationTemplate(mins);
      renderDurationTemplatesMenu();
    }

    function saveCurrentDurationAsTemplate() {
      const box = document.getElementById('custom-duration-box');
      const wheelWasOpen = Boolean(box && box.classList.contains('open'));
      if (wheelWasOpen) {
        syncDurationFromWheel();
      }
      const mins = Number(document.getElementById('st-duration').value || 60);
      if (PRESET_DURATIONS.includes(String(mins))) {
        showToast('Это стандартное время уже есть в шаблонах');
        return;
      }
      const list = getUserDurationTemplates();
      if (list.includes(mins)) {
        showToast('Такой шаблон времени уже есть');
        return;
      }
      list.push(mins);
      setUserDurationTemplates(list);
      renderDurationPicker(String(mins), wheelWasOpen);
      renderDurationTemplatesMenu();
      showToast(`Шаблон времени (${mins} мин) сохранён`);
    }

    function deleteDurationTemplate(mins) {
      const list = getUserDurationTemplates().filter(n => n !== Number(mins));
      setUserDurationTemplates(list);
      const curVal = document.getElementById('st-duration').value || '60';
      const box = document.getElementById('custom-duration-box');
      const wheelWasOpen = Boolean(box && box.classList.contains('open'));
      renderDurationPicker(curVal, wheelWasOpen);
      showToast('Шаблон времени удалён');
    }


    function renderDurationPicker(durationValue, keepWheelOpen = false) {
      const strVal = durationValue !== undefined && durationValue !== '' ? String(durationValue) : '60';
      const box = document.getElementById('custom-duration-box');
      updateCustomDurationTriggerLabel(Number(strVal));

      if (keepWheelOpen && box) {
        box.classList.add('open');
        setDurationWheelMinutes(Number(strVal));
      } else {
        if (box) box.classList.remove('open');
        document.getElementById('st-duration').value = strVal;
      }
      renderDurationTemplatesMenu();
    }

    function confirmCustomDurationSelection(saveToTemplates = false) {
      syncDurationFromWheel();
      const mins = Number(wheelPreviewDurationMins || 0);
      if (mins <= 0) {
        showToast('Укажите длительность больше 0 мин');
        return;
      }
      document.getElementById('st-duration').value = String(mins);
      isCustomDurationExplicitlyPicked = true;
      syncActiveSubjectToArray();

      if (saveToTemplates) {
        if (PRESET_DURATIONS.includes(String(mins))) {
          showToast(`Длительность ${mins} мин применена (уже есть в шаблонах)`);
        } else {
          const list = getUserDurationTemplates();
          if (!list.includes(mins)) {
            list.push(mins);
            setUserDurationTemplates(list);
            showToast(`Применено и сохранено в шаблоны (${mins} мин)`);
          } else {
            showToast(`Длительность ${mins} мин применена (уже есть в шаблонах)`);
          }
        }
      } else {
        showToast(`Длительность: ${mins} мин`);
      }

      renderDurationPicker(String(mins), false);
      if (activeInlineEditorPrefix === 'extra') updateActiveDurationByStudent();
      else if (activeInlineEditorPrefix === 'slot') updateAllSlotEntryRanges();
    }

async function openCustomTopUpFromAgenda(event, studentId, subjectId) {
      event.stopPropagation();
      document.querySelectorAll('.agenda-bal-topup-wrap.open').forEach(el => el.classList.remove('open'));
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      if (!st) return;
      const subj = getStudentSubjectInfo(st, subjectId);
      customTopUpLessonPrice = Number(subj?.price || 0);

      document.getElementById('custom-topup-student-id').value = studentId;
      document.getElementById('custom-topup-subject-id').value = subj?.id || '';
      const subjTitle = (subj?.subject || '').trim() ? ` • ${subj.subject}` : '';
      document.getElementById('custom-topup-subtitle').textContent = `${st.name}${subjTitle}`;
      const countInput = document.getElementById('custom-topup-count');
      countInput.value = '5';
      updateCustomTopUpSumPreview();
      openModal('modal-custom-topup');
      requestAnimationFrame(() => {
        countInput.focus();
        countInput.select();
      });
    }

    function updateCustomTopUpSumPreview() {
      const cnt = Math.max(1, Number(document.getElementById('custom-topup-count')?.value || 1));
      const previewEl = document.getElementById('custom-topup-sum-preview');
      if (!previewEl) return;
      if (customTopUpLessonPrice > 0) {
        previewEl.textContent = `Сумма к зачислению: ${(cnt * customTopUpLessonPrice).toLocaleString('ru-RU')} ₽`;
      } else {
        previewEl.textContent = '';
      }
    }

    async function confirmCustomTopUpModal() {
      const studentId = document.getElementById('custom-topup-student-id')?.value || '';
      const subjectId = document.getElementById('custom-topup-subject-id')?.value || '';
      const cnt = Math.max(1, Math.round(Number(document.getElementById('custom-topup-count')?.value || 0)));
      if (!studentId || cnt < 1) {
        showToast('Укажите количество уроков');
        return;
      }
      closeModal('modal-custom-topup');
      await topUpBalance(studentId, cnt, subjectId || null);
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
        // --- ВКЛАДКА 2: УЧЕНИКИ ---


    function normalizeStudentContacts(st) {
      if (Array.isArray(st.contacts) && st.contacts.length > 0) {
        return st.contacts.filter(c => c && (c.value || '').trim());
      }
      const raw = (st.contact || '').trim();
      if (!raw) return [];
      if (raw.includes('@') && raw.includes('.') && !raw.startsWith('@')) {
        return [{ type: 'email', value: raw }];
      }
      if (raw.includes('vk.com')) {
        return [{ type: 'vk', value: raw }];
      }
      return [{ type: 'tg', value: raw }];
    }

    function addContactRow(type = 'tg', value = '') {
      const container = document.getElementById('st-contacts-container');
      contactRowCounter += 1;
      const rowUid = `contact-row-${contactRowCounter}`;
      const csId = `cs-${rowUid}`;
      const hiddenId = `val-type-${rowUid}`;

      const row = document.createElement('div');
      row.className = 'contact-row';
      row.id = rowUid;

      const ph = (CONTACT_PLATFORMS[type] || CONTACT_PLATFORMS.tg).placeholder;
      row.innerHTML = `
        <div class="contact-row-top">
          <input type="hidden" id="${hiddenId}" class="contact-type-val" value="${type}" />
          <div class="custom-select" id="${csId}"></div>
          <button type="button" class="contact-remove-btn" onclick="removeContactRowWithConfirm('${rowUid}')" title="Удалить">✕</button>
        </div>
        <input type="text" class="contact-value-input" value="${value.replace(/"/g, '&quot;')}" placeholder="${ph}" />
      `;
      container.appendChild(row);

      const platformOptions = Object.entries(CONTACT_PLATFORMS).map(([key, info]) => ({
        value: key,
        label: `${info.icon} ${info.label}`
      }));

      renderCustomSelect(csId, hiddenId, platformOptions, type, (newType) => {
        const info = CONTACT_PLATFORMS[newType] || CONTACT_PLATFORMS.tg;
        const inputEl = row.querySelector('.contact-value-input');
        if (inputEl) inputEl.placeholder = info.placeholder;
      });
    }

    async function removeContactRowWithConfirm(rowUid) {
      const row = document.getElementById(rowUid);
      if (!row) return;
      const val = (row.querySelector('.contact-value-input')?.value || '').trim();
      const typeKey = row.querySelector('.contact-type-val')?.value || 'tg';
      const platformLabel = (CONTACT_PLATFORMS[typeKey]?.label || 'способ связи').toLowerCase();

      if (val) {
        const ok = await showConfirmDialog({
          title: 'Удалить способ связи?',
          message: `Вы точно хотите удалить ${platformLabel} «${val}»?`,
          confirmText: 'Удалить',
          icon: CONTACT_PLATFORMS[typeKey]?.icon || '🗑️'
        });
        if (!ok) return;
      }
      row.remove();
    }

    function collectContactRows() {
      const rows = document.querySelectorAll('#st-contacts-container .contact-row');
      const result = [];
      rows.forEach(row => {
        const typeEl = row.querySelector('.contact-type-val');
        const inputEl = row.querySelector('.contact-value-input');
        const type = typeEl ? typeEl.value : 'tg';
        const value = inputEl ? inputEl.value.trim() : '';
        if (value) {
          result.push({ type, value });
        }
      });
      return result;
    }

    function onStudentsSearchInput() {
      const input = document.getElementById('students-search-input');
      const clearBtn = document.getElementById('students-search-clear');
      const countBadge = document.getElementById('students-search-count');
      studentsSearchQuery = (input.value || '').trim().toLowerCase();
      clearBtn.style.display = studentsSearchQuery ? 'inline-block' : 'none';
      if (countBadge && !studentsSearchQuery) {
        countBadge.style.display = 'none';
      }
      renderStudents();
    }

    function clearStudentsSearch() {
      const input = document.getElementById('students-search-input');
      input.value = '';
      studentsSearchQuery = '';
      document.getElementById('students-search-clear').style.display = 'none';
      const countBadge = document.getElementById('students-search-count');
      if (countBadge) countBadge.style.display = 'none';
      renderStudents();
    }

    function updateFilterChipsOverflowState() {
      const wrap = document.getElementById('students-filter-chips-wrap');
      const scroller = document.getElementById('students-filter-chips');
      if (!wrap || !scroller) return;
      const maxScroll = scroller.scrollWidth - scroller.clientWidth;
      if (maxScroll <= 4) {
        wrap.classList.remove('has-overflow-left', 'has-overflow-right');
        return;
      }
      wrap.classList.toggle('has-overflow-left', scroller.scrollLeft > 6);
      wrap.classList.toggle('has-overflow-right', scroller.scrollLeft < maxScroll - 6);
    }

    function setStudentsFilter(mode) {
      studentsFilterMode = mode;
      const scroller = document.getElementById('students-filter-chips');
      document.querySelectorAll('#students-filter-chips .filter-chip').forEach(btn => {
        const isActive = btn.dataset.filter === mode;
        btn.classList.toggle('active', isActive);
        if (isActive && scroller) {
          const targetLeft = btn.offsetLeft - (scroller.clientWidth - btn.offsetWidth) / 2;
          scroller.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }
      });
      setTimeout(updateFilterChipsOverflowState, 260);
      renderStudents();
    }


    async function openStudentEditorFromLesson(targetPrefix) {
      const students = await dbGetAll('students');
      const fallbackId = students[0] ? students[0].id : '';
      const hiddenEl = document.getElementById(`${targetPrefix}-student`);
      if (hiddenEl) hiddenEl.value = fallbackId;
      await renderStudents();

      pendingStudentSelectTarget = targetPrefix;
      await handleAddStudentClick(true);
    }

    async function handleAddStudentClick(keepTarget = false) {
      if (!keepTarget) {
        pendingStudentSelectTarget = null;
      }
      const students = await dbGetAll('students');
      if (!isPro && students.length >= FREE_STUDENT_LIMIT) {
        pendingStudentSelectTarget = null;
        openPaywall();
        return;
      }
      mountSharedEditorTo('student');
      document.getElementById('student-modal-title').textContent = 'Новый ученик';
      document.getElementById('st-id').value = '';
      const nameElAdd = document.getElementById('st-name');
      nameElAdd.value = '';
      autoResizeTextarea(nameElAdd);
      document.getElementById('st-contacts-container').innerHTML = '';
      addContactRow('tg', '');
      document.getElementById('st-note').value = '';

      isCustomDurationExplicitlyPicked = false;
      editorSubjects = [{
        id: 'subj_' + Date.now(),
        subject: '',
        format: 'individual',
        price: '',
        duration: 60,
        balance: 0,
        note: ''
      }];
      activeSubjectIdx = 0;
      loadActiveSubjectToForm();

      const mainSaveBtn = document.getElementById('btn-save-student-main');
      if (mainSaveBtn) mainSaveBtn.textContent = 'Сохранить ученика';
      const saveAndSchedBtn = document.getElementById('btn-save-student-and-schedule');
      if (saveAndSchedBtn) saveAndSchedBtn.style.display = 'inline-flex';
      const editGoSchedBtn = document.getElementById('btn-edit-student-go-schedule');
      if (editGoSchedBtn) editGoSchedBtn.style.display = 'none';
      initialStudentEditorSnapshot = getStudentEditorSnapshot();
      openModal('modal-student');
    }

    async function editStudent(id) {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === id);
      if (!st) return;
      mountSharedEditorTo('student');
      document.getElementById('student-modal-title').textContent = 'Редактировать ученика';
      document.getElementById('st-id').value = st.id;
      const nameElEdit = document.getElementById('st-name');
      nameElEdit.value = st.name;
      autoResizeTextarea(nameElEdit);

      const contactsContainer = document.getElementById('st-contacts-container');
      contactsContainer.innerHTML = '';
      const existingContacts = normalizeStudentContacts(st);
      if (existingContacts.length > 0) {
        existingContacts.forEach(c => addContactRow(c.type, c.value));
      } else {
        addContactRow('tg', '');
      }
      document.getElementById('st-note').value = st.note || '';

      isCustomDurationExplicitlyPicked = true;
      editorSubjects = normalizeStudentSubjects(st);
      activeSubjectIdx = 0;
      loadActiveSubjectToForm();

      const mainSaveBtn = document.getElementById('btn-save-student-main');
      if (mainSaveBtn) mainSaveBtn.textContent = 'Сохранить изменения';
      const saveAndSchedBtn = document.getElementById('btn-save-student-and-schedule');
      if (saveAndSchedBtn) saveAndSchedBtn.style.display = 'none';
      initialStudentEditorSnapshot = getStudentEditorSnapshot();
      openModal('modal-student');
    }

    function promptScheduleTypeAndSaveStudent() {
      const name = document.getElementById('st-name').value.trim();
      syncActiveSubjectToArray();

      if (!name) {
        document.getElementById('st-name')?.focus();
        showToast('Укажите имя ученика');
        return;
      }

      const emptySubjIdx = editorSubjects.findIndex(item => !(item.subject || '').trim());
      if (emptySubjIdx !== -1) {
        if (emptySubjIdx !== activeSubjectIdx) {
          activeSubjectIdx = emptySubjIdx;
          loadActiveSubjectToForm();
        }
        document.getElementById('st-subject')?.focus();
        showToast('Укажите название предмета');
        return;
      }

      const invalidIdx = editorSubjects.findIndex(item => !Number(item.price));
      if (invalidIdx !== -1) {
        if (invalidIdx !== activeSubjectIdx) {
          activeSubjectIdx = invalidIdx;
          loadActiveSubjectToForm();
        }
        showToast('Укажите стоимость занятия');
        return;
      }

      openModal('modal-schedule-type-picker');
    }

    async function confirmScheduleTypeChoice(scheduleType) {
      closeModal('modal-schedule-type-picker');
      syncActiveSubjectToArray();
      const targetSubjectId = editorSubjects[activeSubjectIdx]?.id || '';
      await saveStudent(scheduleType, targetSubjectId);
    }

    async function saveStudent(openScheduleAfter = false, preferredSubjectId = '') {
      const id = document.getElementById('st-id').value || 'st_' + Date.now();
      const name = document.getElementById('st-name').value.trim();
      syncActiveSubjectToArray();

      if (!name) {
        document.getElementById('st-name')?.focus();
        showToast('Укажите имя ученика');
        return;
      }

      const emptySubjIdx = editorSubjects.findIndex(item => !(item.subject || '').trim());
      if (emptySubjIdx !== -1) {
        if (emptySubjIdx !== activeSubjectIdx) {
          activeSubjectIdx = emptySubjIdx;
          loadActiveSubjectToForm();
        }
        document.getElementById('st-subject')?.focus();
        showToast('Укажите название предмета');
        return;
      }

      const invalidIdx = editorSubjects.findIndex(item => !Number(item.price));
      if (invalidIdx !== -1) {
        if (invalidIdx !== activeSubjectIdx) {
          activeSubjectIdx = invalidIdx;
          loadActiveSubjectToForm();
        }
        showToast('Укажите стоимость занятия');
        return;
      }

      const contacts = collectContactRows();
      const legacyContact = contacts.length > 0 ? contacts[0].value : '';
      const primary = editorSubjects[0];
      const allSubjectNames = editorSubjects.map(s => s.subject).filter(Boolean).join(', ');
      const totalBalance = editorSubjects.reduce((sum, s) => sum + Number(s.balance || 0), 0);

      await dbPut('students', {
        id,
        name,
        subjects: editorSubjects,
        subject: allSubjectNames || primary.subject || '',
        format: primary.format || 'individual',
        price: Number(primary.price),
        duration: Number(primary.duration || 60),
        balance: totalBalance,
        contacts,
        contact: legacyContact,
        note: document.getElementById('st-note').value.trim()
      });

      const targetPrefix = pendingStudentSelectTarget;
      pendingStudentSelectTarget = null;
      if (targetPrefix) {
        const targetInput = document.getElementById(`${targetPrefix}-student`);
        if (targetInput) targetInput.value = id;
      }

      closeModal('modal-student');
      showToast('Ученик сохранен');
      await renderAll();
      if (targetPrefix === 'extra') {
        await updateActiveDurationByStudent();
      }
      if (openScheduleAfter) {
        const subjectIdToSelect = preferredSubjectId || (primary && primary.id) || '';
        if (openScheduleAfter === 'extra') {
          document.getElementById('extra-student').value = id;
          await openExtraModal();
          if (subjectIdToSelect) {
            await selectInlineExistingSubject('extra', id, subjectIdToSelect);
            captureLessonModalSnapshot('extra');
          }
        } else {
          document.getElementById('slot-student').value = id;
          await openSlotModal();
          if (subjectIdToSelect) {
            await selectInlineExistingSubject('slot', id, subjectIdToSelect);
            captureLessonModalSnapshot('slot');
          }
          forceConfirmCloseSlotModal = true;
        }
      }
    }

    async function deleteCurrentStudent() {
      const id = document.getElementById('st-id').value;
      if (!id) return;
      const ok = await showConfirmDialog({
        title: 'Удалить ученика?',
        message: 'Карточка ученика и будущие уроки будут удалены из расписания, но финансовая история проведённых занятий сохранится.',
        confirmText: 'Удалить',
        icon: svgIcon('user', 24)
      });
      if (!ok) return;

      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      const targetStudent = students.find(s => s.id === id);

      for (const l of lessons) {
        if (l.studentId !== id) continue;
        if (l.status === 'scheduled') {
          await dbDelete('lessons', l.id);
        } else if (targetStudent) {
          const subjInfo = getStudentSubjectInfo(targetStudent, l.subjectId || '');
          const savedName = l.archivedStudentName || targetStudent.name || 'Бывший ученик';
          const savedSubj = l.archivedSubjectName || (subjInfo?.subject || '').trim() || 'Основной предмет';
          await dbPut('lessons', {
            ...l,
            archivedStudentName: savedName,
            archivedSubjectName: savedSubj
          });
        }
      }

      await dbDelete('students', id);
      for (const s of slots) {
        if (s.studentId === id) await dbDelete('slots', s.id);
      }

      closeModal('modal-student');
      showToast('Ученик удалён, история доходов сохранена');
      renderAll();
    }

    async function deleteStudentById(id) {
      if (!id) return;
      document.getElementById('st-id').value = id;
      await deleteCurrentStudent();
    }

    async function topUpBalance(id, count, subjectId = null) {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === id);
      if (!st) return;
      const addCount = Number(count || 1);

      const subjList = normalizeStudentSubjects(st);
      const targetSubj = subjectId
        ? (subjList.find(s => s.id === subjectId) || subjList[0])
        : subjList[0];

      if (targetSubj) {
        targetSubj.balance = Number(targetSubj.balance || 0) + addCount;
      }

      st.subjects = subjList;
      st.balance = subjList.reduce((sum, s) => sum + Number(s.balance || 0), 0);

      await dbPut('students', st);
      const subjLabel = targetSubj && targetSubj.subject ? ` (${targetSubj.subject})` : '';
      showToast(`Баланс${subjLabel} пополнен на +${addCount} ур.`);
      renderAll();
    }

    function toggleQuickTopUpMenu(event, key) {
      event.stopPropagation();
      const targetBox = document.getElementById(`quick-add-box-${key}`);
      const wasOpen = targetBox && targetBox.classList.contains('open');
      document.querySelectorAll('.st-quick-add.open, .custom-select.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (targetBox && !wasOpen) {
        targetBox.classList.add('open');
      }
    }

    function selectQuickTopUpOption(event, key, count) {
      event.stopPropagation();
      const box = document.getElementById(`quick-add-box-${key}`);
      if (!box) return;
      box.dataset.count = String(count);
      const labelEl = document.getElementById(`quick-topup-val-${key}`);
      if (labelEl) labelEl.textContent = `+${count} ур.`;
      box.querySelectorAll('.st-quick-option').forEach(opt => {
        const isSel = Number(opt.dataset.val) === Number(count);
        opt.classList.toggle('selected', isSel);
        const checkSpan = opt.querySelector('.opt-check');
        if (checkSpan) checkSpan.textContent = isSel ? '✓' : '';
      });
      box.classList.remove('open');
    }

    function applyQuickTopUp(studentId, subjectId = null) {
      const key = subjectId ? `${studentId}_${subjectId}` : studentId;
      const box = document.getElementById(`quick-add-box-${key}`);
      const count = box ? Number(box.dataset.count || 1) : 1;
      topUpBalance(studentId, count, subjectId);
    }

    async function openCustomTopUpFromStudentCard(event, key, studentId, subjectId) {
      event.stopPropagation();
      const box = document.getElementById(`quick-add-box-${key}`);
      if (box) box.classList.remove('open');
      await openCustomTopUpFromAgenda(event, studentId, subjectId);
    }

    async function dispatchReminderToChannel(channel, text) {
      const val = (channel.value || '').trim();
      const hasText = Boolean(text && text.trim());
      const encoded = hasText ? encodeURIComponent(text) : '';

      if (hasText && navigator.clipboard) {
        try { await navigator.clipboard.writeText(text); } catch (e) {}
      }

      if (channel.type === 'phone') {
        const cleanPhone = val.replace(/[^\d+]/g, '');
        if (cleanPhone) {
          window.location.href = `tel:${cleanPhone}`;
          showToast('Набираем номер...');
          return;
        }
      }

      if (channel.type === 'tg') {
        if (val.startsWith('@') && val.length > 1) {
          const suffix = hasText ? `${val.slice(1)}?text=${encoded}` : val.slice(1);
          const url = ['https:/', 't.me', suffix].join('/');
          if (tg && tg.openTelegramLink) tg.openTelegramLink(url);
          else window.open(url, '_blank');
          showToast('Открываем диалог в Telegram...');
          return;
        }
        if (val.includes('t.me/')) {
          const clean = val.startsWith('http') ? val : 'https://' + val;
          const sep = clean.includes('?') ? '&' : '?';
          const url = clean + sep + 'text=' + encoded;
          if (tg && tg.openTelegramLink) tg.openTelegramLink(url);
          else window.open(url, '_blank');
          showToast('Открываем диалог в Telegram...');
          return;
        }
      }

      if (channel.type === 'wa') {
        const digits = val.replace(/\D/g, '');
        if (digits.length >= 10) {
          const waUrl = ['https:/', 'wa.me', digits + '?text=' + encoded].join('/');
          window.open(waUrl, '_blank');
          showToast('Открываем WhatsApp...');
          return;
        }
      }

      if (channel.type === 'email' && val.includes('@')) {
        window.location.href = 'mailto:' + encodeURIComponent(val) + '?subject=' + encodeURIComponent('Напоминание о занятии') + '&body=' + encoded;
        showToast('Открываем почту...');
        return;
      }

      if (channel.type === 'vk') {
        let vkUrl = 'https://vk.com';
        if (val.includes('vk.com')) {
          vkUrl = val.startsWith('http') ? val : 'https://' + val;
        } else if (val.startsWith('@') && val.length > 1) {
          vkUrl = 'https://vk.com' + val.slice(1);
        }
        showToast('Текст скопирован! Открываю ВКонтакте...');
        window.open(vkUrl, '_blank');
        return;
      }

      const info = CONTACT_PLATFORMS[channel.type];
      showToast(`Текст скопирован для ${info ? info.label : 'отправки'}!`);
    }

    async function sendReminderWithText(studentId, text) {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      if (!st) return;

      const contacts = normalizeStudentContacts(st);
      if (contacts.length === 0) {
        if (navigator.clipboard) {
          try { await navigator.clipboard.writeText(text); } catch (e) {}
        }
        showToast('Контакт не указан — текст скопирован в буфер!');
        return;
      }

      if (contacts.length === 1) {
        await dispatchReminderToChannel(contacts[0], text);
        return;
      }

      const listEl = document.getElementById('remind-picker-list');
      listEl.innerHTML = '';
      contacts.forEach(ch => {
        const info = CONTACT_PLATFORMS[ch.type] || { label: 'Контакт', icon: svgIcon('send', 15) };
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-soft-accent';
        btn.style.justifyContent = 'flex-start';
        btn.innerHTML = `<span style="display:inline-flex; flex-shrink:0;">${info.icon}</span><span>${escapeHtml(info.label)}: ${escapeHtml(ch.value)}</span>`;
        btn.onclick = async () => {
          closeModal('modal-remind-picker');
          await dispatchReminderToChannel(ch, text);
        };
        listEl.appendChild(btn);
      });
      openModal('modal-remind-picker');
    }

    function triggerPaymentReminder(studentId, subjectId = '') {
      sendPaymentReminder(studentId, subjectId);
    }

    async function openStudentDirectContact(studentId, channelIndex = null) {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      if (!st) return;

      const contacts = normalizeStudentContacts(st);
      if (contacts.length === 0) {
        showToast('У ученика не указаны контакты');
        return;
      }

      if (channelIndex !== null && contacts[channelIndex]) {
        await dispatchReminderToChannel(contacts[channelIndex], '');
        return;
      }

      if (contacts.length === 1) {
        await dispatchReminderToChannel(contacts[0], '');
        return;
      }

      const listEl = document.getElementById('remind-picker-list');
      listEl.innerHTML = '';
      contacts.forEach(ch => {
        const info = CONTACT_PLATFORMS[ch.type] || { label: 'Контакт', icon: svgIcon('send', 15) };
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-soft-accent';
        btn.style.justifyContent = 'flex-start';
        btn.innerHTML = `<span style="display:inline-flex; flex-shrink:0;">${info.icon}</span><span>${escapeHtml(info.label)}: ${escapeHtml(ch.value)}</span>`;
        btn.onclick = async () => {
          closeModal('modal-remind-picker');
          await dispatchReminderToChannel(ch, '');
        };
        listEl.appendChild(btn);
      });
      openModal('modal-remind-picker');
    }


    function toggleAgendaMoreMenu(event, btnEl) {
      event.stopPropagation();
      const wrap = btnEl.closest('.agenda-more-wrap');
      if (!wrap) return;
      const wasOpen = wrap.classList.contains('open');
      closeAgendaMoreMenus();
      if (!wasOpen) {
        wrap.classList.add('open');
      }
    }

    function closeAgendaMoreMenus() {
      document.querySelectorAll('.agenda-more-wrap.open').forEach(el => el.classList.remove('open'));
    }



    function isHomeworkEditorDirty() {
      if (!activeHomeworkModalCtx || !activeHomeworkModalCtx.isEditing) return false;
      const currentVal = (document.getElementById('hw-view-text')?.value || '').trim();
      return currentVal !== (activeHomeworkModalCtx.initialText || '').trim();
    }

    function onHomeworkEditInput() {
      const sendBtn = document.getElementById('btn-send-edited-hw');
      if (!sendBtn || !activeHomeworkModalCtx) return;
      const currentVal = (document.getElementById('hw-view-text')?.value || '').trim();
      const isDirty = isHomeworkEditorDirty();
      const canSend = Boolean(currentVal) && activeHomeworkModalCtx.studentId !== '__guest__';
      sendBtn.style.display = canSend ? 'inline-flex' : 'none';
      sendBtn.innerHTML = `${svgIcon('send', 15)} ${isDirty ? 'Отправить обновленный вариант Д/З' : 'Отправить Д/З ученику'}`;
    }

    function enableHomeworkEditMode() {
      if (!activeHomeworkModalCtx) return;
      activeHomeworkModalCtx.isEditing = true;
      document.getElementById('hw-readonly-section').style.display = 'none';
      document.getElementById('hw-edit-section').style.display = 'block';
      const ta = document.getElementById('hw-view-text');
      ta.value = activeHomeworkModalCtx.initialText || '';
      onHomeworkEditInput();
      requestAnimationFrame(() => {
        autoResizeTextarea(ta);
        ta.focus();
      });
    }

    async function sendEditedHomeworkToStudent() {
      if (!activeHomeworkModalCtx) return;
      const hwVal = (document.getElementById('hw-view-text')?.value || '').trim();
      const studentId = activeHomeworkModalCtx.studentId;
      if (!hwVal || !studentId || studentId === '__guest__') return;

      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      const subjInfo = st ? getStudentSubjectInfo(st, activeHomeworkModalCtx.subjectId) : null;
      const subjPart = subjInfo?.subject ? ` по предмету «${subjInfo.subject}»` : '';
      const isModified = isHomeworkEditorDirty();
      const msg = isModified
        ? `Здравствуйте! Вот обновленный вариант Д/З${subjPart}:\n${hwVal}`
        : `Здравствуйте! Домашнее задание${subjPart}:\n${hwVal}`;

      activeHomeworkModalCtx.sentEdited = true;
      await sendReminderWithText(studentId, msg);
    }

    async function requestCloseHomeworkModal() {
      if (isHomeworkEditorDirty()) {
        activeUnsavedContext = 'homework';
        const msgEl = document.getElementById('unsaved-dialog-message');
        if (msgEl) msgEl.textContent = 'Текст домашнего задания изменён. Сохранить изменения перед выходом?';
        openModal('modal-unsaved');
        return;
      }
      activeHomeworkModalCtx = null;
      closeModal('modal-homework-view');
    }

    async function openEditLessonHomeworkModal(lessonId) {
      const [students, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('lessons')
      ]);
      const targetLesson = lessons.find(l => l.id === lessonId);
      if (!targetLesson) return;

      const st = students.find(s => s.id === targetLesson.studentId);
      const subjInfo = st ? getStudentSubjectInfo(st, targetLesson.subjectId || '') : null;

      activeHomeworkModalCtx = {
        targetLesson,
        studentId: targetLesson.studentId,
        subjectId: targetLesson.subjectId || '',
        initialText: (targetLesson.homework || '').trim(),
        isEditing: true,
        sentEdited: false
      };

      const [y, m, d] = targetLesson.date.split('-').map(Number);
      const dateHuman = new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
      const subjLabel = subjInfo?.subject ? ` • ${subjInfo.subject}` : '';
      document.getElementById('hw-modal-title').innerHTML = `${svgIcon('edit', 17)} Поменять Д/З`;
      document.getElementById('hw-view-subtitle').textContent = `${st ? st.name : 'Ученик'}${subjLabel} (${dateHuman}, ${targetLesson.time})`;
      document.getElementById('hw-edit-label').textContent = 'Домашнее задание по уроку';

      document.getElementById('hw-readonly-section').style.display = 'none';
      document.getElementById('hw-edit-section').style.display = 'block';

      const ta = document.getElementById('hw-view-text');
      ta.value = activeHomeworkModalCtx.initialText;
      onHomeworkEditInput();
      openModal('modal-homework-view');
      requestAnimationFrame(() => autoResizeTextarea(ta));
    }

    async function openHomeworkViewModal(lessonId, slotId, studentId, time, dateISO, subjectId = '') {
      const [students, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('lessons')
      ]);
      const st = students.find(s => s.id === studentId);
      const subjInfo = st ? getStudentSubjectInfo(st, subjectId) : null;

      const prevWithHw = lessons
        .filter(l => l.studentId === studentId && (l.subjectId || '') === (subjectId || '') && l.id !== lessonId && l.date <= dateISO && (l.homework || '').trim())
        .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];

      const [y, m, d] = dateISO.split('-').map(Number);
      const dateHuman = new Date(y, m - 1, d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
      const subjLabel = subjInfo?.subject ? ` • ${subjInfo.subject}` : '';
      document.getElementById('hw-modal-title').textContent = '📝 Домашнее задание';
      document.getElementById('hw-view-subtitle').textContent = `${st ? st.name : 'Ученик'}${subjLabel} (${dateHuman}, ${time})`;

      const prevTextEl = document.getElementById('hw-prev-text');
      const editBtn = document.getElementById('btn-start-edit-hw');
      if (prevWithHw) {
        prevTextEl.textContent = prevWithHw.homework;
        prevTextEl.style.color = 'var(--text-color)';
      } else {
        prevTextEl.textContent = 'На прошлом занятии домашнее задание не записывалось.';
        prevTextEl.style.color = 'var(--hint-color)';
      }
      if (editBtn) editBtn.style.display = 'inline-flex';

      const fallbackLesson = prevWithHw || lessons.find(l => l.id === lessonId) || {
        id: lessonId.startsWith('virtual_') ? `les_${Date.now()}` : lessonId,
        slotId: slotId || null,
        studentId,
        subjectId: subjectId || '',
        date: dateISO,
        time,
        status: 'scheduled',
        price: 0,
        homework: ''
      };

      activeHomeworkModalCtx = {
        targetLesson: fallbackLesson,
        studentId,
        subjectId: subjectId || '',
        initialText: (fallbackLesson.homework || '').trim(),
        isEditing: false,
        sentEdited: false
      };

      document.getElementById('hw-readonly-section').style.display = 'block';
      document.getElementById('hw-edit-section').style.display = 'none';
      openModal('modal-homework-view');
    }

    async function saveHomeworkFromViewModal() {
      if (!activeHomeworkModalCtx || !activeHomeworkModalCtx.targetLesson) return;
      const hwVal = (document.getElementById('hw-view-text')?.value || '').trim();
      const wasChanged = hwVal !== (activeHomeworkModalCtx.initialText || '').trim();
      const canSend = wasChanged && Boolean(hwVal) && !activeHomeworkModalCtx.sentEdited && activeHomeworkModalCtx.studentId !== '__guest__';

      await dbPut('lessons', {
        ...activeHomeworkModalCtx.targetLesson,
        homework: hwVal
      });

      const ctxCopy = { ...activeHomeworkModalCtx };
      activeHomeworkModalCtx = null;
      closeModal('modal-homework-view');
      showToast(hwVal ? 'Д/З сохранено' : 'Д/З очищено');
      renderAll();

      if (canSend) {
        setTimeout(async () => {
          const wantSend = await showConfirmDialog({
            title: 'Отправить измененный вариант?',
            message: 'Вы изменили домашнее задание. Хотите отправить ученику измененный вариант Д/З?',
            confirmText: 'Отправить',
            cancelText: 'Не отправлять',
            icon: '📤',
            danger: false
          });
          if (wantSend) {
            const students = await dbGetAll('students');
            const st = students.find(s => s.id === ctxCopy.studentId);
            const subjInfo = st ? getStudentSubjectInfo(st, ctxCopy.subjectId) : null;
            const subjPart = subjInfo?.subject ? ` по предмету «${subjInfo.subject}»` : '';
            const msg = `Здравствуйте! Вот обновленный вариант Д/З${subjPart}:\n${hwVal}`;
            await sendReminderWithText(ctxCopy.studentId, msg);
          }
        }, 120);
      }
    }

    async function triggerLessonReminder(studentId, dateISO, timeStr, subjectId = '') {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      if (!st) return;

      const subjInfo = getStudentSubjectInfo(st, subjectId);
      const [y, m, d] = dateISO.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d);
      const todayISO = formatDateISO(new Date());
      const tomorrowObj = new Date();
      tomorrowObj.setDate(tomorrowObj.getDate() + 1);
      const tomorrowISO = formatDateISO(tomorrowObj);

      const dStr = dateObj.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
      let dayLabel = dStr;
      if (dateISO === todayISO) dayLabel = `сегодня (${dStr})`;
      else if (dateISO === tomorrowISO) dayLabel = `завтра (${dStr})`;

      const subjPart = subjInfo && subjInfo.subject ? ` по предмету «${subjInfo.subject}»` : '';
      const text = `Здравствуйте! Напоминаю о нашем занятии${subjPart} ${dayLabel} в ${timeStr}. До встречи!`;

      await sendReminderWithText(studentId, text);
    }

    function getNextStudentLessonInfo(studentId, slots, lessons, now, subjectId = null, defaultSubjectId = '') {
      let bestDate = null;
      const nowTime = now.getTime();
      const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      const matchSubj = (itemSubjId) => {
        if (!subjectId) return true;
        const resolved = itemSubjId || defaultSubjectId;
        return resolved === subjectId;
      };

      lessons.forEach(l => {
        if (l.studentId !== studentId) return;
        if (l.status !== 'scheduled' && l.status !== 'rescheduled') return;
        if (!matchSubj(l.subjectId || '')) return;
        if (!l.date || !l.time) return;
        const [y, m, d] = l.date.split('-').map(Number);
        const [hh, mm] = l.time.split(':').map(Number);
        const dt = new Date(y, m - 1, d, hh || 0, mm || 0, 0);
        if (dt.getTime() >= nowTime - 15 * 60000) {
          if (!bestDate || dt < bestDate) bestDate = dt;
        }
      });

      const studentSlots = slots.filter(s => s.studentId === studentId && matchSubj(s.subjectId || ''));
      if (studentSlots.length > 0) {
        for (let offset = 0; offset < 14; offset++) {
          const checkDay = new Date(todayMidnight);
          checkDay.setDate(todayMidnight.getDate() + offset);
          const iso = formatDateISO(checkDay);
          const dow = checkDay.getDay();

          studentSlots.forEach(slot => {
            if (!isSlotActiveOnDate(slot, checkDay)) return;
            const overridden = lessons.some(l => l.slotId === slot.id && l.date === iso);
            if (overridden) return;
            const [hh, mm] = (slot.time || '00:00').split(':').map(Number);
            const dt = new Date(checkDay.getFullYear(), checkDay.getMonth(), checkDay.getDate(), hh || 0, mm || 0, 0);
            if (dt.getTime() >= nowTime - 15 * 60000) {
              if (!bestDate || dt < bestDate) bestDate = dt;
            }
          });
        }
      }

      if (!bestDate) return null;

      const diffMs = bestDate.getTime() - nowTime;
      const diffMins = Math.round(diffMs / 60000);
      const timeFormatted = `${String(bestDate.getHours()).padStart(2, '0')}:${String(bestDate.getMinutes()).padStart(2, '0')}`;
      const bestISO = formatDateISO(bestDate);
      const todayISO = formatDateISO(now);
      const tomorrowObj = new Date(todayMidnight);
      tomorrowObj.setDate(todayMidnight.getDate() + 1);
      const tomorrowISO = formatDateISO(tomorrowObj);

      let label = '';
      if (diffMins <= 0) {
        label = `Идёт сейчас (${timeFormatted})`;
      } else if (diffMins < 60) {
        label = `Через ${diffMins} мин (${timeFormatted})`;
      } else if (bestISO === todayISO) {
        label = `Сегодня в ${timeFormatted}`;
      } else if (bestISO === tomorrowISO) {
        label = `Завтра в ${timeFormatted}`;
      } else {
        const dStr = bestDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }).replace('.', '');
        label = `${dStr} в ${timeFormatted}`;
      }

      return { timestamp: bestDate.getTime(), label };
    }

    async function sendPaymentReminder(studentId, subjectId = '') {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      if (!st) return;

      const subjList = normalizeStudentSubjects(st);
      const targetSubj = subjectId
        ? (subjList.find(s => s.id === subjectId) || subjList[0])
        : (subjList.find(s => Number(s.balance || 0) <= 0) || subjList[0]);

      const bal = Number(targetSubj?.balance ?? st.balance ?? 0);
      const price = Number(targetSubj?.price ?? st.price ?? 0);
      const subjLabel = targetSubj && targetSubj.subject ? ` по предмету «${targetSubj.subject}»` : '';

      const debtLessons = bal < 0 ? Math.abs(bal) : 4;
      const sum = debtLessons * price;
      const text = bal < 0
        ? `Здравствуйте! Напоминаю об оплате прошедших занятий${subjLabel} (${st.name}): к оплате ${debtLessons} ур. × ${price.toLocaleString('ru-RU')} ₽ = ${sum.toLocaleString('ru-RU')} ₽. Спасибо!`
        : `Здравствуйте! У ${st.name} заканчиваются оплаченные занятия${subjLabel} (остаток: ${bal} ур.). Для продления абонемента на 4 урока сумма составит ${(4 * price).toLocaleString('ru-RU')} ₽. Спасибо!`;

      await sendReminderWithText(studentId, text);
    }

    function _legacyUnusedBlock(st, text) {
      const contact = (st.contact || '').trim();
      if (contact.startsWith('@') && contact.length > 1) {
        const username = contact.slice(1);
        const url = `https://t.me/${username}?text=${encodeURIComponent(text)}`;
        if (tg && tg.openTelegramLink) {
          tg.openTelegramLink(url);
        } else {
          window.open(url, '_blank');
        }
        showToast('Открываем диалог в Telegram...');
      } else {
        showToast('Шаблон напоминания скопирован в буфер!');
      }
    }

    async function renderStudents() {
      const [students, groups, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('groups'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      const listEl = document.getElementById('students-list');

      const newStudentLabelHtml = `<span style="display:inline-flex; align-items:center; gap:6px; color:var(--button-color); font-weight:700;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg> Новый ученик</span>`;
      const studentOptions = students.map(s => ({
        value: s.id,
        label: s.name
      }));
      const slotSelectOptions = [
        { value: '__new_student__', label: newStudentLabelHtml },
        ...studentOptions
      ];
      const curSlotStudent = document.getElementById('slot-student').value;
      const validSlotStudent = curSlotStudent === '__new_student__'
        ? '__new_student__'
        : (studentOptions.some(o => o.value === curSlotStudent)
          ? curSlotStudent
          : (studentOptions[0] ? studentOptions[0].value : '__new_student__'));
      renderCustomSelect('cs-slot-student', 'slot-student', slotSelectOptions, validSlotStudent, async (pickedStId) => {
        await setupInlineLessonStudentEditor('slot', pickedStId);
        captureLessonModalSnapshot('slot');
      });

      const extraSelectOptions = [
        { value: '__new_student__', label: newStudentLabelHtml },
        ...studentOptions
      ];
      const curExtraStudent = document.getElementById('extra-student').value;
      const validExtraStudent = curExtraStudent === '__new_student__'
        ? '__new_student__'
        : (studentOptions.some(o => o.value === curExtraStudent)
          ? curExtraStudent
          : (studentOptions[0] ? studentOptions[0].value : '__new_student__'));
      renderCustomSelect('cs-extra-student', 'extra-student', extraSelectOptions, validExtraStudent, async (pickedStId) => {
        await setupInlineLessonStudentEditor('extra', pickedStId);
        captureLessonModalSnapshot('extra');
      });

      if (students.length === 0) {
        listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--hint-color);">Список учеников пуст</div>`;
        return;
      }

      const now = new Date();
      let enriched = students.map(st => ({
        st,
        nextLesson: getNextStudentLessonInfo(st.id, slots, lessons, now)
      }));

      const shortDays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
      const studentMap = Object.fromEntries(students.map(s => [s.id, s]));
      const groupBucketsBySchedule = {};

      slots.forEach(sl => {
        const st = studentMap[sl.studentId];
        if (!st) return;
        const subjInfo = getStudentSubjectInfo(st, sl.subjectId || '');
        if (subjInfo.format !== 'group') return;

        const key = `${sl.dayOfWeek}__${sl.time}__${(subjInfo.subject || '').trim().toLowerCase()}`;
        if (!groupBucketsBySchedule[key]) {
          groupBucketsBySchedule[key] = {
            subjectName: (subjInfo.subject || '').trim() || 'Групповое занятие',
            duration: Number(subjInfo.duration || 60),
            dayOfWeek: Number(sl.dayOfWeek),
            time: sl.time,
            members: []
          };
        }
        if (!groupBucketsBySchedule[key].members.some(m => m.student.id === st.id && m.subjectInfo.id === subjInfo.id)) {
          groupBucketsBySchedule[key].members.push({ student: st, subjectInfo: subjInfo });
        }
      });

      const mergedGroupsMap = {};
      Object.values(groupBucketsBySchedule).forEach(bucket => {
        const memberSignature = bucket.members
          .map(m => `${m.student.id}:${m.subjectInfo.id}`)
          .sort()
          .join('|');
        const gKey = `${bucket.subjectName.toLowerCase()}__${memberSignature}`;
        if (!mergedGroupsMap[gKey]) {
          mergedGroupsMap[gKey] = {
            subjectName: bucket.subjectName,
            duration: bucket.duration,
            members: bucket.members,
            schedules: []
          };
        }
        mergedGroupsMap[gKey].schedules.push({
          dayOfWeek: bucket.dayOfWeek,
          time: bucket.time,
          endTime: getEndTime(bucket.time, bucket.duration)
        });
      });

      slots.forEach(sl => {
        const st = studentMap[sl.studentId];
        if (!st) return;
        const subjInfo = getStudentSubjectInfo(st, sl.subjectId || '');
        if (subjInfo.format !== 'group') return;
        const key = `${sl.dayOfWeek}__${sl.time}__${(subjInfo.subject || '').trim().toLowerCase()}`;
        const bucket = groupBucketsBySchedule[key];
        if (!bucket) return;
        const memberSignature = bucket.members.map(m => `${m.student.id}:${m.subjectInfo.id}`).sort().join('|');
        const gKey = `${bucket.subjectName.toLowerCase()}__${memberSignature}`;
        if (mergedGroupsMap[gKey]) {
          if (!mergedGroupsMap[gKey].slotIds) mergedGroupsMap[gKey].slotIds = [];
          if (!mergedGroupsMap[gKey].slotIds.includes(sl.id)) mergedGroupsMap[gKey].slotIds.push(sl.id);
        }
      });

      const groupList = Object.values(mergedGroupsMap);
      const todayIsoStr = formatDateISO(now);
      const scheduledSubjKeysSet = new Set();

      slots.forEach(sl => {
        const st = studentMap[sl.studentId];
        if (!st) return;
        const resolvedSubj = getStudentSubjectInfo(st, sl.subjectId || '');
        if (resolvedSubj?.id) {
          scheduledSubjKeysSet.add(`${st.id}__${resolvedSubj.id}`);
        }
      });

      lessons.forEach(l => {
        if ((l.status !== 'scheduled' && l.status !== 'rescheduled') || l.date < todayIsoStr) return;
        const st = studentMap[l.studentId];
        if (!st) return;
        const resolvedSubj = getStudentSubjectInfo(st, l.subjectId || '');
        if (resolvedSubj?.id) {
          scheduledSubjKeysSet.add(`${st.id}__${resolvedSubj.id}`);
        }
      });

      const getUnscheduledSubjects = (s) =>
        normalizeStudentSubjects(s).filter(sub => !scheduledSubjKeysSet.has(`${s.id}__${sub.id}`));
      const hasNoLessons = (s) => getUnscheduledSubjects(s).length > 0;
      const hasDebt = (s) => normalizeStudentSubjects(s).some(sub => Number(sub.balance ?? 0) < 0);

      const totalGroupsBadgeCount = groups.length + groupList.length;
      const debtorsCount = students.filter(hasDebt).length;
      const noLessonsCount = students.filter(hasNoLessons).length;
      const chipsEl = document.getElementById('students-filter-chips');
      if (chipsEl) {
        const labelsMap = {
          all: `Ученики (${students.length})`,
          groups: `Группы (${totalGroupsBadgeCount})`,
          debtors: `Должники (${debtorsCount})`,
          no_lessons: `Без графика (${noLessonsCount})`
        };
        chipsEl.querySelectorAll('.filter-chip').forEach(btn => {
          const key = btn.dataset.filter;
          if (labelsMap[key]) btn.textContent = labelsMap[key];
          btn.classList.toggle('active', key === studentsFilterMode);
        });
        requestAnimationFrame(() => updateFilterChipsOverflowState());
      }

      if (studentsFilterMode === 'groups') {
        const countBadgeEl = document.getElementById('students-search-count');
        let filteredSavedGroups = groups;
        let filteredGroups = groupList;
        if (studentsSearchQuery) {
          filteredSavedGroups = groups.filter(g => {
            const names = (g.members || []).map(m => m.name || '').join(' ');
            return `${g.subject || ''} ${names}`.toLowerCase().includes(studentsSearchQuery);
          });
          filteredGroups = groupList.filter(g => {
            const names = g.members.map(m => m.student.name).join(' ');
            return `${g.subjectName} ${names}`.toLowerCase().includes(studentsSearchQuery);
          });
          if (countBadgeEl) {
            countBadgeEl.textContent = String(filteredSavedGroups.length + filteredGroups.length);
            countBadgeEl.style.display = 'inline-block';
          }
        } else if (countBadgeEl) {
          countBadgeEl.style.display = 'none';
        }

        if (filteredSavedGroups.length === 0 && filteredGroups.length === 0) {
          listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--hint-color);">Активных мини-групп не найдено</div>`;
          return;
        }

        const savedGroupsHtml = filteredSavedGroups.map(grp => {
          const membersList = Array.isArray(grp.members) ? grp.members : [];
          const grpSlots = slots.filter(s => membersList.some(m => m.studentId === s.studentId && (m.subjectId || '') === (s.subjectId || '')));
          const uniqueScheds = [];
          grpSlots.forEach(sl => {
            const lbl = `${shortDays[sl.dayOfWeek]} ${sl.time}–${getEndTime(sl.time, grp.duration || 60)}`;
            if (!uniqueScheds.includes(lbl)) uniqueScheds.push(lbl);
          });
          const schedText = uniqueScheds.length > 0 ? uniqueScheds.join(' • ') : 'График не назначен';
          const lessonTotalRub = membersList.reduce((sum, m) => sum + Number(m.price || grp.price || 0), 0);

          const membersHtml = membersList.map(m => {
            const liveSt = studentMap[m.studentId];
            const liveSubj = liveSt ? getStudentSubjectInfo(liveSt, m.subjectId || '') : null;
            const bal = liveSubj ? Number(liveSubj.balance ?? 0) : Number(m.balance ?? 0);
            const priceFormatted = Number(m.price || grp.price || 0).toLocaleString('ru-RU');
            const mContacts = liveSt ? normalizeStudentContacts(liveSt) : [];
            const mContactsHtml = mContacts.length > 0
              ? `<div class="st-contacts-tags" style="margin-top:4px;">${mContacts.map((c, cIdx) => `<button type="button" class="st-contact-tag" onclick="event.stopPropagation(); openStudentDirectContact('${liveSt.id}', ${cIdx})" title="Связаться">${escapeHtml(c.value)}</button>`).join('')}</div>`
              : '';
            return `
              <div class="grp-overview-member" style="align-items:flex-start;">
                <div style="min-width:0; flex:1;">
                  <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:5px; cursor:pointer;" onclick="${liveSt ? `editStudent('${liveSt.id}')` : ''}">${svgIcon('user', 14)} ${escapeHtml(m.name || 'Ученик')}</div>
                  <div style="font-size:12px; color:var(--hint-color);">${priceFormatted} ₽ / занятие</div>
                  ${mContactsHtml}
                </div>
                ${liveSt && liveSubj ? `<div style="display:flex; align-items:center; flex-shrink:0; margin-top:2px;">${renderAgendaBalanceTopUpControl(liveSt.id, liveSubj.id, bal, Number(m.price || grp.price || 0))}</div>` : ''}
              </div>
            `;
          }).join('');

          return `
            <div class="grp-overview-card">
              <div class="grp-overview-head">
                <div>
                  <div class="card-title" style="cursor:pointer;" onclick="editGroup('${grp.id}')">${svgIcon('users', 16)} ${escapeHtml(grp.subject || 'Группа')}</div>
                  <div class="card-subtitle">Доход за урок: <b>${lessonTotalRub.toLocaleString('ru-RU')} ₽</b> • ${Number(grp.duration || 60)} мин</div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
                  <span class="status-pill" style="background:var(--button-soft); color:var(--button-color);">${membersList.length} уч.</span>
                  <div class="agenda-more-wrap">
                    <button type="button" class="agenda-more-btn" style="padding:5px 11px; font-size:12.5px;" onclick="toggleAgendaMoreMenu(event, this)">Ещё:</button>
                    <div class="agenda-more-menu" style="bottom:auto; top:calc(100% + 6px); min-width:155px;">
                      <button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); editGroup('${grp.id}')">${svgIcon('edit', 14)} Изменить</button>
                      <button type="button" class="agenda-more-item danger" onclick="closeAgendaMoreMenus(); deleteGroupById('${grp.id}')">${svgIcon('trash', 14)} Удалить</button>
                    </div>
                  </div>
                </div>
              </div>
              <div class="grp-overview-sched">${svgIcon('clock', 13)} ${escapeHtml(schedText)}</div>
              ${grp.note ? `<div style="font-size:12px; color:var(--hint-color); margin-bottom:8px;">Заметка: ${escapeHtml(grp.note)}</div>` : ''}
              <div>${membersHtml}</div>
              <button type="button" class="btn btn-soft-accent btn-sm" style="margin-top:8px;" onclick="scheduleSavedGroup('${grp.id}')">Поставить в расписание</button>
            </div>
          `;
        }).join('');

        listEl.innerHTML = savedGroupsHtml + filteredGroups.map(grp => {
          const getDayRank = (d) => (Number(d) === 0 ? 7 : Number(d));
          const sortedScheds = [...grp.schedules].sort((a, b) => getDayRank(a.dayOfWeek) - getDayRank(b.dayOfWeek) || a.time.localeCompare(b.time));
          const schedStr = sortedScheds.map(sc => `${shortDays[sc.dayOfWeek]} ${sc.time}–${sc.endTime}`).join(' • ');
          const lessonTotalRub = grp.members.reduce((sum, m) => sum + Number(m.subjectInfo.price || 0), 0);

          const groupNoteText = (grp.members.find(m => (m.subjectInfo.note || '').trim())?.subjectInfo.note || '').trim();
          const groupNoteHtml = groupNoteText
            ? `<div class="st-note-collapsible" style="margin-top:0; margin-bottom:10px;">${svgIcon('note', 13)}<span class="st-note-text">${escapeHtml(groupNoteText)}</span><button type="button" class="st-note-toggle-btn" style="display:none;" onclick="toggleStudentNoteExpand(event, this)">ещё ▾</button></div>`
            : '';

          const membersHtml = grp.members.map(({ student: mSt, subjectInfo: mSubj }) => {
            const bal = Number(mSubj.balance ?? 0);
            const priceFormatted = Number(mSubj.price || 0).toLocaleString('ru-RU');
            const mContacts = normalizeStudentContacts(mSt);
            const mContactsHtml = mContacts.length > 0
              ? `<div class="st-contacts-tags" style="margin-top:4px;">${mContacts.map((c, cIdx) => `<button type="button" class="st-contact-tag" onclick="event.stopPropagation(); openStudentDirectContact('${mSt.id}', ${cIdx})" title="Связаться">${escapeHtml(c.value)}</button>`).join('')}</div>`
              : '';
            const mNoteHtml = (mSt.note || '').trim()
              ? `<div class="st-note-collapsible is-subject-note">${svgIcon('note', 12)}<span class="st-note-text">${escapeHtml(mSt.note)}</span><button type="button" class="st-note-toggle-btn" style="display:none;" onclick="toggleStudentNoteExpand(event, this)">ещё ▾</button></div>`
              : '';
            return `
              <div class="grp-overview-member" style="align-items:flex-start;">
                <div style="min-width:0; flex:1;">
                  <div style="font-weight:700; font-size:14px; display:flex; align-items:center; gap:5px; cursor:pointer;" onclick="editStudent('${mSt.id}')">${svgIcon('user', 14)} ${escapeHtml(mSt.name)}</div>
                  <div style="font-size:12px; color:var(--hint-color);">${priceFormatted} ₽ / занятие</div>
                  ${mContactsHtml}
                  ${mNoteHtml}
                </div>
                <div style="display:flex; align-items:center; flex-shrink:0; margin-top:2px;">
                  ${renderAgendaBalanceTopUpControl(mSt.id, mSubj.id, bal, Number(mSubj.price || 0))}
                </div>
              </div>
            `;
          }).join('');

          const groupSlotIdsJson = escapeHtml(JSON.stringify(grp.slotIds || []));
          return `
            <div class="grp-overview-card">
              <div class="grp-overview-head">
                <div>
                  <div class="card-title">${svgIcon('users', 16)} ${escapeHtml(grp.subjectName)}</div>
                  <div class="card-subtitle">Доход за урок: <b>${lessonTotalRub.toLocaleString('ru-RU')} ₽</b></div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;">
                  <span class="status-pill" style="background:var(--button-soft); color:var(--button-color);">${grp.members.length} уч.</span>
                  <div class="agenda-more-wrap">
                    <button type="button" class="agenda-more-btn" style="padding:5px 11px; font-size:12.5px;" onclick="toggleAgendaMoreMenu(event, this)">Ещё:</button>
                    <div class="agenda-more-menu" style="bottom:auto; top:calc(100% + 6px); min-width:155px;">
                      <button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); openEditGroupFromStudentsTab('${groupSlotIdsJson}')">${svgIcon('edit', 14)} Изменить</button>
                      <button type="button" class="agenda-more-item danger" onclick="closeAgendaMoreMenus(); deleteGroupSlots('${groupSlotIdsJson}', this)">${svgIcon('trash', 14)} Удалить</button>
                    </div>
                  </div>
                </div>
              </div>
              <div class="grp-overview-sched">${svgIcon('clock', 13)} ${schedStr}</div>
              ${groupNoteHtml}
              <div>${membersHtml}</div>
            </div>
          `;
        }).join('');
        requestAnimationFrame(() => refreshCollapsibleNotesVisibility());
        return;
      }

      if (studentsFilterMode === 'debtors') {
        enriched = enriched.filter(item => hasDebt(item.st));
      } else if (studentsFilterMode === 'no_lessons') {
        enriched = enriched.filter(item => hasNoLessons(item.st));
      }

      const countBadge = document.getElementById('students-search-count');
      if (studentsSearchQuery) {
        enriched = enriched.filter(({ st }) => {
          const haystack = `${st.name} ${st.subject || ''} ${st.note || ''}`.toLowerCase();
          return haystack.includes(studentsSearchQuery);
        });
        if (countBadge) {
          countBadge.textContent = String(enriched.length);
          countBadge.style.display = 'inline-block';
        }
      } else if (countBadge) {
        countBadge.style.display = 'none';
      }

      enriched.sort((a, b) => {
        if (a.nextLesson && b.nextLesson) return a.nextLesson.timestamp - b.nextLesson.timestamp;
        if (a.nextLesson && !b.nextLesson) return -1;
        if (!a.nextLesson && b.nextLesson) return 1;
        return a.st.name.localeCompare(b.st.name, 'ru');
      });

      if (enriched.length === 0) {
        listEl.innerHTML = `<div class="card" style="text-align:center; color:var(--hint-color);">По выбранному фильтру или запросу ученики не найдены</div>`;
        return;
      }

      listEl.innerHTML = enriched.map(({ st }) => {
        const noteHtml = st.note
          ? `<div class="st-note-collapsible">${svgIcon('note', 13)}<span class="st-note-text">${escapeHtml(st.note)}</span><button type="button" class="st-note-toggle-btn" style="display:none;" onclick="toggleStudentNoteExpand(event, this)">ещё ▾</button></div>`
          : '';

        const contacts = normalizeStudentContacts(st);
        const contactsTagsHtml = contacts.length > 0
          ? `<div class="st-contacts-tags">${contacts.map((c, cIdx) => {
              return `<button type="button" class="st-contact-tag" onclick="openStudentDirectContact('${st.id}', ${cIdx})" title="Связаться">${escapeHtml(c.value)}</button>`;
            }).join('')}</div>`
          : '';

        const allSubjs = normalizeStudentSubjects(st);
        const defaultSubjId = allSubjs[0]?.id || '';
        const subjList = studentsFilterMode === 'no_lessons'
          ? getUnscheduledSubjects(st)
          : allSubjs;
        const subjectsHtml = subjList.map((subjItem, idx) => {
          const rawSubjTitle = (subjItem.subject || '').trim() || (subjList.length > 1 ? `Предмет ${idx + 1}` : 'Занятия');
          const subjTitle = escapeHtml(rawSubjTitle);
          const formatTag = subjItem.format === 'group'
            ? `<span class="format-pill">${svgIcon('users', 12)} Группа</span>`
            : `<span class="format-pill">${svgIcon('user', 12)} Индив.</span>`;
          const duration = Number(subjItem.duration || 60);
          const priceFormatted = Number(subjItem.price || 0).toLocaleString('ru-RU');
          const itemBalance = Number(subjItem.balance ?? 0);
          const subjNextInfo = getNextStudentLessonInfo(st.id, slots, lessons, now, subjItem.id, defaultSubjId);
          const subjNextHtml = subjNextInfo
            ? `<div class="st-subject-next">ближ. дата: ${subjNextInfo.label}</div>`
            : '';

          const subjNoteHtml = subjItem.note
            ? `<div class="st-note-collapsible is-subject-note">${svgIcon('note', 12)}<span class="st-note-text">${escapeHtml(subjItem.note)}</span><button type="button" class="st-note-toggle-btn" style="display:none;" onclick="toggleStudentNoteExpand(event, this)">ещё ▾</button></div>`
            : '';

          return `
            <div class="st-subject-card">
              <div class="st-subject-info">
                <div class="st-subject-name">${svgIcon('book', 13)} ${subjTitle} ${formatTag}</div>
                <div class="st-subject-meta">${duration} мин • ${priceFormatted} ₽/ур.</div>
                ${subjNoteHtml}
                ${subjNextHtml}
              </div>
              <div class="st-subject-actions">
                ${renderAgendaBalanceTopUpControl(st.id, subjItem.id, itemBalance, Number(subjItem.price || 0))}
              </div>
            </div>
          `;
        }).join('');

        const debtFooterHtml = hasDebt(st)
          ? `
            <div class="st-card-footer">
              <button type="button" class="btn btn-sm btn-amber" style="width:100%;" onclick="triggerPaymentReminder('${st.id}')">${svgIcon('card', 14)} Напомнить об оплате</button>
            </div>
          `
          : '';

        return `
          <div class="card" style="padding:12px;">
            <div class="st-card-top">
              <div class="st-card-left">
                <div class="card-title st-title-row" onclick="editStudent('${st.id}')">
                  <span class="st-title-left"><span>${escapeHtml(st.name)}</span></span>
                </div>
                ${contactsTagsHtml}
                ${noteHtml}
              </div>
              <div class="st-card-right">
                <div class="agenda-more-wrap">
                  <button type="button" class="agenda-more-btn" style="padding:5px 11px; font-size:12.5px;" onclick="toggleAgendaMoreMenu(event, this)">Ещё:</button>
                  <div class="agenda-more-menu" style="bottom:auto; top:calc(100% + 6px); min-width:155px;">
                    <button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); editStudent('${st.id}')">${svgIcon('edit', 14)} Изменить</button>
                    <button type="button" class="agenda-more-item danger" onclick="closeAgendaMoreMenus(); deleteStudentById('${st.id}')">${svgIcon('trash', 14)} Удалить</button>
                  </div>
                </div>
              </div>
            </div>
            <div class="st-subjects-list">
              ${subjectsHtml}
            </div>
            ${debtFooterHtml}
          </div>
        `;
      }).join('');

      requestAnimationFrame(() => refreshCollapsibleNotesVisibility());
    }

    function toggleStudentNoteExpand(event, btnEl) {
      if (event) event.stopPropagation();
      const wrap = btnEl?.closest('.st-note-collapsible');
      if (!wrap) return;
      const isExpanded = wrap.classList.toggle('expanded');
      btnEl.textContent = isExpanded ? 'свернуть ▴' : 'ещё ▾';
    }

    function refreshCollapsibleNotesVisibility() {
      document.querySelectorAll('.st-note-collapsible').forEach(wrap => {
        const textEl = wrap.querySelector('.st-note-text');
        const btnEl = wrap.querySelector('.st-note-toggle-btn');
        if (!textEl || !btnEl) return;

        if (wrap.classList.contains('expanded')) {
          btnEl.style.display = 'inline-block';
          btnEl.textContent = 'свернуть ▴';
          return;
        }

        const hasNewline = textEl.textContent.includes('\n');
        const isOverflowing = textEl.scrollWidth > textEl.clientWidth + 1;
        if (hasNewline || isOverflowing) {
          btnEl.style.display = 'inline-block';
          btnEl.textContent = 'ещё ▾';
        } else {
          btnEl.style.display = 'none';
        }
      });
    }

    window.addEventListener('resize', () => {
      refreshCollapsibleNotesVisibility();
    });

    // --- РЕДАКТОР И УПРАВЛЕНИЕ ГРУППАМИ ---
    function createEmptyGroupMember() {
      return {
        studentId: '',
        subjectId: '',
        name: '',
        contacts: [{ type: 'tg', value: '' }],
        note: '',
        balance: 0
      };
    }

    function renderGroupMemberContacts(contactsList) {
      const container = document.getElementById('grp-member-contacts-container');
      if (!container) return;
      container.innerHTML = '';
      const list = Array.isArray(contactsList) && contactsList.length > 0
        ? contactsList
        : [{ type: 'tg', value: '' }];

      const platformOptions = Object.entries(CONTACT_PLATFORMS).map(([key, info]) => ({
        value: key,
        label: `${info.icon} ${info.label}`
      }));

      list.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'contact-row';
        const csId = `cs-grp-contact-${Date.now()}-${idx}`;
        const hiddenId = `val-grp-contact-${Date.now()}-${idx}`;
        const ph = (CONTACT_PLATFORMS[item.type] || CONTACT_PLATFORMS.tg).placeholder;
        const delBtn = list.length > 1
          ? `<button type="button" class="contact-remove-btn" onclick="removeGroupMemberContactRow(${idx})" title="Удалить">✕</button>`
          : '';
        row.innerHTML = `
          <div class="contact-row-top">
            <input type="hidden" id="${hiddenId}" class="grp-contact-type-val" value="${item.type || 'tg'}" />
            <div class="custom-select" id="${csId}"></div>
            ${delBtn}
          </div>
          <input type="text" class="contact-value-input grp-contact-val-input" value="${escapeHtml(item.value || '')}" placeholder="${ph}" oninput="syncActiveGroupMemberToArray()" />
        `;
        container.appendChild(row);
        renderCustomSelect(csId, hiddenId, platformOptions, item.type || 'tg', (newType) => {
          const info = CONTACT_PLATFORMS[newType] || CONTACT_PLATFORMS.tg;
          const inp = row.querySelector('.grp-contact-val-input');
          if (inp) inp.placeholder = info.placeholder;
          syncActiveGroupMemberToArray();
        });
      });
    }

    function addGroupMemberContactRow() {
      syncActiveGroupMemberToArray();
      const member = groupEditorMembers[activeGroupMemberIdx];
      if (!member) return;
      member.contacts.push({ type: 'tg', value: '' });
      renderGroupMemberContacts(member.contacts);
    }

    function removeGroupMemberContactRow(idx) {
      syncActiveGroupMemberToArray();
      const member = groupEditorMembers[activeGroupMemberIdx];
      if (!member || member.contacts.length <= 1) return;
      member.contacts.splice(idx, 1);
      renderGroupMemberContacts(member.contacts);
    }

    function syncActiveGroupMemberToArray() {
      const member = groupEditorMembers[activeGroupMemberIdx];
      if (!member) return;
      const existingIdEl = document.getElementById('grp-member-existing-id');
      const nameEl = document.getElementById('grp-member-name');
      const noteEl = document.getElementById('grp-member-note');
      const balEl = document.getElementById('grp-member-balance');

      const contactRows = document.querySelectorAll('#grp-member-contacts-container .contact-row');
      const parsedContacts = [];
      contactRows.forEach(row => {
        const typeInp = row.querySelector('.grp-contact-type-val');
        const valInp = row.querySelector('.grp-contact-val-input');
        parsedContacts.push({
          type: typeInp ? typeInp.value : 'tg',
          value: valInp ? valInp.value.trim() : ''
        });
      });

      groupEditorMembers[activeGroupMemberIdx] = {
        ...member,
        studentId: existingIdEl ? existingIdEl.value : '',
        name: nameEl ? nameEl.value.trim() : '',
        contacts: parsedContacts.length > 0 ? parsedContacts : [{ type: 'tg', value: '' }],
        note: noteEl ? noteEl.value.trim() : '',
        balance: balEl && balEl.value !== '' ? Number(balEl.value) : 0
      };
      renderGroupMemberTabs();
    }

    function onGroupMemberFieldChange() {
      syncActiveGroupMemberToArray();
    }

    function renderGroupMemberTabs() {
      const bar = document.getElementById('group-members-tabs-bar');
      if (!bar) return;
      const tabsHtml = groupEditorMembers.map((m, idx) => {
        const label = (m.name || '').trim() || `Ученик ${idx + 1}`;
        const activeClass = idx === activeGroupMemberIdx ? 'active' : '';
        return `<button type="button" class="subject-tab-btn ${activeClass}" onclick="switchGroupMemberTab(${idx})">${escapeHtml(label)}</button>`;
      }).join('');
      bar.innerHTML = `${tabsHtml}<button type="button" class="subject-tab-add" onclick="addGroupMemberTab()">+ Ученик</button>`;

      const delBtn = document.getElementById('btn-remove-group-member-tab');
      if (delBtn) {
        delBtn.style.display = groupEditorMembers.length > 1 ? 'inline-flex' : 'none';
      }
    }

    async function loadActiveGroupMemberToForm() {
      const member = groupEditorMembers[activeGroupMemberIdx];
      if (!member) return;

      const students = await dbGetAll('students');
      const usedStudentIds = new Set(
        groupEditorMembers
          .filter((_, idx) => idx !== activeGroupMemberIdx)
          .map(m => m.studentId)
          .filter(Boolean)
      );
      const availableStudents = students.filter(s => !usedStudentIds.has(s.id));
      const studentOptions = [
        { value: '', label: 'Новый ученик (создать карточку)' },
        ...availableStudents.map(s => ({ value: s.id, label: s.name }))
      ];

      renderCustomSelect('cs-grp-member-existing', 'grp-member-existing-id', studentOptions, member.studentId || '', async (pickedId) => {
        if (!pickedId) {
          groupEditorMembers[activeGroupMemberIdx].studentId = '';
          groupEditorMembers[activeGroupMemberIdx].subjectId = '';
          renderGroupMemberTabs();
          return;
        }
        if (usedStudentIds.has(pickedId)) {
          showToast('Этот ученик уже добавлен в группу');
          return;
        }
        const st = students.find(s => s.id === pickedId);
        if (!st) return;
        const contacts = normalizeStudentContacts(st);
        groupEditorMembers[activeGroupMemberIdx] = {
          ...groupEditorMembers[activeGroupMemberIdx],
          studentId: st.id,
          subjectId: '',
          name: st.name || '',
          contacts: contacts.length > 0 ? contacts : [{ type: 'tg', value: '' }],
          note: st.note || '',
          balance: 0
        };
        await loadActiveGroupMemberToForm();
      });

      const nameEl = document.getElementById('grp-member-name');
      const noteEl = document.getElementById('grp-member-note');
      const balEl = document.getElementById('grp-member-balance');

      if (nameEl) {
        nameEl.value = member.name || '';
        autoResizeTextarea(nameEl);
      }
      if (noteEl) {
        noteEl.value = member.note || '';
        autoResizeTextarea(noteEl);
      }
      if (balEl) balEl.value = member.balance ?? 0;

      renderGroupMemberContacts(member.contacts);
      renderGroupMemberTabs();
    }

    async function switchGroupMemberTab(idx) {
      if (idx === activeGroupMemberIdx || !groupEditorMembers[idx]) return;
      syncActiveGroupMemberToArray();
      activeGroupMemberIdx = idx;
      await loadActiveGroupMemberToForm();
    }

    async function addGroupMemberTab() {
      syncActiveGroupMemberToArray();
      groupEditorMembers.push(createEmptyGroupMember());
      activeGroupMemberIdx = groupEditorMembers.length - 1;
      await loadActiveGroupMemberToForm();
    }

    async function removeActiveGroupMemberTab() {
      if (groupEditorMembers.length <= 1) return;
      syncActiveGroupMemberToArray();
      const cur = groupEditorMembers[activeGroupMemberIdx];
      const hasContacts = (cur.contacts || []).some(c => (c.value || '').trim().length > 0);
      const isEmptyDraft = !(cur.name || '').trim()
        && !(cur.note || '').trim()
        && !cur.studentId
        && !hasContacts
        && Number(cur.balance || 0) === 0;

      if (!isEmptyDraft) {
        const titleName = (cur.name || '').trim() || `Ученик ${activeGroupMemberIdx + 1}`;
        const ok = await showConfirmDialog({
          title: 'Удалить ученика из группы?',
          message: `Участник «${titleName}» будет удалён из состава этой группы.`,
          confirmText: 'Удалить',
          icon: svgIcon('user', 24)
        });
        if (!ok) return;
      }

      groupEditorMembers.splice(activeGroupMemberIdx, 1);
      activeGroupMemberIdx = Math.max(0, activeGroupMemberIdx - 1);
      await loadActiveGroupMemberToForm();
      showToast('Ученик убран из группы');
    }

    let groupInitialSnapshot = '';

    function getGroupModalSnapshot() {
      syncActiveGroupMemberToArray();
      return JSON.stringify({
        subject: (document.getElementById('grp-subject')?.value || '').trim(),
        price: (document.getElementById('grp-price')?.value || '').trim(),
        duration: Number(document.getElementById('grp-duration')?.value || 60),
        note: (document.getElementById('grp-subject-note')?.value || '').trim(),
        members: groupEditorMembers
      });
    }

    async function requestCloseGroupModal() {
      if (getGroupModalSnapshot() !== groupInitialSnapshot) {
        activeUnsavedContext = 'group';
        const titleEl = document.getElementById('unsaved-dialog-title');
        const msgEl = document.getElementById('unsaved-dialog-msg');
        if (titleEl) titleEl.textContent = 'Закрыть без сохранения?';
        if (msgEl) msgEl.textContent = 'Вы изменили данные группы. Сохранить изменения перед выходом?';
        openModal('modal-unsaved');
        return;
      }
      closeModal('modal-group');
    }

    function setGroupDurationValue(mins) {
      const val = Math.max(15, Number(mins) || 60);
      const hid = document.getElementById('grp-duration');
      if (hid) hid.value = String(val);
      const disp = document.getElementById('grp-duration-current-display');
      if (disp) disp.textContent = `${val} мин`;
    }

    function syncGroupDurationFromWheel() {
      const hCol = document.getElementById('grp-dur-wheel-hours');
      const mCol = document.getElementById('grp-dur-wheel-minutes');
      if (!hCol || !mCol) return 60;
      const hIdx = Math.max(0, Math.min(6, Math.round(hCol.scrollTop / 40)));
      const mIdx = Math.max(0, Math.min(11, Math.round(mCol.scrollTop / 40)));
      hCol.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === hIdx));
      mCol.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === mIdx));
      const total = Math.max(15, hIdx * 60 + mIdx * 5);
      const banner = document.getElementById('grp-custom-duration-display');
      if (banner) {
        const hPart = hIdx > 0 ? `${hIdx} ч ` : '';
        banner.textContent = `${hPart}${String(mIdx * 5).padStart(2, '0')} мин (${total} мин)`;
      }
      return total;
    }

    function initGroupDurationWheel() {
      const hCol = document.getElementById('grp-dur-wheel-hours');
      const mCol = document.getElementById('grp-dur-wheel-minutes');
      if (!hCol || !mCol) return;
      if (!hCol.dataset.ready) {
        let hHtml = '';
        for (let h = 0; h <= 6; h++) {
          hHtml += `<div class="wheel-item" onclick="scrollWheelTo('grp-dur-wheel-hours', ${h})">${h}</div>`;
        }
        hCol.innerHTML = hHtml;

        let mHtml = '';
        for (let m = 0; m < 60; m += 5) {
          mHtml += `<div class="wheel-item" onclick="scrollWheelTo('grp-dur-wheel-minutes', ${m / 5})">${String(m).padStart(2, '0')}</div>`;
        }
        mCol.innerHTML = mHtml;

        hCol.addEventListener('scroll', syncGroupDurationFromWheel, { passive: true });
        mCol.addEventListener('scroll', syncGroupDurationFromWheel, { passive: true });
        bindSingleStepWheel(hCol, 6);
        bindSingleStepWheel(mCol, 11);
        hCol.dataset.ready = '1';
      }
      const cur = Number(document.getElementById('grp-duration')?.value || 60);
      const h = Math.min(6, Math.floor(cur / 60));
      const mIdx = Math.min(11, Math.round((cur % 60) / 5));
      requestAnimationFrame(() => {
        scrollWheelTo('grp-dur-wheel-hours', h, false);
        scrollWheelTo('grp-dur-wheel-minutes', mIdx, false);
        syncGroupDurationFromWheel();
      });
    }

    function toggleGroupDurationWheelBox() {
      const box = document.getElementById('grp-custom-duration-box');
      if (!box) return;
      const opening = !box.classList.contains('open');
      box.classList.toggle('open', opening);
      if (opening) initGroupDurationWheel();
    }

    function confirmGroupDurationSelection(saveToTpl) {
      const total = syncGroupDurationFromWheel();
      setGroupDurationValue(total);
      document.getElementById('grp-custom-duration-box')?.classList.remove('open');
      if (saveToTpl) {
        if (!PRESET_DURATIONS.includes(String(total))) {
          const list = getUserDurationTemplates();
          if (!list.includes(total)) {
            list.push(total);
            setUserDurationTemplates(list);
          }
        }
        showToast(`Длительность ${total} мин сохранена в шаблон`);
      } else {
        showToast(`Длительность: ${total} мин`);
      }
    }

    async function handleAddGroupClick() {
      editingGroupId = null;
      document.getElementById('grp-id').value = '';
      document.getElementById('group-modal-title').textContent = 'Новая группа';
      document.getElementById('grp-subject').value = '';
      document.getElementById('grp-price').value = '';
      setGroupDurationValue(60);
      document.getElementById('grp-subject-note').value = '';
      document.getElementById('grp-custom-duration-box')?.classList.remove('open');

      groupEditorMembers = [createEmptyGroupMember(), createEmptyGroupMember()];
      activeGroupMemberIdx = 0;
      await loadActiveGroupMemberToForm();
      updateGroupTemplateButtonsState();
      groupInitialSnapshot = getGroupModalSnapshot();
      openModal('modal-group');
    }

    async function editGroup(groupId) {
      const [groups, students] = await Promise.all([
        dbGetAll('groups'),
        dbGetAll('students')
      ]);
      const grp = groups.find(g => g.id === groupId);
      if (!grp) return;

      editingGroupId = grp.id;
      document.getElementById('grp-id').value = grp.id;
      document.getElementById('group-modal-title').textContent = 'Редактировать группу';
      document.getElementById('grp-subject').value = grp.subject || '';
      document.getElementById('grp-price').value = grp.price || '';
      setGroupDurationValue(grp.duration || 60);
      document.getElementById('grp-subject-note').value = grp.note || '';
      document.getElementById('grp-custom-duration-box')?.classList.remove('open');

      groupEditorMembers = (grp.members || []).map(m => {
        const liveSt = students.find(s => s.id === m.studentId);
        const liveSubj = liveSt ? getStudentSubjectInfo(liveSt, m.subjectId || '') : null;
        return {
          studentId: m.studentId || '',
          subjectId: m.subjectId || '',
          name: liveSt ? liveSt.name : (m.name || ''),
          contacts: liveSt ? normalizeStudentContacts(liveSt) : (m.contacts || [{ type: 'tg', value: '' }]),
          note: liveSt ? (liveSt.note || '') : (m.note || ''),
          balance: liveSubj ? Number(liveSubj.balance ?? 0) : Number(m.balance ?? 0)
        };
      });

      if (groupEditorMembers.length === 0) {
        groupEditorMembers = [createEmptyGroupMember()];
      }
      activeGroupMemberIdx = 0;
      await loadActiveGroupMemberToForm();
      updateGroupTemplateButtonsState();
      groupInitialSnapshot = getGroupModalSnapshot();
      openModal('modal-group');
    }

    function updateGroupTemplateButtonsState() {
      const subjVal = (document.getElementById('grp-subject')?.value || '').trim();
      const priceVal = Number(document.getElementById('grp-price')?.value || 0);
      const durVal = Number(document.getElementById('grp-duration')?.value || 60);
      const noteVal = (document.getElementById('grp-subject-note')?.value || '').trim();

      const fullPresets = getFullSubjectPresets();

      const subjBtn = document.getElementById('btn-save-grp-subject-tpl');
      if (subjBtn) {
        const inUserSubjs = getUserSubjectTemplates().some(s => String(s).toLowerCase() === subjVal.toLowerCase());
        const inFullPresets = fullPresets.some(p => String(p.subject || '').toLowerCase() === subjVal.toLowerCase());
        const isSaved = subjVal.length > 0 && (inUserSubjs || inFullPresets);
        subjBtn.textContent = isSaved ? '✓ Выбрано' : '+ В шаблон';
        subjBtn.classList.toggle('saved', isSaved);
      }

      const priceBtn = document.getElementById('btn-save-grp-price-tpl');
      if (priceBtn) {
        const inUserPrices = getUserPriceTemplates().map(Number).includes(priceVal);
        const inFullPresets = fullPresets.some(p => Number(p.price) === priceVal);
        const isSaved = priceVal > 0 && (inUserPrices || inFullPresets);
        priceBtn.textContent = isSaved ? '✓ Выбрано' : '+ В шаблон';
        priceBtn.classList.toggle('saved', isSaved);
      }

      const fullBtn = document.getElementById('btn-save-grp-full-preset');
      if (fullBtn) {
        const isFullSaved = subjVal.length > 0 && priceVal > 0 && getFullSubjectPresets().some(
          p => (p.subject || '').toLowerCase() === subjVal.toLowerCase()
            && (p.format || 'group') === 'group'
            && Number(p.price) === priceVal
            && Number(p.duration) === durVal
            && (p.note || '').trim() === noteVal
        );
        fullBtn.innerHTML = isFullSaved
          ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Сохранено в шаблон`
          : `${svgIcon('save', 14)} Сохранить предмет в шаблон`;
        fullBtn.style.background = isFullSaved ? 'var(--success-soft)' : '';
        fullBtn.style.color = isFullSaved ? 'var(--success-color)' : '';
        fullBtn.style.border = isFullSaved ? '1px solid var(--success-color)' : '';
      }
    }

    function saveGroupSubjectAsTemplate() {
      const val = document.getElementById('grp-subject')?.value.trim();
      if (!val) {
        showToast('Сначала введите название предмета');
        return;
      }
      const list = getUserSubjectTemplates();
      if (!list.some(item => item.toLowerCase() === val.toLowerCase())) {
        list.unshift(val);
        setUserSubjectTemplates(list);
      }
      updateGroupTemplateButtonsState();
      showToast(`Предмет «${val}» сохранён в шаблон`);
    }

    function saveGroupPriceAsTemplate() {
      const val = Number(document.getElementById('grp-price')?.value || 0);
      if (val <= 0) {
        showToast('Сначала укажите стоимость');
        return;
      }
      const list = getUserPriceTemplates();
      if (!list.includes(val)) {
        list.push(val);
        setUserPriceTemplates(list);
      }
      updateGroupTemplateButtonsState();
      showToast(`Стоимость ${val} ₽ сохранена в шаблон`);
    }

    function saveFullGroupSubjectPreset() {
      const subject = document.getElementById('grp-subject')?.value.trim();
      const price = Number(document.getElementById('grp-price')?.value || 0);
      const duration = Number(document.getElementById('grp-duration')?.value || 60);
      const note = document.getElementById('grp-subject-note')?.value.trim() || '';
      if (!subject) {
        showToast('Укажите название предмета');
        return;
      }
      if (!price || price <= 0) {
        showToast('Укажите стоимость занятия');
        return;
      }
      const presets = getFullSubjectPresets();
      const exists = presets.some(
        p => (p.subject || '').toLowerCase() === subject.toLowerCase() && (p.format || 'group') === 'group' && Number(p.price) === price && Number(p.duration) === duration && (p.note || '').trim() === note
      );
      if (exists) {
        showToast('Такой шаблон предмета уже сохранён');
        return;
      }
      presets.push({ subject, format: 'group', price, duration, note });
      setFullSubjectPresets(presets);
      updateGroupTemplateButtonsState();
      showToast(`Шаблон «${subject}» сохранён`);
    }

    function toggleGroupPresetTemplateMenu(event) {
      event.stopPropagation();
      const dd = document.getElementById('grp-preset-tpl-dropdown');
      const menu = document.getElementById('grp-preset-tpl-menu');
      if (!dd || !menu) return;
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (wasOpen) return;

      const presets = getFullSubjectPresets();
      if (presets.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Пока нет сохранённых шаблонов предмета.<br>Заполните поля ниже и нажмите «Сохранить предмет в шаблон».</div>`;
      } else {
        menu.innerHTML = presets.map((p, idx) => {
          const fmtIcon = p.format === 'group' ? svgIcon('users', 14) : svgIcon('user', 14);
          const priceTxt = Number(p.price || 0).toLocaleString('ru-RU');
          const durTxt = Number(p.duration || 60);
          const notePreview = (p.note || '').trim() ? ` • ${escapeHtml(p.note.trim())}` : '';
          return `
            <div class="subject-tpl-item" onclick="applyGroupFullPreset(${idx})">
              <div style="min-width:0; flex:1;">
                <div style="font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:flex; align-items:center; gap:6px;"><span style="color:var(--button-color); display:inline-flex;">${fmtIcon}</span><span>${escapeHtml(p.subject)}</span></div>
                <div style="font-size:11px; color:var(--hint-color); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${priceTxt} ₽ • ${durTxt} мин${notePreview}</div>
              </div>
              <button type="button" class="subject-tpl-del" onclick="event.stopPropagation(); deleteFullSubjectPreset(event, ${idx}); document.getElementById('grp-preset-tpl-dropdown').classList.remove('open');" title="Удалить шаблон">✕</button>
            </div>
          `;
        }).join('');
      }
      dd.classList.add('open');
    }

    function applyGroupFullPreset(idx) {
      document.getElementById('grp-preset-tpl-dropdown')?.classList.remove('open');
      const p = getFullSubjectPresets()[idx];
      if (!p) return;
      const subjEl = document.getElementById('grp-subject');
      const priceEl = document.getElementById('grp-price');
      const noteEl = document.getElementById('grp-subject-note');
      if (subjEl) {
        subjEl.value = p.subject || '';
        autoResizeTextarea(subjEl);
      }
      if (priceEl && p.price) priceEl.value = p.price;
      setGroupDurationValue(p.duration || 60);
      if (noteEl) {
        noteEl.value = p.note || '';
        autoResizeTextarea(noteEl);
      }
      updateGroupTemplateButtonsState();
      showToast(`Применён шаблон «${p.subject}»`);
    }

    function deleteGroupSubjectTemplate(event, idx) {
      event.stopPropagation();
      const list = getUserSubjectTemplates();
      const removed = list[idx];
      list.splice(idx, 1);
      setUserSubjectTemplates(list);
      document.getElementById('grp-subject-tpl-dropdown')?.classList.remove('open');
      updateGroupTemplateButtonsState();
      if (removed) showToast(`Шаблон «${removed}» удалён`);
    }

    function deleteGroupPriceTemplate(event, idx) {
      event.stopPropagation();
      const list = getUserPriceTemplates();
      const removed = list[idx];
      list.splice(idx, 1);
      setUserPriceTemplates(list);
      document.getElementById('grp-price-tpl-dropdown')?.classList.remove('open');
      updateGroupTemplateButtonsState();
      if (removed !== undefined) showToast(`Шаблон ${removed} ₽ удалён`);
    }

    function deleteGroupDurationTemplate(event, mins) {
      event.stopPropagation();
      const list = getUserDurationTemplates().filter(v => v !== mins);
      setUserDurationTemplates(list);
      document.getElementById('grp-duration-tpl-dropdown')?.classList.remove('open');
      updateGroupTemplateButtonsState();
      showToast(`Шаблон ${mins} мин удалён`);
    }

    function toggleGroupSubjectTemplateMenu(event) {
      event.stopPropagation();
      const dd = document.getElementById('grp-subject-tpl-dropdown');
      const menu = document.getElementById('grp-subject-tpl-menu');
      if (!dd || !menu) return;
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (wasOpen) return;

      const list = getUserSubjectTemplates();
      if (list.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Нет сохранённых предметов</div>`;
      } else {
        menu.innerHTML = list.map((s, idx) => `
          <div class="subject-tpl-item" onclick="document.getElementById('grp-subject').value='${escapeHtml(s)}'; autoResizeTextarea(document.getElementById('grp-subject')); document.getElementById('grp-subject-tpl-dropdown').classList.remove('open'); updateGroupTemplateButtonsState();">
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(s)}</span>
            <button type="button" class="subject-tpl-del" onclick="deleteGroupSubjectTemplate(event, ${idx})" title="Удалить шаблон">✕</button>
          </div>
        `).join('');
      }
      dd.classList.add('open');
    }

    function toggleGroupPriceTemplateMenu(event) {
      event.stopPropagation();
      const dd = document.getElementById('grp-price-tpl-dropdown');
      const menu = document.getElementById('grp-price-tpl-menu');
      if (!dd || !menu) return;
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (wasOpen) return;

      const list = getUserPriceTemplates();
      if (list.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Нет сохранённых цен</div>`;
      } else {
        menu.innerHTML = list.map((pr, idx) => `
          <div class="subject-tpl-item" onclick="document.getElementById('grp-price').value='${pr}'; document.getElementById('grp-price-tpl-dropdown').classList.remove('open'); updateGroupTemplateButtonsState();">
            <span>${Number(pr).toLocaleString('ru-RU')} ₽</span>
            <button type="button" class="subject-tpl-del" onclick="deleteGroupPriceTemplate(event, ${idx})" title="Удалить шаблон">✕</button>
          </div>
        `).join('');
      }
      dd.classList.add('open');
    }

    function toggleGroupDurationTemplateMenu(event) {
      event.stopPropagation();
      const dd = document.getElementById('grp-duration-tpl-dropdown');
      const menu = document.getElementById('grp-duration-tpl-menu');
      if (!dd || !menu) return;
      const wasOpen = dd.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (wasOpen) return;

      const userDurs = getUserDurationTemplates();
      const list = Array.from(new Set([30, 45, 60, 90, 120, ...userDurs])).sort((a, b) => a - b);
      menu.innerHTML = list.map(mins => {
        const isCustom = !PRESET_DURATIONS.includes(String(mins));
        const delBtn = isCustom
          ? `<button type="button" class="subject-tpl-del" onclick="deleteGroupDurationTemplate(event, ${mins})" title="Удалить шаблон">✕</button>`
          : '';
        return `
          <div class="subject-tpl-item" onclick="setGroupDurationValue(${mins}); document.getElementById('grp-duration-tpl-dropdown').classList.remove('open');">
            <span>${formatDurationOptionLabel(mins, isCustom)}</span>
            ${delBtn}
          </div>
        `;
      }).join('');
      dd.classList.add('open');
    }

    async function saveGroupEditor(silent = false) {
      syncActiveGroupMemberToArray();
      const subject = document.getElementById('grp-subject').value.trim();
      const price = Number(document.getElementById('grp-price').value || 0);
      const duration = Number(document.getElementById('grp-duration').value || 60);
      const subjNote = document.getElementById('grp-subject-note').value.trim();

      if (!subject) {
        showToast('Укажите название предмета группы');
        return null;
      }
      if (price <= 0) {
        showToast('Укажите стоимость занятия');
        return null;
      }

      const validMembers = groupEditorMembers.filter(m => (m.name || '').trim().length > 0);
      if (validMembers.length === 0) {
        showToast('Добавьте хотя бы одного ученика в группу');
        return null;
      }

      const seenIds = new Set();
      const seenNames = new Set();
      for (const m of validMembers) {
        const normName = m.name.trim().toLowerCase();
        if ((m.studentId && seenIds.has(m.studentId)) || seenNames.has(normName)) {
          showToast(`Ученик «${m.name.trim()}» добавлен в группу дважды`);
          return null;
        }
        if (m.studentId) seenIds.add(m.studentId);
        seenNames.add(normName);
      }

      const allStudents = await dbGetAll('students');
      const savedMembers = [];

      for (let i = 0; i < validMembers.length; i++) {
        const m = validMembers[i];
        const cleanContacts = (m.contacts || []).filter(c => (c.value || '').trim().length > 0);
        let stRecord = m.studentId ? allStudents.find(s => s.id === m.studentId) : null;
        let subjId = m.subjectId || `subj_grp_${Date.now()}_${i}`;

        if (stRecord) {
          const existingSubjects = normalizeStudentSubjects(stRecord);
          const subjIdx = existingSubjects.findIndex(s => s.id === subjId || (s.format === 'group' && s.subject.toLowerCase() === subject.toLowerCase()));
          if (subjIdx >= 0) {
            subjId = existingSubjects[subjIdx].id;
            existingSubjects[subjIdx] = {
              ...existingSubjects[subjIdx],
              subject,
              format: 'group',
              price,
              duration,
              balance: Number(m.balance ?? 0),
              note: subjNote
            };
          } else {
            existingSubjects.push({
              id: subjId,
              subject,
              format: 'group',
              price,
              duration,
              balance: Number(m.balance ?? 0),
              note: subjNote
            });
          }
          stRecord.name = m.name.trim();
          stRecord.contacts = cleanContacts;
          stRecord.contact = cleanContacts[0] ? cleanContacts[0].value : '';
          stRecord.note = m.note || stRecord.note || '';
          stRecord.subjects = existingSubjects;
          await dbPut('students', stRecord);
        } else {
          const newStId = 'st_' + Date.now() + '_' + i;
          stRecord = {
            id: newStId,
            name: m.name.trim(),
            subject,
            format: 'group',
            price,
            duration,
            balance: Number(m.balance ?? 0),
            contacts: cleanContacts,
            contact: cleanContacts[0] ? cleanContacts[0].value : '',
            note: m.note || '',
            subjects: [{
              id: subjId,
              subject,
              format: 'group',
              price,
              duration,
              balance: Number(m.balance ?? 0),
              note: subjNote
            }]
          };
          await dbPut('students', stRecord);
        }

        savedMembers.push({
          studentId: stRecord.id,
          subjectId: subjId,
          name: stRecord.name,
          price,
          balance: Number(m.balance ?? 0)
        });
      }

      const groupId = document.getElementById('grp-id').value || ('grp_' + Date.now());
      const groupObj = {
        id: groupId,
        subject,
        price,
        duration,
        note: subjNote,
        members: savedMembers
      };

      await dbPut('groups', groupObj);
      closeModal('modal-group');
      if (!silent) showToast('Группа сохранена');
      await renderAll();
      return groupObj;
    }

    async function promptGroupScheduleType() {
      const savedGroup = await saveGroupEditor(true);
      if (!savedGroup) return;
      pendingGroupScheduleSetup = savedGroup;
      openModal('modal-group-schedule-type');
    }

    async function confirmGroupScheduleTypeChoice(lessonType) {
      closeModal('modal-group-schedule-type');
      const grp = pendingGroupScheduleSetup;
      pendingGroupScheduleSetup = null;
      if (!grp) return;

      if (lessonType === 'regular') {
        await openSlotModalWithGroup(grp);
      } else {
        await openExtraModalWithGroup(grp);
      }
    }

    async function scheduleSavedGroup(groupId) {
      const groups = await dbGetAll('groups');
      const grp = groups.find(g => g.id === groupId);
      if (!grp) return;
      pendingGroupScheduleSetup = grp;
      openModal('modal-group-schedule-type');
    }

    async function deleteGroupById(groupId) {
      const ok = await showConfirmDialog({
        title: 'Удалить группу?',
        message: 'Карточка группы будет удалена, но сами ученики останутся в общем списке.',
        confirmText: 'Удалить',
        icon: svgIcon('trash', 24)
      });
      if (!ok) return;
      await dbDelete('groups', groupId);
      showToast('Группа удалена');
      await renderAll();
    }
