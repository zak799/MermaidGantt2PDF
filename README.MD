
# MermaidGantt2PDF

Obsidian plugin to automatically export Mermaid GANTT charts to PDF when detected changes are made.

## Features

- Export rendered Mermaid Gantt charts as PDF.
- Automatically regenerate the PDF when Markdown files in the configured source folder are modified.
- Configure the source Markdown file path.
- Configure the PDF output location.
- Supports Mermaid Gantt charts generated through DataviewJS.

## Requirements

- Obsidian 1.5.0 or later.
- Dataview, if your Gantt chart is generated using DataviewJS.

## Installation

### Community plugins

1. Open Obsidian Settings.
2. Navigate to Community plugins.
3. Browse for MermaidGantt2PDF.
4. Install and enable the plugin.

### Manual installation

1. Download `main.js`, `manifest.json` and `styles.css` if included from the latest GitHub release.
2. Create a folder named `mermaidgantt2pdf` inside your vault's `.obsidian/plugins/` directory.
3. Place the downloaded files inside that folder.
4. Restart Obsidian.
5. Enable MermaidGantt2PDF under Community plugins.

## Configuration

Open Settings → Community plugins → MermaidGantt2PDF.

**Gantt chart location**

The path to the Markdown note containing your rendered DataviewJS Mermaid Gantt chart.

**PDF output location**

The path where the generated PDF will be saved.

## Usage

1. Open the configured Gantt chart note in Reading view.
2. Ensure Dataview has rendered the Mermaid Gantt chart.
3. The plugin exports the chart automatically when relevant Markdown files are modified.
4. Alternatively, run the `Export Mermaid Gantt to PDF` command from the command palette.

## Limitations

- The configured Gantt chart note must be open in Reading view for the chart to be captured.
- Automatic updates currently listen for modifications to Markdown files in the configured source folder.
- PDF output is generated from a rasterised image of the rendered SVG.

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

See the LICENSE file.
