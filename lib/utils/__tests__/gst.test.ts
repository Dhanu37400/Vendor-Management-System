import { describe, it, expect } from 'vitest'
import { extractPANFromGST } from '../gst'

describe('extractPANFromGST', () => {
  it('should extract PAN from valid GST numbers', () => {
    const testCases = [
      { gst: '27AABCT9205K1Z0', expected: 'AABCT9205K' },
      { gst: '29AAAAA0000A1Z5', expected: 'AAAAA0000A' },
      { gst: '07AABCD1234E1Z8', expected: 'AABCD1234E' },
      { gst: '24AABGH5678I1ZJ', expected: 'AABGH5678I' },
      { gst: '33AABKL1234M1ZN', expected: 'AABKL1234M' },
      { gst: '19AABPQ1234R1ZS', expected: 'AABPQ1234R' },
      { gst: '08AABRS1234T1ZU', expected: 'AABRS1234T' },
      { gst: '36AABTU1234V1ZW', expected: 'AABTU1234V' },
      { gst: '04AABVW1234X1ZY', expected: 'AABVW1234X' },
    ]

    testCases.forEach(({ gst, expected }) => {
      expect(extractPANFromGST(gst)).toBe(expected)
    })
  })

  it('should return null for invalid GST length', () => {
    expect(extractPANFromGST('')).toBeNull()
    expect(extractPANFromGST('123')).toBeNull()
    expect(extractPANFromGST('27AABCT9205K1Z0123')).toBeNull() // 16 chars
  })

  it('should return null for invalid GST format', () => {
    expect(extractPANFromGST('27XXXXX9999X0Z0')).toBeNull() // Position 13 is 0 (invalid)
    expect(extractPANFromGST('27AABCT9205K1Z ')).toBeNull() // Space in GST
    expect(extractPANFromGST('27AABCT9205K1Z!')).toBeNull() // Invalid character
  })

  it('should return null for GST with invalid PAN pattern in positions 3-12', () => {
    // This would be invalid GST anyway due to checksum, but testing extraction
    expect(extractPANFromGST('2712345678901Z0')).toBeNull() // All digits in PAN position
  })

  it('should normalize PAN to uppercase', () => {
    // Note: GST regex requires uppercase, so this won't happen, but defensive
    const result = extractPANFromGST('27AABCT9205K1Z0')
    expect(result).toBe('AABCT9205K')
    expect(result).toBe(result?.toUpperCase())
  })

  it('should handle edge cases', () => {
    // Valid GST with PAN having all same letters
    expect(extractPANFromGST('29AAAAA0000A1Z5')).toBe('AAAAA0000A')
    // Valid GST with PAN having numbers
    expect(extractPANFromGST('27AABCT9205K1Z0')).toBe('AABCT9205K')
  })

  it('should return null for null/undefined input', () => {
    // @ts-expect-error Testing invalid input
    expect(extractPANFromGST(null)).toBeNull()
    // @ts-expect-error Testing invalid input
    expect(extractPANFromGST(undefined)).toBeNull()
  })
})