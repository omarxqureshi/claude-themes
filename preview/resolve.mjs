// The mod's files name each other without an extension, which Node wants. Import this first.
import { registerHooks } from 'node:module'

registerHooks({
  resolve: (name, context, next) => next(/^\.\.?\//.test(name) && !/\.\w+$/.test(name) ? `${name}.ts` : name, context),
})
