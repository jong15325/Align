import { useEffect, useId } from 'react'
import type { ReactNode, Ref } from 'react'
import Checkbox from '@/components/ui/Checkbox'
import { FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Radio from '@/components/ui/Radio'
import TagPicker from '@/views/tags/TagPicker'
import type { RoutineDayOffset } from '@/services/RoutineService'
import { allRoutineWeekdays, routineWeekdays } from './routineRule'
import type { RoutineRuleDraft, RoutineRuleFieldError } from './routineRule'

type Props = {
    value: RoutineRuleDraft
    onChange: (value: RoutineRuleDraft) => void
    disabled?: boolean
    error?: RoutineRuleFieldError
    titleRef?: Ref<HTMLInputElement>
    afterTitle?: ReactNode
}

const legendClass = 'mb-1 font-semibold text-gray-900 dark:text-gray-100'
const optionsClass = 'flex flex-wrap gap-x-4 gap-y-1'
const optionClass = 'min-h-11 !m-0'

const RoutineRuleFields = ({
    value,
    onChange,
    disabled,
    error,
    titleRef,
    afterTitle,
}: Props) => {
    const prefix = useId()
    const invalidId = error ? prefix + '-' + error.field : undefined
    const errorId = prefix + '-error'

    useEffect(() => {
        if (invalidId) document.getElementById(invalidId)?.focus()
    }, [error, invalidId])

    const update = (patch: Partial<RoutineRuleDraft>) =>
        onChange({ ...value, ...patch })
    const inputProps = (field: RoutineRuleFieldError['field']) => ({
        id: prefix + '-' + field,
        'aria-invalid': error?.field === field || undefined,
        'aria-describedby': error?.field === field ? errorId : undefined,
    })
    const renderError = (field: RoutineRuleFieldError['field']) =>
        error?.field === field && (
            <p id={errorId} className="mt-1 text-error" role="alert">
                {error.message}
            </p>
        )

    const renderTime = (
        label: string,
        field: 'startTime' | 'endTime',
        day: 'startDay' | 'endDay',
    ) => (
        <div className="min-w-0 space-y-2">
            <fieldset className="min-w-0">
                <legend className="sr-only">{label} 날짜</legend>
                <Radio.Group
                    name={prefix + '-' + day}
                    value={value[day]}
                    className={optionsClass}
                    onChange={(offset: RoutineDayOffset) =>
                        update({ [day]: offset })
                    }
                >
                    <Radio className={optionClass} value={0}>
                        당일
                    </Radio>
                    <Radio className={optionClass} value={1}>
                        다음 날
                    </Radio>
                </Radio.Group>
            </fieldset>
            <FormItem
                className="!mb-0 min-w-0"
                label={label}
                htmlFor={inputProps(field).id}
            >
                <Input
                    required
                    {...inputProps(field)}
                    type="time"
                    className="min-w-0 max-w-full"
                    invalid={error?.field === field}
                    value={value[field]}
                    onChange={(event) =>
                        update({ [field]: event.currentTarget.value })
                    }
                />
                {renderError(field)}
            </FormItem>
        </div>
    )

    return (
        <fieldset disabled={disabled} className="min-w-0 space-y-4">
            <FormItem
                className="!mb-0"
                label="제목"
                htmlFor={inputProps('title').id}
            >
                <Input
                    required
                    {...inputProps('title')}
                    ref={titleRef}
                    maxLength={200}
                    invalid={error?.field === 'title'}
                    value={value.title}
                    onChange={(event) =>
                        update({ title: event.currentTarget.value })
                    }
                />
                {renderError('title')}
            </FormItem>
            {afterTitle}
            <fieldset className="min-w-0">
                <legend className={legendClass}>반복 요일</legend>
                <Radio.Group
                    name={prefix + '-repeat'}
                    value={value.everyDay ? 'daily' : 'weekdays'}
                    className={optionsClass}
                    onChange={(repeat: 'daily' | 'weekdays') =>
                        update({ everyDay: repeat === 'daily' })
                    }
                >
                    <Radio className={optionClass} value="daily">
                        매일
                    </Radio>
                    <Radio className={optionClass} value="weekdays">
                        요일 선택
                    </Radio>
                </Radio.Group>
                {!value.everyDay && (
                    <fieldset
                        className="mt-1 grid min-w-0 grid-cols-4 gap-x-2 sm:grid-cols-7"
                        aria-describedby={
                            error?.field === 'weekdays' ? errorId : undefined
                        }
                    >
                        <legend className="sr-only">반복할 요일 선택</legend>
                        {allRoutineWeekdays.map((day, index) => (
                            <Checkbox
                                key={day}
                                {...(index === 0 ? inputProps('weekdays') : {})}
                                className={optionClass}
                                aria-label={routineWeekdays[day] + '요일'}
                                checked={value.weekdays.includes(day)}
                                onChange={(_, event) =>
                                    update({
                                        weekdays: event.currentTarget.checked
                                            ? [...value.weekdays, day]
                                            : value.weekdays.filter(
                                                  (selected) =>
                                                      selected !== day,
                                              ),
                                    })
                                }
                            >
                                {routineWeekdays[day]}
                            </Checkbox>
                        ))}
                    </fieldset>
                )}
                {renderError('weekdays')}
            </fieldset>
            <fieldset className="min-w-0">
                <legend className={legendClass}>시간 배치</legend>
                <Radio.Group
                    name={prefix + '-timing'}
                    value={value.timed ? 'timed' : 'untimed'}
                    className={optionsClass}
                    onChange={(timing: 'timed' | 'untimed') =>
                        update({ timed: timing === 'timed' })
                    }
                >
                    <Radio className={optionClass} value="untimed">
                        시간 미정
                    </Radio>
                    <Radio className={optionClass} value="timed">
                        시간 지정
                    </Radio>
                </Radio.Group>
            </fieldset>
            {value.timed && (
                <>
                    {renderTime('시작 시각', 'startTime', 'startDay')}
                    <div>
                        <Checkbox
                            className={optionClass}
                            checked={value.includeEnd}
                            onChange={(_, event) =>
                                update({
                                    includeEnd: event.currentTarget.checked,
                                })
                            }
                        >
                            종료 시각 지정 (선택)
                        </Checkbox>
                        {value.includeEnd &&
                            renderTime('종료 시각', 'endTime', 'endDay')}
                    </div>
                    <fieldset className="min-w-0">
                        <legend className={legendClass}>시작 방식</legend>
                        <Radio.Group
                            name={prefix + '-start-mode'}
                            value={value.autoStart ? 'automatic' : 'manual'}
                            className={optionsClass}
                            onChange={(mode: 'manual' | 'automatic') =>
                                update({ autoStart: mode === 'automatic' })
                            }
                        >
                            <Radio className={optionClass} value="manual">
                                직접 시작
                            </Radio>
                            <Radio className={optionClass} value="automatic">
                                자동 시작
                            </Radio>
                        </Radio.Group>
                    </fieldset>
                </>
            )}
            <FormItem
                label="태그"
                htmlFor={prefix + '-tags'}
                className="!mb-0 min-w-0"
            >
                <TagPicker
                    inputId={prefix + '-tags'}
                    value={value.tagIds}
                    disabled={disabled}
                    onChange={(tagIds) => update({ tagIds })}
                />
            </FormItem>
        </fieldset>
    )
}

export default RoutineRuleFields
