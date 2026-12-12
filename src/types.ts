
export type ChartSelection = "all" | "first";

export interface PluginSettings {
    ganttFilePath: string;
    outputPdfPath: string;
    chartSelection: ChartSelection;
}

export interface RenderedChart {
    readonly svg: SVGSVGElement;
    readonly markup: string;
}

export interface RasterizedChart {
    readonly data: Uint8Array;
    readonly width: number;
    readonly height: number;
}

export interface PdfPage {
    readonly width: number;
    readonly height: number;
    readonly image: RasterizedChart;
}
