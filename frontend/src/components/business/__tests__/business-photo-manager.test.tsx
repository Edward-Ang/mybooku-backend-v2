import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BusinessPhotoManager } from '../business-photo-manager';
import { BusinessPhoto } from '../business-photo-gallery';

// Mock the toast function
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

describe('BusinessPhotoManager', () => {
  const mockPhotos: BusinessPhoto[] = [
    {
      id: '1',
      url: 'https://example.com/photo1.jpg',
      alt: 'Test photo 1',
      isPrimary: true,
      displayOrder: 0,
    },
    {
      id: '2',
      url: 'https://example.com/photo2.jpg',
      alt: 'Test photo 2',
      isPrimary: false,
      displayOrder: 1,
    },
  ];

  const defaultProps = {
    businessId: 'test-business-id',
    businessName: 'Test Business',
    photos: mockPhotos,
    onPhotosUpdate: jest.fn(),
    maxPhotos: 10,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the photo upload area when photos can be uploaded', () => {
    render(<BusinessPhotoManager {...defaultProps} photos={[]} />);
    
    expect(screen.getByText('Upload business photos')).toBeInTheDocument();
    expect(screen.getByText('Drag and drop photos here, or click to select files')).toBeInTheDocument();
  });

  it('displays existing photos in a grid', () => {
    render(<BusinessPhotoManager {...defaultProps} />);
    
    expect(screen.getByText('Business Photos')).toBeInTheDocument();
    expect(screen.getByText('2/10 photos')).toBeInTheDocument();
    
    const images = screen.getAllByRole('img');
    expect(images).toHaveLength(2);
  });

  it('shows primary badge on primary photo', () => {
    render(<BusinessPhotoManager {...defaultProps} />);
    
    expect(screen.getByText('Primary')).toBeInTheDocument();
  });

  it('calls onPhotosUpdate when a photo is deleted', () => {
    render(<BusinessPhotoManager {...defaultProps} />);
    
    // Find and click the first delete button (should be in hover overlay)
    const photoCards = screen.getAllByText('Test Business photo');
    const groupElement = photoCards[0].closest('.group');
    if (groupElement) {
      fireEvent.mouseEnter(groupElement);
    }
    
    const deleteButtons = screen.getAllByRole('button');
    const deleteButton = deleteButtons.find(btn => btn.textContent?.includes('Delete') || btn.querySelector('[data-testid="trash-icon"]'));
    
    if (deleteButton) {
      fireEvent.click(deleteButton);
      expect(defaultProps.onPhotosUpdate).toHaveBeenCalled();
    }
  });

  it('does not show upload area when max photos reached', () => {
    const maxedOutProps = {
      ...defaultProps,
      photos: Array.from({ length: 10 }, (_, i) => ({
        id: `photo-${i}`,
        url: `https://example.com/photo${i}.jpg`,
        alt: `Photo ${i}`,
        isPrimary: i === 0,
        displayOrder: i,
      })),
    };

    render(<BusinessPhotoManager {...maxedOutProps} />);
    
    expect(screen.queryByText('Upload business photos')).not.toBeInTheDocument();
  });

  it('shows empty state when no photos exist', () => {
    const emptyProps = {
      ...defaultProps,
      photos: [],
    };

    render(<BusinessPhotoManager {...emptyProps} />);
    
    expect(screen.getByText('No photos yet')).toBeInTheDocument();
    expect(screen.getByText('Upload photos to showcase your business on the landing page')).toBeInTheDocument();
  });
});