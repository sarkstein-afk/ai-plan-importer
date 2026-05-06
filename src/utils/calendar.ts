import * as Calendar from 'expo-calendar';
import type { PlanItem } from '../types/plan';

export async function writeEventToCalendar(item: PlanItem) {
  if (item.type !== 'calendar_event' || !item.start_at) return null;
  const permission = await Calendar.requestCalendarPermissionsAsync();
  if (!permission.granted) return null;

  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const calendarId = calendars[0]?.id;
  if (!calendarId) return null;

  return Calendar.createEventAsync(calendarId, {
    title: item.title,
    notes: item.description ?? undefined,
    startDate: new Date(item.start_at),
    endDate: item.end_at ? new Date(item.end_at) : new Date(new Date(item.start_at).getTime() + 60 * 60 * 1000),
  });
}
