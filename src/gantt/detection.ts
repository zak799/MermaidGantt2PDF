
import type { RenderedChart } from "../types";

export function getSvgDimensions(
    svg: SVGSVGElement
): { width: number; height: number } {
    const viewBox = svg.getAttribute("viewBox");

    if (viewBox) {
        const values = viewBox.trim().split(/[\s,]+/).map(Number);
        const width = values[2];
        const height = values[3];

        if (
            Number.isFinite(width) &&
            Number.isFinite(height) &&
            width > 0 &&
            height > 0
        ) {
            return { width, height };
        }
    }

    const width = Number.parseFloat(svg.getAttribute("width") ?? "");
    const height = Number.parseFloat(svg.getAttribute("height") ?? "");

    if (
        Number.isFinite(width) &&
        Number.isFinite(height) &&
        width > 0 &&
        height > 0
    ) {
        return { width, height };
    }

    throw new Error("The Gantt chart has invalid or missing dimensions.");
}

function isPeleGantt(svg: SVGSVGElement): boolean {
    return (
        svg.classList.contains("pele-gantt") &&
        svg.getAttribute("aria-roledescription") === "gantt" &&
        svg.querySelector(".pele-tasks .pele-task") !== null
    );
}

function isMermaidGantt(svg: SVGSVGElement): boolean {
    return (
        svg.querySelector(
            ".task, .taskText, .taskTextOutsideRight, .sectionTitle, .today"
        ) !== null
    );
}

export function getRenderedGanttCharts(
    contentEl: HTMLElement
): RenderedChart[] {
    const elements = contentEl.querySelectorAll<SVGSVGElement>(
        "svg.pele-gantt, .block-language-mermaid svg, .mermaid svg"
    );

    const charts: RenderedChart[] = [];
    const seen = new Set<SVGSVGElement>();

    for (const svg of elements) {
        if (seen.has(svg)) {
            continue;
        }

        seen.add(svg);

        if (!isPeleGantt(svg) && !isMermaidGantt(svg)) {
            continue;
        }

        charts.push({
            svg,
            markup: svg.outerHTML
        });
    }

    return charts;
}
