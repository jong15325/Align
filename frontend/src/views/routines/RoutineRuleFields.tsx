import { useEffect, useId } from 'react'
import type { ReactNode, Ref } from 'react'
import { HiOutlineArrowPath, HiOutlineClock } from 'react-icons/hi2'
import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import PlannerTimeField from '@/components/shared/planner/PlannerTimeField'
import Card from '@/components/ui/Card'
import Checkbox from '@/components/ui/Checkbox'
import { FormItem } from '@/components/ui/Form'
import Input from '@/components/ui/Input'
import Segment from '@/components/ui/Segment'
import Switcher from '@/components/ui/Switcher'
import TagPicker from '@/views/tags/TagPicker'
import {
    allRoutineWeekdays,
    routineWeekdays,
    formatRoutineWeekdays,
} from './routineRule'
import type { RoutineRuleDraft, RoutineRuleFieldError } from './routineRule'

type Props = {
    value: RoutineRuleDraft
    onChange: (value: RoutineRuleDraft) => void
    disabled?: boolean
    error?: RoutineRuleFieldError
    titleRef?: Ref<HTMLInputElement>
    startDateField?: ReactNode
}

const RoutineRuleFields = ({
    value,
    onChange,
    disabled,
    error,
    titleRef,
    startDateField,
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

    const weekdays = value.everyDay
        ? '매일'
        : formatRoutineWeekdays(value.weekdays) || '요일 미선택'
    const timeLabel = (time: string, day: 0 | 1) =>
        (day ? '다음 날 ' : '') + (time || '시각 미입력')
    const timeRange = value.timed
        ? [
              timeLabel(value.startTime, value.startDay),
              ...(value.includeEnd
                  ? [timeLabel(value.endTime, value.endDay)]
                  : []),
          ].join('–')
        : '시간 미정'

    return (
        <div className="planner-grid">
            <fieldset disabled={disabled} className="planner-stack">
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
                <section className="planner-section">
                    <h3>
                        <span className="planner-marker">
                            <HiOutlineArrowPath aria-hidden="true" />
                        </span>
                        반복 규칙
                    </h3>
                    <Segment
                        className="planner-segment"
                        role="group"
                        aria-label="반복 규칙"
                        value={value.everyDay ? 'daily' : 'weekdays'}
                        size="sm"
                        onChange={(repeat) =>
                            update({ everyDay: repeat === 'daily' })
                        }
                    >
                        <Segment.Item
                            value="weekdays"
                            type="button"
                            aria-pressed={!value.everyDay}
                        >
                            요일 선택
                        </Segment.Item>
                        <Segment.Item
                            value="daily"
                            type="button"
                            aria-pressed={value.everyDay}
                        >
                            매일
                        </Segment.Item>
                    </Segment>
                    {!value.everyDay && (
                        <div
                            className="planner-week"
                            role="group"
                            aria-label="반복 요일"
                            aria-describedby={
                                error?.field === 'weekdays'
                                    ? errorId
                                    : undefined
                            }
                        >
                            {allRoutineWeekdays.map((day, index) => (
                                <Checkbox
                                    key={day}
                                    {...(index === 0
                                        ? inputProps('weekdays')
                                        : {})}
                                    className="planner-week-day"
                                    aria-label={routineWeekdays[day] + '요일'}
                                    checked={value.weekdays.includes(day)}
                                    onChange={(_, event) =>
                                        update({
                                            weekdays: event.currentTarget
                                                .checked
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
                        </div>
                    )}
                    {renderError('weekdays')}
                    {startDateField}
                </section>
                <section className="planner-section">
                    <h3>
                        <span className="planner-marker">
                            <HiOutlineClock aria-hidden="true" />
                        </span>
                        시간
                    </h3>
                    <Segment
                        role="group"
                        aria-label="시간 지정 여부"
                        className="planner-segment"
                        size="sm"
                        value={value.timed ? 'timed' : 'untimed'}
                        onChange={(timing) =>
                            update({ timed: timing === 'timed' })
                        }
                    >
                        <Segment.Item
                            type="button"
                            value="timed"
                            aria-pressed={value.timed}
                        >
                            시간 지정
                        </Segment.Item>
                        <Segment.Item
                            type="button"
                            value="untimed"
                            aria-pressed={!value.timed}
                        >
                            시간 미정
                        </Segment.Item>
                    </Segment>
                    {value.timed && (
                        <>
                            <div
                                className="planner-time-grid"
                                data-has-end={value.includeEnd}
                            >
                                <PlannerTimeField
                                    id={inputProps('startTime').id}
                                    label="시작 시각"
                                    day={value.startDay}
                                    value={value.startTime}
                                    disabled={disabled}
                                    invalid={error?.field === 'startTime'}
                                    errorId={errorId}
                                    onChange={(startTime) =>
                                        update({ startTime })
                                    }
                                    onDayChange={(startDay) =>
                                        update({ startDay })
                                    }
                                />
                                <PlannerTimeField
                                    id={inputProps('endTime').id}
                                    label="종료 시각"
                                    day={value.endDay}
                                    value={value.endTime}
                                    enabled={value.includeEnd}
                                    disabled={disabled}
                                    invalid={error?.field === 'endTime'}
                                    errorId={errorId}
                                    heading={
                                        <Checkbox
                                            className="planner-end-toggle"
                                            checked={value.includeEnd}
                                            onChange={(_, event) =>
                                                update({
                                                    includeEnd:
                                                        event.currentTarget
                                                            .checked,
                                                })
                                            }
                                        >
                                            종료 시각 지정
                                        </Checkbox>
                                    }
                                    onChange={(endTime) => update({ endTime })}
                                    onDayChange={(endDay) => update({ endDay })}
                                />
                            </div>
                            {renderError('startTime')}
                            {renderError('endTime')}
                            <div className="planner-switch">
                                <span>자동 시작</span>
                                <Switcher
                                    aria-label="자동 시작"
                                    disabled={disabled}
                                    checked={value.autoStart}
                                    onChange={(_, event) =>
                                        update({
                                            autoStart:
                                                event.currentTarget.checked,
                                        })
                                    }
                                />
                            </div>
                        </>
                    )}
                </section>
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
            <aside>
                <Card className="planner-side">
                    <div className="planner-aside-head">
                        <span className="planner-marker">
                            <HiOutlineArrowPath aria-hidden="true" />
                        </span>
                        <h3 className="text-base">반복 요약</h3>
                    </div>
                    <div className="planner-summary-line my-3 flex flex-col gap-1">
                        <strong>{weekdays}</strong>
                        <span className="tabular-nums">{timeRange}</span>
                    </div>
                    {value.timed && (
                        <PlannerBadge
                            tone={value.autoStart ? 'success' : 'neutral'}
                        >
                            {value.autoStart ? '자동 시작' : '직접 시작'}
                        </PlannerBadge>
                    )}
                </Card>
            </aside>
        </div>
    )
}

export default RoutineRuleFields
