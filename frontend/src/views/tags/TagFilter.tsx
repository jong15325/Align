import { useId } from 'react'
import useSWR from 'swr'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Select from '@/components/ui/Select'
import { getTags, tagsKey } from '@/services/TagService'
import TagBadge from './TagBadge'

type Props = {
    value: string | null
    onChange: (tagId: string | null) => void
    className?: string
}

const TagFilter = ({ value, onChange, className }: Props) => {
    const inputId = useId()
    const { data, error, isLoading, mutate } = useSWR(tagsKey, getTags)
    const all = { value: null, label: '모든 태그', tag: undefined }
    const options = [
        all,
        ...(data ?? []).map((tag) => ({ value: tag.id, label: tag.name, tag })),
    ]

    return (
        <div className={className ?? 'min-w-0 w-full sm:w-56'}>
            <label htmlFor={inputId} className="sr-only">
                태그 필터
            </label>
            <Select
                className="planner-tag-select"
                inputId={inputId}
                isLoading={isLoading}
                isSearchable={false}
                options={options}
                formatOptionLabel={(option) =>
                    option.tag ? <TagBadge tag={option.tag} /> : option.label
                }
                value={
                    options.find((option) => option.value === value) ?? {
                        value,
                        label: data ? '삭제된 태그' : '선택된 태그',
                        tag: undefined,
                    }
                }
                getOptionValue={(option) => option.value ?? ''}
                onChange={(option) => onChange(option?.value ?? null)}
            />
            {error && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p role="alert" className="text-sm text-error">
                        태그를 불러오지 못했습니다.
                    </p>
                    <PlannerButton
                        type="button"
                        size="xs"
                        onClick={() => void mutate()}
                    >
                        다시 불러오기
                    </PlannerButton>
                </div>
            )}
        </div>
    )
}

export default TagFilter
