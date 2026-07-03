import { encryptAes128Cbc, decryptAes128Cbc } from '../lib/crypto/aes'

// 16-byte key / IV. Defaults to the spec sample values used by the Masterall
// gateway tests. Override with real credentials via env:
//   MASTERALL_API_AES_KEY / MASTERALL_API_AES_IV
const KEY = Buffer.from(process.env.MASTERALL_API_AES_KEY ?? '8080808080808080', 'utf8')
const IV = Buffer.from(process.env.MASTERALL_API_AES_IV ?? '8080808080808080', 'utf8')

function usage(): never {
  console.log(`Usage:
  npx tsx scripts/test-aes.ts encrypt <plaintext>
  npx tsx scripts/test-aes.ts decrypt <urlSafeBase64>
  npx tsx scripts/test-aes.ts roundtrip <plaintext>   # encrypt then decrypt, verify identity

Key/IV come from MASTERALL_API_AES_KEY / MASTERALL_API_AES_IV (default: 8080808080808080).

Examples:
  npx tsx scripts/test-aes.ts encrypt '{"employeeid":"159"}'
  npx tsx scripts/test-aes.ts decrypt aefGNyG3NJvvGEMYqMFjXX7hGfEcZwgTjt3W8BPRHao=`)
  process.exit(1)
}

function main() {
  const [mode, ...rest] = process.argv.slice(2)
  // Join the rest so unquoted input with spaces still works, though quoting is recommended.
  const input = rest.join(' ')

  if (!mode || !input) usage()
  console.log(`key length: ${KEY.length} bytes, iv length: ${IV.length} bytes\n`)

  switch (mode) {
    case 'encrypt': {
      console.log('plaintext: ', input)
      console.log('ciphertext:', encryptAes128Cbc(input, KEY, IV))
      break
    }
    case 'decrypt': {
      console.log('ciphertext:', input)
      console.log('plaintext: ', decryptAes128Cbc(input, KEY, IV))
      break
    }
    case 'roundtrip': {
      const ct = encryptAes128Cbc(input, KEY, IV)
      const pt = decryptAes128Cbc(ct, KEY, IV)
      console.log('plaintext: ', input)
      console.log('ciphertext:', ct)
      console.log('decrypted: ', pt)
      console.log(pt === input ? '\n✅ round-trip identity holds' : '\n❌ MISMATCH — decrypt did not return the original')
      if (pt !== input) process.exit(1)
      break
    }
    default:
      console.error(`Unknown mode: ${mode}\n`)
      usage()
  }
}

main()
