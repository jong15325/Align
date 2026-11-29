import { useId } from 'react'
import useSWR from 'swr'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Select from '@/components/ui/Select'
import { getTags, tagsKey } from '@/services/TagService'

type Props = {
    value: string[]
    onChange: (tagIds: string[]) => void
    disabled?: boolean
    inputId?: string
}

const TagPicker = ({ value, onChange, disabled, inputId }: Props) => {
    const generatedId = useId()
    const { data, error, isLoading, mutate } = useSWR(tagsKey, getTags)
    const options = (data ?? []).map(({ id, name }) => ({
        value: id,
        label: name,
    }))
    const selected = value.map((id) => {
        const option = options.find((item) => item.value === id)
        return option ?? { value: id, label: data ? '삭제된 태그' : '태그' }
    })

    return (
        <div className="min-w-0">
            <Select
                isMulti
                inputId={inputId ?? generatedId}
                aria-label={inputId ? undefined : '태그'}
                isDisabled={disabled || !data}
                isLoading={isLoading}
                options={options}
                classNames={{
                    multiValue: () => 'select-multi-value max-w-full min-w-0',
                    multiValueLabel: () => 'select-multi-value-label min-w-0',
                    multiValueRemove: () =>
                        'select-multi-value-remove shrink-0',
                }}
                formatOptionLabel={(option) => (
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                        {option.label}
                    </span>
                )}
                value={selected}
                placeholder="태그 선택"
                noOptionsMessage={() => '선택할 태그가 없습니다.'}
                loadingMessage={() => '태그를 불러오는 중입니다.'}
                styles={{
                    multiValue: () => ({ maxWidth: '100%', minWidth: 0 }),
                    multiValueLabel: () => ({
                        minWidth: 0,
                        overflowWrap: 'anywhere',
                        whiteSpace: 'normal',
                    }),
                }}
                onChange={(items) => onChange(items.map((item) => item.value))}
            />
            {error && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p role="alert" className="text-sm text-error">
                        태그를 불러오지 못했습니다.
                    </p>
                    <PlannerButton
                        type="button"
                        size="xs"
                        disabled={disabled}
                        onClick={() => void mutate()}
                    >
                        다시 불러오기
                    </PlannerButton>
                </div>
            )}
        </div>
    )
}

export default TagPicker
