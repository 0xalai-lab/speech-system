<template>
  <el-dialog v-model="visible" :title="$t('batch.title')" width="560px" @open="loadData" append-to-body>
    <el-form :model="form" label-width="110px">
      <el-form-item :label="$t('batch.date_range')">
        <el-date-picker
          v-model="form.dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          :range-separator="$t('batch.to')"
          :start-placeholder="$t('batch.start_date')"
          :end-placeholder="$t('batch.end_date')"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item :label="$t('batch.rule_type')">
        <el-radio-group v-model="form.ruleType">
          <el-radio label="weekly">{{ $t('batch.by_weekday') }}</el-radio>
          <el-radio label="interval">{{ $t('batch.by_interval') }}</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="form.ruleType === 'weekly'" :label="$t('batch.weekdays')">
        <el-checkbox-group v-model="form.weekdays">
          <el-checkbox :label="0">{{ $t('batch.sun') }}</el-checkbox>
          <el-checkbox :label="1">{{ $t('batch.mon') }}</el-checkbox>
          <el-checkbox :label="2">{{ $t('batch.tue') }}</el-checkbox>
          <el-checkbox :label="3">{{ $t('batch.wed') }}</el-checkbox>
          <el-checkbox :label="4">{{ $t('batch.thu') }}</el-checkbox>
          <el-checkbox :label="5">{{ $t('batch.fri') }}</el-checkbox>
          <el-checkbox :label="6">{{ $t('batch.sat') }}</el-checkbox>
        </el-checkbox-group>
      </el-form-item>

      <el-form-item v-else :label="$t('batch.interval_days')">
        <el-input-number v-model="form.intervalDays" :min="1" :max="90" />
        <span style="margin-left: 8px; color: #909399;">{{ $t('batch.days_unit') }}</span>
      </el-form-item>

      <el-form-item :label="$t('dialog.speaker')">
        <el-select v-model="form.speaker_id" style="width: 100%" filterable>
          <el-option v-for="s in speakers" :key="s.id" :label="`[${s.id}] ${s.name}${s.nickname ? ' ('+s.nickname+')' : ''}`" :value="s.id" />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('dialog.theme')">
        <el-select v-model="form.theme_id" style="width: 100%" filterable :disabled="isSubadmin">
          <el-option v-for="t in selectableThemes" :key="t.id" :label="`[${t.id}] ${t.title}`" :value="t.id" />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('dialog.song')">
        <el-select v-model="form.song_id" style="width: 100%" filterable>
          <el-option v-for="s in songs" :key="s.id" :label="`[${s.id}] ${s.title}`" :value="s.id" />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('dialog.attendance_type')">
        <el-radio-group v-model="form.is_onsite">
          <el-radio :label="1">{{ $t('dialog.onsite') }}</el-radio>
          <el-radio :label="0">{{ $t('dialog.remote') }}</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item :label="$t('batch.conflict_mode')">
        <el-switch
          v-model="form.overwrite"
          :active-text="$t('batch.overwrite_existing')"
          :inactive-text="$t('batch.skip_existing')"
        />
      </el-form-item>

      <el-form-item :label="$t('batch.preview')">
        <div class="preview-box">
          <div v-if="previewDates.length === 0" class="preview-empty">
            {{ $t('batch.no_dates_matched') }}
          </div>
          <template v-else>
            <div class="preview-count">{{ $t('batch.matched_count', { count: previewDates.length }) }}</div>
            <div class="preview-tags">
              <el-tag v-for="d in previewDates.slice(0, 15)" :key="d" size="small" style="margin: 2px;">
                {{ d }}
              </el-tag>
              <span v-if="previewDates.length > 15" class="more-hint">
                ... (+{{ previewDates.length - 15 }})
              </span>
            </div>
          </template>
        </div>
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">{{ $t('common.cancel') }}</el-button>
      <el-button
        type="primary"
        :loading="submitting"
        :disabled="previewDates.length === 0 || previewDates.length > 366"
        @click="handleGenerate"
      >
        {{ $t('batch.generate_button') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useDatabase } from '../composables/useDatabase'

const { t } = useI18n()

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits(['update:modelValue', 'saved'])

const { getItems, batchGenerateSchedules } = useDatabase()

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const role = ref(sessionStorage.getItem('role') || 'user')
const isSubadmin = computed(() => role.value === 'subadmin')

const speakers = ref<any[]>([])
const themes = ref<any[]>([])
const songs = ref<any[]>([])
const submitting = ref(false)

const form = ref({
  dateRange: [
    dayjs().format('YYYY-MM-DD'),
    dayjs().add(1, 'month').format('YYYY-MM-DD')
  ] as [string, string] | null,
  ruleType: 'weekly' as 'weekly' | 'interval',
  weekdays: [0] as number[],
  intervalDays: 7,
  speaker_id: 0,
  theme_id: 0,
  song_id: 0,
  is_onsite: 1,
  overwrite: false
})

const selectableThemes = computed(() => {
  return themes.value.filter(item => item.is_disabled !== 1 || item.id === 0)
})

const previewDates = computed(() => {
  if (!form.value.dateRange || form.value.dateRange.length !== 2) return []
  const start = dayjs(form.value.dateRange[0])
  const end = dayjs(form.value.dateRange[1])
  if (!start.isValid() || !end.isValid() || end.isBefore(start)) return []

  const result: string[] = []
  let current = start

  if (form.value.ruleType === 'weekly') {
    if (form.value.weekdays.length === 0) return []
    while (!current.isAfter(end) && result.length <= 366) {
      if (form.value.weekdays.includes(current.day())) {
        result.push(current.format('YYYY-MM-DD'))
      }
      current = current.add(1, 'day')
    }
  } else {
    const step = Math.max(1, form.value.intervalDays || 1)
    while (!current.isAfter(end) && result.length <= 366) {
      result.push(current.format('YYYY-MM-DD'))
      current = current.add(step, 'day')
    }
  }

  return result
})

const loadData = async () => {
  speakers.value = await getItems('speakers')
  themes.value = await getItems('themes')
  songs.value = await getItems('songs')
  if (isSubadmin.value) {
    form.value.theme_id = 0
  }
}

const handleGenerate = async () => {
  if (previewDates.value.length === 0) return
  if (previewDates.value.length > 366) {
    ElMessage.warning(t('batch.too_many_dates'))
    return
  }

  submitting.value = true
  try {
    const res = await batchGenerateSchedules({
      dates: previewDates.value,
      speaker_id: form.value.speaker_id,
      theme_id: isSubadmin.value ? 0 : form.value.theme_id,
      song_id: form.value.song_id,
      is_onsite: form.value.is_onsite,
      overwrite: form.value.overwrite
    })
    ElMessage.success(res.message || t('batch.generate_success'))
    emit('saved')
    visible.value = false
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.preview-box {
  width: 100%;
  background: #f5f7fa;
  border-radius: 4px;
  padding: 8px 10px;
  min-height: 44px;
}
.preview-empty {
  color: #909399;
  font-size: 13px;
}
.preview-count {
  font-size: 13px;
  font-weight: 500;
  color: #409eff;
  margin-bottom: 4px;
}
.preview-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.more-hint {
  font-size: 12px;
  color: #909399;
  margin-left: 4px;
}
</style>
