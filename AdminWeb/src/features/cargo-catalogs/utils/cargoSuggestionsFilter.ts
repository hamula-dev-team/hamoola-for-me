import type {
  CargoCategoryDto,
  CargoItemSuggestionDto,
} from '../types/cargoCatalogs.types.ts';

export type SuggestionStatusFilter =
  | 'all'
  | 'activeQueue'
  | CargoItemSuggestionDto['status'];

const STATUS_PRIORITY: Record<CargoItemSuggestionDto['status'], number> = {
  Pending: 0,
  ReferredToSafety: 1,
  NeedsClarification: 2,
  Approved: 3,
  MatchedExisting: 4,
  Rejected: 5,
  Withdrawn: 6,
};

export function filterAndSortSuggestions(
  suggestions: readonly CargoItemSuggestionDto[],
  categories: readonly CargoCategoryDto[],
  statusFilter: SuggestionStatusFilter,
  searchQuery: string,
): CargoItemSuggestionDto[] {
  const catMap = new Map(categories.map((c) => [c.cargoCategoryId, c]));
  const q = searchQuery.trim().toLowerCase();

  return suggestions
    .filter((s) => {
      if (statusFilter === 'activeQueue') {
        if (s.status === 'Rejected' || s.status === 'Withdrawn') {
          return false;
        }
      } else if (statusFilter !== 'all' && s.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const cat = catMap.get(s.cargoCategoryId);
      const hay = [
        s.proposedName,
        s.shortDescription ?? '',
        cat?.nameAr ?? '',
        cat?.nameEn ?? '',
        s.adminResolutionNote ?? '',
        s.internalAdminNote ?? '',
        s.lastClarificationReply ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    })
    .slice()
    .sort((a, b) => {
      const pDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      if (b.occurrenceCount !== a.occurrenceCount) {
        return b.occurrenceCount - a.occurrenceCount;
      }
      return Date.parse(b.lastSeenAtUtc) - Date.parse(a.lastSeenAtUtc);
    });
}
