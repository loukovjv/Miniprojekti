import {
    addReference,
    ensureReferenceIds,
    updateReference,
    createBibtex,
    filterReferences,
    extractPublicationDoi,
    fetchReferenceByDoi,
    BIBTEX_ENTRY_TYPES,
    getBibtexFieldLabel,
    validateBibtexEntry
} from "./referenceLogic.js";

const editor = document.querySelector("#reference-editor");
const form = document.querySelector("#reference-form");
const typeSelect = form.elements.namedItem("bibtexType");
const fieldsContainer = document.querySelector("#bibtex-fields");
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

function getFieldInput(name) {
    return form.elements.namedItem(name);
}

function getFieldValue(name) {
    return getFieldInput(name)?.value || "";
}

function renderBibtexFields(initialValues = null) {
    const values = initialValues || Object.fromEntries(
        [...fieldsContainer.querySelectorAll("input")].map(input => [
            input.name,
            input.value
        ])
    );
    const schema = BIBTEX_ENTRY_TYPES[typeSelect.value];
    const groupedFields = schema.requiredGroups.flat();
    const fieldNames = [
        ...new Set([
            ...schema.required,
            ...groupedFields,
            ...schema.optional
        ])
    ];

    fieldsContainer.replaceChildren();

    if (schema.requiredGroups.length > 0) {
        const groupHint = document.createElement("p");
        groupHint.className = "field-requirement-hint";
        groupHint.textContent = `Pakolliset vaihtoehdot: ${schema.requiredGroups
            .map(group => group.map(field => getBibtexFieldLabel(field)).join(" tai "))
            .join("; ")}.`;
        fieldsContainer.append(groupHint);
    }

    for (const fieldName of fieldNames) {
        const wrapper = document.createElement("p");
        const label = document.createElement("label");
        const input = document.createElement("input");
        const isRequired = schema.required.includes(fieldName);

        input.id = fieldName;
        input.name = fieldName;
        input.type = "text";
        input.required = isRequired && !filterModeOn;
        input.value = values[fieldName] ?? (fieldName === "year" ? "2000" : "");
        input.defaultValue = fieldName === "year" ? "2000" : "";

        label.htmlFor = fieldName;
        label.append(
            document.createTextNode(`${getBibtexFieldLabel(fieldName)} (${fieldName})`)
        );
        if (isRequired) {
            const marker = document.createElement("span");
            marker.className = "required-marker";
            marker.textContent = " *";
            label.append(marker);
        }

        wrapper.append(label, input);
        fieldsContainer.append(wrapper);
    }
}

function focusFirstBibtexField() {
    const firstField = getFieldInput("author") ||
        fieldsContainer.querySelector("input");
    firstField?.focus();
}

function setBibtexFieldRequirements(isFiltering = filterModeOn) {
    const schema = BIBTEX_ENTRY_TYPES[typeSelect.value];
    for (const input of fieldsContainer.querySelectorAll("input")) {
        input.required = !isFiltering && schema.required.includes(input.name);
    }
}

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
        (first.author || "").localeCompare(second.author || "", "fi")
    );

    for (const reference of sortedReferences) {
        const item = document.createElement("li");
        const authorText = document.createTextNode(reference.author
            ? `${reference.author}. `
            : "");
        const titleText = document.createElement("em");
        titleText.textContent = reference.title || reference.type || "misc";

        item.classList.toggle("new-reference", reference.id === newReferenceId);
        if (reference.year) {
            authorText.textContent += `(${reference.year}). `;
        }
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
        (first.author || "").localeCompare(second.author || "", "fi")
    );

    for (const reference of sortedReferences) {
        const item = document.createElement("li");
        item.className = "rivi";
        item.classList.toggle("new-reference", reference.id === newReferenceId);

        const link = document.createElement("a");
        link.href = "#";
        const authorText = document.createTextNode(reference.author
            ? `${reference.author}. `
            : "");
        const titleText = document.createElement("em");
        titleText.textContent = reference.title || reference.type || "misc";

        if (reference.year) {
            authorText.textContent += `(${reference.year}). `;
        }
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
    editor.classList.toggle("edit-mode", Boolean(isEditing));
    editor.classList.toggle("filter-mode", false);
    typeSelect.disabled = false;

    if (isEditing && reference) {
        typeSelect.value = BIBTEX_ENTRY_TYPES[reference.type]
            ? reference.type
            : "misc";
        renderBibtexFields(reference.fields || {
            author: reference.author || "",
            title: reference.title || "",
            year: reference.year || ""
        });
        setBibtexFieldRequirements(false);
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
        renderBibtexFields({});
    }
    setBibtexFieldRequirements(false);
}

/**
 * Updates the reference form state for filtering references.
 *
 * @param {boolean} isFiltering
 * @returns {void}
 */
function setFilterMode(isFiltering) {
    filterModeOn = isFiltering;
    typeSelect.disabled = isFiltering;
    setBibtexFieldRequirements(isFiltering);
    syncModeButtons();

    editor.classList.toggle("filter-mode", Boolean(isFiltering));
    editor.classList.toggle("edit-mode", false);

    if (isFiltering) {
        for (const input of fieldsContainer.querySelectorAll("input")) {
            input.value = "";
        }
        formHeader.textContent = "Suodata viitteitä";
        submitButton.textContent = "Suodata";
        return;
    }

    exitToNewReferenceMode();
}

function getBibtexEntryFromForm() {
    const schema = BIBTEX_ENTRY_TYPES[typeSelect.value];
    const fields = Object.fromEntries(
        [...new Set([
            ...schema.required,
            ...schema.requiredGroups.flat(),
            ...schema.optional
        ])].map(field => [field, getFieldValue(field)])
    );

    return {
        type: typeSelect.value,
        fields
    };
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
renderBibtexFields();
setFormMode(false);

editor.addEventListener("toggle", () => {
    if (editor.open) {
        focusFirstBibtexField();
    }
});

typeSelect.addEventListener("change", () => {
    renderBibtexFields();
});

form.addEventListener("reset", () => {
    queueMicrotask(() => {
        renderBibtexFields({});
        setBibtexFieldRequirements(filterModeOn);
        focusFirstBibtexField();
    });
});

form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (filterModeOn) {
        appliedFilter = {
            author: getFieldValue("author") || getFieldValue("editor"),
            title: getFieldValue("title") || getFieldValue("booktitle"),
            year: getFieldValue("year")
        };
        renderReferences();
        return;
    }

    const reference = getBibtexEntryFromForm();
    if (!validateBibtexEntry(reference)) {
        const schema = BIBTEX_ENTRY_TYPES[reference.type];
        const missingGroup = schema.requiredGroups.find(group =>
            !group.some(field => reference.fields[field].trim() !== "")
        );
        if (missingGroup) {
            const firstField = getFieldInput(missingGroup[0]);
            firstField.setCustomValidity(
                `Täytä vähintään yksi kentistä: ${missingGroup
                    .map(field => getBibtexFieldLabel(field))
                    .join(" tai ")}.`
            );
            firstField.reportValidity();
            firstField.setCustomValidity("");
        }
        message.textContent =
            "Täytä kaikki tämän BibTeX-tyypin pakolliset kentät.";
        return;
    }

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
        setBibtexFieldRequirements(false);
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