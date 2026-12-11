var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  default: () => MermaidGantt2PDF
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var DEFAULT_SETTINGS = {
  ganttFilePath: "Planning/1 Year/GANTT v1.md",
  outputPdfPath: "Planning/1 Year/GANTT.pdf"
};
var MermaidGantt2PDF = class extends import_obsidian.Plugin {
  constructor() {
    super(...arguments);
    this.settings = { ...DEFAULT_SETTINGS };
    this.exporting = false;
    this.lastSvg = "";
  }
  async onload() {
    const data = await this.loadData();
    const saved = typeof data === "object" && data !== null ? data : {};
    this.settings = {
      ganttFilePath: typeof saved.ganttFilePath === "string" ? saved.ganttFilePath : DEFAULT_SETTINGS.ganttFilePath,
      outputPdfPath: typeof saved.outputPdfPath === "string" ? saved.outputPdfPath : DEFAULT_SETTINGS.outputPdfPath
    };
    this.addSettingTab(new MermaidGanttSettingTab(this.app, this));
    this.addCommand({
      id: "export-mermaid-gantt-pdf",
      name: "Export Mermaid Gantt to PDF",
      callback: () => this.exportChart()
    });
    this.registerEvent(
      this.app.vault.on("modify", (file) => {
        if (!(file instanceof import_obsidian.TFile) || file.extension !== "md") {
          return;
        }
        const folder = this.sourceFolder();
        if (file.path === this.settings.ganttFilePath || folder !== "" && file.path.startsWith(`${folder}/`)) {
          this.scheduleExport();
        }
      })
    );
    this.scheduleExport();
  }
  onunload() {
    if (this.exportTimer !== void 0) {
      window.clearTimeout(this.exportTimer);
    }
  }
  async saveSettings() {
    await this.saveData(this.settings);
    this.lastSvg = "";
    this.scheduleExport();
  }
  sourceFolder() {
    const parts = this.settings.ganttFilePath.split("/");
    parts.pop();
    return parts.join("/");
  }
  scheduleExport() {
    if (this.exportTimer !== void 0) {
      window.clearTimeout(this.exportTimer);
    }
    this.exportTimer = window.setTimeout(() => {
      void this.exportChart();
    }, 4e3);
  }
  getRenderedSvg() {
    var _a;
    const leaves = this.app.workspace.getLeavesOfType("markdown");
    for (const leaf of leaves) {
      const view = leaf.view;
      if (!(view instanceof import_obsidian.MarkdownView)) continue;
      if (((_a = view.file) == null ? void 0 : _a.path) !== this.settings.ganttFilePath) continue;
      const svg = view.contentEl.querySelector(
        ".block-language-dataviewjs .mermaid svg"
      );
      if (svg instanceof SVGSVGElement) {
        return svg;
      }
    }
    return null;
  }
  async waitForSvg() {
    for (let attempt = 0; attempt < 30; attempt++) {
      const svg = this.getRenderedSvg();
      if (svg && svg.querySelector("*")) {
        return svg;
      }
      await new Promise((resolve) => {
        window.setTimeout(resolve, 1e3);
      });
    }
    return null;
  }
  async svgToJpeg(svg, width, height) {
    const copy = svg.cloneNode(true);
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
      await new Promise((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(
          new Error("Unable to render the Gantt chart.")
        );
        image.src = url;
      });
      const scale = Math.min(3, 1e4 / width, 1e4 / height);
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
  encodeText(value) {
    return new TextEncoder().encode(value);
  }
  concatenate(parts) {
    const length = parts.reduce((total, part) => total + part.length, 0);
    const result = new Uint8Array(length);
    let offset = 0;
    for (const part of parts) {
      result.set(part, offset);
      offset += part.length;
    }
    return result;
  }
  createPdf(jpegDataUrl, width, height) {
    const base64 = jpegDataUrl.split(",")[1];
    if (!base64) {
      throw new Error("Unable to encode the Gantt chart image.");
    }
    const binary = atob(base64);
    const jpeg = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) {
      jpeg[index] = binary.charCodeAt(index);
    }
    const imageWidth = Math.ceil(width * Math.min(3, 1e4 / width, 1e4 / height));
    const imageHeight = Math.ceil(height * Math.min(3, 1e4 / width, 1e4 / height));
    const content = this.encodeText(
      `q
${width} 0 0 ${height} 0 0 cm
/Im0 Do
Q
`
    );
    const parts = [];
    const offsets = [0];
    let position = 0;
    const append = (part) => {
      parts.push(part);
      position += part.length;
    };
    append(new Uint8Array([
      37,
      80,
      68,
      70,
      45,
      49,
      46,
      52,
      10,
      37,
      255,
      255,
      255,
      255,
      10
    ]));
    const addObject = (id, body) => {
      offsets[id] = position;
      append(this.encodeText(`${id} 0 obj
`));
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
        `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>
stream
`
      ),
      jpeg,
      this.encodeText("\nendstream")
    ]));
    addObject(5, this.concatenate([
      this.encodeText(
        `<< /Length ${content.length} >>
stream
`
      ),
      content,
      this.encodeText("endstream")
    ]));
    const xrefOffset = position;
    let xref = "xref\n0 6\n";
    xref += "0000000000 65535 f \n";
    for (let id = 1; id <= 5; id++) {
      xref += `${String(offsets[id]).padStart(10, "0")} 00000 n 
`;
    }
    xref += `trailer
<< /Size 6 /Root 1 0 R >>
startxref
${xrefOffset}
%%EOF`;
    append(this.encodeText(xref));
    const result = this.concatenate(parts);
    const output = new ArrayBuffer(result.byteLength);
    new Uint8Array(output).set(result);
    return output;
  }
  async createOutputFolder() {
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
  async exportChart() {
    if (this.exporting) return;
    this.exporting = true;
    try {
      const svg = await this.waitForSvg();
      if (!svg) {
        new import_obsidian.Notice(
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
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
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
      new import_obsidian.Notice(`Gantt PDF exported to ${this.settings.outputPdfPath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("MermaidGantt2PDF:", error);
      new import_obsidian.Notice(`PDF export failed: ${message}`, 1e4);
    } finally {
      this.exporting = false;
    }
  }
};
var MermaidGanttSettingTab = class extends import_obsidian.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  getSettingDefinitions() {
    return [
      {
        name: "Gantt chart location",
        desc: "Path to the Markdown note containing your DataviewJS Gantt chart.",
        render: (setting) => {
          setting.addText((text) => {
            text.setPlaceholder(DEFAULT_SETTINGS.ganttFilePath).setValue(this.plugin.settings.ganttFilePath).onChange(async (value) => {
              this.plugin.settings.ganttFilePath = value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
              await this.plugin.saveSettings();
            });
          });
        }
      },
      {
        name: "PDF output location",
        desc: "Path where the generated PDF will be saved.",
        render: (setting) => {
          setting.addText((text) => {
            text.setPlaceholder(DEFAULT_SETTINGS.outputPdfPath).setValue(this.plugin.settings.outputPdfPath).onChange(async (value) => {
              this.plugin.settings.outputPdfPath = value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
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
    new import_obsidian.Setting(containerEl).setName("Gantt chart location").setDesc("Path to the Markdown file containing your DataviewJS Gantt chart.").addText((text) => {
      text.setPlaceholder(DEFAULT_SETTINGS.ganttFilePath).setValue(this.plugin.settings.ganttFilePath).onChange(async (value) => {
        this.plugin.settings.ganttFilePath = value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
        await this.plugin.saveSettings();
      });
    });
    new import_obsidian.Setting(containerEl).setName("PDF output location").setDesc("Path where the generated PDF will be saved.").addText((text) => {
      text.setPlaceholder(DEFAULT_SETTINGS.outputPdfPath).setValue(this.plugin.settings.outputPdfPath).onChange(async (value) => {
        this.plugin.settings.outputPdfPath = value.trim().replace(/\\/g, "/").replace(/^\/+/, "");
        await this.plugin.saveSettings();
      });
    });
  }
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsibWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiXG5pbXBvcnQge1xuICAgIEFwcCxcbiAgICBNYXJrZG93blZpZXcsXG4gICAgTm90aWNlLFxuICAgIFBsdWdpbixcbiAgICBQbHVnaW5TZXR0aW5nVGFiLFxuICAgIFNldHRpbmcsXG4gICAgVEZpbGVcbn0gZnJvbSBcIm9ic2lkaWFuXCI7XG5cbmludGVyZmFjZSBQbHVnaW5TZXR0aW5ncyB7XG4gICAgZ2FudHRGaWxlUGF0aDogc3RyaW5nO1xuICAgIG91dHB1dFBkZlBhdGg6IHN0cmluZztcbn1cblxuY29uc3QgREVGQVVMVF9TRVRUSU5HUzogUGx1Z2luU2V0dGluZ3MgPSB7XG4gICAgZ2FudHRGaWxlUGF0aDogXCJQbGFubmluZy8xIFllYXIvR0FOVFQgdjEubWRcIixcbiAgICBvdXRwdXRQZGZQYXRoOiBcIlBsYW5uaW5nLzEgWWVhci9HQU5UVC5wZGZcIlxufTtcblxuZXhwb3J0IGRlZmF1bHQgY2xhc3MgTWVybWFpZEdhbnR0MlBERiBleHRlbmRzIFBsdWdpbiB7XG4gICAgc2V0dGluZ3M6IFBsdWdpblNldHRpbmdzID0geyAuLi5ERUZBVUxUX1NFVFRJTkdTIH07XG4gICAgcHJpdmF0ZSBleHBvcnRUaW1lcjogbnVtYmVyIHwgdW5kZWZpbmVkO1xuICAgIHByaXZhdGUgZXhwb3J0aW5nID0gZmFsc2U7XG4gICAgcHJpdmF0ZSBsYXN0U3ZnID0gXCJcIjtcblxuICAgIGFzeW5jIG9ubG9hZCgpIHtcbiAgICAgICAgY29uc3QgZGF0YTogdW5rbm93biA9IGF3YWl0IHRoaXMubG9hZERhdGEoKTtcbiAgICAgICAgY29uc3Qgc2F2ZWQgPSB0eXBlb2YgZGF0YSA9PT0gXCJvYmplY3RcIiAmJiBkYXRhICE9PSBudWxsXG4gICAgICAgICAgICA/IGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgICAgICAgICAgIDoge307XG5cbiAgICAgICAgdGhpcy5zZXR0aW5ncyA9IHtcbiAgICAgICAgICAgIGdhbnR0RmlsZVBhdGg6IHR5cGVvZiBzYXZlZC5nYW50dEZpbGVQYXRoID09PSBcInN0cmluZ1wiXG4gICAgICAgICAgICAgICAgPyBzYXZlZC5nYW50dEZpbGVQYXRoXG4gICAgICAgICAgICAgICAgOiBERUZBVUxUX1NFVFRJTkdTLmdhbnR0RmlsZVBhdGgsXG4gICAgICAgICAgICBvdXRwdXRQZGZQYXRoOiB0eXBlb2Ygc2F2ZWQub3V0cHV0UGRmUGF0aCA9PT0gXCJzdHJpbmdcIlxuICAgICAgICAgICAgICAgID8gc2F2ZWQub3V0cHV0UGRmUGF0aFxuICAgICAgICAgICAgICAgIDogREVGQVVMVF9TRVRUSU5HUy5vdXRwdXRQZGZQYXRoXG4gICAgICAgIH07XG5cbiAgICAgICAgdGhpcy5hZGRTZXR0aW5nVGFiKG5ldyBNZXJtYWlkR2FudHRTZXR0aW5nVGFiKHRoaXMuYXBwLCB0aGlzKSk7XG5cbiAgICAgICAgdGhpcy5hZGRDb21tYW5kKHtcbiAgICAgICAgICAgIGlkOiBcImV4cG9ydC1tZXJtYWlkLWdhbnR0LXBkZlwiLFxuICAgICAgICAgICAgbmFtZTogXCJFeHBvcnQgTWVybWFpZCBHYW50dCB0byBQREZcIixcbiAgICAgICAgICAgIGNhbGxiYWNrOiAoKSA9PiB0aGlzLmV4cG9ydENoYXJ0KClcbiAgICAgICAgfSk7XG5cbiAgICAgICAgdGhpcy5yZWdpc3RlckV2ZW50KFxuICAgICAgICAgICAgdGhpcy5hcHAudmF1bHQub24oXCJtb2RpZnlcIiwgZmlsZSA9PiB7XG4gICAgICAgICAgICAgICAgaWYgKCEoZmlsZSBpbnN0YW5jZW9mIFRGaWxlKSB8fCBmaWxlLmV4dGVuc2lvbiAhPT0gXCJtZFwiKSB7XG4gICAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgICBjb25zdCBmb2xkZXIgPSB0aGlzLnNvdXJjZUZvbGRlcigpO1xuXG4gICAgICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgICAgICBmaWxlLnBhdGggPT09IHRoaXMuc2V0dGluZ3MuZ2FudHRGaWxlUGF0aCB8fFxuICAgICAgICAgICAgICAgICAgICAoZm9sZGVyICE9PSBcIlwiICYmIGZpbGUucGF0aC5zdGFydHNXaXRoKGAke2ZvbGRlcn0vYCkpXG4gICAgICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMuc2NoZWR1bGVFeHBvcnQoKTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9KVxuICAgICAgICApO1xuXG4gICAgICAgIHRoaXMuc2NoZWR1bGVFeHBvcnQoKTtcbiAgICB9XG5cbiAgICBvbnVubG9hZCgpIHtcbiAgICAgICAgaWYgKHRoaXMuZXhwb3J0VGltZXIgIT09IHVuZGVmaW5lZCkge1xuICAgICAgICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLmV4cG9ydFRpbWVyKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIGFzeW5jIHNhdmVTZXR0aW5ncygpIHtcbiAgICAgICAgYXdhaXQgdGhpcy5zYXZlRGF0YSh0aGlzLnNldHRpbmdzKTtcbiAgICAgICAgdGhpcy5sYXN0U3ZnID0gXCJcIjtcbiAgICAgICAgdGhpcy5zY2hlZHVsZUV4cG9ydCgpO1xuICAgIH1cblxuICAgIHByaXZhdGUgc291cmNlRm9sZGVyKCk6IHN0cmluZyB7XG4gICAgICAgIGNvbnN0IHBhcnRzID0gdGhpcy5zZXR0aW5ncy5nYW50dEZpbGVQYXRoLnNwbGl0KFwiL1wiKTtcbiAgICAgICAgcGFydHMucG9wKCk7XG4gICAgICAgIHJldHVybiBwYXJ0cy5qb2luKFwiL1wiKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIHNjaGVkdWxlRXhwb3J0KCkge1xuICAgICAgICBpZiAodGhpcy5leHBvcnRUaW1lciAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICAgICAgICB3aW5kb3cuY2xlYXJUaW1lb3V0KHRoaXMuZXhwb3J0VGltZXIpO1xuICAgICAgICB9XG5cbiAgICAgICAgdGhpcy5leHBvcnRUaW1lciA9IHdpbmRvdy5zZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgICAgICAgIHZvaWQgdGhpcy5leHBvcnRDaGFydCgpO1xuICAgICAgICB9LCA0MDAwKTtcbiAgICB9XG5cbiAgICBwcml2YXRlIGdldFJlbmRlcmVkU3ZnKCk6IFNWR1NWR0VsZW1lbnQgfCBudWxsIHtcbiAgICAgICAgY29uc3QgbGVhdmVzID0gdGhpcy5hcHAud29ya3NwYWNlLmdldExlYXZlc09mVHlwZShcIm1hcmtkb3duXCIpO1xuXG4gICAgICAgIGZvciAoY29uc3QgbGVhZiBvZiBsZWF2ZXMpIHtcbiAgICAgICAgICAgIGNvbnN0IHZpZXcgPSBsZWFmLnZpZXc7XG5cbiAgICAgICAgICAgIGlmICghKHZpZXcgaW5zdGFuY2VvZiBNYXJrZG93blZpZXcpKSBjb250aW51ZTtcbiAgICAgICAgICAgIGlmICh2aWV3LmZpbGU/LnBhdGggIT09IHRoaXMuc2V0dGluZ3MuZ2FudHRGaWxlUGF0aCkgY29udGludWU7XG5cbiAgICAgICAgICAgIGNvbnN0IHN2ZyA9IHZpZXcuY29udGVudEVsLnF1ZXJ5U2VsZWN0b3IoXG4gICAgICAgICAgICAgICAgXCIuYmxvY2stbGFuZ3VhZ2UtZGF0YXZpZXdqcyAubWVybWFpZCBzdmdcIlxuICAgICAgICAgICAgKTtcblxuICAgICAgICAgICAgaWYgKHN2ZyBpbnN0YW5jZW9mIFNWR1NWR0VsZW1lbnQpIHtcbiAgICAgICAgICAgICAgICByZXR1cm4gc3ZnO1xuICAgICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuXG4gICAgcHJpdmF0ZSBhc3luYyB3YWl0Rm9yU3ZnKCk6IFByb21pc2U8U1ZHU1ZHRWxlbWVudCB8IG51bGw+IHtcbiAgICAgICAgZm9yIChsZXQgYXR0ZW1wdCA9IDA7IGF0dGVtcHQgPCAzMDsgYXR0ZW1wdCsrKSB7XG4gICAgICAgICAgICBjb25zdCBzdmcgPSB0aGlzLmdldFJlbmRlcmVkU3ZnKCk7XG5cbiAgICAgICAgICAgIGlmIChzdmcgJiYgc3ZnLnF1ZXJ5U2VsZWN0b3IoXCIqXCIpKSB7XG4gICAgICAgICAgICAgICAgcmV0dXJuIHN2ZztcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgYXdhaXQgbmV3IFByb21pc2U8dm9pZD4ocmVzb2x2ZSA9PiB7XG4gICAgICAgICAgICAgICAgd2luZG93LnNldFRpbWVvdXQocmVzb2x2ZSwgMTAwMCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgfVxuXG4gICAgICAgIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIHByaXZhdGUgYXN5bmMgc3ZnVG9KcGVnKFxuICAgICAgICBzdmc6IFNWR1NWR0VsZW1lbnQsXG4gICAgICAgIHdpZHRoOiBudW1iZXIsXG4gICAgICAgIGhlaWdodDogbnVtYmVyXG4gICAgKTogUHJvbWlzZTxzdHJpbmc+IHtcbiAgICAgICAgY29uc3QgY29weSA9IHN2Zy5jbG9uZU5vZGUodHJ1ZSkgYXMgU1ZHU1ZHRWxlbWVudDtcblxuICAgICAgICBjb3B5LnNldEF0dHJpYnV0ZShcInhtbG5zXCIsIFwiaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmdcIik7XG4gICAgICAgIGNvcHkuc2V0QXR0cmlidXRlKFwid2lkdGhcIiwgU3RyaW5nKHdpZHRoKSk7XG4gICAgICAgIGNvcHkuc2V0QXR0cmlidXRlKFwiaGVpZ2h0XCIsIFN0cmluZyhoZWlnaHQpKTtcblxuICAgICAgICBjb25zdCBibG9iID0gbmV3IEJsb2IoXG4gICAgICAgICAgICBbbmV3IFhNTFNlcmlhbGl6ZXIoKS5zZXJpYWxpemVUb1N0cmluZyhjb3B5KV0sXG4gICAgICAgICAgICB7IHR5cGU6IFwiaW1hZ2Uvc3ZnK3htbDtjaGFyc2V0PXV0Zi04XCIgfVxuICAgICAgICApO1xuXG4gICAgICAgIGNvbnN0IHVybCA9IFVSTC5jcmVhdGVPYmplY3RVUkwoYmxvYik7XG5cbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IGltYWdlID0gbmV3IEltYWdlKCk7XG5cbiAgICAgICAgICAgIGF3YWl0IG5ldyBQcm9taXNlPHZvaWQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICAgICAgICAgICAgICBpbWFnZS5vbmxvYWQgPSAoKSA9PiByZXNvbHZlKCk7XG4gICAgICAgICAgICAgICAgaW1hZ2Uub25lcnJvciA9ICgpID0+IHJlamVjdChcbiAgICAgICAgICAgICAgICAgICAgbmV3IEVycm9yKFwiVW5hYmxlIHRvIHJlbmRlciB0aGUgR2FudHQgY2hhcnQuXCIpXG4gICAgICAgICAgICAgICAgKTtcbiAgICAgICAgICAgICAgICBpbWFnZS5zcmMgPSB1cmw7XG4gICAgICAgICAgICB9KTtcblxuICAgICAgICAgICAgY29uc3Qgc2NhbGUgPSBNYXRoLm1pbigzLCAxMDAwMCAvIHdpZHRoLCAxMDAwMCAvIGhlaWdodCk7XG4gICAgICAgICAgICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5ib2R5LmNyZWF0ZUVsKFwiY2FudmFzXCIpO1xuXG4gICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNhbnZhcy53aWR0aCA9IE1hdGguY2VpbCh3aWR0aCAqIHNjYWxlKTtcbiAgICAgICAgICAgICAgICBjYW52YXMuaGVpZ2h0ID0gTWF0aC5jZWlsKGhlaWdodCAqIHNjYWxlKTtcblxuICAgICAgICAgICAgICAgIGNvbnN0IGNvbnRleHQgPSBjYW52YXMuZ2V0Q29udGV4dChcIjJkXCIpO1xuXG4gICAgICAgICAgICAgICAgaWYgKCFjb250ZXh0KSB7XG4gICAgICAgICAgICAgICAgICAgIHRocm93IG5ldyBFcnJvcihcIlVuYWJsZSB0byBjcmVhdGUgdGhlIFBERiBpbWFnZS5cIik7XG4gICAgICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICAgICAgY29udGV4dC5maWxsU3R5bGUgPSBcIiNmZmZmZmZcIjtcbiAgICAgICAgICAgICAgICBjb250ZXh0LmZpbGxSZWN0KDAsIDAsIGNhbnZhcy53aWR0aCwgY2FudmFzLmhlaWdodCk7XG4gICAgICAgICAgICAgICAgY29udGV4dC5kcmF3SW1hZ2UoaW1hZ2UsIDAsIDAsIGNhbnZhcy53aWR0aCwgY2FudmFzLmhlaWdodCk7XG5cbiAgICAgICAgICAgICAgICByZXR1cm4gY2FudmFzLnRvRGF0YVVSTChcImltYWdlL2pwZWdcIiwgMC45NSk7XG4gICAgICAgICAgICB9IGZpbmFsbHkge1xuICAgICAgICAgICAgICAgIGNhbnZhcy5yZW1vdmUoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgICAgIFVSTC5yZXZva2VPYmplY3RVUkwodXJsKTtcbiAgICAgICAgfVxuICAgIH1cblxuICAgIHByaXZhdGUgZW5jb2RlVGV4dCh2YWx1ZTogc3RyaW5nKTogVWludDhBcnJheSB7XG4gICAgICAgIHJldHVybiBuZXcgVGV4dEVuY29kZXIoKS5lbmNvZGUodmFsdWUpO1xuICAgIH1cblxuICAgIHByaXZhdGUgY29uY2F0ZW5hdGUocGFydHM6IFVpbnQ4QXJyYXlbXSk6IFVpbnQ4QXJyYXkge1xuICAgICAgICBjb25zdCBsZW5ndGggPSBwYXJ0cy5yZWR1Y2UoKHRvdGFsLCBwYXJ0KSA9PiB0b3RhbCArIHBhcnQubGVuZ3RoLCAwKTtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gbmV3IFVpbnQ4QXJyYXkobGVuZ3RoKTtcbiAgICAgICAgbGV0IG9mZnNldCA9IDA7XG5cbiAgICAgICAgZm9yIChjb25zdCBwYXJ0IG9mIHBhcnRzKSB7XG4gICAgICAgICAgICByZXN1bHQuc2V0KHBhcnQsIG9mZnNldCk7XG4gICAgICAgICAgICBvZmZzZXQgKz0gcGFydC5sZW5ndGg7XG4gICAgICAgIH1cblxuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH1cblxuICAgIHByaXZhdGUgY3JlYXRlUGRmKFxuICAgICAgICBqcGVnRGF0YVVybDogc3RyaW5nLFxuICAgICAgICB3aWR0aDogbnVtYmVyLFxuICAgICAgICBoZWlnaHQ6IG51bWJlclxuICAgICk6IEFycmF5QnVmZmVyIHtcbiAgICAgICAgY29uc3QgYmFzZTY0ID0ganBlZ0RhdGFVcmwuc3BsaXQoXCIsXCIpWzFdO1xuXG4gICAgICAgIGlmICghYmFzZTY0KSB7XG4gICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXCJVbmFibGUgdG8gZW5jb2RlIHRoZSBHYW50dCBjaGFydCBpbWFnZS5cIik7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBiaW5hcnkgPSBhdG9iKGJhc2U2NCk7XG4gICAgICAgIGNvbnN0IGpwZWcgPSBuZXcgVWludDhBcnJheShiaW5hcnkubGVuZ3RoKTtcblxuICAgICAgICBmb3IgKGxldCBpbmRleCA9IDA7IGluZGV4IDwgYmluYXJ5Lmxlbmd0aDsgaW5kZXgrKykge1xuICAgICAgICAgICAganBlZ1tpbmRleF0gPSBiaW5hcnkuY2hhckNvZGVBdChpbmRleCk7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBpbWFnZVdpZHRoID0gTWF0aC5jZWlsKHdpZHRoICogTWF0aC5taW4oMywgMTAwMDAgLyB3aWR0aCwgMTAwMDAgLyBoZWlnaHQpKTtcbiAgICAgICAgY29uc3QgaW1hZ2VIZWlnaHQgPSBNYXRoLmNlaWwoaGVpZ2h0ICogTWF0aC5taW4oMywgMTAwMDAgLyB3aWR0aCwgMTAwMDAgLyBoZWlnaHQpKTtcblxuICAgICAgICBjb25zdCBjb250ZW50ID0gdGhpcy5lbmNvZGVUZXh0KFxuICAgICAgICAgICAgYHFcXG4ke3dpZHRofSAwIDAgJHtoZWlnaHR9IDAgMCBjbVxcbi9JbTAgRG9cXG5RXFxuYFxuICAgICAgICApO1xuXG4gICAgICAgIGNvbnN0IHBhcnRzOiBVaW50OEFycmF5W10gPSBbXTtcbiAgICAgICAgY29uc3Qgb2Zmc2V0czogbnVtYmVyW10gPSBbMF07XG4gICAgICAgIGxldCBwb3NpdGlvbiA9IDA7XG5cbiAgICAgICAgY29uc3QgYXBwZW5kID0gKHBhcnQ6IFVpbnQ4QXJyYXkpID0+IHtcbiAgICAgICAgICAgIHBhcnRzLnB1c2gocGFydCk7XG4gICAgICAgICAgICBwb3NpdGlvbiArPSBwYXJ0Lmxlbmd0aDtcbiAgICAgICAgfTtcblxuICAgICAgICBhcHBlbmQobmV3IFVpbnQ4QXJyYXkoW1xuICAgICAgICAgICAgMzcsIDgwLCA2OCwgNzAsIDQ1LCA0OSwgNDYsIDUyLCAxMCxcbiAgICAgICAgICAgIDM3LCAyNTUsIDI1NSwgMjU1LCAyNTUsIDEwXG4gICAgICAgIF0pKTtcblxuICAgICAgICBjb25zdCBhZGRPYmplY3QgPSAoaWQ6IG51bWJlciwgYm9keTogVWludDhBcnJheSkgPT4ge1xuICAgICAgICAgICAgb2Zmc2V0c1tpZF0gPSBwb3NpdGlvbjtcbiAgICAgICAgICAgIGFwcGVuZCh0aGlzLmVuY29kZVRleHQoYCR7aWR9IDAgb2JqXFxuYCkpO1xuICAgICAgICAgICAgYXBwZW5kKGJvZHkpO1xuICAgICAgICAgICAgYXBwZW5kKHRoaXMuZW5jb2RlVGV4dChcIlxcbmVuZG9ialxcblwiKSk7XG4gICAgICAgIH07XG5cbiAgICAgICAgYWRkT2JqZWN0KDEsIHRoaXMuZW5jb2RlVGV4dChcbiAgICAgICAgICAgIFwiPDwgL1R5cGUgL0NhdGFsb2cgL1BhZ2VzIDIgMCBSID4+XCJcbiAgICAgICAgKSk7XG5cbiAgICAgICAgYWRkT2JqZWN0KDIsIHRoaXMuZW5jb2RlVGV4dChcbiAgICAgICAgICAgIFwiPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj5cIlxuICAgICAgICApKTtcblxuICAgICAgICBhZGRPYmplY3QoMywgdGhpcy5lbmNvZGVUZXh0KFxuICAgICAgICAgICAgYDw8IC9UeXBlIC9QYWdlIC9QYXJlbnQgMiAwIFIgL01lZGlhQm94IFswIDAgJHt3aWR0aH0gJHtoZWlnaHR9XSAvUmVzb3VyY2VzIDw8IC9YT2JqZWN0IDw8IC9JbTAgNCAwIFIgPj4gPj4gL0NvbnRlbnRzIDUgMCBSID4+YFxuICAgICAgICApKTtcblxuICAgICAgICBhZGRPYmplY3QoNCwgdGhpcy5jb25jYXRlbmF0ZShbXG4gICAgICAgICAgICB0aGlzLmVuY29kZVRleHQoXG4gICAgICAgICAgICAgICAgYDw8IC9UeXBlIC9YT2JqZWN0IC9TdWJ0eXBlIC9JbWFnZSAvV2lkdGggJHtpbWFnZVdpZHRofSAvSGVpZ2h0ICR7aW1hZ2VIZWlnaHR9IC9Db2xvclNwYWNlIC9EZXZpY2VSR0IgL0JpdHNQZXJDb21wb25lbnQgOCAvRmlsdGVyIC9EQ1REZWNvZGUgL0xlbmd0aCAke2pwZWcubGVuZ3RofSA+PlxcbnN0cmVhbVxcbmBcbiAgICAgICAgICAgICksXG4gICAgICAgICAgICBqcGVnLFxuICAgICAgICAgICAgdGhpcy5lbmNvZGVUZXh0KFwiXFxuZW5kc3RyZWFtXCIpXG4gICAgICAgIF0pKTtcblxuICAgICAgICBhZGRPYmplY3QoNSwgdGhpcy5jb25jYXRlbmF0ZShbXG4gICAgICAgICAgICB0aGlzLmVuY29kZVRleHQoXG4gICAgICAgICAgICAgICAgYDw8IC9MZW5ndGggJHtjb250ZW50Lmxlbmd0aH0gPj5cXG5zdHJlYW1cXG5gXG4gICAgICAgICAgICApLFxuICAgICAgICAgICAgY29udGVudCxcbiAgICAgICAgICAgIHRoaXMuZW5jb2RlVGV4dChcImVuZHN0cmVhbVwiKVxuICAgICAgICBdKSk7XG5cbiAgICAgICAgY29uc3QgeHJlZk9mZnNldCA9IHBvc2l0aW9uO1xuICAgICAgICBsZXQgeHJlZiA9IFwieHJlZlxcbjAgNlxcblwiO1xuICAgICAgICB4cmVmICs9IFwiMDAwMDAwMDAwMCA2NTUzNSBmIFxcblwiO1xuXG4gICAgICAgIGZvciAobGV0IGlkID0gMTsgaWQgPD0gNTsgaWQrKykge1xuICAgICAgICAgICAgeHJlZiArPSBgJHtTdHJpbmcob2Zmc2V0c1tpZF0pLnBhZFN0YXJ0KDEwLCBcIjBcIil9IDAwMDAwIG4gXFxuYDtcbiAgICAgICAgfVxuXG4gICAgICAgIHhyZWYgKz1cbiAgICAgICAgICAgIGB0cmFpbGVyXFxuPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PlxcbnN0YXJ0eHJlZlxcbiR7eHJlZk9mZnNldH1cXG4lJUVPRmA7XG5cbiAgICAgICAgYXBwZW5kKHRoaXMuZW5jb2RlVGV4dCh4cmVmKSk7XG5cbiAgICAgICAgY29uc3QgcmVzdWx0ID0gdGhpcy5jb25jYXRlbmF0ZShwYXJ0cyk7XG5cbiAgICAgICAgY29uc3Qgb3V0cHV0ID0gbmV3IEFycmF5QnVmZmVyKHJlc3VsdC5ieXRlTGVuZ3RoKTtcbiAgICAgICAgbmV3IFVpbnQ4QXJyYXkob3V0cHV0KS5zZXQocmVzdWx0KTtcbiAgICAgICAgcmV0dXJuIG91dHB1dDtcbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGNyZWF0ZU91dHB1dEZvbGRlcigpIHtcbiAgICAgICAgY29uc3QgcGFydHMgPSB0aGlzLnNldHRpbmdzLm91dHB1dFBkZlBhdGguc3BsaXQoXCIvXCIpO1xuICAgICAgICBwYXJ0cy5wb3AoKTtcblxuICAgICAgICBsZXQgY3VycmVudFBhdGggPSBcIlwiO1xuXG4gICAgICAgIGZvciAoY29uc3QgcGFydCBvZiBwYXJ0cykge1xuICAgICAgICAgICAgY3VycmVudFBhdGggPSBjdXJyZW50UGF0aCA/IGAke2N1cnJlbnRQYXRofS8ke3BhcnR9YCA6IHBhcnQ7XG5cbiAgICAgICAgICAgIGlmICghdGhpcy5hcHAudmF1bHQuZ2V0QWJzdHJhY3RGaWxlQnlQYXRoKGN1cnJlbnRQYXRoKSkge1xuICAgICAgICAgICAgICAgIGF3YWl0IHRoaXMuYXBwLnZhdWx0LmNyZWF0ZUZvbGRlcihjdXJyZW50UGF0aCk7XG4gICAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICB9XG5cbiAgICBwcml2YXRlIGFzeW5jIGV4cG9ydENoYXJ0KCkge1xuICAgICAgICBpZiAodGhpcy5leHBvcnRpbmcpIHJldHVybjtcblxuICAgICAgICB0aGlzLmV4cG9ydGluZyA9IHRydWU7XG5cbiAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgIGNvbnN0IHN2ZyA9IGF3YWl0IHRoaXMud2FpdEZvclN2ZygpO1xuXG4gICAgICAgICAgICBpZiAoIXN2Zykge1xuICAgICAgICAgICAgICAgIG5ldyBOb3RpY2UoXG4gICAgICAgICAgICAgICAgICAgIFwiR2FudHQgY2hhcnQgbm90IGZvdW5kLiBPcGVuIHRoZSBjb25maWd1cmVkIGNoYXJ0IGluIFJlYWRpbmcgdmlldy5cIlxuICAgICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuXG4gICAgICAgICAgICBjb25zdCBzdmdNYXJrdXAgPSBzdmcub3V0ZXJIVE1MO1xuXG4gICAgICAgICAgICBpZiAoc3ZnTWFya3VwID09PSB0aGlzLmxhc3RTdmcpIHtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGNvbnN0IHZpZXdCb3ggPSBzdmcuZ2V0QXR0cmlidXRlKFwidmlld0JveFwiKTtcblxuICAgICAgICAgICAgaWYgKCF2aWV3Qm94KSB7XG4gICAgICAgICAgICAgICAgdGhyb3cgbmV3IEVycm9yKFwiVGhlIEdhbnR0IFNWRyBoYXMgbm8gdmlld0JveC5cIik7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGNvbnN0IGRpbWVuc2lvbnMgPSB2aWV3Qm94LnRyaW0oKS5zcGxpdCgvW1xccyxdKy8pLm1hcChOdW1iZXIpO1xuICAgICAgICAgICAgY29uc3Qgd2lkdGggPSBkaW1lbnNpb25zWzJdO1xuICAgICAgICAgICAgY29uc3QgaGVpZ2h0ID0gZGltZW5zaW9uc1szXTtcblxuICAgICAgICAgICAgaWYgKFxuICAgICAgICAgICAgICAgICFOdW1iZXIuaXNGaW5pdGUod2lkdGgpIHx8XG4gICAgICAgICAgICAgICAgIU51bWJlci5pc0Zpbml0ZShoZWlnaHQpIHx8XG4gICAgICAgICAgICAgICAgd2lkdGggPD0gMCB8fFxuICAgICAgICAgICAgICAgIGhlaWdodCA8PSAwXG4gICAgICAgICAgICApIHtcbiAgICAgICAgICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXCJUaGUgR2FudHQgY2hhcnQgaGFzIGludmFsaWQgZGltZW5zaW9ucy5cIik7XG4gICAgICAgICAgICB9XG5cbiAgICAgICAgICAgIGNvbnN0IGltYWdlID0gYXdhaXQgdGhpcy5zdmdUb0pwZWcoc3ZnLCB3aWR0aCwgaGVpZ2h0KTtcbiAgICAgICAgICAgIGNvbnN0IHBkZiA9IHRoaXMuY3JlYXRlUGRmKGltYWdlLCB3aWR0aCwgaGVpZ2h0KTtcblxuICAgICAgICAgICAgYXdhaXQgdGhpcy5jcmVhdGVPdXRwdXRGb2xkZXIoKTtcblxuICAgICAgICAgICAgYXdhaXQgdGhpcy5hcHAudmF1bHQuYWRhcHRlci53cml0ZUJpbmFyeShcbiAgICAgICAgICAgICAgICB0aGlzLnNldHRpbmdzLm91dHB1dFBkZlBhdGgsXG4gICAgICAgICAgICAgICAgcGRmXG4gICAgICAgICAgICApO1xuXG4gICAgICAgICAgICB0aGlzLmxhc3RTdmcgPSBzdmdNYXJrdXA7XG5cbiAgICAgICAgICAgIG5ldyBOb3RpY2UoYEdhbnR0IFBERiBleHBvcnRlZCB0byAke3RoaXMuc2V0dGluZ3Mub3V0cHV0UGRmUGF0aH1gKTtcbiAgICAgICAgfSBjYXRjaCAoZXJyb3I6IHVua25vd24pIHtcbiAgICAgICAgICAgIGNvbnN0IG1lc3NhZ2UgPSBlcnJvciBpbnN0YW5jZW9mIEVycm9yXG4gICAgICAgICAgICAgICAgPyBlcnJvci5tZXNzYWdlXG4gICAgICAgICAgICAgICAgOiBTdHJpbmcoZXJyb3IpO1xuXG4gICAgICAgICAgICBjb25zb2xlLmVycm9yKFwiTWVybWFpZEdhbnR0MlBERjpcIiwgZXJyb3IpO1xuICAgICAgICAgICAgbmV3IE5vdGljZShgUERGIGV4cG9ydCBmYWlsZWQ6ICR7bWVzc2FnZX1gLCAxMDAwMCk7XG4gICAgICAgIH0gZmluYWxseSB7XG4gICAgICAgICAgICB0aGlzLmV4cG9ydGluZyA9IGZhbHNlO1xuICAgICAgICB9XG4gICAgfVxufVxuXG5jbGFzcyBNZXJtYWlkR2FudHRTZXR0aW5nVGFiIGV4dGVuZHMgUGx1Z2luU2V0dGluZ1RhYiB7XG4gICAgcGx1Z2luOiBNZXJtYWlkR2FudHQyUERGO1xuXG4gICAgY29uc3RydWN0b3IoYXBwOiBBcHAsIHBsdWdpbjogTWVybWFpZEdhbnR0MlBERikge1xuICAgICAgICBzdXBlcihhcHAsIHBsdWdpbik7XG4gICAgICAgIHRoaXMucGx1Z2luID0gcGx1Z2luO1xuICAgIH1cblxuICAgIGdldFNldHRpbmdEZWZpbml0aW9ucygpIHtcbiAgICAgICAgcmV0dXJuIFtcbiAgICAgICAgICAgIHtcbiAgICAgICAgICAgICAgICBuYW1lOiBcIkdhbnR0IGNoYXJ0IGxvY2F0aW9uXCIsXG4gICAgICAgICAgICAgICAgZGVzYzogXCJQYXRoIHRvIHRoZSBNYXJrZG93biBub3RlIGNvbnRhaW5pbmcgeW91ciBEYXRhdmlld0pTIEdhbnR0IGNoYXJ0LlwiLFxuICAgICAgICAgICAgICAgIHJlbmRlcjogKHNldHRpbmc6IFNldHRpbmcpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgc2V0dGluZy5hZGRUZXh0KHRleHQgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGV4dFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLmdhbnR0RmlsZVBhdGgpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLmdhbnR0RmlsZVBhdGgpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLm9uQ2hhbmdlKGFzeW5jIHZhbHVlID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5wbHVnaW4uc2V0dGluZ3MuZ2FudHRGaWxlUGF0aCA9IHZhbHVlXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAudHJpbSgpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxcXC9nLCBcIi9cIilcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9eXFwvKy8sIFwiXCIpO1xuXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9LFxuICAgICAgICAgICAge1xuICAgICAgICAgICAgICAgIG5hbWU6IFwiUERGIG91dHB1dCBsb2NhdGlvblwiLFxuICAgICAgICAgICAgICAgIGRlc2M6IFwiUGF0aCB3aGVyZSB0aGUgZ2VuZXJhdGVkIFBERiB3aWxsIGJlIHNhdmVkLlwiLFxuICAgICAgICAgICAgICAgIHJlbmRlcjogKHNldHRpbmc6IFNldHRpbmcpID0+IHtcbiAgICAgICAgICAgICAgICAgICAgc2V0dGluZy5hZGRUZXh0KHRleHQgPT4ge1xuICAgICAgICAgICAgICAgICAgICAgICAgdGV4dFxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC5zZXRQbGFjZWhvbGRlcihERUZBVUxUX1NFVFRJTkdTLm91dHB1dFBkZlBhdGgpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLnNldFZhbHVlKHRoaXMucGx1Z2luLnNldHRpbmdzLm91dHB1dFBkZlBhdGgpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgLm9uQ2hhbmdlKGFzeW5jIHZhbHVlID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgdGhpcy5wbHVnaW4uc2V0dGluZ3Mub3V0cHV0UGRmUGF0aCA9IHZhbHVlXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAudHJpbSgpXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxcXC9nLCBcIi9cIilcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIC5yZXBsYWNlKC9eXFwvKy8sIFwiXCIpO1xuXG4gICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGF3YWl0IHRoaXMucGx1Z2luLnNhdmVTZXR0aW5ncygpO1xuICAgICAgICAgICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgICAgICAgICB9KTtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgIF07XG4gICAgfVxuXG4gICAgZGlzcGxheSgpIHtcbiAgICAgICAgY29uc3QgeyBjb250YWluZXJFbCB9ID0gdGhpcztcblxuICAgICAgICBjb250YWluZXJFbC5lbXB0eSgpO1xuXG4gICAgICAgIG5ldyBTZXR0aW5nKGNvbnRhaW5lckVsKVxuICAgICAgICAgICAgLnNldE5hbWUoXCJHYW50dCBjaGFydCBsb2NhdGlvblwiKVxuICAgICAgICAgICAgLnNldERlc2MoXCJQYXRoIHRvIHRoZSBNYXJrZG93biBmaWxlIGNvbnRhaW5pbmcgeW91ciBEYXRhdmlld0pTIEdhbnR0IGNoYXJ0LlwiKVxuICAgICAgICAgICAgLmFkZFRleHQodGV4dCA9PiB7XG4gICAgICAgICAgICAgICAgdGV4dFxuICAgICAgICAgICAgICAgICAgICAuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5nYW50dEZpbGVQYXRoKVxuICAgICAgICAgICAgICAgICAgICAuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3MuZ2FudHRGaWxlUGF0aClcbiAgICAgICAgICAgICAgICAgICAgLm9uQ2hhbmdlKGFzeW5jIHZhbHVlID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMucGx1Z2luLnNldHRpbmdzLmdhbnR0RmlsZVBhdGggPSB2YWx1ZVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC50cmltKClcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxcXC9nLCBcIi9cIilcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAucmVwbGFjZSgvXlxcLysvLCBcIlwiKTtcblxuICAgICAgICAgICAgICAgICAgICAgICAgYXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG4gICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgfSk7XG5cbiAgICAgICAgbmV3IFNldHRpbmcoY29udGFpbmVyRWwpXG4gICAgICAgICAgICAuc2V0TmFtZShcIlBERiBvdXRwdXQgbG9jYXRpb25cIilcbiAgICAgICAgICAgIC5zZXREZXNjKFwiUGF0aCB3aGVyZSB0aGUgZ2VuZXJhdGVkIFBERiB3aWxsIGJlIHNhdmVkLlwiKVxuICAgICAgICAgICAgLmFkZFRleHQodGV4dCA9PiB7XG4gICAgICAgICAgICAgICAgdGV4dFxuICAgICAgICAgICAgICAgICAgICAuc2V0UGxhY2Vob2xkZXIoREVGQVVMVF9TRVRUSU5HUy5vdXRwdXRQZGZQYXRoKVxuICAgICAgICAgICAgICAgICAgICAuc2V0VmFsdWUodGhpcy5wbHVnaW4uc2V0dGluZ3Mub3V0cHV0UGRmUGF0aClcbiAgICAgICAgICAgICAgICAgICAgLm9uQ2hhbmdlKGFzeW5jIHZhbHVlID0+IHtcbiAgICAgICAgICAgICAgICAgICAgICAgIHRoaXMucGx1Z2luLnNldHRpbmdzLm91dHB1dFBkZlBhdGggPSB2YWx1ZVxuICAgICAgICAgICAgICAgICAgICAgICAgICAgIC50cmltKClcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAucmVwbGFjZSgvXFxcXC9nLCBcIi9cIilcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICAucmVwbGFjZSgvXlxcLysvLCBcIlwiKTtcblxuICAgICAgICAgICAgICAgICAgICAgICAgYXdhaXQgdGhpcy5wbHVnaW4uc2F2ZVNldHRpbmdzKCk7XG4gICAgICAgICAgICAgICAgICAgIH0pO1xuICAgICAgICAgICAgfSk7XG4gICAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFDQSxzQkFRTztBQU9QLElBQU0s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
