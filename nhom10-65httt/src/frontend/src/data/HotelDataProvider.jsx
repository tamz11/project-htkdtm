import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { cities as demoCities, hotels as demoHotels, months, priceRecords as demoPriceRecords, roomTypes as demoRoomTypes } from '../data';
import { isSupabaseConfigured, supabase } from '../services/supabase';

const HotelDataContext = createContext(null);

function mapPriceRecord(record) {
  const capturedAt = record.captured_at || record.created_at;
  const capturedDate = capturedAt ? new Date(capturedAt) : new Date();
  const hotel = record.hotels || {};

  return {
    id: record.id,
    hotelId: record.hotel_id,
    hotel: hotel.name || 'Khách sạn không xác định',
    city: hotel.city || '',
    area: hotel.area || '',
    stars: hotel.stars || 0,
    roomType: record.room_type,
    price: Number(record.price),
    currency: record.currency || 'VND',
    month: months[capturedDate.getMonth()],
    monthIndex: capturedDate.getMonth(),
    date: capturedDate.toISOString().slice(0, 10),
    capturedAt,
    stayDate: record.stay_date,
    source: record.source_name,
    sourceUrl: record.source_url,
  };
}

export function HotelDataProvider({ children }) {
  const [reloadVersion, setReloadVersion] = useState(0);
  const [state, setState] = useState(() => isSupabaseConfigured
    ? { hotels: [], priceRecords: [], source: 'supabase', loading: true, error: null }
    : { hotels: demoHotels, priceRecords: demoPriceRecords, source: 'demo', loading: false, error: null });

  const refresh = useCallback(() => setReloadVersion((version) => version + 1), []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setState({ hotels: demoHotels, priceRecords: demoPriceRecords, source: 'demo', loading: false, error: null });
      return undefined;
    }

    let active = true;
    setState((current) => ({ ...current, loading: true, error: null }));

    async function loadData() {
      const [hotelResult, priceResult] = await Promise.all([
        supabase
          .from('hotels')
          .select('id, name, city, area, stars, rating, image_url, room_types')
          .order('name'),
        supabase
          .from('room_price_snapshots')
          .select('id, hotel_id, room_type, price, currency, stay_date, captured_at, source_name, source_url, hotels(name, city, area, stars)')
          .order('captured_at', { ascending: false })
          .limit(5000),
      ]);

      const error = hotelResult.error || priceResult.error;
      if (error) throw error;

      const prices = (priceResult.data || []).map(mapPriceRecord);
      const defaultByName = new Map(demoHotels.map((hotel) => [hotel.name, hotel]));
      const priceTotals = new Map();
      const priceRooms = new Map();

      prices.forEach((price) => {
        priceTotals.set(price.hotelId, (priceTotals.get(price.hotelId) || 0) + price.price);
        const rooms = priceRooms.get(price.hotelId) || new Set();
        rooms.add(price.roomType);
        priceRooms.set(price.hotelId, rooms);
      });

      const countByHotel = new Map();
      prices.forEach((price) => countByHotel.set(price.hotelId, (countByHotel.get(price.hotelId) || 0) + 1));

      const loadedHotels = (hotelResult.data || []).map((hotel) => {
        const visualDefaults = defaultByName.get(hotel.name);
        const roomTypes = hotel.room_types?.length
          ? hotel.room_types
          : [...(priceRooms.get(hotel.id) || [])];
        const observations = countByHotel.get(hotel.id) || 0;

        return {
          ...visualDefaults,
          id: hotel.id,
          name: hotel.name,
          city: hotel.city,
          area: hotel.area || '',
          stars: hotel.stars || 0,
          rating: hotel.rating === null ? null : Number(hotel.rating),
          imageUrl: hotel.image_url || null,
          roomTypes,
          base: observations ? Math.round(priceTotals.get(hotel.id) / observations) : 0,
          isLive: true,
        };
      });

      if (active) {
        setState({ hotels: loadedHotels, priceRecords: prices, source: 'supabase', loading: false, error: null });
      }
    }

    loadData().catch((error) => {
      if (active) {
        setState((current) => ({
          ...current,
          source: 'supabase',
          loading: false,
          error: error.message || 'Không thể tải dữ liệu từ Supabase.',
        }));
      }
    });

    return () => { active = false; };
  }, [reloadVersion]);

  const roomTypes = useMemo(() => {
    if (state.source === 'demo') return demoRoomTypes;
    return [...new Set(state.priceRecords.map((record) => record.roomType))].sort();
  }, [state.priceRecords, state.source]);
  const cities = useMemo(() => {
    if (state.source === 'demo') return demoCities;
    return [...new Set(state.hotels.map((hotel) => hotel.city))].sort();
  }, [state.hotels, state.source]);

  return (
    <HotelDataContext.Provider value={{ ...state, cities, roomTypes, refresh }}>
      {children}
    </HotelDataContext.Provider>
  );
}

export function useHotelData() {
  const context = useContext(HotelDataContext);
  if (!context) throw new Error('useHotelData must be used inside HotelDataProvider.');
  return context;
}
