import { Navigate, Outlet, useSearchParams } from 'react-router'
import appConfig from '@/configs/app.config'
import { REDIRECT_URL_KEY } from '@/constants/app.constant'
import { useAuth } from '@/auth'

const PublicRoute = () => {
    const { authenticated } = useAuth()
    const [params] = useSearchParams()
    if (!authenticated) return <Outlet />

    const target = params.get(REDIRECT_URL_KEY)
    let destination = appConfig.authenticatedEntryPath
    if (
        target?.startsWith('/') &&
        !target.startsWith('//') &&
        !target.includes('\\')
    ) {
        try {
            const url = new URL(target, window.location.origin)
            if (
                url.origin === window.location.origin &&
                !url.pathname.startsWith('//') &&
                !['/sign-in', '/sign-up'].includes(url.pathname)
            ) {
                destination = url.pathname + url.search + url.hash
            }
        } catch {
            // Fall back to today's schedule for malformed URLs.
        }
    }
    return <Navigate replace to={destination} />
}

export default PublicRoute
