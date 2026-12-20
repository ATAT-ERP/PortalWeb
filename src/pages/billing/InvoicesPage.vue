<template>
  <div class="invoices-page">
    <header class="invoices-header">
      <span class="invoices-header-icon" aria-hidden="true"><FileText :size="24" /></span>
      <div><h1>Comprobantes</h1><p>Consultá las facturas y notas de crédito de la compañía activa.</p></div>
    </header>

    <section class="invoices-card" aria-labelledby="invoices-title">
      <h2 id="invoices-title">Historial de comprobantes</h2>
      <p v-if="!activeCompany" class="invoices-state">Seleccioná una compañía para ver sus comprobantes.</p>
      <template v-else>
        <div class="invoices-searchbar">
          <form class="invoices-search-form" role="search" @submit.prevent="applyQuickSearch">
            <label class="invoices-search-field">
              <span class="invoices-sr-only">Buscar por receptor o número de comprobante</span>
              <Search class="invoices-search-icon" :size="16" aria-hidden="true" />
              <InputText
                v-model="quickInput"
                class="invoices-search-input"
                type="search"
                placeholder="Buscar por receptor o número"
                aria-label="Buscar por receptor o número de comprobante"
                @keydown.esc.prevent="clearQuickInput"
              />
              <button v-if="quickInput" type="button" class="invoices-search-clear" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" @click="clearQuickInput">
                <Eraser :size="15" aria-hidden="true" />
              </button>
            </label>
            <Button type="submit" class="invoices-icon-btn invoices-icon-btn-primary" aria-label="Buscar" v-tooltip.bottom="'Buscar'" :loading="loadingInvoices" :disabled="loadingInvoices">
              <Search :size="17" aria-hidden="true" />
            </Button>
            <Button type="button" class="invoices-icon-btn" severity="secondary" outlined aria-label="Filtros avanzados" v-tooltip.bottom="'Filtros avanzados'" @click="openFilters">
              <SlidersHorizontal :size="17" aria-hidden="true" />
            </Button>
            <Button type="button" class="invoices-icon-btn invoices-icon-btn-danger-hover" severity="secondary" outlined aria-label="Limpiar filtros" v-tooltip.bottom="'Limpiar filtros'" @click="clearAllFilters">
              <Eraser :size="17" aria-hidden="true" />
            </Button>
          </form>

          <div class="invoices-status-row">
            <label class="invoices-status-label" for="invoice-status-filter">Estado</label>
            <Select
              input-id="invoice-status-filter"
              v-model="applied.status"
              class="invoices-status-select"
              :options="statuses"
              option-label="label"
              option-value="value"
              placeholder="Todos los estados"
              show-clear
              aria-label="Filtrar por estado"
              panel-class="invoices-select-panel"
              @update:modelValue="onStatusChange"
            />
          </div>
        </div>

        <div v-if="filterChips.length" class="invoices-chips" aria-label="Filtros aplicados">
          <button v-for="chip in filterChips" :key="chip.key" type="button" class="invoices-chip" :aria-label="`Quitar filtro ${chip.label}`" :title="`Quitar filtro ${chip.label}`" @click="removeChip(chip.key)">
            <span class="invoices-chip-label">{{ chip.label }}</span>
            <X :size="14" aria-hidden="true" />
          </button>
        </div>

        <p v-if="pointsError" class="invoices-error" role="alert">{{ pointsError }} <button type="button" class="invoices-retry" @click="loadPoints">Reintentar</button></p>
        <p class="invoices-state invoices-state-hint">Ordenados por fecha de creación, del más reciente al más antiguo. Los filtros de fecha usan la fecha de emisión.</p>
        <p v-if="loadingInvoices" class="invoices-state" role="status">Cargando comprobantes...</p>
        <p v-else-if="listError" class="invoices-error" role="alert">{{ listError }}</p>
        <div v-else class="invoices-table-wrap">
          <DataTable :value="invoices" data-key="key" paginator :rows="rows" :first="first" :rows-per-page-options="[10, 25, 50]" scrollable scroll-height="flex" @page="onPage">
            <template #empty>No se encontraron comprobantes.</template>
            <Column header="Tipo"><template #body="{ data }"><Tag severity="secondary" :value="data.kind === 'invoice' ? data.record.invoice_type_display : creditTypeLabels[data.record.credit_note_type]" /></template></Column>
            <Column header="Número"><template #body="{ data }">{{ data.kind === 'invoice' ? (data.record.formatted_number ?? 'Sin número') : (data.record.number === null ? 'Sin número' : `${pointNumber(data.record.point_of_sale)} - ${data.record.number}`) }}</template></Column>
            <Column header="Fecha de emisión"><template #body="{ data }">{{ formatDate(data.record.issue_date) }}</template></Column>
            <Column header="Receptor"><template #body="{ data }">{{ data.record.receiver_name ?? '—' }}</template></Column>
            <Column header="Estado"><template #body="{ data }"><Tag :severity="statusSeverity[data.record.status]" :value="statusLabels[data.record.status]" /></template></Column>
            <Column header="Total"><template #body="{ data }">{{ data.record.total }}</template></Column>
            <Column header="Detalle"><template #body="{ data }"><Button type="button" class="invoices-view-btn" size="small" severity="secondary" outlined aria-label="Ver detalle" v-tooltip.top="'Ver detalle'" @click="openInvoice(data)"><template #icon><Eye :size="16" aria-hidden="true" /></template></Button></template></Column>
          </DataTable>
        </div>
      </template>
    </section>

    <Dialog v-model:visible="filtersVisible" modal :draggable="false" :style="{ width: 'min(860px, 96vw)' }" @hide="onFiltersHide">
      <template #header>
        <div class="invoices-modal-header">
          <span class="invoices-modal-header-icon" aria-hidden="true"><SlidersHorizontal :size="18" /></span>
          <div>
            <p class="invoices-modal-title">Filtros avanzados</p>
            <p class="invoices-modal-subtitle">Acotá la búsqueda de comprobantes.</p>
          </div>
        </div>
      </template>
      <form class="invoices-modal-form" @submit.prevent="applyModalFilters">
        <div class="invoices-modal-grid">
          <label class="invoices-modal-field">
            <span>Tipo de documento</span>
            <Select v-model="draft.documentKind" :options="documentKinds" option-label="label" option-value="value" @change="onDraftDocumentKindChange" />
          </label>
          <label class="invoices-modal-field">
            <span>Receptor</span>
            <InputText v-model="draft.receiver" placeholder="Nombre o documento" />
          </label>
          <label class="invoices-modal-field">
            <span>Número</span>
            <InputText v-model="draft.number" :placeholder="draft.documentKind === 'invoice' ? '00001-00000015' : 'Correlativo'" />
          </label>
          <label class="invoices-modal-field">
            <span>Tipo de comprobante</span>
            <Select v-model="draft.invoice_type" :options="draftTypeOptions" option-label="label" option-value="value" placeholder="Todos" show-clear />
          </label>
          <label v-if="draft.documentKind === 'invoice'" class="invoices-modal-field">
            <span>Punto de venta</span>
            <Select v-model="draft.point_of_sale" :options="pointsOfSale" option-label="number" option-value="id" placeholder="Todos" show-clear :disabled="loadingPoints || !!pointsError" />
          </label>
        </div>

        <div class="invoices-period">
          <p class="invoices-period-title">Período de emisión</p>
          <div class="invoices-period-grid">
            <label class="invoices-modal-field">
              <span>Desde</span>
              <input v-model="draft.issue_date_from" class="invoices-date-input" type="date" :max="draft.issue_date_to || undefined" aria-label="Fecha de emisión desde" />
            </label>
            <label class="invoices-modal-field">
              <span>Hasta</span>
              <input v-model="draft.issue_date_to" class="invoices-date-input" type="date" :min="draft.issue_date_from || undefined" aria-label="Fecha de emisión hasta" />
            </label>
          </div>
        </div>

        <p v-if="draftError" class="invoices-error" role="alert">{{ draftError }}</p>

        <div class="invoices-modal-actions">
          <Button type="button" class="invoices-icon-btn invoices-icon-btn-danger-hover" severity="secondary" outlined aria-label="Limpiar filtros" v-tooltip.top="'Limpiar filtros'" @click="clearDraftFilters">
            <Eraser :size="17" aria-hidden="true" />
          </Button>
          <div class="invoices-modal-actions-end">
            <Button type="button" class="invoices-icon-btn invoices-icon-btn-danger-hover" severity="secondary" outlined aria-label="Cancelar" v-tooltip.top="'Cancelar'" @click="cancelFilters">
              <X :size="17" aria-hidden="true" />
            </Button>
            <Button type="submit" class="invoices-icon-btn invoices-icon-btn-apply" aria-label="Aplicar filtros" v-tooltip.top="'Aplicar filtros'">
              <Check :size="17" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </form>
    </Dialog>

    <Dialog v-model:visible="detailVisible" modal :header="detailKind === 'invoice' ? 'Detalle de factura' : 'Detalle de nota de crédito'" :style="{ width: 'min(900px, 95vw)' }" @hide="closeDetail">
      <p v-if="loadingDetail" class="invoices-state" role="status">Cargando detalle...</p>
      <p v-else-if="detailError" class="invoices-error" role="alert">{{ detailError }}</p>
      <div v-if="invoice" class="invoices-pdf-actions">
        <p v-if="invoice.status === 'draft'" class="invoices-state">El PDF estará disponible para consulta después de la emisión, si existe una representación.</p>
        <p v-else-if="loadingRepresentation" class="invoices-state" role="status">Consultando disponibilidad del PDF...</p>
        <template v-else>
          <p v-if="representationMissing" class="invoices-state">Este comprobante todavía no tiene una representación PDF.</p>
          <p v-if="representationError" class="invoices-error" role="alert">{{ representationError }}</p>
          <Button v-if="representation" type="button" severity="secondary" outlined :disabled="downloadingPdf" :loading="downloadingPdf" @click="downloadPdf"><Download :size="16" aria-hidden="true" /> Descargar PDF</Button>
          <Button v-else-if="generationState === 'pending'" type="button" label="Generando PDF..." :loading="true" disabled />
          <Button v-else-if="generationState === 'uncertain'" type="button" label="Consultar estado del PDF" severity="secondary" outlined @click="loadRepresentation" />
          <Button v-else-if="representationMissing" type="button" label="Generar PDF" severity="secondary" outlined @click="generatePdf" />
          <Button v-else-if="representationError" type="button" label="Reintentar consulta del PDF" severity="secondary" outlined @click="loadRepresentation" />
        </template>
      </div>
      <div v-if="invoice && detailKind === 'invoice'" class="invoice-detail">
        <h3>{{ invoice.invoice_type_display }} · {{ invoice.formatted_number ?? 'Sin número' }}</h3>
        <dl class="invoice-detail-grid">
          <div><dt>Estado</dt><dd><Tag :severity="statusSeverity[invoice.status]" :value="statusLabels[invoice.status]" /></dd></div>
          <div><dt>Punto de venta</dt><dd>{{ invoice.point_of_sale_number }}</dd></div>
          <div><dt>Fecha de emisión</dt><dd>{{ formatDate(invoice.issue_date) }}</dd></div>
          <div><dt>Concepto</dt><dd>{{ invoice.concept_display }}</dd></div>
          <div><dt>Servicio desde</dt><dd>{{ formatDate(invoice.service_date_from) }}</dd></div>
          <div><dt>Servicio hasta</dt><dd>{{ formatDate(invoice.service_date_to) }}</dd></div>
          <div><dt>Vencimiento</dt><dd>{{ formatDate(invoice.due_date) }}</dd></div>
        </dl>
        <h3>Receptor</h3>
        <dl class="invoice-detail-grid">
          <div><dt>Nombre</dt><dd>{{ invoice.receiver_name }}</dd></div>
          <div><dt>Documento</dt><dd>{{ documentLabels[invoice.receiver_document_type] }} {{ invoice.receiver_document_number }}</dd></div>
          <div><dt>Condición IVA</dt><dd>{{ vatConditions[invoice.receiver_vat_condition] }}</dd></div>
          <div><dt>Domicilio</dt><dd>{{ invoice.receiver_address }}</dd></div>
        </dl>
        <h3>Emisor</h3>
        <dl class="invoice-detail-grid">
          <div><dt>Razón social</dt><dd>{{ invoice.issuer_legal_name ?? '—' }}</dd></div>
          <div><dt>CUIT</dt><dd>{{ invoice.issuer_tax_id ?? '—' }}</dd></div>
          <div><dt>Domicilio</dt><dd>{{ invoice.issuer_address ?? '—' }}</dd></div>
          <div><dt>Condición IVA</dt><dd>{{ invoice.issuer_vat_condition === null ? '—' : vatConditions[invoice.issuer_vat_condition] }}</dd></div>
          <div><dt>Ingresos brutos</dt><dd>{{ invoice.issuer_gross_income || '—' }}</dd></div>
          <div><dt>Inicio de actividad</dt><dd>{{ formatDate(invoice.issuer_activity_start_date) }}</dd></div>
        </dl>
        <h3>Ítems</h3>
        <DataTable :value="invoice.items" scrollable>
          <template #empty>Sin ítems.</template>
          <Column field="description" header="Descripción" /><Column field="quantity" header="Cantidad" /><Column field="unit_price" header="Precio unitario" /><Column field="discount" header="Descuento (%)" />
          <Column header="Tratamiento"><template #body="{ data }">{{ treatments[data.tax_treatment] }}</template></Column>
          <Column header="IVA"><template #body="{ data }">{{ data.vat_rate === null ? '—' : vatRates[data.vat_rate] }}</template></Column>
        </DataTable>
        <h3>Tributos</h3>
        <DataTable :value="invoice.taxes" scrollable>
          <template #empty>Sin tributos.</template>
          <Column header="Tipo"><template #body="{ data }">{{ data.tax_type === 'vat' ? 'IVA' : data.tax_type }}</template></Column>
          <Column header="Alícuota"><template #body="{ data }">{{ data.vat_rate === null ? '—' : vatRates[data.vat_rate] }}</template></Column>
          <Column field="base_amount" header="Base" /><Column field="amount" header="Importe" />
        </DataTable>
        <h3>Importes</h3>
        <dl class="invoice-detail-grid">
          <div><dt>Neto gravado</dt><dd>{{ invoice.net_taxed }}</dd></div><div><dt>{{ invoice.invoice_type === 11 ? 'Subtotal sin IVA discriminado' : 'Neto no gravado' }}</dt><dd>{{ invoice.net_untaxed }}</dd></div>
          <div><dt>Exento</dt><dd>{{ invoice.net_exempt }}</dd></div><div><dt>IVA</dt><dd>{{ invoice.vat_amount }}</dd></div><div><dt>Total</dt><dd>{{ invoice.total }}</dd></div>
        </dl>
      </div>
      <div v-else-if="invoice" class="invoice-detail">
        <h3>{{ creditTypeLabels[invoice.credit_note_type] }} · {{ invoice.number ?? 'Sin número' }}</h3>
        <dl class="invoice-detail-grid">
          <div><dt>Estado</dt><dd><Tag :severity="statusSeverity[invoice.status]" :value="statusLabels[invoice.status]" /></dd></div>
          <div><dt>Punto de venta</dt><dd>{{ pointNumber(invoice.point_of_sale) }}</dd></div>
          <div><dt>Fecha de emisión</dt><dd>{{ formatDate(invoice.issue_date) }}</dd></div>
          <div><dt>Receptor</dt><dd>{{ invoice.receiver_name ?? '—' }}</dd></div>
          <div><dt>Documento</dt><dd>{{ invoice.receiver_document_type === null ? '—' : documentLabels[invoice.receiver_document_type] + ' ' + invoice.receiver_document_number }}</dd></div>
          <div><dt>Condición IVA</dt><dd>{{ invoice.receiver_vat_condition === null ? '—' : vatConditions[invoice.receiver_vat_condition] }}</dd></div>
          <div><dt>Domicilio receptor</dt><dd>{{ invoice.receiver_address ?? '—' }}</dd></div>
          <div><dt>Emisor</dt><dd>{{ invoice.issuer_legal_name ?? '—' }}</dd></div>
          <div><dt>CUIT emisor</dt><dd>{{ invoice.issuer_tax_id ?? '—' }}</dd></div>
          <div><dt>Domicilio emisor</dt><dd>{{ invoice.issuer_address ?? '—' }}</dd></div>
          <div><dt>Condición IVA emisor</dt><dd>{{ invoice.issuer_vat_condition === null ? '—' : vatConditions[invoice.issuer_vat_condition] }}</dd></div>
          <div><dt>Ingresos brutos</dt><dd>{{ invoice.issuer_gross_income || '—' }}</dd></div>
          <div><dt>Inicio de actividad</dt><dd>{{ formatDate(invoice.issuer_activity_start_date) }}</dd></div>
        </dl>
        <h3>Facturas asociadas</h3>
        <DataTable :value="invoice.credit_note_invoices" scrollable><template #empty>Sin facturas asociadas.</template><Column field="invoice" header="ID de factura" /><Column field="total" header="Total acreditado" /></DataTable>
        <h3>Ítems</h3>
        <DataTable :value="creditItems" scrollable><template #empty>Sin ítems.</template><Column field="credit_note_invoice" header="ID de asociación" /><Column field="description" header="Descripción" /><Column field="quantity" header="Cantidad" /><Column field="unit_price" header="Precio unitario" /><Column field="discount" header="Descuento (%)" /><Column header="Tratamiento"><template #body="{ data }">{{ treatments[data.tax_treatment] }}</template></Column><Column header="IVA"><template #body="{ data }">{{ data.vat_rate === null ? '—' : vatRates[data.vat_rate] }}</template></Column></DataTable>
        <h3>Importes</h3><dl class="invoice-detail-grid"><div><dt>Neto gravado</dt><dd>{{ invoice.net_taxed }}</dd></div><div><dt>Neto no gravado</dt><dd>{{ invoice.net_untaxed }}</dd></div><div><dt>Exento</dt><dd>{{ invoice.net_exempt }}</dd></div><div><dt>IVA</dt><dd>{{ invoice.vat_amount }}</dd></div><div><dt>Total</dt><dd>{{ invoice.total }}</dd></div></dl>
      </div>
    </Dialog>
    <BackLink to="/billing" label="Volver a Facturación" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import BackLink from '../../components/BackLink.vue'
import { Check, Download, Eraser, Eye, FileText, Search, SlidersHorizontal, X } from '@lucide/vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Tooltip from 'primevue/tooltip'
import { creditNoteTypes, invoiceTypes, taxTreatments, vatConditions as vatConditionOptions, vatRates as vatRateOptions } from '../../constants/billing.constants'
import { generateCreditNoteRepresentation, generateInvoiceRepresentation, getCreditNote, getCreditNoteItems, getCreditNoteRepresentation, getCreditNotes, getInvoice, getInvoiceRepresentation, getInvoices, getPointsOfSale } from '../../services/billing.service'
import { downloadDocument } from '../../services/document.service'
import { clearSession } from '../../services/session.service'
import { activeCompany } from '../../stores/company.store'
import '../../assets/css/InvoicesPage.css'

const vTooltip = Tooltip

const statuses = [{ label: 'Borrador', value: 'draft' }, { label: 'Emitida', value: 'issued' }, { label: 'Cancelada', value: 'cancelled' }]
const statusLabels = Object.fromEntries(statuses.map(option => [option.value, option.label]))
const statusSeverity = { draft: 'secondary', issued: 'success', cancelled: 'danger' }
const creditTypeLabels = Object.fromEntries(creditNoteTypes.map(option => [option.value, option.label]))
const documentKinds = [{ label: 'Todos', value: 'all' }, { label: 'Facturas', value: 'invoice' }, { label: 'Notas de crédito', value: 'credit' }]
const documentLabels = { 80: 'CUIT', 86: 'CUIL', 87: 'CDI', 96: 'DNI' }
const vatConditions = Object.fromEntries(vatConditionOptions.map(option => [option.value, option.label]))
const vatRates = Object.fromEntries(vatRateOptions.map(option => [option.value, option.label]))
const treatments = Object.fromEntries(taxTreatments.map(option => [option.value, option.label]))

const emptyFilters = () => ({
  documentKind: 'all',
  q: '',
  receiver: '',
  number: '',
  status: null,
  invoice_type: null,
  point_of_sale: null,
  issue_date_from: '',
  issue_date_to: ''
})

const router = useRouter()
const applied = reactive(emptyFilters())
const draft = reactive(emptyFilters())
const quickInput = ref('')
const filtersVisible = ref(false)
const draftError = ref('')

const invoices = ref([])
const pointsOfSale = ref([])
const invoice = ref(null)
const creditItems = ref([])
const loadingInvoices = ref(false)
const loadingPoints = ref(false)
const loadingDetail = ref(false)
const listError = ref('')
const pointsError = ref('')
const detailError = ref('')
const detailVisible = ref(false)
const representation = ref(null)
const loadingRepresentation = ref(false)
const representationMissing = ref(false)
const representationError = ref('')
const downloadingPdf = ref(false)
const pendingGenerations = reactive(new Map())
const rows = ref(10)
const first = ref(0)
const generationKey = computed(() => invoice.value && activeCompany.value ? `${activeCompany.value.id}:${detailKind.value}:${invoice.value.id}` : '')
const generationState = computed(() => pendingGenerations.get(generationKey.value))
let listRequest = 0
let pointsRequest = 0
let detailRequest = 0

const detailKind = ref('invoice')

const draftTypeOptions = computed(() => {
  if (draft.documentKind === 'invoice') return invoiceTypes
  if (draft.documentKind === 'credit') return creditNoteTypes
  return [...invoiceTypes, ...creditNoteTypes]
})

function normalizeFilters(source) {
  return {
    documentKind: source.documentKind || 'all',
    q: String(source.q ?? '').trim(),
    receiver: String(source.receiver ?? '').trim(),
    number: String(source.number ?? '').trim(),
    status: source.status ?? null,
    invoice_type: source.invoice_type ?? null,
    point_of_sale: source.point_of_sale ?? null,
    issue_date_from: source.issue_date_from || '',
    issue_date_to: source.issue_date_to || ''
  }
}

function filtersEqual(a, b) {
  const aa = normalizeFilters(a)
  const bb = normalizeFilters(b)
  return aa.documentKind === bb.documentKind && aa.q === bb.q && aa.receiver === bb.receiver && aa.number === bb.number && aa.status === bb.status && aa.invoice_type === bb.invoice_type && aa.point_of_sale === bb.point_of_sale && aa.issue_date_from === bb.issue_date_from && aa.issue_date_to === bb.issue_date_to
}

function hasAnySearchFilter(source) {
  const f = normalizeFilters(source)
  return f.documentKind !== 'all' || !!f.q || !!f.receiver || !!f.number || f.invoice_type !== null || f.point_of_sale !== null || !!f.issue_date_from || !!f.issue_date_to
}

const hasAppliedFilters = computed(() => hasAnySearchFilter(applied) || applied.status !== null)

const filterChips = computed(() => {
  const f = normalizeFilters(applied)
  const chips = []
  if (f.documentKind !== 'all') chips.push({ key: 'documentKind', label: `Tipo: ${documentKinds.find(o => o.value === f.documentKind)?.label ?? f.documentKind}` })
  if (f.q) chips.push({ key: 'q', label: `Búsqueda: ${f.q}` })
  if (f.receiver) chips.push({ key: 'receiver', label: `Receptor: ${f.receiver}` })
  if (f.number) chips.push({ key: 'number', label: `Número: ${f.number}` })
  if (f.invoice_type !== null) {
    const allTypes = [...invoiceTypes, ...creditNoteTypes]
    chips.push({ key: 'invoice_type', label: `Comprobante: ${allTypes.find(o => o.value === f.invoice_type)?.label ?? f.invoice_type}` })
  }
  if (f.point_of_sale !== null) {
    const point = pointsOfSale.value.find(p => p.id === f.point_of_sale)
    chips.push({ key: 'point_of_sale', label: `Punto de venta: ${point?.number ?? f.point_of_sale}` })
  }
  if (f.issue_date_from && f.issue_date_to) chips.push({ key: 'period', label: `Período: ${formatDate(f.issue_date_from)} al ${formatDate(f.issue_date_to)}` })
  else if (f.issue_date_from) chips.push({ key: 'issue_date_from', label: `Desde: ${formatDate(f.issue_date_from)}` })
  else if (f.issue_date_to) chips.push({ key: 'issue_date_to', label: `Hasta: ${formatDate(f.issue_date_to)}` })
  return chips
})

function resetListState() {
  first.value = 0
}

function syncQuickInput() {
  quickInput.value = applied.q
}

function applyFilters(next, { force = false } = {}) {
  const normalized = normalizeFilters(next)
  normalized.status = next.status ?? null
  if (!force && filtersEqual(applied, normalized) && applied.status === normalized.status) {
    syncQuickInput()
    return false
  }
  Object.assign(applied, normalized)
  syncQuickInput()
  resetListState()
  loadInvoices()
  return true
}

function applyQuickSearch() {
  const next = { ...normalizeFilters(applied), q: quickInput.value.trim(), status: applied.status }
  applyFilters(next)
}

function clearQuickInput() {
  if (!quickInput.value) return
  quickInput.value = ''
}

function onStatusChange() {
  resetListState()
  loadInvoices()
}

function openFilters() {
  Object.assign(draft, normalizeFilters(applied), { status: applied.status })
  draftError.value = ''
  filtersVisible.value = true
}

function closeFilters() {
  filtersVisible.value = false
}

function onFiltersHide() {
  draftError.value = ''
}

function cancelFilters() {
  closeFilters()
}

function validateDraft() {
  const f = normalizeFilters(draft)
  const number = f.number
  const numberPattern = f.documentKind === 'invoice' ? /^(\d{1,5}-)?\d{1,8}$/ : /^\d{1,8}$/
  if (number && !numberPattern.test(number)) {
    return f.documentKind === 'invoice' ? 'Ingresá un correlativo o punto de venta y correlativo separados por guion.' : 'Ingresá un correlativo de hasta 8 dígitos.'
  }
  if (f.issue_date_from && f.issue_date_to && f.issue_date_from > f.issue_date_to) {
    return 'La fecha "Desde" no puede ser posterior a "Hasta".'
  }
  return ''
}

function applyModalFilters() {
  draftError.value = validateDraft()
  if (draftError.value) return
  const next = normalizeFilters(draft)
  if (next.documentKind !== 'invoice') next.point_of_sale = null
  if (next.invoice_type !== null) {
    const allowed = next.documentKind === 'invoice' ? invoiceTypes : next.documentKind === 'credit' ? creditNoteTypes : [...invoiceTypes, ...creditNoteTypes]
    if (!allowed.some(o => o.value === next.invoice_type)) next.invoice_type = null
  }
  next.status = applied.status
  applyFilters(next)
  closeFilters()
}

function clearDraftFilters() {
  Object.assign(draft, emptyFilters(), { status: applied.status })
  draftError.value = ''
}

function onDraftDocumentKindChange() {
  if (draft.documentKind !== 'invoice') draft.point_of_sale = null
  if (draft.invoice_type !== null) {
    const allowed = draft.documentKind === 'invoice' ? invoiceTypes : draft.documentKind === 'credit' ? creditNoteTypes : [...invoiceTypes, ...creditNoteTypes]
    if (!allowed.some(o => o.value === draft.invoice_type)) draft.invoice_type = null
  }
}

function clearAllFilters() {
  if (!hasAppliedFilters.value && !quickInput.value.trim()) return
  quickInput.value = ''
  draftError.value = ''
  applyFilters({ ...emptyFilters(), status: applied.status }, { force: true })
}

function removeChip(key) {
  const next = { ...normalizeFilters(applied), status: applied.status }
  if (key === 'period') { next.issue_date_from = ''; next.issue_date_to = '' }
  else if (key === 'q') next.q = ''
  else if (key === 'documentKind') { next.documentKind = 'all'; next.point_of_sale = null }
  else if (key === 'receiver') next.receiver = ''
  else if (key === 'number') next.number = ''
  else if (key === 'invoice_type') next.invoice_type = null
  else if (key === 'point_of_sale') next.point_of_sale = null
  else if (key === 'issue_date_from') next.issue_date_from = ''
  else if (key === 'issue_date_to') next.issue_date_to = ''
  if (next.invoice_type !== null) {
    const allowed = next.documentKind === 'invoice' ? invoiceTypes : next.documentKind === 'credit' ? creditNoteTypes : [...invoiceTypes, ...creditNoteTypes]
    if (!allowed.some(o => o.value === next.invoice_type)) next.invoice_type = null
  }
  if (next.documentKind !== 'invoice') next.point_of_sale = null
  applyFilters(next)
}

function onPage(event) {
  first.value = event.first
  rows.value = event.rows
}

function handleUnauthorized(error) {
  if (error.status !== 401 || error.code !== 'NEX-USR-010') return false
  clearSession()
  router.push('/login')
  return true
}

watch(activeCompany, () => {
  Object.assign(applied, emptyFilters())
  quickInput.value = ''
  draftError.value = ''
  filtersVisible.value = false
  detailVisible.value = false
  closeDetail()
  resetListState()
  loadInvoices()
  loadPoints()
}, { immediate: true })

onBeforeUnmount(() => { listRequest++; pointsRequest++; detailRequest++ })

/**
 * Consulta y filtra los comprobantes de la compañía activa.
 * @version 1.0
 * @author Agustin
 */
async function loadInvoices() {
  const request = ++listRequest
  invoices.value = []
  listError.value = ''
  if (!activeCompany.value) { loadingInvoices.value = false; return }
  loadingInvoices.value = true
  try {
    const companyId = activeCompany.value.id
    const [invoiceResult, creditResult] = await Promise.allSettled([getInvoices(companyId), getCreditNotes(companyId)])
    if (request !== listRequest) return
    const failures = [[invoiceResult, 'facturas'], [creditResult, 'notas de crédito']].filter(([result]) => result.status === 'rejected')
    if (failures.length) {
      if (failures.some(([result]) => handleUnauthorized(result.reason))) return
      listError.value = failures.map(([result, label]) => `No se pudieron cargar ${label}. ${requestError(result.reason, 'Intentá nuevamente.')}`).join(' ')
      return
    }
    const f = normalizeFilters(applied)
    const number = f.number
    const numberPattern = f.documentKind === 'invoice' ? /^(\d{1,5}-)?\d{1,8}$/ : /^\d{1,8}$/
    if (number && !numberPattern.test(number)) {
      listError.value = f.documentKind === 'invoice' ? 'Ingresá un correlativo o punto de venta y correlativo separados por guion.' : 'Ingresá un correlativo de hasta 8 dígitos.'
      return
    }
    const receiver = f.receiver.toLocaleLowerCase()
    const q = f.q.toLocaleLowerCase()
    const rows = [
      ...invoiceResult.value.map(record => ({ kind: 'invoice', key: `invoice-${record.id}`, record })),
      ...creditResult.value.map(record => ({ kind: 'credit', key: `credit-${record.id}`, record }))
    ]
    invoices.value = rows.filter(({ kind, record }) => {
      if (f.documentKind !== 'all' && kind !== f.documentKind) return false
      if (f.status && record.status !== f.status) return false
      if (f.invoice_type && (kind === 'invoice' ? record.invoice_type : record.credit_note_type) !== f.invoice_type) return false
      if (f.issue_date_from && (!record.issue_date || record.issue_date < f.issue_date_from)) return false
      if (f.issue_date_to && (!record.issue_date || record.issue_date > f.issue_date_to)) return false
      if (receiver && !(record.receiver_name ?? '').toLocaleLowerCase().includes(receiver) && !(record.receiver_document_number ?? '').toLocaleLowerCase().includes(receiver)) return false
      if (q) {
        const hay = `${record.receiver_name ?? ''} ${record.receiver_document_number ?? ''} ${record.formatted_number ?? ''} ${record.number ?? ''}`.toLocaleLowerCase()
        if (!hay.includes(q)) return false
      }
      if (number) {
        const parts = number.split('-')
        if (record.number === null || record.number !== Number(parts.at(-1))) return false
        if (parts.length === 2 && kind === 'invoice' && Number(record.point_of_sale_number) !== Number(parts[0])) return false
      }
      if (kind === 'invoice' && f.documentKind === 'invoice') {
        if (f.point_of_sale !== null && record.point_of_sale !== f.point_of_sale) return false
      }
      return true
    }).sort((a, b) => Date.parse(b.record.created_at) - Date.parse(a.record.created_at) || b.record.id - a.record.id || a.kind.localeCompare(b.kind))
  } catch (error) {
    if (request === listRequest && !handleUnauthorized(error)) {
      listError.value = requestError(error, 'No se pudieron cargar los comprobantes. Intentá nuevamente.')
    }
  } finally {
    if (request === listRequest) loadingInvoices.value = false
  }
}

/**
 * Consulta los puntos de venta de la compañía activa.
 * @version 1.0
 * @author Agustin
 */
async function loadPoints() {
  const request = ++pointsRequest
  pointsOfSale.value = []
  pointsError.value = ''
  if (!activeCompany.value) { loadingPoints.value = false; return }
  loadingPoints.value = true
  try {
    const result = await getPointsOfSale(activeCompany.value.id)
    if (request === pointsRequest) pointsOfSale.value = result
  } catch (error) {
    if (request === pointsRequest && !handleUnauthorized(error)) pointsError.value = requestError(error, 'No se pudieron cargar los puntos de venta. Intentá nuevamente.')
  } finally {
    if (request === pointsRequest) loadingPoints.value = false
  }
}

/**
 * Consulta el detalle del comprobante seleccionado.
 * @version 1.0
 * @author Agustin
 */
async function openInvoice(row) {
  closeDetail()
  const request = ++detailRequest
  const { kind, record } = row
  detailKind.value = kind
  invoice.value = null
  detailError.value = ''
  detailVisible.value = true
  loadingDetail.value = true
  try {
    const companyId = activeCompany.value.id
    const [result, items] = kind === 'invoice' ? [await getInvoice(companyId, record.id), []] : await Promise.all([getCreditNote(companyId, record.id), getCreditNoteItems(companyId, record.id)])
    if (request === detailRequest) {
      invoice.value = result
      creditItems.value = items
      if (result.status !== 'draft') loadRepresentation()
    }
  } catch (error) {
    if (request === detailRequest && !handleUnauthorized(error)) detailError.value = requestError(error, 'No se pudo cargar el detalle. Intentá nuevamente.')
  } finally {
    if (request === detailRequest) loadingDetail.value = false
  }
}

/**
 * Limpia el detalle y descarta solicitudes pendientes.
 * @version 1.0
 * @author Agustin
 */
function closeDetail() {
  detailRequest++
  invoice.value = null
  creditItems.value = []
  loadingDetail.value = false
  detailError.value = ''
  representation.value = null
  loadingRepresentation.value = false
  representationMissing.value = false
  representationError.value = ''
  downloadingPdf.value = false
}

/**
 * Consulta la disponibilidad de la representaci?n PDF.
 * @version 1.0
 * @author Agustin
 */
async function loadRepresentation() {
  const request = detailRequest
  const companyId = activeCompany.value.id
  const id = invoice.value.id
  const kind = detailKind.value
  const key = generationKey.value
  const stateAtStart = pendingGenerations.get(key)
  representation.value = null
  representationMissing.value = false
  representationError.value = ''
  loadingRepresentation.value = true
  try {
    const result = kind === 'invoice' ? await getInvoiceRepresentation(companyId, id) : await getCreditNoteRepresentation(companyId, id)
    if (request === detailRequest) {
      representation.value = result
      if (pendingGenerations.get(key) !== 'pending') pendingGenerations.delete(key)
    }
  } catch (error) {
    if (request !== detailRequest || handleUnauthorized(error)) return
    if (error.status === 404 && error.message === 'El comprobante todavía no tiene representación.') {
      representationMissing.value = true
      if (stateAtStart !== 'pending' && pendingGenerations.get(key) === 'uncertain') pendingGenerations.delete(key)
    }
    else representationError.value = pdfError(error, 'No se pudo consultar la representación PDF. Intentá nuevamente.')
  } finally {
    if (request === detailRequest) loadingRepresentation.value = false
  }
}

/**
 * Solicita la generaci?n de la representaci?n PDF.
 * @version 1.0
 * @author Agustin
 */
async function generatePdf() {
  if (!invoice.value || invoice.value.status === 'draft' || !representationMissing.value || loadingRepresentation.value || generationState.value) return
  const request = detailRequest
  const companyId = activeCompany.value.id
  const id = invoice.value.id
  const kind = detailKind.value
  const key = generationKey.value
  pendingGenerations.set(key, 'pending')
  representationError.value = ''
  try {
    const result = kind === 'invoice' ? await generateInvoiceRepresentation(companyId, id) : await generateCreditNoteRepresentation(companyId, id)
    if (request === detailRequest && detailVisible.value) {
      representation.value = result
      representationMissing.value = false
      pendingGenerations.delete(key)
    } else {
      pendingGenerations.set(key, 'uncertain')
    }
  } catch (error) {
    if (!error.status || error.status >= 500) {
      pendingGenerations.set(key, 'uncertain')
      if (request === detailRequest) representationError.value = 'No se pudo confirmar la generación. Consultá el estado del PDF antes de volver a intentar.'
    } else {
      pendingGenerations.delete(key)
      if (request === detailRequest && !handleUnauthorized(error)) representationError.value = pdfError(error, 'No se pudo generar el PDF. Intentá nuevamente.')
    }
  }
}

/**
 * Solicita e inicia la descarga del PDF disponible.
 * @version 1.0
 * @author Agustin
 */
async function downloadPdf() {
  if (downloadingPdf.value || !representation.value) return
  const request = detailRequest
  const fileId = representation.value.file.id
  downloadingPdf.value = true
  representationError.value = ''
  try {
    const result = await downloadDocument(fileId)
    if (request !== detailRequest || !detailVisible.value) return
    const link = window.document.createElement('a')
    link.href = result.url
    window.document.body.append(link)
    link.click()
    link.remove()
  } catch (error) {
    if (request === detailRequest && !handleUnauthorized(error)) representationError.value = pdfError(error, 'No se pudo descargar el PDF. Intentá nuevamente.')
  } finally {
    if (request === detailRequest) downloadingPdf.value = false
  }
}

/**
 * Obtiene un mensaje para un error de representaci?n PDF.
 * @version 1.0
 * @author Agustin
 */
function pdfError(error, fallback) {
  if (error.status === 400) return 'El PDF no está disponible para este comprobante.'
  if (error.status === 403) return 'No tenés permiso para acceder al PDF de esta compañía.'
  if (error.status === 404) return 'No se encontró el comprobante o el archivo solicitado.'
  return fallback
}

/**
 * Obtiene la identificaci?n visible de un punto de venta.
 * @version 1.0
 * @author Agustin
 */
function pointNumber(id) {
  const point = pointsOfSale.value.find(point => point.id === id)
  return point ? point.number : `ID ${id}`
}

/**
 * Obtiene un mensaje para un error de consulta.
 * @version 1.0
 * @author Agustin
 */
function requestError(error, fallback) {
  if (error.status === 400) return 'Revisá los filtros ingresados e intentá nuevamente.'
  if (error.status === 403) return 'No tenés permiso para consultar los datos de esta compañía.'
  if (error.status === 404 && error.message === 'No FiscalProfile matches the given query.') return 'La compañía necesita un perfil fiscal para consultar sus comprobantes.'
  if (error.status === 404) return 'No se encontró el recurso solicitado.'
  return fallback
}

/**
 * Formatea una fecha para mostrarla en pantalla.
 * @version 1.0
 * @author Agustin
 */
function formatDate(value) {
  if (value === null) return '—'
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}
</script>
