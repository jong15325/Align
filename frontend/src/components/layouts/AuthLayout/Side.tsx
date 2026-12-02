import { TbCalendarCheck } from 'react-icons/tb'
import Card from '@/components/ui/Card'
import type { CommonProps } from '@/@types/common'

const Side = ({ children }: CommonProps) => (
    <main className="flex flex-1 bg-gray-50 p-4 dark:bg-gray-900 sm:p-6 lg:bg-white lg:dark:bg-gray-800">
        <div className="flex min-w-0 flex-1 flex-col items-center">
            <div className="my-auto w-full max-w-md py-4 max-sm:max-w-[calc(var(--container-phone)-2rem)] lg:max-w-[400px] lg:px-4">
                <div className="mb-5 flex items-center gap-2.5 lg:hidden">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-neutral">
                        <TbCalendarCheck
                            aria-hidden="true"
                            className="size-6"
                        />
                    </span>
                    <span className="heading-text text-2xl font-bold tracking-tight">
                        Align
                    </span>
                </div>
                <Card
                    className="dark:border-gray-700 lg:contents"
                    bodyClass="p-5 sm:p-8 lg:contents"
                >
                    {children}
                </Card>
            </div>
        </div>
        <div className="relative hidden flex-1 rounded-3xl lg:block xl:max-w-[520px] 2xl:max-w-[720px]">
            <img
                src="/img/others/auth-side-bg.png"
                alt=""
                className="absolute inset-0 h-full w-full rounded-3xl object-cover"
            />
        </div>
    </main>
)

export default Side
