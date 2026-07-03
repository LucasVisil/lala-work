<template>
  <div class="page">
    <div class="page-header">
      <h1 class="page-title">Dashboard</h1>
      <div class="mes-selector">
        <button @click="mudarMes(-1)">‹</button>
        <span>{{ mesLabel }}</span>
        <button @click="mudarMes(1)" :disabled="mesAtual >= mesHoje">›</button>
      </div>
    </div>

    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <template v-else-if="dados">
      <!-- Cards de resumo -->
      <div class="cards-resumo">
        <div class="card-metrica">
          <div class="metrica-valor">{{ dados.resumo.pedidosDespachados }}</div>
          <div class="metrica-label">despachados</div>
        </div>
        <div class="card-metrica">
          <div class="metrica-valor">R$ {{ formatarValor(dados.resumo.faturamentoBruto) }}</div>
          <div class="metrica-label">faturamento</div>
        </div>
        <div class="card-metrica">
          <div class="metrica-valor">{{ dados.resumo.totalUnidades }}</div>
          <div class="metrica-label">unidades</div>
        </div>
        <div class="card-metrica" :class="{ 'card-metrica--alerta': dados.resumo.percentualNoPrazo < 90 }">
          <div class="metrica-valor">{{ dados.resumo.percentualNoPrazo }}%</div>
          <div class="metrica-label">no prazo</div>
        </div>
      </div>

      <!-- Sem dados -->
      <div v-if="!dados.resumo.pedidosDespachados" class="sem-dados">
        <div style="font-size:32px;margin-bottom:8px">📊</div>
        <div style="font-weight:500">Nenhum pedido despachado neste mês</div>
        <div style="font-size:13px;color:#A09D97;margin-top:4px">Os dados aparecem conforme você despacha pedidos</div>
      </div>

      <template v-else>
        <!-- Tendência 6 meses -->
        <div class="secao-titulo">Pedidos por mês</div>
        <div class="card grafico-card">
          <div class="barras">
            <div v-for="item in dados.tendencia" :key="item.mes" class="barra-grupo">
              <div class="barra-wrap">
                <div class="barra-fill" :style="{ height: alturaBarra(item.pedidos) + '%' }"></div>
              </div>
              <div class="barra-label">{{ item.mes }}</div>
              <div class="barra-valor">{{ item.pedidos }}</div>
            </div>
          </div>
        </div>

        <!-- Gargalos -->
        <div v-if="dados.gargalos.length" class="secao-titulo">Etapas mais lentas</div>
        <div v-if="dados.gargalos.length" class="card">
          <div v-for="g in dados.gargalos.slice(0,5)" :key="g.etapa" class="gargalo-row">
            <div class="gargalo-info">
              <div class="gargalo-etapa">{{ g.etapa }}</div>
              <div class="gargalo-tempo">~{{ g.tempoMedioMinutos }} min</div>
            </div>
            <div class="gargalo-barra-wrap">
              <div class="gargalo-barra">
                <div class="gargalo-fill" :style="{ width: larguraGargalo(g.tempoMedioMinutos) + '%' }"></div>
              </div>
              <span v-if="g.totalCorrecoes" class="gargalo-erros">
                {{ g.totalCorrecoes }} correção(ões)
              </span>
            </div>
          </div>
        </div>

        <!-- Rentabilidade por modelo -->
        <div v-if="dados.porModelo.length" class="secao-titulo">Rentabilidade por modelo</div>
        <div v-if="dados.porModelo.length" class="card">
          <div v-for="m in dados.porModelo" :key="m.nome" class="modelo-row">
            <div class="modelo-row-nome">{{ m.nome }}</div>
            <div class="modelo-row-stats">
              <span class="stat-chip">{{ m.pedidos }} ped.</span>
              <span class="stat-chip stat-chip--verde">R$ {{ formatarValor(m.faturamento) }}</span>
              <span v-if="m.correcoes" class="stat-chip stat-chip--red">{{ m.correcoes }} erros</span>
            </div>
          </div>
        </div>

        <!-- Mais trabalhosos -->
        <div v-if="dados.maisTrabalhosos?.length" class="secao-titulo">Pedidos mais trabalhosos</div>
        <div v-if="dados.maisTrabalhosos?.length" class="card">
          <div v-for="p in dados.maisTrabalhosos" :key="p.idShopee" class="trabalhoso-row">
            <div>
              <div style="font-size:13px;font-weight:500">{{ p.nomeProduto }}</div>
              <div style="font-size:11px;color:#A09D97">{{ p.idShopee }}</div>
            </div>
            <div class="trabalhoso-stats">
              <span v-if="p.tempoTotalHoras">⏱ {{ p.tempoTotalHoras }}h</span>
              <span v-if="p.totalCorrecoes" style="color:#A32D2D">↩ {{ p.totalCorrecoes }}</span>
            </div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import api from '@/services/api'
import type { DashboardData } from '@/types'

const dados = ref<DashboardData & { maisTrabalhosos?: { idShopee:string; nomeProduto:string; tempoTotalHoras:number|null; totalCorrecoes:number }[] } | null>(null)
const carregando = ref(true)

const hoje = new Date()
const mesHoje = hoje.getFullYear() * 100 + (hoje.getMonth() + 1)
const mesAtual = ref(mesHoje)

const mesLabel = computed(() => {
  const ano = Math.floor(mesAtual.value / 100)
  const mes = mesAtual.value % 100
  return new Date(ano, mes - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
})

function mudarMes(delta: number) {
  const ano = Math.floor(mesAtual.value / 100)
  const mes = (mesAtual.value % 100) + delta
  const d = new Date(ano, mes - 1, 1)
  mesAtual.value = d.getFullYear() * 100 + (d.getMonth() + 1)
}

function formatarValor(v: number) {
  return v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(2)
}

function alturaBarra(val: number) {
  const max = Math.max(...(dados.value?.tendencia.map(t => t.pedidos) ?? [1]), 1)
  return Math.round((val / max) * 100)
}

function larguraGargalo(val: number) {
  const max = Math.max(...(dados.value?.gargalos.map(g => g.tempoMedioMinutos) ?? [1]), 1)
  return Math.round((val / max) * 100)
}

async function carregar() {
  carregando.value = true
  const ano = Math.floor(mesAtual.value / 100)
  const mes = mesAtual.value % 100
  const { data } = await api.get(`/dashboard?mes=${mes}&ano=${ano}`)
  dados.value = data
  carregando.value = false
}

watch(mesAtual, carregar)
onMounted(carregar)
</script>

<style scoped>
.page-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
.mes-selector { display:flex; align-items:center; gap:8px; font-size:13px; font-weight:500; }
.mes-selector button { background:none; border:0.5px solid #D8D5CF; border-radius:6px; width:26px; height:26px; cursor:pointer; font-size:14px; color:#7A7872; }
.mes-selector button:disabled { opacity:.3; cursor:default; }
.estado-loading { text-align:center; padding:40px; color:#A09D97; }
.sem-dados { text-align:center; padding:32px; color:#A09D97; }
.cards-resumo { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:20px; }
.card-metrica { background:#fff; border:0.5px solid #D8D5CF; border-radius:14px; padding:16px; text-align:center; }
.card-metrica--alerta { border-color:#A32D2D; background:#FCEBEB; }
.metrica-valor { font-size:22px; font-weight:600; color:#1A1A18; }
.metrica-label { font-size:11px; color:#A09D97; margin-top:3px; }
.secao-titulo { font-size:11px; font-weight:600; color:#A09D97; letter-spacing:.07em; margin:16px 0 8px; }
.grafico-card { padding:16px 16px 12px; }
.barras { display:flex; gap:6px; align-items:flex-end; height:100px; }
.barra-grupo { flex:1; display:flex; flex-direction:column; align-items:center; gap:3px; height:100%; }
.barra-wrap { flex:1; width:100%; display:flex; align-items:flex-end; }
.barra-fill { width:100%; background:#1D9E75; border-radius:4px 4px 0 0; min-height:4px; transition:height .3s; }
.barra-label { font-size:9px; color:#A09D97; }
.barra-valor { font-size:10px; font-weight:500; color:#1A1A18; }
.gargalo-row { padding:10px 0; border-bottom:0.5px solid #F0EDE8; }
.gargalo-row:last-child { border-bottom:none; }
.gargalo-info { display:flex; justify-content:space-between; margin-bottom:6px; }
.gargalo-etapa { font-size:13px; font-weight:500; }
.gargalo-tempo { font-size:12px; color:#7A7872; }
.gargalo-barra-wrap { display:flex; align-items:center; gap:8px; }
.gargalo-barra { flex:1; height:5px; background:#E5E2DC; border-radius:3px; overflow:hidden; }
.gargalo-fill { height:100%; background:#1D9E75; border-radius:3px; }
.gargalo-erros { font-size:11px; color:#A32D2D; white-space:nowrap; }
.modelo-row { padding:10px 0; border-bottom:0.5px solid #F0EDE8; }
.modelo-row:last-child { border-bottom:none; }
.modelo-row-nome { font-size:13px; font-weight:500; margin-bottom:6px; }
.modelo-row-stats { display:flex; gap:6px; flex-wrap:wrap; }
.stat-chip { padding:3px 9px; border-radius:20px; font-size:11px; background:#F4F1EC; color:#7A7872; }
.stat-chip--verde { background:#E1F5EE; color:#0F6E56; }
.stat-chip--red { background:#FCEBEB; color:#A32D2D; }
.trabalhoso-row { display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:0.5px solid #F0EDE8; }
.trabalhoso-row:last-child { border-bottom:none; }
.trabalhoso-stats { display:flex; gap:10px; font-size:12px; font-weight:500; }
</style>
