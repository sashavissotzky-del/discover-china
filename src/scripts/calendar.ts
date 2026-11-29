// Calendar export: an .ics file (Google Calendar, iPhone, Outlook) and single-event Google Calendar links.
// Dates are UTC days (ms). All events are all-day; the end date is exclusive, as the calendar formats expect.

export type CalEvent = { uid: string; title: string; start: number; end: number; desc?: string; loc?: string };

const ymd = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');

// Text values: escape backslash, semicolon, comma and new lines
const escTxt = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines longer than 75 bytes are folded (continuation lines start with a space). Hebrew letters are 2 bytes.
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '', size = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (size + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; size = 0; }
    cur += ch; size += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(events: CalEvent[], calName: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Discover China//Trip//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escTxt(calName)}`];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}@discover-china`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${ymd(e.end)}`, `SUMMARY:${escTxt(e.title)}`, 'TRANSP:TRANSPARENT');
    if (e.desc) lines.push(`DESCRIPTION:${escTxt(e.desc)}`);
    if (e.loc) lines.push(`LOCATION:${escTxt(e.loc)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function downloadIcs(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const gcalLink = (e: CalEvent) =>
  'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.title) +
  `&dates=${ymd(e.start)}/${ymd(e.end)}` + '&details=' + encodeURIComponent(e.desc || '') + (e.loc ? '&location=' + encodeURIComponent(e.loc) : '');
