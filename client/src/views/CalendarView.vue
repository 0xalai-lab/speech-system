<template>
  <div class="calendar-container">
    <div class="toolbar">
      <div class="toolbar-left">
        <el-radio-group v-model="viewMode" size="default" class="view-toggles">
          <el-radio-button label="month">{{ $t('calendar.view_month') }}</el-radio-button>
          <el-radio-button label="list">{{ $t('calendar.view_list') }}</el-radio-button>
          <el-radio-button label="year">{{ $t('calendar.view_year') }}</el-radio-button>
        </el-radio-group>
        <el-date-picker
          v-if="viewMode !== 'year'"
          v-model="currentDate"
          type="month"
          :placeholder="$t('calendar.jump_to_date')"
          :clearable="false"
          style="width: 140px"
          format="YYYY/MM"
        />
        <el-button type="success" @click="showBatchDialog = true">
          {{ $t('calendar.batch_generate') }}
        </el-button>
      </div>
      
      <div class="toolbar-right" v-if="canExport">
        <el-upload
          class="upload-demo"
          action="#"
          :show-file-list="false"
          :on-change="handleImportSchedule"
          :auto-upload="false"
          accept=".csv"
        >
          <el-button type="warning">{{ $t('calendar.import_restore') }}</el-button>
        </el-upload>
        <el-dropdown trigger="click" @command="handleExportCommand">
          <el-button type="primary">
            {{ $t('calendar.export') }} <el-icon class="el-icon--right"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="schedule">{{ $t('calendar.export_schedule_csv') }}</el-dropdown-item>
              <el-dropdown-item command="db">{{ $t('calendar.export_db_backup') }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>

    <div v-if="viewMode === 'month'" class="month-view">
      <el-calendar v-model="currentDate">
        <template #date-cell="{ data }">
          <div class="date-cell" @click="handleDateClick(data)">
            <div class="date-num">{{ data.day.split('-').slice(2).join('') }}</div>
            <div class="schedule-info" v-if="getSchedule(data.day)">
              <div class="desktop-only">
                <div class="theme-tag">
                  <span v-if="getSchedule(data.day).theme_id && getSchedule(data.day).theme_id !== 0" class="id-badge-small">{{ getSchedule(data.day).theme_id }}</span>
                  {{ getSchedule(data.day).theme_title }}
                </div>
                <div class="speaker-tag">{{ getSchedule(data.day).speaker_name_joined || getSchedule(data.day).speaker_name }}</div>
              </div>
              <div class="mobile-dots mobile-only">•</div>
            </div>
          </div>
        </template>
      </el-calendar>
    </div>

    <div v-else-if="viewMode === 'list'" class="list-view">
      <el-table :data="schedules" style="width: 100%" border>
        <el-table-column prop="date" :label="$t('calendar.date')" sortable width="120" />
        <el-table-column prop="theme_title" :label="$t('calendar.theme')" sortable>
          <template #default="scope">
            <span v-if="scope.row.theme_id && scope.row.theme_id !== 0" class="id-badge">{{ scope.row.theme_id }}</span>
            {{ scope.row.theme_title }}
          </template>
        </el-table-column>
        <el-table-column prop="speaker_name_joined" :label="$t('calendar.speaker')" sortable>
          <template #default="scope">
            {{ scope.row.speaker_name_joined || scope.row.speaker_name }}
          </template>
        </el-table-column>
        <el-table-column prop="speaker_category" :label="$t('calendar.category')" sortable />
        <el-table-column prop="speaker_nickname" :label="$t('calendar.nickname')" sortable />
        <el-table-column prop="song_title" :label="$t('calendar.song')" sortable>
          <template #default="scope">
            <span v-if="scope.row.song_id && scope.row.song_id !== 0" class="id-badge">{{ scope.row.song_id }}</span>
            {{ scope.row.song_title }}
          </template>
        </el-table-column>
        <el-table-column prop="is_onsite" :label="$t('calendar.attendance')" width="100">
          <template #default="scope">
            <el-tag :type="scope.row.is_onsite === 1 ? 'success' : 'warning'" size="small">
              {{ scope.row.is_onsite === 1 ? $t('calendar.onsite') : $t('calendar.remote') }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.actions')" width="150">
          <template #default="scope">
            <el-button size="small" @click="handleDateClick({ day: scope.row.date })">{{ $t('common.edit') }}</el-button>
            <el-button size="small" type="danger" @click="handleDelete(scope.row)">{{ $t('common.delete') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div v-else class="year-view">
      <div class="year-header">
        <el-button-group>
          <el-button @click="handlePrevYear">{{ $t('calendar.prev_year') }}</el-button>
          <el-button @click="handleCurrentYear">{{ $t('calendar.this_year') }}</el-button>
          <el-button @click="handleNextYear">{{ $t('calendar.next_year') }}</el-button>
        </el-button-group>
        <h3>{{ currentYearDisplay }}</h3>
      </div>
      <div class="year-grid">
        <div v-for="month in 12" :key="month" class="mini-month">
          <h4>{{ $t('calendar.month_label', { month }) }}</h4>
          <div class="mini-cal-placeholder" @click="handleMonthClick(month)">
            <div class="count-badge" v-if="monthCounts[month]">
              {{ $t('calendar.speeches_count', { count: monthCounts[month] }) }}
            </div>
            <div class="empty-badge" v-else>
              {{ $t('calendar.no_speeches') }}
            </div>
            <div class="theme-ids" v-if="monthThemeIds[month] && monthThemeIds[month].length > 0">
              <span class="theme-id-label">{{ $t('calendar.theme_ids') }}:</span>
              <span class="theme-id-list">{{ monthThemeIds[month].join(', ') }}</span>
            </div>
            <div class="click-hint">{{ $t('calendar.click_to_view') }}</div>
          </div>
        </div>
      </div>
    </div>

    <ScheduleDialog 
      v-model="showDialog"
      :date="selectedDate"
      :schedule="selectedSchedule"
      @saved="refreshData"
    />

    <BatchScheduleDialog
      v-model="showBatchDialog"
      @saved="refreshData"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import dayjs from 'dayjs'
import { ArrowDown } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'
import { useDatabase } from '../composables/useDatabase'
import { useCSV } from '../composables/useCSV'
import ScheduleDialog from '../components/ScheduleDialog.vue'
import BatchScheduleDialog from '../components/BatchScheduleDialog.vue'

const { t } = useI18n()

const role = ref(sessionStorage.getItem('role'))
const canExport = computed(() => role.value === 'admin' || role.value === 'user')

const viewMode = ref('month')
const currentDate = ref(new Date())
const showDialog = ref(false)
const showBatchDialog = ref(false)
const selectedDate = ref('')
const selectedSchedule = ref<any>(null)
const schedules = ref<any[]>([])
const monthCounts = ref<Record<number, number>>({})
const monthThemeIds = ref<Record<number, number[]>>({})

const { getSchedulesForMonth, getYearStats, getAllSchedulesExport, deleteSchedule, importSchedules, exportDatabaseToFile, getUpcomingSchedules } = useDatabase()
const { exportCSV, importCSV } = useCSV()

const loadSchedules = async () => {
  if (viewMode.value === 'list') {
      schedules.value = await getUpcomingSchedules()
  } else {
      const d = dayjs(currentDate.value)
      schedules.value = await getSchedulesForMonth(d.year(), d.month())
  }
}

const loadYearCounts = async () => {
  const year = dayjs(currentDate.value).year()
  const res = await getYearStats(year)
  
  const counts: Record<number, number> = {}
  const themeIds: Record<number, number[]> = {}
  res.forEach((row: any) => {
    const month = parseInt(row.date.split('-')[1], 10)
    counts[month] = (counts[month] || 0) + 1
    // 收集主题编号（排除待定即 ID=0）
    if (row.theme_id && row.theme_id !== 0) {
      if (!themeIds[month]) {
        themeIds[month] = []
      }
      if (!themeIds[month].includes(row.theme_id)) {
        themeIds[month].push(row.theme_id)
      }
    }
  })
  // 对每个月的主题编号进行排序
  Object.keys(themeIds).forEach(m => {
    const monthNum = parseInt(m)
    if (themeIds[monthNum]) {
      themeIds[monthNum].sort((a, b) => a - b)
    }
  })
  monthCounts.value = counts
  monthThemeIds.value = themeIds
}

const getSchedule = (day: string) => {
  return schedules.value.find(s => s.date === day)
}

const handleDateClick = (data: any) => {
  selectedDate.value = data.day
  const existing = getSchedule(data.day)
  selectedSchedule.value = existing || null
  showDialog.value = true
}

const handleMonthClick = (month: number) => {
  currentDate.value = dayjs(currentDate.value).month(month - 1).toDate()
  viewMode.value = 'month'
}

const handleDelete = async (row: any) => {
  if (!confirm(t('calendar.confirm_delete', { date: row.date }))) return
  
  await deleteSchedule(row.date)
  refreshData()
}

const handlePrevYear = () => {
  currentDate.value = dayjs(currentDate.value).subtract(1, 'year').toDate()
}

const handleNextYear = () => {
  currentDate.value = dayjs(currentDate.value).add(1, 'year').toDate()
}

const handleCurrentYear = () => {
  currentDate.value = new Date()
}

const currentYearDisplay = computed(() => dayjs(currentDate.value).year())

const refreshData = () => {
  loadSchedules()
  loadYearCounts()
}

const handleExportCommand = (command: string) => {
  if (command === 'schedule') {
    handleGlobalExport()
  } else if (command === 'db') {
    handleDbExport()
  }
}

const handleGlobalExport = async () => {
  const allSchedules = await getAllSchedulesExport()
  exportCSV(allSchedules, 'global_schedule_export.csv')
}

const handleDbExport = () => {
  exportDatabaseToFile()
}

const handleImportSchedule = (file: any) => {
  importCSV(file.raw, async (data) => {
    try {
      const res = await importSchedules(data)
      alert(res.message)
      refreshData()
    } catch (e: any) {
      alert(t('calendar.import_failed', { message: e.message }))
    }
  })
}

watch(currentDate, () => {
  loadSchedules()
  loadYearCounts()
})

watch(viewMode, () => {
  if (viewMode.value === 'year') {
    loadYearCounts()
  } else {
      loadSchedules()
  }
})

onMounted(() => {
  loadSchedules()
  loadYearCounts()
})
</script>


<style scoped>
.calendar-container {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 10px;
}

.toolbar-left, .toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.month-view {
  flex: 1;
  overflow: auto;
}
.date-cell {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: flex-start;
}
.date-num {
  font-weight: bold;
  margin-bottom: 5px;
}
.schedule-info {
  font-size: 12px;
  width: 100%;
}
.theme-tag {
  background-color: #ecf5ff;
  color: #409eff;
  padding: 2px 4px;
  border-radius: 4px;
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.speaker-tag {
  background-color: #f0f9eb;
  color: #67c23a;
  padding: 2px 4px;
  border-radius: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.desktop-only {
  display: block;
}

.mobile-only {
  display: none;
}

@media (max-width: 768px) {
  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }
  
  .toolbar-left, .toolbar-right {
    justify-content: center;
    width: 100%;
  }

  .view-toggles .el-radio-button__inner {
    padding: 8px 15px;
  }

  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: block;
  }

  .mobile-dots {
    color: var(--el-color-primary);
    font-size: 20px;
    font-weight: bold;
    line-height: 10px;
    margin-top: 5px;
    text-align: center;
    width: 100%;
  }
}

.year-view {
  padding: 20px;
}
.year-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
}
.mini-month {
  border: 1px solid #ebeef5;
  border-radius: 4px;
  padding: 10px;
  text-align: center;
}
.mini-cal-placeholder {
  height: 150px;
  background-color: #f5f7fa;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  cursor: pointer;
  color: #909399;
}
.mini-month:hover {
  border-color: #409eff;
}
.count-badge {
  color: #409eff;
  font-weight: bold;
  font-size: 14px;
  margin-bottom: 5px;
}
.empty-badge {
  color: #909399;
  font-size: 12px;
  margin-bottom: 5px;
}
.click-hint {
  font-size: 10px;
  color: #c0c4cc;
}
.year-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

/* 编号标签样式 */
.id-badge {
  display: inline-block;
  background-color: #409eff;
  color: white;
  font-size: 10px;
  font-weight: bold;
  padding: 1px 5px;
  border-radius: 10px;
  margin-right: 4px;
}

/* 月视图日历中的小编号标签 */
.id-badge-small {
  display: inline-block;
  background-color: #409eff;
  color: white;
  font-size: 9px;
  font-weight: bold;
  padding: 0px 4px;
  border-radius: 8px;
  margin-right: 2px;
}

/* 年视图主题编号列表样式 */
.theme-ids {
  margin-top: 8px;
  font-size: 11px;
  color: #606266;
}
.theme-id-label {
  color: #909399;
}
.theme-id-list {
  color: #409eff;
  font-weight: 500;
}
</style>
