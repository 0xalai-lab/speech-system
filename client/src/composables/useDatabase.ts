import { ref } from 'vue'
import { useApi } from './useApi'

const isReady = ref(false)
const { get, post, del, API_URL, getAuthHeaders } = useApi()

export const useDatabase = () => {
    const initDatabase = async () => {
        try {
            await get('/speakers')
            isReady.value = true
        } catch (e) {
            console.error("Backend not reachable", e)
        }
    }

    // --- 排班相关API ---

    const getSchedulesForMonth = async (year: number, month: number) => {
        return await get(`/schedules/month?year=${year}&month=${month}`)
    }

    const getSchedulesForWeek = async (start: string, end: string) => {
        return await get(`/schedules/week?start=${start}&end=${end}`)
    }

    const getUpcomingSchedules = async () => {
        return await get('/schedules/upcoming')
    }

    const getYearStats = async (year: number) => {
        return await get(`/stats/year?year=${year}`)
    }

    const getAllSchedulesExport = async () => {
        return await get('/schedules/export')
    }

    const checkConflict = async (themeId: number, date: string, excludeDate?: string) => {
        const excludeParam = excludeDate ? `&exclude_date=${encodeURIComponent(excludeDate)}` : ''
        const result = await get(`/schedules/check-conflict?theme_id=${themeId}&date=${date}${excludeParam}`)
        return result.conflict
    }

    const getNextScheduleTheme = async (date: string) => {
        return await get(`/schedules/next-theme?date=${date}`)
    }

    // --- 通用CRUD方法 ---

    const getItems = async (resource: string) => {
        return await get(`/${resource}`)
    }

    const createItem = async (resource: string, data: any) => {
        return await post(`/${resource}`, data)
    }

    const deleteItem = async (resource: string, id: any) => {
        return await del(`/${resource}/${id}`)
    }

    const updateSchedule = async (data: any) => {
        return await post('/schedule', data)
    }

    const batchGenerateSchedules = async (data: any) => {
        return await post('/schedules/batch-generate', data)
    }

    const deleteSchedule = async (date: string) => {
        return await del(`/schedule/${date}`)
    }

    const exportDatabaseToFile = async () => {
        // Use global i18n instance for translation in this alert
        const t = (await import('@/i18n')).default.global.t
        alert(t('error.database_export_server'))
    }

    const importSchedules = async (data: any[]) => {
        return await post('/schedules/import', data)
    }

    // --- 备份相关API ---

    const createBackup = async () => {
        return await post('/admin/backup')
    }

    const getBackups = async () => {
        return await get('/admin/backups')
    }

    const restoreBackup = async (filename: string) => {
        return await post(`/admin/restore/${filename}`)
    }

    const deleteBackup = async (filename: string) => {
        return await del(`/admin/backup/${filename}`)
    }

    // --- 日志 API ---
    const getLogs = async () => {
        return await get('/logs')
    }

    return {
        initDatabase,
        isReady,
        getSchedulesForMonth,
        getSchedulesForWeek,
        getYearStats,
        getAllSchedulesExport,
        checkConflict,
        getNextScheduleTheme,
        getItems,
        createItem,
        deleteItem,
        updateSchedule,
        batchGenerateSchedules,
        deleteSchedule,
        importSchedules,
        exportDatabaseToFile,
        createBackup,
        getBackups,
        restoreBackup,
        deleteBackup,
        API_URL,
        getAuthHeaders,
        getLogs,
        getUpcomingSchedules
    }
}
