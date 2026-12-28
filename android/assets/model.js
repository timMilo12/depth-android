(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DepthModel = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const STORAGE_KEY = 'depth.planner.v1';
  const CATEGORY_COLORS = ['#9eae98', '#c08a76', '#8398b2', '#c0a36a', '#a88ca6', '#7f9f9a', '#b39a8c'];

  function pad(value) {
    return String(value).padStart(2, '0');
  }

  function toISODate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function parseDay(iso) {
    return new Date(iso + 'T12:00:00');
  }

  function addDays(iso, amount) {
    const date = parseDay(iso);
    date.setDate(date.getDate() + amount);
    return toISODate(date);
  }

  function startOfWeek(iso) {
    const date = parseDay(iso);
    const offset = (date.getDay() + 6) % 7;
    return addDays(iso, -offset);
  }

  function startOfMonth(iso) {
    return iso.slice(0, 8) + '01';
  }

  function endOfMonth(iso) {
    const date = parseDay(startOfMonth(iso));
    date.setMonth(date.getMonth() + 1);
    date.setDate(0);
    return toISODate(date);
  }

  function weekDates(iso) {
    const start = startOfWeek(iso);
    return Array.from({ length: 7 }, function (_, index) { return addDays(start, index); });
  }

  function monthMatrix(iso) {
    const start = startOfWeek(startOfMonth(iso));
    return Array.from({ length: 42 }, function (_, index) { return addDays(start, index); });
  }

  function datePart(value) {
    return value ? value.slice(0, 10) : null;
  }

  function overlaps(period, rangeStart, rangeEnd) {
    if (!period.start) return false;
    const start = datePart(period.start);
    const end = datePart(period.end || period.start);
    return start <= rangeEnd && end >= rangeStart;
  }

  function byOrder(a, b) {
    return (a.order || 0) - (b.order || 0) || a.title.localeCompare(b.title);
  }

  function children(periods, parentId) {
    return periods.filter(function (period) { return period.parentId === parentId; }).sort(byOrder);
  }

  function getPeriod(periods, id) {
    return periods.find(function (period) { return period.id === id; }) || null;
  }

  function getCategory(categories, id) {
    return categories.find(function (category) { return category.id === id; }) || null;
  }

  function descendantIds(periods, id) {
    const result = [];
    const queue = [id];
    while (queue.length) {
      const parentId = queue.shift();
      children(periods, parentId).forEach(function (period) {
        result.push(period.id);
        queue.push(period.id);
      });
    }
    return result;
  }

  function wouldCycle(periods, id, newParentId) {
    if (!newParentId) return false;
    if (newParentId === id) return true;
    return descendantIds(periods, id).indexOf(newParentId) !== -1;
  }

  function deleteSubtree(periods, id) {
    const removed = new Set([id].concat(descendantIds(periods, id)));
    return periods.filter(function (period) { return !removed.has(period.id); });
  }

  function searchPeriods(periods, query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return periods.filter(function (period) {
      return (period.title + ' ' + (period.notes || '')).toLowerCase().indexOf(needle) !== -1;
    }).sort(byOrder);
  }

  function nextOrder(periods, parentId) {
    const siblings = children(periods, parentId);
    return siblings.length ? (siblings[siblings.length - 1].order || 0) + 1 : 0;
  }

  function defaultCategory(categories) {
    return categories.find(function (category) { return category.id !== 'eventually'; }) || categories[0] || null;
  }

  function schedulePeriod(period, date, categories) {
    const updated = Object.assign({}, period);
    const oldStart = period.start || '';
    const oldEnd = period.end || '';
    const time = oldStart.indexOf('T') !== -1 ? oldStart.slice(11, 16) : '09:00';
    updated.start = date + 'T' + time;
    if (oldEnd && oldStart) {
      const duration = Math.max(0, Math.round((parseDay(datePart(oldEnd)) - parseDay(datePart(oldStart))) / 86400000));
      const endTime = oldEnd.indexOf('T') !== -1 ? oldEnd.slice(11, 16) : '18:00';
      updated.end = addDays(date, duration) + 'T' + endTime;
    } else {
      updated.end = null;
    }
    if (updated.categoryId === 'eventually') {
      const fallback = defaultCategory(categories);
      if (fallback) updated.categoryId = fallback.id;
    }
    return updated;
  }

  function relocate(periods, id, newParentId, targetId, position) {
    const period = getPeriod(periods, id);
    if (!period) return { ok: false, error: 'Period not found.' };
    let parentId = newParentId === undefined ? period.parentId : newParentId;
    if (targetId) {
      const target = getPeriod(periods, targetId);
      if (!target) return { ok: false, error: 'Drop target not found.' };
      if (position === 'inside') parentId = target.id;
      else parentId = target.parentId;
    }
    if (wouldCycle(periods, id, parentId)) return { ok: false, error: 'A period cannot move inside itself or its descendant.' };
    const siblings = children(periods, parentId).filter(function (item) { return item.id !== id; });
    let index = siblings.length;
    if (targetId && position !== 'inside') {
      const targetIndex = siblings.findIndex(function (item) { return item.id === targetId; });
      if (targetIndex !== -1) index = targetIndex + (position === 'after' ? 1 : 0);
    }
    const orders = new Map();
    siblings.splice(index, 0, period);
    siblings.forEach(function (item, order) { orders.set(item.id, order); });
    const next = periods.map(function (item) {
      if (item.id === id) return Object.assign({}, item, { parentId: parentId, order: index });
      if (orders.has(item.id)) return Object.assign({}, item, { order: orders.get(item.id) });
      return item;
    });
    return { ok: true, periods: next, parentId: parentId };
  }

  function unscheduled(periods) {
    return periods.filter(function (period) { return !period.start || period.categoryId === 'eventually'; }).sort(byOrder);
  }

  function seedData() {
    const today = todayISO();
    function at(offset, time) { return addDays(today, offset) + 'T' + time; }
    const categories = [
      { id: 'place', name: 'Place', icon: 'pin', color: CATEGORY_COLORS[0] },
      { id: 'people', name: 'People', icon: 'users', color: CATEGORY_COLORS[2] },
      { id: 'eventually', name: 'Eventually', icon: 'hourglass', color: CATEGORY_COLORS[3] },
      { id: 'work', name: 'Work', icon: 'briefcase', color: CATEGORY_COLORS[4] },
      { id: 'personal', name: 'Personal', icon: 'leaf', color: CATEGORY_COLORS[1] }
    ];
    const periods = [
      { id: 'p-coast', parentId: null, categoryId: 'place', title: 'Coastal week', notes: 'Slow mornings, trams, and the ocean.', start: at(7, '09:00'), end: at(12, '18:00'), completed: false, order: 0 },
      { id: 'p-book', parentId: 'p-coast', categoryId: 'place', title: 'Book the apartment', notes: 'A small place near the market.', start: at(-12, '10:00'), end: null, completed: true, order: 0 },
      { id: 'p-train', parentId: 'p-coast', categoryId: 'place', title: 'Train to the coast', notes: '', start: at(7, '08:30'), end: null, completed: false, order: 1 },
      { id: 'p-seats', parentId: 'p-train', categoryId: 'personal', title: 'Choose window seats', notes: 'Keep this layer for the journey.', start: null, end: null, completed: false, order: 0 },
      { id: 'p-dinner', parentId: 'p-coast', categoryId: 'people', title: 'Dinner with Mara', notes: 'The tiny place by the harbor.', start: at(9, '19:30'), end: null, completed: false, order: 2 },
      { id: 'p-reset', parentId: null, categoryId: 'personal', title: 'Weekly reset', notes: 'A quieter start to the week.', start: at(0, '18:00'), end: at(0, '19:00'), completed: false, order: 1 },
      { id: 'p-desk', parentId: 'p-reset', categoryId: 'personal', title: 'Clear the desk', notes: '', start: at(0, '18:15'), end: null, completed: false, order: 0 },
      { id: 'p-plan', parentId: 'p-reset', categoryId: 'work', title: 'Plan the week', notes: 'Three meaningful outcomes.', start: at(0, '18:45'), end: null, completed: false, order: 1 },
      { id: 'p-mara', parentId: null, categoryId: 'people', title: 'Mara & June', notes: 'Catch up without rushing.', start: at(2, '10:00'), end: at(2, '12:00'), completed: false, order: 2 },
      { id: 'p-coffee', parentId: 'p-mara', categoryId: 'people', title: 'Coffee at Kiln', notes: '', start: at(2, '11:00'), end: null, completed: false, order: 0 },
      { id: 'p-depth', parentId: null, categoryId: 'work', title: 'Deep work: Depth', notes: 'Make space for the important layers.', start: at(0, '10:00'), end: at(0, '12:00'), completed: false, order: 3 },
      { id: 'p-sketch', parentId: 'p-depth', categoryId: 'personal', title: 'Sketch the calendar spine', notes: '', start: at(0, '10:30'), end: null, completed: true, order: 0 },
      { id: 'p-pottery', parentId: null, categoryId: 'eventually', title: 'Someday: pottery class', notes: 'Keep the wheels turning.', start: null, end: null, completed: false, order: 4 },
      { id: 'p-studios', parentId: 'p-pottery', categoryId: 'personal', title: 'Compare local studios', notes: '', start: null, end: null, completed: false, order: 0 },
      { id: 'p-gift', parentId: null, categoryId: 'people', title: 'Gift for June', notes: 'Something made by hand.', start: null, end: null, completed: false, order: 5 }
    ];
    return { categories: categories, periods: periods };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    CATEGORY_COLORS: CATEGORY_COLORS,
    todayISO: todayISO,
    toISODate: toISODate,
    parseDay: parseDay,
    addDays: addDays,
    startOfWeek: startOfWeek,
    startOfMonth: startOfMonth,
    endOfMonth: endOfMonth,
    weekDates: weekDates,
    monthMatrix: monthMatrix,
    datePart: datePart,
    overlaps: overlaps,
    children: children,
    getPeriod: getPeriod,
    getCategory: getCategory,
    descendantIds: descendantIds,
    wouldCycle: wouldCycle,
    deleteSubtree: deleteSubtree,
    searchPeriods: searchPeriods,
    nextOrder: nextOrder,
    defaultCategory: defaultCategory,
    schedulePeriod: schedulePeriod,
    relocate: relocate,
    unscheduled: unscheduled,
    seedData: seedData
  };
});
