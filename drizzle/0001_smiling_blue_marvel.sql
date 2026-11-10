CREATE TABLE `inventory` (
	`sku` text PRIMARY KEY NOT NULL,
	`stock` integer NOT NULL,
	`held` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `hold_expires_at` text;--> statement-breakpoint
ALTER TABLE `orders` ADD `stock_committed` integer DEFAULT 0 NOT NULL;