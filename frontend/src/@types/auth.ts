export type SignInCredential = {
    loginId: string
    password: string
}

export type SignUpCredential = SignInCredential & { name: string }

export type Member = {
    id: number
    loginId: string
    name: string
}

export type ForgotPassword = { email: string }
export type ResetPassword = { password: string }
