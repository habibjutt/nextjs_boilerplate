'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { revalidatePath } from 'next/cache';

export async function deleteBlog(id: string) {
  // Check permission to delete blogs
  await requirePermission("blog", "delete");

  if (!id) {
    return { error: 'Blog ID is required' };
  }

  try {
    // Check if blog exists
    const existingBlog = await db.blog.findUnique({
      where: { id },
    });

    if (!existingBlog) {
      return { error: 'Blog not found' };
    }

    // Delete blog
    await db.blog.delete({
      where: { id },
    });

    revalidatePath('/blog');
    revalidatePath(`/blog/${existingBlog.slug}`);
    return { success: 'Blog deleted successfully' };
  } catch (error: unknown) {
    console.error(error);
    return { error: 'Failed to delete blog' };
  }
}
