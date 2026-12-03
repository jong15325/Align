import { useId, type ComponentType } from 'react'
import { components, type MultiValueRemoveProps } from 'react-select'
import useSWR from 'swr'
import PlannerButton from '@/components/shared/planner/PlannerButton'
import Select from '@/components/ui/Select'
import { getTags, tagsKey, type Tag } from '@/services/TagService'
import TagBadge from './TagBadge'

type Props = {
    value: string[]
    onChange: (tagIds: string[]) => void
    disabled?: boolean
    inputId?: string
}

type TagOption = { value: string; label: string; tag?: Tag }
type TagRemoveProps = MultiValueRemoveProps<TagOption, true>

const MultiValueRemove =
    components.MultiValueRemove as ComponentType<TagRemoveProps>

const TagRemove = (props: TagRemoveProps) => (
    <MultiValueRemove
        {...props}
        innerProps={{
            ...props.innerProps,
            'aria-label': `${props.data.label} 태그 해제`,
        }}
    />
)

const TagPicker = ({ value, onChange, disabled, inputId }: Props) => {
    const generatedId = useId()
    const { data, error, isLoading, mutate } = useSWR(tagsKey, getTags)
    const options = (data ?? []).map((tag) => ({
        value: tag.id,
        label: tag.name,
        tag,
    }))
    const selected = value.map((id) => {
        const option = options.find((item) => item.value === id)
        return (
            option ?? {
                value: id,
                label: data ? '삭제된 태그' : '태그',
                tag: undefined,
            }
        )
    })

    return (
        <div className="min-w-0">
            <Select<TagOption, true>
                isMulti
                className="planner-tag-select"
                inputId={inputId ?? generatedId}
                aria-label={inputId ? undefined : '태그'}
                isDisabled={disabled || !data}
                isLoading={isLoading}
                options={options}
                components={{ MultiValueRemove: TagRemove }}
                classNames={{
                    multiValue: () =>
                        'flex items-center gap-0.5 m-0.5 pr-1 max-w-full min-w-0',
                    multiValueLabel: () => 'min-w-0',
                    multiValueRemove: () =>
                        'select-multi-value-remove shrink-0',
                }}
                formatOptionLabel={(option) =>
                    option.tag ? <TagBadge tag={option.tag} /> : option.label
                }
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
