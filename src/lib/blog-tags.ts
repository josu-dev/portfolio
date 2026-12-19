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
  react: "#61dafb",
  reactjs: "#61dafb",
  reactnative: "#61dafb",
  vue: "#42b883",
  vuejs: "#42b883",
  nuxt: "#42b883",
  nuxtjs: "#42b883",
  angular: "#dd0031",
  solid: "#4f88c6",
  solidjs: "#4f88c6",
  astro: "#ff5d01",
  qwik: "#ac7ef4",
  remix: "#3992ff",
  tanstack: "#14b8a6",
  tanstackstart: "#14b8a6",
  tanstackrouter: "#10b981",
  tanstackquery: "#ef4444",
  tanstackai: "#14b8a6",
  tanstackform: "#f59e0b",
  tanstacktable: "#3b82f6",

  cloudflare: "#f38020",
  cloudflareworkers: "#f38020",
  workers: "#f38020",
  wrangler: "#f38020",
  aws: "#ff9900",
  docker: "#2496ed",
  kubernetes: "#326ce5",
  k8s: "#326ce5",
  supabase: "#3ecf8e",
  firebase: "#ffca28",
  netlify: "#00c7b7",
  nginx: "#009639",
  linux: "#eab308",

  webgpu: "#3b82f6",
  webgl: "#ef4444",
  threejs: "#8b5cf6",
  three: "#8b5cf6",
  r3f: "#8b5cf6",
  reactthreefiber: "#8b5cf6",
  shaders: "#c084fc",
  glsl: "#c084fc",
  wgsl: "#60a5fa",
  wasm: "#654ff0",
  webassembly: "#654ff0",
  webrtc: "#06b6d4",
  websocket: "#06b6d4",
  websockets: "#06b6d4",
  pwa: "#7c3aed",
  html: "#e34f26",
  html5: "#e34f26",
  css: "#38bdf8",
  css3: "#38bdf8",
  tailwind: "#38bdf8",
  tailwindcss: "#38bdf8",
  sass: "#cc6699",
  scss: "#cc6699",

  typescript: "#3178c6",
  ts: "#3178c6",
  javascript: "#f7df1e",
  js: "#f7df1e",
  python: "#4b8bbe",
  py: "#4b8bbe",
  rust: "#f97316",
  go: "#00add8",
  golang: "#00add8",
  java: "#f89820",
  kotlin: "#7f52ff",
  swift: "#f05138",
  ruby: "#cc342d",
  rails: "#cc342d",
  php: "#777bb4",
  c: "#659ad2",
  cpp: "#3b82f6",
  "c++": "#3b82f6",
  csharp: "#9b4f96",
  "c#": "#9b4f96",
  dotnet: "#9b4f96",
  zig: "#f7a41d",
  elixir: "#a855f7",
  pascal: "#e3b341",
  sql: "#60a5fa",
  postgres: "#60a5fa",
  postgresql: "#60a5fa",
  sqlite: "#38bdf8",

  node: "#5fa04e",
  nodejs: "#5fa04e",
  deno: "#22c55e",
  bun: "#f472b6",
  vite: "#a855f7",
  pnpm: "#f69220",
  npm: "#cb3837",
  git: "#f05032",
  vscode: "#007acc",
  vim: "#57a143",
  nvim: "#57a143",
  neovim: "#57a143",
  graphql: "#e10098",
  redis: "#ef4444",
  mongo: "#47a248",
  mongodb: "#47a248",
  discord: "#5865f2",
  discordjs: "#5865f2",
  figma: "#a259ff",
  fastapi: "#14b8a6",
  django: "#22c55e",
  nest: "#e0234e",
  nestjs: "#e0234e",
  spring: "#6db33f",
  springboot: "#6db33f",
  android: "#3ddc84",

  ai: "#c084fc",
  ia: "#c084fc",
  llm: "#c084fc",
  webllm: "#c084fc",
  ml: "#c084fc",
  promptapi: "#60a5fa",
  opensource: "#22c55e",
  foss: "#22c55e",
  unlp: "#0ea5e9",
  robotscript: "#10b981",
  compiladores: "#a855f7",
  compilers: "#a855f7",
  compiler: "#a855f7",
  ast: "#a855f7",
  parser: "#a855f7",
  arquitectura: "#6366f1",
  architecture: "#6366f1",
  educacion: "#f59e0b",
  education: "#f59e0b",
}

export function getTagAccentColor(tag: string): string | undefined {
  const key = normalizeTagColorKey(tag)
  if (!key) return undefined
  return KNOWN_TAG_ACCENT_COLORS[key]
}
