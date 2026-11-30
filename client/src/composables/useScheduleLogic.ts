import { useDatabase } from '@/composables/useDatabase'


export const useScheduleLogic = () => {


    const getScheduleForMonth = async (year: number, month: number) => {
        const { getSchedulesForMonth } = useDatabase()
        const res = await getSchedulesForMonth(year, month)
        return res
    }

    const checkThemeConflict = async (themeId: number, date: string, excludeDate?: string) => {
        const { checkConflict } = useDatabase()
        const conflict = await checkConflict(themeId, date, excludeDate)
        return conflict
    }

    const findNextScheduleTheme = async (date: string) => {
        const { getNextScheduleTheme } = useDatabase()
        const data = await getNextScheduleTheme(date)
        return data
    }

    return {
        getScheduleForMonth,
        checkThemeConflict,
        findNextScheduleTheme
    }
}
