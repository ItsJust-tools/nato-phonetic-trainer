import '@testing-library/jest-dom/vitest';

// Prevent jsdom navigation errors from anchor clicks in export tests
const originalClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
  if (this.href?.startsWith('blob:')) {
    return;
  }
  return originalClick.call(this);
};

// jsdom 31 implements URL.createObjectURL/revokeObjectURL against its own Blob
// internals, but vitest exposes Node's Blob to test code, which has no such
// backing and throws ("Cannot read properties of undefined (reading '_buffer')").
// The exporter tests stub the canvas/Image/toBlob plumbing, so no-op stubs are safe.
Object.defineProperty(URL, 'createObjectURL', {
  value: () => 'blob:mock-object-url',
  writable: true,
  configurable: true,
});
Object.defineProperty(URL, 'revokeObjectURL', {
  value: () => {},
  writable: true,
  configurable: true,
});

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
