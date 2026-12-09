*** Settings ***
Library           Browser
Suite Setup       New Browser    chromium    headless=${True}
Test Setup        Open Reference App
Test Teardown     Close Context

*** Test Cases ***
Uuden viitteen lomake näyttää ydinkentät ja tallentaa useita viitteitä
    Get Element Count    css=#reference-form    ==    1
    Get Element Count    css=#author    ==    1
    Get Element Count    css=#title    ==    1
    Get Element Count    css=#year    ==    1
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Eero Testaaja    Tietokantojen perusteet    2023
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    2
    Get Text    css=#reference-list li:nth-child(1)    ==    Aino Esimerkki. (2024). Ohjelmistotuotannon perusteet.
    Get Text    css=#reference-list li:nth-child(2)    ==    Eero Testaaja. (2023). Tietokantojen perusteet.

Tallennettu viite säilyy sivun päivityksen jälkeen
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Get Text    css=#reference-list li    ==    Aino Esimerkki. (2024). Ohjelmistotuotannon perusteet.
    Reload
    Get Text    css=#reference-list li    ==    Aino Esimerkki. (2024). Ohjelmistotuotannon perusteet.

Lomakkeen tyhjennys palauttaa oletusarvot
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Eero Testaaja    Tietokantojen perusteet    2023
    Click    css=#reference-form button[type="reset"]
    Get Property    css=#author    value    ==    ${EMPTY}
    Get Property    css=#title    value    ==    ${EMPTY}
    Get Property    css=#year    value    ==    2000
    Get Element Count    css=#reference-list li    ==    1
    Get Text    css=#reference-list li    ==    Aino Esimerkki. (2024). Ohjelmistotuotannon perusteet.

Samaa viitettä ei voi tallentaa kahdesti
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Get Text    css=#message    *=    viite on jo tallennettu
    Get Element Count    css=#reference-list li    ==    1

Artikkeliviite näyttää kaikki annetut ydintiedot
    Select Options By    css=#bibtex-type    label    @article
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Fill Text    css=#journal    Ohjelmistolehti
    Fill Text    css=#volume    12
    Fill Text    css=#number    3
    Fill Text    css=#pages    10--20
    Click    css=#reference-form button[type="submit"]
    Get Text    css=#reference-list li    ==    Aino Esimerkki. (2024). Ohjelmistotuotannon perusteet. Ohjelmistolehti, 12(3), 10–20.

Puuttuva tekijä estää tallentamisen
    Select Options By    css=#bibtex-type    label    @article
    Fill Reference    ${EMPTY}    Ohjelmistotuotannon perusteet    2024
    Fill Text    css=#journal    Ohjelmistolehti
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    0
    Get Element Count    css=#author:invalid    ==    1

Artikkelilta vaaditaan myös julkaisuvuosi
    Select Options By    css=#bibtex-type    label    @article
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    ${EMPTY}
    Fill Text    css=#journal    Ohjelmistolehti
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    0
    Get Element Count    css=#year:invalid    ==    1

Artikkelilta vaaditaan myös otsikko
    Select Options By    css=#bibtex-type    label    @article
    Fill Reference    Aino Esimerkki    ${EMPTY}    2024
    Fill Text    css=#journal    Ohjelmistolehti
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    0
    Get Element Count    css=#title:invalid    ==    1

Viitteen voi valita listasta ja tallentaa muokatut tiedot
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Click    css=#edit
    Click    css=#reference-list li a
    Get Text    css=#reference-editor > h1    ==    Muokkaa viitettä
    Get Property    css=#author    value    ==    Aino Esimerkki
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon jatkokurssi    2025
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    1
    Get Text    css=#reference-list li a    ==    Aino Esimerkki. (2025). Ohjelmistotuotannon jatkokurssi.

Viitteen poiston voi peruuttaa tai vahvistaa
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Click    css=#edit
    Click    css=#reference-list li button#delete
    Get Element Count    css=#confirm-delete-dialog[open]    ==    1
    Click    css=#cancel-delete-button
    Get Element Count    css=#reference-list li    ==    1
    Click    css=#reference-list li button#delete
    Click    css=#confirm-delete-button
    Get Element Count    css=#reference-list li    ==    0
    Get Text    css=#empty-reference-message    ==    Tallennettuja viitteitä ei ole.

BibTeX-vienti sisältää yhden tietueen jokaista tallennettua viitettä kohti
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Eero Testaaja    Tietokantojen perusteet    2023
    Click    css=#reference-form button[type="submit"]
    ${capture_script}=    Set Variable    () => { const createObjectURL = URL.createObjectURL.bind(URL); URL.createObjectURL = blob => { blob.text().then(text => { window.__exportedBibtex = text; }); return createObjectURL(blob); }; }
    Evaluate JavaScript    ${None}    ${capture_script}
    Click    css=#export-bibtex
    Wait Until Keyword Succeeds    3 sec    100 ms    Assert Export Was Captured
    ${export}=    Evaluate JavaScript    ${None}    () => window.__exportedBibtex
    ${entry_count}=    Evaluate JavaScript    ${None}    () => (window.__exportedBibtex.match(/^@/gm) || []).length
    Should Be Equal As Integers    ${entry_count}    2
    Should Contain    ${export}    Ohjelmistotuotannon perusteet
    Should Contain    ${export}    Tietokantojen perusteet

Suodatus näyttää vain osumat ja palauttaa koko listan poistuttaessa
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Aino Esimerkki    Ohjelmistotuotannon jatkokurssi    2023
    Click    css=#reference-form button[type="submit"]
    Click    css=#filter
    Fill Reference    aino    perusteet    2024
    Click    css=#reference-form button[type="submit"]
    Get Text    css=#filter-result    ==    1 / 2 viitettä
    Get Text    css=#reference-list li    ==    Aino Esimerkki. (2024). Ohjelmistotuotannon perusteet.
    Fill Text    css=#year    2022
    Click    css=#reference-form button[type="submit"]
    Get Text    css=#filter-result    ==    0 / 2 viitettä
    Get Element Count    css=#reference-list li    ==    0
    Click    css=#filter
    Get Element Count    css=#reference-list li    ==    2
    Get Property    css=#filter-result    hidden    ==    ${True}

Suodatus toimii erikseen tekijällä otsikolla ja julkaisuvuodella
    Fill Reference    Ada Lovelace    Algorithms Handbook    2022
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Grace Hopper    Compiler Design    2023
    Click    css=#reference-form button[type="submit"]
    Fill Reference    Alan Turing    Computing Machinery    2024
    Click    css=#reference-form button[type="submit"]
    Click    css=#filter
    Fill Reference    Grace    ${EMPTY}    ${EMPTY}
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    1
    Get Text    css=#reference-list li    ==    Grace Hopper. (2023). Compiler Design.
    Fill Reference    ${EMPTY}    Algorithms    ${EMPTY}
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    1
    Get Text    css=#reference-list li    ==    Ada Lovelace. (2022). Algorithms Handbook.
    Fill Reference    ${EMPTY}    ${EMPTY}    2024
    Click    css=#reference-form button[type="submit"]
    Get Element Count    css=#reference-list li    ==    1
    Get Text    css=#reference-list li    ==    Alan Turing. (2024). Computing Machinery.

Viitteen voi lisätä julkaisulinkillä
    Mock Crossref Response
    Fill Text    css=#publication-url    https://link.springer.com/article/10.1234/robot.test
    Click    css=#publication-link-form button[type="submit"]
    Get Text    css=#publication-message    *=    Viite tallennettu: Lovelace, Ada (2023). Simulated DOI reference
    Get Text    css=#reference-list li    ==    Lovelace, Ada. (2023). Simulated DOI reference. Test Journal. https://doi.org/10.1234/robot.test

Viitteen voi lisätä DOI-tunnisteella
    Mock Crossref Response
    Fill Text    css=#doi-input    10.1234/robot.test
    Click    css=#doi-form button[type="submit"]
    Get Text    css=#publication-message    *=    Viite tallennettu: Lovelace, Ada (2023). Simulated DOI reference
    Get Text    css=#reference-list li    ==    Lovelace, Ada. (2023). Simulated DOI reference. Test Journal. https://doi.org/10.1234/robot.test

*** Keywords ***
Open Reference App
    New Context
    New Page    ${APP_URL}

Mock Crossref Response
    ${mock_fetch}=    Set Variable    () => { window.fetch = async () => ({ ok: true, json: async () => ({ message: { type: "journal-article", title: ["Simulated DOI reference"], author: [{ given: "Ada", family: "Lovelace" }], "published-print": { "date-parts": [[2023]] }, "container-title": ["Test Journal"], DOI: "10.1234/robot.test" } }) }); }
    Evaluate JavaScript    ${None}    ${mock_fetch}

Assert Export Was Captured
    ${export}=    Evaluate JavaScript    ${None}    () => window.__exportedBibtex
    Should Not Be Empty    ${export}

Fill Reference
    [Arguments]    ${author}    ${title}    ${year}
    Fill Text    css=#author    ${author}
    Fill Text    css=#title    ${title}
    Fill Text    css=#year    ${year}
