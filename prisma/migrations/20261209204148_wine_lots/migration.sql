-- CreateTable
CREATE TABLE "wine_lot" (
    "id" TEXT NOT NULL,
    "wineId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "initialQuantity" INTEGER NOT NULL,
    "purchaseDate" TIMESTAMP(3),
    "purchasePrice" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "source" TEXT,
    "cellarLocation" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wine_lot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wine_lot_wineId_idx" ON "wine_lot"("wineId");

-- CreateIndex
CREATE INDEX "wine_lot_userId_idx" ON "wine_lot"("userId");

-- AddForeignKey
ALTER TABLE "wine_lot" ADD CONSTRAINT "wine_lot_wineId_fkey" FOREIGN KEY ("wineId") REFERENCES "Wine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wine_lot" ADD CONSTRAINT "wine_lot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill (#30, D14): fiecare vin existent primește un lot cu sticlele și datele de cumpărare de pe fișă.
-- Aditiv: Wine nu se modifică. Aceeași regulă ca reconcileLots (utils/lots.js): vinurile fără sticle,
-- preț sau dată de cumpărare nu primesc un lot gol.
INSERT INTO "wine_lot" ("id", "wineId", "userId", "quantity", "initialQuantity", "purchaseDate", "purchasePrice", "currency", "cellarLocation", "createdAt", "updatedAt")
SELECT 'lot_' || w."id", w."id", w."userId", GREATEST(w."quantity", 0), GREATEST(w."quantity", 0), w."purchaseDate", w."purchasePrice", w."currency", w."cellarLocation", w."createdAt", CURRENT_TIMESTAMP
FROM "Wine" w
WHERE w."quantity" > 0 OR w."purchasePrice" IS NOT NULL OR w."purchaseDate" IS NOT NULL;
