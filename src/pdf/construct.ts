import type { PdfPage } from "../types";

function encodeText(value: string): Uint8Array {
    return new TextEncoder().encode(value);
}

function concatenate(parts: readonly Uint8Array[]): Uint8Array {
    const length = parts.reduce((total, part) => total + part.length, 0);
    const result = new Uint8Array(length);
    let offset = 0;

    for (const part of parts) {
        result.set(part, offset);
        offset += part.length;
    }

    return result;
}

export function createPdf(pages: readonly PdfPage[]): ArrayBuffer {
    if (pages.length === 0) {
        throw new Error("There are no Gantt charts to export.");
    }

    const parts: Uint8Array[] = [];
    const offsets: number[] = [0];
    let position = 0;

    const append = (part: Uint8Array): void => {
        parts.push(part);
        position += part.length;
    };

    const addObject = (id: number, body: Uint8Array): void => {
        offsets[id] = position;
        append(encodeText(`${id} 0 obj\n`));
        append(body);
        append(encodeText("\nendobj\n"));
    };

    append(new Uint8Array([
        37, 80, 68, 70, 45, 49, 46, 52, 10,
        37, 255, 255, 255, 255, 10
    ]));

    const pageObjectIds = pages.map((_, index) => 3 + index * 3);
    const kids = pageObjectIds.map(id => `${id} 0 R`).join(" ");
    const objectCount = 2 + pages.length * 3;

    addObject(
        1,
        encodeText("<< /Type /Catalog /Pages 2 0 R >>")
    );

    addObject(
        2,
        encodeText(
            `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`
        )
    );

    pages.forEach((page, index) => {
        const pageId = 3 + index * 3;
        const imageId = pageId + 1;
        const contentId = pageId + 2;

        const content = encodeText(
            `q\n${page.width} 0 0 ${page.height} 0 0 cm\n/Im0 Do\nQ\n`
        );

        addObject(
            pageId,
            encodeText(
                `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.width} ${page.height}] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`
            )
        );

        addObject(
            imageId,
            concatenate([
                encodeText(
                    `<< /Type /XObject /Subtype /Image /Width ${page.image.width} /Height ${page.image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.image.data.length} >>\nstream\n`
                ),
                page.image.data,
                encodeText("\nendstream")
            ])
        );

        addObject(
            contentId,
            concatenate([
                encodeText(
                    `<< /Length ${content.length} >>\nstream\n`
                ),
                content,
                encodeText("endstream")
            ])
        );
    });

    const xrefOffset = position;
    let xref = `xref\n0 ${objectCount + 1}\n`;
    xref += "0000000000 65535 f \n";

    for (let id = 1; id <= objectCount; id++) {
        xref += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    }

    xref +=
        `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    append(encodeText(xref));

    const result = concatenate(parts);
    const output = new ArrayBuffer(result.byteLength);

    new Uint8Array(output).set(result);

    return output;
}