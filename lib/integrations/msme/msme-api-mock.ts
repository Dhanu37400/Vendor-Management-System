import type { RawMsmeVerifyResponse } from './msme-api'

export const MOCK_MSME_DATA: Record<string, RawMsmeVerifyResponse> = {
  'UDYAM-DL-03-0006399': {
    result: {
      client_id: 'uan_hBjvchJeeauNmypgXysb',
      uan: 'UDYAM-DL-03-0006399',
      main_details: {
        enterprise_type_list: [
          { classification_year: '2023-24', enterprise_type: 'Micro', classification_date: '2023-05-09' },
          { classification_year: '2022-23', enterprise_type: 'Micro', classification_date: '2022-06-26' },
          { classification_year: '2021-22', enterprise_type: 'Micro', classification_date: '2021-05-16' },
          { classification_year: '2020-21', enterprise_type: 'Micro', classification_date: '2021-03-18' },
        ],
        name_of_enterprise: 'M/S CONSUMER CONNECT',
        major_activity: 'Services',
        social_category: 'General',
        date_of_commencement: '2012-04-10',
        dic_name: 'NEW DELHI',
        state: 'DELHI',
        applied_date: '2021-03-18',
        flat: '226-B/5',
        name_of_building: 'FIRST FLOOR',
        road: 'PRAKASH MOHALLA',
        village: 'EAST OF KAILASH',
        block: 'B',
        city: 'DELHI',
        pin: '110065',
        mobile_number: '99*****365',
        email: 'jamilkhan@consumer-connect.in',
        organization_type: 'Partnership',
        gender: 'Male',
        date_of_incorporation: '2012-04-10',
        msme_dfo: 'DELHI',
        registration_date: '2021-03-18',
      },
    },
    statusCode: 200,
    success: true,
  },
  'UDYAM-MH-05-0001234': {
    result: {
      client_id: 'uan_mh_test',
      uan: 'UDYAM-MH-05-0001234',
      main_details: {
        enterprise_type_list: [
          { classification_year: '2023-24', enterprise_type: 'Small', classification_date: '2023-08-12' },
          { classification_year: '2022-23', enterprise_type: 'Micro', classification_date: '2022-09-01' },
        ],
        name_of_enterprise: 'NORTH STAR INDUSTRIES',
        major_activity: 'Manufacturing',
        social_category: 'General',
        date_of_commencement: '2018-06-15',
        dic_name: 'PUNE',
        state: 'MAHARASHTRA',
        applied_date: '2020-04-10',
        flat: 'Plot 42',
        name_of_building: 'Industrial Estate',
        road: 'MIDC Road',
        village: 'Bhosari',
        city: 'PUNE',
        pin: '411026',
        mobile_number: '98*****123',
        email: 'info@northstar.example',
        organization_type: 'Private Limited Company',
        gender: 'Male',
        date_of_incorporation: '2018-06-15',
        msme_dfo: 'PUNE',
        registration_date: '2020-04-10',
      },
    },
    statusCode: 200,
    success: true,
  },
}

export async function mockVerifyMsme(idNumber: string): Promise<RawMsmeVerifyResponse> {
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 800))

  const data = MOCK_MSME_DATA[idNumber]
  if (data) return data

  return {
    statusCode: 404,
    success: false,
    message: 'MSME number not found in records',
  }
}
