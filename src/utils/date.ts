import { addDays, differenceInCalendarDays, format, isSameDay, parseISO, startOfDay } from 'date-fns';
import type { PlanItem } from '../types/plan';

const weekdayMap: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

export function formatPlanTime(item: Pick<PlanItem, 'start_at' | 'end_at' | 'due_at'>) {
  if (item.start_at) return `${format(parseISO(item.start_at), 'MM-dd HH:mm')}${item.end_at ? ` - ${format(parseISO(item.end_at), 'HH:mm')}` : ''}`;
  if (item.due_at) return `截止 ${format(parseISO(item.due_at), 'MM-dd HH:mm')}`;
  return '未设置时间';
}

export function dateKey(date: Date) {
  return format(date, 'yyyy-MM-dd');
}

export function todayDateKey() {
  return dateKey(new Date());
}

export function occursOnDate(item: PlanItem, date: Date) {
  if (item.status === 'cancelled') return false;
  if (item.start_at && isSameDay(parseISO(item.start_at), date)) return true;
  if (item.due_at && isSameDay(parseISO(item.due_at), date)) return true;
  if (item.type !== 'habit' || !item.start_at || !item.recurrence_rule) return false;

  const start = parseISO(item.start_at);
  if (date < start && !isSameDay(date, start)) return false;

  const parts = parseRrule(item.recurrence_rule);
  if (parts.FREQ === 'DAILY') {
    const diff = differenceInCalendarDays(date, start);
    if (diff < 0) return false;
    if (parts.COUNT && diff >= Number(parts.COUNT)) return false;
    return true;
  }

  if (parts.FREQ === 'WEEKLY') {
    const days = (parts.BYDAY ?? '').split(',').map((day) => weekdayMap[day]).filter((day) => day !== undefined);
    if (!days.includes(date.getDay())) return false;
    if (parts.COUNT) {
      const possibleDays = buildOccurrenceDates(start, Number(parts.COUNT), days);
      return possibleDays.some((possibleDate) => isSameDay(possibleDate, date));
    }
    return true;
  }

  return false;
}

export function isTodayPlan(item: PlanItem) {
  return occursOnDate(item, new Date());
}

export function getNextOccurrenceDate(item: PlanItem, from = new Date()) {
  const cursorStart = startOfDay(from);
  for (let i = 0; i <= 180; i += 1) {
    const candidate = addDays(cursorStart, i);
    if (occursOnDate(item, candidate)) return candidate;
  }
  return null;
}

export function buildOccurrenceDates(start: Date, count: number, weekdays?: number[]) {
  const dates: Date[] = [];
  let cursor = start;
  while (dates.length < count && dates.length < 366) {
    if (!weekdays || weekdays.includes(cursor.getDay())) {
      dates.push(cursor);
    }
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function parseRrule(rrule: string) {
  return rrule.split(';').reduce<Record<string, string>>((acc, part) => {
    const [key, value] = part.split('=');
    if (key && value) acc[key] = value;
    return acc;
  }, {});
}
