import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/Login.vue'),
      meta: { publica: true },
    },
    {
      path: '/',
      name: 'home',
      component: () => import('@/pages/Home.vue'),
    },
    {
      path: '/fila',
      name: 'fila',
      component: () => import('@/pages/FilaProducao.vue'),
    },
    {
      path: '/pedidos',
      name: 'pedidos',
      component: () => import('@/pages/Pedidos.vue'),
    },
    {
      path: '/pedidos/novo',
      name: 'novo-pedido',
      component: () => import('@/pages/NovoPedido.vue'),
    },
    {
      path: '/pedidos/:id',
      name: 'pedido-detalhe',
      component: () => import('@/pages/PedidoDetalhe.vue'),
    },
    {
      path: '/despacho',
      name: 'despacho',
      component: () => import('@/pages/Despacho.vue'),
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('@/pages/Dashboard.vue'),
    },
    {
      path: '/insumos',
      name: 'insumos',
      component: () => import('@/pages/Insumos.vue'),
    },
    {
      path: '/modelos',
      name: 'modelos',
      component: () => import('@/pages/Modelos.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})

router.beforeEach((to) => {
  const token = localStorage.getItem('token')
  if (!to.meta.publica && !token) return '/login'
  if (to.path === '/login' && token) return '/'
})

export default router
