import { apiFetch } from '../../shared/api/http'
import type { UltimaPosicion } from './types'

export function pedirSnapshot(): Promise<UltimaPosicion[]> {
  return apiFetch<UltimaPosicion[]>('/fleet/snapshot')
}
