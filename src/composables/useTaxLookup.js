import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { lookupTaxId } from '../services/taxLookup.service'

/**
 * Gestiona sugerencias fiscales sin sobrescribir las ediciones del usuario. 
 * @version 1.1 
 */
export function useTaxLookup({ cuit, enabled, fields, onUnauthorized }) {
  const state = ref('')
  const normalized = computed(() => cuit().replace(/[\s.\-]/g, ''))
  const edited = new Set()
  const automatic = new Map()
  const queried = new Map()
  const pending = new Map()
  let applying = false
  let generation = 0
  let cacheGeneration = 0
  let timer

  for (const [key, field] of Object.entries(fields)) {
    watch(field.get, () => {
      if (!applying) { edited.add(key); automatic.delete(key) }
    }, { flush: 'sync' })
  }

  function valid(value) {
    if (!/^\d{11}$/.test(value)) return false
    const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
    const remainder = weights.reduce((sum, weight, index) => sum + Number(value[index]) * weight, 0) % 11
    return Number(value[10]) === (remainder === 0 ? 0 : remainder === 1 ? 9 : 11 - remainder)
  }

  function apply(data) {
    applying = true
    for (const [key, field] of Object.entries(fields)) {
      const value = data[key]
      if (value !== null && value !== undefined && !edited.has(key)) {
        field.set(value)
        automatic.set(key, value)
      }
    }
    applying = false
    state.value = 'success'
  }

  watch([normalized, enabled], ([value, active], previous) => {
    clearTimeout(timer)
    const version = ++generation
    state.value = ''
    if (previous && value !== previous[0] && previous[1]) {
      applying = true
      for (const [key, prior] of automatic) {
        const field = fields[key]
        if (field.get() === prior) field.set(field.empty)
      }
      applying = false
      automatic.clear()
    }
    if (!active || !valid(value)) return
    if (queried.has(value)) {
      apply(queried.get(value))
      return
    }
    timer = setTimeout(async () => {
      state.value = 'loading'
      const cacheVersion = cacheGeneration
      try {
        if (!pending.has(value)) pending.set(value, lookupTaxId(value))
        const data = await pending.get(value)
        if (cacheVersion === cacheGeneration) queried.set(value, data)
        if (version === generation && enabled() && normalized.value === value) apply(data)
      } catch (error) {
        if (version !== generation) return
        if (!onUnauthorized(error)) state.value = 'unavailable'
      } finally {
        pending.delete(value)
      }
    }, 300)
  }, { flush: 'sync' })

  function reset() {
    clearTimeout(timer); generation++; cacheGeneration++; state.value = ''
    edited.clear(); automatic.clear(); queried.clear()
  }
  onBeforeUnmount(reset)
  return { state, reset }
}
