.PHONY: db-start db-wait db-migrate db-seed smoke ci-check

dev:
	pnpm dev

db-start:
	pnpm db:start

db-wait:
	pnpm db:wait

db-migrate:
	pnpm db:migrate

db-seed:
	pnpm db:seed

smoke:
	pnpm smoke

ci-check:
	pnpm prisma validate
	pnpm check
	pnpm build
	pnpm smoke
