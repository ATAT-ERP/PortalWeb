<template>
  <div class="reports-page">
    <header class="reports-header">
      <span class="reports-header-icon" aria-hidden="true"><ChartColumn :size="24" /></span>
      <div class="reports-header-text">
        <h1>Libros y balances</h1>
        <p>Consultá el Libro Diario, el Libro Mayor y el balance de Sumas y Saldos de la compañía activa.</p>
      </div>
    </header>

    <section class="reports-card" aria-label="Reporte contable">
      <div v-if="!activeCompany" class="reports-empty">
        <span class="reports-empty-icon" aria-hidden="true"><Building2 :size="26" /></span>
        <p class="reports-empty-title">Seleccioná una compañía para consultar sus libros y balances.</p>
        <RouterLink to="/companies" class="reports-link">Ir a Compañías</RouterLink>
      </div>

      <template v-else>
        <div class="reports-tabs" role="tablist" aria-label="Reportes contables" @keydown="handleTabKeydown">
          <button
            v-for="report in reportOptions"
            :id="`reports-tab-${report.value}`"
            :key="report.value"
            type="button"
            role="tab"
            :class="['reports-tab', `reports-tab-${report.value}`]"
            :aria-selected="reportType === report.value"
            aria-controls="reports-panel"
            :tabindex="reportType === report.value ? 0 : -1"
            @click="selectReport(report.value)"
          >
            <component :is="report.icon" :size="17" aria-hidden="true" />
            <span class="reports-tab-label">{{ report.label }}</span>
          </button>
        </div>

        <div id="reports-panel" :class="['reports-panel', `reports-panel-${reportType}`]" role="tabpanel" :aria-labelledby="`reports-tab-${reportType}`">
          <form class="reports-filters" @submit.prevent="loadReport">
            <div v-if="reportType === 'general-ledger'" class="reports-filter reports-filter-account">
              <label for="reports-account">Cuenta</label>
              <Select v-model="accountId" class="reports-input" input-id="reports-account" :options="accountOptions" option-label="label" option-value="value" placeholder="Seleccioná una cuenta" filter :loading="isLoadingAccounts" :disabled="isLoadingAccounts" />
            </div>
            <div class="reports-filter reports-filter-date">
              <label for="reports-date-from">Desde</label>
              <InputText id="reports-date-from" v-model="filters.accounting_date_from" class="reports-input" type="date" />
            </div>
            <div class="reports-filter reports-filter-date">
              <label for="reports-date-to">Hasta</label>
              <InputText id="reports-date-to" v-model="filters.accounting_date_to" class="reports-input" type="date" />
            </div>
            <div class="reports-filter-actions">
              <button v-tooltip.top="'Buscar'" type="submit" class="reports-icon-button reports-icon-button-primary" aria-label="Buscar" :disabled="isLoading">
                <Search :size="18" aria-hidden="true" />
              </button>
              <button v-tooltip.top="'Limpiar filtros'" type="button" class="reports-icon-button" aria-label="Limpiar filtros" :disabled="isLoading" @click="clearFilters">
                <Eraser :size="18" aria-hidden="true" />
              </button>
            </div>
          </form>

          <div :key="reportType" class="reports-results">
            <div class="reports-results-header">
              <div class="reports-results-heading">
                <h2>{{ currentReport.title }}</h2>
                <span v-if="resultCount !== null" class="reports-count" role="status">
                  {{ resultCount }} {{ resultCount === 1 ? currentReport.unit[0] : currentReport.unit[1] }}
                </span>
              </div>
              <button
                v-tooltip.top="isExporting ? 'Descargando...' : 'Descargar CSV'"
                type="button"
                :class="['reports-icon-button', 'reports-icon-button-export', { 'is-busy': isExporting }]"
                :aria-label="`Descargar CSV de ${currentReport.label}`"
                :aria-busy="isExporting"
                :disabled="isLoading || isExporting || (reportType === 'general-ledger' && !accountId)"
                @click="exportReport"
              >
                <Download :size="18" aria-hidden="true" />
              </button>
            </div>

            <div v-if="reportType === 'general-ledger'" class="reports-account-state">
              <p v-if="isLoadingAccounts" class="reports-state" role="status">Cargando cuentas...</p>
              <div v-else-if="accountsError" class="reports-message reports-message-error" role="alert">
                {{ accountsError }}
                <button type="button" class="reports-retry" @click="loadAccounts">Reintentar</button>
              </div>
              <p v-else-if="accounts.length === 0" class="reports-state">
                No hay cuentas disponibles para consultar el Libro Mayor.
                <RouterLink to="/accounting/chart-of-accounts" class="reports-link">Ir a Plan de cuentas</RouterLink>
              </p>
              <p v-else-if="!accountId" class="reports-state">Seleccioná una cuenta y luego Buscar para consultar su Libro Mayor.</p>
            </div>

            <p v-if="exportError" class="reports-message reports-message-error" role="alert">{{ exportError }}</p>

            <p v-if="isLoading" class="reports-state" role="status">Cargando reporte...</p>

            <div v-else-if="reportError" class="reports-message reports-message-error" role="alert">
              {{ reportError }}
              <button type="button" class="reports-retry" @click="loadReport">Reintentar</button>
            </div>

            <p v-else-if="reportType === 'daily-journal' && rows.length === 0" class="reports-state">No hay asientos para el período seleccionado.</p>

            <ul v-else-if="reportType === 'daily-journal'" class="reports-entries" role="list">
              <li v-for="entry in dailyJournalEntries" :key="entry.number" :class="['reports-entry-card', { 'is-open': isEntryOpen(entry) }]">
                <h3 class="reports-entry-heading">
                  <button
                    :id="`reports-entry-toggle-${entry.number}`"
                    type="button"
                    class="reports-entry-toggle"
                    :aria-expanded="isEntryOpen(entry)"
                    :aria-controls="`reports-entry-detail-${entry.number}`"
                    :aria-describedby="`reports-entry-summary-${entry.number}`"
                    @click="toggleEntry(entry)"
                  >
                    <span>Asiento N.º {{ entry.number }}</span>
                    <ChevronDown class="reports-entry-chevron" :size="18" aria-hidden="true" />
                  </button>
                </h3>

                <div :id="`reports-entry-summary-${entry.number}`" class="reports-entry-summary">
                  <p class="reports-entry-date">{{ formatDate(entry.accounting_date) }}</p>
                  <p class="reports-entry-description">{{ entry.description }}</p>
                  <p class="reports-entry-count">{{ entry.lines.length }} {{ entry.lines.length === 1 ? 'movimiento' : 'movimientos' }}</p>
                </div>

                <div :id="`reports-entry-detail-${entry.number}`" class="reports-entry-detail">
                  <div class="reports-entry-detail-inner">
                    <div class="reports-entry-detail-body">
                      <ul class="reports-movements" role="list">
                        <li v-for="(line, index) in entry.lines" :key="`${entry.number}-${index}`" class="reports-movement">
                          <p class="reports-movement-account">
                            <span class="reports-movement-name">{{ line.account_name }}</span>
                            <span v-if="line.account_code" class="reports-movement-code">{{ line.account_code }}</span>
                          </p>
                          <dl class="reports-movement-amounts">
                            <div><dt>Debe</dt><dd>{{ formatAmount(line.debit) }}</dd></div>
                            <div><dt>Haber</dt><dd>{{ formatAmount(line.credit) }}</dd></div>
                          </dl>
                        </li>
                      </ul>
                      <dl class="reports-entry-totals">
                        <div><dt>Total Debe</dt><dd>{{ formatAmount(entry.debitTotal) }}</dd></div>
                        <div><dt>Total Haber</dt><dd>{{ formatAmount(entry.creditTotal) }}</dd></div>
                      </dl>
                    </div>
                  </div>
                </div>
              </li>
            </ul>

            <template v-else-if="reportType === 'general-ledger' && !isLoadingAccounts && !accountsError && accounts.length > 0 && accountId">
              <p v-if="ledgerAccountId === null" class="reports-state">Presioná Buscar para consultar el Libro Mayor de la cuenta seleccionada.</p>

              <template v-else>
                <div v-if="ledgerAccount" class="reports-ledger-summary">
                  <div class="reports-ledger-account">
                    <span class="reports-ledger-account-icon" aria-hidden="true"><BookMarked :size="20" /></span>
                    <div class="reports-ledger-account-text">
                      <p class="reports-ledger-account-code">Cuenta {{ ledgerAccount.code }}</p>
                      <h3 class="reports-ledger-account-name">{{ ledgerAccount.name }}</h3>
                    </div>
                  </div>

                  <dl v-if="rows.length > 0" class="reports-ledger-period">
                    <div><dt>Debe del período</dt><dd>{{ formatAmount(ledgerTotals.debit) }}</dd></div>
                    <div><dt>Haber del período</dt><dd>{{ formatAmount(ledgerTotals.credit) }}</dd></div>
                  </dl>

                  <div v-if="rows.length > 0" class="reports-ledger-saldo">
                    <p class="reports-ledger-saldo-label">Saldo acumulado</p>
                    <p class="reports-ledger-saldo-value">{{ formatAmount(ledgerBalance) }}</p>
                    <p class="reports-ledger-saldo-date">al {{ formatDate(ledgerLastDate) }}</p>
                  </div>
                </div>

                <p v-if="rows.length === 0" class="reports-state">La cuenta no tiene movimientos en el período seleccionado.</p>

                <ol v-else class="reports-ledger-timeline" tabindex="0" aria-label="Movimientos de la cuenta">
                  <li v-for="(row, index) in rows" :key="`${index}-${row.entry_number}`" class="reports-ledger-item">
                    <span class="reports-ledger-marker" aria-hidden="true"></span>
                    <article class="reports-ledger-entry">
                      <div class="reports-ledger-entry-id">
                        <p class="reports-ledger-entry-number">Asiento N.º {{ row.entry_number }}</p>
                        <time class="reports-ledger-entry-date" :datetime="row.accounting_date">{{ formatDate(row.accounting_date) }}</time>
                      </div>
                      <p class="reports-ledger-entry-description">{{ row.description }}</p>
                      <dl class="reports-ledger-amounts">
                        <div><dt>Debe</dt><dd>{{ formatAmount(row.debit) }}</dd></div>
                        <div><dt>Haber</dt><dd>{{ formatAmount(row.credit) }}</dd></div>
                        <div class="reports-ledger-balance"><dt>Saldo</dt><dd>{{ formatAmount(row.balance) }}</dd></div>
                      </dl>
                    </article>
                  </li>
                </ol>
              </template>
            </template>

            <div v-else-if="reportType === 'trial-balance'" class="reports-trial">
              <p v-if="rows.length === 0" class="reports-state">No hay cuentas con movimientos en el período seleccionado.</p>
              <div v-else class="reports-trial-scroll">
                <table class="reports-trial-table">
                  <thead>
                    <tr>
                      <th class="reports-trial-th reports-trial-th-account">Cuenta</th>
                      <th class="reports-trial-th reports-trial-th-amount">Debe</th>
                      <th class="reports-trial-th reports-trial-th-amount">Haber</th>
                      <th class="reports-trial-th reports-trial-th-amount reports-trial-th-balance">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in rows" :key="row.account" class="reports-trial-row">
                      <td class="reports-trial-td reports-trial-account" data-label="Cuenta">
                        <span class="reports-trial-name">{{ row.name }}</span>
                        <span class="reports-trial-code">{{ row.code }}</span>
                      </td>
                      <td class="reports-trial-td reports-trial-amount" data-label="Debe">{{ row.total_debit }}</td>
                      <td class="reports-trial-td reports-trial-amount" data-label="Haber">{{ row.total_credit }}</td>
                      <td class="reports-trial-td reports-trial-amount reports-trial-balance" data-label="Saldo">{{ row.balance }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </template>
    </section>

    <BackLink :to="backTarget" label="Volver" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BookMarked, BookOpen, Building2, ChartColumn, ChevronDown, Download, Eraser, Scale, Search } from '@lucide/vue'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tooltip from 'primevue/tooltip'
import { exportDailyJournal, exportGeneralLedger, exportTrialBalance, getAccounts, getDailyJournal, getGeneralLedger, getTrialBalance } from '../../services/accounting.service'
import { clearSession } from '../../services/session.service'
import BackLink from '../../components/BackLink.vue'
import { activeCompany } from '../../stores/company.store'
import '../../assets/css/AccountingReportsPage.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

const reportOptions = [
  { label: 'Libro Diario', value: 'daily-journal', icon: BookOpen, title: 'Asientos contables', unit: ['asiento', 'asientos'] },
  { label: 'Libro Mayor', value: 'general-ledger', icon: BookMarked, title: 'Movimientos de la cuenta', unit: ['movimiento', 'movimientos'] },
  { label: 'Sumas y Saldos', value: 'trial-balance', icon: Scale, title: 'Saldos por cuenta', unit: ['cuenta', 'cuentas'] }
]

const amountFormat = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const router = useRouter()
const route = useRoute()
const reportType = ref(route.query.report === 'general-ledger' ? 'general-ledger' : 'daily-journal')
const filters = reactive({ accounting_date_from: '', accounting_date_to: '' })
const accountId = ref(null)
// Cuenta cuyos movimientos están cargados en el Libro Mayor; null mientras no haya un resultado cargado
const ledgerAccountId = ref(null)
const accounts = ref([])
const isLoadingAccounts = ref(false)
const accountsError = ref('')
const rows = ref([])
const expandedEntries = ref({})
const isLoading = ref(false)
const reportError = ref('')
const isExporting = ref(false)
const exportError = ref('')
let reportRequest = 0
let accountsRequest = 0

const backTarget = computed(() => {
  const previous = router.options.history.state.back
  if (typeof previous !== 'string' || !previous.startsWith('/')) return '/home'
  const previousRoute = router.resolve(previous)
  if (previousRoute.path === route.path || !previousRoute.matched.some((record) => record.meta.requiresAuth)) return '/home'
  return { path: previousRoute.path, query: previousRoute.query, hash: previousRoute.hash }
})

const currentReport = computed(() => reportOptions.find(report => report.value === reportType.value))

// Cantidad de resultados para la cabecera; null mientras no haya un resultado cargado que mostrar.
const resultCount = computed(() => {
  if (isLoading.value || reportError.value) return null
  if (reportType.value === 'general-ledger' && (isLoadingAccounts.value || accountsError.value || accounts.value.length === 0 || !accountId.value || ledgerAccountId.value === null)) return null
  return rows.value.length
})

// El backend ordena por código como texto; acá se ordena numéricamente (1.2 antes de 1.10).
const accountOptions = computed(() =>
  [...accounts.value]
    .sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }))
    .map(account => ({ label: `${account.code} · ${account.name}`, value: account.id }))
)

// Cada asiento del Libro Diario con los totales de sus movimientos (solo para mostrar).
const dailyJournalEntries = computed(() =>
  rows.value.map(entry => ({
    ...entry,
    debitTotal: sumLines(entry.lines, 'debit'),
    creditTotal: sumLines(entry.lines, 'credit')
  }))
)

// Libro Mayor: la cuenta consultada, su último saldo acumulado y los totales del período (solo para mostrar).
// El saldo y el orden son los que entrega el reporte: no se recalculan ni se reordenan.
const ledgerAccount = computed(() => accounts.value.find(account => account.id === ledgerAccountId.value) ?? null)
const ledgerBalance = computed(() => (rows.value.length ? rows.value[rows.value.length - 1].balance : null))
const ledgerLastDate = computed(() => (rows.value.length ? rows.value[rows.value.length - 1].accounting_date : null))
const ledgerTotals = computed(() => ({ debit: sumLines(rows.value, 'debit'), credit: sumLines(rows.value, 'credit') }))

watch(activeCompany, () => {
  accounts.value = []
  accountId.value = null
  accountsError.value = ''
  if (reportType.value === 'general-ledger') loadAccounts()
  loadReport()
}, { immediate: true })

onBeforeUnmount(() => {
  reportRequest++
  accountsRequest++
})

/**
 * Gestiona una respuesta de sesión inválida.
 * @version 1.0
 * @author Uziel
 */
function handleUnauthorized(error) {
  if (error.status !== 401 || error.code !== 'NEX-USR-010') return false
  clearSession()
  router.push('/login')
  return true
}

/**
 * Formatea una fecha para mostrarla en pantalla.
 * @version 1.0
 * @author Uziel
 */
function formatDate(value) {
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

/**
 * Formatea un importe para mostrarlo en pantalla (formato es-AR).
 * @version 1.0
 * @author Thiago
 */
function formatAmount(value) {
  return amountFormat.format(Number(value))
}

/**
 * Suma un lado (debit o credit) de una lista de movimientos. Solo para mostrar: se calcula en centavos enteros.
 * @version 1.0
 * @author Thiago
 */
function sumLines(lines, key) {
  return lines.reduce((total, line) => total + Math.round(Number(line[key]) * 100), 0) / 100
}

/**
 * Indica si la card de un asiento del Libro Diario está expandida.
 * @version 1.0
 * @author Thiago
 */
function isEntryOpen(entry) {
  return Boolean(expandedEntries.value[entry.number])
}

/**
 * Expande o contrae la card de un asiento; cada card es independiente de las demás.
 * @version 1.0
 * @author Thiago
 */
function toggleEntry(entry) {
  expandedEntries.value = { ...expandedEntries.value, [entry.number]: !isEntryOpen(entry) }
}

/**
 * Selecciona una pestaña de reporte; si es la ya activa no hace nada.
 * @version 1.0
 * @author Thiago
 */
function selectReport(type) {
  if (type === reportType.value) return
  reportType.value = type
  changeReport()
}

/**
 * Mueve el foco entre las pestañas con las flechas, Inicio y Fin. La pestaña se activa con Enter o Espacio.
 * @version 1.0
 * @author Thiago
 */
function handleTabKeydown(event) {
  const tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'))
  const current = tabs.indexOf(event.target.closest('[role="tab"]'))
  if (current === -1) return

  let next
  if (event.key === 'ArrowRight') next = (current + 1) % tabs.length
  else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = tabs.length - 1
  else return

  event.preventDefault()
  tabs[next].focus()
}

/**
 * Cambia el reporte elegido y lo consulta con los filtros actuales.
 * @version 1.0
 * @author Uziel
 */
function changeReport() {
  if (reportType.value === 'general-ledger' && accounts.value.length === 0) loadAccounts()
  loadReport()
}

/**
 * Consulta las cuentas de la compañía activa para elegir el Libro Mayor.
 * @version 1.0
 * @author Uziel
 */
async function loadAccounts() {
  const request = ++accountsRequest
  accountsError.value = ''
  isLoadingAccounts.value = true
  try {
    const result = await getAccounts(activeCompany.value.id)
    if (request === accountsRequest) accounts.value = result
  } catch (error) {
    if (request === accountsRequest && !handleUnauthorized(error)) {
      accountsError.value = error.status === 403
        ? 'No tenés permiso para consultar las cuentas de esta compañía.'
        : 'No se pudieron cargar las cuentas. Intentá nuevamente.'
    }
  } finally {
    if (request === accountsRequest) isLoadingAccounts.value = false
  }
}

/**
 * Consulta el reporte elegido para la compañía activa con los filtros de fecha.
 * En el Libro Mayor recuerda qué cuenta se consultó, para que el resumen siempre corresponda a los movimientos mostrados.
 * @version 1.1
 * @author Uziel
 */
async function loadReport() {
  const request = ++reportRequest
  rows.value = []
  ledgerAccountId.value = null
  expandedEntries.value = {}
  reportError.value = ''
  exportError.value = ''
  if (!activeCompany.value || (reportType.value === 'general-ledger' && !accountId.value)) {
    isLoading.value = false
    return
  }
  const companyId = activeCompany.value.id
  const requestedAccountId = accountId.value
  isLoading.value = true
  try {
    let result
    if (reportType.value === 'daily-journal') result = await getDailyJournal(companyId, filters)
    else if (reportType.value === 'general-ledger') result = await getGeneralLedger(companyId, requestedAccountId, filters)
    else result = await getTrialBalance(companyId, filters)
    if (request === reportRequest) {
      rows.value = result
      if (reportType.value === 'general-ledger') ledgerAccountId.value = requestedAccountId
    }
  } catch (error) {
    if (request === reportRequest && !handleUnauthorized(error)) {
      if (error.status === 400) reportError.value = 'Revisá las fechas ingresadas e intentá nuevamente.'
      else if (error.status === 403) reportError.value = 'No tenés permiso para consultar los reportes de esta compañía.'
      else if (error.status === 404) reportError.value = 'La cuenta seleccionada ya no existe. Elegí otra cuenta.'
      else reportError.value = 'No se pudo cargar el reporte. Intentá nuevamente.'
    }
  } finally {
    if (request === reportRequest) isLoading.value = false
  }
}

/**
 * Limpia las fechas y vuelve a consultar el reporte elegido.
 * @version 1.0
 * @author Uziel
 */
function clearFilters() {
  filters.accounting_date_from = ''
  filters.accounting_date_to = ''
  loadReport()
}

/**
 * Descarga en CSV el reporte elegido con los filtros actuales.
 * El nombre del archivo replica el que arma NexusBack, porque el navegador no puede leer su encabezado.
 * @version 1.0
 * @author Uziel
 */
async function exportReport() {
  if (isExporting.value || !activeCompany.value) return
  const companyId = activeCompany.value.id
  exportError.value = ''
  isExporting.value = true
  try {
    let file
    let filename
    if (reportType.value === 'daily-journal') {
      file = await exportDailyJournal(companyId, filters)
      filename = `libro-diario-${companyId}.csv`
    } else if (reportType.value === 'general-ledger') {
      file = await exportGeneralLedger(companyId, accountId.value, filters)
      filename = `libro-mayor-${companyId}-${accountId.value}.csv`
    } else {
      file = await exportTrialBalance(companyId, filters)
      filename = `sumas-y-saldos-${companyId}.csv`
    }
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    if (handleUnauthorized(error)) return
    if (error.status === 400) exportError.value = 'Revisá las fechas ingresadas e intentá nuevamente.'
    else if (error.status === 403) exportError.value = 'No tenés permiso para descargar los reportes de esta compañía.'
    else if (error.status === 404) exportError.value = 'La cuenta seleccionada ya no existe. Elegí otra cuenta.'
    else exportError.value = 'No se pudo descargar el reporte. Intentá nuevamente.'
  } finally {
    isExporting.value = false
  }
}
</script>