DROP INDEX "rounds_match_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "rounds_match_number_idx" ON "rounds" USING btree ("match_id","number");