# Live Wire Listing Studio

I built Live Wire Listing Studio for my antiques business to turn mixed batches of photos into reviewable eBay listings. It groups photos, drafts listings from available evidence, checks eBay’s category requirements, and verifies what went live after I approve publication.

**Production results:** Three batches produced 148 live eBay listings, all reconciled against approved records, with zero recorded final exceptions. [Read the production validation summary](docs/PRODUCTION_VALIDATION.md).

**My role:** I owned the workflow design, acceptance criteria, sandbox and production testing, and release decisions. I worked with Codex on implementation. Live testing showed that the interface made sellers step through eBay’s internal process, so I redesigned it around one visible next action while keeping the approval checks in place. [Read the product case study](docs/PRODUCT_CASE_STUDY.md).

## What it does

1. Groups related photos into proposed items and keeps thumbnails visible during review.
2. Records seller-confirmed facts separately from generated copy.
3. Drafts titles, descriptions, and item specifics from the available evidence.
4. Validates the eBay leaf category and retrieves allowed conditions and required item specifics.
5. Creates an unpublished offer, checks it against eBay’s records, and saves the exact version for approval.
6. Publishes after seller approval and verifies the resulting live listing against the approved record.

## Cost-aware AI design

Local code and eBay APIs handle deterministic work such as state, categories, policies, uploads, approval records, and reconciliation. The workflow uses a lower-cost model for routine drafts, escalates complex image sets for explicit review, and reuses prior results when inputs are unchanged. [Read the cost-control decisions](docs/COST_CONTROL_V1.md).

## Project documentation

- [Product case study](docs/PRODUCT_CASE_STUDY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Production validation](docs/PRODUCTION_VALIDATION.md)
- [Security and human review](docs/SECURITY_AND_HUMAN_REVIEW.md)
- [Decision evidence](docs/DECISION_EVIDENCE.md)
- [Portfolio talk track](docs/PORTFOLIO_TALK_TRACK.md)

## Technology and local development

TypeScript, React, Next.js-compatible routing, Vinext/Vite, Cloudflare Workers, D1 and R2, eBay OAuth and marketplace APIs, OpenAI Responses API, and IndexedDB.

Requires Node.js 22.13+ and npm.

```bash
npm install
npm run dev
npm test
```

The hosted eBay and OpenAI integrations use runtime credentials. The live application is a private, owner-operated tool. This public repository includes the code and an aggregate validation summary. Operational records and seller data are kept private.
