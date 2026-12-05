# ==============================================================================
# ppt-speech 开发工作流
#
# 仓库包含两个子项目：
#   - ppt-speech-python/ 后端（Python 3.13 + FastAPI + Redis，包管理：uv）
#   - ppt-speech-nextjs/ 前端（Next.js 16 + TypeScript，包管理：pnpm）
#
# 常用命令：
#   make install   安装前后端依赖
#   make dev       同时启动前后端（Ctrl+C 结束）
#   make build     构建前后端产物
#   make test      运行前后端测试
#
# Shell 双模式自适应（SHELL_FLAVOR）：
#   - Windows 默认：优先 PowerShell 7（pwsh）；未安装时自动回退到
#     Windows PowerShell 5.1（powershell.exe，系统自带）。pwsh 探测只用
#     make 的 wildcard 查常见安装目录，不额外调用 sh/cmd。
#   - Linux/macOS 默认：优先 bash；未安装时自动回退到 sh
# 可用 PWSH_EXE / BASH_EXE 指定 shell 路径，例如：
#   make PWSH_EXE='D:/Tools/pwsh/pwsh.exe' dev
#   make BASH_EXE='/opt/homebrew/bin/bash' dev
# Windows 下想改用 Git Bash，可显式指定（避免命中 WSL 的 bash）：
#   make SHELL_FLAVOR=bash SHELL='C:/Program Files/Git/bin/bash.exe' .SHELLFLAGS=-c dev
#
# 注意：配方中的输出信息一律使用 ASCII，避免 Windows 控制台代码页导致
# 命令行参数编码错乱；中文仅出现在注释中。
# ==============================================================================

SHELL_FLAVOR ?= auto

ifeq ($(SHELL_FLAVOR),auto)
  ifeq ($(OS),Windows_NT)
    SHELL_FLAVOR := pwsh
  else
    SHELL_FLAVOR := bash
  endif
endif

ifeq ($(SHELL_FLAVOR),pwsh)
  # 优先 pwsh（PowerShell 7+），未安装时回退到系统自带的 Windows PowerShell 5.1。
  # 只用 make 的 wildcard 探测常见安装位置，不调用 sh/cmd 等任何 shell；
  # 装在自定义目录时用 PWSH_EXE 指定即可。
  PWSH_EXE ?= $(firstword $(wildcard \
    C:/Progra~1/PowerShell/*/pwsh.exe \
    $(LOCALAPPDATA)/Microsoft/WindowsApps/pwsh.exe \
    $(LOCALAPPDATA)/Microsoft/WinGet/Links/pwsh.exe))
  ifeq ($(strip $(PWSH_EXE)),)
    SHELL := powershell.exe
  else
    SHELL := $(strip $(PWSH_EXE))
  endif
  .SHELLFLAGS := -NoProfile -Command
  # PowerShell 删除不存在的路径会返回非零退出码，这里先判断再删除
  RM_RF = if (Test-Path '$(1)') { Remove-Item -Recurse -Force -Path '$(1)' }
  CLEAN_PYCACHE = Get-ChildItem -Path '$(BACKEND_DIR)/src','$(BACKEND_DIR)/tests' -Recurse -Directory -Filter '__pycache__' -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
else ifeq ($(SHELL_FLAVOR),bash)
  # 优先 bash；缺失时回退到 sh。探测同样只用 wildcard 查常见路径，不启动额外进程。
  BASH_EXE ?= $(firstword $(wildcard /bin/bash /usr/bin/bash /usr/local/bin/bash /opt/homebrew/bin/bash))
  ifeq ($(strip $(BASH_EXE)),)
    SHELL := sh
  else
    SHELL := $(strip $(BASH_EXE))
  endif
  .SHELLFLAGS := -c
  RM_RF = rm -rf '$(1)'
  CLEAN_PYCACHE = find '$(BACKEND_DIR)/src' '$(BACKEND_DIR)/tests' -type d -name __pycache__ -prune -exec rm -rf {} \;
else
  $(error SHELL_FLAVOR must be 'auto', 'pwsh' or 'bash')
endif

BACKEND_DIR  ?= ppt-speech-python
FRONTEND_DIR ?= ppt-speech-nextjs

BACKEND_HOST ?= 0.0.0.0
BACKEND_PORT ?= 8210
REDIS_HOST   ?= localhost
REDIS_PORT   ?= 6379
REDIS_DB     ?= 0

FRONTEND_PORT ?= 3210
API_BASE_URL  ?= http://127.0.0.1:$(BACKEND_PORT)

# UV 直接携带后端工作目录，所有 uv 调用都在 BACKEND_DIR 下执行。
# 与其他变量一致用 ?=，可被环境变量或命令行覆盖，但覆盖时要带上
# --directory，例如 make UV='/path/to/uv --directory ppt-speech-python' dev。
UV ?= uv --directory $(BACKEND_DIR)
# PNPM 直接携带前端工作目录，所有 pnpm 调用都在 FRONTEND_DIR 下执行。
# 与其他变量一致用 ?=，可被环境变量或命令行覆盖，但覆盖时要带上
# --dir，例如 make PNPM='/path/to/pnpm --dir ppt-speech-nextjs' dev。
PNPM ?= pnpm --dir $(FRONTEND_DIR)
# 开发依赖容器：dev-containers/docker-compose.yml 定义 Redis。
# REDIS_PORT 已 export，compose 会读取同名环境变量决定宿主机映射端口。
COMPOSE ?= docker compose
COMPOSE_FILE ?= dev-containers/docker-compose.yml
JOBS ?= 2

# 通过环境变量注入，Windows（pwsh）与 bash 下行为一致
export HOST := $(BACKEND_HOST)
export PORT := $(BACKEND_PORT)
export REDIS_HOST
export REDIS_PORT
export REDIS_DB
export NEXT_PUBLIC_API_BASE_URL := $(API_BASE_URL)

.DEFAULT_GOAL := help

.PHONY: help install install-backend install-frontend install-test dev dev-containers dev-backend dev-frontend \
        build build-backend build-frontend start start-backend start-frontend \
        test test-backend test-frontend test-frontend-watch test-frontend-integration \
        lint verify check-redis clean distclean

## ----------------------------------------------------------------------------
## Help
## ----------------------------------------------------------------------------
help:
	@echo 'ppt-speech dev workflow'
	@echo ''
	@echo 'Install:'
	@echo '  make install                    install backend + frontend deps'
	@echo '  make install-backend            backend deps (uv sync)'
	@echo '  make install-frontend           frontend deps (pnpm install)'
	@echo '  make install-test               backend test deps (uv sync --extra test)'
	@echo ''
	@echo 'Develop:'
	@echo '  make dev                        start backend and frontend together (starts Redis container first)'
	@echo '  make dev-containers             start dev dependency containers (docker compose up -d)'
	@echo '  make dev-backend                backend only (http://localhost:$(BACKEND_PORT))'
	@echo '  make dev-frontend               frontend only (http://localhost:$(FRONTEND_PORT))'
	@echo ''
	@echo 'Production:'
	@echo '  make build                      uv build + next build'
	@echo '  make start                      start backend and frontend production servers'
	@echo '  make start-backend              backend only'
	@echo '  make start-frontend             frontend only (run make build-frontend first)'
	@echo ''
	@echo 'Test and check:'
	@echo '  make test                       backend + frontend tests'
	@echo '  make test-backend               backend unittest + coverage'
	@echo '  make test-frontend              frontend unit tests (single run)'
	@echo '  make test-frontend-watch        frontend unit tests (watch mode)'
	@echo '  make test-frontend-integration  frontend integration tests (backend required)'
	@echo '  make lint                       frontend ESLint'
	@echo '  make verify                     lint + test'
	@echo '  make check-redis                check Redis connectivity'
	@echo ''
	@echo 'Clean:'
	@echo '  make clean                      remove build outputs and caches'
	@echo '  make distclean                  clean + remove node_modules and .venv'
	@echo ''
	@echo 'Shell:'
	@echo '  default: pwsh on Windows (falls back to Windows PowerShell 5.1), bash on Linux/macOS (falls back to sh)'
	@echo '  override: SHELL_FLAVOR=pwsh|bash (Windows + Git Bash: also set SHELL and .SHELLFLAGS=-c)'
	@echo ''
	@echo 'Overridable variables:'
	@echo '  make dev BACKEND_PORT=8080 API_BASE_URL=http://127.0.0.1:8080'
	@echo '  make dev REDIS_HOST=192.168.1.10 REDIS_PORT=6379'

## ----------------------------------------------------------------------------
## Install
## ----------------------------------------------------------------------------
install: install-backend install-frontend

install-backend:
	@echo '==> install backend deps (uv sync)'
	$(UV) sync

install-frontend:
	@echo '==> install frontend deps (pnpm install)'
	$(PNPM) install

install-test:
	@echo '==> install backend test deps (uv sync --extra test)'
	$(UV) sync --extra test

## ----------------------------------------------------------------------------
## Develop
## ----------------------------------------------------------------------------
dev:
	@echo '==> start backend :$(BACKEND_PORT) and frontend :$(FRONTEND_PORT) (Ctrl+C to stop)'
	@$(MAKE) --no-print-directory -j$(JOBS) dev-backend dev-frontend

dev-containers:
	@echo '==> start dev containers ($(COMPOSE_FILE))'
	$(COMPOSE) -f $(COMPOSE_FILE) up -d

dev-backend: dev-containers
	$(UV) run ppt-speech-server

dev-frontend:
	$(PNPM) dev --port $(FRONTEND_PORT)

## ----------------------------------------------------------------------------
## Build and production start
## ----------------------------------------------------------------------------
build: build-backend build-frontend

build-backend:
	@echo '==> build backend (uv build)'
	$(UV) build

build-frontend:
	@echo '==> build frontend (next build, API_BASE_URL=$(API_BASE_URL))'
	$(PNPM) build

start:
	@echo '==> start backend and frontend production servers (Ctrl+C to stop)'
	@$(MAKE) --no-print-directory -j$(JOBS) start-backend start-frontend

start-backend:
	$(UV) run ppt-speech-server

start-frontend:
	$(PNPM) start --port $(FRONTEND_PORT)

## ----------------------------------------------------------------------------
## Test and check
## ----------------------------------------------------------------------------
test: test-backend test-frontend

test-backend:
	@echo '==> backend tests (unittest + coverage)'
	$(UV) run --extra test coverage run -m unittest discover -s tests -v

test-frontend:
	@echo '==> frontend unit tests'
	$(PNPM) test:unit
	@echo '==> frontend e2e tests'
	$(PNPM) test:e2e

test-frontend-watch:
	$(PNPM) test

test-frontend-integration:
	@echo '==> frontend integration tests (backend must be running at $(API_BASE_URL))'
	$(PNPM) test:integration

lint:
	@echo '==> frontend ESLint'
	$(PNPM) lint

verify: lint test

check-redis:
	@$(UV) run python -c 'import socket, sys; s = socket.socket(); s.settimeout(3); rc = s.connect_ex(("$(REDIS_HOST)", $(REDIS_PORT))); print("Redis reachable: $(REDIS_HOST):$(REDIS_PORT)" if rc == 0 else "Redis unreachable: $(REDIS_HOST):$(REDIS_PORT)"); sys.exit(rc)'

## ----------------------------------------------------------------------------
## Clean
## ----------------------------------------------------------------------------
clean:
	@echo '==> clean build outputs and caches'
	$(call RM_RF,$(FRONTEND_DIR)/.next)
	$(call RM_RF,$(FRONTEND_DIR)/coverage)
	$(call RM_RF,$(BACKEND_DIR)/dist)
	$(call RM_RF,$(BACKEND_DIR)/.coverage)
	$(call RM_RF,$(BACKEND_DIR)/.pytest_cache)
	$(CLEAN_PYCACHE)

distclean: clean
	@echo '==> remove dependency directories'
	$(call RM_RF,$(FRONTEND_DIR)/node_modules)
	$(call RM_RF,$(BACKEND_DIR)/.venv)

## ----------------------------------------------------------------------------
## Skills
## ----------------------------------------------------------------------------
skills:
	 pnpm dlx skills experimental_install --agent universal  