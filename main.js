import {
    addReference,
    ensureReferenceIds,
    updateReference,
    createBibtex,
    filterReferences,
    extractPublicationDoi,
    fetchReferenceByDoi
} from "./referenceLogic.js";

const editor = document.querySelector("#reference-editor");
const form = document.querySelector("#reference-form");
const author = form.elements.namedItem("author");
const title = form.elements.namedItem("title");
const year = form.elements.namedItem("year");
const formHeader = document.querySelector("#reference-editor > h1");
const submitButton = document.querySelector("#reference-form > button");
const message = document.querySelector("#message");
const referenceList = document.querySelector("#reference-list");
const filterResult = document.querySelector("#filter-result");
const emptyMessage = document.querySelector("#empty-reference-message");
const editButton = document.querySelector("#edit");
const exportButton = document.querySelector("#export-bibtex");
const filterButton = document.querySelector("#filter");
const publicationLinkForm = document.querySelector("#publication-link-form");
const publicationUrlInput = document.querySelector("#publication-url");
const publicationMessage = document.querySelector("#publication-message");
const doiForm = document.querySelector("#doi-form");
const doiInput = document.querySelector("#doi-input");
const confirmDeleteDialog = document.querySelector("#confirm-delete-dialog");
const confirmDeleteMessage = document.querySelector("#confirm-delete-message");
const cancelDeleteButton = document.querySelector("#cancel-delete-button");
const confirmDeleteButton = document.querySelector("#confirm-delete-button");

let editModeOn = false;
let editingReferenceId = null;
let filterModeOn = false;
let appliedFilter = null;
let saveFeedbackTimeout;
let pendingDeleteResolve = null;

/** @type {Reference[]} */
let references = [];

try {
    references = JSON.parse(localStorage.getItem("references") || "[]");
    if (!Array.isArray(references)) {
        references = [];
    }
} catch {
    references = [];
}

if (ensureReferenceIds(references)) {
    localStorage.setItem("references", JSON.stringify(references));
}

/**
 * Updates button labels and disabled states so only one mode is active at a time.
 *
 * @returns {void}
 */
function syncModeButtons() {
    editButton.textContent = editModeOn
        ? "Pois muokkaustilasta"
        : "Muokkaa viitteitä";
    filterButton.textContent = filterModeOn
        ? "Pois suodatustilasta"
        : "Suodata viitteitä";

    editButton.disabled = filterModeOn;
    filterButton.disabled = editModeOn;
}

/**
 * Renders all saved references as a sorted APA 7 reference list.
 *
 * @returns {void}
 */
function renderReferences(referencesToRender = references, newReferenceId = null) {
    referenceList.replaceChildren();
    syncModeButtons();

    const visibleReferences = appliedFilter
        ? filterReferences(referencesToRender, appliedFilter.author, appliedFilter.title, appliedFilter.year)
        : referencesToRender;
    filterResult.textContent = appliedFilter
        ? `${visibleReferences.length} / ${references.length} viitettä`
        : "";
    filterResult.hidden = !appliedFilter;

    const sortedReferences = [...visibleReferences].sort((first, second) =>
        first.author.localeCompare(second.author, "fi")
    );

    for (const reference of sortedReferences) {
        const item = document.createElement("li");
        const authorText = document.createTextNode(
            `${reference.author}. (${reference.year}). `
        );
        const titleText = document.createElement("em");
        titleText.textContent = reference.title;

        item.classList.toggle("new-reference", reference.id === newReferenceId);
        item.append(authorText, titleText, ".");
        referenceList.append(item);
    }

    emptyMessage.hidden = sortedReferences.length !== 0;

    if (sortedReferences.length === 0) {
        emptyMessage.textContent = references.length === 0
            ? "Tallennettuja viitteitä ei ole."
            : "Hakuehdoilla ei löytynyt viitteitä.";
    }
}

/**
 * Renders all saved references as a sorted APA 7 reference list as clickable links.
 *
 * @returns {void}
 */
function renderReferencesEditMode(newReferenceId = null) {
    referenceList.replaceChildren();
    syncModeButtons();

    const sortedReferences = [...references].sort((first, second) =>
        first.author.localeCompare(second.author, "fi")
    );

    for (const reference of sortedReferences) {
        const item = document.createElement("li");
        item.className = "rivi";
        item.classList.toggle("new-reference", reference.id === newReferenceId);

        const link = document.createElement("a");
        link.href = "#";
        const authorText = document.createTextNode(
            `${reference.author}. (${reference.year}). `
        );
        const titleText = document.createElement("em");
        titleText.textContent = reference.title;

        link.append(authorText, titleText, ".");
        link.addEventListener("click", (event) => {
            event.preventDefault();
            setFormMode(true, reference);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Poista";
        deleteButton.id = "delete";
        deleteButton.addEventListener("click", async () => {
            const confirmed = await requestDeleteConfirmation(reference);
            if (!confirmed) {
                return;
            }

            const index = references.indexOf(reference);
            if (index !== -1) {
                references.splice(index, 1);
                localStorage.setItem("references", JSON.stringify(references));
                message.textContent = `Viite (${reference.author}) poistettu.`;
            }
            if (editingReferenceId === reference.id) {
                setFormMode(false);
            }
            renderReferencesEditMode();
        });

        item.append(link, deleteButton);
        referenceList.append(item);
    }

    emptyMessage.hidden = sortedReferences.length !== 0;
}

/**
 * Updates the reference form state for creating a new or editing an existing reference.
 *
 * @param {boolean} isEditing
 * @param {Reference | null} [reference]
 * @returns {void}
 */
function setFormMode(isEditing, reference = null, shouldResetForm = false) {
    author.required = true;
    title.required = true;
    year.required = true;

    editor.classList.toggle("edit-mode", Boolean(isEditing));
    editor.classList.toggle("filter-mode", false);

    if (isEditing && reference) {
        author.value = reference.author;
        title.value = reference.title;
        year.value = reference.year;
        editingReferenceId = reference.id;
        formHeader.textContent = "Muokkaa viitettä";
        submitButton.textContent = "Tallenna muutokset";
        return;
    }

    editingReferenceId = null;
    formHeader.textContent = "Uusi viite";
    submitButton.textContent = "Tallenna viite";

    if (shouldResetForm) {
        form.reset();
    } else {
        author.value = "";
        title.value = "";
        year.value = "2000";
    }
}

/**
 * Updates the reference form state for filtering references.
 *
 * @param {boolean} isFiltering
 * @returns {void}
 */
function setFilterMode(isFiltering) {
    filterModeOn = isFiltering;
    author.required = !isFiltering;
    title.required = !isFiltering;
    year.required = !isFiltering;
    syncModeButtons();

    editor.classList.toggle("filter-mode", Boolean(isFiltering));
    editor.classList.toggle("edit-mode", false);

    if (isFiltering) {
        author.value = "";
        title.value = "";
        year.value = "";
        formHeader.textContent = "Suodata viitteitä";
        submitButton.textContent = "Suodata";
        return;
    }

    exitToNewReferenceMode();
}

/**
 * Resets back to normal "Uusi viite" mode from any active mode.
 *
 * @returns {void}
 */
function exitToNewReferenceMode() {
    editModeOn = false;
    filterModeOn = false;
    appliedFilter = null;
    setFormMode(false, null, false);
    renderReferences();
}

/**
 * Opens a modal confirmation dialog for deleting a reference.
 *
 * @param {Reference} reference
 * @returns {Promise<boolean>}
 */
function requestDeleteConfirmation(reference) {
    if (!confirmDeleteDialog || typeof confirmDeleteDialog.showModal !== "function") {
        return Promise.resolve(
            window.confirm(
                `Haluatko varmasti poistaa viitteen: ${reference.author} (${reference.year}) — ${reference.title}?`
            )
        );
    }

    if (pendingDeleteResolve) {
        pendingDeleteResolve(false);
        pendingDeleteResolve = null;
    }

    confirmDeleteMessage.textContent =
        `Haluatko varmasti poistaa viitteen: ${reference.author} (${reference.year}) — ${reference.title}?`;

    return new Promise((resolve) => {
        pendingDeleteResolve = resolve;
        confirmDeleteDialog.showModal();
        cancelDeleteButton.focus();
    });
}

cancelDeleteButton.addEventListener("click", () => {
    confirmDeleteDialog.close("cancel");
});

confirmDeleteButton.addEventListener("click", () => {
    confirmDeleteDialog.close("confirm");
});

confirmDeleteDialog.addEventListener("click", (event) => {
    if (event.target === confirmDeleteDialog) {
        confirmDeleteDialog.close("cancel");
    }
});

confirmDeleteDialog.addEventListener("close", () => {
    const confirmed = confirmDeleteDialog.returnValue === "confirm";
    const resolve = pendingDeleteResolve;
    pendingDeleteResolve = null;
    if (resolve) {
        resolve(confirmed);
    }
});

renderReferences();
setFormMode(false);

editor.addEventListener("toggle", () => {
    if (editor.open) {
        author.focus();
    }
});

form.addEventListener("reset", () => {
    queueMicrotask(() => {
        if (filterModeOn) {
            author.value = "";
            title.value = "";
            year.value = "";
        } else {
            author.value = "";
            title.value = "";
            year.value = "2000";
        }
        author.focus();
    });
});

form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (filterModeOn) {
        appliedFilter = {
            author: author.value,
            title: title.value,
            year: year.value
        };
        renderReferences();
        return;
    }

    const reference = {
        author: author.value,
        title: title.value,
        year: year.value
    };

    const isEditing = editingReferenceId !== null;
    const saved = isEditing
        ? updateReference(references, editingReferenceId, reference)
        : addReference(references, reference);

    if (!saved) {
        message.textContent =
            "Tarkista lomakkeen tiedot tai viite on jo tallennettu.";
        return;
    }

    localStorage.setItem("references", JSON.stringify(references));
    const newReferenceId = isEditing ? null : references.at(-1).id;
    if (editModeOn) {
        renderReferencesEditMode(newReferenceId);
    } else {
        renderReferences(references, newReferenceId);
    }

    const saveMessage = isEditing ? "Viite päivitetty" : "Viite tallennettu";
    message.textContent = saveMessage;
    clearTimeout(saveFeedbackTimeout);
    saveFeedbackTimeout = setTimeout(() => {
        if (message.textContent === saveMessage) {
            message.textContent = "";
        }
        referenceList.querySelector(".new-reference")?.classList.remove("new-reference");
    }, 3000);
    setFormMode(false);
});

editButton.addEventListener("click", (event) => {
    event.preventDefault();
    if (filterModeOn) {
        return;
    }

    if (!editModeOn) {
        editModeOn = true;
        author.required = true;
        title.required = true;
        year.required = true;
        formHeader.textContent = "Muokkaa viitettä";
        submitButton.textContent = "Tallenna muutokset";
        editor.classList.add("edit-mode");
        editor.classList.remove("filter-mode");
        renderReferencesEditMode();
        return;
    }

    editModeOn = false;
    editor.classList.remove("edit-mode");
    setFormMode(false, null, false);
    renderReferences();
});

filterButton.addEventListener("click", () => {
    if (editModeOn) {
        return;
    }

    if (!filterModeOn) {
        setFilterMode(true);
        return;
    }

    setFilterMode(false);
});

exportButton.addEventListener("click", () => {
    if (references.length === 0) {
        message.textContent = "Ei tallennettuja viitteitä vietäväksi.";
        return;
    }

    const bibtex = createBibtex(references);
    const blob = new Blob([bibtex], {
        type: "application/x-bibtex;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "viitteet.bib";
    document.body.append(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    message.textContent = "BibTeX-tiedosto ladattu onnistuneesti!";
});

/**
 * Fetches publication information and saves it as a reference.
 *
 * @param {string} doi
 * @returns {Promise<void>}
 */
async function addReferenceFromDoi(doi) {
    publicationMessage.textContent = "Haetaan julkaisun tietoja...";

    try {
        const reference = await fetchReferenceByDoi(doi);

        const saved = addReference(references, reference);

        if (!saved) {
            publicationMessage.textContent =
                "Viite on jo tallennettu tai sen tiedot eivät ole kelvolliset.";
            return;
        }

        localStorage.setItem("references", JSON.stringify(references));

        if (editModeOn) {
            renderReferencesEditMode();
        } else {
            renderReferences();
        }

        publicationMessage.textContent =
            `Viite tallennettu: ${reference.author} (${reference.year}). ${reference.title}`;
    } catch (error) {
        publicationMessage.textContent =
            error.message || "Julkaisun tietojen hakeminen epäonnistui.";
    } finally {
        publicationUrlInput.value = "";
        doiInput.value = "";
    }
}

/**
 * Handles supported publisher link submission.
 */
publicationLinkForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const doi = extractPublicationDoi(publicationUrlInput.value.trim());

    if (!doi) {
        publicationMessage.textContent =
            "Virheellinen linkki. Anna ACM-, Springer- tai SAGE-julkaisulinkki, joka sisältää DOI-tunnisteen.";
        return;
    }

    await addReferenceFromDoi(doi);
});

/**
 * Handles direct DOI submission.
 */
doiForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const doi = doiInput.value.trim();

    await addReferenceFromDoi(doi);
});