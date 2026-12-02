import { isAxiosError } from 'axios'
import { useForm } from 'react-hook-form'
import { useAuth } from '@/auth'
import Input from '@/components/ui/Input'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import { FormItem, Form } from '@/components/ui/Form'
import type { SignInCredential } from '@/@types/auth'

const SignInForm = () => {
    const { signIn } = useAuth()
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<SignInCredential>()

    const submit = async (values: SignInCredential) => {
        try {
            await signIn({ ...values, loginId: values.loginId.trim() })
        } catch (error) {
            const invalid =
                isAxiosError(error) && error.response?.status === 401
            setError('root', {
                message: invalid
                    ? '아이디 또는 비밀번호를 확인해 주세요.'
                    : '로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.',
            })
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
                htmlFor="login-id"
                invalid={!!errors.loginId}
                errorMessage={errors.loginId?.message}
            >
                <Input
                    id="login-id"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-required="true"
                    aria-invalid={!!errors.loginId}
                    {...register('loginId', {
                        validate: (value) =>
                            Boolean(value.trim()) || '아이디를 입력해 주세요.',
                    })}
                />
            </FormItem>
            <FormItem
                label="비밀번호"
                htmlFor="login-password"
                invalid={!!errors.password}
                errorMessage={errors.password?.message}
            >
                <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    aria-required="true"
                    aria-invalid={!!errors.password}
                    {...register('password', {
                        required: '비밀번호를 입력해 주세요.',
                    })}
                />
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
                로그인
            </Button>
        </Form>
    )
}

export default SignInForm
