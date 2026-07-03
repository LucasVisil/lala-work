import { Request, Response, NextFunction } from 'express'

export interface AppError extends Error {
  statusCode?: number
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err.statusCode || 500
  const message = err.message || 'Erro interno do servidor'

  if (process.env.NODE_ENV === 'development') {
    console.error('❌ Erro:', err)
  }

  res.status(statusCode).json({
    erro: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  })
}

export const notFound = (_req: Request, res: Response): void => {
  res.status(404).json({ erro: 'Rota não encontrada' })
}

export const createError = (message: string, statusCode: number): AppError => {
  const error: AppError = new Error(message)
  error.statusCode = statusCode
  return error
}
