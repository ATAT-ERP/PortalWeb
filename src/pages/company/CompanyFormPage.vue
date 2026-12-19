<template>
  <div class="company-form-page">
    <header class="company-header">
      <div class="company-header-icon" aria-hidden="true">
        <Building2 :size="24" />
      </div>
      <div class="company-header-text">
        <h1>{{ isEditing ? 'Editar compañía' : 'Nueva compañía' }}</h1>
        <p>{{ isEditing ? 'Modificá los datos de la compañía.' : 'Registrá una actividad, comercio u organización dentro de A.T.A.T.' }}</p>
      </div>
    </header>

    <div class="company-form-stack">
      <form class="company-form-card" novalidate @submit.prevent="handleSubmit">
        <p v-if="isLoading" class="company-form-state" role="status">Cargando datos de la compañía...</p>

        <section class="company-form-section" aria-labelledby="company-section-general">
          <header class="company-form-section-head">
            <span class="company-form-section-icon" aria-hidden="true"><Info :size="17" /></span>
            <h2 id="company-section-general" class="company-form-section-title">Información general</h2>
          </header>

          <div class="company-form-grid">
            <fieldset class="company-form-fieldset">
              <legend class="company-form-legend">Tipo de actividad</legend>
              <div class="company-type-options">
                <label class="company-type-option" :class="{ checked: form.type === 'individual' }">
                  <input v-model="form.type" type="radio" value="individual" :disabled="fieldsDisabled" />
                  <UserRound :size="18" aria-hidden="true" />
                  <span>Autónomo / individual</span>
                </label>
                <label class="company-type-option" :class="{ checked: form.type === 'organization' }">
                  <input v-model="form.type" type="radio" value="organization" :disabled="fieldsDisabled" />
                  <Building2 :size="18" aria-hidden="true" />
                  <span>Organización</span>
                </label>
              </div>
            </fieldset>

            <div class="company-field company-field-name" :class="{ 'company-field-invalid': serverErrors.name || (touched.name && nameError) }">
              <label for="name">Nombre *</label>
              <input
                id="name"
                v-model="form.name"
                type="text"
                placeholder="Nombre de la compañía"
                autocomplete="off"
                :disabled="fieldsDisabled"
                @blur="touched.name = true"
              />
              <span v-if="serverErrors.name || (touched.name && nameError)" class="company-field-error" role="alert">
                {{ serverErrors.name || nameError }}
              </span>
            </div>

            <div class="company-field company-field-legal">
              <label for="legal-name">Razón social</label>
              <input
                id="legal-name"
                v-model="form.legal_name"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>

            <div class="company-field company-field-tax" :class="{ 'company-field-invalid': serverErrors.tax_id || (touched.tax_id && taxIdError) }">
              <label for="tax-id">CUIT</label>
              <input
                id="tax-id"
                v-model="form.tax_id"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
                @blur="touched.tax_id = true"
              />
              <span v-if="serverErrors.tax_id || (touched.tax_id && taxIdError)" class="company-field-error" role="alert">
                {{ serverErrors.tax_id || taxIdError }}
              </span>
              <span v-if="taxLookupMessage" class="company-field-hint" role="status">{{ taxLookupMessage }}</span>
              <span class="company-field-hint">Opcional. No constituye una verificación oficial (ARCA).</span>
            </div>
          </div>
        </section>

        <section class="company-form-section" aria-labelledby="company-section-contact">
          <header class="company-form-section-head">
            <span class="company-form-section-icon" aria-hidden="true"><Mail :size="17" /></span>
            <h2 id="company-section-contact" class="company-form-section-title">Información de contacto</h2>
          </header>

          <div class="company-form-grid">
            <div class="company-field company-field-email" :class="{ 'company-field-invalid': serverErrors.email || (touched.email && emailError) }">
              <label for="email">Email</label>
              <input
                id="email"
                v-model="form.email"
                type="email"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
                @blur="touched.email = true"
              />
              <span v-if="serverErrors.email || (touched.email && emailError)" class="company-field-error" role="alert">
                {{ serverErrors.email || emailError }}
              </span>
            </div>

            <div class="company-field company-field-phone">
              <label for="phone">Teléfono</label>
              <input
                id="phone"
                v-model="form.phone"
                type="tel"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>
          </div>
        </section>

        <section class="company-form-section" aria-labelledby="company-section-address">
          <header class="company-form-section-head">
            <span class="company-form-section-icon" aria-hidden="true"><MapPin :size="17" /></span>
            <h2 id="company-section-address" class="company-form-section-title">Dirección</h2>
            <span class="company-form-section-note">Opcional</span>
          </header>

          <div class="company-form-grid">
            <div class="company-field company-field-street">
              <label for="address-street">Calle</label>
              <input
                id="address-street"
                v-model="form.address_street"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>

            <div class="company-field company-field-number">
              <label for="address-number">Número</label>
              <input
                id="address-number"
                v-model="form.address_number"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>

            <div class="company-field">
              <label for="address-city">Ciudad</label>
              <input
                id="address-city"
                v-model="form.address_city"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>

            <div class="company-field">
              <label for="address-postal-code">Código postal</label>
              <input
                id="address-postal-code"
                v-model="form.address_postal_code"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>

            <div class="company-field">
              <label for="address-province">Provincia</label>
              <input
                id="address-province"
                v-model="form.address_province"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>

            <div class="company-field">
              <label for="address-country">País</label>
              <input
                id="address-country"
                v-model="form.address_country"
                type="text"
                placeholder="Opcional"
                autocomplete="off"
                :disabled="fieldsDisabled"
              />
            </div>
          </div>
        </section>

        <p v-if="formError && !hasServerErrors" class="company-form-error" role="alert">{{ formError }}</p>

        <div class="company-form-footer">
          <button
            v-tooltip.top="'Cancelar'"
            type="button"
            class="company-form-icon-button"
            aria-label="Cancelar"
            :disabled="isSaving"
            @click="cancel"
          >
            <X :size="18" aria-hidden="true" />
          </button>
          <button
            v-tooltip.top="saveLabel"
            type="submit"
            :class="['company-form-icon-button', 'company-form-icon-button-primary', { 'is-busy': isSaving }]"
            :aria-label="saveLabel"
            :aria-busy="isSaving"
            :disabled="isSaving || isLoading"
          >
            <Save :size="18" aria-hidden="true" />
          </button>
        </div>
      </form>

      <!-- Perfil fiscal: sección independiente, con su propio flujo de edición y guardado. Solo existe al editar una compañía -->
      <CompanyFiscalProfile v-if="isEditing" :company-id="companyId" @pending-change="fiscalPending = $event" @profile-saved="fiscalSavedCount++" />

      <!-- Puntos de venta: sección independiente que se administra a demanda. Solo existe al editar una compañía -->
      <CompanyPointsOfSale v-if="isEditing" :company-id="companyId" :refresh-key="fiscalSavedCount" />

      <!--
        Las futuras secciones de la compañía se agregan acá, debajo, como
        <section class="company-form-card"> con su propio <section class="company-form-section"> adentro.
      -->
    </div>

    <BackLink to="/companies" label="Volver a Compañías" />
  </div>
</template>

<script setup>
import BackLink from '../../components/BackLink.vue'
import CompanyFiscalProfile from '../../components/company/CompanyFiscalProfile.vue'
import CompanyPointsOfSale from '../../components/company/CompanyPointsOfSale.vue'
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
import { Building2, Info, Mail, MapPin, Save, UserRound, X } from '@lucide/vue'
import Tooltip from 'primevue/tooltip'
import { createCompany, updateCompany, getCompanyById } from '../../services/company.service'
import { clearSession } from '../../services/session.service'
import { useTaxLookup } from '../../composables/useTaxLookup'
import { addCompany } from '../../stores/company.store'
import { showSaved } from '../../stores/saveConfirmation.store'
import '../../assets/css/CompanyFormPage.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

const router = useRouter()
const route = useRoute()

const isEditing = computed(() => !!route.params.id)
const companyId = computed(() => route.params.id)

const form = ref({
  type: 'individual',
  name: '',
  legal_name: '',
  tax_id: '',
  email: '',
  phone: '',
  address_street: '',
  address_number: '',
  address_city: '',
  address_postal_code: '',
  address_province: '',
  address_country: ''
})

const isSaving = ref(false)
// En edición arranca en true para no mostrar el formulario vacío mientras se cargan los datos
const isLoading = ref(isEditing.value)
const formError = ref('')
const serverErrors = ref({})
const touched = ref({ name: false, tax_id: false, email: false })
// El perfil fiscal avisa si tiene cambios sin guardar, para no perderlos al guardar los datos generales ni al salir
const fiscalPending = ref(false)
// Se incrementa cuando se guarda el perfil fiscal; los puntos de venta lo usan para volver a comprobar si faltaba
const fiscalSavedCount = ref(0)

const { state: taxLookupState } = useTaxLookup({
  cuit: () => form.value.tax_id,
  enabled: () => !isEditing.value,
  fields: {
    legal_name: { get: () => form.value.legal_name, set: value => { form.value.legal_name = value }, empty: '' },
  },
  onUnauthorized: error => {
    if (error.status !== 401 || error.code !== 'NEX-USR-010') return false
    clearSession(); router.push('/login'); return true
  },
})

const taxLookupMessage = computed(() => {
  if (!taxLookupState.value) return ''
  if (taxLookupState.value === 'loading') return 'Consultando datos fiscales...'
  if (taxLookupState.value === 'success') return 'Datos fiscales consultados.'
  return 'No se pudieron obtener datos fiscales. Podés completarlos manualmente.'
})

const fieldsDisabled = computed(() => isSaving.value || isLoading.value)
const saveLabel = computed(() => (isSaving.value ? 'Guardando...' : isEditing.value ? 'Guardar cambios' : 'Crear compañía'))

watch(form, () => {
  serverErrors.value = {}
}, { deep: true })

const nameError = computed(() => {
  if (!form.value.name.trim()) return 'Ingresá el nombre de la compañía.'
  return ''
})

const taxIdError = computed(() => {
  const value = form.value.tax_id.replace(/[\s.\-]/g, '')
  if (!value) return ''
  if (!/^\d{11}$/.test(value)) return 'El CUIT debe tener 11 dígitos.'
  return ''
})

const emailError = computed(() => {
  const value = form.value.email.trim()
  if (!value) return ''
  if (!/^\S+@\S+\.\S+$/.test(value)) return 'Ingresá un email válido.'
  return ''
})

const isFormValid = computed(() => !nameError.value && !taxIdError.value && !emailError.value)
const hasServerErrors = computed(() => Object.keys(serverErrors.value).length > 0)

/**
 * Advierte antes de cerrar o recargar la pestaña con cambios fiscales sin guardar.
 * @version 1.0
 * @author Thiago
 */
function beforeUnload(event) {
  if (fiscalPending.value) {
    event.preventDefault()
    event.returnValue = ''
  }
}
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))

// Al salir de la pantalla con cambios fiscales sin guardar se pide confirmación
onBeforeRouteLeave(() => !fiscalPending.value || window.confirm('Hay cambios sin guardar en el perfil fiscal. ¿Querés salir y descartarlos?'))

onMounted(async () => {
  if (isEditing.value) {
    isLoading.value = true
    try {
      const company = await getCompanyById(companyId.value)
      form.value.type = company.type || 'individual'
      form.value.name = company.name || ''
      form.value.legal_name = company.legal_name || ''
      form.value.tax_id = company.tax_id || ''
      form.value.email = company.email || ''
      form.value.phone = company.phone || ''
      form.value.address_street = company.address_street || ''
      form.value.address_number = company.address_number || ''
      form.value.address_city = company.address_city || ''
      form.value.address_postal_code = company.address_postal_code || ''
      form.value.address_province = company.address_province || ''
      form.value.address_country = company.address_country || ''
    } catch (error) {
      if (error.status === 401 && error.code === 'NEX-USR-010') {
        clearSession()
        router.push('/login')
        return
      }
      formError.value = error instanceof Error ? error.message : 'No se pudo cargar la compañía. Intentá nuevamente.'
    } finally {
      isLoading.value = false
    }
  }
})

function buildPayload() {
  const optional = (value) => value.trim() || null
  return {
    type: form.value.type,
    name: form.value.name.trim(),
    legal_name: optional(form.value.legal_name),
    tax_id: optional(form.value.tax_id),
    email: optional(form.value.email),
    phone: optional(form.value.phone),
    address_street: optional(form.value.address_street),
    address_number: optional(form.value.address_number),
    address_city: optional(form.value.address_city),
    address_postal_code: optional(form.value.address_postal_code),
    address_province: optional(form.value.address_province),
    address_country: optional(form.value.address_country)
  }
}

/**
 * Vuelve al listado de compañías sin guardar.
 * @version 1.0
 * @author Thiago
 */
function cancel() {
  router.push('/companies')
}

async function handleSubmit() {
  if (isSaving.value) return

  touched.value.name = true
  touched.value.tax_id = true
  touched.value.email = true
  formError.value = ''
  serverErrors.value = {}

  if (!isFormValid.value) return

  isSaving.value = true

  try {
    if (isEditing.value) {
      await updateCompany(companyId.value, buildPayload())
      // Con cambios fiscales sin guardar no se sale de la pantalla: se perderían
      if (fiscalPending.value) {
        showSaved('Datos de la compañía guardados correctamente.')
        return
      }
    } else {
      const company = await createCompany(buildPayload())
      addCompany(company)
    }
    router.push('/companies')
  } catch (error) {
    if (error.status === 401 && error.code === 'NEX-USR-010') {
      clearSession()
      router.push('/login')
      return
    }

    formError.value = error instanceof Error ? error.message : (isEditing.value ? 'No se pudo guardar los cambios. Intentá nuevamente.' : 'No se pudo crear la compañía. Intentá nuevamente.')

    if (error.errors && typeof error.errors === 'object') {
      for (const key of Object.keys(error.errors)) {
        const value = error.errors[key]
        serverErrors.value[key] = Array.isArray(value) ? value[0] : value
      }
    }
  } finally {
    isSaving.value = false
  }
}
</script>