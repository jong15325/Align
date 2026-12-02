import AuthPageLink from '@/components/layouts/AuthLayout/AuthPageLink'
import SignUpForm from './components/SignUpForm'

const SignUp = () => {
    return (
        <>
            <h1 className="mb-5 text-2xl lg:mb-7 lg:text-3xl">회원가입</h1>
            <SignUpForm />
            <AuthPageLink prompt="이미 계정이 있나요?" to="/sign-in">
                로그인<span className="hidden lg:inline">으로 돌아가기</span>
            </AuthPageLink>
        </>
    )
}

export default SignUp
