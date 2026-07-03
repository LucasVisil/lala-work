<template>
  <div class="page">
    <h1 class="page-title">Despacho do Dia</h1>

    <div v-if="carregando" class="estado-loading">Carregando...</div>

    <template v-else>
      <!-- Resumo do dia -->
      <div class="card resumo-dia" v-if="resumo.total > 0">
        <div class="resumo-titulo">📦 Hoje você despachará</div>
        <div class="resumo-num">{{ resumo.total }} pedido(s)</div>
        <div class="resumo-detalhe">
          <span>{{ resumo.unidades }} unidades</span>
          <span v-if="resumo.faturamento"> · R$ {{ resumo.faturamento.toFixed(2) }}</span>
        </div>
      </div>

      <!-- Prontos para despacho -->
      <div class="secao-label">PRONTOS PARA DESPACHO</div>

      <div v-if="!prontos.length" class="estado-vazio">
        <div style="font-size:32px;margin-bottom:8px">✅</div>
        <div style="font-weight:500">Nenhum pedido aguardando despacho</div>
        <div style="font-size:13px;color:#A09D97;margin-top:4px">
          Conclua todas as etapas de um pedido para ele aparecer aqui
        </div>
      </div>

      <div v-for="pedido in prontos" :key="pedido.id" class="card pedido-despacho">
        <div class="despacho-header">
          <div>
            <div class="despacho-id">{{ pedido.idShopee }}</div>
            <div class="despacho-produto">{{ pedido.nomeProduto }}</div>
            <div class="despacho-info">
              {{ pedido.quantidade }} un.
              <span v-if="pedido.comprador?.nomeDestinatario"> · {{ pedido.comprador.nomeDestinatario }}</span>
            </div>
            <div v-if="pedido.comprador?.endereco" class="despacho-endereco">
              {{ pedido.comprador.endereco }}
              <span v-if="pedido.comprador.cidade"> · {{ pedido.comprador.cidade }}/{{ pedido.comprador.uf }}</span>
            </div>
          </div>
          <div class="despacho-status">
            <span v-if="pedido.status === 'despachado'" class="badge-despachado">✓ Despachado</span>
            <span v-else class="badge-pronto">Pronto</span>
          </div>
        </div>
        <div v-if="pedido.observacaoComprador" class="despacho-obs">
          {{ pedido.observacaoComprador }}
        </div>
      </div>

      <!-- Despachados hoje -->
      <div v-if="despachados.length" class="secao-label" style="margin-top:20px">DESPACHADOS HOJE</div>
      <div class="card" v-if="despachados.length">
        <div v-for="p in despachados" :key="p.id" class="despachado-row">
          <div>
            <span class="despacho-id" style="font-size:12px">{{ p.idShopee }}</span>
            <span style="font-size:12px;color:#7A7872;margin-left:8px">{{ p.nomeProduto }}</span>
          </div>
          <span style="font-size:12px;color:#1D9E75;font-weight:500">{{ p.quantidade }} un.</span>
        </div>
        <div class="despachados-total">
          Total: {{ despachados.reduce((s, p) => s + p.quantidade, 0) }} unidades ·
          R$ {{ despachados.reduce((s, p) => s + Number(p.precoPago || 0), 0).toFixed(2) }}
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import api from '@/services/api'

interface PedidoDespacho {
  id: number
  idShopee: string
  nomeProduto: string
  quantidade: number
  precoPago: number | null
  status: string
  observacaoComprador: string | null
  despachado_em: string | null
  comprador: { nomeDestinatario: string | null; endereco: string | null; cidade: string | null; uf: string | null } | null
}

const todos = ref<PedidoDespacho[]>([])
const carregando = ref(true)

const hoje = new Date()
hoje.setHours(0, 0, 0, 0)

const prontos = computed(() =>
  todos.value.filter(p => p.status === 'em_producao')
)

const despachados = computed(() =>
  todos.value.filter(p => {
    if (p.status !== 'despachado' || !p.despachado_em) return false
    return new Date(p.despachado_em) >= hoje
  })
)

const resumo = computed(() => {
  const lista = prontos.value
  return {
    total: lista.length,
    unidades: lista.reduce((s, p) => s + p.quantidade, 0),
    faturamento: lista.reduce((s, p) => s + Number(p.precoPago || 0), 0),
  }
})

async function carregar() {
  carregando.value = true
  try {
    // Buscar pedidos em produção + despachados hoje
    const [prodRes, despRes] = await Promise.all([
      api.get('/pedidos?status=em_producao&limit=100'),
      api.get('/pedidos?status=despachado&limit=50'),
    ])
    // Filtra os em produção que estão na etapa de despacho (etapaAtualOrdem = 8 ou 7)
    const emProd = prodRes.data.pedidos.filter((p: PedidoDespacho & { etapaAtualOrdem: number }) =>
      p.etapaAtualOrdem >= 7
    )
    const desp = despRes.data.pedidos.filter((p: PedidoDespacho) => {
      if (!p.despachado_em) return false
      return new Date(p.despachado_em) >= hoje
    })
    todos.value = [...emProd, ...desp]
  } finally {
    carregando.value = false
  }
}

onMounted(carregar)
</script>

<style scoped>
.estado-loading, .estado-vazio { text-align:center; padding:40px; color:#A09D97; }
.resumo-dia { background:#E1F5EE; border-color:#1D9E75; margin-bottom:16px; text-align:center; }
.resumo-titulo { font-size:12px; color:#0F6E56; margin-bottom:4px; }
.resumo-num { font-size:28px; font-weight:600; color:#0F6E56; }
.resumo-detalhe { font-size:13px; color:#1D9E75; margin-top:2px; }
.secao-label { font-size:10px; font-weight:600; color:#A09D97; letter-spacing:.08em; margin-bottom:8px; }
.pedido-despacho { margin-bottom:10px; }
.despacho-header { display:flex; justify-content:space-between; align-items:flex-start; }
.despacho-id { font-size:11px; color:#A09D97; margin-bottom:2px; }
.despacho-produto { font-size:14px; font-weight:500; }
.despacho-info { font-size:12px; color:#7A7872; margin-top:3px; }
.despacho-endereco { font-size:11px; color:#A09D97; margin-top:2px; }
.despacho-obs { font-size:12px; color:#7A7872; margin-top:8px; border-left:2px solid #E5E2DC; padding-left:8px; font-style:italic; }
.badge-pronto { background:#E1F5EE; color:#0F6E56; padding:4px 10px; border-radius:20px; font-size:11px; font-weight:500; }
.badge-despachado { background:#E6F1FB; color:#185FA5; padding:4px 10px; border-radius:20px; font-size:11px; font-weight:500; }
.despachado-row { display:flex; justify-content:space-between; align-items:center; padding:7px 0; border-bottom:0.5px solid #F0EDE8; }
.despachado-row:last-of-type { border-bottom:none; }
.despachados-total { font-size:12px; font-weight:500; color:#1A1A18; margin-top:10px; padding-top:10px; border-top:0.5px solid #E5E2DC; }
</style>
