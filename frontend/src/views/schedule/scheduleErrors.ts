import { isAxiosError } from 'axios'

export const scheduleErrorStatus = (error: unknown) =>
    isAxiosError(error) ? error.response?.status : undefined

export const scheduleErrorMessage = (error: unknown, fallback: string) => {
    if (!isAxiosError<{ message?: unknown }>(error)) return fallback

    const status = error.response?.status
    const message = error.response?.data?.message
    if (
        status &&
        status >= 400 &&
        status < 500 &&
        typeof message === 'string'
    ) {
        return message
    }

    return error.response
        ? fallback
        : '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'
}
