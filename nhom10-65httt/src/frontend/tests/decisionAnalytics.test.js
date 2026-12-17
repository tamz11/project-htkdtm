import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCorrelationMatrix,
  buildHotelMetricRows,
  buildHotelMonthRows,
  calculatePearson,
  clusterHotels,
  getPerformanceMonthKeys,
  rankHotelsTopsis,
} from '../src/services/decisionAnalytics.js';

const hotels = [
  { id: 1, name: 'Hotel A', city: 'Hà Nội', stars: 4 },
  { id: 2, name: 'Hotel B', city: 'Hà Nội', stars: 3 },
  { id: 3, name: 'Hotel C', city: 'Đà Nẵng', stars: 5 },
];

const records = [
  { hotelId: 1, month: '2026-01-01', roomsAvailable: 100, roomsSold: 80, roomRevenue: 80000000 },
  { hotelId: 1, month: '2026-02-01', roomsAvailable: 100, roomsSold: 90, roomRevenue: 99000000 },
  { hotelId: 2, month: '2026-01-01', roomsAvailable: 100, roomsSold: 40, roomRevenue: 40000000 },
  { hotelId: 2, month: '2026-02-01', roomsAvailable: 100, roomsSold: 50, roomRevenue: 50000000 },
  { hotelId: 3, month: '2026-01-01', roomsAvailable: 100, roomsSold: 60, roomRevenue: 72000000 },
  { hotelId: 3, month: '2026-02-01', roomsAvailable: 100, roomsSold: 70, roomRevenue: 91000000 },
];

test('period metrics use weighted totals and require complete selected month coverage', () => {
  const summary = buildHotelMetricRows(hotels, [...records, {
    hotelId: 3, month: '2026-03-01', roomsAvailable: 100, roomsSold: 75, roomRevenue: 97500000,
  }], { months: ['2026-01', '2026-02'] });
  assert.equal(summary.length, 3);
  assert.equal(summary.find((item) => item.hotelId === 1).adr, 179000000 / 170);
  assert.equal(summary.find((item) => item.hotelId === 1).occupancy, 85);

  const incomplete = buildHotelMetricRows(hotels, records.slice(0, 5), { months: ['2026-01', '2026-02'] });
  assert.equal(incomplete.length, 2);
});

test('estimated records can be excluded and month lists are valid and sorted', () => {
  const estimated = { ...records[0], source: 'ƯỚC TÍNH - minh họa' };
  const summary = buildHotelMetricRows(hotels, [estimated], {
    months: ['2026-01'],
    includeEstimated: false,
  });
  assert.deepEqual(summary, []);
  assert.deepEqual(getPerformanceMonthKeys([{ month: '2026-12-01' }, { month: 'bad' }, { month: '2026-01-01' }]), [
    '2026-01', '2026-12',
  ]);
});

test('monthly observations aggregate by hotel and month', () => {
  const monthly = buildHotelMonthRows(hotels, [records[0], { ...records[0], roomRevenue: 20000000 }], {
    months: ['2026-01'],
  });
  assert.equal(monthly.length, 1);
  assert.equal(monthly[0].roomRevenue, 100000000);
  assert.equal(monthly[0].adr, 625000);
});

test('K-Means returns normalized clusters and rejects invalid K', () => {
  const rows = [
    { hotel: 'A', adr: 100, occupancy: 90, revpar: 90, revenue: 900 },
    { hotel: 'B', adr: 110, occupancy: 88, revpar: 97, revenue: 950 },
    { hotel: 'C', adr: 700, occupancy: 35, revpar: 245, revenue: 500 },
    { hotel: 'D', adr: 750, occupancy: 30, revpar: 225, revenue: 520 },
  ];
  const result = clusterHotels(rows, 2, ['adr', 'occupancy', 'revpar']);
  assert.equal(result.ready, true);
  assert.equal(result.clusters.reduce((sum, cluster) => sum + cluster.count, 0), 4);
  assert.ok(Number.isFinite(result.sse));
  assert.ok(result.silhouette > 0);
  assert.equal(clusterHotels(rows, 5).ready, false);
});

test('TOPSIS ranks alternatives, normalizes weights, and computes sensitivity scenario', () => {
  const rows = [
    { hotel: 'A', adr: 100, occupancy: 90, revpar: 90, revenue: 900 },
    { hotel: 'B', adr: 80, occupancy: 60, revpar: 48, revenue: 700 },
    { hotel: 'C', adr: 60, occupancy: 40, revpar: 24, revenue: 400 },
  ];
  const result = rankHotelsTopsis(rows, { adr: 1, occupancy: 1, revpar: 1, revenue: 1 }, 'occupancy');
  assert.equal(result.items[0].hotel, 'A');
  assert.equal(result.items[0].rank, 1);
  assert.equal(result.sensitivityItems.length, rows.length);
  assert.ok(Math.abs(Object.values(result.weights).reduce((sum, value) => sum + value, 0) - 1) < 1e-12);
});

test('Pearson reports perfect relationships and handles insufficient or constant pairs', () => {
  assert.equal(calculatePearson([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }], 'x', 'y').r, 1);
  assert.deepEqual(calculatePearson([{ x: 1, y: 2 }, { x: 2, y: 4 }], 'x', 'y'), { r: null, n: 2 });
  assert.equal(calculatePearson([{ x: 2, y: 2 }, { x: 2, y: 4 }, { x: 2, y: 6 }], 'x', 'y').r, null);
  assert.equal(buildCorrelationMatrix(records).length, 4);
});
