import Papa from 'papaparse'

export const useCSV = () => {
    const exportCSV = (data: any[], filename: string) => {
        const csv = Papa.unparse(data)
        // Add BOM for Excel compatibility
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = filename
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
    }

    const importCSV = (file: File, callback: (data: any[]) => void) => {
        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                if (results.errors && results.errors.length > 0) {
                    console.error("CSV Parse Errors", results.errors)
                }
                callback(results.data)
            },
            error: (error) => {
                console.error("CSV Read Error", error)
            }
        })
    }

    return { exportCSV, importCSV }
}
