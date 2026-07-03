export interface LockedVendorData {
  // GST
  gstNumber: string
  gstLegalName: string
  gstTradeName?: string | null
  gstStatus: string
  gstRegistrationDate: string
  gstBusinessType: string
  gstAddress: string
  gstCity: string
  gstState: string
  gstPincode: string
  gstVerifiedAt?: Date | null
  isGstCorporateTaxpayer: boolean

  // PAN
  panNumber: string
  panHolderName: string

  // Business
  businessName: string
  website?: string | null

  // MSME
  isRegisteredMsme: boolean
  msmeNumber?: string | null
  msmeType?: 'MICRO' | 'SMALL' | 'MEDIUM' | null

  // Manual address (only when isGstCorporateTaxpayer === false)
  businessAddress?: string | null
  businessCity?: string | null
  businessState?: string | null
  businessPostalCode?: string | null

  // Company contact
  companyEmail: string
  companyPhone: string
  customerContact: string
}
