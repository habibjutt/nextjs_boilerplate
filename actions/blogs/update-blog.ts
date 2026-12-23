'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { blogSchema } from '@/lib/blog-validation';
import type { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';

interface UpdateBlogInput {
  id: string;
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

export async function updateBlog(data: UpdateBlogInput) {
  // Check permission to update blogs
  await requirePermission("blog", "update");

  const { id, published } = data;
  if (!id) {
    return { error: 'Blog ID is required' };
  }
  const parsed = blogSchema.safeParse(data);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid blog data' };
  }
  const { title, slug, content, excerpt, metaTitle, metaDescription, coverImage, tags } = parsed.data;

  try {
    // Check if blog exists
    const existingBlog = await db.blog.findUnique({
      where: { id },
    });

    if (!existingBlog) {
      return { error: 'Blog not found' };
    }

    // Check if slug is already used by another blog
    const duplicateBlog = await db.blog.findFirst({
      where: {
        AND: [
          { id: { not: id } },
          { slug },
        ],
      },
    });

    if (duplicateBlog) {
      return { error: 'A blog with this slug already exists' };
    }

    // Prepare update data
    const updateData: Prisma.BlogUpdateInput = {
      title,
      slug,
      content,
      excerpt: excerpt ?? null,
      metaTitle: metaTitle ?? null,
      metaDescription: metaDescription ?? null,
      coverImage: coverImage ?? null,
      published,
      tags,
    };

    // Set publishedAt when publishing for the first time
    if (published && !existingBlog.published) {
      updateData.publishedAt = new Date();
    }

    // Update the blog
    const blog = await db.blog.update({
      where: { id },
      data: updateData,
    });

    revalidatePath('/blog');
    revalidatePath(`/blog/${slug}`);
    return { 
      success: 'Blog updated successfully', 
      blog 
    };
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === 'P2002') {
      return { error: 'A blog with this slug already exists' };
    }
    console.error(error);
    return { error: 'Failed to update blog' };
  }
}
