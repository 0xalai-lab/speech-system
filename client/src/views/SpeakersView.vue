<template>
  <div class="view-container">
    <div class="header">
      <h2>{{ $t('library.speakers_title') }}</h2>
      <div class="actions">
        <el-button type="primary" @click="handleAdd">{{ $t('library.add_speaker') }}</el-button>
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

    <el-table :data="filteredSpeakers" style="width: 100%" v-loading="loading">
      <el-table-column prop="id" label="ID" width="80" sortable />
      <el-table-column prop="name" :label="$t('library.name')" sortable />
      <el-table-column prop="category" :label="$t('library.category')" sortable />
      <el-table-column prop="nickname" :label="$t('library.nickname')" sortable />
      <el-table-column prop="title" :label="$t('library.title')" sortable />
      <el-table-column :label="$t('library.assigned_themes')">
        <template #default="scope">
          <div class="theme-tags" v-if="getSpeakerThemeLabels(scope.row.theme_ids).length">
            <el-tag
              v-for="(label, idx) in getSpeakerThemeLabels(scope.row.theme_ids)"
              :key="idx"
              size="small"
              type="info"
              style="margin-right: 4px; margin-bottom: 2px;"
            >
              {{ label }}
            </el-tag>
          </div>
          <span v-else style="color: #999; font-style: italic; font-size: 12px;">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.actions')" width="150">
        <template #default="scope">
          <el-button size="small" @click="handleEdit(scope.row)">{{ $t('common.edit') }}</el-button>
          <el-button size="small" type="danger" @click="handleDelete(scope.row.id)">{{ $t('common.delete') }}</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="form.id ? $t('library.edit_speaker') : $t('library.add_speaker')" append-to-body width="600px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="ID">
          <el-input v-model.number="form.id" type="number" :placeholder="$t('library.id_placeholder')" />
          <div style="font-size: 12px; color: #999; margin-top: 4px;">{{ $t('library.id_hint') }}</div>
        </el-form-item>
        <el-form-item :label="$t('library.name')">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item :label="$t('library.title')">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item :label="$t('library.category')">
          <el-input v-model="form.category" />
        </el-form-item>
        <el-form-item :label="$t('library.nickname')">
          <el-input v-model="form.nickname" />
        </el-form-item>
        <el-form-item :label="$t('library.assigned_themes')">
          <el-select
            v-model="form.theme_ids"
            multiple
            filterable
            :placeholder="$t('library.select_assigned_themes')"
            style="width: 100%"
          >
            <el-option
              v-for="t in availableThemes"
              :key="t.id"
              :label="`[${t.id}] ${t.title}`"
              :value="t.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">{{ $t('common.cancel') }}</el-button>
        <el-button type="primary" @click="saveSpeaker">{{ $t('common.save') }}</el-button>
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

const speakers = ref<any[]>([])
const themes = ref<any[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const form = ref({
  id: undefined as number | undefined,
  name: '',
  title: '',
  category: '',
  nickname: '',
  theme_ids: [] as number[]
})

// 过滤掉待定记录(ID=0)
const filteredSpeakers = computed(() => {
  return speakers.value.filter(s => s.id !== 0)
})

const availableThemes = computed(() => {
  return themes.value.filter(t => t.id !== 0 && t.is_disabled !== 1)
})

const parseThemeIds = (val: any): number[] => {
  if (!val) return []
  if (Array.isArray(val)) return val.map(Number)
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      if (Array.isArray(parsed)) return parsed.map(Number)
    } catch (e) {
      return val.split(',').map(n => parseInt(n.trim(), 10)).filter(n => !isNaN(n))
    }
  }
  return []
}

const getSpeakerThemeLabels = (themeIdsVal: any): string[] => {
  const ids = parseThemeIds(themeIdsVal)
  if (!ids.length) return []
  return ids
    .map(id => {
      const theme = themes.value.find(t => t.id === id)
      return theme ? `[${theme.id}] ${theme.title}` : undefined
    })
    .filter((label): label is string => !!label)
}

const loadData = async () => {
  loading.value = true
  try {
    const [spData, thData] = await Promise.all([
      getItems('speakers'),
      getItems('themes')
    ])
    speakers.value = spData
    themes.value = thData
  } catch (error) {
    ElMessage.error(t('library.load_failed', { name: t('calendar.speaker') }))
    console.error(error)
  } finally {
    loading.value = false
  }
}

const handleAdd = () => {
  form.value = {
    id: undefined,
    name: '',
    title: '',
    category: '',
    nickname: '',
    theme_ids: []
  }
  dialogVisible.value = true
}

const handleEdit = (row: any) => {
  form.value = {
    ...row,
    theme_ids: parseThemeIds(row.theme_ids)
  }
  dialogVisible.value = true
}

const saveSpeaker = async () => {
  if (!form.value.name) return
  const payload: any = {
    name: form.value.name,
    title: form.value.title,
    category: form.value.category,
    nickname: form.value.nickname,
    theme_ids: JSON.stringify(form.value.theme_ids || [])
  }
  if (form.value.id) {
    payload.id = form.value.id
  }
  await createItem('speakers', payload)
  dialogVisible.value = false
  loadData()
  ElMessage.success(t('library.added_success', { name: t('calendar.speaker') }))
}

const handleDelete = async (id: number) => {
  await deleteItem('speakers', id)
  loadData()
  ElMessage.success(t('library.deleted_success', { name: t('calendar.speaker') }))
}

const handleExport = () => {
  const exportData = speakers.value.map(s => ({
    id: s.id,
    name: s.name,
    category: s.category || '',
    nickname: s.nickname || '',
    title: s.title || '',
    assigned_themes: getSpeakerThemeLabels(s.theme_ids).join('; ')
  }))
  exportCSV(exportData, 'speakers.csv')
}

const handleImport = (file: any) => {
  importCSV(file.raw, async (data) => {
    for (const row of data) {
      if (row.name) {
        let importedThemeIds: number[] = []
        if (row.theme_ids) {
          importedThemeIds = parseThemeIds(row.theme_ids)
        } else if (row.assigned_themes) {
          const rawItems = row.assigned_themes.split(';').map((t: string) => t.trim())
          const idsSet = new Set<number>()
          for (const item of rawItems) {
            const match = item.match(/^\[(\d+)\]/) || item.match(/^(\d+)$/)
            if (match) {
              idsSet.add(parseInt(match[1], 10))
            } else {
              const found = themes.value.find(t => t.title === item)
              if (found) idsSet.add(found.id)
            }
          }
          importedThemeIds = Array.from(idsSet)
        }

        await createItem('speakers', {
          id: row.id || undefined,
          name: row.name,
          title: row.title || '',
          category: row.category || '',
          nickname: row.nickname || '',
          theme_ids: JSON.stringify(importedThemeIds)
        })
      }
    }
    loadData()
    ElMessage.success(t('library.import_success', { count: data.length }))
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
.theme-tags {
  display: flex;
  flex-wrap: wrap;
}
</style>
