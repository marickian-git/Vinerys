-- CreateTable
CREATE TABLE "cellar_rack" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rows" INTEGER NOT NULL,
    "columns" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cellar_rack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rack_slot" (
    "id" TEXT NOT NULL,
    "rackId" TEXT NOT NULL,
    "row" INTEGER NOT NULL,
    "col" INTEGER NOT NULL,
    "wineId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rack_slot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cellar_rack_userId_idx" ON "cellar_rack"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "cellar_rack_userId_name_key" ON "cellar_rack"("userId", "name");

-- CreateIndex
CREATE INDEX "rack_slot_wineId_idx" ON "rack_slot"("wineId");

-- CreateIndex
CREATE UNIQUE INDEX "rack_slot_rackId_row_col_key" ON "rack_slot"("rackId", "row", "col");

-- AddForeignKey
ALTER TABLE "cellar_rack" ADD CONSTRAINT "cellar_rack_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rack_slot" ADD CONSTRAINT "rack_slot_rackId_fkey" FOREIGN KEY ("rackId") REFERENCES "cellar_rack"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rack_slot" ADD CONSTRAINT "rack_slot_wineId_fkey" FOREIGN KEY ("wineId") REFERENCES "Wine"("id") ON DELETE CASCADE ON UPDATE CASCADE;
