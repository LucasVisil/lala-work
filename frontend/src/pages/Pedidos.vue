<template>
  <div class="page">
    <h1 class="page-title">Pedidos</h1>

    <!-- Busca -->
    <div class="busca-wrap">
      <input v-model="busca" class="busca-input" placeholder="🔍 Buscar por ID, produto ou comprador..."
             @input="buscarDebounce" />
    </div>

    <!-- Filtros de status -->
    <div class="filtros">
      <button v-for="f in filtros" :key="f.value"
              :class="['filtro-btn', { 'filtro-btn--ativo': statusFiltro === f.value }]"
              @click="mudarFiltro(f.value)">
        {{ f.label }}
        <span v-if="f.count !== undefined" class="filtro-count">{{ f.count }}</span>
      </button>
    </div>

    <!-- Botão limpar cancelados -->
    <div v-if="statusFiltro === 'cancelado' && pedidos.length" class="barra-limpar">
      <span class="limpar-info">{{ total }} pedido(s) cancelado(s)</span>
      <button class="btn-limpar" :disabled="limpando" @click="limparCancelados">
        {{ limpando ? 'Removendo...' : '🗑 Limpar todos cancelados' }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <!-- Lista -->
    <div v-else-if="pedidos.length">
      <div v-for="pedido in pedidos" :key="pedido.id"
           class="pedido-item" @click="router.push(`/pedidos/${pedido.id}`)">
        <div class="pedido-left">
          <div class="pedido-id">{{ pedido.idShopee }}</div>
          <div class="pedido-produto">{{ pedido.nomeProduto }}</div>
          <div class="pedido-meta">
            {{ pedido.quantidade }} un.
            <span v-if="pedido.comprador?.nomeDestinatario"> · {{ pedido.comprador.nomeDestinatario }}</span>
          </div>
        </div>
        <div class="pedido-right">
          <span :class="['status-badge', `status-badge--${pedido.status}`]">
            {{ statusLabel(pedido.status) }}
          </span>
          <div v-if="pedido.prazoEnvio" class="pedido-prazo"
               :class="{ 'pedido-prazo--urgente': isUrgente(pedido.prazoEnvio) }">
            {{ formatarData(pedido.prazoEnvio) }}
          </div>
        </div>
      </div>

      <!-- Paginação -->
      <div v-if="totalPaginas > 1" class="paginacao">
        <button :disabled="pagina === 1" @click="mudarPagina(-1)">‹ Anterior</button>
        <span>{{ pagina }} / {{ totalPaginas }}</span>
        <button :disabled="pagina >= totalPaginas" @click="mudarPagina(1)">Próxima ›</button>
      </div>
    </div>

    <!-- Vazio -->
    <div v-else class="estado-vazio">
      <div style="font-size:32px;margin-bottom:8px">📭</div>
      <div style="font-weight:500">Nenhum pedido encontrado</div>
      <RouterLink to="/pedidos/novo" class="btn btn--teal"
                  style="display:inline-block;margin-top:12px;padding:10px 20px;text-decoration:none;border-radius:12px;width:auto">
        + Novo pedido
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import type { PedidoResumo } from '@/types'

const router = useRouter()
const pedidos = ref<PedidoResumo[]>([])
const carregando = ref(true)
const busca = ref('')
const statusFiltro = ref('')
const pagina = ref(1)
const total = ref(0)
const limite = 20
let debounceTimer: ReturnType<typeof setTimeout>

const totalPaginas = computed(() => Math.ceil(total.value / limite))

const filtros: { value: string; label: string; count?: number }[] = [
  { value: '', label: 'Todos' },
  { value: 'em_producao', label: 'Em produção' },
  { value: 'despachado', label: 'Despachados' },
  { value: 'cancelado', label: 'Cancelados' },
]

function statusLabel(s: string) {
  return { em_producao: 'Produção', despachado: 'Despachado', cancelado: 'Cancelado' }[s] || s
}

function formatarData(d: string) {
  return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

function isUrgente(d: string) {
  const amanha = new Date()
  amanha.setDate(amanha.getDate() + 2)
  return new Date(d) <= amanha
}

function buscarDebounce() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { pagina.value = 1; carregar() }, 400)
}

function mudarFiltro(status: string) {
  statusFiltro.value = status
  pagina.value = 1
  carregar()
}

function mudarPagina(delta: number) {
  pagina.value += delta
  carregar()
}

async function carregar() {
  carregando.value = true
  const params = new URLSearchParams()
  if (statusFiltro.value) params.set('status', statusFiltro.value)
  if (busca.value) params.set('busca', busca.value)
  params.set('page', String(pagina.value))
  params.set('limit', String(limite))
  const { data } = await api.get(`/pedidos?${params}`)
  pedidos.value = data.pedidos
  total.value = data.total
  carregando.value = false
}

const limpando = ref(false)

async function limparCancelados() {
  if (!confirm(`Remover todos os ${total.value} pedido(s) cancelados? Esta ação não pode ser desfeita.`)) return
  limpando.value = true
  try {
    const { data } = await api.delete('/pedidos/cancelados')
    alert(data.mensagem)
    statusFiltro.value = ''
    await carregar()
  } catch {
    alert('Erro ao remover pedidos cancelados.')
  } finally {
    limpando.value = false
  }
}

onMounted(carregar)
</script>

<style scoped>
.busca-wrap { margin-bottom:12px; }
.busca-input { width:100%; padding:12px 14px; border-radius:12px; border:0.5px solid #D8D5CF; background:#F4F1EC; font-size:14px; color:#1A1A18; outline:none; font-family:inherit; }
.busca-input:focus { border-color:#1D9E75; background:#fff; }
.filtros { display:flex; gap:6px; margin-bottom:16px; overflow-x:auto; padding-bottom:2px; }
.filtro-btn { white-space:nowrap; padding:7px 14px; border-radius:20px; border:0.5px solid #D8D5CF; background:#F4F1EC; font-size:12px; cursor:pointer; color:#7A7872; font-weight:500; }
.filtro-btn--ativo { background:#1A1A18; color:#FAFAF8; border-color:#1A1A18; }
.filtro-count { background:rgba(255,255,255,.2); border-radius:10px; padding:1px 6px; margin-left:4px; font-size:10px; }
.estado-loading, .estado-vazio { text-align:center; padding:40px; color:#A09D97; }
.pedido-item { display:flex; justify-content:space-between; align-items:flex-start; padding:12px 14px; background:#fff; border:0.5px solid #D8D5CF; border-radius:12px; margin-bottom:8px; cursor:pointer; }
.pedido-item:hover { border-color:#1D9E75; }
.pedido-id { font-size:11px; color:#A09D97; margin-bottom:2px; }
.pedido-produto { font-size:13px; font-weight:500; }
.pedido-meta { font-size:11px; color:#7A7872; margin-top:2px; }
.pedido-right { display:flex; flex-direction:column; align-items:flex-end; gap:4px; }
.status-badge { padding:3px 8px; border-radius:20px; font-size:10px; font-weight:500; }
.status-badge--em_producao { background:#E1F5EE; color:#0F6E56; }
.status-badge--despachado { background:#E6F1FB; color:#185FA5; }
.status-badge--cancelado { background:#F4F1EC; color:#7A7872; }
.pedido-prazo { font-size:11px; color:#A09D97; }
.pedido-prazo--urgente { color:#A32D2D; font-weight:500; }
.paginacao { display:flex; justify-content:center; align-items:center; gap:16px; padding:16px 0; font-size:13px; }
.paginacao button { padding:7px 14px; border-radius:8px; border:0.5px solid #D8D5CF; background:#F4F1EC; cursor:pointer; font-size:12px; }
.paginacao button:disabled { opacity:.4; cursor:default; }
.barra-limpar {
  display: flex; justify-content: space-between; align-items: center;
  background: #FCEBEB; border: 0.5px solid #A32D2D; border-radius: 10px;
  padding: 10px 14px; margin-bottom: 12px;
}
.limpar-info { font-size: 13px; color: #A32D2D; }
.btn-limpar {
  padding: 8px 14px; border-radius: 8px; background: #A32D2D; color: #fff;
  border: none; font-size: 12px; font-weight: 500; cursor: pointer;
}
.btn-limpar:disabled { opacity: .6; cursor: not-allowed; }
</style>
