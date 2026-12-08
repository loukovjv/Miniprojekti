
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

/**
 * Validates and adds a reference to the collection.
 *
 * @param {Reference[]} references
 * @param {ReferenceInput} newReference
 * @returns {boolean} True when the reference was added.
 */
export function addReference(references, newReference) {
    if (!validateReference(
        newReference.author,
        newReference.title,
        newReference.year
    )) {
        return false;
    }

    if (isDuplicate(references, newReference)) {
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
    if (
        !validateReference(
            updatedReference.author,
            updatedReference.title,
            updatedReference.year
        )
    ) {
        return false;
    }

    const reference = references.find(item => item.id === id);
    const duplicateExists = isDuplicate(
        references.filter(item => item.id !== id),
        updatedReference
    );
    if (!reference || duplicateExists) {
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
 * Formats a reference in APA 7 style.
 *
 * @param {Reference} reference
 * @returns {string} The formatted reference.
 */
export function formatReference(reference) {
    return `${reference.author}. (${reference.year}). ${reference.title}.`;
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
        const key = `${reference.author}-${reference.year}-${index + 1}`
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9-]/g, "-")
            .replace(/-+/g, "-");

        return `@misc{${key},
  author = {${escapeBibtex(reference.author)}},
  title = {${escapeBibtex(reference.title)}},
  year = {${escapeBibtex(reference.year)}}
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
 * @returns {Promise<{author: string, title: string, year: string}>}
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

    const title = work.title?.[0];

    const author = work.author
        ?.map((person) => {
            if (person.family && person.given) {
                return `${person.family}, ${person.given}`;
            }

            return person.family || person.given || person.name;
        })
        .filter(Boolean)
        .join("; ");

    const dateFields = [
        "published-print",
        "published-online",
        "issued",
        "published"
    ];

    let year = null;

    for (const field of dateFields) {
        const dateParts = work[field]?.["date-parts"]?.[0];

        if (dateParts?.[0]) {
            year = dateParts[0];
            break;
        }
    }

    if (!author || !title || !year) {
        throw new Error("Julkaisun tiedoista puuttuu tarvittavia tietoja.");
    }

    return {
        author,
        title,
        year: String(year)
    };
}
