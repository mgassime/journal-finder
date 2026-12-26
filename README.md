# Journal Finder · Open Edition

**[Open Journal Finder](https://journal-finder-open-mq.dampbongo16.chatgpt.site)** · [Open on GitHub Pages](https://mgassime.github.io/journal-finder/)

Both links open the same public directory without sign-in. If one site times out, try the other.

Browse **276,702 records** from OpenAlex, Crossref, DOAJ and the U.S. National Library of Medicine (NLM). Medicine opens by default. Select **All 276,702 records** to search across subjects, including records with missing classifications.

The open directory retains every source identifier in the selected journal and title lists. A record can be a historical title or an entry whose publication type remains uncertain. The directory count should not be used as a count of active, unique journals.

## Explore the data

- **Rankings** displays independent Journal Finder quartiles and ranks by specialty, global rank, and OpenAlex citation indicators. Select one specialty to see its exact rank. With several matches, the best matching specialty percentile is shown. Each profile lists all its specialty results.
- **Publishing** compares reported publication time, charges, currencies, languages, licenses and review models where available. Open a record to follow available links for submissions, guidelines and fee or waiver policies.
- **Trends** shows annual publications and citations for 2021–2025. The profile provides full annual counts, topics and the open access share.
- **Sources** identifies the contributing directories. Independent indexing options for PubMed and MEDLINE have their own Any and All controls.
- **More filters** includes a missing-information selector. Missing data is retained. Only a filter that needs particular evidence excludes entries that lack it.
- **Export CSV** includes all filtered records, source identifiers, independent rankings, dates, trends and available links. Local files opened using **Open Excel** stay in the browser tab.

## Try a cardiovascular search

1. Keep Medicine selected. Choose **Cardiology and Cardiovascular Medicine** in Categories.
2. Select **Q1 + Q2** to see 486 entries in this snapshot.
3. Search for **1471-2261**. Open BMC Cardiovascular Disorders and compare its specialty rank with its global rank.
4. Clear the search and quartile selection. Select PubMed and MEDLINE, choose All, and enable No publication fees. Eleven entries meet those conditions in this snapshot. Verify current policies directly.

## Interpreting the numbers

Journal Finder uses the 2025 OpenAlex two-year citation mean and the methodology in [Data sources and reuse](DATA_SOURCES.md). These ranks are independent estimates. For a university, funder or accreditation requirement, check the specified official ranking. Publication time is a reported average from submission to publication. A missing value is never treated as a zero, a fee exemption or a confirmed absence from an index.

**NLM notice**  
PubMed and MEDLINE evidence is from the U.S. National Library of Medicine, 25–26 December 2026. This snapshot may be outdated or incomplete. NLM does not endorse Journal Finder.

## Run and test

Open `index.html` with the `assets` and `data` folders alongside it. A recent desktop browser is recommended. The site loads approximately 35 MB of scripts, fonts and compressed data. No API key, build service or server application is required.

Run `node tools/check.cjs` from the repository root using a recent Node.js version. The tests recompute ranks for all journals, verify every source count, check missing data, and exercise the filters.

For GitHub Pages, use the repository root of the main branch. Keep any private workbooks, local exports and other editions outside the public repository. Third-party credits and licenses are in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
