# Pain points and opportunity costs

No real clinical workload, timing, incident, or patient outcome data exists in the repository. Frequencies and severity below are prioritization hypotheses.

## Pain inventory

| Pain | Frequency hypothesis | Potential severity | Consequence chain | Evidence/gap |
|---|---|---:|---|---|
| Control flow hidden in application code | Every architecture change | High | unclear policy → missed gate → difficult assurance | BPMN alternative is present |
| Draft omission/hallucination | Variable per model/input | Critical | inaccurate message → reviewer miss → patient harm/confusion | Evals exist; clinical effectiveness unvalidated |
| Translation meaning shift | Multilingual cases | Critical | altered instruction → misunderstanding → unsafe action | Translation exists; no validated review path shown |
| Reviewer context switching | Every human task | High | source gathering → delay/fatigue → lower review quality | CLI shows several fields; integrated UX not evaluated |
| Unbounded retries | Every repeated failure absent bounds | Medium/High | cost + delay + queue congestion | Repository models bounded regeneration intent |
| Incomplete PHI/data-flow evidence | Every external call | High | audit reconstruction → policy uncertainty → deployment block | Audit steps exist; completeness/security unvalidated |
| Ruleset incompleteness | Each unsupported medication pair | Critical | no warning → false reassurance | JSON rules are demonstrative, not comprehensive |
| Case stuck/failure recovery | Operational exceptions | High | delayed communication → manual workaround → control bypass | Metrics exist; operator recovery UX is not shown |

## Opportunity-cost formulas and proxies

- **Manual drafting cost per case**
  `authoring minutes + editing minutes + reviewer minutes`
- **Governed automation labor delta**
  `manual drafting cost − (exception-handling minutes + reviewer minutes + platform operating minutes per case)`
- **Review evidence-gathering cost**
  `systems opened × context-switch penalty + source-comparison minutes`
- **Delay cost**
  `cases × hours from visit completion to approved delivery`
- **Retry cost**
  `model attempts × per-attempt token/service cost + added queue minutes`
- **Audit reconstruction cost**
  `staff hours to identify data, processor, purpose, result, and approver after the fact`
- **Control escape rate**
  `communications sent without all required gate evidence / communications sent`
- **Quality escape proxy**
  `post-approval defects found / approved communications`

Actual costs and acceptable thresholds require organizational evidence.

## Risks of inaction

- The demo may be copied as if production ready because its governance language sounds complete.
- Reviewer UX may remain a console/process concern rather than a clinical workflow.
- Audit records may be assumed accurate without tamper, retention, access, and reconciliation controls.
- Aggregate quality metrics may hide high-severity edge cases.
- Model-provider or email outages may trigger manual bypasses.
- Patient language and accessibility needs may be subordinated to pipeline throughput.

## Prioritization

| Priority | Why first | Required evidence |
|---|---|---|
| P0: define intended-use boundary | Prevent demo-to-clinical overclaim | Legal, clinical, privacy, security review |
| P0: clinician review usability | Human gate is only useful if decision-grade | Simulated chart-review studies and error-detection rate |
| P0: control/evidence integrity | Governance claim depends on it | Threat model, authz, immutable lineage, reconciliation tests |
| P1: clinically curated eval set | Current samples cannot establish safety | Representative cases, languages, edge conditions, adjudication |
| P1: exception operations | Failures must not invite bypass | Runbooks, queue aging, replay/idempotency tests |
| P1: ruleset ownership | Static demo rules can become stale | Clinical source, versioning, approval, coverage analysis |
| P2: efficiency optimization | Only after safety/control baseline | Reviewer time, automation yield, cost per completed case |

Safety, authorization, and reviewer effectiveness precede throughput improvements.
