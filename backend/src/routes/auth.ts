import { Router, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import rateLimit from 'express-rate-limit'
import prisma from '../config/database'
import { authMiddleware } from '../middleware/auth'
import { AuthRequest } from '../types'

const router = Router()

// ── Rate limiter: máximo 5 tentativas de login a cada 15 minutos por IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,        // janela de 15 minutos
  max: 5,                            // máximo de 5 tentativas
  skipSuccessfulRequests: true,      // só conta tentativas com ERRO (login certo não penaliza)
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    erro: 'Muitas tentativas de login. Aguarde 15 minutos e tente novamente.',
    bloqueadoPor: '15 minutos',
  },
  handler: (_req, res, _next, options) => {
    res.status(429).json(options.message)
  },
})

// ── POST /auth/login ─────────────────────────────
router.post('/login', loginLimiter, async (req: Request, res: Response): Promise<void> => {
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
      { expiresIn: 60 * 60 * 24 * 7 } // 7 dias em segundos
    )

    res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
    })
  } catch {
    res.status(500).json({ erro: 'Erro ao realizar login' })
  }
})

// ── GET /auth/me ─────────────────────────────────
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

// ── PUT /auth/senha — trocar senha ───────────────
router.put('/senha', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { senhaAtual, novaSenha, confirmarSenha } = req.body

    if (!senhaAtual || !novaSenha || !confirmarSenha) {
      res.status(400).json({ erro: 'Todos os campos são obrigatórios' })
      return
    }

    if (novaSenha !== confirmarSenha) {
      res.status(400).json({ erro: 'A nova senha e a confirmação não coincidem' })
      return
    }

    if (novaSenha.length < 6) {
      res.status(400).json({ erro: 'A nova senha deve ter pelo menos 6 caracteres' })
      return
    }

    if (novaSenha === senhaAtual) {
      res.status(400).json({ erro: 'A nova senha não pode ser igual à senha atual' })
      return
    }

    const usuario = await prisma.usuario.findUnique({ where: { id: req.userId } })
    if (!usuario) {
      res.status(404).json({ erro: 'Usuário não encontrado' })
      return
    }

    const senhaCorreta = await bcrypt.compare(senhaAtual, usuario.senha)
    if (!senhaCorreta) {
      res.status(401).json({ erro: 'Senha atual incorreta' })
      return
    }

    const novoHash = await bcrypt.hash(novaSenha, 10)
    await prisma.usuario.update({
      where: { id: req.userId },
      data: { senha: novoHash },
    })

    res.json({ mensagem: 'Senha alterada com sucesso' })
  } catch {
    res.status(500).json({ erro: 'Erro ao alterar senha' })
  }
})

// ── PUT /auth/perfil — atualizar nome ────────────
router.put('/perfil', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { nome } = req.body

    if (!nome?.trim()) {
      res.status(400).json({ erro: 'Nome é obrigatório' })
      return
    }

    const usuario = await prisma.usuario.update({
      where: { id: req.userId },
      data: { nome: nome.trim() },
      select: { id: true, nome: true, email: true },
    })

    res.json(usuario)
  } catch {
    res.status(500).json({ erro: 'Erro ao atualizar perfil' })
  }
})

export default router
