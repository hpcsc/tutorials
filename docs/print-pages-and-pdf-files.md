# How a Tutorial Becomes a Print Page and a PDF File

Hugo makes two forms of each tutorial from the same Markdown: the page on the screen, and a print page. The browser prints either form with the print styles in `assets/css/base.css`. The script `scripts/print-pdf.sh` prints the print pages to PDF files with headless Chrome, and the workflow `.github/workflows/pdf.yml` publishes the files.

This document explains each step and the reason for each rule. For how to use the print pages and the PDF files, read the section "Print the Tutorials" of the [README](../README.md#print-the-tutorials).

## Contents

1. [The Path From Markdown to Paper](#1-the-path-from-markdown-to-paper)
2. [Two Output Formats](#2-two-output-formats)
3. [A Widget on Paper](#3-a-widget-on-paper)
4. [One Page for Many Tutorials](#4-one-page-for-many-tutorials)
5. [The Print Styles](#5-the-print-styles)
6. [The Print Script of the Browser](#6-the-print-script-of-the-browser)
7. [The PDF Files](#7-the-pdf-files)
8. [The Outline of a PDF File](#8-the-outline-of-a-pdf-file)
9. [The Workflow](#9-the-workflow)
10. [Limits](#10-limits)
11. [Check a Change](#11-check-a-change)

## 1. The Path From Markdown to Paper

```mermaid
flowchart LR
    md["content/TUTORIAL/index.md<br>content/TUTORIAL/widgets.html"] --> hugo["Hugo build"]
    hugo --> page["Tutorial page<br>/TUTORIAL/"]
    hugo --> print["Print pages<br>/print/..."]
    page -->|"print command of the browser"| paper["Paper, or a PDF file<br>from the browser"]
    print -->|"print command of the browser"| paper
    print -->|"scripts/print-pdf.sh<br>with headless Chrome"| pdf["pdf/*.pdf<br>A4 and phone size"]
    pdf -->|"workflow pdf.yml"| artifact["Artifact pdf of the run"]
    pdf -->|"workflow pdf.yml<br>with the release input"| release["GitHub release pdf"]
```

| File | What it does for print |
| --- | --- |
| `hugo.toml` | Adds the output format `print` to the home page, each tutorial and each series |
| `layouts/page.print.html`, `layouts/term.print.html`, `layouts/home.print.html` | Give the list of tutorials for the print page of one tutorial, one series and all tutorials |
| `layouts/_partials/book.html` | Writes a print page: the cover, the list of contents, then each tutorial |
| `layouts/_partials/book-part.html` | Writes one tutorial on a print page |
| `layouts/_partials/book-links.html` | Changes the ids and the links of one tutorial, so that the tutorials on one page do not collide |
| `layouts/_partials/book-sections.html` | Writes the numbered sections of one tutorial for a list of contents |
| `layouts/_partials/tutorial-body.html` | Puts each widget, or its print form, in place of its marker |
| `layouts/_partials/print-widget.html` | Writes the print form of a widget: a note, and an image when the widget has one |
| `layouts/_partials/printer.html` | The print button |
| `layouts/_partials/table.html` | The markup of a table, for both output formats |
| `assets/css/base.css` | The print styles, the page sizes and the page number |
| `assets/js/print.js` | The print button, the phone size, and the deep dives during a print |
| `scripts/print-pdf.sh` | Prints each print page to a PDF file, in two sizes |
| `.github/workflows/pdf.yml` | Runs the script on GitHub, and publishes the files |

## 2. Two Output Formats

An output format is a second HTML file that Hugo writes for a page, with its own layout. `hugo.toml` adds the format `print`:

```toml
[outputFormats.print]
mediaType = 'text/html'
baseName = 'index'
path = 'print'
isHTML = true
notAlternative = true

[outputs]
home = ['html', 'print']
page = ['html', 'print']
term = ['html', 'print']
```

`path = 'print'` puts each print page under `/print/`:

| Page | Address on the screen | Print address | Layout of the print page |
| --- | --- | --- | --- |
| A tutorial | `/elixir/` | `/print/elixir/` | `layouts/page.print.html` |
| A series | `/series/elixir-from-another-language/` | `/print/series/elixir-from-another-language/` | `layouts/term.print.html` |
| The home page | `/` | `/print/` | `layouts/home.print.html` |

Each print layout calls `book.html` with a list of tutorials. The layout of the home page lists the tutorials of each series in the order of the series, then each tutorial that is not in a series.

A template finds the address of the print page with `.OutputFormats.Get "print"`. The series page, the series band on the home page and the catalog of the home page use it for their print links.

### The Table Hook of the Print Format

Hugo uses the same markup hooks for both output formats, with one exception. In Hugo 0.156, a page of the format `print` did not use `layouts/_markup/render-table.html`. Goldmark then wrote a plain `<table>` with no `.tw` wrapper and no `.stack` class. The plain text of the two formats also differed, so the reading times of the print pages were longer.

`layouts/_markup/render-table.print.html` is the table hook for the format `print`. Both hooks call the partial `table.html`, so both formats write the same tables.

## 3. A Widget on Paper

A widget is interactive, so paper cannot show it. `tutorial-body.html` writes a print form after each widget. `print-widget.html` makes the print form, inside `<div class="print-only">`:

```mermaid
flowchart TD
    marker["A widget marker in index.md"] --> body["tutorial-body.html"]
    body -->|"tutorial page"| both["The widget<br>and its print form"]
    body -->|"print page, book mode"| only["The print form only"]
    both --> styles["On paper, the print styles hide the widget<br>and show the print form"]
    styles --> form
    only --> form["The print form, from print-widget.html"]
    form --> image{"Has the widget<br>data-print-image?"}
    image -->|"yes"| figure["The static image,<br>then the note"]
    image -->|"no"| noteText["The note: the title<br>and the online address"]
```

The note takes these values from the HTML of the widget:

| Value | From |
| --- | --- |
| The title | The first `h2`, `h3` or `h4` |
| The address | The address of the tutorial, and the first `id` of the widget as the fragment |
| The image | The attribute `data-print-image`, a path in the folder of the tutorial |
| The text of the image for a screen reader | The attribute `data-print-alt` |

On the screen, `.print-only` is hidden. A print page writes no widget, only the print forms, so the class `.book` shows them on the screen too.

A print page writes no widget for two reasons. The widgets of two tutorials can use the same ids, for example `desk` and `model`. The script of each tutorial also finds its elements by id, so two scripts on one page find the wrong elements. A print page loads no `app.js`.

The loan flow widget of the Commanded tutorial draws a diagram that the text needs. Its root element has a print image:

```html
<figure class="w seqbox" id="seq" data-print-image="images/loan-flow.svg" data-print-alt="The loan flow in two cases ...">
```

## 4. One Page for Many Tutorials

A print page for a series or for all tutorials has this structure:

```mermaid
flowchart TD
    cover["Cover: title, number of tutorials,<br>reading time, intro"] --> contents["Contents: each tutorial<br>and its numbered sections"]
    contents --> part1["Part 1: header, about box, sections"]
    part1 --> part2["Part 2: on a new sheet"]
    part2 --> more["... each part on a new sheet"]
```

The print page of one tutorial has no cover. Its header has the list of contents of that tutorial.

### Ids and Links

Two tutorials can have sections with the same name, for example "Exercises" and "From Python". On one page, two elements with the same id break the links to them. `book-links.html` changes the HTML of each tutorial in these steps:

| Step | Before | After | Why |
| --- | --- | --- | --- |
| 1. Add the name of the tutorial to each id | `id="exercises"` | `id="elixir--exercises"` | Each id is unique on the page |
| 2. Add it to each link inside the tutorial | `href="#exercises"` | `href="#elixir--exercises"` | The link goes to the changed id |
| 3. Add it to each `aria-labelledby` | `aria-labelledby="exercises-h"` | `aria-labelledby="elixir--exercises-h"` | A screen reader finds the label |
| 4. Change a link to a tutorial on the page | `href="/elixir/#tasks"` | `href="#elixir--tasks"` | The link stays on the page and in the PDF file |
| 5. Change a link to a tutorial that is not on the page | `href="/ecto/"` | `href="https://tutorials.pnguyen.au/ecto/"` | A PDF file has no site around it |
| 6. Open each deep dive | `<details class="deep">` | `<details class="deep" open>` | A browser prints no content of a closed `details` element |

```mermaid
flowchart TD
    ref["A link in a tutorial"] --> inside{"Does it go to a place<br>in the same tutorial?"}
    inside -->|"yes"| prefix["Add the name of the tutorial<br>to the fragment"]
    inside -->|"no"| onpage{"Is the target tutorial<br>on this print page?"}
    onpage -->|"yes"| local["Go to the target<br>on this print page"]
    onpage -->|"no"| site["Go to the address<br>of the target on the site"]
```

The cover and the list of contents use the same names: the list links to `#elixir` for a tutorial, and to `#elixir--1-five-ideas-that-change-how-you-write-code` for a section.

## 5. The Print Styles

The print styles are at the end of `assets/css/base.css`. The browser uses them on paper and in a PDF file, for the tutorial pages and the print pages:

```mermaid
flowchart TD
    all["The screen rules of base.css"] --> media{"Is the medium print?"}
    media -->|"no"| screen["The page on the screen"]
    media -->|"yes"| print["The rules in @media print:<br>light colours, hidden parts,<br>wrapped code, page breaks"]
    print --> phone{"Has the html element<br>the class phone?"}
    phone -->|"no"| a4["A print page uses the page a4.<br>A tutorial page uses the paper<br>that the reader selects."]
    phone -->|"yes"| small["The phone rules: the page phone,<br>smaller headings and code,<br>tables as lists"]
```

### The Rules in @media print

| Rule | Selector and declaration | Why |
| --- | --- | --- |
| Light colours | `:root,:root[data-theme]{color-scheme:light}` | Each colour variable holds two values in `light-dark()`. The light value prints on white paper, also when the reader uses the dark theme. |
| Hide the parts for the screen | `.theme,.printer,.toc,.pager,.copy,.desk,.w,.dots,.crumb,.screen-only,footer{display:none!important}` | Buttons, the rail and the widgets have no use on paper |
| Show the print forms | `.print-only{display:block}` | The notes and the print images of the widgets |
| One column | `.layout,.book-body{display:block;...}` | The page is narrower than the screen |
| Wrap code | `.code pre{white-space:pre-wrap;font-size:8pt;line-height:1.4}` | A scroll box cuts long lines on paper. The line box of `pre` uses the font size and the line height of `pre`, so a small `code` inside a large `pre` still gets tall lines. |
| Print backgrounds | `print-color-adjust:exact` on code, the about box and the summary of a deep dive | By default, a browser prints no backgrounds |
| Wide tables and images | `.tw,.figs{overflow:visible}`, `.figs img{min-width:0}`, `td:first-child code{white-space:normal}` | A scroll box cuts the content on paper |
| Page breaks | `h2,h3,h4,summary{break-after:avoid}`, `tr,figure,.print-note{break-inside:avoid}`, `.book-part{break-before:page}` | A heading stays with its text, and each tutorial starts on a new sheet |
| Headings | `h1,h2,h3{white-space:break-spaces}`, `h2{display:block}` | Chrome keeps each space of a heading in the outline (section 8) |
| Deep dives | `details.deep>summary::before{display:none}` | The open and close sign has no use on paper |

### Page Size and Page Number

```css
@page{margin:16mm 15mm 18mm;@bottom-center{content:counter(page);font:9pt Inter,system-ui,sans-serif;color:#5a6670}}
@page a4{size:A4}
@page phone{size:90mm 160mm;margin:7mm 6mm 10mm}
```

```css
body:has(.book){page:a4}
.phone body:has(.book){page:phone}
```

- `@page` with no name applies to each printed page. Its margin box `@bottom-center` writes the page number.
- `a4` and `phone` are named pages. The property `page` selects a named page for an element and its content.
- Only a print page has the class `.book`, so only a print page gets a page size. A tutorial page prints on the paper that the reader selects in the print dialog.
- The page `phone` has the shape of a phone screen. It also has smaller margins, and it keeps the page number from `@page`.

### The Phone Rules

The class `phone` on the `html` element turns on these rules. `print.js` adds the class when the address has `?phone`.

| Rule | Why |
| --- | --- |
| `.phone h1{font-size:18pt}`, `.phone h2{font-size:13pt}` | A long title fits on a narrow page |
| `.phone .code pre,.phone .code code{font-size:7.5pt;word-break:break-all}` | Code breaks at any character, so a line keeps its indentation. With a break at a space, the indentation stays on one line and the code starts at the left edge on the next line. |
| `.phone .stack ...` | Each row of a table shows as a list of label and value. The labels come from `data-l`, which a script in `baseof.html` sets on each cell. |

The site has the same table layout for a narrow screen, in `@media(max-width:600px)`. In the tests, Chrome did not use that rule in print at the phone size. Therefore the phone rules have their own copy of the table layout.

### Screen Rules for the Print Parts

| Selector | What it styles |
| --- | --- |
| `.printer` | The print button beside the theme button |
| `.print-link` | The links to the print pages on the series page and the home page |
| `.print-only`, `.book .print-only` | Hidden on a tutorial page, visible on a print page |
| `.print-note`, `.online` | The note of a widget, and the line with the online address |
| `.book .in`, `.book-body`, `.book-part`, `.book-contents` | The layout of a print page on the screen |

## 6. The Print Script of the Browser

`assets/js/print.js` runs on each tutorial page and each print page:

```mermaid
sequenceDiagram
    actor Reader
    participant Browser
    participant Script as print.js
    Script->>Browser: When the address has ?phone, add the class phone to html
    Reader->>Browser: Select the print button, or the print command
    Browser->>Script: beforeprint
    Script->>Browser: Open each closed details element, and keep a list of them
    Browser->>Reader: Print preview, then paper or a PDF file
    Browser->>Script: afterprint
    Script->>Browser: Close each details element of the list
```

Headless Chrome also sends `beforeprint`. A print page does not need the script for the deep dives, because `book-links.html` writes each deep dive open.

## 7. The PDF Files

`task pdf` runs `task build`, then `scripts/print-pdf.sh`:

```mermaid
sequenceDiagram
    participant Task as task pdf
    participant Hugo
    participant Server as python3 http.server
    participant Chrome as Headless Chrome
    Task->>Hugo: task build
    Hugo-->>Task: public/, with the print pages
    Task->>Server: Serve public/ on 127.0.0.1:8137
    loop For each print page
        Task->>Chrome: Print /print/NAME/
        Chrome->>Server: Get the page, the CSS, the scripts and the images
        Chrome-->>Task: pdf/NAME.pdf, size A4
        Task->>Chrome: Print /print/NAME/?phone
        Chrome-->>Task: pdf/NAME-phone.pdf, size 90 x 160 mm
    end
    Task->>Server: Stop the server
```

The script uses a local server, not `file://` addresses. The pages use addresses that start with `/`, such as `/css/base.css` and `/elixir/images/node-schedulers.svg`. With `file://`, these addresses point to the root of the disk.

Each call of Chrome has these flags:

| Flag | Why |
| --- | --- |
| `--headless` | Chrome runs with no window |
| `--user-data-dir` with a new folder | Each call has its own profile, so a Chrome that runs on the same computer does not interfere |
| `--no-pdf-header-footer` | Chrome adds no date, title and local address to each page. The page number comes from `@page`. |
| `--generate-pdf-document-outline` | The PDF file gets an outline (section 8) |
| `--run-all-compositor-stages-before-draw`, `--virtual-time-budget=15000` | Chrome waits for the fonts and the scripts before it prints |
| `--print-to-pdf` | The path of the PDF file. It must be absolute, because Chrome puts a relative path in the folder where Chrome starts. |
| `$CHROME_FLAGS` | More flags from the environment, for example `--no-sandbox` on a system where the sandbox of Chrome cannot start |

The script finds Chrome in this order: the variable `CHROME`, then `google-chrome`, `google-chrome-stable`, `chromium` and `chromium-browser` on the `PATH`, then Google Chrome in `/Applications` on macOS.

## 8. The Outline of a PDF File

With `--generate-pdf-document-outline`, Chrome writes the headings of the page as an outline. A PDF reader shows the outline in a side panel, and a tap on an entry opens its page.

Chrome takes the text of each entry from the layout of the heading, not from the text of the HTML. A space that the layout does not draw is not in the entry. Chrome also does not use `aria-label` for the outline. These are the results of tests with Chrome:

| Heading on the page | Entry in the outline |
| --- | --- |
| A flex `h2`, with a space between the number and the title | `1Five Ideas That Change How You Write Code` |
| A title that wraps to a second line | `When to Use a Process in Elixir,and When a Module Is Enough` |
| `white-space: break-spaces`, with the space before a title that starts with code | `3do ... end in Detail` |
| `white-space: break-spaces`, the space inside `.num`, and `display: block` | `1 Five Ideas That Change How You Write Code` |

Therefore the print styles give the headings `white-space: break-spaces`, and `render-heading.html` puts the space after the number inside the number element. On the screen, the space is at the end of a line in a flex item, so it takes no width.

## 9. The Workflow

`.github/workflows/pdf.yml` runs only when a person starts it from the **Actions** tab:

```mermaid
sequenceDiagram
    actor You
    participant Actions as GitHub Actions
    participant Print as Job print
    participant Release as Job release
    You->>Actions: Run workflow, with release selected or clear
    Actions->>Print: Start
    Print->>Print: Check out, install Hugo and Task with mise, run task pdf
    Print-->>Actions: Artifact pdf, with the 24 files
    alt release is selected
        Actions->>Release: Start
        Release->>Actions: Download the artifact pdf
        Release->>Release: Delete the release pdf and its tag
        Release->>Release: Create the release pdf with the files, at the commit of the run
    end
```

| Job | Permission | What it does |
| --- | --- | --- |
| `print` | `contents: read` | Runs `task pdf` on `ubuntu-latest`, which has Chrome and Python. Uploads the files as the artifact `pdf`. |
| `release` | `contents: write` | Runs only when the input `release` is selected. Replaces the release `pdf`, which is not the latest release. |

The artifact is on the page of the run. Only a person who is signed in to GitHub can download it, and GitHub deletes it after the time in the settings of the repository, 90 days by default. The files of the release have fixed public addresses, for example `https://github.com/hpcsc/tutorials/releases/download/pdf/all-tutorials-phone.pdf`.

To start the workflow, a person needs the right to run workflows in the repository. A token without that right gets `HTTP 403` from `gh workflow run`.

## 10. Limits

- Chrome cannot write the page number of each part in the list of contents, because it does not support `target-counter()`. The entries of the list and of the outline are links.
- At the phone size, a diagram keeps its layout, so the reader must zoom to read its labels.
- On paper, a widget is a note. Only a widget with `data-print-image` gives content to the paper.
- At the phone size, a table row that does not fit on the rest of a page moves to the next page, and leaves a gap.
- Only Chrome printed the pages in the tests. Another browser can give other page breaks, and a browser with no support for margin boxes prints no page numbers.

## 11. Check a Change

After a change to the print styles, the print layouts or the script, do these checks:

1. Run `task build`. A warning stops the build.
2. Open `/print/series/elixir-from-another-language/` in Chrome. Then open it again with `?phone` at the end.
3. Open the print preview of a tutorial page and of a print page, and look at a deep dive, a table, a code block and a widget note.
4. Run `task pdf`, and open one A4 file and one phone file. Look at the outline in the side panel of the PDF reader.
5. On a print page with many tutorials, check that no id repeats, and that each link that starts with `#` has a target on the page.
