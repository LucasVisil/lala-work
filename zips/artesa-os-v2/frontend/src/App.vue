<template>
  <div id="app">
    <!-- Layout com nav (usuário autenticado) -->
    <template v-if="auth.autenticado && !rotaPublica">
      <div class="app-layout">
        <main class="app-main">
          <RouterView />
        </main>
        <nav class="app-nav">
          <RouterLink to="/" class="nav-item" :class="{ active: rota === '/' }">
            <span class="nav-icon">🏠</span>
            <span class="nav-label">Início</span>
          </RouterLink>
          <RouterLink to="/fila" class="nav-item" :class="{ active: rota === '/fila' }">
            <span class="nav-icon">⚙️</span>
            <span class="nav-label">Produção</span>
          </RouterLink>
          <RouterLink to="/pedidos/novo" class="nav-item nav-item--destaque">
            <span class="nav-icon">＋</span>
          </RouterLink>
          <RouterLink to="/dashboard" class="nav-item" :class="{ active: rota === '/dashboard' }">
            <span class="nav-icon">📊</span>
            <span class="nav-label">Dashboard</span>
          </RouterLink>
          <RouterLink to="/insumos" class="nav-item" :class="{ active: rota === '/insumos' }">
            <span class="nav-icon">📦</span>
            <span class="nav-label">Insumos</span>
          </RouterLink>
        </nav>
      </div>
    </template>

    <!-- Layout sem nav (login) -->
    <template v-else>
      <RouterView />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const rota = computed(() => route.path)
const rotaPublica = computed(() => route.meta.publica)

onMounted(() => auth.carregarPerfil())
</script>

<style>
* { box-sizing: border-box; margin: 0; padding: 0; }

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

.app-main {
  flex: 1;
  padding-bottom: 72px; /* altura da nav */
  overflow-y: auto;
}

.app-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: 72px;
  background: #FAFAF8;
  border-top: 0.5px solid #D8D5CF;
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 0 8px 8px;
  z-index: 100;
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
  transition: color 0.15s, background 0.15s;
  min-width: 56px;
}

.nav-item.active {
  color: #1A1A18;
  background: #EEE9E2;
}

.nav-item--destaque {
  width: 48px;
  height: 48px;
  background: #1A1A18;
  color: #FAFAF8 !important;
  border-radius: 14px;
  font-size: 22px;
  padding: 0;
  justify-content: center;
  flex-direction: row;
}

.nav-icon { font-size: 20px; }
.nav-label { font-size: 10px; font-weight: 500; }

/* Utilitários globais */
.page { max-width: 480px; margin: 0 auto; padding: 20px 16px; }
.page-title { font-size: 22px; font-weight: 500; margin-bottom: 16px; }
.card {
  background: #FFFFFF;
  border-radius: 14px;
  border: 0.5px solid #D8D5CF;
  padding: 16px;
  margin-bottom: 12px;
}
.btn {
  display: block;
  width: 100%;
  padding: 13px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  text-align: center;
  transition: opacity 0.15s;
}
.btn:active { opacity: 0.8; }
.btn--primary { background: #1A1A18; color: #FAFAF8; }
.btn--teal { background: #1D9E75; color: white; }
.btn--red { background: #A32D2D; color: white; }
.btn--ghost { background: #F4F1EC; color: #1A1A18; border: 0.5px solid #D8D5CF; }
.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 20px;
  font-size: 11px;
  font-weight: 500;
}
.badge--pendente { background: #F4F1EC; color: #7A7872; }
.badge--andamento { background: #E1F5EE; color: #0F6E56; }
.badge--concluida { background: #E6F1FB; color: #185FA5; }
.badge--urgente { background: #FCEBEB; color: #A32D2D; }
</style>
