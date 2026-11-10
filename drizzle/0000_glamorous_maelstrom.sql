CREATE TABLE `attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`session` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `catalog` (
	`id` integer PRIMARY KEY NOT NULL,
	`body` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`session` text NOT NULL,
	`body` text NOT NULL,
	`total` integer NOT NULL,
	`status` text NOT NULL,
	`payment_id` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
