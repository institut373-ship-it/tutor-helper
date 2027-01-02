    function initTelegramWebApp() {
      try {
        if (window.TelegramWebviewProxy && typeof window.TelegramWebviewProxy.postEvent === 'function') {
          window.TelegramWebviewProxy.postEvent('web_app_ready', '');
          window.TelegramWebviewProxy.postEvent('web_app_expand', '');
          window.TelegramWebviewProxy.postEvent('web_app_setup_swipe_behavior', JSON.stringify({ allow_vertical_swipe: false }));
        }
        tg = window.Telegram?.WebApp;
        if (tg) {
          tg.ready();
          tg.expand();
          if (typeof tg.disableVerticalSwipes === 'function') {
            tg.disableVerticalSwipes();
          }
          const curTheme = localStorage.getItem('tutor_theme') === 'dark' ? 'dark' : 'light';
          syncTelegramThemeColors(curTheme);
        }
      } catch (e) {}
    }


    

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initTelegramWebApp, { once: true });
    } else {
      initTelegramWebApp();
    }

   

    function initDB() {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open('TutorAssistantDB', 2);
        request.onupgradeneeded = (e) => {
          const database = e.target.result;
          if (!database.objectStoreNames.contains('students')) {
            database.createObjectStore('students', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('slots')) {
            database.createObjectStore('slots', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('lessons')) {
            database.createObjectStore('lessons', { keyPath: 'id' });
          }
          if (!database.objectStoreNames.contains('groups')) {
            database.createObjectStore('groups', { keyPath: 'id' });
          }
        };
        request.onsuccess = (e) => {
          db = e.target.result;
          resolve(db);
        };
        request.onerror = (e) => reject(e);
      });
    }



    function markAllTabsDirty(exceptTab = null) {
      Object.keys(dirtyTabsMap).forEach(k => {
        if (k !== exceptTab) dirtyTabsMap[k] = true;
      });
    }

    function invalidateDbMemoryCache(storeName = null) {
      if (storeName) {
        delete dbMemoryCache[storeName];
      } else {
        Object.keys(dbMemoryCache).forEach(k => delete dbMemoryCache[k]);
      }
      markAllTabsDirty();
      invalidateScheduleConflictCache();
    }

    function dbGetAll(storeName) {
      if (!db) return Promise.resolve(Array.of());
      if (Array.isArray(dbMemoryCache[storeName])) {
        return Promise.resolve(dbMemoryCache[storeName].map(item => ({ ...item })));
      }
      return new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => {
          const res = req.result || [];
          dbMemoryCache[storeName] = res;
          resolve(res.map(item => ({ ...item })));
        };
      });
    }

    function dbPut(storeName, item) {
      invalidateDbMemoryCache(storeName);
      return new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(item);
        tx.oncomplete = () => resolve();
      });
    }

    function dbDelete(storeName, id) {
      invalidateDbMemoryCache(storeName);
      return new Promise((resolve) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(id);
        tx.oncomplete = () => resolve();
      });
    }

    async function seedDemoData() {
      const students = await dbGetAll('students');
      if (students.length === 0 && !localStorage.getItem('tutor_seeded')) {
        const s1 = {
          id: 'st_1',
          name: 'Анна Морозова',
          subject: 'Математика (ЕГЭ)',
          price: 1800,
          duration: 60,
          payType: 'single',
          balance: 0,
          contact: '@anna_m',
          note: 'Готовимся к профилю, упор на 2 часть',
          subjects: [{ id: 'subj_1', subject: 'Математика (ЕГЭ)', price: 1800, duration: 60, payType: 'single', balance: 0, format: 'individual' }]
        };
        const s2 = {
          id: 'st_2',
          name: 'Максим Волков',
          subject: 'Английский язык',
          price: 1500,
          duration: 90,
          payType: 'single',
          balance: 0,
          contact: '+79991234567',
          note: 'Уровень B1, разговорная практика',
          subjects: [{ id: 'subj_2', subject: 'Английский язык', price: 1500, duration: 90, payType: 'single', balance: 0, format: 'individual' }]
        };
        await dbPut('students', s1);
        await dbPut('students', s2);

        const todayDow = new Date().getDay();
        await dbPut('slots', { id: 'sl_1', studentId: 'st_1', subjectId: 'subj_1', dayOfWeek: todayDow, time: '16:00' });
        await dbPut('slots', { id: 'sl_2', studentId: 'st_2', subjectId: 'subj_2', dayOfWeek: todayDow, time: '18:30' });
        localStorage.setItem('tutor_seeded', 'true');
      }
    }
        function invalidateScheduleConflictCache() {
      scheduleConflictCache = null;
      scheduleConflictCacheTs = 0;
    }

    async function getScheduleConflictData() {
      const now = Date.now();
      if (scheduleConflictCache && (now - scheduleConflictCacheTs) < 4000) {
        return scheduleConflictCache;
      }
      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      scheduleConflictCache = {
        studentMap: Object.fromEntries(students.map(s => [s.id, s])),
        slots,
        lessons
      };
      scheduleConflictCacheTs = now;
      return scheduleConflictCache;
    }

    async function findScheduleConflicts({ mode, dateISO = '', dayOfWeek = null, startTime, duration = 60, ignoreSlotIds = [], ignoreLessonIds = [] }) {
      const { studentMap, slots, lessons } = await getScheduleConflictData();
      const newStart = timeToMinutes(startTime);
      const newEnd = newStart + Number(duration || 60);
      const overlaps = (s1, e1, s2, e2) => s1 < e2 && s2 < e1;

      const rawEntries = [];

      if (mode === 'date' && dateISO) {
        const [y, m, d] = dateISO.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d);
        const dayLessons = lessons.filter(l => l.date === dateISO && l.status !== 'canceled' && l.status !== 'rescheduled' && !ignoreLessonIds.includes(l.id));

        for (const l of dayLessons) {
          const st = studentMap[l.studentId];
          const subjInfo = st ? getStudentSubjectInfo(st, l.subjectId || '') : null;
          const dur = subjInfo ? Number(subjInfo.duration || 60) : 60;
          const sMin = timeToMinutes(l.time);
          const eMin = sMin + dur;
          if (overlaps(newStart, newEnd, sMin, eMin)) {
            rawEntries.push({
              prefix: '',
              timeRange: `${l.time}–${getEndTime(l.time, dur)}`,
              name: l.studentId === '__guest__' ? (l.guestName || 'Разовый ученик') : (st ? st.name : 'Ученик'),
              subject: (subjInfo?.subject || '').trim(),
              isGroup: Boolean(subjInfo && subjInfo.format === 'group')
            });
          }
        }

        const handledSlotIds = new Set(lessons.filter(l => l.date === dateISO).map(l => l.slotId).filter(Boolean));
        for (const sl of slots) {
          if (ignoreSlotIds.includes(sl.id) || handledSlotIds.has(sl.id)) continue;
          if (!isSlotActiveOnDate(sl, dateObj)) continue;
          const st = studentMap[sl.studentId];
          if (!st) continue;
          const subjInfo = getStudentSubjectInfo(st, sl.subjectId || '');
          const dur = Number(subjInfo?.duration || 60);
          const sMin = timeToMinutes(sl.time);
          const eMin = sMin + dur;
          if (overlaps(newStart, newEnd, sMin, eMin)) {
            rawEntries.push({
              prefix: '',
              timeRange: `${sl.time}–${getEndTime(sl.time, dur)}`,
              name: st.name,
              subject: (subjInfo?.subject || '').trim(),
              isGroup: Boolean(subjInfo && subjInfo.format === 'group')
            });
          }
        }
      } else if (mode === 'dow' && dayOfWeek !== null) {
        for (const sl of slots) {
          if (ignoreSlotIds.includes(sl.id)) continue;
          if (Number(sl.dayOfWeek) !== Number(dayOfWeek)) continue;
          const st = studentMap[sl.studentId];
          if (!st) continue;
          const subjInfo = getStudentSubjectInfo(st, sl.subjectId || '');
          const dur = Number(subjInfo?.duration || 60);
          const sMin = timeToMinutes(sl.time);
          const eMin = sMin + dur;
          if (overlaps(newStart, newEnd, sMin, eMin)) {
            rawEntries.push({
              prefix: `${DAYS_FULL[dayOfWeek]}, `,
              timeRange: `${sl.time}–${getEndTime(sl.time, dur)}`,
              name: st.name,
              subject: (subjInfo?.subject || '').trim(),
              isGroup: Boolean(subjInfo && subjInfo.format === 'group')
            });
          }
        }
      }

      const groupedMap = new Map();
      for (const item of rawEntries) {
        if (item.isGroup) {
          const gKey = `${item.prefix}|${item.timeRange}|${item.subject.toLowerCase()}`;
          if (!groupedMap.has(gKey)) {
            groupedMap.set(gKey, { ...item, count: 0 });
          }
          groupedMap.get(gKey).count += 1;
        } else {
          const sKey = `single|${item.prefix}|${item.timeRange}|${item.name}|${item.subject}`;
          if (!groupedMap.has(sKey)) {
            groupedMap.set(sKey, { ...item, count: 1 });
          }
        }
      }

      const lines = [];
      for (const entry of groupedMap.values()) {
        if (entry.isGroup) {
          const subjText = entry.subject ? `: ${entry.subject}` : '';
          lines.push(`${entry.prefix}${entry.timeRange} • Групповой урок${subjText} (${entry.count} уч.)`);
        } else {
          const subjText = entry.subject ? ` (${entry.subject})` : '';
          lines.push(`${entry.prefix}${entry.timeRange} • ${entry.name}${subjText}`);
        }
      }
      return lines;
    }

    async function checkScheduleConflict(params) {
      const conflicts = await findScheduleConflicts(params);
      if (conflicts.length === 0) return true;
      return await showConfirmDialog({
        title: 'Это время уже занято',
        message: `Обнаружено пересечение с расписанием:\n${conflicts.join('\n')}\n\nВы точно хотите поставить занятие на это время?`,
        confirmText: 'Да, поставить',
        cancelText: 'Изменить время',
        icon: 'alert',
        danger: false
      });
    }
    async function exportBackup() {
      const data = {
        version: 3,
        exportedAt: new Date().toISOString(),
        students: await dbGetAll('students'),
        groups: await dbGetAll('groups'),
        slots: await dbGetAll('slots'),
        lessons: await dbGetAll('lessons')
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tutor_backup_${formatDateISO(new Date())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Файл бэкапа скачан');
    }

    function dbClearStore(storeName) {
      invalidateDbMemoryCache(storeName);
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = (e) => reject(e);
      });
    }

    function importBackup(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = JSON.parse(e.target.result);
          if (!Array.isArray(data.students) || !Array.isArray(data.slots) || !Array.isArray(data.lessons)) {
            throw new Error('Неверный формат');
          }
          await dbClearStore('students');
          await dbClearStore('groups');
          await dbClearStore('slots');
          await dbClearStore('lessons');
          for (const s of data.students) await dbPut('students', s);
          if (Array.isArray(data.groups)) {
            for (const g of data.groups) await dbPut('groups', g);
          }
          for (const sl of data.slots) await dbPut('slots', sl);
          for (const l of data.lessons) await dbPut('lessons', l);
          showToast('База успешно восстановлена!');
          if (typeof renderAll === 'function') await renderAll();
        } catch (err) {
          showToast('Ошибка чтения файла бэкапа');
        } finally {
          event.target.value = '';
        }
      };
      reader.readAsText(file);
    }
