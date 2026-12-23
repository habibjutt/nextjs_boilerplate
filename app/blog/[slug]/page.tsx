import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import type { Metadata } from "next"
import Link from "next/link"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { isUserAdmin } from "@/lib/auth-utils"
import { sanitizeBlogHtml } from "@/lib/blog-sanitize"
import { JsonLd } from "@/components/json-ld"
import { articleSchema, breadcrumbSchema, descriptionFromHtml, seoMeta } from "@/lib/seo"

export const dynamic = 'force-dynamic'

interface BlogPostPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params
  const post = await prisma.blog.findUnique({
    // Drafts must not leak their title/excerpt through <head>
    where: { slug, published: true },
    select: { title: true, excerpt: true, metaTitle: true, metaDescription: true, content: true, coverImage: true, publishedAt: true, updatedAt: true, tags: true, author: { select: { name: true } } },
  })

  if (!post) return { title: "Post not found", robots: { index: false } }

  // Admin fields: meta title (else title), meta description (else excerpt, else the start of the text), tags (keywords), cover image (social image)
  return seoMeta({
    title: post.metaTitle?.trim() || post.title,
    description: post.metaDescription?.trim() || post.excerpt?.trim() || descriptionFromHtml(post.content),
    path: `/blog/${slug}`,
    keywords: post.tags,
    tags: post.tags,
    ogType: "article",
    ogImage: post.coverImage ?? undefined,
    publishedTime: post.publishedAt?.toISOString(),
    modifiedTime: post.updatedAt.toISOString(),
    authors: post.author?.name ? [post.author.name] : undefined,
  })
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params
  const post = await prisma.blog.findUnique({
    where: { slug, published: true },
    include: {
      author: { select: { name: true } },
    },
  })

  if (!post) notFound()

  const session = await auth.api.getSession({ headers: await headers() })
  const isAdmin = await isUserAdmin(session?.user?.id)
  const published = post.publishedAt ?? post.createdAt

  return (
    <div className="flex min-h-screen flex-col">
      <JsonLd
        data={[
          articleSchema({
            title: post.title,
            description: post.metaDescription?.trim() || post.excerpt?.trim() || descriptionFromHtml(post.content),
            image: post.coverImage ?? undefined,
            slug: post.slug,
            authorName: post.author?.name ?? undefined,
            publishedAt: published.toISOString(),
            modifiedAt: post.updatedAt?.toISOString(),
          }),
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        ]}
      />
      <Header user={session?.user} isAdmin={isAdmin} />
      <main className="flex-1 container mx-auto px-4 py-12 max-w-3xl">
        <div className="mb-8">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
            {post.author?.name && <span>By {post.author.name}</span>}
            <span>·</span>
            <time dateTime={published.toISOString()}>
              {published.toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </time>
          </div>
          <h1 className="text-4xl font-bold tracking-tight">{post.title}</h1>
          {post.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {post.tags.map((t) => (
                <li key={t} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">{t}</li>
              ))}
            </ul>
          )}
          {post.excerpt && (
            <p className="mt-4 text-xl text-muted-foreground">{post.excerpt}</p>
          )}
        </div>
        {post.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary https host chosen by the author
          <img src={post.coverImage} alt={post.title} className="mb-8 w-full rounded-lg object-cover" />
        )}
        <div
          className="prose prose-neutral dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{
            __html: sanitizeBlogHtml(post.content),
          }}
        />
        <div className="mt-12 pt-6 border-t">
          <Link href="/blog" className="text-sm text-primary hover:underline">
            ← Back to Blog
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  )
}
