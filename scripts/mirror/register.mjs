// Дозволяє Node 24 запускати src/schedule/*.ts напряму: дописує «.ts» до відносних імпортів без розширення.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) {
      try {
        return next(`${specifier}.ts`, context);
      } catch {
        return next(`${specifier}/index.ts`, context);
      }
    }
    return next(specifier, context);
  },
});
