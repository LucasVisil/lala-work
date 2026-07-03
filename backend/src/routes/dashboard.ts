import { Router, Response } from 'express'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest } from '../types'

const router = Router()
router.use(authMiddleware)

// ── GET /dashboard — métricas completas ──────────────────────
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { mes, ano } = req.query
    const agora = new Date()
    const mesAtual = mes ? Number(mes) : agora.getMonth() + 1
    const anoAtual = ano ? Number(ano) : agora.getFullYear()

    const dataInicio = new Date(anoAtual, mesAtual - 1, 1)
    const dataFim = new Date(anoAtual, mesAtual, 0, 23, 59, 59)

    // ── Pedidos do mês ──────────────────────────────────────
    const pedidosMes = await prisma.pedido.findMany({
      where: {
        usuarioId: req.userId,
        status: { in: ['despachado', 'em_producao'] },
        criadoEm: { gte: dataInicio, lte: dataFim },
      },
      include: {
        etapas: { include: { etapaTemplate: true } },
        modelo: true,
      },
    })

    const despachados = pedidosMes.filter((p) => p.status === 'despachado')

    // ── Faturamento e lucro ─────────────────────────────────
    const faturamentoBruto = despachados.reduce(
      (sum, p) => sum + Number(p.precoPago || 0),
      0
    )

    const totalUnidades = despachados.reduce((sum, p) => sum + p.quantidade, 0)

    // ── % no prazo ──────────────────────────────────────────
    const noPrazo = despachados.filter(
      (p) => p.prazoEnvio && p.despachado_em && p.despachado_em <= p.prazoEnvio
    ).length
    const percentualNoPrazo =
      despachados.length > 0 ? Math.round((noPrazo / despachados.length) * 100) : 100

    // ── Tendência 6 meses ───────────────────────────────────
    const tendencia = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(anoAtual, mesAtual - 1 - i, 1)
      const ate = new Date(anoAtual, mesAtual - i, 0, 23, 59, 59)

      const pedidosPeriodo = await prisma.pedido.findMany({
        where: {
          usuarioId: req.userId,
          status: 'despachado',
          despachado_em: { gte: d, lte: ate },
        },
        select: { precoPago: true, quantidade: true },
      })

      tendencia.push({
        mes: d.toLocaleString('pt-BR', { month: 'short' }),
        ano: d.getFullYear(),
        pedidos: pedidosPeriodo.length,
        faturamento: pedidosPeriodo.reduce((s, p) => s + Number(p.precoPago || 0), 0),
        unidades: pedidosPeriodo.reduce((s, p) => s + p.quantidade, 0),
      })
    }

    // ── Pedidos mais trabalhosos ─────────────────────────────
    const maisTrabalhosos = pedidosMes
      .filter((p) => p.status === 'despachado')
      .map((p) => {
        const totalCorrecoes = p.etapas.reduce((sum, e) => sum + e.correcoes, 0)
        const tempoTotal =
          p.etapas[0]?.iniciadaEm && p.despachado_em
            ? Math.round(
                (p.despachado_em.getTime() - p.etapas[0].iniciadaEm.getTime()) / (1000 * 60 * 60)
              )
            : null

        return {
          idShopee: p.idShopee,
          nomeProduto: p.nomeProduto,
          quantidade: p.quantidade,
          totalCorrecoes,
          tempoTotalHoras: tempoTotal,
          trabalhoPorUnidade: tempoTotal ? tempoTotal / p.quantidade : null,
        }
      })
      .sort((a, b) => b.totalCorrecoes - a.totalCorrecoes || (b.tempoTotalHoras || 0) - (a.tempoTotalHoras || 0))
      .slice(0, 5)

    // ── Gargalos por etapa ───────────────────────────────────
    const etapasStats: Record<string, { totalTempo: number; count: number; correcoes: number }> = {}

    pedidosMes.forEach((p) => {
      p.etapas.forEach((e) => {
        if (e.iniciadaEm && e.concluidaEm) {
          const nome = e.etapaTemplate.nome
          if (!etapasStats[nome]) etapasStats[nome] = { totalTempo: 0, count: 0, correcoes: 0 }
          etapasStats[nome].totalTempo +=
            (e.concluidaEm.getTime() - e.iniciadaEm.getTime()) / (1000 * 60)
          etapasStats[nome].count++
          etapasStats[nome].correcoes += e.correcoes
        }
      })
    })

    const gargalos = Object.entries(etapasStats)
      .map(([etapa, stats]) => ({
        etapa,
        tempoMedioMinutos: stats.count > 0 ? Math.round(stats.totalTempo / stats.count) : 0,
        totalCorrecoes: stats.correcoes,
        taxaCorrecao: stats.count > 0 ? Math.round((stats.correcoes / stats.count) * 100) : 0,
      }))
      .sort((a, b) => b.tempoMedioMinutos - a.tempoMedioMinutos)

    // ── Rentabilidade por modelo ─────────────────────────────
    const porModelo: Record<string, {
      nome: string; pedidos: number; faturamento: number; unidades: number; correcoes: number
    }> = {}

    despachados.forEach((p) => {
      const nomeModelo = p.modelo?.nome || 'Sem modelo'
      if (!porModelo[nomeModelo]) {
        porModelo[nomeModelo] = { nome: nomeModelo, pedidos: 0, faturamento: 0, unidades: 0, correcoes: 0 }
      }
      porModelo[nomeModelo].pedidos++
      porModelo[nomeModelo].faturamento += Number(p.precoPago || 0)
      porModelo[nomeModelo].unidades += p.quantidade
      porModelo[nomeModelo].correcoes += p.etapas.reduce((s, e) => s + e.correcoes, 0)
    })

    res.json({
      periodo: { mes: mesAtual, ano: anoAtual },
      resumo: {
        pedidosDespachados: despachados.length,
        pedidosEmProducao: pedidosMes.filter((p) => p.status === 'em_producao').length,
        faturamentoBruto: Math.round(faturamentoBruto * 100) / 100,
        totalUnidades,
        ticketMedio: despachados.length > 0 ? Math.round((faturamentoBruto / despachados.length) * 100) / 100 : 0,
        percentualNoPrazo,
      },
      tendencia,
      maisTrabalhosos,
      gargalos,
      porModelo: Object.values(porModelo),
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ erro: 'Erro ao gerar dashboard' })
  }
})

export default router
