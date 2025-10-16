"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Trash2, RotateCcw, Archive } from "lucide-react";
import { softDeleteSubAccount, permanentDeleteSubAccount, restoreSubAccount, SubAccount } from "@/lib/api";
import { toast } from "sonner";

interface DeleteSubAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  subAccount: SubAccount | null;
  onSubAccountDeleted: (subAccountId: string, isPermanent: boolean) => void;
  onSubAccountRestored: (subAccount: SubAccount) => void;
}

type DeleteAction = 'soft' | 'permanent' | 'restore';

export function DeleteSubAccountModal({ 
  isOpen, 
  onClose, 
  subAccount, 
  onSubAccountDeleted, 
  onSubAccountRestored 
}: DeleteSubAccountModalProps) {
  const [selectedAction, setSelectedAction] = useState<DeleteAction | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  if (!subAccount) return null;

  const isDeleted = !!subAccount.deletedAt;
  const userName = subAccount.user.name;
  const userRole = subAccount.accessLevel;

  // Handle action selection
  const handleActionSelect = (action: DeleteAction) => {
    setSelectedAction(action);
    if (action === 'permanent') {
      setShowConfirmation(true);
    } else {
      setShowConfirmation(false);
    }
  };

  // Handle action execution
  const handleExecuteAction = async () => {
    if (!selectedAction || !subAccount) return;

    try {
      setIsProcessing(true);

      switch (selectedAction) {
        case 'soft':
          await softDeleteSubAccount(subAccount.id);
          onSubAccountDeleted(subAccount.id, false);
          toast.success(`${userName} has been archived successfully`);
          break;

        case 'permanent':
          await permanentDeleteSubAccount(subAccount.id);
          onSubAccountDeleted(subAccount.id, true);
          toast.success(`${userName} has been permanently deleted`);
          break;

        case 'restore':
          const restoredSubAccount = await restoreSubAccount(subAccount.id);
          onSubAccountRestored(restoredSubAccount);
          toast.success(`${userName} has been restored successfully`);
          break;
      }

      handleClose();
    } catch (error) {
      console.error(`Error ${selectedAction} sub-account:`, error);
      const errorMessage = error instanceof Error ? error.message : `Failed to ${selectedAction} team member`;
      toast.error(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (isProcessing) return;
    setSelectedAction(null);
    setShowConfirmation(false);
    onClose();
  };

  // Get action button text
  const getActionButtonText = () => {
    if (isProcessing) {
      switch (selectedAction) {
        case 'soft': return 'Archiving...';
        case 'permanent': return 'Deleting...';
        case 'restore': return 'Restoring...';
        default: return 'Processing...';
      }
    }

    switch (selectedAction) {
      case 'soft': return 'Archive Team Member';
      case 'permanent': return 'Permanently Delete';
      case 'restore': return 'Restore Team Member';
      default: return 'Select Action';
    }
  };

  // Get action button variant
  const getActionButtonVariant = () => {
    switch (selectedAction) {
      case 'soft': return 'default';
      case 'permanent': return 'destructive';
      case 'restore': return 'default';
      default: return 'outline';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isDeleted ? (
              <>
                <RotateCcw className="h-5 w-5 text-blue-600" />
                Manage Archived Team Member
              </>
            ) : (
              <>
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Manage Team Member
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Team Member Info */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">{userName}</h3>
                <p className="text-sm text-muted-foreground">{subAccount.user.email}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge variant={userRole === 'manager' ? 'default' : 'secondary'}>
                  {userRole === 'manager' ? 'Manager' : 'Staff'}
                </Badge>
                {isDeleted && (
                  <Badge variant="outline" className="text-amber-600 border-amber-600">
                    Archived
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Action Selection */}
          {!isDeleted ? (
            <div className="space-y-4">
              <h4 className="font-medium">Choose an action:</h4>
              
              {/* Soft Delete Option */}
              <div 
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  selectedAction === 'soft' 
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20' 
                    : 'border-border hover:border-blue-300'
                }`}
                onClick={() => handleActionSelect('soft')}
              >
                <div className="flex items-start gap-3">
                  <Archive className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div className="flex-1">
                    <h5 className="font-medium">Archive Team Member</h5>
                    <p className="text-sm text-muted-foreground mt-1">
                      Hide {userName} from the active team list. They won&apos;t be able to log in, but their data will be preserved and can be restored later.
                    </p>
                    <div className="mt-2">
                      <Badge variant="outline" className="text-blue-600 border-blue-600">
                        Recommended
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* Permanent Delete Option */}
              <div 
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  selectedAction === 'permanent' 
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/20' 
                    : 'border-border hover:border-red-300'
                }`}
                onClick={() => handleActionSelect('permanent')}
              >
                <div className="flex items-start gap-3">
                  <Trash2 className="h-5 w-5 text-red-600 mt-0.5" />
                  <div className="flex-1">
                    <h5 className="font-medium text-red-600">Permanently Delete</h5>
                    <p className="text-sm text-muted-foreground mt-1">
                      Completely remove {userName} and all their associated data. This action cannot be undone.
                    </p>
                    <div className="mt-2">
                      <Badge variant="destructive">
                        Irreversible
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              {/* Hierarchy Impact Warning */}
              <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div>
                    <h5 className="font-medium text-amber-800 dark:text-amber-200">Important Considerations</h5>
                    <ul className="text-sm text-amber-700 dark:text-amber-300 mt-1 space-y-1">
                      <li>• Any bookings or services associated with {userName} will be affected</li>
                      <li>• Historical data and reports may reference this team member</li>
                      <li>• Consider archiving instead of permanent deletion to preserve business records</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <h4 className="font-medium">Restore archived team member:</h4>
              
              {/* Restore Option */}
              <div 
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  selectedAction === 'restore' 
                    ? 'border-green-500 bg-green-50 dark:bg-green-950/20' 
                    : 'border-border hover:border-green-300'
                }`}
                onClick={() => handleActionSelect('restore')}
              >
                <div className="flex items-start gap-3">
                  <RotateCcw className="h-5 w-5 text-green-600 mt-0.5" />
                  <div className="flex-1">
                    <h5 className="font-medium">Restore Team Member</h5>
                    <p className="text-sm text-muted-foreground mt-1">
                      Restore {userName} to the active team list. They will regain access to the system with their previous role and permissions.
                    </p>
                  </div>
                </div>
              </div>

              {/* Permanent Delete Option for Archived */}
              <div 
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  selectedAction === 'permanent' 
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/20' 
                    : 'border-border hover:border-red-300'
                }`}
                onClick={() => handleActionSelect('permanent')}
              >
                <div className="flex items-start gap-3">
                  <Trash2 className="h-5 w-5 text-red-600 mt-0.5" />
                  <div className="flex-1">
                    <h5 className="font-medium text-red-600">Permanently Delete</h5>
                    <p className="text-sm text-muted-foreground mt-1">
                      Completely remove {userName} and all their associated data. This action cannot be undone.
                    </p>
                    <div className="mt-2">
                      <Badge variant="destructive">
                        Irreversible
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Permanent Delete Confirmation */}
          {showConfirmation && selectedAction === 'permanent' && (
            <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                <div>
                  <h5 className="font-medium text-red-800 dark:text-red-200">Final Confirmation Required</h5>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                    You are about to permanently delete <strong>{userName}</strong>. This will:
                  </p>
                  <ul className="text-sm text-red-700 dark:text-red-300 mt-2 space-y-1">
                    <li>• Remove all their personal information</li>
                    <li>• Delete their login credentials</li>
                    <li>• Remove their association with bookings and services</li>
                    <li>• Cannot be recovered or undone</li>
                  </ul>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-2 font-medium">
                    Are you absolutely sure you want to proceed?
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isProcessing}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={getActionButtonVariant() as "default" | "destructive" | "outline"}
            onClick={handleExecuteAction}
            disabled={!selectedAction || isProcessing}
          >
            {getActionButtonText()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}