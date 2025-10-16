"use client";

import React, { useState } from "react";
import { Globe, Copy, ExternalLink, Edit, Check, Share2, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface WebLinkDialogProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  businessSlug: string;
  businessLogoUrl?: string;
  onEdit?: () => void;
  showEditButton?: boolean;
}

export function WebLinkDialog({
  isOpen,
  onClose,
  businessName,
  businessSlug,
  businessLogoUrl,
  onEdit,
  showEditButton = true
}: WebLinkDialogProps) {
  const [copied, setCopied] = useState(false);

  // Construct the landing page URL
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const landingPageUrl = `${baseUrl}/book/${businessSlug}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(landingPageUrl);
      setCopied(true);
      toast.success("Link copied to clipboard!");

      // Reset the copied state after 2 seconds
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
      toast.error("Failed to copy link");
    }
  };

  const handleOpenInNewTab = () => {
    window.open(landingPageUrl, '_blank', 'noopener,noreferrer');
  };

  const handleEdit = () => {
    if (onEdit) {
      onEdit();
    } else {
      // Default behavior - navigate to business management page
      window.location.href = '/dashboard/businesses';
    }
  };



  const generateQRCodeUrl = (url: string) => {
    // Using QR Server API for generating QR codes
    const size = '200x200';
    const encodedUrl = encodeURIComponent(url);
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}&data=${encodedUrl}`;
  };

  const downloadQRCode = async () => {
    try {
      const qrUrl = generateQRCodeUrl(landingPageUrl);
      const response = await fetch(qrUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${businessName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_qr_code.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success("QR code downloaded!");
    } catch (error) {
      console.error('Failed to download QR code:', error);
      toast.error("Failed to download QR code");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg w-full max-w-[95vw]">
        <DialogHeader>
          <div className="flex items-start justify-between pr-8">
            <div className="flex items-center gap-2 flex-1">
              <Globe className="h-5 w-5 text-primary" />
              <DialogTitle>Business Landing Page</DialogTitle>
            </div>
            <Badge variant="secondary" className="gap-1">
              <Share2 className="h-3 w-3" />
              Public
            </Badge>
          </div>
          <DialogDescription className="mt-2">
            Share your business landing page with customers to allow them to book appointments online.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Business Name Display */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
              {businessLogoUrl ? (
                <div className="flex h-8 w-8 items-center justify-center rounded overflow-hidden bg-muted border">
                  <img
                    src={businessLogoUrl}
                    alt={`${businessName} logo`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded bg-primary text-primary-foreground text-sm font-medium">
                  {businessName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="font-medium">{businessName}</span>
            </div>
          </div>

          {/* Tabs for Link and QR Code */}
          <Tabs defaultValue="link" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="link" className="gap-2">
                <Globe className="h-4 w-4" />
                Link
              </TabsTrigger>
              <TabsTrigger value="qr" className="gap-2">
                <QrCode className="h-4 w-4" />
                QR Code
              </TabsTrigger>
            </TabsList>

            <TabsContent value="link" className="space-y-4 mt-4 w-full">
              {/* URL Display and Copy */}
              <div className="space-y-2 w-full">
                <Label htmlFor="landing-url" className="text-sm font-medium">
                  Landing Page URL
                </Label>
                <InputGroup>
                  <InputGroupInput
                    id="landing-url"
                    value={landingPageUrl}
                    readOnly
                    className="font-mono text-sm"
                    onClick={(e) => e.currentTarget.select()}
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      onClick={handleCopy}
                      size="icon-xs"
                      aria-label="Copy link"
                      title="Copy"
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <p className="text-xs text-muted-foreground">
                  Customers can visit this link to view your business information and book appointments.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="qr" className="space-y-4 mt-4">
              {/* QR Code Display */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">QR Code</Label>
                <div className="flex flex-col items-center gap-3 p-4 bg-muted/50 rounded-lg">
                  <div className="bg-white p-3 rounded-lg shadow-sm">
                    <img
                      src={generateQRCodeUrl(landingPageUrl)}
                      alt={`QR Code for ${businessName} landing page`}
                      className="w-32 h-32"
                      loading="lazy"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadQRCode}
                    className="gap-2"
                  >
                    <Copy className="h-3 w-3" />
                    Download QR Code
                  </Button>
                  <p className="text-xs text-muted-foreground text-center">
                    Customers can scan this QR code to quickly access your booking page.
                  </p>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Action Buttons */}
          <div className="pt-2">
            <Button
              onClick={handleOpenInNewTab}
              className="w-full gap-2"
              size="lg"
            >
              <ExternalLink className="h-4 w-4" />
              Open in New Tab
            </Button>
          </div>

          {showEditButton && (
            <Button
              onClick={handleEdit}
              variant="outline"
              className="w-full gap-2"
              size="lg"
            >
              <Edit className="h-4 w-4" />
              Edit Business Details
            </Button>
          )}

          {/* Additional Info */}
          <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <Share2 className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-blue-900 dark:text-blue-100 mb-1">Share your business</p>
                <p className="text-blue-700 dark:text-blue-300">
                  Share this link on social media, your website, or with customers directly to let them book appointments 24/7.
                </p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}