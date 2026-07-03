<template>
  <div class="login-wrap">
    <div class="login-card">
      <img src="/logo.jpg" alt="Lala-Work" class="login-logo" />
      <h1 class="login-title">Lala-Work</h1>
      <p class="login-sub">Sistema de gestão de produção</p>

      <form @submit.prevent="entrar" class="login-form">
        <div class="campo">
          <label class="campo-label">E-mail</label>
          <input
            v-model="email"
            type="email"
            class="campo-input"
            placeholder="artesa@email.com"
            autocomplete="email"
            required
          />
        </div>

        <div class="campo">
          <label class="campo-label">Senha</label>
          <input
            v-model="senha"
            type="password"
            class="campo-input"
            placeholder="••••••••"
            autocomplete="current-password"
            required
          />
        </div>

        <div v-if="erro" class="login-erro">{{ erro }}</div>

        <button type="submit" class="login-btn" :disabled="carregando">
          {{ carregando ? 'Entrando...' : 'Entrar' }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const auth = useAuthStore()

const email = ref('')
const senha = ref('')
const erro = ref('')
const carregando = ref(false)

async function entrar() {
  erro.value = ''
  carregando.value = true
  try {
    await auth.login(email.value, senha.value)
    router.push('/')
  } catch {
    erro.value = 'E-mail ou senha incorretos'
  } finally {
    carregando.value = false
  }
}
</script>

<style scoped>
.login-wrap {
  min-height: 100dvh;
  background: #F0EDE8;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
}

.login-card {
  width: 100%;
  max-width: 380px;
  background: #FAFAF8;
  border-radius: 24px;
  border: 0.5px solid #D8D5CF;
  padding: 36px 28px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.08);
}

.login-logo {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  object-fit: cover;
  display: block;
  margin: 0 auto 12px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.10);
}

.login-title {
  font-size: 24px;
  font-weight: 600;
  text-align: center;
  color: #1A1A18;
  margin-bottom: 4px;
}

.login-sub {
  font-size: 13px;
  color: #A09D97;
  text-align: center;
  margin-bottom: 28px;
}

.login-form { display: flex; flex-direction: column; gap: 16px; }

.campo { display: flex; flex-direction: column; gap: 6px; }

.campo-label {
  font-size: 12px;
  font-weight: 500;
  color: #7A7872;
}

.campo-input {
  padding: 12px 14px;
  border-radius: 10px;
  border: 0.5px solid #D8D5CF;
  background: #F4F1EC;
  font-size: 15px;
  color: #1A1A18;
  outline: none;
  transition: border-color 0.15s;
}
.campo-input:focus { border-color: #1D9E75; background: #fff; }

.login-erro {
  background: #FCEBEB;
  border: 0.5px solid #A32D2D;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 13px;
  color: #A32D2D;
}

.login-btn {
  padding: 14px;
  border-radius: 12px;
  background: #1A1A18;
  color: #FAFAF8;
  font-size: 15px;
  font-weight: 500;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s;
  margin-top: 4px;
}
.login-btn:hover { opacity: 0.88; }
.login-btn:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
