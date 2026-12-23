import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type ContactQuery, type RecordQuery } from './api';

export function useDashboard(year: number | null) {
  return useQuery({
    queryKey: ['dashboard', year ?? 'default'],
    queryFn: () => api.dashboard(year ?? undefined),
    placeholderData: keepPreviousData,
  });
}

export function useReciprocity() {
  return useQuery({
    queryKey: ['reciprocity'],
    queryFn: api.reciprocity,
  });
}

export function useContacts(query: ContactQuery = {}) {
  return useQuery({
    queryKey: ['contacts', query.q ?? '', query.relation ?? 'all'],
    queryFn: () => api.contacts(query),
    placeholderData: keepPreviousData,
  });
}

export function useContactDetail(id: number | null) {
  return useQuery({
    queryKey: ['contact', id],
    queryFn: () => api.contact(id as number),
    enabled: id !== null,
  });
}

export function useRecords(query: RecordQuery) {
  return useQuery({
    queryKey: ['records', query.page, query.pageSize, query.direction ?? 'all', query.year ?? 'all', query.q ?? ''],
    queryFn: () => api.records(query),
    placeholderData: keepPreviousData,
  });
}
