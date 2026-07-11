<template>
  <div class="page">
    <h1 class="page-title">Fila de Produção</h1>

    <!-- Loading -->
    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <!-- Vazio -->
    <div v-else-if="!Object.keys(fila).length" class="estado-vazio">
      <div style="font-size:36px;margin-bottom:8px">📭</div>
      <div style="font-weight:500;margin-bottom:4px">Nenhum pedido em produção</div>
      <div style="font-size:13px;color:#A09D97">Importe uma planilha ou crie um pedido</div>
      <RouterLink to="/pedidos/novo" class="btn btn--teal" style="margin-top:16px;display:inline-block;padding:12px 24px;text-decoration:none;border-radius:12px">
        + Novo pedido
      </RouterLink>
    </div>

    <!-- Fila agrupada por etapa -->
    <div v-else>
      <!-- Modo seleção de lote -->
      <div v-if="modoLote" class="barra-lote">
        <div style="display:flex;flex-direction:column;gap:4px">
          <span>{{ selecionados.length }} pedido(s) selecionado(s)</span>
          <button class="btn-lote btn-lote--selall" @click="selecionarTodos">
            ✓ Selecionar todos ({{ totalEtapaAtual }})
          </button>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="btn-lote btn-lote--ghost" @click="cancelarLote">Cancelar</button>
          <button class="btn-lote btn-lote--teal" :disabled="!selecionados.length"
                  @click="abrirAcaoLote">
            Ação em lote
          </button>
        </div>
      </div>

      <div v-for="(pedidos, etapa) in fila" :key="etapa" class="grupo-etapa">
        <!-- Cabeçalho da etapa -->
        <div class="etapa-header" @click="toggleEtapa(String(etapa))">
          <div class="etapa-info">
            <span class="etapa-nome">{{ etapa }}</span>
            <span class="etapa-count">{{ pedidos.length }}</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <button v-if="!modoLote" class="btn-mini" @click.stop="iniciarModoLote(String(etapa), pedidos)">
              Selecionar lote
            </button>
            <span class="etapa-chevron">{{ etapasAbertas.has(String(etapa)) ? '▲' : '▼' }}</span>
          </div>
        </div>

        <!-- Pedidos da etapa -->
        <div v-if="etapasAbertas.has(String(etapa))" class="etapa-pedidos">
          <div v-for="pedido in pedidos" :key="pedido.idShopee"
               :class="['pedido-card', { 'pedido-card--selecionado': selecionados.includes(pedido.id), 'pedido-card--urgente': isUrgente(pedido) }]"
               @click="modoLote ? toggleSelecionado(pedido.id) : abrirPedido(pedido.id)">

            <!-- Checkbox (modo lote) -->
            <div v-if="modoLote" class="pedido-check">
              <div :class="['check-box', { 'check-box--ativo': selecionados.includes(pedido.id) }]">
                {{ selecionados.includes(pedido.id) ? '✓' : '' }}
              </div>
            </div>

            <div class="pedido-body">
              <div class="pedido-top">
                <span class="pedido-id">{{ pedido.idShopee }}</span>
                <span v-if="isUrgente(pedido)" class="badge badge--urgente">Urgente</span>
                <span v-else-if="pedido.prazoEnvio" class="pedido-prazo">
                  📅 {{ formatarData(pedido.prazoEnvio) }}
                </span>
              </div>
              <div class="pedido-tema-nome">{{ extrairNomeProduto(pedido.nomeProduto) }}</div>
              <div class="pedido-nome-completo">{{ pedido.nomeProduto }}</div>
              <div class="pedido-detalhes">
                <span>{{ pedido.quantidade }} un.</span>
                <span v-if="pedido.comprador?.nomeDestinatario">· {{ pedido.comprador.nomeDestinatario }}</span>
              </div>
              <div v-if="pedido.observacaoComprador" class="pedido-obs">
                {{ pedido.observacaoComprador }}
              </div>
            </div>

            <div v-if="!modoLote" class="pedido-seta">›</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de ação em lote -->
    <div v-if="modalLote" class="modal-overlay" @click.self="modalLote = false">
      <div class="modal">
        <div class="modal-titulo">Ação em lote — {{ etapaLote }}</div>
        <div class="modal-sub">{{ selecionados.length }} pedido(s) selecionado(s)</div>
        <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px">
          <button class="btn btn--teal" @click="executarLote('iniciar')" :disabled="executando">
            {{ executando ? 'Processando...' : `▶ Iniciar ${etapaLote}` }}
          </button>
          <button class="btn btn--ghost" @click="executarLote('concluir')" :disabled="executando">
            {{ executando ? 'Processando...' : `✓ Concluir ${etapaLote}` }}
          </button>
          <button class="btn btn--ghost" @click="modalLote = false">Cancelar</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { extrairNomeProduto } from '@/utils/produto'

interface PedidoFila {
  id: number
  idShopee: string
  nomeProduto: string
  quantidade: number
  prazoEnvio: string | null
  observacaoComprador: string | null
  comprador: { nomeDestinatario: string | null } | null
  etapaAtualInfo?: { id: number; ordem: number; status: string }
}

const router = useRouter()
const fila = ref<Record<string, PedidoFila[]>>({})
const carregando = ref(true)
const etapasAbertas = ref(new Set<string>())
const modoLote = ref(false)
const selecionados = ref<number[]>([])
const etapaLote = ref('')
const etapaIdPorPedido = ref<Map<number, number>>(new Map())
const modalLote = ref(false)
const executando = ref(false)

function formatarData(data: string) {
  return new Date(data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

function isUrgente(pedido: PedidoFila) {
  if (!pedido.prazoEnvio) return false
  const prazo = new Date(pedido.prazoEnvio)
  const amanha = new Date()
  amanha.setDate(amanha.getDate() + 2)
  return prazo <= amanha
}

async function carregarFila() {
  carregando.value = true
  try {
    const { data } = await api.get('/pedidos/fila')
    fila.value = data
    // Abrir todas as etapas por padrão
    Object.keys(data).forEach(e => etapasAbertas.value.add(e))
  } finally {
    carregando.value = false
  }
}

function toggleEtapa(etapa: string) {
  if (etapasAbertas.value.has(etapa)) etapasAbertas.value.delete(etapa)
  else etapasAbertas.value.add(etapa)
}

function abrirPedido(id: number) {
  router.push(`/pedidos/${id}`)
}

function iniciarModoLote(etapa: string, pedidos: PedidoFila[]) {
  modoLote.value = true
  etapaLote.value = etapa
  selecionados.value = []
  // Mapa direto: pedidoId → etapaId (evita bug de índice ao deselecionar)
  const mapa = new Map<number, number>()
  pedidos.forEach(p => {
    if (p.etapaAtualInfo) mapa.set(p.id, p.etapaAtualInfo.id)
  })
  etapaIdPorPedido.value = mapa
}

function cancelarLote() {
  modoLote.value = false
  selecionados.value = []
}

const totalEtapaAtual = computed(() => {
  if (!etapaLote.value) return 0
  return (fila.value[etapaLote.value] || []).length
})

function selecionarTodos() {
  const pedidosEtapa = fila.value[etapaLote.value] || []
  selecionados.value = pedidosEtapa.map(p => p.id)
}

function toggleSelecionado(id: number) {
  const idx = selecionados.value.indexOf(id)
  if (idx >= 0) selecionados.value.splice(idx, 1)
  else selecionados.value.push(id)
}

function abrirAcaoLote() {
  modalLote.value = true
}

async function executarLote(acao: 'iniciar' | 'concluir') {
  executando.value = true
  try {
    // Busca etapaId para cada pedido selecionado via Map — sem bug de índice
    const etapasIds = selecionados.value
      .map(pedidoId => etapaIdPorPedido.value.get(pedidoId))
      .filter((id): id is number => id !== undefined)

    if (acao === 'iniciar') {
      await api.post('/lotes', { tipoEtapa: etapaLote.value, etapasIds })
    } else {
      // Concluir individualmente cada etapa selecionada
      for (const etapaId of etapasIds) {
        await api.post(`/etapas/${etapaId}/concluir`)
      }
    }

    modalLote.value = false
    cancelarLote()
    await carregarFila()
  } catch {
    alert('Erro ao executar ação em lote')
  } finally {
    executando.value = false
  }
}

onMounted(carregarFila)
</script>

<style scoped>
.estado-loading { text-align:center; padding:40px; color:#A09D97; }
.estado-vazio { text-align:center; padding:40px 16px; color:#A09D97; }

.barra-lote {
  position: sticky; top: 0; z-index: 10;
  background: #1A1A18; color: #fff; padding: 12px 16px;
  border-radius: 12px; display: flex; justify-content: space-between;
  align-items: center; font-size: 13px; margin-bottom: 16px;
}
.btn-lote { padding: 7px 14px; border-radius: 8px; border: none; font-size: 12px; font-weight: 500; cursor: pointer; }
.btn-lote--ghost { background: rgba(255,255,255,0.15); color: #fff; }
.btn-lote--teal { background: #1D9E75; color: #fff; }
.btn-lote--selall { background: rgba(255,255,255,0.1); color: #fff; font-size: 11px; padding: 4px 10px; }
.btn-lote--teal:disabled { opacity: 0.5; }

.grupo-etapa { margin-bottom: 16px; }

.etapa-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 12px 14px; background: #F4F1EC; border-radius: 12px;
  border: 0.5px solid #D8D5CF; cursor: pointer; margin-bottom: 8px;
}
.etapa-info { display: flex; align-items: center; gap: 10px; }
.etapa-nome { font-size: 14px; font-weight: 500; }
.etapa-count {
  background: #1A1A18; color: #fff; border-radius: 20px;
  padding: 2px 9px; font-size: 12px; font-weight: 500;
}
.etapa-chevron { font-size: 11px; color: #A09D97; }
.btn-mini {
  font-size: 11px; padding: 5px 10px; border-radius: 8px;
  border: 0.5px solid #D8D5CF; background: #fff; cursor: pointer; color: #7A7872;
}

.etapa-pedidos { display: flex; flex-direction: column; gap: 8px; }

.pedido-card {
  background: #fff; border: 0.5px solid #D8D5CF; border-radius: 12px;
  padding: 12px 14px; display: flex; align-items: center; gap: 10px; cursor: pointer;
  transition: border-color 0.15s;
}
.pedido-card:hover { border-color: #1D9E75; }
.pedido-card--urgente { border-left: 3px solid #A32D2D; }
.pedido-card--selecionado { border-color: #1D9E75; background: #F0FCF7; }

.pedido-check { flex-shrink: 0; }
.check-box {
  width: 22px; height: 22px; border-radius: 6px; border: 1.5px solid #D8D5CF;
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 600; color: #1D9E75;
}
.check-box--ativo { background: #1D9E75; border-color: #1D9E75; color: #fff; }

.pedido-body { flex: 1; min-width: 0; }
.pedido-top { display: flex; align-items: center; gap: 8px; margin-bottom: 2px; }
.pedido-id { font-size: 11px; color: #A09D97; }
.pedido-prazo { font-size: 11px; color: #BA7517; margin-left: auto; }
.pedido-produto { font-size: 13px; font-weight: 500; }
.pedido-detalhes { font-size: 11px; color: #7A7872; margin-top: 2px; }
.pedido-obs {
  font-size: 11px; color: #7A7872; margin-top: 4px;
  border-left: 2px solid #E5E2DC; padding-left: 6px;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.pedido-seta { color: #D8D5CF; font-size: 18px; flex-shrink: 0; }

.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.4);
  display: flex; align-items: flex-end; justify-content: center; z-index: 100; padding: 16px;
}
.modal {
  background: #FAFAF8; border-radius: 20px; padding: 24px; width: 100%; max-width: 400px;
}
.modal-titulo { font-size: 16px; font-weight: 500; }
.modal-sub { font-size: 12px; color: #7A7872; margin-top: 4px; }
</style>
