
import { getSvgDimensions } from "./detection";
import type { RasterizedChart } from "../types";

const MAX_RASTER_DIMENSION = 10000;
const MAX_RASTER_SCALE = 3;

function preserveComputedStyles(
    source: Element,
    target: Element
): void {
    const computed = window.getComputedStyle(source);
    const styles: string[] = [];

    for (let index = 0; index < computed.length; index++) {
        const property = computed.item(index);
        const value = computed.getPropertyValue(property);
        const priority = computed.getPropertyPriority(property);

        if (value) {
            styles.push(`${property}:${value}${priority ? " !important" : ""}`);
        }
    }

    target.setAttribute("style", styles.join(";"));

    const sourceChildren = Array.from(source.children);
    const targetChildren = Array.from(target.children);

    for (let index = 0; index < sourceChildren.length; index++) {
        preserveComputedStyles(
            sourceChildren[index],
            targetChildren[index]
        );
    }
}

export async function rasterizeSvg(
    svg: SVGSVGElement
): Promise<RasterizedChart> {
    const dimensions = getSvgDimensions(svg);
    const copy = svg.cloneNode(true) as SVGSVGElement;

    preserveComputedStyles(svg, copy);

    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", String(dimensions.width));
    copy.setAttribute("height", String(dimensions.height));
    copy.setAttribute(
        "viewBox",
        svg.getAttribute("viewBox") ??
            `0 0 ${dimensions.width} ${dimensions.height}`
    );

    const background = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "rect"
    );

    background.setAttribute("width", "100%");
    background.setAttribute("height", "100%");
    background.setAttribute("fill", "var(--_bg)");

    copy.insertBefore(background, copy.firstChild);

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
                new Error("Unable to render the Gantt chart SVG.")
            );
            image.src = url;
        });

        const scale = Math.min(
            MAX_RASTER_SCALE,
            MAX_RASTER_DIMENSION / dimensions.width,
            MAX_RASTER_DIMENSION / dimensions.height
        );

        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(dimensions.width * scale);
        canvas.height = Math.ceil(dimensions.height * scale);

        try {
            const context = canvas.getContext("2d");

            if (!context) {
                throw new Error("Unable to create the PDF image.");
            }

            context.drawImage(image, 0, 0, canvas.width, canvas.height);

            const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
            const base64 = dataUrl.split(",")[1];

            if (!base64) {
                throw new Error("Unable to encode the Gantt chart image.");
            }

            const binary = atob(base64);
            const data = new Uint8Array(binary.length);

            for (let index = 0; index < binary.length; index++) {
                data[index] = binary.charCodeAt(index);
            }

            return {
                data,
                width: canvas.width,
                height: canvas.height
            };
        } finally {
            canvas.width = 0;
            canvas.height = 0;
        }
    } finally {
        URL.revokeObjectURL(url);
    }
}
