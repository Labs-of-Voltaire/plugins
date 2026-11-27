# Voltaire Labs plugins

Plugins for individual Voltaire Labs products. Each product keeps its own name, logo, website, accounts and permissions.

| Product | What it does | Setup |
| --- | --- | --- |
| **Oxbridge Tutors · 1.3.0** | Browse visual tutor profiles, keep a shortlist, manage messages and requests, or prepare your own tutor page. | [Choose ChatGPT, Claude or the website](https://www.oxbridge-tutors.com/assistants) |

The publisher is **Voltaire Labs**. The product is **Oxbridge Tutors**. Customer-facing pages, sign-in and support stay on the product's own domain.

## Installation

Most parents and tutors should start with the product's setup page above. The hosted connection requires no local server or API key. Tutor search works without an Oxbridge account. Supported hosts display visual cards, fuller profiles and saved tutors; fullscreen follows host capability. Private tutor editing requires a personal connection and an exact review before publication, completed in a supported app or the secure website flow. Opening a profile or preview does not contact anyone.

This repository is also a Git marketplace for supported developer clients:

```sh
# Claude Code
claude plugin marketplace add Labs-of-Voltaire/plugins
claude plugin install oxbridge-tutors@voltaire-labs-plugins

# Codex: register the catalogue, then install through a supported plugin surface
codex plugin marketplace add Labs-of-Voltaire/plugins
```

Client and workspace capabilities vary. A Git marketplace is distinct from a public ChatGPT or Claude directory listing. The platform listings are not yet published; see [publishing status](publishing/oxbridge-tutors.json). OpenAI individual verification is approved and the product project exists. The uploaded **1.2.0** portal draft remains not submitted; its recorded domain/tool/metadata/skill checks and privately delivered reviewer access are historical evidence for that draft. The **1.3.0** archives are prepared and locally validated, but have not been uploaded or scanned in the portal. No fresh portal scan, review submission or directory approval is claimed. Final verified-publisher selection, the current package upload and checks, reviewer-access confirmation, walkthrough and policy attestations remain, alongside the intended Claude publishing organisation and its review steps. No verified business identity is claimed.

## Release tooling

Use Node22 or later and the system `zip`/`unzip` commands.

```sh
npm ci --ignore-scripts
npm test
npm run validate
node tools/plugins.mjs build oxbridge-tutors openai
node tools/plugins.mjs build oxbridge-tutors portable
```

The catalogue supplies each product's identity, version, domain and explicit file list. Validation keeps product branding separate from publisher metadata, checks the pinned official schemas and rejects credentials, execution hooks, unsafe paths and unexpected transport settings. The OpenAI mixed-auth extension is checked explicitly; its disagreement with the generic MCP schema is recorded rather than presented as a successful platform scan.

Release archives and validation reports are generated under ignored `artifacts/`. GitHub Actions runs the checks and builds archives for every registered product. Each product's version and directory approval remain independent.

## Updating a product

The product application owns its plugin instructions and metadata. Import a reviewed public export into this catalogue:

```sh
node tools/sync-product.mjs oxbridge-tutors /path/to/product/integrations/oxbridge-tutors
```

This copies only the declared public files and supported client compatibility manifests. It validates the staged result before replacing that product's folder and never pushes or submits to a platform. Update the version in `catalog.json` to match a deliberate product release, review the diff, then run the checks and build both archives.

Application repositories, customer records, deployment variables and reviewer credentials stay outside this repository. See [adding another product](docs/ADDING-A-PRODUCT.md) for the same process applied to another brand.
