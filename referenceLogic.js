
/**
 * Required and optional fields for the standard BibTeX entry types.
 * Each requiredGroups group means at least one of its fields must be present.
 */
export const BIBTEX_ENTRY_TYPES = {
    article: {
        required: ["author", "title", "journal", "year"],
        requiredGroups: [],
        optional: ["volume", "number", "pages", "month", "note", "key"]
    },
    book: {
        required: ["title", "publisher", "year"],
        requiredGroups: [["author", "editor"]],
        optional: ["volume", "number", "series", "address", "edition", "month", "note", "key"]
    },
    booklet: {
        required: ["title"],
        requiredGroups: [],
        optional: ["author", "howpublished", "address", "month", "year", "note", "key"]
    },
    conference: {
        required: ["author", "title", "booktitle", "year"],
        requiredGroups: [],
        optional: ["crossref", "editor", "volume", "number", "series", "pages", "address", "month", "organization", "publisher", "note", "key"]
    },
    inbook: {
        required: ["title", "publisher", "year"],
        requiredGroups: [["author", "editor"], ["chapter", "pages"]],
        optional: ["volume", "number", "series", "type", "address", "edition", "month", "note", "key", "booktitle"]
    },
    incollection: {
        required: ["author", "title", "booktitle", "publisher", "year"],
        requiredGroups: [],
        optional: ["crossref", "editor", "volume", "number", "series", "type", "chapter", "pages", "address", "edition", "month", "note", "key"]
    },
    inproceedings: {
        required: ["author", "title", "booktitle", "year"],
        requiredGroups: [],
        optional: ["crossref", "editor", "volume", "number", "series", "pages", "address", "month", "organization", "publisher", "note", "key"]
    },
    manual: {
        required: ["title"],
        requiredGroups: [],
        optional: ["author", "organization", "address", "edition", "month", "year", "note", "key"]
    },
    mastersthesis: {
        required: ["author", "title", "school", "year"],
        requiredGroups: [],
        optional: ["type", "address", "month", "note", "key"]
    },
    misc: {
        required: [],
        requiredGroups: [],
        optional: ["author", "title", "howpublished", "month", "year", "note", "key"]
    },
    phdthesis: {
        required: ["author", "title", "school", "year"],
        requiredGroups: [],
        optional: ["type", "address", "month", "note", "key"]
    },
    proceedings: {
        required: ["title", "year"],
        requiredGroups: [],
        optional: ["editor", "volume", "number", "series", "address", "month", "organization", "publisher", "note", "key"]
    },
    techreport: {
        required: ["author", "title", "institution", "year"],
        requiredGroups: [],
        optional: ["type", "number", "address", "month", "note", "key"]
    },
    unpublished: {
        required: ["author", "title", "note"],
        requiredGroups: [],
        optional: ["month", "year", "key"]
    }
};

const BIBTEX_FIELD_LABELS = {
    address: "Julkaisupaikka",
    author: "Tekijä",
    booktitle: "Kirjan tai kokoelman nimi",
    chapter: "Luku",
    crossref: "Viite toiseen tietueeseen",
    doi: "DOI",
    edition: "Painos",
    editor: "Toimittaja",
    howpublished: "Julkaisutapa",
    institution: "Organisaatio",
    isbn: "ISBN",
    issn: "ISSN",
    journal: "Lehti",
    keywords: "Avainsanat",
    language: "Kieli",
    key: "Lajitteluavain",
    month: "Kuukausi",
    note: "Lisätieto",
    number: "Numero",
    organization: "Järjestävä organisaatio",
    pages: "Sivut",
    publisher: "Julkaisija",
    school: "Oppilaitos",
    series: "Sarja",
    title: "Otsikko",
    type: "Tyyppi",
    url: "URL",
    volume: "Vuosikerta",
    year: "Julkaisuvuosi"
};

export function getBibtexFieldLabel(field) {
    return BIBTEX_FIELD_LABELS[field] || field;
}

/**
 * Validates an entry against the required fields for its BibTeX type.
 *
 * @param {{type: string, fields: Record<string, string>}} entry
 * @returns {boolean}
 */
export function validateBibtexEntry(entry) {
    const schema = BIBTEX_ENTRY_TYPES[entry.type];
    if (!schema || !entry.fields || typeof entry.fields !== "object") {
        return false;
    }

    return schema.required.every(field =>
        String(entry.fields[field] || "").trim() !== ""
    ) && schema.requiredGroups.every(group =>
        group.some(field => String(entry.fields[field] || "").trim() !== "")
    );
}

/**
 * Checks whether the reference fields contain valid values.
 *
 * @param {string} author
 * @param {string} title
 * @param {string | number} year
 * @returns {boolean} True when all fields are valid.
 */
export function validateReference(author, title, year) {
    if (
        author.trim() === "" ||
        title.trim() === "" ||
        String(year).trim() === ""
    ) {
        return false;
    }

    const numericYear = Number(year);

    return (
        Number.isInteger(numericYear) &&
        numericYear >= 1 &&
        numericYear <= 9999
    );
}

/**
 * Checks whether a reference already exists in the reference collection.
 *
 * @param {Reference[]} references
 * @param {ReferenceInput} newReference
 * @returns {boolean} True when an identical reference exists.
 */
export function isDuplicate(references, newReference) {
    return references.some(reference =>
        reference.author.trim().toLowerCase() ===
            newReference.author.trim().toLowerCase() &&
        reference.title.trim().toLowerCase() ===
            newReference.title.trim().toLowerCase() &&
        Number(reference.year) === Number(newReference.year)
    );
}

/**
 * Assigns IDs to references that do not have a unique ID.
 *
 * @param {Reference[]} references
 * @returns {boolean} True when at least one ID was assigned.
 */
export function ensureReferenceIds(references) {
    const ids = new Set();
    let changed = false;

    for (const reference of references) {
        if (
            typeof reference.id !== "string" ||
            reference.id.trim() === "" ||
            ids.has(reference.id)
        ) {
            reference.id = globalThis.crypto.randomUUID();
            changed = true;
        }

        ids.add(reference.id);
    }

    return changed;
}

function referenceFields(reference) {
    return reference.fields || {
        author: reference.author,
        title: reference.title,
        year: String(reference.year)
    };
}

function normalizedFields(fields) {
    return JSON.stringify(Object.entries(fields)
        .filter(([, value]) => String(value).trim() !== "")
        .sort(([first], [second]) => first.localeCompare(second))
        .map(([field, value]) => [field, String(value).trim().toLowerCase()]));
}

function hasCompleteCoreFields(fields) {
    return Boolean(
        (fields.author || fields.editor) &&
        (fields.title || fields.booktitle) &&
        fields.year
    );
}

function isDuplicateEntry(references, fields, type) {
    const author = fields.author || fields.editor || "";
    const title = fields.title || fields.booktitle || "";
    const year = fields.year || "";

    return references.some(reference => {
        const existingFields = referenceFields(reference);
        const existingAuthor = existingFields.author || existingFields.editor || "";
        const existingTitle = existingFields.title || existingFields.booktitle || "";
        const existingYear = existingFields.year || "";

        if (
            hasCompleteCoreFields(fields) &&
            hasCompleteCoreFields(existingFields)
        ) {
            return isDuplicate([{
                author: existingAuthor,
                title: existingTitle,
                year: existingYear
            }], { author, title, year });
        }

        return (reference.type || "misc") === type &&
            normalizedFields(existingFields) === normalizedFields(fields);
    });
}

/**
 * Validates and adds a reference to the collection.
 *
 * @param {Reference[]} references
 * @param {ReferenceInput} newReference
 * @returns {boolean} True when the reference was added.
 */
export function addReference(references, newReference) {
    const hasBibtexFields = newReference.fields &&
        typeof newReference.type === "string";

    if (hasBibtexFields) {
        if (
            !validateBibtexEntry(newReference) ||
            isDuplicateEntry(references, newReference.fields, newReference.type)
        ) {
            return false;
        }

        const fields = Object.fromEntries(Object.entries(newReference.fields)
            .map(([field, value]) => [field, String(value).trim()])
            .filter(([, value]) => value !== ""));
        const author = fields.author || fields.editor || "";
        const title = fields.title || fields.booktitle || "";
        const year = fields.year || "";

        references.push({
            id: globalThis.crypto.randomUUID(),
            type: newReference.type,
            fields,
            author,
            title,
            year: Number.isInteger(Number(year)) && year !== ""
                ? Number(year)
                : year
        });
        return true;
    }

    if (
        !validateReference(newReference.author, newReference.title, newReference.year) ||
        isDuplicate(references, newReference)
    ) {
        return false;
    }

    references.push({
        id: globalThis.crypto.randomUUID(),
        author: newReference.author.trim(),
        title: newReference.title.trim(),
        year: Number(newReference.year)
    });

    return true;
}

/**
 * Validates and updates a reference without changing its ID or array position.
 *
 * @param {Reference[]} references
 * @param {string} id
 * @param {ReferenceInput} updatedReference
 * @returns {boolean} True when the reference was updated.
 */
export function updateReference(references, id, updatedReference) {
    const reference = references.find(item => item.id === id);
    if (!reference) {
        return false;
    }

    const otherReferences = references.filter(item => item.id !== id);
    const hasBibtexFields = updatedReference.fields &&
        typeof updatedReference.type === "string";

    if (hasBibtexFields) {
        if (
            !validateBibtexEntry(updatedReference) ||
            isDuplicateEntry(otherReferences, updatedReference.fields, updatedReference.type)
        ) {
            return false;
        }

        const fields = Object.fromEntries(Object.entries(updatedReference.fields)
            .map(([field, value]) => [field, String(value).trim()])
            .filter(([, value]) => value !== ""));
        const author = fields.author || fields.editor || "";
        const title = fields.title || fields.booktitle || "";
        const year = fields.year || "";

        Object.assign(reference, {
            type: updatedReference.type,
            fields,
            author,
            title,
            year: Number.isInteger(Number(year)) && year !== ""
                ? Number(year)
                : year
        });
        return true;
    }

    if (
        !validateReference(
            updatedReference.author,
            updatedReference.title,
            updatedReference.year
        ) ||
        isDuplicate(otherReferences, updatedReference)
    ) {
        return false;
    }

    Object.assign(reference, {
        author: updatedReference.author.trim(),
        title: updatedReference.title.trim(),
        year: Number(updatedReference.year)
    });

    return true;
}

/**
 * Formats a reference in APA 7 style using all available BibTeX fields.
 *
 * @param {Reference} reference
 * @returns {string} The formatted reference.
 */
export function formatReference(reference) {
    return formatReferenceParts(reference)
        .map(part => part.text)
        .join("")
        .trim();
}

/**
 * Returns formatted citation fragments so the UI can italicize APA-styled titles.
 *
 * @param {Reference} reference
 * @returns {Array<{text: string, italic: boolean}>}
 */
export function formatReferenceParts(reference) {
    const fields = reference.fields || {};
    const usedFields = new Set();
    const parts = [];
    const value = (field) => {
        const fallback = field === "author" || field === "title" || field === "year"
            ? reference[field]
            : "";
        return String(fields[field] ?? fallback ?? "").trim();
    };
    const markUsed = (...names) => names.forEach(name => usedFields.add(name));
    const append = (text, italic = false) => {
        if (text) {
            parts.push({ text, italic });
        }
    };
    const appendSentence = (text, italic = false) => {
        if (text) {
            append(`${/[.!?]$/.test(text) ? text : `${text}.`} `, italic);
        }
    };
    const appendTitle = (text, italic, modifiers = []) => {
        if (!text) {
            return;
        }
        append(text, italic);
        if (modifiers.length > 0) {
            append(` (${modifiers.join(", ")})`);
        }
        const ending = modifiers.length > 0
            ? modifiers[modifiers.length - 1]
            : text;
        append(`${/[.!?]$/.test(ending) ? "" : "."} `);
    };
    const publisherText = (publisherField, addressField = "address") => {
        const publisher = value(publisherField);
        const address = value(addressField);
        markUsed(publisherField);
        if (publisher && address) {
            markUsed(addressField);
        }
        return publisher
            ? `${publisher}${address ? ` (${address})` : ""}`
            : "";
    };
    const addContributor = (name, role = "") => {
        const contributor = value(name);
        markUsed(name);
        if (contributor) {
            appendSentence(`${contributor}${role ? ` (${role})` : ""}`);
        }
        return Boolean(contributor);
    };
    const title = value("title");
    const dateYear = value("year");
    const month = value("month");
    const monthNames = {
        jan: "January",
        feb: "February",
        mar: "March",
        apr: "April",
        may: "May",
        jun: "June",
        jul: "July",
        aug: "August",
        sep: "September",
        oct: "October",
        nov: "November",
        dec: "December"
    };
    const dateMonth = monthNames[month.toLowerCase()] || month;
    const date = dateYear
        ? `${dateYear}${dateMonth ? `, ${dateMonth}` : ""}`
        : dateMonth
            ? `n.d., ${dateMonth}`
            : "n.d.";
    const type = reference.type || "misc";
    const isProceedingsPaper = type === "conference" || type === "inproceedings";

    markUsed("year", "month", "title");
    addContributor("author");
    if (!value("author")) {
        const editor = value("editor");
        addContributor("editor", /(;|\band\b|&)/i.test(editor) ? "Eds." : "Ed.");
    }
    append(`(${date}). `);

    if (type === "article") {
        appendTitle(title, false);
        append(value("journal"), true);
        markUsed("journal");
        const volume = value("volume");
        const number = value("number");
        if (volume) {
            append(`, ${volume}`, true);
        }
        if (number) {
            append(`${volume ? "" : ", "}(${number})`);
        }
        if (volume || number) {
            markUsed("volume", "number");
        }
        const pages = value("pages");
        if (pages) {
            append(`, ${pages.replace(/--?/g, "–")}`);
            markUsed("pages");
        }
        append(". ");
    } else if (isProceedingsPaper || type === "inbook" || type === "incollection") {
        appendTitle(title, false);
        const editor = type === "inbook" ? "" : value("editor");
        const booktitle = value("booktitle");
        if (editor || booktitle) {
            append("In ");
            if (editor) {
                append(`${editor} (${/(;|\band\b|&)/i.test(editor) ? "Eds." : "Ed."}), `);
                markUsed("editor");
            }
            append(booktitle, true);
            markUsed("booktitle");
            const volume = value("volume");
            const number = value("number");
            const series = value("series");
            const containerDetails = [];
            if (volume) {
                containerDetails.push(`Vol. ${volume}`);
                markUsed("volume");
            }
            if (number) {
                containerDetails.push(`No. ${number}`);
                markUsed("number");
            }
            if (series) {
                containerDetails.push(series);
                markUsed("series");
            }
            if (containerDetails.length > 0) {
                append(` (${containerDetails.join(", ")})`, true);
            }
            const chapter = value("chapter");
            const pages = value("pages");
            const pageDetails = [];
            if (chapter) {
                pageDetails.push(`Chapter ${chapter}`);
                markUsed("chapter");
            }
            if (pages) {
                pageDetails.push(`pp. ${pages.replace(/--?/g, "–")}`);
                markUsed("pages");
            }
            if (pageDetails.length > 0) {
                append(` (${pageDetails.join(", ")})`);
            }
            const ending = pageDetails.length > 0
                ? pageDetails[pageDetails.length - 1]
                : containerDetails.length > 0
                    ? containerDetails[containerDetails.length - 1]
                    : booktitle;
            append(`${/[.!?]$/.test(ending) ? "" : "."} `);
        } else {
            const chapter = value("chapter");
            const pages = value("pages");
            const details = [];
            if (chapter) {
                details.push(`Chapter ${chapter}`);
                markUsed("chapter");
            }
            if (pages) {
                details.push(`pp. ${pages.replace(/--?/g, "–")}`);
                markUsed("pages");
            }
            if (details.length > 0) {
                append(`(${details.join(", ")}). `);
            }
        }
        appendSentence(publisherText("publisher"));
        appendSentence(value("organization"));
        markUsed("organization");
    } else if (type === "book" || type === "booklet" || type === "manual" ||
               type === "proceedings" || type === "phdthesis" ||
               type === "mastersthesis" || type === "techreport" ||
               type === "misc" || type === "unpublished") {
        const modifiers = [];
        const edition = value("edition");
        const volume = value("volume");
        const number = value("number");
        const series = value("series");
        const reportType = value("type");

        if (edition) {
            modifiers.push(/\b(ed\.?|edition|painos)\b/i.test(edition)
                ? edition
                : `${edition} ed.`);
            markUsed("edition");
        }
        if (volume) {
            modifiers.push(`Vol. ${volume}`);
            markUsed("volume");
        }
        if (number) {
            modifiers.push(`No. ${number}`);
            markUsed("number");
        }
        if (series) {
            modifiers.push(series);
            markUsed("series");
        }

        if (type === "mastersthesis" || type === "phdthesis") {
            const thesisKind = type === "mastersthesis"
                ? "Master's thesis"
                : "Doctoral dissertation";
            appendTitle(title, true);
            append(`[${reportType || thesisKind}${value("school")
                ? `, ${value("school")}`
                : ""}]. `);
            markUsed("type", "school");
        } else if (type === "techreport") {
            if (reportType) {
                modifiers.push(reportType);
                markUsed("type");
            }
            appendTitle(title, true, modifiers);
            appendSentence(publisherText("institution"));
        } else {
            appendTitle(title, true, modifiers);
            if (type === "unpublished") {
                append("[Unpublished manuscript]. ");
            }
            appendSentence(publisherText("publisher"));
            const organization = value("organization");
            const address = value("address");
            if (type === "manual" && organization) {
                appendSentence(address ? `${organization}, ${address}` : organization);
                markUsed("address");
            } else {
                appendSentence(organization);
            }
            markUsed("organization");
            appendSentence(value("howpublished"));
            markUsed("howpublished");
        }
    } else {
        appendTitle(title, true);
    }

    if (type === "booklet") {
        const address = value("address");
        if (address) {
            appendSentence(address);
            markUsed("address");
        }
    }

    const note = value("note");
    if (note) {
        appendSentence(note);
        markUsed("note");
    }

    const remainingFields = Object.entries(fields)
        .filter(([name, fieldValue]) =>
            !usedFields.has(name) && String(fieldValue).trim() !== ""
        )
        .map(([name, fieldValue]) => `${name}: ${String(fieldValue).trim()}`);
    if (remainingFields.length > 0) {
        appendSentence(`Lisätiedot: ${remainingFields.join("; ")}`);
    }

    return parts;
}


/**
 * Filters references by author, title and publication year.
 *
 * @param {Reference[]} references
 * @param {string} author
 * @param {string} title
 * @param {string} year
 * @returns {Reference[]}
 */
export function filterReferences(references, author, title, year) {
    return references.filter(reference =>
        reference.author.toLowerCase().includes(author.trim().toLowerCase()) &&
        reference.title.toLowerCase().includes(title.trim().toLowerCase()) &&
        (
            year.trim() === "" ||
            String(reference.year) === year.trim()
        )
    );
}


/**
 * Escapes special characters in BibTeX fields.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeBibtex(value) {
    const replacements = {
        "\\": "\\textbackslash{}",
        "{": "\\{",
        "}": "\\}",
        "#": "\\#",
        "$": "\\$",
        "%": "\\%",
        "&": "\\&",
        "_": "\\_",
        "~": "\\textasciitilde{}",
        "^": "\\textasciicircum{}"
    };

    return String(value).replace(/[\\{}#$%&_~^]/g, character =>
        replacements[character]
    );
}

/**
 * Converts saved references into BibTeX format.
 *
 * @param {Reference[]} references
 * @returns {string}
 */
export function createBibtex(references) {
    return references.map((reference, index) => {
        const fields = reference.fields || {
            author: reference.author,
            title: reference.title,
            year: reference.year
        };
        const keySource = fields.author || fields.editor || reference.author ||
            fields.title || reference.title || "reference";
        const entryType = BIBTEX_ENTRY_TYPES[reference.type]
            ? reference.type
            : "misc";
        const key = `${keySource}-${fields.year || reference.year || index + 1}-${index + 1}`
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9-]/g, "-")
            .replace(/-+/g, "-");

        if (!reference.fields) {
            return `@misc{${key},
  author = {${escapeBibtex(reference.author)}},
  title = {${escapeBibtex(reference.title)}},
  year = {${escapeBibtex(reference.year)}}
}`;
        }

        const bibtexFields = Object.entries(fields)
            .filter(([, value]) => String(value).trim() !== "")
            .map(([field, value]) => `  ${field} = {${escapeBibtex(value)}}`)
            .join(",\n");

        return `@${entryType}{${key},
${bibtexFields}
}`;
    }).join("\n\n");
}

/**
 * Extracts a DOI from a supported publisher URL.
 *
 * @param {string} url
 * @returns {string | null} DOI if the URL belongs to a supported publisher and contains a DOI.
 */
export function extractPublicationDoi(url) {
    try {
        const parsedUrl = new URL(url);
        const supportedHosts = [
            "dl.acm.org",
            "link.springer.com",
            "journals.sagepub.com"
        ];
        const hostname = parsedUrl.hostname.toLowerCase();

        if (!supportedHosts.some(host =>
            hostname === host || hostname.endsWith(`.${host}`)
        )) {
            return null;
        }

        const pathname = decodeURIComponent(parsedUrl.pathname);
        const match = pathname.match(/(10\.\d{4,9}\/.+)$/i);

        return match ? match[1].replace(/\/+$/, "") : null;
    } catch {
        return null;
    }
}


/**
 * Fetches publication metadata from Crossref using a DOI.
 *
 * @param {string} doi
 * @param {Function} fetchFunction
 * @returns {Promise<{type: string, fields: Record<string, string>, author: string, title: string, year: string | number}>}
 */
export async function fetchReferenceByDoi(doi, fetchFunction = fetch) {
    const cleanDoi = doi.trim();

    if (!/^10\.\d{4,9}\/\S+$/i.test(cleanDoi)) {
        throw new Error("Virheellinen DOI-tunniste.");
    }

    const url = `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`;

    const response = await fetchFunction(url);

    if (!response.ok) {
        throw new Error("Julkaisun tietoja ei löytynyt DOI-tunnisteella.");
    }

    const data = await response.json();
    const work = data.message;
    const sourceType = String(work.type || "").toLowerCase();
    const title = [
        firstCrossrefValue(work.title),
        firstCrossrefValue(work.subtitle)
    ].filter(Boolean).join(": ");
    const author = formatCrossrefContributors(work.author);
    const editor = formatCrossrefContributors(work.editor);

    const dateFields = [
        "published-print",
        "published-online",
        "issued",
        "published"
    ];

    let year = "";
    let month = "";

    for (const field of dateFields) {
        const dateParts = work[field]?.["date-parts"]?.[0];

        if (dateParts?.[0] !== undefined && dateParts?.[0] !== null) {
            year = String(dateParts[0]);
            const monthNumber = Number(dateParts[1]);
            if (monthNumber >= 1 && monthNumber <= 12) {
                month = [
                    "jan", "feb", "mar", "apr", "may", "jun",
                    "jul", "aug", "sep", "oct", "nov", "dec"
                ][monthNumber - 1];
            }
            break;
        }
    }

    if (!title || !year) {
        throw new Error("Julkaisun tiedoista puuttuu tarvittavia tietoja.");
    }

    const dissertationDescription = [
        firstCrossrefValue(work["degree"]),
        firstCrossrefValue(work["dissertation-type"])
    ].filter(Boolean).join(" ").toLowerCase();
    const typeByCrossrefType = {
        "journal-article": "article",
        "book": "book",
        "edited-book": "book",
        "monograph": "book",
        "reference-book": "book",
        "book-chapter": "incollection",
        "proceedings-article": "inproceedings",
        "proceedings": "proceedings",
        "report": "techreport",
        "report-series": "techreport",
        "posted-content": "unpublished"
    };
    let type = sourceType === "dissertation"
        ? dissertationDescription.includes("master")
            ? "mastersthesis"
            : "phdthesis"
        : typeByCrossrefType[sourceType] || "misc";
    const containerTitle = firstCrossrefValue(work["container-title"]);
    const doiValue = firstCrossrefValue(work.DOI) || cleanDoi;
    const fields = {};
    const addField = (name, value) => {
        const normalized = String(value || "").trim();
        if (normalized) {
            fields[name] = normalized;
        }
    };

    addField("author", author);
    addField("editor", editor);
    addField("title", title);
    addField("year", year);
    addField("month", month);
    addField("journal", type === "article" ? containerTitle : "");
    addField(
        "booktitle",
        ["inbook", "incollection", "inproceedings"].includes(type)
            ? containerTitle
            : ""
    );
    addField("series", firstCrossrefValue(work["series-title"]) ||
        firstCrossrefValue(work["collection-title"]));
    addField("volume", firstCrossrefValue(work.volume));
    addField(
        "number",
        type === "techreport"
            ? firstCrossrefValue(work.number) || firstCrossrefValue(work["report-number"])
            : firstCrossrefValue(work.issue)
    );
    addField(
        "pages",
        firstCrossrefValue(work.page) || firstCrossrefValue(work["article-number"])
    );
    addField("publisher", firstCrossrefValue(work.publisher));
    addField(
        "address",
        firstCrossrefValue(work["publisher-location"]) ||
            firstCrossrefValue(work["publisher-place"])
    );
    addField("edition", firstCrossrefValue(work["edition-number"]));
    addField("institution", crossrefNames(work.institution));
    addField("organization", crossrefNames(work.organization));
    addField("school", type === "mastersthesis" || type === "phdthesis"
        ? crossrefNames(work.institution) || firstCrossrefValue(work.publisher)
        : "");
    addField("type", type === "techreport"
        ? firstCrossrefValue(work["report-type"])
        : type === "mastersthesis" || type === "phdthesis"
            ? firstCrossrefValue(work["dissertation-type"]) ||
                firstCrossrefValue(work.degree)
            : "");
    addField("isbn", crossrefList(work.ISBN));
    addField("issn", crossrefList(work.ISSN));
    addField("doi", doiValue);
    addField("url", firstCrossrefValue(work.URL) || `https://doi.org/${doiValue}`);
    addField("keywords", crossrefList(work.subject));
    addField("language", firstCrossrefValue(work.language));
    addField("note", firstCrossrefValue(work.note));

    if (type !== "misc" && !validateBibtexEntry({ type, fields })) {
        type = "misc";
    }

    const referenceAuthor = fields.author || fields.editor || "";
    const numericYear = Number(year);

    return {
        type,
        fields,
        author: referenceAuthor,
        title,
        year: Number.isInteger(numericYear) ? numericYear : year
    };
}

function firstCrossrefValue(value) {
    if (Array.isArray(value)) {
        return firstCrossrefValue(value[0]);
    }
    if (typeof value === "string" || typeof value === "number") {
        return String(value).trim();
    }
    if (value && typeof value === "object" && typeof value.name === "string") {
        return value.name.trim();
    }
    return "";
}

function formatCrossrefContributors(people) {
    if (!Array.isArray(people)) {
        return "";
    }

    return people.map(person => {
        if (person.family && person.given) {
            return `${person.family}, ${person.given}`;
        }
        return person.family || person.given || person.name || "";
    }).filter(Boolean).join(" and ");
}

function crossrefNames(values) {
    if (!Array.isArray(values)) {
        return firstCrossrefValue(values);
    }
    return values.map(value =>
        firstCrossrefValue(value && typeof value === "object" ? value.name : value)
    ).filter(Boolean).join("; ");
}

function crossrefList(values) {
    if (!Array.isArray(values)) {
        return firstCrossrefValue(values);
    }
    return values.map(firstCrossrefValue).filter(Boolean).join("; ");
}
