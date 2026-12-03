import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isAxiosError } from 'axios'
import {
    HiOutlineCheck,
    HiOutlinePencilSquare,
    HiOutlinePlus,
    HiOutlineTrash,
} from 'react-icons/hi2'
import useSWR, { useSWRConfig } from 'swr'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerDialog, {
    PlannerDialogActions,
} from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import { Form } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Radio from '@/components/ui/Radio'
import {
    createTag,
    deleteTag,
    getTags,
    isTagRelatedKey,
    tagsKey,
    updateTag,
} from '@/services/TagService'
import type { Tag, TagColor } from '@/services/TagService'
import {
    scheduleErrorMessage,
    scheduleErrorStatus,
} from '../schedule/scheduleErrors'
import TagBadge from './TagBadge'

const colorNames: Record<TagColor, string> = {
    blue: '파랑',
    teal: '청록',
    green: '초록',
    orange: '주황',
    pink: '분홍',
    purple: '보라',
}

const nameKey = (name: string) =>
    name.trim().normalize('NFKC').toLowerCase().normalize('NFKC').trim()

const TagManagerDialog = ({ onClose }: { onClose: () => void }) => {
    const headingId = useId()
    const inputId = useId()
    const colorId = useId()
    const duplicateId = useId()
    const errorId = useId()
    const deleteHeadingId = useId()
    const deleteConfirmationId = useId()
    const nameInput = useRef<HTMLInputElement>(null)
    const cancelDelete = useRef<HTMLButtonElement>(null)
    const confirmation = useRef<HTMLDivElement>(null)
    const deleteTrigger = useRef<HTMLButtonElement>(null)
    const inFlight = useRef(false)
    const {
        data,
        error: listError,
        mutate: refreshTags,
    } = useSWR(tagsKey, getTags)
    const { mutate } = useSWRConfig()
    const [name, setName] = useState('')
    const [color, setColor] = useState<TagColor>('teal')
    const [editing, setEditing] = useState<Tag>()
    const [deleting, setDeleting] = useState<Tag>()
    const [pending, setPending] = useState(false)
    const [error, setError] = useState('')
    const [reviewRequired, setReviewRequired] = useState(false)
    const trimmed = name.trim()
    const key = nameKey(trimmed)
    const duplicate = Boolean(
        key &&
            data?.some(
                (tag) => tag.id !== editing?.id && nameKey(tag.name) === key,
            ),
    )

    const close = () => {
        if (!inFlight.current) onClose()
    }

    const resetForm = (restoreDeleteFocus = false) => {
        setEditing(undefined)
        setDeleting(undefined)
        setName('')
        setColor('teal')
        setError('')
        setReviewRequired(false)
        const trigger = deleteTrigger.current
        deleteTrigger.current = null
        requestAnimationFrame(() => {
            const destination =
                restoreDeleteFocus && trigger?.isConnected
                    ? trigger
                    : nameInput.current
            destination?.focus()
        })
    }

    const edit = (tag: Tag) => {
        setEditing(tag)
        setName(tag.name)
        setColor(tag.color)
        setError('')
        setReviewRequired(false)
        requestAnimationFrame(() => nameInput.current?.focus())
    }

    const confirm = (tag: Tag, trigger: HTMLButtonElement) => {
        deleteTrigger.current = trigger
        setDeleting(tag)
        setEditing(undefined)
        setName('')
        setColor('teal')
        setError('')
        setReviewRequired(false)
        requestAnimationFrame(() => {
            cancelDelete.current?.focus({ preventScroll: true })
            confirmation.current?.scrollIntoView({ block: 'nearest' })
        })
    }

    const refreshConflict = async (tag: Tag, deletingTag: boolean) => {
        try {
            const tags = await getTags()
            await refreshTags(tags, { revalidate: false })
            const current = tags.find(({ id }) => id === tag.id)
            if (!current) {
                resetForm()
                setError('태그가 이미 삭제되었습니다.')
                return
            }
            if (deletingTag) {
                setDeleting(current)
            } else {
                setEditing(current)
                if (color === tag.color) setColor(current.color)
                if (trimmed === tag.name) setName(current.name)
            }
            setError(
                '태그가 먼저 변경되었습니다. 최신 태그 ‘' +
                    current.name +
                    '’(' +
                    colorNames[current.color] +
                    ')을 확인하고 다시 시도해 주세요.',
            )
        } catch (failure) {
            setReviewRequired(true)
            setError(
                scheduleErrorMessage(
                    failure,
                    '최신 태그를 불러오지 못했습니다.',
                ),
            )
        }
    }

    const run = async (
        action: () => Promise<void>,
        fallback: string,
        target: Tag | undefined,
        deletingTag = false,
    ) => {
        if (inFlight.current) return
        inFlight.current = true
        setPending(true)
        setError('')
        try {
            if (reviewRequired && target) {
                setReviewRequired(false)
                await refreshConflict(target, deletingTag)
            } else {
                await action()
            }
        } catch (failure) {
            const status = scheduleErrorStatus(failure)
            const code = isAxiosError<{ code?: string }>(failure)
                ? failure.response?.data?.code
                : undefined
            if (target && (status === 404 || code === 'TAG_VERSION_CONFLICT')) {
                await refreshConflict(target, deletingTag)
                void mutate(isTagRelatedKey)
            } else {
                setError(scheduleErrorMessage(failure, fallback))
            }
        } finally {
            inFlight.current = false
            setPending(false)
        }
    }

    const save = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (deleting || inFlight.current) return
        if (!reviewRequired && duplicate) return
        if (!reviewRequired && (!trimmed || trimmed.length > 40)) {
            setError('태그 이름을 1~40자로 입력해 주세요.')
            nameInput.current?.focus()
            return
        }
        void run(
            async () => {
                const saved = editing
                    ? await updateTag(editing, trimmed, color)
                    : await createTag(trimmed, color)
                await refreshTags(
                    (tags) =>
                        tags?.some(({ id }) => id === saved.id)
                            ? tags.map((tag) =>
                                  tag.id === saved.id ? saved : tag,
                              )
                            : [...(tags ?? []), saved],
                    { revalidate: false },
                )
                void refreshTags()
                void mutate(isTagRelatedKey)
                resetForm()
            },
            '태그를 저장하지 못했습니다.',
            editing,
        )
    }

    const remove = (tag: Tag) => {
        void run(
            async () => {
                await deleteTag(tag)
                await refreshTags(
                    (tags) => tags?.filter(({ id }) => id !== tag.id),
                    { revalidate: false },
                )
                void refreshTags()
                void mutate(isTagRelatedKey)
                resetForm()
            },
            '태그를 삭제하지 못했습니다.',
            tag,
            true,
        )
    }

    const errorMessage = error && (
        <div id={errorId} role="alert">
            <Alert
                type="danger"
                duration={0}
                className="[overflow-wrap:anywhere]"
            >
                {error}
            </Alert>
        </div>
    )
    const visibleTags =
        deleting && data && !data.some(({ id }) => id === deleting.id)
            ? [...data, deleting]
            : data
    const deleteConfirmation = deleting && (
        <Alert
            ref={confirmation}
            type="danger"
            duration={0}
            className="planner-tag-confirm"
        >
            <div
                id={deleteConfirmationId}
                role="group"
                aria-labelledby={deleteHeadingId}
            >
                <strong id={deleteHeadingId}>
                    ‘{deleting.name}’ 태그를 삭제할까요?
                </strong>
                <p>태그만 해제되고 일정, 할 일, 반복 루틴은 그대로 남아요.</p>
                {errorMessage}
                <div className="planner-tag-controls flex-wrap">
                    <PlannerButton
                        ref={cancelDelete}
                        type="button"
                        size="sm"
                        disabled={pending}
                        onClick={() => resetForm(true)}
                    >
                        취소
                    </PlannerButton>
                    <PlannerButton
                        type="button"
                        size="sm"
                        variant="solid"
                        tone={reviewRequired ? 'warning' : 'danger'}
                        loading={pending}
                        onClick={() => remove(deleting)}
                    >
                        {reviewRequired ? '최신 태그 불러오기' : '삭제'}
                    </PlannerButton>
                </div>
            </div>
        </Alert>
    )

    return (
        <PlannerDialog
            isOpen
            aria={{ labelledby: headingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            onAfterOpen={() => nameInput.current?.focus()}
            onRequestClose={() => {
                if (inFlight.current) return
                if (deleting) resetForm(true)
                else close()
            }}
        >
            <h2 id={headingId} className="planner-dialog-title">
                태그 관리
            </h2>
            <div className="planner-tag-manager" aria-busy={pending}>
                <Form
                    noValidate
                    containerClassName="planner-tag-editor"
                    onSubmit={save}
                >
                    <div>
                        <label htmlFor={inputId} className="planner-tag-label">
                            태그 이름
                        </label>
                        <Input
                            ref={nameInput}
                            required
                            id={inputId}
                            maxLength={40}
                            value={name}
                            autoComplete="off"
                            placeholder="예: 독서"
                            invalid={duplicate}
                            aria-invalid={duplicate}
                            disabled={Boolean(deleting)}
                            readOnly={pending}
                            aria-describedby={
                                duplicate
                                    ? duplicateId
                                    : !deleting && error
                                      ? errorId
                                      : undefined
                            }
                            onChange={(event) => {
                                setName(event.currentTarget.value)
                                setError('')
                            }}
                            onKeyDown={(event) => {
                                if (
                                    event.key === 'Enter' &&
                                    event.nativeEvent.isComposing
                                ) {
                                    event.preventDefault()
                                }
                            }}
                        />
                        {duplicate && (
                            <p
                                className="mt-1.5 text-sm text-rose-800 dark:text-rose-300"
                                id={duplicateId}
                                role="alert"
                            >
                                이미 사용 중인 태그 이름이에요.
                            </p>
                        )}
                    </div>
                    <div role="radiogroup" aria-labelledby={colorId}>
                        <div id={colorId} className="planner-tag-label">
                            태그 색상
                        </div>
                        <Radio.Group
                            name={colorId}
                            className="planner-tag-palette"
                            value={color}
                            disabled={pending || Boolean(deleting)}
                            onChange={setColor}
                        >
                            {(Object.keys(colorNames) as TagColor[]).map(
                                (tint) => (
                                    <Radio
                                        key={tint}
                                        value={tint}
                                        className={
                                            'planner-swatch planner-tint-' +
                                            tint
                                        }
                                    >
                                        <span
                                            className="planner-swatch-dot"
                                            aria-hidden="true"
                                        >
                                            {color === tint && (
                                                <HiOutlineCheck />
                                            )}
                                        </span>
                                        {colorNames[tint]}
                                    </Radio>
                                ),
                            )}
                        </Radio.Group>
                    </div>
                    <div
                        className="planner-tag-submit"
                        data-review={reviewRequired && !deleting}
                    >
                        <div
                            className="planner-tag-sample"
                            role="group"
                            aria-label="태그 미리보기"
                        >
                            <span>미리보기</span>
                            <TagBadge
                                tag={{ name: trimmed || '새 태그', color }}
                            />
                        </div>
                        <div className="planner-tag-controls">
                            {editing && (
                                <PlannerButton
                                    type="button"
                                    size="sm"
                                    disabled={pending}
                                    onClick={() => resetForm()}
                                >
                                    취소
                                </PlannerButton>
                            )}
                            <PlannerButton
                                type="submit"
                                size="sm"
                                variant="solid"
                                tone={
                                    reviewRequired && !deleting
                                        ? 'warning'
                                        : 'accent'
                                }
                                icon={
                                    reviewRequired ? undefined : editing ? (
                                        <HiOutlineCheck />
                                    ) : (
                                        <HiOutlinePlus />
                                    )
                                }
                                disabled={
                                    Boolean(deleting) ||
                                    (!reviewRequired && (!trimmed || duplicate))
                                }
                                loading={pending && !deleting}
                            >
                                {reviewRequired && !deleting
                                    ? '최신 태그 불러오기'
                                    : editing
                                      ? '저장'
                                      : '추가'}
                            </PlannerButton>
                        </div>
                    </div>
                </Form>
                {!deleting && errorMessage}
                {listError && (
                    <div className="flex flex-wrap items-center gap-2">
                        <p role="alert">태그 목록을 불러오지 못했습니다.</p>
                        <PlannerButton
                            type="button"
                            size="sm"
                            disabled={pending}
                            onClick={() => void refreshTags()}
                        >
                            다시 불러오기
                        </PlannerButton>
                    </div>
                )}
                {visibleTags ? (
                    <section>
                        <h3 className="planner-tag-heading">
                            내 태그 <span>{visibleTags.length}</span>
                        </h3>
                        {!visibleTags.length && (
                            <p className="planner-tag-empty">
                                아직 등록한 태그가 없어요.
                            </p>
                        )}
                        <ul
                            aria-label="태그 목록"
                            className="planner-managed-tags"
                        >
                            {visibleTags.map((tag) => (
                                <li key={tag.id}>
                                    <div
                                        className="planner-managed-row"
                                        data-editing={editing?.id === tag.id}
                                    >
                                        <TagBadge tag={tag} />
                                        <div className="planner-tag-controls">
                                            <PlannerButton
                                                type="button"
                                                size="sm"
                                                variant="plain"
                                                title="수정"
                                                icon={<HiOutlinePencilSquare />}
                                                disabled={
                                                    pending || Boolean(deleting)
                                                }
                                                aria-label={tag.name + ' 변경'}
                                                onClick={() => edit(tag)}
                                            />
                                            <PlannerButton
                                                type="button"
                                                size="sm"
                                                variant="plain"
                                                tone="danger"
                                                title="삭제"
                                                icon={<HiOutlineTrash />}
                                                disabled={
                                                    pending || Boolean(deleting)
                                                }
                                                aria-label={tag.name + ' 삭제'}
                                                aria-expanded={
                                                    deleting?.id === tag.id
                                                }
                                                aria-controls={
                                                    deleting?.id === tag.id
                                                        ? deleteConfirmationId
                                                        : undefined
                                                }
                                                onClick={(event) =>
                                                    confirm(
                                                        tag,
                                                        event.currentTarget,
                                                    )
                                                }
                                            />
                                        </div>
                                    </div>
                                    {deleting?.id === tag.id &&
                                        deleteConfirmation}
                                </li>
                            ))}
                        </ul>
                    </section>
                ) : (
                    !listError && <p role="status">태그를 불러오는 중입니다.</p>
                )}
            </div>
            <PlannerDialogActions>
                <PlannerButton type="button" disabled={pending} onClick={close}>
                    닫기
                </PlannerButton>
            </PlannerDialogActions>
        </PlannerDialog>
    )
}

const TagManagerButton = () => {
    const [open, setOpen] = useState(false)

    return (
        <>
            <PlannerButton
                type="button"
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
            >
                태그 관리
            </PlannerButton>
            {open && <TagManagerDialog onClose={() => setOpen(false)} />}
        </>
    )
}

export default TagManagerButton
