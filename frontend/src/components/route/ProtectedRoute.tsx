import appConfig from '@/configs/app.config'
import { REDIRECT_URL_KEY } from '@/constants/app.constant'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/auth'

const { unAuthenticatedEntryPath } = appConfig

const ProtectedRoute = () => {
    const { authenticated } = useAuth()

    const { pathname, search, hash } = useLocation()

    if (!authenticated) {
        const target = pathname + search + hash
        const redirect =
            target === '/'
                ? ''
                : new URLSearchParams({ [REDIRECT_URL_KEY]: target }).toString()
        return (
            <Navigate
                replace
                to={{ pathname: unAuthenticatedEntryPath, search: redirect }}
            />
        )
    }

    return <Outlet />
}

export default ProtectedRoute
