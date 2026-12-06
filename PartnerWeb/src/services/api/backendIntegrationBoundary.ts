/**
 * Future Backend API Integration Boundary.
 *
 * Per approved scope & docs (SCOPE-SHIFT-01):
 * No Backend endpoints, HTTP routes, or Backend Request/Response contracts are invented
 * here before official Backend contracts are delivered. UI stages consume interfaces in
 * `src/services/contracts/` backed by `src/services/mock/` adapters.
 */
export const API_INTEGRATION_STATUS = {
  mode: 'mock-frontend-stage',
  backendContractsReady: false,
} as const
