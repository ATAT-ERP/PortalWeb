import { api } from './api'

/**
 * Carga un documento para una compañía.
 *
 * @param {Object} data Datos del documento según el contrato de NexusBack.
 * @returns {Promise<Object>} Documento creado por NexusBack.
 * @version 1.0
 * @author Agustin
 */
export function uploadDocument({ company_id, file, category_id, name }) {
  const formData = new FormData()
  formData.append('company_id', company_id)
  formData.append('file', file)

  if (category_id) formData.append('category_id', category_id)
  if (name) formData.append('name', name)

  return api.post('/cloud/files/', formData, { auth: true })
}

/**
 * Obtiene los documentos de una compañía.
 *
 * @param {string} companyId Identificador UUID de la compañía.
 * @param {string} query Texto opcional para buscar por nombre.
 * @returns {Promise<Array>} Documentos devueltos por NexusBack.
 * @version 1.0
 * @author Agustin
 */
export function getDocuments(companyId, query = '') {
  const search = query ? `&q=${encodeURIComponent(query)}` : ''
  return api.get(`/cloud/files/?company_id=${encodeURIComponent(companyId)}${search}`, { auth: true })
}

/**
 * Solicita la URL firmada para descargar un documento.
 *
 * @param {string} id Identificador UUID del documento.
 * @returns {Promise<Object>} URL firmada devuelta por NexusBack.
 * @version 1.0
 * @author Agustin
 */
export function downloadDocument(id) {
  return api.get(`/cloud/files/${id}/download/`, { auth: true })
}

/**
 * Obtiene los nombres de hojas de un archivo XLSX.
 *
 * @param {string} id Identificador UUID del documento.
 * @returns {Promise<{sheets: string[]}>} Hojas devueltas por NexusBack.
 */
export function getDocumentSheets(id) {
  return api.get(`/cloud/files/${id}/sheets/`, { auth: true })
}

/**
 * Obtiene las filas de una hoja de un archivo XLSX.
 *
 * @param {string} id Identificador UUID del documento.
 * @param {string} sheetName Nombre de la hoja.
 * @returns {Promise<{name: string, rows: unknown[][]}>} Filas devueltas por NexusBack.
 */
export function getDocumentSheet(id, sheetName) {
  return api.get(`/cloud/files/${id}/sheets/${encodeURIComponent(sheetName)}/`, { auth: true })
}

/**
 * Lee el contenido de un documento para mostrarlo en pantalla sin descargarlo.
 * Pide la URL firmada a NexusBack y la lee directamente: api.js antepone la URL
 * base y adjunta el token de la sesión, que no debe enviarse a Supabase Storage.
 * El contenido se envuelve con el tipo MIME conocido para que el navegador lo
 * interprete bien aunque Storage lo sirva como adjunto.
 *
 * @param {string} id Identificador UUID del documento.
 * @param {string} mimeType Tipo MIME informado por NexusBack.
 * @returns {Promise<Blob>} Contenido del documento.
 * @version 1.0
 * @author Thiago
 */
export async function getDocumentBlob(id, mimeType) {
  const { url } = await downloadDocument(id)

  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error()
    return new Blob([await response.blob()], { type: mimeType })
  } catch {
    throw new Error('No se pudo leer el archivo. Intentá nuevamente.')
  }
}