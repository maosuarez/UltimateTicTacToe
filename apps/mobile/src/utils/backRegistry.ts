// Screens register an interceptor for Back (close a dialog, step back inside
// the screen). Last registered runs first; the first to return true wins.
// A registry rather than several BackHandler listeners because React runs
// child effects before parent ones, which would put App's handler first.
export type BackInterceptor = () => boolean;

const interceptors: BackInterceptor[] = [];

export function registerBackInterceptor(fn: BackInterceptor): () => void {
  interceptors.push(fn);
  return () => {
    const i = interceptors.lastIndexOf(fn);
    if (i !== -1) interceptors.splice(i, 1);
  };
}

export function runBackInterceptors(): boolean {
  for (let i = interceptors.length - 1; i >= 0; i--) {
    if (interceptors[i]()) return true;
  }
  return false;
}
