import { BytesPipe } from './bytes.pipe';

describe('BytesPipe', () => {
  it('formats 1536000 bytes with two decimals as 1.46 MB', () => {
    const pipe = new BytesPipe();
    expect(pipe.transform(1536000, 2)).toBe('1.46 MB');
  });
});
