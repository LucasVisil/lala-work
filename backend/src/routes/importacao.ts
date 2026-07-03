import { Router, Response } from 'express'
import multer from 'multer'
import * as XLSX from 'xlsx'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest, CriarPedidoDTO } from '../types'

const router = Router()
router.use(authMiddleware)

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

// Colunas relevantes da planilha Shopee
const COLUNAS = {
  idPedido: 'ID do pedido',
  nomeProduto: 'Nome do Produto',
  nomeVariacao: 'Nome da variação',
  quantidade: 'Quantidade',
  precoPago: 'Preço acordado',
  prazoEnvio: 'Data prevista de envio',
  nomeUsuario: 'Nome de usuário (comprador)',
  nomeDestinatario: 'Nome do destinatário',
  telefone: 'Telefone',
  cpf: 'CPF do Comprador',
  endereco: 'Endereço de entrega',
  bairro: 'Bairro',
  cidade: 'Cidade',
  uf: 'UF',
  cep: 'CEP',
  observacao: 'Observação do comprador',
  nota: 'Nota',
}

// ── POST /importacao/preview — validar planilha ───────────────
router.post('/preview', upload.single('planilha'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ erro: 'Nenhum arquivo enviado' })
      return
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json(sheet) as Record<string, unknown>[]

    if (!rows.length) {
      res.status(400).json({ erro: 'Planilha vazia ou formato inválido' })
      return
    }

    // Buscar IDs já existentes — separar ativos (com/sem variação) de cancelados
    const idsNaPlanilha = rows.map((r) => String(r[COLUNAS.idPedido] || '')).filter(Boolean)
    const pedidosExistentes = await prisma.pedido.findMany({
      where: { idShopee: { in: idsNaPlanilha } },
      select: { idShopee: true, status: true, nomeVariacao: true },
    })
    // Ativos SEM nomeVariacao → atualizar variação
    const idsSemVariacao = new Map(
      pedidosExistentes
        .filter(p => p.status !== 'cancelado' && !p.nomeVariacao)
        .map(p => [p.idShopee, true])
    )
    // Ativos COM nomeVariacao → duplicados normais (ignorar)
    const idsAtivos = new Set(
      pedidosExistentes
        .filter(p => p.status !== 'cancelado' && p.nomeVariacao)
        .map(p => p.idShopee)
    )
    const idsCancelados = new Set(
      pedidosExistentes.filter(p => p.status === 'cancelado').map(p => p.idShopee)
    )

    // Buscar modelos para mapeamento automático
    const modelos = await prisma.modeloCaixa.findMany({ where: { ativo: true } })

    const novos: CriarPedidoDTO[] = []
    const duplicados: string[] = []
    const aReativar: string[] = []
    const atualizarVariacao: { idShopee: string; nomeVariacao: string }[] = []
    const semModelo: string[] = []

    rows.forEach((row) => {
      const idShopee = String(row[COLUNAS.idPedido] || '').trim()
      if (!idShopee) return

      // Pedido ativo sem variação → atualizar variação silenciosamente
      if (idsSemVariacao.has(idShopee)) {
        const variacao = row[COLUNAS.nomeVariacao] ? String(row[COLUNAS.nomeVariacao]) : ''
        if (variacao) atualizarVariacao.push({ idShopee, nomeVariacao: variacao })
        else duplicados.push(idShopee)
        return
      }

      if (idsAtivos.has(idShopee)) {
        duplicados.push(idShopee)
        return
      }
      
      // Se estava cancelado, marca para reativar (não cria novo)
      if (idsCancelados.has(idShopee)) {
        aReativar.push(idShopee)
        return
      }

      const nomeProduto = String(row[COLUNAS.nomeProduto] || '')

      // Tentar mapear para modelo interno via nomesShopee
      let modeloId: number | undefined
      for (const modelo of modelos) {
        if (modelo.nomesShopee) {
          const nomes = modelo.nomesShopee as string[]
          if (nomes.some((n) => nomeProduto.toLowerCase().includes(n.toLowerCase()))) {
            modeloId = modelo.id
            break
          }
        }
      }

      if (!modeloId) semModelo.push(nomeProduto)

      const prazoRaw = row[COLUNAS.prazoEnvio]
      const prazoEnvio = prazoRaw instanceof Date
        ? prazoRaw.toISOString()
        : prazoRaw ? String(prazoRaw) : undefined

      novos.push({
        idShopee,
        nomeProduto,
        nomeVariacao: row[COLUNAS.nomeVariacao] ? String(row[COLUNAS.nomeVariacao]) : undefined,
        quantidade: Number(row[COLUNAS.quantidade] || 1),
        modeloId,
        precoPago: Number(row[COLUNAS.precoPago] || 0) || undefined,
        prazoEnvio,
        observacaoComprador: String(row[COLUNAS.observacao] || '') || undefined,
        nota: String(row[COLUNAS.nota] || '') || undefined,
        comprador: {
          nomeUsuario: String(row[COLUNAS.nomeUsuario] || ''),
          nomeDestinatario: String(row[COLUNAS.nomeDestinatario] || '') || undefined,
          telefone: String(row[COLUNAS.telefone] || '') || undefined,
          cpf: String(row[COLUNAS.cpf] || '') || undefined,
          endereco: String(row[COLUNAS.endereco] || '') || undefined,
          bairro: String(row[COLUNAS.bairro] || '') || undefined,
          cidade: String(row[COLUNAS.cidade] || '') || undefined,
          uf: String(row[COLUNAS.uf] || '') || undefined,
          cep: String(row[COLUNAS.cep] || '') || undefined,
        },
      })
    })

    res.json({
      resumo: {
        total: rows.length,
        novos: novos.length,
        duplicados: duplicados.length,
        aReativar: aReativar.length,
        atualizarVariacao: atualizarVariacao.length,
        semModelo: [...new Set(semModelo)],
      },
      novos,
      duplicados,
      aReativar,
      atualizarVariacao,
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao processar planilha' })
  }
})

// ── POST /importacao/confirmar — criar pedidos importados ─────
router.post('/confirmar', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      pedidos,
      aReativar = [],
      atualizarVariacao = [],
    }: {
      pedidos: CriarPedidoDTO[]
      aReativar: string[]
      atualizarVariacao: { idShopee: string; nomeVariacao: string }[]
    } = req.body

    const etapasTemplate = await prisma.etapaTemplate.findMany({
      where: { templateId: 1 },
      orderBy: { ordem: 'asc' },
    })

    const resultados = { criados: 0, reativados: 0, variacaoAtualizada: 0, erros: 0, ids: [] as string[] }

    // ── Atualizar nomeVariacao em pedidos existentes sem variação ──
    for (const { idShopee, nomeVariacao } of atualizarVariacao) {
      try {
        await prisma.pedido.update({
          where: { idShopee },
          data: { nomeVariacao },
        })
        resultados.variacaoAtualizada++
      } catch { resultados.erros++ }
    }

    // ── Reativar pedidos cancelados ──────────────────────────
    for (const idShopee of aReativar) {
      try {
        const pedido = await prisma.pedido.findUnique({
          where: { idShopee },
          include: { etapas: true },
        })
        if (!pedido || pedido.status !== 'cancelado') continue

        // Resetar status e etapas
        await prisma.pedido.update({
          where: { idShopee },
          data: { status: 'em_producao', cancelado_em: null, etapaAtualOrdem: 1 },
        })
        await prisma.etapaDoPedido.updateMany({
          where: { pedidoId: pedido.id },
          data: { status: 'pendente', iniciadaEm: null, concluidaEm: null, correcoes: 0 },
        })

        resultados.reativados++
        resultados.ids.push(idShopee)
      } catch { resultados.erros++ }
    }

    if (!pedidos?.length && !aReativar?.length) {
      res.status(400).json({ erro: 'Nenhum pedido para importar ou reativar' })
      return
    }

    for (const dados of pedidos) {
      try {
        // Verificar duplicata (segurança extra)
        const existente = await prisma.pedido.findUnique({ where: { idShopee: dados.idShopee } })
        if (existente && existente.status !== 'cancelado') { resultados.erros++; continue }

        // Upsert do comprador
        let compradorId: number | undefined
        if (dados.comprador?.nomeUsuario) {
          const comp = await prisma.comprador.create({ data: dados.comprador })
          compradorId = comp.id
        }

        await prisma.pedido.create({
          data: {
            idShopee: dados.idShopee,
            nomeProduto: dados.nomeProduto,
            nomeVariacao: dados.nomeVariacao,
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
        })

        resultados.criados++
        resultados.ids.push(dados.idShopee)
      } catch {
        resultados.erros++
      }
    }

    const msgs = []
    if (resultados.criados > 0) msgs.push(`${resultados.criados} novo(s) pedido(s) criado(s)`)
    if (resultados.reativados > 0) msgs.push(`${resultados.reativados} pedido(s) cancelado(s) reativado(s)`)
    if (resultados.variacaoAtualizada > 0) msgs.push(`${resultados.variacaoAtualizada} pedido(s) atualizados com variação`)

    res.status(201).json({
      mensagem: msgs.join(' e ') || 'Nenhuma alteração',
      ...resultados,
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao importar pedidos' })
  }
})

export default router
