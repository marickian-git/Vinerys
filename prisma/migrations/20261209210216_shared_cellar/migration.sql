-- CreateEnum
CREATE TYPE "CellarType" AS ENUM ('HOME', 'VENUE', 'WINERY');

-- CreateEnum
CREATE TYPE "CellarRole" AS ENUM ('OWNER', 'EDITOR', 'VIEWER');

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "activeCellarId" TEXT;

-- CreateTable
CREATE TABLE "cellar" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "type" "CellarType" NOT NULL DEFAULT 'HOME',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cellar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cellar_member" (
    "id" TEXT NOT NULL,
    "cellarId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "CellarRole" NOT NULL DEFAULT 'EDITOR',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cellar_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cellar_invite" (
    "id" TEXT NOT NULL,
    "cellarId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "role" "CellarRole" NOT NULL DEFAULT 'EDITOR',
    "createdById" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "acceptedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cellar_invite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cellar_ownerId_key" ON "cellar"("ownerId");

-- CreateIndex
CREATE INDEX "cellar_member_userId_idx" ON "cellar_member"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "cellar_member_cellarId_userId_key" ON "cellar_member"("cellarId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "cellar_invite_token_key" ON "cellar_invite"("token");

-- CreateIndex
CREATE INDEX "cellar_invite_cellarId_idx" ON "cellar_invite"("cellarId");

-- AddForeignKey
ALTER TABLE "cellar" ADD CONSTRAINT "cellar_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cellar_member" ADD CONSTRAINT "cellar_member_cellarId_fkey" FOREIGN KEY ("cellarId") REFERENCES "cellar"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cellar_member" ADD CONSTRAINT "cellar_member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cellar_invite" ADD CONSTRAINT "cellar_invite_cellarId_fkey" FOREIGN KEY ("cellarId") REFERENCES "cellar"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cellar_invite" ADD CONSTRAINT "cellar_invite_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
