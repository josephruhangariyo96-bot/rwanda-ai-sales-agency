import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type EditionContentBlock = {
  type: "text";
  body: string;
};

type PublishedEdition = {
  id: string;
  edition_date: string;
  language: string;
  title: string;
  summary: string | null;
  content: EditionContentBlock[];
};

export function PublishedEditions() {
  // Public RLS exposes published editions only; drafts remain private to Admin.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;
  const query = useQuery({
    queryKey: ["daily-morning-published-editions"],
    queryFn: async () => {
      const { data, error } = await db
        .from("daily_morning_editions")
        .select("id, edition_date, language, title, summary, content")
        .eq("status", "published")
        .order("edition_date", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as PublishedEdition[];
    },
    staleTime: 60_000,
  });

  if (query.isPending) {
    return (
      <p className="text-sm text-muted-foreground">
        Turimo kureba editions zatangajwe…
      </p>
    );
  }
  if (query.isError || !query.data?.length) return null;

  return (
    <section className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
          Official editions
        </p>
        <h2 className="mt-1 text-2xl font-bold">
          Rwanda Daily Morning — editions zatangajwe
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {query.data.map((edition) => (
          <article
            key={edition.id}
            className="rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{edition.edition_date}</span>
              <span>·</span>
              <span>{edition.language.toUpperCase()}</span>
            </div>
            <h3 className="mt-2 font-semibold">{edition.title}</h3>
            {edition.summary ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {edition.summary}
              </p>
            ) : null}
            {edition.content.map((block, index) => (
              <p
                key={`${block.type}-${index}`}
                className="mt-3 whitespace-pre-wrap text-sm leading-6"
              >
                {block.body}
              </p>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
