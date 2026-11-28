import type { EntityKind } from '../../dashboard/types/dashboard.types'

const SELECTED_ENTITY_KEY = 'hamoola_auth_selected_entity_type'

export function parseEntityKindParam(value?: string | null): EntityKind | null {
  if (value === 'TransportCompany') return 'TransportCompany'
  if (value === 'TransportOffice') return 'TransportOffice'
  return null
}

export function getInitialSelectedEntityKind(searchString: string): EntityKind {
  const params = new URLSearchParams(searchString)
  const fromQuery = parseEntityKindParam(params.get('type'))
  if (fromQuery) {
    saveSelectedEntityKind(fromQuery)
    return fromQuery
  }

  try {
    const stored = parseEntityKindParam(sessionStorage.getItem(SELECTED_ENTITY_KEY))
    if (stored) return stored
  } catch {
    // Ignore storage errors
  }

  return 'TransportOffice'
}

export function saveSelectedEntityKind(kind: EntityKind): void {
  try {
    sessionStorage.setItem(SELECTED_ENTITY_KEY, kind)
  } catch {
    // Ignore storage errors
  }
}

export function buildAuthRouteWithEntity(path: string, kind: EntityKind): string {
  return `${path}?type=${kind}`
}
