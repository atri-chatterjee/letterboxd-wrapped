PORT ?= 5173
URL  := http://localhost:$(PORT)
VITE := node_modules/.bin/vite
PID  := .dev-server.pid
LOG  := .dev-server.log

# True only if the saved process ID is still our Vite server, so an
# out-of-date PID file is harmless and "stop" never touches anything else.
RUNNING = [ -f $(PID) ] && ps -p "$$(cat $(PID))" -o command= | grep -q '$(VITE)'

.DEFAULT_GOAL := help
.PHONY: help start stop test stats

help:
	@echo "make start             start the app in the background"
	@echo "make stop              stop the app"
	@echo "make test              run the tests"
	@echo "make stats YEAR=2025   print your real stats (default: latest year)"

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
