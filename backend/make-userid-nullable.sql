-- Make user_id nullable in in_app_notifications table
-- This allows notifications to be created for guest bookings

-- Drop the existing foreign key constraint
ALTER TABLE "in_app_notifications" DROP CONSTRAINT IF EXISTS "FK_in_app_notifications_user_id";

-- Make user_id nullable
ALTER TABLE "in_app_notifications" ALTER COLUMN "user_id" DROP NOT NULL;

-- Re-add the foreign key constraint with nullable support
ALTER TABLE "in_app_notifications" ADD CONSTRAINT "FK_in_app_notifications_user_id"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Print success message
SELECT 'Migration completed: user_id is now nullable in in_app_notifications' as message;
