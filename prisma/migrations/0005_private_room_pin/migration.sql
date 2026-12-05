-- Shared PrivateRoom PIN and persistent failed-attempt tracking
CREATE TABLE "PrivateRoomPin" (
  "id" TEXT NOT NULL DEFAULT 'global',
  "pinHash" TEXT NOT NULL,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PrivateRoomPin_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PrivateRoomPinAttempt" (
  "ipHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "windowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedUntil" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PrivateRoomPinAttempt_pkey" PRIMARY KEY ("ipHash")
);

-- Keep these tables inaccessible through Supabase's exposed Data API.
ALTER TABLE "PrivateRoomPin" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PrivateRoomPinAttempt" ENABLE ROW LEVEL SECURITY;
