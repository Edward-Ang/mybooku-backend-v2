"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Wrench } from "lucide-react";
import { getServices, getInactiveServices, archiveService, restoreService, deleteService, Service } from "@/lib/api";
import { toast } from "sonner";
import { useBusinessContext } from "@/contexts/business-context";
import { CreateServiceModal } from "@/components/service/create-service-modal";
import { EditServiceModal } from "@/components/service/edit-service-modal";
import { ServiceCard } from "@/components/service/service-card";
import { EmptyStateGuard } from "@/components/common/empty-state-guard";
import { BusinessSwitchingSkeleton, ServiceGridSkeleton } from "@/components/common/dashboard-skeleton";
import { BusinessErrorDisplay} from "@/components/business/business-error-display";

export default function ServicesPage() {
  const { selectedBusiness, isSwitching } = useBusinessContext();
  const [activeServices, setActiveServices] = useState<Service[]>([]);
  const [inactiveServices, setInactiveServices] = useState<Service[]>([]);
  const [activeLoading, setActiveLoading] = useState(true);
  const [inactiveLoading, setInactiveLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [user, setUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);

  useEffect(() => {
    // Get user from localStorage (client-side only)
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem("user");
      if (userData) {
        setUser(JSON.parse(userData));
      }
    }
  }, []);

  useEffect(() => {
    if (selectedBusiness?.id) {
      // Fetch services from API
      fetchActiveServices(selectedBusiness.id);
      fetchInactiveServices(selectedBusiness.id);
    } else {
      // No business selected, set loading to false so EmptyStateGuard can handle it
      setActiveLoading(false);
      setInactiveLoading(false);
    }
  }, [selectedBusiness?.id]);

  const fetchActiveServices = async (businessId: string) => {
    try {
      setActiveLoading(true);
      setError(null);
      const data = await getServices(businessId);
      // Sort newest -> oldest based on createdAt
      const sortedData = data.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setActiveServices(sortedData);
    } catch (err) {
      console.error("Error fetching active services:", err);
      setError(err instanceof Error ? err.message : "Failed to load active services");
    } finally {
      setActiveLoading(false);
    }
  };

  const fetchInactiveServices = async (businessId: string) => {
    try {
      setInactiveLoading(true);
      const data = await getInactiveServices(businessId);
      // Sort newest -> oldest based on createdAt
      const sortedData = data.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setInactiveServices(sortedData);
    } catch (err) {
      console.error("Error fetching inactive services:", err);
      // Don't set error for inactive services as it's less critical
    } finally {
      setInactiveLoading(false);
    }
  };

  const handleCreateService = () => {
    setIsCreateModalOpen(true);
  };

  const handleServiceCreated = (newService: Service) => {
    // Add the new service to the active services list
    setActiveServices(prev => [newService, ...prev]);
  };

  const handleEditService = (serviceId: string) => {
    // Find the service to edit from both active and inactive lists
    const service = activeServices.find(s => s.id === serviceId) || 
                   inactiveServices.find(s => s.id === serviceId);
    
    if (service) {
      setEditingService(service);
      setIsEditModalOpen(true);
    }
  };

  const handleServiceUpdated = (updatedService: Service) => {
    // Update the service in whichever list it exists in
    setActiveServices(prev => 
      prev.map(s => s.id === updatedService.id ? updatedService : s)
    );
    setInactiveServices(prev => 
      prev.map(s => s.id === updatedService.id ? updatedService : s)
    );
  };

  const handleArchiveService = async (serviceId: string) => {
    if (!selectedBusiness?.id) return;

    try {
      setActionLoading(serviceId);
      const serviceName = activeServices.find(s => s.id === serviceId)?.name || "Service";

      await archiveService(serviceId);

      // Remove from active and refresh both lists
      setActiveServices(prev => prev.filter(s => s.id !== serviceId));
      fetchInactiveServices(selectedBusiness.id);

      toast.success(`${serviceName} has been archived`);
    } catch (err) {
      console.error("Error archiving service:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to archive service";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestoreService = async (serviceId: string) => {
    if (!selectedBusiness?.id) return;

    try {
      setActionLoading(serviceId);
      const serviceName = inactiveServices.find(s => s.id === serviceId)?.name || "Service";

      await restoreService(serviceId);

      // Remove from inactive and refresh both lists
      setInactiveServices(prev => prev.filter(s => s.id !== serviceId));
      fetchActiveServices(selectedBusiness.id);

      toast.success(`${serviceName} has been restored`);
    } catch (err) {
      console.error("Error restoring service:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to restore service";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    try {
      setActionLoading(serviceId);
      const serviceName = inactiveServices.find(s => s.id === serviceId)?.name || "Service";

      await deleteService(serviceId);

      // Remove from inactive list
      setInactiveServices(prev => prev.filter(s => s.id !== serviceId));

      toast.success(`${serviceName} has been permanently deleted`);
    } catch (err) {
      console.error("Error deleting service:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to delete service";
      toast.error(errorMessage);
    } finally {
      setActionLoading(null);
    }
  };

  const formatPrice = (price: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: selectedBusiness?.currency || 'USD',
    }).format(price);
  };

  const formatDuration = (durationMin: number): string => {
    if (durationMin < 60) {
      return `${durationMin} min`;
    }
    const hours = Math.floor(durationMin / 60);
    const minutes = durationMin % 60;
    return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  };

  // Show business switching skeleton when switching businesses
  if (isSwitching) {
    return (
      <EmptyStateGuard>
        <BusinessSwitchingSkeleton />
      </EmptyStateGuard>
    );
  }

  if (activeLoading && inactiveLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading your services...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyStateGuard>
        <BusinessErrorDisplay
          title="Failed to load services"
          description="We couldn't load your services. This might be a temporary issue."
          error={error}
          onRetry={() => {
            if (selectedBusiness?.id) {
              fetchActiveServices(selectedBusiness.id);
              fetchInactiveServices(selectedBusiness.id);
            }
          }}
        />
      </EmptyStateGuard>
    );
  }

  return (
    <EmptyStateGuard>
      <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Services</h1>
          {user && (
            <p className="text-muted-foreground">Welcome back, {user.name}</p>
          )}
        </div>
        <Button onClick={handleCreateService} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Service
        </Button>
      </div>

      {/* Main Content */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="active">Active ({activeServices.length})</TabsTrigger>
          <TabsTrigger value="inactive">Inactive ({inactiveServices.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-6">
          {activeLoading ? (
            <ServiceGridSkeleton count={6} />
          ) : activeServices.length === 0 ? (
            // Empty state
            <div className="text-center py-12">
              <Wrench className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">No active services</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Get started by creating your first service. You can manage pricing, duration, and availability all in one place.
              </p>
              <Button onClick={handleCreateService} size="lg" className="gap-2">
                <Plus className="h-5 w-5" />
                Create Your First Service
              </Button>
            </div>
          ) : (
            // Active Services grid
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  isActive={true}
                  isLoading={actionLoading === service.id}
                  onEdit={handleEditService}
                  onArchive={handleArchiveService}
                  onRestore={handleRestoreService}
                  onDelete={handleDeleteService}
                  formatPrice={formatPrice}
                  formatDuration={formatDuration}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="inactive" className="mt-6">
          {inactiveLoading ? (
            <ServiceGridSkeleton count={3} />
          ) : inactiveServices.length === 0 ? (
            // Empty state
            <div className="text-center py-12">
              <Wrench className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">No inactive services</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                Archived services will appear here. You can restore them anytime.
              </p>
            </div>
          ) : (
            // Inactive Services grid
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {inactiveServices.map((service) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  isActive={false}
                  isLoading={actionLoading === service.id}
                  onEdit={handleEditService}
                  onArchive={handleArchiveService}
                  onRestore={handleRestoreService}
                  onDelete={handleDeleteService}
                  formatPrice={formatPrice}
                  formatDuration={formatDuration}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

        {/* Create Service Modal */}
        {selectedBusiness?.id && (
          <CreateServiceModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            businessId={selectedBusiness.id}
            onServiceCreated={handleServiceCreated}
          />
        )}

        {/* Edit Service Modal */}
        <EditServiceModal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingService(null);
          }}
          service={editingService}
          onServiceUpdated={handleServiceUpdated}
        />
      </div>
    </EmptyStateGuard>
  );
}