import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '@/services/api'
import type { Usuario } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const usuario = ref<Usuario | null>(null)
  const token = ref<string | null>(localStorage.getItem('token'))

  const autenticado = computed(() => !!token.value)

  async function login(email: string, senha: string) {
    const { data } = await api.post('/auth/login', { email, senha })
    token.value = data.token
    usuario.value = data.usuario
    localStorage.setItem('token', data.token)
  }

  async function carregarPerfil() {
    if (!token.value) return
    try {
      const { data } = await api.get('/auth/me')
      usuario.value = data
    } catch {
      logout()
    }
  }

  function logout() {
    token.value = null
    usuario.value = null
    localStorage.removeItem('token')
  }

  return { usuario, token, autenticado, login, carregarPerfil, logout }
})
