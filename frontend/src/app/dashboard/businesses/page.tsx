"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Plus, Building2, MoreVertical, Edit, Trash2, RotateCcw, MapPin, Phone, Mail, Camera } from "lucide-react";
import { getBusinesses, getInactiveBusinesses, deleteBusiness, archiveBusiness, restoreBusiness, Business, getBusinessWithAvailability } from "@/lib/api";
import { toast } from "sonner";
import { useBusinessContext } from "@/contexts/business-context";
import { OperatingHoursDisplay } from "@/components/availability/operating-hours-display";
import { convertApiToWeeklyAvailability } from "@/lib/availability-utils";
import { BusinessPhotoManager } from "@/components/business/business-photo-manager";
import { BusinessPhoto } from "@/lib/api";

interface BusinessWithAvailability extends Business {
  availability?: Array<{
    dayOfWeek: number
    isClosed: boolean
    openTime?: string | null
    closeTime?: string | null
  }>
}

export default function DashboardBusinessesPage() {
  const router = useRouter();
  const { selectBusiness } = useBusinessContext();
  const [activeBusinesses, setActiveBusinesses] = useState<BusinessWithAvailability[]>([]);
  const [inactiveBusinesses, setInactiveBusinesses] = useState<BusinessWithAvailability[]>([]);
  const [activeLoading, setActiveLoading] = useState(true);
  const [inactiveLoading, setInactiveLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [photoManagementBusiness, setPhotoManagementBusiness] = useState<BusinessWithAvailability | null>(null);

  useEffect(() => {
    // Fetch businesses from API
    fetchActiveBusinesses();
    fetchInactiveBusinesses();
  }, []);

  const fetchActiveBusinesses = async () => {
    try {
      setActiveLoading(true);
      setError(null);
      const data = await getBusinesses();

      // Fetch availability data for each business
      const businessesWithAvailability = await Promise.all(
        data.map(async (business) => {
          try {
            const businessWithAvailability = await getBusinessWithAvailability(business.id);
            return businessWithAvailability;
          } catch (err) {
            console.warn(`Failed to fetch availability for business ${business.id}:`, err);
            return business; // Return business without availability if fetch fails
          }
        })
      );

      // Sort newest -> oldest based on createdAt
      const sortedData = businessesWithAvailability.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setActiveBusinesses(sortedData);
    } catch (err) {
      console.error("Error fetching active businesses:", err);
      setError(err instanceof Error ? err.message : "Failed to load active businesses");
    } finally {
      setActiveLoading(false);
    }
  };

  const fetchInactiveBusinesses = async () => {
    try {
      setInactiveLoading(true);
      const data = await getInactiveBusinesses();

      // Fetch availability data for each business
      const businessesWithAvailability = await Promise.all(
        data.map(async (business) => {
          try {
            const businessWithAvailability = await getBusinessWithAvailability(business.id);
            return businessWithAvailability;
          } catch (err) {
            console.warn(`Failed to fetch availability for business ${business.id}:`, err);
            return business; // Return business without availability if fetch fails
          }
        })
      );

      // Sort newest -> oldest based on createdAt
      const sortedData = businessesWithAvailability.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setInactiveBusinesses(sortedData);
    } catch (err) {
      console.error("Error fetching inactive businesses:", err);
      // Don't set error for inactive businesses as it's less critical
    } finally {
      setInactiveLoading(false);
    }
  };

  const handleCreateBusiness = () => {
    router.push("/businesses/create");
  };

  const handleManagePhotos = (business: BusinessWithAvailability) => {
    setPhotoManagementBusiness(business);
  };

  const handlePhotosUpdate = (businessId: string, updatedPhotos: import("@/lib/api").BusinessPhoto[]) => {
    // Update the business in both active and inactive lists
    setActiveBusinesses(prev => 
      prev.map(business => 
        business.id === businessId 
          ? { ...business, photos: updatedPhotos }
          : business
      )
    );
    
    setInactiveBusinesses(prev => 
      prev.map(business => 
        business.id === businessId 
          ? { ...business, photos: updatedPhotos }
          : business
      )
    );

    // Update the current photo management business
    if (photoManagementBusiness?.id === businessId) {
      setPhotoManagementBusiness(prev => 
        prev ? { ...prev, photos: updatedPhotos } : null
      );
    }
  };

  const handleSelectBusiness = async (businessId: string) => {
    try {
      await selectBusiness(businessId);
      router.push("/dashboard");
    } catch (err) {
      console.error("Error selecting business:", err);
      toast.error("Failed to select business");
    }
  };

  const handleEditBusiness = (businessId: string) => {
    router.push(`/businesses/edit/${businessId}`);
  };

  const handleArchiveBusiness = async (businessId: string) => {
    try {
      setActionLoading(businessId);
      const businessName = activeBusinesses.find(b => b.id === businessId)?.name || "Business";

      await archiveBusiness(businessId);

      // Remove from active and refresh both lists
      setActiveBusinesses(prev => prev.filter(b => b.id !== businessId));
      fetchInactiveBusinesses();

      toast.success(`${businessName} has been archived`);
    } catch (err) {
      console.error("Error archiving business:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to archive business";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestoreBusiness = async (businessId: string) => {
    try {
      setActionLoading(businessId);
      const businessName = inactiveBusinesses.find(b => b.id === businessId)?.name || "Business";

      await restoreBusiness(businessId);

      // Remove from inactive and refresh both lists
      setInactiveBusinesses(prev => prev.filter(b => b.id !== businessId));
      fetchActiveBusinesses();

      toast.success(`${businessName} has been restored`);
    } catch (err) {
      console.error("Error restoring business:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to restore business";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteBusiness = async (businessId: string, isActive: boolean = true) => {
    try {
      setActionLoading(businessId);
      const businessList = isActive ? activeBusinesses : inactiveBusinesses;
      const businessName = businessList.find(b => b.id === businessId)?.name || "Business";

      await deleteBusiness(businessId);

      // Remove from appropriate list
      if (isActive) {
        setActiveBusinesses(prev => prev.filter(b => b.id !== businessId));
      } else {
        setInactiveBusinesses(prev => prev.filter(b => b.id !== businessId));
      }

      toast.success(`${businessName} has been permanently deleted`);
    } catch (err) {
      console.error("Error deleting business:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to delete business";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  const renderBusinessCard = (business: BusinessWithAvailability, isActive: boolean = true) => (
    <Card
      key={business.id}
      className={`p-6 transition-shadow relative ${actionLoading === business.id ? 'opacity-50 pointer-events-none' : ''
        } ${isActive ? 'hover:shadow-lg cursor-pointer' : 'opacity-60 bg-muted/30'
        }`}
    >
      <div className="flex items-start justify-between mb-4">
        <div
          className={`flex items-center gap-3 flex-1 ${isActive ? 'cursor-pointer' : 'cursor-not-allowed'}`}
          onClick={isActive ? () => handleSelectBusiness(business.id) : undefined}
        >
          {business.logoUrl ? (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg overflow-hidden bg-muted border">
              <img
                src={business.logoUrl}
                alt={`${business.name} logo`}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </div>
          )}
          <div>
            <h3 className="font-semibold text-lg">{business.name}</h3>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>Created {new Date(business.createdAt).toLocaleDateString()}</span>
              {business.photos && business.photos.length > 0 && (
                <span className="flex items-center gap-1">
                  <Camera className="h-3 w-3" />
                  {business.photos.length} photo{business.photos.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dropdown Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {isActive ? (
              <>
                <DropdownMenuItem onClick={() => handleEditBusiness(business.id)}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleManagePhotos(business)}>
                  <Camera className="h-4 w-4 mr-2" />
                  Manage Photos
                </DropdownMenuItem>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Archive
                    </DropdownMenuItem>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Archive Business</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to archive &quot;{business.name}&quot;? You can restore it later from the inactive tab.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleArchiveBusiness(business.id)}
                        disabled={actionLoading === business.id}
                      >
                        {actionLoading === business.id ? "Archiving..." : "Archive"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <>
                <DropdownMenuItem onClick={() => handleRestoreBusiness(business.id)}>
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
                      <AlertDialogTitle>Permanently Delete Business</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to permanently delete &quot;{business.name}&quot;? This action cannot be undone and will remove all associated data.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDeleteBusiness(business.id, false)}
                        disabled={actionLoading === business.id}
                        className="bg-red-600 hover:bg-red-700"
                      >
                        {actionLoading === business.id ? "Deleting..." : "Delete Permanently"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {business.description && (
        <p className="text-muted-foreground mb-4 line-clamp-2">
          {business.description}
        </p>
      )}

      <div className="space-y-2 mb-4">
        {business.streetAddress && (
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>
              {business.streetAddress}
              {(business.city || business.stateProvince || business.postalCode) && (
                <>, {[business.city, business.stateProvince, business.postalCode].filter(Boolean).join(', ')}</>
              )}
            </span>
          </div>
        )}
        {business.phone && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="h-4 w-4 flex-shrink-0" />
            <span>{business.phone}</span>
          </div>
        )}
        {business.email && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Mail className="h-4 w-4 flex-shrink-0" />
            <span>{business.email}</span>
          </div>
        )}
      </div>

      {isActive && (
        <div className="flex items-center justify-between pt-2 cursor-pointer border-t" onClick={() => handleSelectBusiness(business.id)}>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            {/* Operating Hours Section */}
            {business.availability && (
              <div className="pt-4">
                <OperatingHoursDisplay
                  availability={convertApiToWeeklyAvailability(business.availability)}
                  timeZone={business.timeZone}
                  compact={true}
                  className="mb-3"
                />
              </div>
            )}
          </div>
          <Button variant="ghost" size="sm">
            Manage →
          </Button>
        </div>
      )}
    </Card>
  );

  if (activeLoading && inactiveLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading your businesses...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={fetchActiveBusinesses}>Try Again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Businesses</h1>
          <p className="text-muted-foreground">Manage your business accounts and settings</p>
        </div>
        <Button onClick={handleCreateBusiness} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Business
        </Button>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="active">Active ({activeBusinesses.length})</TabsTrigger>
          <TabsTrigger value="inactive">Inactive ({inactiveBusinesses.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-6">
          {activeLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : activeBusinesses.length === 0 ? (
            // Empty state
            <div className="text-center py-12">
              <Building2 className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">No active businesses</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Get started by creating your first business. You can manage bookings, customers, and services all in one place.
              </p>
              <Button onClick={handleCreateBusiness} size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Create Your First Business
              </Button>
            </div>
          ) : (
            // Active Business grid
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeBusinesses.map((business) => renderBusinessCard(business, true))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="inactive" className="mt-6">
          {inactiveLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : inactiveBusinesses.length === 0 ? (
            // Empty state
            <div className="text-center py-12">
              <Building2 className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">No inactive businesses</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Archived businesses will appear here. You can restore them anytime.
              </p>
            </div>
          ) : (
            // Inactive Business grid
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {inactiveBusinesses.map((business) => renderBusinessCard(business, false))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Photo Management Dialog */}
      {photoManagementBusiness && (
        <Dialog open={!!photoManagementBusiness} onOpenChange={() => setPhotoManagementBusiness(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5" />
                Manage Photos - {photoManagementBusiness.name}
              </DialogTitle>
              <DialogDescription>
                Upload and manage photos for your business landing page. The first photo will be used as the primary photo.
              </DialogDescription>
            </DialogHeader>
            
            <BusinessPhotoManager
              businessId={photoManagementBusiness.id}
              businessName={photoManagementBusiness.name}
              photos={photoManagementBusiness.photos?.map(photo => ({
                id: photo.id,
                url: photo.sourceUrl,
                alt: photo.altText || `${photoManagementBusiness.name} photo`,
                isPrimary: photo.isPrimary,
                displayOrder: photo.displayOrder,
                fileSize: photo.fileSize,
                fileType: photo.fileType,
                originalFilename: photo.originalFilename
              })) || []}
              onPhotosUpdate={(updatedPhotos) => {
                // Convert back to API format for state management
                const apiPhotos = updatedPhotos.map(photo => ({
                  id: photo.id,
                  businessId: photoManagementBusiness.id,
                  sourceUrl: photo.url,
                  altText: photo.alt,
                  isPrimary: photo.isPrimary,
                  displayOrder: photo.displayOrder || 0,
                  fileSize: photo.fileSize,
                  fileType: photo.fileType,
                  originalFilename: photo.originalFilename,
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                }));
                handlePhotosUpdate(photoManagementBusiness.id, apiPhotos);
              }}
              maxPhotos={photoManagementBusiness.maxPhotos}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}