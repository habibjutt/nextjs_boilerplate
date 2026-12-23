'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { IconLoader2 } from '@tabler/icons-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { getFeatureRows, setFeature, type FeatureRow } from '@/actions/settings/feature-flags';

export function FeatureFlagsPanel() {
  const [rows, setRows] = useState<FeatureRow[] | null>(null);

  useEffect(() => {
    getFeatureRows().then((result) => {
      if ('data' in result) setRows(result.data);
      else {
        toast.error(result.error);
        setRows([]);
      }
    });
  }, []);

  const toggle = async (key: FeatureRow['key'], enabled: boolean) => {
    const set = (value: boolean) => setRows((prev) => prev?.map((r) => (r.key === key ? { ...r, enabled: value } : r)) ?? prev);
    set(enabled); // shown at once, put back if the save fails
    const result = await setFeature(key, enabled);
    if ('error' in result) {
      set(!enabled);
      toast.error(result.error);
    } else {
      toast.success('Saved');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Features</CardTitle>
        <CardDescription>
          Turn optional features on or off. Switches save at once. A feature turned off in the server settings cannot be turned on here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows === null ? (
          <div className="flex justify-center py-6">
            <IconLoader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No features found.</p>
        ) : (
          rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div className="space-y-1">
                <Label htmlFor={`feature-${row.key}`}>{row.label}</Label>
                <p className="text-sm text-muted-foreground">{row.description}</p>
                {!row.envAllows && (
                  <p className="text-sm text-muted-foreground">Turned off in the server settings</p>
                )}
              </div>
              <Switch
                id={`feature-${row.key}`}
                checked={row.envAllows && row.enabled}
                disabled={!row.envAllows}
                onCheckedChange={(checked) => toggle(row.key, checked)}
              />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
