// ─────────────────────────────────────────────
// TIPOS DO SISTEMA — Artesã OS
// ─────────────────────────────────────────────

export interface JwtPayload {
  userId: number
  email: string
}

// ── Pedido ──────────────────────────────────

export type StatusPedido = 'em_producao' | 'despachado' | 'cancelado'

export interface CriarPedidoDTO {
  idShopee: string
  nomeProduto: string
  nomeVariacao?: string
  quantidade: number
  modeloId?: number
  precoPago?: number
  prazoEnvio?: string
  observacaoComprador?: string
  nota?: string
  comprador?: {
    nomeUsuario: string
    nomeDestinatario?: string
    telefone?: string
    cpf?: string
    endereco?: string
    bairro?: string
    cidade?: string
    uf?: string
    cep?: string
  }
}

export interface ImportarPlanilhaDTO {
  pedidos: CriarPedidoDTO[]
}

// ── Etapa ────────────────────────────────────

export type StatusEtapa = 'pendente' | 'em_andamento' | 'concluida'

export interface AvancarEtapaDTO {
  observacao?: string
}

// ── Lote ─────────────────────────────────────

export interface CriarLoteDTO {
  tipoEtapa: string
  etapasIds: number[]   // IDs das EtapaDoPedido a incluir no lote
}

// ── Insumo ───────────────────────────────────

export type ModeloGestaoInsumo = 'por_unidade' | 'por_pedido' | 'por_ciclo'

export interface CriarInsumoDTO {
  nome: string
  unidade: string
  modeloGestao: ModeloGestaoInsumo
  consumoPorUnidade?: number
  consumoPorPedido?: number
  estoqueAtual: number
  estoqueMinimo: number
  antecedenciaAvisoDias?: number
}

export interface ReporInsumoDTO {
  quantidade: number
}

// ── Modelo de Caixa ──────────────────────────

export interface CriarModeloDTO {
  nome: string
  templateId: number
  nomesShopee?: string[]
  precoSugerido: number
  insumos?: {
    insumoId: number
    quantidadePorUnidade: number
    quantidadePorPedido: number
  }[]
}

// ── Dashboard ────────────────────────────────

export interface FiltroDashboard {
  dataInicio?: string
  dataFim?: string
  mes?: number
  ano?: number
}

// ── Request tipado ───────────────────────────

import { Request } from 'express'

export interface AuthRequest extends Request {
  userId?: number
  userEmail?: string
}
