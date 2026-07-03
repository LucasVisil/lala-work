<template>
  <div class="page">
    <div class="page-header">
      <h1 class="page-title">Insumos</h1>
      <button class="btn-novo" @click="abrirForm()">+ Novo</button>
    </div>

    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <template v-else>
      <!-- Alertas no topo -->
      <div v-if="alertas.length" class="secao-label">⚠ ATENÇÃO</div>
      <div v-for="insumo in alertas" :key="'a'+insumo.id" class="card card--alerta" @click="abrirRepor(insumo)">
        <div class="alerta-row">
          <div>
            <div class="insumo-nome">{{ insumo.nome }}</div>
            <div class="insumo-estoque-txt" style="color:#A32D2D">
              Restam {{ insumo.estoqueAtual }} {{ insumo.unidade }}(s) — mínimo: {{ insumo.estoqueMinimo }}
            </div>
            <div v-if="insumo.previsao?.diasRestantes !== null" class="insumo-previsao">
              Acaba em ~{{ insumo.previsao.diasRestantes }} dia(s)
            </div>
          </div>
          <button class="btn-repor">Repor</button>
        </div>
      </div>

      <!-- Lista completa -->
      <div class="secao-label" style="margin-top:16px">TODOS OS INSUMOS</div>
      <div v-for="insumo in insumos" :key="insumo.id" class="card insumo-card">
        <div class="insumo-header">
          <div>
            <div class="insumo-nome">{{ insumo.nome }}</div>
            <div class="insumo-modelo-tag">{{ modeloLabel(insumo.modeloGestao) }}</div>
          </div>
          <div class="insumo-acoes">
            <button class="btn-sm btn-sm--ghost" @click="abrirRepor(insumo)">+ Repor</button>
            <button class="btn-sm btn-sm--ghost" @click="abrirForm(insumo)">Editar</button>
          </div>
        </div>

        <!-- Barra de progresso do estoque -->
        <div class="estoque-barra-wrap">
          <div class="estoque-barra">
            <div class="estoque-fill" :style="{ width: pct(insumo) + '%', background: corBarra(insumo) }"></div>
            <div class="estoque-minimo-linha" :style="{ left: pctMinimo(insumo) + '%' }"></div>
          </div>
          <div class="estoque-nums">
            <span>{{ insumo.estoqueAtual }} {{ insumo.unidade }}(s)</span>
            <span style="color:#A09D97">mín: {{ insumo.estoqueMinimo }}</span>
          </div>
        </div>

        <!-- Previsão ciclo -->
        <div v-if="insumo.previsao?.cicloMedio" class="ciclo-info">
          Ciclo médio: {{ insumo.previsao.cicloMedio }} unidades ·
          confiança {{ insumo.previsao.confianca }}
        </div>
        <div v-else-if="insumo.modeloGestao === 'por_ciclo'" class="ciclo-info">
          Aprendendo... registre reposições para ativar previsão
        </div>
      </div>

      <div v-if="!insumos.length" class="estado-vazio">
        <div style="font-size:32px;margin-bottom:8px">📦</div>
        <div style="font-weight:500">Nenhum insumo cadastrado</div>
        <button class="btn btn--teal" style="margin-top:12px;width:auto;padding:10px 20px" @click="abrirForm()">
          + Cadastrar insumo
        </button>
      </div>
    </template>

    <!-- Modal: cadastrar/editar insumo -->
    <div v-if="modalForm" class="modal-overlay" @click.self="modalForm=false">
      <div class="modal">
        <div class="modal-header">
          <span class="modal-titulo">{{ editandoId ? 'Editar Insumo' : 'Novo Insumo' }}</span>
          <button class="btn-fechar" @click="modalForm=false">✕</button>
        </div>
        <div class="form-scroll">
          <div class="campo-grupo">
            <label class="campo-label">Nome *</label>
            <input v-model="form.nome" class="campo-input" placeholder="Ex: Folha A4 branca" />
          </div>
          <div class="campo-row">
            <div class="campo-grupo" style="flex:1">
              <label class="campo-label">Unidade *</label>
              <input v-model="form.unidade" class="campo-input" placeholder="folha, unidade, rolo..." />
            </div>
            <div class="campo-grupo" style="flex:1">
              <label class="campo-label">Modelo de gestão *</label>
              <select v-model="form.modeloGestao" class="campo-input">
                <option value="por_unidade">Por unidade produzida</option>
                <option value="por_pedido">Por pedido</option>
                <option value="por_ciclo">Por ciclo (aprende)</option>
              </select>
            </div>
          </div>
          <div v-if="form.modeloGestao === 'por_unidade'" class="campo-grupo">
            <label class="campo-label">Consumo por unidade produzida</label>
            <input v-model.number="form.consumoPorUnidade" type="number" step="0.01" class="campo-input" placeholder="Ex: 1" />
          </div>
          <div v-if="form.modeloGestao === 'por_pedido'" class="campo-grupo">
            <label class="campo-label">Consumo por pedido</label>
            <input v-model.number="form.consumoPorPedido" type="number" step="0.01" class="campo-input" placeholder="Ex: 2" />
          </div>
          <div class="campo-row">
            <div class="campo-grupo" style="flex:1">
              <label class="campo-label">Estoque atual *</label>
              <input v-model.number="form.estoqueAtual" type="number" class="campo-input" />
            </div>
            <div class="campo-grupo" style="flex:1">
              <label class="campo-label">Estoque mínimo *</label>
              <input v-model.number="form.estoqueMinimo" type="number" class="campo-input" />
            </div>
          </div>
          <div v-if="form.modeloGestao === 'por_ciclo'" class="campo-grupo">
            <label class="campo-label">Avisar com quantos dias de antecedência</label>
            <input v-model.number="form.antecedenciaAvisoDias" type="number" class="campo-input" placeholder="Ex: 3" />
          </div>
          <div class="modal-acoes">
            <button class="btn btn--ghost" @click="modalForm=false">Cancelar</button>
            <button class="btn btn--teal" :disabled="salvando" @click="salvarInsumo">
              {{ salvando ? 'Salvando...' : 'Salvar' }}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal: registrar reposição -->
    <div v-if="modalRepor" class="modal-overlay" @click.self="modalRepor=false">
      <div class="modal">
        <div class="modal-header">
          <span class="modal-titulo">Registrar Reposição</span>
          <button class="btn-fechar" @click="modalRepor=false">✕</button>
        </div>
        <div class="form-scroll">
          <div class="repor-nome">{{ insumoRepor?.nome }}</div>
          <div class="repor-atual">Estoque atual: {{ insumoRepor?.estoqueAtual }} {{ insumoRepor?.unidade }}(s)</div>
          <div class="campo-grupo" style="margin-top:16px">
            <label class="campo-label">Quantidade reposta *</label>
            <input v-model.number="qtdRepor" type="number" min="1" class="campo-input" placeholder="Ex: 500" />
          </div>
          <div class="modal-acoes">
            <button class="btn btn--ghost" @click="modalRepor=false">Cancelar</button>
            <button class="btn btn--teal" :disabled="repondoEstoque" @click="confirmarRepor">
              {{ repondoEstoque ? 'Registrando...' : 'Confirmar reposição' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'
import type { Insumo } from '@/types'

const insumos = ref<Insumo[]>([])
const carregando = ref(true)
const modalForm = ref(false)
const modalRepor = ref(false)
const editandoId = ref<number|null>(null)
const insumoRepor = ref<Insumo|null>(null)
const qtdRepor = ref(0)
const salvando = ref(false)
const repondoEstoque = ref(false)

const alertas = computed(() => insumos.value.filter(i => i.alertaAtivo))

const form = ref({
  nome: '', unidade: '', modeloGestao: 'por_unidade',
  consumoPorUnidade: undefined as number|undefined,
  consumoPorPedido: undefined as number|undefined,
  estoqueAtual: 0, estoqueMinimo: 0, antecedenciaAvisoDias: undefined as number|undefined,
})

function modeloLabel(m: string) {
  return { por_unidade: 'por unidade', por_pedido: 'por pedido', por_ciclo: 'aprende com ciclo' }[m] || m
}

function pct(i: Insumo) {
  const max = Math.max(Number(i.estoqueAtual), Number(i.estoqueMinimo) * 2, 1)
  return Math.min((Number(i.estoqueAtual) / max) * 100, 100)
}
function pctMinimo(i: Insumo) {
  const max = Math.max(Number(i.estoqueAtual), Number(i.estoqueMinimo) * 2, 1)
  return Math.min((Number(i.estoqueMinimo) / max) * 100, 100)
}
function corBarra(i: Insumo) {
  if (Number(i.estoqueAtual) <= Number(i.estoqueMinimo)) return '#A32D2D'
  if (Number(i.estoqueAtual) <= Number(i.estoqueMinimo) * 1.5) return '#BA7517'
  return '#1D9E75'
}

function abrirForm(insumo?: Insumo) {
  editandoId.value = insumo?.id ?? null
  form.value = {
    nome: insumo?.nome ?? '',
    unidade: insumo?.unidade ?? '',
    modeloGestao: insumo?.modeloGestao ?? 'por_unidade',
    consumoPorUnidade: undefined,
    consumoPorPedido: undefined,
    estoqueAtual: Number(insumo?.estoqueAtual ?? 0),
    estoqueMinimo: Number(insumo?.estoqueMinimo ?? 0),
    antecedenciaAvisoDias: insumo?.antecedenciaAvisoDias ?? undefined,
  }
  modalForm.value = true
}

function abrirRepor(insumo: Insumo) {
  insumoRepor.value = insumo
  qtdRepor.value = 0
  modalRepor.value = true
}

async function salvarInsumo() {
  if (!form.value.nome || !form.value.unidade) return
  salvando.value = true
  try {
    if (editandoId.value) {
      await api.put(`/insumos/${editandoId.value}`, form.value)
    } else {
      await api.post('/insumos', form.value)
    }
    modalForm.value = false
    await carregar()
  } finally { salvando.value = false }
}

async function confirmarRepor() {
  if (!insumoRepor.value || qtdRepor.value <= 0) return
  repondoEstoque.value = true
  try {
    const { data } = await api.post(`/insumos/${insumoRepor.value.id}/repor`, { quantidade: qtdRepor.value })
    alert(data.mensagem)
    modalRepor.value = false
    await carregar()
  } finally { repondoEstoque.value = false }
}

async function carregar() {
  const { data } = await api.get('/insumos')
  insumos.value = data
  carregando.value = false
}

onMounted(carregar)
</script>

<style scoped>
.page-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
.btn-novo { background:#1A1A18; color:#FAFAF8; border:none; border-radius:10px; padding:10px 16px; font-size:13px; font-weight:500; cursor:pointer; }
.estado-loading, .estado-vazio { text-align:center; padding:40px; color:#A09D97; }
.secao-label { font-size:10px; font-weight:600; color:#A09D97; letter-spacing:.08em; margin-bottom:8px; }
.card--alerta { border-color:#A32D2D; background:#FCEBEB; margin-bottom:10px; cursor:pointer; }
.alerta-row { display:flex; justify-content:space-between; align-items:center; }
.btn-repor { background:#A32D2D; color:#fff; border:none; border-radius:8px; padding:8px 14px; font-size:12px; font-weight:500; cursor:pointer; flex-shrink:0; }
.insumo-card { margin-bottom:10px; }
.insumo-header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px; }
.insumo-nome { font-size:14px; font-weight:500; }
.insumo-modelo-tag { font-size:10px; color:#A09D97; margin-top:2px; }
.insumo-estoque-txt { font-size:12px; margin-top:2px; }
.insumo-previsao { font-size:11px; color:#A09D97; }
.insumo-acoes { display:flex; gap:6px; }
.btn-sm { padding:6px 12px; border-radius:8px; font-size:11px; font-weight:500; cursor:pointer; }
.btn-sm--ghost { border:0.5px solid #D8D5CF; background:#F4F1EC; color:#7A7872; }
.estoque-barra-wrap { margin-bottom:6px; }
.estoque-barra { position:relative; height:6px; background:#E5E2DC; border-radius:3px; overflow:visible; margin-bottom:5px; }
.estoque-fill { height:100%; border-radius:3px; transition:width .3s; }
.estoque-minimo-linha { position:absolute; top:-3px; width:2px; height:12px; background:#A32D2D; border-radius:1px; }
.estoque-nums { display:flex; justify-content:space-between; font-size:11px; color:#7A7872; }
.ciclo-info { font-size:11px; color:#A09D97; font-style:italic; }
.modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.45); display:flex; align-items:flex-end; justify-content:center; z-index:100; }
.modal { background:#FAFAF8; border-radius:20px 20px 0 0; width:100%; max-width:480px; max-height:90dvh; display:flex; flex-direction:column; }
.modal-header { display:flex; justify-content:space-between; align-items:center; padding:20px 20px 0; }
.modal-titulo { font-size:15px; font-weight:500; }
.btn-fechar { background:none; border:none; font-size:18px; cursor:pointer; color:#A09D97; }
.form-scroll { overflow-y:auto; padding:16px 20px 32px; display:flex; flex-direction:column; gap:4px; }
.campo-grupo { display:flex; flex-direction:column; gap:5px; margin-bottom:12px; }
.campo-label { font-size:11px; font-weight:500; color:#7A7872; }
.campo-input { padding:11px 13px; border-radius:10px; border:0.5px solid #D8D5CF; background:#F4F1EC; font-size:14px; color:#1A1A18; outline:none; font-family:inherit; }
.campo-input:focus { border-color:#1D9E75; background:#fff; }
.campo-row { display:flex; gap:10px; }
.repor-nome { font-size:16px; font-weight:500; }
.repor-atual { font-size:13px; color:#7A7872; margin-top:4px; }
.modal-acoes { display:flex; gap:8px; margin-top:8px; }
.modal-acoes .btn { flex:1; padding:13px; border-radius:12px; border:none; font-size:14px; font-weight:500; cursor:pointer; }
</style>
