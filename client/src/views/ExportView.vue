<template>
  <div class="view-container">
    <div class="header">
      <h2>{{ $t('export.title') }}</h2>
    </div>

    <el-card class="export-card">
      <template #header>
        <div class="card-header">
          <span>{{ $t('export.title') }}</span>
        </div>
      </template>
      
      <div class="export-actions">
        <div class="action-item">
          <h4>{{ $t('nav.speakers') }}</h4>
          <el-button type="primary" @click="exportSpeakers">{{ $t('export.export_csv') }}</el-button>
        </div>
        
        <div class="action-item">
          <h4>{{ $t('nav.themes') }}</h4>
          <el-button type="primary" @click="exportThemes">{{ $t('export.export_csv') }}</el-button>
        </div>
        
        <div class="action-item">
          <h4>{{ $t('nav.songs') }}</h4>
          <el-button type="primary" @click="exportSongs">{{ $t('export.export_csv') }}</el-button>
        </div>
        
        <div class="action-item">
          <h4>{{ $t('nav.calendar') }}</h4>
          <el-button type="success" @click="exportSchedule">{{ $t('export.export_csv') }}</el-button>
        </div>
        
        <div class="action-item">
          <h4>{{ $t('calendar.export_db_backup') }}</h4>
          <el-button type="info" @click="exportDb">{{ $t('export.export_button') }}</el-button>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useDatabase } from '../composables/useDatabase'
import { useCSV } from '../composables/useCSV'

const { getItems, getAllSchedulesExport, exportDatabaseToFile } = useDatabase()
const { exportCSV } = useCSV()

const exportSpeakers = async () => {
  const data = await getItems('speakers')
  exportCSV(data, 'speakers_export.csv')
}

const exportThemes = async () => {
  const data = await getItems('themes')
  exportCSV(data, 'themes_export.csv')
}

const exportSongs = async () => {
  const data = await getItems('songs')
  exportCSV(data, 'songs_export.csv')
}

const exportSchedule = async () => {
  const data = await getAllSchedulesExport()
  exportCSV(data, 'schedule_export.csv')
}

const exportDb = () => {
  exportDatabaseToFile()
}
</script>

<style scoped>
.view-container {
  padding: 20px;
}
.export-card {
  max-width: 600px;
}
.export-actions {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.action-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #eee;
  padding-bottom: 10px;
}
.action-item h4 {
  margin: 0;
}
</style>
