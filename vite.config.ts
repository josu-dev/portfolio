import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"

import { cloudflare } from "@cloudflare/vite-plugin"
import contentCollections from "@content-collections/vite"
import tailwindcss from "@tailwindcss/vite"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { SITE_URL } from "./src/constants.ts"
import { isPublishedBlogFrontmatter } from "./src/lib/blog-dates.ts"
import { parseBlogFilename } from "./src/lib/blog-filename.ts"

function discoverBlogPrerenderPages(): Array<{
  path: string
  sitemap?: { exclude: boolean }
}> {
  const blogDir = resolve(process.cwd(), "src/content/blog")
  try {
    return readdirSync(blogDir, { recursive: true })
      .filter(
        (entry): entry is string =>
          typeof entry === "string" && entry.endsWith(".md"),
      )
      .map((entry) => {
        const markdown = readFileSync(resolve(blogDir, entry), "utf8")
        const published = isPublishedBlogFrontmatter(markdown, entry)
        const path = `/blog/${parseBlogFilename(entry).slug}`
        return published ? { path } : { path, sitemap: { exclude: true } }
      })
  } catch {
    return []
  }
}

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    contentCollections(),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart({
      pages: [
        {
          path: "/server-error",
          prerender: { enabled: false },
          sitemap: { exclude: true },
        },
        {
          path: "/blog/",
          prerender: { enabled: false },
          sitemap: { exclude: true },
        },
        {
          path: "/cebaz",
          prerender: { enabled: false },
          sitemap: { exclude: true },
        },
        { path: "/blog" },
        ...discoverBlogPrerenderPages(),
      ],
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: true,
        autoSubfolderIndex: true,
        crawlLinks: false,
        failOnError: true,
        filter: ({ path }) =>
          path !== "/server-error" &&
          path !== "/blog/" &&
          !path.startsWith("/cebaz") &&
          !path.includes("?"),
      },
      sitemap: {
        enabled: true,
        host: SITE_URL,
      },
    }),
    viteReact(),
  ],
})

export default config
