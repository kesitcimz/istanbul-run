CREATE TABLE `shootouts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`team` integer NOT NULL,
	`seed` integer NOT NULL,
	`started` integer NOT NULL,
	`result` integer,
	`opponent` text
);
--> statement-breakpoint
CREATE INDEX `shootouts_started` ON `shootouts` (`started`);--> statement-breakpoint
CREATE INDEX `shootouts_owner` ON `shootouts` (`owner`,`started`);--> statement-breakpoint
CREATE TABLE `verified_players` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL
);
