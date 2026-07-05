import { Router, Response } from 'express'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest } from '../types'

const router = Router()
router.use(authMiddleware)

// ── POST /etapas/:id/iniciar ─────────────────────────────────
router.post('/:id/iniciar', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const etapa = await prisma.etapaDoPedido.findFirst({
      where: { id: Number(req.params.id) },
      include: { pedido: true },
    })

    if (!etapa || etapa.pedido.usuarioId !== req.userId) {
      res.status(404).json({ erro: 'Etapa não encontrada' })
      return
    }
    if (etapa.status !== 'pendente') {
      res.status(400).json({ erro: `Etapa já está ${etapa.status}` })
      return
    }

    const etapaAtualizada = await prisma.etapaDoPedido.update({
      where: { id: etapa.id },
      data: { status: 'em_andamento', iniciadaEm: new Date() },
      include: { etapaTemplate: true },
    })

    // Atualizar etapa atual do pedido
    await prisma.pedido.update({
      where: { id: etapa.pedidoId },
      data: { etapaAtualOrdem: etapa.ordem },
    })

    res.json(etapaAtualizada)
  } catch {
    res.status(500).json({ erro: 'Erro ao iniciar etapa' })
  }
})

// ── POST /etapas/:id/concluir ────────────────────────────────
router.post('/:id/concluir', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { observacao } = req.body

    const etapa = await prisma.etapaDoPedido.findFirst({
      where: { id: Number(req.params.id) },
      include: {
        pedido: { include: { modelo: { include: { insumosModelo: { include: { insumo: true } } } } } },
        etapaTemplate: true,
      },
    })

    if (!etapa || etapa.pedido.usuarioId !== req.userId) {
      res.status(404).json({ erro: 'Etapa não encontrada' })
      return
    }
    if (etapa.status === 'concluida') {
      res.status(400).json({ erro: 'Etapa já foi concluída' })
      return
    }
    // Conferência DEVE ser iniciada individualmente (checklist obrigatório)
    if (etapa.status === 'pendente' && etapa.etapaTemplate.nome === 'Conferência') {
      res.status(400).json({ erro: 'A etapa de Conferência precisa ser iniciada antes de ser concluída' })
      return
    }

    // Se pendente e não é Conferência: auto-inicia (registra início e conclusão juntos)
    const agora = new Date()
    const dadosUpdate: Record<string, unknown> = {
      status: 'concluida',
      concluidaEm: agora,
      observacao,
    }
    if (etapa.status === 'pendente') {
      dadosUpdate.iniciadaEm = agora
    }

    // Concluir a etapa
    const etapaAtualizada = await prisma.etapaDoPedido.update({
      where: { id: etapa.id },
      data: dadosUpdate,
      include: { etapaTemplate: true },
    })

    // Deduzir insumos automaticamente baseado na etapa
    await deduzirInsumos(etapa, req.userId!)

    // Avançar ponteiro do pedido
    const proximaEtapa = await prisma.etapaDoPedido.findFirst({
      where: { pedidoId: etapa.pedidoId, ordem: etapa.ordem + 1 },
    })

    if (proximaEtapa) {
      await prisma.pedido.update({
        where: { id: etapa.pedidoId },
        data: { etapaAtualOrdem: proximaEtapa.ordem },
      })
    }

    // ── Auto-despacho: se for a última etapa (Despacho), marca pedido como despachado
    const todasEtapas = await prisma.etapaDoPedido.findMany({
      where: { pedidoId: etapa.pedidoId },
      orderBy: { ordem: 'desc' },
    })
    const ultimaEtapa = todasEtapas[0]
    const todasConcluidas = todasEtapas.every(e => e.status === 'concluida' || e.id === etapa.id)

    if (etapa.id === ultimaEtapa.id && todasConcluidas) {
      await prisma.pedido.update({
        where: { id: etapa.pedidoId },
        data: { status: 'despachado', despachado_em: new Date() },
      })
    }

    res.json(etapaAtualizada)
  } catch {
    res.status(500).json({ erro: 'Erro ao concluir etapa' })
  }
})

// ── POST /etapas/:id/corrigir ────────────────────────────────
router.post('/:id/corrigir', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const etapa = await prisma.etapaDoPedido.findFirst({
      where: { id: Number(req.params.id) },
      include: { pedido: true },
    })

    if (!etapa || etapa.pedido.usuarioId !== req.userId) {
      res.status(404).json({ erro: 'Etapa não encontrada' })
      return
    }

    // Voltar etapa atual para pendente e incrementar correções
    await prisma.etapaDoPedido.update({
      where: { id: etapa.id },
      data: {
        status: 'pendente',
        iniciadaEm: null,
        concluidaEm: null,
        correcoes: { increment: 1 },
      },
    })

    // Voltar etapa anterior ao estado em_andamento
    const etapaAnterior = await prisma.etapaDoPedido.findFirst({
      where: { pedidoId: etapa.pedidoId, ordem: etapa.ordem - 1 },
    })

    if (etapaAnterior) {
      await prisma.etapaDoPedido.update({
        where: { id: etapaAnterior.id },
        data: { status: 'em_andamento', concluidaEm: null },
      })
      await prisma.pedido.update({
        where: { id: etapa.pedidoId },
        data: { etapaAtualOrdem: etapaAnterior.ordem },
      })
    }

    res.json({ mensagem: 'Etapa corrigida — voltou para a etapa anterior' })
  } catch {
    res.status(500).json({ erro: 'Erro ao corrigir etapa' })
  }
})

// ── Dedução automática de insumos ────────────────────────────
async function deduzirInsumos(
  etapa: {
    pedidoId: number
    ordem: number
    pedido: {
      quantidade: number
      modeloId: number | null
      modelo: {
        insumosModelo: {
          insumoId: number
          quantidadePorUnidade: number | { toNumber(): number }
          quantidadePorPedido: number | { toNumber(): number }
          insumo: { modeloGestao: string }
        }[]
      } | null
    }
  },
  _userId: number
): Promise<void> {
  if (!etapa.pedido.modelo) return

  const insumos = etapa.pedido.modelo.insumosModelo

  for (const im of insumos) {
    if (im.insumo.modeloGestao === 'por_ciclo') continue

    let quantidadeDeduzir = 0

    if (im.insumo.modeloGestao === 'por_unidade') {
      const qpu = typeof im.quantidadePorUnidade === 'object'
        ? im.quantidadePorUnidade.toNumber()
        : im.quantidadePorUnidade
      quantidadeDeduzir = qpu * etapa.pedido.quantidade
    } else if (im.insumo.modeloGestao === 'por_pedido') {
      quantidadeDeduzir = typeof im.quantidadePorPedido === 'object'
        ? im.quantidadePorPedido.toNumber()
        : im.quantidadePorPedido
    }

    if (quantidadeDeduzir > 0) {
      await prisma.insumo.update({
        where: { id: im.insumoId },
        data: { estoqueAtual: { decrement: quantidadeDeduzir } },
      })

      await prisma.movimentacaoEstoque.create({
        data: {
          insumoId: im.insumoId,
          pedidoId: etapa.pedidoId,
          tipo: 'saida',
          quantidade: quantidadeDeduzir,
          origem: 'conclusao_etapa',
        },
      })
    }
  }
}

export default router
