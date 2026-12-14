<template>
  <div class="company-page">
    <header class="company-header">
      <div class="company-header-icon" aria-hidden="true">
        <Building2 :size="24" />
      </div>
      <div class="company-header-text">
        <h1>Compañías</h1>
        <p>Administrá las actividades, comercios u organizaciones registradas.</p>
      </div>
    </header>

    <section class="company-card" aria-label="Listado de compañías">
      <form class="company-toolbar" role="search" @submit.prevent="applySearch">
        <div class="company-search">
          <label for="company-search" class="company-sr-only">Buscar por nombre, razón social o CUIT</label>
          <Search class="company-search-icon" :size="18" aria-hidden="true" />
          <InputText
            id="company-search"
            v-model="query"
            class="company-search-input"
            type="search"
            placeholder="Nombre, razón social o CUIT"
            autocomplete="off"
            :disabled="loading"
          />
        </div>

        <div class="company-filter">
          <label for="company-type-filter" class="company-sr-only">Tipo de compañía</label>
          <Select
            v-model="typeFilter"
            input-id="company-type-filter"
            :options="typeOptions"
            option-label="label"
            option-value="value"
            placeholder="Todos los tipos"
            :disabled="loading"
          />
        </div>

        <div class="company-filter company-filter-status">
          <label for="company-status-filter" class="company-sr-only">Estado de la compañía</label>
          <Select
            v-model="statusFilter"
            input-id="company-status-filter"
            :options="statusOptions"
            option-label="label"
            option-value="value"
            placeholder="Todos los estados"
            :disabled="loading"
          />
        </div>

        <div class="company-toolbar-actions">
          <button
            v-tooltip.top="'Buscar'"
            type="submit"
            class="company-icon-button company-icon-button-primary"
            aria-label="Buscar"
            :disabled="loading"
          >
            <Search :size="18" aria-hidden="true" />
          </button>
          <button
            v-tooltip.top="'Limpiar filtros'"
            type="button"
            class="company-icon-button"
            aria-label="Limpiar filtros"
            :disabled="loading"
            @click="clearFilters"
          >
            <Eraser :size="18" aria-hidden="true" />
          </button>
          <span class="company-toolbar-sep" aria-hidden="true"></span>
          <RouterLink
            v-tooltip.top="'Nueva compañía'"
            to="/companies/nueva"
            class="company-icon-button company-icon-button-primary"
            aria-label="Nueva compañía"
          >
            <Plus :size="18" aria-hidden="true" />
          </RouterLink>
        </div>
      </form>

      <div v-if="errorMessage" class="company-message company-message-error" role="alert">
        {{ errorMessage }}
        <button type="button" class="company-retry" @click="loadCompanies">Reintentar</button>
      </div>
      <p v-else-if="loading" class="company-state" role="status">Cargando compañías...</p>

      <div v-else-if="allCompanies.length === 0" class="company-empty">
        <span class="company-empty-icon" aria-hidden="true">
          <Building2 :size="26" />
        </span>
        <p class="company-empty-title">Todavía no registraste ninguna compañía.</p>
        <p class="company-state">Creá la primera con el botón +.</p>
      </div>

      <template v-else>
        <p v-if="visibleCompanies.length === 0" class="company-state">No se encontraron compañías con esos filtros.</p>

        <ul v-else class="company-list" role="list">
          <li
            v-for="company in visibleCompanies"
            :key="company.id"
            :class="['company-row', { 'company-row-inactive': !company.is_active }]"
          >
            <div class="company-row-main">
              <span class="company-row-icon" aria-hidden="true">
                <Building2 :size="20" />
              </span>
              <div class="company-row-text">
                <strong class="company-row-name" :title="company.name">{{ company.name }}</strong>
                <span v-if="company.legal_name" class="company-row-legal">{{ company.legal_name }}</span>
                <span class="company-row-meta">
                  {{ typeLabel(company.type) }}{{ company.address_city ? ` · ${company.address_city}` : '' }}
                </span>
              </div>
            </div>

            <div class="company-row-data">
              <span v-if="company.tax_id" class="company-row-cuit">
                <span class="company-row-cuit-label">CUIT</span>
                {{ formatTaxId(company.tax_id) }}
              </span>
              <span v-else class="company-row-cuit company-row-cuit-empty" aria-hidden="true"></span>

              <span
                :class="[
                  'company-row-status',
                  company.is_active ? 'company-row-status-active' : 'company-row-status-inactive'
                ]"
              >
                {{ company.is_active ? 'Activo' : 'Inactivo' }}
              </span>
            </div>

            <div class="company-row-actions">
              <button
                v-tooltip.top="company.is_active ? 'Ingresar a compañía' : 'No disponible: la compañía está inactiva'"
                type="button"
                class="company-icon-button company-icon-button-row company-icon-button-enter"
                :aria-label="
                  company.is_active
                    ? `Ingresar a la compañía ${company.name}`
                    : `Ingresar a la compañía ${company.name} (no disponible: está inactiva)`
                "
                :aria-disabled="!company.is_active"
                @click="enterCompany(company)"
              >
                <LogIn :size="17" aria-hidden="true" />
              </button>

              <RouterLink
                v-tooltip.top="'Editar compañía'"
                :to="`/companies/${company.id}/edit`"
                class="company-icon-button company-icon-button-row company-icon-button-edit"
                :aria-label="`Editar compañía ${company.name}`"
              >
                <Pencil :size="17" aria-hidden="true" />
              </RouterLink>
            </div>
          </li>
        </ul>

        <p class="company-summary" role="status">
          Mostrando {{ visibleCompanies.length }} de {{ allCompanies.length }}
          {{ allCompanies.length === 1 ? 'compañía' : 'compañías' }}
        </p>
      </template>
    </section>

    <BackLink to="/home" label="Volver a Inicio" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Building2, Eraser, LogIn, Pencil, Plus, Search } from '@lucide/vue'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Tooltip from 'primevue/tooltip'
import BackLink from '../../components/BackLink.vue'
import { getCompanies } from '../../services/company.service'
import { clearSession } from '../../services/session.service'
import { selectCompany } from '../../stores/company.store'
import '../../assets/css/CompanyPage.css'

const vTooltip = Tooltip

const typeOptions = [
  { label: 'Todos los tipos', value: '' },
  { label: 'Organización', value: 'organization' },
  { label: 'Autónomo / individual', value: 'individual' }
]

const statusOptions = [
  { label: 'Todos los estados', value: '' },
  { label: 'Activo', value: 'active' },
  { label: 'Inactivo', value: 'inactive' }
]

const router = useRouter()

const query = ref('')
const appliedQuery = ref('')
const typeFilter = ref('')
const statusFilter = ref('active')
const allCompanies = ref([])
const loading = ref(true)
const errorMessage = ref('')

const visibleCompanies = computed(() => {
  const term = normalizeText(appliedQuery.value)
  const taxTerm = appliedQuery.value.replace(/[\s.-]/g, '')

  return allCompanies.value.filter(company => {
    if (typeFilter.value && company.type !== typeFilter.value) return false
    if (statusFilter.value === 'active' && !company.is_active) return false
    if (statusFilter.value === 'inactive' && company.is_active) return false
    if (!term) return true

    return (
      normalizeText(company.name).includes(term) ||
      normalizeText(company.legal_name ?? '').includes(term) ||
      (taxTerm !== '' && (company.tax_id ?? '').includes(taxTerm))
    )
  })
})

/**
 * Describe el tipo de compañía para mostrarlo en pantalla.
 *
 * @version 1.0
 * @author Antonio
 */
function typeLabel(type) {
  return type === 'organization' ? 'Organización' : 'Autónomo / individual'
}

/**
 * Normaliza un texto para comparar sin mayúsculas ni acentos.
 *
 * @version 1.0
 * @author Thiago
 */
function normalizeText(value) {
  return value.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/**
 * Muestra un CUIT de 11 dígitos con guiones (XX-XXXXXXXX-X); cualquier otro valor se muestra tal cual.
 *
 * @version 1.0
 * @author Thiago
 */
function formatTaxId(taxId) {
  return /^\d{11}$/.test(taxId) ? `${taxId.slice(0, 2)}-${taxId.slice(2, 10)}-${taxId.slice(10)}` : taxId
}

/**
 * Consulta todas las compañías del usuario, activas e inactivas, para filtrarlas en pantalla.
 *
 * @version 1.1
 * @author Antonio
 */
async function loadCompanies() {
  loading.value = true
  errorMessage.value = ''

  try {
    allCompanies.value = await getCompanies('all')
  } catch (error) {
    if (error.status === 401 && error.code === 'NEX-USR-010') {
      clearSession()
      router.push('/login')
      return
    }
    allCompanies.value = []
    errorMessage.value = error instanceof Error ? error.message : 'No se pudo cargar el listado. Intentá nuevamente.'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadCompanies()
})

/**
 * Aplica el texto de búsqueda ingresado; los filtros de tipo y estado se aplican al elegirlos.
 *
 * @version 1.0
 * @author Thiago
 */
function applySearch() {
  appliedQuery.value = query.value.trim()
}

/**
 * Restablece la búsqueda y los filtros al estado inicial sin volver a consultar la API.
 *
 * @version 1.0
 * @author Thiago
 */
function clearFilters() {
  query.value = ''
  appliedQuery.value = ''
  typeFilter.value = ''
  statusFilter.value = 'active'
}

/**
 * Establece la compañía como activa y va al inicio. Las inactivas no están disponibles.
 *
 * @version 1.0
 * @author Thiago
 */
function enterCompany(company) {
  if (!company.is_active) return
  selectCompany(company)
  router.push('/home')
}
</script>