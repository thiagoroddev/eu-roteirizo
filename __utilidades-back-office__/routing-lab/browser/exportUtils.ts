/**
 * browser/exportUtils.ts - Utilitários para download de arquivos de log e cópia segura para área de transferência.
 */

/**
 * Dispara o download de um arquivo de texto/markdown no navegador do usuário.
 */
export function downloadFile(filename: string, content: string, mimeType = "text/markdown;charset=utf-8"): void {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 150);
  } catch (err) {
    // Fallback gracioso caso Blob falhe
    console.error("[routing-lab] Erro ao disparar download do arquivo:", err);
  }
}

/**
 * Dispara o download de um arquivo binário (ex: XLSX) no navegador do usuário.
 */
export function downloadBinaryFile(filename: string, data: Uint8Array | ArrayBuffer, mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"): void {
  try {
    const blob = new Blob([data as BlobPart], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 150);
  } catch (err) {
    console.error("[routing-lab] Erro ao disparar download de arquivo binário:", err);
  }
}

/**
 * Copia texto para a área de transferência usando a Clipboard API com fallback resiliente.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Ignora e tenta o fallback clássico com textarea
  }

  try {
    if (typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.top = "-9999px";
      textarea.setAttribute("readonly", "");
      document.body.appendChild(textarea);
      textarea.select();
      const success = document.execCommand("copy");
      document.body.removeChild(textarea);
      return success;
    }
  } catch (err) {
    console.error("[routing-lab] Falha ao copiar para a área de transferência:", err);
  }

  return false;
}
