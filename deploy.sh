#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

COMPOSE_PROD="docker compose -f docker-compose.prod.yml"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; }

check_prerequisites() {
    local missing=0
    for cmd in docker; do
        if ! command -v "$cmd" &>/dev/null; then
            error "$cmd is not installed"
            missing=1
        fi
    done
    if ! docker compose version &>/dev/null; then
        error "docker compose v2 is not available"
        missing=1
    fi
    if [ ! -f .env ]; then
        warn ".env file not found — copying from .env.example"
        cp .env.example .env
        warn "Edit .env with your configuration before deploying"
    fi
    return $missing
}

build_images() {
    info "Building production Docker images..."
    $COMPOSE_PROD build --parallel
    info "Images built successfully"
}

start_services() {
    info "Starting production stack..."
    $COMPOSE_PROD up -d
    info "Waiting for services to become healthy..."
    local max_wait=120
    local elapsed=0
    while [ $elapsed -lt $max_wait ]; do
        local unhealthy=$($COMPOSE_PROD ps --format json 2>/dev/null | grep -c '"running"' || true)
        if [ "$unhealthy" -eq 0 ]; then
            break
        fi
        sleep 5
        elapsed=$((elapsed + 5))
        echo -n "."
    done
    echo ""
    info "Services started"
    $COMPOSE_PROD ps
}

stop_services() {
    info "Stopping production stack..."
    $COMPOSE_PROD down --remove-orphans
    info "Services stopped"
}

show_status() {
    info "Service status:"
    $COMPOSE_PROD ps
    echo ""
    info "Health checks:"
    curl -sf http://localhost/health 2>/dev/null && echo " API: OK" || echo " API: NOT REACHABLE"
}

show_logs() {
    $COMPOSE_PROD logs --tail=50 -f
}

usage() {
    cat <<EOF
AgentiX Production Deployment

Usage: $(basename "$0") <command>

Commands:
  build    Build Docker images
  start    Start production stack
  stop     Stop production stack
  restart  Stop and start production stack
  status   Show service status
  logs     Follow service logs
  full     Build + start (full deployment)

Examples:
  ./deploy.sh full       # Full initial deployment
  ./deploy.sh restart    # Restart all services
  ./deploy.sh logs       # Tail logs

EOF
}

main() {
    local cmd="${1:-help}"

    case "$cmd" in
        build)
            check_prerequisites
            build_images
            ;;
        start)
            check_prerequisites
            start_services
            ;;
        stop)
            stop_services
            ;;
        restart)
            stop_services
            start_services
            ;;
        status)
            show_status
            ;;
        logs)
            show_logs
            ;;
        full)
            check_prerequisites
            build_images
            start_services
            show_status
            info "Deployment complete — http://localhost"
            ;;
        help|--help|-h)
            usage
            ;;
        *)
            error "Unknown command: $cmd"
            usage
            exit 1
            ;;
    esac
}

main "$@"
