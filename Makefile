PORT ?= 5173
URL  := http://localhost:$(PORT)
VITE := node_modules/.bin/vite
PID  := .dev-server.pid
LOG  := .dev-server.log

# True only if the saved process ID is still our Vite server, so an
# out-of-date PID file is harmless and "stop" never touches anything else.
RUNNING = [ -f $(PID) ] && ps -p "$$(cat $(PID))" -o command= | grep -q '$(VITE)'

# The agent dashboard, a personal tool kept outside this project.
DASH_DIR   := $(HOME)/src/Claude-Code-Agent-Monitor
DASH_PORT  := 4820
DASH_URL   := http://localhost:$(DASH_PORT)
DASH_LOG   := $(HOME)/.claude/agent-monitor.log
DASH_TOKEN := $(HOME)/.claude/agent-monitor-token
# The process listening on the dashboard's port, and true only if it runs from the dashboard's folder.
DASH_PID  = lsof -nP -tiTCP:$(DASH_PORT) -sTCP:LISTEN | head -n 1
DASH_OURS = p=$$($(DASH_PID)); [ -n "$$p" ] && lsof -a -p "$$p" -d cwd -Fn | grep -qx "n$$(cd "$(DASH_DIR)" && pwd -P)"

.DEFAULT_GOAL := help
.PHONY: help start stop test stats dashboard dashboard-stop dashboard-password

help:
	@echo "make start             start the app in the background"
	@echo "make stop              stop the app"
	@echo "make test              run the tests"
	@echo "make stats YEAR=2025   print your real stats (default: latest year)"
	@echo "make dashboard         start the agent dashboard in the background"
	@echo "make dashboard-stop    stop the agent dashboard"
	@echo "make dashboard-password  copy its password and show how to log in"

$(VITE):
	npm install

start: $(VITE)
	@if $(RUNNING); then echo "Already running. Stop it with: make stop"; exit 0; fi; \
	nohup $(VITE) --port $(PORT) --strictPort >> $(LOG) 2>&1 < /dev/null & \
	echo $$! > $(PID); \
	for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do \
	  sleep 0.5; \
	  $(RUNNING) || break; \
	  if curl -sf -o /dev/null $(URL); then echo "Running at $(URL)"; exit 0; fi; \
	done; \
	echo "Could not start (full log: $(LOG)):"; tail -n 20 $(LOG) | grep -i error | head -n 1; \
	echo "If the port is in use, try: make start PORT=5174"; exit 1

stop:
	@if $(RUNNING); then kill "$$(cat $(PID))" && echo "Stopped."; else echo "Not running."; fi

test: $(VITE)
	@npm test

stats: $(VITE)
	@npm run -s stats -- $(YEAR)

dashboard:
	@[ -d "$(DASH_DIR)" ] || { echo "Dashboard folder not found: $(DASH_DIR)"; exit 1; }; \
	if $(DASH_OURS); then echo "Already running at $(DASH_URL)"; exit 0; fi; \
	if [ -n "$$($(DASH_PID))" ]; then echo "Port $(DASH_PORT) is used by another program."; exit 1; fi; \
	[ -f "$(DASH_TOKEN)" ] || { echo "Password file not found: $(DASH_TOKEN)"; exit 1; }; \
	( umask 077; touch "$(DASH_LOG)" ) && chmod 600 "$(DASH_LOG)" || exit 1; \
	cd "$(DASH_DIR)" && CCAM_NO_AUTO_HOOKS=1 DASHBOARD_UPDATE_CHECK=0 DASHBOARD_TOKEN_FILE="$(DASH_TOKEN)" DASHBOARD_PORT=$(DASH_PORT) \
	  nohup npm start > "$(DASH_LOG)" 2>&1 < /dev/null & \
	for i in $$(seq 40); do \
	  sleep 0.5; \
	  if $(DASH_OURS) && curl -s -m 1 -o /dev/null $(DASH_URL); then echo "Running at $(DASH_URL)"; exit 0; fi; \
	done; \
	echo "Did not start. Last lines of $(DASH_LOG):"; tail -n 20 "$(DASH_LOG)"; exit 1

dashboard-stop:
	@[ -d "$(DASH_DIR)" ] || { echo "Dashboard folder not found: $(DASH_DIR)"; exit 1; }; \
	if $(DASH_OURS); then kill "$$p" && echo "Stopped."; \
	elif [ -n "$$p" ]; then echo "Port $(DASH_PORT) is used by another program. Left it running."; exit 1; \
	else echo "Not running."; fi

dashboard-password:
	@[ -f "$(DASH_TOKEN)" ] || { echo "Password file not found: $(DASH_TOKEN)"; exit 1; }; \
	tr -d '\n' < "$(DASH_TOKEN)" | pbcopy && echo "Password copied. To log in (once):" && \
	echo "1. Open $(DASH_URL)" && \
	echo "2. Open the browser console" && \
	echo "3. Run: localStorage.setItem('dashboard_token', prompt('Token'));location.reload()" && \
	echo "4. Paste the password in the box"
