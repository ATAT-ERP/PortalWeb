<template>
  <section id="puntos-de-venta" ref="sectionRef" class="company-form-card company-pos" aria-labelledby="company-pos-title">
    <div class="company-form-section">
      <header class="company-form-section-head">
        <span class="company-form-section-icon" aria-hidden="true"><Store :size="17" /></span>
        <h2 id="company-pos-title" class="company-form-section-title">Puntos de venta</h2>
        <span v-if="canManage && points.length" class="company-form-section-note">{{ countLabel }}</span>
        <button
          v-if="canManage"
          v-tooltip.top="'Crear punto de venta'"
          type="button"
          :class="['company-form-icon-button', 'company-pos-create', { 'is-busy': isCreating }]"
          aria-label="Crear punto de venta"
          :aria-busy="isCreating"
          :disabled="isSaving"
          @click="createPoint"
        >
          <Plus :size="17" aria-hidden="true" />
        </button>
      </header>

      <p v-if="isLoading" class="company-pos-state" role="status">Cargando puntos de venta...</p>

      <div v-else-if="loadError" class="company-pos-message" role="alert">
        {{ loadError }}
        <button type="button" class="company-pos-retry" @click="loadPoints">Reintentar</button>
      </div>

      <div v-else-if="missingProfile" class="company-pos-empty">
        <p class="company-pos-empty-title">Para administrar los puntos de venta, primero configurá el perfil fiscal de esta compañía.</p>
        <p class="company-pos-empty-hint">Cuando lo configures, los puntos de venta aparecen acá.</p>
        <div class="company-pos-empty-actions">
          <button
            v-tooltip.top="'Ir al perfil fiscal'"
            type="button"
            class="company-form-icon-button company-pos-small-button"
            aria-label="Ir al perfil fiscal"
            @click="goToFiscalProfile"
          >
            <Landmark :size="17" aria-hidden="true" />
          </button>
          <button
            v-tooltip.top="'Comprobar de nuevo'"
            type="button"
            class="company-form-icon-button company-pos-small-button"
            aria-label="Comprobar de nuevo si el perfil fiscal está configurado"
            @click="loadPoints"
          >
            <RefreshCw :size="17" aria-hidden="true" />
          </button>
        </div>
      </div>

      <template v-else>
        <p v-if="actionError" class="company-pos-message" role="alert">{{ actionError }}</p>

        <div v-if="points.length === 0" class="company-pos-empty">
          <p class="company-pos-empty-title">Esta compañía todavía no tiene puntos de venta.</p>
          <p class="company-pos-empty-hint">Creá el primero con el botón +. El número se asigna automáticamente.</p>
        </div>

        <template v-else>
          <p class="company-pos-hint">El número se asigna automáticamente al crear cada punto de venta.</p>

          <ul class="company-pos-grid" role="list">
            <li
              v-for="point in sortedPoints"
              :key="point.id"
              :class="['company-pos-card', point.is_active ? 'company-pos-card-active' : 'company-pos-card-inactive']"
            >
              <div class="company-pos-card-top">
                <span class="company-pos-label">Punto de venta</span>
                <span :class="['company-pos-status', point.is_active ? 'company-pos-status-active' : 'company-pos-status-inactive']">
                  <component :is="point.is_active ? CircleCheck : CircleMinus" :size="14" aria-hidden="true" />
                  {{ point.is_active ? 'Activo' : 'Inactivo' }}
                </span>
              </div>

              <p class="company-pos-number">{{ point.number }}</p>

              <div class="company-pos-card-bottom">
                <span class="company-pos-date">Creado {{ formatDate(point.created_at) }}</span>
                <button
                  v-tooltip.top="point.is_active ? 'Desactivar punto de venta' : 'Activar punto de venta'"
                  type="button"
                  :class="[
                    'company-form-icon-button',
                    'company-pos-toggle',
                    point.is_active ? 'company-pos-toggle-deactivate' : 'company-pos-toggle-activate',
                    { 'is-busy': isSaving && savingId === point.id }
                  ]"
                  :aria-label="`${point.is_active ? 'Desactivar' : 'Activar'} punto de venta ${point.number}`"
                  :aria-busy="isSaving && savingId === point.id"
                  :disabled="isSaving"
                  @click="changeStatus(point)"
                >
                  <Power :size="17" aria-hidden="true" />
                </button>
              </div>
            </li>
          </ul>
        </template>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CircleCheck, CircleMinus, Landmark, Plus, Power, RefreshCw, Store } from '@lucide/vue'
import Tooltip from 'primevue/tooltip'
import { activatePointOfSale, createPointOfSale, deactivatePointOfSale, getPointsOfSale } from '../../services/billing.service'
import { clearSession } from '../../services/session.service'
import { showSaved } from '../../stores/saveConfirmation.store'
import '../../assets/css/CompanyPointsOfSale.css'

// Registro local de la directiva: evita tocar main.js
const vTooltip = Tooltip

const props = defineProps({
  companyId: { type: String, required: true },
  // Se incrementa cuando se guarda el perfil fiscal: si faltaba, la sección vuelve a comprobarlo
  refreshKey: { type: Number, default: 0 }
})

const NO_PROFILE_MESSAGE = 'No FiscalProfile matches the given query.'

const router = useRouter()
const route = useRoute()
const sectionRef = ref(null)

const points = ref([])
const isLoading = ref(false)
const isSaving = ref(false)
const savingId = ref(null)
const loadError = ref('')
const actionError = ref('')
// Sin perfil fiscal no se pueden consultar ni crear puntos de venta: es un estado válido de la compañía
const missingProfile = ref(false)
let loadId = 0
let companyVersion = 0
let scrollPending = route.hash === '#puntos-de-venta'

const canManage = computed(() => !isLoading.value && !loadError.value && !missingProfile.value)
const isCreating = computed(() => isSaving.value && savingId.value === null)
// El backend no declara un orden para este listado: se muestran por número ascendente
const sortedPoints = computed(() =>
  [...points.value].sort((a, b) => Number(a.number) - Number(b.number) || a.id - b.id)
)
const countLabel = computed(() => `${points.value.length} ${points.value.length === 1 ? 'punto' : 'puntos'}`)

watch(() => props.companyId, () => {
  companyVersion++
  points.value = []
  loadError.value = ''
  actionError.value = ''
  missingProfile.value = false
  isSaving.value = false
  savingId.value = null
  loadPoints()
}, { immediate: true })

watch(() => props.refreshKey, () => {
  if (missingProfile.value && !isLoading.value) loadPoints()
})

onMounted(() => {
  if (scrollPending) nextTick(scrollToSection)
})

onBeforeUnmount(() => { loadId++; companyVersion++ })

/**
 * Lleva la vista hasta esta sección (se usa cuando se llega con #puntos-de-venta).
 * @version 1.0
 * @author Thiago
 */
function scrollToSection() {
  sectionRef.value?.scrollIntoView({ block: 'start' })
}

/**
 * Lleva la vista hasta la sección de perfil fiscal, que está más arriba en la misma pantalla.
 * @version 1.0
 * @author Thiago
 */
function goToFiscalProfile() {
  document.getElementById('perfil-fiscal')?.scrollIntoView({ block: 'start' })
}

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
 * Consulta los puntos de venta de la compañía.
 * @version 1.0
 * @author Agustin
 */
async function loadPoints() {
  const request = ++loadId
  loadError.value = ''
  missingProfile.value = false
  isLoading.value = true
  try {
    const result = await getPointsOfSale(props.companyId)
    if (request === loadId) points.value = result
  } catch (error) {
    if (request !== loadId || handleUnauthorized(error)) return
    if (error.status === 404 && error.message === NO_PROFILE_MESSAGE) {
      points.value = []
      missingProfile.value = true
    } else if (error.status === 403) {
      loadError.value = 'No tenés permiso para consultar los puntos de venta de esta compañía.'
    } else if (error.status === 404) {
      loadError.value = 'No se encontró el recurso solicitado. Intentá nuevamente.'
    } else {
      loadError.value = 'No se pudieron cargar los puntos de venta. Intentá nuevamente.'
    }
  } finally {
    if (request === loadId) {
      isLoading.value = false
      if (scrollPending) {
        scrollPending = false
        nextTick(scrollToSection)
      }
    }
  }
}

/**
 * Solicita la creación de un punto de venta; el número lo asigna el backend.
 * @version 1.0
 * @author Agustin
 */
function createPoint() {
  runAction(null, createPointOfSale, 'Punto de venta creado correctamente.')
}

/**
 * Solicita el cambio de estado de un punto de venta.
 * @version 1.0
 * @author Agustin
 */
function changeStatus(point) {
  runAction(point.id, point.is_active ? deactivatePointOfSale : activatePointOfSale, point.is_active ? 'Punto de venta desactivado.' : 'Punto de venta activado.')
}

/**
 * Incorpora o reemplaza un punto de venta en el listado con la respuesta del servidor.
 * Si la respuesta no trae un punto válido, se vuelve a consultar el listado.
 * @version 1.0
 * @author Thiago
 */
function applyPoint(point) {
  if (point && typeof point === 'object' && point.id !== undefined) {
    points.value = points.value.some(entry => entry.id === point.id)
      ? points.value.map(entry => (entry.id === point.id ? point : entry))
      : [...points.value, point]
    return
  }
  loadPoints()
}

/**
 * Ejecuta una acción sobre puntos de venta. Solo actualiza el punto afectado; si falla, el estado anterior se conserva.
 * @version 1.1
 * @author Agustin
 */
async function runAction(pointId, action, message) {
  if (isSaving.value) return
  const companyId = props.companyId
  const version = companyVersion
  isSaving.value = true
  savingId.value = pointId
  actionError.value = ''
  try {
    const result = await action(companyId, pointId)
    if (version !== companyVersion) return
    applyPoint(result)
    showSaved(message)
  } catch (error) {
    if (version !== companyVersion || handleUnauthorized(error)) return
    if (error.status === 400) {
      const messages = error.errors && Object.values(error.errors).flat().filter(value => typeof value === 'string')
      actionError.value = messages?.length ? messages.join(' ') : error.message !== 'La solicitud falló con estado 400' ? error.message : 'No se pudo realizar la operación. Revisá los datos e intentá nuevamente.'
    } else if (error.status === 403) {
      actionError.value = 'No tenés permiso para administrar los puntos de venta de esta compañía.'
    } else if (error.status === 404) {
      actionError.value = 'No se encontró el punto de venta o el perfil fiscal. Actualizá el listado e intentá nuevamente.'
      loadPoints()
    } else {
      actionError.value = 'No se pudo completar la operación. Intentá nuevamente.'
    }
  } finally {
    if (version === companyVersion) {
      isSaving.value = false
      savingId.value = null
    }
  }
}

/**
 * Formatea una fecha para mostrarla en pantalla.
 * @version 1.0
 * @author Agustin
 */
function formatDate(value) {
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}
</script>