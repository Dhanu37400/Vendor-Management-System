import { extractPANFromGST } from '@/lib/utils/gst'

export interface GSTDetails {
  gstNumber: string
  legalName: string
  tradeName: string
  status: 'Active' | 'Cancelled' | 'Suspended'
  registrationDate: string
  businessType: string
  address: string
  city: string
  state: string
  pincode: string
  panNumber?: string
}

export class GSTAPIError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message)
    this.name = 'GSTAPIError'
  }
}

export async function searchGSTNumber(gstNumber: string): Promise<GSTDetails> {
  // Validate GST format
  const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$/
  if (!gstRegex.test(gstNumber)) {
    throw new GSTAPIError('INVALID_FORMAT', 'Invalid GST number format')
  }

  // Mock implementation - Replace with actual GST API integration
  // For now, return mock data for testing
  await new Promise(resolve => setTimeout(resolve, 1000)) // Simulate API delay

  // Mock data for testing
  const mockGSTData: Record<string, GSTDetails> = {
    // Mumbai - Maharashtra (27)
    '27AABCT9205K1Z0': {
      gstNumber: '27AABCT9205K1Z0',
      legalName: 'ABC PRIVATE LIMITED',
      tradeName: 'ABC Traders',
      status: 'Active',
      registrationDate: '2018-07-01',
      businessType: 'Private Limited Company',
      address: '123 Main Street, Building A',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400001',
      panNumber: 'AABCT9205K'
    },
    '27AACCS1234M1Z5': {
      gstNumber: '27AACCS1234M1Z5',
      legalName: 'SUNRISE ENTERPRISES',
      tradeName: 'Sunrise Trading Co',
      status: 'Active',
      registrationDate: '2019-03-15',
      businessType: 'Sole Proprietorship',
      address: '45 Linking Road, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400050',
      panNumber: 'AACCS1234M'
    },
    '27AADCM5678P1ZX': {
      gstNumber: '27AADCM5678P1ZX',
      legalName: 'METRO SOLUTIONS PRIVATE LIMITED',
      tradeName: 'Metro Solutions',
      status: 'Active',
      registrationDate: '2017-11-20',
      businessType: 'Private Limited Company',
      address: 'Tower B, Andheri East',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400069',
      panNumber: 'AADCM5678P'
    },
    
    // Bangalore - Karnataka (29)
    '29AAAAA0000A1Z5': {
      gstNumber: '29AAAAA0000A1Z5',
      legalName: 'TEST COMPANY LLP',
      tradeName: 'Test Traders',
      status: 'Active',
      registrationDate: '2020-01-15',
      businessType: 'Limited Liability Partnership',
      address: '456 Park Avenue',
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '560001',
      panNumber: 'AAAAA0000A'
    },
    '29AABCT1234K1ZP': {
      gstNumber: '29AABCT1234K1ZP',
      legalName: 'TECH INNOVATIONS PRIVATE LIMITED',
      tradeName: 'Tech Innovations',
      status: 'Active',
      registrationDate: '2021-06-10',
      businessType: 'Private Limited Company',
      address: 'Koramangala 5th Block',
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '560095',
      panNumber: 'AABCT1234K'
    },
    '29AACDE5678L1Z9': {
      gstNumber: '29AACDE5678L1Z9',
      legalName: 'DIGITAL SERVICES LLP',
      tradeName: 'Digital Services',
      status: 'Active',
      registrationDate: '2020-09-25',
      businessType: 'Limited Liability Partnership',
      address: 'Whitefield Main Road',
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '560066',
      panNumber: 'AACDE5678L'
    },
    
    // Delhi (07)
    '07AABCD1234E1Z8': {
      gstNumber: '07AABCD1234E1Z8',
      legalName: 'CAPITAL TRADERS PRIVATE LIMITED',
      tradeName: 'Capital Traders',
      status: 'Active',
      registrationDate: '2019-08-12',
      businessType: 'Private Limited Company',
      address: 'Connaught Place, Central Delhi',
      city: 'New Delhi',
      state: 'Delhi',
      pincode: '110001',
      panNumber: 'AABCD1234E'
    },
    '07AACEF5678G1ZH': {
      gstNumber: '07AACEF5678G1ZH',
      legalName: 'NATIONAL ENTERPRISES',
      tradeName: 'National Enterprises',
      status: 'Active',
      registrationDate: '2018-05-20',
      businessType: 'Partnership',
      address: 'Nehru Place, South Delhi',
      city: 'New Delhi',
      state: 'Delhi',
      pincode: '110019',
      panNumber: 'AACEF5678G'
    },
    
    // Gujarat - Ahmedabad (24)
    '24AABGH1234I1ZJ': {
      gstNumber: '24AABGH1234I1ZJ',
      legalName: 'GUJARAT TEXTILES PRIVATE LIMITED',
      tradeName: 'Gujarat Textiles',
      status: 'Active',
      registrationDate: '2017-04-15',
      businessType: 'Private Limited Company',
      address: 'CG Road, Navrangpura',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pincode: '380009',
      panNumber: 'AABGH1234I'
    },
    '24AACIJ5678K1ZL': {
      gstNumber: '24AACIJ5678K1ZL',
      legalName: 'WESTERN INDUSTRIES LLP',
      tradeName: 'Western Industries',
      status: 'Active',
      registrationDate: '2019-12-01',
      businessType: 'Limited Liability Partnership',
      address: 'Satellite Road',
      city: 'Ahmedabad',
      state: 'Gujarat',
      pincode: '380015',
      panNumber: 'AACIJ5678K'
    },
    
    // Tamil Nadu - Chennai (33)
    '33AABKL1234M1ZN': {
      gstNumber: '33AABKL1234M1ZN',
      legalName: 'SOUTHERN MOTORS PRIVATE LIMITED',
      tradeName: 'Southern Motors',
      status: 'Active',
      registrationDate: '2018-10-05',
      businessType: 'Private Limited Company',
      address: 'Anna Salai, T Nagar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600017',
      panNumber: 'AABKL1234M'
    },
    '33AACMN5678O1ZP': {
      gstNumber: '33AACMN5678O1ZP',
      legalName: 'COASTAL EXPORTS',
      tradeName: 'Coastal Exports',
      status: 'Active',
      registrationDate: '2020-02-18',
      businessType: 'Partnership',
      address: 'Guindy Industrial Estate',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600032',
      panNumber: 'AACMN5678O'
    },
    
    // West Bengal - Kolkata (19)
    '19AABPQ1234R1ZS': {
      gstNumber: '19AABPQ1234R1ZS',
      legalName: 'EASTERN TRADING COMPANY',
      tradeName: 'Eastern Trading',
      status: 'Active',
      registrationDate: '2019-07-22',
      businessType: 'Private Limited Company',
      address: 'Park Street, Central Kolkata',
      city: 'Kolkata',
      state: 'West Bengal',
      pincode: '700016',
      panNumber: 'AABPQ1234R'
    },
    
    // Rajasthan - Jaipur (08)
    '08AABRS1234T1ZU': {
      gstNumber: '08AABRS1234T1ZU',
      legalName: 'RAJASTHAN HANDICRAFTS PRIVATE LIMITED',
      tradeName: 'Rajasthan Handicrafts',
      status: 'Active',
      registrationDate: '2018-03-10',
      businessType: 'Private Limited Company',
      address: 'MI Road, Jaipur',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001',
      panNumber: 'AABRS1234T'
    },
    
    // Telangana - Hyderabad (36)
    '36AABTU1234V1ZW': {
      gstNumber: '36AABTU1234V1ZW',
      legalName: 'HYDERABAD IT SOLUTIONS PRIVATE LIMITED',
      tradeName: 'Hyderabad IT Solutions',
      status: 'Active',
      registrationDate: '2021-01-15',
      businessType: 'Private Limited Company',
      address: 'HITEC City, Madhapur',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500081',
      panNumber: 'AABTU1234V'
    },
    
    // Punjab - Chandigarh (04)
    '04AABVW1234X1ZY': {
      gstNumber: '04AABVW1234X1ZY',
      legalName: 'NORTHERN AGRO INDUSTRIES',
      tradeName: 'Northern Agro',
      status: 'Active',
      registrationDate: '2019-11-08',
      businessType: 'Partnership',
      address: 'Industrial Area, Phase 1',
      city: 'Chandigarh',
      state: 'Chandigarh',
      pincode: '160002',
      panNumber: 'AABVW1234X'
    },
    
    // Test cases for error scenarios
    '27XXXXX9999X1Z0': {
      gstNumber: '27XXXXX9999X1Z0',
      legalName: 'INACTIVE COMPANY',
      tradeName: 'Inactive Co',
      status: 'Cancelled',
      registrationDate: '2015-01-01',
      businessType: 'Private Limited Company',
      address: 'Test Address',
      city: 'Mumbai',
      state: 'Maharashtra',
      pincode: '400001',
      panNumber: 'XXXXX9999X'
    },
    '29YYYYY8888Y1Z0': {
      gstNumber: '29YYYYY8888Y1Z0',
      legalName: 'SUSPENDED COMPANY',
      tradeName: 'Suspended Co',
      status: 'Suspended',
      registrationDate: '2016-06-15',
      businessType: 'Private Limited Company',
      address: 'Test Address',
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '560001',
      panNumber: 'YYYYY8888Y'
    }
  }

  const gstData = mockGSTData[gstNumber]

  if (!gstData) {
    throw new GSTAPIError('GST_NOT_FOUND', 'GST number not found in records')
  }

  if (gstData.status !== 'Active') {
    throw new GSTAPIError('GST_INACTIVE', `GST status is ${gstData.status}. Only Active GST numbers are allowed.`)
  }

  // Derive PAN from GST instead of using hardcoded mock data
  const derivedPAN = extractPANFromGST(gstNumber)

  return {
    ...gstData,
    panNumber: derivedPAN || undefined
  }
}

// TODO: Replace mock implementation with actual GST API integration
// Example providers:
// - Government GST Portal API
// - MasterIndia GST Verification API
// - Karza Technologies GST API
// - ClearTax GST API
