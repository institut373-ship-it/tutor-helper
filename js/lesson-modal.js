    function mountSharedEditorTo(targetMode) {
      const infoSec = document.getElementById('shared-student-info-section');
      const subjSec = document.getElementById('shared-student-subjects-section');
      if (!infoSec || !subjSec) return;

      Array.from(infoSec.children).forEach(child => {
        child.style.display = 'block';
      });
      infoSec.classList.remove('is-unified-balance');
      document.getElementById('slot-student-group')?.classList.remove('lesson-student-unified-top');
      document.getElementById('extra-student-group')?.classList.remove('lesson-student-unified-top');

      const existingSubjWrap = document.getElementById('inline-existing-subjects-wrap');
      if (existingSubjWrap) existingSubjWrap.style.display = 'none';

      if (targetMode === 'student') {
        activeInlineEditorPrefix = null;
        infoSec.style.display = 'block';
        subjSec.style.display = 'block';
        const mount = document.getElementById('student-modal-editor-mount');
        if (mount) {
          mount.appendChild(infoSec);
          mount.appendChild(subjSec);
        }
      } else if (targetMode === 'slot' || targetMode === 'extra') {
        activeInlineEditorPrefix = targetMode;
        const mount = document.getElementById(`${targetMode}-inline-editor-mount`);
        if (mount) {
          mount.appendChild(infoSec);
          mount.appendChild(subjSec);
        }
        subjSec.style.display = 'block';
      }
    }

    async function setupInlineLessonStudentEditor(prefix, pickedStId, studentsList) {
      mountSharedEditorTo(prefix);
      const infoSec = document.getElementById('shared-student-info-section');
      const subjSec = document.getElementById('shared-student-subjects-section');
      const allStudents = studentsList || await dbGetAll('students');

      if (pickedStId === '__new_student__') {
        if (!isPro && allStudents.length >= FREE_STUDENT_LIMIT) {
          if (allStudents.length > 0) {
            const fallbackId = allStudents[0].id;
            document.getElementById(`${prefix}-student`).value = fallbackId;
            await renderStudents();
            await setupInlineLessonStudentEditor(prefix, fallbackId, allStudents);
          } else {
            closeModal(prefix === 'slot' ? 'modal-slot' : 'modal-extra-lesson');
          }
          openPaywall();
          return;
        }

        if (infoSec) infoSec.style.display = 'block';
        if (subjSec) subjSec.style.display = 'block';

        document.getElementById('st-id').value = '';
        document.getElementById('st-name').value = '';
        document.getElementById('st-contacts-container').innerHTML = '';
        addContactRow('tg', '');
        document.getElementById('st-note').value = '';

        syncActiveSubjectToArray();
        const existingDraft = editorSubjects[activeSubjectIdx];
        const hasFilledDraft = Boolean(
          existingDraft && (
            (existingDraft.subject || '').trim() ||
            (existingDraft.price !== '' && existingDraft.price !== undefined && Number(existingDraft.price) > 0) ||
            Number(existingDraft.duration || 60) !== 60 ||
            (existingDraft.note || '').trim()
          )
        );

        if (!hasFilledDraft) {
          editorSubjects = [{
            id: 'subj_' + Date.now(),
            subject: '',
            format: document.getElementById(`${prefix}-lesson-format`)?.value || 'individual',
            price: '',
            duration: 60,
            balance: 0,
            note: ''
          }];
          activeSubjectIdx = 0;
          loadActiveSubjectToForm();
        }

        const activeDraft = editorSubjects[activeSubjectIdx] || editorSubjects[0];
        if (prefix === 'extra') {
          activeRescheduleDuration = Number(activeDraft?.duration || 60);
          updateTimeRangeBanner();
        } else if (prefix === 'slot') {
          updateAllSlotEntryRanges();
        }
        return;
      }

      const st = allStudents.find(s => s.id === pickedStId);
      if (!st) {
        if (infoSec) infoSec.style.display = 'none';
        if (subjSec) subjSec.style.display = 'none';
        return;
      }

      const studentGroupEl = document.getElementById(`${prefix}-student-group`);
      if (studentGroupEl) studentGroupEl.classList.add('lesson-student-unified-top');

      if (infoSec) {
        infoSec.style.display = 'block';
        infoSec.classList.add('is-unified-balance');
        Array.from(infoSec.children).forEach(child => {
          child.style.display = child.id === 'st-balance-group' ? 'block' : 'none';
        });
      }
      if (subjSec) subjSec.style.display = 'block';
      document.getElementById('st-id').value = st.id;

      const existingSubjs = normalizeStudentSubjects(st);
      const wrapEl = document.getElementById('inline-existing-subjects-wrap');
      const chipsBox = document.getElementById('inline-existing-subjects-chips');
      if (wrapEl && chipsBox) {
        wrapEl.style.display = 'block';
        const chipsHtml = existingSubjs.map((sItem, sIdx) => {
          const title = (sItem.subject || '').trim() || `Предмет ${sIdx + 1}`;
          return `<button type="button" class="existing-subj-chip" data-subjid="${sItem.id}" onclick="selectInlineExistingSubject('${prefix}', '${st.id}', '${sItem.id}')">${svgIcon('book', 13)} ${escapeHtml(title)}</button>`;
        }).join('');
        chipsBox.innerHTML = `<button type="button" class="existing-subj-chip active" data-subjid="__new__" onclick="selectInlineExistingSubject('${prefix}', '${st.id}', '__new__')">+ Новый предмет</button>${chipsHtml}`;
      }

      const newSubjId = 'subj_' + Date.now();
      isCustomDurationExplicitlyPicked = false;
      editorSubjects = [{
        id: newSubjId,
        isExistingSubject: false,
        subject: '',
        format: document.getElementById(`${prefix}-lesson-format`)?.value || 'individual',
        price: '',
        duration: 60,
        balance: 0,
        note: ''
      }];
      activeSubjectIdx = 0;
      loadActiveSubjectToForm();

      const subjHidden = document.getElementById(`${prefix}-subject`);
      if (subjHidden) subjHidden.value = newSubjId;
      if (prefix === 'extra') {
        activeRescheduleDuration = 60;
        updateTimeRangeBanner();
      } else if (prefix === 'slot') {
        updateAllSlotEntryRanges();
      }
    }

    async function selectInlineExistingSubject(prefix, studentId, targetSubjId) {
      const students = await dbGetAll('students');
      const st = students.find(s => s.id === studentId);
      if (!st) return;

      document.querySelectorAll('#inline-existing-subjects-chips .existing-subj-chip').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.subjid === targetSubjId);
      });

      if (targetSubjId === '__new__') {
        const newSubjId = 'subj_' + Date.now();
        isCustomDurationExplicitlyPicked = false;
        editorSubjects = [{
          id: newSubjId,
          isExistingSubject: false,
          subject: '',
          format: document.getElementById(`${prefix}-lesson-format`)?.value || 'individual',
          price: '',
          duration: 60,
          balance: 0,
          note: ''
        }];
        activeSubjectIdx = 0;
        loadActiveSubjectToForm();
        const subjHidden = document.getElementById(`${prefix}-subject`);
        if (subjHidden) subjHidden.value = newSubjId;
      } else {
        const found = normalizeStudentSubjects(st).find(s => s.id === targetSubjId);
        if (!found) return;
        isCustomDurationExplicitlyPicked = true;
        editorSubjects = [{
          id: found.id,
          isExistingSubject: true,
          subject: found.subject || '',
          format: found.format || 'individual',
          price: found.price !== undefined ? found.price : '',
          duration: Number(found.duration || 60),
          balance: Number(found.balance ?? 0),
          note: found.note || ''
        }];
        activeSubjectIdx = 0;
        loadActiveSubjectToForm();
        const subjHidden = document.getElementById(`${prefix}-subject`);
        if (subjHidden) subjHidden.value = found.id;
      }

      if (prefix === 'extra') {
        activeRescheduleDuration = Number(editorSubjects[0]?.duration || 60);
        updateTimeRangeBanner();
      } else if (prefix === 'slot') {
        updateAllSlotEntryRanges();
      }
    }



    async function setLessonModalFormat(prefix, fmt) {
      const hiddenFmt = document.getElementById(`${prefix}-lesson-format`);
      if (hiddenFmt) hiddenFmt.value = fmt;

      const btnInd = document.getElementById(`btn-${prefix}-fmt-ind`);
      const btnGrp = document.getElementById(`btn-${prefix}-fmt-grp`);
      if (btnInd) btnInd.classList.toggle('active', fmt === 'individual');
      if (btnGrp) btnGrp.classList.toggle('active', fmt === 'group');

      const stFormatEl = document.getElementById('st-format');
      if (stFormatEl) stFormatEl.value = fmt;
      if (editorSubjects[activeSubjectIdx]) {
        editorSubjects[activeSubjectIdx].format = fmt;
      }

      const singleStudentGroup = document.getElementById(`${prefix}-student-group`);
      const groupSection = document.getElementById(`${prefix}-group-section`);
      const infoSec = document.getElementById('shared-student-info-section');
      const subjSec = document.getElementById('shared-student-subjects-section');

      const wasPristine = isLessonModalOnlyFormatChanged(prefix);

      if (fmt === 'group') {
        if (singleStudentGroup) singleStudentGroup.style.display = 'none';
        if (infoSec) infoSec.style.display = 'none';
        if (groupSection) groupSection.style.display = 'block';
        if (subjSec) subjSec.style.display = 'block';

        const membersBox = document.getElementById(`${prefix}-group-members`);
        if (membersBox && membersBox.children.length === 0) {
          await addGroupMemberRow(prefix);
        }
        if (wasPristine) {
          captureLessonModalSnapshot(prefix);
        }
      } else {
        if (groupSection) groupSection.style.display = 'none';
        if (singleStudentGroup) singleStudentGroup.style.display = 'block';
        const students = await dbGetAll('students');
        const curSt = document.getElementById(`${prefix}-student`).value || (students[0]?.id || '__new_student__');
        await setupInlineLessonStudentEditor(prefix, curSt, students);
        if (wasPristine) {
          captureLessonModalSnapshot(prefix);
        }
      }
    }

    async function addGroupMemberRow(prefix) {
      const container = document.getElementById(`${prefix}-group-members`);
      if (!container) return;
      const students = await dbGetAll('students');
      groupMemberCounter += 1;
      const uid = `grp-mem-${groupMemberCounter}`;
      const selHiddenId = `val-st-${uid}`;
      const selCsId = `cs-st-${uid}`;

      const card = document.createElement('div');
      card.className = 'group-member-card';
      card.id = uid;
      card.innerHTML = `
        <div class="form-group">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <label class="group-member-title" style="margin-bottom:0;">Ученик ${container.children.length + 1}</label>
            <button type="button" class="btn btn-sm btn-red group-member-del" style="width:auto; padding:2px 8px; font-size:11px;" onclick="removeGroupMemberRow('${prefix}', '${uid}')">Удалить</button>
          </div>
          <div style="font-size:12px; color:var(--hint-color); margin-top:2px; margin-bottom:6px;">Выберите из списка или введите нового</div>
          <input type="hidden" id="${selHiddenId}" class="grp-member-student-id" value="" />
          <div class="custom-select" id="${selCsId}"></div>
        </div>
        <div class="group-member-new-fields" id="new-fields-${uid}" style="display:none;">
          <div class="form-group">
            <label>Имя ученика *</label>
            <input type="text" class="grp-member-new-name" placeholder="Например: Артём Смирнов" />
          </div>
          <div class="form-group">
            <label>Контакт (Telegram, телефон или ссылка)</label>
            <input type="text" class="grp-member-new-contact" placeholder="@username или +79991234567" />
          </div>
          <div class="form-group">
            <label>Заметка</label>
            <input type="text" class="grp-member-new-note" placeholder="Цель занятий, уровень..." />
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>Кол-во оплаченных уроков</label>
          <input type="hidden" id="val-bal-${uid}" class="grp-member-balance" value="0" />
          <div class="custom-select" id="cs-bal-${uid}"></div>
          <div id="custom-bal-wrap-${uid}" style="display:none; margin-top:8px;">
            <input type="number" id="custom-bal-inp-${uid}" placeholder="Введите количество уроков..." oninput="onGroupMemberCustomBalanceInput('${uid}')" />
          </div>
        </div>
      `;
      container.appendChild(card);
      renderGroupMemberBalancePicker(uid, 0);

      const usedIds = new Set(
        Array.from(container.querySelectorAll('.grp-member-student-id'))
          .map(el => el.value)
          .filter(v => v && v !== '__new_student__')
      );
      const unusedStudent = students.find(s => !usedIds.has(s.id));
      const initialVal = unusedStudent ? unusedStudent.id : '__new_student__';

      const newStudentOptionHtml = `<span style="display:inline-flex; align-items:center; gap:6px; color:var(--button-color); font-weight:700;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg> Новый ученик</span>`;
      const options = [
        { value: '__new_student__', label: newStudentOptionHtml },
        ...students.map(s => ({ value: s.id, label: s.name }))
      ];

      renderCustomSelect(selCsId, selHiddenId, options, initialVal, (pickedVal) => {
        const newFieldsEl = document.getElementById(`new-fields-${uid}`);
        if (newFieldsEl) {
          newFieldsEl.style.display = pickedVal === '__new_student__' ? 'block' : 'none';
        }
      });

      const newFieldsEl = document.getElementById(`new-fields-${uid}`);
      if (newFieldsEl) {
        newFieldsEl.style.display = initialVal === '__new_student__' ? 'block' : 'none';
      }

      const nameInp = card.querySelector('.grp-member-new-name');
      if (nameInp) {
        nameInp.addEventListener('input', () => refreshGroupMemberHeaders(prefix));
      }

      setActiveLessonGroupTab(prefix, container.children.length - 1);
    }

    function setActiveLessonGroupTab(prefix, activeIdx) {
      const container = document.getElementById(`${prefix}-group-members`);
      if (!container) return;
      const cards = Array.from(container.children);
      if (cards.length === 0) return;
      const safeIdx = Math.max(0, Math.min(cards.length - 1, activeIdx));
      container.dataset.activeIdx = String(safeIdx);

      cards.forEach((card, idx) => {
        card.style.display = idx === safeIdx ? 'block' : 'none';
      });
      refreshGroupMemberHeaders(prefix);
    }

    function removeActiveLessonGroupMember(prefix) {
      const container = document.getElementById(`${prefix}-group-members`);
      if (!container) return;
      const cards = Array.from(container.children);
      if (cards.length <= 1) return;
      const activeIdx = Number(container.dataset.activeIdx || 0);
      const targetCard = cards[activeIdx];
      if (targetCard) targetCard.remove();
      setActiveLessonGroupTab(prefix, Math.max(0, activeIdx - 1));
    }

    function removeGroupMemberRow(prefix, uid) {
      const el = document.getElementById(uid);
      if (el) el.remove();
      setActiveLessonGroupTab(prefix, 0);
    }

    function renderGroupMemberBalancePicker(uid, balanceVal = 0) {
      const hiddenEl = document.getElementById(`val-bal-${uid}`);
      const csContainer = document.getElementById(`cs-bal-${uid}`);
      const customWrap = document.getElementById(`custom-bal-wrap-${uid}`);
      const customInput = document.getElementById(`custom-bal-inp-${uid}`);
      if (!hiddenEl || !csContainer) return;

      const numVal = Number(balanceVal ?? 0);
      hiddenEl.value = String(numVal);

      const pricePerLesson = Number(document.getElementById('st-price')?.value || 0);
      const presets = Array.of(0, 1, 2, 3, 4, 8);
      const isPreset = presets.includes(numVal);

      const options = presets.map(n => {
        const rubSuffix = (n > 0 && pricePerLesson > 0)
          ? ` <span style="color:var(--hint-color); font-weight:500;">(${(n * pricePerLesson).toLocaleString('ru-RU')} ₽)</span>`
          : '';
        return { value: String(n), label: `${n} ур.${rubSuffix}` };
      });
      options.push({ value: 'custom', label: `${svgIcon('edit', 14)} Другое` });

      const selectedKey = isPreset ? String(numVal) : 'custom';
      if (customWrap) customWrap.style.display = isPreset ? 'none' : 'block';
      if (!isPreset && customInput && document.activeElement !== customInput) {
        customInput.value = String(numVal);
      }

      renderCustomSelect(`cs-bal-${uid}`, null, options, selectedKey, (picked) => {
        if (picked === 'custom') {
          if (customWrap) customWrap.style.display = 'block';
          if (customInput) {
            customInput.value = isPreset ? '' : String(numVal);
            customInput.focus();
          }
        } else {
          if (customWrap) customWrap.style.display = 'none';
          hiddenEl.value = String(Number(picked));
          renderGroupMemberBalancePicker(uid, Number(picked));
        }
      });
    }

    function onGroupMemberCustomBalanceInput(uid) {
      const customInput = document.getElementById(`custom-bal-inp-${uid}`);
      const hiddenEl = document.getElementById(`val-bal-${uid}`);
      if (!customInput || !hiddenEl) return;
      if (customInput.value === '') {
        hiddenEl.value = '0';
        return;
      }
      const typedVal = Number(customInput.value);
      hiddenEl.value = String(typedVal);
      const presets = Array.of(0, 1, 2, 3, 4, 8);
      if (presets.includes(typedVal)) {
        renderGroupMemberBalancePicker(uid, typedVal);
      }
    }

    function refreshAllGroupMemberBalancePickers() {
      document.querySelectorAll('.group-member-card').forEach(card => {
        const curBal = Number(card.querySelector('.grp-member-balance')?.value || 0);
        renderGroupMemberBalancePicker(card.id, curBal);
      });
    }

    function refreshGroupMemberHeaders(prefix) {
      const container = document.getElementById(`${prefix}-group-members`);
      const tabsBar = document.getElementById(`${prefix}-group-tabs-bar`);
      const topDelBtn = document.getElementById(`btn-${prefix}-remove-group-member`);
      if (!container) return;
      const cards = Array.from(container.children);
      const activeIdx = Math.max(0, Math.min(cards.length - 1, Number(container.dataset.activeIdx || 0)));

      if (tabsBar) {
        const tabsHtml = cards.map((card, idx) => {
          const pickedVal = card.querySelector('.grp-member-student-id')?.value || '';
          let label = `Ученик ${idx + 1}`;
          if (pickedVal === '__new_student__') {
            const typed = (card.querySelector('.grp-member-new-name')?.value || '').trim();
            if (typed) label = typed;
          } else if (pickedVal) {
            const selectedText = card.querySelector('.custom-select-text')?.textContent?.trim();
            if (selectedText) label = selectedText;
          }
          return `<button type="button" class="subject-tab-btn ${idx === activeIdx ? 'active' : ''}" onclick="setActiveLessonGroupTab('${prefix}', ${idx})">${escapeHtml(label)}</button>`;
        }).join('');
        tabsBar.innerHTML = `${tabsHtml}<button type="button" class="subject-tab-add" onclick="addGroupMemberRow('${prefix}')">+ Ученик</button>`;
      }

      if (topDelBtn) {
        topDelBtn.style.display = cards.length > 1 ? 'inline-flex' : 'none';
      }

      cards.forEach((card, idx) => {
        const titleEl = card.querySelector('.group-member-title');
        if (titleEl) titleEl.textContent = `Ученик ${idx + 1}`;
        const delBtn = card.querySelector('.group-member-del');
        if (delBtn) delBtn.style.display = 'none';
      });
    }

    async function toggleSavedGroupPickerMenu(event, prefix) {
      event.stopPropagation();
      const dropdown = document.getElementById(`${prefix}-saved-group-dropdown`);
      const menu = document.getElementById(`${prefix}-saved-group-menu`);
      if (!dropdown || !menu) return;

      const wasOpen = dropdown.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (wasOpen) return;

      const groups = await dbGetAll('groups');
      if (groups.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Пока нет сохранённых групп.<br>Создайте группу через «+ Группа» во вкладке Ученики.</div>`;
      } else {
        menu.innerHTML = groups.map(grp => {
          const names = (grp.members || []).map(m => m.name).filter(Boolean).join(', ');
          return `
            <div class="subject-tpl-item" onclick="applySavedGroupToLessonModal('${prefix}', '${grp.id}')">
              <div style="min-width:0; flex:1;">
                <div style="font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(grp.subject || 'Группа')} (${(grp.members || []).length} уч.)</div>
                <div style="font-size:11px; color:var(--hint-color); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(names)}</div>
              </div>
            </div>
          `;
        }).join('');
      }
      dropdown.classList.add('open');
    }

    async function applySavedGroupToLessonModal(prefix, groupId) {
      document.getElementById(`${prefix}-saved-group-dropdown`)?.classList.remove('open');
      const [groups, students] = await Promise.all([dbGetAll('groups'), dbGetAll('students')]);
      const grp = groups.find(g => g.id === groupId);
      if (!grp) return;

      isCustomDurationExplicitlyPicked = true;
      editorSubjects = [{
        id: 'subj_' + Date.now(),
        subject: grp.subject || '',
        format: 'group',
        price: Number(grp.price || 0),
        duration: Number(grp.duration || 60),
        balance: 0,
        note: grp.note || ''
      }];
      activeSubjectIdx = 0;
      loadActiveSubjectToForm();
      enforceTrialZeroPriceIfNeeded(Number(grp.price || 0));

      const container = document.getElementById(`${prefix}-group-members`);
      if (!container) return;

      const existingIds = new Set(
        Array.from(container.querySelectorAll('.grp-member-student-id'))
          .map(el => el.value)
          .filter(v => v && v !== '__new_student__')
      );

      Array.from(container.children).forEach(card => {
        const val = card.querySelector('.grp-member-student-id')?.value;
        const newName = (card.querySelector('.grp-member-new-name')?.value || '').trim();
        if (val === '__new_student__' && !newName) {
          card.remove();
        }
      });

      const newStudentOptionHtml = `<span style="display:inline-flex; align-items:center; gap:6px; color:var(--button-color); font-weight:700;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg> Новый ученик</span>`;
      const options = [
        { value: '__new_student__', label: newStudentOptionHtml },
        ...students.map(s => ({ value: s.id, label: s.name }))
      ];

      for (const m of (grp.members || [])) {
        if (!m.studentId || existingIds.has(m.studentId)) continue;
        const st = students.find(s => s.id === m.studentId);
        if (!st) continue;
        const subj = getStudentSubjectInfo(st, m.subjectId || '');

        await addGroupMemberRow(prefix);
        const lastCard = container.lastElementChild;
        if (!lastCard) continue;

        const hiddenInput = lastCard.querySelector('.grp-member-student-id');
        const csWrap = lastCard.querySelector('.custom-select');
        const newFields = lastCard.querySelector('.group-member-new-fields');
        if (hiddenInput && csWrap) {
          renderCustomSelect(csWrap.id, hiddenInput.id, options, st.id, (pickedVal) => {
            if (newFields) newFields.style.display = pickedVal === '__new_student__' ? 'block' : 'none';
          });
        }
        if (newFields) newFields.style.display = 'none';
        renderGroupMemberBalancePicker(lastCard.id, Number(subj?.balance ?? m.balance ?? 0));
        existingIds.add(st.id);
      }

      refreshGroupMemberHeaders(prefix);
      if (prefix === 'extra') {
        activeRescheduleDuration = Number(grp.duration || 60);
        updateTimeRangeBanner();
      } else if (prefix === 'slot') {
        updateAllSlotEntryRanges();
      }
      showToast(`Добавлена группа «${grp.subject}»`);
    }

    async function persistInlineLessonStudent(prefix) {
      const pickedVal = document.getElementById(`${prefix}-student`).value;
      syncActiveSubjectToArray();

      if (pickedVal !== '__new_student__' && editorSubjects.length > 1) {
        const currentSubj = editorSubjects[activeSubjectIdx];
        if (currentSubj && !currentSubj.isAutoDraft) {
          editorSubjects = editorSubjects.filter(item => {
            if (!item.isAutoDraft) return true;
            return Boolean((item.subject || '').trim() || Number(item.balance || 0) || (item.note || '').trim());
          });
          activeSubjectIdx = Math.max(0, editorSubjects.findIndex(s => s.id === currentSubj.id));
        }
      }

      const emptySubjectIdx = editorSubjects.findIndex(item => !(item.subject || '').trim());
      if (emptySubjectIdx !== -1) {
        if (emptySubjectIdx !== activeSubjectIdx) {
          activeSubjectIdx = emptySubjectIdx;
          loadActiveSubjectToForm();
        }
        document.getElementById('st-subject')?.focus();
        showToast('Укажите название предмета');
        return null;
      }

      const isExtraTrialActive = prefix === 'extra' && document.getElementById('extra-is-trial')?.value === 'true';
      const invalidIdx = editorSubjects.findIndex(item => {
        if (isExtraTrialActive) return item.price === '' || item.price === undefined || Number(item.price) < 0;
        return !Number(item.price);
      });
      if (invalidIdx !== -1) {
        if (invalidIdx !== activeSubjectIdx) {
          activeSubjectIdx = invalidIdx;
          loadActiveSubjectToForm();
        }
        showToast('Укажите стоимость занятия');
        return null;
      }

      editorSubjects.forEach(item => { delete item.isAutoDraft; });

      const activeSubj = editorSubjects[activeSubjectIdx] || editorSubjects[0];
      const selectedSubjectId = activeSubj.id;
      const primary = editorSubjects[0];
      const allSubjectNames = editorSubjects.map(s => s.subject).filter(Boolean).join(', ');
      const totalBalance = editorSubjects.reduce((sum, s) => sum + Number(s.balance || 0), 0);

      if (pickedVal === '__new_student__') {
        const name = document.getElementById('st-name').value.trim();
        if (!name) {
          showToast('Укажите имя ученика');
          return null;
        }
        const contacts = collectContactRows();
        const legacyContact = contacts.length > 0 ? contacts[0].value : '';
        const newId = 'st_' + Date.now();

        await dbPut('students', {
          id: newId,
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

        return { studentId: newId, subjectId: selectedSubjectId };
      }

      const students = await dbGetAll('students');
      const existing = students.find(s => s.id === pickedVal);
      if (!existing) return null;

      const prevSubjects = normalizeStudentSubjects(existing);
      let mergedSubjects = [];
      if (activeSubj.isExistingSubject) {
        const cleanUpdated = { ...activeSubj };
        delete cleanUpdated.isExistingSubject;
        mergedSubjects = prevSubjects.map(item => (item.id === cleanUpdated.id ? cleanUpdated : item));
      } else {
        const cleanAdded = editorSubjects.map(item => {
          const copy = { ...item };
          delete copy.isExistingSubject;
          return copy;
        });
        mergedSubjects = [...prevSubjects, ...cleanAdded];
      }
      const mergedNames = mergedSubjects.map(s => s.subject).filter(Boolean).join(', ');
      const updatedTotalBalance = mergedSubjects.reduce((sum, s) => sum + Number(s.balance || 0), 0);

      await dbPut('students', {
        ...existing,
        subjects: mergedSubjects,
        subject: mergedNames || existing.subject || primary.subject || '',
        format: primary.format || existing.format || 'individual',
        price: Number(primary.price),
        duration: Number(primary.duration || 60),
        balance: updatedTotalBalance
      });

      return { studentId: existing.id, subjectId: selectedSubjectId };
    }

    async function persistGroupLessonMembers(prefix) {
      syncActiveSubjectToArray();
      const subjTemplate = editorSubjects[activeSubjectIdx] || editorSubjects[0];
      if (!subjTemplate || !(subjTemplate.subject || '').trim()) {
        document.getElementById('st-subject')?.focus();
        showToast('Укажите название предмета');
        return null;
      }
      const isGroupExtraTrial = prefix === 'extra' && document.getElementById('extra-is-trial')?.value === 'true';
      if (!isGroupExtraTrial && !Number(subjTemplate.price)) {
        showToast('Укажите стоимость занятия');
        return null;
      }

      const cards = Array.from(document.querySelectorAll(`#${prefix}-group-members .group-member-card`));
      if (cards.length === 0) {
        showToast('Добавьте хотя бы одного ученика');
        return null;
      }

      const allStudents = await dbGetAll('students');
      let currentStudentCount = allStudents.length;
      const results = [];
      const seenExistingIds = new Set();

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const pickedId = card.querySelector('.grp-member-student-id')?.value || '';
        const memberBalance = Number(card.querySelector('.grp-member-balance')?.value || 0);
        const subjForMember = {
          id: `subj_${Date.now()}_${i}`,
          subject: (subjTemplate.subject || '').trim(),
          format: 'group',
          price: Number(subjTemplate.price),
          duration: Number(subjTemplate.duration || 60),
          balance: memberBalance,
          note: (subjTemplate.note || '').trim()
        };

        if (pickedId === '__new_student__') {
          if (!isPro && currentStudentCount >= FREE_STUDENT_LIMIT) {
            openPaywall();
            return null;
          }
          const name = (card.querySelector('.grp-member-new-name')?.value || '').trim();
          if (!name) {
            showToast(`Укажите имя для ученика ${i + 1}`);
            return null;
          }
          const contactVal = (card.querySelector('.grp-member-new-contact')?.value || '').trim();
          const noteVal = (card.querySelector('.grp-member-new-note')?.value || '').trim();
          const newId = `st_${Date.now()}_${i}`;
          const contacts = contactVal ? [{ type: 'tg', value: contactVal }] : [];

          await dbPut('students', {
            id: newId,
            name,
            subjects: [subjForMember],
            subject: subjForMember.subject,
            format: 'group',
            price: subjForMember.price,
            duration: subjForMember.duration,
            balance: memberBalance,
            contacts,
            contact: contactVal,
            note: noteVal
          });
          currentStudentCount += 1;
          results.push({ studentId: newId, subjectId: subjForMember.id });
        } else {
          if (seenExistingIds.has(pickedId)) {
            showToast('Один и тот же ученик выбран дважды в группе');
            return null;
          }
          seenExistingIds.add(pickedId);
          const existing = allStudents.find(s => s.id === pickedId);
          if (!existing) continue;

          const prevSubjects = normalizeStudentSubjects(existing);
          const mergedSubjects = [...prevSubjects, subjForMember];
          const mergedNames = mergedSubjects.map(s => s.subject).filter(Boolean).join(', ');
          const updatedTotalBalance = mergedSubjects.reduce((sum, s) => sum + Number(s.balance || 0), 0);

          await dbPut('students', {
            ...existing,
            subjects: mergedSubjects,
            subject: mergedNames || existing.subject || subjForMember.subject,
            format: 'group',
            price: subjForMember.price,
            duration: subjForMember.duration,
            balance: updatedTotalBalance
          });

          results.push({ studentId: existing.id, subjectId: subjForMember.id });
        }
      }

      return results;
    }

    async function updateActiveDurationByStudent() {
      if (activeInlineEditorPrefix === 'extra' && editorSubjects[activeSubjectIdx]) {
        activeRescheduleDuration = Number(editorSubjects[activeSubjectIdx].duration || 60);
        updateTimeRangeBanner();
        return;
      }
      const val = document.getElementById('extra-student').value;
      const subjId = document.getElementById('extra-subject')?.value || activeLessonSubjectId || '';
      if (!val || val === '__guest__' || val === '__new_student__') {
        activeRescheduleDuration = 60;
      } else {
        const students = await dbGetAll('students');
        const st = students.find(s => s.id === val);
        if (st) {
          const subjInfo = getStudentSubjectInfo(st, subjId);
          activeRescheduleDuration = Number(subjInfo?.duration || 60);
        } else {
          activeRescheduleDuration = 60;
        }
      }
      updateTimeRangeBanner();
    }



    async function jumpFromSlotEditorToStudent(studentId, subjectId = '') {
      closeModal('modal-slot');
      await editStudent(studentId);
      if (subjectId && Array.isArray(editorSubjects)) {
        const targetIdx = editorSubjects.findIndex(s => s.id === subjectId);
        if (targetIdx > 0) {
          switchSubjectTab(targetIdx);
          initialStudentEditorSnapshot = getStudentEditorSnapshot();
        }
      }
    }

    async function jumpFromSlotEditorToGroupsTab() {
      closeModal('modal-slot');
      const studentsNavBtn = document.querySelectorAll('.bottom-nav .nav-item')[2];
      if (studentsNavBtn) {
        switchTab('students', 'Ученики', studentsNavBtn);
      }
      setStudentsFilter('groups');
    }



    function toggleLessonProfileAccordion(mode) {
      const acc = document.getElementById(`${mode}-profile-acc`);
      if (!acc) return;
      acc.classList.toggle('open');
      if (acc.classList.contains('open')) {
        acc.querySelectorAll('textarea').forEach(ta => autoResizeTextarea(ta));
      }
    }

    function updateLessonProfileAccordionHeader() {
      if (!activeProfileAccordionMode || !activeProfileAccContext) return;
      const mode = activeProfileAccordionMode;
      const nameEl = document.getElementById(`${mode}-profile-acc-name`);
      const subEl = document.getElementById(`${mode}-profile-acc-sub`);
      if (!nameEl || !subEl) return;

      syncActiveSubjectToArray();
      const curSubj = editorSubjects[0];
      const stName = (document.getElementById('st-name')?.value || '').trim() || activeProfileAccContext.fallbackName || 'Ученик';
      const subjTitle = (curSubj?.subject || '').trim() || 'Занятие';
      const priceVal = Number(curSubj?.price || 0);
      const durVal = Math.max(5, Number(curSubj?.duration || 60));

      if (activeProfileAccContext.isGroup) {
        nameEl.innerHTML = `${svgIcon('users', 15)} <span>${escapeHtml(subjTitle)} (${activeProfileAccContext.memberCount} уч.)</span>`;
        subEl.textContent = `Групповой урок • ${priceVal.toLocaleString('ru-RU')} ₽/уч. • ${durVal} мин`;
      } else {
        nameEl.innerHTML = `${svgIcon('user', 15)} <span>${escapeHtml(stName)}</span>`;
        subEl.textContent = `${subjTitle} • ${priceVal.toLocaleString('ru-RU')} ₽ • ${durVal} мин`;
      }
    }

    async function mountLessonProfileAccordionEditor(mode, { student, subjectId, isGroup = false, memberCount = 1 }) {
      const acc = document.getElementById(`${mode}-profile-acc`);
      const body = document.getElementById(`${mode}-profile-acc-body`);
      const infoSec = document.getElementById('shared-student-info-section');
      const subjSec = document.getElementById('shared-student-subjects-section');
      if (!acc || !body || !infoSec || !subjSec) return;

      activeProfileAccordionMode = mode;
      activeInlineEditorPrefix = mode;
      activeProfileAccContext = {
        studentId: student?.id || '',
        subjectId: subjectId || '',
        isGroup,
        memberCount,
        fallbackName: student?.name || 'Ученик'
      };

      acc.classList.remove('open');
      acc.style.display = 'block';

      Array.from(infoSec.children).forEach(ch => {
        ch.style.display = ch.id === 'st-balance-group' ? 'none' : 'block';
      });
      infoSec.classList.remove('is-unified-balance');

      const existingWrap = document.getElementById('inline-existing-subjects-wrap');
      if (existingWrap) existingWrap.style.display = 'none';

      body.appendChild(infoSec);
      body.appendChild(subjSec);
      infoSec.style.display = isGroup ? 'none' : 'block';
      subjSec.style.display = 'block';

      if (student) {
        document.getElementById('st-id').value = student.id;
        document.getElementById('st-name').value = student.name || '';
        const contactsContainer = document.getElementById('st-contacts-container');
        contactsContainer.innerHTML = '';
        const existingContacts = normalizeStudentContacts(student);
        if (existingContacts.length > 0) {
          existingContacts.forEach(c => addContactRow(c.type, c.value));
        } else {
          addContactRow('tg', '');
        }
        document.getElementById('st-note').value = student.note || '';

        const targetSubj = getStudentSubjectInfo(student, subjectId);
        isCustomDurationExplicitlyPicked = true;
        editorSubjects = [{
          id: targetSubj?.id || ('subj_' + Date.now()),
          subject: targetSubj?.subject || '',
          format: targetSubj?.format || (isGroup ? 'group' : 'individual'),
          price: targetSubj?.price !== undefined ? targetSubj.price : '',
          duration: Number(targetSubj?.duration || 60),
          balance: Number(targetSubj?.balance ?? 0),
          note: targetSubj?.note || ''
        }];
        activeSubjectIdx = 0;
        loadActiveSubjectToForm();
      }

      updateLessonProfileAccordionHeader();
    }

    async function persistLessonProfileAccordionChanges() {
      if (!activeProfileAccordionMode || !activeProfileAccContext) return;
      syncActiveSubjectToArray();
      const editedSubj = editorSubjects[0];
      if (!editedSubj) return;

      const allStudents = await dbGetAll('students');

      if (activeProfileAccContext.isGroup && Array.isArray(activeGroupBatchItems)) {
        for (const it of activeGroupBatchItems) {
          const st = allStudents.find(s => s.id === it.studentId);
          if (!st) continue;
          const subjs = normalizeStudentSubjects(st);
          const target = it.subjectId ? (subjs.find(s => s.id === it.subjectId) || subjs[0]) : subjs[0];
          if (target) {
            if ((editedSubj.subject || '').trim()) target.subject = editedSubj.subject.trim();
            if (editedSubj.price !== '' && !Number.isNaN(Number(editedSubj.price))) target.price = Number(editedSubj.price);
            target.duration = Number(editedSubj.duration || 60);
            target.note = (editedSubj.note || '').trim();
          }
          const primary = subjs[0];
          st.subjects = subjs;
          st.subject = subjs.map(s => s.subject).filter(Boolean).join(', ') || st.subject;
          if (primary) {
            st.price = Number(primary.price || 0);
            st.duration = Number(primary.duration || 60);
          }
          await dbPut('students', st);
        }
        return;
      }

      const st = allStudents.find(s => s.id === activeProfileAccContext.studentId);
      if (!st) return;

      const newName = (document.getElementById('st-name')?.value || '').trim();
      if (newName) st.name = newName;
      st.note = (document.getElementById('st-note')?.value || '').trim();
      const contacts = collectContactRows();
      st.contacts = contacts;
      st.contact = contacts.length > 0 ? contacts[0].value : '';

      const subjs = normalizeStudentSubjects(st);
      const target = activeProfileAccContext.subjectId
        ? (subjs.find(s => s.id === activeProfileAccContext.subjectId) || subjs[0])
        : subjs[0];
      if (target) {
        if ((editedSubj.subject || '').trim()) target.subject = editedSubj.subject.trim();
        if (editedSubj.price !== '' && !Number.isNaN(Number(editedSubj.price))) target.price = Number(editedSubj.price);
        target.duration = Number(editedSubj.duration || 60);
        target.note = (editedSubj.note || '').trim();
      }
      const primary = subjs[0];
      st.subjects = subjs;
      st.subject = subjs.map(s => s.subject).filter(Boolean).join(', ') || st.subject;
      if (primary) {
        st.price = Number(primary.price || 0);
        st.duration = Number(primary.duration || 60);
      }
      await dbPut('students', st);
    }

    async function openSlotModalWithGroup(grp) {
      await openSlotModal();
      await setLessonModalFormat('slot', 'group');
      await applySavedGroupToLessonModal('slot', grp.id);
      setActiveLessonGroupTab('slot', 0);
      forceConfirmCloseSlotModal = true;
    }

    async function openExtraModalWithGroup(grp) {
      await openExtraModal();
      await setLessonModalFormat('extra', 'group');
      await applySavedGroupToLessonModal('extra', grp.id);
      setActiveLessonGroupTab('extra', 0);
      forceConfirmCloseSlotModal = true;
    }

    async function openSlotModal() {
      document.querySelectorAll('.modal-backdrop.open').forEach(m => {
        if (m.id !== 'modal-slot') m.classList.remove('open');
      });
      forceConfirmCloseSlotModal = false;
      invalidateScheduleConflictCache();
      editingSlotDurationOverride = null;
      activeProfileAccordionMode = null;
      activeProfileAccContext = null;
      isCustomDurationExplicitlyPicked = false;
      document.getElementById('edit-slot-ids').value = '';
      const slotAcc = document.getElementById('slot-profile-acc');
      if (slotAcc) {
        slotAcc.style.display = 'none';
        slotAcc.classList.remove('open');
      }
      document.getElementById('slot-modal-title').textContent = 'Регулярный урок';
      document.getElementById('btn-save-slot').textContent = 'Добавить в расписание';
      document.getElementById('btn-add-slot-day').style.display = 'inline-flex';
      document.querySelector('#modal-slot .lesson-format-picker').style.display = 'block';

      const students = await dbGetAll('students');
      const curSt = document.getElementById('slot-student').value;
      if ((!curSt || curSt === '__new_student__') && students.length > 0) {
        document.getElementById('slot-student').value = students[0].id;
      } else if (students.length === 0) {
        document.getElementById('slot-student').value = '__new_student__';
      }
      const grpBox = document.getElementById('slot-group-members');
      if (grpBox) grpBox.innerHTML = '';
      await renderStudents();
      const selectedSt = document.getElementById('slot-student').value || '__new_student__';
      await setupInlineLessonStudentEditor('slot', selectedSt, students);
      await setLessonModalFormat('slot', 'individual');
      resetSlotDayEntries();
      openModal('modal-slot');
      requestAnimationFrame(() => {
        updateAllSlotEntryRanges();
        captureLessonModalSnapshot('slot');
      });
    }

    async function openExtraModal() {
      invalidateScheduleConflictCache();
      activeLessonSubjectId = '';
      activeGroupBatchItems = null;
      activeProfileAccordionMode = null;
      activeProfileAccContext = null;
      isCustomDurationExplicitlyPicked = false;
      const extraAcc = document.getElementById('extra-profile-acc');
      if (extraAcc) {
        extraAcc.style.display = 'none';
        extraAcc.classList.remove('open');
      }
      document.getElementById('extra-modal-title').textContent = 'Разовый урок';
      document.getElementById('reschedule-lesson-id').value = '';
      document.getElementById('reschedule-slot-id').value = '';
      document.getElementById('reschedule-scope-group').style.display = 'none';
      document.getElementById('extra-format-picker').style.display = 'block';
      document.getElementById('extra-student-group').style.display = 'block';
      const trialToggleBtn = document.getElementById('btn-extra-trial-toggle');
      if (trialToggleBtn) trialToggleBtn.style.display = 'flex';
      setExtraTrialState(false, false);
      const grpBox = document.getElementById('extra-group-members');
      if (grpBox) grpBox.innerHTML = '';
      const students = await dbGetAll('students');
      const curSt = document.getElementById('extra-student').value;
      if ((!curSt || curSt === '__new_student__') && students.length > 0) {
        document.getElementById('extra-student').value = students[0].id;
      } else if (students.length === 0) {
        document.getElementById('extra-student').value = '__new_student__';
      }
      await renderStudents();
      const selectedSt = document.getElementById('extra-student').value || '__new_student__';
      await setupInlineLessonStudentEditor('extra', selectedSt, students);
      await setLessonModalFormat('extra', 'individual');
      await updateActiveDurationByStudent();
      updateExtraDateDisplay(formatDateISO(selectedDate));
      openModal('modal-extra-lesson');
      setTimeWheelValue('15:00');
      requestAnimationFrame(() => {
        captureLessonModalSnapshot('extra');
      });
    }

    async function openReschedule(lessonId, slotId, studentId, time, dateISO, subjectId = '', keepGroupBatch = false) {
      invalidateScheduleConflictCache();
      if (!keepGroupBatch) {
        activeGroupBatchItems = null;
      }
      activeLessonDateISO = dateISO || formatDateISO(selectedDate);
      activeLessonSubjectId = subjectId || '';
      activeInlineEditorPrefix = null;
      const extraAcc = document.getElementById('extra-profile-acc');
      if (extraAcc) {
        extraAcc.style.display = 'none';
        extraAcc.classList.remove('open');
      }
      const inlineMount = document.getElementById('extra-inline-editor-mount');
      if (inlineMount) inlineMount.innerHTML = '';
      document.getElementById('extra-modal-title').textContent = 'Перенести занятие';
      document.getElementById('reschedule-lesson-id').value = lessonId;
      document.getElementById('reschedule-slot-id').value = slotId;
      document.getElementById('extra-student').value = studentId;
      if (document.getElementById('extra-subject')) {
        document.getElementById('extra-subject').value = activeLessonSubjectId;
      }
      document.getElementById('extra-format-picker').style.display = 'none';
      document.getElementById('extra-group-section').style.display = 'none';
      document.getElementById('extra-student-group').style.display = 'none';
      const trialToggleBtn = document.getElementById('btn-extra-trial-toggle');
      if (trialToggleBtn) trialToggleBtn.style.display = 'none';
      setExtraTrialState(false, false);

      let resolvedSlotId = slotId || '';
      if (!resolvedSlotId && lessonId && !String(lessonId).startsWith('virtual_')) {
        const allLessons = await dbGetAll('lessons');
        const foundLesson = allLessons.find(l => l.id === lessonId);
        if (foundLesson && foundLesson.slotId) {
          resolvedSlotId = foundLesson.slotId;
          document.getElementById('reschedule-slot-id').value = resolvedSlotId;
        }
      }
      if (!resolvedSlotId && studentId && studentId !== '__guest__') {
        const allSlots = await dbGetAll('slots');
        const matchingSlot = allSlots.find(s =>
          s.studentId === studentId &&
          (!activeLessonSubjectId || (s.subjectId || '') === activeLessonSubjectId) &&
          s.time === time
        ) || allSlots.find(s =>
          s.studentId === studentId &&
          (!activeLessonSubjectId || (s.subjectId || '') === activeLessonSubjectId)
        );
        if (matchingSlot) {
          resolvedSlotId = matchingSlot.id;
          document.getElementById('reschedule-slot-id').value = resolvedSlotId;
        }
      }
      setRescheduleScope(null);
      document.getElementById('reschedule-scope-group').style.display = 'block';

      await updateActiveDurationByStudent();
      updateExtraDateDisplay(activeLessonDateISO);
      openModal('modal-extra-lesson');
      setTimeWheelValue(time);
      requestAnimationFrame(() => {
        captureLessonModalSnapshot('extra');
      });
    }

    async function openGroupHomeworkViewModal(itemsJson, dateISO) {
      let items = [];
      try { items = JSON.parse(itemsJson); } catch (e) {}
      if (!items.length) return;
      activeGroupBatchItems = items;
      const first = items[0];
      await openHomeworkViewModal(first.lessonId, first.slotId, first.studentId, first.time, dateISO, first.subjectId);
      document.getElementById('hw-view-subtitle').textContent = `Групповой урок (${items.length} уч.) • ${dateISO}, ${first.time}`;
      if (activeHomeworkModalCtx) {
        activeHomeworkModalCtx.groupBatchItems = items;
      }
    }

    async function openEditGroupHomeworkModal(itemsJson) {
      let items = [];
      try { items = JSON.parse(itemsJson); } catch (e) {}
      if (!items.length) return;
      activeGroupBatchItems = items;
      await openEditLessonHomeworkModal(items[0].lessonId);
      document.getElementById('hw-view-subtitle').textContent = `Групповой урок (${items.length} уч.) • ${items[0].time}`;
      if (activeHomeworkModalCtx) {
        activeHomeworkModalCtx.groupBatchItems = items;
      }
    }

    async function saveExtraOrReschedule() {
      const oldLessonId = document.getElementById('reschedule-lesson-id').value;
      const slotId = document.getElementById('reschedule-slot-id').value;
      let studentId = document.getElementById('extra-student').value;
      let subjectId = document.getElementById('extra-subject')?.value || activeLessonSubjectId || '';
      const newDate = document.getElementById('extra-date').value;
      const newTime = document.getElementById('extra-time').value;

      if (!newDate || !newTime) return;

      const ignoreLessonIdsForCheck = [];
      const ignoreSlotIdsForCheck = [];
      if (oldLessonId) {
        if (Array.isArray(activeGroupBatchItems) && activeGroupBatchItems.length > 0) {
          activeGroupBatchItems.forEach(it => {
            if (it.lessonId) ignoreLessonIdsForCheck.push(it.lessonId);
            if (it.slotId && rescheduleScope === 'series') ignoreSlotIdsForCheck.push(it.slotId);
          });
        } else {
          ignoreLessonIdsForCheck.push(oldLessonId);
          if (slotId && rescheduleScope === 'series') ignoreSlotIdsForCheck.push(slotId);
        }
      }

      const conflictOk = await checkScheduleConflict({
        mode: (oldLessonId && slotId && rescheduleScope === 'series') ? 'dow' : 'date',
        dateISO: newDate,
        dayOfWeek: (() => { const [ny, nm, nd] = newDate.split('-').map(Number); return new Date(ny, nm - 1, nd).getDay(); })(),
        startTime: newTime,
        duration: activeRescheduleDuration || 60,
        ignoreLessonIds: ignoreLessonIdsForCheck,
        ignoreSlotIds: ignoreSlotIdsForCheck
      });
      if (!conflictOk) return;

      if (oldLessonId === '__edit_extra_single__' || oldLessonId === '__edit_extra_group__') {
        await persistLessonProfileAccordionChanges();
        const isEditedTrial = document.getElementById('extra-is-trial')?.value === 'true';
        const itemsToUpdate = Array.isArray(activeGroupBatchItems) ? activeGroupBatchItems : [];
        for (const it of itemsToUpdate) {
          const allLessons = await dbGetAll('lessons');
          const targetLesson = allLessons.find(l => l.id === it.lessonId);
          if (targetLesson) {
            targetLesson.date = newDate;
            targetLesson.time = newTime;
            targetLesson.isTrial = isEditedTrial;
            await dbPut('lessons', targetLesson);
          }
        }
        activeGroupBatchItems = null;
        document.getElementById('reschedule-lesson-id').value = '';
        closeModal('modal-extra-lesson');
        showToast('Разовый урок обновлён');
        renderAll();
        return;
      }

      if (oldLessonId && Array.isArray(activeGroupBatchItems) && activeGroupBatchItems.length > 0) {
        if (slotId && !rescheduleScope) {
          const sw = document.getElementById('reschedule-scope-switch');
          const err = document.getElementById('reschedule-scope-error');
          if (sw) sw.classList.add('is-error');
          if (err) err.style.display = 'block';
          showToast('Выберите: только это занятие или это и будущие');
          return;
        }

        if (slotId && rescheduleScope === 'series') {
          const slots = await dbGetAll('slots');
          const allLessons = await dbGetAll('lessons');
          const [ny, nm, nd] = newDate.split('-').map(Number);
          const newDow = new Date(ny, nm - 1, nd).getDay();

          for (const it of activeGroupBatchItems) {
            if (!it.slotId) continue;
            const targetSlot = slots.find(s => s.id === it.slotId);
            if (targetSlot) {
              targetSlot.dayOfWeek = newDow;
              targetSlot.time = newTime;
              await dbPut('slots', targetSlot);
            }
            for (const l of allLessons) {
              if (l.slotId === it.slotId && l.date >= activeLessonDateISO && l.status !== 'completed') {
                await dbDelete('lessons', l.id);
              }
            }
          }
          activeGroupBatchItems = null;
          closeModal('modal-extra-lesson');
          showToast('Расписание группы обновлено для будущих уроков');
          renderAll();
          return;
        }

        for (let i = 0; i < activeGroupBatchItems.length; i++) {
          const it = activeGroupBatchItems[i];
          const finalOldId = it.lessonId.startsWith('virtual_') ? `les_old_${Date.now()}_${i}` : it.lessonId;
          await dbPut('lessons', {
            id: finalOldId,
            slotId: it.slotId || null,
            studentId: it.studentId,
            subjectId: it.subjectId || '',
            date: activeLessonDateISO,
            time: newTime,
            status: 'rescheduled',
            price: 0
          });
          await dbPut('lessons', {
            id: `les_${Date.now()}_${i}`,
            slotId: null,
            studentId: it.studentId,
            subjectId: it.subjectId || '',
            date: newDate,
            time: newTime,
            status: 'scheduled',
            isOneTimeReschedule: true,
            price: 0
          });
        }
        activeGroupBatchItems = null;
        closeModal('modal-extra-lesson');
        showToast('Групповой урок перенесён');
        renderAll();
        return;
      }

      const isTrialLesson = !oldLessonId && document.getElementById('extra-is-trial')?.value === 'true';

      if (!oldLessonId) {
        const lessonFmt = document.getElementById('extra-lesson-format')?.value || 'individual';
        if (lessonFmt === 'group') {
          const groupMembers = await persistGroupLessonMembers('extra');
          if (!groupMembers) return;
          for (let i = 0; i < groupMembers.length; i++) {
            await dbPut('lessons', {
              id: `les_${Date.now()}_${i}`,
              slotId: null,
              studentId: groupMembers[i].studentId,
              subjectId: groupMembers[i].subjectId,
              date: newDate,
              time: newTime,
              status: 'scheduled',
              isTrial: isTrialLesson,
              price: 0
            });
          }
          forceConfirmCloseSlotModal = false;
          closeModal('modal-extra-lesson');
          showToast(isTrialLesson ? `Пробный групповой урок добавлен (${groupMembers.length} уч.)` : `Групповой урок добавлен (${groupMembers.length} уч.)`);
          renderAll();
          return;
        }

        const savedInline = await persistInlineLessonStudent('extra');
        if (!savedInline) return;
        studentId = savedInline.studentId;
        subjectId = savedInline.subjectId;
        document.getElementById('extra-student').value = studentId;
      } else if (!studentId || studentId === '__new_student__') {
        showToast('Выберите ученика из списка или добавьте нового');
        return;
      }

      if (oldLessonId && !rescheduleScope) {
        const sw = document.getElementById('reschedule-scope-switch');
        const err = document.getElementById('reschedule-scope-error');
        if (sw) sw.classList.add('is-error');
        if (err) err.style.display = 'block';
        showToast('Выберите: только это занятие или это и будущие');
        return;
      }

      if (oldLessonId && rescheduleScope === 'series') {
        const [ny, nm, nd] = newDate.split('-').map(Number);
        const newDow = new Date(ny, nm - 1, nd).getDay();

        if (slotId) {
          const slots = await dbGetAll('slots');
          const targetSlot = slots.find(s => s.id === slotId);
          if (targetSlot) {
            targetSlot.dayOfWeek = newDow;
            targetSlot.time = newTime;
            await dbPut('slots', targetSlot);
          }

          const allLessons = await dbGetAll('lessons');
          for (const l of allLessons) {
            if (l.slotId === slotId && l.date >= activeLessonDateISO && l.status !== 'completed') {
              await dbDelete('lessons', l.id);
            }
          }
        } else {
          await dbDelete('lessons', oldLessonId);
          await dbPut('slots', {
            id: `sl_${Date.now()}`,
            studentId,
            subjectId,
            dayOfWeek: newDow,
            time: newTime,
            repeatWeeks: 1,
            startDate: newDate
          });
        }

        closeModal('modal-extra-lesson');
        showToast('Расписание обновлено для всех будущих уроков');
        renderAll();
        return;
      }

      if (oldLessonId && !slotId) {
        const allLessons = await dbGetAll('lessons');
        const existingSingle = allLessons.find(l => l.id === oldLessonId);
        if (existingSingle) {
          existingSingle.date = newDate;
          existingSingle.time = newTime;
          existingSingle.isOneTimeReschedule = true;
          await dbPut('lessons', existingSingle);
        }
      } else {
        if (oldLessonId) {
          const finalOldId = oldLessonId.startsWith('virtual_') ? 'les_old_' + Date.now() : oldLessonId;
          await dbPut('lessons', {
            id: finalOldId,
            slotId: slotId || null,
            studentId,
            subjectId,
            date: activeLessonDateISO,
            time: newTime,
            status: 'rescheduled',
            price: 0
          });
        }

        await dbPut('lessons', {
          id: 'les_' + Date.now(),
          slotId: null,
          studentId,
          subjectId,
          date: newDate,
          time: newTime,
          status: 'scheduled',
          isOneTimeReschedule: Boolean(oldLessonId),
          isTrial: isTrialLesson,
          price: 0
        });
      }

      document.getElementById('reschedule-lesson-id').value = '';
      document.getElementById('reschedule-slot-id').value = '';
      document.getElementById('reschedule-scope-group').style.display = 'none';
      document.getElementById('extra-student-group').style.display = 'block';
      document.getElementById('extra-modal-title').textContent = 'Разовый урок';

      closeModal('modal-extra-lesson');
      showToast(oldLessonId ? 'Урок перенесен' : (isTrialLesson ? 'Пробный урок добавлен (0 ₽)' : 'Разовый урок добавлен'));
      renderAll();
    }



    function updateTrialPriceOverlayDisplay() {
      const overlayEl = document.getElementById('trial-price-overlay');
      const isTrial = activeInlineEditorPrefix === 'extra' && document.getElementById('extra-is-trial')?.value === 'true';
      if (!overlayEl) return;

      if (isTrial && Number(savedPriceBeforeTrial || 0) > 0) {
        const formattedOld = Number(savedPriceBeforeTrial).toLocaleString('ru-RU');
        overlayEl.innerHTML = `<span class="trial-price-struck">${formattedOld} ₽</span><span class="trial-price-zero-pill">→ 0 ₽</span>`;
        overlayEl.style.display = 'inline-flex';
      } else if (isTrial) {
        overlayEl.innerHTML = `<span class="trial-price-zero-pill">Бесплатно</span>`;
        overlayEl.style.display = 'inline-flex';
      } else {
        overlayEl.style.display = 'none';
        overlayEl.innerHTML = '';
      }
    }

    function enforceTrialZeroPriceIfNeeded(incomingPrice = null) {
      const isTrial = activeInlineEditorPrefix === 'extra' && document.getElementById('extra-is-trial')?.value === 'true';
      const priceInput = document.getElementById('st-price');
      if (!isTrial || !priceInput) {
        updateTrialPriceOverlayDisplay();
        return;
      }
      const candidate = incomingPrice !== null ? Number(incomingPrice) : Number(priceInput.value);
      if (!Number.isNaN(candidate) && candidate > 0) {
        savedPriceBeforeTrial = String(candidate);
      }
      priceInput.value = '0';
      priceInput.readOnly = true;
      priceInput.classList.add('is-trial-locked');
      if (editorSubjects[activeSubjectIdx]) {
        editorSubjects[activeSubjectIdx].price = 0;
      }
      updateTrialPriceOverlayDisplay();
    }

    function setExtraTrialState(isTrial, restorePrice = true) {
      const hiddenEl = document.getElementById('extra-is-trial');
      const btnEl = document.getElementById('btn-extra-trial-toggle');
      const priceInput = document.getElementById('st-price');
      if (hiddenEl) hiddenEl.value = isTrial ? 'true' : 'false';
      if (btnEl) btnEl.classList.toggle('active', isTrial);

      if (priceInput) {
        if (isTrial) {
          if (priceInput.value !== '' && Number(priceInput.value) > 0) {
            savedPriceBeforeTrial = priceInput.value;
          }
          priceInput.value = '0';
          priceInput.readOnly = true;
          priceInput.classList.add('is-trial-locked');
        } else {
          priceInput.readOnly = false;
          priceInput.classList.remove('is-trial-locked');
          if (restorePrice && priceInput.value === '0') {
            priceInput.value = savedPriceBeforeTrial || '';
          }
          savedPriceBeforeTrial = '';
        }
        updateTrialPriceOverlayDisplay();
        onActiveSubjectFieldChange();
      }
    }

    function toggleExtraTrialLesson() {
      const cur = document.getElementById('extra-is-trial')?.value === 'true';
      setExtraTrialState(!cur, true);
    }
















































    // --- СВОИ ШАБЛОНЫ ПРЕДМЕТОВ И ВКЛАДКИ ПРЕДМЕТОВ УЧЕНИКА ---


    function getUserSubjectTemplates() {
      try {
        const list = JSON.parse(localStorage.getItem('tutor_user_subject_templates') || '[]');
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    }

    function setUserSubjectTemplates(list) {
      localStorage.setItem('tutor_user_subject_templates', JSON.stringify(Array.from(new Set(list))));
    }

    function toggleSubjectTemplateMenu(event) {
      event.stopPropagation();
      const dropdown = document.getElementById('subject-tpl-dropdown');
      if (!dropdown) return;
      const wasOpen = dropdown.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (!wasOpen) {
        renderSubjectTemplatesBar();
        dropdown.classList.add('open');
      }
    }

    function syncTemplateSaveButtonState(btnId, isSaved) {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      const wasSaved = btn.classList.contains('is-saved');
      btn.classList.toggle('is-saved', isSaved);
      if (isSaved) {
        btn.classList.remove('is-unsaved-pop');
        btn.innerHTML = `${svgIcon('check', 13)} <span>Выбрано</span>`;
        if (!wasSaved) {
          btn.style.animation = 'none';
          void btn.offsetWidth;
          btn.style.animation = '';
        }
      } else {
        btn.textContent = '+ В шаблон';
        if (wasSaved) {
          btn.classList.remove('is-unsaved-pop');
          void btn.offsetWidth;
          btn.classList.add('is-unsaved-pop');
        }
      }
      btn.disabled = isSaved;
    }

    function renderBalanceSelectPicker(balanceValue) {
      const hiddenEl = document.getElementById('st-balance');
      const csContainer = document.getElementById('cs-st-balance');
      const customWrap = document.getElementById('st-balance-custom-wrap');
      const customInput = document.getElementById('st-balance-custom-input');
      if (!hiddenEl || !csContainer) return;

      const numVal = Number(balanceValue ?? 0);
      hiddenEl.value = String(numVal);

      const pricePerLesson = Number(document.getElementById('st-price')?.value || 0);
      const presets = Array.of(0, 1, 2, 3, 4, 8);
      const isPreset = presets.includes(numVal);

      const options = presets.map(n => {
        const rubSuffix = (n > 0 && pricePerLesson > 0)
          ? ` <span style="color:var(--hint-color); font-weight:500;">(${(n * pricePerLesson).toLocaleString('ru-RU')} ₽)</span>`
          : '';
        return {
          value: String(n),
          label: `${n} ур.${rubSuffix}`
        };
      });
      options.push({ value: 'custom', label: '✎ Другое' });

      const selectedKey = isPreset ? String(numVal) : 'custom';
      if (customWrap) {
        customWrap.style.display = isPreset ? 'none' : 'block';
      }
      if (!isPreset && customInput && document.activeElement !== customInput) {
        customInput.value = String(numVal);
      }

      renderCustomSelect('cs-st-balance', null, options, selectedKey, (picked) => {
        if (picked === 'custom') {
          if (customWrap) customWrap.style.display = 'block';
          if (customInput) {
            customInput.value = isPreset ? '' : String(numVal);
            customInput.focus();
          }
        } else {
          if (customWrap) customWrap.style.display = 'none';
          hiddenEl.value = String(Number(picked));
          onActiveSubjectFieldChange();
        }
      });
    }

    function onCustomBalanceFieldInput() {
      const customInput = document.getElementById('st-balance-custom-input');
      const hiddenEl = document.getElementById('st-balance');
      if (!customInput || !hiddenEl) return;
      hiddenEl.value = customInput.value === '' ? '0' : String(Number(customInput.value));
      syncActiveSubjectToArray();
      renderSubjectTabsBar();
    }

    function updateSubjectTemplateButtonState() {
      const currentVal = (document.getElementById('st-subject')?.value || '').trim().toLowerCase();
      const templates = getUserSubjectTemplates();
      const isSaved = Boolean(currentVal) && templates.some(t => t.toLowerCase() === currentVal);
      syncTemplateSaveButtonState('btn-save-subject-tpl', isSaved);
    }

    function updatePriceTemplateButtonState() {
      const raw = (document.getElementById('st-price')?.value || '').trim();
      const num = Number(raw);
      const templates = getUserPriceTemplates();
      const isSaved = Boolean(raw) && num > 0 && templates.some(t => Number(t) === num);
      syncTemplateSaveButtonState('btn-save-price-tpl', isSaved);
    }

    function renderSubjectTemplatesBar() {
      updateSubjectTemplateButtonState();
      const menu = document.getElementById('subject-tpl-menu');
      if (!menu) return;
      const templates = getUserSubjectTemplates();
      const currentVal = (document.getElementById('st-subject')?.value || '').trim().toLowerCase();

      if (templates.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Пока нет сохранённых шаблонов.<br>Введите предмет выше и нажмите «+ В шаблон».</div>`;
        return;
      }

      menu.innerHTML = templates.map((tpl, idx) => {
        const isActive = tpl.toLowerCase() === currentVal;
        const safeTpl = tpl.replace(/"/g, '&quot;');
        return `
          <div class="subject-tpl-item ${isActive ? 'active' : ''}" onclick="applySubjectTemplate(${idx})">
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${safeTpl}</span>
            <button type="button" class="subject-tpl-del" onclick="deleteSubjectTemplate(event, ${idx})" title="Удалить шаблон">✕</button>
          </div>
        `;
      }).join('');
    }

    function saveCurrentSubjectAsTemplate() {
      const val = (document.getElementById('st-subject').value || '').trim();
      if (!val) {
        showToast('Сначала введите название предмета');
        return;
      }
      const list = getUserSubjectTemplates();
      if (list.some(item => item.toLowerCase() === val.toLowerCase())) {
        showToast('Такой шаблон уже есть');
        return;
      }
      list.push(val);
      setUserSubjectTemplates(list);
      renderSubjectTemplatesBar();
      showToast(`Шаблон «${val}» сохранён`);
    }

    function applySubjectTemplate(idx) {
      const list = getUserSubjectTemplates();
      if (!list[idx]) return;
      const subjEl = document.getElementById('st-subject');
      subjEl.value = list[idx];
      autoResizeTextarea(subjEl);
      onActiveSubjectFieldChange();
      document.getElementById('subject-tpl-dropdown')?.classList.remove('open');
    }

    function deleteSubjectTemplate(event, idx) {
      event.stopPropagation();
      const list = getUserSubjectTemplates();
      list.splice(idx, 1);
      setUserSubjectTemplates(list);
      renderSubjectTemplatesBar();
      showToast('Шаблон удалён');
    }

    // --- КОМПЛЕКСНЫЕ ШАБЛОНЫ ПРЕДМЕТА (НАЗВАНИЕ + ФОРМАТ + ЦЕНА + ДЛИТЕЛЬНОСТЬ) ---
    function getFullSubjectPresets() {
      try {
        const list = JSON.parse(localStorage.getItem('tutor_full_subject_presets') || '[]');
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    }

    function setFullSubjectPresets(list) {
      localStorage.setItem('tutor_full_subject_presets', JSON.stringify(list));
    }

    function togglePresetTemplateMenu(event) {
      event.stopPropagation();
      const dropdown = document.getElementById('preset-tpl-dropdown');
      if (!dropdown) return;
      const wasOpen = dropdown.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (!wasOpen) {
        renderFullSubjectPresetsMenu();
        dropdown.classList.add('open');
      }
    }

    function updateFullSubjectPresetButtonState() {
      const btn = document.getElementById('btn-save-full-preset');
      if (!btn) return;
      const subjName = (document.getElementById('st-subject')?.value || '').trim().toLowerCase();
      const priceVal = Number(document.getElementById('st-price')?.value || 0);
      const durVal = Number(document.getElementById('st-duration')?.value || 60);
      const fmtVal = document.getElementById('st-format')?.value || 'individual';
      const noteVal = (document.getElementById('st-subject-note')?.value || '').trim();

      const presets = getFullSubjectPresets();
      const isMatched = Boolean(subjName) && priceVal > 0 && presets.some(p =>
        (p.subject || '').trim().toLowerCase() === subjName &&
        (p.format || 'individual') === fmtVal &&
        Number(p.price || 0) === priceVal &&
        Number(p.duration || 60) === durVal &&
        (p.note || '').trim() === noteVal
      );

      btn.disabled = isMatched;
      if (isMatched) {
        btn.style.background = 'var(--green-bg)';
        btn.style.borderColor = 'rgba(36, 106, 83, 0.35)';
        btn.style.color = 'var(--green)';
        btn.textContent = 'Предмет уже в шаблонах';
      } else {
        btn.style.background = 'var(--secondary-bg)';
        btn.style.borderColor = '';
        btn.style.color = '';
        btn.innerHTML = `${svgIcon('save', 14)} Сохранить предмет в шаблон`;
      }
    }

    function renderFullSubjectPresetsMenu() {
      updateFullSubjectPresetButtonState();
      const menu = document.getElementById('preset-tpl-menu');
      if (!menu) return;
      const presets = getFullSubjectPresets();

      if (presets.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Пока нет сохранённых шаблонов предмета.<br>Заполните поля ниже и нажмите «${svgIcon('save', 13)} Сохранить предмет в шаблон».</div>`;
        return;
      }

      menu.innerHTML = presets.map((p, idx) => {
        const fmtIcon = p.format === 'group' ? svgIcon('users', 14) : svgIcon('user', 14);
        const priceTxt = Number(p.price || 0).toLocaleString('ru-RU');
        const durTxt = Number(p.duration || 60);
        const notePreview = (p.note || '').trim() ? ` • ${escapeHtml(p.note.trim())}` : '';
        return `
          <div class="subject-tpl-item" onclick="applyFullSubjectPreset(${idx})">
            <div style="min-width:0; flex:1;">
              <div style="font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:flex; align-items:center; gap:6px;"><span style="color:var(--button-color); display:inline-flex;">${fmtIcon}</span><span>${escapeHtml(p.subject)}</span></div>
              <div style="font-size:11px; color:var(--hint-color); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${priceTxt} ₽ • ${durTxt} мин${notePreview}</div>
            </div>
            <button type="button" class="subject-tpl-del" onclick="deleteFullSubjectPreset(event, ${idx})" title="Удалить шаблон">✕</button>
          </div>
        `;
      }).join('');
    }



    function saveFullSubjectPreset() {
      syncActiveSubjectToArray();
      const cur = editorSubjects[activeSubjectIdx];
      const subjName = (cur?.subject || '').trim();
      const priceVal = Number(cur?.price || 0);
      const durVal = Number(cur?.duration || 60);
      const fmtVal = cur?.format || 'individual';
      const noteVal = (cur?.note || '').trim();

      if (!subjName) {
        showToast('Введите название предмета');
        return;
      }
      if (!priceVal || priceVal <= 0) {
        showToast('Укажите стоимость занятия');
        return;
      }

      const list = getFullSubjectPresets();
      const existingIdx = list.findIndex(
        p => p.subject.toLowerCase() === subjName.toLowerCase() && p.format === fmtVal && Number(p.price) === priceVal && Number(p.duration) === durVal && (p.note || '').trim() === noteVal
      );
      if (existingIdx !== -1) {
        showToast('Такой шаблон предмета уже сохранён');
        return;
      }

      list.push({
        subject: subjName,
        format: fmtVal,
        price: priceVal,
        duration: durVal,
        note: noteVal
      });
      setFullSubjectPresets(list);
      renderFullSubjectPresetsMenu();
      showToast(`Шаблон «${subjName}» сохранён`);
    }

    function applyFullSubjectPreset(idx) {
      const list = getFullSubjectPresets();
      const preset = list[idx];
      if (!preset || !editorSubjects[activeSubjectIdx]) return;

      const presetPriceNum = Number(preset.price || 0);
      isCustomDurationExplicitlyPicked = true;
      editorSubjects[activeSubjectIdx] = {
        ...editorSubjects[activeSubjectIdx],
        subject: preset.subject,
        format: preset.format || 'individual',
        price: presetPriceNum,
        duration: Number(preset.duration || 60),
        note: preset.note || ''
      };
      loadActiveSubjectToForm();
      enforceTrialZeroPriceIfNeeded(presetPriceNum);
      document.getElementById('preset-tpl-dropdown')?.classList.remove('open');
      if (activeInlineEditorPrefix === 'extra') {
        updateActiveDurationByStudent();
      } else if (activeInlineEditorPrefix === 'slot') {
        updateAllSlotEntryRanges();
      }
      showToast(`Применён шаблон «${preset.subject}»`);
    }

    function deleteFullSubjectPreset(event, idx) {
      event.stopPropagation();
      const list = getFullSubjectPresets();
      list.splice(idx, 1);
      setFullSubjectPresets(list);
      renderFullSubjectPresetsMenu();
      showToast('Шаблон предмета удалён');
    }

    // --- СВОИ ШАБЛОНЫ СТОИМОСТИ ---
    function getUserPriceTemplates() {
      try {
        const list = JSON.parse(localStorage.getItem('tutor_user_price_templates') || '[]');
        return Array.isArray(list) ? list : [];
      } catch (e) {
        return [];
      }
    }

    function setUserPriceTemplates(list) {
      localStorage.setItem('tutor_user_price_templates', JSON.stringify(Array.from(new Set(list))));
    }

    function togglePriceTemplateMenu(event) {
      event.stopPropagation();
      const dropdown = document.getElementById('price-tpl-dropdown');
      if (!dropdown) return;
      const wasOpen = dropdown.classList.contains('open');
      document.querySelectorAll('.custom-select.open, .st-quick-add.open, .subject-tpl-dropdown.open').forEach(el => el.classList.remove('open'));
      if (!wasOpen) {
        renderPriceTemplatesBar();
        dropdown.classList.add('open');
      }
    }

    function renderPriceTemplatesBar() {
      updatePriceTemplateButtonState();
      const menu = document.getElementById('price-tpl-menu');
      if (!menu) return;
      const templates = getUserPriceTemplates();
      const currentVal = Number(document.getElementById('st-price')?.value || 0);

      if (templates.length === 0) {
        menu.innerHTML = `<div style="padding:10px; font-size:12px; color:var(--hint-color); text-align:center;">Пока нет сохранённых цен.<br>Введите сумму выше и нажмите «+ В шаблон».</div>`;
        return;
      }

      menu.innerHTML = templates.map((priceVal, idx) => {
        const num = Number(priceVal);
        const isActive = currentVal > 0 && num === currentVal;
        return `
          <div class="subject-tpl-item ${isActive ? 'active' : ''}" onclick="applyPriceTemplate(${idx})">
            <span>${num.toLocaleString('ru-RU')} ₽</span>
            <button type="button" class="subject-tpl-del" onclick="deletePriceTemplate(event, ${idx})" title="Удалить шаблон">✕</button>
          </div>
        `;
      }).join('');
    }

    function saveCurrentPriceAsTemplate() {
      const raw = document.getElementById('st-price').value.trim();
      const num = Number(raw);
      if (!raw || !num || num <= 0) {
        showToast('Сначала введите стоимость занятия');
        return;
      }
      const list = getUserPriceTemplates();
      if (list.some(item => Number(item) === num)) {
        showToast('Такой шаблон цены уже есть');
        return;
      }
      list.push(num);
      setUserPriceTemplates(list);
      renderPriceTemplatesBar();
      showToast(`Шаблон «${num.toLocaleString('ru-RU')} ₽» сохранён`);
    }

    function applyPriceTemplate(idx) {
      const list = getUserPriceTemplates();
      if (list[idx] === undefined) return;
      const pickedPrice = Number(list[idx]);
      document.getElementById('st-price').value = String(pickedPrice);
      enforceTrialZeroPriceIfNeeded(pickedPrice);
      onActiveSubjectFieldChange();
      document.getElementById('price-tpl-dropdown')?.classList.remove('open');
    }

    function deletePriceTemplate(event, idx) {
      event.stopPropagation();
      const list = getUserPriceTemplates();
      list.splice(idx, 1);
      setUserPriceTemplates(list);
      renderPriceTemplatesBar();
      showToast('Шаблон удалён');
    }

    function resetSlotDayEntries() {
      const container = document.getElementById('slot-days-container');
      if (!container) return;
      container.innerHTML = '';
      slotDayEntryCounter = 0;
      addSlotDayEntry('1', '16:00', '1');
    }



    function getActiveSlotDuration() {
      if (editingSlotDurationOverride !== null) {
        return Number(editingSlotDurationOverride || 60);
      }
      if (activeInlineEditorPrefix === 'slot' && editorSubjects[activeSubjectIdx]) {
        return Number(editorSubjects[activeSubjectIdx].duration || 60);
      }
      return Number(document.getElementById('st-duration')?.value || 60);
    }

    function scheduleSlotEntryConflictCheck(uid) {
      clearTimeout(slotConflictTimers[uid]);
      slotConflictTimers[uid] = setTimeout(() => {
        updateSlotEntryRangeBanner(uid);
      }, 60);
    }

    async function updateSlotEntryRangeBanner(uid) {
      const card = document.getElementById(uid);
      const timeInput = document.getElementById(`val-time-${uid}`);
      const rangeEl = document.getElementById(`range-${uid}`);
      if (!timeInput || !rangeEl) return;
      const start = timeInput.value || '16:00';
      const dur = getActiveSlotDuration();
      const end = getEndTime(start, dur);

      const bannerEl = rangeEl.closest('.time-range-banner');
      const wheelEl = bannerEl?.nextElementSibling;
      const dowVal = Number(card?.querySelector('.slot-entry-day')?.value ?? 1);
      const editIdsRaw = document.getElementById('edit-slot-ids')?.value || '';
      let ignoreSlotIds = [];
      if (editIdsRaw) {
        try { ignoreSlotIds = JSON.parse(editIdsRaw); } catch (e) {}
      }

      const conflicts = await findScheduleConflicts({
        mode: 'dow',
        dayOfWeek: dowVal,
        startTime: start,
        duration: dur,
        ignoreSlotIds
      });
      const hasConflict = conflicts.length > 0;
      if (bannerEl) bannerEl.classList.toggle('is-conflict', hasConflict);
      if (wheelEl) wheelEl.classList.toggle('is-conflict', hasConflict);
      rangeEl.textContent = `${start} — ${end}`;
      const noteEl = document.getElementById(`conflict-note-${uid}`);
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

    function updateAllSlotEntryRanges() {
      document.querySelectorAll('#slot-days-container .slot-day-entry').forEach(card => {
        updateSlotEntryRangeBanner(card.id);
      });
    }

    function initSlotEntryTimeWheel(uid, initialTime = '16:00') {
      const hCol = document.getElementById(`wh-${uid}`);
      const mCol = document.getElementById(`wm-${uid}`);
      const hiddenEl = document.getElementById(`val-time-${uid}`);
      if (!hCol || !mCol || !hiddenEl) return;

      let hHtml = '';
      for (let h = 0; h < 24; h++) {
        const val = String(h).padStart(2, '0');
        hHtml += `<div class="wheel-item" onclick="scrollWheelTo('wh-${uid}', ${h})">${val}</div>`;
      }
      hCol.innerHTML = hHtml;

      let mHtml = '';
      for (let m = 0; m < 60; m += 5) {
        const val = String(m).padStart(2, '0');
        mHtml += `<div class="wheel-item" onclick="scrollWheelTo('wm-${uid}', ${m / 5})">${val}</div>`;
      }
      mCol.innerHTML = mHtml;

      const sync = () => {
        const hIdx = Math.max(0, Math.min(23, Math.round(hCol.scrollTop / 40)));
        const mIdx = Math.max(0, Math.min(11, Math.round(mCol.scrollTop / 40)));
        hCol.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === hIdx));
        mCol.querySelectorAll('.wheel-item').forEach((item, i) => item.classList.toggle('active', i === mIdx));
        hiddenEl.value = `${String(hIdx).padStart(2, '0')}:${String(mIdx * 5).padStart(2, '0')}`;
        const rangeEl = document.getElementById(`range-${uid}`);
        if (rangeEl) {
          rangeEl.textContent = `${hiddenEl.value} — ${getEndTime(hiddenEl.value, getActiveSlotDuration())}`;
        }
        scheduleSlotEntryConflictCheck(uid);
      };

      hCol.addEventListener('scroll', sync, { passive: true });
      mCol.addEventListener('scroll', sync, { passive: true });
      bindSingleStepWheel(hCol, 23);
      bindSingleStepWheel(mCol, 11);

      const [hRaw, mRaw] = (initialTime || '16:00').split(':').map(Number);
      const h = Math.max(0, Math.min(23, hRaw || 0));
      const mIdx = Math.min(11, Math.round((mRaw || 0) / 5));
      hiddenEl.value = `${String(h).padStart(2, '0')}:${String(mIdx * 5).padStart(2, '0')}`;
      updateSlotEntryRangeBanner(uid);

      requestAnimationFrame(() => {
        scrollWheelTo(`wh-${uid}`, h, false);
        scrollWheelTo(`wm-${uid}`, mIdx, false);
        sync();
      });
    }

    function addSlotDayEntry(defaultDay = '1', defaultTime = '16:00', defaultFreq = '1') {
      const container = document.getElementById('slot-days-container');
      if (!container) return;
      slotDayEntryCounter += 1;
      const uid = `slot-entry-${slotDayEntryCounter}`;
      const dayHiddenId = `val-day-${uid}`;
      const dayCsId = `cs-day-${uid}`;
      const freqHiddenId = `val-freq-${uid}`;
      const freqCsId = `cs-freq-${uid}`;
      const customWrapId = `custom-freq-wrap-${uid}`;
      const customInputId = `custom-freq-input-${uid}`;

      const card = document.createElement('div');
      card.className = 'slot-day-entry';
      card.id = uid;
      card.innerHTML = `
        <div class="slot-day-entry-head">
          <span class="slot-day-entry-title">День ${container.children.length + 1}</span>
          <button type="button" class="btn btn-sm btn-red slot-day-remove-btn" style="width:auto; padding:2px 8px; font-size:11px;" onclick="removeSlotDayEntry('${uid}')">Удалить</button>
        </div>
        <div class="form-group">
          <label>День недели</label>
          <input type="hidden" id="${dayHiddenId}" class="slot-entry-day" value="${defaultDay}" />
          <div class="custom-select" id="${dayCsId}"></div>
        </div>
        <div class="form-group">
          <label>Время занятия</label>
          <input type="hidden" id="val-time-${uid}" class="slot-entry-time" value="${defaultTime}" />
          <div class="time-range-banner" style="background:var(--secondary-bg);">
            <div class="time-range-top-row">
              <span style="color:var(--hint-color);">Начало и конец:</span>
              <strong id="range-${uid}">${defaultTime} — ${getEndTime(defaultTime, getActiveSlotDuration())}</strong>
            </div>
            <span id="conflict-note-${uid}" class="time-conflict-sub" style="display:none; text-align:left;"></span>
          </div>
          <div class="wheel-picker" style="background:var(--secondary-bg);">
            <div class="wheel-highlight" style="background:var(--bg-color);"></div>
            <div class="wheel-fade-top" style="background:linear-gradient(to bottom, var(--secondary-bg) 15%, transparent);"></div>
            <div class="wheel-col" id="wh-${uid}"></div>
            <div class="wheel-sep">:</div>
            <div class="wheel-col" id="wm-${uid}"></div>
            <div class="wheel-fade-bottom" style="background:linear-gradient(to top, var(--secondary-bg) 15%, transparent);"></div>
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>Частота повторения</label>
          <input type="hidden" id="${freqHiddenId}" class="slot-entry-freq" value="${defaultFreq}" />
          <div class="custom-select" id="${freqCsId}"></div>
          <div id="${customWrapId}" style="display:none; margin-top:8px;">
            <label>Повторять каждые (недель)</label>
            <input type="number" id="${customInputId}" class="slot-entry-custom-weeks" min="1" max="52" value="3" placeholder="Например: 3" />
          </div>
        </div>
      `;
      container.appendChild(card);
      initSlotEntryTimeWheel(uid, defaultTime);

      const dayOptions = [
        { value: '1', label: 'Понедельник' },
        { value: '2', label: 'Вторник' },
        { value: '3', label: 'Среда' },
        { value: '4', label: 'Четверг' },
        { value: '5', label: 'Пятница' },
        { value: '6', label: 'Суббота' },
        { value: '0', label: 'Воскресенье' }
      ];

      const startWrap = document.createElement('div');
      startWrap.className = 'form-group';
      startWrap.style.marginTop = '10px';
      startWrap.style.marginBottom = '0';
      const initialStartISO = formatDateISO(new Date());
      startWrap.innerHTML = `
        <label>Дата начала уроков</label>
        <input type="hidden" id="val-start-${uid}" class="slot-entry-start-date" value="${initialStartISO}" />
        <button type="button" class="date-picker-trigger" style="background:var(--secondary-bg);" onclick="openSlotStartDateCalendar('${uid}')">
          <span id="disp-start-${uid}">Выберите дату</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--hint-color); flex-shrink:0;">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
        </button>
      `;
      card.appendChild(startWrap);
      updateSlotEntryStartDateDisplay(uid, initialStartISO);

      renderCustomSelect(dayCsId, dayHiddenId, dayOptions, defaultDay, () => {
        updateSlotEntryRangeBanner(uid);
      });

      const freqOptions = [
        { value: '1', label: 'Раз в неделю' },
        { value: '2', label: 'Раз в 2 недели' },
        { value: 'custom', label: `${svgIcon('gear', 14)} Свой вариант...` }
      ];
      renderCustomSelect(freqCsId, freqHiddenId, freqOptions, defaultFreq, (pickedFreq) => {
        const wrap = document.getElementById(customWrapId);
        if (wrap) {
          wrap.style.display = pickedFreq === 'custom' ? 'block' : 'none';
        }
      });

      refreshSlotDayEntryHeaders();
    }

    function removeSlotDayEntry(uid) {
      const el = document.getElementById(uid);
      if (el) el.remove();
      refreshSlotDayEntryHeaders();
    }

    function refreshSlotDayEntryHeaders() {
      const container = document.getElementById('slot-days-container');
      if (!container) return;
      const cards = Array.from(container.children);
      cards.forEach((card, idx) => {
        const titleEl = card.querySelector('.slot-day-entry-title');
        if (titleEl) titleEl.textContent = cards.length > 1 ? `День ${idx + 1}` : 'Расписание занятия';
        const remBtn = card.querySelector('.slot-day-remove-btn');
        if (remBtn) remBtn.style.display = cards.length > 1 ? 'inline-flex' : 'none';
      });
    }

    function initStaticModalSelects() {
      resetSlotDayEntries();
    }

    // --- ВКЛАДКА 3: РАСПИСАНИЕ ---
    function updateSubjectSelectorForStudent(prefix, studentId, studentsList) {
      const group = document.getElementById(`${prefix}-subject-group`);
      const hiddenEl = document.getElementById(`${prefix}-subject`);
      if (!group || !hiddenEl) return;

      const st = (studentsList || []).find(s => s.id === studentId);
      if (!st) {
        group.style.display = 'none';
        hiddenEl.value = '';
        return;
      }

      const subjs = normalizeStudentSubjects(st);
      if (subjs.length <= 1) {
        group.style.display = 'none';
        hiddenEl.value = subjs[0]?.id || '';
        return;
      }

      group.style.display = 'block';
      const opts = subjs.map((item, idx) => ({
        value: item.id,
        label: `📘 ${item.subject || `Предмет ${idx + 1}`} (${Number(item.price || 0).toLocaleString('ru-RU')} ₽ • ост. ${Number(item.balance ?? 0)} ур.)`
      }));
      const validVal = opts.some(o => o.value === hiddenEl.value) ? hiddenEl.value : opts[0].value;
      renderCustomSelect(`cs-${prefix}-subject`, `${prefix}-subject`, opts, validVal, () => {
        if (prefix === 'extra') updateActiveDurationByStudent();
      });
    }

    async function openEditGroupFromStudentsTab(slotIdsJson) {
      let ids = [];
      try { ids = JSON.parse(slotIdsJson); } catch (e) {}
      if (!ids.length) return;

      const [slots, students] = await Promise.all([dbGetAll('slots'), dbGetAll('students')]);
      const groupSlots = slots.filter(s => ids.includes(s.id));
      if (!groupSlots.length) return;

      invalidateScheduleConflictCache();
      const firstSlot = groupSlots[0];
      const firstSt = students.find(s => s.id === firstSlot.studentId);
      const firstSubj = firstSt ? getStudentSubjectInfo(firstSt, firstSlot.subjectId || '') : null;

      document.getElementById('edit-slot-ids').value = JSON.stringify(ids);
      document.getElementById('slot-modal-title').textContent = 'Редактировать группу';
      document.getElementById('btn-save-slot').textContent = 'Сохранить изменения';
      document.getElementById('btn-add-slot-day').style.display = 'inline-flex';
      document.querySelector('#modal-slot .lesson-format-picker').style.display = 'none';
      document.getElementById('slot-group-section').style.display = 'block';
      document.getElementById('slot-student-group').style.display = 'none';

      mountSharedEditorTo('slot');
      const infoSec = document.getElementById('shared-student-info-section');
      const subjSec = document.getElementById('shared-student-subjects-section');
      if (infoSec) infoSec.style.display = 'none';
      if (subjSec) subjSec.style.display = 'block';

      editorSubjects = [{
        id: firstSubj?.id || 'subj_grp',
        subject: firstSubj?.subject || '',
        format: 'group',
        price: firstSubj?.price ?? '',
        duration: Number(firstSubj?.duration || 60),
        balance: 0,
        note: firstSubj?.note || ''
      }];
      activeSubjectIdx = 0;
      loadActiveSubjectToForm();

      const membersBox = document.getElementById('slot-group-members');
      membersBox.innerHTML = '';
      groupMemberCounter = 0;
      const uniqueMemberMap = new Map();
      groupSlots.forEach(sl => {
        if (!uniqueMemberMap.has(sl.studentId)) {
          uniqueMemberMap.set(sl.studentId, sl.subjectId || '');
        }
      });

      for (const [mStId, mSubjId] of uniqueMemberMap.entries()) {
        await addGroupMemberRow('slot');
        const lastCard = membersBox.lastElementChild;
        if (!lastCard) continue;
        const hiddenInput = lastCard.querySelector('.grp-member-student-id');
        const csWrap = lastCard.querySelector('.custom-select');
        const newFields = lastCard.querySelector('.group-member-new-fields');
        const balInput = lastCard.querySelector('.grp-member-balance');
        const mSt = students.find(s => s.id === mStId);
        const mSubj = mSt ? getStudentSubjectInfo(mSt, mSubjId) : null;
        if (hiddenInput && csWrap) {
          const newStudentOptionHtml = `<span style="display:inline-flex; align-items:center; gap:6px; color:var(--button-color); font-weight:700;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg> Новый ученик</span>`;
          const opts = [{ value: '__new_student__', label: newStudentOptionHtml }, ...students.map(s => ({ value: s.id, label: s.name }))];
          renderCustomSelect(csWrap.id, hiddenInput.id, opts, mStId, (pickedVal) => {
            if (newFields) newFields.style.display = pickedVal === '__new_student__' ? 'block' : 'none';
          });
        }
        if (newFields) newFields.style.display = 'none';
        if (balInput && mSubj) {
          renderGroupMemberBalancePicker(lastCard.id, Number(mSubj.balance ?? 0));
        }
      }

      const scheduleCombos = new Map();
      groupSlots.forEach(sl => {
        const key = `${sl.dayOfWeek}_${sl.time}_${sl.repeatWeeks || 1}_${sl.startDate || ''}`;
        if (!scheduleCombos.has(key)) scheduleCombos.set(key, sl);
      });

      const container = document.getElementById('slot-days-container');
      container.innerHTML = '';
      slotDayEntryCounter = 0;
      for (const sl of scheduleCombos.values()) {
        const rw = Math.max(1, Number(sl.repeatWeeks || 1));
        const freqKey = rw === 1 ? '1' : (rw === 2 ? '2' : 'custom');
        addSlotDayEntry(String(sl.dayOfWeek), sl.time, freqKey);
        const entryCard = container.lastElementChild;
        if (entryCard && sl.startDate) {
          updateSlotEntryStartDateDisplay(entryCard.id, sl.startDate);
        }
      }

      openModal('modal-slot');
      requestAnimationFrame(() => {
        updateAllSlotEntryRanges();
        captureLessonModalSnapshot('slot');
      });
    }

    async function openEditScheduleRegularSlot(slotIdsJson) {
      let ids = [];
      try { ids = JSON.parse(slotIdsJson); } catch (e) {}
      if (!ids.length) return;

      const [slots, students] = await Promise.all([dbGetAll('slots'), dbGetAll('students')]);
      const targetSlots = slots.filter(s => ids.includes(s.id));
      if (!targetSlots.length) return;

      invalidateScheduleConflictCache();
      const firstSlot = targetSlots[0];
      const st = students.find(s => s.id === firstSlot.studentId);
      const subjInfo = st ? getStudentSubjectInfo(st, firstSlot.subjectId || '') : null;
      editingSlotDurationOverride = Number(subjInfo?.duration || 60);

      document.getElementById('edit-slot-ids').value = JSON.stringify(ids);
      document.getElementById('slot-modal-title').textContent = 'Редактировать регулярный урок';
      document.getElementById('btn-save-slot').textContent = 'Сохранить изменения';
      document.getElementById('btn-add-slot-day').style.display = 'inline-flex';
      document.querySelector('#modal-slot .lesson-format-picker').style.display = 'none';
      document.getElementById('slot-group-section').style.display = 'none';
      document.getElementById('slot-student-group').style.display = 'none';

      const inlineMount = document.getElementById('slot-inline-editor-mount');
      if (inlineMount) inlineMount.innerHTML = '';
      if (st) {
        const isGroupSlot = targetSlots.length > 1 || subjInfo?.format === 'group';
        activeGroupBatchItems = targetSlots.map(s => ({ studentId: s.studentId, subjectId: s.subjectId || '' }));
        await mountLessonProfileAccordionEditor('slot', {
          student: st,
          subjectId: subjInfo?.id || '',
          isGroup: isGroupSlot,
          memberCount: targetSlots.length
        });
      }

      const container = document.getElementById('slot-days-container');
      container.innerHTML = '';
      slotDayEntryCounter = 0;
      const rw = Math.max(1, Number(firstSlot.repeatWeeks || 1));
      const freqKey = rw === 1 ? '1' : (rw === 2 ? '2' : 'custom');
      addSlotDayEntry(String(firstSlot.dayOfWeek), firstSlot.time, freqKey);

      const entryCard = container.querySelector('.slot-day-entry');
      if (entryCard) {
        const uid = entryCard.id;
        if (freqKey === 'custom') {
          const wrap = document.getElementById(`custom-freq-wrap-${uid}`);
          const inp = document.getElementById(`custom-freq-input-${uid}`);
          if (wrap) wrap.style.display = 'block';
          if (inp) inp.value = String(rw);
        }
        if (firstSlot.startDate) {
          updateSlotEntryStartDateDisplay(uid, firstSlot.startDate);
        }
      }

      openModal('modal-slot');
      requestAnimationFrame(async () => {
        if (entryCard) {
          await updateSlotEntryRangeBanner(entryCard.id);
        }
        captureLessonModalSnapshot('slot');
      });
    }

    async function openEditScheduleExtraLesson(lessonIdsJson) {
      let ids = [];
      try { ids = JSON.parse(lessonIdsJson); } catch (e) {}
      if (!ids.length) return;

      const [lessons, students] = await Promise.all([dbGetAll('lessons'), dbGetAll('students')]);
      const targetLessons = lessons.filter(l => ids.includes(l.id));
      if (!targetLessons.length) return;

      const first = targetLessons[0];
      const st = students.find(s => s.id === first.studentId);
      const subjInfo = st ? getStudentSubjectInfo(st, first.subjectId || '') : null;

      activeGroupBatchItems = targetLessons.map(l => ({
        lessonId: l.id,
        slotId: '',
        studentId: l.studentId,
        subjectId: l.subjectId || '',
        time: l.time
      }));

      activeInlineEditorPrefix = null;
      const inlineMount = document.getElementById('extra-inline-editor-mount');
      if (inlineMount) inlineMount.innerHTML = '';

      document.getElementById('extra-modal-title').textContent = 'Редактировать разовый урок';
      document.getElementById('reschedule-lesson-id').value = targetLessons.length > 1 ? '__edit_extra_group__' : '__edit_extra_single__';
      document.getElementById('reschedule-slot-id').value = '';
      document.getElementById('reschedule-scope-group').style.display = 'none';
      document.getElementById('extra-format-picker').style.display = 'none';
      document.getElementById('extra-group-section').style.display = 'none';
      document.getElementById('extra-student-group').style.display = 'none';

      if (st) {
        const isGroupExtra = targetLessons.length > 1;
        await mountLessonProfileAccordionEditor('extra', {
          student: st,
          subjectId: subjInfo?.id || '',
          isGroup: isGroupExtra,
          memberCount: targetLessons.length
        });
      } else {
        const extraAcc = document.getElementById('extra-profile-acc');
        if (extraAcc) extraAcc.style.display = 'none';
      }

      const trialBtn = document.getElementById('btn-extra-trial-toggle');
      if (trialBtn) trialBtn.style.display = 'flex';
      setExtraTrialState(Boolean(first.isTrial), false);

      activeRescheduleDuration = Number(subjInfo?.duration || 60);
      updateExtraDateDisplay(first.date);
      openModal('modal-extra-lesson');
      setTimeWheelValue(first.time);
      requestAnimationFrame(() => {
        captureLessonModalSnapshot('extra');
      });
    }

  
    function toggleSlotSubjAccordion() {
      const acc = document.getElementById('slot-edit-subj-accordion');
      if (acc) acc.classList.toggle('open');
    }

    function updateSlotInlineSubjSummary() {
      const nameVal = (document.getElementById('slot-inline-subj-name')?.value || '').trim() || 'Предмет';
      const priceVal = Number(document.getElementById('slot-inline-subj-price')?.value || 0);
      const durVal = Math.max(5, Number(document.getElementById('slot-inline-subj-duration')?.value || 60));
      const sumEl = document.getElementById('slot-subj-acc-summary');
      if (sumEl) {
        sumEl.textContent = `Параметры предмета: ${priceVal.toLocaleString('ru-RU')} ₽ • ${durVal} мин`;
      }
      const bannerMetaEl = document.getElementById('slot-banner-subj-meta');
      if (bannerMetaEl) {
        bannerMetaEl.textContent = `${nameVal} • ${priceVal.toLocaleString('ru-RU')} ₽ • ${durVal} мин`;
      }
    }

    function setSlotInlineSubjDuration(mins, triggerUpdate = true) {
      const durInput = document.getElementById('slot-inline-subj-duration');
      if (durInput) durInput.value = String(mins);
      document.querySelectorAll('#slot-edit-subj-accordion .slot-dur-chip').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.dur) === Number(mins));
      });
      if (triggerUpdate) onSlotInlineSubjFieldInput();
    }

    function onSlotInlineSubjFieldInput() {
      const durVal = Math.max(5, Number(document.getElementById('slot-inline-subj-duration')?.value || 60));
      editingSlotDurationOverride = durVal;
      document.querySelectorAll('#slot-edit-subj-accordion .slot-dur-chip').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.dur) === durVal);
      });
      updateSlotInlineSubjSummary();
      updateAllSlotEntryRanges();
    }

    async function persistEditedSlotInlineSubject() {
      if (!editingSlotSubjMeta) return;
      const newName = (document.getElementById('slot-inline-subj-name')?.value || '').trim();
      const newPrice = Number(document.getElementById('slot-inline-subj-price')?.value || 0);
      const newDur = Math.max(5, Number(document.getElementById('slot-inline-subj-duration')?.value || 60));

      const changed = newName !== editingSlotSubjMeta.initialName || newPrice !== editingSlotSubjMeta.initialPrice || newDur !== editingSlotSubjMeta.initialDuration;
      if (!changed) return;

      const allStudents = await dbGetAll('students');
      const updatedStudentIds = new Set();
      for (const pair of editingSlotSubjMeta.slots) {
        const key = `${pair.studentId}_${pair.subjectId}`;
        if (updatedStudentIds.has(key)) continue;
        updatedStudentIds.add(key);

        const st = allStudents.find(s => s.id === pair.studentId);
        if (!st) continue;
        const subjList = normalizeStudentSubjects(st);
        const targetSubj = pair.subjectId
          ? (subjList.find(s => s.id === pair.subjectId) || subjList[0])
          : subjList[0];
        if (targetSubj) {
          if (newName) targetSubj.subject = newName;
          if (!Number.isNaN(newPrice) && newPrice >= 0) targetSubj.price = newPrice;
          targetSubj.duration = newDur;
        }
        const primary = subjList[0];
        st.subjects = subjList;
        st.subject = subjList.map(s => s.subject).filter(Boolean).join(', ') || st.subject;
        if (primary) {
          st.price = Number(primary.price || 0);
          st.duration = Number(primary.duration || 60);
        }
        await dbPut('students', st);
      }
      editingSlotSubjMeta = null;
    }

    async function saveSlot() {
      const entryEls = Array.from(document.querySelectorAll('#slot-days-container .slot-day-entry'));
      if (entryEls.length === 0) return;

      const parsedEntries = [];
      for (const el of entryEls) {
        const dayOfWeek = Number(el.querySelector('.slot-entry-day')?.value ?? 1);
        const time = el.querySelector('.slot-entry-time')?.value || '';
        const freqVal = el.querySelector('.slot-entry-freq')?.value || '1';
        const startDate = el.querySelector('.slot-entry-start-date')?.value || formatDateISO(new Date());
        let repeatWeeks = 1;
        if (freqVal === '2') {
          repeatWeeks = 2;
        } else if (freqVal === 'custom') {
          repeatWeeks = Math.max(1, Number(el.querySelector('.slot-entry-custom-weeks')?.value || 1));
        }
        if (!time) {
          showToast('Укажите время начала занятия');
          return;
        }
        parsedEntries.push({ dayOfWeek, time, repeatWeeks, startDate });
      }

      const editIdsRaw = document.getElementById('edit-slot-ids')?.value || '';
      let ignoreEditSlotIds = [];
      if (editIdsRaw) {
        try { ignoreEditSlotIds = JSON.parse(editIdsRaw); } catch (e) {}
      }
      const slotDurForCheck = getActiveSlotDuration();
      for (const entry of parsedEntries) {
        const isFree = await checkScheduleConflict({
          mode: 'dow',
          dayOfWeek: entry.dayOfWeek,
          startTime: entry.time,
          duration: slotDurForCheck,
          ignoreSlotIds: ignoreEditSlotIds
        });
        if (!isFree) return;
      }

      if (editIdsRaw) {
        let editIds = [];
        try { editIds = JSON.parse(editIdsRaw); } catch (e) {}
        const isGroupEditVisible = document.getElementById('slot-group-section')?.style.display !== 'none';
        if (isGroupEditVisible && editIds.length > 0) {
          const groupMembers = await persistGroupLessonMembers('slot');
          if (!groupMembers) return;
          for (const oldId of editIds) {
            await dbDelete('slots', oldId);
          }
          let idxCounter = 0;
          for (const member of groupMembers) {
            for (const item of parsedEntries) {
              idxCounter += 1;
              await dbPut('slots', {
                id: `sl_${Date.now()}_${idxCounter}`,
                studentId: member.studentId,
                subjectId: member.subjectId,
                dayOfWeek: item.dayOfWeek,
                time: item.time,
                repeatWeeks: item.repeatWeeks,
                startDate: item.startDate
              });
            }
          }
          document.getElementById('edit-slot-ids').value = '';
          closeModal('modal-slot');
          showToast('Группа обновлена');
          renderAll();
          return;
        }
        const updatedItem = parsedEntries[0];
        if (editIds.length > 0 && updatedItem) {
          const allSlots = await dbGetAll('slots');
          const templateSlots = [];
          for (const slotId of editIds) {
            const target = allSlots.find(s => s.id === slotId);
            if (target) {
              templateSlots.push({ studentId: target.studentId, subjectId: target.subjectId || '' });
              target.dayOfWeek = updatedItem.dayOfWeek;
              target.time = updatedItem.time;
              target.repeatWeeks = updatedItem.repeatWeeks;
              target.startDate = updatedItem.startDate;
              await dbPut('slots', target);
            }
          }
          if (parsedEntries.length > 1) {
            let extraCounter = 0;
            for (let eIdx = 1; eIdx < parsedEntries.length; eIdx++) {
              const extraDay = parsedEntries[eIdx];
              for (const tpl of templateSlots) {
                extraCounter += 1;
                await dbPut('slots', {
                  id: `sl_${Date.now()}_${extraCounter}`,
                  studentId: tpl.studentId,
                  subjectId: tpl.subjectId,
                  dayOfWeek: extraDay.dayOfWeek,
                  time: extraDay.time,
                  repeatWeeks: extraDay.repeatWeeks,
                  startDate: extraDay.startDate
                });
              }
            }
          }
        }
        await persistLessonProfileAccordionChanges();
        document.getElementById('edit-slot-ids').value = '';
        closeModal('modal-slot');
        showToast('Занятие обновлено');
        renderAll();
        return;
      }

      const lessonFmt = document.getElementById('slot-lesson-format')?.value || 'individual';
      if (lessonFmt === 'group') {
        const groupMembers = await persistGroupLessonMembers('slot');
        if (!groupMembers) return;
        let idxCounter = 0;
        for (const member of groupMembers) {
          for (const item of parsedEntries) {
            idxCounter += 1;
            await dbPut('slots', {
              id: `sl_${Date.now()}_${idxCounter}`,
              studentId: member.studentId,
              subjectId: member.subjectId,
              dayOfWeek: item.dayOfWeek,
              time: item.time,
              repeatWeeks: item.repeatWeeks,
              startDate: item.startDate
            });
          }
        }
        closeModal('modal-slot');
        showToast(`Групповое занятие добавлено (${groupMembers.length} уч.)`);
        renderAll();
        return;
      }

      const savedInline = await persistInlineLessonStudent('slot');
      if (!savedInline) return;

      document.getElementById('slot-student').value = savedInline.studentId;

      for (let i = 0; i < parsedEntries.length; i++) {
        const item = parsedEntries[i];
        await dbPut('slots', {
          id: `sl_${Date.now()}_${i}`,
          studentId: savedInline.studentId,
          subjectId: savedInline.subjectId,
          dayOfWeek: item.dayOfWeek,
          time: item.time,
          repeatWeeks: item.repeatWeeks,
          startDate: item.startDate
        });
      }

      forceConfirmCloseSlotModal = false;
      closeModal('modal-slot');
      showToast(parsedEntries.length > 1 ? `Добавлено занятий: ${parsedEntries.length}` : 'Добавлено в расписание');
      renderAll();
    }

    async function deleteSlot(id, triggerEl = null) {
      const [slots, students] = await Promise.all([dbGetAll('slots'), dbGetAll('students')]);
      const slot = slots.find(s => s.id === id);
      const st = slot ? students.find(s => s.id === slot.studentId) : null;
      const subjInfo = (st && slot) ? getStudentSubjectInfo(st, slot.subjectId || '') : null;

      let detailsLine = 'Выбранный постоянный слот будет удалён из постоянного расписания.';
      if (slot && st) {
        const dayLabel = DAYS_FULL[Number(slot.dayOfWeek)] || '';
        const endTime = getEndTime(slot.time, Number(subjInfo?.duration || 60));
        const subjPart = (subjInfo?.subject || '').trim() ? ` (${subjInfo.subject.trim()})` : '';
        detailsLine = `Урок ${dayLabel}, ${slot.time}–${endTime} • ${st.name}${subjPart} будет удалён из постоянного расписания.`;
      }

      const clearHighlight = highlightAgendaCardTemporarily(triggerEl);
      const ok = await showConfirmDialog({
        title: 'Удалить регулярный урок?',
        message: detailsLine,
        confirmText: 'Удалить',
        iconHtml: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
        iconClass: 'confirm-icon-danger'
      });
      clearHighlight();
      if (!ok) return;
      await dbDelete('slots', id);
      showToast('Слот удален');
      renderAll();
    }
    
    async function deleteGroupSlots(idsJson, triggerEl = null) {
      let ids = [];
      try { ids = JSON.parse(idsJson); } catch (e) {}
      if (!ids.length) return;
      const [slots, students] = await Promise.all([dbGetAll('slots'), dbGetAll('students')]);
      const firstSlot = slots.find(s => ids.includes(s.id));
      const firstSt = firstSlot ? students.find(s => s.id === firstSlot.studentId) : null;
      const subjInfo = (firstSt && firstSlot) ? getStudentSubjectInfo(firstSt, firstSlot.subjectId || '') : null;

      let detailsLine = `Регулярное занятие будет удалено из постоянного расписания для всей группы (${ids.length} уч.).`;
      if (firstSlot) {
        const dayLabel = DAYS_FULL[Number(firstSlot.dayOfWeek)] || '';
        const endTime = getEndTime(firstSlot.time, Number(subjInfo?.duration || 60));
        const subjName = (subjInfo?.subject || '').trim() || 'Групповой урок';
        detailsLine = `Занятие ${dayLabel}, ${firstSlot.time}–${endTime} • ${subjName} (${ids.length} уч.) будет удалено из постоянного расписания.`;
      }

      const clearHighlight = highlightAgendaCardTemporarily(triggerEl);
      const ok = await showConfirmDialog({
        title: 'Удалить групповой урок?',
        message: detailsLine,
        confirmText: 'Удалить',
        iconHtml: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
        iconClass: 'confirm-icon-danger'
      });
      clearHighlight();
      if (!ok) return;
      for (const id of ids) {
        await dbDelete('slots', id);
      }
      showToast('Групповое занятие удалено');
      renderAll();
    }

    async function deleteGroupExtraLessons(idsJson, triggerEl = null) {
      let ids = [];
      try { ids = JSON.parse(idsJson); } catch (e) {}
      if (!ids.length) return;
      const clearHighlight = highlightAgendaCardTemporarily(triggerEl);
      const ok = await showConfirmDialog({
        title: 'Удалить разовый урок группы?',
        message: `Подсвеченный разовый урок будет удалён для всей группы (${ids.length} уч.).`,
        confirmText: 'Удалить',
        icon: '👥'
      });
      clearHighlight();
      if (!ok) return;
      for (const id of ids) {
        await dbDelete('lessons', id);
      }
      showToast('Разовый групповой урок удалён');
      renderAll();
    }

    async function deleteExtraLesson(id, triggerEl = null) {
      const clearHighlight = highlightAgendaCardTemporarily(triggerEl);
      const ok = await showConfirmDialog({
        title: 'Удалить разовый урок?',
        message: 'Подсвеченный разовый урок будет удалён из расписания.',
        confirmText: 'Удалить',
        icon: '🗓️'
      });
      clearHighlight();
      if (!ok) return;
      await dbDelete('lessons', id);
      showToast('Разовый урок удален');
      renderAll();
    }
