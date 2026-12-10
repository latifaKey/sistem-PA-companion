import fs from 'fs';
import path from 'path';
import { fallbackCalendarEvents, fallbackReminders } from './fallbackData';

export interface StoredCalendarEvent {
  id: string;
  title: string;
  description: string | null;
  eventType: string;
  startDate: string;
  endDate: string | null;
  isAllDay: boolean;
  location: string | null;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredReminder {
  id: string;
  title: string;
  reminderType: string;
  targetDate: string;
  reminderTime: string;
  priority: string;
  isNotified: boolean;
  isDismissed: boolean;
  notes: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface CalendarStoreData {
  events: StoredCalendarEvent[];
  reminders: StoredReminder[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'calendar-store.json');

const globalForStore = globalThis as unknown as {
  __paCalendarStore?: CalendarStoreData;
};

function buildInitialStore(): CalendarStoreData {
  return {
    events: fallbackCalendarEvents.map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description ?? null,
      eventType: e.eventType ?? 'CONSULTATION',
      startDate: new Date(e.startDate).toISOString(),
      endDate: e.endDate ? new Date(e.endDate).toISOString() : null,
      isAllDay: Boolean(e.isAllDay),
      location: e.location ?? null,
      status: e.status ?? 'SCHEDULED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })),
    reminders: fallbackReminders.map((r: any) => ({
      id: r.id,
      title: r.title,
      reminderType: r.reminderType ?? 'DEADLINE',
      targetDate: new Date(r.targetDate).toISOString(),
      reminderTime: r.reminderTime ?? '09:00',
      priority: r.priority ?? 'High',
      isNotified: Boolean(r.isNotified),
      isDismissed: Boolean(r.isDismissed),
      notes: r.notes ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })),
  };
}

function readStore(): CalendarStoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as CalendarStoreData;
      if (parsed && Array.isArray(parsed.events) && Array.isArray(parsed.reminders)) {
        globalForStore.__paCalendarStore = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to memory store if filesystem is unavailable/read-only
  }

  if (!globalForStore.__paCalendarStore) {
    globalForStore.__paCalendarStore = buildInitialStore();
    writeStore(globalForStore.__paCalendarStore);
  }

  return globalForStore.__paCalendarStore;
}

function writeStore(data: CalendarStoreData): void {
  globalForStore.__paCalendarStore = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Serverless read-only filesystem: memory store still remains updated
  }
}

export function getLocalCalendarData(): CalendarStoreData {
  const store = readStore();
  return {
    events: [...store.events].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    ),
    reminders: [...store.reminders].sort(
      (a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime()
    ),
  };
}

export function createLocalEvent(input: {
  title: string;
  description?: string | null;
  eventType?: string;
  startDate: string;
  endDate?: string | null;
  isAllDay?: boolean;
  location?: string | null;
  status?: string;
}): StoredCalendarEvent {
  const store = readStore();
  const now = new Date().toISOString();
  const event: StoredCalendarEvent = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: input.title,
    description: input.description ?? null,
    eventType: input.eventType || 'CONSULTATION',
    startDate: new Date(input.startDate).toISOString(),
    endDate: input.endDate ? new Date(input.endDate).toISOString() : null,
    isAllDay: Boolean(input.isAllDay),
    location: input.location ?? null,
    status: input.status || 'SCHEDULED',
    createdAt: now,
    updatedAt: now,
  };
  store.events.push(event);
  writeStore(store);
  return event;
}

export function updateLocalEvent(
  id: string,
  updates: Partial<Omit<StoredCalendarEvent, 'id'>>
): StoredCalendarEvent | null {
  const store = readStore();
  const idx = store.events.findIndex((e) => e.id === id);
  if (idx === -1) return null;

  const current = store.events[idx];
  const updated: StoredCalendarEvent = {
    ...current,
    ...(updates.title !== undefined && { title: updates.title }),
    ...(updates.description !== undefined && { description: updates.description }),
    ...(updates.eventType !== undefined && { eventType: updates.eventType }),
    ...(updates.startDate !== undefined && {
      startDate: new Date(updates.startDate).toISOString(),
    }),
    ...(updates.endDate !== undefined && {
      endDate: updates.endDate ? new Date(updates.endDate).toISOString() : null,
    }),
    ...(updates.isAllDay !== undefined && { isAllDay: Boolean(updates.isAllDay) }),
    ...(updates.location !== undefined && { location: updates.location }),
    ...(updates.status !== undefined && { status: updates.status }),
    updatedAt: new Date().toISOString(),
  };

  store.events[idx] = updated;
  writeStore(store);
  return updated;
}

export function deleteLocalEvent(id: string): boolean {
  const store = readStore();
  const prevLen = store.events.length;
  store.events = store.events.filter((e) => e.id !== id);
  if (store.events.length === prevLen) return false;
  writeStore(store);
  return true;
}

export function createLocalReminder(input: {
  title: string;
  reminderType?: string;
  targetDate: string;
  reminderTime?: string;
  priority?: string;
  notes?: string | null;
}): StoredReminder {
  const store = readStore();
  const now = new Date().toISOString();
  const reminder: StoredReminder = {
    id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: input.title,
    reminderType: input.reminderType || 'DEADLINE',
    targetDate: new Date(input.targetDate).toISOString(),
    reminderTime: input.reminderTime || '09:00',
    priority: input.priority || 'Medium',
    isNotified: false,
    isDismissed: false,
    notes: input.notes ?? null,
    createdAt: now,
    updatedAt: now,
  };
  store.reminders.push(reminder);
  writeStore(store);
  return reminder;
}

export function updateLocalReminder(
  id: string,
  updates: Partial<Omit<StoredReminder, 'id'>>
): StoredReminder | null {
  const store = readStore();
  const idx = store.reminders.findIndex((r) => r.id === id);
  if (idx === -1) return null;

  const current = store.reminders[idx];
  const updated: StoredReminder = {
    ...current,
    ...(updates.title !== undefined && { title: updates.title }),
    ...(updates.reminderType !== undefined && { reminderType: updates.reminderType }),
    ...(updates.targetDate !== undefined && {
      targetDate: new Date(updates.targetDate).toISOString(),
    }),
    ...(updates.reminderTime !== undefined && { reminderTime: updates.reminderTime }),
    ...(updates.priority !== undefined && { priority: updates.priority }),
    ...(updates.isNotified !== undefined && { isNotified: Boolean(updates.isNotified) }),
    ...(updates.isDismissed !== undefined && { isDismissed: Boolean(updates.isDismissed) }),
    ...(updates.notes !== undefined && { notes: updates.notes }),
    updatedAt: new Date().toISOString(),
  };

  store.reminders[idx] = updated;
  writeStore(store);
  return updated;
}

export function deleteLocalReminder(id: string): boolean {
  const store = readStore();
  const prevLen = store.reminders.length;
  store.reminders = store.reminders.filter((r) => r.id !== id);
  if (store.reminders.length === prevLen) return false;
  writeStore(store);
  return true;
}
