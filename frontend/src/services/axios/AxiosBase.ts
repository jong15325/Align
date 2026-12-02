import axios from 'axios'
import appConfig from '@/configs/app.config'
import { resetSession, useSession } from '@/store/authStore'

declare module 'axios' {
    interface AxiosRequestConfig {
        alignSessionSignal?: AbortSignal
    }
}

const AxiosBase = axios.create({
    timeout: 60000,
    baseURL: appConfig.apiPrefix,
})

type CsrfToken = { headerName: string; token: string }

const csrfTokens = new WeakMap<AbortSignal, Promise<CsrfToken>>()

export function getCsrfToken(signal: AbortSignal) {
    const existing = csrfTokens.get(signal)
    if (existing) return existing
    const pending = AxiosBase.get<CsrfToken>('/auth/csrf', { signal })
        .then(({ data }) => data)
        .catch((error: unknown) => {
            csrfTokens.delete(signal)
            throw error
        })
    csrfTokens.set(signal, pending)
    return pending
}

AxiosBase.interceptors.response.use(undefined, (error: unknown) => {
    if (axios.isAxiosError(error)) {
        const { member, requests } = useSession.getState()
        const status = error.response?.status
        const sessionSignal =
            error.config?.alignSessionSignal ?? error.config?.signal
        if (sessionSignal === requests.signal) {
            if (status === 403) csrfTokens.delete(requests.signal)
            if (member && status === 401) resetSession('ready')
            if (member && status === 403) resetSession('checking')
        }
    }
    return Promise.reject(error)
})

export default AxiosBase
