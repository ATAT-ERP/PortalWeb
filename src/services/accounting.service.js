import { api } from './api'

/**
 * Consulta el plan de cuentas de una compañía.
 * @version 1.0
 * @author Thiago
 */
export function getAccounts(companyId) {
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/accounts/`, { auth: true })
}

/**
 * Crea una cuenta contable en una compañía.
 * @version 1.0
 * @author Thiago
 */
export function createAccount(companyId, data) {
  return api.post(`/accounting/companies/${encodeURIComponent(companyId)}/accounts/`, data, { auth: true })
}

/**
 * Actualiza parcialmente una cuenta contable.
 * @version 1.0
 * @author Thiago
 */
export function updateAccount(companyId, accountId, data) {
  return api.patch(`/accounting/companies/${encodeURIComponent(companyId)}/accounts/${encodeURIComponent(accountId)}/`, data, { auth: true })
}

/**
 * Consulta los asientos contables de una compañía con filtros opcionales.
 * @version 1.0
 * @author Thiago
 */
export function getJournalEntries(companyId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/${query ? `?${query}` : ''}`, { auth: true })
}

/**
 * Consulta el detalle de un asiento con sus movimientos.
 * @version 1.0
 * @author Thiago
 */
export function getJournalEntry(companyId, entryId) {
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/${encodeURIComponent(entryId)}/`, { auth: true })
}

/**
 * Crea un borrador manual con sus movimientos. 
 * @version 1.0
 * @author Agustin
 * */
export function createJournalEntry(companyId, data) {
  return api.post(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/`, data, { auth: true })
}

/**
 * Previsualiza movimientos de un asiento desde un archivo Excel.
 * @version 1.0
 * @author Antonio
 */
export function previewJournalEntry(companyId, file) {
  const formData = new FormData()
  formData.append('file', file)
  return api.post(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/import/preview/`, formData, { auth: true })
}

/** Importa un archivo Excel y crea un borrador en NexusBack. */
export function importJournalEntry(companyId, data) {
  const formData = new FormData()
  formData.append('file', data.file)
  formData.append('accounting_date', data.accounting_date)
  formData.append('description', data.description)
  return api.post(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/import/`, formData, { auth: true })
}

/** Descarga la plantilla oficial de movimientos de la compañía. */
export function getJournalEntryTemplate(companyId) {
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/template/`, { auth: true, responseType: 'blob' })
}

/** 
 * Consulta los borradores de una compañía. * 
 * @version 1.0
 * @author Agustin 
 * */
export function getJournalEntryDrafts(companyId) {
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/drafts/`, { auth: true })
}

/** 
 * Consulta el detalle de un borrador. 
 * @version 1.0
 * @author Agustin
 * */
export function getJournalEntryDraft(companyId, entryId) {
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/drafts/${encodeURIComponent(entryId)}/`, { auth: true })
}

/**
 * Publica un asiento en borrador.
 * @version 1.0
 * @author Thiago
 */
export function publishJournalEntry(companyId, entryId) {
  return api.post(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/${encodeURIComponent(entryId)}/publish/`, undefined, { auth: true })
}

/**
 * Revierte un asiento publicado generando el asiento espejo.
 * @version 1.0
 * @author Thiago
 */
export function reverseJournalEntry(companyId, entryId) {
  return api.post(`/accounting/companies/${encodeURIComponent(companyId)}/journal-entries/${encodeURIComponent(entryId)}/reverse/`, undefined, { auth: true })
}

/**
 * Consulta el Libro Diario de una compañía con filtros de fecha opcionales.
 * @version 1.0
 * @author Uziel
 */
export function getDailyJournal(companyId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/reports/daily-journal/${query ? `?${query}` : ''}`, { auth: true })
}

/**
 * Consulta el Libro Mayor de una cuenta con filtros de fecha opcionales.
 * @version 1.0
 * @author Uziel
 */
export function getGeneralLedger(companyId, accountId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/reports/general-ledger/${encodeURIComponent(accountId)}/${query ? `?${query}` : ''}`, { auth: true })
}

/**
 * Consulta el balance de Sumas y Saldos de una compañía con filtros de fecha opcionales.
 * @version 1.0
 * @author Uziel
 */
export function getTrialBalance(companyId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/reports/trial-balance/${query ? `?${query}` : ''}`, { auth: true })
}

/**
 * Descarga el Libro Diario en CSV con filtros de fecha opcionales.
 * @version 1.0
 * @author Uziel
 */
export function exportDailyJournal(companyId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/reports/daily-journal/export/${query ? `?${query}` : ''}`, { auth: true, responseType: 'blob' })
}

/**
 * Descarga el Libro Mayor de una cuenta en CSV con filtros de fecha opcionales.
 * @version 1.0
 * @author Uziel
 */
export function exportGeneralLedger(companyId, accountId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/reports/general-ledger/${encodeURIComponent(accountId)}/export/${query ? `?${query}` : ''}`, { auth: true, responseType: 'blob' })
}

/**
 * Descarga el balance de Sumas y Saldos en CSV con filtros de fecha opcionales.
 * @version 1.0
 * @author Uziel
 */
export function exportTrialBalance(companyId, filters = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== '' && value !== null) params.set(key, value)
  }
  const query = params.toString()
  return api.get(`/accounting/companies/${encodeURIComponent(companyId)}/reports/trial-balance/export/${query ? `?${query}` : ''}`, { auth: true, responseType: 'blob' })
}
