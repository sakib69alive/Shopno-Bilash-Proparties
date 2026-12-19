CREATE TABLE "SpeedSample" (
    "id" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "device" TEXT NOT NULL DEFAULT '',
    "connection" TEXT NOT NULL DEFAULT '',
    "lite" BOOLEAN NOT NULL DEFAULT false,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SpeedSample_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SpeedSample_occurredAt_idx" ON "SpeedSample"("occurredAt");
