import type { Prisma } from '@prisma/client'
import type { VendorRegistrationInput } from '@/lib/validations/vendor-registration'
import {
  computeRiskScore,
  type RiskAnswers,
  type RiskCategory,
} from '@/lib/risk/risk-categorization'

export type VendorSnapshot = Prisma.VendorGetPayload<{
  include: {
    profile: true
    contacts: true
    bankAccounts: true
    documents: { include: { documentType: true } }
  }
}>

export interface FieldChange<T = unknown> {
  old: T
  new: T
}

export interface VendorDiff {
  vendor: Record<string, FieldChange>
  profile: Record<string, FieldChange>
  contacts: {
    added: Array<{ contactName: string; email: string; phoneNumber: string; isPrimary: boolean }>
    removed: Array<{ contactName: string; email: string; phoneNumber: string; isPrimary: boolean }>
    modified: Array<{ identity: string; fields: Record<string, FieldChange> }>
  }
  bankAccounts: {
    added: Array<{ accountNumber: string; ifscCode: string; bankName: string; accountHolderName: string }>
    removed: Array<{ accountNumber: string; ifscCode: string; bankName: string; accountHolderName: string }>
    modified: Array<{ identity: string; fields: Record<string, FieldChange> }>
  }
  documents: {
    added: Array<{ documentTypeId: string; documentName: string; fileName: string }>
    removed: Array<{ documentTypeId: string; documentName: string; fileName: string }>
    replaced: Array<{
      documentTypeId: string
      documentName: string
      oldFileName: string
      newFileName: string
    }>
  }
  risk: {
    answers: Record<string, FieldChange<number | null>>
    totalScore: FieldChange<number | null>
    category: FieldChange<string | null>
  }
  meta: {
    snapshotAt: string
    diffComputedAt: string
    changedFieldCount: number
    hasAnyChange: boolean
  }
}

const VENDOR_SCALAR_FIELDS = [
  'businessName',
  'natureOfBusiness',
  'isGstCorporateTaxpayer',
  'gstLegalName',
  'gstTradeName',
  'gstStatus',
  'gstRegistrationDate',
  'gstBusinessType',
  'gstAddress',
  'gstCity',
  'gstState',
  'gstPincode',
  'gstVerified',
  'panNumber',
  'isRegisteredMsme',
  'msmeNumber',
  'msmeType',
  'website',
] as const

const PROFILE_SCALAR_FIELDS = [
  'businessAddress',
  'businessCity',
  'businessState',
  'businessPostalCode',
  'companyEmail',
  'companyPhone',
  'customerContact',
  'paymentFrequency',
  'paygroup',
  'natureOfExperience',
  'eInvoice',
  'isExistingKotakVendor',
  'kotakGroupCompanyId',
  'isRelatedToBroker',
  'brokerId',
  'brokerName',
  'isRelatedToEmployee',
  'relatedEmployeeId',
  'relatedEmployeeName',
  'backgroundChecksPerformed',
  'backgroundChecksRemarks',
  'isVendorReferred',
  'referredByEmployeeId',
  'referredByEmployeeName',
  'reasonForVendorSelection',
] as const

type VendorPayload = VendorRegistrationInput & {
  msmeRegistrationNumber?: string
}

type Primitive = string | number | boolean | null | undefined

function normalize(value: unknown): Primitive | string {
  if (value === undefined || value === null) return null
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') {
    const v = value as { toString?: () => string; toFixed?: (n: number) => string }
    if (typeof v.toFixed === 'function' && typeof v.toString === 'function') {
      return v.toString()
    }
    return JSON.stringify(value)
  }
  return value as Primitive
}

function valuesEqual(a: unknown, b: unknown): boolean {
  return normalize(a) === normalize(b)
}

function payloadVendorValue(payload: VendorPayload, field: string): unknown {
  switch (field) {
    case 'msmeNumber':
      return payload.msmeRegistrationNumber || payload.msmeNumber || null
    case 'gstRegistrationDate':
      return payload.gstRegistrationDate
        ? new Date(payload.gstRegistrationDate).toISOString()
        : null
    case 'website':
      return payload.website || null
    case 'gstNumber':
      return payload.gstNumber || null
    case 'gstLegalName':
    case 'gstTradeName':
    case 'gstStatus':
    case 'gstBusinessType':
    case 'gstAddress':
    case 'gstCity':
    case 'gstState':
    case 'gstPincode':
    case 'msmeType':
      return (payload as Record<string, unknown>)[field] || null
    default:
      return (payload as Record<string, unknown>)[field]
  }
}

function payloadProfileValue(payload: VendorPayload, field: string): unknown {
  switch (field) {
    case 'businessAddress':
    case 'businessCity':
    case 'businessState':
    case 'businessPostalCode':
    case 'kotakGroupCompanyId':
    case 'brokerId':
    case 'brokerName':
    case 'relatedEmployeeId':
    case 'relatedEmployeeName':
    case 'referredByEmployeeId':
    case 'referredByEmployeeName':
      return (payload as Record<string, unknown>)[field] || null
    default:
      return (payload as Record<string, unknown>)[field]
  }
}

function diffScalars<T extends string>(
  fields: readonly T[],
  getOld: (field: T) => unknown,
  getNew: (field: T) => unknown,
): Record<string, FieldChange> {
  const changes: Record<string, FieldChange> = {}
  for (const field of fields) {
    const oldVal = getOld(field)
    const newVal = getNew(field)
    if (!valuesEqual(oldVal, newVal)) {
      changes[field] = { old: normalize(oldVal), new: normalize(newVal) }
    }
  }
  return changes
}

function diffContacts(
  snapshotContacts: VendorSnapshot['contacts'],
  payloadContacts: VendorPayload['contacts'],
): VendorDiff['contacts'] {
  const oldByEmail = new Map(snapshotContacts.map((c) => [c.email.toLowerCase(), c]))
  const newByEmail = new Map(payloadContacts.map((c) => [c.email.toLowerCase(), c]))

  const added: VendorDiff['contacts']['added'] = []
  const removed: VendorDiff['contacts']['removed'] = []
  const modified: VendorDiff['contacts']['modified'] = []

  for (const [email, c] of newByEmail) {
    if (!oldByEmail.has(email)) {
      added.push({
        contactName: c.contactName,
        email: c.email,
        phoneNumber: c.phoneNumber,
        isPrimary: c.isPrimary,
      })
    }
  }
  for (const [email, c] of oldByEmail) {
    if (!newByEmail.has(email)) {
      removed.push({
        contactName: c.contactName,
        email: c.email,
        phoneNumber: c.phoneNumber,
        isPrimary: c.isPrimary,
      })
    }
  }
  for (const [email, oldContact] of oldByEmail) {
    const newContact = newByEmail.get(email)
    if (!newContact) continue
    const fields = diffScalars(
      ['contactName', 'phoneNumber', 'isPrimary'] as const,
      (f) => (oldContact as Record<string, unknown>)[f],
      (f) => (newContact as Record<string, unknown>)[f],
    )
    if (Object.keys(fields).length > 0) {
      modified.push({ identity: oldContact.email, fields })
    }
  }
  return { added, removed, modified }
}

const BANK_COMPARE_FIELDS = [
  'bankMasterId',
  'bankName',
  'ifscCode',
  'accountHolderName',
  'accountType',
  'address',
  'stateId',
  'city',
  'pinCode',
  'crn',
] as const

function diffBankAccounts(
  snapshotAccounts: VendorSnapshot['bankAccounts'],
  payloadAccounts: VendorPayload['bankAccounts'],
): VendorDiff['bankAccounts'] {
  const oldByAcct = new Map(snapshotAccounts.map((a) => [a.accountNumber, a]))
  const newByAcct = new Map(payloadAccounts.map((a) => [a.accountNumber, a]))

  const added: VendorDiff['bankAccounts']['added'] = []
  const removed: VendorDiff['bankAccounts']['removed'] = []
  const modified: VendorDiff['bankAccounts']['modified'] = []

  for (const [acct, a] of newByAcct) {
    if (!oldByAcct.has(acct)) {
      added.push({
        accountNumber: a.accountNumber,
        ifscCode: a.ifscCode,
        bankName: a.bankName,
        accountHolderName: a.accountHolderName,
      })
    }
  }
  for (const [acct, a] of oldByAcct) {
    if (!newByAcct.has(acct)) {
      removed.push({
        accountNumber: a.accountNumber,
        ifscCode: a.ifscCode,
        bankName: a.bankName,
        accountHolderName: a.accountHolderName,
      })
    }
  }
  for (const [acct, oldAcct] of oldByAcct) {
    const newAcct = newByAcct.get(acct)
    if (!newAcct) continue
    const fields = diffScalars(
      BANK_COMPARE_FIELDS,
      (f) => (oldAcct as Record<string, unknown>)[f],
      (f) => (newAcct as Record<string, unknown>)[f] ?? null,
    )
    if (Object.keys(fields).length > 0) {
      modified.push({ identity: oldAcct.accountNumber, fields })
    }
  }
  return { added, removed, modified }
}

function diffDocuments(
  snapshotDocs: VendorSnapshot['documents'],
  payloadDocs: NonNullable<VendorPayload['documents']>,
): VendorDiff['documents'] {
  const oldByType = new Map(snapshotDocs.map((d) => [d.documentTypeId, d]))
  const newByType = new Map(payloadDocs.map((d) => [d.documentTypeId, d]))

  const added: VendorDiff['documents']['added'] = []
  const removed: VendorDiff['documents']['removed'] = []
  const replaced: VendorDiff['documents']['replaced'] = []

  for (const [typeId, d] of newByType) {
    if (!oldByType.has(typeId)) {
      added.push({ documentTypeId: typeId, documentName: typeId, fileName: d.fileName })
    }
  }
  for (const [typeId, oldDoc] of oldByType) {
    if (!newByType.has(typeId)) {
      removed.push({
        documentTypeId: typeId,
        documentName: oldDoc.documentType?.name ?? typeId,
        fileName: oldDoc.fileName,
      })
    }
  }
  for (const [typeId, oldDoc] of oldByType) {
    const newDoc = newByType.get(typeId)
    if (!newDoc) continue
    if (oldDoc.fileName !== newDoc.fileName || oldDoc.documentUrl !== newDoc.url) {
      replaced.push({
        documentTypeId: typeId,
        documentName: oldDoc.documentType?.name ?? typeId,
        oldFileName: oldDoc.fileName,
        newFileName: newDoc.fileName,
      })
    }
  }

  return { added, removed, replaced }
}

function diffRisk(
  snapshot: VendorSnapshot,
  payload: VendorPayload,
): VendorDiff['risk'] {
  const oldAnswersRaw = snapshot.profile?.riskAssessmentAnswers
  const oldAnswers: Record<string, number> =
    oldAnswersRaw && typeof oldAnswersRaw === 'object' && !Array.isArray(oldAnswersRaw)
      ? (oldAnswersRaw as Record<string, number>)
      : {}
  const newAnswers: Record<string, number> = (payload.riskAssessmentAnswers ?? {}) as Record<string, number>

  const answers: Record<string, FieldChange<number | null>> = {}
  const allKeys = new Set([...Object.keys(oldAnswers), ...Object.keys(newAnswers)])
  for (const k of allKeys) {
    const o = oldAnswers[k] ?? null
    const n = newAnswers[k] ?? null
    if (o !== n) {
      answers[k] = { old: o, new: n }
    }
  }

  const oldTotalScore = snapshot.profile?.riskTotalScore
    ? Number(snapshot.profile.riskTotalScore.toString())
    : null
  const oldCategory = (snapshot.profile?.riskCategory as RiskCategory | null) ?? null

  let newTotalScore: number | null = null
  let newCategory: string | null = null
  if (payload.riskAssessmentAnswers) {
    const computed = computeRiskScore(payload.riskAssessmentAnswers as RiskAnswers)
    if (computed.isComplete) {
      newTotalScore = computed.score
      newCategory = computed.category
    }
  }

  return {
    answers,
    totalScore: { old: oldTotalScore, new: newTotalScore },
    category: { old: oldCategory, new: newCategory },
  }
}

export function computeVendorDiff(
  snapshot: VendorSnapshot,
  payload: VendorRegistrationInput,
): VendorDiff {
  const p = payload as VendorPayload

  const vendor = diffScalars(
    VENDOR_SCALAR_FIELDS,
    (f) => (snapshot as unknown as Record<string, unknown>)[f],
    (f) => payloadVendorValue(p, f),
  )

  const snapshotProfile = (snapshot.profile ?? {}) as Record<string, unknown>
  const profile = diffScalars(
    PROFILE_SCALAR_FIELDS,
    (f) => snapshotProfile[f],
    (f) => payloadProfileValue(p, f),
  )

  const contacts = diffContacts(snapshot.contacts, p.contacts)
  const bankAccounts = diffBankAccounts(snapshot.bankAccounts, p.bankAccounts)
  const documents = diffDocuments(snapshot.documents, p.documents ?? [])
  const risk = diffRisk(snapshot, p)

  const changedFieldCount =
    Object.keys(vendor).length +
    Object.keys(profile).length +
    contacts.added.length +
    contacts.removed.length +
    contacts.modified.reduce((s, m) => s + Object.keys(m.fields).length, 0) +
    bankAccounts.added.length +
    bankAccounts.removed.length +
    bankAccounts.modified.reduce((s, m) => s + Object.keys(m.fields).length, 0) +
    documents.added.length +
    documents.removed.length +
    documents.replaced.length +
    Object.keys(risk.answers).length +
    (risk.totalScore.old !== risk.totalScore.new ? 1 : 0) +
    (risk.category.old !== risk.category.new ? 1 : 0)

  return {
    vendor,
    profile,
    contacts,
    bankAccounts,
    documents,
    risk,
    meta: {
      snapshotAt: snapshot.updatedAt.toISOString(),
      diffComputedAt: new Date().toISOString(),
      changedFieldCount,
      hasAnyChange: changedFieldCount > 0,
    },
  }
}

