import 'server-only';
import * as searchRepo from '@/data/repositories/search.repo';
import type { SearchHit } from '@/data/repositories/search.repo';

export interface SearchResults {
  readonly query: string;
  readonly hits: readonly SearchHit[];
  readonly groupedByBook: ReadonlyMap<string, readonly SearchHit[]>;
}

const MIN_QUERY_LENGTH = 2;

export async function searchNotes(rawQuery: string): Promise<SearchResults> {
  const query = rawQuery.trim();

  if (query.length < MIN_QUERY_LENGTH) {
    return { query, hits: [], groupedByBook: new Map() };
  }

  const hits = await searchRepo.search(query);

  // Regrouper par livre rend visible ce que la recherche apporte vraiment :
  // le même thème traité par plusieurs auteurs.
  const grouped = new Map<string, SearchHit[]>();
  for (const hit of hits) {
    const list = grouped.get(hit.bookTitle) ?? [];
    list.push(hit);
    grouped.set(hit.bookTitle, list);
  }

  return { query, hits, groupedByBook: grouped };
}
