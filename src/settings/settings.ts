
import type { Plugin } from "obsidian";
import type { ChartSelection, PluginSettings } from "../types";
import { DEFAULT_SETTINGS } from "./defaults";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeVaultPath(value: string): string {
    return value.trim().replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+/g, "/");
}

export function isChartSelection(value: unknown): value is ChartSelection {
    return value === "all" || value === "first";
}

export async function loadPluginSettings(plugin: Plugin): Promise<PluginSettings> {
    const data: unknown = await plugin.loadData();
    const saved = isRecord(data) ? data : {};

    return {
        ganttFilePath: typeof saved.ganttFilePath === "string"
            ? normalizeVaultPath(saved.ganttFilePath)
            : DEFAULT_SETTINGS.ganttFilePath,

        outputPdfPath: typeof saved.outputPdfPath === "string"
            ? normalizeVaultPath(saved.outputPdfPath)
            : DEFAULT_SETTINGS.outputPdfPath,

        chartSelection: isChartSelection(saved.chartSelection)
            ? saved.chartSelection
            : DEFAULT_SETTINGS.chartSelection
    };
}
