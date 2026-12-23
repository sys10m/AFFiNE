-- CreateTable
CREATE TABLE "nextcloud_accounts" (
    "id" VARCHAR NOT NULL,
    "user_id" VARCHAR NOT NULL,
    "server_url" VARCHAR NOT NULL,
    "username" VARCHAR NOT NULL,
    "encrypted_app_password" TEXT NOT NULL,
    "root_folder" VARCHAR NOT NULL DEFAULT '/AFFiNE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "nextcloud_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "nextcloud_accounts_user_id_idx" ON "nextcloud_accounts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "nextcloud_accounts_user_id_server_url_username_key" ON "nextcloud_accounts"("user_id", "server_url", "username");

-- AddForeignKey
ALTER TABLE "nextcloud_accounts" ADD CONSTRAINT "nextcloud_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
