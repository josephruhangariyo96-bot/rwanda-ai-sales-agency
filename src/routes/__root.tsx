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
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Assistant } from "@/components/site/Assistant";
import { LanguageProvider } from "@/lib/i18n";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://rwanda-ai-sales-agency.vercel.app/#organization",
      name: "Rwanda AI Sales Agency",
      alternateName: ["Rwanda AI Agency", "AI Africa Business Hub"],
      url: "https://rwanda-ai-sales-agency.vercel.app/",
      description:
        "A Rwanda-based AI and digital business agency helping organizations with AI automation, chatbots, WhatsApp Business, digital marketing, content and online sales support.",
      areaServed: [
        { "@type": "Country", name: "Rwanda" },
        { "@type": "Continent", name: "Africa" },
        { "@type": "Place", name: "Worldwide" },
      ],
      knowsAbout: [
        "Artificial intelligence",
        "AI automation",
        "AI chatbots",
        "WhatsApp Business",
        "Digital marketing",
        "Content creation",
        "Online sales",
        "Business process automation",
        "Business promotion",
        "International digital marketing",
        "Merchant visibility and lead generation",
      ],
      knowsLanguage: ["English", "French", "Kinyarwanda"],
      subOrganization: {
        "@type": "Organization",
        name: "AI Africa Business Hub",
        description:
          "The business growth and merchant promotion programme of Rwanda AI Sales Agency.",
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://rwanda-ai-sales-agency.vercel.app/#website",
      url: "https://rwanda-ai-sales-agency.vercel.app/",
      name: "Rwanda AI Sales Agency",
      inLanguage: ["en", "fr", "rw"],
      publisher: { "@id": "https://rwanda-ai-sales-agency.vercel.app/#organization" },
    },
  ],
};

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-7xl font-bold">404</h1>
        <p className="mt-4">Page not found</p>
        <Link to="/" className="mt-6 inline-block">
          Go home
        </Link>
      </div>
    </div>
  );
}
function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1>This page didn't load</h1>
        <p>Something went wrong. Try again.</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <a href="/">Go home</a>
      </div>
    </div>
  );
}
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "AI & Digital Sales Setup | Rwanda AI Sales Agency" },
      {
        name: "description",
        content:
          "Owner-led WhatsApp Business, chatbot, digital marketing, content and workflow automation setup for businesses in Rwanda and internationally.",
      },
      { name: "theme-color", content: "#0d1630" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});
function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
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
  const router = useRouter();
  useEffect(() => {
    // The public site must remain usable when Supabase has not yet been connected
    // in Vercel. Accessing the lazy Supabase client without these build-time
    // public settings throws and sends the entire app to the root error screen.
    const supabaseConfigured = Boolean(
      import.meta.env["VITE_SUPABASE_URL"] && import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
    );
    if (!supabaseConfigured) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <a href="#main" className="sr-only focus:not-sr-only">
          Skip to content
        </a>
        <div className="flex min-h-screen flex-col">
          <Header />
          <main id="main" className="flex-1">
            <Outlet />
          </main>
          <Footer />
        </div>
        <Assistant />
        <Toaster />
      </LanguageProvider>
    </QueryClientProvider>
  );
}
