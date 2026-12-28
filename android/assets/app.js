(function () {
  'use strict';

  const M = window.DepthModel;
  const ICON_PATHS = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M16 3v4M8 3v4M3 10h18"></path>',
    hourglass: '<path d="M6 2h12M6 22h12M7 2v3l5 7-5 7v3M17 2v3l-5 7 5 7v3"></path>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path>',
    plus: '<path d="M12 5v14M5 12h14"></path>',
    search: '<circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path>',
    close: '<path d="m6 6 12 12M18 6 6 18"></path>',
    chevronRight: '<path d="m9 18 6-6-6-6"></path>',
    chevronLeft: '<path d="m15 18-6-6 6-6"></path>',
    arrowLeft: '<path d="M19 12H5m7-7-7 7 7 7"></path>',
    check: '<path d="m5 12 4 4L19 6"></path>',
    edit: '<path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v5M14 11v5"></path>',
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"></path><circle cx="12" cy="10" r="2.5"></circle>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"></rect><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"></path>',
    leaf: '<path d="M11 20A7 7 0 0 1 4 13C4 7 11 3 20 3c0 9-4 16-9 17Z"></path><path d="M4 21c3-6 7-9 12-12"></path>',
    circle: '<circle cx="12" cy="12" r="8"></circle>',
    layers: '<path d="m12 2 9 5-9 5-9-5Z"></path><path d="m3 12 9 5 9-5M3 17l9 5 9-5"></path>',
    inbox: '<path d="M4 4h16v16H4z"></path><path d="M4 14h4l2 3h4l2-3h4"></path>',
    grip: '<circle cx="8" cy="6" r="1"></circle><circle cx="16" cy="6" r="1"></circle><circle cx="8" cy="12" r="1"></circle><circle cx="16" cy="12" r="1"></circle><circle cx="8" cy="18" r="1"></circle><circle cx="16" cy="18" r="1"></circle>',
    clock: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path>'
  };
  const ICON_NAMES = Object.keys(ICON_PATHS).filter(function (name) {
    return ['pin', 'users', 'hourglass', 'briefcase', 'leaf', 'circle', 'layers', 'inbox', 'clock'].indexOf(name) !== -1;
  });

  function icon(name, extraClass) {
    return '<svg class="icon ' + (extraClass || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || ICON_PATHS.circle) + '</svg>';
  }

  function escapeHTML(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function loadState() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(M.STORAGE_KEY));
    } catch (error) {
      data = null;
    }
    if (!data || !Array.isArray(data.categories) || !Array.isArray(data.periods) || !data.categories.length) data = M.seedData();
    return {
      categories: data.categories,
      periods: data.periods,
      tab: 'calendar',
      view: 'week',
      anchor: M.todayISO(),
      openPeriodId: null,
      filters: [],
      searchOpen: false,
      searchQuery: ''
    };
  }

  const state = loadState();
  let toastTimer = null;
  let confirmAction = null;
  let drag = null;
  let suppressClick = false;

  function saveData() {
    try {
      localStorage.setItem(M.STORAGE_KEY, JSON.stringify({ categories: state.categories, periods: state.periods }));
    } catch (error) {
      toast('Storage is unavailable on this device.');
    }
  }

  function haptic(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function toast(message) {
    const element = document.getElementById('toast');
    element.textContent = message;
    element.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { element.classList.remove('visible'); }, 2300);
  }

  function formatShort(iso) {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(M.parseDay(iso));
  }

  function formatFull(iso) {
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(M.parseDay(iso));
  }

  function formatMonth(iso) {
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(M.parseDay(iso));
  }

  function formatWeekday(iso) {
    return new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(M.parseDay(iso));
  }

  function formatRange(start, end) {
    if (start === end) return formatShort(start);
    if (start.slice(0, 7) === end.slice(0, 7)) return formatShort(start) + ' – ' + M.parseDay(end).getDate();
    return formatShort(start) + ' – ' + formatShort(end);
  }

  function periodDateLabel(period) {
    if (!period.start) return 'Unscheduled';
    const start = M.datePart(period.start);
    const end = M.datePart(period.end || period.start);
    if (end !== start) return formatRange(start, end);
    const time = period.start.indexOf('T') !== -1 ? period.start.slice(11, 16) : '';
    return formatShort(start) + (time ? ' · ' + time : '');
  }

  function currentRange() {
    if (state.view === 'day') return [state.anchor, state.anchor];
    if (state.view === 'month') return [M.startOfMonth(state.anchor), M.endOfMonth(state.anchor)];
    const days = M.weekDates(state.anchor);
    return [days[0], days[6]];
  }

  function calendarTitle() {
    if (state.view === 'day') return formatFull(state.anchor);
    if (state.view === 'month') return formatMonth(state.anchor);
    const days = M.weekDates(state.anchor);
    return formatRange(days[0], days[6]);
  }

  function shiftAnchor(direction) {
    if (state.view === 'day') state.anchor = M.addDays(state.anchor, direction);
    else if (state.view === 'week') state.anchor = M.addDays(state.anchor, direction * 7);
    else {
      const date = M.parseDay(state.anchor);
      date.setDate(1);
      date.setMonth(date.getMonth() + direction);
      state.anchor = M.toISODate(date);
    }
  }

  function matchesFilters(period) {
    return !state.filters.length || state.filters.indexOf(period.categoryId) !== -1;
  }

  function periodPath(period) {
    const path = [];
    const seen = new Set();
    let current = period;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      path.unshift(current);
      current = current.parentId ? M.getPeriod(state.periods, current.parentId) : null;
    }
    return path;
  }

  function renderHeader() {
    return '<header class="app-header">' +
      '<div><div class="brand-mark display-type">DEPTH</div><div class="brand-subtitle">Periods within periods</div><div class="offline-pill">Offline · on device</div></div>' +
      '<div class="header-actions">' +
      '<button class="icon-button ' + (state.searchOpen ? 'active' : '') + '" data-action="toggle-search" aria-label="' + (state.searchOpen ? 'Close search' : 'Search periods') + '">' + icon(state.searchOpen ? 'close' : 'search') + '</button>' +
      '<button class="icon-button primary" data-action="new-period" aria-label="Add period">' + icon('plus') + '</button>' +
      '</div></header>';
  }

  function renderBottomNav() {
    const items = [
      { id: 'calendar', label: 'Calendar', icon: 'calendar' },
      { id: 'eventually', label: 'Eventually', icon: 'hourglass' },
      { id: 'categories', label: 'Categories', icon: 'layers' }
    ];
    return '<nav class="bottom-nav" aria-label="Main navigation">' + items.map(function (item) {
      const active = !state.searchOpen && !state.openPeriodId && state.tab === item.id;
      return '<button class="' + (active ? 'active' : '') + '" data-action="tab" data-tab="' + item.id + '">' + icon(item.icon) + '<span>' + item.label + '</span></button>';
    }).join('') + '</nav>';
  }

  function filterChips() {
    return '<div class="filter-chips" aria-label="Category filters">' +
      '<button class="chip ' + (!state.filters.length ? 'active' : '') + '" data-action="clear-filters">All</button>' +
      state.categories.map(function (category) {
        const active = state.filters.indexOf(category.id) !== -1;
        return '<button class="chip ' + (active ? 'active' : '') + '" data-action="toggle-filter" data-id="' + escapeHTML(category.id) + '" style="--chip-color:' + escapeHTML(category.color) + '"><span class="chip-dot"></span>' + escapeHTML(category.name) + '</button>';
      }).join('') + '</div>';
  }

  function dayDots(date) {
    const periods = state.periods.filter(function (period) {
      return period.parentId === null && M.overlaps(period, date, date) && matchesFilters(period);
    });
    const colors = periods.map(function (period) {
      const category = M.getCategory(state.categories, period.categoryId);
      return category ? category.color : '#969aa2';
    }).filter(function (color, index, all) { return all.indexOf(color) === index; }).slice(0, 3);
    return '<span class="day-dots">' + colors.map(function (color) { return '<span class="day-dot" style="background:' + escapeHTML(color) + '"></span>'; }).join('') + '</span>';
  }

  function dayCell(date, outside, showName, showDots) {
    const classes = ['day-cell'];
    if (outside) classes.push('outside');
    if (date === state.anchor) classes.push('selected');
    if (date === M.todayISO()) classes.push('today');
    return '<button class="' + classes.join(' ') + '" data-action="select-date" data-date="' + date + '" data-drop-date="' + date + '" aria-label="' + escapeHTML(formatFull(date)) + '">' +
      (showName ? '<span class="day-name">' + formatWeekday(date) + '</span>' : '') +
      '<span class="day-number">' + M.parseDay(date).getDate() + '</span>' +
      (showDots ? dayDots(date) : '') + '</button>';
  }

  function weekGrid() {
    const days = M.weekDates(state.anchor);
    return '<div class="week-labels">' + days.map(function (date) { return '<span>' + formatWeekday(date).slice(0, 1) + '</span>'; }).join('') + '</div>' +
      '<div class="week-grid">' + days.map(function (date) { return dayCell(date, false, true, false); }).join('') + '</div>';
  }

  function monthGrid() {
    const days = M.monthMatrix(state.anchor);
    const month = M.startOfMonth(state.anchor).slice(0, 7);
    return '<div class="month-labels">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(function (label) { return '<span>' + label + '</span>'; }).join('') + '</div>' +
      '<div class="month-grid">' + days.map(function (date) { return dayCell(date, date.slice(0, 7) !== month, false, true); }).join('') + '</div>';
  }

  function calendarSpine() {
    let grid;
    if (state.view === 'month') grid = monthGrid();
    else if (state.view === 'week') grid = weekGrid();
    else grid = '<div class="day-focus ' + (state.anchor === M.todayISO() ? 'today' : '') + '" data-drop-date="' + state.anchor + '"><div class="day-focus-weekday">' + formatWeekday(state.anchor) + '</div><div class="day-focus-date display-type">' + M.parseDay(state.anchor).getDate() + '</div><div class="day-focus-weekday">' + new Intl.DateTimeFormat('en-US', { month: 'long' }).format(M.parseDay(state.anchor)) + '</div></div>';
    return '<section class="calendar-card" aria-label="Calendar spine">' +
      '<div class="segmented">' + ['day', 'week', 'month'].map(function (view) { return '<button class="' + (state.view === view ? 'active' : '') + '" data-action="set-view" data-view="' + view + '">' + view.charAt(0).toUpperCase() + view.slice(1) + '</button>'; }).join('') + '</div>' +
      '<div class="calendar-heading"><div class="calendar-title display-type">' + escapeHTML(calendarTitle()) + '</div><div class="calendar-nav"><button class="today-button" data-action="today">Today</button><button class="icon-button" data-action="navigate" data-direction="-1" aria-label="Previous">' + icon('chevronLeft') + '</button><button class="icon-button" data-action="navigate" data-direction="1" aria-label="Next">' + icon('chevronRight') + '</button></div></div>' +
      grid + '</section>';
  }

  function periodCard(period, showPath) {
    const category = M.getCategory(state.categories, period.categoryId);
    const color = category ? category.color : '#969aa2';
    const childCount = M.children(state.periods, period.id).length;
    const path = showPath ? periodPath(period) : [];
    const pathLabel = path.length > 1 ? path.slice(0, -1).map(function (item) { return item.title; }).join(' / ') : '';
    return '<article class="period-card ' + (period.completed ? 'completed' : '') + '" data-period-id="' + escapeHTML(period.id) + '" style="--category-color:' + escapeHTML(color) + '">' +
      '<button class="drag-handle" data-drag-handle="' + escapeHTML(period.id) + '" aria-label="Drag ' + escapeHTML(period.title) + '">' + icon('grip') + '</button>' +
      '<button class="period-check ' + (period.completed ? 'checked' : '') + '" data-action="toggle-complete" data-id="' + escapeHTML(period.id) + '" aria-label="' + (period.completed ? 'Mark incomplete' : 'Mark complete') + '">' + icon('check') + '</button>' +
      '<button class="period-main" data-action="open-period" data-id="' + escapeHTML(period.id) + '"><span class="period-title">' + escapeHTML(period.title) + '</span><span class="period-meta"><span>' + escapeHTML(periodDateLabel(period)) + '</span>' + (childCount ? '<span class="meta-separator">·</span><span>' + childCount + ' inside</span>' : '') + '</span>' + (pathLabel ? '<span class="search-result-path">' + escapeHTML(pathLabel) + '</span>' : '') + '</button>' +
      '<button class="period-open" data-action="open-period" data-id="' + escapeHTML(period.id) + '" aria-label="Open ' + escapeHTML(period.title) + '">' + icon('chevronRight') + '</button></article>';
  }

  function groupPeriods(periods, showPath) {
    if (!periods.length) return '';
    return state.categories.map(function (category) {
      const items = periods.filter(function (period) { return period.categoryId === category.id; });
      if (!items.length) return '';
      return '<section class="category-group"><div class="category-header" data-drop-category="' + escapeHTML(category.id) + '" style="--category-color:' + escapeHTML(category.color) + '">' + icon(category.icon) + '<span class="category-name">' + escapeHTML(category.name) + '</span><span class="category-count">' + items.length + '</span></div><div class="period-list">' + items.map(function (period) { return periodCard(period, showPath); }).join('') + '</div></section>';
    }).join('');
  }

  function emptyState(title, copy, action, label) {
    return '<div class="empty-state"><div class="empty-title">' + escapeHTML(title) + '</div><p class="empty-copy">' + escapeHTML(copy) + '</p>' + (action ? '<button class="text-button" data-action="' + action + '">' + escapeHTML(label) + '</button>' : '') + '</div>';
  }

  function renderCalendar() {
    const range = currentRange();
    const periods = state.periods.filter(function (period) {
      return period.parentId === null && M.overlaps(period, range[0], range[1]) && matchesFilters(period);
    }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    const rangeName = state.view === 'day' ? 'day' : state.view === 'week' ? 'week' : 'month';
    return calendarSpine() + filterChips() + '<section class="content-section"><div class="section-heading"><h2 class="section-title display-type">On this ' + rangeName + '</h2><span class="section-count">' + periods.length + ' ' + (periods.length === 1 ? 'period' : 'periods') + '</span></div>' +
      (periods.length ? groupPeriods(periods, false) : emptyState('Nothing on this ' + rangeName, 'Add a period, or drag one here from another layer.', 'new-period', 'Add a period')) +
      '<p class="drag-hint">Drag the dotted handle to reorder, nest, reassign, or schedule.</p></section>';
  }

  function miniWeekSpine() {
    const days = M.weekDates(state.anchor);
    return '<section class="calendar-card"><div class="calendar-heading"><div class="calendar-title display-type">' + escapeHTML(formatRange(days[0], days[6])) + '</div><div class="calendar-nav"><button class="today-button" data-action="today">Today</button><button class="icon-button" data-action="navigate-week" data-direction="-1" aria-label="Previous week">' + icon('chevronLeft') + '</button><button class="icon-button" data-action="navigate-week" data-direction="1" aria-label="Next week">' + icon('chevronRight') + '</button></div></div>' + weekGrid() + '</section>';
  }

  function renderEventually() {
    const periods = M.unscheduled(state.periods).filter(matchesFilters);
    return '<div class="view-heading"><h1 class="view-title display-type">Eventually</h1><p class="view-subtitle">Unscheduled, still possible. Drag a period onto a date to give it a place in time.</p></div>' + miniWeekSpine() + filterChips() +
      '<section class="content-section"><div class="section-heading"><h2 class="section-title display-type">No fixed date</h2><span class="section-count">' + periods.length + '</span></div>' +
      (periods.length ? groupPeriods(periods, true) : emptyState('Nothing waiting', 'Periods without a date will collect here.', 'new-period', 'Add to Eventually')) +
      '<p class="drag-hint">Drop onto any date above to schedule it.</p></section>';
  }

  function renderPeriodDetail() {
    const period = M.getPeriod(state.periods, state.openPeriodId);
    if (!period) {
      state.openPeriodId = null;
      return renderCalendar();
    }
    const category = M.getCategory(state.categories, period.categoryId);
    const color = category ? category.color : '#969aa2';
    const path = periodPath(period);
    const children = M.children(state.periods, period.id);
    const breadcrumb = '<div class="breadcrumb"><button data-action="close-period" data-drop-root="true">' + icon('arrowLeft') + ' Calendar</button>' + path.map(function (item, index) {
      if (index === path.length - 1) return '<span class="current">/ ' + escapeHTML(item.title) + '</span>';
      return '<span>/</span><button data-action="open-period" data-id="' + escapeHTML(item.id) + '">' + escapeHTML(item.title) + '</button>';
    }).join('') + '</div>';
    const hero = '<section class="period-hero" data-drop-period="' + escapeHTML(period.id) + '" style="--category-color:' + escapeHTML(color) + '"><div class="hero-kicker">' + icon(category ? category.icon : 'circle') + escapeHTML(category ? category.name : 'Uncategorized') + '</div><h1 class="hero-title">' + escapeHTML(period.title) + '</h1><p class="hero-date display-type">' + escapeHTML(periodDateLabel(period)) + '</p>' + (period.notes ? '<p class="hero-notes">' + escapeHTML(period.notes) + '</p>' : '') +
      '<div class="hero-actions"><button class="text-button" data-action="toggle-complete" data-id="' + escapeHTML(period.id) + '">' + icon('check') + (period.completed ? 'Completed' : 'Mark complete') + '</button><button class="text-button" data-action="edit-period" data-id="' + escapeHTML(period.id) + '">' + icon('edit') + 'Edit</button><button class="text-button" data-action="new-child">' + icon('plus') + 'Add inside</button><button class="text-button danger" data-action="delete-period" data-id="' + escapeHTML(period.id) + '">' + icon('trash') + 'Delete</button></div></section>';
    return breadcrumb + hero + '<section class="content-section"><div class="section-heading"><h2 class="section-title display-type">Inside this period</h2><span class="section-count">' + children.length + '</span></div>' +
      (children.length ? groupPeriods(children, false) : emptyState('A quieter layer', 'Add something inside ' + period.title + ', or drag a period here.', 'new-child', 'Add inside')) +
      '<p class="drag-hint">Drop a period on this header to nest it here. Deeper layers stay one tap away.</p></section>';
  }

  function renderCategories() {
    return '<div class="view-heading"><h1 class="view-title display-type">Categories</h1><p class="view-subtitle">Give every layer a place. Colors stay muted; structure does the talking.</p></div>' +
      '<div class="section-heading"><h2 class="section-title display-type">' + state.categories.length + ' categories</h2><button class="text-button" data-action="new-category">' + icon('plus') + ' New category</button></div>' +
      '<div class="category-list">' + state.categories.map(function (category) {
        const count = state.periods.filter(function (period) { return period.categoryId === category.id; }).length;
        return '<div class="category-row" style="--category-color:' + escapeHTML(category.color) + '"><div class="category-icon-box">' + icon(category.icon) + '</div><div><div class="category-row-title">' + escapeHTML(category.name) + '</div><div class="category-row-meta">' + count + ' ' + (count === 1 ? 'period' : 'periods') + '</div></div><button class="icon-button" data-action="edit-category" data-id="' + escapeHTML(category.id) + '" aria-label="Edit ' + escapeHTML(category.name) + '">' + icon('edit') + '</button></div>';
      }).join('') + '</div>' +
      '<section class="settings-block"><div class="settings-row"><div><strong>On this device</strong>Depth works fully offline. Your periods never leave this phone.</div><span class="offline-pill">Saved</span></div><div class="settings-row"><div><strong>Starter layers</strong>Restore the realistic example periods and categories.</div><button class="text-button" data-action="reset-demo">Reset examples</button></div><div class="settings-row"><div><strong>Depth</strong>Version 1.0.1 · Android</div><span class="section-count">MIT</span></div></section>';
  }

  function searchResultsHTML() {
    let periods = M.searchPeriods(state.periods, state.searchQuery).filter(matchesFilters);
    if (!state.searchQuery.trim()) return '<div class="empty-state"><div class="empty-title">Find any layer</div><p class="empty-copy">Search titles and notes across every depth. Category filters apply here too.</p></div>';
    if (!periods.length) return emptyState('No matches', 'Try another word or clear the category filters.', 'clear-filters', 'Clear filters');
    return '<div class="section-heading"><h2 class="section-title display-type">' + periods.length + ' matches</h2></div><div class="period-list">' + periods.map(function (period) { return periodCard(period, true); }).join('') + '</div>';
  }

  function renderSearch() {
    return '<div class="view-heading"><h1 class="view-title display-type">Search</h1><p class="view-subtitle">Every title and note, at every depth.</p></div>' +
      filterChips() + '<section class="search-panel"><div class="search-field">' + icon('search') + '<input id="search-input" class="search-input" type="search" placeholder="Search Depth" value="' + escapeHTML(state.searchQuery) + '" aria-label="Search periods"></div></section><section class="content-section search-results" id="search-results">' + searchResultsHTML() + '</section>';
  }

  function render() {
    let content;
    if (state.searchOpen) content = renderSearch();
    else if (state.openPeriodId) content = renderPeriodDetail();
    else if (state.tab === 'eventually') content = renderEventually();
    else if (state.tab === 'categories') content = renderCategories();
    else content = renderCalendar();
    document.getElementById('app').innerHTML = renderHeader() + content + renderBottomNav();
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    confirmAction = null;
  }

  function showModal(content) {
    document.getElementById('modal-root').innerHTML = '<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true">' + content + '</section></div>';
  }

  function openConfirm(title, message, label, callback) {
    confirmAction = callback;
    showModal('<div class="modal-header"><div><h2 class="modal-title display-type">' + escapeHTML(title) + '</h2><p class="modal-copy">' + escapeHTML(message) + '</p></div><button class="icon-button" data-action="close-modal" aria-label="Close">' + icon('close') + '</button></div><div class="modal-actions"><button class="text-button" data-action="close-modal">Cancel</button><button class="text-button danger" data-action="confirm-yes">' + escapeHTML(label) + '</button></div>');
  }

  function toDateTimeLocal(value) {
    if (!value) return '';
    if (value.length === 10) return value + 'T09:00';
    return value.slice(0, 16);
  }

  function parentOptions(selectedId, excludeId) {
    const excluded = new Set();
    if (excludeId) {
      excluded.add(excludeId);
      M.descendantIds(state.periods, excludeId).forEach(function (id) { excluded.add(id); });
    }
    const options = ['<option value="">No parent · calendar root</option>'];
    state.periods.filter(function (period) { return !excluded.has(period.id); }).sort(function (a, b) { return a.title.localeCompare(b.title); }).forEach(function (period) {
      const depth = Math.max(0, periodPath(period).length - 1);
      options.push('<option value="' + escapeHTML(period.id) + '" ' + (selectedId === period.id ? 'selected' : '') + '>' + '— '.repeat(depth) + escapeHTML(period.title) + '</option>');
    });
    return options.join('');
  }

  function openPeriodEditor(id, parentId) {
    const existing = id ? M.getPeriod(state.periods, id) : null;
    const fallback = M.defaultCategory(state.categories);
    const period = existing || {
      id: '', title: '', notes: '', categoryId: state.tab === 'eventually' && !state.openPeriodId ? 'eventually' : (fallback ? fallback.id : state.categories[0].id),
      start: state.tab === 'calendar' && !state.openPeriodId ? state.anchor + 'T09:00' : null,
      end: null, completed: false, parentId: parentId || state.openPeriodId || null
    };
    const title = existing ? 'Edit period' : 'New period';
    showModal('<div class="modal-header"><div><h2 class="modal-title display-type">' + title + '</h2><p class="modal-copy">Every period can hold another layer.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close">' + icon('close') + '</button></div>' +
      '<form id="period-form" data-id="' + escapeHTML(existing ? existing.id : '') + '"><div class="form-grid">' +
      '<div class="field"><label for="period-title">Title</label><input id="period-title" class="input" name="title" required maxlength="120" value="' + escapeHTML(period.title) + '" placeholder="What are you planning?"></div>' +
      '<div class="field"><label for="period-notes">Notes</label><textarea id="period-notes" class="textarea" name="notes" maxlength="2000" placeholder="A little context, if it helps">' + escapeHTML(period.notes || '') + '</textarea></div>' +
      '<div class="form-row"><div class="field"><label for="period-category">Category</label><select id="period-category" class="select" name="categoryId">' + state.categories.map(function (category) { return '<option value="' + escapeHTML(category.id) + '" ' + (period.categoryId === category.id ? 'selected' : '') + '>' + escapeHTML(category.name) + '</option>'; }).join('') + '</select></div><div class="field"><label for="period-parent">Inside</label><select id="period-parent" class="select" name="parentId">' + parentOptions(period.parentId, existing ? existing.id : null) + '</select></div></div>' +
      '<div class="form-row"><div class="field"><label for="period-start">Starts</label><input id="period-start" class="input" type="datetime-local" name="start" value="' + escapeHTML(toDateTimeLocal(period.start)) + '"></div><div class="field"><label for="period-end">Ends</label><input id="period-end" class="input" type="datetime-local" name="end" value="' + escapeHTML(toDateTimeLocal(period.end)) + '"></div></div>' +
      '<label class="check-row"><input type="checkbox" name="completed" ' + (period.completed ? 'checked' : '') + '> Completed</label></div>' +
      '<div class="modal-actions">' + (existing ? '<button type="button" class="text-button danger" data-action="delete-period" data-id="' + escapeHTML(existing.id) + '">Delete</button>' : '') + '<button type="button" class="text-button" data-action="close-modal">Cancel</button><button type="submit" class="text-button">Save period</button></div></form>');
    setTimeout(function () { const input = document.getElementById('period-title'); if (input) input.focus(); }, 50);
  }

  function savePeriodForm(form) {
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    if (!title) {
      toast('Give the period a title.');
      return;
    }
    const id = form.dataset.id;
    const existing = id ? M.getPeriod(state.periods, id) : null;
    const parentId = String(data.get('parentId') || '') || null;
    if (existing && M.wouldCycle(state.periods, existing.id, parentId)) {
      toast('A period cannot move inside its own descendant.');
      return;
    }
    const start = String(data.get('start') || '') || null;
    const end = String(data.get('end') || '') || null;
    if (start && end && end < start) {
      toast('The end must be after the start.');
      return;
    }
    const values = {
      title: title,
      notes: String(data.get('notes') || '').trim(),
      categoryId: String(data.get('categoryId')),
      parentId: parentId,
      start: start,
      end: end,
      completed: data.get('completed') === 'on'
    };
    if (existing) {
      if (existing.parentId !== parentId) {
        values.order = M.nextOrder(state.periods.filter(function (period) { return period.id !== existing.id; }), parentId);
      }
      state.periods = state.periods.map(function (period) { return period.id === existing.id ? Object.assign({}, period, values) : period; });
    } else {
      const id = 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      state.periods.push(Object.assign({ id: id, order: M.nextOrder(state.periods, parentId) }, values));
    }
    saveData();
    closeModal();
    render();
    toast(existing ? 'Period updated.' : 'Period added.');
  }

  function requestDeletePeriod(id) {
    const period = M.getPeriod(state.periods, id);
    if (!period) return;
    const descendants = M.descendantIds(state.periods, id);
    const message = descendants.length ? 'This period contains ' + descendants.length + ' nested ' + (descendants.length === 1 ? 'period' : 'periods') + '. Deleting it will remove the whole layer.' : 'This period will be removed from your device.';
    openConfirm('Delete period?', message, 'Delete period', function () {
      state.periods = M.deleteSubtree(state.periods, id);
      if (state.openPeriodId && (state.openPeriodId === id || descendants.indexOf(state.openPeriodId) !== -1)) state.openPeriodId = period.parentId;
      saveData();
      closeModal();
      render();
      toast('Period deleted.');
    });
  }

  function openCategoryEditor(id) {
    const existing = id ? M.getCategory(state.categories, id) : null;
    const category = existing || { id: '', name: '', icon: 'circle', color: M.CATEGORY_COLORS[state.categories.length % M.CATEGORY_COLORS.length] };
    showModal('<div class="modal-header"><div><h2 class="modal-title display-type">' + (existing ? 'Edit category' : 'New category') + '</h2><p class="modal-copy">A quiet label, a monochrome mark, a matte color.</p></div><button class="icon-button" data-action="close-modal" aria-label="Close">' + icon('close') + '</button></div>' +
      '<form id="category-form" data-id="' + escapeHTML(existing ? existing.id : '') + '"><div class="form-grid">' +
      '<input type="hidden" name="icon" value="' + escapeHTML(category.icon) + '"><input type="hidden" name="color" value="' + escapeHTML(category.color) + '">' +
      '<div class="field"><label for="category-name">Name</label><input id="category-name" class="input" name="name" required maxlength="60" value="' + escapeHTML(category.name) + '" placeholder="Category name"></div>' +
      '<div class="field"><span class="field-label">Icon</span><div class="icon-picker">' + ICON_NAMES.map(function (name) { return '<button type="button" class="icon-choice ' + (category.icon === name ? 'selected' : '') + '" data-action="pick-icon" data-icon="' + name + '" aria-label="' + name + '">' + icon(name) + '</button>'; }).join('') + '</div></div>' +
      '<div class="field"><span class="field-label">Matte color</span><div class="color-picker">' + M.CATEGORY_COLORS.map(function (color) { return '<button type="button" class="color-choice ' + (category.color === color ? 'selected' : '') + '" data-action="pick-color" data-color="' + color + '" style="--swatch:' + color + '" aria-label="Color ' + color + '"></button>'; }).join('') + '</div></div></div>' +
      '<div class="modal-actions">' + (existing ? '<button type="button" class="text-button danger" data-action="delete-category" data-id="' + escapeHTML(existing.id) + '">Delete</button>' : '') + '<button type="button" class="text-button" data-action="close-modal">Cancel</button><button type="submit" class="text-button">Save category</button></div></form>');
    setTimeout(function () { const input = document.getElementById('category-name'); if (input) input.focus(); }, 50);
  }

  function saveCategoryForm(form) {
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    if (!name) {
      toast('Give the category a name.');
      return;
    }
    const id = form.dataset.id;
    const values = { name: name, icon: String(data.get('icon')), color: String(data.get('color')) };
    if (id) state.categories = state.categories.map(function (category) { return category.id === id ? Object.assign({}, category, values) : category; });
    else state.categories.push(Object.assign({ id: 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7) }, values));
    saveData();
    closeModal();
    render();
    toast(id ? 'Category updated.' : 'Category added.');
  }

  function requestDeleteCategory(id) {
    if (state.categories.length <= 1) {
      toast('Keep at least one category.');
      return;
    }
    const category = M.getCategory(state.categories, id);
    const remaining = state.categories.filter(function (item) { return item.id !== id; });
    const fallback = M.defaultCategory(remaining);
    openConfirm('Delete category?', 'Periods in ' + category.name + ' will move to ' + (fallback ? fallback.name : 'another category') + '. The periods themselves stay safe.', 'Delete category', function () {
      state.categories = remaining;
      state.periods = state.periods.map(function (period) { return period.categoryId === id ? Object.assign({}, period, { categoryId: fallback.id }) : period; });
      state.filters = state.filters.filter(function (filter) { return filter !== id; });
      saveData();
      closeModal();
      render();
      toast('Category deleted.');
    });
  }

  function clearDropHighlights() {
    document.querySelectorAll('.drop-before, .drop-after, .drop-inside, .drop-category-target, .drop-date-target, .drop-period-target, .drop-root-target').forEach(function (element) {
      element.classList.remove('drop-before', 'drop-after', 'drop-inside', 'drop-category-target', 'drop-date-target', 'drop-period-target', 'drop-root-target');
    });
  }

  function dropTargetAt(x, y) {
    const element = document.elementFromPoint(x, y);
    if (!element) return null;
    const card = element.closest('.period-card[data-period-id]');
    if (card) {
      if (drag && card.dataset.periodId === drag.id) return null;
      const rect = card.getBoundingClientRect();
      const ratio = (y - rect.top) / rect.height;
      return { type: 'card', id: card.dataset.periodId, position: ratio < .3 ? 'before' : ratio > .7 ? 'after' : 'inside', element: card };
    }
    const category = element.closest('[data-drop-category]');
    if (category) return { type: 'category', id: category.dataset.dropCategory, element: category };
    const date = element.closest('[data-drop-date]');
    if (date) return { type: 'date', date: date.dataset.dropDate, element: date };
    const period = element.closest('[data-drop-period]');
    if (period) return { type: 'period', id: period.dataset.dropPeriod, element: period };
    const root = element.closest('[data-drop-root]');
    if (root) return { type: 'root', element: root };
    return null;
  }

  function highlightDrop(target) {
    clearDropHighlights();
    if (!target) return;
    if (target.type === 'card') target.element.classList.add('drop-' + target.position);
    else if (target.type === 'category') target.element.classList.add('drop-category-target');
    else if (target.type === 'date') target.element.classList.add('drop-date-target');
    else if (target.type === 'period') target.element.classList.add('drop-period-target');
    else if (target.type === 'root') target.element.classList.add('drop-root-target');
  }

  function startDrag(event) {
    const period = M.getPeriod(state.periods, drag.id);
    const card = drag.handle.closest('.period-card');
    if (!period || !card) return;
    const ghost = card.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.style.width = card.offsetWidth + 'px';
    document.body.appendChild(ghost);
    card.classList.add('drag-source');
    drag.active = true;
    drag.ghost = ghost;
    drag.card = card;
    haptic(10);
    moveGhost(event.clientX, event.clientY);
  }

  function moveGhost(x, y) {
    if (!drag || !drag.ghost) return;
    const width = drag.ghost.offsetWidth;
    drag.ghost.style.left = Math.max(8, x - width / 2) + 'px';
    drag.ghost.style.top = Math.max(8, y - 34) + 'px';
  }

  function performDrop(target) {
    if (!target || !drag) return;
    const period = M.getPeriod(state.periods, drag.id);
    if (!period) return;
    if (target.type === 'card') {
      const result = M.relocate(state.periods, drag.id, undefined, target.id, target.position);
      if (!result.ok) {
        toast(result.error);
        return;
      }
      state.periods = result.periods;
      saveData();
      render();
      toast(target.position === 'inside' ? 'Nested inside ' + M.getPeriod(state.periods, target.id).title + '.' : 'Period moved.');
      haptic(15);
    } else if (target.type === 'category') {
      const category = M.getCategory(state.categories, target.id);
      state.periods = state.periods.map(function (item) { return item.id === period.id ? Object.assign({}, item, { categoryId: target.id }) : item; });
      saveData();
      render();
      toast('Moved to ' + (category ? category.name : 'category') + '.');
      haptic(15);
    } else if (target.type === 'date') {
      const scheduled = M.schedulePeriod(period, target.date, state.categories);
      state.periods = state.periods.map(function (item) { return item.id === period.id ? scheduled : item; });
      state.anchor = target.date;
      saveData();
      render();
      toast('Scheduled for ' + formatShort(target.date) + '.');
      haptic(15);
    } else if (target.type === 'period' || target.type === 'root') {
      const parentId = target.type === 'root' ? null : target.id;
      const result = M.relocate(state.periods, drag.id, parentId, null, null);
      if (!result.ok) {
        toast(result.error);
        return;
      }
      state.periods = result.periods;
      saveData();
      render();
      toast(target.type === 'root' ? 'Moved to calendar root.' : 'Nested inside ' + M.getPeriod(state.periods, target.id).title + '.');
      haptic(15);
    }
  }

  function cleanupDrag() {
    if (drag && drag.ghost) drag.ghost.remove();
    if (drag && drag.card) drag.card.classList.remove('drag-source');
    clearDropHighlights();
    drag = null;
  }

  document.addEventListener('pointerdown', function (event) {
    const handle = event.target.closest('[data-drag-handle]');
    if (!handle || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag = { id: handle.dataset.dragHandle, handle: handle, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false };
    if (handle.setPointerCapture) handle.setPointerCapture(event.pointerId);
  });

  document.addEventListener('pointermove', function (event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    if (!drag.active && distance < 7) return;
    if (!drag.active) startDrag(event);
    if (!drag.active) return;
    event.preventDefault();
    moveGhost(event.clientX, event.clientY);
    const target = dropTargetAt(event.clientX, event.clientY);
    drag.drop = target;
    highlightDrop(target);
    if (event.clientY < 70) window.scrollBy(0, -12);
    else if (event.clientY > window.innerHeight - 70) window.scrollBy(0, 12);
  }, { passive: false });

  document.addEventListener('pointerup', function (event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.active) {
      const target = dropTargetAt(event.clientX, event.clientY) || drag.drop;
      const wasActive = true;
      performDrop(target);
      cleanupDrag();
      if (wasActive) {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 300);
      }
    } else cleanupDrag();
  });

  document.addEventListener('pointercancel', cleanupDrag);

  document.addEventListener('click', function (event) {
    if (event.target.classList && event.target.classList.contains('modal-backdrop')) {
      closeModal();
      return;
    }
    if (suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
      return;
    }
    const element = event.target.closest('[data-action]');
    if (!element) return;
    const action = element.dataset.action;
    if (action === 'tab') {
      state.tab = element.dataset.tab;
      state.openPeriodId = null;
      state.searchOpen = false;
      render();
    } else if (action === 'toggle-search') {
      state.searchOpen = !state.searchOpen;
      state.openPeriodId = null;
      if (!state.searchOpen) state.searchQuery = '';
      render();
      if (state.searchOpen) setTimeout(function () { const input = document.getElementById('search-input'); if (input) input.focus(); }, 50);
    } else if (action === 'new-period') openPeriodEditor(null, state.openPeriodId);
    else if (action === 'new-child') openPeriodEditor(null, state.openPeriodId);
    else if (action === 'close-modal') closeModal();
    else if (action === 'confirm-yes') {
      const callback = confirmAction;
      if (callback) callback();
    } else if (action === 'set-view') {
      state.view = element.dataset.view;
      render();
    } else if (action === 'navigate-week') {
      state.anchor = M.addDays(state.anchor, Number(element.dataset.direction) * 7);
      render();
      return;
    } else if (action === 'navigate') shiftAnchor(Number(element.dataset.direction));
    else if (action === 'today') state.anchor = M.todayISO();
    else if (action === 'select-date') state.anchor = element.dataset.date;
    else if (action === 'toggle-filter') {
      const id = element.dataset.id;
      state.filters = state.filters.indexOf(id) === -1 ? state.filters.concat(id) : state.filters.filter(function (filter) { return filter !== id; });
    } else if (action === 'clear-filters') state.filters = [];
    else if (action === 'open-period') {
      state.openPeriodId = element.dataset.id;
      state.searchOpen = false;
      render();
      window.scrollTo(0, 0);
      return;
    } else if (action === 'close-period') {
      state.openPeriodId = null;
      render();
      return;
    } else if (action === 'toggle-complete') {
      const id = element.dataset.id;
      state.periods = state.periods.map(function (period) { return period.id === id ? Object.assign({}, period, { completed: !period.completed }) : period; });
      saveData();
      haptic(8);
    } else if (action === 'edit-period') openPeriodEditor(element.dataset.id);
    else if (action === 'delete-period') requestDeletePeriod(element.dataset.id);
    else if (action === 'new-category') openCategoryEditor(null);
    else if (action === 'edit-category') openCategoryEditor(element.dataset.id);
    else if (action === 'delete-category') requestDeleteCategory(element.dataset.id);
    else if (action === 'pick-icon') {
      const form = element.closest('form');
      form.elements.icon.value = element.dataset.icon;
      form.querySelectorAll('.icon-choice').forEach(function (choice) { choice.classList.toggle('selected', choice === element); });
      return;
    } else if (action === 'pick-color') {
      const form = element.closest('form');
      form.elements.color.value = element.dataset.color;
      form.querySelectorAll('.color-choice').forEach(function (choice) { choice.classList.toggle('selected', choice === element); });
      return;
    } else if (action === 'reset-demo') {
      openConfirm('Reset examples?', 'This replaces all current categories and periods with the original starter layers.', 'Reset examples', function () {
        const seed = M.seedData();
        state.categories = seed.categories;
        state.periods = seed.periods;
        state.filters = [];
        state.openPeriodId = null;
        saveData();
        closeModal();
        render();
        toast('Starter layers restored.');
      });
      return;
    } else return;
    if (['navigate', 'today', 'select-date', 'toggle-filter', 'clear-filters'].indexOf(action) !== -1) render();
    if (action === 'toggle-complete') render();
  });

  document.addEventListener('submit', function (event) {
    if (event.target.id === 'period-form') {
      event.preventDefault();
      savePeriodForm(event.target);
    } else if (event.target.id === 'category-form') {
      event.preventDefault();
      saveCategoryForm(event.target);
    }
  });

  document.addEventListener('input', function (event) {
    if (event.target.id === 'search-input') {
      state.searchQuery = event.target.value;
      document.getElementById('search-results').innerHTML = searchResultsHTML();
    }
  });

  saveData();
  render();
})();
