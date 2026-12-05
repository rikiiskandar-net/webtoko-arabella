import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPrivateRoomSession } from "@/lib/privateRoomAuth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status") || "ALL";

    const where = {};
    if (status === "ACTIVE") where.isDone = false;
    if (status === "DONE") where.isDone = true;
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { content: { contains: search, mode: "insensitive" } },
        { category: { contains: search, mode: "insensitive" } },
      ];
    }

    const notes = await prisma.privateNote.findMany({
      where,
      orderBy: [{ isDone: "asc" }, { updatedAt: "desc" }],
    });

    return NextResponse.json(notes);
  } catch (error) {
    console.error("Error fetching private notes:", error);
    return NextResponse.json({ error: "Gagal memuat notes" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const title = body.title?.trim();
    const category = body.category?.trim() || "Umum";
    const content = body.content?.trim() || "";

    if (!title) {
      return NextResponse.json({ error: "Judul note wajib diisi" }, { status: 400 });
    }

    const note = await prisma.privateNote.create({
      data: {
        title,
        category,
        content,
        isDone: false,
        createdBy: session.name || session.email || "Admin",
      },
    });

    return NextResponse.json(note, { status: 201 });
  } catch (error) {
    console.error("Error creating private note:", error);
    return NextResponse.json({ error: "Gagal membuat note" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { id } = body;
    if (!id) {
      return NextResponse.json({ error: "ID note wajib disertakan" }, { status: 400 });
    }

    const data = {};
    if (typeof body.title === "string") {
      const trimmed = body.title.trim();
      if (!trimmed) {
        return NextResponse.json({ error: "Judul note tidak boleh kosong" }, { status: 400 });
      }
      data.title = trimmed;
    }
    if (typeof body.category === "string") data.category = body.category.trim() || "Umum";
    if (typeof body.content === "string") data.content = body.content;
    if (typeof body.isDone === "boolean") data.isDone = body.isDone;

    const updated = await prisma.privateNote.update({
      where: { id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating private note:", error);
    return NextResponse.json({ error: "Gagal memperbarui note" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const isDone = Boolean(body.isDone);

    if (ids.length === 0) {
      return NextResponse.json({ error: "Pilih minimal satu note" }, { status: 400 });
    }

    await prisma.privateNote.updateMany({
      where: { id: { in: ids } },
      data: { isDone },
    });

    return NextResponse.json({ ok: true, count: ids.length });
  } catch (error) {
    console.error("Error bulk updating private notes:", error);
    return NextResponse.json({ error: "Gagal memperbarui status notes" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (id) {
      await prisma.privateNote.delete({ where: { id } });
      return NextResponse.json({ ok: true });
    }

    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: "ID note wajib disertakan" }, { status: 400 });
    }

    await prisma.privateNote.deleteMany({
      where: { id: { in: ids } },
    });

    return NextResponse.json({ ok: true, count: ids.length });
  } catch (error) {
    console.error("Error deleting private notes:", error);
    return NextResponse.json({ error: "Gagal menghapus note" }, { status: 500 });
  }
}
