import { createContext } from 'react'
import type { Member, SignInCredential } from '@/@types/auth'

type Auth = {
    authenticated: boolean
    member: Member | null
    authority: string[]
    signIn: (values: SignInCredential) => Promise<void>
    signOut: () => Promise<void>
}

export default createContext<Auth | undefined>(undefined)
