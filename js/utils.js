    function triggerHaptic(type = 'light') {
      try {
        const hf = (tg || window.Telegram?.WebApp)?.HapticFeedback;
        if (!hf) return;
        if (type === 'selection' && typeof hf.selectionChanged === 'function') {
          hf.selectionChanged();
        } else if ((type === 'success' || type === 'warning' || type === 'error') && typeof hf.notificationOccurred === 'function') {
          hf.notificationOccurred(type);
        } else if (typeof hf.impactOccurred === 'function') {
          hf.impactOccurred(type);
        }
      } catch (e) {}
    }
    function formatDateISO(date) {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    function formatDateHuman(date) {
      const todayISO = formatDateISO(new Date());
      const targetISO = formatDateISO(date);
      const dayName = DAYS_FULL[date.getDay()];
      const dStr = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
      return todayISO === targetISO ? `Сегодня, ${dStr}` : `${dayName}, ${dStr}`;
    }
        function svgIcon(name, size = 15) {
      const icons = {
        user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
        bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
        card: '<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
        clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
        refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
        undo: '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
        edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
        gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
        trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
        clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>',
        x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'
      };
      const inner = icons[name] || '';
      return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; flex-shrink:0;">${inner}</svg>`;
    }
        function autoResizeTextarea(el) {
      if (!el) return;
      el.style.height = 'auto';
      el.style.height = `${Math.max(44, el.scrollHeight)}px`;
    }
        function getBalanceBadge(balance) {
      const bal = Number(balance ?? 0);
      if (bal < 0) {
        return `<span class="status-pill status-red">Долг: ${Math.abs(bal)} ур.</span>`;
      } else if (bal === 0) {
        return `<span class="status-pill status-neutral">Оплачено: 0 ур.</span>`;
      } else {
        return `<span class="status-pill status-green">Оплачено: ${bal} ур.</span>`;
      }
    }
        function getEndTime(startTime, durationMin) {
      const [h, m] = startTime.split(':').map(Number);
      return minutesToTime(h * 60 + m + Number(durationMin || 60));
    }
        function formatDurationShort(durationMin) {
      const mins = Number(durationMin || 60);
      if (mins < 60) return `${mins} мин`;
      const hours = +(mins / 60).toFixed(1);
      return `${hours} ч`;
    }
    function timeToMinutes(timeStr) {
      const [h, m] = (timeStr || '00:00').split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    }
    function formatGapDuration(mins) {
      if (mins < 60) return `${mins} мин`;
      const h = Math.floor(mins / 60);
      const rem = mins % 60;
      return rem === 0 ? `${h} ч` : `${h} ч ${rem} мин`;
    }
    function pluralizeLessons(count) {
      const n = Math.abs(Number(count || 0));
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return `${n} урок`;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} урока`;
      return `${n} уроков`;
    }
    function formatAgendaDayHeader(dateObj, todayISO) {
      const iso = formatDateISO(dateObj);
      const dayName = DAYS_FULL[dateObj.getDay()].toLowerCase();
      const dStr = dateObj.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
      if (iso === todayISO) {
        return `<span class="today-tag">Сегодня</span>, ${dStr}, ${dayName}`;
      }
      return `${dStr}, ${dayName}`;
    }
    function getStudentSubjectInfo(st, subjectId) {
      const list = normalizeStudentSubjects(st);
      if (subjectId) {
        const found = list.find(s => s.id === subjectId);
        if (found) return found;
      }
      return list[0];
    }
    function isSlotActiveOnDate(slot, dateObj) {
      if (Number(slot.dayOfWeek) !== dateObj.getDay()) return false;
      const intervalWeeks = Math.max(1, Number(slot.repeatWeeks || 1));

      if (slot.startDate) {
        const [ay, am, ad] = slot.startDate.split('-').map(Number);
        const anchorDate = new Date(ay, am - 1, ad);
        anchorDate.setHours(0, 0, 0, 0);
        const target = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
        const diffDays = Math.round((target - anchorDate) / 86400000);
        if (diffDays < 0) return false;
        if (intervalWeeks === 1) return true;
        const diffWeeks = Math.round(diffDays / 7);
        return diffWeeks % intervalWeeks === 0;
      }

      if (intervalWeeks === 1) return true;
      const todayAnchor = new Date();
      todayAnchor.setHours(0, 0, 0, 0);
      const target = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
      const diffDays = Math.round((target - todayAnchor) / 86400000);
      if (diffDays < 0) return false;
      const diffWeeks = Math.round(diffDays / 7);
      return diffWeeks % intervalWeeks === 0;
    }
        function escapeHtml(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
        function minutesToTime(totalMin) {
      const h = Math.floor(totalMin / 60) % 24;
      const m = totalMin % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
        function formatMonthPrefLabel(pref) {
      if (!pref || !pref.includes('-')) return '';
      const [yStr, mStr] = pref.split('-');
      const mIdx = Math.max(0, Math.min(11, Number(mStr) - 1));
      return `${MONTHS_NOMINATIVE[mIdx]} ${yStr}`;
    }
        function formatPercentHundredths(val) {
      const rounded = Math.round(val * 100) / 100;
      return rounded.toFixed(2).replace(/\.?0+$/, '');
    }