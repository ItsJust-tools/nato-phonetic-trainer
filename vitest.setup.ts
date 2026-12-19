import '@testing-library/jest-dom/vitest';

// Prevent jsdom navigation errors from anchor clicks in export tests
const originalClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
  if (this.href?.startsWith('blob:')) {
    return;
  }
  return originalClick.call(this);
};

if (!Blob.prototype.text) {
  Object.defineProperty(Blob.prototype, 'text', {
    value: function text(this: Blob): Promise<string> {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    },
    writable: true,
    configurable: true,
  });
}

// jsdom >= 31.3 relocated its generated bindings, so vitest 5.1.x can no longer
// locate the implementation of a jsdom Blob (it probes `jsdom/lib/generated/idl/utils.js`
// and an own `Symbol("impl")` on Blob wrappers). Its URL.createObjectURL compat
// shim then throws "Vitest cannot read the bytes of a jsdom Blob".
// The exporter tests fully mock `Image` and `canvas.toBlob`, so a real object URL
// is never dereferenced; return a stable fake URL for jsdom Blobs to bypass the
// broken shim while Node Blobs keep using the original implementation.
{
  const originalCreate = URL.createObjectURL?.bind(URL);
  const originalRevoke = URL.revokeObjectURL?.bind(URL);
  const JsdomBlob = window.Blob;
  let mockCounter = 0;
  URL.createObjectURL = (blob: unknown): string => {
    if (blob instanceof JsdomBlob) {
      mockCounter += 1;
      return `blob:mock-${mockCounter}`;
    }
    if (originalCreate) return originalCreate(blob as Blob);
    mockCounter += 1;
    return `blob:mock-${mockCounter}`;
  };
  URL.revokeObjectURL = (url: string): void => {
    if (typeof url === 'string' && url.startsWith('blob:mock-')) return;
    originalRevoke?.(url);
  };
}
