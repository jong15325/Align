import PlannerBadge from '@/components/shared/planner/PlannerBadge'
import type { Tag } from '@/services/TagService'

const TagList = ({ tags }: { tags: Tag[] }) =>
    tags.length > 0 && (
        <ul className="flex min-w-0 flex-wrap gap-1" aria-label="태그">
            {tags.map((tag) => (
                <li key={tag.id} className="max-w-full">
                    <PlannerBadge
                        tone="accent"
                        className="max-w-full whitespace-normal"
                    >
                        <span className="min-w-0 [overflow-wrap:anywhere]">
                            {tag.name}
                        </span>
                    </PlannerBadge>
                </li>
            ))}
        </ul>
    )

export default TagList
