<template>
  <div class="page">
    <div class="page-header">
      <h1 class="page-title">Modelos de Caixa</h1>
      <button class="btn-novo" @click="abrirFormulario()">+ Novo</button>
    </div>

    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <div v-else-if="!modelos.length" class="estado-vazio">
      <div style="font-size:36px;margin-bottom:8px">📦</div>
      <div style="font-weight:500;margin-bottom:4px">Nenhum modelo cadastrado</div>
      <div style="font-size:13px;color:#A09D97;margin-bottom:16px">
        Cadastre os modelos de caixa que você produz
      </div>
      <button class="btn btn--teal" style="width:auto;padding:12px 24px" @click="abrirFormulario()">
        + Cadastrar primeiro modelo
      </button>
    </div>

    <!-- Lista de modelos -->
    <div v-else class="modelos-lista">
      <div v-for="modelo in modelos" :key="modelo.id" class="modelo-card">
        <div class="modelo-info">
          <div class="modelo-nome">{{ modelo.nome }}</div>
          <div class="modelo-preco">R$ {{ Number(modelo.precoSugerido).toFixed(2) }}</div>
          <div v-if="modelo.nomesShopee?.length" class="modelo-shopee">
            Shopee: {{ modelo.nomesShopee.join(' · ') }}
          </div>
          <div v-if="modelo.insumosModelo?.length" class="modelo-insumos">
            {{ modelo.insumosModelo.length }} insumo(s) vinculado(s)
          </div>
        </div>
        <button class="btn-editar" @click="abrirFormulario(modelo)">Editar</button>
      </div>
    </div>

    <!-- Modal de formulário -->
    <div v-if="modalAberto" class="modal-overlay" @click.self="fecharModal">
      <div class="modal">
        <div class="modal-header">
          <div class="modal-titulo">{{ editando ? 'Editar Modelo' : 'Novo Modelo de Caixa' }}</div>
          <button class="btn-fechar" @click="fecharModal">✕</button>
        </div>

        <div class="form-scroll">
          <!-- Nome -->
          <div class="campo-grupo">
            <label class="campo-label">Nome do modelo *</label>
            <input v-model="form.nome" class="campo-input"
                   placeholder="Ex: Caixinha Unicórnio P" />
            <span v-if="erros.nome" class="campo-erro">{{ erros.nome }}</span>
          </div>

          <!-- Preço sugerido -->
          <div class="campo-grupo">
            <label class="campo-label">Preço sugerido de venda (R$) *</label>
            <input v-model.number="form.precoSugerido" type="number" step="0.01"
                   class="campo-input" placeholder="8.50" />
            <span v-if="erros.precoSugerido" class="campo-erro">{{ erros.precoSugerido }}</span>
          </div>

          <!-- Nomes no Shopee -->
          <div class="campo-grupo">
            <label class="campo-label">Nomes no Shopee (para importação automática)</label>
            <div class="tag-input">
              <div class="tags">
                <span v-for="(nome, i) in form.nomesShopee" :key="i" class="tag">
                  {{ nome }}
                  <button @click="removerNomeShopee(i)" class="tag-remove">×</button>
                </span>
              </div>
              <div class="tag-add-row">
                <input v-model="novoNomeShopee" class="campo-input campo-input--sm"
                       placeholder="Ex: Kit Caixinha Unicórnio P"
                       @keydown.enter.prevent="adicionarNomeShopee" />
                <button class="btn-add-tag" @click="adicionarNomeShopee">+ Adicionar</button>
              </div>
            </div>
            <div class="campo-hint">
              Quando importar a planilha do Shopee, pedidos com este nome de produto serão
              vinculados automaticamente a este modelo.
            </div>
          </div>

          <!-- Insumos vinculados -->
          <div class="campo-grupo">
            <label class="campo-label">Insumos e consumo por unidade produzida</label>
            <div v-if="!insumosDisponiveis.length" class="campo-hint">
              Cadastre insumos primeiro em "Insumos" para vinculá-los aqui.
            </div>
            <div v-else class="insumos-lista">
              <div v-for="insumo in insumosDisponiveis" :key="insumo.id" class="insumo-row">
                <label class="insumo-check">
                  <input type="checkbox"
                         :checked="insumoSelecionado(insumo.id)"
                         @change="toggleInsumo(insumo)" />
                  <span class="insumo-nome">{{ insumo.nome }}</span>
                  <span class="insumo-unidade">({{ insumo.unidade }})</span>
                </label>
                <div v-if="insumoSelecionado(insumo.id)" class="insumo-qtd">
                  <div class="qtd-grupo">
                    <label class="qtd-label">por unidade</label>
                    <input type="number" step="0.01" min="0"
                           :value="getInsumoQtd(insumo.id, 'unidade')"
                           @input="setInsumoQtd(insumo.id, 'unidade', $event)"
                           class="qtd-input" placeholder="0" />
                  </div>
                  <div class="qtd-grupo">
                    <label class="qtd-label">por pedido</label>
                    <input type="number" step="0.01" min="0"
                           :value="getInsumoQtd(insumo.id, 'pedido')"
                           @input="setInsumoQtd(insumo.id, 'pedido', $event)"
                           class="qtd-input" placeholder="0" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="erros.geral" class="campo-erro campo-erro--destaque">{{ erros.geral }}</div>

          <div class="modal-acoes">
            <button class="btn btn--ghost" @click="fecharModal">Cancelar</button>
            <button class="btn btn--teal" :disabled="salvando" @click="salvar">
              {{ salvando ? 'Salvando...' : editando ? 'Salvar alterações' : 'Cadastrar modelo' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import api from '@/services/api'

interface InsumoModelo {
  insumoId: number
  quantidadePorUnidade: number
  quantidadePorPedido: number
  insumo: { nome: string; unidade: string }
}

interface Modelo {
  id: number
  nome: string
  precoSugerido: number
  nomesShopee: string[]
  insumosModelo: InsumoModelo[]
}

interface Insumo {
  id: number
  nome: string
  unidade: string
  modeloGestao: string
}

const modelos = ref<Modelo[]>([])
const insumosDisponiveis = ref<Insumo[]>([])
const carregando = ref(true)
const modalAberto = ref(false)
const editando = ref<number | null>(null)
const salvando = ref(false)
const novoNomeShopee = ref('')
const erros = ref<Record<string, string>>({})

const form = ref({
  nome: '',
  precoSugerido: 0,
  nomesShopee: [] as string[],
  insumos: [] as { insumoId: number; quantidadePorUnidade: number; quantidadePorPedido: number }[],
})

function insumoSelecionado(id: number) {
  return form.value.insumos.some(i => i.insumoId === id)
}

function getInsumoQtd(id: number, tipo: 'unidade' | 'pedido') {
  const i = form.value.insumos.find(i => i.insumoId === id)
  return tipo === 'unidade' ? (i?.quantidadePorUnidade ?? 0) : (i?.quantidadePorPedido ?? 0)
}

function setInsumoQtd(id: number, tipo: 'unidade' | 'pedido', event: Event) {
  const val = parseFloat((event.target as HTMLInputElement).value) || 0
  const idx = form.value.insumos.findIndex(i => i.insumoId === id)
  if (idx >= 0) {
    if (tipo === 'unidade') form.value.insumos[idx].quantidadePorUnidade = val
    else form.value.insumos[idx].quantidadePorPedido = val
  }
}

function toggleInsumo(insumo: Insumo) {
  const idx = form.value.insumos.findIndex(i => i.insumoId === insumo.id)
  if (idx >= 0) {
    form.value.insumos.splice(idx, 1)
  } else {
    form.value.insumos.push({ insumoId: insumo.id, quantidadePorUnidade: 0, quantidadePorPedido: 0 })
  }
}

function adicionarNomeShopee() {
  const nome = novoNomeShopee.value.trim()
  if (nome && !form.value.nomesShopee.includes(nome)) {
    form.value.nomesShopee.push(nome)
  }
  novoNomeShopee.value = ''
}

function removerNomeShopee(i: number) {
  form.value.nomesShopee.splice(i, 1)
}

function abrirFormulario(modelo?: Modelo) {
  erros.value = {}
  if (modelo) {
    editando.value = modelo.id
    form.value = {
      nome: modelo.nome,
      precoSugerido: Number(modelo.precoSugerido),
      nomesShopee: [...(modelo.nomesShopee || [])],
      insumos: (modelo.insumosModelo || []).map(im => ({
        insumoId: im.insumoId,
        quantidadePorUnidade: Number(im.quantidadePorUnidade),
        quantidadePorPedido: Number(im.quantidadePorPedido),
      })),
    }
  } else {
    editando.value = null
    form.value = { nome: '', precoSugerido: 0, nomesShopee: [], insumos: [] }
  }
  modalAberto.value = true
}

function fecharModal() {
  modalAberto.value = false
  novoNomeShopee.value = ''
}

function validar() {
  erros.value = {}
  if (!form.value.nome.trim()) erros.value.nome = 'Nome obrigatório'
  if (!form.value.precoSugerido || form.value.precoSugerido <= 0)
    erros.value.precoSugerido = 'Preço deve ser maior que zero'
  return !Object.keys(erros.value).length
}

async function salvar() {
  if (!validar()) return
  salvando.value = true
  try {
    const payload = {
      nome: form.value.nome,
      templateId: 1,
      precoSugerido: form.value.precoSugerido,
      nomesShopee: form.value.nomesShopee,
      insumos: form.value.insumos,
    }
    if (editando.value) {
      await api.put(`/modelos/${editando.value}`, payload)
    } else {
      await api.post('/modelos', payload)
    }
    fecharModal()
    await carregarModelos()
  } catch {
    erros.value.geral = 'Erro ao salvar modelo. Tente novamente.'
  } finally {
    salvando.value = false
  }
}

async function carregarModelos() {
  const [modelosRes, insumosRes] = await Promise.all([
    api.get('/modelos'),
    api.get('/insumos'),
  ])
  modelos.value = modelosRes.data
  insumosDisponiveis.value = insumosRes.data
  carregando.value = false
}

onMounted(carregarModelos)
</script>

<style scoped>
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.btn-novo {
  background: #1A1A18; color: #FAFAF8; border: none; border-radius: 10px;
  padding: 10px 16px; font-size: 13px; font-weight: 500; cursor: pointer;
}
.estado-loading { text-align: center; padding: 40px; color: #A09D97; }
.estado-vazio { text-align: center; padding: 40px 16px; color: #A09D97; }

.modelos-lista { display: flex; flex-direction: column; gap: 10px; }
.modelo-card {
  background: #fff; border: 0.5px solid #D8D5CF; border-radius: 14px;
  padding: 14px 16px; display: flex; align-items: center; justify-content: space-between;
}
.modelo-nome { font-size: 14px; font-weight: 500; margin-bottom: 3px; }
.modelo-preco { font-size: 13px; color: #1D9E75; font-weight: 500; }
.modelo-shopee { font-size: 11px; color: #A09D97; margin-top: 4px; }
.modelo-insumos { font-size: 11px; color: #7A7872; margin-top: 2px; }
.btn-editar {
  font-size: 12px; padding: 7px 14px; border-radius: 8px;
  border: 0.5px solid #D8D5CF; background: #F4F1EC; cursor: pointer; flex-shrink: 0;
}

/* Modal */
.modal-overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.45);
  display: flex; align-items: flex-end; justify-content: center; z-index: 100;
}
.modal {
  background: #FAFAF8; border-radius: 20px 20px 0 0; width: 100%;
  max-width: 480px; max-height: 90dvh; display: flex; flex-direction: column;
}
.modal-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 20px 20px 0;
}
.modal-titulo { font-size: 16px; font-weight: 500; }
.btn-fechar { background: none; border: none; font-size: 18px; cursor: pointer; color: #A09D97; }
.form-scroll { overflow-y: auto; padding: 16px 20px 32px; display: flex; flex-direction: column; gap: 4px; }

.campo-grupo { display: flex; flex-direction: column; gap: 5px; margin-bottom: 14px; }
.campo-label { font-size: 11px; font-weight: 500; color: #7A7872; }
.campo-input {
  padding: 11px 13px; border-radius: 10px; border: 0.5px solid #D8D5CF;
  background: #F4F1EC; font-size: 14px; color: #1A1A18; outline: none; font-family: inherit;
}
.campo-input:focus { border-color: #1D9E75; background: #fff; }
.campo-input--sm { flex: 1; padding: 9px 12px; font-size: 13px; }
.campo-erro { font-size: 11px; color: #A32D2D; }
.campo-erro--destaque {
  background: #FCEBEB; border: 0.5px solid #A32D2D; border-radius: 8px;
  padding: 10px 12px; font-size: 13px; margin-top: 4px;
}
.campo-hint { font-size: 11px; color: #A09D97; font-style: italic; margin-top: 4px; }

/* Tags Shopee */
.tag-input { display: flex; flex-direction: column; gap: 8px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; }
.tag {
  display: flex; align-items: center; gap: 4px; background: #E1F5EE;
  border: 0.5px solid #1D9E75; border-radius: 20px; padding: 4px 10px;
  font-size: 12px; color: #0F6E56;
}
.tag-remove { background: none; border: none; cursor: pointer; color: #1D9E75; font-size: 14px; padding: 0; }
.tag-add-row { display: flex; gap: 8px; align-items: center; }
.btn-add-tag {
  white-space: nowrap; padding: 9px 12px; border-radius: 8px;
  border: 0.5px solid #D8D5CF; background: #F4F1EC; font-size: 12px; cursor: pointer;
}

/* Insumos */
.insumos-lista { display: flex; flex-direction: column; gap: 8px; }
.insumo-row {
  padding: 10px 12px; background: #F7F4EE; border-radius: 10px;
  border: 0.5px solid #E5E2DC;
}
.insumo-check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.insumo-check input { width: 16px; height: 16px; accent-color: #1D9E75; cursor: pointer; }
.insumo-nome { font-size: 13px; font-weight: 500; }
.insumo-unidade { font-size: 11px; color: #A09D97; }
.insumo-qtd { display: flex; gap: 12px; margin-top: 10px; padding-left: 24px; }
.qtd-grupo { display: flex; flex-direction: column; gap: 3px; flex: 1; }
.qtd-label { font-size: 10px; color: #A09D97; }
.qtd-input {
  padding: 7px 10px; border-radius: 8px; border: 0.5px solid #D8D5CF;
  background: #fff; font-size: 13px; width: 100%; font-family: inherit;
}

.modal-acoes { display: flex; gap: 8px; margin-top: 8px; }
.modal-acoes .btn { flex: 1; padding: 13px; border-radius: 12px; border: none; font-size: 14px; font-weight: 500; cursor: pointer; }
</style>
