import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seed...')

  // ── Template de profissão ───────────────────────────────────
  const template = await prisma.templateProfissao.upsert({
    where: { id: 1 },
    update: {},
    create: {
      nome: 'Artesã de caixas de festa',
      descricao: 'Produção de caixinhas personalizadas para festas, vendidas via Shopee',
    },
  })
  console.log('✅ Template criado:', template.nome)

  // ── Etapas do template ──────────────────────────────────────
  const etapas = [
    { nome: 'Arte',          ordem: 1, descricao: 'Criação e personalização da arte' },
    { nome: 'Impressão',     ordem: 2, descricao: 'Impressão nas impressoras' },
    { nome: 'Corte e Vinco', ordem: 3, descricao: 'Corte e vinco das peças' },
    { nome: 'Cordões',       ordem: 4, descricao: 'Separação e colocação dos cordões' },
    { nome: 'Conferência',   ordem: 5, descricao: 'Checklist: nome, quantidade e tema' },
    { nome: 'Embalagem',     ordem: 6, descricao: 'Montagem e fechamento da caixa' },
    { nome: 'Etiqueta',      ordem: 7, descricao: 'Colagem da etiqueta Shopee' },
    { nome: 'Despacho',      ordem: 8, descricao: 'Envio ao ponto de coleta Shopee' },
  ]

  for (const etapa of etapas) {
    await prisma.etapaTemplate.upsert({
      where: { id: etapa.ordem },
      update: { nome: etapa.nome, descricao: etapa.descricao },
      create: { ...etapa, templateId: template.id },
    })
  }
  console.log('✅ 8 etapas criadas')

  // ── Usuário padrão ──────────────────────────────────────────
  const senhaHash = await bcrypt.hash('artesa123', 10)
  const usuario = await prisma.usuario.upsert({
    where: { email: 'artesa@email.com' },
    update: {},
    create: {
      nome: 'Artesã',
      email: 'artesa@email.com',
      senha: senhaHash,
    },
  })
  console.log('✅ Usuário criado:', usuario.email)

  // ── Insumos base ────────────────────────────────────────────
  const insumos = [
    { nome: 'Folha A4 branca',           unidade: 'folha',    modeloGestao: 'por_unidade', consumoPorUnidade: 1,    consumoPorPedido: null, estoqueAtual: 500, estoqueMinimo: 100, antecedenciaAvisoDias: null },
    { nome: 'Cordão para alça',           unidade: 'unidade',  modeloGestao: 'por_unidade', consumoPorUnidade: 2,    consumoPorPedido: null, estoqueAtual: 400, estoqueMinimo: 50,  antecedenciaAvisoDias: null },
    { nome: 'Embalagem plástica de envio',unidade: 'unidade',  modeloGestao: 'por_pedido',  consumoPorUnidade: null, consumoPorPedido: 1,    estoqueAtual: 50,  estoqueMinimo: 20,  antecedenciaAvisoDias: null },
    { nome: 'Plástico bolha',             unidade: 'rolo',     modeloGestao: 'por_ciclo',   consumoPorUnidade: null, consumoPorPedido: null, estoqueAtual: 2,   estoqueMinimo: 1,   antecedenciaAvisoDias: 3    },
    { nome: 'Placa de papelão',           unidade: 'unidade',  modeloGestao: 'por_pedido',  consumoPorUnidade: null, consumoPorPedido: 2,    estoqueAtual: 60,  estoqueMinimo: 20,  antecedenciaAvisoDias: null },
    { nome: 'Tinta impressora (cartucho)',unidade: 'cartucho', modeloGestao: 'por_ciclo',   consumoPorUnidade: null, consumoPorPedido: null, estoqueAtual: 2,   estoqueMinimo: 1,   antecedenciaAvisoDias: 2    },
  ]

  for (const insumo of insumos) {
    const existente = await prisma.insumo.findFirst({ where: { nome: insumo.nome } })
    if (!existente) {
      await prisma.insumo.create({ data: insumo })
    }
  }
  console.log('✅ 6 insumos cadastrados')

  // ── Modelo de caixa exemplo ─────────────────────────────────
  const modeloExistente = await prisma.modeloCaixa.findFirst({ where: { nome: 'Caixinha Padrão P' } })
  if (!modeloExistente) {
    await prisma.modeloCaixa.create({
      data: {
        nome: 'Caixinha Padrão P',
        templateId: template.id,
        nomesShopee: ['Caixinha P', 'Kit Caixinha Pequena'],
        precoSugerido: 8.50,
      },
    })
  }
  console.log('✅ Modelo de caixa criado')

  console.log('\n🎉 Seed concluído com sucesso!')
  console.log('📧 Login: artesa@email.com')
  console.log('🔑 Senha: artesa123')
}

main()
  .catch((e) => { console.error('❌ Erro no seed:', e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
