import { BadRequestException } from '@nestjs/common';
import { paginationQuerySchema } from '@resqyn/shared';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(paginationQuerySchema);

  it('returns parsed data with defaults applied', () => {
    expect(pipe.transform({})).toEqual({ page: 1, pageSize: 25 });
  });

  it('rejects invalid data with a 400 listing the failing fields', () => {
    expect(() => pipe.transform({ pageSize: 1000 })).toThrow(BadRequestException);
    try {
      pipe.transform({ pageSize: 1000 });
    } catch (error) {
      const body = (error as BadRequestException).getResponse() as { issues: { path: string }[] };
      expect(body.issues[0]?.path).toBe('pageSize');
    }
  });
});
