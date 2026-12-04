# Timeboxed delivery plan (proposed)

Employer deadline 4 Dec 2026 09:30 Warsaw, 24 hours since invitation. No implied extension. Suggested focused work budget ~3–4 hours (candidate chooses based on real time): 20 min kickoff/decisions; 60 min working upload->model->result; 45 min security/schema/tests; 35 min UI and browser; 35 min actual deployment and smoke; 25 min README, AI_LOG and submission. Reserve deployment time, not optional scope. If infrastructure blocks, surface exact blocker early; do not present local mock as working public demo.

Checkpoint 1: candidate confirms actual remaining time, current host/provider availability, free limits/budget, preferred privacy/coverage, and repository name. No external provisioning until separately authorized.
Checkpoint 2: runnable local slice, real parser and strict schema tests, review diff. Candidate tests Polish UI, provides real feedback. Fix root causes and add regression tests.
Checkpoint 3: approved real-model evals, quota, security, latency and actual build. Review via release-security. Candidate can explain data flow, schema validation, retry, CORS limits, worker path and cost.
Checkpoint 4: candidate approves public repo/deployment. Actual backend and Pages deployment, new visitor smoke, real independent PDF upload, JSON export. Verify public repo clean including history and no attachments. Record actual deployment URL and results. Establish 14-day monitoring/revocation plan; don't promise future checks without mechanism.
Checkpoint 5: finalize README with screenshot and limitations, AI_LOG 3–5 actual prompts and honest issues. Submit original form manually, confirm no need to login to demo/repo. Keep code, documentation and tests consistent; no fake completion.

Recommended logical commits if authorized: docs: define scope and agent workflow; feat: parse PDFs and validate analysis; feat: protect AI proxy and quotas; feat: Polish result UI and export; test: verify schema, API and browser; ci: deploy Pages; docs: finalize actual evidence. Actual sequence may differ; no empty/artificial commits.
