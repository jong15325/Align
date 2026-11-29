import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isAxiosError } from 'axios'
import useSWR, { useSWRConfig } from 'swr'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import PlannerDialog from '@/components/shared/planner/PlannerDialog'
import Alert from '@/components/ui/Alert'
import { Form, FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import {
    createTag,
    deleteTag,
    getTags,
    isTagRelatedKey,
    renameTag,
    tagsKey,
} from '@/services/TagService'
import type { Tag } from '@/services/TagService'
import {
    scheduleErrorMessage,
    scheduleErrorStatus,
} from '../schedule/scheduleErrors'

const TagManagerDialog = ({ onClose }: { onClose: () => void }) => {
    const headingId = useId()
    const inputId = useId()
    const errorId = useId()
    const deleteHeadingId = useId()
    const deleteConfirmationId = useId()
    const nameInput = useRef<HTMLInputElement>(null)
    const cancelDelete = useRef<HTMLButtonElement>(null)
    const deleteTrigger = useRef<HTMLButtonElement>(null)
    const inFlight = useRef(false)
    const {
        data,
        error: listError,
        mutate: refreshTags,
    } = useSWR(tagsKey, getTags)
    const { mutate } = useSWRConfig()
    const [name, setName] = useState('')
    const [editing, setEditing] = useState<Tag>()
    const [deleting, setDeleting] = useState<Tag>()
    const [pending, setPending] = useState(false)
    const [error, setError] = useState('')
    const [reviewRequired, setReviewRequired] = useState(false)

    const close = () => {
        if (!inFlight.current) onClose()
    }

    const resetForm = (restoreDeleteFocus = false) => {
        setEditing(undefined)
        setDeleting(undefined)
        setName('')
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
        setError('')
        setReviewRequired(false)
        requestAnimationFrame(() => nameInput.current?.focus())
    }

    const confirm = (tag: Tag, trigger: HTMLButtonElement) => {
        deleteTrigger.current = trigger
        setDeleting(tag)
        setEditing(undefined)
        setName('')
        setError('')
        setReviewRequired(false)
        requestAnimationFrame(() => cancelDelete.current?.focus())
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
            if (deletingTag) setDeleting(current)
            else setEditing(current)
            setError(
                '태그가 먼저 변경되었습니다. 최신 이름 ' +
                    current.name +
                    '을 확인하고 다시 시도해 주세요.',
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
        const text = name.trim()
        if (!text || text.length > 40) {
            setError('태그 이름을 1~40자로 입력해 주세요.')
            nameInput.current?.focus()
            return
        }
        void run(
            async () => {
                const saved = editing
                    ? await renameTag(editing, text)
                    : await createTag(text)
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
        <div
            id={deleteConfirmationId}
            role="group"
            aria-labelledby={deleteHeadingId}
            className="mt-1.5 flex min-w-0 flex-col gap-2 rounded-lg bg-rose-50 p-3 dark:bg-rose-950/30"
        >
            <h3
                id={deleteHeadingId}
                className="text-sm font-semibold [overflow-wrap:anywhere]"
            >
                {deleting.name} 태그 삭제
            </h3>
            <p className="text-sm">
                일정, 할 일, 반복 루틴에서 이 태그의 지정이 해제됩니다.
            </p>
            {errorMessage}
            <div className="flex flex-wrap justify-end gap-2">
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
                    {reviewRequired ? '최신 태그 불러오기' : '태그 삭제'}
                </PlannerButton>
            </div>
        </div>
    )

    return (
        <PlannerDialog
            isOpen
            aria={{ labelledby: headingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            shouldCloseOnOverlayClick={false}
            onAfterOpen={() => nameInput.current?.focus()}
            onRequestClose={close}
        >
            <h2 id={headingId} className="planner-dialog-title">
                태그 관리
            </h2>
            <div className="flex min-w-0 flex-col gap-4" aria-busy={pending}>
                <Form noValidate onSubmit={save}>
                    <FormItem
                        className="!mb-0"
                        htmlFor={inputId}
                        label={editing ? '새 태그 이름' : '태그 이름'}
                    >
                        <div className="flex min-w-0 items-center gap-2">
                            <Input
                                ref={nameInput}
                                required
                                id={inputId}
                                maxLength={40}
                                value={name}
                                className="min-w-0 flex-1"
                                disabled={Boolean(deleting)}
                                readOnly={pending}
                                aria-describedby={
                                    !deleting && error ? errorId : undefined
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
                            <PlannerButton
                                type="submit"
                                variant="solid"
                                tone={reviewRequired ? 'warning' : 'accent'}
                                className="shrink-0 whitespace-nowrap !px-3"
                                disabled={Boolean(deleting)}
                                loading={pending && !deleting}
                            >
                                {reviewRequired && !deleting
                                    ? '최신 태그 불러오기'
                                    : editing
                                      ? '이름 저장'
                                      : '태그 추가'}
                            </PlannerButton>
                        </div>
                    </FormItem>
                    {editing && (
                        <div className="mt-2 flex justify-end">
                            <PlannerButton
                                type="button"
                                size="sm"
                                variant="plain"
                                disabled={pending}
                                onClick={() => resetForm()}
                            >
                                이름 변경 취소
                            </PlannerButton>
                        </div>
                    )}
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
                    visibleTags.length ? (
                        <ul
                            aria-label="공통 태그"
                            className="divide-y divide-gray-200 rounded-xl border border-gray-200 px-2.5 dark:divide-gray-700 dark:border-gray-700 sm:px-3"
                        >
                            {visibleTags.map((tag) => (
                                <li key={tag.id} className="min-w-0 py-1.5">
                                    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                                        <span className="min-w-0 font-semibold text-gray-900 [overflow-wrap:anywhere] dark:text-gray-100">
                                            {tag.name}
                                        </span>
                                        <div className="flex shrink-0 gap-1">
                                            <PlannerButton
                                                type="button"
                                                size="sm"
                                                variant="plain"
                                                className="whitespace-nowrap !px-2"
                                                disabled={
                                                    pending || Boolean(deleting)
                                                }
                                                aria-label={
                                                    tag.name + ' 이름 바꾸기'
                                                }
                                                onClick={() => edit(tag)}
                                            >
                                                이름 바꾸기
                                            </PlannerButton>
                                            <PlannerButton
                                                type="button"
                                                size="sm"
                                                variant="plain"
                                                className="whitespace-nowrap !px-2"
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
                                            >
                                                삭제
                                            </PlannerButton>
                                        </div>
                                    </div>
                                    {deleting?.id === tag.id &&
                                        deleteConfirmation}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>등록된 태그가 없습니다.</p>
                    )
                ) : (
                    !listError && <p role="status">태그를 불러오는 중입니다.</p>
                )}
            </div>
            <div className="planner-dialog-actions">
                <PlannerButton type="button" disabled={pending} onClick={close}>
                    닫기
                </PlannerButton>
            </div>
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
