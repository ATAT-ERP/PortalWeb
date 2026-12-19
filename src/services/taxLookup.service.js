import { api } from './api'

/**
 * Consulta fiscal opcional autenticada. 
 * @version 1.0
 */
export function lookupTaxId(cuit) {
  return api.get(`tax-lookup/?cuit=${encodeURIComponent(cuit)}`, { auth: true })
}
