
    function setScheduleFilter(mode) {
      scheduleFilterMode = mode === 'regular' ? 'regular' : 'all';
      document.querySelectorAll('#schedule-filter-chips .filter-chip').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === scheduleFilterMode);
      });
      renderSchedule();
    }

    async function renderSchedule() {
      const [students, slots, lessons] = await Promise.all([
        dbGetAll('students'),
        dbGetAll('slots'),
        dbGetAll('lessons')
      ]);
      const studentMap = Object.fromEntries(students.map(s => [s.id, s]));
      const container = document.getElementById('schedule-list');

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const next7DaysISO = new Set();
      for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        next7DaysISO.add(formatDateISO(d));
      }

      container.innerHTML = ORDERED_DAYS.map(dow => {
        const regularItems = slots
          .filter(s => Number(s.dayOfWeek) === dow && studentMap[s.studentId])
          .map(s => {
            const st = studentMap[s.studentId];
            const subjInfo = getStudentSubjectInfo(st, s.subjectId || '');
            const rw = Math.max(1, Number(s.repeatWeeks || 1));
            return {
              id: s.id,
              type: 'regular',
              repeatWeeks: rw,
              time: s.time,
              name: st.name,
              format: subjInfo.format || 'individual',
              subjectName: (subjInfo.subject || '').trim(),
              priceText: `${Number(subjInfo.price || 0).toLocaleString('ru-RU')} ₽`,
              duration: Number(subjInfo.duration || 60)
            };
          });

        const extraItems = scheduleFilterMode === 'regular'
          ? []
          : lessons
              .filter(l => l.status === 'scheduled' && !l.slotId && next7DaysISO.has(l.date))
              .filter(l => {
                const [y, m, d] = l.date.split('-').map(Number);
                return new Date(y, m - 1, d).getDay() === dow;
              })
              .map(l => {
                const isGuest = l.studentId === '__guest__';
                const st = isGuest ? null : studentMap[l.studentId];
                if (!isGuest && !st) return null;
                const subjInfo = isGuest ? null : getStudentSubjectInfo(st, l.subjectId || '');
                const shortDate = l.date.split('-').reverse().slice(0, 2).join('.');
                const isTrial = Boolean(l.isTrial);
                return {
                  id: l.id,
                  type: 'extra',
                  isTrial,
                  isOneTimeReschedule: Boolean(l.isOneTimeReschedule),
                  dateLabel: shortDate,
                  time: l.time,
                  name: isGuest ? (l.guestName || 'Разовый ученик') : st.name,
                  format: isGuest ? 'individual' : (subjInfo.format || 'individual'),
                  subjectName: isGuest ? (isTrial ? 'Пробный урок' : 'Разовый урок') : (subjInfo.subject || '').trim(),
                  priceText: isTrial ? '0 ₽' : `${Number(isGuest ? (l.guestPrice || l.price || 0) : (subjInfo.price || 0)).toLocaleString('ru-RU')} ₽`,
                  duration: isGuest ? 60 : Number(subjInfo.duration || 60)
                };
              })
              .filter(Boolean);

        const daySlots = [...regularItems, ...extraItems].sort((a, b) => a.time.localeCompare(b.time));

        const freeWindowItems = [];
        for (let i = 0; i < daySlots.length - 1; i++) {
          const dur1 = daySlots[i].duration;
          const [h1, m1] = daySlots[i].time.split(':').map(Number);
          const end1Min = h1 * 60 + m1 + dur1;

          const [h2, m2] = daySlots[i + 1].time.split(':').map(Number);
          const start2Min = h2 * 60 + m2;

          const freeMin = start2Min - end1Min;
          if (freeMin > 0) {
            freeWindowItems.push(`${minutesToTime(end1Min)}–${daySlots[i + 1].time} (${formatGapDuration(freeMin)})`);
          }
        }
        const windowsHtml = freeWindowItems.length > 0
          ? `<div class="free-window" style="display:flex; align-items:flex-start; gap:6px; margin-bottom:8px;">${svgIcon('clock', 14)} <span><b>${freeWindowItems.length > 1 ? 'Свободные окна:' : 'Свободное окно:'}</b> ${freeWindowItems.join(' • ')}</span></div>`
          : '';

        const groupedScheduleUnits = [];
        const schedBuckets = {};
        daySlots.forEach(s => {
          if (s.format === 'group') {
            const k = `${s.type}__${s.time}__${s.subjectName.toLowerCase()}__${s.dateLabel || ''}`;
            if (!schedBuckets[k]) {
              schedBuckets[k] = { isGroup: true, items: [] };
              groupedScheduleUnits.push(schedBuckets[k]);
            }
            schedBuckets[k].items.push(s);
          } else {
            groupedScheduleUnits.push({ isGroup: false, items: [s] });
          }
        });

        const slotsHtml = groupedScheduleUnits.length > 0
          ? groupedScheduleUnits.map(unit => {
              const s = unit.items[0];
              const isGroup = unit.isGroup;

              const topRightFreqBadge = s.type === 'regular'
                ? (s.repeatWeeks === 1
                  ? `<span class="status-pill status-neutral" style="font-size:11px; padding:2px 8px;">раз в неделю</span>`
                  : `<span class="status-pill status-neutral" style="font-size:11px; padding:2px 8px;">раз в ${s.repeatWeeks} нед.</span>`)
                : (s.isTrial
                  ? `<span class="status-pill status-green" style="font-size:11px; padding:2px 8px;">Пробный (${s.dateLabel})</span>`
                  : (s.isOneTimeReschedule
                    ? `<span class="status-pill status-yellow" style="font-size:11px; padding:2px 8px;">Перенос (${s.dateLabel})</span>`
                    : `<span class="status-pill status-yellow" style="font-size:11px; padding:2px 8px;">Разовый (${s.dateLabel})</span>`));

              const endTimeStr = getEndTime(s.time, s.duration);
              const subjectPart = s.subjectName ? ` • <span class="agenda-subject">${escapeHtml(s.subjectName)}</span>` : '';

              let studentLineHtml = `<span class="agenda-student-name">${svgIcon('user', 14)} ${escapeHtml(s.name)}</span>`;
              const singleIdsJson = escapeHtml(JSON.stringify([s.id]));
              let editAction = s.type === 'extra'
                ? `openEditScheduleExtraLesson('${singleIdsJson}')`
                : `openEditScheduleRegularSlot('${singleIdsJson}')`;
              let delAction = s.type === 'extra' ? `deleteExtraLesson('${s.id}', this)` : `deleteSlot('${s.id}', this)`;
              let displayPriceText = s.priceText;

              if (isGroup) {
                const totalGroupPrice = unit.items.reduce((sum, it) => sum + (parseInt(String(it.priceText).replace(/\D/g, ''), 10) || 0), 0);
                displayPriceText = `${totalGroupPrice.toLocaleString('ru-RU')} ₽`;
                const modalKey = registerGroupModalPayload({
                  title: `${s.subjectName || 'Групповой урок'} • ${s.time}–${endTimeStr}`,
                  subtitle: `${DAYS_FULL[dow]} (${unit.items.length} уч.)`,
                  members: unit.items.map(it => ({
                    name: it.name,
                    price: parseInt(String(it.priceText).replace(/\D/g, ''), 10) || 0
                  }))
                });
                studentLineHtml = `<button type="button" class="btn-view-group-students" onclick="openGroupStudentsModal('${modalKey}')">${svgIcon('users', 14)} Посмотреть учеников (${unit.items.length})</button>`;
                const idsJson = escapeHtml(JSON.stringify(unit.items.map(it => it.id)));
                editAction = s.type === 'extra'
                  ? `openEditScheduleExtraLesson('${idsJson}')`
                  : `openEditScheduleRegularSlot('${idsJson}')`;
                delAction = s.type === 'extra'
                  ? `deleteGroupExtraLessons('${idsJson}', this)`
                  : `deleteGroupSlots('${idsJson}', this)`;
              }

              const extraCardClass = s.type === 'extra' ? ' is-extra-schedule' : '';

              return `
                <div class="agenda-card${extraCardClass}" style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                  <div class="agenda-info-col">
                    <div class="agenda-top-line">
                      ${s.time}–${endTimeStr}${subjectPart}
                    </div>
                    <div class="agenda-bottom-line">
                      ${studentLineHtml}
                      <span class="agenda-price">${displayPriceText}</span>
                    </div>
                  </div>
                  <div style="display:flex; flex-direction:column; align-items:flex-end; gap:7px; flex-shrink:0;">
                    ${topRightFreqBadge}
                    <div class="agenda-more-wrap">
                      <button type="button" class="agenda-more-btn" style="padding:5px 11px; font-size:12.5px;" onclick="toggleAgendaMoreMenu(event, this)">Ещё:</button>
                      <div class="agenda-more-menu" style="bottom:auto; top:calc(100% + 6px); min-width:155px;">
                        <button type="button" class="agenda-more-item" onclick="closeAgendaMoreMenus(); ${editAction}">${svgIcon('edit', 14)} Изменить</button>
                        <button type="button" class="agenda-more-item danger" onclick="closeAgendaMoreMenus(); ${delAction}">${svgIcon('trash', 14)} Удалить</button>
                      </div>
                    </div>
                  </div>
                </div>
              `;
            }).join('')
          : `<div style="font-size:13px; color:var(--hint-color); padding:6px 0;">Свободный день</div>`;

        return `
          <div class="day-section">
            <div class="day-title"><span>${DAYS_FULL[dow]}</span><span>${groupedScheduleUnits.length} ур.</span></div>
            ${windowsHtml}
            ${slotsHtml}
          </div>
        `;
      }).join('');
    }

