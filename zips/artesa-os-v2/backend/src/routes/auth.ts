import { Router, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest } from '../types'

const router = Router()

// POST /auth/login
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, senha } = req.body

    if (!email || !senha) {
      res.status(400).json({ erro: 'Email e senha são obrigatórios' })
      return
    }

    const usuario = await prisma.usuario.findUnique({ where: { email } })

    if (!usuario || !usuario.ativo) {
      res.status(401).json({ erro: 'Credenciais inválidas' })
      return
    }

    const senhaCorreta = await bcrypt.compare(senha, usuario.senha)
    if (!senhaCorreta) {
      res.status(401).json({ erro: 'Credenciais inválidas' })
      return
    }

    const token = jwt.sign(
      { userId: usuario.id, email: usuario.email },
      process.env.JWT_SECRET!,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    )

    res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
    })
  } catch (error) {
    res.status(500).json({ erro: 'Erro ao realizar login' })
  }
})

// GET /auth/me
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.userId },
      select: { id: true, nome: true, email: true, criadoEm: true },
    })

    if (!usuario) {
      res.status(404).json({ erro: 'Usuário não encontrado' })
      return
    }

    res.json(usuario)
  } catch {
    res.status(500).json({ erro: 'Erro ao buscar perfil' })
  }
})

export default router
