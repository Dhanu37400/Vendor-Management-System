# Vendor Workflow Test

## Purpose
Tests the complete vendor submission and workflow initiation process.

## What It Tests

1. ✅ System user setup
2. ✅ Business type setup
3. ✅ Vendor invitation creation
4. ✅ Vendor registration with all related data
5. ✅ Workflow definition exists
6. ✅ Workflow initiation
7. ✅ Approval steps creation
8. ✅ Database state verification

## Prerequisites

1. Database must be running
2. Workflow definitions must be seeded:
   ```bash
   npx ts-node prisma/seed.ts
   ```
3. System user will be created automatically if not exists

## Running the Test

```bash
npm run test:vendor-workflow
```

Or directly:
```bash
npx ts-node scripts/test-vendor-workflow.ts
```

## Expected Output

```
🧪 Testing Vendor Submission and Workflow Initiation

1️⃣ Setting up test data...
   ✅ System user ready: system@vms.local
   ✅ Business type ready: Private Limited

2️⃣ Creating vendor invitation...
   ✅ Invitation created with token: clxxx...

3️⃣ Submitting vendor registration...
   ✅ Vendor created: Test Vendor Corp
   📊 Status: Submitted
   📊 Workflow Status: PENDING

4️⃣ Checking workflow definition...
   ✅ Workflow definition found: Vendor Registration Approval

5️⃣ Initiating workflow...
   ✅ Workflow created: clxxx...
   📊 Status: IN_PROGRESS
   📊 Current Step: 1

6️⃣ Workflow Steps:
   1. Branch Manager Approval
      Role: Branch Manager
      Status: PENDING
      Due: [date]
   2. Procurement Manager Approval
      Role: Procurement Manager
      Status: PENDING
      Due: [date]

7️⃣ Verifying database state...
   ✅ Vendor status: Submitted
   ✅ Workflow status: PENDING
   ✅ Workflow exists: true
   ✅ Workflow status: IN_PROGRESS
   ✅ Approval steps created: 2

✅ TEST PASSED - All checks successful!

📋 Summary:
   Vendor ID: clxxx...
   Workflow ID: clxxx...
   Total Steps: 2
   Vendor Status: Submitted
   Workflow Status: IN_PROGRESS
```

## Cleanup

The test creates real data in the database. To clean up:

```sql
-- The test output will show the vendor ID
DELETE FROM vendors WHERE id = 'clxxx...';
```

Or clean up all test vendors:

```sql
DELETE FROM vendors WHERE business_name = 'Test Vendor Corp';
```

## Troubleshooting

### Error: No workflow definition found
**Solution**: Run the seed script to create workflow definitions
```bash
npx ts-node prisma/seed.ts
```

### Error: Database connection failed
**Solution**: Ensure PostgreSQL is running and DATABASE_URL is correct in .env

### Error: Role not found
**Solution**: Ensure roles are seeded in the database
```bash
npx ts-node prisma/seed.ts
```

### Error: Foreign key constraint failed on created_by
**Solution**: The test will automatically create a system user. If you see this error, ensure the database is accessible and the user table exists.

## What This Validates

✅ Vendor creation with status "Submitted"
✅ Vendor workflowStatus set to "PENDING"
✅ Workflow automatically initiated
✅ Workflow has correct entity type and entity ID
✅ Approval steps created based on workflow definition
✅ Steps assigned to correct roles
✅ First step is in PENDING status
✅ Workflow status is IN_PROGRESS

## Integration with Actual Flow

This test simulates what happens when:
1. A vendor receives an invitation
2. Fills out the registration form
3. Submits the form
4. System creates vendor record
5. System initiates approval workflow

The actual implementation in `app/vendor-registration/[token]/actions.ts` follows the same pattern.
