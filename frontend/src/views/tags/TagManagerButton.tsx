import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isAxiosError } from 'axios'
import useSWR, { useSWRConfig } from 'swr'
import Alert from '@/components/ui/Alert'
import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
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
    const nameInput = useRef<HTMLInputElement>(null)
    const cancelDelete = useRef<HTMLButtonElement>(null)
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
    const [notice, setNotice] = useState('')
    const [reviewRequired, setReviewRequired] = useState(false)

    const close = () => {
        if (!inFlight.current) onClose()
    }

    const resetForm = () => {
        setEditing(undefined)
        setDeleting(undefined)
        setName('')
        setError('')
        setReviewRequired(false)
        requestAnimationFrame(() => nameInput.current?.focus())
    }

    const edit = (tag: Tag) => {
        setEditing(tag)
        setName(tag.name)
        setError('')
        setNotice('')
        setReviewRequired(false)
        requestAnimationFrame(() => nameInput.current?.focus())
    }

    const confirm = (tag: Tag) => {
        setDeleting(tag)
        setEditing(undefined)
        setName('')
        setError('')
        setNotice('')
        setReviewRequired(false)
        requestAnimationFrame(() => cancelDelete.current?.focus())
    }

    const refreshConflict = async (tag: Tag, deletingTag: boolean) => {
        try {
            const tags = await getTags()
            await refreshTags(tags, { revalidate: false })
            const current = tags.find(({ id }) => id === tag.id)
            if (!current) {
                setEditing(undefined)
                setDeleting(undefined)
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
        setNotice('')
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
                setNotice(saved.name + (editing ? ' 이름 변경' : ' 추가'))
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
                setNotice(tag.name + ' 삭제')
            },
            '태그를 삭제하지 못했습니다.',
            tag,
            true,
        )
    }

    return (
        <Dialog
            isOpen
            aria={{ labelledby: headingId, modal: true }}
            closable={false}
            closeTimeoutMS={0}
            bodyOpenClassName="overflow-hidden"
            overlayClassName="overflow-y-auto overscroll-contain"
            contentClassName="my-4 sm:my-8"
            shouldCloseOnOverlayClick={false}
            onAfterOpen={() => nameInput.current?.focus()}
            onRequestClose={close}
        >
            <h2 id={headingId} className="mb-4 text-xl">
                태그 관리
            </h2>
            <div className="flex min-w-0 flex-col gap-4" aria-busy={pending}>
                {deleting ? (
                    <div className="flex flex-col gap-2">
                        <h3 className="text-base [overflow-wrap:anywhere]">
                            {deleting.name} 태그 삭제
                        </h3>
                        <p>
                            이 태그의 지정이 모두 제거됩니다. 일정, 할 일, 반복
                            루틴은 유지됩니다.
                        </p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <Button
                                ref={cancelDelete}
                                type="button"
                                disabled={pending}
                                onClick={resetForm}
                            >
                                취소
                            </Button>
                            <Button
                                type="button"
                                variant="solid"
                                className="bg-error hover:bg-error/90"
                                loading={pending}
                                onClick={() => remove(deleting)}
                            >
                                {reviewRequired
                                    ? '최신 태그 불러오기'
                                    : '태그 삭제'}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <Form
                        noValidate
                        className="flex flex-col gap-3"
                        onSubmit={save}
                    >
                        <FormItem
                            className="!mb-0"
                            htmlFor={inputId}
                            label={editing ? '새 태그 이름' : '태그 이름'}
                        >
                            <Input
                                ref={nameInput}
                                required
                                id={inputId}
                                maxLength={40}
                                value={name}
                                readOnly={pending}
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
                        </FormItem>
                        <div className="flex flex-wrap justify-end gap-2">
                            {editing && (
                                <Button
                                    type="button"
                                    disabled={pending}
                                    onClick={resetForm}
                                >
                                    취소
                                </Button>
                            )}
                            <Button
                                type="submit"
                                variant="solid"
                                loading={pending}
                            >
                                {reviewRequired
                                    ? '최신 태그 불러오기'
                                    : editing
                                      ? '이름 저장'
                                      : '태그 추가'}
                            </Button>
                        </div>
                    </Form>
                )}
                {error && (
                    <div role="alert">
                        <Alert
                            type="danger"
                            duration={0}
                            className="[overflow-wrap:anywhere]"
                        >
                            {error}
                        </Alert>
                    </div>
                )}
                {notice && (
                    <p role="status" className="[overflow-wrap:anywhere]">
                        {notice}
                    </p>
                )}
                {listError && (
                    <div className="flex flex-wrap items-center gap-2">
                        <p role="alert">태그 목록을 불러오지 못했습니다.</p>
                        <Button
                            type="button"
                            size="sm"
                            disabled={pending}
                            onClick={() => void refreshTags()}
                        >
                            다시 불러오기
                        </Button>
                    </div>
                )}
                {data ? (
                    data.length ? (
                        <ul
                            aria-label="공통 태그"
                            className="divide-y divide-gray-200 dark:divide-gray-700"
                        >
                            {data.map((tag) => (
                                <li
                                    key={tag.id}
                                    className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 py-2"
                                >
                                    <span className="min-w-0 grow basis-24 font-semibold [overflow-wrap:anywhere]">
                                        {tag.name}
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={
                                                pending || Boolean(deleting)
                                            }
                                            aria-label={
                                                tag.name + ' 이름 바꾸기'
                                            }
                                            onClick={() => edit(tag)}
                                        >
                                            이름 바꾸기
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={
                                                pending || Boolean(deleting)
                                            }
                                            aria-label={tag.name + ' 삭제'}
                                            onClick={() => confirm(tag)}
                                        >
                                            삭제
                                        </Button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>등록된 태그가 없습니다.</p>
                    )
                ) : (
                    !listError && <p role="status">태그를 불러오는 중입니다.</p>
                )}
                <Button
                    type="button"
                    className="self-end"
                    disabled={pending}
                    onClick={close}
                >
                    닫기
                </Button>
            </div>
        </Dialog>
    )
}

const TagManagerButton = () => {
    const [open, setOpen] = useState(false)

    return (
        <>
            <Button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
            >
                태그 관리
            </Button>
            {open && <TagManagerDialog onClose={() => setOpen(false)} />}
        </>
    )
}

export default TagManagerButton
