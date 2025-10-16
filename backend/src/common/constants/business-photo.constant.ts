export const BUSINESS_PHOTO_LIMITS = {
  DEFAULT_MAX_PHOTOS_PER_BUSINESS: 10,
  MAX_FILE_SIZE_MB: 10,
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10MB in bytes
} as const;

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg', 
  'image/png',
  'image/gif',
  'image/webp',
] as const;