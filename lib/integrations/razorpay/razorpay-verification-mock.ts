import { RazorpayValidationRequest, RazorpayValidationCreatedResponse, RazorpayWebhookValidationResult } from './razorpay-verification'

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function mockCreateValidation(req: RazorpayValidationRequest): Promise<RazorpayValidationCreatedResponse> {
  await sleep(500 + Math.random() * 500)
  
  const timestamp = Date.now()
  return {
    favId: `fav_mock_${timestamp}`,
    faId: `fa_mock_${timestamp}`,
    contactId: `cont_mock_${timestamp}`,
    status: 'created',
  }
}

export async function mockFetchValidation(favId: string): Promise<RazorpayWebhookValidationResult> {
  await sleep(100 + Math.random() * 200)

  return {
    favId,
    status: 'completed',
    accountStatus: 'active',
    registeredName: 'Mock Account Holder',
    nameMatchScore: 95,
    utr: `UTR${Date.now()}`,
    failureReason: null,
  }
}

export function mockBuildWebhookPayload(favId: string, accountNumber: string): RazorpayWebhookValidationResult {
  const lastFourDigits = accountNumber.slice(-4)
  
  switch (lastFourDigits) {
    case '0001':
      return {
        favId,
        status: 'completed',
        accountStatus: 'active',
        registeredName: 'Test Account Holder',
        nameMatchScore: 100,
        utr: `UTR${Date.now()}`,
        failureReason: null,
      }
    
    case '0002':
      return {
        favId,
        status: 'completed',
        accountStatus: 'active',
        registeredName: 'Different Name',
        nameMatchScore: 60,
        utr: `UTR${Date.now()}`,
        failureReason: null,
      }
    
    case '0003':
      return {
        favId,
        status: 'completed',
        accountStatus: 'invalid',
        registeredName: null,
        nameMatchScore: null,
        utr: null,
        failureReason: 'Account does not exist',
      }
    
    case '0004':
      return {
        favId,
        status: 'failed',
        accountStatus: null,
        registeredName: null,
        nameMatchScore: null,
        utr: null,
        failureReason: 'Bank service unavailable',
      }
    
    default:
      return {
        favId,
        status: 'completed',
        accountStatus: 'active',
        registeredName: 'Mock Account Holder',
        nameMatchScore: 95,
        utr: `UTR${Date.now()}`,
        failureReason: null,
      }
  }
}
