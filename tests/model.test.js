const assert = require('assert');
const M = require('../android/assets/model.js');

const seed = M.seedData();
const periods = seed.periods;
const categories = seed.categories;
const today = M.todayISO();

assert(categories.some(category => category.name === 'Place'));
assert(categories.some(category => category.name === 'People'));
assert(categories.some(category => category.name === 'Eventually'));
assert(periods.length >= 10);
assert(M.getPeriod(periods, 'p-seats').parentId === 'p-train');

const week = M.weekDates(today);
assert.strictEqual(week.length, 7);
assert.strictEqual(week[0], M.startOfWeek(today));
assert.strictEqual(M.monthMatrix(today).length, 42);
assert.strictEqual(M.addDays('2026-01-31', 1), '2026-02-01');
assert.strictEqual(M.endOfMonth('2026-02-10'), '2026-02-28');

const coast = M.getPeriod(periods, 'p-coast');
assert(M.overlaps(coast, M.addDays(today, 7), M.addDays(today, 7)));
assert(!M.overlaps(coast, M.addDays(today, 30), M.addDays(today, 30)));
assert(M.descendantIds(periods, 'p-coast').includes('p-seats'));
assert(M.wouldCycle(periods, 'p-coast', 'p-seats'));
assert(!M.wouldCycle(periods, 'p-seats', 'p-coast'));
assert.strictEqual(M.relocate(periods, 'p-coast', undefined, 'p-seats', 'inside').ok, false);

const movedGift = M.relocate(periods, 'p-gift', null, 'p-coast', 'before');
assert(movedGift.ok);
assert.strictEqual(M.children(movedGift.periods, null)[0].id, 'p-gift');
assert.strictEqual(M.getPeriod(movedGift.periods, 'p-gift').parentId, null);

const nestedMove = M.relocate(periods, 'p-gift', 'p-coast', null, null);
assert(nestedMove.ok);
assert.strictEqual(M.getPeriod(nestedMove.periods, 'p-gift').parentId, 'p-coast');

const remaining = M.deleteSubtree(periods, 'p-coast');
assert(!remaining.some(period => period.id === 'p-coast'));
assert(!remaining.some(period => period.id === 'p-seats'));
assert(remaining.some(period => period.id === 'p-reset'));

assert(M.searchPeriods(periods, 'harbor').some(period => period.id === 'p-dinner'));
assert(M.searchPeriods(periods, 'window').some(period => period.id === 'p-seats'));
assert(M.unscheduled(periods).some(period => period.id === 'p-pottery'));
assert(M.unscheduled(periods).some(period => period.id === 'p-seats'));

const scheduled = M.schedulePeriod(M.getPeriod(periods, 'p-pottery'), today, categories);
assert.strictEqual(M.datePart(scheduled.start), today);
assert.notStrictEqual(scheduled.categoryId, 'eventually');

const rescheduledCoast = M.schedulePeriod(coast, M.addDays(today, 20), categories);
assert.strictEqual(M.datePart(rescheduledCoast.start), M.addDays(today, 20));
assert.strictEqual(M.datePart(rescheduledCoast.end), M.addDays(today, 25));

console.log('Depth model tests passed.');
