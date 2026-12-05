DIST    := dist
ENTRIES := src/background.ts src/content.ts src/popup/popup.ts src/options/options.ts
ESBUILD := node_modules/.bin/esbuild $(ENTRIES) --bundle --format=iife --target=es2022 --outbase=src --outdir=$(DIST)

.PHONY: build watch check test clean

build: node_modules
	rm -rf $(DIST)
	$(ESBUILD)
	cd src && find . -type f ! -name '*.ts' -exec cp --parents {} ../$(DIST) \;

watch: build
	$(ESBUILD) --watch

check: node_modules
	node_modules/.bin/tsc

test: node_modules
	node_modules/.bin/vitest run

clean:
	rm -rf $(DIST)

node_modules: package.json
	npm install
	touch node_modules
