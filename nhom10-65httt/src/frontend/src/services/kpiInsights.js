/**
 * Tiện ích tổng hợp và đánh giá chỉ số KPI khách sạn (ADR, Occupancy, RevPAR)
 */

export function calculateHotelKpis(performanceRecords = []) {
  const byHotel = new Map();

  performanceRecords.forEach((record) => {
    const key = record.hotelId;
    const current = byHotel.get(key) || {
      hotelId: record.hotelId,
      hotel: record.hotel,
      city: record.city,
      revenue: 0,
      roomsSold: 0,
      roomsAvailable: 0,
      monthsTracked: 0,
    };

    current.revenue += Number(record.roomRevenue || 0);
    current.roomsSold += Number(record.roomsSold || 0);
    current.roomsAvailable += Number(record.roomsAvailable || 0);
    current.monthsTracked += 1;

    byHotel.set(key, current);
  });

  return [...byHotel.values()]
    .map((item) => {
      const adr = item.roomsSold > 0 ? Math.round(item.revenue / item.roomsSold) : 0;
      const occupancy = item.roomsAvailable > 0
        ? Number(((item.roomsSold / item.roomsAvailable) * 100).toFixed(1))
        : 0;
      const revpar = item.roomsAvailable > 0 ? Math.round(item.revenue / item.roomsAvailable) : 0;

      return {
        ...item,
        adr,
        occupancy,
        revpar,
        tier: occupancy >= 75 ? 'Hiệu suất cao' : occupancy >= 50 ? 'Ổn định' : 'Cần tối ưu',
      };
    })
    .sort((a, b) => b.revpar - a.revpar);
}

export function buildAiBenchmarkSummary(hotels = [], priceRecords = [], performanceRecords = []) {
  const kpiList = calculateHotelKpis(performanceRecords);
  if (kpiList.length > 0) {
    return kpiList;
  }

  return hotels.slice(0, 15).map((hotel) => {
    const records = priceRecords.filter((item) => item.hotelId === hotel.id);
    const avgPrice = records.length
      ? Math.round(records.reduce((sum, item) => sum + item.price, 0) / records.length)
      : 0;

    return {
      hotel: hotel.name,
      city: hotel.city,
      adr: avgPrice,
      occupancy: 0,
      revpar: 0,
      revenue: 0,
    };
  });
}