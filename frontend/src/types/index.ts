// ─────────────────────────────────────────────
// TIPOS DO FRONTEND — Artesã OS
// ─────────────────────────────────────────────

export interface Usuario {
  id: number
  nome: string
  email: string
}

export type StatusPedido = 'em_producao' | 'despachado' | 'cancelado'
export type StatusEtapa = 'pendente' | 'em_andamento' | 'concluida'

export interface EtapaTemplate {
  id: number
  nome: string
  ordem: number
}

export interface EtapaDoPedido {
  id: number
  ordem: number
  status: StatusEtapa
  iniciadaEm: string | null
  concluidaEm: string | null
  correcoes: number
  observacao: string | null
  etapaTemplate: EtapaTemplate
  loteId: number | null
}

export interface Comprador {
  id: number
  nomeUsuario: string
  nomeDestinatario: string | null
  telefone: string | null
  cpf: string | null
  endereco: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  cep: string | null
}

export interface ModeloCaixa {
  id: number
  nome: string
  precoSugerido: number
  nomesShopee: string[]
}

export interface Pedido {
  id: number
  idShopee: string
  nomeProduto: string
  nomeVariacao: string | null
  quantidade: number
  precoPago: number | null
  prazoEnvio: string | null
  observacaoComprador: string | null
  nota: string | null
  status: StatusPedido
  etapaAtualOrdem: number | null
  despachado_em: string | null
  criadoEm: string
  comprador: Comprador | null
  modelo: ModeloCaixa | null
  etapas: EtapaDoPedido[]
}

export interface PedidoResumo {
  id: number
  idShopee: string
  nomeProduto: string
  nomeVariacao: string | null
  quantidade: number
  nota: string | null
  observacaoComprador: string | null
  prazoEnvio: string | null
  status: StatusPedido
  comprador: { nomeUsuario: string; nomeDestinatario: string | null } | null
  modelo: { nome: string } | null
  etapas: EtapaDoPedido[]
}

export interface Insumo {
  id: number
  nome: string
  unidade: string
  modeloGestao: 'por_unidade' | 'por_pedido' | 'por_ciclo'
  estoqueAtual: number
  estoqueMinimo: number
  antecedenciaAvisoDias: number | null
  alertaAtivo: boolean
  previsao: {
    diasRestantes: number | null
    confianca: string
    cicloMedio: number | null
  }
}

export interface DadosHome {
  progresso: { despachados: number; total: number }
  urgentes: {
    id: number
    idShopee: string
    nomeProduto: string
    quantidade: number
    prazoEnvio: string | null
    nomeDestinatario: string | null
    etapaAtual: string | null
  }[]
  sugestaoLote: {
    etapa: string
    quantidade: number
    etapaIds: number[]
    pedidos: { idShopee: string; nomeProduto: string }[]
  } | null
  emAndamento: Record<string, number>
}

export interface DashboardData {
  periodo: { mes: number; ano: number }
  resumo: {
    pedidosDespachados: number
    pedidosEmProducao: number
    faturamentoBruto: number
    totalUnidades: number
    ticketMedio: number
    percentualNoPrazo: number
  }
  tendencia: {
    mes: string
    ano: number
    pedidos: number
    faturamento: number
    unidades: number
  }[]
  gargalos: {
    etapa: string
    tempoMedioMinutos: number
    totalCorrecoes: number
    taxaCorrecao: number
  }[]
  porModelo: {
    nome: string
    pedidos: number
    faturamento: number
    unidades: number
    correcoes: number
  }[]
}
