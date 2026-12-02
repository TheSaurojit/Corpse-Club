-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'staff');

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "role" "Role" NOT NULL DEFAULT 'admin';
