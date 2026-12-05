# Tutorials

A Hugo site of interactive tutorials. Each tutorial is one page with an example project, a live model of the example, and widgets beside the text.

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
| `task clean` | Deletes the build output |

`task build BASE_URL=https://example.org/` builds the site for a host at that URL.

## Deploy the Site

The workflow `.github/workflows/deploy.yml` deploys the site to GitHub Pages after each push to `main`. It installs the tools from `mise.toml` and runs `task build` with the URL of the site. The Pages steps use the actions of GitHub, because they need the Pages tokens.

Before the first deploy, do these steps on GitHub one time:

1. Open **Settings** > **Pages** of the repository.
2. Set **Source** to **GitHub Actions**.

You can also start the workflow from the **Actions** tab.

## Files

| Path | What it holds |
| --- | --- |
| `hugo.toml` | The site config. The content mount reads only the files of a tutorial, not its example project. |
| `mise.toml` | The versions of Hugo and Task |
| `Taskfile.yml` | The tasks to serve, build and clean the site |
| `.github/workflows/deploy.yml` | The deploy to GitHub Pages |
| `layouts/baseof.html` | The head of each page: the fonts and the shared CSS |
| `layouts/home.html` | The catalog: a search field, the topic filters and a card for each tutorial, in the order of `weight` |
| `layouts/page.html` | A tutorial page: the title band, the model band, the contents rail, the sections and the links to the previous and next tutorial |
| `layouts/404.html` | The page for an address that has no page, with a link to each tutorial |
| `layouts/_partials/` | The steps that turn the Markdown into the sections of a tutorial page |
| `layouts/_markup/` | How the page shows headings, code blocks, images and tables |
| `assets/css/base.css` | The styles of the home page and the styles that all tutorials share |
| `assets/js/page.js` | The copy buttons, the contents rail and the deep dives |
| `assets/js/home.js` | The search and the topic filters of the home page |
| `assets/js/theme.js` | The button that switches between the light and dark themes |
| `content/<tutorial>/` | One folder for each tutorial |

The site has a light theme and a dark theme. It follows the colour scheme of the system until a reader selects a theme with the button at the top right. The browser stores that choice. Each colour variable in `base.css` holds both values in `light-dark()`.

## Add a Tutorial

Make a folder in `content/` with these files:

| File | What it holds |
| --- | --- |
| `index.md` | The tutorial |
| `images/` | The SVG diagrams |
| `widgets.html` | The model band and the widgets, each after a `<!-- @name -->` marker |
| `app.js` | The script of the model and the widgets |
| `tutorial.css` | The styles of this tutorial only |
| The example project | Any folder name. The site does not read it. |

### The Front Matter

```yaml
---
title: "The Title"
deck: "The Subtitle"
topics: [Elixir, Event sourcing]
accent: red
weight: 3
---
```

| Field | What it does |
| --- | --- |
| `deck` | Optional. The subtitle below the title. |
| `topics` | The topic labels on the card and in the title band. The home page makes a filter for each topic. A topic label on a tutorial page opens the home page with that filter. |
| `accent` | Optional. `red` gives the card a red top bar and red topic labels. Without it, they are slate. |
| `weight` | The position of the card on the home page, and the order of the previous and next links |

### The Card on the Home Page

Hugo makes the card from the tutorial, with no more front matter:

- The card shows the title, the `deck` and the first paragraph before `<!--more-->`.
- The facts are the reading time and the counts of numbered sections, widget markers and deep dives.
- The search reads the title, the `deck`, the text, the topics and the section titles.

### The Markdown

The site reads the Markdown in these ways:

- The `# Title` line is for readers on GitHub. The page shows `title` and `deck` from the front matter.
- The paragraphs before `<!--more-->` go into the title band. The home page shows the first of them.
- The text between `<!--more-->` and the first `##` heading goes into the box above the sections.
- Each `## N. Title` heading starts a section of the page and an entry in the contents rail. A `##` heading without a number, such as `## Contents`, is for GitHub only. The page does not show its section.
- The `###` headings in a section are the subsections in the rail.
- A `###` heading inside `<details class="deep">` is a deep dive. The rail shows it in italics.
- The text `Section N` or `section N` becomes a link to section N.
- A link to `../other-tutorial/index.md#heading` becomes a link to that page.

### Widgets

To put a widget into the text, write its marker on its own line, with an empty line before and after it:

```markdown
<!-- @w-json -->
```

GitHub does not show the marker. The site puts the widget from `widgets.html` in its place. If a marker has no widget, the build stops with an error.

The widget `desk` is special. The page shows it in the model band below the title.

The site does not show Mermaid blocks. Put a widget marker before the Mermaid block. GitHub then shows the diagram, and the site shows the widget.
