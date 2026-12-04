CREATE TABLE "EmailJob" (
 "id" TEXT NOT NULL,
 "to" TEXT NOT NULL,
 "subject" TEXT NOT NULL,
 "text" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "attempts" INTEGER NOT NULL DEFAULT 0,
 "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "EmailJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EmailJob_status_availableAt_idx" ON "EmailJob"("status", "availableAt");
