import ApiService from './ApiService'

export type Tag = { id: string; name: string; version: number }

export const tagsKey = ['/tags'] as const
const tagRecordFamilies = [
    '/tasks',
    '/today',
    '/weeks',
    '/routines',
    '/occurrences',
]

export const isTagRelatedKey = (key: unknown) =>
    Array.isArray(key) && tagRecordFamilies.includes(key[0])

const tagUrl = (id: string) => '/tags/' + encodeURIComponent(id)

export const getTags = () =>
    ApiService.fetchDataWithAxios<Tag[]>({ url: '/tags', method: 'get' })

export const createTag = (name: string) =>
    ApiService.fetchDataWithAxios<Tag, Pick<Tag, 'name'>>({
        url: '/tags',
        method: 'post',
        data: { name },
    })

export const renameTag = ({ id, version }: Tag, name: string) =>
    ApiService.fetchDataWithAxios<Tag, Pick<Tag, 'name' | 'version'>>({
        url: tagUrl(id),
        method: 'patch',
        data: { name, version },
    })

export const deleteTag = ({ id, version }: Tag) =>
    ApiService.fetchDataWithAxios<void>({
        url: tagUrl(id),
        method: 'delete',
        params: { version },
    })
