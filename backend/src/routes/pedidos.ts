import { Router, Response } from 'express'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest, CriarPedidoDTO } from '../types'

const router = Router()
router.use(authMiddleware)

// ── GET /pedidos — lista com filtros ──────────────────────────
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, etapa, busca, page = '1', limit = '20' } = req.query

    const where: Record<string, unknown> = { usuarioId: req.userId }
    const { status, busca, tema, page = '1', limit = '20' } = req.query

    if (status) where.status = status
    if (tema) {
      // Filtra por substring do nomeProduto (o tema extraído é substring do nome completo)
      where.nomeProduto = { contains: String(tema) }
    }
    if (busca) {
      where.OR = [
        { idShopee: { contains: String(busca) } },
        { nomeProduto: { contains: String(busca) } },
        { comprador: { nomeDestinatario: { contains: String(busca) } } },
        { comprador: { nomeUsuario: { contains: String(busca) } } },
      ]
    }

    const skip = (Number(page) - 1) * Number(limit)

    const [pedidos, total] = await Promise.all([
      prisma.pedido.findMany({
        where,
        include: {
          comprador: { select: { nomeUsuario: true, nomeDestinatario: true } },
          modelo: { select: { nome: true } },
          etapas: {
            orderBy: { ordem: 'asc' },
            include: { etapaTemplate: { select: { nome: true } } },
          },
        },
        orderBy: [{ prazoEnvio: 'asc' }, { criadoEm: 'desc' }],
        skip,
        take: Number(limit),
      }),
      prisma.pedido.count({ where }),
    ])

    // Filtrar por etapa atual se solicitado
    const pedidosFiltrados = etapa
      ? pedidos.filter((p) => {
          const etapaAtual = p.etapas.find(
            (e) => e.status === 'em_andamento' || e.status === 'pendente'
          )
          return etapaAtual?.etapaTemplate.nome === etapa
        })
      : pedidos

    res.json({
      pedidos: pedidosFiltrados,
      total,
      pagina: Number(page),
      totalPaginas: Math.ceil(total / Number(limit)),
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar pedidos' })
  }
})

// ── GET /pedidos/fila — agrupado por etapa ───────────────────
router.get('/fila', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const pedidos = await prisma.pedido.findMany({
      where: { usuarioId: req.userId, status: 'em_producao' },
      include: {
        comprador: { select: { nomeDestinatario: true } },
        modelo: { select: { nome: true } },
        etapas: {
          orderBy: { ordem: 'asc' },
          include: { etapaTemplate: true },
        },
      },
      orderBy: { prazoEnvio: 'asc' },
    })

    // Agrupar por etapa atual
    const fila: Record<string, unknown[]> = {}

    pedidos.forEach((pedido) => {
      const etapaAtual =
        pedido.etapas.find((e) => e.status === 'em_andamento') ||
        pedido.etapas.find((e) => e.status === 'pendente')

      const nomeEtapa = etapaAtual?.etapaTemplate.nome || 'Sem etapa'

      if (!fila[nomeEtapa]) fila[nomeEtapa] = []
      fila[nomeEtapa].push({
        ...pedido,
        etapaAtualInfo: etapaAtual,
      })
    })

    res.json(fila)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar fila de produção' })
  }
})

// ── GET /pedidos/home — dados para a home ───────────────────
router.get('/home', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    const amanha = new Date(hoje)
    amanha.setDate(amanha.getDate() + 2)

    const pedidosAtivos = await prisma.pedido.findMany({
      where: { usuarioId: req.userId, status: 'em_producao' },
      include: {
        etapas: {
          orderBy: { ordem: 'asc' },
          include: { etapaTemplate: true },
        },
        comprador: { select: { nomeDestinatario: true } },
        modelo: { select: { nome: true } },
      },
      orderBy: { prazoEnvio: 'asc' },
    })

    // Pedidos com prazo urgente (hoje ou amanhã)
    const urgentes = pedidosAtivos.filter(
      (p) => p.prazoEnvio && p.prazoEnvio <= amanha
    )

    // Agrupar por etapa para encontrar o maior lote pronto
    const etapaContagem: Record<string, { pedidos: typeof pedidosAtivos; etapaIds: number[] }> = {}

    pedidosAtivos.forEach((pedido) => {
      const etapaConcluida = pedido.etapas.find((e) => e.status === 'concluida')
      const proximaEtapa = pedido.etapas.find((e) => e.status === 'pendente')

      if (etapaConcluida && proximaEtapa) {
        const nome = proximaEtapa.etapaTemplate.nome
        if (!etapaContagem[nome]) etapaContagem[nome] = { pedidos: [], etapaIds: [] }
        etapaContagem[nome].pedidos.push(pedido)
        etapaContagem[nome].etapaIds.push(proximaEtapa.id)
      }
    })

    // Encontrar maior lote
    let maiorLote = { etapa: '', count: 0, pedidos: [] as typeof pedidosAtivos, etapaIds: [] as number[] }
    Object.entries(etapaContagem).forEach(([etapa, dados]) => {
      if (dados.pedidos.length > maiorLote.count) {
        maiorLote = { etapa, count: dados.pedidos.length, pedidos: dados.pedidos, etapaIds: dados.etapaIds }
      }
    })

    // Em andamento agora
    const emAndamento: Record<string, number> = {}
    pedidosAtivos.forEach((pedido) => {
      const etapaAtual = pedido.etapas.find((e) => e.status === 'em_andamento')
      if (etapaAtual) {
        const nome = etapaAtual.etapaTemplate.nome
        emAndamento[nome] = (emAndamento[nome] || 0) + 1
      }
    })

    // Despachados hoje
    const despachados = await prisma.pedido.count({
      where: {
        usuarioId: req.userId,
        status: 'despachado',
        despachado_em: { gte: hoje },
      },
    })

    const totalAtivos = pedidosAtivos.length

    res.json({
      progresso: { despachados, total: despachados + totalAtivos },
      urgentes: urgentes.map((p) => ({
        id: p.id,
        idShopee: p.idShopee,
        nomeProduto: p.nomeProduto,
        quantidade: p.quantidade,
        prazoEnvio: p.prazoEnvio,
        nomeDestinatario: p.comprador?.nomeDestinatario,
        etapaAtual: p.etapas.find((e) => e.status === 'em_andamento' || e.status === 'pendente')
          ?.etapaTemplate.nome,
      })),
      sugestaoLote: maiorLote.count > 0
        ? {
            etapa: maiorLote.etapa,
            quantidade: maiorLote.count,
            etapaIds: maiorLote.etapaIds,
            pedidos: maiorLote.pedidos.map((p) => ({
              idShopee: p.idShopee,
              nomeProduto: p.nomeProduto,
            })),
          }
        : null,
      emAndamento,
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar dados da home' })
  }
})

// ── GET /pedidos/temas — temas únicos dos pedidos ativos ─────
router.get('/temas', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const pedidos = await prisma.pedido.findMany({
      where: { usuarioId: req.userId, status: 'em_producao' },
      select: { nomeProduto: true },
      distinct: ['nomeProduto'],
      orderBy: { nomeProduto: 'asc' },
    })
    res.json(pedidos.map(p => p.nomeProduto))
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar temas' })
  }
})

// ── GET /pedidos/:id ─────────────────────────────────────────
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const pedido = await prisma.pedido.findFirst({
      where: { id: Number(req.params.id), usuarioId: req.userId },
      include: {
        comprador: true,
        modelo: { include: { insumosModelo: { include: { insumo: true } } } },
        etapas: {
          orderBy: { ordem: 'asc' },
          include: { etapaTemplate: true, fotos: true },
        },
      },
    })

    if (!pedido) {
      res.status(404).json({ erro: 'Pedido não encontrado' })
      return
    }

    res.json(pedido)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar pedido' })
  }
})

// ── POST /pedidos — criar pedido manual ──────────────────────
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const dados: CriarPedidoDTO = req.body

    if (!dados.idShopee || !dados.nomeProduto || !dados.quantidade) {
      res.status(400).json({ erro: 'ID do pedido, nome do produto e quantidade são obrigatórios' })
      return
    }

    // Verificar duplicata
    const existente = await prisma.pedido.findUnique({ where: { idShopee: dados.idShopee } })
    if (existente) {
      res.status(409).json({ erro: 'Pedido com este ID já existe', pedidoId: existente.id })
      return
    }

    // Buscar ou criar comprador
    let compradorId: number | undefined
    if (dados.comprador?.nomeUsuario) {
      const comprador = await prisma.comprador.upsert({
        where: { id: 0 },
        create: dados.comprador,
        update: dados.comprador,
      })
      compradorId = comprador.id
    }

    // Buscar etapas do template
    const etapasTemplate = await prisma.etapaTemplate.findMany({
      where: { templateId: 1 },
      orderBy: { ordem: 'asc' },
    })

    // Criar pedido com etapas
    const pedido = await prisma.pedido.create({
      data: {
        idShopee: dados.idShopee,
        nomeProduto: dados.nomeProduto,
        quantidade: dados.quantidade,
        usuarioId: req.userId!,
        compradorId,
        modeloId: dados.modeloId,
        precoPago: dados.precoPago,
        prazoEnvio: dados.prazoEnvio ? new Date(dados.prazoEnvio) : undefined,
        observacaoComprador: dados.observacaoComprador,
        nota: dados.nota,
        etapaAtualOrdem: 1,
        etapas: {
          create: etapasTemplate.map((e) => ({
            etapaTemplateId: e.id,
            ordem: e.ordem,
            status: 'pendente',
          })),
        },
      },
      include: { etapas: { include: { etapaTemplate: true } } },
    })

    res.status(201).json(pedido)
  } catch {
    res.status(500).json({ erro: 'Erro ao criar pedido' })
  }
})

// ── PATCH /pedidos/:id/cancelar ──────────────────────────────
router.patch('/:id/cancelar', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const pedido = await prisma.pedido.findFirst({
      where: { id: Number(req.params.id), usuarioId: req.userId },
    })

    if (!pedido) { res.status(404).json({ erro: 'Pedido não encontrado' }); return }
    if (pedido.status === 'despachado') {
      res.status(400).json({ erro: 'Pedido já despachado não pode ser cancelado' }); return
    }

    await prisma.pedido.update({
      where: { id: Number(req.params.id) },
      data: { status: 'cancelado', cancelado_em: new Date() },
    })

    res.json({ mensagem: 'Pedido cancelado com sucesso' })
  } catch {
    res.status(500).json({ erro: 'Erro ao cancelar pedido' })
  }
})

// ── PATCH /pedidos/:id/despachar ─────────────────────────────
router.patch('/:id/despachar', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { codigoRastreio } = req.body

    const pedido = await prisma.pedido.findFirst({
      where: { id: Number(req.params.id), usuarioId: req.userId },
      include: { etapas: true },
    })

    if (!pedido) { res.status(404).json({ erro: 'Pedido não encontrado' }); return }

    const todasConcluidas = pedido.etapas.every((e) => e.status === 'concluida')
    if (!todasConcluidas) {
      res.status(400).json({ erro: 'Todas as etapas precisam estar concluídas antes do despacho' })
      return
    }

    await prisma.pedido.update({
      where: { id: Number(req.params.id) },
      data: { status: 'despachado', despachado_em: new Date(), codigoRastreio },
    })

    res.json({ mensagem: 'Pedido despachado com sucesso' })
  } catch {
    res.status(500).json({ erro: 'Erro ao despachar pedido' })
  }
})


// ── DELETE /pedidos/cancelados — limpar todos cancelados ─────
router.delete('/cancelados', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Buscar IDs dos pedidos cancelados do usuário
    const cancelados = await prisma.pedido.findMany({
      where: { usuarioId: req.userId, status: 'cancelado' },
      select: { id: true },
    })

    if (!cancelados.length) {
      res.json({ mensagem: 'Nenhum pedido cancelado encontrado', removidos: 0 })
      return
    }

    const ids = cancelados.map(p => p.id)

    // Deletar em cascata (etapas e fotos são deletadas via onDelete: Cascade no schema)
    await prisma.pedido.deleteMany({
      where: { id: { in: ids }, usuarioId: req.userId, status: 'cancelado' },
    })

    res.json({ mensagem: `${ids.length} pedido(s) cancelado(s) removido(s)`, removidos: ids.length })
  } catch {
    res.status(500).json({ erro: 'Erro ao remover pedidos cancelados' })
  }
})

export default router
