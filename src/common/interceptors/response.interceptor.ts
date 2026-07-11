import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  data: T;
  meta?: unknown;
}

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, Response<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<Response<T>> {
    return next.handle().pipe(
      map((result: unknown) => {
        if (
          result &&
          typeof result === 'object' &&
          'data' in (result as Record<string, unknown>) &&
          'meta' in (result as Record<string, unknown>)
        ) {
          const typed = result as { data: T; meta: unknown };
          return { data: typed.data, meta: typed.meta };
        }
        return { data: result as T };
      }),
    );
  }
}
