# Personal zones

The traveller dashboard offers Zones. Admin requests fall back to Overview. City presets set the boundary centre, and custom decimal coordinates are supported. Manual city checks compare a preset centre with the boundary without requesting location. They do not estimate the traveller's whereabouts.

Start GPS monitoring explicitly on a secure origin. This page keeps one watch in memory. Leaving the page or stopping clears it. No fixes are sent to Voyara, third parties or emergency responders by the component. Personal priority is a reminder setting, not an official severity assessment.

Distances use a spherical Earth and local bearings. Squares and hexagons use a centre-to-side radius. Reported accuracy plus ten metres creates an uncertainty band. Uncertain readings preserve the previous side and interrupt the dwell timer. A first fix inside is distinguished from entry. One minute of consistent readings triggers one dwell reminder until exit. Acknowledgement is local. The newest twenty reminders expire after five minutes or clear when starting over.

Offline operation requires an already loaded page and continuing GPS fixes. Browsers may pause background tabs. Errors, permission loss or 45 seconds without fresh fixes end the watch and require a manual restart. This is not a background emergency alert service.

The [dashboard test](../../scripts/dashboard-test.mjs) uses Chrome with synthetic coordinates and clock control. It exercises all three shapes, manual checks, entry, boundary noise, dwell, exit, warning priority, acknowledgement, expiry, stop, offline recovery, permission loss, timeout, admin exclusion and mobile sizing. Physical device accuracy remains untested.
