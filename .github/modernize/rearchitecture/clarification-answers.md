---
schema: clarification-answers/v1
status: submitted
generated_at: "2026-12-15T17:35:35.552Z"
scope: [backend, generic]
questions_file: clarification-questions.json
---

# Rearchitecture Clarification Answers

## ⚙️ Backend

- **B1** Which Node.js runtime, language, and backend framework should the rewrite use?
  - answer: Node.js 24 LTS + TypeScript + NestJS
  - source: user
- **B2** Should the Node.js backend preserve the current API routes, payloads, response statuses, and behavior for the Angular UI and other clients?
  - answer: must preserve
  - source: user
- **B3** How should the Node.js backend use the existing S3 and DynamoDB data and schema?
  - answer: no migration
  - source: user
- **B4** Should the rewrite preserve the current API's lack of authentication, or introduce an authentication framework?
  - answer: preserve current no-auth behavior
  - source: user
- **B5** What latency, throughput, or availability targets should the Node.js backend meet?
  - answer: match current production baseline; no regression
  - source: user

## 📋 General

- **G1** What must be true before the Node.js rewrite is considered complete?
  - answer: Feature parity: preserve API behavior, UI workflows, file-processing results, failure handling, and local/AWS deployment behavior; equivalent tests pass; Java remains unchanged
  - source: user
- **G2** Confirm which existing areas must remain untouched during the rewrite.
  - answer: Keep all Java code unchanged and in place; Do not modify the Angular UI; Do not change AWS/local infrastructure unless required for Node.js
  - source: user
- **G3** How should the existing Java tests be handled during migration?
  - answer: can rewrite
  - source: user
- **G4** Where should the new Node.js backend be created so the current Java code remains available?
  - answer: async-file-processor-new
  - source: user
- **G5** List any other requirements, exclusions, dependencies, security/compliance rules, or operational constraints for the migration.
  - answer: Keep the Java code as reference and backup; implement the backend with Node.js using maintainable, secure, well-tested conventions.
  - source: user
