/**
 * Utility functions for handling price formatting
 */

/**
 * Safely formats a price value that might be a string, number, or null
 * @param price - The price value from the API (could be string, number, or null)
 * @returns Formatted price string or fallback message
 */
export function formatPrice(price: string | number | null | undefined): string {
  if (price === null || price === undefined) {
    return 'Price on request';
  }

  // Convert string to number if needed
  const numericPrice = typeof price === 'string' ? parseFloat(price) : price;
  
  // Check if conversion resulted in a valid number
  if (isNaN(numericPrice)) {
    return 'Price on request';
  }

  return `$${numericPrice.toFixed(2)}`;
}

/**
 * Safely converts a price value to a number
 * @param price - The price value from the API
 * @returns Number or null
 */
export function parsePrice(price: string | number | null | undefined): number | null {
  if (price === null || price === undefined) {
    return null;
  }

  const numericPrice = typeof price === 'string' ? parseFloat(price) : price;
  
  return isNaN(numericPrice) ? null : numericPrice;
}