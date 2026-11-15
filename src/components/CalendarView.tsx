'use client';

import 'temporal-polyfill/global';
import { useEffect, useState } from 'react';
import { useNextCalendarApp, ScheduleXCalendar } from '@schedule-x/react';
import {
  createViewDay,
  createViewWeek,
  createViewMonthGrid,
  createViewMonthAgenda,
} from '@schedule-x/calendar';
import { createEventsServicePlugin } from '@schedule-x/events-service';
import '@schedule-x/theme-default/dist/index.css';

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { Temporal } from 'temporal-polyfill';

const TIMEZONE = 'Asia/Jakarta';

const calendarsConfig = {
  TESTS: { colorName: 'tests', lightColors: { main: '#ef4444', container: '#fee2e2', onContainer: '#991b1b' }, darkColors: { main: '#f87171', container: '#7f1d1d', onContainer: '#fecaca' } },
  ASSIGNMENTS: { colorName: 'assignments', lightColors: { main: '#f59e0b', container: '#fef3c7', onContainer: '#92400e' }, darkColors: { main: '#fbbf24', container: '#78350f', onContainer: '#fde68a' } },
  'CLUBS & ACTS': { colorName: 'clubs', lightColors: { main: '#eab308', container: '#fef9c3', onContainer: '#854d0e' }, darkColors: { main: '#facc15', container: '#713f12', onContainer: '#fef08a' } },
  'TO & COMPS': { colorName: 'comps', lightColors: { main: '#10b981', container: '#d1fae5', onContainer: '#065f46' }, darkColors: { main: '#34d399', container: '#064e3b', onContainer: '#a7f3d0' } },
  TRAININGS: { colorName: 'trainings', lightColors: { main: '#3b82f6', container: '#dbeafe', onContainer: '#1e40af' }, darkColors: { main: '#60a5fa', container: '#1e3a8a', onContainer: '#bfdbfe' } },
  GCAL: { colorName: 'gcal', lightColors: { main: '#8b5cf6', container: '#ede9fe', onContainer: '#5b21b6' }, darkColors: { main: '#a78bfa', container: '#4c1d95', onContainer: '#ddd6fe' } },
  GENERAL: { colorName: 'general', lightColors: { main: '#64748b', container: '#f1f5f9', onContainer: '#334155' }, darkColors: { main: '#94a3b8', container: '#1e293b', onContainer: '#cbd5e1' } },
};

export default function CalendarView() {
  const [eventsService] = useState(() => createEventsServicePlugin());
  const items = useLiveQuery(() => db.items.toArray());

  const calendar = useNextCalendarApp({
    views: [createViewMonthGrid(), createViewWeek(), createViewDay(), createViewMonthAgenda()],
    defaultView: 'week',
    calendars: calendarsConfig,
    plugins: [eventsService],
    isDark: true,
    timezone: TIMEZONE,
  });

  useEffect(() => {
    if (!items) return;

    const formattedEvents = items.map((item) => {
      if (!item.start_time) return null;

      try {
        const isMidnightStart = item.start_time.includes('T00:00:00');
        const noEndTime = !item.end_time;
        const endsAtMidnight = item.end_time && (item.end_time.includes('T23:59:59') || item.end_time.includes('T00:00:00'));
        
        const isAllDay = item.is_all_day || (isMidnightStart && (noEndTime || endsAtMidnight));

        let start: any;
        let end: any;

        if (isAllDay) {
          const dateOnly = item.start_time.split('T')[0];
          start = Temporal.PlainDate.from(dateOnly);
          end = start; 
        } else {
          start = Temporal.Instant.from(item.start_time).toZonedDateTimeISO(TIMEZONE);
          if (item.end_time) {
            end = Temporal.Instant.from(item.end_time).toZonedDateTimeISO(TIMEZONE);
          } else {
            end = start.add({ hours: 1 });
          }
        }

        return {
          id: item.id,
          title: item.title,
          start,
          end,
          calendarId: item.category || 'GENERAL',
          allDay: isAllDay,
        };
      } catch (e) {
        return null;
      }
    }).filter(Boolean);

    eventsService.set(formattedEvents as any);
  }, [items, eventsService]);

  // 🛠️ PERBAIKAN FINAL: Paksa layout pakai Flexbox dan tinggi pixel yang pasti
  return (
    <div 
      className="w-full rounded-2xl border border-gray-800 shadow-2xl bg-gray-900 overflow-hidden" 
      style={{ height: '750px' }} // <--- Gunakan tinggi pixel yang pasti
    >
      <div className="w-full h-full">
        <ScheduleXCalendar calendarApp={calendar} />
      </div>
    </div>
  );
}