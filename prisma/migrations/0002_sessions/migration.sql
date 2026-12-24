CREATE UNIQUE INDEX "User_role_email_key" ON "User"("role","email");
DROP INDEX "User_email_key";
CREATE TABLE "Session" (
 digest text PRIMARY KEY,
 "userId" uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "idToken" text NOT NULL,
 expires timestamp(3) NOT NULL,
 seen timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
