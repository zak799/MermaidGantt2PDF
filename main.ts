
import {
    App,
    MarkdownView,
    Notice,
    Plugin,
    PluginSettingTab,
    Setting,
    TFile
} from "obsidian";

interface PluginSettings {
    ganttFilePath: string;
    outputPdfPath: string;
}

const DEFAULT_SETTINGS: PluginSettings = {
    ganttFilePath: "Planning/1 Year/GANTT v1.md",
    outputPdfPath: "Planning/1 Year/GANTT.pdf"
};

export default class MermaidGantt2PDF extends Plugin {
    settings: PluginSettings = { ...DEFAULT_SETTINGS };
    private exportTimer: number | undefined;
    private exporting = false;
    private lastSvg = "";

    async onload() {
        const data: unknown = await this.loadData();
        const saved = typeof data === "object" && data !== null
            ? data as Record<string, unknown>
            : {};

        this.settings = {
            ganttFilePath: typeof saved.ganttFilePath === "string"
                ? saved.ganttFilePath
                : DEFAULT_SETTINGS.ganttFilePath,
            outputPdfPath: typeof saved.outputPdfPath === "string"
                ? saved.outputPdfPath
                : DEFAULT_SETTINGS.outputPdfPath
        };

        this.addSettingTab(new MermaidGanttSettingTab(this.app, this));

        this.addCommand({
            id: "export-mermaid-gantt-pdf",
            name: "Export Mermaid Gantt to PDF",
            callback: () => this.exportChart()
        });

        this.registerEvent(
            this.app.vault.on("modify", file => {
                if (!(file instanceof TFile) || file.extension !== "md") {
                    return;
                }

                const folder = this.sourceFolder();

                if (
                    file.path === this.settings.ganttFilePath ||
                    (folder !== "" && file.path.startsWith(`${folder}/`))
                ) {
                    this.scheduleExport();
                }
            })
        );

        this.scheduleExport();
    }

    onunload() {
        if (this.exportTimer !== undefined) {
            window.clearTimeout(this.exportTimer);
        }
    }

    async saveSettings() {
        await this.saveData(this.settings);
        this.lastSvg = "";
        this.scheduleExport();
    }

    private sourceFolder(): string {
        const parts = this.settings.ganttFilePath.split("/");
        parts.pop();
        return parts.join("/");
    }

    private scheduleExport() {
        if (this.exportTimer !== undefined) {
            window.clearTimeout(this.exportTimer);
        }

        this.exportTimer = window.setTimeout(() => {
            void this.exportChart();
        }, 4000);
    }

    private getRenderedSvg(): SVGSVGElement | null {
        const leaves = this.app.workspace.getLeavesOfType("markdown");

        for (const leaf of leaves) {
            const view = leaf.view;

            if (!(view instanceof MarkdownView)) continue;
            if (view.file?.path !== this.settings.ganttFilePath) continue;

            const svg = view.contentEl.querySelector(
                ".block-language-dataviewjs .mermaid svg"
            );

            if (svg instanceof SVGSVGElement) {
                return svg;
            }
        }

        return null;
    }

    private async waitForSvg(): Promise<SVGSVGElement | null> {
        for (let attempt = 0; attempt < 30; attempt++) {
            const svg = this.getRenderedSvg();

            if (svg && svg.querySelector("*")) {
                return svg;
            }

            await new Promise<void>(resolve => {
                window.setTimeout(resolve, 1000);
            });
        }

        return null;
    }

    private async svgToJpeg(
        svg: SVGSVGElement,
        width: number,
        height: number
    ): Promise<string> {
        const copy = svg.cloneNode(true) as SVGSVGElement;

        copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        copy.setAttribute("width", String(width));
        copy.setAttribute("height", String(height));

        const blob = new Blob(
            [new XMLSerializer().serializeToString(copy)],
            { type: "image/svg+xml;charset=utf-8" }
        );

        const url = URL.createObjectURL(blob);

        try {
            const image = new Image();

            await new Promise<void>((resolve, reject) => {
                image.onload = () => resolve();
                image.onerror = () => reject(
                    new Error("Unable to render the Gantt chart.")
                );
                image.src = url;
            });

            const scale = Math.min(3, 10000 / width, 10000 / height);
            const canvas = document.body.createEl("canvas");

            try {
                canvas.width = Math.ceil(width * scale);
                canvas.height = Math.ceil(height * scale);

                const context = canvas.getContext("2d");

                if (!context) {
                    throw new Error("Unable to create the PDF image.");
                }

                context.fillStyle = "#ffffff";
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.drawImage(image, 0, 0, canvas.width, canvas.height);

                return canvas.toDataURL("image/jpeg", 0.95);
            } finally {
                canvas.remove();
            }
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    private encodeText(value: string): Uint8Array {
        return new TextEncoder().encode(value);
    }

    private concatenate(parts: Uint8Array[]): Uint8Array {
        const length = parts.reduce((total, part) => total + part.length, 0);
        const result = new Uint8Array(length);
        let offset = 0;

        for (const part of parts) {
            result.set(part, offset);
            offset += part.length;
        }

        return result;
    }

    private createPdf(
        jpegDataUrl: string,
        width: number,
        height: number
    ): ArrayBuffer {
        const base64 = jpegDataUrl.split(",")[1];

        if (!base64) {
            throw new Error("Unable to encode the Gantt chart image.");
        }

        const binary = atob(base64);
        const jpeg = new Uint8Array(binary.length);

        for (let index = 0; index < binary.length; index++) {
            jpeg[index] = binary.charCodeAt(index);
        }

        const imageWidth = Math.ceil(width * Math.min(3, 10000 / width, 10000 / height));
        const imageHeight = Math.ceil(height * Math.min(3, 10000 / width, 10000 / height));

        const content = this.encodeText(
            `q\n${width} 0 0 ${height} 0 0 cm\n/Im0 Do\nQ\n`
        );

        const parts: Uint8Array[] = [];
        const offsets: number[] = [0];
        let position = 0;

        const append = (part: Uint8Array) => {
            parts.push(part);
            position += part.length;
        };

        append(new Uint8Array([
            37, 80, 68, 70, 45, 49, 46, 52, 10,
            37, 255, 255, 255, 255, 10
        ]));

        const addObject = (id: number, body: Uint8Array) => {
            offsets[id] = position;
            append(this.encodeText(`${id} 0 obj\n`));
            append(body);
            append(this.encodeText("\nendobj\n"));
        };

        addObject(1, this.encodeText(
            "<< /Type /Catalog /Pages 2 0 R >>"
        ));

        addObject(2, this.encodeText(
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>"
        ));

        addObject(3, this.encodeText(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`
        ));

        addObject(4, this.concatenate([
            this.encodeText(
                `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
            ),
            jpeg,
            this.encodeText("\nendstream")
        ]));

        addObject(5, this.concatenate([
            this.encodeText(
                `<< /Length ${content.length} >>\nstream\n`
            ),
            content,
            this.encodeText("endstream")
        ]));

        const xrefOffset = position;
        let xref = "xref\n0 6\n";
        xref += "0000000000 65535 f \n";

        for (let id = 1; id <= 5; id++) {
            xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
        }

        xref +=
            `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

        append(this.encodeText(xref));

        const result = this.concatenate(parts);

        const output = new ArrayBuffer(result.byteLength);
        new Uint8Array(output).set(result);
        return output;
    }

    private async createOutputFolder() {
        const parts = this.settings.outputPdfPath.split("/");
        parts.pop();

        let currentPath = "";

        for (const part of parts) {
            currentPath = currentPath ? `${currentPath}/${part}` : part;

            if (!this.app.vault.getAbstractFileByPath(currentPath)) {
                await this.app.vault.createFolder(currentPath);
            }
        }
    }

    private async exportChart() {
        if (this.exporting) return;

        this.exporting = true;

        try {
            const svg = await this.waitForSvg();

            if (!svg) {
                new Notice(
                    "Gantt chart not found. Open the configured chart in Reading view."
                );
                return;
            }

            const svgMarkup = svg.outerHTML;

            if (svgMarkup === this.lastSvg) {
                return;
            }

            const viewBox = svg.getAttribute("viewBox");

            if (!viewBox) {
                throw new Error("The Gantt SVG has no viewBox.");
            }

            const dimensions = viewBox.trim().split(/[\s,]+/).map(Number);
            const width = dimensions[2];
            const height = dimensions[3];

            if (
                !Number.isFinite(width) ||
                !Number.isFinite(height) ||
                width <= 0 ||
                height <= 0
            ) {
                throw new Error("The Gantt chart has invalid dimensions.");
            }

            const image = await this.svgToJpeg(svg, width, height);
            const pdf = this.createPdf(image, width, height);

            await this.createOutputFolder();

            await this.app.vault.adapter.writeBinary(
                this.settings.outputPdfPath,
                pdf
            );

            this.lastSvg = svgMarkup;

            new Notice(`Gantt PDF exported to ${this.settings.outputPdfPath}`);
        } catch (error: unknown) {
            const message = error instanceof Error
                ? error.message
                : String(error);

            console.error("MermaidGantt2PDF:", error);
            new Notice(`PDF export failed: ${message}`, 10000);
        } finally {
            this.exporting = false;
        }
    }
}

class MermaidGanttSettingTab extends PluginSettingTab {
    plugin: MermaidGantt2PDF;

    constructor(app: App, plugin: MermaidGantt2PDF) {
        super(app, plugin);
        this.plugin = plugin;
    }

    getSettingDefinitions() {
        return [
            {
                name: "Gantt chart location",
                desc: "Path to the Markdown note containing your DataviewJS Gantt chart.",
                render: (setting: Setting) => {
                    setting.addText(text => {
                        text
                            .setPlaceholder(DEFAULT_SETTINGS.ganttFilePath)
                            .setValue(this.plugin.settings.ganttFilePath)
                            .onChange(async value => {
                                this.plugin.settings.ganttFilePath = value
                                    .trim()
                                    .replace(/\\/g, "/")
                                    .replace(/^\/+/, "");

                                await this.plugin.saveSettings();
                            });
                    });
                }
            },
            {
                name: "PDF output location",
                desc: "Path where the generated PDF will be saved.",
                render: (setting: Setting) => {
                    setting.addText(text => {
                        text
                            .setPlaceholder(DEFAULT_SETTINGS.outputPdfPath)
                            .setValue(this.plugin.settings.outputPdfPath)
                            .onChange(async value => {
                                this.plugin.settings.outputPdfPath = value
                                    .trim()
                                    .replace(/\\/g, "/")
                                    .replace(/^\/+/, "");

                                await this.plugin.saveSettings();
                            });
                    });
                }
            }
        ];
    }

    display() {
        const { containerEl } = this;

        containerEl.empty();

        new Setting(containerEl)
            .setName("Export settings")
            .setHeading();

        new Setting(containerEl)
            .setName("Gantt chart location")
            .setDesc("Path to the Markdown file containing your DataviewJS Gantt chart.")
            .addText(text => {
                text
                    .setPlaceholder(DEFAULT_SETTINGS.ganttFilePath)
                    .setValue(this.plugin.settings.ganttFilePath)
                    .onChange(async value => {
                        this.plugin.settings.ganttFilePath = value
                            .trim()
                            .replace(/\\/g, "/")
                            .replace(/^\/+/, "");

                        await this.plugin.saveSettings();
                    });
            });

        new Setting(containerEl)
            .setName("PDF output location")
            .setDesc("Path where the generated PDF will be saved.")
            .addText(text => {
                text
                    .setPlaceholder(DEFAULT_SETTINGS.outputPdfPath)
                    .setValue(this.plugin.settings.outputPdfPath)
                    .onChange(async value => {
                        this.plugin.settings.outputPdfPath = value
                            .trim()
                            .replace(/\\/g, "/")
                            .replace(/^\/+/, "");

                        await this.plugin.saveSettings();
                    });
            });
    }
}
