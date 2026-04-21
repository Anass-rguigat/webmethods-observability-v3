import { HttpContextToken } from '@angular/common/http';

/** When true, {@link loadingInterceptor} does not bump the global loading bar. */
export const SKIP_GLOBAL_HTTP_LOADING = new HttpContextToken(() => false);
