import { describe, it, expect } from 'vitest'
import {
  transformResponse,
  verifyMsmeNumber,
  MSMEAPIError,
  type RawMsmeVerifyResponse,
} from '../msme-api'

function buildRaw(overrides: Partial<NonNullable<RawMsmeVerifyResponse['result']>['main_details']> = {}): RawMsmeVerifyResponse {
  return {
    statusCode: 200,
    success: true,
    result: {
      uan: 'UDYAM-DL-03-0006399',
      main_details: {
        enterprise_type_list: [
          { classification_year: '2023-24', enterprise_type: 'Micro', classification_date: '2023-05-09' },
          { classification_year: '2022-23', enterprise_type: 'Micro', classification_date: '2022-06-26' },
        ],
        name_of_enterprise: 'M/S CONSUMER CONNECT',
        major_activity: 'Services',
        organization_type: 'Partnership',
        date_of_commencement: '2012-04-10',
        registration_date: '2021-03-18',
        flat: '226-B/5',
        name_of_building: 'FIRST FLOOR',
        road: 'PRAKASH MOHALLA',
        city: 'DELHI',
        state: 'DELHI',
        pin: '110065',
        mobile_number: '99*****365',
        email: 'jamilkhan@consumer-connect.in',
        ...overrides,
      },
    },
  }
}

describe('transformResponse', () => {
  it('normalises snake_case payload into camelCase details', () => {
    const result = transformResponse(buildRaw())
    expect(result.idNumber).toBe('UDYAM-DL-03-0006399')
    expect(result.enterpriseName).toBe('M/S CONSUMER CONNECT')
    expect(result.organisationType).toBe('Partnership')
    expect(result.majorActivity).toBe('Services')
    expect(result.address).toMatchObject({
      flat: '226-B/5',
      building: 'FIRST FLOOR',
      road: 'PRAKASH MOHALLA',
      city: 'DELHI',
      state: 'DELHI',
      pincode: '110065',
    })
    expect(result.contact.email).toBe('jamilkhan@consumer-connect.in')
  })

  it('picks the latest classification by year, ignoring upstream order', () => {
    const raw = buildRaw({
      enterprise_type_list: [
        { classification_year: '2020-21', enterprise_type: 'Micro', classification_date: '2021-03-18' },
        { classification_year: '2023-24', enterprise_type: 'Small', classification_date: '2023-05-09' },
        { classification_year: '2022-23', enterprise_type: 'Micro', classification_date: '2022-06-26' },
      ],
    })
    const result = transformResponse(raw)
    expect(result.classificationYear).toBe('2023-24')
    expect(result.msmeType).toBe('SMALL')
    expect(result.rawClassifications.map(c => c.year)).toEqual(['2023-24', '2022-23', '2020-21'])
  })

  it('uppercases the enterprise_type to match our enum', () => {
    const raw = buildRaw({
      enterprise_type_list: [
        { classification_year: '2023-24', enterprise_type: 'Medium', classification_date: '2023-05-09' },
      ],
    })
    expect(transformResponse(raw).msmeType).toBe('MEDIUM')
  })

  it('throws UPSTREAM_ERROR when enterprise_type_list is empty', () => {
    const raw = buildRaw({ enterprise_type_list: [] })
    expect(() => transformResponse(raw)).toThrowError(MSMEAPIError)
    try {
      transformResponse(raw)
    } catch (e) {
      expect((e as MSMEAPIError).code).toBe('UPSTREAM_ERROR')
    }
  })

  it('throws NOT_FOUND on a 404-shaped response', () => {
    const raw: RawMsmeVerifyResponse = {
      statusCode: 404,
      success: false,
      message: 'MSME number not found in records',
    }
    try {
      transformResponse(raw)
      throw new Error('expected throw')
    } catch (e) {
      expect(e).toBeInstanceOf(MSMEAPIError)
      expect((e as MSMEAPIError).code).toBe('NOT_FOUND')
    }
  })

  it('throws UPSTREAM_ERROR when main_details is missing', () => {
    const raw: RawMsmeVerifyResponse = { statusCode: 200, success: true, result: {} }
    try {
      transformResponse(raw)
      throw new Error('expected throw')
    } catch (e) {
      expect(e).toBeInstanceOf(MSMEAPIError)
      expect((e as MSMEAPIError).code).toBe('UPSTREAM_ERROR')
    }
  })
})

describe('verifyMsmeNumber (format validation)', () => {
  it('rejects malformed Udyam numbers with INVALID_FORMAT', async () => {
    await expect(verifyMsmeNumber('NOT-A-UDYAM-NUMBER')).rejects.toMatchObject({
      name: 'MSMEAPIError',
      code: 'INVALID_FORMAT',
    })
  })

  it('rejects an almost-valid number missing digits', async () => {
    await expect(verifyMsmeNumber('UDYAM-DL-03-1')).rejects.toMatchObject({
      code: 'INVALID_FORMAT',
    })
  })

  it('accepts a well-formed Udyam number against the mock fixture', async () => {
    const result = await verifyMsmeNumber('UDYAM-DL-03-0006399')
    expect(result.idNumber).toBe('UDYAM-DL-03-0006399')
    expect(result.msmeType).toBe('MICRO')
    expect(result.enterpriseName).toBe('M/S CONSUMER CONNECT')
  })

  it('rejects unknown numbers with NOT_FOUND', async () => {
    await expect(verifyMsmeNumber('UDYAM-XX-99-9999999')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
