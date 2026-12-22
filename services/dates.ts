// A calendar day is stored as "2026-12-22" in the user's own time zone (toISOString would give the UTC day).
export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

// "2026-12"
export const monthKey = (date = new Date()) => dayKey(date).slice(0, 7);

// Midnight at the start of the day "2026-12-22"
export const parseDay = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

export const startOfDay = (date = new Date()) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

// Monday to Sunday of the week the date is in
export const weekOf = (date = new Date()) => {
  const today = startOfDay(date);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
};

// Weekdays are numbered like Date.getDay(), but shown from Monday to Sunday
export const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdayName = (day: number) => WEEKDAYS[day];
export const shortWeekday = (day: number) => WEEKDAYS[day].slice(0, 3);

export const DAY_MS = 86_400_000;

const DATE_STYLES = {
  weekday: { weekday: 'long' }, // Tuesday
  shortWeekday: { weekday: 'short', month: 'short', day: 'numeric' }, // Tue, Dec 22
  short: { month: 'short', day: 'numeric' }, // Dec 22
  shortWithYear: { month: 'short', day: 'numeric', year: 'numeric' }, // Dec 22, 2026
  day: { month: 'long', day: 'numeric' }, // December 22
  long: { month: 'long', day: 'numeric', year: 'numeric' }, // December 22, 2026
  today: { weekday: 'long', month: 'long', day: 'numeric' }, // Tuesday, December 22
  full: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }, // Tuesday, December 22, 2026
  monthName: { month: 'long' }, // December
  month: { month: 'long', year: 'numeric' }, // December 2026
} satisfies Record<string, Intl.DateTimeFormatOptions>;

export const formatDate = (date: Date | number | string, style: keyof typeof DATE_STYLES) =>
  new Date(date).toLocaleDateString('en-US', DATE_STYLES[style]);

// "6:05 PM"
export const formatTime = (date: Date | number) =>
  new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// A length in seconds as "3:05"
export const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${twoDigits(Math.floor(seconds % 60))}`;

// "45 min", "2 h 5 min"
export const formatMinutes = (minutes: number) =>
  minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;

function twoDigits(n: number) {
  return String(n).padStart(2, '0');
}
