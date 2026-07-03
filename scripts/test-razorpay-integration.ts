import { createBankAccountValidation, deriveStatus } from '../lib/integrations/razorpay/razorpay-verification.js'
import { mockBuildWebhookPayload } from '../lib/integrations/razorpay/razorpay-verification-mock.js'
import { verifyWebhookSignature } from '../lib/integrations/razorpay/razorpay-webhook.js'
import crypto from 'crypto'

async function testRazorpayIntegration() {
  console.log('🧪 Testing Razorpay Bank Account Validation Integration\n')

  // Test 1: Mock verification client
  console.log('1️⃣ Testing mock verification client...')
  try {
    const result = await createBankAccountValidation({
      bankAccountId: 'test_123',
      accountNumber: '1234567890001',
      ifsc: 'HDFC0000001',
      accountHolderName: 'Test User',
      vendorEmail: 'test@example.com',
      vendorPhone: '9876543210',
      vendorId: 'vendor_123',
    })
    console.log('   ✅ Mock client returned:', result)
    console.log('   ✅ favId format:', result.favId.startsWith('fav_mock_'))
  } catch (error) {
    console.error('   ❌ Mock client failed:', error)
  }

  // Test 2: Webhook payload builder
  console.log('\n2️⃣ Testing webhook payload builder...')
  const testCases = [
    { suffix: '0001', expected: 'VERIFIED' },
    { suffix: '0002', expected: 'NAME_MISMATCH' },
    { suffix: '0003', expected: 'INVALID' },
    { suffix: '0004', expected: 'FAILED' },
  ]

  for (const testCase of testCases) {
    const payload = mockBuildWebhookPayload('fav_test', `12345${testCase.suffix}`)
    const status = deriveStatus(payload)
    const passed = status === testCase.expected
    console.log(`   ${passed ? '✅' : '❌'} Account ending in ${testCase.suffix}: ${status} (expected ${testCase.expected})`)
  }

  // Test 3: Webhook signature verification
  console.log('\n3️⃣ Testing webhook signature verification...')
  const testBody = JSON.stringify({ test: 'data' })
  const testSecret = 'test_secret_123'
  process.env.RAZORPAY_WEBHOOK_SECRET = testSecret
  
  const validSignature = crypto.createHmac('sha256', testSecret).update(testBody).digest('hex')
  const invalidSignature = 'invalid_signature'

  const validResult = verifyWebhookSignature(testBody, validSignature)
  const invalidResult = verifyWebhookSignature(testBody, invalidSignature)

  console.log(`   ${validResult ? '✅' : '❌'} Valid signature accepted: ${validResult}`)
  console.log(`   ${!invalidResult ? '✅' : '❌'} Invalid signature rejected: ${!invalidResult}`)

  // Test 4: Status derivation logic
  console.log('\n4️⃣ Testing status derivation logic...')
  const statusTests = [
    {
      input: { favId: 'test', status: 'completed' as const, accountStatus: 'active', registeredName: 'Test', nameMatchScore: 100, utr: 'UTR123', failureReason: null },
      expected: 'VERIFIED'
    },
    {
      input: { favId: 'test', status: 'completed' as const, accountStatus: 'active', registeredName: 'Test', nameMatchScore: 70, utr: 'UTR123', failureReason: null },
      expected: 'NAME_MISMATCH'
    },
    {
      input: { favId: 'test', status: 'completed' as const, accountStatus: 'invalid', registeredName: null, nameMatchScore: null, utr: null, failureReason: 'Account closed' },
      expected: 'INVALID'
    },
    {
      input: { favId: 'test', status: 'failed' as const, accountStatus: null, registeredName: null, nameMatchScore: null, utr: null, failureReason: 'Bank error' },
      expected: 'FAILED'
    },
  ]

  for (const test of statusTests) {
    const result = deriveStatus(test.input)
    const passed = result === test.expected
    console.log(`   ${passed ? '✅' : '❌'} ${test.expected}: ${result}`)
  }

  console.log('\n✅ All tests completed!')
}

testRazorpayIntegration().catch(console.error)
