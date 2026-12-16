<template>
  <div class="chart-page">
    <header class="chart-header">
      <span class="chart-header-icon" aria-hidden="true"><BookOpen :size="24" /></span>
      <div class="chart-header-text">
        <h1>Plan de cuentas</h1>
        <p>Administrá las cuentas contables de la compañía activa.</p>
      </div>
    </header>

    <section class="chart-card" aria-label="Cuentas contables">
      <div v-if="!activeCompany" class="chart-empty">
        <span class="chart-empty-icon" aria-hidden="true"><Building2 :size="26" /></span>
        <p class="chart-empty-title">Seleccioná una compañía para ver su plan de cuentas.</p>
        <RouterLink to="/companies" class="chart-link">Ir a Compañías</RouterLink>
      </div>

      <template v-else>
        <div v-if="!listError" class="chart-toolbar" role="search">
          <div class="chart-search">
            <label for="chart-search" class="chart-sr-only">Buscar por código o nombre</label>
            <Search class="chart-search-icon" :size="18" aria-hidden="true" />
            <InputText id="chart-search" v-model="search" class="chart-search-input" type="search" placeholder="Código o nombre" autocomplete="off" :disabled="isLoading" />
          </div>
          <div class="chart-filter">
            <label for="chart-type-filter" class="chart-sr-only">Tipo de cuenta</label>
            <Select v-model="typeFilter" input-id="chart-type-filter" :options="accountTypes" option-label="label" option-value="value" placeholder="Todos los tipos" show-clear :disabled="isLoading" />
          </div>
          <div class="chart-filter chart-filter-wide">
            <label for="chart-status-filter" class="chart-sr-only">Estado de la cuenta</label>
            <Select v-model="statusFilter" input-id="chart-status-filter" :options="statusOptions" option-label="label" option-value="value" placeholder="Todos los estados" show-clear :disabled="isLoading" />
          </div>
          <button v-tooltip.bottom="'Nueva cuenta'" type="button" class="chart-add-button" aria-label="Nueva cuenta" @click="openCreate">
            <Plus :size="20" aria-hidden="true" />
          </button>
        </div>

        <p v-if="isLoading" class="chart-state" role="status">Cargando plan de cuentas...</p>

        <div v-else-if="listError" class="chart-message chart-message-error" role="alert">
          {{ listError }}
          <button type="button" class="chart-retry" @click="loadAccounts()">Reintentar</button>
        </div>

        <div v-else-if="accounts.length === 0" class="chart-empty">
          <span class="chart-empty-icon" aria-hidden="true"><BookOpen :size="26" /></span>
          <p class="chart-empty-title">Esta compañía todavía no tiene cuentas contables.</p>
          <p class="chart-state">Creá la primera con el botón +.</p>
        </div>

        <template v-else>
          <div class="chart-list-header">
            <div class="chart-list-heading">
              <h2>Cuentas contables</h2>
              <span class="chart-count" role="status" :aria-label="`Mostrando ${visibleAccounts.length} de ${accounts.length} cuentas`">{{ countLabel }}</span>
            </div>
            <p class="chart-summary">
              <span class="chart-summary-item chart-summary-active">
                <CircleCheck :size="16" aria-hidden="true" />{{ activeCount }} {{ activeCount === 1 ? 'activa' : 'activas' }}
              </span>
              <span class="chart-summary-item">
                <CircleMinus :size="16" aria-hidden="true" />{{ inactiveCount }} {{ inactiveCount === 1 ? 'inactiva' : 'inactivas' }}
              </span>
            </p>
          </div>

          <p v-if="actionError" class="chart-message chart-message-error" role="alert">{{ actionError }}</p>

          <p v-if="visibleAccounts.length === 0" class="chart-state">No se encontraron cuentas con esos filtros.</p>

          <ul v-else class="chart-list" role="list">
            <li
              v-for="account in visibleAccounts"
              :key="account.id"
              :class="['chart-record', typeClass(account.account_type), { 'chart-record-parent': isParent(account.code), 'chart-record-inactive': !account.is_active }]"
              :style="{ '--chart-depth': depthOf(account.code) }"
            >
              <div class="chart-record-main">
                <strong class="chart-record-name"><span class="chart-sr-only">Nivel {{ depthOf(account.code) + 1 }}: </span>{{ account.name }}</strong>
                <span class="chart-record-code">Código: {{ account.code }}</span>
              </div>

              <div class="chart-record-type">
                <span class="chart-record-label">Tipo de cuenta</span>
                <span class="chart-type-pill">{{ typeLabels[account.account_type] }}</span>
              </div>

              <div class="chart-record-status">
                <span class="chart-record-label" aria-hidden="true">Estado</span>
                <span
                  v-tooltip.top="account.is_active ? 'Cuenta activa' : 'Cuenta inactiva'"
                  :class="['chart-status-icon', account.is_active ? 'chart-status-active' : 'chart-status-inactive']"
                  role="img"
                  :aria-label="account.is_active ? 'Cuenta activa' : 'Cuenta inactiva'"
                >
                  <component :is="account.is_active ? CircleCheck : CircleMinus" :size="20" aria-hidden="true" />
                </span>
              </div>

              <div class="chart-record-actions">
                <button
                  v-tooltip.top="'Editar cuenta'"
                  type="button"
                  class="chart-icon-button chart-icon-button-edit"
                  :aria-label="`Editar cuenta ${account.name}`"
                  @click="openEdit(account)"
                >
                  <Pencil :size="17" aria-hidden="true" />
                </button>
                <button
                  v-tooltip.top="account.is_active ? 'Desactivar cuenta' : 'Activar cuenta'"
                  type="button"
                  :class="['chart-icon-button', account.is_active ? 'chart-icon-button-deactivate' : 'chart-icon-button-activate', { 'is-busy': togglingId === account.id }]"
                  :aria-label="`${account.is_active ? 'Desactivar' : 'Activar'} cuenta ${account.name}`"
                  :aria-busy="togglingId === account.id"
                  :disabled="togglingId !== null"
                  @click="toggleActive(account)"
                >
                  <Power :size="17" aria-hidden="true" />
                </button>
              </div>
            </li>
          </ul>
        </template>
      </template>
    </section>

    <Dialog v-model:visible="dialogVisible" modal :header="editingAccount ? 'Editar cuenta' : 'Nueva cuenta'" :style="{ width: 'min(480px, 95vw)' }" @hide="resetForm">
      <form class="chart-form" novalidate @submit.prevent="submitForm">
        <p v-if="editingAccount" class="chart-note">
          Si la cuenta ya tiene movimientos en asientos publicados o revertidos, no se pueden cambiar su código, nombre ni tipo. Solo se puede activar o desactivar.
        </p>

        <div class="chart-field">
          <label for="chart-code">Código *</label>
          <InputText id="chart-code" v-model="form.code" class="chart-input" placeholder="Ej.: 1.1.01" autocomplete="off" :invalid="!!fieldErrors.code" :disabled="isSaving" />
          <span v-if="fieldErrors.code" class="chart-field-error" role="alert">{{ fieldErrors.code }}</span>
          <span v-else class="chart-field-hint">Único en la compañía. La jerarquía se arma con los puntos: 1.1.01 depende de 1.1.</span>
        </div>

        <div class="chart-field">
          <label for="chart-name">Nombre *</label>
          <InputText id="chart-name" v-model="form.name" class="chart-input" placeholder="Ej.: Caja" autocomplete="off" :invalid="!!fieldErrors.name" :disabled="isSaving" />
          <span v-if="fieldErrors.name" class="chart-field-error" role="alert">{{ fieldErrors.name }}</span>
        </div>

        <div class="chart-field">
          <label for="chart-type">Tipo *</label>
          <Select v-model="form.account_type" class="chart-input" input-id="chart-type" :options="accountTypes" option-label="label" option-value="value" placeholder="Seleccioná un tipo" :invalid="!!fieldErrors.account_type" :disabled="isSaving" />
          <span v-if="fieldErrors.account_type" class="chart-field-error" role="alert">{{ fieldErrors.account_type }}</span>
        </div>

        <p v-if="formError" class="chart-message chart-message-error" role="alert">{{ formError }}</p>

        <div class="chart-form-actions">
          <Button type="button" label="Cancelar" class="chart-cancel-btn" severity="secondary" outlined :disabled="isSaving" @click="dialogVisible = false" />
          <Button type="submit" class="chart-save-btn" :loading="isSaving" :disabled="isSaving">
            {{ isSaving ? 'Guardando...' : editingAccount ? 'Guardar cambios' : 'Crear cuenta' }}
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
import { BookOpen, Building2, CircleCheck, CircleMinus, Pencil, Plus, Power, Search } from '@lucide/vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tooltip from 'primevue/tooltip'
import BackLink from '../../components/BackLink.vue'
import { accountTypes } from '../../constants/accounting.constants'
import { createAccount, getAccounts, updateAccount } from '../../services/accounting.service'
import { clearSession } from '../../services/session.service'
import { showSaved } from '../../stores/saveConfirmation.store'
import { activeCompany } from '../../stores/company.store'
import '../../assets/css/ChartOfAccountsPage.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

const typeLabels = Object.fromEntries(accountTypes.map(option => [option.value, option.label]))
const statusOptions = [{ label: 'Activas', value: 'active' }, { label: 'Inactivas', value: 'inactive' }]
const formFields = ['code', 'name', 'account_type']
// Clase de color por tipo de cuenta (los tonos se definen en ChartOfAccountsPage.css)
const TYPE_CLASSES = {
  ASSET: 'chart-type-asset',
  LIABILITY: 'chart-type-liability',
  EQUITY: 'chart-type-equity',
  REVENUE: 'chart-type-revenue',
  EXPENSE: 'chart-type-expense'
}

const router = useRouter()
const route = useRoute()
const accounts = ref([])
const isLoading = ref(false)
const listError = ref('')
const actionError = ref('')
const search = ref('')
const typeFilter = ref(null)
const statusFilter = ref(null)
const togglingId = ref(null)
const dialogVisible = ref(false)
const editingAccount = ref(null)
const isSaving = ref(false)
const formError = ref('')
const fieldErrors = ref({})
const form = reactive({ code: '', name: '', account_type: null })
let listRequest = 0

const backTarget = computed(() => {
  const previous = router.options.history.state.back
  if (typeof previous !== 'string' || !previous.startsWith('/')) return '/home'
  const previousRoute = router.resolve(previous)
  if (previousRoute.path === route.path || !previousRoute.matched.some((record) => record.meta.requiresAuth)) return '/home'
  return { path: previousRoute.path, query: previousRoute.query, hash: previousRoute.hash }
})

// El backend ordena por código como texto; acá se ordena numéricamente (1.2 antes de 1.10).
const sortedAccounts = computed(() =>
  [...accounts.value].sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }))
)

// Códigos que son prefijo de otra cuenta: la API no expone un campo de padre.
const parentCodes = computed(() => {
  const parents = new Set()
  for (const { code } of accounts.value) {
    const parts = code.split('.')
    for (let size = 1; size < parts.length; size++) parents.add(parts.slice(0, size).join('.'))
  }
  return parents
})

const visibleAccounts = computed(() => {
  const term = normalizeText(search.value.trim())
  return sortedAccounts.value.filter(account => {
    if (typeFilter.value && account.account_type !== typeFilter.value) return false
    if (statusFilter.value === 'active' && !account.is_active) return false
    if (statusFilter.value === 'inactive' && account.is_active) return false
    return !term || normalizeText(`${account.code} ${account.name}`).includes(term)
  })
})

// Resumen y contador de la cabecera del listado (solo para mostrar)
const activeCount = computed(() => visibleAccounts.value.filter(account => account.is_active).length)
const inactiveCount = computed(() => visibleAccounts.value.length - activeCount.value)
const countLabel = computed(() =>
  visibleAccounts.value.length === accounts.value.length
    ? String(accounts.value.length)
    : `${visibleAccounts.value.length} de ${accounts.value.length}`
)

watch(activeCompany, () => {
  accounts.value = []
  search.value = ''
  typeFilter.value = null
  statusFilter.value = null
  actionError.value = ''
  dialogVisible.value = false
  loadAccounts()
}, { immediate: true })

onBeforeUnmount(() => { listRequest++ })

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

/**
 * Normaliza un texto para comparar sin mayúsculas ni acentos.
 * @version 1.0
 * @author Thiago
 */
function normalizeText(value) {
  return value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/**
 * Calcula el nivel jerárquico de una cuenta según los puntos de su código.
 * @version 1.0
 * @author Thiago
 */
function depthOf(code) {
  return code.split('.').length - 1
}

/**
 * Indica si otra cuenta depende de la indicada.
 * @version 1.0
 * @author Thiago
 */
function isParent(code) {
  return parentCodes.value.has(code)
}

/**
 * Devuelve la clase de color asociada al tipo de cuenta.
 * @version 1.0
 * @author Thiago
 */
function typeClass(type) {
  return TYPE_CLASSES[type] ?? 'chart-type-other'
}

/**
 * Consulta el plan de cuentas de la compañía activa.
 * @version 1.0
 * @author Thiago
 */
async function loadAccounts(accountCreated = false) {
  const request = ++listRequest
  listError.value = ''
  if (!activeCompany.value) { accounts.value = []; isLoading.value = false; return }
  if (accounts.value.length === 0) isLoading.value = true
  try {
    const result = await getAccounts(activeCompany.value.id)
    if (request === listRequest) accounts.value = result
  } catch (error) {
    if (request === listRequest && !handleUnauthorized(error)) {
      listError.value = error.status === 403
        ? 'No tenés permiso para consultar el plan de cuentas de esta compañía.'
        : 'No se pudo cargar el plan de cuentas. Intentá nuevamente.'
      if (accountCreated) listError.value = `La cuenta se creó correctamente, pero no se pudo actualizar el listado. ${listError.value}`
    }
  } finally {
    if (request === listRequest) isLoading.value = false
  }
}

/**
 * Abre el diálogo para crear una cuenta.
 * @version 1.0
 * @author Thiago
 */
function openCreate() {
  editingAccount.value = null
  resetForm()
  dialogVisible.value = true
}

/**
 * Abre el diálogo para editar una cuenta.
 * @version 1.0
 * @author Thiago
 */
function openEdit(account) {
  editingAccount.value = account
  resetForm()
  form.code = account.code
  form.name = account.name
  form.account_type = account.account_type
  dialogVisible.value = true
}

/**
 * Limpia el formulario y sus errores.
 * @version 1.0
 * @author Thiago
 */
function resetForm() {
  form.code = ''
  form.name = ''
  form.account_type = null
  formError.value = ''
  fieldErrors.value = {}
}

/**
 * Crea o actualiza la cuenta del formulario. Al editar envía solo lo que cambió.
 * @version 1.0
 * @author Thiago
 */
async function submitForm() {
  if (isSaving.value || !activeCompany.value) return
  formError.value = ''
  fieldErrors.value = {}
  const companyId = activeCompany.value.id
  const request = listRequest
  const creating = !editingAccount.value
  const payload = { code: form.code.trim(), name: form.name.trim(), account_type: form.account_type }
  isSaving.value = true
  try {
    if (editingAccount.value) {
      const changes = Object.fromEntries(
        Object.entries(payload).filter(([key, value]) => value !== editingAccount.value[key])
      )
      if (Object.keys(changes).length === 0) { dialogVisible.value = false; return }
      await updateAccount(companyId, editingAccount.value.id, changes)
    } else {
      await createAccount(companyId, payload)
    }
    if (request !== listRequest || activeCompany.value?.id !== companyId) return
    showSaved(creating ? 'Cuenta creada correctamente.' : 'Cuenta actualizada correctamente.')
    if (creating) {
      search.value = ''
      typeFilter.value = null
      statusFilter.value = null
    }
    dialogVisible.value = false
    await loadAccounts(creating)
  } catch (error) {
    if (request === listRequest && activeCompany.value?.id === companyId) applyFormError(error)
  } finally {
    isSaving.value = false
  }
}

/**
 * Traduce los errores del backend a mensajes del formulario.
 * @version 1.0
 * @author Thiago
 */
function applyFormError(error) {
  if (handleUnauthorized(error)) return
  if (error.code === 'NEX-ACC-001') {
    fieldErrors.value = { code: 'Ya existe una cuenta con ese código en esta compañía.' }
    return
  }
  if (error.code === 'NEX-ACC-002') {
    formError.value = 'Esta cuenta ya tiene movimientos en asientos publicados o revertidos: no se pueden cambiar su código, nombre ni tipo. Solo se puede activar o desactivar.'
    return
  }
  if (error.status === 400 && typeof error.errors === 'object') {
    const mapped = {}
    for (const field of formFields) {
      const value = error.errors[field]
      if (value) mapped[field] = Array.isArray(value) ? value[0] : value
    }
    fieldErrors.value = mapped
    if (Object.keys(mapped).length) return
  }
  if (error.status === 403) formError.value = 'No tenés permiso para modificar el plan de cuentas de esta compañía.'
  else if (error.status === 404) formError.value = 'La cuenta ya no existe. Actualizá el listado.'
  else formError.value = 'No se pudo guardar la cuenta. Intentá nuevamente.'
}

/**
 * Activa o desactiva una cuenta (la API no permite eliminarlas).
 * @version 1.0
 * @author Thiago
 */
async function toggleActive(account) {
  if (togglingId.value !== null || !activeCompany.value) return
  const activating = !account.is_active
  actionError.value = ''
  togglingId.value = account.id
  try {
    await updateAccount(activeCompany.value.id, account.id, { is_active: activating })
    showSaved(activating ? 'Cuenta activada.' : 'Cuenta desactivada.')
    await loadAccounts()
  } catch (error) {
    if (handleUnauthorized(error)) return
    if (error.status === 403) actionError.value = 'No tenés permiso para modificar el plan de cuentas de esta compañía.'
    else if (error.status === 404) actionError.value = 'La cuenta ya no existe. Actualizá el listado.'
    else actionError.value = 'No se pudo actualizar la cuenta. Intentá nuevamente.'
  } finally {
    togglingId.value = null
  }
}
</script>