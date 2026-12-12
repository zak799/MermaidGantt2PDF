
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
