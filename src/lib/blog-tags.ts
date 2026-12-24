export function sanitizeBlogTag(tag: string): string {
  return tag.trim().replace(/^#+/, "").trim()
}

export function normalizeBlogTag(tag: string): string {
  return sanitizeBlogTag(tag).toLowerCase()
}

export function normalizeTagColorKey(tag: string): string {
  return normalizeBlogTag(tag)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[\s._-]+/g, "")
}

export function blogTagsMatch(a: string, b: string): boolean {
  const normalizedA = normalizeBlogTag(a)
  const normalizedB = normalizeBlogTag(b)
  return normalizedA.length > 0 && normalizedA === normalizedB
}

export function postHasBlogTag(
  post: { tags: ReadonlyArray<string> },
  tag: string,
): boolean {
  const target = normalizeBlogTag(tag)
  if (!target) return true
  return post.tags.some((postTag) => normalizeBlogTag(postTag) === target)
}

export const KNOWN_TAG_ACCENT_COLORS: Readonly<Record<string, string>> = {
  svelte: "#ff3e00",
  sveltekit: "#ff3e00",
  react: "#58c4dc",
  reactjs: "#58c4dc",
  reactnative: "#58c4dc",
  vue: "#42b883",
  vuejs: "#42b883",
  nuxt: "#00dc82",
  nuxtjs: "#00dc82",
  angular: "#f60a51",
  solid: "#4f88c6",
  solidjs: "#4f88c6",
  astro: "#bc52ee",
  qwik: "#ac7ef4",
  remix: "#3992ff",
  tanstack: "#f59e0b",
  tanstackstart: "#69bc75",
  tanstackrouter: "#69bc75",
  tanstackquery: "#e06e49",
  tanstackai: "#e06e49",
  tanstackform: "#61adbf",
  tanstacktable: "#61adbf",

  cloudflare: "#f38020",
  cloudflareworkers: "#f38020",
  workers: "#f38020",
  wrangler: "#f38020",
  aws: "#ff9900",
  docker: "#1d63ed",
  kubernetes: "#326ce5",
  k8s: "#326ce5",
  supabase: "#3ecf8e",
  firebase: "#ff9100",
  netlify: "#32e6e2",
  nginx: "#009639",
  linux: "#eab308",

  webgpu: "#3b82f6",
  webgl: "#cc2929",
  threejs: "#e5e7eb",
  three: "#e5e7eb",
  r3f: "#8b5cf6",
  reactthreefiber: "#8b5cf6",
  shaders: "#5586a4",
  glsl: "#5586a4",
  wgsl: "#3b82f6",
  wasm: "#654ff0",
  webassembly: "#654ff0",
  webrtc: "#22c55e",
  websocket: "#06b6d4",
  websockets: "#06b6d4",
  pwa: "#7c3aed",
  html: "#e34f26",
  html5: "#e34f26",
  css: "#a855f7",
  css3: "#a855f7",
  tailwind: "#00bcff",
  tailwindcss: "#00bcff",
  sass: "#cc6699",
  scss: "#cc6699",

  typescript: "#3178c6",
  ts: "#3178c6",
  javascript: "#f7df1e",
  js: "#f7df1e",
  python: "#4b8bbe",
  py: "#4b8bbe",
  rust: "#dea584",
  go: "#00add8",
  golang: "#00add8",
  java: "#f89820",
  kotlin: "#7f52ff",
  swift: "#f05138",
  ruby: "#cc342d",
  rails: "#d30001",
  php: "#777bb4",
  c: "#659ad2",
  cpp: "#3b82f6",
  "c++": "#3b82f6",
  csharp: "#512bd4",
  "c#": "#512bd4",
  dotnet: "#512bd4",
  zig: "#f7a41d",
  elixir: "#a855f7",
  pascal: "#3b82f6",
  sql: "#e38c00",
  postgres: "#60a5fa",
  postgresql: "#60a5fa",
  sqlite: "#0f80cc",

  node: "#5fa04e",
  nodejs: "#5fa04e",
  deno: "#e5e7eb",
  bun: "#fbf0df",
  vite: "#646cff",
  pnpm: "#f9ad00",
  npm: "#cb3837",
  git: "#f05032",
  vscode: "#007acc",
  dotfiles: "#a78bfa",
  json: "#fbbf24",
  markdown: "#93c5fd",
  agents: "#34d399",
  vim: "#57a143",
  nvim: "#57a143",
  neovim: "#57a143",
  graphql: "#e10098",
  redis: "#dc382d",
  mongo: "#47a248",
  mongodb: "#47a248",
  discord: "#5865f2",
  discordjs: "#5865f2",
  figma: "#a259ff",
  fastapi: "#009688",
  django: "#22c55e",
  nest: "#e0234e",
  nestjs: "#e0234e",
  spring: "#6db33f",
  springboot: "#6db33f",
  android: "#3ddc84",

  ai: "#f472b6",
  ia: "#f472b6",
  llm: "#c084fc",
  webllm: "#c084fc",
  ml: "#f472b6",
  promptapi: "#4285f4",
  opensource: "#3da639",
  foss: "#3da639",
  unlp: "#0071b8",
  robotscript: "#f59e0b",
  compiladores: "#f59e0b",
  compilers: "#f59e0b",
  compiler: "#f59e0b",
  ast: "#f59e0b",
  parser: "#f59e0b",
  arquitectura: "#0ea5e9",
  architecture: "#0ea5e9",
  educacion: "#f59e0b",
  education: "#f59e0b",
}

export function getTagAccentColor(tag: string): string | undefined {
  const key = normalizeTagColorKey(tag)
  if (!key) return undefined
  return KNOWN_TAG_ACCENT_COLORS[key]
}
