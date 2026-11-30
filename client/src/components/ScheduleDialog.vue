<template>
  <el-dialog v-model="visible" :title="$t('dialog.title')" width="500px" @open="loadData" append-to-body>
    <el-form :model="form" label-width="120px" :disabled="isSubadminRestricted">
      <el-form-item :label="$t('dialog.date')">
        <el-date-picker
          v-model="form.date"
          type="date"
          value-format="YYYY-MM-DD"
          :clearable="false"
          style="width: 100%"
          @change="validateTheme"
        />
      </el-form-item>
      
      <el-form-item :label="$t('dialog.speaker_type')">
        <el-radio-group v-model="form.is_custom_speaker">
          <el-radio :label="false">{{ $t('dialog.library') }}</el-radio>
          <el-radio :label="true">{{ $t('dialog.custom') }}</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item :label="$t('dialog.speaker')" v-if="!form.is_custom_speaker">
        <el-select v-model="form.speaker_id" :placeholder="$t('dialog.select_speaker')" style="width: 100%" filterable>
          <el-option v-for="s in speakers" :key="s.id" :label="`[${s.id}] ${s.name}${s.nickname ? ' ('+s.nickname+')' : ''}${s.category ? ' - ' + s.category : ''}`" :value="s.id" />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('dialog.speaker_name')" v-else>
        <el-input v-model="form.speaker_name" :placeholder="$t('dialog.enter_name')" />
      </el-form-item>

      <el-form-item :label="$t('dialog.theme')">
        <el-select v-model="form.theme_id" :placeholder="$t('dialog.select_theme')" style="width: 100%" @change="validateTheme" filterable>
          <template v-if="!form.is_custom_speaker && currentSpeakerThemeIds.length > 0">
            <el-option-group :label="$t('library.speaker_assigned_themes')">
              <el-option v-for="t in currentSpeakerThemes" :key="t.id" :label="`[${t.id}] ${t.title}`" :value="t.id" />
            </el-option-group>
            <el-option-group :label="$t('library.other_themes')">
              <el-option v-for="t in otherThemes" :key="t.id" :label="`[${t.id}] ${t.title}`" :value="t.id" />
            </el-option-group>
          </template>
          <template v-else>
            <el-option v-for="t in selectableThemes" :key="t.id" :label="`[${t.id}] ${t.title}`" :value="t.id" />
          </template>
        </el-select>
        <el-alert v-if="conflictError" :title="$t('dialog.theme_conflict')" type="error" show-icon :closable="false" style="margin-top: 5px" />
      </el-form-item>

      <el-form-item :label="$t('dialog.song')">
        <el-select v-model="form.song_id" :placeholder="$t('dialog.select_song')" style="width: 100%" filterable>
          <el-option v-for="s in songs" :key="s.id" :label="`[${s.id}] ${s.title}`" :value="s.id" />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('dialog.attendance_type')">
        <el-radio-group v-model="form.is_onsite">
          <el-radio :label="1">{{ $t('dialog.onsite') }}</el-radio>
          <el-radio :label="0">{{ $t('dialog.remote') }}</el-radio>
        </el-radio-group>
      </el-form-item>
    </el-form>
    <template #footer>
      <span class="dialog-footer" style="display: flex; justify-content: space-between; width: 100%;">
        <div class="left-actions" v-if="role === 'admin' || role === 'user'">
          <el-button type="warning" @click="handleExportSingleCSV" v-if="form.theme_id">{{ $t('dialog.export_csv') }}</el-button>
          <el-button type="success" @click="handleExportWeek" v-if="form.theme_id">{{ $t('dialog.export_print_week') }}</el-button>
        </div>
        <div class="right-actions">
          <el-button type="danger" @click="handleDelete" v-if="isExisting && !isSubadminRestricted">{{ $t('common.delete') }}</el-button>
          <el-button @click="visible = false">{{ $t('common.cancel') }}</el-button>
          <el-button type="primary" @click="handleSave" :disabled="conflictError || isSubadminRestricted">{{ $t('common.save') }}</el-button>
        </div>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import dayjs from 'dayjs'
import { useI18n } from 'vue-i18n'
import { useDatabase } from '../composables/useDatabase'
import { useScheduleLogic } from '../composables/useScheduleLogic'
import { useCSV } from '../composables/useCSV'

const { t } = useI18n()

const props = defineProps<{
  modelValue: boolean
  date: string
  schedule?: any
}>()

const emit = defineEmits(['update:modelValue', 'saved'])

const { getItems, createItem, updateSchedule, deleteSchedule, getSchedulesForWeek } = useDatabase()
const { checkThemeConflict } = useScheduleLogic()
const { exportCSV } = useCSV()

const form = ref({
  date: '',
  speaker_id: 0,
  speaker_name: '',
  theme_id: 0,
  song_id: 0,
  is_custom_speaker: false,
  is_onsite: 1
})

const speakers = ref<any[]>([])
const themes = ref<any[]>([])
const songs = ref<any[]>([])
const conflictError = ref(false)
const isExisting = ref(false)
const role = ref(sessionStorage.getItem('role') || 'user')

const selectableThemes = computed(() => {
  return themes.value.filter(t => t.is_disabled !== 1 || t.id === form.value.theme_id)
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

const currentSpeakerThemeIds = computed(() => {
  if (form.value.is_custom_speaker || !form.value.speaker_id) return []
  const sp = speakers.value.find(s => s.id === form.value.speaker_id)
  return sp ? parseThemeIds(sp.theme_ids) : []
})

const currentSpeakerThemes = computed(() => {
  const ids = currentSpeakerThemeIds.value
  return themes.value.filter(t => ids.includes(t.id) && (t.is_disabled !== 1 || t.id === form.value.theme_id))
})

const otherThemes = computed(() => {
  const ids = currentSpeakerThemeIds.value
  return themes.value.filter(t => !ids.includes(t.id) && (t.is_disabled !== 1 || t.id === form.value.theme_id))
})

const isSubadminRestricted = computed(() => {
  if (role.value === 'admin') return false
  return isExisting.value && initialThemeId.value !== 0
})

const initialThemeId = ref(0)
const originalDate = ref('')

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const loadData = async () => {
  conflictError.value = false
  speakers.value = await getItems('speakers')
  themes.value = await getItems('themes')
  songs.value = await getItems('songs')
  
  if (props.date) {
    form.value.date = props.date
    originalDate.value = props.date
    if (props.schedule) {
        // Use passed schedule data directly
        form.value.speaker_id = props.schedule.speaker_id ?? 0
        form.value.theme_id = props.schedule.theme_id ?? 0
        initialThemeId.value = props.schedule.theme_id ?? 0
        form.value.song_id = props.schedule.song_id ?? 0
        form.value.is_custom_speaker = !!props.schedule.is_custom_speaker
        form.value.is_onsite = props.schedule.is_onsite ?? 1
        form.value.speaker_name = props.schedule.speaker_name_joined || props.schedule.speaker_name || ''
        isExisting.value = true
    } else {
        // Reset for new schedule - 默认选择待定(ID=0)
        form.value.speaker_id = 0
        form.value.theme_id = 0
        initialThemeId.value = 0
        form.value.song_id = 0
        form.value.is_custom_speaker = false
        form.value.is_onsite = 1
        form.value.speaker_name = ''
        isExisting.value = false
    }
  }
}

watch(() => form.value.speaker_id, (newSpeakerId) => {
  if (!form.value.is_custom_speaker && newSpeakerId && (form.value.theme_id === 0 || !form.value.theme_id)) {
    const sp = speakers.value.find(s => s.id === newSpeakerId)
    if (sp) {
      const ids = parseThemeIds(sp.theme_ids)
      if (ids.length === 1 && ids[0] !== undefined) {
        form.value.theme_id = ids[0]
        validateTheme()
      }
    }
  }
})

const handleSave = async () => {
  if (!form.value.date) return
  
  let speakerId = form.value.speaker_id
  
  if (form.value.is_custom_speaker && form.value.speaker_name) {
    const res = await createItem('speakers', { name: form.value.speaker_name, title: 'Custom' })
    speakerId = res.id
  }

  await updateSchedule({
    date: form.value.date,
    original_date: isExisting.value ? originalDate.value : undefined,
    speaker_id: speakerId,
    theme_id: form.value.theme_id,
    song_id: form.value.song_id,
    is_custom_speaker: form.value.is_custom_speaker ? 1 : 0,
    is_onsite: form.value.is_onsite
  })
  
  emit('saved')
  emit('update:modelValue', false)
}

const handleDelete = async () => {
  if (!confirm(t('dialog.confirm_delete'))) return
  await deleteSchedule(originalDate.value || form.value.date)
  emit('saved')
  emit('update:modelValue', false)
}

const getSpeakerName = (id: any) => speakers.value.find(s => s.id === id)?.name || ''
const getThemeTitle = (id: any) => themes.value.find(t => t.id === id)?.title || ''
const getSongTitle = (id: any) => songs.value.find(s => s.id === id)?.title || ''

const handleExportSingleCSV = () => {
  const data = [{
    date: form.value.date,
    speaker: form.value.speaker_name || getSpeakerName(form.value.speaker_id),
    theme: getThemeTitle(form.value.theme_id),
    song: getSongTitle(form.value.song_id),
    is_custom_speaker: form.value.is_custom_speaker ? 'Yes' : 'No'
  }]
  exportCSV(data, `schedule_${form.value.date}.csv`)
}

const handleExportWeek = async () => {
  const current = dayjs(form.value.date)
  const startOfWeek = current.startOf('week').format('YYYY-MM-DD')
  const endOfWeek = current.add(1, 'week').endOf('week').format('YYYY-MM-DD')
  
  const weekSchedules = await getSchedulesForWeek(startOfWeek, endOfWeek)
  
  const csvData = weekSchedules.map((s: any) => ({
    Date: s.date,
    Speaker: s.is_custom_speaker ? (s.speaker || 'Custom') : s.speaker,
    Theme: s.theme,
    Song: s.song
  }))
  
  exportCSV(csvData, `schedule_2weeks_${startOfWeek}.csv`)
}

const validateTheme = async () => {
  // 待定主题(ID=0)不参与冲突检测
  if (form.value.theme_id && form.value.theme_id !== 0 && form.value.date) {
    const excludeDate = isExisting.value ? originalDate.value : undefined
    conflictError.value = await checkThemeConflict(form.value.theme_id, form.value.date, excludeDate)
  } else {
    conflictError.value = false
  }
}

watch(() => props.modelValue, (val) => {
  if (val) {
    loadData()
  }
})
</script>
