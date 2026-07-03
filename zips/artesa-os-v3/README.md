# Artesã OS — Sistema de Gestão de Produção

Sistema operacional para artesãs de caixas de festa. Gerencia pedidos, produção em lotes, insumos e analytics.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Backend | Node.js + TypeScript + Express |
| ORM | Prisma |
| Banco | MySQL |
| Frontend | Vue 3 + TypeScript + Vite |
| Deploy Backend | Railway |
| Deploy Frontend | Netlify |

---

## Rodando localmente

### Pré-requisitos
- Node.js 18+
- MySQL rodando localmente (ou use Railway)

### 1. Backend

```bash
cd backend

# Instalar dependências
npm install

# Configurar variáveis de ambiente
cp .env.example .env
# Editar .env com sua DATABASE_URL e JWT_SECRET

# Gerar o client do Prisma
npm run db:generate

# Criar tabelas no banco
npm run db:migrate

# Popular com dados iniciais
npm run db:seed

# Rodar em desenvolvimento
npm run dev
```

O servidor sobe em `http://localhost:3000`

### 2. Frontend

```bash
cd frontend

# Instalar dependências
npm install

# Rodar em desenvolvimento
npm run dev
```

O frontend sobe em `http://localhost:5173`

---

## Deploy

### Railway (Backend + MySQL)

1. Criar conta em [railway.app](https://railway.app)
2. Novo projeto → "Deploy from GitHub"
3. Selecionar o repositório, pasta `backend`
4. Railway detecta Node.js automaticamente
5. Adicionar plugin MySQL no projeto
6. Nas variáveis de ambiente do Railway, adicionar:
   - `DATABASE_URL` (gerada automaticamente pelo plugin MySQL)
   - `JWT_SECRET` (gere com `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`)
   - `FRONTEND_URL` (URL do Netlify após deploy)
   - `NODE_ENV=production`
7. No painel do Railway, rodar via terminal:
   ```bash
   npm run db:deploy
   npm run db:seed
   ```

### Netlify (Frontend)

1. Criar conta em [netlify.com](https://netlify.com)
2. "Add new site" → "Import from GitHub"
3. Selecionar repositório, pasta `frontend`
4. Build command: `npm run build`
5. Publish directory: `dist`
6. Variáveis de ambiente:
   - `VITE_API_URL` = URL do Railway (ex: `https://seu-app.railway.app/api`)
7. Deploy!

---

## Credenciais padrão (após seed)

```
Email: artesa@email.com
Senha: artesa123
```

**Troque a senha após o primeiro login.**

---

## Rotas da API

### Auth
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Perfil do usuário |

### Pedidos
| Método | Rota | Descrição |
|---|---|---|
| GET | /api/pedidos | Listar pedidos |
| GET | /api/pedidos/home | Dados da home (prioridades) |
| GET | /api/pedidos/fila | Fila agrupada por etapa |
| GET | /api/pedidos/:id | Detalhe do pedido |
| POST | /api/pedidos | Criar pedido manual |
| PATCH | /api/pedidos/:id/cancelar | Cancelar pedido |
| PATCH | /api/pedidos/:id/despachar | Despachar pedido |

### Etapas
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/etapas/:id/iniciar | Iniciar etapa |
| POST | /api/etapas/:id/concluir | Concluir etapa |
| POST | /api/etapas/:id/corrigir | Corrigir (volta etapa anterior) |

### Lotes
| Método | Rota | Descrição |
|---|---|---|
| GET | /api/lotes | Histórico de lotes |
| POST | /api/lotes | Criar lote |
| POST | /api/lotes/:id/concluir | Concluir lote inteiro |

### Insumos
| Método | Rota | Descrição |
|---|---|---|
| GET | /api/insumos | Listar insumos com alertas |
| GET | /api/insumos/alertas | Apenas insumos em alerta |
| POST | /api/insumos | Cadastrar insumo |
| PUT | /api/insumos/:id | Atualizar insumo |
| POST | /api/insumos/:id/repor | Registrar reposição |

### Dashboard
| Método | Rota | Descrição |
|---|---|---|
| GET | /api/dashboard?mes=6&ano=2026 | Métricas completas |

### Importação
| Método | Rota | Descrição |
|---|---|---|
| POST | /api/importacao/preview | Pré-visualizar planilha Shopee |
| POST | /api/importacao/confirmar | Confirmar importação |

---

## Estrutura do projeto

```
artesa-os/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma    ← esquema do banco de dados
│   │   └── seed.ts          ← dados iniciais
│   └── src/
│       ├── config/          ← conexão com banco
│       ├── middleware/       ← auth + erros
│       ├── routes/          ← todas as rotas da API
│       ├── types/           ← tipos TypeScript
│       ├── app.ts           ← configuração Express
│       └── server.ts        ← entrada do servidor
└── frontend/
    └── src/
        ├── pages/           ← telas da aplicação
        ├── stores/          ← estado global (Pinia)
        ├── services/        ← chamadas à API
        ├── router/          ← rotas Vue
        └── types/           ← tipos TypeScript
```
