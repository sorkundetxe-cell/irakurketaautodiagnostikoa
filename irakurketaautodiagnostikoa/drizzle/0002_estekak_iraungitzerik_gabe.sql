-- Erabili gabeko gonbidapen-estekei iraungitze-data kendu (2100era luzatu). Ez da daturik ezabatzen.
UPDATE "invitations" SET "expires_at" = '2100-01-01T00:00:00Z' WHERE "used_at" IS NULL;
