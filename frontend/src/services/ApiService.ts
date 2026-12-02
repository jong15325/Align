import AxiosBase, { getCsrfToken } from './axios/AxiosBase'
import { useSession } from '@/store/authStore'
import type { AxiosRequestConfig } from 'axios'

function scopedRequestSignal(session: AbortSignal, request?: AbortSignal) {
    if (session.aborted || request?.aborted)
        throw new DOMException('Aborted', 'AbortError')
    if (!request) return { signal: session }
    if (AbortSignal.any) return { signal: AbortSignal.any([session, request]) }

    const controller = new AbortController()
    const abort = () => controller.abort()
    session.addEventListener('abort', abort)
    request.addEventListener('abort', abort)
    return {
        signal: controller.signal,
        dispose: () => {
            session.removeEventListener('abort', abort)
            request.removeEventListener('abort', abort)
        },
    }
}

const ApiService = {
    async fetchDataWithAxios<
        Response = unknown,
        Request = Record<string, unknown>,
    >(config: AxiosRequestConfig<Request>, requestSignal?: AbortSignal) {
        const { signal } = useSession.getState().requests
        if (requestSignal?.aborted)
            throw new DOMException('Aborted', 'AbortError')
        const method = config.method?.toLowerCase() ?? 'get'
        let headers = config.headers
        if (!['get', 'head', 'options'].includes(method)) {
            const { headerName, token } = await getCsrfToken(signal)
            headers = { ...headers, [headerName]: token }
        }
        const scoped = scopedRequestSignal(signal, requestSignal)
        try {
            const response = await AxiosBase.request<Response>({
                ...config,
                headers,
                signal: scoped.signal,
                alignSessionSignal: signal,
            })
            return response.data
        } finally {
            scoped.dispose?.()
        }
    },
}

export default ApiService
