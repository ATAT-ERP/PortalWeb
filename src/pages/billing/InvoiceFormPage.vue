<template>
  <div class="invoice-page">
    <div class="invoice-shell">
      <header class="invoice-header">
        <div class="invoice-header-main">
          <span class="invoice-header-icon" aria-hidden="true"><FileText :size="22" /></span>
          <div class="invoice-header-text">
            <div class="invoice-header-title">
              <h1>Facturas</h1>
              <Tag
                v-if="invoice"
                class="invoice-status-tag"
                :value="statusLabels[invoice.status] ?? invoice.status"
                :severity="statusSeverity[invoice.status] ?? 'secondary'"
              />
              <span v-if="pendingChanges" class="invoice-pending">Cambios sin guardar</span>
            </div>
            <p>{{ headerSubtitle }}</p>
          </div>
        </div>

        <div v-if="ready" class="invoice-header-tools">
          <div class="invoice-drafts">
            <label for="draft-select" class="invoice-sr-only">Retomar borrador</label>
            <Select
              input-id="draft-select"
              :model-value="null"
              :options="drafts"
              option-label="label"
              option-value="id"
              :placeholder="`Retomar borrador (${drafts.length})`"
              :filter="drafts.length > 8"
              filter-placeholder="Buscar borrador"
              empty-message="No hay borradores guardados."
              :disabled="busy || uncertain"
              @update:model-value="resumeDraft"
            />
          </div>
          <button
            v-tooltip.bottom="'Nueva factura'"
            type="button"
            class="invoice-icon-button invoice-icon-button-compact"
            aria-label="Nueva factura"
            :disabled="busy || uncertain"
            @click="newInvoice"
          >
            <Plus :size="18" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div v-if="ready && hasAlerts" class="invoice-alerts">
        <div v-if="uncertain" class="invoice-alert" role="alert">
          <AlertCircle :size="16" aria-hidden="true" />
          <p>
            {{ uncertainMessage }}
            <RouterLink to="/billing/invoices">Consultar comprobantes</RouterLink>
          </p>
        </div>
        <p v-if="errorMessage" class="invoice-alert" role="alert">
          <AlertCircle :size="16" aria-hidden="true" />
          <span>{{ errorMessage }}</span>
        </p>
        <p v-if="!activePoints.length" class="invoice-alert invoice-alert-info">
          <span>
            No hay puntos de venta activos.
            <RouterLink :to="`/companies/${activeCompany?.id}/edit#puntos-de-venta`">Administrar puntos de venta</RouterLink>
          </span>
        </p>
      </div>

      <div class="invoice-body">
        <div v-if="!activeCompany" class="invoice-state-block">
          <span class="invoice-state-icon" aria-hidden="true"><Building2 :size="26" /></span>
          <p class="invoice-state-title">Seleccioná una compañía para trabajar con facturas.</p>
        </div>

        <div v-else-if="loading" class="invoice-state-block" role="status">
          <p class="invoice-state-title">Cargando datos de facturación...</p>
        </div>

        <div v-else-if="loadError" class="invoice-state-block" role="alert">
          <p class="invoice-state-title">{{ loadError }}</p>
          <RouterLink v-if="missingProfile" :to="`/companies/${activeCompany?.id}/edit#perfil-fiscal`" class="invoice-link">Configurar perfil fiscal</RouterLink>
          <Button v-else label="Reintentar" severity="secondary" outlined @click="loadInitial" />
        </div>

        <div v-else class="invoice-columns">
          <div class="invoice-form-area">
            <section v-if="!isDraftView" class="invoice-section" aria-labelledby="invoice-section-issued">
              <header class="invoice-section-head">
                <span class="invoice-section-icon" aria-hidden="true"><ReceiptText :size="17" /></span>
                <h2 id="invoice-section-issued" class="invoice-section-title">Factura {{ invoice.status === 'issued' ? 'emitida' : 'cancelada' }}</h2>
              </header>
              <dl class="invoice-readonly">
                <div class="invoice-readonly-item">
                  <dt>Número</dt>
                  <dd>{{ invoice.formatted_number ?? '—' }}</dd>
                </div>
                <div class="invoice-readonly-item">
                  <dt>Estado</dt>
                  <dd>{{ statusLabels[invoice.status] ?? invoice.status }}</dd>
                </div>
                <div class="invoice-readonly-item">
                  <dt>Fecha de emisión</dt>
                  <dd>{{ invoice.issue_date ? formatDate(invoice.issue_date) : '—' }}</dd>
                </div>
              </dl>
              <p class="invoice-state">Una factura emitida no se puede modificar.</p>
              <RouterLink to="/billing/invoices" class="invoice-link">Consultar comprobantes</RouterLink>
            </section>

            <template v-else>
              <form id="invoice-header-form" class="invoice-form" novalidate @submit.prevent="saveHeader">
                <section
                  v-for="section in headerSections"
                  :key="section.id"
                  class="invoice-section"
                  :aria-labelledby="`invoice-section-${section.id}`"
                >
                  <header class="invoice-section-head">
                    <span class="invoice-section-icon" aria-hidden="true"><component :is="section.icon" :size="17" /></span>
                    <h2 :id="`invoice-section-${section.id}`" class="invoice-section-title">{{ section.title }}</h2>
                  </header>

                  <div class="invoice-fields">
                    <template v-for="field in sectionFields(section)" :key="field.key">
                      <div :class="['invoice-field', `invoice-field-${field.key}`, { 'invoice-field-invalid': errors[field.key] }]">
                        <label :for="field.key">{{ field.label }}{{ field.required ? ' *' : '' }}</label>
                        <Select
                          v-if="field.options"
                          :input-id="field.key"
                          v-model="form[field.key]"
                          :options="field.options === 'points' ? activePoints : field.options"
                          option-label="label"
                          option-value="value"
                          placeholder="Seleccioná"
                          :disabled="busy || uncertain"
                          :invalid="!!errors[field.key]"
                        />
                        <InputText
                          v-else
                          :id="field.key"
                          v-model="form[field.key]"
                          :type="field.type || 'text'"
                          :maxlength="field.maxlength"
                          :disabled="busy || uncertain"
                          :invalid="!!errors[field.key]"
                        />
                        <small v-if="errors[field.key]" class="invoice-field-error" role="alert">{{ errorText(errors[field.key]) }}</small>
                      </div>

                      <p
                        v-if="field.key === 'receiver_document_number' && lookupMessage"
                        :class="['invoice-lookup', `invoice-lookup-${taxLookupState}`]"
                        role="status"
                      >
                        <span v-if="taxLookupState === 'loading'" class="invoice-lookup-spinner" aria-hidden="true"></span>
                        <CircleCheck v-else-if="taxLookupState === 'success'" :size="15" aria-hidden="true" />
                        <AlertCircle v-else :size="15" aria-hidden="true" />
                        <span>{{ lookupMessage }}</span>
                      </p>
                    </template>
                  </div>
                </section>
              </form>

              <section class="invoice-section invoice-items" aria-labelledby="invoice-section-items">
                <header class="invoice-section-head">
                  <span class="invoice-section-icon" aria-hidden="true"><ClipboardList :size="17" /></span>
                  <h2 id="invoice-section-items" class="invoice-section-title">Ítems</h2>
                </header>

                <p v-if="!invoice" class="invoice-state">Guardá la cabecera del borrador para agregar ítems.</p>
                <template v-else>
                  <div v-if="incompatibleItems.length" class="invoice-alert" role="alert">
                    <span>Revisá estos ítems antes de emitir una Factura C: {{ incompatibleItems.map(entry => `${entry.description} (ítem #${entry.id}: ${entry.tax_treatment === 'taxed' ? 'tratamiento gravado' : 'alícuota informada'})`).join(', ') }}. Editalos para corregirlos.</span>
                  </div>
                  <DataTable :value="invoice.items" data-key="id" scrollable>
                    <template #empty>El borrador todavía no tiene ítems.</template>
                    <Column field="description" header="Descripción" /><Column field="quantity" header="Cantidad" /><Column field="unit_price" header="Precio unitario" /><Column field="discount" header="Descuento (%)" />
                    <Column header="Tratamiento"><template #body="{ data }">{{ treatmentLabels[data.tax_treatment] }}</template></Column>
                    <Column header="IVA"><template #body="{ data }">{{ data.vat_rate === null ? '—' : rateLabels[data.vat_rate] }}</template></Column>
                    <Column header="Acciones"><template #body="{ data }"><div class="invoice-form-actions"><Button type="button" label="Editar" size="small" severity="secondary" outlined :disabled="busy || uncertain" @click="editItem(data)" /><Button type="button" label="Quitar" size="small" severity="danger" outlined :disabled="busy || uncertain" @click="removeItem(data)" /></div></template></Column>
                  </DataTable>

                  <Button v-if="!itemOpen" class="invoice-form-add" type="button" label="Agregar ítem" severity="secondary" outlined :disabled="busy || uncertain" @click="addItem" />
                  <form v-else class="invoice-item-form" novalidate @submit.prevent="saveItem">
                    <h3>{{ itemId === null ? 'Nuevo ítem' : 'Editar ítem' }}</h3>
                    <div class="invoice-form-grid">
                      <div v-for="field in visibleItemFields" :key="field.key" class="invoice-form-field">
                        <label :for="`item-${field.key}`">{{ field.label }}{{ field.required ? ' *' : '' }}</label>
                        <Select v-if="field.options" :input-id="`item-${field.key}`" v-model="item[field.key]" :options="field.key === 'tax_treatment' && isInvoiceC ? cTreatments : field.options" option-label="label" option-value="value" placeholder="Seleccioná" :show-clear="field.key === 'vat_rate'" :disabled="busy || uncertain" :invalid="!!itemErrors[field.key]" />
                        <InputText v-else :id="`item-${field.key}`" v-model="item[field.key]" :maxlength="field.maxlength" :inputmode="field.key === 'description' ? undefined : 'decimal'" :disabled="busy || uncertain" :invalid="!!itemErrors[field.key]" />
                        <small v-if="itemErrors[field.key]" class="invoice-form-error">{{ errorText(itemErrors[field.key]) }}</small>
                      </div>
                    </div>
                    <div class="invoice-form-actions invoice-item-actions"><Button type="submit" label="Guardar ítem" :disabled="busy || uncertain" /><Button type="button" label="Cancelar" severity="secondary" outlined :disabled="busy" @click="itemOpen = false" /></div>
                  </form>
                </template>
              </section>
            </template>
          </div>

          <aside class="invoice-summary" aria-labelledby="invoice-summary-title">
            <header class="invoice-section-head">
              <span class="invoice-section-icon" aria-hidden="true"><ReceiptText :size="17" /></span>
              <h2 id="invoice-summary-title" class="invoice-section-title">Resumen</h2>
            </header>

            <dl class="invoice-summary-list">
              <div class="invoice-summary-row">
                <dt>Tipo de comprobante</dt>
                <dd :class="{ 'invoice-muted': !summaryType }">{{ summaryType ?? 'Sin definir' }}</dd>
              </div>
              <div class="invoice-summary-row">
                <dt>Punto de venta</dt>
                <dd :class="{ 'invoice-muted': !summaryPoint }">{{ summaryPoint ?? 'Sin definir' }}</dd>
              </div>
              <div class="invoice-summary-row">
                <dt>Ítems</dt>
                <dd :class="{ 'invoice-muted': itemsCount === null }">{{ itemsCount ?? '—' }}</dd>
              </div>
            </dl>

            <div class="invoice-summary-sub">
              <h3>Importes</h3>
              <span :class="['invoice-chip', amountsDefinitive ? 'invoice-chip-final' : 'invoice-chip-prelim']">{{ amountsLabel }}</span>
            </div>

            <dl class="invoice-summary-list">
              <div v-for="row in amountRows" :key="row.key" class="invoice-summary-row">
                <dt>{{ row.key === 'net_untaxed' && (invoice ? invoice.invoice_type : form.invoice_type) === 11 ? 'Subtotal sin IVA discriminado' : row.label }}</dt>
                <dd v-if="amountView(row.key).pending" class="invoice-muted">Pendiente</dd>
                <dd v-else>{{ amountView(row.key).text }}</dd>
              </div>
            </dl>

            <ul v-if="taxRows.length" class="invoice-taxes" aria-label="Impuestos">
              <li v-for="tax in taxRows" :key="tax.id">
                IVA {{ tax.vat_rate === null ? '—' : rateLabels[tax.vat_rate] }} · Base: {{ formatAmount(tax.base_amount) }} · Importe: {{ formatAmount(tax.amount) }}
              </li>
            </ul>

            <dl class="invoice-total">
              <dt>Total</dt>
              <dd v-if="amountView('total').pending" class="invoice-total-pending">Pendiente de cálculo</dd>
              <dd v-else>{{ amountView('total').text }}</dd>
            </dl>

            <p v-if="!amountsDefinitive" class="invoice-summary-note">Los importes se calculan al emitir.</p>
            <p v-if="emitHint" class="invoice-summary-note">{{ emitHint }}</p>
          </aside>
        </div>
      </div>

      <footer class="invoice-bar" aria-label="Acciones de la factura">
        <RouterLink
          v-tooltip.top="'Volver al historial'"
          to="/billing/invoices"
          class="invoice-icon-button"
          aria-label="Volver al historial"
        >
          <ArrowLeft :size="18" aria-hidden="true" />
        </RouterLink>

        <div v-if="ready" class="invoice-bar-actions">
          <button
            v-if="uncertain && invoice"
            v-tooltip.top="'Comprobar estado'"
            type="button"
            class="invoice-icon-button"
            aria-label="Comprobar estado"
            :disabled="busy"
            @click="checkInvoice"
          >
            <RefreshCw :size="18" aria-hidden="true" />
          </button>
          <button
            v-if="isDraftView"
            v-tooltip.top="'Guardar borrador'"
            type="submit"
            form="invoice-header-form"
            :class="['invoice-icon-button', { 'is-busy': busy }]"
            aria-label="Guardar borrador"
            :aria-busy="busy"
            :disabled="busy || uncertain || itemOpen || !activePoints.length"
          >
            <Save :size="18" aria-hidden="true" />
          </button>
          <button
            v-if="invoice && isDraftView"
            v-tooltip.top="'Emitir factura'"
            type="button"
            class="invoice-icon-button invoice-icon-button-primary"
            aria-label="Emitir factura"
            :disabled="emitDisabled"
            @click="confirmIssue = true"
          >
            <Send :size="18" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </div>

    <Dialog v-model:visible="confirmIssue" modal header="Confirmar emisión" :style="{ width: 'min(480px, 95vw)' }">
      <p>Se realizará una emisión interna dentro del ERP. El backend asignará el número y calculará los importes.</p>
      <div class="invoice-dialog-actions"><Button label="Confirmar emisión" :disabled="busy" :loading="busy" @click="emitInvoice" /><Button label="Cancelar" severity="secondary" outlined :disabled="busy" @click="confirmIssue = false" /></div>
    </Dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, RouterLink, useRouter } from 'vue-router'
import { AlertCircle, ArrowLeft, Building2, CalendarDays, CircleCheck, ClipboardList, FileText, Plus, ReceiptText, RefreshCw, Save, Send, UserRound } from '@lucide/vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tag from 'primevue/tag'
import Tooltip from 'primevue/tooltip'
import { invoiceTypes, taxTreatments as treatments, vatConditions, vatRates as rates } from '../../constants/billing.constants'
import { createInvoice, createInvoiceItem, deleteInvoiceItem, getInvoice, getInvoices, getPointsOfSale, issueInvoice, updateInvoice, updateInvoiceItem } from '../../services/billing.service'
import { clearSession } from '../../services/session.service'
import { useTaxLookup } from '../../composables/useTaxLookup'
import { activeCompany, selectCompany } from '../../stores/company.store'
import { showSaved } from '../../stores/saveConfirmation.store'
import '../../assets/css/InvoiceFormPage.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

/**
 * Convierte pares de valores y etiquetas en opciones.
 * @version 1.0
 * @author Agustin
 */
const options = entries => entries.map(([value, label]) => ({ value, label }))
const treatmentLabels = Object.fromEntries(treatments.map(option => [option.value, option.label]))
const rateLabels = Object.fromEntries(rates.map(option => [option.value, option.label]))
const invoiceTypeLabels = Object.fromEntries(invoiceTypes.map(option => [option.value, option.label]))
const statusLabels = { draft: 'Borrador', issued: 'Emitida', cancelled: 'Cancelada' }
const statusSeverity = { draft: 'secondary', issued: 'success', cancelled: 'danger' }
const amountFormat = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const headerFields = [
  { key: 'point_of_sale', label: 'Punto de venta', required: true, options: 'points' },
  { key: 'invoice_type', label: 'Tipo de factura', required: true, options: invoiceTypes },
  { key: 'concept', label: 'Concepto', required: true, options: options([[1, 'Productos'], [2, 'Servicios'], [3, 'Productos y Servicios']]) },
  { key: 'service_date_from', label: 'Servicio desde', type: 'date' }, { key: 'service_date_to', label: 'Servicio hasta', type: 'date' }, { key: 'due_date', label: 'Vencimiento', type: 'date' },
  { key: 'receiver_name', label: 'Nombre o razón social del receptor', required: true, maxlength: 255 },
  { key: 'receiver_vat_condition', label: 'Condición IVA del receptor', required: true, options: vatConditions },
  { key: 'receiver_document_type', label: 'Tipo de documento', required: true, options: options([[80, 'CUIT'], [86, 'CUIL'], [87, 'CDI'], [96, 'DNI']]) },
  { key: 'receiver_document_number', label: 'Número de documento', required: true, maxlength: 20 },
  { key: 'receiver_address', label: 'Domicilio del receptor', required: true, maxlength: 255 }
]
const itemFields = [
  { key: 'description', label: 'Descripción', required: true, maxlength: 255 }, { key: 'quantity', label: 'Cantidad', required: true },
  { key: 'unit_price', label: 'Precio unitario', required: true }, { key: 'discount', label: 'Descuento (%)' },
  { key: 'tax_treatment', label: 'Tratamiento fiscal', required: true, options: treatments }, { key: 'vat_rate', label: 'Alícuota IVA', options: rates }
]
const cTreatments = treatments.filter(option => option.value !== 'taxed')
// Los campos de la cabecera se muestran agrupados en secciones; headerFields sigue siendo la fuente de las validaciones
const fieldsByKey = Object.fromEntries(headerFields.map(field => [field.key, field]))
const headerSections = [
  { id: 'comprobante', title: 'Datos del comprobante', icon: FileText, keys: ['invoice_type', 'point_of_sale', 'concept'] },
  { id: 'periodo', title: 'Período', icon: CalendarDays, keys: ['service_date_from', 'service_date_to', 'due_date'] },
  { id: 'receptor', title: 'Receptor', icon: UserRound, keys: ['receiver_document_type', 'receiver_document_number', 'receiver_name', 'receiver_vat_condition', 'receiver_address'] }
]
const amountRows = [
  { key: 'net_taxed', label: 'Neto gravado' },
  { key: 'net_untaxed', label: 'Neto no gravado' },
  { key: 'net_exempt', label: 'Exento' },
  { key: 'vat_amount', label: 'IVA' }
]
/**
 * Prepara los valores iniciales de la cabecera de factura.
 * @version 1.0
 * @author Agustin
 */
const emptyHeader = () => ({ point_of_sale: null, invoice_type: null, concept: null, service_date_from: '', service_date_to: '', due_date: '', receiver_name: '', receiver_vat_condition: null, receiver_document_type: null, receiver_document_number: '', receiver_address: '' })
/**
 * Prepara los valores iniciales de un ítem.
 * @version 1.0
 * @author Agustin
 */
const emptyItem = () => ({ description: '', quantity: '', unit_price: '', discount: '0.00', tax_treatment: null, vat_rate: null })
const form = reactive(emptyHeader())
const item = reactive(emptyItem())
const errors = ref({})
const itemErrors = ref({})
const router = useRouter()
const points = ref([])
const drafts = ref([])
const invoice = ref(null)
const itemId = ref(null)
const itemOpen = ref(false)
const loading = ref(false)
const busy = ref(false)
const loadError = ref('')
const missingProfile = ref(false)
const errorMessage = ref('')
const uncertain = ref(false)
const uncertainMessage = ref('')
const confirmIssue = ref(false)
const savedHeader = ref(JSON.stringify(emptyHeader()))
const activePoints = computed(() => points.value.filter(point => point.is_active).map(point => ({ value: point.id, label: point.number })))
const isInvoiceC = computed(() => invoice.value?.invoice_type === 11)
const visibleItemFields = computed(() => isInvoiceC.value ? itemFields.filter(field => field.key !== 'vat_rate') : itemFields)
const incompatibleItems = computed(() => isInvoiceC.value && isDraftView.value ? invoice.value.items.filter(entry => entry.tax_treatment === 'taxed' || entry.vat_rate !== null) : [])
const headerDirty = computed(() => JSON.stringify(form) !== savedHeader.value)
const hasUnsaved = computed(() => headerDirty.value || itemOpen.value || busy.value)
let generation = 0
let restoringCompany = false

const { state: taxLookupState, reset: resetTaxLookup } = useTaxLookup({
  cuit: () => form.receiver_document_type === 80 ? form.receiver_document_number : '',
  enabled: () => !invoice.value,
  fields: {
    legal_name: { get: () => form.receiver_name, set: value => { form.receiver_name = value }, empty: '' },
    vat_condition: { get: () => form.receiver_vat_condition, set: value => { form.receiver_vat_condition = value }, empty: null },
  },
  onUnauthorized: unauthorized,
})

// Estado de la pantalla, solo para presentación
const ready = computed(() => !!activeCompany.value && !loading.value && !loadError.value)
const isDraftView = computed(() => !(invoice.value && invoice.value.status !== 'draft'))
const pendingChanges = computed(() => headerDirty.value || itemOpen.value)
const hasAlerts = computed(() => uncertain.value || !!errorMessage.value || !activePoints.value.length)
const emitDisabled = computed(() =>
  busy.value || uncertain.value || !invoice.value || itemOpen.value || headerDirty.value || !invoice.value.items.length || incompatibleItems.value.length > 0 || !activePoints.value.some(point => point.value === form.point_of_sale)
)
const lookupMessage = computed(() => {
  if (!taxLookupState.value) return ''
  if (taxLookupState.value === 'loading') return 'Consultando datos fiscales...'
  if (taxLookupState.value === 'success') return 'Datos fiscales consultados.'
  return 'No se pudieron obtener datos fiscales. Podés completarlos manualmente.'
})
const headerSubtitle = computed(() => {
  if (!activeCompany.value) return 'Creá y emití facturas internas para la compañía activa.'
  const company = activeCompany.value.name
  if (!invoice.value) return `Nueva factura · ${company}`
  if (invoice.value.status === 'draft') return `Borrador #${invoice.value.id} · ${company}`
  return `${invoice.value.formatted_number ? `Factura ${invoice.value.formatted_number}` : `Factura #${invoice.value.id}`} · ${company}`
})

// Resumen lateral: usa solo lo que entrega el backend, sin cálculos fiscales
const summaryType = computed(() => invoiceTypeLabels[form.invoice_type] ?? null)
const summaryPoint = computed(() => activePoints.value.find(point => point.value === form.point_of_sale)?.label ?? invoice.value?.point_of_sale_number ?? null)
const itemsCount = computed(() => (invoice.value ? invoice.value.items.length : null))
const taxRows = computed(() => invoice.value?.taxes ?? [])
const amountsDefinitive = computed(() => !!invoice.value && invoice.value.status !== 'draft')
const amountsLabel = computed(() => {
  if (amountsDefinitive.value) return 'Definitivos'
  return [...amountRows.map(row => row.key), 'total'].some(key => !amountView(key).pending) ? 'Preliminares' : 'Pendientes de cálculo'
})
// Explica por qué no se puede emitir cuando la causa es previsible
const emitHint = computed(() => {
  if (!invoice.value || !isDraftView.value) return ''
  if (headerDirty.value) return 'Guardá los cambios del borrador para poder emitir.'
  if (itemOpen.value) return 'Terminá de cargar el ítem para poder emitir.'
  if (!invoice.value.items.length) return 'Agregá al menos un ítem para poder emitir.'
  if (incompatibleItems.value.length) return 'Revisá los ítems incompatibles: una Factura C no puede discriminar IVA.'
  if (!activePoints.value.some(point => point.value === form.point_of_sale)) return 'Elegí un punto de venta activo para poder emitir.'
  return ''
})

/**
 * Devuelve los campos de una sección de la cabecera.
 * @version 1.0
 * @author Thiago
 */
function sectionFields(section) {
  return section.keys.map(key => fieldsByKey[key])
}

/**
 * Convierte un error de campo (texto o lista de textos) en un texto para mostrar.
 * @version 1.0
 * @author Thiago
 */
function errorText(value) {
  return Array.isArray(value) ? value.join(' ') : value
}

/**
 * Formatea un importe que entrega el backend para mostrarlo (formato es-AR), sin calcular nada.
 * @version 1.0
 * @author Thiago
 */
function formatAmount(value) {
  return amountFormat.format(Number(value))
}

/**
 * Formatea una fecha ISO (AAAA-MM-DD) para mostrarla en pantalla.
 * @version 1.0
 * @author Thiago
 */
function formatDate(value) {
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

/**
 * Indica cómo mostrar un importe del comprobante: en un borrador los importes en cero no son un valor real, sino cálculo pendiente.
 * @version 1.0
 * @author Thiago
 */
function amountView(key) {
  const raw = invoice.value?.[key]
  if (raw === undefined || raw === null) return { pending: true, text: '' }
  if (!amountsDefinitive.value && Number(raw) === 0) return { pending: true, text: '' }
  return { pending: false, text: formatAmount(raw) }
}

/**
 * Confirma si se pueden descartar los cambios pendientes.
 * @version 1.0
 * @author Agustin
 */
function allowDiscard() {
  return !hasUnsaved.value || window.confirm('Hay cambios sin guardar o una operación en curso. ¿Querés continuar?')
}
/**
 * Advierte antes de abandonar la página con cambios pendientes.
 * @version 1.0
 * @author Agustin
 */
function beforeUnload(event) { if (hasUnsaved.value) { event.preventDefault(); event.returnValue = '' } }
window.addEventListener('beforeunload', beforeUnload)
onBeforeRouteLeave(() => allowDiscard())
onBeforeUnmount(() => { generation++; window.removeEventListener('beforeunload', beforeUnload) })

watch(activeCompany, (company, previous) => {
  if (restoringCompany) return
  if (previous && !allowDiscard()) {
    restoringCompany = true
    selectCompany(previous)
    restoringCompany = false
    return
  }
  generation++
  reset()
  loadInitial()
}, { immediate: true, flush: 'sync' })

/**
 * Restablece los datos y estados de la pantalla.
 * @version 1.0
 * @author Agustin
 */
function reset() {
  Object.assign(form, emptyHeader())
  resetTaxLookup()
  savedHeader.value = JSON.stringify(form)
  points.value = []; drafts.value = []; invoice.value = null; itemOpen.value = false
  errors.value = {}; itemErrors.value = {}; errorMessage.value = ''
  uncertain.value = false; uncertainMessage.value = ''; confirmIssue.value = false
}

/**
 * Gestiona una respuesta de sesión inválida.
 * @version 1.0
 * @author Agustin
 */
function unauthorized(error) {
  if (error.status !== 401 || error.code !== 'NEX-USR-010') return false
  clearSession(); router.push('/login'); return true
}

/**
 * Carga los datos iniciales de la compañía activa.
 * @version 1.0
 * @author Agustin
 */
async function loadInitial() {
  const version = ++generation
  loadError.value = ''; missingProfile.value = false
  if (!activeCompany.value) { loading.value = false; return }
  loading.value = true
  try {
    const companyId = activeCompany.value.id
    const [pointResult, draftResult] = await Promise.all([getPointsOfSale(companyId), getInvoices(companyId, { status: 'draft' })])
    if (version !== generation) return
    points.value = pointResult
    drafts.value = draftResult.map(draft => ({ id: draft.id, label: `#${draft.id} · ${draft.invoice_type_display} · ${draft.receiver_name}` }))
  } catch (error) {
    if (version !== generation || unauthorized(error)) return
    if (error.status === 404 && error.message === 'No FiscalProfile matches the given query.') { missingProfile.value = true; loadError.value = 'Configurá el perfil fiscal antes de crear facturas.' }
    else if (error.status === 403) loadError.value = 'No tenés permiso para consultar los datos de esta compañía.'
    else loadError.value = 'No se pudieron cargar los datos de facturación. Intentá nuevamente.'
  } finally { if (version === generation) loading.value = false }
}

/**
 * Carga los datos de una factura en la pantalla.
 * @version 1.0
 * @author Agustin
 */
function applyInvoice(result) {
  invoice.value = result
  for (const key of Object.keys(form)) form[key] = result[key] ?? (key.endsWith('_date') || key.startsWith('service_date_') ? '' : result[key])
  savedHeader.value = JSON.stringify(form)
  itemOpen.value = false; errors.value = {}; itemErrors.value = {}
}

/**
 * Retoma un borrador de factura seleccionado.
 * @version 1.0
 * @author Agustin
 */
async function resumeDraft(id) {
  if (!id || busy.value || !allowDiscard()) return
  await fetchInvoice(id)
}
/**
 * Consulta una factura y actualiza el formulario.
 * @version 1.0
 * @author Agustin
 */
async function fetchInvoice(id) {
  const version = generation
  busy.value = true; errorMessage.value = ''
  try {
    const result = await getInvoice(activeCompany.value.id, id)
    if (version !== generation) return
    applyInvoice(result); uncertain.value = false; uncertainMessage.value = ''
  } catch (error) {
    if (version === generation && !unauthorized(error)) errorMessage.value = error.status === 403 ? 'No tenés permiso para consultar esta factura.' : error.status === 404 ? 'No se encontró la factura.' : 'No se pudo consultar la factura. Intentá nuevamente.'
  } finally { busy.value = false }
}
/**
 * Comprueba el estado de la factura actual.
 * @version 1.0
 * @author Agustin
 */
function checkInvoice() { if (invoice.value && allowDiscard()) fetchInvoice(invoice.value.id) }
/**
 * Inicia una nueva factura tras confirmar los cambios pendientes.
 * @version 1.0
 * @author Agustin
 */
function newInvoice() { if (!allowDiscard()) return; reset(); loadInitial() }

/**
 * Presenta los errores devueltos por el servidor.
 * @version 1.0
 * @author Agustin
 */
function displayError(error, target) {
  if (unauthorized(error)) return
  if (error.status === 400) {
    target.value = error.errors || {}
    errorMessage.value = 'Revisá los datos indicados por el servidor.'
    const fields = target === errors ? headerFields : itemFields
    const other = Object.entries(target.value).filter(([key]) => !fields.some(field => field.key === key)).flatMap(([key, value]) => (Array.isArray(value) ? value : [value]).map(message => `${key}: ${message}`))
    if (other.length) errorMessage.value += ` ${other.join(' ')}`
  } else if (error.status === 403) errorMessage.value = 'No tenés permiso para realizar esta operación.'
  else if (error.status === 404) errorMessage.value = 'No se encontró la factura o la configuración fiscal.'
  else errorMessage.value = 'No se pudo completar la operación. Intentá nuevamente.'
}

/**
 * Valida y guarda la cabecera del borrador.
 * @version 1.0
 * @author Agustin
 */
async function saveHeader() {
  if (busy.value || uncertain.value || itemOpen.value || !activeCompany.value) return
  errors.value = {}; errorMessage.value = ''
  for (const field of headerFields.filter(field => field.required)) if (form[field.key] === null || !String(form[field.key]).trim()) errors.value[field.key] = 'Este campo es obligatorio.'
  if (Object.keys(errors.value).length) return
  const version = generation; const companyId = activeCompany.value.id; const creating = !invoice.value
  const payload = { ...form, service_date_from: form.service_date_from || null, service_date_to: form.service_date_to || null, due_date: form.due_date || null }
  busy.value = true
  try {
    const result = creating ? await createInvoice(companyId, payload) : await updateInvoice(companyId, invoice.value.id, payload)
    if (version !== generation) return
    applyInvoice(result); showSaved(`Borrador #${result.id} guardado correctamente.`)
    if (creating) drafts.value.unshift({ id: result.id, label: `#${result.id} · ${result.invoice_type_display} · ${result.receiver_name}` })
  } catch (error) {
    if (version !== generation) return
    if (!error.status || error.status >= 500) { uncertain.value = true; uncertainMessage.value = creating ? 'No se pudo confirmar si se creó el borrador. Consultá Comprobantes antes de intentar crear otro.' : 'No se pudo confirmar si se guardó el borrador. Comprobá su estado antes de continuar.' }
    else displayError(error, errors)
  } finally { busy.value = false }
}

/**
 * Prepara el formulario para agregar un ítem.
 * @version 1.0
 * @author Agustin
 */
function addItem() { if (itemOpen.value && !allowDiscard()) return; Object.assign(item, emptyItem()); if (isInvoiceC.value) item.tax_treatment = 'not_discriminated'; itemId.value = null; itemErrors.value = {}; itemOpen.value = true }
/**
 * Carga un ítem existente en el formulario de edición.
 * @version 1.0
 * @author Agustin
 */
function editItem(data) { if (itemOpen.value && !allowDiscard()) return; for (const key of Object.keys(item)) item[key] = data[key]; itemId.value = data.id; itemErrors.value = {}; itemOpen.value = true }
/**
 * Valida y guarda el ítem del borrador.
 * @version 1.0
 * @author Agustin
 */
async function saveItem() {
  if (busy.value || uncertain.value) return
  itemErrors.value = {}; errorMessage.value = ''
  for (const field of itemFields.filter(field => field.required)) if (item[field.key] === null || !String(item[field.key]).trim()) itemErrors.value[field.key] = 'Este campo es obligatorio.'
  if (isInvoiceC.value && item.tax_treatment === 'taxed') itemErrors.value.tax_treatment = 'Seleccioná un tratamiento compatible con Factura C.'
  if (item.quantity && (!/^\d{1,8}(\.\d{1,2})?$/.test(item.quantity) || !/[1-9]/.test(item.quantity))) itemErrors.value.quantity = 'Ingresá una cantidad positiva con hasta dos decimales.'
  if (item.unit_price && !/^\d{1,12}(\.\d{1,2})?$/.test(item.unit_price)) itemErrors.value.unit_price = 'Ingresá un precio no negativo con hasta dos decimales.'
  if (item.discount && (!/^\d{1,3}(\.\d{1,2})?$/.test(item.discount) || Number(item.discount) > 100)) itemErrors.value.discount = 'Ingresá un descuento entre 0 y 100, con hasta dos decimales.'
  if (Object.keys(itemErrors.value).length) return
  const version = generation; const companyId = activeCompany.value.id; const invoiceId = invoice.value.id; const id = itemId.value
  busy.value = true
  try {
    const payload = { ...item, discount: item.discount || '0.00', vat_rate: item.tax_treatment === 'taxed' ? item.vat_rate : null }
    const result = id === null ? await createInvoiceItem(companyId, invoiceId, payload) : await updateInvoiceItem(companyId, invoiceId, id, payload)
    if (version !== generation) return
    if (id === null) invoice.value.items.push(result)
    else invoice.value.items.splice(invoice.value.items.findIndex(entry => entry.id === id), 1, result)
    itemOpen.value = false; showSaved('Ítem guardado correctamente.')
  } catch (error) {
    if (version !== generation) return
    if (!error.status || error.status >= 500) { uncertain.value = true; uncertainMessage.value = 'No se pudo confirmar si se guardó el ítem. Comprobá el estado antes de continuar.' }
    else displayError(error, itemErrors)
  } finally { busy.value = false }
}
/**
 * Elimina un ítem del borrador.
 * @version 1.0
 * @author Agustin
 */
async function removeItem(entry) {
  if (busy.value || uncertain.value || !window.confirm('¿Quitar este ítem del borrador?')) return
  const version = generation; const companyId = activeCompany.value.id; const invoiceId = invoice.value.id
  busy.value = true; errorMessage.value = ''
  try {
    await deleteInvoiceItem(companyId, invoiceId, entry.id)
    if (version !== generation) return
    invoice.value.items = invoice.value.items.filter(value => value.id !== entry.id)
    if (itemId.value === entry.id) itemOpen.value = false
    showSaved('Ítem eliminado.')
  } catch (error) {
    if (version !== generation) return
    if (!error.status || error.status >= 500) { uncertain.value = true; uncertainMessage.value = 'No se pudo confirmar si se eliminó el ítem. Comprobá el estado antes de continuar.' }
    else displayError(error, itemErrors)
  } finally { busy.value = false }
}
/**
 * Solicita la emisión interna de la factura.
 * @version 1.0
 * @author Agustin
 */
async function emitInvoice() {
  if (busy.value || uncertain.value || !invoice.value || headerDirty.value || itemOpen.value || incompatibleItems.value.length) return
  const version = generation; const companyId = activeCompany.value.id; const invoiceId = invoice.value.id
  busy.value = true; errorMessage.value = ''
  try {
    const result = await issueInvoice(companyId, invoiceId)
    if (version !== generation) return
    applyInvoice(result); confirmIssue.value = false; showSaved('Factura emitida internamente.')
  } catch (error) {
    if (version !== generation) return
    confirmIssue.value = false
    if (!error.status || error.status >= 500) { uncertain.value = true; uncertainMessage.value = 'No se pudo confirmar la emisión. Comprobá el estado antes de volver a intentar.' }
    else if (error.status === 400 && ['receivable_account', 'revenue_account', 'vat_account'].some(key => error.errors?.[key])) {
      const names = { receivable_account: 'créditos por ventas', revenue_account: 'ingresos', vat_account: 'IVA' }
      const missing = Object.keys(names).filter(key => error.errors[key]).map(key => names[key]).join(', ')
      errorMessage.value = `Revisá la configuración contable del perfil fiscal: la cuenta de ${missing} debe estar activa y ser del tipo correspondiente. Configurala en el perfil fiscal de la compañía y volvé a intentar.`
    } else displayError(error, errors)
  } finally { busy.value = false }
}
</script>
