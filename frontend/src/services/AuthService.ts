import ApiService from './ApiService'
import endpointConfig from '@/configs/endpoint.config'
import type {
    SignInCredential,
    SignUpCredential,
    Member,
    ForgotPassword,
    ResetPassword,
} from '@/@types/auth'

export const apiGetMember = () =>
    ApiService.fetchDataWithAxios<Member>({ url: '/auth/me' })

export const apiSignIn = (values: SignInCredential) =>
    ApiService.fetchDataWithAxios<void, URLSearchParams>({
        url: '/auth/sign-in',
        method: 'post',
        data: new URLSearchParams(values),
    })

export const apiSignUp = (values: SignUpCredential) =>
    ApiService.fetchDataWithAxios<Member>({
        url: '/auth/sign-up',
        method: 'post',
        data: values,
    })

export const apiSignOut = () =>
    ApiService.fetchDataWithAxios<void>({
        url: '/auth/sign-out',
        method: 'post',
    })

export async function apiForgotPassword<T>(data: ForgotPassword) {
    return ApiService.fetchDataWithAxios<T>({
        url: endpointConfig.forgotPassword,
        method: 'post',
        data,
    })
}

export async function apiResetPassword<T>(data: ResetPassword) {
    return ApiService.fetchDataWithAxios<T>({
        url: endpointConfig.resetPassword,
        method: 'post',
        data,
    })
}
