# IB subtopic organisation and metadata audit

The published catalogue contains 6,550 questions across 52 collections, including 2,961 Maths questions. The earlier grouped-filter test read only the original subject folders, omitting expansions and newer practice. It also required approximately half as many categories as raw labels. That produced arbitrary pairings and allowed newer broad labels to appear as duplicate fallback categories.

## Organisation

- Maths AA/AI, SL/HL use explicit topic families. AA HL geometry now has 14 categories instead of 54 fragmented labels. Binomial/discrete/normal distributions, differentiation applications, vector operations, network algorithms and statistical inference have separate, meaningful destinations.
- Physics, Chemistry, Biology, Economics, Business and Psychology expose each existing syllabus subtopic directly, preserving the course-specific syllabus and SL/HL boundaries. For example, Chemistry reaction quantities, rates and equilibrium are separate choices.
- Broad Maths aliases are explicitly scoped by syllabus code where necessary. Classification is curated data, not runtime keyword guessing. Newly unassigned content remains discoverable, and verification rejects uncurated published content.
- Default category menus exclude generic numbered “Syllabus statement” entries. Existing exact syllabus links still work. All retired category IDs retain their original scope when requested, including SL variants.

## Question metadata

`content/ib/subtopic-amendments.json` records the original tag/code, corrected fields and a reason for each of 122 targeted corrections. Corrections include partial fractions incorrectly labelled binomial/counting; scalar products labelled with a vector-product code; AI matrix transformations labelled with a trigonometry code; integration labelled differentiation; sample-mean distributions labelled confidence intervals; and three-dimensional volume questions labelled with a trigonometry applications code. Two AA vector questions also receive the correct additional-HL label.

Corrections are applied consistently in the production loader and navigation-index generator. Frozen author/reviewer source files, question IDs, prompts, mark schemes and progress identities are preserved. A compatibility helper resolves old subtopic labels without displaying them as the current tag.

Reference: current AA and AI guides for first assessment 2021 (the portal's 2027–2028 exam cohort), not the first-assessment-2029 replacement:

- https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf
- https://ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-applications-and-interpretation-guide-en.pdf

## Verification and scope

- Production-loader audit: every published question belongs to exactly one category; counts reconcile; all official non-Maths subtopics remain available in the correct course.
- Independent semantic examples cover the corrected mathematical tasks; every amendment must match its original metadata, preserve question/solution content and apply idempotently.
- 704 legacy-category/course combinations are compared against their original question sets. Filter unions/intersections, pagination, sign-in returns, invalid parameters and course switching are exercised through the rendered server page.
- The browser fixture uses the actual published loader and real filter components with synthetic authentication. It can be opened with `node scripts/verify-ib-grouped-filters-browser.mjs --serve` for local UI review. It never changes production authentication.

This is a complete structural and metadata-consistency check plus targeted semantic correction of suspicious Maths tags. It is not a new independent mathematical/scientific review of every question and mark scheme. Existing frozen content-review guards remain in place.
