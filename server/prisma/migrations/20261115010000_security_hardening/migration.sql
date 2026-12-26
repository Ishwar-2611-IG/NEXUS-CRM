-- Account lifecycle and refresh concurrency fields.
CREATE TYPE "AccountTokenPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);
-- Existing accounts predate the verification flow; do not lock them out on upgrade.
UPDATE "User" SET "emailVerifiedAt" = "createdAt" WHERE "emailVerifiedAt" IS NULL;
ALTER TABLE "RefreshSession" ADD COLUMN "replacedByEncryptedToken" TEXT;
ALTER TABLE "RefreshSession" ADD COLUMN "graceUntil" TIMESTAMP(3);
CREATE TABLE "AccountToken" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "tokenHash" CHAR(64) NOT NULL,
  "purpose" "AccountTokenPurpose" NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountToken_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AccountToken_tokenHash_key" ON "AccountToken"("tokenHash");
CREATE INDEX "AccountToken_userId_purpose_consumedAt_idx" ON "AccountToken"("userId", "purpose", "consumedAt");
CREATE INDEX "AccountToken_expiresAt_idx" ON "AccountToken"("expiresAt");
ALTER TABLE "AccountToken" ADD CONSTRAINT "AccountToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Database-enforced tenant relationship integrity. This protects against bypasses
-- of service-layer checks, bulk writes, background jobs and future API regressions.
CREATE OR REPLACE FUNCTION nexus_assert_same_org() RETURNS trigger AS $$
DECLARE related_org UUID;
BEGIN
  IF TG_TABLE_NAME = 'Lead' THEN
    IF NEW."assignedToId" IS NOT NULL THEN
      SELECT "orgId" INTO related_org FROM "User" WHERE id = NEW."assignedToId";
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Lead assignee must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'Contact' THEN
    IF NEW."companyId" IS NOT NULL THEN
      SELECT "orgId" INTO related_org FROM "Company" WHERE id = NEW."companyId";
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Contact company must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
    IF NEW."ownerId" IS NOT NULL THEN
      SELECT "orgId" INTO related_org FROM "User" WHERE id = NEW."ownerId";
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Contact owner must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'Company' THEN
    IF NEW."ownerId" IS NOT NULL THEN
      SELECT "orgId" INTO related_org FROM "User" WHERE id = NEW."ownerId";
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Company owner must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'Deal' THEN
    IF NEW."companyId" IS NOT NULL THEN
      SELECT "orgId" INTO related_org FROM "Company" WHERE id = NEW."companyId";
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Deal company must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
    IF NEW."contactId" IS NOT NULL THEN
      SELECT "orgId" INTO related_org FROM "Contact" WHERE id = NEW."contactId";
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Deal contact must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
    SELECT "orgId" INTO related_org FROM "User" WHERE id = NEW."ownerId";
    IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Deal owner must belong to the same organization' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME = 'Task' THEN
    SELECT "orgId" INTO related_org FROM "User" WHERE id = NEW."assigneeId";
    IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Task assignee must belong to the same organization' USING ERRCODE='23514'; END IF;
    IF NEW."relatedId" IS NOT NULL THEN
      CASE NEW."relatedType"
        WHEN 'LEAD' THEN SELECT "orgId" INTO related_org FROM "Lead" WHERE id=NEW."relatedId";
        WHEN 'CONTACT' THEN SELECT "orgId" INTO related_org FROM "Contact" WHERE id=NEW."relatedId";
        WHEN 'COMPANY' THEN SELECT "orgId" INTO related_org FROM "Company" WHERE id=NEW."relatedId";
        WHEN 'DEAL' THEN SELECT "orgId" INTO related_org FROM "Deal" WHERE id=NEW."relatedId";
        ELSE related_org := NULL;
      END CASE;
      IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Task relation must belong to the same organization' USING ERRCODE='23514'; END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'Activity' THEN
    SELECT "orgId" INTO related_org FROM "User" WHERE id = NEW."actorId";
    IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Activity actor must belong to the same organization' USING ERRCODE='23514'; END IF;
    CASE NEW."entityType"
      WHEN 'LEAD' THEN SELECT "orgId" INTO related_org FROM "Lead" WHERE id=NEW."entityId";
      WHEN 'CONTACT' THEN SELECT "orgId" INTO related_org FROM "Contact" WHERE id=NEW."entityId";
      WHEN 'COMPANY' THEN SELECT "orgId" INTO related_org FROM "Company" WHERE id=NEW."entityId";
      WHEN 'DEAL' THEN SELECT "orgId" INTO related_org FROM "Deal" WHERE id=NEW."entityId";
      WHEN 'TASK' THEN SELECT "orgId" INTO related_org FROM "Task" WHERE id=NEW."entityId";
    END CASE;
    IF related_org IS DISTINCT FROM NEW."orgId" THEN RAISE EXCEPTION 'Activity entity must belong to the same organization' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "Lead_same_org_guard" BEFORE INSERT OR UPDATE ON "Lead" FOR EACH ROW EXECUTE FUNCTION nexus_assert_same_org();
CREATE TRIGGER "Contact_same_org_guard" BEFORE INSERT OR UPDATE ON "Contact" FOR EACH ROW EXECUTE FUNCTION nexus_assert_same_org();
CREATE TRIGGER "Company_same_org_guard" BEFORE INSERT OR UPDATE ON "Company" FOR EACH ROW EXECUTE FUNCTION nexus_assert_same_org();
CREATE TRIGGER "Deal_same_org_guard" BEFORE INSERT OR UPDATE ON "Deal" FOR EACH ROW EXECUTE FUNCTION nexus_assert_same_org();
CREATE TRIGGER "Task_same_org_guard" BEFORE INSERT OR UPDATE ON "Task" FOR EACH ROW EXECUTE FUNCTION nexus_assert_same_org();
CREATE TRIGGER "Activity_same_org_guard" BEFORE INSERT OR UPDATE ON "Activity" FOR EACH ROW EXECUTE FUNCTION nexus_assert_same_org();


-- Tenant ownership is immutable through ordinary row updates. A controlled
-- migration/administrative transfer procedure would be required for a transfer.
CREATE OR REPLACE FUNCTION nexus_prevent_tenant_move() RETURNS trigger AS $$
BEGIN
  IF OLD."orgId" IS DISTINCT FROM NEW."orgId" THEN
    RAISE EXCEPTION 'Tenant ownership cannot be changed after record creation' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "User_tenant_immutable" BEFORE UPDATE OF "orgId" ON "User" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
CREATE TRIGGER "Lead_tenant_immutable" BEFORE UPDATE OF "orgId" ON "Lead" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
CREATE TRIGGER "Contact_tenant_immutable" BEFORE UPDATE OF "orgId" ON "Contact" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
CREATE TRIGGER "Company_tenant_immutable" BEFORE UPDATE OF "orgId" ON "Company" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
CREATE TRIGGER "Deal_tenant_immutable" BEFORE UPDATE OF "orgId" ON "Deal" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
CREATE TRIGGER "Task_tenant_immutable" BEFORE UPDATE OF "orgId" ON "Task" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
CREATE TRIGGER "Activity_tenant_immutable" BEFORE UPDATE OF "orgId" ON "Activity" FOR EACH ROW EXECUTE FUNCTION nexus_prevent_tenant_move();
