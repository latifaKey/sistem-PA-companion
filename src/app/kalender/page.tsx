'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  AlertTriangle,
  Bell,
  CheckCircle2,
  CalendarCheck,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  Pencil,
  Trash2,
  Check,
  Database,
  HardDrive,
  ListTodo,
  Sparkles,
} from 'lucide-react';
import { formatDateIndo } from '@/lib/utils';
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  startOfDay,
  differenceInCalendarDays,
  getYear,
  getMonth,
  setMonth,
  setYear,
} from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { SkeletonLoading } from '@/components/ui/SkeletonLoading';

interface CalendarEventItem {
  id: string;
  title: string;
  description?: string | null;
  eventType: string;
  startDate: string;
  endDate?: string | null;
  isAllDay?: boolean;
  location?: string | null;
  status: string;
}

interface ReminderItem {
  id: string;
  title: string;
  reminderType: string;
  targetDate: string;
  reminderTime?: string | null;
  priority: string;
  isDismissed: boolean;
  notes?: string | null;
}

interface TaskDeadlineItem {
  id: string;
  title: string;
  category: string;
  priority: string;
  status: string;
  deadline: string;
  isCompleted: boolean;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  CONSULTATION: 'Bimbingan Dosen',
  DEADLINE: 'Tenggat / Deadline',
  SEMINAR: 'Seminar Proposal / Hasil',
  DEFENSE: 'Sidang Akhir',
  EXPERIMENT: 'Eksperimen / Uji Model',
  REVISION: 'Revisi Naskah',
  PERSONAL: 'Agenda Pribadi',
};

const REMINDER_TYPE_LABELS: Record<string, string> = {
  REVISION_DEADLINE: 'Deadline Revisi',
  SUPERVISOR_CONSULTATION: 'Jadwal Bimbingan',
  PROPOSAL_SUBMISSION: 'Pengumpulan Naskah',
  SEMINAR: 'Persiapan Seminar',
  EXPERIMENT_TARGET: 'Target Eksperimen',
  PERSONAL: 'Pengingat Pribadi',
  DEADLINE: 'Tenggat Umum',
};

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function getCountdownBadge(targetDate: Date): { label: string; isUrgent: boolean; isOverdue: boolean } {
  const diff = differenceInCalendarDays(startOfDay(targetDate), startOfDay(new Date()));
  if (diff < 0) {
    return { label: `Terlewat H+${Math.abs(diff)}`, isUrgent: true, isOverdue: true };
  }
  if (diff === 0) {
    return { label: 'Hari Ini', isUrgent: true, isOverdue: false };
  }
  if (diff === 1) {
    return { label: 'Besok (H-1)', isUrgent: true, isOverdue: false };
  }
  return { label: `H-${diff}`, isUrgent: diff <= 3, isOverdue: false };
}

export default function KalenderPage() {
  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const [selectedDay, setSelectedDay] = useState<Date>(() => new Date());
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [taskDeadlines, setTaskDeadlines] = useState<TaskDeadlineItem[]>([]);
  const [dataSource, setDataSource] = useState<'mysql' | 'local-store' | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modal open & edit states
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);

  // Event Form State
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [eventTime, setEventTime] = useState('10:00');
  const [eventType, setEventType] = useState('CONSULTATION');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDesc, setEventDesc] = useState('');

  // Reminder Form State
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [remTime, setRemTime] = useState('09:00');
  const [remType, setRemType] = useState('REVISION_DEADLINE');
  const [remPriority, setRemPriority] = useState('High');
  const [remNotes, setRemNotes] = useState('');

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  const fetchData = async () => {
    try {
      const res = await fetch('/api/calendar', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal memuat data kalender');
      const data = await res.json();
      setEvents(data.events || []);
      setReminders(data.reminders || []);
      setTaskDeadlines(data.taskDeadlines || []);
      if (data.source === 'mysql' || data.source === 'local-store') {
        setDataSource(data.source);
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Gagal memuat data kalender dari server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Open Event Modal (Add or Edit)
  const openAddEventModal = (forDay?: Date) => {
    const target = forDay || selectedDay;
    setEditingEventId(null);
    setEventTitle('');
    setEventDate(format(target, 'yyyy-MM-dd'));
    setEventTime('10:00');
    setEventType('CONSULTATION');
    setEventLocation('Ruang Dosen TI PNP');
    setEventDesc('');
    setIsEventModalOpen(true);
  };

  const openEditEventModal = (evt: CalendarEventItem) => {
    const d = new Date(evt.startDate);
    setEditingEventId(evt.id);
    setEventTitle(evt.title);
    setEventDate(format(d, 'yyyy-MM-dd'));
    setEventTime(format(d, 'HH:mm'));
    setEventType(evt.eventType || 'CONSULTATION');
    setEventLocation(evt.location || '');
    setEventDesc(evt.description || '');
    setIsEventModalOpen(true);
  };

  // Open Reminder Modal (Add or Edit)
  const openAddReminderModal = (forDay?: Date) => {
    const target = forDay || selectedDay;
    setEditingReminderId(null);
    setRemTitle('');
    setRemDate(format(target, 'yyyy-MM-dd'));
    setRemTime('09:00');
    setRemType('REVISION_DEADLINE');
    setRemPriority('High');
    setRemNotes('');
    setIsReminderModalOpen(true);
  };

  const openEditReminderModal = (rem: ReminderItem) => {
    const d = new Date(rem.targetDate);
    setEditingReminderId(rem.id);
    setRemTitle(rem.title);
    setRemDate(format(d, 'yyyy-MM-dd'));
    setRemTime(rem.reminderTime || '09:00');
    setRemType(rem.reminderType || 'DEADLINE');
    setRemPriority(rem.priority || 'Medium');
    setRemNotes(rem.notes || '');
    setIsReminderModalOpen(true);
  };

  // Save Event (Create or Update)
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim() || !eventDate) return;

    setSubmitting(true);
    try {
      const localDateTime = new Date(`${eventDate}T${eventTime || '09:00'}:00`);
      const payload = {
        ...(editingEventId ? { id: editingEventId } : {}),
        title: eventTitle.trim(),
        description: eventDesc.trim() || null,
        eventType,
        startDate: localDateTime.toISOString(),
        location: eventLocation.trim() || null,
      };

      const res = await fetch('/api/calendar', {
        method: editingEventId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan agenda');
      }

      setIsEventModalOpen(false);
      setCurrentDate(localDateTime);
      setSelectedDay(localDateTime);
      await fetchData();
      showToast(
        'success',
        editingEventId ? 'Agenda berhasil diperbarui!' : 'Jadwal agenda baru berhasil disimpan!'
      );
    } catch (err: any) {
      console.error(err);
      showToast('error', err?.message || 'Terjadi kesalahan saat menyimpan agenda.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEventStatus = async (evt: CalendarEventItem) => {
    const nextStatus = evt.status === 'COMPLETED' ? 'SCHEDULED' : 'COMPLETED';
    try {
      const res = await fetch('/api/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: evt.id, status: nextStatus }),
      });
      if (!res.ok) throw new Error('Gagal mengubah status agenda');
      await fetchData();
      showToast(
        'success',
        nextStatus === 'COMPLETED' ? 'Agenda ditandai selesai.' : 'Agenda dibuka kembali.'
      );
    } catch (err) {
      console.error(err);
      showToast('error', 'Gagal memperbarui status agenda.');
    }
  };

  const handleDeleteEvent = async (evt: CalendarEventItem) => {
    if (!confirm(`Hapus agenda "${evt.title}"?`)) return;
    try {
      const res = await fetch(`/api/calendar?id=${encodeURIComponent(evt.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Gagal menghapus agenda');
      await fetchData();
      showToast('success', 'Agenda berhasil dihapus.');
    } catch (err) {
      console.error(err);
      showToast('error', 'Gagal menghapus agenda.');
    }
  };

  // Save Reminder (Create or Update)
  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate) return;

    setSubmitting(true);
    try {
      const localDateTime = new Date(`${remDate}T${remTime || '09:00'}:00`);
      const payload = {
        ...(editingReminderId ? { id: editingReminderId } : {}),
        title: remTitle.trim(),
        reminderType: remType,
        targetDate: localDateTime.toISOString(),
        reminderTime: remTime || '09:00',
        priority: remPriority,
        notes: remNotes.trim() || null,
      };

      const res = await fetch('/api/reminders', {
        method: editingReminderId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pengingat');
      }

      setIsReminderModalOpen(false);
      setCurrentDate(localDateTime);
      setSelectedDay(localDateTime);
      await fetchData();
      showToast(
        'success',
        editingReminderId ? 'Pengingat berhasil diperbarui!' : 'Pengingat tenggat berhasil dibuat!'
      );
    } catch (err: any) {
      console.error(err);
      showToast('error', err?.message || 'Terjadi kesalahan saat menyimpan pengingat.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleReminderDismissed = async (rem: ReminderItem) => {
    const nextDismissed = !rem.isDismissed;
    try {
      const res = await fetch('/api/reminders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rem.id, isDismissed: nextDismissed }),
      });
      if (!res.ok) throw new Error('Gagal mengubah status pengingat');
      await fetchData();
      showToast(
        'success',
        nextDismissed ? 'Pengingat ditandai selesai.' : 'Pengingat diaktifkan kembali.'
      );
    } catch (err) {
      console.error(err);
      showToast('error', 'Gagal memperbarui status pengingat.');
    }
  };

  const handleDeleteReminder = async (rem: ReminderItem) => {
    if (!confirm(`Hapus pengingat "${rem.title}"?`)) return;
    try {
      const res = await fetch(`/api/reminders?id=${encodeURIComponent(rem.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Gagal menghapus pengingat');
      await fetchData();
      showToast('success', 'Pengingat berhasil dihapus.');
    } catch (err) {
      console.error(err);
      showToast('error', 'Gagal menghapus pengingat.');
    }
  };

  // Accurate real-world calendar grid (padded to full Sunday–Saturday weeks)
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [currentDate]);

  // Year options centered around current real year
  const yearOptions = useMemo(() => {
    const baseYear = getYear(new Date());
    const activeYear = getYear(currentDate);
    const minY = Math.min(baseYear - 2, activeYear - 1);
    const maxY = Math.max(baseYear + 3, activeYear + 1);
    const years: number[] = [];
    for (let y = minY; y <= maxY; y++) years.push(y);
    return years;
  }, [currentDate]);

  // Dynamically computed upcoming alert items from real backend data
  const upcomingAlerts = useMemo(() => {
    const todayStart = startOfDay(new Date()).getTime();
    type AlertCardItem = {
      id: string;
      kind: 'event' | 'reminder' | 'task';
      title: string;
      date: Date;
      subtitle: string;
      priority?: string;
    };

    const list: AlertCardItem[] = [];

    events.forEach((e) => {
      if (e.status === 'COMPLETED' || e.status === 'CANCELLED') return;
      const d = new Date(e.startDate);
      if (Number.isNaN(d.getTime())) return;
      list.push({
        id: `evt-${e.id}`,
        kind: 'event',
        title: e.title,
        date: d,
        subtitle: `${formatDateIndo(d, 'EEEE, dd MMM yyyy')} • ${format(d, 'HH:mm')}`,
      });
    });

    reminders.forEach((r) => {
      if (r.isDismissed) return;
      const d = new Date(r.targetDate);
      if (Number.isNaN(d.getTime())) return;
      list.push({
        id: `rem-${r.id}`,
        kind: 'reminder',
        title: r.title,
        date: d,
        subtitle: `Tenggat: ${formatDateIndo(d, 'EEEE, dd MMM yyyy')}${r.reminderTime ? ` • ${r.reminderTime}` : ''}`,
        priority: r.priority,
      });
    });

    taskDeadlines.forEach((t) => {
      if (t.isCompleted || !t.deadline) return;
      const d = new Date(t.deadline);
      if (Number.isNaN(d.getTime())) return;
      list.push({
        id: `task-${t.id}`,
        kind: 'task',
        title: t.title,
        date: d,
        subtitle: `Deadline Tugas: ${formatDateIndo(d, 'EEEE, dd MMM yyyy')}`,
        priority: t.priority,
      });
    });

    // Prioritize upcoming (today or future) sorted closest first; if fewer than 4, include recent past
    const upcoming = list
      .filter((item) => startOfDay(item.date).getTime() >= todayStart)
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    const overdue = list
      .filter((item) => startOfDay(item.date).getTime() < todayStart)
      .sort((a, b) => b.date.getTime() - a.date.getTime());

    return [...upcoming, ...overdue].slice(0, 4);
  }, [events, reminders, taskDeadlines]);

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDay(now);
  };

  const handleSelectDay = (day: Date) => {
    setSelectedDay(day);
    if (!isSameMonth(day, currentDate)) {
      setCurrentDate(day);
    }
  };

  if (loading) {
    return <SkeletonLoading cardsCount={4} />;
  }

  const selectedDayEvents = events.filter((e) => isSameDay(new Date(e.startDate), selectedDay));
  const selectedDayReminders = reminders.filter((r) => isSameDay(new Date(r.targetDate), selectedDay));
  const selectedDayTasks = taskDeadlines.filter(
    (t) => t.deadline && isSameDay(new Date(t.deadline), selectedDay)
  );

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 animate-fade-in ${
            toast.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-[#2D2528] p-5 rounded-3xl border border-[#FFCED8] dark:border-[#4D383E] shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-800 dark:text-[#FFF0F3]">
              Kalender Akademik &amp; Sistem Pengingat
            </h2>
            {dataSource && (
              <span
                title={
                  dataSource === 'mysql'
                    ? 'Terhubung langsung ke database Prisma (Supabase PostgreSQL)'
                    : 'Database belum terhubung — data tetap tersimpan permanen di penyimpanan lokal server'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                  dataSource === 'mysql'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                }`}
              >
                {dataSource === 'mysql' ? (
                  <>
                    <Database className="w-3 h-3" />
                    Database Terhubung
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3 h-3" />
                    Penyimpanan Lokal Aktif
                  </>
                )}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-[#D4B8BE] font-medium mt-1">
            Hari ini: <strong className="text-[#863043] dark:text-[#FFCED8]">{formatDateIndo(new Date(), 'EEEE, dd MMMM yyyy')}</strong> • Jadwal bimbingan, deadline revisi, seminar, dan target eksperimen Proyek Akhir
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => openAddReminderModal(selectedDay)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#863043] dark:text-[#FFCED8] bg-[#FFF9FA] dark:bg-[#38242A] border border-[#FFCED8] dark:border-[#5E3D46] hover:bg-[#FFF0F3] dark:hover:bg-[#4A2E36] rounded-2xl transition-all"
          >
            <Bell className="w-3.5 h-3.5" />
            Buat Pengingat
          </button>
          <button
            onClick={() => openAddEventModal(selectedDay)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#863043] dark:text-[#FFF0F3] bg-gradient-to-r from-[#FFCED8] via-[#FFDDDD] to-[#FFE8C4] dark:from-[#4D2633] dark:via-[#542D3B] dark:to-[#543428] border border-[#F5A8B8] dark:border-[#7A3C4E] hover:opacity-95 rounded-2xl shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            Jadwal Agenda
          </button>
        </div>
      </div>

      {/* Dynamic Upcoming Alert Cards (Real Data from Backend) */}
      {upcomingAlerts.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {upcomingAlerts.map((item) => {
            const badge = getCountdownBadge(item.date);
            const cardStyle = badge.isOverdue
              ? 'from-rose-50/90 to-white dark:from-[#3D2028] dark:to-[#2D2528] border-rose-200 dark:border-rose-900/70'
              : item.kind === 'event'
              ? 'from-[#FFE8C4]/45 to-white dark:from-[#3D3123] dark:to-[#2D2528] border-[#FFE8C4] dark:border-[#5A4632]'
              : item.kind === 'task'
              ? 'from-indigo-50/70 to-white dark:from-[#26253A] dark:to-[#2D2528] border-indigo-200 dark:border-indigo-900/60'
              : 'from-[#FFCED8]/45 to-white dark:from-[#3B242B] dark:to-[#2D2528] border-[#FFCED8] dark:border-[#5E3D46]';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectDay(item.date)}
                className={`text-left bg-gradient-to-br ${cardStyle} p-4 rounded-2xl border hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] ${
                      badge.isOverdue
                        ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200'
                        : badge.isUrgent
                        ? 'bg-[#C75C73] text-white'
                        : 'bg-[#FFF0F3] dark:bg-[#4A2E36] text-[#863043] dark:text-[#FFCED8]'
                    }`}
                  >
                    {badge.label}
                  </span>
                  {item.kind === 'event' ? (
                    <CalendarCheck className="w-4 h-4 text-[#C75C73] shrink-0" />
                  ) : item.kind === 'task' ? (
                    <ListTodo className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                  ) : (
                    <Bell className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0" />
                  )}
                </div>
                <p className="text-xs font-bold text-slate-800 dark:text-[#FFF0F3] mt-2 line-clamp-2 leading-snug">
                  {item.title}
                </p>
                <span className="text-[11px] text-[#863043] dark:text-[#FFCED8]/80 mt-1.5 block font-medium">
                  {item.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#2D2528] p-4 rounded-2xl border border-dashed border-[#FFCED8] dark:border-[#5E3D46] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#D4B8BE]">
            <Sparkles className="w-4 h-4 text-[#C75C73]" />
            <span>Belum ada agenda atau pengingat aktif. Mulai jadwalkan bimbingan atau tenggat Anda!</span>
          </div>
          <button
            onClick={() => openAddEventModal(new Date())}
            className="text-xs font-bold text-[#C75C73] hover:text-[#863043] underline underline-offset-2"
          >
            + Tambah Agenda Pertama
          </button>
        </div>
      )}

      {/* Main Calendar & Side Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Grid (2 Cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-[#2D2528] rounded-3xl border border-[#FFCED8] dark:border-[#4D383E] p-5 shadow-sm space-y-4">
          {/* Calendar Toolbar: Month/Year Picker + Today + Prev/Next */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#FFCED8]/40 dark:border-[#4D383E]">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-[#C75C73]" />
              <select
                aria-label="Pilih Bulan"
                value={getMonth(currentDate)}
                onChange={(e) => setCurrentDate(setMonth(currentDate, Number(e.target.value)))}
                className="font-bold text-sm text-[#863043] dark:text-[#FFF0F3] bg-[#FFF9FA] dark:bg-[#1E1719] border border-[#FFCED8] dark:border-[#5E3D46] rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#C75C73]/30 cursor-pointer"
              >
                {MONTH_NAMES.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Pilih Tahun"
                value={getYear(currentDate)}
                onChange={(e) => setCurrentDate(setYear(currentDate, Number(e.target.value)))}
                className="font-bold text-sm text-[#863043] dark:text-[#FFF0F3] bg-[#FFF9FA] dark:bg-[#1E1719] border border-[#FFCED8] dark:border-[#5E3D46] rounded-xl px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#C75C73]/30 cursor-pointer"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleJumpToToday}
                className="px-3 py-1.5 text-xs font-bold text-[#863043] dark:text-[#FFCED8] bg-[#FFF5F7] dark:bg-[#38242A] hover:bg-[#FFDDDD] dark:hover:bg-[#4A2E36] border border-[#FFCED8] dark:border-[#5E3D46] rounded-xl transition-all"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setCurrentDate(subMonths(currentDate, 1))}
                title="Bulan Sebelumnya"
                className="p-1.5 hover:bg-[#FFF0F3] dark:hover:bg-[#38242A] rounded-xl text-[#863043] dark:text-[#FFCED8] border border-transparent hover:border-[#FFCED8] dark:hover:border-[#5E3D46] transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentDate(addMonths(currentDate, 1))}
                title="Bulan Berikutnya"
                className="p-1.5 hover:bg-[#FFF0F3] dark:hover:bg-[#38242A] rounded-xl text-[#863043] dark:text-[#FFCED8] border border-transparent hover:border-[#FFCED8] dark:hover:border-[#5E3D46] transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Days of Week Header (Sunday = 0 to Saturday = 6) */}
          <div className="grid grid-cols-7 text-center font-bold text-[11px] py-1">
            <span className="text-rose-500 dark:text-rose-400">Min</span>
            <span className="text-[#A84157]/80 dark:text-[#FFCED8]/80">Sen</span>
            <span className="text-[#A84157]/80 dark:text-[#FFCED8]/80">Sel</span>
            <span className="text-[#A84157]/80 dark:text-[#FFCED8]/80">Rab</span>
            <span className="text-[#A84157]/80 dark:text-[#FFCED8]/80">Kam</span>
            <span className="text-[#A84157]/80 dark:text-[#FFCED8]/80">Jum</span>
            <span className="text-[#A84157]/80 dark:text-[#FFCED8]/80">Sab</span>
          </div>

          {/* Accurate Aligned Month Day Cells */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((day) => {
              const inCurrentMonth = isSameMonth(day, currentDate);
              const dayEvents = events.filter((e) => isSameDay(new Date(e.startDate), day));
              const dayReminders = reminders.filter((r) => isSameDay(new Date(r.targetDate), day));
              const dayTasks = taskDeadlines.filter(
                (t) => t.deadline && isSameDay(new Date(t.deadline), day)
              );
              const isSelected = isSameDay(day, selectedDay);
              const today = isToday(day);
              const isSunday = day.getDay() === 0;

              const totalItems = dayEvents.length + dayReminders.length + dayTasks.length;

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`min-h-[78px] sm:min-h-[86px] p-1.5 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'bg-[#FFCED8]/35 dark:bg-[#4D2633]/60 border-[#C75C73] ring-2 ring-[#C75C73]/25'
                      : today
                      ? 'bg-[#FFF5F7] dark:bg-[#38242A]/70 border-[#C75C73]/50'
                      : inCurrentMonth
                      ? 'border-slate-100 dark:border-[#3D2E33] hover:border-[#FFCED8] dark:hover:border-[#6B424D] hover:bg-[#FFF9FA] dark:hover:bg-[#35282C]'
                      : 'border-transparent bg-slate-50/50 dark:bg-[#1E181A]/40 opacity-45 hover:opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-bold px-1.5 py-0.5 rounded-lg inline-block w-fit ${
                        today
                          ? 'bg-[#C75C73] text-white shadow-sm'
                          : isSelected
                          ? 'text-[#863043] dark:text-[#FFF0F3] font-extrabold bg-[#FFCED8]/60 dark:bg-[#6B3343]'
                          : isSunday && inCurrentMonth
                          ? 'text-rose-500 dark:text-rose-400'
                          : 'text-slate-700 dark:text-[#EAE0E3]'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                    {totalItems > 2 && (
                      <span className="text-[9px] font-bold text-[#A84157] dark:text-[#FFB3C6]">
                        +{totalItems - 2}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 mt-1 w-full overflow-hidden">
                    {dayEvents.slice(0, 2).map((e) => (
                      <div
                        key={e.id}
                        className={`text-[9px] font-semibold px-1 py-0.5 rounded-md truncate border ${
                          e.status === 'COMPLETED'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 line-through opacity-75'
                            : 'bg-[#FFE8C4] dark:bg-[#4D3B26] text-[#863043] dark:text-[#FFE8C4] border-[#F6D39C] dark:border-[#6B5132]'
                        }`}
                      >
                        {e.title}
                      </div>
                    ))}
                    {dayReminders.slice(0, Math.max(0, 2 - dayEvents.length)).map((r) => (
                      <div
                        key={r.id}
                        className={`text-[9px] font-semibold px-1 py-0.5 rounded-md truncate border ${
                          r.isDismissed
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 line-through'
                            : 'bg-[#FFCED8] dark:bg-[#522B37] text-[#863043] dark:text-[#FFCED8] border-[#F5A8B8] dark:border-[#7A3C4E]'
                        }`}
                      >
                        {r.title}
                      </div>
                    ))}
                    {dayTasks
                      .slice(0, Math.max(0, 2 - dayEvents.length - dayReminders.length))
                      .map((t) => (
                        <div
                          key={t.id}
                          className={`text-[9px] font-semibold px-1 py-0.5 rounded-md truncate border ${
                            t.isCompleted
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 line-through opacity-75'
                              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800'
                          }`}
                        >
                          {t.title}
                        </div>
                      ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Calendar Legend */}
          <div className="pt-2 border-t border-[#FFCED8]/40 dark:border-[#4D383E] flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-[#D4B8BE]">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C75C73]" />
              Hari Ini
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FFE8C4] border border-[#F6D39C]" />
              Agenda / Pertemuan
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FFCED8] border border-[#F5A8B8]" />
              Pengingat Tenggat
            </span>
            {taskDeadlines.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-100 border border-indigo-300" />
                Deadline Tugas
              </span>
            )}
          </div>
        </div>

        {/* Selected Day Inspector */}
        <div className="bg-white dark:bg-[#2D2528] rounded-3xl border border-[#FFCED8] dark:border-[#4D383E] p-5 shadow-sm flex flex-col gap-4">
          <div className="pb-3 border-b border-[#FFCED8]/40 dark:border-[#4D383E] flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-[#A84157] dark:text-[#FFB3C6] uppercase tracking-wider block">
                Agenda Hari Terpilih {isToday(selectedDay) ? '• Hari Ini' : ''}
              </span>
              <h4 className="text-base font-bold text-slate-800 dark:text-[#FFF0F3] mt-0.5 capitalize">
                {format(selectedDay, 'EEEE, dd MMMM yyyy', { locale: idLocale })}
              </h4>
            </div>
          </div>

          {/* Quick Add for Selected Date */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openAddEventModal(selectedDay)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-bold text-[#863043] dark:text-[#FFF0F3] bg-[#FFF4DE] dark:bg-[#3D3123] hover:bg-[#FFE8C4] dark:hover:bg-[#4F3E2A] border border-[#FFE8C4] dark:border-[#6B5132] rounded-xl transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Agenda Tgl Ini
            </button>
            <button
              type="button"
              onClick={() => openAddReminderModal(selectedDay)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-bold text-[#863043] dark:text-[#FFCED8] bg-[#FFF0F3] dark:bg-[#3B242B] hover:bg-[#FFCED8]/70 dark:hover:bg-[#4F2D37] border border-[#FFCED8] dark:border-[#5E3D46] rounded-xl transition-all"
            >
              <Bell className="w-3.5 h-3.5" />
              Pengingat Tgl Ini
            </button>
          </div>

          <div className="space-y-4 flex-1 overflow-y-auto max-h-[520px] pr-0.5">
            {/* Events Section */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#863043] dark:text-[#FFCED8]">
                  Jadwal Pertemuan / Acara ({selectedDayEvents.length})
                </span>
              </div>
              {selectedDayEvents.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-[#9E858B] italic py-2">
                  Tidak ada agenda pada tanggal ini
                </p>
              ) : (
                selectedDayEvents.map((e) => {
                  const isDone = e.status === 'COMPLETED';
                  return (
                    <div
                      key={e.id}
                      className={`p-3 rounded-2xl border text-xs space-y-1.5 transition-all ${
                        isDone
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 opacity-80'
                          : 'bg-[#FFF4DE]/70 dark:bg-[#382D22] border-[#FFE8C4] dark:border-[#5E4932]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#241E20] text-[#863043] dark:text-[#FFE8C4] border border-[#FFE8C4] dark:border-[#5E4932]">
                            {EVENT_TYPE_LABELS[e.eventType] || e.eventType}
                          </span>
                          <div
                            className={`font-bold text-[#863043] dark:text-[#FFF0F3] leading-snug ${
                              isDone ? 'line-through' : ''
                            }`}
                          >
                            {e.title}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleEventStatus(e)}
                            title={isDone ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isDone
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white/80 dark:bg-[#241E20] text-slate-500 hover:text-emerald-600'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditEventModal(e)}
                            title="Edit Agenda"
                            className="p-1.5 rounded-lg bg-white/80 dark:bg-[#241E20] text-slate-500 hover:text-[#C75C73] transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(e)}
                            title="Hapus Agenda"
                            className="p-1.5 rounded-lg bg-white/80 dark:bg-[#241E20] text-slate-500 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#A84157] dark:text-[#FFE8C4]/85 font-medium">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {format(new Date(e.startDate), 'HH:mm')} WIB
                        </span>
                        {e.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {e.location}
                          </span>
                        )}
                      </div>
                      {e.description && (
                        <p className="text-[11px] text-slate-600 dark:text-[#D4B8BE] leading-relaxed">
                          {e.description}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Reminders Section */}
            <div className="pt-2 border-t border-[#FFCED8]/40 dark:border-[#4D383E] space-y-2">
              <span className="text-xs font-bold text-[#863043] dark:text-[#FFCED8] block">
                Pengingat &amp; Tenggat ({selectedDayReminders.length})
              </span>
              {selectedDayReminders.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-[#9E858B] italic py-2">
                  Tidak ada pengingat tenggat
                </p>
              ) : (
                selectedDayReminders.map((r) => (
                  <div
                    key={r.id}
                    className={`p-3 rounded-2xl border text-xs space-y-1.5 transition-all ${
                      r.isDismissed
                        ? 'bg-slate-50 dark:bg-[#231D1F] border-slate-200 dark:border-[#3D3135] opacity-70'
                        : 'bg-[#FFCED8]/30 dark:bg-[#3B242B] border-[#FFCED8] dark:border-[#5E3D46]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#241E20] text-[#863043] dark:text-[#FFCED8]">
                            {REMINDER_TYPE_LABELS[r.reminderType] || r.reminderType}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              r.priority === 'Critical'
                                ? 'bg-rose-600 text-white'
                                : r.priority === 'High'
                                ? 'bg-[#C75C73] text-white'
                                : 'bg-white/80 dark:bg-[#241E20] text-[#A84157] dark:text-[#FFB3C6]'
                            }`}
                          >
                            {r.priority}
                          </span>
                        </div>
                        <div
                          className={`font-bold text-[#863043] dark:text-[#FFF0F3] leading-snug ${
                            r.isDismissed ? 'line-through' : ''
                          }`}
                        >
                          {r.title}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleReminderDismissed(r)}
                          title={r.isDismissed ? 'Aktifkan Kembali' : 'Tandai Selesai'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            r.isDismissed
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white/80 dark:bg-[#241E20] text-slate-500 hover:text-emerald-600'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditReminderModal(r)}
                          title="Edit Pengingat"
                          className="p-1.5 rounded-lg bg-white/80 dark:bg-[#241E20] text-slate-500 hover:text-[#C75C73] transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReminder(r)}
                          title="Hapus Pengingat"
                          className="p-1.5 rounded-lg bg-white/80 dark:bg-[#241E20] text-slate-500 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="text-[11px] text-[#A84157] dark:text-[#FFB3C6] font-semibold flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Jam: {r.reminderTime || '09:00'} WIB
                    </div>
                    {r.notes && (
                      <p className="text-[11px] text-slate-600 dark:text-[#D4B8BE] leading-relaxed">
                        {r.notes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Linked Task Deadlines on this day (if any from DB) */}
            {selectedDayTasks.length > 0 && (
              <div className="pt-2 border-t border-[#FFCED8]/40 dark:border-[#4D383E] space-y-2">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 block">
                  Deadline Tugas ({selectedDayTasks.length})
                </span>
                {selectedDayTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 text-xs space-y-1"
                  >
                    <div
                      className={`font-bold text-indigo-900 dark:text-indigo-200 ${
                        t.isCompleted ? 'line-through opacity-70' : ''
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-[11px] text-indigo-600 dark:text-indigo-300 font-semibold">
                      {t.category} • Prioritas: {t.priority} • Status: {t.status}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Add / Edit Event */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop-overlay p-3 sm:p-4 overflow-hidden animate-fade-in">
          <div className="bg-white dark:bg-[#231B1E] rounded-[24px] sm:rounded-[28px] shadow-2xl shadow-[#C75C73]/25 border border-[#FFCED8] dark:border-[#4A3238] w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-modal-pop">
            {/* 1. FIXED HEADER */}
            <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-[#FFF4DE] via-[#FFF0F3] to-[#FFCED8]/70 dark:from-[#35252A] dark:via-[#3E2930] dark:to-[#4A2E36] border-b border-[#FFCED8] dark:border-[#4A3238] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white dark:bg-[#2D2226] text-[#C75C73] dark:text-[#FFB3C2] flex items-center justify-center shadow-sm border border-[#FFCED8]/60 dark:border-[#52373F]">
                  <CalendarCheck className="w-5 h-5 text-[#C75C73]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-[#3D3133] dark:text-[#FFF0F3] leading-tight">
                    {editingEventId ? 'Edit Jadwal Agenda' : 'Jadwalkan Agenda Baru'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-[#863043]/80 dark:text-[#FFCED8]/80 font-medium mt-0.5">
                    Catat jadwal bimbingan, seminar, atau target akademik
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEventModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#863043]/70 hover:text-[#863043] dark:text-[#FFCED8]/70 dark:hover:text-[#FFF0F3] hover:bg-white/80 dark:hover:bg-[#2D2226] transition-all hover:rotate-90 duration-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2. SCROLLABLE FORM BODY */}
            <form onSubmit={handleSaveEvent} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="overflow-y-auto p-5 sm:p-6 space-y-4 flex-1 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-bold text-[#3D3133] dark:text-[#EAE0E3]">
                      Judul Agenda Kegiatan
                    </label>
                    <span className="text-[10px] text-[#C75C73] font-semibold bg-[#FFCED8]/40 dark:bg-[#4D2633] px-2 py-0.5 rounded-full">
                      Wajib
                    </span>
                  </div>
                  <input
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="Misal: Bimbingan Bab III dengan Pembimbing 1"
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none placeholder-[#A84157]/45 transition-all text-xs font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                    Jenis Agenda
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-[#3D3133] dark:text-[#EAE0E3]">
                        Tanggal
                      </label>
                      <span className="text-[10px] text-[#C75C73] font-semibold bg-[#FFCED8]/40 dark:bg-[#4D2633] px-2 py-0.5 rounded-full">
                        Wajib
                      </span>
                    </div>
                    <input
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                      required
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-[#3D3133] dark:text-[#EAE0E3]">
                        Waktu
                      </label>
                      <span className="text-[10px] text-[#C75C73] font-semibold bg-[#FFCED8]/40 dark:bg-[#4D2633] px-2 py-0.5 rounded-full">
                        Wajib
                      </span>
                    </div>
                    <input
                      type="time"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                    Lokasi / Media Pertemuan
                  </label>
                  <input
                    type="text"
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    placeholder="Misal: Ruang Dosen TI PNP / Google Meet"
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none placeholder-[#A84157]/45 transition-all text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                    Deskripsi &amp; Catatan Agenda
                  </label>
                  <textarea
                    rows={2}
                    value={eventDesc}
                    onChange={(e) => setEventDesc(e.target.value)}
                    placeholder="Rincian poin yang akan dibahas atau dipersiapkan..."
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none placeholder-[#A84157]/45 transition-all text-xs"
                  />
                </div>
              </div>

              {/* 3. FIXED FOOTER WITH ANIMATED BUTTONS */}
              <div className="shrink-0 px-6 py-3.5 bg-slate-50/90 dark:bg-[#1E1719]/95 border-t border-[#FFCED8]/60 dark:border-[#4A3238] flex items-center justify-end gap-3 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="btn-secondary-animated px-4 py-2.5 text-xs font-bold text-[#6B5A5D] dark:text-[#D4B8BE] hover:bg-[#FFF0F3] dark:hover:bg-[#2D2226] rounded-xl transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary-animated px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#C75C73] via-[#D8687F] to-[#863043] rounded-xl shadow-md shadow-[#C75C73]/30 flex items-center gap-2 group cursor-pointer disabled:opacity-60"
                >
                  <CalendarCheck className="w-3.5 h-3.5 group-hover:scale-110 transition-transform duration-300" />
                  <span>
                    {submitting
                      ? 'Menyimpan...'
                      : editingEventId
                      ? 'Simpan Perubahan'
                      : 'Simpan Jadwal Agenda'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add / Edit Reminder */}
      {isReminderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop-overlay p-3 sm:p-4 overflow-hidden animate-fade-in">
          <div className="bg-white dark:bg-[#231B1E] rounded-[24px] sm:rounded-[28px] shadow-2xl shadow-[#C75C73]/25 border border-[#FFCED8] dark:border-[#4A3238] w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-modal-pop">
            {/* 1. FIXED HEADER */}
            <div className="shrink-0 px-6 py-4 bg-gradient-to-r from-[#FFF4DE] via-[#FFF0F3] to-[#FFCED8]/70 dark:from-[#35252A] dark:via-[#3E2930] dark:to-[#4A2E36] border-b border-[#FFCED8] dark:border-[#4A3238] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white dark:bg-[#2D2226] text-[#C75C73] dark:text-[#FFB3C2] flex items-center justify-center shadow-sm border border-[#FFCED8]/60 dark:border-[#52373F]">
                  <Bell className="w-5 h-5 text-[#C75C73]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base text-[#3D3133] dark:text-[#FFF0F3] leading-tight">
                    {editingReminderId
                      ? 'Edit Pengingat Tenggat'
                      : 'Buat Pengingat Tenggat (Reminder)'}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-[#863043]/80 dark:text-[#FFCED8]/80 font-medium mt-0.5">
                    Notifikasi batas waktu pengumpulan berkas atau revisi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReminderModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#863043]/70 hover:text-[#863043] dark:text-[#FFCED8]/70 dark:hover:text-[#FFF0F3] hover:bg-white/80 dark:hover:bg-[#2D2226] transition-all hover:rotate-90 duration-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2. SCROLLABLE FORM BODY */}
            <form onSubmit={handleSaveReminder} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="overflow-y-auto p-5 sm:p-6 space-y-4 flex-1 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-bold text-[#3D3133] dark:text-[#EAE0E3]">
                      Judul Pengingat
                    </label>
                    <span className="text-[10px] text-[#C75C73] font-semibold bg-[#FFCED8]/40 dark:bg-[#4D2633] px-2 py-0.5 rounded-full">
                      Wajib
                    </span>
                  </div>
                  <input
                    type="text"
                    value={remTitle}
                    onChange={(e) => setRemTitle(e.target.value)}
                    placeholder="Misal: Batas akhir upload naskah proposal ke SITA PNP"
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none placeholder-[#A84157]/45 transition-all text-xs font-semibold"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-bold text-[#3D3133] dark:text-[#EAE0E3]">
                        Tanggal Tenggat
                      </label>
                      <span className="text-[10px] text-[#C75C73] font-semibold bg-[#FFCED8]/40 dark:bg-[#4D2633] px-2 py-0.5 rounded-full">
                        Wajib
                      </span>
                    </div>
                    <input
                      type="date"
                      value={remDate}
                      onChange={(e) => setRemDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                      Waktu Pengingat
                    </label>
                    <input
                      type="time"
                      value={remTime}
                      onChange={(e) => setRemTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                      Kategori Pengingat
                    </label>
                    <select
                      value={remType}
                      onChange={(e) => setRemType(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                    >
                      {Object.entries(REMINDER_TYPE_LABELS).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                      Tingkat Prioritas
                    </label>
                    <select
                      value={remPriority}
                      onChange={(e) => setRemPriority(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none transition-all font-medium cursor-pointer"
                    >
                      <option value="Low">Low (Biasa)</option>
                      <option value="Medium">Medium (Sedang)</option>
                      <option value="High">High (Penting)</option>
                      <option value="Critical">Critical (Sangat Mendesak)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#3D3133] dark:text-[#EAE0E3] mb-1.5">
                    Catatan Tambahan
                  </label>
                  <textarea
                    rows={2}
                    value={remNotes}
                    onChange={(e) => setRemNotes(e.target.value)}
                    placeholder="Catatan atau lampiran yang perlu disiapkan..."
                    className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#4A3238] bg-slate-50/70 dark:bg-[#1A1416] text-[#241E20] dark:text-[#FFF0F3] rounded-2xl focus:bg-white dark:focus:bg-[#20181A] focus:border-[#C75C73] focus:ring-4 focus:ring-[#C75C73]/15 focus:outline-none placeholder-[#A84157]/45 transition-all text-xs"
                  />
                </div>
              </div>

              {/* 3. FIXED FOOTER WITH ANIMATED BUTTONS */}
              <div className="shrink-0 px-6 py-3.5 bg-slate-50/90 dark:bg-[#1E1719]/95 border-t border-[#FFCED8]/60 dark:border-[#4A3238] flex items-center justify-end gap-3 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={() => setIsReminderModalOpen(false)}
                  className="btn-secondary-animated px-4 py-2.5 text-xs font-bold text-[#6B5A5D] dark:text-[#D4B8BE] hover:bg-[#FFF0F3] dark:hover:bg-[#2D2226] rounded-xl transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary-animated px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#C75C73] via-[#D8687F] to-[#863043] rounded-xl shadow-md shadow-[#C75C73]/30 flex items-center gap-2 group cursor-pointer disabled:opacity-60"
                >
                  <Bell className="w-3.5 h-3.5 group-hover:scale-110 transition-transform duration-300" />
                  <span>
                    {submitting
                      ? 'Menyimpan...'
                      : editingReminderId
                      ? 'Simpan Perubahan'
                      : 'Simpan Pengingat'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
