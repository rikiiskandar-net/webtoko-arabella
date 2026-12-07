import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getAuthSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

function slugify(text) {
  return (text || "artikel")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export async function GET() {
  try {
    const session = await getAuthSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const posts = await prisma.blogPost.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(posts);
  } catch (error) {
    console.error("Admin Blog GET error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal memuat artikel" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getAuthSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json({ error: "Judul artikel wajib diisi" }, { status: 400 });
    }

    let baseSlug = slugify(body.slug?.trim() || title);
    if (!baseSlug) baseSlug = `artikel-${Date.now()}`;

    const existing = await prisma.blogPost.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-5)}` : baseSlug;

    const post = await prisma.blogPost.create({
      data: {
        slug,
        title,
        excerpt: body.excerpt?.trim() || "",
        content: body.content || "",
        coverImage: body.coverImage?.trim() || "",
        category: body.category?.trim() || "Artikel",
        published: Boolean(body.published),
        authorName: body.authorName?.trim() || session.name || "Dapur Arabella",
      },
    });

    return NextResponse.json(post, { status: 201 });
  } catch (error) {
    console.error("Admin Blog POST error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal membuat artikel" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const session = await getAuthSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "ID artikel wajib disertakan" }, { status: 400 });
    }

    const data = {};
    if (typeof body.title === "string") data.title = body.title.trim();
    if (typeof body.excerpt === "string") data.excerpt = body.excerpt.trim();
    if (typeof body.content === "string") data.content = body.content;
    if (typeof body.coverImage === "string") data.coverImage = body.coverImage.trim();
    if (typeof body.category === "string") data.category = body.category.trim() || "Artikel";
    if (typeof body.published === "boolean") data.published = body.published;
    if (typeof body.authorName === "string") data.authorName = body.authorName.trim() || "Dapur Arabella";

    const updated = await prisma.blogPost.update({
      where: { id: body.id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Admin Blog PUT error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal memperbarui artikel" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const session = await getAuthSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID artikel wajib disertakan" }, { status: 400 });
    }

    await prisma.blogPost.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin Blog DELETE error:", error?.message || "Unknown");
    return NextResponse.json({ error: "Gagal menghapus artikel" }, { status: 500 });
  }
}
