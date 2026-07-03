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

    // Buscar IDs já existentes
    const idsNaPlanilha = rows.map((r) => String(r[COLUNAS.idPedido] || '')).filter(Boolean)
    const pedidosExistentes = await prisma.pedido.findMany({
      where: { idShopee: { in: idsNaPlanilha } },
      select: { idShopee: true },
    })
    const idsExistentes = new Set(pedidosExistentes.map((p) => p.idShopee))

    // Buscar modelos para mapeamento automático
    const modelos = await prisma.modeloCaixa.findMany({ where: { ativo: true } })

    const novos: CriarPedidoDTO[] = []
    const duplicados: string[] = []
    const semModelo: string[] = []

    rows.forEach((row) => {
      const idShopee = String(row[COLUNAS.idPedido] || '').trim()
      if (!idShopee) return

      if (idsExistentes.has(idShopee)) {
        duplicados.push(idShopee)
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
        semModelo: [...new Set(semModelo)],
      },
      novos,
      duplicados,
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao processar planilha' })
  }
})

// ── POST /importacao/confirmar — criar pedidos importados ─────
router.post('/confirmar', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { pedidos }: { pedidos: CriarPedidoDTO[] } = req.body

    if (!pedidos?.length) {
      res.status(400).json({ erro: 'Nenhum pedido para importar' })
      return
    }

    const etapasTemplate = await prisma.etapaTemplate.findMany({
      where: { templateId: 1 },
      orderBy: { ordem: 'asc' },
    })

    const resultados = { criados: 0, erros: 0, ids: [] as string[] }

    for (const dados of pedidos) {
      try {
        // Verificar duplicata (segurança extra)
        const existente = await prisma.pedido.findUnique({ where: { idShopee: dados.idShopee } })
        if (existente) { resultados.erros++; continue }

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

    res.status(201).json({
      mensagem: `${resultados.criados} pedido(s) importado(s) com sucesso`,
      ...resultados,
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao importar pedidos' })
  }
})

export default router
