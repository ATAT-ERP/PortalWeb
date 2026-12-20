<template>
  <div class="journal-page">
    <header class="journal-header">
      <span class="journal-header-icon" aria-hidden="true"><ScrollText :size="24" /></span>
      <div class="journal-header-text">
        <h1>Asientos contables</h1>
        <p>Registrá operaciones manuales y consultá el historial de la compañía activa.</p>
      </div>
    </header>

    <section class="journal-card" aria-labelledby="journal-title">
      <h2 id="journal-title" class="journal-sr-only">Listado de asientos contables</h2>

      <div v-if="!activeCompany" class="journal-empty">
        <span class="journal-empty-icon" aria-hidden="true"><Building2 :size="26" /></span>
        <p class="journal-empty-title">Seleccioná una compañía para ver sus asientos contables.</p>
        <RouterLink to="/companies" class="journal-link">Ir a Compañías</RouterLink>
      </div>

      <template v-else>
        <div class="journal-tabs" role="tablist" aria-label="Estado de asientos">
          <button
            v-for="tab in tabs"
            :key="tab.value"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab.value"
            :class="['journal-tab', `journal-tab-${tab.value.toLowerCase()}`, { 'is-active': activeTab === tab.value }]"
            @click="activeTab = tab.value"
          >
            <component :is="tab.icon" :size="15" aria-hidden="true" />
            <span>{{ tab.label }}</span>
          </button>
        </div>

        <div class="journal-toolbar">
          <form class="journal-filters" role="search" @submit.prevent="loadAll">
            <div class="journal-filter journal-filter-source">
              <label for="journal-source">Origen</label>
              <Select v-model="filters.source_type" class="journal-input" input-id="journal-source" :options="journalEntrySources" option-label="label" option-value="value" placeholder="Todos" show-clear />
            </div>
            <div class="journal-filter journal-filter-date">
              <label for="journal-from">Desde</label>
              <InputText id="journal-from" v-model="filters.accounting_date_from" class="journal-input" type="date" />
            </div>
            <div class="journal-filter journal-filter-date">
              <label for="journal-to">Hasta</label>
              <InputText id="journal-to" v-model="filters.accounting_date_to" class="journal-input" type="date" />
            </div>
            <div class="journal-toolbar-actions">
              <Button type="submit" class="journal-icon-btn journal-icon-btn-search" :loading="isLoading" :disabled="isLoading" aria-label="Buscar" title="Buscar">
                <Search :size="17" aria-hidden="true" />
              </Button>
              <Button type="button" class="journal-icon-btn journal-icon-btn-muted" severity="secondary" outlined :disabled="isLoading" aria-label="Limpiar filtros" title="Limpiar filtros" @click="clearFilters">
                <Eraser :size="17" aria-hidden="true" />
              </Button>
              <Button type="button" class="journal-icon-btn journal-icon-btn-muted" severity="secondary" outlined :disabled="isLoading" aria-label="Actualizar resultados" title="Actualizar resultados" @click="loadAll">
                <RefreshCw :size="17" aria-hidden="true" />
              </Button>
              <span class="journal-toolbar-sep" aria-hidden="true"></span>
              <Button type="button" class="journal-icon-btn journal-icon-btn-primary" aria-label="Nuevo asiento" title="Nuevo asiento" @click="openCreate">
                <Plus :size="17" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </div>

        <div class="journal-list-meta">
          <p class="journal-hint">Se muestran los asientos de la compañía activa en orden cronológico.</p>
          <span class="journal-count">{{ filteredEntries.length }} {{ filteredEntries.length === 1 ? 'resultado' : 'resultados' }}</span>
        </div>

        <p v-if="isLoading && displayedEntries.length === 0" class="journal-state" role="status">Cargando asientos...</p>
        <div v-else-if="listError" class="journal-message journal-message-error" role="alert">
          {{ listError }}
          <button type="button" class="journal-retry" @click="loadAll">Reintentar</button>
        </div>
        <p v-else-if="displayedEntries.length === 0" class="journal-state">
          {{ hasActiveFilters ? 'No se encontraron asientos con esos filtros.' : emptyMessage }}
        </p>

        <template v-else>
          <div class="journal-entry-grid">
            <article v-for="item in pagedEntries" :key="item._key" class="journal-entry-card">
              <div class="journal-entry-top">
                <div class="journal-entry-head">
                  <p class="journal-entry-number">Asiento N.º {{ item.number }}</p>
                  <p class="journal-entry-date">{{ formatDate(item.accounting_date) }}</p>
                </div>
                <span :class="['journal-status-pill', `journal-status-pill-${item.status.toLowerCase()}`]">
                  <component :is="statusIcon[item.status]" :size="13" aria-hidden="true" />
                  <span>{{ statusLabels[item.status] }}</span>
                </span>
              </div>

              <p class="journal-entry-description">{{ item.description }}</p>
              <p v-if="relatedText(item)" class="journal-related">{{ relatedText(item) }}</p>

              <div class="journal-entry-meta">
                <span class="journal-entry-meta-item">
                  <span class="journal-entry-meta-label">Origen</span>
                  <span class="journal-entry-meta-value">{{ sourceLabels[item.source_type] }}</span>
                </span>
                <span v-if="item.currency" class="journal-entry-meta-sep" aria-hidden="true"></span>
                <span v-if="item.currency" class="journal-entry-meta-item">
                  <span class="journal-entry-meta-label">Moneda</span>
                  <span class="journal-entry-meta-value">{{ item.currency }}</span>
                </span>
              </div>

              <div class="journal-entry-footer">
                <span class="journal-entry-id">#{{ item.id }}</span>
                <Button type="button" class="journal-icon-btn journal-icon-btn-view" severity="secondary" text aria-label="Ver detalle" title="Ver detalle" @click="openEntry(item)">
                  <Eye :size="18" aria-hidden="true" />
                </Button>
              </div>
            </article>
          </div>

          <Paginator
            v-if="filteredEntries.length > pageRows"
            v-model:first="pageFirst"
            :rows="pageRows"
            :total-records="filteredEntries.length"
            :rows-per-page-options="[12, 24, 48]"
            @page="onPage"
          />
        </template>
      </template>
    </section>

    <Dialog v-model:visible="detailVisible" modal :header="detailHeader" :style="{ width: 'min(900px, 95vw)' }" @hide="closeDetail">
      <p v-if="loadingDetail" class="journal-state" role="status">Cargando detalle...</p>
      <p v-else-if="detailError" class="journal-message journal-message-error" role="alert">{{ detailError }}</p>

      <div v-else-if="entry" class="journal-detail">
        <div class="journal-detail-meta">
          <div>
            <p class="journal-detail-number">Asiento N.º {{ entry.number }}</p>
            <p class="journal-detail-description">{{ entry.description }}</p>
          </div>
          <span :class="['journal-status-pill', `journal-status-pill-${entry.status.toLowerCase()}`]">
            <component :is="statusIcon[entry.status]" :size="13" aria-hidden="true" />
            <span>{{ statusLabels[entry.status] }}</span>
          </span>
        </div>

        <dl class="journal-detail-grid">
          <div><dt>Fecha contable</dt><dd>{{ formatDate(entry.accounting_date) }}</dd></div>
          <div><dt>Origen</dt><dd>{{ sourceLabels[entry.source_type] }}<template v-if="entry.source_id !== null"> · ID {{ entry.source_id }}</template></dd></div>
          <div><dt>Moneda</dt><dd>{{ entry.currency }}</dd></div>
          <div><dt>Registrado</dt><dd>{{ formatDateTime(entry.created_at) }}</dd></div>
          <div v-if="relatedText(entry)"><dt>Relacionado</dt><dd>{{ relatedText(entry) }}</dd></div>
        </dl>

        <h3 class="journal-detail-section-title">Movimientos contables</h3>
        <div class="journal-lines">
          <div class="journal-line-row journal-line-head">
            <span>Cuenta</span>
            <span>Concepto</span>
            <span class="journal-line-amount">Debe</span>
            <span class="journal-line-amount">Haber</span>
          </div>
          <div v-for="line in entry.lines" :key="line.id" class="journal-line-row">
            <span class="journal-line-account"><span class="journal-account-code">{{ line.account_code }}</span> {{ line.account_name }}</span>
            <span class="journal-line-concept">{{ line.description }}</span>
            <span class="journal-line-amount" data-label="Debe">{{ lineAmount(line.debit) }}</span>
            <span class="journal-line-amount" data-label="Haber">{{ lineAmount(line.credit) }}</span>
          </div>
          <p v-if="entry.lines.length === 0" class="journal-state" style="padding: 0.9rem;">Este asiento no tiene movimientos.</p>
        </div>

        <dl class="journal-totals">
          <div><dt>Total Debe</dt><dd>{{ formatAmount(totals.debit) }}</dd></div>
          <div><dt>Total Haber</dt><dd>{{ formatAmount(totals.credit) }}</dd></div>
        </dl>

        <p v-if="actionError" class="journal-message journal-message-error" role="alert">{{ actionError }}</p>

        <div v-if="pendingAction" class="journal-confirm" role="group" aria-labelledby="journal-confirm-title">
          <h3 id="journal-confirm-title">{{ pendingAction === 'reverse' ? 'Confirmar reversión' : 'Confirmar publicación' }}</h3>
          <p v-if="pendingAction === 'reverse'">
            Se creará un asiento nuevo con los importes de Debe y Haber intercambiados y fecha del día, y este asiento quedará como Revertido. Esta operación no se puede deshacer.
          </p>
          <p v-else>
            Al publicar, el asiento pasa a ser inmutable y forma parte del historial contable. Se valida que tenga al menos dos movimientos, que el Debe sea igual al Haber y que las cuentas estén activas. Esta operación no se puede deshacer.
          </p>
          <p v-if="pendingAction === 'publish' && (entry.lines.length < 2 || totals.debit !== totals.credit)" class="journal-message journal-message-error" role="alert">
            {{ entry.lines.length < 2 ? 'Este borrador necesita al menos dos movimientos para publicarse.' : 'Este borrador está desbalanceado y no se puede publicar.' }}
          </p>
          <div class="journal-actions">
            <Button type="button" label="Cancelar" severity="secondary" outlined :disabled="isActing" @click="pendingAction = null" />
            <Button type="button" :loading="isActing" :disabled="isActing || (pendingAction === 'publish' && (entry.lines.length < 2 || totals.debit !== totals.credit))" @click="runAction">
              {{ isActing ? 'Procesando...' : pendingAction === 'reverse' ? 'Revertir asiento' : 'Publicar asiento' }}
            </Button>
          </div>
        </div>
        <div v-else-if="entry.status !== 'REVERSED'" class="journal-actions">
          <Button v-if="entry.status === 'DRAFT'" type="button" @click="pendingAction = 'publish'">
            <Check :size="16" aria-hidden="true" /> Publicar
          </Button>
          <Button v-if="entry.status === 'POSTED'" type="button" severity="secondary" outlined @click="pendingAction = 'reverse'">
            <Undo2 :size="16" aria-hidden="true" /> Revertir
          </Button>
        </div>
      </div>
    </Dialog>

    <Dialog v-model:visible="createVisible" modal header="Nuevo asiento" :style="{ width: 'min(980px, 96vw)' }" @hide="resetDraftForm">
      <form class="journal-form" @submit.prevent="saveDraft">
        <div v-if="accountsError" class="journal-message journal-message-error" role="alert">{{ accountsError }} <button type="button" class="journal-retry" @click="loadAccounts">Reintentar</button></div>
        <p v-else-if="isLoadingAccounts" class="journal-state" role="status">Cargando cuentas...</p>
        <p v-else-if="activeAccounts.length === 0" class="journal-state">No hay cuentas activas para esta compañía. <RouterLink to="/accounting/chart-of-accounts" class="journal-link">Ir al plan de cuentas</RouterLink></p>

        <section class="journal-form-section">
          <div class="journal-form-section-head">
            <h3 class="journal-form-section-title">Información general</h3>
            <p class="journal-form-section-hint">Datos principales del asiento.</p>
          </div>
          <div class="journal-form-grid">
            <label class="journal-field journal-field-date">
              <span class="journal-field-label">Fecha contable</span>
              <InputText v-model="draftForm.accounting_date" class="journal-input" type="date" required :disabled="isSavingDraft" />
            </label>
            <label class="journal-field journal-field-currency">
              <span class="journal-field-label">Moneda</span>
              <Select v-model="draftForm.currency" class="journal-input" :options="currencyOptions" option-label="label" option-value="value" :disabled="isSavingDraft" />
            </label>
            <label class="journal-field journal-field-description">
              <span class="journal-field-label">Descripción</span>
              <InputText v-model="draftForm.description" class="journal-input" placeholder="Ej.: Cobro de factura a cliente" required :disabled="isSavingDraft" />
            </label>
          </div>
        </section>

        <section class="journal-form-section">
          <div class="journal-form-section-head journal-form-section-head-row">
            <div>
              <h3 class="journal-form-section-title">Movimientos contables</h3>
              <p class="journal-form-section-hint">Cargá las cuentas y los importes del asiento.</p>
            </div>
            <div class="journal-form-section-tools">
              <Button v-tooltip.top="'Descargar plantilla Excel'" type="button" class="journal-icon-btn journal-icon-btn-muted" severity="secondary" outlined aria-label="Descargar plantilla Excel" title="Descargar plantilla Excel" :loading="isDownloadingTemplate" :disabled="isDownloadingTemplate || !activeCompany" @click="downloadTemplate">
                <FileDown :size="17" aria-hidden="true" />
              </Button>
              <input
                ref="importInput"
                class="journal-import-input"
                type="file"
                :accept="importAccept"
                aria-hidden="true"
                tabindex="-1"
                @change="handleImportFile"
              />
              <Button
                type="button"
                class="journal-icon-btn journal-icon-btn-import"
                aria-label="Importar movimientos desde Excel"
                v-tooltip.top="'Importar movimientos desde Excel'"
                title="Importar movimientos desde Excel"
                :loading="isImporting"
                :disabled="isSavingDraft || isImporting || isLoadingAccounts"
                @click="openImportPicker"
              >
                <FileUp :size="17" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <p v-if="isImporting" class="journal-import-status" role="status">Importando movimientos...</p>
          <p v-if="importError" class="journal-message journal-message-error" role="alert">{{ importError }}</p>

          <div class="journal-movements">
            <article v-for="(line, index) in draftForm.lines" :key="line.rowId" class="journal-movement">
              <div class="journal-movement-head">
                <span class="journal-movement-id">Movimiento {{ String(index + 1).padStart(2, '0') }}</span>
                <button
                  type="button"
                  class="journal-movement-remove"
                  :disabled="isSavingDraft || isImporting"
                  aria-label="Quitar movimiento"
                  title="Quitar movimiento"
                  @click="draftForm.lines.splice(index, 1)"
                >
                  <Trash2 :size="15" aria-hidden="true" />
                </button>
              </div>
              <div class="journal-movement-grid">
                <label class="journal-field journal-movement-account">
                  <span class="journal-field-label">Cuenta contable</span>
                  <Select v-model="line.account" class="journal-input" :options="activeAccountOptions" option-label="label" option-value="value" placeholder="Seleccioná una cuenta" filter :disabled="isSavingDraft || isImporting || isLoadingAccounts" />
                </label>
                <label class="journal-field journal-movement-amount">
                  <span class="journal-field-label">Debe</span>
                  <InputText v-model="line.debit" class="journal-input journal-input-amount" type="number" min="0" step="0.01" placeholder="0,00" inputmode="decimal" :disabled="isSavingDraft || isImporting" />
                </label>
                <label class="journal-field journal-movement-amount">
                  <span class="journal-field-label">Haber</span>
                  <InputText v-model="line.credit" class="journal-input journal-input-amount" type="number" min="0" step="0.01" placeholder="0,00" inputmode="decimal" :disabled="isSavingDraft || isImporting" />
                </label>
                <label class="journal-field journal-movement-concept">
                  <span class="journal-field-label">Concepto <span class="journal-field-optional">(opcional)</span></span>
                  <InputText v-model="line.description" class="journal-input" placeholder="Si lo dejás vacío, se usa la descripción del asiento" :disabled="isSavingDraft || isImporting" />
                </label>
              </div>
            </article>

            <button type="button" class="journal-add-movement" :disabled="isSavingDraft || isImporting" aria-label="Agregar movimiento" title="Agregar movimiento" @click="addLine">
              <CirclePlus :size="17" aria-hidden="true" />
              <span>Agregar movimiento</span>
            </button>
          </div>
        </section>

        <section class="journal-form-section journal-form-summary">
          <div class="journal-form-section-head">
            <h3 class="journal-form-section-title">Resumen</h3>
            <p class="journal-form-section-hint">Revisá el balance antes de guardar el borrador.</p>
          </div>
          <div class="journal-summary-grid">
            <div class="journal-summary-item">
              <span class="journal-summary-label">Total Debe</span>
              <span class="journal-summary-value">{{ moneyText(draftTotals.debit) }}</span>
            </div>
            <div class="journal-summary-item">
              <span class="journal-summary-label">Total Haber</span>
              <span class="journal-summary-value">{{ moneyText(draftTotals.credit) }}</span>
            </div>
            <div class="journal-summary-item">
              <span class="journal-summary-label">Diferencia</span>
              <span class="journal-summary-value">{{ moneyText(draftTotals.difference) }}</span>
            </div>
            <div class="journal-summary-item journal-summary-status" :class="`journal-summary-status-${draftStatus.kind}`">
              <span class="journal-summary-label">Estado</span>
              <span class="journal-summary-value journal-summary-value-status">
                <component :is="draftStatus.icon" :size="15" aria-hidden="true" />
                <span>{{ draftStatus.label }}</span>
              </span>
            </div>
          </div>
          <p class="journal-summary-note">{{ draftStatus.note }}</p>
        </section>

        <p v-if="draftError" class="journal-message journal-message-error" role="alert">{{ draftError }}</p>

        <div class="journal-form-actions">
          <Button type="button" class="journal-cancel-btn" severity="secondary" outlined :disabled="isSavingDraft" aria-label="Cancelar" title="Cancelar" @click="createVisible = false">
            <X :size="16" aria-hidden="true" />
            <span>Cancelar</span>
          </Button>
          <Button type="submit" class="journal-save-btn" :loading="isSavingDraft" :disabled="isSavingDraft || isImporting || isLoadingAccounts || activeAccounts.length === 0" aria-label="Guardar borrador" title="Guardar borrador">
            <Save :size="16" aria-hidden="true" />
            <span>{{ isSavingDraft ? 'Guardando...' : 'Guardar borrador' }}</span>
          </Button>
        </div>
      </form>
    </Dialog>

    <BackLink :to="backTarget" label="Volver" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AlertCircle, Building2, Check, CircleCheck, CircleDashed, CirclePlus, Eraser, Eye, FileDown, FilePenLine, FileUp, Layers, Plus, RefreshCw, Save, ScrollText, Search, Trash2, Undo2, X } from '@lucide/vue'
import BackLink from '../../components/BackLink.vue'
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Paginator from 'primevue/paginator'
import Select from 'primevue/select'
import Tooltip from 'primevue/tooltip'
import { journalEntrySources, journalEntryStatuses } from '../../constants/accounting.constants'
import { createJournalEntry, getAccounts, getJournalEntries, getJournalEntry, getJournalEntryDraft, getJournalEntryDrafts, getJournalEntryTemplate, previewJournalEntry, publishJournalEntry, reverseJournalEntry } from '../../services/accounting.service'
import { clearSession } from '../../services/session.service'
import { activeCompany } from '../../stores/company.store'
import '../../assets/css/JournalEntriesPage.css'
import { showSaved } from '../../stores/saveConfirmation.store'

const vTooltip = Tooltip

const statusLabels = Object.fromEntries(journalEntryStatuses.map(option => [option.value, option.label]))
const sourceLabels = Object.fromEntries(journalEntrySources.map(option => [option.value, option.label]))
const statusIcon = { DRAFT: FilePenLine, POSTED: CircleCheck, REVERSED: Undo2 }
const tabs = [
  { label: 'Todos', value: 'all', icon: Layers },
  { label: 'Borradores', value: 'DRAFT', icon: FilePenLine },
  { label: 'Publicados', value: 'POSTED', icon: CircleCheck },
  { label: 'Revertidos', value: 'REVERSED', icon: Undo2 }
]
const amountFormat = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const emptyFilters = () => ({ source_type: null, accounting_date_from: '', accounting_date_to: '' })

const router = useRouter()
const route = useRoute()
const filters = reactive(emptyFilters())
const activeTab = ref('all')
const entries = ref([])
const drafts = ref([])
const isLoading = ref(false)
const listError = ref('')
const createVisible = ref(false)
const isLoadingAccounts = ref(false)
const accountsError = ref('')
const accounts = ref([])
const isSavingDraft = ref(false)
const isImporting = ref(false)
const isDownloadingTemplate = ref(false)
const draftError = ref('')
const importError = ref('')
const importInput = ref(null)
const draftForm = reactive({ accounting_date: todayISO(), description: '', currency: 'ARS', lines: [] })
const currencyOptions = [{ label: 'ARS', value: 'ARS' }]
const importAccept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const importMaxBytes = 5 * 1024 * 1024
const detailVisible = ref(false)
const loadingDetail = ref(false)
const detailError = ref('')
const entry = ref(null)
const pendingAction = ref(null)
const isActing = ref(false)
const actionError = ref('')
const pageFirst = ref(0)
const pageRows = ref(12)
let listRequest = 0
let detailRequest = 0
let accountsRequest = 0
let importRequest = 0

const backTarget = computed(() => {
  const previous = router.options.history.state.back
  if (typeof previous !== 'string' || !previous.startsWith('/')) return '/home'
  const previousRoute = router.resolve(previous)
  if (previousRoute.path === route.path || !previousRoute.matched.some((record) => record.meta.requiresAuth)) return '/home'
  return { path: previousRoute.path, query: previousRoute.query, hash: previousRoute.hash }
})

const hasActiveFilters = computed(() => Object.values(filters).some(Boolean))
const detailHeader = computed(() => (entry.value ? `Detalle del asiento` : 'Detalle del asiento'))

const activeAccounts = computed(() => accounts.value.filter(account => account.is_active))
const activeAccountOptions = computed(() => activeAccounts.value.map(account => ({ label: `${account.code} · ${account.name}`, value: account.id })))

const draftTotals = computed(() => {
  const debit = draftForm.lines.reduce((sum, line) => sum + cents(line.debit), 0n)
  const credit = draftForm.lines.reduce((sum, line) => sum + cents(line.credit), 0n)
  return { debit, credit, difference: debit >= credit ? debit - credit : credit - debit, balanced: debit === credit }
})

const draftStatus = computed(() => {
  const hasAmount = draftForm.lines.some(line => cents(line.debit) > 0n || cents(line.credit) > 0n)
  if (!hasAmount) return { kind: 'pending', label: 'Pendiente', note: 'Ingresá los importes para evaluar el balance del asiento.', icon: CircleDashed }
  if (draftTotals.value.balanced) return { kind: 'balanced', label: 'Balanceado', note: 'El Debe y el Haber coinciden. Aún deben cumplirse las demás validaciones al guardar.', icon: CircleCheck }
  return { kind: 'unbalanced', label: 'Desbalanceado', note: 'Existe una diferencia entre el Debe y el Haber.', icon: AlertCircle }
})

// Solo para mostrar: se suma en centavos enteros para evitar errores de decimales.
const totals = computed(() => {
  if (!entry.value) return { debit: 0, credit: 0 }
  const sum = key => entry.value.lines.reduce((total, line) => total + Math.round(Number(line[key]) * 100), 0) / 100
  return { debit: sum('debit'), credit: sum('credit') }
})

function matchesFilters(item) {
  if (filters.source_type && item.source_type !== filters.source_type) return false
  if (filters.accounting_date_from && item.accounting_date < filters.accounting_date_from) return false
  if (filters.accounting_date_to && item.accounting_date > filters.accounting_date_to) return false
  return true
}

const displayedEntries = computed(() => {
  const normalizedDrafts = drafts.value.filter(matchesFilters).map(item => ({ ...item, status: 'DRAFT', _key: `draft-${item.id}` }))
  const normalizedEntries = entries.value.map(item => ({ ...item, _key: `entry-${item.id}` }))
  const merged = [...normalizedDrafts, ...normalizedEntries]
  merged.sort((a, b) => {
    const date = String(b.accounting_date).localeCompare(String(a.accounting_date))
    if (date !== 0) return date
    return Number(b.number) - Number(a.number)
  })
  return merged
})

const filteredEntries = computed(() => {
  if (activeTab.value === 'all') return displayedEntries.value
  return displayedEntries.value.filter(item => item.status === activeTab.value)
})

const pagedEntries = computed(() => filteredEntries.value.slice(pageFirst.value, pageFirst.value + pageRows.value))

const emptyMessage = computed(() => {
  if (activeTab.value === 'DRAFT') return 'No hay borradores en esta compañía.'
  if (activeTab.value === 'POSTED') return 'No hay asientos publicados en esta compañía.'
  if (activeTab.value === 'REVERSED') return 'No hay asientos revertidos en esta compañía.'
  return 'Todavía no hay asientos en esta compañía.'
})

watch(activeTab, () => { pageFirst.value = 0 })
watch(filters, () => { pageFirst.value = 0 }, { deep: true })

watch(activeCompany, () => {
  listRequest++
  detailRequest++
  accountsRequest++
  Object.assign(filters, emptyFilters())
  activeTab.value = 'all'
  entries.value = []
  drafts.value = []
  accounts.value = []
  entry.value = null
  detailVisible.value = false
  pendingAction.value = null
  createVisible.value = false
  pageFirst.value = 0
  resetDraftForm()
  if (activeCompany.value) loadAll()
}, { immediate: true })

onBeforeUnmount(() => { listRequest++; detailRequest++; accountsRequest++ })

/**
 * Gestiona una respuesta de sesión inválida.
 * @version 1.0
 * @author Thiago
 */
function handleUnauthorized(error) {
  if (error.status !== 401 || error.code !== 'NEX-USR-010') return false
  clearSession()
  router.push('/login')
  return true
}

function todayISO() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function cents(value) {
  const text = String(value ?? '').trim()
  if (text === '') return 0n
  const match = text.match(/^(\d+)(?:\.(\d{0,2}))?$/)
  return match ? BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0') || '0') : 0n
}

function moneyText(value) {
  const amount = value < 0n ? -value : value
  return `${value < 0n ? '-' : ''}${amount / 100n},${String(amount % 100n).padStart(2, '0')}`
}

function addLine() {
  draftForm.lines.push({ rowId: crypto.randomUUID(), account: null, description: '', debit: '', credit: '' })
}

function hasDraftData() {
  return draftForm.lines.some(line => line.account !== null || String(line.description ?? '').trim() !== '' || String(line.debit ?? '').trim() !== '' || String(line.credit ?? '').trim() !== '')
}

async function downloadTemplate() {
  const companyId = activeCompany.value.id
  isDownloadingTemplate.value = true
  importError.value = ''
  try {
    const file = await getJournalEntryTemplate(companyId)
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = 'plantilla_asiento_contable.xlsx'
    link.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    if (!handleUnauthorized(error)) importError.value = 'No se pudo descargar la plantilla. Intentá nuevamente.'
  } finally {
    isDownloadingTemplate.value = false
  }
}

function openImportPicker() {
  if (isSavingDraft.value || isImporting.value || isLoadingAccounts.value) return
  importError.value = ''
  importInput.value?.click()
}

function importedAmountText(value) {
  if (value === null || value === undefined) return ''
  const text = String(value).trim()
  if (text === '' || text === '0' || text === '0.0' || text === '0.00') return ''
  return text
}

function mapImportedLines(lines) {
  return lines.map(line => ({
    rowId: crypto.randomUUID(),
    account: line.account ?? null,
    description: line.description ?? '',
    debit: importedAmountText(line.debit),
    credit: importedAmountText(line.credit)
  }))
}

function formatImportError(error) {
  if (error.status === 403) return 'No tenés permiso para importar movimientos en esta compañía.'
  const errors = error.errors
  if (errors && typeof errors === 'object') {
    if (typeof errors.file === 'string') return errors.file
    if (Array.isArray(errors.file) && errors.file.length) return String(errors.file[0])
    if (typeof errors.accounting_date === 'string') return `Fecha contable: ${errors.accounting_date}`
    if (Array.isArray(errors.accounting_date) && errors.accounting_date.length) return `Fecha contable: ${errors.accounting_date[0]}`
    if (typeof errors.description === 'string') return `Descripción: ${errors.description}`
    if (Array.isArray(errors.description) && errors.description.length) return `Descripción: ${errors.description[0]}`
    if (Array.isArray(errors.rows) && errors.rows.length) {
      const details = errors.rows.slice(0, 3).map(item => {
        const row = item?.row ? `Fila ${item.row}` : 'Fila'
        const fields = item?.fields && typeof item.fields === 'object' ? item.fields : {}
        const messages = []
        for (const [field, value] of Object.entries(fields)) {
          const text = Array.isArray(value) ? value.filter(Boolean).join(' ') : String(value)
          if (!text) continue
          const label = { account: 'cuenta', description: 'descripción', debit: 'debe', credit: 'haber', amount: 'importe', formula: 'fórmula' }[field] || field
          messages.push(`${label}: ${text}`)
        }
        return messages.length ? `${row}: ${messages.join(' ')}` : row
      })
      const suffix = errors.rows.length > 3 ? ` (y ${errors.rows.length - 3} fila(s) más).` : '.'
      return `No se pudo importar el archivo. ${details.join(' | ')}${suffix}`
    }
  }
  if (error.status === 400) return error.message || 'El archivo no es válido o no cumple el formato esperado.'
  return 'No se pudo importar el archivo. Revisá la conexión e intentá nuevamente.'
}

async function handleImportFile(event) {
  const file = event.target?.files?.[0]
  if (!file || isImporting.value) {
    if (importInput.value) importInput.value.value = ''
    return
  }
  importError.value = ''
  draftError.value = ''

  const name = String(file.name || '').toLowerCase()
  if (!name.endsWith('.xlsx')) {
    importError.value = 'Seleccioná un archivo Excel válido con extensión .xlsx.'
    if (importInput.value) importInput.value.value = ''
    return
  }
  if (!file.size) {
    importError.value = 'El archivo seleccionado está vacío.'
    if (importInput.value) importInput.value.value = ''
    return
  }
  if (file.size > importMaxBytes) {
    importError.value = 'El archivo supera el tamaño máximo permitido de 5 MB.'
    if (importInput.value) importInput.value.value = ''
    return
  }
  if (!activeCompany.value) {
    if (importInput.value) importInput.value.value = ''
    return
  }
  if (hasDraftData() && !window.confirm('Ya cargaste movimientos en el formulario. ¿Querés reemplazarlos por los movimientos importados?')) {
    if (importInput.value) importInput.value.value = ''
    return
  }

  const companyId = activeCompany.value.id
  const request = ++importRequest
  isImporting.value = true
  try {
    const result = await previewJournalEntry(companyId, file)
    if (request !== importRequest || activeCompany.value?.id !== companyId || !createVisible.value) return
    const importedLines = mapImportedLines(result.lines)
    draftForm.lines = importedLines
    showSaved(`Se importaron ${importedLines.length} movimientos.`)
  } catch (error) {
    if (request !== importRequest || activeCompany.value?.id !== companyId) return
    if (handleUnauthorized(error)) return
    importError.value = formatImportError(error)
  } finally {
    if (request === importRequest) {
      isImporting.value = false
      if (importInput.value) importInput.value.value = ''
    }
  }
}

function resetDraftForm() {
  importRequest++
  isImporting.value = false
  draftForm.accounting_date = todayISO()
  draftForm.description = ''
  draftForm.currency = 'ARS'
  draftForm.lines = []
  draftError.value = ''
  importError.value = ''
  if (importInput.value) importInput.value.value = ''
}

function openCreate() {
  resetDraftForm()
  addLine()
  addLine()
  createVisible.value = true
  if (accounts.value.length === 0) loadAccounts()
}

/**
 * Consulta las cuentas activas de la compañía y las guarda en el estado.
 * @version 1.0
 * @author Agustin
 */
async function loadAccounts() {
  if (!activeCompany.value) return
  const request = ++accountsRequest
  const companyId = activeCompany.value.id
  isLoadingAccounts.value = true
  accountsError.value = ''
  try {
    const result = await getAccounts(companyId)
    if (request === accountsRequest && activeCompany.value?.id === companyId) accounts.value = result
  } catch (error) {
    if (request === accountsRequest && !handleUnauthorized(error)) accountsError.value = 'No se pudieron cargar las cuentas activas.'
  } finally {
    if (request === accountsRequest) isLoadingAccounts.value = false
  }
}

/**
 * Guarda un borrador de asiento contable con los datos ingresados en el formulario.
 * Un importe vacío se envía como 0.00; uno inválido detiene el guardado sin enviar nada al backend.
 * @version 1.1
 * @author Agustin
 */
async function saveDraft() {
  if (isSavingDraft.value || !activeCompany.value) return
  draftError.value = ''
  const lines = draftForm.lines.map(line => ({
    account: line.account,
    description: line.description.trim() || draftForm.description.trim(),
    debit: decimalText(line.debit),
    credit: decimalText(line.credit)
  }))
  if (!draftForm.accounting_date || !draftForm.description.trim()) { draftError.value = 'Completá la fecha y la descripción.'; return }
  if (!lines.length) { draftError.value = 'Agregá al menos un movimiento.'; return }
  if (lines.some(line => !line.account || line.description.trim() === '' || line.debit === null || line.credit === null || (cents(line.debit) > 0n && cents(line.credit) > 0n) || (cents(line.debit) === 0n && cents(line.credit) === 0n))) { draftError.value = 'Cada movimiento necesita una cuenta y un importe válido en Debe o Haber.'; return }
  const companyId = activeCompany.value.id
  isSavingDraft.value = true
  try {
    await createJournalEntry(companyId, { accounting_date: draftForm.accounting_date, description: draftForm.description.trim(), currency: draftForm.currency, lines })
    if (activeCompany.value?.id !== companyId) return
    showSaved('Borrador guardado correctamente.')
    createVisible.value = false
    await loadAll()
  } catch (error) {
    if (activeCompany.value?.id !== companyId) return
    if (handleUnauthorized(error)) return
    draftError.value = error.status === 400 ? validationErrorText(error.errors) : error.status === 403 ? 'No tenés permiso para crear asientos en esta compañía.' : 'No se pudo guardar el borrador. Revisá la conexión e intentá nuevamente.'
  } finally {
    isSavingDraft.value = false
  }
}

/**
 * Normaliza un importe ingresado a texto con dos decimales. Vacío equivale a 0.00; un valor inválido devuelve null.
 * @version 1.1
 * @author Agustin
 */
function decimalText(value) {
  const text = String(value ?? '').trim()
  if (text === '') return '0.00'
  if (!/^\d+(?:\.\d{0,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  return `${whole}.${fraction.padEnd(2, '0')}`
}

function validationErrorText(errors) {
  const messages = []
  const collect = value => {
    if (typeof value === 'string') messages.push(value)
    else if (Array.isArray(value)) value.forEach(collect)
    else if (value && typeof value === 'object') Object.values(value).forEach(collect)
  }
  collect(errors)
  return messages.length ? `Revisá los datos del asiento: ${messages.join(' ')}` : 'Revisá los datos del asiento y sus movimientos.'
}

/**
 * Consulta borradores y asientos publicados/revertidos de la compañía activa.
 * Se hacen 2 pedidos en paralelo porque el backend expone borradores en un endpoint separado
 * (getJournalEntries no incluye DRAFT). El cambio de pestaña filtra localmente sin nuevos pedidos.
 * @version 2.0
 * @author Agustin
 */
async function loadAll() {
  if (!activeCompany.value) { entries.value = []; drafts.value = []; isLoading.value = false; return }
  const request = ++listRequest
  const companyId = activeCompany.value.id
  listError.value = ''
  isLoading.value = true
  try {
    const [entriesResult, draftsResult] = await Promise.all([
      getJournalEntries(companyId, filters),
      getJournalEntryDrafts(companyId)
    ])
    if (request !== listRequest || activeCompany.value?.id !== companyId) return
    entries.value = entriesResult
    drafts.value = draftsResult
  } catch (error) {
    if (request !== listRequest || activeCompany.value?.id !== companyId) return
    if (handleUnauthorized(error)) return
    entries.value = []
    drafts.value = []
    if (error.status === 400) listError.value = 'Revisá las fechas ingresadas e intentá nuevamente.'
    else if (error.status === 403) listError.value = 'No tenés permiso para consultar los asientos de esta compañía.'
    else listError.value = 'No se pudieron cargar los asientos. Intentá nuevamente.'
  } finally {
    if (request === listRequest) isLoading.value = false
  }
}

function clearFilters() {
  Object.assign(filters, emptyFilters())
  loadAll()
}

function onPage(event) {
  pageFirst.value = event.first
  pageRows.value = event.rows
}

/**
 * Consulta y muestra el detalle de un asiento (publicado/revertido o borrador).
 * @version 1.1
 * @author Thiago
 */
async function openEntry(row) {
  const request = ++detailRequest
  const companyId = activeCompany.value.id
  entry.value = null
  detailError.value = ''
  actionError.value = ''
  pendingAction.value = null
  detailVisible.value = true
  loadingDetail.value = true
  try {
    const result = row.status === 'DRAFT'
      ? await getJournalEntryDraft(companyId, row.id)
      : await getJournalEntry(companyId, row.id)
    if (request === detailRequest && activeCompany.value?.id === companyId) entry.value = { ...result, status: result.status || row.status }
  } catch (error) {
    if (request === detailRequest && !handleUnauthorized(error)) {
      if (error.status === 403) detailError.value = 'No tenés permiso para consultar los asientos de esta compañía.'
      else if (error.status === 404) detailError.value = 'El asiento ya no está disponible. Actualizá el listado.'
      else detailError.value = 'No se pudo cargar el detalle. Intentá nuevamente.'
    }
  } finally {
    if (request === detailRequest) loadingDetail.value = false
  }
}

/**
 * Limpia el detalle y descarta solicitudes pendientes.
 * @version 1.0
 * @author Thiago
 */
function closeDetail() {
  detailRequest++
  entry.value = null
  loadingDetail.value = false
  detailError.value = ''
  actionError.value = ''
  pendingAction.value = null
}

/**
 * Ejecuta la acción confirmada (publicar o revertir) sobre el asiento abierto.
 * @version 1.2
 * @author Thiago
 */
async function runAction() {
  if (isActing.value || !pendingAction.value || !entry.value || !activeCompany.value) return
  const action = pendingAction.value
  const companyId = activeCompany.value.id
  const target = entry.value
  actionError.value = ''
  isActing.value = true
  try {
    const result = action === 'publish'
      ? await publishJournalEntry(companyId, target.id)
      : await reverseJournalEntry(companyId, target.id)
    if (activeCompany.value?.id !== companyId) return
    showSaved(
      action === 'publish'
        ? `Asiento N.º ${result.number} publicado correctamente.`
        : `Asiento N.º ${target.number} revertido. Reversión N.º ${result.number}.`
    )
    detailVisible.value = false
    await loadAll()
  } catch (error) {
    if (activeCompany.value?.id !== companyId) return
    if (handleUnauthorized(error)) return
    pendingAction.value = null
    actionError.value = actionErrorMessage(error, action)
  } finally {
    isActing.value = false
  }
}

/**
 * Traduce los errores de publicación y reversión a mensajes para el usuario.
 * @version 1.0
 * @author Thiago
 */
function actionErrorMessage(error, action) {
  if (error.code === 'NEX-ACC-003') return 'No se pudo publicar: el asiento debe estar en borrador, tener al menos dos movimientos, estar balanceado y usar cuentas activas de esta compañía.'
  if (error.code === 'NEX-ACC-004') return 'No se pudo revertir: el asiento debe estar publicado y cumplir las reglas contables de la reversión.'
  if (error.status === 403) return 'No tenés permiso para operar sobre los asientos de esta compañía.'
  if (error.status === 404) return 'El asiento ya no está disponible. Cerrá esta ventana y actualizá el listado.'
  return action === 'publish' ? 'No se pudo publicar el asiento. Intentá nuevamente.' : 'No se pudo revertir el asiento. Intentá nuevamente.'
}

/**
 * Describe la relación de un asiento con su reversión, si se conoce.
 * @version 1.0
 * @author Thiago
 */
function relatedText(item) {
  if (item.reversal_of !== null && item.reversal_of !== undefined) return `Revierte el asiento ${entryLabel(item.reversal_of)}`
  const reversal = entries.value.find(candidate => candidate.reversal_of === item.id)
  return reversal ? `Revertido por el asiento N.º ${reversal.number}` : ''
}

/**
 * Identifica un asiento por su número si está en el listado cargado.
 * @version 1.0
 * @author Thiago
 */
function entryLabel(id) {
  const found = entries.value.find(candidate => candidate.id === id) || drafts.value.find(candidate => candidate.id === id)
  return found ? `N.º ${found.number}` : `(ID ${id})`
}

/**
 * Formatea un importe para mostrarlo en pantalla.
 * @version 1.0
 * @author Thiago
 */
function formatAmount(value) {
  return amountFormat.format(Number(value))
}

/**
 * Formatea el importe de un movimiento; el lado vacío se muestra como guion.
 * @version 1.0
 * @author Thiago
 */
function lineAmount(value) {
  return Number(value) === 0 ? '—' : formatAmount(value)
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
 * Formatea una fecha y hora para mostrarla en pantalla.
 * @version 1.0
 * @author Thiago
 */
function formatDateTime(value) {
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}
</script>
