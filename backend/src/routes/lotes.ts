import { Router, Response } from 'express'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest, CriarLoteDTO } from '../types'

const router = Router()
router.use(authMiddleware)

// ── POST /lotes — criar e iniciar lote ───────────────────────
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { tipoEtapa, etapasIds }: CriarLoteDTO = req.body

    if (!tipoEtapa || !etapasIds?.length) {
      res.status(400).json({ erro: 'Tipo de etapa e IDs das etapas são obrigatórios' })
      return
    }

    const lote = await prisma.lote.create({
      data: {
        usuarioId: req.userId!,
        tipoEtapa,
        status: 'em_andamento',
      },
    })

    // Associar etapas ao lote e marcá-las como em_andamento
    await prisma.etapaDoPedido.updateMany({
      where: {
        id: { in: etapasIds },
        status: 'pendente',
      },
      data: {
        loteId: lote.id,
        status: 'em_andamento',
        iniciadaEm: new Date(),
      },
    })

    // Atualizar etapa atual dos pedidos afetados
    const etapas = await prisma.etapaDoPedido.findMany({
      where: { id: { in: etapasIds } },
    })

    for (const etapa of etapas) {
      await prisma.pedido.update({
        where: { id: etapa.pedidoId },
        data: { etapaAtualOrdem: etapa.ordem },
      })
    }

    const loteCompleto = await prisma.lote.findUnique({
      where: { id: lote.id },
      include: {
        etapas: {
          include: {
            pedido: {
              select: { idShopee: true, nomeProduto: true, quantidade: true },
            },
            etapaTemplate: true,
          },
        },
      },
    })

    res.status(201).json(loteCompleto)
  } catch {
    res.status(500).json({ erro: 'Erro ao criar lote' })
  }
})

// ── POST /lotes/:id/concluir — concluir lote inteiro ─────────
router.post('/:id/concluir', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const lote = await prisma.lote.findFirst({
      where: { id: Number(req.params.id), usuarioId: req.userId },
      include: { etapas: { include: { pedido: true } } },
    })

    if (!lote) { res.status(404).json({ erro: 'Lote não encontrado' }); return }
    if (lote.status === 'concluido') {
      res.status(400).json({ erro: 'Lote já foi concluído' }); return
    }

    const agora = new Date()

    // Concluir todas as etapas do lote
    await prisma.etapaDoPedido.updateMany({
      where: { loteId: lote.id, status: 'em_andamento' },
      data: { status: 'concluida', concluidaEm: agora },
    })

    // Avançar ponteiro de cada pedido
    for (const etapa of lote.etapas) {
      const proximaEtapa = await prisma.etapaDoPedido.findFirst({
        where: { pedidoId: etapa.pedidoId, ordem: etapa.ordem + 1 },
      })
      if (proximaEtapa) {
        await prisma.pedido.update({
          where: { id: etapa.pedidoId },
          data: { etapaAtualOrdem: proximaEtapa.ordem },
        })
      }
    }

    // Fechar o lote
    await prisma.lote.update({
      where: { id: lote.id },
      data: { status: 'concluido', concluidoEm: agora },
    })

    res.json({ mensagem: `Lote concluído — ${lote.etapas.length} pedidos avançados` })
  } catch {
    res.status(500).json({ erro: 'Erro ao concluir lote' })
  }
})

// ── GET /lotes — histórico de lotes ─────────────────────────
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const lotes = await prisma.lote.findMany({
      where: { usuarioId: req.userId },
      include: {
        _count: { select: { etapas: true } },
      },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    })

    res.json(lotes)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar lotes' })
  }
})

export default router
