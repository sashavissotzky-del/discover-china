// Hotel search links for a city, with the dates of the stay and the travellers.
// Trip.com city id (from trip.com/hotels/<city>-hotels-list-<id>/) and the Booking.com search phrase for the recommended area.
export const HOTEL_AREA: Record<string, { trip: number; area: string }> = {
  bj: { trip: 1, area: 'Wangfujing, Beijing' }, sh: { trip: 2, area: 'Nanjing Road East, Shanghai' },
  ckg: { trip: 4, area: 'Jiefangbei, Chongqing' }, zjj: { trip: 27, area: 'Wulingyuan, Zhangjiajie' },
  gz: { trip: 32, area: 'Beijing Road, Guangzhou' }, gl: { trip: 33, area: 'Zhengyang Pedestrian Street, Guilin' },
  ys: { trip: 871, area: 'West Street, Yangshuo' },
};
/** ci / co as YYYY-MM-DD; ad adults; rm rooms. `city` is the English city name (for Booking.com). */
export function hotelSearch(c: string, city: string, ci: string, co: string, ad: number, rm: number, area?: string) {
  const a = HOTEL_AREA[c];
  const dates = ci && co && co > ci;
  return {
    trip: `https://www.trip.com/hotels/list?city=${a?.trip ?? ''}` + (dates ? `&checkIn=${ci}&checkOut=${co}` : '') + `&adult=${ad}&children=0&crn=${rm}`,
    booking: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(area || `${city}, China`)}` + (dates ? `&checkin=${ci}&checkout=${co}` : '') + `&group_adults=${ad}&no_rooms=${rm}&group_children=0`,
  };
}
/** Travellers and rooms from the cost estimate (dc-cost), as the hotel cards use them */
export function travellers(): { ad: number; rm: number } {
  let cs: any = {}; try { cs = JSON.parse(localStorage.getItem('dc-cost') || '{}'); } catch {}
  return { ad: Math.min(12, Math.max(1, Number(cs.pax) || 4)), rm: cs.room === 'f' ? 1 : Math.max(1, Number(cs.room) || 2) };
}
