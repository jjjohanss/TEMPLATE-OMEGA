import React, { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";

export default function UploadZone({ onFiles, disabled }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      /\.html?$/i.test(f.name)
    );
    if (files.length) onFiles(files);
  };

  const handleChange = (e) => {
    const files = Array.from(e.target.files).filter((f) =>
      /\.html?$/i.test(f.name)
    );
    if (files.length) onFiles(files);
    e.target.value = "";
  };

  return (
    <div
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
        dragging
          ? "border-red-500 bg-red-50"
          : "border-gray-300 hover:border-red-400 hover:bg-gray-50"
      } ${disabled ? "opacity-50 pointer-events-none" : ""}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".html,.htm"
        multiple
        className="hidden"
        onChange={handleChange}
      />
      <UploadCloud className="w-12 h-12 mx-auto mb-3 text-red-600" />
      <p className="text-lg font-semibold text-gray-800">
        Drop HTML files here or click to browse
      </p>
      <p className="text-sm text-gray-500 mt-1">
        Upload property listing HTML files to add to the index
      </p>
    </div>
  );
}