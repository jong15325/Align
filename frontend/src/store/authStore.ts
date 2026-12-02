import { create } from 'zustand'
import type { Member } from '@/@types/auth'

type Session = {
    member: Member | null
    phase: 'checking' | 'ready' | 'error'
    revision: number
    requests: AbortController
}

export const useSession = create<Session>(() => ({
    member: null,
    phase: 'checking',
    revision: 0,
    requests: new AbortController(),
}))

export function resetSession(phase: 'checking' | 'ready') {
    const { requests, revision } = useSession.getState()
    requests.abort()
    useSession.setState({
        member: null,
        phase,
        revision: revision + 1,
        requests: new AbortController(),
    })
}
