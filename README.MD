# MermaidGantt2PDF

Automatically export Mermaid Gantt charts in Obsidian to PDF when changes are detected.

## Features

- Automatically exports rendered Mermaid Gantt charts to PDF.
- Detects changes to Markdown files in the configured source folder.
- Supports manual export through the Obsidian command palette.
- Configurable Gantt source and PDF output locations.
- Generates PDF files directly inside your vault.

## Requirements

- Obsidian 1.5.0 or later.
- Dataview plugin.
- A Mermaid Gantt chart rendered inside a DataviewJS block.

## Installation

1. Download `main.js` and `manifest.json` from a GitHub release.
2. Create `.obsidian/plugins/mermaid-gantt-to-pdf/` in your vault.
3. Place both files inside that directory.
4. Restart Obsidian.
5. Enable MermaidGantt2PDF under Community plugins.

## Configuration

Open Settings → Community plugins → MermaidGantt2PDF.

**Gantt chart location**

The Markdown note containing your DataviewJS Gantt chart.

Default: `Planning/1 Year/GANTT v1.md`

**PDF output location**

The destination of the generated PDF.

Default: `Planning/1 Year/GANTT.pdf`

## Usage

Open the configured Gantt note in Reading view.

When a Markdown file in the source folder is modified, the plugin schedules an export after a short delay.

You can also use the command palette and select **Export Mermaid Gantt to PDF** to export manually.

## Development

Install dependencies:

```bash
npm install
```

Build:

```bash
npm run build
```

Production build:

```bash
npm run version
```

## License

MIT