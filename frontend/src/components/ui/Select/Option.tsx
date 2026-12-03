import classNames from 'classnames'
import { HiCheck } from 'react-icons/hi'
import type { ReactNode } from 'react'
import type {
    GroupBase,
    OptionProps as ReactSelectOptionProps,
} from 'react-select'

type DefaultOptionProps<T> = {
    customLabel?: (data: T, label: string) => ReactNode
}

const Option = <T, IsMulti extends boolean, Group extends GroupBase<T>>(
    props: ReactSelectOptionProps<T, IsMulti, Group> & DefaultOptionProps<T>,
) => {
    const {
        children,
        customLabel,
        data,
        innerProps,
        innerRef,
        isDisabled,
        isFocused,
        isSelected,
        label,
    } = props

    return (
        <div
            ref={innerRef}
            className={classNames(
                'select-option min-h-11 sm:min-h-0',
                !isDisabled &&
                    !isSelected &&
                    'hover:text-gray-800 dark:hover:text-gray-100',
                isSelected && 'text-primary bg-primary-subtle',
                isFocused && 'ring-1 ring-inset ring-primary',
                isFocused &&
                    !isSelected &&
                    'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
                isDisabled && 'opacity-50 cursor-not-allowed',
            )}
            aria-disabled={isDisabled}
            {...innerProps}
        >
            {customLabel ? (
                customLabel(data, label)
            ) : (
                <div className="ms-2 min-w-0 [overflow-wrap:anywhere]">
                    {children}
                </div>
            )}
            {isSelected && <HiCheck className="shrink-0 text-xl" />}
        </div>
    )
}

export default Option
