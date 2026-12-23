'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { revalidatePath } from 'next/cache';
import { clearFeaturesCache, featureEnv } from '@/lib/features';
import {
  FEATURE_INFO,
  FEATURE_KEYS,
  featureSettingKey,
  type FeatureKey,
} from '@/lib/features-shared';

export type FeatureRow = {
  key: FeatureKey;
  label: string;
  description: string;
  /** false when the server environment turned the feature off (the admin cannot turn it on) */
  envAllows: boolean;
  /** the admin flag alone */
  enabled: boolean;
};

export async function getFeatureRows(): Promise<{ success: true; data: FeatureRow[] } | { error: string }> {
  await requirePermission('setting', 'read');

  try {
    const rows = await db.setting.findMany({
      where: { key: { in: FEATURE_KEYS.map(featureSettingKey) } },
      select: { key: true, value: true },
    });
    const byKey = new Map(rows.map((r) => [r.key, r.value]));
    const env = featureEnv();

    return {
      success: true,
      data: FEATURE_KEYS.map((key) => ({
        key,
        ...FEATURE_INFO[key],
        envAllows: env[key],
        enabled: byKey.get(featureSettingKey(key)) !== 'false',
      })),
    };
  } catch (error) {
    console.error('Error fetching feature flags:', error);
    return { error: 'Failed to fetch features' };
  }
}

export async function setFeature(key: string, enabled: boolean): Promise<{ success: true } | { error: string }> {
  await requirePermission('setting', 'update');

  if (!(FEATURE_KEYS as readonly string[]).includes(key) || typeof enabled !== 'boolean') {
    return { error: 'Unknown feature' };
  }
  const settingKey = featureSettingKey(key as FeatureKey);

  try {
    const value = enabled ? 'true' : 'false';
    await db.setting.upsert({
      where: { key: settingKey },
      update: { value, type: 'boolean' },
      create: { key: settingKey, value, type: 'boolean' },
    });

    // This instance sees the change at once. Others catch up within 30 seconds.
    clearFeaturesCache();
    revalidatePath('/', 'layout');

    return { success: true };
  } catch (error) {
    console.error('Error saving feature flag:', error);
    return { error: 'Failed to save feature' };
  }
}
