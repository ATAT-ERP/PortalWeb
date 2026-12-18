<template>
  <section id="perfil-fiscal" ref="sectionRef" class="company-form-card company-fiscal" aria-labelledby="company-fiscal-title">
    <div class="company-form-section">
      <header class="company-form-section-head">
        <span class="company-form-section-icon" aria-hidden="true"><Landmark :size="17" /></span>
        <h2 id="company-fiscal-title" class="company-form-section-title">Perfil fiscal</h2>
        <span v-if="editing" class="company-fiscal-mode">{{ profile ? 'Editando' : 'Configurando' }}</span>
        <span v-else-if="!isLoading && !loadError && !profile" class="company-form-section-note">Opcional</span>
        <button
          v-if="!editing && !isLoading && !loadError"
          ref="headButtonRef"
          v-tooltip.top="startLabel"
          type="button"
          class="company-form-icon-button company-fiscal-head-button"
          :aria-label="startLabel"
          @click="startEditing"
        >
          <component :is="profile ? Pencil : Plus" :size="17" aria-hidden="true" />
        </button>
      </header>

      <p v-if="isLoading" class="company-fiscal-state" role="status">Cargando perfil fiscal...</p>

      <div v-else-if="loadError" class="company-fiscal-message" role="alert">
        {{ loadError }}
        <button type="button" class="company-fiscal-retry" @click="loadProfile">Reintentar</button>
      </div>

      <form v-else-if="editing" id="company-fiscal-form" class="company-fiscal-form" novalidate @submit.prevent="saveProfile">
        <div class="company-fiscal-grid">
          <div class="company-field company-fiscal-field-vat" :class="{ 'company-field-invalid': fieldErrors.vat_condition }">
            <label for="fiscal-vat-condition">Condición frente al IVA *</label>
            <select
              id="fiscal-vat-condition"
              v-model="form.vat_condition"
              :class="{ 'company-fiscal-select-empty': form.vat_condition === null }"
              :disabled="isSaving"
              :aria-invalid="!!fieldErrors.vat_condition"
              :aria-describedby="fieldErrors.vat_condition ? 'fiscal-vat-error' : undefined"
              @change="fieldErrors.vat_condition = ''"
            >
              <option :value="null" disabled>Seleccioná una condición</option>
              <option v-for="option in vatConditions" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
            <span v-if="fieldErrors.vat_condition" id="fiscal-vat-error" class="company-field-error" role="alert">{{ fieldErrors.vat_condition }}</span>
          </div>

          <div class="company-field" :class="{ 'company-field-invalid': fieldErrors.gross_income }">
            <label for="fiscal-gross-income">Ingresos brutos</label>
            <input
              id="fiscal-gross-income"
              v-model="form.gross_income"
              type="text"
              maxlength="30"
              placeholder="Opcional"
              autocomplete="off"
              :disabled="isSaving"
              :aria-invalid="!!fieldErrors.gross_income"
              :aria-describedby="fieldErrors.gross_income ? 'fiscal-income-error' : undefined"
              @input="fieldErrors.gross_income = ''"
            />
            <span v-if="fieldErrors.gross_income" id="fiscal-income-error" class="company-field-error" role="alert">{{ fieldErrors.gross_income }}</span>
          </div>

          <div class="company-field" :class="{ 'company-field-invalid': fieldErrors.business_start_date }">
            <label for="fiscal-business-start-date">Inicio de actividades</label>
            <input
              id="fiscal-business-start-date"
              v-model="form.business_start_date"
              type="date"
              :disabled="isSaving"
              :aria-invalid="!!fieldErrors.business_start_date"
              :aria-describedby="fieldErrors.business_start_date ? 'fiscal-date-error' : undefined"
              @input="fieldErrors.business_start_date = ''"
            />
            <span v-if="fieldErrors.business_start_date" id="fiscal-date-error" class="company-field-error" role="alert">{{ fieldErrors.business_start_date }}</span>
          </div>
        </div>

        <p v-if="accountsError" class="company-fiscal-message" role="alert">
          {{ accountsError }} <button type="button" class="company-fiscal-retry" @click="loadAccounts">Reintentar</button>
        </p>
        <div class="company-fiscal-grid">
          <div v-for="field in accountFields" :key="field.key" class="company-field" :class="{ 'company-field-invalid': fieldErrors[field.key] }">
            <label :for="`fiscal-${field.key}`">{{ field.label }}{{ field.key === 'vat_account' ? ' (opcional)' : '' }}</label>
            <Select :input-id="`fiscal-${field.key}`" v-model="form[field.key]" :options="accountOptions(field)"
              option-label="label" option-value="value" option-disabled="disabled" placeholder="Sin configurar"
              show-clear filter :loading="isLoadingAccounts" :disabled="isSaving || isLoadingAccounts || !!accountsError"
              :invalid="!!fieldErrors[field.key]" :aria-describedby="fieldErrors[field.key] ? `fiscal-${field.key}-error` : undefined"
              @update:model-value="fieldErrors[field.key] = ''" />
            <span v-if="fieldErrors[field.key]" :id="`fiscal-${field.key}-error`" class="company-field-error" role="alert">{{ fieldErrors[field.key] }}</span>
          </div>
        </div>
        <p v-if="saveError" class="company-fiscal-message" role="alert">{{ saveError }}</p>
      </form>

      <dl v-else-if="profile" class="company-fiscal-grid company-fiscal-data">
        <div class="company-fiscal-datum company-fiscal-field-vat">
          <dt>Condición frente al IVA</dt>
          <dd>{{ vatLabel }}</dd>
        </div>
        <div class="company-fiscal-datum">
          <dt>Ingresos brutos</dt>
          <dd :class="{ 'company-fiscal-empty-value': !profile.gross_income }">{{ profile.gross_income || '—' }}</dd>
        </div>
        <div class="company-fiscal-datum">
          <dt>Inicio de actividades</dt>
          <dd :class="{ 'company-fiscal-empty-value': !profile.business_start_date }">{{ startDateText }}</dd>
        </div>
      </dl>

      <div v-else class="company-fiscal-empty">
        <p class="company-fiscal-empty-title">Esta compañía todavía no tiene perfil fiscal.</p>
        <p class="company-fiscal-empty-hint">Es opcional. Se necesita para trabajar con puntos de venta y comprobantes.</p>
      </div>
    </div>

    <div v-if="editing" class="company-form-footer">
      <button
        v-tooltip.top="'Cancelar'"
        type="button"
        class="company-form-icon-button"
        :aria-label="profile ? 'Cancelar la edición del perfil fiscal' : 'Cancelar la configuración del perfil fiscal'"
        :disabled="isSaving"
        @click="cancelEditing"
      >
        <X :size="18" aria-hidden="true" />
      </button>
      <button
        v-tooltip.top="saveLabel"
        type="submit"
        form="company-fiscal-form"
        :class="['company-form-icon-button', 'company-form-icon-button-primary', { 'is-busy': isSaving }]"
        :aria-label="saveLabel"
        :aria-busy="isSaving"
        :disabled="isSaving"
      >
        <Save :size="18" aria-hidden="true" />
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Landmark, Pencil, Plus, Save, X } from '@lucide/vue'
import Select from 'primevue/select'
import { getAccounts } from '../../services/accounting.service'
import Tooltip from 'primevue/tooltip'
import { vatConditions } from '../../constants/billing.constants'
import { createFiscalProfile, getFiscalProfile, updateFiscalProfile } from '../../services/billing.service'
import { clearSession } from '../../services/session.service'
import { showSaved } from '../../stores/saveConfirmation.store'
import '../../assets/css/CompanyFiscalProfile.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

const props = defineProps({
  companyId: { type: String, required: true }
})
const emit = defineEmits(['pending-change', 'profile-saved'])

const NO_PROFILE_MESSAGE = 'No FiscalProfile matches the given query.'
const vatLabels = Object.fromEntries(vatConditions.map(option => [option.value, option.label]))

const router = useRouter()
const route = useRoute()
const sectionRef = ref(null)
const headButtonRef = ref(null)

const accountFields = [
  { key: 'receivable_account', label: 'Cuenta de créditos por ventas', type: 'ASSET' },
  { key: 'revenue_account', label: 'Cuenta de ingresos', type: 'REVENUE' },
  { key: 'vat_account', label: 'Cuenta de IVA', type: 'LIABILITY' }
]
const emptyForm = () => ({ vat_condition: null, gross_income: '', business_start_date: '', receivable_account: null, revenue_account: null, vat_account: null })
const emptyErrors = () => ({ vat_condition: '', gross_income: '', business_start_date: '', receivable_account: '', revenue_account: '', vat_account: '' })
const formFromProfile = profile => ({
  vat_condition: profile.vat_condition,
  gross_income: profile.gross_income ?? '',
  business_start_date: profile.business_start_date ?? '',
  receivable_account: profile.receivable_account,
  revenue_account: profile.revenue_account,
  vat_account: profile.vat_account
})

// Perfil guardado en el servidor; null significa que la compañía todavía no lo configuró (estado válido)
const profile = ref(null)
const editing = ref(false)
const form = reactive(emptyForm())
const fieldErrors = reactive(emptyErrors())
const isLoading = ref(false)
const isSaving = ref(false)
const loadError = ref('')
const saveError = ref('')
const accounts = ref([])
const accountsError = ref('')
const isLoadingAccounts = ref(false)
let loadId = 0
let companyVersion = 0

const startLabel = computed(() => (profile.value ? 'Editar perfil fiscal' : 'Configurar perfil fiscal'))
const saveLabel = computed(() => (isSaving.value ? 'Guardando...' : profile.value ? 'Guardar cambios del perfil fiscal' : 'Crear perfil fiscal'))
const vatLabel = computed(() => (profile.value ? vatLabels[profile.value.vat_condition] ?? `Código ${profile.value.vat_condition}` : ''))
const startDateText = computed(() => (profile.value?.business_start_date ? formatDate(profile.value.business_start_date) : '—'))

// Hay cambios pendientes mientras se edita con valores distintos a los guardados, o mientras se guarda
const isDirty = computed(() =>
  editing.value && JSON.stringify(form) !== JSON.stringify(profile.value ? formFromProfile(profile.value) : emptyForm())
)
const isPending = computed(() => editing.value && (isSaving.value || isDirty.value))
watch(isPending, value => emit('pending-change', value), { immediate: true })

watch(() => props.companyId, () => {
  companyVersion++
  profile.value = null
  accounts.value = []
  accountsError.value = ''
  isLoadingAccounts.value = false
  editing.value = false
  isSaving.value = false
  saveError.value = ''
  Object.assign(form, emptyForm())
  Object.assign(fieldErrors, emptyErrors())
  loadProfile()
}, { immediate: true })

onMounted(() => {
  if (route.hash === '#perfil-fiscal') nextTick(() => sectionRef.value?.scrollIntoView({ block: 'start' }))
})

onBeforeUnmount(() => { loadId++; companyVersion++ })

/**
 * Gestiona una respuesta de sesión inválida.
 * @version 1.0
 * @author Agustin
 */
function handleUnauthorized(error) {
  if (error.status !== 401 || error.code !== 'NEX-USR-010') return false
  clearSession()
  router.push('/login')
  return true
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
 * Consulta el perfil fiscal de la compañía. La ausencia de perfil no es un error: la sección muestra su estado vacío.
 * @version 1.0
 * @author Agustin
 */
async function loadProfile() {
  const request = ++loadId
  const companyId = props.companyId
  loadError.value = ''
  isLoading.value = true
  try {
    const result = await getFiscalProfile(companyId)
    if (request === loadId) profile.value = result
  } catch (error) {
    if (request !== loadId || handleUnauthorized(error)) return
    if (error.status === 404 && error.message === NO_PROFILE_MESSAGE) {
      profile.value = null
    } else if (error.status === 403) {
      loadError.value = 'No tenés permiso para consultar el perfil fiscal de esta compañía.'
    } else if (error.status === 404) {
      loadError.value = 'No se encontró el recurso solicitado. Intentá nuevamente.'
    } else {
      loadError.value = 'No se pudo cargar el perfil fiscal. Intentá nuevamente.'
    }
  } finally {
    if (request === loadId) isLoading.value = false
  }
}

/** Devuelve cuentas activas del tipo requerido y conserva visible una referencia no disponible. @version 1.0 */
function accountOptions(field) {
  const options = accounts.value.filter(account => account.is_active && account.account_type === field.type)
    .map(account => ({ value: account.id, label: `${account.code} — ${account.name}` }))
  const selected = form[field.key]
  if (selected !== null && !options.some(option => option.value === selected)) {
    const account = accounts.value.find(entry => entry.id === selected)
    options.unshift({ value: selected, label: account ? `${account.code} — ${account.name} (no disponible)` : `Cuenta #${selected} (no disponible)`, disabled: true })
  }
  return options
}

/** Consulta el plan de cuentas de la compañía en edición. @version 1.0 */
async function loadAccounts() {
  const version = companyVersion
  isLoadingAccounts.value = true
  accountsError.value = ''
  try {
    const result = await getAccounts(props.companyId)
    if (version === companyVersion) accounts.value = result
  } catch (error) {
    if (version === companyVersion && !handleUnauthorized(error)) accountsError.value = 'No se pudieron cargar las cuentas contables.'
  } finally {
    if (version === companyVersion) isLoadingAccounts.value = false
  }
}

/** Abre el formulario y carga las cuentas de la compañía. @version 1.1 */
function startEditing() {
  Object.assign(form, profile.value ? formFromProfile(profile.value) : emptyForm())
  Object.assign(fieldErrors, emptyErrors())
  saveError.value = ''
  editing.value = true
  loadAccounts()
  nextTick(() => document.getElementById('fiscal-vat-condition')?.focus())
}

/**
 * Cierra el formulario sin guardar y recupera los valores guardados. No hace ninguna solicitud.
 * @version 1.0
 * @author Thiago
 */
function cancelEditing() {
  if (isSaving.value) return
  editing.value = false
  Object.assign(form, profile.value ? formFromProfile(profile.value) : emptyForm())
  Object.assign(fieldErrors, emptyErrors())
  saveError.value = ''
  nextTick(() => headButtonRef.value?.focus())
}

/**
 * Guarda el perfil fiscal y comprueba las cuentas recuperadas.
 * @version 1.1
 * @author Agustin
 */
async function saveProfile() {
  if (isSaving.value) return
  Object.assign(fieldErrors, emptyErrors())
  saveError.value = ''
  if (form.vat_condition === null) {
    fieldErrors.vat_condition = 'Seleccioná una condición frente al IVA.'
    return
  }
  const companyId = props.companyId
  const version = companyVersion
  const creating = profile.value === null
  const payload = { vat_condition: form.vat_condition, gross_income: form.gross_income, business_start_date: form.business_start_date || null }
  for (const field of accountFields) {
    if (creating || form[field.key] !== profile.value[field.key]) payload[field.key] = form[field.key]
  }
  isSaving.value = true
  try {
    const saved = creating ? await createFiscalProfile(companyId, payload) : await updateFiscalProfile(companyId, payload)
    if (version !== companyVersion) return
    profile.value = saved
    let result
    try {
      result = await getFiscalProfile(companyId)
    } catch (error) {
      if (version === companyVersion && !handleUnauthorized(error)) saveError.value = 'El perfil se guardó, pero no se pudo comprobar su persistencia. Volvé a cargar la página.'
      return
    }
    if (version !== companyVersion) return
    profile.value = result
    if (accountFields.some(field => result[field.key] !== form[field.key])) {
      saveError.value = 'El perfil se guardó, pero las cuentas recuperadas no coinciden con las seleccionadas. Revisá la configuración.'
      return
    }
    editing.value = false
    showSaved('Perfil fiscal guardado correctamente.')
    emit('profile-saved')
    await nextTick()
    headButtonRef.value?.focus()
  } catch (error) {
    if (version !== companyVersion || handleUnauthorized(error)) return
    if (error.status === 400) {
      for (const key of Object.keys(fieldErrors)) {
        const messages = error.errors?.[key]
        if (messages) fieldErrors[key] = Array.isArray(messages) ? messages.join(' ') : messages
      }
      const general = error.errors?.company || error.errors?.non_field_errors
      saveError.value = general ? (Array.isArray(general) ? general.join(' ') : general) : 'Revisá los datos ingresados e intentá nuevamente.'
    } else if (error.status === 403) {
      saveError.value = 'No tenés permiso para guardar el perfil fiscal de esta compañía.'
    } else if (error.status === 404) {
      saveError.value = 'No se encontró el perfil fiscal. Volvé a cargar la página para actualizar su estado.'
    } else {
      saveError.value = 'No se pudo guardar el perfil fiscal. Intentá nuevamente.'
    }
  } finally {
    if (version === companyVersion) isSaving.value = false
  }
}
</script>