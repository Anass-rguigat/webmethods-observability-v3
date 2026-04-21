import { DurationPipe } from './duration.pipe';

describe('DurationPipe', () => {
  it('formats 3723 seconds as 1h 2m 3s', () => {
    const pipe = new DurationPipe();
    expect(pipe.transform(3723)).toBe('1h 2m 3s');
  });
});
