import { useEffect, useRef, useState } from "react";
import { formatFileSize } from "../../utils/formatters";

// Drag and drop upload box with image preview.
// onFilesChange receives the current array of File objects.
// accept example: ".pdf,.png,.jpg"

export default function FileUpload({
  label = "Upload file",
  accept = "",
  multiple = false,
  maxSizeMB = 5,
  hint,
  onFilesChange,
}) {
  const inputRef = useRef(null);
  const [items, setItems] = useState([]); // [{ file, previewUrl }]
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const itemsRef = useRef([]);

  itemsRef.current = items;

  // Free preview URLs when the component goes away
  useEffect(
    () => () => {
      itemsRef.current.forEach(
        (i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl),
      );
    },
    [],
  );

  const allowedExt = accept
    .split(",")
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);

  const isAllowed = (file) => {
    if (allowedExt.length === 0) return true;
    const ext = `.${file.name.split(".").pop().toLowerCase()}`;
    return allowedExt.includes(ext);
  };

  const commit = (next) => {
    setItems(next);
    if (onFilesChange) onFilesChange(next.map((i) => i.file));
  };

  const addFiles = (fileList) => {
    setError("");
    const incoming = Array.from(fileList);
    const accepted = [];

    for (const file of incoming) {
      if (!isAllowed(file)) {
        setError(`"${file.name}" is not an allowed file type (${accept}).`);
        continue;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        setError(`"${file.name}" is larger than ${maxSizeMB} MB.`);
        continue;
      }
      accepted.push({
        file,
        previewUrl: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : null,
      });
    }

    if (accepted.length === 0) return;

    if (multiple) {
      commit([...items, ...accepted]);
    } else {
      items.forEach((i) => i.previewUrl && URL.revokeObjectURL(i.previewUrl));
      commit([accepted[0]]);
    }
  };

  const removeAt = (index) => {
    const target = items[index];
    if (target.previewUrl) URL.revokeObjectURL(target.previewUrl);
    commit(items.filter((_, i) => i !== index));
  };

  return (
    <div>
      {label && <label className="form-label">{label}</label>}

      <div
        className={`file-drop ${dragging ? "dragging" : ""}`}
        onClick={() => inputRef.current.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <i className="bi bi-cloud-arrow-up" />
        <div className="fw-semibold mt-1" style={{ color: "var(--navy)" }}>
          Drag and drop, or click to browse
        </div>
        <div className="small text-muted">
          {hint || `${accept || "Any file type"} · up to ${maxSizeMB} MB`}
        </div>
        <input
          ref={inputRef}
          type="file"
          hidden
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {error && <div className="text-danger small mt-2">{error}</div>}

      {items.length > 0 && (
        <div className="file-list">
          {items.map((item, index) => (
            <div className="file-item" key={`${item.file.name}-${index}`}>
              {item.previewUrl ? (
                <img className="file-thumb" src={item.previewUrl} alt="" />
              ) : (
                <div className="file-thumb">
                  <i className="bi bi-file-earmark-text" />
                </div>
              )}
              <div className="file-meta">
                <div className="name">{item.file.name}</div>
                <div className="size">{formatFileSize(item.file.size)}</div>
              </div>
              <button
                type="button"
                className="action-btn danger"
                onClick={() => removeAt(index)}
                aria-label="Remove file"
              >
                <i className="bi bi-x-lg" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
