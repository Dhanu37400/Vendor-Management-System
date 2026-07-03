import type { VendorDetail } from '@/lib/repositories/vendor.repository'

/**
 * Maps a VMS {@link VendorDetail} onto the request body of Oracle Fusion
 * Procurement "Create Supplier" REST API (POST /fscmRestApi/resources/<v>/suppliers).
 *
 * Reference: https://docs.oracle.com/en/cloud/saas/procurement/26a/fapra/op-suppliers-post.html
 *
 * Notes / decisions baked into the mapping:
 * - SupplierNumber / SupplierPartyId are normally assigned by Oracle on create. We only
 *   send SupplierNumber when we already hold the ERP code (oracleVendorCode) — e.g. a
 *   re-sync of a vendor that exists in the master.
 * - India identifiers: PAN → TaxpayerId, GSTIN → TaxRegistrationNumber.
 * - Country is fixed to 'IN'; this VMS only onboards Indian vendors.
 * - One primary address is derived from the vendor profile, falling back to GST data.
 * - Bank accounts are NOT part of the Create Supplier payload in Oracle's REST resource
 *   (they are attached separately via the supplier-site / external-bank-account flow), so
 *   they are intentionally omitted here.
 */

// ---- Oracle Create Supplier request shape (subset we populate) --------------

export type OracleSupplierAddress = {
  AddressName?: string
  CountryCode: string
  AddressLine1?: string
  AddressLine2?: string
  City?: string
  State?: string
  PostalCode?: string
  Email?: string
  PhoneCountryCode?: string
  PhoneAreaCode?: string
  PhoneNumber?: string
  AddressPurposeOrderingFlag?: boolean
  AddressPurposeRemitToFlag?: boolean
  AddressPurposeRFQOrBiddingFlag?: boolean
}

export type OracleSupplierSite = {
  SupplierSite: string
  SupplierAddressName: string
  ProcurementBU: string
  PurchasingSiteFlag?: boolean
  PaySiteFlag?: boolean
}

export type OracleSupplierContact = {
  FirstName?: string
  LastName?: string
  EmailAddress?: string
  PhoneNumber?: string
  JobTitle?: string
}

export type OracleSupplierBusinessClassification = {
  ClassificationCode: string
  CertifyingAgency?: string
  Certificate?: string
}

export type OracleCreateSupplierRequest = {
  Supplier: string
  SupplierNumber?: string
  AlternateName?: string
  SupplierTypeCode?: string
  BusinessRelationshipCode?: string
  TaxOrganizationTypeCode?: string
  TaxpayerId?: string
  TaxRegistrationNumber?: string
  TaxpayerCountry?: string
  CorporateWebsite?: string
  OneTimeSupplierFlag?: boolean
  addresses?: OracleSupplierAddress[]
  sites?: OracleSupplierSite[]
  contacts?: OracleSupplierContact[]
  businessClassifications?: OracleSupplierBusinessClassification[]
}

export type ToOracleSupplierOptions = {
  /**
   * Procurement business unit that the supplier site is created under. This is a
   * Kotak-side buying-org value (not vendor data) and is required by Oracle to create
   * a site. When omitted, no site is emitted — Oracle creates the supplier + address
   * only, and a site can be added later.
   */
  procurementBu?: string
}

// ---- Mapping ----------------------------------------------------------------

const COUNTRY_CODE = 'IN'
// Name shared by the primary address and the site that references it.
const PRIMARY_ADDRESS_NAME = 'PRIMARY'

function clean<T extends Record<string, unknown>>(obj: T): T {
  // Drop undefined/null/'' so we don't send empty strings to Oracle validation.
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as T

}

function buildAddress(vendor: VendorDetail): OracleSupplierAddress | null {
  const p = vendor.profile
  const line1 = p?.businessAddress ?? vendor.gstAddress ?? undefined
  const city = p?.businessCity ?? vendor.gstCity ?? undefined
  const state = p?.businessState ?? vendor.gstState ?? undefined
  const postal = p?.businessPostalCode ?? vendor.gstPincode ?? undefined
  const email = p?.companyEmail ?? undefined
  const phone = p?.companyPhone ?? undefined

  if (!line1 && !city && !email && !phone) return null

  return clean<OracleSupplierAddress>({
    AddressName: 'PRIMARY',
    CountryCode: COUNTRY_CODE,
    AddressLine1: line1,
    City: city,
    State: state,
    PostalCode: postal,
    Email: email,
    PhoneNumber: phone,
    AddressPurposeOrderingFlag: true,
    AddressPurposeRemitToFlag: true,
  })
}

function buildContact(vendor: VendorDetail): OracleSupplierContact | null {
  const p = vendor.profile
  const name = p?.customerContact ?? vendor.panHolderName
  if (!name && !p?.companyEmail) return null

  // VMS stores a single free-text contact name; split into first/last for Oracle.
  const parts = (name ?? '').trim().split(/\s+/)
  const firstName = parts.shift() || undefined
  const lastName = parts.length ? parts.join(' ') : undefined

  return clean<OracleSupplierContact>({
    FirstName: firstName,
    LastName: lastName,
    EmailAddress: p?.companyEmail ?? undefined,
    PhoneNumber: p?.companyPhone ?? undefined,
  })
}

function buildBusinessClassifications(
  vendor: VendorDetail,
): OracleSupplierBusinessClassification[] {
  if (!vendor.isRegisteredMsme || !vendor.msmeNumber) return []
  // MSME / Udyam registration surfaced as a supplier business classification.
  return [
    clean<OracleSupplierBusinessClassification>({
      ClassificationCode: 'MSME',
      CertifyingAgency: vendor.msmeType ?? undefined,
      Certificate: vendor.msmeNumber,
    }),
  ]
}

/**
 * Transform a VMS vendor into the Oracle Create Supplier request body.
 */
export function toOracleSupplier(vendor: VendorDetail): OracleCreateSupplierRequest {
  const supplierName = vendor.gstLegalName ?? vendor.businessName

  const address = buildAddress(vendor)
  const contact = buildContact(vendor)

  const request: OracleCreateSupplierRequest = clean<OracleCreateSupplierRequest>({
    Supplier: supplierName,
    SupplierNumber: vendor.oracleVendorCode ?? undefined,
    AlternateName: vendor.gstTradeName ?? undefined,
    SupplierTypeCode: 'SUPPLIER',
    BusinessRelationshipCode: 'SPEND_AUTHORIZED',
    // Corporate taxpayers map to an organization; otherwise treat as individual/HUF/firm.
    TaxOrganizationTypeCode: vendor.isGstCorporateTaxpayer ? 'CORPORATION' : 'INDIVIDUAL',
    TaxpayerId: vendor.panNumber ?? undefined,
    TaxRegistrationNumber: vendor.gstNumber ?? undefined,
    TaxpayerCountry: COUNTRY_CODE,
    CorporateWebsite: vendor.website ?? undefined,
    OneTimeSupplierFlag: false,
  })

  if (address) request.addresses = [address]
  if (contact) request.contacts = [contact]
  const classifications = buildBusinessClassifications(vendor)
  if (classifications.length) request.businessClassifications = classifications

  return request
}
