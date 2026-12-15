# PDF Merge (browser edition)

A tool that combines several PDF files, in a chosen order, into one PDF that meets a chosen standard, entirely inside the user's browser.

## Language

**Output format**:
The PDF standard the merged result must meet: PDF, PDF/A, PDF/X-1a or PDF/X-3.
_Avoid_: type, profile, standard (alone)

**Title**:
The name given to the merged result. It names the downloaded file and, in PDF/A and PDF/X, is the document title a preflight checks for.
_Avoid_: filename, name (alone)

## Not in this edition

**Session**: the server edition (pdfmerge) keeps files in a server-side session. The browser edition has none: nothing is stored, and closing or reloading the tab discards everything.
