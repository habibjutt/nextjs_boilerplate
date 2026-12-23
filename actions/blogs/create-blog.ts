'use server';

import { db } from '@/lib/db';
import { requirePermission, getSession } from '@/lib/auth-helpers';
import { blogSchema } from '@/lib/blog-validation';
import { revalidatePath } from 'next/cache';

interface CreateBlogInput {
  title: string;
  slug: string;
  content: string;
  excerpt?: string;
  metaTitle?: string;
  metaDescription?: string;
  coverImage?: string;
  published?: boolean;
  tags?: string[];
}

export async function createBlog(data: CreateBlogInput) {
  // Check permission to create blogs
  await requirePermission("blog", "create");

  const session = await getSession();
  if (!session || !session.user) {
    return { error: 'You must be logged in to create a blog' };
  }

  const parsed = blogSchema.safeParse(data);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid blog data' };
  }
  const { title, slug, content, excerpt, metaTitle, metaDescription, coverImage, tags } = parsed.data;
  const published = data.published ?? false;

  try {
    // Check if slug is already used
    const existingBlog = await db.blog.findUnique({
      where: { slug },
    });

    if (existingBlog) {
      return { error: 'A blog with this slug already exists' };
    }

    // Create the blog
    const blog = await db.blog.create({
      data: {
        title,
        slug,
        content,
        excerpt: excerpt || null,
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
        coverImage: coverImage || null,
        authorId: session.user.id,
        published,
        publishedAt: published ? new Date() : null,
        tags,
      },
    });

    revalidatePath('/blog');
    return { 
      success: 'Blog created successfully', 
      blog 
    };
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === 'P2002') {
      return { error: 'A blog with this slug already exists' };
    }
    console.error(error);
    return { error: 'Failed to create blog' };
  }
}
