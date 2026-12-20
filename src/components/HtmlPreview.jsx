import React, { useRef, useState } from "react";
import { Copy, Download, X, Check } from "lucide-react";

export default function HtmlPreview({ html, filename, onClose }) {
  const frameRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const enableEditing = () => {
    const doc = frameRef.current?.contentDocument;
    if (doc) doc.designMode = "on";
  };

  // Read straight from the frame so text edited in the preview is included.
  const currentHtml = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.documentElement) return html;
    return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
  };

  const handleCopy = async () => {
    const text = currentHtml();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([currentHtml()], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mb-6 bg-white border border-gray-300 rounded-lg shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div>
          <p className="text-sm font-bold text-gray-900">{filename}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            Click any text in the preview to edit it, then copy the HTML or download the updated file.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-2 bg-white border border-gray-300 text-gray-700 px-4 py-2 rounded-lg font-semibold text-sm hover:bg-gray-100 transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied" : "Copy HTML"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg font-semibold text-sm hover:bg-red-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close preview"
            className="text-gray-400 hover:text-gray-700 p-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
      <iframe
        ref={frameRef}
        title={filename}
        srcDoc={html}
        sandbox="allow-same-origin"
        onLoad={enableEditing}
        className="w-full h-[70vh] min-h-[420px] border-0 bg-white block"
      />
    </div>
  );
}