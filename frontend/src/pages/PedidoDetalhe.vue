<template>
  <div class="page">
    <!-- Header -->
    <div class="detalhe-header">
      <button class="btn-voltar" @click="router.back()">← Voltar</button>
      <div class="header-status">
        <span :class="['badge-status', `badge-status--${pedido?.status}`]">
          {{ statusLabel }}
        </span>
      </div>
    </div>

    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <template v-else-if="pedido">

      <!-- Card de personalização (destaque) -->
      <div class="card card-personalizacao">
        <div class="card-canal">{{ pedido.idShopee }} · Shopee</div>
        <div v-if="pedido.observacaoComprador" class="personalizacao-texto">
          {{ pedido.observacaoComprador }}
        </div>
        <div v-else class="personalizacao-vazio">Sem personalização informada</div>
        <div class="personalizacao-meta">
          <span>{{ pedido.nomeProduto }}</span>
          <span class="separador-meta">·</span>
          <span>{{ pedido.quantidade }} un.</span>
          <span v-if="pedido.precoPago" class="separador-meta">·</span>
          <span v-if="pedido.precoPago">R$ {{ Number(pedido.precoPago).toFixed(2) }}</span>
        </div>
      </div>

      <!-- Prazo de envio -->
      <div v-if="pedido.prazoEnvio" :class="['card card-prazo', { 'card-prazo--urgente': isUrgente }]">
        <span>📅 Prazo Shopee:</span>
        <strong>{{ formatarData(pedido.prazoEnvio) }}</strong>
        <span v-if="isUrgente" class="prazo-alerta">— URGENTE</span>
      </div>

      <!-- Etapas de produção -->
      <div class="secao-titulo">Produção</div>
      <div class="etapas-lista">
        <div v-for="etapa in pedido.etapas" :key="etapa.id"
             :class="['etapa-item', `etapa-item--${etapa.status}`]">

          <!-- Ícone de status -->
          <div :class="['etapa-icone', `etapa-icone--${etapa.status}`]">
            <span v-if="etapa.status === 'concluida'">✓</span>
            <span v-else-if="etapa.status === 'em_andamento'">▶</span>
            <span v-else>○</span>
          </div>

          <div class="etapa-corpo">
            <div class="etapa-nome-row">
              <span class="etapa-nome">{{ etapa.etapaTemplate.nome }}</span>
              <span v-if="etapa.correcoes > 0" class="etapa-correcoes">
                {{ etapa.correcoes }} correção
              </span>
            </div>

            <div class="etapa-horarios">
              <span v-if="etapa.iniciadaEm">Início: {{ formatarHora(etapa.iniciadaEm) }}</span>
              <span v-if="etapa.concluidaEm"> · Fim: {{ formatarHora(etapa.concluidaEm) }}</span>
              <span v-if="etapa.iniciadaEm && etapa.concluidaEm"> · {{ duracao(etapa.iniciadaEm, etapa.concluidaEm) }}</span>
            </div>

            <div v-if="etapa.observacao" class="etapa-obs">{{ etapa.observacao }}</div>

            <!-- Conferência: checklist -->
            <div v-if="etapa.etapaTemplate.nome === 'Conferência' && etapa.status === 'em_andamento'"
                 class="checklist">
              <div class="checklist-titulo">Confirmar antes de avançar:</div>
              <label class="check-item">
                <input type="checkbox" v-model="conferencia.nome" />
                Nome/tema confere com a arte?
              </label>
              <label class="check-item">
                <input type="checkbox" v-model="conferencia.quantidade" />
                Quantidade correta ({{ pedido.quantidade }} unidades)?
              </label>
              <label class="check-item">
                <input type="checkbox" v-model="conferencia.cordoes" />
                Cordões colocados em todas as peças?
              </label>
            </div>

            <!-- Botões de ação -->
            <div class="etapa-acoes" v-if="pedido.status === 'em_producao'">
              <!-- Iniciar -->
              <button v-if="etapa.status === 'pendente' && podeIniciar(etapa)"
                      class="btn-etapa btn-etapa--iniciar"
                      @click="iniciarEtapa(etapa.id)">
                ▶ Iniciar {{ etapa.etapaTemplate.nome }}
              </button>

              <!-- Concluir (com validação de conferência) -->
              <button v-if="etapa.status === 'em_andamento'"
                      class="btn-etapa btn-etapa--concluir"
                      :disabled="!podeConcluir(etapa)"
                      @click="concluirEtapa(etapa.id)">
                ✓ Concluir {{ etapa.etapaTemplate.nome }}
              </button>

              <!-- Corrigir (volta etapa anterior) -->
              <button v-if="etapa.status === 'pendente' && etapa.ordem > 1 && etapaAnteriorConcluida(etapa)"
                      class="btn-etapa btn-etapa--corrigir"
                      @click="corrigirEtapa(etapa.id)">
                ↩ Corrigir
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Comprador -->
      <div v-if="pedido.comprador" class="card" style="margin-top:16px">
        <div class="secao-titulo" style="margin-bottom:8px">Destinatário</div>
        <div class="comprador-info">
          <div><strong>{{ pedido.comprador.nomeDestinatario }}</strong></div>
          <div v-if="pedido.comprador.telefone" style="font-size:13px;color:#7A7872">
            {{ pedido.comprador.telefone }}
          </div>
          <div v-if="pedido.comprador.endereco" style="font-size:12px;color:#A09D97;margin-top:4px">
            {{ pedido.comprador.endereco }}<span v-if="pedido.comprador.cidade"> · {{ pedido.comprador.cidade }}/{{ pedido.comprador.uf }}</span>
          </div>
        </div>
      </div>

      <!-- Nota interna -->
      <div v-if="pedido.nota" class="card card-nota">
        <div style="font-size:10px;color:#A09D97;margin-bottom:4px">NOTA INTERNA</div>
        {{ pedido.nota }}
      </div>

      <!-- Ações do pedido -->
      <div class="acoes-pedido" v-if="pedido.status === 'em_producao'">
        <button class="btn btn--ghost" style="color:#A32D2D;border-color:#A32D2D"
                @click="confirmarCancelamento">
          Cancelar pedido
        </button>
      </div>

    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import api from '@/services/api'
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

const isUrgente = computed(() => {
  if (!pedido.value?.prazoEnvio) return false
  const amanha = new Date()
  amanha.setDate(amanha.getDate() + 2)
  return new Date(pedido.value.prazoEnvio) <= amanha
})

function formatarData(data: string) {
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
  } finally {
    carregando.value = false
  }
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
  if (!confirm('Cancelar este pedido? Esta ação não pode ser desfeita.')) return
  await api.patch(`/pedidos/${route.params.id}/cancelar`)
  router.push('/')
}

onMounted(carregarPedido)
</script>

<style scoped>
.detalhe-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.btn-voltar { background: none; border: none; font-size: 14px; color: #7A7872; cursor: pointer; }
.badge-status { padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 500; }
.badge-status--em_producao { background: #E1F5EE; color: #0F6E56; }
.badge-status--despachado { background: #E6F1FB; color: #185FA5; }
.badge-status--cancelado { background: #F4F1EC; color: #7A7872; }
.estado-loading { text-align: center; padding: 40px; color: #A09D97; }

.card-personalizacao { margin-bottom: 12px; }
.card-canal { font-size: 11px; color: #A09D97; margin-bottom: 8px; }
.personalizacao-texto { font-size: 15px; font-weight: 500; line-height: 1.5; color: #1A1A18; }
.personalizacao-vazio { font-size: 13px; color: #A09D97; font-style: italic; }
.personalizacao-meta { font-size: 12px; color: #7A7872; margin-top: 10px; display: flex; flex-wrap: wrap; gap: 4px; }
.separador-meta { color: #D8D5CF; }

.card-prazo { display: flex; align-items: center; gap: 6px; font-size: 13px; margin-bottom: 12px; }
.card-prazo--urgente { background: #FCEBEB; border-color: #A32D2D; color: #A32D2D; }
.prazo-alerta { font-weight: 600; }

.secao-titulo { font-size: 11px; font-weight: 600; color: #A09D97; letter-spacing: 0.07em; margin-bottom: 10px; }

.etapas-lista { display: flex; flex-direction: column; }
.etapa-item {
  display: flex; gap: 12px; padding: 12px 0;
  border-bottom: 0.5px solid #F0EDE8;
}
.etapa-item--concluida { opacity: 0.75; }

.etapa-icone {
  width: 24px; height: 24px; border-radius: 50%; border: 1.5px solid #D8D5CF;
  display: flex; align-items: center; justify-content: center;
  font-size: 11px; flex-shrink: 0; margin-top: 1px;
}
.etapa-icone--concluida { background: #1D9E75; border-color: #1D9E75; color: #fff; }
.etapa-icone--em_andamento { background: #E1F5EE; border-color: #1D9E75; color: #1D9E75; font-size: 10px; }
.etapa-icone--pendente { color: #D8D5CF; }

.etapa-corpo { flex: 1; }
.etapa-nome-row { display: flex; align-items: center; gap: 8px; }
.etapa-nome { font-size: 14px; font-weight: 500; }
.etapa-correcoes { font-size: 11px; color: #A32D2D; background: #FCEBEB; padding: 1px 7px; border-radius: 10px; }
.etapa-horarios { font-size: 11px; color: #A09D97; margin-top: 3px; }
.etapa-obs { font-size: 12px; color: #7A7872; margin-top: 4px; font-style: italic; }

.checklist { margin-top: 10px; background: #F7F4EE; border-radius: 8px; padding: 10px 12px; }
.checklist-titulo { font-size: 11px; font-weight: 600; color: #7A7872; margin-bottom: 8px; }
.check-item { display: flex; align-items: center; gap: 8px; font-size: 13px; margin-bottom: 6px; cursor: pointer; }
.check-item input { width: 16px; height: 16px; accent-color: #1D9E75; }

.etapa-acoes { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
.btn-etapa { padding: 8px 14px; border-radius: 8px; border: none; font-size: 12px; font-weight: 500; cursor: pointer; }
.btn-etapa:disabled { opacity: 0.4; cursor: not-allowed; }
.btn-etapa--iniciar { background: #E1F5EE; color: #0F6E56; }
.btn-etapa--concluir { background: #1D9E75; color: #fff; }
.btn-etapa--corrigir { background: #F4F1EC; color: #7A7872; border: 0.5px solid #D8D5CF; }

.comprador-info { font-size: 14px; }
.card-nota { font-size: 13px; color: #7A7872; font-style: italic; margin-top: 12px; }
.acoes-pedido { margin-top: 16px; }
</style>
