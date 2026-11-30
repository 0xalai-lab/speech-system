<template>
  <div class="login-container">
    <el-card class="login-card">
      <h2>{{ $t('login.title') }}</h2>
      <el-form :model="form" label-width="80px">
        <el-form-item :label="$t('login.username')">
          <el-input v-model="form.username" />
        </el-form-item>
        <el-form-item :label="$t('login.password')">
          <el-input v-model="form.password" type="password" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleLogin" :loading="loading">{{ $t('login.login_button') }}</el-button>
        </el-form-item>
      </el-form>
      <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useApi } from '@/composables/useApi'

const { t } = useI18n()

const router = useRouter()
const { post } = useApi()

const form = ref({
  username: '',
  password: ''
})
const error = ref('')
const loading = ref(false)

const handleLogin = async () => {
  loading.value = true
  error.value = ''
  
  try {
    const data = await post('/login', form.value, { skipAuth: true })
    
    // 保存token和用户信息
    sessionStorage.setItem('token', data.token)
    sessionStorage.setItem('isAuthenticated', 'true')
    sessionStorage.setItem('username', data.username || form.value.username)
    sessionStorage.setItem('role', data.role || 'user')
    
    // 跳转到首页
    router.push('/')
  } catch (e: any) {
    error.value = e.message || t('login.failed')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-container {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  background-color: #f0f2f5;
}
.login-card {
  width: 400px;
}
</style>
