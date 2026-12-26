-- AlterTable
ALTER TABLE "SurveyLink" ADD COLUMN     "accessCode" TEXT;

-- CreateTable
CREATE TABLE "ActivityMark" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "value" DOUBLE PRECISION,
    "absent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityMark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseFileEntry" (
    "id" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseFileEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ActivityMark_studentId_kind_slot_key" ON "ActivityMark"("studentId", "kind", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "CourseFileEntry_offeringId_kind_key_key" ON "CourseFileEntry"("offeringId", "kind", "key");

-- AddForeignKey
ALTER TABLE "ActivityMark" ADD CONSTRAINT "ActivityMark_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseFileEntry" ADD CONSTRAINT "CourseFileEntry_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "CourseOffering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
