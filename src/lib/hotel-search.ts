// Hotel search links for a city, with the dates of the stay and the travellers.
// Trip.com city id (from trip.com/hotels/<city>-hotels-list-<id>/) and the Booking.com search phrase for the recommended area.
export const HOTEL_AREA: Record<string, { trip: number; area: string }> = {
  bj: { trip: 1, area: 'Wangfujing, Beijing' }, sh: { trip: 2, area: 'Nanjing Road East, Shanghai' },
  ckg: { trip: 4, area: 'Jiefangbei, Chongqing' }, zjj: { trip: 27, area: 'Wulingyuan, Zhangjiajie' },
  gz: { trip: 32, area: 'Beijing Road, Guangzhou' }, gl: { trip: 33, area: 'Zhengyang Pedestrian Street, Guilin' },
  ys: { trip: 871, area: 'West Street, Yangshuo' },
};
/** Children for a hotel link: Trip.com takes children=N&ages=5,9; Booking.com takes group_children=N and one age= per child (Alex, 17.12) */
export function kidParams(site: 'trip' | 'booking', kids = 0, ages: number[] = []): string {
  const a = Array.from({ length: kids }, (_, i) => (Number.isFinite(ages[i]) ? ages[i] : 8));
  return site === 'trip' ? `&children=${kids}` + (kids ? `&ages=${a.join(',')}` : '') : `&group_children=${kids}` + a.map((x) => `&age=${x}`).join('');
}
/** ci / co as YYYY-MM-DD; ad adults; rm rooms; kids + ages. `city` is the English city name (for Booking.com). */
export function hotelSearch(c: string, city: string, ci: string, co: string, ad: number, rm: number, area?: string, kids = 0, ages: number[] = []) {
  const a = HOTEL_AREA[c];
  const dates = ci && co && co > ci;
  return {
    trip: `https://www.trip.com/hotels/list?city=${a?.trip ?? ''}` + (dates ? `&checkIn=${ci}&checkOut=${co}` : '') + `&adult=${ad}&crn=${rm}` + kidParams('trip', kids, ages),
    booking: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(area || `${city}, China`)}` + (dates ? `&checkin=${ci}&checkout=${co}` : '') + `&group_adults=${ad}&no_rooms=${rm}` + kidParams('booking', kids, ages),
  };
}
/** Travellers and rooms from the cost estimate (dc-cost), as the hotel cards use them */
// pax = adults; kids + ages were added 17.12 (older saved settings have no kids: they keep pax as before)
export function travellers(): { ad: number; rm: number; kids: number; ages: number[] } {
  let cs: any = {}; try { cs = JSON.parse(localStorage.getItem('dc-cost') || '{}'); } catch {}
  const kids = Math.min(6, Math.max(0, Number(cs.kids) || 0));
  const ages = (Array.isArray(cs.ages) ? cs.ages : []).map(Number).slice(0, kids);
  return { ad: Math.min(12, Math.max(1, Number(cs.pax) || 4)), rm: cs.room === 'f' ? 1 : Math.max(1, Number(cs.room) || 2), kids, ages };
}
