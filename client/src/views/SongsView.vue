<template>
  <div class="view-container">
    <div class="header">
      <h2>{{ $t('library.songs_title') }}</h2>
      <div class="actions">
        <el-button type="primary" @click="handleAdd">{{ $t('library.add_song') }}</el-button>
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

    <el-table :data="filteredSongs" style="width: 100%" v-loading="loading">
      <el-table-column prop="id" label="ID" width="80" sortable />
      <el-table-column prop="title" :label="$t('calendar.song')" sortable />
      <el-table-column prop="key" :label="$t('library.key')" width="100" sortable />
      <el-table-column prop="lyrics" :label="$t('library.lyrics')" show-overflow-tooltip />
      <el-table-column :label="$t('common.actions')" width="150">
        <template #default="scope">
          <el-button size="small" @click="handleEdit(scope.row)">{{ $t('common.edit') }}</el-button>
          <el-button size="small" type="danger" @click="handleDelete(scope.row.id)">{{ $t('common.delete') }}</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="form.id ? $t('library.edit_song') : $t('library.add_song')" append-to-body>
      <el-form :model="form">
        <el-form-item label="ID">
          <el-input v-model.number="form.id" type="number" :placeholder="$t('library.id_placeholder')" />
          <div style="font-size: 12px; color: #999; margin-top: 4px;">{{ $t('library.id_hint') }}</div>
        </el-form-item>
        <el-form-item :label="$t('calendar.song')">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item :label="$t('library.key')">
          <el-input v-model="form.key" placeholder="e.g. C Major" />
        </el-form-item>
        <el-form-item :label="$t('library.lyrics')">
          <el-input v-model="form.lyrics" type="textarea" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ $t('common.cancel') }}</el-button>
        <el-button type="primary" @click="saveSong">{{ $t('common.save') }}</el-button>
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

const songs = ref<any[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const form = ref({ id: undefined as number | undefined, title: '', key: '', lyrics: '' })

// 过滤掉待定记录(ID=0)
const filteredSongs = computed(() => {
  return songs.value.filter(s => s.id !== 0)
})

const loadData = async () => {
  loading.value = true
  try {
    songs.value = await getItems('songs')
  } catch (error) {
    ElMessage.error(t('library.load_failed', { name: t('calendar.song') }))
    console.error(error)
  } finally {
    loading.value = false
  }
}

const handleAdd = () => {
  form.value = { id: undefined, title: '', key: '', lyrics: '' }
  dialogVisible.value = true
}

const handleEdit = (row: any) => {
  form.value = { ...row }
  dialogVisible.value = true
}

const saveSong = async () => {
  if (!form.value.title) return
  const payload: any = { title: form.value.title, key: form.value.key, lyrics: form.value.lyrics }
  if (form.value.id) {
    payload.id = form.value.id
  }
  const res = await createItem('songs', payload)
  dialogVisible.value = false
  loadData()
  if (res.skipped) {
      ElMessage.warning(res.message || 'Duplicate skipped')
  } else {
      ElMessage.success(t('library.added_success', { name: t('calendar.song') }))
  }
}

const handleDelete = async (id: number) => {
  await deleteItem('songs', id)
  loadData()
  ElMessage.success(t('library.deleted_success', { name: t('calendar.song') }))
}

const handleExport = () => {
  exportCSV(songs.value, 'songs.csv')
}

const handleImport = (file: any) => {
  importCSV(file.raw, async (data) => {
    let imported = 0
    let skipped = 0
    for (const row of data) {
      if (row.title) {
        const res = await createItem('songs', { 
            id: row.id || undefined,
            title: row.title, 
            key: row.key || '', 
            lyrics: row.lyrics || '' 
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
