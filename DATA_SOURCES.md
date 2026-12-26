# Data sources and reuse

This independent directory is a dated search aid. It includes historical titles. Confirm current coverage, author eligibility and applicable charges directly with the journal and index provider.

## Included records

| Provider | Included fields and source | Reuse basis |
| --- | --- | --- |
| OpenAlex | [Public snapshot](https://help.openalex.org/access/snapshot/) dated 14 October 2026. Journal identifiers, titles, ISSNs, publisher names, open access flags and topic fields, publication and citation indicators, annual counts, APCs, links and open access shares. | [OpenAlex CC0](https://help.openalex.org/access/pricing/) |
| Crossref | [Title list](https://ftp.crossref.org/titlelist/titleFile.csv) retrieved 26 December 2026. Factual journal IDs, titles, publishers and ISSNs. Abstracts and article text are excluded. | [Crossref metadata license information](https://www.crossref.org/documentation/retrieve-metadata/rest-api/rest-api-metadata-license-information/) |
| DOAJ | [Journal data](https://doaj.org/csv) retrieved 26 December 2026. Identifiers, titles, publisher names, subjects, reported fee and waiver fields, weeks, languages, licenses, review types and journal links. Individual records can be older. | [DOAJ journal metadata under CC0](https://doaj.org/terms/) |
| U.S. National Library of Medicine (NLM) | NLM Catalog identifiers, checked ISSNs, MEDLINE and PMC subset status, and PubMed citation history, 25–26 December 2026. | [NLM data terms](https://www.nlm.nih.gov/databases/download.html) |

**NLM notice**  
The U.S. National Library of Medicine is the source of the PubMed and MEDLINE evidence. This snapshot is not live and may differ from the latest or most accurate NLM data. NLM does not endorse this project. Keep the source credit, date, currency warning and non-endorsement statement visible in derivative products. No abstracts or articles are included.

The NLM fields use a dated extract of the [NLM Catalog subsets](https://www.ncbi.nlm.nih.gov/nlmcatalog/?term=currentlyindexed%20OR%20journalspmc) and [journals cited in PubMed](https://www.nlm.nih.gov/bsd/serfile_addedinfo.html). The PubMed default includes current MEDLINE or the PMC journal subset. The optional citation-history setting is broader and can include isolated deposits or past coverage. The [NLM guidance](https://support.nlm.nih.gov/knowledgebase/article/KA-04961/en-us) explains the distinction. Individual articles can have different coverage.

## Record coverage

| Source | Source identifiers retained |
| --- | ---: |
| OpenAlex sources with type journal | 217,114 |
| Crossref title listing | 186,260 |
| DOAJ journal metadata | 23,809 |
| NLM journal identifiers | 42,192 |

The four inputs overlap. Each source ID appears once in the finished directory. The journal list includes records with missing identifiers, fees, countries and other metadata. Among **276,702 directory records**, 96,885 lack a valid ISSN, 77,176 lack a reported publisher and 50,203 lack a subject assignment. Choose **All records** to include entries outside Medicine.

The build checks print and electronic ISSNs, including additional ISSNs supplied by Crossref. It links records when a valid ISSN resolves to one compatible record that does not already have a different identifier from that source. Sixteen records were linked using an exact normalized title and publisher when one side lacked an ISSN. Overlapping or conflicting identifiers led to 5,674 entries being retained separately for review. A single title can therefore correspond to more than one record. Some incomplete Crossref titles can describe individual works or other publication types. See the review note in the journal profile. Private contact strings and links with sensitive parameters are excluded.

NLM identifiers are drawn from the [Entrez journal file](https://ftp.ncbi.nlm.nih.gov/pubmed/J_Entrez.txt), [PubMed citation history](https://ftp.ncbi.nlm.nih.gov/pubmed/J_Medline.txt) and the dated NLM Catalog subset evidence. A source badge alone does not establish PubMed or MEDLINE coverage. The directory uses the linked NLM ID to look up evidence. A compatible local file without NLM IDs can match through unambiguous ISSNs. Missing evidence is unverified.

| Scope | Records | PubMed default | MEDLINE | No publication fees reported | Waiver policy |
| --- | ---: | ---: | ---: | ---: | ---: |
| All areas | 276,702 | 7,817 | 5,142 | 14,650 | 5,416 |
| Medicine | 44,919 | 5,031 | 3,157 | 2,003 | 2,025 |
| Cardiology and Cardiovascular Medicine | 2,790 | 425 | 263 | 159 | 146 |

Subject areas are estimates from the open data. Topic counts are grouped into OpenAlex subfields, retaining up to three subfields reaching 40% of the leading count. Selected specialty terms from titles or DOAJ headings can contribute up to two additional categories. Broader keyword matches provide a fallback. Missing subjects remain selectable. Subject assignments and coverage can differ from other services.

## Independent Journal Finder rankings

The score is the [OpenAlex source statistic](https://help.openalex.org/data/sources/attributes/) `summary_stats.2yr_mean_citedness` from the October 2026 snapshot. It measures citations in 2025 to 2023–2024 works divided by eligible works from those years, excluding peer reviews as defined by OpenAlex. We use the supplied score at source precision and display three decimals. The site makes no claim to report an official SJR, CiteScore or Journal Impact Factor.

1. Include a nonnegative score, at least 20 recorded works in 2023–2024 combined and at least one recorded work in 2025. The activity thresholds are Journal Finder choices to reduce unstable rankings. They never remove directory records.
2. Rank each eligible journal across the entire directory and independently in each assigned specialty of at least 20 eligible journals. Unclassified records can have global ranks. The global pool includes 78,276 records. In total, 78,269 records have a specialty quartile in at least one of 214 qualifying categories.
3. Rank is one plus the count of strictly higher scores. Percentile equals 100 × (lower scores + 0.5 × tied scores) ÷ peer count, counting the journal itself among ties. Displayed percentiles are truncated to two decimals. Q1 starts at 75, Q2 at 50, Q3 at 25 and Q4 below 25. A tie can make group sizes unequal.
4. Apply subject filters to decide which specialty results are relevant. The highest matching percentile is shown, with the specialty name breaking equal percentile ties. One selected specialty shows that specialty alone. Other filters and private imports never recalculate the peer group.

The rank implementation is in [tools/ranks.cjs](tools/ranks.cjs). The [test script](tools/check.cjs) reproduces the rank and tie fields from the bundled inputs. Global means global within this edition’s eligible pool. It does not imply exhaustive international coverage.

## Additional profile information

OpenAlex supplies H-index, i10-index, publication and citation counts, country, leading topics and annual counts for the five completed years 2021–2025. The open share uses open works divided by all recorded works where the denominator is positive. It describes a publication history, which can differ from the current access model. A missing annual observation remains missing. DOAJ supplies languages, article license options, peer review method and the journal-reported mean number of weeks from submission to publication. No acceptance rate is inferred.

List prices use DOAJ for DOAJ entries and OpenAlex for additional records. The currency and maximum-price filters apply to published price quotes without currency conversions. Source prices can disagree or become outdated. Follow the current journal instructions to verify fees. The no-fee filter requires explicit DOAJ answers of no APC and no other publication charge. A waiver policy can offer partial or discretionary support. Subscribe to Open requires the DOAJ flag and no reported fees.

Only available HTTPS links are included. A submissions link is shown when the supplied URL identifies a submissions page or portal. Some links open journal instructions or a sign-in page. Destination availability and current charges are not guaranteed. A profile without a direct link can still include the journal’s website. Exported fields use the word Missing for unavailable values. No issue of whether a journal is currently accepting papers can be resolved from source inclusion alone.

## External checks and local files

Use [Scopus Sources](https://www.scopus.com/sources.uri), the [Clarivate Master Journal List](https://mjl.clarivate.com/) and [SCImago](https://www.scimagojr.com/) to check records directly. The links do not confer rights to copy the underlying lists. See [Elsevier terms](https://www.elsevier.com/legal/elsevier-website-terms-and-conditions), [SCImago legal notice](https://www.scimagojr.com/legal-notice.php) and [Clarivate collection access](https://mjl.clarivate.com/collection-list-downloads). Provider marks belong to their respective owners.

Local files can supply additional data that a user is entitled to use. A compatible workbook or CSV needs the columns **Journal title**, **Areas**, **Categories** and **Sources**. Separate multiple values with semicolons. Supply **ISSNs** for NLM matching. Use **Scopus status** with Active, Inactive or Discontinued and **Web of Science Core Collection** with SCIE, SSCI, AHCI or ESCI to show additional local filters. Local coverage comes from the file and is not verified by this project. Local SJR data is separate from the independent ranks. Do not commit local files or re-share their exports without permission.

For the open edition, the bundled data scripts contain a compressed journal list, DOAJ publishing evidence, NLM matches and profiles with indicators and tie counts. Third-party fonts, icons and decompression code retain their [license notices](THIRD_PARTY_NOTICES.txt). No blanket license is asserted over the whole collection.
