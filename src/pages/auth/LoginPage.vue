<template>
  <div class="login-screen">
    <div class="login-bg-grid" aria-hidden="true"></div>

    <div class="login-card">
      <RouterLink to="/" class="login-back-link">
        <ArrowLeft :size="16" aria-hidden="true" />
        Volver al inicio
      </RouterLink>

      <div class="login-layout">
        <div class="login-sidebar">
          <img class="login-logo" src="../../assets/img/atatLogo.png" alt="A.T.A.T. ERP" />
        </div>

        <div class="login-divider" aria-hidden="true"></div>

        <div class="login-main">
          <header class="login-form-header">
            <h1>Iniciar sesión</h1>
            <p>Ingresá tus credenciales para acceder al sistema.</p>
          </header>

          <form class="login-form" @submit.prevent="handleSubmit" novalidate>
            <div class="login-field" :class="{ 'login-field-invalid': touched.email && emailError }">
              <label for="email" class="login-field-label">
                <UserRound :size="16" aria-hidden="true" />
                Email
              </label>
              <input
                id="email"
                v-model="email"
                type="email"
                placeholder="Ingresá tu email"
                autocomplete="email"
                required
                :disabled="loading"
                @blur="touched.email = true"
              />
              <span v-if="touched.email && emailError" class="login-field-error">{{ emailError }}</span>
            </div>

            <div class="login-field" :class="{ 'login-field-invalid': touched.password && passwordError }">
              <label for="password" class="login-field-label">
                <LockKeyhole :size="16" aria-hidden="true" />
                Contraseña
              </label>
              <div class="login-input-wrapper">
                <input
                  id="password"
                  v-model="password"
                  :type="showPassword ? 'text' : 'password'"
                  placeholder="••••••••"
                  autocomplete="current-password"
                  required
                  :disabled="loading"
                  @blur="touched.password = true"
                />
                <button
                  type="button"
                  class="login-toggle-password"
                  :disabled="loading"
                  :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  @click="showPassword = !showPassword"
                >
                  <EyeOff v-if="showPassword" :size="18" aria-hidden="true" />
                  <Eye v-else :size="18" aria-hidden="true" />
                </button>
              </div>
              <span v-if="touched.password && passwordError" class="login-field-error">{{ passwordError }}</span>
            </div>

            <div class="login-forgot-row">
              <a href="#" class="login-forgot-link" @click.prevent>
                ¿Olvidaste tu contraseña?
              </a>
            </div>

            <p v-if="formError" class="login-form-error" role="alert">{{ formError }}</p>

            <button type="submit" class="login-submit-button" :disabled="loading">
              <LogIn :size="18" aria-hidden="true" />
              <span>Ingresar</span>
            </button>

            <div class="login-method-divider" aria-hidden="true"><span>o</span></div>
            <button type="button" class="login-google-button" :disabled="loading" @click="handleGoogle">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.91H24v7.39h11.01a9.41 9.41 0 0 1-4.08 6.17v4.79h6.6c3.86-3.56 6.08-8.8 6.08-14.44Z"/>
                <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.96l-6.6-4.79c-1.83 1.23-4.18 1.96-6.91 1.96-5.32 0-9.83-3.59-11.44-8.41H5.75v4.94A20.4 20.4 0 0 0 24 44Z"/>
                <path fill="#FBBC05" d="M12.56 27.8a12.26 12.26 0 0 1 0-7.6v-4.94H5.75a20 20 0 0 0 0 17.48l6.81-4.94Z"/>
                <path fill="#EA4335" d="M24 11.79c3 0 5.69 1.03 7.81 3.06l5.86-5.86A19.57 19.57 0 0 0 24 4 20.4 20.4 0 0 0 5.75 15.26l6.81 4.94c1.61-4.82 6.12-8.41 11.44-8.41Z"/>
              </svg>
              <span>{{ googleLoading ? 'Conectando con Google...' : 'Continuar con Google' }}</span>
            </button>

            <div class="login-links">
              <RouterLink to="/register" class="login-forgot-link">
                ¿No tenés cuenta? <strong>Registrate</strong>
              </RouterLink>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { createClient } from '@supabase/supabase-js'
import { useRouter } from 'vue-router'
import { ArrowLeft, Eye, EyeOff, LockKeyhole, LogIn, UserRound } from '@lucide/vue'
import { login, getMe } from '../../services/user.service'
import { clearSession, saveSession, clearGoogleVerifier, GOOGLE_AUTH_STORAGE_KEY } from '../../services/session.service'
import '../../assets/css/LoginPage.css'

const router = useRouter()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const googleLoading = ref(false)
const formError = ref('')
const touched = ref({ email: false, password: false })

const emailError = computed(() => {
  if (!email.value.trim()) return 'Ingresá tu email.'
  if (!/^\S+@\S+\.\S+$/.test(email.value)) return 'Ingresá un email válido.'
  return ''
})

const passwordError = computed(() => {
  if (!password.value) return 'Ingresá tu contraseña.'
  return ''
})

const isFormValid = computed(() => !emailError.value && !passwordError.value)

// El SDK guarda solo el verificador PKCE; atat_session es la única sesión local.
const googleStorage = {
  getItem: (key) => key.endsWith('-code-verifier') ? sessionStorage.getItem(key) : null,
  setItem: (key, value) => { if (key.endsWith('-code-verifier')) sessionStorage.setItem(key, value) },
  removeItem: (key) => sessionStorage.removeItem(key),
}

function googleClient() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Google no está configurado.')
  return createClient(url, key, { auth: {
    flowType: 'pkce', storageKey: GOOGLE_AUTH_STORAGE_KEY, storage: googleStorage,
    persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
  } })
}

async function handleGoogle() {
  if (loading.value) return
  formError.value = ''
  loading.value = true
  googleLoading.value = true
  try {
    clearGoogleVerifier()
    const { error } = await googleClient().auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: `${window.location.origin}/login` },
    })
    if (error) throw error
  } catch {
    clearGoogleVerifier()
    formError.value = 'No se pudo iniciar sesión con Google. Revisá la configuración o intentá nuevamente.'
    loading.value = false
    googleLoading.value = false
  }
}

onMounted(async () => {
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const code = params.get('code')
  const authError = params.get('error') || hash.get('error')
  if (!code && !authError) return
  // Retirar el código antes del intercambio impide que una recarga lo reutilice.
  window.history.replaceState(window.history.state, '', window.location.pathname)
  loading.value = true
  googleLoading.value = true
  try {
    if (authError) throw new Error('Autorización cancelada o rechazada')
    const { data, error } = await googleClient().auth.exchangeCodeForSession(code)
    if (error || !data.session || !data.user) throw error || new Error('Sesión inválida')
    const { access_token, refresh_token, expires_in, token_type } = data.session
    const profile = await getMe(access_token)
    if (profile.id !== data.user.id) throw new Error('La identidad autenticada no coincide.')
    saveSession({ id: profile.id, access_token, refresh_token, expires_in, token_type })
    await router.push('/home')
  } catch (error) {
    clearSession()
    formError.value = error.status === 403
      ? 'No tenés acceso con esta cuenta. Contactá a un administrador.'
      : 'No se pudo completar el acceso con Google. Intentá nuevamente.'
  } finally {
    clearGoogleVerifier()
    loading.value = false
    googleLoading.value = false
  }
})

async function handleSubmit() {
  if (loading.value) return
  touched.value.email = true
  touched.value.password = true
  formError.value = ''

  if (!isFormValid.value) return

  loading.value = true

  try {
    const session = await login(email.value.trim(), password.value)
    saveSession(session)
    router.push('/home')
  } catch (error) {
    clearSession()
    if (error && typeof error === 'object') {
      const code = error.code
      if (code === 'NEX-USR-008') {
        formError.value = 'Email o contraseña incorrectos.'
      } else if (code === 'NEX-USR-007') {
        formError.value = 'Demasiados intentos. Intentá nuevamente más tarde.'
      } else if (typeof error.message === 'string' && error.message) {
        formError.value = error.message
      } else {
        formError.value = 'No se pudo iniciar sesión. Intentá nuevamente.'
      }
    } else if (error instanceof Error) {
      formError.value = error.message
    } else {
      formError.value = 'No se pudo iniciar sesión. Intentá nuevamente.'
    }
  } finally {
    loading.value = false
  }
}
</script>
