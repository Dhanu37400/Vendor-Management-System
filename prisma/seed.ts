import { PrismaClient } from '@prisma/client'
import { createRequire } from 'node:module'
import { VENDOR_STATUS } from '../lib/vendor/vendor-status'

const require = createRequire(import.meta.url)
const bcrypt = require('bcryptjs') as typeof import('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Create Permissions
  const permissions = [
    // Vendors
    { name: 'vendors:create', module: 'vendors', action: 'create', description: 'Create new vendors' },
    { name: 'vendors:read', module: 'vendors', action: 'read', description: 'View vendor information' },
    { name: 'vendors:update', module: 'vendors', action: 'update', description: 'Update vendor information' },
    { name: 'vendors:delete', module: 'vendors', action: 'delete', description: 'Delete vendors' },
    { name: 'vendors:approve', module: 'vendors', action: 'approve', description: 'Approve vendor registrations' },
    { name: 'vendors:export', module: 'vendors', action: 'export', description: 'Export vendor data' },
    { name: 'vendors:deactivate', module: 'vendors', action: 'deactivate', description: 'Deactivate vendors in bulk' },

    // Invoices
    { name: 'invoices:create', module: 'invoices', action: 'create', description: 'Create new invoices' },
    { name: 'invoices:read', module: 'invoices', action: 'read', description: 'View invoice information' },
    { name: 'invoices:update', module: 'invoices', action: 'update', description: 'Update invoice information' },
    { name: 'invoices:delete', module: 'invoices', action: 'delete', description: 'Delete invoices' },
    { name: 'invoices:approve', module: 'invoices', action: 'approve', description: 'Approve invoices' },
    { name: 'invoices:reject', module: 'invoices', action: 'reject', description: 'Reject invoices' },
    { name: 'invoices:export', module: 'invoices', action: 'export', description: 'Export invoice data' },
    
    // Users
    { name: 'users:create', module: 'users', action: 'create', description: 'Create new users' },
    { name: 'users:read', module: 'users', action: 'read', description: 'View user information' },
    { name: 'users:update', module: 'users', action: 'update', description: 'Update user information' },
    { name: 'users:delete', module: 'users', action: 'delete', description: 'Delete users' },
    { name: 'users:manage', module: 'users', action: 'manage', description: 'Full user management' },
    
    // Documents
    { name: 'documents:create', module: 'documents', action: 'create', description: 'Upload documents' },
    { name: 'documents:read', module: 'documents', action: 'read', description: 'View documents' },
    { name: 'documents:update', module: 'documents', action: 'update', description: 'Update documents' },
    { name: 'documents:delete', module: 'documents', action: 'delete', description: 'Delete documents' },
    { name: 'documents:approve', module: 'documents', action: 'approve', description: 'Approve documents' },
    
    // Approvals
    { name: 'approvals:read', module: 'approvals', action: 'read', description: 'View approval workflows' },
    { name: 'approvals:approve', module: 'approvals', action: 'approve', description: 'Approve items' },
    { name: 'approvals:reject', module: 'approvals', action: 'reject', description: 'Reject items' },
    
    // Reports
    { name: 'reports:read', module: 'reports', action: 'read', description: 'View reports' },
    { name: 'reports:export', module: 'reports', action: 'export', description: 'Export reports' },
    
    // Settings
    { name: 'settings:read', module: 'settings', action: 'read', description: 'View settings' },
    { name: 'settings:manage', module: 'settings', action: 'manage', description: 'Manage system settings' },

    // Queries (vendor clarification queries)
    { name: 'queries:create', module: 'queries', action: 'create', description: 'Raise a clarification query against a vendor' },
    { name: 'queries:read', module: 'queries', action: 'read', description: 'View vendor clarification queries' },
    { name: 'queries:reply', module: 'queries', action: 'reply', description: 'Reply to a clarification query' },
    { name: 'queries:close', module: 'queries', action: 'close', description: 'Close a clarification query (creator only)' },
    { name: 'queries:reopen', module: 'queries', action: 'reopen', description: 'Reopen a clarification query (creator only)' },

    // Audit
    { name: 'audit:read', module: 'audit', action: 'read', description: 'View audit logs' },
  ]

  console.log('Creating permissions...')
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { name: permission.name },
      update: {},
      create: permission,
    })
  }

  // Create Roles with permissions
  const roles = [
    {
      name: 'Admin',
      description: 'System administrator with full access',
      isSystemRole: true,
      permissions: permissions.map(p => p.name), // All permissions
    },
    {
      name: 'Procurement Manager',
      description: 'Manages vendor onboarding and relationships',
      isSystemRole: true,
      // Distribution-list address for the role-based (2nd) approval step. Role-based
      // workflow notifications go to this alias instead of every member.
      groupAliasEmail: 'vms-accounts-team@example.com',
      permissions: [
        'vendors:create', 'vendors:read', 'vendors:update', 'vendors:approve', 'vendors:export', 'vendors:deactivate',
        'documents:read', 'documents:approve',
        'approvals:read', 'approvals:approve', 'approvals:reject',
        'reports:read', 'reports:export',
        'queries:read', 'queries:reply',
      ],
    },
    {
      name: 'Finance Lead',
      description: 'Reviews and approves invoices',
      isSystemRole: true,
      permissions: [
        'vendors:read',
        'invoices:read', 'invoices:approve', 'invoices:reject', 'invoices:export',
        'documents:read',
        'approvals:read', 'approvals:approve', 'approvals:reject',
        'reports:read', 'reports:export',
      ],
    },
    {
      name: 'Compliance Officer',
      description: 'Ensures regulatory compliance and risk management',
      isSystemRole: true,
      permissions: [
        'vendors:read', 'vendors:export',
        'invoices:read', 'invoices:export',
        'documents:read', 'documents:approve',
        'approvals:read',
        'reports:read', 'reports:export',
        'queries:create', 'queries:read', 'queries:reply', 'queries:close', 'queries:reopen',
        'audit:read',
      ],
    },
    {
      name: 'Branch Manager',
      description: 'Branch-level vendor approvals',
      isSystemRole: true,
      permissions: [
        'vendors:read', 'vendors:approve',
        'invoices:read', 'invoices:approve', 'invoices:reject',
        'documents:read',
        'approvals:read', 'approvals:approve', 'approvals:reject',
        'reports:read',
        'queries:read', 'queries:reply',
      ],
    },
    {
      name: 'Regional Manager',
      description: 'Regional-level vendor approvals',
      isSystemRole: true,
      permissions: [
        'vendors:read', 'vendors:approve', 'vendors:export',
        'invoices:read', 'invoices:approve', 'invoices:reject', 'invoices:export',
        'documents:read',
        'approvals:read', 'approvals:approve', 'approvals:reject',
        'reports:read', 'reports:export',
      ],
    },
    {
      name: 'Account Manager',
      description: 'Day-to-day vendor management',
      isSystemRole: true,
      permissions: [
        'vendors:read', 'vendors:update',
        'invoices:read',
        'documents:read', 'documents:create',
        'approvals:read',
        'reports:read',
        'queries:read', 'queries:reply',
      ],
    },
    {
      name: 'Vendor',
      description: 'External vendor accessing portal',
      isSystemRole: true,
      permissions: [
        'invoices:create', 'invoices:read',
        'documents:create', 'documents:read',
      ],
    },
  ]

  console.log('Creating roles and assigning permissions...')
  for (const roleData of roles) {
    const groupAliasEmail = (roleData as { groupAliasEmail?: string }).groupAliasEmail
    const role = await prisma.role.upsert({
      where: { name: roleData.name },
      update: { description: roleData.description, groupAliasEmail: groupAliasEmail ?? undefined },
      create: {
        name: roleData.name,
        description: roleData.description,
        isSystemRole: roleData.isSystemRole,
        groupAliasEmail: groupAliasEmail ?? null,
      },
    })

    // Assign permissions to role
    for (const permissionName of roleData.permissions) {
      const permission = await prisma.permission.findUnique({
        where: { name: permissionName },
      })

      if (permission) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId: permission.id,
            },
          },
          update: {},
          create: {
            roleId: role.id,
            permissionId: permission.id,
          },
        })
      }
    }
  }

  // Update existing users to have roleId
  console.log('Updating existing users with roleId...')
  const vendorRole = await prisma.role.findUnique({ where: { name: 'Vendor' } })
  const adminRole = await prisma.role.findUnique({ where: { name: 'Admin' } })
  const internalRole = await prisma.role.findUnique({ where: { name: 'Account Manager' } })

 // Create Admin User
  console.log('Creating admin user...')
  const adminRoleRecord = await prisma.role.findUnique({ where: { name: 'Admin' } })
  if (adminRoleRecord) {
    const hashedPassword = await bcrypt.hash('admin@123', 10)
    await prisma.user.upsert({
      where: { email: 'admin@kotak.com' },
      update: {},
      create: {
        email: 'admin@kotak.com',
        employeeId: '159',
        name: 'Admin User',
        password: hashedPassword,
        role: 'ADMIN',
        roleId: adminRoleRecord.id,
        isActive: true,
      },
    })
    console.log('   ✅ Admin user created (email: admin@kotak.com, password: admin@123)')
  }

  if (vendorRole && adminRole && internalRole) {
    await prisma.user.updateMany({
      where: { role: 'VENDOR', roleId: null },
      data: { roleId: vendorRole.id },
    })

    await prisma.user.updateMany({
      where: { role: 'ADMIN', roleId: null },
      data: { roleId: adminRole.id },
    })

    await prisma.user.updateMany({
      where: { role: 'INTERNAL', roleId: null },
      data: { roleId: internalRole.id },
    })
  }

  // Create Business Types
  const businessTypes = [
    { name: 'Sole Proprietorship' },
    { name: 'Partnership' },
    { name: 'Private Limited Company' },
    { name: 'Public Limited Company' },
    { name: 'LLP' },
    { name: 'Others' },
  ]

  console.log('Creating business types...')
  for (const businessType of businessTypes) {
    await prisma.businessType.upsert({
      where: { name: businessType.name },
      update: {},
      create: businessType,
    })
  }

  // Create Workflow Definitions
  console.log('Creating workflow definitions...')
  const branchManagerRole = await prisma.role.findUnique({ where: { name: 'Branch Manager' } })
  const procurementManagerRole = await prisma.role.findUnique({ where: { name: 'Procurement Manager' } })
  const accountManagerRole = await prisma.role.findUnique({ where: { name: 'Account Manager' } })
  const financeLeadRole = await prisma.role.findUnique({ where: { name: 'Finance Lead' } })
  const complianceOfficerRole = await prisma.role.findUnique({ where: { name: 'Compliance Officer' } })

  if (branchManagerRole && procurementManagerRole && accountManagerRole && financeLeadRole && complianceOfficerRole) {
    const vendorRegistrationSteps = [
      {
        stepNumber: 1,
        stepName: 'Reporting Manager Approval',
        approverRoleId: branchManagerRole.id,
        escalationDays: 2,
        assigneeType: 'INITIATOR_SUPERIOR',
      },
      {
        stepNumber: 2,
        stepName: 'Accounts Team Approval',
        approverRoleId: procurementManagerRole.id,
        escalationDays: 3,
      },
    ]
    await prisma.workflowDefinition.upsert({
      where: { name: 'Vendor Registration Approval' },
      update: { steps: vendorRegistrationSteps },
      create: {
        name: 'Vendor Registration Approval',
        entityType: 'VENDOR_REGISTRATION',
        description: 'Two-step approval for vendor registration',
        steps: vendorRegistrationSteps,
      }
    })

    const demoPassword = await bcrypt.hash('Password@123', 10)
    await prisma.user.upsert({
      where: { email: 'neha@kotak.com' },
      update: {},
      create: {
        email: 'neha@kotak.com',
        employeeId: '184',
        name: 'Neha',
        password: demoPassword,
        role: 'Brach Manager',
        roleId: branchManagerRole.id,
        isActive: true,
      },
    })

    await prisma.user.upsert({
      where: { email: 'jinesh@kotak.com' },
      update: {},
      create: {
        email: 'jinesh@kotak.com',
        employeeId: '190',
        name: 'Jinesh',
        password: demoPassword,
        role: 'Accounts',
        roleId: procurementManagerRole.id,
        isActive: true,
      },
    })

  }

  // Create Document Types
  const documentTypes = [
    // Canonical wizard documents (displayOrder 10-70)
    { name: 'Aadhar Card', isMandatory: false, expiryRequired: false, displayOrder: 10 },
    { name: 'PAN Card', isMandatory: false, expiryRequired: false, displayOrder: 20 },
    { name: 'PAN-Aadhar Linking Document', isMandatory: false, expiryRequired: false, displayOrder: 30 },
    { name: 'Company Certificate', isMandatory: false, expiryRequired: false, displayOrder: 40 },
    { name: 'Cancelled Cheque', isMandatory: false, expiryRequired: false, displayOrder: 50 },
    { name: 'MSME No-Declaration', isMandatory: false, expiryRequired: false, displayOrder: 60 },
    { name: 'Others', isMandatory: false, expiryRequired: false, displayOrder: 70 },
    
    // Existing entries (displayOrder 100+)
    { name: 'GST Certificate', isMandatory: true, expiryRequired: true, displayOrder: 100 },
    { name: 'Bank Statement', isMandatory: true, expiryRequired: false, displayOrder: 110 },
    { name: 'Trade License', isMandatory: false, expiryRequired: true, displayOrder: 120 },
    { name: 'Incorporation Certificate', isMandatory: false, expiryRequired: false, displayOrder: 130 },
    { name: 'MSME Certificate', isMandatory: false, expiryRequired: true, displayOrder: 140 },
  ]

  console.log('Creating document types...')
  for (const docType of documentTypes) {
    await prisma.documentType.upsert({
      where: { name: docType.name },
      update: {},
      create: docType,
    })
  }

  // Create Vendor Statuses
  const vendorStatuses = [
    { name: VENDOR_STATUS.DRAFT, description: 'Vendor registration completed, pending employee review', displayOrder: 0 },
    { name: VENDOR_STATUS.PENDING, description: 'Vendor registration pending approval', displayOrder: 1 },
    { name: VENDOR_STATUS.ACTIVE, description: 'Vendor is active and can submit invoices', displayOrder: 2 },
    { name: VENDOR_STATUS.INACTIVE, description: 'Vendor is temporarily inactive', displayOrder: 3 },
    { name: VENDOR_STATUS.SUSPENDED, description: 'Vendor is suspended due to compliance issues', displayOrder: 4 },
    { name: VENDOR_STATUS.BLACKLISTED, description: 'Vendor is blacklisted', displayOrder: 5 },
  ]

  console.log('Creating vendor statuses...')
  for (const status of vendorStatuses) {
    await prisma.vendorStatus.upsert({
      where: { name: status.name },
      update: {},
      create: status,
    })
  }

  // Create Invoice Statuses
  const invoiceStatuses = [
    { name: 'Draft', description: 'Invoice is in draft state' },
    { name: 'Submitted', description: 'Invoice submitted for approval' },
    { name: 'Under Review', description: 'Invoice is being reviewed' },
    { name: 'Approved', description: 'Invoice approved for payment' },
    { name: 'Rejected', description: 'Invoice rejected' },
    { name: 'Paid', description: 'Invoice payment completed' },
  ]

  console.log('Creating invoice statuses...')
  for (const status of invoiceStatuses) {
    await prisma.invoiceStatus.upsert({
      where: { name: status.name },
      update: {},
      create: status,
    })
  }

  // Create States
  const states = [
    { code: '1', name: 'JAMMU AND KASHMIR', isActive: true },
    { code: '2', name: 'HIMACHAL PRADESH', isActive: true },
    { code: '3', name: 'PUNJAB', isActive: true },
    { code: '4', name: 'CHANDIGARH', isActive: true },
    { code: '5', name: 'UTTARAKHAND', isActive: true },
    { code: '6', name: 'HARYANA', isActive: true },
    { code: '7', name: 'DELHI', isActive: true },
    { code: '8', name: 'RAJASTHAN', isActive: true },
    { code: '9', name: 'UTTAR PRADESH', isActive: true },
    { code: '10', name: 'BIHAR', isActive: true },
    { code: '11', name: 'SIKKIM', isActive: true },
    { code: '12', name: 'ARUNACHAL PRADESH', isActive: true },
    { code: '13', name: 'NAGALAND', isActive: true },
    { code: '14', name: 'MANIPUR', isActive: true },
    { code: '15', name: 'MIZORAM', isActive: true },
    { code: '16', name: 'TRIPURA', isActive: true },
    { code: '17', name: 'MEGHALAYA', isActive: true },
    { code: '18', name: 'ASSAM', isActive: true },
    { code: '19', name: 'WEST BENGAL', isActive: true },
    { code: '20', name: 'JHARKHAND', isActive: true },
    { code: '21', name: 'ODISHA', isActive: true },
    { code: '22', name: 'CHHATTISGARH', isActive: true },
    { code: '23', name: 'MADHYA PRADESH', isActive: true },
    { code: '24', name: 'GUJARAT', isActive: true },
    { code: '25', name: 'DAMAN AND DIU', isActive: true },
    { code: '26', name: 'DADRA AND NAGAR HAVELI AND DAMAN AND DIU', isActive: true },
    { code: '27', name: 'MAHARASHTRA', isActive: true },
    { code: '29', name: 'KARNATAKA', isActive: true },
    { code: '30', name: 'GOA', isActive: true },
    { code: '31', name: 'LAKSHADWEEP', isActive: true },
    { code: '32', name: 'KERALA', isActive: true },
    { code: '33', name: 'TAMIL NADU', isActive: true },
    { code: '34', name: 'PUDUCHERRY', isActive: true },
    { code: '35', name: 'ANDAMAN AND NICOBAR', isActive: true },
    { code: '36', name: 'TELANGANA', isActive: true },
    { code: '37', name: 'ANDHRA PRADESH', isActive: true },
    { code: '38', name: 'Ladakh', isActive: true },
  ]

  console.log('Creating states...')
  for (const state of states) {
    await prisma.state.upsert({
      where: { code: state.code },
      update: { name: state.name, isActive: state.isActive },
      create: state,
    })
  }

  // Create Bank Masters
  const banks = [
    { code: '1', name: 'ABHYUDAYA COOPERATIVE BANK LIMITED', isActive: true },
    { code: '2', name: 'AHMEDABAD MERCANTILE COOPERATIVE BANK', isActive: true },
    { code: '3', name: 'AHMEDNAGAR MERCHANTS CO-OP BANK LTD', isActive: true },
    { code: '4', name: 'AIRTEL PAYMENTS BANK LIMITED', isActive: true },
    { code: '5', name: 'AKOLA JANATA COMMERCIAL COOPERATIVE BANK', isActive: true },
    { code: '6', name: 'ALMORA URBAN COOPERATIVE BANK LTD.', isActive: true },
    { code: '7', name: 'AMBARNATH JAI HIND CO -OP BANK LTD', isActive: true },
    { code: '8', name: 'ANDHRA PRADESH GRAMEEN VIKAS BANK', isActive: true },
    { code: '9', name: 'ANDHRA PRAGATHI GRAMEENA BANK', isActive: true },
    { code: '10', name: 'APNA SAHAKARI BANK LIMITED', isActive: true },
    { code: '11', name: 'AU SMALL FINANCE BANK LIMITED', isActive: true },
    { code: '12', name: 'AUSTRALIA AND NEW ZEALAND BANKING GROUP LIMITED', isActive: true },
    { code: '13', name: 'AXIS BANK', isActive: true },
    { code: '14', name: 'B N P PARIBAS', isActive: true },
    { code: '15', name: 'BANDHAN BANK LIMITED', isActive: true },
    { code: '16', name: 'BANK OF AMERICA', isActive: true },
    { code: '17', name: 'BANK OF BAHARAIN AND KUWAIT BSC', isActive: true },
    { code: '18', name: 'BANK OF BARODA', isActive: true },
    { code: '19', name: 'BANK OF CEYLON', isActive: true },
    { code: '20', name: 'BANK OF INDIA', isActive: true },
    { code: '21', name: 'BANK OF MAHARASHTRA', isActive: true },
    { code: '22', name: 'MUFG Bank, Ltd.', isActive: true },
    { code: '23', name: 'BARCLAYS BANK', isActive: true },
    { code: '24', name: 'BASSEIN CATHOLIC CO OPERATIVE BANK LTD.', isActive: true },
    { code: '25', name: 'BHAGINI NIVEDITA SAHAKARI BANK LTD', isActive: true },
    { code: '26', name: 'BHARAT COOPERATIVE BANK MUMBAI LIMITED', isActive: true },
    { code: '27', name: 'Canara Bank', isActive: true },
    { code: '28', name: 'CAPITAL SMALL FINANCE BANK LTD.', isActive: true },
    { code: '29', name: 'CSB BANK LIMITED', isActive: true },
    { code: '30', name: 'CENTRAL BANK OF INDIA', isActive: true },
    { code: '31', name: 'CHINATRUST COMMERCIAL BANK LIMITED', isActive: true },
    { code: '32', name: 'CITI BANK', isActive: true },
    { code: '33', name: 'CITIZEN CREDIT COOPERATIVE BANK LIMITED', isActive: true },
    { code: '34', name: 'CITY UNION BANK LIMITED', isActive: false },
    { code: '35', name: 'CREDIT AGRICOLE CORPORATE AND INVESTMENT BANK CALYON BANK', isActive: true },
    { code: '36', name: 'CREDIT SUISSE AG', isActive: true },
    { code: '37', name: 'DARUSSALAM CO-OPERATIVE URBAN BANK LTD', isActive: true },
    { code: '38', name: 'DCB BANK LIMITED', isActive: true },
    { code: '39', name: 'DEOGIRI NAGARI SAHAKARI BANK LTD', isActive: true },
    { code: '40', name: 'DEPOSIT INSURANCE AND CREDIT GUARANTEE CORPORATION', isActive: true },
    { code: '41', name: 'DEUSTCHE BANK', isActive: true },
    { code: '42', name: 'DBS BANK INDIA LTD.', isActive: true },
    { code: '43', name: 'DHANALAKSHMI BANK', isActive: true },
    { code: '44', name: 'DMK JAOLI BANK LTD', isActive: true },
    { code: '45', name: 'DOHA BANK QPSC', isActive: true },
    { code: '46', name: 'DOMBIVLI NAGARI SAHAKARI BANK LIMITED', isActive: true },
    { code: '47', name: 'DURGAPUR STEEL PEOPLES COOPERATIVE BANK LTD', isActive: true },
    { code: '48', name: 'EMIRATES NBD BANK PJSC', isActive: true },
    { code: '49', name: 'EQUITAS SMALL FINANCE BANK', isActive: true },
    { code: '50', name: 'ESAF SMALL FINANCE BANK LIMITED', isActive: true },
    { code: '51', name: 'EXPORT IMPORT BANK OF INDIA', isActive: true },
    { code: '52', name: 'FEDERAL BANK', isActive: true },
    { code: '53', name: 'FINCARE SMALL FINANCE BANK', isActive: true },
    { code: '54', name: 'FINO PAYMENTS BANK LTD', isActive: true },
    { code: '55', name: 'FIRST ABU DHABI BANK PJSC', isActive: true },
    { code: '56', name: 'FIRSTRAND BANK LIMITED', isActive: true },
    { code: '57', name: 'G P PARSIK BANK', isActive: true },
    { code: '58', name: 'GS MAHANAGAR COOPERATIVE BANK LTD', isActive: true },
    { code: '59', name: 'HARYANA STATE CO-OP APEX BANK', isActive: true },
    { code: '60', name: 'HDFC BANK LTD', isActive: true },
    { code: '61', name: 'HIMACHAL PRADESH STATE COOPERATIVE BANK LTD', isActive: true },
    { code: '62', name: 'HSBC BANK', isActive: true },
    { code: '63', name: 'HUTATMA SAHAKARI BANK LTD WALWA', isActive: true },
    { code: '64', name: 'ICICI BANK LTD', isActive: true },
    { code: '65', name: 'IDBI BANK', isActive: true },
    { code: '66', name: 'IDFC FIRST BANK', isActive: true },
    { code: '67', name: 'IDUKKI DISTRICT CO OPERATIVE BANK LTD', isActive: true },
    { code: '68', name: 'INDIA POST PAYMENTS BANK LIMITED', isActive: true },
    { code: '69', name: 'Indian Bank', isActive: true },
    { code: '70', name: 'INDIAN OVERSEAS BANK', isActive: true },
    { code: '71', name: 'INDUSIND BANK', isActive: true },
    { code: '72', name: 'INDUSTRIAL AND COMMERCIAL BANK OF CHINA LIMITED', isActive: true },
    { code: '73', name: 'INDUSTRIAL BANK OF KOREA', isActive: true },
    { code: '74', name: 'IRINJALAKUDA TOWN CO-OPERATIVE BANK LTD', isActive: true },
    { code: '75', name: 'JALGAON JANATA SAHAKARI BANK LIMITED', isActive: true },
    { code: '76', name: 'JAMMU AND KASHMIR BANK LIMITED', isActive: true },
    { code: '77', name: 'JANA SMALL FINANCE BANK', isActive: true },
    { code: '78', name: 'JANASEVA SAHAKARI BANK BORIVLI LIMITED', isActive: true },
    { code: '79', name: 'JANASEVA SAHAKARI BANK LIMITED', isActive: true },
    { code: '80', name: 'JANATA SAHAKARI BANK LTD, PUNE', isActive: true },
    { code: '81', name: 'JANKALYAN SAHAKARI BANK', isActive: true },
    { code: '82', name: 'JIO PAYMENTS BANK LIMITED', isActive: true },
    { code: '83', name: 'JP MORGAN CHASE BANK', isActive: true },
    { code: '84', name: 'KALLAPPANNA AWADE ICHALKARANJI JANATA SAHAKARI BANK LIMITED', isActive: true },
    { code: '85', name: 'KALUPUR COMMERCIAL COOPERATIVE BANK', isActive: true },
    { code: '86', name: 'KALYAN JANATA SAHAKARI BANK', isActive: true },
    { code: '87', name: 'KARNATAKA BANK LIMITED', isActive: true },
    { code: '88', name: 'KARNATAKA VIKAS GRAMEENA BANK', isActive: true },
    { code: '89', name: 'KOOKMIN BANK', isActive: true },
    { code: '90', name: 'THE KARUR VYSYA BANK LTD', isActive: true },
    { code: '91', name: 'KEB HANA BANK', isActive: true },
    { code: '92', name: 'KERALA GRAMIN BANK', isActive: true },
    { code: '93', name: 'KOTAK MAHINDRA BANK LIMITED', isActive: true },
    { code: '94', name: 'KOZHIKODE DISTRICT COOP BANK LTD.', isActive: true },
    { code: '95', name: 'MAHARASHTRA GRAMIN BANK', isActive: true },
    { code: '96', name: 'MAHARASHTRA STATE COOPERATIVE BANK', isActive: true },
    { code: '97', name: 'MAHESH SAHAKARI BANK LTD PUNE', isActive: true },
    { code: '98', name: 'MASHREQBANK PSC', isActive: true },
    { code: '99', name: 'MIZUHO BANK LTD.', isActive: true },
    { code: '100', name: 'MODEL CO-OPERATIVE BANK LTD.', isActive: true },
    { code: '101', name: 'NABARD', isActive: true },
    { code: '102', name: 'NAGAR URBAN CO OPERATIVE BANK', isActive: true },
    { code: '103', name: 'NAGPUR NAGARIK SAHAKARI BANK LIMITED', isActive: true },
    { code: '104', name: 'NEW INDIA CO-OPERATIVE BANK LTD', isActive: true },
    { code: '105', name: 'NKGSB COOPERATIVE BANK LIMITED', isActive: true },
    { code: '106', name: 'NORTH EAST SMALL FINANCE BANK', isActive: true },
    { code: '107', name: 'NSDL Payment Bank Ltd', isActive: true },
    { code: '108', name: 'NUTAN NAGARIK SAHAKARI BANK LIMITED', isActive: true },
    { code: '109', name: 'PAYTM PAYMENTS BANK LIMITED', isActive: true },
    { code: '110', name: 'KARNATAKA GRAMIN BANK', isActive: true },
    { code: '111', name: 'PRIME CO-OP. BANK LTD.', isActive: true },
    { code: '112', name: 'PT BANK MAYBANK INDONESIA TBK', isActive: true },
    { code: '113', name: 'PUNJAB AND MAHARSHTRA COOPERATIVE BANK', isActive: true },
    { code: '114', name: 'PUNJAB AND SIND BANK', isActive: true },
    { code: '115', name: 'PUNJAB NATIONAL BANK', isActive: true },
    { code: '116', name: 'QATAR NATIONAL BANK SELECT Q.P.S.C.)', isActive: true },
    { code: '117', name: 'RABOBANK INTERNATIONAL', isActive: true },
    { code: '118', name: 'RAJARAMBAPU SAHAKARI BANK', isActive: true },
    { code: '119', name: 'RAJARSHI SHAHU SAHAKARI BANK Ltd', isActive: true },
    { code: '120', name: 'RAJGURUNAGAR SAHAKARI BANK LIMITED', isActive: true },
    { code: '121', name: 'RAJKOT NAGARIK SAHAKARI BANK LTD.', isActive: true },
    { code: '122', name: 'RBL BANK LIMITED', isActive: true },
    { code: '123', name: 'RESERVE BANK OF INDIA SELECT FOR GOVT BANKING DIVISION)', isActive: true },
    { code: '124', name: 'SAHEBRAO DESHMUKH COOPERATIVE BANK LIMITED', isActive: true },
    { code: '125', name: 'SAMARTH SAHAKARI BANK LTD.', isActive: true },
    { code: '126', name: 'SARASWAT COOPERATIVE BANK LIMITED', isActive: true },
    { code: '127', name: 'SBER BANK', isActive: true },
    { code: '128', name: 'SBM BANK MAURITIUS LIMITED', isActive: true },
    { code: '129', name: 'SHIKSHAK SAHAKARI BANK LIMITED', isActive: true },
    { code: '130', name: 'SHINHAN BANK', isActive: true },
    { code: '131', name: 'SHIVALIK SMALL FINANCE BANK LIMITED', isActive: true },
    { code: '132', name: 'SHRI CHHATRAPATI RAJASHRI SHAHU URBAN COOPERATIVE BANK LIMITED', isActive: true },
    { code: '133', name: 'SHRI VEERSHAIV CO-OP BANK LTD', isActive: true },
    { code: '134', name: 'SINDHUDURG DCCB LTD', isActive: true },
    { code: '135', name: 'SIR M. VISVESWARAYA CO-OP BANK LTD.', isActive: true },
    { code: '136', name: 'SOCIETE GENERALE', isActive: true },
    { code: '137', name: 'SOLAPUR JANATA SAHAKARI BANK LIMITED', isActive: true },
    { code: '138', name: 'SOUTH INDIAN BANK', isActive: true },
    { code: '139', name: 'STANDARD CHARTERED BANK', isActive: true },
    { code: '140', name: 'STATE BANK OF INDIA', isActive: true },
    { code: '141', name: 'SUMITOMO MITSUI BANKING CORPORATION', isActive: true },
    { code: '142', name: 'SURAT NATIONAL COOPERATIVE BANK LIMITED', isActive: true },
    { code: '143', name: 'SURYODAY SMALL FINANCE BANK LTD', isActive: true },
    { code: '144', name: 'SUCO SOUHARDHA SAHAKARI BANK LTD.', isActive: true },
    { code: '145', name: 'THE SUTEX COOPERATIVE BANK LIMITED', isActive: true },
    { code: '146', name: 'TAMILNAD MERCANTILE BANK LIMITED', isActive: true },
    { code: '147', name: 'Telangana State Co-Op Apex Bank', isActive: true },
    { code: '148', name: 'TEXTILE TRADERS COOP BANK LTD.', isActive: true },
    { code: '149', name: 'THE A.P. MAHESH COOPERATIVE URBAN BANK LIMITED', isActive: true },
    { code: '150', name: 'THE AKOLA DISTRICT CENTRAL CO-OPERATIVE BANK LTD, AKOLA', isActive: true },
    { code: '151', name: 'THE ANDHRA PRADESH STATE COOPERATIVE BANK LIMITED', isActive: true },
    { code: '152', name: 'THE BANK OF NOVA SCOTIA', isActive: true },
    { code: '153', name: 'THE BARAMATI SAHAKARI BANK', isActive: true },
    { code: '154', name: 'THE COSMOS CO OPERATIVE BANK LIMITED', isActive: true },
    { code: '155', name: 'THE DELHI STATE COOPERATIVE BANK LIMITED', isActive: true },
    { code: '156', name: 'THE GADCHIROLI DISTRICT CENTRAL COOPERATIVE BANK LIMITED', isActive: true },
    { code: '157', name: 'THE GREATER BOMBAY COOPERATIVE BANK LIMITED', isActive: true },
    { code: '158', name: 'THE GUJARAT STATE COOPERATIVE BANK LIMITED', isActive: true },
    { code: '159', name: 'THE HASTI COOP BANK LTD', isActive: true },
    { code: '160', name: 'THE JALGAON PEOPELS COOPERATIVE BANK LIMITED', isActive: true },
    { code: '161', name: 'The Kangra Central Co-Op Bank Ltd', isActive: true },
    { code: '162', name: 'THE KANGRA COOPERATIVE BANK LIMITED', isActive: true },
    { code: '163', name: 'THE KARAD URBAN COOPERATIVE BANK LIMITED', isActive: true },
    { code: '164', name: 'THE KARANATAKA STATE COOPERATIVE APEX BANK LIMITED', isActive: true },
    { code: '165', name: 'THE KURMANCHAL NAGAR SAHAKARI BANK LIMITED', isActive: true },
    { code: '166', name: 'THE MEHSANA URBAN COOPERATIVE BANK', isActive: true },
    { code: '167', name: 'THE MUMBAI DISTRICT CENTRAL COOPERATIVE BANK LIMITED', isActive: true },
    { code: '168', name: 'THE MUNICIPAL COOPERATIVE BANK LIMITED', isActive: true },
    { code: '169', name: 'THE NAINITAL BANK LIMITED', isActive: true },
    { code: '170', name: 'THE NASIK MERCHANTS COOPERATIVE BANK LIMITED', isActive: true },
    { code: '171', name: 'THE NAVNIRMAN CO OP BANK LTD.', isActive: true },
    { code: '172', name: 'THE PANDHARPUR URBAN CO OP. BANK LTD. PANDHARPUR', isActive: true },
    { code: '173', name: 'THE RAJASTHAN STATE COOPERATIVE BANK LIMITED', isActive: true },
    { code: '174', name: 'THE SEVA VIKAS COOPERATIVE BANK LIMITED', isActive: true },
    { code: '175', name: 'THE SHAMRAO VITHAL CO OP BANK', isActive: true },
    { code: '176', name: 'THE SURAT DISTRICT CO-OP BANK LTD.', isActive: true },
    { code: '177', name: 'THE SURATH PEOPLES COOPERATIVE BANK LIMITED', isActive: true },
    { code: '178', name: 'THE TAMIL NADU STATE APEX COOPERATIVE BANK', isActive: true },
    { code: '179', name: 'THE THANE BHARAT SAHAKARI BANK LIMITED', isActive: true },
    { code: '180', name: 'THE THANE DISTRICT CENTRAL COOPERATIVE BANK LIMITED', isActive: true },
    { code: '181', name: 'THE UDAIPUR URBAN CO-OPERATIVE BANK LTD.', isActive: true },
    { code: '182', name: 'THE VARACHHA COOPERATIVE BANK LIMITED', isActive: true },
    { code: '183', name: 'THE VISHWESHWAR SAHAKARI BANK LIMITED', isActive: true },
    { code: '184', name: 'THE WEST BENGAL STATE COOPERATIVE BANK LTD', isActive: true },
    { code: '185', name: 'THE ZOROASTRIAN COOPERATIVE BANK LIMITED', isActive: true },
    { code: '186', name: 'THRISSUR DISTRICT COOPERATIVE BANK LTD', isActive: true },
    { code: '187', name: 'TJSB SAHAKARI BANK LTD', isActive: true },
    { code: '188', name: 'TUMKUR GRAIN MERCHANTS COOPERATIVE BANK LIMITED', isActive: true },
    { code: '189', name: 'UCB PERINTHALMANNA', isActive: true },
    { code: '190', name: 'UCO BANK', isActive: true },
    { code: '191', name: 'UJJIVAN SMALL FINANCE BANK', isActive: true },
    { code: '192', name: 'UNION BANK OF INDIA', isActive: true },
    { code: '193', name: 'UNITED OVERSEAS BANK LIMITED', isActive: true },
    { code: '194', name: 'UTKARSH SMALL FINANCE BANK LTD', isActive: true },
    { code: '195', name: 'VASAI JANATA SAHAKARI BANK', isActive: true },
    { code: '196', name: 'VASAI VIKAS SAHAKARI BANK LIMITED', isActive: true },
    { code: '197', name: 'WOORI BANK', isActive: true },
    { code: '198', name: 'YES BANK', isActive: true },
    { code: '199', name: 'SANT SOPANKAKA SAHAKARI BANK LTD.', isActive: true },
    { code: '200', name: 'ZILA SAHAKRI BANK LIMITED GHAZIABAD', isActive: true },
    { code: '201', name: 'NAVJEEVAN CO-OP. BANK LTD.', isActive: true },
    { code: '202', name: 'VIJAY COOPERATIVE BANK', isActive: true },
    { code: '203', name: 'KERALA STATE CO-OPERATIVE BANK', isActive: true },
    { code: '204', name: 'Nilambur co –operative bank ltd', isActive: true },
    { code: '205', name: 'Rajasthan Marudhara Gramin bank', isActive: true },
    { code: '206', name: 'Saraspur Nagarik Co – Operative Bank', isActive: true },
    { code: '207', name: 'MALKAPUR URBAN CO-OP BANK LTD.', isActive: true },
    { code: '208', name: 'AJARA URBAN CO-OP BANK LTD.', isActive: true },
    { code: '209', name: 'UTTAR PRADESH CO-OPERATIVE BANK LTD', isActive: true },
    { code: '210', name: 'MUSLIM COOPERATIVE BANK LTD.', isActive: true },
    { code: '211', name: 'ODISHA STATE COOPERATIVE BANK LTD.', isActive: true },
    { code: '212', name: 'SATARA SAHAKARI BANK LTD', isActive: true },
    { code: '213', name: 'PUSAD URBAN COOPERATIVE BANK LTD.', isActive: true },
    { code: '214', name: 'COASTAL LOCAL AREA BANK LTD', isActive: true },
    { code: '215', name: 'THE PUNJAB STATE COOPERATIVE BANK LTD.', isActive: true },
    { code: '216', name: 'THE NAWANAGAR CO-OPERATIVE BANK LTD.', isActive: true },
    { code: '217', name: 'ARVIND SAHAKARI BANK LTD.', isActive: true },
    { code: '218', name: 'Sree Charan Souhardha Co-operative Bank Ltd', isActive: true },
    { code: '219', name: 'Janatha Seva Co-operative Bank Ltd.', isActive: true },
    { code: '220', name: 'Bombay Mercantile Co-operative Bank Ltd.', isActive: true },
    { code: '221', name: 'Jila Sahakari Kendriya Bank Maryadit Rajnandgaon', isActive: true },
    { code: '222', name: 'The Banaskantha Mercantile Co-Operative Bank Ltd.', isActive: true },
    { code: '223', name: 'The Satara District Central Co-Op Bank Ltd.', isActive: true },
    { code: '224', name: 'The Malad Sahakari Bank Ltd.', isActive: true },
    { code: '225', name: 'The Akola Urban Co-operative Bank Ltd., Akola', isActive: true },
    { code: '226', name: 'Smriti Nagrik Sahakari Bank Maryadit, Mandsaur', isActive: true },
    { code: '227', name: 'Pavana Sahakari Bank Ltd Pune', isActive: true },
    { code: '228', name: 'Chhattisgarh Rajya Gramin Bank', isActive: true },
    { code: '229', name: 'The Meghalaya Co-Operative Apex Bank Ltd.', isActive: true },
    { code: '230', name: 'Shree Kadi Nagarik Sahakari Bank Ltd.', isActive: true },
    { code: '231', name: 'Saurashtra Gramin Bank', isActive: true },
    { code: '258', name: 'BARODA RAJASTHAN KSHETRIYA GRAMIN BANK', isActive: true },
    { code: '278', name: 'THE PACHORA PEOPLES CO OP BANK LTD', isActive: true },
    { code: '279', name: 'Wardhaman Urban Co-operative Bank', isActive: true },
    { code: '299', name: 'Vidya Sahakari Bank Ltd.', isActive: true },
    { code: '319', name: 'THE SABARKANTHA DISTRICT CENTRAL CO OP BANK LTD', isActive: true },
    { code: '339', name: 'THE VERAVAL MERCANTILE CO-OPERATIVE BANK LTD.', isActive: true },
    { code: '359', name: 'VIDARBHA KONKAN GRAMIN BANK', isActive: true },
    { code: '379', name: 'Shri Mahalaxmi Co Op Bank.', isActive: true },
    { code: '399', name: 'THE BICHOLIM URBAN CO-OPERATIVE BANK LTD.', isActive: true },
    { code: '419', name: 'Shamrao Vithal Co-operative Bank Ltd.', isActive: false },
  ]

  console.log('Creating bank masters...')
  for (const bank of banks) {
    await prisma.bankMaster.upsert({
      where: { code: bank.code },
      update: { name: bank.name, isActive: bank.isActive },
      create: bank,
    })
  }

  // Create Kotak Group Companies
  const kotakGroupCompanies = [
    { companyId: 50, name: 'Association of Mutual Funds in India', flag: true },
    { companyId: 51, name: 'Avaana Advisory Services Private Limited', flag: true },
    { companyId: 52, name: 'Bombay Chamber of Commerce and Industry', flag: true },
    { companyId: 53, name: 'BSS Microfinance Limited', flag: true },
    { companyId: 54, name: 'Delhivery Private Limited', flag: true },
    { companyId: 55, name: 'Fairfirst Insurance Srilanka Limited', flag: true },
    { companyId: 56, name: 'IL & FS Limited', flag: true },
    { companyId: 57, name: 'Infina Finance Private Limited', flag: true },
    { companyId: 58, name: 'IVY Product Intermediaries Limited', flag: true },
    { companyId: 59, name: 'Kotak Infrastructure Debt Fund Limited', flag: true },
    { companyId: 60, name: 'Kotak Investment Advisors Limited', flag: true },
    { companyId: 61, name: 'Kotak Mahindra (International) Limited', flag: true },
    { companyId: 62, name: 'Kotak Mahindra (UK) Limited', flag: true },
    { companyId: 63, name: 'Kotak Mahindra (UK) Ltd', flag: true },
    { companyId: 64, name: 'Kotak Mahindra Asset Management (Singapore) Pte Limited', flag: true },
    { companyId: 65, name: 'Kotak Mahindra Asset Management (Singapore) PTE. Limited', flag: true },
    { companyId: 66, name: 'Kotak Mahindra Asset Management (Singapore) Pte. Ltd.', flag: true },
    { companyId: 67, name: 'Kotak Mahindra Asset Management Company Limited', flag: true },
    { companyId: 68, name: 'Kotak Mahindra Bank Limited', flag: true },
    { companyId: 69, name: 'Kotak Mahindra Capital Company Limited', flag: true },
    { companyId: 70, name: 'Kotak Mahindra Capital Company Limited', flag: true },
    { companyId: 71, name: 'Kotak Mahindra Financial Services Limited', flag: true },
    { companyId: 72, name: 'Kotak Mahindra General Insurance Company Limited', flag: true },
    { companyId: 73, name: 'Kotak Mahindra General Insurance Company Limited', flag: true },
    { companyId: 74, name: 'Kotak Mahindra Inc.', flag: true },
    { companyId: 75, name: 'Kotak Mahindra Investments Limited', flag: true },
    { companyId: 76, name: 'Kotak Mahindra Investments Limited', flag: true },
    { companyId: 77, name: 'Kotak Mahindra Life Insurance Company Limited', flag: true },
    { companyId: 78, name: 'Kotak Mahindra Life Insurance Company Limited (formerly known as Kotak Mahindra Old Mutual Life Insurance Limited)', flag: true },
    { companyId: 79, name: 'Kotak Mahindra Pension Fund Limited', flag: true },
    { companyId: 80, name: 'Kotak Mahindra Pension Fund Limited', flag: true },
    { companyId: 81, name: 'Kotak Mahindra Prime Limited', flag: true },
    { companyId: 82, name: 'Kotak Mahindra Prime Limited', flag: true },
    { companyId: 83, name: 'Kotak Mahindra Trustee Company Limited', flag: true },
    { companyId: 84, name: 'Kotak Mahindra Trusteeship Services Limited', flag: true },
    { companyId: 85, name: 'Kotak Mahindra, Inc.', flag: true },
    { companyId: 86, name: 'Kotak Securities Limited', flag: true },
    { companyId: 87, name: 'Multi Commodity Exchange Clearing Corporation Limited (MCXCCL)', flag: true },
    { companyId: 88, name: 'Multi Commodity Exchange of India Limited', flag: true },
    { companyId: 89, name: 'Perfios Accounts Aggregation Service Private Limited', flag: true },
    { companyId: 90, name: 'Phoenix ARC Private Limited', flag: true },
  ]

  console.log('Creating Kotak Group Companies...')
  for (const c of kotakGroupCompanies) {
    await prisma.kotakGroupCompany.upsert({
      where: { companyId: c.companyId },
      update: { name: c.name, flag: c.flag },
      create: c,
    })
  }

  console.log('✅ Seeding completed successfully!')
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
