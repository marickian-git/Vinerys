-- AlterEnum
ALTER TYPE "LogAction" ADD VALUE 'MOVED';

-- AlterTable
ALTER TABLE "wine_log" ADD COLUMN     "actorId" TEXT;

-- AddForeignKey
ALTER TABLE "wine_log" ADD CONSTRAINT "wine_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
