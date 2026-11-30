<template>
  <el-container class="layout-container">
    <el-aside width="250px" class="aside">
      <div class="logo">
        <h3>{{ $t('nav.title') }}</h3>
      </div>
      <el-menu
        active-text-color="#ffd04b"
        background-color="#545c64"
        class="el-menu-vertical"
        :default-active="activePath"
        text-color="#fff"
        router
      >
        <el-menu-item index="/">
          <el-icon><Calendar /></el-icon>
          <span>{{ $t('nav.calendar') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canManageSpeakers" index="/speakers">
          <el-icon><User /></el-icon>
          <span>{{ $t('nav.speakers') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canManageFullLibrary" index="/themes">
          <el-icon><Collection /></el-icon>
          <span>{{ $t('nav.themes') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canManageFullLibrary" index="/songs">
          <el-icon><Headset /></el-icon>
          <span>{{ $t('nav.songs') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canExport" index="/export">
          <el-icon><Download /></el-icon>
          <span>{{ $t('nav.export_data') }}</span>
        </el-menu-item>
        <el-menu-item index="/settings">
          <el-icon><Setting /></el-icon>
          <span>{{ $t('nav.settings') }}</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    
    <!-- Mobile Drawer -->
    <el-drawer
      v-model="drawerVisible"
      direction="ltr"
      size="250px"
      :with-header="false"
      class="mobile-drawer"
    >
      <div class="logo drawer-logo">
        <h3>{{ $t('nav.title') }}</h3>
      </div>
      <el-menu
        active-text-color="#ffd04b"
        background-color="#545c64"
        class="el-menu-vertical"
        :default-active="activePath"
        text-color="#fff"
        router
        @select="drawerVisible = false"
      >
        <el-menu-item index="/">
          <el-icon><Calendar /></el-icon>
          <span>{{ $t('nav.calendar') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canManageSpeakers" index="/speakers">
          <el-icon><User /></el-icon>
          <span>{{ $t('nav.speakers') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canManageFullLibrary" index="/themes">
          <el-icon><Collection /></el-icon>
          <span>{{ $t('nav.themes') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canManageFullLibrary" index="/songs">
          <el-icon><Headset /></el-icon>
          <span>{{ $t('nav.songs') }}</span>
        </el-menu-item>
        <el-menu-item v-if="canExport" index="/export">
          <el-icon><Download /></el-icon>
          <span>{{ $t('nav.export_data') }}</span>
        </el-menu-item>
        <el-menu-item index="/settings">
          <el-icon><Setting /></el-icon>
          <span>{{ $t('nav.settings') }}</span>
        </el-menu-item>
      </el-menu>
    </el-drawer>
    
    <el-container>
      <el-header class="header">
        <div class="header-left">
          <el-button class="mobile-menu-btn" icon="Menu" @click="drawerVisible = true" link />
        </div>
        <div class="header-content">
          <span>{{ $t('common.welcome', { username }) }}</span>
          <el-button type="danger" size="small" @click="handleLogout">{{ $t('nav.logout') }}</el-button>
        </div>
      </el-header>
      
      <el-main class="main-content">
        <router-view></router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Calendar, User, Collection, Headset, Download, Setting } from '@element-plus/icons-vue'
import { useApi } from '../composables/useApi'

const router = useRouter()
const route = useRoute()
const { post } = useApi()

const drawerVisible = ref(false)
const isMobile = ref(false)
const role = ref(sessionStorage.getItem('role') || 'user')
const username = ref(sessionStorage.getItem('username') || 'User')

const isAdmin = computed(() => role.value === 'admin')
const isUser = computed(() => role.value === 'user')

// Can manage library items (everything for admin, speakers for user)
const canManageSpeakers = computed(() => isAdmin.value || isUser.value)
const canManageFullLibrary = computed(() => isAdmin.value)
// Can export data (admin and user)
const canExport = computed(() => isAdmin.value || isUser.value)

const activePath = computed(() => route.path)

const checkMobile = () => {
  isMobile.value = window.innerWidth <= 768
}

onMounted(() => {
  checkMobile()
  window.addEventListener('resize', checkMobile)
})

onUnmounted(() => {
  window.removeEventListener('resize', checkMobile)
})

const handleLogout = async () => {
  try {
    await post('/logout')
  } catch (error) {
    console.error('Logout API failed:', error)
  }
  sessionStorage.removeItem('token')
  sessionStorage.removeItem('isAuthenticated')
  sessionStorage.removeItem('username')
  sessionStorage.removeItem('role')
  router.push('/login')
}
</script>

<style scoped>
.layout-container {
  height: 100vh;
}

.aside {
  background-color: #545c64;
  color: #fff;
  display: flex;
  flex-direction: column;
}

@media (max-width: 768px) {
  .aside {
    display: none;
  }
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #434a50;
}

.logo h3 {
  margin: 0;
  color: #fff;
}

.el-menu-vertical {
  border-right: none;
}

.header {
  background-color: #fff;
  border-bottom: 1px solid #dcdfe6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.mobile-menu-btn {
  font-size: 24px;
  color: #606266;
  display: none !important;
}

@media (max-width: 768px) {
  .mobile-menu-btn {
    display: inline-flex !important;
  }
  .header {
    padding: 0 10px;
  }
}

.header-content {
  display: flex;
  align-items: center;
  gap: 15px;
}

.drawer-logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #434a50;
  margin-bottom: 0;
}

.drawer-logo h3 {
  margin: 0;
  color: #fff;
}

.main-content {
  padding: 20px;
}

@media (max-width: 768px) {
  .main-content {
    padding: 10px;
  }
}
</style>

