<template>
  <div class="page">
    <h1 class="page-title">Pedidos</h1>

    <!-- Busca -->
    <div class="busca-wrap">
      <input v-model="busca" class="busca-input"
             placeholder="🔍 Buscar por ID, produto ou comprador..."
             @input="buscarDebounce" />
    </div>

    <!-- Filtro por tema (dropdown dinâmico) -->
    <div v-if="temas.length" class="tema-wrap">
      <select v-model="temaFiltro" class="tema-select" @change="mudarTema">
        <option value="">Todos os temas</option>
        <option v-for="tema in temas" :key="tema" :value="tema">
          {{ extrairNomeProduto(tema) }}
        </option>
      </select>
    </div>

    <!-- Filtros de status -->
    <div class="filtros">
      <button v-for="f in filtros" :key="f.value"
              :class="['filtro-btn', { 'filtro-btn--ativo': statusFiltro === f.value }]"
              @click="mudarFiltro(f.value)">
        {{ f.label }}
      </button>
    </div>

    <!-- Botão limpar cancelados -->
    <div v-if="statusFiltro === 'cancelado' && pedidos.length" class="barra-limpar">
      <span class="limpar-info">{{ total }} pedido(s) cancelado(s)</span>
      <button class="btn-limpar" :disabled="limpando" @click="limparCancelados">
        {{ limpando ? 'Removendo...' : '🗑 Limpar todos' }}
      </button>
    </div>

    <!-- Loading -->
    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <!-- Lista -->
    <div v-else-if="pedidos.length">
      <div v-for="pedido in pedidos" :key="pedido.id"
           class="pedido-item" @click="router.push(`/pedidos/${pedido.id}`)">
        <div class="pedido-left">
          <div class="pedido-tema">{{ extrairNomeProduto(pedido.nomeProduto) }}</div>
          <div class="pedido-nome-completo">{{ pedido.nomeProduto }}</div>
          <div class="pedido-id">{{ pedido.idShopee }}</div>
          <!-- Nota de produção (prioridade) ou observação -->
          <div v-if="pedido.nota" class="pedido-nota">📝 {{ pedido.nota }}</div>
          <!-- Qty + variação -->
          <div class="pedido-qtd">
            <span v-if="pedido.nomeVariacao" class="qtd-chip qtd-chip--variacao">
              {{ pedido.nomeVariacao }} un.
            </span>
            <span class="qtd-chip">
              {{ pedido.quantidade }} pedido{{ pedido.quantidade > 1 ? 's' : '' }}
            </span>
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
      <RouterLink to="/pedidos/novo"
                  class="btn btn--teal"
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
import { extrairNomeProduto } from '@/utils/produto'
import type { PedidoResumo } from '@/types'

const router = useRouter()
const pedidos = ref<PedidoResumo[]>([])
const temas = ref<string[]>([])
const carregando = ref(true)
const busca = ref('')
const statusFiltro = ref('')
const temaFiltro = ref('')
const pagina = ref(1)
const total = ref(0)
const limite = 20
const limpando = ref(false)
let debounceTimer: ReturnType<typeof setTimeout>

const totalPaginas = computed(() => Math.ceil(total.value / limite))

const filtros: { value: string; label: string }[] = [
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

function mudarTema() {
  pagina.value = 1
  carregar()
}

function mudarPagina(delta: number) {
  pagina.value += delta
  carregar()
}

async function carregarTemas() {
  try {
    const { data } = await api.get('/pedidos/temas')
    // Deduplica temas extraídos
    const temasUnicos = new Map<string, string>()
    for (const nome of data as string[]) {
      const extraido = extrairNomeProduto(nome)
      if (!temasUnicos.has(extraido)) temasUnicos.set(extraido, nome)
    }
    temas.value = [...temasUnicos.values()]
  } catch { /* silencioso */ }
}

async function carregar() {
  carregando.value = true
  const params = new URLSearchParams()
  if (statusFiltro.value) params.set('status', statusFiltro.value)
  if (busca.value) params.set('busca', busca.value)
  if (temaFiltro.value) params.set('tema', temaFiltro.value)
  params.set('page', String(pagina.value))
  params.set('limit', String(limite))
  const { data } = await api.get(`/pedidos?${params}`)
  pedidos.value = data.pedidos
  total.value = data.total
  carregando.value = false
}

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

onMounted(async () => {
  await Promise.all([carregar(), carregarTemas()])
})
</script>

<style scoped>
.busca-wrap { margin-bottom:10px; }
.busca-input {
  width:100%; padding:12px 14px; border-radius:12px;
  border:0.5px solid #D8D5CF; background:#F4F1EC;
  font-size:14px; color:#1A1A18; outline:none; font-family:inherit;
}
.busca-input:focus { border-color:#1D9E75; background:#fff; }

/* Tema dropdown */
.tema-wrap { margin-bottom:10px; }
.tema-select {
  width:100%; padding:10px 13px; border-radius:12px;
  border:0.5px solid #D8D5CF; background:#F4F1EC;
  font-size:14px; color:#1A1A18; outline:none; font-family:inherit;
  cursor:pointer; appearance:none;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%237A7872' stroke-width='1.5' fill='none'/%3E%3C/svg%3E");
  background-repeat:no-repeat; background-position:right 14px center;
  padding-right:36px;
}
.tema-select:focus { border-color:#1D9E75; background-color:#fff; }

.filtros { display:flex; gap:6px; margin-bottom:14px; overflow-x:auto; padding-bottom:2px; }
.filtro-btn {
  white-space:nowrap; padding:7px 14px; border-radius:20px;
  border:0.5px solid #D8D5CF; background:#F4F1EC;
  font-size:12px; cursor:pointer; color:#7A7872; font-weight:500; font-family:inherit;
}
.filtro-btn--ativo { background:#1A1A18; color:#FAFAF8; border-color:#1A1A18; }

.barra-limpar {
  display:flex; justify-content:space-between; align-items:center;
  background:#FCEBEB; border:0.5px solid #A32D2D; border-radius:10px;
  padding:10px 14px; margin-bottom:12px;
}
.limpar-info { font-size:13px; color:#A32D2D; }
.btn-limpar {
  padding:8px 14px; border-radius:8px; background:#A32D2D; color:#fff;
  border:none; font-size:12px; font-weight:500; cursor:pointer;
}
.btn-limpar:disabled { opacity:.6; cursor:not-allowed; }

.estado-loading, .estado-vazio { text-align:center; padding:40px; color:#A09D97; }

.pedido-item {
  display:flex; justify-content:space-between; align-items:flex-start;
  padding:12px 14px; background:#fff; border:0.5px solid #D8D5CF;
  border-radius:12px; margin-bottom:8px; cursor:pointer;
}
.pedido-item:hover { border-color:#1D9E75; }

.pedido-tema { font-size:14px; font-weight:600; color:#1A1A18; margin-bottom:2px; }
.pedido-nome-completo { font-size:11px; color:#C0BDB8; margin-bottom:3px; line-height:1.4; }
.pedido-id { font-size:11px; color:#A09D97; margin-bottom:4px; }
.pedido-nota {
  font-size:12px; color:#1A1A18; font-weight:500;
  background:#F4F1EC; border-radius:6px; padding:3px 8px;
  display:inline-block; margin-bottom:4px; max-width:200px;
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis;
}
.pedido-qtd { display:flex; gap:6px; align-items:center; }
.qtd-chip {
  font-size:11px; padding:2px 8px; border-radius:20px;
  background:#F4F1EC; color:#7A7872; border:0.5px solid #D8D5CF;
}
.qtd-chip--variacao { background:#E1F5EE; color:#0F6E56; border-color:#1D9E75; font-weight:500; }

.pedido-right { display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex-shrink:0; }
.status-badge { padding:3px 8px; border-radius:20px; font-size:10px; font-weight:500; }
.status-badge--em_producao { background:#E1F5EE; color:#0F6E56; }
.status-badge--despachado { background:#E6F1FB; color:#185FA5; }
.status-badge--cancelado { background:#F4F1EC; color:#7A7872; }
.pedido-prazo { font-size:11px; color:#A09D97; }
.pedido-prazo--urgente { color:#A32D2D; font-weight:500; }

.paginacao { display:flex; justify-content:center; align-items:center; gap:16px; padding:16px 0; font-size:13px; }
.paginacao button {
  padding:7px 14px; border-radius:8px; border:0.5px solid #D8D5CF;
  background:#F4F1EC; cursor:pointer; font-size:12px; font-family:inherit;
}
.paginacao button:disabled { opacity:.4; cursor:default; }
</style>
