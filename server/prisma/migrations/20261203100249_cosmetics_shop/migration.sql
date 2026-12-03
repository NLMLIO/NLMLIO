-- AlterTable
ALTER TABLE "User" ADD COLUMN     "coins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "equipped" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "OwnedCosmetic" (
    "userId" INTEGER NOT NULL,
    "itemId" VARCHAR(64) NOT NULL,

    CONSTRAINT "OwnedCosmetic_pkey" PRIMARY KEY ("userId","itemId")
);

-- AddForeignKey
ALTER TABLE "OwnedCosmetic" ADD CONSTRAINT "OwnedCosmetic_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
