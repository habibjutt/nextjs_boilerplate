import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { formatDistanceToNow } from "date-fns"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { isUserAdmin } from "@/lib/auth-utils"
import { seoMeta } from "@/lib/seo"

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 12

export const generateMetadata = async ({ searchParams }: { searchParams: Promise<{ page?: string }> }) => {
  const page = Math.max(parseInt((await searchParams).page || "1") || 1, 1)
  return seoMeta({
  title: "Blog — Latest Articles & Updates",
  description: "Read our latest articles on SaaS development, web technologies, product updates, and best practices for building modern applications.",
  // Each page of the list is its own canonical page, so page 2 is not folded into page 1
  path: page > 1 ? `/blog?page=${page}` : "/blog",
  keywords: ["blog", "articles", "updates"],
  })
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const page = Math.max(parseInt((await searchParams).page || "1") || 1, 1)
  const where = { published: true }
  const [total, posts, session] = await Promise.all([
    prisma.blog.count({ where }),
    prisma.blog.findMany({
      where,
      orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        createdAt: true,
        publishedAt: true,
        author: { select: { name: true } },
      },
    }),
    auth.api.getSession({ headers: await headers() }),
  ])
  const isAdmin = await isUserAdmin(session?.user?.id)
  const pages = Math.max(Math.ceil(total / PAGE_SIZE), 1)

  return (
    <div className="flex min-h-screen flex-col">
      <Header user={session?.user} isAdmin={isAdmin} />
      <main className="flex-1 container mx-auto px-4 py-12">
        <div className="mb-10">
          <h1 className="text-4xl font-bold tracking-tight">Blog</h1>
          <p className="mt-2 text-muted-foreground">Latest articles, updates, and insights.</p>
        </div>

        {posts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground">No posts published yet. Check back soon!</p>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="group rounded-lg border bg-card overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="p-6">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                    {post.author?.name && <span>{post.author.name}</span>}
                    <span>·</span>
                    <time dateTime={(post.publishedAt ?? post.createdAt).toISOString()}>
                      {formatDistanceToNow(post.publishedAt ?? post.createdAt, { addSuffix: true })}
                    </time>
                  </div>
                  <h2 className="text-xl font-semibold mb-2 group-hover:text-primary transition-colors">
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h2>
                  {post.excerpt && (
                    <p className="text-sm text-muted-foreground line-clamp-3">{post.excerpt}</p>
                  )}
                  <Link
                    href={`/blog/${post.slug}`}
                    className="inline-block mt-4 text-sm font-medium text-primary hover:underline"
                  >
                    Read more →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-10 flex items-center justify-between text-sm">
            {page > 1 ? <Link className="text-primary hover:underline" href={`/blog?page=${page - 1}`}>← Newer</Link> : <span />}
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            {page < pages ? <Link className="text-primary hover:underline" href={`/blog?page=${page + 1}`}>Older →</Link> : <span />}
          </nav>
        )}
      </main>
      <Footer />
    </div>
  )
}
