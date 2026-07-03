import 'server-only'
import type { VendorRegistrationInput } from '@/lib/validations/vendor-registration'
import type {
  InviteVendorFromGSTInput,
  VendorSelfSubmitData,
} from '@/lib/validations/vendor-creation-wizard'

export type VendorCreateDTO = VendorRegistrationInput
export type VendorInviteFromGSTDTO = InviteVendorFromGSTInput

export type ActorContext = { userId: string }

export type VendorCreatedResult = {
  vendorId: string
  businessName: string
}

export type VendorInvitationCreatedResult = {
  vendorId: string
  invitationId: string
  invitationUrl: string
}

export type VendorUpdateDTO = VendorRegistrationInput

export type VendorUpdateResult = {
  vendorId: string
}

export type VendorActivateDTO = VendorRegistrationInput

export type VendorActivateResult = {
  vendorId: string
}

export type VendorReviewUpdateDTO = VendorRegistrationInput

export type VendorReviewUpdateResult = {
  vendorId: string
}

export type VendorSelfRegistrationDTO = VendorSelfSubmitData

export type VendorSelfRegistrationResult = {
  vendorId: string
}
