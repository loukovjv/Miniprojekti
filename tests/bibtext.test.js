
import { test } from "node:test";
import assert from "node:assert/strict";

import { createBibtex } from "../referenceLogic.js";

test("One reference is converted to BibTeX format", () => {
    const references = [
        {
            id: "123",
            author: "Matti Meikäläinen",
            title: "Ohjelmoinnin salat",
            year: 2024
        }
    ];

    const expected = `@misc{Matti-Meikalainen-2024-1,
  author = {Matti Meikäläinen},
  title = {Ohjelmoinnin salat},
  year = {2024}
}`;

    assert.equal(createBibtex(references), expected);
});


test("Multiple references are converted to BibTeX format", () => {
    const references = [
        {
            id: "123",
            author: "Matti Meikäläinen",
            title: "Ohjelmoinnin salat",
            year: 2024
        },
        {
            id: "456",
            author: "Minni Hiiri",
            title: "Neulepipot",
            year: 2001
        }
    ];

    const expected = `@misc{Matti-Meikalainen-2024-1,
  author = {Matti Meikäläinen},
  title = {Ohjelmoinnin salat},
  year = {2024}
}

@misc{Minni-Hiiri-2001-2,
  author = {Minni Hiiri},
  title = {Neulepipot},
  year = {2001}
}`;

    assert.equal(createBibtex(references), expected);
});

test("Special characters are escaped in BibTeX", () => {
    const references = [
        {
            id: "123",
            author: "A & B",
            title: "C#_%",
            year: 2024
        }
    ];

    const expected = `@misc{A-B-2024-1,
  author = {A \\& B},
  title = {C\\#\\_\\%},
  year = {2024}
}`;

    assert.equal(createBibtex(references), expected);
});

test("Empty reference list returns an empty string", () => {
    assert.equal(createBibtex([]), "");
});