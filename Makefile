.PHONY: setup install dev docker-init docker-start docker-stop up down doctor check build test lint typecheck clean

NODE_VERSION := 22
PNPM_VERSION := 9.15.9
COMPOSE_DEV  := docker compose -f docker-compose.dev.yml
COMPOSE_PROD := docker compose -f docker-compose.prod.yml

setup: ## First-time setup: install Node, pnpm, and dependencies
	@echo "=== AgentiX Setup ==="
	@command -v node >/dev/null 2>&1 || (echo "ERROR: Node.js $(NODE_VERSION)+ required" && exit 1)
	@node -v | grep -q "^v$(NODE_VERSION)\." || echo "WARNING: Node $(NODE_VERSION) recommended (found $$(node -v))"
	@command -v pnpm >/dev/null 2>&1 || (echo "Installing pnpm..." && corepack enable && corepack prepare pnpm@$(PNPM_VERSION) --activate)
	@echo "Installing dependencies..."
	pnpm install --frozen-lockfile
	@echo "Setup complete. Run 'make dev' to start."

install: ## Install/reinstall dependencies
	pnpm install

dev: ## Start API in dev mode with hot-reload (local)
	cd apps/api && npx tsx src/index.ts

docker-init: ## Build Docker images for the first time
	@echo "Building Docker images..."
	$(COMPOSE_DEV) build
	@echo "Docker images built."

docker-start: ## Start all services via Docker (dev)
	$(COMPOSE_DEV) up -d
	@echo "Dev stack started: http://localhost:3001"

docker-stop: ## Stop all Docker services (dev)
	$(COMPOSE_DEV) down

up: ## Start production stack
	$(COMPOSE_PROD) up -d --build
	@echo "Production stack started: http://localhost (nginx -> api:3001)"

down: ## Stop production stack
	$(COMPOSE_PROD) down

build: ## Build all packages
	pnpm run build

test: ## Run all tests
	pnpm run test

lint: ## Run linter
	pnpm run lint

typecheck: ## Run type checking
	pnpm run typecheck

clean: ## Clean build artifacts
	pnpm run clean

doctor: ## Check system requirements and service health
	@echo "=== AgentiX Doctor ==="
	@echo ""
	@echo "--- Node.js ---"
	@node -v 2>/dev/null || echo "NOT FOUND"
	@echo "--- pnpm ---"
	@pnpm -v 2>/dev/null || echo "NOT FOUND"
	@echo "--- Docker ---"
	@docker -v 2>/dev/null || echo "NOT FOUND"
	@echo "--- Docker Compose ---"
	@docker compose version 2>/dev/null || echo "NOT FOUND"
	@echo ""
	@echo "--- Running Services ---"
	@docker ps --filter "name=agentix" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || echo "Docker not running"
	@echo ""
	@echo "--- API Health ---"
	@curl -sf http://localhost:3001/health 2>/dev/null && echo "" || echo "API not reachable on :3001"
	@echo "--- ECM Simulation Health ---"
	@curl -sf http://localhost:8765/health 2>/dev/null && echo "" || echo "ECM Simulation not reachable on :8765"
	@echo ""
	@echo "--- Environment ---"
	@test -f .env && echo ".env: FOUND" || echo ".env: MISSING (copy .env.example)"
	@test -f config.yaml && echo "config.yaml: FOUND" || echo "config.yaml: MISSING"

check: doctor ## Alias for doctor
