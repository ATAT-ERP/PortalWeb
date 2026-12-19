<template>
  <div class="documents-page">
    <header class="documents-header">
      <div class="documents-header-icon" aria-hidden="true">
        <FileUp :size="24" />
      </div>
      <div class="documents-header-text">
        <h1>Documentos</h1>
        <p>Consultá y cargá documentos de la compañía activa.</p>
      </div>
      <button v-if="activeCompany" type="button" class="documents-upload-button" @click="openUpload">
        <Upload :size="18" aria-hidden="true" />
        <span>Subir documento</span>
      </button>
    </header>

    <section class="documents-card" aria-labelledby="documents-list-title">
      <h2 id="documents-list-title" class="documents-sr-only">Documentos cargados</h2>

      <div v-if="activeCompany" class="documents-toolbar">
        <div class="documents-search">
          <label for="documents-search" class="documents-sr-only">Buscar documentos</label>
          <Search class="documents-search-icon" :size="18" aria-hidden="true" />
          <input id="documents-search" v-model="searchQuery" type="search"
            placeholder="Buscar por nombre" @input="handleSearchInput"/>
        </div>
        <span v-if="!isLoadingDocuments && !listError" class="documents-count">
          {{ documents.length }} {{ documents.length === 1 ? 'resultado' : 'resultados' }}
        </span>
      </div>

      <div v-if="!activeCompany" class="documents-empty">
        <span class="documents-empty-icon" aria-hidden="true">
          <FolderOpen :size="26" />
        </span>
        <p class="documents-empty-title">Seleccioná una compañía para ver sus documentos.</p>
      </div>
      <p v-else-if="isLoadingDocuments" class="documents-list-state" role="status">Cargando documentos...</p>
      <p v-else-if="listError" class="documents-message documents-message-error" role="alert">{{ listError }}</p>
      <div v-else-if="documents.length === 0" class="documents-empty">
        <span class="documents-empty-icon" aria-hidden="true">
          <FolderOpen :size="26" />
        </span>
        <p class="documents-empty-title">
          {{ searchQuery ? 'No se encontraron documentos para la búsqueda.' : 'Todavía no hay documentos en esta compañía.' }}
        </p>
      </div>

      <template v-else>
        <p v-if="downloadError" class="documents-message documents-message-error" role="alert">{{ downloadError }}</p>

        <ul class="documents-grid">
          <li
            v-for="document in documents"
            :key="document.id"
            :class="['documents-file', `documents-file-${fileKind(document.mime_type).tone}`]"
          >
            <div class="documents-file-body">
              <div class="documents-file-head">
                <span class="documents-file-icon" aria-hidden="true">
                  <component :is="fileKind(document.mime_type).icon" :size="22" />
                </span>
                <div class="documents-file-text">
                  <h3 class="documents-file-title" :title="document.name || document.original_name">{{ document.name || document.original_name }}</h3>
                  <p v-if="document.name && document.original_name && document.original_name !== document.name" class="documents-file-original">{{ document.original_name }}</p>
                </div>
              </div>
              <p class="documents-file-meta">
                <span class="documents-type">{{ formatType(document.mime_type) }}</span>
                <span>{{ formatSize(document.size) }}</span>
                <span>{{ formatDate(document.created_at) }}</span>
              </p>
            </div>

            <div class="documents-file-actions">
              <button
                v-if="previewKind(document)"
                v-tooltip.top="'Vista previa'"
                type="button"
                class="documents-icon-button"
                :aria-label="`Vista previa de ${document.name || document.original_name}`"
                @click="openPreview(document)"
              >
                <Eye :size="18" aria-hidden="true" />
              </button>
              <button
                v-tooltip.top="downloadingDocumentId === document.id ? 'Descargando...' : 'Descargar'"
                type="button"
                class="documents-icon-button"
                :aria-label="`Descargar ${document.name || document.original_name}`"
                :aria-busy="downloadingDocumentId === document.id"
                :disabled="downloadingDocumentId === document.id"
                @click="handleDownload(document)"
              >
                <Download :size="18" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ul>
      </template>
    </section>

    <Dialog
      v-model:visible="uploadVisible"
      modal
      header="Subir nuevo documento"
      :style="{ width: 'min(30rem, 95vw)' }"
      :closable="!isUploading"
      :close-on-escape="!isUploading"
      @hide="resetUploadForm"
    >
      <form class="documents-form" @submit.prevent="handleSubmit" novalidate>
        <p :class="['documents-company', { 'documents-company-missing': !activeCompany }]">
          <Info class="documents-company-icon" :size="18" aria-hidden="true" />
          <span>
            Compañía activa: <strong>{{ activeCompany ? activeCompany.name : 'Seleccioná una compañía antes de subir un documento.' }}</strong>
          </span>
        </p>

        <div class="documents-field">
          <label for="document-file">Archivo *</label>
          <input
            id="document-file"
            ref="fileInput"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            :disabled="isUploading"
            @change="handleFileChange"
          />
          <span class="documents-hint">PDF, JPG, PNG, DOCX o XLSX. Máximo 6 MiB.</span>
          <span v-if="selectedFile" class="documents-file-name">{{ selectedFile.name }}</span>
        </div>

        <div class="documents-field">
          <label for="document-name">Nombre</label>
          <input
            id="document-name"
            v-model="name"
            type="text"
            placeholder="Opcional"
            :disabled="isUploading"
          />
        </div>

        <p v-if="errorMessage" class="documents-message documents-message-error" role="alert">{{ errorMessage }}</p>

        <button type="submit" class="documents-submit-button" :disabled="isUploading">
          <Upload :size="18" aria-hidden="true" />
          <span>{{ isUploading ? 'Subiendo...' : 'Subir documento' }}</span>
        </button>
      </form>
    </Dialog>

    <Dialog
      v-model:visible="previewVisible"
      class="documents-excel-dialog"
      modal
      :style="{ width: 'min(1000px, 95vw)', maxHeight: '90vh' }"
    >
      <template #header>
        <div class="documents-preview-dialog-header">
          <span :class="['documents-preview-dialog-icon', `documents-file-${previewAppearance.tone}`]" aria-hidden="true">
            <component :is="previewAppearance.icon" :size="21" />
          </span>
          <div>
            <strong>{{ previewDocument ? previewDocument.original_name : '' }}</strong>
            <span>{{ previewSubtitle }}</span>
          </div>
        </div>
      </template>
      <div v-if="previewDocument" class="documents-excel-preview">
        <template v-if="currentPreviewKind === 'sheet'">
          <p v-if="previewLoadingSheets" class="documents-preview-state" role="status">Cargando hojas...</p>
          <div v-else-if="previewSheetsError" class="documents-preview-error" role="alert">
            <p>{{ previewSheetsError }}</p>
            <button type="button" class="documents-download-button" @click="loadPreviewSheets(previewDocument, previewRequestId)">Reintentar</button>
          </div>
          <p v-else-if="!previewSheets.length" class="documents-preview-state">Este libro no contiene hojas para mostrar.</p>
          <div v-else class="documents-preview-content">
            <div class="documents-preview-toolbar">
              <label class="documents-preview-sheet-field" for="documents-preview-sheet">
                <span>Hoja</span>
                <Select
                  input-id="documents-preview-sheet"
                  v-model="selectedPreviewSheet"
                  :options="previewSheets"
                  :disabled="previewLoadingSheets"
                  @update:model-value="handlePreviewSheetChange"
                />
              </label>
              <p v-if="previewLoadingRows" class="documents-preview-count" role="status">Cargando filas...</p>
              <p v-else-if="!previewSheetError" class="documents-preview-count">{{ visiblePreviewRows.length }} de {{ previewRows.length }} filas</p>
            </div>

            <p v-if="previewSheetError" class="documents-preview-error" role="alert">
              {{ previewSheetError }}
              <button type="button" class="documents-download-button" @click="loadPreviewSheet(selectedPreviewSheet, previewRequestId)">Reintentar</button>
            </p>
            <template v-else-if="!previewLoadingRows">
              <div class="documents-preview-table-wrapper" tabindex="0" aria-label="Datos de la hoja seleccionada">
                <table class="documents-preview-table">
                  <caption class="documents-sr-only">Datos de {{ selectedPreviewSheet }}</caption>
                  <thead>
                    <tr>
                      <th class="documents-preview-row-number" scope="col">Fila</th>
                      <th v-for="columnIndex in previewColumnCount" :key="columnIndex" scope="col">{{ columnLabel(columnIndex - 1) }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, rowIndex) in visiblePreviewRows" :key="rowIndex">
                      <th class="documents-preview-row-number" scope="row">{{ rowIndex + 1 }}</th>
                      <td v-for="columnIndex in previewColumnCount" :key="columnIndex" :class="{ 'is-number': typeof row[columnIndex - 1] === 'number' }">
                        <span class="documents-preview-cell-value">{{ row[columnIndex - 1] ?? '' }}</span>
                      </td>
                    </tr>
                    <tr v-if="!previewRows.length"><td class="documents-preview-empty-cell" :colspan="previewColumnCount + 1">Esta hoja no tiene filas para mostrar.</td></tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>
        </template>

        <template v-else>
          <p v-if="previewMediaLoading" class="documents-preview-state" role="status">Cargando vista previa...</p>
          <div v-else-if="previewMediaError" class="documents-preview-error" role="alert">
            <p>{{ previewMediaError }}</p>
            <button type="button" class="documents-download-button" @click="retryPreviewMedia">Reintentar</button>
          </div>
          <iframe
            v-else-if="previewMediaUrl && currentPreviewKind === 'pdf'"
            class="documents-preview-frame"
            :src="previewMediaUrl"
            :title="`Vista previa de ${previewDocument.original_name}`"
          ></iframe>
          <div v-else-if="previewMediaUrl" class="documents-preview-image-wrapper">
            <img class="documents-preview-image" :src="previewMediaUrl" :alt="previewDocument.name || previewDocument.original_name" />
          </div>
        </template>
      </div>
    </Dialog>

    <BackLink to="/home" label="Volver a Inicio" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BackLink from '../../components/BackLink.vue'
import { Download, Eye, FileImage, FileSpreadsheet, FileText, FileType, FileUp, FolderOpen, Info, Search, Upload } from '@lucide/vue'
import Dialog from 'primevue/dialog'
import Select from 'primevue/select'
import Tooltip from 'primevue/tooltip'
import { downloadDocument, getDocumentBlob, getDocumentSheet, getDocumentSheets, getDocuments, uploadDocument } from '../../services/document.service'
import { clearSession } from '../../services/session.service'
import { activeCompany } from '../../stores/company.store'
import { showSaved } from '../../stores/saveConfirmation.store'
import '../../assets/css/DocumentsPage.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

const MAX_FILE_SIZE = 6 * 1024 * 1024
const PREVIEW_ROW_LIMIT = 100

const MIME_LABELS = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX'
}

// Ícono y tono de color por tipo de archivo
const FILE_KINDS = {
  'application/pdf': { tone: 'pdf', icon: FileText },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { tone: 'doc', icon: FileType },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': { tone: 'sheet', icon: FileSpreadsheet },
  'image/jpeg': { tone: 'image', icon: FileImage },
  'image/png': { tone: 'image', icon: FileImage }
}
const DEFAULT_FILE_KIND = { tone: 'other', icon: FileText }

// Formatos con vista previa: los XLSX se detectan por extensión y el resto por tipo MIME
const PREVIEW_MIME_KINDS = {
  'application/pdf': 'pdf',
  'image/jpeg': 'image',
  'image/png': 'image'
}
const PREVIEW_SUBTITLES = {
  sheet: 'Vista previa de Excel',
  pdf: 'Vista previa de PDF',
  image: 'Vista previa de imagen'
}

const router = useRouter()
const fileInput = ref(null)
const selectedFile = ref(null)
const name = ref('')
const isUploading = ref(false)
const uploadVisible = ref(false)
const errorMessage = ref('')
const downloadError = ref('')
const documents = ref([])
const isLoadingDocuments = ref(false)
const listError = ref('')
const downloadingDocumentId = ref(null)
const previewVisible = ref(false)
const previewDocument = ref(null)
const previewSheets = ref([])
const selectedPreviewSheet = ref(null)
const previewRows = ref([])
const previewLoadingSheets = ref(false)
const previewLoadingRows = ref(false)
const previewSheetsError = ref('')
const previewSheetError = ref('')
const previewMediaUrl = ref('')
const previewMediaLoading = ref(false)
const previewMediaError = ref('')
const visiblePreviewRows = computed(() => previewRows.value.slice(0, PREVIEW_ROW_LIMIT))
const previewColumnCount = computed(() => previewRows.value.reduce((count, row) => Math.max(count, row.length), 0))
const currentPreviewKind = computed(() => (previewDocument.value ? previewKind(previewDocument.value) : null))
const previewAppearance = computed(() => (previewDocument.value ? fileKind(previewDocument.value.mime_type) : DEFAULT_FILE_KIND))
const previewSubtitle = computed(() => PREVIEW_SUBTITLES[currentPreviewKind.value] ?? '')
const searchQuery = ref('')
let documentLoadId = 0
let previewRequestId = 0
let previewSheetRequestId = 0
let searchTimeout

watch(activeCompany, () => {
  searchQuery.value = ''
  downloadError.value = ''
  uploadVisible.value = false
  window.clearTimeout(searchTimeout)
  loadDocuments()
}, { immediate: true })

watch(previewVisible, (visible) => {
  if (!visible) closePreview()
})

onBeforeUnmount(() => {
  ++previewRequestId
  revokePreviewMedia()
})

async function loadDocuments() {
  const loadId = ++documentLoadId
  documents.value = []
  listError.value = ''

  if (!activeCompany.value) {
    isLoadingDocuments.value = false
    return
  }

  isLoadingDocuments.value = true

  try {
    const result = await getDocuments(activeCompany.value.id, searchQuery.value.trim())
    if (loadId === documentLoadId) documents.value = result
  } catch (error) {
    if (loadId === documentLoadId) {
      if (handleUnauthorizedError(error)) return

      documents.value = []
      listError.value = error instanceof Error ? error.message : 'No se pudieron cargar los documentos. Intentá nuevamente.'
    }
  } finally {
    if (loadId === documentLoadId) isLoadingDocuments.value = false
  }
}

function handleSearchInput() {
  window.clearTimeout(searchTimeout)
  searchTimeout = window.setTimeout(loadDocuments, 300)
}

function openUpload() {
  errorMessage.value = ''
  uploadVisible.value = true
}

// Al cerrar el diálogo se descarta lo elegido: el input se desmonta y no debe quedar un archivo "fantasma"
function resetUploadForm() {
  selectedFile.value = null
  name.value = ''
  errorMessage.value = ''
}

function handleFileChange(event) {
  const file = event.target.files[0]
  errorMessage.value = ''

  if (file && file.size > MAX_FILE_SIZE) {
    selectedFile.value = null
    event.target.value = ''
    errorMessage.value = 'El archivo no puede superar los 6 MiB.'
    return
  }

  selectedFile.value = file
}

async function handleSubmit() {
  errorMessage.value = ''

  if (!activeCompany.value) {
    errorMessage.value = 'Seleccioná una compañía antes de subir un documento.'
    return
  }

  if (!selectedFile.value) {
    errorMessage.value = 'Seleccioná un archivo para continuar.'
    return
  }

  isUploading.value = true

  try {
    await uploadDocument({
      company_id: activeCompany.value.id,
      file: selectedFile.value,
      name: name.value.trim()
    })
    selectedFile.value = null
    fileInput.value.value = ''
    name.value = ''
    showSaved('Documento cargado correctamente.')
    uploadVisible.value = false
    await loadDocuments()
  } catch (error) {
    if (handleUnauthorizedError(error)) return

    errorMessage.value = error instanceof Error ? error.message : 'No se pudo cargar el documento. Intentá nuevamente.'
  } finally {
    isUploading.value = false
  }
}

async function handleDownload(document) {
  downloadError.value = ''
  downloadingDocumentId.value = document.id

  try {
    const result = await downloadDocument(document.id)
    const link = window.document.createElement('a')
    link.href = result.url
    window.document.body.append(link)
    link.click()
    link.remove()
  } catch (error) {
    if (handleUnauthorizedError(error)) return

    downloadError.value = error instanceof Error ? error.message : 'No se pudo descargar el documento. Intentá nuevamente.'
  } finally {
    downloadingDocumentId.value = null
  }
}

function isExcelDocument(document) {
  return document.original_name.toLowerCase().endsWith('.xlsx')
}

// Devuelve 'sheet', 'pdf' o 'image' si el documento admite vista previa; null en caso contrario
function previewKind(document) {
  if (isExcelDocument(document)) return 'sheet'
  return PREVIEW_MIME_KINDS[document.mime_type] ?? null
}

function openPreview(document) {
  const requestId = ++previewRequestId
  previewVisible.value = true
  previewDocument.value = document
  previewSheets.value = []
  selectedPreviewSheet.value = null
  previewRows.value = []
  previewSheetsError.value = ''
  previewSheetError.value = ''
  previewLoadingRows.value = false
  revokePreviewMedia()
  previewMediaError.value = ''
  previewMediaLoading.value = false

  if (previewKind(document) === 'sheet') loadPreviewSheets(document, requestId)
  else loadPreviewMedia(document, requestId)
}

async function loadPreviewMedia(document, requestId) {
  revokePreviewMedia()
  previewMediaError.value = ''
  previewMediaLoading.value = true

  try {
    const blob = await getDocumentBlob(document.id, document.mime_type)
    if (!isCurrentPreview(requestId, document.id)) return

    previewMediaUrl.value = URL.createObjectURL(blob)
  } catch (error) {
    if (!isCurrentPreview(requestId, document.id)) return
    if (handleUnauthorizedError(error)) return

    previewMediaError.value = error instanceof Error ? error.message : 'No se pudo cargar la vista previa.'
  } finally {
    if (isCurrentPreview(requestId, document.id)) previewMediaLoading.value = false
  }
}

function retryPreviewMedia() {
  if (previewDocument.value) loadPreviewMedia(previewDocument.value, previewRequestId)
}

// Libera la URL del blob para no retener el archivo en memoria
function revokePreviewMedia() {
  if (previewMediaUrl.value) URL.revokeObjectURL(previewMediaUrl.value)
  previewMediaUrl.value = ''
}

async function loadPreviewSheets(document, requestId) {
  ++previewSheetRequestId
  previewSheets.value = []
  selectedPreviewSheet.value = null
  previewRows.value = []
  previewSheetsError.value = ''
  previewSheetError.value = ''
  previewLoadingSheets.value = true
  previewLoadingRows.value = false

  try {
    const result = await getDocumentSheets(document.id)
    if (!isCurrentPreview(requestId, document.id)) return

    previewSheets.value = result.sheets
    previewLoadingSheets.value = false
    if (!result.sheets.length) return

    selectedPreviewSheet.value = result.sheets[0]
    await loadPreviewSheet(result.sheets[0], requestId)
  } catch (error) {
    if (!isCurrentPreview(requestId, document.id)) return
    if (handleUnauthorizedError(error)) return

    previewSheetsError.value = error instanceof Error ? error.message : 'No se pudieron cargar las hojas del archivo.'
  } finally {
    if (isCurrentPreview(requestId, document.id)) previewLoadingSheets.value = false
  }
}

function handlePreviewSheetChange(sheetName) {
  selectedPreviewSheet.value = sheetName
  loadPreviewSheet(sheetName, previewRequestId)
}

async function loadPreviewSheet(sheetName, requestId) {
  const document = previewDocument.value
  if (!document || !sheetName) return

  const sheetRequestId = ++previewSheetRequestId
  previewRows.value = []
  previewSheetError.value = ''
  previewLoadingRows.value = true

  try {
    const result = await getDocumentSheet(document.id, sheetName)
    if (!isCurrentPreview(requestId, document.id) || sheetRequestId !== previewSheetRequestId || selectedPreviewSheet.value !== sheetName) return

    previewRows.value = result.rows
  } catch (error) {
    if (!isCurrentPreview(requestId, document.id) || sheetRequestId !== previewSheetRequestId || selectedPreviewSheet.value !== sheetName) return
    if (handleUnauthorizedError(error)) return

    previewSheetError.value = error instanceof Error ? error.message : 'No se pudo leer la hoja seleccionada.'
  } finally {
    if (isCurrentPreview(requestId, document.id) && sheetRequestId === previewSheetRequestId) previewLoadingRows.value = false
  }
}

function isCurrentPreview(requestId, documentId) {
  return previewVisible.value && previewRequestId === requestId && previewDocument.value.id === documentId
}

function closePreview() {
  ++previewRequestId
  ++previewSheetRequestId
  previewDocument.value = null
  previewSheets.value = []
  selectedPreviewSheet.value = null
  previewRows.value = []
  previewLoadingSheets.value = false
  previewLoadingRows.value = false
  previewSheetsError.value = ''
  previewSheetError.value = ''
  revokePreviewMedia()
  previewMediaLoading.value = false
  previewMediaError.value = ''
}

function columnLabel(index) {
  let number = index + 1
  let label = ''

  while (number > 0) {
    const remainder = (number - 1) % 26
    label = String.fromCharCode(65 + remainder) + label
    number = Math.floor((number - 1) / 26)
  }

  return label
}

function handleUnauthorizedError(error) {
  if (error.status !== 401 || error.code !== 'NEX-USR-010') return false

  clearSession()
  router.push('/login')
  return true
}

function fileKind(mimeType) {
  return FILE_KINDS[mimeType] ?? DEFAULT_FILE_KIND
}

function formatType(mimeType) {
  return MIME_LABELS[mimeType] ?? mimeType
}

function formatSize(size) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value) {
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}
</script>