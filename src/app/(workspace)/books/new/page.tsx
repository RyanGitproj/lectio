import type { Metadata } from 'next';
import { listTemplates } from '@/core/services/templates.service';
import { PageHeader } from '@/components/ui/page-header';
import { NewBookForm } from './new-book-form';

export const metadata: Metadata = { title: 'Ajouter un livre · Lectio' };

export default async function NewBookPage() {
  const templates = await listTemplates();

  return (
    <div className="max-w-lg">
      <PageHeader
        backTo={{ href: '/', label: 'Bibliothèque' }}
        title="Ajouter un livre"
        subtitle="Le modèle de fiche détermine les champs que vous remplirez pour chaque unité."
      />
      <NewBookForm templates={templates} />
    </div>
  );
}
