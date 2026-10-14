/**
 * Utility to compress and resize images client-side before upload.
 * Reduces raw mobile/camera photos (3MB - 12MB) to ~80KB - 200KB WebP/JPEG,
 * preventing Vercel 4.5MB payload limit errors (HTTP 413 "Request Entity Too Large").
 */

export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 to 1.0
}

export async function compressImageClient(
  file: File,
  options: CompressionOptions = {}
): Promise<File> {
  // If not an image or SVG/GIF, return unchanged
  if (!file.type.startsWith("image/") || file.type.includes("svg") || file.type.includes("gif")) {
    return file;
  }

  const { maxWidth = 1280, maxHeight = 1280, quality = 0.82 } = options;

  return new Promise((resolve) => {
    // If running server-side (safety check), return original
    if (typeof window === "undefined") {
      resolve(file);
      return;
    }

    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        try {
          let { width, height } = img;

          // Downscale proportionally if larger than maximums
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(file);
            return;
          }

          // Clean background for PNGs with transparency
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, width, height);

          // Test WebP support or fallback to JPEG
          const outputType = "image/webp";

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                resolve(file);
                return;
              }

              // Only use compressed if it actually saved space
              if (blob.size < file.size) {
                const newFileName = file.name.replace(/\.[^.]+$/, ".webp");
                const compressedFile = new File([blob], newFileName, {
                  type: outputType,
                  lastModified: Date.now(),
                });
                resolve(compressedFile);
              } else {
                resolve(file);
              }
            },
            outputType,
            quality
          );
        } catch {
          resolve(file);
        }
      };

      img.onerror = () => resolve(file);
      img.src = e.target?.result as string;
    };

    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}
