// Visit window helpers. Client-side checks give friendly errors fast;
// the database trigger (`prevent_visit_conflict`) is the real guard —
// these helpers never pretend to be the enforcement layer.

export interface VisitWindow {
  date: string; // yyyy-mm-dd (local)
  startTime: string; // HH:mm[:ss]
  endTime: string; // HH:mm[:ss]
}

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Local-calendar ISO date (avoids UTC shift bugs near midnight). */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseISODateToLocalDate(iso: string): Date {
  const [year = 1970, month = 1, day = 1] = iso.split('-').map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

export function toTimeString(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:00`;
}

export function combineDateAndTime(dateISO: string, timeDate: Date): string {
  return `${dateISO} ${toTimeString(timeDate)}`;
}

function normalizeTime(time: string): string {
  return time.slice(0, 5);
}

/** Half-open overlap: [start, end) — back-to-back visits do not conflict. */
export function timesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return normalizeTime(aStart) < normalizeTime(bEnd) && normalizeTime(bStart) < normalizeTime(aEnd);
}

export function validateVisitWindow(
  window: VisitWindow,
  todayISO: string = toISODate(new Date()),
): string | null {
  if (!window.date) return 'Pick a visit date.';
  if (window.date < todayISO) return 'Visit date cannot be in the past.';
  if (!window.startTime) return 'Pick a start time.';
  if (!window.endTime) return 'Pick an end time.';
  if (normalizeTime(window.endTime) <= normalizeTime(window.startTime)) {
    return 'End time must be after the start time.';
  }
  return null;
}

/** "14:30:00" -> "2:30 PM" (en-IN 12-hour display). */
export function formatTimeLabel(time: string | null | undefined): string {
  if (!time) return '—';
  const [hourRaw = 0, minuteRaw = 0] = time.split(':').map(Number);
  const hour = hourRaw ?? 0;
  const minute = minuteRaw ?? 0;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${pad2(minute)} ${suffix}`;
}

export function formatVisitDate(iso: string): string {
  return parseISODateToLocalDate(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
