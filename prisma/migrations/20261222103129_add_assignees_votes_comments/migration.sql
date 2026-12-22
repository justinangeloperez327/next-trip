-- AlterTable
ALTER TABLE "TripItem" ADD COLUMN     "assigneeId" TEXT;

-- CreateTable
CREATE TABLE "StopVote" (
    "activityId" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "up" BOOLEAN NOT NULL,

    CONSTRAINT "StopVote_pkey" PRIMARY KEY ("activityId","userId")
);

-- CreateTable
CREATE TABLE "StopComment" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StopComment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StopVote_tripId_idx" ON "StopVote"("tripId");

-- CreateIndex
CREATE INDEX "StopVote_userId_idx" ON "StopVote"("userId");

-- CreateIndex
CREATE INDEX "StopComment_tripId_createdAt_idx" ON "StopComment"("tripId", "createdAt");

-- CreateIndex
CREATE INDEX "StopComment_userId_idx" ON "StopComment"("userId");

-- CreateIndex
CREATE INDEX "TripItem_assigneeId_idx" ON "TripItem"("assigneeId");

-- AddForeignKey
ALTER TABLE "TripItem" ADD CONSTRAINT "TripItem_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StopVote" ADD CONSTRAINT "StopVote_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StopVote" ADD CONSTRAINT "StopVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StopComment" ADD CONSTRAINT "StopComment_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StopComment" ADD CONSTRAINT "StopComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
