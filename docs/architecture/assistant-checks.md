# Planner and local assistance

Apply migration 0018 and open Planner with an existing trip. The itinerary stores up to 80 activities on the parent trip. Each save checks the active traveller, ownership, dates, destination and revision. It rejects conflicting edits, invalid times, out-of-trip dates and invalid costs. Deleting the trip deletes its plan. Estimates are in INR. Catalogue suggestions come from local destination descriptions.

The safety brief matches the trip destination exactly, ignoring case and surrounding spaces. Up to six matching, unwithdrawn reports from the previous 24 hours appear with source links. Critical reports sort first. Refresh for changes. Missing coverage is unknown. Incident summaries are owner-only and drafts stay in the current page until copied. Help works without inference.

The local image check reads one JPEG or PNG after consent. It shows dimensions, size, media type and sampled brightness. No semantic analysis, authenticity check or upload occurs. Dictation requires a browser supporting on-device recognition with an existing language pack. Consent covers one session. Stop, clear or leave to abort. The phrasebook translates five listed expressions between English, Hindi, French and Japanese, with typed input available without microphone access. This is a bounded phrasebook, not a general translator or phone service.

The [browser checks](../../scripts/planner-check.mjs) exercise persistence, ownership and revision conflicts, advisory citation isolation, microphone consent, stopping, missing recognition support, translation and synthetic PNG handling. Physical microphones, native language packs and open-ended inference require separate validation.

Recognized English safety questions such as “Is Paris safe?” use only the primary database. The answer cites up to six reviewed, non-withdrawn reports from the past 24 hours, with critical reports first. A named supported city is required. A missing match is unknown. The local branch bypasses external model calls, saved chat turns and vector logging. Explicit SOS text links to the local desk without sending a report. This is a keyword shortcut, with incomplete language coverage. Use Help directly to report an incident.

The offline phrasebook includes English, Hindi, Marathi, French and Japanese. A browser language pack is required only for dictation. The phrasebook can express a request for help without calling anyone.

Planner shows each owner's private chronological incident history above an editable draft. For text outside the phrasebook, Translate on device uses a browser translation engine only when it reports the pair is already installed. Missing support or a downloadable pack falls back to the phrasebook. The test uses a simulated engine for success, cleanup and unavailable-pack cases. It does not establish translation quality.
