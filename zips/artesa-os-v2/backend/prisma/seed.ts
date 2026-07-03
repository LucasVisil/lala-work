import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seed do banco de dados...')

  // ─── Template de profissão ───
  const template = await prisma.templatProfissao.upsert({
    where: { id: 1 },
    update: {},
    create: {
      nome: 'Artesã de caixas de festa',
      descricao: 'Produção de caixinhas personalizadas para festas, vendidas via Shopee',
    },
  })

  // ─── Etapas do template (em ordem) ───
  const etapasData = [
    { nome: 'Arte',           ordem: 1, descricao: 'Criação e personalização da arte com nome, tema e idade' },
    { nome: 'Impressão',      ordem: 2, descricao: 'Impressão das artes nas impressoras' },
    { nome: 'Corte e Vinco',  ordem: 3, descricao: 'Corte das peças impressas e vinco para dobras' },
    { nome: 'Cordões',        ordem: 4, descricao: 'Separação e colocação dos cordões nas alças' },
    { nome: 'Conferência',    ordem: 5, descricao: 'Checklist: nome, quantidade e tema conferidos' },
    { nome: 'Embalagem',      ordem: 6, descricao: 'Montagem e fechamento da caixa' },
    { nome: 'Etiqueta',       ordem: 7, descricao: 'Colagem da etiqueta Shopee na embalagem' },
    { nome: 'Despacho',       ordem: 8, descricao: 'Bipagem e envio ao ponto de coleta Shopee' },
  ]

  for (const etapa of etapasData) {
    await prisma.etapaTemplate.upsert({
      where: { id: etapa.ordem },
      update: {},
      create: { ...etapa, templateId: template.id },
    })
  }

  // ─── Usuário padrão ───
  const senhaHash = await bcrypt.hash('artesa123', 10)
  await prisma.usuario.upsert({
    where: { email: 'artesa@email.com' },
    update: {},
    create: {
      nome: 'Artesã',
      email: 'artesa@email.com',
      senha: senhaHash,
    },
  })

  // ─── Insumos base ───
  const insumosData = [
    {
      nome: 'Folha A4 branca',
      unidade: 'folha',
      modeloGestao: 'por_unidade',
      consumoPorUnidade: 1,
      consumoPorPedido: null,
      estoqueAtual: 500,
      estoqueMinimo: 100,
      antecedenciaAvisoDias: null,
    },
    {
      nome: 'Cordão para alça',
      unidade: 'unidade',
      modeloGestao: 'por_unidade',
      consumoPorUnidade: 2,
      consumoPorPedido: null,
      estoqueAtual: 400,
      estoqueMinimo: 50,
      antecedenciaAvisoDias: null,
    },
    {
      nome: 'Embalagem plástica de envio',
      unidade: 'unidade',
      modeloGestao: 'por_pedido',
      consumoPorUnidade: null,
      consumoPorPedido: 1,
      estoqueAtual: 50,
      estoqueMinimo: 20,
      antecedenciaAvisoDias: null,
    },
    {
      nome: 'Plástico bolha',
      unidade: 'rolo',
      modeloGestao: 'por_ciclo',
      consumoPorUnidade: null,
      consumoPorPedido: null,
      estoqueAtual: 2,
      estoqueMinimo: 1,
      antecedenciaAvisoDias: 3,
    },
    {
      nome: 'Placa de papelão',
      unidade: 'unidade',
      modeloGestao: 'por_pedido',
      consumoPorUnidade: null,
      consumoPorPedido: 2,
      estoqueAtual: 60,
      estoqueMinimo: 20,
      antecedenciaAvisoDias: null,
    },
    {
      nome: 'Tinta impressora (cartucho)',
      unidade: 'cartucho',
      modeloGestao: 'por_ciclo',
      consumoPorUnidade: null,
      consumoPorPedido: null,
      estoqueAtual: 2,
      estoqueMinimo: 1,
      antecedenciaAvisoDias: 2,
    },
  ]

  for (const insumo of insumosData) {
    await prisma.insumo.upsert({
      where: { id: insumosData.indexOf(insumo) + 1 },
      update: {},
      create: insumo,
    })
  }

  console.log('✅ Seed concluído!')
  console.log('📧 Login: artesa@email.com')
  console.log('🔑 Senha: artesa123')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
