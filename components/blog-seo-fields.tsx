"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export const META_TITLE_MAX = 70
export const META_DESCRIPTION_MAX = 160

/** Search engine title and description of a blog post. Empty = the title and excerpt are used. */
export function BlogSeoFields(props: {
  title: string
  excerpt: string
  metaTitle: string
  metaDescription: string
  onMetaTitle: (v: string) => void
  onMetaDescription: (v: string) => void
}) {
  return (
    <div className="grid gap-4 rounded-lg border p-4">
      <div>
        <h3 className="text-sm font-medium">Search engine listing</h3>
        <p className="text-xs text-muted-foreground">What Google and social previews show. Leave empty to use the title and excerpt.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="metaTitle">Meta title</Label>
        <Input
          id="metaTitle"
          placeholder={props.title || "Same as the title"}
          maxLength={META_TITLE_MAX}
          value={props.metaTitle}
          onChange={(e) => props.onMetaTitle(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">{props.metaTitle.length}/{META_TITLE_MAX}. Around 60 characters shows fully in Google.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="metaDescription">Meta description</Label>
        <Textarea
          id="metaDescription"
          placeholder={props.excerpt || "Same as the excerpt, or the start of the text"}
          maxLength={META_DESCRIPTION_MAX}
          rows={3}
          value={props.metaDescription}
          onChange={(e) => props.onMetaDescription(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">{props.metaDescription.length}/{META_DESCRIPTION_MAX}. Around 155 characters shows fully in Google.</p>
      </div>
    </div>
  )
}
