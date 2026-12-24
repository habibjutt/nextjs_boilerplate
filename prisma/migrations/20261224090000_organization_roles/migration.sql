-- Organization roles are now owner, editor and viewer (before: owner, admin and member)
ALTER TABLE "OrganizationMember" ALTER COLUMN "role" SET DEFAULT 'viewer';
ALTER TABLE "OrganizationInvitation" ALTER COLUMN "role" SET DEFAULT 'viewer';

UPDATE "OrganizationMember" SET "role" = 'viewer' WHERE "role" = 'member';
UPDATE "OrganizationMember" SET "role" = 'editor' WHERE "role" = 'admin';
UPDATE "OrganizationInvitation" SET "role" = 'viewer' WHERE "role" = 'member';
UPDATE "OrganizationInvitation" SET "role" = 'editor' WHERE "role" = 'admin';
