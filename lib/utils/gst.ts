/**
 * Utility functions for GST (Goods and Services Tax) number processing
 */

/**
 * GST number structure constants (15 characters)
 * - Positions 0-1: State code (2 digits)
 * - Positions 2-11: PAN number (10 characters)
 * - Position 12: Entity type (1 char)
 * - Position 13: Z (fixed)
 * - Position 14: Checksum (1 char)
 */
export const GST_PAN_START = 2;
export const GST_PAN_END = 12;

/**
 * Strict GST regex validation pattern
 * - Position 13: Entity type (1-9 or A-Z, excluding 0)
 * - Position 13: Must be 'Z'
 * - Case insensitive
 */
export const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}[Z]{1}[0-9A-Z]{1}$/i;

/**
 * PAN number validation regex
 * - 5 letters + 4 digits + 1 letter
 * - Case insensitive
 */
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i;

/**
 * Extracts PAN number from a valid GSTIN (Goods and Services Tax Identification Number)
 *
 * The PAN is embedded in positions 3-12 of the 15-character GSTIN.
 * This function validates the GSTIN format, extracts the PAN, validates it,
 * and returns the uppercase PAN string if valid.
 *
 * @param gstin - The 15-character GSTIN string
 * @returns The 10-character PAN number in uppercase, or null if invalid
 *
 * @example
 * ```typescript
 * extractPANFromGST("27AABCT9205K1Z0") // Returns "AABCT9205K"
 * extractPANFromGST("invalid") // Returns null
 * ```
 */
export function extractPANFromGST(gstin: string): string | null {
  // Basic length check
  if (!gstin || gstin.length !== 15) return null;

  // Validate GST format (strict regex)
  if (!GST_REGEX.test(gstin)) return null;

  // Extract PAN from positions 2-12 (0-indexed: 2 to 11 inclusive)
  const pan = gstin.substring(GST_PAN_START, GST_PAN_END);

  // Validate extracted PAN format
  if (!PAN_REGEX.test(pan)) return null;

  // Return uppercase PAN
  return pan.toUpperCase();
}