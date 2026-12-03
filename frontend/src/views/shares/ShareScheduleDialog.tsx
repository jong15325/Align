import { useRef, useState } from 'react'
import {
    HiOutlineArrowTopRightOnSquare,
    HiOutlineCheck,
    HiOutlineClipboardDocument,
    HiOutlineLink,
    HiOutlineShare,
    HiOutlineXMark,
} from 'react-icons/hi2'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerRadioOption from '@/components/shared/planner/PlannerRadioOption'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import Input from '@/components/ui/Input'
import Radio from '@/components/ui/Radio'
import type {
    ScheduleShareItem,
    ScheduleShareOptions,
} from '@/services/ScheduleShareService'
import { formatPlanDate } from '@/views/schedule/scheduleTime'
import SharedScheduleView from './SharedScheduleView'
import useScheduleShareLink from './useScheduleShareLink'

type Props = {
    planDate: string
    serverNow: string
    items: ScheduleShareItem[]
    onRefreshDay: () => Promise<unknown>
    onClose: () => void
}

const expiresFormatter = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
})
const visibilityChoices = [
    { showTitles: false, label: '시간만', description: '일정 이름 숨김' },
    {
        showTitles: true,
        label: '시간과 제목',
        description: '일정 이름 공개',
    },
]

const ShareScheduleDialog = ({
    planDate,
    serverNow,
    items,
    onRefreshDay,
    onClose,
}: Props) => {
    const [options, setOptions] = useState<ScheduleShareOptions>({
        showTitles: false,
        expiresInDays: 7,
    })
    const preview = options.showTitles
        ? items
        : items.map((item) => ({ ...item, title: null }))
    const share = useScheduleShareLink(
        planDate,
        serverNow,
        options,
        preview,
        onRefreshDay,
    )
    const title = useRef<HTMLHeadingElement>(null)
    const copyButton = useRef<HTMLButtonElement>(null)
    const close = () => {
        if (!share.pending) onClose()
    }
    const updateOptions = (next: Partial<ScheduleShareOptions>) => {
        setOptions((previous) => ({ ...previous, ...next }))
        share.clearNotice()
    }
    const copied = share.notice === 'copied' && !!share.reusableLink
    const replacing = !!share.active && !share.reusableLink
    return (
        <PlannerDialog
            isOpen
            width={850}
            closable={false}
            closeTimeoutMS={0}
            aria={{ labelledby: 'share-title', modal: true }}
            onRequestClose={close}
            onAfterOpen={() => title.current?.focus()}
        >
            <div className="planner-dialog-title flex items-center gap-2 [&_h2]:text-xl">
                <span className="planner-marker">
                    <HiOutlineShare aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 ref={title} id="share-title" tabIndex={-1}>
                        시간표 공유
                    </h2>
                    <p className="text-sm font-normal">
                        {formatPlanDate(planDate)}
                    </p>
                </div>
                <PlannerButton
                    type="button"
                    size="sm"
                    variant="plain"
                    className="size-11 shrink-0"
                    aria-label="공유 설정 닫기"
                    disabled={!!share.pending}
                    icon={<HiOutlineXMark aria-hidden="true" />}
                    onClick={close}
                />
            </div>
            <div className="planner-grid">
                <section
                    className="planner-section"
                    aria-labelledby="share-settings-heading"
                >
                    <h3 id="share-settings-heading">
                        <span className="planner-marker">
                            <HiOutlineLink aria-hidden="true" />
                        </span>
                        공개 설정
                    </h3>
                    <fieldset className="min-w-0" disabled={!!share.pending}>
                        <legend className="mb-2 font-semibold">
                            공개 범위
                        </legend>
                        <Radio.Group
                            className="grid min-w-0 grid-cols-2 gap-1.5"
                            name="share-visibility"
                            value={String(options.showTitles)}
                            disabled={!!share.pending}
                            onChange={(value: string) =>
                                updateOptions({ showTitles: value === 'true' })
                            }
                        >
                            {visibilityChoices.map(
                                ({ showTitles, label, description }) => (
                                    <PlannerRadioOption
                                        key={label}
                                        value={String(showTitles)}
                                        label={label}
                                        description={description}
                                    />
                                ),
                            )}
                        </Radio.Group>
                    </fieldset>
                    <fieldset className="min-w-0" disabled={!!share.pending}>
                        <legend className="mb-2 font-semibold">
                            유효 기간
                        </legend>
                        <Radio.Group
                            className="grid min-w-0 grid-cols-3 gap-1.5"
                            name="share-expiry"
                            value={options.expiresInDays}
                            disabled={!!share.pending}
                            onChange={(
                                expiresInDays: ScheduleShareOptions['expiresInDays'],
                            ) => updateOptions({ expiresInDays })}
                        >
                            {[1, 7, 30].map((days) => (
                                <PlannerRadioOption
                                    key={days}
                                    value={days}
                                    label={days + '일'}
                                />
                            ))}
                        </Radio.Group>
                    </fieldset>
                    <p className="text-sm">
                        링크를 가진 사람은 누구나 발급 시점의 시간표를 볼 수
                        있어요. 같은 날짜의 새 링크를 만들면 기존 링크는
                        종료돼요.
                    </p>
                    <div className="space-y-3">
                        {share.active && (
                            <p className="text-sm">
                                현재 공유 중 ·{' '}
                                {share.active.showTitles
                                    ? '시간과 제목'
                                    : '시간만'}
                                <br />
                                {expiresFormatter.format(
                                    new Date(share.active.expiresAt),
                                )}
                                까지
                            </p>
                        )}
                        {(share.reusableLink || share.active) && (
                            <div className="flex flex-wrap items-center justify-between gap-x-2">
                                {share.reusableLink && (
                                    <a
                                        href={share.reusableLink}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex min-h-11 items-center gap-1 font-semibold text-sky-700 underline dark:text-sky-300"
                                    >
                                        받는 화면 보기{' '}
                                        <HiOutlineArrowTopRightOnSquare aria-hidden="true" />
                                    </a>
                                )}
                                {share.active && (
                                    <PlannerButton
                                        type="button"
                                        size="sm"
                                        tone="danger"
                                        variant="plain"
                                        className="min-h-11"
                                        disabled={!!share.pending}
                                        loading={share.pending === 'revoke'}
                                        onClick={() => {
                                            copyButton.current?.focus()
                                            void share.run('revoke')
                                        }}
                                    >
                                        공유 중지
                                    </PlannerButton>
                                )}
                            </div>
                        )}
                        <p className="text-sm empty:hidden" role="status">
                            {!share.resolved &&
                                !share.error &&
                                '공유 상태를 확인하고 있어요.'}
                            {copied && '공유 링크를 복사했어요.'}
                            {share.notice === 'manual' &&
                                share.reusableLink &&
                                '아래 주소를 선택해 직접 복사해 주세요.'}
                            {share.notice === 'revoked' && '공유를 중지했어요.'}
                        </p>
                        {share.notice === 'manual' && share.reusableLink && (
                            <Input
                                readOnly
                                size="sm"
                                aria-label="공유 링크 주소"
                                value={share.reusableLink}
                                onFocus={(event) =>
                                    event.currentTarget.select()
                                }
                            />
                        )}
                        {share.error && (
                            <div className="space-y-2">
                                <div role="alert">
                                    <Alert type="danger" duration={0}>
                                        {share.error}
                                    </Alert>
                                </div>
                                {!share.resolved && (
                                    <PlannerButton
                                        type="button"
                                        size="sm"
                                        onClick={share.retry}
                                    >
                                        다시 확인
                                    </PlannerButton>
                                )}
                            </div>
                        )}
                    </div>
                </section>
                <aside className="min-w-0">
                    <SharedScheduleView
                        heading="공유 미리보기"
                        planDate={planDate}
                        serverNow={serverNow}
                        items={preview}
                    />
                </aside>
            </div>
            <PlannerDialogActions>
                <PlannerButton
                    type="button"
                    disabled={!!share.pending}
                    onClick={close}
                >
                    취소
                </PlannerButton>
                <PlannerButton
                    ref={copyButton}
                    type="button"
                    tone="accent"
                    variant="solid"
                    className="!px-1.5 !py-1 !leading-tight break-keep whitespace-normal"
                    disabled={!share.resolved || !!share.pending}
                    loading={share.pending === 'copy'}
                    icon={
                        copied ? (
                            <HiOutlineCheck aria-hidden="true" />
                        ) : (
                            <HiOutlineClipboardDocument aria-hidden="true" />
                        )
                    }
                    onClick={() => void share.run('copy')}
                >
                    {copied
                        ? '복사 완료'
                        : replacing
                          ? '새 링크로 교체하고 복사'
                          : '링크 복사'}
                </PlannerButton>
            </PlannerDialogActions>
        </PlannerDialog>
    )
}

export default ShareScheduleDialog
