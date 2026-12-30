# Planner and local assistance

Apply migration 0018 and open Planner with an existing trip. The itinerary stores up to 80 activities on the parent trip. Each save checks the active traveller, ownership, dates, destination and revision. It rejects conflicting edits, invalid times, out-of-trip dates and invalid costs. Deleting the trip deletes its plan. Estimates are in INR. Catalogue suggestions come from local destination descriptions.

The safety brief matches the trip destination exactly, ignoring case and surrounding spaces. Up to six matching, unwithdrawn reports from the previous 24 hours appear with source links. Critical reports sort first. Refresh for changes. Missing coverage is unknown. Incident summaries are owner-only and drafts stay in the current page until copied. Help works without inference.

The local image check reads one JPEG or PNG after consent. It shows dimensions, size, media type and sampled brightness. The planner also checks QR exposure and shows a tentative scene match locally. It never uploads the file. Dictation requires a browser supporting on-device recognition with an existing language pack. Consent covers one session. Stop, clear or leave to abort. The phrasebook translates five listed expressions between English, Hindi, French and Japanese, with typed input available without microphone access. This is a bounded phrasebook, not a general translator or phone service.

The [browser checks](../../scripts/planner-check.mjs) exercise persistence, ownership and revision conflicts, advisory citation isolation, microphone consent, stopping, missing recognition support, translation and synthetic PNG handling. Physical microphones, native language packs and open-ended inference require separate validation.

Recognized English safety questions such as “Is Paris safe?” use only the primary database. The answer cites up to six reviewed, non-withdrawn reports from the past 24 hours, with critical reports first. A named supported city is required. A missing match is unknown. The local branch bypasses external model calls, saved chat turns and vector logging. Explicit SOS text links to the local desk without sending a report. This is a keyword shortcut, with incomplete language coverage. Use Help directly to report an incident.

The offline phrasebook includes English, Hindi, Marathi, French and Japanese. A browser language pack is required only for dictation. The phrasebook can express a request for help without calling anyone.

Planner shows each owner's private chronological incident history above an editable draft. For text outside the phrasebook, Translate on device uses a browser translation engine only when it reports the pair is already installed. Missing support or a downloadable pack falls back to the phrasebook. The test uses a simulated engine for success, cleanup and unavailable-pack cases. It does not establish translation quality.

## Incident images

In Help, open an unresolved incident and expand Private evidence. Enable local classification before or after selecting an image. Unchecking clears the suggestion. The image stays selected for manual attachment. Only Attach private image sends the file to Voyara. The suggestion is never submitted. Existing evidence authorization, JPEG re-encoding and the 30-day access window still apply. Use synthetic files only.

The same-origin worker loads the [EfficientNet-B0 checkpoint](https://huggingface.co/Souji-2056/disaster_classification_b0) converted to ONNX. See [provenance and license](../../public/classifier/NOTICE.txt). The build verifies the exported file digest and prepares the pinned WebAssembly runtime. A centre crop can miss hazards near edges. Small, low-contrast or poorly exposed samples can be declined before inference. Scores below a 0.95 softmax threshold are inconclusive. This threshold is a display heuristic without calibration. Even high scores can be wrong because the only classes are cyclone, earthquake, flood and wildfire. An ordinary scene can match any of them.

Model errors, missing browser support and timeouts leave manual submission available. Classification is independent of SOS, operator priority, case records and blockchain receipts. Do not infer danger, safety, incident authenticity or location from suggestions. Before any operational use, assess authorized labelled holdout images including ordinary scenes, false alarms, misses, abstentions, low light and device variation. Agree on review procedures and acceptable error rates with safety operators.
