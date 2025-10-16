"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { MoreVertical, Edit, Archive, RotateCcw, Trash2, Clock, DollarSign, Wrench, CreditCard } from "lucide-react";
import { Service, ServicePaymentOption } from "@/lib/api";

interface ServiceCardProps {
  service: Service;
  isActive: boolean;
  isLoading?: boolean;
  onEdit: (serviceId: string) => void;
  onArchive: (serviceId: string) => void;
  onRestore: (serviceId: string) => void;
  onDelete: (serviceId: string) => void;
  formatPrice: (price: number) => string;
  formatDuration: (durationMin: number) => string;
}

export function ServiceCard({
  service,
  isActive,
  isLoading = false,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
  formatPrice,
  formatDuration,
}: ServiceCardProps) {
  return (
    <Card
      className={`p-6 transition-shadow relative ${
        isLoading ? 'opacity-50 pointer-events-none' : ''
      } ${
        isActive ? 'hover:shadow-lg' : 'opacity-60 bg-muted/30'
      }`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0 ${
            isActive
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}>
            <Wrench className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className={`font-semibold text-lg break-words ${
              isActive ? 'text-foreground' : 'text-muted-foreground'
            }`}>
              {service.name}
            </h3>
            <p className="text-sm text-muted-foreground">
              Created {new Date(service.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>

        {/* Actions Dropdown Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {isActive ? (
              <>
                <DropdownMenuItem onClick={() => onEdit(service.id)}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Archive className="h-4 w-4 mr-2" />
                      Archive
                    </DropdownMenuItem>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Archive Service</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to archive &quot;{service.name}&quot;? You can restore it later from the inactive tab.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onArchive(service.id)}
                        disabled={isLoading}
                      >
                        {isLoading ? "Archiving..." : "Archive"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <>
                <DropdownMenuItem onClick={() => onRestore(service.id)}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Restore
                </DropdownMenuItem>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Permanently
                    </DropdownMenuItem>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Permanently Delete Service</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to permanently delete &quot;{service.name}&quot;? This action cannot be undone and will remove all associated data.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => onDelete(service.id)}
                        disabled={isLoading}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {isLoading ? "Deleting..." : "Delete Permanently"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Service Description */}
      {service.description && (
        <p className={`mb-4 ${
          isActive ? 'text-muted-foreground' : 'text-muted-foreground/70'
        }`} style={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}>
          {service.description}
        </p>
      )}

      {/* Service Metadata */}
      <div className="space-y-2">
        <div className={`flex items-center gap-2 text-sm ${
          isActive ? 'text-muted-foreground' : 'text-muted-foreground/70'
        }`}>
          <Clock className="h-4 w-4" />
          <span>Duration: {formatDuration(service.durationMin)}</span>
        </div>
        <div className={`flex items-center gap-2 text-sm ${
          isActive ? 'text-muted-foreground' : 'text-muted-foreground/70'
        }`}>
          <CreditCard className="h-4 w-4" />
          <span>
            {service.paymentOption === ServicePaymentOption.PREPAID
              ? 'Pay at booking'
              : 'Pay after service'}
          </span>
        </div>
        {service.paymentOption === ServicePaymentOption.PREPAID && service.price !== null && (
          <div className={`flex items-center gap-2 text-sm ${
            isActive ? 'text-muted-foreground' : 'text-muted-foreground/70'
          }`}>
            <DollarSign className="h-4 w-4" />
            <span>Price: {formatPrice(service.price)}</span>
          </div>
        )}
      </div>
    </Card>
  );
}