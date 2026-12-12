import {
    App,
    DropdownComponent,
    PluginSettingTab,
    Setting
} from "obsidian";
import { isChartSelection, normalizeVaultPath } from "./settings";
import type MermaidGantt2PDF from "../../main";
import { DEFAULT_SETTINGS } from "./defaults";

export class MermaidGanttSettingTab extends PluginSettingTab {
    private readonly plugin: MermaidGantt2PDF;

    constructor(app: App, plugin: MermaidGantt2PDF) {
        super(app, plugin);
        this.plugin = plugin;
    }

    getControlValue(key: string): unknown {
        switch (key) {
            case "ganttFilePath":
                return this.plugin.settings.ganttFilePath;
            case "outputPdfPath":
                return this.plugin.settings.outputPdfPath;
            case "chartSelection":
                return this.plugin.settings.chartSelection;
            default:
                return undefined;
        }
    }

    async setControlValue(key: string, value: unknown): Promise<void> {
        switch (key) {
            case "ganttFilePath":
                if (typeof value !== "string") {
                    return;
                }

                this.plugin.settings.ganttFilePath = normalizeVaultPath(value);
                break;

            case "outputPdfPath":
                if (typeof value !== "string") {
                    return;
                }

                this.plugin.settings.outputPdfPath = normalizeVaultPath(value);
                break;

            case "chartSelection":
                if (!isChartSelection(value)) {
                    return;
                }

                this.plugin.settings.chartSelection = value;
                break;

            default:
                return;
        }

        await this.plugin.saveSettings();
    }

    getSettingDefinitions() {
        return [
            {
                name: "Gantt chart location",
                desc: "Path to the Markdown note containing your rendered Mermaid Gantt chart or charts.",
                control: {
                    type: "text" as const,
                    key: "ganttFilePath",
                    placeholder: DEFAULT_SETTINGS.ganttFilePath
                }
            },
            {
                name: "PDF output location",
                desc: "Vault path where the generated PDF will be saved.",
                control: {
                    type: "text" as const,
                    key: "outputPdfPath",
                    placeholder: DEFAULT_SETTINGS.outputPdfPath
                }
            },
            {
                name: "Gantt chart selection",
                desc: "Choose whether the PDF contains every detected Gantt chart or only the first one.",
                control: {
                    type: "dropdown" as const,
                    key: "chartSelection",
                    defaultValue: DEFAULT_SETTINGS.chartSelection,
                    options: {
                        all: "All charts",
                        first: "First chart only"
                    }
                }
            }
        ];
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName("Gantt chart location")
            .setDesc("Path to the Markdown note containing your rendered Mermaid Gantt chart or charts.")
            .addText(text => {
                text
                    .setPlaceholder(DEFAULT_SETTINGS.ganttFilePath)
                    .setValue(this.plugin.settings.ganttFilePath)
                    .onChange(async value => {
                        this.plugin.settings.ganttFilePath = normalizeVaultPath(value);
                        await this.plugin.saveSettings();
                    });
            });

        new Setting(containerEl)
            .setName("PDF output location")
            .setDesc("Vault path where the generated PDF will be saved.")
            .addText(text => {
                text
                    .setPlaceholder(DEFAULT_SETTINGS.outputPdfPath)
                    .setValue(this.plugin.settings.outputPdfPath)
                    .onChange(async value => {
                        this.plugin.settings.outputPdfPath = normalizeVaultPath(value);
                        await this.plugin.saveSettings();
                    });
            });

        new Setting(containerEl)
            .setName("Gantt chart selection")
            .setDesc("Choose whether the PDF contains every detected Gantt chart or only the first one.")
            .addDropdown((dropdown: DropdownComponent) => {
                dropdown
                    .addOption("all", "All charts")
                    .addOption("first", "First chart only")
                    .setValue(this.plugin.settings.chartSelection)
                    .onChange(async value => {
                        if (!isChartSelection(value)) {
                            return;
                        }

                        this.plugin.settings.chartSelection = value;
                        await this.plugin.saveSettings();
                    });
            });
    }
}
