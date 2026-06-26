export const MAX_PDF_SIZE = 20 * 1024 * 1024; // 20MB

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function validatePdfFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return "仅支持 PDF 格式";
  }
  if (file.size > MAX_PDF_SIZE) {
    return `文件大小不能超过 ${formatFileSize(MAX_PDF_SIZE)}`;
  }
  if (file.size === 0) {
    return "文件不能为空";
  }
  return null;
}
