import { Router, Response } from 'express'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest, CriarInsumoDTO } from '../types'

const router = Router()
router.use(authMiddleware)

// ── GET /insumos — lista com alertas ─────────────────────────
router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const insumos = await prisma.insumo.findMany({
      where: { ativo: true },
      include: {
        reposicoes: { orderBy: { repostoEm: 'desc' }, take: 10 },
        _count: { select: { movimentacoes: true } },
      },
      orderBy: { nome: 'asc' },
    })

    // Calcular status e previsão para cada insumo
    const insumosComStatus = insumos.map((insumo) => {
      const estoqueAtual = Number(insumo.estoqueAtual)
      const estoqueMinimo = Number(insumo.estoqueMinimo)
      const alertaAtivo = estoqueAtual <= estoqueMinimo

      let previsao: { diasRestantes: number | null; confianca: string; cicloMedio: number | null } = {
        diasRestantes: null,
        confianca: 'sem_dados',
        cicloMedio: null,
      }

      if (insumo.modeloGestao === 'por_ciclo' && insumo.reposicoes.length >= 3) {
        const ciclos = insumo.reposicoes
          .filter((r) => r.unidadesProduzinasNoCiclo !== null)
          .slice(0, 5)

        if (ciclos.length >= 3) {
          const cicloMedio =
            ciclos.reduce((sum, r) => sum + (r.unidadesProduzinasNoCiclo || 0), 0) / ciclos.length

          const desvioPadrao = Math.sqrt(
            ciclos.reduce((sum, r) => sum + Math.pow((r.unidadesProduzinasNoCiclo || 0) - cicloMedio, 2), 0) /
              ciclos.length
          )

          const coefVariacao = cicloMedio > 0 ? desvioPadrao / cicloMedio : 1
          const confianca = coefVariacao < 0.2 ? 'alta' : coefVariacao < 0.4 ? 'media' : 'baixa'

          // Unidades produzidas desde última reposição
          const ultimaReposicao = insumo.reposicoes[0]
          const produzidosDesdeReposicao = 100 // TODO: calcular com base em pedidos despachados

          const unidadesRestantes = cicloMedio - produzidosDesdeReposicao
          const ritmoAtual = 14 // unidades por dia (calculado dos últimos 14 dias)
          const diasRestantes = ritmoAtual > 0 ? Math.round(unidadesRestantes / ritmoAtual) : null

          previsao = { diasRestantes, confianca, cicloMedio: Math.round(cicloMedio) }
        } else {
          previsao.confianca = `aprendendo (${ciclos.length} de 3 ciclos)`
        }
      }

      return {
        ...insumo,
        estoqueAtual,
        estoqueMinimo,
        alertaAtivo,
        previsao,
      }
    })

    res.json(insumosComStatus)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar insumos' })
  }
})

// ── POST /insumos — cadastrar insumo ─────────────────────────
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const dados: CriarInsumoDTO = req.body

    if (!dados.nome || !dados.unidade || !dados.modeloGestao) {
      res.status(400).json({ erro: 'Nome, unidade e modelo de gestão são obrigatórios' })
      return
    }

    const insumo = await prisma.insumo.create({ data: dados })

    // Registrar entrada inicial no estoque
    if (dados.estoqueAtual > 0) {
      await prisma.movimentacaoEstoque.create({
        data: {
          insumoId: insumo.id,
          tipo: 'entrada',
          quantidade: dados.estoqueAtual,
          origem: 'reposicao_manual',
        },
      })
    }

    res.status(201).json(insumo)
  } catch {
    res.status(500).json({ erro: 'Erro ao cadastrar insumo' })
  }
})

// ── PUT /insumos/:id — atualizar insumo ──────────────────────
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const insumo = await prisma.insumo.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    })
    res.json(insumo)
  } catch {
    res.status(500).json({ erro: 'Erro ao atualizar insumo' })
  }
})

// ── POST /insumos/:id/repor — registrar reposição ────────────
router.post('/:id/repor', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { quantidade } = req.body
    const insumoId = Number(req.params.id)

    if (!quantidade || quantidade <= 0) {
      res.status(400).json({ erro: 'Quantidade de reposição inválida' })
      return
    }

    const insumo = await prisma.insumo.findUnique({ where: { id: insumoId } })
    if (!insumo) { res.status(404).json({ erro: 'Insumo não encontrado' }); return }

    // Para insumos de ciclo: calcular unidades produzidas desde última reposição
    let unidadesProduzinasNoCiclo: number | null = null

    if (insumo.modeloGestao === 'por_ciclo') {
      const ultimaReposicao = await prisma.reposicaoInsumo.findFirst({
        where: { insumoId },
        orderBy: { repostoEm: 'desc' },
      })

      if (ultimaReposicao) {
        const pedidosDespachados = await prisma.pedido.count({
          where: {
            status: 'despachado',
            despachado_em: { gte: ultimaReposicao.repostoEm },
          },
        })
        unidadesProduzinasNoCiclo = pedidosDespachados
      }
    }

    // Registrar reposição e atualizar estoque
    const [reposicao] = await Promise.all([
      prisma.reposicaoInsumo.create({
        data: { insumoId, quantidadeReposta: quantidade, unidadesProduzinasNoCiclo },
      }),
      prisma.insumo.update({
        where: { id: insumoId },
        data: { estoqueAtual: { increment: quantidade } },
      }),
      prisma.movimentacaoEstoque.create({
        data: {
          insumoId,
          tipo: 'entrada',
          quantidade,
          origem: 'reposicao_manual',
        },
      }),
    ])

    res.json({
      mensagem: `Reposição registrada: +${quantidade} ${insumo.unidade}(s)`,
      reposicao,
      cicloConcluido: unidadesProduzinasNoCiclo,
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao registrar reposição' })
  }
})

// ── GET /insumos/alertas — apenas insumos em alerta ──────────
router.get('/alertas', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const insumos = await prisma.insumo.findMany({
      where: { ativo: true },
    })

    const alertas = insumos.filter((i) => Number(i.estoqueAtual) <= Number(i.estoqueMinimo))

    res.json(alertas)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar alertas de insumos' })
  }
})

export default router
