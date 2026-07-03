<template>
  <div class="page">
    <!-- Header com progresso do dia -->
    <div class="home-header">
      <div class="home-date">{{ dataHoje }} · {{ dadosHome?.progresso.total || 0 }} pedidos ativos</div>
      <div class="prog-row">
        <div class="prog-track">
          <div class="prog-fill" :style="{ width: percentualDia + '%' }"></div>
        </div>
        <div class="prog-label">{{ dadosHome?.progresso.despachados || 0 }} de {{ dadosHome?.progresso.total || 0 }} despachados hoje</div>
      </div>
    </div>

    <!-- Carregando -->
    <div v-if="carregando" class="loading">Carregando...</div>

    <template v-else-if="dadosHome">
      <!-- Alertas de insumos -->
      <div v-if="alertasInsumos.length" class="secao">
        <div class="secao-label">INSUMOS — ATENÇÃO</div>
        <div class="card card--alerta" v-for="alerta in alertasInsumos" :key="alerta.id">
          <div class="alerta-row">
            <span class="alerta-nome">{{ alerta.nome }}</span>
            <span class="alerta-estoque">{{ alerta.estoqueAtual }} {{ alerta.unidade }}(s)</span>
          </div>
          <div v-if="alerta.previsao.diasRestantes !== null" class="alerta-previsao">
            Acaba em ~{{ alerta.previsao.diasRestantes }} dia(s)
          </div>
          <button class="btn btn--ghost btn--sm" @click="irParaInsumos">Registrar reposição</button>
        </div>
      </div>

      <!-- Prazo urgente -->
      <div v-if="dadosHome.urgentes.length" class="secao">
        <div class="secao-label">PRAZO URGENTE</div>
        <div class="card card--urgente" v-for="u in dadosHome.urgentes" :key="u.id"
             @click="router.push(`/pedidos/${u.id}`)">
          <div class="acao-row">
            <div class="acao-num num--red">{{ dadosHome.urgentes.length }}</div>
            <div class="acao-body">
              <div class="acao-title">
                {{ dadosHome.urgentes.length === 1 ? 'Pedido despacha amanhã' : 'Pedidos com prazo urgente' }}
              </div>
              <div class="acao-sub">{{ u.idShopee }} · {{ u.nomeProduto }} · {{ u.quantidade }} un.</div>
              <div v-if="u.etapaAtual" class="acao-detalhe">Etapa atual: {{ u.etapaAtual }}</div>
            </div>
          </div>
          <button class="btn btn--red" @click.stop="router.push(`/pedidos/${u.id}`)">
            Ver pedido e priorizar
          </button>
        </div>
      </div>

      <!-- Sugestão de lote -->
      <div v-if="dadosHome.sugestaoLote" class="secao">
        <div class="secao-label">PRÓXIMA AÇÃO SUGERIDA</div>
        <div class="card">
          <div class="acao-row">
            <div class="acao-num num--teal">{{ dadosHome.sugestaoLote.quantidade }}</div>
            <div class="acao-body">
              <div class="acao-title">Prontos para {{ dadosHome.sugestaoLote.etapa }}</div>
              <div class="acao-sub">
                {{ dadosHome.sugestaoLote.pedidos.map(p => p.idShopee).join(' · ') }}
              </div>
              <div class="acao-detalhe">Impressão concluída · aguardando início</div>
            </div>
          </div>
          <button class="btn btn--teal" @click="iniciarLoteSugerido">
            Iniciar lote de {{ dadosHome.sugestaoLote.etapa }}
          </button>
        </div>
      </div>

      <!-- Em andamento -->
      <div v-if="Object.keys(dadosHome.emAndamento).length" class="secao">
        <div class="secao-label">EM ANDAMENTO</div>
        <div class="chips">
          <div class="chip" v-for="(qtd, etapa) in dadosHome.emAndamento" :key="etapa"
               @click="router.push('/fila')">
            <span class="chip-dot"></span>
            <strong>{{ qtd }}</strong> {{ etapa.toLowerCase() }}
          </div>
        </div>
      </div>

      <!-- Estado vazio -->
      <div v-if="!dadosHome.urgentes.length && !dadosHome.sugestaoLote && !Object.keys(dadosHome.emAndamento).length"
           class="estado-vazio">
        <div class="vazio-emoji">✅</div>
        <div class="vazio-titulo">Tudo em andamento</div>
        <div class="vazio-sub">Nenhuma ação necessária agora</div>
      </div>
    </template>

    <!-- Botão novo pedido -->
    <div class="home-footer">
      <RouterLink to="/pedidos/novo" class="btn btn--primary">+ Novo pedido</RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import type { DadosHome, Insumo } from '@/types'

const router = useRouter()
const dadosHome = ref<DadosHome | null>(null)
const alertasInsumos = ref<Insumo[]>([])
const carregando = ref(true)

const dataHoje = computed(() =>
  new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
)

const percentualDia = computed(() => {
  if (!dadosHome.value) return 0
  const { despachados, total } = dadosHome.value.progresso
  return total > 0 ? Math.round((despachados / total) * 100) : 0
})

async function carregarHome() {
  try {
    const [homeRes, insumosRes] = await Promise.all([
      api.get('/pedidos/home'),
      api.get('/insumos/alertas'),
    ])
    dadosHome.value = homeRes.data
    alertasInsumos.value = insumosRes.data
  } finally {
    carregando.value = false
  }
}

async function iniciarLoteSugerido() {
  if (!dadosHome.value?.sugestaoLote) return
  const { etapa, etapaIds } = dadosHome.value.sugestaoLote
  await api.post('/lotes', { tipoEtapa: etapa, etapasIds: etapaIds })
  await carregarHome()
  router.push('/fila')
}

function irParaInsumos() {
  router.push('/insumos')
}

onMounted(carregarHome)
</script>

<style scoped>
.home-header {
  background: #F4F1EC;
  border-radius: 14px;
  padding: 16px;
  margin-bottom: 20px;
  border: 0.5px solid #D8D5CF;
}
.home-date { font-size: 12px; color: #7A7872; margin-bottom: 8px; }
.prog-row { display: flex; align-items: center; gap: 10px; }
.prog-track { flex: 1; height: 5px; background: #D8D5CF; border-radius: 3px; overflow: hidden; }
.prog-fill { height: 100%; background: #1D9E75; border-radius: 3px; transition: width 0.3s; }
.prog-label { font-size: 12px; font-weight: 500; white-space: nowrap; }

.secao { margin-bottom: 20px; }
.secao-label {
  font-size: 10px;
  font-weight: 600;
  color: #A09D97;
  letter-spacing: 0.08em;
  margin-bottom: 8px;
}

.card--urgente { cursor: pointer; }
.card--alerta { border-color: #F0A0A0; }

.acao-row { display: flex; gap: 14px; margin-bottom: 13px; }
.acao-num { font-size: 42px; font-weight: 500; line-height: 1; min-width: 46px; text-align: center; letter-spacing: -0.02em; }
.num--red { color: #A32D2D; }
.num--teal { color: #1D9E75; }
.acao-body { flex: 1; padding-top: 3px; }
.acao-title { font-size: 14px; font-weight: 500; line-height: 1.35; }
.acao-sub { font-size: 12px; color: #7A7872; margin-top: 3px; line-height: 1.5; }
.acao-detalhe {
  font-size: 11px;
  color: #A09D97;
  margin-top: 4px;
  border-left: 2px solid #E5E2DC;
  padding-left: 8px;
}

.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 24px;
  border: 0.5px solid #D8D5CF;
  background: #F4F1EC;
  font-size: 12px;
  cursor: pointer;
}
.chip-dot { width: 7px; height: 7px; border-radius: 50%; background: #1D9E75; }

.alerta-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.alerta-nome { font-size: 13px; font-weight: 500; }
.alerta-estoque { font-size: 12px; color: #A32D2D; font-weight: 500; }
.alerta-previsao { font-size: 11px; color: #7A7872; margin-bottom: 10px; }

.btn--sm { padding: 8px; font-size: 12px; margin-top: 8px; }

.estado-vazio { text-align: center; padding: 40px 16px; color: #A09D97; }
.vazio-emoji { font-size: 36px; margin-bottom: 8px; }
.vazio-titulo { font-size: 16px; font-weight: 500; color: #1A1A18; margin-bottom: 4px; }
.vazio-sub { font-size: 13px; }

.home-footer { margin-top: 8px; }
.loading { text-align: center; padding: 40px; color: #A09D97; }
</style>
