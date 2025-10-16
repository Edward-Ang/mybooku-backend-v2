'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CreditCard, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';

interface PaymentMethod {
  id: string;
  type: 'card' | 'bank_account';
  brand: string;
  last4: string;
  expiryMonth?: number;
  expiryYear?: number;
  status: 'active' | 'expired' | 'requires_verification';
  createdAt: string;
}

interface PaymentMethodsProps {
  className?: string;
}

export function PaymentMethods({ className }: PaymentMethodsProps) {
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPaymentMethods();
  }, []);

  const fetchPaymentMethods = async () => {
    try {
      setLoading(true);
      const { stripeApi } = await import('@/lib/subscription-api');
      const data = await stripeApi.getPaymentMethods();

      console.log('=== PAYMENT METHODS RESPONSE ===');
      console.log('Raw data:', data);
      console.log('Is array:', Array.isArray(data));
      console.log('Length:', data?.length);

      // Transform the backend data to match our component's interface
      const transformedMethods: PaymentMethod[] = data.map((method: any) => {
        console.log('Transforming method:', method);
        return {
          id: method.id,
          type: method.type,
          brand: method.brand || 'Card',
          last4: method.last4,
          expiryMonth: method.exp_month,
          expiryYear: method.exp_year,
          status: 'active' as const,
          createdAt: method.created
            ? new Date(method.created).toISOString()
            : new Date().toISOString(),
        };
      });

      console.log('Transformed methods:', transformedMethods);
      setPaymentMethods(transformedMethods);
      setError(null);
    } catch (err: any) {
      console.error('Error fetching payment methods:', err);
      setError(err.message || 'Failed to load payment methods');
    } finally {
      setLoading(false);
    }
  };



  const getCardIcon = (brand: string) => {
    const brandLower = brand.toLowerCase();

    // Map card brands to their logo URLs from CDN
    const cardLogos: { [key: string]: string } = {
      'visa': 'https://js.stripe.com/v3/fingerprinted/img/visa-729c05c240c4bdb47b03ac81d9945bfe.svg',
      'mastercard': 'https://js.stripe.com/v3/fingerprinted/img/mastercard-4d8844094130711885b5e41b28c9848f.svg',
      'amex': 'https://js.stripe.com/v3/fingerprinted/img/amex-a49b82f46c5cd6a96a6e418a6ca1717c.svg',
      'american express': 'https://js.stripe.com/v3/fingerprinted/img/amex-a49b82f46c5cd6a96a6e418a6ca1717c.svg',
      'discover': 'https://js.stripe.com/v3/fingerprinted/img/discover-ac52cd46f89fa40a29a0bfb954e33173.svg'
    };

    // Check if we have a logo for this brand
    if (cardLogos[brandLower]) {
      return (
        <img
          src={cardLogos[brandLower]}
          alt={brand}
          className="h-6 w-auto object-contain"
        />
      );
    }

    // Fallback: show brand name for other cards
    return (
      <div className="h-6 px-2 bg-gray-100 rounded flex items-center justify-center min-w-[60px]">
        <span className="text-xs font-semibold text-gray-700 uppercase">{brand}</span>
      </div>
    );
  };

  const getStatusBadge = (status: PaymentMethod['status']) => {
    const statusConfig = {
      active: { variant: 'default' as const, label: 'Active', icon: CheckCircle },
      expired: { variant: 'destructive' as const, label: 'Expired', icon: AlertCircle },
      requires_verification: { variant: 'secondary' as const, label: 'Pending', icon: AlertCircle }
    };

    const config = statusConfig[status];
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span>Loading payment methods...</span>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className}>
        <CardContent className="p-8 text-center">
          <div className="text-red-600 mb-4">
            <CreditCard className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>Error loading payment methods</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <Button variant="outline" onClick={fetchPaymentMethods}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          Payment Methods
        </CardTitle>
      </CardHeader>
      <CardContent>
        {paymentMethods.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CreditCard className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg mb-2">No payment methods found</p>
            <p className="text-sm">Contact support to add or manage payment methods</p>
          </div>
        ) : (
          <div className="space-y-4">
            {paymentMethods.map((method) => (
              <Card key={method.id} className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    {getCardIcon(method.brand)}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          •••• {method.last4}
                        </span>
                      </div>
                      {method.expiryMonth && method.expiryYear && (
                        <p className="text-sm text-muted-foreground">
                          Expires {method.expiryMonth.toString().padStart(2, '0')}/{method.expiryYear}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStatusBadge(method.status)}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {paymentMethods.length > 0 && (
          <div className="mt-6 pt-4 border-t text-sm text-muted-foreground">
            <p>This card will be used to process payment every billing cycle.</p>
            {/* <p className="mt-2">To update or change your payment method, please use the "Manage Billing" button to access the Stripe customer portal.</p> */}
          </div>
        )}
      </CardContent>
    </Card>
  );
}