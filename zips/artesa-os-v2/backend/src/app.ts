import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

import authRoutes from './routes/auth'
import pedidosRoutes from './routes/pedidos'
import etapasRoutes from './routes/etapas'
import lotesRoutes from './routes/lotes'
import insumosRoutes from './routes/insumos'
import modelosRoutes from './routes/modelos'
import dashboardRoutes from './routes/dashboard'
import importacaoRoutes from './routes/importacao'
import { errorHandler, notFound } from './middleware/errorHandler'

dotenv.config()

const app = express()

// ── Middlewares globais ───────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// ── Health check ─────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// ── Rotas ─────────────────────────────────────────────────────
app.use('/api/auth', authRoutes)
app.use('/api/pedidos', pedidosRoutes)
app.use('/api/etapas', etapasRoutes)
app.use('/api/lotes', lotesRoutes)
app.use('/api/insumos', insumosRoutes)
app.use('/api/modelos', modelosRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/importacao', importacaoRoutes)

// ── Error handlers ────────────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

export default app
