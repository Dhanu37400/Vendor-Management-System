import type { VendorDetail } from '@/lib/repositories/vendor.repository'

/**
 * Maps a VMS {@link VendorDetail} onto the request body of the KotakER
 * "InsertVendorData" API (POST .../InsertVendorData).
 *
 * Reference: docs/kotakER.md
 *
 * Notes / decisions baked into the mapping:
 * - The body is a FLAT key/value object (not the outbox envelope). Unlike the Oracle
 *   mapper we do NOT drop empty values: the spec's `TriggerInputSchemaMismatch` failure is
 *   "missing required schema properties", so every key must be present (empty string when
 *   we have no value). The shape mirrors the spec's sample JSON (the superset of the
 *   param table plus the sample-only `inputter` / `authorisestatus`).
 * - One primary bank account is used (first of `bankAccounts`), falling back to ''.
 * - Address/location fall back from the vendor profile to GST-derived data.
 *
 * TODO: several mandatory/optional fields have no reliable VMS source yet and use
 * placeholder/mock values for now (`vendortype`, `status`, and the trailing '' fields).
 * Revisit once the real source/derivation is decided (e.g. PAN entity type for `status`).
 */

// ---- KotakER InsertVendorData request shape ---------------------------------

export type KotakerInsertVendorRequest = {
  vendorname: string
  vendortype: string
  inctaxpanno: string
  status: string
  servicetaxno: string
  location: string
  servicetaxclass: string
  inputter: string
  liabilitycode: string
  tdssection: string
  tdsrate: string
  authorisedate: string
  authoriser: string
  authorisestatus: string
  oldvendorname: string
  oraclevendorcode: string
  msmeno: string
  einvoice: string
  address1: string
  address2: string
  pincode: string
  telno: string
  mobno: string
  faxno: string
  natureofservice: string
  vatno: string
  wctno: string
  contactperson: string
  apaygroup: string
  gstin: string
  emailid: string
  state: string
  statecode: string
  bankname: string
  ifsccode: string
  accno: string
  paygroup: string
  tradename: string
}

// ---- Mapping ----------------------------------------------------------------

/**
 * Transform a VMS vendor into the KotakER InsertVendorData request body.
 */
export function toKotakerVendor(vendor: VendorDetail): KotakerInsertVendorRequest {
  const p = vendor.profile
  const bank = vendor.bankAccounts?.[0]

  return {
    vendorname: vendor.businessName,
    // TODO: placeholder — no reliable VMS source yet.
    vendortype: 'Vendor',
    inctaxpanno: vendor.panNumber,
    // TODO: placeholder — spec sample uses an entity classification ("Companies").
    status: 'Individual',
    servicetaxno: '',
    location: p?.businessCity ?? vendor.gstCity ?? '',
    servicetaxclass: '',
    inputter: '',
    liabilitycode: '10-166501-0226-0999-0999-99',
    tdssection: '',
    tdsrate: '',
    authorisedate: '',
    authoriser: '',
    authorisestatus: 'A',
    oldvendorname: '',
    oraclevendorcode: vendor.oracleVendorCode ?? '',
    msmeno: vendor.msmeNumber ?? '',
    einvoice: p?.eInvoice ? 'Y' : '',
    address1: p?.businessAddress ?? vendor.gstAddress ?? '',
    address2: '',
    pincode: p?.businessPostalCode ?? vendor.gstPincode ?? '',
    telno: p?.companyPhone ?? '',
    mobno: '',
    faxno: '',
    natureofservice: vendor.natureOfBusiness ?? '',
    vatno: '',
    wctno: '',
    contactperson: p?.customerContact ?? vendor.panHolderName,
    apaygroup: '',
    gstin: vendor.gstNumber ?? '',
    emailid: p?.companyEmail ?? '',
    state: p?.businessState ?? vendor.gstState ?? '',
    statecode: '',
    bankname: bank?.bankName ?? '',
    ifsccode: bank?.ifscCode ?? '',
    accno: bank?.accountNumber ?? '',
    paygroup: p?.paygroup ?? '',
    tradename: vendor.gstTradeName ?? vendor.businessName,
  }
}
