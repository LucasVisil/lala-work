<template>
  <div id="app">
    <template v-if="auth.autenticado && !rotaPublica">
      <div class="app-layout">
        <main class="app-main">
          <RouterView />
        </main>

        <!-- ── DESKTOP: nav inferior fixo ── -->
        <nav class="app-nav--desktop">
          <RouterLink to="/" class="nav-item" :class="{ active: rota === '/' }">
            <span class="nav-icon">🏠</span>
            <span class="nav-label">Início</span>
          </RouterLink>
          <RouterLink to="/fila" class="nav-item" :class="{ active: rota === '/fila' }">
            <span class="nav-icon">⚙️</span>
            <span class="nav-label">Produção</span>
          </RouterLink>
          <RouterLink to="/pedidos/novo" class="nav-item nav-item--destaque">
            <span class="nav-icon-plus">＋</span>
          </RouterLink>
          <RouterLink to="/pedidos" class="nav-item" :class="{ active: rota === '/pedidos' }">
            <span class="nav-icon">📋</span>
            <span class="nav-label">Pedidos</span>
          </RouterLink>
          <button class="nav-item" @click="menuDesktopAberto = !menuDesktopAberto">
            <span class="nav-icon">☰</span>
            <span class="nav-label">Mais</span>
          </button>
        </nav>

        <!-- ── DESKTOP: menu "Mais" ── -->
        <div v-if="menuDesktopAberto" class="menu-mais-overlay" @click="menuDesktopAberto = false">
          <div class="menu-mais" @click.stop>
            <div class="menu-titulo">Menu</div>
            <RouterLink to="/dashboard" class="menu-item" @click="menuDesktopAberto = false">
              <span>📊</span> Dashboard
            </RouterLink>
            <RouterLink to="/despacho" class="menu-item" @click="menuDesktopAberto = false">
              <span>🚚</span> Despacho do dia
            </RouterLink>
            <RouterLink to="/insumos" class="menu-item" @click="menuDesktopAberto = false">
              <span>📦</span> Insumos
            </RouterLink>
            <RouterLink to="/modelos" class="menu-item" @click="menuDesktopAberto = false">
              <span>🎀</span> Modelos de caixa
            </RouterLink>
            <RouterLink to="/configuracoes" class="menu-item" @click="menuDesktopAberto = false">
              <span>⚙️</span> Configurações
            </RouterLink>
            <div class="menu-separador"></div>
            <button class="menu-item menu-item--sair" @click="sair">
              <span>↩</span> Sair
            </button>
          </div>
        </div>

        <!-- ── MOBILE: botão hambúrguer ── -->
        <button
          class="hamburger-btn"
          @click="drawerAberto = true"
          aria-label="Abrir menu"
        >☰</button>

        <!-- ── MOBILE: overlay escuro ── -->
        <Transition name="fade-overlay">
          <div
            v-if="drawerAberto"
            class="drawer-overlay"
            @click="drawerAberto = false"
          ></div>
        </Transition>

        <!-- ── MOBILE: drawer direito ── -->
        <Transition name="slide-drawer">
          <div v-if="drawerAberto" class="drawer">
            <!-- Header com logo -->
            <div class="drawer-header">
              <img src="/logo.jpg" alt="Lala-Work" class="drawer-logo" />
              <div class="drawer-titulo">Lala-Work</div>
              <button class="drawer-fechar" @click="drawerAberto = false">✕</button>
            </div>

            <!-- Links principais -->
            <nav class="drawer-nav">
              <RouterLink to="/" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">🏠</span>
                <span>Início</span>
              </RouterLink>
              <RouterLink to="/fila" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">⚙️</span>
                <span>Fila de Produção</span>
              </RouterLink>
              <RouterLink to="/pedidos" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">📋</span>
                <span>Pedidos</span>
              </RouterLink>
              <RouterLink to="/dashboard" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">📊</span>
                <span>Dashboard</span>
              </RouterLink>
              <RouterLink to="/despacho" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">🚚</span>
                <span>Despacho do dia</span>
              </RouterLink>
              <RouterLink to="/insumos" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">📦</span>
                <span>Insumos</span>
              </RouterLink>
              <RouterLink to="/modelos" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">🎀</span>
                <span>Modelos de caixa</span>
              </RouterLink>
              <RouterLink to="/configuracoes" class="drawer-item" @click="fecharDrawer">
                <span class="drawer-icon">⚙️</span>
                <span>Configurações</span>
              </RouterLink>
            </nav>

            <!-- Novo pedido em destaque -->
            <div class="drawer-footer">
              <RouterLink to="/pedidos/novo" class="drawer-btn-novo" @click="fecharDrawer">
                + Novo Pedido
              </RouterLink>
              <button class="drawer-sair" @click="sair">↩ Sair</button>
            </div>
          </div>
        </Transition>
      </div>
    </template>

    <template v-else>
      <RouterView />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const rota = computed(() => route.path)
const rotaPublica = computed(() => route.meta.publica)
const menuDesktopAberto = ref(false)
const drawerAberto = ref(false)

// Fecha drawer ao navegar
watch(rota, () => { drawerAberto.value = false })

// Bloqueia scroll do body quando drawer aberto
watch(drawerAberto, (aberto) => {
  document.body.style.overflow = aberto ? 'hidden' : ''
})

function fecharDrawer() {
  drawerAberto.value = false
}

function sair() {
  auth.logout()
  drawerAberto.value = false
  menuDesktopAberto.value = false
  router.push('/login')
}

onMounted(() => auth.carregarPerfil())
</script>

<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: #F0EDE8;
  color: #1A1A18;
  -webkit-font-smoothing: antialiased;
}

.app-layout {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}

/* ── DESKTOP NAV ───────────────────────────────── */
.app-nav--desktop {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  height: 72px;
  background: #FAFAF8;
  border-top: 0.5px solid #D8D5CF;
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 0 8px 8px;
  z-index: 50;
}

.app-main {
  flex: 1;
  overflow-y: auto;
  /* Desktop: padding para nav inferior */
  padding-bottom: 80px;
}

.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 12px;
  border-radius: 12px;
  text-decoration: none;
  color: #A09D97;
  background: none;
  border: none;
  cursor: pointer;
  transition: color .15s, background .15s;
  min-width: 56px;
  font-family: inherit;
}
.nav-item.active,
.nav-item.router-link-active { color: #1A1A18; background: #EEE9E2; }
.nav-item--destaque {
  width: 48px; height: 48px;
  background: #1A1A18; color: #FAFAF8 !important;
  border-radius: 14px; padding: 0;
  justify-content: center; flex-direction: row;
}
.nav-icon { font-size: 20px; }
.nav-icon-plus { font-size: 22px; }
.nav-label { font-size: 10px; font-weight: 500; }

/* ── DESKTOP MENU MAIS ─────────────────────────── */
.menu-mais-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,.4);
  z-index: 200;
  display: flex; align-items: flex-end; justify-content: center;
}
.menu-mais {
  background: #FAFAF8; border-radius: 20px 20px 0 0;
  width: 100%; max-width: 480px;
  padding: 20px 16px 32px;
}
.menu-titulo { font-size: 11px; font-weight: 600; color: #A09D97; letter-spacing: .08em; margin-bottom: 12px; }
.menu-item {
  display: flex; align-items: center; gap: 12px;
  padding: 14px 12px; border-radius: 12px;
  font-size: 15px; color: #1A1A18;
  text-decoration: none; width: 100%;
  background: none; border: none; cursor: pointer;
  font-family: inherit; transition: background .15s;
}
.menu-item:hover { background: #F0EDE8; }
.menu-item--sair { color: #A32D2D; }
.menu-separador { height: 0.5px; background: #E5E2DC; margin: 8px 0; }

/* ── MOBILE: HAMBÚRGUER ────────────────────────── */
.hamburger-btn {
  display: none; /* escondido no desktop */
  position: fixed;
  bottom: 24px; right: 20px;
  width: 56px; height: 56px;
  background: #1A1A18;
  color: #FAFAF8;
  border: none; border-radius: 16px;
  font-size: 22px; cursor: pointer;
  z-index: 100;
  box-shadow: 0 4px 16px rgba(0,0,0,0.25);
  align-items: center; justify-content: center;
}

/* ── MOBILE: DRAWER OVERLAY ─────────────────────── */
.drawer-overlay {
  position: fixed; inset: 0;
  background: rgba(0,0,0,0.45);
  z-index: 150;
}

/* ── MOBILE: DRAWER ─────────────────────────────── */
.drawer {
  position: fixed;
  top: 0; right: 0; bottom: 0;
  width: 82%;
  max-width: 320px;
  background: #FAFAF8;
  z-index: 200;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  box-shadow: -4px 0 24px rgba(0,0,0,0.15);
}

.drawer-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 16px 16px;
  border-bottom: 0.5px solid #E5E2DC;
  background: #F7F4EE;
}
.drawer-logo {
  width: 40px; height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}
.drawer-titulo {
  font-size: 16px; font-weight: 600;
  color: #1A1A18; flex: 1;
}
.drawer-fechar {
  background: none; border: none;
  font-size: 18px; color: #A09D97;
  cursor: pointer; padding: 4px;
}

.drawer-nav {
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  flex: 1;
  gap: 2px;
}
.drawer-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 12px;
  border-radius: 12px;
  font-size: 15px;
  color: #1A1A18;
  text-decoration: none;
  transition: background .15s;
  font-weight: 500;
}
.drawer-item:hover,
.drawer-item.router-link-active { background: #EEE9E2; }
.drawer-icon { font-size: 20px; width: 24px; text-align: center; }

.drawer-footer {
  padding: 16px 12px 32px;
  border-top: 0.5px solid #E5E2DC;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.drawer-btn-novo {
  display: block;
  background: #1D9E75; color: #fff;
  text-align: center; text-decoration: none;
  padding: 14px; border-radius: 12px;
  font-size: 15px; font-weight: 500;
}
.drawer-sair {
  background: none; border: none;
  color: #A32D2D; font-size: 14px;
  padding: 10px; cursor: pointer;
  font-family: inherit; border-radius: 8px;
}
.drawer-sair:hover { background: #FCEBEB; }

/* ── ANIMAÇÕES ──────────────────────────────────── */
.slide-drawer-enter-active,
.slide-drawer-leave-active { transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1); }
.slide-drawer-enter-from,
.slide-drawer-leave-to { transform: translateX(100%); }

.fade-overlay-enter-active,
.fade-overlay-leave-active { transition: opacity 0.25s ease; }
.fade-overlay-enter-from,
.fade-overlay-leave-to { opacity: 0; }

/* ── RESPONSIVIDADE ─────────────────────────────── */
@media (max-width: 767px) {
  /* Esconde nav desktop no mobile */
  .app-nav--desktop { display: none !important; }

  /* Mostra hambúrguer no mobile */
  .hamburger-btn { display: flex !important; }

  /* Remove padding inferior do desktop */
  .app-main { padding-bottom: 0; }
}

/* ── UTILITÁRIOS GLOBAIS ────────────────────────── */
.page { max-width: 480px; margin: 0 auto; padding: 20px 16px; }
.page-title { font-size: 22px; font-weight: 500; margin-bottom: 16px; }
.card { background: #fff; border-radius: 14px; border: 0.5px solid #D8D5CF; padding: 16px; margin-bottom: 12px; }
.btn {
  display: block; width: 100%; padding: 13px;
  border-radius: 12px; border: none;
  font-size: 15px; font-weight: 500;
  cursor: pointer; text-align: center;
  transition: opacity .15s; font-family: inherit;
}
.btn:active { opacity: .8; }
.btn--primary { background: #1A1A18; color: #FAFAF8; }
.btn--teal { background: #1D9E75; color: white; }
.btn--red { background: #A32D2D; color: white; }
.btn--ghost { background: #F4F1EC; color: #1A1A18; border: 0.5px solid #D8D5CF; }
.btn:disabled { opacity: .5; cursor: not-allowed; }
</style>
