/**
 * @deprecated Import from `@/lib/services/pan-entity.service` instead.
 * Kept as a thin re-export so existing sibling callers keep compiling.
 * New code: `import { panEntityService } from '@/lib/services/pan-entity.service'`.
 */
import { panEntityService } from '@/lib/services/pan-entity.service'

export const findOrCreatePanEntity = panEntityService.findOrCreate
export const getVendorsByPan = panEntityService.getVendorsByPan
