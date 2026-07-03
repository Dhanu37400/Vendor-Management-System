import { GSTVerificationResponse } from './gst-verification'

export const MOCK_GST_DATA: Record<string, GSTVerificationResponse> = {
  '29AABCT1332L000': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '29AABCT1332L000',
        lgnm: 'ABC TECHNOLOGIES PRIVATE LIMITED',
        tradeNam: 'ABC Tech',
        sts: 'Active',
        rgdt: '01/07/2017',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            bnm: 'Tech Tower',
            st: 'MG Road',
            loc: 'Koramangala',
            bno: '123',
            dst: 'Bangalore Urban',
            pncd: '560001',
            stcd: 'Karnataka'
          }
        },
        nba: ['Supplier of Services', 'Software Development'],
        lstupdt: '15/12/2023'
      }]
    }
  },
  '27AABCU9603R1ZM': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '27AABCU9603R1ZM',
        lgnm: 'CANCELLED COMPANY PRIVATE LIMITED',
        sts: 'Active',
        rgdt: '01/01/2018',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            dst: 'Mumbai',
            pncd: '400001',
            stcd: 'Maharashtra'
          }
        },
        lstupdt: '10/10/2023'
      }]
    }
  },
  '27AABCU9603R1ZP': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '27AABCU9603R1ZP',
        lgnm: 'CANCELLED COMPANY PRIVATE LIMITED',
        sts: 'Active',
        rgdt: '01/01/2018',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            dst: 'Mumbai',
            pncd: '400001',
            stcd: 'Maharashtra'
          }
        },
        lstupdt: '10/10/2023'
      }]
    }
  },
  '24AABCU9603R1ZX': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '24AABCU9603R1ZX',
        lgnm: 'SUSPENDED TRADERS LLP',
        tradeNam: 'ST Traders',
        sts: 'Active',
        rgdt: '15/03/2019',
        ctb: 'Limited Liability Partnership',
        pradr: {
          addr: {
            st: 'Park Street',
            loc: 'Central',
            dst: 'Ahmedabad',
            pncd: '380001',
            stcd: 'Gujarat'
          }
        },
        nba: ['Retail Business'],
        lstupdt: '20/11/2023'
      }]
    }
  },
  '27AABCT9205K1Z0': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '27AABCT9205K1Z0',
        lgnm: 'ABC PRIVATE LIMITED',
        tradeNam: 'ABC Traders',
        sts: 'Active',
        rgdt: '01/07/2018',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            bnm: 'Building A',
            st: 'Main Street',
            bno: '123',
            dst: 'Mumbai',
            pncd: '400001',
            stcd: 'Maharashtra'
          }
        },
        nba: ['Wholesale Business'],
        lstupdt: '10/11/2023'
      }]
    }
  },
  '27AACCS1234M1Z5': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '27AACCS1234M1Z5',
        lgnm: 'SUNRISE ENTERPRISES',
        tradeNam: 'Sunrise Trading Co',
        sts: 'Active',
        rgdt: '15/03/2019',
        ctb: 'Sole Proprietorship',
        pradr: {
          addr: {
            st: 'Linking Road',
            loc: 'Bandra West',
            bno: '45',
            dst: 'Mumbai',
            pncd: '400050',
            stcd: 'Maharashtra'
          }
        },
        nba: ['Retail Business'],
        lstupdt: '05/12/2023'
      }]
    }
  },
  '29AAAAA0000A1Z5': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '29AAAAA0000A1Z5',
        lgnm: 'TEST COMPANY LLP',
        tradeNam: 'Test Traders',
        sts: 'Active',
        rgdt: '15/01/2020',
        ctb: 'Limited Liability Partnership',
        pradr: {
          addr: {
            st: 'Park Avenue',
            bno: '456',
            dst: 'Bangalore Urban',
            pncd: '560001',
            stcd: 'Karnataka'
          }
        },
        nba: ['Software Development'],
        lstupdt: '20/12/2023'
      }]
    }
  },
  '29AABCT1234K1ZP': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '29AABCT1234K1ZP',
        lgnm: 'TECH INNOVATIONS PRIVATE LIMITED',
        tradeNam: 'Tech Innovations',
        sts: 'Active',
        rgdt: '10/06/2021',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            loc: 'Koramangala 5th Block',
            dst: 'Bangalore Urban',
            pncd: '560095',
            stcd: 'Karnataka'
          }
        },
        nba: ['Software Development', 'IT Services'],
        lstupdt: '15/12/2023'
      }]
    }
  },
  '07AABCD1234E1Z8': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '07AABCD1234E1Z8',
        lgnm: 'CAPITAL TRADERS PRIVATE LIMITED',
        tradeNam: 'Capital Traders',
        sts: 'Active',
        rgdt: '12/08/2019',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            loc: 'Connaught Place',
            dst: 'Central Delhi',
            pncd: '110001',
            stcd: 'Delhi'
          }
        },
        nba: ['Wholesale Business'],
        lstupdt: '08/12/2023'
      }]
    }
  },
  '24AABGH1234I1ZJ': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '24AABGH1234I1ZJ',
        lgnm: 'GUJARAT TEXTILES PRIVATE LIMITED',
        tradeNam: 'Gujarat Textiles',
        sts: 'Active',
        rgdt: '15/04/2017',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            st: 'CG Road',
            loc: 'Navrangpura',
            dst: 'Ahmedabad',
            pncd: '380009',
            stcd: 'Gujarat'
          }
        },
        nba: ['Manufacturing', 'Textiles'],
        lstupdt: '10/12/2023'
      }]
    }
  },
  '33AABKL1234M1ZN': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '33AABKL1234M1ZN',
        lgnm: 'SOUTHERN MOTORS PRIVATE LIMITED',
        tradeNam: 'Southern Motors',
        sts: 'Active',
        rgdt: '05/10/2018',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            st: 'Anna Salai',
            loc: 'T Nagar',
            dst: 'Chennai',
            pncd: '600017',
            stcd: 'Tamil Nadu'
          }
        },
        nba: ['Automotive', 'Retail Business'],
        lstupdt: '12/12/2023'
      }]
    }
  },
  '19AABPQ1234R1ZS': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '19AABPQ1234R1ZS',
        lgnm: 'EASTERN TRADING COMPANY',
        tradeNam: 'Eastern Trading',
        sts: 'Active',
        rgdt: '22/07/2019',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            st: 'Park Street',
            loc: 'Central Kolkata',
            dst: 'Kolkata',
            pncd: '700016',
            stcd: 'West Bengal'
          }
        },
        nba: ['Wholesale Business'],
        lstupdt: '18/11/2023'
      }]
    }
  },
  '36AABTU1234V1ZW': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '36AABTU1234V1ZW',
        lgnm: 'HYDERABAD IT SOLUTIONS PRIVATE LIMITED',
        tradeNam: 'Hyderabad IT Solutions',
        sts: 'Active',
        rgdt: '15/01/2021',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            loc: 'HITEC City, Madhapur',
            dst: 'Hyderabad',
            pncd: '500081',
            stcd: 'Telangana'
          }
        },
        nba: ['Software Development', 'IT Services'],
        lstupdt: '22/12/2023'
      }]
    }
  },
  '08AABRS1234T1ZU': {
    success: true,
    message: 'GSTIN details fetched successfully',
    result: {
      status_CD: 1,
      data: [{
        gstin: '08AABRS1234T1ZU',
        lgnm: 'RAJASTHAN HANDICRAFTS PRIVATE LIMITED',
        tradeNam: 'Rajasthan Handicrafts',
        sts: 'Active',
        rgdt: '10/03/2018',
        ctb: 'Private Limited Company',
        pradr: {
          addr: {
            st: 'MI Road',
            dst: 'Jaipur',
            pncd: '302001',
            stcd: 'Rajasthan'
          }
        },
        nba: ['Manufacturing', 'Handicrafts'],
        lstupdt: '01/12/2023'
      }]
    }
  }
}

export async function mockVerifyGST(gstin: string): Promise<GSTVerificationResponse> {
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000))

  const mockData = MOCK_GST_DATA[gstin]
  if (mockData) {
    return mockData
  }

  return {
    success: false,
    message: 'Invalid GSTIN or GSTIN not found',
    errorCode: 'GST_001'
  }
}
