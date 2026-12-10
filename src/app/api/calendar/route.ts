import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';
import { getOrCreateDefaultProject } from '@/lib/projectHelper';
import {
  getLocalCalendarData,
  createLocalEvent,
  updateLocalEvent,
  deleteLocalEvent,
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
        calendarEvents: { orderBy: { startDate: 'asc' } },
        reminders: {
          orderBy: { targetDate: 'asc' },
          include: { task: true },
        },
        tasks: {
          where: { deadline: { not: null } },
          orderBy: { deadline: 'asc' },
          select: {
            id: true,
            title: true,
            category: true,
            priority: true,
            status: true,
            deadline: true,
            isCompleted: true,
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json({
        events: [],
        reminders: [],
        taskDeadlines: [],
        source: 'mysql',
      });
    }

    return NextResponse.json({
      events: project.calendarEvents,
      reminders: project.reminders,
      taskDeadlines: project.tasks,
      source: 'mysql',
    });
  } catch (error) {
    console.warn('Database offline, using persistent local calendar store:', error);
    const localData = getLocalCalendarData();
    return NextResponse.json({
      events: localData.events,
      reminders: localData.reminders,
      taskDeadlines: [],
      source: 'local-store',
    });
  }
}

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
    const { title, description, eventType, startDate, endDate, isAllDay, location, status } = body;

    if (!title || !String(title).trim() || !startDate) {
      return NextResponse.json(
        { error: 'Judul dan Tanggal Mulai wajib diisi' },
        { status: 400 }
      );
    }

    const parsedStart = parseDateSafe(startDate);
    if (!parsedStart) {
      return NextResponse.json({ error: 'Format Tanggal Mulai tidak valid' }, { status: 400 });
    }
    const parsedEnd = parseDateSafe(endDate);

    try {
      const project = await getOrCreateDefaultProject();

      const event = await prisma.calendarEvent.create({
        data: {
          projectId: project.id,
          title: String(title).trim(),
          description: description ? String(description).trim() : null,
          eventType: eventType || 'CONSULTATION',
          startDate: parsedStart,
          endDate: parsedEnd,
          isAllDay: Boolean(isAllDay),
          location: location ? String(location).trim() : null,
          status: status || 'SCHEDULED',
        },
      });

      await logActivity({
        projectId: project.id,
        actionType: 'CREATE',
        entityType: 'CONSULTATION',
        entityId: event.id,
        title: `Menambahkan Jadwal Baru: ${event.title}`,
        details: `Jenis: ${event.eventType}, Tanggal: ${event.startDate.toISOString()}`,
      });

      return NextResponse.json({ success: true, event, source: 'mysql' }, { status: 201 });
    } catch (dbError) {
      console.warn('Database offline, saving event to persistent local store:', dbError);
      const event = createLocalEvent({
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        eventType: eventType || 'CONSULTATION',
        startDate: parsedStart.toISOString(),
        endDate: parsedEnd ? parsedEnd.toISOString() : null,
        isAllDay: Boolean(isAllDay),
        location: location ? String(location).trim() : null,
        status: status || 'SCHEDULED',
      });
      return NextResponse.json({ success: true, event, source: 'local-store' }, { status: 201 });
    }
  } catch (error) {
    console.error('Invalid POST /api/calendar payload:', error);
    return NextResponse.json({ error: 'Permintaan tidak valid' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
    const { id, title, description, eventType, startDate, endDate, isAllDay, location, status } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID agenda wajib disertakan' }, { status: 400 });
    }

    const parsedStart = startDate !== undefined ? parseDateSafe(startDate) : undefined;
    if (startDate !== undefined && !parsedStart) {
      return NextResponse.json({ error: 'Format Tanggal Mulai tidak valid' }, { status: 400 });
    }
    const parsedEnd = endDate !== undefined ? parseDateSafe(endDate) : undefined;

    try {
      const updated = await prisma.calendarEvent.update({
        where: { id },
        data: {
          ...(title !== undefined && { title: String(title).trim() }),
          ...(description !== undefined && {
            description: description ? String(description).trim() : null,
          }),
          ...(eventType !== undefined && { eventType }),
          ...(parsedStart && { startDate: parsedStart }),
          ...(endDate !== undefined && { endDate: parsedEnd }),
          ...(isAllDay !== undefined && { isAllDay: Boolean(isAllDay) }),
          ...(location !== undefined && { location: location ? String(location).trim() : null }),
          ...(status !== undefined && { status }),
        },
      });

      await logActivity({
        projectId: updated.projectId,
        actionType: 'UPDATE',
        entityType: 'CONSULTATION',
        entityId: updated.id,
        title: `Memperbarui Agenda: ${updated.title}`,
        details: `Status: ${updated.status}`,
      });

      return NextResponse.json({ success: true, event: updated, source: 'mysql' });
    } catch (dbError) {
      console.warn('Database offline, updating event in persistent local store:', dbError);
      const updated = updateLocalEvent(id, {
        ...(title !== undefined && { title: String(title).trim() }),
        ...(description !== undefined && {
          description: description ? String(description).trim() : null,
        }),
        ...(eventType !== undefined && { eventType }),
        ...(parsedStart && { startDate: parsedStart.toISOString() }),
        ...(endDate !== undefined && { endDate: parsedEnd ? parsedEnd.toISOString() : null }),
        ...(isAllDay !== undefined && { isAllDay: Boolean(isAllDay) }),
        ...(location !== undefined && { location: location ? String(location).trim() : null }),
        ...(status !== undefined && { status }),
      });

      if (!updated) {
        return NextResponse.json({ error: 'Agenda tidak ditemukan' }, { status: 404 });
      }

      return NextResponse.json({ success: true, event: updated, source: 'local-store' });
    }
  } catch (error) {
    console.error('Invalid PATCH /api/calendar payload:', error);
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
      return NextResponse.json({ error: 'ID agenda wajib disertakan' }, { status: 400 });
    }

    try {
      const deleted = await prisma.calendarEvent.delete({ where: { id } });

      await logActivity({
        projectId: deleted.projectId,
        actionType: 'DELETE',
        entityType: 'CONSULTATION',
        entityId: deleted.id,
        title: `Menghapus Agenda: ${deleted.title}`,
      });

      return NextResponse.json({ success: true, id, source: 'mysql' });
    } catch (dbError) {
      console.warn('Database offline, deleting event from persistent local store:', dbError);
      const ok = deleteLocalEvent(id);
      if (!ok) {
        return NextResponse.json({ error: 'Agenda tidak ditemukan' }, { status: 404 });
      }
      return NextResponse.json({ success: true, id, source: 'local-store' });
    }
  } catch (error) {
    console.error('Error in DELETE /api/calendar:', error);
    return NextResponse.json({ error: 'Gagal menghapus agenda' }, { status: 500 });
  }
}
