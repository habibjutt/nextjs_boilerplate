'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { revalidatePath, updateTag } from 'next/cache';
import { SETTING_KEYS } from '@/lib/site-settings-shared';
import { SETTINGS_TAG } from '@/lib/site-settings';

export async function updateSettings(settings: Record<string, string>) {
  await requirePermission("setting", "update");

  try {
    if (!settings || typeof settings !== 'object') {
      return { error: 'Invalid settings data' };
    }

    // Only the keys the Settings page owns; anything else in the payload is ignored.
    const operations = SETTING_KEYS.filter((key) => key in settings).map((key) => {
      const value = typeof settings[key] === 'string' ? settings[key].slice(0, 2000) : '';
      return db.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    });

    await db.$transaction(operations);

    // Refresh the cached copy that the layout, footer and metadata read.
    updateTag(SETTINGS_TAG);
    revalidatePath('/settings');

    return { success: true, message: 'Settings updated successfully' };
  } catch (error) {
    console.error('Error updating settings:', error);
    return { error: 'Failed to update settings' };
  }
}
