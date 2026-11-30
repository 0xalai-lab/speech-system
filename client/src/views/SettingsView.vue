<template>
  <div class="settings-container">
    <h1>{{ $t('settings.title') }}</h1>

    <div class="user-section" style="margin-bottom: 20px;">
        <el-card>
            <template #header>{{ $t('settings.language_settings') }}</template>
            <el-form label-width="100px">
                <el-form-item :label="$t('settings.language')">
                    <el-select v-model="currentLanguage" @change="handleLanguageChange" style="width: 200px">
                        <el-option :label="$t('settings.zh')" value="zh" />
                        <el-option :label="$t('settings.en')" value="en" />
                    </el-select>
                </el-form-item>
            </el-form>
        </el-card>
    </div>

    <div v-if="isAdmin" class="admin-section">
      <el-card class="box-card">
        <template #header>
          <div class="card-header">
            <span>{{ $t('settings.admin_panel') }}</span>
          </div>
        </template>
        
        <h3>{{ $t('settings.db_management') }}</h3>
        <el-popconfirm
          :title="$t('settings.clear_db_confirm')"
          :confirm-button-text="$t('common.confirm')"
          :cancel-button-text="$t('common.cancel')"
          @confirm="clearDatabase"
        >
          <template #reference>
            <el-button type="danger">{{ $t('settings.clear_db') }}</el-button>
          </template>
        </el-popconfirm>

        <el-divider />

        <h3>{{ $t('settings.user_management') }}</h3>
        <el-table :data="users" style="width: 100%">
          <el-table-column prop="id" :label="$t('settings.id')" width="50" />
          <el-table-column prop="username" :label="$t('settings.username')" />
          <el-table-column prop="role" :label="$t('settings.role')" width="100">
            <template #default="scope">
                {{ scope.row.role === 'admin' ? $t('roles.admin') : (scope.row.role === 'user' ? $t('roles.user') : scope.row.role) }}
            </template>
          </el-table-column>
          <el-table-column :label="$t('common.actions')">
            <template #default="scope">
              <el-button size="small" @click="openPasswordReset(scope.row)">{{ $t('settings.reset_password') }}</el-button>
              <el-button 
                size="small" 
                type="danger" 
                @click="deleteUser(scope.row)"
                :disabled="scope.row.username === 'admin'"
              >{{ $t('common.delete') }}</el-button>
            </template>
          </el-table-column>
        </el-table>

        <div style="margin-top: 20px;">
            <h4>{{ $t('settings.add_user') }}</h4>
            <el-form :inline="true" :model="newUser">
                <el-form-item :label="$t('settings.username')">
                    <el-input v-model="newUser.username" :placeholder="$t('settings.username')" />
                </el-form-item>
                <el-form-item :label="$t('settings.password')">
                    <el-input v-model="newUser.password" type="password" :placeholder="$t('settings.password')" show-password />
                </el-form-item>
                <el-form-item :label="$t('settings.role')">
                    <el-select v-model="newUser.role" :placeholder="$t('settings.select_role')" style="width: 140px">
                        <el-option 
                            v-for="opt in roleOptions" 
                            :key="opt.value" 
                            :label="opt.label" 
                            :value="opt.value" 
                        />
                    </el-select>
                </el-form-item>
                <el-form-item>
                    <el-button type="primary" @click="createUser">{{ $t('settings.add_user') }}</el-button>
                </el-form-item>
            </el-form>
        </div>

      </el-card>

      <el-card class="box-card" style="margin-top: 20px;">
        <template #header>
          <div class="card-header">
            <span>{{ $t('settings.system_logs') }}</span>
            <el-button size="small" @click="loadLogs">{{ $t('common.refresh') }}</el-button>
          </div>
        </template>
        <el-table :data="logs" style="width: 100%" height="400">
             <el-table-column prop="timestamp" :label="$t('settings.time')" width="160" sortable>
                <template #default="scope">
                    {{ new Date(scope.row.timestamp).toLocaleString() }}
                </template>
             </el-table-column>
             <el-table-column prop="username" :label="$t('settings.user')" width="100" sortable />
             <el-table-column prop="action" :label="$t('settings.action')" width="150" sortable />
             <el-table-column prop="details" :label="$t('settings.details')" show-overflow-tooltip />
        </el-table>
      </el-card>
    </div>

    <div class="user-section" style="margin-top: 20px;">
        <el-card>
            <template #header>{{ $t('settings.my_account') }}</template>
            <h3>{{ $t('settings.change_password') }}</h3>
            <el-form :inline="true" :model="passwordForm">
                <el-form-item :label="$t('settings.new_password')">
                    <el-input v-model="passwordForm.password" type="password" :placeholder="$t('settings.new_password')" show-password />
                </el-form-item>
                <el-form-item>
                    <el-button type="primary" @click="changePassword">{{ $t('settings.update_password') }}</el-button>
                </el-form-item>
            </el-form>
        </el-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useDatabase } from '../composables/useDatabase'

const { t, locale } = useI18n()
const { getAuthHeaders, API_URL, getLogs } = useDatabase()

const currentLanguage = ref(locale.value)

const handleLanguageChange = (lang: string) => {
    locale.value = lang
    localStorage.setItem('language', lang)
}

const users = ref([])
const logs = ref([])
const newUser = ref({ username: '', password: '', role: 'subadmin' })
const passwordForm = ref({ password: '' })

// Simple check - in real app decode token
const isAdmin = computed(() => {
    const role = sessionStorage.getItem('role')
    return role === 'admin' || role === 'user'
})

const currentUserRole = ref(sessionStorage.getItem('role'))
const roleOptions = computed(() => {
    if (currentUserRole.value === 'admin') {
        return [
            { label: t('roles.subadmin'), value: 'subadmin' },
            { label: t('roles.user'), value: 'user' }
        ]
    }
    return [{ label: t('roles.subadmin'), value: 'subadmin' }]
})

const loadUsers = async () => {
    try {
        const res = await fetch(`${API_URL}/users`, { headers: getAuthHeaders() })
        if (res.status === 403) {
            // Not admin
            return
        }
        const json = await res.json()
        users.value = json.data
    } catch (e) {
        console.log("Not admin or error loading users")
    }
}

const loadLogs = async () => {
    try {
        const res = await getLogs()
        logs.value = res
    } catch (e) {
        console.error("Failed to load logs")
    }
}

const clearDatabase = async () => {
    try {
        const res = await fetch(`${API_URL}/admin/clear-database`, {
            method: 'POST',
            headers: getAuthHeaders()
        })
        if (res.ok) {
            ElMessage.success(t('messages.db_cleared'))
        } else {
            ElMessage.error(t('messages.failed'))
        }
    } catch (e) {
        ElMessage.error(t('common.error'))
    }
}

const createUser = async () => {
    if (!newUser.value.username || !newUser.value.password) return
    try {
        const res = await fetch(`${API_URL}/users`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(newUser.value)
        })
        if (res.ok) {
            ElMessage.success(t('messages.user_created'))
            newUser.value.username = ''
            newUser.value.password = ''
            loadUsers()
        } else {
            const json = await res.json()
            ElMessage.error(json.error)
        }
    } catch (e) { ElMessage.error(t('common.error')) }
}

const deleteUser = async (user: any) => {
    try {
        await ElMessageBox.confirm(t('settings.delete_user_confirm', { username: user.username }), t('common.warning'), { type: 'warning' })
        const res = await fetch(`${API_URL}/users/${user.id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        })
        if (res.ok) {
            ElMessage.success(t('messages.user_deleted'))
            loadUsers()
        } else {
            const json = await res.json()
            ElMessage.error(json.error)
        }
    } catch (e) { 
        if (e !== 'cancel') ElMessage.error(t('common.error')) 
    }
}

const openPasswordReset = async (user: any) => {
    try {
        const { value: password } = await ElMessageBox.prompt(t('settings.enter_new_password_for', { username: user.username }), t('settings.reset_password'), {
            inputType: 'password'
        })
        if (password) {
            const res = await fetch(`${API_URL}/users/${user.id}/password`, {
                method: 'PUT',
                headers: getAuthHeaders(),
                body: JSON.stringify({ password })
            })
            if (res.ok) ElMessage.success(t('messages.password_updated'))
            else ElMessage.error(t('messages.failed'))
        }
    } catch (e) {}
}

const changePassword = async () => {
    if (!passwordForm.value.password) return
    try {
        const res = await fetch(`${API_URL}/change-password`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(passwordForm.value)
        })
        if (res.ok) {
            ElMessage.success(t('messages.password_updated'))
            passwordForm.value.password = ''
        } else {
            ElMessage.error(t('messages.failed'))
        }
    } catch (e) { ElMessage.error(t('common.error')) }
}

onMounted(() => {
    loadUsers()
    loadLogs()
})
</script>

<style scoped>
.settings-container {
  padding: 20px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
