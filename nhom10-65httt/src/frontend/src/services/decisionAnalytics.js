const METRIC_KEYS = ['adr', 'occupancy', 'revpar', 'revenue'];

export const DECISION_CRITERIA = [
  { key: 'adr', label: 'ADR', unit: '₫' },
  { key: 'occupancy', label: 'Công suất', unit: '%' },
  { key: 'revpar', label: 'RevPAR', unit: '₫' },
  { key: 'revenue', label: 'Doanh thu', unit: '₫' },
];

export function getPerformanceMonthKeys(records = []) {
  return [...new Set(records
    .map((record) => String(record.month || '').slice(0, 7))
    .filter((month) => /^\d{4}-(0[1-9]|1[0-2])$/.test(month)))]
    .sort();
}

function isValidPerformanceRecord(record) {
  const roomsAvailable = Number(record.roomsAvailable);
  const roomsSold = Number(record.roomsSold);
  const roomRevenue = Number(record.roomRevenue);
  return Number.isFinite(roomsAvailable)
    && roomsAvailable > 0
    && Number.isFinite(roomsSold)
    && roomsSold >= 0
    && roomsSold <= roomsAvailable
    && Number.isFinite(roomRevenue)
    && roomRevenue >= 0;
}

function buildMonthlyMetricRows(hotels, performanceRecords, {
  city = 'Tất cả',
  stars = 'Tất cả',
  months = [],
  includeEstimated = true,
} = {}) {
  const hotelById = new Map(hotels.map((hotel) => [hotel.id, hotel]));
  const monthSet = new Set(months);
  const monthly = new Map();

  performanceRecords.forEach((record) => {
    const hotel = hotelById.get(record.hotelId);
    const month = String(record.month || '').slice(0, 7);
    if (!hotel || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    if (city !== 'Tất cả' && hotel.city !== city) return;
    if (stars !== 'Tất cả' && String(hotel.stars || 0) !== String(stars)) return;
    if (monthSet.size && !monthSet.has(month)) return;
    if (!includeEstimated && record.source?.startsWith('ƯỚC TÍNH')) return;
    if (!isValidPerformanceRecord(record)) return;

    const key = `${record.hotelId}|${month}`;
    const current = monthly.get(key) || {
      hotelId: record.hotelId,
      month,
      roomsAvailable: 0,
      roomsSold: 0,
      roomRevenue: 0,
    };
    current.roomsAvailable += Number(record.roomsAvailable);
    current.roomsSold += Number(record.roomsSold);
    current.roomRevenue += Number(record.roomRevenue);
    monthly.set(key, current);
  });

  return [...monthly.values()].map((record) => {
    const hotel = hotelById.get(record.hotelId);
    return {
      ...record,
      hotel: hotel.name,
      city: hotel.city || '',
      stars: Number(hotel.stars) || 0,
      adr: record.roomsSold > 0 ? record.roomRevenue / record.roomsSold : null,
      occupancy: record.roomsSold / record.roomsAvailable * 100,
      revpar: record.roomRevenue / record.roomsAvailable,
    };
  });
}

export function buildHotelMetricRows(hotels = [], performanceRecords = [], options = {}) {
  const monthRows = buildMonthlyMetricRows(hotels, performanceRecords, options);
  const expectedMonths = options.months?.length
    ? new Set(options.months).size
    : getPerformanceMonthKeys(performanceRecords).length;
  const byHotel = new Map();

  monthRows.forEach((record) => {
    const current = byHotel.get(record.hotelId) || {
      hotelId: record.hotelId,
      hotel: record.hotel,
      city: record.city,
      stars: record.stars,
      roomsAvailable: 0,
      roomsSold: 0,
      revenue: 0,
      monthsTracked: 0,
    };
    current.roomsAvailable += record.roomsAvailable;
    current.roomsSold += record.roomsSold;
    current.revenue += record.roomRevenue;
    current.monthsTracked += 1;
    byHotel.set(record.hotelId, current);
  });

  return [...byHotel.values()]
    .filter((item) => item.monthsTracked === expectedMonths)
    .map((item) => ({
      ...item,
      adr: item.roomsSold > 0 ? item.revenue / item.roomsSold : null,
      occupancy: item.roomsAvailable > 0 ? item.roomsSold / item.roomsAvailable * 100 : null,
      revpar: item.roomsAvailable > 0 ? item.revenue / item.roomsAvailable : null,
    }))
    .sort((a, b) => a.hotel.localeCompare(b.hotel, 'vi'));
}

export function buildHotelMonthRows(hotels = [], performanceRecords = [], options = {}) {
  return buildMonthlyMetricRows(hotels, performanceRecords, options)
    .sort((a, b) => a.month.localeCompare(b.month) || a.hotel.localeCompare(b.hotel, 'vi'));
}

function squaredDistance(first, second) {
  return first.reduce((sum, value, index) => sum + (value - second[index]) ** 2, 0);
}

function normalizedVectors(rows, featureKeys) {
  const bounds = featureKeys.map((key) => {
    const values = rows.map((row) => Number(row[key]));
    return { min: Math.min(...values), max: Math.max(...values) };
  });
  return rows.map((row) => featureKeys.map((key, index) => {
    const { min, max } = bounds[index];
    return max === min ? 0 : (Number(row[key]) - min) / (max - min);
  }));
}

function silhouetteScore(vectors, assignments, clusterCount) {
  if (clusterCount < 2 || vectors.length < 2) return null;
  const members = Array.from({ length: clusterCount }, (_, index) =>
    vectors.map((vector, rowIndex) => ({ vector, rowIndex }))
      .filter(({ rowIndex }) => assignments[rowIndex] === index));
  let scoreSum = 0;

  vectors.forEach((vector, index) => {
    const own = members[assignments[index]];
    if (own.length < 2) return;
    const a = own.reduce((sum, item) => sum + Math.sqrt(squaredDistance(vector, item.vector)), 0) / (own.length - 1);
    const b = Math.min(...members
      .filter((cluster) => cluster.length)
      .filter((cluster, clusterIndex) => clusterIndex !== assignments[index])
      .map((cluster) => cluster.reduce(
        (sum, item) => sum + Math.sqrt(squaredDistance(vector, item.vector)),
        0,
      ) / cluster.length));
    const denominator = Math.max(a, b);
    scoreSum += denominator > 0 && Number.isFinite(b) ? (b - a) / denominator : 0;
  });

  return scoreSum / vectors.length;
}

export function clusterHotels(rows = [], clusterCount = 3, featureKeys = ['adr', 'occupancy', 'revpar']) {
  const features = [...new Set(featureKeys)].filter((key) => METRIC_KEYS.includes(key));
  const validRows = rows.filter((row) =>
    features.length > 0 && features.every((key) => Number.isFinite(Number(row[key]))));
  const k = Math.floor(Number(clusterCount));
  if (k < 2 || k > validRows.length) {
    return { ready: false, reason: 'Chọn số cụm từ 2 đến số khách sạn có đủ dữ liệu.', clusters: [], items: [] };
  }

  const vectors = normalizedVectors(validRows, features);
  const centers = [vectors[0]];
  while (centers.length < k) {
    const nextIndex = vectors.reduce((bestIndex, vector, index) => {
      const nearest = Math.min(...centers.map((center) => squaredDistance(vector, center)));
      const bestDistance = Math.min(...centers.map((center) => squaredDistance(vectors[bestIndex], center)));
      return nearest > bestDistance ? index : bestIndex;
    }, 0);
    centers.push(vectors[nextIndex]);
  }

  let assignments = Array(validRows.length).fill(-1);
  for (let iteration = 0; iteration < 100; iteration += 1) {
    const nextAssignments = vectors.map((vector) => centers.reduce(
      (bestIndex, center, index) =>
        squaredDistance(vector, center) < squaredDistance(vector, centers[bestIndex]) ? index : bestIndex,
      0,
    ));
    const changed = nextAssignments.some((cluster, index) => cluster !== assignments[index]);
    assignments = nextAssignments;
    const groups = Array.from({ length: k }, () => []);
    vectors.forEach((vector, index) => groups[assignments[index]].push(vector));
    groups.forEach((group, index) => {
      if (group.length) {
        centers[index] = centers[index].map((_, featureIndex) =>
          group.reduce((sum, vector) => sum + vector[featureIndex], 0) / group.length);
      }
    });
    if (!changed) break;
  }

  const items = validRows.map((row, index) => ({ ...row, cluster: assignments[index] + 1 }));
  const clusters = Array.from({ length: k }, (_, index) => {
    const members = items.filter((item) => item.cluster === index + 1);
    const average = (key) => members.length
      ? members.reduce((sum, item) => sum + Number(item[key]), 0) / members.length
      : null;
    return {
      id: index + 1,
      count: members.length,
      adr: average('adr'),
      occupancy: average('occupancy'),
      revpar: average('revpar'),
      revenue: average('revenue'),
      members,
    };
  });
  const sse = vectors.reduce(
    (sum, vector, index) => sum + squaredDistance(vector, centers[assignments[index]]),
    0,
  );

  return {
    ready: true,
    features,
    items,
    clusters,
    sse,
    silhouette: silhouetteScore(vectors, assignments, k),
  };
}

function normalizeWeights(weights = {}) {
  const values = DECISION_CRITERIA.map(({ key }) => Math.max(0, Number(weights[key]) || 0));
  const total = values.reduce((sum, value) => sum + value, 0);
  const normalized = total > 0 ? values.map((value) => value / total) : values.map(() => 1 / values.length);
  return Object.fromEntries(DECISION_CRITERIA.map(({ key }, index) => [key, normalized[index]]));
}

function scoreTopsis(rows, weights) {
  const eligible = rows.filter((row) =>
    DECISION_CRITERIA.every(({ key }) => Number.isFinite(Number(row[key])) && Number(row[key]) >= 0));
  if (!eligible.length) return [];
  const normalizedWeights = normalizeWeights(weights);
  const denominators = Object.fromEntries(DECISION_CRITERIA.map(({ key }) => [
    key,
    Math.sqrt(eligible.reduce((sum, row) => sum + Number(row[key]) ** 2, 0)),
  ]));
  const weighted = eligible.map((row) => Object.fromEntries(DECISION_CRITERIA.map(({ key }) => [
    key,
    denominators[key] > 0 ? Number(row[key]) / denominators[key] * normalizedWeights[key] : 0,
  ])));
  const idealBest = Object.fromEntries(DECISION_CRITERIA.map(({ key }) => [
    key, Math.max(...weighted.map((row) => row[key])),
  ]));
  const idealWorst = Object.fromEntries(DECISION_CRITERIA.map(({ key }) => [
    key, Math.min(...weighted.map((row) => row[key])),
  ]));

  return eligible.map((row, index) => {
    const distanceBest = Math.sqrt(DECISION_CRITERIA.reduce(
      (sum, { key }) => sum + (weighted[index][key] - idealBest[key]) ** 2,
      0,
    ));
    const distanceWorst = Math.sqrt(DECISION_CRITERIA.reduce(
      (sum, { key }) => sum + (weighted[index][key] - idealWorst[key]) ** 2,
      0,
    ));
    return {
      ...row,
      distanceBest,
      distanceWorst,
      score: distanceBest + distanceWorst > 0 ? distanceWorst / (distanceBest + distanceWorst) : 0,
    };
  }).sort((a, b) => b.score - a.score).map((item, index) => ({ ...item, rank: index + 1 }));
}

export function rankHotelsTopsis(rows = [], weights = {}, sensitivityCriterion = null) {
  const normalizedWeights = normalizeWeights(weights);
  const items = scoreTopsis(rows, normalizedWeights);
  let sensitivityItems = [];

  if (sensitivityCriterion && DECISION_CRITERIA.some(({ key }) => key === sensitivityCriterion)) {
    const selectedWeight = Math.min(1, normalizedWeights[sensitivityCriterion] + 0.1);
    const otherWeightTotal = 1 - normalizedWeights[sensitivityCriterion];
    const adjustedWeights = Object.fromEntries(DECISION_CRITERIA.map(({ key }) => [
      key,
      key === sensitivityCriterion
        ? selectedWeight
        : otherWeightTotal > 0
          ? normalizedWeights[key] * (1 - selectedWeight) / otherWeightTotal
          : (1 - selectedWeight) / (DECISION_CRITERIA.length - 1),
    ]));
    sensitivityItems = scoreTopsis(rows, adjustedWeights);
  }

  return { items, weights: normalizedWeights, sensitivityItems };
}

export function calculatePearson(rows = [], xKey, yKey) {
  const pairs = rows.map((row) => [Number(row[xKey]), Number(row[yKey])])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pairs.length < 3) return { r: null, n: pairs.length };
  const meanX = pairs.reduce((sum, [x]) => sum + x, 0) / pairs.length;
  const meanY = pairs.reduce((sum, [, y]) => sum + y, 0) / pairs.length;
  const numerator = pairs.reduce((sum, [x, y]) => sum + (x - meanX) * (y - meanY), 0);
  const sumSquaresX = pairs.reduce((sum, [x]) => sum + (x - meanX) ** 2, 0);
  const sumSquaresY = pairs.reduce((sum, [, y]) => sum + (y - meanY) ** 2, 0);
  const denominator = Math.sqrt(sumSquaresX * sumSquaresY);
  return { r: denominator > 0 ? numerator / denominator : null, n: pairs.length };
}

export function buildCorrelationMatrix(rows = [], metricKeys = METRIC_KEYS) {
  return metricKeys.map((rowKey) => ({
    key: rowKey,
    values: metricKeys.map((columnKey) => ({
      key: columnKey,
      ...calculatePearson(rows, rowKey, columnKey),
    })),
  }));
}
