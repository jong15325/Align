import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import {
    HiOutlineCalendarDays,
    HiOutlineClock,
    HiOutlineLockClosed,
} from 'react-icons/hi2'
import Header from '@/components/template/Header'
import Card from '@/components/ui/Card'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import { apiGetPublicScheduleShare } from '@/services/ScheduleShareService'
import type { PublicScheduleShare } from '@/services/ScheduleShareService'
import SharedScheduleView from './SharedScheduleView'

type ShareState =
    | { phase: 'loading' | 'unavailable' | 'error' }
    | { phase: 'ready'; share: PublicScheduleShare }

const koreanDate = new Intl.DateTimeFormat('ko-KR', {
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
})
const koreanWeekday = new Intl.DateTimeFormat('ko-KR', {
    weekday: 'long',
    timeZone: 'UTC',
})
const seoulTimestamp = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
})

function PublicScheduleContent({ token }: { token?: string }) {
    const [state, setState] = useState<ShareState>({
        phase: token ? 'loading' : 'unavailable',
    })
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        if (!token) return
        let request: AbortController | undefined
        let timer: number | undefined
        const clear = () => {
            request?.abort()
            window.clearTimeout(timer)
            setState({ phase: 'loading' })
        }
        const load = async () => {
            clear()
            const controller = new AbortController()
            request = controller
            try {
                const share = await apiGetPublicScheduleShare(
                    token,
                    controller.signal,
                )
                if (controller.signal.aborted) return
                if (!share) {
                    setState({ phase: 'unavailable' })
                    return
                }
                setState({ phase: 'ready', share })
                // Recheck with the server at expiry. A fast device clock must
                // not reject a valid link or trigger immediate repeated reads.
                const delay = Date.parse(share.expiresAt) - Date.now()
                timer = window.setTimeout(
                    load,
                    Math.min(2_147_483_647, delay > 0 ? delay + 250 : 60_000),
                )
            } catch {
                if (!controller.signal.aborted) setState({ phase: 'error' })
            }
        }
        const onVisibility = () => {
            if (document.visibilityState === 'visible') void load()
            else clear()
        }
        const onPageShow = (event: PageTransitionEvent) => {
            if (event.persisted) void load()
        }
        void load()
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('pageshow', onPageShow)
        window.addEventListener('pagehide', clear)
        return () => {
            request?.abort()
            window.clearTimeout(timer)
            document.removeEventListener('visibilitychange', onVisibility)
            window.removeEventListener('pageshow', onPageShow)
            window.removeEventListener('pagehide', clear)
        }
    }, [token, attempt])

    if (state.phase === 'ready') {
        const { share } = state
        const planDay = new Date(`${share.planDate}T00:00:00Z`)
        return (
            <>
                <div className="mb-4 sm:mb-5">
                    <p className="mb-1 text-sm font-semibold">
                        공유받은 시간표{' '}
                        <span aria-hidden="true" className="mx-1">
                            /
                        </span>{' '}
                        {share.planDate.slice(0, 4)}년
                    </p>
                    <h1 className="text-3xl leading-tight font-bold sm:text-4xl">
                        {koreanDate.format(planDay)}{' '}
                        <span className="font-medium text-gray-600 dark:text-gray-300">
                            {koreanWeekday.format(planDay)}
                        </span>
                    </h1>
                </div>
                <SharedScheduleView
                    planDate={share.planDate}
                    serverNow={share.createdAt}
                    items={share.items}
                />
                <div className="mt-3 flex items-start gap-1.5 px-1 text-xs">
                    <HiOutlineClock
                        aria-hidden="true"
                        className="size-4 shrink-0"
                    />
                    <div className="space-y-1">
                        <p>
                            <time dateTime={share.createdAt}>
                                {seoulTimestamp.format(
                                    new Date(share.createdAt),
                                )}
                            </time>{' '}
                            기준 시간표예요.
                        </p>
                        <p>
                            <time dateTime={share.expiresAt}>
                                {seoulTimestamp.format(
                                    new Date(share.expiresAt),
                                )}
                            </time>
                            까지 볼 수 있어요. (한국 시간)
                        </p>
                    </div>
                </div>
            </>
        )
    }

    return (
        <Card bodyClass="py-10! text-center">
            {state.phase === 'loading' ? (
                <p role="status">공유 시간표를 불러오는 중입니다.</p>
            ) : state.phase === 'unavailable' ? (
                <>
                    <HiOutlineLockClosed
                        aria-hidden="true"
                        className="mx-auto mb-4 size-10 rounded-xl bg-sky-50 p-2 text-sky-700 dark:bg-sky-950 dark:text-sky-300"
                    />
                    <h1 className="text-2xl">공유가 종료되었어요</h1>
                    <p className="mt-2">이 링크로는 시간표를 열 수 없어요.</p>
                </>
            ) : (
                <>
                    <h1 role="alert" className="text-xl">
                        공유 시간표를 불러오지 못했어요
                    </h1>
                    <PlannerButton
                        type="button"
                        size="sm"
                        className="mt-4"
                        onClick={() => setAttempt((value) => value + 1)}
                    >
                        다시 시도
                    </PlannerButton>
                </>
            )}
        </Card>
    )
}

export default function PublicSchedulePage() {
    const { token } = useParams()
    return (
        <div className="min-h-dvh bg-gray-50 dark:bg-gray-900">
            <Header
                className="static! border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
                wrapperClass="h-12! px-4! sm:h-14! sm:px-10!"
                headerStart={
                    <div className="flex items-center gap-2">
                        <HiOutlineCalendarDays
                            aria-hidden="true"
                            className="size-6 text-sky-700 dark:text-sky-300"
                        />
                        <b className="text-2xl tracking-tight text-gray-900 dark:text-gray-100">
                            Align
                        </b>
                    </div>
                }
                headerEnd={
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <HiOutlineLockClosed
                            aria-hidden="true"
                            className="size-4"
                        />
                        읽기 전용
                    </span>
                }
            />
            <main className="mx-auto max-w-[800px] px-4 pt-5 pb-8 sm:px-10 sm:pt-9">
                <PublicScheduleContent key={token ?? ''} token={token} />
            </main>
        </div>
    )
}
