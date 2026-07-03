import 'server-only'
import type { Prisma } from '@prisma/client'
import { panEntityRepository } from '@/lib/repositories/pan-entity.repository'
import { vendorRepository } from '@/lib/repositories/vendor.repository'

export type ListPanEntitiesQuery = {
  searchTerm: string
  page: number
  pageSize: number
}

export type GetPanEntityDetailQuery = {
  panEntityId: string
  page: number
  pageSize: number
}

function derivePanEntityType(panNumber: string): string {
  const fourthChar = panNumber.charAt(3)
  const typeMap: Record<string, string> = {
    P: 'Individual',
    C: 'Company',
    H: 'HUF',
    F: 'Firm',
    A: 'AOP',
    T: 'Trust',
    B: 'BOI',
    L: 'Local Authority',
    J: 'Artificial Juridical Person',
    G: 'Government',
  }
  return typeMap[fourthChar] || 'Unknown'
}

export const panEntityService = {
  async findOrCreate(panNumber: string, panHolderName: string) {
    const existing = await panEntityRepository.findByPanNumber(panNumber)
    if (existing) return existing
    return panEntityRepository.create({
      panNumber,
      panHolderName,
      entityType: derivePanEntityType(panNumber),
    })
  },

  getVendorsByPan: (panEntityId: string) =>
    vendorRepository.findManyByPanEntityId(panEntityId),

  async getDetailWithVendors(query: GetPanEntityDetailQuery) {
    const skip = (query.page - 1) * query.pageSize

    const [panEntity, totalVendors] = await Promise.all([
      panEntityRepository.findByIdWithPaginatedVendors(query.panEntityId, {
        skip,
        take: query.pageSize,
      }),
      vendorRepository.count({ panEntityId: query.panEntityId }),
    ])

    if (!panEntity) return null

    return {
      panEntity,
      totalVendors,
      totalPages: Math.ceil(totalVendors / query.pageSize),
    }
  },

  async listForAdmin(query: ListPanEntitiesQuery) {
    const where: Prisma.PanEntityWhereInput = query.searchTerm
      ? {
          OR: [
            { panHolderName: { contains: query.searchTerm, mode: 'insensitive' } },
            { panNumber: { contains: query.searchTerm, mode: 'insensitive' } },
          ],
        }
      : {}

    const skip = (query.page - 1) * query.pageSize

    const [panEntities, total] = await Promise.all([
      panEntityRepository.findManyWithVendorCount(where, { skip, take: query.pageSize }),
      panEntityRepository.count(where),
    ])

    return {
      panEntities,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      currentPage: query.page,
      pageSize: query.pageSize,
    }
  },
}
