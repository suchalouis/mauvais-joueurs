ALTER TABLE "players" ADD COLUMN "guest_token_hash" text;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_guest_token_hash_unique" UNIQUE("guest_token_hash");