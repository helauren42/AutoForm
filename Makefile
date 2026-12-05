DIST    := dist
VERSION := $(shell node -p "require('./src/manifest.json').version")
ZIP     := web-ext-artifacts/autoform-$(VERSION).zip
ENTRIES := src/background.ts src/content.ts src/popup/popup.ts src/options/options.ts
ESBUILD := node_modules/.bin/esbuild $(ENTRIES) --bundle --format=iife --target=es2022 --outbase=src --outdir=$(DIST)

.PHONY: build watch check test zip clean

build: node_modules
	rm -rf $(DIST)
	$(ESBUILD)
	cd src && find . -type f ! -name '*.ts' ! -name '*.svg' -exec cp --parents {} ../$(DIST) \;

watch: build
	$(ESBUILD) --watch

check: node_modules
	node_modules/.bin/tsc

test: node_modules
	node_modules/.bin/vitest run

zip: check test build
	mkdir -p $(dir $(ZIP))
	rm -f $(ZIP)
	cd $(DIST) && zip -qr ../$(ZIP) .
	@echo "Created $(ZIP)"

clean:
	rm -rf $(DIST)

node_modules: package.json
	npm install
	touch node_modules
