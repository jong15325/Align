import AxiosBase, { getCsrfToken } from './axios/AxiosBase'
import { useSession } from '@/store/authStore'
import type { AxiosRequestConfig } from 'axios'

const ApiService = {
    async fetchDataWithAxios<
        Response = unknown,
        Request = Record<string, unknown>,
    >(config: AxiosRequestConfig<Request>) {
        const { signal } = useSession.getState().requests
        const method = config.method?.toLowerCase() ?? 'get'
        let headers = config.headers
        if (!['get', 'head', 'options'].includes(method)) {
            const { headerName, token } = await getCsrfToken(signal)
            headers = { ...headers, [headerName]: token }
        }
        const response = await AxiosBase.request<Response>({
            ...config,
            headers,
            signal,
        })
        return response.data
    },
}

export default ApiService
