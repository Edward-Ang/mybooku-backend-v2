'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useSubscription } from '@/contexts/subscription-context';

export default function UpgradeSuccessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refetch } = useSubscription();
  const [isVerifying, setIsVerifying] = useState(true);
  const sessionId = searchParams.get('session_id');

  useEffect(() => {
    const verifyAndRefresh = async () => {
      if (!sessionId) {
        setIsVerifying(false);
        return;
      }

      try {
        // Wait a moment for webhook to process
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Refetch subscription data
        await refetch();
        setIsVerifying(false);
      } catch (error) {
        console.error('Error verifying subscription:', error);
        setIsVerifying(false);
      }
    };

    verifyAndRefresh();
  }, [sessionId, refetch]);

  const handleGoToDashboard = () => {
    router.push('/dashboard');
  };

  const handleGoToBilling = () => {
    router.push('/dashboard/billing');
  };

  if (isVerifying) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 flex items-center justify-center">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center space-y-4">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
              <p className="text-center text-muted-foreground">
                Verifying your payment...
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <CheckCircle2 className="h-16 w-16 text-green-500" />
          </div>
          <CardTitle className="text-2xl">Upgrade Successful!</CardTitle>
          <CardDescription>
            Your subscription has been activated successfully
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground text-center">
              You now have access to all the features of your new plan.
              Start exploring the enhanced capabilities right away!
            </p>
          </div>

          <div className="space-y-2">
            <Button
              onClick={handleGoToDashboard}
              className="w-full"
            >
              Go to Dashboard
            </Button>
            <Button
              onClick={handleGoToBilling}
              variant="outline"
              className="w-full"
            >
              View Billing Details
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
