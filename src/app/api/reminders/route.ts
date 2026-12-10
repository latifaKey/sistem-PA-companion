import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';
import { getOrCreateDefaultProject } from '@/lib/projectHelper';
import {
  getLocalCalendarData,
  createLocalReminder,
  updateLocalReminder,
  deleteLocalReminder,
} from '@/lib/calendarStore';

export const dynamic = 'force-dynamic';

function parseDateSafe(value: unknown): Date | null {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function GET() {
  try {
    const project = await prisma.project.findFirst({
      orderBy: { createdAt: 'desc' },
      include: {
        reminders: {
          orderBy: { targetDate: 'asc' },
          include: { task: true },
        },
      },
    });

    return NextResponse.json({
      reminders: project ? project.reminders : [],
      source: 'mysql',
    });
  } catch (error) {
    console.warn('Database offline, reading reminders from persistent local store:', error);
    const localData = getLocalCalendarData();
    return NextResponse.json({
      reminders: localData.reminders,
      source: 'local-store',
    });
  }
}

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
    const { title, reminderType, targetDate, reminderTime, priority, notes } = body;

    if (!title || !String(title).trim() || !targetDate) {
      return NextResponse.json(
        { error: 'Judul dan Tanggal Pengingat wajib diisi' },
        { status: 400 }
      );
    }

    const parsedDate = parseDateSafe(targetDate);
    if (!parsedDate) {
      return NextResponse.json({ error: 'Format Tanggal Pengingat tidak valid' }, { status: 400 });
    }

    try {
      const project = await getOrCreateDefaultProject();

      const reminder = await prisma.reminder.create({
        data: {
          projectId: project.id,
          title: String(title).trim(),
          reminderType: reminderType || 'DEADLINE',
          targetDate: parsedDate,
          reminderTime: reminderTime || '09:00',
          priority: priority || 'Medium',
          notes: notes ? String(notes).trim() : null,
        },
      });

      await logActivity({
        projectId: project.id,
        actionType: 'CREATE',
        entityType: 'TASK',
        entityId: reminder.id,
        title: `Membuat Pengingat: ${reminder.title}`,
        details: `Target: ${reminder.targetDate.toISOString()}, Waktu: ${reminder.reminderTime}`,
      });

      return NextResponse.json({ success: true, reminder, source: 'mysql' }, { status: 201 });
    } catch (dbError) {
      console.warn('Database offline, saving reminder to persistent local store:', dbError);
      const reminder = createLocalReminder({
        title: String(title).trim(),
        reminderType: reminderType || 'DEADLINE',
        targetDate: parsedDate.toISOString(),
        reminderTime: reminderTime || '09:00',
        priority: priority || 'Medium',
        notes: notes ? String(notes).trim() : null,
      });

      return NextResponse.json({ success: true, reminder, source: 'local-store' }, { status: 201 });
    }
  } catch (error) {
    console.error('Invalid POST /api/reminders payload:', error);
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
    const {
      id,
      title,
      reminderType,
      targetDate,
      reminderTime,
      priority,
      notes,
      isDismissed,
      isNotified,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID pengingat wajib disertakan' }, { status: 400 });
    }

    const parsedDate = targetDate !== undefined ? parseDateSafe(targetDate) : undefined;
    if (targetDate !== undefined && !parsedDate) {
      return NextResponse.json({ error: 'Format Tanggal Pengingat tidak valid' }, { status: 400 });
    }

    try {
      const updated = await prisma.reminder.update({
        where: { id },
        data: {
          ...(title !== undefined && { title: String(title).trim() }),
          ...(reminderType !== undefined && { reminderType }),
          ...(parsedDate && { targetDate: parsedDate }),
          ...(reminderTime !== undefined && { reminderTime }),
          ...(priority !== undefined && { priority }),
          ...(notes !== undefined && { notes: notes ? String(notes).trim() : null }),
          ...(isDismissed !== undefined && { isDismissed: Boolean(isDismissed) }),
          ...(isNotified !== undefined && { isNotified: Boolean(isNotified) }),
        },
      });

      await logActivity({
        projectId: updated.projectId,
        actionType: 'UPDATE',
        entityType: 'TASK',
        entityId: updated.id,
        title: `Memperbarui Pengingat: ${updated.title}`,
        details: `Prioritas: ${updated.priority}, Selesai: ${updated.isDismissed}`,
      });

      return NextResponse.json({ success: true, reminder: updated, source: 'mysql' });
    } catch (dbError) {
      console.warn('Database offline, updating reminder in persistent local store:', dbError);
      const updated = updateLocalReminder(id, {
        ...(title !== undefined && { title: String(title).trim() }),
        ...(reminderType !== undefined && { reminderType }),
        ...(parsedDate && { targetDate: parsedDate.toISOString() }),
        ...(reminderTime !== undefined && { reminderTime }),
        ...(priority !== undefined && { priority }),
        ...(notes !== undefined && { notes: notes ? String(notes).trim() : null }),
        ...(isDismissed !== undefined && { isDismissed: Boolean(isDismissed) }),
        ...(isNotified !== undefined && { isNotified: Boolean(isNotified) }),
      });

      if (!updated) {
        return NextResponse.json({ error: 'Pengingat tidak ditemukan' }, { status: 404 });
      }

      return NextResponse.json({ success: true, reminder: updated, source: 'local-store' });
    }
  } catch (error) {
    console.error('Invalid PATCH /api/reminders payload:', error);
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get('id');

    if (!id) {
      try {
        const body = await req.json();
        id = body?.id;
      } catch {
        // ignore empty body
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'ID pengingat wajib disertakan' }, { status: 400 });
    }

    try {
      const deleted = await prisma.reminder.delete({ where: { id } });

      await logActivity({
        projectId: deleted.projectId,
        actionType: 'DELETE',
        entityType: 'TASK',
        entityId: deleted.id,
        title: `Menghapus Pengingat: ${deleted.title}`,
      });

      return NextResponse.json({ success: true, id, source: 'mysql' });
    } catch (dbError) {
      console.warn('Database offline, deleting reminder from persistent local store:', dbError);
      const ok = deleteLocalReminder(id);
      if (!ok) {
        return NextResponse.json({ error: 'Pengingat tidak ditemukan' }, { status: 404 });
      }
      return NextResponse.json({ success: true, id, source: 'local-store' });
    }
  } catch (error) {
    console.error('Error in DELETE /api/reminders:', error);
    return NextResponse.json({ error: 'Gagal menghapus pengingat' }, { status: 500 });
  }
}
