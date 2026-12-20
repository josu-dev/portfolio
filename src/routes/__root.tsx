import { TanStackDevtools } from "@tanstack/react-devtools"
import { HotkeysProvider } from "@tanstack/react-hotkeys"
import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
} from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"

import { StudioShell } from "@/components/StudioShell"
import { NotFoundPage, StudioErrorPage } from "@/components/StudioStatusPage"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AnalyticsProvider } from "@/integrations/posthog/provider"
import { tanStackQueryDevtools } from "@/integrations/tanstack-query/devtools"

import appCss from "../styles.css?url"

import type { QueryClient } from "@tanstack/react-query"

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: "Josu · Studio & El Mate de Josu",
      },
      {
        name: "description",
        content:
          "Minimalist studio portfolio powered by an on-device 3D AI companion — El Mate de Josu.",
      },
      {
        name: "theme-color",
        content: "#08090b",
      },
      {
        name: "apple-mobile-web-app-title",
        content: "Josu",
      },
    ],
    links: [
      {
        rel: "icon",
        href: "/favicon.ico",
        sizes: "48x48",
      },
      {
        rel: "icon",
        href: "/icons/favicon-16x16.png",
        type: "image/png",
        sizes: "16x16",
      },
      {
        rel: "icon",
        href: "/icons/favicon-32x32.png",
        type: "image/png",
        sizes: "32x32",
      },
      {
        rel: "icon",
        href: "/favicon.svg",
        type: "image/svg+xml",
      },
      {
        rel: "apple-touch-icon",
        href: "/apple-touch-icon.png",
        sizes: "180x180",
      },
      {
        rel: "manifest",
        href: "/site.webmanifest",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  component: StudioShell,
  notFoundComponent: NotFoundPage,
  errorComponent: StudioErrorPage,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="bg-background text-foreground antialiased selection:bg-white/15 selection:text-foreground">
        <AnalyticsProvider>
          <HotkeysProvider>
            <TooltipProvider delayDuration={250}>{children}</TooltipProvider>
          </HotkeysProvider>
        </AnalyticsProvider>
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
            tanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
