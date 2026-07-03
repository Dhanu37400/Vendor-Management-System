import { describe, it, expect } from 'vitest'
import { encryptAes128Cbc, decryptAes128Cbc } from '../aes'

const KEY = Buffer.from('8080808080808080', 'utf8')
const IV = Buffer.from('8080808080808080', 'utf8')

describe('encryptAes128Cbc / decryptAes128Cbc', () => {
  it('is identity for round-trip on non-trivial JSON strings', () => {
    const plaintext = '{"employeeid":"159","name":"Ananth"}'
    const ct = encryptAes128Cbc(plaintext, KEY, IV)
    expect(decryptAes128Cbc(ct, KEY, IV)).toBe(plaintext)
  })

  it('round-trips empty string', () => {
    const ct = encryptAes128Cbc('', KEY, IV)
    expect(decryptAes128Cbc(ct, KEY, IV)).toBe('')
  })

  it('round-trips multi-block payloads (cross-block padding)', () => {
    const longText = JSON.stringify({ a: 'x'.repeat(1024) })
    const ct = encryptAes128Cbc(longText, KEY, IV)
    expect(decryptAes128Cbc(ct, KEY, IV)).toBe(longText)
  })

  it('emits URL-safe base64 alphabet — no "+" or "/"', () => {
    // Generate many ciphertexts to make it statistically very likely to include
    // bytes that would normally encode to "+" / "/".
    for (let i = 0; i < 64; i++) {
      const plaintext = `payload-${i}-${'A'.repeat(i)}`
      const ct = encryptAes128Cbc(plaintext, KEY, IV)
      expect(ct).not.toMatch(/[+/]/)
    }
  })

  it('decrypts the spec sample ciphertext back to the documented plaintext', () => {
    const sampleCiphertext = 'aefGNyG3NJvvGEMYqMFjXX7hGfEcZwgTjt3W8BPRHao='
    expect(decryptAes128Cbc(sampleCiphertext, KEY, IV)).toBe('{"employeeid":"159"}')
  })

  it('encrypting the spec sample plaintext produces the documented ciphertext', () => {
    expect(encryptAes128Cbc('{"employeeid":"159"}', KEY, IV))
      .toBe('aefGNyG3NJvvGEMYqMFjXX7hGfEcZwgTjt3W8BPRHao=')
  })

  it('decrypts a URL-safe ciphertext that originally contained "+" / "/"', () => {
    // Produce something with "+" or "/" in standard alphabet by trying many inputs,
    // confirming our decrypt path normalizes back correctly.
    let urlSafe = ''
    let plain = ''
    for (let i = 0; i < 256 && !/[-_]/.test(urlSafe); i++) {
      plain = `seek-${i}`
      urlSafe = encryptAes128Cbc(plain, KEY, IV)
    }
    expect(urlSafe).toMatch(/[-_]/) // sanity: we found a URL-safe-substituted ciphertext
    expect(decryptAes128Cbc(urlSafe, KEY, IV)).toBe(plain)
  })

  it('throws when key length is not 16 bytes', () => {
    const badKey = Buffer.from('80808080808080808', 'utf8') // 17 bytes
    expect(() => encryptAes128Cbc('hi', badKey, IV)).toThrow(/key must be exactly 16 bytes/)
    expect(() => decryptAes128Cbc('AAAA', badKey, IV)).toThrow(/key must be exactly 16 bytes/)
  })

  it('throws when IV length is not 16 bytes', () => {
    const badIv = Buffer.from('808080', 'utf8') // 6 bytes
    expect(() => encryptAes128Cbc('hi', KEY, badIv)).toThrow(/iv must be exactly 16 bytes/)
    expect(() => decryptAes128Cbc('AAAA', KEY, badIv)).toThrow(/iv must be exactly 16 bytes/)
  })
})
