const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export class UploadError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message);
    this.name = "UploadError";
  }
}

/**
 * Upload a business logo
 * @param businessId - The ID of the business
 * @param file - The image file to upload
 * @returns The updated business object with the new logo URL
 */
export async function uploadBusinessLogo(
  businessId: string,
  file: File
): Promise<{ logoUrl: string }> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch(
      `${API_URL}/business/${businessId}/logo`,
      {
        method: "POST",
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: formData,
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new UploadError(
        errorData?.message || `Failed to upload logo: ${response.status}`,
        response.status
      );
    }

    return response.json();
  } catch (error) {
    if (error instanceof UploadError) {
      throw error;
    }
    throw new UploadError(
      error instanceof Error ? error.message : "Failed to upload logo"
    );
  }
}

/**
 * Delete a business logo
 * @param businessId - The ID of the business
 * @returns The updated business object
 */
export async function deleteBusinessLogo(
  businessId: string
): Promise<{ logoUrl: null }> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  try {
    const response = await fetch(
      `${API_URL}/business/${businessId}/logo`,
      {
        method: "DELETE",
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
        },
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new UploadError(
        errorData?.message || `Failed to delete logo: ${response.status}`,
        response.status
      );
    }

    return response.json();
  } catch (error) {
    if (error instanceof UploadError) {
      throw error;
    }
    throw new UploadError(
      error instanceof Error ? error.message : "Failed to delete logo"
    );
  }
}

/**
 * Upload a user profile picture
 * @param file - The image file to upload
 * @returns The updated user object with the new profile picture URL
 */
export async function uploadProfilePicture(
  file: File
): Promise<{ profilePicture: string }> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await fetch(`${API_URL}/users/profile-picture`, {
      method: "POST",
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new UploadError(
        errorData?.message ||
          `Failed to upload profile picture: ${response.status}`,
        response.status
      );
    }

    return response.json();
  } catch (error) {
    if (error instanceof UploadError) {
      throw error;
    }
    throw new UploadError(
      error instanceof Error
        ? error.message
        : "Failed to upload profile picture"
    );
  }
}

/**
 * Delete a user profile picture
 * @returns The updated user object
 */
export async function deleteProfilePicture(): Promise<{
  profilePicture: null;
}> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("access_token") : null;

  try {
    const response = await fetch(`${API_URL}/users/profile-picture`, {
      method: "DELETE",
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new UploadError(
        errorData?.message ||
          `Failed to delete profile picture: ${response.status}`,
        response.status
      );
    }

    return response.json();
  } catch (error) {
    if (error instanceof UploadError) {
      throw error;
    }
    throw new UploadError(
      error instanceof Error
        ? error.message
        : "Failed to delete profile picture"
    );
  }
}
