'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { pickImage, uploadImage } from '@/lib/upload-client';

// Cover image for a blog post: upload a file (saved in S3) or paste a URL.
export function CoverImageField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);

  const upload = async () => {
    const file = await pickImage();
    if (!file) return;
    setUploading(true);
    try {
      onChange(await uploadImage(file, 'featured'));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="grid gap-2">
      <Label htmlFor="coverImage">Cover Image</Label>
      <div className="flex gap-2">
        <Input
          id="coverImage"
          type="url"
          placeholder="https://example.com/image.jpg"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <Button type="button" variant="outline" onClick={upload} disabled={uploading}>
          {uploading ? 'Uploading...' : 'Upload'}
        </Button>
      </div>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="Cover preview" className="h-32 w-auto rounded-md border object-cover" />
      )}
    </div>
  );
}
