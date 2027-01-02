    let tg = null;
    let isPro = localStorage.getItem('tutor_is_pro') === 'true';
    const FREE_STUDENT_LIMIT = 3;
    let selectedDate = new Date();
    let db;
    const DAYS_FULL = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0];
    const dbMemoryCache = {};
    const dirtyTabsMap = { today: true, schedule: true, students: true, finance: true };
    let scheduleConflictCache = null;
    let scheduleConflictCacheTs = 0;
    let calViewYear = selectedDate.getFullYear();
    let calViewMonth = selectedDate.getMonth();
    let calendarPickerTarget = 'today';
    let activeSlotStartDateUid = null;
        let activeLessonDateISO = '';

    let activeLessonSubjectId = '';
    let activeGroupBatchItems = null;
    const groupModalRegistry = {};
    let groupModalRegCounter = 0;
    let rescheduleScope = null;
    let activeRescheduleDuration = 60;
    let wheelInitialized = false;
    let durationWheelInitialized = false;
    let wheelPreviewDurationMins = 60;
    let navPillDragState = null;
    const TAB_INDEX_MAP = { today: 0, schedule: 1, students: 2, finance: 3 };
    let lastActiveTabId = 'today';
    let lockedBodyScrollY = 0;
    let customTopUpLessonPrice = 0;
    let activeGroupModalKey = '';
    let extraConflictTimer = null;
    let activeInlineEditorPrefix = null;
    let groupMemberCounter = 0;
    let forceConfirmCloseSlotModal = false;
    let activeProfileAccordionMode = null;
    let activeProfileAccContext = null;
    let savedPriceBeforeTrial = '';
    const customSelectRegistry = {};
    let editorSubjects = [];
    let activeSubjectIdx = 0;
    let groupEditorMembers = [];
    let activeGroupMemberIdx = 0;
    let editingGroupId = null;
    let pendingGroupScheduleSetup = null;
    let isSettingsPasswordVisible = false;
    let initialStudentEditorSnapshot = '';
    let activeUnsavedContext = 'student';
    let initialLessonModalSnapshot = '';
    let isCustomDurationExplicitlyPicked = false;
    let slotDayEntryCounter = 0;
    let editingSlotDurationOverride = null;
    const slotConflictTimers = {};
        const CONTACT_PLATFORMS = {
      phone: { label: 'Телефон', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>', placeholder: '+79991234567' },
      tg: { label: 'Telegram', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', placeholder: '@username или +79991234567' },
      wa: { label: 'WhatsApp', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', placeholder: '+79991234567' },
      max: { label: 'Max', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', placeholder: '@username или +79991234567' },
      vk: { label: 'ВКонтакте', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', placeholder: 'https://vk.com или @username' },
      email: { label: 'Почта', icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px;"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/></svg>', placeholder: 'student@mail.ru' }
    };

    let studentsSearchQuery = '';
    let studentsFilterMode = 'all';
    let contactRowCounter = 0;
    let pendingStudentSelectTarget = null;
    let activeHomeworkModalCtx = null;
    let editingSlotSubjMeta = null;
    let scheduleFilterMode = 'all';
    let financePeriod = 'weeks';
    let selectedFinanceMonthPref = '';
    let selectedFinanceYear = new Date().getFullYear();
    let availableFinanceMonths = [];
    let availableFinanceYears = [];
    let financeTaxRate = Number(localStorage.getItem('tutor_tax_rate') || 0);
    const MONTHS_NOMINATIVE = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
    let finPillDragState = null;
    let activeFinanceBalanceTab = null;
    let cachedChartBars = [];
    let selectedStatBarByPeriod = { weeks: null, months: null, all: null };
    let selectedStatBarIdx = null;
    let cachedBaseBreakdown = null;