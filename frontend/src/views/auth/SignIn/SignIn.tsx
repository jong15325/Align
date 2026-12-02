import { useLocation } from 'react-router'
import AuthPageLink from '@/components/layouts/AuthLayout/AuthPageLink'
import Alert from '@/components/ui/Alert'
import SignInForm from './components/SignInForm'

const SignIn = () => {
    const { state } = useLocation()
    return (
        <>
            <h1 className="mb-5 text-2xl lg:mb-7 lg:text-3xl">로그인</h1>
            {state?.registered && (
                <Alert showIcon type="success" className="mb-5">
                    <span role="status">
                        회원가입이 완료되었습니다. 가입한 아이디로 로그인해
                        주세요.
                    </span>
                </Alert>
            )}
            <SignInForm />
            <AuthPageLink prompt="처음이신가요?" to="/sign-up">
                회원가입
            </AuthPageLink>
        </>
    )
}

export default SignIn
