import type { Metadata } from 'next';
import { listTemplates } from '@/core/services/templates.service';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = { title: 'Modèles de fiche · Lectio' };

/**
 * Les modèles rendent l'application indépendante des quatre livres de départ.
 * Cette page les expose en lecture : l'édition passe par le SQL tant qu'un
 * besoin réel de réorganisation ne s'est pas manifesté.
 */
export default async function TemplatesPage() {
  const templates = await listTemplates();

  return (
    <>
      <PageHeader
        title="Modèles de fiche"
        subtitle="Chaque livre suit un modèle. Il décide des champs que vous remplissez."
      />

      <div className="flex flex-col gap-8">
        {templates.map((template) => (
          <section key={template.id}>
            <h2 className="font-serif text-lg text-paper-50">{template.name}</h2>
            {template.description && (
              <p className="mt-0.5 text-sm text-paper-400">{template.description}</p>
            )}

            <ol className="mt-3 divide-y divide-ink-800 border-y border-ink-800">
              {template.fields.map((field) => (
                <li key={field.key} className="flex items-baseline gap-3 py-2.5">
                  <span className="w-5 shrink-0 text-right text-xs text-paper-600 tabular-nums">
                    {field.position + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-paper-200">
                      {field.label}
                      {field.isSummary && (
                        <span className="ml-2 text-[10px] uppercase tracking-wider text-patina-400">
                          synthèse
                        </span>
                      )}
                    </p>
                    {field.hint && (
                      <p className="mt-0.5 text-xs text-paper-600">{field.hint}</p>
                    )}
                  </div>
                  <code className="shrink-0 text-[11px] text-paper-600">{field.key}</code>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
