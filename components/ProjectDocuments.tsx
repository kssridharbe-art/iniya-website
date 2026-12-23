import { PROJECT_DOCUMENTS } from "@/lib/project-documents";

export function ProjectDocuments({ projectId }: { projectId: string }) {
  const docs = PROJECT_DOCUMENTS[projectId] ?? [];
  if (docs.length === 0) return null;

  const pos = docs.filter((d) => d.kind === "PO");
  const invoices = docs.filter((d) => d.kind === "Invoice");

  return (
    <section className="rounded-2xl border border-[#1b2637] bg-[#0b1220] p-4">
      <h3 className="mb-1 text-sm font-bold text-white">Documents</h3>
      <p className="mb-3 text-[11px] text-slate-500">
        Purchase orders and raised invoices. Tap to open or download.
      </p>

      {[
        ["Purchase orders", pos],
        ["Invoices raised", invoices],
      ].map(([title, list]) => {
        const rows = list as typeof docs;
        if (rows.length === 0) return null;
        return (
          <div key={title as string} className="mb-3 last:mb-0">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {title as string} · {rows.length}
            </p>
            {rows.map((d) => (
              <a
                key={d.href}
                href={d.href}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="flex items-start justify-between gap-3 border-b border-[#1b2637] py-2 text-xs last:border-0 hover:bg-white/5"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-200">
                    {d.label}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">{d.meta}</p>
                </div>
                <span className="shrink-0 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  PDF
                </span>
              </a>
            ))}
          </div>
        );
      })}
    </section>
  );
}
