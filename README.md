# Tutorials

A Hugo site of tutorials. Each tutorial is one page that a reader can follow with nothing else: it starts from zero, shows all the code that it needs, and explains the mechanisms with diagrams.

## Run the Site

mise installs the Hugo and Task versions that `mise.toml` gives.

```console
mise install
task serve
```

| Task | What it does |
| --- | --- |
| `task serve` | Serves the site at <http://localhost:1313/> and reloads the page when a file changes |
| `task build` | Builds the site into `public/`. A warning from Hugo stops the build. |
| `task pdf` | Builds the site, then prints each print page to a PDF file in `pdf/` (section Print the Tutorials) |
| `task steps` | Checks the step diagrams, and writes their players and images (section Step Diagrams) |
| `task clean` | Deletes the build output and the PDF files |

`task build BASE_URL=https://example.org/` builds the site for a host at that URL.

## Deploy the Site

The workflow `.github/workflows/deploy.yml` deploys the site to GitHub Pages after each push to `main`. It installs the tools from `mise.toml` and runs `task build` with the URL of the site. The Pages steps use the actions of GitHub, because they need the Pages tokens.

Before the first deploy, do these steps on GitHub one time:

1. Open **Settings** > **Pages** of the repository.
2. Set **Source** to **GitHub Actions**.

You can also start the workflow from the **Actions** tab.

## Print the Tutorials

A reader can print one tutorial, one series or all tutorials:

| To print | Do this |
| --- | --- |
| One tutorial | Select the print button at the top right of the tutorial, or use the print command of the browser |
| One series | Open the series page and select **Print all parts of the series**. The print page is `/print/series/<series>/`. |
| All tutorials | Select **Print all tutorials** on the home page. The print page is `/print/`. |

Each tutorial also has a print page at `/print/<tutorial>/`. The PDF files come from the print pages.

[How a Tutorial Becomes a Print Page and a PDF File](docs/print-pages-and-pdf-files.md) explains each step, the print styles, the script and the workflow, with diagrams.

On paper, a tutorial has these differences from the page on the screen:

- The colours are the light colours, also when the reader uses the dark theme.
- The contents rail and the buttons are not printed. In place of the player of a step diagram, the paper shows one image of the diagram and a numbered list of its steps.
- Each deep dive is open.
- Long code lines wrap, and wide tables use the width of the page.
- Each page has its number at the bottom.

A print page puts its tutorials on one page, in the order of the series. It starts with a list of contents, and each tutorial starts on a new sheet. It adds the name of the tutorial to each id, so two tutorials can have a section with the same name. A link to another tutorial on the same print page goes to that tutorial on the page. A link to a tutorial that is not on the page goes to the address of the site.

A print page has two page sizes:

| Address | Page size | For |
| --- | --- | --- |
| `/print/…/` | A4 | Paper and a computer screen |
| `/print/…/?phone` | 90 × 160 mm, the shape of a phone screen | A phone, with no zoom for the text |

At the phone size, the headings and the code are smaller, code breaks at any character, and each table shows each row as a list of label and value. A diagram keeps its layout, so the reader must zoom to read its labels.

### Make the PDF Files

`task pdf` needs Chrome or Chromium. The script `scripts/print-pdf.sh` serves `public/` on `127.0.0.1`, and prints each print page two times with headless Chrome, one time for each page size:

| File | Content |
| --- | --- |
| `pdf/all-tutorials.pdf`, `pdf/all-tutorials-phone.pdf` | All tutorials |
| `pdf/<series>.pdf`, `pdf/<series>-phone.pdf` | All parts of one series |
| `pdf/<tutorial>.pdf`, `pdf/<tutorial>-phone.pdf` | One tutorial |

Each PDF file has an outline: the headings of the tutorials, in a tree. Most PDF readers show the outline in a side panel, and a tap on a heading opens its page. Chrome makes the outline from the text of each heading as the page lays it out, so the print styles keep each space in a heading with `white-space: break-spaces`.

If the script does not find Chrome, set `CHROME` to its path. `CHROME_FLAGS` adds flags to each call of Chrome.

### Publish the PDF Files

The workflow `.github/workflows/pdf.yml` runs only when you start it from the **Actions** tab. It runs `task pdf` and uploads the PDF files as the artifact `pdf` of the run. You download the artifact from the page of the run. GitHub keeps an artifact for the time that the repository settings give, 90 days by default.

When you start the workflow with **release** selected, it also replaces the GitHub release `pdf` with a new release that holds the PDF files. Each file then has a fixed public address, for example `https://github.com/hpcsc/tutorials/releases/download/pdf/all-tutorials.pdf`. The release does not show as the latest release.

## Files

| Path | What it holds |
| --- | --- |
| `hugo.toml` | The site config. The content mount reads only the files of a tutorial, not its example project. |
| `mise.toml` | The versions of Hugo and Task |
| `Taskfile.yml` | The tasks to serve, build and clean the site, and to make the PDF files |
| `.github/workflows/deploy.yml` | The deploy to GitHub Pages |
| `.github/workflows/pdf.yml` | The PDF files, as an artifact of the run and, when you select it, on the release `pdf` |
| `scripts/steps.mjs` | Checks the step diagrams, and writes their players, their images, and the style and the script of the player |
| `scripts/print-pdf.sh` | Prints each print page to a PDF file with headless Chrome |
| `docs/print-pages-and-pdf-files.md` | How the print pages, the print styles and the PDF files work |
| `layouts/baseof.html` | The head of each page: the fonts and the shared CSS |
| `layouts/home.html` | A band for each series, then the catalog: a search field, the topic filters and a card for each tutorial, in the order of `weight` |
| `layouts/page.html` | A tutorial page: the title band, the contents rail, the sections and the links to the previous and next tutorial. In a series, the title band has a numbered link to each part. |
| `layouts/term.html` | The page of a series: its parts in order |
| `layouts/page.print.html`, `layouts/term.print.html`, `layouts/home.print.html` | The print pages of one tutorial, one series and all tutorials. The output format `print` in `hugo.toml` puts them under `/print/`. |
| `layouts/_partials/book.html` | A print page: the list of contents, then each tutorial |
| `layouts/taxonomy.html` | The list of all series |
| `layouts/404.html` | The page for an address that has no page, with a link to each tutorial |
| `layouts/_partials/` | The steps that turn the Markdown into the sections of a tutorial page |
| `layouts/_markup/` | How the page shows headings, code blocks, images and tables |
| `assets/css/base.css` | The styles of the home page and the styles that all tutorials share |
| `assets/css/steps.css`, `assets/js/steps.js` | The style and the script of the step diagrams. `task steps` writes both files. |
| `assets/js/page.js` | The copy buttons, the contents rail and the deep dives |
| `assets/js/home.js` | The search and the topic filters of the home page |
| `assets/js/theme.js` | The button that switches between the light and dark themes |
| `assets/js/print.js` | The print button, and the deep dives that open before a print and close after it |
| `content/<tutorial>/` | One folder for each tutorial |
| `content/series/<series>/_index.md` | The name, the short description and the intro text of a series |

The site has a light theme and a dark theme. It follows the colour scheme of the system until a reader selects a theme with the button at the top right. The browser stores that choice. Each colour variable in `base.css` holds both values in `light-dark()`.

## Add a Tutorial

Make a folder in `content/` with these files:

| File | What it holds |
| --- | --- |
| `index.md` | The tutorial |
| `images/` | The SVG diagrams |
| `steps/` | The step diagrams (section Step Diagrams) |
| The example project | Optional, with any folder name. Its tests check the code blocks of the tutorial. The site does not publish it, so the text must not refer to it. |

### What a Reader Needs

- **Start from zero.** The first section explains the problem, the idea and the smallest code that shows it, with one simple picture. It explains each word of the subject before the text uses it. Large examples and comparisons with other languages come later.
- **Show one small case from start to end first.** An early section walks through it with all its code, and with what the reader sees after each step. It ends with a table that says which section goes deeper into which part. Each later section takes one part, and starts with one to three sentences that link it to the text before.
- **Let complex code grow.** Show a large module or a large config in pieces, each with its reason, and the whole only when each line is known. Internals and comparisons with other languages come after the reader used the thing.
- **Make the page independent.** The reader has only the page. Each module that the text uses is on the page, or one sentence says what it does. A link to another tutorial gives more detail, and a reader can skip it.
- **Use a diagram when a picture helps.** A static SVG shows a structure. A step diagram shows a mechanism that changes over time. A table or a sentence is enough for a fact.

### The Front Matter

```yaml
---
title: "The Title"
linkTitle: Short name
deck: "The Subtitle"
topics: [Elixir, Event sourcing]
accent: red
series: [Elixir from another language]
weight: 3
---
```

| Field | What it does |
| --- | --- |
| `linkTitle` | The short name of the tutorial in the path of its series |
| `deck` | Optional. The subtitle below the title. |
| `topics` | The topic labels on the card and in the title band. The home page makes a filter for each topic. A topic label on a tutorial page opens the home page with that filter. |
| `accent` | Optional. `red` gives the card a red top bar and red topic labels. Without it, they are slate. |
| `series` | Optional. The series of the tutorial. The name must be the `title` of a series in `content/series/`. |
| `weight` | The position of the card on the home page and in its series, and the order of the previous and next links |

### A Series

A series is a list of tutorials to read in order. To make one:

1. Make `content/series/<series>/_index.md`. Its `title` is the name of the series. Its `description` is one line for the band on the home page. Its text is the intro of the series page.
2. Add `series: [<name>]` and a `linkTitle` to the front matter of each tutorial of the series.

The home page shows a band for each series, with the parts in the order of `weight`. A band that is 740 pixels wide or more shows the parts as a row of numbered steps. A narrower band shows them as a column, so a phone needs no horizontal scroll. Each card and each tutorial page shows the part, for example "Part 3 of 7". A tutorial page also has a numbered link to each part of its series. The previous and next links of a tutorial stay inside its series.

### The Card on the Home Page

Hugo makes the card from the tutorial, with no more front matter:

- The card shows the title, the `deck` and the first paragraph before `<!--more-->`.
- The facts are the reading time and the counts of numbered sections, step diagrams and deep dives.
- The search reads the title, the `deck`, the text, the topics and the section titles.

### The Markdown

The site reads the Markdown in these ways:

- The `# Title` line is for readers on GitHub. The page shows `title` and `deck` from the front matter.
- The paragraphs before `<!--more-->` go into the title band. The home page shows the first of them.
- The text between `<!--more-->` and the first `##` heading goes into the box above the sections.
- Each `## N. Title` heading starts a section of the page and an entry in the contents rail. A `##` heading without a number, such as `## Contents`, is for GitHub only. The page does not show its section.
- The `###` headings in a section are the subsections in the rail.
- On a screen narrower than 1100 pixels, the rail is a bar that stays at the top and shows the current section. A tap on the bar opens the list.
- A `###` heading inside `<details class="deep">` is a deep dive. The rail shows it in italics.
- The text `Section N` or `section N` becomes a link to section N.
- A link to `../other-tutorial/index.md#heading` becomes a link to that page. If that page does not exist, the build stops with an error.

### Step Diagrams

A step diagram shows a mechanism one step at a time. The reader selects **Next**, or **Play** to see all steps. The [step-diagrams](https://github.com/hpcsc/step-diagrams) library draws it from a JSON file. To add one:

1. Write `content/<tutorial>/steps/<name>.json`. The [format](https://github.com/hpcsc/step-diagrams/blob/main/docs/format.md) of the library describes each field. The `id` of the diagram must be `<name>`.
2. Build the diagram. `STEP_DIAGRAMS` is the path of a clone of the library:

   ```console
   STEP_DIAGRAMS=../step-diagrams task steps -- <tutorial>
   ```

3. Put the image into the text, on its own line. Use the `label` of the diagram as its text:

   ```markdown
   ![The label of the diagram](steps/<name>.svg)
   ```

4. Commit the `.json` file and the two files that the task wrote.

| File | What it is for |
| --- | --- |
| `<name>.json` | The source. The print pages also read the texts of the steps from it. |
| `<name>.html` | The player. The site puts it in place of the image. |
| `<name>.svg` | One step as an image, for GitHub and for print. It shows the last step, or the step that `"still": <number>` in the JSON file gives. |

`task steps` also writes `assets/css/steps.css` and `assets/js/steps.js` from the library, so that the site itself does not need the library or Node.

The site does not show Mermaid blocks. A Mermaid block in a tutorial stops the build with an error.
