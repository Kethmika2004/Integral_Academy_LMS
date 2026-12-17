import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { DemoProvider } from "@/lib/demo";
import { PrefsProvider, type Lang, type Theme } from "../lib/prefs";
import { Toaster } from "../components/ui/sonner";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

const readInitialPrefs = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const req = getRequest();
    const cookie = req?.headers.get("cookie") || "";
    const langMatch = cookie.match(/(?:^|;\s*)ia_lang=(en|si)(?:;|$)/);
    const themeMatch = cookie.match(/(?:^|;\s*)ia_theme=(light|dark)(?:;|$)/);
    return {
      lang: (langMatch?.[1] === "si" ? "si" : "en") as Lang,
      theme: (themeMatch?.[1] === "dark" ? "dark" : "light") as Theme,
    };
  } catch {
    return { lang: "en" as Lang, theme: "light" as Theme };
  }
});

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async () => await readInitialPrefs(),
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Integral Academy · Learn Maths with Passion" },
      { name: "description", content: "A/L Combined Mathematics classes in Sri Lanka with results, papers, a student feed and an AI tutor." },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "Integral Academy · Learn Maths with Passion" },
      { property: "og:description", content: "A/L Combined Mathematics classes in Sri Lanka with results, papers, a student feed and an AI tutor." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#010528" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  const data = Route.useLoaderData();
  const initialLang = data?.lang === "si" ? "si" : "en";
  const initialTheme = data?.theme === "dark" ? "dark" : "light";
  return (
    <html lang={initialLang} className={initialTheme === "dark" ? "dark" : undefined} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var d=document.documentElement,m=localStorage.getItem('ia-theme-mode'),t=localStorage.getItem('ia-theme'),l=localStorage.getItem('ia-lang'),rm=localStorage.getItem('ia-reduce-motion'),ds=localStorage.getItem('ia-data-saver'),dn=localStorage.getItem('ia-density');var resolved=m==='system'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):(m==='dark'||m==='light'?m:(t==='dark'||t==='light'?t:''));if(resolved==='dark'||resolved==='light'){d.classList.toggle('dark',resolved==='dark');document.cookie='ia_theme='+resolved+'; path=/; max-age=31536000; SameSite=Lax';}if(l==='en'||l==='si'){d.lang=l;document.cookie='ia_lang='+l+'; path=/; max-age=31536000; SameSite=Lax';}if(rm==='1')d.dataset.reduceMotion='true';if(ds==='1')d.dataset.dataSaver='true';if(dn==='compact'||dn==='comfortable')d.dataset.density=dn;}catch(e){}",
          }}
        />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const data = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <PrefsProvider initialLang={data?.lang ?? "en"} initialTheme={data?.theme ?? "light"}>
        <DemoProvider><Outlet /></DemoProvider>
        <Toaster position="top-center" />
      </PrefsProvider>
    </QueryClientProvider>
  );
}
