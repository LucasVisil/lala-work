<template>
  <div class="page">
    <!-- Header -->
    <div class="detalhe-header">
      <button class="btn-voltar" @click="router.back()">← Voltar</button>
      <span :class="['badge-status', `badge-status--${pedido?.status}`]">
        {{ statusLabel }}
      </span>
    </div>

    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <template v-else-if="pedido">

      <!-- ① NOTA DE PRODUÇÃO — destaque máximo no topo -->
      <div :class="['card', pedido.nota ? 'card-nota-producao' : 'card-nota-vazia']"
           @click="abrirEditarNota">
        <div class="nota-tag-row">
          <div class="nota-tag">📝 NOTA DE PRODUÇÃO</div>
          <button class="nota-editar-btn">✏️ Editar</button>
        </div>
        <div v-if="pedido.nota" class="nota-conteudo">{{ pedido.nota }}</div>
        <div v-else class="nota-conteudo-vazia">Toque para adicionar nota de produção</div>
      </div>

      <!-- ② OBSERVAÇÃO DO COMPRADOR — se houver -->
      <div v-if="pedido.observacaoComprador" class="card card-obs-comprador">
        <div class="nota-tag">💬 OBSERVAÇÃO DO COMPRADOR</div>
        <div class="nota-conteudo nota-conteudo--secundaria">{{ pedido.observacaoComprador }}</div>
      </div>

      <!-- ③ CHIPS: quantidade + prazo + preço -->
      <div class="chips-producao">
        <div class="chip-producao chip-producao--qtd">
          <div class="chip-num">{{ pedido.nomeVariacao || pedido.quantidade }}</div>
          <div class="chip-leg">unidades</div>
        </div>

        <div v-if="pedido.prazoEnvio"
             :class="['chip-producao', isUrgente ? 'chip-producao--urgente' : 'chip-producao--prazo']">
          <div class="chip-num">{{ formatarDataCurta(pedido.prazoEnvio) }}</div>
          <div class="chip-leg">prazo Shopee{{ isUrgente ? ' ⚠' : '' }}</div>
        </div>

        <div v-if="pedido.precoPago" class="chip-producao chip-producao--preco">
          <div class="chip-num">R$ {{ Number(pedido.precoPago).toFixed(2) }}</div>
          <div class="chip-leg">valor pago</div>
        </div>
      </div>

      <!-- ④ PRODUTO -->
      <div class="card card-produto">
        <div class="produto-nome">{{ nomeFiltrado }}</div>
        <div class="produto-id">{{ pedido.idShopee }} · Shopee</div>
        <div v-if="nomeFiltrado !== pedido.nomeProduto" class="produto-original">
          {{ pedido.nomeProduto }}
        </div>
      </div>

      <!-- ⑤ ETAPAS DE PRODUÇÃO -->
      <div class="secao-titulo">Produção</div>
      <div class="etapas-lista">
        <div v-for="etapa in pedido.etapas" :key="etapa.id"
             :class="['etapa-item', `etapa-item--${etapa.status}`]">

          <div :class="['etapa-icone', `etapa-icone--${etapa.status}`]">
            <span v-if="etapa.status === 'concluida'">✓</span>
            <span v-else-if="etapa.status === 'em_andamento'">▶</span>
            <span v-else>○</span>
          </div>

          <div class="etapa-corpo">
            <div class="etapa-nome-row">
              <span class="etapa-nome">{{ etapa.etapaTemplate.nome }}</span>
              <span v-if="etapa.correcoes > 0" class="etapa-correcoes">
                ↩ {{ etapa.correcoes }}x
              </span>
            </div>

            <div v-if="etapa.iniciadaEm || etapa.concluidaEm" class="etapa-horarios">
              <span v-if="etapa.iniciadaEm">{{ formatarHora(etapa.iniciadaEm) }}</span>
              <span v-if="etapa.concluidaEm"> → {{ formatarHora(etapa.concluidaEm) }}</span>
              <span v-if="etapa.iniciadaEm && etapa.concluidaEm"> · {{ duracao(etapa.iniciadaEm, etapa.concluidaEm) }}</span>
            </div>

            <div v-if="etapa.observacao" class="etapa-obs">{{ etapa.observacao }}</div>

            <!-- Checklist de Conferência -->
            <div v-if="etapa.etapaTemplate.nome === 'Conferência' && etapa.status === 'em_andamento'"
                 class="checklist">
              <div class="checklist-titulo">Confirmar antes de avançar:</div>
              <label class="check-item"><input type="checkbox" v-model="conferencia.nome" /> Nome/tema confere?</label>
              <label class="check-item"><input type="checkbox" v-model="conferencia.quantidade" /> {{ pedido.quantidade }} unidades prontas?</label>
              <label class="check-item"><input type="checkbox" v-model="conferencia.cordoes" /> Cordões colocados em todas?</label>
            </div>

            <!-- Ações da etapa -->
            <div class="etapa-acoes" v-if="pedido.status === 'em_producao'">
              <button v-if="etapa.status === 'pendente' && podeIniciar(etapa)"
                      class="btn-etapa btn-etapa--iniciar"
                      @click="iniciarEtapa(etapa.id)">
                ▶ Iniciar {{ etapa.etapaTemplate.nome }}
              </button>
              <button v-if="etapa.status === 'em_andamento'"
                      class="btn-etapa btn-etapa--concluir"
                      :disabled="!podeConcluir(etapa)"
                      @click="concluirEtapa(etapa.id)">
                ✓ Concluir {{ etapa.etapaTemplate.nome }}
              </button>
              <button v-if="etapa.status === 'pendente' && etapa.ordem > 1 && etapaAnteriorConcluida(etapa)"
                      class="btn-etapa btn-etapa--corrigir"
                      @click="corrigirEtapa(etapa.id)">
                ↩ Corrigir
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- ⑥ DESTINATÁRIO — completo -->
      <div v-if="pedido.comprador" class="card" style="margin-top:16px">
        <div class="secao-titulo" style="margin-bottom:8px">Destinatário</div>
        <div class="destinatario-info">
          <div class="dest-nome">{{ pedido.comprador.nomeUsuario }}</div>
          <div v-if="pedido.comprador.endereco" class="dest-linha">{{ pedido.comprador.endereco }}</div>
          <div v-if="pedido.comprador.bairro" class="dest-linha">{{ pedido.comprador.bairro }}</div>
          <div v-if="pedido.comprador.cidade || pedido.comprador.uf" class="dest-linha">
            {{ pedido.comprador.cidade }}<span v-if="pedido.comprador.uf"> / {{ pedido.comprador.uf }}</span>
          </div>
          <div v-if="pedido.comprador.cep" class="dest-linha">CEP: {{ pedido.comprador.cep }}</div>
        </div>
      </div>

      <!-- ⑦ AÇÕES DO PEDIDO -->
      <div class="acoes-pedido" v-if="pedido.status === 'em_producao'">
        <button class="btn btn--ghost btn-cancelar" @click="confirmarCancelamento">
          Cancelar pedido
        </button>
      </div>

    </template>

    <!-- Modal editar nota de produção -->
    <div v-if="modalNota" class="modal-overlay" @click.self="modalNota = false">
      <div class="modal-nota">
        <div class="modal-nota-header">
          <span class="modal-nota-titulo">📝 Nota de produção</span>
          <button class="btn-fechar-modal" @click="modalNota = false">✕</button>
        </div>
        <div class="modal-nota-body">
          <div class="modal-nota-hint">Nome, tema, idade e qualquer info para personalizar</div>
          <textarea
            v-model="notaEditando"
            class="modal-nota-textarea"
            placeholder="Ex: Alice 7 anos - tema unicórnio"
            rows="4"
            autofocus
          ></textarea>
        </div>
        <div class="modal-nota-acoes">
          <button class="btn btn--ghost" @click="modalNota = false">Cancelar</button>
          <button class="btn btn--teal" :disabled="salvandoNota" @click="salvarNota">
            {{ salvandoNota ? 'Salvando...' : 'Salvar nota' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api'
import { extrairNomeProduto } from '@/utils/produto'
import type { Pedido, EtapaDoPedido } from '@/types'

const router = useRouter()
const route = useRoute()
const pedido = ref<Pedido | null>(null)
const carregando = ref(true)
const conferencia = ref({ nome: false, quantidade: false, cordoes: false })

const statusLabel = computed(() => ({
  em_producao: 'Em produção',
  despachado: 'Despachado',
  cancelado: 'Cancelado',
}[pedido.value?.status || 'em_producao']))

const nomeFiltrado = computed(() =>
  pedido.value ? extrairNomeProduto(pedido.value.nomeProduto) : ''
)

const isUrgente = computed(() => {
  if (!pedido.value?.prazoEnvio) return false
  const amanha = new Date()
  amanha.setDate(amanha.getDate() + 2)
  return new Date(pedido.value.prazoEnvio) <= amanha
})

function formatarDataCurta(data: string) {
  return new Date(data).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}
function formatarHora(data: string) {
  return new Date(data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
function duracao(inicio: string, fim: string) {
  const diff = new Date(fim).getTime() - new Date(inicio).getTime()
  const min = Math.round(diff / 60000)
  if (min < 60) return `${min}min`
  return `${Math.floor(min / 60)}h${min % 60 > 0 ? `${min % 60}min` : ''}`
}

function podeIniciar(etapa: EtapaDoPedido) {
  if (!pedido.value) return false
  if (etapa.ordem === 1) return true
  const anterior = pedido.value.etapas.find(e => e.ordem === etapa.ordem - 1)
  return anterior?.status === 'concluida'
}
function etapaAnteriorConcluida(etapa: EtapaDoPedido) {
  if (!pedido.value) return false
  const anterior = pedido.value.etapas.find(e => e.ordem === etapa.ordem - 1)
  return anterior?.status === 'concluida'
}
function podeConcluir(etapa: EtapaDoPedido) {
  if (etapa.etapaTemplate.nome === 'Conferência') {
    return conferencia.value.nome && conferencia.value.quantidade && conferencia.value.cordoes
  }
  return true
}

async function carregarPedido() {
  carregando.value = true
  try {
    const { data } = await api.get(`/pedidos/${route.params.id}`)
    pedido.value = data
  } finally { carregando.value = false }
}

async function iniciarEtapa(etapaId: number) {
  await api.post(`/etapas/${etapaId}/iniciar`)
  await carregarPedido()
}
async function concluirEtapa(etapaId: number) {
  await api.post(`/etapas/${etapaId}/concluir`)
  conferencia.value = { nome: false, quantidade: false, cordoes: false }
  await carregarPedido()
}
async function corrigirEtapa(etapaId: number) {
  if (!confirm('Voltar para a etapa anterior?')) return
  await api.post(`/etapas/${etapaId}/corrigir`)
  await carregarPedido()
}
async function confirmarCancelamento() {
  if (!confirm('Cancelar este pedido? Esta ação pode ser desfeita reimportando a planilha.')) return
  await api.patch(`/pedidos/${route.params.id}/cancelar`)
  router.push('/')
}

// ── Edição de nota ────────────────────────────────────────
const modalNota = ref(false)
const notaEditando = ref('')
const salvandoNota = ref(false)

function abrirEditarNota() {
  notaEditando.value = pedido.value?.nota || ''
  modalNota.value = true
}

async function salvarNota() {
  salvandoNota.value = true
  try {
    await api.patch(`/pedidos/${route.params.id}/nota`, { nota: notaEditando.value || null })
    if (pedido.value) pedido.value.nota = notaEditando.value || null
    modalNota.value = false
  } catch {
    alert('Erro ao salvar nota. Tente novamente.')
  } finally {
    salvandoNota.value = false
  }
}

onMounted(carregarPedido)
</script>

<style scoped>
.detalhe-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }
.btn-voltar { background:none; border:none; font-size:14px; color:#7A7872; cursor:pointer; }
.badge-status { padding:4px 10px; border-radius:20px; font-size:11px; font-weight:500; }
.badge-status--em_producao { background:#E1F5EE; color:#0F6E56; }
.badge-status--despachado { background:#E6F1FB; color:#185FA5; }
.badge-status--cancelado { background:#FCEBEB; color:#A32D2D; }
.estado-loading { text-align:center; padding:40px; color:#A09D97; }

/* Nota de produção — card hero */
.card-nota-producao {
  background: #1A1A18;
  color: #FAFAF8;
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 10px;
}
.card-obs-comprador {
  background: #F0FCF7;
  border: 0.5px solid #1D9E75;
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 10px;
}
.nota-tag {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  opacity: 0.6;
  margin-bottom: 6px;
}
.nota-conteudo {
  font-size: 17px;
  font-weight: 500;
  line-height: 1.5;
}
.nota-conteudo--secundaria {
  font-size: 14px;
  color: #1A1A18;
}

/* Chips de produção */
.chips-producao {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.chip-producao {
  flex: 1;
  min-width: 80px;
  border-radius: 12px;
  padding: 12px 10px;
  text-align: center;
  border: 0.5px solid #D8D5CF;
  background: #fff;
}
.chip-producao--qtd { background: #E1F5EE; border-color: #1D9E75; }
.chip-producao--urgente { background: #FCEBEB; border-color: #A32D2D; }
.chip-producao--prazo { background: #FEF3E2; border-color: #BA7517; }
.chip-producao--preco { background: #F4F1EC; }
.chip-num { font-size: 18px; font-weight: 600; color: #1A1A18; }
.chip-leg { font-size: 10px; color: #7A7872; margin-top: 2px; }

/* Produto */
.card-produto { margin-bottom: 16px; }
.produto-nome { font-size: 16px; font-weight: 600; color: #1A1A18; }
.produto-id { font-size: 11px; color: #A09D97; margin-top: 3px; }
.produto-original { font-size: 11px; color: #C0BDB8; margin-top: 4px; font-style: italic; }

.secao-titulo { font-size: 11px; font-weight: 600; color: #A09D97; letter-spacing:.07em; margin-bottom:10px; }

/* Etapas */
.etapas-lista { display:flex; flex-direction:column; }
.etapa-item { display:flex; gap:12px; padding:12px 0; border-bottom:0.5px solid #F0EDE8; }
.etapa-item--concluida { opacity:.7; }
.etapa-icone { width:24px; height:24px; border-radius:50%; border:1.5px solid #D8D5CF; display:flex; align-items:center; justify-content:center; font-size:11px; flex-shrink:0; margin-top:1px; }
.etapa-icone--concluida { background:#1D9E75; border-color:#1D9E75; color:#fff; }
.etapa-icone--em_andamento { background:#E1F5EE; border-color:#1D9E75; color:#1D9E75; }
.etapa-icone--pendente { color:#D8D5CF; }
.etapa-corpo { flex:1; }
.etapa-nome-row { display:flex; align-items:center; gap:8px; }
.etapa-nome { font-size:14px; font-weight:500; }
.etapa-correcoes { font-size:11px; color:#A32D2D; background:#FCEBEB; padding:1px 7px; border-radius:10px; }
.etapa-horarios { font-size:11px; color:#A09D97; margin-top:3px; }
.etapa-obs { font-size:12px; color:#7A7872; margin-top:4px; font-style:italic; }
.checklist { margin-top:10px; background:#F7F4EE; border-radius:8px; padding:10px 12px; }
.checklist-titulo { font-size:11px; font-weight:600; color:#7A7872; margin-bottom:8px; }
.check-item { display:flex; align-items:center; gap:8px; font-size:13px; margin-bottom:6px; cursor:pointer; }
.check-item input { width:16px; height:16px; accent-color:#1D9E75; }
.etapa-acoes { display:flex; gap:8px; margin-top:10px; flex-wrap:wrap; }
.btn-etapa { padding:8px 14px; border-radius:8px; border:none; font-size:12px; font-weight:500; cursor:pointer; font-family:inherit; }
.btn-etapa:disabled { opacity:.4; cursor:not-allowed; }
.btn-etapa--iniciar { background:#E1F5EE; color:#0F6E56; }
.btn-etapa--concluir { background:#1D9E75; color:#fff; }
.btn-etapa--corrigir { background:#F4F1EC; color:#7A7872; border:0.5px solid #D8D5CF; }

/* Destinatário */
.destinatario-info { font-size:14px; }
.dest-nome { font-weight:500; font-size:15px; margin-bottom:6px; }
.dest-linha { font-size:13px; color:#7A7872; margin-top:3px; }

.acoes-pedido { margin-top:16px; }
.btn-cancelar { color:#A32D2D; border-color:#A32D2D; }

/* Nota vazia */
.card-nota-vazia {
  border:1.5px dashed #D8D5CF; background:#F7F4EE; cursor:pointer;
}
.nota-tag-row { display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; }
.nota-editar-btn {
  background:rgba(255,255,255,0.15); border:none; color:rgba(255,255,255,0.8);
  font-size:12px; cursor:pointer; border-radius:6px; padding:3px 8px;
}
.card-nota-vazia .nota-editar-btn { color:#A09D97; background:#E5E2DC; }
.nota-conteudo-vazia { font-size:13px; color:#A09D97; font-style:italic; }

/* Modal editar nota */
.modal-overlay {
  position:fixed; inset:0; background:rgba(0,0,0,.45);
  display:flex; align-items:flex-end; justify-content:center; z-index:200;
}
.modal-nota {
  background:#FAFAF8; border-radius:20px 20px 0 0; width:100%; max-width:480px;
  padding-bottom:env(safe-area-inset-bottom);
}
.modal-nota-header {
  display:flex; justify-content:space-between; align-items:center;
  padding:20px 20px 0;
}
.modal-nota-titulo { font-size:15px; font-weight:500; }
.btn-fechar-modal { background:none; border:none; font-size:18px; cursor:pointer; color:#A09D97; }
.modal-nota-body { padding:14px 20px; }
.modal-nota-hint { font-size:12px; color:#A09D97; margin-bottom:10px; }
.modal-nota-textarea {
  width:100%; padding:12px; border-radius:10px; border:0.5px solid #D8D5CF;
  background:#F4F1EC; font-size:15px; font-family:inherit; resize:none; outline:none;
}
.modal-nota-textarea:focus { border-color:#1D9E75; background:#fff; }
.modal-nota-acoes {
  display:flex; gap:8px; padding:0 20px 24px;
}
.modal-nota-acoes .btn { flex:1; padding:13px; border-radius:12px; border:none; font-size:14px; font-weight:500; cursor:pointer; font-family:inherit; }
</style>
