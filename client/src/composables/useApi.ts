import { ElMessage } from 'element-plus'
import router from '@/router'
import i18n from '@/i18n'

const API_URL = import.meta.env.VITE_API_URL || '/api'

// API请求配置接口
interface ApiRequestConfig {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
    body?: any
    headers?: Record<string, string>
    skipAuth?: boolean
}

// API响应接口
interface ApiResponse<T = any> {
    data?: T
    error?: string
    message?: string
}

export const useApi = () => {
    const t = i18n.global.t
    /**
     * 获取认证头部
     */
    const getAuthHeaders = (): Record<string, string> => {
        const token = sessionStorage.getItem('token')
        return {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        }
    }

    /**
     * 刷新访问令牌
     */
    const refreshToken = async (): Promise<boolean> => {
        try {
            const response = await fetch(`${API_URL}/refresh-token`, {
                method: 'POST',
                credentials: 'include', // 包含Cookie中的refresh token
                headers: { 'Content-Type': 'application/json' }
            })

            if (response.ok) {
                const data = await response.json()
                if (data.token) {
                    sessionStorage.setItem('token', data.token)
                    return true
                }
            }
            return false
        } catch (error) {
            console.error('Token refresh failed:', error)
            return false
        }
    }

    /**
     * 处理认证错误
     */
    const handleAuthError = async (response: Response, retryFn: () => Promise<Response>): Promise<Response> => {
        // 如果是401错误,尝试刷新token
        if (response.status === 401) {
            const refreshed = await refreshToken()
            if (refreshed) {
                // Token刷新成功,重试原始请求
                return await retryFn()
            } else {
                // Token刷新失败,跳转到登录页
                sessionStorage.removeItem('token')
                sessionStorage.removeItem('isAuthenticated')
                router.push('/login')
                ElMessage.error(t('error.login_expired'))
            }
        }
        return response
    }

    /**
     * 统一的API请求方法
     */
    const request = async <T = any>(
        endpoint: string,
        config: ApiRequestConfig = {}
    ): Promise<T> => {
        const {
            method = 'GET',
            body,
            headers = {},
            skipAuth = false
        } = config

        const url = `${API_URL}${endpoint}`

        // 构建请求配置
        const fetchConfig: RequestInit = {
            method,
            headers: skipAuth
                ? { 'Content-Type': 'application/json', ...headers }
                : { ...getAuthHeaders(), ...headers },
            credentials: 'include' // 包含Cookie
        }

        // 添加请求体
        if (body) {
            fetchConfig.body = JSON.stringify(body)
        }

        // 发送请求
        const makeRequest = async (): Promise<Response> => {
            return await fetch(url, fetchConfig)
        }

        try {
            let response = await makeRequest()

            // 处理认证错误
            if (response.status === 401 && !skipAuth) {
                response = await handleAuthError(response, makeRequest)
            }

            // 解析响应
            const contentType = response.headers.get('content-type')
            let data: ApiResponse<T>

            if (contentType && contentType.includes('application/json')) {
                data = await response.json()
            } else {
                data = { error: await response.text() }
            }

            // 处理错误响应
            if (!response.ok) {
                const errorMessage = data.error || data.message || t('error.request_failed', { status: response.status })

                // 显示错误提示
                if (response.status === 403) {
                    ElMessage.error(t('error.permission_denied'))
                } else if (response.status === 404) {
                    ElMessage.error(t('error.resource_not_found'))
                } else if (response.status >= 500) {
                    ElMessage.error(t('error.server_error'))
                } else {
                    ElMessage.error(errorMessage)
                }

                throw new Error(errorMessage)
            }

            // 返回数据
            return data.data !== undefined ? data.data : data as T
        } catch (error) {
            // 网络错误处理
            if (error instanceof TypeError && error.message.includes('fetch')) {
                ElMessage.error(t('error.network_error'))
                throw new Error('Network connection failed')
            }
            throw error
        }
    }

    /**
     * GET请求
     */
    const get = <T = any>(endpoint: string, config?: Omit<ApiRequestConfig, 'method' | 'body'>): Promise<T> => {
        return request<T>(endpoint, { ...config, method: 'GET' })
    }

    /**
     * POST请求
     */
    const post = <T = any>(endpoint: string, body?: any, config?: Omit<ApiRequestConfig, 'method' | 'body'>): Promise<T> => {
        return request<T>(endpoint, { ...config, method: 'POST', body })
    }

    /**
     * PUT请求
     */
    const put = <T = any>(endpoint: string, body?: any, config?: Omit<ApiRequestConfig, 'method' | 'body'>): Promise<T> => {
        return request<T>(endpoint, { ...config, method: 'PUT', body })
    }

    /**
     * DELETE请求
     */
    const del = <T = any>(endpoint: string, config?: Omit<ApiRequestConfig, 'method' | 'body'>): Promise<T> => {
        return request<T>(endpoint, { ...config, method: 'DELETE' })
    }

    return {
        request,
        get,
        post,
        put,
        del,
        getAuthHeaders,
        API_URL
    }
}
