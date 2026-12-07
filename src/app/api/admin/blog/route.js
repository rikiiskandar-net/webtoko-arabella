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
      orderBy: { updatedAt: "desc" },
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
    const title = body.title?.trim() || "Untitled Article";

    let baseSlug = slugify(body.slug?.trim() || title);
    if (!baseSlug) baseSlug = `artikel-${Date.now()}`;

    const existing = await prisma.blogPost.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-5)}` : baseSlug;

    const status = ["draft", "published", "scheduled", "archived"].includes(body.status)
      ? body.status
      : body.published
      ? "published"
      : "draft";

    const post = await prisma.blogPost.create({
      data: {
        slug,
        title,
        excerpt: body.excerpt?.trim() || "",
        content: body.content || "",
        coverImage: body.coverImage?.trim() || "",
        coverAlt: body.coverAlt?.trim() || "",
        category: body.category?.trim() || "Artikel",
        tags: body.tags?.trim() || "",
        status,
        published: status === "published",
        scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
        authorName: body.authorName?.trim() || session.name || "Dapur Arabella",
        metaTitle: body.metaTitle?.trim() || "",
        metaDescription: body.metaDescription?.trim() || "",
        canonicalUrl: body.canonicalUrl?.trim() || "",
        ogImage: body.ogImage?.trim() || "",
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
    if (typeof body.title === "string") data.title = body.title.trim() || "Untitled Article";
    if (typeof body.slug === "string" && body.slug.trim()) {
      data.slug = slugify(body.slug.trim());
    }
    if (typeof body.excerpt === "string") data.excerpt = body.excerpt.trim();
    if (typeof body.content === "string") data.content = body.content;
    if (typeof body.coverImage === "string") data.coverImage = body.coverImage.trim();
    if (typeof body.coverAlt === "string") data.coverAlt = body.coverAlt.trim();
    if (typeof body.category === "string") data.category = body.category.trim() || "Artikel";
    if (typeof body.tags === "string") data.tags = body.tags.trim();
    if (typeof body.status === "string" && ["draft", "published", "scheduled", "archived"].includes(body.status)) {
      data.status = body.status;
      data.published = body.status === "published";
    } else if (typeof body.published === "boolean") {
      data.published = body.published;
      data.status = body.published ? "published" : "draft";
    }
    if (body.scheduledAt !== undefined) {
      data.scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
    }
    if (typeof body.authorName === "string") data.authorName = body.authorName.trim() || "Dapur Arabella";
    if (typeof body.metaTitle === "string") data.metaTitle = body.metaTitle.trim();
    if (typeof body.metaDescription === "string") data.metaDescription = body.metaDescription.trim();
    if (typeof body.canonicalUrl === "string") data.canonicalUrl = body.canonicalUrl.trim();
    if (typeof body.ogImage === "string") data.ogImage = body.ogImage.trim();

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
