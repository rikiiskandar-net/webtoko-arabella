import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getPrivateRoomSession } from "@/lib/privateRoomAuth";
import { uploadProductImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp"]);
const MAX_SIZE_BYTES = Number(process.env.GALLERY_MAX_SIZE_MB || 5) * 1024 * 1024;

function sanitizeFileName(name) {
  return (name || "image")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.\.+/g, "_");
}

export async function GET(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim() || "";
    const category = searchParams.get("category") || "ALL";

    const where = {};
    if (category !== "ALL") where.category = category;
    if (search) {
      where.fileName = { contains: search, mode: "insensitive" };
    }

    const images = await prisma.intelligenceImage.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(images);
  } catch (error) {
    console.error("Gallery GET error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal memuat galeri" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getPrivateRoomSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const category = String(formData.get("category") || "Umum").trim() || "Umum";
    const files = formData.getAll("files");

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "Tidak ada file yang diunggah" }, { status: 400 });
    }

    const uploaded = [];
    const errors = [];

    for (const file of files) {
      if (!file || typeof file !== "object" || !("size" in file)) continue;

      const ext = (file.name?.split(".").pop() || "").toLowerCase();
      if (!ALLOWED_MIME.has(file.type) || !ALLOWED_EXT.has(ext)) {
        errors.push(`${file.name}: Format tidak didukung (hanya JPG, JPEG, PNG, WEBP)`);
        continue;
      }

      if (file.size > MAX_SIZE_BYTES) {
        errors.push(`${file.name}: Ukuran melebihi batas ${MAX_SIZE_BYTES / 1024 / 1024}MB`);
        continue;
      }

      const safeName = `${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const url = await uploadProductImage(file);

      const record = await prisma.intelligenceImage.create({
        data: {
          fileName: safeName,
          storagePath: url,
          url,
          mimeType: file.type,
          sizeBytes: file.size,
          category,
          uploadedBy: session.name || session.email || "Admin",
        },
      });
      uploaded.push(record);
    }

    if (uploaded.length === 0 && errors.length > 0) {
      return NextResponse.json({ error: errors.join("; "), errors }, { status: 400 });
    }

    return NextResponse.json({ uploaded, errors }, { status: 201 });
  } catch (error) {
    console.error("Gallery POST error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal mengunggah gambar" }, { status: 500 });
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
      return NextResponse.json({ error: "ID gambar wajib disertakan" }, { status: 400 });
    }

    await prisma.intelligenceImage.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Gallery DELETE error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal menghapus gambar" }, { status: 500 });
  }
}
