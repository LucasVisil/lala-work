<template>
  <div class="page">
    <div class="page-header">
      <button class="btn-voltar" @click="router.back()">← Voltar</button>
      <h1 class="page-title">Novo Pedido</h1>
    </div>

    <!-- Abas -->
    <div class="abas">
      <button :class="['aba', { 'aba--ativa': aba === 'planilha' }]" @click="aba = 'planilha'">
        📄 Importar planilha Shopee
      </button>
      <button :class="['aba', { 'aba--ativa': aba === 'manual' }]" @click="aba = 'manual'">
        ✏️ Digitar manualmente
      </button>
    </div>

    <!-- ── ABA PLANILHA ── -->
    <div v-if="aba === 'planilha'">

      <!-- Estado: aguardando arquivo -->
      <div v-if="!preview && !processando">
        <div class="upload-area" @dragover.prevent @drop.prevent="onDrop">
          <div class="upload-icon">📊</div>
          <div class="upload-titulo">Planilha de pedidos Shopee</div>
          <div class="upload-sub">Arquivo .xlsx baixado do painel Shopee</div>

          <!-- Input escondido -->
          <input
            id="fileInput"
            type="file"
            accept=".xlsx,.xls"
            style="display:none"
            @change="onArquivo"
          />

          <!-- Botão explícito para selecionar arquivo -->
          <label for="fileInput" class="btn-selecionar">
            Selecionar arquivo
          </label>
        </div>
      </div>

      <!-- Processando -->
      <div v-if="processando" class="estado-loading">
        <div class="loading-spinner"></div>
        <span>Processando planilha...</span>
      </div>

      <!-- Erro -->
      <div v-if="erroUpload && !processando" class="card card--erro">
        <div class="erro-titulo">❌ Erro ao processar</div>
        <div class="erro-msg">{{ erroUpload }}</div>
        <button class="btn btn--ghost" style="margin-top:12px" @click="resetar">Tentar novamente</button>
      </div>

      <!-- Preview -->
      <div v-if="preview && !processando">
        <div class="preview-resumo">
          <div class="resumo-item resumo-item--verde">
            <span class="resumo-num">{{ preview.resumo.novos }}</span>
            <span class="resumo-label">novos</span>
          </div>
          <div v-if="preview.resumo.aReativar" class="resumo-item resumo-item--teal">
            <span class="resumo-num">{{ preview.resumo.aReativar }}</span>
            <span class="resumo-label">reativar</span>
          </div>
          <div class="resumo-item resumo-item--cinza">
            <span class="resumo-num">{{ preview.resumo.duplicados }}</span>
            <span class="resumo-label">já existem</span>
          </div>
          <div v-if="preview.resumo.semModelo.length" class="resumo-item resumo-item--amarelo">
            <span class="resumo-num">{{ preview.resumo.semModelo.length }}</span>
            <span class="resumo-label">sem modelo</span>
          </div>
        </div>
        
        <!-- Aviso reativação -->
        <div v-if="preview.resumo.aReativar" class="aviso-reativar">
          ↩ {{ preview.resumo.aReativar }} pedido(s) cancelado(s) serão reativados e voltarão para produção.
        </div>

        <!-- Aviso sem modelo -->
        <div v-if="preview.resumo.semModelo.length" class="aviso-modelo">
          <strong>Produtos sem modelo vinculado:</strong>
          <div v-for="nome in preview.resumo.semModelo" :key="nome" class="aviso-produto">• {{ nome }}</div>
          <div class="aviso-sub">Serão criados sem modelo. Vincule depois em Modelos de Caixa.</div>
        </div>

        <!-- Lista prévia -->
        <div class="preview-lista">
          <div v-for="pedido in preview.novos.slice(0, 10)" :key="pedido.idShopee" class="preview-card">
            <div class="preview-id">{{ pedido.idShopee }}</div>
            <div class="preview-produto">{{ pedido.nomeProduto }}</div>
            <div class="preview-info">
              <span>{{ pedido.quantidade }} un.</span>
              <span v-if="pedido.prazoEnvio" class="preview-prazo">📅 {{ formatarData(pedido.prazoEnvio) }}</span>
            </div>
          </div>
          <div v-if="preview.novos.length > 10" class="preview-mais">
            + {{ preview.novos.length - 10 }} pedidos
          </div>
        </div>

        <div v-if="!preview.novos.length" class="aviso-modelo">
          Todos os pedidos desta planilha já foram importados anteriormente.
        </div>

        <div class="preview-acoes">
          <button class="btn btn--ghost" @click="resetar">Cancelar</button>
          <button class="btn btn--teal" :disabled="importando || !preview.novos.length" @click="confirmarImport">
            {{ importando ? 'Importando...' : `Importar ${preview.novos.length} pedido(s)` }}
          </button>
        </div>
      </div>
    </div>

    <!-- ── ABA MANUAL ── -->
    <div v-if="aba === 'manual'">
      <div class="card">
        <div class="campo-grupo">
          <label class="campo-label">ID do Pedido Shopee *</label>
          <input v-model="form.idShopee" class="campo-input" placeholder="Ex: 241200001234567"
                 :class="{ 'campo-input--erro': erros.idShopee }" />
          <span v-if="erros.idShopee" class="campo-erro">{{ erros.idShopee }}</span>
        </div>

        <div class="campo-grupo">
          <label class="campo-label">Modelo de Caixa</label>
          <select v-model="form.modeloId" class="campo-input" @change="preencherPreco">
            <option value="">— Selecionar modelo —</option>
            <option v-for="m in modelos" :key="m.id" :value="m.id">{{ m.nome }} (R$ {{ m.precoSugerido }})</option>
          </select>
        </div>

        <div class="campo-grupo">
          <label class="campo-label">Nome do Produto *</label>
          <input v-model="form.nomeProduto" class="campo-input" placeholder="Ex: Kit Caixinha Unicórnio P"
                 :class="{ 'campo-input--erro': erros.nomeProduto }" />
          <span v-if="erros.nomeProduto" class="campo-erro">{{ erros.nomeProduto }}</span>
        </div>

        <div class="campo-row">
          <div class="campo-grupo campo-grupo--metade">
            <label class="campo-label">Quantidade *</label>
            <input v-model.number="form.quantidade" type="number" min="1" class="campo-input" placeholder="25"
                   :class="{ 'campo-input--erro': erros.quantidade }" />
            <span v-if="erros.quantidade" class="campo-erro">{{ erros.quantidade }}</span>
          </div>
          <div class="campo-grupo campo-grupo--metade">
            <label class="campo-label">Preço pago (R$)</label>
            <input v-model.number="form.precoPago" type="number" step="0.01" class="campo-input" placeholder="8.50" />
          </div>
        </div>

        <div class="campo-grupo">
          <label class="campo-label">Prazo de envio Shopee *</label>
          <input v-model="form.prazoEnvio" type="date" class="campo-input"
                 :class="{ 'campo-input--erro': erros.prazoEnvio }" />
          <span v-if="erros.prazoEnvio" class="campo-erro">{{ erros.prazoEnvio }}</span>
        </div>

        <div class="separador">Comprador</div>

        <div class="campo-grupo">
          <label class="campo-label">Nome do destinatário</label>
          <input v-model="form.comprador.nomeDestinatario" class="campo-input" placeholder="Ex: Maria Silva" />
        </div>
        <div class="campo-row">
          <div class="campo-grupo campo-grupo--metade">
            <label class="campo-label">Usuário Shopee *</label>
            <input v-model="form.comprador.nomeUsuario" class="campo-input" placeholder="maria_silva" />
          </div>
          <div class="campo-grupo campo-grupo--metade">
            <label class="campo-label">Telefone</label>
            <input v-model="form.comprador.telefone" class="campo-input" placeholder="(11) 99999-9999" />
          </div>
        </div>
        <div class="campo-grupo">
          <label class="campo-label">Endereço de entrega</label>
          <input v-model="form.comprador.endereco" class="campo-input" placeholder="Rua, número, bairro" />
        </div>
        <div class="campo-row">
          <div class="campo-grupo campo-grupo--dois-tercos">
            <label class="campo-label">Cidade</label>
            <input v-model="form.comprador.cidade" class="campo-input" />
          </div>
          <div class="campo-grupo campo-grupo--um-terco">
            <label class="campo-label">UF</label>
            <input v-model="form.comprador.uf" class="campo-input" maxlength="2" style="text-transform:uppercase" />
          </div>
        </div>

        <div class="separador">Personalização</div>

        <div class="campo-grupo">
          <label class="campo-label">Observação do comprador</label>
          <textarea v-model="form.observacaoComprador" class="campo-input campo-textarea"
                    placeholder="Ex: Nome: Léo, Idade: 5 anos, Tema: Astronauta / Galáxia" />
        </div>
        <div class="campo-grupo">
          <label class="campo-label">Nota interna</label>
          <textarea v-model="form.nota" class="campo-input campo-textarea"
                    placeholder="Observações internas" />
        </div>

        <div v-if="erros.geral" class="card card--erro" style="margin-bottom:8px">{{ erros.geral }}</div>

        <button class="btn btn--teal" :disabled="salvando" @click="criarManual" style="margin-top:8px">
          {{ salvando ? 'Criando...' : 'Criar pedido' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import type { ModeloCaixa } from '@/types'

const router = useRouter()
const aba = ref<'planilha' | 'manual'>('planilha')
const modelos = ref<ModeloCaixa[]>([])
const processando = ref(false)
const importando = ref(false)
const salvando = ref(false)
const erroUpload = ref('')

interface Preview {
  resumo: { total: number; novos: number; duplicados: number; aReativar: number; atualizarVariacao: number; semModelo: string[] }
  novos: Array<{ idShopee: string; nomeProduto: string; quantidade: number; prazoEnvio?: string }>
  aReativar: string[]
  atualizarVariacao: { idShopee: string; nomeVariacao: string }[]
}

const preview = ref<Preview | null>(null)

const form = ref({
  idShopee: '', nomeProduto: '', quantidade: 1,
  modeloId: '' as number | '',
  precoPago: undefined as number | undefined,
  prazoEnvio: '', observacaoComprador: '', nota: '',
  comprador: { nomeUsuario: '', nomeDestinatario: '', telefone: '', endereco: '', cidade: '', uf: '' },
})
const erros = ref<Record<string, string>>({})

function formatarData(data: string) {
  try { return new Date(data).toLocaleDateString('pt-BR') } catch { return data }
}

async function carregarModelos() {
  try {
    const { data } = await api.get('/modelos')
    modelos.value = data
  } catch { /* silencioso */ }
}

function preencherPreco() {
  if (!form.value.modeloId) return
  const modelo = modelos.value.find(m => m.id === form.value.modeloId)
  if (modelo && !form.value.precoPago) form.value.precoPago = modelo.precoSugerido
}

function resetar() {
  preview.value = null
  erroUpload.value = ''
  // Limpa o input para permitir selecionar o mesmo arquivo
  const input = document.getElementById('fileInput') as HTMLInputElement
  if (input) input.value = ''
}

function onDrop(e: DragEvent) {
  const file = e.dataTransfer?.files[0]
  if (file) processarArquivo(file)
}

function onArquivo(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) processarArquivo(file)
}

async function processarArquivo(file: File) {
  // Validar extensão
  if (!file.name.match(/\.(xlsx|xls)$/i)) {
    erroUpload.value = 'Selecione um arquivo .xlsx ou .xls exportado do Shopee.'
    return
  }

  processando.value = true
  preview.value = null
  erroUpload.value = ''

  const fd = new FormData()
  fd.append('planilha', file)

  try {
    const { data } = await api.post('/importacao/preview', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    preview.value = data
  } catch (err: unknown) {
    const e = err as { response?: { data?: { erro?: string } } }
    erroUpload.value = e.response?.data?.erro
      || 'Não foi possível processar o arquivo. Verifique se é a planilha correta do Shopee.'
  } finally {
    processando.value = false
  }
}

async function confirmarImport() {
  if (!preview.value?.novos.length && !preview.value?.aReativar?.length && !preview.value?.atualizarVariacao?.length) return
  importando.value = true
  try {
    const { data } = await api.post('/importacao/confirmar', {
      pedidos: preview.value.novos,
      aReativar: preview.value.aReativar || [],
      atualizarVariacao: preview.value.atualizarVariacao || [],
    })
    alert(`✅ ${data.criados} pedido(s) importado(s) com sucesso!`)
    router.push('/')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { erro?: string } } }
    alert('Erro ao importar: ' + (e.response?.data?.erro || 'Tente novamente.'))
  } finally {
    importando.value = false
  }
}

function validarManual() {
  erros.value = {}
  if (!form.value.idShopee.trim()) erros.value.idShopee = 'Obrigatório'
  if (!form.value.nomeProduto.trim()) erros.value.nomeProduto = 'Obrigatório'
  if (!form.value.quantidade || form.value.quantidade < 1) erros.value.quantidade = 'Mínimo 1'
  if (!form.value.prazoEnvio) erros.value.prazoEnvio = 'Obrigatório'
  return !Object.keys(erros.value).length
}

async function criarManual() {
  if (!validarManual()) return
  salvando.value = true
  try {
    await api.post('/pedidos', {
      idShopee: form.value.idShopee,
      nomeProduto: form.value.nomeProduto,
      quantidade: form.value.quantidade,
      modeloId: form.value.modeloId || undefined,
      precoPago: form.value.precoPago,
      prazoEnvio: form.value.prazoEnvio,
      observacaoComprador: form.value.observacaoComprador || undefined,
      nota: form.value.nota || undefined,
      comprador: form.value.comprador.nomeUsuario ? form.value.comprador : undefined,
    })
    router.push('/')
  } catch (err: unknown) {
    const e = err as { response?: { data?: { erro?: string } } }
    if (e.response?.data?.erro?.includes('já existe')) {
      erros.value.idShopee = 'Este ID de pedido já foi cadastrado'
    } else {
      erros.value.geral = e.response?.data?.erro || 'Erro ao criar pedido. Tente novamente.'
    }
  } finally {
    salvando.value = false
  }
}

onMounted(carregarModelos)
</script>

<style scoped>
.page-header { display:flex; align-items:center; gap:12px; margin-bottom:20px; }
.btn-voltar { background:none; border:none; font-size:14px; color:#7A7872; cursor:pointer; padding:4px 0; }
.page-title { margin-bottom:0; }
.abas { display:flex; gap:8px; margin-bottom:20px; }
.aba { flex:1; padding:10px 8px; border-radius:10px; border:0.5px solid #D8D5CF; background:#F4F1EC; font-size:13px; cursor:pointer; color:#7A7872; font-weight:500; font-family:inherit; }
.aba--ativa { background:#1A1A18; color:#FAFAF8; border-color:#1A1A18; }

/* Upload */
.upload-area {
  border:1.5px dashed #D8D5CF; border-radius:16px; background:#F7F4EE;
  padding:32px 20px; text-align:center;
}
.upload-icon { font-size:40px; margin-bottom:10px; }
.upload-titulo { font-size:15px; font-weight:500; margin-bottom:4px; }
.upload-sub { font-size:12px; color:#A09D97; margin-bottom:20px; }
.btn-selecionar {
  display:inline-block; padding:12px 24px; background:#1A1A18; color:#FAFAF8;
  border-radius:12px; font-size:14px; font-weight:500; cursor:pointer;
  transition:opacity .15s;
}
.btn-selecionar:hover { opacity:.85; }

/* Loading */
.estado-loading { display:flex; align-items:center; justify-content:center; gap:12px; padding:32px; color:#7A7872; }
.loading-spinner { width:20px; height:20px; border:2px solid #D8D5CF; border-top-color:#1D9E75; border-radius:50%; animation:spin .8s linear infinite; }
@keyframes spin { to { transform:rotate(360deg); } }

/* Erro */
.card--erro { border-color:#A32D2D; background:#FCEBEB; }
.erro-titulo { font-size:14px; font-weight:500; color:#A32D2D; margin-bottom:4px; }
.erro-msg { font-size:13px; color:#A32D2D; }

/* Preview */
.preview-resumo { display:flex; gap:8px; margin-bottom:16px; }
.resumo-item { flex:1; text-align:center; padding:12px 8px; border-radius:10px; border:0.5px solid #D8D5CF; }
.resumo-item--verde { background:#E1F5EE; border-color:#1D9E75; }
.resumo-item--cinza { background:#F4F1EC; }
.resumo-item--amarelo { background:#FEF3E2; border-color:#BA7517; }
.resumo-num { display:block; font-size:24px; font-weight:600; }
.resumo-label { font-size:11px; color:#7A7872; }
.aviso-modelo { background:#FEF3E2; border:0.5px solid #BA7517; border-radius:10px; padding:12px; margin-bottom:16px; font-size:12px; }
.aviso-produto { color:#7A7872; margin-top:4px; }
.aviso-sub { margin-top:8px; color:#A09D97; font-style:italic; }
.preview-lista { display:flex; flex-direction:column; gap:8px; margin-bottom:16px; }
.preview-card { background:#fff; border:0.5px solid #D8D5CF; border-radius:10px; padding:10px 14px; }
.preview-id { font-size:11px; color:#A09D97; margin-bottom:2px; }
.preview-produto { font-size:13px; font-weight:500; }
.preview-info { display:flex; gap:12px; font-size:11px; color:#7A7872; margin-top:4px; }
.preview-prazo { color:#BA7517; }
.preview-mais { text-align:center; font-size:12px; color:#A09D97; padding:8px; }
.preview-acoes { display:flex; gap:8px; }
.preview-acoes .btn { flex:1; padding:12px; border-radius:10px; border:none; font-size:13px; font-weight:500; cursor:pointer; font-family:inherit; }

/* Formulário manual */
.campo-grupo { display:flex; flex-direction:column; gap:5px; margin-bottom:14px; }
.campo-grupo--metade { flex:1; }
.campo-grupo--dois-tercos { flex:2; }
.campo-grupo--um-terco { flex:1; }
.campo-row { display:flex; gap:10px; }
.campo-label { font-size:11px; font-weight:500; color:#7A7872; }
.campo-input { padding:11px 13px; border-radius:10px; border:0.5px solid #D8D5CF; background:#F4F1EC; font-size:14px; color:#1A1A18; outline:none; font-family:inherit; width:100%; }
.campo-input:focus { border-color:#1D9E75; background:#fff; }
.campo-input--erro { border-color:#A32D2D; }
.campo-textarea { min-height:72px; resize:vertical; }
.campo-erro { font-size:11px; color:#A32D2D; }
.separador { font-size:10px; font-weight:600; color:#A09D97; letter-spacing:.08em; padding:8px 0 14px; border-top:0.5px solid #E5E2DC; margin-top:4px; }
</style>
