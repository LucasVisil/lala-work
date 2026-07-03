<template>
  <div class="page">
    <h1 class="page-title">Configurações</h1>

    <!-- Perfil -->
    <div class="secao-label">PERFIL</div>
    <div class="card">
      <div class="perfil-info">
        <div class="perfil-avatar">{{ inicialNome }}</div>
        <div>
          <div class="perfil-nome">{{ auth.usuario?.nome }}</div>
          <div class="perfil-email">{{ auth.usuario?.email }}</div>
        </div>
      </div>

      <div class="campo-grupo" style="margin-top:16px">
        <label class="campo-label">Nome de exibição</label>
        <input v-model="formPerfil.nome" class="campo-input" placeholder="Seu nome" />
      </div>
      <button class="btn btn--ghost" :disabled="salvandoPerfil" @click="salvarPerfil">
        {{ salvandoPerfil ? 'Salvando...' : 'Atualizar nome' }}
      </button>
      <div v-if="msgPerfil" :class="['msg', msgPerfil.tipo === 'ok' ? 'msg--ok' : 'msg--erro']">
        {{ msgPerfil.texto }}
      </div>
    </div>

    <!-- Troca de senha -->
    <div class="secao-label">SEGURANÇA</div>
    <div class="card">
      <div class="secao-desc">
        Altere sua senha periodicamente para manter o sistema seguro.
        A senha deve ter pelo menos 6 caracteres.
      </div>

      <div class="campo-grupo">
        <label class="campo-label">Senha atual</label>
        <div class="input-senha">
          <input
            v-model="formSenha.atual"
            :type="verSenha.atual ? 'text' : 'password'"
            class="campo-input"
            placeholder="••••••••"
            autocomplete="current-password"
          />
          <button class="btn-ver" @click="verSenha.atual = !verSenha.atual">
            {{ verSenha.atual ? '🙈' : '👁' }}
          </button>
        </div>
      </div>

      <div class="campo-grupo">
        <label class="campo-label">Nova senha</label>
        <div class="input-senha">
          <input
            v-model="formSenha.nova"
            :type="verSenha.nova ? 'text' : 'password'"
            class="campo-input"
            placeholder="••••••••"
            autocomplete="new-password"
          />
          <button class="btn-ver" @click="verSenha.nova = !verSenha.nova">
            {{ verSenha.nova ? '🙈' : '👁' }}
          </button>
        </div>
        <!-- Indicador de força -->
        <div v-if="formSenha.nova" class="forca-wrap">
          <div class="forca-barra">
            <div class="forca-fill" :style="{ width: forcaSenha.pct + '%', background: forcaSenha.cor }"></div>
          </div>
          <span class="forca-label" :style="{ color: forcaSenha.cor }">{{ forcaSenha.label }}</span>
        </div>
      </div>

      <div class="campo-grupo">
        <label class="campo-label">Confirmar nova senha</label>
        <div class="input-senha">
          <input
            v-model="formSenha.confirmar"
            :type="verSenha.confirmar ? 'text' : 'password'"
            class="campo-input"
            :class="{ 'campo-input--erro': formSenha.confirmar && formSenha.nova !== formSenha.confirmar }"
            placeholder="••••••••"
            autocomplete="new-password"
          />
          <button class="btn-ver" @click="verSenha.confirmar = !verSenha.confirmar">
            {{ verSenha.confirmar ? '🙈' : '👁' }}
          </button>
        </div>
        <span
          v-if="formSenha.confirmar && formSenha.nova !== formSenha.confirmar"
          class="campo-erro"
        >As senhas não coincidem</span>
      </div>

      <button
        class="btn btn--teal"
        :disabled="salvandoSenha || !podeSalvarSenha"
        @click="trocarSenha"
      >
        {{ salvandoSenha ? 'Alterando...' : 'Alterar senha' }}
      </button>

      <div v-if="msgSenha" :class="['msg', msgSenha.tipo === 'ok' ? 'msg--ok' : 'msg--erro']">
        {{ msgSenha.texto }}
      </div>
    </div>

    <!-- Sobre o sistema -->
    <div class="secao-label">SOBRE</div>
    <div class="card card-sobre">
      <div class="sobre-logo">
        <img src="/logo.jpg" alt="Lala-Work" class="sobre-img" />
      </div>
      <div class="sobre-nome">Lala-Work</div>
      <div class="sobre-desc">Sistema de Gestão de Produção</div>
      <div class="sobre-versao">Versão 1.0</div>
    </div>

    <!-- Sair -->
    <button class="btn btn--ghost btn-sair" @click="sair">↩ Sair do sistema</button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import api from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()

// ── Perfil ────────────────────────────────────────
const formPerfil = ref({ nome: '' })
const salvandoPerfil = ref(false)
const msgPerfil = ref<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

const inicialNome = computed(() => {
  const nome = auth.usuario?.nome || 'U'
  return nome.charAt(0).toUpperCase()
})

async function salvarPerfil() {
  if (!formPerfil.value.nome.trim()) return
  salvandoPerfil.value = true
  msgPerfil.value = null
  try {
    const { data } = await api.put('/auth/perfil', { nome: formPerfil.value.nome })
    if (auth.usuario) auth.usuario.nome = data.nome
    msgPerfil.value = { tipo: 'ok', texto: '✓ Nome atualizado com sucesso' }
  } catch {
    msgPerfil.value = { tipo: 'erro', texto: 'Erro ao atualizar nome' }
  } finally {
    salvandoPerfil.value = false
    setTimeout(() => { msgPerfil.value = null }, 3000)
  }
}

// ── Senha ─────────────────────────────────────────
const formSenha = ref({ atual: '', nova: '', confirmar: '' })
const verSenha = ref({ atual: false, nova: false, confirmar: false })
const salvandoSenha = ref(false)
const msgSenha = ref<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

const forcaSenha = computed(() => {
  const s = formSenha.value.nova
  if (!s) return { pct: 0, cor: '#D8D5CF', label: '' }
  let score = 0
  if (s.length >= 6) score++
  if (s.length >= 10) score++
  if (/[A-Z]/.test(s)) score++
  if (/[0-9]/.test(s)) score++
  if (/[^A-Za-z0-9]/.test(s)) score++
  const map = [
    { pct: 20, cor: '#A32D2D', label: 'Muito fraca' },
    { pct: 40, cor: '#E87C3E', label: 'Fraca' },
    { pct: 60, cor: '#BA7517', label: 'Razoável' },
    { pct: 80, cor: '#1D9E75', label: 'Boa' },
    { pct: 100, cor: '#0F6E56', label: 'Forte' },
  ]
  return map[Math.min(score, 4)]
})

const podeSalvarSenha = computed(() =>
  formSenha.value.atual &&
  formSenha.value.nova.length >= 6 &&
  formSenha.value.nova === formSenha.value.confirmar
)

async function trocarSenha() {
  if (!podeSalvarSenha.value) return
  salvandoSenha.value = true
  msgSenha.value = null
  try {
    await api.put('/auth/senha', {
      senhaAtual: formSenha.value.atual,
      novaSenha: formSenha.value.nova,
      confirmarSenha: formSenha.value.confirmar,
    })
    msgSenha.value = { tipo: 'ok', texto: '✓ Senha alterada com sucesso! Faça login novamente.' }
    formSenha.value = { atual: '', nova: '', confirmar: '' }
    // Desloga após 2 segundos para forçar novo login com nova senha
    setTimeout(() => {
      auth.logout()
      router.push('/login')
    }, 2000)
  } catch (err: unknown) {
    const e = err as { response?: { data?: { erro?: string } } }
    msgSenha.value = {
      tipo: 'erro',
      texto: e.response?.data?.erro || 'Erro ao alterar senha',
    }
  } finally {
    salvandoSenha.value = false
  }
}

function sair() {
  auth.logout()
  router.push('/login')
}

onMounted(() => {
  formPerfil.value.nome = auth.usuario?.nome || ''
})
</script>

<style scoped>
.secao-label { font-size:10px; font-weight:600; color:#A09D97; letter-spacing:.08em; margin-bottom:8px; }
.secao-desc { font-size:13px; color:#7A7872; margin-bottom:16px; line-height:1.5; }

.perfil-info { display:flex; align-items:center; gap:14px; margin-bottom:4px; }
.perfil-avatar {
  width:48px; height:48px; border-radius:50%;
  background:#1A1A18; color:#FAFAF8;
  display:flex; align-items:center; justify-content:center;
  font-size:20px; font-weight:600; flex-shrink:0;
}
.perfil-nome { font-size:15px; font-weight:500; }
.perfil-email { font-size:12px; color:#A09D97; margin-top:2px; }

.campo-grupo { display:flex; flex-direction:column; gap:5px; margin-bottom:14px; }
.campo-label { font-size:11px; font-weight:500; color:#7A7872; }
.campo-input {
  padding:11px 13px; border-radius:10px; border:0.5px solid #D8D5CF;
  background:#F4F1EC; font-size:14px; color:#1A1A18;
  outline:none; font-family:inherit; width:100%;
}
.campo-input:focus { border-color:#1D9E75; background:#fff; }
.campo-input--erro { border-color:#A32D2D; }
.campo-erro { font-size:11px; color:#A32D2D; }

.input-senha { position:relative; display:flex; }
.input-senha .campo-input { padding-right:44px; }
.btn-ver {
  position:absolute; right:0; top:0; bottom:0;
  padding:0 13px; background:none; border:none;
  cursor:pointer; font-size:16px;
}

/* Indicador de força */
.forca-wrap { display:flex; align-items:center; gap:8px; margin-top:4px; }
.forca-barra { flex:1; height:4px; background:#E5E2DC; border-radius:2px; overflow:hidden; }
.forca-fill { height:100%; border-radius:2px; transition:width .3s, background .3s; }
.forca-label { font-size:11px; font-weight:500; min-width:70px; }

/* Mensagens de feedback */
.msg { padding:10px 12px; border-radius:8px; font-size:13px; margin-top:10px; }
.msg--ok { background:#E1F5EE; color:#0F6E56; border:0.5px solid #1D9E75; }
.msg--erro { background:#FCEBEB; color:#A32D2D; border:0.5px solid #A32D2D; }

/* Card sobre */
.card-sobre { text-align:center; padding:24px 16px; }
.sobre-logo { margin-bottom:12px; }
.sobre-img { width:72px; height:72px; border-radius:50%; object-fit:cover; }
.sobre-nome { font-size:18px; font-weight:600; }
.sobre-desc { font-size:13px; color:#7A7872; margin-top:4px; }
.sobre-versao { font-size:11px; color:#A09D97; margin-top:6px; }

.btn-sair { margin-top:8px; color:#A32D2D; border-color:#A32D2D; }
</style>
