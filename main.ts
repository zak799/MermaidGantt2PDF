import { Plugin, TFile, Notice } from "obsidian";
import type { PluginSettings } from "./src/types";
import { exportGanttCharts } from "./src/service/export";
import { DEFAULT_SETTINGS } from "./src/settings/defaults";
import { loadPluginSettings, normalizeVaultPath } from "./src/settings/settings";
import { MermaidGanttSettingTab } from "./src/settings/tab";

export default class MermaidGantt2PDF extends Plugin {
    settings: PluginSettings = { ...DEFAULT_SETTINGS };

    private exportTimer: number | undefined;
    private exporting = false;
    private disposed = false;
    private exportRequested = false;
    private operationVersion = 0;
    private lastExportSignature = "";

    async onload(): Promise<void> {
        this.settings = await loadPluginSettings(this);

        this.addSettingTab(new MermaidGanttSettingTab(this.app, this));

        this.addCommand({
            id: "export-mermaid-gantt-pdf",
            name: "Export Mermaid Gantt to PDF",
            callback: async () => {
                console.log("MermaidGantt2PDF: Command invoked");
                new Notice("Gantt PDF export started");
                await this.exportCharts(true);
            }
        });

        this.registerEvent(
            this.app.vault.on("modify", file => {
                if (!(file instanceof TFile) || file.extension !== "md") {
                    return;
                }

                this.scheduleExport();
            })
        );

        this.registerEvent(
            this.app.metadataCache.on("changed", file => {
                if (file.extension !== "md") {
                    return;
                }

                this.scheduleExport();
            })
        );

        this.scheduleExport();
    }

    onunload(): void {
        this.disposed = true;
        this.operationVersion++;

        if (this.exportTimer !== undefined) {
            window.clearTimeout(this.exportTimer);
            this.exportTimer = undefined;
        }
    }

    async saveSettings(): Promise<void> {
        this.settings.ganttFilePath = normalizeVaultPath(this.settings.ganttFilePath);
        this.settings.outputPdfPath = normalizeVaultPath(this.settings.outputPdfPath);
        this.operationVersion++;

        await this.saveData(this.settings);

        this.lastExportSignature = "";
        this.scheduleExport();
    }

    private scheduleExport(): void {
        if (this.disposed) {
            return;
        }

        if (this.exportTimer !== undefined) {
            window.clearTimeout(this.exportTimer);
        }

        this.exportTimer = window.setTimeout(() => {
            this.exportTimer = undefined;
            void this.exportCharts(false);
        }, 4000);
    }

    private async exportCharts(manual: boolean): Promise<void> {
        console.log("MermaidGantt2PDF: exportCharts entered");

        if (this.disposed) {
            console.log("MermaidGantt2PDF: Plugin disposed");
            return;
        }

        if (this.exporting) {
            console.log("MermaidGantt2PDF: Export already running");
            this.exportRequested = true;
            return;
        }

        this.exporting = true;
        const operationVersion = ++this.operationVersion;

        const isCancelled = () =>
            this.disposed || operationVersion !== this.operationVersion;

        try {
            console.log("MermaidGantt2PDF: Export settings", this.settings);

            const result = await exportGanttCharts(
                this.app,
                this.settings,
                isCancelled,
                this.lastExportSignature
            );

            console.log("MermaidGantt2PDF: Export result", result);

            if (isCancelled()) {
                console.log("MermaidGantt2PDF: Export cancelled");
                return;
            }

            if (!result) {
                console.log("MermaidGantt2PDF: No charts returned");

                if (manual) {
                    new Notice("No rendered Gantt charts found.");
                }

                return;
            }

            this.lastExportSignature = result.signature;

            if (result.unchanged) {
                if (manual) {
                    new Notice("The Gantt PDF is already up to date.");
                }

                return;
            }

            new Notice(
                `Exported ${result.chartCount} Gantt chart${result.chartCount === 1 ? "" : "s"} to ${result.outputPath}`
            );
        } catch (error: unknown) {
            console.error("MermaidGantt2PDF: Export failed", error);

            const message = error instanceof Error
                ? error.message
                : String(error);

            new Notice(`PDF export failed: ${message}`, 10000);
        } finally {
            this.exporting = false;

            if (this.exportRequested && !this.disposed) {
                this.exportRequested = false;
                this.scheduleExport();
            }
        }
    }
}