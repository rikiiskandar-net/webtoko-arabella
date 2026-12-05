import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPrivateRoomSession } from "@/lib/privateRoomAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const items = await prisma.secureVaultItem.findMany({
      orderBy: [{ isFavorite: "desc" }, { updatedAt: "desc" }],
    });

    return NextResponse.json(items);
  } catch (error) {
    console.error("Error fetching vault items:", error?.message || "Unknown error");
    return NextResponse.json({ error: "Gagal memuat vault" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const accountName = body.accountName?.trim();
    const username = body.username?.trim();
    const ciphertext = body.ciphertext;
    const iv = body.iv;
    const salt = body.salt;

    if (!accountName || !username || !ciphertext || !iv || !salt) {
      return NextResponse.json(
        { error: "Data akun dan payload terenkripsi wajib lengkap" },
        { status: 400 }
      );
    }

    const created = await prisma.secureVaultItem.create({
      data: {
        platform: body.platform?.trim() || "Other",
        accountName,
        username,
        ciphertext,
        iv,
        salt,
        loginUrl: body.loginUrl?.trim() || "",
        category: body.category?.trim() || "Other",
        isFavorite: Boolean(body.isFavorite),
        notes: body.notes?.trim() || "",
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("Error creating vault item:", error?.message || "Unknown error");
    return NextResponse.json({ error: "Gagal menyimpan akun" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "ID wajib disertakan" }, { status: 400 });
    }

    const data = {};
    if (typeof body.platform === "string") data.platform = body.platform.trim() || "Other";
    if (typeof body.accountName === "string") data.accountName = body.accountName.trim();
    if (typeof body.username === "string") data.username = body.username.trim();
    if (typeof body.ciphertext === "string") data.ciphertext = body.ciphertext;
    if (typeof body.iv === "string") data.iv = body.iv;
    if (typeof body.salt === "string") data.salt = body.salt;
    if (typeof body.loginUrl === "string") data.loginUrl = body.loginUrl.trim();
    if (typeof body.category === "string") data.category = body.category.trim() || "Other";
    if (typeof body.isFavorite === "boolean") data.isFavorite = body.isFavorite;
    if (typeof body.notes === "string") data.notes = body.notes.trim();

    const updated = await prisma.secureVaultItem.update({
      where: { id: body.id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error updating vault item:", error?.message || "Unknown error");
    return NextResponse.json({ error: "Gagal memperbarui akun" }, { status: 500 });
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
    if (!id) {
      return NextResponse.json({ error: "ID wajib disertakan" }, { status: 400 });
    }

    await prisma.secureVaultItem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error deleting vault item:", error?.message || "Unknown error");
    return NextResponse.json({ error: "Gagal menghapus akun" }, { status: 500 });
  }
}
