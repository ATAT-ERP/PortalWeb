<template>
  <div ref="landing" class="index-page" lang="es-AR">
    <a class="index-skip" href="#contenido">Saltar al contenido</a>
    <header class="index-header">
      <RouterLink to="/" class="index-brand" aria-label="A.T.A.T., inicio">A.T.A.T<span>.</span></RouterLink>
      <nav class="index-nav" aria-label="Navegación principal">
        <a href="#funciones">Qué podés hacer</a>
        <a href="#beneficios">Beneficios</a>
        <a href="#plataformas">Plataformas</a>
        <a href="#planes">Planes</a>
      </nav>
      <Button class="index-login" :as="RouterLink" to="/login">
        Ingresar <ArrowUpRight :size="16" aria-hidden="true" />
      </Button>
    </header>

    <main id="contenido" ref="journeyContainer" class="index-content">
      <section class="index-hero" aria-labelledby="index-title">
        <p class="hero-kicker hero-enter">ERP para contadores independientes</p>
        <h1 id="index-title" class="hero-enter">Tu gestión contable,<br /><span class="hero-dynamic-line"><span class="hero-rotating-word"><Transition name="hero-word" mode="out-in"><span :key="heroWords[heroWordIndex]">+ {{ heroWords[heroWordIndex] }}.</span></Transition></span><span class="hero-fixed-word">+ clara.</span></span></h1>
        <p class="index-hero-description hero-enter">Organizá la información de tus clientes y empresas desde una misma plataforma.</p>
        <div class="index-actions hero-enter">
          <Button :as="RouterLink" to="/register">Empezar ahora <ArrowRight :size="18" aria-hidden="true" /></Button>
          <Button as="a" href="#funciones" severity="secondary" variant="outlined">Conocer A.T.A.T.</Button>
        </div>
        <div class="index-hero-details hero-enter" aria-hidden="true">
          <Users /><span></span><Cloud /><span></span><Calculator />
        </div>
        <span ref="heroAnchor" class="index-scroll hero-enter" aria-hidden="true"><ArrowDown :size="14" /></span>
      </section>

      <section id="funciones" class="index-section index-ecosystem-section" aria-labelledby="features-title">
        <div ref="featuresHeading" class="index-heading" data-reveal>
          <p class="index-eyebrow">01 / Lo esencial, conectado</p>
          <h2 id="features-title">Cada cosa en su lugar.</h2>
        </div>
        <div class="index-ecosystem">
          <article v-for="(feature, i) in features" :key="feature.title" class="ecosystem-feature" data-reveal :style="{ '--delay': `${i * 80}ms` }">
            <div ref="featureAnchors" class="ecosystem-icon"><component :is="feature.icon" :size="25" aria-hidden="true" /></div>
            <h3>{{ feature.title }}</h3>
            <p>{{ feature.description }}</p>
          </article>
        </div>
      </section>

      <section id="beneficios" class="index-section index-benefits-section" aria-labelledby="benefits-title">
        <div class="index-heading" data-reveal>
          <p class="index-eyebrow">02 / Una forma más simple</p>
          <h2 id="benefits-title">Menos dispersión.<br />Más perspectiva.</h2>
        </div>
        <div class="index-benefits">
          <article v-for="(benefit, i) in benefits" :key="benefit.title" class="benefit" data-reveal :style="{ '--delay': `${i * 80}ms` }">
            <div ref="benefitAnchors" class="benefit-icon"><component :is="benefit.icon" :size="25" aria-hidden="true" /></div>
            <div class="benefit-copy">
              <h3>{{ benefit.title }}</h3>
              <p>{{ benefit.description }}</p>
            </div>
          </article>
        </div>
      </section>

      <section id="plataformas" class="index-section index-platforms" aria-labelledby="platforms-title">
        <div class="index-heading" data-reveal>
          <p class="index-eyebrow">03 / Tu manera de trabajar</p>
          <h2 id="platforms-title">Tu gestión, estés donde estés.</h2>
        </div>
        <div class="index-platform-scene">
          <article class="index-platform index-platform-web" data-reveal>
            <div class="index-platform-icon"><Monitor :size="30" aria-hidden="true" /></div>
            <h3>Plataforma web</h3>
            <p>Tu entorno principal de trabajo, con las herramientas necesarias para administrar clientes, documentación y operaciones contables.</p>
            <span ref="webAnchor" class="index-platform-anchor" aria-hidden="true"></span>
          </article>
          <article class="index-platform index-platform-mobile" data-reveal style="--delay: 80ms">
            <div class="index-platform-icon"><Smartphone :size="30" aria-hidden="true" /></div>
            <h3>Aplicación Android</h3>
            <p>Accedé a información y herramientas complementarias desde tu teléfono, acompañando tu trabajo fuera del escritorio.</p>
            <span ref="mobileAnchor" class="index-platform-anchor" aria-hidden="true"></span>
          </article>
        </div>
      </section>
      <section id="planes" class="index-section index-plans" aria-labelledby="plans-title">
        <div class="index-heading" data-reveal>
          <p class="index-eyebrow">04 / Una suscripción</p>
          <h2 id="plans-title">Todo incluido. Un solo plan.</h2>
          <p>Dos plataformas, una suscripción. Accedé a las herramientas de A.T.A.T. sin elegir entre distintos planes.</p>
        </div>
        <div class="index-plan-card" data-reveal>
          <span ref="planAnchor" class="index-plan-anchor" aria-hidden="true"></span>
          <h3>Plan A.T.A.T.</h3>
          <p class="index-plan-price">$45.000 <span>/ mes</span></p>
          <p class="index-plan-tax">ARS · IVA incluido</p>
          <ul>
            <li><Check :size="18" aria-hidden="true" /> Acceso a la plataforma web.</li>
            <li><Check :size="18" aria-hidden="true" /> Aplicación Android incluida.</li>
            <li><Check :size="18" aria-hidden="true" /> Todos los módulos del sistema.</li>
            <li><Check :size="18" aria-hidden="true" /> 14 días de prueba gratuita en la web.</li>
          </ul>
          <p class="index-plan-note">Propuesta comercial: la suscripción y la prueba gratuita aún no se activan desde el registro.</p>
          <Button :as="RouterLink" to="/register">Crear mi cuenta <ArrowRight :size="18" aria-hidden="true" /></Button>
        </div>
      </section>
      <LandingJourney :container="journeyContainer" :stops="journeyStops" />
    </main>
    <footer class="index-footer"><span class="index-brand">A.T.A.T<span>.</span></span><p>Un lugar para tu gestión.</p></footer>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowDown, ArrowRight, ArrowUpRight, Building2, Calculator, CalendarDays, Check, Cloud, FileText, Layers3, ListChecks, Monitor, Search, Smartphone, Users } from '@lucide/vue'
import Button from 'primevue/button'
import LandingJourney from '../components/landing/LandingJourney.vue'
import '../assets/css/IndexPage.css'

const features = [
  { icon: Building2, title: 'Clientes y empresas', description: 'Organizá la información y los datos fiscales de tus clientes.' },
  { icon: Cloud, title: 'Cloud', description: 'Almacená, organizá y consultá la documentación de cada empresa.' },
  { icon: FileText, title: 'Comprobantes', description: 'Gestioná facturas y notas de crédito de uso interno y sus representaciones PDF.' },
  { icon: Calculator, title: 'Contabilidad', description: 'Registrá asientos y consultá planes de cuentas, libros y balances.' },
  { icon: CalendarDays, title: 'Vencimientos', description: 'Realizá el seguimiento de las obligaciones de cada cliente.' }
]
const benefits = [
  { icon: ListChecks, title: 'Centralizá', description: 'Reuní la información de distintos clientes y empresas en un mismo entorno, manteniendo el contexto de cada uno.' },
  { icon: Layers3, title: 'Simplificá', description: 'Reducí tareas repetitivas aprovechando la integración entre comprobantes, registros contables y documentación.' },
  { icon: Search, title: 'Mantené el control', description: 'Consultá tus operaciones y el estado de tus compromisos, manteniendo tu autonomía y criterio profesional.' }
]
const heroWords = ['clara', 'ordenada', 'integrada', 'simple']
const heroWordIndex = ref(0)
const landing = ref(null)
const journeyContainer = ref(null)
const heroAnchor = ref(null)
const featuresHeading = ref(null)
const featureAnchors = ref([])
const benefitAnchors = ref([])
const webAnchor = ref(null)
const mobileAnchor = ref(null)
const planAnchor = ref(null)
// Consecutive stops connect. An array groups cards whose layout can span several rows.
// Wrap a stop in { target, style, curvature, offset, dashed } to customize incoming paths.
const journeyStops = computed(() => [
  heroAnchor.value,
  ...featureAnchors.value.map((target, index) => ({ target, feature: true, avoid: index === 0 ? featuresHeading.value : null })),
  ...benefitAnchors.value.map(target => ({ target, benefit: true })),
  { target: webAnchor.value, platformEntry: true },
  { target: mobileAnchor.value, platform: true },
  { target: planAnchor.value, plan: true }
])
let observer
let motion
let heroWordTimer
let initialHashFrame
function startHeroWordRotation() {
  if (!motion.matches && !heroWordTimer) {
    heroWordTimer = window.setInterval(() => {
      heroWordIndex.value = (heroWordIndex.value + 1) % heroWords.length
    }, 4200)
  }
}
function updateHeroWordRotation() {
  if (motion.matches) {
    window.clearInterval(heroWordTimer)
    heroWordTimer = undefined
    heroWordIndex.value = 0
    return
  }
  startHeroWordRotation()
}
function revealAll() {
  if (motion.matches) {
    observer.disconnect()
    landing.value.querySelectorAll('[data-reveal]').forEach(element => element.classList.remove('reveal-pending'))
  }
}
function revealHashSection() {
  const id = window.location.hash.slice(1)
  if (!['funciones', 'beneficios', 'plataformas', 'planes'].includes(id)) return
  const section = document.getElementById(id)
  const bottom = section.getBoundingClientRect().bottom
  landing.value.querySelectorAll('.reveal-pending').forEach(element => {
    if (element.getBoundingClientRect().top <= bottom) {
      element.classList.remove('reveal-pending')
      observer.unobserve(element)
    }
  })
}
onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) {
        target.classList.remove('reveal-pending')
        observer.unobserve(target)
      }
    })
  }, { threshold: 0.12 })
  if (!motion.matches) {
    landing.value.querySelectorAll('[data-reveal]').forEach(element => {
      // Content already in view (including anchor navigation) stays immediately available.
      if (element.getBoundingClientRect().top > window.innerHeight) {
        element.classList.add('reveal-pending')
        observer.observe(element)
      }
    })
  }
  motion.addEventListener('change', revealAll)
  motion.addEventListener('change', updateHeroWordRotation)
  window.addEventListener('hashchange', revealHashSection)
  revealHashSection()
  if (['#funciones', '#beneficios', '#plataformas', '#planes'].includes(window.location.hash)) {
    initialHashFrame = requestAnimationFrame(() => document.getElementById(window.location.hash.slice(1)).scrollIntoView())
  }
  startHeroWordRotation()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(initialHashFrame)
  observer.disconnect()
  motion.removeEventListener('change', revealAll)
  motion.removeEventListener('change', updateHeroWordRotation)
  window.removeEventListener('hashchange', revealHashSection)
  window.clearInterval(heroWordTimer)
})
</script>
