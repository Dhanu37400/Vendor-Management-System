-- AlterTable
ALTER TABLE "vendors" ADD COLUMN     "oracle_vendor_code" TEXT;

-- CreateIndex
CREATE INDEX "vendors_oracle_vendor_code_idx" ON "vendors"("oracle_vendor_code");
