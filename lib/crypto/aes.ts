import { createCipheriv, createDecipheriv } from 'node:crypto'

function assert16(buf: Buffer, label: 'key' | 'iv') {
  if (buf.length !== 16) {
    throw new Error(`${label} must be exactly 16 bytes for AES-128 (got ${buf.length})`)
  }
}

export function encryptAes128Cbc(plaintext: string, key: Buffer, iv: Buffer): string {
  assert16(key, 'key')
  assert16(iv, 'iv')
  const cipher = createCipheriv('aes-128-cbc', key, iv)
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return ct.toString('base64').replaceAll('+', '-').replaceAll('/', '_')
}

export function decryptAes128Cbc(urlSafeBase64: string, key: Buffer, iv: Buffer): string {
  assert16(key, 'key')
  assert16(iv, 'iv')
  const standard = urlSafeBase64.replaceAll('-', '+').replaceAll('_', '/')
  const ct = Buffer.from(standard, 'base64')
  const decipher = createDecipheriv('aes-128-cbc', key, iv)
  const pt = Buffer.concat([decipher.update(ct), decipher.final()])
  return pt.toString('utf8')
}
