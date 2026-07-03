import { Router, Response } from 'express'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest, CriarModeloDTO } from '../types'

const router = Router()
router.use(authMiddleware)

router.get('/', async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const modelos = await prisma.modeloCaixa.findMany({
      where: { ativo: true },
      include: { insumosModelo: { include: { insumo: true } } },
      orderBy: { nome: 'asc' },
    })
    res.json(modelos)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar modelos' })
  }
})

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const modelo = await prisma.modeloCaixa.findUnique({
      where: { id: Number(req.params.id) },
      include: { insumosModelo: { include: { insumo: true } } },
    })
    if (!modelo) { res.status(404).json({ erro: 'Modelo não encontrado' }); return }
    res.json(modelo)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar modelo' })
  }
})

router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const dados: CriarModeloDTO = req.body

    const modelo = await prisma.modeloCaixa.create({
      data: {
        nome: dados.nome,
        templateId: dados.templateId,
        nomesShopee: dados.nomesShopee || [],
        precoSugerido: dados.precoSugerido,
        insumosModelo: dados.insumos
          ? { create: dados.insumos }
          : undefined,
      },
      include: { insumosModelo: { include: { insumo: true } } },
    })

    res.status(201).json(modelo)
  } catch {
    res.status(500).json({ erro: 'Erro ao criar modelo' })
  }
})

router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { insumos, ...dados } = req.body

    const modelo = await prisma.modeloCaixa.update({
      where: { id: Number(req.params.id) },
      data: dados,
      include: { insumosModelo: { include: { insumo: true } } },
    })
    res.json(modelo)
  } catch {
    res.status(500).json({ erro: 'Erro ao atualizar modelo' })
  }
})

router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await prisma.modeloCaixa.update({
      where: { id: Number(req.params.id) },
      data: { ativo: false },
    })
    res.json({ mensagem: 'Modelo desativado' })
  } catch {
    res.status(500).json({ erro: 'Erro ao desativar modelo' })
  }
})

export default router
