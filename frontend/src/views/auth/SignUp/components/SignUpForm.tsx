import { isAxiosError } from 'axios'
import { useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router'
import Input from '@/components/ui/Input'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import { FormItem, Form } from '@/components/ui/Form'
import { apiSignUp } from '@/services/AuthService'
import type { SignUpCredential } from '@/@types/auth'

const SignUpForm = () => {
    const navigate = useNavigate()
    const { search } = useLocation()
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<SignUpCredential>()

    const submit = async (values: SignUpCredential) => {
        try {
            await apiSignUp({
                ...values,
                name: values.name.trim(),
                loginId: values.loginId.trim(),
            })
            navigate(
                { pathname: '/sign-in', search },
                { replace: true, state: { registered: true } },
            )
        } catch (error) {
            if (isAxiosError(error) && error.response?.status === 409) {
                setError(
                    'loginId',
                    { message: '이미 사용 중인 아이디입니다.' },
                    { shouldFocus: true },
                )
            } else {
                const message =
                    isAxiosError<{ message?: string }>(error) &&
                    error.response?.status === 400 &&
                    error.response.data?.message
                setError('root', {
                    message:
                        message ||
                        '가입하지 못했습니다. 잠시 후 다시 시도해 주세요.',
                })
            }
        }
    }

    return (
        <Form
            noValidate
            containerClassName="[&_.form-explain]:static! max-lg:[&_.form-item]:mb-4 max-lg:[&_.input]:text-base"
            onSubmit={handleSubmit(submit)}
        >
            <FormItem
                label="아이디"
                htmlFor="signup-login-id"
                invalid={!!errors.loginId}
                errorMessage={errors.loginId?.message}
            >
                <Input
                    id="signup-login-id"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-required="true"
                    aria-invalid={!!errors.loginId}
                    aria-describedby="id-hint"
                    {...register('loginId', {
                        validate: (value) =>
                            /^[a-z0-9][a-z0-9._-]{3,39}$/i.test(value.trim()) ||
                            '아이디 형식을 확인해 주세요.',
                    })}
                />
                <p
                    id="id-hint"
                    className="mt-1.5 text-xs leading-5 lg:mt-1 lg:text-sm"
                >
                    4~40자 · 영문·숫자로 시작 · . _ - 사용 가능
                </p>
            </FormItem>
            <FormItem
                label="이름"
                htmlFor="signup-name"
                invalid={!!errors.name}
                errorMessage={errors.name?.message}
            >
                <Input
                    id="signup-name"
                    autoComplete="name"
                    aria-required="true"
                    aria-invalid={!!errors.name}
                    {...register('name', {
                        validate: (value) => {
                            const length = Array.from(value.trim()).length
                            return (
                                (length > 0 && length <= 80) ||
                                '이름을 1~80자로 입력해 주세요.'
                            )
                        },
                    })}
                />
            </FormItem>
            <FormItem
                label="비밀번호"
                htmlFor="signup-password"
                invalid={!!errors.password}
                errorMessage={errors.password?.message}
            >
                <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    aria-required="true"
                    aria-invalid={!!errors.password}
                    aria-describedby="password-hint"
                    {...register('password', {
                        validate: (value) => {
                            if (Array.from(value).length < 12)
                                return '비밀번호를 12자 이상 입력해 주세요.'
                            return (
                                new TextEncoder().encode(value).length <= 72 ||
                                '비밀번호가 72바이트를 넘습니다.'
                            )
                        },
                    })}
                />
                <p
                    id="password-hint"
                    className="mt-1.5 text-xs leading-5 lg:mt-1 lg:text-sm"
                >
                    12자 이상
                </p>
            </FormItem>
            {errors.root && (
                <Alert showIcon type="danger" className="mb-4">
                    <span role="alert">{errors.root.message}</span>
                </Alert>
            )}
            <Button
                block
                loading={isSubmitting}
                disabled={isSubmitting}
                variant="solid"
                type="submit"
            >
                회원가입
            </Button>
        </Form>
    )
}

export default SignUpForm
