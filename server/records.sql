CREATE TABLE `records` (
	`period` text NOT NULL,
	`owner` text NOT NULL,
	`team` integer NOT NULL,
	`name` text NOT NULL,
	`score` integer NOT NULL,
	`saved` integer NOT NULL,
	PRIMARY KEY(`period`, `owner`, `team`)
);
--> statement-breakpoint
CREATE INDEX `ranking` ON `records` (`period`,`score`,`saved`);--> statement-breakpoint
CREATE INDEX `personal` ON `records` (`owner`,`period`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`team` integer NOT NULL,
	`seed` integer NOT NULL,
	`started` integer NOT NULL,
	`result` integer
);
--> statement-breakpoint
CREATE INDEX `expired` ON `sessions` (`started`);--> statement-breakpoint
CREATE INDEX `by_owner` ON `sessions` (`owner`,`started`);