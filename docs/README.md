# TikNP Documentation

Complete documentation for **TikNP** — a Nepal-first video social platform. This is the documentation index; every document below is the authoritative, consolidated source for its subject.

> Start at the [root README](../README.md) for setup and quick links. New here? Read [Project Overview](overview/PROJECT_OVERVIEW.md) → [System Architecture](architecture/SYSTEM_ARCHITECTURE.md) → [Development Setup](development/DEVELOPMENT_SETUP.md).

## How to use this documentation

- Each document is self-contained and cross-links related topics.
- **Status language is literal:** *planned* ≠ *implemented*; *implemented* ≠ *production-ready*; *sandbox* ≠ *production*; *code-reviewed* ≠ *runtime-verified*. Historical reports are preserved as dated evidence, not current truth.
- Items not yet proven are marked `UNKNOWN`, `NOT VERIFIED`, `NOT TESTED`, or `PENDING`.

---

## Overview
- [Project Overview](overview/PROJECT_OVERVIEW.md) — vision, personas, stack, current status.
- [Product Requirements](overview/PRODUCT_REQUIREMENTS.md) — functional/non-functional requirements, business rules, traceability.
- [Features & Modules](overview/FEATURES_AND_MODULES.md) — feature/module inventory and status matrix.
- [Roadmap](overview/ROADMAP.md) — phased plan (done vs planned).

## Architecture
- [System Architecture](architecture/SYSTEM_ARCHITECTURE.md) — monorepo topology, request flows.
- [Frontend Architecture](architecture/FRONTEND_ARCHITECTURE.md) — apps/user + apps/admin, routing, guards.
- [Backend Architecture](architecture/BACKEND_ARCHITECTURE.md) — NestJS modules, config, migrations.
- [Database Architecture](architecture/DATABASE_ARCHITECTURE.md) — schema, indexing, integrity, financial design.
- [API Architecture](architecture/API_ARCHITECTURE.md) — REST conventions and API domain index.
- [Security Architecture](architecture/SECURITY_ARCHITECTURE.md) — authN/authZ, boundaries, threat model.

## Development
- [Development Setup](development/DEVELOPMENT_SETUP.md) — prerequisites, install, run, build.
- [Environment Configuration](development/ENVIRONMENT_CONFIGURATION.md) — env var matrix, secrets policy.
- [Testing Guide](development/TESTING_GUIDE.md) — test commands, verify scripts, harness.
- [Troubleshooting](development/TROUBLESHOOTING.md) — common issues and fixes.

## Features
- [Authentication](features/AUTHENTICATION.md)
- [User Profiles](features/USER_PROFILES.md)
- [Video Posts & Feed](features/VIDEO_POSTS_AND_FEED.md)
- [Following & Discovery](features/FOLLOWING_AND_DISCOVERY.md)
- [Messaging & Notifications](features/MESSAGING_AND_NOTIFICATIONS.md)
- [Wallet & Payments](features/WALLET_AND_PAYMENTS.md)
- [Gifts & Creator Earnings](features/GIFTS_AND_CREATOR_EARNINGS.md)
- [Admin & Moderation](features/ADMIN_AND_MODERATION.md)

## LIVE
- [LIVE Overview](live/LIVE_OVERVIEW.md)
- [LIVE Architecture](live/LIVE_ARCHITECTURE.md)
- [LIVE Backend](live/LIVE_BACKEND.md)
- [LIVE Frontend](live/LIVE_FRONTEND.md)
- [LIVE WebRTC & MediaMTX](live/LIVE_WEBRTC_AND_MEDIAMTX.md)
- [LIVE Recovery & Reliability](live/LIVE_RECOVERY_AND_RELIABILITY.md)
- [LIVE Security](live/LIVE_SECURITY.md)
- [LIVE Testing & Verification](live/LIVE_TESTING_AND_VERIFICATION.md)
- [LIVE Remaining Gaps](live/LIVE_REMAINING_GAPS.md)

## Infrastructure
- [Docker & Local Infrastructure](infrastructure/DOCKER_AND_LOCAL_INFRASTRUCTURE.md)
- [Storage & Media Processing](infrastructure/STORAGE_AND_MEDIA_PROCESSING.md)
- [Deployment Guide](infrastructure/DEPLOYMENT_GUIDE.md)
- [Monitoring & Observability](infrastructure/MONITORING_AND_OBSERVABILITY.md)
- [Scalability & Capacity](infrastructure/SCALABILITY_AND_CAPACITY.md)

## Business
- [Monetization Policy](business/MONETIZATION_POLICY.md)
- [Coin & Wallet Policy](business/COIN_AND_WALLET_POLICY.md)
- [Creator Revenue Policy](business/CREATOR_REVENUE_POLICY.md)

## Quality
- [Security Audit](quality/SECURITY_AUDIT.md)
- [Quality Status](quality/QUALITY_STATUS.md)
- [Known Issues](quality/KNOWN_ISSUES.md)

## Design
- [Design System](design/DESIGN_SYSTEM.md)
- [Design Audit](design/DESIGN_AUDIT.md)
- [Page Design Specs](design/PAGE_DESIGN_SPECS.md)
- [Design History](design/DESIGN_HISTORY.md)

## History
- [Architecture Decisions](history/ARCHITECTURE_DECISIONS.md) — ADRs and open decisions.
- [Implementation History](history/IMPLEMENTATION_HISTORY.md) — dated build timeline.
- [Historical Verification Records](history/HISTORICAL_VERIFICATION_RECORDS.md) — evidence filenames, dates, outcomes.

## Documentation audit
- [Markdown Inventory](documentation-audit/MARKDOWN_INVENTORY.md) — Phase 1/2 audit of all 502 project Markdown files.
- [Proposed Structure & Merge Plan](documentation-audit/PROPOSED_STRUCTURE_AND_MERGE_PLAN.md) — Phase 3 plan (approved).
- [Documentation Cleanup Final Report](documentation-audit/DOCUMENTATION_CLEANUP_FINAL_REPORT.md) — Phase 7 report.