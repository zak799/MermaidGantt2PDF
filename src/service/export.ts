
import {
    MarkdownView,
    type App
} from "obsidian";
import { getRenderedGanttCharts, getSvgDimensions } from "../gantt/detection";
import { rasterizeSvg } from "../gantt/rasterise";
import { createPdf } from "../pdf/construct";
import type {
    PdfPage,
    PluginSettings,
    RenderedChart
} from "../types";

const SVG_WAIT_INTERVAL_MS = 1000;
const SVG_WAIT_ATTEMPTS = 30;

export interface ExportResult {
    readonly signature: string;
    readonly chartCount: number;
    readonly outputPath: string;
    readonly unchanged: boolean;
}

function getRenderedCharts(
    app: App,
    sourcePath: string
): RenderedChart[] {
    const leaves = app.workspace.getLeavesOfType("markdown");

    for (const leaf of leaves) {
        const view = leaf.view;

        if (!(view instanceof MarkdownView)) {
            continue;
        }

        if (view.file?.path !== sourcePath) {
            continue;
        }

        const charts = getRenderedGanttCharts(view.contentEl);

        if (charts.length > 0) {
            return charts;
        }
    }

    return [];
}

async function waitForCharts(
    app: App,
    sourcePath: string,
    isCancelled: () => boolean
): Promise<RenderedChart[]> {
    for (let attempt = 0; attempt < SVG_WAIT_ATTEMPTS; attempt++) {
        if (isCancelled()) {
            return [];
        }

        const charts = getRenderedCharts(app, sourcePath);

        if (charts.length > 0) {
            return charts;
        }

        await new Promise<void>(resolve => {
            window.setTimeout(resolve, SVG_WAIT_INTERVAL_MS);
        });
    }

    return [];
}

async function createOutputFolder(
    app: App,
    outputPath: string
): Promise<void> {
    const separator = outputPath.lastIndexOf("/");

    const folderPath = separator === -1
        ? ""
        : outputPath.slice(0, separator);

    if (folderPath === "") {
        return;
    }

    let currentPath = "";

    for (const part of folderPath.split("/")) {
        currentPath = currentPath === ""
            ? part
            : `${currentPath}/${part}`;

        const existing = app.vault.getAbstractFileByPath(currentPath);

        if (!existing) {
            try {
                await app.vault.createFolder(currentPath);
            } catch (error: unknown) {
                if (!app.vault.getAbstractFileByPath(currentPath)) {
                    throw error;
                }
            }
        }
    }
}

export async function exportGanttCharts(
    app: App,
    settings: PluginSettings,
    isCancelled: () => boolean,
    previousSignature: string
): Promise<ExportResult | undefined> {
    const charts = await waitForCharts(
        app,
        settings.ganttFilePath,
        isCancelled
    );

    if (isCancelled() || charts.length === 0) {
        return undefined;
    }

    const selectedCharts = settings.chartSelection === "first"
        ? charts.slice(0, 1)
        : charts;

    const signature = JSON.stringify(
        selectedCharts.map(chart => chart.markup)
    );

    if (signature === previousSignature) {
        return {
            signature,
            chartCount: selectedCharts.length,
            outputPath: settings.outputPdfPath,
            unchanged: true
        };
    }

    const pages: PdfPage[] = [];

    for (const chart of selectedCharts) {
        if (isCancelled()) {
            return undefined;
        }

        const dimensions = getSvgDimensions(chart.svg);
        const image = await rasterizeSvg(chart.svg);

        pages.push({
            width: dimensions.width,
            height: dimensions.height,
            image
        });
    }

    if (isCancelled()) {
        return undefined;
    }

    const pdf = createPdf(pages);

    await createOutputFolder(app, settings.outputPdfPath);

    if (isCancelled()) {
        return undefined;
    }

    await app.vault.adapter.writeBinary(
        settings.outputPdfPath,
        pdf
    );

    return {
        signature,
        chartCount: pages.length,
        outputPath: settings.outputPdfPath,
        unchanged: false
    };
}
