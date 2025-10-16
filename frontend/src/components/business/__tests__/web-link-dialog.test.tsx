import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { WebLinkDialog } from '../web-link-dialog';

// Mock the toast function
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn(() => Promise.resolve()),
  },
});

// Mock window.open
const mockWindowOpen = jest.fn();
Object.assign(window, { open: mockWindowOpen });

describe('WebLinkDialog', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    businessName: 'Test Business',
    businessSlug: 'test-business',
    onEdit: jest.fn(),
    showEditButton: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the dialog with business information', () => {
    render(<WebLinkDialog {...defaultProps} />);
    
    expect(screen.getByText('Business Landing Page')).toBeInTheDocument();
    expect(screen.getByText('Test Business')).toBeInTheDocument();
    expect(screen.getByDisplayValue(/\/book\/test-business$/)).toBeInTheDocument();
  });

  it('copies the URL to clipboard when copy button is clicked', async () => {
    render(<WebLinkDialog {...defaultProps} />);
    
    const copyButton = screen.getByLabelText('Copy link');
    fireEvent.click(copyButton);
    
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        expect.stringContaining('/book/test-business')
      );
    });
  });

  it('opens the landing page in a new tab when preview button is clicked', () => {
    render(<WebLinkDialog {...defaultProps} />);
    
    const previewButton = screen.getByText('Preview');
    fireEvent.click(previewButton);
    
    expect(mockWindowOpen).toHaveBeenCalledWith(
      expect.stringContaining('/book/test-business'),
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('calls onEdit when edit button is clicked', () => {
    render(<WebLinkDialog {...defaultProps} />);
    
    const editButton = screen.getByText('Edit Business Details');
    fireEvent.click(editButton);
    
    expect(defaultProps.onEdit).toHaveBeenCalled();
  });

  it('shows QR code tab when clicked', () => {
    render(<WebLinkDialog {...defaultProps} />);
    
    const qrTab = screen.getByText('QR Code');
    fireEvent.click(qrTab);
    
    expect(screen.getByAltText(/QR Code for Test Business landing page/)).toBeInTheDocument();
    expect(screen.getByText('Download QR Code')).toBeInTheDocument();
  });

  it('does not show edit button when showEditButton is false', () => {
    render(<WebLinkDialog {...defaultProps} showEditButton={false} />);
    
    expect(screen.queryByText('Edit Business Details')).not.toBeInTheDocument();
  });
});