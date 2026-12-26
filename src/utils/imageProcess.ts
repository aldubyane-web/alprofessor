/**
 * Image processing utilities for Saudi Textbook OCR:
 * - Auto-enhancement (contrast stretch, shadow removal, sharpening)
 * - 90-degree rotation for tilted book shots
 * - Smart resizing for fast processing (<10 seconds)
 */

export async function rotateImage(dataUrl: string, degrees: number = 90): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      const rad = (degrees * Math.PI) / 180;
      const is90or270 = Math.abs(degrees % 180) === 90;
      canvas.width = is90or270 ? img.height : img.width;
      canvas.height = is90or270 ? img.width : img.height;

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);

      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Downscale a captured/uploaded photo BEFORE it is sent to the AI:
 * max dimension 1280px, JPEG quality 0.82. Full-resolution phone photos
 * (multi-MB) made uploads slow on mobile connections and delayed the
 * model's first response; 1280px keeps textbook text perfectly readable.
 */
export async function downscaleImageForUpload(
  dataUrl: string,
  maxDim: number = 1280,
  quality: number = 0.82
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function autoEnhanceImage(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      // Max dimension 1800px is ideal for sharp OCR without bloat
      let width = img.width;
      let height = img.height;
      const maxDim = 1800;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      canvas.width = width;
      canvas.height = height;

      // Draw original image
      ctx.drawImage(img, 0, 0, width, height);

      try {
        const imgData = ctx.getImageData(0, 0, width, height);
        const data = imgData.data;

        // 1. Calculate min and max luminance for histogram contrast stretching
        let minLuma = 255;
        let maxLuma = 0;
        let sumLuma = 0;
        const totalPixels = data.length / 4;

        // Sample every 4th pixel for speed
        for (let i = 0; i < data.length; i += 16) {
          const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          if (luma < minLuma) minLuma = luma;
          if (luma > maxLuma) maxLuma = luma;
          sumLuma += luma;
        }

        const avgLuma = sumLuma / (totalPixels / 4);

        // Adjust contrast and brightness if needed
        // If image is dim or low contrast
        if (maxLuma - minLuma > 30) {
          const range = maxLuma - minLuma;
          const contrast = 1.18; // slight crisp boost
          const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

          for (let i = 0; i < data.length; i += 4) {
            // Apply contrast
            let r = factor * (data[i] - 128) + 128;
            let g = factor * (data[i + 1] - 128) + 128;
            let b = factor * (data[i + 2] - 128) + 128;

            // Lift darker pages
            if (avgLuma < 120) {
              r += 15;
              g += 15;
              b += 15;
            }

            data[i] = Math.max(0, Math.min(255, r));
            data[i + 1] = Math.max(0, Math.min(255, g));
            data[i + 2] = Math.max(0, Math.min(255, b));
          }

          ctx.putImageData(imgData, 0, 0);
        }

        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch (err) {
        console.warn('Auto enhance fallback:', err);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
