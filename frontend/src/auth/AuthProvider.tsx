import { useEffect, useRef } from 'react'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router'
import { SWRConfig } from 'swr'
import AuthContext from './AuthContext'
import appConfig from '@/configs/app.config'
import Button from '@/components/ui/Button'
import Loading from '@/components/shared/Loading'
import { USER } from '@/constants/roles.constant'
import { apiGetMember, apiSignIn, apiSignOut } from '@/services/AuthService'
import { getCsrfToken } from '@/services/axios/AxiosBase'
import { resetSession, useSession } from '@/store/authStore'
import type { SignInCredential } from '@/@types/auth'
import type { ReactNode } from 'react'

const cacheConfig = { provider: () => new Map() }
const memberAuthority = [USER]
const guestAuthority: string[] = []

function AuthProvider({ children }: { children: ReactNode }) {
    const { member, phase, revision, requests } = useSession()
    const navigate = useNavigate()
    const channel = useRef<BroadcastChannel | null>(null)

    useEffect(() => {
        const changes = new BroadcastChannel('align-session')
        channel.current = changes
        changes.onmessage = () => resetSession('checking')
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted) resetSession('checking')
        }
        window.addEventListener('pageshow', onPageShow)
        return () => {
            changes.close()
            channel.current = null
            window.removeEventListener('pageshow', onPageShow)
        }
    }, [])

    useEffect(() => {
        if (phase !== 'checking') return
        let active = true
        apiGetMember()
            .then((member) => {
                if (active && !requests.signal.aborted) {
                    useSession.setState({ member, phase: 'ready' })
                }
            })
            .catch((error: unknown) => {
                if (!active || requests.signal.aborted) return
                const guest =
                    isAxiosError(error) && error.response?.status === 401
                useSession.setState({
                    member: null,
                    phase: guest ? 'ready' : 'error',
                })
            })
        return () => {
            active = false
        }
    }, [phase, requests])

    const sessionChanged = (nextPhase: 'checking' | 'ready') => {
        resetSession(nextPhase)
        channel.current?.postMessage('changed')
        // Security rotates the CSRF token on both login and logout.
        // A failed prefetch is retried by the next mutation.
        void getCsrfToken(useSession.getState().requests.signal).catch(() => {})
    }

    const signIn = async (values: SignInCredential) => {
        await apiSignIn(values)
        sessionChanged('checking')
    }

    const signOut = async () => {
        await apiSignOut()
        sessionChanged('ready')
        navigate(appConfig.unAuthenticatedEntryPath, { replace: true })
    }

    if (phase === 'checking') {
        return (
            <div role="status" className="h-dvh">
                <span className="sr-only">로그인 상태 확인 중</span>
                <Loading loading />
            </div>
        )
    }
    if (phase === 'error') {
        return (
            <main className="min-h-dvh flex flex-col items-center justify-center gap-4 px-5 text-center">
                <p role="alert">
                    로그인 상태를 확인하지 못했습니다. 연결을 확인해 주세요.
                </p>
                <Button onClick={() => resetSession('checking')}>
                    다시 시도
                </Button>
            </main>
        )
    }

    return (
        <AuthContext.Provider
            value={{
                authenticated: member !== null,
                member,
                authority: member ? memberAuthority : guestAuthority,
                signIn,
                signOut,
            }}
        >
            <SWRConfig key={revision} value={cacheConfig}>
                {children}
            </SWRConfig>
        </AuthContext.Provider>
    )
}

export default AuthProvider
