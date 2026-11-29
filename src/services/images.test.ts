import { assertSupportedImage, fitWithin, ImageImportError } from './images';

describe('image helpers', () => {
  it('scales proportionally without upscaling', () => {
    expect(fitWithin(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin(3000, 4000, 480)).toEqual({ width: 360, height: 480 });
    expect(fitWithin(800, 600, 2000)).toEqual({ width: 800, height: 600 });
  });

  it('accepts raster photos and rejects SVG or other files', () => {
    expect(() => assertSupportedImage({ type: 'image/jpeg', name: 'a.jpg' })).not.toThrow();
    expect(() => assertSupportedImage({ type: '', name: 'IMG_0001.HEIC' })).not.toThrow();
    expect(() => assertSupportedImage({ type: 'image/svg+xml', name: 'x.svg' })).toThrow(ImageImportError);
    expect(() => assertSupportedImage({ type: 'application/pdf', name: 'x.pdf' })).toThrow(ImageImportError);
  });
});
