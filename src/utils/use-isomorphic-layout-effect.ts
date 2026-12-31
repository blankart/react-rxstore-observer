import * as React from "react"

/**
 * `useLayoutEffect` in the browser, so subscriptions are in place before
 * any child can dispatch. React warns about it during server rendering,
 * where no effects run anyway, so `useEffect` is used there.
 * 
 * @internal
 */
const useIsomorphicLayoutEffect = typeof window !== 'undefined' &&
    typeof window.document !== 'undefined' &&
    typeof window.document.createElement !== 'undefined'
    ? React.useLayoutEffect
    : React.useEffect

export default useIsomorphicLayoutEffect
