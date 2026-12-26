> Historical proposal. See the [current roadmap](roadmap.md) and [implementation notes](../README.md#voyara-intelligence).

# Voyara local travel assistant · proposal for review

This is a design proposal. No model, vector service or cloud account has been installed. The current booking path works independently of AI.

## First useful conversation

A traveller asks “I have two nights in Kyoto with a ₹9,000 total budget for two. What can I book near a temple?” Ask for the dates when missing. Retrieve the Kyoto guide and authorised listing descriptions with source links. Query live inventory for both nights, party size and total price. Show available rooms with exact totals and timestamp. When inventory is empty, show the hotel's official link as directory information and explicitly say the price is unknown. Never turn a directory entry into an offer. Link to the normal review screen and recheck inventory on submission.

## Implementation order

1. Extract the existing inventory query in src/app/stays.tsx into a shared, parameterised read function. Add typed tools for searchStays, readGuide and listMyTrips. Derive the account ID from the server session. No tool accepts a caller-supplied user ID. Return only published listings and only the caller's trips. Do not pass email, contacts, identity tokens, support content or private notes to the model.
2. Index the five editorial guides and authorised property descriptions in PostgreSQL full-text search. Keep document ID, source URL or internal page, destination, revision, visibility and update time. Respect unpublishing immediately. Avoid indexing third-party websites without permission. Keep rates, occupancy, bookings and status out of the index. Use exact SQL for those.
3. Start with [Ollama](https://docs.ollama.com/capabilities/tool-calling) on loopback in local-only mode and [Qwen3.5 4B](https://ollama.com/library/qwen3.5) for tool selection. Test a short context and one request at a time on the 16 GB Mac alongside Docker. Measure peak memory and latency before increasing model size. Compare with [Gemma 4 E2B](https://ollama.com/library/gemma4) only if it improves the evaluation. Check model licences before distribution. No hosted fallback.
4. Use a bounded TypeScript loop with validated JSON tool arguments, timeouts and at most three calls. Treat documents as untrusted data. Render citations from the returned IDs, never from model-generated links. If streaming or multi-step consent becomes necessary evaluate [AI SDK ToolLoopAgent](https://ai-sdk.dev/docs/agents/overview). Keep model output separate from authorisation. Only return drafts and links. Never give the model SQL, password-reset, payment, booking, cancellation or emergency powers.
5. Evaluate semantic retrieval with [EmbeddingGemma](https://ollama.com/library/embeddinggemma) via the [embedding API](https://docs.ollama.com/capabilities/embeddings) and [pgvector](https://github.com/pgvector/pgvector) only after comparing keyword search with paraphrases and multilingual queries. The current Postgres image needs an extension-enabled replacement for pgvector. Test on a separate restored database before migrating. Rank authorised results with reciprocal rank fusion. Exact vector search is sufficient initially.
6. Optional admin assistant in a separate access scope. Draft replies grounded in approved policy documents, flag missing property fields and summarise aggregate demand. Require review before sending anything. Keep user chat and admin retrieval separate.

## Acceptance gate

Use a fixed suite of dated scenarios including budget boundaries, sold-out dates, unpublished properties, missing inputs, another account's trip, unrelated queries, conflicting evidence, injected instructions in a listing, missing model and a price change during checkout. Require zero invented rates, zero cross-account disclosures, all cited IDs accessible to the caller, and no autonomous writes. Report retrieval recall at five, citation correctness, tool choice, median and tail latency, and memory. Compare against direct search before adding more infrastructure. Model failure must leave normal search and booking usable.
