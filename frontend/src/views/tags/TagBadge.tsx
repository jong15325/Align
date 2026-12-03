import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import type { Tag } from '@/services/TagService'
import './tags.css'

const TagBadge = ({ tag }: { tag: Pick<Tag, 'name' | 'color'> }) => (
    <PlannerBadge className={'planner-color-tag planner-tint-' + tag.color}>
        <span aria-hidden="true" className="planner-color-dot" />
        <span className="planner-color-tag-text" title={tag.name}>
            {tag.name}
        </span>
    </PlannerBadge>
)

export default TagBadge
