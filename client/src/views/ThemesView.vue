<template>
  <div class="view-container">
    <div class="header">
      <h2>{{ $t('library.themes_title') }}</h2>
      <div class="actions">
        <el-button type="primary" @click="handleAdd">{{ $t('library.add_theme') }}</el-button>
        <el-upload
          class="upload-demo"
          action="#"
          :auto-upload="false"
          :show-file-list="false"
          :on-change="handleImport"
          accept=".csv"
        >
          <el-button type="success">{{ $t('library.import_csv') }}</el-button>
        </el-upload>
        <el-button type="warning" @click="handleExport">{{ $t('library.export_csv') }}</el-button>
      </div>
    </div>

    <el-table :data="filteredThemes" style="width: 100%" v-loading="loading">
      <el-table-column prop="id" label="ID" width="80" sortable />
      <el-table-column prop="title" :label="$t('calendar.theme')" sortable />
      <el-table-column prop="description" :label="$t('library.description')" sortable />
      <el-table-column :label="$t('library.status')" width="100">
        <template #default="scope">
          <el-switch
            v-model="scope.row.is_disabled"
            :active-value="0"
            :inactive-value="1"
            @change="handleToggleStatus(scope.row)"
          />
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.actions')" width="150">
        <template #default="scope">
          <el-button size="small" @click="handleEdit(scope.row)">{{ $t('common.edit') }}</el-button>
          <el-button size="small" type="danger" @click="handleDelete(scope.row.id)">{{ $t('common.delete') }}</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="form.id ? $t('library.edit_theme') : $t('library.add_theme')" append-to-body>
      <el-form :model="form">
        <el-form-item label="ID">
          <el-input v-model.number="form.id" type="number" :placeholder="$t('library.id_placeholder')" />
          <div style="font-size: 12px; color: #999; margin-top: 4px;">{{ $t('library.id_hint') }}</div>
        </el-form-item>
        <el-form-item :label="$t('calendar.theme')">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item :label="$t('library.description')">
          <el-input v-model="form.description" type="textarea" />
        </el-form-item>
        <el-form-item :label="$t('library.status')">
          <el-switch
            v-model="form.is_disabled"
            :active-value="0"
            :inactive-value="1"
            :active-text="$t('library.usable')"
            :inactive-text="$t('library.disabled')"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ $t('common.cancel') }}</el-button>
        <el-button type="primary" @click="saveTheme">{{ $t('common.save') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDatabase } from '../composables/useDatabase'
import { useCSV } from '../composables/useCSV'
import { ElMessage } from 'element-plus'

const { t } = useI18n()
const { getItems, createItem, deleteItem } = useDatabase()
const { exportCSV, importCSV } = useCSV()

const themes = ref<any[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const form = ref({ id: undefined as number | undefined, title: '', description: '', is_disabled: 0 })

// 过滤掉待定记录(ID=0)
const filteredThemes = computed(() => {
  return themes.value.filter(t => t.id !== 0)
})

const loadData = async () => {
  loading.value = true
  try {
    themes.value = await getItems('themes')
  } catch (error) {
    ElMessage.error(t('library.load_failed', { name: t('calendar.theme') }))
    console.error(error)
  } finally {
    loading.value = false
  }
}

const handleAdd = () => {
  form.value = { id: undefined, title: '', description: '', is_disabled: 0 }
  dialogVisible.value = true
}

const handleEdit = (row: any) => {
  form.value = { ...row, is_disabled: row.is_disabled || 0 }
  dialogVisible.value = true
}

const saveTheme = async () => {
  if (!form.value.title) return
  const payload: any = { title: form.value.title, description: form.value.description, is_disabled: form.value.is_disabled }
  if (form.value.id) {
    payload.id = form.value.id
  }
  const res = await createItem('themes', payload)
  dialogVisible.value = false
  loadData()
  if (res.skipped) {
      ElMessage.warning(res.message || 'Duplicate skipped')
  } else {
      ElMessage.success(t('library.added_success', { name: t('calendar.theme') }))
  }
}

const handleToggleStatus = async (row: any) => {
  const payload: any = { id: row.id, title: row.title, description: row.description, is_disabled: row.is_disabled }
  await createItem('themes', payload)
  ElMessage.success(t('common.success'))
}

const handleDelete = async (id: number) => {
  await deleteItem('themes', id)
  loadData()
  ElMessage.success(t('library.deleted_success', { name: t('calendar.theme') }))
}

const handleExport = () => {
  exportCSV(themes.value, 'themes.csv')
}

const handleImport = (file: any) => {
  importCSV(file.raw, async (data) => {
    let imported = 0
    let skipped = 0
    for (const row of data) {
      if (row.title) {
        const res = await createItem('themes', { 
            id: row.id || undefined,
            title: row.title, 
            description: row.description || '' 
        })
        if (res.skipped) skipped++
        else imported++
      }
    }
    loadData()
    if (skipped > 0) {
        ElMessage.success(t('library.import_skipped', { imported, skipped }))
    } else {
        ElMessage.success(t('library.import_success', { count: imported }))
    }
  })
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.view-container {
  padding: 20px;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.actions {
  display: flex;
  gap: 10px;
}
</style>
