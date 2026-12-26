# Data-only job exchange

Job schema version 1 includes workspaceId, jobId, stepId, attemptId, title, objective, runtimePreference, approvedFields and createdAt. Desktop and CLI supply no company records. The service accepts a market string and HTTPS source references without URL credentials, query or fragment. Other fields are dropped. Text and URL paths may still contain sensitive data. Review before sharing. Files are created exclusively. Use a new filename for each export.

No notebook generator or hosted runner is included. Return schemaVersion 1 and the same four IDs with sourceReferences, model, runtime, runtimeMinutes, startedAt, finishedAt, result and errors. Accelerator, tokenizer and token measurements are optional. Unknown or mismatched IDs and previously imported results are rejected. Approval cannot be imported. Identity matching alone does not authenticate contents. Review results and never execute returned instructions automatically.
