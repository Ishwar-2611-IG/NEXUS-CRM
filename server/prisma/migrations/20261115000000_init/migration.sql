CREATE TYPE "Role" AS ENUM ('ADMIN', 'MANAGER', 'SALES_REP');
CREATE TYPE "RecordStatus" AS ENUM ('ACTIVE', 'DISABLED');
CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED', 'CONVERTED');
CREATE TYPE "LeadSource" AS ENUM ('WEBSITE', 'REFERRAL', 'LINKEDIN', 'CAMPAIGN', 'OTHER');
CREATE TYPE "DealStage" AS ENUM ('QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST');
CREATE TYPE "TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED');
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "CompanySize" AS ENUM ('SIZE_1_10', 'SIZE_11_50', 'SIZE_51_200', 'SIZE_201_500', 'SIZE_501_PLUS', 'UNKNOWN');
CREATE TYPE "ActivityEntity" AS ENUM ('LEAD', 'CONTACT', 'COMPANY', 'DEAL', 'TASK');

CREATE TABLE "Organization" (
  "id" UUID NOT NULL, "name" VARCHAR(100) NOT NULL, "slug" VARCHAR(120) NOT NULL,
  "timezone" VARCHAR(80) NOT NULL DEFAULT 'Asia/Kolkata', "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "User" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "name" VARCHAR(80) NOT NULL, "email" VARCHAR(254) NOT NULL,
  "passwordHash" VARCHAR(255) NOT NULL, "role" "Role" NOT NULL DEFAULT 'SALES_REP',
  "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE', "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockUntil" TIMESTAMP(3), "lastLoginAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RefreshSession" (
  "id" UUID NOT NULL, "userId" UUID NOT NULL, "tokenHash" CHAR(64) NOT NULL, "familyId" UUID NOT NULL,
  "replacedByHash" CHAR(64), "expiresAt" TIMESTAMP(3) NOT NULL, "revokedAt" TIMESTAMP(3),
  "userAgent" VARCHAR(300), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RefreshSession_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Lead" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "firstName" VARCHAR(60) NOT NULL, "lastName" VARCHAR(60) NOT NULL,
  "email" VARCHAR(254), "phone" VARCHAR(30), "companyName" VARCHAR(120), "source" "LeadSource" NOT NULL DEFAULT 'OTHER',
  "status" "LeadStatus" NOT NULL DEFAULT 'NEW', "estimatedValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "assignedToId" UUID, "notes" VARCHAR(2000), "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Contact" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "firstName" VARCHAR(60) NOT NULL, "lastName" VARCHAR(60) NOT NULL,
  "email" VARCHAR(254), "phone" VARCHAR(30), "title" VARCHAR(100), "companyId" UUID, "ownerId" UUID,
  "deletedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Company" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "name" VARCHAR(120) NOT NULL, "website" VARCHAR(300),
  "industry" VARCHAR(100), "size" "CompanySize" NOT NULL DEFAULT 'UNKNOWN', "ownerId" UUID,
  "deletedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Deal" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "title" VARCHAR(160) NOT NULL, "companyId" UUID, "contactId" UUID,
  "amount" DECIMAL(14,2) NOT NULL, "currency" CHAR(3) NOT NULL DEFAULT 'INR', "stage" "DealStage" NOT NULL DEFAULT 'QUALIFICATION',
  "probability" INTEGER NOT NULL DEFAULT 10, "expectedCloseDate" TIMESTAMP(3), "ownerId" UUID NOT NULL,
  "lostReason" VARCHAR(500), "deletedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Task" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "title" VARCHAR(160) NOT NULL, "description" VARCHAR(2000),
  "status" "TaskStatus" NOT NULL DEFAULT 'TODO', "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
  "dueAt" TIMESTAMP(3), "assigneeId" UUID NOT NULL, "relatedType" "ActivityEntity", "relatedId" UUID, "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Activity" (
  "id" UUID NOT NULL, "orgId" UUID NOT NULL, "actorId" UUID NOT NULL, "action" VARCHAR(80) NOT NULL,
  "entityType" "ActivityEntity" NOT NULL, "entityId" UUID NOT NULL, "summary" VARCHAR(300) NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Activity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");
CREATE INDEX "Organization_status_idx" ON "Organization"("status");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_orgId_role_idx" ON "User"("orgId", "role");
CREATE INDEX "User_orgId_status_idx" ON "User"("orgId", "status");
CREATE UNIQUE INDEX "RefreshSession_tokenHash_key" ON "RefreshSession"("tokenHash");
CREATE INDEX "RefreshSession_userId_revokedAt_idx" ON "RefreshSession"("userId", "revokedAt");
CREATE INDEX "RefreshSession_familyId_idx" ON "RefreshSession"("familyId");
CREATE INDEX "RefreshSession_expiresAt_idx" ON "RefreshSession"("expiresAt");
CREATE INDEX "Lead_orgId_createdAt_idx" ON "Lead"("orgId", "createdAt");
CREATE INDEX "Lead_orgId_status_idx" ON "Lead"("orgId", "status");
CREATE INDEX "Lead_orgId_email_idx" ON "Lead"("orgId", "email");
CREATE INDEX "Lead_orgId_deletedAt_idx" ON "Lead"("orgId", "deletedAt");
CREATE INDEX "Contact_orgId_email_idx" ON "Contact"("orgId", "email");
CREATE INDEX "Contact_orgId_createdAt_idx" ON "Contact"("orgId", "createdAt");
CREATE INDEX "Contact_orgId_deletedAt_idx" ON "Contact"("orgId", "deletedAt");
CREATE INDEX "Company_orgId_name_idx" ON "Company"("orgId", "name");
CREATE INDEX "Company_orgId_deletedAt_idx" ON "Company"("orgId", "deletedAt");
CREATE INDEX "Deal_orgId_stage_createdAt_idx" ON "Deal"("orgId", "stage", "createdAt");
CREATE INDEX "Deal_orgId_ownerId_idx" ON "Deal"("orgId", "ownerId");
CREATE INDEX "Deal_orgId_deletedAt_idx" ON "Deal"("orgId", "deletedAt");
CREATE INDEX "Task_orgId_assigneeId_dueAt_idx" ON "Task"("orgId", "assigneeId", "dueAt");
CREATE INDEX "Task_orgId_status_idx" ON "Task"("orgId", "status");
CREATE INDEX "Task_orgId_deletedAt_idx" ON "Task"("orgId", "deletedAt");
CREATE INDEX "Activity_orgId_entityType_entityId_createdAt_idx" ON "Activity"("orgId", "entityType", "entityId", "createdAt");
CREATE INDEX "Activity_orgId_createdAt_idx" ON "Activity"("orgId", "createdAt");

ALTER TABLE "User" ADD CONSTRAINT "User_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RefreshSession" ADD CONSTRAINT "RefreshSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Company" ADD CONSTRAINT "Company_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Company" ADD CONSTRAINT "Company_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Task" ADD CONSTRAINT "Task_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Task" ADD CONSTRAINT "Task_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
