
import { test } from "node:test";
import assert from "node:assert/strict";

import {
    validateReference,
    isDuplicate,
    addReference,
    ensureReferenceIds,
    updateReference,
    formatReference,
    formatReferenceParts,
    createBibtex,
    BIBTEX_ENTRY_TYPES,
    validateBibtexEntry,
    filterReferences,
    extractPublicationDoi,
    fetchReferenceByDoi
} from "../referenceLogic.js";

test("Valid reference is accepted", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "2024"),
        true
    );
});

test("Empty author is rejected", () => {
    assert.equal(
        validateReference("", "JavaScript", "2024"),
        false
    );
});

test("Empty title is rejected", () => {
    assert.equal(
        validateReference("Matti", "", "2024"),
        false
    );
});

test("Empty year is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", ""),
        false
    );
});

test("Decimal year is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "2024.5"),
        false
    );
});

test("Year over 9999 is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "10000"),
        false
    );
});

test("Duplicate reference is detected", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 }
    ];

    assert.equal(
        isDuplicate(references, {
            author: "matti",
            title: "javascript",
            year: 2024
        }),
        true
    );
});

test("Different reference is not a duplicate", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 }
    ];

    assert.equal(
        isDuplicate(references, {
            author: "Liisa",
            title: "Testing",
            year: 2023
        }),
        false
    );
});

test("Valid reference is added", () => {
    const references = [];

    assert.equal(
        addReference(references, {
            author: "Matti",
            title: "JavaScript",
            year: "2024"
        }),
        true
    );

    assert.equal(references.length, 1);
    assert.equal(typeof references[0].id, "string");
});

test("Duplicate reference is not added", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 }
    ];

    assert.equal(
        addReference(references, {
            author: "Matti",
            title: "JavaScript",
            year: "2024"
        }),
        false
    );

    assert.equal(references.length, 1);
});

test("Existing references receive IDs while unique IDs are preserved", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 },
        { id: "kept-id", author: "Liisa", title: "Testing", year: 2023 },
        { id: "kept-id", author: "Pekka", title: "Design", year: 2022 }
    ];

    assert.equal(ensureReferenceIds(references), true);
    assert.equal(typeof references[0].id, "string");
    assert.equal(references[1].id, "kept-id");
    assert.equal(new Set(references.map(reference => reference.id)).size, 3);
    assert.equal(ensureReferenceIds(references), false);
});

test("Reference is updated in place by ID", () => {
    const reference = {
        id: "reference-id",
        author: "Matti",
        title: "JavaScript",
        year: 2024
    };
    const references = [reference];

    assert.equal(
        updateReference(references, "reference-id", {
            author: "Liisa",
            title: "Testing",
            year: "2023"
        }),
        true
    );

    assert.equal(references[0], reference);
    assert.deepEqual(reference, {
        id: "reference-id",
        author: "Liisa",
        title: "Testing",
        year: 2023
    });
});

test("Duplicate reference is not updated", () => {
    const references = [
        { id: "first", author: "Matti", title: "JavaScript", year: 2024 },
        { id: "second", author: "Liisa", title: "Testing", year: 2023 }
    ];
    const original = { ...references[0] };

    assert.equal(
        updateReference(references, "first", {
            author: "Liisa",
            title: "Testing",
            year: "2023"
        }),
        false
    );
    assert.deepEqual(references[0], original);
});

test("Reference is formatted in APA 7 style", () => {
    assert.equal(
        formatReference({
            author: "Matti Meikalainen",
            title: "JavaScript",
            year: 2024
        }),
        "Matti Meikalainen. (2024). JavaScript."
    );
});

test("Article citations include BibTeX metadata with APA punctuation and emphasis", () => {
    const article = {
        type: "article",
        fields: {
            author: "A. Author",
            title: "Article title",
            journal: "Journal of Examples",
            year: "2024",
            volume: "12",
            number: "3",
            pages: "10--20",
            note: "Revised edition",
            key: "author2024",
            doi: "10.1000/example",
            url: "https://example.test/article"
        }
    };

    assert.equal(
        formatReference(article),
        "A. Author. (2024). Article title. Journal of Examples, 12(3), 10–20. Revised edition. https://doi.org/10.1000/example"
    );
    assert.ok(!formatReference(article).includes("Lisätiedot"));
    assert.equal(
        formatReference({
            type: "misc",
            fields: {
                author: "A. Author",
                title: "Web source",
                year: "2024",
                url: "https://example.test/source"
            }
        }),
        "A. Author. (2024). Web source. https://example.test/source"
    );
    assert.deepEqual(
        formatReferenceParts(article)
            .filter(part => part.italic)
            .map(part => part.text),
        ["Journal of Examples", ", 12"]
    );
});

test("Book citations include editor, edition, publisher, and remaining BibTeX metadata", () => {
    const book = {
        type: "book",
        fields: {
            editor: "Ada Editor and Bob Editor",
            title: "Complete Book",
            year: "2024",
            edition: "2nd",
            volume: "4",
            publisher: "Example Press",
            address: "Helsinki",
            key: "complete-book"
        }
    };

    assert.equal(
        formatReference(book),
        "Ada Editor and Bob Editor (Eds.). (2024). Complete Book (2nd ed., Vol. 4). Example Press (Helsinki)."
    );
    assert.ok(
        formatReferenceParts(book).some(part =>
            part.italic && part.text === "Complete Book"
        )
    );
});

test("Formatted references omit details appendices for every BibTeX type", () => {
    for (const [type, schema] of Object.entries(BIBTEX_ENTRY_TYPES)) {
        const names = new Set([
            ...schema.required,
            ...schema.requiredGroups.flat(),
            ...schema.optional
        ]);
        const fields = Object.fromEntries(
            [...names].map(name => [name, `value${name}`])
        );
        const citation = formatReference({ type, fields });

        assert.ok(!citation.includes("Lisätiedot"));
        assert.ok(!citation.includes("valuekey"));
        assert.ok(!citation.includes("valuecrossref"));
    }
});

test("BibTeX types expose the standard entry kinds and their documented fields", () => {
    assert.deepEqual(Object.keys(BIBTEX_ENTRY_TYPES).sort(), [
        "article",
        "book",
        "booklet",
        "conference",
        "inbook",
        "incollection",
        "inproceedings",
        "manual",
        "mastersthesis",
        "misc",
        "phdthesis",
        "proceedings",
        "techreport",
        "unpublished"
    ]);
    assert.deepEqual(BIBTEX_ENTRY_TYPES.article.required, [
        "author",
        "title",
        "journal",
        "year"
    ]);
    assert.ok(BIBTEX_ENTRY_TYPES.article.optional.includes("pages"));
    assert.ok(BIBTEX_ENTRY_TYPES.inbook.optional.includes("booktitle"));
    assert.ok(BIBTEX_ENTRY_TYPES.incollection.optional.includes("editor"));
});

test("BibTeX entry validation requires type-specific fields and alternatives", () => {
    assert.equal(validateBibtexEntry({
        type: "article",
        fields: { author: "A", title: "T", journal: "", year: "2024" }
    }), false);
    assert.equal(validateBibtexEntry({
        type: "article",
        fields: { author: "A", title: "T", journal: "J", year: "2024" }
    }), true);
    assert.equal(validateBibtexEntry({
        type: "book",
        fields: { editor: "E", title: "T", publisher: "P", year: "2024" }
    }), true);
    assert.equal(validateBibtexEntry({
        type: "book",
        fields: { title: "T", publisher: "P", year: "2024" }
    }), false);
    assert.equal(validateBibtexEntry({
        type: "inbook",
        fields: { author: "A", title: "T", publisher: "P", year: "2024" }
    }), false);
});

test("BibTeX export preserves selected type and optional fields", () => {
    assert.equal(createBibtex([{
        type: "article",
        fields: {
            author: "Ada Lovelace",
            title: "Computing",
            journal: "Notes",
            year: "1843",
            pages: "1--10"
        }
    }]), `@article{Ada-Lovelace-1843-1,
  author = {Ada Lovelace},
  title = {Computing},
  journal = {Notes},
  year = {1843},
  pages = {1--10}
}`);
});

test("BibTeX references can be added and updated without losing their type or fields", () => {
    const references = [];
    const article = {
        type: "article",
        fields: {
            author: "Ada Lovelace",
            title: "Computing",
            journal: "Notes",
            year: "1843"
        }
    };

    assert.equal(addReference(references, article), true);
    assert.equal(references[0].type, "article");
    assert.equal(references[0].fields.journal, "Notes");
    assert.equal(addReference(references, article), false);
    assert.equal(updateReference(references, references[0].id, {
        type: "inproceedings",
        fields: {
            author: "Ada Lovelace",
            title: "Computing",
            booktitle: "Proceedings",
            year: "1843",
            pages: "1--10"
        }
    }), true);
    assert.equal(references[0].type, "inproceedings");
    assert.equal(references[0].fields.pages, "1--10");
});

test("Incomplete BibTeX entries are normalized when checking duplicates", () => {
    const references = [];
    const first = {
        type: "booklet",
        fields: { title: "Quick Guide", howpublished: "Online" }
    };

    assert.equal(addReference(references, first), true);
    assert.equal(addReference(references, {
        type: "booklet",
        fields: { howpublished: "online", title: "quick guide" }
    }), false);

    assert.equal(addReference(references, {
        type: "booklet",
        fields: { title: "Different Guide" }
    }), true);
    const originalFields = { ...references[1].fields };
    assert.equal(updateReference(references, references[1].id, first), false);
    assert.deepEqual(references[1].fields, originalFields);
    assert.equal(references.length, 2);
});

test("BibTeX duplicate detection supports legacy references without fields", () => {
    const references = [{
        author: "Ada Lovelace",
        title: "Computing",
        year: 1843
    }];

    assert.equal(addReference(references, {
        type: "article",
        fields: {
            author: "ada lovelace",
            title: "computing",
            journal: "Notes",
            year: "1843"
        }
    }), false);
    assert.equal(references.length, 1);
});

test("In-book citations include chapter and pages when there is no container", () => {
    assert.equal(formatReference({
        type: "inbook",
        fields: {
            author: "Ada Lovelace",
            title: "Computing",
            year: "1843",
            publisher: "Example Press",
            chapter: "2",
            pages: "10--20"
        }
    }), "Ada Lovelace. (1843). Computing. (Chapter 2, pp. 10–20). Example Press.");
});


test("Year containing letters is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "20ab"),
        false
    );
});

test("Year zero is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "0"),
        false
    );
});

test("Negative year is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "-2024"),
        false
    );
});

test("Whitespace-only author is rejected", () => {
    assert.equal(
        validateReference("   ", "JavaScript", "2024"),
        false
    );
});

test("Whitespace-only title is rejected", () => {
    assert.equal(
        validateReference("Matti", "   ", "2024"),
        false
    );
});

test("Whitespace-only year is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "   "),
        false
    );
});

test("Year below 1 is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "0"),
        false
    );
});

test("Non-numeric year is rejected", () => {
    assert.equal(
        validateReference("Matti", "JavaScript", "abc"),
        false
    );
});

test("Missing reference ID returns false when updating", () => {
    const references = [
        { id: "first", author: "Matti", title: "JavaScript", year: 2024 }
    ];

    assert.equal(
        updateReference(references, "missing", {
            author: "Liisa",
            title: "Testing",
            year: 2023
        }),
        false
    );
});

test("Invalid reference is not added", () => {
    const references = [];

    assert.equal(
        addReference(references, {
            author: "",
            title: "JavaScript",
            year: 2024
        }),
        false
    );

    assert.equal(references.length, 0);
});

test("Missing ID is assigned", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 }
    ];

    assert.equal(ensureReferenceIds(references), true);
    assert.ok(references[0].id);
});

test("Empty ID is replaced", () => {
    const references = [
        { id: " ", author: "Matti", title: "JavaScript", year: 2024 }
    ];

    assert.equal(ensureReferenceIds(references), true);
    assert.notEqual(references[0].id, " ");
});

test("BibTeX special characters are escaped", () => {
    const result = createBibtex([
        {
            author: "Matti & Liisa",
            title: "JavaScript_100%",
            year: 2024
        }
    ]);

    assert.ok(result.includes("Matti \\& Liisa"));
    assert.ok(result.includes("JavaScript\\_100\\%"));
});

test("Empty reference collection produces empty BibTeX", () => {
    assert.equal(createBibtex([]), "");
});

test("BibTeX key removes accents and special characters", () => {
    const result = createBibtex([
        {
            author: "Éva / O'Neil",
            title: "Testing",
            year: 2024
        }
    ]);

    assert.ok(result.includes("@misc{Eva-O-Neil-2024-1,"));
});

test("Invalid reference is not updated", () => {
    const references = [
        {
            id: "1",
            author: "Old Author",
            title: "Old Title",
            year: 2020
        }
    ];

    const result = updateReference(references, "1", {
        author: "",
        title: "New Title",
        year: 2024
    });

    assert.equal(result, false);
    assert.equal(references[0].author, "Old Author");
    assert.equal(references[0].title, "Old Title");
    assert.equal(references[0].year, 2020);
});

test("References are filtered by author", () => {
    const references = [
        { author: "Matti Meikäläinen", title: "JavaScript", year: 2024 },
        { author: "Liisa Virtanen", title: "Testing", year: 2023 },
        { author: "Matti Korhonen", title: "Programming", year: 2022 },
        { author: "Matti Meikäläinen & Liisa Virtanen", title: "Software Design", year: 2021 },
        { author: "Matti Meikäläinen, Liisa Virtanen & Pekka Laine", title: "Software Engineering", year: 2020 }
    ];

    const result = filterReferences(references, "Matti", "", "");

    assert.equal(result.length, 4);
    assert.equal(result[0].author, "Matti Meikäläinen");
    assert.equal(result[1].author, "Matti Korhonen");
    assert.equal(result[2].author, "Matti Meikäläinen & Liisa Virtanen");
    assert.equal(result[3].author, "Matti Meikäläinen, Liisa Virtanen & Pekka Laine");
});

test("References are filtered by title", () => {
    const references = [
        { author: "Matti", title: "JavaScript Basics", year: 2024 },
        { author: "Liisa", title: "Software Testing", year: 2023 },
        { author: "Pekka", title: "Advanced JavaScript", year: 2022 },
        { author: "Anna", title: "Python Programming", year: 2021 }
    ];

    const result = filterReferences(references, "", "JavaScript", "");

    assert.equal(result.length, 2);
    assert.equal(result[0].title, "JavaScript Basics");
    assert.equal(result[1].title, "Advanced JavaScript");
});

test("References are filtered by publication year", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 },
        { author: "Liisa", title: "Testing", year: 2023 },
        { author: "Pekka", title: "Programming", year: 2024 },
        { author: "Anna", title: "Python", year: 2022 }
    ];

    const result = filterReferences(references, "", "", "2024");

    assert.equal(result.length, 2);
    assert.equal(result[0].year, 2024);
    assert.equal(result[1].year, 2024);
});

test("References are filtered by multiple criteria", () => {
    const references = [
        { author: "Matti Meikäläinen", title: "JavaScript Basics", year: 2024 },
        { author: "Liisa Virtanen", title: "JavaScript Testing", year: 2024 },
        { author: "Matti Korhonen", title: "Python Programming", year: 2024 },
        { author: "Matti Meikäläinen", title: "JavaScript Advanced", year: 2023 }
    ];

    const result = filterReferences(references, "Matti", "JavaScript", "2024");

    assert.equal(result.length, 1);
    assert.equal(result[0].author, "Matti Meikäläinen");
    assert.equal(result[0].title, "JavaScript Basics");
});

test("Empty filter criteria return all references", () => {
    const references = [
        { author: "Matti", title: "JavaScript", year: 2024 },
        { author: "Liisa", title: "Testing", year: 2023 },
        { author: "Pekka", title: "Programming", year: 2022 }
    ];

    const result = filterReferences(references, "", "", "");

    assert.equal(result.length, 3);
});

test("Reference filtering is case-insensitive", () => {
    const references = [
        { author: "Matti Meikäläinen", title: "JavaScript Basics", year: 2024 },
        { author: "Liisa Virtanen", title: "Python Programming", year: 2023 }
    ];

    const result = filterReferences(references, "matti", "javascript", "");

    assert.equal(result.length, 1);
    assert.equal(result[0].author, "Matti Meikäläinen");
});

test("Reference filtering searches BibTeX author and title aliases", () => {
    const references = [
        {
            author: "",
            title: "Conference paper",
            year: 2024,
            fields: { editor: "Liisa Virtanen", booktitle: "JavaScript Conference" }
        },
        {
            author: "Matti Meikäläinen",
            title: "JavaScript Basics",
            year: 2024
        }
    ];

    const result = filterReferences(references, "liisa virtanen", "conference javascript", "");

    assert.deepEqual(result, [references[0]]);
});

test("Reference filtering handles missing fields and ignores Finnish diacritics", () => {
    const references = [
        { fields: { author: "Matti Meikäläinen", title: "JavaScript Basics", year: "2024" } },
        { author: null, title: null, year: null },
        {}
    ];

    const result = filterReferences(references, "meikalainen matti", "javascript", "2024");

    assert.deepEqual(result, [references[0]]);
});


test("DOI is extracted from a valid ACM URL", () => {
    assert.equal(
        extractPublicationDoi(
            "https://dl.acm.org/doi/10.1145/3806096.3844859"
        ),
        "10.1145/3806096.3844859"
    );
});

test("DOI is extracted from Springer article URLs", () => {
    assert.equal(
        extractPublicationDoi(
            "https://link.springer.com/article/10.1007/s10664-024-10456-3"
        ),
        "10.1007/s10664-024-10456-3"
    );
});

test("DOI is extracted from Springer chapter URLs", () => {
    assert.equal(
        extractPublicationDoi(
            "https://link.springer.com/chapter/10.1007/978-3-031-12345-6_4"
        ),
        "10.1007/978-3-031-12345-6_4"
    );
});

test("DOI is extracted from SAGE full-text and abstract URLs", () => {
    assert.equal(
        extractPublicationDoi(
            "https://journals.sagepub.com/doi/full/10.1177/20563051241234567"
        ),
        "10.1177/20563051241234567"
    );
    assert.equal(
        extractPublicationDoi(
            "https://journals.sagepub.com/doi/abs/10.1177/20563051241234567"
        ),
        "10.1177/20563051241234567"
    );
});

test("Unsupported publisher URL is rejected", () => {
    assert.equal(
        extractPublicationDoi("https://www.google.com/doi/10.1000/example"),
        null
    );
});

test("Invalid URL is rejected", () => {
    assert.equal(
        extractPublicationDoi("not-a-valid-url"),
        null
    );
});

test("ACM URL without DOI is rejected", () => {
    assert.equal(
        extractPublicationDoi("https://dl.acm.org/action/showPublications"),
        null
    );
});


test("DOI metadata is converted into a reference", async () => {
    const fakeFetch = async () => ({
        ok: true,
        json: async () => ({
            message: {
                type: "journal-article",
                title: ["Example publication"],
                subtitle: ["with metadata"],
                author: [
                    { given: "Ada", family: "Lovelace" },
                    { given: "Alan", family: "Turing" }
                ],
                "published-print": {
                    "date-parts": [[2013, 1, 1]]
                },
                "container-title": ["Example Journal"],
                volume: "12",
                issue: "3",
                page: "10--20",
                publisher: "Example Publisher",
                "publisher-location": "Helsinki",
                ISSN: ["1234-5678"],
                DOI: "10.1145/2380552.2380613",
                URL: "https://example.test/article"
            }
        })
    });

    const result = await fetchReferenceByDoi(
        "10.1145/2380552.2380613",
        fakeFetch
    );

    assert.deepEqual(result, {
        type: "article",
        fields: {
            author: "Lovelace, Ada and Turing, Alan",
            title: "Example publication: with metadata",
            year: "2013",
            month: "jan",
            journal: "Example Journal",
            volume: "12",
            number: "3",
            pages: "10--20",
            publisher: "Example Publisher",
            address: "Helsinki",
            issn: "1234-5678",
            doi: "10.1145/2380552.2380613",
            url: "https://example.test/article"
        },
        author: "Lovelace, Ada and Turing, Alan",
        title: "Example publication: with metadata",
        year: 2013
    });

    const references = [];
    assert.equal(addReference(references, result), true);
    assert.equal(references[0].type, "article");
    assert.equal(references[0].fields.doi, "10.1145/2380552.2380613");
    assert.ok(createBibtex(references).includes(
        "url = {https://example.test/article}"
    ));
});

test("DOI book chapters retain their container and map to incollection", async () => {
    const fakeFetch = async () => ({
        ok: true,
        json: async () => ({
            message: {
                type: "book-chapter",
                title: ["Chapter title"],
                author: [{ given: "Ada", family: "Lovelace" }],
                editor: [{ given: "Grace", family: "Hopper" }],
                "container-title": ["Collected Works"],
                publisher: "Example Press",
                issued: { "date-parts": [[2024]] },
                DOI: "10.1000/chapter"
            }
        })
    });

    const result = await fetchReferenceByDoi("10.1000/chapter", fakeFetch);

    assert.equal(result.type, "incollection");
    assert.equal(result.fields.booktitle, "Collected Works");
    assert.equal(result.fields.editor, "Hopper, Grace");
    assert.equal(result.fields.url, "https://doi.org/10.1000/chapter");
});

test("DOI dissertations map to thesis types and accept Crossref institution objects", async () => {
    const cases = [
        { degree: "Master of Science", type: "mastersthesis" },
        { degree: "Doctor of Philosophy", type: "phdthesis" }
    ];

    for (const { degree, type } of cases) {
        const fakeFetch = async () => ({
            ok: true,
            json: async () => ({
                message: {
                    type: "dissertation",
                    title: ["Research title"],
                    author: [{ given: "Ada", family: "Lovelace" }],
                    degree,
                    institution: [{ name: "Example University" }],
                    issued: { "date-parts": [[2024]] }
                }
            })
        });

        const result = await fetchReferenceByDoi("10.1000/thesis", fakeFetch);

        assert.equal(result.type, type);
        assert.equal(result.fields.school, "Example University");
        assert.equal(result.fields.type, degree);
    }
});

test("DOI references fall back to misc when mapped metadata is incomplete", async () => {
    const fakeFetch = async () => ({
        ok: true,
        json: async () => ({
            message: {
                type: "journal-article",
                title: ["Incomplete article"],
                issued: { "date-parts": [[2024]] }
            }
        })
    });

    const result = await fetchReferenceByDoi("10.1000/incomplete", fakeFetch);

    assert.equal(result.type, "misc");
    assert.equal(result.fields.title, "Incomplete article");
    assert.equal(result.fields.year, "2024");
    assert.equal(result.author, "");
});

test("Invalid DOI is rejected", async () => {
    await assert.rejects(
        fetchReferenceByDoi("not-a-doi"),
        /Virheellinen DOI/
    );
});

test("Missing publication is rejected", async () => {
    const fakeFetch = async () => ({
        ok: false
    });

    await assert.rejects(
        fetchReferenceByDoi("10.1145/2380552.2380613", fakeFetch),
        /tietoja ei löytynyt/
    );
});

test("Publication with missing metadata is rejected", async () => {
    const fakeFetch = async () => ({
        ok: true,
        json: async () => ({
            message: {
                title: ["Example publication"]
            }
        })
    });

    await assert.rejects(
        fetchReferenceByDoi("10.1145/2380552.2380613", fakeFetch),
        /puuttuu tarvittavia tietoja/
    );
});
