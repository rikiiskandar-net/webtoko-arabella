import prisma from "@/lib/prisma";
import BlogHomeClient from "./BlogHomeClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Arabella Journal | Explore Ideas. Discover Possibilities.",
  description:
    "Discover insights, technology, innovation, and ideas shaping our digital world.",
};

export default async function BlogIndexPage() {
  let posts = [];
  try {
    posts = await prisma.blogPost.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        content: true,
        coverImage: true,
        category: true,
        authorName: true,
        createdAt: true,
      },
    });
  } catch (err) {
    console.error("Blog index fetch error:", err);
  }

  return <BlogHomeClient initialPosts={posts} />;
}
