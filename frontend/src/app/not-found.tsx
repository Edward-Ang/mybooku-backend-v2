'use client';

import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from '@/components/ui/empty';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Empty className="max-w-2xl">
        <EmptyHeader>
          <EmptyMedia variant="text">
            <div className="text-[120px] sm:text-[180px] font-bold text-muted-foreground/20 leading-none select-none">
              404
            </div>
          </EmptyMedia>
          <EmptyTitle className="text-2xl sm:text-3xl">Page not found</EmptyTitle>
          <EmptyDescription className="text-base sm:text-lg">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            size="lg"
            className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
            onClick={() => window.history.back()}
          >
            <ArrowLeft className="h-4 w-4" />
            Go back
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
