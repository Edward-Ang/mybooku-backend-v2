'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, Download, FileText, ExternalLink, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { subscriptionApi } from '@/lib/subscription-api';

interface Invoice {
  id: string;
  stripeInvoiceId: string;
  invoiceNumber?: string;
  amount: number;
  currency: string;
  status: 'draft' | 'open' | 'paid' | 'uncollectible' | 'void';
  description?: string;
  invoicePdf?: string;
  hostedInvoiceUrl?: string;
  createdAtStripe: string;
  paidAt?: string;
  dueDate?: string;
}

interface BillingHistoryProps {
  className?: string;
}

export function BillingHistory({ className }: BillingHistoryProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 4;

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const data = await subscriptionApi.getInvoices();
      setInvoices(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: Invoice['status']) => {
    const statusConfig = {
      paid: { variant: 'default' as const, label: 'Paid', className: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100' },
      open: { variant: 'secondary' as const, label: 'Payment pending', className: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100' },
      draft: { variant: 'outline' as const, label: 'Upcoming', className: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100' },
      uncollectible: { variant: 'destructive' as const, label: 'Payment failed', className: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100' },
      void: { variant: 'outline' as const, label: 'Canceled', className: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100' }
    };

    const config = statusConfig[status];
    return <Badge variant={config.variant} className={config.className}>{config.label}</Badge>;
  };

  const formatCurrency = (amount: number, currency: string = 'usd'): string => {
    // Amount is in cents, convert to dollars
    const amountInDollars = amount / 100;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
    }).format(amountInDollars);
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleDownloadInvoice = (invoice: Invoice) => {
    if (invoice.invoicePdf) {
      window.open(invoice.invoicePdf, '_blank');
    }
  };

  const handleOpenHostedInvoice = (invoice: Invoice) => {
    if (invoice.hostedInvoiceUrl) {
      window.open(invoice.hostedInvoiceUrl, '_blank');
    }
  };

  // Pagination logic
  const totalPages = Math.ceil(invoices.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentInvoices = invoices.slice(startIndex, endIndex);

  const handlePreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 1));
  };

  const handleNextPage = () => {
    setCurrentPage((prev) => Math.min(prev + 1, totalPages));
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span>Loading billing history...</span>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className}>
        <CardContent className="p-8 text-center">
          <div className="text-red-600 mb-4">
            <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>Error loading billing history</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <Button variant="outline" onClick={fetchInvoices}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (invoices.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Billing History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg mb-2">No billing history yet</p>
            <p className="text-sm">Your invoices and payments will appear here</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Billing History
          </div>
          {/* Pagination Controls - Top Right */}
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePreviousPage}
                disabled={currentPage === 1}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {currentInvoices.map((invoice) => (
            <Card key={invoice.id} className="p-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {invoice.invoiceNumber || invoice.stripeInvoiceId}
                    </span>
                    {getStatusBadge(invoice.status)}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(new Date(invoice.createdAtStripe))} • {invoice.description || 'Subscription payment'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-medium">{formatCurrency(invoice.amount, invoice.currency)}</span>
                  <div className="flex items-center gap-1">
                    {invoice.invoicePdf && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadInvoice(invoice)}
                        className="h-8 w-8 p-0"
                        title="Download PDF"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    )}
                    {invoice.hostedInvoiceUrl && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => handleOpenHostedInvoice(invoice)}
                        title="View in Stripe"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Bottom Summary */}
        <div className="mt-6 flex justify-between items-center text-sm text-muted-foreground">
          {/* Bottom Left: Page Info */}
          {totalPages > 1 ? (
            <span>Page {currentPage} of {totalPages}</span>
          ) : (
            <span>{invoices.length} invoice{invoices.length !== 1 ? 's' : ''}</span>
          )}

          {/* Bottom Right: Total Paid */}
          <span>Total Paid: {formatCurrency(
            invoices
              .filter(inv => inv.status === 'paid')
              .reduce((sum, inv) => sum + inv.amount, 0),
            invoices[0]?.currency || 'usd'
          )}</span>
        </div>
      </CardContent>
    </Card>
  );
}