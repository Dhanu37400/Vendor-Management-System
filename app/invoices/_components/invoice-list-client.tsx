'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

type Invoice = {
  id: string
  invoiceNumber: string
  invoiceDate: Date
  totalAmount: string
  status: string
  vendor: { id: string; businessName: string }
  submitter: { name: string | null; email: string }
}

type Vendor = { id: string; businessName: string }

export function InvoiceListClient({ 
  invoices, 
  vendors,
  isVendor = false
}: { 
  invoices: Invoice[]
  vendors: Vendor[]
  isVendor?: boolean
}) {
  const [vendorFilter, setVendorFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  
  const filteredInvoices = invoices.filter(invoice => {
    const matchesVendor = vendorFilter === 'all' || invoice.vendor.id === vendorFilter
    const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter
    return matchesVendor && matchesStatus
  })
  
  const statusColors = {
    Submitted: 'bg-yellow-100 text-yellow-800',
    Approved: 'bg-green-100 text-green-800',
    Rejected: 'bg-red-100 text-red-800',
    Paid: 'bg-blue-100 text-blue-800',
  }
  
  return (
    <>
      <div className="flex gap-4 items-center">
        {!isVendor && (
          <div className="w-64">
            <Select value={vendorFilter} onValueChange={setVendorFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by vendor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Vendors</SelectItem>
                {vendors.map(vendor => (
                  <SelectItem key={vendor.id} value={vendor.id}>
                    {vendor.businessName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        
        <div className="w-48">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Submitted">Submitted</SelectItem>
              <SelectItem value="Approved">Approved</SelectItem>
              <SelectItem value="Rejected">Rejected</SelectItem>
              <SelectItem value="Paid">Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        {((vendorFilter !== 'all' && !isVendor) || statusFilter !== 'all') && (
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => {
              setVendorFilter('all')
              setStatusFilter('all')
            }}
          >
            Clear Filters
          </Button>
        )}
      </div>
      
      <div role="status" aria-live="polite" className="text-sm text-muted-foreground">
        Showing {filteredInvoices.length} of {invoices.length} invoices
      </div>
      
      <Card>
        <CardContent className="pt-6">
          {filteredInvoices.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">
                {invoices.length === 0 
                  ? 'No invoices submitted yet' 
                  : 'No invoices match the selected filters'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Invoice #</th>
                    <th className="text-left p-2">Vendor</th>
                    <th className="text-left p-2">Submitted By</th>
                    <th className="text-left p-2">Date</th>
                    <th className="text-right p-2">Amount</th>
                    <th className="text-center p-2">Status</th>
                    <th className="text-center p-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map(invoice => (
                    <tr key={invoice.id} className="border-b hover:bg-muted/50">
                      <td className="p-2 font-medium">{invoice.invoiceNumber}</td>
                      <td className="p-2">{invoice.vendor.businessName}</td>
                      <td className="p-2">{invoice.submitter.name || invoice.submitter.email}</td>
                      <td className="p-2">{new Date(invoice.invoiceDate).toLocaleDateString()}</td>
                      <td className="p-2 text-right">₹{invoice.totalAmount}</td>
                      <td className="p-2 text-center">
                        <Badge className={statusColors[invoice.status as keyof typeof statusColors]}>
                          {invoice.status}
                        </Badge>
                      </td>
                      <td className="p-2 text-center">
                        <Link href={`/invoices/${invoice.id}`}>
                          <Button variant="outline" size="sm">View</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
