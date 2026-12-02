import { useEffect, useRef, useState } from 'react'
import {
    apiCreateScheduleShare,
    apiGetPublicScheduleShare,
    apiGetScheduleShare,
    apiRevokeScheduleShare,
} from '@/services/ScheduleShareService'
import type {
    ScheduleShareItem,
    ScheduleShareMetadata,
    ScheduleShareOptions,
} from '@/services/ScheduleShareService'
import {
    scheduleErrorMessage,
    scheduleErrorStatus,
} from '@/views/schedule/scheduleErrors'

type ActiveShare = ScheduleShareMetadata & {
    issued?: {
        token: string
        expiresInDays: ScheduleShareOptions['expiresInDays']
        previewKey: string
    }
}
type LinkAction = 'copy' | 'revoke'
type Notice = 'copied' | 'manual' | 'revoked'

const shareUrl = (token: string) =>
    new URL('/share/' + encodeURIComponent(token), window.location.origin).href

const useScheduleShareLink = (
    planDate: string,
    serverNow: string,
    options: ScheduleShareOptions,
    preview: ScheduleShareItem[],
    onRefreshDay: () => Promise<unknown>,
) => {
    const [metadata, setMetadata] = useState<ActiveShare | null>()
    const [attempt, setAttempt] = useState(0)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState<Notice>()
    const [pending, setPending] = useState<LinkAction>()
    const operation = useRef<AbortController | null>(null)

    useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        apiGetScheduleShare(planDate, signal).then(
            (share) => {
                if (!signal.aborted) setMetadata(share)
            },
            (cause: unknown) => {
                if (!signal.aborted) {
                    setError(
                        scheduleErrorMessage(
                            cause,
                            '공유 상태를 확인하지 못했습니다.',
                        ),
                    )
                }
            },
        )
        return () => {
            controller.abort()
            operation.current?.abort()
        }
    }, [planDate, attempt])

    const active =
        metadata && Date.parse(metadata.expiresAt) > Date.parse(serverNow)
            ? metadata
            : null
    const previewKey = JSON.stringify(preview)
    const reusableToken =
        active?.issued &&
        active.showTitles === options.showTitles &&
        active.issued.expiresInDays === options.expiresInDays &&
        active.issued.previewKey === previewKey
            ? active.issued.token
            : undefined

    const run = async (action: LinkAction) => {
        if (operation.current || metadata === undefined) return
        const controller = new AbortController()
        const { signal } = controller
        operation.current = controller
        setPending(action)
        setError('')
        setNotice(undefined)
        try {
            if (action === 'revoke') {
                await apiRevokeScheduleShare(planDate, signal)
                if (!signal.aborted) {
                    setMetadata(null)
                    setNotice('revoked')
                }
                return
            }

            let token = reusableToken
            if (token) {
                const published = await apiGetPublicScheduleShare(token, signal)
                if (signal.aborted) return
                if (!published) {
                    setError(
                        '공유 상태가 바뀌었어요. 확인한 뒤 다시 복사해 주세요.',
                    )
                    setMetadata(undefined)
                    setAttempt((value) => value + 1)
                    return
                }
            } else {
                const { token: issuedToken, ...created } =
                    await apiCreateScheduleShare(
                        planDate,
                        { ...options, preview },
                        signal,
                    )
                if (signal.aborted) return
                token = issuedToken
                setMetadata({
                    ...created,
                    issued: {
                        token,
                        expiresInDays: options.expiresInDays,
                        previewKey,
                    },
                })
            }
            try {
                await navigator.clipboard.writeText(shareUrl(token))
                if (!signal.aborted) setNotice('copied')
            } catch {
                if (!signal.aborted) setNotice('manual')
            }
        } catch (cause) {
            if (!signal.aborted) {
                if (action === 'copy' && reusableToken) {
                    setError(
                        '기존 공유 링크를 확인하지 못했어요. 다시 복사해 주세요.',
                    )
                    return
                }
                if (action === 'copy' && scheduleErrorStatus(cause) === 409) {
                    setError(
                        '시간표가 변경됐어요. 미리보기를 확인한 뒤 다시 복사해 주세요.',
                    )
                    try {
                        await onRefreshDay()
                    } catch {
                        if (!signal.aborted)
                            setError(
                                '변경된 시간표를 불러오지 못했어요. 창을 닫고 시간표를 다시 불러와 주세요.',
                            )
                    }
                    return
                }
                setError(
                    scheduleErrorMessage(
                        cause,
                        action === 'copy'
                            ? '공유 링크를 만들지 못했습니다.'
                            : '공유를 중지하지 못했습니다.',
                    ),
                )
                // A lost response can follow a committed change.
                setMetadata(undefined)
                setAttempt((value) => value + 1)
            }
        } finally {
            if (!signal.aborted) setPending(undefined)
            operation.current = null
        }
    }

    return {
        active,
        reusableLink: reusableToken ? shareUrl(reusableToken) : undefined,
        pending,
        notice,
        error,
        resolved: metadata !== undefined,
        run,
        retry: () => {
            setError('')
            setAttempt((value) => value + 1)
        },
        clearNotice: () => setNotice(undefined),
    }
}

export default useScheduleShareLink
