# Greetings from Outer Darkness

A mobile-first reading prototype with a cactOS command prompt. The three short pages are original sample text written for this demo. The postcard is concept art.

## Preview

Open `index.html` in a browser, or serve the project locally.

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Visit [the local preview](http://127.0.0.1:4173). The site uses plain HTML, CSS and JavaScript. No build step or external services are required.

## Explore

| Command | Destination |
| --- | --- |
| `read` or `1` | Chapter 1, a postcard and three sample pages |
| `play` or `2` | First Principles, an eight-sound lesson on “Chapter One” |
| `cache` or `3` | The Neffs Gondola postcard, with a downloadable front |
| `home` | Main menu |
| `help` or `?` | Command reference |

Tap the globe or hold and release anywhere outside the prompt to switch scripts. The reader also accepts the left and right arrow keys. The browser stores the reading position, script and type size locally when storage is available. Sound starts only on request.

## Editing

- The `#pages` children in `index.html` are the sample pages. Edit the English text in the elements marked `data-text`.
- The reader, lesson, command aliases and local preferences live in `app.js`. The globe in `planet.js` uses Shavian characters projected onto a sphere.
- Reformed Deseret uses Shavian for this prototype. The prompt displays phonetic spellings for known words. Unrecognized words stay in Latin script. The compact dictionary selects a single pronunciation per word, so context and dialect can require manual corrections.

To refresh the vocabulary after edits, download [kingsleyreadlexicon.tsv](https://github.com/Shavian-info/readlex/blob/main/kingsleyreadlexicon.tsv) and run the following command with its local path.

```sh
python3 tools/build_vocabulary.py /path/to/kingsleyreadlexicon.tsv
```

## Assets

The word list is derived from the [Read Lexicon](https://github.com/Shavian-info/readlex) under its [MIT license](assets/readlex-license.txt). Inter, IBM Plex Mono and Noto Sans Shavian are bundled with their [SIL Open Font Licenses](assets/fonts/). The Neffs Gondola postcard artwork was generated with OpenAI image generation.

The prototype has no accounts, checkout or server-side access controls. Files on a static host are publicly readable.
