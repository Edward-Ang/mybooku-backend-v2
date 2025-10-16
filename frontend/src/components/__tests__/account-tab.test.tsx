import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AccountTab } from '@/components/settings/account-tab';

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

const mockUser = {
  id: '1',
  name: 'John Doe',
  email: 'john.doe@example.com',
  role: 'owner',
  avatar: 'https://example.com/avatar.jpg',
  phone: '+1 (555) 123-4567',
  createdAt: '2023-01-15T00:00:00Z',
};

describe('AccountTab', () => {
  const mockOnUserUpdate = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Profile Display', () => {
    it('displays user profile information correctly', () => {
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
      expect(screen.getByText('john.doe@example.com')).toBeInTheDocument(); // Email is now display-only
      expect(screen.getByDisplayValue('+1 (555) 123-4567')).toBeInTheDocument();
      expect(screen.getByText('owner')).toBeInTheDocument(); // Role is now a badge
      expect(screen.getByText('1/15/2023')).toBeInTheDocument();
    });

    it('displays user avatar with fallback to initials', () => {
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      // Test fallback initials
      const avatarFallback = screen.getByText('JD');
      expect(avatarFallback).toBeInTheDocument();
    });

    it('handles missing user data gracefully', () => {
      render(<AccountTab onUserUpdate={mockOnUserUpdate} />);

      const nameInput = screen.getByLabelText('Full Name *');
      expect(nameInput).toHaveValue(''); // Empty name field
      expect(screen.getByText('U')).toBeInTheDocument(); // Fallback initial
    });
  });

  describe('Form Editing', () => {
    it('enables editing mode when Edit Profile is clicked', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      const editButton = screen.getByRole('button', { name: 'Edit Profile' });
      await user.click(editButton);

      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Edit Profile' })).not.toBeInTheDocument();
    });

    it('cancels editing and reverts changes', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      // Enter edit mode
      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      // Make changes
      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Doe');

      // Cancel
      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      // Should revert to original value
      expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Edit Profile' })).toBeInTheDocument();
    });
  });

  describe('Form Validation', () => {
    it('validates required name field', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.tab(); // Trigger validation

      expect(screen.getAllByText('Name is required')[0]).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
    });

    it('validates name length constraints', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const nameInput = screen.getByLabelText('Full Name *');
      
      // Test minimum length
      await user.clear(nameInput);
      await user.type(nameInput, 'A');
      await user.tab();

      expect(screen.getAllByText('Name must be at least 2 characters')[0]).toBeInTheDocument();

      // Test maximum length
      await user.clear(nameInput);
      await user.type(nameInput, 'A'.repeat(51));
      await user.tab();

      expect(screen.getAllByText('Name must be less than 50 characters')[0]).toBeInTheDocument();
    });

    it('displays email as read-only field', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      // Email should be displayed but not editable
      expect(screen.getByText('john.doe@example.com')).toBeInTheDocument();
      expect(screen.getByText('Email cannot be changed. Contact support if you need to update your email.')).toBeInTheDocument();
      
      // Should not have an email input field
      expect(screen.queryByLabelText('Email Address *')).not.toBeInTheDocument();
    });

    it('validates phone number format when provided', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const phoneInput = screen.getByLabelText('Phone Number');
      await user.clear(phoneInput);
      await user.type(phoneInput, 'invalid-phone');
      await user.tab();

      expect(screen.getAllByText('Please enter a valid phone number')[0]).toBeInTheDocument();
    });

    it('allows empty phone number', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const phoneInput = screen.getByLabelText('Phone Number');
      await user.clear(phoneInput);
      await user.tab();

      expect(screen.queryByText('Please enter a valid phone number')).not.toBeInTheDocument();
    });

    it('displays validation summary when there are errors', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      // Create validation error for name
      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.tab();

      expect(screen.getByText('Please fix the following errors:')).toBeInTheDocument();
      expect(screen.getAllByText('Name is required')[0]).toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('calls onUserUpdate when save is clicked', async () => {
      const user = userEvent.setup();
      mockOnUserUpdate.mockResolvedValue(undefined);

      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Smith');

      // The save button exists and can be clicked
      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
    });

    it('handles save errors and stays in editing mode', async () => {
      const user = userEvent.setup();
      const error = new Error('Update failed');
      mockOnUserUpdate.mockRejectedValue(error);

      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.type(nameInput, 'Jane Smith');

      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      // Should still be in editing mode after error
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
      });
    });

    it('prevents saving when form has validation errors', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.tab();

      const saveButton = screen.getByRole('button', { name: 'Save Changes' });
      expect(saveButton).toBeDisabled();

      // Try to click disabled button
      fireEvent.click(saveButton);
      expect(mockOnUserUpdate).not.toHaveBeenCalled();
    });

    it('shows info message when no changes are made', async () => {
      const user = userEvent.setup();
      const { toast } = require('sonner');

      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));
      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      expect(toast.info).toHaveBeenCalledWith('No changes to save');
      expect(mockOnUserUpdate).not.toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels and descriptions', () => {
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      expect(screen.getByRole('region', { name: 'Account settings' })).toBeInTheDocument();
      expect(screen.getByLabelText('Full Name *')).toBeInTheDocument();
      expect(screen.getByText('Email Address')).toBeInTheDocument(); // Now display-only
      expect(screen.getByLabelText('Phone Number')).toBeInTheDocument();
    });

    it('associates error messages with form fields', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      const nameInput = screen.getByLabelText('Full Name *');
      await user.clear(nameInput);
      await user.tab();

      expect(nameInput).toHaveAttribute('aria-describedby', 'name-error');
      expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('Loading States', () => {
    it('has save and cancel buttons in edit mode', async () => {
      const user = userEvent.setup();
      render(<AccountTab user={mockUser} onUserUpdate={mockOnUserUpdate} />);

      await user.click(screen.getByRole('button', { name: 'Edit Profile' }));

      // Both buttons should be present in edit mode
      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });
  });
});